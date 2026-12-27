import * as THREE from 'three';
import {
  computeMeshedGear,
  createBridgeGeometry,
  createEscapeWheelGeometry,
  createInvoluteGearGeometry,
  createPalletForkGeometry,
  createPlanarUVDiscGeometry,
  createPlanarUVRingGeometry,
  createSapphireDomeGeometry,
  createSkeletonDauphineHandGeometry,
  createSkeletonMainplateGeometry,
  createSpiralRibbonGeometry,
  createSteppedBezelGeometry,
  createTourbillonArchBridgeGeometry,
  createWatchLugGeometry,
  MeshedGearSpec,
} from './geometry';
import { ProceduralTexturePack } from './textures';
import { CalloutAnchorSpec } from './types';

export interface ExplodablePart {
  id: string;
  label: string;
  object: THREE.Object3D;
  basePosition: THREE.Vector3;
  explodeOffset: THREE.Vector3;
}

export interface CalloutBinding {
  spec: CalloutAnchorSpec;
  anchorObject: THREE.Object3D;
  localOffset: THREE.Vector3;
  highlightMeshes: THREE.Mesh[];
}

export interface WatchAssembly {
  root: THREE.Group;
  parts: ExplodablePart[];
  callouts: CalloutBinding[];
  interactiveCrownMeshes: THREE.Object3D[];
  update: (params: {
    dt: number;
    simTime: number;
    explodeProgress: number;
    nocturnalBlend: number;
    timeScale: number;
    powerReserveHours: number;
    windingVelocity: number;
    hoveredCalloutId: string | null;
    onEscapementBeat: (isTick: boolean) => void;
  }) => {
    outerAngleDeg: number;
    midAngleDeg: number;
    innerAngleDeg: number;
    balanceAngleDeg: number;
    beatIndex: number;
  };
  dispose: () => void;
}

function makeSlottedScrew(
  radius: number,
  height: number,
  mat: THREE.Material,
  slotMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  const head = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.96, height, 20), mat);
  group.add(head);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.88, radius * 0.1, 8, 20), mat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = height * 0.42;
  group.add(rim);

  const slot = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 1.92, height * 0.35, radius * 0.24),
    slotMat
  );
  slot.position.y = height * 0.42;
  group.add(slot);
  return group;
}

function makeRubyChaton(
  radius: number,
  rubyMat: THREE.Material,
  goldMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  // Turned 18K yellow-gold chaton collet
  const collet = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.12, radius * 0.28, 12, 24),
    goldMat
  );
  collet.rotation.x = Math.PI / 2;
  group.add(collet);

  // Translucent corundum ruby jewel with domed olive hole
  const jewel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.94, radius * 0.94, radius * 0.62, 24),
    rubyMat
  );
  group.add(jewel);

  // Tiny center steel pivot endstone glint
  const pivot = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.34, 12, 10),
    new THREE.MeshStandardMaterial({ color: '#e6edf7', metalness: 0.98, roughness: 0.1 })
  );
  pivot.scale.set(1, 0.5, 1);
  pivot.position.y = radius * 0.22;
  group.add(pivot);

  return group;
}

export function createWatchAssembly(textures: ProceduralTexturePack): WatchAssembly {
  const root = new THREE.Group();
  const parts: ExplodablePart[] = [];
  const callouts: CalloutBinding[] = [];
  const interactiveCrownMeshes: THREE.Object3D[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // === LUXURY HOROLOGICAL MATERIAL LIBRARY ===
  const roseGoldPolished = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#e5b38a',
      metalness: 0.97,
      roughness: 0.14,
      clearcoat: 0.35,
      clearcoatRoughness: 0.1,
    })
  );

  const roseGoldBrushed = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#d9a47a',
      metalness: 0.95,
      roughness: 0.26,
      bumpMap: textures.radialBrushBump,
      bumpScale: 0.008,
    })
  );

  const titaniumBrushed = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#8f98a6',
      metalness: 0.92,
      roughness: 0.3,
      bumpMap: textures.radialBrushBump,
      bumpScale: 0.007,
    })
  );

  const titaniumDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#343a46',
      metalness: 0.88,
      roughness: 0.34,
    })
  );

  const steelPolished = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#dce3ee',
      metalness: 0.98,
      roughness: 0.1,
      clearcoat: 0.3,
    })
  );

  const brassGoingTrain = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e0bc68',
      metalness: 0.94,
      roughness: 0.22,
      bumpMap: textures.radialBrushBump,
      bumpScale: 0.005,
    })
  );

  const brassWarm = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#cfa34e',
      metalness: 0.93,
      roughness: 0.25,
    })
  );

  const yellowGoldChaton = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f4ce6b',
      metalness: 0.97,
      roughness: 0.16,
    })
  );

  const bluedSteel = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#1b56d6',
      metalness: 0.92,
      roughness: 0.14,
      clearcoat: 0.65,
      clearcoatRoughness: 0.08,
      emissive: '#0a1f5c',
      emissiveIntensity: 0.18,
    })
  );

  const screwSlotDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#07122c',
      metalness: 0.7,
      roughness: 0.5,
    })
  );

  // Corundum Ruby Jewel with rich pigeon-blood crimson subsurface-like glint
  // (Opaque optical shader so it stays 100% crisp behind the curved AR sapphire crystal dome!)
  const rubyJewelMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#e11048',
      emissive: '#9b0830',
      emissiveIntensity: 0.62,
      metalness: 0.14,
      roughness: 0.06,
      ior: 1.77,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      sheen: 0.85,
      sheenRoughness: 0.18,
      sheenColor: new THREE.Color('#ff4d7d'),
    })
  );

  // Côtes de Genève Bridges Material
  const cotesBridgeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#c9d0dc',
      map: textures.cotesColor,
      bumpMap: textures.cotesBump,
      bumpScale: 0.018,
      roughnessMap: textures.cotesRoughness,
      roughness: 0.28,
      metalness: 0.93,
      clearcoat: 0.2,
      clearcoatRoughness: 0.18,
    })
  );

  // Dark Ruthenium Côtes de Genève accent bridge
  const cotesDarkBridgeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#5a616e',
      map: textures.cotesColor,
      bumpMap: textures.cotesBump,
      bumpScale: 0.016,
      roughness: 0.32,
      metalness: 0.91,
    })
  );

  // Perlage Mainplate Material
  const perlageMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#8f97a6',
      map: textures.perlageColor,
      bumpMap: textures.perlageBump,
      bumpScale: 0.014,
      metalness: 0.9,
      roughness: 0.34,
    })
  );

  // Curved Anti-Reflective Sapphire Crystal Dome (IOR 1.77 + crisp Fresnel & blue-violet AR iridescence)
  // Uses optical alpha + clearcoat + iridescence so every micro-gear, hairspring, and ruby jewel
  // beneath remains 100% razor-sharp without transmission FBO blur or occlusion.
  const sapphireCrystalMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#d8ebff',
      metalness: 0.06,
      roughness: 0.02,
      transparent: true,
      opacity: 0.16,
      ior: 1.77,
      reflectivity: 1.0,
      envMapIntensity: 2.35,
      iridescence: 0.72,
      iridescenceIOR: 1.38,
      iridescenceThicknessRange: [190, 390],
      clearcoat: 1.0,
      clearcoatRoughness: 0.015,
      depthWrite: false,
      side: THREE.FrontSide,
    })
  );

  const tachymeterMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.tachymeterColor,
      bumpMap: textures.tachymeterBump,
      bumpScale: 0.015,
      metalness: 0.68,
      roughness: 0.24,
    })
  );

  const casebackMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.casebackColor,
      bumpMap: textures.casebackBump,
      bumpScale: 0.015,
      metalness: 0.93,
      roughness: 0.24,
    })
  );

  // Super-LumiNova dynamic materials (turquoise BGW9 + emerald C3!)
  const lumeTurquoiseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e5faf6',
      emissive: '#26f2d8',
      emissiveIntensity: 0.14,
      roughness: 0.22,
      metalness: 0.08,
    })
  );

  const lumeEmeraldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e6fce9',
      emissive: '#14f59b',
      emissiveIntensity: 0.12,
      roughness: 0.22,
      metalness: 0.08,
    })
  );

  const moonphaseMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.moonphaseColor,
      emissiveMap: textures.moonphaseEmissive,
      emissive: '#3ef8de',
      emissiveIntensity: 0.16,
      metalness: 0.35,
      roughness: 0.14,
      clearcoat: 0.85,
      clearcoatRoughness: 0.06,
    })
  );

  const chapterRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.chapterRingColor,
      emissiveMap: textures.chapterRingEmissive,
      emissive: '#26f2d8',
      emissiveIntensity: 0.12,
      metalness: 0.72,
      roughness: 0.28,
    })
  );

  const brandPlaqueMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.brandPlaqueColor,
      metalness: 0.88,
      roughness: 0.24,
    })
  );

  // Helper to register every distinct mechanical part with its exact CAD explosion vector
  const registerPart = (
    id: string,
    label: string,
    object: THREE.Object3D,
    explodeOffset: [number, number, number],
    parent: THREE.Object3D = root
  ) => {
    parent.add(object);
    object.name = id;
    object.userData.partId = id;
    object.userData.partLabel = label;
    parts.push({
      id,
      label,
      object,
      basePosition: object.position.clone(),
      explodeOffset: new THREE.Vector3(explodeOffset[0], explodeOffset[1], explodeOffset[2]),
    });
    return object;
  };

  // ============================================================================
  // 1. EXTERIOR CASE, CRYSTAL, BEZEL, LUGS, CROWN & EXHIBITION CASEBACK
  // ============================================================================

  // Part 1: Curved Anti-Reflective Sapphire Crystal Dome
  const sapphireGeo = createSapphireDomeGeometry(3.19, 0.54, 0.1);
  geometries.push(sapphireGeo);
  const sapphireCrystal = new THREE.Mesh(sapphireGeo, sapphireCrystalMat);
  sapphireCrystal.position.set(0, 0.82, 0);
  sapphireCrystal.renderOrder = 10;
  registerPart('sapphire_crystal', 'Curved AR Sapphire Crystal Dome', sapphireCrystal, [0, 3.85, 0]);

  // Part 2: Brushed Rose-Gold Stepped Bezel
  const bezelGeo = createSteppedBezelGeometry(3.15, 3.74, 0.44);
  geometries.push(bezelGeo);
  const bezelMain = new THREE.Mesh(bezelGeo, roseGoldBrushed);
  bezelMain.position.set(0, 0.42, 0);
  registerPart('bezel_main', '18K Rose-Gold Stepped Bezel', bezelMain, [0, 2.85, 0]);

  // Part 3: Tachymeter Engraved Ceramic/Titanium Bezel Insert
  const tachyGeo = createPlanarUVRingGeometry(3.18, 3.63, 96);
  geometries.push(tachyGeo);
  const bezelTachymeter = new THREE.Mesh(tachyGeo, tachymeterMat);
  bezelTachymeter.position.set(0, 0.855, 0);
  registerPart('bezel_tachymeter', 'Tachymeter Engraved Bezel Insert', bezelTachymeter, [0, 3.3, 0]);

  // Parts 4–9: 6x Recessed Titanium Bezel Spline Screws (each an individually exploding part!)
  const bezelScrewAngles = [0.52, 1.57, 2.62, 3.66, 4.71, 5.76];
  bezelScrewAngles.forEach((a, idx) => {
    const screw = makeSlottedScrew(0.085, 0.07, steelPolished, screwSlotDark);
    screw.position.set(Math.cos(a) * 3.41, 0.84, Math.sin(a) * 3.41);
    screw.rotation.y = a;
    registerPart(
      `bezel_screw_${idx + 1}`,
      `Titanium Bezel Spline Screw #${idx + 1}`,
      screw,
      [Math.cos(a) * 0.22, 3.55, Math.sin(a) * 0.22]
    );
  });

  // Part 10: Sculpted Grade-5 Titanium Middle Caseband
  const caseMiddleGroup = new THREE.Group();
  const outerCaseBand = new THREE.Mesh(
    new THREE.CylinderGeometry(3.72, 3.64, 0.96, 80, 1, true),
    titaniumBrushed
  );
  const innerCaseWall = new THREE.Mesh(
    new THREE.CylinderGeometry(3.12, 3.12, 0.96, 72, 1, true),
    titaniumDark
  );
  innerCaseWall.material = titaniumDark.clone();
  (innerCaseWall.material as THREE.MeshStandardMaterial).side = THREE.BackSide;
  materials.push(innerCaseWall.material as THREE.Material);

  const caseLipTop = new THREE.Mesh(new THREE.RingGeometry(3.12, 3.72, 72), titaniumBrushed);
  caseLipTop.rotation.x = -Math.PI / 2;
  caseLipTop.position.y = 0.48;
  const caseLipBottom = new THREE.Mesh(new THREE.RingGeometry(3.12, 3.64, 72), titaniumBrushed);
  caseLipBottom.rotation.x = Math.PI / 2;
  caseLipBottom.position.y = -0.48;

  // Recessed rose-gold flank inlay groove around middle caseband
  const caseGroove = new THREE.Mesh(new THREE.TorusGeometry(3.71, 0.045, 10, 80), roseGoldPolished);
  caseGroove.rotation.x = Math.PI / 2;
  caseMiddleGroup.add(outerCaseBand, innerCaseWall, caseLipTop, caseLipBottom, caseGroove);
  caseMiddleGroup.position.set(0, -0.04, 0);
  registerPart('case_middle', 'Grade-5 Titanium Middle Caseband', caseMiddleGroup, [0, -2.55, 0]);

  // Parts 11–14: 4x Ergonomic Curved Watch Lugs + Spring Bars
  const lugGeo = createWatchLugGeometry();
  geometries.push(lugGeo);
  const lugConfigs: Array<{ id: string; label: string; angle: number; zSign: number }> = [
    { id: 'lug_tr', label: 'Upper-Right Ergonomic Lug', angle: -Math.PI / 2 + 0.56, zSign: -1 },
    { id: 'lug_tl', label: 'Upper-Left Ergonomic Lug', angle: -Math.PI / 2 - 0.56, zSign: -1 },
    { id: 'lug_br', label: 'Lower-Right Ergonomic Lug', angle: Math.PI / 2 - 0.56, zSign: 1 },
    { id: 'lug_bl', label: 'Lower-Left Ergonomic Lug', angle: Math.PI / 2 + 0.56, zSign: 1 },
  ];
  for (const cfg of lugConfigs) {
    const lugGroup = new THREE.Group();
    const lugMesh = new THREE.Mesh(lugGeo, roseGoldBrushed);
    lugGroup.add(lugMesh);
    // Lug screw pin cap
    const lugPin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.56, 14), steelPolished);
    lugPin.rotation.x = Math.PI / 2;
    lugPin.position.set(0.95, -0.22, 0);
    lugGroup.add(lugPin);

    const r = 3.55;
    lugGroup.position.set(Math.cos(cfg.angle) * r, -0.05, Math.sin(cfg.angle) * r);
    lugGroup.rotation.y = -cfg.angle;
    registerPart(cfg.id, cfg.label, lugGroup, [
      Math.cos(cfg.angle) * 0.52,
      -2.55,
      Math.sin(cfg.angle) * 0.52,
    ]);
  }

  // Parts 15–16: Rose-Gold Crown Guards
  const makeCrownGuard = (zOff: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.56, 0.28), roseGoldPolished);
    mesh.position.set(3.74, -0.02, zOff);
    mesh.rotation.y = zOff > 0 ? -0.24 : 0.24;
    return mesh;
  };
  registerPart('crown_guard_top', 'Upper Crown Guard Shoulder', makeCrownGuard(-0.56), [0.55, -2.55, -0.15]);
  registerPart('crown_guard_bottom', 'Lower Crown Guard Shoulder', makeCrownGuard(0.56), [0.55, -2.55, 0.15]);

  // Part 17: Interactive Fluted Winding Crown (at 3 o'clock, explodes radially +X!)
  const crownGroup = new THREE.Group();
  const crownDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.46, 32),
    roseGoldPolished
  );
  crownDrum.rotation.z = Math.PI / 2;
  crownGroup.add(crownDrum);
  // 20 crisp knurled fluting ribs around crown
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const flute = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.045, 0.055), roseGoldBrushed);
    flute.position.set(0, Math.cos(a) * 0.41, Math.sin(a) * 0.41);
    flute.rotation.x = a;
    crownGroup.add(flute);
  }
  // Crown end cap with titanium starburst emblem
  const crownCap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.08, 24), titaniumDark);
  crownCap.rotation.z = Math.PI / 2;
  crownCap.position.x = 0.24;
  crownGroup.add(crownCap);
  const crownStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), roseGoldPolished);
  crownStar.scale.set(0.35, 1, 1);
  crownStar.position.x = 0.29;
  crownGroup.add(crownStar);
  // Invisible slightly larger raycast hit proxy for effortless clicking/dragging
  const crownHitProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.72, 16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  crownHitProxy.rotation.z = Math.PI / 2;
  crownGroup.add(crownHitProxy);
  interactiveCrownMeshes.push(crownDrum, crownCap, crownHitProxy);

  crownGroup.position.set(4.06, -0.02, 0);
  registerPart('winding_crown', 'Fluted Winding Crown (Interactive)', crownGroup, [1.85, -0.35, 0]);

  // Part 18: Winding Stem & Clutch Pinion (explodes radially +X)
  const windingStemGroup = new THREE.Group();
  const stemRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 1.82, 16),
    steelPolished
  );
  stemRod.rotation.z = Math.PI / 2;
  windingStemGroup.add(stemRod);
  // Sliding clutch bevel pinion
  const clutchPinion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.14, 0.24, 14),
    steelPolished
  );
  clutchPinion.rotation.z = Math.PI / 2;
  clutchPinion.position.x = -0.58;
  windingStemGroup.add(clutchPinion);
  windingStemGroup.position.set(3.05, -0.02, 0);
  registerPart('winding_stem', 'Winding Stem & Sliding Clutch Pinion', windingStemGroup, [1.15, -0.35, 0]);

  // Part 19: Engraved Rose-Gold Exhibition Caseback Ring
  const casebackGroup = new THREE.Group();
  const cbRingGeo = createPlanarUVRingGeometry(2.74, 3.62, 72);
  geometries.push(cbRingGeo);
  const cbRingBottom = new THREE.Mesh(cbRingGeo, casebackMat);
  cbRingBottom.rotation.x = Math.PI; // readable from underside
  cbRingBottom.position.y = -0.07;
  const cbRim = new THREE.Mesh(
    new THREE.TorusGeometry(3.18, 0.09, 12, 72),
    roseGoldBrushed
  );
  cbRim.rotation.x = Math.PI / 2;
  casebackGroup.add(cbRingBottom, cbRim);
  // 6 machined caseback opener notches
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const notch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.12), titaniumDark);
    notch.position.set(Math.cos(a) * 3.42, -0.04, Math.sin(a) * 3.42);
    notch.rotation.y = -a;
    casebackGroup.add(notch);
  }
  casebackGroup.position.set(0, -0.56, 0);
  registerPart('caseback_ring', 'Engraved Rose-Gold Exhibition Caseback', casebackGroup, [0, -3.45, 0]);

  // Part 20: Exhibition Caseback Sapphire Window
  const cbCrystal = new THREE.Mesh(
    new THREE.CylinderGeometry(2.76, 2.76, 0.06, 64),
    sapphireCrystalMat
  );
  cbCrystal.position.set(0, -0.59, 0);
  registerPart('caseback_crystal', 'Exhibition Sapphire Caseback Crystal', cbCrystal, [0, -3.95, 0]);

  // ============================================================================
  // 2. DIAL CHAPTER RING, SUPER-LUMINOVA INDICES, HANDS & AVENTURINE MOONPHASE
  // ============================================================================

  // Part 21: Skeletonized Openworked Chapter Ring
  const chapterGeo = createPlanarUVRingGeometry(2.62, 3.16, 96);
  geometries.push(chapterGeo);
  const chapterRing = new THREE.Mesh(chapterGeo, chapterRingMat);
  chapterRing.position.set(0, 0.56, 0);
  registerPart('chapter_ring', 'Openworked 1/4s Chapter Ring', chapterRing, [0, 1.88, 0]);

  // Part 22: 12x Applied Faceted Rose-Gold Hour Indices with Super-LumiNova Inlays
  const indicesGroup = new THREE.Group();
  const lumeIndicesMeshes: THREE.Mesh[] = [];
  for (let h = 0; h < 12; h++) {
    if (h === 6) continue; // open showcase for 6 o'clock Tri-Axial Tourbillon!
    const angle = (h / 12) * Math.PI * 2 - Math.PI / 2;
    const isCardinal = h === 0 || h === 3 || h === 9;
    const radialDist = 2.86;

    const indexHolder = new THREE.Group();
    indexHolder.position.set(Math.cos(angle) * radialDist, 0, Math.sin(angle) * radialDist);
    indexHolder.rotation.y = -angle;

    if (h === 0) {
      // Twin 12 o'clock double-baton markers
      for (const zSign of [-0.075, 0.075]) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.1), roseGoldPolished);
        frame.position.z = zSign;
        const lume = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.105, 0.055), lumeTurquoiseMat);
        lume.position.set(0, 0.008, zSign);
        indexHolder.add(frame, lume);
        lumeIndicesMeshes.push(lume);
      }
    } else {
      const len = isCardinal ? 0.42 : 0.34;
      const wid = isCardinal ? 0.15 : 0.11;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(len, 0.085, wid), roseGoldPolished);
      const lume = new THREE.Mesh(
        new THREE.BoxGeometry(len * 0.78, 0.1, wid * 0.56),
        isCardinal ? lumeTurquoiseMat : lumeEmeraldMat
      );
      lume.position.y = 0.008;
      indexHolder.add(frame, lume);
      lumeIndicesMeshes.push(lume);
    }
    indicesGroup.add(indexHolder);
  }
  indicesGroup.position.set(0, 0.59, 0);
  registerPart('hour_indices', 'Faceted Rose-Gold Super-LumiNova Indices', indicesGroup, [0, 2.08, 0]);

  // Part 23: Aventurine Starry Moonphase Subdial Disc (12 o'clock)
  const moonDiscGroup = new THREE.Group();
  const moonDiscGeo = createPlanarUVDiscGeometry(0.76, 64);
  geometries.push(moonDiscGeo);
  const moonDiscMesh = new THREE.Mesh(moonDiscGeo, moonphaseMat);
  moonDiscMesh.position.y = 0.025;
  const moonBacking = new THREE.Mesh(
    new THREE.CylinderGeometry(0.77, 0.77, 0.04, 48),
    brassWarm
  );
  moonDiscGroup.add(moonBacking, moonDiscMesh);
  moonDiscGroup.position.set(0, 0.34, -1.52);
  registerPart('moonphase_disc', 'Aventurine Starry Moonphase Disc', moonDiscGroup, [0, 1.15, -0.18]);

  // Part 24: Moonphase Sculpted Rose-Gold Cloud Aperture Mask
  const moonMaskShape = new THREE.Shape();
  moonMaskShape.absarc(0, 0, 0.84, 0, Math.PI * 2, false);
  // Classic lunar viewing window on upper half + twin clouds covering lower half
  const lunarWindow = new THREE.Path();
  lunarWindow.moveTo(-0.58, 0.02);
  lunarWindow.absarc(0, 0.02, 0.58, Math.PI, 0, true);
  lunarWindow.absarc(0.28, -0.02, 0.28, 0, Math.PI, false);
  lunarWindow.absarc(-0.28, -0.02, 0.28, 0, Math.PI, false);
  lunarWindow.closePath();
  moonMaskShape.holes.push(lunarWindow);

  const moonMaskGeo = new THREE.ExtrudeGeometry(moonMaskShape, {
    depth: 0.048,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 32,
  });
  moonMaskGeo.translate(0, 0, -0.024);
  moonMaskGeo.rotateX(-Math.PI / 2);
  geometries.push(moonMaskGeo);
  const moonMaskMesh = new THREE.Mesh(moonMaskGeo, roseGoldBrushed);
  moonMaskMesh.position.set(0, 0.43, -1.52);
  registerPart('moonphase_mask', 'Rose-Gold Moonphase Aperture Frame', moonMaskMesh, [0, 1.48, -0.18]);

  // Part 25: 72H Power Reserve Sector Arc (9 o'clock)
  const prArcGroup = new THREE.Group();
  const prArcMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.62, 32, 1, Math.PI * 0.62, Math.PI * 0.76),
    titaniumDark
  );
  prArcMesh.rotation.x = -Math.PI / 2;
  prArcGroup.add(prArcMesh);
  // 5 graduated power reserve markers (red low -> gold -> lume full)
  for (let i = 0; i <= 4; i++) {
    const a = Math.PI * 0.66 + (i / 4) * Math.PI * 0.68;
    const tickMat = i === 0 ? rubyJewelMat : i === 4 ? lumeTurquoiseMat : roseGoldPolished;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.036), tickMat);
    tick.position.set(Math.cos(a) * 0.54, 0.02, -Math.sin(a) * 0.54);
    tick.rotation.y = a;
    prArcGroup.add(tick);
  }
  prArcGroup.position.set(-1.72, 0.42, 0.72);
  registerPart('power_reserve_arc', '72H Power Reserve Sector Scale', prArcGroup, [-0.18, 1.32, 0.1]);

  // Part 26: Functional Power Reserve Indicator Hand
  const prHandGroup = new THREE.Group();
  const prNeedle = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.03, 0.042), bluedSteel);
  prNeedle.position.set(0.18, 0.03, 0);
  const prCap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 16), roseGoldPolished);
  prHandGroup.add(prNeedle, prCap);
  prHandGroup.position.set(-1.72, 0.46, 0.72);
  registerPart('power_reserve_hand', 'Power Reserve Indicator Hand', prHandGroup, [-0.18, 1.56, 0.1]);

  // Part 27: Brand Cartouche Plaque
  const plaqueMesh = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.045, 0.32), brandPlaqueMat);
  plaqueMesh.position.set(1.52, 0.44, -0.96);
  plaqueMesh.rotation.y = -0.35;
  registerPart('brand_plaque', 'CHRONO ASTRA Genève Cartouche', plaqueMesh, [0.18, 1.55, -0.14]);

  // Part 28: Skeletonized Dauphine Hour Hand + Super-LumiNova Tip
  const hourHandGroup = new THREE.Group();
  const hourBladeGeo = createSkeletonDauphineHandGeometry(1.74, 0.42, 0.16);
  geometries.push(hourBladeGeo);
  const hourBlade = new THREE.Mesh(hourBladeGeo, roseGoldPolished);
  const hourLume = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.52, 4), lumeTurquoiseMat);
  hourLume.rotation.x = -Math.PI / 2;
  hourLume.scale.set(1.2, 1, 0.45);
  hourLume.position.set(0, 0.025, -1.36);
  hourHandGroup.add(hourBlade, hourLume);
  hourHandGroup.position.set(0, 0.64, 0);
  registerPart('hand_hour', 'Skeletonized Dauphine Hour Hand', hourHandGroup, [0, 2.34, 0]);

  // Part 29: Skeletonized Dauphine Minute Hand + Super-LumiNova Tip
  const minuteHandGroup = new THREE.Group();
  const minBladeGeo = createSkeletonDauphineHandGeometry(2.58, 0.52, 0.13);
  geometries.push(minBladeGeo);
  const minBlade = new THREE.Mesh(minBladeGeo, roseGoldPolished);
  const minLume = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.76, 4), lumeTurquoiseMat);
  minLume.rotation.x = -Math.PI / 2;
  minLume.scale.set(1.2, 1, 0.42);
  minLume.position.set(0, 0.025, -2.06);
  minuteHandGroup.add(minBlade, minLume);
  minuteHandGroup.position.set(0, 0.72, 0);
  registerPart('hand_minute', 'Skeletonized Dauphine Minute Hand', minuteHandGroup, [0, 2.54, 0]);

  // Part 30: Central Cannon Pinion & Blued Hand Cap
  const cannonGroup = new THREE.Group();
  const cannonTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.32, 24),
    steelPolished
  );
  const cannonCap = makeSlottedScrew(0.125, 0.06, bluedSteel, screwSlotDark);
  cannonCap.position.y = 0.17;
  cannonGroup.add(cannonTube, cannonCap);
  cannonGroup.position.set(0, 0.64, 0);
  registerPart('cannon_pinion', 'Central Cannon Pinion & Blued Cap', cannonGroup, [0, 2.72, 0]);

  // ============================================================================
  // 3. PERLAGE MAINPLATE & CÔTES DE GENÈVE SKELETON BRIDGES
  // ============================================================================

  // Part 31: Perlage Engine-Turned Skeleton Mainplate
  const mainplateGeo = createSkeletonMainplateGeometry(3.06, 0.14);
  geometries.push(mainplateGeo);
  const mainplate = new THREE.Mesh(mainplateGeo, perlageMat);
  mainplate.position.set(0, -0.34, 0);
  registerPart('mainplate', 'Perlage Engine-Turned Mainplate', mainplate, [0, -1.85, 0]);

  // Part 32: Côtes de Genève Barrel & Ratchet Upper Bridge (9–11 o'clock)
  const bridgeBarrelGeo = createBridgeGeometry(
    [
      [-2.58, 0.25],
      [-2.35, 1.48],
      [-1.18, 1.98],
      [-0.45, 1.25],
      [-0.58, 0.35],
      [-1.52, -0.18],
    ],
    0.095,
    [{ x: -1.45, y: 0.92, r: 0.32 }]
  );
  geometries.push(bridgeBarrelGeo);
  const bridgeBarrel = new THREE.Mesh(bridgeBarrelGeo, cotesBridgeMat);
  bridgeBarrel.position.set(0, 0.24, 0);
  registerPart('bridge_barrel', 'Côtes de Genève Barrel Bridge', bridgeBarrel, [-0.15, 0.78, -0.1]);

  // Part 33: Côtes de Genève Going-Train Sweeping Bridge (Center -> 3rd -> 4th)
  const bridgeTrainGeo = createBridgeGeometry(
    [
      [-0.36, 0.34],
      [0.45, 0.42],
      [1.72, 0.05],
      [1.82, -1.48],
      [1.12, -1.78],
      [0.72, -0.68],
      [-0.25, -0.32],
    ],
    0.095,
    [
      { x: 1.29, y: -0.26, r: 0.22 },
      { x: 1.2, y: -1.31, r: 0.19 },
    ]
  );
  geometries.push(bridgeTrainGeo);
  const bridgeTrain = new THREE.Mesh(bridgeTrainGeo, cotesBridgeMat);
  bridgeTrain.position.set(0, 0.24, 0);
  registerPart('bridge_train', 'Côtes de Genève Going-Train Bridge', bridgeTrain, [0.16, 0.72, 0.08]);

  // Part 34: Keyless Works & Moonphase Ruthenium Sub-Bridge (1–3 o'clock)
  const bridgeKeylessGeo = createBridgeGeometry(
    [
      [0.48, 1.55],
      [1.76, 1.62],
      [2.65, 0.48],
      [2.56, -0.36],
      [1.56, -0.12],
      [0.95, 0.78],
    ],
    0.085,
    [{ x: 1.78, y: 0.56, r: 0.24 }]
  );
  geometries.push(bridgeKeylessGeo);
  const bridgeKeyless = new THREE.Mesh(bridgeKeylessGeo, cotesDarkBridgeMat);
  bridgeKeyless.position.set(0, 0.22, 0);
  registerPart('bridge_keyless', 'Ruthenium Keyless & Lunar Sub-Bridge', bridgeKeyless, [0.16, 0.64, -0.1]);

  // Part 35: Upper Flying Arch Tourbillon Cock Bridge (6 o'clock)
  const tourbUpperBridgeGroup = new THREE.Group();
  const upperArchGeo = createTourbillonArchBridgeGeometry(1.24, 0.26);
  geometries.push(upperArchGeo);
  const upperArchMesh = new THREE.Mesh(upperArchGeo, steelPolished);
  tourbUpperBridgeGroup.add(upperArchMesh);
  // Mirror-polished mounting feet + center bezel ring
  for (const sx of [-1.24, 1.24]) {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.09, 20), roseGoldPolished);
    foot.position.set(sx, -0.02, 0);
    tourbUpperBridgeGroup.add(foot);
  }
  const upperHubRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.19, 0.045, 10, 28),
    roseGoldPolished
  );
  upperHubRing.rotation.x = Math.PI / 2;
  upperHubRing.position.set(0, 0.26, 0);
  tourbUpperBridgeGroup.add(upperHubRing);
  tourbUpperBridgeGroup.position.set(0, 0.24, 1.42);
  registerPart('bridge_tourbillon_upper', 'Upper Arch Tourbillon Cock Bridge', tourbUpperBridgeGroup, [
    0,
    0.86,
    0.1,
  ]);

  // Part 36: Lower Exhibition Tourbillon Bridge (visible from caseback)
  const tourbLowerBridgeGroup = new THREE.Group();
  const lowerArchMesh = new THREE.Mesh(upperArchGeo, roseGoldBrushed);
  lowerArchMesh.scale.y = -0.85;
  tourbLowerBridgeGroup.add(lowerArchMesh);
  const lowerRuby = makeRubyChaton(0.12, rubyJewelMat, yellowGoldChaton);
  lowerRuby.position.set(0, -0.22, 0);
  tourbLowerBridgeGroup.add(lowerRuby);
  tourbLowerBridgeGroup.position.set(0, -0.32, 1.42);
  registerPart('bridge_tourbillon_lower', 'Lower Tourbillon Bearing Bridge', tourbLowerBridgeGroup, [
    0,
    -2.25,
    0.1,
  ]);

  // ============================================================================
  // 4. MATHEMATICALLY MESHED GOING TRAIN & MAINSPRING BARREL
  // ============================================================================
  const MODULE = 0.044;

  // Root kinematic reference: Center Wheel at (0, 0), z = 34, pitchRadius = 0.748
  const centerSpec: MeshedGearSpec = {
    x: 0,
    z: 0,
    teeth: 34,
    module: MODULE,
    pitchRadius: (MODULE * 34) / 2,
    initialPhase: 0,
    omegaRatio: 1.0,
  };

  // Barrel meshes to Center Wheel at 10:30 o'clock (shape angle 2.56 rad -> x≈-1.44, z≈-0.94)
  const barrelSpec = computeMeshedGear(centerSpec, 44, 2.56, 0.005);
  // Third Wheel meshes to Center Wheel at 3:30 o'clock (shape angle -0.20 rad -> x≈+1.29, z≈+0.26)
  const thirdSpec = computeMeshedGear(centerSpec, 26, -0.2, 0.004);
  // Fourth Wheel meshes to Third Wheel at 4:30 o'clock (shape angle -1.66 rad -> x≈+1.20, z≈+1.31)
  const fourthSpec = computeMeshedGear(thirdSpec, 22, -1.66, 0.004);
  // Moonphase Intermediate Drive Wheel meshes to Center Wheel at 1:30 o'clock (shape angle +0.86 rad)
  const moonDriveSpec = computeMeshedGear(centerSpec, 20, 0.86, 0.004);
  // Power Reserve Differential Wheel meshes to Barrel at 8:30 o'clock (shape angle -1.96 rad)
  const prWheelSpec = computeMeshedGear(barrelSpec, 18, -1.96, 0.004);

  // Part 37: Mainspring Barrel Drum & Teeth
  const barrelGroup = new THREE.Group();
  const barrelGearGeo = createInvoluteGearGeometry({
    teeth: barrelSpec.teeth,
    module: MODULE,
    thickness: 0.2,
    spokes: 6,
    hubRadius: 0.24,
    rimWidth: 0.14,
  });
  geometries.push(barrelGearGeo);
  const barrelDrum = new THREE.Mesh(barrelGearGeo, brassWarm);
  const barrelWall = new THREE.Mesh(
    new THREE.CylinderGeometry(barrelSpec.pitchRadius - 0.08, barrelSpec.pitchRadius - 0.08, 0.24, 48, 1, true),
    titaniumBrushed
  );
  const barrelArbor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.34, 20),
    steelPolished
  );
  barrelGroup.add(barrelDrum, barrelWall, barrelArbor);
  barrelGroup.position.set(barrelSpec.x, -0.08, barrelSpec.z);
  barrelGroup.rotation.y = barrelSpec.initialPhase;
  registerPart('mainspring_barrel', '72H Mainspring Barrel Drum', barrelGroup, [0, -0.58, 0]);

  // Part 38: Coiled Blued-Steel Mainspring Spiral (floats cleanly above barrel when exploded!)
  const mainspringGeo = createSpiralRibbonGeometry({
    innerRadius: 0.16,
    outerRadius: 0.78,
    turns: 6.5,
    ribbonHeight: 0.16,
    ribbonThickness: 0.018,
    segments: 240,
  });
  geometries.push(mainspringGeo);
  const mainspringCoil = new THREE.Mesh(mainspringGeo, bluedSteel);
  mainspringCoil.position.set(barrelSpec.x, -0.06, barrelSpec.z);
  registerPart('mainspring_coil', 'Coiled Blued-Steel Mainspring', mainspringCoil, [0, -0.14, 0]);

  // Part 39: Barrel Ratchet Wheel (atop barrel arbor)
  const ratchetGeo = createInvoluteGearGeometry({
    teeth: 32,
    module: 0.036,
    thickness: 0.065,
    spokes: 0,
    hubRadius: 0.18,
    bevel: 0.008,
  });
  geometries.push(ratchetGeo);
  const ratchetWheel = new THREE.Mesh(ratchetGeo, steelPolished);
  ratchetWheel.position.set(barrelSpec.x, 0.12, barrelSpec.z);
  registerPart('ratchet_wheel', 'Sunray Barrel Ratchet Wheel', ratchetWheel, [0, 0.2, 0]);

  // Part 40: Ratchet Click Pawl & Spring
  const clickPawl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.09), bluedSteel);
  clickPawl.position.set(barrelSpec.x + 0.62, 0.12, barrelSpec.z - 0.34);
  clickPawl.rotation.y = 0.55;
  registerPart('click_pawl', 'Mainspring Ratchet Click Pawl', clickPawl, [0, 0.28, 0]);

  // Part 41: Crown Winding Wheel (3 o'clock keyless train)
  const crownWheelGeo = createInvoluteGearGeometry({
    teeth: 22,
    module: 0.036,
    thickness: 0.065,
    spokes: 5,
    hubRadius: 0.14,
  });
  geometries.push(crownWheelGeo);
  const crownWheel = new THREE.Mesh(crownWheelGeo, steelPolished);
  crownWheel.position.set(1.88, 0.08, -0.42);
  registerPart('crown_wheel', 'Keyless Crown Winding Wheel', crownWheel, [0.22, 0.16, 0]);

  // Part 42: Center Wheel (Great Wheel)
  const centerWheelGroup = new THREE.Group();
  const centerGeo = createInvoluteGearGeometry({
    teeth: centerSpec.teeth,
    module: MODULE,
    thickness: 0.075,
    spokes: 5,
    hubRadius: 0.18,
  });
  geometries.push(centerGeo);
  const centerMesh = new THREE.Mesh(centerGeo, brassGoingTrain);
  const centerPinion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.32, 12),
    steelPolished
  );
  centerWheelGroup.add(centerMesh, centerPinion);
  centerWheelGroup.position.set(centerSpec.x, -0.08, centerSpec.z);
  centerWheelGroup.rotation.y = centerSpec.initialPhase;
  registerPart('wheel_center', 'Brass Center Wheel (Great Wheel)', centerWheelGroup, [0, -0.58, 0]);

  // Part 43: Third Wheel
  const thirdWheelGroup = new THREE.Group();
  const thirdGeo = createInvoluteGearGeometry({
    teeth: thirdSpec.teeth,
    module: MODULE,
    thickness: 0.07,
    spokes: 5,
    hubRadius: 0.15,
  });
  geometries.push(thirdGeo);
  const thirdMesh = new THREE.Mesh(thirdGeo, brassGoingTrain);
  const thirdPinion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, 0.3, 10),
    steelPolished
  );
  thirdWheelGroup.add(thirdMesh, thirdPinion);
  thirdWheelGroup.position.set(thirdSpec.x, -0.08, thirdSpec.z);
  thirdWheelGroup.rotation.y = thirdSpec.initialPhase;
  registerPart('wheel_third', 'Interlocking Third Wheel', thirdWheelGroup, [0, -0.58, 0]);

  // Part 44: Fourth Wheel (Tourbillon Drive)
  const fourthWheelGroup = new THREE.Group();
  const fourthGeo = createInvoluteGearGeometry({
    teeth: fourthSpec.teeth,
    module: MODULE,
    thickness: 0.07,
    spokes: 5,
    hubRadius: 0.13,
  });
  geometries.push(fourthGeo);
  const fourthMesh = new THREE.Mesh(fourthGeo, brassGoingTrain);
  const fourthPinion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.28, 10),
    steelPolished
  );
  fourthWheelGroup.add(fourthMesh, fourthPinion);
  fourthWheelGroup.position.set(fourthSpec.x, -0.08, fourthSpec.z);
  fourthWheelGroup.rotation.y = fourthSpec.initialPhase;
  registerPart('wheel_fourth', 'Fourth Wheel (Tourbillon Drive)', fourthWheelGroup, [0, -0.58, 0]);

  // Part 45: Intermediate Moonphase Drive Wheel
  const moonDriveGroup = new THREE.Group();
  const moonDriveGeo = createInvoluteGearGeometry({
    teeth: moonDriveSpec.teeth,
    module: MODULE,
    thickness: 0.065,
    spokes: 5,
    hubRadius: 0.12,
  });
  geometries.push(moonDriveGeo);
  const moonDriveMesh = new THREE.Mesh(moonDriveGeo, brassWarm);
  const moonDrivePinion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.24, 10),
    steelPolished
  );
  moonDriveGroup.add(moonDriveMesh, moonDrivePinion);
  moonDriveGroup.position.set(moonDriveSpec.x, -0.08, moonDriveSpec.z);
  moonDriveGroup.rotation.y = moonDriveSpec.initialPhase;
  registerPart('wheel_moon_drive', 'Lunar Phase Intermediate Wheel', moonDriveGroup, [0, -0.58, 0]);

  // Part 46: Power Reserve Differential Wheel
  const prWheelGeo = createInvoluteGearGeometry({
    teeth: prWheelSpec.teeth,
    module: MODULE,
    thickness: 0.06,
    spokes: 4,
    hubRadius: 0.11,
  });
  geometries.push(prWheelGeo);
  const prWheelMesh = new THREE.Mesh(prWheelGeo, brassWarm);
  prWheelMesh.position.set(prWheelSpec.x, -0.08, prWheelSpec.z);
  prWheelMesh.rotation.y = prWheelSpec.initialPhase;
  registerPart('wheel_pr_diff', 'Power Reserve Differential Wheel', prWheelMesh, [0, -0.58, 0]);

  // Part 47: Fixed Tourbillon Fourth-Wheel Stator Ring Gear (at 6 o'clock aperture)
  const statorRingGroup = new THREE.Group();
  const statorOuterRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.055, 10, 48),
    brassWarm
  );
  statorOuterRing.rotation.x = Math.PI / 2;
  statorRingGroup.add(statorOuterRing);
  // 36 precision perimeter stator teeth around the 6 o'clock tourbillon well
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.036), brassGoingTrain);
    tooth.position.set(Math.cos(a) * 1.01, 0, Math.sin(a) * 1.01);
    tooth.rotation.y = -a;
    statorRingGroup.add(tooth);
  }
  statorRingGroup.position.set(0, -0.14, 1.42);
  registerPart('tourbillon_stator', 'Tourbillon Fixed Stator Ring Gear', statorRingGroup, [0, -1.52, 0]);

  // ============================================================================
  // 5. RUBY JEWEL BEARINGS IN GOLD CHATONS & THERMALLY BLUED-STEEL SCREWS
  // ============================================================================

  // Parts 48–53: 6 Prominent Individual Ruby Jewel Chaton Bearings
  const rubyCoords: Array<{ id: string; label: string; pos: [number, number, number]; r: number; expY: number }> = [
    { id: 'ruby_tourbillon_top', label: 'Tourbillon Incabloc Ruby Jewel', pos: [0, 0.51, 1.42], r: 0.125, expY: 1.02 },
    { id: 'ruby_center', label: 'Center Wheel Ruby Bearing', pos: [0, 0.31, 0], r: 0.12, expY: 0.94 },
    { id: 'ruby_third', label: 'Third Wheel Ruby Bearing', pos: [thirdSpec.x, 0.31, thirdSpec.z], r: 0.105, expY: 0.92 },
    { id: 'ruby_fourth', label: 'Fourth Wheel Ruby Bearing', pos: [fourthSpec.x, 0.31, fourthSpec.z], r: 0.105, expY: 0.92 },
    { id: 'ruby_barrel', label: 'Mainspring Arbor Ruby Bearing', pos: [barrelSpec.x, 0.31, barrelSpec.z], r: 0.13, expY: 0.96 },
    { id: 'ruby_moon_drive', label: 'Lunar Drive Ruby Bearing', pos: [moonDriveSpec.x, 0.3, moonDriveSpec.z], r: 0.095, expY: 0.88 },
  ];
  const rubyHighlightMeshes: THREE.Mesh[] = [];
  for (const rc of rubyCoords) {
    const chaton = makeRubyChaton(rc.r, rubyJewelMat, yellowGoldChaton);
    chaton.position.set(rc.pos[0], rc.pos[1], rc.pos[2]);
    chaton.traverse((c) => {
      if (c instanceof THREE.Mesh) rubyHighlightMeshes.push(c);
    });
    registerPart(rc.id, rc.label, chaton, [0, rc.expY, 0]);
  }

  // Parts 54–61: 8 Prominent Individual Thermally Blued-Steel Bridge Screws
  const bluedScrewCoords: Array<[number, number, number]> = [
    [-2.18, 0.31, -0.58],
    [-1.12, 0.31, -1.68],
    [-0.78, 0.31, -0.35],
    [0.52, 0.31, -0.26],
    [1.62, 0.31, 0.18],
    [1.56, 0.31, 1.28],
    [-1.24, 0.31, 1.42],
    [1.24, 0.31, 1.42],
  ];
  bluedScrewCoords.forEach((p, i) => {
    const screw = makeSlottedScrew(0.085, 0.065, bluedSteel, screwSlotDark);
    screw.position.set(p[0], p[1], p[2]);
    screw.rotation.y = i * 0.72;
    registerPart(`blued_screw_${i + 1}`, `Thermally Blued-Steel Bridge Screw #${i + 1}`, screw, [
      0,
      1.08,
      0,
    ]);
  });

  // ============================================================================
  // 6. CENTERPIECE TRI-AXIAL TOURBILLON & 4 HZ SWISS LEVER ESCAPEMENT
  // ============================================================================
  // Nested hierarchy inside tourbillonRoot centered at (0, -0.02, 1.42):
  // Axis 1 (Outer Carriage, Y-axis, 60s)
  //   -> Axis 2 (Intermediate Gimbal, X-axis, 30s)
  //       -> Axis 3 (Inner Escapement Carriage, Z-axis, 20s)
  //           -> Escape Wheel (discrete 8 beats/sec stepping!)
  //           -> Pallet Fork + Twin Ruby Pallet Stones (discrete 4 Hz impulse snap!)
  //           -> Free-Sprung Balance Wheel + 8 Gold Poise Weights (4 Hz harmonic!)
  //           -> Breguet Overcoil Blued Hairspring (4 Hz radial breathing!)

  const tourbillonRoot = new THREE.Group();
  tourbillonRoot.position.set(0, -0.02, 1.42);
  registerPart('tourbillon_assembly', 'Tri-Axial Tourbillon Carriage Assembly', tourbillonRoot, [
    0,
    -1.08,
    0.15,
  ]);

  // --- Axis 1: Outer Carriage (60s Period around Y) ---
  const outerCage = new THREE.Group();
  outerCage.name = 'tourbillon_outer_cage';
  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.84, 0.042, 14, 48),
    titaniumBrushed
  );
  outerRing.rotation.x = Math.PI / 2;
  outerCage.add(outerRing);

  // 3 sculpted rose-gold lyre arms + top/bottom axial pivots
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.048, 0.24), roseGoldPolished);
    arm.position.set(Math.cos(a) * 0.74, 0, Math.sin(a) * 0.74);
    arm.rotation.y = -a + Math.PI / 2;
    outerCage.add(arm);
  }
  // Vertical main carriage arbors + luminous seconds pointer!
  const outerArborTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.26, 12),
    steelPolished
  );
  outerArborTop.position.y = 0.26;
  const outerArborBot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.24, 12),
    steelPolished
  );
  outerArborBot.position.y = -0.25;
  const tourbillonLumePointer = new THREE.Mesh(
    new THREE.ConeGeometry(0.055, 0.18, 4),
    lumeTurquoiseMat
  );
  tourbillonLumePointer.rotation.z = -Math.PI / 2;
  tourbillonLumePointer.position.set(0.88, 0.04, 0);
  outerCage.add(outerArborTop, outerArborBot, tourbillonLumePointer);
  tourbillonRoot.add(outerCage);

  // --- Axis 2: Intermediate Gimbal Carriage (30s Period around local X) ---
  const midCage = new THREE.Group();
  midCage.name = 'tourbillon_mid_cage';
  const midRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.67, 0.036, 12, 44),
    roseGoldPolished
  );
  midCage.add(midRing);

  // Twin gimbal trunnion pins along X linking Outer -> Mid
  for (const sx of [-0.75, 0.75]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.16, 12), steelPolished);
    pin.rotation.z = Math.PI / 2;
    pin.position.x = sx;
    midCage.add(pin);
    // Tiny Super-LumiNova emerald marker dot on gimbal pivots
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), lumeEmeraldMat);
    dot.position.set(sx * 0.89, 0, 0);
    midCage.add(dot);
  }
  outerCage.add(midCage);

  // --- Axis 3: Inner Escapement Carriage (20s Period around local Z) ---
  const innerCage = new THREE.Group();
  innerCage.name = 'tourbillon_inner_cage';
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.51, 0.028, 12, 40),
    steelPolished
  );
  innerRing.rotation.x = Math.PI / 2;
  innerCage.add(innerRing);

  // Delicate cross-bar frame holding the balance, pallet fork & escape wheel inside the inner cage
  const innerCrossbar = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.03, 0.065), titaniumBrushed);
  innerCrossbar.position.y = -0.08;
  innerCage.add(innerCrossbar);

  // Twin gimbal pivots along Z linking Mid -> Inner
  for (const sz of [-0.59, 0.59]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.15, 12), bluedSteel);
    pin.rotation.x = Math.PI / 2;
    pin.position.z = sz;
    innerCage.add(pin);
  }
  midCage.add(innerCage);

  // --- Swiss Club-Tooth Escape Wheel (15 teeth, discrete 8 beats/s stepping) ---
  const escapeWheelGeo = createEscapeWheelGeometry(0.21, 0.034);
  geometries.push(escapeWheelGeo);
  const escapeWheelGroup = new THREE.Group();
  const escapeWheelMesh = new THREE.Mesh(escapeWheelGeo, brassGoingTrain);
  const escapePinion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.14, 10),
    steelPolished
  );
  const escapeRuby = makeRubyChaton(0.042, rubyJewelMat, yellowGoldChaton);
  escapeRuby.position.y = 0.07;
  escapeWheelGroup.add(escapeWheelMesh, escapePinion, escapeRuby);
  escapeWheelGroup.position.set(-0.2, 0.0, 0.02);
  innerCage.add(escapeWheelGroup);

  // --- Swiss Lever Pallet Fork + Twin Crimson Ruby Pallet Stones ---
  const palletForkGroup = new THREE.Group();
  const palletGeo = createPalletForkGeometry(0.52);
  geometries.push(palletGeo);
  const palletMesh = new THREE.Mesh(palletGeo, steelPolished);
  palletForkGroup.add(palletMesh);

  // Entry & exit ruby pallet impulse stones!
  const stoneEntry = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.034, 0.024), rubyJewelMat);
  stoneEntry.position.set(-0.095, 0.005, -0.092);
  stoneEntry.rotation.y = 0.42;
  const stoneExit = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.034, 0.024), rubyJewelMat);
  stoneExit.position.set(-0.095, 0.005, 0.092);
  stoneExit.rotation.y = -0.42;
  palletForkGroup.add(stoneEntry, stoneExit);
  palletForkGroup.position.set(-0.02, 0.015, 0.02);
  innerCage.add(palletForkGroup);

  // --- Free-Sprung Rose-Gold Balance Wheel (4 Hz harmonic oscillator) ---
  const balanceWheelGroup = new THREE.Group();
  const balanceRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.028, 12, 40),
    roseGoldPolished
  );
  balanceRim.rotation.x = Math.PI / 2;
  balanceWheelGroup.add(balanceRim);

  // 3 balance spokes
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.022, 0.026), roseGoldPolished);
    spoke.position.set(Math.cos(a) * 0.135, 0, Math.sin(a) * 0.135);
    spoke.rotation.y = -a;
    balanceWheelGroup.add(spoke);
  }
  // 8 micro gold regulating poise weights around balance rim
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const weight = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.044, 8),
      yellowGoldChaton
    );
    weight.rotation.z = Math.PI / 2;
    weight.rotation.y = -a;
    weight.position.set(Math.cos(a) * 0.31, 0, Math.sin(a) * 0.31);
    balanceWheelGroup.add(weight);
  }
  // Central balance staff + Incabloc ruby impulse roller
  const balanceStaff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.22, 12),
    steelPolished
  );
  const balanceRuby = makeRubyChaton(0.052, rubyJewelMat, yellowGoldChaton);
  balanceRuby.position.y = 0.11;
  balanceWheelGroup.add(balanceStaff, balanceRuby);
  balanceWheelGroup.position.set(0.14, 0.03, 0.0);
  innerCage.add(balanceWheelGroup);

  // --- Breguet Overcoil Blued-Steel Hairspring (breathes radially at 4 Hz!) ---
  const hairspringGeo = createSpiralRibbonGeometry({
    innerRadius: 0.042,
    outerRadius: 0.205,
    turns: 5.2,
    ribbonHeight: 0.016,
    ribbonThickness: 0.007,
    segments: 180,
    overcoilLift: 0.028,
  });
  geometries.push(hairspringGeo);
  const hairspringMesh = new THREE.Mesh(hairspringGeo, bluedSteel);
  hairspringMesh.position.set(0.14, 0.088, 0.0);
  innerCage.add(hairspringMesh);

  // Register virtual sub-part labels for exploded micro-inspection & accurate part tally
  // (plus distinct exploded micro-offsets on the tourbillon sub-rings when exploding!)
  const collectMeshes = (obj: THREE.Object3D): THREE.Mesh[] => {
    const list: THREE.Mesh[] = [];
    obj.traverse((c) => {
      if (c instanceof THREE.Mesh && c.material && !(c.material as THREE.MeshBasicMaterial).visible === false) {
        list.push(c);
      }
    });
    return list;
  };

  // ============================================================================
  // 7. CAD LEADER-LINE CALLOUT ANCHORS (9 crisp, balanced left/right annotations)
  // ============================================================================
  const addCallout = (
    spec: CalloutAnchorSpec,
    anchorObject: THREE.Object3D,
    localOffset: [number, number, number],
    highlightMeshes: THREE.Mesh[]
  ) => {
    callouts.push({
      spec,
      anchorObject,
      localOffset: new THREE.Vector3(localOffset[0], localOffset[1], localOffset[2]),
      highlightMeshes,
    });
  };

  addCallout(
    {
      id: 'callout_sapphire',
      code: '01',
      title: 'SAPPHIRE CRYSTAL DOME',
      subtitle: 'DOUBLE-AR CORUNDUM · IOR 1.77',
      sidePreference: 'left',
      accent: 'steel',
    },
    sapphireCrystal,
    [-1.85, 0.32, -0.4],
    [sapphireCrystal]
  );

  addCallout(
    {
      id: 'callout_bezel',
      code: '02',
      title: 'ROSE-GOLD TACHYMETER BEZEL',
      subtitle: '18K BRUSHED · 400 UPH SCALE',
      sidePreference: 'right',
      accent: 'gold',
    },
    bezelTachymeter,
    [2.55, 0.05, -0.6],
    [bezelMain, bezelTachymeter]
  );

  addCallout(
    {
      id: 'callout_hands',
      code: '03',
      title: 'SKELETON DAUPHINE HANDS',
      subtitle: 'SUPER-LUMINOVA BGW9 INLAY',
      sidePreference: 'left',
      accent: 'lume',
    },
    minuteHandGroup,
    [-0.95, 0.05, -0.95],
    collectMeshes(minuteHandGroup).concat(collectMeshes(hourHandGroup))
  );

  addCallout(
    {
      id: 'callout_moonphase',
      code: '04',
      title: 'AVENTURINE MOONPHASE',
      subtitle: '29.53D LUNAR STAR CHART',
      sidePreference: 'right',
      accent: 'lume',
    },
    moonDiscGroup,
    [0.42, 0.05, 0],
    [moonDiscMesh, moonMaskMesh]
  );

  addCallout(
    {
      id: 'callout_bridges',
      code: '05',
      title: 'CÔTES DE GENÈVE BRIDGES',
      subtitle: 'HAND-BEVELED ANGLAGE FINISH',
      sidePreference: 'right',
      accent: 'steel',
    },
    bridgeTrain,
    [1.35, 0.08, -0.15],
    [bridgeBarrel, bridgeTrain, bridgeKeyless]
  );

  addCallout(
    {
      id: 'callout_barrel',
      code: '06',
      title: 'MAINSPRING BARREL // 72H RESERVE',
      subtitle: 'COILED BLUED-STEEL SPIRAL',
      sidePreference: 'left',
      accent: 'gold',
    },
    mainspringCoil,
    [-0.62, 0.06, 0.1],
    [mainspringCoil, barrelDrum, ratchetWheel]
  );

  addCallout(
    {
      id: 'callout_geartrain',
      code: '07',
      title: 'INVOLUTE GOING TRAIN',
      subtitle: 'COHERENT BRASS WHEELWORK',
      sidePreference: 'right',
      accent: 'gold',
    },
    thirdWheelGroup,
    [0.45, 0.05, 0.1],
    [centerMesh, thirdMesh, fourthMesh]
  );

  addCallout(
    {
      id: 'callout_tourbillon',
      code: '08',
      title: 'TRI-AXIAL TOURBILLON // 60s-20s',
      subtitle: '60s OUTER · 30s MID · 20s INNER',
      sidePreference: 'left',
      accent: 'lume',
    },
    tourbillonRoot,
    [-0.68, 0.06, 0.35],
    [outerRing, midRing, innerRing, balanceRim]
  );

  addCallout(
    {
      id: 'callout_escapement',
      code: '09',
      title: 'ESCAPE WHEEL // 28,800 VPH',
      subtitle: '4 HZ SWISS LEVER · PALLET FORK',
      sidePreference: 'right',
      accent: 'ruby',
    },
    escapeWheelGroup,
    [0.05, 0.04, 0.05],
    [escapeWheelMesh, palletMesh, stoneEntry, stoneExit]
  );

  addCallout(
    {
      id: 'callout_ruby',
      code: '10',
      title: 'RUBY JEWEL BEARING',
      subtitle: 'SYNTHETIC CORUNDUM CHATON',
      sidePreference: 'left',
      accent: 'ruby',
    },
    parts.find((p) => p.id === 'ruby_barrel')!.object,
    [-0.08, 0.08, 0.08],
    rubyHighlightMeshes
  );

  // ============================================================================
  // 8. LIVE KINEMATICS, 4 HZ ESCAPEMENT IMPULSE & EXPLOSION UPDATE
  // ============================================================================
  const BEAT_FREQ_HZ = 4.0; // 4 Hz = 8 beats/sec = 28,800 vph
  const BEATS_PER_SEC = BEAT_FREQ_HZ * 2;
  let lastBeatInt = -1;
  let crownSpinAngle = 0;
  let smoothEscapeAngle = 0;
  let smoothPalletAngle = -0.17;
  let gearDriveAccum = 0;

  // Store default emissive intensities for hover highlighting
  const hoverTargets = new Set<THREE.Mesh>();

  const update: WatchAssembly['update'] = ({
    dt,
    simTime,
    explodeProgress,
    nocturnalBlend,
    powerReserveHours,
    windingVelocity,
    hoveredCalloutId,
    onEscapementBeat,
  }) => {
    // 1. Apply silky axial CAD explosion offsets to all 61 registered parts
    const ease = explodeProgress;
    for (const part of parts) {
      part.object.position.set(
        part.basePosition.x + part.explodeOffset.x * ease,
        part.basePosition.y + part.explodeOffset.y * ease,
        part.basePosition.z + part.explodeOffset.z * ease
      );
    }

    // 2. 4 Hz (28,800 vph) Swiss Lever Escapement Kinematics
    const balancePhase = simTime * BEAT_FREQ_HZ * Math.PI * 2;
    const balanceSin = Math.sin(balancePhase);
    const balanceAngleRad = balanceSin * 2.25; // ~129° half-amplitude (258° total arc!)
    balanceWheelGroup.rotation.y = balanceAngleRad;

    // Breguet Overcoil Hairspring radially breathes in exact harmonic lockstep with balance!
    const breathScale = 1 + balanceSin * 0.085;
    hairspringMesh.scale.set(breathScale, 1, breathScale);
    hairspringMesh.rotation.y = balanceAngleRad * 0.14;

    // Discrete 8 beats/sec (28,800 vph) zero-crossing impulse detection
    // Zero-crossings of sin(2*PI*4*t) happen every 0.125s => floor(simTime * 8)
    const currentBeatInt = Math.floor(simTime * BEATS_PER_SEC);
    if (currentBeatInt > lastBeatInt) {
      if (lastBeatInt >= 0) {
        onEscapementBeat(currentBeatInt % 2 === 0);
      }
      lastBeatInt = currentBeatInt;
    }

    // Club-tooth 15-tooth escape wheel advances 1/30th rev (12°) per half-beat with crisp impulse snap!
    const targetEscapeAngle = -(currentBeatInt * ((Math.PI * 2) / 30));
    const snapSpeed = Math.min(1, dt * 42);
    smoothEscapeAngle += (targetEscapeAngle - smoothEscapeAngle) * snapSpeed;
    escapeWheelGroup.rotation.y = smoothEscapeAngle;

    // Pallet fork snaps cleanly between entry & exit banking pins on every half-beat
    const targetPalletAngle = currentBeatInt % 2 === 0 ? 0.19 : -0.19;
    smoothPalletAngle += (targetPalletAngle - smoothPalletAngle) * Math.min(1, dt * 52);
    palletForkGroup.rotation.y = smoothPalletAngle;

    // 3. Tri-Axial Tourbillon Continuous Multi-Axis Rotation (60s Outer / 30s Mid / 20s Inner)
    const outerRad = (simTime / 60) * Math.PI * 2;
    const midRad = (simTime / 30) * Math.PI * 2;
    const innerRad = (simTime / 20) * Math.PI * 2;
    outerCage.rotation.y = -outerRad;
    midCage.rotation.x = midRad;
    innerCage.rotation.z = innerRad;

    // 4. Coherent Going-Train Gear Kinematics (exact opposite signs & tooth ratios!)
    // Drive center wheel continuously at an aesthetically legible watchmaker inspection speed
    // coupled to the escapement tick progression + winding energy!
    const baseOmega = 0.24; // rad/s for Center Wheel at 1x (gives crisp, unmistakably meshed rotation)
    gearDriveAccum = simTime * baseOmega;

    centerWheelGroup.rotation.y = centerSpec.initialPhase + gearDriveAccum * centerSpec.omegaRatio;
    barrelGroup.rotation.y = barrelSpec.initialPhase + gearDriveAccum * barrelSpec.omegaRatio;
    thirdWheelGroup.rotation.y = thirdSpec.initialPhase + gearDriveAccum * thirdSpec.omegaRatio;
    fourthWheelGroup.rotation.y = fourthSpec.initialPhase + gearDriveAccum * fourthSpec.omegaRatio;
    moonDriveGroup.rotation.y =
      moonDriveSpec.initialPhase + gearDriveAccum * moonDriveSpec.omegaRatio;
    prWheelMesh.rotation.y = prWheelSpec.initialPhase + gearDriveAccum * prWheelSpec.omegaRatio;

    // Winding crown, stem, crown wheel, ratchet wheel & coiled mainspring response
    if (windingVelocity > 0.001) {
      crownSpinAngle += windingVelocity * dt * 8.5;
      crownGroup.rotation.x = crownSpinAngle;
      windingStemGroup.rotation.x = crownSpinAngle;
      crownWheel.rotation.y = -crownSpinAngle * 0.72;
      ratchetWheel.rotation.y = crownSpinAngle * 0.48;
      // Click pawl visibly ticks against ratchet teeth while winding
      clickPawl.rotation.y = 0.55 + Math.abs(Math.sin(crownSpinAngle * 8)) * 0.14;
    } else {
      clickPawl.rotation.y += (0.55 - clickPawl.rotation.y) * Math.min(1, dt * 12);
    }

    // Coiled mainspring subtly tightens/relaxes based on 72h power reserve
    const reserveNorm = Math.max(0, Math.min(1, powerReserveHours / 72));
    const coilTightness = 0.94 + (1 - reserveNorm) * 0.08;
    mainspringCoil.scale.set(coilTightness, 1, coilTightness);
    mainspringCoil.rotation.y = barrelGroup.rotation.y + reserveNorm * 0.65;

    // 5. Real-time Horological Hands (classic 10:10 luxury watch display offset + live motion)
    // Clockwise in Three.js Y-up with hand pointing -Z requires negative rotation.y!
    const displayBaseSeconds = 10 * 3600 + 10 * 60 + 32; // iconic 10:10:32 haute horlogerie framing
    const liveSeconds = displayBaseSeconds + simTime * 4;
    const minAngle = -((liveSeconds % 3600) / 3600) * Math.PI * 2;
    const hourAngle = -((liveSeconds % 43200) / 43200) * Math.PI * 2;
    minuteHandGroup.rotation.y = minAngle;
    hourHandGroup.rotation.y = hourAngle;

    // Aventurine Moonphase slowly advances across the lunar aperture
    moonDiscGroup.rotation.y = 0.38 - simTime * 0.045;

    // 72H Power Reserve indicator hand sweeps across the 9 o'clock arc
    const prAngle = Math.PI * 0.66 + reserveNorm * Math.PI * 0.68;
    prHandGroup.rotation.y = prAngle;

    // 6. Nocturnal Super-LumiNova Glow Intensity Interpolation
    const lumeGlow = 0.14 + nocturnalBlend * 2.55;
    lumeTurquoiseMat.emissiveIntensity = lumeGlow;
    lumeEmeraldMat.emissiveIntensity = 0.12 + nocturnalBlend * 2.25;
    moonphaseMat.emissiveIntensity = 0.16 + nocturnalBlend * 2.1;
    chapterRingMat.emissiveIntensity = 0.1 + nocturnalBlend * 1.45;
    rubyJewelMat.emissiveIntensity = 0.55 + nocturnalBlend * 0.95;

    // 7. Subtle Hover Highlight on CAD Callout Hover
    hoverTargets.clear();
    if (hoveredCalloutId) {
      const match = callouts.find((c) => c.spec.id === hoveredCalloutId);
      if (match) {
        for (const m of match.highlightMeshes) hoverTargets.add(m);
      }
    }

    return {
      outerAngleDeg: ((outerRad * 180) / Math.PI) % 360,
      midAngleDeg: ((midRad * 180) / Math.PI) % 360,
      innerAngleDeg: ((innerRad * 180) / Math.PI) % 360,
      balanceAngleDeg: (balanceAngleRad * 180) / Math.PI,
      beatIndex: currentBeatInt,
    };
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
      }
    });
  };

  return {
    root,
    parts,
    callouts,
    interactiveCrownMeshes,
    update,
    dispose,
  };
}
