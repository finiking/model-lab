import * as THREE from 'three';
import { PeakSpec, WaterfallSpec } from './types';
import { TextureLibrary } from './textures';
import {
  createCloudSeaMaterial,
  createCrystalMaterial,
  createHorizonMountainMaterial,
  createWaterfallMaterial,
  createYaochiPoolMaterial,
} from './shaders';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x: number, y: number, seed: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2D(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
}

function fbm2D(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2D(x * freq, y * freq, seed + i * 19.3);
    freq *= 2.05;
    amp *= 0.5;
  }
  return sum;
}

export const SEVEN_PEAKS: PeakSpec[] = [
  // 1. Main Immortal Peak (主峰 · 蓬莱紫霄峰)
  {
    id: 'main-peak',
    name: '主峰 · 蓬莱紫霄峰',
    center: [0, 0, -6],
    topY: 14.0,
    bottomY: -17.5,
    radiusX: 16.5,
    radiusZ: 15.0,
    seed: 101,
    crystalCount: 18,
    hasTerrace: true,
    terraceRadiusX: 11.2,
    terraceRadiusZ: 9.2,
    cragPeaks: [
      { dx: -14.2, dz: -9.5, height: 11.8, radius: 4.8 },
      { dx: 14.0, dz: -8.5, height: 10.6, radius: 4.6 },
    ],
  },
  // 2. Foreground Cloud-Step Gate Peak (前峰 · 蓬莱山门峰)
  {
    id: 'gate-peak',
    name: '前峰 · 蓬莱山门峰',
    center: [1.5, 0, 32.5],
    topY: 4.2,
    bottomY: -10.8,
    radiusX: 8.2,
    radiusZ: 7.8,
    seed: 202,
    crystalCount: 10,
    hasTerrace: true,
    terraceRadiusX: 6.4,
    terraceRadiusZ: 6.2,
  },
  // 3. East Sword-Vault Peak (东峰 · 藏剑灵峰)
  {
    id: 'east-pagoda-peak',
    name: '东峰 · 藏剑灵峰',
    center: [31.0, 0, 2.0],
    topY: 11.2,
    bottomY: -14.5,
    radiusX: 9.2,
    radiusZ: 9.0,
    seed: 303,
    crystalCount: 13,
    hasTerrace: true,
    terraceRadiusX: 6.8,
    terraceRadiusZ: 6.6,
    cragPeaks: [{ dx: 6.5, dz: -4.2, height: 6.8, radius: 3.4 }],
  },
  // 4. West Waterfall-Viewing Cliff (西峰 · 观瀑绝壁)
  {
    id: 'west-kiosk-peak',
    name: '西峰 · 观瀑绝壁',
    center: [-28.0, 0, 7.2],
    topY: 9.6,
    bottomY: -14.8,
    radiusX: 9.6,
    radiusZ: 8.6,
    seed: 404,
    crystalCount: 13,
    hasTerrace: true,
    terraceRadiusX: 6.2,
    terraceRadiusZ: 5.4,
    cragPeaks: [{ dx: -4.6, dz: -2.2, height: 9.6, radius: 4.4 }],
  },
  // 5. North-West Guardian Spire (西北护法剑峰)
  {
    id: 'nw-spire',
    name: '西北护法剑峰',
    center: [-36.5, 0, -23.0],
    topY: 26.5,
    bottomY: -15.5,
    radiusX: 8.4,
    radiusZ: 7.8,
    seed: 505,
    crystalCount: 10,
    hasTerrace: false,
    cragPeaks: [{ dx: 3.5, dz: 2.8, height: 4.5, radius: 3.2 }],
  },
  // 6. North-East Guardian Spire (东北青莲灵峰)
  {
    id: 'ne-spire',
    name: '东北青莲灵峰',
    center: [38.0, 0, -21.5],
    topY: 25.0,
    bottomY: -15.0,
    radiusX: 9.0,
    radiusZ: 8.2,
    seed: 606,
    crystalCount: 10,
    hasTerrace: false,
    cragPeaks: [{ dx: -4.4, dz: 3.0, height: 5.6, radius: 3.4 }],
  },
  // 7. South-East Sentinel Isle (东南浮翠仙屿)
  {
    id: 'se-sentinel',
    name: '东南浮翠仙屿',
    center: [26.8, 0, 25.5],
    topY: 8.0,
    bottomY: -9.8,
    radiusX: 6.6,
    radiusZ: 6.2,
    seed: 707,
    crystalCount: 9,
    hasTerrace: true,
    terraceRadiusX: 4.2,
    terraceRadiusZ: 3.8,
    cragPeaks: [{ dx: 3.4, dz: -2.0, height: 6.0, radius: 2.9 }],
  },
];

export interface MistPlumeInstance {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  baseScale: number;
  phase: number;
  speed: number;
  rise: number;
}

export interface TerrainSystem {
  group: THREE.Group;
  cloudMaterials: THREE.ShaderMaterial[];
  waterfallMaterial: THREE.ShaderMaterial;
  poolMaterial: THREE.ShaderMaterial;
  crystalMaterial: THREE.ShaderMaterial;
  horizonMaterials: THREE.ShaderMaterial[];
  mistPlumes: MistPlumeInstance[];
  mistMaterial: THREE.MeshBasicMaterial;
  blossomCanopyMaterial: THREE.MeshStandardMaterial;
  peakCount: number;
  update: (time: number, camera: THREE.Camera, resonance: number) => void;
}

/**
 * Sculpt a luminous Song-dynasty mineral-green karst floating peak mesh with sharp vertical ridges,
 * stepped flat summit terrace (when terraced), and tapered floating underside rock spire!
 */
function buildKarstPeakGeometry(
  topY: number,
  bottomY: number,
  radiusX: number,
  radiusZ: number,
  seed: number,
  hasTerrace: boolean,
  radialSegs = 44,
  heightSegs = 28
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const totalH = topY - bottomY;

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  // Luminous mineral-green painting palette (paired cleanly with bright cliff texture!)
  const colMoss = new THREE.Color('#8ee8c8');      // sunlit malachite emerald terrace moss (石绿)
  const colMineral = new THREE.Color('#58bcb2');   // rich Song blue-green cliff face (石青)
  const colOchre = new THREE.Color('#c8b48c');     // warm sunlit limestone strata ledge (赭石)
  const colDeepTeal = new THREE.Color('#34687a');  // rich cool ink-teal chasm shade (not muddy black!)
  const colVein = new THREE.Color('#4af2ea');      // luminous cyan spirit-vein underside
  const tmpCol = new THREE.Color();

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs;
    const yBase = bottomY + v * totalH;

    let profile: number;
    if (hasTerrace) {
      if (v < 0.72) {
        profile = Math.pow(v / 0.72, 0.88);
      } else {
        const t = (v - 0.72) / 0.28;
        profile = 1.0 - 0.14 * Math.pow(t, 1.8);
      }
    } else {
      if (v < 0.44) {
        profile = Math.pow(v / 0.44, 0.90);
      } else {
        const t = (v - 0.44) / 0.56;
        profile = Math.pow(Math.max(1.0 - t * 0.95, 0.04), 0.76);
      }
    }

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const angle = u * Math.PI * 2;
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);

      // Sharp chiseled vertical karst ridge folds (张家界/千里江山斧劈崖棱)
      const nAngular = fbm2D(ca * 2.2 + 4.0, sa * 2.2 + 4.0, seed, 4);
      const ridgeCrease = Math.abs(Math.sin(angle * 5.0 + nAngular * 3.8 + seed * 0.3));
      const nStrata = fbm2D(ca * 3.6, v * 5.5, seed + 53, 3);
      const stepLedge = Math.sin(v * Math.PI * 8.0 + nAngular * 2.4) * 0.085;

      const radialWarp = 0.66 + ridgeCrease * 0.28 + nAngular * 0.36 + (nStrata - 0.5) * 0.24 + stepLedge;
      const rScale = profile * radialWarp;

      const rx = radiusX * rScale;
      const rz = radiusZ * rScale;

      let y = yBase;
      if (v > 0.96 && hasTerrace) {
        y = topY;
      } else if (v > 0.02 && v < 0.96) {
        y += (nStrata - 0.5) * 1.45;
      }

      positions.push(ca * rx, y, sa * rz);
      uvs.push(u * 2.0, v * 2.0);

      if (v > 0.80) {
        tmpCol.copy(colMineral).lerp(colMoss, (v - 0.80) / 0.20);
      } else if (v > 0.36) {
        tmpCol.copy(colDeepTeal).lerp(colMineral, (v - 0.36) / 0.44);
        if (nStrata > 0.54) tmpCol.lerp(colOchre, Math.min((nStrata - 0.54) * 1.6, 0.58));
      } else {
        tmpCol.copy(colVein).lerp(colDeepTeal, v / 0.36);
      }
      // Subtle highlight along outer sharp ridges so facets pop!
      tmpCol.multiplyScalar(0.86 + ridgeCrease * 0.26);
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }

  const stride = radialSegs + 1;
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const topCenterIdx = positions.length / 3;
  positions.push(0, hasTerrace ? topY : topY + 1.0, 0);
  uvs.push(0.5, 0.5);
  colors.push(colMoss.r, colMoss.g, colMoss.b);

  const topRingStart = heightSegs * stride;
  for (let ix = 0; ix < radialSegs; ix++) {
    indices.push(topRingStart + ix, topRingStart + ix + 1, topCenterIdx);
  }

  const bottomCenterIdx = positions.length / 3;
  positions.push(0, bottomY - 1.4, 0);
  uvs.push(0.5, 0.0);
  colors.push(colVein.r, colVein.g, colVein.b);
  for (let ix = 0; ix < radialSegs; ix++) {
    indices.push(ix + 1, ix, bottomCenterIdx);
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCragMesh(
  radius: number,
  height: number,
  seed: number,
  material: THREE.MeshStandardMaterial
): THREE.Mesh {
  const geo = buildKarstPeakGeometry(height, -height * 0.45, radius, radius * 0.85, seed, false, 22, 14);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Collect transform matrices for glowing cyan-jade spirit-vein crystal spears on a peak's underside
 */
function collectSpiritVeinCrystals(
  outMatrices: THREE.Matrix4[],
  cx: number,
  cz: number,
  bottomY: number,
  topY: number,
  rx: number,
  rz: number,
  count: number,
  seed: number
): void {
  const rand = mulberry32(seed + 888);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    const isCoreRoot = i < 4;
    const angle = (i / Math.max(count - 4, 1)) * Math.PI * 2 + rand() * 0.55;
    const heightFrac = isCoreRoot ? 0.03 + rand() * 0.14 : 0.14 + rand() * 0.34;
    const y = bottomY + heightFrac * (topY - bottomY);
    const radScale = isCoreRoot ? 0.12 + rand() * 0.18 : 0.36 + rand() * 0.36;

    const px = cx + Math.cos(angle) * rx * radScale;
    const pz = cz + Math.sin(angle) * rz * radScale;

    const length = isCoreRoot ? 4.8 + rand() * 4.2 : 2.8 + rand() * 3.4;
    const thick = isCoreRoot ? 0.80 + rand() * 0.55 : 0.48 + rand() * 0.45;

    dummy.position.set(px, y, pz);
    dummy.scale.set(thick, length, thick);

    const tiltOut = isCoreRoot ? 0.14 + rand() * 0.22 : 0.42 + rand() * 0.48;
    dummy.rotation.set(
      Math.sin(angle) * tiltOut,
      rand() * Math.PI * 2,
      -Math.cos(angle) * tiltOut
    );
    dummy.updateMatrix();
    outMatrices.push(dummy.matrix.clone());
  }
}

/**
 * Sculptural gnarled immortal cliff pine (悬崖迎客松) — appends spiky foliage tuft matrices for InstancedMesh!
 */
function buildImmortalPine(
  origin: THREE.Vector3,
  scale: number,
  seed: number,
  leanAngle: number,
  barkMat: THREE.MeshStandardMaterial,
  darkTuftMatrices: THREE.Matrix4[],
  tipTuftMatrices: THREE.Matrix4[]
): THREE.Group {
  const rand = mulberry32(seed);
  const group = new THREE.Group();
  group.position.copy(origin);

  const dirX = Math.cos(leanAngle);
  const dirZ = Math.sin(leanAngle);
  const pts = [
    new THREE.Vector3(0, -0.4 * scale, 0),
    new THREE.Vector3(dirX * 0.5 * scale, 0.85 * scale, dirZ * 0.5 * scale),
    new THREE.Vector3(dirX * 1.45 * scale, 1.75 * scale, dirZ * 1.3 * scale),
    new THREE.Vector3(dirX * 2.35 * scale, 2.55 * scale, dirZ * 2.1 * scale),
    new THREE.Vector3(dirX * 2.85 * scale, 3.15 * scale, dirZ * 2.4 * scale),
  ];
  const trunkCurve = new THREE.CatmullRomCurve3(pts);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 10, 0.20 * scale, 7, false);
  const pos = trunkGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(Math.max(pos.getY(i) / (3.2 * scale), 0), 1);
    const center = trunkCurve.getPoint(t);
    const shrink = 1.0 - t * 0.68;
    pos.setXYZ(
      i,
      center.x + (pos.getX(i) - center.x) * shrink,
      center.y + (pos.getY(i) - center.y) * shrink,
      center.z + (pos.getZ(i) - center.z) * shrink
    );
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, barkMat);
  group.add(trunk);

  const dummy = new THREE.Object3D();
  const branchSpecs = [
    { t: 0.44, ox: -dirZ * 1.25, oy: 0.15, oz: dirX * 1.25, spread: 1.35 },
    { t: 0.65, ox: dirX * 1.15 + dirZ * 0.95, oy: 0.28, oz: dirZ * 1.15 - dirX * 0.95, spread: 1.55 },
    { t: 0.84, ox: dirX * 0.55 - dirZ * 0.85, oy: 0.24, oz: dirZ * 0.55 + dirX * 0.85, spread: 1.25 },
    { t: 1.0, ox: dirX * 0.45, oy: 0.26, oz: dirZ * 0.45, spread: 1.65 },
  ];

  for (const br of branchSpecs) {
    const anchor = trunkCurve.getPoint(br.t);
    const bx = anchor.x + br.ox * scale * 0.75;
    const by = anchor.y + br.oy * scale;
    const bz = anchor.z + br.oz * scale * 0.75;

    const limbCurve = new THREE.LineCurve3(anchor, new THREE.Vector3(bx, by - 0.08 * scale, bz));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(limbCurve, 2, 0.07 * scale, 5, false), barkMat));

    const tufts = 7;
    for (let k = 0; k < tufts; k++) {
      const a = (k / tufts) * Math.PI * 2 + rand() * 0.5;
      const dist = (k === 0 ? 0.0 : 0.42 + rand() * 0.48) * br.spread * scale;
      dummy.position.set(
        origin.x + bx + Math.cos(a) * dist,
        origin.y + by + (k === 0 ? 0.22 : (rand() - 0.3) * 0.18) * scale,
        origin.z + bz + Math.sin(a) * dist
      );
      const s = (0.72 + rand() * 0.48) * scale * (k === 0 ? 1.25 : 0.92);
      dummy.scale.set(s * 1.15, s * 0.72, s * 1.05);
      dummy.rotation.set((rand() - 0.5) * 0.22, rand() * Math.PI, (rand() - 0.5) * 0.22);
      dummy.updateMatrix();
      if (k % 2 === 0) tipTuftMatrices.push(dummy.matrix.clone());
      else darkTuftMatrices.push(dummy.matrix.clone());
    }
  }

  return group;
}

/**
 * Delicate multi-cluster immortal peach-blossom tree (仙桃古树) — appends floret matrices for InstancedMesh!
 */
function buildPeachBlossomTree(
  origin: THREE.Vector3,
  scale: number,
  seed: number,
  barkMat: THREE.MeshStandardMaterial,
  lightFloretMatrices: THREE.Matrix4[],
  deepFloretMatrices: THREE.Matrix4[]
): THREE.Group {
  const rand = mulberry32(seed + 44);
  const group = new THREE.Group();
  group.position.copy(origin);

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.35 * scale, 0),
    new THREE.Vector3(0.28 * scale, 0.85 * scale, -0.18 * scale),
    new THREE.Vector3(-0.14 * scale, 1.85 * scale, 0.25 * scale),
    new THREE.Vector3(0.24 * scale, 2.55 * scale, 0.08 * scale),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 8, 0.17 * scale, 7, false), barkMat);
  group.add(trunk);

  const branchTips = [
    new THREE.Vector3(1.55, 2.85, 0.65),
    new THREE.Vector3(-1.45, 2.65, 0.75),
    new THREE.Vector3(0.85, 3.15, -1.25),
    new THREE.Vector3(-1.15, 2.95, -0.95),
    new THREE.Vector3(0.15, 3.55, 0.15),
  ];

  const dummy = new THREE.Object3D();

  branchTips.forEach((tip, bIdx) => {
    const start = trunkCurve.getPoint(0.55 + (bIdx % 3) * 0.18);
    const scaledTip = tip.clone().multiplyScalar(scale);
    const mid = start.clone().lerp(scaledTip, 0.5).add(new THREE.Vector3(0, 0.25 * scale, 0));
    const bCurve = new THREE.CatmullRomCurve3([start, mid, scaledTip]);
    const limb = new THREE.Mesh(new THREE.TubeGeometry(bCurve, 4, 0.068 * scale, 5, false), barkMat);
    group.add(limb);

    for (let k = 0; k < 7; k++) {
      const along = 0.58 + rand() * 0.42;
      const baseP = bCurve.getPoint(along);
      const ang = rand() * Math.PI * 2;
      const rad = (0.20 + rand() * 0.65) * scale;
      dummy.position.set(
        origin.x + baseP.x + Math.cos(ang) * rad,
        origin.y + baseP.y + (0.05 + rand() * 0.45) * scale,
        origin.z + baseP.z + Math.sin(ang) * rad
      );
      const fs = (0.58 + rand() * 0.58) * scale;
      dummy.scale.set(fs * 1.15, fs * 0.62, fs * 1.05);
      dummy.rotation.set(rand() * 0.5, rand() * Math.PI, rand() * 0.5);
      dummy.updateMatrix();
      if (k % 3 === 0) deepFloretMatrices.push(dummy.matrix.clone());
      else lightFloretMatrices.push(dummy.matrix.clone());
    }
  });

  return group;
}

/**
 * Curved continuous waterfall ribbon geometry seamlessly spilling over cliff lips into the cloud sea
 */
function buildWaterfallRibbonGeometry(spec: WaterfallSpec): THREE.BufferGeometry {
  const points: THREE.Vector3[] = [];
  const dir = new THREE.Vector3(spec.bottom.x - spec.top.x, 0, spec.bottom.z - spec.top.z);
  const horizontalLen = dir.length();
  const outDir = horizontalLen > 0.01 ? dir.clone().normalize() : new THREE.Vector3(0, 0, 1);

  if (spec.mid) {
    const topLip = spec.top.clone().addScaledVector(outDir, spec.archOut * 0.55).add(new THREE.Vector3(0, -0.35, 0));
    const midPre = spec.mid.clone().addScaledVector(outDir, -0.35).add(new THREE.Vector3(0, 0.8, 0));
    const midLip = spec.mid.clone().addScaledVector(outDir, spec.archOut * 0.7).add(new THREE.Vector3(0, -0.5, 0));
    const lowerMid = new THREE.Vector3(
      THREE.MathUtils.lerp(midLip.x, spec.bottom.x, 0.5),
      THREE.MathUtils.lerp(midLip.y, spec.bottom.y, 0.5),
      THREE.MathUtils.lerp(midLip.z, spec.bottom.z, 0.5)
    ).addScaledVector(outDir, 0.45);
    points.push(spec.top, topLip, midPre, spec.mid, midLip, lowerMid, spec.bottom);
  } else {
    const topLip = spec.top.clone().addScaledVector(outDir, spec.archOut).add(new THREE.Vector3(0, -0.6, 0));
    const mid = spec.top.clone().lerp(spec.bottom, 0.45).addScaledVector(outDir, spec.archOut * 0.9);
    points.push(spec.top, topLip, mid, spec.bottom);
  }

  const curve = new THREE.CatmullRomCurve3(points);
  const segsV = 44;
  const segsU = 10;

  const side = new THREE.Vector3(-outDir.z, 0, outDir.x).normalize();

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV;
    const center = curve.getPoint(v);
    const tangent = curve.getTangent(v).normalize();
    const normal = new THREE.Vector3().crossVectors(tangent, side).normalize();
    if (normal.dot(outDir) < 0) normal.negate();

    const halfW = THREE.MathUtils.lerp(spec.widthTop, spec.widthBottom, Math.pow(v, 0.85)) * 0.5;

    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      const offset = (u - 0.5) * 2.0;
      const bow = (1.0 - offset * offset) * 0.35;
      const p = center
        .clone()
        .addScaledVector(side, offset * halfW)
        .addScaledVector(normal, bow);
      positions.push(p.x, p.y, p.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(u, v);
    }
  }

  const stride = segsU + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Emerald Yaochi Spirit Pool nestled on Main Peak mid terrace (山巅瑶池)
 */
function buildYaochiPool(
  parent: THREE.Group,
  poolMat: THREE.ShaderMaterial,
  jadeMat: THREE.MeshStandardMaterial
): void {
  const poolGroup = new THREE.Group();
  poolGroup.position.set(-2.6, 7.66, 4.6);

  const waterGeo = new THREE.CircleGeometry(4.8, 36);
  waterGeo.rotateX(-Math.PI / 2);
  waterGeo.scale(1.18, 1.0, 0.82);
  const water = new THREE.Mesh(waterGeo, poolMat);
  water.position.y = 0.14;
  poolGroup.add(water);

  const rimSegs = 28;
  const curbGeo = new THREE.BoxGeometry(1.15, 0.38, 0.48);
  for (let i = 0; i < rimSegs; i++) {
    const a = (i / rimSegs) * Math.PI * 2;
    if (a > 1.85 && a < 2.65) continue;
    const rx = Math.cos(a) * 5.62;
    const rz = Math.sin(a) * 3.92;
    const curb = new THREE.Mesh(curbGeo, jadeMat);
    curb.position.set(rx, 0.18, rz);
    curb.rotation.y = -a + Math.PI / 2;
    curb.castShadow = true;
    curb.receiveShadow = true;
    poolGroup.add(curb);
  }

  const padMat = new THREE.MeshStandardMaterial({ color: '#2b8868', roughness: 0.55, metalness: 0.05 });
  const petalMat = new THREE.MeshStandardMaterial({
    color: '#ffdce8',
    emissive: '#ff8eb4',
    emissiveIntensity: 0.48,
    roughness: 0.4,
  });
  const padGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.04, 12, 1, false, 0, Math.PI * 1.85);
  const bloomGeo = new THREE.OctahedronGeometry(0.24, 1);

  const lotusCoords: Array<[number, number, number, boolean]> = [
    [-1.8, -1.1, 1.1, true],
    [-0.9, -1.6, 0.85, false],
    [1.6, 1.2, 1.05, true],
    [2.3, 0.6, 0.78, false],
    [-2.5, 1.3, 0.92, true],
    [0.2, 1.8, 0.82, false],
    [2.6, -1.0, 0.95, true],
    [-0.4, -0.4, 0.75, false],
  ];

  for (const [lx, lz, sc, hasBloom] of lotusCoords) {
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(lx, 0.19, lz);
    pad.scale.setScalar(sc);
    pad.rotation.y = lx * 2.1 + lz;
    poolGroup.add(pad);

    if (hasBloom) {
      const bloom = new THREE.Mesh(bloomGeo, petalMat);
      bloom.position.set(lx, 0.34, lz);
      bloom.scale.set(sc * 1.0, sc * 0.72, sc * 1.0);
      poolGroup.add(bloom);
    }
  }

  const spillWater = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.8), poolMat);
  spillWater.rotation.x = -Math.PI / 2;
  spillWater.rotation.z = -0.52;
  spillWater.position.set(-3.1, 0.11, 3.15);
  poolGroup.add(spillWater);

  parent.add(poolGroup);
}

/**
 * Three smooth high-segment Song-dynasty ink-wash horizon mountain layers melting into cloud mist!
 */
function buildHorizonMountainRings(parent: THREE.Group): THREE.ShaderMaterial[] {
  const mats: THREE.ShaderMaterial[] = [];

  const ringConfigs = [
    { radius: 175, baseY: -30, peakH: 52, count: 144, seed: 901, color: '#2c6b74', opacity: 0.72 },
    { radius: 235, baseY: -32, peakH: 76, count: 144, seed: 902, color: '#4d8a92', opacity: 0.54 },
    { radius: 295, baseY: -34, peakH: 98, count: 144, seed: 903, color: '#6ea5aa', opacity: 0.38 },
  ];

  for (const cfg of ringConfigs) {
    const geo = new THREE.CylinderGeometry(cfg.radius, cfg.radius * 1.05, cfg.peakH, cfg.count, 5, true);
    const pos = geo.attributes.position;
    const ridgeHAttr = new Float32Array(pos.count);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const angle = Math.atan2(z, x);
      const normY = (y + cfg.peakH * 0.5) / cfg.peakH;

      ridgeHAttr[i] = normY;

      if (normY > 0.04) {
        const ridge =
          Math.pow(Math.abs(Math.sin(angle * 3.0 + cfg.seed)), 1.5) * 0.45 +
          Math.pow(Math.abs(Math.cos(angle * 7.0 - cfg.seed * 0.6)), 1.9) * 0.30 +
          fbm2D(Math.cos(angle) * 3.4, Math.sin(angle) * 3.4, cfg.seed, 4) * 0.48;
        const northDip = 1.0 - 0.36 * Math.exp(-Math.pow(Math.atan2(x, -z), 2) * 3.2);
        const targetH = cfg.peakH * (0.20 + ridge * 0.88) * northDip;
        pos.setY(i, cfg.baseY + normY * targetH);
      } else {
        pos.setY(i, cfg.baseY - 18);
      }
    }
    geo.setAttribute('aRidgeH', new THREE.BufferAttribute(ridgeHAttr, 1));
    geo.computeVertexNormals();
    const mat = createHorizonMountainMaterial(cfg.color, cfg.opacity);
    mats.push(mat);
    parent.add(new THREE.Mesh(geo, mat));
  }

  return mats;
}

export function createTerrainSystem(textures: TextureLibrary): TerrainSystem {
  const group = new THREE.Group();
  group.name = 'PenglaiTerrain';

  const cliffMat = new THREE.MeshStandardMaterial({
    map: textures.cliff.map,
    normalMap: textures.cliff.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: textures.cliff.roughnessMap,
    roughness: 0.82,
    metalness: 0.04,
    vertexColors: true,
  });

  const jadeMat = new THREE.MeshStandardMaterial({
    map: textures.whiteJade.map,
    normalMap: textures.whiteJade.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: textures.whiteJade.roughnessMap,
    roughness: 0.42,
    metalness: 0.08,
  });

  const barkMat = new THREE.MeshStandardMaterial({
    color: '#5a3d2e',
    roughness: 0.90,
    metalness: 0.02,
  });

  const pineDarkMat = new THREE.MeshStandardMaterial({
    color: '#236b58',
    roughness: 0.72,
    metalness: 0.04,
  });

  const pineTipMat = new THREE.MeshStandardMaterial({
    color: '#3f9c7f',
    roughness: 0.68,
    metalness: 0.04,
  });

  const blossomCanopyMaterial = new THREE.MeshStandardMaterial({
    color: '#ffe4ee',
    emissive: '#f28eb0',
    emissiveIntensity: 0.22,
    roughness: 0.56,
    metalness: 0.02,
  });

  const blossomDeepMaterial = new THREE.MeshStandardMaterial({
    color: '#f5a8c4',
    emissive: '#d8668c',
    emissiveIntensity: 0.20,
    roughness: 0.58,
    metalness: 0.02,
  });

  const crystalMaterial = createCrystalMaterial();
  const waterfallMaterial = createWaterfallMaterial();
  const poolMaterial = createYaochiPoolMaterial();

  // --- 1. Build all 7 Floating Mineral-Green Karst Peaks + Collect Spirit Crystals for Single InstancedMesh ---
  const crystalMatrices: THREE.Matrix4[] = [];
  for (const spec of SEVEN_PEAKS) {
    const peakGroup = new THREE.Group();
    peakGroup.name = spec.id;

    const mainGeo = buildKarstPeakGeometry(
      spec.topY,
      spec.bottomY,
      spec.radiusX,
      spec.radiusZ,
      spec.seed,
      spec.hasTerrace,
      spec.id === 'main-peak' ? 48 : 36,
      spec.id === 'main-peak' ? 30 : 22
    );
    const mainMesh = new THREE.Mesh(mainGeo, cliffMat);
    mainMesh.position.set(spec.center[0], 0, spec.center[2]);
    mainMesh.castShadow = true;
    mainMesh.receiveShadow = true;
    peakGroup.add(mainMesh);

    if (spec.id === 'main-peak') {
      const yaochiShelfGeo = buildKarstPeakGeometry(7.6, -9.5, 13.8, 10.6, 177, true, 40, 20);
      const yaochiShelf = new THREE.Mesh(yaochiShelfGeo, cliffMat);
      yaochiShelf.position.set(-0.6, 0, 4.4);
      yaochiShelf.castShadow = true;
      yaochiShelf.receiveShadow = true;
      peakGroup.add(yaochiShelf);

      const plungeLedge = buildCragMesh(3.2, 3.6, 188, cliffMat);
      plungeLedge.position.set(-7.6, -6.8, 10.0);
      peakGroup.add(plungeLedge);

      const eastSpur = buildCragMesh(3.4, 4.8, 192, cliffMat);
      eastSpur.position.set(9.8, 3.8, 1.4);
      peakGroup.add(eastSpur);
    }

    if (spec.id === 'west-kiosk-peak') {
      const upperSpringGeo = buildKarstPeakGeometry(13.6, -5.0, 6.2, 5.4, 419, true, 26, 16);
      const upperSpring = new THREE.Mesh(upperSpringGeo, cliffMat);
      upperSpring.position.set(-31.2, 0, 4.4);
      upperSpring.castShadow = true;
      upperSpring.receiveShadow = true;
      peakGroup.add(upperSpring);

      const bounceRock = buildCragMesh(2.5, 2.8, 425, cliffMat);
      bounceRock.position.set(-25.8, 1.0, 9.8);
      peakGroup.add(bounceRock);
    }

    if (spec.cragPeaks) {
      spec.cragPeaks.forEach((crag, idx) => {
        const mesh = buildCragMesh(crag.radius, crag.height, spec.seed + 31 + idx * 17, cliffMat);
        mesh.position.set(
          spec.center[0] + crag.dx,
          spec.topY - crag.height * 0.28,
          spec.center[2] + crag.dz
        );
        peakGroup.add(mesh);
      });
    }

    collectSpiritVeinCrystals(
      crystalMatrices,
      spec.center[0],
      spec.center[2],
      spec.bottomY,
      spec.topY,
      spec.radiusX,
      spec.radiusZ,
      spec.crystalCount,
      spec.seed
    );

    group.add(peakGroup);
  }

  const crystalShardGeo = new THREE.CylinderGeometry(0.06, 0.56, 1.0, 6, 1);
  crystalShardGeo.translate(0, -0.5, 0);
  const crystalInst = new THREE.InstancedMesh(crystalShardGeo, crystalMaterial, crystalMatrices.length);
  crystalMatrices.forEach((m, i) => crystalInst.setMatrixAt(i, m));
  crystalInst.instanceMatrix.needsUpdate = true;
  group.add(crystalInst);

  // --- 2. Emerald Yaochi Spirit Pool ---
  buildYaochiPool(group, poolMaterial, jadeMat);

  // --- 3. Sculpted Immortal Cliff Pines & Fine Multi-Rosette Peach-Blossom Trees (Instanced Foliage!) ---
  const darkTuftMatrices: THREE.Matrix4[] = [];
  const tipTuftMatrices: THREE.Matrix4[] = [];
  const lightFloretMatrices: THREE.Matrix4[] = [];
  const deepFloretMatrices: THREE.Matrix4[] = [];

  const pinePlacements: Array<[number, number, number, number, number]> = [
    [-10.4, 13.8, -5.2, 1.32, 2.7],
    [10.8, 13.7, -4.5, 1.24, -0.35],
    [9.4, 7.5, 8.2, 1.12, 0.55],
    [-4.6, 4.1, 35.0, 1.02, 2.4],
    [7.4, 4.1, 30.8, 1.08, -0.4],
    [35.8, 11.1, 5.2, 1.18, 0.45],
    [26.5, 11.1, -2.5, 1.02, 2.2],
    [-31.8, 13.4, 6.2, 1.16, 1.1],
    [-21.8, 9.5, 11.8, 0.92, 0.65],
    [-33.0, 21.5, -19.5, 1.22, 0.75],
    [35.2, 20.0, -17.5, 1.28, 2.3],
    [24.4, 7.9, 23.6, 1.25, 2.65],
    [29.5, 7.9, 27.6, 1.00, 0.4],
  ];
  pinePlacements.forEach(([x, y, z, s, lean], idx) => {
    const pine = buildImmortalPine(
      new THREE.Vector3(x, y, z),
      s,
      3000 + idx * 41,
      lean,
      barkMat,
      darkTuftMatrices,
      tipTuftMatrices
    );
    group.add(pine);
  });

  const peachPlacements: Array<[number, number, number, number]> = [
    [-8.8, 7.55, 2.2, 1.10],
    [7.6, 7.55, 6.2, 1.05],
    [9.8, 13.9, -11.2, 1.10],
    [-10.4, 13.9, -11.5, 1.05],
    [7.6, 4.15, 34.4, 0.92],
    [34.5, 11.15, -2.2, 1.05],
    [-28.2, 9.55, 11.2, 0.96],
    [26.4, 7.95, 28.0, 1.02],
    [34.2, 19.2, -23.5, 1.10],
  ];
  peachPlacements.forEach(([x, y, z, s], idx) => {
    const peach = buildPeachBlossomTree(
      new THREE.Vector3(x, y, z),
      s,
      5000 + idx * 57,
      barkMat,
      lightFloretMatrices,
      deepFloretMatrices
    );
    group.add(peach);
  });

  const tuftGeo = new THREE.ConeGeometry(0.62, 0.34, 6);
  const floretGeo = new THREE.OctahedronGeometry(0.46, 1);
  const makeFoliageInst = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[]) => {
    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    group.add(inst);
  };
  makeFoliageInst(tuftGeo, pineDarkMat, darkTuftMatrices);
  makeFoliageInst(tuftGeo, pineTipMat, tipTuftMatrices);
  makeFoliageInst(floretGeo, blossomCanopyMaterial, lightFloretMatrices);
  makeFoliageInst(floretGeo, blossomDeepMaterial, deepFloretMatrices);

  // --- 4. Four Multi-Tier Animated GLSL Celestial Waterfalls ---
  const waterfallSpecs: WaterfallSpec[] = [
    {
      id: 'wf-main-yaochi',
      top: new THREE.Vector3(-6.2, 7.62, 8.6),
      mid: new THREE.Vector3(-7.3, -4.0, 10.6),
      bottom: new THREE.Vector3(-8.2, -29.0, 12.2),
      widthTop: 3.1,
      widthBottom: 5.2,
      archOut: 1.5,
    },
    {
      id: 'wf-west-cliff',
      top: new THREE.Vector3(-27.2, 13.4, 7.4),
      mid: new THREE.Vector3(-25.4, 3.4, 10.4),
      bottom: new THREE.Vector3(-24.2, -29.0, 12.6),
      widthTop: 2.7,
      widthBottom: 4.8,
      archOut: 1.4,
    },
    {
      id: 'wf-main-east',
      top: new THREE.Vector3(9.4, 7.5, 2.2),
      mid: new THREE.Vector3(10.8, -3.2, 3.0),
      bottom: new THREE.Vector3(12.2, -29.0, 3.8),
      widthTop: 2.1,
      widthBottom: 3.8,
      archOut: 1.25,
    },
    {
      id: 'wf-nw-spire',
      top: new THREE.Vector3(-32.2, 16.5, -18.8),
      bottom: new THREE.Vector3(-30.6, -29.0, -16.8),
      widthTop: 1.85,
      widthBottom: 3.4,
      archOut: 1.2,
    },
  ];

  const mistPlumes: MistPlumeInstance[] = [];
  const mistMaterial = new THREE.MeshBasicMaterial({
    map: textures.mistPuff,
    color: '#d8fcf8',
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mistGeo = new THREE.PlaneGeometry(1, 1);

  for (const wf of waterfallSpecs) {
    const wfMesh = new THREE.Mesh(buildWaterfallRibbonGeometry(wf), waterfallMaterial);
    wfMesh.name = wf.id;
    wfMesh.renderOrder = 3;
    group.add(wfMesh);

    const anchors: Array<{ p: THREE.Vector3; scale: number; count: number }> = [];
    if (wf.mid) anchors.push({ p: wf.mid.clone().add(new THREE.Vector3(0, 0.4, 0.4)), scale: 3.4, count: 4 });
    anchors.push({ p: new THREE.Vector3(wf.bottom.x, -19.5, wf.bottom.z), scale: 11.0, count: 5 });

    anchors.forEach((anc, aIdx) => {
      for (let i = 0; i < anc.count; i++) {
        const m = new THREE.Mesh(mistGeo, mistMaterial);
        const spread = (i - (anc.count - 1) * 0.5) * 0.48;
        const offset = new THREE.Vector3(
          spread * (anc.scale * 0.36),
          (i % 2) * 0.85,
          (aIdx === 0 ? 0.35 : 0.0) + ((i % 3) - 1) * 0.75
        );
        const basePos = anc.p.clone().add(offset);
        m.position.copy(basePos);
        const sc = anc.scale * (0.78 + (i % 3) * 0.16);
        m.scale.setScalar(sc);
        m.renderOrder = 4;
        group.add(m);
        mistPlumes.push({
          mesh: m,
          basePos,
          baseScale: sc,
          phase: i * 1.35 + aIdx * 2.1,
          speed: 0.52 + (i % 3) * 0.16,
          rise: anc.scale * 0.26,
        });
      }
    });
  }

  // --- 5. Multi-Layer Boundless Rolling Cloud Sea ---
  const cloudMaterials: THREE.ShaderMaterial[] = [];
  const cloudLayerYs = [-25.5, -20.8, -16.6];
  const cloudRadii = [345, 320, 295];
  cloudLayerYs.forEach((cy, idx) => {
    const mat = createCloudSeaMaterial(idx);
    cloudMaterials.push(mat);
    const segs = idx === 0 ? 84 : 64;
    const oceanGeo = new THREE.PlaneGeometry(cloudRadii[idx] * 2, cloudRadii[idx] * 2, segs, segs);
    oceanGeo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(oceanGeo, mat);
    mesh.position.y = cy;
    mesh.renderOrder = 1 + idx * 0.2;
    group.add(mesh);
  });

  // --- 6. Smooth 3-Layer Misty Song Ink-Wash Horizon Mountains ---
  const horizonMaterials = buildHorizonMountainRings(group);

  const update = (time: number, camera: THREE.Camera, resonance: number) => {
    for (const cm of cloudMaterials) {
      cm.uniforms.uTime.value = time;
      cm.uniforms.uResonance.value = resonance;
    }
    waterfallMaterial.uniforms.uTime.value = time;
    waterfallMaterial.uniforms.uResonance.value = resonance;
    poolMaterial.uniforms.uTime.value = time;
    poolMaterial.uniforms.uResonance.value = resonance;
    crystalMaterial.uniforms.uTime.value = time;
    crystalMaterial.uniforms.uResonance.value = resonance;

    for (const plume of mistPlumes) {
      const cycle = (time * plume.speed + plume.phase) % 6.28318;
      const lift = Math.sin(cycle) * 0.5 + 0.5;
      plume.mesh.position.set(
        plume.basePos.x + Math.cos(cycle * 0.7) * 0.72,
        plume.basePos.y + lift * plume.rise,
        plume.basePos.z + Math.sin(cycle * 0.5) * 0.62
      );
      const s = plume.baseScale * (0.88 + lift * 0.22 + resonance * 0.14);
      plume.mesh.scale.set(s * 1.35, s * 0.85, 1);
      plume.mesh.quaternion.copy(camera.quaternion);
    }
  };

  return {
    group,
    cloudMaterials,
    waterfallMaterial,
    poolMaterial,
    crystalMaterial,
    horizonMaterials,
    mistPlumes,
    mistMaterial,
    blossomCanopyMaterial,
    peakCount: SEVEN_PEAKS.length,
    update,
  };
}
