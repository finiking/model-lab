import * as THREE from 'three';
import {
  createBluestoneTextures,
  createEaveBeamTexture,
  createLatticeWindowTextures,
  createRoofTileTextures,
  createSteleTexture,
  createVermilionWoodTextures,
  createZuiwengPlaqueTextures,
} from './textures';
import { brookCenterX, brookWaterY, getTerrainHeight, SITES } from './terrain';
import { MoodConfig } from './types';

export interface PavilionComplex {
  group: THREE.Group;
  lanternLights: THREE.PointLight[];
  lanternMaterials: THREE.MeshStandardMaterial[];
  windowMaterial: THREE.MeshStandardMaterial;
  plaqueMaterial: THREE.MeshStandardMaterial;
  swayingLanterns: Array<{ pivot: THREE.Group; phase: number; amp: number }>;
  updateMood: (mood: MoodConfig) => void;
  update: (time: number, descentBoost: number) => void;
}

/**
 * Generates an authentic Song-Ming concave curved Chinese polygonal roof (举折曲面 + 起翘飞檐)
 * with upturned flying corners and tiled UVs!
 */
function createPolygonalCurvedRoofGeometry(
  sides: number,
  topRadius: number,
  bottomRadius: number,
  height: number,
  cornerLift: number,
  radialSegs = 12,
  circumSegsPerSide = 8
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const totalCircum = sides * circumSegsPerSide;
  const angleOffset = sides === 4 ? Math.PI / 4 : Math.PI / sides;

  for (let ir = 0; ir <= radialSegs; ir++) {
    const t = ir / radialSegs; // 0 = apex/top, 1 = flying eave outer edge
    // Classic Song concave curve (举折)
    const sag = Math.pow(t, 1.48);
    const baseY = height * (1.0 - sag);
    const radius = topRadius + (bottomRadius - topRadius) * Math.pow(t, 0.94);

    for (let ic = 0; ic <= totalCircum; ic++) {
      const sideIdx = Math.floor(ic / circumSegsPerSide) % sides;
      const sideFrac = (ic % circumSegsPerSide) / circumSegsPerSide;
      const a0 = angleOffset + (sideIdx / sides) * Math.PI * 2;
      const a1 = angleOffset + ((sideIdx + 1) / sides) * Math.PI * 2;

      const x0 = Math.cos(a0) * radius;
      const z0 = Math.sin(a0) * radius;
      const x1 = Math.cos(a1) * radius;
      const z1 = Math.sin(a1) * radius;

      const px = x0 + (x1 - x0) * sideFrac;
      const pz = z0 + (z1 - z0) * sideFrac;

      // Corner proximity: 1 at polygon corners, 0 at mid-edge -> creates dramatic winged upturned corners (翼然飞檐)
      const edgeCenterDist = Math.abs(sideFrac * 2 - 1); // 0 at mid-edge, 1 at corners
      const flareOut = 1.0 + Math.pow(t, 2.2) * Math.pow(edgeCenterDist, 2.2) * 0.16;
      const lift = Math.pow(t, 2.45) * Math.pow(edgeCenterDist, 1.85) * cornerLift;

      positions.push(px * flareOut, baseY + lift, pz * flareOut);
      uvs.push(ic / circumSegsPerSide, t * 2.2);
    }
  }

  for (let ir = 0; ir < radialSegs; ir++) {
    for (let ic = 0; ic < totalCircum; ic++) {
      const a = ir * (totalCircum + 1) + ic;
      const b = a + 1;
      const c = a + (totalCircum + 1);
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates sculpted upturned diagonal corner ridges (垂脊/戗脊) with winged finials along a polygonal roof
 */
function addCurvedRoofRidges(
  parent: THREE.Group,
  sides: number,
  topRadius: number,
  bottomRadius: number,
  height: number,
  cornerLift: number,
  ridgeMat: THREE.Material,
  goldMat: THREE.Material,
  yOffset = 0
): void {
  const angleOffset = sides === 4 ? Math.PI / 4 : Math.PI / sides;
  for (let s = 0; s < sides; s++) {
    const a = angleOffset + (s / sides) * Math.PI * 2;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const sag = Math.pow(t, 1.48);
      const baseY = height * (1.0 - sag);
      const r = (topRadius + (bottomRadius - topRadius) * Math.pow(t, 0.94)) * (1.0 + Math.pow(t, 2.2) * 0.16);
      const lift = Math.pow(t, 2.45) * cornerLift;
      pts.push(new THREE.Vector3(Math.cos(a) * r, baseY + lift + 0.05 + yOffset, Math.sin(a) * r));
    }
    // Upturned flying horn tip extending slightly past the corner
    const last = pts[pts.length - 1];
    const dirX = Math.cos(a);
    const dirZ = Math.sin(a);
    pts.push(new THREE.Vector3(last.x + dirX * 0.24, last.y + 0.22, last.z + dirZ * 0.24));

    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 16, 0.058, 6, false);
    const ridgeMesh = new THREE.Mesh(tubeGeo, ridgeMat);
    ridgeMesh.castShadow = true;
    parent.add(ridgeMesh);

    // Ornamental upturned corner finial / ridge beast (翘角吻兽)
    const tip = pts[pts.length - 1];
    const ornament = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 6), goldMat);
    ornament.position.set(tip.x, tip.y + 0.06, tip.z);
    ornament.rotation.z = -dirX * 0.35;
    ornament.rotation.x = dirZ * 0.35;
    parent.add(ornament);
  }
}

/**
 * Generates a curved rectangular hip-and-gable roof (歇山顶 / 曲廊瓦顶)
 */
function createGableHipRoofGeometry(
  width: number,
  depth: number,
  height: number,
  cornerLift: number,
  segsX = 14,
  segsZ = 10
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ridgeHalfW = width * 0.32;

  for (let iz = 0; iz <= segsZ; iz++) {
    const vz = iz / segsZ;
    const zNorm = vz * 2 - 1; // -1..1
    const absZ = Math.abs(zNorm);
    for (let ix = 0; ix <= segsX; ix++) {
      const vx = ix / segsX;
      const xNorm = vx * 2 - 1;
      const absX = Math.abs(xNorm);

      // Distance from central ridge bar
      const dRidgeX = Math.max(0, (Math.abs(xNorm) * (width * 0.5) - ridgeHalfW) / (width * 0.5 - ridgeHalfW));
      const slopeT = Math.max(absZ, dRidgeX);
      const sag = Math.pow(slopeT, 1.45);
      const cornerFactor = Math.pow(absX * absZ, 1.8);
      const flare = 1.0 + cornerFactor * 0.08;

      const px = xNorm * (width * 0.5) * flare;
      const pz = zNorm * (depth * 0.5) * flare;
      const py = height * (1.0 - sag) + cornerFactor * cornerLift;

      positions.push(px, py, pz);
      uvs.push(vx * 3.0, vz * 2.0);
    }
  }

  for (let iz = 0; iz < segsZ; iz++) {
    for (let ix = 0; ix < segsX; ix++) {
      const a = iz * (segsX + 1) + ix;
      const b = a + 1;
      const c = a + (segsX + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a hanging traditional Song-Ming hexagonal warm glowing silk palace lantern (檐下宫灯)
 */
function createPalaceLantern(
  lanternMat: THREE.MeshStandardMaterial,
  darkWoodMat: THREE.Material,
  goldMat: THREE.Material,
  tasselMat: THREE.Material,
  cordLen = 0.55,
  scale = 1.0
): THREE.Group {
  const pivot = new THREE.Group();

  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, cordLen, 5), darkWoodMat);
  cord.position.y = -cordLen * 0.5;
  pivot.add(cord);

  const body = new THREE.Group();
  body.position.y = -cordLen;
  body.scale.setScalar(scale);

  // Carved top cap
  const capTop = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.14, 6), darkWoodMat);
  capTop.position.y = 0.24;
  body.add(capTop);

  // Glowing warm silk core
  const globe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.36, 6), lanternMat);
  globe.position.y = 0;
  body.add(globe);

  // 6 fine dark timber corner ribs around the glowing silk
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.38, 0.022), darkWoodMat);
    rib.position.set(Math.cos(a) * 0.175, 0, Math.sin(a) * 0.175);
    rib.rotation.y = -a;
    body.add(rib);
  }

  // Bottom gold ring & red silk tassel
  const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.11, 0.07, 6), goldMat);
  capBot.position.y = -0.21;
  body.add(capBot);

  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.28, 6), tasselMat);
  tassel.position.y = -0.37;
  tassel.rotation.x = Math.PI;
  body.add(tassel);

  pivot.add(body);
  return pivot;
}

/**
 * Builds a mossy stone garden lantern (石灯笼) lining footpaths & bridgeheads
 */
function createStoneGardenLantern(
  stoneMat: THREE.Material,
  lanternMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.22, 6), stoneMat);
  base.position.y = 0.11;
  g.add(base);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.72, 6), stoneMat);
  post.position.y = 0.56;
  g.add(post);

  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.12, 6), stoneMat);
  tray.position.y = 0.96;
  g.add(tray);

  // Warm glowing fire-box core
  const fire = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.26, 6), lanternMat);
  fire.position.y = 1.15;
  g.add(fire);

  // Stone lattice struts around lightbox
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.04), stoneMat);
    strut.position.set(Math.cos(a) * 0.19, 1.15, Math.sin(a) * 0.19);
    g.add(strut);
  }

  // Curved mini stone cap roof
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.24, 6), stoneMat);
  cap.position.y = 1.4;
  g.add(cap);

  const bud = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), stoneMat);
  bud.position.y = 1.54;
  g.add(bud);

  g.traverse((c) => {
    if (c instanceof THREE.Mesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  return g;
}

export function createPavilionComplex(): PavilionComplex {
  const group = new THREE.Group();
  group.name = 'ZuiwengPavilionComplex';

  const roofTex = createRoofTileTextures();
  const stoneTex = createBluestoneTextures();
  const woodTex = createVermilionWoodTextures();
  const plaqueTex = createZuiwengPlaqueTextures();
  const steleTex = createSteleTexture();
  const windowTex = createLatticeWindowTextures();
  const beamTex = createEaveBeamTexture();

  // Shared calibrated PBR materials
  const roofMat = new THREE.MeshStandardMaterial({
    map: roofTex.map,
    normalMap: roofTex.normalMap,
    roughnessMap: roofTex.roughnessMap,
    roughness: 0.72,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });

  const ridgeMat = new THREE.MeshStandardMaterial({
    color: '#2d3941',
    roughness: 0.62,
    metalness: 0.2,
  });

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    normalMap: stoneTex.normalMap,
    roughnessMap: stoneTex.roughnessMap,
    roughness: 0.88,
    metalness: 0.04,
  });

  const whiteMarbleMat = new THREE.MeshStandardMaterial({
    color: '#d8d3c8',
    normalMap: stoneTex.normalMap,
    roughness: 0.72,
    metalness: 0.05,
  });

  const vermilionMat = new THREE.MeshStandardMaterial({
    map: woodTex.map,
    normalMap: woodTex.normalMap,
    roughnessMap: woodTex.roughnessMap,
    roughness: 0.42,
    metalness: 0.08,
  });

  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: '#2b1b16',
    roughness: 0.66,
    metalness: 0.08,
  });

  const eaveBeamMat = new THREE.MeshStandardMaterial({
    map: beamTex,
    roughness: 0.56,
    metalness: 0.16,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#e6b850',
    roughness: 0.28,
    metalness: 0.85,
  });

  const celadonMat = new THREE.MeshStandardMaterial({
    color: '#6ec4b4',
    roughness: 0.2,
    metalness: 0.15,
  });

  const tasselMat = new THREE.MeshStandardMaterial({
    color: '#c43222',
    roughness: 0.75,
  });

  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#ffe4ad',
    emissive: new THREE.Color('#ff9d3b'),
    emissiveIntensity: 1.65,
    roughness: 0.45,
  });

  const windowMaterial = new THREE.MeshStandardMaterial({
    map: windowTex.map,
    emissive: new THREE.Color('#ff9a38'),
    emissiveMap: windowTex.emissiveMap,
    emissiveIntensity: 1.0,
    roughness: 0.52,
  });

  const plaqueMaterial = new THREE.MeshStandardMaterial({
    map: plaqueTex.map,
    emissive: new THREE.Color('#ffcf6b'),
    emissiveMap: plaqueTex.emissiveMap,
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.35,
  });

  const lanternLights: THREE.PointLight[] = [];
  const lanternMaterials: THREE.MeshStandardMaterial[] = [lanternMat];
  const swayingLanterns: Array<{ pivot: THREE.Group; phase: number; amp: number }> = [];

  // ============================================================================
  // 1. ZUIWENG PAVILION (醉翁亭) — Hero Focal Classical Architecture
  // ============================================================================
  const pav = new THREE.Group();
  pav.name = 'ZuiwengPavilion';
  pav.position.set(SITES.pavilion.x, SITES.pavilion.terraceY, SITES.pavilion.z);
  pav.rotation.y = SITES.pavilion.rotY;

  // Deep solid stepped bluestone foundation terrace (extends -5.5m down so zero floating anywhere!)
  const foundDeep = new THREE.Mesh(new THREE.BoxGeometry(7.6, 5.4, 7.6), stoneMat);
  foundDeep.position.y = -2.75;
  foundDeep.receiveShadow = true;
  foundDeep.castShadow = true;
  pav.add(foundDeep);

  const terraceLower = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.36, 7.2), stoneMat);
  terraceLower.position.y = 0.02;
  terraceLower.receiveShadow = true;
  pav.add(terraceLower);

  const terraceUpper = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.28, 6.1), whiteMarbleMat);
  terraceUpper.position.y = 0.28;
  terraceUpper.receiveShadow = true;
  pav.add(terraceUpper);

  // Carved white-stone balustrades (汉白玉栏杆) on 3 sides, open on front (+Z) stairs
  const railSides: Array<{ pos: [number, number, number]; len: number; rotY: number }> = [
    { pos: [0, 0.68, -3.35], len: 6.7, rotY: 0 },
    { pos: [-3.35, 0.68, 0], len: 6.7, rotY: Math.PI / 2 },
    { pos: [3.35, 0.68, 0], len: 6.7, rotY: Math.PI / 2 },
    // Front balustrade flanks leaving central entry stairs open
    { pos: [-2.25, 0.68, 3.35], len: 2.2, rotY: 0 },
    { pos: [2.25, 0.68, 3.35], len: 2.2, rotY: 0 },
  ];
  for (const rs of railSides) {
    const rGroup = new THREE.Group();
    rGroup.position.set(rs.pos[0], rs.pos[1], rs.pos[2]);
    rGroup.rotation.y = rs.rotY;

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(rs.len, 0.09, 0.14), whiteMarbleMat);
    topBar.position.y = 0.32;
    rGroup.add(topBar);

    const panel = new THREE.Mesh(new THREE.BoxGeometry(rs.len - 0.12, 0.44, 0.07), whiteMarbleMat);
    panel.position.y = 0.02;
    rGroup.add(panel);

    const postCount = Math.max(2, Math.round(rs.len / 1.55) + 1);
    for (let i = 0; i < postCount; i++) {
      const px = -rs.len * 0.5 + (i / (postCount - 1)) * rs.len;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.16), whiteMarbleMat);
      post.position.set(px, 0.12, 0);
      rGroup.add(post);
      const lotus = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), whiteMarbleMat);
      lotus.position.set(px, 0.54, 0);
      rGroup.add(lotus);
    }
    pav.add(rGroup);
  }

  // Front bluestone entrance steps descending from pavilion terrace toward the brook footpath
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.24, 0.44), stoneMat);
    step.position.set(0, 0.15 - s * 0.22, 3.62 + s * 0.4);
    step.receiveShadow = true;
    step.castShadow = true;
    pav.add(step);
  }

  // 8 Perimeter Vermilion Lacquered Columns (朱漆楹柱) + 4 Tall Inner Columns supporting double eaves!
  const colH = 3.15;
  const colY = 0.42 + colH * 0.5;
  const outerCols: [number, number][] = [
    [-2.45, -2.45],
    [2.45, -2.45],
    [-2.45, 2.45],
    [2.45, 2.45],
    [-1.15, -2.45],
    [1.15, -2.45],
    [-2.45, -1.15],
    [-2.45, 1.15],
    [2.45, -1.15],
    [2.45, 1.15],
  ];
  // Wait: classic Song square pavilion uses 4 stout corner columns + 4 paired secondary porch columns (or 12-column open pavilion)
  // Let's place 4 stout corner columns + 4 mid-side columns (leaving wide open front & side views to the wine table inside!)
  const cleanOuterCols: [number, number][] = [
    [-2.45, -2.45],
    [2.45, -2.45],
    [-2.45, 2.45],
    [2.45, 2.45],
    [-2.45, 0],
    [2.45, 0],
    [0, -2.45],
  ];
  for (const [cx, cz] of cleanOuterCols) {
    // Carved stone drum plinth (柱础)
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.22, 10), whiteMarbleMat);
    plinth.position.set(cx, 0.5, cz);
    pav.add(plinth);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.16, colH, 12), vermilionMat);
    col.position.set(cx, colY, cz);
    col.castShadow = true;
    col.receiveShadow = true;
    pav.add(col);
  }

  // 4 Inner Core Columns rising through lower roof to support the upper flying eave!
  const innerColH = 4.65;
  const innerCoords: [number, number][] = [
    [-1.42, -1.42],
    [1.42, -1.42],
    [-1.42, 1.42],
    [1.42, 1.42],
  ];
  for (const [cx, cz] of innerCoords) {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.2, 10), whiteMarbleMat);
    plinth.position.set(cx, 0.5, cz);
    pav.add(plinth);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.15, innerColH, 12), vermilionMat);
    col.position.set(cx, 0.42 + innerColH * 0.5, cz);
    col.castShadow = true;
    pav.add(col);
  }

  // Carved wooden bench backrests (美人靠) along the two side bays & rear bay
  const benchSpecs: Array<{ pos: [number, number, number]; len: number; rotY: number }> = [
    { pos: [-2.45, 0.84, 0], len: 4.5, rotY: Math.PI / 2 },
    { pos: [2.45, 0.84, 0], len: 4.5, rotY: Math.PI / 2 },
    { pos: [0, 0.84, -2.45], len: 4.5, rotY: 0 },
  ];
  for (const b of benchSpecs) {
    const bg = new THREE.Group();
    bg.position.set(b.pos[0], b.pos[1], b.pos[2]);
    bg.rotation.y = b.rotY;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(b.len, 0.08, 0.42), vermilionMat);
    bg.add(seat);
    const backRail = new THREE.Mesh(new THREE.BoxGeometry(b.len, 0.08, 0.08), vermilionMat);
    backRail.position.set(0, 0.36, -0.18);
    bg.add(backRail);
    pav.add(bg);
  }

  // Song Painted Perimeter Eaves Beams (彩画额枋) & Layered DouGong Bracket Clusters (斗拱)
  const beamY = 3.45;
  const beamSpecs: Array<{ pos: [number, number, number]; rotY: number }> = [
    { pos: [0, beamY, 2.45], rotY: 0 },
    { pos: [0, beamY, -2.45], rotY: 0 },
    { pos: [-2.45, beamY, 0], rotY: Math.PI / 2 },
    { pos: [2.45, beamY, 0], rotY: Math.PI / 2 },
  ];
  for (const bs of beamSpecs) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.34, 0.22), eaveBeamMat);
    beam.position.set(bs.pos[0], bs.pos[1], bs.pos[2]);
    beam.rotation.y = bs.rotY;
    pav.add(beam);

    // Layered carved DouGong bracket clusters perched atop the beam
    for (let k = -2; k <= 2; k++) {
      const dg = new THREE.Group();
      dg.position.set(
        bs.pos[0] + (bs.rotY === 0 ? k * 1.15 : 0),
        beamY + 0.25,
        bs.pos[2] + (bs.rotY !== 0 ? k * 1.15 : 0)
      );
      dg.rotation.y = bs.rotY;
      const tier1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.32), darkWoodMat);
      const tier2 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.5), vermilionMat);
      tier2.position.y = 0.11;
      const tier3 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.09, 0.66), goldMat);
      tier3.position.y = 0.2;
      dg.add(tier1, tier2, tier3);
      pav.add(dg);
    }
  }

  // LOWER CURVED FLYING-EAVE ROOF (重檐下层飞檐)
  const lowerRoofY = 3.68;
  const lowerRoofH = 1.62;
  const lowerRoofR = 4.65; // corner radius ~4.65, side half-width ~3.3m
  const lowerRoofGeo = createPolygonalCurvedRoofGeometry(4, 1.95, lowerRoofR, lowerRoofH, 0.92, 12, 10);
  const lowerRoof = new THREE.Mesh(lowerRoofGeo, roofMat);
  lowerRoof.position.y = lowerRoofY;
  lowerRoof.castShadow = true;
  lowerRoof.receiveShadow = true;
  pav.add(lowerRoof);
  addCurvedRoofRidges(pav, 4, 1.95, lowerRoofR, lowerRoofH, 0.92, ridgeMat, goldMat, lowerRoofY);

  // Dark carved soffit underside under lower eave
  const lowerSoffit = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.08, 5.6), darkWoodMat);
  lowerSoffit.position.y = lowerRoofY + 0.15;
  pav.add(lowerSoffit);

  // UPPER CLERESTORY NECK, PAINTED BEAMS & DOUGONG (平坐与上檐斗拱)
  const upperNeckY = 5.18;
  const upperNeck = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.62, 3.05), eaveBeamMat);
  upperNeck.position.y = upperNeckY;
  pav.add(upperNeck);

  // Upper DouGong accent cornice
  const upperCornice = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.16, 3.38), vermilionMat);
  upperCornice.position.y = upperNeckY + 0.34;
  pav.add(upperCornice);

  // UPPER CURVED FLYING-EAVE ROOF (重檐上层攒尖顶)
  const upperRoofY = 5.45;
  const upperRoofH = 2.05;
  const upperRoofR = 3.45;
  const upperRoofGeo = createPolygonalCurvedRoofGeometry(4, 0.08, upperRoofR, upperRoofH, 0.85, 14, 10);
  const upperRoof = new THREE.Mesh(upperRoofGeo, roofMat);
  upperRoof.position.y = upperRoofY;
  upperRoof.castShadow = true;
  upperRoof.receiveShadow = true;
  pav.add(upperRoof);
  addCurvedRoofRidges(pav, 4, 0.08, upperRoofR, upperRoofH, 0.85, ridgeMat, goldMat, upperRoofY);

  // Sculpted Bronze-Gold Lotus Spire Finial (宝顶) atop Zuiweng Pavilion
  const finialBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.18, 8), ridgeMat);
  finialBase.position.y = upperRoofY + upperRoofH + 0.05;
  pav.add(finialBase);
  const finialLotus = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), goldMat);
  finialLotus.scale.set(1, 1.35, 1);
  finialLotus.position.y = upperRoofY + upperRoofH + 0.34;
  pav.add(finialLotus);
  const finialSpire = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.56, 8), goldMat);
  finialSpire.position.y = upperRoofY + upperRoofH + 0.72;
  pav.add(finialSpire);

  // GILDED HORIZONTAL CALLIGRAPHY PLAQUE ("醉 翁 亭") — Prominent & Crystal-Clear!
  const plaqueGroup = new THREE.Group();
  // Positioned right under front (+Z) lower eave, slightly tilted downward (-0.12 rad) for natural viewing
  plaqueGroup.position.set(0, 3.52, 2.74);
  plaqueGroup.rotation.x = 0.14;
  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.96, 0.12), darkWoodMat);
  plaqueGroup.add(plaqueFrame);
  const plaqueFace = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 0.86), plaqueMaterial);
  plaqueFace.position.z = 0.064;
  plaqueGroup.add(plaqueFace);
  // Twin gilded hanging brackets holding the plaque
  for (const sx of [-0.72, 0.72]) {
    const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 6), goldMat);
    hanger.position.set(sx, 0.58, -0.02);
    plaqueGroup.add(hanger);
  }
  pav.add(plaqueGroup);

  // INTIMATE STONE WINE TABLE & CELADON VESSELS INSIDE ZUIWENG PAVILION (醉翁石桌与青瓷酒壶)
  const tablePedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.72, 8), stoneMat);
  tablePedestal.position.y = 0.78;
  pav.add(tablePedestal);
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.72, 0.12, 16), whiteMarbleMat);
  tableTop.position.y = 1.18;
  tableTop.receiveShadow = true;
  pav.add(tableTop);

  // 4 Stone Stools around the wine table
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.48, 10), stoneMat);
    stool.position.set(Math.cos(a) * 1.16, 0.66, Math.sin(a) * 1.16);
    pav.add(stool);
  }

  // Sculpted Celadon Wine Ewer (青瓷执壶), Wine Cups & Open Scroll on the Stone Table
  const ewerBody = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), celadonMat);
  ewerBody.scale.set(1, 1.35, 1);
  ewerBody.position.set(-0.12, 1.38, 0.08);
  pav.add(ewerBody);
  const ewerNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.06, 0.16, 8), celadonMat);
  ewerNeck.position.set(-0.12, 1.54, 0.08);
  pav.add(ewerNeck);

  for (const [cx, cz] of [[0.18, 0.16], [0.24, -0.14]] as [number, number][]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.03, 0.065, 8), celadonMat);
    cup.position.set(cx, 1.275, cz);
    pav.add(cup);
  }
  const scrollPaper = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.014, 0.22),
    new THREE.MeshStandardMaterial({ color: '#f3ead8', roughness: 0.82 })
  );
  scrollPaper.position.set(-0.08, 1.25, -0.22);
  scrollPaper.rotation.y = 0.25;
  pav.add(scrollPaper);

  // 4 SWAYING HANGING PALACE LANTERNS (檐下宫灯) beneath the 4 corners of Zuiweng Pavilion
  const pavLanternCoords: [number, number][] = [
    [-3.15, 3.15],
    [3.15, 3.15],
    [-3.15, -3.15],
    [3.15, -3.15],
  ];
  pavLanternCoords.forEach(([lx, lz], idx) => {
    const lan = createPalaceLantern(lanternMat, darkWoodMat, goldMat, tasselMat, 0.45, 1.08);
    lan.position.set(lx, lowerRoofY + 0.56, lz);
    pav.add(lan);
    swayingLanterns.push({ pivot: lan, phase: idx * 1.4, amp: 0.045 });
  });

  // Warm Interior Pavilion PointLight (illuminating wine table, vermilion pillars, plaque & water reflections)
  const pavLight = new THREE.PointLight('#ff9f43', 8.0, 22, 1.6);
  pavLight.position.set(0.3, 3.25, 1.2);
  pav.add(pavLight);
  lanternLights.push(pavLight);

  group.add(pav);

  // ============================================================================
  // 2. ARCHED BLUESTONE BRIDGE (酿泉石桥) spanning Niangquan Brook at z = 10.8
  // ============================================================================
  const bridge = new THREE.Group();
  bridge.name = 'NiangquanArchedBridge';
  bridge.position.set(SITES.bridge.x, SITES.bridge.waterY, SITES.bridge.z);
  bridge.rotation.y = SITES.bridge.rotY;

  const span = 7.6;
  const bridgeW = 2.75;
  const archRise = 1.65;
  const archBaseY = 0.85;
  const segs = 16;

  // Parabolic stone arch stones & curved stepped bridge deck
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const tm = (t0 + t1) * 0.5;
    const u = tm * 2 - 1; // -1..1
    const x = u * (span * 0.5);
    const y = archBaseY + archRise * (1 - u * u);
    const dydx = (-2 * archRise * u) / (span * 0.5);
    const slopeAngle = Math.atan(dydx);
    const segLen = (span / segs) / Math.cos(slopeAngle) + 0.08;

    // Arch structural slab / voussoir block
    const block = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.42, bridgeW), stoneMat);
    block.position.set(x, y, 0);
    block.rotation.z = slopeAngle;
    block.castShadow = true;
    block.receiveShadow = true;
    bridge.add(block);

    // Curved stone parapet rails along both sides
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.02, 0.62, 0.2), whiteMarbleMat);
      wall.position.set(x, y + 0.48, side * (bridgeW * 0.5 - 0.12));
      wall.rotation.z = slopeAngle;
      wall.castShadow = true;
      bridge.add(wall);
    }
  }

  // Solid bridge abutments descending deep below riverbed so zero gaps!
  for (const side of [-1, 1]) {
    const abut = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.2, bridgeW + 0.4), stoneMat);
    abut.position.set(side * (span * 0.5 + 0.45), -0.45, 0);
    abut.receiveShadow = true;
    abut.castShadow = true;
    bridge.add(abut);

    // Carved lotus parapet posts at bridge ends & crown
    for (const zSide of [-1, 1]) {
      const endPost = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.05, 0.28), whiteMarbleMat);
      endPost.position.set(side * (span * 0.5 - 0.1), archBaseY + 0.56, zSide * (bridgeW * 0.5 - 0.12));
      bridge.add(endPost);
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), whiteMarbleMat);
      bud.position.set(side * (span * 0.5 - 0.1), archBaseY + 1.16, zSide * (bridgeW * 0.5 - 0.12));
      bridge.add(bud);
    }
  }
  // Crown central lotus posts
  for (const zSide of [-1, 1]) {
    const cPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.96, 0.24), whiteMarbleMat);
    cPost.position.set(0, archBaseY + archRise + 0.52, zSide * (bridgeW * 0.5 - 0.12));
    bridge.add(cPost);
    const cBud = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), whiteMarbleMat);
    cBud.position.set(0, archBaseY + archRise + 1.08, zSide * (bridgeW * 0.5 - 0.12));
    bridge.add(cBud);
  }

  // Warm bridge approach stone garden lanterns + gentle bridge glow light
  const bridgeLight = new THREE.PointLight('#ff9d42', 6.5, 16, 1.7);
  bridgeLight.position.set(0, archBaseY + archRise + 1.4, 0);
  bridge.add(bridgeLight);
  lanternLights.push(bridgeLight);

  group.add(bridge);

  // ============================================================================
  // 3. TWO-WORTHY HALL (二贤堂) on Upper West Maple Terrace + STEPPED CORRIDOR (曲廊)
  // ============================================================================
  const hall = new THREE.Group();
  hall.name = 'TwoWorthyHall';
  hall.position.set(SITES.hall.x, SITES.hall.terraceY, SITES.hall.z);
  hall.rotation.y = SITES.hall.rotY;

  const hallBase = new THREE.Mesh(new THREE.BoxGeometry(9.2, 5.2, 6.2), stoneMat);
  hallBase.position.y = -2.45;
  hallBase.receiveShadow = true;
  hall.add(hallBase);

  const hallWall = new THREE.Mesh(new THREE.BoxGeometry(7.8, 3.1, 4.6), darkWoodMat);
  hallWall.position.y = 1.7;
  hallWall.castShadow = true;
  hallWall.receiveShadow = true;
  hall.add(hallWall);

  // Glowing warm carved rice-paper lattice windows along front & sides of Two-Worthy Hall
  for (let i = -2; i <= 2; i++) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.75), windowMaterial);
    win.position.set(i * 1.45, 1.82, 2.32);
    hall.add(win);
  }
  for (const side of [-1, 1]) {
    const sWin = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.65), windowMaterial);
    sWin.position.set(side * 3.92, 1.82, 0);
    sWin.rotation.y = side * (Math.PI / 2);
    hall.add(sWin);
  }

  // Front vermilion veranda columns
  for (let i = -2; i <= 2; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 3.15, 10), vermilionMat);
    c.position.set(i * 1.9, 1.72, 2.68);
    c.castShadow = true;
    hall.add(c);
  }
  const hallBeam = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.3, 0.24), eaveBeamMat);
  hallBeam.position.set(0, 3.22, 2.68);
  hall.add(hallBeam);

  // Curved Gable-and-Hip Tile Roof (歇山顶)
  const hallRoofGeo = createGableHipRoofGeometry(10.6, 7.6, 2.35, 0.65, 16, 12);
  const hallRoof = new THREE.Mesh(hallRoofGeo, roofMat);
  hallRoof.position.y = 3.28;
  hallRoof.castShadow = true;
  hallRoof.receiveShadow = true;
  hall.add(hallRoof);

  // Main roof ridge bar with upturned end finials (正脊吻兽)
  const mainRidge = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.24, 0.22), ridgeMat);
  mainRidge.position.set(0, 5.68, 0);
  hall.add(mainRidge);
  for (const sx of [-3.25, 3.25]) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 6), goldMat);
    fin.position.set(sx, 5.88, 0);
    hall.add(fin);
  }

  // Two hanging lanterns under Two-Worthy Hall veranda
  for (const sx of [-2.8, 2.8]) {
    const hl = createPalaceLantern(lanternMat, darkWoodMat, goldMat, tasselMat, 0.38, 0.95);
    hl.position.set(sx, 3.18, 2.86);
    hall.add(hl);
    swayingLanterns.push({ pivot: hl, phase: sx * 0.9, amp: 0.035 });
  }
  const hallLight = new THREE.PointLight('#ff9b3d', 7.0, 20, 1.7);
  hallLight.position.set(0, 2.5, 3.6);
  hall.add(hallLight);
  lanternLights.push(hallLight);

  group.add(hall);

  // Winding Stepped Covered Corridor (曲廊) linking Zuiweng Pavilion uphill to Two-Worthy Hall
  const corridorPts: [number, number, number][] = [
    [-9.1, 3.05, -4.7],
    [-10.8, 3.65, -6.9],
    [-12.4, 4.18, -9.0],
  ];
  corridorPts.forEach((pt, idx) => {
    const seg = new THREE.Group();
    seg.position.set(pt[0], pt[1], pt[2]);
    seg.rotation.y = 0.62;

    const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.6, 2.2), stoneMat);
    base.position.y = -1.8;
    seg.add(base);

    for (const sx of [-1.05, 1.05]) {
      for (const sz of [-0.88, 0.88]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 2.45, 8), vermilionMat);
        col.position.set(sx, 1.22, sz);
        col.castShadow = true;
        seg.add(col);
      }
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.42, 0.12), vermilionMat);
    rail.position.set(0, 0.55, 0.88);
    seg.add(rail);

    const cRoof = new THREE.Mesh(createGableHipRoofGeometry(3.2, 2.9, 0.95, 0.25, 8, 6), roofMat);
    cRoof.position.y = 2.42;
    cRoof.castShadow = true;
    seg.add(cRoof);

    if (idx === 1) {
      const cl = createPalaceLantern(lanternMat, darkWoodMat, goldMat, tasselMat, 0.3, 0.82);
      cl.position.set(0, 2.38, 0);
      seg.add(cl);
      swayingLanterns.push({ pivot: cl, phase: 2.5, amp: 0.04 });
    }
    group.add(seg);
  });

  // ============================================================================
  // 4. EAST KNOLL STELE PAVILION (意在亭 / 醉翁亭记碑亭) across the brook
  // ============================================================================
  const stelePav = new THREE.Group();
  stelePav.name = 'EastStelePavilion';
  stelePav.position.set(SITES.stele.x, SITES.stele.terraceY, SITES.stele.z);
  stelePav.rotation.y = SITES.stele.rotY;

  const steleFound = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 3.15, 4.8, 6), stoneMat);
  steleFound.position.y = -2.32;
  steleFound.receiveShadow = true;
  stelePav.add(steleFound);

  const steleFloor = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.65, 0.24, 6), whiteMarbleMat);
  steleFloor.position.y = 0.16;
  steleFloor.receiveShadow = true;
  stelePav.add(steleFloor);

  // 6 Hexagonal Vermilion Columns
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const cx = Math.cos(a) * 2.02;
    const cz = Math.sin(a) * 2.02;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 2.75, 10), vermilionMat);
    col.position.set(cx, 1.56, cz);
    col.castShadow = true;
    stelePav.add(col);
  }

  // Carved Stone Stele Tablet ("醉翁亭记") at center
  const stelePlinth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.44, 0.56), whiteMarbleMat);
  stelePlinth.position.y = 0.46;
  stelePav.add(stelePlinth);

  const steleMat = new THREE.MeshStandardMaterial({
    map: steleTex,
    roughness: 0.58,
    metalness: 0.12,
  });
  const steleTablet = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.85, 0.2), steleMat);
  steleTablet.position.y = 1.58;
  steleTablet.castShadow = true;
  stelePav.add(steleTablet);

  // Hexagonal Upturned Curved Roof
  const hexRoofY = 2.86;
  const hexRoof = new THREE.Mesh(
    createPolygonalCurvedRoofGeometry(6, 0.06, 3.35, 1.78, 0.65, 12, 8),
    roofMat
  );
  hexRoof.position.y = hexRoofY;
  hexRoof.castShadow = true;
  stelePav.add(hexRoof);
  addCurvedRoofRidges(stelePav, 6, 0.06, 3.35, 1.78, 0.65, ridgeMat, goldMat, hexRoofY);

  const hexSpire = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.55, 8), goldMat);
  hexSpire.position.y = hexRoofY + 1.98;
  stelePav.add(hexSpire);

  const steleLantern = createPalaceLantern(lanternMat, darkWoodMat, goldMat, tasselMat, 0.35, 0.9);
  steleLantern.position.set(0, hexRoofY + 0.15, 0.95);
  stelePav.add(steleLantern);
  swayingLanterns.push({ pivot: steleLantern, phase: 4.1, amp: 0.04 });

  const steleLight = new THREE.PointLight('#ff9e44', 5.5, 15, 1.7);
  steleLight.position.set(0, 2.4, 0.8);
  stelePav.add(steleLight);
  lanternLights.push(steleLight);

  group.add(stelePav);

  // ============================================================================
  // 5. WINDING MOSSY BLUESTONE FOOTPATHS & STONE GARDEN LANTERNS (青石步阶与石灯笼)
  // ============================================================================
  // Instanced solid embedded bluestone step slabs hugging the gentle mossy banks cleanly!
  const pathWaypoints: [number, number][] = [
    // East bank arrival footpath winding cleanly toward arched bridge
    [10.2, 16.2],
    [7.8, 13.2],
    [5.6, 11.0],
    // West bank gentle footpath curving from arched bridge to Zuiweng Pavilion front stairs
    [-2.7, 10.2],
    [-3.4, 7.8],
    [-3.9, 5.4],
    [-4.3, 3.2],
    [-4.5, 1.7],
  ];

  const slabTransforms: Array<{ x: number; y: number; z: number; yaw: number }> = [];
  for (let i = 0; i < pathWaypoints.length - 1; i++) {
    if (i === 2) continue;
    const [x0, z0] = pathWaypoints[i];
    const [x1, z1] = pathWaypoints[i + 1];
    const dist = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(2, Math.round(dist / 0.75));
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    for (let s = 0; s < steps; s++) {
      const f = s / steps;
      const sx = x0 + (x1 - x0) * f;
      const sz = z0 + (z1 - z0) * f;
      // Smoothly clamp top elevation between bridge landing (y≈1.5) and pavilion step base (y≈1.9)
      const rawY = getTerrainHeight(sx, sz);
      const sy = Math.min(rawY, 2.35) - 0.34;
      slabTransforms.push({ x: sx, y: sy, z: sz, yaw: yaw + Math.sin(i * 3.1 + s) * 0.05 });
    }
  }

  const slabGeo = new THREE.BoxGeometry(1.58, 0.72, 0.88);
  const slabInst = new THREE.InstancedMesh(slabGeo, stoneMat, slabTransforms.length);
  slabInst.receiveShadow = true;
  slabInst.castShadow = true;
  const sDummy = new THREE.Object3D();
  slabTransforms.forEach((st, idx) => {
    sDummy.position.set(st.x, st.y, st.z);
    sDummy.rotation.set(0, st.yaw, 0);
    sDummy.updateMatrix();
    slabInst.setMatrixAt(idx, sDummy.matrix);
  });
  slabInst.instanceMatrix.needsUpdate = true;
  group.add(slabInst);

  // Mossy Stone Garden Lanterns solidly grounded along the bridge approaches & pavilion path
  const gardenLanternSpots: [number, number][] = [
    [5.8, 9.5],
    [6.1, 12.2],
    [-2.7, 11.4],
    [-3.1, 6.8],
    [-3.6, 3.2],
    [8.2, -3.4],
  ];
  for (const [gx, gz] of gardenLanternSpots) {
    const gl = createStoneGardenLantern(stoneMat, lanternMat);
    const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.8, 6), stoneMat);
    footing.position.y = -0.35;
    gl.add(footing);
    const gy = Math.min(Math.max(getTerrainHeight(gx, gz) - 0.04, brookWaterY(gz) + 0.35), 2.55);
    gl.position.set(gx, gy, gz);
    group.add(gl);
  }

  // Subtle decorative stepping stones across shallow brook edge below pavilion
  for (let i = 0; i < 4; i++) {
    const sz = -6.2 + i * 0.95;
    const sx = brookCenterX(sz) - 1.65 + Math.sin(i * 1.4) * 0.35;
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.3, 7), stoneMat);
    stone.position.set(sx, brookWaterY(sz) - 0.04, sz);
    stone.receiveShadow = true;
    group.add(stone);
  }

  const updateMood = (mood: MoodConfig) => {
    lanternMat.emissiveIntensity = mood.lanternEmissiveBoost;
    windowMaterial.emissiveIntensity = mood.windowEmissiveBoost;
    plaqueMaterial.emissiveIntensity = 0.32 + mood.lanternEmissiveBoost * 0.22;
    lanternLights.forEach((light, idx) => {
      const mult = idx === 0 ? 1.0 : idx === 1 ? 0.72 : 0.68;
      light.intensity = mood.lanternLightIntensity * mult;
    });
  };

  const update = (time: number, descentBoost: number) => {
    const windAmp = 1.0 + descentBoost * 2.1;
    for (const item of swayingLanterns) {
      item.pivot.rotation.z = Math.sin(time * 1.65 + item.phase) * item.amp * windAmp;
      item.pivot.rotation.x = Math.cos(time * 1.3 + item.phase * 1.2) * item.amp * 0.7 * windAmp;
    }
    // Subtle warm lantern flame breathing shimmer
    const flicker = 0.96 + 0.04 * Math.sin(time * 5.2) * Math.cos(time * 3.1);
    lanternLights.forEach((light) => {
      light.decay = 1.65;
      light.userData.baseIntensity = light.userData.baseIntensity ?? light.intensity;
    });
    // Keep plaque gold warm and legible
    plaqueMaterial.emissiveIntensity = Math.max(0.35, plaqueMaterial.emissiveIntensity * flicker);
  };

  return {
    group,
    lanternLights,
    lanternMaterials,
    windowMaterial,
    plaqueMaterial,
    swayingLanterns,
    updateMood,
    update,
  };
}
