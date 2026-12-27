import * as THREE from 'three';
import { MaterialLibrary } from '../textures';
import { createFusionPlumeMaterial } from '../shaders';

export interface DrydockAndArkResult {
  drydockGroup: THREE.Group;
  arkGroup: THREE.Group;
  spireTipLocal: THREE.Vector3;
  update: (
    time: number,
    dysonWeight: number,
    clampOpen: number,
    throttle: number,
    undockOffset: number
  ) => void;
}

interface DroneOrbit {
  rx: number;
  ry: number;
  rz: number;
  cx: number;
  cy: number;
  speed: number;
  phase: number;
  tilt: number;
}

interface ClampPivot {
  pivot: THREE.Group;
  signZ: number;
  signY: number;
}

const ARK_CENTER_Y = 34.85;
const KEEL_Y = 32.0;
const GANTRY_TOP_Y = 38.45;

export function buildDrydockAndArk(mats: MaterialLibrary): DrydockAndArkResult {
  const drydockGroup = new THREE.Group();
  drydockGroup.name = 'OrbitalDrydockGantry';

  const arkGroup = new THREE.Group();
  arkGroup.name = 'InterstellarGenerationArk';

  // ---------------------------------------------------------------------------
  // 1. Orbital Drydock Citadel (Keel, 4 Arched Cradles, Bridge Towers, Spire)
  // ---------------------------------------------------------------------------
  // Ventral tether docking manifold locking seamlessly to CNT tether top (y = 31.45)
  const ventralHub = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 1.55, 1.25, 8),
    mats.graphiteFrame
  );
  ventralHub.position.set(0, 31.55, 0);
  ventralHub.castShadow = true;
  ventralHub.receiveShadow = true;
  drydockGroup.add(ventralHub);

  const ventralGlowRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.75, 0.085, 8, 24),
    mats.glowCyan
  );
  ventralGlowRing.rotation.x = Math.PI / 2;
  ventralGlowRing.position.set(0, 31.35, 0);
  drydockGroup.add(ventralGlowRing);

  // Twin longitudinal keel structural space-frame girders (x = -8.8 .. +8.8)
  for (const kz of [-1.85, 1.85]) {
    const keelBeam = new THREE.Mesh(
      new THREE.BoxGeometry(17.6, 0.56, 0.62),
      mats.titaniumArmor
    );
    keelBeam.position.set(0, KEEL_Y, kz);
    keelBeam.castShadow = true;
    keelBeam.receiveShadow = true;
    drydockGroup.add(keelBeam);

    // Glowing alignment strip along top of keel girders
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(16.8, 0.06, 0.14),
      mats.glowCyan
    );
    strip.position.set(0, KEEL_Y + 0.31, kz * 0.88);
    drydockGroup.add(strip);
  }

  // Keel transverse cross-deck plates & centerline alignment beacon runway
  for (let cx = -7.6; cx <= 7.6; cx += 1.9) {
    const cross = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.36, 4.1),
      mats.graphiteFrame
    );
    cross.position.set(cx, KEEL_Y - 0.08, 0);
    drydockGroup.add(cross);
  }

  // Flanking Cargo Dock Clusters & Orbital Depots along outer keel sides
  const cargoPositions = [
    [-6.8, -3.55],
    [-3.6, 3.6],
    [3.6, -3.6],
    [6.8, 3.55],
  ];
  for (const [cx, cz] of cargoPositions) {
    const cluster = new THREE.Group();
    cluster.position.set(cx, KEEL_Y + 0.15, cz);

    const dockArm = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.32, 1.85),
      mats.graphiteFrame
    );
    dockArm.position.set(0, -0.1, cz > 0 ? -0.95 : 0.95);
    cluster.add(dockArm);

    const bay = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.85, 1.35),
      mats.titaniumArmor
    );
    bay.castShadow = true;
    cluster.add(bay);

    // Stacked metallic cargo containers
    for (let k = -1; k <= 1; k++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.44, 0.92),
        k === 0 ? mats.copperAccent : mats.arkCeramicHull
      );
      box.position.set(k * 0.65, 0.62, 0);
      cluster.add(box);
    }

    const bayLight = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 0.08, 0.08),
      mats.glowAmber
    );
    bayLight.position.set(0, 0.22, cz > 0 ? 0.7 : -0.7);
    cluster.add(bayLight);

    drydockGroup.add(cluster);
  }

  // 4 Massive Arched Skeletal Gantry Cradles (x = -5.4, -1.8, +1.8, +5.4)
  const gantryXs = [-5.4, -1.8, 1.8, 5.4];
  const clampPivots: ClampPivot[] = [];
  const craneCarriages: { group: THREE.Group; baseX: number; phase: number }[] = [];

  for (let gIdx = 0; gIdx < gantryXs.length; gIdx++) {
    const gx = gantryXs[gIdx];
    const archGroup = new THREE.Group();
    archGroup.position.x = gx;

    // Symmetrical left/right (-Z / +Z) monumental hexagonal-arch cathedral ribs
    // Generous inner envelope: z = ±4.15, y = 32.2 -> 38.45 (Ark fits cleanly inside y=33.1..36.6, z=±1.9!)
    for (const sZ of [-1, 1]) {
      // Lower angled outrigger knee (z = 2.0 -> 4.35, y = 32.0 -> 33.4)
      const knee = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 2.75, 0.58),
        mats.titaniumArmor
      );
      knee.position.set(0, 32.65, sZ * 3.15);
      knee.rotation.x = sZ * 1.02;
      knee.castShadow = true;
      knee.receiveShadow = true;
      archGroup.add(knee);

      // Main vertical ribbed gantry column (z = ±4.35, y = 33.2 -> 37.3)
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 4.15, 0.68),
        mats.titaniumArmor
      );
      col.position.set(0, 35.25, sZ * 4.35);
      col.castShadow = true;
      col.receiveShadow = true;
      archGroup.add(col);

      // Dark graphite outer reinforcing buttress spine
      const spine = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 4.45, 0.36),
        mats.graphiteFrame
      );
      spine.position.set(0, 35.25, sZ * 4.76);
      archGroup.add(spine);

      // Glowing inward-facing cyan/gold vertical alignment strip
      const innerStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 3.35, 0.08),
        gIdx % 2 === 0 ? mats.glowCyan : mats.glowGold
      );
      innerStrip.position.set(0, 35.25, sZ * 3.98);
      archGroup.add(innerStrip);

      // Upper angled cathedral arch haunch (z = 4.35 -> 2.1, y = 37.2 -> 38.5)
      const haunch = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 2.65, 0.56),
        mats.titaniumArmor
      );
      haunch.position.set(0, 37.85, sZ * 3.22);
      haunch.rotation.x = -sZ * 1.05;
      haunch.castShadow = true;
      archGroup.add(haunch);

      // Articulated Drydock Locking Clamps (retract visibly outward during Space ignition!)
      const clampPivot = new THREE.Group();
      clampPivot.position.set(0, ARK_CENTER_Y, sZ * 3.92);

      const clampArm = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.24, 1.55),
        mats.copperAccent
      );
      clampArm.position.set(0, 0, -sZ * 0.78);
      clampPivot.add(clampArm);

      const clampHead = new THREE.Mesh(
        new THREE.BoxGeometry(0.54, 0.42, 0.22),
        mats.graphiteFrame
      );
      clampHead.position.set(0, 0, -sZ * 1.56);
      clampPivot.add(clampHead);

      const clampLamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.08, 0.08),
        mats.glowAmber
      );
      clampLamp.position.set(0, 0.24, -sZ * 1.52);
      clampPivot.add(clampLamp);

      archGroup.add(clampPivot);
      clampPivots.push({ pivot: clampPivot, signZ: sZ, signY: 1 });
    }

    // Upper horizontal dorsal crown truss bridging z = -2.2 -> +2.2 at y = 38.45
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.62, 4.6),
      mats.graphiteFrame
    );
    crown.position.set(0, GANTRY_TOP_Y, 0);
    crown.castShadow = true;
    archGroup.add(crown);

    const crownGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.08, 3.8),
      mats.glowGold
    );
    crownGlow.position.set(0, GANTRY_TOP_Y - 0.34, 0);
    archGroup.add(crownGlow);

    drydockGroup.add(archGroup);
  }

  // Twin longitudinal dorsal crane rails spanning all 4 gantry arches (x = -7.2 .. +7.2)
  for (const dz of [-2.15, 2.15]) {
    const dorsalRail = new THREE.Mesh(
      new THREE.BoxGeometry(14.8, 0.42, 0.42),
      mats.titaniumArmor
    );
    dorsalRail.position.set(0, GANTRY_TOP_Y + 0.22, dz);
    dorsalRail.castShadow = true;
    drydockGroup.add(dorsalRail);
  }

  // 4 Sliding Overhead Robotic Crane Carriages with articulated gold welding booms
  const craneBaseXs = [-4.2, -0.8, 2.8, 4.6];
  for (let i = 0; i < craneBaseXs.length; i++) {
    const cGroup = new THREE.Group();
    const sideZ = i % 2 === 0 ? 1 : -1;
    cGroup.position.set(craneBaseXs[i], GANTRY_TOP_Y - 0.1, sideZ * 2.15);

    const carriage = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.34, 0.68),
      mats.copperAccent
    );
    cGroup.add(carriage);

    const boomUpper = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 1.45, 0.16),
      mats.copperAccent
    );
    boomUpper.position.set(0, -0.72, -sideZ * 0.22);
    boomUpper.rotation.x = sideZ * 0.28;
    cGroup.add(boomUpper);

    const boomTip = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.95, 0.12),
      mats.graphiteFrame
    );
    boomTip.position.set(0, -1.62, -sideZ * 0.56);
    boomTip.rotation.x = sideZ * 0.42;
    cGroup.add(boomTip);

    drydockGroup.add(cGroup);
    craneCarriages.push({ group: cGroup, baseX: craneBaseXs[i], phase: i * 1.57 });
  }

  // 2 Illuminated Cantilevered Bridge Control Towers on gantry shoulders
  const buildControlTower = (tx: number, tz: number, flipZ: number) => {
    const tower = new THREE.Group();
    tower.position.set(tx, GANTRY_TOP_Y + 0.1, tz);

    const neck = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.45, 0.95),
      mats.graphiteFrame
    );
    neck.position.y = 0.72;
    neck.castShadow = true;
    tower.add(neck);

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.74, 1.42),
      mats.titaniumArmor
    );
    deck.position.set(0, 1.65, -flipZ * 0.22);
    deck.castShadow = true;
    tower.add(deck);

    // Wraparound warm amber glazed observation bridge windows (visible from all 360° angles!)
    const winFrontBack = new THREE.Mesh(
      new THREE.BoxGeometry(1.62, 0.28, 1.48),
      mats.glowAmber
    );
    winFrontBack.position.set(0, 1.68, -flipZ * 0.22);
    tower.add(winFrontBack);

    const winSides = new THREE.Mesh(
      new THREE.BoxGeometry(1.82, 0.26, 1.15),
      mats.glowAmber
    );
    winSides.position.set(0, 1.68, -flipZ * 0.22);
    tower.add(winSides);

    // Roof sensor cap & dorsal radar telemetry spire
    const roofCap = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.14, 1.22),
      mats.graphiteFrame
    );
    roofCap.position.set(0, 2.08, -flipZ * 0.22);
    tower.add(roofCap);

    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.065, 1.5, 6),
      mats.titaniumArmor
    );
    mast.position.set(0.35, 2.85, -flipZ * 0.22);
    tower.add(mast);

    const redLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 8),
      mats.glowVermilion
    );
    redLamp.position.set(0.35, 3.62, -flipZ * 0.22);
    tower.add(redLamp);

    drydockGroup.add(tower);
  };
  buildControlTower(-1.8, -3.55, -1);
  buildControlTower(5.4, 3.55, 1);

  // Upper Dyson Power Receiver Spire (y = 38.5 -> 43.2, target for all 8 Dyson Relay Beams!)
  const spireGroup = new THREE.Group();
  spireGroup.position.set(0, GANTRY_TOP_Y + 0.3, 0);

  const spireBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 1.45, 1.15, 6),
    mats.graphiteFrame
  );
  spireBase.position.y = 0.55;
  spireBase.castShadow = true;
  spireGroup.add(spireBase);

  const spireNeedle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.52, 3.35, 6),
    mats.titaniumArmor
  );
  spireNeedle.position.y = 2.7;
  spireNeedle.castShadow = true;
  spireGroup.add(spireNeedle);

  // 3 Concentric Golden Dyson Microwave Collector Halos encircling the spire
  const spireHalos: THREE.Mesh[] = [];
  for (const [hy, hr] of [
    [1.8, 1.45],
    [2.75, 1.12],
    [3.65, 0.78],
  ]) {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(hr, 0.068, 8, 6),
      mats.dysonGoldMirror
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = hy;
    spireGroup.add(halo);
    spireHalos.push(halo);
  }

  // Incandescent receiver orb at spire crown (world y = 42.65)
  const spireOrbMat = new THREE.MeshStandardMaterial({
    color: 0xffe49c,
    emissive: 0xffb83d,
    emissiveIntensity: 1.75,
    metalness: 0.2,
    roughness: 0.2,
  });
  const spireOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 1), spireOrbMat);
  spireOrb.position.y = 4.35;
  spireGroup.add(spireOrb);
  drydockGroup.add(spireGroup);

  const spireTipLocal = new THREE.Vector3(0, GANTRY_TOP_Y + 0.3 + 4.35, 0);

  // ---------------------------------------------------------------------------
  // 2. 1.8 km Interstellar Generation Ark Starship (suspended cleanly inside cradles)
  // ---------------------------------------------------------------------------
  const arkHullRoot = new THREE.Group();
  arkHullRoot.position.set(0, ARK_CENTER_Y, 0);
  arkGroup.add(arkHullRoot);

  // Central internal titanium core spine (x = -7.0 .. +6.4)
  const coreSpine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.68, 13.6, 12),
    mats.arkDarkSpine
  );
  coreSpine.rotation.z = Math.PI / 2;
  coreSpine.position.x = -0.35;
  coreSpine.castShadow = true;
  arkHullRoot.add(coreSpine);

  // A. Armored Faceted Bow Ice/Whipple Shield (x = +5.4 .. +8.3)
  const bowOuter = new THREE.Mesh(
    new THREE.ConeGeometry(1.72, 2.95, 6),
    mats.arkCeramicHull
  );
  bowOuter.rotation.z = -Math.PI / 2;
  bowOuter.position.x = 6.82;
  bowOuter.castShadow = true;
  bowOuter.receiveShadow = true;
  arkHullRoot.add(bowOuter);

  // Faceted hexagonal Whipple armor collar behind bow prow
  const bowCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.78, 1.56, 0.72, 6),
    mats.titaniumArmor
  );
  bowCollar.rotation.z = Math.PI / 2;
  bowCollar.position.x = 5.18;
  bowCollar.castShadow = true;
  arkHullRoot.add(bowCollar);

  // Glowing cyan bow deflector trim ring
  const bowDeflector = new THREE.Mesh(
    new THREE.TorusGeometry(1.62, 0.055, 8, 6),
    mats.glowCyan
  );
  bowDeflector.rotation.y = Math.PI / 2;
  bowDeflector.position.x = 5.56;
  arkHullRoot.add(bowDeflector);

  // Forward sensor lance protruding from bow nose
  const sensorLance = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.09, 1.25, 6),
    mats.copperAccent
  );
  sensorLance.rotation.z = -Math.PI / 2;
  sensorLance.position.x = 8.42;
  arkHullRoot.add(sensorLance);

  // B. Forward Command & Engineering Module + Dorsal Sensor Array (x = +3.1 .. +5.0)
  const fwdHull = new THREE.Mesh(
    new THREE.CylinderGeometry(1.22, 1.44, 1.95, 8),
    mats.arkCeramicHull
  );
  fwdHull.rotation.z = Math.PI / 2;
  fwdHull.position.x = 4.05;
  fwdHull.castShadow = true;
  arkHullRoot.add(fwdHull);

  // Dorsal command fin & optical sensor array
  const dorsalFin = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 0.65, 0.56),
    mats.titaniumArmor
  );
  dorsalFin.position.set(4.1, 1.38, 0);
  dorsalFin.castShadow = true;
  arkHullRoot.add(dorsalFin);

  const sensorDish = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.14, 0.16, 12),
    mats.copperAccent
  );
  sensorDish.position.set(4.25, 1.84, 0);
  sensorDish.rotation.z = -0.32;
  arkHullRoot.add(sensorDish);

  // C. Twin Counter-Rotating Cylindrical Habitation Drums (x = +1.45 and x = -1.25)
  const drumGeo = new THREE.CylinderGeometry(1.48, 1.48, 2.25, 24);
  drumGeo.rotateZ(Math.PI / 2);

  const habDrumA = new THREE.Mesh(drumGeo, mats.arkCeramicHull);
  habDrumA.position.x = 1.45;
  habDrumA.castShadow = true;
  habDrumA.receiveShadow = true;
  arkHullRoot.add(habDrumA);

  const habDrumB = new THREE.Mesh(drumGeo, mats.arkCeramicHull);
  habDrumB.position.x = -1.25;
  habDrumB.castShadow = true;
  habDrumB.receiveShadow = true;
  arkHullRoot.add(habDrumB);

  // Bearing collar rings separating the habitation drums
  for (const bx of [2.75, 0.1, -2.55]) {
    const bearing = new THREE.Mesh(
      new THREE.TorusGeometry(1.56, 0.12, 8, 24),
      mats.graphiteFrame
    );
    bearing.rotation.y = Math.PI / 2;
    bearing.position.x = bx;
    arkHullRoot.add(bearing);
  }

  // 4 Exposed External Structural Spine Ribs spanning over the counter-rotating drums
  for (let r = 0; r < 4; r++) {
    const ang = (r * Math.PI) / 2 + Math.PI / 4;
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(7.9, 0.22, 0.26),
      mats.arkDarkSpine
    );
    rib.position.set(0.55, Math.sin(ang) * 1.72, Math.cos(ang) * 1.72);
    rib.rotation.x = -ang;
    rib.castShadow = true;
    arkHullRoot.add(rib);
  }

  // D. Exposed Fusion Reactor Core & 4 Thermal Radiator Wings (x = -5.6 .. -2.6)
  for (let k = 0; k < 4; k++) {
    const rx = -3.1 - k * 0.72;
    const coil = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.095, 10, 20),
      k % 2 === 0 ? mats.glowCyan : mats.glowGold
    );
    coil.rotation.y = Math.PI / 2;
    coil.position.x = rx;
    arkHullRoot.add(coil);
  }

  // 4 Swept Thermal Radiator Wings projecting at ±45° (staying strictly clear of gantry arches!)
  const radMat = new THREE.MeshStandardMaterial({
    color: 0x3b2c2a,
    emissive: 0xc94f22,
    emissiveIntensity: 0.42,
    metalness: 0.78,
    roughness: 0.35,
  });
  for (let w = 0; w < 4; w++) {
    const ang = (w * Math.PI) / 2 + Math.PI / 4;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.06, 1.05), radMat);
    const dist = 1.48;
    wing.position.set(-4.2, Math.sin(ang) * dist, Math.cos(ang) * dist);
    wing.rotation.x = -ang;
    arkHullRoot.add(wing);
  }

  // Aft Heavy Engine Thrust Bulkhead (x = -5.85)
  const bulkhead = new THREE.Mesh(
    new THREE.CylinderGeometry(1.56, 1.42, 0.76, 6),
    mats.graphiteFrame
  );
  bulkhead.rotation.z = Math.PI / 2;
  bulkhead.position.x = -5.92;
  bulkhead.castShadow = true;
  arkHullRoot.add(bulkhead);

  // E. 6 Massive Aft Fusion Drive Bells (x = -8.1 .. -6.2) + Dynamic Thrust Plumes
  const plumeMat = createFusionPlumeMaterial();
  const bellNozzleGeo = new THREE.CylinderGeometry(0.32, 0.56, 1.55, 16, 1, true);
  bellNozzleGeo.rotateZ(-Math.PI / 2); // wide bell opening faces -X!
  const bellCollarGeo = new THREE.TorusGeometry(0.49, 0.055, 8, 16);
  const bellThroatGeo = new THREE.CircleGeometry(0.38, 16);
  const plumeGeo = new THREE.CylinderGeometry(0.14, 0.52, 6.2, 16, 1, true);
  plumeGeo.rotateZ(-Math.PI / 2); // vUv.y = 1 near nozzle (+X end), 0 at tip (-X end)
  plumeGeo.translate(-3.1, 0, 0);

  const throatMat = new THREE.MeshStandardMaterial({
    color: 0x9ef0ff,
    emissive: 0x3ec8ff,
    emissiveIntensity: 1.5,
    metalness: 0.2,
    roughness: 0.2,
    side: THREE.DoubleSide,
  });

  const plumeMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    const ey = Math.sin(a) * 1.04;
    const ez = Math.cos(a) * 1.04;

    const engineUnit = new THREE.Group();
    engineUnit.position.set(-6.95, ey, ez);

    // Outer metallic magnetic nozzle bell
    const bell = new THREE.Mesh(bellNozzleGeo, mats.titaniumArmor);
    bell.castShadow = true;
    engineUnit.add(bell);

    // Cooling reinforcement rings around bell exterior
    for (const bx of [-0.45, 0.05, 0.48]) {
      const ring = new THREE.Mesh(bellCollarGeo, mats.graphiteFrame);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = bx;
      ring.scale.setScalar(1.0 - (bx + 0.5) * 0.24);
      engineUnit.add(ring);
    }

    // Incandescent fusion plasma throat disk inside bell
    const throat = new THREE.Mesh(bellThroatGeo, throatMat);
    throat.rotation.y = -Math.PI / 2;
    throat.position.x = -0.35;
    engineUnit.add(throat);

    // Dynamic custom-GLSL plasma thrust plume
    const plume = new THREE.Mesh(plumeGeo, plumeMat);
    plume.position.x = -0.68;
    plume.renderOrder = 8;
    engineUnit.add(plume);
    plumeMeshes.push(plume);

    arkHullRoot.add(engineUnit);
  }

  // 3 Soft Feathered Expanding Plasma Mach Shock Rings aft of the 6 fusion drive bells
  const shockRings: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; phase: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const smat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(i === 0 ? 0x7ceaff : i === 1 ? 0x5ccfff : 0xffbe5c) },
        uOpacity: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          float band = exp(-pow((r - 0.74) * 7.5, 2.0));
          float softInner = exp(-pow((r - 0.62) * 3.8, 2.0)) * 0.25;
          float a = (band + softInner) * uOpacity;
          if (a <= 0.004) discard;
          gl_FragColor = vec4(uColor * (1.05 + band * 0.45), clamp(a, 0.0, 0.78));
        }
      `,
    });
    const smesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), smat);
    smesh.rotation.y = Math.PI / 2;
    smesh.position.set(-8.2, 0, 0);
    arkHullRoot.add(smesh);
    shockRings.push({ mesh: smesh, mat: smat, phase: i * 0.33 });
  }

  // ---------------------------------------------------------------------------
  // 3. 20 GPU-Instanced Autonomous Welding & Tug Drones patrolling the drydock
  // ---------------------------------------------------------------------------
  const droneCount = 20;
  const droneBodyGeo = new THREE.OctahedronGeometry(0.22, 0);
  droneBodyGeo.scale(1.65, 0.72, 1.15);
  const droneMesh = new THREE.InstancedMesh(droneBodyGeo, mats.copperAccent, droneCount);

  const droneLampGeo = new THREE.SphereGeometry(0.085, 8, 8);
  const droneLampMesh = new THREE.InstancedMesh(droneLampGeo, mats.glowCyan, droneCount);

  drydockGroup.add(droneMesh);
  drydockGroup.add(droneLampMesh);

  const droneOrbits: DroneOrbit[] = [];
  for (let i = 0; i < droneCount; i++) {
    droneOrbits.push({
      rx: 2.8 + (i % 5) * 1.45,
      ry: 1.9 + (i % 3) * 0.75,
      rz: 2.6 + (i % 4) * 0.62,
      cx: ((i % 4) - 1.5) * 3.1,
      cy: ARK_CENTER_Y + ((i % 3) - 1) * 0.65,
      speed: (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 5) * 0.065),
      phase: i * 1.13,
      tilt: (i % 3 - 1) * 0.32,
    });
  }

  // ---------------------------------------------------------------------------
  // 4. Bursting Molten-Gold Micro-Welding Spark Particles along Gantry Arms & Hull
  // ---------------------------------------------------------------------------
  const weldAnchors = [
    new THREE.Vector3(-4.2, ARK_CENTER_Y + 1.45, 1.42),
    new THREE.Vector3(-0.8, ARK_CENTER_Y + 1.52, -1.42),
    new THREE.Vector3(2.8, ARK_CENTER_Y + 1.48, 1.38),
    new THREE.Vector3(4.6, ARK_CENTER_Y + 1.32, -1.35),
    new THREE.Vector3(-5.4, ARK_CENTER_Y - 1.1, 1.48),
    new THREE.Vector3(1.8, ARK_CENTER_Y - 1.25, -1.45),
  ];

  const sparksPerWeld = 32;
  const totalSparks = weldAnchors.length * sparksPerWeld;
  const weldSparkGeo = new THREE.BoxGeometry(0.042, 0.34, 0.042);
  const weldSparkMat = new THREE.MeshBasicMaterial({
    color: 0xffd56b,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const weldSparks = new THREE.InstancedMesh(weldSparkGeo, weldSparkMat, totalSparks);
  drydockGroup.add(weldSparks);

  // Hot white-gold welding flash core sprites at each weld focal point
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xfff5d1,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flashGeo = new THREE.OctahedronGeometry(0.16, 0);
  const weldFlashes: THREE.Mesh[] = [];
  for (const wa of weldAnchors) {
    const fl = new THREE.Mesh(flashGeo, flashMat.clone());
    fl.position.copy(wa);
    drydockGroup.add(fl);
    weldFlashes.push(fl);
  }

  const dummy = new THREE.Object3D();
  const dirVec = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);

  return {
    drydockGroup,
    arkGroup,
    spireTipLocal,
    update(
      time: number,
      dysonWeight: number,
      clampOpen: number,
      throttle: number,
      undockOffset: number
    ) {
      // Counter-rotate Generation Ark twin habitation drums smoothly
      habDrumA.rotation.x = time * 0.22;
      habDrumB.rotation.x = -time * 0.22;

      // Gently nudge Generation Ark forward along +X during undock sequence
      arkHullRoot.position.x = undockOffset;

      // Rotate upper Dyson power receiver halos & intensify orb in Dyson overdrive
      for (let i = 0; i < spireHalos.length; i++) {
        spireHalos[i].rotation.z = time * (i % 2 === 0 ? 0.42 : -0.58);
      }
      spireOrbMat.emissiveIntensity = 1.65 + dysonWeight * 1.4 + throttle * 0.9;

      // Retract drydock mechanical locking clamps outward smoothly during Space ignition!
      const openAngle = clampOpen * 0.92;
      for (const cp of clampPivots) {
        cp.pivot.rotation.x = cp.signZ * openAngle;
      }

      // Slide overhead crane carriages gently along dorsal rails
      for (let i = 0; i < craneCarriages.length; i++) {
        const cr = craneCarriages[i];
        const dx = Math.sin(time * 0.24 + cr.phase) * 0.95;
        cr.group.position.x = cr.baseX + dx;
      }

      // Fusion drive throats, dynamic plumes, and expanding shock rings
      plumeMat.uniforms.uTime.value = time;
      plumeMat.uniforms.uThrottle.value = throttle;
      throatMat.emissiveIntensity = 1.35 + throttle * 2.2;
      throatMat.emissive
        .setHex(0x3ec8ff)
        .lerp(new THREE.Color(0xffc966), Math.min(1.0, throttle * 0.45));

      const plumeLenScale = 0.26 + throttle * 1.55;
      const plumeRadScale = 0.58 + throttle * 0.62;
      for (const p of plumeMeshes) {
        p.scale.set(plumeLenScale, plumeRadScale, plumeRadScale);
      }

      for (const sr of shockRings) {
        if (throttle > 0.22) {
          sr.mesh.visible = true;
          const cyc = (time * 1.9 + sr.phase) % 1.0;
          sr.mesh.position.x = -7.8 - cyc * (4.4 + throttle * 4.8);
          const s = 0.75 + cyc * (1.45 + throttle * 1.15);
          sr.mesh.scale.set(1, s, s);
          sr.mat.uniforms.uOpacity.value =
            (1.0 - cyc) * Math.min(1.0, (throttle - 0.22) * 1.35) * 0.72;
        } else {
          sr.mesh.visible = false;
          sr.mat.uniforms.uOpacity.value = 0;
        }
      }

      // Orbit 20 autonomous welding & tug drones smoothly around the Ark hull
      for (let i = 0; i < droneCount; i++) {
        const o = droneOrbits[i];
        const a = time * o.speed + o.phase;
        const x = o.cx + Math.cos(a) * o.rx;
        const y = o.cy + Math.sin(a * 1.3) * o.ry * 0.42;
        const z = Math.sin(a) * o.rz;
        const nx = o.cx + Math.cos(a + 0.08) * o.rx;
        const ny = o.cy + Math.sin((a + 0.08) * 1.3) * o.ry * 0.42;
        const nz = Math.sin(a + 0.08) * o.rz;

        dummy.position.set(x, y, z);
        dummy.lookAt(nx, ny, nz);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        droneMesh.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, y + 0.14, z);
        dummy.scale.setScalar(0.85 + 0.35 * Math.sin(time * 5.5 + i));
        dummy.updateMatrix();
        droneLampMesh.setMatrixAt(i, dummy.matrix);
      }
      droneMesh.instanceMatrix.needsUpdate = true;
      droneLampMesh.instanceMatrix.needsUpdate = true;

      // Intermittent bursting molten-gold micro-welding spark showers
      let idx = 0;
      for (let w = 0; w < weldAnchors.length; w++) {
        const anchor = weldAnchors[w];
        // Intermittent rhythmic welding duty cycle (always at least 3-4 sites actively sparking!)
        const burstCycle = (time * 0.72 + w * 0.37) % 1.0;
        const active = burstCycle < 0.72 ? 1.0 : 0.0;
        const flicker =
          active * (0.55 + 0.45 * Math.sin(time * 36.0 + w * 9.3));

        const fl = weldFlashes[w];
        fl.visible = active > 0.01 && undockOffset < 0.35;
        fl.scale.setScalar(0.55 + flicker * 1.15);
        (fl.material as THREE.MeshBasicMaterial).opacity = flicker * 0.95;

        for (let s = 0; s < sparksPerWeld; s++) {
          if (active < 0.01 || undockOffset > 0.35) {
            dummy.position.set(0, -999, 0);
            dummy.scale.set(0.001, 0.001, 0.001);
            dummy.updateMatrix();
            weldSparks.setMatrixAt(idx++, dummy.matrix);
            continue;
          }
          const life = (time * 1.65 + s * 0.097 + w * 0.23) % 1.0;
          const phi = s * 2.39996 + w * 1.7;
          const theta = ((s * 0.618 + w * 0.31) % 1.0) * Math.PI - Math.PI * 0.5;
          dirVec.set(
            Math.cos(theta) * Math.cos(phi),
            Math.sin(theta),
            Math.cos(theta) * Math.sin(phi)
          );
          const dist = 0.08 + life * 1.45;
          dummy.position.copy(anchor).addScaledVector(dirVec, dist);
          dummy.quaternion.setFromUnitVectors(upVec, dirVec);
          const fade = Math.max(0.02, 1.0 - life);
          dummy.scale.set(fade * 0.9, fade * 1.45, fade * 0.9);
          dummy.updateMatrix();
          weldSparks.setMatrixAt(idx++, dummy.matrix);
        }
      }
      weldSparks.instanceMatrix.needsUpdate = true;
    },
  };
}
