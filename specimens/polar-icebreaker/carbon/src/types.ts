export type SimMode = 1 | 2 | 3;

export interface ShipState {
  x: number;
  z: number;
  heading: number; // radians; 0 = +Z, positive turns port/starboard cleanly
  speed: number; // m/s forward
  throttle: number; // -0.35 to 1.20 (1.20 in ramming surge)
  rudder: number; // -1 (left/port) to +1 (right/starboard)
  heave: number;
  heaveVel: number;
  pitch: number; // positive = bow up
  pitchVel: number;
  roll: number;
  rollVel: number;
  surgeTimer: number; // > 0 when full reactor ramming boost is active
  searchlightPhase: number;
}

export interface TelemetrySnapshot {
  mode: SimMode;
  speedKnots: number;
  headingDeg: number;
  throttlePct: number;
  reactorPct: number;
  rudderDeg: number;
  pitchDeg: number;
  rollDeg: number;
  iceThicknessM: number;
  platesFractured: number;
  ridgeActive: boolean;
  audioEnabled: boolean;
  audioUnlocked: boolean;
}

export interface ControlInputs {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
}
