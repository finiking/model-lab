export type CameraViewId = 'hero' | 'flagship' | 'vanguard' | 'wake';

export type VoyagePhase = 'dust' | 'void' | 'braking';

export interface DioramaStateOptions {
  view?: CameraViewId;
  weather?: VoyagePhase;
  speedBoost?: boolean;
  hudHidden?: boolean;
  time?: number;
  autoOrbit?: boolean;
}

export interface DioramaMetrics {
  fps: number;
  triangles: number;
  drawCalls: number;
  weather: VoyagePhase;
  view: CameraViewId;
  shipCount: number;
}

export interface PhaseWeights {
  dust: number;
  voidPhase: number;
  braking: number;
}

export interface SimulationState {
  time: number;
  view: CameraViewId;
  weather: VoyagePhase;
  speedBoost: boolean;
  speedMultiplier: number; // smoothly interpolates 1.0 <-> 4.0
  hudHidden: boolean;
  autoOrbit: boolean;
  phaseWeights: PhaseWeights;
}

declare global {
  interface Window {
    __setDioramaState?: (opts: DioramaStateOptions) => void;
    __advanceSimulation?: (dt: number) => void;
    __setCameraPose?: (
      pos: [number, number, number],
      target: [number, number, number],
    ) => void;
    __getDioramaMetrics?: () => DioramaMetrics;
  }
}
