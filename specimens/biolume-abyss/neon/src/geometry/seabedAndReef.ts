import * as THREE from 'three';
import { SEABED_BASE_Y, VENT_POS, WATER_INNER_HALF } from '../sim/constants';
import { evalSeabedHeight, evalSeabedRockiness, fbm2 } from '../sim/waveMath';

export interface ReefGeometrySet {
  seabedGeometry: THREE.BufferGeometry;
  cutawayWallGeometry: THREE.BufferGeometry;
  ventGeometry: THREE.BufferGeometry;
  coralGeometry: THREE.BufferGeometry;
}

/**
 * Builds the entire benthic landscape inside the floating ocean cube:
 *  1. High-res sculpted sandy ocean basin + stepped basalt canyon terraces
 *  2. Solid geological strata cutaway side walls + bottom base sealing Y = -4.30
 *  3. Sculpted volcanic Hydrothermal Vent chimneys with glowing magma fissure crevices
 *  4. Procedural recursive branching corals & bioluminescent sea fans (ZERO boxy shapes!)
 */
export function createReefGeometries(): ReefGeometrySet {
  const half = WATER_INNER_HALF;

  // =========================================================================
  // 1. SCULPTED SEABED + STEPPED BASALT CANYON TERRACES (96x96)
  // =========================================================================
  const grid = 96;
  const sPos: number[] = [];
  const sUvs: number[] = [];
  const sRock: number[] = [];
  const sIdx: number[] = [];

  for (let iz = 0; iz <= grid; iz++) {
    const vz = iz / grid;
    const z = -half + vz * half * 2;
    for (let ix = 0; ix <= grid; ix++) {
      const vx = ix / grid;
      const x = -half + vx * half * 2;
      const y = evalSeabedHeight(x, z);
      const rock = evalSeabedRockiness(x, z);
      sPos.push(x, y, z);
      sUvs.push(vx, vz);
      sRock.push(rock);
    }
  }

  for (let iz = 0; iz < grid; iz++) {
    for (let ix = 0; ix < grid; ix++) {
      const a = iz * (grid + 1) + ix;
      const b = a + 1;
      const c = a + (grid + 1);
      const d = c + 1;
      sIdx.push(a, c, b);
      sIdx.push(b, c, d);
    }
  }

  const seabedGeometry = new THREE.BufferGeometry();
  seabedGeometry.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  seabedGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(sUvs, 2));
  seabedGeometry.setAttribute('aRockiness', new THREE.Float32BufferAttribute(sRock, 1));
  seabedGeometry.setIndex(sIdx);
  seabedGeometry.computeVertexNormals();

  // =========================================================================
  // 2. SOLID GEOLOGICAL CUTAWAY SKIRT WALLS + BOTTOM SLAB (Y = -4.30)
  // =========================================================================
  const wPos: number[] = [];
  const wUvs: number[] = [];
  const wIdx: number[] = [];

  const addCutawayEdge = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    segs: number,
    flip: boolean
  ) => {
    const start = wPos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      const topY = evalSeabedHeight(x, z);
      wPos.push(x, topY, z);
      wUvs.push(t, 1);
      wPos.push(x, SEABED_BASE_Y, z);
      wUvs.push(t, 0);
    }
    for (let i = 0; i < segs; i++) {
      const a = start + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (!flip) {
        wIdx.push(a, b, c);
        wIdx.push(b, d, c);
      } else {
        wIdx.push(a, c, b);
        wIdx.push(b, c, d);
      }
    }
  };

  addCutawayEdge(-half, half, half, half, grid, false);   // Front (+Z)
  addCutawayEdge(half, half, half, -half, grid, false);   // Right (+X)
  addCutawayEdge(half, -half, -half, -half, grid, false); // Back (-Z)
  addCutawayEdge(-half, -half, -half, half, grid, false); // Left (-X)

  // Bottom slab cap at Y = SEABED_BASE_Y facing -Y
  const botStart = wPos.length / 3;
  wPos.push(-half, SEABED_BASE_Y, -half); wUvs.push(0, 0);
  wPos.push(half, SEABED_BASE_Y, -half);  wUvs.push(1, 0);
  wPos.push(half, SEABED_BASE_Y, half);   wUvs.push(1, 1);
  wPos.push(-half, SEABED_BASE_Y, half);  wUvs.push(0, 1);
  wIdx.push(botStart, botStart + 1, botStart + 2);
  wIdx.push(botStart, botStart + 2, botStart + 3);

  const cutawayWallGeometry = new THREE.BufferGeometry();
  cutawayWallGeometry.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
  cutawayWallGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(wUvs, 2));
  cutawayWallGeometry.setIndex(wIdx);
  cutawayWallGeometry.computeVertexNormals();

  // =========================================================================
  // 3. VOLCANIC HYDROTHERMAL VENT CHIMNEY CLUSTER (3 TIERED SMOKERS)
  // =========================================================================
  const vPos: number[] = [];
  const vUvs: number[] = [];
  const vGlow: number[] = []; // molten magma fissure glow mask [0..1]
  const vIdx: number[] = [];

  const addChimney = (
    ox: number,
    oz: number,
    height: number,
    baseR: number,
    topR: number,
    seed: number
  ) => {
    const start = vPos.length / 3;
    const groundY = evalSeabedHeight(ox, oz) - 0.12;
    const hSegs = 28;
    const rSegs = 28;

    for (let i = 0; i <= hSegs; i++) {
      const t = i / hSegs; // 0 = base, 1 = volcanic chimney crater lip
      const y = groundY + t * height;
      // Stepped mineral flange ledges along black-smoker chimney
      const flange = Math.pow(Math.max(0, Math.sin(t * Math.PI * 5.0 + seed)), 2.5) * 0.08 * (1 - t * 0.4);
      const rAvg = baseR * (1 - t) + topR * t + flange;

      for (let j = 0; j <= rSegs; j++) {
        const u = j / rSegs;
        const phi = u * Math.PI * 2;
        const n = fbm2(Math.cos(phi) * 2.2 + seed, t * 4.5 + Math.sin(phi) * 2.2, 3);
        const jagged = (n - 0.48) * 0.16 * (1.0 - t * 0.25);
        const r = Math.max(0.06, rAvg + jagged);

        // Deep glowing vertical magma fissures & glowing crater interior rim
        const fissureWave = Math.pow(Math.max(0, Math.sin(phi * 5.0 + t * 4.2 + seed * 2.0)), 6.0);
        const throatGlow = Math.pow(Math.max(0, (t - 0.72) / 0.28), 2.0) * 0.95;
        const baseCrack = fissureWave * (0.65 + 0.35 * n) * (1.0 - Math.abs(t - 0.45));
        const glow = Math.min(1.0, Math.max(throatGlow, baseCrack));

        // Slightly dip crater mouth inside on the last ring
        const finalY = i === hSegs ? y - 0.08 : y;
        const finalR = i === hSegs ? r * 0.62 : r;

        vPos.push(ox + Math.cos(phi) * finalR, finalY, oz + Math.sin(phi) * finalR);
        vUvs.push(u, t);
        vGlow.push(glow);
      }
    }

    for (let i = 0; i < hSegs; i++) {
      for (let j = 0; j < rSegs; j++) {
        const a = start + i * (rSegs + 1) + j;
        const b = start + (i + 1) * (rSegs + 1) + j;
        const c = start + (i + 1) * (rSegs + 1) + (j + 1);
        const d = start + i * (rSegs + 1) + (j + 1);
        vIdx.push(a, d, b);
        vIdx.push(b, d, c);
      }
    }
  };

  addChimney(VENT_POS[0], VENT_POS[2], 1.52, 0.56, 0.22, 1.1);
  addChimney(VENT_POS[0] + 0.52, VENT_POS[2] - 0.36, 1.04, 0.38, 0.15, 4.3);
  addChimney(VENT_POS[0] - 0.46, VENT_POS[2] + 0.32, 0.86, 0.34, 0.14, 7.8);

  const ventGeometry = new THREE.BufferGeometry();
  ventGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vPos, 3));
  ventGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(vUvs, 2));
  ventGeometry.setAttribute('aMagmaGlow', new THREE.Float32BufferAttribute(vGlow, 1));
  ventGeometry.setIndex(vIdx);
  ventGeometry.computeVertexNormals();

  // =========================================================================
  // 4. PROCEDURAL BRANCHING CORAL CLUSTERS & BIOLUMINESCENT SEA FANS
  // =========================================================================
  const cPos: number[] = [];
  const cCol: number[] = [];
  const cSway: number[] = []; // height above attachment for underwater current sway
  const cGlow: number[] = []; // glowing tip intensity
  const cIdx: number[] = [];

  // Deterministic PRNG for reproducible coral branching
  let rngState = 20261123;
  const rand = () => {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 0xffffffff;
  };

  const addTaperedBranch = (
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    r0: number,
    r1: number,
    colorBase: THREE.Color,
    colorTip: THREE.Color,
    sway0: number,
    sway1: number,
    glow0: number,
    glow1: number,
    sides = 6
  ) => {
    const start = cPos.length / 3;
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    if (len < 0.005) return;
    dir.normalize();
    const up = Math.abs(dir.y) > 0.92 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(dir, up).normalize();
    const fwd = new THREE.Vector3().crossVectors(right, dir).normalize();

    const rings = [
      { pt: p0, r: r0, col: colorBase, sway: sway0, glow: glow0 },
      { pt: p1, r: r1, col: colorTip, sway: sway1, glow: glow1 },
    ];

    for (const ring of rings) {
      for (let j = 0; j <= sides; j++) {
        const ang = (j / sides) * Math.PI * 2;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        const vx = ring.pt.x + (right.x * cosA + fwd.x * sinA) * ring.r;
        const vy = ring.pt.y + (right.y * cosA + fwd.y * sinA) * ring.r;
        const vz = ring.pt.z + (right.z * cosA + fwd.z * sinA) * ring.r;
        cPos.push(vx, vy, vz);
        cCol.push(ring.col.r, ring.col.g, ring.col.b);
        cSway.push(ring.sway);
        cGlow.push(ring.glow);
      }
    }

    for (let j = 0; j < sides; j++) {
      const a = start + j;
      const b = start + j + 1;
      const c = start + (sides + 1) + j;
      const d = start + (sides + 1) + j + 1;
      cIdx.push(a, c, b);
      cIdx.push(b, c, d);
    }
  };

  const growCoralTree = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    length: number,
    radius: number,
    depth: number,
    maxDepth: number,
    baseColor: THREE.Color,
    tipColor: THREE.Color,
    swayAccum: number,
    fanPlaneNormal?: THREE.Vector3
  ) => {
    const end = origin.clone().addScaledVector(dir, length);
    const t0 = 1 - depth / maxDepth;
    const t1 = 1 - (depth - 1) / maxDepth;
    const c0 = baseColor.clone().lerp(tipColor, t0);
    const c1 = baseColor.clone().lerp(tipColor, t1);
    const nextSway = swayAccum + length;
    const g0 = Math.pow(t0, 1.8);
    const g1 = Math.pow(t1, 1.8);

    addTaperedBranch(origin, end, radius, radius * 0.66, c0, c1, swayAccum, nextSway, g0, g1, depth >= 3 ? 6 : 5);

    if (depth <= 1) return;

    const childCount = fanPlaneNormal ? 2 : depth === maxDepth ? 3 : 2;
    for (let k = 0; k < childCount; k++) {
      const spread = (k / Math.max(1, childCount - 1) - 0.5) * 1.15 + (rand() - 0.5) * 0.35;
      const nextDir = dir.clone();
      if (fanPlaneNormal) {
        // Gorgonian sea fan spreads mostly in one sinuous planar sheet
        nextDir.applyAxisAngle(fanPlaneNormal, spread * 0.65);
        nextDir.x += (rand() - 0.5) * 0.14;
        nextDir.z += (rand() - 0.5) * 0.14;
      } else {
        const yaw = (k / childCount) * Math.PI * 2 + rand() * 1.4;
        nextDir.x += Math.cos(yaw) * 0.52;
        nextDir.z += Math.sin(yaw) * 0.52;
        nextDir.y += 0.34;
      }
      nextDir.normalize();
      growCoralTree(
        end,
        nextDir,
        length * (0.68 + rand() * 0.18),
        radius * 0.64,
        depth - 1,
        maxDepth,
        baseColor,
        tipColor,
        nextSway,
        fanPlaneNormal
      );
    }
  };

  interface CoralPlacement {
    x: number;
    z: number;
    scale: number;
    isFan: boolean;
    baseHex: number;
    tipHex: number;
  }

  const placements: CoralPlacement[] = [
    // Back-left basalt terrace lush bioluminescent coral garden
    { x: -3.2, z: -2.5, scale: 1.05, isFan: true, baseHex: 0x2c1654, tipHex: 0x38f2ff },
    { x: -2.2, z: -3.1, scale: 0.92, isFan: false, baseHex: 0x6b1d42, tipHex: 0xff6b8b },
    { x: -3.8, z: -1.4, scale: 0.85, isFan: false, baseHex: 0x11495c, tipHex: 0x2dd4bf },
    { x: -1.5, z: -2.1, scale: 0.72, isFan: true, baseHex: 0x4c1d95, tipHex: 0xe879f9 },
    // Front-left reef outcrop
    { x: -3.4, z: 2.3, scale: 0.96, isFan: true, baseHex: 0x164e63, tipHex: 0x38f2ff },
    { x: -2.6, z: 2.8, scale: 0.78, isFan: false, baseHex: 0x7c2d12, tipHex: 0xfb923c },
    { x: -3.9, z: 1.5, scale: 0.68, isFan: false, baseHex: 0x581c87, tipHex: 0xd946ef },
    // Back-right volcanic ridge
    { x: 3.1, z: -2.6, scale: 1.0, isFan: true, baseHex: 0x581c87, tipHex: 0xf472b6 },
    { x: 2.2, z: -3.3, scale: 0.84, isFan: false, baseHex: 0x0f766e, tipHex: 0x5eead4 },
    { x: 3.8, z: -1.6, scale: 0.76, isFan: false, baseHex: 0x7f1d1d, tipHex: 0xff7b54 },
    // Mid-reef scattered accents bordering the sandy caustic channel
    { x: -0.9, z: -3.6, scale: 0.74, isFan: false, baseHex: 0x1e3a5f, tipHex: 0x60a5fa },
    { x: 0.9, z: -2.9, scale: 0.68, isFan: true, baseHex: 0x3b0764, tipHex: 0x38f2ff },
    { x: 3.6, z: 0.4, scale: 0.70, isFan: true, baseHex: 0x701a75, tipHex: 0xf0abfc },
    { x: -1.4, z: 3.6, scale: 0.66, isFan: false, baseHex: 0x115e59, tipHex: 0x49f5ff },
  ];

  for (const p of placements) {
    const y = evalSeabedHeight(p.x, p.z) - 0.04;
    const origin = new THREE.Vector3(p.x, y, p.z);
    const upDir = new THREE.Vector3((rand() - 0.5) * 0.2, 1.0, (rand() - 0.5) * 0.2).normalize();
    const fanAngle = rand() * Math.PI;
    const fanNormal = p.isFan ? new THREE.Vector3(Math.cos(fanAngle), 0, Math.sin(fanAngle)) : undefined;
    growCoralTree(
      origin,
      upDir,
      0.32 * p.scale,
      (p.isFan ? 0.028 : 0.048) * p.scale,
      p.isFan ? 5 : 4,
      p.isFan ? 5 : 4,
      new THREE.Color(p.baseHex),
      new THREE.Color(p.tipHex),
      0,
      fanNormal
    );
  }

  const coralGeometry = new THREE.BufferGeometry();
  coralGeometry.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
  coralGeometry.setAttribute('aCoralColor', new THREE.Float32BufferAttribute(cCol, 3));
  coralGeometry.setAttribute('aSway', new THREE.Float32BufferAttribute(cSway, 1));
  coralGeometry.setAttribute('aBioTip', new THREE.Float32BufferAttribute(cGlow, 1));
  coralGeometry.setIndex(cIdx);
  coralGeometry.computeVertexNormals();

  return {
    seabedGeometry,
    cutawayWallGeometry,
    ventGeometry,
    coralGeometry,
  };
}
