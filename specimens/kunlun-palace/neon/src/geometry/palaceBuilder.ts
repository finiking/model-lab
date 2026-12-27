import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PalaceTextureLibrary } from '../textures';

export interface PalaceBuildResult {
  group: THREE.Group;
  windowEmissiveMaterial: THREE.MeshStandardMaterial;
  lanternEmissiveMaterial: THREE.MeshStandardMaterial;
  goldTrimMaterial: THREE.MeshStandardMaterial;
  goldRoofMaterial: THREE.MeshStandardMaterial;
  jadeRoofMaterial: THREE.MeshStandardMaterial;
  whiteJadeMaterial: THREE.MeshStandardMaterial;
  lanternGlowSprites: THREE.Sprite[];
  boundingBoxes: THREE.Box3[];
}

interface SharedMaterials {
  goldRoof: THREE.MeshStandardMaterial;
  jadeRoof: THREE.MeshStandardMaterial;
  goldTrim: THREE.MeshStandardMaterial;
  bronzeDark: THREE.MeshStandardMaterial;
  whiteJade: THREE.MeshStandardMaterial;
  jadePaving: THREE.MeshStandardMaterial;
  vermilion: THREE.MeshStandardMaterial;
  architrave: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  lanternSilk: THREE.MeshStandardMaterial;
  plaqueMain: THREE.MeshStandardMaterial;
  plaqueGate: THREE.MeshStandardMaterial;
  softGlowTex: THREE.Texture;
}

/**
 * Computes roof surface height and outward flare for an authentic concave
 * Chinese Xieshan / Wudian roof with upturned flying eaves (举折 + 飞檐翘角).
 */
function evalChineseRoofPoint(
  u: number,
  v: number,
  width: number,
  depth: number,
  height: number,
  ridgeHalfRatio: number,
  flareUp: number,
  flareOut: number
): THREE.Vector3 {
  const au = Math.abs(u);
  const av = Math.abs(v);
  const dx = Math.max(0, au - ridgeHalfRatio) / Math.max(0.001, 1 - ridgeHalfRatio);
  const dz = av;
  const s = Math.min(1, Math.max(dx, dz));

  // Concave catenary roof curve (举折)
  const baseY = height * Math.pow(1 - s, 1.5);

  // Corner upturned flying eaves (翼角起翘)
  const corner = Math.pow(au, 2.7) * Math.pow(av, 2.7);
  const edgeSweep = Math.pow(s, 3.0) * 0.12 * flareUp;
  const y = baseY + flareUp * corner + edgeSweep;

  const radialFlare = 1.0 + flareOut * Math.pow(s, 2.2) * (0.35 + 0.65 * corner);
  const x = u * (width * 0.5) * radialFlare;
  const z = v * (depth * 0.5) * radialFlare;

  return new THREE.Vector3(x, y, z);
}

/**
 * Builds a high-craft parametric curved Chinese hip-and-gable roof with:
 * - Concave tile slopes & upturned corner flying eaves
 * - Solid dark-wood eave soffit underside (zero thin backface gaps)
 * - Main gilded ridge (正脊), twin Chiwen dragon finials (鸱吻), 4 curved hip ridges (垂脊),
 *   marching miniature roof beasts (脊兽), and dangling glowing silk palace lanterns.
 */
function createCurvedChineseRoof(
  mats: SharedMaterials,
  opts: {
    width: number;
    depth: number;
    height: number;
    ridgeHalfRatio?: number;
    flareUp?: number;
    flareOut?: number;
    roofMat?: THREE.Material;
    includeBeasts?: boolean;
    includeLanterns?: boolean;
    lanternGlows?: THREE.Sprite[];
    isSkirt?: boolean;
  }
): THREE.Group {
  const {
    width,
    depth,
    height,
    ridgeHalfRatio = Math.max(0.12, (width - depth * 0.72) / Math.max(width, 0.1)),
    flareUp = Math.min(width, depth) * 0.11,
    flareOut = 0.085,
    roofMat = mats.goldRoof,
    includeBeasts = true,
    includeLanterns = true,
    lanternGlows,
    isSkirt = false,
  } = opts;

  const group = new THREE.Group();
  const segU = 26;
  const segV = 22;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const tileScaleU = Math.max(2, Math.round(width / 2.2));
  const tileScaleV = Math.max(2, Math.round(depth / 2.4));

  for (let iv = 0; iv <= segV; iv++) {
    const v = (iv / segV) * 2 - 1;
    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * 2 - 1;
      const p = evalChineseRoofPoint(u, v, width, depth, height, ridgeHalfRatio, flareUp, flareOut);
      positions.push(p.x, p.y, p.z);
      uvs.push((iu / segU) * tileScaleU, (iv / segV) * tileScaleV);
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

  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roofGeo.setIndex(indices);
  roofGeo.computeVertexNormals();

  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Under-eave timber soffit shell (offset slightly below roof slope) so upward views look solid
  const soffitGeo = roofGeo.clone();
  const sPos = soffitGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    sPos.setY(i, sPos.getY(i) - 0.24);
  }
  // Flip triangle winding for underside visibility
  const sIdx = soffitGeo.index!;
  for (let i = 0; i < sIdx.count; i += 3) {
    const tmp = sIdx.getX(i + 1);
    sIdx.setX(i + 1, sIdx.getX(i + 2));
    sIdx.setX(i + 2, tmp);
  }
  soffitGeo.computeVertexNormals();
  const soffitMesh = new THREE.Mesh(soffitGeo, mats.darkTimber);
  group.add(soffitMesh);

  // Golden fascia trim around the eave perimeter
  const rimPts: THREE.Vector3[] = [];
  const perimeterSamples = 14;
  for (let i = 0; i < perimeterSamples; i++) {
    const t = (i / perimeterSamples) * 2 - 1;
    rimPts.push(evalChineseRoofPoint(t, 1, width, depth, height, ridgeHalfRatio, flareUp, flareOut));
  }
  for (let i = 0; i < perimeterSamples; i++) {
    const t = 1 - (i / perimeterSamples) * 2;
    rimPts.push(evalChineseRoofPoint(1, t, width, depth, height, ridgeHalfRatio, flareUp, flareOut));
  }
  for (let i = 0; i < perimeterSamples; i++) {
    const t = 1 - (i / perimeterSamples) * 2;
    rimPts.push(evalChineseRoofPoint(t, -1, width, depth, height, ridgeHalfRatio, flareUp, flareOut));
  }
  for (let i = 0; i < perimeterSamples; i++) {
    const t = (i / perimeterSamples) * 2 - 1;
    rimPts.push(evalChineseRoofPoint(-1, t, width, depth, height, ridgeHalfRatio, flareUp, flareOut));
  }
  const rimCurve = new THREE.CatmullRomCurve3(rimPts, true);
  const rimTube = new THREE.Mesh(
    new THREE.TubeGeometry(rimCurve, 64, 0.14, 6, true),
    mats.goldTrim
  );
  rimTube.position.y = -0.06;
  group.add(rimTube);

  // Main gilded horizontal ridge (正脊) + Twin Chiwen dragon finials (鸱吻) for top roofs
  const ridgeHalfX = width * 0.5 * ridgeHalfRatio;
  if (!isSkirt) {
    const mainRidge = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(1.2, ridgeHalfX * 2 + 0.5), 0.52, 0.42),
      mats.goldTrim
    );
    mainRidge.position.set(0, height + 0.18, 0);
    mainRidge.castShadow = true;
    group.add(mainRidge);

    // Ornate central lotus jewel along main ridge
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), mats.goldTrim);
    jewel.scale.set(1.0, 1.5, 1.0);
    jewel.position.set(0, height + 0.72, 0);
    group.add(jewel);

    // Twin Chiwen dragon-tail finials curving proudly inward at ridge ends
    for (const sign of [-1, 1]) {
      const chiwen = new THREE.Group();
      const bodyCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(sign * 0.25, 0.55, 0),
        new THREE.Vector3(sign * 0.12, 1.15, 0),
        new THREE.Vector3(-sign * 0.18, 1.48, 0),
      ]);
      const chiwenMesh = new THREE.Mesh(
        new THREE.TubeGeometry(bodyCurve, 10, 0.22, 6, false),
        mats.goldTrim
      );
      chiwen.add(chiwenMesh);
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.6, 5), mats.goldTrim);
      crest.position.set(-sign * 0.2, 1.56, 0);
      crest.rotation.z = sign * 0.45;
      chiwen.add(crest);
      chiwen.position.set(sign * ridgeHalfX, height + 0.25, 0);
      group.add(chiwen);
    }
  }

  // 4 Sweeping Curved Hip Ridges (垂脊) + Marching Imperial Roof Beasts (脊兽) + Corner Lanterns
  const corners: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];

  for (const [su, sv] of corners) {
    const hipPts: THREE.Vector3[] = [];
    const steps = 10;
    const startT = isSkirt ? 0.35 : 0.0;
    for (let i = 0; i <= steps; i++) {
      const t = THREE.MathUtils.lerp(startT, 1.0, i / steps);
      const u = su * THREE.MathUtils.lerp(ridgeHalfRatio, 1.0, t);
      const v = sv * t;
      const p = evalChineseRoofPoint(u, v, width, depth, height, ridgeHalfRatio, flareUp, flareOut);
      p.y += 0.14;
      hipPts.push(p);
    }
    const hipCurve = new THREE.CatmullRomCurve3(hipPts);
    const hipMesh = new THREE.Mesh(
      new THREE.TubeGeometry(hipCurve, 14, 0.17, 6, false),
      mats.goldTrim
    );
    hipMesh.castShadow = true;
    group.add(hipMesh);

    // Upturned flying eave tip finial
    const tip = hipPts[hipPts.length - 1];
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.65, 5), mats.goldTrim);
    finial.position.set(tip.x, tip.y + 0.26, tip.z);
    finial.rotation.z = -su * 0.36;
    finial.rotation.x = sv * 0.36;
    group.add(finial);

    // Marching miniature roof beasts near upturned corner tips
    if (includeBeasts) {
      const beastFracs = [0.68, 0.76, 0.84, 0.91];
      for (let bi = 0; bi < beastFracs.length; bi++) {
        const bp = hipCurve.getPoint(beastFracs[bi]);
        const bScale = 0.16 + bi * 0.025;
        const beast = new THREE.Mesh(
          new THREE.BoxGeometry(bScale * 0.85, bScale * 1.45, bScale * 0.85),
          mats.goldTrim
        );
        beast.position.set(bp.x, bp.y + bScale * 0.85, bp.z);
        group.add(beast);
      }
    }

    // Dangling warm vermilion palace silk lantern under every upturned eave corner
    if (includeLanterns) {
      const lantern = createPalaceLantern(mats, 0.72, lanternGlows);
      lantern.position.set(tip.x * 0.96, tip.y - 0.55, tip.z * 0.96);
      group.add(lantern);
    }
  }

  return group;
}

/**
 * Builds an octagonal curved Chinese pagoda roof (八角飞檐攒尖顶/腰檐)
 * with 8 concave curved facets, 8 upturned golden corner ribs, and corner lanterns.
 */
function createOctagonalCurvedRoof(
  mats: SharedMaterials,
  opts: {
    radiusBottom: number;
    radiusTop: number;
    height: number;
    flareUp: number;
    roofMat?: THREE.Material;
    includeLanterns?: boolean;
    lanternGlows?: THREE.Sprite[];
    isCap?: boolean;
  }
): THREE.Group {
  const {
    radiusBottom,
    radiusTop,
    height,
    flareUp,
    roofMat = mats.goldRoof,
    includeLanterns = false,
    lanternGlows,
    isCap = false,
  } = opts;

  const group = new THREE.Group();
  const sides = 8;
  const segS = 8;
  const segT = 4;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let baseVert = 0;

  for (let side = 0; side < sides; side++) {
    const a0 = (side / sides) * Math.PI * 2 + Math.PI / 8;
    const a1 = ((side + 1) / sides) * Math.PI * 2 + Math.PI / 8;

    const evalOctPoint = (s: number, t: number): THREE.Vector3 => {
      // s: 0 at top ridge, 1 at outer eave; t: -1..1 across facet edge-to-edge
      const rLinear = THREE.MathUtils.lerp(radiusTop, radiusBottom, s);
      const uFrac = (t + 1) * 0.5;
      const x0 = Math.cos(a0) * rLinear;
      const z0 = Math.sin(a0) * rLinear;
      const x1 = Math.cos(a1) * rLinear;
      const z1 = Math.sin(a1) * rLinear;

      const cornerBoost = Math.pow(Math.abs(t), 2.3) * Math.pow(s, 2.3);
      const flareScale = 1.0 + 0.13 * cornerBoost + 0.04 * Math.pow(s, 2.0);
      const x = THREE.MathUtils.lerp(x0, x1, uFrac) * flareScale;
      const z = THREE.MathUtils.lerp(z0, z1, uFrac) * flareScale;
      const y = height * Math.pow(1 - s, 1.52) + flareUp * cornerBoost + 0.1 * flareUp * Math.pow(s, 3.0);
      return new THREE.Vector3(x, y, z);
    };

    for (let is = 0; is <= segS; is++) {
      const s = is / segS;
      for (let it = 0; it <= segT; it++) {
        const t = (it / segT) * 2 - 1;
        const p = evalOctPoint(s, t);
        positions.push(p.x, p.y, p.z);
        uvs.push((it / segT) * 2.2, s * 2.4);
      }
    }

    for (let is = 0; is < segS; is++) {
      for (let it = 0; it < segT; it++) {
        const a = baseVert + is * (segT + 1) + it;
        const b = a + 1;
        const c = baseVert + (is + 1) * (segT + 1) + it;
        const d = c + 1;
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }
    baseVert += (segS + 1) * (segT + 1);

    // Sculpted golden rib along each of the 8 octagonal ridges
    const ribPts: THREE.Vector3[] = [];
    for (let is = 0; is <= 6; is++) {
      const s = is / 6;
      const p = evalOctPoint(s, -1);
      p.y += 0.11;
      ribPts.push(p);
    }
    const ribCurve = new THREE.CatmullRomCurve3(ribPts);
    const rib = new THREE.Mesh(
      new THREE.TubeGeometry(ribCurve, 8, 0.11, 5, false),
      mats.goldTrim
    );
    group.add(rib);

    const tip = ribPts[ribPts.length - 1];
    const upturn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 4), mats.goldTrim);
    upturn.position.set(tip.x, tip.y + 0.18, tip.z);
    group.add(upturn);

    if (includeLanterns) {
      const l = createPalaceLantern(mats, 0.45, lanternGlows);
      l.position.set(tip.x * 0.96, tip.y - 0.36, tip.z * 0.96);
      group.add(l);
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

  // Solid soffit underside disk
  const soffit = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusTop * 0.96, radiusBottom * 0.98, 0.22, 8),
    mats.darkTimber
  );
  soffit.rotation.y = Math.PI / 8;
  soffit.position.y = 0.05;
  group.add(soffit);

  // Tall gilded celestial finial spire (塔刹) for topmost roof cap
  if (isCap) {
    const spire = new THREE.Group();
    const baseLotus = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.72, 0.65, 8), mats.goldTrim);
    baseLotus.position.y = height + 0.3;
    spire.add(baseLotus);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 4.4, 8), mats.goldTrim);
    mast.position.y = height + 2.55;
    spire.add(mast);

    // 5 traditional sacred pagoda相轮 rings
    for (let r = 0; r < 5; r++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.46 - r * 0.06, 0.06, 6, 14),
        mats.goldTrim
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = height + 1.35 + r * 0.45;
      spire.add(ring);
    }

    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mats.goldTrim);
    orb.position.y = height + 4.8;
    spire.add(orb);
    group.add(spire);
  }

  return group;
}

/**
 * Creates a hexagonal glowing vermilion & gold palace silk lantern (宫灯).
 */
function createPalaceLantern(
  mats: SharedMaterials,
  scale = 1.0,
  lanternGlows?: THREE.Sprite[]
): THREE.Group {
  const g = new THREE.Group();

  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 5), mats.goldTrim);
  cord.position.y = 0.26;
  g.add(cord);

  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.14, 6), mats.goldTrim);
  capTop.position.y = -0.02;
  g.add(capTop);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.62, 6), mats.lanternSilk);
  body.position.y = -0.36;
  g.add(body);

  const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.16, 0.12, 6), mats.goldTrim);
  capBot.position.y = -0.7;
  g.add(capBot);

  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.38, 5), mats.vermilion);
  tassel.rotation.x = Math.PI;
  tassel.position.y = -0.94;
  g.add(tassel);

  if (lanternGlows) {
    const spriteMat = new THREE.SpriteMaterial({
      map: mats.softGlowTex,
      color: 0xffb752,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glow = new THREE.Sprite(spriteMat);
    glow.position.y = -0.36;
    glow.scale.set(2.4, 2.4, 1);
    g.add(glow);
    lanternGlows.push(glow);
  }

  g.scale.setScalar(scale);
  return g;
}

/**
 * Builds sculpted multi-tiered DouGong corbel bracket bands (斗拱 + 和玺彩画额枋)
 * beneath any rectangular cornice.
 */
function createDouGongBand(
  mats: SharedMaterials,
  width: number,
  depth: number,
  yBase: number,
  scale = 1.0
): THREE.Group {
  const g = new THREE.Group();
  const h = 1.05 * scale;

  // Main painted Hexi architrave beam box
  const beam = new THREE.Mesh(new THREE.BoxGeometry(width, h, depth), mats.architrave);
  beam.position.y = yBase + h * 0.5;
  beam.castShadow = true;
  g.add(beam);

  // Cantilevered stepped upper eave frieze
  const upperFrieze = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.7 * scale, 0.34 * scale, depth + 0.7 * scale),
    mats.darkTimber
  );
  upperFrieze.position.y = yBase + h + 0.14 * scale;
  g.add(upperFrieze);

  // Sculptural stepped DouGong bracket blocks along all 4 sides
  const spacing = 1.35 * scale;
  const bracketGeo = new THREE.BoxGeometry(0.32 * scale, 0.54 * scale, 0.62 * scale);
  const goldCapGeo = new THREE.BoxGeometry(0.42 * scale, 0.16 * scale, 0.74 * scale);

  const countX = Math.max(2, Math.floor(width / spacing));
  for (let i = 0; i <= countX; i++) {
    const x = -width * 0.5 + (i / countX) * width;
    for (const sz of [-1, 1]) {
      const z = sz * (depth * 0.5 + 0.22 * scale);
      const b = new THREE.Mesh(bracketGeo, mats.architrave);
      b.position.set(x, yBase + h * 0.72, z);
      g.add(b);
      const c = new THREE.Mesh(goldCapGeo, mats.goldTrim);
      c.position.set(x, yBase + h + 0.04 * scale, z + sz * 0.08 * scale);
      g.add(c);
    }
  }

  const countZ = Math.max(2, Math.floor(depth / spacing));
  for (let i = 1; i < countZ; i++) {
    const z = -depth * 0.5 + (i / countZ) * depth;
    for (const sx of [-1, 1]) {
      const x = sx * (width * 0.5 + 0.22 * scale);
      const b = new THREE.Mesh(bracketGeo, mats.architrave);
      b.rotation.y = Math.PI / 2;
      b.position.set(x, yBase + h * 0.72, z);
      g.add(b);
      const c = new THREE.Mesh(goldCapGeo, mats.goldTrim);
      c.rotation.y = Math.PI / 2;
      c.position.set(x + sx * 0.08 * scale, yBase + h + 0.04 * scale, z);
      g.add(c);
    }
  }

  return g;
}

/**
 * Builds a carved white-jade balustrade run with lotus-finial posts (汉白玉云纹石栏).
 */
function createJadeBalustradeRun(
  mats: SharedMaterials,
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  postSpacing = 2.6,
  height = 1.05
): THREE.Group {
  const g = new THREE.Group();
  const delta = p1.clone().sub(p0);
  const len = delta.length();
  if (len < 0.2) return g;

  const mid = p0.clone().add(p1).multiplyScalar(0.5);
  const yaw = Math.atan2(delta.x, delta.z);
  const horizLen = Math.hypot(delta.x, delta.z);
  const pitch = -Math.atan2(delta.y, Math.max(0.001, horizLen));

  const runGroup = new THREE.Group();
  runGroup.position.copy(mid);
  runGroup.rotation.order = 'YXZ';
  runGroup.rotation.y = yaw;
  runGroup.rotation.x = pitch;

  // Lower plinth curb, carved cloud panel, and top handrail
  const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, len), mats.whiteJade);
  curb.position.y = 0.1;
  runGroup.add(curb);

  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.16, height * 0.62, len), mats.whiteJade);
  panel.position.y = height * 0.48;
  panel.castShadow = true;
  panel.receiveShadow = true;
  runGroup.add(panel);

  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, len), mats.whiteJade);
  rail.position.y = height * 0.86;
  runGroup.add(rail);
  g.add(runGroup);

  // Vertical lotus-bud posts (望柱) strictly vertical in world space
  const posts = Math.max(1, Math.round(len / postSpacing));
  const postGeo = new THREE.BoxGeometry(0.32, height * 1.15, 0.32);
  const finialGeo = new THREE.OctahedronGeometry(0.19, 0);
  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    const pos = p0.clone().lerp(p1, t);
    const post = new THREE.Mesh(postGeo, mats.whiteJade);
    post.position.set(pos.x, pos.y + height * 0.56, pos.z);
    post.castShadow = true;
    g.add(post);

    const finial = new THREE.Mesh(finialGeo, mats.whiteJade);
    finial.scale.set(0.95, 1.4, 0.95);
    finial.position.set(pos.x, pos.y + height * 1.24, pos.z);
    g.add(finial);
  }

  return g;
}

/**
 * Builds an authentic white-jade Sumeru terrace tier (汉白玉须弥座台基)
 * with recessed waist molding, dragon-head water spouts (螭首), paved top,
 * and perimeter balustrades leaving clean openings for staircases.
 */
function createSumeruTerraceTier(
  mats: SharedMaterials,
  opts: {
    width: number;
    depth: number;
    height: number;
    yBottom: number;
    centerZ?: number;
    southOpeningHalfWidth?: number;
    eastWestOpeningHalfWidth?: number;
    northOpeningHalfWidth?: number;
  }
): THREE.Group {
  const {
    width,
    depth,
    height,
    yBottom,
    centerZ = 0,
    southOpeningHalfWidth = 0,
    eastWestOpeningHalfWidth = 0,
    northOpeningHalfWidth = 0,
  } = opts;

  const g = new THREE.Group();
  const yTop = yBottom + height;

  // Bottom stepped plinth (下枋)
  const botH = height * 0.24;
  const bot = new THREE.Mesh(new THREE.BoxGeometry(width + 0.7, botH, depth + 0.7), mats.whiteJade);
  bot.position.set(0, yBottom + botH * 0.5, centerZ);
  bot.receiveShadow = true;
  bot.castShadow = true;
  g.add(bot);

  // Recessed Sumeru waist (束腰)
  const midH = height * 0.52;
  const mid = new THREE.Mesh(new THREE.BoxGeometry(width - 0.35, midH, depth - 0.35), mats.whiteJade);
  mid.position.set(0, yBottom + botH + midH * 0.5, centerZ);
  mid.receiveShadow = true;
  mid.castShadow = true;
  g.add(mid);

  // Overhanging upper lotus cornice (上枭/上枋)
  const topH = height * 0.24;
  const top = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, topH, depth + 0.35), mats.whiteJade);
  top.position.set(0, yTop - topH * 0.5, centerZ);
  top.receiveShadow = true;
  top.castShadow = true;
  g.add(top);

  // Paved courtyard deck slightly flush on top
  const deck = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.14, depth - 0.1), mats.jadePaving);
  deck.position.set(0, yTop + 0.04, centerZ);
  deck.receiveShadow = true;
  g.add(deck);

  // Protruding carved dragon-head water spouts (螭首) around upper cornice
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const spoutGeo = new THREE.BoxGeometry(0.28, 0.26, 0.95);
  const spoutCountX = Math.max(3, Math.floor(width / 6.5));
  for (let i = 0; i <= spoutCountX; i++) {
    const x = -hw + (i / spoutCountX) * width;
    for (const sz of [-1, 1]) {
      if (sz === 1 && Math.abs(x) < southOpeningHalfWidth + 0.6) continue;
      if (sz === -1 && Math.abs(x) < northOpeningHalfWidth + 0.6) continue;
      const sp = new THREE.Mesh(spoutGeo, mats.whiteJade);
      sp.position.set(x, yTop - 0.22, centerZ + sz * (hd + 0.45));
      g.add(sp);
    }
  }
  const spoutCountZ = Math.max(3, Math.floor(depth / 6.5));
  for (let i = 1; i < spoutCountZ; i++) {
    const z = centerZ - hd + (i / spoutCountZ) * depth;
    for (const sx of [-1, 1]) {
      if (Math.abs(z - 6.0) < eastWestOpeningHalfWidth + 0.6) continue;
      const sp = new THREE.Mesh(spoutGeo, mats.whiteJade);
      sp.rotation.y = Math.PI / 2;
      sp.position.set(sx * (hw + 0.45), yTop - 0.22, z);
      g.add(sp);
    }
  }

  // Perimeter carved balustrades with exact openings for staircases & sky-bridges
  const bx = hw - 0.35;
  const bzMin = centerZ - hd + 0.35;
  const bzMax = centerZ + hd - 0.35;
  const by = yTop + 0.08;

  // South edge (+Z)
  if (southOpeningHalfWidth > 0) {
    g.add(createJadeBalustradeRun(mats, new THREE.Vector3(-bx, by, bzMax), new THREE.Vector3(-southOpeningHalfWidth, by, bzMax)));
    g.add(createJadeBalustradeRun(mats, new THREE.Vector3(southOpeningHalfWidth, by, bzMax), new THREE.Vector3(bx, by, bzMax)));
  } else {
    g.add(createJadeBalustradeRun(mats, new THREE.Vector3(-bx, by, bzMax), new THREE.Vector3(bx, by, bzMax)));
  }

  // North edge (-Z)
  if (northOpeningHalfWidth > 0) {
    g.add(createJadeBalustradeRun(mats, new THREE.Vector3(-bx, by, bzMin), new THREE.Vector3(-northOpeningHalfWidth, by, bzMin)));
    g.add(createJadeBalustradeRun(mats, new THREE.Vector3(northOpeningHalfWidth, by, bzMin), new THREE.Vector3(bx, by, bzMin)));
  } else {
    g.add(createJadeBalustradeRun(mats, new THREE.Vector3(-bx, by, bzMin), new THREE.Vector3(bx, by, bzMin)));
  }

  // West & East edges
  for (const sx of [-1, 1]) {
    const ex = sx * bx;
    if (eastWestOpeningHalfWidth > 0) {
      const gapZ = 6.0;
      g.add(createJadeBalustradeRun(mats, new THREE.Vector3(ex, by, bzMin), new THREE.Vector3(ex, by, gapZ - eastWestOpeningHalfWidth)));
      g.add(createJadeBalustradeRun(mats, new THREE.Vector3(ex, by, gapZ + eastWestOpeningHalfWidth), new THREE.Vector3(ex, by, bzMax)));
    } else {
      g.add(createJadeBalustradeRun(mats, new THREE.Vector3(ex, by, bzMin), new THREE.Vector3(ex, by, bzMax)));
    }
  }

  return g;
}

/**
 * Builds an Imperial Triple Staircase with central carved Dragon-Cloud Slab (丹陛/御路石).
 */
function createImperialStaircase(
  mats: SharedMaterials,
  opts: {
    xCenter: number;
    zTop: number;
    zBottom: number;
    yTop: number;
    yBottom: number;
    width: number;
    includeDanbi?: boolean;
  }
): THREE.Group {
  const { xCenter, zTop, zBottom, yTop, yBottom, width, includeDanbi = true } = opts;
  const g = new THREE.Group();

  const dz = zBottom - zTop;
  const dy = yTop - yBottom;
  const steps = Math.max(6, Math.round(dy * 4.2));
  const stepDepth = Math.abs(dz) / steps;
  const stepHeight = dy / steps;
  const dirZ = Math.sign(dz) || 1;

  // Stepped white-jade flight
  for (let i = 0; i < steps; i++) {
    const frac = (i + 0.5) / steps;
    const h = dy * (1 - i / steps);
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(width, h, stepDepth + 0.08),
      mats.whiteJade
    );
    step.position.set(xCenter, yBottom + h * 0.5, zTop + dirZ * frac * Math.abs(dz));
    step.receiveShadow = true;
    step.castShadow = true;
    g.add(step);
  }

  // Central carved imperial Dragon-Cloud Ramp (丹陛御路石) flanked by low jade rails
  if (includeDanbi && width >= 5.5) {
    const rampLen = Math.hypot(dz, dy);
    const rampPitch = Math.atan2(dy, Math.abs(dz)) * dirZ;
    const danbi = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.34, 0.36, rampLen + 0.2),
      mats.whiteJade
    );
    danbi.position.set(xCenter, (yTop + yBottom) * 0.5 + 0.16, (zTop + zBottom) * 0.5);
    danbi.rotation.x = rampPitch;
    g.add(danbi);

    // Gilded dragon relief inlay strip along center of Danbi
    const goldStrip = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.22, 0.08, rampLen * 0.88),
      mats.goldTrim
    );
    goldStrip.position.set(xCenter, (yTop + yBottom) * 0.5 + 0.35, (zTop + zBottom) * 0.5);
    goldStrip.rotation.x = rampPitch;
    g.add(goldStrip);

    // Inner divider balustrades flanking Danbi
    const innerX = width * 0.19;
    for (const sx of [-1, 1]) {
      g.add(
        createJadeBalustradeRun(
          mats,
          new THREE.Vector3(xCenter + sx * innerX, yTop, zTop),
          new THREE.Vector3(xCenter + sx * innerX, yBottom, zBottom),
          2.2,
          0.78
        )
      );
    }
  }

  // Outer staircase side balustrades
  const hw = width * 0.5;
  for (const sx of [-1, 1]) {
    g.add(
      createJadeBalustradeRun(
        mats,
        new THREE.Vector3(xCenter + sx * hw, yTop, zTop),
        new THREE.Vector3(xCenter + sx * hw, yBottom, zBottom),
        2.2,
        1.0
      )
    );
  }

  return g;
}

/**
 * Builds a soaring arched white-marble sky-bridge (凌空玉桥) with sculpted multi-arch
 * vaulting underneath, deep cliff-anchoring masonry piers, curved jade balustrades,
 * and glowing stone bridge lanterns.
 */
function createArchedJadeBridge(
  mats: SharedMaterials,
  opts: {
    start: THREE.Vector3;
    end: THREE.Vector3;
    width: number;
    archRise: number;
    numArches: number;
    pierDepth?: number;
    lanternGlows?: THREE.Sprite[];
  }
): THREE.Group {
  const { start, end, width, archRise, numArches, pierDepth = 22, lanternGlows } = opts;
  const g = new THREE.Group();

  const delta = end.clone().sub(start);
  const span = Math.hypot(delta.x, delta.z);
  const yaw = Math.atan2(delta.x, delta.z);

  const local = new THREE.Group();
  local.position.copy(start);
  local.rotation.y = yaw;
  g.add(local);

  const deckY = (t: number): number => {
    const base = THREE.MathUtils.lerp(0, delta.y, t);
    const hump = Math.sin(t * Math.PI) * archRise;
    return base + hump;
  };

  // Smooth arched stone bridge deck segments
  const segs = Math.max(16, Math.round(span * 1.1));
  const segLen = span / segs;

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const tm = (t0 + t1) * 0.5;
    const y0 = deckY(t0);
    const y1 = deckY(t1);
    const ym = (y0 + y1) * 0.5;
    const slopeAngle = -Math.atan2(y1 - y0, segLen);

    // Bridge arch spandrel thickness (thicker near piers/abutments, sleek at arch crowns)
    const archPhase = (tm * numArches) % 1;
    const archCut = Math.sin(archPhase * Math.PI);
    const spandrelH = 0.85 + (1.0 - archCut) * 2.15;

    const block = new THREE.Mesh(
      new THREE.BoxGeometry(width, spandrelH, segLen + 0.14),
      mats.whiteJade
    );
    block.position.set(0, ym - spandrelH * 0.5, tm * span);
    block.rotation.x = slopeAngle * 0.35;
    block.castShadow = true;
    block.receiveShadow = true;
    local.add(block);

    // Paved walking surface strip
    const pave = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.65, 0.16, segLen + 0.1),
      mats.jadePaving
    );
    pave.position.set(0, ym + 0.04, tm * span);
    pave.rotation.x = slopeAngle;
    pave.receiveShadow = true;
    local.add(pave);
  }

  // Sculpted stone arch vault ribs underneath each span
  const archSpan = span / numArches;
  for (let a = 0; a < numArches; a++) {
    const z0 = a * archSpan;
    const z1 = (a + 1) * archSpan;
    const zMid = (z0 + z1) * 0.5;
    const tMid = zMid / span;
    const yCrown = deckY(tMid) - 0.85;
    const ySpring = Math.min(deckY(z0 / span), deckY(z1 / span)) - 2.9;

    const archPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 10; k++) {
      const f = k / 10;
      const z = THREE.MathUtils.lerp(z0 + 0.25, z1 - 0.25, f);
      const y = THREE.MathUtils.lerp(ySpring, yCrown, Math.sin(f * Math.PI));
      archPts.push(new THREE.Vector3(0, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(archPts);
    for (const sx of [-1, 1]) {
      const rib = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.32, 6, false), mats.whiteJade);
      rib.position.x = sx * (width * 0.44);
      local.add(rib);
    }

    // Golden keystone medallion at center of each arch vault
    for (const sx of [-1, 1]) {
      const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.54), mats.goldTrim);
      keystone.position.set(sx * (width * 0.49), yCrown + 0.12, zMid);
      local.add(keystone);
    }
  }

  // Deep masonry stone piers & cliff-anchoring abutments extending down into cliff walls/mist
  for (let p = 0; p <= numArches; p++) {
    const t = p / numArches;
    const z = t * span;
    const yDeck = deckY(t);
    const isEnd = p === 0 || p === numArches;
    const pierW = isEnd ? width + 0.9 : width - 0.25;
    const pierT = isEnd ? 2.4 : 1.35;
    const depthH = isEnd ? 11.5 : pierDepth;

    const pier = new THREE.Mesh(
      new THREE.BoxGeometry(pierW, depthH, pierT),
      mats.whiteJade
    );
    pier.position.set(0, yDeck - 1.2 - depthH * 0.5, z);
    pier.castShadow = true;
    pier.receiveShadow = true;
    local.add(pier);
  }

  // Arched white-jade balustrades + glowing carved bridge stone lanterns along both edges
  const railSegs = Math.max(6, Math.round(span / 3.4));
  for (let i = 0; i < railSegs; i++) {
    const t0 = i / railSegs;
    const t1 = (i + 1) / railSegs;
    for (const sx of [-1, 1]) {
      const x = sx * (width * 0.5 - 0.22);
      local.add(
        createJadeBalustradeRun(
          mats,
          new THREE.Vector3(x, deckY(t0) + 0.08, t0 * span),
          new THREE.Vector3(x, deckY(t1) + 0.08, t1 * span),
          3.4,
          1.08
        )
      );
    }

    // Place warm glowing palace stone lanterns at rhythmic intervals along the bridge
    if (i > 0 && i < railSegs && i % 2 === 0) {
      const yL = deckY(t0) + 1.16;
      for (const sx of [-1, 1]) {
        const lx = sx * (width * 0.5 - 0.22);
        const lamp = new THREE.Group();
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.9, 6), mats.whiteJade);
        pillar.position.y = 0.45;
        lamp.add(pillar);

        const glowCore = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.5, 6), mats.lanternSilk);
        glowCore.position.y = 1.12;
        lamp.add(glowCore);

        const miniRoof = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.36, 6), mats.goldTrim);
        miniRoof.position.y = 1.54;
        lamp.add(miniRoof);

        if (lanternGlows) {
          const sp = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: mats.softGlowTex,
              color: 0xffbf5c,
              transparent: true,
              opacity: 0.44,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          sp.position.y = 1.12;
          sp.scale.set(2.2, 2.2, 1);
          lamp.add(sp);
          lanternGlows.push(sp);
        }

        lamp.position.set(lx, yL, t0 * span);
        local.add(lamp);
      }
    }
  }

  return g;
}

/**
 * Builds a traditional gilded bronze ceremonial incense tripod (鎏金宝鼎香炉).
 */
function createCeremonialBrazier(mats: SharedMaterials, scale = 1.0): THREE.Group {
  const g = new THREE.Group();

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.55, 8), mats.whiteJade);
  plinth.position.y = 0.28;
  g.add(plinth);

  // 3 bronze tripod legs
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.85, 6), mats.bronzeDark);
    leg.position.set(Math.cos(a) * 0.42, 0.9, Math.sin(a) * 0.42);
    g.add(leg);
  }

  // Cauldron body & gold rim
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.72, 14, 10), mats.bronzeDark);
  bowl.scale.set(1.0, 0.72, 1.0);
  bowl.position.y = 1.48;
  g.add(bowl);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.09, 6, 16), mats.goldTrim);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.82;
  g.add(rim);

  // Twin gilded handles (鼎耳)
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 6, 12), mats.goldTrim);
    ear.position.set(sx * 0.72, 1.88, 0);
    g.add(ear);
  }

  // Glowing ember core inside cauldron
  const ember = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 12), mats.lanternSilk);
  ember.position.y = 1.84;
  g.add(ember);

  g.scale.setScalar(scale);
  return g;
}

/**
 * Builds a perimeter colonnade of vermilion lacquered columns with white-jade drum bases (柱础).
 */
function createColonnade(
  mats: SharedMaterials,
  width: number,
  depth: number,
  height: number,
  yBase: number,
  colsX: number,
  colsZ: number,
  radius = 0.36
): THREE.Group {
  const g = new THREE.Group();
  const drumGeo = new THREE.CylinderGeometry(radius * 1.45, radius * 1.65, 0.46, 12);
  const colGeo = new THREE.CylinderGeometry(radius * 0.94, radius, height, 12);

  const placeCol = (x: number, z: number) => {
    const drum = new THREE.Mesh(drumGeo, mats.whiteJade);
    drum.position.set(x, yBase + 0.23, z);
    g.add(drum);

    const col = new THREE.Mesh(colGeo, mats.vermilion);
    col.position.set(x, yBase + height * 0.5, z);
    col.castShadow = true;
    col.receiveShadow = true;
    g.add(col);
  };

  for (let i = 0; i < colsX; i++) {
    const x = -width * 0.5 + (i / (colsX - 1)) * width;
    placeCol(x, depth * 0.5);
    placeCol(x, -depth * 0.5);
  }
  for (let j = 1; j < colsZ - 1; j++) {
    const z = -depth * 0.5 + (j / (colsZ - 1)) * depth;
    placeCol(-width * 0.5, z);
    placeCol(width * 0.5, z);
  }

  return g;
}

/**
 * 1. CENTRAL GRAND CELESTIAL HALL (凌霄主殿)
 * Triple-eaved curved Xieshan palace seated cleanly on Tier 3 (yBase = 8.2).
 */
function buildGrandCelestialHall(
  mats: SharedMaterials,
  lanternGlows: THREE.Sprite[]
): THREE.Group {
  const hall = new THREE.Group();
  hall.name = 'GrandCelestialHall';
  const y0 = 8.2;

  // Lower Story (7-bay × 4-bay vermilion colonnade + warm glowing lattice sanctuary core)
  hall.add(createColonnade(mats, 22.8, 13.4, 5.8, y0, 8, 5, 0.42));

  const lowerCore = new THREE.Mesh(new THREE.BoxGeometry(20.2, 5.5, 10.6), mats.windowGlow);
  lowerCore.position.set(0, y0 + 2.75, 0);
  lowerCore.castShadow = true;
  lowerCore.receiveShadow = true;
  hall.add(lowerCore);

  // Solid vermilion corner masonry piers framing the lattice walls
  const cornerPierGeo = new THREE.BoxGeometry(1.4, 5.6, 1.4);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pier = new THREE.Mesh(cornerPierGeo, mats.vermilion);
      pier.position.set(sx * 9.8, y0 + 2.8, sz * 5.0);
      hall.add(pier);
    }
  }

  // Lower DouGong bracket band & sweeping First Eave Skirt (下檐)
  hall.add(createDouGongBand(mats, 23.2, 13.8, y0 + 5.65, 1.05));

  const lowerRoof = createCurvedChineseRoof(mats, {
    width: 29.8,
    depth: 20.2,
    height: 4.4,
    ridgeHalfRatio: 0.46,
    flareUp: 2.05,
    flareOut: 0.085,
    roofMat: mats.goldRoof,
    includeBeasts: true,
    includeLanterns: true,
    lanternGlows,
    isSkirt: true,
  });
  lowerRoof.position.y = y0 + 6.4;
  hall.add(lowerRoof);

  // Middle Clerestory Gallery (中层明楼)
  const yMid = y0 + 9.4;
  hall.add(createColonnade(mats, 17.6, 10.4, 3.6, yMid, 6, 4, 0.32));
  const midCore = new THREE.Mesh(new THREE.BoxGeometry(15.8, 3.5, 8.6), mats.windowGlow);
  midCore.position.set(0, yMid + 1.75, 0);
  hall.add(midCore);

  // Imperial Calligraphic Plaque "凌霄宝殿" mounted proudly above front eaves!
  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.2, 0.32), mats.goldTrim);
  plaqueFrame.position.set(0, yMid + 2.55, 5.42);
  hall.add(plaqueFrame);
  const plaqueFace = new THREE.Mesh(new THREE.PlaneGeometry(4.35, 1.98), mats.plaqueMain);
  plaqueFace.position.set(0, yMid + 2.55, 5.6);
  hall.add(plaqueFace);

  // Middle DouGong & Second Eave Skirt (中檐)
  hall.add(createDouGongBand(mats, 18.0, 10.8, yMid + 3.45, 0.92));

  const midRoof = createCurvedChineseRoof(mats, {
    width: 23.6,
    depth: 15.6,
    height: 3.9,
    ridgeHalfRatio: 0.44,
    flareUp: 1.75,
    flareOut: 0.085,
    roofMat: mats.goldRoof,
    includeBeasts: true,
    includeLanterns: true,
    lanternGlows,
    isSkirt: true,
  });
  midRoof.position.y = yMid + 4.1;
  hall.add(midRoof);

  // Upper Lantern Clerestory (上层高阁)
  const yTopStory = yMid + 6.7;
  hall.add(createColonnade(mats, 12.6, 7.6, 2.75, yTopStory, 5, 3, 0.26));
  const topCore = new THREE.Mesh(new THREE.BoxGeometry(11.2, 2.7, 6.2), mats.windowGlow);
  topCore.position.set(0, yTopStory + 1.35, 0);
  hall.add(topCore);

  // Upper DouGong & Monumental Top Crown Xieshan Roof (顶檐重檐歇山顶)
  hall.add(createDouGongBand(mats, 13.0, 8.0, yTopStory + 2.6, 0.8));

  const topRoof = createCurvedChineseRoof(mats, {
    width: 18.8,
    depth: 12.6,
    height: 6.4,
    ridgeHalfRatio: 0.42,
    flareUp: 1.75,
    flareOut: 0.095,
    roofMat: mats.goldRoof,
    includeBeasts: true,
    includeLanterns: true,
    lanternGlows,
    isSkirt: false,
  });
  topRoof.position.y = yTopStory + 3.15;
  hall.add(topRoof);

  // Radiant Imperial Golden Lotus Finial crowning the central hall (Y ≈ 36.2)
  const crownSpire = new THREE.Group();
  const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.92, 0.65, 8), mats.goldTrim);
  baseRing.position.y = 0.32;
  crownSpire.add(baseRing);
  const needle = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.2, 8), mats.goldTrim);
  needle.position.y = 1.72;
  crownSpire.add(needle);
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), mats.goldTrim);
  pearl.position.y = 1.05;
  crownSpire.add(pearl);
  crownSpire.position.set(0, yTopStory + 3.15 + 6.65, 0);
  hall.add(crownSpire);

  hall.position.set(0, 0, -0.4);
  return hall;
}

/**
 * 2. SYMMETRICAL SIDE PALACE PAVILIONS (东西配殿)
 * Seated on East/West flanking satellite peaks (±35, 0, 6).
 */
function buildSidePalacePavilion(
  mats: SharedMaterials,
  side: -1 | 1,
  lanternGlows: THREE.Sprite[]
): THREE.Group {
  const g = new THREE.Group();

  // White-jade Sumeru base terrace
  g.add(
    createSumeruTerraceTier(mats, {
      width: 14.2,
      depth: 11.4,
      height: 2.0,
      yBottom: 0,
      southOpeningHalfWidth: 2.4,
    })
  );

  // Short entry staircase facing inward toward the bridge
  g.add(
    createImperialStaircase(mats, {
      xCenter: 0,
      zTop: 5.7,
      zBottom: 7.4,
      yTop: 2.0,
      yBottom: 0.0,
      width: 4.4,
      includeDanbi: false,
    })
  );

  const y0 = 2.0;
  g.add(createColonnade(mats, 11.2, 7.6, 4.4, y0, 5, 3, 0.3));
  const core = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.3, 5.8), mats.windowGlow);
  core.position.set(0, y0 + 2.15, 0);
  g.add(core);

  g.add(createDouGongBand(mats, 11.5, 7.9, y0 + 4.25, 0.8));

  // Lower skirt in deep imperial celadon-jade glazed tiles with gold ridge trim!
  const lowerRoof = createCurvedChineseRoof(mats, {
    width: 15.8,
    depth: 11.6,
    height: 3.1,
    ridgeHalfRatio: 0.4,
    flareUp: 1.25,
    roofMat: mats.jadeRoof,
    includeBeasts: true,
    includeLanterns: true,
    lanternGlows,
    isSkirt: true,
  });
  lowerRoof.position.y = y0 + 4.8;
  g.add(lowerRoof);

  // Upper clerestory + Imperial Gold crown roof
  const yUp = y0 + 7.2;
  const upCore = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.2, 4.4), mats.windowGlow);
  upCore.position.set(0, yUp + 1.1, 0);
  g.add(upCore);

  g.add(createDouGongBand(mats, 8.2, 5.0, yUp + 2.0, 0.65));

  const topRoof = createCurvedChineseRoof(mats, {
    width: 12.2,
    depth: 8.6,
    height: 4.2,
    ridgeHalfRatio: 0.38,
    flareUp: 1.15,
    roofMat: mats.goldRoof,
    includeBeasts: true,
    includeLanterns: true,
    lanternGlows,
    isSkirt: false,
  });
  topRoof.position.y = yUp + 2.4;
  g.add(topRoof);

  // Orient facing inward toward Central Palace
  g.position.set(side * 35.0, 0.0, 6.0);
  g.rotation.y = side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
  return g;
}

/**
 * 3. TERRACE CORNER PAVILIONS (四隅角亭)
 */
function buildCornerPavilion(
  mats: SharedMaterials,
  x: number,
  y: number,
  z: number,
  lanternGlows: THREE.Sprite[]
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.6, 4.2), mats.whiteJade);
  base.position.y = 0.3;
  g.add(base);

  g.add(createColonnade(mats, 3.4, 3.4, 3.1, 0.6, 2, 2, 0.2));
  const core = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.9, 2.3), mats.windowGlow);
  core.position.y = 2.05;
  g.add(core);

  g.add(createDouGongBand(mats, 3.6, 3.6, 3.55, 0.52));

  const lowerRoof = createCurvedChineseRoof(mats, {
    width: 5.8,
    depth: 5.8,
    height: 1.85,
    ridgeHalfRatio: 0.14,
    flareUp: 0.72,
    roofMat: mats.jadeRoof,
    includeBeasts: false,
    includeLanterns: true,
    lanternGlows,
    isSkirt: true,
  });
  lowerRoof.position.y = 3.95;
  g.add(lowerRoof);

  const upperRoof = createCurvedChineseRoof(mats, {
    width: 4.4,
    depth: 4.4,
    height: 2.4,
    ridgeHalfRatio: 0.08,
    flareUp: 0.68,
    roofMat: mats.goldRoof,
    includeBeasts: false,
    includeLanterns: false,
    isSkirt: false,
  });
  upperRoof.position.y = 5.45;
  g.add(upperRoof);

  g.position.set(x, y, z);
  return g;
}

/**
 * 4. TOWERING OCTAGONAL MULTI-STORY CELESTIAL STAR PAGODAS (九层星阁)
 * Positioned on NW & NE peaks (±40, -2, -20), soaring up to Y ≈ 41.2m!
 */
function buildCelestialStarPagoda(
  mats: SharedMaterials,
  x: number,
  yBase: number,
  z: number,
  lanternGlows: THREE.Sprite[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = x < 0 ? 'WestStarPagoda' : 'EastStarPagoda';

  // Two-tier octagonal white-jade Sumeru podium
  const pod1 = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.8, 2.0, 8), mats.whiteJade);
  pod1.position.y = 1.0;
  pod1.rotation.y = Math.PI / 8;
  pod1.castShadow = true;
  pod1.receiveShadow = true;
  g.add(pod1);

  const pod2 = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.2, 1.4, 8), mats.whiteJade);
  pod2.position.y = 2.7;
  pod2.rotation.y = Math.PI / 8;
  pod2.castShadow = true;
  pod2.receiveShadow = true;
  g.add(pod2);

  // Octagonal perimeter balustrade on top of podium
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const a1 = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
    const r = 7.9;
    g.add(
      createJadeBalustradeRun(
        mats,
        new THREE.Vector3(Math.cos(a0) * r, 2.02, Math.sin(a0) * r),
        new THREE.Vector3(Math.cos(a1) * r, 2.02, Math.sin(a1) * r),
        2.5,
        0.95
      )
    );
  }

  // 7 progressively tapering octagonal stories + tall celestial finial (reads as majestic 9-tier Star Pagoda)
  const stories = 7;
  let curY = 3.4;
  for (let s = 0; s < stories; s++) {
    const frac = s / (stories - 1);
    const bodyR = THREE.MathUtils.lerp(5.2, 2.55, frac);
    const storyH = THREE.MathUtils.lerp(4.7, 3.25, frac);
    const eaveR = bodyR * 1.46;
    const isTop = s === stories - 1;

    // Wrap-around white-jade balcony slab (平座)
    if (s > 0) {
      const balc = new THREE.Mesh(
        new THREE.CylinderGeometry(bodyR + 0.85, bodyR + 0.65, 0.34, 8),
        mats.whiteJade
      );
      balc.rotation.y = Math.PI / 8;
      balc.position.y = curY + 0.15;
      g.add(balc);
    }

    // Glowing golden lattice octagonal sanctuary core
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(bodyR * 0.88, bodyR * 0.9, storyH, 8),
      mats.windowGlow
    );
    core.rotation.y = Math.PI / 8;
    core.position.y = curY + storyH * 0.5;
    core.castShadow = true;
    core.receiveShadow = true;
    g.add(core);

    // 8 Vermilion corner columns & painted architrave ring
    const colR = bodyR * 0.98;
    const colGeo = new THREE.CylinderGeometry(0.18, 0.21, storyH, 8);
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2 + Math.PI / 8;
      const col = new THREE.Mesh(colGeo, mats.vermilion);
      col.position.set(Math.cos(ang) * colR, curY + storyH * 0.5, Math.sin(ang) * colR);
      col.castShadow = true;
      g.add(col);
    }

    const cornice = new THREE.Mesh(
      new THREE.CylinderGeometry(bodyR * 1.08, bodyR * 1.04, 0.62, 8),
      mats.architrave
    );
    cornice.rotation.y = Math.PI / 8;
    cornice.position.y = curY + storyH - 0.18;
    g.add(cornice);

    // Alternating imperial gold & celadon-jade accents on mid roofs, gold crown on top & base
    const useJade = s % 2 === 1 && !isTop;
    const roof = createOctagonalCurvedRoof(mats, {
      radiusBottom: eaveR,
      radiusTop: isTop ? 0.35 : bodyR * 0.86,
      height: isTop ? 3.8 : 1.75,
      flareUp: THREE.MathUtils.lerp(1.12, 0.68, frac),
      roofMat: useJade ? mats.jadeRoof : mats.goldRoof,
      includeLanterns: s === 0 || s === 3 || isTop,
      lanternGlows,
      isCap: isTop,
    });
    roof.position.y = curY + storyH - 0.05;
    g.add(roof);

    curY += storyH + (isTop ? 3.8 : 0.72);
  }

  g.position.set(x, yBase, z);
  return g;
}

/**
 * 5. GRAND MONUMENTAL SOUTH HEAVEN GATE (南天牌坊巨门) & CLOUD-STAIR APPROACH
 * Anchoring the foreground South Fore-Peak (0, -4.5, 60).
 */
function buildSouthHeavenGate(
  mats: SharedMaterials,
  lanternGlows: THREE.Sprite[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'SouthHeavenGate';
  const yBase = -4.5;

  // Fore-Peak White-Jade Ceremonial Terrace Platform
  g.add(
    createSumeruTerraceTier(mats, {
      width: 24.4,
      depth: 14.6,
      height: 1.0,
      yBottom: yBase,
      centerZ: 60.0,
      southOpeningHalfWidth: 4.8,
      northOpeningHalfWidth: 4.2,
    })
  );

  const yDeck = yBase + 1.0; // -3.5

  // Sweeping Cloud-Stair Approach (九重登天玉阶) emerging straight out of the billowing cloud sea!
  g.add(
    createImperialStaircase(mats, {
      xCenter: 0,
      zTop: 67.3,
      zBottom: 84.5,
      yTop: yDeck,
      yBottom: -14.8,
      width: 9.2,
      includeDanbi: true,
    })
  );

  // Monumental Four-Pillar Three-Bay Five-Roof Imperial Paifang (四柱三间五楼牌坊)
  const gateZ = 60.0;
  const pillarXs = [-9.4, -4.2, 4.2, 9.4];
  const pillarHeights = [10.6, 13.8, 13.8, 10.6];

  pillarXs.forEach((px, idx) => {
    const h = pillarHeights[idx];
    const isInner = idx === 1 || idx === 2;
    const rad = isInner ? 0.56 : 0.48;

    // Carved White-Jade Drum Stone Plinth (抱鼓石)
    const drumBase = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.5, 3.2), mats.whiteJade);
    drumBase.position.set(px, yDeck + 0.75, gateZ);
    drumBase.castShadow = true;
    drumBase.receiveShadow = true;
    g.add(drumBase);

    for (const sz of [-1, 1]) {
      const scrollDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.56, 12), mats.whiteJade);
      scrollDrum.rotation.z = Math.PI / 2;
      scrollDrum.position.set(px, yDeck + 1.05, gateZ + sz * 1.42);
      g.add(scrollDrum);
    }

    // Colossal Vermilion Lacquered Gate Pillar
    const col = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.92, rad, h, 14), mats.vermilion);
    col.position.set(px, yDeck + h * 0.5, gateZ);
    col.castShadow = true;
    col.receiveShadow = true;
    g.add(col);

    // Gilded cloud collar band
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.15, rad * 1.15, 0.45, 14), mats.goldTrim);
    collar.position.set(px, yDeck + h - 0.55, gateZ);
    g.add(collar);
  });

  // Painted Hexi Architrave Crossbeams spanning central & flanking bays
  const centerBeamLower = new THREE.Mesh(new THREE.BoxGeometry(9.0, 1.15, 1.1), mats.architrave);
  centerBeamLower.position.set(0, yDeck + 9.2, gateZ);
  g.add(centerBeamLower);

  const centerBeamUpper = new THREE.Mesh(new THREE.BoxGeometry(9.4, 1.25, 1.15), mats.architrave);
  centerBeamUpper.position.set(0, yDeck + 12.2, gateZ);
  g.add(centerBeamUpper);

  // Side bay architrave beams
  for (const side of [-1, 1]) {
    const cx = side * 6.8;
    const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.05, 0.95), mats.architrave);
    sideBeam.position.set(cx, yDeck + 8.6, gateZ);
    g.add(sideBeam);
  }

  // Grand Imperial Calligraphic Plaque "南天门" (double-sided so legible from both Hero & Gate views!)
  const plaqueW = 4.4;
  const plaqueH = 2.05;
  const plaqueY = yDeck + 10.72;
  const pFrame = new THREE.Mesh(new THREE.BoxGeometry(plaqueW + 0.25, plaqueH + 0.25, 0.44), mats.goldTrim);
  pFrame.position.set(0, plaqueY, gateZ);
  g.add(pFrame);

  const pFront = new THREE.Mesh(new THREE.PlaneGeometry(plaqueW, plaqueH), mats.plaqueGate);
  pFront.position.set(0, plaqueY, gateZ + 0.24);
  g.add(pFront);

  const pBack = new THREE.Mesh(new THREE.PlaneGeometry(plaqueW, plaqueH), mats.plaqueGate);
  pBack.rotation.y = Math.PI;
  pBack.position.set(0, plaqueY, gateZ - 0.24);
  g.add(pBack);

  // 5 Cascading Curved Imperial-Gold Paifang Roofs (五楼琉璃金顶)
  // 1. Central Crown Roof
  const mainGateRoof = createCurvedChineseRoof(mats, {
    width: 11.4,
    depth: 4.8,
    height: 3.1,
    ridgeHalfRatio: 0.56,
    flareUp: 1.08,
    roofMat: mats.goldRoof,
    includeBeasts: true,
    includeLanterns: true,
    lanternGlows,
    isSkirt: false,
  });
  mainGateRoof.position.set(0, yDeck + 13.0, gateZ);
  g.add(mainGateRoof);

  // 2 & 3. Flanking Bay Mid-Roofs
  for (const side of [-1, 1]) {
    const bayRoof = createCurvedChineseRoof(mats, {
      width: 6.8,
      depth: 3.9,
      height: 2.2,
      ridgeHalfRatio: 0.48,
      flareUp: 0.85,
      roofMat: mats.goldRoof,
      includeBeasts: false,
      includeLanterns: true,
      lanternGlows,
      isSkirt: false,
    });
    bayRoof.position.set(side * 6.8, yDeck + 9.45, gateZ);
    g.add(bayRoof);

    // 4 & 5. Outer Wing Cantilever Roofs
    const wingRoof = createCurvedChineseRoof(mats, {
      width: 4.0,
      depth: 3.1,
      height: 1.6,
      ridgeHalfRatio: 0.4,
      flareUp: 0.65,
      roofMat: mats.jadeRoof,
      includeBeasts: false,
      includeLanterns: true,
      lanternGlows,
      isSkirt: false,
    });
    wingRoof.position.set(side * 11.1, yDeck + 7.55, gateZ);
    g.add(wingRoof);
  }

  // Twin Ceremonial Bronze Incense Braziers & Tall Imperial Lantern Pillars flanking the Gate
  for (const side of [-1, 1]) {
    const brazier = createCeremonialBrazier(mats, 1.05);
    brazier.position.set(side * 6.8, yDeck, gateZ + 4.4);
    g.add(brazier);
  }

  return g;
}

/**
 * 6. NORTH GUARDIAN PEAK JADE BELL PAVILION (云顶钟亭)
 * Centered at (0, 2.0, -45.0).
 */
function buildNorthBellPavilion(
  mats: SharedMaterials,
  lanternGlows: THREE.Sprite[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'NorthBellPavilion';

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.8, 1.8, 8), mats.whiteJade);
  plinth.rotation.y = Math.PI / 8;
  plinth.position.y = 0.9;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  // 8 Vermilion columns framing a monumental suspended bronze temple bell
  const r = 4.4;
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 4.6, 8), mats.vermilion);
    col.position.set(Math.cos(ang) * r, 1.8 + 2.3, Math.sin(ang) * r);
    col.castShadow = true;
    g.add(col);
  }

  // Suspended ancient bronze bell (九霄古钟) in center
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.25, 2.2, 14), mats.goldTrim);
  bell.position.y = 4.1;
  g.add(bell);

  // Warm lantern glow under bell pavilion roof
  const lantern = createPalaceLantern(mats, 0.85, lanternGlows);
  lantern.position.set(0, 5.7, 0);
  g.add(lantern);

  // Double-eaved octagonal roofs
  const lowerRoof = createOctagonalCurvedRoof(mats, {
    radiusBottom: 7.4,
    radiusTop: 4.1,
    height: 2.4,
    flareUp: 1.05,
    roofMat: mats.jadeRoof,
    includeLanterns: true,
    lanternGlows,
    isCap: false,
  });
  lowerRoof.position.y = 6.2;
  g.add(lowerRoof);

  const upperCore = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.3, 2.1, 8), mats.windowGlow);
  upperCore.rotation.y = Math.PI / 8;
  upperCore.position.y = 9.2;
  g.add(upperCore);

  const topRoof = createOctagonalCurvedRoof(mats, {
    radiusBottom: 5.8,
    radiusTop: 0.3,
    height: 3.6,
    flareUp: 0.95,
    roofMat: mats.goldRoof,
    includeLanterns: false,
    isCap: true,
  });
  topRoof.position.y = 10.1;
  g.add(topRoof);

  g.position.set(0, 2.0, -45.0);
  return g;
}

export function buildKunlunPalaceComplex(textures: PalaceTextureLibrary): PalaceBuildResult {
  const group = new THREE.Group();
  group.name = 'KunlunPalaceComplex';

  const lanternGlowSprites: THREE.Sprite[] = [];

  const mats: SharedMaterials = {
    goldRoof: new THREE.MeshStandardMaterial({
      map: textures.goldRoof.map,
      normalMap: textures.goldRoof.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: textures.goldRoof.roughnessMap,
      roughness: 0.42,
      metalness: 0.36,
      color: new THREE.Color('#f7cf6c'),
    }),
    jadeRoof: new THREE.MeshStandardMaterial({
      map: textures.jadeRoof.map,
      normalMap: textures.jadeRoof.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: textures.jadeRoof.roughnessMap,
      roughness: 0.34,
      metalness: 0.24,
      color: new THREE.Color('#78c6b8'),
    }),
    goldTrim: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ecc054'),
      roughness: 0.26,
      metalness: 0.84,
      emissive: new THREE.Color('#6b4208'),
      emissiveIntensity: 0.14,
    }),
    bronzeDark: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#4d3b24'),
      roughness: 0.42,
      metalness: 0.78,
    }),
    whiteJade: new THREE.MeshStandardMaterial({
      map: textures.whiteJade.map,
      normalMap: textures.whiteJade.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: textures.whiteJade.roughnessMap,
      roughness: 0.48,
      metalness: 0.05,
      color: new THREE.Color('#f7f1e6'),
    }),
    jadePaving: new THREE.MeshStandardMaterial({
      map: textures.jadePaving.map,
      normalMap: textures.jadePaving.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: textures.jadePaving.roughnessMap,
      roughness: 0.58,
      metalness: 0.04,
      color: new THREE.Color('#f2ebde'),
    }),
    vermilion: new THREE.MeshStandardMaterial({
      map: textures.vermilionWood.map,
      normalMap: textures.vermilionWood.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: textures.vermilionWood.roughnessMap,
      roughness: 0.36,
      metalness: 0.12,
      color: new THREE.Color('#c83424'),
    }),
    architrave: new THREE.MeshStandardMaterial({
      map: textures.architravePaint.map,
      normalMap: textures.architravePaint.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: textures.architravePaint.roughnessMap,
      roughness: 0.52,
      metalness: 0.22,
    }),
    darkTimber: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#3b1812'),
      roughness: 0.72,
      metalness: 0.08,
    }),
    windowGlow: new THREE.MeshStandardMaterial({
      map: textures.latticeWindow.map,
      normalMap: textures.latticeWindow.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: textures.latticeWindow.roughnessMap,
      roughness: 0.52,
      metalness: 0.06,
      emissive: new THREE.Color('#ffaa42'),
      emissiveMap: textures.latticeWindow.emissiveMap,
      emissiveIntensity: 1.15,
    }),
    lanternSilk: new THREE.MeshStandardMaterial({
      map: textures.lanternSilk,
      roughness: 0.45,
      metalness: 0.04,
      emissive: new THREE.Color('#ff8c2e'),
      emissiveIntensity: 1.45,
    }),
    plaqueMain: new THREE.MeshStandardMaterial({
      map: textures.plaqueMainHall,
      roughness: 0.34,
      metalness: 0.32,
      emissive: new THREE.Color('#c88a24'),
      emissiveMap: textures.plaqueMainHall,
      emissiveIntensity: 0.28,
    }),
    plaqueGate: new THREE.MeshStandardMaterial({
      map: textures.plaqueSouthGate,
      roughness: 0.34,
      metalness: 0.32,
      emissive: new THREE.Color('#c88a24'),
      emissiveMap: textures.plaqueSouthGate,
      emissiveIntensity: 0.32,
    }),
    softGlowTex: textures.softGlow,
  };

  // A. GRAND THREE-TIER WHITE-JADE SUMERU TERRACE (三层汉白玉须弥座)
  // Landing Stone Apron on summit Y = 0.0
  const summitApron = new THREE.Mesh(new THREE.BoxGeometry(49.0, 0.4, 46.0), mats.jadePaving);
  summitApron.position.set(0, -0.14, 3.5);
  summitApron.receiveShadow = true;
  group.add(summitApron);

  // Tier 1: Y = 0.0..3.2, X ∈ [-23.5, 23.5], Z ∈ [-18.5, 23.5] (centerZ = 2.5, depth = 42.0)
  group.add(
    createSumeruTerraceTier(mats, {
      width: 47.0,
      depth: 42.0,
      height: 3.2,
      yBottom: 0.0,
      centerZ: 2.5,
      southOpeningHalfWidth: 4.5,
      eastWestOpeningHalfWidth: 3.2,
      northOpeningHalfWidth: 3.2,
    })
  );

  // Tier 2: Y = 3.2..5.8, X ∈ [-18.6, 18.6], Z ∈ [-13.8, 15.8] (centerZ = 1.0, depth = 29.6)
  group.add(
    createSumeruTerraceTier(mats, {
      width: 37.2,
      depth: 29.6,
      height: 2.6,
      yBottom: 3.2,
      centerZ: 1.0,
      southOpeningHalfWidth: 4.2,
      northOpeningHalfWidth: 2.6,
    })
  );

  // Tier 3: Y = 5.8..8.2, X ∈ [-14.4, 14.4], Z ∈ [-9.8, 9.8] (centerZ = 0.0, depth = 19.6)
  group.add(
    createSumeruTerraceTier(mats, {
      width: 28.8,
      depth: 19.6,
      height: 2.4,
      yBottom: 5.8,
      centerZ: 0.0,
      southOpeningHalfWidth: 3.8,
      northOpeningHalfWidth: 2.2,
    })
  );

  // South Imperial Triple Staircases linking Landing -> Tier 1 -> Tier 2 -> Tier 3
  group.add(
    createImperialStaircase(mats, {
      xCenter: 0,
      zTop: 23.5,
      zBottom: 27.6,
      yTop: 3.2,
      yBottom: 0.0,
      width: 8.8,
      includeDanbi: true,
    })
  );
  group.add(
    createImperialStaircase(mats, {
      xCenter: 0,
      zTop: 15.8,
      zBottom: 19.6,
      yTop: 5.8,
      yBottom: 3.2,
      width: 8.2,
      includeDanbi: true,
    })
  );
  group.add(
    createImperialStaircase(mats, {
      xCenter: 0,
      zTop: 9.8,
      zBottom: 13.4,
      yTop: 8.2,
      yBottom: 5.8,
      width: 7.4,
      includeDanbi: true,
    })
  );

  // North Rear Staircases linking Tier 3 -> Tier 2 -> Tier 1 -> North Bridge Landing
  group.add(
    createImperialStaircase(mats, {
      xCenter: 0,
      zTop: -18.5,
      zBottom: -22.2,
      yTop: 3.2,
      yBottom: 0.0,
      width: 6.2,
      includeDanbi: false,
    })
  );

  // Ceremonial Bronze Incense Cauldrons on Grand Courtyard
  for (const sx of [-1, 1]) {
    const cauldron1 = createCeremonialBrazier(mats, 1.15);
    cauldron1.position.set(sx * 9.5, 3.28, 19.2);
    group.add(cauldron1);

    const cauldron2 = createCeremonialBrazier(mats, 0.92);
    cauldron2.position.set(sx * 7.8, 5.88, 12.6);
    group.add(cauldron2);
  }

  // B. CENTRAL GRAND CELESTIAL HALL (凌霄主殿)
  const grandHall = buildGrandCelestialHall(mats, lanternGlowSprites);
  group.add(grandHall);

  // C. FOUR TERRACE CORNER PAVILIONS (四隅角亭) seated cleanly on Tier 1 outer corners
  group.add(buildCornerPavilion(mats, -21.2, 3.25, 20.8, lanternGlowSprites));
  group.add(buildCornerPavilion(mats, 21.2, 3.25, 20.8, lanternGlowSprites));
  group.add(buildCornerPavilion(mats, -21.2, 3.25, -15.8, lanternGlowSprites));
  group.add(buildCornerPavilion(mats, 21.2, 3.25, -15.8, lanternGlowSprites));

  // D. FLANKING SYMMETRICAL SIDE PALACES (东西配殿)
  const westPavilion = buildSidePalacePavilion(mats, -1, lanternGlowSprites);
  const eastPavilion = buildSidePalacePavilion(mats, 1, lanternGlowSprites);
  group.add(westPavilion, eastPavilion);

  // E. TWO TOWERING OCTAGONAL CELESTIAL STAR PAGODAS (东西九层星阁)
  const westPagoda = buildCelestialStarPagoda(mats, -40.0, -2.0, -20.0, lanternGlowSprites);
  const eastPagoda = buildCelestialStarPagoda(mats, 40.0, -2.0, -20.0, lanternGlowSprites);
  group.add(westPagoda, eastPagoda);

  // F. GRAND MONUMENTAL SOUTH HEAVEN GATE (南天牌坊巨门)
  const southGate = buildSouthHeavenGate(mats, lanternGlowSprites);
  group.add(southGate);

  // G. NORTH GUARDIAN PEAK JADE BELL PAVILION (云顶钟亭)
  const northPavilion = buildNorthBellPavilion(mats, lanternGlowSprites);
  group.add(northPavilion);

  // H. SOARING ARCHED WHITE-MARBLE SKY-BRIDGES (凌空玉桥)
  // 1. Grand Axial South Sky-Bridge spanning South Heaven Gate Fore-Peak -> Central Summit Landing
  group.add(
    createArchedJadeBridge(mats, {
      start: new THREE.Vector3(0, -3.5, 52.8),
      end: new THREE.Vector3(0, 0.0, 26.2),
      width: 7.4,
      archRise: 2.9,
      numArches: 3,
      pierDepth: 24,
      lanternGlows: lanternGlowSprites,
    })
  );

  // 2 & 3. East & West Side-Palace Jade Bridges
  for (const side of [-1, 1]) {
    group.add(
      createArchedJadeBridge(mats, {
        start: new THREE.Vector3(side * 23.2, 0.0, 6.0),
        end: new THREE.Vector3(side * 28.0, 0.0, 6.0),
        width: 5.0,
        archRise: 1.45,
        numArches: 1,
        pierDepth: 18,
        lanternGlows: lanternGlowSprites,
      })
    );
  }

  // 4 & 5. NW & NE High Star-Pagoda Sky-Bridges spanning misty chasms
  for (const side of [-1, 1]) {
    group.add(
      createArchedJadeBridge(mats, {
        start: new THREE.Vector3(side * 20.5, 0.1, -13.0),
        end: new THREE.Vector3(side * 33.4, -0.1, -17.6),
        width: 4.6,
        archRise: 2.25,
        numArches: 2,
        pierDepth: 24,
        lanternGlows: lanternGlowSprites,
      })
    );
  }

  // 6. North Guardian Peak Jade Bridge
  group.add(
    createArchedJadeBridge(mats, {
      start: new THREE.Vector3(0, 0.0, -21.5),
      end: new THREE.Vector3(0, 2.0, -39.2),
      width: 5.2,
      archRise: 2.4,
      numArches: 2,
      pierDepth: 24,
      lanternGlows: lanternGlowSprites,
    })
  );

  // Compute key architectural bounding boxes BEFORE static geometry batching for strict Armillary clearance QA!
  group.updateMatrixWorld(true);
  const boundingBoxes = [
    new THREE.Box3().setFromObject(grandHall),
    new THREE.Box3().setFromObject(westPagoda),
    new THREE.Box3().setFromObject(eastPagoda),
    new THREE.Box3().setFromObject(westPavilion),
    new THREE.Box3().setFromObject(eastPavilion),
    new THREE.Box3().setFromObject(southGate),
    new THREE.Box3().setFromObject(northPavilion),
  ];

  // Batch static architectural meshes by shared material (slashes draw calls ~6000 -> ~20 for locked 60fps!)
  const buckets = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; castShadow: boolean; receiveShadow: boolean }>();
  const spritesWorld: Array<{ sprite: THREE.Sprite; worldPos: THREE.Vector3; worldScale: THREE.Vector3 }> = [];

  group.traverse((obj) => {
    if (obj instanceof THREE.Sprite) {
      const wp = new THREE.Vector3();
      const ws = new THREE.Vector3();
      obj.getWorldPosition(wp);
      obj.getWorldScale(ws);
      spritesWorld.push({ sprite: obj, worldPos: wp, worldScale: ws });
    } else if (obj instanceof THREE.Mesh && !(obj instanceof THREE.InstancedMesh)) {
      const mat = obj.material;
      if (Array.isArray(mat)) return;
      let g = obj.geometry.clone();
      if (g.index) g = g.toNonIndexed();
      g.applyMatrix4(obj.matrixWorld);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) {
        const count = g.attributes.position.count;
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      }
      // Keep strictly matching position/normal/uv attributes for clean merge
      for (const attrName of Object.keys(g.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
          g.deleteAttribute(attrName);
        }
      }
      let bucket = buckets.get(mat);
      if (!bucket) {
        bucket = { geos: [], castShadow: false, receiveShadow: false };
        buckets.set(mat, bucket);
      }
      bucket.geos.push(g);
      if (obj.castShadow) bucket.castShadow = true;
      if (obj.receiveShadow) bucket.receiveShadow = true;
    }
  });

  const batchedGroup = new THREE.Group();
  batchedGroup.name = 'KunlunPalaceComplex';
  for (const [mat, bucket] of buckets) {
    const merged = mergeGeometries(bucket.geos, false);
    for (const g of bucket.geos) g.dispose();
    if (merged) {
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = bucket.castShadow;
      mesh.receiveShadow = bucket.receiveShadow;
      batchedGroup.add(mesh);
    }
  }
  for (const item of spritesWorld) {
    item.sprite.position.copy(item.worldPos);
    item.sprite.scale.copy(item.worldScale);
    batchedGroup.add(item.sprite);
  }

  return {
    group: batchedGroup,
    windowEmissiveMaterial: mats.windowGlow,
    lanternEmissiveMaterial: mats.lanternSilk,
    goldTrimMaterial: mats.goldTrim,
    goldRoofMaterial: mats.goldRoof,
    jadeRoofMaterial: mats.jadeRoof,
    whiteJadeMaterial: mats.whiteJade,
    lanternGlowSprites,
    boundingBoxes,
  };
}
