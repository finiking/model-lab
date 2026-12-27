import * as THREE from 'three';
import { createFacadeTextureSet, createNeonSignTexture, createRoofConcreteTexture, type NeonSignConfig } from '../textures';

export interface RooftopPad {
  x: number;
  z: number;
  w: number;
  d: number;
  y: number;
  group: 'left' | 'right' | 'front' | 'back';
}

export interface SwayingSignEntry {
  pivot: THREE.Group;
  phase: number;
  baseRotZ: number;
  baseRotX: number;
}

export interface TowersAndCutawayResult {
  leftWingGroup: THREE.Group;
  rightWingGroup: THREE.Group;
  frontFacadeGroup: THREE.Group;
  coreLightwellGroup: THREE.Group;
  rooftopPads: RooftopPad[];
  swayingSigns: SwayingSignEntry[];
  neonEmissiveMaterials: THREE.MeshStandardMaterial[];
  interiorLights: THREE.PointLight[];
}

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Merges multiple simple BoxGeometries into a single BufferGeometry for ultra-fast GPU InstancedMesh rendering.
 */
function mergeBoxGeometries(boxes: Array<{ size: [number, number, number]; pos: [number, number, number]; rotX?: number }>): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertexOffset = 0;

  for (const b of boxes) {
    const g = new THREE.BoxGeometry(b.size[0], b.size[1], b.size[2]);
    if (b.rotX) g.rotateX(b.rotX);
    g.translate(b.pos[0], b.pos[1], b.pos[2]);

    const posAttr = g.getAttribute('position');
    const normAttr = g.getAttribute('normal');
    const uvAttr = g.getAttribute('uv');
    const idxAttr = g.getIndex();

    for (let i = 0; i < posAttr.count; i++) {
      positions.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
      normals.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
      uvs.push(uvAttr.getX(i), uvAttr.getY(i));
    }
    if (idxAttr) {
      for (let i = 0; i < idxAttr.count; i++) {
        indices.push(idxAttr.getX(i) + vertexOffset);
      }
    }
    vertexOffset += posAttr.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  merged.setIndex(indices);
  return merged;
}

export function buildTowersAndCutaway(): TowersAndCutawayResult {
  const rng = createRng(198709);

  const leftWingGroup = new THREE.Group();
  leftWingGroup.name = 'LeftWingTowers';
  const rightWingGroup = new THREE.Group();
  rightWingGroup.name = 'RightWingTowers';
  const frontFacadeGroup = new THREE.Group();
  frontFacadeGroup.name = 'FrontNeonFacade';
  const coreLightwellGroup = new THREE.Group();
  coreLightwellGroup.name = 'CoreLightwell';

  const rooftopPads: RooftopPad[] = [];
  const swayingSigns: SwayingSignEntry[] = [];
  const neonEmissiveMaterials: THREE.MeshStandardMaterial[] = [];
  const interiorLights: THREE.PointLight[] = [];

  // Create 4 weathered HK concrete/tile facade materials
  const roofTex = createRoofConcreteTexture();
  const roofMat = new THREE.MeshStandardMaterial({
    map: roofTex,
    roughness: 0.90,
    metalness: 0.04,
  });

  const facadeMaterials: THREE.MeshStandardMaterial[] = ([0, 1, 2, 3] as const).map((v) => {
    const set = createFacadeTextureSet(v);
    return new THREE.MeshStandardMaterial({
      map: set.map,
      emissiveMap: set.emissiveMap,
      emissive: new THREE.Color('#ffdfb8'),
      emissiveIntensity: 0.72,
      roughnessMap: set.roughnessMap,
      roughness: 0.86,
      metalness: 0.06,
    });
  });

  // --- 1. Interlocking 10-14 Story Concrete Slab Towers (14 Distinct Fused Blocks) ---
  interface TowerDef {
    x: number;
    z: number;
    w: number;
    d: number;
    yBase: number;
    yTop: number;
    variant: 0 | 1 | 2 | 3;
    wing: 'left' | 'right' | 'front' | 'back';
  }

  const towerDefs: TowerDef[] = [
    // Front Gateway Towers (straddling Dragon Ferry Alley above the 2 ground shops)
    { x: -4.45, z: 6.4, w: 3.9, d: 4.4, yBase: 2.68, yTop: 11.4, variant: 0, wing: 'front' }, // above 龙城叉烧
    { x: 4.45, z: 6.4, w: 3.9, d: 4.4, yBase: 2.68, yTop: 10.8, variant: 1, wing: 'front' },  // above 牙医诊所
    { x: -7.9, z: 6.2, w: 3.1, d: 4.8, yBase: 0.0, yTop: 12.2, variant: 2, wing: 'front' },
    { x: 7.9, z: 6.2, w: 3.1, d: 4.8, yBase: 0.0, yTop: 11.6, variant: 3, wing: 'front' },

    // Left (West) Interlocking Slab Wing (framing the Central Lightwell)
    { x: -4.6, z: 1.6, w: 4.0, d: 5.2, yBase: 0.0, yTop: 12.8, variant: 1, wing: 'left' },
    { x: -8.1, z: 1.4, w: 3.2, d: 5.0, yBase: 0.0, yTop: 13.6, variant: 0, wing: 'left' },
    { x: -5.0, z: -2.7, w: 4.6, d: 3.6, yBase: 0.0, yTop: 13.4, variant: 3, wing: 'left' },
    { x: -8.3, z: -2.8, w: 2.8, d: 3.8, yBase: 0.0, yTop: 14.1, variant: 2, wing: 'left' },

    // Right (East) Interlocking Slab Wing (slightly stepped so Hero 3/4 peers straight into Lightwell!)
    { x: 4.6, z: 1.6, w: 4.0, d: 5.2, yBase: 0.0, yTop: 11.9, variant: 2, wing: 'right' },
    { x: 8.1, z: 1.4, w: 3.2, d: 5.0, yBase: 0.0, yTop: 12.8, variant: 0, wing: 'right' },
    { x: 5.0, z: -2.7, w: 4.6, d: 3.6, yBase: 0.0, yTop: 13.2, variant: 1, wing: 'right' },
    { x: 8.3, z: -2.8, w: 2.8, d: 3.8, yBase: 0.0, yTop: 13.9, variant: 3, wing: 'right' },

    // Back Canyon Monolithic Backdrop (13-14 story dense Hong Kong wall)
    { x: -6.8, z: -6.8, w: 5.8, d: 4.8, yBase: 0.0, yTop: 14.5, variant: 0, wing: 'back' },
    { x: -1.6, z: -6.9, w: 4.8, d: 4.6, yBase: 0.0, yTop: 13.8, variant: 3, wing: 'back' },
    { x: 3.2, z: -6.8, w: 5.0, d: 4.8, yBase: 0.0, yTop: 14.3, variant: 1, wing: 'back' },
    { x: 7.6, z: -6.8, w: 3.9, d: 4.8, yBase: 0.0, yTop: 13.6, variant: 2, wing: 'back' },
  ];

  const parapetMat = new THREE.MeshStandardMaterial({ color: '#474540', roughness: 0.88 });

  const getTargetGroup = (w: TowerDef['wing']) => {
    if (w === 'left') return leftWingGroup;
    if (w === 'right') return rightWingGroup;
    if (w === 'front') return frontFacadeGroup;
    return coreLightwellGroup;
  };

  for (const t of towerDefs) {
    const h = t.yTop - t.yBase;
    const baseMat = facadeMaterials[t.variant];
    // Clone material slightly per height repeat so window proportions stay realistic 1:150 scale
    const sideMat = baseMat.clone();
    sideMat.map = baseMat.map!.clone();
    sideMat.map.repeat.set(Math.max(1, Math.round(t.w / 3.4)), Math.max(1, h / 11.5));
    sideMat.map.needsUpdate = true;
    sideMat.emissiveMap = baseMat.emissiveMap!.clone();
    sideMat.emissiveMap.repeat.copy(sideMat.map.repeat);
    sideMat.emissiveMap.needsUpdate = true;

    const mats = [sideMat, sideMat, roofMat, parapetMat, sideMat, sideMat];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(t.w, h, t.d), mats);
    mesh.position.set(t.x, t.yBase + h * 0.5, t.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const grp = getTargetGroup(t.wing);
    grp.add(mesh);

    // Concrete rooftop parapet lip around each tower edge
    const pH = 0.34;
    const pT = 0.16;
    const pFront = new THREE.Mesh(new THREE.BoxGeometry(t.w, pH, pT), parapetMat);
    pFront.position.set(t.x, t.yTop + pH * 0.5, t.z + t.d * 0.5 - pT * 0.5);
    const pBack = pFront.clone();
    pBack.position.z = t.z - t.d * 0.5 + pT * 0.5;
    const pLeft = new THREE.Mesh(new THREE.BoxGeometry(pT, pH, t.d), parapetMat);
    pLeft.position.set(t.x - t.w * 0.5 + pT * 0.5, t.yTop + pH * 0.5, t.z);
    const pRight = pLeft.clone();
    pRight.position.x = t.x + t.w * 0.5 - pT * 0.5;
    grp.add(pFront, pBack, pLeft, pRight);

    rooftopPads.push({ x: t.x, z: t.z, w: t.w, d: t.d, y: t.yTop, group: t.wing });
  }

  // --- 2. GPU-Instanced Rusted Iron Balcony Cages (`铁笼阳台 / 花笼`) & Window AC Units (`窗式冷气机`) ---
  const cageGeo = mergeBoxGeometries([
    // Bottom steel support tray
    { size: [1.18, 0.06, 0.58], pos: [0, -0.44, 0.29] },
    // Sloped corrugated metal rain awning roof
    { size: [1.24, 0.05, 0.66], pos: [0, 0.48, 0.31], rotX: 0.18 },
    // Front vertical iron grille bars (5 bars)
    { size: [0.035, 0.90, 0.035], pos: [-0.56, 0.01, 0.56] },
    { size: [0.035, 0.90, 0.035], pos: [-0.28, 0.01, 0.56] },
    { size: [0.035, 0.90, 0.035], pos: [0.0, 0.01, 0.56] },
    { size: [0.035, 0.90, 0.035], pos: [0.28, 0.01, 0.56] },
    { size: [0.035, 0.90, 0.035], pos: [0.56, 0.01, 0.56] },
    // Horizontal crossbars front & sides
    { size: [1.18, 0.04, 0.035], pos: [0, 0.02, 0.56] },
    { size: [1.18, 0.04, 0.035], pos: [0, 0.42, 0.56] },
    { size: [0.035, 0.88, 0.56], pos: [-0.56, 0.01, 0.28] },
    { size: [0.035, 0.88, 0.56], pos: [0.56, 0.01, 0.28] },
    // Diagonal steel support struts under tray
    { size: [0.04, 0.42, 0.04], pos: [-0.46, -0.58, 0.22], rotX: -0.68 },
    { size: [0.04, 0.42, 0.04], pos: [0.46, -0.58, 0.22], rotX: -0.68 },
  ]);

  const acGeo = mergeBoxGeometries([
    { size: [0.58, 0.38, 0.44], pos: [0, 0, 0.22] },
    { size: [0.52, 0.28, 0.04], pos: [0, 0, 0.45] }, // front louver grille
    { size: [0.04, 0.26, 0.38], pos: [-0.24, -0.26, 0.18] }, // bracket L
    { size: [0.04, 0.26, 0.38], pos: [0.24, -0.26, 0.18] },  // bracket R
  ]);

  const rustIronMat = new THREE.MeshStandardMaterial({
    color: '#785242',
    roughness: 0.72,
    metalness: 0.52,
  });
  const acUnitMat = new THREE.MeshStandardMaterial({
    color: '#b0ab9c',
    roughness: 0.64,
    metalness: 0.25,
  });

  // Collect per-wing instance transforms so cages/ACs move cleanly with their towers during Explode!
  type InstanceList = Array<{ pos: THREE.Vector3; rotY: number; scale: THREE.Vector3 }>;
  const cagesByWing: Record<TowerDef['wing'], InstanceList> = { left: [], right: [], front: [], back: [] };
  const acsByWing: Record<TowerDef['wing'], InstanceList> = { left: [], right: [], front: [], back: [] };

  const populateFace = (
    wing: TowerDef['wing'],
    center: THREE.Vector3,
    span: number,
    yMin: number,
    yMax: number,
    rotY: number,
    density = 0.62
  ) => {
    const tangent = new THREE.Vector3(Math.cos(rotY), 0, -Math.sin(rotY));
    const cols = Math.max(1, Math.floor(span / 1.55));
    for (let y = yMin + 1.0; y < yMax - 0.7; y += 1.15) {
      for (let c = 0; c < cols; c++) {
        const u = ((c + 0.5) / cols - 0.5) * (span - 0.85);
        const p = center.clone().addScaledVector(tangent, u);
        p.y = y;
        const r = rng();
        if (r < density) {
          cagesByWing[wing].push({
            pos: p,
            rotY,
            scale: new THREE.Vector3(0.85 + rng() * 0.34, 0.88 + rng() * 0.22, 0.85 + rng() * 0.35),
          });
        } else if (r < density + 0.28) {
          acsByWing[wing].push({
            pos: p.clone().add(new THREE.Vector3(0, -0.22, 0)),
            rotY,
            scale: new THREE.Vector3(0.9 + rng() * 0.24, 0.9 + rng() * 0.2, 0.9 + rng() * 0.2),
          });
        }
      }
    }
  };

  // Populate cages & AC units on exposed exterior & canyon faces
  // Front faces (+Z)
  populateFace('front', new THREE.Vector3(-4.45, 0, 8.62), 3.6, 3.2, 11.2, 0, 0.68);
  populateFace('front', new THREE.Vector3(4.45, 0, 8.62), 3.6, 3.2, 10.6, 0, 0.65);
  populateFace('front', new THREE.Vector3(-7.9, 0, 8.62), 2.8, 1.8, 12.0, 0, 0.62);
  populateFace('front', new THREE.Vector3(7.9, 0, 8.62), 2.8, 1.8, 11.4, 0, 0.62);
  // Alley-facing inner canyon walls of front towers
  populateFace('front', new THREE.Vector3(-2.48, 0, 6.4), 4.0, 3.4, 11.0, Math.PI / 2, 0.58);
  populateFace('front', new THREE.Vector3(2.48, 0, 6.4), 4.0, 3.4, 10.4, -Math.PI / 2, 0.58);

  // Outer East (+X) & West (-X) faces
  populateFace('right', new THREE.Vector3(9.72, 0, 1.4), 4.6, 1.5, 12.5, Math.PI / 2, 0.66);
  populateFace('right', new THREE.Vector3(9.72, 0, -2.8), 3.4, 1.5, 13.5, Math.PI / 2, 0.64);
  populateFace('front', new THREE.Vector3(9.48, 0, 6.2), 4.2, 1.5, 11.2, Math.PI / 2, 0.60);
  populateFace('left', new THREE.Vector3(-9.72, 0, 1.4), 4.6, 1.5, 13.2, -Math.PI / 2, 0.62);
  populateFace('left', new THREE.Vector3(-9.72, 0, -2.8), 3.4, 1.5, 13.8, -Math.PI / 2, 0.60);

  // Inner lightwell canyon faces (looking inward toward Tin Hau Temple & Skybridges)
  populateFace('left', new THREE.Vector3(-2.58, 0, 1.6), 4.6, 2.2, 12.2, Math.PI / 2, 0.52);
  populateFace('right', new THREE.Vector3(2.58, 0, 1.6), 4.6, 2.2, 11.4, -Math.PI / 2, 0.52);
  populateFace('back', new THREE.Vector3(-1.6, 0, -4.58), 4.4, 3.2, 13.2, 0, 0.50);
  populateFace('back', new THREE.Vector3(3.2, 0, -4.38), 4.4, 3.2, 13.8, 0, 0.48);

  const dummy = new THREE.Object3D();
  const buildInstancedForWing = (wing: TowerDef['wing'], list: InstanceList, geo: THREE.BufferGeometry, mat: THREE.Material) => {
    if (list.length === 0) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    im.castShadow = true;
    im.receiveShadow = true;
    const tmpColor = new THREE.Color();
    list.forEach((item, idx) => {
      dummy.position.copy(item.pos);
      dummy.rotation.set(0, item.rotY, 0);
      dummy.scale.copy(item.scale);
      dummy.updateMatrix();
      im.setMatrixAt(idx, dummy.matrix);
      // Slight per-instance weathering tint
      const shade = 0.78 + rng() * 0.36;
      tmpColor.setRGB(shade, shade * (0.94 + rng() * 0.08), shade * (0.90 + rng() * 0.1));
      im.setColorAt(idx, tmpColor);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    getTargetGroup(wing).add(im);
  };

  (['left', 'right', 'front', 'back'] as const).forEach((w) => {
    buildInstancedForWing(w, cagesByWing[w], cageGeo, rustIronMat);
    buildInstancedForWing(w, acsByWing[w], acGeo, acUnitMat);
  });

  // --- 3. Deeply Recessed Cutaway Glowing Apartment Interiors (20+ Rooms Sliced Open in Lightwell!) ---
  const buildCutawayRoom = (
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    rotY: number,
    kind: 'mahjong' | 'bunk' | 'kitchen' | 'tv'
  ) => {
    const room = new THREE.Group();
    room.position.set(x, y, z);
    room.rotation.y = rotY;

    const palette = {
      mahjong: { wall: '#5c5548', glow: '#f0a648', light: '#e89e40' },
      bunk: { wall: '#4e5856', glow: '#78d2be', light: '#68c8b6' },
      kitchen: { wall: '#665b4c', glow: '#e88b48', light: '#d87a3c' },
      tv: { wall: '#465260', glow: '#76b4dc', light: '#62a4cc' },
    }[kind];

    // Warm recessed box alcove protruding slightly on sliced face so it reads as an architectural cutaway diorama room
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 1.06, 0.10),
      new THREE.MeshStandardMaterial({
        color: palette.wall,
        emissive: new THREE.Color(palette.glow),
        emissiveIntensity: 0.42,
        roughness: 0.85,
      })
    );
    backWall.position.set(0, 0, -0.34);

    const floorSlab = new THREE.Mesh(
      new THREE.BoxGeometry(1.92, 0.08, 0.78),
      new THREE.MeshStandardMaterial({ color: '#383430', roughness: 0.85 })
    );
    floorSlab.position.set(0, -0.52, 0);
    const ceilSlab = floorSlab.clone();
    ceilSlab.position.y = 0.52;

    const sideL = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 1.08, 0.76),
      new THREE.MeshStandardMaterial({ color: '#3f3d39', roughness: 0.85 })
    );
    sideL.position.set(-0.92, 0, 0);
    const sideR = sideL.clone();
    sideR.position.x = 0.92;

    // Ceiling fluorescent tube inside each room
    const tube = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.04, 0.06),
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: new THREE.Color(palette.light),
        emissiveIntensity: 1.05,
      })
    );
    tube.position.set(0, 0.44, -0.05);

    room.add(backWall, floorSlab, ceilSlab, sideL, sideR, tube);

    const woodMat = new THREE.MeshStandardMaterial({ color: '#6b472a', roughness: 0.75 });
    if (kind === 'mahjong') {
      // Classic green-felt Hong Kong mahjong table + 4 stools + pendant lamp
      const tableTop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.56), new THREE.MeshStandardMaterial({ color: '#1e6e48', roughness: 0.6 }));
      tableTop.position.set(0, -0.14, 0.02);
      const tableBase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.14), woodMat);
      tableBase.position.set(0, -0.32, 0.02);
      room.add(tableTop, tableBase);
    } else if (kind === 'bunk') {
      // Miniature iron bunk bed + hanging laundry
      const bedLower = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.42), woodMat);
      bedLower.position.set(-0.22, -0.26, -0.08);
      const bedUpper = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.42), woodMat);
      bedUpper.position.set(-0.22, 0.12, -0.08);
      const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.07, 0.38), new THREE.MeshStandardMaterial({ color: '#9c3c36', roughness: 0.9 }));
      blanket.position.set(-0.08, 0.18, -0.08);
      room.add(bedLower, bedUpper, blanket);
    } else if (kind === 'kitchen') {
      const counter = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.42, 0.34), new THREE.MeshStandardMaterial({ color: '#9ca8a0', roughness: 0.5 }));
      counter.position.set(0, -0.28, -0.14);
      room.add(counter);
    } else {
      // Glowing retro CRT television & sofa
      const tv = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.28, 0.24),
        new THREE.MeshStandardMaterial({ color: '#22262c', emissive: '#5ea4d8', emissiveIntensity: 0.9 })
      );
      tv.position.set(0.45, -0.22, -0.06);
      const sofa = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.32, 0.36), new THREE.MeshStandardMaterial({ color: '#5c3c2e', roughness: 0.85 }));
      sofa.position.set(-0.34, -0.32, -0.08);
      room.add(tv, sofa);
    }

    parent.add(room);
  };

  // Place cutaway glowing miniature apartments along the sliced central lightwell walls!
  const roomKinds: Array<'mahjong' | 'bunk' | 'kitchen' | 'tv'> = ['mahjong', 'bunk', 'kitchen', 'tv'];
  for (let i = 0; i < 6; i++) {
    const ry = 3.6 + i * 1.45;
    buildCutawayRoom(coreLightwellGroup, -1.3, ry, -4.45, 0, roomKinds[i % 4]);
    buildCutawayRoom(coreLightwellGroup, 1.3, ry + 0.55, -4.45, 0, roomKinds[(i + 2) % 4]);
  }
  for (let i = 0; i < 4; i++) {
    const ry = 4.2 + i * 1.85;
    buildCutawayRoom(leftWingGroup, -2.55, ry, 2.2 - (i % 2) * 1.9, Math.PI / 2, roomKinds[(i + 1) % 4]);
    buildCutawayRoom(rightWingGroup, 2.55, ry + 0.45, 2.1 - (i % 2) * 1.9, -Math.PI / 2, roomKinds[(i + 3) % 4]);
  }

  // --- 4. Crisscrossing Pedestrian Skybridges (`空中走廊`) & Exposed Winding Stairwell ---
  const bridgeConcreteMat = new THREE.MeshStandardMaterial({ color: '#52504c', roughness: 0.88 });
  const bridgeRailMat = new THREE.MeshStandardMaterial({ color: '#4d3a30', roughness: 0.72, metalness: 0.55 });

  const bridgeDefs: Array<{ y: number; z: number; yaw: number; covered: boolean; lampColor: string }> = [
    { y: 3.9, z: 3.8, yaw: 0.08, covered: false, lampColor: '#f0aa4c' },
    { y: 5.5, z: 0.4, yaw: -0.14, covered: true, lampColor: '#72d8c0' },
    { y: 6.9, z: 5.2, yaw: -0.06, covered: false, lampColor: '#f59e48' },
    { y: 8.1, z: -1.6, yaw: 0.16, covered: true, lampColor: '#7ad8cc' },
    { y: 9.4, z: 2.3, yaw: -0.12, covered: true, lampColor: '#f0b65a' },
    { y: 10.6, z: 4.8, yaw: 0.05, covered: false, lampColor: '#76d8c4' },
    { y: 11.4, z: -0.8, yaw: -0.08, covered: true, lampColor: '#f0a24c' },
  ];

  const walkerMat = new THREE.MeshStandardMaterial({ color: '#1f242c', roughness: 0.8 });

  bridgeDefs.forEach((b, idx) => {
    const bridge = new THREE.Group();
    bridge.position.set(0, b.y, b.z);
    bridge.rotation.y = b.yaw;

    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.18, 1.08), bridgeConcreteMat);
    deck.castShadow = true;
    deck.receiveShadow = true;
    bridge.add(deck);

    // Steel side railings & vertical balusters
    for (const side of [-0.50, 0.50]) {
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.05, 0.05), bridgeRailMat);
      topRail.position.set(0, 0.78, side);
      const midRail = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.04, 0.04), bridgeRailMat);
      midRail.position.set(0, 0.42, side);
      bridge.add(topRail, midRail);

      for (let bx = -2.4; bx <= 2.4; bx += 0.6) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.78, 0.04), bridgeRailMat);
        post.position.set(bx, 0.40, side);
        bridge.add(post);
      }
    }

    if (b.covered) {
      // Corrugated tin canopy roof over skybridge + glowing warm/fluorescent strip light
      const roof = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.08, 1.24), bridgeRailMat);
      roof.position.set(0, 1.48, 0);
      bridge.add(roof);

      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.05, 0.08),
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          emissive: new THREE.Color(b.lampColor),
          emissiveIntensity: 1.05,
        })
      );
      strip.position.set(0, 1.38, 0);
      bridge.add(strip);
    }

    // Miniature resident crossing the skybridge
    if (idx % 2 === 0) {
      const wX = (idx - 2) * 0.45;
      const fig = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.68, 6), walkerMat);
      fig.position.set(wX, 0.44, 0.05);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshStandardMaterial({ color: '#c49878' }));
      head.position.set(wX, 0.84, 0.05);
      bridge.add(fig, head);
    }

    coreLightwellGroup.add(bridge);
  });

  // Exposed Zigzag Concrete Stairwell sliced along inner left-back corner of lightwell
  const stairGroup = new THREE.Group();
  stairGroup.position.set(-2.25, 1.2, -3.55);
  for (let fl = 0; fl < 7; fl++) {
    const sy = fl * 1.55;
    const landing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 1.05), bridgeConcreteMat);
    landing.position.set(0, sy, 0);
    const flight = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.10, 0.42), bridgeConcreteMat);
    flight.position.set(0.35, sy + 0.78, fl % 2 === 0 ? 0.25 : -0.25);
    flight.rotation.z = fl % 2 === 0 ? 0.68 : -0.68;
    stairGroup.add(landing, flight);
  }
  coreLightwellGroup.add(stairGroup);

  // --- 5. Tangled Exterior Power Cable & PVC Drainage Pipe Bundles ---
  const blackCableMat = new THREE.MeshStandardMaterial({ color: '#181a1d', roughness: 0.75 });
  const greyPvcMat = new THREE.MeshStandardMaterial({ color: '#646c72', roughness: 0.55 });

  const addExteriorConduit = (parent: THREE.Group, pts: Array<[number, number, number]>, r: number, mat: THREE.Material) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, r, 6, false), mat);
    parent.add(mesh);
  };

  // Vertical PVC drainage downspouts + sagging black power cables crisscrossing the alley canyon!
  addExteriorConduit(coreLightwellGroup, [[-2.42, 0.2, -3.2], [-2.40, 4.5, -3.1], [-2.45, 9.2, -3.2], [-2.42, 13.0, -3.1]], 0.08, greyPvcMat);
  addExteriorConduit(coreLightwellGroup, [[2.42, 0.2, -2.8], [2.44, 5.0, -2.9], [2.40, 9.8, -2.8], [2.42, 12.6, -2.9]], 0.08, greyPvcMat);
  addExteriorConduit(frontFacadeGroup, [[-2.44, 2.8, 8.55], [-2.46, 6.2, 8.58], [-2.42, 10.9, 8.56]], 0.075, greyPvcMat);
  addExteriorConduit(frontFacadeGroup, [[2.44, 2.8, 8.55], [2.46, 6.0, 8.58], [2.42, 10.4, 8.56]], 0.075, greyPvcMat);

  // Iconic sagging black cable festoons spanning across the alley canyon
  const cableSpans: Array<[number, number, number]> = [
    [3.4, 7.6, 0.55], [4.9, 6.2, 0.45], [6.4, 8.0, 0.62], [7.8, 4.2, 0.48], [9.1, 6.8, 0.52], [10.4, 3.1, 0.58],
  ];
  for (const [cy, cz, sag] of cableSpans) {
    addExteriorConduit(coreLightwellGroup, [[-2.5, cy, cz], [-0.8, cy - sag, cz + 0.12], [0.8, cy - sag * 0.92, cz - 0.1], [2.5, cy + 0.15, cz]], 0.036, blackCableMat);
    addExteriorConduit(coreLightwellGroup, [[-2.5, cy - 0.18, cz + 0.15], [0.0, cy - sag - 0.28, cz + 0.18], [2.5, cy - 0.10, cz + 0.14]], 0.028, blackCableMat);
  }

  // --- 6. Sixteen Crisp Glowing Cantonese Neon Signboards (`港式霓虹招牌`) ---
  const trussMat = new THREE.MeshStandardMaterial({ color: '#38302c', roughness: 0.72, metalness: 0.65 });
  const housingMat = new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.62, metalness: 0.45 });

  interface NeonPlacement {
    cfg: NeonSignConfig;
    wing: TowerDef['wing'];
    wallPos: [number, number, number];
    outDir: [number, number, number]; // direction sign projects from building wall
    size: [number, number, number];   // [width, height, depth]
    yaw: number;
    emissivePower?: number;
  }

  // Carefully balanced 1980s HK palette: warm vermilion, jade green, amber gold, restrained cyan
  const neonPlacements: NeonPlacement[] = [
    // Iconic Front-Alley Projecting Signboards (highly visible in Hero + Detail views!)
    {
      cfg: { text: '牙医诊所', subText: 'DENTIST', orientation: 'vertical', primaryColor: '#4be8c2', borderColor: '#f5b84c', bgColor: '#0b1c1a' },
      wing: 'front', wallPos: [2.5, 6.4, 7.6], outDir: [-1, 0, 0], size: [1.05, 3.05, 0.18], yaw: 0, emissivePower: 1.12,
    },
    {
      cfg: { text: '龙城叉烧', subText: 'ROAST MEAT', orientation: 'vertical', primaryColor: '#ff643e', borderColor: '#f5be54', bgColor: '#220e0b', serif: true },
      wing: 'front', wallPos: [-2.5, 6.9, 7.8], outDir: [1, 0, 0], size: [1.05, 3.05, 0.18], yaw: 0, emissivePower: 1.12,
    },
    {
      cfg: { text: '押', orientation: 'pawn', primaryColor: '#ff5244', borderColor: '#f0b84a', bgColor: '#240b0e', serif: true },
      wing: 'front', wallPos: [-2.5, 9.6, 8.6], outDir: [0, 0, 1], size: [1.55, 1.55, 0.18], yaw: Math.PI * 0.5, emissivePower: 1.15,
    },
    {
      cfg: { text: '跌打医馆', subText: 'BONESETTER', orientation: 'vertical', primaryColor: '#f5b848', borderColor: '#e8523e', bgColor: '#1f150a', serif: true },
      wing: 'front', wallPos: [6.4, 7.8, 8.6], outDir: [0, 0, 1], size: [1.08, 3.15, 0.18], yaw: Math.PI * 0.5, emissivePower: 1.10,
    },
    {
      cfg: { text: '大排档', subText: 'DAI PAI DONG', orientation: 'horizontal', primaryColor: '#ff7b3e', borderColor: '#56e2be', bgColor: '#1f120b' },
      wing: 'front', wallPos: [0.0, 5.25, 8.2], outDir: [0, 0, 1], size: [2.55, 0.90, 0.18], yaw: 0, emissivePower: 1.08,
    },
    {
      cfg: { text: '麻雀馆', subText: 'MAHJONG', orientation: 'vertical', primaryColor: '#48e09e', borderColor: '#f0ba4c', bgColor: '#0b1e14', serif: true },
      wing: 'front', wallPos: [-6.4, 8.4, 8.6], outDir: [0, 0, 1], size: [1.05, 2.95, 0.18], yaw: Math.PI * 0.5, emissivePower: 1.12,
    },
    {
      cfg: { text: '茶餐厅', subText: 'CAFE', orientation: 'vertical', primaryColor: '#f2b84c', borderColor: '#4cd8d4', bgColor: '#1c160c' },
      wing: 'right', wallPos: [9.6, 8.2, 5.2], outDir: [1, 0, 0], size: [1.08, 3.05, 0.18], yaw: 0, emissivePower: 1.12,
    },
    {
      cfg: { text: '理发厅', subText: 'BARBER', orientation: 'vertical', primaryColor: '#66d8e8', borderColor: '#f2584c', bgColor: '#0c1820' },
      wing: 'right', wallPos: [9.7, 5.8, 2.1], outDir: [1, 0, 0], size: [0.98, 2.75, 0.18], yaw: 0, emissivePower: 1.08,
    },
    {
      cfg: { text: '城寨冰室', subText: 'ICE CAFE', orientation: 'horizontal', primaryColor: '#58e2c4', borderColor: '#f2b44c', bgColor: '#0c1d1a' },
      wing: 'right', wallPos: [9.7, 10.1, 0.2], outDir: [1, 0, 0], size: [2.45, 0.92, 0.18], yaw: Math.PI * 0.5, emissivePower: 1.08,
    },
    {
      cfg: { text: '中医针灸', subText: 'HERBAL', orientation: 'vertical', primaryColor: '#f2b048', borderColor: '#4ad69c', bgColor: '#1d150a', serif: true },
      wing: 'right', wallPos: [9.7, 7.6, -2.4], outDir: [1, 0, 0], size: [1.02, 2.95, 0.18], yaw: 0, emissivePower: 1.08,
    },
    {
      cfg: { text: '鱼蛋粉面', subText: 'NOODLES', orientation: 'horizontal', primaryColor: '#ff7a44', borderColor: '#f4c052', bgColor: '#21100a' },
      wing: 'coreLightwell' === 'coreLightwell' ? 'left' : 'left', wallPos: [-2.5, 4.9, 2.6], outDir: [1, 0, 0], size: [2.1, 0.82, 0.16], yaw: 0, emissivePower: 1.06,
    },
    {
      cfg: { text: '洋服裁缝', subText: 'TAILOR', orientation: 'vertical', primaryColor: '#6ad8e8', borderColor: '#f0b84a', bgColor: '#0d1a22', serif: true },
      wing: 'right', wallPos: [2.5, 8.8, 3.2], outDir: [-1, 0, 0], size: [0.96, 2.75, 0.16], yaw: 0, emissivePower: 1.06,
    },
    {
      cfg: { text: '龙津药行', subText: 'PHARMACY', orientation: 'vertical', primaryColor: '#54e2a8', borderColor: '#f2624c', bgColor: '#0c1d15', serif: true },
      wing: 'left', wallPos: [-9.7, 7.6, 2.4], outDir: [-1, 0, 0], size: [1.02, 2.95, 0.18], yaw: 0, emissivePower: 1.08,
    },
    {
      cfg: { text: '海味杂货', subText: 'DRIED SEAFOOD', orientation: 'horizontal', primaryColor: '#f5b848', borderColor: '#ff5e42', bgColor: '#21140a' },
      wing: 'front', wallPos: [-4.45, 4.2, 8.65], outDir: [0, 0, 1], size: [2.55, 0.84, 0.16], yaw: 0, emissivePower: 1.05,
    },
    {
      cfg: { text: '电器修理', subText: 'RADIO TV', orientation: 'horizontal', primaryColor: '#62dce8', borderColor: '#f0b84c', bgColor: '#0d1920' },
      wing: 'front', wallPos: [4.45, 4.1, 8.65], outDir: [0, 0, 1], size: [2.55, 0.84, 0.16], yaw: 0, emissivePower: 1.05,
    },
    {
      cfg: { text: '香港制造', subText: 'MADE IN HK', orientation: 'horizontal', primaryColor: '#ff6446', borderColor: '#5ae0be', bgColor: '#1f0e0e' },
      wing: 'back', wallPos: [0.4, 12.2, -4.4], outDir: [0, 0, 1], size: [3.2, 1.05, 0.18], yaw: 0, emissivePower: 1.08,
    },
  ];

  neonPlacements.forEach((np, idx) => {
    const tex = createNeonSignTexture(np.cfg);
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex.map,
      emissiveMap: tex.emissiveMap,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: np.emissivePower ?? 1.08,
      roughness: 0.28,
      metalness: 0.1,
    });
    neonEmissiveMaterials.push(faceMat);

    // Pivot sits at wall mount so sign sways authentically around its rusty iron bracket!
    const pivot = new THREE.Group();
    pivot.position.set(np.wallPos[0], np.wallPos[1], np.wallPos[2]);

    const reach = np.outDir[0] !== 0 || np.outDir[2] !== 0 ? (np.yaw === 0 && np.outDir[2] === 1 ? 0.45 : 0.95) : 0.45;
    const offset = new THREE.Vector3(np.outDir[0], np.outDir[1], np.outDir[2]).multiplyScalar(reach);

    const signMats = [housingMat, housingMat, housingMat, housingMat, faceMat, faceMat];
    const signBox = new THREE.Mesh(new THREE.BoxGeometry(np.size[0], np.size[1], np.size[2]), signMats);
    signBox.position.copy(offset);
    signBox.rotation.y = np.yaw;
    pivot.add(signBox);

    // Welded iron truss mounting arms connecting sign back to concrete wall
    const armLen = Math.max(0.35, offset.length());
    for (const dy of [-np.size[1] * 0.34, np.size[1] * 0.34]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, armLen), trussMat);
      arm.position.copy(offset).multiplyScalar(0.5);
      arm.position.y = dy;
      if (Math.abs(np.outDir[0]) > 0.5) arm.rotation.y = Math.PI / 2;
      pivot.add(arm);
    }

    getTargetGroup(np.wing).add(pivot);
    swayingSigns.push({
      pivot,
      phase: idx * 1.17,
      baseRotZ: pivot.rotation.z,
      baseRotX: pivot.rotation.x,
    });
  });

  // Subtle practical warm/jade glow lights tucked inside the vertical central lightwell canyon
  const lightwellAmber = new THREE.PointLight('#f09d48', 7.5, 15.0, 1.5);
  lightwellAmber.position.set(-0.6, 6.2, 2.2);
  coreLightwellGroup.add(lightwellAmber);
  interiorLights.push(lightwellAmber);

  const lightwellJade = new THREE.PointLight('#4dd8b8', 6.2, 14.0, 1.5);
  lightwellJade.position.set(1.2, 8.8, 4.6);
  frontFacadeGroup.add(lightwellJade);
  interiorLights.push(lightwellJade);

  const neonFrontRed = new THREE.PointLight('#ff6440', 5.8, 12.5, 1.6);
  neonFrontRed.position.set(-1.6, 7.2, 8.6);
  frontFacadeGroup.add(neonFrontRed);
  interiorLights.push(neonFrontRed);

  return {
    leftWingGroup,
    rightWingGroup,
    frontFacadeGroup,
    coreLightwellGroup,
    rooftopPads,
    swayingSigns,
    neonEmissiveMaterials,
    interiorLights,
  };
}
