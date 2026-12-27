import * as THREE from 'three';

export type WeatherMode = 'rain' | 'day' | 'snow';
export type ViewPreset = 'hero' | 'street' | 'explode';

export interface DioramaStatePatch {
  view?: ViewPreset;
  weather?: WeatherMode;
  exploded?: boolean;
  convergence?: boolean;
  time?: number;
  autoOrbit?: boolean;
}

export interface CalloutAnchor {
  id: string;
  side: 'left' | 'right';
  tier: '+1' | '0' | '-1';
  elevation: string;
  title: string;
  subtitle: string;
  tierGroup: 'sky' | 'street' | 'underground';
  localPos: THREE.Vector3;
}

export interface DioramaMetrics {
  view: ViewPreset;
  weather: WeatherMode;
  exploded: boolean;
  explodeProgress: number;
  convergence: boolean;
  simTime: number;
  autoOrbit: boolean;
  audioEnabled: boolean;
  monorailX: number;
  cablewayT: number;
  subwayX: number;
  taxiCount: number;
  banyanLeafInstances: number;
  fallenLeafInstances: number;
  roofTileInstances: number;
  drawCalls: number;
  triangles: number;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  calloutBounds: Array<{
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
    visible: boolean;
  }>;
}

export interface DioramaLayerHandles {
  group: THREE.Group;
  snowMeshes: THREE.Object3D[];
  emissiveMaterials: Array<{
    material: THREE.MeshStandardMaterial;
    nightIntensity: number;
    dayIntensity: number;
    snowIntensity: number;
  }>;
  lights: Array<{
    light: THREE.PointLight | THREE.SpotLight;
    nightIntensity: number;
    dayIntensity: number;
    snowIntensity: number;
  }>;
}

declare global {
  interface Window {
    __setDioramaState?: (patch: DioramaStatePatch) => void;
    __advanceSimulation?: (dt: number) => void;
    __setCameraPose?: (
      pos: [number, number, number],
      target: [number, number, number]
    ) => void;
    __getDioramaMetrics?: () => DioramaMetrics;
  }
}
