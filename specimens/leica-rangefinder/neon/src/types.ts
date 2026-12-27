export type ShutterSpeed = '1/1000' | '1/250' | '1/60' | '1/15' | '1/4';
export type ApertureStop = 1.4 | 2.8 | 5.6 | 8 | 16;
export type ViewPreset = 'hero' | 'lens' | 'gears' | 'back';
export type ShellMode = 'smoked' | 'crystal' | 'naked';
export type InteractivePart = 'lever' | 'shutter' | 'aperture' | 'speedDial' | null;

export interface CameraSnapshot {
  cocked: boolean;
  winding: boolean;
  firing: boolean;
  windProgress: number; // 0..1 while dragging/winding
  frameCount: number; // 1..36
  maxFrames: number;
  shutterSpeed: ShutterSpeed;
  aperture: ApertureStop;
  shellMode: ShellMode;
  viewPreset: ViewPreset;
  hoveredPart: InteractivePart;
  statusHint: string | null;
  flashPulse: number; // 0..1 visual feedback for viewfinder flash
  muted: boolean;
  shotSequence: number;
}

export const SHUTTER_SPEEDS: ShutterSpeed[] = ['1/1000', '1/250', '1/60', '1/15', '1/4'];
export const APERTURE_STOPS: ApertureStop[] = [1.4, 2.8, 5.6, 8, 16];

export const SHUTTER_DURATION_MS: Record<ShutterSpeed, number> = {
  '1/1000': 26,
  '1/250': 42,
  '1/60': 72,
  '1/15': 155,
  '1/4': 295,
};
