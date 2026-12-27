export type TimeScaleMode = 1 | 0.15;

export interface CalloutAnchorSpec {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  sidePreference: 'left' | 'right';
  accent: 'gold' | 'ruby' | 'lume' | 'steel';
}

export interface ProjectedCallout {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  accent: 'gold' | 'ruby' | 'lume' | 'steel';
  anchorX: number;
  anchorY: number;
  elbowX: number;
  elbowY: number;
  labelX: number;
  labelY: number;
  side: 'left' | 'right';
  visible: boolean;
}

export interface TelemetrySnapshot {
  exploded: boolean;
  explodeProgress: number;
  nocturnal: boolean;
  timeScale: TimeScaleMode;
  audioEnabled: boolean;
  powerReserveHours: number; // 0 .. 72
  beatsPerSecond: number; // 8.0 at 1x, 1.2 at 0.15x
  beatIndex: number;
  outerAngleDeg: number;
  midAngleDeg: number;
  innerAngleDeg: number;
  balanceAngleDeg: number;
  partCount: number;
  hoveredPart: string | null;
  windingPulse: number;
}
