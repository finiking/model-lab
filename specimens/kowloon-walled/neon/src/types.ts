import * as THREE from 'three';

export type WeatherMode = 'rain' | 'dusk' | 'typhoon';
export type ViewMode = 'hero' | 'detail' | 'explode';

export interface DioramaStateOptions {
  view?: ViewMode;
  weather?: WeatherMode;
  exploded?: boolean;
  explodeProgress?: number;
  flyover?: boolean;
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
  side: 'left' | 'right';
  slot: number; // 0..3 top-to-bottom
  code: string;
  title: string;
  subtitle: string;
  accent: string;
  anchorGroup: 'flight' | 'rooftop' | 'frontFacade' | 'groundAlley' | 'rightWing' | 'coreLightwell' | 'temple' | 'subUtility';
  localAnchor: THREE.Vector3;
}

export interface CameraPreset {
  pos: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: Record<ViewMode, CameraPreset> = {
  // Iconic 3/4 museum framing: full Kai Tak jetliner + rooftop antennas + neon towers + sliced lightwell + wet alley + plinth cleanly above bottom dock
  hero: {
    pos: [27.2, 15.2, 34.4],
    target: [0.0, 5.8, -0.3],
  },
  // Dramatic low-angle street-canyon close-up showing wet neon alley, Char Siu & Dentist shops, skybridges, Tin Hau Temple & jetliner skimming overhead!
  detail: {
    pos: [1.4, 2.05, 23.6],
    target: [-0.1, 8.6, 0.2],
  },
  // Wide balanced 3-tier CAD explosion framing showing full jetliner + exploded wings + plinth cleanly inside left/right 8-card columns
  explode: {
    pos: [34.5, 19.5, 44.0],
    target: [0.0, 6.8, 0.0],
  },
};

export const WEATHER_LABELS: Record<WeatherMode, { zh: string; en: string; temp: string; wind: string }> = {
  rain: { zh: '霓虹雨夜', en: 'HUMID NEON RAIN', temp: '27°C · RH 94%', wind: 'SE 14 kt' },
  dusk: { zh: '维港暮霞', en: 'VICTORIA DUSK', temp: '29°C · RH 82%', wind: 'SW 9 kt' },
  typhoon: { zh: '台风骤雨', en: 'SIGNAL-8 SQUALL', temp: '25°C · RH 99%', wind: 'NE 46 kt' },
};

export const CAD_CALLOUTS: CalloutSpec[] = [
  {
    id: 'callout-jet',
    side: 'left',
    slot: 0,
    code: 'TIER +1A · 18m',
    title: '启德 13 跑道低空客机',
    subtitle: '宽体客机压顶进近 · 着陆灯与翼尖涡流',
    accent: '#f0b860',
    anchorGroup: 'flight',
    localAnchor: new THREE.Vector3(-2.5, 17.6, 1.0),
  },
  {
    id: 'callout-roof',
    side: 'left',
    slot: 1,
    code: 'TIER +1B · +14F',
    title: '天台铁皮屋与鱼骨天线阵',
    subtitle: '违建天台聚落 · 镀锌水箱与晾衣绳网',
    accent: '#7cd8e0',
    anchorGroup: 'rooftop',
    localAnchor: new THREE.Vector3(-5.2, 13.8, -1.0),
  },
  {
    id: 'callout-cages',
    side: 'left',
    slot: 2,
    code: 'TIER 0 · FACADE',
    title: '铁笼阳台与外挂冷气机',
    subtitle: '锈蚀焊铁花笼 · 窗式冷气与缠绕电缆',
    accent: '#e87856',
    anchorGroup: 'frontFacade',
    localAnchor: new THREE.Vector3(-5.4, 7.4, 6.2),
  },
  {
    id: 'callout-alley',
    side: 'left',
    slot: 3,
    code: 'TIER -1A · GL 0m',
    title: '龙津路滴水霓虹暗巷',
    subtitle: '龙城叉烧烧腊档 · 鱼蛋车与湿滑水洼倒影',
    accent: '#f29e52',
    anchorGroup: 'groundAlley',
    localAnchor: new THREE.Vector3(-2.2, 1.4, 6.8),
  },
  {
    id: 'callout-neon',
    side: 'right',
    slot: 0,
    code: 'TIER 0 · NEON',
    title: '港式霓虹招牌矩阵',
    subtitle: '牙医诊所·跌打医馆·押 · 铁架悬挑双面灯箱',
    accent: '#5ce0b8',
    anchorGroup: 'rightWing',
    localAnchor: new THREE.Vector3(5.8, 9.6, 4.2),
  },
  {
    id: 'callout-lightwell',
    side: 'right',
    slot: 1,
    code: 'TIER 0 · CORE',
    title: '中庭天井与空中走廊',
    subtitle: '无缝拼接高楼剖面 · 错层天桥与盘旋梯间',
    accent: '#f0c46c',
    anchorGroup: 'coreLightwell',
    localAnchor: new THREE.Vector3(0.4, 7.6, -1.5),
  },
  {
    id: 'callout-temple',
    side: 'right',
    slot: 2,
    code: 'TIER 0 · HERITAGE',
    title: '城寨天后古庙遗址',
    subtitle: '垂直深谷底部的绿瓦古庙与塔香神龛',
    accent: '#e8685a',
    anchorGroup: 'temple',
    localAnchor: new THREE.Vector3(0.2, 2.2, -1.2),
  },
  {
    id: 'callout-pipes',
    side: 'right',
    slot: 3,
    code: 'TIER -1B · SUB',
    title: '清代残墙与地下管网剖层',
    subtitle: '1847 寨城花岗岩基石 · 乱搭给排水管网',
    accent: '#78c4d8',
    anchorGroup: 'subUtility',
    localAnchor: new THREE.Vector3(3.4, -1.4, 7.4),
  },
];

declare global {
  interface Window {
    __setDioramaState?: (opts: DioramaStateOptions) => void;
    __advanceSimulation?: (dt: number) => void;
    __setCameraPose?: (pos: [number, number, number], target: [number, number, number]) => void;
    __getDioramaMetrics?: () => DioramaMetrics;
  }
}
