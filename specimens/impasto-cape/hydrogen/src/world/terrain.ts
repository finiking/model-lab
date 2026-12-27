import { SteppingStone, TreeSpec } from '../types';
import { fbm2D, mulberry32 } from './noise';

export const LIGHTHOUSE_POS: [number, number] = [25.0, -12.5];
export const WINDMILL_POS: [number, number] = [-2.5, -10.5];
export const PLAYER_SPAWN: [number, number] = [-13.0, 10.5];

// 4 dramatic walkable stepping stones bridging the coastal surf inlet to the Lighthouse Promontory
export const STEPPING_STONES: SteppingStone[] = [
  { x: 9.2, z: -4.4, y: 5.45, radius: 1.85 },
  { x: 12.4, z: -6.2, y: 5.85, radius: 1.85 },
  { x: 15.6, z: -8.0, y: 6.25, radius: 1.85 },
  { x: 18.8, z: -9.8, y: 6.75, radius: 1.95 },
];

export const CYPRESS_TREES: TreeSpec[] = [
  { x: -18.5, z: 6.5, height: 9.8, radius: 1.6, leanX: 0.25, leanZ: -0.18, seed: 11 },
  { x: -11.5, z: -4.5, height: 10.4, radius: 1.7, leanX: 0.28, leanZ: -0.2, seed: 23 },
  { x: -7.2, z: -15.5, height: 9.2, radius: 1.5, leanX: 0.22, leanZ: -0.16, seed: 37 },
  { x: 3.5, z: -15.8, height: 8.6, radius: 1.45, leanX: 0.26, leanZ: -0.18, seed: 49 },
  { x: 1.8, z: 13.8, height: 8.8, radius: 1.45, leanX: 0.24, leanZ: -0.15, seed: 61 },
  { x: -6.0, z: 16.5, height: 9.6, radius: 1.6, leanX: 0.2, leanZ: -0.14, seed: 73 },
  { x: -19.2, z: 15.0, height: 8.4, radius: 1.4, leanX: 0.22, leanZ: -0.12, seed: 89 },
  { x: 9.8, z: 9.8, height: 7.8, radius: 1.3, leanX: 0.32, leanZ: -0.22, seed: 103 },
  { x: 22.0, z: -18.8, height: 7.4, radius: 1.25, leanX: 0.34, leanZ: -0.22, seed: 119 },
  { x: 29.8, z: -6.8, height: 7.1, radius: 1.2, leanX: 0.3, leanZ: -0.24, seed: 131 },
  { x: -16.8, z: -12.0, height: 9.5, radius: 1.55, leanX: 0.26, leanZ: -0.2, seed: 147 },
  { x: -0.5, z: 14.5, height: 8.2, radius: 1.35, leanX: 0.24, leanZ: -0.16, seed: 163 },
];

function gaussian(dx: number, dz: number, sx: number, sz: number): number {
  return Math.exp(-(dx * dx) / (2 * sx * sx) - (dz * dz) / (2 * sz * sz));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Signed distance from (x, z) to the curved ochre footpath leading from the wheat meadow
 * past the windmill knoll toward the cliff stepping-stones.
 */
export function distanceToPath(x: number, z: number): number {
  const pts: [number, number][] = [
    [-16.0, 13.5],
    [-10.5, 8.5],
    [-5.0, 2.5],
    [1.0, -2.2],
    [5.5, -3.5],
    [8.2, -4.2],
  ];
  let minD = 999;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const vx = bx - ax;
    const vz = bz - az;
    const lenSq = vx * vx + vz * vz;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / lenSq));
    const px = ax + vx * t;
    const pz = az + vz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < minD) minD = d;
  }
  return minD;
}

/**
 * Raw landmass elevation without stepping stones (used for terrain mesh & cliffs).
 */
export function sampleIslandHeight(x: number, z: number): number {
  // Broad main coastal highland (wheat plateau + windmill ridge)
  const mainLobe =
    11.6 * gaussian(x + 6.5, z - 2.0, 17.5, 16.5) +
    3.4 * gaussian(x + 2.5, z + 10.5, 7.8, 7.2) + // Windmill knoll elevation
    2.4 * gaussian(x + 9.0, z - 6.5, 10.0, 9.5); // Wheat meadow swell

  // Outer Lighthouse Promontory at (25, -12.5)
  const capeLobe =
    10.8 * gaussian(x - 25.0, z + 12.5, 8.4, 7.8) +
    2.8 * gaussian(x - 25.0, z + 12.5, 4.4, 4.4);

  // Scenic south rocky ridge loop connecting headland flanks
  const ridgeSpur = 4.4 * gaussian(x - 9.5, z - 6.0, 5.5, 5.2);

  // Dramatic sea inlet chasm between main headland and lighthouse promontory around (14, -7)
  const inletCut = 9.8 * gaussian(x - 14.0, z + 7.1, 4.3, 5.1);

  const detail = (fbm2D(x * 0.085 + 13.2, z * 0.085 - 7.4, 4) - 0.5) * 2.8;
  const micro = (fbm2D(x * 0.24 - 4.1, z * 0.24 + 9.7, 3) - 0.5) * 0.68;

  let h = mainLobe + capeLobe + ridgeSpur - inletCut + detail + micro - 2.5;

  // Flatten lighthouse promontory cap cleanly
  const dLight = Math.hypot(x - LIGHTHOUSE_POS[0], z - LIGHTHOUSE_POS[1]);
  const lightFlatten = 1.0 - smoothstep(3.8, 7.6, dLight);
  h = h * (1 - lightFlatten) + 8.1 * lightFlatten;

  // Flatten windmill knoll summit cleanly
  const dWind = Math.hypot(x - WINDMILL_POS[0], z - WINDMILL_POS[1]);
  const windFlatten = 1.0 - smoothstep(3.4, 6.4, dWind);
  h = h * (1 - windFlatten) + 10.4 * windFlatten;

  // Gentle leveling along walking approach near chasm
  const pathDist = distanceToPath(x, z);
  if (pathDist < 2.2) {
    const t = 1 - smoothstep(0.6, 2.2, pathDist);
    const smoothed = h * 0.86 + 5.7 * 0.14;
    h = h * (1 - t * 0.35) + smoothed * (t * 0.35);
  }

  return Math.max(-3.8, h);
}

/**
 * Walkable height including the 4 sculpted cliff stepping stones.
 */
export function sampleWalkableHeight(x: number, z: number): {
  y: number;
  onStone: boolean;
} {
  const groundY = sampleIslandHeight(x, z);
  let bestY = groundY;
  let onStone = false;

  for (const s of STEPPING_STONES) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d <= s.radius) {
      const edgeDrop = smoothstep(s.radius * 0.72, s.radius, d) * 0.12;
      const stoneTop = s.y - edgeDrop;
      if (stoneTop > bestY) {
        bestY = stoneTop;
        onStone = true;
      }
    }
  }

  return { y: bestY, onStone };
}

export function sampleTerrainNormal(
  x: number,
  z: number,
  out: [number, number, number]
): [number, number, number] {
  const eps = 0.35;
  const hL = sampleIslandHeight(x - eps, z);
  const hR = sampleIslandHeight(x + eps, z);
  const hD = sampleIslandHeight(x, z - eps);
  const hU = sampleIslandHeight(x, z + eps);
  const nx = hL - hR;
  const ny = 2 * eps;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1;
  out[0] = nx / len;
  out[1] = ny / len;
  out[2] = nz / len;
  return out;
}

export function getWheatDensity(x: number, z: number): number {
  const y = sampleIslandHeight(x, z);
  if (y < 2.9) return 0;
  const norm: [number, number, number] = [0, 1, 0];
  sampleTerrainNormal(x, z, norm);
  if (norm[1] < 0.8) return 0;

  // Exclude lighthouse and windmill masonry footprints
  const dLight = Math.hypot(x - LIGHTHOUSE_POS[0], z - LIGHTHOUSE_POS[1]);
  const dWind = Math.hypot(x - WINDMILL_POS[0], z - WINDMILL_POS[1]);
  if (dLight < 4.5 || dWind < 4.2) return 0;

  // Keep only the narrow footpath center slightly thinned so wheat sweeps around runner!
  const pathDist = distanceToPath(x, z);
  const pathThin = 0.25 + 0.75 * smoothstep(0.35, 1.45, pathDist);

  // Dense lush golden wheat blanket across the main rolling plateau + cape overlook
  const meadowMask =
    1.15 * gaussian(x + 6.5, z - 3.5, 13.5, 12.5) +
    0.55 * gaussian(x - 23.0, z + 11.0, 4.8, 4.4);

  const patch = fbm2D(x * 0.15 + 21.3, z * 0.15 - 5.1, 3);
  return Math.max(0, Math.min(1, meadowMask * pathThin * (0.48 + patch * 0.85)));
}

export function resolveSolidCollisions(x: number, z: number, playerRadius = 0.45): [number, number] {
  let px = x;
  let pz = z;

  const pushCircle = (cx: number, cz: number, r: number) => {
    const dx = px - cx;
    const dz = pz - cz;
    const d = Math.hypot(dx, dz);
    const minD = r + playerRadius;
    if (d < minD && d > 1e-4) {
      const k = minD / d;
      px = cx + dx * k;
      pz = cz + dz * k;
    }
  };

  pushCircle(LIGHTHOUSE_POS[0], LIGHTHOUSE_POS[1], 3.35);
  pushCircle(WINDMILL_POS[0], WINDMILL_POS[1], 3.15);
  for (const t of CYPRESS_TREES) {
    pushCircle(t.x, t.z, 0.52);
  }

  const r = Math.hypot(px, pz);
  if (r > 48) {
    const k = 48 / r;
    px *= k;
    pz *= k;
  }

  return [px, pz];
}

export function getNearestSafeLand(x: number, z: number): [number, number] {
  const rng = mulberry32(Math.floor((x + 100) * 17 + (z + 100) * 31));
  let bestX = PLAYER_SPAWN[0];
  let bestZ = PLAYER_SPAWN[1];
  let bestDist = Infinity;

  for (let i = 0; i < 40; i++) {
    const ang = (i / 40) * Math.PI * 2 + rng() * 0.1;
    for (let rad = 2; rad <= 18; rad += 2.5) {
      const tx = x + Math.cos(ang) * rad;
      const tz = z + Math.sin(ang) * rad;
      const { y } = sampleWalkableHeight(tx, tz);
      if (y > 4.2) {
        const d = Math.hypot(tx - x, tz - z);
        if (d < bestDist) {
          bestDist = d;
          bestX = tx;
          bestZ = tz;
        }
      }
    }
  }
  return [bestX, bestZ];
}
