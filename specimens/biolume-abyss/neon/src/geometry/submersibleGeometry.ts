import * as THREE from 'three';

export interface SubmersibleRig {
  group: THREE.Group;
  propeller: THREE.Object3D;
  beaconMat: THREE.MeshStandardMaterial;
  searchlightLeftCone: THREE.Mesh;
  searchlightRightCone: THREE.Mesh;
  lampBulbMat: THREE.MeshStandardMaterial;
}

/**
 * Builds a museum-detailed mini deep-sea acrylic-sphere research submersible (Triton-inspired):
 *  - Crystal-clear front acrylic pressure sphere revealing cockpit seats & glowing cyan/amber console
 *  - High-visibility machined yellow-titanium upper hull, twin pontoon skids & protective roll cage
 *  - Articulated twin front manipulator arms with pinchers
 *  - Shrouded rear thruster with animated spinning 4-blade propeller
 *  - Twin upper brow LED searchlight pods + volumetric searchlight cone mounts (facing +Z)
 */
export function createResearchSubmersible(searchlightMat: THREE.ShaderMaterial): SubmersibleRig {
  const group = new THREE.Group();

  const yellowHullMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#eab308'),
    metalness: 0.42,
    roughness: 0.30,
  });
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#475569'),
    metalness: 0.78,
    roughness: 0.28,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#16202e'),
    metalness: 0.55,
    roughness: 0.42,
  });
  const consoleGlowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#22d3ee'),
    emissive: new THREE.Color('#38f2ff'),
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const warmCabinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fbbf24'),
    emissive: new THREE.Color('#f59e0b'),
    emissiveIntensity: 1.6,
    roughness: 0.3,
  });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e0f7ff'),
    emissive: new THREE.Color('#a8f4ff'),
    emissiveIntensity: 3.2,
    roughness: 0.1,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ff3b3b'),
    emissive: new THREE.Color('#ff2e4c'),
    emissiveIntensity: 2.6,
    roughness: 0.2,
  });

  // 1. Acrylic Pressure Sphere Cockpit (Front-centered at z = +0.11)
  // NOTE: Zero transmission (avoids Three.js renderTransmissionPass conflict with MSAA HalfFloat EffectComposer on Metal!)
  const acrylicMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#b8f2ff'),
    metalness: 0.08,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.95,
    envMapIntensity: 1.9,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.285, 32, 24), acrylicMat);
  sphere.position.set(0, 0.02, 0.11);
  sphere.renderOrder = 14;
  group.add(sphere);

  // Titanium equator/aft docking ring behind the glass sphere
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.028, 12, 32), titaniumMat);
  collar.position.set(0, 0.02, -0.02);
  group.add(collar);

  // Cockpit interior: floor plate, dual pilot seats, glowing holographic console
  const cabinFloor = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.18, 0.03, 20), darkTrimMat);
  cabinFloor.position.set(0, -0.14, 0.11);
  group.add(cabinFloor);

  for (const sx of [-0.075, 0.075]) {
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.035, 0.09), darkTrimMat);
    seatBase.position.set(sx, -0.10, 0.07);
    group.add(seatBase);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.13, 0.025), darkTrimMat);
    seatBack.position.set(sx, -0.03, 0.025);
    seatBack.rotation.x = -0.18;
    group.add(seatBack);
  }

  // Holographic cyan & warm amber instrument dashboard inside glass dome
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.055), darkTrimMat);
  dash.position.set(0, -0.08, 0.24);
  dash.rotation.x = -0.35;
  group.add(dash);

  const holoScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.042), consoleGlowMat);
  holoScreen.position.set(0, -0.068, 0.225);
  holoScreen.rotation.x = -0.35;
  holoScreen.rotation.y = Math.PI;
  group.add(holoScreen);

  const cabinLamp = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), warmCabinMat);
  cabinLamp.position.set(0, 0.16, 0.11);
  group.add(cabinLamp);

  // 2. Sculpted Yellow-Titanium Aft Fuselage & Conning Hatch
  const aftBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.34, 12, 24), yellowHullMat);
  aftBody.rotation.x = Math.PI * 0.5;
  aftBody.scale.set(1.08, 0.88, 1.0);
  aftBody.position.set(0, 0.03, -0.25);
  group.add(aftBody);

  // Upper conning tower hatch & navigation beacon
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.11, 20), yellowHullMat);
  hatch.position.set(0, 0.25, -0.06);
  group.add(hatch);
  const hatchLid = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.03, 20), titaniumMat);
  hatchLid.position.set(0, 0.31, -0.06);
  group.add(hatchLid);

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.18, 8), titaniumMat);
  antenna.position.set(0.04, 0.40, -0.14);
  group.add(antenna);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), beaconMat);
  beacon.position.set(0.04, 0.49, -0.14);
  group.add(beacon);

  // 3. Twin Lower Battery Skid Pontoons & Protective Struts
  for (const sx of [-0.25, 0.25]) {
    const pontoon = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.62, 10, 16), yellowHullMat);
    pontoon.rotation.x = Math.PI * 0.5;
    pontoon.position.set(sx, -0.22, -0.04);
    group.add(pontoon);

    const skidBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.022, 0.72), titaniumMat);
    skidBar.position.set(sx, -0.29, -0.04);
    group.add(skidBar);

    // Front & rear angled support struts
    for (const sz of [0.14, -0.26]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.20, 8), titaniumMat);
      strut.position.set(sx * 0.82, -0.11, sz);
      strut.rotation.z = sx > 0 ? 0.42 : -0.42;
      group.add(strut);
    }

    // Side vertical thruster pods
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.10, 16, 1, true), darkTrimMat);
    pod.position.set(sx * 1.24, 0.02, -0.22);
    group.add(pod);
  }

  // 4. Twin Articulated Front Manipulator Arms
  for (const sx of [-0.17, 0.17]) {
    const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.22, 8), titaniumMat);
    arm1.rotation.x = Math.PI * 0.5 - 0.35;
    arm1.rotation.z = sx > 0 ? -0.25 : 0.25;
    arm1.position.set(sx, -0.18, 0.32);
    group.add(arm1);

    const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.011, 0.18, 8), titaniumMat);
    arm2.rotation.x = Math.PI * 0.5 + 0.15;
    arm2.position.set(sx * 0.78, -0.16, 0.48);
    group.add(arm2);

    const claw = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 12, Math.PI * 1.35), yellowHullMat);
    claw.position.set(sx * 0.76, -0.15, 0.58);
    claw.rotation.y = Math.PI * 0.5;
    group.add(claw);
  }

  // 5. Shrouded Rear Thruster + Spinning 4-Blade Propeller
  const shroud = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.105, 0.12, 24, 1, true),
    darkTrimMat
  );
  shroud.rotation.x = Math.PI * 0.5;
  shroud.position.set(0, 0.02, -0.58);
  group.add(shroud);

  const propeller = new THREE.Group();
  propeller.position.set(0, 0.02, -0.58);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 12), titaniumMat);
  propeller.add(hub);
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.085, 0.008), yellowHullMat);
    const holder = new THREE.Group();
    holder.rotation.z = (b / 4) * Math.PI * 2;
    blade.position.y = 0.052;
    blade.rotation.y = 0.45;
    holder.add(blade);
    propeller.add(holder);
  }
  group.add(propeller);

  // 6. Twin Upper Brow LED Searchlights + Volumetric Searchlight Cones
  const coneLength = 4.6;
  const coneGeo = new THREE.ConeGeometry(1.18, coneLength, 32, 16, true);
  // Shift cone so apex is at origin (0,0,0) and beam extends along +Z
  coneGeo.translate(0, -coneLength * 0.5, 0);
  coneGeo.rotateX(-Math.PI * 0.5);

  const makeSearchlight = (sx: number): THREE.Mesh => {
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.08, 16), titaniumMat);
    housing.rotation.x = Math.PI * 0.5;
    housing.position.set(sx, 0.22, 0.25);
    group.add(housing);

    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.034, 16), lampBulbMat);
    bulb.position.set(sx, 0.22, 0.292);
    group.add(bulb);

    const cone = new THREE.Mesh(coneGeo, searchlightMat);
    cone.position.set(sx, 0.22, 0.29);
    cone.rotation.x = 0.07; // slight downward tilt across canyon
    cone.rotation.y = sx > 0 ? 0.06 : -0.06;
    cone.renderOrder = 22;
    group.add(cone);
    return cone;
  };

  const searchlightLeftCone = makeSearchlight(-0.15);
  const searchlightRightCone = makeSearchlight(0.15);

  return {
    group,
    propeller,
    beaconMat,
    searchlightLeftCone,
    searchlightRightCone,
    lampBulbMat,
  };
}
