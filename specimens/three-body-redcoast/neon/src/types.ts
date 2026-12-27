export type WeatherMode = 'broadcast' | 'blizzard' | 'droplet';
export type ViewMode = 'hero' | 'detail' | 'explode';

export interface DioramaStateOptions {
  view?: ViewMode;
  weather?: WeatherMode;
  exploded?: boolean;
  explodeProgress?: number;
  transmit?: boolean;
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
