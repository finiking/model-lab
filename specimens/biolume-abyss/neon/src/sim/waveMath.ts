import { SEABED_BASE_Y, VENT_POS, WATER_Y } from './constants';

export interface GerstnerComponent {
  dirX: number;
  dirZ: number;
  amp: number;
  freq: number;
  speed: number;
  phase: number;
}

// 5 directional wave components mirrored identically in GLSL water & curtain shaders
export const GERSTNER_WAVES: readonly GerstnerComponent[] = [
  { dirX: 0.84, dirZ: 0.54, amp: 0.145, freq: 0.72, speed: 1.42, phase: 0.4 },
  { dirX: -0.62, dirZ: 0.78, amp: 0.105, freq: 1.05, speed: 1.76, phase: 1.9 },
  { dirX: 0.28, dirZ: -0.96, amp: 0.068, freq: 1.55, speed: 2.15, phase: 3.1 },
  { dirX: -0.94, dirZ: -0.34, amp: 0.044, freq: 2.25, speed: 2.65, phase: 0.8 },
  { dirX: 0.51, dirZ: -0.86, amp: 0.026, freq: 3.30, speed: 3.10, phase: 4.5 },
];

export function evalWaveHeight(x: number, z: number, time: number): number {
  let y = 0;
  for (let i = 0; i < GERSTNER_WAVES.length; i++) {
    const w = GERSTNER_WAVES[i];
    const p = (x * w.dirX + z * w.dirZ) * w.freq + time * w.speed + w.phase;
    // Slight trochoidal sharpening so wave crests look oceanic rather than pure sine
    const s = Math.sin(p);
    y += w.amp * (s + 0.18 * (s * s - 0.5));
  }
  return WATER_Y + y;
}

function hash2(x: number, z: number): number {
  const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return h - Math.floor(h);
}

function valueNoise2(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2(x * freq, z * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return sum;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic seabed + stepped basalt canyon height in cube-local space.
 * Returns Y in roughly [-3.65, -1.25], sitting cleanly above SEABED_BASE_Y (-4.30).
 */
export function evalSeabedHeight(x: number, z: number): number {
  // Base sandy basin
  let h = -3.38;

  // Gentle organic sand dunes & ripples
  const n1 = fbm2(x * 0.34 + 3.1, z * 0.34 - 1.7, 4);
  const n2 = fbm2(x * 0.85 - 4.2, z * 0.85 + 2.3, 3);
  h += (n1 - 0.45) * 0.62 + (n2 - 0.5) * 0.16;

  // Back-left monumental terraced basalt canyon cliff
  const dBL = Math.hypot((x + 3.7) * 0.9, (z + 3.4) * 0.85);
  const blRise = (1.0 - smoothstep(1.2, 4.7, dBL)) * 1.95;
  // Geological basalt step terracing
  const blTerraced = blRise > 0.05 ? Math.floor(blRise * 3.1) / 3.1 * 0.55 + blRise * 0.45 : 0;

  // Back-right volcanic ridge
  const dBR = Math.hypot((x - 3.6) * 0.95, (z + 3.2) * 0.9);
  const brRise = (1.0 - smoothstep(1.0, 4.2, dBR)) * 1.55;
  const brTerraced = brRise > 0.05 ? Math.floor(brRise * 3.0) / 3.0 * 0.5 + brRise * 0.5 : 0;

  // Front-left low reef outcrop
  const dFL = Math.hypot((x + 3.6) * 1.1, (z - 2.6) * 1.15);
  const flRise = (1.0 - smoothstep(0.6, 2.7, dFL)) * 0.78;

  // Front-right hydrothermal volcanic trench & rim
  const dVent = Math.hypot(x - VENT_POS[0], z - VENT_POS[2]);
  const ventBasin = -0.34 * (1.0 - smoothstep(0.4, 2.2, dVent));
  const ventRim = 0.24 * Math.exp(-Math.pow((dVent - 1.35) / 0.55, 2));

  // Keep a broad sweeping sandy channel through center-front so caustics read vividly
  const channelDist = Math.abs(x * 0.55 - z * 0.45 + 0.35);
  const channelFlatten = 1.0 - 0.35 * (1.0 - smoothstep(0.3, 2.2, channelDist));

  h += (blTerraced + brTerraced + flRise) * channelFlatten + ventBasin + ventRim;

  // Subtle sand ripple ridges in low areas
  const sandFactor = 1.0 - smoothstep(-3.05, -2.25, h);
  h += Math.sin(x * 4.2 + z * 2.6 + n1 * 3.0) * 0.032 * sandFactor;

  return Math.max(SEABED_BASE_Y + 0.42, Math.min(-1.05, h));
}

/**
 * Computes approximate slope/rockiness [0=sand, 1=basalt cliff] at (x, z)
 */
export function evalSeabedRockiness(x: number, z: number): number {
  const eps = 0.14;
  const h0 = evalSeabedHeight(x, z);
  const hx = evalSeabedHeight(x + eps, z) - evalSeabedHeight(x - eps, z);
  const hz = evalSeabedHeight(x, z + eps) - evalSeabedHeight(x, z - eps);
  const slope = Math.hypot(hx, hz) / (2 * eps);
  const elevRock = smoothstep(-2.85, -2.05, h0);
  const slopeRock = smoothstep(0.26, 0.78, slope);
  return Math.min(1, Math.max(elevRock * 0.85, slopeRock));
}
