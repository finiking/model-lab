export const CUBE_W = 10.0;
export const CUBE_D = 10.0;
export const CUBE_H = 8.6;
export const CUBE_HALF_W = CUBE_W * 0.5;
export const CUBE_HALF_D = CUBE_D * 0.5;
export const CUBE_HALF_H = CUBE_H * 0.5;
export const WATER_INNER_HALF = 4.95;

// Cube vertical elevation in world space (levitating above the gallery plinth)
export const CUBE_WORLD_Y = 0.55;

// Mean water surface Y in cube-local coordinates (leaving crisp dry optical glass above crests)
export const WATER_Y = 3.30;
export const SEABED_BASE_Y = -CUBE_HALF_H; // -4.30

// Hydrothermal vent center in cube-local coordinates
export const VENT_POS: readonly [number, number, number] = [2.35, -3.28, 1.65];

// Exploded 4-Strata Y offsets (multiplied by explodeFactor in [0, 1])
export const STRATA_OFFSETS = {
  surface: 2.75,   // 0m 表层波浪与丁达尔光
  pelagic: 0.92,   // -120m 透光带座头鲸与鱼群
  twilight: -0.92, // -600m 暮光带发光水母群
  abyssal: -2.65,  // -2000m 深渊热液与科考潜艇
} as const;

export type CameraPresetId = 1 | 2 | 3 | 4;
export type LightingMode = 'sunlit' | 'twilight' | 'abyss';

export interface LightingPalette {
  mode: LightingMode;
  label: string;
  subLabel: string;
  sunIntensity: number;
  godRayIntensity: number;
  causticsIntensity: number;
  biolumeIntensity: number;
  subLightIntensity: number;
  bloomStrength: number;
  bloomThreshold: number;
  waterShallow: [number, number, number];
  waterDeep: [number, number, number];
  surfaceSky: [number, number, number];
  sunColor: [number, number, number];
  ambientTop: [number, number, number];
  ambientBottom: [number, number, number];
  bgZenith: [number, number, number];
  bgAbyss: [number, number, number];
}

export const LIGHTING_PALETTES: Record<LightingMode, LightingPalette> = {
  sunlit: {
    mode: 'sunlit',
    label: '日光透光带',
    subLabel: '0m–200m EPIPELAGIC',
    sunIntensity: 1.0,
    godRayIntensity: 1.0,
    causticsIntensity: 1.0,
    biolumeIntensity: 0.32,
    subLightIntensity: 0.34,
    bloomStrength: 0.29,
    bloomThreshold: 0.90,
    waterShallow: [0.11, 0.84, 0.88],
    waterDeep: [0.02, 0.20, 0.36],
    surfaceSky: [0.58, 0.94, 1.00],
    sunColor: [0.95, 0.99, 1.00],
    ambientTop: [0.32, 0.76, 0.88],
    ambientBottom: [0.04, 0.14, 0.24],
    bgZenith: [0.032, 0.075, 0.125],
    bgAbyss: [0.014, 0.026, 0.050],
  },
  twilight: {
    mode: 'twilight',
    label: '黄昏海面',
    subLabel: '200m–800m MESOPELAGIC',
    sunIntensity: 0.56,
    godRayIntensity: 0.62,
    causticsIntensity: 0.54,
    biolumeIntensity: 0.78,
    subLightIntensity: 0.82,
    bloomStrength: 0.38,
    bloomThreshold: 0.80,
    waterShallow: [0.18, 0.46, 0.66],
    waterDeep: [0.02, 0.09, 0.22],
    surfaceSky: [1.00, 0.64, 0.36],
    sunColor: [1.00, 0.68, 0.38],
    ambientTop: [0.46, 0.36, 0.44],
    ambientBottom: [0.02, 0.07, 0.16],
    bgZenith: [0.050, 0.042, 0.085],
    bgAbyss: [0.012, 0.018, 0.038],
  },
  abyss: {
    mode: 'abyss',
    label: '午夜深渊',
    subLabel: '2,000m BATHYPELAGIC',
    sunIntensity: 0.09,
    godRayIntensity: 0.14,
    causticsIntensity: 0.11,
    biolumeIntensity: 1.48,
    subLightIntensity: 1.65,
    bloomStrength: 0.48,
    bloomThreshold: 0.72,
    waterShallow: [0.03, 0.20, 0.32],
    waterDeep: [0.005, 0.022, 0.065],
    surfaceSky: [0.16, 0.38, 0.56],
    sunColor: [0.36, 0.66, 0.92],
    ambientTop: [0.05, 0.16, 0.28],
    ambientBottom: [0.008, 0.022, 0.055],
    bgZenith: [0.010, 0.024, 0.052],
    bgAbyss: [0.006, 0.010, 0.022],
  },
};

export interface CadCalloutSpec {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  depthTag: string;
  side: 'left' | 'right';
  slotIndex: number; // 0..3 top-to-bottom on each side
  stratum: keyof typeof STRATA_OFFSETS;
  anchorLocal: [number, number, number]; // cube-local point inside stratum
  accent: string;
}

export const CAD_CALLOUTS: CadCalloutSpec[] = [
  // Left column (top to bottom — 4 balanced cards matching 4 strata)
  {
    id: 'surface-wave',
    code: 'STR-01A',
    title: '五阶 Gerstner 动态海面',
    subtitle: '毛细弯月面贴合超白玻璃壁',
    depthTag: '0m 表层',
    side: 'left',
    slotIndex: 0,
    stratum: 'surface',
    anchorLocal: [-3.9, 3.45, 1.5],
    accent: '#49f5ff',
  },
  {
    id: 'whale-hero',
    code: 'STR-02A',
    title: '座头鲸行波游动与星图荧光',
    subtitle: '背脊实时焦散投影 · 结节胸鳍',
    depthTag: '-120m 透光带',
    side: 'left',
    slotIndex: 1,
    stratum: 'pelagic',
    anchorLocal: [-1.8, 1.45, 0.6],
    accent: '#38bdf8',
  },
  {
    id: 'jelly-colony',
    code: 'STR-03A',
    title: '暮光带生物发光水母群',
    subtitle: '次表面散射伞膜 · 相位脉动触须',
    depthTag: '-600m 暮光带',
    side: 'left',
    slotIndex: 2,
    stratum: 'twilight',
    anchorLocal: [-2.6, -0.55, 1.4],
    accent: '#e879f9',
  },
  {
    id: 'basalt-reef',
    code: 'STR-04A',
    title: '玄武岩阶地与实时焦散海床',
    subtitle: '珊瑚海扇摇曳 · 地质剖面基底',
    depthTag: '-2000m 深渊',
    side: 'left',
    slotIndex: 3,
    stratum: 'abyssal',
    anchorLocal: [-2.7, -2.55, -0.8],
    accent: '#2dd4bf',
  },

  // Right column (top to bottom — 4 balanced cards matching 4 strata)
  {
    id: 'god-rays',
    code: 'STR-01B',
    title: '丁达尔体积光柱与斯涅尔窗',
    subtitle: '波面干涉折射 · 深度衰减光束',
    depthTag: '0m 光带',
    side: 'right',
    slotIndex: 0,
    stratum: 'surface',
    anchorLocal: [2.4, 3.05, -0.6],
    accent: '#7dd3fc',
  },
  {
    id: 'sardine-boids',
    code: 'STR-02B',
    title: '360 尾银沙丁鱼 Boids 集群',
    subtitle: 'GPU 实例化尾摆 · 鲸群绕避流场',
    depthTag: '-120m 鱼群',
    side: 'right',
    slotIndex: 1,
    stratum: 'pelagic',
    anchorLocal: [2.8, 1.35, 1.2],
    accent: '#93c5fd',
  },
  {
    id: 'sonar-field',
    code: 'STR-03B',
    title: '3D 声呐共振与水母共振荧光',
    subtitle: '球面声波激发全缸生物荧光',
    depthTag: '-600m 声学层',
    side: 'right',
    slotIndex: 2,
    stratum: 'twilight',
    anchorLocal: [2.4, -0.45, -1.2],
    accent: '#c084fc',
  },
  {
    id: 'vent-sub',
    code: 'STR-04B',
    title: '深渊热液烟囱与科考潜艇',
    subtitle: '双探照体积光束 · 熔岩裂隙羽流',
    depthTag: '-2000m 海沟',
    side: 'right',
    slotIndex: 3,
    stratum: 'abyssal',
    anchorLocal: [2.35, -2.35, 1.55],
    accent: '#fb923c',
  },
];
