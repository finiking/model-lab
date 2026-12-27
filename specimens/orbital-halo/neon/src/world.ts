import * as THREE from 'three';
import { SceneTextures } from './textures';
import {
  createAuroraMaterial,
  createEclipseCoronaMaterial,
  createGasGiantMaterial,
  createGasRingMaterial,
  createRingAtmoRimMaterial,
  createRingSurfaceMaterial,
  createSkyBeamMaterial,
  createSkyDomeMaterial,
  createWaterMaterial,
} from './shaders';

export const RING_RADIUS = 235;
export const RING_OUTER_RADIUS = 244.5;
export const RING_HALF_WIDTH = 33;
export const RING_CENTER = new THREE.Vector3(0, 232.5, 0);
export const WATER_Y = 0.0;
export const GAS_GIANT_POS = new THREE.Vector3(315, 345, -510);
export const GAS_GIANT_RADIUS = 86;

export interface AnimatedSpire {
  group: THREE.Group;
  position: THREE.Vector3;
  floatingRings: Array<{ mesh: THREE.Object3D; baseY: number; speed: number; phase: number }>;
  coreMesh: THREE.Mesh;
  coreBaseY: number;
  beamCoreMat: THREE.ShaderMaterial;
  beamHaloMat: THREE.ShaderMaterial;
  beaconLight: THREE.PointLight | null;
}

export interface WorldHandles {
  scene: THREE.Scene;
  ringSpinGroup: THREE.Group;
  ringSurfaceMat: THREE.ShaderMaterial;
  ringHullMat: THREE.MeshStandardMaterial;
  ringAtmoRimMat: THREE.ShaderMaterial;
  skyDome: THREE.Mesh;
  skyDomeMat: THREE.ShaderMaterial;
  gasGiantMesh: THREE.Mesh;
  gasGiantMat: THREE.ShaderMaterial;
  gasRingMat: THREE.ShaderMaterial;
  eclipseCoronaMesh: THREE.Mesh;
  eclipseCoronaMat: THREE.ShaderMaterial;
  waterMesh: THREE.Mesh;
  waterMat: THREE.ShaderMaterial;
  terrainMat: THREE.MeshStandardMaterial;
  forerunnerMat: THREE.MeshStandardMaterial;
  forerunnerDarkMat: THREE.MeshStandardMaterial;
  forerunnerGlowMat: THREE.MeshBasicMaterial;
  auroraGroup: THREE.Group;
  auroraMat: THREE.ShaderMaterial;
  spires: AnimatedSpire[];
  orbitalBeamMats: THREE.ShaderMaterial[];
  clipMaterials: THREE.Material[];
  shaderClipMaterials: THREE.ShaderMaterial[];
  sunLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  waterClipPlane: THREE.Plane;
  dispose: () => void;
}

function hash2D(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n00 = hash2D(ix, iy);
  const n10 = hash2D(ix + 1, iy);
  const n01 = hash2D(ix, iy + 1);
  const n11 = hash2D(ix + 1, iy + 1);
  return n00 + (n10 - n00) * sx + (n01 - n00) * sy + (n00 - n10 - n01 + n11) * sx * sy;
}

function fbm2D(x: number, y: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2D(x * freq, y * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return sum / norm;
}

function ridged2D(x: number, y: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1.0 - Math.abs(noise2D(x * freq, y * freq) * 2.0 - 1.0);
    sum += amp * n * n;
    norm += amp;
    amp *= 0.5;
    freq *= 2.1;
  }
  return sum / norm;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function getRingFloorY(z: number): number {
  const clampedZ = Math.max(-RING_RADIUS * 0.92, Math.min(RING_RADIUS * 0.92, z));
  return RING_RADIUS - Math.sqrt(RING_RADIUS * RING_RADIUS - clampedZ * clampedZ) - 2.5;
}

interface SpireSite {
  x: number;
  z: number;
  targetY: number;
  height: number;
  scale: number;
  rings: number;
  beamHeight: number;
  rotY: number;
  hasLight: boolean;
}

const SPIRE_SITES: SpireSite[] = [
  // Hero Main Spire: towering on right fjord headland overlooking the mirror lake
  { x: 13.6, z: -24.5, targetY: 3.0, height: 42.0, scale: 1.15, rings: 3, beamHeight: 245, rotY: -0.45, hasLight: true },
  // Secondary West Cliff Spire: framing left glacial ridge
  { x: -17.6, z: -31.5, targetY: 7.4, height: 34.0, scale: 0.94, rings: 2, beamHeight: 215, rotY: 0.58, hasLight: true },
  // Far Fjord Sentinel Spire: misty headland where fjord opens into the arching ring
  { x: 6.4, z: -57.5, targetY: 4.5, height: 29.0, scale: 0.84, rings: 2, beamHeight: 195, rotY: -0.22, hasLight: false },
  // Left Fore-Ridge Monolith: dramatic near-canyon scale landmark
  { x: -21.2, z: 10.5, targetY: 10.2, height: 22.0, scale: 0.72, rings: 2, beamHeight: 155, rotY: 0.72, hasLight: false },
  // Distant East Summit Spire: depth-staggered eastern ridge tower
  { x: 21.8, z: -48.5, targetY: 9.8, height: 25.5, scale: 0.78, rings: 2, beamHeight: 175, rotY: -0.68, hasLight: false },
];

export function getTerrainHeight(x: number, z: number): number {
  const ringFloor = getRingFloorY(z);

  // Winding alpine fjord center channel
  const fjordCenter = Math.sin(z * 0.044) * 3.4 - 0.8;
  const distToFjord = Math.abs(x - fjordCenter);

  // Basin width stays generously wide so Hero & Lake views frame panoramic reflections
  const lakeHalfW = 12.2 + Math.sin(z * 0.05 + 0.6) * 2.0 - smoothstep(-36, -66, z) * 2.6;
  const fjordMask = smoothstep(lakeHalfW * 0.45, lakeHalfW * 1.48, distToFjord);

  // Glacial peaks & ridged canyon walls flanking left & right of fjord
  const ridgeMain = ridged2D(x * 0.048 + 4.1, z * 0.044 - 2.3, 5);
  const cragDetail = fbm2D(x * 0.12 - 1.7, z * 0.12 + 3.4, 4);
  const macroSwell = fbm2D(x * 0.025 + 8.0, z * 0.025 + 1.5, 3);

  // Sculpt dramatic alpine cliffs peaking around |x| ~ 20..27, gentler in near foreground so sightlines stay sweeping
  const cliffProfile = smoothstep(9.0, 22.5, distToFjord);
  const wallTuck = 1.0 - smoothstep(27.8, 32.0, Math.abs(x));
  const nearEase = 1.0 - smoothstep(18.0, 48.0, z) * 0.45;
  const zValleyFade =
    (1.0 - smoothstep(42.0, 64.0, z)) * (1.0 - smoothstep(-56.0, -88.0, z));

  const cliffH = (cliffProfile * (8.5 + ridgeMain * 16.5 + macroSwell * 4.2) + cragDetail * 2.2)
    * (0.28 + 0.72 * wallTuck)
    * nearEase;

  // Carved deep lake bed below y = 0 inside the fjord zone (-48 < z < 44)
  const inLakeZ = (1.0 - smoothstep(28.0, 46.0, z)) * (1.0 - smoothstep(-42.0, -60.0, z));
  const lakeFloor = -3.6 + cragDetail * 0.95;

  let h = THREE.MathUtils.lerp(lakeFloor, ringFloor + cliffH, Math.max(fjordMask, 1.0 - inLakeZ * 0.96));

  // Sculpt flat-ish glacial promontory shelves for each Forerunner Spire so every spire sits cleanly
  for (const site of SPIRE_SITES) {
    const dx = x - site.x;
    const dz = z - site.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    const padBlend = 1.0 - smoothstep(3.2 * site.scale, 8.8 * site.scale, d);
    if (padBlend > 0.001) {
      h = THREE.MathUtils.lerp(h, site.targetY + ringFloor * 0.35, padBlend * 0.88);
    }
  }

  // Smoothly blend outer z boundaries into the Ringworld curved surface floor so zero horizontal ridge shows
  h = THREE.MathUtils.lerp(ringFloor - 0.1, h, zValleyFade);

  // Strict outer lateral containment so terrain stays 100% inside Ringworld rim walls in Orbital view
  const rimClamp = 1.0 - smoothstep(29.8, 32.3, Math.abs(x));
  h = THREE.MathUtils.lerp(ringFloor + 4.4, h, rimClamp);

  return h;
}

function getTerrainSlope(x: number, z: number): number {
  const e = 0.6;
  const hx = (getTerrainHeight(x + e, z) - getTerrainHeight(x - e, z)) / (2 * e);
  const hz = (getTerrainHeight(x, z + e) - getTerrainHeight(x, z - e)) / (2 * e);
  const ny = 1.0 / Math.sqrt(hx * hx + 1.0 + hz * hz);
  return 1.0 - ny;
}

function buildRingInnerGeometry(): THREE.BufferGeometry {
  const radialSegs = 256;
  const widthSegs = 28;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= radialSegs; i++) {
    const u = i / radialSegs;
    const theta = u * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    for (let j = 0; j <= widthSegs; j++) {
      const v = j / widthSegs;
      const across = v * 2 - 1;
      const x = across * RING_HALF_WIDTH;
      // Subtle concave dish across rim edges for realistic megastructure topography
      const r = RING_RADIUS - Math.pow(Math.abs(across), 5.0) * 0.8;
      const y = -r * cosT;
      const z = -r * sinT;

      positions.push(x, y, z);
      normals.push(0, cosT, sinT);
      uvs.push(u, v);
    }
  }

  const stride = widthSegs + 1;
  for (let i = 0; i < radialSegs; i++) {
    for (let j = 0; j < widthSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = i * stride + (j + 1);
      const d = (i + 1) * stride + (j + 1);
      // Inward-facing CCW winding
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

function buildRingArmorHullGeometry(): THREE.BufferGeometry {
  // Beveled Halo megastructure cross-section: [x, radius] starting from left inner wall around back to right inner wall
  const profile: Array<[number, number]> = [
    [-RING_HALF_WIDTH, RING_RADIUS + 0.3],
    [-RING_HALF_WIDTH, RING_RADIUS - 6.8],
    [-RING_HALF_WIDTH - 1.6, RING_RADIUS - 7.5],
    [-RING_HALF_WIDTH - 3.6, RING_RADIUS - 5.2],
    [-RING_HALF_WIDTH - 4.3, RING_RADIUS + 3.2],
    [-RING_HALF_WIDTH - 1.4, RING_OUTER_RADIUS - 0.8],
    [-22.0, RING_OUTER_RADIUS + 0.4],
    [-7.0, RING_OUTER_RADIUS + 0.4],
    [-5.0, RING_OUTER_RADIUS - 2.3],
    [5.0, RING_OUTER_RADIUS - 2.3],
    [7.0, RING_OUTER_RADIUS + 0.4],
    [22.0, RING_OUTER_RADIUS + 0.4],
    [RING_HALF_WIDTH + 1.4, RING_OUTER_RADIUS - 0.8],
    [RING_HALF_WIDTH + 4.3, RING_RADIUS + 3.2],
    [RING_HALF_WIDTH + 3.6, RING_RADIUS - 5.2],
    [RING_HALF_WIDTH + 1.6, RING_RADIUS - 7.5],
    [RING_HALF_WIDTH, RING_RADIUS - 6.8],
    [RING_HALF_WIDTH, RING_RADIUS + 0.3],
  ];

  // Compute cumulative arc length along profile for clean UV.y mapping
  const profileV: number[] = [0];
  let totalLen = 0;
  for (let p = 1; p < profile.length; p++) {
    const dx = profile[p][0] - profile[p - 1][0];
    const dr = profile[p][1] - profile[p - 1][1];
    totalLen += Math.sqrt(dx * dx + dr * dr);
    profileV.push(totalLen);
  }
  for (let p = 0; p < profileV.length; p++) {
    profileV[p] /= totalLen;
  }

  const radialSegs = 220;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= radialSegs; i++) {
    const u = i / radialSegs;
    const theta = u * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    for (let j = 0; j < profile.length; j++) {
      const [px, pr] = profile[j];
      positions.push(px, -pr * cosT, -pr * sinT);
      uvs.push(u, profileV[j]);
    }
  }

  const stride = profile.length;
  for (let i = 0; i < radialSegs; i++) {
    for (let j = 0; j < profile.length - 1; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = i * stride + (j + 1);
      const d = (i + 1) * stride + (j + 1);
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildRingAtmoHaloGeometry(sideSign: number): THREE.BufferGeometry {
  const radialSegs = 180;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const x = sideSign * (RING_HALF_WIDTH - 0.65);

  for (let i = 0; i <= radialSegs; i++) {
    const u = i / radialSegs;
    const theta = u * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    const rOuter = RING_RADIUS - 0.5;
    const rInner = RING_RADIUS - 14.0;

    positions.push(x, -rOuter * cosT, -rOuter * sinT);
    uvs.push(u, 0);
    positions.push(x, -rInner * cosT, -rInner * sinT);
    uvs.push(u, 1);
  }

  for (let i = 0; i < radialSegs; i++) {
    const a = i * 2;
    const b = (i + 1) * 2;
    const c = i * 2 + 1;
    const d = (i + 1) * 2 + 1;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function buildAlpineTerrainGeometry(): THREE.BufferGeometry {
  const width = 64.6;
  const depth = 160.0;
  const segX = 176;
  const segZ = 188;
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  // Shift Z so terrain covers z in [-94, +66]
  geo.translate(0, 0, -14.0);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);
  }
  geo.computeVertexNormals();

  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const cWetShore = new THREE.Color(0x283442);
  const cTundra = new THREE.Color(0x3a4a47);
  const cGranite = new THREE.Color(0x64707e);
  const cSnow = new THREE.Color(0xeaf2fa);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = norm.getY(i);
    const slope = 1.0 - ny;
    const ringFloor = getRingFloorY(z);
    const relY = y - ringFloor;
    const n = fbm2D(x * 0.14 + 5.2, z * 0.14 - 3.1, 3);

    // Shoreline dark glacial slate -> muted alpine tundra -> granite crags -> crisp glacier snow
    tmp.copy(cWetShore);
    const dryMask = smoothstep(0.25, 1.8, y);
    tmp.lerp(cTundra, dryMask * (1.0 - smoothstep(0.18, 0.44, slope)));

    const rockMask = Math.max(smoothstep(0.16, 0.42, slope), smoothstep(6.2, 11.5, relY));
    tmp.lerp(cGranite, rockMask);

    const snowThreshold = 8.4 + slope * 13.5 + (n - 0.5) * 4.2;
    const snowMask = smoothstep(snowThreshold - 2.0, snowThreshold + 2.8, relY);
    tmp.lerp(cSnow, snowMask * (1.0 - smoothstep(0.56, 0.82, slope)));

    // Subtle far-valley atmospheric color integration toward the Ringworld horizon
    const farBlend = smoothstep(-58.0, -90.0, z);
    if (farBlend > 0.01) {
      tmp.lerp(cSnow, farBlend * 0.22);
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function buildWaterGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(46, 108, 88, 124);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, WATER_Y, -6.0);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const shoreDepth = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const terrainY = getTerrainHeight(x, z);
    shoreDepth[i] = WATER_Y - terrainY;
  }

  geo.setAttribute('aShoreDepth', new THREE.BufferAttribute(shoreDepth, 1));
  return geo;
}

function buildPinePrototypeGeometry(): THREE.BufferGeometry {
  // Multi-tiered alpine conifer with dark trunk & snow-frosted Nordic spruce boughs merged into one BufferGeometry
  const parts: Array<{ geo: THREE.BufferGeometry; color: THREE.Color }> = [];

  const trunk = new THREE.CylinderGeometry(0.08, 0.14, 1.0, 5);
  trunk.translate(0, 0.5, 0);
  parts.push({ geo: trunk, color: new THREE.Color(0x2c2520) });

  const tiers = [
    { y: 1.35, r: 0.92, h: 1.45, c: 0x1e3537 },
    { y: 2.15, r: 0.74, h: 1.32, c: 0x243e41 },
    { y: 2.88, r: 0.54, h: 1.15, c: 0x2d4a4e },
    { y: 3.48, r: 0.34, h: 0.92, c: 0x9bb7cb }, // frosted alpine snow tip
  ];

  for (const t of tiers) {
    const cone = new THREE.ConeGeometry(t.r, t.h, 6);
    cone.translate(0, t.y, 0);
    parts.push({ geo: cone, color: new THREE.Color(t.c) });
  }

  let totalVerts = 0;
  let totalIdx = 0;
  for (const p of parts) {
    const nonIdx = p.geo.index ? p.geo.toNonIndexed() : p.geo;
    p.geo.dispose();
    p.geo = nonIdx;
    totalVerts += nonIdx.attributes.position.count;
    totalIdx += nonIdx.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const snowColor = new THREE.Color(0xdbe8f5);
  const tmpColor = new THREE.Color();

  let offset = 0;
  for (const p of parts) {
    const pos = p.geo.attributes.position as THREE.BufferAttribute;
    const norm = p.geo.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const idx = (offset + i) * 3;
      positions[idx] = pos.getX(i);
      positions[idx + 1] = pos.getY(i);
      positions[idx + 2] = pos.getZ(i);
      normals[idx] = norm.getX(i);
      normals[idx + 1] = norm.getY(i);
      normals[idx + 2] = norm.getZ(i);

      // Dust upper faces of conifer tiers lightly with alpine snow
      const ny = norm.getY(i);
      const y = pos.getY(i);
      const frost = smoothstep(0.28, 0.72, ny) * smoothstep(1.2, 3.3, y) * 0.45;
      tmpColor.copy(p.color).lerp(snowColor, frost);
      colors[idx] = tmpColor.r;
      colors[idx + 1] = tmpColor.g;
      colors[idx + 2] = tmpColor.b;
    }
    offset += pos.count;
    p.geo.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.computeBoundingSphere();
  void totalIdx;
  return merged;
}

function buildForerunnerSpire(
  site: SpireSite,
  armorMat: THREE.MeshStandardMaterial,
  darkMat: THREE.MeshStandardMaterial,
  glowMat: THREE.MeshBasicMaterial,
  shaderClipMaterials: THREE.ShaderMaterial[],
): AnimatedSpire {
  const group = new THREE.Group();
  const groundY = getTerrainHeight(site.x, site.z);
  group.position.set(site.x, groundY, site.z);
  group.rotation.y = site.rotY;

  const s = site.scale;
  const H = site.height;

  // 1. Deeply anchored stepped brutalist titanium plinth (extends -7 below terrain so never floating!)
  const foundation = new THREE.Mesh(new THREE.CylinderGeometry(3.5 * s, 4.9 * s, 9.0, 6), darkMat);
  foundation.position.y = -3.4;
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  group.add(foundation);

  const plinthMid = new THREE.Mesh(new THREE.CylinderGeometry(2.65 * s, 3.65 * s, 3.6 * s, 6), armorMat);
  plinthMid.position.y = 2.0 * s;
  plinthMid.castShadow = true;
  plinthMid.receiveShadow = true;
  group.add(plinthMid);

  // Glowing sapphire foundation collar
  const plinthGlow = new THREE.Mesh(new THREE.CylinderGeometry(2.74 * s, 2.86 * s, 0.32 * s, 6), glowMat);
  plinthGlow.position.y = 3.25 * s;
  group.add(plinthGlow);

  // 4 Oblique Forerunner cliff-anchoring flying buttresses
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.95 * s, 9.2 * s, 2.3 * s), armorMat);
    buttress.position.set(Math.cos(ang) * 2.55 * s, 3.2 * s, Math.sin(ang) * 2.55 * s);
    buttress.rotation.y = -ang;
    buttress.rotation.z = 0.22;
    buttress.castShadow = true;
    buttress.receiveShadow = true;
    group.add(buttress);
  }

  // 2. Iconic Split Twin-Cantilever Monolithic Pylons with oblique chamfers & vertical chasm
  const createHalfPylon = (sideSign: number) => {
    const pylonGroup = new THREE.Group();

    // Lower armored shaft segment
    const lowerGeo = new THREE.CylinderGeometry(0.82 * s, 1.55 * s, H * 0.56, 4);
    lowerGeo.rotateY(Math.PI * 0.25);
    const lower = new THREE.Mesh(lowerGeo, armorMat);
    lower.position.set(sideSign * 1.18 * s, H * 0.28 + 2.0, 0);
    lower.scale.set(0.76, 1.0, 1.38);
    lower.rotation.z = -sideSign * 0.025;
    lower.castShadow = true;
    lower.receiveShadow = true;
    pylonGroup.add(lower);

    // Upper canted crown spire wing (classic Forerunner inward-angled crown!)
    const upperGeo = new THREE.CylinderGeometry(0.32 * s, 0.92 * s, H * 0.48, 4);
    upperGeo.rotateY(Math.PI * 0.25);
    const upper = new THREE.Mesh(upperGeo, armorMat);
    upper.position.set(sideSign * 1.48 * s, H * 0.74 + 1.4, 0);
    upper.scale.set(0.66, 1.0, 1.24);
    upper.rotation.z = sideSign * 0.048;
    upper.castShadow = true;
    upper.receiveShadow = true;
    pylonGroup.add(upper);

    // Recessed dark gunmetal structural spine along outer bevel
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.45 * s, H * 0.78, 1.05 * s), darkMat);
    spine.position.set(sideSign * 1.88 * s, H * 0.44 + 2.0, 0);
    spine.castShadow = true;
    pylonGroup.add(spine);

    // Overhanging beveled Forerunner shoulder fins (3 stepped architectural tiers)
    const finHeights = [0.28, 0.52, 0.76];
    for (let f = 0; f < finHeights.length; f++) {
      const fh = H * finHeights[f] + 1.8;
      const finScale = 1.0 - f * 0.16;
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(1.55 * s * finScale, 1.15 * s, 2.85 * s * finScale),
        armorMat,
      );
      fin.position.set(sideSign * 1.75 * s * finScale, fh, 0);
      fin.rotation.z = sideSign * 0.28;
      fin.castShadow = true;
      fin.receiveShadow = true;
      pylonGroup.add(fin);

      // Subtle glowing emitter line tucked beneath each shoulder fin
      const finGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.24 * s, 0.18 * s, 1.95 * s * finScale),
        glowMat,
      );
      finGlow.position.set(sideSign * 1.08 * s, fh - 0.52 * s, 0);
      pylonGroup.add(finGlow);
    }

    // Crisp vertical sapphire plasma conduit lining the inner chasm wall
    const chasmStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, H * 0.84, 0.42 * s), glowMat);
    chasmStrip.position.set(sideSign * 0.52 * s, H * 0.48 + 2.0, 0);
    pylonGroup.add(chasmStrip);

    return pylonGroup;
  };

  group.add(createHalfPylon(-1));
  group.add(createHalfPylon(1));

  // Transverse structural collar bridges tying the twin pylons together
  for (const frac of [0.22, 0.46]) {
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.6 * s, 1.05 * s, 1.45 * s), darkMat);
    bridge.position.y = H * frac + 2.0;
    bridge.castShadow = true;
    group.add(bridge);
  }

  // 3. Suspended Resonant Energy Prism Core inside the upper spire chasm
  const coreBaseY = H * 0.68 + 2.0;
  const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.95 * s, 0), glowMat);
  coreMesh.scale.set(0.75, 2.35, 0.75);
  coreMesh.position.y = coreBaseY;
  group.add(coreMesh);

  // 4. Concentric Floating Geometric Containment Rings (octagonal beveled titanium + sapphire inner rim)
  const floatingRings: AnimatedSpire['floatingRings'] = [];
  for (let r = 0; r < site.rings; r++) {
    const ringWrap = new THREE.Group();
    const frac = 0.56 + r * 0.17;
    const baseY = H * frac + 2.2;
    const ringRadius = (3.4 - r * 0.55) * s;

    const outerTorus = new THREE.Mesh(
      new THREE.TorusGeometry(ringRadius, 0.24 * s, 6, 8),
      armorMat,
    );
    outerTorus.rotation.x = Math.PI / 2;
    outerTorus.castShadow = true;
    ringWrap.add(outerTorus);

    // Subtle glowing sapphire inner liner on floating ring
    const innerGlow = new THREE.Mesh(
      new THREE.TorusGeometry(ringRadius - 0.16 * s, 0.065 * s, 6, 8),
      glowMat,
    );
    innerGlow.rotation.x = Math.PI / 2;
    ringWrap.add(innerGlow);

    // 4 floating armor fins around the containment ring perimeter
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.55 * s, 0.68 * s, 0.34 * s), darkMat);
      fin.position.set(Math.cos(a) * (ringRadius + 0.2 * s), 0, Math.sin(a) * (ringRadius + 0.2 * s));
      fin.rotation.y = -a;
      ringWrap.add(fin);
    }

    ringWrap.position.y = baseY;
    ringWrap.rotation.z = (r % 2 === 0 ? 1 : -1) * 0.055;
    group.add(ringWrap);
    floatingRings.push({
      mesh: ringWrap,
      baseY,
      speed: (r % 2 === 0 ? 1 : -1) * (0.28 + r * 0.14),
      phase: r * 2.1 + site.x * 0.2,
    });
  }

  // 5. Dual-Layer Volumetric Sapphire-White Harmonic Sky-Beam shooting straight into the Ringworld!
  const beamCoreMat = createSkyBeamMaterial();
  beamCoreMat.uniforms.uCoreColor.value.setHex(0xf2fbff);
  beamCoreMat.uniforms.uOuterColor.value.setHex(0x66d2ff);
  shaderClipMaterials.push(beamCoreMat);

  const beamHaloMat = createSkyBeamMaterial();
  beamHaloMat.uniforms.uCoreColor.value.setHex(0x68caff);
  beamHaloMat.uniforms.uOuterColor.value.setHex(0x2878ff);
  shaderClipMaterials.push(beamHaloMat);

  const beamStart = H * 0.44 + 2.0;
  const beamCoreGeo = new THREE.CylinderGeometry(0.32 * s, 0.46 * s, site.beamHeight, 14, 1, true);
  beamCoreGeo.translate(0, site.beamHeight * 0.5, 0);
  const beamCore = new THREE.Mesh(beamCoreGeo, beamCoreMat);
  beamCore.position.y = beamStart;
  beamCore.renderOrder = 8;
  group.add(beamCore);

  const beamHaloGeo = new THREE.CylinderGeometry(1.45 * s, 1.05 * s, site.beamHeight * 0.96, 16, 1, true);
  beamHaloGeo.translate(0, site.beamHeight * 0.48, 0);
  const beamHalo = new THREE.Mesh(beamHaloGeo, beamHaloMat);
  beamHalo.position.y = beamStart;
  beamHalo.renderOrder = 7;
  group.add(beamHalo);

  let beaconLight: THREE.PointLight | null = null;
  if (site.hasLight) {
    beaconLight = new THREE.PointLight(0x52c4ff, 42, 62, 1.5);
    beaconLight.position.set(0, H * 0.72, 0);
    group.add(beaconLight);
  }

  return {
    group,
    position: new THREE.Vector3(site.x, groundY, site.z),
    floatingRings,
    coreMesh,
    coreBaseY,
    beamCoreMat,
    beamHaloMat,
    beaconLight,
  };
}

function buildCausewayMonoliths(
  armorMat: THREE.MeshStandardMaterial,
  glowMat: THREE.MeshBasicMaterial,
): THREE.Group {
  const group = new THREE.Group();
  // Subtle angled titanium shore pylons leading toward the Hero Spire along the lakeside cliff
  const spots: Array<[number, number, number]> = [
    [6.8, -11.5, 2.2],
    [8.2, -14.8, 2.6],
    [9.6, -18.0, 3.0],
    [11.0, -21.0, 3.5],
    [-9.2, -13.5, 2.4],
    [-11.6, -18.2, 2.8],
  ];

  for (let i = 0; i < spots.length; i++) {
    const [x, z, h] = spots[i];
    const y = getTerrainHeight(x, z);
    const wrap = new THREE.Group();
    wrap.position.set(x, y - 0.6, z);
    wrap.rotation.y = x > 0 ? -0.45 : 0.55;

    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.68, h, 1.15), armorMat);
    pillar.position.y = h * 0.5;
    pillar.rotation.z = x > 0 ? 0.16 : -0.16;
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    wrap.add(pillar);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, h * 0.62, 0.14), glowMat);
    strip.position.set(x > 0 ? -0.32 : 0.32, h * 0.55, 0);
    strip.rotation.z = x > 0 ? 0.16 : -0.16;
    wrap.add(strip);

    group.add(wrap);
  }

  return group;
}

function buildAuroraCurtains(auroraMat: THREE.ShaderMaterial): THREE.Group {
  const group = new THREE.Group();
  const ribbons = [
    { x: -26, y: 48, z: -62, w: 96, h: 34, curve: 18, rotY: 0.28 },
    { x: 26, y: 54, z: -78, w: 108, h: 38, curve: -18, rotY: -0.26 },
    { x: -6, y: 66, z: -102, w: 132, h: 42, curve: 14, rotY: 0.08 },
  ];

  for (const r of ribbons) {
    const geo = new THREE.PlaneGeometry(r.w, r.h, 64, 12);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const t = px / (r.w * 0.5);
      const bend = Math.sin(t * Math.PI * 0.9) * r.curve;
      pos.setZ(i, bend);
    }
    const mesh = new THREE.Mesh(geo, auroraMat);
    mesh.position.set(r.x, r.y, r.z);
    mesh.rotation.y = r.rotY;
    mesh.renderOrder = 6;
    group.add(mesh);
  }

  return group;
}

export function buildWorld(
  textures: SceneTextures,
  reflectionTexture: THREE.Texture,
): WorldHandles {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03060f);
  const waterClipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(WATER_Y - 0.04));

  const clipMaterials: THREE.Material[] = [];
  const shaderClipMaterials: THREE.ShaderMaterial[] = [];

  // Lighting Rig
  const sunLight = new THREE.DirectionalLight(0xfff4e0, 2.85);
  sunLight.position.set(95, 130, 56);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 310;
  sunLight.shadow.camera.left = -64;
  sunLight.shadow.camera.right = 64;
  sunLight.shadow.camera.top = 72;
  sunLight.shadow.camera.bottom = -64;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight(0x5da9f6, 0.72);
  fillLight.position.set(-72, 68, -85);
  scene.add(fillLight);

  const hemiLight = new THREE.HemisphereLight(0x78b8f8, 0x1e2c3d, 0.85);
  scene.add(hemiLight);

  // 1. Deep Space Sky Dome & Atmospheric Gradient
  const skyDomeMat = createSkyDomeMaterial();
  shaderClipMaterials.push(skyDomeMat);
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1850, 48, 32), skyDomeMat);
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  // 2. Colossal Ringworld Assembly (pivoted cleanly around RING_CENTER for Orbital spin)
  const ringSpinGroup = new THREE.Group();
  ringSpinGroup.position.copy(RING_CENTER);
  scene.add(ringSpinGroup);

  const ringSurfaceMat = createRingSurfaceMaterial();
  ringSurfaceMat.uniforms.uRingCenter.value.copy(RING_CENTER);
  shaderClipMaterials.push(ringSurfaceMat);

  const ringInnerMesh = new THREE.Mesh(buildRingInnerGeometry(), ringSurfaceMat);
  ringInnerMesh.frustumCulled = false;
  ringSpinGroup.add(ringInnerMesh);

  const ringHullMat = new THREE.MeshStandardMaterial({
    map: textures.ringOuterHull.map,
    normalMap: textures.ringOuterHull.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: textures.ringOuterHull.roughnessMap,
    emissiveMap: textures.ringOuterHull.emissiveMap,
    emissive: new THREE.Color(0x96d2ff),
    emissiveIntensity: 0.75,
    color: new THREE.Color(0xbac7d8),
    metalness: 0.82,
    roughness: 0.36,
  });
  clipMaterials.push(ringHullMat);

  const ringHullMesh = new THREE.Mesh(buildRingArmorHullGeometry(), ringHullMat);
  ringHullMesh.frustumCulled = false;
  ringSpinGroup.add(ringHullMesh);

  // 36 Massive Transverse Megastructure Outer Structural Ribs (visible in Orbital & rim silhouettes)
  const ribCount = 36;
  const ribGeo = new THREE.BoxGeometry(RING_HALF_WIDTH * 2 + 8.8, 3.6, 4.4);
  const ribInst = new THREE.InstancedMesh(ribGeo, ringHullMat, ribCount);
  const ribDummy = new THREE.Object3D();
  for (let i = 0; i < ribCount; i++) {
    const theta = (i / ribCount) * Math.PI * 2;
    const r = RING_OUTER_RADIUS + 0.9;
    ribDummy.position.set(0, -r * Math.cos(theta), -r * Math.sin(theta));
    ribDummy.rotation.set(theta, 0, 0);
    ribDummy.updateMatrix();
    ribInst.setMatrixAt(i, ribDummy.matrix);
  }
  ribInst.instanceMatrix.needsUpdate = true;
  ribInst.frustumCulled = false;
  ringSpinGroup.add(ribInst);

  // Translucent Inner Atmospheric Edge Glow Ribbons lining the Ringworld containment walls
  const ringAtmoRimMat = createRingAtmoRimMaterial();
  shaderClipMaterials.push(ringAtmoRimMat);
  const atmoLeft = new THREE.Mesh(buildRingAtmoHaloGeometry(-1), ringAtmoRimMat);
  const atmoRight = new THREE.Mesh(buildRingAtmoHaloGeometry(1), ringAtmoRimMat);
  atmoLeft.renderOrder = 4;
  atmoRight.renderOrder = 4;
  ringSpinGroup.add(atmoLeft, atmoRight);

  // 8 Distant Orbital Forerunner Mini-Spire Beams distributed around the 360-degree Ringworld
  const orbitalBeamMats: THREE.ShaderMaterial[] = [];
  const distantAnglesDeg = [46, 84, 126, 168, 210, 252, 294, 328];
  const miniSpireGeo = new THREE.ConeGeometry(1.15, 7.5, 4);
  miniSpireGeo.translate(0, 3.75, 0);
  const miniBeamGeo = new THREE.CylinderGeometry(0.45, 0.9, 54, 10, 1, true);
  miniBeamGeo.translate(0, 27, 0);

  for (let i = 0; i < distantAnglesDeg.length; i++) {
    const theta = THREE.MathUtils.degToRad(distantAnglesDeg[i]);
    const lateralX = ((i % 2 === 0 ? 1 : -1) * (8.5 + (i % 3) * 5.2));
    const anchor = new THREE.Group();
    anchor.position.set(lateralX, -RING_RADIUS * Math.cos(theta), -RING_RADIUS * Math.sin(theta));
    // Rotate +Y axis to point strictly radially INWARD toward Ring Center (0, cosT, sinT)
    anchor.rotation.x = theta;

    const pedestal = new THREE.Mesh(miniSpireGeo, ringHullMat);
    anchor.add(pedestal);

    const mbMat = createSkyBeamMaterial();
    mbMat.uniforms.uIntensity.value = 0.72;
    shaderClipMaterials.push(mbMat);
    orbitalBeamMats.push(mbMat);

    const beam = new THREE.Mesh(miniBeamGeo, mbMat);
    beam.position.y = 5.5;
    beam.renderOrder = 6;
    anchor.add(beam);

    ringSpinGroup.add(anchor);
  }

  // 3. Valley Surface Group (mounted on Ringworld floor so Orbital spin rotates the entire world coherently!)
  const valleyGroup = new THREE.Group();
  valleyGroup.position.set(0, -RING_CENTER.y, 0);
  ringSpinGroup.add(valleyGroup);

  // Sculpted Foreground Alpine Fjord Terrain
  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.alpineRock.map,
    normalMap: textures.alpineRock.normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: textures.alpineRock.roughnessMap,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.06,
  });
  clipMaterials.push(terrainMat);

  const terrainMesh = new THREE.Mesh(buildAlpineTerrainGeometry(), terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  valleyGroup.add(terrainMesh);

  // 4. Mirror-Blue Reflective Alpine Fjord Lake
  const waterMat = createWaterMaterial(reflectionTexture);
  const waterMesh = new THREE.Mesh(buildWaterGeometry(), waterMat);
  waterMesh.renderOrder = 3;
  valleyGroup.add(waterMesh);

  // 5. Evergreen Alpine Pine Ridges (InstancedMesh)
  const pineGeo = buildPinePrototypeGeometry();
  const pineMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
  });
  clipMaterials.push(pineMat);

  const pineTransforms: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 2800 && pineTransforms.length < 960; i++) {
    const r1 = hash2D(i * 1.13, 17.4);
    const r2 = hash2D(i * 2.41, 83.9);
    const r3 = hash2D(i * 3.77, 41.2);
    const x = (r1 * 2 - 1) * 27.8;
    const z = -54 + r2 * 96;

    const fjordCenter = Math.sin(z * 0.044) * 3.4 - 0.8;
    if (Math.abs(x - fjordCenter) < 6.8 && z < -32) continue;

    const y = getTerrainHeight(x, z);
    const slope = getTerrainSlope(x, z);
    const relY = y - getRingFloorY(z);
    if (y < 0.65 || relY > 12.6 || slope > 0.43) continue;

    // Keep spire pads clear
    let blocked = false;
    for (const site of SPIRE_SITES) {
      const dx = x - site.x;
      const dz = z - site.z;
      if (dx * dx + dz * dz < 28 * site.scale * site.scale) {
        blocked = true;
        break;
      }
    }
    // Keep foreground Hero, Spire & Lake camera sightlines unobstructed
    if (Math.hypot(x + 8.5, z - 42) < 9.5) blocked = true;
    if (Math.hypot(x - 1.5, z - 32.5) < 7.0) blocked = true;
    if (Math.hypot(x + 9.8, z - 4.5) < 7.5) blocked = true;
    if (blocked) continue;

    const scale = (0.48 + r3 * 0.72) * (1.0 - smoothstep(7.0, 11.5, relY) * 0.42);
    dummy.position.set(x, y - 0.35, z);
    dummy.rotation.set((r1 - 0.5) * 0.06, r3 * Math.PI * 2, (r2 - 0.5) * 0.06);
    dummy.scale.set(scale, scale * (0.9 + r1 * 0.35), scale);
    dummy.updateMatrix();
    pineTransforms.push(dummy.matrix.clone());
  }

  const pineInst = new THREE.InstancedMesh(pineGeo, pineMat, pineTransforms.length);
  for (let i = 0; i < pineTransforms.length; i++) {
    pineInst.setMatrixAt(i, pineTransforms[i]);
  }
  pineInst.instanceMatrix.needsUpdate = true;
  pineInst.castShadow = true;
  pineInst.receiveShadow = true;
  valleyGroup.add(pineInst);

  // 6. Glacial Shoreline Boulders (InstancedMesh)
  const boulderGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const bPos = boulderGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bPos.count; i++) {
    const vx = bPos.getX(i);
    const vy = bPos.getY(i);
    const vz = bPos.getZ(i);
    const n = 0.78 + 0.36 * hash2D(vx * 7.3 + vy * 3.1, vz * 5.9);
    bPos.setXYZ(i, vx * n * 1.15, vy * n * 0.72, vz * n);
  }
  boulderGeo.computeVertexNormals();

  const boulderMat = new THREE.MeshStandardMaterial({
    map: textures.alpineRock.map,
    normalMap: textures.alpineRock.normalMap,
    roughnessMap: textures.alpineRock.roughnessMap,
    color: new THREE.Color(0x8896a6),
    roughness: 0.86,
    metalness: 0.06,
  });
  clipMaterials.push(boulderMat);

  const boulderMats: THREE.Matrix4[] = [];
  for (let i = 0; i < 950 && boulderMats.length < 160; i++) {
    const r1 = hash2D(i * 4.19, 9.7);
    const r2 = hash2D(i * 6.31, 52.3);
    const r3 = hash2D(i * 1.93, 71.1);
    const x = (r1 * 2 - 1) * 24.5;
    const z = -48 + r2 * 86;
    const y = getTerrainHeight(x, z);
    const slope = getTerrainSlope(x, z);
    // Strictly plant boulders on gentle shoreline banks/benches so ZERO rocks hang off vertical cliff walls!
    if (y < -0.35 || y > 3.2 || slope > 0.21) continue;

    const sc = 0.42 + r3 * 1.15;
    dummy.position.set(x, y - sc * 0.46, z);
    dummy.rotation.set(r1 * 1.4, r2 * 6.28, r3 * 1.4);
    dummy.scale.set(sc * 1.25, sc * 0.65, sc);
    dummy.updateMatrix();
    boulderMats.push(dummy.matrix.clone());
  }

  const boulderInst = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderMats.length);
  for (let i = 0; i < boulderMats.length; i++) {
    boulderInst.setMatrixAt(i, boulderMats[i]);
  }
  boulderInst.instanceMatrix.needsUpdate = true;
  boulderInst.castShadow = true;
  boulderInst.receiveShadow = true;
  valleyGroup.add(boulderInst);

  // 7. 5 Colossal Brutalist Silver-Titanium Forerunner Beacon Spires
  const forerunnerMat = new THREE.MeshStandardMaterial({
    map: textures.forerunnerArmor.map,
    normalMap: textures.forerunnerArmor.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: textures.forerunnerArmor.roughnessMap,
    emissiveMap: textures.forerunnerArmor.emissiveMap,
    emissive: new THREE.Color(0x52c4ff),
    emissiveIntensity: 1.25,
    color: new THREE.Color(0xd2dde8),
    metalness: 0.78,
    roughness: 0.34,
  });
  clipMaterials.push(forerunnerMat);

  const forerunnerDarkMat = new THREE.MeshStandardMaterial({
    map: textures.forerunnerArmor.map,
    normalMap: textures.forerunnerArmor.normalMap,
    roughnessMap: textures.forerunnerArmor.roughnessMap,
    color: new THREE.Color(0x283444),
    metalness: 0.84,
    roughness: 0.44,
  });
  clipMaterials.push(forerunnerDarkMat);

  const forerunnerGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x9ee6ff),
  });
  clipMaterials.push(forerunnerGlowMat);

  const spires: AnimatedSpire[] = [];
  for (const site of SPIRE_SITES) {
    const spire = buildForerunnerSpire(
      site,
      forerunnerMat,
      forerunnerDarkMat,
      forerunnerGlowMat,
      shaderClipMaterials,
    );
    valleyGroup.add(spire.group);
    spires.push(spire);
  }

  // Lakeside ancient Forerunner architectural shore pylons
  const causeway = buildCausewayMonoliths(forerunnerMat, forerunnerGlowMat);
  valleyGroup.add(causeway);

  // 8. Colossal Ringed Gas Giant & Translucent Ice Rings + Eclipse Diamond-Ring Corona
  const gasGroup = new THREE.Group();
  gasGroup.position.copy(GAS_GIANT_POS);
  scene.add(gasGroup);

  const gasGiantMat = createGasGiantMaterial(textures.gasGiantMap);
  gasGiantMat.uniforms.uPlanetCenter.value.copy(GAS_GIANT_POS);
  shaderClipMaterials.push(gasGiantMat);

  const gasGiantMesh = new THREE.Mesh(
    new THREE.SphereGeometry(GAS_GIANT_RADIUS, 72, 48),
    gasGiantMat,
  );
  gasGiantMesh.rotation.set(0.24, 0.3, -0.28);
  gasGroup.add(gasGiantMesh);

  const gasRingMat = createGasRingMaterial(textures.gasGiantRingsMap);
  gasRingMat.uniforms.uPlanetCenter.value.copy(GAS_GIANT_POS);
  gasRingMat.uniforms.uPlanetRadius.value = GAS_GIANT_RADIUS;
  shaderClipMaterials.push(gasRingMat);

  const gasRingMesh = new THREE.Mesh(
    new THREE.RingGeometry(112, 215, 128, 2),
    gasRingMat,
  );
  gasRingMesh.rotation.set(1.26, 0.22, -0.36);
  gasRingMesh.renderOrder = 2;
  gasGroup.add(gasRingMesh);

  // Compute exact world normal of the tilted ice rings for planet-on-ring & ring-on-planet shadows
  gasRingMesh.updateMatrixWorld(true);
  const ringNormal = new THREE.Vector3(0, 0, 1).applyQuaternion(gasRingMesh.quaternion).normalize();
  gasGiantMat.uniforms.uRingNormal.value.copy(ringNormal);

  // Solar Eclipse Corona & Diamond-Ring Flare billboard (dynamically aligned behind Gas Giant)
  const eclipseCoronaMat = createEclipseCoronaMaterial();
  shaderClipMaterials.push(eclipseCoronaMat);
  const eclipseCoronaMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(660, 660),
    eclipseCoronaMat,
  );
  eclipseCoronaMesh.position.copy(GAS_GIANT_POS);
  eclipseCoronaMesh.renderOrder = 5;
  scene.add(eclipseCoronaMesh);

  // 9. Polar Night Sapphire-Violet Aurora Curtains
  const auroraMat = createAuroraMaterial();
  shaderClipMaterials.push(auroraMat);
  const auroraGroup = buildAuroraCurtains(auroraMat);
  scene.add(auroraGroup);

  const dispose = () => {
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  return {
    scene,
    ringSpinGroup,
    ringSurfaceMat,
    ringHullMat,
    ringAtmoRimMat,
    skyDome,
    skyDomeMat,
    gasGiantMesh,
    gasGiantMat,
    gasRingMat,
    eclipseCoronaMesh,
    eclipseCoronaMat,
    waterMesh,
    waterMat,
    terrainMat,
    forerunnerMat,
    forerunnerDarkMat,
    forerunnerGlowMat,
    auroraGroup,
    auroraMat,
    spires,
    orbitalBeamMats,
    clipMaterials,
    shaderClipMaterials,
    sunLight,
    fillLight,
    hemiLight,
    waterClipPlane,
    dispose,
  };
}
