import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures';

export interface PalaceMaterials {
  glazedGold: THREE.MeshStandardMaterial;
  celadonJade: THREE.MeshStandardMaterial;
  whiteJade: THREE.MeshStandardMaterial;
  jadeBalustrade: THREE.MeshStandardMaterial;
  courtyardStone: THREE.MeshStandardMaterial;
  vermilion: THREE.MeshStandardMaterial;
  hexiBeam: THREE.MeshStandardMaterial;
  latticeWindow: THREE.MeshStandardMaterial;
  gildedBronze: THREE.MeshStandardMaterial;
  darkBronze: THREE.MeshStandardMaterial;
  lanternSilk: THREE.MeshStandardMaterial;
  dragonDanbi: THREE.MeshStandardMaterial;
}

export interface PalaceRig {
  group: THREE.Group;
  materials: PalaceMaterials;
  hangingLanterns: THREE.Group[];
  update: (time: number, windowEmissive: number, lanternEmissive: number, resonance: number) => void;
}

export function createPalaceMaterials(textures: ProceduralTexturePack): PalaceMaterials {
  const glazedGold = new THREE.MeshStandardMaterial({
    map: textures.glazedGoldRoof.map,
    normalMap: textures.glazedGoldRoof.normalMap,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughnessMap: textures.glazedGoldRoof.roughnessMap,
    roughness: 0.34,
    metalness: 0.42,
    color: new THREE.Color('#f6cb64'),
  });

  const celadonJade = new THREE.MeshStandardMaterial({
    map: textures.celadonRoof.map,
    normalMap: textures.celadonRoof.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: textures.celadonRoof.roughnessMap,
    roughness: 0.32,
    metalness: 0.28,
    color: new THREE.Color('#6dbcb0'),
  });

  const whiteJade = new THREE.MeshStandardMaterial({
    map: textures.whiteJade.map,
    normalMap: textures.whiteJade.normalMap,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: textures.whiteJade.roughnessMap,
    roughness: 0.64,
    metalness: 0.03,
    color: new THREE.Color('#ded3bf'),
  });

  const jadeBalustrade = new THREE.MeshStandardMaterial({
    map: textures.jadeBalustrade.map,
    normalMap: textures.jadeBalustrade.normalMap,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughnessMap: textures.jadeBalustrade.roughnessMap,
    roughness: 0.6,
    metalness: 0.04,
    color: new THREE.Color('#e4dac6'),
  });

  const courtyardStone = new THREE.MeshStandardMaterial({
    map: textures.courtyardPaving.map,
    normalMap: textures.courtyardPaving.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.courtyardPaving.roughnessMap,
    roughness: 0.68,
    metalness: 0.03,
    color: new THREE.Color('#d2c5ae'),
  });

  const vermilion = new THREE.MeshStandardMaterial({
    map: textures.vermilionWood.map,
    normalMap: textures.vermilionWood.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: textures.vermilionWood.roughnessMap,
    roughness: 0.36,
    metalness: 0.1,
    color: new THREE.Color('#c83424'),
  });

  const hexiBeam = new THREE.MeshStandardMaterial({
    map: textures.hexiBeam.map,
    normalMap: textures.hexiBeam.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: textures.hexiBeam.roughnessMap,
    roughness: 0.42,
    metalness: 0.25,
  });

  const latticeWindow = new THREE.MeshStandardMaterial({
    map: textures.latticeWindow.map,
    normalMap: textures.latticeWindow.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: textures.latticeWindow.roughnessMap,
    roughness: 0.5,
    metalness: 0.05,
    emissive: new THREE.Color('#ffaa3c'),
    emissiveMap: textures.latticeWindow.emissiveMap,
    emissiveIntensity: 1.45,
  });

  const gildedBronze = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e8b84c'),
    roughness: 0.28,
    metalness: 0.85,
  });

  const darkBronze = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#5a4730'),
    roughness: 0.44,
    metalness: 0.72,
  });

  const lanternSilk = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f45836'),
    roughness: 0.45,
    metalness: 0.04,
    emissive: new THREE.Color('#ff8432'),
    emissiveIntensity: 2.1,
  });

  const dragonDanbi = new THREE.MeshStandardMaterial({
    map: textures.dragonDanbi.map,
    normalMap: textures.dragonDanbi.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: textures.dragonDanbi.roughnessMap,
    roughness: 0.42,
    metalness: 0.14,
  });

  return {
    glazedGold,
    celadonJade,
    whiteJade,
    jadeBalustrade,
    courtyardStone,
    vermilion,
    hexiBeam,
    latticeWindow,
    gildedBronze,
    darkBronze,
    lanternSilk,
    dragonDanbi,
  };
}

// ---------------------------------------------------------------------------
// Authentic Sweeping Concave Curved Chinese Roof Builder (举折曲面 + 飞檐翘角)
// ---------------------------------------------------------------------------
interface CurvedRectRoofOpts {
  eaveWidth: number;
  eaveDepth: number;
  topWidth: number;
  topDepth: number;
  height: number;
  upturn: number;
  isTopCrown?: boolean;
  roofMat: THREE.Material;
  trimMat: THREE.Material;
  goldMat: THREE.Material;
}

function createCurvedRectRoof(opts: CurvedRectRoofOpts): THREE.Group {
  const group = new THREE.Group();
  const { eaveWidth, eaveDepth, topWidth, topDepth, height, upturn, isTopCrown } = opts;

  const segU = 18;
  const segV = 12;

  const buildSlopeMesh = (
    pTopLeft: THREE.Vector3,
    pTopRight: THREE.Vector3,
    pBotLeft: THREE.Vector3,
    pBotRight: THREE.Vector3
  ): THREE.Mesh => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV; // 0 = ridge top, 1 = eave bottom
      // Classic Song/Ming Juzhe concave sag curve (举折曲线)
      const curveY = Math.pow(1 - v, 1.62);
      // Slight graceful outward flare near eave
      const flare = 1.0 + Math.pow(v, 2.4) * 0.04;

      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const cornerFactor = Math.pow(Math.abs(u * 2 - 1), 2.35);
        // True 3D flying-eave corner sweep: outward + upward (翼角起翘)
        const cornerLift = Math.pow(v, 2.1) * cornerFactor * upturn;
        const cornerFlare = 1.0 + Math.pow(v, 2.5) * cornerFactor * 0.065;

        const topX = THREE.MathUtils.lerp(pTopLeft.x, pTopRight.x, u);
        const topZ = THREE.MathUtils.lerp(pTopLeft.z, pTopRight.z, u);
        const botX = THREE.MathUtils.lerp(pBotLeft.x, pBotRight.x, u);
        const botZ = THREE.MathUtils.lerp(pBotLeft.z, pBotRight.z, u);

        const x = THREE.MathUtils.lerp(topX, botX, v) * flare * cornerFlare;
        const z = THREE.MathUtils.lerp(topZ, botZ, v) * flare * cornerFlare;
        const y = curveY * height + cornerLift;

        positions.push(x, y, z);
        uvs.push(u * Math.max(2, Math.round(eaveWidth / 4.2)), v * Math.max(1.5, height / 1.7));
      }
    }

    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * (segU + 1) + iu;
        const b = a + 1;
        const c = (iv + 1) * (segU + 1) + iu;
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, opts.roofMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  const hw = eaveWidth * 0.5;
  const hd = eaveDepth * 0.5;
  const tw = topWidth * 0.5;
  const td = topDepth * 0.5;

  // Front (+Z), Back (-Z), Right (+X), Left (-X) curved roof slopes
  group.add(
    buildSlopeMesh(
      new THREE.Vector3(-tw, height, td),
      new THREE.Vector3(tw, height, td),
      new THREE.Vector3(-hw, 0, hd),
      new THREE.Vector3(hw, 0, hd)
    )
  );
  group.add(
    buildSlopeMesh(
      new THREE.Vector3(tw, height, -td),
      new THREE.Vector3(-tw, height, -td),
      new THREE.Vector3(hw, 0, -hd),
      new THREE.Vector3(-hw, 0, -hd)
    )
  );
  group.add(
    buildSlopeMesh(
      new THREE.Vector3(tw, height, td),
      new THREE.Vector3(tw, height, -td),
      new THREE.Vector3(hw, 0, hd),
      new THREE.Vector3(hw, 0, -hd)
    )
  );
  group.add(
    buildSlopeMesh(
      new THREE.Vector3(-tw, height, -td),
      new THREE.Vector3(-tw, height, td),
      new THREE.Vector3(-hw, 0, -hd),
      new THREE.Vector3(-hw, 0, hd)
    )
  );

  // Dark lacquered timber eave soffit underside so looking up from Gate never sees hollow roof
  const soffit = new THREE.Mesh(
    new THREE.BoxGeometry(eaveWidth * 0.94, 0.24, eaveDepth * 0.94),
    opts.trimMat
  );
  soffit.position.y = 0.08;
  group.add(soffit);

  // Curved 3D hip ridges (垂脊/戗脊) with tiny Imperial Ridge Beasts (脊兽) along all 4 diagonals
  const corners: Array<[number, number]> = [
    [-1, 1],
    [1, 1],
    [1, -1],
    [-1, -1],
  ];
  for (const [sx, sz] of corners) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 10; k++) {
      const v = k / 10;
      const curveY = Math.pow(1 - v, 1.62) * height;
      const lift = Math.pow(v, 2.1) * upturn + 0.14;
      const flare = (1.0 + Math.pow(v, 2.4) * 0.04) * (1.0 + Math.pow(v, 2.5) * 0.065);
      const px = THREE.MathUtils.lerp(sx * tw, sx * hw, v) * flare;
      const pz = THREE.MathUtils.lerp(sz * td, sz * hd, v) * flare;
      pts.push(new THREE.Vector3(px, curveY + lift, pz));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const ridgeTube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 14, 0.15, 6, false),
      opts.goldMat
    );
    group.add(ridgeTube);

    // Sculpted upturned dragon-beak flying-eave tip finial + 3 tiny ridge beasts (脊兽)
    const tip = pts[pts.length - 1];
    const tipOrn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 6), opts.goldMat);
    tipOrn.position.set(tip.x, tip.y + 0.22, tip.z);
    tipOrn.rotation.z = -sx * 0.35;
    tipOrn.rotation.x = sz * 0.35;
    group.add(tipOrn);

    for (let b = 6; b <= 9; b++) {
      const bp = pts[b];
      const beast = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.16), opts.goldMat);
      beast.position.set(bp.x, bp.y + 0.15, bp.z);
      group.add(beast);
    }
  }

  // Crown Main Ridge (正脊) + Upturned Chiwen Dragon Finials (琉璃鸱吻) + Gilded Lotus Spire
  if (isTopCrown) {
    const ridgeLen = Math.max(topWidth, 1.2) + 0.4;
    const mainRidge = new THREE.Mesh(
      new THREE.BoxGeometry(ridgeLen, 0.48, 0.42),
      opts.goldMat
    );
    mainRidge.position.y = height + 0.22;
    group.add(mainRidge);

    // Gable triangular end panels (歇山山花板)
    for (const sx of [-1, 1]) {
      const chiwen = new THREE.Group();
      chiwen.position.set(sx * (ridgeLen * 0.5 - 0.1), height + 0.48, 0);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.92, 0.38), opts.goldMat);
      body.position.y = 0.32;
      chiwen.add(body);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.72, 6), opts.goldMat);
      tail.position.set(sx * 0.18, 0.92, 0);
      tail.rotation.z = -sx * 0.42;
      chiwen.add(tail);
      group.add(chiwen);
    }

    // Center imperial gilded flame-lotus finial (金莲宝顶)
    const spire = new THREE.Group();
    spire.position.set(0, height + 0.45, 0);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.56, 0.42, 12), opts.goldMat);
    base.position.y = 0.2;
    spire.add(base);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), opts.goldMat);
    orb.position.y = 0.65;
    spire.add(orb);
    const needle = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.1, 8), opts.goldMat);
    needle.position.y = 1.38;
    spire.add(needle);
    group.add(spire);
  }

  return group;
}

// ---------------------------------------------------------------------------
// Octagonal / Hexagonal Sweeping Curved Pointed Roof (八角攒尖飞檐顶)
// ---------------------------------------------------------------------------
function createCurvedPolygonRoof(
  sides: number,
  eaveRadius: number,
  topRadius: number,
  height: number,
  upturn: number,
  roofMat: THREE.Material,
  goldMat: THREE.Material,
  trimMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  const segU = 6;
  const segV = 8;

  for (let s = 0; s < sides; s++) {
    const a0 = (s / sides) * Math.PI * 2 + Math.PI / sides;
    const a1 = ((s + 1) / sides) * Math.PI * 2 + Math.PI / sides;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const curveY = Math.pow(1 - v, 1.6) * height;

      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const corner = Math.pow(Math.abs(u * 2 - 1), 2.2);
        const lift = Math.pow(v, 2.15) * corner * upturn;
        const flare = 1.0 + Math.pow(v, 2.4) * corner * 0.085;

        const rTop = topRadius;
        const rBot = eaveRadius * flare;
        const p0x = Math.cos(a0) * THREE.MathUtils.lerp(rTop, rBot, v);
        const p0z = Math.sin(a0) * THREE.MathUtils.lerp(rTop, rBot, v);
        const p1x = Math.cos(a1) * THREE.MathUtils.lerp(rTop, rBot, v);
        const p1z = Math.sin(a1) * THREE.MathUtils.lerp(rTop, rBot, v);

        const x = THREE.MathUtils.lerp(p0x, p1x, u);
        const z = THREE.MathUtils.lerp(p0z, p1z, u);
        positions.push(x, curveY + lift, z);
        uvs.push(u * 1.6, v * 1.6);
      }
    }

    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * (segU + 1) + iu;
        const b = a + 1;
        const c = (iv + 1) * (segU + 1) + iu;
        const d = c + 1;
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, roofMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Gilded corner hip rib + upturned tip horn
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 6; k++) {
      const v = k / 6;
      const r = THREE.MathUtils.lerp(topRadius, eaveRadius * (1.0 + Math.pow(v, 2.4) * 0.085), v);
      const y = Math.pow(1 - v, 1.6) * height + Math.pow(v, 2.15) * upturn + 0.09;
      pts.push(new THREE.Vector3(Math.cos(a0) * r, y, Math.sin(a0) * r));
    }
    const rib = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.09, 5, false),
      goldMat
    );
    group.add(rib);
  }

  // Closed soffit plate underneath
  const soffit = new THREE.Mesh(
    new THREE.CylinderGeometry(eaveRadius * 0.9, eaveRadius * 0.9, 0.18, sides),
    trimMat
  );
  soffit.rotation.y = Math.PI / sides;
  soffit.position.y = 0.06;
  group.add(soffit);

  return group;
}

// ---------------------------------------------------------------------------
// Hanging Imperial Vermilion Palace Lantern (大红宫灯)
// ---------------------------------------------------------------------------
function createPalaceLantern(mats: PalaceMaterials, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 5), mats.gildedBronze);
  cord.position.y = -0.32;
  g.add(cord);

  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 0.16, 6), mats.gildedBronze);
  capTop.position.y = -0.68;
  g.add(capTop);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.64, 6), mats.lanternSilk);
  body.position.y = -1.06;
  g.add(body);

  const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.16, 0.14, 6), mats.gildedBronze);
  capBot.position.y = -1.44;
  g.add(capBot);

  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.42, 6), mats.vermilion);
  tassel.position.y = -1.72;
  g.add(tassel);

  return g;
}

// ---------------------------------------------------------------------------
// White-Jade Carved Balustrade Segment (汉白玉望柱与云纹栏板)
// ---------------------------------------------------------------------------
function addBalustradeRun(
  parent: THREE.Group,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  baseY: number,
  mats: PalaceMaterials,
  postSpacing = 2.6,
  addDragonSpouts = false,
  outwardNormal?: [number, number]
): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.5) return;

  const angle = Math.atan2(dx, dz);
  const count = Math.max(1, Math.round(len / postSpacing));
  const step = len / count;

  const postGeo = new THREE.BoxGeometry(0.24, 1.05, 0.24);
  const lotusCapGeo = new THREE.SphereGeometry(0.16, 8, 6);
  const railGeo = new THREE.BoxGeometry(0.16, 0.64, step - 0.18);
  const topRailGeo = new THREE.BoxGeometry(0.24, 0.12, step);

  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const px = x1 + dx * t;
    const pz = z1 + dz * t;

    const post = new THREE.Mesh(postGeo, mats.whiteJade);
    post.position.set(px, baseY + 0.52, pz);
    post.rotation.y = angle;
    post.castShadow = true;
    parent.add(post);

    const lotus = new THREE.Mesh(lotusCapGeo, mats.whiteJade);
    lotus.position.set(px, baseY + 1.12, pz);
    lotus.scale.set(1, 1.35, 1);
    parent.add(lotus);

    if (addDragonSpouts && outwardNormal && i > 0 && i < count) {
      const spout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.62), mats.whiteJade);
      spout.position.set(
        px + outwardNormal[0] * 0.34,
        baseY - 0.1,
        pz + outwardNormal[1] * 0.34
      );
      spout.rotation.y = Math.atan2(outwardNormal[0], outwardNormal[1]);
      parent.add(spout);
    }

    if (i < count) {
      const mx = x1 + dx * ((i + 0.5) / count);
      const mz = z1 + dz * ((i + 0.5) / count);
      const panel = new THREE.Mesh(railGeo, mats.jadeBalustrade);
      panel.position.set(mx, baseY + 0.42, mz);
      panel.rotation.y = angle;
      parent.add(panel);

      const handrail = new THREE.Mesh(topRailGeo, mats.whiteJade);
      handrail.position.set(mx, baseY + 0.82, mz);
      handrail.rotation.y = angle;
      parent.add(handrail);
    }
  }
}

// ---------------------------------------------------------------------------
// Imperial Stepped Stairway with Central Carved Dragon Danbi (御道云龙丹陛)
// ---------------------------------------------------------------------------
function createImperialStairway(
  width: number,
  rise: number,
  run: number,
  mats: PalaceMaterials,
  hasDragonDanbi: boolean
): THREE.Group {
  const g = new THREE.Group();
  const steps = Math.max(6, Math.round(rise * 3.8));
  const stepH = rise / steps;
  const stepD = run / steps;

  // Solid foundation ramp under stairs so zero gap appears from side views
  const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(width, rise * 0.5, run), mats.whiteJade);
  baseBlock.position.set(0, rise * 0.25, run * 0.5);
  baseBlock.receiveShadow = true;
  g.add(baseBlock);

  for (let i = 0; i < steps; i++) {
    const h = rise - i * stepH;
    const z = i * stepD + stepD * 0.5;
    const tread = new THREE.Mesh(new THREE.BoxGeometry(width, h, stepD + 0.04), mats.whiteJade);
    tread.position.set(0, h * 0.5, z);
    tread.receiveShadow = true;
    tread.castShadow = true;
    g.add(tread);
  }

  const slopeAngle = Math.atan2(rise, run);
  const slopeLen = Math.hypot(rise, run);

  if (hasDragonDanbi) {
    const slabW = width * 0.34;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(slabW, 0.26, slopeLen), mats.dragonDanbi);
    slab.position.set(0, rise * 0.5 + 0.14, run * 0.5);
    slab.rotation.x = slopeAngle;
    slab.receiveShadow = true;
    g.add(slab);

    // Inner flanking curbs bordering the Dragon Danbi
    for (const s of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, slopeLen), mats.whiteJade);
      curb.position.set(s * (slabW * 0.5 + 0.14), rise * 0.5 + 0.2, run * 0.5);
      curb.rotation.x = slopeAngle;
      g.add(curb);
    }
  }

  // Outer carved sloped white-jade stair cheek balustrades
  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.92, slopeLen + 0.3), mats.jadeBalustrade);
    cheek.position.set(s * (width * 0.5 + 0.16), rise * 0.5 + 0.48, run * 0.5);
    cheek.rotation.x = slopeAngle;
    cheek.castShadow = true;
    g.add(cheek);

    // Top & bottom lotus newel posts
    for (const [py, pz] of [
      [rise + 0.56, 0.0],
      [0.56, run],
    ]) {
      const np = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.15, 0.38), mats.whiteJade);
      np.position.set(s * (width * 0.5 + 0.16), py, pz);
      g.add(np);
    }
  }

  return g;
}

// ---------------------------------------------------------------------------
// DouGong Bracket Belt (斗拱层) & Colonnade Hall Story Helper
// ---------------------------------------------------------------------------
function buildHallStory(
  width: number,
  depth: number,
  height: number,
  colsX: number,
  colsZ: number,
  mats: PalaceMaterials
): THREE.Group {
  const g = new THREE.Group();

  // Warm glowing lattice window sanctuary core (inset cleanly behind vermilion colonnade)
  const core = new THREE.Mesh(
    new THREE.BoxGeometry(width - 1.05, height - 0.3, depth - 1.05),
    mats.latticeWindow
  );
  core.position.y = height * 0.5;
  core.castShadow = true;
  core.receiveShadow = true;
  g.add(core);

  // Perimeter Vermilion Lacquered Columns (朱漆巨柱) + White-Jade Drum Bases (柱础)
  const colRadius = Math.max(0.18, Math.min(0.32, width * 0.022));
  const colGeo = new THREE.CylinderGeometry(colRadius * 0.94, colRadius, height - 0.25, 10);
  const drumGeo = new THREE.CylinderGeometry(colRadius * 1.25, colRadius * 1.45, 0.28, 10);

  const placeColumn = (cx: number, cz: number) => {
    const col = new THREE.Mesh(colGeo, mats.vermilion);
    col.position.set(cx, height * 0.5 + 0.1, cz);
    col.castShadow = true;
    g.add(col);
    const drum = new THREE.Mesh(drumGeo, mats.whiteJade);
    drum.position.set(cx, 0.14, cz);
    g.add(drum);
  };

  for (let i = 0; i < colsX; i++) {
    const x = -width * 0.5 + (i / (colsX - 1)) * width;
    placeColumn(x, depth * 0.5);
    placeColumn(x, -depth * 0.5);
  }
  for (let j = 1; j < colsZ - 1; j++) {
    const z = -depth * 0.5 + (j / (colsZ - 1)) * depth;
    placeColumn(-width * 0.5, z);
    placeColumn(width * 0.5, z);
  }

  // Hexi Polychrome Architrave Beams (和玺彩画额枋) around top of story
  const beamH = Math.min(0.75, height * 0.17);
  const beamFront = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, beamH, 0.45), mats.hexiBeam);
  beamFront.position.set(0, height - beamH * 0.5, depth * 0.5);
  g.add(beamFront);
  const beamBack = beamFront.clone();
  beamBack.position.z = -depth * 0.5;
  g.add(beamBack);

  const beamLeft = new THREE.Mesh(new THREE.BoxGeometry(0.45, beamH, depth + 0.35), mats.hexiBeam);
  beamLeft.position.set(-width * 0.5, height - beamH * 0.5, 0);
  g.add(beamLeft);
  const beamRight = beamLeft.clone();
  beamRight.position.x = width * 0.5;
  g.add(beamRight);

  // Rhythmic DouGong Bracket Clusters (斗拱) stepping outward beneath the curved eaves
  const dgY = height + 0.14;
  const dgStep = 1.45;
  const bracketGeo = new THREE.BoxGeometry(0.42, 0.34, 0.85);
  const bracketSideGeo = new THREE.BoxGeometry(0.85, 0.34, 0.42);
  const countX = Math.max(4, Math.floor(width / dgStep));
  for (let i = 0; i <= countX; i++) {
    const x = -width * 0.5 + (i / countX) * width;
    for (const sz of [-1, 1]) {
      const b = new THREE.Mesh(bracketGeo, mats.gildedBronze);
      b.position.set(x, dgY, sz * (depth * 0.5 + 0.25));
      g.add(b);
    }
  }
  const countZ = Math.max(3, Math.floor(depth / dgStep));
  for (let j = 1; j < countZ; j++) {
    const z = -depth * 0.5 + (j / countZ) * depth;
    for (const sx of [-1, 1]) {
      const b = new THREE.Mesh(bracketSideGeo, mats.gildedBronze);
      b.position.set(sx * (width * 0.5 + 0.25), dgY, z);
      g.add(b);
    }
  }

  return g;
}

// ---------------------------------------------------------------------------
// Imperial Bronze Incense Cauldron (鎏金铜鼎香炉)
// ---------------------------------------------------------------------------
function createIncenseCauldron(mats: PalaceMaterials): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.86, 0.38, 12), mats.whiteJade);
  base.position.y = 0.19;
  g.add(base);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.72, 8), mats.darkBronze);
    leg.position.set(Math.cos(a) * 0.38, 0.68, Math.sin(a) * 0.38);
    g.add(leg);
  }

  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10), mats.darkBronze);
  bowl.scale.set(1, 0.72, 1);
  bowl.position.y = 1.24;
  g.add(bowl);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.08, 8, 18), mats.gildedBronze);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.54;
  g.add(rim);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 6, 12), mats.gildedBronze);
    ear.position.set(s * 0.58, 1.72, 0);
    g.add(ear);
  }

  const ember = new THREE.Mesh(new THREE.CircleGeometry(0.42, 12), mats.lanternSilk);
  ember.rotation.x = -Math.PI / 2;
  ember.position.y = 1.56;
  g.add(ember);

  return g;
}

// ---------------------------------------------------------------------------
// 9-Story Octagonal Celestial Star Pagoda (九层八角星阁)
// ---------------------------------------------------------------------------
function buildStarPagoda(
  mats: PalaceMaterials,
  hangingLanterns: THREE.Group[]
): THREE.Group {
  const g = new THREE.Group();

  // Deep solid white-jade octagonal foundation extending into mountain rock (Y=-6.0..0.0)
  const rockAnchor = new THREE.Mesh(
    new THREE.CylinderGeometry(6.6, 7.6, 6.2, 8),
    mats.whiteJade
  );
  rockAnchor.rotation.y = Math.PI / 8;
  rockAnchor.position.y = -3.1;
  g.add(rockAnchor);

  // Two-tier octagonal Sumeru plinth (Y = 0..2.65)
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.5, 1.45, 8), mats.whiteJade);
  tier1.rotation.y = Math.PI / 8;
  tier1.position.y = 0.72;
  tier1.receiveShadow = true;
  tier1.castShadow = true;
  g.add(tier1);

  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.4, 1.2, 8), mats.whiteJade);
  tier2.rotation.y = Math.PI / 8;
  tier2.position.y = 2.04;
  tier2.receiveShadow = true;
  tier2.castShadow = true;
  g.add(tier2);

  // Octagonal white-jade balustrade on tier 1 rim
  for (let s = 0; s < 8; s++) {
    const a0 = (s / 8) * Math.PI * 2 + Math.PI / 8;
    const a1 = ((s + 1) / 8) * Math.PI * 2 + Math.PI / 8;
    addBalustradeRun(
      g,
      Math.cos(a0) * 5.85,
      Math.sin(a0) * 5.85,
      Math.cos(a1) * 5.85,
      Math.sin(a1) * 5.85,
      1.45,
      mats,
      2.4
    );
  }

  // 9 Graceful Tapering Octagonal Stories (九层星阁: Y = 2.65 up to Y = 26.5)
  let curY = 2.65;
  for (let level = 0; level < 9; level++) {
    const t = level / 8;
    const coreR = THREE.MathUtils.lerp(3.85, 1.55, t);
    const storyH = THREE.MathUtils.lerp(2.75, 1.75, t);
    const eaveR = coreR * 1.48;
    const roofH = THREE.MathUtils.lerp(1.42, 1.05, t);

    // Glowing octagonal sanctuary wall core
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(coreR * 0.92, coreR * 0.94, storyH, 8),
      mats.latticeWindow
    );
    wall.rotation.y = Math.PI / 8;
    wall.position.y = curY + storyH * 0.5;
    wall.castShadow = true;
    g.add(wall);

    // 8 vermilion corner columns around story
    const colGeo = new THREE.CylinderGeometry(0.14 - t * 0.05, 0.16 - t * 0.05, storyH, 7);
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2 + Math.PI / 8;
      const col = new THREE.Mesh(colGeo, mats.vermilion);
      col.position.set(Math.cos(a) * coreR, curY + storyH * 0.5, Math.sin(a) * coreR);
      g.add(col);
    }

    // Jade gallery balcony collar at base of each story
    const balcony = new THREE.Mesh(
      new THREE.CylinderGeometry(coreR * 1.12, coreR * 1.08, 0.36, 8),
      mats.jadeBalustrade
    );
    balcony.rotation.y = Math.PI / 8;
    balcony.position.y = curY + 0.18;
    g.add(balcony);

    // Sweeping 8-corner curved glazed roof (alternating subtle celadon accent on tiers 3 & 6)
    const roofMat = level === 3 || level === 6 ? mats.celadonJade : mats.glazedGold;
    const topR = level === 8 ? 0.16 : coreR * 0.78;
    const roof = createCurvedPolygonRoof(
      8,
      eaveR,
      topR,
      level === 8 ? roofH * 1.55 : roofH,
      0.46 - t * 0.16,
      roofMat,
      mats.gildedBronze,
      mats.vermilion
    );
    roof.position.y = curY + storyH - 0.12;
    g.add(roof);

    // Hanging tiny palace lanterns on alternate stories
    if (level === 0 || level === 4 || level === 8) {
      for (let s = 0; s < 8; s += 2) {
        const a = (s / 8) * Math.PI * 2 + Math.PI / 8;
        const lantern = createPalaceLantern(mats, 0.55 - t * 0.18);
        lantern.position.set(
          Math.cos(a) * (eaveR * 0.94),
          curY + storyH + 0.12,
          Math.sin(a) * (eaveR * 0.94)
        );
        g.add(lantern);
        hangingLanterns.push(lantern);
      }
    }

    curY += storyH + (level === 8 ? roofH * 1.45 : roofH * 0.25);
  }

  // Tall Gilded Bronze Celestial Spire Finial (鎏金宝刹: ~3.8 units tall)
  const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 0.65, 10), mats.gildedBronze);
  spireBase.position.y = curY + 0.2;
  g.add(spireBase);

  const spireShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, 3.4, 8), mats.gildedBronze);
  spireShaft.position.y = curY + 2.0;
  g.add(spireShaft);

  for (let d = 0; d < 5; d++) {
    const disc = new THREE.Mesh(
      new THREE.TorusGeometry(0.46 - d * 0.06, 0.055, 6, 14),
      mats.gildedBronze
    );
    disc.rotation.x = Math.PI / 2;
    disc.position.y = curY + 0.95 + d * 0.42;
    g.add(disc);
  }

  const starPearl = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mats.lanternSilk);
  starPearl.position.y = curY + 3.8;
  g.add(starPearl);

  return g;
}

// ---------------------------------------------------------------------------
// Monumental South Heaven Gate (南天牌坊巨门 + 汉白玉华表)
// ---------------------------------------------------------------------------
function buildSouthHeavenGate(
  mats: PalaceMaterials,
  plaqueGateTex: THREE.CanvasTexture,
  hangingLanterns: THREE.Group[]
): THREE.Group {
  const g = new THREE.Group();

  // Broad white-jade gate terrace plaza (Y = 0.0 local => -6.5 world; plinth embedded down to -6.5 local)
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(22.5, 6.2, 12.6), mats.whiteJade);
  plaza.position.set(0, -3.1, 0);
  plaza.receiveShadow = true;
  plaza.castShadow = true;
  g.add(plaza);

  const paving = new THREE.Mesh(new THREE.BoxGeometry(22.1, 0.12, 12.2), mats.courtyardStone);
  paving.position.set(0, 0.04, 0);
  paving.receiveShadow = true;
  g.add(paving);

  // Cloud-descending foreground ceremonial staircase plunging south into the rolling cloud sea
  const cloudStairs = createImperialStairway(8.8, 5.2, 7.6, mats, true);
  cloudStairs.position.set(0, -5.2, 6.1);
  g.add(cloudStairs);

  // Side carved jade balustrades on gate terrace
  addBalustradeRun(g, -11.0, 5.9, -4.8, 5.9, 0.05, mats, 2.2);
  addBalustradeRun(g, 4.8, 5.9, 11.0, 5.9, 0.05, mats, 2.2);
  addBalustradeRun(g, -11.0, -5.9, -11.0, 5.9, 0.05, mats, 2.4);
  addBalustradeRun(g, 11.0, -5.9, 11.0, 5.9, 0.05, mats, 2.4);
  addBalustradeRun(g, -11.0, -5.9, -3.0, -5.9, 0.05, mats, 2.4);
  addBalustradeRun(g, 3.0, -5.9, 11.0, -5.9, 0.05, mats, 2.4);

  // 6 Towering Vermilion Pillars on Carved White-Jade Drum Pedestals (六柱五间冲天牌坊)
  // Wide high central arch opening so View 2 looks cleanly through portal along the jade bridge to Grand Palace!
  const pillarSpecs: Array<{ x: number; h: number; r: number }> = [
    { x: -4.2, h: 12.6, r: 0.46 },
    { x: 4.2, h: 12.6, r: 0.46 },
    { x: -7.8, h: 9.8, r: 0.38 },
    { x: 7.8, h: 9.8, r: 0.38 },
    { x: -10.5, h: 7.8, r: 0.34 },
    { x: 10.5, h: 7.8, r: 0.34 },
  ];

  for (const ps of pillarSpecs) {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.35, 2.35), mats.jadeBalustrade);
    plinth.position.set(ps.x, 0.68, 0);
    plinth.castShadow = true;
    g.add(plinth);

    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(ps.r * 0.92, ps.r, ps.h, 12),
      mats.vermilion
    );
    col.position.set(ps.x, ps.h * 0.5 + 0.4, 0);
    col.castShadow = true;
    g.add(col);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, ps.r * 1.1, 0.55, 10), mats.gildedBronze);
    cap.position.set(ps.x, ps.h + 0.65, 0);
    g.add(cap);
  }

  // Central monumental cross-architraves (clear arch height = 10.6 units!)
  const mainBeam = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.88, 0.92), mats.hexiBeam);
  mainBeam.position.set(0, 10.85, 0);
  mainBeam.castShadow = true;
  g.add(mainBeam);

  const gatePlaqueMat = new THREE.MeshStandardMaterial({
    map: plaqueGateTex,
    roughness: 0.36,
    metalness: 0.32,
  });
  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.35, 0.46), mats.gildedBronze);
  plaqueFrame.position.set(0, 11.88, 0.14);
  g.add(plaqueFrame);
  const plaqueFace = new THREE.Mesh(new THREE.PlaneGeometry(3.38, 1.18), gatePlaqueMat);
  plaqueFace.position.set(0, 11.88, 0.39);
  g.add(plaqueFace);
  const plaqueBack = plaqueFace.clone();
  plaqueBack.rotation.y = Math.PI;
  plaqueBack.position.z = -0.11;
  g.add(plaqueBack);

  // Staggered 5-Bay Sweeping Glazed-Gold Curved Paifang Roofs (五间重楼琉璃金瓦顶)
  const centerRoof = createCurvedRectRoof({
    eaveWidth: 10.4,
    eaveDepth: 3.9,
    topWidth: 6.4,
    topDepth: 0.4,
    height: 2.45,
    upturn: 0.65,
    isTopCrown: true,
    roofMat: mats.glazedGold,
    trimMat: mats.vermilion,
    goldMat: mats.gildedBronze,
  });
  centerRoof.position.set(0, 12.55, 0);
  g.add(centerRoof);

  // Flanking Inner & Outer Bay Architraves + Sweeping Roofs
  for (const s of [-1, 1]) {
    const midBeam = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.72, 0.78), mats.hexiBeam);
    midBeam.position.set(s * 6.0, 8.3, 0);
    g.add(midBeam);

    const midRoof = createCurvedRectRoof({
      eaveWidth: 4.8,
      eaveDepth: 3.1,
      topWidth: 2.8,
      topDepth: 0.35,
      height: 1.65,
      upturn: 0.48,
      isTopCrown: true,
      roofMat: mats.glazedGold,
      trimMat: mats.vermilion,
      goldMat: mats.gildedBronze,
    });
    midRoof.position.set(s * 6.0, 9.75, 0);
    g.add(midRoof);

    const outBeam = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.62, 0.68), mats.hexiBeam);
    outBeam.position.set(s * 9.15, 6.5, 0);
    g.add(outBeam);

    const outRoof = createCurvedRectRoof({
      eaveWidth: 3.6,
      eaveDepth: 2.6,
      topWidth: 2.0,
      topDepth: 0.3,
      height: 1.35,
      upturn: 0.42,
      isTopCrown: true,
      roofMat: mats.celadonJade,
      trimMat: mats.vermilion,
      goldMat: mats.gildedBronze,
    });
    outRoof.position.set(s * 9.15, 7.65, 0);
    g.add(outRoof);

    // Grand hanging vermilion palace lanterns under central & side archways
    const lMain = createPalaceLantern(mats, 1.0);
    lMain.position.set(s * 3.0, 10.55, 0.55);
    g.add(lMain);
    hangingLanterns.push(lMain);

    const lSide = createPalaceLantern(mats, 0.82);
    lSide.position.set(s * 6.0, 8.05, 0.45);
    g.add(lSide);
    hangingLanterns.push(lSide);

    // Monumental Carved Cloud-Dragon Huabiao Pillars (汉白玉盘龙华表) flanking foreground approach
    const huabiao = new THREE.Group();
    huabiao.position.set(s * 9.2, 0.0, 4.9);
    const hbBase = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 1.1, 8), mats.jadeBalustrade);
    hbBase.position.y = 0.55;
    huabiao.add(hbBase);
    const hbShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 6.2, 10), mats.whiteJade);
    hbShaft.position.y = 4.1;
    hbShaft.castShadow = true;
    huabiao.add(hbShaft);
    const cloudWing = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.48, 0.16), mats.jadeBalustrade);
    cloudWing.position.y = 6.35;
    huabiao.add(cloudWing);
    const hbCap = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.52, 0.35, 10), mats.whiteJade);
    hbCap.position.y = 7.25;
    huabiao.add(hbCap);
    const hbOrb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), mats.lanternSilk);
    hbOrb.position.y = 7.72;
    huabiao.add(hbOrb);
    g.add(huabiao);
  }

  return g;
}

// ---------------------------------------------------------------------------
// Soaring Arched White-Jade Sky-Bridge (凌空汉白玉拱桥)
// ---------------------------------------------------------------------------
function buildArchedJadeBridge(
  start: THREE.Vector3,
  end: THREE.Vector3,
  width: number,
  archRise: number,
  mats: PalaceMaterials
): THREE.Group {
  const g = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(end, start);
  const horizLen = Math.hypot(dir.x, dir.z);
  const yaw = Math.atan2(dir.x, dir.z);
  const segs = 22;

  const bridgeLocal = new THREE.Group();
  bridgeLocal.position.copy(start);
  bridgeLocal.rotation.y = yaw;

  const evalDeckY = (t: number): number =>
    THREE.MathUtils.lerp(0, end.y - start.y, t) + Math.sin(t * Math.PI) * archRise;

  const evalArchUnderY = (t: number): number => {
    const chord = THREE.MathUtils.lerp(0, end.y - start.y, t);
    const vault = Math.sin(t * Math.PI) * (archRise + 1.85) - 2.35;
    return chord + vault;
  };

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const tm = (t0 + t1) * 0.5;

    const z0 = t0 * horizLen;
    const z1 = t1 * horizLen;
    const y0 = evalDeckY(t0);
    const y1 = evalDeckY(t1);
    const segLen = Math.hypot(z1 - z0, y1 - y0);
    const pitch = Math.atan2(y1 - y0, z1 - z0);

    // Carved deck tread slab
    const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.42, segLen + 0.08), mats.courtyardStone);
    deck.position.set(0, (y0 + y1) * 0.5 - 0.16, (z0 + z1) * 0.5);
    deck.rotation.x = -pitch;
    deck.receiveShadow = true;
    deck.castShadow = true;
    bridgeLocal.add(deck);

    // Solid white-jade masonry arch spandrel fill between deck and graceful underside vault
    const underY = evalArchUnderY(tm);
    const spandrelH = Math.max(0.55, (y0 + y1) * 0.5 - underY);
    const spandrel = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.25, spandrelH, horizLen / segs + 0.12),
      mats.whiteJade
    );
    spandrel.position.set(0, (y0 + y1) * 0.5 - spandrelH * 0.5 - 0.12, tm * horizLen);
    spandrel.castShadow = true;
    spandrel.receiveShadow = true;
    bridgeLocal.add(spandrel);

    // Sculpted arch voussoir rim ribs on both outer faces (拱券石环)
    for (const s of [-1, 1]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.46, segLen + 0.14), mats.jadeBalustrade);
      rib.position.set(s * (width * 0.5 - 0.04), underY + 0.2, tm * horizLen);
      rib.rotation.x = -Math.atan2(evalArchUnderY(t1) - evalArchUnderY(t0), z1 - z0);
      bridgeLocal.add(rib);

      // Arched carved balustrade panel following bridge curve
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, segLen + 0.06), mats.jadeBalustrade);
      rail.position.set(s * (width * 0.5 - 0.12), (y0 + y1) * 0.5 + 0.36, (z0 + z1) * 0.5);
      rail.rotation.x = -pitch;
      bridgeLocal.add(rail);
    }

    // Lotus newel posts & warm glowing bridge stone lanterns at spaced intervals
    if (i % 2 === 0 || i === segs - 1) {
      const zp = z0;
      const yp = y0;
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.05, 0.26), mats.whiteJade);
        post.position.set(s * (width * 0.5 - 0.12), yp + 0.52, zp);
        bridgeLocal.add(post);

        if (i % 4 === 2) {
          // Warm glowing jade palace bridge lamp
          const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.34, 6), mats.lanternSilk);
          lamp.position.set(s * (width * 0.5 - 0.12), yp + 1.22, zp);
          bridgeLocal.add(lamp);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 6), mats.gildedBronze);
          cap.position.set(s * (width * 0.5 - 0.12), yp + 1.46, zp);
          bridgeLocal.add(cap);
        } else {
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 6), mats.whiteJade);
          cap.position.set(s * (width * 0.5 - 0.12), yp + 1.12, zp);
          bridgeLocal.add(cap);
        }
      }
    }
  }

  // Deep abutment piers anchoring both bridge ends solidly into cliff/terrace rock
  for (const [za, ya] of [
    [0.2, 0],
    [horizLen - 0.2, end.y - start.y],
  ]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 5.4, 2.2), mats.whiteJade);
    pier.position.set(0, ya - 2.7, za);
    bridgeLocal.add(pier);
  }

  g.add(bridgeLocal);
  return g;
}

// ---------------------------------------------------------------------------
// Hexagonal Corner Cloud Turret (六角重檐角楼)
// ---------------------------------------------------------------------------
function buildCornerTurret(
  mats: PalaceMaterials,
  hangingLanterns: THREE.Group[]
): THREE.Group {
  const g = new THREE.Group();

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 1.3, 6), mats.whiteJade);
  plinth.position.y = 0.65;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  g.add(plinth);

  // Story 1
  const wall1 = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.15, 3.3, 6), mats.latticeWindow);
  wall1.position.y = 2.95;
  g.add(wall1);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 3.3, 8), mats.vermilion);
    col.position.set(Math.cos(a) * 2.45, 2.95, Math.sin(a) * 2.45);
    g.add(col);
  }
  const roof1 = createCurvedPolygonRoof(6, 3.85, 2.0, 1.65, 0.52, mats.glazedGold, mats.gildedBronze, mats.vermilion);
  roof1.position.y = 4.55;
  g.add(roof1);

  // Story 2
  const wall2 = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.55, 2.25, 6), mats.latticeWindow);
  wall2.position.y = 7.05;
  g.add(wall2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 2.25, 8), mats.vermilion);
    col.position.set(Math.cos(a) * 1.78, 7.05, Math.sin(a) * 1.78);
    g.add(col);
  }
  const roof2 = createCurvedPolygonRoof(6, 3.05, 0.12, 2.25, 0.52, mats.celadonJade, mats.gildedBronze, mats.vermilion);
  roof2.position.y = 8.15;
  g.add(roof2);

  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.25, 8), mats.gildedBronze);
  finial.position.y = 10.85;
  g.add(finial);

  for (let i = 0; i < 6; i += 2) {
    const a = (i / 6) * Math.PI * 2;
    const l = createPalaceLantern(mats, 0.55);
    l.position.set(Math.cos(a) * 3.45, 4.75, Math.sin(a) * 3.45);
    g.add(l);
    hangingLanterns.push(l);
  }

  return g;
}

// ---------------------------------------------------------------------------
// Complete Celestial Kunlun Palace Architectural Complex
// ---------------------------------------------------------------------------
export function buildKunlunPalaceComplex(textures: ProceduralTexturePack): PalaceRig {
  const group = new THREE.Group();
  const mats = createPalaceMaterials(textures);
  const hangingLanterns: THREE.Group[] = [];

  // =========================================================================
  // 1. MAIN COURTYARD PLATFORM & FORECOURT APRON (anchored cleanly into Main Peak)
  // =========================================================================
  const mainCourtyardFoundation = new THREE.Mesh(
    new THREE.BoxGeometry(39.4, 7.6, 29.6),
    mats.whiteJade
  );
  mainCourtyardFoundation.position.set(0, -3.8, -2.0);
  mainCourtyardFoundation.receiveShadow = true;
  mainCourtyardFoundation.castShadow = true;
  group.add(mainCourtyardFoundation);

  const mainCourtyardPaving = new THREE.Mesh(
    new THREE.BoxGeometry(38.8, 0.14, 29.0),
    mats.courtyardStone
  );
  mainCourtyardPaving.position.set(0, 0.04, -2.0);
  mainCourtyardPaving.receiveShadow = true;
  group.add(mainCourtyardPaving);

  // Lower Forecourt Apron receiving the South Sky-Bridge at Z=21.2, Y=-4.2
  const foreApron = new THREE.Mesh(new THREE.BoxGeometry(23.0, 6.8, 10.6), mats.whiteJade);
  foreApron.position.set(0, -7.6, 16.4);
  foreApron.receiveShadow = true;
  foreApron.castShadow = true;
  group.add(foreApron);

  const forePaving = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.12, 10.2), mats.courtyardStone);
  forePaving.position.set(0, -4.18, 16.4);
  forePaving.receiveShadow = true;
  group.add(forePaving);

  // Grand Approach Stairway linking Forecourt (-4.2) up to Main Courtyard (0.0)
  const approachStair = createImperialStairway(8.6, 4.2, 6.4, mats, true);
  approachStair.position.set(0, -4.2, 12.6);
  group.add(approachStair);

  // Carved White-Jade Balustrades around Forecourt & Main Courtyard perimeters
  addBalustradeRun(gOr(group), -11.2, 21.4, -3.0, 21.4, -4.15, mats, 2.4, true, [0, 1]);
  addBalustradeRun(group, 3.0, 21.4, 11.2, 21.4, -4.15, mats, 2.4, true, [0, 1]);
  addBalustradeRun(group, -11.2, 12.6, -11.2, 21.4, -4.15, mats, 2.4, true, [-1, 0]);
  addBalustradeRun(group, 11.2, 12.6, 11.2, 21.4, -4.15, mats, 2.4, true, [1, 0]);

  // Main Courtyard perimeter balustrades (leaving openings for South stairs + West/East bridges!)
  addBalustradeRun(group, -19.4, 12.5, -4.8, 12.5, 0.05, mats, 2.6, true, [0, 1]);
  addBalustradeRun(group, 4.8, 12.5, 19.4, 12.5, 0.05, mats, 2.6, true, [0, 1]);
  addBalustradeRun(group, -19.4, 12.5, -19.4, -1.2, 0.05, mats, 2.6, true, [-1, 0]);
  addBalustradeRun(group, -19.4, -5.2, -19.4, -16.5, 0.05, mats, 2.6, true, [-1, 0]);
  addBalustradeRun(group, 19.4, 12.5, 19.4, -1.2, 0.05, mats, 2.6, true, [1, 0]);
  addBalustradeRun(group, 19.4, -5.2, 19.4, -16.5, 0.05, mats, 2.6, true, [1, 0]);
  addBalustradeRun(group, -19.4, -16.5, 19.4, -16.5, 0.05, mats, 2.8, true, [0, -1]);

  // =========================================================================
  // 2. THREE-TIERED IMPERIAL SUMERU PLINTH (汉白玉三层须弥座台基)
  // =========================================================================
  const palaceAxisZ = -2.0;
  const tiers: Array<{ w: number; d: number; yBot: number; h: number }> = [
    { w: 24.4, d: 17.8, yBot: 0.0, h: 1.5 },
    { w: 21.4, d: 15.0, yBot: 1.5, h: 1.4 },
    { w: 18.6, d: 12.4, yBot: 2.9, h: 1.3 },
  ];

  for (const tier of tiers) {
    // Lower pedestal, inset Sumeru waist (束腰), projecting upper cornice lip
    const waist = new THREE.Mesh(
      new THREE.BoxGeometry(tier.w - 0.55, tier.h * 0.52, tier.d - 0.55),
      mats.jadeBalustrade
    );
    waist.position.set(0, tier.yBot + tier.h * 0.5, palaceAxisZ);
    waist.castShadow = true;
    waist.receiveShadow = true;
    group.add(waist);

    const lipTop = new THREE.Mesh(
      new THREE.BoxGeometry(tier.w, tier.h * 0.28, tier.d),
      mats.whiteJade
    );
    lipTop.position.set(0, tier.yBot + tier.h * 0.86, palaceAxisZ);
    lipTop.castShadow = true;
    lipTop.receiveShadow = true;
    group.add(lipTop);

    const lipBot = new THREE.Mesh(
      new THREE.BoxGeometry(tier.w + 0.15, tier.h * 0.26, tier.d + 0.15),
      mats.whiteJade
    );
    lipBot.position.set(0, tier.yBot + tier.h * 0.13, palaceAxisZ);
    lipBot.receiveShadow = true;
    group.add(lipBot);

    const hw = tier.w * 0.5 - 0.22;
    const hd = tier.d * 0.5 - 0.22;
    const topY = tier.yBot + tier.h;

    // South balustrades leaving wide center opening for triple royal stairway
    addBalustradeRun(group, -hw, palaceAxisZ + hd, -4.6, palaceAxisZ + hd, topY, mats, 2.2, true, [0, 1]);
    addBalustradeRun(group, 4.6, palaceAxisZ + hd, hw, palaceAxisZ + hd, topY, mats, 2.2, true, [0, 1]);
    addBalustradeRun(group, -hw, palaceAxisZ - hd, hw, palaceAxisZ - hd, topY, mats, 2.4, true, [0, -1]);
    addBalustradeRun(group, -hw, palaceAxisZ - hd, -hw, palaceAxisZ + hd, topY, mats, 2.2, true, [-1, 0]);
    addBalustradeRun(group, hw, palaceAxisZ - hd, hw, palaceAxisZ + hd, topY, mats, 2.2, true, [1, 0]);
  }

  // Triple Imperial Stairway ascending smoothly from Courtyard (Y=0) to Grand Hall Platform (Y=4.2)
  const mainDanbiStair = createImperialStairway(8.8, 4.2, 6.2, mats, true);
  mainDanbiStair.position.set(0, 0.0, palaceAxisZ + 6.1);
  group.add(mainDanbiStair);

  // Ceremonial Bronze Incense Cauldrons & Lantern Standards flanking courtyard stairs
  for (const [cx, cy, cz] of [
    [-5.8, 0.06, 9.6],
    [5.8, 0.06, 9.6],
    [0.0, 0.06, 11.4],
    [-7.2, -4.14, 19.6],
    [7.2, -4.14, 19.6],
  ]) {
    const cauldron = createIncenseCauldron(mats);
    cauldron.position.set(cx, cy, cz);
    group.add(cauldron);
  }

  // =========================================================================
  // 3. CENTRAL GRAND CELESTIAL HALL (凌霄主殿 — Triple-Eaved Curved Roof!)
  // =========================================================================
  const grandHall = new THREE.Group();
  grandHall.position.set(0, 4.2, palaceAxisZ);

  // Story 1: Monumental Grand Sanctuary Hall (Y = 0..4.8 local => 4.2..9.0 world)
  const story1 = buildHallStory(15.2, 9.4, 4.8, 8, 5, mats);
  grandHall.add(story1);

  // Eave 1 (下檐): Wide sweeping glazed gold roof with jade trim accent
  const eave1 = createCurvedRectRoof({
    eaveWidth: 20.4,
    eaveDepth: 14.2,
    topWidth: 12.2,
    topDepth: 7.4,
    height: 3.1,
    upturn: 0.95,
    isTopCrown: false,
    roofMat: mats.glazedGold,
    trimMat: mats.vermilion,
    goldMat: mats.gildedBronze,
  });
  eave1.position.y = 4.75;
  grandHall.add(eave1);

  // Hanging Imperial Palace Lanterns under Lower Flying Eaves
  for (const [lx, lz] of [
    [-9.2, 6.2],
    [-4.6, 6.4],
    [4.6, 6.4],
    [9.2, 6.2],
    [-9.2, -6.2],
    [9.2, -6.2],
  ]) {
    const lan = createPalaceLantern(mats, 1.0);
    lan.position.set(lx, 5.05, lz);
    grandHall.add(lan);
    hangingLanterns.push(lan);
  }

  // Story 2: Imperial Second-Tier Clerestory Gallery (Y = 7.3..10.3 local => 11.5..14.5 world)
  const story2 = buildHallStory(11.6, 7.0, 3.1, 6, 4, mats);
  story2.position.y = 7.3;
  grandHall.add(story2);

  // Gilded Imperial Hall Plaque with Calligraphy mounted beneath middle eave (凌霄宝殿金匾)
  const hallPlaqueMat = new THREE.MeshStandardMaterial({
    map: textures.plaquePalace,
    roughness: 0.36,
    metalness: 0.32,
  });
  const hallPlaque = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.2, 0.28), mats.gildedBronze);
  hallPlaque.position.set(0, 9.55, 3.72);
  grandHall.add(hallPlaque);
  const hallPlaqueFace = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.04), hallPlaqueMat);
  hallPlaqueFace.position.set(0, 9.55, 3.88);
  grandHall.add(hallPlaqueFace);

  // Eave 2 (中檐): Second sweeping curved golden-and-celadon trimmed roof
  const eave2 = createCurvedRectRoof({
    eaveWidth: 16.0,
    eaveDepth: 11.0,
    topWidth: 8.8,
    topDepth: 5.4,
    height: 2.7,
    upturn: 0.88,
    isTopCrown: false,
    roofMat: mats.glazedGold,
    trimMat: mats.vermilion,
    goldMat: mats.gildedBronze,
  });
  eave2.position.y = 10.35;
  grandHall.add(eave2);

  for (const [lx, lz] of [
    [-7.3, 4.9],
    [7.3, 4.9],
    [-7.3, -4.9],
    [7.3, -4.9],
  ]) {
    const lan = createPalaceLantern(mats, 0.85);
    lan.position.set(lx, 10.6, lz);
    grandHall.add(lan);
    hangingLanterns.push(lan);
  }

  // Story 3: Crown Sky-Pavilion Clerestory (Y = 12.6..15.0 local => 16.8..19.2 world)
  const story3 = buildHallStory(8.2, 5.0, 2.45, 5, 3, mats);
  story3.position.y = 12.55;
  grandHall.add(story3);

  // Crown Eave 3 (重檐歇山金顶): Grand curved Xieshan hip-and-gable crown + Chiwen dragons + Lotus Spire
  const eave3 = createCurvedRectRoof({
    eaveWidth: 12.6,
    eaveDepth: 8.8,
    topWidth: 5.8,
    topDepth: 0.38,
    height: 4.15,
    upturn: 0.92,
    isTopCrown: true,
    roofMat: mats.glazedGold,
    trimMat: mats.vermilion,
    goldMat: mats.gildedBronze,
  });
  eave3.position.y = 14.95;
  grandHall.add(eave3);

  group.add(grandHall);

  // =========================================================================
  // 4. SYMMETRICAL FLANKING SIDE PAVILIONS, CORRIDORS & CORNER TURRETS
  // =========================================================================
  for (const side of [-1, 1]) {
    const sidePav = new THREE.Group();
    sidePav.position.set(side * 14.6, 0.0, 4.2);
    sidePav.rotation.y = -side * (Math.PI / 2);

    const pBase = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.25, 5.6), mats.whiteJade);
    pBase.position.y = 0.62;
    pBase.castShadow = true;
    pBase.receiveShadow = true;
    sidePav.add(pBase);

    const s1 = buildHallStory(7.6, 4.4, 3.4, 5, 3, mats);
    s1.position.y = 1.25;
    sidePav.add(s1);

    const r1 = createCurvedRectRoof({
      eaveWidth: 10.4,
      eaveDepth: 6.8,
      topWidth: 5.8,
      topDepth: 3.2,
      height: 1.9,
      upturn: 0.62,
      isTopCrown: false,
      roofMat: mats.glazedGold,
      trimMat: mats.vermilion,
      goldMat: mats.gildedBronze,
    });
    r1.position.y = 4.6;
    sidePav.add(r1);

    const s2 = buildHallStory(5.2, 3.0, 1.9, 4, 2, mats);
    s2.position.y = 6.2;
    sidePav.add(s2);

    const r2 = createCurvedRectRoof({
      eaveWidth: 7.6,
      eaveDepth: 5.0,
      topWidth: 3.6,
      topDepth: 0.3,
      height: 2.3,
      upturn: 0.56,
      isTopCrown: true,
      roofMat: mats.glazedGold,
      trimMat: mats.vermilion,
      goldMat: mats.gildedBronze,
    });
    r2.position.y = 8.05;
    sidePav.add(r2);

    for (const lx of [-4.4, 4.4]) {
      const l = createPalaceLantern(mats, 0.72);
      l.position.set(lx, 4.85, 3.0);
      sidePav.add(l);
      hangingLanterns.push(l);
    }

    group.add(sidePav);

    // Hexagonal Corner Cloud-Viewing Turrets (角楼) on rear courtyard corners
    const turret = buildCornerTurret(mats, hangingLanterns);
    turret.position.set(side * 16.0, 0.0, -13.2);
    group.add(turret);

    // Covered Imperial Rear-Flank Corridors (朱红游廊) connecting North turrets cleanly
    const corrLen = 10.5;
    const corridor = new THREE.Group();
    corridor.position.set(side * 8.4, 0.0, -13.6);
    const cPlinth = new THREE.Mesh(new THREE.BoxGeometry(corrLen, 0.7, 2.6), mats.whiteJade);
    cPlinth.position.y = 0.35;
    corridor.add(cPlinth);
    for (let k = -2; k <= 2; k++) {
      for (const cz of [-0.95, 0.95]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.75, 7), mats.vermilion);
        col.position.set(k * 2.1, 2.05, cz);
        corridor.add(col);
      }
    }
    const cRoof = createCurvedRectRoof({
      eaveWidth: corrLen + 1.2,
      eaveDepth: 3.6,
      topWidth: corrLen - 0.6,
      topDepth: 0.25,
      height: 1.15,
      upturn: 0.25,
      isTopCrown: false,
      roofMat: mats.celadonJade,
      trimMat: mats.vermilion,
      goldMat: mats.gildedBronze,
    });
    cRoof.position.y = 3.4;
    corridor.add(cRoof);
    group.add(corridor);
  }

  // =========================================================================
  // 5. TWIN 9-STORY OCTAGONAL CELESTIAL STAR PAGODAS (东西九层星阁)
  // =========================================================================
  const westPagoda = buildStarPagoda(mats, hangingLanterns);
  westPagoda.position.set(-39.0, -3.5, -4.0);
  group.add(westPagoda);

  const eastPagoda = buildStarPagoda(mats, hangingLanterns);
  eastPagoda.position.set(39.0, -3.5, -4.0);
  group.add(eastPagoda);

  // =========================================================================
  // 6. MONUMENTAL SOUTH HEAVEN GATE (南天牌坊巨门)
  // =========================================================================
  const southGate = buildSouthHeavenGate(mats, textures.plaqueGate, hangingLanterns);
  southGate.position.set(0, -6.5, 43.5);
  group.add(southGate);

  // =========================================================================
  // 7. THREE SOARING ARCHED WHITE-JADE SKY-BRIDGES (凌空汉白玉拱桥)
  // =========================================================================
  // South Grand Bridge: connects South Heaven Gate Plaza (Z=38.0, Y=-6.5) to Forecourt (Z=20.8, Y=-4.2)
  const southBridge = buildArchedJadeBridge(
    new THREE.Vector3(0, -6.5, 38.0),
    new THREE.Vector3(0, -4.2, 20.8),
    5.4,
    2.4,
    mats
  );
  group.add(southBridge);

  // Sculpted Bridge-Head Gate Lantern Piers cleanly anchoring North & South bridge entrances
  for (const [bz, by] of [
    [21.1, -4.18],
    [37.7, -6.48],
  ]) {
    for (const s of [-1, 1]) {
      const pier = new THREE.Group();
      pier.position.set(s * 2.95, by, bz);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.75, 0.66), mats.jadeBalustrade);
      base.position.y = 0.88;
      base.castShadow = true;
      pier.add(base);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.54, 6), mats.lanternSilk);
      lamp.position.y = 2.04;
      pier.add(lamp);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.28, 6), mats.gildedBronze);
      cap.position.y = 2.44;
      pier.add(cap);
      group.add(pier);
    }
  }

  // West Sky-Bridge: connects Main Courtyard West Edge (-19.2, 0.0, -3.2) to West Star Pagoda (-33.0, -2.1, -4.0)
  const westBridge = buildArchedJadeBridge(
    new THREE.Vector3(-19.2, -0.05, -3.2),
    new THREE.Vector3(-33.2, -2.05, -4.0),
    3.6,
    1.85,
    mats
  );
  group.add(westBridge);

  // East Sky-Bridge: connects Main Courtyard East Edge (+19.2, 0.0, -3.2) to East Star Pagoda (+33.2, -2.05, -4.0)
  const eastBridge = buildArchedJadeBridge(
    new THREE.Vector3(19.2, -0.05, -3.2),
    new THREE.Vector3(33.2, -2.05, -4.0),
    3.6,
    1.85,
    mats
  );
  group.add(eastBridge);

  // Distant Cliffside Viewing Pavilion perched gracefully on Northwest Sentinel Spire ledge
  const cliffPav = buildCornerTurret(mats, hangingLanterns);
  cliffPav.scale.setScalar(0.62);
  cliffPav.position.set(-50.5, 11.2, -46.5);
  group.add(cliffPav);

  // Update dynamic lantern sway & emissive sanctuary glow
  const update = (
    time: number,
    windowEmissive: number,
    lanternEmissive: number,
    resonance: number
  ) => {
    const pulse = 1.0 + Math.sin(time * 2.2) * 0.04;
    mats.latticeWindow.emissiveIntensity = windowEmissive * pulse + resonance * 0.65;
    mats.lanternSilk.emissiveIntensity = lanternEmissive * (0.96 + 0.06 * Math.sin(time * 3.1)) + resonance * 0.85;

    for (let i = 0; i < hangingLanterns.length; i++) {
      const lan = hangingLanterns[i];
      lan.rotation.z = Math.sin(time * 1.4 + i * 0.7) * 0.055;
      lan.rotation.x = Math.cos(time * 1.1 + i * 1.1) * 0.035;
    }
  };

  return { group, materials: mats, hangingLanterns, update };
}

function gOr(group: THREE.Group): THREE.Group {
  return group;
}
