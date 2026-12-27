import * as THREE from 'three';

export type MoodId = 'morning' | 'night' | 'sunset';
export type ViewId = 'hero' | 'arch' | 'abyss' | 'summit';

export const MOOD_ORDER: MoodId[] = ['morning', 'night', 'sunset'];
export const VIEW_ORDER: ViewId[] = ['hero', 'arch', 'abyss', 'summit'];

export const MOOD_LABELS: Record<MoodId, string> = {
  morning: '晨雾云海飞瀑',
  night: '潘多拉荧光夜幕',
  sunset: '暮金风暴霞光',
};

export interface CameraPreset {
  id: ViewId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  driftAmp: [number, number, number];
  driftFreq: number;
}

export interface IslandSpec {
  id: string;
  name: string;
  tier: 'hero' | 'mid' | 'distant';
  position: [number, number, number];
  radiusX: number;
  radiusZ: number;
  height: number;
  plateauHeight: number;
  seed: number;
  bobAmp: number;
  bobSpeed: number;
  bobPhase: number;
  isHeroArch?: boolean;
  canopyDensity: number;
  hasLanternFlora: boolean;
  satelliteCount: number;
}

export interface WaterfallSpec {
  id: string;
  islandId: string;
  /** Local offset from island center where water spills over cliff rim */
  startLocal: [number, number, number];
  /** Outward horizontal direction unit vector */
  outwardDir: [number, number];
  /** Width at cliff crest */
  crestWidth: number;
  /** Width near bottom plunge */
  bottomWidth: number;
  /** World Y height of plunge impact / mist basin */
  plungeY: number;
  /** Forward parabolic throw distance */
  throwDist: number;
  /** Optional intermediate terrace splash bounce */
  isUpperTier?: boolean;
  mistScale: number;
}

export interface VineBridgeSpec {
  fromIslandId: string;
  fromLocal: [number, number, number];
  toIslandId: string;
  toLocal: [number, number, number];
  sag: number;
  thickness: number;
  strandCount: number;
}

export interface SharedUniforms {
  uTime: { value: number };
  uNightMix: { value: number };
  uSunsetMix: { value: number };
  uBiolumeIntensity: { value: number };
  uPulseOrigin: { value: THREE.Vector3 };
  uPulseRadius: { value: number };
  uPulseStrength: { value: number };
  uPulseWidth: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uFogColor: { value: THREE.Color };
  uAmbientTint: { value: THREE.Color };
}

export interface DioramaStateInput {
  view?: ViewId | number;
  mood?: MoodId | number;
  pulse?: boolean | number;
  hudVisible?: boolean;
  time?: number;
}

export interface CameraPoseInput {
  position: [number, number, number];
  target: [number, number, number];
  fov?: number;
}

export interface DioramaMetrics {
  view: ViewId;
  mood: MoodId;
  time: number;
  pulseActive: boolean;
  pulseProgress: number;
  monolithCount: number;
  waterfallCount: number;
  vineCount: number;
  flyerCount: number;
  sporeCount: number;
  canopyInstances: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  fov: number;
  viewport: { width: number; height: number };
  audioEnabled: boolean;
  audioRmsTarget: [number, number];
  audioPeakLimit: number;
}

declare global {
  interface Window {
    __setDioramaState?: (state: DioramaStateInput) => void;
    __advanceSimulation?: (dt: number) => void;
    __setCameraPose?: (pose: CameraPoseInput) => void;
    __getDioramaMetrics?: () => DioramaMetrics;
  }
}
