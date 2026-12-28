import * as THREE from 'three';
import { PEAK_SPECS } from './presets';
import { createCrystalMaterial, createFarMountainMaterial } from './shaders';
import { AtmospherePreset, PeakSpec, ProceduralTextureSet, UpdatableSystem } from './types';

function seededRand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashAngle(a: number, b: number, seed: number): number {
  const s = Math.sin(a * 12.9898 + b * 78.233 + seed * 37.719) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Builds a single floating mineral-green Song-dynasty karst peak with:
 * - Guaranteed flat sculpted upper terrace at exact `spec.topY` (so architecture grounds with 0 clipping/floating)
 * - Angular vertical karst crag flutes (斧劈皴) and overhanging rock shelves
 * - Tapered stalactite underside descending to `spec.bottomY`
 * - Vertex-painted Song mineral blue-green (石青/石绿), mossy ochre crown, and dark ink basalt roots
 */
function buildFloatingKarstGeometry(
  rx: number,
  rz: number,
  topY: number,
  bottomY: number,
  cliffFlare: number,
  seed: number,
  radialSegs = 48,
  heightSegs = 22
): THREE.BufferGeometry {
  const height = topY - bottomY;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cTopMoss = new THREE.Color('#4d8e70'); // vibrant malachite mineral green (石绿)
  const cTopOchre = new THREE.Color('#a89468'); // warm Song ochre highlight (赭石)
  const cMidJade = new THREE.Color('#2f7c86'); // rich azurite-celadon cliff (石青)
  const cMidBlue = new THREE.Color('#245a73'); // deep mineral azurite shadow
  const cDeepInk = new THREE.Color('#1c2a38'); // dark limestone ink crag
  const cRootCyan = new THREE.Color('#2a7882'); // subtle crystal-vein infusion at floating spire tips
  const tmpColor = new THREE.Color();

  // Ring 0 = flat center of top terrace; Ring 1 = inner flat terrace; Ring 2 = outer terrace rim;
  // Rings 3..(heightSegs+2) = dramatic craggy terraced karst cliffs -> narrow jagged stalactite spire
  const totalRings = heightSegs + 3;

  const ridgeFactor = (theta: number, vFrac: number): number => {
    const h1 = Math.sin(theta * 3.0 + seed * 1.13) * 0.14;
    const h2 = Math.cos(theta * 5.0 - seed * 0.71) * 0.12;
    const h3 = Math.sin(theta * 7.0 + vFrac * 4.2 + seed * 2.17) * 0.09;
    const h4 = Math.cos(theta * 11.0 - vFrac * 5.8 + seed * 0.37) * 0.055;
    // Sharp angular karst buttress fins (崖壁棱脊)
    const fin = Math.pow(Math.max(Math.abs(Math.sin(theta * 4.0 + seed * 0.5)), 0.0), 2.2) * 0.13;
    return 1.0 + (h1 + h2 + h3 + h4 + fin) * (0.28 + 0.72 * vFrac);
  };

  // Top center vertex (index 0)
  positions.push(0, topY, 0);
  uvs.push(0.5, 0.5);
  colors.push(cTopMoss.r, cTopMoss.g, cTopMoss.b);

  for (let r = 0; r < totalRings; r++) {
    let y = topY;
    let profileScale = 1.0;
    let vFrac = 0.0;

    if (r === 0) {
      // Inner flat plateau ring (strictly flat at topY so buildings/plinths never clip)
      y = topY;
      profileScale = 0.8;
      vFrac = 0.0;
    } else if (r === 1) {
      // Plateau rim edge
      y = topY - 0.08;
      profileScale = 1.0;
      vFrac = 0.03;
    } else {
      const t = (r - 1) / heightSegs; // 0.05 .. 1.0 down to stalactite tip
      vFrac = t;
      y = topY - t * height;
      // Crisp craggy undercut + jagged stepped karst tapering into floating stalactite spire ABOVE the clouds!
      if (t < 0.12) {
        const u = t / 0.12;
        profileScale = 1.0 + Math.sin(u * Math.PI * 0.5) * (cliffFlare - 1.0);
      } else {
        const u = (t - 0.12) / 0.88;
        // Dramatic stepped karst rock strata shelves + narrow tapered inverted pinnacle
        const terraceStep = Math.sin(u * Math.PI * 6.0) * 0.068 * (1.0 - u * 0.75);
        profileScale = cliffFlare * Math.pow(Math.max(1.0 - u, 0.0), 1.62) + terraceStep;
        if (r === totalRings - 1) {
          profileScale = 0.025;
        }
      }
    }

    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const theta = u * Math.PI * 2.0;
      const rf = r === 0 ? 1.0 : ridgeFactor(theta, vFrac);
      // Keep top rim organic but never shrinking inside the safe architecture radius
      const safeRf = r <= 1 ? Math.max(rf, 0.98) : rf;

      let vx = Math.cos(theta) * rx * profileScale * safeRf;
      let vz = Math.sin(theta) * rz * profileScale * safeRf;
      let vy = y;

      // Subtle rocky lip irregularity outside flat architecture pad
      if (r >= 2 && r < totalRings - 1) {
        const ledgeNoise = (hashAngle(s, r, seed) - 0.5) * 0.85;
        vy += ledgeNoise * Math.min(1.0, vFrac * 3.0);
        // Organic horizontal lean toward spire root tip
        const leanX = Math.sin(seed * 1.7) * 1.6 * vFrac * vFrac;
        const leanZ = Math.cos(seed * 2.3) * 1.6 * vFrac * vFrac;
        vx += leanX;
        vz += leanZ;
      }

      positions.push(vx, vy, vz);
      uvs.push(u * 3.0, vFrac * 3.2);

      // Mineral-green Song painting palette gradient (石青石绿 + 墨青 + 赭石点苔)
      const angleVar = 0.5 + 0.5 * Math.sin(theta * 3.0 + seed);
      if (r <= 1) {
        tmpColor.copy(cTopMoss).lerp(cTopOchre, angleVar * 0.35);
      } else if (vFrac < 0.28) {
        const k = vFrac / 0.28;
        tmpColor.copy(cTopMoss).lerp(cMidJade, k);
        tmpColor.lerp(cTopOchre, (1.0 - k) * angleVar * 0.25);
      } else if (vFrac < 0.65) {
        const k = (vFrac - 0.28) / 0.37;
        tmpColor.copy(cMidJade).lerp(cMidBlue, k * 0.72);
        tmpColor.lerp(cDeepInk, (1.0 - angleVar) * 0.28);
      } else {
        const k = (vFrac - 0.65) / 0.35;
        tmpColor.copy(cMidBlue).lerp(cDeepInk, 0.55 + k * 0.32);
        tmpColor.lerp(cRootCyan, k * 0.42);
      }

      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
  }

  // Bottom tip cap vertex
  const bottomIdx = positions.length / 3;
  positions.push(Math.sin(seed * 1.7) * 1.6, bottomY - 1.2, Math.cos(seed * 2.3) * 1.6);
  uvs.push(0.5, 1.0);
  colors.push(cRootCyan.r, cRootCyan.g, cRootCyan.b);

  const stride = radialSegs + 1;

  // Top cap fan (center 0 -> ring 0)
  for (let s = 0; s < radialSegs; s++) {
    const a = 1 + s;
    const b = 1 + s + 1;
    indices.push(0, b, a);
  }

  // Side strips between consecutive rings
  for (let r = 0; r < totalRings - 1; r++) {
    const rowA = 1 + r * stride;
    const rowB = 1 + (r + 1) * stride;
    for (let s = 0; s < radialSegs; s++) {
      const a = rowA + s;
      const b = rowA + s + 1;
      const c = rowB + s;
      const d = rowB + s + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  // Bottom tip fan
  const lastRow = 1 + (totalRings - 1) * stride;
  for (let s = 0; s < radialSegs; s++) {
    indices.push(lastRow + s, lastRow + s + 1, bottomIdx);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a jagged upward karst crag pinnacle (for guardian summits & rear flanking framing spires).
 */
function buildKarstCragSpire(
  radius: number,
  height: number,
  seed: number,
  leanX = 0,
  leanZ = 0
): THREE.BufferGeometry {
  const segs = 14;
  const hSegs = 12;
  const geo = new THREE.CylinderGeometry(radius * 0.14, radius, height, segs, hSegs, false);
  geo.translate(0, height * 0.5, 0);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cBase = new THREE.Color('#285763');
  const cMid = new THREE.Color('#3a776f');
  const cTip = new THREE.Color('#5f916c');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    const frac = Math.max(0, Math.min(1, y / height));
    const angle = Math.atan2(z, x);
    const flute = 1.0 + 0.24 * Math.sin(angle * 4.0 + seed) + 0.16 * Math.cos(angle * 7.0 - frac * 4.0 + seed);
    const step = 1.0 + 0.08 * Math.sin(frac * Math.PI * 4.0);
    x = x * flute * step + leanX * frac * frac;
    z = z * flute * step + leanZ * frac * frac;
    pos.setXYZ(i, x, y, z);

    tmp.copy(cBase).lerp(cMid, Math.min(1, frac * 1.4)).lerp(cTip, Math.max(0, (frac - 0.55) * 2.0));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds hanging satellite stalactite fangs fused cleanly onto the underside of floating peaks.
 */
function addStalactiteFangs(
  parent: THREE.Group,
  spec: PeakSpec,
  rockMat: THREE.Material
): void {
  const rand = seededRand(spec.seed + 77);
  const count = spec.id === 'main' ? 7 : 4;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + rand() * 0.45;
    const dist = 0.42 + rand() * 0.34;
    const fx = Math.cos(angle) * spec.topRadiusX * dist;
    const fz = Math.sin(angle) * spec.topRadiusZ * dist;
    const fangH = (spec.topY - spec.bottomY) * (0.36 + rand() * 0.24);
    const fangR = Math.min(spec.topRadiusX, spec.topRadiusZ) * (0.18 + rand() * 0.11);
    const fangGeo = buildKarstCragSpire(fangR, fangH, spec.seed + i * 19);
    // Flip upside down so it hangs downward from the peak's belly
    fangGeo.rotateX(Math.PI);
    const mesh = new THREE.Mesh(fangGeo, rockMat);
    mesh.position.set(fx, spec.topY - 7.0 - rand() * 4.5, fz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
  }
}

/**
 * Builds glowing hexagonal cyan-jade spirit-vein crystal roots (灵脉晶根)
 * visibly emerging from lower-mid cliff fissures above the cloud sea & tapering peak undersides.
 */
function addSpiritCrystals(
  parent: THREE.Group,
  spec: PeakSpec,
  crystalMat: THREE.ShaderMaterial
): void {
  if (!spec.hasCrystals) return;
  const rand = seededRand(spec.seed + 999);
  const baseGeo = new THREE.CylinderGeometry(0.05, 0.44, 1.0, 6, 1, false);
  baseGeo.translate(0, 0.5, 0);

  const heightSpan = spec.topY - spec.bottomY;
  for (let i = 0; i < spec.crystalCount; i++) {
    const a = (i / spec.crystalCount) * Math.PI * 2 + rand() * 0.42;
    // Place upper-mid & lower cliff crystals prominently above Y = 1..14 so their cyan-jade veins gleam cleanly over the clouds!
    const depthFrac = 0.28 + rand() * 0.42;
    const rFrac = Math.pow(Math.max(1.0 - depthFrac, 0.14), 1.32) * 0.92;
    const cx = Math.cos(a) * spec.topRadiusX * rFrac;
    const cz = Math.sin(a) * spec.topRadiusZ * rFrac;
    const cy = spec.topY - heightSpan * depthFrac;

    const len = (2.8 + rand() * 4.2) * (spec.id === 'main' ? 1.25 : 1.0);
    const thick = (0.72 + rand() * 0.68) * (spec.id === 'main' ? 1.2 : 1.0);

    const mesh = new THREE.Mesh(baseGeo, crystalMat);
    mesh.position.set(cx, cy, cz);
    mesh.scale.set(thick, len, thick);

    // Point boldly outward and diagonally downward like luminous crystal clusters bursting from cliff veins
    const outDir = new THREE.Vector3(Math.cos(a) * 0.82, -0.58 - rand() * 0.25, Math.sin(a) * 0.82).normalize();
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), outDir);
    parent.add(mesh);
  }
}

/**
 * Builds a gnarled cantilevered Song-style Immortal Cliff Pine (悬崖迎客松)
 * with curved dark bark trunk and layered horizontal cloud-pad needle canopies.
 */
function buildCliffPine(
  barkMat: THREE.Material,
  needleMat: THREE.Material,
  scale = 1.0,
  leanAngle = 0,
  seed = 1
): THREE.Group {
  const rand = seededRand(seed);
  const group = new THREE.Group();

  // Twisted cantilevered trunk leaning out over the misty cliff edge
  const leanDirX = Math.cos(leanAngle);
  const leanDirZ = Math.sin(leanAngle);
  const pts = [
    new THREE.Vector3(0, -0.25, 0),
    new THREE.Vector3(leanDirX * 0.65, 1.35, leanDirZ * 0.65),
    new THREE.Vector3(leanDirX * 2.05, 2.55, leanDirZ * 2.05),
    new THREE.Vector3(leanDirX * 3.35, 3.35, leanDirZ * 3.35),
    new THREE.Vector3(leanDirX * 4.45, 3.65, leanDirZ * 4.45),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const trunkGeo = new THREE.TubeGeometry(curve, 14, 0.24, 7, false);

  // Taper trunk radius cleanly toward tip
  const tPos = trunkGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tPos.count; i++) {
    const ring = Math.floor(i / 8);
    const t = ring / 14;
    const cPt = curve.getPoint(Math.min(1, t));
    const dx = tPos.getX(i) - cPt.x;
    const dy = tPos.getY(i) - cPt.y;
    const dz = tPos.getZ(i) - cPt.z;
    const taper = 1.15 - t * 0.72;
    tPos.setXYZ(i, cPt.x + dx * taper, cPt.y + dy * taper, cPt.z + dz * taper);
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, barkMat);
  trunk.castShadow = true;
  group.add(trunk);

  // Secondary counter-branch balancing the asymmetric Eastern ink composition
  const bPts = [
    pts[1].clone(),
    new THREE.Vector3(leanDirX * -0.45 - leanDirZ * 0.85, 2.25, leanDirZ * -0.45 + leanDirX * 0.85),
    new THREE.Vector3(leanDirX * -1.25 - leanDirZ * 1.4, 2.85, leanDirZ * -1.25 + leanDirX * 1.4),
  ];
  const bCurve = new THREE.CatmullRomCurve3(bPts);
  const branch = new THREE.Mesh(new THREE.TubeGeometry(bCurve, 8, 0.12, 6, false), barkMat);
  branch.castShadow = true;
  group.add(branch);

  // Sculpted flat-topped layered pine needle cloud pads (迎客松云片)
  const padGeo = new THREE.IcosahedronGeometry(1.0, 1);
  padGeo.scale(1.38, 0.34, 1.12);
  // Subtle vertex color shade from deep shadow pine underside to sunlit emerald crown
  const pPos = padGeo.attributes.position as THREE.BufferAttribute;
  const pCol = new Float32Array(pPos.count * 3);
  const cDark = new THREE.Color('#183a34');
  const cMid = new THREE.Color('#275f4d');
  const cLit = new THREE.Color('#4d8e6c');
  const tmp = new THREE.Color();
  for (let i = 0; i < pPos.count; i++) {
    const ny = (pPos.getY(i) + 0.34) / 0.68;
    tmp.copy(cDark).lerp(cMid, Math.min(1, ny * 1.3)).lerp(cLit, Math.max(0, ny - 0.5) * 1.5);
    pCol[i * 3] = tmp.r;
    pCol[i * 3 + 1] = tmp.g;
    pCol[i * 3 + 2] = tmp.b;
  }
  padGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));

  const padPlacements: [THREE.Vector3, number][] = [
    [pts[2].clone().add(new THREE.Vector3(0, 0.45, 0)), 1.05],
    [pts[3].clone().add(new THREE.Vector3(0, 0.42, 0)), 1.25],
    [pts[4].clone().add(new THREE.Vector3(0, 0.28, 0)), 1.45],
    [pts[4].clone().add(new THREE.Vector3(leanDirX * 0.8, 0.12, leanDirZ * 0.8)), 0.95],
    [bPts[2].clone().add(new THREE.Vector3(0, 0.32, 0)), 1.1],
    [pts[2].clone().add(new THREE.Vector3(-leanDirZ * 0.9, 0.95, leanDirX * 0.9)), 0.9],
  ];

  for (const [pos, rad] of padPlacements) {
    const pad = new THREE.Mesh(padGeo, needleMat);
    pad.position.copy(pos);
    const s = rad * (0.88 + rand() * 0.24);
    pad.scale.set(s, s * (0.85 + rand() * 0.3), s);
    pad.rotation.y = rand() * Math.PI * 2;
    pad.castShadow = true;
    pad.receiveShadow = true;
    group.add(pad);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Builds a glowing Immortal Peach-Blossom Tree (仙桃古树) with dark gnarled branches
 * and billowing luminous sakura-peach blossom clusters.
 */
function buildPeachBlossomTree(
  barkMat: THREE.Material,
  blossomMat: THREE.Material,
  scale = 1.0,
  seed = 1
): THREE.Group {
  const rand = seededRand(seed);
  const group = new THREE.Group();

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.25, 0),
    new THREE.Vector3(0.35, 1.2, -0.2),
    new THREE.Vector3(-0.15, 2.4, 0.3),
    new THREE.Vector3(0.45, 3.2, 0.65),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 10, 0.22, 6, false), barkMat);
  trunk.castShadow = true;
  group.add(trunk);

  const b1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.15, 1.8, 0.05),
    new THREE.Vector3(-1.1, 2.55, -0.65),
    new THREE.Vector3(-1.85, 3.05, -0.95),
  ]);
  const b2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, 2.2, 0.2),
    new THREE.Vector3(1.15, 2.85, -0.75),
    new THREE.Vector3(1.7, 3.35, -1.1),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(b1, 7, 0.11, 5, false), barkMat));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(b2, 7, 0.1, 5, false), barkMat));

  const puffGeo = new THREE.IcosahedronGeometry(1.0, 1);
  const pPos = puffGeo.attributes.position as THREE.BufferAttribute;
  const pCol = new Float32Array(pPos.count * 3);
  const cDeep = new THREE.Color('#de7895');
  const cSoft = new THREE.Color('#fbc0d0');
  const cTip = new THREE.Color('#fff0f4');
  const tmp = new THREE.Color();
  for (let i = 0; i < pPos.count; i++) {
    const ny = (pPos.getY(i) + 1.0) * 0.5;
    tmp.copy(cDeep).lerp(cSoft, Math.min(1, ny * 1.2)).lerp(cTip, Math.max(0, ny - 0.55) * 2.0);
    pCol[i * 3] = tmp.r;
    pCol[i * 3 + 1] = tmp.g;
    pCol[i * 3 + 2] = tmp.b;
  }
  puffGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));

  const clusters: [number, number, number, number][] = [
    [0.45, 3.55, 0.65, 0.92],
    [-0.45, 3.85, 0.15, 0.86],
    [-1.75, 3.35, -0.9, 0.88],
    [1.65, 3.55, -1.05, 0.84],
    [1.05, 3.15, 1.35, 0.72],
    [-1.15, 3.05, 0.95, 0.7],
    [0.05, 4.18, -0.25, 0.78],
    [1.15, 3.9, 0.25, 0.68],
    [-0.95, 3.62, -0.55, 0.74],
    [0.65, 3.15, -1.25, 0.66],
    [-1.65, 2.85, 0.25, 0.62],
    [1.95, 3.08, -0.22, 0.64],
    [0.12, 3.45, 1.48, 0.6],
    [-0.25, 4.35, 0.45, 0.56],
  ];

  for (const [cx, cy, cz, r] of clusters) {
    const puff = new THREE.Mesh(puffGeo, blossomMat);
    puff.position.set(cx + (rand() - 0.5) * 0.35, cy + (rand() - 0.5) * 0.24, cz + (rand() - 0.5) * 0.35);
    puff.scale.set(r * (1.1 + rand() * 0.25), r * (0.58 + rand() * 0.18), r * (1.05 + rand() * 0.25));
    puff.rotation.set((rand() - 0.5) * 0.3, rand() * Math.PI * 2, (rand() - 0.5) * 0.3);
    puff.castShadow = true;
    group.add(puff);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Builds 360° layered Song-dynasty ink-wash distant horizon mountain ridges
 * emerging softly from the cloud sea with graceful organic shanshui silhouettes.
 */
function buildDistantHorizonMountains(farMat: THREE.ShaderMaterial): THREE.Group {
  const group = new THREE.Group();
  const rings = [
    { radius: 185, baseH: -8, peakH: 48, segs: 180, ringVal: 0.0, seed: 11 },
    { radius: 255, baseH: -10, peakH: 68, segs: 180, ringVal: 0.55, seed: 29 },
    { radius: 335, baseH: -12, peakH: 88, segs: 180, ringVal: 1.0, seed: 47 },
  ];

  for (const rSpec of rings) {
    const positions: number[] = [];
    const ringAttr: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= rSpec.segs; i++) {
      const u = i / rSpec.segs;
      const theta = u * Math.PI * 2;
      // Graceful rolling Song-dynasty multi-ridge landscape contour (smooth valleys + poetic karst peaks)
      const m1 = 0.5 + 0.5 * Math.sin(theta * 4.0 + rSpec.seed);
      const m2 = Math.pow(Math.max(0.5 + 0.5 * Math.cos(theta * 7.0 - rSpec.seed * 1.3), 0.0), 1.65) * 0.62;
      const m3 = (0.5 + 0.5 * Math.sin(theta * 13.0 + rSpec.seed * 0.7)) * 0.26;
      const m4 = (0.5 + 0.5 * Math.cos(theta * 21.0 - rSpec.seed * 2.1)) * 0.1;
      const crestY = rSpec.baseH + 10.0 + (m1 * 0.38 + m2 + m3 + m4) * rSpec.peakH;

      const radJitter = rSpec.radius + Math.sin(theta * 5.0 + rSpec.seed) * 16.0;
      const x = Math.cos(theta) * radJitter;
      const z = Math.sin(theta) * radJitter;

      positions.push(x, rSpec.baseH, z);
      positions.push(x * 0.97, crestY, z * 0.97);
      ringAttr.push(rSpec.ringVal, rSpec.ringVal);
    }

    for (let i = 0; i < rSpec.segs; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, d);
      indices.push(a, d, b);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('aRing', new THREE.Float32BufferAttribute(ringAttr, 1));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, farMat);
    group.add(mesh);
  }
  return group;
}

export interface PeaksSystemResult {
  group: THREE.Group;
  system: UpdatableSystem;
  peakCount: number;
}

export function createPeaksAndFloraSystem(textures: ProceduralTextureSet): PeaksSystemResult {
  const group = new THREE.Group();
  group.name = 'PeaksAndFlora';

  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.rockMap,
    normalMap: textures.rockNormal,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: textures.rockRough,
    roughness: 0.86,
    metalness: 0.04,
    vertexColors: true,
  });

  const crystalMat = createCrystalMaterial();
  const farMountainMat = createFarMountainMaterial();

  const barkMat = new THREE.MeshStandardMaterial({
    color: '#3c2c26',
    roughness: 0.92,
    metalness: 0.02,
  });

  const needleMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.02,
  });

  const blossomMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    emissive: new THREE.Color('#ff8aa8'),
    emissiveIntensity: 0.16,
    roughness: 0.72,
    metalness: 0.0,
  });

  // 1. Build all 7 Floating Mineral-Green Karst Peaks
  for (const spec of PEAK_SPECS) {
    const peakGroup = new THREE.Group();
    peakGroup.name = `Peak_${spec.id}`;
    peakGroup.position.set(spec.x, 0, spec.z);

    const bodyGeo = buildFloatingKarstGeometry(
      spec.topRadiusX,
      spec.topRadiusZ,
      spec.topY,
      spec.bottomY,
      spec.cliffFlare,
      spec.seed,
      spec.id === 'main' ? 56 : 44,
      spec.id === 'main' ? 24 : 20
    );
    const bodyMesh = new THREE.Mesh(bodyGeo, rockMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    peakGroup.add(bodyMesh);

    // Underside stalactite rock fangs
    addStalactiteFangs(peakGroup, spec, rockMat);

    // Embedded cyan-jade spirit-vein crystals (灵脉晶根)
    addSpiritCrystals(peakGroup, spec, crystalMat);

    // Peak-specific sculpted secondary rock formations (zero clipping with architecture!)
    if (spec.id === 'main') {
      // Integrated Front Yaochi & Arrival Terrace Lobe (centered at local z = +14.5 -> world z = +11.0, topY = 22.0)
      const frontLobeGeo = buildFloatingKarstGeometry(13.2, 7.2, 22.0, -10.5, 1.03, 118, 48, 20);
      const frontLobe = new THREE.Mesh(frontLobeGeo, rockMat);
      frontLobe.position.set(0, 0, 14.5);
      frontLobe.castShadow = true;
      frontLobe.receiveShadow = true;
      peakGroup.add(frontLobe);

      // Protruding mid-cliff waterfall splash ledges on Main Peak cleanly catching the front cascades!
      const westSplashGeo = buildFloatingKarstGeometry(3.4, 2.8, 11.4, 4.6, 1.04, 131, 20, 10);
      const westSplash = new THREE.Mesh(westSplashGeo, rockMat);
      westSplash.position.set(-13.8, 0, 21.8); // world (-13.8, 11.4, +18.3)
      westSplash.receiveShadow = true;
      peakGroup.add(westSplash);

      const eastSplashGeo = buildFloatingKarstGeometry(2.9, 2.5, 10.8, 4.2, 1.04, 137, 20, 10);
      const eastSplash = new THREE.Mesh(eastSplashGeo, rockMat);
      eastSplash.position.set(14.6, 0, 20.8); // world (+14.6, 10.8, +17.3)
      eastSplash.receiveShadow = true;
      peakGroup.add(eastSplash);

      // Dramatic rear flanking Song karst crag pinnacles strictly OUTSIDE Grand Pavilion (x = ±16.8, z = -11.5 local)
      const rearLeftCrag = new THREE.Mesh(buildKarstCragSpire(4.5, 14.5, 151, -1.6, -0.8), rockMat);
      rearLeftCrag.position.set(-16.2, 19.5, -10.8);
      rearLeftCrag.castShadow = true;
      rearLeftCrag.receiveShadow = true;
      peakGroup.add(rearLeftCrag);

      const rearRightCrag = new THREE.Mesh(buildKarstCragSpire(4.2, 13.0, 163, 1.4, -0.9), rockMat);
      rearRightCrag.position.set(16.2, 19.2, -10.2);
      rearRightCrag.castShadow = true;
      rearRightCrag.receiveShadow = true;
      peakGroup.add(rearRightCrag);
    }

    if (spec.id === 'west-kiosk') {
      // Dramatic elevated rear-west rock cliff cradling the upper waterfall spring behind Viewing Kiosk
      const springCrag = new THREE.Mesh(buildKarstCragSpire(5.8, 12.2, 419, -1.2, -0.8), rockMat);
      springCrag.position.set(-5.8, 16.5, -3.5);
      springCrag.castShadow = true;
      springCrag.receiveShadow = true;
      peakGroup.add(springCrag);

      // Mid-cliff waterfall splash shelf clearly protruding on the front cliff below West Twin Falls
      const westFallLedge = new THREE.Mesh(buildFloatingKarstGeometry(3.0, 2.5, 10.2, 4.6, 1.04, 431, 18, 8), rockMat);
      westFallLedge.position.set(2.0, 0, 10.4); // world (-33.5, 10.2, +18.9)
      peakGroup.add(westFallLedge);
    }

    if (spec.id === 'nw-crag') {
      const twinA = new THREE.Mesh(buildKarstCragSpire(5.2, 13.5, 521, -1.4, -0.5), rockMat);
      twinA.position.set(-2.2, 27.5, -1.8);
      twinA.castShadow = true;
      peakGroup.add(twinA);
      const twinB = new THREE.Mesh(buildKarstCragSpire(3.6, 9.8, 533, 1.2, 0.8), rockMat);
      twinB.position.set(3.2, 27.8, 1.5);
      twinB.castShadow = true;
      peakGroup.add(twinB);
    }

    if (spec.id === 'ne-crag') {
      const twinA = new THREE.Mesh(buildKarstCragSpire(4.9, 12.8, 621, 1.5, -0.7), rockMat);
      twinA.position.set(1.8, 26.2, -1.5);
      twinA.castShadow = true;
      peakGroup.add(twinA);
      const twinB = new THREE.Mesh(buildKarstCragSpire(3.4, 9.2, 637, -1.1, 0.9), rockMat);
      twinB.position.set(-3.1, 26.5, 1.8);
      twinB.castShadow = true;
      peakGroup.add(twinB);
    }

    if (spec.id === 'sw-sentinel') {
      const horn = new THREE.Mesh(buildKarstCragSpire(3.0, 7.6, 719, -1.1, 0.6), rockMat);
      horn.position.set(-2.4, 10.8, -1.2);
      horn.castShadow = true;
      peakGroup.add(horn);
    }

    group.add(peakGroup);
  }

  // 2. Sculpted Gnarled Immortal Cliff Pines (悬崖迎客松) — carefully placed on cliff rims outside buildings
  const pinePlacements: { pos: [number, number, number]; scale: number; lean: number; seed: number }[] = [
    // Main Peak cliff rims & terraces
    { pos: [-13.2, 25.9, -6.5], scale: 1.22, lean: Math.PI * 0.92, seed: 11 },
    { pos: [13.4, 25.9, -6.2], scale: 1.18, lean: 0.14, seed: 12 },
    { pos: [11.8, 21.9, 13.8], scale: 1.05, lean: 0.45, seed: 13 },
    { pos: [-12.6, 21.9, 6.2], scale: 0.98, lean: Math.PI * 1.12, seed: 14 },
    // Foreground Gate Peak welcoming pines framing Mountain Gate
    { pos: [-9.2, 14.4, 41.5], scale: 1.18, lean: Math.PI * 0.85, seed: 21 },
    { pos: [9.4, 14.4, 42.2], scale: 1.14, lean: 0.25, seed: 22 },
    { pos: [-7.5, 14.4, 49.5], scale: 0.96, lean: Math.PI * 0.65, seed: 23 },
    // East Sword-Vault Peak
    { pos: [44.2, 20.4, 3.2], scale: 1.15, lean: -0.25, seed: 31 },
    { pos: [33.5, 20.4, 13.2], scale: 1.02, lean: Math.PI * 0.55, seed: 32 },
    // West Waterfall Cliff framing Viewing Kiosk
    { pos: [-38.8, 19.4, 13.5], scale: 1.18, lean: Math.PI * 0.72, seed: 41 },
    { pos: [-29.2, 19.4, 3.8], scale: 0.96, lean: -0.7, seed: 42 },
    // SW Sentinel Spire iconic cliff pine (foreground-left Hero framing)
    { pos: [-26.2, 11.9, 38.8], scale: 1.26, lean: 0.32, seed: 51 },
    // NW & NE Guardian Crags
    { pos: [-35.5, 29.3, -27.5], scale: 1.32, lean: 0.65, seed: 61 },
    { pos: [36.2, 27.8, -25.8], scale: 1.28, lean: Math.PI * 0.78, seed: 62 },
  ];

  for (const p of pinePlacements) {
    const pine = buildCliffPine(barkMat, needleMat, p.scale, p.lean, p.seed);
    pine.position.set(p.pos[0], p.pos[1], p.pos[2]);
    group.add(pine);
  }

  // 3. Glowing Immortal Peach-Blossom Trees (仙桃古树) adding luminous rose-ivory contrast
  const peachPlacements: { pos: [number, number, number]; scale: number; seed: number }[] = [
    // Near Yaochi Spirit Pool & Main Terrace flanks
    { pos: [-11.5, 21.9, 10.6], scale: 1.08, seed: 81 },
    { pos: [8.8, 21.9, 13.6], scale: 1.02, seed: 82 },
    { pos: [-12.2, 25.9, 3.2], scale: 0.94, seed: 83 },
    { pos: [12.4, 25.9, 3.0], scale: 0.96, seed: 84 },
    // Foreground Gate Peak
    { pos: [7.8, 14.4, 48.8], scale: 1.05, seed: 85 },
    // East Pagoda Peak
    { pos: [31.5, 20.4, 1.2], scale: 1.08, seed: 86 },
    { pos: [42.6, 20.4, 10.8], scale: 0.98, seed: 87 },
    // West Viewing Cliff beside Kiosk
    { pos: [-35.6, 19.4, 14.2], scale: 1.04, seed: 88 },
    // SW Sentinel Spire
    { pos: [-31.2, 11.9, 39.2], scale: 1.0, seed: 89 },
    // Guardian Crags
    { pos: [-37.2, 29.3, -36.8], scale: 1.15, seed: 90 },
    { pos: [45.0, 27.8, -33.2], scale: 1.12, seed: 91 },
  ];

  for (const t of peachPlacements) {
    const tree = buildPeachBlossomTree(barkMat, blossomMat, t.scale, t.seed);
    tree.position.set(t.pos[0], t.pos[1], t.pos[2]);
    group.add(tree);
  }

  // 4. Layered Song-Dynasty Ink-Wash Distant Horizon Mountain Rings (360° infinite background)
  group.add(buildDistantHorizonMountains(farMountainMat));

  const system: UpdatableSystem = {
    update(time, _dt, resonanceLevel) {
      crystalMat.uniforms.uTime.value = time;
      crystalMat.uniforms.uResonance.value = resonanceLevel;
    },
    applyAtmosphere(preset: AtmospherePreset) {
      crystalMat.uniforms.uColor.value.set(preset.crystalColor);
      crystalMat.uniforms.uIntensity.value = preset.crystalIntensity;
      farMountainMat.uniforms.uNearColor.value.set(preset.farMountainNear);
      farMountainMat.uniforms.uFarColor.value.set(preset.farMountainFar);
      farMountainMat.uniforms.uFogColor.value.set(preset.fogColor);
      farMountainMat.uniforms.uSunColor.value.set(preset.skySunColor);
      farMountainMat.uniforms.uSunDir.value.set(...preset.sunDirection).normalize();
      blossomMat.emissiveIntensity = preset.index === 2 ? 0.32 : preset.index === 1 ? 0.22 : 0.14;
    },
  };

  return { group, system, peakCount: PEAK_SPECS.length };
}
