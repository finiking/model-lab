import * as THREE from 'three';
import {
  createBarkTextures,
  createBluestoneTextures,
  createFoliageClusterTextures,
  createMistPuffTexture,
} from './textures';
import { brookCenterX, brookHalfWidth, brookWaterY, getTerrainHeight, SITES } from './terrain';
import { MoodConfig } from './types';

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Smooth high-detail ruffled multi-lobe foliage bough cluster (NEVER a blocky low-poly ball!)
 */
function createOrganicBoughGeometry(seed: number, flatness = 0.42): THREE.BufferGeometry {
  // Smooth subdivision 2 (320 tris/cluster) + high-res dappled foliage normal map => painterly beauty + fast GPU budget!
  const geo = new THREE.IcosahedronGeometry(1.0, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const lobe =
      0.86 +
      0.2 * Math.sin(a * 5.0 + seed) +
      0.12 * Math.cos(a * 3.0 - seed * 1.7 + y * 2.5) +
      0.08 * Math.sin(x * 7.2 + z * 6.4 + seed);
    const r = lobe;
    const ny = y > 0 ? y * flatness * 1.12 : y * flatness * 0.6;
    pos.setXYZ(i, x * r, ny, z * r);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted graceful gnarled multi-branch tree trunk (slender classical maple & ancient pine silhouette)
 */
function createGnarledTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const mainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.55, 0),
    new THREE.Vector3(0.08, 0.85, 0.05),
    new THREE.Vector3(-0.1, 2.0, -0.06),
    new THREE.Vector3(0.04, 3.05, 0.04),
  ]);
  const mainGeo = new THREE.TubeGeometry(mainCurve, 10, 0.145, 7, false);
  const mPos = mainGeo.attributes.position;
  for (let i = 0; i < mPos.count; i++) {
    const y = mPos.getY(i);
    const t = Math.max(0, Math.min(1, (y + 0.55) / 3.6));
    const scale = 1.42 - t * 0.88;
    const pt = mainCurve.getPoint(t);
    mPos.setX(i, pt.x + (mPos.getX(i) - pt.x) * scale);
    mPos.setZ(i, pt.z + (mPos.getZ(i) - pt.z) * scale);
  }
  parts.push(mainGeo);

  const branchSpecs = [
    [new THREE.Vector3(-0.04, 1.85, 0), new THREE.Vector3(0.68, 2.58, 0.45), new THREE.Vector3(1.28, 3.08, 0.82)],
    [new THREE.Vector3(-0.06, 2.08, -0.02), new THREE.Vector3(-0.74, 2.78, 0.36), new THREE.Vector3(-1.32, 3.22, 0.62)],
    [new THREE.Vector3(0.02, 2.25, -0.04), new THREE.Vector3(0.18, 2.98, -0.82), new THREE.Vector3(0.32, 3.45, -1.38)],
  ];
  for (const pts of branchSpecs) {
    const bCurve = new THREE.CatmullRomCurve3(pts);
    const bGeo = new THREE.TubeGeometry(bCurve, 6, 0.064, 5, false);
    parts.push(bGeo);
  }

  return mergeGeometriesSimple(parts);
}

function mergeGeometriesSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geos) {
    g.computeVertexNormals();
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      positions[(vOffset + i) * 3] = p.getX(i);
      positions[(vOffset + i) * 3 + 1] = p.getY(i);
      positions[(vOffset + i) * 3 + 2] = p.getZ(i);
      normals[(vOffset + i) * 3] = n.getX(i);
      normals[(vOffset + i) * 3 + 1] = n.getY(i);
      normals[(vOffset + i) * 3 + 2] = n.getZ(i);
      if (u) {
        uvs[(vOffset + i) * 2] = u.getX(i);
        uvs[(vOffset + i) * 2 + 1] = u.getY(i);
      }
    }
    if (g.index) {
      const idx = g.index;
      for (let i = 0; i < idx.count; i++) {
        indices[iOffset + i] = idx.getX(i) + vOffset;
      }
      iOffset += idx.count;
    } else {
      for (let i = 0; i < p.count; i++) {
        indices[iOffset + i] = vOffset + i;
      }
      iOffset += p.count;
    }
    vOffset += p.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

/**
 * Smooth eroded stratified Mount Langya limestone boulder geometry (never harsh dark polygons)
 */
function createLimestoneRockGeometry(seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.0, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const strata = 0.08 * Math.sin(y * 7.5 + seed);
    const n1 = Math.sin(x * 2.8 + seed) * Math.cos(z * 2.5 - seed);
    const n2 = Math.cos(y * 3.8 + x * 1.9 + seed * 1.6);
    const s = 0.84 + 0.18 * n1 + 0.1 * n2 + strata;
    pos.setXYZ(i, x * s * 1.28, y * s * 0.72, z * s * 1.08);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Delicate curved autumn maple leaf silhouette geometry
 */
function createMapleLeafGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.11);
  shape.lineTo(0.04, -0.03);
  shape.lineTo(0.13, -0.04);
  shape.lineTo(0.07, 0.025);
  shape.lineTo(0.11, 0.1);
  shape.lineTo(0.03, 0.065);
  shape.lineTo(0.0, 0.15);
  shape.lineTo(-0.03, 0.065);
  shape.lineTo(-0.11, 0.1);
  shape.lineTo(-0.07, 0.025);
  shape.lineTo(-0.13, -0.04);
  shape.lineTo(-0.04, -0.03);
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, (x * x + y * y) * 1.4);
  }
  geo.computeVertexNormals();
  return geo;
}

export interface EnvironmentSystem {
  group: THREE.Group;
  mistMaterials: THREE.ShaderMaterial[];
  updateMood: (mood: MoodConfig) => void;
  update: (
    time: number,
    dt: number,
    dragonHeadPos: THREE.Vector3,
    descentBoost: number,
    cameraPos: THREE.Vector3
  ) => void;
}

export function createMountLangyaEnvironment(): EnvironmentSystem {
  const group = new THREE.Group();
  group.name = 'MountLangyaEnvironment';
  const rng = seededRng(20261229);

  // ============================================================================
  // 1. PAINTERLY AUTUMN MAPLE, GOLDEN GINKGO & ANCIENT VALLEY PINE FOREST (~360 trees)
  // ============================================================================
  const barkTex = createBarkTextures();
  const foliageTex = createFoliageClusterTextures();

  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkTex.map,
    normalMap: barkTex.normalMap,
    roughnessMap: barkTex.roughnessMap,
    roughness: 0.9,
  });

  const mapleCanopyMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: foliageTex.map,
    normalMap: foliageTex.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.8,
    metalness: 0.02,
  });

  const pineCanopyMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: foliageTex.map,
    normalMap: foliageTex.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.86,
    metalness: 0.02,
  });

  interface TreeSlot {
    x: number;
    y: number;
    z: number;
    scale: number;
    yaw: number;
    tiltX: number;
    tiltZ: number;
    isPine: boolean;
    paletteIdx: number;
  }

  const trees: TreeSlot[] = [];

  // Hand-curated heroic framing crimson maples, golden ginkgos & ancient Song pines (100% unobstructed sightlines!)
  const heroTrees: Array<{ x: number; z: number; scale: number; isPine: boolean; paletteIdx: number }> = [
    // Blazing scarlet & crimson maples framing Zuiweng Pavilion left & back-left
    { x: -13.2, z: -2.6, scale: 1.54, isPine: false, paletteIdx: 0 },
    { x: -11.6, z: 4.2, scale: 1.4, isPine: false, paletteIdx: 1 },
    { x: -9.2, z: -9.8, scale: 1.48, isPine: false, paletteIdx: 2 },
    { x: -18.5, z: -5.2, scale: 1.72, isPine: false, paletteIdx: 0 },
    // Golden ginkgo & ancient pine framing Two-Worthy Hall
    { x: -21.2, z: -12.6, scale: 1.82, isPine: false, paletteIdx: 3 },
    { x: -12.6, z: -19.0, scale: 1.65, isPine: true, paletteIdx: 4 },
    // East amphitheater maples & gnarled valley pines framing Stele Pavilion & right-side brook!
    { x: 14.5, z: 3.4, scale: 1.48, isPine: false, paletteIdx: 1 },
    { x: 17.6, z: -2.4, scale: 1.6, isPine: false, paletteIdx: 0 },
    { x: 17.8, z: -9.6, scale: 1.7, isPine: true, paletteIdx: 4 },
    { x: 10.6, z: -14.2, scale: 1.5, isPine: false, paletteIdx: 3 },
    { x: 16.5, z: 11.2, scale: 1.46, isPine: false, paletteIdx: 2 },
    // Poetic far-left & far-right valley borders (leaving entire center valley & dragon 100% open!)
    { x: -11.4, z: 14.4, scale: 1.52, isPine: false, paletteIdx: 0 },
    { x: -16.2, z: 19.2, scale: 1.68, isPine: false, paletteIdx: 1 },
    { x: 22.8, z: 17.2, scale: 1.62, isPine: true, paletteIdx: 4 },
    { x: 24.5, z: 7.5, scale: 1.75, isPine: false, paletteIdx: 0 },
  ];

  for (const ht of heroTrees) {
    trees.push({
      x: ht.x,
      y: getTerrainHeight(ht.x, ht.z) - 0.2,
      z: ht.z,
      scale: ht.scale,
      yaw: rng() * Math.PI * 2,
      tiltX: (rng() - 0.5) * 0.1,
      tiltZ: (rng() - 0.5) * 0.1,
      isPine: ht.isPine,
      paletteIdx: ht.paletteIdx,
    });
  }

  // Procedural valley forest carpeting both wide Mount Langya autumn ridges (~345 more trees)
  let attempts = 0;
  while (trees.length < 360 && attempts < 2800) {
    attempts++;
    const x = (rng() * 2 - 1) * 102;
    const z = -92 + rng() * 148;

    const bx = brookCenterX(z);
    const hw = brookHalfWidth(z);
    // Keep clear of Niangquan brook & immediate mossy banks
    if (Math.abs(x - bx) < hw + 3.0) continue;

    // Keep clear of architectural complexes
    if (Math.hypot(x - SITES.pavilion.x, z - SITES.pavilion.z) < 6.8) continue;
    if (Math.hypot(x - SITES.hall.x, z - SITES.hall.z) < 7.8) continue;
    if (Math.hypot(x - SITES.stele.x, z - SITES.stele.z) < 5.4) continue;
    if (Math.hypot(x - SITES.bridge.x, z - SITES.bridge.z) < 6.8) continue;

    // Preserve wide unobstructed amphitheater sightline for View 1 (Hero), View 2 (Bridge) & View 3 (CloseUp)!
    if (z > -2 && z < 34 && x > -7.5 && x < 20.5) continue;

    // Preserve Dragon hovering & soaring corridor above central valley
    if (z > -18 && z < 10 && x > -3.0 && x < 9.5) continue;

    const y = getTerrainHeight(x, z);
    if (y > 46 || y < -3) continue;

    let tooClose = false;
    for (let k = Math.max(0, trees.length - 90); k < trees.length; k++) {
      if (Math.hypot(trees[k].x - x, trees[k].z - z) < 3.6) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const distFromCenter = Math.hypot(x, z + 10);
    const isPine = rng() < (y > 16 ? 0.42 : 0.24);
    const scale = (0.98 + rng() * 0.9) * (distFromCenter > 44 ? 1.25 : 1.0);
    const paletteIdx = isPine ? 4 + Math.floor(rng() * 2) : Math.floor(rng() * 4);

    trees.push({
      x,
      y: y - 0.22,
      z,
      scale,
      yaw: rng() * Math.PI * 2,
      tiltX: (rng() - 0.5) * 0.12,
      tiltZ: (rng() - 0.5) * 0.12,
      isPine,
      paletteIdx,
    });
  }

  const trunkGeo = createGnarledTrunkGeometry();
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, trees.length);
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;

  const mapleBoughGeo = createOrganicBoughGeometry(1.7, 0.42);
  const pineBoughGeo = createOrganicBoughGeometry(4.3, 0.32);

  const mapleTrees = trees.filter((t) => !t.isPine);
  const pineTrees = trees.filter((t) => t.isPine);

  const mapleClusterInst = new THREE.InstancedMesh(mapleBoughGeo, mapleCanopyMat, mapleTrees.length * 4);
  mapleClusterInst.castShadow = true;
  mapleClusterInst.receiveShadow = true;

  const pineClusterInst = new THREE.InstancedMesh(pineBoughGeo, pineCanopyMat, pineTrees.length * 3);
  pineClusterInst.castShadow = true;
  pineClusterInst.receiveShadow = true;

  const autumnPalette = [
    new THREE.Color('#b6201a'), // deep Langya crimson maple
    new THREE.Color('#da4722'), // fiery vermilion maple
    new THREE.Color('#df7c24'), // warm burnt-amber maple
    new THREE.Color('#e5b43c'), // ancient golden ginkgo
    new THREE.Color('#1e4236'), // dark Song valley pine
    new THREE.Color('#2c5442'), // emerald ridge pine
  ];

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  trees.forEach((t, idx) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(t.tiltX, t.yaw, t.tiltZ);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
  });
  trunkInst.instanceMatrix.needsUpdate = true;

  const mapleOffsets: [number, number, number, number][] = [
    [0.0, 3.68, 0.0, 1.88],
    [1.18, 3.18, 0.72, 1.52],
    [-1.2, 3.28, 0.56, 1.48],
    [0.24, 3.48, -1.16, 1.55],
  ];
  let mIdx = 0;
  for (const t of mapleTrees) {
    const baseCol = autumnPalette[t.paletteIdx];
    const cosY = Math.cos(t.yaw);
    const sinY = Math.sin(t.yaw);
    for (let c = 0; c < 4; c++) {
      const [ox, oy, oz, rScale] = mapleOffsets[c];
      const rx = (ox * cosY - oz * sinY) * t.scale;
      const rz = (ox * sinY + oz * cosY) * t.scale;
      dummy.position.set(t.x + rx, t.y + oy * t.scale, t.z + rz);
      dummy.rotation.set((rng() - 0.5) * 0.25, t.yaw + c * 1.4, (rng() - 0.5) * 0.25);
      dummy.scale.set(
        rScale * t.scale * (0.94 + rng() * 0.22),
        rScale * t.scale * (0.86 + rng() * 0.24),
        rScale * t.scale * (0.94 + rng() * 0.22)
      );
      dummy.updateMatrix();
      mapleClusterInst.setMatrixAt(mIdx, dummy.matrix);

      colorTmp.copy(baseCol);
      colorTmp.offsetHSL((rng() - 0.5) * 0.032, (rng() - 0.5) * 0.07, (c === 0 ? 0.04 : -0.02) + (rng() - 0.5) * 0.05);
      mapleClusterInst.setColorAt(mIdx, colorTmp);
      mIdx++;
    }
  }
  mapleClusterInst.instanceMatrix.needsUpdate = true;
  if (mapleClusterInst.instanceColor) mapleClusterInst.instanceColor.needsUpdate = true;

  const pineOffsets: [number, number, number, number][] = [
    [0.0, 4.18, 0.0, 1.58],
    [0.98, 3.28, 0.56, 1.68],
    [-0.88, 2.78, -0.62, 1.76],
  ];
  let pIdx = 0;
  for (const t of pineTrees) {
    const baseCol = autumnPalette[t.paletteIdx];
    const cosY = Math.cos(t.yaw);
    const sinY = Math.sin(t.yaw);
    for (let c = 0; c < 3; c++) {
      const [ox, oy, oz, rScale] = pineOffsets[c];
      const rx = (ox * cosY - oz * sinY) * t.scale;
      const rz = (ox * sinY + oz * cosY) * t.scale;
      dummy.position.set(t.x + rx, t.y + oy * t.scale, t.z + rz);
      dummy.rotation.set(0, t.yaw + c * 2.1, 0);
      dummy.scale.set(rScale * t.scale, rScale * t.scale * 0.85, rScale * t.scale);
      dummy.updateMatrix();
      pineClusterInst.setMatrixAt(pIdx, dummy.matrix);

      colorTmp.copy(baseCol);
      colorTmp.offsetHSL(0, 0, (c === 0 ? 0.03 : -0.02) + (rng() - 0.5) * 0.04);
      pineClusterInst.setColorAt(pIdx, colorTmp);
      pIdx++;
    }
  }
  pineClusterInst.instanceMatrix.needsUpdate = true;
  if (pineClusterInst.instanceColor) pineClusterInst.instanceColor.needsUpdate = true;

  group.add(trunkInst, mapleClusterInst, pineClusterInst);

  // ============================================================================
  // 2. ERODED MOSSY LIMESTONE BOULDERS & BROOK CASCADE ROCKS (~165 rocks)
  // ============================================================================
  const stoneNorm = createBluestoneTextures().normalMap;
  const rockGeo = createLimestoneRockGeometry(3.14);
  const rockMat = new THREE.MeshStandardMaterial({
    color: '#737d80',
    normalMap: stoneNorm,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.88,
    metalness: 0.05,
  });

  interface RockSlot {
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    rx: number;
    ry: number;
    rz: number;
    col: THREE.Color;
  }
  const rocks: RockSlot[] = [];
  const rockColors = [
    new THREE.Color('#5c676b'),
    new THREE.Color('#6f797c'),
    new THREE.Color('#526452'), // mossy stream stone
    new THREE.Color('#7c8486'),
  ];

  // Stream bank & stepped cascade boulders along Niangquan brook (strictly grounded!)
  for (let i = 0; i < 115; i++) {
    const z = -52 + rng() * 100;
    const bx = brookCenterX(z);
    const hw = brookHalfWidth(z);
    const side = rng() > 0.5 ? 1 : -1;
    const inCascade = (z < -12 || (z > 4.2 && z < 7.8)) && rng() < 0.24;
    if (Math.abs(z - SITES.bridge.z) < 2.8) continue;
    const x = inCascade
      ? bx + (rng() * 2 - 1) * hw * 0.55
      : bx + side * (hw * (0.9 + rng() * 0.65));

    if (Math.hypot(x - SITES.pavilion.x, z - SITES.pavilion.z) < 5.2) continue;
    // Never place dark rocks close to CloseUp camera lens!
    if (Math.hypot(x - 2.95, z - 8.2) < 4.5) continue;

    const wy = brookWaterY(z);
    const ty = getTerrainHeight(x, z);
    const s = 0.52 + rng() * 1.25;
    const y = inCascade ? wy - s * 0.25 : Math.min(ty, wy + 0.35) - s * 0.18;

    rocks.push({
      x,
      y,
      z,
      sx: s * (0.9 + rng() * 0.45),
      sy: s * (0.65 + rng() * 0.4),
      sz: s * (0.9 + rng() * 0.45),
      rx: (rng() - 0.5) * 0.3,
      ry: rng() * Math.PI * 2,
      rz: (rng() - 0.5) * 0.3,
      col: rockColors[Math.floor(rng() * rockColors.length)],
    });
  }

  // Craggy hillside Mount Langya limestone outcrops on upper twin slopes
  for (let i = 0; i < 50; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (22 + rng() * 44);
    const z = -68 + rng() * 88;
    if (Math.hypot(x - SITES.hall.x, z - SITES.hall.z) < 8.5) continue;
    if (Math.hypot(x - SITES.stele.x, z - SITES.stele.z) < 6.5) continue;
    const y = getTerrainHeight(x, z);
    const s = 1.6 + rng() * 3.0;
    rocks.push({
      x,
      y: y - s * 0.35,
      z,
      sx: s * (1.0 + rng() * 0.55),
      sy: s * (0.85 + rng() * 0.55),
      sz: s * (0.9 + rng() * 0.5),
      rx: (rng() - 0.5) * 0.3,
      ry: rng() * Math.PI * 2,
      rz: (rng() - 0.5) * 0.3,
      col: rockColors[Math.floor(rng() * rockColors.length)],
    });
  }

  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rocks.length);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  rocks.forEach((r, idx) => {
    dummy.position.set(r.x, r.y, r.z);
    dummy.rotation.set(r.rx, r.ry, r.rz);
    dummy.scale.set(r.sx, r.sy, r.sz);
    dummy.updateMatrix();
    rockInst.setMatrixAt(idx, dummy.matrix);
    rockInst.setColorAt(idx, r.col);
  });
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  group.add(rockInst);

  // ============================================================================
  // 3. MULTI-LAYER VOLUMETRIC MOUNT LANGYA VALLEY MIST (山间烟雾 & 峰间云海)
  // ============================================================================
  const mistMaterials: THREE.ShaderMaterial[] = [];

  const createMistLayerMat = (opacityScale: number, speed: number, freq: number): THREE.ShaderMaterial => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color('#f5eadb') },
        uColorB: { value: new THREE.Color('#d8e4e8') },
        uOpacity: { value: 0.64 * opacityScale },
        uSpeed: { value: speed },
        uFreq: { value: freq },
        uBoost: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        uniform float uSpeed;
        uniform float uFreq;
        uniform float uBoost;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p = p * 2.04 + vec2(2.3, 1.9);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 centered = vUv * 2.0 - 1.0;
          float radial = 1.0 - smoothstep(0.28, 1.0, length(centered));

          vec2 drift1 = vec2(uTime * uSpeed * 0.035, uTime * uSpeed * 0.018);
          vec2 drift2 = vec2(-uTime * uSpeed * 0.022, uTime * uSpeed * 0.028);
          float n1 = fbm(vUv * uFreq + drift1);
          float n2 = fbm(vUv * (uFreq * 1.8) + drift2 + vec2(4.2, 1.7));
          float wisps = smoothstep(0.34, 0.84, n1 * 0.65 + n2 * 0.45);

          float camDist = length(cameraPosition - vWorldPos);
          float nearFade = smoothstep(4.5, 13.0, camDist);

          vec3 col = mix(uColorB, uColorA, n1);
          float alpha = radial * wisps * uOpacity * nearFade * (1.0 + uBoost * 0.25);
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    mistMaterials.push(mat);
    return mat;
  };

  const mistVeils: Array<{
    pos: [number, number, number];
    w: number;
    h: number;
    rotX: number;
    rotY: number;
    opacityScale: number;
    speed: number;
    freq: number;
  }> = [
    // Thick swirling Mount Langya twin-peak cloud sea where the dragon emerges!
    { pos: [0.0, 20.5, -46.0], w: 112, h: 64, rotX: -Math.PI / 2 + 0.14, rotY: 0, opacityScale: 0.96, speed: 1.05, freq: 3.1 },
    { pos: [2.0, 14.5, -35.0], w: 92, h: 52, rotX: -Math.PI / 2 + 0.1, rotY: 0.2, opacityScale: 0.86, speed: 1.25, freq: 3.6 },
    { pos: [0.0, 17.5, -52.0], w: 128, h: 42, rotX: -0.16, rotY: 0.04, opacityScale: 0.78, speed: 0.85, freq: 2.8 },
    { pos: [-22.0, 14.0, -34.0], w: 72, h: 32, rotX: -0.22, rotY: 0.35, opacityScale: 0.66, speed: 0.95, freq: 3.3 },
    { pos: [24.0, 14.5, -36.0], w: 74, h: 32, rotX: -0.2, rotY: -0.32, opacityScale: 0.66, speed: 1.1, freq: 3.3 },
    // Soft valley ribbons skimming over upper cascades & mid-valley maple slopes
    { pos: [2.5, 6.8, -21.0], w: 58, h: 36, rotX: -Math.PI / 2, rotY: 0.1, opacityScale: 0.5, speed: 1.35, freq: 4.2 },
    { pos: [1.0, 3.0, -9.5], w: 42, h: 24, rotX: -Math.PI / 2, rotY: -0.12, opacityScale: 0.3, speed: 1.45, freq: 4.8 },
    // Distant mountain saddle cloud sea connecting seamlessly to the 3 Song ridge rings
    { pos: [0.0, 12.5, -80.0], w: 200, h: 96, rotX: -Math.PI / 2 + 0.08, rotY: 0, opacityScale: 0.85, speed: 0.65, freq: 2.3 },
  ];

  for (const mv of mistVeils) {
    const mMat = createMistLayerMat(mv.opacityScale, mv.speed, mv.freq);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(mv.w, mv.h), mMat);
    mesh.position.set(mv.pos[0], mv.pos[1], mv.pos[2]);
    mesh.rotation.set(mv.rotX, mv.rotY, 0);
    mesh.renderOrder = 4;
    group.add(mesh);
  }

  // Billowing volumetric mountain gorge cloud puffs flanking the emerging dragon tail & twin peaks
  const puffTex = createMistPuffTexture();
  const puffMat = new THREE.SpriteMaterial({
    map: puffTex,
    color: new THREE.Color('#f5eadb'),
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  const gorgePuffs: Array<{ sprite: THREE.Sprite; baseX: number; baseY: number; baseZ: number; phase: number; speed: number }> = [];
  for (let i = 0; i < 40; i++) {
    const sp = new THREE.Sprite(puffMat);
    const bx = (rng() * 2 - 1) * 40;
    const bz = -22 - rng() * 42;
    const by = 11.0 + rng() * 16.0;
    const s = 15 + rng() * 20;
    sp.scale.set(s * 1.45, s * 0.78, 1);
    sp.position.set(bx, by, bz);
    sp.renderOrder = 5;
    group.add(sp);
    gorgePuffs.push({
      sprite: sp,
      baseX: bx,
      baseY: by,
      baseZ: bz,
      phase: rng() * Math.PI * 2,
      speed: 0.18 + rng() * 0.22,
    });
  }

  // ============================================================================
  // 4. 460 DRIFTING AUTUMN CRIMSON MAPLE LEAVES (with Camera-Lens Exclusion Bubble!)
  // ============================================================================
  const leafCount = 460;
  const leafGeo = createMapleLeafGeometry();
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.65,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  leafInst.castShadow = false;
  leafInst.receiveShadow = false;

  interface LeafParticle {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    rotX: number;
    rotY: number;
    rotZ: number;
    spinX: number;
    spinY: number;
    scale: number;
    phase: number;
  }

  const leaves: LeafParticle[] = [];
  const leafPalette = [
    new THREE.Color('#cc291f'),
    new THREE.Color('#e64b25'),
    new THREE.Color('#ec8424'),
    new THREE.Color('#f0be3c'),
  ];

  for (let i = 0; i < leafCount; i++) {
    const p: LeafParticle = {
      x: -24 + rng() * 48,
      y: 1.6 + rng() * 17.5,
      z: -26 + rng() * 44,
      vx: 0.24 + rng() * 0.42,
      vy: -(0.34 + rng() * 0.46),
      vz: 0.2 + rng() * 0.38,
      rotX: rng() * Math.PI * 2,
      rotY: rng() * Math.PI * 2,
      rotZ: rng() * Math.PI * 2,
      spinX: (rng() - 0.5) * 3.0,
      spinY: (rng() - 0.5) * 2.6,
      scale: 0.65 + rng() * 0.72,
      phase: rng() * Math.PI * 2,
    };
    leaves.push(p);
    leafInst.setColorAt(i, leafPalette[Math.floor(rng() * leafPalette.length)]);
  }
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  group.add(leafInst);

  let currentMistBaseOpacity = 0.64;

  const updateMood = (mood: MoodConfig) => {
    currentMistBaseOpacity = mood.mistOpacity;
    for (const mat of mistMaterials) {
      mat.uniforms.uColorA.value.set(mood.mistColorA);
      mat.uniforms.uColorB.value.set(mood.mistColorB);
    }
    mistVeils.forEach((mv, idx) => {
      mistMaterials[idx].uniforms.uOpacity.value = mood.mistOpacity * mv.opacityScale;
    });
    puffMat.color.set(mood.mistColorA);
    puffMat.opacity = mood.mistOpacity * 0.52;
  };

  const update = (
    time: number,
    dt: number,
    dragonHeadPos: THREE.Vector3,
    descentBoost: number,
    cameraPos: THREE.Vector3
  ) => {
    for (const mat of mistMaterials) {
      mat.uniforms.uTime.value = time;
      mat.uniforms.uBoost.value = descentBoost;
    }

    for (const gp of gorgePuffs) {
      gp.sprite.position.x = gp.baseX + Math.sin(time * gp.speed + gp.phase) * 3.8;
      gp.sprite.position.y = gp.baseY + Math.cos(time * gp.speed * 0.7 + gp.phase) * 1.15;
    }
    puffMat.opacity = currentMistBaseOpacity * (0.48 + descentBoost * 0.2);

    const clampedDt = Math.min(Math.max(dt, 0), 0.1);
    const vortexCenterX = SITES.pavilion.x * 0.4 + dragonHeadPos.x * 0.6;
    const vortexCenterZ = SITES.pavilion.z * 0.4 + dragonHeadPos.z * 0.6;

    for (let i = 0; i < leafCount; i++) {
      const p = leaves[i];
      const swayX = Math.sin(time * 1.3 + p.phase) * 0.52;
      const swayZ = Math.cos(time * 1.1 + p.phase * 1.3) * 0.42;

      let ax = p.vx + swayX;
      let ay = p.vy;
      let az = p.vz + swayZ;

      if (descentBoost > 0.02) {
        const dx = p.x - vortexCenterX;
        const dz = p.z - vortexCenterZ;
        const r = Math.hypot(dx, dz) + 0.5;
        if (r < 24.0) {
          const strength = (1.0 - r / 24.0) * descentBoost;
          ax += (-dz / r) * 6.0 * strength - (dx / r) * 1.2 * strength;
          az += (dx / r) * 6.0 * strength - (dz / r) * 1.2 * strength;
          ay += 2.2 * strength;
        }
      }

      p.x += ax * clampedDt;
      p.y += ay * clampedDt;
      p.z += az * clampedDt;
      p.rotX += p.spinX * clampedDt * (1.0 + descentBoost * 1.5);
      p.rotY += p.spinY * clampedDt * (1.0 + descentBoost * 1.5);

      const floorY = Math.max(getTerrainHeight(p.x, p.z) + 0.2, brookWaterY(p.z) + 0.15);
      if (p.y < floorY || p.x > 26 || p.x < -26 || p.z > 24 || p.z < -28 || p.y > 23) {
        p.x = -22 + ((i * 7.13 + time * 1.7) % 44);
        p.z = -22 + ((i * 11.37 + time * 1.1) % 40);
        p.y = 12.0 + ((i * 3.91) % 7.5);
      }

      // Camera-lens exclusion bubble (3.8m): NEVER photobomb CloseUp or Hero shots with a giant leaf!
      const camDist = Math.hypot(p.x - cameraPos.x, p.y - cameraPos.y, p.z - cameraPos.z);
      const lensFade = camDist < 4.2 ? 0.0001 : p.scale;

      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.rotX, p.rotY, p.rotZ + Math.sin(time * 2.2 + p.phase) * 0.4);
      dummy.scale.setScalar(lensFade);
      dummy.updateMatrix();
      leafInst.setMatrixAt(i, dummy.matrix);
    }
    leafInst.instanceMatrix.needsUpdate = true;
  };

  return { group, mistMaterials, updateMood, update };
}
