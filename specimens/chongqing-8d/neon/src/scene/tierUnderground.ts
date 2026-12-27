import * as THREE from 'three';
import {
  createBedrockStrataTexture,
  createBrassPlaqueTexture,
  createHotpotBrothTexture,
  createLanternTexture,
  createLedMatrixTexture,
  createShelterBrickBumpTexture,
  createShelterBrickTexture,
  createSignTexture,
  createSteamWispTexture,
  createSubwayTileTexture,
  createWalnutTexture,
} from '../textures';
import { createAcrylicGlassMaterial } from '../shaders';
import { optimizeStaticGroup } from './mergeStatic';
import type { DioramaLayerHandles } from '../types';

export interface UndergroundHandles extends DioramaLayerHandles {
  update: (simTime: number, dt: number, convergence: boolean) => void;
  getSubwayX: () => number;
}

function createMiniatureCommuter(
  coatColor: number,
  pantsColor: number,
  seated = false
): THREE.Group {
  const g = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.78 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.82 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6be9e, roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1b1918, roughness: 0.85 });

  if (seated) {
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.34), pantsMat);
    legs.position.set(0, 0.22, 0.08);
    g.add(legs);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.42, 8), coatMat);
    torso.position.set(0, 0.52, -0.02);
    g.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), skinMat);
    head.position.set(0, 0.84, -0.01);
    g.add(head);
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.116, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hair.position.set(0, 0.86, -0.02);
    g.add(hair);
  } else {
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.44, 6), pantsMat);
    legL.position.set(-0.06, 0.22, 0);
    const legR = legL.clone();
    legR.position.x = 0.06;
    g.add(legL, legR);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.145, 0.48, 8), coatMat);
    torso.position.set(0, 0.66, 0);
    g.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), skinMat);
    head.position.set(0, 1.0, 0);
    g.add(head);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.112, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    hair.position.set(0, 1.02, -0.01);
    g.add(hair);
  }
  return g;
}

function buildHotpotTableSet(
  woodMat: THREE.MeshStandardMaterial,
  stoolMat: THREE.MeshStandardMaterial,
  copperMat: THREE.MeshStandardMaterial,
  brothMat: THREE.MeshStandardMaterial,
  steamTex: THREE.CanvasTexture,
  steamMeshes: THREE.Mesh[],
  dinerSeed = 1
): THREE.Group {
  const g = new THREE.Group();
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xeae2d6, roughness: 0.38 });
  const chopstickMat = new THREE.MeshStandardMaterial({ color: 0xc29258, roughness: 0.6 });
  const bottleMat = new THREE.MeshStandardMaterial({ color: 0x1e6c34, roughness: 0.16, metalness: 0.15 });
  const oilMat = new THREE.MeshStandardMaterial({ color: 0xd48e28, roughness: 0.22 });

  // Round dark-wood Chongqing hotpot table with subtle brass edge rim
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.76, 0.09, 20), woodMat);
  top.position.y = 0.72;
  g.add(top);

  const brassEdge = new THREE.Mesh(new THREE.TorusGeometry(0.77, 0.018, 6, 22), copperMat);
  brassEdge.rotation.x = Math.PI / 2;
  brassEdge.position.y = 0.72;
  g.add(brassEdge);

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.7, 10), woodMat);
  ped.position.y = 0.35;
  g.add(ped);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.07, 12), woodMat);
  base.position.y = 0.035;
  g.add(base);

  // Recessed boiling crimson nine-grid copper hotpot (九宫格红汤) with twin brass ear handles
  const potOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.15, 18), copperMat);
  potOuter.position.y = 0.815;
  g.add(potOuter);
  for (const sx of [-0.35, 0.35]) {
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 5, 10), copperMat);
    ear.position.set(sx, 0.84, 0);
    g.add(ear);
  }

  const broth = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.045, 18), brothMat);
  broth.position.y = 0.88;
  g.add(broth);

  // Nine-grid brass divider bars (井字九宫格)
  const gridBarGeo = new THREE.BoxGeometry(0.56, 0.038, 0.024);
  for (const offset of [-0.095, 0.095]) {
    const b1 = new THREE.Mesh(gridBarGeo, copperMat);
    b1.position.set(0, 0.905, offset);
    g.add(b1);
    const b2 = new THREE.Mesh(gridBarGeo, copperMat);
    b2.rotation.y = Math.PI / 2;
    b2.position.set(offset, 0.905, 0);
    g.add(b2);
  }

  // Miniature bowls, sesame-oil dipping dishes (油碟), pairs of chopsticks & green beer bottles!
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + 0.35;
    const bx = Math.cos(ang) * 0.54;
    const bz = Math.sin(ang) * 0.54;

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.06, 0.055, 10), plateMat);
    bowl.position.set(bx, 0.79, bz);
    g.add(bowl);

    const oilDip = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.015, 10), oilMat);
    oilDip.position.set(bx, 0.815, bz);
    g.add(oilDip);

    // Pair of tiny bamboo chopsticks resting beside bowl
    for (const cOff of [-0.014, 0.014]) {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.005, 0.22, 4), chopstickMat);
      stick.rotation.z = Math.PI / 2;
      stick.rotation.y = ang + Math.PI * 0.35;
      stick.position.set(bx + Math.cos(ang + 0.4) * 0.1 + cOff, 0.775, bz + Math.sin(ang + 0.4) * 0.1);
      g.add(stick);
    }
  }
  // 2 Chongqing green beer bottles on table edge
  for (const [gx, gz] of [[-0.56, 0.22], [0.48, -0.34]] as const) {
    const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.22, 8), bottleMat);
    bot.position.set(gx, 0.87, gz);
    g.add(bot);
  }

  // Rising layered feathered steam wisps above boiling hotpot
  const steamMat = new THREE.MeshBasicMaterial({
    map: steamTex,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let s = 0; s < 2; s++) {
    const wisp = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.05), steamMat);
    wisp.position.set(0, 1.38 + s * 0.24, 0);
    wisp.rotation.y = s * (Math.PI / 2) + 0.35;
    wisp.userData.steamPhase = s * 1.9 + dinerSeed * 1.4;
    wisp.userData.baseY = 1.36 + s * 0.2;
    steamMeshes.push(wisp);
    g.add(wisp);
  }

  // 4 authentic red stools + 3 lively tiny seated diner silhouettes gathered around the boiling pot!
  const dinerCoats = [0x9e3228, 0x2d4866, 0xc28a38, 0x3b5842, 0x6c3d52, 0x454a54];
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + 0.42;
    const sx = Math.cos(ang) * 1.02;
    const sz = Math.sin(ang) * 1.02;
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.055, 10), stoolMat);
    seat.position.set(sx, 0.44, sz);
    g.add(seat);
    for (let l = 0; l < 4; l++) {
      const la = (l / 4) * Math.PI * 2 + 0.4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.44, 5), stoolMat);
      leg.position.set(sx + Math.cos(la) * 0.11, 0.22, sz + Math.sin(la) * 0.11);
      g.add(leg);
    }

    // Seat diners on 3 of the 4 stools (leaving 1 open stool for natural rhythm & clear pot sightline!)
    if ((i + dinerSeed) % 4 !== 0) {
      const diner = createMiniatureCommuter(
        dinerCoats[(dinerSeed * 3 + i) % dinerCoats.length],
        0x1d2028,
        true
      );
      diner.position.set(sx, 0.26, sz);
      // Face inward toward the center hotpot!
      diner.rotation.y = Math.atan2(-sx, -sz);
      diner.scale.setScalar(0.95);
      g.add(diner);
    }
  }

  return g;
}

/**
 * Aerodynamic Modern Chongqing Red-and-Silver Metro Train (重庆轨道红银编组):
 * - Smoothly sculpted curved fiberglass cab nose & roof fairing (ExtrudeGeometry)
 * - Flush wrap-around panoramic dark smoked windshield + twin wiper blades + visible driver console
 * - Glowing amber LED destination strip (洪崖雨巷 · 方向) + dual-optic warm LED headlights + red markers
 * - Etched vertical sliding-door seams, silver window frames & detailed rooftop louvered HVAC pods
 * - Recessed lit interior with longitudinal seats, stainless stanchions & hanging 扶手吊环 handstraps
 * - Detailed dark mechanical underbody bogies, springs & metallic steel wheelsets on the rails!
 */
function buildChongqingMetroTrain(
  clipPlanes: THREE.Plane[],
  emissiveList: DioramaLayerHandles['emissiveMaterials']
): THREE.Group {
  const train = new THREE.Group();

  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xd4dae2,
    roughness: 0.28,
    metalness: 0.62,
    clippingPlanes: clipPlanes,
  });
  const roofSilverMat = new THREE.MeshStandardMaterial({
    color: 0xb6bec8,
    roughness: 0.48,
    metalness: 0.48,
    clippingPlanes: clipPlanes,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xc22228,
    roughness: 0.3,
    metalness: 0.24,
    clippingPlanes: clipPlanes,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1a1f26,
    roughness: 0.52,
    metalness: 0.38,
    clippingPlanes: clipPlanes,
  });
  const steelFrameMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4b0,
    roughness: 0.26,
    metalness: 0.84,
    clippingPlanes: clipPlanes,
  });
  const bogieMat = new THREE.MeshStandardMaterial({
    color: 0x22262e,
    roughness: 0.64,
    metalness: 0.45,
    clippingPlanes: clipPlanes,
  });
  const interiorWallMat = new THREE.MeshStandardMaterial({
    color: 0xf2e6d0,
    emissive: 0xffd296,
    emissiveIntensity: 0.6,
    roughness: 0.72,
    clippingPlanes: clipPlanes,
  });
  emissiveList.push({
    material: interiorWallMat,
    nightIntensity: 0.64,
    dayIntensity: 0.32,
    snowIntensity: 0.66,
  });

  const seatMat = new THREE.MeshStandardMaterial({
    color: 0xaa2e32,
    roughness: 0.68,
    clippingPlanes: clipPlanes,
  });
  const strapMat = new THREE.MeshStandardMaterial({
    color: 0xeee0c2,
    roughness: 0.45,
    clippingPlanes: clipPlanes,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff6dc,
    emissive: 0xffebb8,
    emissiveIntensity: 1.38,
    roughness: 0.16,
    clippingPlanes: clipPlanes,
  });
  emissiveList.push({
    material: headlightMat,
    nightIntensity: 1.38,
    dayIntensity: 0.6,
    snowIntensity: 1.34,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff3c30,
    emissive: 0xff2218,
    emissiveIntensity: 1.28,
    roughness: 0.22,
    clippingPlanes: clipPlanes,
  });
  emissiveList.push({
    material: taillightMat,
    nightIntensity: 1.28,
    dayIntensity: 0.55,
    snowIntensity: 1.24,
  });
  const ledStripTex = createLedMatrixTexture('洪崖雨巷 · 方向', '#ffae34', '#0b0806');
  const ledStripMat = new THREE.MeshStandardMaterial({
    map: ledStripTex,
    emissiveMap: ledStripTex,
    emissive: 0xffae34,
    emissiveIntensity: 1.05,
    roughness: 0.25,
    clippingPlanes: clipPlanes,
  });
  emissiveList.push({
    material: ledStripMat,
    nightIntensity: 1.05,
    dayIntensity: 0.5,
    snowIntensity: 1.05,
  });
  const doorGreenLedMat = new THREE.MeshStandardMaterial({
    color: 0x4cff88,
    emissive: 0x2ae868,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    clippingPlanes: clipPlanes,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x101c2a,
    roughness: 0.1,
    metalness: 0.72,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    clippingPlanes: clipPlanes,
  });
  const cabGlassMat = new THREE.MeshStandardMaterial({
    color: 0x0b1420,
    roughness: 0.08,
    metalness: 0.82,
    transparent: true,
    opacity: 0.76,
    clippingPlanes: clipPlanes,
  });

  const carLength = 4.45;
  const carGap = 0.24;
  const carWidth = 1.88;

  // Helper: Sculpted Modern Curved Aerodynamic Metro Cab Nose (pointing +X in local coords!)
  function createAerodynamicCab(isLeadingHead: boolean): THREE.Group {
    const cab = new THREE.Group();

    // Smooth curved aerodynamic fiberglass nose profile (ExtrudeGeometry along Z)
    const noseShape = new THREE.Shape();
    noseShape.moveTo(0, 0.26);
    noseShape.lineTo(0.46, 0.26);
    noseShape.quadraticCurveTo(0.68, 0.28, 0.74, 0.48); // lower skirt curve
    noseShape.quadraticCurveTo(0.8, 0.78, 0.72, 1.12); // nose prow curve
    noseShape.quadraticCurveTo(0.62, 1.56, 0.46, 1.94); // raked panoramic windshield slope
    noseShape.quadraticCurveTo(0.32, 2.13, 0.0, 2.13); // aerodynamic roof fairing crown
    noseShape.closePath();

    const noseGeo = new THREE.ExtrudeGeometry(noseShape, {
      depth: carWidth - 0.16,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 4,
    });
    noseGeo.translate(0, 0, -(carWidth - 0.16) * 0.5);
    const noseMesh = new THREE.Mesh(noseGeo, silverMat);
    cab.add(noseMesh);

    // Sleek Chongqing crimson nose belt wrap + lower anti-climber skirt
    const crimsonWrapShape = new THREE.Shape();
    crimsonWrapShape.moveTo(0, 0.68);
    crimsonWrapShape.lineTo(0.76, 0.68);
    crimsonWrapShape.quadraticCurveTo(0.79, 0.82, 0.75, 0.96);
    crimsonWrapShape.lineTo(0, 0.96);
    crimsonWrapShape.closePath();
    const wrapGeo = new THREE.ExtrudeGeometry(crimsonWrapShape, {
      depth: carWidth - 0.1,
      bevelEnabled: true,
      bevelThickness: 0.065,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    wrapGeo.translate(0, 0, -(carWidth - 0.1) * 0.5);
    cab.add(new THREE.Mesh(wrapGeo, crimsonMat));

    // Lower rail-guard skirt + Scharfenberg front coupler pocket
    const plowSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, carWidth * 0.78), darkTrimMat);
    plowSkirt.position.set(0.56, 0.24, 0);
    cab.add(plowSkirt);

    const coupler = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.26, 8), darkTrimMat);
    coupler.rotation.z = Math.PI / 2;
    coupler.position.set(0.78, 0.34, 0);
    cab.add(coupler);

    // Flush Wrap-Around Panoramic Dark Windshield Group (tilted cleanly to match aerodynamic nose slope!)
    const wsGroup = new THREE.Group();
    wsGroup.position.set(0.66, 1.48, 0);
    wsGroup.rotation.z = 0.28; // matches raked fiberglass cab slope!

    // Outer matte-black wrap-around windshield mask bezel
    const wsBezel = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.82, carWidth * 0.82), darkTrimMat);
    wsGroup.add(wsBezel);

    // Glossy smoked panoramic front glass flush-mounted in front of bezel
    const wsPane = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, carWidth * 0.76), cabGlassMat);
    wsPane.position.x = 0.045;
    wsGroup.add(wsPane);

    // Glowing Amber LED Destination Strip (洪崖雨巷 · 方向) mounted behind upper windshield header!
    const destDisplay = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.22), ledStripMat);
    destDisplay.rotation.y = Math.PI / 2;
    destDisplay.position.set(0.072, 0.24, 0);
    wsGroup.add(destDisplay);

    // Twin delicate angled windshield wiper blades resting on lower panoramic glass!
    for (const wz of [-0.26, 0.24]) {
      const wiperArm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.34, 0.018), darkTrimMat);
      wiperArm.position.set(0.076, -0.22, wz);
      wiperArm.rotation.x = 0.42;
      wsGroup.add(wiperArm);
      const wiperBlade = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.28, 0.012), steelFrameMat);
      wiperBlade.position.set(0.08, -0.15, wz + 0.08);
      wiperBlade.rotation.x = 0.56;
      wsGroup.add(wiperBlade);
    }

    // Wrap-around dark side cab corner windows
    for (const sz of [-1, 1]) {
      const sideCabWin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.64, 0.04), cabGlassMat);
      sideCabWin.position.set(-0.2, -0.02, sz * (carWidth * 0.48));
      wsGroup.add(sideCabWin);
    }
    cab.add(wsGroup);

    // Sculpted Twin Dual-Optic Warm LED Headlights + Tiny Red Marker Lights!
    const mainLampMat = isLeadingHead ? headlightMat : taillightMat;
    const markerLampMat = isLeadingHead ? taillightMat : headlightMat;

    for (const lz of [-0.56, 0.56]) {
      const podRecess = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.36), darkTrimMat);
      podRecess.position.set(0.75, 0.62, lz);
      podRecess.rotation.y = lz > 0 ? -0.18 : 0.18;
      cab.add(podRecess);

      // Dual circular LED optics inside each headlamp recess
      for (const dz of [-0.075, 0.075]) {
        const optic = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 10), mainLampMat);
        optic.rotation.z = Math.PI / 2;
        optic.position.set(0.81, 0.62, lz + dz);
        cab.add(optic);
      }

      // Tiny sleek crimson marker LED beside main optic
      const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.05, 8), markerLampMat);
      marker.rotation.z = Math.PI / 2;
      marker.position.set(0.81, 0.72, lz * 1.15);
      cab.add(marker);
    }

    // Top central cab marker light on roof fairing
    const roofBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.24), mainLampMat);
    roofBeacon.position.set(0.36, 2.08, 0);
    cab.add(roofBeacon);

    return cab;
  }

  // Reusable underbody wheel/spring geometries
  const wheelGeo = new THREE.CylinderGeometry(0.175, 0.175, 0.095, 14);
  wheelGeo.rotateX(Math.PI / 2);
  const wheelFlangeGeo = new THREE.CylinderGeometry(0.195, 0.195, 0.024, 14);
  wheelFlangeGeo.rotateX(Math.PI / 2);
  const springGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.16, 8);

  for (let c = 0; c < 3; c++) {
    const cx = (c - 1) * (carLength + carGap);
    const car = new THREE.Group();
    car.position.x = cx;

    // Lower brushed-silver chassis & crimson Chongqing livery belt
    const lowerHull = new THREE.Mesh(
      new THREE.BoxGeometry(carLength, 0.74, carWidth),
      silverMat
    );
    lowerHull.position.y = 0.62;
    car.add(lowerHull);

    const redBelt = new THREE.Mesh(
      new THREE.BoxGeometry(carLength + 0.02, 0.26, carWidth + 0.03),
      crimsonMat
    );
    redBelt.position.y = 0.78;
    car.add(redBelt);

    const silverPinStripe = new THREE.Mesh(
      new THREE.BoxGeometry(carLength + 0.025, 0.045, carWidth + 0.04),
      steelFrameMat
    );
    silverPinStripe.position.y = 0.93;
    car.add(silverPinStripe);

    // Sculpted beveled upper roof crown & crimson header stripe
    const upperRoof = new THREE.Mesh(
      new THREE.BoxGeometry(carLength, 0.28, carWidth - 0.06),
      roofSilverMat
    );
    upperRoof.position.y = 1.94;
    car.add(upperRoof);

    const roofCrown = new THREE.Mesh(
      new THREE.BoxGeometry(carLength - 0.04, 0.12, carWidth - 0.34),
      roofSilverMat
    );
    roofCrown.position.y = 2.1;
    car.add(roofCrown);

    const roofCrimson = new THREE.Mesh(
      new THREE.BoxGeometry(carLength + 0.015, 0.11, carWidth + 0.025),
      crimsonMat
    );
    roofCrimson.position.y = 1.84;
    car.add(roofCrimson);

    // Detailed Rooftop HVAC Pods with Matte Recessed Louvered Grilles!
    for (const hx of [-1.18, 1.18]) {
      const hvacShell = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.15, 1.18), roofSilverMat);
      hvacShell.position.set(hx, 2.21, 0);
      car.add(hvacShell);

      const hvacRecess = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.04, 0.98), darkTrimMat);
      hvacRecess.position.set(hx, 2.285, 0);
      car.add(hvacRecess);

      // Louvered grille slats across each HVAC pod
      for (let lx = -0.44; lx <= 0.45; lx += 0.145) {
        const louver = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.94), steelFrameMat);
        louver.position.set(hx + lx, 2.295, 0);
        car.add(louver);
      }
      // Side intake louvers
      for (const sz of [-0.595, 0.595]) {
        const sideLouv = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.075, 0.02), darkTrimMat);
        sideLouv.position.set(hx, 2.21, sz);
        car.add(sideLouv);
      }
    }

    // Recessed lit passenger interior cavity (visible cleanly from front cutaway!)
    const backInteriorWall = new THREE.Mesh(
      new THREE.BoxGeometry(carLength - 0.18, 0.88, 0.14),
      interiorWallMat
    );
    backInteriorWall.position.set(0, 1.38, -carWidth * 0.42);
    car.add(backInteriorWall);

    const interiorCeiling = new THREE.Mesh(
      new THREE.BoxGeometry(carLength - 0.2, 0.08, carWidth - 0.28),
      interiorWallMat
    );
    interiorCeiling.position.set(0, 1.78, 0);
    car.add(interiorCeiling);

    const interiorFloor = new THREE.Mesh(
      new THREE.BoxGeometry(carLength - 0.2, 0.08, carWidth - 0.24),
      darkTrimMat
    );
    interiorFloor.position.set(0, 0.99, 0);
    car.add(interiorFloor);

    // Longitudinal subway seats, vertical steel stanchions & overhead 扶手吊环 handstraps!
    const benchBack = new THREE.Mesh(
      new THREE.BoxGeometry(carLength - 0.72, 0.26, 0.36),
      seatMat
    );
    benchBack.position.set(0, 1.15, -carWidth * 0.26);
    car.add(benchBack);

    const overheadRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, carLength - 0.55, 6),
      steelFrameMat
    );
    overheadRail.rotation.z = Math.PI / 2;
    overheadRail.position.set(0, 1.68, 0.08);
    car.add(overheadRail);

    // Hanging 扶手吊环 handstrap rings along the overhead rail!
    for (let sx = -1.65; sx <= 1.66; sx += 0.42) {
      const strapCord = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.09, 0.012), strapMat);
      strapCord.position.set(sx, 1.62, 0.08);
      car.add(strapCord);
      const strapRing = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.011, 5, 10), strapMat);
      strapRing.position.set(sx, 1.54, 0.08);
      car.add(strapRing);
    }

    for (let px = -1.5; px <= 1.5; px += 0.75) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.78, 6), steelFrameMat);
      pole.position.set(px, 1.38, 0.08);
      car.add(pole);
    }

    // Seated passenger silhouettes inside
    const riderMat = new THREE.MeshStandardMaterial({
      color: 0x262c38,
      roughness: 0.8,
      clippingPlanes: clipPlanes,
    });
    for (const rx of [-1.2, -0.35, 0.65, 1.35]) {
      const rider = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.52, 7), riderMat);
      rider.position.set(rx, 1.34, -carWidth * 0.22);
      car.add(rider);
      const rHead = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), riderMat);
      rHead.position.set(rx, 1.64, -carWidth * 0.22);
      car.add(rHead);
    }

    // Window mullions, silver window frames & etched vertical sliding-door seams on front side!
    const pillarPositions = [-carLength * 0.48, -1.42, -0.48, 0.48, 1.42, carLength * 0.48];
    for (const px of pillarPositions) {
      const pFront = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.86, 0.1), silverMat);
      pFront.position.set(px, 1.4, carWidth * 0.48);
      car.add(pFront);
    }

    // Crisp silver window frame moldings along upper & lower window sill
    for (const wy of [0.99, 1.81]) {
      const frameBar = new THREE.Mesh(new THREE.BoxGeometry(carLength - 0.12, 0.045, 0.08), steelFrameMat);
      frameBar.position.set(0, wy, carWidth * 0.495);
      car.add(frameBar);
    }

    // 3 Pairs of Double-Leaf Sliding Doors with etched center vertical seams, silver frames & status LEDs!
    for (const dx of [-1.42, 0.0, 1.42]) {
      // Etched dark vertical door parting seam from sill down into lower body
      const centerSeam = new THREE.Mesh(new THREE.BoxGeometry(0.018, 1.44, 0.03), darkTrimMat);
      centerSeam.position.set(dx, 1.08, carWidth * 0.506);
      car.add(centerSeam);

      // Left & right door pocket edge seams
      for (const sOff of [-0.36, 0.36]) {
        const edgeSeam = new THREE.Mesh(new THREE.BoxGeometry(0.014, 1.44, 0.025), darkTrimMat);
        edgeSeam.position.set(dx + sOff, 1.08, carWidth * 0.504);
        car.add(edgeSeam);
      }

      // Silver door threshold strip + tiny glowing green door status LED above door
      const threshold = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.03, 0.04), steelFrameMat);
      threshold.position.set(dx, 0.36, carWidth * 0.505);
      car.add(threshold);

      const statusLed = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.028, 0.03), doorGreenLedMat);
      statusLed.position.set(dx, 1.87, carWidth * 0.508);
      car.add(statusLed);
    }

    // Subtle translucent glass over front windows
    const frontGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(carLength - 0.24, 0.8),
      glassMat
    );
    frontGlass.position.set(0, 1.4, carWidth * 0.495);
    car.add(frontGlass);

    // Detailed Mechanical Underbody Bogies, Coil Springs, Axleboxes, Wheelsets & Equipment Boxes!
    const underEquip = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.24, 1.24), bogieMat);
    underEquip.position.set(0, 0.22, 0);
    car.add(underEquip);

    for (const bx of [-1.42, 1.42]) {
      const bogieFrame = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.18, 1.48), bogieMat);
      bogieFrame.position.set(bx, 0.26, 0);
      car.add(bogieFrame);

      // Secondary suspension coil springs visible along front bogie side
      for (const sz of [-0.68, 0.68]) {
        const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 0.09), steelFrameMat);
        sideBeam.position.set(bx, 0.25, sz);
        car.add(sideBeam);
        const spring = new THREE.Mesh(springGeo, steelFrameMat);
        spring.position.set(bx, 0.29, sz);
        car.add(spring);
      }

      // Twin steel axles + flanged wheelsets resting cleanly on top of rails
      for (const wx of [-0.36, 0.36]) {
        const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.32, 7), bogieMat);
        axle.rotation.x = Math.PI / 2;
        axle.position.set(bx + wx, 0.175, 0);
        car.add(axle);

        for (const wz of [-0.55, 0.55]) {
          const wheel = new THREE.Mesh(wheelGeo, steelFrameMat);
          wheel.position.set(bx + wx, 0.175, wz);
          car.add(wheel);
          const flange = new THREE.Mesh(wheelFlangeGeo, bogieMat);
          flange.position.set(bx + wx, 0.175, wz * 0.92);
          car.add(flange);
          const axleBox = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.12), bogieMat);
          axleBox.position.set(bx + wx, 0.19, wz * 1.16);
          car.add(axleBox);
        }
      }
    }

    // Attach sculpted aerodynamic cab ends on Car 0 (West) & Car 2 (East)
    if (c === 0 || c === 2) {
      const isEastHead = c === 2;
      const cab = createAerodynamicCab(isEastHead);
      cab.position.set(isEastHead ? carLength * 0.5 : -carLength * 0.5, 0, 0);
      if (!isEastHead) cab.rotation.y = Math.PI;
      car.add(cab);
    }

    train.add(car);

    // Articulated multi-ribbed accordion rubber gangway bellows between cars!
    if (c < 2) {
      const gx = cx + carLength * 0.5 + carGap * 0.5;
      for (let p = -1.5; p <= 1.5; p += 1.0) {
        const pleat = new THREE.Mesh(
          new THREE.BoxGeometry(0.055, 1.56, carWidth * 0.78 + (Math.abs(p) < 1 ? 0.04 : 0)),
          darkTrimMat
        );
        pleat.position.set(gx + p * 0.068, 1.28, 0);
        train.add(pleat);
      }
    }
  }

  return train;
}

export function buildTierUnderground(clipPlanes: THREE.Plane[]): UndergroundHandles {
  const group = new THREE.Group();
  group.name = 'tierUnderground';

  const snowMeshes: THREE.Object3D[] = [];
  const emissiveMaterials: DioramaLayerHandles['emissiveMaterials'] = [];
  const lights: DioramaLayerHandles['lights'] = [];
  const steamMeshes: THREE.Mesh[] = [];
  const swayingLanterns: THREE.Object3D[] = [];

  // Shared textures & materials
  const walnutTex = createWalnutTexture('plinth');
  const bedrockTex = createBedrockStrataTexture();
  const subwayTileTex = createSubwayTileTexture();
  const shelterBrickTex = createShelterBrickTexture();
  const lanternTex = createLanternTexture();
  const steamTex = createSteamWispTexture();

  const walnutMat = new THREE.MeshStandardMaterial({
    map: walnutTex,
    roughness: 0.68,
    metalness: 0.04,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xb89450,
    roughness: 0.5,
    metalness: 0.72,
  });
  const bedrockMat = new THREE.MeshStandardMaterial({
    map: bedrockTex,
    roughness: 0.92,
    metalness: 0.02,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x484d54,
    roughness: 0.88,
    metalness: 0.05,
  });
  const darkConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x2c3036,
    roughness: 0.9,
    metalness: 0.06,
  });

  // =========================================================================
  // 1. DARK-WALNUT & BRUSHED-BRASS MUSEUM EXHIBITION PLINTH
  // =========================================================================
  const plinthBottom = new THREE.Mesh(new THREE.BoxGeometry(26.4, 0.72, 22.4), walnutMat);
  plinthBottom.position.set(0, -7.24, 0);
  plinthBottom.receiveShadow = true;
  group.add(plinthBottom);

  const plinthTop = new THREE.Mesh(new THREE.BoxGeometry(25.1, 0.44, 21.1), walnutMat);
  plinthTop.position.set(0, -6.68, 0);
  plinthTop.receiveShadow = true;
  group.add(plinthTop);

  // Brushed brass perimeter trim rail around base
  const brassRim = new THREE.Mesh(new THREE.BoxGeometry(25.24, 0.09, 21.24), brassMat);
  brassRim.position.set(0, -6.46, 0);
  group.add(brassRim);

  // Engraved brushed-brass front museum nameplate
  const plaqueTex = createBrassPlaqueTexture();
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: plaqueTex,
    roughness: 0.32,
    metalness: 0.78,
  });
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.94, 0.08), plaqueMat);
  plaque.position.set(0, -7.12, 11.24);
  plaque.rotation.x = -0.14;
  group.add(plaque);

  // =========================================================================
  // 2. UNDERGROUND FLOOR, STRUCTURAL CEILING SLAB & BEDROCK SHELL
  // =========================================================================
  const floorSlab = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.18, 20.0), darkConcreteMat);
  floorSlab.position.set(0, -6.36, 0);
  floorSlab.receiveShadow = true;
  group.add(floorSlab);

  const ceilingSlab = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.28, 20.0), darkConcreteMat);
  ceilingSlab.position.set(0, -0.44, 0);
  group.add(ceilingSlab);

  // Solid stratified mountain sandstone bedrock on Back (-Z) and Left (-X) sides
  const backBedrock = new THREE.Mesh(new THREE.BoxGeometry(24.0, 5.82, 0.56), bedrockMat);
  backBedrock.position.set(0, -3.44, -9.72);
  group.add(backBedrock);

  // Left solid bedrock mass filling rear-left quadrant (behind subway wall)
  const leftBedrockMass = new THREE.Mesh(new THREE.BoxGeometry(14.6, 5.82, 12.6), bedrockMat);
  leftBedrockMass.position.set(-4.7, -3.44, -3.55);
  group.add(leftBedrockMass);

  // Stratified sandstone cross-section pillars & spandrel flanking right-side Air-Raid Shelter
  const rearRightBedrock = new THREE.Mesh(new THREE.BoxGeometry(9.4, 5.82, 1.5), bedrockMat);
  rearRightBedrock.position.set(7.3, -3.44, -9.05);
  group.add(rearRightBedrock);

  const upperCaveSpandrel = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.86, 12.4), bedrockMat);
  upperCaveSpandrel.position.set(6.95, -0.96, -3.6);
  group.add(upperCaveSpandrel);

  // Exposed subterranean drainage conduits & bolted iron flanges on Right Bedrock Wall (+X)
  const pipeMat = new THREE.MeshStandardMaterial({
    color: 0x5d6268,
    roughness: 0.58,
    metalness: 0.62,
  });
  const conduitSpecs: Array<[number, number, number]> = [
    [-2.15, -9.02, 0.32],
    [-3.45, -8.86, 0.44],
    [-4.88, -9.18, 0.28],
  ];
  for (const [py, pz, pr] of conduitSpecs) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr, 0.65, 14), pipeMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(11.88, py, pz);
    group.add(pipe);

    const bore = new THREE.Mesh(new THREE.CylinderGeometry(pr * 0.72, pr * 0.72, 0.68, 12), darkConcreteMat);
    bore.rotation.z = Math.PI / 2;
    bore.position.set(11.9, py, pz);
    group.add(bore);

    const flange = new THREE.Mesh(new THREE.CylinderGeometry(pr * 1.24, pr * 1.24, 0.1, 14), brassMat);
    flange.rotation.z = Math.PI / 2;
    flange.position.set(12.04, py, pz);
    group.add(flange);
  }

  // =========================================================================
  // 3. SUBTERRANEAN SUBWAY STATION (穿山地铁 · 洪崖雨巷站)
  // =========================================================================
  // Glazed ceramic tile platform back wall (z = +2.85)
  const subwayWallMat = new THREE.MeshStandardMaterial({
    map: subwayTileTex,
    roughness: 0.36,
    metalness: 0.08,
  });
  const subwayBackWall = new THREE.Mesh(new THREE.BoxGeometry(23.8, 5.75, 0.22), subwayWallMat);
  subwayBackWall.position.set(0, -3.44, 2.86);
  group.add(subwayBackWall);

  // True museum cutaway vault ribs: hug ONLY the back wall & vaulted ceiling,
  // stopping cleanly at the upper-front cutaway lip (ZERO bars crossing train or sign!)
  const ribCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -5.58, 2.94),
    new THREE.Vector3(0, -2.35, 3.06),
    new THREE.Vector3(0, -1.12, 4.15),
    new THREE.Vector3(0, -0.76, 6.45),
    new THREE.Vector3(0, -0.72, 9.72),
  ]);
  const ribGeo = new THREE.TubeGeometry(ribCurve, 22, 0.125, 8, false);
  for (let rx = -11.4; rx <= 11.45; rx += 2.28) {
    const rib = new THREE.Mesh(ribGeo, concreteMat);
    rib.position.x = rx;
    group.add(rib);
  }

  // Left & Right circular bolted concrete shield tunnel portal walls (x = ±11.82)
  // Clad outer cutaway sides with stratified Chongqing sandstone bedrock!
  for (const sx of [-11.82, 11.82]) {
    const portalWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, 5.75, 7.1), bedrockMat);
    portalWall.position.set(sx, -3.44, 6.4);
    group.add(portalWall);

    // Shield tunnel dark bore ring around train path (z = 7.45)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.2, 10, 24), concreteMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(sx + (sx < 0 ? 0.18 : -0.18), -4.52, 7.45);
    group.add(ring);

    const darkBore = new THREE.Mesh(
      new THREE.CylinderGeometry(1.62, 1.62, 0.3, 20),
      new THREE.MeshBasicMaterial({ color: 0x050608 })
    );
    darkBore.rotation.z = Math.PI / 2;
    darkBore.position.set(sx + (sx < 0 ? 0.08 : -0.08), -4.52, 7.45);
    group.add(darkBore);
  }

  // Subway Platform Deck (z = 2.95..6.05, y = -5.60)
  const platformMat = new THREE.MeshStandardMaterial({
    color: 0x5c6066,
    roughness: 0.44,
    metalness: 0.12,
  });
  const platform = new THREE.Mesh(new THREE.BoxGeometry(23.5, 0.72, 3.12), platformMat);
  platform.position.set(0, -5.94, 4.5);
  platform.receiveShadow = true;
  group.add(platform);

  // Bright yellow bumpy tactile paving (盲道) along platform edge
  const tactileMat = new THREE.MeshStandardMaterial({
    color: 0xdca822,
    roughness: 0.62,
    metalness: 0.05,
  });
  const tactileStrip = new THREE.Mesh(new THREE.BoxGeometry(23.2, 0.03, 0.34), tactileMat);
  tactileStrip.position.set(0, -5.565, 5.66);
  group.add(tactileStrip);

  const studGeo = new THREE.CylinderGeometry(0.032, 0.036, 0.025, 6);
  const studCount = 152;
  const studInst = new THREE.InstancedMesh(studGeo, tactileMat, studCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < studCount; i++) {
    const col = Math.floor(i / 2);
    const row = i % 2;
    dummy.position.set(-11.2 + col * 0.3, -5.545, 5.58 + row * 0.16);
    dummy.updateMatrix();
    studInst.setMatrixAt(i, dummy.matrix);
  }
  studInst.instanceMatrix.needsUpdate = true;
  group.add(studInst);

  // Subtle calibrated safety edge light bar along platform lip
  const edgeStripMat = new THREE.MeshStandardMaterial({
    color: 0xffd072,
    emissive: 0xffaa38,
    emissiveIntensity: 0.62,
    roughness: 0.3,
  });
  emissiveMaterials.push({
    material: edgeStripMat,
    nightIntensity: 0.62,
    dayIntensity: 0.42,
    snowIntensity: 0.65,
  });
  const edgeStrip = new THREE.Mesh(new THREE.BoxGeometry(23.2, 0.04, 0.06), edgeStripMat);
  edgeStrip.position.set(0, -5.58, 6.04);
  group.add(edgeStrip);

  // Recessed Ceiling Light Coves with Dark Aluminum Louver Baffles (ZERO whiteout!)
  const coveGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d4,
    emissive: 0xffe4bc,
    emissiveIntensity: 0.66, // Strictly below 0.92 bloom threshold!
    roughness: 0.4,
  });
  emissiveMaterials.push({
    material: coveGlowMat,
    nightIntensity: 0.66,
    dayIntensity: 0.48,
    snowIntensity: 0.68,
  });
  const louverMat = new THREE.MeshStandardMaterial({
    color: 0x262a30,
    roughness: 0.5,
    metalness: 0.6,
  });

  for (let lx = -8.4; lx <= 8.45; lx += 4.2) {
    const coveBox = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.16, 0.72), louverMat);
    coveBox.position.set(lx, -0.74, 4.55);
    group.add(coveBox);

    const lightPanel = new THREE.Mesh(new THREE.PlaneGeometry(2.72, 0.54), coveGlowMat);
    lightPanel.rotation.x = Math.PI / 2;
    lightPanel.position.set(lx, -0.825, 4.55);
    group.add(lightPanel);

    // Cross louver baffles across every light cove
    for (let bx = -1.1; bx <= 1.15; bx += 0.36) {
      const baffle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.1, 0.58), louverMat);
      baffle.position.set(lx + bx, -0.85, 4.55);
      group.add(baffle);
    }
  }

  // Crisp Calibrated Illuminated Subway Signboards (洪崖雨巷站 · HONGYA)
  const mainSubwaySignTex = createSignTexture({
    width: 640,
    height: 160,
    bg: '#161b24',
    border: '#d69c3e',
    accent: '#c22b2b',
    title: '洪崖雨巷站',
    subtitle: 'HONGYA YUXIANG STA. · 穿山轨道交通',
    textColor: '#f6f2e8',
    badgeText: '渝',
  });
  const subwaySignMat = new THREE.MeshStandardMaterial({
    map: mainSubwaySignTex,
    emissiveMap: mainSubwaySignTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.62, // Crisp & legible, zero whiteout
    roughness: 0.35,
  });
  emissiveMaterials.push({
    material: subwaySignMat,
    nightIntensity: 0.62,
    dayIntensity: 0.45,
    snowIntensity: 0.64,
  });

  const mainSignFrame = new THREE.Mesh(new THREE.BoxGeometry(5.55, 1.38, 0.14), louverMat);
  mainSignFrame.position.set(0, -3.22, 3.04);
  group.add(mainSignFrame);
  const mainSignFace = new THREE.Mesh(new THREE.PlaneGeometry(5.35, 1.24), subwaySignMat);
  mainSignFace.position.set(0, -3.22, 3.12);
  group.add(mainSignFace);

  // Side directional transfer signs
  const leftDirTex = createSignTexture({
    width: 384,
    height: 128,
    bg: '#1c2430',
    border: '#358c58',
    title: '← 2号线 · 李子坝',
    subtitle: 'TRANSFER TO LINE 2 MONORAIL',
    textColor: '#eef4f0',
  });
  const leftDirMat = new THREE.MeshStandardMaterial({
    map: leftDirTex,
    emissiveMap: leftDirTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.56,
    roughness: 0.35,
  });
  emissiveMaterials.push({
    material: leftDirMat,
    nightIntensity: 0.56,
    dayIntensity: 0.38,
    snowIntensity: 0.58,
  });
  const leftDirSign = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.92, 0.1), leftDirMat);
  leftDirSign.position.set(-6.9, -3.25, 3.04);
  group.add(leftDirSign);

  const rightDirTex = createSignTexture({
    width: 384,
    height: 128,
    bg: '#241818',
    border: '#d87a34',
    title: '防空洞老街出口 →',
    subtitle: 'EXIT B · SHIBATI & HOTPOT CAVE',
    textColor: '#f6ebd8',
  });
  const rightDirMat = new THREE.MeshStandardMaterial({
    map: rightDirTex,
    emissiveMap: rightDirTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.56,
    roughness: 0.35,
  });
  emissiveMaterials.push({
    material: rightDirMat,
    nightIntensity: 0.56,
    dayIntensity: 0.38,
    snowIntensity: 0.58,
  });
  const rightDirSign = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.92, 0.1), rightDirMat);
  rightDirSign.position.set(6.9, -3.25, 3.04);
  group.add(rightDirSign);

  // Platform benches (brushed steel + warm oak slats)
  const oakMat = new THREE.MeshStandardMaterial({ color: 0x8e5c34, roughness: 0.65 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa2ab, roughness: 0.32, metalness: 0.78 });
  for (const bx of [-5.2, 0.0, 5.2]) {
    const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.56), oakMat);
    benchSeat.position.set(bx, -5.12, 3.65);
    group.add(benchSeat);
    const benchBack = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, 0.07), oakMat);
    benchBack.position.set(bx, -4.92, 3.4);
    group.add(benchBack);
    for (const lx of [-0.82, 0.82]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.44), steelMat);
      leg.position.set(bx + lx, -5.36, 3.65);
      group.add(leg);
    }
  }

  // Waiting passengers on the subway platform
  const commuterSpecs: Array<[number, number, number, number, boolean]> = [
    [-5.4, 3.7, 0x2f435a, 0x20242c, true],
    [-2.4, 4.95, 0x8a3030, 0x22262e, false],
    [0.35, 3.7, 0x4b5642, 0x2a2622, true],
    [2.6, 5.02, 0xc28a38, 0x1e222a, false],
    [7.4, 4.88, 0x3b3348, 0x1e2026, false],
  ];
  for (const [px, pz, coat, pants, seated] of commuterSpecs) {
    const p = createMiniatureCommuter(coat, pants, seated);
    p.position.set(px, seated ? -5.45 : -5.58, pz);
    p.rotation.y = seated ? 0 : (Math.random() - 0.5) * 0.4;
    group.add(p);
  }

  // Subway Track Ballast, Concrete Crossties & Twin Steel Rails (z = 6.90, 8.00)
  const ballast = new THREE.Mesh(
    new THREE.BoxGeometry(23.5, 0.14, 3.3),
    new THREE.MeshStandardMaterial({ color: 0x25282e, roughness: 0.95 })
  );
  ballast.position.set(0, -6.22, 7.65);
  group.add(ballast);

  const tieGeo = new THREE.BoxGeometry(0.24, 0.1, 1.85);
  const tieCount = 38;
  const tieInst = new THREE.InstancedMesh(tieGeo, concreteMat, tieCount);
  for (let i = 0; i < tieCount; i++) {
    dummy.position.set(-11.2 + i * 0.6, -6.12, 7.45);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    tieInst.setMatrixAt(i, dummy.matrix);
  }
  tieInst.instanceMatrix.needsUpdate = true;
  group.add(tieInst);

  const railMat = new THREE.MeshStandardMaterial({
    color: 0xa4acb6,
    roughness: 0.25,
    metalness: 0.88,
  });
  for (const rz of [6.9, 8.0]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(23.6, 0.08, 0.07), railMat);
    rail.position.set(0, -6.04, rz);
    group.add(rail);
  }

  // Red-and-Silver Chongqing Metro Train gliding along track
  const metroTrain = buildChongqingMetroTrain(clipPlanes, emissiveMaterials);
  metroTrain.position.set(-1.5, -6.02, 7.45);
  group.add(metroTrain);

  // =========================================================================
  // 4. EYE-CATCHING AIR-RAID SHELTER UNDERGROUND HOTPOT CAVE (防空洞地下老火锅)
  //    Multi-ring red-brick & stone masonry portal, vaulted ribs, Edison festoons,
  //    4 boiling nine-grid tables + seated diners, warm bounced treasure-box glow!
  // =========================================================================
  const shelterBrickBump = createShelterBrickBumpTexture();
  const brothTex = createHotpotBrothTexture();

  const caveFloorMat = new THREE.MeshStandardMaterial({
    color: 0x563f32,
    emissive: 0x3b1a0c,
    emissiveIntensity: 0.22,
    roughness: 0.56,
    metalness: 0.08,
  });
  emissiveMaterials.push({
    material: caveFloorMat,
    nightIntensity: 0.22,
    dayIntensity: 0.06,
    snowIntensity: 0.24,
  });
  const caveFloor = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.14, 10.6), caveFloorMat);
  caveFloor.position.set(7.2, -6.24, -3.05);
  group.add(caveFloor);

  // Warm terracotta-brick vaulted subterranean tunnel shell with genuine brick bump relief & warm hearth bounce!
  const caveBrickMat = new THREE.MeshStandardMaterial({
    map: shelterBrickTex,
    bumpMap: shelterBrickBump,
    bumpScale: 0.08,
    color: 0xe6c0a4,
    emissive: 0x5e240e,
    emissiveIntensity: 0.28,
    roughness: 0.78,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  emissiveMaterials.push({
    material: caveBrickMat,
    nightIntensity: 0.28,
    dayIntensity: 0.08,
    snowIntensity: 0.3,
  });
  const caveVault = new THREE.Mesh(
    new THREE.CylinderGeometry(4.85, 4.85, 9.2, 24, 1, true, 0, Math.PI),
    caveBrickMat
  );
  caveVault.rotation.set(0, 0, Math.PI / 2);
  caveVault.scale.set(0.84, 1.0, 1.04); // arch height ~4.07, span z ~10.08
  caveVault.position.set(7.25, -5.25, -3.05);
  group.add(caveVault);

  // Lower stone-brick wainscoting walls along left/right vault springing lines
  const stoneWainscotMat = new THREE.MeshStandardMaterial({
    color: 0x6c5848,
    emissive: 0x2a1408,
    emissiveIntensity: 0.16,
    roughness: 0.84,
  });
  for (const wz of [-8.02, 1.92]) {
    const baseWall = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.15, 0.24), stoneWainscotMat);
    baseWall.position.set(7.25, -5.68, wz);
    group.add(baseWall);
  }

  // Vaulted stone masonry end-wall at back of cave (x = +2.68) with warm recessed deeper tunnel archway!
  const caveEndWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.2, 10.4), caveBrickMat);
  caveEndWall.position.set(2.68, -3.7, -3.05);
  group.add(caveEndWall);

  const deepArchRecessMat = new THREE.MeshStandardMaterial({
    map: shelterBrickTex,
    color: 0xb8764a,
    emissive: 0x6e2a0c,
    emissiveIntensity: 0.42,
    roughness: 0.85,
  });
  emissiveMaterials.push({
    material: deepArchRecessMat,
    nightIntensity: 0.42,
    dayIntensity: 0.16,
    snowIntensity: 0.44,
  });
  const deepArchRecess = new THREE.Mesh(
    new THREE.CylinderGeometry(1.52, 1.52, 0.16, 18, 1, false, 0, Math.PI),
    deepArchRecessMat
  );
  deepArchRecess.rotation.set(0, 0, Math.PI / 2);
  deepArchRecess.position.set(2.8, -5.58, -3.05);
  group.add(deepArchRecess);
  const deepArchFrame = new THREE.Mesh(
    new THREE.TorusGeometry(1.56, 0.16, 8, 18, Math.PI),
    stoneWainscotMat
  );
  deepArchFrame.rotation.y = Math.PI / 2;
  deepArchFrame.position.set(2.86, -5.58, -3.05);
  group.add(deepArchFrame);

  // 5 Arched Structural Brick/Stone Tunnel Ribs receding deep into the vault
  for (const rx of [3.25, 5.3, 7.35, 9.4, 11.35]) {
    const archRib = new THREE.Mesh(
      new THREE.TorusGeometry(4.78, 0.2, 8, 22, Math.PI),
      rx > 11 ? stoneWainscotMat : darkConcreteMat
    );
    archRib.rotation.y = Math.PI / 2;
    archRib.scale.set(1.03, 0.84, 1.0);
    archRib.position.set(rx, -5.25, -3.05);
    group.add(archRib);
  }

  // Seamless Multi-Ring Sculpted Red-Brick & Dressed Stone Masonry Portal framing the +X Cutaway Arch!
  const dressedStoneMat = new THREE.MeshStandardMaterial({
    color: 0x8b7b6b,
    emissive: 0x26180e,
    emissiveIntensity: 0.16,
    roughness: 0.84,
  });
  const redBrickRingMat = new THREE.MeshStandardMaterial({
    color: 0xa84632,
    emissive: 0x46180a,
    emissiveIntensity: 0.28,
    roughness: 0.78,
  });
  // Outer stone voussoirs (21 interlocked dressed wedge masonry blocks + prominent center keystone!)
  const outerCount = 21;
  const outerRz = 5.04;
  const outerRy = 4.16;
  for (let i = 0; i < outerCount; i++) {
    const frac = i / (outerCount - 1);
    const a = 0.04 * Math.PI + frac * 0.92 * Math.PI;
    const isKeystone = i === Math.floor(outerCount / 2);
    const vz = -3.05 + Math.cos(a) * outerRz;
    const vy = -5.25 + Math.sin(a) * outerRy;
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(isKeystone ? 0.42 : 0.34, isKeystone ? 0.56 : 0.42, isKeystone ? 0.68 : 0.74),
      dressedStoneMat
    );
    block.position.set(11.68, vy, vz);
    // Exact outward elliptical normal rotation around +X: local +Y -> (0, cos(rx), sin(rx))
    block.rotation.x = Math.atan2(Math.cos(a) / outerRz, Math.sin(a) / outerRy);
    group.add(block);
  }
  // Inner recessed warm red-brick masonry arch ring (19 interlocked terracotta brick voussoirs!)
  const innerCount = 19;
  const innerRz = 4.68;
  const innerRy = 3.84;
  for (let i = 0; i < innerCount; i++) {
    const frac = i / (innerCount - 1);
    const a = 0.04 * Math.PI + frac * 0.92 * Math.PI;
    const vz = -3.05 + Math.cos(a) * innerRz;
    const vy = -5.25 + Math.sin(a) * innerRy;
    const brickBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.32, 0.74),
      redBrickRingMat
    );
    brickBlock.position.set(11.46, vy, vz);
    brickBlock.rotation.x = Math.atan2(Math.cos(a) / innerRz, Math.sin(a) / innerRy);
    group.add(brickBlock);
  }
  // Rustic stone portal pilasters & base plinths flanking both sides of the shelter entrance
  for (const pz of [-8.02, 1.92]) {
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.35, 0.56), dressedStoneMat);
    pilaster.position.set(11.68, -5.62, pz);
    group.add(pilaster);
  }

  // Authentic Air-Raid Shelter Ventilation Duct & Vintage Red Civil-Defense Pressure Valve Wheel
  const ductPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 8.6, 10), pipeMat);
  ductPipe.rotation.z = Math.PI / 2;
  ductPipe.position.set(7.1, -2.55, -6.95);
  group.add(ductPipe);
  const valveRedMat = new THREE.MeshStandardMaterial({ color: 0xb82420, roughness: 0.42, metalness: 0.4 });
  const valveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 6, 14), valveRedMat);
  valveWheel.position.set(10.1, -4.15, -7.82);
  group.add(valveWheel);

  // Vintage Civil-Defense「人防防空洞 · 1969」Plaque mounted proudly right below the masonry keystone!
  const civilDefenseTex = createSignTexture({
    width: 320,
    height: 80,
    bg: '#4e463e',
    border: '#d44836',
    title: '★ 人防防空洞 · 1969 ★',
    textColor: '#f6e8d2',
    serif: true,
  });
  const civilDefenseMat = new THREE.MeshStandardMaterial({
    map: civilDefenseTex,
    emissiveMap: civilDefenseTex,
    emissive: 0xffd2a8,
    emissiveIntensity: 0.54,
    roughness: 0.52,
  });
  emissiveMaterials.push({
    material: civilDefenseMat,
    nightIntensity: 0.54,
    dayIntensity: 0.2,
    snowIntensity: 0.56,
  });
  const civilPlaque = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 2.45), civilDefenseMat);
  civilPlaque.position.set(11.84, -1.24, -3.05);
  group.add(civilPlaque);

  // Glowing Warm Carved Signboard (防空洞老火锅 · 1986) framed cleanly beneath the civil-defense plaque!
  const caveSignTex = createSignTexture({
    width: 512,
    height: 144,
    bg: '#561010',
    border: '#f6c252',
    title: '防空洞老火锅',
    subtitle: 'CHONGQING AIR-RAID SHELTER HOTPOT · 1986',
    textColor: '#ffe08a',
    serif: true,
    glowColor: '#ff5224',
  });
  const caveSignMat = new THREE.MeshStandardMaterial({
    map: caveSignTex,
    emissiveMap: caveSignTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.08,
    roughness: 0.34,
  });
  emissiveMaterials.push({
    material: caveSignMat,
    nightIntensity: 1.08,
    dayIntensity: 0.55,
    snowIntensity: 1.1,
  });
  const cavePortalSign = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.96, 4.15), caveSignMat);
  cavePortalSign.position.set(11.62, -2.02, -3.05);
  group.add(cavePortalSign);

  // 4 Crimson silk lanterns with gold collars hanging right under the Air-Raid Shelter archway
  const lanternMat = new THREE.MeshStandardMaterial({
    map: lanternTex,
    emissiveMap: lanternTex,
    emissive: 0xff4822,
    emissiveIntensity: 1.2,
    roughness: 0.42,
  });
  emissiveMaterials.push({
    material: lanternMat,
    nightIntensity: 1.2,
    dayIntensity: 0.42,
    snowIntensity: 1.24,
  });

  for (const lz of [-5.2, -3.8, -2.3, -0.9]) {
    const lGroup = new THREE.Group();
    lGroup.position.set(11.35, -2.56, lz);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.38, 5), brassMat);
    cord.position.y = -0.19;
    lGroup.add(cord);
    const capT = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.055, 10), brassMat);
    capT.position.y = -0.37;
    lGroup.add(capT);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), lanternMat);
    body.scale.set(1.0, 1.18, 1.0);
    body.position.y = -0.62;
    lGroup.add(body);
    const capB = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.055, 10), brassMat);
    capB.position.y = -0.87;
    lGroup.add(capB);
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.24, 6), brassMat);
    tassel.position.y = -1.02;
    lGroup.add(tassel);
    lGroup.userData.swayOffset = lz * 0.9;
    swayingLanterns.push(lGroup);
    group.add(lGroup);
  }

  // Warm Festoon Edison String Lights draped on black catenary cables along the inner brick vault!
  const festoonWireMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.82 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffeaad,
    emissive: 0xffab3a,
    emissiveIntensity: 1.28,
    roughness: 0.18,
  });
  emissiveMaterials.push({
    material: bulbMat,
    nightIntensity: 1.28,
    dayIntensity: 0.56,
    snowIntensity: 1.3,
  });
  const festoonRuns: Array<{ zStart: number; zEnd: number; yBase: number; sag: number; count: number }> = [
    { zStart: -5.5, zEnd: -5.5, yBase: -2.28, sag: 0.48, count: 9 },
    { zStart: -3.05, zEnd: -3.05, yBase: -1.78, sag: 0.42, count: 9 },
    { zStart: -0.6, zEnd: -0.6, yBase: -2.28, sag: 0.48, count: 9 },
  ];
  const edisonBulbGeo = new THREE.SphereGeometry(0.072, 8, 6);
  const socketGeo = new THREE.CylinderGeometry(0.026, 0.03, 0.06, 6);
  for (const fr of festoonRuns) {
    const fPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const fx = 3.2 + t * 8.0;
      const fz = THREE.MathUtils.lerp(fr.zStart, fr.zEnd, t);
      const fy = fr.yBase - Math.sin(t * Math.PI) * fr.sag;
      fPts.push(new THREE.Vector3(fx, fy, fz));
    }
    const fCurve = new THREE.CatmullRomCurve3(fPts);
    const fWire = new THREE.Mesh(new THREE.TubeGeometry(fCurve, 18, 0.014, 4, false), festoonWireMat);
    group.add(fWire);

    for (let i = 1; i <= fr.count; i++) {
      const t = i / (fr.count + 1);
      const p = fCurve.getPoint(t);
      const sock = new THREE.Mesh(socketGeo, brassMat);
      sock.position.set(p.x, p.y - 0.03, p.z);
      group.add(sock);
      const bulb = new THREE.Mesh(edisonBulbGeo, bulbMat);
      bulb.scale.set(0.88, 1.22, 0.88);
      bulb.position.set(p.x, p.y - 0.1, p.z);
      group.add(bulb);
    }
  }

  // 4 Detailed Round Wooden Hotpot Tables with Boiling Crimson Nine-Grid Pots, Chopsticks, Bowls & Seated Diners!
  const tableWoodMat = new THREE.MeshStandardMaterial({ color: 0x6a3c22, roughness: 0.58 });
  const redStoolMat = new THREE.MeshStandardMaterial({ color: 0xba2822, roughness: 0.52 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xd49648, roughness: 0.28, metalness: 0.8 });
  const brothMat = new THREE.MeshStandardMaterial({
    map: brothTex,
    emissiveMap: brothTex,
    color: 0xe62e14,
    emissive: 0xff5218,
    emissiveIntensity: 1.24,
    roughness: 0.18,
  });
  emissiveMaterials.push({
    material: brothMat,
    nightIntensity: 1.24,
    dayIntensity: 0.72,
    snowIntensity: 1.28,
  });

  // Positioned cleanly so the front pair shines invitingly right from Key 1 Hero AND Cave Closeup!
  const caveTables: Array<[number, number]> = [
    [5.35, -5.05],
    [9.45, -4.85],
    [5.55, -1.15],
    [9.55, -1.2],
  ];
  caveTables.forEach(([tx, tz], idx) => {
    const tbl = buildHotpotTableSet(
      tableWoodMat,
      redStoolMat,
      copperMat,
      brothMat,
      steamTex,
      steamMeshes,
      idx + 1
    );
    tbl.position.set(tx, -6.17, tz);
    group.add(tbl);
  });

  // Vintage glowing wall poster on back of hotpot cave (positioned neatly above the recessed inner passage arch!)
  const cavePosterTex = createSignTexture({
    width: 288,
    height: 112,
    bg: '#421410',
    border: '#e4aa4e',
    title: '老灶红油 · 巴适得板',
    subtitle: '毛肚 · 鸭肠 · 黄喉 · 鲜鹅肠',
    textColor: '#ffe098',
    serif: true,
  });
  const cavePosterMat = new THREE.MeshStandardMaterial({
    map: cavePosterTex,
    emissiveMap: cavePosterTex,
    emissive: 0xffd292,
    emissiveIntensity: 0.68,
    roughness: 0.48,
  });
  emissiveMaterials.push({
    material: cavePosterMat,
    nightIntensity: 0.68,
    dayIntensity: 0.34,
    snowIntensity: 0.72,
  });
  const cavePoster = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 1.25), cavePosterMat);
  cavePoster.rotation.y = Math.PI / 2;
  cavePoster.position.set(2.84, -2.95, -3.05);
  group.add(cavePoster);

  // =========================================================================
  // 5. MUSEUM LOW-GLARE FRESNEL ACRYLIC CUTAWAY & BRUSHED-BRASS FRAME
  // =========================================================================
  const acrylicMat = createAcrylicGlassMaterial();
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(23.8, 5.78), acrylicMat);
  frontGlass.position.set(0, -3.44, 10.02);
  frontGlass.renderOrder = 8;
  group.add(frontGlass);

  const rightGlass = new THREE.Mesh(new THREE.PlaneGeometry(19.8, 5.78), acrylicMat);
  rightGlass.rotation.y = Math.PI / 2;
  rightGlass.position.set(12.02, -3.44, 0);
  rightGlass.renderOrder = 8;
  group.add(rightGlass);

  // Brushed brass corner posts & mullions framing the museum cutaway window
  const cornerPosts: Array<[number, number]> = [
    [-12.02, 10.02],
    [12.02, 10.02],
    [12.02, -10.02],
    [-12.02, -10.02],
  ];
  for (const [cx, cz] of cornerPosts) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 6.08, 0.16), brassMat);
    post.position.set(cx, -3.44, cz);
    group.add(post);
  }
  const frontTopRail = new THREE.Mesh(new THREE.BoxGeometry(24.16, 0.1, 0.12), brassMat);
  frontTopRail.position.set(0, -0.5, 10.02);
  group.add(frontTopRail);

  const rightTopRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 20.16), brassMat);
  rightTopRail.position.set(12.02, -0.5, 0);
  group.add(rightTopRail);

  // =========================================================================
  // 6. CALIBRATED UNDERGROUND POINT LIGHTS (Crisp Station + Rich Golden Hotpot Cave)
  // =========================================================================
  // Controlled falloff inside station chamber so zero hot glare spills onto walnut plinth or train roof!
  const stationLightL = new THREE.PointLight(0xffe6cc, 5.4, 8.8, 2.0);
  stationLightL.position.set(-4.6, -1.65, 4.4);
  group.add(stationLightL);
  lights.push({ light: stationLightL, nightIntensity: 5.4, dayIntensity: 4.4, snowIntensity: 5.8 });

  const stationLightR = new THREE.PointLight(0xffe6cc, 5.4, 8.8, 2.0);
  stationLightR.position.set(4.6, -1.65, 4.4);
  group.add(stationLightR);
  lights.push({ light: stationLightR, nightIntensity: 5.4, dayIntensity: 4.4, snowIntensity: 5.8 });

  // Subtle dedicated gallery accent light for the engraved brass nameplate on front plinth
  const plaqueLight = new THREE.PointLight(0xffeed4, 2.6, 6.8, 1.8);
  plaqueLight.position.set(0, -6.2, 12.6);
  group.add(plaqueLight);
  lights.push({ light: plaqueLight, nightIntensity: 2.6, dayIntensity: 1.4, snowIntensity: 2.6 });

  // Rich inviting warm amber-red bounced lighting inside the Air-Raid Shelter Hotpot Cave!
  const caveWarmLight = new THREE.PointLight(0xff8c3e, 30.0, 13.5, 1.5);
  caveWarmLight.position.set(6.8, -2.7, -3.05);
  group.add(caveWarmLight);
  lights.push({ light: caveWarmLight, nightIntensity: 30.0, dayIntensity: 20.0, snowIntensity: 32.0 });

  const cavePortalLight = new THREE.PointLight(0xffa04a, 18.5, 9.8, 1.65);
  cavePortalLight.position.set(10.35, -3.45, -3.05);
  group.add(cavePortalLight);
  lights.push({ light: cavePortalLight, nightIntensity: 18.5, dayIntensity: 13.0, snowIntensity: 20.0 });

  const caveHearthBounce = new THREE.PointLight(0xff5e22, 12.0, 8.2, 1.6);
  caveHearthBounce.position.set(9.1, -4.95, -3.05);
  group.add(caveHearthBounce);
  lights.push({ light: caveHearthBounce, nightIntensity: 12.0, dayIntensity: 8.5, snowIntensity: 13.5 });

  // Batch static sub-meshes inside metroTrain & underground tier to keep draw calls ultra-low (60 FPS locked!)
  optimizeStaticGroup(metroTrain);
  optimizeStaticGroup(group, [metroTrain, ...swayingLanterns, ...steamMeshes]);

  // Animation state
  let subwayX = -2.0;

  function update(simTime: number, _dt: number, convergence: boolean): void {
    // Smooth deterministic metro cycle: pauses gracefully at station or speeds to hero center during Convergence
    if (convergence) {
      // During Space Convergence, smoothly align metro train right in the sunlit/lit station showcase!
      const wave = Math.sin(simTime * 1.15) * 4.2;
      subwayX = wave;
    } else {
      // 18-second loop: glide in from West -> gentle 4.5s station stop at x=0.4 -> glide out East
      const cycle = ((simTime % 18) + 18) % 18;
      if (cycle < 6.0) {
        const u = cycle / 6.0;
        const easeOut = 1 - Math.pow(1 - u, 3);
        subwayX = -21.0 + easeOut * 21.4;
      } else if (cycle < 10.5) {
        subwayX = 0.4;
      } else if (cycle < 16.5) {
        const u = (cycle - 10.5) / 6.0;
        const easeIn = u * u * u;
        subwayX = 0.4 + easeIn * 21.6;
      } else {
        subwayX = -21.0;
      }
    }
    metroTrain.position.x = subwayX;

    // Gentle hotpot steam rise & lantern sway
    for (const w of steamMeshes) {
      const ph = (w.userData.steamPhase as number) + simTime * 1.05;
      const baseY = w.userData.baseY as number;
      w.position.y = baseY + (ph % 1.0) * 0.45;
      const fade = Math.sin((ph % 1.0) * Math.PI);
      (w.material as THREE.MeshBasicMaterial).opacity = 0.5 * fade;
    }
    for (const l of swayingLanterns) {
      const off = l.userData.swayOffset as number;
      l.rotation.z = Math.sin(simTime * 1.4 + off) * 0.035;
    }
  }

  return {
    group,
    snowMeshes,
    emissiveMaterials,
    lights,
    update,
    getSubwayX: () => subwayX,
  };
}
