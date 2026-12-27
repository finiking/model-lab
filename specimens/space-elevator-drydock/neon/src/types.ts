import * as THREE from 'three';

export type AtmosphereMode = 'terminator' | 'aurora' | 'dyson';
export type ViewMode = 'hero' | 'detail' | 'explode';

export interface DioramaStateOptions {
  view?: ViewMode;
  weather?: AtmosphereMode;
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
  weather: AtmosphereMode;
  view: ViewMode;
  exploded: boolean;
  explodeProgress: number;
  calloutCount: number;
  calloutOverlaps: number;
  calloutOutOfBounds: number;
}

export type AssemblyId =
  | 'dyson'
  | 'drydock'
  | 'ark'
  | 'midHub'
  | 'tether'
  | 'cloudRing'
  | 'oceanAnchor'
  | 'oceanBreakwaters';

export interface AssemblyControl {
  id: AssemblyId;
  group: THREE.Group;
  basePos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
  anchorLocal: THREE.Vector3;
}

export interface CalloutSpec {
  id: AssemblyId;
  side: 'left' | 'right';
  slot: number; // 0..3 top to bottom
  code: string;
  zhTitle: string;
  enTitle: string;
  spec: string;
  accent: 'gold' | 'cyan' | 'vermilion';
}

export const ATMOSPHERE_META: Record<
  AtmosphereMode,
  { zh: string; en: string; telemetry: string }
> = {
  terminator: {
    zh: '晨昏同步轨道',
    en: 'TERMINATOR GEO',
    telemetry: '赤道锚城 → 平流层中继 → 同步轨道船坞 · 星际方舟总装中',
  },
  aurora: {
    zh: '电离层极光磁暴',
    en: 'IONOSPHERE AURORA',
    telemetry: '夜侧电离层地磁暴活跃 · 磁悬浮天梯高能感应护盾开启',
  },
  dyson: {
    zh: '戴森聚能过载',
    en: 'DYSON OVERDRIVE',
    telemetry: '戴森金环蜂群定向聚能 · 同步轨道主干能源过载输电中',
  },
};

export const CALLOUT_SPECS: CalloutSpec[] = [
  // Left column (top -> bottom)
  {
    id: 'drydock',
    side: 'left',
    slot: 0,
    code: 'SYS-02',
    zhTitle: '同步轨道龙门船坞',
    enTitle: 'Orbital Drydock Gantry',
    spec: 'GEO 35,786 KM · 4× 钛碳龙门拱架',
    accent: 'cyan',
  },
  {
    id: 'midHub',
    side: 'left',
    slot: 1,
    code: 'SYS-04',
    zhTitle: '平流层云端中继环',
    enTitle: 'Mid-Orbit Cloud Transfer Ring',
    spec: 'ALT 48 KM · 六向泊位与光伏翼阵',
    accent: 'cyan',
  },
  {
    id: 'tether',
    side: 'left',
    slot: 2,
    code: 'SYS-05',
    zhTitle: '碳纳米管天梯与磁悬浮轿厢',
    enTitle: 'CNT Tether & Magnetic Climbers',
    spec: '双轨对向磁浮 · 4 组高速载重轿厢',
    accent: 'cyan',
  },
  {
    id: 'oceanAnchor',
    side: 'left',
    slot: 3,
    code: 'SYS-07',
    zhTitle: '赤道海上锚点浮城',
    enTitle: 'Equatorial Ocean Anchor City',
    spec: '0°N 锚定沉箱 · 6× 穹顶生态港城',
    accent: 'gold',
  },
  // Right column (top -> bottom)
  {
    id: 'dyson',
    side: 'right',
    slot: 0,
    code: 'SYS-01',
    zhTitle: '戴森蜂群金环镜阵',
    enTitle: 'Dyson Swarm Collector Arc',
    spec: '288× 六边形金镜 · 定向微波聚能',
    accent: 'gold',
  },
  {
    id: 'ark',
    side: 'right',
    slot: 1,
    code: 'SYS-03',
    zhTitle: '星际方舟主舰',
    enTitle: 'Interstellar Generation Ark Hull',
    spec: '1.8 KM 级 · 双生态滚筒与 6× 聚变喷口',
    accent: 'vermilion',
  },
  {
    id: 'cloudRing',
    side: 'right',
    slot: 2,
    code: 'SYS-06',
    zhTitle: '平流层积云环带',
    enTitle: 'Stratospheric Cloud Deck',
    spec: '赤道晨昏云环 · 黄金散射大气边界',
    accent: 'gold',
  },
  {
    id: 'oceanBreakwaters',
    side: 'right',
    slot: 3,
    code: 'SYS-08',
    zhTitle: '防波堤与电磁货柜栈桥',
    enTitle: 'Wave-Breaker & Launch Piers',
    spec: '六边形装甲消浪环 · 双臂电磁装船栈桥',
    accent: 'gold',
  },
];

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
