import * as THREE from 'three';
import { curl2D, fbm2D, mulberry32 } from './noise';
import {
  CYPRESS_TREES,
  LIGHTHOUSE_POS,
  STEPPING_STONES,
  WINDMILL_POS,
  distanceToPath,
  getWheatDensity,
  sampleIslandHeight,
  sampleTerrainNormal,
} from './terrain';

export interface StrokeBatchData {
  count: number;
  matrices: Float32Array;
  colorMix: Float32Array;
  strokeParam: Float32Array;
}

export interface WorldStrokeBatches {
  terrain: StrokeBatchData;
  wheat: StrokeBatchData;
  cypress: StrokeBatchData;
  structures: StrokeBatchData;
  windmillSails: StrokeBatchData;
  ocean: StrokeBatchData;
  sky: StrokeBatchData;
  totalCount: number;
}

function allocBatch(count: number): StrokeBatchData {
  return {
    count,
    matrices: new Float32Array(count * 16),
    colorMix: new Float32Array(count * 4),
    strokeParam: new Float32Array(count * 4),
  };
}

/**
 * Writes an affine column-major 4x4 matrix directly into `out` at index `idx`.
 * Basis vectors: right (X = width), up/normal (Y = thickness), forward (Z = stroke length).
 */
function writeBasisMatrix(
  out: Float32Array,
  idx: number,
  px: number,
  py: number,
  pz: number,
  nx: number,
  ny: number,
  nz: number,
  fx: number,
  fy: number,
  fz: number,
  scaleW: number,
  scaleN: number,
  scaleL: number
): void {
  // Gram-Schmidt orthonormalize forward (Z) against normal (Y)
  const nLen = Math.hypot(nx, ny, nz) || 1;
  const yx = nx / nLen;
  const yy = ny / nLen;
  const yz = nz / nLen;

  const dot = fx * yx + fy * yy + fz * yz;
  let zx = fx - yx * dot;
  let zy = fy - yy * dot;
  let zz = fz - yz * dot;
  let zLen = Math.hypot(zx, zy, zz);
  if (zLen < 1e-4) {
    // Fallback tangent if forward parallel to normal
    const ax = Math.abs(yx) < 0.9 ? 1 : 0;
    const ay = Math.abs(yx) < 0.9 ? 0 : 1;
    zx = yy * 0 - yz * ay;
    zy = yz * ax - yx * 0;
    zz = yx * ay - yy * ax;
    zLen = Math.hypot(zx, zy, zz) || 1;
  }
  zx /= zLen;
  zy /= zLen;
  zz /= zLen;

  // X = Y x Z
  const xx = yy * zz - yz * zy;
  const xy = yz * zx - yx * zz;
  const xz = yx * zy - yy * zx;

  const base = idx * 16;
  out[base + 0] = xx * scaleW;
  out[base + 1] = xy * scaleW;
  out[base + 2] = xz * scaleW;
  out[base + 3] = 0;

  out[base + 4] = yx * scaleN;
  out[base + 5] = yy * scaleN;
  out[base + 6] = yz * scaleN;
  out[base + 7] = 0;

  out[base + 8] = zx * scaleL;
  out[base + 9] = zy * scaleL;
  out[base + 10] = zz * scaleL;
  out[base + 11] = 0;

  out[base + 12] = px;
  out[base + 13] = py;
  out[base + 14] = pz;
  out[base + 15] = 1;
}

function writeAttrs(
  batch: StrokeBatchData,
  idx: number,
  jr: number,
  jg: number,
  jb: number,
  ja: number,
  seed: number,
  sway: number,
  palMix: number,
  layerId: number
): void {
  const b4 = idx * 4;
  batch.colorMix[b4 + 0] = jr;
  batch.colorMix[b4 + 1] = jg;
  batch.colorMix[b4 + 2] = jb;
  batch.colorMix[b4 + 3] = ja;

  batch.strokeParam[b4 + 0] = seed;
  batch.strokeParam[b4 + 1] = sway;
  batch.strokeParam[b4 + 2] = palMix;
  batch.strokeParam[b4 + 3] = layerId;
}

function buildTerrainStrokes(count: number): StrokeBatchData {
  const batch = allocBatch(count);
  const rng = mulberry32(104729);
  const norm: [number, number, number] = [0, 1, 0];

  // Reserve first 640 strokes for the 4 sculpted cliff stepping stones
  const stoneStrokeCount = 640;
  let i = 0;
  for (; i < stoneStrokeCount; i++) {
    const s = STEPPING_STONES[i % STEPPING_STONES.length];
    const ang = rng() * Math.PI * 2;
    const isSide = rng() < 0.42;
    if (isSide) {
      const r = s.radius * (0.94 + rng() * 0.14);
      const drop = rng() * 1.45;
      const px = s.x + Math.cos(ang) * r;
      const pz = s.z + Math.sin(ang) * r;
      const py = s.y - drop;
      writeBasisMatrix(
        batch.matrices,
        i,
        px,
        py,
        pz,
        Math.cos(ang),
        0.15,
        Math.sin(ang),
        -Math.sin(ang),
        -0.5,
        Math.cos(ang),
        0.38 + rng() * 0.22,
        1.0,
        0.95 + rng() * 0.45
      );
      writeAttrs(batch, i, (rng() - 0.5) * 0.35, (rng() - 0.5) * 0.3, (rng() - 0.5) * 0.35, 0, rng(), 0, rng() * 0.7, 1);
    } else {
      const r = Math.sqrt(rng()) * s.radius * 0.92;
      const px = s.x + Math.cos(ang) * r;
      const pz = s.z + Math.sin(ang) * r;
      const py = s.y + 0.03 + rng() * 0.04;
      const [cx, cz] = curl2D(px * 0.35, pz * 0.35);
      writeBasisMatrix(
        batch.matrices,
        i,
        px,
        py,
        pz,
        (rng() - 0.5) * 0.14,
        1.0,
        (rng() - 0.5) * 0.14,
        cx,
        0.0,
        cz,
        0.42 + rng() * 0.25,
        1.0,
        0.85 + rng() * 0.45
      );
      writeAttrs(batch, i, (rng() - 0.5) * 0.3, (rng() - 0.5) * 0.28, (rng() - 0.5) * 0.32, 0.65, rng(), 0, 0.35 + rng() * 0.5, 0);
    }
  }

  let attempts = 0;
  while (i < count && attempts < count * 12) {
    attempts++;
    const x = -34 + rng() * 74;
    const z = -30 + rng() * 60;
    const y = sampleIslandHeight(x, z);
    if (y < 0.12) continue;

    sampleTerrainNormal(x, z, norm);
    const slope = 1 - norm[1];
    const isCliff = slope > 0.22 || y < 2.2;

    if (isCliff) {
      // Diagonal chisel rock strokes hugging cliff wall
      const tiltX = (rng() - 0.5) * 0.22;
      const tiltZ = (rng() - 0.5) * 0.22;
      const dirSign = rng() < 0.5 ? 1 : -1;
      const fx = -norm[2] * dirSign + (rng() - 0.5) * 0.45;
      const fy = -0.35 - rng() * 0.45;
      const fz = norm[0] * dirSign + (rng() - 0.5) * 0.45;
      writeBasisMatrix(
        batch.matrices,
        i,
        x + norm[0] * 0.08,
        y + norm[1] * 0.08,
        z + norm[2] * 0.08,
        norm[0] + tiltX,
        norm[1],
        norm[2] + tiltZ,
        fx,
        fy,
        fz,
        0.55 + rng() * 0.55,
        1.0,
        1.25 + rng() * 1.15
      );
      const strata = fbm2D(x * 0.22, y * 0.35, 2);
      writeAttrs(
        batch,
        i,
        (rng() - 0.5) * 0.42,
        (rng() - 0.5) * 0.32,
        (rng() - 0.5) * 0.45,
        0,
        rng(),
        0,
        Math.min(1, Math.max(0, strata * 1.2 + (rng() - 0.5) * 0.3)),
        1
      );
    } else {
      // Meadow & footpath ground brush dabs
      const pathD = distanceToPath(x, z);
      const isPath = pathD < 1.35 ? Math.max(0, 1 - pathD / 1.35) : 0;
      const [cx, cz] = curl2D(x * 0.12, z * 0.12);
      const tilt = (rng() - 0.5) * 0.16;
      writeBasisMatrix(
        batch.matrices,
        i,
        x,
        y + 0.05 + rng() * 0.07,
        z,
        norm[0] + tilt,
        norm[1],
        norm[2] - tilt,
        cx,
        0.04,
        cz,
        0.48 + rng() * 0.44,
        1.0,
        1.05 + rng() * 0.95
      );
      const meadowPatch = fbm2D(x * 0.16 + 4.3, z * 0.16 - 2.1, 3);
      writeAttrs(
        batch,
        i,
        (rng() - 0.5) * 0.38,
        (rng() - 0.5) * 0.35,
        (rng() - 0.5) * 0.40,
        isPath,
        rng(),
        0,
        Math.min(1, Math.max(0, meadowPatch * 1.1 + (rng() - 0.5) * 0.25)),
        0
      );
    }
    i++;
  }

  return batch;
}

function buildWheatAndWildflowerStrokes(count: number): StrokeBatchData {
  const batch = allocBatch(count);
  const rng = mulberry32(224737);
  const norm: [number, number, number] = [0, 1, 0];

  let i = 0;
  let attempts = 0;
  while (i < count && attempts < count * 18) {
    attempts++;
    const x = -28 + rng() * 62;
    const z = -22 + rng() * 44;
    const density = getWheatDensity(x, z);
    if (density <= 0.02 || rng() > density) continue;

    const y = sampleIslandHeight(x, z);
    sampleTerrainNormal(x, z, norm);

    // ~15% wildflowers clustered softly in painter's drifts
    const flowerCluster = fbm2D(x * 0.28 - 9.2, z * 0.28 + 14.5, 2);
    const isFlower = flowerCluster > 0.56 && rng() < 0.36;

    const yaw = rng() * Math.PI * 2;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);

    const tiltX = (rng() - 0.5) * 0.18 + norm[0] * 0.25;
    const tiltZ = (rng() - 0.5) * 0.18 + norm[2] * 0.25;
    const stalkH = isFlower ? 0.36 + rng() * 0.34 : 0.56 + rng() * 0.48;
    const stalkW = isFlower ? 0.22 + rng() * 0.16 : 0.16 + rng() * 0.12;

    writeBasisMatrix(
      batch.matrices,
      i,
      x,
      y - 0.03,
      z,
      tiltX,
      1.0,
      tiltZ,
      fx,
      0.0,
      fz,
      stalkW,
      stalkH,
      stalkW * 1.15
    );

    const palMix = isFlower
      ? flowerCluster > 0.68
        ? rng() * 0.25
        : 0.75 + rng() * 0.25
      : rng();

    writeAttrs(
      batch,
      i,
      (rng() - 0.5) * 0.38,
      (rng() - 0.5) * 0.34,
      (rng() - 0.5) * 0.44,
      0,
      rng(),
      0.65 + rng() * 0.6,
      palMix,
      isFlower ? 3 : 2
    );
    i++;
  }

  return batch;
}

function buildCypressStrokes(count: number): StrokeBatchData {
  const batch = allocBatch(count);
  const rng = mulberry32(319993);

  const perTree = Math.floor(count / CYPRESS_TREES.length);
  let i = 0;

  for (let tIdx = 0; tIdx < CYPRESS_TREES.length; tIdx++) {
    const tree = CYPRESS_TREES[tIdx];
    const baseY = sampleIslandHeight(tree.x, tree.z);
    const num = tIdx === CYPRESS_TREES.length - 1 ? count - i : perTree;

    for (let k = 0; k < num; k++) {
      const hFrac = 0.12 + 0.88 * Math.pow(rng(), 0.78);
      // Flame profile radius: swells at 0.32, tapers sharply to swirling point at 1.0
      const flameEnv = Math.sin(Math.pow(hFrac, 0.72) * Math.PI) * (1.0 - 0.48 * hFrac);
      const r = tree.radius * (0.35 + 0.85 * flameEnv) * (0.55 + 0.55 * rng());

      // Van Gogh spiral swirl angle rising up the tree
      const spiralAng = hFrac * 9.5 + rng() * Math.PI * 2 + tree.seed;
      const swayX = Math.sin(hFrac * 4.5 + tree.seed) * 0.22 + tree.leanX * hFrac * 1.8;
      const swayZ = Math.cos(hFrac * 4.2 + tree.seed) * 0.22 + tree.leanZ * hFrac * 1.8;

      const px = tree.x + swayX + Math.cos(spiralAng) * r;
      const py = baseY + hFrac * tree.height;
      const pz = tree.z + swayZ + Math.sin(spiralAng) * r;

      // Outward normal + upward swirl tangent
      const nx = Math.cos(spiralAng) * 0.88 + (rng() - 0.5) * 0.3;
      const ny = 0.35 + hFrac * 0.4 + (rng() - 0.5) * 0.25;
      const nz = Math.sin(spiralAng) * 0.88 + (rng() - 0.5) * 0.3;

      const fx = -Math.sin(spiralAng) * 0.65 + swayX * 0.15;
      const fy = 0.95;
      const fz = Math.cos(spiralAng) * 0.65 + swayZ * 0.15;

      const w = 0.38 + rng() * 0.32;
      const l = 0.85 + rng() * 0.65;

      writeBasisMatrix(batch.matrices, i, px, py, pz, nx, ny, nz, fx, fy, fz, w, 1.0, l);
      writeAttrs(
        batch,
        i,
        (rng() - 0.5) * 0.32,
        (rng() - 0.5) * 0.35,
        (rng() - 0.5) * 0.42,
        0,
        rng(),
        hFrac,
        Math.min(1, Math.max(0, hFrac * 0.65 + rng() * 0.45)),
        4
      );
      i++;
    }
  }

  return batch;
}

function buildStructureStrokes(count: number): StrokeBatchData {
  const batch = allocBatch(count);
  const rng = mulberry32(412341);

  const lhCount = Math.floor(count * 0.62); // ~3,844 strokes for Lighthouse
  const lhBaseY = sampleIslandHeight(LIGHTHOUSE_POS[0], LIGHTHOUSE_POS[1]);
  let i = 0;

  for (; i < lhCount; i++) {
    const part = rng();
    if (part < 0.18) {
      // Stone masonry plinth (y: lhBaseY .. lhBaseY + 2.6, r ~ 3.2)
      const ang = rng() * Math.PI * 2;
      const y = lhBaseY + rng() * 2.6;
      const r = 3.18 + (rng() - 0.5) * 0.14;
      const px = LIGHTHOUSE_POS[0] + Math.cos(ang) * r;
      const pz = LIGHTHOUSE_POS[1] + Math.sin(ang) * r;
      writeBasisMatrix(
        batch.matrices,
        i,
        px,
        y,
        pz,
        Math.cos(ang),
        0.08,
        Math.sin(ang),
        -Math.sin(ang),
        (rng() - 0.5) * 0.2,
        Math.cos(ang),
        0.48 + rng() * 0.28,
        1.0,
        0.95 + rng() * 0.5
      );
      writeAttrs(batch, i, (rng() - 0.5) * 0.32, (rng() - 0.5) * 0.28, (rng() - 0.5) * 0.32, 0, rng(), 0, rng(), 1);
    } else if (part < 0.88) {
      // Red-and-cream tapered tower shaft (y: +2.5 .. +14.6 above base)
      const hFrac = rng();
      const y = lhBaseY + 2.5 + hFrac * 12.1;
      const r = 2.68 - hFrac * 0.82 + (rng() - 0.5) * 0.08;
      const ang = rng() * Math.PI * 2;
      const px = LIGHTHOUSE_POS[0] + Math.cos(ang) * r;
      const pz = LIGHTHOUSE_POS[1] + Math.sin(ang) * r;

      // Exact band parity matching triplanar shader: step(0.5, fract((y - 8.2) * 0.24))
      const bandPhase = (((y - 8.2) * 0.24) % 1 + 1) % 1;
      const isRed = bandPhase >= 0.5;

      writeBasisMatrix(
        batch.matrices,
        i,
        px,
        y,
        pz,
        Math.cos(ang),
        0.08,
        Math.sin(ang),
        -Math.sin(ang),
        (rng() - 0.5) * 0.16,
        Math.cos(ang),
        0.42 + rng() * 0.22,
        1.0,
        0.92 + rng() * 0.45
      );
      writeAttrs(
        batch,
        i,
        (rng() - 0.5) * 0.26,
        (rng() - 0.5) * 0.24,
        (rng() - 0.5) * 0.26,
        0,
        rng(),
        0,
        isRed ? 0.06 + rng() * 0.12 : 0.84 + rng() * 0.14,
        5
      );
    } else {
      // Red-copper dome roof above lantern room (y: +17.6 .. +19.5)
      const t = rng();
      const ang = rng() * Math.PI * 2;
      const r = (1 - t) * 2.05;
      const y = lhBaseY + 17.5 + t * 2.1;
      const px = LIGHTHOUSE_POS[0] + Math.cos(ang) * r;
      const pz = LIGHTHOUSE_POS[1] + Math.sin(ang) * r;
      writeBasisMatrix(
        batch.matrices,
        i,
        px,
        y,
        pz,
        Math.cos(ang) * 0.7,
        0.72,
        Math.sin(ang) * 0.7,
        Math.cos(ang) * 0.5,
        0.85,
        Math.sin(ang) * 0.5,
        0.36 + rng() * 0.22,
        1.0,
        0.75 + rng() * 0.35
      );
      writeAttrs(batch, i, (rng() - 0.5) * 0.28, (rng() - 0.5) * 0.22, (rng() - 0.5) * 0.24, 0, rng(), 0, 0.05 + rng() * 0.12, 5);
    }
  }

  // Remaining ~2,356 strokes for Windmill stone tower + timber dome
  const wmBaseY = sampleIslandHeight(WINDMILL_POS[0], WINDMILL_POS[1]);
  for (; i < count; i++) {
    const isRoof = rng() > 0.72;
    const ang = rng() * Math.PI * 2;
    if (!isRoof) {
      const hFrac = rng();
      const y = wmBaseY + hFrac * 6.8;
      const r = 2.85 - hFrac * 0.72 + (rng() - 0.5) * 0.08;
      const px = WINDMILL_POS[0] + Math.cos(ang) * r;
      const pz = WINDMILL_POS[1] + Math.sin(ang) * r;
      writeBasisMatrix(
        batch.matrices,
        i,
        px,
        y,
        pz,
        Math.cos(ang),
        0.1,
        Math.sin(ang),
        -Math.sin(ang),
        (rng() - 0.5) * 0.24,
        Math.cos(ang),
        0.44 + rng() * 0.24,
        1.0,
        0.88 + rng() * 0.45
      );
      writeAttrs(batch, i, (rng() - 0.5) * 0.30, (rng() - 0.5) * 0.26, (rng() - 0.5) * 0.28, 0, rng(), 0, rng() * 0.35, 6);
    } else {
      const t = rng();
      const r = (1 - t) * 2.35;
      const y = wmBaseY + 6.8 + t * 2.4;
      const px = WINDMILL_POS[0] + Math.cos(ang) * r;
      const pz = WINDMILL_POS[1] + Math.sin(ang) * r;
      writeBasisMatrix(
        batch.matrices,
        i,
        px,
        y,
        pz,
        Math.cos(ang) * 0.65,
        0.75,
        Math.sin(ang) * 0.65,
        Math.cos(ang) * 0.4,
        0.9,
        Math.sin(ang) * 0.4,
        0.38 + rng() * 0.2,
        1.0,
        0.82 + rng() * 0.35
      );
      writeAttrs(batch, i, (rng() - 0.5) * 0.28, (rng() - 0.5) * 0.24, (rng() - 0.5) * 0.24, 0, rng(), 0, 0.72 + rng() * 0.28, 6);
    }
  }

  return batch;
}

function buildWindmillSailStrokes(count: number): StrokeBatchData {
  const batch = allocBatch(count);
  const rng = mulberry32(551209);

  // 4 blades in XY hub local plane (facing +Z outward)
  for (let i = 0; i < count; i++) {
    const blade = i % 4;
    const baseAng = (blade * Math.PI) / 2;
    const along = 0.75 + rng() * 5.65;
    const isSpar = rng() < 0.22;
    const across = isSpar ? (rng() - 0.5) * 0.16 : 0.12 + rng() * 1.15;

    const cosA = Math.cos(baseAng);
    const sinA = Math.sin(baseAng);
    // Blade radial axis = (cosA, sinA, 0), lattice lateral offset = (-sinA, cosA, 0)
    const lx = cosA * along - sinA * across;
    const ly = sinA * along + cosA * across;
    const lz = isSpar ? 0.08 : 0.02 + (rng() - 0.5) * 0.05;

    // Slight blade aerodynamic pitch twist around radial axis
    const pitchTilt = 0.24;
    const nx = -sinA * Math.sin(pitchTilt);
    const ny = cosA * Math.sin(pitchTilt);
    const nz = Math.cos(pitchTilt);

    const fx = isSpar ? cosA : -sinA;
    const fy = isSpar ? sinA : cosA;
    const fz = 0.04;

    writeBasisMatrix(
      batch.matrices,
      i,
      lx,
      ly,
      lz,
      nx,
      ny,
      nz,
      fx,
      fy,
      fz,
      isSpar ? 0.22 : 0.32 + rng() * 0.2,
      1.0,
      isSpar ? 0.85 : 0.75 + rng() * 0.45
    );
    writeAttrs(
      batch,
      i,
      (rng() - 0.5) * 0.28,
      (rng() - 0.5) * 0.26,
      (rng() - 0.5) * 0.26,
      0,
      rng(),
      0,
      isSpar ? 0.85 + rng() * 0.15 : rng() * 0.22,
      6
    );
  }

  return batch;
}

function buildOceanStrokes(count: number): StrokeBatchData {
  const batch = allocBatch(count);
  const rng = mulberry32(667789);

  let i = 0;
  let attempts = 0;
  while (i < count && attempts < count * 10) {
    attempts++;
    // Polar radial concentration closer to the coastline + outer sweeps
    const u = rng();
    const r = 10 + Math.pow(u, 1.35) * 128;
    const ang = rng() * Math.PI * 2;
    const x = Math.cos(ang) * r + 4;
    const z = Math.sin(ang) * r - 2;

    const groundY = sampleIslandHeight(x, z);
    if (groundY > 0.35) continue;

    // Near rocky coast (groundY between -2.2 and +0.35): higher probability of bright whitecap foam!
    const nearCoast = groundY > -2.1 ? 1.0 - (groundY + 2.1) / 2.45 : 0;
    const isWhitecap = nearCoast > 0.2 ? rng() < 0.62 : rng() < 0.18;

    const [cx, cz] = curl2D(x * 0.06, z * 0.06);
    const fx = -0.82 + cx * 0.45;
    const fz = 0.54 + cz * 0.45;

    const distScale = 1.0 + Math.min(2.8, r / 42.0);
    const w = (isWhitecap ? 0.46 + rng() * 0.45 : 0.62 + rng() * 0.65) * distScale;
    const l = (isWhitecap ? 1.15 + rng() * 1.1 : 1.7 + rng() * 1.65) * distScale;

    writeBasisMatrix(
      batch.matrices,
      i,
      x,
      0,
      z,
      (rng() - 0.5) * 0.12,
      1.0,
      (rng() - 0.5) * 0.12,
      fx,
      0,
      fz,
      w,
      1.0,
      l
    );

    writeAttrs(
      batch,
      i,
      (rng() - 0.5) * 0.34,
      (rng() - 0.5) * 0.36,
      (rng() - 0.5) * 0.44,
      0,
      rng(),
      nearCoast,
      isWhitecap ? 0.55 + rng() * 0.45 : rng(),
      isWhitecap ? 8 : 7
    );
    i++;
  }

  return batch;
}

function buildSkyStrokes(count: number): StrokeBatchData {
  const batch = allocBatch(count);
  const rng = mulberry32(889917);

  // Iconic Van Gogh swirling star centers across the celestial dome
  const starVortices: [number, number, number, number][] = [
    [0.55, 0.42, -0.72, 1.45], // Main crescent / morning sun vortex
    [0.12, 0.58, -0.80, 1.05],
    [0.78, 0.52, -0.35, 0.95],
    [-0.25, 0.62, -0.74, 1.0],
    [0.36, 0.72, -0.58, 0.9],
    [-0.62, 0.46, -0.63, 0.85],
    [0.84, 0.34, 0.42, 0.85],
    [-0.45, 0.68, 0.58, 0.8],
    [0.05, 0.86, -0.49, 0.9],
    [0.62, 0.25, -0.74, 1.1],
    [-0.78, 0.36, -0.51, 0.85],
  ];

  // Normalize star centers
  const stars = starVortices.map(([sx, sy, sz, rad]) => {
    const len = Math.hypot(sx, sy, sz) || 1;
    return [sx / len, sy / len, sz / len, rad] as const;
  });

  const haloCount = 1150; // Crisp concentric Van Gogh swirling rings around star centers (layerId 10)
  let i = 0;

  for (; i < haloCount; i++) {
    const s = stars[i % stars.length];
    const sx = s[0];
    const sy = s[1];
    const sz = s[2];
    const sRad = s[3];

    // Orthonormal tangent basis on unit sphere at star center
    const upX = Math.abs(sy) < 0.9 ? 0 : 1;
    const upY = Math.abs(sy) < 0.9 ? 1 : 0;
    let tx = sy * 0 - sz * upY;
    let ty = sz * upX - sx * 0;
    let tz = sx * upY - sy * upX;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;

    const bx = sy * tz - sz * ty;
    const by = sz * tx - sx * tz;
    const bz = sx * ty - sy * tx;

    const ringR = (0.008 + Math.pow(rng(), 1.1) * 0.068) * sRad;
    const ang = rng() * Math.PI * 2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);

    const dx = sx + (tx * ca + bx * sa) * ringR;
    const dy = sy + (ty * ca + by * sa) * ringR;
    const dz = sz + (tz * ca + bz * sa) * ringR;
    const dLen = Math.hypot(dx, dy, dz) || 1;
    const ux = dx / dLen;
    const uy = dy / dLen;
    const uz = dz / dLen;

    const domeR = 166 + (rng() - 0.5) * 6;
    const px = ux * domeR;
    const py = uy * domeR;
    const pz = uz * domeR;

    // Tangential swirl direction around star center
    const fx = -tx * sa + bx * ca;
    const fy = -ty * sa + by * ca;
    const fz = -tz * sa + bz * ca;

    writeBasisMatrix(
      batch.matrices,
      i,
      px,
      py,
      pz,
      -ux,
      -uy,
      -uz,
      fx,
      fy,
      fz,
      0.72 + rng() * 0.68,
      1.0,
      2.6 + rng() * 2.8
    );
    const coreFalloff = Math.max(0, 1 - ringR / (0.068 * sRad));
    writeAttrs(
      batch,
      i,
      (rng() - 0.5) * 0.14,
      (rng() - 0.5) * 0.14,
      (rng() - 0.5) * 0.2,
      0,
      rng(),
      0.7 + rng() * 0.5,
      coreFalloff,
      10
    );
  }

  // Remaining ~24,100 flowing cloud & firmament ribbon strokes across the dome
  for (; i < count; i++) {
    const phi = rng() * Math.PI * 2;
    const u = Math.pow(rng(), 1.15);
    const sinTheta = Math.sqrt(Math.max(0, 1 - u * u));
    const ux = Math.cos(phi) * sinTheta;
    const uy = -0.04 + u * 1.04;
    const uz = Math.sin(phi) * sinTheta;

    const domeR = 175 + (rng() - 0.5) * 16;
    const px = ux * domeR;
    const py = uy * domeR;
    const pz = uz * domeR;

    const [cx, cz] = curl2D(ux * 3.1 + uy * 1.4, uz * 3.1 - uy * 1.2);
    const swirlX = -uz * 0.55 + cx * 0.85;
    const swirlY = (cx - cz) * 0.35 + Math.sin(ux * 4.5 + uz * 3.5) * 0.25;
    const swirlZ = ux * 0.55 + cz * 0.85;

    writeBasisMatrix(
      batch.matrices,
      i,
      px,
      py,
      pz,
      -ux,
      -uy,
      -uz,
      swirlX,
      swirlY,
      swirlZ,
      1.35 + rng() * 1.35,
      1.0,
      6.4 + rng() * 6.8
    );
    writeAttrs(
      batch,
      i,
      (rng() - 0.5) * 0.16,
      (rng() - 0.5) * 0.16,
      (rng() - 0.5) * 0.22,
      0,
      rng(),
      0.4 + rng() * 0.8,
      rng(),
      9
    );
  }

  return batch;
}

export function buildWorldStrokes(): WorldStrokeBatches {
  const terrain = buildTerrainStrokes(38000);
  const wheat = buildWheatAndWildflowerStrokes(42000);
  const cypress = buildCypressStrokes(8500);
  const structures = buildStructureStrokes(6200);
  const windmillSails = buildWindmillSailStrokes(1800);
  const ocean = buildOceanStrokes(24000);
  const sky = buildSkyStrokes(26000);

  const totalCount =
    terrain.count +
    wheat.count +
    cypress.count +
    structures.count +
    windmillSails.count +
    ocean.count +
    sky.count;

  return {
    terrain,
    wheat,
    cypress,
    structures,
    windmillSails,
    ocean,
    sky,
    totalCount,
  };
}

export function applyBatchToInstancedMesh(mesh: THREE.InstancedMesh, batch: StrokeBatchData): void {
  const matAttr = mesh.instanceMatrix;
  (matAttr.array as Float32Array).set(batch.matrices);
  matAttr.needsUpdate = true;

  mesh.geometry.setAttribute('aColorMix', new THREE.InstancedBufferAttribute(batch.colorMix, 4));
  mesh.geometry.setAttribute('aStrokeParam', new THREE.InstancedBufferAttribute(batch.strokeParam, 4));
}
