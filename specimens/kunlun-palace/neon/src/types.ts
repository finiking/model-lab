export type MoodId = 'dawn' | 'night' | 'ink';

export type CameraPresetId = 'hero' | 'gate' | 'eaves' | 'zenith';

export interface MoodMeta {
  id: MoodId;
  labelZh: string;
  labelEn: string;
  subtitle: string;
}

export interface CameraPresetMeta {
  id: CameraPresetId;
  key: '1' | '2' | '3' | '4';
  labelZh: string;
  labelEn: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface DioramaStateInput {
  mood?: MoodId;
  view?: CameraPresetId;
  preset?: CameraPresetId;
  camera?: CameraPresetId;
  resonance?: boolean | number;
  hudVisible?: boolean;
  audioEnabled?: boolean;
  simTime?: number;
}

export interface CameraPoseInput {
  position: [number, number, number];
  target: [number, number, number];
  fov?: number;
  immediate?: boolean;
}

export interface DioramaMetrics {
  mood: MoodId;
  view: CameraPresetId;
  simTime: number;
  resonanceLevel: number;
  resonanceActive: boolean;
  hudVisible: boolean;
  audioEnabled: boolean;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  cameraFov: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  craneCount: number;
  skyLanternCount: number;
  ringClearanceMeters: number;
  viewport: [number, number];
  audioRmsTarget: number;
  audioPeakLimit: number;
}

export const MOOD_LIST: readonly MoodMeta[] = [
  {
    id: 'dawn',
    labelZh: '朝霞金海天宫',
    labelEn: 'Golden Dawn',
    subtitle: '九霄朝霞破云海，金瓦丹柱沐天光',
  },
  {
    id: 'night',
    labelZh: '星汉玉宇灯夜',
    labelEn: 'Starlit Lantern Night',
    subtitle: '星汉低垂玉宇明，千灯扶摇入浑天',
  },
  {
    id: 'ink',
    labelZh: '青墨仙雾水墨',
    labelEn: 'Song Ink & Mist',
    subtitle: '青墨仙岚绕石阙，素鹤巡檐入画卷',
  },
] as const;

export const CAMERA_PRESETS: readonly CameraPresetMeta[] = [
  {
    id: 'hero',
    key: '1',
    labelZh: '九霄天宫全景',
    labelEn: 'Hero Overview',
    position: [58, 36, 104],
    target: [0, 18, 2],
    fov: 42,
  },
  {
    id: 'gate',
    key: '2',
    labelZh: '南天玉桥仰望',
    labelEn: 'South Gate Approach',
    position: [20.5, 7.6, 75.5],
    target: [-2.5, 16.5, 6.0],
    fov: 48,
  },
  {
    id: 'eaves',
    key: '3',
    labelZh: '飞檐星环近景',
    labelEn: 'Eaves & Rings',
    position: [26.0, 21.4, 23.0],
    target: [-1.5, 22.0, -3.5],
    fov: 40,
  },
  {
    id: 'zenith',
    key: '4',
    labelZh: '云巅星阵俯瞰',
    labelEn: 'Celestial Zenith',
    position: [0.0, 156.0, 70.0],
    target: [0, 10.0, -2.0],
    fov: 46,
  },
] as const;

declare global {
  interface Window {
    __setDioramaState?: (state: DioramaStateInput) => DioramaMetrics;
    __advanceSimulation?: (dt: number) => DioramaMetrics;
    __setCameraPose?: (pose: CameraPoseInput) => DioramaMetrics;
    __getDioramaMetrics?: () => DioramaMetrics;
  }
}
