export type WeatherMode = 'rain' | 'spring' | 'snow';
export type ViewMode = 'hero' | 'detail' | 'explode';

export interface DioramaStatePatch {
  view?: ViewMode;
  weather?: WeatherMode;
  exploded?: boolean;
  convergence?: boolean;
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
  convergence: boolean;
  calloutCount: number;
  calloutOverlaps: number;
  calloutOutOfBounds: number;
  hudOverlaps: number;
  fuxingX: number;
  metroX: number;
  boat1X: number;
  boat2X: number;
  time: number;
}

export interface CalloutSpec {
  id: string;
  side: 'left' | 'right';
  tierTag: string;
  title: string;
  subtitle: string;
  /** Local position inside its parent tier group */
  tier: 'upper' | 'middle' | 'lower';
  anchor: [number, number, number];
}

declare global {
  interface Window {
    __setDioramaState: (opts: DioramaStatePatch) => void;
    __advanceSimulation: (dt: number) => void;
    __setCameraPose: (pos: [number, number, number], target: [number, number, number]) => void;
    __getDioramaMetrics: () => DioramaMetrics;
  }
}
