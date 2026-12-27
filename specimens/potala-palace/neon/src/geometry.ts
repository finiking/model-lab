import * as THREE from 'three';

export interface ArchMaterials {
  whiteWall: THREE.MeshStandardMaterial;
  redWall: THREE.MeshStandardMaterial;
  bianma: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  goldRoof: THREE.MeshStandardMaterial;
  darkGold: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  crimsonTimber: THREE.MeshStandardMaterial;
  windowFrame: THREE.MeshStandardMaterial;
  windowGlass: THREE.MeshStandardMaterial;
  stonePaving: THREE.MeshStandardMaterial;
  turquoise: THREE.MeshStandardMaterial;
  coral: THREE.MeshStandardMaterial;
  lapis: THREE.MeshStandardMaterial;
  awningRed: THREE.MeshStandardMaterial;
  awningGold: THREE.MeshStandardMaterial;
  awningWhite: THREE.MeshStandardMaterial;
  cutSection: THREE.MeshStandardMaterial;
  mandalaCeiling: THREE.MeshStandardMaterial;
}

/**
 * Creates a Tibetan inward-sloping trapezoidal fortress prism (`收分厚墙`).
 * Base sits at y = 0, top sits at y = height.
 */
export function createBatteredBox(
  width: number,
  height: number,
  depth: number,
  batter = 0.085
): THREE.BufferGeometry {
  const geom = new THREE.BoxGeometry(width, height, depth, 1, 2, 1);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Normalize y from [-height/2, height/2] -> [0, 1]
    const t = (y + height * 0.5) / Math.max(height, 1e-4);
    const shrinkX = Math.max(0.68, 1.0 - (batter * height * 2.0 * t) / Math.max(width, 0.5));
    const shrinkZ = Math.max(0.68, 1.0 - (batter * height * 2.0 * t) / Math.max(depth, 0.5));
    pos.setXYZ(i, x * shrinkX, y + height * 0.5, z * shrinkZ);
  }
  geom.computeVertexNormals();
  return geom;
}

/**
 * Adds a dark burgundy willow-twig `边玛草` frieze crown with gilded bronze roundels (`鎏金铜镜饰`)
 * and projecting timber rafter ends.
 */
export function createBianmaCrown(
  width: number,
  depth: number,
  friezeHeight: number,
  mats: ArchMaterials,
  addRoundels = true
): THREE.Group {
  const group = new THREE.Group();

  // Dark burgundy willow-twig band (slightly wider cornice overhang)
  const mainBand = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.14, friezeHeight, depth + 0.14),
    mats.bianma
  );
  mainBand.position.y = friezeHeight * 0.5;
  mainBand.castShadow = true;
  mainBand.receiveShadow = true;
  group.add(mainBand);

  // Lower white/gold stepped eave fillet & carved rafter beam shadow
  const lowerTrim = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.24, friezeHeight * 0.16, depth + 0.24),
    mats.darkTimber
  );
  lowerTrim.position.y = friezeHeight * 0.06;
  group.add(lowerTrim);

  const goldStrip = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.20, friezeHeight * 0.12, depth + 0.20),
    mats.darkGold
  );
  goldStrip.position.y = friezeHeight * 0.22;
  group.add(goldStrip);

  // Top coping ledge
  const topCoping = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.22, friezeHeight * 0.12, depth + 0.22),
    mats.gold
  );
  topCoping.position.y = friezeHeight * 0.96;
  group.add(topCoping);

  if (addRoundels) {
    const discGeo = new THREE.CylinderGeometry(
      friezeHeight * 0.26,
      friezeHeight * 0.26,
      0.06,
      14
    );
    discGeo.rotateX(Math.PI * 0.5);

    const spacing = Math.max(0.65, friezeHeight * 1.45);
    const countX = Math.max(2, Math.floor((width - 0.3) / spacing));
    const countZ = Math.max(2, Math.floor((depth - 0.3) / spacing));

    // Front & back roundels
    for (let i = 0; i < countX; i++) {
      const tx = -width * 0.44 + (countX > 1 ? (i / (countX - 1)) * width * 0.88 : 0);
      for (const side of [1, -1]) {
        const disc = new THREE.Mesh(discGeo, mats.gold);
        disc.position.set(tx, friezeHeight * 0.58, side * (depth * 0.5 + 0.09));
        group.add(disc);
      }
    }
    // Left & right roundels
    const sideDiscGeo = discGeo.clone();
    sideDiscGeo.rotateY(Math.PI * 0.5);
    for (let i = 0; i < countZ; i++) {
      const tz = -depth * 0.44 + (countZ > 1 ? (i / (countZ - 1)) * depth * 0.88 : 0);
      for (const side of [1, -1]) {
        const disc = new THREE.Mesh(sideDiscGeo, mats.gold);
        disc.position.set(side * (width * 0.5 + 0.09), friezeHeight * 0.58, tz);
        group.add(disc);
      }
    }
  }

  return group;
}

/**
 * Creates a sculpted Victory Banner (`胜利幢 / Gyaltsen`) finial.
 */
export function createVictoryBanner(
  scale: number,
  goldMat: THREE.MeshStandardMaterial,
  darkGoldMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11 * scale, 0.14 * scale, 0.12 * scale, 10),
    darkGoldMat
  );
  base.position.y = 0.06 * scale;
  g.add(base);

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11 * scale, 0.10 * scale, 0.52 * scale, 12),
    goldMat
  );
  body.position.y = 0.38 * scale;
  g.add(body);

  // Flared pleated umbrella rings
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(
        (0.14 - i * 0.012) * scale,
        (0.16 - i * 0.012) * scale,
        0.05 * scale,
        12
      ),
      i === 1 ? darkGoldMat : goldMat
    );
    ring.position.y = (0.24 + i * 0.16) * scale;
    g.add(ring);
  }

  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.14 * scale, 0.18 * scale, 12),
    goldMat
  );
  cap.position.y = 0.72 * scale;
  g.add(cap);

  const jewel = new THREE.Mesh(
    new THREE.SphereGeometry(0.055 * scale, 10, 8),
    goldMat
  );
  jewel.position.y = 0.85 * scale;
  g.add(jewel);

  return g;
}

/**
 * Creates a sculpted Han-Tibetan Gilded Bronze Xieshan Roof (`鎏金铜瓦歇山金顶`)
 * with concave swooping eaves, upturned corner tips, ridge makara ornaments,
 * and crowning golden stupa spire + corner victory banners.
 */
export function createTibetanGoldenRoof(
  width: number,
  depth: number,
  height: number,
  mats: ArchMaterials,
  opts?: { doubleEave?: boolean; cornerBanners?: boolean }
): THREE.Group {
  const group = new THREE.Group();

  // Carved crimson & gold dougong bracket gallery beneath the golden eaves
  const subGallery = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.84, height * 0.24, depth * 0.84),
    mats.crimsonTimber
  );
  subGallery.position.y = height * 0.12;
  subGallery.castShadow = true;
  subGallery.receiveShadow = true;
  group.add(subGallery);

  const bracketBand = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.90, height * 0.10, depth * 0.90),
    mats.darkGold
  );
  bracketBand.position.y = height * 0.26;
  group.add(bracketBand);

  const buildEaveTier = (
    tierW: number,
    tierD: number,
    tierH: number,
    yBase: number,
    ridgeRatio: number
  ) => {
    const segX = 16;
    const segZ = 12;
    const geom = new THREE.PlaneGeometry(tierW, tierD, segX, segZ);
    geom.rotateX(-Math.PI * 0.5);

    const pos = geom.attributes.position;
    const hw = tierW * 0.5;
    const hd = tierD * 0.5;
    const ridgeHalfX = hw * ridgeRatio;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const ax = Math.abs(x);
      const az = Math.abs(z);

      // Distance from central hip-and-gable ridge line segment [-ridgeHalfX, ridgeHalfX] at z=0
      const dxRidge = Math.max(0, ax - ridgeHalfX);
      const normX = hw > ridgeHalfX ? dxRidge / Math.max(hw - ridgeHalfX, 0.01) : 0;
      const normZ = az / Math.max(hd, 0.01);
      const dEdge = Math.min(1.0, Math.max(normX, normZ));

      // Concave swooping Tibetan-Chinese roof curve (ju-zhe)
      const curveY = Math.pow(1.0 - dEdge, 1.48) * tierH;

      // Sweeping upturned flying eaves at the four corners (feiyan)
      const cornerFactor = Math.pow(Math.min(1.0, (ax / Math.max(hw, 0.01)) * (az / Math.max(hd, 0.01))), 2.2);
      const upturn = cornerFactor * tierH * 0.34;

      // Subtle flared overhang outward at corners
      const flare = 1.0 + cornerFactor * 0.085;
      pos.setXYZ(i, x * flare, yBase + curveY + upturn, z * flare);
    }
    geom.computeVertexNormals();

    const roofMesh = new THREE.Mesh(geom, mats.goldRoof);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    group.add(roofMesh);

    // Underside soffit thickness so the eave never looks paper-thin from below
    const soffitGeom = geom.clone();
    const sPos = soffitGeom.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      sPos.setY(i, sPos.getY(i) - 0.06);
    }
    soffitGeom.computeVertexNormals();
    const soffitMat = mats.darkTimber.clone();
    soffitMat.side = THREE.BackSide;
    const soffit = new THREE.Mesh(soffitGeom, soffitMat);
    group.add(soffit);

    // Four gilded diagonal hip ridges (`垂脊`)
    const cornerSigns: Array<[number, number]> = [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ];
    for (const [sx, sz] of cornerSigns) {
      const p0 = new THREE.Vector3(sx * ridgeHalfX, yBase + tierH + 0.05, 0);
      const pMid = new THREE.Vector3(
        sx * (ridgeHalfX + (hw - ridgeHalfX) * 0.56),
        yBase + tierH * 0.38,
        sz * hd * 0.56
      );
      const pEnd = new THREE.Vector3(
        sx * hw * 1.08,
        yBase + tierH * 0.34 + 0.06,
        sz * hd * 1.08
      );
      const curve = new THREE.QuadraticBezierCurve3(p0, pMid, pEnd);
      const ridgeGeo = new THREE.TubeGeometry(curve, 12, 0.055, 6, false);
      const ridgeMesh = new THREE.Mesh(ridgeGeo, mats.gold);
      group.add(ridgeMesh);

      // Corner gilded ornament tip (`套兽 / 翘角饰`)
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 6), mats.gold);
      tip.position.copy(pEnd).add(new THREE.Vector3(0, 0.11, 0));
      tip.rotation.z = -sx * 0.28;
      tip.rotation.x = sz * 0.28;
      group.add(tip);
    }
  };

  if (opts?.doubleEave) {
    // Lower skirt eave
    buildEaveTier(width * 1.06, depth * 1.06, height * 0.44, height * 0.22, 0.48);
    // Upper recessed clerestory drum
    const drum = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.64, height * 0.34, depth * 0.58),
      mats.redWall
    );
    drum.position.y = height * 0.56;
    drum.castShadow = true;
    group.add(drum);

    const drumBand = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.68, height * 0.10, depth * 0.62),
      mats.bianma
    );
    drumBand.position.y = height * 0.72;
    group.add(drumBand);

    // Upper crowning golden Xieshan roof
    const topBase = height * 0.72;
    const topH = height * 0.56;
    buildEaveTier(width * 0.84, depth * 0.78, topH, topBase, 0.46);

    // Main horizontal golden ridge beam (`正脊`)
    const ridgeLen = width * 0.84 * 0.48;
    const mainRidge = new THREE.Mesh(
      new THREE.BoxGeometry(ridgeLen, 0.14, 0.13),
      mats.gold
    );
    mainRidge.position.y = topBase + topH + 0.07;
    group.add(mainRidge);

    // Makara / Dragon ridge end terminals (`摩羯鱼吻兽`)
    for (const sx of [-1, 1]) {
      const chiwen = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.38, 6),
        mats.gold
      );
      chiwen.position.set(sx * (ridgeLen * 0.5 + 0.04), topBase + topH + 0.22, 0);
      chiwen.rotation.z = -sx * 0.32;
      group.add(chiwen);
    }

    // Central Golden Jewel Finial (`金宝瓶塔刹`)
    const finial = createVictoryBanner(0.92, mats.gold, mats.darkGold);
    finial.position.y = topBase + topH + 0.12;
    group.add(finial);
  } else {
    const topBase = height * 0.26;
    const topH = height * 0.74;
    buildEaveTier(width, depth, topH, topBase, 0.44);

    const ridgeLen = width * 0.46;
    const mainRidge = new THREE.Mesh(
      new THREE.BoxGeometry(ridgeLen, 0.11, 0.10),
      mats.gold
    );
    mainRidge.position.y = topBase + topH + 0.05;
    group.add(mainRidge);

    for (const sx of [-1, 1]) {
      const chiwen = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 6), mats.gold);
      chiwen.position.set(sx * (ridgeLen * 0.5 + 0.02), topBase + topH + 0.16, 0);
      chiwen.rotation.z = -sx * 0.28;
      group.add(chiwen);
    }

    const finial = createVictoryBanner(0.68, mats.gold, mats.darkGold);
    finial.position.y = topBase + topH + 0.08;
    group.add(finial);
  }

  if (opts?.cornerBanners) {
    const bannerY = height * 0.28;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const vb = createVictoryBanner(0.54, mats.gold, mats.darkGold);
        vb.position.set(sx * width * 0.42, bannerY, sz * depth * 0.42);
        group.add(vb);
      }
    }
  }

  return group;
}

/**
 * Creates the iconic Tibetan gilded Twin Deer & Eight-Spoked Dharma Wheel (`双鹿法轮`).
 */
export function createDharmaWheelAndDeer(
  scale: number,
  goldMat: THREE.MeshStandardMaterial,
  darkGoldMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();

  // Stepped lotus pedestal
  const ped = new THREE.Mesh(
    new THREE.BoxGeometry(1.7 * scale, 0.14 * scale, 0.36 * scale),
    darkGoldMat
  );
  ped.position.y = 0.07 * scale;
  g.add(ped);

  // Dharma Wheel (法轮)
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(0, 0.58 * scale, 0);

  const outerRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.36 * scale, 0.042 * scale, 10, 24),
    goldMat
  );
  wheelGroup.add(outerRim);

  const innerRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.14 * scale, 0.028 * scale, 8, 16),
    darkGoldMat
  );
  wheelGroup.add(innerRim);

  const hub = new THREE.Mesh(
    new THREE.SphereGeometry(0.085 * scale, 10, 10),
    goldMat
  );
  wheelGroup.add(hub);

  // 8 spokes
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018 * scale, 0.024 * scale, 0.68 * scale, 6),
      goldMat
    );
    spoke.rotation.z = angle;
    wheelGroup.add(spoke);

    // Outer perimeter jewel bead
    const bead = new THREE.Mesh(
      new THREE.SphereGeometry(0.036 * scale, 6, 6),
      goldMat
    );
    bead.position.set(Math.cos(angle) * 0.42 * scale, Math.sin(angle) * 0.42 * scale, 0);
    wheelGroup.add(bead);
  }

  // Pedestal stem beneath wheel
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.10 * scale, 0.16 * scale, 0.16 * scale, 10),
    goldMat
  );
  stem.position.y = -0.38 * scale;
  wheelGroup.add(stem);
  g.add(wheelGroup);

  // Two symmetrical kneeling golden deer (`双鹿`) facing the wheel
  for (const side of [-1, 1]) {
    const deer = new THREE.Group();
    deer.position.set(side * 0.62 * scale, 0.14 * scale, 0);

    // Reclining torso
    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.095 * scale, 0.24 * scale, 6, 10),
      goldMat
    );
    torso.rotation.z = Math.PI * 0.5;
    torso.position.set(side * 0.05 * scale, 0.12 * scale, 0);
    deer.add(torso);

    // Graceful upright neck angling toward wheel
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042 * scale, 0.064 * scale, 0.26 * scale, 8),
      goldMat
    );
    neck.position.set(-side * 0.08 * scale, 0.27 * scale, 0);
    neck.rotation.z = side * 0.24;
    deer.add(neck);

    // Head facing inward
    const head = new THREE.Mesh(
      new THREE.ConeGeometry(0.055 * scale, 0.16 * scale, 8),
      goldMat
    );
    head.rotation.z = side * Math.PI * 0.52;
    head.position.set(-side * 0.14 * scale, 0.39 * scale, 0);
    deer.add(head);

    // Delicate antlers
    for (const az of [-0.025, 0.025]) {
      const antler = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008 * scale, 0.012 * scale, 0.14 * scale, 5),
        darkGoldMat
      );
      antler.position.set(-side * 0.07 * scale, 0.47 * scale, az * scale);
      antler.rotation.z = -side * 0.25;
      deer.add(antler);
    }

    g.add(deer);
  }

  return g;
}

/**
 * Creates the grand jewel-inlaid Dalai Lama Gilded Stupa (`鎏金灵塔`) for the Red Palace cutaway hall.
 */
export function createGoldenStupa(height: number, mats: ArchMaterials): THREE.Group {
  const g = new THREE.Group();
  const s = height / 4.2;

  // 1. Stepped square Lion Throne Base (`须弥座基座`)
  const stepSizes: Array<[number, number, number]> = [
    [1.75, 0.26, 0.13],
    [1.52, 0.24, 0.38],
    [1.30, 0.36, 0.68],
    [1.42, 0.18, 0.95],
  ];
  for (const [w, h, y] of stepSizes) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(w * s, h * s, w * s),
      y > 0.5 && y < 0.8 ? mats.darkGold : mats.gold
    );
    step.position.y = y * s;
    step.castShadow = true;
    step.receiveShadow = true;
    g.add(step);
  }

  // Jewel-inlaid turquoise, coral & lapis cabochons along the Lion Throne facade
  const jewelMats = [mats.turquoise, mats.coral, mats.lapis];
  const jewelGeo = new THREE.SphereGeometry(0.055 * s, 8, 8);
  for (let i = -2; i <= 2; i++) {
    const jm = jewelMats[(i + 6) % jewelMats.length];
    const j1 = new THREE.Mesh(jewelGeo, jm);
    j1.position.set(i * 0.24 * s, 0.68 * s, 0.67 * s);
    g.add(j1);
    const j2 = new THREE.Mesh(jewelGeo, jm);
    j2.position.set(0.67 * s, 0.68 * s, i * 0.24 * s);
    g.add(j2);
  }

  // 2. Stepped lotus terrace (`阶梯塔座`)
  for (let i = 0; i < 3; i++) {
    const w = (1.16 - i * 0.14) * s;
    const terrace = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.13 * s, w),
      i === 1 ? mats.darkGold : mats.gold
    );
    terrace.position.y = (1.10 + i * 0.13) * s;
    g.add(terrace);
  }

  // 3. Sculpted Bumpa (`宝瓶塔腹` - bulbous inverted-vase golden stupa body)
  const bumpaProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.42 * s, 1.44 * s),
    new THREE.Vector2(0.52 * s, 1.58 * s),
    new THREE.Vector2(0.64 * s, 1.88 * s),
    new THREE.Vector2(0.62 * s, 2.22 * s),
    new THREE.Vector2(0.46 * s, 2.48 * s),
    new THREE.Vector2(0.28 * s, 2.58 * s),
  ];
  const bumpaGeo = new THREE.LatheGeometry(bumpaProfile, 24);
  const bumpa = new THREE.Mesh(bumpaGeo, mats.gold);
  bumpa.castShadow = true;
  bumpa.receiveShadow = true;
  g.add(bumpa);

  // Recessed shrine doorway frame (`塔门佛龛`) on front & right faces
  for (const rotY of [0, Math.PI * 0.5]) {
    const nicheGroup = new THREE.Group();
    nicheGroup.rotation.y = rotY;
    const archFrame = new THREE.Mesh(
      new THREE.TorusGeometry(0.18 * s, 0.042 * s, 8, 16, Math.PI),
      mats.darkGold
    );
    archFrame.position.set(0, 2.02 * s, 0.62 * s);
    nicheGroup.add(archFrame);

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32 * s, 0.40 * s),
      mats.crimsonTimber
    );
    backing.position.set(0, 1.94 * s, 0.61 * s);
    nicheGroup.add(backing);

    // Tiny golden Buddha figure inside niche
    const buddha = new THREE.Mesh(
      new THREE.ConeGeometry(0.08 * s, 0.24 * s, 8),
      mats.gold
    );
    buddha.position.set(0, 1.90 * s, 0.63 * s);
    nicheGroup.add(buddha);
    const buddhaHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.048 * s, 8, 8),
      mats.gold
    );
    buddhaHead.position.set(0, 2.05 * s, 0.63 * s);
    nicheGroup.add(buddhaHead);

    // Turquoise & coral garlands around the Bumpa waist
    const jewelRing = new THREE.Mesh(
      new THREE.SphereGeometry(0.042 * s, 8, 8),
      mats.turquoise
    );
    jewelRing.position.set(0, 2.26 * s, 0.60 * s);
    nicheGroup.add(jewelRing);

    g.add(nicheGroup);
  }

  // 4. Harmika (`塔脖 / 方形平头`)
  const harmika = new THREE.Mesh(
    new THREE.BoxGeometry(0.46 * s, 0.22 * s, 0.46 * s),
    mats.darkGold
  );
  harmika.position.y = 2.68 * s;
  g.add(harmika);

  // 5. Thirteen Golden Umbrella Spire Rings (`十三天相轮`)
  const spireHeight = 0.92 * s;
  const spireStart = 2.80 * s;
  const coreSpire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04 * s, 0.16 * s, spireHeight, 14),
    mats.darkGold
  );
  coreSpire.position.y = spireStart + spireHeight * 0.5;
  g.add(coreSpire);

  for (let i = 0; i < 13; i++) {
    const t = i / 12;
    const rad = (0.21 - t * 0.13) * s;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(rad, 0.022 * s, 6, 18),
      mats.gold
    );
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = spireStart + t * spireHeight;
    g.add(ring);
  }

  // 6. Lotus Canopy & Crescent Moon + Sun Finial (`华盖与日月宝顶`)
  const canopy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * s, 0.24 * s, 0.08 * s, 16),
    mats.gold
  );
  canopy.position.y = 3.78 * s;
  g.add(canopy);

  const crescent = new THREE.Mesh(
    new THREE.TorusGeometry(0.10 * s, 0.024 * s, 8, 14, Math.PI),
    mats.gold
  );
  crescent.rotation.z = Math.PI;
  crescent.position.y = 3.96 * s;
  g.add(crescent);

  const sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.068 * s, 10, 10),
    mats.gold
  );
  sunOrb.position.y = 4.02 * s;
  g.add(sunOrb);

  const flameTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.042 * s, 0.16 * s, 8),
    mats.gold
  );
  flameTip.position.y = 4.15 * s;
  g.add(flameTip);

  return g;
}

/**
 * Creates a miniature Tibetan White Stupa (`白塔 / Chorten`) for Shol village & mountain terraces.
 */
export function createWhiteStupa(scale: number, mats: ArchMaterials): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.95 * scale, 0.36 * scale, 0.95 * scale),
    mats.whiteWall
  );
  base.position.y = 0.18 * scale;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const step = new THREE.Mesh(
    new THREE.BoxGeometry(0.74 * scale, 0.26 * scale, 0.74 * scale),
    mats.whiteWall
  );
  step.position.y = 0.49 * scale;
  g.add(step);

  const redBand = new THREE.Mesh(
    new THREE.BoxGeometry(0.76 * scale, 0.08 * scale, 0.76 * scale),
    mats.redWall
  );
  redBand.position.y = 0.62 * scale;
  g.add(redBand);

  const dome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32 * scale, 0.24 * scale, 0.56 * scale, 14),
    mats.whiteWall
  );
  dome.position.y = 0.92 * scale;
  dome.castShadow = true;
  g.add(dome);

  const domeCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.32 * scale, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    mats.whiteWall
  );
  domeCap.position.y = 1.20 * scale;
  g.add(domeCap);

  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(0.14 * scale, 0.58 * scale, 10),
    mats.gold
  );
  spire.position.y = 1.72 * scale;
  g.add(spire);

  const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.055 * scale, 8, 8),
    mats.gold
  );
  finial.position.y = 2.04 * scale;
  g.add(finial);

  return g;
}

export interface WindowPlacement {
  x: number;
  y: number;
  z: number;
  rotY: number;
  w?: number;
  h?: number;
  awning?: boolean;
  slopeTilt?: number;
}

/**
 * Instanced Tibetan window bank builder:
 * builds deeply recessed black trapezoidal frames, carved lintels, warm glowing interior glass,
 * and optional red-white-gold Tibetan silk sun-awnings (`遮阳彩帷`) in only 4 draw calls!
 */
export function buildInstancedTibetanWindows(
  placements: WindowPlacement[],
  mats: ArchMaterials
): THREE.Group {
  const group = new THREE.Group();
  const count = placements.length;
  if (count === 0) return group;

  const awningPlacements = placements.filter((p) => p.awning);

  const frameGeo = new THREE.BoxGeometry(1.0, 1.0, 0.10);
  const glassGeo = new THREE.BoxGeometry(0.66, 0.72, 0.12);
  const lintelGeo = new THREE.BoxGeometry(1.18, 0.18, 0.20);
  const awningGeo = new THREE.BoxGeometry(1.04, 0.36, 0.18);

  const frameInst = new THREE.InstancedMesh(frameGeo, mats.windowFrame, count);
  const glassInst = new THREE.InstancedMesh(glassGeo, mats.windowGlass, count);
  const lintelInst = new THREE.InstancedMesh(lintelGeo, mats.crimsonTimber, count);
  const awningInst =
    awningPlacements.length > 0
      ? new THREE.InstancedMesh(awningGeo, mats.awningRed, awningPlacements.length)
      : null;

  const dummy = new THREE.Object3D();
  const forward = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const p = placements[i];
    const w = p.w ?? 0.42;
    const h = p.h ?? 0.54;
    const tilt = p.slopeTilt ?? 0.08;

    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(-tilt, p.rotY, 0, 'YXZ');
    dummy.scale.set(w, h, 1);
    dummy.updateMatrix();
    frameInst.setMatrixAt(i, dummy.matrix);

    // Slight forward offset for glowing inner window pane
    forward.set(0, 0, 0.015).applyAxisAngle(new THREE.Vector3(0, 1, 0), p.rotY);
    dummy.position.set(p.x + forward.x, p.y - h * 0.03, p.z + forward.z);
    dummy.rotation.set(-tilt, p.rotY, 0, 'YXZ');
    dummy.scale.set(w, h, 1);
    dummy.updateMatrix();
    glassInst.setMatrixAt(i, dummy.matrix);

    // Stepped carved wooden lintel above black frame
    forward.set(0, 0, 0.04).applyAxisAngle(new THREE.Vector3(0, 1, 0), p.rotY);
    dummy.position.set(p.x + forward.x, p.y + h * 0.54, p.z + forward.z);
    dummy.rotation.set(0, p.rotY, 0, 'YXZ');
    dummy.scale.set(w, h, 1);
    dummy.updateMatrix();
    lintelInst.setMatrixAt(i, dummy.matrix);
  }

  if (awningInst) {
    for (let i = 0; i < awningPlacements.length; i++) {
      const p = awningPlacements[i];
      const w = p.w ?? 0.42;
      const h = p.h ?? 0.54;
      forward.set(0, 0, 0.12).applyAxisAngle(new THREE.Vector3(0, 1, 0), p.rotY);
      dummy.position.set(p.x + forward.x, p.y + h * 0.28, p.z + forward.z);
      dummy.rotation.set(0.32, p.rotY, 0, 'YXZ');
      dummy.scale.set(w, h, 1);
      dummy.updateMatrix();
      awningInst.setMatrixAt(i, dummy.matrix);
    }
    awningInst.instanceMatrix.needsUpdate = true;
    group.add(awningInst);
  }

  frameInst.instanceMatrix.needsUpdate = true;
  glassInst.instanceMatrix.needsUpdate = true;
  lintelInst.instanceMatrix.needsUpdate = true;

  group.add(frameInst, glassInst, lintelInst);
  return group;
}
