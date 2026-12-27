/**
 * Deterministic shared analytical geometry for Cooper Station's 360° inverted pastoral valley.
 * Used identically by procedural Canvas2D PBR textures, 3D curved valley mesh, reflective sky-river,
 * bridges, and all GPU-instanced farmhouses, barns, water towers, and cypress/pine clusters
 * to guarantee strict zero-clipping alignment.
 */

export const STATION_LENGTH = 25.4;
export const VALLEY_HALF_LEN = 12.15; // x in [-12.15, +12.15]

// Radial architecture (strict concentric separation — inward toward center is smaller R!)
export const R_WATER = 6.32;        // Curved reflective sky-river surface radius
export const R_VALLEY_BASE = 6.29;  // Base valley floor radius (just inward of water)
export const R_HULL_INNER = 6.76;   // Inner titanium pressure liner
export const R_HULL_OUTER = 7.12;   // Outer titanium composite armor shell

// 120° cutaway angular window in local station coordinates:
// theta = atan2(y, z), where theta = 0 is +Z (toward viewer), theta = +pi/2 is +Y (top ceiling).
// Cutaway opens [-50°, +70°] so bottom floor (270°), far curved wall (180°), AND upside-down
// ceiling (90°, extending forward to +70°) are all dramatically visible!
export const CUTAWAY_MIN_DEG = -50;
export const CUTAWAY_MAX_DEG = 70;
export const CUTAWAY_MIN_RAD = (CUTAWAY_MIN_DEG * Math.PI) / 180;
export const CUTAWAY_MAX_RAD = (CUTAWAY_MAX_DEG * Math.PI) / 180;

export function wrapAnglePi(a: number): number {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Strictly 2π-periodic sinuous centerline x(phi) of the winding sky-river.
 * Sweeps dramatically across the valley floor, up the curved far wall, and upside-down overhead.
 */
export function getRiverCenterX(phi: number): number {
  return (
    4.05 * Math.sin(phi) +
    2.25 * Math.sin(2.0 * phi + 0.65) +
    0.95 * Math.cos(3.0 * phi - 0.5)
  );
}

/**
 * Derivative dx/dphi of the river centerline, for exact river half-width perpendicular projection
 * and accurate arch bridge orientation.
 */
export function getRiverSlope(phi: number): number {
  return (
    4.05 * Math.cos(phi) +
    4.5 * Math.cos(2.0 * phi + 0.65) -
    2.85 * Math.sin(3.0 * phi - 0.5)
  );
}

/**
 * Variable scenic width of the sky-river (half-width in axial world units).
 */
export function getRiverHalfWidth(phi: number): number {
  return 0.88 + 0.18 * Math.sin(2.0 * phi + 1.4) + 0.09 * Math.cos(4.0 * phi - 0.2);
}

/**
 * Smooth periodic multi-frequency terrain noise on the cylindrical surface (x, phi).
 * Strictly periodic in phi over 2π!
 */
export function cylNoise(x: number, phi: number): number {
  const cp = Math.cos(phi);
  const sp = Math.sin(phi);
  const c2 = Math.cos(2.0 * phi + 0.4);
  const s2 = Math.sin(2.0 * phi - 0.7);
  const c3 = Math.cos(3.0 * phi + 1.1);
  const s3 = Math.sin(3.0 * phi + 0.2);
  const c5 = Math.cos(5.0 * phi - 0.9);

  let n = 0;
  n += 0.42 * Math.sin(x * 0.34 + 1.3 * cp) * Math.cos(0.9 * sp + x * 0.15);
  n += 0.28 * Math.sin(x * 0.68 - 1.5 * s2) * c2;
  n += 0.18 * Math.cos(x * 1.15 + 1.7 * c3) * s3;
  n += 0.10 * Math.sin(x * 1.9 + 2.1 * c5);
  return n;
}

export interface ValleySample {
  /** Radius from cylinder axis (smaller = higher elevation toward center, larger = deeper riverbed) */
  radius: number;
  /** Elevation above water surface (> 0 is land, < 0 is submerged riverbed) */
  elevation: number;
  /** Signed distance from river edge (<= 0 inside water, > 0 on land) */
  riverDist: number;
  /** Normalized 0..1 bank proximity */
  bankFactor: number;
  /** 0..1 hilliness / terraced ridge height */
  hillFactor: number;
}

/**
 * Evaluates exact inverted-gravity cylindrical radius R(x, phi) and terrain properties.
 */
export function sampleValley(x: number, phi: number): ValleySample {
  const rx = getRiverCenterX(phi);
  const slope = getRiverSlope(phi);
  // Approximate perpendicular distance to river centerline in cylindrical arc-length units
  // arc length per rad at R~6.3 is 6.3, so |dx_perp| = |x - rx| / sqrt(1 + (slope/6.3)^2)
  const perpScale = 1.0 / Math.sqrt(1.0 + (slope / 6.3) * (slope / 6.3));
  const distCenter = Math.abs(x - rx) * perpScale;
  const halfW = getRiverHalfWidth(phi);
  const riverDist = distCenter - halfW;

  // River channel depression (submerges smoothly below R_WATER = 6.32)
  const waterMask = 1.0 - smoothstep(-0.22, 0.26, riverDist);
  const riverDepth = 0.22 * waterMask;

  // Gentle pastoral rolling hills away from the river
  const awayFromRiver = smoothstep(0.12, 1.85, riverDist);
  const n = cylNoise(x, phi);
  const rawHills = Math.max(0, 0.22 + 0.34 * n);
  // Subtle agricultural terracing on mid-hills
  const terraced = rawHills + 0.025 * Math.sin(rawHills * 28.0);

  // End-cap foothills rising smoothly near the two circular pressure bulkheads (|x| > 8.6)
  const endRise = smoothstep(8.2, VALLEY_HALF_LEN, Math.abs(x)) * 0.42;

  const landElevation = (0.045 + terraced * awayFromRiver + endRise * smoothstep(-0.1, 0.9, riverDist));

  // Total elevation relative to water surface R_WATER = 6.32
  // Positive elevation => smaller radius (protruding inward toward the central axis)
  const elevation = landElevation * (1.0 - waterMask) - riverDepth;
  const radius = R_WATER - elevation;

  return {
    radius,
    elevation,
    riverDist,
    bankFactor: smoothstep(0.0, 0.95, riverDist),
    hillFactor: clamp((landElevation - 0.06) / 0.55, 0, 1),
  };
}

/**
 * Deterministic PRNG (Mulberry32) so procedural textures and instanced architecture
 * are 100% reproducible across every run and QA capture.
 */
export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Checks if a station-local polar angle theta (in radians, [-pi, pi]) is inside
 * the 120° open cutaway window.
 */
export function isAngleInCutaway(theta: number, marginRad = 0): boolean {
  const a = wrapAnglePi(theta);
  return a > CUTAWAY_MIN_RAD - marginRad && a < CUTAWAY_MAX_RAD + marginRad;
}
