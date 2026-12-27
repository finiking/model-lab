export type PresetId = 'studio' | 'macro' | 'viaduct' | 'xray';

export type SubAssemblyCategory =
  | 'track'
  | 'chassis'
  | 'wheelset'
  | 'running-gear'
  | 'smokebox'
  | 'boiler'
  | 'cab';

export interface SubAssemblyMeta {
  id: string;
  code: string;
  name: string;
  nameZh: string;
  category: SubAssemblyCategory;
  materialLabel: string;
  /** Engineering separation vector [x, y, z] in meters at 100% explode */
  explodeOffset: [number, number, number];
  /** Stagger window [start, end] within 0..1 explode progress */
  explodeWindow?: [number, number];
  /** Base world centroid [x, y, z] when assembled */
  centroid: [number, number, number];
  /** Whether this component remains opaque/highlighted in X-Ray mode (internal core) */
  xrayCore?: boolean;
  /** Whether this component is dynamic (centroid offset from kinematics or static) */
  callout?: {
    shortLabel: string;
    unit?: string;
    /** Offset of callout elbow relative to screen projection, helps avoid overlap */
    screenBias?: [number, number];
  };
}

export interface LiveTelemetry {
  rpm: number;
  speedKmh: number;
  boilerPressureBar: number;
  fireboxTempC: number;
  fireTubeTempC: number;
  cutoffPct: number;
  chuffCount: number;
  steamChestBar: number;
}

export interface LocomotiveDirectorAPI {
  setPreset: (preset: PresetId) => void;
  setExplode: (value: number, immediate?: boolean) => void;
  setSpeedScale: (scale: number) => void;
  setTheta: (theta: number) => void;
  isolatePart: (id: string | null) => void;
  triggerWhistle: (durationMs?: number) => void;
  setCameraPose: (pos: [number, number, number], target: [number, number, number], immediate?: boolean) => void;
  clearCameraOverride: () => void;
  getStats: () => {
    subAssemblyCount: number;
    explode: number;
    preset: PresetId;
    theta: number;
    isolatedId: string | null;
    calloutCount: number;
  };
}

declare global {
  interface Window {
    __locomotiveDirector?: LocomotiveDirectorAPI;
  }
}
