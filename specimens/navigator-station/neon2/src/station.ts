import * as THREE from 'three';
import type { StationTextureSuite } from './textures';
import type { WeatherMode } from './types';

export interface StationAssembly {
  root: THREE.Group;
  groups: {
    commandCore: THREE.Group;
    outerRing: THREE.Group;
    innerRing: THREE.Group;
    centralSpine: THREE.Group;
    dockingHub: THREE.Group;
    solarWings: THREE.Group;
    radiatorBank: THREE.Group;
    fusionCluster: THREE.Group;
  };
  anchors: Record<string, THREE.Object3D>;
  mossWorldTarget: THREE.Object3D;
  aftThrusterOrigin: THREE.Object3D;
  update: (
    time: number,
    explodeProgress: number,
    weather: WeatherMode,
    ignitePhase: number,
    igniteIntensity: number
  ) => void;
}

interface ExplodeBinding {
  group: THREE.Object3D;
  basePos: THREE.Vector3;
  offset: THREE.Vector3;
}

interface SolarWingSplit {
  group: THREE.Object3D;
  basePos: THREE.Vector3;
  radialOffset: THREE.Vector3;
}

interface RadiatorSplit {
  group: THREE.Object3D;
  basePos: THREE.Vector3;
  radialOffset: THREE.Vector3;
}

function createStrutMatrices(
  pairs: Array<[THREE.Vector3, THREE.Vector3]>,
  radius: number
): THREE.Matrix4[] {
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const mats: THREE.Matrix4[] = [];

  for (const [a, b] of pairs) {
    dir.subVectors(b, a);
    const len = dir.length();
    if (len < 1e-4) continue;
    mid.addVectors(a, b).multiplyScalar(0.5);
    quat.setFromUnitVectors(up, dir.normalize());
    scale.set(radius, len, radius);
    const m = new THREE.Matrix4().compose(mid, quat, scale);
    mats.push(m);
  }
  return mats;
}

function createPlasmaPlumeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uCoreColor: { value: new THREE.Color('#cceeff') },
      uOuterColor: { value: new THREE.Color('#3caeff') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uCoreColor;
      uniform vec3 uOuterColor;

      void main() {
        // vUv.y: 1.0 at nozzle exit -> 0.0 at far exhaust tip
        float axial = clamp(vUv.y, 0.0, 1.0);
        float falloff = pow(max(axial, 1e-5), 1.65);

        // Soft volumetric edge fade via view-normal alignment
        float facing = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float edge = pow(max(facing, 1e-5), 1.25);

        // Animated Mach shock diamonds pulsing downstream
        float wave = 0.78 + 0.22 * sin(axial * 28.0 + uTime * 22.0);
        float coreHot = pow(max(axial, 1e-5), 3.6);

        vec3 col = mix(uOuterColor, uCoreColor, clamp(coreHot * 1.4, 0.0, 1.0));
        float alpha = falloff * edge * wave * clamp(uIntensity * 0.52, 0.0, 1.25);

        gl_FragColor = vec4(col * (0.95 + uIntensity * 0.72), clamp(alpha, 0.0, 0.95));
      }
    `,
  });
}

export function createNavigatorStation(
  textures: StationTextureSuite
): StationAssembly {
  const root = new THREE.Group();
  root.name = 'NavigatorStationRoot';

  // === Shared PBR Materials ===
  const hullMat = new THREE.MeshStandardMaterial({
    map: textures.hull.map,
    normalMap: textures.hull.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: textures.hull.roughnessMap,
    roughness: 0.72,
    metalness: 0.22,
  });

  const hullLightMat = new THREE.MeshStandardMaterial({
    map: textures.hull.map,
    normalMap: textures.hull.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: textures.hull.roughnessMap,
    color: new THREE.Color('#eef2f7'),
    roughness: 0.64,
    metalness: 0.18,
  });

  const armorMat = new THREE.MeshStandardMaterial({
    map: textures.armor.map,
    normalMap: textures.armor.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: textures.armor.roughnessMap,
    roughness: 0.56,
    metalness: 0.78,
  });

  const darkTitaniumMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3a4351'),
    roughness: 0.42,
    metalness: 0.84,
  });

  const brightTitaniumMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#95a3b5'),
    roughness: 0.34,
    metalness: 0.86,
  });

  const vermilionTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d94e26'),
    roughness: 0.48,
    metalness: 0.25,
  });

  const goldFoilMat = new THREE.MeshStandardMaterial({
    map: textures.goldFoil.map,
    normalMap: textures.goldFoil.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: textures.goldFoil.roughnessMap,
    roughness: 0.36,
    metalness: 0.94,
  });

  const solarPanelMat = new THREE.MeshStandardMaterial({
    map: textures.solar.map,
    normalMap: textures.solar.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: textures.solar.roughnessMap,
    roughness: 0.28,
    metalness: 0.42,
  });

  const habWindowMat = new THREE.MeshStandardMaterial({
    map: textures.habWindows.map,
    normalMap: textures.habWindows.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: textures.habWindows.roughnessMap,
    emissiveMap: textures.habWindows.emissiveMap,
    emissive: new THREE.Color('#ffbe6b'),
    emissiveIntensity: 1.85,
    roughness: 0.38,
    metalness: 0.28,
    side: THREE.DoubleSide,
  });

  const cryoVaultMat = new THREE.MeshStandardMaterial({
    map: textures.cryoVault.map,
    normalMap: textures.cryoVault.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: textures.cryoVault.roughnessMap,
    emissiveMap: textures.cryoVault.emissiveMap,
    emissive: new THREE.Color('#5ad8ff'),
    emissiveIntensity: 1.42,
    roughness: 0.52,
    metalness: 0.34,
  });

  const radiatorMat = new THREE.MeshStandardMaterial({
    map: textures.radiator.map,
    normalMap: textures.radiator.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: textures.radiator.roughnessMap,
    emissiveMap: textures.radiator.emissiveMap,
    emissive: new THREE.Color('#ff5d24'),
    emissiveIntensity: 1.45,
    roughness: 0.55,
    metalness: 0.45,
  });

  const mossPlateMat = new THREE.MeshStandardMaterial({
    map: textures.mossPlate.map,
    normalMap: textures.mossPlate.normalMap,
    roughnessMap: textures.mossPlate.roughnessMap,
    emissiveMap: textures.mossPlate.emissiveMap,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 1.4,
    roughness: 0.38,
    metalness: 0.82,
  });

  // Dynamic Emissive Materials for Live Signals & Alerts
  const mossOuterRingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2a0806'),
    emissive: new THREE.Color('#e8260c'),
    emissiveIntensity: 1.75,
    roughness: 0.2,
    metalness: 0.2,
  });

  const mossCoreEyeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ff5030'),
    emissive: new THREE.Color('#ff2b0e'),
    emissiveIntensity: 2.55,
    roughness: 0.1,
    metalness: 0.1,
  });

  // Chrome Metal Safe optical dome: clearcoat glass with transmission = 0!
  const mossGlassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0c121b'),
    roughness: 0.05,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });

  const strobeRedMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4a100c'),
    emissive: new THREE.Color('#ff2e18'),
    emissiveIntensity: 2.1,
    roughness: 0.2,
  });

  const strobeWhiteMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cfd8e4'),
    emissive: new THREE.Color('#eef6ff'),
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  const cyanStripMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#305870'),
    emissive: new THREE.Color('#4cc9ff'),
    emissiveIntensity: 1.45,
    roughness: 0.25,
  });

  const amberStripMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#5a3d1e'),
    emissive: new THREE.Color('#ffbe66'),
    emissiveIntensity: 1.65,
    roughness: 0.25,
  });

  const thrusterThroatMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4080a8'),
    emissive: new THREE.Color('#5cd4ff'),
    emissiveIntensity: 1.85,
    roughness: 0.2,
    metalness: 0.2,
  });

  const bridgeSlitMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#342a1e'),
    emissive: new THREE.Color('#ffba66'),
    emissiveIntensity: 1.55,
    roughness: 0.15,
  });

  // === Top-Level Explodable Engineering Assemblies ===
  const centralSpine = new THREE.Group();
  centralSpine.name = 'CentralSpine';
  const outerRing = new THREE.Group();
  outerRing.name = 'OuterHabitationRing';
  const innerRing = new THREE.Group();
  innerRing.name = 'InnerCryoArkRing';
  const dockingHub = new THREE.Group();
  dockingHub.name = 'DockingCrossHub';
  const solarWings = new THREE.Group();
  solarWings.name = 'SolarArrayWings';
  const radiatorBank = new THREE.Group();
  radiatorBank.name = 'ThermalRadiatorBank';
  const fusionCluster = new THREE.Group();
  fusionCluster.name = 'FusionThrusterCluster';
  const commandCore = new THREE.Group();
  commandCore.name = 'CommandBridgeMOSS';

  root.add(
    centralSpine,
    outerRing,
    innerRing,
    dockingHub,
    solarWings,
    radiatorBank,
    fusionCluster,
    commandCore
  );

  // ============================================================================
  // 1. CENTRAL PRESSURIZED AXIAL SPINE, TITANIUM LATTICE TRUSSES & GOLD MLI TANKS
  // ============================================================================
  {
    // Main pressurized axial transfer core running X = -11.4 .. +13.0
    const corePipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.68, 24.4, 20),
      hullMat
    );
    corePipe.rotation.z = Math.PI / 2;
    corePipe.position.x = 0.8;
    corePipe.castShadow = true;
    corePipe.receiveShadow = true;
    centralSpine.add(corePipe);

    // Open space-frame titanium lattice trusses built cleanly via InstancedMesh
    const trussSpans: Array<[number, number, number]> = [
      [-11.2, -5.0, 1.05], // Aft spine truss
      [-2.1, 0.9, 1.12], // Mid spine truss (between rings)
      [3.3, 7.6, 1.02], // Forward solar spine truss
      [10.8, 13.0, 0.96], // Command neck truss
    ];
    const strutPairs: Array<[THREE.Vector3, THREE.Vector3]> = [];
    for (const [x0, x1, half] of trussSpans) {
      const segs = Math.max(2, Math.round((x1 - x0) / 1.15));
      const dx = (x1 - x0) / segs;
      const corners = [
        [half, half],
        [-half, half],
        [-half, -half],
        [half, -half],
      ];
      // 4 longitudinal girder chords
      for (const [cy, cz] of corners) {
        strutPairs.push([new THREE.Vector3(x0, cy, cz), new THREE.Vector3(x1, cy, cz)]);
      }
      // Cross-frames and alternating diagonal cross-bracing on all 4 truss faces
      for (let i = 0; i <= segs; i++) {
        const x = x0 + i * dx;
        for (let c = 0; c < 4; c++) {
          const [yA, zA] = corners[c];
          const [yB, zB] = corners[(c + 1) % 4];
          strutPairs.push([new THREE.Vector3(x, yA, zA), new THREE.Vector3(x, yB, zB)]);
          if (i < segs) {
            const xNext = x + dx;
            strutPairs.push([
              new THREE.Vector3(x, yA, zA),
              new THREE.Vector3(xNext, yB, zB),
            ]);
            strutPairs.push([
              new THREE.Vector3(xNext, yA, zA),
              new THREE.Vector3(x, yB, zB),
            ]);
          }
        }
      }
    }

    const strutMats = createStrutMatrices(strutPairs, 0.055);
    const strutGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
    const trussInst = new THREE.InstancedMesh(
      strutGeo,
      darkTitaniumMat,
      strutMats.length
    );
    strutMats.forEach((m, idx) => trussInst.setMatrixAt(idx, m));
    trussInst.instanceMatrix.needsUpdate = true;
    trussInst.castShadow = true;
    trussInst.receiveShadow = true;
    centralSpine.add(trussInst);

    // Segmented white-ceramic thermal insulation hull drums with stenciled UEGC / CN-01
    const hullDrums: Array<[number, number, number]> = [
      [-6.35, 1.72, 2.35],
      [-0.58, 1.62, 2.25],
      [5.45, 1.56, 2.45],
      [11.9, 1.58, 1.75],
    ];
    for (const [cx, rad, len] of hullDrums) {
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(rad, rad, len, 16),
        hullMat
      );
      drum.rotation.z = Math.PI / 2;
      drum.position.x = cx;
      drum.castShadow = true;
      drum.receiveShadow = true;
      centralSpine.add(drum);

      // End titanium clamping flanges
      for (const side of [-1, 1]) {
        const ring = new THREE.Mesh(
          new THREE.CylinderGeometry(rad + 0.14, rad + 0.14, 0.24, 16),
          armorMat
        );
        ring.rotation.z = Math.PI / 2;
        ring.position.x = cx + side * (len * 0.5 - 0.08);
        ring.castShadow = true;
        centralSpine.add(ring);
      }
    }

    // Stationary Magnetic-Levitation Ring Bearing Stators (strictly inside rotating collars)
    const outerStator = new THREE.Mesh(
      new THREE.CylinderGeometry(2.36, 2.36, 3.1, 28),
      armorMat
    );
    outerStator.rotation.z = Math.PI / 2;
    outerStator.position.x = -3.6;
    outerStator.castShadow = true;
    outerStator.receiveShadow = true;
    centralSpine.add(outerStator);

    // Subtle induction track grooves on outer stator
    for (const dx of [-1.25, 1.25]) {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(2.42, 2.42, 0.14, 28),
        brightTitaniumMat
      );
      band.rotation.z = Math.PI / 2;
      band.position.x = -3.6 + dx;
      centralSpine.add(band);
    }

    const innerStator = new THREE.Mesh(
      new THREE.CylinderGeometry(2.16, 2.16, 2.35, 24),
      armorMat
    );
    innerStator.rotation.z = Math.PI / 2;
    innerStator.position.x = 2.1;
    innerStator.castShadow = true;
    innerStator.receiveShadow = true;
    centralSpine.add(innerStator);

    // Armored Whipple Micrometeoroid Shield Baffles along the axial spine
    const whippleLocations: Array<[number, number, number, number]> = [
      [-6.35, 2.08, 0, 0],
      [-6.35, -2.08, 0, Math.PI],
      [-6.35, 0, 2.08, Math.PI / 2],
      [-6.35, 0, -2.08, -Math.PI / 2],
      [5.45, 1.92, 0, 0],
      [5.45, -1.92, 0, Math.PI],
      [11.9, 1.9, 0, 0],
      [11.9, -1.9, 0, Math.PI],
    ];
    for (const [wx, wy, wz, rotX] of whippleLocations) {
      const baffleGroup = new THREE.Group();
      baffleGroup.position.set(wx, wy, wz);
      baffleGroup.rotation.x = rotX;
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.1, 1.35),
        hullLightMat
      );
      plate.castShadow = true;
      plate.receiveShadow = true;
      baffleGroup.add(plate);
      // Standoff struts
      for (const sx of [-0.62, 0.62]) {
        for (const sz of [-0.45, 0.45]) {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.035, 0.035, 0.34, 6),
            brightTitaniumMat
          );
          post.position.set(sx, -0.18, sz);
          baffleGroup.add(post);
        }
      }
      centralSpine.add(baffleGroup);
    }

    // Gold-Foil MLI Cryogenic Fuel Spheres nestled in heavy structural cradles
    const sphereGeo = new THREE.SphereGeometry(0.88, 28, 22);
    const collarGeo = new THREE.TorusGeometry(0.91, 0.055, 8, 24);

    // 6 spheres around Mid-Spine (X = -0.58, r = 2.08) — radial clearance safe from both rings!
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const sy = Math.cos(a) * 2.12;
      const sz = Math.sin(a) * 2.12;
      const tankGroup = new THREE.Group();
      tankGroup.position.set(-0.58, sy, sz);

      const sphere = new THREE.Mesh(sphereGeo, goldFoilMat);
      sphere.castShadow = true;
      sphere.receiveShadow = true;
      tankGroup.add(sphere);

      const clamp = new THREE.Mesh(collarGeo, darkTitaniumMat);
      clamp.rotation.y = Math.PI / 2;
      tankGroup.add(clamp);

      const clamp2 = new THREE.Mesh(collarGeo, darkTitaniumMat);
      clamp2.rotation.x = a;
      tankGroup.add(clamp2);

      // Cradle mounting strut back to spine drum
      const strut = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.14, 1.15, 8),
        armorMat
      );
      strut.position.set(0, -Math.cos(a) * 0.72, -Math.sin(a) * 0.72);
      strut.rotation.x = a;
      tankGroup.add(strut);

      centralSpine.add(tankGroup);
    }

    // 4 additional Gold-Foil Cryo Spheres at Aft Fuel Spine (X = -9.4, along ±Y above/below solar mast)
    const aftTankPositions: Array<[number, number, number]> = [
      [-9.95, 2.05, 0],
      [-9.95, -2.05, 0],
      [-8.75, 2.05, 0],
      [-8.75, -2.05, 0],
    ];
    for (const [tx, ty, tz] of aftTankPositions) {
      const sphere = new THREE.Mesh(sphereGeo, goldFoilMat);
      sphere.scale.setScalar(0.92);
      sphere.position.set(tx, ty, tz);
      sphere.castShadow = true;
      sphere.receiveShadow = true;
      centralSpine.add(sphere);

      const clamp = new THREE.Mesh(collarGeo, darkTitaniumMat);
      clamp.scale.setScalar(0.92);
      clamp.position.set(tx, ty, tz);
      centralSpine.add(clamp);
    }
  }

  // ============================================================================
  // 2. OUTER HABITATION MEGARING (R = 11.5, 36 BAYS, 6 SPOKES + ANIMATED ELEVATORS)
  // ============================================================================
  const outerRingRotor = new THREE.Group();
  outerRing.position.set(-3.6, 0, 0);
  outerRing.add(outerRingRotor);

  const elevatorPods: Array<{
    mesh: THREE.Group;
    spokeAngle: number;
    phase: number;
    speed: number;
  }> = [];

  {
    const R = 11.45;
    const innerR = 10.55;
    const outerR = 12.22;
    const bayCount = 36;
    const widthX = 2.48;

    // Rotating hub collar wrapping cleanly outside the stationary stator (stator r=2.36 -> hub r=2.66)
    const rotHub = new THREE.Mesh(
      new THREE.CylinderGeometry(2.74, 2.74, 2.45, 24),
      hullMat
    );
    rotHub.rotation.z = Math.PI / 2;
    rotHub.castShadow = true;
    rotHub.receiveShadow = true;
    outerRingRotor.add(rotHub);

    for (const sx of [-1.18, 1.18]) {
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(2.76, 0.14, 10, 32),
        armorMat
      );
      collar.rotation.y = Math.PI / 2;
      collar.position.x = sx;
      outerRingRotor.add(collar);
    }

    // Continuous inner curved observation & civic corridor window deck
    const innerWindowDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(innerR, innerR, widthX * 0.76, 72, 1, true),
      habWindowMat
    );
    innerWindowDeck.rotation.z = Math.PI / 2;
    outerRingRotor.add(innerWindowDeck);

    // Chamfered forward (+X) and aft (-X) panoramic habitation window fascia rings (visible from ALL angles!)
    for (const side of [-1, 1]) {
      const bevelWin = new THREE.Mesh(
        new THREE.CylinderGeometry(
          innerR + 0.04,
          innerR + 0.92,
          0.62,
          72,
          1,
          true
        ),
        habWindowMat
      );
      bevelWin.rotation.z = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      bevelWin.position.x = side * (widthX * 0.39);
      outerRingRotor.add(bevelWin);

      // Architectural titanium brow rail framing the observation deck
      const brow = new THREE.Mesh(
        new THREE.TorusGeometry(innerR + 0.94, 0.095, 8, 72),
        armorMat
      );
      brow.rotation.y = Math.PI / 2;
      brow.position.x = side * (widthX * 0.515);
      outerRingRotor.add(brow);

      // Secondary illuminated warm civic gallery window ring along the outer side wall
      const sideGalleryRing = new THREE.Mesh(
        new THREE.RingGeometry(innerR + 1.0, innerR + 1.24, 72),
        amberStripMat
      );
      sideGalleryRing.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      sideGalleryRing.position.x = side * (widthX * 0.504);
      outerRingRotor.add(sideGalleryRing);

      // Outer structural ring fascia plate (side walls of megaring)
      const sideRing = new THREE.Mesh(
        new THREE.RingGeometry(innerR + 0.92, outerR - 0.1, 72),
        hullLightMat
      );
      sideRing.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      sideRing.position.x = side * (widthX * 0.5);
      sideRing.receiveShadow = true;
      outerRingRotor.add(sideRing);

      // Subtle recessed vermilion UEGC stripe ring on side walls
      const stripe = new THREE.Mesh(
        new THREE.RingGeometry(outerR - 0.34, outerR - 0.18, 72),
        vermilionTrimMat
      );
      stripe.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      stripe.position.x = side * (widthX * 0.506);
      outerRingRotor.add(stripe);
    }

    // 36 Arc-Uniform Structural Bulkhead Bays + Exterior Service Catwalks + Radiator Louvers + Antennas
    const bayChord = (2 * Math.PI * R) / bayCount;
    const bayBoxGeo = new THREE.BoxGeometry(widthX * 0.94, 1.05, bayChord * 0.91);
    const ribGeo = new THREE.BoxGeometry(widthX + 0.24, 1.88, 0.28);
    const louverGeo = new THREE.BoxGeometry(widthX * 0.62, 0.2, bayChord * 0.56);
    const catwalkGeo = new THREE.BoxGeometry(0.32, 0.08, bayChord * 0.98);
    const spireGeo = new THREE.CylinderGeometry(0.025, 0.06, 1.15, 6);

    const bayInst = new THREE.InstancedMesh(bayBoxGeo, hullMat, bayCount);
    const ribInst = new THREE.InstancedMesh(ribGeo, armorMat, bayCount);
    const louverInst = new THREE.InstancedMesh(louverGeo, darkTitaniumMat, bayCount);
    const catwalkInst = new THREE.InstancedMesh(catwalkGeo, brightTitaniumMat, bayCount * 2);
    const spireInst = new THREE.InstancedMesh(spireGeo, brightTitaniumMat, 12);

    const dummy = new THREE.Object3D();
    let spireIdx = 0;

    for (let i = 0; i < bayCount; i++) {
      const a = (i / bayCount) * Math.PI * 2;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);

      // Outer armored ceramic bay module
      dummy.position.set(0, cosA * (outerR - 0.45), sinA * (outerR - 0.45));
      dummy.rotation.set(a, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bayInst.setMatrixAt(i, dummy.matrix);

      // Dark bulkhead structural rib at seam between bays
      const ra = a + Math.PI / bayCount;
      dummy.position.set(0, Math.cos(ra) * (R - 0.05), Math.sin(ra) * (R - 0.05));
      dummy.rotation.set(ra, 0, 0);
      dummy.updateMatrix();
      ribInst.setMatrixAt(i, dummy.matrix);

      // Recessed outer heat-rejection louver pack
      dummy.position.set(0, cosA * (outerR + 0.09), sinA * (outerR + 0.09));
      dummy.rotation.set(a, 0, 0);
      dummy.updateMatrix();
      louverInst.setMatrixAt(i, dummy.matrix);

      // Twin exterior service catwalk rails along ±X edges
      for (let s = 0; s < 2; s++) {
        const sx = s === 0 ? -widthX * 0.42 : widthX * 0.42;
        dummy.position.set(sx, cosA * (outerR + 0.14), sinA * (outerR + 0.14));
        dummy.rotation.set(a, 0, 0);
        dummy.updateMatrix();
        catwalkInst.setMatrixAt(i * 2 + s, dummy.matrix);
      }

      // External antenna spires & red/white aviation strobes every 3rd bay (12 total)
      if (i % 3 === 0) {
        dummy.position.set(0, cosA * (outerR + 0.65), sinA * (outerR + 0.65));
        dummy.rotation.set(a, 0, 0);
        dummy.updateMatrix();
        spireInst.setMatrixAt(spireIdx++, dummy.matrix);

        const isRed = i % 6 === 0;
        const strobe = new THREE.Mesh(
          new THREE.SphereGeometry(0.13, 8, 8),
          isRed ? strobeRedMat : strobeWhiteMat
        );
        strobe.position.set(
          (i % 6 === 0 ? 1 : -1) * (widthX * 0.48),
          cosA * (outerR + 0.24),
          sinA * (outerR + 0.24)
        );
        outerRingRotor.add(strobe);
      }
    }

    for (const inst of [bayInst, ribInst, louverInst, catwalkInst, spireInst]) {
      inst.instanceMatrix.needsUpdate = true;
      inst.castShadow = true;
      inst.receiveShadow = true;
      outerRingRotor.add(inst);
    }

    // 6 Heavy Armored Radial Spoke Elevator Shafts + Animated Illuminated Transit Pods
    const spokeLen = innerR - 2.68;
    const spokeMidR = 2.68 + spokeLen * 0.5;
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      const spokeGroup = new THREE.Group();
      spokeGroup.rotation.x = a;

      // Central pressurized elevator tube
      const shaft = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, spokeLen, 0.72),
        hullMat
      );
      shaft.position.set(0, spokeMidR, 0);
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      spokeGroup.add(shaft);

      // Flanking heavy titanium truss rails (+X and -X of elevator shaft)
      for (const sx of [-0.54, 0.54]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, spokeLen, 0.96),
          armorMat
        );
        rail.position.set(sx, spokeMidR, 0);
        rail.castShadow = true;
        spokeGroup.add(rail);
      }

      // Slim recessed guide-rail illumination strip + structural cross-ribs along spoke
      const guideStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, spokeLen * 0.9, 0.78),
        cyanStripMat
      );
      guideStrip.position.set(0, spokeMidR, 0);
      spokeGroup.add(guideStrip);

      for (let k = 0; k < 5; k++) {
        const rib = new THREE.Mesh(
          new THREE.BoxGeometry(1.26, 0.18, 1.06),
          darkTitaniumMat
        );
        rib.position.set(0, 3.6 + k * 1.45, 0);
        spokeGroup.add(rib);
      }

      // Hub & Rim reinforced transfer junction collars
      for (const jr of [2.95, innerR - 0.18]) {
        const junc = new THREE.Mesh(
          new THREE.BoxGeometry(1.55, 0.65, 1.38),
          armorMat
        );
        junc.position.set(0, jr, 0);
        junc.castShadow = true;
        spokeGroup.add(junc);
      }

      // Animated Illuminated Transit Elevator Pod gliding between hub and rim
      const pod = new THREE.Group();
      const podBody = new THREE.Mesh(
        new THREE.BoxGeometry(1.24, 1.05, 1.16),
        hullLightMat
      );
      const podWindow = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 0.42, 0.88),
        amberStripMat
      );
      const podCapA = new THREE.Mesh(
        new THREE.BoxGeometry(1.06, 0.16, 1.04),
        vermilionTrimMat
      );
      podCapA.position.y = 0.55;
      const podCapB = podCapA.clone();
      podCapB.position.y = -0.55;
      pod.add(podBody, podWindow, podCapA, podCapB);
      pod.position.set(0, spokeMidR, 0);
      spokeGroup.add(pod);

      elevatorPods.push({
        mesh: pod,
        spokeAngle: a,
        phase: s * 1.08,
        speed: 0.42 + (s % 2) * 0.08,
      });

      outerRingRotor.add(spokeGroup);
    }
  }

  // ============================================================================
  // 3. INNER COUNTER-ROTATING CRYO-SLEEP & ARK RING (R = 7.2, 24 VAULT BAYS)
  // ============================================================================
  const innerRingRotor = new THREE.Group();
  innerRing.position.set(2.1, 0, 0);
  innerRing.add(innerRingRotor);

  {
    const R = 7.18;
    const innerR = 6.42;
    const outerR = 7.82;
    const vaultCount = 24;
    const widthX = 1.84;

    // Rotating inner cryo hub collar (stator r=2.16 -> collar r=2.44)
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(2.46, 2.46, 1.88, 24),
      armorMat
    );
    hub.rotation.z = Math.PI / 2;
    hub.castShadow = true;
    innerRingRotor.add(hub);

    // Continuous inner curved cryo-status observation band
    const innerBand = new THREE.Mesh(
      new THREE.CylinderGeometry(innerR, innerR, widthX * 0.76, 48, 1, true),
      cryoVaultMat
    );
    innerBand.rotation.z = Math.PI / 2;
    innerBand.scale.set(1, 1, -1);
    innerRingRotor.add(innerBand);

    // Side structural walls with crisp ice-blue status indicator rings
    for (const side of [-1, 1]) {
      const sideFace = new THREE.Mesh(
        new THREE.RingGeometry(innerR, outerR - 0.08, 48),
        hullLightMat
      );
      sideFace.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      sideFace.position.x = side * (widthX * 0.5);
      innerRingRotor.add(sideFace);

      const iceGlowRing = new THREE.Mesh(
        new THREE.RingGeometry(innerR + 0.25, innerR + 0.37, 48),
        cyanStripMat
      );
      iceGlowRing.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      iceGlowRing.position.x = side * (widthX * 0.507);
      innerRingRotor.add(iceGlowRing);
    }

    // 24 Modular White/Slate Cryo-Hibernation Vault Bays (30万人类受精卵与休眠舱段)
    const vaultChord = (2 * Math.PI * R) / vaultCount;
    const vaultGeo = new THREE.BoxGeometry(widthX * 0.94, 0.92, vaultChord * 0.88);
    const ribGeo = new THREE.BoxGeometry(widthX + 0.22, 1.48, 0.24);
    const vaultInst = new THREE.InstancedMesh(vaultGeo, cryoVaultMat, vaultCount);
    const ribInst = new THREE.InstancedMesh(ribGeo, armorMat, vaultCount);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < vaultCount; i++) {
      const a = (i / vaultCount) * Math.PI * 2;
      dummy.position.set(
        0,
        Math.cos(a) * (outerR - 0.42),
        Math.sin(a) * (outerR - 0.42)
      );
      dummy.rotation.set(a, 0, 0);
      dummy.updateMatrix();
      vaultInst.setMatrixAt(i, dummy.matrix);

      const ra = a + Math.PI / vaultCount;
      dummy.position.set(0, Math.cos(ra) * R, Math.sin(ra) * R);
      dummy.rotation.set(ra, 0, 0);
      dummy.updateMatrix();
      ribInst.setMatrixAt(i, dummy.matrix);

      if (i % 4 === 0) {
        const strobe = new THREE.Mesh(
          new THREE.SphereGeometry(0.1, 8, 8),
          i % 8 === 0 ? cyanStripMat : strobeRedMat
        );
        strobe.position.set(
          0,
          Math.cos(a) * (outerR + 0.16),
          Math.sin(a) * (outerR + 0.16)
        );
        innerRingRotor.add(strobe);
      }
    }
    vaultInst.instanceMatrix.needsUpdate = true;
    ribInst.instanceMatrix.needsUpdate = true;
    vaultInst.castShadow = true;
    vaultInst.receiveShadow = true;
    ribInst.castShadow = true;
    innerRingRotor.add(vaultInst, ribInst);

    // 6 Reinforced Radial Structural Ribs with Ice-Blue Cryo Conduit Strips
    const spokeLen = innerR - 2.4;
    const midR = 2.4 + spokeLen * 0.5;
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2 + Math.PI / 6;
      const ribGroup = new THREE.Group();
      ribGroup.rotation.x = a;

      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, spokeLen, 0.54),
        armorMat
      );
      beam.position.y = midR;
      beam.castShadow = true;
      ribGroup.add(beam);

      const cryoLine = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, spokeLen * 0.9, 0.12),
        cyanStripMat
      );
      cryoLine.position.y = midR;
      ribGroup.add(cryoLine);

      innerRingRotor.add(ribGroup);
    }
  }

  // ============================================================================
  // 4. 4-WAY HEAVY DOCKING CROSS-HUB (BEACONS, UMBILICAL GANTRIES & CARGO RACKS)
  // ============================================================================
  dockingHub.position.set(9.3, 0, 0);
  const dockingBeacons: THREE.Object3D[] = [];

  {
    const hubCore = new THREE.Mesh(
      new THREE.CylinderGeometry(2.28, 2.28, 2.95, 8),
      hullMat
    );
    hubCore.rotation.z = Math.PI / 2;
    hubCore.castShadow = true;
    hubCore.receiveShadow = true;
    dockingHub.add(hubCore);

    // End armored bulkhead flanges
    for (const sx of [-1.48, 1.48]) {
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(2.42, 2.42, 0.26, 8),
        armorMat
      );
      cap.rotation.z = Math.PI / 2;
      cap.position.x = sx;
      dockingHub.add(cap);
    }

    // 4 Heavy Radial Docking Arms along +Y, -Y, +Z, -Z
    const armAngles = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
    for (const a of armAngles) {
      const arm = new THREE.Group();
      arm.rotation.x = a;

      const tunnel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.12, 2.75, 16),
        hullLightMat
      );
      tunnel.position.y = 3.35;
      tunnel.castShadow = true;
      tunnel.receiveShadow = true;
      arm.add(tunnel);

      // Docking collar ring + capture petals
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(1.06, 0.16, 10, 24),
        armorMat
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 4.78;
      arm.add(collar);

      const guideLight = new THREE.Mesh(
        new THREE.TorusGeometry(0.92, 0.045, 8, 24),
        cyanStripMat
      );
      guideLight.rotation.x = Math.PI / 2;
      guideLight.position.y = 4.86;
      arm.add(guideLight);

      // 6 Docking capture petals
      for (let p = 0; p < 6; p++) {
        const pa = (p / 6) * Math.PI * 2;
        const petal = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.34, 0.28),
          brightTitaniumMat
        );
        petal.position.set(
          Math.cos(pa) * 1.04,
          4.96,
          Math.sin(pa) * 1.04
        );
        petal.rotation.y = -pa;
        petal.rotation.z = 0.28;
        arm.add(petal);
      }

      // Rotating Alignment Beacon Carousel at collar rim
      const beaconSpinner = new THREE.Group();
      beaconSpinner.position.y = 4.92;
      for (let b = 0; b < 2; b++) {
        const ba = b * Math.PI;
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.095, 8, 8),
          b === 0 ? amberStripMat : strobeRedMat
        );
        bulb.position.set(Math.cos(ba) * 1.24, 0, Math.sin(ba) * 1.24);
        beaconSpinner.add(bulb);
      }
      arm.add(beaconSpinner);
      dockingBeacons.push(beaconSpinner);

      // Retractable Umbilical Gantry Arm beside docking collar
      const gantry = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 2.35, 0.22),
        darkTitaniumMat
      );
      gantry.position.set(1.18, 3.85, 0);
      arm.add(gantry);
      const gantryHead = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.2, 0.34),
        vermilionTrimMat
      );
      gantryHead.position.set(0.96, 4.95, 0);
      arm.add(gantryHead);

      dockingHub.add(arm);
    }

    // Zero-G Cargo Container Racks mounted at the 4 diagonal 45° bays
    const cargoGeo = new THREE.BoxGeometry(0.66, 0.56, 0.96);
    const cargoColors = [
      new THREE.Color('#dde3ea'),
      new THREE.Color('#d8562b'),
      new THREE.Color('#4d5a6d'),
      new THREE.Color('#cf9638'),
    ];
    const cargoInst = new THREE.InstancedMesh(
      cargoGeo,
      new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.3 }),
      16
    );
    const dummy = new THREE.Object3D();
    let ci = 0;
    for (let q = 0; q < 4; q++) {
      const qa = (q / 4) * Math.PI * 2 + Math.PI / 4;
      const rack = new THREE.Group();
      rack.rotation.x = qa;
      const rackFrame = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.14, 1.35),
        darkTitaniumMat
      );
      rackFrame.position.y = 2.65;
      rack.add(rackFrame);
      dockingHub.add(rack);

      for (const ox of [-0.55, 0.55]) {
        for (const oz of [-0.36, 0.36]) {
          const rY = 2.98;
          const wy = Math.cos(qa) * rY - Math.sin(qa) * oz;
          const wz = Math.sin(qa) * rY + Math.cos(qa) * oz;
          dummy.position.set(ox, wy, wz);
          dummy.rotation.set(qa, 0, 0);
          dummy.updateMatrix();
          cargoInst.setMatrixAt(ci, dummy.matrix);
          cargoInst.setColorAt(ci, cargoColors[ci % cargoColors.length]);
          ci++;
        }
      }
    }
    cargoInst.instanceMatrix.needsUpdate = true;
    if (cargoInst.instanceColor) cargoInst.instanceColor.needsUpdate = true;
    cargoInst.castShadow = true;
    cargoInst.receiveShadow = true;
    dockingHub.add(cargoInst);
  }

  // ============================================================================
  // 5. 8 MASSIVE ARTICULATED PHOTOVOLTAIC SOLAR ARRAY WINGS (4 SYMMETRIC PAIRS)
  // ============================================================================
  const solarSplits: SolarWingSplit[] = [];
  {
    const wingSpecs: Array<{
      x: number;
      side: 1 | -1;
      length: number;
      width: number;
      pitch: number;
    }> = [
      // Aft 4 wings (2 pairs, pitched -0.56 toward sun & camera so deep cobalt-gold solar grid flashes!)
      { x: -10.55, side: 1, length: 14.4, width: 1.88, pitch: -0.56 },
      { x: -10.55, side: -1, length: 14.4, width: 1.88, pitch: -0.56 },
      { x: -8.35, side: 1, length: 14.4, width: 1.88, pitch: -0.56 },
      { x: -8.35, side: -1, length: 14.4, width: 1.88, pitch: -0.56 },
      // Forward 4 wings (2 pairs, stepped span Z = ±3.0 .. ±15.6)
      { x: 4.55, side: 1, length: 12.6, width: 1.76, pitch: -0.56 },
      { x: 4.55, side: -1, length: 12.6, width: 1.76, pitch: -0.56 },
      { x: 6.55, side: 1, length: 12.6, width: 1.76, pitch: -0.56 },
      { x: 6.55, side: -1, length: 12.6, width: 1.76, pitch: -0.56 },
    ];

    for (const spec of wingSpecs) {
      const wingGroup = new THREE.Group();
      wingGroup.position.set(spec.x, 0, 0);

      // Sun-tracking rotary gimbal collar attached to spine
      const gimbal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, 1.35, 12),
        armorMat
      );
      gimbal.rotation.x = Math.PI / 2;
      gimbal.position.z = spec.side * 2.15;
      wingGroup.add(gimbal);

      // Articulated tilted wing boom & dual photovoltaic cell blankets
      const pivot = new THREE.Group();
      pivot.position.z = spec.side * 2.85;
      pivot.rotation.z = spec.pitch; // pitched toward sun for realistic glint!

      // Central skeletal mast boom running full length of wing
      const mast = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.16, spec.length + 0.5),
        brightTitaniumMat
      );
      mast.position.z = spec.side * (spec.length * 0.5);
      mast.castShadow = true;
      pivot.add(mast);

      // Spreader cross-bars along the wing length (6 segmented solar panel bays)
      const subPanels = 6;
      const segLen = spec.length / subPanels;
      for (let k = 0; k <= subPanels; k++) {
        const pz = spec.side * (k * segLen);
        const spreader = new THREE.Mesh(
          new THREE.BoxGeometry(spec.width + 0.16, 0.08, 0.08),
          darkTitaniumMat
        );
        spreader.position.z = pz;
        pivot.add(spreader);
      }

      // Dual-sided photovoltaic blanket strips on either side of central mast
      const blanket = new THREE.Mesh(
        new THREE.BoxGeometry(spec.width, 0.045, spec.length - 0.12),
        solarPanelMat
      );
      blanket.position.z = spec.side * (spec.length * 0.5);
      blanket.castShadow = true;
      blanket.receiveShadow = true;
      pivot.add(blanket);

      // Tip navigation strobe
      const tipStrobe = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 6, 6),
        spec.side > 0 ? strobeWhiteMat : strobeRedMat
      );
      tipStrobe.position.set(0, 0.1, spec.side * (spec.length + 0.26));
      pivot.add(tipStrobe);

      wingGroup.add(pivot);
      solarWings.add(wingGroup);

      solarSplits.push({
        group: wingGroup,
        basePos: wingGroup.position.clone(),
        radialOffset: new THREE.Vector3(
          spec.x > 0 ? 1.8 : -2.6,
          spec.x > 0 ? 1.8 : 1.2,
          spec.side * 4.8
        ),
      });
    }
  }

  // ============================================================================
  // 6. 6 MOLTEN-SALT THERMAL RADIATOR WINGS & REACTOR MANIFOLD DRUM
  // ============================================================================
  radiatorBank.position.set(-13.1, 0, 0);
  const radiatorSplits: RadiatorSplit[] = [];

  {
    // Heavy octagonal fusion reactor heat-exchanger drum
    const reactorDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(2.38, 2.52, 3.4, 16),
      armorMat
    );
    reactorDrum.rotation.z = Math.PI / 2;
    reactorDrum.castShadow = true;
    reactorDrum.receiveShadow = true;
    radiatorBank.add(reactorDrum);

    // Copper/titanium magnetic containment toroid ribs around reactor drum
    for (const dx of [-1.2, -0.4, 0.4, 1.2]) {
      const coil = new THREE.Mesh(
        new THREE.TorusGeometry(2.56, 0.13, 10, 28),
        goldFoilMat
      );
      coil.rotation.y = Math.PI / 2;
      coil.position.x = dx;
      radiatorBank.add(coil);
    }

    // 6 Radial Glowing Molten-Salt Radiator Wings (30°, 90°, 150°, 210°, 270°, 330°)
    const finShape = new THREE.Shape();
    finShape.moveTo(0, -1.42);
    finShape.lineTo(6.75, -0.82);
    finShape.lineTo(6.75, 0.82);
    finShape.lineTo(0, 1.42);
    finShape.closePath();

    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.08,
      bevelEnabled: false,
    });
    // Normalize UVs cleanly so U=0 at reactor root (hottest cherry-orange) -> U=1 at outer tip (crimson)
    const posAttr = finGeo.attributes.position;
    const uvAttr = finGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      uvAttr.setXY(i, THREE.MathUtils.clamp(px / 6.75, 0, 1), (py + 1.42) / 2.84);
    }
    uvAttr.needsUpdate = true;
    finGeo.translate(0, 0, -0.04);

    for (let r = 0; r < 6; r++) {
      const a = (r / 6) * Math.PI * 2 + Math.PI / 6;
      const finHolder = new THREE.Group();
      finHolder.rotation.x = a;

      // Inner manifold boom
      const boom = new THREE.Mesh(
        new THREE.BoxGeometry(3.15, 0.42, 0.42),
        darkTitaniumMat
      );
      boom.position.set(0, 2.65, 0);
      finHolder.add(boom);

      // Glowing fin panel (rotated so shape +X runs radially along +Y, and shape Y runs along X!)
      const finMesh = new THREE.Mesh(finGeo, radiatorMat);
      finMesh.rotation.z = Math.PI / 2;
      finMesh.rotation.y = Math.PI / 2;
      finMesh.position.set(0, 2.7, 0);
      finMesh.castShadow = true;
      finHolder.add(finMesh);

      // Outer structural border rails
      const spineRail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.06, 6.9, 8),
        darkTitaniumMat
      );
      spineRail.position.set(0, 2.7 + 3.4, 0);
      finHolder.add(spineRail);

      radiatorBank.add(finHolder);

      radiatorSplits.push({
        group: finHolder,
        basePos: finHolder.position.clone(),
        radialOffset: new THREE.Vector3(0, Math.cos(a) * 2.2, Math.sin(a) * 2.2),
      });
    }
  }

  // ============================================================================
  // 7. AFT TWIN TRIPLE-BELL MAGNETIC-CONFINEMENT FUSION THRUSTER CLUSTER
  // ============================================================================
  fusionCluster.position.set(-15.0, 0, 0);
  const plasmaMaterials: THREE.ShaderMaterial[] = [];
  const plasmaMeshes: THREE.Mesh[] = [];
  const aftThrusterOrigin = new THREE.Object3D();
  aftThrusterOrigin.position.set(-2.6, 0, 0);
  fusionCluster.add(aftThrusterOrigin);

  {
    // Heavy aft armored bulkhead manifold
    const aftCap = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 2.48, 0.95, 16),
      armorMat
    );
    aftCap.rotation.z = Math.PI / 2;
    aftCap.position.x = -0.35;
    aftCap.castShadow = true;
    fusionCluster.add(aftCap);

    // Parabolic fluted fusion nozzle profile via LatheGeometry
    const bellPts: THREE.Vector2[] = [
      new THREE.Vector2(0.32, 0.0),
      new THREE.Vector2(0.42, 0.25),
      new THREE.Vector2(0.64, 0.78),
      new THREE.Vector2(0.84, 1.48),
      new THREE.Vector2(0.95, 2.15),
    ];
    const bellGeo = new THREE.LatheGeometry(bellPts, 24);
    const plumeGeo = new THREE.CylinderGeometry(0.76, 0.16, 4.4, 18, 1, true);

    // Twin triple-bell clusters: 3 bells centered around Z=+1.32, 3 bells around Z=-1.32
    const bellOffsets: Array<[number, number, number]> = [];
    for (const clusterZ of [-1.28, 1.28]) {
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + (clusterZ > 0 ? 0 : Math.PI);
        const by = Math.sin(a) * 1.02;
        const bz = clusterZ + Math.cos(a) * 0.72;
        bellOffsets.push([-0.75, by, bz]);
      }
    }

    for (const [bx, by, bz] of bellOffsets) {
      const nozzleGroup = new THREE.Group();
      nozzleGroup.position.set(bx, by, bz);

      const bell = new THREE.Mesh(bellGeo, armorMat);
      bell.rotation.z = Math.PI / 2; // Open nozzle facing -X!
      bell.castShadow = true;
      nozzleGroup.add(bell);

      // Exterior magnetic-confinement cooling rings around bell
      for (const rx of [-0.65, -1.25, -1.85]) {
        const rRad = rx === -0.65 ? 0.62 : rx === -1.25 ? 0.8 : 0.94;
        const magRing = new THREE.Mesh(
          new THREE.TorusGeometry(rRad, 0.045, 8, 24),
          brightTitaniumMat
        );
        magRing.rotation.y = Math.PI / 2;
        magRing.position.x = rx;
        nozzleGroup.add(magRing);
      }

      // Glowing fusion throat core inside bell
      const throat = new THREE.Mesh(
        new THREE.CircleGeometry(0.54, 18),
        thrusterThroatMat
      );
      throat.rotation.y = -Math.PI / 2;
      throat.position.x = -0.65;
      nozzleGroup.add(throat);

      // Custom GLSL additive plasma exhaust cone extending along -X
      const pMat = createPlasmaPlumeMaterial();
      plasmaMaterials.push(pMat);
      const plume = new THREE.Mesh(plumeGeo, pMat);
      plume.rotation.z = -Math.PI / 2; // vUv.y = 1 at +X nozzle exit -> 0 at -X far tip
      plume.position.x = -4.2;
      nozzleGroup.add(plume);
      plasmaMeshes.push(plume);

      fusionCluster.add(nozzleGroup);
    }
  }

  // ============================================================================
  // 8. FORWARD COMMAND BRIDGE & MOSS (550W) OPTICAL CORE
  // ============================================================================
  commandCore.position.set(14.8, 0, 0);
  const mossWorldTarget = new THREE.Object3D();

  {
    // Tapered armored hexagonal command superstructure (X local -1.8 .. +2.4)
    const lowerHull = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 2.25, 2.85, 6),
      hullMat
    );
    lowerHull.rotation.z = Math.PI / 2;
    lowerHull.position.x = -0.25;
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = true;
    commandCore.add(lowerHull);

    // Armored faceted carbon-composite upper command cupola
    const cupola = new THREE.Mesh(
      new THREE.CylinderGeometry(1.22, 1.88, 1.95, 6),
      armorMat
    );
    cupola.rotation.z = Math.PI / 2;
    cupola.position.set(1.42, 0.15, 0);
    cupola.castShadow = true;
    cupola.receiveShadow = true;
    commandCore.add(cupola);

    // Forward armored prow nose cone
    const prow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 1.24, 0.92, 6),
      armorMat
    );
    prow.rotation.z = Math.PI / 2;
    prow.position.set(2.48, 0.08, 0);
    prow.castShadow = true;
    commandCore.add(prow);

    // Recessed panoramic command bridge slit windows (dorsal-forward & flanks)
    const mainBridgeSlit = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.24, 1.48),
      bridgeSlitMat
    );
    mainBridgeSlit.position.set(2.02, 0.92, 0);
    mainBridgeSlit.rotation.z = -0.22;
    commandCore.add(mainBridgeSlit);

    for (const sz of [-1, 1]) {
      const sideSlit = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.2, 0.14),
        bridgeSlitMat
      );
      sideSlit.position.set(1.28, 0.88, sz * 1.18);
      sideSlit.rotation.y = sz * -0.22;
      commandCore.add(sideSlit);

      // Armored brow overhang shielding command bridge slits
      const brow = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 0.18, 0.36),
        darkTitaniumMat
      );
      brow.position.set(1.3, 1.06, sz * 1.24);
      brow.rotation.y = sz * -0.22;
      commandCore.add(brow);
    }

    // Dorsal Command Sensor Mast, Deep-Space Dish & Phased Radar Array
    const mastBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.72, 0.88),
      hullLightMat
    );
    mastBase.position.set(-0.35, 1.95, 0);
    mastBase.castShadow = true;
    commandCore.add(mastBase);

    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.12, 2.35, 8),
      brightTitaniumMat
    );
    spire.position.set(-0.25, 3.35, 0);
    commandCore.add(spire);

    // Parabolic high-gain deep-space antenna dish
    const dishPts = [
      new THREE.Vector2(0.02, 0),
      new THREE.Vector2(0.35, 0.08),
      new THREE.Vector2(0.7, 0.26),
      new THREE.Vector2(0.95, 0.52),
    ];
    const dish = new THREE.Mesh(
      new THREE.LatheGeometry(dishPts, 24),
      hullLightMat
    );
    dish.position.set(0.38, 2.45, -0.58);
    dish.rotation.set(0.35, 0.25, -Math.PI * 0.42);
    dish.castShadow = true;
    commandCore.add(dish);

    // Command tower aviation strobe
    const cmdStrobe = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      strobeRedMat
    );
    cmdStrobe.position.set(-0.25, 4.56, 0);
    commandCore.add(cmdStrobe);

    // === ICONIC MOSS (550W) ARMORED OPTICAL CORE BAY ===
    // Built as a dedicated high-detail sub-assembly angled prominently toward forward-starboard-ventral (+X, +Z)
    // so it is unmistakably readable in Hero view AND breathtaking in Detail close-up!
    const buildMossOpticalPod = (scale: number): THREE.Group => {
      const pod = new THREE.Group();

      // Heavy armored octagonal optical turret housing
      const housing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.92 * scale, 1.06 * scale, 0.62 * scale, 16),
        armorMat
      );
      housing.rotation.x = Math.PI / 2;
      housing.castShadow = true;
      pod.add(housing);

      // Machined titanium vernier face plate with "550W · MOSS" stencil & micro-telemetry LEDs
      const facePlate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.89 * scale, 0.89 * scale, 0.08 * scale, 32),
        mossPlateMat
      );
      facePlate.rotation.x = Math.PI / 2;
      facePlate.position.z = 0.31 * scale;
      pod.add(facePlate);

      // 3 Concentric Stepped Titanium Iris Rings framing the optical cavity
      const irisRadii = [0.74, 0.59, 0.46];
      irisRadii.forEach((ir, idx) => {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(ir * scale, (0.048 - idx * 0.008) * scale, 10, 36),
          idx === 1 ? brightTitaniumMat : darkTitaniumMat
        );
        ring.position.z = (0.34 + idx * 0.028) * scale;
        pod.add(ring);
      });

      // Deep dark matte optical cavity backing
      const cavity = new THREE.Mesh(
        new THREE.CircleGeometry(0.45 * scale, 32),
        new THREE.MeshStandardMaterial({
          color: '#050608',
          roughness: 0.9,
          metalness: 0.1,
        })
      );
      cavity.position.z = 0.35 * scale;
      pod.add(cavity);

      // Outer crimson-vermilion glowing optical ring
      const redRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.31 * scale, 0.052 * scale, 12, 36),
        mossOuterRingMat
      );
      redRing.position.z = 0.39 * scale;
      pod.add(redRing);

      // Secondary precision red-orange inner aperture halo
      const innerRedRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.18 * scale, 0.025 * scale, 10, 32),
        mossCoreEyeMat
      );
      innerRedRing.position.z = 0.42 * scale;
      pod.add(innerRedRing);

      // Pinpoint blazing MOSS 550W central optical pupil
      const pupil = new THREE.Mesh(
        new THREE.SphereGeometry(0.115 * scale, 20, 16),
        mossCoreEyeMat
      );
      pupil.scale.set(1, 1, 0.55);
      pupil.position.z = 0.41 * scale;
      pod.add(pupil);

      // Convex dark-sapphire optical lens dome (clearcoat only, zero transmission for Chrome Metal safety!)
      const glassDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.56 * scale, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.46),
        mossGlassMat
      );
      glassDome.rotation.x = Math.PI / 2;
      glassDome.position.z = 0.25 * scale;
      pod.add(glassDome);

      // Armored ventral/dorsal visor cowling tabs protecting lens
      for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const tab = new THREE.Mesh(
          new THREE.BoxGeometry(0.28 * scale, 0.12 * scale, 0.26 * scale),
          hullLightMat
        );
        tab.position.set(
          Math.cos(a) * 0.88 * scale,
          Math.sin(a) * 0.88 * scale,
          0.36 * scale
        );
        tab.rotation.z = a + Math.PI / 2;
        pod.add(tab);
      }

      return pod;
    };

    // Hero MOSS 550W optical bay mounted cleanly OUTSIDE the hexagonal command hull
    // on a dedicated armored gunmetal turret plinth — strictly ZERO hull clipping!
    const mossPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 1.85, 1.35),
      armorMat
    );
    mossPlinth.position.set(0.55, -0.18, 1.48);
    mossPlinth.rotation.y = 0.36;
    mossPlinth.castShadow = true;
    commandCore.add(mossPlinth);

    const mossHeroBay = buildMossOpticalPod(1.14);
    mossHeroBay.position.set(0.82, -0.18, 2.26);
    mossHeroBay.lookAt(new THREE.Vector3(3.6, -0.28, 5.2));
    commandCore.add(mossHeroBay);

    // Anchor target right on the MOSS lens face for Detail camera framing
    mossWorldTarget.position.set(1.25, -0.2, 2.72);
    commandCore.add(mossWorldTarget);

    // Secondary forward prow MOSS sensor eye facing straight forward (+X)
    const mossNoseEye = buildMossOpticalPod(0.56);
    mossNoseEye.position.set(2.86, 0.08, 0);
    mossNoseEye.rotation.y = Math.PI / 2;
    commandCore.add(mossNoseEye);

    // Ventral armored keel fin & telemetry beacon strip
    const keel = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.55, 0.42),
      armorMat
    );
    keel.position.set(0.2, -1.92, 0);
    commandCore.add(keel);
  }

  // ============================================================================
  // 9. CAD EXPLODE GUIDE RAILS & ANCHOR NODES (FOR 8 CALLOUT CARDS)
  // ============================================================================
  const guideMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#4cc9ff'),
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });

  const guideVerts = new Float32Array([
    // Central axial CAD spine guide line
    -30, 0, 0, 30, 0, 0,
    // Radial guide ticks for exploded solar wings
    -12.9, 0, -21, -12.9, 0, 21,
    6.45, 0, -20, 6.45, 0, 20,
    // Radial guide ticks for exploded radiator bank
    -19.6, -11.5, 0, -19.6, 11.5, 0,
  ]);
  const guideGeo = new THREE.BufferGeometry();
  guideGeo.setAttribute('position', new THREE.BufferAttribute(guideVerts, 3));
  const cadGuideLines = new THREE.LineSegments(guideGeo, guideMat);
  root.add(cadGuideLines);

  // Explode displacement table — mathematically tuned so 8 assemblies fan cleanly across 16:9 canvas
  const explodeBindings: ExplodeBinding[] = [
    {
      group: fusionCluster,
      basePos: fusionCluster.position.clone(),
      offset: new THREE.Vector3(-10.8, -0.8, 0),
    },
    {
      group: radiatorBank,
      basePos: radiatorBank.position.clone(),
      offset: new THREE.Vector3(-6.4, 2.2, 0),
    },
    {
      group: outerRing,
      basePos: outerRing.position.clone(),
      offset: new THREE.Vector3(-3.8, -1.2, 0),
    },
    {
      group: centralSpine,
      basePos: centralSpine.position.clone(),
      offset: new THREE.Vector3(0.0, -1.8, 0),
    },
    {
      group: innerRing,
      basePos: innerRing.position.clone(),
      offset: new THREE.Vector3(2.8, -1.8, 0),
    },
    {
      group: solarWings,
      basePos: solarWings.position.clone(),
      offset: new THREE.Vector3(0.0, 2.2, 0),
    },
    {
      group: dockingHub,
      basePos: dockingHub.position.clone(),
      offset: new THREE.Vector3(6.2, -1.0, 0),
    },
    {
      group: commandCore,
      basePos: commandCore.position.clone(),
      offset: new THREE.Vector3(10.8, 1.4, 0),
    },
  ];

  // Exact 3D anchor nodes attached to each assembly for crisp CAD leader lines
  const makeAnchor = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };

  const anchors: Record<string, THREE.Object3D> = {
    // 4 Left Callouts (Aft & Lower-Left assemblies)
    radiatorBank: makeAnchor(radiatorBank, 0, 7.2, 0),
    fusionCluster: makeAnchor(fusionCluster, -2.2, -0.4, 0.8),
    outerRing: makeAnchor(outerRing, 0, -9.8, 5.2),
    centralSpine: makeAnchor(centralSpine, -0.6, -2.6, 2.0),
    // 4 Right Callouts (Forward & Upper-Right assemblies)
    solarWings: makeAnchor(solarWings, 6.25, 2.2, -11.5),
    commandCore: makeAnchor(commandCore, 1.8, 0.4, 1.4),
    dockingHub: makeAnchor(dockingHub, 0, -4.2, 1.0),
    innerRing: makeAnchor(innerRing, 0, -6.8, 3.0),
  };

  const flareRedColor = new THREE.Color('#ff3518');
  const normalRadColor = new THREE.Color('#ff5d24');
  const flareRadColor = new THREE.Color('#ff9238');
  const igniteCoreColor = new THREE.Color('#ffffff');
  const normalCoreColor = new THREE.Color('#cceeff');
  const igniteOuterColor = new THREE.Color('#74d8ff');
  const normalOuterColor = new THREE.Color('#3caeff');

  const update = (
    time: number,
    explodeProgress: number,
    weather: WeatherMode,
    ignitePhase: number,
    igniteIntensity: number
  ) => {
    const e = THREE.MathUtils.clamp(explodeProgress, 0, 1);
    // Smooth cubic ease for CAD separation
    const ease = e * e * (3 - 2 * e);

    // 1. Dual Counter-Rotating Centrifuge Rings (opposite angular momentum!)
    outerRingRotor.rotation.x = time * 0.145;
    innerRingRotor.rotation.x = -time * 0.215;

    // 2. Animated Radial Elevator Transit Pods along Outer Ring Spokes
    for (const pod of elevatorPods) {
      const cycle = 0.5 + 0.5 * Math.sin(time * pod.speed + pod.phase);
      // Smooth dwell near hub and rim stations
      const shaped = cycle * cycle * (3 - 2 * cycle);
      pod.mesh.position.y = THREE.MathUtils.lerp(3.45, 9.75, shaped);
    }

    // 3. Rotating Docking Collar Alignment Beacons
    for (let i = 0; i < dockingBeacons.length; i++) {
      dockingBeacons[i].rotation.y = time * (1.8 + i * 0.15);
    }

    // 4. Explode Positions (axial + radial wing/radiator spread)
    for (const b of explodeBindings) {
      b.group.position.copy(b.basePos).addScaledVector(b.offset, ease);
    }
    for (const sw of solarSplits) {
      sw.group.position.copy(sw.basePos).addScaledVector(sw.radialOffset, ease);
    }
    for (const rf of radiatorSplits) {
      rf.group.position.copy(rf.basePos).addScaledVector(rf.radialOffset, ease);
    }
    guideMat.opacity = ease * 0.34;

    // 5. MOSS 550W Crimson Optical Pulse (calm breathing normally, urgent high-frequency during Ignition / Flare)
    const urgentRate = igniteIntensity > 0.05 ? 9.5 : weather === 'flare' ? 5.2 : 1.9;
    const mossPulse = 0.5 + 0.5 * Math.sin(time * urgentRate);
    mossCoreEyeMat.emissiveIntensity =
      2.1 + mossPulse * (igniteIntensity > 0.05 ? 2.2 : 0.9) + igniteIntensity * 1.4;
    mossOuterRingMat.emissiveIntensity =
      1.35 + mossPulse * 0.65 + igniteIntensity * 0.9;

    // 6. Aviation & Emergency Strobes (Solar Flare turns rhythmically sweeping crimson alert!)
    const strobeTick = Math.pow(Math.max(0.5 + 0.5 * Math.sin(time * 4.2), 0), 6.0);
    const flareSweep = 0.5 + 0.5 * Math.sin(time * 7.5);
    if (weather === 'flare') {
      strobeRedMat.emissiveIntensity = 1.6 + flareSweep * 2.8;
      strobeWhiteMat.emissive.copy(flareRedColor);
      strobeWhiteMat.emissiveIntensity = 1.2 + (1 - flareSweep) * 2.1;
      bridgeSlitMat.emissive.set('#ff5c38');
      bridgeSlitMat.emissiveIntensity = 1.45 + flareSweep * 0.6;
    } else {
      strobeRedMat.emissiveIntensity = 0.75 + strobeTick * 2.2;
      strobeWhiteMat.emissive.set('#eef6ff');
      strobeWhiteMat.emissiveIntensity =
        0.7 + Math.pow(Math.max(0.5 + 0.5 * Math.sin(time * 4.2 + Math.PI), 0), 8.0) * 1.9;
      bridgeSlitMat.emissive.set('#ffba66');
      bridgeSlitMat.emissiveIntensity = 1.45;
    }

    // 7. Molten-Salt Radiator Thermal Load Pulse
    const thermalPulse = 0.92 + 0.08 * Math.sin(time * 1.4);
    const flareBoost = weather === 'flare' ? 0.85 : 0.0;
    const igniteBoost = igniteIntensity * 1.15;
    radiatorMat.emissive.copy(
      weather === 'flare' || igniteIntensity > 0.2 ? flareRadColor : normalRadColor
    );
    radiatorMat.emissiveIntensity = (1.35 + flareBoost + igniteBoost) * thermalPulse;

    // 8. Aft Fusion Propulsion Exhaust Surge (surges blinding cyan-white during Space 点燃木星!)
    const thrustSurge =
      1.0 +
      igniteIntensity * 2.75 +
      (ignitePhase > 0.15 && ignitePhase < 0.78 ? 0.65 : 0);
    thrusterThroatMat.emissiveIntensity = 1.6 + igniteIntensity * 2.8;
    const plumeScaleY = 1.0 + igniteIntensity * 2.35;
    const plumeScaleR = 1.0 + igniteIntensity * 0.42;

    for (let i = 0; i < plasmaMaterials.length; i++) {
      const pm = plasmaMaterials[i];
      pm.uniforms.uTime.value = time + i * 0.37;
      pm.uniforms.uIntensity.value = thrustSurge;
      pm.uniforms.uCoreColor.value.lerpColors(
        normalCoreColor,
        igniteCoreColor,
        igniteIntensity
      );
      pm.uniforms.uOuterColor.value.lerpColors(
        normalOuterColor,
        igniteOuterColor,
        igniteIntensity
      );
      const mesh = plasmaMeshes[i];
      mesh.scale.set(plumeScaleR, plumeScaleY, plumeScaleR);
      mesh.position.x = -2.0 - 2.2 * plumeScaleY;
    }
  };

  return {
    root,
    groups: {
      commandCore,
      outerRing,
      innerRing,
      centralSpine,
      dockingHub,
      solarWings,
      radiatorBank,
      fusionCluster,
    },
    anchors,
    mossWorldTarget,
    aftThrusterOrigin,
    update,
  };
}
