export type SimMode = 'dusk' | 'ramming' | 'aurora';

export interface TelemetrySnapshot {
  mode: SimMode;
  speedKnots: number;
  throttlePct: number;
  reactorOutputPct: number;
  headingDeg: number;
  rudderDeg: number;
  iceThicknessM: number;
  brokenFloes: number;
  ridgeDistanceM: number | null;
  pitchDeg: number;
  rollDeg: number;
  audioEnabled: boolean;
  rammingActive: boolean;
}

export interface ImpactEvent {
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
  intensity: number; // 0..1.5
  isRidge: boolean;
}

export interface ShipPhysicsState {
  x: number;
  z: number;
  heading: number; // radians, 0 = +Z, positive turns left (+X)
  speed: number; // world units/sec
  throttle: number; // -0.35 .. 1.0 (1.15 during ramming)
  rudder: number; // -1 .. 1
  pitch: number; // radians, positive = bow up
  pitchVel: number;
  roll: number; // radians
  rollVel: number;
  heave: number; // vertical offset
  heaveVel: number;
  rammingTimer: number; // seconds remaining of reactor overdrive
  impactShake: number; // camera impact shake envelope
}
