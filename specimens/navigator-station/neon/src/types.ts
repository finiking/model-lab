import * as THREE from 'three';

export type ViewMode = 'hero' | 'detail' | 'explode';
export type WeatherMode = 'jupiter' | 'earth' | 'flare';

export interface DioramaStateOptions {
  view?: ViewMode;
  weather?: WeatherMode;
  exploded?: boolean;
  explodeProgress?: number;
  ignite?: boolean;
  hudHidden?: boolean;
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
  code: string;
  titleZh: string;
  titleEn: string;
  spec: string;
  accent: 'vermilion' | 'cyan' | 'amber' | 'ivory';
  anchorObject: THREE.Object3D;
  localOffset: THREE.Vector3;
}

export interface ElevatorPod {
  mesh: THREE.Group;
  spokeAngle: number;
  phase: number;
  speed: number;
  minRadius: number;
  maxRadius: number;
}

export interface StationModuleRig {
  id: string;
  group: THREE.Group;
  basePosition: THREE.Vector3;
  explodeOffset: THREE.Vector3;
}

export interface StationRig {
  root: THREE.Group;
  modules: Record<string, StationModuleRig>;
  outerRingRotating: THREE.Group;
  innerRingRotating: THREE.Group;
  solarPortGroup: THREE.Group;
  solarStarboardGroup: THREE.Group;
  solarPanels: THREE.Object3D[];
  elevatorPods: ElevatorPod[];
  mossUniforms: {
    uTime: { value: number };
    uAlert: { value: number };
    uIgnition: { value: number };
  };
  thrusterPlumeUniforms: {
    uTime: { value: number };
    uPower: { value: number };
  };
  radiatorUniforms: {
    uTime: { value: number };
    uHeat: { value: number };
  };
  radiatorMaterial: THREE.MeshStandardMaterial;
  thrusterPlumes: THREE.Mesh[];
  mossPointLight: THREE.PointLight;
  strobeMaterials: {
    red: THREE.MeshBasicMaterial;
    white: THREE.MeshBasicMaterial;
    amber: THREE.MeshBasicMaterial;
    emergency: THREE.MeshBasicMaterial;
  };
  explodeGuides: THREE.Group;
  callouts: CalloutSpec[];
  mossWorldAnchor: THREE.Object3D;
  aftNozzleAnchor: THREE.Object3D;
}

declare global {
  interface Window {
    __setDioramaState: (opts: DioramaStateOptions) => void;
    __advanceSimulation: (dt: number) => void;
    __setCameraPose: (
      pos: [number, number, number],
      target: [number, number, number]
    ) => void;
    __getDioramaMetrics: () => DioramaMetrics;
  }
}
