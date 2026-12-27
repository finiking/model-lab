import * as THREE from 'three';

export type ViewIndex = 1 | 2 | 3 | 4;
export type MoodIndex = 0 | 1 | 2;

export interface CameraPreset {
  id: ViewIndex;
  label: string;
  keyLabel: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface DioramaStateInput {
  view?: ViewIndex;
  mood?: MoodIndex;
  resonance?: boolean;
  paused?: boolean;
  time?: number;
}

export interface CameraPoseInput {
  position: [number, number, number];
  target: [number, number, number];
}

export interface DioramaMetrics {
  fps: number;
  triangles: number;
  drawCalls: number;
  view: ViewIndex;
  mood: MoodIndex;
  resonanceActive: boolean;
  swordCount: number;
  peakCount: number;
}

export interface PeakSpec {
  id: string;
  name: string;
  center: [number, number, number];
  topY: number;
  bottomY: number;
  radiusX: number;
  radiusZ: number;
  seed: number;
  crystalCount: number;
  hasTerrace: boolean;
  terraceRadiusX?: number;
  terraceRadiusZ?: number;
  cragPeaks?: Array<{ dx: number; dz: number; height: number; radius: number }>;
}

export interface WaterfallSpec {
  id: string;
  top: THREE.Vector3;
  mid?: THREE.Vector3;
  bottom: THREE.Vector3;
  widthTop: number;
  widthBottom: number;
  archOut: number;
}

export interface MoodConfig {
  index: MoodIndex;
  name: string;
  dotColor: string;
  // Sky dome colors
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  skyNadir: string;
  sunColor: string;
  sunDirection: [number, number, number];
  sunSize: number;
  starIntensity: number;
  // Lights
  keyColor: string;
  keyIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  rimColor: string;
  rimIntensity: number;
  rimPosition: [number, number, number];
  // Fog & Horizon ink mountains
  fogColor: string;
  fogDensity: number;
  horizonNearColor: string;
  horizonFarColor: string;
  // Cloud sea
  cloudCrest: string;
  cloudMid: string;
  cloudTrough: string;
  cloudRim: string;
  // Waterfalls & Yaochi Pool
  waterfallCore: string;
  waterfallFoam: string;
  waterfallGlow: number;
  poolDeep: string;
  poolShallow: string;
  poolCaustic: string;
  // Emissive accents
  windowEmissive: string;
  windowIntensity: number;
  lanternColor: string;
  lanternIntensity: number;
  crystalColor: string;
  crystalIntensity: number;
  baguaPrimary: string;
  baguaSecondary: string;
  baguaIntensity: number;
  swordAuraColor: string;
  swordTrailColor: string;
  swordGlow: number;
  godRayColor: string;
  godRayBaseOpacity: number;
  // Postprocessing
  exposure: number;
  bloomThreshold: number;
  bloomStrength: number;
  bloomRadius: number;
  vignetteStrength: number;
  tintColor: string;
  tintStrength: number;
}

declare global {
  interface Window {
    __setDioramaState?: (state: DioramaStateInput) => void;
    __triggerResonance?: () => void;
    __advanceSimulation?: (dt: number) => void;
    __setCameraPose?: (pose: CameraPoseInput) => void;
    __getDioramaMetrics?: () => DioramaMetrics;
  }
}
