export type ViewMode = 'hero' | 'detail' | 'explode';
export type WeatherMode = 'rain' | 'morning' | 'snow';

export interface DioramaStateOptions {
  view?: ViewMode;
  weather?: WeatherMode;
  exploded?: boolean;
  explodeProgress?: number;
  boatPass?: boolean;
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
  code: string;
  zh: string;
  en: string;
  note: string;
  /** World-space target anchor getter evaluated after explode transform */
  getAnchor: (explodeProgress: number, boatZ: number) => [number, number, number];
}

declare global {
  interface Window {
    __setDioramaState?: (opts: DioramaStateOptions) => void;
    __advanceSimulation?: (dt: number) => void;
    __setCameraPose?: (pos: [number, number, number], target: [number, number, number]) => void;
    __getDioramaMetrics?: () => DioramaMetrics;
  }
}
