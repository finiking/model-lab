export type CameraPreset = 'hero' | 'detail' | 'explode';

export type CosmicMoodId = 0 | 1 | 2;

export interface MoodDefinition {
  id: CosmicMoodId;
  key: 'gold' | 'blueshift' | 'night';
  titleZh: string;
  titleEn: string;
  subtitleZh: string;
  accentHex: string;
  timeDilationLabel: string;
}

export const MOOD_DEFINITIONS: readonly MoodDefinition[] = [
  {
    id: 0,
    key: 'gold',
    titleZh: '卡冈图雅金环',
    titleEn: 'GARGANTUA GOLDEN RING',
    subtitleZh: '炽金相对论吸积盘 · 晴昼翻转山谷',
    accentHex: '#f2a83b',
    timeDilationLabel: '1 HR ≈ 7.0 YR',
  },
  {
    id: 1,
    key: 'blueshift',
    titleZh: '蓝移引力弹弓',
    titleEn: 'RELATIVISTIC BLUESHIFT',
    subtitleZh: '高能多普勒蓝移 · 冰蓝星流视差',
    accentHex: '#6bc6ff',
    timeDilationLabel: '1 HR ≈ 14.8 YR',
  },
  {
    id: 2,
    key: 'night',
    titleZh: '圆柱内壁星夜',
    titleEn: 'CYLINDER VALLEY NIGHT',
    subtitleZh: '360° 翻转农舍灯火 · 苍穹金环守望',
    accentHex: '#e0622d',
    timeDilationLabel: '1 HR ≈ 7.0 YR',
  },
] as const;

export interface DioramaStatePatch {
  preset?: CameraPreset;
  mood?: CosmicMoodId | 'gold' | 'blueshift' | 'night';
  explode?: boolean | number;
  slingshot?: boolean;
  slingshotProgress?: number;
  hudVisible?: boolean;
  paused?: boolean;
  drumAngle?: number;
  time?: number;
  instant?: boolean;
}

export interface CameraPoseInput {
  position: [number, number, number];
  target: [number, number, number];
  fov?: number;
}

export interface CalloutSpec {
  id: string;
  code: string;
  titleEn: string;
  titleZh: string;
  detailZh: string;
  side: 'left' | 'right';
}

export interface DioramaMetrics {
  preset: CameraPreset;
  mood: CosmicMoodId;
  moodKey: string;
  moodNameZh: string;
  explodeFactor: number;
  slingshotActive: boolean;
  slingshotProgress: number;
  simTime: number;
  drumAngle: number;
  hudVisible: boolean;
  camera: {
    position: [number, number, number];
    target: [number, number, number];
    fov: number;
  };
  renderer: {
    drawCalls: number;
    triangles: number;
    geometries: number;
    textures: number;
    width: number;
    height: number;
    dpr: number;
    rendererString: string;
  };
  scene: {
    instanceCount: number;
    houseCount: number;
    barnCount: number;
    towerCount: number;
    bridgeCount: number;
    treeCount: number;
    lampCount: number;
    shuttleCount: number;
    calloutCount: number;
    calloutVisibleCount: number;
    calloutOverlaps: number;
  };
  audio: {
    initialized: boolean;
    playing: boolean;
    offlineRms: number;
    offlinePeak: number;
  };
}

declare global {
  interface Window {
    __setDioramaState?: (patch: DioramaStatePatch) => DioramaMetrics;
    __advanceSimulation?: (dt: number) => DioramaMetrics;
    __setCameraPose?: (pose: CameraPoseInput) => DioramaMetrics;
    __getDioramaMetrics?: () => DioramaMetrics;
  }
}
