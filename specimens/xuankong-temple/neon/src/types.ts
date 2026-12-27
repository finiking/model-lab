import * as THREE from 'three';

export type WeatherMode = 'dusk' | 'snow' | 'night';
export type ViewMode = 'hero' | 'detail' | 'explode';

export interface CameraPreset {
  pos: [number, number, number];
  target: [number, number, number];
  fov?: number;
}

export interface BeamSpec {
  id: number;
  x: number;
  y: number;
  cliffZ: number;
  outreach: number;
  embedDepth: number;
  width: number;
  height: number;
  zone: 'south' | 'bridge' | 'north';
  tier: 'lower' | 'upper';
}

export interface StiltSpec {
  id: number;
  x: number;
  bottomY: number;
  topY: number;
  z: number;
  radius: number;
  zone: 'south' | 'bridge' | 'north';
}

export interface CalloutDef {
  id: string;
  side: 'left' | 'right';
  slot: number; // 0..3 top to bottom
  code: string;
  title: string;
  subtitle: string;
  getAnchorWorld: (explodeProgress: number) => THREE.Vector3;
}

export interface DioramaStateOptions {
  view?: ViewMode;
  weather?: WeatherMode;
  exploded?: boolean;
  explodeProgress?: number;
  stressFlow?: boolean;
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

export const WEATHER_LABELS: Record<WeatherMode, string> = {
  dusk: '云海暮光',
  snow: '绝壁飞雪',
  night: '山岚夜灯',
};

export const CAMERA_PRESETS: Record<ViewMode, CameraPreset> = {
  hero: {
    pos: [12.8, 10.2, 27.2],
    target: [0.0, 8.6, -0.4],
    fov: 38,
  },
  detail: {
    pos: [-5.5, 4.0, 8.4],
    target: [0.3, 6.45, -0.9],
    fov: 44,
  },
  explode: {
    pos: [18.8, 10.8, 22.8],
    target: [0.4, 8.6, 1.4],
    fov: 38,
  },
};
