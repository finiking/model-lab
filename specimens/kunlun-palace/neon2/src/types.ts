export type MoodId = 'dawn' | 'night' | 'ink';
export type ViewId = 'hero' | 'gate' | 'eaves' | 'zenith';

export interface DioramaStateOptions {
  view?: ViewId;
  mood?: MoodId;
  resonance?: boolean;
  aligned?: boolean;
  hudHidden?: boolean;
  autoOrbit?: boolean;
  time?: number;
  simTime?: number;
}

export interface CameraPreset {
  id: ViewId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  orbitSpeed: number;
}

export interface DioramaMetrics {
  view: ViewId;
  mood: MoodId;
  resonance: boolean;
  resonanceLevel: number;
  aligned: boolean;
  hudHidden: boolean;
  autoOrbit: boolean;
  simTime: number;
  audioEnabled: boolean;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  triangles: number;
  drawCalls: number;
  geometries: number;
  textures: number;
  craneCount: number;
  lanternCount: number;
  armillaryRadii: [number, number, number];
  ringClearanceVerified: boolean;
  viewport: [number, number];
}

declare global {
  interface Window {
    __setDioramaState?: (opts: DioramaStateOptions) => void;
    __advanceSimulation?: (dt: number) => void;
    __setCameraPose?: (pos: [number, number, number], target: [number, number, number]) => void;
    __getDioramaMetrics?: () => DioramaMetrics;
  }
}
