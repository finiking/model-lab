import type * as THREE from 'three';

export type ViewMode = 'hero' | 'detail' | 'explode';
export type WeatherMode = 'lantern' | 'day' | 'snow';

export interface DioramaStatePatch {
  view?: ViewMode;
  weather?: WeatherMode;
  exploded?: boolean;
  festival?: boolean;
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
  festival: boolean;
  calloutCount: number;
  calloutOverlaps: number;
  calloutOutOfBounds: number;
}

export interface CalloutSpec {
  id: string;
  side: 'left' | 'right';
  slot: number; // 0..3
  tierLabel: string;
  title: string;
  subtitle: string;
  anchorGroup: 'top' | 'mid' | 'sub';
  localAnchor: THREE.Vector3;
}

export interface TelemetrySnapshot {
  armillaryRpm: number;
  waterFlow: number;
  lanternsAloft: number;
}

declare global {
  interface Window {
    __setDioramaState: (opts: DioramaStatePatch) => void;
    __advanceSimulation: (dt: number) => void;
    __setCameraPose: (pos: [number, number, number], target: [number, number, number]) => void;
    __getDioramaMetrics: () => DioramaMetrics;
  }
}
