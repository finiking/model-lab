export type ViewId = 1 | 2 | 3 | 4;
export type MoodId = 0 | 1 | 2;
export type CollectibleTurtleId = 0 | 1 | 2 | 3 | 4;

export interface CameraPreset {
  id: ViewId;
  name: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface CollectibleTurtleSpec {
  id: CollectibleTurtleId;
  name: string;
  english: string;
  blessing: string;
  scale: number;
}

export interface MoodPreset {
  id: MoodId;
  name: string;
  sunPosition: [number, number, number];
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fillColor: number;
  fillIntensity: number;
  fogColor: number;
  fogDensity: number;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  sunDiscColor: number;
  moonWeight: number;
  waterShallow: number;
  waterDeep: number;
  waterSkyReflect: number;
  causticIntensity: number;
  lanternIntensity: number;
  lanternEmissive: number;
  coinGlow: number;
  bloomStrength: number;
  bloomThreshold: number;
  exposure: number;
  mountainNear: number;
  mountainFar: number;
  mistTint: number;
  mistOpacity: number;
}

export interface DioramaStatePatch {
  view?: ViewId;
  mood?: MoodId;
  castActive?: boolean;
  castProgress?: number;
  turtleIndex?: CollectibleTurtleId;
  paused?: boolean;
  time?: number;
}

export interface CameraPosePatch {
  position: [number, number, number];
  target: [number, number, number];
}

export interface DioramaMetrics {
  fps: number;
  triangles: number;
  drawCalls: number;
  view: ViewId;
  mood: MoodId;
  castActive: boolean;
  castProgress: number;
  caughtCount: number;
  turtleCount: number;
  koiCount: number;
}

declare global {
  interface Window {
    __setDioramaState: (patch: DioramaStatePatch) => void;
    __triggerCast: (turtleIndex?: number) => void;
    __advanceSimulation: (dt: number) => void;
    __setCameraPose: (pose: CameraPosePatch) => void;
    __getDioramaMetrics: () => DioramaMetrics;
  }
}

export const WORLD = {
  WATER_Y: 0.0,
  POND_FLOOR_Y: -1.65,
  DECK_Y: 0.55,
  MID_TERRACE_Y: 1.60,
  UPPER_TERRACE_Y: 2.65,
  POND_CX: 0.0,
  POND_CZ: 4.1,
  POND_HX: 7.4,
  POND_HZ: 4.5,
  POND_CORNER_R: 1.65,
  BRIDGE_X: -3.55,
  SPOUT_SPLASH_X: 5.35,
  SPOUT_SPLASH_Z: 1.55,
  BOBBER_IDLE_X: 1.52,
  BOBBER_IDLE_Z: 4.22,
  ROD_BASE_X: 0.25,
  ROD_BASE_Y: 1.44,
  ROD_BASE_Z: 8.58,
  CAST_DURATION: 6.5,
} as const;

export const CAMERA_PRESETS: Record<ViewId, CameraPreset> = {
  1: {
    id: 1,
    name: '禅院许愿池全景',
    position: [7.2, 7.85, 20.0],
    target: [0.0, 3.32, -3.4],
    fov: 46,
  },
  2: {
    id: 2,
    name: '池畔钓竿特写',
    position: [4.45, 3.42, 10.65],
    target: [0.55, 2.15, 4.55],
    fov: 46,
  },
  3: {
    id: 3,
    name: '龟背莲池微距',
    position: [5.45, 1.92, 4.65],
    target: [2.35, 0.25, 1.75],
    fov: 42,
  },
  4: {
    id: 4,
    name: '青狮山寺俯瞰',
    position: [24.8, 16.2, 25.8],
    target: [-0.4, 2.6, -4.8],
    fov: 45,
  },
};

export const COLLECTIBLE_TURTLES: CollectibleTurtleSpec[] = [
  {
    id: 0,
    name: '金甲功德龟',
    english: 'Golden Merit Turtle',
    blessing: '功德 +1 · 诸事顺遂',
    scale: 1.0,
  },
  {
    id: 1,
    name: '摸鱼晒背龟',
    english: 'Zen Slacker Turtle',
    blessing: '带薪发呆 · 稳如老龟',
    scale: 0.96,
  },
  {
    id: 2,
    name: '锦鲤附体龟',
    english: 'Koi-Blessed Turtle',
    blessing: '锦鲤附体 · 好运翻倍',
    scale: 1.0,
  },
  {
    id: 3,
    name: '百岁玄武老龟',
    english: 'Ancient Xuanwu Elder',
    blessing: '镇池之宝 · 大吉大利',
    scale: 1.18,
  },
  {
    id: 4,
    name: '叠罗汉发财龟',
    english: 'Double-Stack Fortune Turtles',
    blessing: '双喜临门 · 财源滚滚',
    scale: 1.02,
  },
];

export const MOOD_PRESETS: Record<MoodId, MoodPreset> = {
  0: {
    id: 0,
    name: '青狮晓雾禅院',
    sunPosition: [28, 24, 18],
    sunColor: 0xfff0cf,
    sunIntensity: 2.55,
    hemiSky: 0xbad4e4,
    hemiGround: 0x6f5e42,
    hemiIntensity: 0.95,
    fillColor: 0xffe6ba,
    fillIntensity: 0.42,
    fogColor: 0xd9e1da,
    fogDensity: 0.0056,
    skyTop: 0x7ea8c4,
    skyMid: 0xc8d9db,
    skyHorizon: 0xf4e3be,
    sunDiscColor: 0xfff5d6,
    moonWeight: 0.0,
    waterShallow: 0x2c9b84,
    waterDeep: 0x0d4f49,
    waterSkyReflect: 0xcfe2dc,
    causticIntensity: 1.05,
    lanternIntensity: 0.45,
    lanternEmissive: 0.85,
    coinGlow: 0.14,
    bloomStrength: 0.24,
    bloomThreshold: 0.91,
    exposure: 1.02,
    mountainNear: 0x45605c,
    mountainFar: 0xaabcb8,
    mistTint: 0xf2ebd9,
    mistOpacity: 0.34,
  },
  1: {
    id: 1,
    name: '暮鼓秋晖晚照',
    sunPosition: [-32, 13.5, 16],
    sunColor: 0xff9a4d,
    sunIntensity: 2.45,
    hemiSky: 0x91677a,
    hemiGround: 0x4b3224,
    hemiIntensity: 0.72,
    fillColor: 0xffbe7d,
    fillIntensity: 0.36,
    fogColor: 0xc78d6e,
    fogDensity: 0.0066,
    skyTop: 0x2b3254,
    skyMid: 0x894e5a,
    skyHorizon: 0xea8544,
    sunDiscColor: 0xffba68,
    moonWeight: 0.0,
    waterShallow: 0x3b8677,
    waterDeep: 0x163942,
    waterSkyReflect: 0xeb9b5e,
    causticIntensity: 0.85,
    lanternIntensity: 2.5,
    lanternEmissive: 2.35,
    coinGlow: 0.35,
    bloomStrength: 0.32,
    bloomThreshold: 0.89,
    exposure: 1.0,
    mountainNear: 0x3b3042,
    mountainFar: 0x9c6760,
    mistTint: 0xf0b27c,
    mistOpacity: 0.28,
  },
  2: {
    id: 2,
    name: '月下禅池灯影',
    sunPosition: [20, 26, -24],
    sunColor: 0x9fc2f5,
    sunIntensity: 1.48,
    hemiSky: 0x2e456e,
    hemiGround: 0x1b2029,
    hemiIntensity: 0.62,
    fillColor: 0xffb35c,
    fillIntensity: 0.44,
    fogColor: 0x16243a,
    fogDensity: 0.0072,
    skyTop: 0x070d1c,
    skyMid: 0x12223d,
    skyHorizon: 0x203552,
    sunDiscColor: 0xe4f0ff,
    moonWeight: 1.0,
    waterShallow: 0x195e60,
    waterDeep: 0x08222d,
    waterSkyReflect: 0x3c5f8a,
    causticIntensity: 0.62,
    lanternIntensity: 3.35,
    lanternEmissive: 2.75,
    coinGlow: 1.15,
    bloomStrength: 0.36,
    bloomThreshold: 0.88,
    exposure: 1.04,
    mountainNear: 0x142235,
    mountainFar: 0x283f5c,
    mistTint: 0x7093b8,
    mistOpacity: 0.22,
  },
};

/** Exact rounded-rectangle SDF for the emerald wishing pond interior (< 0 inside water). */
export function pondSDF(x: number, z: number): number {
  const dx = Math.abs(x - WORLD.POND_CX) - (WORLD.POND_HX - WORLD.POND_CORNER_R);
  const dz = Math.abs(z - WORLD.POND_CZ) - (WORLD.POND_HZ - WORLD.POND_CORNER_R);
  const ox = Math.max(dx, 0);
  const oz = Math.max(dz, 0);
  return Math.hypot(ox, oz) + Math.min(Math.max(dx, dz), 0) - WORLD.POND_CORNER_R;
}
