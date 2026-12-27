import * as THREE from 'three';
import type { RooftopPad } from './towersAndCutaway';
import { createCorrugatedTinTexture, createJetlinerLiveryTextures } from '../textures';
import { createLandingLightConeMaterial } from '../shaders';

export interface LaundryEntry {
  mesh: THREE.Mesh;
  baseRotX: number;
  phase: number;
}

export interface PigeonEntry {
  mesh: THREE.Group;
  center: THREE.Vector3;
  radius: number;
  speed: number;
  phase: number;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
}

export interface RooftopAndJetlinerResult {
  rooftopGroup: THREE.Group;
  flightGroup: THREE.Group;
  jetlinerRoot: THREE.Group;
  turbineFans: THREE.Object3D[];
  strobeRedMat: THREE.MeshStandardMaterial;
  strobeGreenMat: THREE.MeshStandardMaterial;
  beaconMat: THREE.MeshStandardMaterial;
  landingConeMat: THREE.ShaderMaterial;
  vortexTrailMat: THREE.MeshBasicMaterial;
  laundryItems: LaundryEntry[];
  pigeons: PigeonEntry[];
}

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildRooftopAndJetliner(pads: RooftopPad[]): RooftopAndJetlinerResult {
  const rng = createRng(198813);

  const rooftopGroup = new THREE.Group();
  rooftopGroup.name = 'RooftopLabyrinth';

  const flightGroup = new THREE.Group();
  flightGroup.name = 'KaiTakFlightCorridor';

  const laundryItems: LaundryEntry[] = [];
  const pigeons: PigeonEntry[] = [];

  // Shared rooftop materials
  const galvanizedMat = new THREE.MeshStandardMaterial({ color: '#8f989e', roughness: 0.45, metalness: 0.72 });
  const rustSteelMat = new THREE.MeshStandardMaterial({ color: '#583f32', roughness: 0.78, metalness: 0.48 });
  const tinBlueMat = new THREE.MeshStandardMaterial({ map: createCorrugatedTinTexture('#3e5a68'), roughness: 0.65, metalness: 0.42 });
  const tinGreenMat = new THREE.MeshStandardMaterial({ map: createCorrugatedTinTexture('#3c5c4e'), roughness: 0.65, metalness: 0.42 });
  const tinRustMat = new THREE.MeshStandardMaterial({ map: createCorrugatedTinTexture('#6e4838'), roughness: 0.72, metalness: 0.38 });
  const tinWallMat = new THREE.MeshStandardMaterial({ color: '#5b5954', roughness: 0.85 });
  const warmSlitMat = new THREE.MeshStandardMaterial({ color: '#ffdfa4', emissive: '#e89d42', emissiveIntensity: 0.95 });
  const antennaMat = new THREE.MeshStandardMaterial({ color: '#9ca4aa', roughness: 0.42, metalness: 0.76 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#6b4c32', roughness: 0.82 });

  const tinRoofMats = [tinBlueMat, tinGreenMat, tinRustMat];

  // --- 1. Build Rooftop Labyrinth on Every Tower Slab ---
  const antennaPositions: Array<{ x: number; y: number; z: number; h: number; yaw: number }> = [];

  pads.forEach((pad, idx) => {
    // Corrugated tin illegal penthouses (`天台铁皮屋`) on ~70% of rooftops
    if (idx % 3 !== 2) {
      const shW = Math.min(pad.w * 0.56, 2.3 + rng() * 0.7);
      const shD = Math.min(pad.d * 0.54, 2.1 + rng() * 0.6);
      const shH = 1.05 + rng() * 0.42;
      const sx = pad.x + (rng() - 0.5) * (pad.w - shW - 0.5);
      const sz = pad.z + (rng() - 0.5) * (pad.d - shD - 0.5);

      const shack = new THREE.Group();
      shack.position.set(sx, pad.y, sz);

      const body = new THREE.Mesh(new THREE.BoxGeometry(shW, shH, shD), tinWallMat);
      body.position.y = shH * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;

      const roof = new THREE.Mesh(new THREE.BoxGeometry(shW + 0.28, 0.09, shD + 0.28), tinRoofMats[idx % tinRoofMats.length]);
      roof.position.y = shH + 0.06;
      roof.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.08;
      roof.castShadow = true;

      // Glowing tiny window slit inside illegal penthouse
      const win = new THREE.Mesh(new THREE.BoxGeometry(shW * 0.42, 0.28, 0.06), warmSlitMat);
      win.position.set(0, shH * 0.58, shD * 0.5 + 0.02);

      shack.add(body, roof, win);
      rooftopGroup.add(shack);
    }

    // Galvanized Water Tanks (`天台水箱`) on steel trestle legs
    if (idx % 2 === 0 || pad.w > 4.2) {
      const isCyl = idx % 3 !== 0;
      const tx = pad.x + (idx % 2 === 0 ? 0.28 : -0.28) * pad.w;
      const tz = pad.z + (idx % 3 === 0 ? -0.22 : 0.22) * pad.d;
      const tank = new THREE.Group();
      tank.position.set(tx, pad.y, tz);

      // Steel trestle legs
      for (const [lx, lz] of [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.65, 0.06), rustSteelMat);
        leg.position.set(lx, 0.32, lz);
        tank.add(leg);
      }
      if (isCyl) {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.92, 14), galvanizedMat);
        cyl.position.y = 1.06;
        cyl.castShadow = true;
        const lid = new THREE.Mesh(new THREE.ConeGeometry(0.49, 0.18, 14), galvanizedMat);
        lid.position.y = 1.60;
        tank.add(cyl, lid);
      } else {
        const boxTank = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.78, 0.86), galvanizedMat);
        boxTank.position.y = 1.00;
        boxTank.castShadow = true;
        tank.add(boxTank);
      }
      // Overflow pipe
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.85, 6), rustSteelMat);
      pipe.position.set(0.46, 0.44, 0);
      tank.add(pipe);

      rooftopGroup.add(tank);
    }

    // Populate dense Yagi Fishbone TV Aerials (`鱼骨天线阵`) along rooftop edges
    const antCount = 5 + Math.floor(rng() * 3);
    for (let a = 0; a < antCount; a++) {
      const ax = pad.x + (rng() - 0.5) * (pad.w - 0.6);
      const az = pad.z + (rng() - 0.5) * (pad.d - 0.6);
      // Keep antennas clearly below jetliner clearance (max height ~1.75 above roof)
      const ah = 0.95 + rng() * 0.90;
      antennaPositions.push({ x: ax, y: pad.y, z: az, h: ah, yaw: -0.35 + (rng() - 0.5) * 0.55 });
    }
  });

  // Build composite Yagi Fishbone Antenna Geometry & render via GPU InstancedMesh (~95 antennas!)
  const makeAntennaPart = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    return g;
  };
  const antParts = [
    makeAntennaPart(0.028, 1.0, 0.028, 0, 0.5, 0),       // vertical mast
    makeAntennaPart(0.024, 0.024, 0.68, 0, 0.92, 0.06),  // horizontal boom
    makeAntennaPart(0.54, 0.02, 0.02, 0, 0.92, -0.22),   // reflector element
    makeAntennaPart(0.44, 0.02, 0.02, 0, 0.92, -0.06),   // dipole
    makeAntennaPart(0.36, 0.02, 0.02, 0, 0.92, 0.10),    // director 1
    makeAntennaPart(0.28, 0.02, 0.02, 0, 0.92, 0.24),    // director 2
    makeAntennaPart(0.20, 0.02, 0.02, 0, 0.92, 0.36),    // director 3
    makeAntennaPart(0.34, 0.02, 0.02, 0, 0.72, 0.0),     // secondary UHF cross-bar
  ];
  // Merge into one BufferGeometry
  const mergeParts = (parts: THREE.BufferGeometry[]) => {
    const pos: number[] = [];
    const norm: number[] = [];
    const idx: number[] = [];
    let off = 0;
    for (const p of parts) {
      const pa = p.getAttribute('position');
      const na = p.getAttribute('normal');
      const ia = p.getIndex();
      for (let i = 0; i < pa.count; i++) {
        pos.push(pa.getX(i), pa.getY(i), pa.getZ(i));
        norm.push(na.getX(i), na.getY(i), na.getZ(i));
      }
      if (ia) {
        for (let i = 0; i < ia.count; i++) idx.push(ia.getX(i) + off);
      }
      off += pa.count;
      p.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    g.setIndex(idx);
    return g;
  };

  const antGeo = mergeParts(antParts);
  const antInstanced = new THREE.InstancedMesh(antGeo, antennaMat, antennaPositions.length);
  const dummy = new THREE.Object3D();
  antennaPositions.forEach((ap, i) => {
    dummy.position.set(ap.x, ap.y, ap.z);
    dummy.rotation.set(0, ap.yaw, 0);
    dummy.scale.set(1.0, ap.h, 1.0);
    dummy.updateMatrix();
    antInstanced.setMatrixAt(i, dummy.matrix);
  });
  antInstanced.instanceMatrix.needsUpdate = true;
  rooftopGroup.add(antInstanced);

  // --- 2. Fluttering Rooftop Laundry Lines (`晾衣绳`) ---
  const clothColors = ['#d45242', '#e4b850', '#4898b0', '#d8d4c8', '#52986e', '#c86888', '#e08448'];
  const ropeMat = new THREE.MeshBasicMaterial({ color: '#383430' });

  const laundrySpans: Array<[THREE.Vector3, THREE.Vector3]> = [
    [new THREE.Vector3(-5.8, 12.1, 7.6), new THREE.Vector3(-3.0, 12.1, 5.4)],
    [new THREE.Vector3(3.1, 11.5, 7.4), new THREE.Vector3(5.9, 11.5, 5.2)],
    [new THREE.Vector3(-6.0, 13.5, 2.8), new THREE.Vector3(-3.2, 13.5, 0.2)],
    [new THREE.Vector3(3.2, 12.6, 2.6), new THREE.Vector3(6.2, 12.6, 0.1)],
    [new THREE.Vector3(-3.2, 14.5, -5.4), new THREE.Vector3(0.4, 14.5, -5.4)],
    [new THREE.Vector3(1.6, 14.9, -5.2), new THREE.Vector3(5.1, 14.9, -5.8)],
  ];

  laundrySpans.forEach(([a, b], lIdx) => {
    // Poles at ends
    for (const pt of [a, b]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 6), rustSteelMat);
      pole.position.set(pt.x, pt.y - 0.35, pt.z);
      rooftopGroup.add(pole);
    }
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= 0.16;
    const curve = new THREE.CatmullRomCurve3([a, mid, b]);
    const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.012, 4, false), ropeMat);
    rooftopGroup.add(rope);

    const dir = b.clone().sub(a);
    const yaw = Math.atan2(dir.x, dir.z);

    // 5 colorful hanging garments per line
    for (let k = 1; k <= 5; k++) {
      const t = k / 6;
      const p = curve.getPoint(t);
      const cw = 0.26 + rng() * 0.14;
      const ch = 0.34 + rng() * 0.18;
      const clothGeo = new THREE.PlaneGeometry(cw, ch);
      clothGeo.translate(0, -ch * 0.5, 0); // pivot at top clothesline!
      const clothMat = new THREE.MeshStandardMaterial({
        color: clothColors[(lIdx * 3 + k) % clothColors.length],
        roughness: 0.85,
        side: THREE.DoubleSide,
      });
      const cloth = new THREE.Mesh(clothGeo, clothMat);
      cloth.position.copy(p);
      cloth.rotation.y = yaw + Math.PI / 2;
      rooftopGroup.add(cloth);
      laundryItems.push({ mesh: cloth, baseRotX: 0.08, phase: lIdx * 1.4 + k * 0.7 });
    }
  });

  // --- 3. Rooftop Pigeon Coops (`鸽笼`) + Circling Pigeons + 3 Rooftop Children Watching the Jet! ---
  const coopLocs: Array<[number, number, number]> = [
    [-4.8, 12.8, 2.6],
    [4.4, 11.9, 2.2],
  ];
  for (const [cx, cy, cz] of coopLocs) {
    const coop = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.68), woodMat);
    coop.position.set(cx, cy + 0.35, cz);
    const coopRoof = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 0.78), tinRustMat);
    coopRoof.position.set(cx, cy + 0.70, cz);
    rooftopGroup.add(coop, coopRoof);
  }

  // 8 animated miniature pigeons fluttering above the rooftops
  const pigeonBodyMat = new THREE.MeshStandardMaterial({ color: '#cfd6dc', roughness: 0.7 });
  const pigeonWingMat = new THREE.MeshStandardMaterial({ color: '#9ca6ae', roughness: 0.7, side: THREE.DoubleSide });
  for (let p = 0; p < 8; p++) {
    const pg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), pigeonBodyMat);
    body.scale.set(0.8, 0.7, 1.5);
    const wGeoL = new THREE.PlaneGeometry(0.18, 0.09);
    wGeoL.translate(-0.09, 0, 0);
    const wingL = new THREE.Mesh(wGeoL, pigeonWingMat);
    wingL.rotation.x = -Math.PI / 2;
    const wGeoR = new THREE.PlaneGeometry(0.18, 0.09);
    wGeoR.translate(0.09, 0, 0);
    const wingR = new THREE.Mesh(wGeoR, pigeonWingMat);
    wingR.rotation.x = -Math.PI / 2;
    pg.add(body, wingL, wingR);
    rooftopGroup.add(pg);
    pigeons.push({
      mesh: pg,
      center: new THREE.Vector3(p < 4 ? -4.5 : 4.2, 14.8 + (p % 3) * 0.45, p < 4 ? 1.8 : 1.5),
      radius: 1.6 + (p % 3) * 0.65,
      speed: 0.65 + (p % 4) * 0.14,
      phase: p * 1.15,
      wingL,
      wingR,
    });
  }

  // 3 Miniature Rooftop Children pointing skyward at the low-flying Kai Tak Jetliner!
  const childConfigs: Array<{ pos: [number, number, number]; shirt: string }> = [
    { pos: [-3.6, 11.4, 7.6], shirt: '#d84a3c' },
    { pos: [-4.1, 11.4, 7.3], shirt: '#e2b64c' },
    { pos: [3.9, 10.8, 7.4], shirt: '#4898c0' },
  ];
  for (const ch of childConfigs) {
    const kid = new THREE.Group();
    kid.position.set(ch.pos[0], ch.pos[1], ch.pos[2]);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 0.42, 6), new THREE.MeshStandardMaterial({ color: ch.shirt, roughness: 0.8 }));
    torso.position.y = 0.46;
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.28, 6), new THREE.MeshStandardMaterial({ color: '#26303c' }));
    legs.position.y = 0.14;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), new THREE.MeshStandardMaterial({ color: '#d0a27e' }));
    head.position.y = 0.76;
    // Raised arm pointing up at the passing jetliner!
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 6), new THREE.MeshStandardMaterial({ color: ch.shirt }));
    arm.position.set(0.10, 0.76, 0.06);
    arm.rotation.z = -0.45;
    arm.rotation.x = 0.35;
    kid.add(legs, torso, head, arm);
    rooftopGroup.add(kid);
  }

  // =========================================================================
  // --- 4. KAI TAK LOW-ALTITUDE WIDE-BODY JETLINER (1980s 747-200 Classic) ---
  // =========================================================================
  const jetlinerRoot = new THREE.Group();
  jetlinerRoot.name = 'KaiTakJetliner';
  flightGroup.add(jetlinerRoot);

  const { fuselageMap, fuselageEmissive, tailMap } = createJetlinerLiveryTextures();
  const fuselageMat = new THREE.MeshStandardMaterial({
    map: fuselageMap,
    emissiveMap: fuselageEmissive,
    emissive: new THREE.Color('#ffd488'),
    emissiveIntensity: 0.92,
    roughness: 0.32,
    metalness: 0.38,
  });
  const whiteAirframeMat = new THREE.MeshStandardMaterial({ color: '#e6eae8', roughness: 0.34, metalness: 0.36 });
  const silverBellyMat = new THREE.MeshStandardMaterial({ color: '#9ca6ac', roughness: 0.28, metalness: 0.68 });
  const emeraldMat = new THREE.MeshStandardMaterial({ color: '#0f6a54', roughness: 0.36, metalness: 0.32 });
  const cockpitGlassMat = new THREE.MeshStandardMaterial({
    color: '#18242e',
    emissive: '#385866',
    emissiveIntensity: 0.55,
    roughness: 0.14,
    metalness: 0.75,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#2b3036', roughness: 0.45, metalness: 0.75 });
  const tyreMat = new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.88 });

  // Aircraft local coordinate convention: Nose points toward +X, Tail toward -X, Wingspan along ±Z!
  // 1) Main cylindrical fuselage body
  const bodyGeo = new THREE.CylinderGeometry(0.68, 0.68, 8.2, 24, 1);
  bodyGeo.rotateZ(-Math.PI / 2); // align along X axis
  const mainBody = new THREE.Mesh(bodyGeo, fuselageMat);
  mainBody.castShadow = true;
  jetlinerRoot.add(mainBody);

  // 2) Sculpted tapered nose radome (+X)
  const nosePts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const r = Math.pow(Math.max(1 - t * t, 1e-4), 0.52) * 0.68;
    nosePts.push(new THREE.Vector2(r, t * 2.15));
  }
  const noseGeo = new THREE.LatheGeometry(nosePts, 24);
  noseGeo.rotateZ(-Math.PI / 2);
  const noseMesh = new THREE.Mesh(noseGeo, whiteAirframeMat);
  noseMesh.position.x = 4.08;
  noseMesh.castShadow = true;
  jetlinerRoot.add(noseMesh);

  // 3) Iconic Sleek 747 Upper-Deck Hump + Wraparound Cockpit Windshield
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.58, 22, 16), whiteAirframeMat);
  hump.scale.set(3.05, 0.56, 0.84);
  hump.position.set(2.35, 0.34, 0);
  hump.castShadow = true;
  jetlinerRoot.add(hump);

  const cockpitBand = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.50, 0.20, 18, 1, false, -Math.PI * 0.42, Math.PI * 0.84), cockpitGlassMat);
  cockpitBand.rotation.y = Math.PI * 0.5;
  cockpitBand.position.set(3.68, 0.46, 0);
  jetlinerRoot.add(cockpitBand);

  // 4) Tapered Rear Tailcone (-X)
  const tailConeGeo = new THREE.CylinderGeometry(0.18, 0.68, 3.25, 20);
  tailConeGeo.rotateZ(Math.PI / 2);
  const tailCone = new THREE.Mesh(tailConeGeo, whiteAirframeMat);
  tailCone.position.x = -5.70;
  tailCone.castShadow = true;
  jetlinerRoot.add(tailCone);

  // 5) Swept Vertical Tail Fin with Retro Hong Kong Emerald-White-Gold Livery
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(2.45, 0);
  finShape.lineTo(0.82, 2.55);
  finShape.lineTo(-0.28, 2.55);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 });
  finGeo.translate(0, 0, -0.07);
  // Normalize UVs on fin faces so tailMap paints cleanly!
  const fPos = finGeo.getAttribute('position');
  const fUv = finGeo.getAttribute('uv');
  for (let i = 0; i < fPos.count; i++) {
    fUv.setXY(i, (fPos.getX(i) + 0.35) / 2.9, fPos.getY(i) / 2.65);
  }
  const finMat = new THREE.MeshStandardMaterial({ map: tailMap, roughness: 0.36, metalness: 0.28 });
  const tailFin = new THREE.Mesh(finGeo, finMat);
  tailFin.position.set(-6.65, 0.36, 0);
  tailFin.castShadow = true;
  jetlinerRoot.add(tailFin);

  // 6) Swept Main Wings (Left & Right Extruded Planform with Dihedral & Flap Fairings)
  const buildWingSide = (side: 1 | -1) => {
    const wg = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(1.55, 0);
    shape.lineTo(-1.15, 0);
    shape.lineTo(-3.45, 5.95);
    shape.lineTo(-2.65, 6.08);
    shape.closePath();

    const wGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 });
    wGeo.rotateX(side === 1 ? Math.PI / 2 : -Math.PI / 2);
    const wingMesh = new THREE.Mesh(wGeo, silverBellyMat);
    wingMesh.castShadow = true;
    wingMesh.receiveShadow = true;
    wg.add(wingMesh);

    // Upper wing emerald stripe detail
    const wingTopStripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 4.6), emeraldMat);
    wingTopStripe.position.set(-1.15, 0.08, side * 3.15);
    wingTopStripe.rotation.y = side * 0.42;
    wg.add(wingTopStripe);

    // Flap track canoe fairings beneath wing
    for (const fz of [1.8, 3.1, 4.4]) {
      const canoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.55, 4, 8), whiteAirframeMat);
      canoe.rotation.z = Math.PI / 2;
      canoe.position.set(-1.2 - fz * 0.36, -0.14, side * fz);
      wg.add(canoe);
    }

    wg.position.set(0.35, -0.22, side * 0.52);
    wg.rotation.x = side * -0.075; // realistic positive upward wing dihedral
    return wg;
  };
  jetlinerRoot.add(buildWingSide(1), buildWingSide(-1));

  // Swept Horizontal Tail Stabilizers
  const buildHStab = (side: 1 | -1) => {
    const sh = new THREE.Shape();
    sh.moveTo(0.55, 0);
    sh.lineTo(-0.55, 0);
    sh.lineTo(-1.65, 2.35);
    sh.lineTo(-1.15, 2.42);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 });
    g.rotateX(side === 1 ? Math.PI / 2 : -Math.PI / 2);
    const m = new THREE.Mesh(g, silverBellyMat);
    m.position.set(-6.15, 0.16, side * 0.25);
    m.rotation.x = side * -0.06;
    return m;
  };
  jetlinerRoot.add(buildHStab(1), buildHStab(-1));

  // 7) Four Underwing High-Bypass Turbofan Engine Nacelles with Spinning Metallic Fans!
  const turbineFans: THREE.Object3D[] = [];
  const enginePositions: Array<[number, number, number]> = [
    [0.55, -0.62, 2.35],
    [-0.45, -0.48, 4.15],
    [0.55, -0.62, -2.35],
    [-0.45, -0.48, -4.15],
  ];

  for (const [ex, ey, ez] of enginePositions) {
    const eng = new THREE.Group();
    eng.position.set(ex, ey, ez);

    // Swept pylon connecting nacelle to wing underside
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, 0.12), whiteAirframeMat);
    pylon.position.set(-0.1, 0.32, 0);
    eng.add(pylon);

    // Outer nacelle cowling
    const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 1.18, 16, 1, true), emeraldMat);
    cowl.rotation.z = Math.PI / 2;
    eng.add(cowl);

    // Brushed aluminum intake lip ring
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.045, 8, 18), silverBellyMat);
    lip.rotation.y = Math.PI / 2;
    lip.position.x = 0.58;
    eng.add(lip);

    // Exhaust core nozzle
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.42, 12), darkMetalMat);
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.x = -0.68;
    eng.add(nozzle);

    // Spinning turbine fan assembly inside intake
    const fanGroup = new THREE.Group();
    fanGroup.position.x = 0.42;
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.24, 10), silverBellyMat);
    spinner.rotation.z = -Math.PI / 2;
    fanGroup.add(spinner);
    for (let b = 0; b < 8; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.06), darkMetalMat);
      blade.rotation.x = (b / 8) * Math.PI * 2;
      blade.position.set(0, Math.cos(blade.rotation.x) * 0.14, Math.sin(blade.rotation.x) * 0.14);
      fanGroup.add(blade);
    }
    eng.add(fanGroup);
    turbineFans.push(fanGroup);

    jetlinerRoot.add(eng);
  }

  // 8) Deployed Kai Tak Final Approach Landing Gear (Nose + Wing Main Bogies)
  const addGear = (gx: number, gy: number, gz: number, wheels: number) => {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.72, 8), silverBellyMat);
    strut.position.set(gx, gy - 0.36, gz);
    jetlinerRoot.add(strut);
    for (let w = 0; w < wheels; w++) {
      const dz = (w - (wheels - 1) * 0.5) * 0.18;
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 10), tyreMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(gx, gy - 0.74, gz + dz);
      jetlinerRoot.add(wheel);
    }
  };
  addGear(4.2, -0.52, 0, 2);
  addGear(-0.5, -0.58, 1.35, 4);
  addGear(-0.5, -0.58, -1.35, 4);

  // 9) Glowing Wingtip Red (Port -Z) & Green (Starboard +Z) Strobes + Flashing Beacons
  const strobeRedMat = new THREE.MeshStandardMaterial({
    color: '#ff4238',
    emissive: '#ff3026',
    emissiveIntensity: 1.35,
  });
  const strobeGreenMat = new THREE.MeshStandardMaterial({
    color: '#3cf088',
    emissive: '#2ce076',
    emissiveIntensity: 1.35,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: '#ff3828',
    emissive: '#ff281c',
    emissiveIntensity: 1.3,
  });

  const portStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), strobeRedMat);
  portStrobe.position.set(-2.68, 0.25, -6.52);
  const stbdStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), strobeGreenMat);
  stbdStrobe.position.set(-2.68, 0.25, 6.52);
  const topBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 8), beaconMat);
  topBeacon.position.set(0.8, 0.78, 0);
  const bellyBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 8), beaconMat);
  bellyBeacon.position.set(-0.8, -0.72, 0);
  jetlinerRoot.add(portStrobe, stbdStrobe, topBeacon, bellyBeacon);

  // 10) Warm Landing Headlights + Volumetric Humid-Air Light Cones!
  const landingLampMat = new THREE.MeshStandardMaterial({
    color: '#fff4d4',
    emissive: '#ffcf78',
    emissiveIntensity: 1.32,
  });
  const landingConeMat = createLandingLightConeMaterial();

  for (const lz of [-1.25, 1.25]) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), landingLampMat);
    bulb.position.set(1.85, -0.25, lz);
    jetlinerRoot.add(bulb);

    // Volumetric cone opening forward (+X) and slightly downward toward the rooftops!
    const coneGeo = new THREE.ConeGeometry(1.45, 7.6, 18, 1, true);
    coneGeo.translate(0, -3.8, 0); // put apex at origin
    const cone = new THREE.Mesh(coneGeo, landingConeMat);
    cone.position.set(1.9, -0.26, lz);
    cone.rotation.z = Math.PI / 2 - 0.26; // point forward (+X) and tilted slightly downward (-Y)
    jetlinerRoot.add(cone);
  }

  // 11) Subtle Soft-Faded Humid-Air Wingtip Condensation Vortex Trails (`翼尖凝结涡流`)
  const vortexCanvas = document.createElement('canvas');
  vortexCanvas.width = 256;
  vortexCanvas.height = 32;
  const vCtx = vortexCanvas.getContext('2d')!;
  const vg = vCtx.createLinearGradient(0, 0, 256, 0);
  vg.addColorStop(0.0, 'rgba(218, 236, 246, 0.72)');
  vg.addColorStop(0.28, 'rgba(205, 228, 240, 0.36)');
  vg.addColorStop(0.75, 'rgba(195, 222, 238, 0.08)');
  vg.addColorStop(1.0, 'rgba(195, 222, 238, 0.0)');
  vCtx.fillStyle = vg;
  vCtx.fillRect(0, 0, 256, 32);
  const vortexTex = new THREE.CanvasTexture(vortexCanvas);

  const vortexTrailMat = new THREE.MeshBasicMaterial({
    map: vortexTex,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  for (const side of [-1, 1]) {
    const trailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.72, 0.25, side * 6.52),
      new THREE.Vector3(-5.6, 0.14, side * 6.62),
      new THREE.Vector3(-9.2, 0.02, side * 6.84),
      new THREE.Vector3(-12.8, -0.14, side * 7.15),
    ]);
    const trailGeo = new THREE.TubeGeometry(trailCurve, 22, 0.09, 6, false);
    const trail = new THREE.Mesh(trailGeo, vortexTrailMat);
    jetlinerRoot.add(trail);
  }

  // Iconic default Kai Tak 13-Runway Checkerboard Approach Pose:
  // Banking cleanly at ~15° just meters above the rooftop TV antennas so full tail fin stays inside Hero & Explode frames!
  jetlinerRoot.position.set(0.2, 16.9, 0.6);
  jetlinerRoot.rotation.set(0.24, -0.48, -0.09);

  return {
    rooftopGroup,
    flightGroup,
    jetlinerRoot,
    turbineFans,
    strobeRedMat,
    strobeGreenMat,
    beaconMat,
    landingConeMat,
    vortexTrailMat,
    laundryItems,
    pigeons,
  };
}
