export const STATION_LENGTH = 26.0;
export const STATION_HALF_LEN = STATION_LENGTH * 0.5;
export const VALLEY_HALF_LEN = 12.15;

export const HULL_OUTER_R = 6.86;
export const HULL_INNER_R = 6.52;
export const TERRAIN_BASE_R = 6.32;
export const RIVER_WATER_H = 0.155;
export const RIVER_WATER_R = TERRAIN_BASE_R - RIVER_WATER_H;

// 120-degree cutaway window centered at +20 deg facing (+Z, +Y) camera
export const CUT_MIN = (-40 * Math.PI) / 180; // -0.69813 rad
export const CUT_MAX = (80 * Math.PI) / 180;  // +1.39626 rad
export const SOLID_START = CUT_MAX;
export const SOLID_ARC = (240 * Math.PI) / 180;

export function fract(x: number): number {
  return x - Math.floor(x);
}

export function hash2(x: number, y: number): number {
  return fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453123);
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Seamless periodic 2D value noise in (x, theta) where theta wraps at 2*PI */
export function cylNoise(x: number, theta: number, freqX: number, freqT: number, seed = 0): number {
  const px = x * freqX + seed * 17.3;
  const pt = ((theta / (Math.PI * 2)) % 1 + 1) % 1 * freqT;

  const ix = Math.floor(px);
  const fx = px - ix;
  const ux = fx * fx * (3 - 2 * fx);

  const it = Math.floor(pt);
  const ft = pt - it;
  const ut = ft * ft * (3 - 2 * ft);

  const it0 = ((it % freqT) + freqT) % freqT;
  const it1 = (it0 + 1) % freqT;

  const a = hash2(ix + seed * 3.1, it0);
  const b = hash2(ix + 1 + seed * 3.1, it0);
  const c = hash2(ix + seed * 3.1, it1);
  const d = hash2(ix + 1 + seed * 3.1, it1);

  return lerp(lerp(a, b, ux), lerp(c, d, ux), ut);
}

export function cylFbm(x: number, theta: number): number {
  let v = 0;
  v += 0.52 * cylNoise(x, theta, 0.24, 6, 1);
  v += 0.28 * cylNoise(x, theta, 0.52, 12, 2);
  v += 0.14 * cylNoise(x, theta, 1.05, 24, 3);
  v += 0.06 * cylNoise(x, theta, 2.1, 48, 4);
  return v;
}

/** Winding sky-river centerline x(theta), strictly 2*PI periodic */
export function getRiverCenterX(theta: number): number {
  return (
    2.85 * Math.sin(2.0 * theta + 0.55) +
    1.55 * Math.cos(3.0 * theta - 0.72) +
    0.58 * Math.sin(5.0 * theta + 1.15)
  );
}

/** Winding sky-river half-width(theta), strictly 2*PI periodic */
export function getRiverHalfWidth(theta: number): number {
  return 0.96 + 0.22 * Math.sin(3.0 * theta + 0.25) + 0.12 * Math.cos(4.0 * theta - 0.9);
}

/** Secondary ring-road tracks hugging both sides of the river + outer farm lanes */
export function getRoadFactor(x: number, theta: number): number {
  const rx = getRiverCenterX(theta);
  const rw = getRiverHalfWidth(theta);
  const dx = x - rx;

  // Scenic riverside boulevard on both banks
  const bankRoadA = Math.exp(-Math.pow((dx - (rw + 1.05)) / 0.16, 2));
  const bankRoadB = Math.exp(-Math.pow((dx + (rw + 1.15)) / 0.16, 2));

  // Circumferential ring highways at x = ±8.3
  const ringRoadA = Math.exp(-Math.pow((x - 8.35) / 0.17, 2));
  const ringRoadB = Math.exp(-Math.pow((x + 8.35) / 0.17, 2));

  // Cross-valley collector lanes (8 evenly spaced rings around 2*PI)
  const crossPhase = Math.abs(Math.sin(theta * 4.0 + 0.35));
  const crossRoad = smoothstep(0.036, 0.0, crossPhase) * (Math.abs(dx) > rw * 0.95 ? 0.85 : 0.0);

  return Math.min(1, Math.max(bankRoadA, bankRoadB, ringRoadA, ringRoadB, crossRoad));
}

/**
 * Deterministic radial-inward elevation h(x, theta) in [0.02, 0.58].
 * Actual 3D radius from cylinder axis = TERRAIN_BASE_R - h(x, theta).
 */
export function getTerrainHeight(x: number, theta: number): number {
  const rx = getRiverCenterX(theta);
  const rw = getRiverHalfWidth(theta);
  const distRiver = Math.abs(x - rx);

  const n = cylFbm(x, theta);
  // Subtle terraced contours
  const rawHills = 0.20 + n * 0.27;
  const terraced = rawHills + Math.sin(rawHills * 28.0) * 0.011;

  // Gentle rise toward the endcap valley shoulders
  const endRise = smoothstep(7.5, VALLEY_HALF_LEN, Math.abs(x)) * 0.14;

  // Carve smooth riverbed well below RIVER_WATER_H (0.155)
  const bankBlend = smoothstep(rw * 0.72, rw * 1.48, distRiver);
  const bedDepth = 0.03 + 0.025 * smoothstep(0, rw * 0.7, distRiver);

  let h = lerp(bedDepth, terraced + endRise, bankBlend);

  // Subtle road grading so roads sit flat
  const road = getRoadFactor(x, theta);
  if (road > 0.1 && bankBlend > 0.4) {
    h = lerp(h, Math.max(RIVER_WATER_H + 0.075, h * 0.95), road * 0.45);
  }

  return Math.max(0.02, Math.min(0.58, h));
}

/** Convert (x, theta, hOffset) to cylinder local Cartesian coordinates */
export function cylPoint(x: number, theta: number, radius: number): [number, number, number] {
  return [x, radius * Math.sin(theta), radius * Math.cos(theta)];
}
