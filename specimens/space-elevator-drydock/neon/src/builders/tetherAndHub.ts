import * as THREE from 'three';
import { MaterialLibrary } from '../textures';
import {
  createAuroraMaterial,
  createCloudPuffMaterial,
  createCloudVeilMaterial,
  createEnergyBeamMaterial,
} from '../shaders';

export interface TetherAndHubResult {
  tetherClimbersGroup: THREE.Group;
  cloudRingGroup: THREE.Group;
  midHubGroup: THREE.Group;
  auroraGroup: THREE.Group;
  cloudVeilMat: THREE.ShaderMaterial;
  cloudPuffMat: THREE.ShaderMaterial;
  auroraMat: THREE.ShaderMaterial;
  tetherBeamMat: THREE.ShaderMaterial;
  update: (
    time: number,
    auroraWeight: number,
    dysonWeight: number,
    surgeProgress: number
  ) => void;
}

interface ClimberState {
  group: THREE.Group;
  direction: 1 | -1;
  phase: number;
  xOffset: number;
  sparks: THREE.InstancedMesh;
  sparkSeed: number;
}

const TETHER_Y_MIN = 5.75;
const TETHER_Y_MAX = 31.45;
const TETHER_SPAN = TETHER_Y_MAX - TETHER_Y_MIN;
const CLIMBER_Y_MIN = 6.9;
const CLIMBER_Y_MAX = 29.8;
const HUB_Y = 17.6;

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildTetherAndHub(mats: MaterialLibrary): TetherAndHubResult {
  const tetherClimbersGroup = new THREE.Group();
  tetherClimbersGroup.name = 'CNTTetherAndClimbers';

  const cloudRingGroup = new THREE.Group();
  cloudRingGroup.name = 'StratosphericCloudDeck';

  const midHubGroup = new THREE.Group();
  midHubGroup.name = 'MidOrbitCloudTransferRing';

  const auroraGroup = new THREE.Group();
  auroraGroup.name = 'IonosphericAuroraRibbons';

  // ---------------------------------------------------------------------------
  // 1. Dual-Track Carbon-Nanotube Tension Truss Spine (y = 5.75 -> 31.45)
  // ---------------------------------------------------------------------------
  const tetherMidY = (TETHER_Y_MIN + TETHER_Y_MAX) * 0.5;

  // 4 Primary carbon-nanotube vertical corner chords
  const chordGeo = new THREE.CylinderGeometry(0.068, 0.068, TETHER_SPAN, 8);
  for (const cx of [-0.38, 0.38]) {
    for (const cz of [-0.38, 0.38]) {
      const chord = new THREE.Mesh(chordGeo, mats.graphiteFrame);
      chord.position.set(cx, tetherMidY, cz);
      tetherClimbersGroup.add(chord);
    }
  }

  // 2 Opposing parallel magnetic climber guide rails at x = -0.68 and x = +0.68
  const railGeo = new THREE.BoxGeometry(0.11, TETHER_SPAN, 0.24);
  for (const rx of [-0.68, 0.68]) {
    const rail = new THREE.Mesh(railGeo, mats.titaniumArmor);
    rail.position.set(rx, tetherMidY, 0);
    tetherClimbersGroup.add(rail);
  }

  // Diagonal open-frame aerospace cross-bracing struts via InstancedMesh
  const bayCount = 30;
  const bayH = TETHER_SPAN / bayCount;
  const diagLen = Math.hypot(0.76, bayH);
  const diagAngle = Math.atan2(0.76, bayH);
  const strutGeo = new THREE.BoxGeometry(0.042, diagLen, 0.042);
  const strutMesh = new THREE.InstancedMesh(strutGeo, mats.graphiteFrame, bayCount * 4);
  const dummy = new THREE.Object3D();
  let sIdx = 0;

  for (let b = 0; b < bayCount; b++) {
    const yCenter = TETHER_Y_MIN + (b + 0.5) * bayH;
    const flip = b % 2 === 0 ? 1 : -1;

    // Front & back X-diagonals
    for (const zSide of [-0.38, 0.38]) {
      dummy.position.set(0, yCenter, zSide);
      dummy.rotation.set(0, 0, flip * diagAngle);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      strutMesh.setMatrixAt(sIdx++, dummy.matrix);
    }
    // Left & right Z-diagonals
    for (const xSide of [-0.38, 0.38]) {
      dummy.position.set(xSide, yCenter, 0);
      dummy.rotation.set(flip * diagAngle, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      strutMesh.setMatrixAt(sIdx++, dummy.matrix);
    }
  }
  strutMesh.instanceMatrix.needsUpdate = true;
  tetherClimbersGroup.add(strutMesh);

  // Horizontal rail tie-brackets every 2 bays
  const tieGeo = new THREE.BoxGeometry(1.42, 0.075, 0.84);
  const tieMesh = new THREE.InstancedMesh(tieGeo, mats.titaniumArmor, Math.ceil(bayCount / 2));
  let tIdx = 0;
  for (let b = 0; b < bayCount; b += 2) {
    const y = TETHER_Y_MIN + (b + 0.5) * bayH;
    dummy.position.set(0, y, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    tieMesh.setMatrixAt(tIdx++, dummy.matrix);
  }
  tieMesh.instanceMatrix.needsUpdate = true;
  tetherClimbersGroup.add(tieMesh);

  // Central Superconducting Power Conduit Beam (carries Dyson overdrive & Ignition surge!)
  const tetherBeamMat = createEnergyBeamMaterial();
  tetherBeamMat.uniforms.uColorCore.value.setHex(0x88ebff);
  tetherBeamMat.uniforms.uColorEdge.value.setHex(0x2898e8);
  tetherBeamMat.uniforms.uIntensity.value = 0.65;
  tetherBeamMat.uniforms.uPulseFreq.value = 24.0;
  tetherBeamMat.uniforms.uPulseSpeed.value = 4.2;

  const powerCoreGeo = new THREE.CylinderGeometry(0.18, 0.18, TETHER_SPAN, 12, 1, true);
  const powerCoreMesh = new THREE.Mesh(powerCoreGeo, tetherBeamMat);
  powerCoreMesh.position.y = tetherMidY;
  tetherClimbersGroup.add(powerCoreMesh);

  // Traveling Ignition Surge Ring along tether (visible during Space ignition sequence!)
  const surgeRingMat = new THREE.MeshBasicMaterial({
    color: 0xffd578,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const surgeRingMesh = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.18, 12, 32),
    surgeRingMat
  );
  surgeRingMesh.rotation.x = Math.PI / 2;
  surgeRingMesh.position.y = TETHER_Y_MIN;
  tetherClimbersGroup.add(surgeRingMesh);

  // 12 Sculpted Electromagnetic Guide-Coil Rings encircling the spine (cleanly skipping Mid-Orbit Hub y=16.5..18.7)
  const guideRingYs = [7.1, 9.0, 10.9, 12.8, 14.7, 19.6, 21.5, 23.4, 25.3, 27.2, 29.1, 30.5];
  const outerHousingGeo = new THREE.TorusGeometry(1.18, 0.095, 8, 8);
  const innerCoilGeo = new THREE.TorusGeometry(1.06, 0.042, 8, 24);
  for (const gy of guideRingYs) {
    const ringGroup = new THREE.Group();
    ringGroup.position.y = gy;

    const housing = new THREE.Mesh(outerHousingGeo, mats.graphiteFrame);
    housing.rotation.x = Math.PI / 2;
    housing.rotation.z = Math.PI / 8;
    ringGroup.add(housing);

    const coil = new THREE.Mesh(innerCoilGeo, mats.glowCyan);
    coil.rotation.x = Math.PI / 2;
    ringGroup.add(coil);

    // 4 tiny fin brackets bridging housing to central truss
    for (let f = 0; f < 4; f++) {
      const fa = (f * Math.PI) / 2 + Math.PI / 4;
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.14, 0.1),
        mats.titaniumArmor
      );
      fin.position.set(Math.cos(fa) * 0.85, 0, Math.sin(fa) * 0.85);
      fin.rotation.y = -fa;
      ringGroup.add(fin);
    }
    tetherClimbersGroup.add(ringGroup);
  }

  // Electric-cyan rail induction arc filaments (glow brightly in Aurora geomagnetic storm!)
  const auroraArcMat = createEnergyBeamMaterial();
  auroraArcMat.uniforms.uColorCore.value.setHex(0xb8f6ff);
  auroraArcMat.uniforms.uColorEdge.value.setHex(0x28d6ff);
  auroraArcMat.uniforms.uIntensity.value = 0.0;
  auroraArcMat.uniforms.uPulseFreq.value = 38.0;
  auroraArcMat.uniforms.uPulseSpeed.value = 11.0;

  const arcGeo = new THREE.CylinderGeometry(0.08, 0.08, TETHER_SPAN * 0.94, 8, 1, true);
  for (const ax of [-0.72, 0.72]) {
    const arcMesh = new THREE.Mesh(arcGeo, auroraArcMat);
    arcMesh.position.set(ax, tetherMidY, 0);
    tetherClimbersGroup.add(arcMesh);
  }

  // ---------------------------------------------------------------------------
  // 2. 4 Articulated High-Speed Magnetic Climber Capsules (2 up +X, 2 down -X)
  // ---------------------------------------------------------------------------
  const climbers: ClimberState[] = [];
  const sparkGeo = new THREE.BoxGeometry(0.045, 0.34, 0.045);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0x6ce4ff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const buildClimber = (direction: 1 | -1, phase: number, seed: number): ClimberState => {
    const g = new THREE.Group();
    const xOffset = direction === 1 ? 0.96 : -0.96;

    // Main pressurized capsule hull
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.36, 1.38, 8),
      mats.arkCeramicHull
    );
    body.castShadow = true;
    g.add(body);

    // Aerodynamic nose & tail cones
    const topCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.42, 8),
      mats.titaniumArmor
    );
    topCone.position.y = 0.9;
    g.add(topCone);

    const botCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.36, 0.38, 8),
      mats.graphiteFrame
    );
    botCone.rotation.x = Math.PI;
    botCone.position.y = -0.88;
    g.add(botCone);

    // Rail-clasping magnetic bogie chassis facing inward toward the guide rail
    const bogie = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 1.24, 0.36),
      mats.graphiteFrame
    );
    bogie.position.x = direction === 1 ? -0.26 : 0.26;
    g.add(bogie);

    // Upper & lower glowing cyan induction collars
    for (const cy of [-0.56, 0.56]) {
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.37, 0.042, 8, 16),
        mats.glowCyan
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.y = cy;
      g.add(collar);
    }

    // Warm illuminated panoramic passenger observation deck band
    const obsDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.355, 0.355, 0.24, 8),
      mats.glowAmber
    );
    obsDeck.position.y = 0.16;
    g.add(obsDeck);

    // Trailing plasma induction sparks (14 instanced streaks per climber)
    const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, 14);
    g.add(sparks);

    tetherClimbersGroup.add(g);
    return { group: g, direction, phase, xOffset, sparks, sparkSeed: seed };
  };

  climbers.push(buildClimber(1, 0.12, 11));
  climbers.push(buildClimber(1, 0.62, 23));
  climbers.push(buildClimber(-1, 0.35, 37));
  climbers.push(buildClimber(-1, 0.85, 53));

  // ---------------------------------------------------------------------------
  // 3. Stratospheric Volumetric Cloud Bank Ring (y = 14.0 .. 15.8)
  // ---------------------------------------------------------------------------
  const cloudVeilMat = createCloudVeilMaterial();
  const veilGeoLower = new THREE.RingGeometry(4.8, 22.2, 96, 18);
  veilGeoLower.rotateX(-Math.PI / 2);
  const veilLower = new THREE.Mesh(veilGeoLower, cloudVeilMat);
  veilLower.position.y = 14.3;
  veilLower.renderOrder = 3;
  cloudRingGroup.add(veilLower);

  const veilUpper = new THREE.Mesh(veilGeoLower, cloudVeilMat);
  veilUpper.position.y = 15.05;
  veilUpper.rotation.y = 1.15;
  veilUpper.scale.set(0.94, 1.0, 0.94);
  veilUpper.renderOrder = 4;
  cloudRingGroup.add(veilUpper);

  // 116 Instanced Soft Backlit Volumetric Cloud Puffs in swirling spiral bands
  const puffCount = 116;
  const cloudPuffMat = createCloudPuffMaterial();
  const puffGeo = new THREE.PlaneGeometry(1, 1);
  const puffMesh = new THREE.InstancedMesh(puffGeo, cloudPuffMat, puffCount);
  puffMesh.renderOrder = 5;

  const rand = seededRand(99412);
  const puffBase: { r: number; angle: number; y: number; sx: number; sy: number; speed: number }[] =
    [];

  for (let i = 0; i < puffCount; i++) {
    const arm = i % 3;
    const t = i / puffCount;
    const r = 6.0 + t * 14.2 + (rand() - 0.5) * 2.4;
    const angle = arm * ((Math.PI * 2) / 3) + t * 5.6 + (rand() - 0.5) * 0.72;
    const y = 13.85 + Math.sin(t * Math.PI) * 1.45 + (rand() - 0.5) * 0.9;
    const sx = 3.5 + rand() * 3.8;
    const sy = 1.7 + rand() * 1.5;
    const speed = 0.025 + rand() * 0.022;
    puffBase.push({ r, angle, y, sx, sy, speed });
  }
  cloudRingGroup.add(puffMesh);

  // ---------------------------------------------------------------------------
  // 4. Mid-Orbit Atmospheric Transfer Ring (y = 17.6, strictly above cloud deck)
  // ---------------------------------------------------------------------------
  midHubGroup.position.y = HUB_Y;

  // Central hexagonal magnetic pass-through docking sleeve (r_inner = 2.18 -> clears tether & climbers!)
  const sleeveOuter = new THREE.Mesh(
    new THREE.TorusGeometry(2.48, 0.34, 8, 6),
    mats.titaniumArmor
  );
  sleeveOuter.rotation.x = Math.PI / 2;
  sleeveOuter.scale.set(1, 1, 2.2);
  sleeveOuter.castShadow = true;
  sleeveOuter.receiveShadow = true;
  midHubGroup.add(sleeveOuter);

  // Glowing cyan magnetic aperture lips (top & bottom of sleeve)
  for (const ly of [-0.62, 0.62]) {
    const lip = new THREE.Mesh(
      new THREE.TorusGeometry(2.24, 0.055, 8, 24),
      mats.glowCyan
    );
    lip.rotation.x = Math.PI / 2;
    lip.position.y = ly;
    midHubGroup.add(lip);
  }

  // Outer rotating transfer habitat ring group
  const rotatingRingGroup = new THREE.Group();
  midHubGroup.add(rotatingRingGroup);

  // Main chamfered titanium-ceramic toroidal habitat ring (R = 6.2)
  const mainTorus = new THREE.Mesh(
    new THREE.TorusGeometry(6.2, 0.44, 10, 48),
    mats.arkCeramicHull
  );
  mainTorus.rotation.x = Math.PI / 2;
  mainTorus.scale.set(1, 1, 0.82);
  mainTorus.castShadow = true;
  mainTorus.receiveShadow = true;
  rotatingRingGroup.add(mainTorus);

  // Dark graphite outer equatorial keel ring
  const outerArmorBand = new THREE.Mesh(
    new THREE.TorusGeometry(6.58, 0.14, 8, 48),
    mats.graphiteFrame
  );
  outerArmorBand.rotation.x = Math.PI / 2;
  rotatingRingGroup.add(outerArmorBand);

  // Warm illuminated inner docking promenade band
  const innerLightBand = new THREE.Mesh(
    new THREE.TorusGeometry(5.76, 0.055, 8, 48),
    mats.glowAmber
  );
  innerLightBand.rotation.x = Math.PI / 2;
  rotatingRingGroup.add(innerLightBand);

  const hubBeacons: THREE.Mesh[] = [];

  // 6 Sculpted Radial Docking Spokes + 6 Outer Solar Collector Vanes + Ventral Pods
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const spokeGroup = new THREE.Group();
    spokeGroup.rotation.y = a;

    // Dual-truss radial spoke connecting central sleeve (r=2.6) to main torus (r=5.9)
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.28, 0.44),
      mats.titaniumArmor
    );
    spoke.position.set(4.25, 0, 0);
    spoke.castShadow = true;
    spokeGroup.add(spoke);

    const spokeGlow = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, 0.05, 0.14),
      mats.glowCyan
    );
    spokeGlow.position.set(4.25, 0.16, 0);
    spokeGroup.add(spokeGlow);

    // Docking hub node on the ring
    const node = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.72, 1.05),
      mats.graphiteFrame
    );
    node.position.set(6.2, 0, 0);
    spokeGroup.add(node);

    // Ventral shuttle docking bay pod
    const pod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.24, 0.85, 8),
      mats.titaniumArmor
    );
    pod.position.set(6.2, -0.62, 0);
    spokeGroup.add(pod);

    // Outer Solar Collector Vane radiating from r = 6.7 -> 9.8
    const vaneSpine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.075, 3.1, 6),
      mats.copperAccent
    );
    vaneSpine.rotation.z = Math.PI / 2;
    vaneSpine.position.set(8.2, 0, 0);
    spokeGroup.add(vaneSpine);

    const solarWing = new THREE.Mesh(
      new THREE.BoxGeometry(2.75, 0.045, 1.18),
      mats.solarPanel
    );
    solarWing.position.set(8.25, 0, 0);
    solarWing.rotation.x = 0.28; // tilted subtly toward sun
    spokeGroup.add(solarWing);

    // Blinking red/white aerospace beacons on upper & outer tips
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 8),
      i % 2 === 0 ? mats.glowVermilion : mats.glowGold
    );
    beacon.position.set(9.75, 0.14, 0);
    spokeGroup.add(beacon);
    hubBeacons.push(beacon);

    const upperBeacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 8, 8),
      mats.glowCyan
    );
    upperBeacon.position.set(6.2, 0.46, 0);
    spokeGroup.add(upperBeacon);
    hubBeacons.push(upperBeacon);

    rotatingRingGroup.add(spokeGroup);
  }

  // ---------------------------------------------------------------------------
  // 5. Sculpted Organic Helical Ionospheric Geomagnetic Aurora Ribbons (y = 18..33)
  // ---------------------------------------------------------------------------
  const auroraMat = createAuroraMaterial();
  const ribbonSpecs = [
    { r: 8.6, h: 10.5, y: 23.8, arc: Math.PI * 1.55, rotY: 0.35, waveA: 2.2, waveB: 1.1, rise: 3.4 },
    { r: 12.8, h: 11.8, y: 25.0, arc: Math.PI * 1.65, rotY: 2.25, waveA: 3.0, waveB: 1.5, rise: -2.8 },
    { r: 17.2, h: 11.2, y: 24.4, arc: Math.PI * 1.45, rotY: 4.15, waveA: 3.6, waveB: 1.7, rise: 2.6 },
  ];

  const buildHelicalAuroraGeometry = (spec: (typeof ribbonSpecs)[number]) => {
    const segU = 96;
    const segV = 12;
    const positions = new Float32Array((segU + 1) * (segV + 1) * 3);
    const uvs = new Float32Array((segU + 1) * (segV + 1) * 2);
    const indices: number[] = [];

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const theta = u * spec.arc;
        // Graceful organic geomagnetic S-curve radius & sweeping helical altitude
        const rMod =
          spec.r +
          Math.sin(theta * 2.1 + v * 0.9) * spec.waveA +
          Math.cos(theta * 3.7) * spec.waveB;
        const yBase =
          spec.y +
          (u - 0.5) * spec.rise +
          Math.sin(theta * 1.8) * 1.45;
        const hLocal = spec.h * (0.75 + 0.35 * Math.sin(u * Math.PI));
        const y = yBase + (v - 0.5) * hLocal;

        // Slight outward flare toward top of magnetic field lines
        const rFinal = rMod + v * 1.65;
        const idx = iv * (segU + 1) + iu;
        positions[idx * 3] = Math.cos(theta) * rFinal;
        positions[idx * 3 + 1] = y;
        positions[idx * 3 + 2] = Math.sin(theta) * rFinal;
        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = v;
      }
    }
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * (segU + 1) + iu;
        const b = a + 1;
        const c = a + (segU + 1);
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  };

  const auroraRibbons: THREE.Mesh[] = [];
  for (const spec of ribbonSpecs) {
    const rGeo = buildHelicalAuroraGeometry(spec);
    const mesh = new THREE.Mesh(rGeo, auroraMat);
    mesh.rotation.y = spec.rotY;
    mesh.renderOrder = 6;
    auroraGroup.add(mesh);
    auroraRibbons.push(mesh);
  }

  const updateClouds = (time: number) => {
    for (let i = 0; i < puffCount; i++) {
      const p = puffBase[i];
      const ang = p.angle + time * p.speed;
      dummy.position.set(
        Math.cos(ang) * p.r,
        p.y + Math.sin(time * 0.4 + i) * 0.16,
        Math.sin(ang) * p.r
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(p.sx, p.sy, 1);
      dummy.updateMatrix();
      puffMesh.setMatrixAt(i, dummy.matrix);
    }
    puffMesh.instanceMatrix.needsUpdate = true;
  };
  updateClouds(0);

  return {
    tetherClimbersGroup,
    cloudRingGroup,
    midHubGroup,
    auroraGroup,
    cloudVeilMat,
    cloudPuffMat,
    auroraMat,
    tetherBeamMat,
    update(time: number, auroraWeight: number, dysonWeight: number, surgeProgress: number) {
      cloudVeilMat.uniforms.uTime.value = time;
      cloudPuffMat.uniforms.uTime.value = time;
      cloudVeilMat.uniforms.uAuroraAmount.value = auroraWeight;
      cloudPuffMat.uniforms.uAuroraAmount.value = auroraWeight;
      updateClouds(time);

      // Rotate Mid-Orbit Transfer Ring serenely
      rotatingRingGroup.rotation.y = time * 0.085;
      for (let i = 0; i < hubBeacons.length; i++) {
        const blink = 0.55 + 0.45 * Math.sin(time * 4.2 + i * 1.3);
        hubBeacons[i].scale.setScalar(0.75 + 0.45 * blink);
      }

      // Animate 4 Articulated Magnetic Climber Capsules along opposing tracks (zero collision!)
      const climberSpan = CLIMBER_Y_MAX - CLIMBER_Y_MIN;
      const climberSpeed = 0.048; // cycles per second
      for (const c of climbers) {
        const raw = (c.phase + time * climberSpeed) % 1.0;
        const frac = c.direction === 1 ? raw : 1.0 - raw;
        const y = CLIMBER_Y_MIN + frac * climberSpan;
        c.group.position.set(c.xOffset, y, 0);

        // Trailing plasma induction sparks streaming behind travel direction
        const trailSign = -c.direction;
        for (let k = 0; k < 14; k++) {
          const sp = ((time * 2.8 + k * 0.071 + c.sparkSeed * 0.13) % 1.0);
          const sy = trailSign * (0.75 + sp * 2.35);
          const spread = sp * 0.28;
          const sx = Math.sin(k * 7.3 + time * 9.0) * spread - c.direction * 0.14;
          const sz = Math.cos(k * 5.1 + time * 8.0) * spread;
          const scaleY = (1.0 - sp) * 1.35 + 0.15;
          dummy.position.set(sx, sy, sz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1.0 - sp * 0.5, scaleY, 1.0 - sp * 0.5);
          dummy.updateMatrix();
          c.sparks.setMatrixAt(k, dummy.matrix);
        }
        c.sparks.instanceMatrix.needsUpdate = true;
      }

      // Central power conduit & Ignition Surge pulse
      tetherBeamMat.uniforms.uTime.value = time;
      const surgeActive = surgeProgress > 0.001 && surgeProgress < 0.999;
      const surgeBoost = surgeActive ? Math.sin(surgeProgress * Math.PI) * 1.45 : 0.0;

      // Blend tether conduit hue between cyan (normal/aurora) and molten gold (dyson/surge)
      const goldBlend = Math.min(1.0, dysonWeight * 0.92 + surgeBoost * 0.7);
      tetherBeamMat.uniforms.uColorCore.value
        .setHex(0x88ebff)
        .lerp(new THREE.Color(0xfff1b8), goldBlend);
      tetherBeamMat.uniforms.uColorEdge.value
        .setHex(0x2898e8)
        .lerp(new THREE.Color(0xf59d28), goldBlend);
      tetherBeamMat.uniforms.uIntensity.value =
        0.55 + dysonWeight * 0.85 + auroraWeight * 0.45 + surgeBoost;

      if (surgeActive) {
        surgeRingMesh.visible = true;
        surgeRingMesh.position.y = TETHER_Y_MIN + surgeProgress * TETHER_SPAN;
        const ringFade = Math.sin(surgeProgress * Math.PI);
        surgeRingMat.opacity = ringFade * 0.92;
        surgeRingMesh.scale.setScalar(1.0 + ringFade * 0.65);
      } else {
        surgeRingMesh.visible = false;
        surgeRingMat.opacity = 0;
      }

      // Aurora geomagnetic ribbons & rail induction arcs
      auroraMat.uniforms.uTime.value = time;
      auroraMat.uniforms.uOpacity.value = auroraWeight * 0.92;
      auroraGroup.visible = auroraWeight > 0.01;
      for (let i = 0; i < auroraRibbons.length; i++) {
        auroraRibbons[i].rotation.y = ribbonSpecs[i].rotY + time * (i % 2 === 0 ? 0.045 : -0.035);
      }

      auroraArcMat.uniforms.uTime.value = time;
      auroraArcMat.uniforms.uIntensity.value = auroraWeight * 1.05 + surgeBoost * 0.4;
    },
  };
}
