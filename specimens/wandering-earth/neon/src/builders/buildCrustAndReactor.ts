import * as THREE from 'three';
import type { MaterialTextureSet } from '../textures';
import { createReactorCoreMaterial } from '../shaders';

export interface CrustBuildResult {
  tierCrust: THREE.Group;
  reactorCoreMat: THREE.ShaderMaterial;
  reactorPointLight: THREE.PointLight;
  updateCrust: (time: number, dt: number, ignitionLevel: number, festivalMix: number) => void;
}

export function buildCrustAndReactor(textures: MaterialTextureSet): CrustBuildResult {
  const tierCrust = new THREE.Group();
  tierCrust.name = 'TierCrust';

  // Vertical span: y = -3.4 to y = +2.4 (height = 5.8, center y = -0.5)
  const Y_MIN = -3.4;
  const Y_MAX = 2.4;
  const H = Y_MAX - Y_MIN;
  const Y_MID = (Y_MIN + Y_MAX) * 0.5;

  const strataMat = new THREE.MeshStandardMaterial({
    map: textures.strataMap,
    bumpMap: textures.strataBump,
    bumpScale: 0.28,
    roughness: 0.88,
    metalness: 0.08,
  });
  const darkRockMat = new THREE.MeshStandardMaterial({
    color: '#222730',
    roughness: 0.92,
    metalness: 0.06,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#465464',
    metalness: 0.78,
    roughness: 0.34,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: '#26303c',
    metalness: 0.75,
    roughness: 0.42,
  });
  const copperPipeMat = new THREE.MeshStandardMaterial({
    color: '#a8673e',
    metalness: 0.76,
    roughness: 0.34,
  });
  const hazardPipeMat = new THREE.MeshStandardMaterial({
    color: '#c9932e',
    metalness: 0.45,
    roughness: 0.48,
  });
  const cyanCoilMat = new THREE.MeshStandardMaterial({
    color: '#7ee6ff',
    emissive: new THREE.Color('#28beff'),
    emissiveIntensity: 1.12,
    roughness: 0.2,
  });
  const amberPulseMat = new THREE.MeshStandardMaterial({
    color: '#ffca72',
    emissive: new THREE.Color('#ff8824'),
    emissiveIntensity: 1.08,
    roughness: 0.25,
  });

  // =========================================================================
  // 1. STRATIFIED PERMAFROST & BASALT BEDROCK CUTAWAY BLOCK
  //    Back (-Z) and Left (-X) solid rock strata carving open a huge
  //    front-right engineering chamber exposing the Heavy Fusion Reactor!
  // =========================================================================
  // Recessed structural base deck under rock & reactor core (leaving open cutaway rim at front-right!)
  const capMat = new THREE.MeshStandardMaterial({
    color: '#202833',
    metalness: 0.65,
    roughness: 0.48,
  });
  const bottomPlateBack = new THREE.Mesh(new THREE.BoxGeometry(24.75, 0.3, 14.5), capMat);
  bottomPlateBack.position.set(0, Y_MIN + 0.15, -5.12);
  bottomPlateBack.receiveShadow = true;
  tierCrust.add(bottomPlateBack);

  const bottomPlateLeft = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.3, 10.3), capMat);
  bottomPlateLeft.position.set(-5.12, Y_MIN + 0.15, 7.22);
  bottomPlateLeft.receiveShadow = true;
  tierCrust.add(bottomPlateLeft);

  // Clean structural perimeter rim beams framing the front-right cutaway deck edge
  const rimFront = new THREE.Mesh(new THREE.BoxGeometry(24.75, 0.34, 0.42), darkSteelMat);
  rimFront.position.set(0, Y_MIN + 0.17, 12.18);
  tierCrust.add(rimFront);

  const rimRight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 24.75), darkSteelMat);
  rimRight.position.set(12.18, Y_MIN + 0.17, 0);
  tierCrust.add(rimRight);

  // Reactor circular pedestal deck beneath the core
  const reactorDeck = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.8, 0.36, 24), darkSteelMat);
  reactorDeck.position.set(0, Y_MIN + 0.18, 0);
  tierCrust.add(reactorDeck);

  // Back rock mass (-Z slab: full width 24.8, z from -12.4 to -4.8)
  const backStrata = new THREE.Mesh(new THREE.BoxGeometry(24.8, H, 7.6), strataMat);
  backStrata.position.set(0, Y_MID, -8.6);
  backStrata.castShadow = true;
  backStrata.receiveShadow = true;
  tierCrust.add(backStrata);

  // Left rock mass (-X slab: x from -12.4 to -4.8, z from -4.8 to +12.4)
  const leftStrata = new THREE.Mesh(new THREE.BoxGeometry(7.6, H, 17.2), strataMat);
  leftStrata.position.set(-8.6, Y_MID, 3.8);
  leftStrata.castShadow = true;
  leftStrata.receiveShadow = true;
  tierCrust.add(leftStrata);

  // Sculpted stepped rock cutaway buttress ledges along front-left and right-back borders
  const ledgeDefs: Array<[number, number, number, number, number, number]> = [
    // [x, y, z, w, h, d]
    [-4.1, Y_MIN + 1.2, 6.8, 1.9, 2.4, 9.6],
    [-3.7, Y_MAX - 0.85, 7.6, 2.4, 1.5, 8.2],
    [6.8, Y_MIN + 1.15, -4.1, 9.6, 2.3, 1.9],
    [7.4, Y_MAX - 0.85, -3.7, 8.4, 1.5, 2.4],
    // Small basalt anchor corner piers at front-right rim
    [11.2, Y_MID, -2.5, 2.3, H, 4.6],
    [-2.5, Y_MID, 11.2, 4.6, H, 2.3],
  ];
  for (const [lx, ly, lz, lw, lh, ld] of ledgeDefs) {
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(lw, lh, ld), strataMat);
    ledge.position.set(lx, ly, lz);
    ledge.castShadow = true;
    ledge.receiveShadow = true;
    tierCrust.add(ledge);
  }

  // Faceted rocky outcrop chunks embedded along cutaway rock edges for organic geology
  const rockGeo = new THREE.DodecahedronGeometry(0.95, 0);
  const rockClusters: Array<[number, number, number, number, number, number]> = [
    [-4.7, 1.2, 2.6, 1.3, 0.9, 1.5],
    [-4.6, -1.6, 3.8, 1.4, 1.1, 1.2],
    [-4.4, 0.2, 8.6, 1.1, 1.4, 1.3],
    [2.6, 1.1, -4.7, 1.5, 0.9, 1.2],
    [3.8, -1.7, -4.6, 1.3, 1.2, 1.4],
    [8.8, 0.3, -4.4, 1.4, 1.3, 1.1],
  ];
  for (const [rx, ry, rz, sx, sy, sz] of rockClusters) {
    const chunk = new THREE.Mesh(rockGeo, darkRockMat);
    chunk.position.set(rx, ry, rz);
    chunk.scale.set(sx, sy, sz);
    chunk.rotation.set(rx * 0.4, ry * 0.6, rz * 0.3);
    tierCrust.add(chunk);
  }

  // =========================================================================
  // 2. SUB-SURFACE HEAVY FUSION CORE REACTOR CHAMBER (重核聚变主炉芯)
  // =========================================================================
  const reactorGroup = new THREE.Group();
  reactorGroup.position.set(0, Y_MID, 0);
  tierCrust.add(reactorGroup);

  // Curved semi-cylindrical armored reactor blast-vault behind the core
  const vaultBack = new THREE.Mesh(
    new THREE.CylinderGeometry(4.65, 4.65, H - 0.4, 24, 1, true, Math.PI * 0.68, Math.PI * 1.12),
    darkSteelMat
  );
  vaultBack.material.side = THREE.DoubleSide;
  reactorGroup.add(vaultBack);

  // Heavy lower & upper reactor containment crown rings
  const lowerCrown = new THREE.Mesh(new THREE.CylinderGeometry(3.75, 4.25, 0.72, 16), darkSteelMat);
  lowerCrown.position.y = -2.42;
  reactorGroup.add(lowerCrown);

  const upperCrown = new THREE.Mesh(new THREE.CylinderGeometry(4.15, 3.65, 0.76, 16), darkSteelMat);
  upperCrown.position.y = 2.42;
  reactorGroup.add(upperCrown);

  // Armored plasma injector throat leading straight up into surface engine
  const plasmaThroat = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.68, 1.6, 16), steelMat);
  plasmaThroat.position.y = 2.08;
  reactorGroup.add(plasmaThroat);

  // 3 Vertical armored magnetic-stator columns framing the back/sides of the reactor cavity
  // (Front-right quadrant left wide open so the glowing fusion core is 100% unobstructed!)
  for (let i = 1; i < 4; i++) {
    const a = i * (Math.PI / 2) + Math.PI / 4;
    const r = 3.85;
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.62, H - 0.4, 0.78), steelMat);
    col.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    col.rotation.y = -a;
    col.castShadow = true;
    reactorGroup.add(col);

    // Amber vertical telemetry lamp bar on each stator
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.4, 0.14), amberPulseMat);
    bar.position.set(Math.cos(a) * (r - 0.34), 0, Math.sin(a) * (r - 0.34));
    reactorGroup.add(bar);
  }

  // CENTRAL SWIRLING HEAVY-FUSION PLASMA CORE (Grand, luminous, unobstructed!)
  const reactorCoreMat = createReactorCoreMaterial();
  const coreSphere = new THREE.Mesh(new THREE.SphereGeometry(1.52, 32, 24), reactorCoreMat);
  reactorGroup.add(coreSphere);

  // Inner contained tokamak plasma torus around core
  const plasmaTorus = new THREE.Mesh(new THREE.TorusGeometry(2.14, 0.26, 16, 40), reactorCoreMat);
  plasmaTorus.rotation.x = Math.PI / 2;
  reactorGroup.add(plasmaTorus);

  // 3 COUNTER-ROTATING MAGNETIC CONTAINMENT RINGS (重核约束磁环)
  const magRingA = new THREE.Group();
  const ringMeshA = new THREE.Mesh(new THREE.TorusGeometry(2.72, 0.18, 12, 36), steelMat);
  const coilMeshA = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.07, 10, 36), cyanCoilMat);
  magRingA.add(ringMeshA, coilMeshA);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.44), darkSteelMat);
    clamp.position.set(Math.cos(a) * 2.72, Math.sin(a) * 2.72, 0);
    clamp.rotation.z = a;
    magRingA.add(clamp);
  }
  reactorGroup.add(magRingA);

  const magRingB = new THREE.Group();
  const ringMeshB = new THREE.Mesh(new THREE.TorusGeometry(3.12, 0.15, 12, 36), darkSteelMat);
  const coilMeshB = new THREE.Mesh(new THREE.TorusGeometry(2.96, 0.06, 10, 36), amberPulseMat);
  magRingB.add(ringMeshB, coilMeshB);
  magRingB.rotation.set(0.7, 0.5, 0.2);
  reactorGroup.add(magRingB);

  const magRingC = new THREE.Group();
  const ringMeshC = new THREE.Mesh(new THREE.TorusGeometry(2.28, 0.12, 10, 32), steelMat);
  const coilMeshC = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.055, 8, 32), cyanCoilMat);
  magRingC.add(ringMeshC, coilMeshC);
  magRingC.rotation.set(-0.6, 0.8, 0);
  reactorGroup.add(magRingC);

  // Warm-cyan fusion reactor local point light illuminating surrounding rock & pipes
  const reactorPointLight = new THREE.PointLight('#5ed8ff', 14, 18, 1.5);
  reactorPointLight.position.set(0.6, 0.1, 0.6);
  reactorGroup.add(reactorPointLight);

  // =========================================================================
  // 3. LIQUID-METAL COOLANT PIPE NETWORK (液态金属冷却管网) & THERMAL PULSES
  // =========================================================================
  interface PulseNode {
    mesh: THREE.Mesh;
    curve: THREE.CatmullRomCurve3;
    offset: number;
  }
  const pulseNodes: PulseNode[] = [];
  const pipeCurves: Array<{ pts: [number, number, number][]; radius: number; mat: THREE.Material; hasPulse: boolean }> = [
    // Rightward coolant feeders into basalt heat sinks
    { pts: [[2.4, 1.3, 1.2], [4.6, 1.4, 1.6], [6.6, 0.8, 0.6], [8.8, -0.6, -1.2]], radius: 0.24, mat: steelMat, hasPulse: true },
    { pts: [[2.4, -1.2, 1.4], [4.8, -1.5, 2.2], [7.2, -1.9, 1.8], [9.8, -2.1, -0.5]], radius: 0.26, mat: copperPipeMat, hasPulse: true },
    // Front-left pipes feeding geothermal turbine bay
    { pts: [[-1.6, 1.1, 2.3], [-2.8, 1.1, 4.4], [-4.8, 0.3, 5.2], [-6.6, -0.5, 5.4]], radius: 0.25, mat: copperPipeMat, hasPulse: true },
    { pts: [[-1.2, -1.3, 2.5], [-2.5, -1.7, 4.6], [-4.6, -1.9, 5.6], [-6.6, -1.8, 5.8]], radius: 0.24, mat: steelMat, hasPulse: true },
    // High-pressure hazard yellow ore-slurry & cryogenic conduits
    { pts: [[1.6, 1.8, 2.4], [2.4, 0.6, 4.6], [3.6, -1.6, 5.4], [5.4, -2.5, 5.8]], radius: 0.21, mat: hazardPipeMat, hasPulse: true },
    { pts: [[-2.2, 1.8, -1.4], [-4.6, 0.8, -2.2], [-6.8, -0.8, -1.8]], radius: 0.24, mat: steelMat, hasPulse: false },
    // Overhead heavy ore crusher chute entering from surface intake
    { pts: [[-0.4, 2.8, 4.8], [-0.2, 1.7, 3.5], [0.0, 1.1, 2.2]], radius: 0.42, mat: darkSteelMat, hasPulse: false },
  ];

  const pulseRingGeo = new THREE.TorusGeometry(0.29, 0.075, 8, 16);
  pipeCurves.forEach((def, idx) => {
    const curve = new THREE.CatmullRomCurve3(def.pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, def.radius, 10, false), def.mat);
    tube.castShadow = true;
    reactorGroup.add(tube);

    if (def.hasPulse) {
      for (let k = 0; k < 2; k++) {
        const pulse = new THREE.Mesh(pulseRingGeo, idx % 2 === 0 ? cyanCoilMat : amberPulseMat);
        reactorGroup.add(pulse);
        pulseNodes.push({ mesh: pulse, curve, offset: (idx * 0.23 + k * 0.5) % 1 });
      }
    }
  });

  // =========================================================================
  // 4. GEOTHERMAL HEAT-EXCHANGER TURBINES (旋转地热涡轮机组)
  // =========================================================================
  const turbineRotors: THREE.Group[] = [];
  const turbinePlacements: Array<[number, number, number, number]> = [
    [-2.4, -1.1, 7.6, 0.25],
    [8.2, -1.1, -1.8, -Math.PI / 2 + 0.15],
  ];

  for (const [tx, ty, tz, rotY] of turbinePlacements) {
    const tg = new THREE.Group();
    tg.position.set(tx, ty, tz);
    tg.rotation.y = rotY;

    const housing = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.24, 2.1, 14), darkSteelMat);
    housing.rotation.z = Math.PI / 2;
    housing.castShadow = true;
    tg.add(housing);

    const flangeA = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.36, 0.24, 14), copperPipeMat);
    flangeA.rotation.z = Math.PI / 2;
    flangeA.position.x = -0.95;
    tg.add(flangeA);

    const flangeB = flangeA.clone();
    flangeB.position.x = 0.95;
    tg.add(flangeB);

    // Spinning copper-steel rotor fan exposed on outer face
    const rotor = new THREE.Group();
    rotor.position.x = 1.12;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.24, 10), amberPulseMat);
    hub.rotation.z = Math.PI / 2;
    rotor.add(hub);
    for (let b = 0; b < 6; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.22), copperPipeMat);
      const a = (b / 6) * Math.PI * 2;
      blade.position.set(0, Math.cos(a) * 0.48, Math.sin(a) * 0.48);
      blade.rotation.x = a;
      rotor.add(blade);
    }
    tg.add(rotor);
    turbineRotors.push(rotor);
    tierCrust.add(tg);
  }

  // =========================================================================
  // 5. 8 GIANT STRUCTURAL FOUNDATION PILINGS (巨型地基承重桩)
  //    Positioned along flanking perimeter so the central Fusion Core view is 100% unobstructed!
  // =========================================================================
  const pilingPositions: Array<[number, number]> = [
    [-2.4, 9.8],
    [9.8, -2.4],
    [10.8, 5.8],
    [-5.4, 9.2],
    [9.2, -5.4],
    [-8.6, 5.2],
    [-7.4, -7.4],
    [4.8, -7.8],
  ];
  const pilingGeo = new THREE.CylinderGeometry(0.58, 0.68, H, 10);
  const collarGeo = new THREE.CylinderGeometry(0.82, 0.82, 0.34, 10);
  for (const [px, pz] of pilingPositions) {
    const piling = new THREE.Mesh(pilingGeo, darkSteelMat);
    piling.position.set(px, Y_MID, pz);
    piling.castShadow = true;
    piling.receiveShadow = true;
    tierCrust.add(piling);

    for (const cy of [Y_MIN + 0.6, Y_MID, Y_MAX - 0.6]) {
      const collar = new THREE.Mesh(collarGeo, steelMat);
      collar.position.set(px, cy, pz);
      tierCrust.add(collar);
    }
  }

  // =========================================================================
  // 6. MID-SECTION SURFACE ELEVATOR SHAFT at (9.8, Y_MID, 2.2) — Right Flank!
  // =========================================================================
  const elevMid = new THREE.Group();
  elevMid.position.set(9.8, Y_MID, 2.2);

  // Translucent armored glass sleeve (NO transmission!)
  const shaftGlassMat = new THREE.MeshStandardMaterial({
    color: '#6ec8f0',
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    roughness: 0.25,
    metalness: 0.5,
  });
  const shaftTube = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, H, 16, 1, true), shaftGlassMat);
  elevMid.add(shaftTube);

  // 4 Armored external vertical structural guide rails
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2) + Math.PI / 4;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, H, 0.22), steelMat);
    rail.position.set(Math.cos(a) * 0.98, 0, Math.sin(a) * 0.98);
    rail.rotation.y = -a;
    elevMid.add(rail);
  }
  // Glowing elevation marker rings
  for (const ry of [-1.8, 0, 1.8]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.08, 8, 20), cyanCoilMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    elevMid.add(ring);
  }
  tierCrust.add(elevMid);

  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();

  const updateCrust = (time: number, dt: number, ignitionLevel: number, festivalMix: number) => {
    reactorCoreMat.uniforms.uTime.value = time;
    reactorCoreMat.uniforms.uIgnition.value = ignitionLevel;
    reactorCoreMat.uniforms.uFestival.value = festivalMix;

    const spinMul = 1.0 + ignitionLevel * 2.6;
    magRingA.rotation.y = time * 0.9 * spinMul;
    magRingA.rotation.x = Math.sin(time * 0.65) * 0.38;

    magRingB.rotation.z = -time * 1.15 * spinMul;
    magRingB.rotation.y = time * 0.55 * spinMul;

    magRingC.rotation.x = time * 1.45 * spinMul;
    magRingC.rotation.z = -time * 0.72 * spinMul;

    const pulseScale = 1.0 + 0.06 * Math.sin(time * 5.2) + ignitionLevel * 0.11;
    coreSphere.scale.setScalar(pulseScale);

    // Reactor dynamic light intensity
    reactorPointLight.intensity = 13 + ignitionLevel * 10 + Math.sin(time * 4.5) * 1.6;
    reactorPointLight.color
      .set('#58d6ff')
      .lerp(new THREE.Color('#ff8844'), festivalMix * 0.55);

    // Move thermal coolant collar rings cleanly oriented along conduits
    for (const pn of pulseNodes) {
      const u = (time * (0.28 + ignitionLevel * 0.34) + pn.offset) % 1.0;
      pn.curve.getPointAt(u, tmpPos);
      pn.curve.getTangentAt(u, tmpTan);
      pn.mesh.position.copy(tmpPos);
      pn.mesh.lookAt(tmpPos.x + tmpTan.x, tmpPos.y + tmpTan.y, tmpPos.z + tmpTan.z);
    }

    // Spin geothermal turbines
    for (const r of turbineRotors) {
      r.rotation.x += dt * (2.6 + ignitionLevel * 4.2);
    }
  };

  return {
    tierCrust,
    reactorCoreMat,
    reactorPointLight,
    updateCrust,
  };
}
