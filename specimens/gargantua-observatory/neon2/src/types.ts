import * as THREE from 'three';

export type DioramaView = 'hero' | 'detail' | 'explode';
export type CosmicMood = 'gold' | 'blueshift' | 'night';

export interface DioramaStateOptions {
  view?: DioramaView;
  mood?: CosmicMood;
  exploded?: boolean;
  explode?: number;
  slingshot?: boolean;
  hudHidden?: boolean;
  paused?: boolean;
  time?: number;
  simTime?: number;
  autoOrbit?: boolean;
}

export interface CalloutSpec {
  id: string;
  index: string;
  zh: string;
  en: string;
  spec: string;
  accent: 'gold' | 'ice' | 'coral';
  side: 'left' | 'right';
  preferredY: number; // 0..1 normalized vertical preference
  getAnchorWorld: (out: THREE.Vector3) => THREE.Vector3;
}

export interface DioramaMetrics {
  view: DioramaView;
  mood: CosmicMood;
  explode: number;
  slingshotIntensity: number;
  slingshotActive: boolean;
  simTime: number;
  spinAngle: number;
  hudHidden: boolean;
  autoOrbit: boolean;
  paused: boolean;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  instancedPropsTotal: number;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  audio: {
    enabled: boolean;
    rms: number;
    peak: number;
  };
  calloutOverlapCount: number;
  viewport: [number, number];
}

export const MOOD_LABELS: Record<CosmicMood, { zh: string; en: string }> = {
  gold: { zh: '卡冈图雅金环', en: 'Gargantua Gold' },
  blueshift: { zh: '蓝移引力弹弓', en: 'Relativistic Blueshift' },
  night: { zh: '圆柱内壁星夜', en: 'Cylinder Nightfall' },
};

export const MOOD_ORDER: CosmicMood[] = ['gold', 'blueshift', 'night'];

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
