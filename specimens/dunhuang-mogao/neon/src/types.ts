import * as THREE from 'three';

export type WeatherMode = 'sunset' | 'night' | 'snow';
export type ViewMode = 'hero' | 'detail' | 'explode';

export interface DioramaStateOptions {
  view?: ViewMode;
  weather?: WeatherMode;
  exploded?: boolean;
  explodeProgress?: number;
  ceremony?: boolean;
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

export interface CalloutSpec {
  id: string;
  indexLabel: string;
  title: string;
  desc: string;
  side: 'left' | 'right';
  anchorObject?: THREE.Object3D;
  localOffset: THREE.Vector3;
}

export interface WindBellRef {
  pivot: THREE.Object3D;
  phase: number;
  amp: number;
}

export interface LanternRef {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  pivot: THREE.Object3D;
  phase: number;
  baseEmissive: number;
}

export interface ExplodeParts {
  pagodaGroup: THREE.Group;
  caissonRoofGroup: THREE.Group;
  westWalkwaysGroup: THREE.Group;
  mezzanineGroup: THREE.Group;
  buddhaGroup: THREE.Group;
  rockAnchorsGroup: THREE.Group;
  explodeGuidesGroup: THREE.Group;
}

declare global {
  interface Window {
    __setDioramaState?: (opts: DioramaStateOptions) => void;
    __advanceSimulation?: (dt: number) => void;
    __setCameraPose?: (pos: [number, number, number], target: [number, number, number]) => void;
    __getDioramaMetrics?: () => DioramaMetrics;
  }
}
