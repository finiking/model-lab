import * as THREE from 'three';

export type CameraViewId = 1 | 2 | 3 | 4;
export type MoodIndex = 0 | 1 | 2;

export interface CameraPreset {
  id: CameraViewId;
  name: string;
  shortLabel: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface AtmospherePreset {
  index: MoodIndex;
  name: string;
  // Sky dome shader colors
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  skySunColor: string;
  sunDirection: [number, number, number];
  starIntensity: number;
  // Scene lighting
  sunLightColor: string;
  sunLightIntensity: number;
  fillLightColor: string;
  fillLightIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  rimLightColor: string;
  rimLightIntensity: number;
  // Fog & distant horizon mountains
  fogColor: string;
  fogDensity: number;
  farMountainNear: string;
  farMountainFar: string;
  // Cloud ocean colors
  cloudLit: string;
  cloudMid: string;
  cloudShadow: string;
  cloudRim: string;
  // Waterfall & Yaochi pool
  waterCore: string;
  waterFoam: string;
  waterMist: string;
  waterEmissiveBoost: number;
  // Architecture & glowing accents
  windowEmissive: string;
  windowIntensity: number;
  lanternIntensity: number;
  crystalColor: string;
  crystalIntensity: number;
  baguaGold: string;
  baguaJade: string;
  baguaIntensity: number;
  swordAuraColor: string;
  swordTrailHead: string;
  swordTrailTail: string;
  godRayColor: string;
  godRayOpacity: number;
  // Post-processing
  exposure: number;
  bloomStrength: number;
  bloomThreshold: number;
  bloomRadius: number;
  vignetteTint: string;
  vignetteStrength: number;
}

export interface PeakSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  topY: number;
  bottomY: number;
  topRadiusX: number;
  topRadiusZ: number;
  cliffFlare: number;
  seed: number;
  hasCrystals: boolean;
  crystalCount: number;
}

export interface DioramaStatePatch {
  view?: CameraViewId;
  mood?: MoodIndex;
  resonance?: boolean;
  paused?: boolean;
  time?: number;
}

export interface DioramaMetrics {
  fps: number;
  triangles: number;
  drawCalls: number;
  view: CameraViewId;
  mood: MoodIndex;
  resonanceActive: boolean;
  swordCount: number;
  peakCount: number;
}

export interface CameraPoseInput {
  position: [number, number, number];
  target: [number, number, number];
}

export interface UpdatableSystem {
  update(time: number, dt: number, resonanceLevel: number): void;
  applyAtmosphere?(preset: AtmospherePreset): void;
}

export interface ProceduralTextureSet {
  rockMap: THREE.CanvasTexture;
  rockNormal: THREE.CanvasTexture;
  rockRough: THREE.CanvasTexture;
  roofMap: THREE.CanvasTexture;
  roofNormal: THREE.CanvasTexture;
  roofRough: THREE.CanvasTexture;
  jadeMap: THREE.CanvasTexture;
  jadeNormal: THREE.CanvasTexture;
  jadeRough: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodRough: THREE.CanvasTexture;
  windowMap: THREE.CanvasTexture;
  windowEmissive: THREE.CanvasTexture;
  bronzeMap: THREE.CanvasTexture;
  bronzeRough: THREE.CanvasTexture;
  baguaRing: THREE.CanvasTexture;
  baguaInner: THREE.CanvasTexture;
  talismanRing: THREE.CanvasTexture;
  craneMap: THREE.CanvasTexture;
  mistPuff: THREE.CanvasTexture;
  petalMap: THREE.CanvasTexture;
}

declare global {
  interface Window {
    __setDioramaState?: (patch: DioramaStatePatch) => void;
    __triggerResonance?: () => void;
    __advanceSimulation?: (dt: number) => void;
    __setCameraPose?: (pose: CameraPoseInput) => void;
    __getDioramaMetrics?: () => DioramaMetrics;
  }
}
