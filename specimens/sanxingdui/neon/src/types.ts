import * as THREE from 'three';

export type CuratorialMode = 'museum' | 'gilded' | 'excavation';
export type ViewMode = 'hero' | 'detail' | 'explode';

export interface DioramaStateOptions {
  view?: ViewMode;
  weather?: CuratorialMode;
  exploded?: boolean;
  explodeProgress?: number;
  awaken?: boolean;
  time?: number;
  autoOrbit?: boolean;
}

export interface DioramaMetrics {
  fps: number;
  triangles: number;
  drawCalls: number;
  weather: CuratorialMode;
  view: ViewMode;
  exploded: boolean;
  explodeProgress: number;
  calloutCount: number;
  calloutOverlaps: number;
  calloutOutOfBounds: number;
}

export interface ExplodeEntry {
  object: THREE.Object3D;
  basePos: THREE.Vector3;
  offset: THREE.Vector3;
  baseRot?: THREE.Euler;
  rotOffset?: THREE.Euler;
}

export interface CalloutAnchor {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  side: 'left' | 'right';
  targetObject: THREE.Object3D;
  localOffset: THREE.Vector3;
}

export interface SunBirdRig {
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  blossomWorldPos: THREE.Vector3;
  tierIndex: number;
  birdIndex: number;
  baseLocalPos: THREE.Vector3;
}

export interface HangingOrnamentRig {
  object: THREE.Object3D;
  phase: number;
  amplitude: number;
}

declare global {
  interface Window {
    __setDioramaState?: (opts: DioramaStateOptions) => void;
    __advanceSimulation?: (dt: number) => void;
    __setCameraPose?: (
      pos: [number, number, number],
      target: [number, number, number]
    ) => void;
    __getDioramaMetrics?: () => DioramaMetrics;
  }
}
