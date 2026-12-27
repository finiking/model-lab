import * as THREE from 'three';
import { MaterialLibrary } from '../textures';
import { createHorizonLimbMaterial, createOceanMaterial } from '../shaders';

export interface OceanBaseResult {
  oceanDiscGroup: THREE.Group;
  oceanAnchorGroup: THREE.Group;
  oceanBreakwatersGroup: THREE.Group;
  oceanMat: THREE.ShaderMaterial;
  horizonLimbMat: THREE.ShaderMaterial;
  beaconMeshes: THREE.Mesh[];
  update: (time: number, auroraWeight: number, dysonWeight: number) => void;
}

export const PIER_ANGLE_A = 0.44;
export const PIER_ANGLE_B = 2.55;

export function buildOceanBase(mats: MaterialLibrary): OceanBaseResult {
  const oceanDiscGroup = new THREE.Group();
  oceanDiscGroup.name = 'EquatorialOceanDisc';

  const oceanAnchorGroup = new THREE.Group();
  oceanAnchorGroup.name = 'EquatorialOceanAnchorCity';

  const oceanBreakwatersGroup = new THREE.Group();
  oceanBreakwatersGroup.name = 'WaveBreakerAndLaunchPiers';

  const beaconMeshes: THREE.Mesh[] = [];

  // ---------------------------------------------------------------------------
  // 1. Curved Equatorial Ocean Disc + Planetary Horizon Atmospheric Limb Glow
  // ---------------------------------------------------------------------------
  const oceanGeo = new THREE.RingGeometry(0.1, 27.8, 128, 48);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = createOceanMaterial();
  oceanMat.uniforms.uPierAngleA.value = PIER_ANGLE_A;
  oceanMat.uniforms.uPierAngleB.value = PIER_ANGLE_B;
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.receiveShadow = false;
  oceanMesh.renderOrder = 1;
  oceanDiscGroup.add(oceanMesh);

  // Equatorial planetary horizon limb atmospheric glow (feathered seamlessly into space)
  const limbGeo = new THREE.CylinderGeometry(27.2, 25.4, 3.2, 96, 1, true);
  const horizonLimbMat = createHorizonLimbMaterial();
  const limbMesh = new THREE.Mesh(limbGeo, horizonLimbMat);
  limbMesh.position.y = -2.2;
  oceanDiscGroup.add(limbMesh);

  // ---------------------------------------------------------------------------
  // 2. Equatorial Ocean Anchor City & 6-Legged Pyramidal Tether Anchor Caisson
  // ---------------------------------------------------------------------------
  // Stepped hexagonal artificial island foundation
  const baseHexLower = new THREE.Mesh(
    new THREE.CylinderGeometry(5.65, 6.15, 0.72, 6),
    mats.oceanConcrete
  );
  baseHexLower.position.y = 0.08;
  baseHexLower.castShadow = true;
  baseHexLower.receiveShadow = true;
  oceanAnchorGroup.add(baseHexLower);

  const baseHexUpper = new THREE.Mesh(
    new THREE.CylinderGeometry(4.95, 5.35, 0.36, 6),
    mats.titaniumArmor
  );
  baseHexUpper.position.y = 0.56;
  baseHexUpper.castShadow = true;
  baseHexUpper.receiveShadow = true;
  oceanAnchorGroup.add(baseHexUpper);

  // Glowing perimeter harbor quay ring around central island
  const islandGlowRing = new THREE.Mesh(
    new THREE.TorusGeometry(5.45, 0.055, 8, 6),
    mats.glowAmber
  );
  islandGlowRing.rotation.x = Math.PI / 2;
  islandGlowRing.rotation.z = Math.PI / 6;
  islandGlowRing.position.y = 0.45;
  oceanAnchorGroup.add(islandGlowRing);

  // 6 White/Titanium Oceanic Dome Habitats arranged cleanly on the 6 island pads
  const domeGeo = new THREE.SphereGeometry(0.95, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const domeBaseGeo = new THREE.CylinderGeometry(0.98, 1.06, 0.28, 12);
  const domeRibGeo = new THREE.TorusGeometry(0.96, 0.032, 6, 20, Math.PI);
  const domeGlowGeo = new THREE.TorusGeometry(0.97, 0.03, 8, 24);
  const cryoTankGeo = new THREE.SphereGeometry(0.32, 14, 12);
  const corridorGeo = new THREE.BoxGeometry(0.42, 0.32, 1.35);

  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI) / 3 + Math.PI / 6;
    const rPad = 4.25;
    const dx = Math.cos(ang) * rPad;
    const dz = Math.sin(ang) * rPad;

    const domePod = new THREE.Group();
    domePod.position.set(dx, 0.72, dz);
    domePod.rotation.y = -ang + Math.PI / 2;

    const padBase = new THREE.Mesh(domeBaseGeo, mats.graphiteFrame);
    padBase.position.y = 0.12;
    padBase.castShadow = true;
    padBase.receiveShadow = true;
    domePod.add(padBase);

    const dome = new THREE.Mesh(domeGeo, mats.domeShell);
    dome.position.y = 0.22;
    dome.castShadow = true;
    dome.receiveShadow = true;
    domePod.add(dome);

    // Cross titanium geodesic ribs over each dome
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(domeRibGeo, mats.graphiteFrame);
      rib.position.y = 0.22;
      rib.rotation.y = (r * Math.PI) / 3;
      domePod.add(rib);
    }

    // Warm amber harbor promenade glow ring
    const ring = new THREE.Mesh(domeGlowGeo, mats.glowAmber);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.34;
    domePod.add(ring);

    // Pressurized corridor linking dome inward toward central caisson
    const corr = new THREE.Mesh(corridorGeo, mats.titaniumArmor);
    corr.position.set(0, 0.26, -1.25);
    corr.castShadow = true;
    domePod.add(corr);

    // Twin cryo-storage tanks beside every second dome
    if (i % 2 === 0) {
      const tank = new THREE.Mesh(cryoTankGeo, mats.arkCeramicHull);
      tank.position.set(0.95, 0.36, -0.55);
      domePod.add(tank);
    } else {
      // Slender aerospace harbor comms mast
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.075, 1.55, 8),
        mats.titaniumArmor
      );
      mast.position.set(-0.85, 0.85, -0.4);
      domePod.add(mast);

      const mastTip = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 8, 8),
        mats.glowVermilion
      );
      mastTip.position.set(-0.85, 1.66, -0.4);
      domePod.add(mastTip);
      beaconMeshes.push(mastTip);
    }

    oceanAnchorGroup.add(domePod);
  }

  // Colossal 6-Legged Pyramidal Tether Anchor Caisson (y = 0.65 -> 5.95)
  const caissonGroup = new THREE.Group();
  oceanAnchorGroup.add(caissonGroup);

  // Central octagonal launch atrium & reactor core pedestal
  const atriumCore = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 2.55, 2.3, 6),
    mats.graphiteFrame
  );
  atriumCore.position.y = 1.85;
  atriumCore.castShadow = true;
  atriumCore.receiveShadow = true;
  caissonGroup.add(atriumCore);

  // Warm amber illuminated atrium launch gallery slits
  const atriumGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(1.88, 2.15, 0.42, 6),
    mats.glowAmber
  );
  atriumGlow.position.y = 1.95;
  caissonGroup.add(atriumGlow);

  // Tapered upper tension throat housing (y = 2.9 -> 5.85)
  const throatUpper = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 1.85, 2.95, 6),
    mats.titaniumArmor
  );
  throatUpper.position.y = 4.35;
  throatUpper.castShadow = true;
  throatUpper.receiveShadow = true;
  caissonGroup.add(throatUpper);

  // Heavy hexagonal tether lock collar at y = 5.85 (seamless socket for CNT tether!)
  const lockCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.68, 1.54, 0.52, 6),
    mats.graphiteFrame
  );
  lockCollar.position.y = 5.88;
  lockCollar.castShadow = true;
  caissonGroup.add(lockCollar);

  // 3 Glowing cyan superconducting tension-coil rings encircling the caisson throat
  for (const [cy, cr] of [
    [3.55, 1.78],
    [4.55, 1.64],
    [5.52, 1.54],
  ]) {
    const coil = new THREE.Mesh(
      new THREE.TorusGeometry(cr, 0.085, 10, 24),
      mats.glowCyan
    );
    coil.rotation.x = Math.PI / 2;
    coil.position.y = cy;
    caissonGroup.add(coil);
  }

  // 6 Sweeping Pyramidal A-Frame Armored Buttress Legs (r = 4.45 -> 1.38, y = 0.65 -> 5.82)
  const legStartR = 4.35;
  const legEndR = 1.36;
  const legStartY = 0.65;
  const legEndY = 5.75;
  const legVec = new THREE.Vector3(legEndR - legStartR, legEndY - legStartY, 0);
  const legLen = legVec.length();
  const legTilt = Math.atan2(legStartR - legEndR, legEndY - legStartY);

  const mainLegGeo = new THREE.BoxGeometry(0.68, legLen, 0.56);
  const innerRibGeo = new THREE.BoxGeometry(0.28, legLen * 0.92, 0.72);
  const pistonGeo = new THREE.CylinderGeometry(0.11, 0.14, legLen * 0.68, 10);
  const footPadGeo = new THREE.BoxGeometry(1.15, 0.55, 1.05);

  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI) / 3;
    const legPivot = new THREE.Group();
    legPivot.rotation.y = ang;

    // Armored anchor footpad seated flush on hex deck
    const foot = new THREE.Mesh(footPadGeo, mats.graphiteFrame);
    foot.position.set(legStartR, 0.78, 0);
    foot.castShadow = true;
    foot.receiveShadow = true;
    legPivot.add(foot);

    // Sloped main monolithic leg beam
    const midR = (legStartR + legEndR) * 0.5;
    const midY = (legStartY + legEndY) * 0.5;
    const legMesh = new THREE.Mesh(mainLegGeo, mats.titaniumArmor);
    legMesh.position.set(midR, midY, 0);
    legMesh.rotation.z = legTilt;
    legMesh.castShadow = true;
    legMesh.receiveShadow = true;
    legPivot.add(legMesh);

    // Dark graphite structural spine rib along leg outer edge
    const ribMesh = new THREE.Mesh(innerRibGeo, mats.graphiteFrame);
    ribMesh.position.set(midR + 0.24, midY - 0.12, 0);
    ribMesh.rotation.z = legTilt;
    legPivot.add(ribMesh);

    // Glowing gold-copper hydraulic tension piston beneath each leg
    const piston = new THREE.Mesh(pistonGeo, mats.copperAccent);
    piston.position.set(midR - 0.45, midY - 0.45, 0);
    piston.rotation.z = legTilt * 0.88;
    legPivot.add(piston);

    // Lateral cross-tie strut to adjacent leg at mid-height
    const nextAng = Math.PI / 3;
    const rTie = 2.85;
    const p1 = new THREE.Vector3(rTie, 3.15, 0);
    const p2 = new THREE.Vector3(Math.cos(nextAng) * rTie, 3.15, Math.sin(nextAng) * rTie);
    const tieLen = p1.distanceTo(p2);
    const tieMesh = new THREE.Mesh(
      new THREE.BoxGeometry(tieLen, 0.22, 0.22),
      mats.graphiteFrame
    );
    tieMesh.position.copy(p1).add(p2).multiplyScalar(0.5);
    tieMesh.lookAt(p2);
    tieMesh.rotateY(Math.PI / 2);
    legPivot.add(tieMesh);

    caissonGroup.add(legPivot);
  }

  // ---------------------------------------------------------------------------
  // 3. Concentric Hexagonal Armored Wave-Breakers & Twin Radial Launch Piers
  // ---------------------------------------------------------------------------
  const addHexRingSegments = (
    radius: number,
    height: number,
    thickness: number,
    gapIndices: number[],
    withBeacons: boolean
  ) => {
    const verts: THREE.Vector3[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      verts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
    }

    for (let i = 0; i < 6; i++) {
      const a = verts[i];
      const b = verts[(i + 1) % 6];
      const segLen = a.distanceTo(b);
      const isGateSide = gapIndices.includes(i);

      if (isGateSide) {
        // Two flanking seawall shoulders leaving a clean harbor channel in the middle
        for (const endFrac of [0.18, 0.82]) {
          const partLen = segLen * 0.34;
          const pos = new THREE.Vector3().lerpVectors(a, b, endFrac);
          const wall = new THREE.Mesh(
            new THREE.BoxGeometry(partLen, height, thickness),
            mats.oceanConcrete
          );
          wall.position.set(pos.x, height * 0.32, pos.z);
          wall.lookAt(b.x, height * 0.32, b.z);
          wall.rotateY(Math.PI / 2);
          wall.castShadow = true;
          wall.receiveShadow = true;
          oceanBreakwatersGroup.add(wall);
        }

        // Harbor channel entrance beacon towers flanking the sea-gate
        for (const gateFrac of [0.36, 0.64]) {
          const gPos = new THREE.Vector3().lerpVectors(a, b, gateFrac);
          const gateTower = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.28, height + 0.95, 6),
            mats.titaniumArmor
          );
          gateTower.position.set(gPos.x, (height + 0.95) * 0.42, gPos.z);
          oceanBreakwatersGroup.add(gateTower);

          const gateLight = new THREE.Mesh(
            new THREE.SphereGeometry(0.11, 8, 8),
            mats.glowCyan
          );
          gateLight.position.set(gPos.x, height + 0.92, gPos.z);
          oceanBreakwatersGroup.add(gateLight);
          beaconMeshes.push(gateLight);
        }
      } else {
        const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(segLen * 0.96, height, thickness),
          mats.oceanConcrete
        );
        wall.position.set(mid.x, height * 0.32, mid.z);
        wall.lookAt(b.x, height * 0.32, b.z);
        wall.rotateY(Math.PI / 2);
        wall.castShadow = true;
        wall.receiveShadow = true;
        oceanBreakwatersGroup.add(wall);

        // Upper titanium armor wave-deflector cap
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(segLen * 0.92, 0.16, thickness * 0.65),
          mats.titaniumArmor
        );
        cap.position.set(mid.x, height * 0.85, mid.z);
        cap.lookAt(b.x, height * 0.85, b.z);
        cap.rotateY(Math.PI / 2);
        oceanBreakwatersGroup.add(cap);
      }

      // Corner armored bastion & glowing approach beacon pylon
      const v = verts[i];
      const bastion = new THREE.Mesh(
        new THREE.CylinderGeometry(thickness * 0.72, thickness * 0.92, height + 0.35, 6),
        mats.graphiteFrame
      );
      bastion.position.set(v.x, height * 0.45, v.z);
      bastion.castShadow = true;
      bastion.receiveShadow = true;
      oceanBreakwatersGroup.add(bastion);

      if (withBeacons) {
        const pylon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.12, 1.35, 6),
          mats.titaniumArmor
        );
        pylon.position.set(v.x, height + 0.78, v.z);
        oceanBreakwatersGroup.add(pylon);

        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.13, 10, 10),
          i % 2 === 0 ? mats.glowAmber : mats.glowGold
        );
        beacon.position.set(v.x, height + 1.5, v.z);
        oceanBreakwatersGroup.add(beacon);
        beaconMeshes.push(beacon);
      }
    }
  };

  // Inner quay ring (r = 7.1) & outer armored wave-breaker ring (r = 10.65)
  addHexRingSegments(7.1, 0.68, 0.56, [0, 2, 4], false);
  addHexRingSegments(10.65, 0.92, 0.82, [1, 3, 5], true);

  // 6 Radial armored bridge causeways connecting inner island to quay ring
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    const rMid = 6.2;
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 0.24, 0.58),
      mats.titaniumArmor
    );
    bridge.position.set(Math.cos(a) * rMid, 0.42, Math.sin(a) * rMid);
    bridge.rotation.y = -a;
    bridge.castShadow = true;
    oceanBreakwatersGroup.add(bridge);
  }

  // Twin Radial Electromagnetic Cargo Launch Piers (r = 6.8 -> 13.8)
  const buildLaunchPier = (angle: number) => {
    const pier = new THREE.Group();
    pier.rotation.y = -angle;

    const length = 7.2;
    const startR = 6.8;
    const midR = startR + length * 0.5;

    // Main pier steel-concrete deck
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(length, 0.34, 1.38),
      mats.oceanConcrete
    );
    deck.position.set(midR, 0.44, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    pier.add(deck);

    // Twin raised titanium electromagnetic rail tracks
    for (const rz of [-0.46, 0.46]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(length + 0.35, 0.2, 0.16),
        mats.titaniumArmor
      );
      rail.position.set(midR + 0.15, 0.72, rz);
      pier.add(rail);
    }

    // Glowing centerline induction track strip
    const trackGlow = new THREE.Mesh(
      new THREE.BoxGeometry(length, 0.05, 0.18),
      mats.glowCyan
    );
    trackGlow.position.set(midR, 0.64, 0);
    pier.add(trackGlow);

    // 6 Electromagnetic induction coil arch gates + submerged caisson piers
    for (let k = 0; k < 6; k++) {
      const rx = startR + 0.75 + k * 1.15;

      // Support pylons grounded deeply into the ocean floor
      for (const pz of [-0.52, 0.52]) {
        const pylon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.19, 1.25, 8),
          mats.graphiteFrame
        );
        pylon.position.set(rx, -0.18, pz);
        pier.add(pylon);
      }

      // Electromagnetic coil arch spanning across the cargo track
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.065, 8, 16, Math.PI),
        mats.graphiteFrame
      );
      arch.position.set(rx, 0.62, 0);
      arch.rotation.y = Math.PI / 2;
      pier.add(arch);

      const coilGlow = new THREE.Mesh(
        new THREE.TorusGeometry(0.54, 0.028, 6, 16, Math.PI),
        mats.glowCyan
      );
      coilGlow.position.set(rx, 0.62, 0);
      coilGlow.rotation.y = Math.PI / 2;
      pier.add(coilGlow);

      // Edge runway strobe markers
      for (const lz of [-0.72, 0.72]) {
        const marker = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.08, 0.08),
          k === 5 ? mats.glowVermilion : mats.glowAmber
        );
        marker.position.set(rx, 0.65, lz);
        pier.add(marker);
      }
    }

    // Sloped electromagnetic launch ramp nose at outer tip
    const ramp = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.24, 1.22),
      mats.titaniumArmor
    );
    ramp.position.set(startR + length + 0.55, 0.62, 0);
    ramp.rotation.z = 0.22;
    pier.add(ramp);

    // Containerized cargo gantry loader near pier root
    const loader = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.35, 1.75),
      mats.copperAccent
    );
    loader.position.set(startR + 1.4, 1.15, 0);
    loader.castShadow = true;
    pier.add(loader);

    oceanBreakwatersGroup.add(pier);
  };

  buildLaunchPier(PIER_ANGLE_A);
  buildLaunchPier(PIER_ANGLE_B);

  // 4 Autonomous oceanic cargo barges moored peacefully in the harbor basin
  const bargeConfigs = [
    { r: 8.6, a: 1.35, yaw: 0.5 },
    { r: 8.8, a: 3.45, yaw: -0.9 },
    { r: 8.5, a: 4.55, yaw: 1.2 },
    { r: 9.0, a: 5.52, yaw: 0.2 },
  ];
  for (const cfg of bargeConfigs) {
    const barge = new THREE.Group();
    barge.position.set(Math.cos(cfg.a) * cfg.r, 0.08, Math.sin(cfg.a) * cfg.r);
    barge.rotation.y = cfg.yaw;

    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.24, 0.44),
      mats.graphiteFrame
    );
    barge.add(hull);

    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.22, 0.32),
      mats.copperAccent
    );
    cargo.position.set(-0.08, 0.2, 0);
    barge.add(cargo);

    const bridgeLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.12, 0.26),
      mats.glowAmber
    );
    bridgeLight.position.set(0.4, 0.24, 0);
    barge.add(bridgeLight);

    oceanBreakwatersGroup.add(barge);
  }

  return {
    oceanDiscGroup,
    oceanAnchorGroup,
    oceanBreakwatersGroup,
    oceanMat,
    horizonLimbMat,
    beaconMeshes,
    update(time: number, auroraWeight: number, dysonWeight: number) {
      oceanMat.uniforms.uTime.value = time;
      oceanMat.uniforms.uAuroraGlow.value = auroraWeight;
      oceanMat.uniforms.uDysonGlow.value = dysonWeight;

      // Subtle blinking aviation/harbor beacon pulse
      for (let i = 0; i < beaconMeshes.length; i++) {
        const pulse = 0.65 + 0.35 * Math.sin(time * 2.8 + i * 1.17);
        beaconMeshes[i].scale.setScalar(0.88 + 0.28 * pulse);
      }
    },
  };
}
