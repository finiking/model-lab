import * as THREE from 'three';
import type { CalloutSpec, ElevatorPod, StationModuleRig, StationRig } from './types';
import type { StationTextureLibrary } from './textures';
import {
  createMossEyeMaterial,
  createRadiatorMaterial,
  createThrusterPlumeMaterial,
} from './shaders';

/**
 * Helper to create a strut transform matrix from point A to point B with cross-section (thick, thick)
 */
function buildStrutMatrix(
  a: THREE.Vector3,
  b: THREE.Vector3,
  thickness: number
): THREE.Matrix4 {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.normalize()
  );
  const scale = new THREE.Vector3(thickness, len, thickness);
  return new THREE.Matrix4().compose(mid, quat, scale);
}

/**
 * Creates a sculpted parabolic magnetic-confinement fusion nozzle bell using LatheGeometry
 */
function createNozzleBellGeometry(
  throatR: number,
  exitR: number,
  length: number
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Slight throat pinch then graceful parabolic bell flare
    const r =
      t < 0.22
        ? THREE.MathUtils.lerp(throatR * 1.15, throatR * 0.85, t / 0.22)
        : THREE.MathUtils.lerp(throatR * 0.85, exitR, Math.pow((t - 0.22) / 0.78, 0.72));
    pts.push(new THREE.Vector2(r, -t * length));
  }
  const geo = new THREE.LatheGeometry(pts, 28);
  // Orient nozzle opening along -X
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildNavigatorStation(textures: StationTextureLibrary): StationRig {
  const root = new THREE.Group();
  root.name = 'NavigatorStationRoot';

  // Shared high-craft PBR materials
  const hullCeramicMat = new THREE.MeshStandardMaterial({
    color: 0xd0d6de,
    map: textures.hullCeramic.map,
    normalMap: textures.hullCeramic.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: textures.hullCeramic.roughnessMap,
    roughness: 0.72,
    metalness: 0.16,
  });

  const hullTrimLightMat = new THREE.MeshStandardMaterial({
    color: 0xc4ccd6,
    normalMap: textures.hullCeramic.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.62,
    metalness: 0.22,
  });

  const titaniumMat = new THREE.MeshStandardMaterial({
    map: textures.titaniumArmor.map,
    normalMap: textures.titaniumArmor.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: textures.titaniumArmor.roughnessMap,
    roughness: 0.48,
    metalness: 0.78,
  });

  const darkCarbonMat = new THREE.MeshStandardMaterial({
    color: 0x262d38,
    normalMap: textures.titaniumArmor.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.54,
    metalness: 0.68,
  });

  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x8994a4,
    roughness: 0.36,
    metalness: 0.86,
  });

  const kaptonMat = new THREE.MeshStandardMaterial({
    map: textures.kaptonFoil.map,
    normalMap: textures.kaptonFoil.normalMap,
    normalScale: new THREE.Vector2(1.65, 1.65),
    roughnessMap: textures.kaptonFoil.roughnessMap,
    roughness: 0.34,
    metalness: 0.94,
  });

  const solarMat = new THREE.MeshStandardMaterial({
    map: textures.solarPanel.map,
    normalMap: textures.solarPanel.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: textures.solarPanel.roughnessMap,
    roughness: 0.28,
    metalness: 0.58,
  });

  const habWindowMat = new THREE.MeshStandardMaterial({
    map: textures.habWindows.map,
    normalMap: textures.habWindows.normalMap,
    roughnessMap: textures.habWindows.roughnessMap,
    emissiveMap: textures.habWindows.emissiveMap,
    emissive: new THREE.Color('#ffbe6b'),
    emissiveIntensity: 1.55,
    roughness: 0.32,
    metalness: 0.25,
  });

  const cryoVaultMat = new THREE.MeshStandardMaterial({
    map: textures.cryoVault.map,
    normalMap: textures.cryoVault.normalMap,
    roughnessMap: textures.cryoVault.roughnessMap,
    emissiveMap: textures.cryoVault.emissiveMap,
    emissive: new THREE.Color('#6ee0ff'),
    emissiveIntensity: 1.35,
    roughness: 0.44,
    metalness: 0.42,
  });

  const uegcVermilionMat = new THREE.MeshStandardMaterial({
    color: 0xd44b24,
    roughness: 0.46,
    metalness: 0.22,
  });

  const cyanRailEmissive = new THREE.MeshBasicMaterial({ color: 0x5cd8ff });
  const warmCabinEmissive = new THREE.MeshBasicMaterial({ color: 0xffc778 });

  const strobeMaterials = {
    red: new THREE.MeshBasicMaterial({ color: 0xff3020 }),
    white: new THREE.MeshBasicMaterial({ color: 0xf4f8ff }),
    amber: new THREE.MeshBasicMaterial({ color: 0xffaa38 }),
    emergency: new THREE.MeshBasicMaterial({ color: 0xff2814 }),
  };

  const modules: Record<string, StationModuleRig> = {};
  const registerModule = (
    id: string,
    basePos: THREE.Vector3,
    explodeOffset: THREE.Vector3
  ): THREE.Group => {
    const g = new THREE.Group();
    g.name = `module_${id}`;
    g.position.copy(basePos);
    root.add(g);
    modules[id] = {
      id,
      group: g,
      basePosition: basePos.clone(),
      explodeOffset: explodeOffset.clone(),
    };
    return g;
  };

  // =========================================================================
  // 1. CENTRAL PRESSURIZED AXIAL SPINE & CRYO FUEL TANKS (X = -13.0 to +11.0)
  // =========================================================================
  const spineGroup = registerModule(
    'spine',
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, 0)
  );

  // Continuous central pressurized transfer tunnel (R = 0.76, strictly inside truss & ring bearings)
  const coreTubeGeo = new THREE.CylinderGeometry(0.76, 0.76, 24.4, 24, 1);
  coreTubeGeo.rotateZ(Math.PI / 2);
  const coreTube = new THREE.Mesh(coreTubeGeo, hullCeramicMat);
  coreTube.position.set(-0.9, 0, 0);
  coreTube.castShadow = true;
  coreTube.receiveShadow = true;
  spineGroup.add(coreTube);

  // Open titanium space-frame lattice truss built cleanly via InstancedMesh
  const trussMatrices: THREE.Matrix4[] = [];
  const halfW = 1.02; // max radial corner = 1.44 < 1.80 bearing inner clearance
  const xStart = -13.0;
  const xEnd = 11.0;
  const bayCount = 20;
  const bayLen = (xEnd - xStart) / bayCount;
  const corners = [
    [halfW, halfW],
    [-halfW, halfW],
    [-halfW, -halfW],
    [halfW, -halfW],
  ];

  // 4 full-length longitudinal chords
  for (const [cy, cz] of corners) {
    trussMatrices.push(
      buildStrutMatrix(
        new THREE.Vector3(xStart, cy, cz),
        new THREE.Vector3(xEnd, cy, cz),
        0.11
      )
    );
  }

  // Square ribs + diagonal X-bracing per bay
  for (let i = 0; i <= bayCount; i++) {
    const x = xStart + i * bayLen;
    for (let c = 0; c < 4; c++) {
      const [y0, z0] = corners[c];
      const [y1, z1] = corners[(c + 1) % 4];
      trussMatrices.push(
        buildStrutMatrix(new THREE.Vector3(x, y0, z0), new THREE.Vector3(x, y1, z1), 0.075)
      );
      if (i < bayCount) {
        const xn = x + bayLen;
        // Diagonal cross-bracing on each side face
        trussMatrices.push(
          buildStrutMatrix(new THREE.Vector3(x, y0, z0), new THREE.Vector3(xn, y1, z1), 0.055)
        );
        if (i % 2 === 0) {
          trussMatrices.push(
            buildStrutMatrix(new THREE.Vector3(x, y1, z1), new THREE.Vector3(xn, y0, z0), 0.055)
          );
        }
      }
    }
  }

  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const spineTrussInst = new THREE.InstancedMesh(unitBoxGeo, trussMat, trussMatrices.length);
  spineTrussInst.castShadow = true;
  spineTrussInst.receiveShadow = true;
  trussMatrices.forEach((m, idx) => spineTrussInst.setMatrixAt(idx, m));
  spineTrussInst.instanceMatrix.needsUpdate = true;
  spineGroup.add(spineTrussInst);

  // Stationary magnetic bearing sleeves seating Outer Ring (X = -3.6) and Inner Ring (X = +3.2)
  const makeBearingSleeve = (xPos: number, width: number, radius: number) => {
    const g = new THREE.Group();
    g.position.x = xPos;
    const drumGeo = new THREE.CylinderGeometry(radius, radius, width, 32);
    drumGeo.rotateZ(Math.PI / 2);
    const drum = new THREE.Mesh(drumGeo, titaniumMat);
    drum.castShadow = true;
    drum.receiveShadow = true;
    g.add(drum);

    // Dual illuminated cyan electromagnetic maglev guide bands
    for (const dx of [-width * 0.36, width * 0.36]) {
      const ringGeo = new THREE.TorusGeometry(radius + 0.02, 0.045, 10, 40);
      ringGeo.rotateY(Math.PI / 2);
      const ring = new THREE.Mesh(ringGeo, cyanRailEmissive);
      ring.position.x = dx;
      g.add(ring);
    }
    spineGroup.add(g);
  };
  makeBearingSleeve(-3.6, 3.55, 1.82);
  makeBearingSleeve(3.2, 2.55, 1.78);

  // Inter-Ring Ceramic Thermal Hull Drums & Whipple Armor Baffles (X = -1.6..+1.6 & +4.9..+6.6)
  const addArmoredDrum = (xPos: number, len: number, radius: number, withWhipple: boolean) => {
    const g = new THREE.Group();
    g.position.x = xPos;
    const cylGeo = new THREE.CylinderGeometry(radius, radius, len, 12);
    cylGeo.rotateZ(Math.PI / 2);
    const cyl = new THREE.Mesh(cylGeo, hullCeramicMat);
    cyl.castShadow = true;
    cyl.receiveShadow = true;
    g.add(cyl);

    // End titanium bulkheads
    for (const s of [-1, 1]) {
      const capGeo = new THREE.CylinderGeometry(radius + 0.14, radius + 0.14, 0.22, 12);
      capGeo.rotateZ(Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, titaniumMat);
      cap.position.x = s * (len * 0.5);
      g.add(cap);
    }

    if (withWhipple) {
      // 4 standoff Whipple micrometeoroid armor shield panels
      for (let k = 0; k < 4; k++) {
        const ang = k * (Math.PI / 2);
        const shield = new THREE.Mesh(
          new THREE.BoxGeometry(len * 0.84, 0.12, radius * 1.12),
          hullTrimLightMat
        );
        shield.position.set(0, Math.cos(ang) * (radius + 0.26), Math.sin(ang) * (radius + 0.26));
        shield.rotation.x = -ang;
        shield.castShadow = true;
        shield.receiveShadow = true;
        g.add(shield);
      }
    }
    spineGroup.add(g);
  };

  addArmoredDrum(5.75, 1.65, 1.72, true);
  addArmoredDrum(-0.05, 0.85, 1.55, false);

  // Gold-Foil Kapton MLI Cryogenic Fuel Sphere Clusters nestled in titanium cradles
  const tankSphereGeo = new THREE.SphereGeometry(0.68, 24, 18);
  const tankBandGeo = new THREE.TorusGeometry(0.69, 0.045, 8, 24);
  const fuelBayXs = [-1.02, 0.96, -6.4];
  const tankAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];

  for (const bx of fuelBayXs) {
    // Structural octagonal tank cradle frame
    const cradleGeo = new THREE.TorusGeometry(1.75, 0.08, 8, 16);
    cradleGeo.rotateY(Math.PI / 2);
    const cradle1 = new THREE.Mesh(cradleGeo, titaniumMat);
    cradle1.position.x = bx - 0.36;
    spineGroup.add(cradle1);
    const cradle2 = new THREE.Mesh(cradleGeo, titaniumMat);
    cradle2.position.x = bx + 0.36;
    spineGroup.add(cradle2);

    for (const ang of tankAngles) {
      const rOrbit = 1.64;
      const ty = Math.cos(ang) * rOrbit;
      const tz = Math.sin(ang) * rOrbit;
      const tank = new THREE.Mesh(tankSphereGeo, kaptonMat);
      tank.position.set(bx, ty, tz);
      tank.castShadow = true;
      tank.receiveShadow = true;
      spineGroup.add(tank);

      const band = new THREE.Mesh(tankBandGeo, titaniumMat);
      band.position.set(bx, ty, tz);
      band.rotation.y = Math.PI / 2;
      spineGroup.add(band);
    }
  }

  // =========================================================================
  // 2. OUTER HABITATION GRAVITY MEGARING (R = 11.5, X = -3.6)
  // =========================================================================
  const outerRingModule = registerModule(
    'outerRing',
    new THREE.Vector3(-3.6, 0, 0),
    new THREE.Vector3(-0.6, 1.2, -2.6)
  );
  const outerRingRotating = new THREE.Group();
  outerRingRotating.name = 'outerRingRotating';
  outerRingModule.add(outerRingRotating);

  const OUTER_R = 11.5;
  const OUTER_BAYS = 36;

  // Rotating central bearing hub (R = 2.02..2.58, cleanly clearing stationary R = 1.82!)
  const outerHubGeo = new THREE.CylinderGeometry(2.55, 2.55, 2.85, 36, 1, true);
  outerHubGeo.rotateZ(Math.PI / 2);
  const outerHubOuter = new THREE.Mesh(outerHubGeo, hullCeramicMat);
  outerHubOuter.castShadow = true;
  outerHubOuter.receiveShadow = true;
  outerRingRotating.add(outerHubOuter);

  for (const dx of [-1.42, 1.42]) {
    const flange = new THREE.Mesh(
      new THREE.RingGeometry(2.02, 2.64, 36),
      titaniumMat
    );
    flange.rotation.y = dx > 0 ? Math.PI / 2 : -Math.PI / 2;
    flange.position.x = dx;
    outerRingRotating.add(flange);
  }

  // Main continuous outer armored habitation ring hull (36 arc-uniform segments)
  const outerArmorShellGeo = new THREE.CylinderGeometry(
    OUTER_R + 0.78,
    OUTER_R + 0.78,
    3.1,
    OUTER_BAYS,
    1,
    true
  );
  outerArmorShellGeo.rotateZ(Math.PI / 2);
  const outerArmorShell = new THREE.Mesh(outerArmorShellGeo, hullCeramicMat);
  outerArmorShell.castShadow = true;
  outerArmorShell.receiveShadow = true;
  outerRingRotating.add(outerArmorShell);

  // Inner curved observation & civic corridor window belt (facing inward, R = 10.42)
  const innerWindowCylGeo = new THREE.CylinderGeometry(
    OUTER_R - 1.08,
    OUTER_R - 1.08,
    2.25,
    72,
    1,
    true
  );
  innerWindowCylGeo.rotateZ(Math.PI / 2);
  const innerWindowMat = habWindowMat.clone();
  innerWindowMat.side = THREE.BackSide;
  const innerWindowCyl = new THREE.Mesh(innerWindowCylGeo, innerWindowMat);
  outerRingRotating.add(innerWindowCyl);

  // Fore (+X) and Aft (-X) beveled panoramic observation galleries + ceramic armored sidewalls!
  for (const side of [-1, 1]) {
    // Outer white ceramic sloped shoulder
    const shoulderGeo = new THREE.CylinderGeometry(
      OUTER_R + 0.78,
      OUTER_R + 0.25,
      0.55,
      OUTER_BAYS,
      1,
      true
    );
    shoulderGeo.rotateZ(side > 0 ? Math.PI / 2 : -Math.PI / 2);
    const shoulder = new THREE.Mesh(shoulderGeo, hullCeramicMat);
    shoulder.position.x = side * 1.42;
    outerRingRotating.add(shoulder);

    // Angled glowing civic observation window gallery facing fore/aft so 3/4 views sparkle!
    const galleryGeo = new THREE.CylinderGeometry(
      OUTER_R + 0.18,
      OUTER_R - 0.68,
      0.56,
      72,
      1,
      true
    );
    galleryGeo.rotateZ(side > 0 ? Math.PI / 2 : -Math.PI / 2);
    const gallery = new THREE.Mesh(galleryGeo, habWindowMat);
    gallery.position.x = side * 1.36;
    outerRingRotating.add(gallery);

    // Inner titanium structural rim collar closing the torus profile cleanly
    const rimCap = new THREE.Mesh(
      new THREE.RingGeometry(OUTER_R - 1.09, OUTER_R - 0.64, OUTER_BAYS),
      titaniumMat
    );
    rimCap.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    rimCap.position.x = side * 1.12;
    outerRingRotating.add(rimCap);
  }

  // 36 heavy external structural bulkhead C-ribs, catwalks, radiator vents, antenna spires & strobes
  const ribGeo = new THREE.BoxGeometry(3.46, 2.25, 0.24);
  const ribInst = new THREE.InstancedMesh(ribGeo, titaniumMat, OUTER_BAYS);
  ribInst.castShadow = true;
  ribInst.receiveShadow = true;

  const bayPodGeo = new THREE.BoxGeometry(2.45, 0.36, 1.55);
  const bayPodInst = new THREE.InstancedMesh(bayPodGeo, hullTrimLightMat, OUTER_BAYS);
  bayPodInst.castShadow = true;

  const louverGeo = new THREE.BoxGeometry(1.75, 0.22, 0.85);
  const louverInst = new THREE.InstancedMesh(louverGeo, darkCarbonMat, OUTER_BAYS);

  const spireGeo = new THREE.CylinderGeometry(0.025, 0.06, 1.15, 6);
  const spireInst = new THREE.InstancedMesh(spireGeo, trussMat, OUTER_BAYS / 2);

  const strobeGeo = new THREE.SphereGeometry(0.11, 8, 8);
  const redStrobeInst = new THREE.InstancedMesh(strobeGeo, strobeMaterials.red, OUTER_BAYS / 2);
  const whiteStrobeInst = new THREE.InstancedMesh(strobeGeo, strobeMaterials.white, OUTER_BAYS / 2);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < OUTER_BAYS; i++) {
    const ang = (i / OUTER_BAYS) * Math.PI * 2;
    const ny = Math.cos(ang);
    const nz = Math.sin(ang);

    // Heavy bulkhead rib every 10°
    dummy.position.set(0, ny * (OUTER_R - 0.02), nz * (OUTER_R - 0.02));
    dummy.rotation.set(ang, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ribInst.setMatrixAt(i, dummy.matrix);

    // Raised armored exterior module ridge between ribs
    const midAng = ((i + 0.5) / OUTER_BAYS) * Math.PI * 2;
    const my = Math.cos(midAng);
    const mz = Math.sin(midAng);
    dummy.position.set(0, my * (OUTER_R + 0.86), mz * (OUTER_R + 0.86));
    dummy.rotation.set(midAng, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bayPodInst.setMatrixAt(i, dummy.matrix);

    // Recessed radiator louver pack alternating fore/aft
    dummy.position.set(i % 2 === 0 ? 1.48 : -1.48, my * (OUTER_R + 0.45), mz * (OUTER_R + 0.45));
    dummy.rotation.set(midAng, 0, 0);
    dummy.updateMatrix();
    louverInst.setMatrixAt(i, dummy.matrix);

    // Antenna spires & perimeter aviation strobes on alternating bays
    if (i % 2 === 0) {
      const idx = i / 2;
      dummy.position.set(0, ny * (OUTER_R + 1.42), nz * (OUTER_R + 1.42));
      dummy.rotation.set(ang, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      spireInst.setMatrixAt(idx, dummy.matrix);

      // Red strobe on forward outer shoulder
      dummy.position.set(1.56, ny * (OUTER_R + 0.92), nz * (OUTER_R + 0.92));
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      redStrobeInst.setMatrixAt(idx, dummy.matrix);

      // White strobe on aft outer shoulder
      dummy.position.set(-1.56, my * (OUTER_R + 0.92), mz * (OUTER_R + 0.92));
      dummy.updateMatrix();
      whiteStrobeInst.setMatrixAt(idx, dummy.matrix);
    }
  }
  ribInst.instanceMatrix.needsUpdate = true;
  bayPodInst.instanceMatrix.needsUpdate = true;
  louverInst.instanceMatrix.needsUpdate = true;
  spireInst.instanceMatrix.needsUpdate = true;
  redStrobeInst.instanceMatrix.needsUpdate = true;
  whiteStrobeInst.instanceMatrix.needsUpdate = true;
  outerRingRotating.add(
    ribInst,
    bayPodInst,
    louverInst,
    spireInst,
    redStrobeInst,
    whiteStrobeInst
  );

  // Exterior twin maintenance catwalk rings around fore/aft outer shoulders
  for (const sx of [-1.62, 1.62]) {
    const catwalkGeo = new THREE.TorusGeometry(OUTER_R + 0.72, 0.065, 8, 72);
    catwalkGeo.rotateY(Math.PI / 2);
    const catwalk = new THREE.Mesh(catwalkGeo, trussMat);
    catwalk.position.x = sx;
    outerRingRotating.add(catwalk);
  }

  // 6 Heavy Armored Radial Spoke Elevator Shafts + Animated Illuminated Transit Pods
  const elevatorPods: ElevatorPod[] = [];
  const spokeCount = 6;
  const spokeRStart = 2.45;
  const spokeREnd = OUTER_R - 0.98;
  const spokeLen = spokeREnd - spokeRStart;
  const spokeMidR = (spokeRStart + spokeREnd) * 0.5;

  for (let s = 0; s < spokeCount; s++) {
    const ang = (s / spokeCount) * Math.PI * 2;
    const spokeGroup = new THREE.Group();
    spokeGroup.rotation.x = ang;

    // Twin armored elevator shaft tubes (fore & aft)
    for (const sx of [-0.46, 0.46]) {
      const shaft = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, spokeLen, 0.52),
        hullCeramicMat
      );
      shaft.position.set(sx, spokeMidR, 0);
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      spokeGroup.add(shaft);
    }

    // Center open titanium truss cross-rungs & illuminated guide rail
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, spokeLen, 0.08),
      cyanRailEmissive
    );
    rail.position.set(0, spokeMidR, 0.34);
    spokeGroup.add(rail);

    for (let r = spokeRStart + 0.6; r < spokeREnd - 0.4; r += 0.95) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.14, 0.66), titaniumMat);
      rung.position.set(0, r, 0);
      spokeGroup.add(rung);
    }

    // Animated Illuminated Elevator Transit Pod gliding along this radial spoke
    const pod = new THREE.Group();
    const podBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.92, 0.46), hullTrimLightMat);
    const podBand = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.48), uegcVermilionMat);
    const podWin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.50), warmCabinEmissive);
    pod.add(podBody, podBand, podWin);
    pod.position.set(0, spokeMidR, 0.46);
    spokeGroup.add(pod);

    elevatorPods.push({
      mesh: pod,
      spokeAngle: ang,
      phase: (s / spokeCount) * Math.PI * 2,
      speed: 0.42 + (s % 2) * 0.09,
      minRadius: spokeRStart + 0.75,
      maxRadius: spokeREnd - 0.85,
    });

    outerRingRotating.add(spokeGroup);
  }

  // =========================================================================
  // 3. INNER COUNTER-ROTATING CRYO-SLEEP & ARK RING (R = 7.2, X = +3.2)
  // =========================================================================
  const innerRingModule = registerModule(
    'innerRing',
    new THREE.Vector3(3.2, 0, 0),
    new THREE.Vector3(1.2, -1.8, 2.6)
  );
  const innerRingRotating = new THREE.Group();
  innerRingRotating.name = 'innerRingRotating';
  innerRingModule.add(innerRingRotating);

  const INNER_R = 7.2;
  const INNER_BAYS = 24;

  // Inner rotating hub collar (R = 1.98..2.42, cleanly clearing stationary R = 1.78!)
  const innerHubGeo = new THREE.CylinderGeometry(2.38, 2.38, 2.2, 32, 1, true);
  innerHubGeo.rotateZ(Math.PI / 2);
  const innerHub = new THREE.Mesh(innerHubGeo, titaniumMat);
  innerHub.castShadow = true;
  innerRingRotating.add(innerHub);

  // Continuous inner cryo structural core torus shell
  const cryoCoreGeo = new THREE.CylinderGeometry(
    INNER_R + 0.42,
    INNER_R + 0.42,
    2.1,
    INNER_BAYS,
    1,
    true
  );
  cryoCoreGeo.rotateZ(Math.PI / 2);
  const cryoCore = new THREE.Mesh(cryoCoreGeo, cryoVaultMat);
  cryoCore.castShadow = true;
  cryoCore.receiveShadow = true;
  innerRingRotating.add(cryoCore);

  const cryoInnerGeo = new THREE.CylinderGeometry(
    INNER_R - 0.72,
    INNER_R - 0.72,
    1.85,
    INNER_BAYS,
    1,
    true
  );
  cryoInnerGeo.rotateZ(Math.PI / 2);
  const cryoInnerMat = cryoVaultMat.clone();
  cryoInnerMat.side = THREE.BackSide;
  innerRingRotating.add(new THREE.Mesh(cryoInnerGeo, cryoInnerMat));

  // Close fore & aft faces of Inner Cryo Ring cleanly
  for (const s of [-1, 1]) {
    const faceRing = new THREE.Mesh(
      new THREE.RingGeometry(INNER_R - 0.73, INNER_R + 0.43, INNER_BAYS),
      cryoVaultMat
    );
    faceRing.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    faceRing.position.x = s * 1.04;
    innerRingRotating.add(faceRing);

    // Outer ice-blue cryogenic telemetry ring strip
    const iceStripGeo = new THREE.TorusGeometry(INNER_R + 0.12, 0.05, 8, 48);
    iceStripGeo.rotateY(Math.PI / 2);
    const iceStrip = new THREE.Mesh(iceStripGeo, cyanRailEmissive);
    iceStrip.position.x = s * 1.07;
    innerRingRotating.add(iceStrip);
  }

  // 24 Modular Cryo-Hibernation Vault Bays & Titanium Rib Bulkheads
  const vaultPodGeo = new THREE.BoxGeometry(1.75, 0.54, 1.45);
  const vaultPodInst = new THREE.InstancedMesh(vaultPodGeo, cryoVaultMat, INNER_BAYS);
  vaultPodInst.castShadow = true;
  const innerRibGeo = new THREE.BoxGeometry(2.38, 1.45, 0.20);
  const innerRibInst = new THREE.InstancedMesh(innerRibGeo, titaniumMat, INNER_BAYS);

  for (let i = 0; i < INNER_BAYS; i++) {
    const ang = (i / INNER_BAYS) * Math.PI * 2;
    const ny = Math.cos(ang);
    const nz = Math.sin(ang);

    dummy.position.set(0, ny * (INNER_R - 0.08), nz * (INNER_R - 0.08));
    dummy.rotation.set(ang, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    innerRibInst.setMatrixAt(i, dummy.matrix);

    const midAng = ((i + 0.5) / INNER_BAYS) * Math.PI * 2;
    dummy.position.set(
      0,
      Math.cos(midAng) * (INNER_R + 0.55),
      Math.sin(midAng) * (INNER_R + 0.55)
    );
    dummy.rotation.set(midAng, 0, 0);
    dummy.updateMatrix();
    vaultPodInst.setMatrixAt(i, dummy.matrix);
  }
  vaultPodInst.instanceMatrix.needsUpdate = true;
  innerRibInst.instanceMatrix.needsUpdate = true;
  innerRingRotating.add(vaultPodInst, innerRibInst);

  // 4 Reinforced Radial Structural Spokes for Inner Cryo Ring
  const innerSpokeR0 = 2.3;
  const innerSpokeR1 = INNER_R - 0.68;
  const innerSpokeLen = innerSpokeR1 - innerSpokeR0;
  const innerSpokeMid = (innerSpokeR0 + innerSpokeR1) * 0.5;
  for (let s = 0; s < 4; s++) {
    const ang = (s / 4) * Math.PI * 2 + Math.PI / 4;
    const sg = new THREE.Group();
    sg.rotation.x = ang;
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, innerSpokeLen, 12),
      hullCeramicMat
    );
    core.position.y = innerSpokeMid;
    core.castShadow = true;
    sg.add(core);

    const ribA = new THREE.Mesh(new THREE.BoxGeometry(0.92, innerSpokeLen, 0.14), titaniumMat);
    ribA.position.set(0, innerSpokeMid, 0.28);
    const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.92, innerSpokeLen, 0.14), titaniumMat);
    ribB.position.set(0, innerSpokeMid, -0.28);
    sg.add(ribA, ribB);
    innerRingRotating.add(sg);
  }

  // =========================================================================
  // 4. 4-WAY HEAVY DOCKING CROSS-HUB (X = +8.8, span +6.9..+10.7)
  // =========================================================================
  const dockingModule = registerModule(
    'dockingHub',
    new THREE.Vector3(8.8, 0, 0),
    new THREE.Vector3(3.0, 2.6, 0)
  );

  const hubCoreGeo = new THREE.CylinderGeometry(2.15, 2.15, 3.3, 8);
  hubCoreGeo.rotateZ(Math.PI / 2);
  const hubCore = new THREE.Mesh(hubCoreGeo, hullCeramicMat);
  hubCore.castShadow = true;
  hubCore.receiveShadow = true;
  dockingModule.add(hubCore);

  // Heavy axial end collars
  for (const dx of [-1.72, 1.72]) {
    const cGeo = new THREE.CylinderGeometry(2.3, 2.3, 0.32, 8);
    cGeo.rotateZ(Math.PI / 2);
    const c = new THREE.Mesh(cGeo, titaniumMat);
    c.position.x = dx;
    dockingModule.add(c);
  }

  // 4 Orthogonal Docking Arms (+Y, -Y, +Z, -Z) with collars, gantries, beacons & ISO cargo racks
  const cargoColors = [0xd44b24, 0x4b5a6e, 0xd8dfe8, 0xc78d3a];
  const cargoMats = cargoColors.map(
    (col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.58, metalness: 0.25 })
  );

  for (let a = 0; a < 4; a++) {
    const ang = a * (Math.PI / 2);
    const arm = new THREE.Group();
    arm.rotation.x = ang;

    // Pressurized docking arm tunnel
    const armTunnel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.86, 1.02, 3.6, 16),
      hullCeramicMat
    );
    armTunnel.position.y = 3.7;
    armTunnel.castShadow = true;
    armTunnel.receiveShadow = true;
    arm.add(armTunnel);

    // Open umbilical gantry rails flanking tunnel
    for (const gx of [-1.05, 1.05]) {
      const gantry = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.5, 0.14), trussMat);
      gantry.position.set(gx, 3.7, 0);
      arm.add(gantry);
    }

    // Heavy illuminated circular docking collar at arm tip (R = 5.65)
    const collarRing = new THREE.Mesh(
      new THREE.CylinderGeometry(1.22, 1.08, 0.45, 24),
      titaniumMat
    );
    collarRing.position.y = 5.65;
    arm.add(collarRing);

    const lightCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.06, 8, 28),
      cyanRailEmissive
    );
    lightCollar.rotation.x = Math.PI / 2;
    lightCollar.position.y = 5.9;
    arm.add(lightCollar);

    // 4 amber approach alignment beacons around docking collar
    for (let b = 0; b < 4; b++) {
      const bang = b * (Math.PI / 2) + Math.PI / 4;
      const beacon = new THREE.Mesh(strobeGeo, strobeMaterials.amber);
      beacon.position.set(Math.cos(bang) * 1.18, 5.88, Math.sin(bang) * 1.18);
      arm.add(beacon);
    }

    // Zero-G orbital cargo container rack clipped to arm side
    const rack = new THREE.Group();
    rack.position.set(0, 3.45, 1.28);
    for (let k = 0; k < 4; k++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.62, 0.56),
        cargoMats[(a + k) % cargoMats.length]
      );
      box.position.set((k % 2 === 0 ? -0.44 : 0.44), k < 2 ? -0.4 : 0.4, 0);
      box.castShadow = true;
      rack.add(box);
    }
    arm.add(rack);

    dockingModule.add(arm);
  }

  // =========================================================================
  // 5. FORWARD COMMAND BRIDGE & MOSS (550W) OPTICAL CORE (X = +11.0..+17.4)
  // =========================================================================
  const commandModule = registerModule(
    'command',
    new THREE.Vector3(13.8, 0, 0),
    new THREE.Vector3(5.2, 0.4, 0)
  );

  // Main stepped octagonal armored command hull prow
  const cmdRearGeo = new THREE.CylinderGeometry(2.32, 2.48, 2.6, 8);
  cmdRearGeo.rotateZ(Math.PI / 2);
  const cmdRear = new THREE.Mesh(cmdRearGeo, hullCeramicMat);
  cmdRear.position.x = -1.3;
  cmdRear.castShadow = true;
  cmdRear.receiveShadow = true;
  commandModule.add(cmdRear);

  const cmdNoseGeo = new THREE.CylinderGeometry(1.52, 2.28, 2.55, 8);
  cmdNoseGeo.rotateZ(Math.PI / 2);
  const cmdNose = new THREE.Mesh(cmdNoseGeo, hullCeramicMat);
  cmdNose.position.x = 1.22;
  cmdNose.castShadow = true;
  cmdNose.receiveShadow = true;
  commandModule.add(cmdNose);

  // Armored dark titanium nose cap + Whipple prow skirts
  const noseCapGeo = new THREE.CylinderGeometry(0.95, 1.52, 0.9, 8);
  noseCapGeo.rotateZ(Math.PI / 2);
  const noseCap = new THREE.Mesh(noseCapGeo, titaniumMat);
  noseCap.position.x = 2.85;
  commandModule.add(noseCap);

  // UEGC vermilion command nose identification band
  const noseStripeGeo = new THREE.CylinderGeometry(2.04, 2.16, 0.34, 8);
  noseStripeGeo.rotateZ(Math.PI / 2);
  const noseStripe = new THREE.Mesh(noseStripeGeo, uegcVermilionMat);
  noseStripe.position.x = 0.25;
  commandModule.add(noseStripe);

  // Dorsal armored hexagonal Command Cupola Bridge with recessed panoramic slit windows
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(-0.35, 2.15, 0);
  const bridgeBase = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.92, 2.25), titaniumMat);
  bridgeBase.castShadow = true;
  const bridgeRoof = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.42, 2.05), hullCeramicMat);
  bridgeRoof.position.y = 0.62;
  const bridgeWindows = new THREE.Mesh(
    new THREE.BoxGeometry(2.68, 0.28, 2.12),
    warmCabinEmissive
  );
  bridgeWindows.position.y = 0.28;
  // Emergency alert strobe bar on bridge crown
  const bridgeAlertBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.12, 1.35),
    strobeMaterials.emergency
  );
  bridgeAlertBar.position.set(0.4, 0.88, 0);
  bridgeGroup.add(bridgeBase, bridgeRoof, bridgeWindows, bridgeAlertBar);
  commandModule.add(bridgeGroup);

  // Forward telemetry bowsprit mast & phased-array radar dish
  const mastBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 3.2, 8), trussMat);
  mastBeam.rotation.z = -Math.PI / 2;
  mastBeam.position.x = 4.65;
  commandModule.add(mastBeam);

  const dishGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.05, 0),
      new THREE.Vector2(0.45, 0.08),
      new THREE.Vector2(0.88, 0.28),
      new THREE.Vector2(1.02, 0.38),
    ],
    24
  );
  dishGeo.rotateZ(-Math.PI / 2);
  const radarDish = new THREE.Mesh(dishGeo, hullTrimLightMat);
  radarDish.position.set(2.35, -1.65, -1.15);
  radarDish.rotation.set(0.25, -0.35, 0.15);
  commandModule.add(radarDish);

  // ICONIC MOSS (550W) OPTICAL CORE BAY (Prominent starboard-forward armored optical turret!)
  const mossEyeMat = createMossEyeMaterial();
  const mossTurret = new THREE.Group();
  mossTurret.name = 'MOSS_550W_Turret';
  // Mounted cleanly proud of the forward-starboard command cheek with zero hull clipping!
  mossTurret.position.set(0.62, 0.08, 2.18);
  mossTurret.rotation.set(0, 0.34, 0);

  // Armored mounting plinth joining turret cleanly into the octagonal command hull
  const mossPlinth = new THREE.Mesh(
    new THREE.BoxGeometry(1.95, 1.95, 0.95),
    darkCarbonMat
  );
  mossPlinth.position.z = -0.58;
  mossTurret.add(mossPlinth);

  // Armored outer shroud housing
  const mossHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(1.16, 1.28, 0.82, 32),
    titaniumMat
  );
  mossHousing.rotation.x = Math.PI / 2;
  mossHousing.castShadow = true;
  mossTurret.add(mossHousing);

  // Machined bezel plate mapped with engraved '550W // MOSS' dial texture
  const bezelPlateMat = new THREE.MeshStandardMaterial({
    map: textures.mossBezel,
    roughness: 0.35,
    metalness: 0.75,
  });
  const bezelPlate = new THREE.Mesh(new THREE.CircleGeometry(1.12, 32), bezelPlateMat);
  bezelPlate.position.z = 0.42;
  mossTurret.add(bezelPlate);

  // 3 Concentric stepped titanium iris baffle rings around the crimson aperture
  const irisSpecs = [
    { r: 0.94, tube: 0.065, z: 0.45 },
    { r: 0.76, tube: 0.055, z: 0.48 },
    { r: 0.62, tube: 0.045, z: 0.50 },
  ];
  for (const spec of irisSpecs) {
    const iris = new THREE.Mesh(
      new THREE.TorusGeometry(spec.r, spec.tube, 12, 36),
      darkCarbonMat
    );
    iris.position.z = spec.z;
    mossTurret.add(iris);
  }

  // Curved crimson-vermilion single-lens aperture dome (exact planar local-space XY iris!)
  const mossLensGeo = new THREE.SphereGeometry(0.58, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.46);
  mossLensGeo.rotateX(Math.PI / 2);
  const mossLens = new THREE.Mesh(mossLensGeo, mossEyeMat);
  mossLens.position.z = 0.24;
  mossTurret.add(mossLens);

  // 12 precision micro-telemetry LEDs around the MOSS iris bezel
  const ledGeo = new THREE.SphereGeometry(0.036, 6, 6);
  for (let l = 0; l < 12; l++) {
    const lang = (l / 12) * Math.PI * 2;
    const ledMat =
      l % 3 === 0
        ? strobeMaterials.red
        : l % 3 === 1
        ? strobeMaterials.amber
        : strobeMaterials.white;
    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set(Math.cos(lang) * 1.03, Math.sin(lang) * 1.03, 0.44);
    mossTurret.add(led);
  }

  // Local subtle crimson optical spill light illuminating the brushed titanium iris rings
  const mossPointLight = new THREE.PointLight(0xff2c16, 2.2, 5.5, 2.0);
  mossPointLight.position.set(0, 0, 0.96);
  mossTurret.add(mossPointLight);

  commandModule.add(mossTurret);

  // Secondary forward nose-tip MOSS optical sensor aperture
  const noseEye = new THREE.Mesh(new THREE.CircleGeometry(0.48, 24), mossEyeMat);
  noseEye.rotation.y = Math.PI / 2;
  noseEye.position.set(3.32, 0, 0);
  commandModule.add(noseEye);

  // =========================================================================
  // 6. 8 MASSIVE ARTICULATED SOLAR ARRAY WINGS (X = -8.4 & -11.4)
  // =========================================================================
  const solarModule = registerModule(
    'solarWings',
    new THREE.Vector3(-9.9, 0, 0),
    new THREE.Vector3(-2.0, 3.0, 0)
  );

  // Spine collar mounts for the two solar array stations (local X = +1.5 & -1.5 -> world -8.4 & -11.4)
  for (const sx of [-1.5, 1.5]) {
    const collarGeo = new THREE.CylinderGeometry(1.98, 1.98, 1.45, 12);
    collarGeo.rotateZ(Math.PI / 2);
    const collar = new THREE.Mesh(collarGeo, titaniumMat);
    collar.position.x = sx;
    collar.castShadow = true;
    solarModule.add(collar);
  }

  const solarPortGroup = new THREE.Group();
  const solarStarboardGroup = new THREE.Group();
  solarModule.add(solarPortGroup, solarStarboardGroup);

  const solarPanels: THREE.Object3D[] = [];
  const wingLen = 13.4;

  const buildSolarWing = (
    parent: THREE.Group,
    localX: number,
    zSign: 1 | -1,
    dihedralDeg: number
  ) => {
    const wingRoot = new THREE.Group();
    wingRoot.position.set(localX, 0, zSign * 1.92);
    // Clean V-dihedral separation (+22° / -22°) so upper & lower pairs never clip!
    wingRoot.rotation.x = zSign * THREE.MathUtils.degToRad(dihedralDeg);

    // Rotary beta-gimbal actuator drum
    const gimbal = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.9, 12), titaniumMat);
    gimbal.rotation.x = Math.PI / 2;
    gimbal.position.z = zSign * 0.45;
    wingRoot.add(gimbal);

    // Pitchable solar blanket sub-group (slow solar tracking oscillation)
    const tracker = new THREE.Group();
    tracker.position.z = zSign * 0.9;
    // Slight sun-facing tilt so harsh sunlight flashes realistically across cells
    tracker.rotation.z = zSign * 0.14;

    // Central titanium skeletal mast boom
    const mast = new THREE.Mesh(
      new THREE.BoxGeometry(0.20, 0.18, wingLen),
      trussMat
    );
    mast.position.z = zSign * (wingLen * 0.5);
    tracker.add(mast);

    // Dual parallel photovoltaic silicon blankets flanking the central mast
    for (const bx of [-0.56, 0.56]) {
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.055, wingLen - 0.5),
        solarMat
      );
      panel.position.set(bx, 0, zSign * (wingLen * 0.5 + 0.1));
      panel.castShadow = true;
      panel.receiveShadow = true;
      tracker.add(panel);
    }

    // 7 cross-spreader titanium stiffener bars along the wing span
    for (let k = 0; k <= 6; k++) {
      const zOff = zSign * (0.6 + (k / 6) * (wingLen - 0.8));
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.11, 0.11), titaniumMat);
      bar.position.z = zOff;
      tracker.add(bar);
    }

    // Wing-tip navigation strobe
    const tipStrobe = new THREE.Mesh(
      strobeGeo,
      zSign > 0 ? strobeMaterials.white : strobeMaterials.red
    );
    tipStrobe.position.set(0, 0, zSign * (wingLen + 0.18));
    tracker.add(tipStrobe);

    wingRoot.add(tracker);
    parent.add(wingRoot);
    solarPanels.push(tracker);
  };

  // 4 pairs = 8 massive articulated wings
  for (const sx of [-1.5, 1.5]) {
    buildSolarWing(solarStarboardGroup, sx, 1, 22);
    buildSolarWing(solarStarboardGroup, sx, 1, -22);
    buildSolarWing(solarPortGroup, sx, -1, 22);
    buildSolarWing(solarPortGroup, sx, -1, -22);
  }

  // =========================================================================
  // 7. MOLTEN-SALT THERMAL RADIATOR WING BANK (X = -13.1..-15.6)
  // =========================================================================
  const radiatorModule = registerModule(
    'radiators',
    new THREE.Vector3(-14.35, 0, 0),
    new THREE.Vector3(-4.0, -2.8, 0)
  );

  const { material: radiatorMat, uniforms: radiatorUniforms } = createRadiatorMaterial(
    textures.radiatorFins.map,
    textures.radiatorFins.normalMap,
    textures.radiatorFins.roughnessMap,
    textures.radiatorFins.emissiveMap!
  );

  // Armored reactor coolant manifold drum
  const radHubGeo = new THREE.CylinderGeometry(2.18, 2.26, 2.5, 12);
  radHubGeo.rotateZ(Math.PI / 2);
  const radHub = new THREE.Mesh(radHubGeo, darkCarbonMat);
  radHub.castShadow = true;
  radiatorModule.add(radHub);

  // 6 Radial Glowing Molten-Salt Radiator Wings (spaced every 60°)
  const radFinSpan = 6.9;
  for (let f = 0; f < 6; f++) {
    const ang = (f / 6) * Math.PI * 2 + Math.PI / 6;
    const finGroup = new THREE.Group();
    finGroup.rotation.x = ang;

    // Glowing heat-rejection fin panel (UV X maps from root -> tip for molten orange -> cherry crimson!)
    const finGeo = new THREE.BoxGeometry(2.22, radFinSpan, 0.085);
    // Rotate UVs? BoxGeometry side faces map nicely; orient fin so molten root sits near hub
    const finPanel = new THREE.Mesh(finGeo, radiatorMat);
    finPanel.position.y = 2.28 + radFinSpan * 0.5;
    finPanel.castShadow = true;
    finGroup.add(finPanel);

    // Dark carbon-titanium edge trusses & central coolant boom
    for (const ex of [-1.15, 0, 1.15]) {
      const edge = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, radFinSpan + 0.2, 0.16),
        titaniumMat
      );
      edge.position.set(ex, 2.25 + radFinSpan * 0.5, 0);
      finGroup.add(edge);
    }

    radiatorModule.add(finGroup);
  }

  // =========================================================================
  // 8. AFT FUSION PROPULSION CLUSTER (X = -15.6..-18.6)
  // =========================================================================
  const thrusterModule = registerModule(
    'thrusters',
    new THREE.Vector3(-16.9, 0, 0),
    new THREE.Vector3(-6.0, -0.3, 0)
  );

  // Heavy octagonal aft thrust plate & gold-foil magnetic-confinement reactor containment dome
  const thrustHullGeo = new THREE.CylinderGeometry(2.38, 2.15, 2.2, 8);
  thrustHullGeo.rotateZ(Math.PI / 2);
  const thrustHull = new THREE.Mesh(thrustHullGeo, titaniumMat);
  thrustHull.position.x = 0.2;
  thrustHull.castShadow = true;
  thrusterModule.add(thrustHull);

  const reactorCoreSphere = new THREE.Mesh(new THREE.SphereGeometry(1.75, 24, 18), kaptonMat);
  reactorCoreSphere.position.x = -0.35;
  thrusterModule.add(reactorCoreSphere);

  // Twin Triple-Bell Magnetic-Confinement Fusion Cluster (6 outer bells + 1 central core bell)
  const mainBellGeo = createNozzleBellGeometry(0.36, 0.88, 1.95);
  const centerBellGeo = createNozzleBellGeometry(0.42, 0.98, 2.15);
  const thrusterPlumeMat = createThrusterPlumeMaterial();
  const plumeConeGeo = new THREE.CylinderGeometry(0.28, 0.86, 5.2, 20, 1, true);
  plumeConeGeo.rotateZ(Math.PI / 2);

  // 2 symmetric triangular pods (port Z=-1.42, starboard Z=+1.42) x 3 bells + 1 central core bell
  const bellOffsets: Array<{ x: number; y: number; z: number; central: boolean }> = [
    { x: -1.05, y: 0, z: 0, central: true },
    // Starboard triple cluster
    { x: -0.95, y: 0.98, z: 1.48, central: false },
    { x: -0.95, y: -0.98, z: 1.48, central: false },
    { x: -0.95, y: 0.0, z: 2.35, central: false },
    // Port triple cluster
    { x: -0.95, y: 0.98, z: -1.48, central: false },
    { x: -0.95, y: -0.98, z: -1.48, central: false },
    { x: -0.95, y: 0.0, z: -2.35, central: false },
  ];

  // Port & Starboard structural thruster pod pods
  for (const zs of [-1.72, 1.72]) {
    const podArm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.25, 1.45), darkCarbonMat);
    podArm.position.set(-0.25, 0, zs);
    podArm.castShadow = true;
    thrusterModule.add(podArm);
  }

  const thrusterPlumes: THREE.Mesh[] = [];
  for (const bo of bellOffsets) {
    const bell = new THREE.Mesh(
      bo.central ? centerBellGeo : mainBellGeo,
      darkCarbonMat
    );
    bell.position.set(bo.x, bo.y, bo.z);
    bell.castShadow = true;
    thrusterModule.add(bell);

    // Glowing cyan magnetic confinement nozzle throat ring
    const magRing = new THREE.Mesh(
      new THREE.TorusGeometry(bo.central ? 0.86 : 0.76, 0.055, 8, 24),
      cyanRailEmissive
    );
    magRing.rotation.y = Math.PI / 2;
    magRing.position.set(bo.x - (bo.central ? 1.98 : 1.78), bo.y, bo.z);
    thrusterModule.add(magRing);

    // Custom GLSL Mach-diamond plasma exhaust plume
    const plume = new THREE.Mesh(plumeConeGeo, thrusterPlumeMat);
    plume.name = 'fusionPlume';
    plume.userData.baseX = bo.x - (bo.central ? 2.0 : 1.85);
    plume.userData.baseScaleY = bo.central ? 1.05 : 0.88;
    plume.position.set(bo.x - (bo.central ? 4.4 : 4.2), bo.y, bo.z);
    plume.scale.set(1, bo.central ? 1.05 : 0.88, bo.central ? 1.05 : 0.88);
    thrusterModule.add(plume);
    thrusterPlumes.push(plume);
  }

  // Anchor behind aft fusion bells for ignition beam / effects
  const aftNozzleAnchor = new THREE.Object3D();
  aftNozzleAnchor.position.set(-2.9, 0, 0);
  thrusterModule.add(aftNozzleAnchor);

  // =========================================================================
  // CAD AXIAL & RADIAL EXPLODE GUIDE LINES (visible when explodeProgress > 0.02)
  // =========================================================================
  const explodeGuides = new THREE.Group();
  explodeGuides.name = 'CADExplodeGuides';
  explodeGuides.visible = false;

  const axisLineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-27.5, 0, 0),
    new THREE.Vector3(24.5, 0, 0),
  ]);
  const axisLineMat = new THREE.LineDashedMaterial({
    color: 0x4cc9ff,
    dashSize: 0.7,
    gapSize: 0.35,
    transparent: true,
    opacity: 0.65,
  });
  const axisLine = new THREE.Line(axisLineGeo, axisLineMat);
  axisLine.computeLineDistances();
  explodeGuides.add(axisLine);

  const radialLineMat = new THREE.LineDashedMaterial({
    color: 0xf5a63c,
    dashSize: 0.45,
    gapSize: 0.25,
    transparent: true,
    opacity: 0.72,
  });

  const datumRingGeo = new THREE.TorusGeometry(0.42, 0.035, 8, 20);
  datumRingGeo.rotateY(Math.PI / 2);
  const datumMat = new THREE.MeshBasicMaterial({
    color: 0x4cc9ff,
    transparent: true,
    opacity: 0.75,
  });

  for (const mod of Object.values(modules)) {
    if (mod.explodeOffset.lengthSq() > 0.01) {
      const p0 = mod.basePosition.clone();
      const p1 = mod.basePosition.clone().add(mod.explodeOffset);
      const lGeo = new THREE.BufferGeometry().setFromPoints([p0, p1]);
      const line = new THREE.Line(lGeo, radialLineMat);
      line.computeLineDistances();
      explodeGuides.add(line);

      const datumRing = new THREE.Mesh(datumRingGeo, datumMat);
      datumRing.position.copy(p0);
      explodeGuides.add(datumRing);
    }
  }
  root.add(explodeGuides);

  // =========================================================================
  // 8 BILINGUAL AEROSPACE CAD CALLOUT SPECS (for 4 空间站轴向拆解)
  // =========================================================================
  const callouts: CalloutSpec[] = [
    {
      id: 'command',
      code: 'SYS-01',
      titleZh: '领航指令舱 · MOSS 550W 核心',
      titleEn: 'COMMAND BRIDGE & 550W OPTICAL CORE',
      spec: '装甲六边形穹顶 · 550W 量子光学红眼终端',
      accent: 'vermilion',
      anchorObject: commandModule,
      localOffset: new THREE.Vector3(0.6, 1.8, 1.4),
    },
    {
      id: 'dockingHub',
      code: 'SYS-02',
      titleZh: '四向重型停泊十字舱',
      titleEn: '4-WAY HEAVY DOCKING CROSS-HUB',
      spec: '四轴对接环 · 脐带导轨 · 零重力货箱架',
      accent: 'cyan',
      anchorObject: dockingModule,
      localOffset: new THREE.Vector3(0, 4.5, 0.5),
    },
    {
      id: 'innerRing',
      code: 'SYS-03',
      titleZh: '内层休眠与火种离心环',
      titleEn: 'INNER CRYO-SLEEP & ARK RING',
      spec: '反向对转抵消角动量 · 30万受精卵休眠舱',
      accent: 'cyan',
      anchorObject: innerRingModule,
      localOffset: new THREE.Vector3(0, -6.5, 3.6),
    },
    {
      id: 'spine',
      code: 'SYS-04',
      titleZh: '中央主桁架脊柱与燃料罐',
      titleEn: 'AXIAL TRUSS SPINE & MLI CRYO TANKS',
      spec: '2.5km 钛合金空间桁架 · 金箔 MLI 燃料球',
      accent: 'amber',
      anchorObject: spineGroup,
      localOffset: new THREE.Vector3(0.4, -1.6, 1.4),
    },
    {
      id: 'outerRing',
      code: 'SYS-05',
      titleZh: '外层居住离心大环',
      titleEn: 'OUTER HABITATION GRAVITY MEGARING',
      spec: '36 舱段人造重力环 · 6 道径向电梯辐条',
      accent: 'ivory',
      anchorObject: outerRingModule,
      localOffset: new THREE.Vector3(0, 9.8, 2.2),
    },
    {
      id: 'solarWings',
      code: 'SYS-06',
      titleZh: '八翼巨型光伏帆板阵',
      titleEn: 'ARTICULATED SOLAR ARRAY WINGS',
      spec: '4 对双面硅基矩阵 · 铜金母线独立追日',
      accent: 'amber',
      anchorObject: solarModule,
      localOffset: new THREE.Vector3(0, 4.4, 8.8),
    },
    {
      id: 'radiators',
      code: 'SYS-07',
      titleZh: '熔盐散热翼板阵列',
      titleEn: 'MOLTEN-SALT RADIATOR FIN BANK',
      spec: '6 翼高温液态金属排热 · 随堆芯负载脉动',
      accent: 'vermilion',
      anchorObject: radiatorModule,
      localOffset: new THREE.Vector3(0, -6.8, 1.5),
    },
    {
      id: 'thrusters',
      code: 'SYS-08',
      titleZh: '尾部双三联聚变引擎簇',
      titleEn: 'AFT FUSION PROPULSION CLUSTER',
      spec: '磁约束重聚变喷管 · 30万吨燃料应急推力',
      accent: 'vermilion',
      anchorObject: thrusterModule,
      localOffset: new THREE.Vector3(-1.4, 0.8, 1.2),
    },
  ];

  return {
    root,
    modules,
    outerRingRotating,
    innerRingRotating,
    solarPortGroup,
    solarStarboardGroup,
    solarPanels,
    elevatorPods,
    mossUniforms: mossEyeMat.uniforms as StationRig['mossUniforms'],
    thrusterPlumeUniforms: thrusterPlumeMat.uniforms as StationRig['thrusterPlumeUniforms'],
    radiatorUniforms,
    radiatorMaterial: radiatorMat,
    thrusterPlumes,
    mossPointLight,
    strobeMaterials,
    explodeGuides,
    callouts,
    mossWorldAnchor: mossTurret,
    aftNozzleAnchor,
  };
}
