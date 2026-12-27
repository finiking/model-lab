import * as THREE from 'three';
import { TextureLibrary } from './textures';

export interface ArchitectureSystem {
  group: THREE.Group;
  windowMaterial: THREE.MeshStandardMaterial;
  lanternMaterial: THREE.MeshStandardMaterial;
  talismanMaterial: THREE.MeshStandardMaterial;
  swayingLanterns: Array<{ group: THREE.Object3D; phase: number; speed: number }>;
  incenseWisps: Array<{ mesh: THREE.Mesh; basePos: THREE.Vector3; phase: number }>;
  update: (time: number, camera: THREE.Camera, resonance: number) => void;
}

/**
 * Authentic Song/Tang concave curved hip-and-gable roof (歇山顶) with dramatic upturned flying eaves (飞檐翘角),
 * gilded ridges, and Chiwen (鸱吻) dragon-tail ridge finials!
 */
function buildCurvedHipGableRoof(
  width: number,
  depth: number,
  height: number,
  ridgeWidthRatio: number,
  tileMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial,
  vermilionMat: THREE.MeshStandardMaterial,
  withChiwen = true
): THREE.Group {
  const roof = new THREE.Group();
  const ridgeHalfW = width * 0.5 * ridgeWidthRatio;
  const halfW = width * 0.5;
  const halfD = depth * 0.5;

  const segU = 18;
  const segV = 12;

  // Build 4 sweeping curved roof slopes (Front +Z, Back -Z, Left -X, Right +X)
  const buildSlope = (
    topA: THREE.Vector3,
    topB: THREE.Vector3,
    botA: THREE.Vector3,
    botB: THREE.Vector3,
    flareA: THREE.Vector3,
    flareB: THREE.Vector3
  ): THREE.BufferGeometry => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV; // 0 = ridge top, 1 = eave bottom
      // Classic concave Chinese roof sag curve + upturned eave tip
      const sag = Math.sin(v * Math.PI) * height * 0.24;
      const tipLift = Math.pow(Math.max((v - 0.72) / 0.28, 0), 2.0) * height * 0.22;

      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const pTop = topA.clone().lerp(topB, u);
        const pBot = botA.clone().lerp(botB, u);
        const p = pTop.lerp(pBot, v);

        // Corner flare lift (飞檐翘角) strongest near u=0 and u=1 at eave edge v=1
        const cornerFactor = Math.pow(Math.abs(u - 0.5) * 2.0, 2.4) * Math.pow(v, 1.8);
        const flare = flareA.clone().lerp(flareB, u);

        p.y += -sag + tipLift + cornerFactor * height * 0.36;
        p.x += flare.x * cornerFactor;
        p.z += flare.z * cornerFactor;

        positions.push(p.x, p.y, p.z);
        uvs.push(u * 2.4, v * 1.4);
      }
    }

    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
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
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  const rL = new THREE.Vector3(-ridgeHalfW, height, 0);
  const rR = new THREE.Vector3(ridgeHalfW, height, 0);

  const cFL = new THREE.Vector3(-halfW, 0, halfD);
  const cFR = new THREE.Vector3(halfW, 0, halfD);
  const cBR = new THREE.Vector3(halfW, 0, -halfD);
  const cBL = new THREE.Vector3(-halfW, 0, -halfD);

  const fFL = new THREE.Vector3(-0.75, 0, 0.65);
  const fFR = new THREE.Vector3(0.75, 0, 0.65);
  const fBR = new THREE.Vector3(0.75, 0, -0.65);
  const fBL = new THREE.Vector3(-0.75, 0, -0.65);

  const slopes = [
    buildSlope(rL, rR, cFL, cFR, fFL, fFR), // Front (+Z)
    buildSlope(rR, rL, cBR, cBL, fBR, fBL), // Back (-Z)
    buildSlope(rR, rR, cFR, cBR, fFR, fBR), // East (+X)
    buildSlope(rL, rL, cBL, cFL, fBL, fFL), // West (-X)
  ];

  for (const sGeo of slopes) {
    const mesh = new THREE.Mesh(sGeo, tileMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    roof.add(mesh);
  }

  // Dark vermilion under-eave soffit slab so viewing from below looks solid & architectural
  const soffit = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.86, 0.24, depth * 0.84),
    vermilionMat
  );
  soffit.position.y = 0.08;
  roof.add(soffit);

  // Imperial-gold main ridge beam (正脊)
  const mainRidge = new THREE.Mesh(
    new THREE.BoxGeometry(ridgeHalfW * 2 + 0.45, 0.34, 0.32),
    goldMat
  );
  mainRidge.position.y = height + 0.14;
  roof.add(mainRidge);

  // Four curving gilded hip corner ridges (垂脊/戗脊) with upturned tips
  const corners: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [
    [rL, cFL, fFL],
    [rR, cFR, fFR],
    [rR, cBR, fBR],
    [rL, cBL, fBL],
  ];
  for (const [topP, botP, flare] of corners) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const p = topP.clone().lerp(botP, t);
      const sag = Math.sin(t * Math.PI) * height * 0.24;
      const tipLift = Math.pow(Math.max((t - 0.72) / 0.28, 0), 2.0) * height * 0.22;
      const cf = Math.pow(t, 1.8);
      p.y += -sag + tipLift + cf * height * 0.36 + 0.10;
      p.x += flare.x * cf;
      p.z += flare.z * cf;
      pts.push(p);
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const hipMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.11, 6, false), goldMat);
    roof.add(hipMesh);

    // Upturned gilded eave corner finial horn (翘角仙兽)
    const tip = pts[pts.length - 1];
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.56, 6), goldMat);
    horn.position.set(tip.x + flare.x * 0.22, tip.y + 0.24, tip.z + flare.z * 0.22);
    horn.rotation.set(flare.z * 0.45, 0, -flare.x * 0.45);
    roof.add(horn);
  }

  // Stylized Chiwen (鸱吻) dragon-tail ridge ornaments flanking the main ridge
  if (withChiwen) {
    for (const sign of [-1, 1]) {
      const chiwen = new THREE.Group();
      chiwen.position.set(sign * (ridgeHalfW + 0.12), height + 0.22, 0);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.76, 0.28), goldMat);
      body.position.y = 0.34;
      chiwen.add(body);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.72, 5), goldMat);
      tail.position.set(-sign * 0.18, 0.84, 0);
      tail.rotation.z = sign * 0.42;
      chiwen.add(tail);
      roof.add(chiwen);
    }
    // Central gilded pearl / lotus crown ornament on ridge midpoint (宝珠)
    const pearl = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 1), goldMat);
    pearl.position.set(0, height + 0.58, 0);
    roof.add(pearl);
  }

  return roof;
}

/**
 * Authentic upturned curved polygonal roof (攒尖顶 / 塔檐) for 5-story Octagonal Pagoda & Hexagonal Kiosk!
 */
function buildCurvedPolygonalRoof(
  sides: number,
  outerRadius: number,
  innerRadius: number,
  height: number,
  tileMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial,
  vermilionMat: THREE.MeshStandardMaterial,
  isTopSpire: boolean
): THREE.Group {
  const roof = new THREE.Group();
  const segV = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < sides; s++) {
    const a0 = (s / sides) * Math.PI * 2 + Math.PI / sides;
    const a1 = ((s + 1) / sides) * Math.PI * 2 + Math.PI / sides;

    const baseIdx = positions.length / 3;
    const segU = 6;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV; // 0 top -> 1 eave tip
      const r = THREE.MathUtils.lerp(innerRadius, outerRadius, v);
      const sag = Math.sin(v * Math.PI) * height * 0.22;
      const tipLift = Math.pow(Math.max((v - 0.68) / 0.32, 0), 2.0) * height * 0.28;

      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const ang = THREE.MathUtils.lerp(a0, a1, u);
        const corner = Math.pow(Math.abs(u - 0.5) * 2.0, 2.2) * Math.pow(v, 1.8);
        const radBoost = 1.0 + corner * 0.16;
        const px = Math.cos(ang) * r * radBoost;
        const pz = Math.sin(ang) * r * radBoost;
        const py = height * (1 - v) - sag + tipLift + corner * height * 0.32;

        positions.push(px, py, pz);
        uvs.push(u * 1.2, v * 1.1);
      }
    }

    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = baseIdx + iv * stride + iu;
        const b = a + 1;
        const c = baseIdx + (iv + 1) * stride + iu;
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    // Gilded hip ridge rib along corner angle a0
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 7; i++) {
      const t = i / 7;
      const r = THREE.MathUtils.lerp(innerRadius, outerRadius, t) * (1.0 + Math.pow(t, 1.8) * 0.16);
      const sag = Math.sin(t * Math.PI) * height * 0.22;
      const tipLift = Math.pow(Math.max((t - 0.68) / 0.32, 0), 2.0) * height * 0.28;
      const py = height * (1 - t) - sag + tipLift + Math.pow(t, 1.8) * height * 0.32 + 0.06;
      pts.push(new THREE.Vector3(Math.cos(a0) * r, py, Math.sin(a0) * r));
    }
    const rib = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.065, 5, false),
      goldMat
    );
    roof.add(rib);

    // Upturned gilded finial tip
    const endP = pts[pts.length - 1];
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.32, 5), goldMat);
    finial.position.set(endP.x * 1.03, endP.y + 0.14, endP.z * 1.03);
    roof.add(finial);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, tileMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  roof.add(mesh);

  // Under-eave collar
  const soffit = new THREE.Mesh(
    new THREE.CylinderGeometry(outerRadius * 0.82, outerRadius * 0.82, 0.16, sides),
    vermilionMat
  );
  soffit.rotation.y = Math.PI / sides;
  soffit.position.y = 0.05;
  roof.add(soffit);

  // Crowning lotus-sword golden finial (刹顶) for top roof
  if (isTopSpire) {
    const baseLot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 0.45, sides), goldMat);
    baseLot.position.y = height + 0.15;
    roof.add(baseLot);

    const orb1 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), goldMat);
    orb1.position.y = height + 0.62;
    roof.add(orb1);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 2.35, 8), goldMat);
    spire.position.y = height + 1.95;
    roof.add(spire);
  }

  return roof;
}

/**
 * Helper to build carved white-jade balustrade run (汉白玉云纹石栏)
 */
function buildBalustradeRun(
  start: THREE.Vector3,
  end: THREE.Vector3,
  jadeMat: THREE.MeshStandardMaterial,
  postSpacing = 1.65
): THREE.Group {
  const g = new THREE.Group();
  const diff = end.clone().sub(start);
  const len = diff.length();
  if (len < 0.3) return g;

  const angle = Math.atan2(diff.x, diff.z);
  const mid = start.clone().lerp(end, 0.5);
  g.position.copy(mid);
  g.rotation.y = angle;

  // Base curb & top handrail & carved middle panel
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, len), jadeMat);
  base.position.y = 0.09;
  g.add(base);

  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.12, len), jadeMat);
  rail.position.y = 0.86;
  g.add(rail);

  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.56, len), jadeMat);
  panel.position.y = 0.48;
  g.add(panel);

  const posts = Math.max(2, Math.round(len / postSpacing) + 1);
  const postGeo = new THREE.BoxGeometry(0.22, 1.06, 0.22);
  const capGeo = new THREE.OctahedronGeometry(0.14, 0);
  const postInst = new THREE.InstancedMesh(postGeo, jadeMat, posts);
  const capInst = new THREE.InstancedMesh(capGeo, jadeMat, posts);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < posts; i++) {
    const z = -len * 0.5 + (i / (posts - 1)) * len;
    dummy.position.set(0, 0.53, z);
    dummy.updateMatrix();
    postInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(0, 1.15, z);
    dummy.updateMatrix();
    capInst.setMatrixAt(i, dummy.matrix);
  }
  postInst.instanceMatrix.needsUpdate = true;
  capInst.instanceMatrix.needsUpdate = true;
  g.add(postInst, capInst);

  return g;
}

/**
 * Hanging classical warm palace lantern (宫灯)
 */
function buildPalaceLantern(
  scale: number,
  goldMat: THREE.MeshStandardMaterial,
  lanternMat: THREE.MeshStandardMaterial,
  vermilionMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025 * scale, 0.025 * scale, 0.55 * scale, 5), goldMat);
  cord.position.y = -0.28 * scale;
  g.add(cord);

  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.34 * scale, 0.16 * scale, 6), goldMat);
  capTop.position.y = -0.60 * scale;
  g.add(capTop);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.30 * scale, 0.26 * scale, 0.62 * scale, 6), lanternMat);
  body.position.y = -0.96 * scale;
  g.add(body);

  const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.14 * scale, 0.14 * scale, 6), goldMat);
  capBot.position.y = -1.32 * scale;
  g.add(capBot);

  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.08 * scale, 0.45 * scale, 6), vermilionMat);
  tassel.rotation.x = Math.PI;
  tassel.position.y = -1.60 * scale;
  g.add(tassel);
  return g;
}

/**
 * Classical stone palace lantern (汉白玉石灯笼)
 */
function buildStoneLantern(
  jadeMat: THREE.MeshStandardMaterial,
  lanternMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.35, 6), jadeMat);
  base.position.y = 0.17;
  g.add(base);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.95, 6), jadeMat);
  shaft.position.y = 0.82;
  g.add(shaft);

  const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.42, 6), lanternMat);
  chamber.position.y = 1.48;
  g.add(chamber);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.34, 6), jadeMat);
  cap.position.y = 1.84;
  g.add(cap);
  return g;
}

/**
 * Bronze incense cauldron (青铜仙鼎) with ethereal rising wisps
 */
function buildIncenseCauldron(
  bronzeMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial,
  jadeMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.88, 0.45, 8), jadeMat);
  plinth.position.y = 0.22;
  g.add(plinth);

  // Three curved bronze legs
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.65, 6), bronzeMat);
    leg.position.set(Math.cos(a) * 0.38, 0.72, Math.sin(a) * 0.38);
    g.add(leg);
  }

  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 10), bronzeMat);
  bowl.scale.set(1.0, 0.72, 1.0);
  bowl.position.y = 1.24;
  g.add(bowl);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.07, 8, 18), goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.56;
  g.add(rim);

  // Twin vertical bronze handles (鼎耳)
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 6, 12), goldMat);
    ear.position.set(s * 0.52, 1.72, 0);
    g.add(ear);
  }

  return g;
}

/**
 * 1. Summit Immortal Grand Pavilion (蓬莱玉清主殿) — triple-eaved sweeping hip-and-gable roof
 * Grounded solidly at Main Peak summit terrace (0, 14.0, -8.5)
 */
function buildGrandPavilion(
  mats: {
    tile: THREE.MeshStandardMaterial;
    jade: THREE.MeshStandardMaterial;
    vermilion: THREE.MeshStandardMaterial;
    gold: THREE.MeshStandardMaterial;
    window: THREE.MeshStandardMaterial;
    lantern: THREE.MeshStandardMaterial;
    bronze: THREE.MeshStandardMaterial;
  },
  swayingLanterns: ArchitectureSystem['swayingLanterns'],
  incenseWisps: ArchitectureSystem['incenseWisps'],
  mistMat: THREE.MeshBasicMaterial
): THREE.Group {
  const palace = new THREE.Group();
  palace.name = 'GrandPavilion';
  palace.position.set(0, 14.0, -8.5);

  // Two-tier carved white-jade Sumeru terrace plinth (须弥座台基: Y=0 -> 2.0, world Y=14.0 -> 16.0)
  const tier1 = new THREE.Mesh(new THREE.BoxGeometry(19.2, 1.1, 14.8), mats.jade);
  tier1.position.y = 0.55;
  tier1.castShadow = true;
  tier1.receiveShadow = true;
  palace.add(tier1);

  const tier2 = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.9, 12.6), mats.jade);
  tier2.position.y = 1.55;
  tier2.castShadow = true;
  tier2.receiveShadow = true;
  palace.add(tier2);

  // White-jade balustrades framing the terrace perimeter (leaving central South stair opening!)
  const bY = 1.1;
  palace.add(buildBalustradeRun(new THREE.Vector3(-9.4, bY, 7.2), new THREE.Vector3(-2.6, bY, 7.2), mats.jade));
  palace.add(buildBalustradeRun(new THREE.Vector3(2.6, bY, 7.2), new THREE.Vector3(9.4, bY, 7.2), mats.jade));
  palace.add(buildBalustradeRun(new THREE.Vector3(-9.4, bY, -7.2), new THREE.Vector3(9.4, bY, -7.2), mats.jade));
  palace.add(buildBalustradeRun(new THREE.Vector3(-9.4, bY, -7.2), new THREE.Vector3(-9.4, bY, 7.2), mats.jade));
  palace.add(buildBalustradeRun(new THREE.Vector3(9.4, bY, -7.2), new THREE.Vector3(9.4, bY, 7.2), mats.jade));

  // Upper terrace short front flights
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.22, 0.45), mats.jade);
    step.position.set(0, 1.1 + s * 0.18, 6.8 - s * 0.34);
    palace.add(step);
  }

  // --- Tier 1 Main Hall (floor Y = 2.0 -> eave Y = 6.4) ---
  const core1 = new THREE.Mesh(new THREE.BoxGeometry(11.8, 4.3, 8.2), mats.vermilion);
  core1.position.y = 4.15;
  core1.castShadow = true;
  core1.receiveShadow = true;
  palace.add(core1);

  // Glowing golden lattice windows along front, back, and sides of Main Hall
  const winGeoF = new THREE.PlaneGeometry(1.75, 2.65);
  for (let i = -2; i <= 2; i++) {
    const wFront = new THREE.Mesh(winGeoF, mats.window);
    wFront.position.set(i * 2.15, 4.1, 4.13);
    palace.add(wFront);

    const wBack = new THREE.Mesh(winGeoF, mats.window);
    wBack.position.set(i * 2.15, 4.1, -4.13);
    wBack.rotation.y = Math.PI;
    palace.add(wBack);
  }
  const winGeoS = new THREE.PlaneGeometry(1.85, 2.55);
  for (const sSign of [-1, 1]) {
    for (let j = -1; j <= 1; j++) {
      const wSide = new THREE.Mesh(winGeoS, mats.window);
      wSide.position.set(sSign * 5.93, 4.1, j * 2.35);
      wSide.rotation.y = sSign * Math.PI * 0.5;
      palace.add(wSide);
    }
  }

  // Peristyle Vermilion Columns (朱漆廊柱) + layered DouGong brackets (斗拱)
  const colGeo = new THREE.CylinderGeometry(0.24, 0.27, 4.4, 10);
  const colXs = [-6.8, -4.1, -1.4, 1.4, 4.1, 6.8];
  const colZs = [-5.0, 5.0];
  for (const cx of colXs) {
    for (const cz of colZs) {
      const col = new THREE.Mesh(colGeo, mats.vermilion);
      col.position.set(cx, 4.2, cz);
      col.castShadow = true;
      palace.add(col);

      // White-jade pillar drum base (柱础)
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.34, 10), mats.jade);
      drum.position.set(cx, 2.17, cz);
      palace.add(drum);

      // Layered DouGong bracket cluster (斗拱)
      const dg1 = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.26, 0.74), mats.gold);
      dg1.position.set(cx, 6.26, cz);
      palace.add(dg1);
      const dg2 = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.24, 1.02), mats.vermilion);
      dg2.position.set(cx, 6.50, cz);
      palace.add(dg2);
    }
  }
  // Side intermediate columns
  for (const sx of [-6.8, 6.8]) {
    for (const sz of [-1.7, 1.7]) {
      const col = new THREE.Mesh(colGeo, mats.vermilion);
      col.position.set(sx, 4.2, sz);
      palace.add(col);
      const dg = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.32, 0.84), mats.gold);
      dg.position.set(sx, 6.32, sz);
      palace.add(dg);
    }
  }

  // Horizontal gilded architrave beams
  const beamF = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.36, 0.38), mats.gold);
  beamF.position.set(0, 6.18, 5.0);
  palace.add(beamF);
  const beamB = beamF.clone();
  beamB.position.z = -5.0;
  palace.add(beamB);

  // Imperial horizontal plaque above main entrance (蓬莱玉清匾额)
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 0.18), mats.gold);
  plaque.position.set(0, 5.75, 5.18);
  palace.add(plaque);
  const plaqueInner = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.72, 0.20), mats.vermilion);
  plaqueInner.position.set(0, 5.75, 5.20);
  palace.add(plaqueInner);

  // First sweeping curved eave skirt (第一重檐)
  const roof1 = buildCurvedHipGableRoof(17.8, 13.4, 2.35, 0.56, mats.tile, mats.gold, mats.vermilion, false);
  roof1.position.y = 6.55;
  palace.add(roof1);

  // --- Tier 2 Upper Hall (Y = 8.4 -> 11.4) ---
  const core2 = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.0, 6.4), mats.vermilion);
  core2.position.y = 9.9;
  core2.castShadow = true;
  palace.add(core2);

  const winGeo2 = new THREE.PlaneGeometry(1.45, 1.95);
  for (let i = -2; i <= 2; i++) {
    const wf = new THREE.Mesh(winGeo2, mats.window);
    wf.position.set(i * 1.75, 9.9, 3.23);
    palace.add(wf);
    const wb = new THREE.Mesh(winGeo2, mats.window);
    wb.position.set(i * 1.75, 9.9, -3.23);
    wb.rotation.y = Math.PI;
    palace.add(wb);
  }

  // Tier 2 colonnade & DouGong
  const colGeo2 = new THREE.CylinderGeometry(0.19, 0.21, 3.0, 8);
  for (const cx of [-5.2, -2.6, 0, 2.6, 5.2]) {
    for (const cz of [-3.6, 3.6]) {
      const c = new THREE.Mesh(colGeo2, mats.vermilion);
      c.position.set(cx, 9.9, cz);
      palace.add(c);
      const dg = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.28, 0.72), mats.gold);
      dg.position.set(cx, 11.35, cz);
      palace.add(dg);
    }
  }

  // Second sweeping curved eave (第二重檐)
  const roof2 = buildCurvedHipGableRoof(14.4, 10.6, 2.25, 0.52, mats.tile, mats.gold, mats.vermilion, false);
  roof2.position.y = 11.45;
  palace.add(roof2);

  // --- Tier 3 Crowning Belvedere & Main Hip-Gable Roof (第三重檐歇山顶 -> ridge Y=16.4, world Y=30.4) ---
  const core3 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.1, 4.4), mats.vermilion);
  core3.position.y = 13.7;
  palace.add(core3);
  for (let i = -1; i <= 1; i++) {
    const w3f = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), mats.window);
    w3f.position.set(i * 1.95, 13.75, 2.23);
    palace.add(w3f);
    const w3b = w3f.clone();
    w3b.position.z = -2.23;
    w3b.rotation.y = Math.PI;
    palace.add(w3b);
  }

  const roof3 = buildCurvedHipGableRoof(10.6, 7.6, 2.45, 0.46, mats.tile, mats.gold, mats.vermilion, true);
  roof3.position.y = 14.65;
  palace.add(roof3);

  // Hanging Palace Lanterns under front eaves
  const lanternXs = [-5.4, -2.7, 2.7, 5.4];
  lanternXs.forEach((lx, idx) => {
    const l = buildPalaceLantern(0.85, mats.gold, mats.lantern, mats.vermilion);
    l.position.set(lx, 6.45, 5.65);
    palace.add(l);
    swayingLanterns.push({ group: l, phase: idx * 1.1, speed: 1.4 + idx * 0.15 });
  });

  // Two Bronze Incense Cauldrons (青铜仙鼎) flanking the front plaza with rising incense wisps
  const wispGeo = new THREE.PlaneGeometry(1.8, 1.8);
  for (const s of [-1, 1]) {
    const cauldron = buildIncenseCauldron(mats.bronze, mats.gold, mats.jade);
    cauldron.position.set(s * 4.4, 1.1, 6.1);
    palace.add(cauldron);

    for (let k = 0; k < 3; k++) {
      const wisp = new THREE.Mesh(wispGeo, mistMat);
      const baseWorld = new THREE.Vector3(s * 4.4, 14.0 + 3.0 + k * 1.2, -8.5 + 6.1);
      wisp.position.set(s * 4.4, 3.0 + k * 1.2, 6.1);
      wisp.renderOrder = 5;
      palace.add(wisp);
      incenseWisps.push({ mesh: wisp, basePos: baseWorld, phase: k * 2.1 + (s > 0 ? 1.0 : 0) });
    }
  }

  return palace;
}

/**
 * Grand White-Jade Ceremonial Stairway with carved imperial dragon-cloud central relief ramp (丹陛石御道)
 * connecting Yaochi Terrace (Y=7.6, Z=2.6) to Summit Terrace (Y=15.05, Z=-1.5)
 */
function buildSummitStairway(
  jadeMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial,
  lanternMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const start = new THREE.Vector3(0.3, 7.62, 2.8);
  const end = new THREE.Vector3(0.0, 15.05, -1.5);
  const steps = 22;
  const stairW = 5.4;

  const stepGeo = new THREE.BoxGeometry(stairW, 0.36, 0.48);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = start.clone().lerp(end, t);
    const step = new THREE.Mesh(stepGeo, jadeMat);
    step.position.set(p.x, p.y - 0.16, p.z);
    step.castShadow = true;
    step.receiveShadow = true;
    g.add(step);

    const skirtH = 2.6 + t * 2.4;
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(stairW + 0.5, skirtH, 0.52), jadeMat);
    skirt.position.set(p.x, p.y - skirtH * 0.5 - 0.18, p.z);
    g.add(skirt);
  }

  // Carved Imperial Dragon-Cloud Central Relief Ramp (丹陛石御道) dividing twin staircases
  const diff = end.clone().sub(start);
  const rampLen = diff.length();
  const mid = start.clone().lerp(end, 0.5);
  const pitch = Math.atan2(diff.y, Math.sqrt(diff.x * diff.x + diff.z * diff.z));
  const yaw = Math.atan2(diff.x, diff.z);

  const rampSlab = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.36, rampLen), jadeMat);
  rampSlab.position.copy(mid).add(new THREE.Vector3(0, 0.14, 0));
  rampSlab.rotation.order = 'YXZ';
  rampSlab.rotation.y = yaw;
  rampSlab.rotation.x = -pitch;
  rampSlab.castShadow = true;
  g.add(rampSlab);

  // Gilded relief frame trim along the central imperial slab
  const trimSlab = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.42, rampLen * 0.92), goldMat);
  trimSlab.position.copy(mid).add(new THREE.Vector3(0, 0.16, 0));
  trimSlab.rotation.order = 'YXZ';
  trimSlab.rotation.y = yaw;
  trimSlab.rotation.x = -pitch;
  g.add(trimSlab);

  // Twin side carved rails + flanking stone lanterns at foot and mid-flight
  for (const s of [-1, 1]) {
    const railCurve = new THREE.LineCurve3(
      new THREE.Vector3(start.x + s * (stairW * 0.5 + 0.14), start.y + 0.78, start.z),
      new THREE.Vector3(end.x + s * (stairW * 0.5 + 0.14), end.y + 0.78, end.z)
    );
    const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 8, 0.15, 6, false), jadeMat);
    g.add(rail);

    const lanFoot = buildStoneLantern(jadeMat, lanternMat);
    lanFoot.position.set(start.x + s * 3.4, start.y, start.z + 0.7);
    g.add(lanFoot);
  }

  return g;
}

/**
 * 2. East 5-Story Octagonal Sword-Vault Pagoda (五层藏剑阁)
 * Grounded solidly at East Peak (31.0, 11.2, 2.0)
 */
function buildSwordVaultPagoda(mats: {
  tile: THREE.MeshStandardMaterial;
  jade: THREE.MeshStandardMaterial;
  vermilion: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  window: THREE.MeshStandardMaterial;
}): THREE.Group {
  const pagoda = new THREE.Group();
  pagoda.name = 'SwordVaultPagoda';
  pagoda.position.set(31.0, 11.2, 2.0);

  // Two-tier carved octagonal white-jade terrace plinth (Y = 0 -> 1.6)
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.0, 0.95, 8), mats.jade);
  base1.position.y = 0.47;
  base1.castShadow = true;
  base1.receiveShadow = true;
  pagoda.add(base1);

  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.0, 0.65, 8), mats.jade);
  base2.position.y = 1.25;
  base2.castShadow = true;
  base2.receiveShadow = true;
  pagoda.add(base2);

  // Five gracefully tapering octagonal stories
  let curY = 1.56;
  const stories = 5;
  for (let s = 0; s < stories; s++) {
    const shrink = 1.0 - s * 0.115;
    const coreR = 3.15 * shrink;
    const storyH = 3.05 * (1.0 - s * 0.065);
    const eaveOuterR = coreR * 1.64;
    const roofH = 1.38 * (1.0 - s * 0.06);

    // Octagonal vermilion body
    const body = new THREE.Mesh(new THREE.CylinderGeometry(coreR * 0.96, coreR, storyH, 8), mats.vermilion);
    body.position.y = curY + storyH * 0.5;
    body.rotation.y = Math.PI / 8;
    body.castShadow = true;
    body.receiveShadow = true;
    pagoda.add(body);

    // Balustrade gallery collar around each floor
    const gallery = new THREE.Mesh(
      new THREE.CylinderGeometry(coreR * 1.15, coreR * 1.15, 0.42, 8),
      mats.jade
    );
    gallery.position.y = curY + 0.22;
    gallery.rotation.y = Math.PI / 8;
    pagoda.add(gallery);

    // Glowing amber lattice windows on all 8 faces
    const winW = coreR * 0.46;
    const winH = storyH * 0.56;
    const winGeo = new THREE.PlaneGeometry(winW, winH);
    const faceDist = coreR * Math.cos(Math.PI / 8) + 0.04;
    for (let f = 0; f < 8; f++) {
      const ang = (f / 8) * Math.PI * 2;
      const win = new THREE.Mesh(winGeo, mats.window);
      win.position.set(Math.sin(ang) * faceDist, curY + storyH * 0.54, Math.cos(ang) * faceDist);
      win.rotation.y = ang;
      pagoda.add(win);
    }

    // Slender gold corner trim pillars
    for (let c = 0; c < 8; c++) {
      const ang = (c / 8) * Math.PI * 2 + Math.PI / 8;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.10, storyH, 6), mats.gold);
      col.position.set(Math.cos(ang) * (coreR + 0.04), curY + storyH * 0.5, Math.sin(ang) * (coreR + 0.04));
      pagoda.add(col);
    }

    // Upturned octagonal curved roof eave
    const isTop = s === stories - 1;
    const roof = buildCurvedPolygonalRoof(
      8,
      eaveOuterR,
      isTop ? 0.18 : coreR * 0.85,
      isTop ? roofH * 1.55 : roofH,
      mats.tile,
      mats.gold,
      mats.vermilion,
      isTop
    );
    roof.position.y = curY + storyH - 0.12;
    pagoda.add(roof);

    curY += storyH + roofH * 0.42;
  }

  return pagoda;
}

/**
 * 3. West Hexagonal Waterfall Viewing Kiosk (观瀑亭)
 * Grounded solidly at West Peak terrace (-23.6, 9.6, 8.6), right beside the plunging West cliff waterfall!
 */
function buildWaterfallKiosk(
  mats: {
    tile: THREE.MeshStandardMaterial;
    jade: THREE.MeshStandardMaterial;
    vermilion: THREE.MeshStandardMaterial;
    gold: THREE.MeshStandardMaterial;
    lantern: THREE.MeshStandardMaterial;
  },
  swayingLanterns: ArchitectureSystem['swayingLanterns']
): THREE.Group {
  const kiosk = new THREE.Group();
  kiosk.name = 'WaterfallViewingKiosk';
  kiosk.position.set(-23.6, 9.6, 8.6);

  // Carved hexagonal white-jade terrace base (extends slightly down to anchor cleanly into rock edge)
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 1.35, 6), mats.jade);
  plinth.position.y = 0.25;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  kiosk.add(plinth);

  // Hexagonal bench rail around 5 sides (leaving bridge entrance side open!)
  const colR = 2.65;
  const colH = 3.55;
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const cx = Math.cos(ang) * colR;
    const cz = Math.sin(ang) * colR;

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, colH, 8), mats.vermilion);
    col.position.set(cx, 0.92 + colH * 0.5, cz);
    col.castShadow = true;
    kiosk.add(col);

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.26, 8), mats.jade);
    drum.position.set(cx, 1.02, cz);
    kiosk.add(drum);

    // Connect adjacent pillars with carved rail except east-facing entry (i === 0)
    if (i !== 5) {
      const ang2 = ((i + 1) / 6) * Math.PI * 2;
      const p1 = new THREE.Vector3(cx, 0.92, cz);
      const p2 = new THREE.Vector3(Math.cos(ang2) * colR, 0.92, Math.sin(ang2) * colR);
      kiosk.add(buildBalustradeRun(p1, p2, mats.jade, 1.4));
    }
  }

  // Double-eaved curved hexagonal roofs (重檐六角攒尖顶)
  const lowerRoof = buildCurvedPolygonalRoof(6, 4.45, 2.25, 1.35, mats.tile, mats.gold, mats.vermilion, false);
  lowerRoof.position.y = 4.38;
  kiosk.add(lowerRoof);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.05, 1.05, 6), mats.vermilion);
  neck.position.y = 5.65;
  kiosk.add(neck);

  const upperRoof = buildCurvedPolygonalRoof(6, 3.35, 0.12, 1.95, mats.tile, mats.gold, mats.vermilion, true);
  upperRoof.position.y = 6.08;
  kiosk.add(upperRoof);

  // Warm swaying palace lantern hanging at the kiosk heart
  const lantern = buildPalaceLantern(0.92, mats.gold, mats.lantern, mats.vermilion);
  lantern.position.set(0, 4.35, 0);
  kiosk.add(lantern);
  swayingLanterns.push({ group: lantern, phase: 2.3, speed: 1.5 });

  return kiosk;
}

/**
 * 4. Foreground Cloud-Step Mountain Gate (蓬莱山门牌坊) & Floating Cloud-Step Slabs (悬空云阶)
 * Grounded solidly on Peak 2 (1.5, 4.2, 34.4), aligned cleanly toward Main Peak!
 */
function buildMountainGate(
  mats: {
    tile: THREE.MeshStandardMaterial;
    jade: THREE.MeshStandardMaterial;
    vermilion: THREE.MeshStandardMaterial;
    gold: THREE.MeshStandardMaterial;
    lantern: THREE.MeshStandardMaterial;
  },
  swayingLanterns: ArchitectureSystem['swayingLanterns']
): THREE.Group {
  const gate = new THREE.Group();
  gate.name = 'CloudStepMountainGate';
  gate.position.set(1.5, 4.2, 34.4);
  // Subtle orientation facing Main Peak along bridge axis
  gate.rotation.y = -0.04;

  // Stepped white-jade gate terrace pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.85, 5.2), mats.jade);
  pad.position.y = 0.05;
  pad.receiveShadow = true;
  gate.add(pad);

  // Four monumental white-jade & vermilion Paifang columns (三间四柱 — tall soaring central archway!)
  const xs = [-5.0, -2.55, 2.55, 5.0];
  const heights = [5.8, 8.6, 8.6, 5.8];
  xs.forEach((px, idx) => {
    const h = heights[idx];
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 1.15), mats.jade);
    ped.position.set(px, 0.85, 0);
    ped.castShadow = true;
    gate.add(ped);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, h, 10), mats.vermilion);
    col.position.set(px, 0.45 + h * 0.5, 0);
    col.castShadow = true;
    gate.add(col);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.32, 10), mats.gold);
    collar.position.set(px, 0.45 + h - 0.5, 0);
    gate.add(collar);
  });

  // Tall clear central archway lintels (Y = 7.45 -> 8.65, giving unobstructed view of Grand Pavilion!)
  const mainLintelLow = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.52, 0.46), mats.jade);
  mainLintelLow.position.set(0, 7.45, 0);
  gate.add(mainLintelLow);

  const mainLintelTop = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.42, 0.42), mats.gold);
  mainLintelTop.position.set(0, 8.62, 0);
  gate.add(mainLintelTop);

  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.92, 0.30), mats.gold);
  plaqueFrame.position.set(0, 8.05, 0);
  gate.add(plaqueFrame);
  const plaqueFace = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.68, 0.34), mats.vermilion);
  plaqueFace.position.set(0, 8.05, 0);
  gate.add(plaqueFace);

  // Side bay lintels
  for (const s of [-1, 1]) {
    const sideLintel = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.44, 0.40), mats.jade);
    sideLintel.position.set(s * 3.78, 5.45, 0);
    gate.add(sideLintel);
  }

  // Three curved upturned glazed roofs (三楼牌坊顶)
  const centerRoof = buildCurvedHipGableRoof(7.2, 3.0, 1.55, 0.52, mats.tile, mats.gold, mats.vermilion, true);
  centerRoof.position.set(0, 8.95, 0);
  gate.add(centerRoof);

  for (const s of [-1, 1]) {
    const sideRoof = buildCurvedHipGableRoof(3.5, 2.35, 1.05, 0.48, mats.tile, mats.gold, mats.vermilion, false);
    sideRoof.position.set(s * 4.02, 5.85, 0);
    gate.add(sideRoof);
  }

  // Four swaying warm red-gold palace lanterns beneath the Paifang eaves!
  const lanCoords: Array<[number, number, number]> = [
    [-3.78, 5.35, 0.35],
    [-1.95, 7.25, 0.42],
    [1.95, 7.25, 0.42],
    [3.78, 5.35, 0.35],
  ];
  lanCoords.forEach(([lx, ly, lz], i) => {
    const lan = buildPalaceLantern(0.76, mats.gold, mats.lantern, mats.vermilion);
    lan.position.set(lx, ly, lz);
    gate.add(lan);
    swayingLanterns.push({ group: lan, phase: i * 1.4 + 0.5, speed: 1.55 + i * 0.12 });
  });

  // Flanking carved stone lanterns on Mountain Gate plaza
  for (const s of [-1, 1]) {
    const stL = buildStoneLantern(mats.jade, mats.lantern);
    stL.position.set(s * 5.2, 0.45, 1.8);
    gate.add(stL);
  }

  // Trailing floating white-jade Cloud-Step Stone Slabs (悬空云阶) leading up from foreground mist
  for (let i = 1; i <= 5; i++) {
    const slabW = 3.6 - i * 0.22;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(slabW, 0.34, 1.15), mats.jade);
    slab.position.set(Math.sin(i * 0.45) * 0.52, -i * 0.40, 3.2 + i * 1.65);
    slab.rotation.y = Math.sin(i * 0.4) * 0.07;
    slab.receiveShadow = true;
    gate.add(slab);
  }

  return gate;
}

/**
 * 5. Soaring Arched White-Jade Sky-Bridge (凌空玉桥)
 * Smooth arched deck, under-arch masonry ribs, carved balustrades, and glowing lotus lantern finials!
 */
function buildArchedJadeBridge(
  start: THREE.Vector3,
  end: THREE.Vector3,
  archHeight: number,
  width: number,
  jadeMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial,
  lanternMat: THREE.MeshStandardMaterial
): THREE.Group {
  const bridge = new THREE.Group();
  const segments = 22;
  const dir = end.clone().sub(start);
  const horizDir = new THREE.Vector3(dir.x, 0, dir.z).normalize();
  const sideDir = new THREE.Vector3(-horizDir.z, 0, horizDir.x).normalize();

  const evalPoint = (t: number): THREE.Vector3 => {
    const p = start.clone().lerp(end, t);
    p.y += Math.sin(t * Math.PI) * archHeight;
    return p;
  };

  // Instanced bridge deck slabs, side parapets, posts, and finials for ultra-low draw calls!
  const segLen = start.distanceTo(end) / segments;
  const dummy = new THREE.Object3D();
  const deckMats: THREE.Matrix4[] = [];
  const wallMats: THREE.Matrix4[] = [];
  const postMats: THREE.Matrix4[] = [];
  const goldCapMats: THREE.Matrix4[] = [];
  const lampCapMats: THREE.Matrix4[] = [];

  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const p0 = evalPoint(t0);
    const p1 = evalPoint(t1);
    const mid = p0.clone().lerp(p1, 0.5);
    const tang = p1.clone().sub(p0);
    const len = tang.length();
    const pitch = Math.atan2(tang.y, Math.sqrt(tang.x * tang.x + tang.z * tang.z));
    const yaw = Math.atan2(tang.x, tang.z);

    const thickness = 0.55 + Math.pow(Math.abs(t0 - 0.5) * 2.0, 2.0) * 0.72;
    dummy.position.copy(mid).add(new THREE.Vector3(0, -thickness * 0.5, 0));
    dummy.rotation.order = 'YXZ';
    dummy.rotation.set(-pitch, yaw, 0);
    dummy.scale.set(width, thickness, len + 0.14);
    dummy.updateMatrix();
    deckMats.push(dummy.matrix.clone());

    for (const s of [-1, 1]) {
      const edgeOffset = sideDir.clone().multiplyScalar(s * (width * 0.5 - 0.14));
      dummy.position.copy(mid).add(edgeOffset).add(new THREE.Vector3(0, 0.36, 0));
      dummy.rotation.set(-pitch, yaw, 0);
      dummy.scale.set(0.16, 0.72, len + 0.08);
      dummy.updateMatrix();
      wallMats.push(dummy.matrix.clone());

      if (i % 2 === 0 || i === segments - 1) {
        const postPos = p0.clone().add(edgeOffset);
        dummy.position.copy(postPos).add(new THREE.Vector3(0, 0.56, 0));
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(0.24, 1.12, 0.24);
        dummy.updateMatrix();
        postMats.push(dummy.matrix.clone());

        const isLampPost = i === 0 || i === Math.floor(segments / 2) || i === segments - 1;
        dummy.position.copy(postPos).add(new THREE.Vector3(0, 1.24, 0));
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(isLampPost ? 0.18 : 0.13);
        dummy.updateMatrix();
        if (isLampPost) lampCapMats.push(dummy.matrix.clone());
        else goldCapMats.push(dummy.matrix.clone());
      }
    }
  }

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitOct = new THREE.OctahedronGeometry(1, 0);
  const addInst = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], cast = false) => {
    if (list.length === 0) return;
    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, idx) => inst.setMatrixAt(idx, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = cast;
    inst.receiveShadow = true;
    bridge.add(inst);
  };
  addInst(unitBox, jadeMat, deckMats, true);
  addInst(unitBox, jadeMat, wallMats, false);
  addInst(unitBox, jadeMat, postMats, false);
  addInst(unitOct, goldMat, goldCapMats, false);
  addInst(unitOct, lanternMat, lampCapMats, false);

  // Graceful gilded double-arch underside structural ribs
  for (const s of [-1, 1]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const p = evalPoint(t);
      const drop = 0.65 + (1 - Math.sin(t * Math.PI)) * 1.15;
      p.addScaledVector(sideDir, s * (width * 0.44));
      p.y -= drop;
      pts.push(p);
    }
    const ribMesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.14, 6, false),
      goldMat
    );
    bridge.add(ribMesh);
  }

  // Grounding stone abutment piers at both bridge landings (prevents any hover gap!)
  for (const endP of [start, end]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 3.6, Math.max(2.0, segLen * 1.8)), jadeMat);
    pier.position.set(endP.x, endP.y - 1.85, endP.z);
    pier.rotation.y = Math.atan2(horizDir.x, horizDir.z);
    bridge.add(pier);
  }

  return bridge;
}

/**
 * 6. Colossal Catenary Forged-Bronze Spirit Chains (悬空玄铁灵链) with glowing talisman ring-seals!
 * Rendered cleanly using InstancedMesh for all interlocking oval links across all 8 spans!
 */
function buildSpiritChainsSystem(
  bronzeMat: THREE.MeshStandardMaterial,
  talismanMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'SpiritChains';

  const chainSpans: Array<{ a: THREE.Vector3; b: THREE.Vector3; sag: number }> = [
    // Main Peak <-> East Sword-Vault Peak (twin dramatic drooping chains)
    { a: new THREE.Vector3(11.6, 2.2, 5.2), b: new THREE.Vector3(24.6, 4.4, 5.4), sag: 4.8 },
    { a: new THREE.Vector3(12.2, 3.6, -3.5), b: new THREE.Vector3(25.2, 6.2, -1.8), sag: 4.4 },
    // Main Peak <-> West Viewing Cliff (under/flanking bridge)
    { a: new THREE.Vector3(-11.8, 1.8, 1.8), b: new THREE.Vector3(-22.8, 4.6, 4.6), sag: 4.2 },
    // Gate Peak <-> West Viewing Cliff
    { a: new THREE.Vector3(-4.2, 1.2, 29.8), b: new THREE.Vector3(-21.6, 3.5, 11.4), sag: 6.2 },
    // Gate Peak <-> South-East Sentinel Isle
    { a: new THREE.Vector3(7.4, 1.4, 31.0), b: new THREE.Vector3(21.4, 3.6, 26.8), sag: 4.6 },
    // East Peak <-> South-East Sentinel Isle
    { a: new THREE.Vector3(30.0, 3.4, 8.6), b: new THREE.Vector3(27.0, 4.8, 21.4), sag: 4.2 },
    // Main Peak rear <-> North-West Guardian Spire
    { a: new THREE.Vector3(-12.5, 5.8, -14.2), b: new THREE.Vector3(-30.5, 11.2, -20.0), sag: 5.8 },
    // East Peak rear <-> North-East Guardian Spire
    { a: new THREE.Vector3(33.2, 6.0, -3.5), b: new THREE.Vector3(36.2, 10.8, -16.0), sag: 4.6 },
  ];

  // Collect transforms for all individual forged-bronze chain links
  const linkMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);

  const sealRingGeo = new THREE.TorusGeometry(0.68, 0.08, 8, 18);

  for (const span of chainSpans) {
    const dist = span.a.distanceTo(span.b);
    const linkStep = 0.72;
    const count = Math.max(12, Math.floor(dist / linkStep));

    const evalCat = (t: number): THREE.Vector3 => {
      const p = span.a.clone().lerp(span.b, t);
      // Parabolic catenary approximation: 4 * t * (1 - t)
      p.y -= 4.0 * t * (1.0 - t) * span.sag;
      return p;
    };

    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const p = evalCat(t);
      const pNext = evalCat(Math.min(t + 0.02, 1.0));
      const tang = pNext.sub(p).normalize();

      dummy.position.copy(p);
      dummy.quaternion.setFromUnitVectors(up, tang);
      // Alternate link roll by 90° so chain links genuinely interlock!
      dummy.rotateY((i % 2) * (Math.PI * 0.5));
      dummy.scale.set(0.32, 0.50, 0.32);
      dummy.updateMatrix();
      linkMatrices.push(dummy.matrix.clone());

      // Glowing gilded-cyan talisman seal rings spaced cleanly along each chain
      if (i === Math.floor(count * 0.28) || i === Math.floor(count * 0.72)) {
        const seal = new THREE.Mesh(sealRingGeo, talismanMat);
        seal.position.copy(p);
        seal.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tang);
        g.add(seal);
      }
    }
  }

  // Single InstancedMesh for hundreds of forged bronze chain links (1 draw call!)
  const linkGeo = new THREE.TorusGeometry(0.85, 0.24, 6, 12);
  const instLinks = new THREE.InstancedMesh(linkGeo, bronzeMat, linkMatrices.length);
  linkMatrices.forEach((m, i) => instLinks.setMatrixAt(i, m));
  instLinks.instanceMatrix.needsUpdate = true;
  instLinks.castShadow = true;
  g.add(instLinks);

  return g;
}

export function createArchitectureSystem(textures: TextureLibrary): ArchitectureSystem {
  const group = new THREE.Group();
  group.name = 'PenglaiArchitecture';

  const tileMat = new THREE.MeshStandardMaterial({
    map: textures.roofTiles.map,
    normalMap: textures.roofTiles.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: textures.roofTiles.roughnessMap,
    roughness: 0.34,
    metalness: 0.26,
    side: THREE.DoubleSide,
  });

  const jadeMat = new THREE.MeshStandardMaterial({
    map: textures.whiteJade.map,
    normalMap: textures.whiteJade.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.whiteJade.roughnessMap,
    roughness: 0.42,
    metalness: 0.08,
  });

  const vermilionMat = new THREE.MeshStandardMaterial({
    map: textures.vermilionWood.map,
    normalMap: textures.vermilionWood.normalMap,
    roughnessMap: textures.vermilionWood.roughnessMap,
    roughness: 0.46,
    metalness: 0.12,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#e8bc54',
    roughness: 0.26,
    metalness: 0.84,
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    map: textures.bronzeChain.map,
    normalMap: textures.bronzeChain.normalMap,
    roughnessMap: textures.bronzeChain.roughnessMap,
    roughness: 0.48,
    metalness: 0.76,
  });

  const windowMaterial = new THREE.MeshStandardMaterial({
    map: textures.latticeWindow.map,
    emissive: new THREE.Color('#ffbc5e'),
    emissiveMap: textures.latticeWindow.emissiveMap,
    emissiveIntensity: 1.15,
    roughness: 0.35,
    metalness: 0.05,
  });

  const lanternMaterial = new THREE.MeshStandardMaterial({
    color: '#ffdb99',
    emissive: new THREE.Color('#ff9642'),
    emissiveIntensity: 1.35,
    roughness: 0.3,
  });

  const talismanMaterial = new THREE.MeshStandardMaterial({
    color: '#ffe399',
    emissive: new THREE.Color('#5ee2d2'),
    emissiveIntensity: 1.15,
    roughness: 0.25,
    metalness: 0.65,
  });

  const incenseMistMat = new THREE.MeshBasicMaterial({
    map: textures.mistPuff,
    color: '#eefcf8',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  const swayingLanterns: ArchitectureSystem['swayingLanterns'] = [];
  const incenseWisps: ArchitectureSystem['incenseWisps'] = [];

  const mats = {
    tile: tileMat,
    jade: jadeMat,
    vermilion: vermilionMat,
    gold: goldMat,
    window: windowMaterial,
    lantern: lanternMaterial,
    bronze: bronzeMat,
  };

  // 1. Summit Immortal Grand Pavilion (蓬莱玉清主殿)
  group.add(buildGrandPavilion(mats, swayingLanterns, incenseWisps, incenseMistMat));

  // 2. Grand White-Jade Ceremonial Stairway (白玉登仙台阶 + 丹陛石御道)
  group.add(buildSummitStairway(jadeMat, goldMat, lanternMaterial));

  // 3. East 5-Story Octagonal Sword-Vault Pagoda (五层藏剑阁)
  group.add(buildSwordVaultPagoda(mats));

  // 4. West Hexagonal Waterfall Viewing Kiosk (观瀑亭)
  group.add(buildWaterfallKiosk(mats, swayingLanterns));

  // 5. Foreground Cloud-Step Mountain Gate (蓬莱山门牌坊) & Floating Cloud-Steps
  group.add(buildMountainGate(mats, swayingLanterns));

  // 6. Three Soaring Arched White-Jade Sky-Bridges (凌空玉桥)
  // Main South Bridge: Gate Peak -> Main Peak Yaochi Terrace (passes right beside plunging Yaochi Waterfall!)
  group.add(
    buildArchedJadeBridge(
      new THREE.Vector3(1.3, 4.35, 27.6),
      new THREE.Vector3(0.5, 7.68, 10.6),
      2.65,
      3.5,
      jadeMat,
      goldMat,
      lanternMaterial
    )
  );
  // East Bridge: Main Peak -> East Sword-Vault Pagoda Peak
  group.add(
    buildArchedJadeBridge(
      new THREE.Vector3(10.0, 7.75, 2.8),
      new THREE.Vector3(24.9, 11.25, 2.3),
      2.15,
      2.65,
      jadeMat,
      goldMat,
      lanternMaterial
    )
  );
  // West Bridge: Main Peak west ledge -> West Waterfall-Viewing Kiosk terrace (clears Main Waterfall completely!)
  group.add(
    buildArchedJadeBridge(
      new THREE.Vector3(-10.2, 7.72, 4.2),
      new THREE.Vector3(-20.4, 9.65, 7.2),
      1.75,
      2.45,
      jadeMat,
      goldMat,
      lanternMaterial
    )
  );

  // 7. Colossal Catenary Forged-Bronze Spirit Chains (悬空灵链)
  group.add(buildSpiritChainsSystem(bronzeMat, talismanMaterial));

  // Stone Lanterns lining the Yaochi Terrace & South-East Sentinel Shrine
  const shrineLantern = buildStoneLantern(jadeMat, lanternMaterial);
  shrineLantern.position.set(26.2, 8.2, 26.8);
  shrineLantern.scale.setScalar(1.35);
  group.add(shrineLantern);

  const yaochiLanterns: Array<[number, number, number]> = [
    [-6.6, 7.62, 6.2],
    [4.4, 7.62, 8.6],
    [-8.4, 7.62, 4.6],
    [7.4, 7.62, 3.8],
  ];
  for (const [x, y, z] of yaochiLanterns) {
    const sl = buildStoneLantern(jadeMat, lanternMaterial);
    sl.position.set(x, y, z);
    group.add(sl);
  }

  const update = (time: number, camera: THREE.Camera, resonance: number) => {
    // Gentle breeze sway on hanging palace lanterns
    for (const l of swayingLanterns) {
      l.group.rotation.z = Math.sin(time * l.speed + l.phase) * 0.075;
      l.group.rotation.x = Math.cos(time * l.speed * 0.8 + l.phase) * 0.045;
    }

    // Ethereal rising incense wisps above bronze cauldrons
    for (const w of incenseWisps) {
      const cycle = ((time * 0.35 + w.phase) % 3.0) / 3.0;
      const localY = 2.6 + cycle * 4.2;
      w.mesh.position.y = localY;
      w.mesh.position.x = (w.basePos.x > 0 ? 4.4 : -4.4) + Math.sin(time * 1.1 + w.phase) * 0.35;
      const s = 0.7 + cycle * 1.65;
      w.mesh.scale.set(s, s, 1);
      w.mesh.quaternion.copy(camera.quaternion);
    }

    // Talisman ring seals pulse gently with spirit energy
    talismanMaterial.emissiveIntensity = 1.0 + Math.sin(time * 2.2) * 0.22 + resonance * 1.1;
  };

  return {
    group,
    windowMaterial,
    lanternMaterial,
    talismanMaterial,
    swayingLanterns,
    incenseWisps,
    update,
  };
}
