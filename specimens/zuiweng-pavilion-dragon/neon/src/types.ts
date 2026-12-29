export type CameraViewId = 1 | 2 | 3 | 4;
export type MoodId = 0 | 1 | 2;

export interface CameraPreset {
  id: CameraViewId;
  name: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface MoodConfig {
  id: MoodId;
  name: string;
  // Sky dome colors
  skyZenith: string;
  skyHorizon: string;
  skyGlow: string;
  sunColor: string;
  sunDirection: [number, number, number];
  sunSize: number;
  // Fog & atmosphere
  fogColor: string;
  fogDensity: number;
  mountainFarColor: string;
  mountainMidColor: string;
  // Scene lighting
  keyColor: string;
  keyIntensity: number;
  fillColor: string;
  fillIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  rimColor: string;
  rimIntensity: number;
  // Emissives & lanterns
  lanternLightIntensity: number;
  lanternEmissiveBoost: number;
  windowEmissiveBoost: number;
  dragonEmissiveBoost: number;
  // Mist & God rays
  mistColorA: string;
  mistColorB: string;
  mistOpacity: number;
  godRayColor: string;
  godRayOpacity: number;
  // Water tint
  waterDeep: string;
  waterShallow: string;
  waterFoam: string;
  waterSpecColor: string;
  // Post-processing
  exposure: number;
  bloomStrength: number;
  bloomThreshold: number;
  gradeTint: [number, number, number];
  vignetteStrength: number;
}

export const CAMERA_PRESETS: Record<CameraViewId, CameraPreset> = {
  // 1: Grand Song-dynasty Mount Langya valley establishing shot — Zuiweng Pavilion + Two-Worthy Hall left, sparkling Niangquan brook & full Arched Stone Bridge center-foreground, East Stele Pavilion right, blazing crimson maple ridges, and the full S-curved celadon-gold Celestial Dragon emerging out of sunlit mountain mist right beside Zuiweng Pavilion!
  1: {
    id: 1,
    name: '醉翁亭落龙全景',
    position: [13.5, 11.4, 27.5],
    target: [-0.6, 5.8, -3.5],
    fov: 45,
  },
  // 2: Dramatic low-angle vantage beside the mossy Niangquan arched stone bridge looking up past glowing lanterns, sparkling water & scarlet maples toward the Celestial Dragon soaring beside Zuiweng Pavilion!
  2: {
    id: 2,
    name: '酿泉石桥仰望',
    position: [8.4, 4.2, 18.2],
    target: [-1.8, 6.8, -2.5],
    fov: 47,
  },
  // 3: Intimate cinema macro framing the sculpted Celadon-Gold Dragon Head, branching golden antlers, streaming whiskers, fierce glowing amber eyes, the crisp gilded 醉翁亭 plaque, hanging warm lanterns & celadon wine table!
  3: {
    id: 3,
    name: '亭檐神龙近景',
    position: [2.95, 7.1, 8.2],
    target: [-2.45, 6.65, 0.25],
    fov: 41,
  },
  // 4: Grand aerial zenith perspective showcasing the expansive Mount Langya ravine ("环滁皆山也"), turquoise Niangquan brook & arched stone bridge, Zuiweng Pavilion complex, autumn crimson maple canopy, distant layered Song ink mountains & the dragon's full serpentine arc threading through valley mist!
  4: {
    id: 4,
    name: '环滁群山俯瞰',
    position: [23.0, 34.5, 38.5],
    target: [-1.0, 4.5, -9.5],
    fov: 47,
  },
};

export const MOOD_CONFIGS: Record<MoodId, MoodConfig> = {
  // 0: 琅琊秋雾落龙 — Golden-hour Song-dynasty autumn morning mist
  0: {
    id: 0,
    name: '琅琊秋雾落龙',
    skyZenith: '#36587d',
    skyHorizon: '#ead2b4',
    skyGlow: '#ffd89e',
    sunColor: '#ffe7ba',
    sunDirection: [0.46, 0.34, -0.82],
    sunSize: 0.036,
    fogColor: '#d9cbb9',
    fogDensity: 0.0061,
    mountainFarColor: '#69839c',
    mountainMidColor: '#3f586e',
    keyColor: '#ffe2b8',
    keyIntensity: 2.55,
    fillColor: '#7db5cc',
    fillIntensity: 0.68,
    hemiSky: '#cce0f0',
    hemiGround: '#4c3527',
    hemiIntensity: 0.9,
    rimColor: '#ffd48a',
    rimIntensity: 0.72,
    lanternLightIntensity: 8.5,
    lanternEmissiveBoost: 1.5,
    windowEmissiveBoost: 1.05,
    dragonEmissiveBoost: 0.85,
    mistColorA: '#f5eadb',
    mistColorB: '#d8e4e8',
    mistOpacity: 0.64,
    godRayColor: '#ffe2aa',
    godRayOpacity: 0.2,
    waterDeep: '#0f4c4e',
    waterShallow: '#2d9182',
    waterFoam: '#f2ece0',
    waterSpecColor: '#ffe8b8',
    exposure: 1.04,
    bloomStrength: 0.26,
    bloomThreshold: 0.92,
    gradeTint: [1.02, 1.0, 0.97],
    vignetteStrength: 0.2,
  },
  // 1: 暮霞醉枫晚照 — Poetic autumn crimson-amber sunset
  1: {
    id: 1,
    name: '暮霞醉枫晚照',
    skyZenith: '#2a2242',
    skyHorizon: '#e5794d',
    skyGlow: '#ffa25c',
    sunColor: '#ffc07a',
    sunDirection: [-0.36, 0.21, -0.91],
    sunSize: 0.048,
    fogColor: '#be7056',
    fogDensity: 0.0068,
    mountainFarColor: '#62425a',
    mountainMidColor: '#3f2c42',
    keyColor: '#ff9a5e',
    keyIntensity: 2.75,
    fillColor: '#6d69aa',
    fillIntensity: 0.64,
    hemiSky: '#dc876b',
    hemiGround: '#321e22',
    hemiIntensity: 0.8,
    rimColor: '#ffb462',
    rimIntensity: 0.95,
    lanternLightIntensity: 14.5,
    lanternEmissiveBoost: 1.95,
    windowEmissiveBoost: 1.75,
    dragonEmissiveBoost: 1.05,
    mistColorA: '#f0ae86',
    mistColorB: '#a16e80',
    mistOpacity: 0.6,
    godRayColor: '#ffa05e',
    godRayOpacity: 0.24,
    waterDeep: '#1a2d3e',
    waterShallow: '#485d62',
    waterFoam: '#f5ceb3',
    waterSpecColor: '#ffb266',
    exposure: 1.02,
    bloomStrength: 0.32,
    bloomThreshold: 0.9,
    gradeTint: [1.05, 0.97, 0.94],
    vignetteStrength: 0.25,
  },
  // 2: 月下仙雾龙吟 — Serene indigo moonlit mountain fog
  2: {
    id: 2,
    name: '月下仙雾龙吟',
    skyZenith: '#0a1326',
    skyHorizon: '#233d5c',
    skyGlow: '#6e9dc8',
    sunColor: '#e4f0ff',
    sunDirection: [0.34, 0.44, -0.83],
    sunSize: 0.032,
    fogColor: '#1b2e47',
    fogDensity: 0.0076,
    mountainFarColor: '#1b314e',
    mountainMidColor: '#112136',
    keyColor: '#9fc8f2',
    keyIntensity: 1.72,
    fillColor: '#426e94',
    fillIntensity: 0.58,
    hemiSky: '#5a84b0',
    hemiGround: '#141b26',
    hemiIntensity: 0.72,
    rimColor: '#68d4c8',
    rimIntensity: 0.95,
    lanternLightIntensity: 21.0,
    lanternEmissiveBoost: 2.35,
    windowEmissiveBoost: 2.2,
    dragonEmissiveBoost: 1.45,
    mistColorA: '#648db5',
    mistColorB: '#325d78',
    mistOpacity: 0.65,
    godRayColor: '#9ad0f8',
    godRayOpacity: 0.18,
    waterDeep: '#091d2e',
    waterShallow: '#1d4c60',
    waterFoam: '#accade',
    waterSpecColor: '#cee5ff',
    exposure: 1.08,
    bloomStrength: 0.36,
    bloomThreshold: 0.9,
    gradeTint: [0.96, 1.0, 1.06],
    vignetteStrength: 0.28,
  },
};

export interface DioramaStatePatch {
  view?: CameraViewId;
  mood?: MoodId;
  descent?: boolean;
  descentProgress?: number;
  paused?: boolean;
  time?: number;
}

export interface DioramaMetrics {
  fps: number;
  triangles: number;
  drawCalls: number;
  view: CameraViewId;
  mood: MoodId;
  descentActive: boolean;
  descentProgress: number;
  dragonSegments: number;
}

declare global {
  interface Window {
    __setDioramaState?: (patch: DioramaStatePatch) => void;
    __triggerDescent?: () => void;
    __advanceSimulation?: (dt: number) => void;
    __setCameraPose?: (pose: {
      position: [number, number, number];
      target: [number, number, number];
    }) => void;
    __getDioramaMetrics?: () => DioramaMetrics;
  }
}
