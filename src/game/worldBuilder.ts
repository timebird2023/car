import * as THREE from 'three';
import { MapData, TrafficSignDef } from './types';
import { SIGN_BY_ID, TRAFFIC_SIGNS, getSignTexture } from './trafficSigns';

export interface RoadNode {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  rx: number;
  rz: number;
  s: number; // cumulative arc length
  heading: number;
  slopeRad: number;
}

export interface SpeedBumpObj {
  s: number;
  x: number;
  y: number;
  z: number;
  width: number;
  triggered: boolean;
}

export interface RadarObj {
  s: number;
  x: number;
  y: number;
  z: number;
  speedLimit: number;
  triggeredAt: number;
  flashMesh: THREE.Mesh;
}

export interface CheckpointObj {
  s: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  passedAt: number;
  beaconRed: THREE.Mesh;
  beaconBlue: THREE.Mesh;
  carAnchor: THREE.Vector3;
  carHeading: number;
}

export interface WorldSignObj {
  s: number;
  x: number;
  y: number;
  z: number;
  def: TrafficSignDef;
  speedLimitValue?: number;
}

export interface BuiltWorld {
  group: THREE.Group;
  nodes: RoadNode[];
  totalLength: number;
  closed: boolean;
  roadWidth: number;
  bumps: SpeedBumpObj[];
  radars: RadarObj[];
  checkpoints: CheckpointObj[];
  signs: WorldSignObj[];
  lampLights: THREE.Mesh[];
  waterMesh: THREE.Mesh | null;
  roadMat: THREE.MeshStandardMaterial;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  minimapPath: { x: number; z: number }[];
  places: { s: number; ar: string; fr: string }[];
  dispose: () => void;
}

function createAsphaltTexture(lanes: number, maxAnisotropy: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Base dark asphalt with subtle aggregate grain
  ctx.fillStyle = '#252830';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 28 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire wear ruts
  const laneCount = Math.max(2, lanes);
  const lw = 460 / laneCount;
  for (let l = 0; l < laneCount; l++) {
    const cx = 26 + l * lw + lw / 2;
    const g = ctx.createLinearGradient(cx - lw * 0.35, 0, cx + lw * 0.35, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.25, 'rgba(10,12,16,0.28)');
    g.addColorStop(0.5, 'rgba(0,0,0,0)');
    g.addColorStop(0.75, 'rgba(10,12,16,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - lw * 0.35, 0, lw * 0.7, 512);
  }

  // Solid white shoulders
  ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.fillRect(20, 0, 8, 512);
  ctx.fillRect(484, 0, 8, 512);

  // Center double yellow or solid white median divider
  ctx.fillStyle = 'rgba(250, 204, 21, 0.92)';
  ctx.fillRect(249, 0, 5, 512);
  ctx.fillRect(258, 0, 5, 512);

  // Dashed lane separators for 4-lane highways
  if (laneCount >= 4) {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.8)';
    for (let y = 0; y < 512; y += 128) {
      ctx.fillRect(26 + lw - 3, y + 18, 6, 70);
      ctx.fillRect(26 + lw * 3 - 3, y + 18, 6, 70);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  // Bump/roughness grain texture
  const bc = document.createElement('canvas');
  bc.width = 256;
  bc.height = 256;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const v = 90 + Math.floor(Math.random() * 85);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = maxAnisotropy;

  return { map, bump };
}

function createSpeedBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#18181b';
  for (let x = -64; x < 580; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x + 8, 128);
    ctx.lineTo(x - 24, 128);
    ctx.closePath();
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function createBuildingTexture(seed: number, biome: MapData['biome']): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const palettes: Record<MapData['biome'], string[]> = {
    coast: ['#e8dfd3', '#dcd2c4', '#d5e0e5', '#efe6d8', '#c8b8a6'],
    city: ['#e2d7c5', '#d6c5b3', '#cbd5e1', '#e5c9a8', '#cfc7bc'],
    mountain: ['#d6d3d1', '#c7c2bc', '#dfd6c8', '#b8b2a8'],
    desert: ['#d9a773', '#c8925a', '#e0b889', '#ba7e4a'],
  };
  const pal = palettes[biome];
  ctx.fillStyle = pal[seed % pal.length];
  ctx.fillRect(0, 0, 256, 256);

  // Subtle floor bands
  const floors = 5 + (seed % 3);
  const fh = 256 / floors;
  const cols = 4 + (seed % 2);
  const cw = 256 / cols;

  for (let f = 0; f < floors; f++) {
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, f * fh, 256, 3);
    for (let col = 0; col < cols; col++) {
      const lit = (seed * 17 + f * 7 + col * 13) % 5 === 0;
      ctx.fillStyle = lit ? 'rgba(253, 224, 71, 0.72)' : 'rgba(30, 41, 59, 0.78)';
      ctx.fillRect(col * cw + 10, f * fh + 10, cw - 20, fh - 18);
      // Small Algerian balcony rail
      ctx.fillStyle = 'rgba(241, 245, 249, 0.45)';
      ctx.fillRect(col * cw + 8, f * fh + fh - 10, cw - 16, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildRoadNodes(data: MapData): { nodes: RoadNode[]; totalLength: number } {
  const pts = data.points;
  const n = pts.length;
  const nodes: RoadNode[] = [];
  let s = 0;
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    if (i > 0) {
      s += Math.hypot(curr[0] - prev[0], curr[2] - prev[2]);
    }
    const dx = (!data.closed && i === n - 1 ? curr[0] - prev[0] : next[0] - prev[0]);
    const dy = (!data.closed && i === n - 1 ? curr[1] - prev[1] : next[1] - prev[1]);
    const dz = (!data.closed && i === n - 1 ? curr[2] - prev[2] : next[2] - prev[2]);
    const horiz = Math.max(0.001, Math.hypot(dx, dz));
    const total = Math.max(0.001, Math.hypot(dx, dy, dz));
    const tx = dx / total;
    const ty = dy / total;
    const tz = dz / total;
    // Right perpendicular in XZ plane (when facing +tangent with +Y up)
    const rx = -tz / Math.max(0.001, Math.hypot(tx, tz));
    const rz = tx / Math.max(0.001, Math.hypot(tx, tz));
    nodes.push({
      x: curr[0],
      y: curr[1],
      z: curr[2],
      tx,
      ty,
      tz,
      rx,
      rz,
      s,
      heading: Math.atan2(dx, dz),
      slopeRad: Math.atan2(dy, horiz),
    });
  }
  const last = pts[n - 1];
  const first = pts[0];
  const totalLength = data.closed ? s + Math.hypot(first[0] - last[0], first[2] - last[2]) : s;
  return { nodes, totalLength };
}

export function sampleRoadAtS(nodes: RoadNode[], totalLength: number, closed: boolean, sIn: number): RoadNode {
  const s = closed ? ((sIn % totalLength) + totalLength) % totalLength : Math.max(0, Math.min(totalLength, sIn));
  let lo = 0;
  let hi = nodes.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (nodes[mid].s <= s) lo = mid;
    else hi = mid;
  }
  const a = nodes[lo];
  const b = nodes[hi];
  const span = Math.max(0.001, b.s - a.s);
  const t = Math.max(0, Math.min(1, (s - a.s) / span));
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
    tx: a.tx + (b.tx - a.tx) * t,
    ty: a.ty + (b.ty - a.ty) * t,
    tz: a.tz + (b.tz - a.tz) * t,
    rx: a.rx + (b.rx - a.rx) * t,
    rz: a.rz + (b.rz - a.rz) * t,
    s,
    heading: a.heading + Math.atan2(Math.sin(b.heading - a.heading), Math.cos(b.heading - a.heading)) * t,
    slopeRad: a.slopeRad + (b.slopeRad - a.slopeRad) * t,
  };
}

export function queryNearestRoad(
  nodes: RoadNode[],
  x: number,
  z: number,
  hintIdx = -1
): { idx: number; node: RoadNode; lateralOffset: number; distSq: number } {
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintIdx >= 0 && hintIdx < nodes.length) {
    const window = 45;
    for (let d = -window; d <= window; d++) {
      const i = (hintIdx + d + nodes.length) % nodes.length;
      const nd = nodes[i];
      const dx = x - nd.x;
      const dz = z - nd.z;
      const dsq = dx * dx + dz * dz;
      if (dsq < bestDistSq) {
        bestDistSq = dsq;
        bestIdx = i;
      }
    }
  }
  // Fallback full scan if drifted far
  if (bestDistSq > 120 * 120 || hintIdx < 0) {
    for (let i = 0; i < nodes.length; i++) {
      const nd = nodes[i];
      const dx = x - nd.x;
      const dz = z - nd.z;
      const dsq = dx * dx + dz * dz;
      if (dsq < bestDistSq) {
        bestDistSq = dsq;
        bestIdx = i;
      }
    }
  }

  const node = nodes[bestIdx];
  const dx = x - node.x;
  const dz = z - node.z;
  const lateralOffset = dx * node.rx + dz * node.rz;
  return { idx: bestIdx, node, lateralOffset, distSq: bestDistSq };
}

export function buildWorld(data: MapData, maxAnisotropy: number): BuiltWorld {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const { nodes, totalLength } = buildRoadNodes(data);
  const hw = data.roadWidth / 2;

  // Bounds & minimap path
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const minimapPath: { x: number; z: number }[] = [];
  const stepMini = Math.max(1, Math.floor(nodes.length / 180));
  for (let i = 0; i < nodes.length; i++) {
    const nd = nodes[i];
    if (nd.x < minX) minX = nd.x;
    if (nd.x > maxX) maxX = nd.x;
    if (nd.z < minZ) minZ = nd.z;
    if (nd.z > maxZ) maxZ = nd.z;
    if (i % stepMini === 0) minimapPath.push({ x: nd.x, z: nd.z });
  }

  // === Wide ground base extending far beyond playable zone ===
  const groundColor =
    data.biome === 'desert' ? 0xd2a874 : data.biome === 'mountain' ? 0x5c6448 : data.biome === 'city' ? 0x525750 : 0x5b6a4e;
  const spanX = Math.max(14000, maxX - minX + 6000);
  const spanZ = Math.max(14000, maxZ - minZ + 6000);
  const groundGeo = track(new THREE.PlaneGeometry(spanX, spanZ));
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = track(new THREE.MeshStandardMaterial({ color: groundColor, roughness: 0.96, metalness: 0.0 }));
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.set((minX + maxX) / 2, -6.5, (minZ + maxZ) / 2);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // Mediterranean Sea plane on coastal maps
  let waterMesh: THREE.Mesh | null = null;
  if (data.biome === 'coast') {
    const wGeo = track(new THREE.PlaneGeometry(spanX * 1.4, spanZ * 0.9));
    wGeo.rotateX(-Math.PI / 2);
    const wMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x0b5d8a,
        roughness: 0.16,
        metalness: 0.25,
        clearcoat: 0.85,
        transparent: true,
        opacity: 0.92,
      })
    );
    waterMesh = new THREE.Mesh(wGeo, wMat);
    waterMesh.position.set((minX + maxX) / 2, -5.2, minZ - spanZ * 0.35 + 800);
    group.add(waterMesh);
  }

  // === Continuous Road Ribbon + Shoulder Embankment + Curbs ===
  const count = data.closed ? nodes.length + 1 : nodes.length;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const curbPos: number[] = [];
  const curbIdx: number[] = [];
  const embPos: number[] = [];
  const embIdx: number[] = [];

  for (let i = 0; i < count; i++) {
    const nd = nodes[i % nodes.length];
    const sUv = (i === nodes.length ? totalLength : nd.s) / 14;
    const lx = nd.x - nd.rx * hw;
    const lz = nd.z - nd.rz * hw;
    const rx = nd.x + nd.rx * hw;
    const rz = nd.z + nd.rz * hw;

    pos.push(lx, nd.y + 0.04, lz, rx, nd.y + 0.04, rz);
    uvs.push(0, sUv, 1, sUv);

    // Side concrete curbs
    const cw = hw + 1.0;
    curbPos.push(
      nd.x - nd.rx * cw, nd.y + 0.16, nd.z - nd.rz * cw,
      nd.x - nd.rx * hw, nd.y + 0.05, nd.z - nd.rz * hw,
      nd.x + nd.rx * hw, nd.y + 0.05, nd.z + nd.rz * hw,
      nd.x + nd.rx * cw, nd.y + 0.16, nd.z + nd.rz * cw
    );

    // Wide embankment skirts so elevated hills connect naturally to ground
    const ew = hw + 18;
    embPos.push(
      nd.x - nd.rx * ew, nd.y - 10, nd.z - nd.rz * ew,
      nd.x - nd.rx * cw, nd.y + 0.05, nd.z - nd.rz * cw,
      nd.x + nd.rx * cw, nd.y + 0.05, nd.z + nd.rz * cw,
      nd.x + nd.rx * ew, nd.y - 10, nd.z + nd.rz * ew
    );

    if (i < count - 1) {
      const base = i * 2;
      idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);

      const cb = i * 4;
      curbIdx.push(cb, cb + 4, cb + 1, cb + 1, cb + 4, cb + 5);
      curbIdx.push(cb + 2, cb + 6, cb + 3, cb + 3, cb + 6, cb + 7);

      embIdx.push(cb, cb + 4, cb + 1, cb + 1, cb + 4, cb + 5);
      embIdx.push(cb + 2, cb + 6, cb + 3, cb + 3, cb + 6, cb + 7);
    }
  }

  const roadGeo = track(new THREE.BufferGeometry());
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roadGeo.setIndex(idx);
  roadGeo.computeVertexNormals();

  const { map: asphaltMap, bump: asphaltBump } = createAsphaltTexture(data.lanes, maxAnisotropy);
  track(asphaltMap);
  track(asphaltBump);
  const roadMat = track(
    new THREE.MeshStandardMaterial({
      map: asphaltMap,
      bumpMap: asphaltBump,
      bumpScale: 0.04,
      roughness: 0.86,
      metalness: 0.05,
    })
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  const curbGeo = track(new THREE.BufferGeometry());
  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
  curbGeo.setIndex(curbIdx);
  curbGeo.computeVertexNormals();
  const curbMat = track(new THREE.MeshStandardMaterial({ color: 0xb8bcc4, roughness: 0.82, metalness: 0.05 }));
  const curbMesh = new THREE.Mesh(curbGeo, curbMat);
  curbMesh.receiveShadow = true;
  group.add(curbMesh);

  const embGeo = track(new THREE.BufferGeometry());
  embGeo.setAttribute('position', new THREE.Float32BufferAttribute(embPos, 3));
  embGeo.setIndex(embIdx);
  embGeo.computeVertexNormals();
  const embColor = data.biome === 'desert' ? 0xc49562 : data.biome === 'mountain' ? 0x6b6a5e : 0x56604b;
  const embMat = track(new THREE.MeshStandardMaterial({ color: embColor, roughness: 0.96, metalness: 0.0 }));
  group.add(new THREE.Mesh(embGeo, embMat));

  // === Guardrails along road edges (InstancedMesh) ===
  const railGeo = track(new THREE.BoxGeometry(0.22, 0.55, 8.2));
  const railMat = track(new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.45, metalness: 0.72 }));
  const railCount = Math.floor(totalLength / 12) * 2;
  const railInst = new THREE.InstancedMesh(railGeo, railMat, railCount);
  const dummy = new THREE.Object3D();
  let rIdx = 0;
  for (let s = 8; s < totalLength - 8 && rIdx + 1 < railCount; s += 12) {
    const nd = sampleRoadAtS(nodes, totalLength, data.closed, s);
    for (const side of [-1, 1]) {
      dummy.position.set(nd.x + nd.rx * side * (hw + 1.05), nd.y + 0.52, nd.z + nd.rz * side * (hw + 1.05));
      dummy.rotation.set(-nd.slopeRad, nd.heading, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      railInst.setMatrixAt(rIdx++, dummy.matrix);
    }
  }
  railInst.count = rIdx;
  railInst.instanceMatrix.needsUpdate = true;
  railInst.computeBoundingSphere();
  group.add(railInst);

  // === Street Lamps (InstancedMesh poles + glowing bulbs for Night!) ===
  const lampLights: THREE.Mesh[] = [];
  const lampPoleGeo = track(new THREE.CylinderGeometry(0.08, 0.13, 6.8, 6));
  const lampPoleMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.75 }));
  const lampStep = data.biome === 'desert' ? 140 : 62;
  const lampMax = Math.ceil(totalLength / lampStep);
  const lampInst = new THREE.InstancedMesh(lampPoleGeo, lampPoleMat, lampMax);
  const bulbGeo = track(new THREE.SphereGeometry(0.28, 8, 6));
  const bulbMat = track(new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
  let lIdx = 0;
  for (let s = 30; s < totalLength - 30 && lIdx < lampMax; s += lampStep) {
    const nd = sampleRoadAtS(nodes, totalLength, data.closed, s);
    const side = (lIdx % 2 === 0 ? 1 : -1);
    const lx = nd.x + nd.rx * side * (hw + 1.65);
    const lz = nd.z + nd.rz * side * (hw + 1.65);
    dummy.position.set(lx, nd.y + 3.4, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampInst.setMatrixAt(lIdx++, dummy.matrix);

    if (lIdx % 2 === 0) {
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(nd.x + nd.rx * side * (hw + 0.35), nd.y + 6.7, nd.z + nd.rz * side * (hw + 0.35));
      bulb.visible = false;
      group.add(bulb);
      lampLights.push(bulb);
    }
  }
  lampInst.count = lIdx;
  lampInst.instanceMatrix.needsUpdate = true;
  lampInst.computeBoundingSphere();
  group.add(lampInst);

  // === Speed Bumps (الدودانات) with 3D yellow/black striped humps ===
  const bumps: SpeedBumpObj[] = [];
  const bumpTex = track(createSpeedBumpTexture());
  const bumpMat = track(new THREE.MeshStandardMaterial({ map: bumpTex, roughness: 0.72, metalness: 0.05 }));
  const bumpGeo = track(new THREE.CylinderGeometry(0.95, 0.95, data.roadWidth - 0.8, 12, 1, false, 0, Math.PI));
  bumpGeo.rotateZ(Math.PI / 2);
  bumpGeo.scale(1, 0.24, 1.35);

  const bumpInterval = data.biome === 'city' ? 280 : data.biome === 'mountain' ? 420 : data.biome === 'coast' ? 480 : 900;
  for (let s = 175; s < totalLength - 180; s += bumpInterval) {
    const nd = sampleRoadAtS(nodes, totalLength, data.closed, s);
    const mesh = new THREE.Mesh(bumpGeo, bumpMat);
    mesh.position.set(nd.x, nd.y + 0.03, nd.z);
    mesh.rotation.y = nd.heading;
    mesh.receiveShadow = true;
    group.add(mesh);
    bumps.push({ s, x: nd.x, y: nd.y, z: nd.z, width: data.roadWidth, triggered: false });
  }

  // === Speed Radar Cameras (رادار ثابت) ===
  const radars: RadarObj[] = [];
  const radarBodyGeo = track(new THREE.BoxGeometry(0.85, 1.15, 0.65));
  const radarBodyMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6 }));
  const radarPoleGeo = track(new THREE.CylinderGeometry(0.11, 0.14, 3.4, 8));
  const flashGeo = track(new THREE.SphereGeometry(0.42, 8, 8));
  const flashMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  for (let s = 340; s < totalLength - 260; s += 680) {
    const nd = sampleRoadAtS(nodes, totalLength, data.closed, s);
    const rx = nd.x + nd.rx * (hw + 2.3);
    const rz = nd.z + nd.rz * (hw + 2.3);
    const pole = new THREE.Mesh(radarPoleGeo, lampPoleMat);
    pole.position.set(rx, nd.y + 1.7, rz);
    group.add(pole);
    const box = new THREE.Mesh(radarBodyGeo, radarBodyMat);
    box.position.set(rx, nd.y + 3.4, rz);
    box.rotation.y = nd.heading + Math.PI;
    group.add(box);
    const flash = new THREE.Mesh(flashGeo, flashMat);
    flash.position.set(rx - nd.tx * 0.4, nd.y + 3.45, rz - nd.tz * 0.4);
    flash.visible = false;
    group.add(flash);
    radars.push({ s, x: nd.x, y: nd.y, z: nd.z, speedLimit: data.speedLimit, triggeredAt: -999, flashMesh: flash });
  }

  // === Police Checkpoints (حواجز الشرطة / الدرك الوطني) ===
  const checkpoints: CheckpointObj[] = [];
  const coneGeo = track(new THREE.ConeGeometry(0.28, 0.72, 8));
  const coneMat = track(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 }));
  const barrierGeo = track(new THREE.BoxGeometry(3.4, 0.28, 0.25));
  const barrierRedMat = track(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 }));
  const beaconRedMat = track(new THREE.MeshBasicMaterial({ color: 0xff2222 }));
  const beaconBlueMat = track(new THREE.MeshBasicMaterial({ color: 0x2266ff }));
  const beaconGeo = track(new THREE.BoxGeometry(0.35, 0.35, 0.35));

  for (let s = 760; s < totalLength - 500; s += 1450) {
    const nd = sampleRoadAtS(nodes, totalLength, data.closed, s);
    // Orange cones flanking right side
    for (let c = 0; c < 4; c++) {
      const cNd = sampleRoadAtS(nodes, totalLength, data.closed, s - 16 + c * 9);
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(cNd.x + cNd.rx * (hw - 0.8), cNd.y + 0.36, cNd.z + cNd.rz * (hw - 0.8));
      group.add(cone);
    }
    // Red checkpoint barrier on shoulder
    const bar = new THREE.Mesh(barrierGeo, barrierRedMat);
    bar.position.set(nd.x + nd.rx * (hw + 1.4), nd.y + 1.0, nd.z + nd.rz * (hw + 1.4));
    bar.rotation.y = nd.heading;
    group.add(bar);

    const bRed = new THREE.Mesh(beaconGeo, beaconRedMat);
    bRed.position.set(nd.x + nd.rx * (hw + 2.5), nd.y + 2.4, nd.z + nd.rz * (hw + 2.5));
    group.add(bRed);

    const bBlue = new THREE.Mesh(beaconGeo, beaconBlueMat);
    bBlue.position.set(nd.x - nd.rx * (hw + 2.5), nd.y + 2.4, nd.z - nd.rz * (hw + 2.5));
    group.add(bBlue);

    checkpoints.push({
      s,
      x: nd.x,
      y: nd.y,
      z: nd.z,
      heading: nd.heading,
      passedAt: -999,
      beaconRed: bRed,
      beaconBlue: bBlue,
      carAnchor: new THREE.Vector3(nd.x + nd.rx * (hw + 3.4), nd.y, nd.z + nd.rz * (hw + 3.4)),
      carHeading: nd.heading - 0.35,
    });
  }

  // === ALL Algerian Traffic Signs Placed Along the Road ===
  const signs: WorldSignObj[] = [];
  const signPoleGeo = track(new THREE.CylinderGeometry(0.055, 0.065, 3.2, 6));
  const signBackMat = track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.55, metalness: 0.65 }));

  const addRoadSign = (s: number, defId: string, side: 1 | -1 = 1, speedVal?: number) => {
    const def = SIGN_BY_ID[defId];
    if (!def) return;
    const nd = sampleRoadAtS(nodes, totalLength, data.closed, s);
    const sx = nd.x + nd.rx * side * (hw + 2.05);
    const sz = nd.z + nd.rz * side * (hw + 2.05);

    const pole = new THREE.Mesh(signPoleGeo, signBackMat);
    pole.position.set(sx, nd.y + 1.6, sz);
    group.add(pole);

    const isWide = def.shape.startsWith('rect-');
    const pw = def.icon === 'highway-city' ? 3.2 : isWide ? 1.55 : 1.15;
    const ph = def.icon === 'highway-city' ? 1.55 : 1.15;
    const plateGeo = track(new THREE.PlaneGeometry(pw, ph));
    const tex = track(getSignTexture(defId, maxAnisotropy));
    const plateMat = track(new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.15, roughness: 0.42, metalness: 0.15, side: THREE.DoubleSide }));
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(sx, nd.y + (def.icon === 'highway-city' ? 3.55 : 3.05), sz);
    // Face oncoming driver
    plate.rotation.y = nd.heading + Math.PI;
    group.add(plate);

    signs.push({ s, x: sx, y: nd.y, z: sz, def, speedLimitValue: speedVal });
  };

  // Context-accurate warning signs ahead of bumps, radars, checkpoints
  for (const b of bumps) {
    addRoadSign(b.s - 62, 'danger-bump', 1);
    addRoadSign(b.s - 34, 'limit-30', 1, 30);
  }
  for (const r of radars) {
    addRoadSign(r.s - 90, 'info-radar', 1);
  }
  for (const cp of checkpoints) {
    addRoadSign(cp.s - 105, 'info-police', 1);
    addRoadSign(cp.s - 36, 'stop', 1);
  }

  // Place ALL remaining signs sequentially along the route so every sign literally appears in the 3D world!
  const cycleIds = TRAFFIC_SIGNS.map((t) => t.id);
  let signCursor = 0;
  for (let s = 45; s < totalLength - 60; s += 88) {
    const defId = cycleIds[signCursor % cycleIds.length];
    signCursor++;
    const def = SIGN_BY_ID[defId];
    const limitVal = def && def.category === 'prohibition' && def.value ? parseInt(def.value, 10) : undefined;
    addRoadSign(s, defId, signCursor % 3 === 0 ? -1 : 1, isNaN(limitVal ?? NaN) ? undefined : limitVal);
  }

  // Overhead highway blue/green city gantry signs every ~900m
  const citySignId =
    data.id === 'oran-corniche'
      ? 'info-dz-oran'
      : data.id === 'constantine-pass'
      ? 'info-dz-constantine'
      : data.id === 'sahara-n1'
      ? 'info-dz-sahara'
      : 'info-dz-algiers';
  const gantryGeo = track(new THREE.BoxGeometry(data.roadWidth + 4.4, 0.42, 0.42));
  const gantryLegGeo = track(new THREE.CylinderGeometry(0.18, 0.22, 6.8, 8));
  const gantryTex = track(getSignTexture(citySignId, maxAnisotropy));
  const gantryMat = track(new THREE.MeshStandardMaterial({ map: gantryTex, roughness: 0.35, metalness: 0.2, side: THREE.DoubleSide }));
  const gantrySignGeo = track(new THREE.PlaneGeometry(7.2, 2.7));
  for (let s = 260; s < totalLength - 260; s += 950) {
    const nd = sampleRoadAtS(nodes, totalLength, data.closed, s);
    const legL = new THREE.Mesh(gantryLegGeo, signBackMat);
    legL.position.set(nd.x - nd.rx * (hw + 2.1), nd.y + 3.4, nd.z - nd.rz * (hw + 2.1));
    const legR = new THREE.Mesh(gantryLegGeo, signBackMat);
    legR.position.set(nd.x + nd.rx * (hw + 2.1), nd.y + 3.4, nd.z + nd.rz * (hw + 2.1));
    const beam = new THREE.Mesh(gantryGeo, signBackMat);
    beam.position.set(nd.x, nd.y + 6.7, nd.z);
    beam.rotation.y = nd.heading;
    const board = new THREE.Mesh(gantrySignGeo, gantryMat);
    board.position.set(nd.x, nd.y + 6.7, nd.z);
    board.rotation.y = nd.heading + Math.PI;
    group.add(legL, legR, beam, board);
  }

  // === Roadside Buildings (InstancedMesh with Algerian apartment facade textures) ===
  const bldgMats = [0, 1, 2, 3].map((k) => {
    const tex = track(createBuildingTexture(k, data.biome));
    return track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0.05 }));
  });
  const bldgGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const bldgBuckets: THREE.Matrix4[][] = [[], [], [], []];
  const bStep = data.biome === 'city' ? 28 : data.biome === 'coast' ? 42 : data.biome === 'mountain' ? 88 : 180;
  for (let s = 20; s < totalLength - 20; s += bStep) {
    const nd = sampleRoadAtS(nodes, totalLength, data.closed, s);
    for (const side of [-1, 1]) {
      // Keep sea side open on coast maps for scenic views!
      if (data.biome === 'coast' && side === -1 && Math.sin(s * 0.01) > -0.2) continue;
      if (Math.random() < (data.biome === 'desert' ? 0.65 : 0.25)) continue;
      const dist = hw + 18 + Math.random() * 24;
      const bw = 12 + Math.random() * 14;
      const bd = 10 + Math.random() * 10;
      const bh = data.biome === 'desert' ? 5 + Math.random() * 7 : data.biome === 'city' ? 14 + Math.random() * 24 : 10 + Math.random() * 18;
      dummy.position.set(nd.x + nd.rx * side * dist, nd.y - 2 + bh / 2, nd.z + nd.rz * side * dist);
      dummy.rotation.set(0, nd.heading, 0);
      dummy.scale.set(bw, bh, bd);
      dummy.updateMatrix();
      bldgBuckets[Math.floor(Math.random() * bldgMats.length)].push(dummy.matrix.clone());
    }
  }
  bldgBuckets.forEach((mats, bi) => {
    if (mats.length === 0) return;
    const inst = new THREE.InstancedMesh(bldgGeo, bldgMats[bi], mats.length);
    mats.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  });

  // === Palms / Pines / Olive Trees (Composite 2-instanced trunk + crown) ===
  const trunkGeo = track(new THREE.CylinderGeometry(0.18, 0.34, 7.5, 6));
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.92 }));
  const crownGeo =
    data.biome === 'mountain'
      ? track(new THREE.ConeGeometry(2.6, 5.5, 7))
      : track(new THREE.DodecahedronGeometry(2.3, 0));
  const crownMat = track(
    new THREE.MeshStandardMaterial({
      color: data.biome === 'desert' ? 0x4d7c0f : data.biome === 'mountain' ? 0x2f4f2f : 0x3b6e22,
      roughness: 0.88,
    })
  );
  const treeStep = data.biome === 'desert' ? 68 : 26;
  const maxTrees = Math.ceil(totalLength / treeStep) * 2;
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTrees);
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, maxTrees);
  let tIdx = 0;
  for (let s = 15; s < totalLength - 15 && tIdx + 1 < maxTrees; s += treeStep) {
    const nd = sampleRoadAtS(nodes, totalLength, data.closed, s);
    for (const side of [-1, 1]) {
      if (Math.random() < 0.32) continue;
      const dist = hw + 5.5 + Math.random() * 14;
      const sc = 0.82 + Math.random() * 0.45;
      const tx = nd.x + nd.rx * side * dist;
      const tz = nd.z + nd.rz * side * dist;
      dummy.position.set(tx, nd.y + 3.2 * sc, tz);
      dummy.rotation.set(0, Math.random() * Math.PI, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(tIdx, dummy.matrix);

      dummy.position.set(tx, nd.y + (data.biome === 'mountain' ? 6.8 : 7.0) * sc, tz);
      dummy.scale.set(sc * 1.15, sc * 0.85, sc * 1.15);
      dummy.updateMatrix();
      crownInst.setMatrixAt(tIdx, dummy.matrix);
      tIdx++;
    }
  }
  trunkInst.count = tIdx;
  crownInst.count = tIdx;
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  group.add(trunkInst, crownInst);

  // === Mosque landmark dome + minaret near start on Coast/City ===
  if (data.biome === 'coast' || data.biome === 'city') {
    const mNd = sampleRoadAtS(nodes, totalLength, data.closed, Math.min(480, totalLength * 0.12));
    const mx = mNd.x + mNd.rx * (hw + 48);
    const mz = mNd.z + mNd.rz * (hw + 48);
    const mMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 }));
    const mBase = new THREE.Mesh(track(new THREE.BoxGeometry(26, 12, 22)), mMat);
    mBase.position.set(mx, mNd.y + 5, mz);
    const mDome = new THREE.Mesh(track(new THREE.SphereGeometry(9, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)), mMat);
    mDome.position.set(mx, mNd.y + 11, mz);
    const mTower = new THREE.Mesh(track(new THREE.BoxGeometry(4.5, 58, 4.5)), mMat);
    mTower.position.set(mx + 14, mNd.y + 28, mz - 6);
    group.add(mBase, mDome, mTower);
  }

  // Convert places to arc-length s values
  const places = (data.places || []).map((p) => {
    const clampedIdx = Math.max(0, Math.min(nodes.length - 1, p.idx));
    return { s: nodes[clampedIdx].s, ar: p.ar, fr: p.fr };
  });

  return {
    group,
    nodes,
    totalLength,
    closed: data.closed,
    roadWidth: data.roadWidth,
    bumps,
    radars,
    checkpoints,
    signs,
    lampLights,
    waterMesh,
    roadMat,
    bounds: { minX, maxX, minZ, maxZ },
    minimapPath,
    places,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
