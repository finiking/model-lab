export type ShutterSpeedOption = {
  label: string;
  seconds: number;
  dialAngle: number;
};

export const SHUTTER_SPEEDS: ShutterSpeedOption[] = [
  { label: '1/1000', seconds: 1 / 1000, dialAngle: 0 },
  { label: '1/500', seconds: 1 / 500, dialAngle: (Math.PI * 2 * 1) / 10 },
  { label: '1/250', seconds: 1 / 250, dialAngle: (Math.PI * 2 * 2) / 10 },
  { label: '1/125', seconds: 1 / 125, dialAngle: (Math.PI * 2 * 3) / 10 },
  { label: '1/60', seconds: 1 / 60, dialAngle: (Math.PI * 2 * 4) / 10 },
  { label: '1/30', seconds: 1 / 30, dialAngle: (Math.PI * 2 * 5) / 10 },
  { label: '1/15', seconds: 1 / 15, dialAngle: (Math.PI * 2 * 6) / 10 },
  { label: '1/8', seconds: 1 / 8, dialAngle: (Math.PI * 2 * 7) / 10 },
  { label: '1/4', seconds: 1 / 4, dialAngle: (Math.PI * 2 * 8) / 10 },
  { label: '1/2', seconds: 1 / 2, dialAngle: (Math.PI * 2 * 9) / 10 },
];

export const APERTURE_STOPS = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16] as const;
export type ApertureStop = (typeof APERTURE_STOPS)[number];

export type CameraViewPreset = 'hero' | 'lens' | 'gears' | 'back' | 'side';
export type ShellMode = 'crystal' | 'smoked' | 'xray';

export interface CameraMechanicalRef {
  /** Current lever pull position 0 (home) .. 1 (fully pulled out) */
  leverPull: number;
  /** Whether the user is actively dragging the 3D wind lever */
  isDraggingLever: boolean;
  /**Whether an automatic wind animation is currently running */
  autoWinding: boolean;
  /** Whether a combo wind-then-fire sequence is queued */
  queuedFireAfterWind: boolean;
  /** Accumulated cocking progress for current frame: 0 (uncocked) .. 1 (cocked & latched) */
  cockProgress: number;
  /** True once cockProgress reaches 1 and shutter latch engages */
  isCocked: boolean;
  /** Total cumulative rotation of main drive gear G1 in radians (monotonic via ratchet) */
  driveGearAngle: number;
  /** Last tooth index that emitted a ratchet click */
  lastRatchetTooth: number;
  /** Total film frames advanced (continuous float for smooth UV scrolling) */
  filmAdvanceFrames: number;
  /** Shutter button plunger depression 0 .. 1 */
  shutterButtonPress: number;
  /** Active shutter release phase */
  shutterPhase: 'idle' | 'firing';
  /** Elapsed time inside the current shutter release cycle (seconds) */
  shutterTimer: number;
  /** Visual exposure hold duration (expanded slightly for ultra-fast speeds so mechanics remain perceptible) */
  visualExposureDuration: number;
  /** First curtain horizontal normalized position: 0 = uncocked (left), 1 = cocked (right) */
  curtain1Pos: number;
  /** Second curtain horizontal normalized position: 0 = closed after fire (left), 1 = cocked (right) */
  curtain2Pos: number;
  /** Current dynamic iris closure 0 (wide open f/1.4) .. 1 (stopped down f/16) */
  irisCloseCurrent: number;
  /** Viewfinder & rangefinder flash intensity 0 .. 1 */
  flashIntensity: number;
  /** Escapement governor spin velocity & angle */
  escapementAngle: number;
  escapementSpinBoost: number;
  /** Focus helicoid normalized 0 (0.7m) .. 1 (infinity) */
  focusNorm: number;
}
