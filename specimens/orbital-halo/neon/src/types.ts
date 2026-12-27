export type ViewId = 'hero' | 'spire' | 'orbital' | 'lake';
export type MoodId = 'day' | 'eclipse' | 'night';

export interface CameraPreset {
  id: ViewId;
  label: string;
  key: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  minDistance: number;
  maxDistance: number;
}

export interface DioramaStatePatch {
  view?: ViewId | 1 | 2 | 3 | 4;
  mood?: MoodId;
  eclipseCycle?: boolean;
  eclipsePhase?: number;
  hudVisible?: boolean;
  time?: number;
}

export interface CameraPoseInput {
  position: [number, number, number];
  target: [number, number, number];
  fov?: number;
}

export interface DioramaMetrics {
  view: ViewId;
  mood: MoodId;
  eclipseCycle: boolean;
  eclipsePhase: number;
  totality: number;
  time: number;
  fps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  fov: number;
  resolution: [number, number];
  audioActive: boolean;
  errors: string[];
}

declare global {
  interface Window {
    __setDioramaState?: (patch: DioramaStatePatch) => DioramaMetrics;
    __advanceSimulation?: (dt: number) => DioramaMetrics;
    __setCameraPose?: (pose: CameraPoseInput) => DioramaMetrics;
    __getDioramaMetrics?: () => DioramaMetrics;
  }
}
