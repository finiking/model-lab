export type PaletteId = 'sunrise' | 'nocturne' | 'crimson' | 'alpine';

export interface PalettePreset {
  id: PaletteId;
  name: string;
  zhName: string;
  subtitle: string;
  swatch: [string, string, string, string];
  sunDir: [number, number, number];
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  skyAccent: string;
  starGlow: string;
  starIntensity: number;
  sunColor: string;
  sunCoreColor: string;
  ambientSky: string;
  ambientGround: string;
  shadowTint: string;
  fogColor: string;
  fogDensity: number;
  terrainA: string;
  terrainB: string;
  cliffA: string;
  cliffB: string;
  pathColor: string;
  wheatA: string;
  wheatB: string;
  flowerA: string;
  flowerB: string;
  cypressA: string;
  cypressB: string;
  oceanDeep: string;
  oceanShallow: string;
  foamColor: string;
  lighthouseRed: string;
  lighthouseCream: string;
  windmillWall: string;
  windmillWood: string;
  beamColor: string;
  beamStrength: number;
  lanternColor: string;
  lanternStrength: number;
  capeColor: string;
}

export interface SteppingStone {
  x: number;
  z: number;
  y: number;
  radius: number;
}

export interface TreeSpec {
  x: number;
  z: number;
  height: number;
  radius: number;
  leanX: number;
  leanZ: number;
  seed: number;
}

export interface DirectorState {
  active: boolean;
  camPos: [number, number, number];
  camTarget: [number, number, number];
  fov: number;
}

export interface ImpastoRuntimeStore {
  paletteId: PaletteId;
  paletteBlendFrom: PaletteId;
  paletteBlendTo: PaletteId;
  paletteBlend: number;
  brushThickness: number;
  wipeEnabled: boolean;
  wipePosition: number;
  beamAutoSweep: boolean;
  beamAngle: number;
  beamSpeed: number;
  hudHidden: boolean;
  totalStrokes: number;
  playerPos: [number, number, number];
  playerVel: [number, number, number];
  playerYaw: number;
  playerGrounded: boolean;
  playerSprinting: boolean;
  playerTrail: [number, number, number];
  lanternWorldPos: [number, number, number];
  cameraYaw: number;
  cameraPitch: number;
  cameraDistance: number;
  elapsedTime: number;
  windmillAngle: number;
  director: DirectorState;
  forcedInput: {
    forward: number;
    right: number;
    sprint: boolean;
    jump: boolean;
  };
  resetPlayer: () => void;
  setPalette: (id: PaletteId, instant?: boolean) => void;
}
