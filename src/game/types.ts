export type TransmissionMode = 'manual' | 'auto';
export type ControlMode = 'arrows' | 'wheel' | 'gyro';
export type WeatherMode = 'sunny' | 'sunset' | 'night' | 'rain';
export type CameraMode = 'chase' | 'hood' | 'cockpit' | 'orbit';
export type GraphicsQuality = 'eco' | 'balanced' | 'high';
export type GamePhase = 'menu' | 'loading' | 'playing' | 'paused' | 'suspended';

export type EngineType = 'petrol' | 'diesel';
export type Drivetrain = 'FWD' | 'RWD' | 'AWD';

export interface CarSpec {
  id: string;
  nameAr: string;
  nameFr: string;
  brand: string;
  file: string;
  year: number;
  engineType: EngineType;
  hp: number;
  torqueNm: number;
  massKg: number;
  drivetrain: Drivetrain;
  maxRpm: number;
  redlineRpm: number;
  idleRpm: number;
  peakTorqueRpm: number;
  topSpeedKmh: number;
  grip: number;
  gearRatios: number[]; // index 0 = R, 1 = 1st, ...
  finalDrive: number;
  wheelRadius: number;
  wheelbase: number;
  width: number;
  length: number;
  soundPitch: number;
  defaultColor: string;
  colors: { nameAr: string; hex: string }[];
  priceDa: number;
  originTag: string;
  autoNormalize?: boolean;
  yawOffset?: number;
}

export interface MapMeta {
  id: string;
  nameAr: string;
  nameFr: string;
  subtitleAr: string;
  file: string;
  biome: 'coast' | 'city' | 'mountain' | 'desert';
  speedLimit: number;
  lanes: number;
  difficulty: 'سهل' | 'متوسط' | 'صعب';
  lengthKm: string;
  defaultWeather: WeatherMode;
}

export interface MapData {
  id: string;
  nameAr: string;
  nameFr: string;
  closed: boolean;
  roadWidth: number;
  lanes: number;
  speedLimit: number;
  biome: 'coast' | 'city' | 'mountain' | 'desert';
  points: [number, number, number][];
  places: { idx: number; ar: string; fr: string }[];
  defaultWeather: WeatherMode;
}

export type SignCategory = 'prohibition' | 'priority' | 'danger' | 'mandatory' | 'info';

export interface TrafficSignDef {
  id: string;
  category: SignCategory;
  nameAr: string;
  nameFr: string;
  descriptionAr: string;
  shape: 'circle-red' | 'circle-blue' | 'triangle' | 'octagon' | 'diamond' | 'rect-blue' | 'rect-green' | 'rect-white' | 'rect-yellow';
  value?: string;
  icon?:
    | 'no-overtake'
    | 'end-no-overtake'
    | 'no-entry'
    | 'no-parking'
    | 'no-stopping'
    | 'no-horn'
    | 'no-uturn'
    | 'no-left'
    | 'no-right'
    | 'no-trucks'
    | 'end-limit'
    | 'give-way'
    | 'stop'
    | 'priority'
    | 'end-priority'
    | 'bump'
    | 'curve-left'
    | 'curve-right'
    | 'double-curve'
    | 'pedestrian'
    | 'school'
    | 'slippery'
    | 'falling-rocks'
    | 'road-works'
    | 'traffic-light'
    | 'animals'
    | 'roundabout'
    | 'steep-up'
    | 'steep-down'
    | 'intersection'
    | 'arrow-right'
    | 'arrow-left'
    | 'arrow-up'
    | 'arrow-up-right'
    | 'keep-right'
    | 'keep-left'
    | 'parking'
    | 'hospital'
    | 'fuel'
    | 'radar'
    | 'police'
    | 'highway-city'
    | 'mosque';
  fineDa?: number;
  pointsPenalty?: number;
}

export interface PoliceTicket {
  id: number;
  code: string;
  titleAr: string;
  detailAr: string;
  fineDa: number;
  pointsLost: number;
  recordedSpeed?: number;
  speedLimit?: number;
  timestamp: string;
  paid: boolean;
}

export interface FaultAlert {
  id: string;
  textAr: string;
  level: 'warning' | 'danger' | 'info' | 'success';
  expiresAt: number;
}

export interface MinimapSample {
  x: number;
  z: number;
}

export interface MinimapDynamic {
  px: number;
  pz: number;
  heading: number;
  traffic: { x: number; z: number; isPolice?: boolean }[];
  checkpoints: { x: number; z: number }[];
  radars: { x: number; z: number }[];
  bumps: { x: number; z: number }[];
}

export interface HudSnapshot {
  phase: GamePhase;
  speedKmh: number;
  rpm: number;
  maxRpm: number;
  redlineRpm: number;
  gear: number; // -1 = R, 0 = N, 1..6 = forward
  clutchPos: number; // 0 = engaged (released), 1 = fully pressed
  throttle: number;
  brake: number;
  steerAngle: number;
  handbrake: boolean;
  engineRunning: boolean;
  stalled: boolean;
  seatbelt: boolean;
  headlights: boolean;
  highBeam: boolean;
  leftBlinker: boolean;
  rightBlinker: boolean;
  hazard: boolean;
  clutchTemp: number; // 0..100
  brakeTemp: number; // 0..100
  engineHealth: number; // 0..100
  gearboxHealth: number; // 0..100
  suspensionHealth: number; // 0..100
  slopeDeg: number;
  absActive: boolean;
  wrongWay: boolean;
  onSpeedBump: boolean;
  nearMissCount: number;
  nearMissCombo: number;
  score: number;
  distanceKm: number;
  speedLimit: number;
  currentPlaceAr: string;
  currentSign: TrafficSignDef | null;
  policeChasing: boolean;
  policeDistanceM: number;
  radarFlash: number;
  bumpAlertDist: number | null;
  checkpointDist: number | null;
  walletDa: number;
  licensePoints: number;
  tickets: PoliceTicket[];
  unpaidTotalDa: number;
  latestTicket: PoliceTicket | null;
  alerts: FaultAlert[];
  transmission: TransmissionMode;
  weather: WeatherMode;
  camera: CameraMode;
  graphicsQuality: GraphicsQuality;
  muted: boolean;
  loadingText: string;
  loadingProgress: number;
  minimap: MinimapDynamic;
  mapBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export interface InputState {
  steer: number; // -1 left, +1 right
  throttle: number; // 0..1
  brake: number; // 0..1
  clutch: number; // 0..1 (1 = pressed down)
  handbrake: boolean;
}
