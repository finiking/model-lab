import * as THREE from 'three';

export interface SteppingStone {
  x: number;
  z: number;
  topY: number;
  radius: number;
  tiltX: number;
  tiltZ: number;
  seed: number;
}

export interface CypressSpec {
  x: number;
  z: number;
  height: number;
  radius: number;
  leanX: number;
  leanZ: number;
  seed: number;
}

export const WORLD_LANDMARKS = {
  spawn: new THREE.Vector3(-1.6, 7.0, 0.8),
  windmill: { x: -16.8, z: 17.5, baseRadius: 2.95, height: 10.2, yaw: 0.72 },
  lighthouse: { x: 24.8, z: 27.6, baseRadius: 2.55, height: 13.8, lanternY: 22.0 },
  lighthouseIsland: { x: 23.6, z: 26.6, radius: 7.4, topY: 7.9 },
  cliffLaunch: { x: 5.5, z: 11.4 },
};

export const STEPPING_STONES: SteppingStone[] = [
  { x: 8.2, z: 13.7, topY: 5.15, radius: 2.3, tiltX: 0.05, tiltZ: -0.04, seed: 11 },
  { x: 11.0, z: 16.0, topY: 4.65, radius: 2.15, tiltX: -0.04, tiltZ: 0.05, seed: 23 },
  { x: 13.8, z: 18.4, topY: 5.05, radius: 2.25, tiltX: 0.04, tiltZ: 0.03, seed: 37 },
  { x: 16.6, z: 20.8, topY: 5.85, radius: 2.3, tiltX: -0.03, tiltZ: -0.04, seed: 53 },
  { x: 19.4, z: 23.2, topY: 6.85, radius: 2.5, tiltX: 0.03, tiltZ: 0.02, seed: 71 },
];

export const CYPRESS_TREES: CypressSpec[] = [
  { x: -19.5, z: 4.5, height: 11.0, radius: 1.5, leanX: 0.12, leanZ: 0.08, seed: 101 },
  { x: -22.2, z: 11.4, height: 9.8, radius: 1.35, leanX: 0.10, leanZ: 0.10, seed: 102 },
  { x: -23.0, z: 19.5, height: 11.8, radius: 1.6, leanX: 0.08, leanZ: -0.05, seed: 103 },
  { x: -10.8, z: 22.8, height: 8.8, radius: 1.25, leanX: 0.10, leanZ: 0.05, seed: 104 },
  { x: 11.8, z: -1.8, height: 11.2, radius: 1.5, leanX: -0.09, leanZ: 0.08, seed: 105 },
  { x: 15.2, z: 3.4, height: 9.4, radius: 1.3, leanX: -0.08, leanZ: 0.10, seed: 106 },
  { x: -11.4, z: -12.8, height: 10.6, radius: 1.45, leanX: 0.09, leanZ: -0.08, seed: 107 },
  { x: 2.6, z: -15.4, height: 10.0, radius: 1.4, leanX: -0.06, leanZ: -0.07, seed: 108 },
  { x: -24.5, z: -6.5, height: 12.2, radius: 1.65, leanX: 0.11, leanZ: 0.04, seed: 109 },
];

export const SEA_STACKS = [
  { x: 39.5, z: 11.0, radius: 5.4, height: 8.6 },
  { x: -29.0, z: 33.0, radius: 6.8, height: 9.4 },
  { x: 42.0, z: 42.0, radius: 6.2, height: 7.5 },
  { x: -6.0, z: 43.0, radius: 4.8, height: 5.8 },
];

// Deterministic fast PRNG (Mulberry32)
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function valueNoise2D(x: number, z: number): number {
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

export function fbm2D(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * (valueNoise2D(x * freq, z * freq) * 2 - 1);
    freq *= 2.04;
    amp *= 0.5;
  }
  return sum;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function distToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq)) : 0;
  const dx = px - (ax + vx * t);
  const dz = pz - (az + vz * t);
  return Math.hypot(dx, dz);
}

/**
 * Distance to the winding coastal dirt/cobble footpath (for wheat clearing & color tinting).
 */
export function distanceToFootpath(x: number, z: number): number {
  const segs: [number, number, number, number][] = [
    [-9.0, -10.5, -3.2, -2.6],
    [-3.2, -2.6, 1.5, 4.8],
    [1.5, 4.8, 5.5, 11.4],
    [-3.2, -2.6, -8.5, 5.2],
    [-8.5, 5.2, -11.5, 11.2],
  ];
  let best = 999;
  for (const [ax, az, bx, bz] of segs) {
    const d = distToSegment(x, z, ax, az, bx, bz);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Core terrain elevation for the coastal cliff headland, lighthouse sea stack,
 * distant sea stacks, and seabed (excludes discrete stepping stone tops).
 */
export function sampleTerrainHeight(x: number, z: number): number {
  const nMacro = fbm2D(x * 0.032, z * 0.032, 3);
  const nDetail = fbm2D(x * 0.11 + 11.3, z * 0.11 - 7.1, 3);

  // Main coastal headland silhouette with dramatic cove carved at +x, +z
  const dxMain = (x + 8.0) / 31.0;
  const dzMain = (z + 4.0) / 29.0;
  const radialMain = Math.hypot(dxMain, dzMain) + nMacro * 0.14;

  // Cove indentation carving a dramatic turquoise bay visible right from the overlook
  const coveDist = Math.hypot((x - 10.5) / 14.5, (z - 19.5) / 13.5);
  const coveCarve = 1.0 - smoothstep(0.50, 1.06, coveDist);

  // Extended cliff promontory nose toward the first stepping stone at (5.5, 11.4)
  const noseDist = Math.hypot((x - 4.5) / 6.2, (z - 10.6) / 5.4);
  const noseMask = 1.0 - smoothstep(0.65, 1.18, noseDist);

  // Main headland land mask
  const baseLand = 1.0 - smoothstep(0.76, 1.04, radialMain);
  const mainMask = Math.max(baseLand * (1.0 - coveCarve * 0.92), noseMask * 0.92);

  // Rolling coastal plateau + windmill knoll
  const windmillDist = Math.hypot(x - WORLD_LANDMARKS.windmill.x, z - WORLD_LANDMARKS.windmill.z);
  const windmillKnoll = (1.0 - smoothstep(2.2, 13.5, windmillDist)) * 3.1;

  // Back hills for dramatic silhouette behind spawn
  const backRidge = smoothstep(-4, -26, z) * 4.2 + smoothstep(-10, -32, x) * 2.4;

  // Natural terraced cliff height
  let mainHeight =
    -2.6 +
    mainMask * (8.7 + windmillKnoll + backRidge + nMacro * 1.65 + nDetail * 0.42);

  // Gently flatten the immediate windmill terrace so the tower sits flush
  const wmFlat = 1.0 - smoothstep(2.8, 5.4, windmillDist);
  mainHeight = mainHeight * (1 - wmFlat) + 9.85 * wmFlat;

  // Gently flatten cliff launch overlook around (5.5, 11.4)
  const launchDist = Math.hypot(x - WORLD_LANDMARKS.cliffLaunch.x, z - WORLD_LANDMARKS.cliffLaunch.z);
  const launchFlat = 1.0 - smoothstep(1.8, 4.2, launchDist);
  mainHeight = mainHeight * (1 - launchFlat) + 6.05 * launchFlat;

  // Lighthouse Sea Stack Island at (24.0, 26.8)
  const lh = WORLD_LANDMARKS.lighthouseIsland;
  const lhDist = Math.hypot(x - lh.x, z - lh.z) + nDetail * 0.85;
  const lhMask = 1.0 - smoothstep(lh.radius * 0.72, lh.radius * 1.18, lhDist);
  const lhHeight = -2.6 + lhMask * (lh.topY + 2.6 + nDetail * 0.25);
  const lhFlat = 1.0 - smoothstep(3.8, 6.2, Math.hypot(x - lh.x, z - lh.z));
  const lhFinal = lhHeight * (1 - lhFlat) + lh.topY * lhFlat;

  let h = Math.max(mainHeight, lhFinal);

  // Sculpted background sea stacks around the bay
  for (const s of SEA_STACKS) {
    const sd = Math.hypot(x - s.x, z - s.z) + nDetail * 0.9;
    const sm = 1.0 - smoothstep(s.radius * 0.42, s.radius * 1.15, sd);
    const sh = -2.6 + sm * (s.height + 2.6 + nDetail * 0.5);
    if (sh > h) h = sh;
  }

  return h;
}

export function sampleTerrainNormal(x: number, z: number, out = new THREE.Vector3()): THREE.Vector3 {
  const e = 0.45;
  const hL = sampleTerrainHeight(x - e, z);
  const hR = sampleTerrainHeight(x + e, z);
  const hD = sampleTerrainHeight(x, z - e);
  const hU = sampleTerrainHeight(x, z + e);
  return out.set(hL - hR, 2 * e, hD - hU).normalize();
}

/**
 * Full walkable collision height including stepping stone tops.
 */
export function sampleWalkableHeight(x: number, z: number): {
  height: number;
  onStone: boolean;
  inWater: boolean;
} {
  let h = sampleTerrainHeight(x, z);
  let onStone = false;

  for (const stone of STEPPING_STONES) {
    const dx = x - stone.x;
    const dz = z - stone.z;
    const r = Math.hypot(dx, dz);
    if (r < stone.radius * 1.04) {
      const bevel = 1.0 - smoothstep(stone.radius * 0.82, stone.radius * 1.04, r);
      const stoneY = stone.topY + dx * stone.tiltX + dz * stone.tiltZ - (1 - bevel) * 1.4;
      if (stoneY > h) {
        h = stoneY;
        onStone = r < stone.radius * 0.96;
      }
    }
  }

  return {
    height: h,
    onStone,
    inWater: h < 0.35,
  };
}

/**
 * Evaluates whether a world (x, z) point belongs to the swaying golden wheat field.
 */
export function sampleWheatDensity(x: number, z: number): number {
  const h = sampleTerrainHeight(x, z);
  if (h < 4.5) return 0;

  // Check slope isn't cliff face
  const n = sampleTerrainNormal(x, z);
  if (n.y < 0.86) return 0;

  // Keep inside headland wheat plateau
  const inBounds =
    (1.0 - smoothstep(14.5, 23.0, Math.hypot(x + 6.0, z - 1.0))) *
    smoothstep(4.5, 5.8, h);
  if (inBounds <= 0.02) return 0;

  // Clear around winding footpath
  const dPath = distanceToFootpath(x, z);
  const pathClear = smoothstep(1.35, 2.5, dPath);

  // Clear around windmill base
  const dWm = Math.hypot(x - WORLD_LANDMARKS.windmill.x, z - WORLD_LANDMARKS.windmill.z);
  const wmClear = smoothstep(3.6, 5.2, dWm);

  // Clear immediately around cypress trunks
  let cypressClear = 1.0;
  for (const c of CYPRESS_TREES) {
    const dc = Math.hypot(x - c.x, z - c.z);
    if (dc < 2.2) {
      cypressClear = Math.min(cypressClear, smoothstep(1.1, 2.2, dc));
    }
  }

  // Organic patchiness
  const patch = smoothstep(-0.35, 0.25, fbm2D(x * 0.14 + 4.1, z * 0.14 - 3.7, 2));
  return inBounds * pathClear * wmClear * cypressClear * (0.45 + 0.55 * patch);
}

/**
 * Returns a human-readable coastal zone label for the HUD compass plaque.
 */
export function getZoneLabel(x: number, z: number): string {
  const dLh = Math.hypot(x - WORLD_LANDMARKS.lighthouseIsland.x, z - WORLD_LANDMARKS.lighthouseIsland.z);
  if (dLh < 9.0) return 'Lighthouse Promontory';

  for (const s of STEPPING_STONES) {
    if (Math.hypot(x - s.x, z - s.z) < 3.1) return 'Cliff Stepping Stones';
  }

  const dWm = Math.hypot(x - WORLD_LANDMARKS.windmill.x, z - WORLD_LANDMARKS.windmill.z);
  if (dWm < 9.5) return 'Stone Windmill Knoll';

  if (sampleWheatDensity(x, z) > 0.35) return 'Golden Wheat Meadow';
  if (Math.hypot(x - 8, z - 2) < 9 || Math.hypot(x + 17, z - 6) < 8) return 'Gnarled Cypress Ridge';
  return 'Impasto Cape Overlook';
}
