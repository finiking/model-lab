import * as THREE from 'three';
import type { MaterialTextureSet } from '../textures';
import { createChineseNeonSignTexture } from '../textures';
import { createAcrylicCutawayMaterial, createHoloSkyMaterial } from '../shaders';

export interface UndergroundBuildResult {
  tierUnderground: THREE.Group;
  holoSkyMat: THREE.ShaderMaterial;
  acrylicMat: THREE.ShaderMaterial;
  warmCityLights: THREE.PointLight[];
  lanternMat: THREE.MeshStandardMaterial;
  elevatorCapsule: THREE.Group;
  updateUnderground: (
    time: number,
    dt: number,
    ignitionLevel: number,
    festivalMix: number,
    dayMix: number
  ) => { metroPhase: number; elevatorLocalY: number };
}

export function buildUndergroundCity(textures: MaterialTextureSet): UndergroundBuildResult {
  const tierUnderground = new THREE.Group();
  tierUnderground.name = 'TierUnderground';

  // Vertical span: y = -9.6 to y = -3.4 (height = 6.2)
  const Y_FLOOR = -9.15;
  const Y_BASE = -9.6;
  const Y_CEIL = -3.4;
  const H = Y_CEIL - Y_BASE; // 6.2
  const Y_MID = (Y_BASE + Y_CEIL) * 0.5;

  const cavernConcreteMat = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    color: '#6b676d',
    roughness: 0.82,
    metalness: 0.14,
  });
  const darkRockWallMat = new THREE.MeshStandardMaterial({
    map: textures.strataMap,
    color: '#343844',
    roughness: 0.90,
    metalness: 0.08,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#3c4552',
    metalness: 0.72,
    roughness: 0.36,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: '#202630',
    metalness: 0.78,
    roughness: 0.35,
  });
  const plazaFloorMat = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    color: '#4e494a',
    roughness: 0.42, // subtle warm wet-stone reflection of streetlamps & neon!
    metalness: 0.18,
  });
  const buildingFacadeMat = new THREE.MeshStandardMaterial({
    map: textures.windowMap,
    emissive: new THREE.Color('#ffbe78'),
    emissiveMap: textures.windowEmissive,
    emissiveIntensity: 1.05,
    roughness: 0.72,
    metalness: 0.12,
  });

  // =========================================================================
  // 1. HEAVY SUBTERRANEAN CAVERN ENCLOSURE (-X and -Z enclosed, +X/+Z cutaway)
  // =========================================================================
  // Base slab & street plaza floor
  const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(24.75, 0.45, 24.75), darkSteelMat);
  baseSlab.position.y = Y_BASE + 0.225;
  baseSlab.receiveShadow = true;
  tierUnderground.add(baseSlab);

  const plazaFloor = new THREE.Mesh(new THREE.BoxGeometry(23.6, 0.08, 23.6), plazaFloorMat);
  plazaFloor.position.y = Y_FLOOR;
  plazaFloor.receiveShadow = true;
  tierUnderground.add(plazaFloor);

  // Back (-Z) and Left (-X) outer basalt rock + reinforced concrete cavern retaining walls
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(24.8, H, 1.8), darkRockWallMat);
  backWall.position.set(0, Y_MID, -11.5);
  backWall.receiveShadow = true;
  tierUnderground.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(1.8, H, 23.0), darkRockWallMat);
  leftWall.position.set(-11.5, Y_MID, 0.9);
  leftWall.receiveShadow = true;
  tierUnderground.add(leftWall);

  // Recessed cutaway ceiling framing (open front-right dome vault reveals the warm Holographic Sky-Screen!)
  const roofBack = new THREE.Mesh(new THREE.BoxGeometry(24.75, 0.38, 12.6), darkSteelMat);
  roofBack.position.set(0, Y_CEIL - 0.19, -6.08);
  tierUnderground.add(roofBack);

  const roofLeft = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.38, 12.2), darkSteelMat);
  roofLeft.position.set(-6.08, Y_CEIL - 0.19, 6.28);
  tierUnderground.add(roofLeft);

  const roofRimFront = new THREE.Mesh(new THREE.BoxGeometry(24.75, 0.34, 0.38), darkSteelMat);
  roofRimFront.position.set(0, Y_CEIL - 0.17, 12.19);
  tierUnderground.add(roofRimFront);

  const roofRimRight = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 24.75), darkSteelMat);
  roofRimRight.position.set(12.19, Y_CEIL - 0.17, 0);
  tierUnderground.add(roofRimRight);

  // =========================================================================
  // 2. VAULTED CONCRETE CAVERN ARCHES & ARTIFICIAL HOLOGRAPHIC SKY-SCREEN (人造天幕)
  // =========================================================================
  const holoSkyMat = createHoloSkyMaterial();

  // Warm nostalgic curved holographic sky-screen panels nestled neatly inside the vaulted cavern dome!
  const skyPanelBack = new THREE.Mesh(new THREE.PlaneGeometry(20.4, 3.6), holoSkyMat);
  skyPanelBack.position.set(-0.2, Y_CEIL - 1.95, -10.35);
  tierUnderground.add(skyPanelBack);

  const skyPanelLeft = new THREE.Mesh(new THREE.PlaneGeometry(20.4, 3.6), holoSkyMat);
  skyPanelLeft.rotation.y = Math.PI / 2;
  skyPanelLeft.position.set(-10.35, Y_CEIL - 1.95, -0.2);
  tierUnderground.add(skyPanelLeft);

  const skyPanelCeiling = new THREE.Mesh(new THREE.PlaneGeometry(18.8, 18.8), holoSkyMat);
  skyPanelCeiling.rotation.x = Math.PI / 2;
  skyPanelCeiling.position.set(-0.6, Y_CEIL - 0.44, -0.6);
  tierUnderground.add(skyPanelCeiling);

  // 4 Vaulted reinforced-concrete ceiling ribs framing the artificial sky-screen
  for (let i = 0; i < 4; i++) {
    const z = -9.0 + i * 6.0;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.32, 0.46), cavernConcreteMat);
    beam.position.set(0.2, Y_CEIL - 0.56, z);
    tierUnderground.add(beam);
  }
  for (let i = 0; i < 3; i++) {
    const x = -8.4 + i * 7.8;
    const crossRib = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 21.4), cavernConcreteMat);
    crossRib.position.set(x, Y_CEIL - 0.60, 0.2);
    tierUnderground.add(crossRib);
  }

  // =========================================================================
  // 3. MULTI-TIER TERRACED BRUTALIST-CYBERPUNK UNDERGROUND CITY RESIDENTIAL BLOCKS
  // =========================================================================
  interface TowerSpec {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    rotY?: number;
  }

  // Stepped terraces hugging -Z and -X walls so the open front-right cavern plaza shines unobstructed!
  const towers: TowerSpec[] = [
    // Back (-Z) high-rise brutalist terrace blocks
    { x: -8.6, z: -8.8, w: 3.4, h: 4.8, d: 3.0 },
    { x: -4.8, z: -9.0, w: 3.6, h: 5.0, d: 2.8 },
    { x: -0.9, z: -9.1, w: 3.5, h: 4.7, d: 2.7 },
    { x: 3.1, z: -9.0, w: 3.6, h: 4.9, d: 2.8 },
    { x: 7.1, z: -8.9, w: 3.4, h: 4.6, d: 2.8 },
    { x: 10.4, z: -8.6, w: 2.6, h: 4.3, d: 3.0 },

    // Mid-stepped lower terrace commercial podiums along -Z
    { x: -6.4, z: -6.1, w: 3.2, h: 2.7, d: 2.3 },
    { x: -2.4, z: -6.2, w: 3.0, h: 2.6, d: 2.2 },
    { x: 1.8, z: -6.3, w: 3.2, h: 2.8, d: 2.2 },
    { x: 5.8, z: -6.2, w: 3.0, h: 2.6, d: 2.2 },

    // Left (-X) high-rise residential terrace wall
    { x: -9.0, z: -4.8, w: 2.8, h: 4.8, d: 3.6 },
    { x: -9.1, z: -0.8, w: 2.7, h: 4.9, d: 3.6 },
    { x: -9.0, z: 3.2, w: 2.8, h: 4.7, d: 3.6 },
    { x: -8.9, z: 7.2, w: 2.8, h: 4.4, d: 3.4 },
    { x: -8.7, z: 10.3, w: 2.6, h: 3.9, d: 2.4 },

    // Mid-stepped lower commercial shops along -X
    { x: -6.2, z: -1.8, w: 2.2, h: 2.7, d: 3.2 },
    { x: -6.2, z: 2.2, w: 2.3, h: 2.6, d: 3.2 },
    { x: -6.1, z: 6.2, w: 2.2, h: 2.5, d: 3.0 },

    // Mid-plaza terraced market pavilion islands (low profile so metro & signs stay 100% legible!)
    { x: -1.2, z: -0.8, w: 2.8, h: 1.95, d: 2.4, rotY: 0.08 },
    { x: 3.2, z: -1.2, w: 2.6, h: 1.85, d: 2.3, rotY: -0.06 },
  ];

  const roofTrimMat = new THREE.MeshStandardMaterial({
    color: '#34363d',
    roughness: 0.78,
    metalness: 0.25,
  });

  for (const t of towers) {
    const bGroup = new THREE.Group();
    bGroup.position.set(t.x, Y_FLOOR, t.z);
    if (t.rotY) bGroup.rotation.y = t.rotY;

    const body = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), buildingFacadeMat);
    body.position.y = t.h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    bGroup.add(body);

    // Concrete brutalist roof parapet & rooftop AC / exhaust units
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.14, 0.16, t.d + 0.14), roofTrimMat);
    parapet.position.y = t.h + 0.06;
    bGroup.add(parapet);

    const acUnit = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.32, 0.45), steelMat);
    acUnit.position.set(t.w * 0.2, t.h + 0.26, -t.d * 0.15);
    bGroup.add(acUnit);

    // Protruding warm concrete terrace walkway slab midway up tall blocks
    if (t.h > 3.5) {
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.34, 0.14, t.d + 0.34), cavernConcreteMat);
      ledge.position.y = t.h * 0.52;
      bGroup.add(ledge);
    }

    tierUnderground.add(bGroup);
  }

  // =========================================================================
  // 4. ELEVATED RING-METRO VIADUCT & 3-CAR ARTICULATED MOVING TRAIN (地下城环线轻轨)
  // =========================================================================
  const METRO_Y = Y_FLOOR + 2.35; // y = -6.80
  // Wide smooth circular arc sweeping across the subterranean city from (-10.6, +8.8) to (+8.8, -10.6)
  const metroCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-10.5, METRO_Y, 8.8),
    new THREE.Vector3(-6.2, METRO_Y, 7.6),
    new THREE.Vector3(-1.4, METRO_Y, 5.2),
    new THREE.Vector3(2.8, METRO_Y, 1.8),
    new THREE.Vector3(5.8, METRO_Y, -2.8),
    new THREE.Vector3(8.4, METRO_Y, -7.8),
    new THREE.Vector3(10.4, METRO_Y, -10.6),
  ]);

  // Concrete elevated viaduct deck segments + support piers
  const viaductSegs = 34;
  const railGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffe09e',
    emissive: new THREE.Color('#ff9d3b'),
    emissiveIntensity: 0.95,
  });

  for (let i = 0; i < viaductSegs; i++) {
    const p0 = metroCurve.getPoint(i / viaductSegs);
    const p1 = metroCurve.getPoint((i + 1) / viaductSegs);
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    const len = p0.distanceTo(p1) + 0.08;

    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.28, len), cavernConcreteMat);
    deck.position.copy(mid);
    deck.lookAt(p1);
    deck.castShadow = true;
    deck.receiveShadow = true;
    tierUnderground.add(deck);

    // Side safety parapets + warm amber under-rail guide strip
    for (const sx of [-0.66, 0.66]) {
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, len), steelMat);
      parapet.position.set(sx, 0.22, 0);
      deck.add(parapet);
    }
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, len), railGlowMat);
    strip.position.set(0, -0.15, 0);
    deck.add(strip);

    // Support piers every 5 segments
    if (i % 5 === 3 && i < viaductSegs - 2) {
      const pierH = METRO_Y - Y_FLOOR - 0.14;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.52, pierH, 0.52), cavernConcreteMat);
      pier.position.set(mid.x, Y_FLOOR + pierH * 0.5, mid.z);
      tierUnderground.add(pier);
    }
  }

  // Dark illuminated metro tunnel portals where viaduct meets rock walls
  const portalMat = new THREE.MeshBasicMaterial({ color: '#0b0d14' });
  for (const pt of [metroCurve.getPoint(0.02), metroCurve.getPoint(0.98)]) {
    const portalFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.9, 1.1), cavernConcreteMat);
    portalFrame.position.set(pt.x, METRO_Y + 0.65, pt.z);
    tierUnderground.add(portalFrame);
    const portalVoid = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.35, 1.16), portalMat);
    portalVoid.position.copy(portalFrame.position);
    tierUnderground.add(portalVoid);
  }

  // 3-Car Articulated Ring-Metro Train (white-titanium & crimson UEG livery, crisp zero glare!)
  const trainWhiteMat = new THREE.MeshStandardMaterial({
    color: '#c2cdd8',
    metalness: 0.45,
    roughness: 0.34,
  });
  const trainRedMat = new THREE.MeshStandardMaterial({
    color: '#c8342c',
    metalness: 0.35,
    roughness: 0.4,
  });
  const trainWinMat = new THREE.MeshStandardMaterial({
    color: '#ffe49e',
    emissive: new THREE.Color('#ffaa38'),
    emissiveIntensity: 0.95,
  });
  const trainHeadMat = new THREE.MeshBasicMaterial({ color: '#fff3c4' });

  const metroCars: THREE.Group[] = [];
  for (let c = 0; c < 3; c++) {
    const car = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 1.72), trainWhiteMat);
    hull.position.y = 0.52;
    car.add(hull);

    // Crimson livery stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.89, 0.16, 1.74), trainRedMat);
    stripe.position.y = 0.34;
    car.add(stripe);

    // Warm lit passenger windows on both sides
    const winStrip = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.24, 1.44), trainWinMat);
    winStrip.position.y = 0.58;
    car.add(winStrip);

    // Glowing headlight on lead car
    if (c === 0) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.06), trainHeadMat);
      hl.position.set(0, 0.42, 0.87);
      car.add(hl);
    }

    tierUnderground.add(car);
    metroCars.push(car);
  }

  // =========================================================================
  // 5. ICONIC GLOWING CHINESE NEON SIGNS (地下城商业街 / 春节十二响 / 老北京涮肉 / 海苔味蚯蚓干 / 安全第一 / 地下城地铁)
  // =========================================================================
  const neonMaterials: THREE.MeshStandardMaterial[] = [];

  function addNeonSign(
    label: string,
    style: Parameters<typeof createChineseNeonSignTexture>[1],
    pos: [number, number, number],
    size: [number, number],
    rotY = 0
  ) {
    const tex = createChineseNeonSignTexture(label, style);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: tex,
      emissiveIntensity: 0.92,
      roughness: 0.3,
    });
    neonMaterials.push(mat);

    const backing = new THREE.Mesh(new THREE.BoxGeometry(size[0] + 0.14, size[1] + 0.14, 0.14), darkSteelMat);
    backing.position.set(pos[0], pos[1], pos[2]);
    backing.rotation.y = rotY;

    const face = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), mat);
    face.position.z = 0.08;
    backing.add(face);

    const backFace = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), mat);
    backFace.position.z = -0.08;
    backFace.rotation.y = Math.PI;
    backing.add(backFace);

    tierUnderground.add(backing);
  }

  // 1) 地下城商业街 — Grand glowing archway sign prominently framing the front-left commercial street!
  addNeonSign(
    '地下城商业街',
    { bg: '#26080a', border: '#ffb648', text: '#ffe59c', glow: '#ff4824', subtext: 'BEIJING SECTOR-03 COMMERCIAL AVE' },
    [-2.4, Y_FLOOR + 3.65, 6.2],
    [4.6, 1.34],
    Math.PI * 0.16
  );
  // Twin crimson archway columns supporting 地下城商业街
  const archPillarMat = new THREE.MeshStandardMaterial({ color: '#8f2420', roughness: 0.55 });
  for (const offset of [-2.35, 2.35]) {
    const ang = Math.PI * 0.16;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.65, 8), archPillarMat);
    p.position.set(-2.4 + Math.cos(ang) * offset, Y_FLOOR + 1.82, 6.2 - Math.sin(ang) * offset);
    tierUnderground.add(p);
  }

  // 2) 春节十二响 — Grand crimson-gold festive digital marquee clearly readable right between 商业街 and 地铁!
  addNeonSign(
    '春节十二响',
    { bg: '#300608', border: '#ff4e36', text: '#ffd86b', glow: '#ff3420', subtext: 'SPRING FESTIVAL PLAN · 12 PULSES' },
    [2.3, Y_FLOOR + 3.65, -2.2],
    [4.4, 1.28],
    Math.PI * 0.14
  );

  // 3) 安全第一 — Classic Chinese industrial red-gold safety banner mounted cleanly facing camera!
  addNeonSign(
    '安全第一',
    { bg: '#2e1604', border: '#ffaa22', text: '#ff5238', glow: '#ff8818', subtext: '道路千万条 · 安全第一条' },
    [-5.0, Y_FLOOR + 4.25, 1.2],
    [3.6, 1.14],
    Math.PI * 0.36
  );

  // 4) 老北京涮肉 — Nostalgic glowing vertical crimson/gold restaurant neon sign right in front-center!
  addNeonSign(
    '老北京涮肉',
    { bg: '#280708', border: '#ff9c38', text: '#ffdf88', glow: '#ff5424', vertical: true },
    [-4.8, Y_FLOOR + 2.05, 8.4],
    [0.95, 2.85],
    Math.PI * 0.18
  );

  // 5) 海苔味蚯蚓干 — Iconic Wandering Earth street snack neon signboard right in the warm plaza!
  addNeonSign(
    '海苔味蚯蚓干',
    { bg: '#1e1005', border: '#ff962e', text: '#ffe278', glow: '#ff7a1c', subtext: '百年老字号 · 地下城特产' },
    [2.6, Y_FLOOR + 2.05, 5.6],
    [3.35, 1.02],
    Math.PI * 0.14
  );

  // 6) 地下城地铁 — Crisp cyan-gold transit hub sign right beside the right-flank elevator hub!
  addNeonSign(
    '地下城地铁',
    { bg: '#061a28', border: '#4dd4ff', text: '#c4f4ff', glow: '#28b8ff', subtext: 'RING LINE // ELEVATOR TRANSFER' },
    [7.2, Y_FLOOR + 3.45, 2.8],
    [3.45, 1.06],
    Math.PI * 0.18
  );

  // 7) 北京三号地下城 — Concrete bulkhead stencil sign
  addNeonSign(
    '北京三号地下城',
    { bg: '#1a202a', border: '#8cb4d4', text: '#e6f2fc', glow: '#58b4e8', subtext: 'DEPTH -5000M · SECTOR B' },
    [-3.6, Y_FLOOR + 4.45, -6.4],
    [3.9, 1.12],
    0.08
  );

  // =========================================================================
  // 6. HANGING RED NEW YEAR LANTERNS (大红灯笼) & STREET LIFE STALLS / CITIZENS
  // =========================================================================
  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#ff422c',
    emissive: new THREE.Color('#ff2e18'),
    emissiveIntensity: 1.45,
    roughness: 0.35,
  });
  const lanternCapMat = new THREE.MeshStandardMaterial({
    color: '#f2be4a',
    metalness: 0.6,
    roughness: 0.3,
  });
  const lanternGeo = new THREE.SphereGeometry(0.24, 12, 10);
  const lanternGroups: THREE.Group[] = [];

  // 3 catenary lantern strings crossing the commercial avenues
  const stringSpecs: Array<[[number, number, number], [number, number, number], number]> = [
    [[-5.2, Y_FLOOR + 3.3, 4.2], [3.6, Y_FLOOR + 3.3, 4.8], 10],
    [[-4.8, Y_FLOOR + 3.4, -2.6], [5.8, Y_FLOOR + 3.4, -2.2], 11],
    [[-5.0, Y_FLOOR + 3.2, 6.2], [4.8, Y_FLOOR + 3.2, -0.4], 10],
  ];

  const wireMat = new THREE.LineBasicMaterial({ color: '#5c3c36' });
  for (const [pA, pB, count] of stringSpecs) {
    const a = new THREE.Vector3(...pA);
    const b = new THREE.Vector3(...pB);
    const curvePts: THREE.Vector3[] = [];
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const pt = a.clone().lerp(b, t);
      pt.y -= Math.sin(t * Math.PI) * 0.55; // graceful catenary sag
      curvePts.push(pt);
    }
    const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curvePts), wireMat);
    tierUnderground.add(wire);

    for (let i = 1; i < count; i++) {
      const lg = new THREE.Group();
      lg.position.copy(curvePts[i]);
      const bulb = new THREE.Mesh(lanternGeo, lanternMat);
      bulb.scale.set(1.0, 0.86, 1.0);
      bulb.position.y = -0.26;
      lg.add(bulb);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 8), lanternCapMat);
      cap.position.y = -0.06;
      lg.add(cap);

      const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.22, 6), lanternCapMat);
      tassel.position.y = -0.54;
      lg.add(tassel);

      tierUnderground.add(lg);
      lanternGroups.push(lg);
    }
  }

  // Warm Glowing Street Stalls & Awnings on the underground plaza
  const stallAwningRed = new THREE.MeshStandardMaterial({ color: '#b83228', roughness: 0.7 });
  const stallAwningGold = new THREE.MeshStandardMaterial({ color: '#d4862c', roughness: 0.7 });
  const stallGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffe6ad',
    emissive: new THREE.Color('#ffaa44'),
    emissiveIntensity: 1.15,
  });

  const stallCoords: Array<[number, number, number]> = [
    [-3.6, 5.4, 0.25],
    [-1.4, 7.6, -0.1],
    [1.6, 6.2, 0.4],
    [4.4, 2.6, -0.35],
    [0.8, 3.2, 0.15],
    [5.2, -3.4, -0.5],
    [-3.8, -3.2, 0.3],
    [2.4, 8.2, 0.1],
  ];
  stallCoords.forEach(([sx, sz, rot], idx) => {
    const sg = new THREE.Group();
    sg.position.set(sx, Y_FLOOR, sz);
    sg.rotation.y = rot;

    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.52, 0.88), cavernConcreteMat);
    counter.position.y = 0.26;
    sg.add(counter);

    // Warm food-display glow box + 4 slender awning support posts
    const warmInside = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.34, 0.64), stallGlowMat);
    warmInside.position.y = 0.68;
    sg.add(warmInside);

    for (const px of [-0.66, 0.66]) {
      for (const pz of [-0.36, 0.36]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.18, 6), steelMat);
        post.position.set(px, 0.59, pz);
        sg.add(post);
      }
    }

    // Pitched warm Chinese stall roof + twin hanging micro-lanterns under eaves
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(1.74, 0.1, 1.16),
      idx % 2 === 0 ? stallAwningRed : stallAwningGold
    );
    awning.position.set(0, 1.2, 0.04);
    awning.rotation.x = 0.16;
    sg.add(awning);

    for (const lx of [-0.55, 0.55]) {
      const miniL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), lanternMat);
      miniL.position.set(lx, 1.04, 0.48);
      sg.add(miniL);
    }

    tierUnderground.add(sg);
  });

  // Central Plaza Festive Lantern Monument / Holographic Pine Sculpture at (1.5, Y_FLOOR, 4.2)
  const plazaSculpt = new THREE.Group();
  plazaSculpt.position.set(1.6, Y_FLOOR, 3.9);
  const plinthBase = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 0.32, 12), cavernConcreteMat);
  plinthBase.position.y = 0.16;
  plazaSculpt.add(plinthBase);
  const centerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.95, 8), lanternCapMat);
  centerPole.position.y = 1.1;
  plazaSculpt.add(centerPole);
  const giantLantern = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), lanternMat);
  giantLantern.scale.set(1.05, 0.86, 1.05);
  giantLantern.position.y = 1.72;
  plazaSculpt.add(giantLantern);
  tierUnderground.add(plazaSculpt);

  // Miniature Citizens strolling through the warm subterranean avenues (InstancedMesh for ultra-low draw calls!)
  const citizenCount = 34;
  const citizenBodyGeo = new THREE.CapsuleGeometry(0.075, 0.24, 4, 8);
  const citizenMat = new THREE.MeshStandardMaterial({ color: '#e6c8a8', roughness: 0.7 });
  const citizens = new THREE.InstancedMesh(citizenBodyGeo, citizenMat, citizenCount);
  const dummy = new THREE.Object3D();
  const citizenColors = [
    new THREE.Color('#d9534f'),
    new THREE.Color('#f0ad4e'),
    new THREE.Color('#5bc0de'),
    new THREE.Color('#e8d8c0'),
    new THREE.Color('#c94a38'),
  ];
  for (let i = 0; i < citizenCount; i++) {
    const cx = -4.2 + ((i * 37) % 100) / 100 * 12.2;
    const cz = -3.8 + ((i * 61) % 100) / 100 * 13.5;
    dummy.position.set(cx, Y_FLOOR + 0.22, cz);
    dummy.rotation.set(0, (i * 1.7) % (Math.PI * 2), 0);
    dummy.updateMatrix();
    citizens.setMatrixAt(i, dummy.matrix);
    citizens.setColorAt(i, citizenColors[i % citizenColors.length]);
  }
  citizens.instanceMatrix.needsUpdate = true;
  if (citizens.instanceColor) citizens.instanceColor.needsUpdate = true;
  tierUnderground.add(citizens);

  // =========================================================================
  // 7. LOWER SURFACE ELEVATOR HUB & MOVING ARMORED LIFT CAPSULE at (9.8, y, 2.2)
  // =========================================================================
  const elevHub = new THREE.Group();
  elevHub.position.set(9.8, 0, 2.2);

  // Circular transit platform
  const hubPlatform = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.35, 0.28, 20), cavernConcreteMat);
  hubPlatform.position.y = Y_FLOOR + 0.14;
  elevHub.add(hubPlatform);

  const hubGlowRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.95, 0.06, 8, 28),
    new THREE.MeshStandardMaterial({
      color: '#78e6ff',
      emissive: new THREE.Color('#38c6ff'),
      emissiveIntensity: 1.35,
    })
  );
  hubGlowRing.rotation.x = Math.PI / 2;
  hubGlowRing.position.y = Y_FLOOR + 0.30;
  elevHub.add(hubGlowRing);

  // Armored glass vertical shaft tube spanning Tier -1 (NO transmission!)
  const shaftGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 0.92, H - 0.5, 16, 1, true),
    new THREE.MeshStandardMaterial({
      color: '#7cd8ff',
      transparent: true,
      opacity: 0.20,
      depthWrite: false,
      roughness: 0.25,
      metalness: 0.45,
    })
  );
  shaftGlass.position.y = Y_MID;
  elevHub.add(shaftGlass);

  // 4 Vertical steel guide columns
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2) + Math.PI / 4;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, H - 0.5, 0.2), steelMat);
    rail.position.set(Math.cos(a) * 0.98, Y_MID, Math.sin(a) * 0.98);
    rail.rotation.y = -a;
    elevHub.add(rail);
  }

  // Glowing Armored Elevator Capsule (moves continuously across the full shaft height in assembled view!)
  const elevatorCapsule = new THREE.Group();
  elevatorCapsule.position.set(9.8, Y_FLOOR + 1.5, 2.2);
  const capBody = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 1.35, 14), steelMat);
  elevatorCapsule.add(capBody);
  const capGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.80, 0.80, 0.46, 14),
    new THREE.MeshStandardMaterial({
      color: '#fff0c4',
      emissive: new THREE.Color('#ffaa38'),
      emissiveIntensity: 1.75,
    })
  );
  elevatorCapsule.add(capGlow);
  const capTopRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.78, 0.07, 8, 20),
    new THREE.MeshStandardMaterial({ color: '#78e6ff', emissive: '#38c8ff', emissiveIntensity: 1.4 })
  );
  capTopRing.rotation.x = Math.PI / 2;
  capTopRing.position.y = 0.68;
  elevatorCapsule.add(capTopRing);

  // Capsule lives in tierUnderground when exploded, or traverses full vertical shaft!
  // We mount it in tierUnderground and modulate local Y cleanly.
  tierUnderground.add(elevHub);
  tierUnderground.add(elevatorCapsule);

  // =========================================================================
  // 8. WARM GOLDEN-RED SUBTERRANEAN LIGHTING (Emotional contrast vs cold arctic top!)
  // =========================================================================
  const warmCityLights: THREE.PointLight[] = [];
  const lightSpecs: Array<[number, number, number, string, number, number]> = [
    [0.5, Y_FLOOR + 3.4, 2.2, '#ff9a46', 24, 22],
    [-4.2, Y_FLOOR + 2.8, -2.4, '#ff7838', 18, 18],
    [5.8, Y_FLOOR + 2.6, 5.2, '#ffb668', 16, 16],
    [4.4, Y_FLOOR + 3.2, -4.6, '#ff6a3c', 16, 18],
  ];
  for (const [lx, ly, lz, col, inten, dist] of lightSpecs) {
    const pl = new THREE.PointLight(col, inten, dist, 1.45);
    pl.position.set(lx, ly, lz);
    tierUnderground.add(pl);
    warmCityLights.push(pl);
  }

  // =========================================================================
  // 9. CRYSTAL-CLEAR ANTI-REFLECTIVE FRESNEL ACRYLIC CUTAWAY PANELS
  //    (Strictly transmission: 0, depthWrite: false, slender titanium mullions!)
  // =========================================================================
  const acrylicMat = createAcrylicCutawayMaterial();

  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(24.3, H - 0.5), acrylicMat);
  frontGlass.position.set(0, Y_MID, 12.39);
  tierUnderground.add(frontGlass);

  const rightGlass = new THREE.Mesh(new THREE.PlaneGeometry(24.3, H - 0.5), acrylicMat);
  rightGlass.rotation.y = Math.PI / 2;
  rightGlass.position.set(12.39, Y_MID, 0);
  tierUnderground.add(rightGlass);

  // Seamless museum mitered glass corner (NO opaque corner pole bisecting the Detail closeup!)
  const frontLeftMullion = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, 0.22), darkSteelMat);
  frontLeftMullion.position.set(-12.36, Y_MID, 12.36);
  tierUnderground.add(frontLeftMullion);

  const rightBackMullion = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, 0.22), darkSteelMat);
  rightBackMullion.position.set(12.36, Y_MID, -12.36);
  tierUnderground.add(rightBackMullion);

  const tmpPos = new THREE.Vector3();
  const tmpNext = new THREE.Vector3();

  const updateUnderground = (
    time: number,
    _dt: number,
    ignitionLevel: number,
    festivalMix: number,
    dayMix: number
  ) => {
    // Artificial Holographic Sky-Screen animation
    holoSkyMat.uniforms.uTime.value = time;
    holoSkyMat.uniforms.uFestival.value = festivalMix;
    holoSkyMat.uniforms.uDayMix.value = dayMix;

    // Warm city brightness boosts gracefully during Spring Festival mode!
    const festBoost = 1.0 + festivalMix * 0.42;
    lanternMat.emissiveIntensity = 1.35 + festivalMix * 0.75 + Math.sin(time * 2.4) * 0.14;
    buildingFacadeMat.emissiveIntensity = 1.0 + festivalMix * 0.28;

    warmCityLights.forEach((pl, idx) => {
      const baseInten = idx === 0 ? 24 : idx === 1 ? 18 : 16;
      pl.intensity = baseInten * festBoost;
    });

    // Subtle festive sway on hanging red lanterns
    lanternGroups.forEach((lg, idx) => {
      lg.rotation.z = Math.sin(time * 1.55 + idx * 0.65) * 0.08;
    });

    // Glide 3-Car Articulated Ring-Metro Train smoothly around cavern perimeter!
    const metroSpeed = 0.082 + ignitionLevel * 0.055;
    const baseU = (time * metroSpeed) % 1.0;
    const carSpacing = 0.068;

    metroCars.forEach((car, idx) => {
      const u = (baseU - idx * carSpacing + 1.0) % 1.0;
      const visible = u > 0.03 && u < 0.97;
      car.visible = visible;
      if (visible) {
        metroCurve.getPointAt(u, tmpPos);
        metroCurve.getPointAt(Math.min(0.999, u + 0.015), tmpNext);
        car.position.set(tmpPos.x, tmpPos.y + 0.14, tmpPos.z);
        car.lookAt(tmpNext.x, tmpNext.y + 0.14, tmpNext.z);
      }
    });

    // Elevator capsule smooth vertical travel (y = -8.2 up to +3.6 in assembled coordinates,
    // clamped neatly inside Tier -1 if exploded by main.ts!)
    const elevWave = 0.5 + 0.5 * Math.sin(time * (0.48 + ignitionLevel * 0.35));
    const elevatorLocalY = THREE.MathUtils.lerp(Y_FLOOR + 1.15, Y_FLOOR + 12.2, elevWave);

    return { metroPhase: baseU, elevatorLocalY };
  };

  return {
    tierUnderground,
    holoSkyMat,
    acrylicMat,
    warmCityLights,
    lanternMat,
    elevatorCapsule,
    updateUnderground,
  };
}
