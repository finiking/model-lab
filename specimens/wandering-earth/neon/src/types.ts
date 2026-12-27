import * as THREE from 'three';

export type WeatherMode = 'thrust' | 'day' | 'festival';
export type ViewMode = 'hero' | 'detail' | 'explode';

export interface DioramaState {
  view: ViewMode;
  weather: WeatherMode;
  exploded: boolean;
  ignition: boolean;
  autoOrbit: boolean;
  audioEnabled: boolean;
  time: number;
}

export interface StatePatch {
  view?: ViewMode;
  weather?: WeatherMode;
  exploded?: boolean;
  ignition?: boolean;
  time?: number;
  autoOrbit?: boolean;
}

export interface CalloutSpec {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  tier: 'surface' | 'crust' | 'underground';
  side: 'left' | 'right';
  accent: 'cyan' | 'amber' | 'crimson';
  anchorObject: THREE.Object3D;
  localOffset: THREE.Vector3;
}

export interface CalloutBound {
  id: string;
  visible: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DioramaMetrics {
  fps: number;
  triangles: number;
  drawCalls: number;
  weather: WeatherMode;
  view: ViewMode;
  exploded: boolean;
  ignition: boolean;
  calloutCount: number;
  calloutOverlaps: number;
  calloutOutOfBounds: number;
  calloutBounds: CalloutBound[];
  elevatorY: number;
  metroPhase: number;
  truckPhase: number;
}

declare global {
  interface Window {
    __setDioramaState: (opts: StatePatch) => void;
    __advanceSimulation: (dt: number) => void;
    __setCameraPose: (pos: [number, number, number], target: [number, number, number]) => void;
    __getDioramaMetrics: () => DioramaMetrics;
  }
}
