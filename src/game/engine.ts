import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraMode,
  CarSpec,
  FaultAlert,
  GamePhase,
  GraphicsQuality,
  HudSnapshot,
  InputState,
  MapData,
  PoliceTicket,
  TrafficSignDef,
  TransmissionMode,
  WeatherMode,
} from './types';
import { CARS, MAPS, TRAFFIC_MODEL_FILES } from './cars';
import {
  PhysicsEvent,
  PhysicsState,
  attemptGearChange,
  createInitialPhysics,
  stepPhysics,
  toggleEngine,
  triggerSpeedBump,
} from './physics';
import { GameAudio } from './audio';
import {
  BuiltWorld,
  buildWorld,
  queryNearestRoad,
  sampleRoadAtS,
} from './worldBuilder';
import {
  DriverProfile,
  InfractionKind,
  issueTicket,
  loadProfile,
  payAllTickets,
  payTicket,
  restoreLicense,
  saveProfile,
} from './policeSystem';

interface LoadedCarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheelsFL: THREE.Object3D[];
  wheelsFR: THREE.Object3D[];
  wheelsRear: THREE.Object3D[];
  steerPivots: { pivot: THREE.Group; wheel: THREE.Object3D }[];
  paintMats: THREE.MeshStandardMaterial[];
  headlightMats: THREE.MeshStandardMaterial[];
  brakeMats: THREE.MeshStandardMaterial[];
}

interface TrafficAgent {
  obj: THREE.Group;
  s: number;
  laneOffset: number;
  speedMs: number;
  dir: 1 | -1;
  kind: string;
  halfLen: number;
  halfWid: number;
  nearMissedAt: number;
}

const _vec3 = new THREE.Vector3();
const _vec3b = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class TekhyatEngine {
  private container: HTMLElement;
  private onHud: (snap: HudSnapshot) => void;
  private onWorldReady?: (path: { x: number; z: number }[], bounds: { minX: number; maxX: number; minZ: number; maxZ: number }) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private gltfLoader: GLTFLoader;
  private dracoLoader: DRACOLoader;
  private audio = new GameAudio();

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private headSpotL: THREE.SpotLight;
  private headSpotR: THREE.SpotLight;
  private headTarget: THREE.Object3D;

  private carRig: LoadedCarRig | null = null;
  private garagePedestal: THREE.Mesh;
  private world: BuiltWorld | null = null;
  private traffic: TrafficAgent[] = [];
  private trafficGroup = new THREE.Group();
  private policeCar: THREE.Group | null = null;
  private policeRedBar: THREE.Mesh | null = null;
  private policeBlueBar: THREE.Mesh | null = null;
  private checkpointPoliceCars: THREE.Group[] = [];
  private rainPoints: THREE.Points | null = null;
  private smokePoints: THREE.Points | null = null;
  private smokeData: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number }[] = [];

  private currentCar: CarSpec = CARS[0];
  private currentColor = CARS[0].defaultColor;
  private currentMapId = MAPS[0].id;
  private transmission: TransmissionMode = 'manual';
  private weather: WeatherMode = 'sunny';
  private cameraMode: CameraMode = 'chase';
  private graphicsQuality: GraphicsQuality = (() => {
    try {
      const saved = localStorage.getItem('tekhyat_quality');
      if (saved === 'eco' || saved === 'balanced' || saved === 'high') return saved;
    } catch {}
    return 'eco';
  })();
  private phase: GamePhase = 'menu';

  private physics: PhysicsState = createInitialPhysics(CARS[0]);
  private carPos = new THREE.Vector3(0, 0, 0);
  private roadHintIdx = 0;
  private distanceM = 0;
  private score = 0;
  private nearMissCount = 0;
  private nearMissCombo = 0;
  private comboTimer = 0;
  private currentSpeedLimit = 80;
  private currentPlaceAr = '';
  private currentSign: TrafficSignDef | null = null;
  private slopeDeg = 0;
  private wrongWay = false;
  private wrongWayTimer = 0;
  private onSpeedBump = false;
  private bumpAlertDist: number | null = null;
  private checkpointDist: number | null = null;
  private radarFlash = 0;
  private shakeAmp = 0;
  private lastBumpAt = -999;

  private seatbelt = false;
  private headlights = false;
  private highBeam = false;
  private leftBlinker = false;
  private rightBlinker = false;
  private hazard = false;
  private blinkerTimer = 0;
  private blinkerOn = false;
  private lastLaneIdx = 0;
  private noBlinkerCooldown = 0;

  private policeChasing = false;
  private policeS = 0;
  private policeLat = 0;
  private policeSpeedMs = 0;
  private policeDistanceM = 999;
  private policeCatchTimer = 0;
  private crashCooldown = 0;

  private profile: DriverProfile = loadProfile();
  private latestTicket: PoliceTicket | null = null;
  private alerts: FaultAlert[] = [];
  private loadingText = '';
  private loadingProgress = 0;

  private input: InputState = { steer: 0, throttle: 0, brake: 0, clutch: 0, handbrake: false };
  private keys = new Set<string>();
  private keyClutch = 0;
  private orbitAngle = 0.65;
  private camCurPos = new THREE.Vector3(0, 4, -10);
  private camCurLook = new THREE.Vector3(0, 1, 4);

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private hudTimer = 0;
  private simTime = 0;
  private glbCache = new Map<string, THREE.Group>();
  private resizeObs: ResizeObserver;

  constructor(
    container: HTMLElement,
    onHud: (snap: HudSnapshot) => void,
    onWorldReady?: (path: { x: number; z: number }[], bounds: { minX: number; maxX: number; minZ: number; maxZ: number }) => void
  ) {
    this.container = container;
    this.onHud = onHud;
    this.onWorldReady = onWorldReady;
    this.isSoftwareGl = detectSoftwareGl();

    THREE.Cache.enabled = true;
    const isEco = this.graphicsQuality === 'eco';
    const isBal = this.graphicsQuality === 'balanced';
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !isEco,
      powerPreference: isEco ? 'default' : 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl || isEco
        ? 1
        : Math.min(window.devicePixelRatio || 1, isBal ? 1.5 : 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !isEco;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // WebGL context safety
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x88b4dc);
    this.scene.fog = new THREE.FogExp2(0x88b4dc, 0.0022);

    this.camera = new THREE.PerspectiveCamera(
      58,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.15,
      isEco ? 420 : isBal ? 750 : 1200
    );

    // Mandatory studio environment map for crisp automotive paint & glass reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm key + cool sky/ground fill
    this.hemiLight = new THREE.HemisphereLight(0xcbe5ff, 0x5c5346, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    this.keyLight.position.set(45, 70, 35);
    this.keyLight.castShadow = !this.isSoftwareGl && this.graphicsQuality !== 'eco';
    this.keyLight.shadow.mapSize.width = this.graphicsQuality === 'high' ? 1024 : 512;
    this.keyLight.shadow.mapSize.height = this.graphicsQuality === 'high' ? 1024 : 512;
    this.keyLight.shadow.camera.near = 5;
    this.keyLight.shadow.camera.far = 160;
    this.keyLight.shadow.camera.left = -35;
    this.keyLight.shadow.camera.right = 35;
    this.keyLight.shadow.camera.top = 35;
    this.keyLight.shadow.camera.bottom = -35;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    // Player headlights (active at night / rain)
    this.headTarget = new THREE.Object3D();
    this.scene.add(this.headTarget);
    this.headSpotL = new THREE.SpotLight(0xfff7dc, 0, 80, Math.PI / 5.5, 0.55, 1.3);
    this.headSpotR = new THREE.SpotLight(0xfff7dc, 0, 80, Math.PI / 5.5, 0.55, 1.3);
    this.headSpotL.target = this.headTarget;
    this.headSpotR.target = this.headTarget;
    this.scene.add(this.headSpotL, this.headSpotR);

    // Showroom pedestal visible in menu
    const pedGeo = new THREE.CylinderGeometry(4.2, 4.5, 0.25, 40);
    const pedMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.35, metalness: 0.65 });
    this.garagePedestal = new THREE.Mesh(pedGeo, pedMat);
    this.garagePedestal.position.set(0, -0.14, 0);
    this.garagePedestal.receiveShadow = true;
    this.scene.add(this.garagePedestal);

    this.scene.add(this.trafficGroup);

    // Draco + GLTF loader using local /draco/ decoder (offline APK ready!)
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('/draco/');
    this.dracoLoader.preload();
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);

    this.initRain();
    this.initSmoke();
    this.applyWeather('sunny');

    this.resizeObs = new ResizeObserver(() => this.handleResize());
    this.resizeObs.observe(container);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    // Load initial showroom car
    this.loadPlayerCar(this.currentCar, this.currentColor).then(() => {
      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }
      this.pushHud();
    });

    this.lastTime = performance.now();
    this.tick();
  }

  private initRain(): void {
    const count = 900;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 60;
      arr[i * 3 + 1] = Math.random() * 24;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.16, transparent: true, opacity: 0.55 });
    this.rainPoints = new THREE.Points(geo, mat);
    this.rainPoints.visible = false;
    this.rainPoints.frustumCulled = false;
    this.scene.add(this.rainPoints);
  }

  private initSmoke(): void {
    const max = 45;
    const arr = new Float32Array(max * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.PointsMaterial({ color: 0xd1d5db, size: 0.72, transparent: true, opacity: 0.35, depthWrite: false });
    this.smokePoints = new THREE.Points(geo, mat);
    this.smokePoints.frustumCulled = false;
    this.scene.add(this.smokePoints);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);
    if (this.phase !== 'playing') return;

    this.audio.unlock();
    if (code === 'KeyE' && !e.repeat) this.shiftUp();
    if (code === 'KeyQ' && !e.repeat) this.shiftDown();
    if (code === 'KeyF' && !e.repeat) this.toggleEngineStart();
    if (code === 'KeyB' && !e.repeat) this.toggleSeatbelt();
    if (code === 'KeyL' && !e.repeat) this.cycleLights();
    if (code === 'KeyZ' && !e.repeat) this.toggleBlinker('left');
    if (code === 'KeyX' && !e.repeat) this.toggleBlinker('right');
    if (code === 'KeyV' && !e.repeat) this.cycleCamera();
    if (code === 'KeyR' && !e.repeat) this.resetToRoad();
    if (code === 'KeyH') this.setHorn(true);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyH') this.setHorn(false);
  };

  private async loadGlb(url: string): Promise<THREE.Group> {
    const cached = this.glbCache.get(url);
    if (cached) return cached.clone(true);
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
      this.gltfLoader.load(url, resolve, undefined, reject);
    });
    this.glbCache.set(url, gltf.scene);
    return gltf.scene.clone(true);
  }

  private buildCarRig(raw: THREE.Group, car: CarSpec, colorHex: string): LoadedCarRig {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();

    // Auto-normalize newly imported GLB cars (scale to meters, orient along +Z, ground tires flush on Y=0!)
    if (car.autoNormalize) {
      raw.updateMatrixWorld(true);
      let box = new THREE.Box3().setFromObject(raw);
      const sz = new THREE.Vector3();
      box.getSize(sz);
      if (sz.x > sz.z * 1.15) {
        raw.rotation.y += Math.PI / 2;
      }
      if (car.yawOffset) {
        raw.rotation.y += car.yawOffset;
      }
      raw.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(raw);
      box.getSize(sz);
      if (sz.z > 0.001) {
        const s = car.length / sz.z;
        raw.scale.multiplyScalar(s);
      }
      raw.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(raw);
      const center = new THREE.Vector3();
      box.getCenter(center);
      raw.position.x -= center.x;
      raw.position.z -= center.z;
      raw.position.y -= box.min.y;
    }

    bodyGroup.add(raw);
    root.add(bodyGroup);

    const wheelsFL: THREE.Object3D[] = [];
    const wheelsFR: THREE.Object3D[] = [];
    const wheelsRear: THREE.Object3D[] = [];
    const steerPivots: { pivot: THREE.Group; wheel: THREE.Object3D }[] = [];
    const paintMats: THREE.MeshStandardMaterial[] = [];
    const headlightMats: THREE.MeshStandardMaterial[] = [];
    const brakeMats: THREE.MeshStandardMaterial[] = [];

    const toWrapSteer: { obj: THREE.Object3D; isLeft: boolean }[] = [];
    const allowShadows = !this.isSoftwareGl && this.graphicsQuality !== 'eco';

    raw.traverse((child) => {
      const nm = (child.name || '').toLowerCase();
      if (nm.includes('wheel_fl') || nm === 'wheel_lf' || nm === 'tire_28') {
        wheelsFL.push(child);
        toWrapSteer.push({ obj: child, isLeft: true });
      } else if (nm.includes('wheel_fr') || nm === 'wheel_rf' || nm === 'tire.001_29') {
        wheelsFR.push(child);
        toWrapSteer.push({ obj: child, isLeft: false });
      } else if (nm.includes('wheel_rl') || nm.includes('wheel_rr') || nm === 'wheel_lr' || nm === 'tire.002_30' || nm === 'tire.003_31') {
        wheelsRear.push(child);
      }

      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = allowShadows;
        mesh.receiveShadow = allowShadows;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const cloned = mats.map((m) => {
          const mat = m.clone() as THREE.MeshStandardMaterial & { transmission?: number };
          const mn = (mat.name || '').toLowerCase();
          // Strip expensive transmission render pass so budget phones (Galaxy M13) stay fast!
          if (typeof mat.transmission === 'number' && mat.transmission > 0) {
            mat.transmission = 0;
            mat.transparent = true;
            mat.opacity = 0.42;
            mat.roughness = 0.1;
            mat.metalness = 0.25;
          }
          if (mn.includes('paint') || mn === 'bmwcarpaint1' || mn === 'chassis') {
            mat.color.set(colorHex);
            mat.metalness = 0.58;
            mat.roughness = 0.24;
            mat.envMapIntensity = 1.25;
            paintMats.push(mat);
          } else if (mn.includes('glass')) {
            mat.metalness = 0.22;
            mat.roughness = 0.1;
            mat.envMapIntensity = 1.4;
          } else if (mn.includes('headlight_emissive')) {
            mat.emissive = new THREE.Color(0xfff7dc);
            mat.emissiveIntensity = 0.25;
            headlightMats.push(mat);
          } else if (mn.includes('brakelight_emissive')) {
            mat.emissive = new THREE.Color(0xff1e1e);
            mat.emissiveIntensity = 0.2;
            brakeMats.push(mat);
          }
          return mat;
        });
        mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
      }
    });

    // Wrap front wheels in steering pivot groups only when normalized prefab wheels exist
    if (!car.autoNormalize) {
      for (const item of toWrapSteer) {
        const parent = item.obj.parent;
        if (!parent) continue;
        const pivot = new THREE.Group();
        pivot.position.copy(item.obj.position);
        pivot.rotation.order = 'YXZ';
        parent.add(pivot);
        item.obj.position.set(0, 0, 0);
        pivot.add(item.obj);
        steerPivots.push({ pivot, wheel: item.obj });
      }
    }

    // Soft grounded contact shadow beneath the car (gives awesome grounding even with shadows OFF on M13!)
    const shGeo = new THREE.PlaneGeometry(Math.max(2.3, car.width * 1.42), Math.max(4.4, car.length * 1.18));
    shGeo.rotateX(-Math.PI / 2);
    const shCanvas = document.createElement('canvas');
    shCanvas.width = 128;
    shCanvas.height = 128;
    const sctx = shCanvas.getContext('2d')!;
    const grad = sctx.createRadialGradient(64, 64, 12, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0,0,0,0.62)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 128, 128);
    const shTex = new THREE.CanvasTexture(shCanvas);
    const shMat = new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false });
    const shMesh = new THREE.Mesh(shGeo, shMat);
    shMesh.position.y = 0.03;
    root.add(shMesh);

    return { root, bodyGroup, wheelsFL, wheelsFR, wheelsRear, steerPivots, paintMats, headlightMats, brakeMats };
  }

  public async loadPlayerCar(car: CarSpec, colorHex?: string): Promise<void> {
    this.currentCar = car;
    this.currentColor = colorHex || car.defaultColor;
    this.audio.setEngineType(car.engineType);
    if (this.carRig) {
      this.scene.remove(this.carRig.root);
      this.carRig = null;
    }
    try {
      const raw = await this.loadGlb(car.file);
      const rig = this.buildCarRig(raw, car, this.currentColor);
      this.carRig = rig;
      this.scene.add(rig.root);
      if (this.phase === 'menu') {
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
      } else {
        rig.root.position.copy(this.carPos);
        rig.root.rotation.y = this.physics.heading;
      }
      this.pushHud();
    } catch {
      this.pushAlert('تعذر تحميل نموذج السيارة 3D', 'danger');
    }
  }

  public setCarColor(hex: string): void {
    this.currentColor = hex;
    if (this.carRig) {
      for (const m of this.carRig.paintMats) {
        m.color.set(hex);
      }
    }
  }

  public setTransmission(mode: TransmissionMode): void {
    this.transmission = mode;
    if (mode === 'auto' && !this.physics.engineRunning) {
      this.physics.engineRunning = true;
      this.physics.stalled = false;
    }
    this.pushHud();
  }

  public setGraphicsQuality(q: GraphicsQuality): void {
    this.graphicsQuality = q;
    try {
      localStorage.setItem('tekhyat_quality', q);
    } catch {}
    const isEco = q === 'eco';
    const isBal = q === 'balanced';
    this.renderer.setPixelRatio(
      this.isSoftwareGl || isEco
        ? 1
        : Math.min(window.devicePixelRatio || 1, isBal ? 1.5 : 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !isEco;
    this.keyLight.castShadow = !this.isSoftwareGl && !isEco;
    this.camera.far = isEco ? 420 : isBal ? 750 : 1200;
    this.camera.updateProjectionMatrix();
    if (this.rainPoints) {
      this.rainPoints.geometry.setDrawRange(0, isEco ? 260 : isBal ? 560 : 900);
    }
    if (this.carRig) {
      const allowSh = !this.isSoftwareGl && !isEco;
      this.carRig.root.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          (c as THREE.Mesh).castShadow = allowSh;
          (c as THREE.Mesh).receiveShadow = allowSh;
        }
      });
    }
    this.applyWeather(this.weather);
    this.pushHud();
  }

  public applyWeather(w: WeatherMode): void {
    this.weather = w;
    const ecoBoost = this.graphicsQuality === 'eco' && w === 'night' ? 0.25 : 0;
    if (w === 'sunny') {
      this.scene.background = new THREE.Color(0x7fb4e6);
      this.scene.fog = new THREE.FogExp2(0x8ec0ec, 0.0018);
      this.keyLight.color.set(0xfff1d6);
      this.keyLight.intensity = 1.95;
      this.hemiLight.color.set(0xdbeafe);
      this.hemiLight.groundColor.set(0x5c5346);
      this.hemiLight.intensity = 0.9;
      this.renderer.toneMappingExposure = 1.1;
    } else if (w === 'sunset') {
      this.scene.background = new THREE.Color(0xd97d54);
      this.scene.fog = new THREE.FogExp2(0xc46b4d, 0.0023);
      this.keyLight.color.set(0xffb36b);
      this.keyLight.intensity = 1.65;
      this.hemiLight.color.set(0xfed7aa);
      this.hemiLight.groundColor.set(0x452c25);
      this.hemiLight.intensity = 0.72;
      this.renderer.toneMappingExposure = 1.05;
    } else if (w === 'night') {
      this.scene.background = new THREE.Color(0x0b1220);
      this.scene.fog = new THREE.FogExp2(0x0e1726, 0.0038);
      this.keyLight.color.set(0x7ca2d6);
      this.keyLight.intensity = 0.48 + ecoBoost;
      this.hemiLight.color.set(0x1e293b);
      this.hemiLight.groundColor.set(0x0a0f18);
      this.hemiLight.intensity = 0.42 + ecoBoost;
      this.renderer.toneMappingExposure = 1.02;
    } else {
      // rain
      this.scene.background = new THREE.Color(0x475569);
      this.scene.fog = new THREE.FogExp2(0x475569, 0.0042);
      this.keyLight.color.set(0xcbd5e1);
      this.keyLight.intensity = 0.85;
      this.hemiLight.color.set(0x94a3b8);
      this.hemiLight.groundColor.set(0x334155);
      this.hemiLight.intensity = 0.7;
      this.renderer.toneMappingExposure = 0.98;
    }
    if (this.rainPoints) {
      this.rainPoints.visible = w === 'rain' && this.phase === 'playing';
      const q = this.graphicsQuality;
      this.rainPoints.geometry.setDrawRange(0, q === 'eco' ? 260 : q === 'balanced' ? 560 : 900);
    }
    if (this.world) {
      this.world.roadMat.roughness = w === 'rain' ? 0.24 : 0.86;
      this.world.roadMat.metalness = w === 'rain' ? 0.35 : 0.05;
      const showLamps = w === 'night' || w === 'sunset' || w === 'rain';
      for (const b of this.world.lampLights) b.visible = showLamps;
    }
    this.pushHud();
  }

  public async startGame(mapId: string, car: CarSpec, colorHex: string, transmission: TransmissionMode, weather: WeatherMode): Promise<void> {
    await this.audio.unlock();
    this.phase = 'loading';
    this.loadingText = 'جاري تحميل الخريطة والسيارات...';
    this.loadingProgress = 12;
    this.currentMapId = mapId;
    this.transmission = transmission;
    this.garagePedestal.visible = false;
    this.pushHud();

    // Clear previous world & traffic
    if (this.world) {
      this.scene.remove(this.world.group);
      this.world.dispose();
      this.world = null;
    }
    this.clearTraffic();

    const meta = MAPS.find((m) => m.id === mapId) ?? MAPS[0];
    const res = await fetch(meta.file);
    const mapData = (await res.json()) as MapData;
    this.loadingProgress = 35;
    this.loadingText = 'بناء الطريق وإشارات المرور والرادارات...';
    this.pushHud();

    const built = buildWorld(mapData, this.renderer.capabilities.getMaxAnisotropy());
    this.world = built;
    this.scene.add(built.group);
    this.onWorldReady?.(built.minimapPath, built.bounds);

    this.loadingProgress = 62;
    this.loadingText = 'تحميل سيارتك 3D...';
    this.pushHud();
    await this.loadPlayerCar(car, colorHex);

    this.loadingProgress = 78;
    this.loadingText = 'إضافة حركة المرور ودوريات الشرطة...';
    this.pushHud();
    await this.spawnTrafficAndPolice(built, mapData);

    // Place player on right lane at start of route
    const startNd = sampleRoadAtS(built.nodes, built.totalLength, built.closed, 18);
    const rightLane = Math.max(1.8, built.roadWidth * 0.2);
    this.carPos.set(startNd.x + startNd.rx * rightLane, startNd.y, startNd.z + startNd.rz * rightLane);
    this.physics = createInitialPhysics(car);
    this.physics.heading = startNd.heading;
    this.physics.engineRunning = true;
    this.physics.gear = transmission === 'auto' ? 1 : 0;
    this.roadHintIdx = 0;

    this.distanceM = 0;
    this.score = 0;
    this.nearMissCount = 0;
    this.nearMissCombo = 0;
    this.comboTimer = 0;
    this.currentSpeedLimit = mapData.speedLimit;
    this.currentPlaceAr = mapData.places?.[0]?.ar || mapData.nameAr;
    this.currentSign = null;
    this.seatbelt = false;
    this.headlights = weather === 'night';
    this.highBeam = false;
    this.leftBlinker = false;
    this.rightBlinker = false;
    this.hazard = false;
    this.policeChasing = false;
    this.policeDistanceM = 999;
    this.latestTicket = null;
    this.alerts = [];

    if (this.carRig) {
      this.carRig.root.position.copy(this.carPos);
      this.carRig.root.rotation.set(0, this.physics.heading, 0);
    }
    this.camCurPos.set(
      this.carPos.x - Math.sin(this.physics.heading) * 8.5,
      this.carPos.y + 3.4,
      this.carPos.z - Math.cos(this.physics.heading) * 8.5
    );
    this.camCurLook.set(this.carPos.x, this.carPos.y + 1.2, this.carPos.z);

    this.applyWeather(weather);
    this.loadingProgress = 100;
    this.phase = this.profile.licensePoints <= 0 ? 'suspended' : 'playing';
    if (this.phase === 'playing') {
      this.pushAlert('اربط حزام الأمان قبل المرور بالحاجز الأمني', 'warning', 5.5);
    }
    this.pushHud();
  }

  private clearTraffic(): void {
    while (this.trafficGroup.children.length > 0) {
      this.trafficGroup.remove(this.trafficGroup.children[0]);
    }
    this.traffic = [];
    this.checkpointPoliceCars = [];
    this.policeCar = null;
    this.policeRedBar = null;
    this.policeBlueBar = null;
  }

  private async spawnTrafficAndPolice(built: BuiltWorld, mapData: MapData): Promise<void> {
    // Load unique traffic GLBs in parallel (super fast from cache!)
    const loadedTemplates: { file: string; kind: string; speedMin: number; speedMax: number; proto: THREE.Group }[] = [];
    const slice = TRAFFIC_MODEL_FILES.slice(0, 9);
    await Promise.all(
      slice.map(async (item) => {
        try {
          const proto = await this.loadGlb(item.file);
          loadedTemplates.push({ ...item, proto });
        } catch {
          // Ignore single missing model
        }
      })
    );

    const hw = built.roadWidth / 2;
    const lanePositions = mapData.lanes >= 4 ? [hw * 0.65, hw * 0.22] : [hw * 0.45];
    const palette = ['#f1f5f9', '#cbd5e1', '#1e293b', '#94a3b8', '#b91c1c', '#1d4ed8', '#eab308', '#059669'];
    const maxTraffic = this.graphicsQuality === 'eco' ? 12 : this.graphicsQuality === 'balanced' ? 18 : 26;
    const trafficCount = Math.min(maxTraffic, Math.max(8, Math.floor(built.totalLength / 420)));

    for (let i = 0; i < trafficCount && loadedTemplates.length > 0; i++) {
      const tpl = loadedTemplates[i % loadedTemplates.length];
      const obj = tpl.proto.clone(true);
      const col = palette[(i * 7) % palette.length];
      obj.traverse((ch) => {
        if ((ch as THREE.Mesh).isMesh) {
          const m = ch as THREE.Mesh;
          if (m.material && !Array.isArray(m.material)) {
            const mat = m.material as THREE.MeshStandardMaterial;
            if ((mat.name || '').toLowerCase().includes('paint')) {
              const cloned = mat.clone();
              cloned.color.set(col);
              cloned.roughness = 0.35;
              cloned.metalness = 0.4;
              m.material = cloned;
            }
          }
        }
      });

      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const laneIdx = i % lanePositions.length;
      const laneOffset = dir * lanePositions[laneIdx];
      const s = ((i + 1) / (trafficCount + 1)) * built.totalLength;
      const nd = sampleRoadAtS(built.nodes, built.totalLength, built.closed, s);
      obj.position.set(nd.x + nd.rx * laneOffset, nd.y, nd.z + nd.rz * laneOffset);
      obj.rotation.y = dir === 1 ? nd.heading : nd.heading + Math.PI;
      this.trafficGroup.add(obj);

      const speedKmh = tpl.speedMin + Math.random() * (tpl.speedMax - tpl.speedMin);
      this.traffic.push({
        obj,
        s,
        laneOffset,
        speedMs: speedKmh / 3.6,
        dir,
        kind: tpl.kind,
        halfLen: tpl.kind === 'bus' ? 5.2 : tpl.kind === 'truck' ? 3.8 : tpl.kind === 'moto' ? 1.1 : 2.25,
        halfWid: tpl.kind === 'bus' ? 1.35 : tpl.kind === 'truck' ? 1.25 : tpl.kind === 'moto' ? 0.5 : 0.96,
        nearMissedAt: -999,
      });
    }

    // Build Algerian Police Cruiser (real golf7.glb dressed white + navy blue DGSN stripe + flashing lightbar!)
    const makePoliceCar = async (): Promise<THREE.Group | null> => {
      try {
        const raw = await this.loadGlb('/models/cars/golf7.glb');
        raw.traverse((ch) => {
          if ((ch as THREE.Mesh).isMesh) {
            const m = ch as THREE.Mesh;
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            const mapped = mats.map((mm) => {
              const nm = (mm.name || '').toLowerCase();
              if (nm.includes('paint')) {
                const c = mm.clone() as THREE.MeshStandardMaterial;
                c.color.set('#f8fafc');
                c.metalness = 0.25;
                c.roughness = 0.28;
                return c;
              }
              return mm;
            });
            m.material = Array.isArray(m.material) ? mapped : mapped[0];
          }
        });
        // Add police roof lightbar
        const barBase = new THREE.Mesh(
          new THREE.BoxGeometry(1.18, 0.12, 0.28),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
        );
        barBase.position.set(0, 1.54, 0.1);
        const rLight = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.26), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
        rLight.position.set(0.32, 1.55, 0.1);
        rLight.name = 'bar_red';
        const bLight = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.26), new THREE.MeshBasicMaterial({ color: 0x2563eb }));
        bLight.position.set(-0.32, 1.55, 0.1);
        bLight.name = 'bar_blue';
        // Side blue DGSN band decals
        const bandMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.35 });
        const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 2.7), bandMat);
        bandL.position.set(0.91, 0.72, 0.05);
        const bandR = bandL.clone();
        bandR.position.x = -0.91;
        raw.add(barBase, rLight, bLight, bandL, bandR);
        return raw;
      } catch {
        return null;
      }
    };

    const chaseUnit = await makePoliceCar();
    if (chaseUnit) {
      this.policeCar = chaseUnit;
      this.policeRedBar = chaseUnit.getObjectByName('bar_red') as THREE.Mesh | null;
      this.policeBlueBar = chaseUnit.getObjectByName('bar_blue') as THREE.Mesh | null;
      chaseUnit.visible = false;
      this.trafficGroup.add(chaseUnit);

      // Station cloned police cruisers at every checkpoint!
      for (const cp of built.checkpoints) {
        const parked = chaseUnit.clone(true);
        parked.visible = true;
        parked.position.copy(cp.carAnchor);
        parked.rotation.y = cp.carHeading;
        this.trafficGroup.add(parked);
        this.checkpointPoliceCars.push(parked);
      }
    }
  }

  public setTouchInput(partial: Partial<InputState>): void {
    Object.assign(this.input, partial);
  }

  public shiftUp(): void {
    this.audio.unlock();
    const maxGear = this.currentCar.gearRatios.length - 1;
    this.changeGear(Math.min(maxGear, this.physics.gear + 1));
  }

  public shiftDown(): void {
    this.audio.unlock();
    this.changeGear(Math.max(-1, this.physics.gear - 1));
  }

  public setGear(g: number): void {
    this.audio.unlock();
    this.changeGear(g);
  }

  private changeGear(target: number): void {
    const ok = attemptGearChange(this.physics, this.currentCar, target, this.transmission, (ev) => this.handlePhysicsEvent(ev));
    if (ok) this.audio.playShift();
    this.pushHud();
  }

  public toggleEngineStart(): void {
    this.audio.unlock();
    toggleEngine(this.physics, this.currentCar, this.transmission, (ev) => this.handlePhysicsEvent(ev));
    this.pushHud();
  }

  public toggleSeatbelt(): void {
    this.audio.unlock();
    this.seatbelt = !this.seatbelt;
    this.pushAlert(this.seatbelt ? 'تم ربط حزام الأمان' : 'تم فك حزام الأمان', this.seatbelt ? 'success' : 'warning', 2.4);
    this.pushHud();
  }

  public cycleLights(): void {
    this.audio.unlock();
    if (!this.headlights) {
      this.headlights = true;
      this.highBeam = false;
      this.pushAlert('الأضواء العادية (Code) شغالة', 'info', 2.0);
    } else if (!this.highBeam) {
      this.highBeam = true;
      this.pushAlert('الأضواء العالية (Phare) شغالة', 'info', 2.0);
    } else {
      this.headlights = false;
      this.highBeam = false;
      this.pushAlert('تم إطفاء الأضواء', 'info', 2.0);
    }
    this.pushHud();
  }

  public toggleBlinker(side: 'left' | 'right' | 'hazard'): void {
    this.audio.unlock();
    if (side === 'hazard') {
      this.hazard = !this.hazard;
      this.leftBlinker = false;
      this.rightBlinker = false;
    } else if (side === 'left') {
      this.leftBlinker = !this.leftBlinker;
      this.rightBlinker = false;
      this.hazard = false;
    } else {
      this.rightBlinker = !this.rightBlinker;
      this.leftBlinker = false;
      this.hazard = false;
    }
    this.pushHud();
  }

  public setHorn(on: boolean): void {
    this.audio.setHorn(on, this.currentCar.engineType === 'diesel');
  }

  public cycleCamera(): void {
    const order: CameraMode[] = ['chase', 'hood', 'cockpit'];
    const i = order.indexOf(this.cameraMode);
    this.cameraMode = order[(i + 1) % order.length];
    this.pushHud();
  }

  public toggleMute(): void {
    this.audio.setMuted(!this.audio.isMuted());
    this.pushHud();
  }

  public setPaused(p: boolean): void {
    if (this.phase === 'playing' && p) this.phase = 'paused';
    else if (this.phase === 'paused' && !p) this.phase = 'playing';
    this.pushHud();
  }

  public returnToMenu(): void {
    this.phase = 'menu';
    this.setHorn(false);
    this.garagePedestal.visible = true;
    this.policeChasing = false;
    if (this.rainPoints) this.rainPoints.visible = false;
    if (this.world) {
      this.scene.remove(this.world.group);
      this.world.dispose();
      this.world = null;
    }
    this.clearTraffic();
    if (this.carRig) {
      this.carRig.root.position.set(0, 0, 0);
      this.carRig.root.rotation.set(0, 0, 0);
    }
    this.applyWeather(this.weather);
    this.pushHud();
  }

  public resetToRoad(): void {
    if (!this.world) return;
    const q = queryNearestRoad(this.world.nodes, this.carPos.x, this.carPos.z, this.roadHintIdx);
    const lane = Math.max(1.8, this.world.roadWidth * 0.22);
    this.carPos.set(q.node.x + q.node.rx * lane, q.node.y, q.node.z + q.node.rz * lane);
    this.physics.heading = q.node.heading;
    this.physics.speedMs = 0;
    this.physics.gear = this.transmission === 'auto' ? 1 : 0;
    this.physics.rpm = this.physics.engineRunning ? this.currentCar.idleRpm : 0;
    this.pushAlert('تمت إعادة السيارة للمسار', 'info', 2.0);
  }

  public payTicketById(id: number): boolean {
    const ok = payTicket(this.profile, id);
    this.pushHud();
    return ok;
  }

  public payAllPendingTickets(): number {
    const n = payAllTickets(this.profile);
    this.pushHud();
    return n;
  }

  public restoreDriverLicense(): void {
    restoreLicense(this.profile);
    if (this.phase === 'suspended') this.phase = 'playing';
    this.pushAlert('تم استرجاع رخصة السياقة (24 نقطة)', 'success', 3.5);
    this.pushHud();
  }

  public dismissLatestTicket(): void {
    this.latestTicket = null;
    this.pushHud();
  }

  private pushAlert(textAr: string, level: FaultAlert['level'], durSec = 3.2): void {
    const now = performance.now();
    // Deduplicate same active alert
    this.alerts = this.alerts.filter((a) => a.textAr !== textAr && a.expiresAt > now);
    this.alerts.unshift({ id: `${now}-${Math.random()}`, textAr, level, expiresAt: now + durSec * 1000 });
    if (this.alerts.length > 3) this.alerts.length = 3;
  }

  private handlePhysicsEvent(ev: PhysicsEvent): void {
    switch (ev.type) {
      case 'stall':
        this.pushAlert('انطفأ المحرك (Calage)! اضغط اللمبرياج وأعد التشغيل', 'danger', 4.5);
        this.audio.playBump(false, 0.9);
        this.shakeAmp = Math.max(this.shakeAmp, 0.25);
        break;
      case 'gear-grind':
        this.pushAlert('قرمشة في البوات! اضغط اللمبرياج قبل تغيير الفيتاس', 'danger', 3.2);
        this.audio.playGearGrind();
        this.shakeAmp = Math.max(this.shakeAmp, 0.14);
        break;
      case 'over-rev':
        this.pushAlert('خطر! فرط دوران المحرك (Money Shift)', 'danger', 3.5);
        this.audio.playGearGrind();
        break;
      case 'clutch-overheat':
        this.pushAlert('اللمبرياج سخن بزاف! حرّر الدواسة قليلاً', 'warning', 3.6);
        break;
      case 'brake-fade':
        this.pushAlert('الفرامل سخنت! استعمل فرملة المحرك', 'warning', 3.6);
        break;
      case 'lug':
        this.pushAlert('الفيتاس ثقيل على السرعة — انزل في الفيتاس', 'warning', 2.6);
        break;
      case 'starter-need-clutch':
        this.pushAlert('للتشغيل: حط N أو اضغط على اللمبرياج أولاً', 'warning', 3.2);
        break;
      case 'engine-start':
        this.audio.playStarter();
        this.pushAlert('تم تشغيل المحرك', 'success', 2.0);
        break;
      case 'engine-stop':
        this.pushAlert('تم إطفاء المحرك', 'info', 2.0);
        break;
      case 'bump-hard':
        this.audio.playBump(true, ev.intensity ?? 0.9);
        this.shakeAmp = Math.max(this.shakeAmp, 0.48);
        this.pushAlert('خبطت الدودان بقوة! الضرر في السوسپونسيون', 'danger', 3.2);
        break;
      case 'bump-soft':
        this.audio.playBump(false, ev.intensity ?? 0.5);
        this.shakeAmp = Math.max(this.shakeAmp, 0.16);
        break;
    }
  }

  private issueInfraction(kind: InfractionKind, recordedSpeed?: number, limit?: number): void {
    const t = issueTicket(this.profile, kind, recordedSpeed, limit);
    this.latestTicket = t;
    this.pushAlert(`بروسي جديد: ${t.titleAr} (-${t.fineDa} دج)`, 'danger', 4.5);
    if (this.profile.licensePoints <= 0) {
      this.phase = 'suspended';
      this.physics.speedMs = 0;
      this.setHorn(false);
    }
    this.pushHud();
  }

  private emitSmoke(x: number, y: number, z: number, count = 1): void {
    for (let i = 0; i < count; i++) {
      this.smokeData.push({
        x: x + (Math.random() - 0.5) * 0.4,
        y: y + 0.15,
        z: z + (Math.random() - 0.5) * 0.4,
        vx: (Math.random() - 0.5) * 1.4,
        vy: 0.7 + Math.random() * 0.8,
        vz: (Math.random() - 0.5) * 1.4,
        life: 0.85,
      });
    }
    if (this.smokeData.length > 45) this.smokeData.splice(0, this.smokeData.length - 45);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.simTime += dt;

    if (this.phase === 'menu' || this.phase === 'loading') {
      this.updateGarage(dt);
    } else if (this.phase === 'playing') {
      this.updateDriving(dt);
    }

    this.renderer.render(this.scene, this.camera);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.055) {
      this.hudTimer = 0;
      this.pushHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateGarage(dt: number): void {
    this.orbitAngle += dt * 0.28;
    const dist = 6.2;
    this.camera.position.set(Math.sin(this.orbitAngle) * dist, 2.05, Math.cos(this.orbitAngle) * dist);
    this.camera.lookAt(0, 0.85, 0);
    this.camera.fov = 42;
    this.camera.updateProjectionMatrix();
    this.keyLight.position.set(16, 22, 18);
    this.keyLight.target.position.set(0, 0.8, 0);
    if (this.carRig) {
      this.carRig.root.rotation.y = 0;
      for (const sp of this.carRig.steerPivots) sp.pivot.rotation.y = 0.22;
      for (const m of this.carRig.headlightMats) m.emissiveIntensity = 1.6;
      for (const m of this.carRig.brakeMats) m.emissiveIntensity = 0.55;
    }
    this.audio.update({
      active: false,
      engineRunning: false,
      rpm: 0,
      maxRpm: this.currentCar.maxRpm,
      throttle: 0,
      pitchMul: 1,
      skid: 0,
      raining: false,
      beltWarn: false,
      policeChasing: false,
      policeDistM: 999,
      dt,
    });
  }

  private getEffectiveInput(dt: number): InputState {
    const kLeft = this.keys.has('ArrowLeft') || this.keys.has('KeyA') ? 1 : 0;
    const kRight = this.keys.has('ArrowRight') || this.keys.has('KeyD') ? 1 : 0;
    const kGas = this.keys.has('ArrowUp') || this.keys.has('KeyW') ? 1 : 0;
    const kBrake = this.keys.has('ArrowDown') || this.keys.has('KeyS') ? 1 : 0;
    const kClutch = this.keys.has('KeyC') || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 1 : 0;
    const kHandbrake = this.keys.has('Space');

    this.keyClutch += (kClutch - this.keyClutch) * Math.min(1, dt * 11);

    return {
      steer: Math.max(-1, Math.min(1, this.input.steer + (kRight - kLeft))),
      throttle: Math.max(this.input.throttle, kGas),
      brake: Math.max(this.input.brake, kBrake),
      clutch: Math.max(this.input.clutch, this.keyClutch),
      handbrake: this.input.handbrake || kHandbrake,
    };
  }

  private updateDriving(dt: number): void {
    const world = this.world;
    if (!world) return;

    const eff = this.getEffectiveInput(dt);
    const q = queryNearestRoad(world.nodes, this.carPos.x, this.carPos.z, this.roadHintIdx);
    this.roadHintIdx = q.idx;
    const nd = q.node;

    // Slope aligned with player's heading
    const dotHeading = Math.sin(this.physics.heading) * nd.tx + Math.cos(this.physics.heading) * nd.tz;
    const slopeRad = nd.slopeRad * (dotHeading >= 0 ? 1 : -1);
    this.slopeDeg = Math.round((slopeRad * 180) / Math.PI);

    // Step realistic car physics
    const { steerTurnRate } = stepPhysics(
      this.physics,
      this.currentCar,
      eff,
      this.transmission,
      slopeRad,
      this.weather === 'rain',
      dt,
      (ev) => this.handlePhysicsEvent(ev)
    );

    // Move car in XZ
    this.carPos.x += Math.sin(this.physics.heading) * this.physics.speedMs * dt;
    this.carPos.z += Math.cos(this.physics.heading) * this.physics.speedMs * dt;

    // Keep within guardrails with bounce friction
    const qAfter = queryNearestRoad(world.nodes, this.carPos.x, this.carPos.z, this.roadHintIdx);
    const maxLat = world.roadWidth / 2 - 0.85;
    if (Math.abs(qAfter.lateralOffset) > maxLat) {
      const sign = Math.sign(qAfter.lateralOffset);
      const excess = Math.abs(qAfter.lateralOffset) - maxLat;
      this.carPos.x -= qAfter.node.rx * sign * excess;
      this.carPos.z -= qAfter.node.rz * sign * excess;
      if (Math.abs(this.physics.speedMs) > 6 && this.crashCooldown <= 0) {
        this.audio.playCrash(Math.min(0.8, Math.abs(this.physics.speedMs) / 30));
        this.shakeAmp = Math.max(this.shakeAmp, 0.28);
        this.crashCooldown = 0.65;
      }
      this.physics.speedMs *= 0.92;
    }

    // Track lane change without blinker near police
    const laneIdx = Math.floor((qAfter.lateralOffset + world.roadWidth / 2) / (world.roadWidth / 4));
    this.noBlinkerCooldown = Math.max(0, this.noBlinkerCooldown - dt);
    if (
      laneIdx !== this.lastLaneIdx &&
      Math.abs(this.physics.speedMs) * 3.6 > 38 &&
      !this.leftBlinker &&
      !this.rightBlinker &&
      !this.hazard &&
      this.policeChasing &&
      this.noBlinkerCooldown <= 0
    ) {
      this.noBlinkerCooldown = 14;
      this.issueInfraction('no-blinker');
    }
    this.lastLaneIdx = laneIdx;

    // Smooth elevation tracking
    this.carPos.y += (qAfter.node.y - this.carPos.y) * Math.min(1, dt * 16);

    // Distance & score accumulation
    const stepDist = Math.abs(this.physics.speedMs) * dt;
    this.distanceM += stepDist;
    const kmh = Math.abs(this.physics.speedMs) * 3.6;
    if (kmh > 10 && !this.wrongWay) this.score += stepDist * (kmh / 60) * 0.2;

    // Wrong way detection (on right-hand side Algeria traffic: heading opposite tangent on right lane)
    const dirDot = Math.sin(this.physics.heading) * qAfter.node.tx + Math.cos(this.physics.heading) * qAfter.node.tz;
    const onRightSide = qAfter.lateralOffset > 0.8;
    const onLeftSide = qAfter.lateralOffset < -0.8;
    this.wrongWay = (onRightSide && dirDot < -0.35 && kmh > 15) || (onLeftSide && dirDot > 0.35 && kmh > 15);
    if (this.wrongWay) {
      this.wrongWayTimer += dt;
      if (this.wrongWayTimer > 3.8) {
        this.wrongWayTimer = 0;
        this.issueInfraction('wrong-way', kmh, this.currentSpeedLimit);
      }
    } else {
      this.wrongWayTimer = Math.max(0, this.wrongWayTimer - dt);
    }

    // Combo decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.nearMissCombo = 0;
    }

    // Update current place/district name
    if (world.places.length > 0) {
      let bestP = world.places[0];
      let bestD = Infinity;
      for (const pl of world.places) {
        const d = Math.abs(pl.s - qAfter.node.s);
        if (d < bestD) {
          bestD = d;
          bestP = pl;
        }
      }
      this.currentPlaceAr = bestP.ar;
    }

    // Detect nearby traffic signs & active speed limit
    let nearestSign: TrafficSignDef | null = null;
    let nearestSignD = 42;
    for (const sg of world.signs) {
      const ds = sg.s - qAfter.node.s;
      if (ds > -6 && ds < nearestSignD) {
        nearestSignD = ds;
        nearestSign = sg.def;
      }
      if (Math.abs(ds) < 9 && sg.speedLimitValue) {
        this.currentSpeedLimit = sg.speedLimitValue;
      }
    }
    this.currentSign = nearestSign;

    // Speed bumps (الدودانات)
    this.onSpeedBump = false;
    let minBumpD: number | null = null;
    for (const b of world.bumps) {
      const ds = b.s - qAfter.node.s;
      if (ds > 0 && ds < 110 && (minBumpD === null || ds < minBumpD)) minBumpD = Math.round(ds);
      const dist = Math.hypot(this.carPos.x - b.x, this.carPos.z - b.z);
      if (dist < 3.1) {
        this.onSpeedBump = true;
        if (this.simTime - this.lastBumpAt > 0.75) {
          this.lastBumpAt = this.simTime;
          triggerSpeedBump(this.physics, 1.0, (ev) => this.handlePhysicsEvent(ev));
          if (kmh > 55) {
            this.issueInfraction('dangerous-bump', kmh, 30);
          }
        }
      }
    }
    this.bumpAlertDist = minBumpD;

    // Speed radar cameras (رادارات)
    this.radarFlash = Math.max(0, this.radarFlash - dt * 2.5);
    for (const r of world.radars) {
      const d = Math.hypot(this.carPos.x - r.x, this.carPos.z - r.z);
      const showFlash = this.simTime - r.triggeredAt < 0.2;
      r.flashMesh.visible = showFlash;
      if (d < 13 && this.simTime - r.triggeredAt > 8) {
        const over = kmh - r.speedLimit;
        if (over > 10) {
          r.triggeredAt = this.simTime;
          this.radarFlash = 1.0;
          this.audio.playRadarShutter();
          if (over > 45) {
            this.issueInfraction('speeding-extreme', kmh, r.speedLimit);
            this.startPoliceChase(qAfter.node.s);
          } else if (over > 25) {
            this.issueInfraction('speeding-major', kmh, r.speedLimit);
          } else {
            this.issueInfraction('speeding-minor', kmh, r.speedLimit);
          }
        }
      }
    }

    // Police checkpoints (حواجز أمنية)
    let minCpD: number | null = null;
    const beaconPhase = Math.floor(this.simTime * 7) % 2 === 0;
    for (const cp of world.checkpoints) {
      cp.beaconRed.visible = beaconPhase;
      cp.beaconBlue.visible = !beaconPhase;
      const ds = cp.s - qAfter.node.s;
      if (ds > 0 && ds < 160 && (minCpD === null || ds < minCpD)) minCpD = Math.round(ds);
      if (Math.abs(ds) < 12 && this.simTime - cp.passedAt > 12) {
        cp.passedAt = this.simTime;
        if (kmh > 62) {
          this.issueInfraction('checkpoint-blow', kmh, 40);
          this.startPoliceChase(cp.s - 18);
        } else {
          if (!this.seatbelt) {
            this.issueInfraction('no-seatbelt');
          }
          if ((this.weather === 'night' || this.weather === 'rain') && !this.headlights) {
            this.issueInfraction('no-headlights-night');
          }
          if (this.seatbelt && (this.headlights || this.weather === 'sunny' || this.weather === 'sunset')) {
            this.score += 120;
            this.profile.walletDa += 500;
            saveProfile(this.profile);
            this.pushAlert('مرور نظامي بالحاجز الأمني! +500 دج', 'success', 3.0);
          }
        }
      }
    }
    this.checkpointDist = minCpD;

    // Night headlight enforcement outside checkpoints
    if (this.weather === 'night' && !this.headlights && kmh > 35 && Math.random() < dt * 0.06) {
      this.pushAlert('شغّل الأضواء! الرؤية ضعيفة في الليل', 'warning', 3.0);
    }

    // Update police chase AI
    this.updatePoliceChase(world, qAfter.node.s, qAfter.lateralOffset, kmh, dt);

    // Update traffic AI & Near-Miss ("تخياط!") detection
    this.crashCooldown = Math.max(0, this.crashCooldown - dt);
    this.updateTraffic(world, dt, kmh);

    // Update player GLB visual rig
    if (this.carRig) {
      this.carRig.root.position.copy(this.carPos);
      this.carRig.root.rotation.set(0, this.physics.heading, 0);
      this.carRig.bodyGroup.position.y = this.physics.heave;
      this.carRig.bodyGroup.rotation.set(-slopeRad + this.physics.pitch, 0, this.physics.roll);

      // Spin all wheels on local X, steer front pivots on local Y
      for (const w of this.carRig.wheelsRear) w.rotation.x = this.physics.wheelSpin;
      for (const sp of this.carRig.steerPivots) {
        sp.pivot.rotation.y = this.physics.steerAngle;
        sp.wheel.rotation.x = this.physics.wheelSpin;
      }

      // Live headlight & brakelight emissive feedback
      const hlIntensity = this.headlights ? (this.highBeam ? 3.2 : 2.1) : 0.2;
      for (const m of this.carRig.headlightMats) m.emissiveIntensity = hlIntensity;
      const blIntensity = eff.brake > 0.05 || eff.handbrake ? 3.2 : this.headlights ? 0.9 : 0.15;
      for (const m of this.carRig.brakeMats) m.emissiveIntensity = blIntensity;
    }

    // Headlight SpotLights casting real beam (disabled on eco M13 mode to protect Mali-G52 FPS!)
    const spotInt =
      this.graphicsQuality === 'eco'
        ? 0
        : this.headlights
        ? (this.highBeam ? 45 : 26) * (this.weather === 'night' ? 1.3 : 0.45)
        : 0;
    this.headSpotL.intensity = spotInt;
    this.headSpotR.intensity = spotInt;
    const fx = Math.sin(this.physics.heading);
    const fz = Math.cos(this.physics.heading);
    const rx = fz;
    const rz = -fx;
    this.headSpotL.position.set(this.carPos.x + fx * 1.9 + rx * 0.65, this.carPos.y + 0.9, this.carPos.z + fz * 1.9 + rz * 0.65);
    this.headSpotR.position.set(this.carPos.x + fx * 1.9 - rx * 0.65, this.carPos.y + 0.9, this.carPos.z + fz * 1.9 - rz * 0.65);
    this.headTarget.position.set(this.carPos.x + fx * 26, this.carPos.y + (this.highBeam ? 0.8 : 0.0), this.carPos.z + fz * 26);

    // Move shadow-casting directional sun along with player
    this.keyLight.position.set(this.carPos.x + 42, this.carPos.y + 68, this.carPos.z + 32);
    this.keyLight.target.position.copy(this.carPos);

    // Blinkers tick/tock sound
    if (this.leftBlinker || this.rightBlinker || this.hazard) {
      this.blinkerTimer += dt;
      if (this.blinkerTimer >= 0.42) {
        this.blinkerTimer = 0;
        this.blinkerOn = !this.blinkerOn;
        this.audio.playBlinker();
      }
    } else {
      this.blinkerOn = false;
      this.blinkerTimer = 0;
    }

    // Rain particle box follows car
    if (this.rainPoints && this.weather === 'rain') {
      this.rainPoints.visible = true;
      this.rainPoints.position.set(this.carPos.x, this.carPos.y, this.carPos.z);
      const posAttr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= 28 * dt;
        if (arr[i + 1] < -1) arr[i + 1] = 22;
      }
      posAttr.needsUpdate = true;
    }

    // Tire skid smoke & clutch overheat smoke
    if (this.physics.skidIntensity > 0.35 && kmh > 16) {
      this.emitSmoke(this.carPos.x - fx * 1.4, this.carPos.y, this.carPos.z - fz * 1.4, 1);
    }
    if (this.physics.clutchTemp > 84 && Math.random() < dt * 8) {
      this.emitSmoke(this.carPos.x + fx * 1.2, this.carPos.y + 0.55, this.carPos.z + fz * 1.2, 1);
    }
    if (this.smokePoints) {
      const posAttr = this.smokePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = this.smokeData.length - 1; i >= 0; i--) {
        const sp = this.smokeData[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.z += sp.vz * dt;
        sp.life -= dt * 1.1;
        if (sp.life <= 0) this.smokeData.splice(i, 1);
      }
      for (let i = 0; i < 45; i++) {
        if (i < this.smokeData.length) {
          arr[i * 3] = this.smokeData[i].x;
          arr[i * 3 + 1] = this.smokeData[i].y;
          arr[i * 3 + 2] = this.smokeData[i].z;
        } else {
          arr[i * 3] = 0;
          arr[i * 3 + 1] = -9999;
          arr[i * 3 + 2] = 0;
        }
      }
      posAttr.needsUpdate = true;
    }

    // Smooth camera choreography
    this.shakeAmp = Math.max(0, this.shakeAmp - dt * 1.8);
    const sx = (Math.random() - 0.5) * this.shakeAmp * 0.4;
    const sy = (Math.random() - 0.5) * this.shakeAmp * 0.35;

    if (this.cameraMode === 'hood') {
      _camPos.set(this.carPos.x + fx * 0.75 + sx, this.carPos.y + 1.26 + this.physics.heave + sy, this.carPos.z + fz * 0.75);
      _camLook.set(this.carPos.x + fx * 28, this.carPos.y + 0.9 - slopeRad * 12, this.carPos.z + fz * 28);
      this.camera.position.copy(_camPos);
      this.camera.lookAt(_camLook);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 64 + Math.min(12, kmh * 0.08), 5, dt);
    } else if (this.cameraMode === 'cockpit') {
      _camPos.set(
        this.carPos.x + fx * 0.08 + rx * 0.34 + sx * 0.5,
        this.carPos.y + 1.2 + this.physics.heave + sy * 0.5,
        this.carPos.z + fz * 0.08 + rz * 0.34
      );
      _camLook.set(this.carPos.x + fx * 30, this.carPos.y + 1.0 - slopeRad * 12, this.carPos.z + fz * 30);
      this.camera.position.copy(_camPos);
      this.camera.lookAt(_camLook);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 68 + Math.min(10, kmh * 0.06), 5, dt);
    } else {
      // Dynamic chase cam with spring damping & FOV boost
      const back = 7.4 + Math.min(1.6, kmh * 0.008);
      _camPos.set(
        this.carPos.x - fx * back + sx,
        this.carPos.y + 2.95 + sy,
        this.carPos.z - fz * back
      );
      _camLook.set(
        this.carPos.x + fx * 6.5,
        this.carPos.y + 1.15,
        this.carPos.z + fz * 6.5
      );
      this.camCurPos.x = THREE.MathUtils.damp(this.camCurPos.x, _camPos.x, 7.5, dt);
      this.camCurPos.y = THREE.MathUtils.damp(this.camCurPos.y, _camPos.y, 7.5, dt);
      this.camCurPos.z = THREE.MathUtils.damp(this.camCurPos.z, _camPos.z, 7.5, dt);
      this.camCurLook.x = THREE.MathUtils.damp(this.camCurLook.x, _camLook.x, 11, dt);
      this.camCurLook.y = THREE.MathUtils.damp(this.camCurLook.y, _camLook.y, 11, dt);
      this.camCurLook.z = THREE.MathUtils.damp(this.camCurLook.z, _camLook.z, 11, dt);
      this.camera.position.copy(this.camCurPos);
      this.camera.lookAt(this.camCurLook);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 56 + Math.min(14, kmh * 0.09) + Math.abs(steerTurnRate) * 2.0, 5, dt);
    }
    this.camera.updateProjectionMatrix();

    // Update audio engine
    this.audio.update({
      active: true,
      engineRunning: this.physics.engineRunning,
      rpm: this.physics.rpm,
      maxRpm: this.currentCar.maxRpm,
      throttle: eff.throttle,
      pitchMul: this.currentCar.soundPitch,
      skid: this.physics.skidIntensity,
      raining: this.weather === 'rain',
      beltWarn: !this.seatbelt && kmh > 18,
      policeChasing: this.policeChasing,
      policeDistM: this.policeDistanceM,
      dt,
    });
  }

  private startPoliceChase(spawnS: number): void {
    if (!this.policeCar || this.policeChasing) return;
    this.policeChasing = true;
    this.policeS = spawnS;
    this.policeLat = 2.6;
    this.policeSpeedMs = Math.max(22, Math.abs(this.physics.speedMs) * 0.9);
    this.policeCatchTimer = 0;
    this.policeCar.visible = true;
    this.pushAlert('دورية الشرطة تلاحقك! توقف لتلقي المخالفة أو اهرب', 'danger', 4.5);
  }

  private updatePoliceChase(world: BuiltWorld, playerS: number, playerLat: number, playerKmh: number, dt: number): void {
    if (!this.policeCar || !this.policeChasing) return;
    let diff = playerS - this.policeS;
    if (world.closed) {
      if (diff > world.totalLength / 2) diff -= world.totalLength;
      if (diff < -world.totalLength / 2) diff += world.totalLength;
    }
    const targetSpeed = diff > 14 ? Math.min(48, Math.abs(this.physics.speedMs) + 12) : Math.max(0, Math.abs(this.physics.speedMs) - 2);
    this.policeSpeedMs += (targetSpeed - this.policeSpeedMs) * Math.min(1, dt * 2.5);
    this.policeS += this.policeSpeedMs * dt;
    if (world.closed) {
      this.policeS = ((this.policeS % world.totalLength) + world.totalLength) % world.totalLength;
    }
    this.policeLat += (playerLat - this.policeLat) * Math.min(1, dt * 2.2);

    const nd = sampleRoadAtS(world.nodes, world.totalLength, world.closed, this.policeS);
    this.policeCar.position.set(nd.x + nd.rx * this.policeLat, nd.y, nd.z + nd.rz * this.policeLat);
    this.policeCar.rotation.y = nd.heading;

    const flash = Math.floor(this.simTime * 11) % 2 === 0;
    if (this.policeRedBar) this.policeRedBar.visible = flash;
    if (this.policeBlueBar) this.policeBlueBar.visible = !flash;

    this.policeDistanceM = Math.round(Math.hypot(this.carPos.x - this.policeCar.position.x, this.carPos.z - this.policeCar.position.z));

    if (this.policeDistanceM > 190) {
      this.policeChasing = false;
      this.policeCar.visible = false;
      this.score += 350;
      this.pushAlert('أفلتّ من دورية الشرطة! +350 نقطة', 'success', 3.5);
    } else if (this.policeDistanceM < 13 && playerKmh < 12) {
      this.policeCatchTimer += dt;
      if (this.policeCatchTimer > 1.3) {
        this.policeChasing = false;
        this.policeCar.visible = false;
        this.pushAlert('توقفت للدورية — تم تسجيل المحضر', 'warning', 3.5);
      }
    } else {
      this.policeCatchTimer = 0;
    }
  }

  private updateTraffic(world: BuiltWorld, dt: number, playerKmh: number): void {
    for (const ag of this.traffic) {
      ag.s += ag.dir * ag.speedMs * dt;
      if (world.closed) {
        ag.s = ((ag.s % world.totalLength) + world.totalLength) % world.totalLength;
      } else {
        if (ag.s > world.totalLength) ag.s = 0;
        if (ag.s < 0) ag.s = world.totalLength;
      }
      const nd = sampleRoadAtS(world.nodes, world.totalLength, world.closed, ag.s);
      ag.obj.position.set(nd.x + nd.rx * ag.laneOffset, nd.y, nd.z + nd.rz * ag.laneOffset);
      ag.obj.rotation.y = ag.dir === 1 ? nd.heading : nd.heading + Math.PI;

      // Distance check for Near-Miss ("تخياط!") & collision
      const dx = this.carPos.x - ag.obj.position.x;
      const dz = this.carPos.z - ag.obj.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 7.5) continue;

      // Local box approximation
      const cosH = Math.cos(-ag.obj.rotation.y);
      const sinH = Math.sin(-ag.obj.rotation.y);
      const lx = dx * cosH - dz * sinH;
      const lz = dx * sinH + dz * cosH;

      const hitX = ag.halfWid + this.currentCar.width * 0.48;
      const hitZ = ag.halfLen + this.currentCar.length * 0.48;

      if (Math.abs(lx) < hitX && Math.abs(lz) < hitZ) {
        // Collision!
        if (this.crashCooldown <= 0) {
          const severity = Math.min(1, playerKmh / 90);
          this.audio.playCrash(Math.max(0.35, severity));
          this.shakeAmp = Math.max(this.shakeAmp, 0.55 * Math.max(0.4, severity));
          this.physics.engineHealth = Math.max(10, this.physics.engineHealth - severity * 11);
          this.physics.suspensionHealth = Math.max(10, this.physics.suspensionHealth - severity * 8);
          this.physics.speedMs *= -0.18;
          this.nearMissCombo = 0;
          this.crashCooldown = 1.25;
          if (severity > 0.35) {
            this.issueInfraction('crash', playerKmh, this.currentSpeedLimit);
          } else {
            this.pushAlert('احتكاك بسيارة! انتبه للمسار', 'warning', 2.4);
          }
        }
        // Push player gently out
        _vec3.set(dx, 0, dz).normalize();
        this.carPos.x += _vec3.x * 0.65;
        this.carPos.z += _vec3.z * 0.65;
      } else if (
        dist < hitX + 1.55 &&
        playerKmh > 52 &&
        this.simTime - ag.nearMissedAt > 3.5 &&
        Math.abs(lz) < hitZ + 0.6
      ) {
        ag.nearMissedAt = this.simTime;
        this.nearMissCount++;
        this.nearMissCombo++;
        this.comboTimer = 4.2;
        const pts = Math.round((80 + playerKmh * 1.4) * Math.min(5, this.nearMissCombo));
        this.score += pts;
        this.profile.walletDa += Math.min(400, 100 + this.nearMissCombo * 50);
        this.pushAlert(
          this.nearMissCombo > 1 ? `تخياطة نار ×${this.nearMissCombo}! +${pts}` : `تخياطة نظيفة! +${pts}`,
          'success',
          1.8
        );
      }
    }
  }

  private pushHud(): void {
    const unpaid = this.profile.tickets.reduce((sum, t) => sum + (t.paid ? 0 : t.fineDa), 0);
    const now = performance.now();
    this.alerts = this.alerts.filter((a) => a.expiresAt > now);

    const dynTraffic: { x: number; z: number; isPolice?: boolean }[] = this.traffic.map((t) => ({ x: t.obj.position.x, z: t.obj.position.z }));
    if (this.policeChasing && this.policeCar) {
      dynTraffic.push({ x: this.policeCar.position.x, z: this.policeCar.position.z, isPolice: true });
    }

    _vec3b.set(0, 0, 0);
    this.onHud({
      phase: this.phase,
      speedKmh: Math.round(Math.abs(this.physics.speedMs) * 3.6),
      rpm: Math.round(this.physics.rpm),
      maxRpm: this.currentCar.maxRpm,
      redlineRpm: this.currentCar.redlineRpm,
      gear: this.physics.gear,
      clutchPos: this.physics.clutchPos,
      throttle: Math.max(this.input.throttle, this.keys.has('ArrowUp') || this.keys.has('KeyW') ? 1 : 0),
      brake: Math.max(this.input.brake, this.keys.has('ArrowDown') || this.keys.has('KeyS') ? 1 : 0),
      steerAngle: this.physics.steerAngle,
      handbrake: this.input.handbrake || this.keys.has('Space'),
      engineRunning: this.physics.engineRunning,
      stalled: this.physics.stalled,
      seatbelt: this.seatbelt,
      headlights: this.headlights,
      highBeam: this.highBeam,
      leftBlinker: this.leftBlinker && this.blinkerOn,
      rightBlinker: this.rightBlinker && this.blinkerOn,
      hazard: this.hazard && this.blinkerOn,
      clutchTemp: Math.round(this.physics.clutchTemp),
      brakeTemp: Math.round(this.physics.brakeTemp),
      engineHealth: Math.round(this.physics.engineHealth),
      gearboxHealth: Math.round(this.physics.gearboxHealth),
      suspensionHealth: Math.round(this.physics.suspensionHealth),
      slopeDeg: this.slopeDeg,
      absActive: this.physics.absActive,
      wrongWay: this.wrongWay,
      onSpeedBump: this.onSpeedBump,
      nearMissCount: this.nearMissCount,
      nearMissCombo: this.nearMissCombo,
      score: Math.round(this.score),
      distanceKm: Math.round((this.distanceM / 1000) * 100) / 100,
      speedLimit: this.currentSpeedLimit,
      currentPlaceAr: this.currentPlaceAr,
      currentSign: this.currentSign,
      policeChasing: this.policeChasing,
      policeDistanceM: this.policeDistanceM,
      radarFlash: this.radarFlash,
      bumpAlertDist: this.bumpAlertDist,
      checkpointDist: this.checkpointDist,
      walletDa: this.profile.walletDa,
      licensePoints: this.profile.licensePoints,
      tickets: this.profile.tickets,
      unpaidTotalDa: unpaid,
      latestTicket: this.latestTicket,
      alerts: this.alerts,
      transmission: this.transmission,
      weather: this.weather,
      camera: this.cameraMode,
      graphicsQuality: this.graphicsQuality,
      muted: this.audio.isMuted(),
      loadingText: this.loadingText,
      loadingProgress: this.loadingProgress,
      minimap: {
        px: this.carPos.x,
        pz: this.carPos.z,
        heading: this.physics.heading,
        traffic: dynTraffic,
        checkpoints: this.world ? this.world.checkpoints.map((c) => ({ x: c.x, z: c.z })) : [],
        radars: this.world ? this.world.radars.map((r) => ({ x: r.x, z: r.z })) : [],
        bumps: this.world ? this.world.bumps.map((b) => ({ x: b.x, z: b.z })) : [],
      },
      mapBounds: this.world ? this.world.bounds : { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObs.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.audio.dispose();
    if (this.world) this.world.dispose();
    this.dracoLoader.dispose();
    this.renderer.dispose();
  }
}
