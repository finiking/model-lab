import type * as THREE from 'three';

export type WeatherMode = 'snow' | 'sunset' | 'rain';
export type ViewMode = 'hero' | 'detail' | 'explode';

export interface DioramaStateOptions {
  view?: ViewMode;
  weather?: WeatherMode;
  exploded?: boolean;
  explodeProgress?: number;
  animateCycle?: boolean;
  time?: number;
  autoOrbit?: boolean;
}

export interface DioramaMetrics {
  fps: number;
  triangles: number;
  drawCalls: number;
  weather: WeatherMode;
  view: ViewMode;
  exploded: boolean;
  explodeProgress: number;
  calloutCount: number;
  calloutOverlaps: number;
  calloutOutOfBounds: number;
}

export interface ExplodableAssembly {
  id: string;
  group: THREE.Object3D;
  basePosition: THREE.Vector3;
  explodeDelta: THREE.Vector3;
  tier: number;
}

export interface CalloutSpec {
  id: string;
  code: string;
  side: 'left' | 'right';
  slot: 0 | 1 | 2 | 3;
  titleZh: string;
  titleEn: string;
  detail: string;
  layerId: string;
  anchorLocal: [number, number, number];
}

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}
