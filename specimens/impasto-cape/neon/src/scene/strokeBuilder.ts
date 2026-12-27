import * as THREE from 'three';
import {
  CYPRESS_TREES,
  SEA_STACKS,
  STEPPING_STONES,
  WORLD_LANDMARKS,
  createRng,
  fbm2D,
  sampleTerrainHeight,
  sampleTerrainNormal,
  sampleWheatDensity,
} from './terrain';

export interface StrokeBuildResult {
  worldMesh: THREE.Mesh;
  worldGeometry: THREE.InstancedBufferGeometry;
  sailMesh: THREE.Mesh;
  sailGeometry: THREE.InstancedBufferGeometry;
  worldCount: number;
  sailCount: number;
  totalCount: number;
}

/**
 * Builds the base 3D arched impasto brushstroke card (2x1 segments = 4 triangles, 6 vertices).
 * Slightly bowed along +Z so every stroke catches curved 3D grazing highlights & shows real 3D mesh cards in wireframe.
 */
function createArchedCardGeometry(): THREE.InstancedBufferGeometry {
  const geo = new THREE.InstancedBufferGeometry();

  // 6 vertices: left (-0.5), mid (0.0), right (+0.5) x bottom (-0.5), top (+0.5)
  const positions = new Float32Array([
    -0.5, -0.5, 0.0,
     0.0, -0.5, 0.14,
     0.5, -0.5, 0.0,
    -0.5,  0.5, 0.0,
     0.0,  0.5, 0.14,
     0.5,  0.5, 0.0,
  ]);

  const uvs = new Float32Array([
    0.0, 0.0,
    0.5, 0.0,
    1.0, 0.0,
    0.0, 1.0,
    0.5, 1.0,
    1.0, 1.0,
  ]);

  const indices = new Uint16Array([
    0, 1, 4,
    0, 4, 3,
    1, 2, 5,
    1, 5, 4,
  ]);

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

class StrokeAccumulator {
  readonly maxCount: number;
  count = 0;
  readonly centers: Float32Array;
  readonly tangents: Float32Array;
  readonly normals: Float32Array;
  readonly scales: Float32Array;
  readonly pigments: Float32Array;

  constructor(maxCount: number) {
    this.maxCount = maxCount;
    this.centers = new Float32Array(maxCount * 3);
    this.tangents = new Float32Array(maxCount * 3);
    this.normals = new Float32Array(maxCount * 3);
    this.scales = new Float32Array(maxCount * 3);
    this.pigments = new Float32Array(maxCount * 4);
  }

  push(
    cx: number,
    cy: number,
    cz: number,
    tx: number,
    ty: number,
    tz: number,
    nx: number,
    ny: number,
    nz: number,
    len: number,
    wid: number,
    arch: number,
    layerId: number,
    tone: number,
    jitter: number,
    phase: number
  ): void {
    const i = this.count;
    if (i >= this.maxCount) return;

    const tLen = Math.hypot(tx, ty, tz) || 1;
    const nLen = Math.hypot(nx, ny, nz) || 1;

    const i3 = i * 3;
    this.centers[i3] = cx;
    this.centers[i3 + 1] = cy;
    this.centers[i3 + 2] = cz;

    this.tangents[i3] = tx / tLen;
    this.tangents[i3 + 1] = ty / tLen;
    this.tangents[i3 + 2] = tz / tLen;

    this.normals[i3] = nx / nLen;
    this.normals[i3 + 1] = ny / nLen;
    this.normals[i3 + 2] = nz / nLen;

    this.scales[i3] = len;
    this.scales[i3 + 1] = wid;
    this.scales[i3 + 2] = arch;

    const i4 = i * 4;
    this.pigments[i4] = layerId;
    this.pigments[i4 + 1] = Math.max(0, Math.min(1, tone));
    this.pigments[i4 + 2] = Math.max(-1, Math.min(1, jitter));
    this.pigments[i4 + 3] = phase;

    this.count = i + 1;
  }

  /**
   * Shuffles strokes uniformly so adjusting instanceCount (Stroke Density slider)
   * thins all world layers evenly without popping out whole landmarks.
   */
  shuffle(rng: () => number): void {
    const n = this.count;
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      if (i === j) continue;

      const i3 = i * 3;
      const j3 = j * 3;
      for (let k = 0; k < 3; k++) {
        let tmp = this.centers[i3 + k];
        this.centers[i3 + k] = this.centers[j3 + k];
        this.centers[j3 + k] = tmp;

        tmp = this.tangents[i3 + k];
        this.tangents[i3 + k] = this.tangents[j3 + k];
        this.tangents[j3 + k] = tmp;

        tmp = this.normals[i3 + k];
        this.normals[i3 + k] = this.normals[j3 + k];
        this.normals[j3 + k] = tmp;

        tmp = this.scales[i3 + k];
        this.scales[i3 + k] = this.scales[j3 + k];
        this.scales[j3 + k] = tmp;
      }

      const i4 = i * 4;
      const j4 = j * 4;
      for (let k = 0; k < 4; k++) {
        const tmp = this.pigments[i4 + k];
        this.pigments[i4 + k] = this.pigments[j4 + k];
        this.pigments[j4 + k] = tmp;
      }
    }
  }

  toGeometry(): THREE.InstancedBufferGeometry {
    const geo = createArchedCardGeometry();
    const n = this.count;
    geo.setAttribute('aCenter', new THREE.InstancedBufferAttribute(this.centers.subarray(0, n * 3), 3));
    geo.setAttribute('aTangent', new THREE.InstancedBufferAttribute(this.tangents.subarray(0, n * 3), 3));
    geo.setAttribute('aNormal', new THREE.InstancedBufferAttribute(this.normals.subarray(0, n * 3), 3));
    geo.setAttribute('aScale', new THREE.InstancedBufferAttribute(this.scales.subarray(0, n * 3), 3));
    geo.setAttribute('aPigment', new THREE.InstancedBufferAttribute(this.pigments.subarray(0, n * 4), 4));
    geo.instanceCount = n;
    // Large bounding sphere so frustum culling never clips the world sky/terrain strokes
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 10, 0), 260);
    return geo;
  }
}

export function buildAllBrushstrokes(material: THREE.ShaderMaterial): StrokeBuildResult {
  const rng = createRng(20261120);
  const acc = new StrokeAccumulator(132000);

  const tmpN = new THREE.Vector3();
  const tmpT = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);

  // =========================================================================
  // 1. SWIRLING VAN GOGH SKY DOME + CELESTIAL MOON/SUN + 13 SWIRLING STARS
  //    (~26,500 GPU-instanced 3D brushstroke cards)
  // =========================================================================
  const skyRadius = 158;
  const sunDir = new THREE.Vector3(0.36, 0.34, 0.87).normalize();

  // Vortex attractors across the upper sky hemisphere
  const skyVortices = [
    { dir: sunDir.clone(), strength: 2.3, sense: 1.0, radius: 0.42 },
    { dir: new THREE.Vector3(-0.34, 0.42, 0.84).normalize(), strength: 2.1, sense: -1.0, radius: 0.38 },
    { dir: new THREE.Vector3(0.02, 0.56, 0.82).normalize(), strength: 1.85, sense: 1.0, radius: 0.35 },
    { dir: new THREE.Vector3(-0.76, 0.34, 0.55).normalize(), strength: 1.6, sense: 1.0, radius: 0.36 },
    { dir: new THREE.Vector3(0.78, 0.38, 0.49).normalize(), strength: 1.65, sense: -1.0, radius: 0.36 },
    { dir: new THREE.Vector3(-0.22, 0.44, -0.87).normalize(), strength: 1.7, sense: 1.0, radius: 0.40 },
    { dir: new THREE.Vector3(0.58, 0.46, -0.67).normalize(), strength: 1.5, sense: -1.0, radius: 0.38 },
  ];

  const skyStrokeTarget = 22500;
  for (let i = 0; i < skyStrokeTarget; i++) {
    // Concentrate slightly more strokes toward visible horizon-to-mid sky
    const u = rng();
    const theta = rng() * Math.PI * 2;
    const elev = Math.pow(u, 1.38) * (Math.PI * 0.48) - 0.04;
    const cosE = Math.cos(elev);
    const dir = tmpV.set(Math.cos(theta) * cosE, Math.sin(elev), Math.sin(theta) * cosE).normalize();

    // Compute 3D curl/vortex tangent field on sphere
    // Base sweeping Van Gogh horizontal river current
    const flowX = -dir.z + Math.sin(dir.y * 7.5 + dir.x * 3.0) * 0.35;
    const flowY = Math.cos(theta * 3.0 + dir.y * 5.0) * 0.28;
    const flowZ = dir.x + Math.cos(dir.y * 6.5) * 0.35;
    tmpT.set(flowX, flowY, flowZ);

    let vortexInfluence = 0;
    for (const v of skyVortices) {
      const dot = Math.max(-1, Math.min(1, dir.dot(v.dir)));
      const angDist = Math.acos(dot);
      const w = Math.exp(-(angDist * angDist) / (v.radius * v.radius)) * v.strength;
      if (w > 0.01) {
        // Tangent circulating around vortex axis
        const cx = (v.dir.y * dir.z - v.dir.z * dir.y) * v.sense;
        const cy = (v.dir.z * dir.x - v.dir.x * dir.z) * v.sense;
        const cz = (v.dir.x * dir.y - v.dir.y * dir.x) * v.sense;
        tmpT.x += cx * w * 2.8;
        tmpT.y += cy * w * 2.8;
        tmpT.z += cz * w * 2.8;
        vortexInfluence = Math.max(vortexInfluence, w);
      }
    }

    // Project tangent onto sphere surface
    const dotTN = tmpT.dot(dir);
    tmpT.addScaledVector(dir, -dotTN).normalize();

    const rJitter = skyRadius - rng() * 6.5;
    const cx = dir.x * rJitter;
    const cy = dir.y * rJitter + 4.0;
    const cz = dir.z * rJitter;

    const len = 5.2 + rng() * 5.8;
    const wid = 1.45 + rng() * 1.45;
    const elevTone = Math.max(0, Math.min(1, dir.y * 1.15 + (rng() - 0.5) * 0.22 - vortexInfluence * 0.14));

    acc.push(
      cx, cy, cz,
      tmpT.x, tmpT.y, tmpT.z,
      -dir.x, -dir.y, -dir.z,
      len, wid, 0.55,
      0, // Sky Vortex
      elevTone,
      rng() * 2 - 1,
      rng() * Math.PI * 2
    );
  }

  // Celestial Moon/Sun concentric glowing impasto halo rings + 13 Star Vortices (~4,000 strokes)
  const stars: { dir: THREE.Vector3; radius: number; count: number; coreScale: number }[] = [
    { dir: sunDir.clone(), radius: 0.155, count: 1450, coreScale: 1.55 },
    { dir: new THREE.Vector3(-0.28, 0.44, 0.85).normalize(), radius: 0.068, count: 290, coreScale: 1.0 },
    { dir: new THREE.Vector3(0.05, 0.52, 0.85).normalize(), radius: 0.062, count: 260, coreScale: 0.95 },
    { dir: new THREE.Vector3(0.64, 0.42, 0.64).normalize(), radius: 0.060, count: 240, coreScale: 0.9 },
    { dir: new THREE.Vector3(-0.56, 0.36, 0.74).normalize(), radius: 0.056, count: 220, coreScale: 0.88 },
    { dir: new THREE.Vector3(-0.14, 0.27, 0.95).normalize(), radius: 0.050, count: 200, coreScale: 0.84 },
    { dir: new THREE.Vector3(0.18, 0.68, 0.71).normalize(), radius: 0.054, count: 210, coreScale: 0.85 },
    { dir: new THREE.Vector3(-0.74, 0.48, 0.46).normalize(), radius: 0.052, count: 190, coreScale: 0.82 },
    { dir: new THREE.Vector3(0.82, 0.30, 0.48).normalize(), radius: 0.052, count: 190, coreScale: 0.82 },
    { dir: new THREE.Vector3(-0.42, 0.64, 0.64).normalize(), radius: 0.050, count: 180, coreScale: 0.8 },
    { dir: new THREE.Vector3(0.42, 0.56, -0.71).normalize(), radius: 0.058, count: 200, coreScale: 0.88 },
    { dir: new THREE.Vector3(-0.52, 0.48, -0.70).normalize(), radius: 0.056, count: 190, coreScale: 0.85 },
    { dir: new THREE.Vector3(0.06, 0.42, -0.90).normalize(), radius: 0.055, count: 180, coreScale: 0.84 },
  ];

  const basisA = new THREE.Vector3();
  const basisB = new THREE.Vector3();
  for (const star of stars) {
    const ref = Math.abs(star.dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : upVec;
    basisA.crossVectors(ref, star.dir).normalize();
    basisB.crossVectors(star.dir, basisA).normalize();

    for (let i = 0; i < star.count; i++) {
      const frac = Math.pow(rng(), 0.72);
      const ang = rng() * Math.PI * 2;
      const rAng = frac * star.radius;
      const dir = tmpV
        .copy(star.dir)
        .addScaledVector(basisA, Math.cos(ang) * rAng)
        .addScaledVector(basisB, Math.sin(ang) * rAng)
        .normalize();

      // Concentric swirl tangent around star center
      tmpT
        .copy(basisA)
        .multiplyScalar(-Math.sin(ang))
        .addScaledVector(basisB, Math.cos(ang))
        .normalize();

      const rDist = skyRadius - 8.0 - (1 - frac) * 3.0;
      const len = (2.6 + frac * 4.4) * star.coreScale;
      const wid = (1.15 + (1 - frac) * 1.15) * star.coreScale;
      const tone = Math.max(0, Math.min(1, 1.0 - frac * 0.88 + (rng() - 0.5) * 0.14));

      acc.push(
        dir.x * rDist, dir.y * rDist + 4.0, dir.z * rDist,
        tmpT.x, tmpT.y, tmpT.z,
        -dir.x, -dir.y, -dir.z,
        len, wid, 0.4,
        1, // Moon/Sun/Star glow layer
        tone,
        rng() * 2 - 1,
        rng() * Math.PI * 2
      );
    }
  }

  // =========================================================================
  // 2. CHURNING TURQUOISE SURF & SHORELINE FOAM RIBBONS (~26,000 strokes)
  // =========================================================================
  // Foreground & cove dense surf (19,500) + outer rolling sea (6,800) + shoreline foam (3,000)
  let oceanPlaced = 0;
  let attempts = 0;
  while (oceanPlaced < 19500 && attempts < 60000) {
    attempts++;
    // Biased toward the scenic cove, stepping stones, and lighthouse bay
    const ang = rng() * Math.PI * 2;
    const dist = 4.0 + Math.pow(rng(), 0.85) * 58.0;
    const x = 14.0 + Math.cos(ang) * dist;
    const z = 20.0 + Math.sin(ang) * dist;
    const h = sampleTerrainHeight(x, z);
    if (h > 0.35) continue;

    // Swirl wave tangent sweeping into the cove
    const swirl = fbm2D(x * 0.06, z * 0.06, 2) * 1.3;
    const waveAng = 0.55 + swirl;
    const tx = Math.cos(waveAng);
    const tz = Math.sin(waveAng);

    const nearShore = Math.max(0, Math.min(1, (h + 2.2) / 2.5));
    const len = 1.6 + rng() * 2.4 + (1 - nearShore) * 1.2;
    const wid = 0.52 + rng() * 0.52;
    const isFoam = nearShore > 0.64 && rng() < 0.42;

    acc.push(
      x, 0.08 + rng() * 0.24, z,
      tx, 0.04, tz,
      (rng() - 0.5) * 0.16, 1.0, (rng() - 0.5) * 0.16,
      len, wid, 0.24,
      isFoam ? 3 : 2,
      isFoam ? 0.65 + rng() * 0.35 : 0.25 + nearShore * 0.55 + rng() * 0.25,
      rng() * 2 - 1,
      rng() * Math.PI * 2
    );
    oceanPlaced++;
  }

  // Outer coastal sea expanse
  for (let i = 0; i < 6500; i++) {
    const ang = rng() * Math.PI * 2;
    const dist = 48.0 + Math.pow(rng(), 0.82) * 86.0;
    const x = 6.0 + Math.cos(ang) * dist;
    const z = 12.0 + Math.sin(ang) * dist;
    if (sampleTerrainHeight(x, z) > 0.2) continue;

    const waveAng = 0.5 + fbm2D(x * 0.035, z * 0.035, 2) * 0.85;
    acc.push(
      x, 0.05 + rng() * 0.18, z,
      Math.cos(waveAng), 0.02, Math.sin(waveAng),
      0.0, 1.0, 0.0,
      3.4 + rng() * 4.2, 0.95 + rng() * 1.0, 0.3,
      2,
      0.18 + rng() * 0.62,
      rng() * 2 - 1,
      rng() * Math.PI * 2
    );
  }

  // Dedicated churning foam rings around Stepping Stones, Lighthouse Island & Sea Stacks (~3,000)
  const foamCenters = [
    ...STEPPING_STONES.map((s) => ({ x: s.x, z: s.z, r: s.radius + 0.75, count: 220 })),
    { x: WORLD_LANDMARKS.lighthouseIsland.x, z: WORLD_LANDMARKS.lighthouseIsland.z, r: WORLD_LANDMARKS.lighthouseIsland.radius + 1.1, count: 900 },
    ...SEA_STACKS.map((s) => ({ x: s.x, z: s.z, r: s.radius + 0.9, count: 250 })),
  ];
  for (const fc of foamCenters) {
    for (let i = 0; i < fc.count; i++) {
      const a = rng() * Math.PI * 2;
      const rad = fc.r + (rng() - 0.35) * 2.2;
      const x = fc.x + Math.cos(a) * rad;
      const z = fc.z + Math.sin(a) * rad;
      if (sampleTerrainHeight(x, z) > 0.85) continue;

      // Tangential foam curl hugging the rocks
      const tx = -Math.sin(a);
      const tz = Math.cos(a);
      acc.push(
        x, 0.16 + rng() * 0.34, z,
        tx, 0.08, tz,
        Math.cos(a) * 0.25, 0.96, Math.sin(a) * 0.25,
        1.15 + rng() * 1.45, 0.38 + rng() * 0.38, 0.22,
        3,
        0.55 + rng() * 0.45,
        rng() * 2 - 1,
        rng() * Math.PI * 2
      );
    }
  }

  // =========================================================================
  // 3. COASTAL CLIFFSIDE, ROCKY LEDGES, STEPPING STONES & MEADOW (~23,500)
  // =========================================================================
  let landPlaced = 0;
  attempts = 0;
  while (landPlaced < 20500 && attempts < 68000) {
    attempts++;
    const x = -42 + rng() * 88;
    const z = -34 + rng() * 82;
    const h = sampleTerrainHeight(x, z);
    if (h < -0.2) continue;

    sampleTerrainNormal(x, z, tmpN);
    const slope = tmpN.y;
    const isCliff = slope < 0.82 || h < 3.8;

    if (isCliff) {
      // Dramatic vertical/diagonal geological strata palette-knife strokes on cliff faces
      const horizT = tmpT.set(-tmpN.z, 0, tmpN.x);
      if (horizT.lengthSq() < 1e-4) horizT.set(1, 0, 0);
      horizT.normalize();
      // Mix between vertical cliff fracture & diagonal strata
      const strataTilt = (rng() < 0.55 ? 0.72 : 0.28) * (rng() < 0.5 ? 1 : -1);
      tmpT.set(
        horizT.x * (1 - Math.abs(strataTilt)),
        strataTilt,
        horizT.z * (1 - Math.abs(strataTilt))
      ).normalize();

      const len = 1.05 + rng() * 1.45;
      const wid = 0.45 + rng() * 0.55;
      const litTone = Math.max(0, Math.min(1, 0.32 + tmpN.y * 0.42 + tmpN.z * 0.22 + (rng() - 0.5) * 0.26));

      acc.push(
        x + tmpN.x * 0.14, h + tmpN.y * 0.14, z + tmpN.z * 0.14,
        tmpT.x, tmpT.y, tmpT.z,
        tmpN.x, tmpN.y, tmpN.z,
        len, wid, 0.24,
        4, // Cliff rock
        litTone,
        rng() * 2 - 1,
        rng() * Math.PI * 2
      );
    } else {
      // Headland meadow / coastal path strokes following terrain flow
      const flowA = fbm2D(x * 0.08, z * 0.08, 2) * 3.14;
      tmpT.set(Math.cos(flowA), 0, Math.sin(flowA));
      tmpT.addScaledVector(tmpN, -tmpT.dot(tmpN)).normalize();

      const len = 0.95 + rng() * 1.2;
      const wid = 0.38 + rng() * 0.42;

      acc.push(
        x, h + 0.12 + rng() * 0.08, z,
        tmpT.x, tmpT.y, tmpT.z,
        tmpN.x, tmpN.y, tmpN.z,
        len, wid, 0.18,
        5, // Meadow
        0.25 + rng() * 0.65,
        rng() * 2 - 1,
        rng() * Math.PI * 2
      );
    }
    landPlaced++;
  }

  // Dedicated dense impasto strokes wrapping the 5 Cliff Stepping Stones (~3,000)
  for (const stone of STEPPING_STONES) {
    for (let i = 0; i < 600; i++) {
      const isTop = rng() < 0.42;
      if (isTop) {
        const a = rng() * Math.PI * 2;
        const r = Math.sqrt(rng()) * stone.radius * 0.96;
        const dx = Math.cos(a) * r;
        const dz = Math.sin(a) * r;
        const y = stone.topY + dx * stone.tiltX + dz * stone.tiltZ + 0.06;
        acc.push(
          stone.x + dx, y, stone.z + dz,
          -Math.sin(a), 0.0, Math.cos(a),
          -stone.tiltX, 1.0, -stone.tiltZ,
          0.75 + rng() * 0.65, 0.32 + rng() * 0.28, 0.15,
          4,
          0.62 + rng() * 0.34,
          rng() * 2 - 1,
          rng() * Math.PI * 2
        );
      } else {
        // Sea-carved basalt pillar sides plunging into the turquoise surf
        const a = rng() * Math.PI * 2;
        const tH = rng();
        const y = -0.3 + tH * (stone.topY + 0.25);
        const rad = stone.radius * (1.28 - tH * 0.32) + (rng() - 0.5) * 0.18;
        const nx = Math.cos(a);
        const nz = Math.sin(a);
        acc.push(
          stone.x + nx * rad, y, stone.z + nz * rad,
          -nz * 0.3, 0.95, nx * 0.3,
          nx, 0.22, nz,
          0.95 + rng() * 0.85, 0.38 + rng() * 0.34, 0.22,
          4,
          0.18 + tH * 0.55 + rng() * 0.18,
          rng() * 2 - 1,
          rng() * Math.PI * 2
        );
      }
    }
  }

  // =========================================================================
  // 4. SWAYING GOLDEN WHEAT FIELD (~25,000 GPU-instanced brushstroke stalks)
  // =========================================================================
  let wheatPlaced = 0;
  attempts = 0;
  while (wheatPlaced < 25000 && attempts < 140000) {
    attempts++;
    const x = -25 + rng() * 34;
    const z = -19 + rng() * 36;
    const density = sampleWheatDensity(x, z);
    if (density <= 0.02 || rng() > density) continue;

    const groundY = sampleTerrainHeight(x, z);
    const stalkLen = 0.88 + rng() * 0.88;
    const stalkWid = 0.16 + rng() * 0.18;

    // Arch slightly along coastal breeze direction
    const leanA = 0.42 + fbm2D(x * 0.12, z * 0.12, 2) * 0.65 + (rng() - 0.5) * 0.45;
    const tilt = 0.24 + rng() * 0.24;
    const tx = Math.cos(leanA) * tilt;
    const ty = 1.0;
    const tz = Math.sin(leanA) * tilt;
    const tLen = Math.hypot(tx, ty, tz);

    // Random facing normal around the stalk so wheat looks lush from every 360° camera angle
    const faceA = rng() * Math.PI * 2;
    const nx = Math.cos(faceA);
    const nz = Math.sin(faceA);

    acc.push(
      x, groundY + stalkLen * 0.46, z,
      tx / tLen, ty / tLen, tz / tLen,
      nx, 0.32, nz,
      stalkLen, stalkWid, 0.2,
      6, // Golden wheat
      0.22 + rng() * 0.78,
      rng() * 2 - 1,
      rng() * Math.PI * 2
    );
    wheatPlaced++;
  }

  // =========================================================================
  // 5. 9 GNARLED VAN GOGH CYPRESS TREES (~12,000 spiraling flame strokes)
  // =========================================================================
  const strokesPerCypress = Math.floor(12000 / CYPRESS_TREES.length);
  for (const tree of CYPRESS_TREES) {
    const baseY = sampleTerrainHeight(tree.x, tree.z) - 0.3;
    for (let i = 0; i < strokesPerCypress; i++) {
      // Flame profile: narrow base, lush lower-mid belly, tapering twisting flame tip
      const hFrac = Math.pow(rng(), 0.92);
      const y = baseY + 0.6 + hFrac * tree.height;
      const profile = Math.sin(Math.pow(hFrac, 0.62) * Math.PI) * (1.0 - hFrac * 0.22) + 0.12 * (1 - hFrac);
      const swirlAngle = rng() * Math.PI * 2;
      const shellR = tree.radius * profile * (0.55 + rng() * 0.58);

      // Subtle Van Gogh S-bend along the cypress spine
      const bendX = Math.sin(hFrac * Math.PI * 1.4 + tree.seed) * 0.55 + hFrac * tree.leanX * tree.height;
      const bendZ = Math.cos(hFrac * Math.PI * 1.2 + tree.seed) * 0.45 + hFrac * tree.leanZ * tree.height;

      const cx = tree.x + bendX + Math.cos(swirlAngle) * shellR;
      const cz = tree.z + bendZ + Math.sin(swirlAngle) * shellR;

      // Upward spiraling flame tangent!
      const tx = -Math.sin(swirlAngle) * 0.52 + Math.cos(swirlAngle) * 0.18;
      const ty = 0.92;
      const tz = Math.cos(swirlAngle) * 0.52 + Math.sin(swirlAngle) * 0.18;

      const nx = Math.cos(swirlAngle);
      const nz = Math.sin(swirlAngle);

      const len = 0.85 + (1 - hFrac * 0.45) * 0.85 + rng() * 0.45;
      const wid = 0.28 + rng() * 0.28;
      const tone = Math.max(0, Math.min(1, hFrac * 0.45 + (rng() * 0.55) + (nx * 0.2 + nz * 0.2)));

      acc.push(
        cx, y, cz,
        tx, ty, tz,
        nx, 0.28, nz,
        len, wid, 0.22,
        7, // Cypress flame
        tone,
        rng() * 2 - 1,
        rng() * Math.PI * 2
      );
    }
  }

  // =========================================================================
  // 6. STONE WINDMILL, CLIFF-EDGE LIGHTHOUSE & COASTAL STONE WALL (~8,000)
  // =========================================================================
  // 6A. Stone Windmill Tower & Conical Cap (~3,200 strokes)
  const wm = WORLD_LANDMARKS.windmill;
  const wmBaseY = sampleTerrainHeight(wm.x, wm.z) - 0.35;
  for (let i = 0; i < 2450; i++) {
    const hFrac = rng();
    const y = wmBaseY + hFrac * (wm.height * 0.78);
    const r = wm.baseRadius * (1.0 - hFrac * 0.27) + 0.12;
    const a = rng() * Math.PI * 2;
    const nx = Math.cos(a);
    const nz = Math.sin(a);
    // Horizontal masonry course strokes
    acc.push(
      wm.x + nx * r, y, wm.z + nz * r,
      -nz, (rng() - 0.5) * 0.14, nx,
      nx, 0.08, nz,
      0.85 + rng() * 0.65, 0.34 + rng() * 0.24, 0.16,
      8,
      0.32 + rng() * 0.46, // warm weathered limestone
      rng() * 2 - 1,
      rng() * Math.PI * 2
    );
  }
  // Windmill conical wooden/terracotta cap (~750 strokes)
  const capBaseY = wmBaseY + wm.height * 0.77;
  const capH = 3.1;
  const capR = wm.baseRadius * 0.78;
  for (let i = 0; i < 750; i++) {
    const hFrac = rng();
    const y = capBaseY + hFrac * capH;
    const r = capR * (1.0 - hFrac * 0.94) + 0.1;
    const a = rng() * Math.PI * 2;
    const nx = Math.cos(a);
    const nz = Math.sin(a);
    // Sloped roof shingle strokes running down the cone
    acc.push(
      wm.x + nx * r, y, wm.z + nz * r,
      nx * 0.55, -0.82, nz * 0.55,
      nx * 0.78, 0.62, nz * 0.78,
      0.75 + rng() * 0.5, 0.30 + rng() * 0.22, 0.14,
      8,
      rng() < 0.72 ? 0.91 : 0.18, // terracotta/red & dark shingle accent
      rng() * 2 - 1,
      rng() * Math.PI * 2
    );
  }

  // 6B. Cliff-Edge Striped Lighthouse Tower & Dome (~3,600 strokes)
  const lh = WORLD_LANDMARKS.lighthouse;
  const lhBaseY = WORLD_LANDMARKS.lighthouseIsland.topY - 0.25;
  const lhShaftH = lh.height - 2.4;
  for (let i = 0; i < 3000; i++) {
    const hFrac = rng();
    const y = lhBaseY + hFrac * lhShaftH;
    const r = lh.baseRadius * (1.0 - hFrac * 0.34) + 0.12;
    const a = rng() * Math.PI * 2;
    const nx = Math.cos(a);
    const nz = Math.sin(a);

    // Classic 5 alternating cream & vermilion coastal lighthouse bands
    const bandIdx = Math.floor(hFrac * 5.0);
    const isRedBand = bandIdx % 2 === 1;

    acc.push(
      lh.x + nx * r, y, lh.z + nz * r,
      -nz, (rng() - 0.5) * 0.1, nx,
      nx, 0.06, nz,
      0.92 + rng() * 0.62, 0.36 + rng() * 0.24, 0.16,
      8,
      isRedBand ? 0.92 : 0.68 + rng() * 0.14,
      rng() * 2 - 1,
      rng() * Math.PI * 2
    );
  }
  // Lighthouse lantern gallery + dome (~600 strokes)
  const domeBaseY = lhBaseY + lhShaftH + 2.25;
  for (let i = 0; i < 600; i++) {
    const isGallery = rng() < 0.45;
    const a = rng() * Math.PI * 2;
    const nx = Math.cos(a);
    const nz = Math.sin(a);
    if (isGallery) {
      const r = lh.baseRadius * 0.84;
      acc.push(
        lh.x + nx * r, lhBaseY + lhShaftH + (rng() - 0.3) * 0.7, lh.z + nz * r,
        -nz, 0.0, nx,
        nx, 0.35, nz,
        0.7 + rng() * 0.4, 0.28 + rng() * 0.2, 0.14,
        8,
        0.16, // dark iron/stone gallery ring
        rng() * 2 - 1,
        rng() * Math.PI * 2
      );
    } else {
      const phi = rng() * Math.PI * 0.48;
      const r = lh.baseRadius * 0.72 * Math.cos(phi);
      const y = domeBaseY + Math.sin(phi) * 1.9;
      acc.push(
        lh.x + nx * r, y, lh.z + nz * r,
        -nz, 0.0, nx,
        nx * Math.cos(phi), Math.sin(phi), nz * Math.cos(phi),
        0.65 + rng() * 0.4, 0.28 + rng() * 0.2, 0.14,
        8,
        0.92, // vermilion dome cap
        rng() * 2 - 1,
        rng() * Math.PI * 2
      );
    }
  }

  // 6C. Dry-Stone Coastal Wall along the Headland Overlook (~1,200 strokes)
  const wallPts: [number, number][] = [
    [-8.5, 11.0],
    [-4.5, 10.6],
    [-0.5, 10.3],
    [3.0, 10.7],
  ];
  for (let s = 0; s < wallPts.length - 1; s++) {
    const [ax, az] = wallPts[s];
    const [bx, bz] = wallPts[s + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const segLen = Math.hypot(dx, dz);
    const tx = dx / segLen;
    const tz = dz / segLen;
    const nx0 = -tz;
    const nz0 = tx;
    for (let i = 0; i < 400; i++) {
      const t = rng();
      const x = ax + dx * t + (rng() - 0.5) * 0.45;
      const z = az + dz * t + (rng() - 0.5) * 0.45;
      const gy = sampleTerrainHeight(x, z);
      const side = rng() < 0.5 ? 1 : -1;
      const wy = gy + 0.12 + rng() * 0.92;
      acc.push(
        x + nx0 * side * 0.28, wy, z + nz0 * side * 0.28,
        tx, (rng() - 0.5) * 0.12, tz,
        nx0 * side, 0.42, nz0 * side,
        0.68 + rng() * 0.42, 0.26 + rng() * 0.2, 0.14,
        8,
        0.34 + rng() * 0.42,
        rng() * 2 - 1,
        rng() * Math.PI * 2
      );
    }
  }

  // =========================================================================
  // 7. AIRBORNE DRIFTING PETALS / SNOWFLAKES / FIREFLY STAR-MOTES (~2,400)
  // =========================================================================
  for (let i = 0; i < 2400; i++) {
    const x = -34 + rng() * 74;
    const z = -24 + rng() * 66;
    const y = 3.2 + rng() * 18.0;
    const a = rng() * Math.PI * 2;
    acc.push(
      x, y, z,
      Math.cos(a), (rng() - 0.5) * 0.4, Math.sin(a),
      -Math.sin(a), 0.7, Math.cos(a),
      0.13 + rng() * 0.14, 0.08 + rng() * 0.08, 0.06,
      9, // Airborne petals / snow / motes
      rng(),
      rng() * 2 - 1,
      rng() * Math.PI * 2
    );
  }

  // Shuffle uniformly so dynamic Stroke Density slider scales all layers seamlessly
  acc.shuffle(rng);
  const worldGeometry = acc.toGeometry();
  const worldMesh = new THREE.Mesh(worldGeometry, material);
  worldMesh.frustumCulled = false;

  // =========================================================================
  // 8. ROTATING WINDMILL SAIL BLADE BRUSHSTROKES (1,400 local-space strokes)
  // =========================================================================
  const sailAcc = new StrokeAccumulator(1500);
  const bladeLen = 6.2;
  for (let b = 0; b < 4; b++) {
    const bladeAng = (b * Math.PI) / 2;
    const bx = Math.cos(bladeAng);
    const by = Math.sin(bladeAng);
    const px = -by;
    const py = bx;

    for (let i = 0; i < 350; i++) {
      const rFrac = 0.14 + rng() * 0.86;
      const dist = rFrac * bladeLen;
      const isSpar = rng() < 0.22;
      const lateral = isSpar ? (rng() - 0.5) * 0.2 : 0.12 + rng() * 1.15;
      const cx = bx * dist + px * lateral;
      const cy = by * dist + py * lateral;
      const cz = (rng() - 0.5) * 0.12;

      sailAcc.push(
        cx, cy, cz,
        isSpar ? bx : px, isSpar ? by : py, 0.0,
        0.0, 0.0, 1.0,
        isSpar ? 0.75 + rng() * 0.45 : 0.65 + rng() * 0.45,
        isSpar ? 0.22 + rng() * 0.12 : 0.34 + rng() * 0.22,
        0.12,
        8,
        isSpar ? 0.16 : 0.72 + rng() * 0.1, // dark wood spar + warm cream linen sail
        rng() * 2 - 1,
        rng() * Math.PI * 2
      );
    }
  }

  sailAcc.shuffle(rng);
  const sailGeometry = sailAcc.toGeometry();
  const sailMesh = new THREE.Mesh(sailGeometry, material);
  sailMesh.frustumCulled = false;

  return {
    worldMesh,
    worldGeometry,
    sailMesh,
    sailGeometry,
    worldCount: acc.count,
    sailCount: sailAcc.count,
    totalCount: acc.count + sailAcc.count,
  };
}
