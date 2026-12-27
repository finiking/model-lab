import * as THREE from 'three';
import {
  createApartmentWindowTexture,
  createLedMatrixTexture,
  createMosaicFacadeTexture,
  createSignTexture,
} from '../textures';
import { optimizeStaticGroup } from './mergeStatic';
import type { DioramaLayerHandles } from '../types';

export interface SkyRailHandles extends DioramaLayerHandles {
  update: (simTime: number, dt: number, convergence: boolean) => void;
  getMonorailX: () => number;
  getCablewayT: () => number;
  getGondolaLocalPos: () => THREE.Vector3;
}

/**
 * Add a recessed lived-in Chongqing apartment window:
 * - Dark aluminum frame, sill + weathered rainwater drip streaks below sill
 * - Optional 3D protruding wrought-iron security cage (凸出式防盗网) with sloped rain hood,
 *   miniature terracotta potted plants & colorful drying laundry hints!
 * - Optional external AC compressor with copper drain pipe & steel support brackets
 */
function addChongqingApartmentWindow(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  lit: boolean,
  hasCage: boolean,
  hasAC: boolean,
  winMatLit: THREE.MeshStandardMaterial,
  winMatDark: THREE.MeshStandardMaterial,
  cageMat: THREE.MeshStandardMaterial,
  acMat: THREE.MeshStandardMaterial,
  darkMat: THREE.MeshStandardMaterial,
  facingSign: 1 | -1 = 1,
  detailSeed = 0
): void {
  const dz = facingSign * 0.04;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.08), darkMat);
  frame.position.set(x, y, z + dz * 0.5);
  parent.add(frame);

  const pane = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    lit ? winMatLit : winMatDark
  );
  pane.position.set(x, y, z + facingSign * 0.085);
  if (facingSign < 0) pane.rotation.y = Math.PI;
  parent.add(pane);

  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.075, 0.18), acMat);
  sill.position.set(x, y - h * 0.5 - 0.04, z + facingSign * 0.09);
  parent.add(sill);

  // Subtle weathered rain-drip streaks beneath window sill corners!
  const stainMat = new THREE.MeshBasicMaterial({
    color: 0x241f1c,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  for (const sx of [-w * 0.44, w * 0.44]) {
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.34), stainMat);
    streak.position.set(x + sx, y - h * 0.5 - 0.24, z + facingSign * 0.015);
    if (facingSign < 0) streak.rotation.y = Math.PI;
    parent.add(streak);
  }

  if (hasCage) {
    const depth = 0.28;
    const cz = z + facingSign * (depth * 0.5 + 0.04);
    const frontZ = z + facingSign * (depth + 0.04);
    const barCount = 5;
    for (let i = 0; i <= barCount; i++) {
      const bx = x - w * 0.48 + (i / barCount) * (w * 0.96);
      const vbar = new THREE.Mesh(new THREE.BoxGeometry(0.022, h * 0.98, 0.022), cageMat);
      vbar.position.set(bx, y, frontZ);
      parent.add(vbar);
    }
    for (const sy of [-h * 0.46, 0, h * 0.46]) {
      const hbar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.022, 0.022), cageMat);
      hbar.position.set(x, y + sy, frontZ);
      parent.add(hbar);
    }
    for (const sx of [-w * 0.48, w * 0.48]) {
      for (const sy of [-h * 0.46, 0, h * 0.46]) {
        const sideBar = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, depth), cageMat);
        sideBar.position.set(x + sx, y + sy, cz);
        parent.add(sideBar);
      }
    }
    // Bottom cage grating shelf
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.02, depth), cageMat);
    shelf.position.set(x, y - h * 0.46, cz);
    parent.add(shelf);

    // Classic sloped corrugated rain-hood canopy (防盗网雨棚) on alternate cages
    if (detailSeed % 2 === 0) {
      const hoodMat = new THREE.MeshStandardMaterial({
        color: detailSeed % 4 === 0 ? 0x265c84 : 0x28624a,
        roughness: 0.46,
        metalness: 0.35,
      });
      const hood = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, 0.032, depth + 0.14), hoodMat);
      hood.position.set(x, y + h * 0.52, cz + facingSign * 0.04);
      hood.rotation.x = facingSign * 0.22;
      parent.add(hood);
    }

    // Miniature terracotta potted plants perched on the protruding security cage ledge!
    if (detailSeed % 3 !== 2) {
      const potMat = new THREE.MeshStandardMaterial({ color: 0xa85232, roughness: 0.78 });
      const plantMat = new THREE.MeshStandardMaterial({ color: 0x346b32, roughness: 0.75 });
      const numPots = detailSeed % 2 === 0 ? 2 : 1;
      for (let p = 0; p < numPots; p++) {
        const px = x - 0.24 + p * 0.46;
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.048, 0.1, 7), potMat);
        pot.position.set(px, y - h * 0.46 + 0.06, cz + facingSign * 0.04);
        parent.add(pot);
        const foliage = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 6), plantMat);
        foliage.scale.set(1.1, 0.9, 1.0);
        foliage.position.set(px, y - h * 0.46 + 0.15, cz + facingSign * 0.04);
        parent.add(foliage);
      }
    }

    // Tiny colorful drying laundry hints hung on a horizontal bamboo pole projecting from select cages!
    if (detailSeed % 3 === 1) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, w * 1.15, 5),
        new THREE.MeshStandardMaterial({ color: 0x9c7c48, roughness: 0.7 })
      );
      pole.rotation.z = Math.PI / 2;
      pole.position.set(x, y + 0.18, frontZ + facingSign * 0.08);
      parent.add(pole);

      const laundryPalette = [0xd85a4a, 0x62a8d8, 0xe8d8a2, 0xe6e8ec, 0x4ca678];
      for (let k = 0; k < 2; k++) {
        const lMat = new THREE.MeshStandardMaterial({
          color: laundryPalette[(detailSeed + k * 2) % laundryPalette.length],
          roughness: 0.85,
          side: THREE.DoubleSide,
        });
        const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.025), lMat);
        cloth.position.set(x - 0.18 + k * 0.36, y + 0.01, frontZ + facingSign * 0.085);
        cloth.rotation.z = (k === 0 ? 0.06 : -0.05);
        parent.add(cloth);
      }
    }
  }

  if (hasAC) {
    const acX = x + w * 0.5 + 0.25;
    const acY = y - h * 0.22;
    const acZ = z + facingSign * 0.18;
    const acBox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.29, 0.22), acMat);
    acBox.position.set(acX, acY, acZ);
    parent.add(acBox);
    // Steel L-brackets supporting AC compressor
    for (const bx of [-0.14, 0.14]) {
      const brk = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.24), darkMat);
      brk.position.set(acX + bx, acY - 0.16, acZ - facingSign * 0.02);
      parent.add(brk);
    }
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.032, 10), darkMat);
    fan.rotation.x = Math.PI / 2;
    fan.position.set(acX - 0.04, acY, acZ + facingSign * 0.11);
    parent.add(fan);
    // Snaking insulated AC refrigerant/drain pipe entering wall
    const acPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.26, 5), darkMat);
    acPipe.position.set(acX + 0.18, acY + 0.04, acZ - facingSign * 0.06);
    acPipe.rotation.z = 0.28;
    parent.add(acPipe);
  }
}

/**
 * Refined 4-Car Chongqing CRT Line 2 Straddle Monorail:
 * - Sculpted aerodynamic front/rear curved fiberglass noses (ExtrudeGeometry)
 * - Flush raked dark panoramic windshield with upper sun-visor brow & wiper blade
 * - Crisp glowing emerald LED destination display (2号线 · 较场口)
 * - Multi-pleat articulated dark accordion gangway bellows between cars
 * - Detailed rubber-tire straddle bogie skirts with wheel hatches hugging the concrete beam
 */
function buildCRTLine2Monorail(
  clipPlanes: THREE.Plane[],
  emissiveList: DioramaLayerHandles['emissiveMaterials']
): THREE.Group {
  const train = new THREE.Group();

  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xe8ecef,
    roughness: 0.26,
    metalness: 0.28,
    clippingPlanes: clipPlanes,
  });
  const greenMat = new THREE.MeshStandardMaterial({
    color: 0x196e46, // Crisp Chongqing CRT Line 2 emerald
    roughness: 0.3,
    metalness: 0.22,
    clippingPlanes: clipPlanes,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xbac4ce,
    roughness: 0.26,
    metalness: 0.72,
    clippingPlanes: clipPlanes,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1a1f26,
    roughness: 0.56,
    metalness: 0.28,
    clippingPlanes: clipPlanes,
  });
  const interiorMat = new THREE.MeshStandardMaterial({
    color: 0xf6ebd4,
    emissive: 0xffd596,
    emissiveIntensity: 0.78,
    roughness: 0.65,
    clippingPlanes: clipPlanes,
  });
  emissiveList.push({
    material: interiorMat,
    nightIntensity: 0.78,
    dayIntensity: 0.28,
    snowIntensity: 0.84,
  });

  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x26754e,
    roughness: 0.72,
    clippingPlanes: clipPlanes,
  });
  const strapMat = new THREE.MeshStandardMaterial({
    color: 0xe8d8b4,
    roughness: 0.5,
    clippingPlanes: clipPlanes,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x101c2a,
    roughness: 0.1,
    metalness: 0.72,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    clippingPlanes: clipPlanes,
  });
  const cabGlassMat = new THREE.MeshStandardMaterial({
    color: 0x0b1520,
    roughness: 0.08,
    metalness: 0.82,
    transparent: true,
    opacity: 0.78,
    clippingPlanes: clipPlanes,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff6dc,
    emissive: 0xffe6aa,
    emissiveIntensity: 1.42,
    roughness: 0.18,
    clippingPlanes: clipPlanes,
  });
  emissiveList.push({ material: headMat, nightIntensity: 1.42, dayIntensity: 0.45, snowIntensity: 1.38 });

  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff3b2c,
    emissive: 0xff2218,
    emissiveIntensity: 1.35,
    roughness: 0.22,
    clippingPlanes: clipPlanes,
  });
  emissiveList.push({ material: tailMat, nightIntensity: 1.35, dayIntensity: 0.45, snowIntensity: 1.32 });

  const destTex = createLedMatrixTexture('2号线 · 较场口', '#4dff9c', '#081610');
  const destMat = new THREE.MeshStandardMaterial({
    map: destTex,
    emissiveMap: destTex,
    emissive: 0x58ffa8,
    emissiveIntensity: 1.12,
    roughness: 0.22,
    clippingPlanes: clipPlanes,
  });
  emissiveList.push({ material: destMat, nightIntensity: 1.12, dayIntensity: 0.42, snowIntensity: 1.12 });

  const carLen = 2.68;
  const carGap = 0.18;
  const carW = 1.66;
  const numCars = 4;

  // Helper: Aerodynamic curved fiberglass CRT Line 2 Monorail cab nose (+X facing locally!)
  function createMonorailCab(isEastHead: boolean): THREE.Group {
    const cab = new THREE.Group();

    const noseShape = new THREE.Shape();
    noseShape.moveTo(0, 0.06);
    noseShape.lineTo(0.46, 0.06);
    noseShape.quadraticCurveTo(0.66, 0.1, 0.72, 0.32); // sculpted lower prow
    noseShape.quadraticCurveTo(0.76, 0.62, 0.66, 0.94); // curved nose cheek
    noseShape.quadraticCurveTo(0.56, 1.36, 0.42, 1.68); // raked panoramic windshield brow
    noseShape.quadraticCurveTo(0.28, 1.82, 0.0, 1.82); // aerodynamic roof fairing
    noseShape.closePath();

    const noseGeo = new THREE.ExtrudeGeometry(noseShape, {
      depth: carW - 0.14,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.05,
      bevelSegments: 4,
    });
    noseGeo.translate(0, 0, -(carW - 0.14) * 0.5);
    cab.add(new THREE.Mesh(noseGeo, whiteMat));

    // Emerald-green chevron wrap across curved nose
    const greenWrapShape = new THREE.Shape();
    greenWrapShape.moveTo(0, 0.3);
    greenWrapShape.lineTo(0.74, 0.3);
    greenWrapShape.quadraticCurveTo(0.77, 0.46, 0.72, 0.58);
    greenWrapShape.lineTo(0, 0.58);
    greenWrapShape.closePath();
    const gGeo = new THREE.ExtrudeGeometry(greenWrapShape, {
      depth: carW - 0.08,
      bevelEnabled: true,
      bevelThickness: 0.055,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    gGeo.translate(0, 0, -(carW - 0.08) * 0.5);
    cab.add(new THREE.Mesh(gGeo, greenMat));

    // Flush raked dark panoramic cab windshield + sun-visor brow + wiper blade + LED destination strip!
    const wsGroup = new THREE.Group();
    wsGroup.position.set(0.61, 1.24, 0);
    wsGroup.rotation.z = 0.27;

    const wsBezel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, carW * 0.82), darkMat);
    wsGroup.add(wsBezel);

    const wsPane = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.66, carW * 0.76), cabGlassMat);
    wsPane.position.x = 0.04;
    wsGroup.add(wsPane);

    // Sculpted overhanging aerodynamic windshield visor brow
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, carW * 0.8), darkMat);
    visor.position.set(0.06, 0.36, 0);
    wsGroup.add(visor);

    // Crisp glowing emerald LED destination display flush on upper windshield brow!
    const destPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.21), destMat);
    destPanel.rotation.y = Math.PI / 2;
    destPanel.position.set(0.072, 0.21, 0);
    wsGroup.add(destPanel);

    // Angled windshield wiper blade
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.3, 0.016), silverMat);
    wiper.position.set(0.066, -0.17, 0.12);
    wiper.rotation.x = 0.55;
    wsGroup.add(wiper);

    cab.add(wsGroup);

    // Sculpted recessed twin warm LED headlights + red marker lamps
    const lampM = isEastHead ? headMat : tailMat;
    const markerM = isEastHead ? tailMat : headMat;
    for (const lz of [-0.46, 0.46]) {
      const recess = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.3), darkMat);
      recess.position.set(0.7, 0.38, lz);
      recess.rotation.y = lz > 0 ? -0.16 : 0.16;
      cab.add(recess);

      const mainLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.05, 10), lampM);
      mainLamp.rotation.z = Math.PI / 2;
      mainLamp.position.set(0.76, 0.38, lz);
      cab.add(mainLamp);

      const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 8), markerM);
      marker.rotation.z = Math.PI / 2;
      marker.position.set(0.76, 0.47, lz * 1.16);
      cab.add(marker);
    }

    return cab;
  }

  for (let c = 0; c < numCars; c++) {
    const cx = (c - (numCars - 1) * 0.5) * (carLen + carGap);
    const car = new THREE.Group();
    car.position.x = cx;

    // Detailed Straddle-Beam Rubber-Tire Bogie Skirts with wheel-inspection hatches & guide-wheel bulges!
    for (const sz of [-0.46, 0.46]) {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(carLen - 0.12, 0.6, 0.26), darkMat);
      skirt.position.set(0, -0.22, sz);
      car.add(skirt);
      const trimStripe = new THREE.Mesh(new THREE.BoxGeometry(carLen - 0.1, 0.11, 0.28), silverMat);
      trimStripe.position.set(0, 0.02, sz);
      car.add(trimStripe);
      // Recessed bogie wheel-inspection hatches & rubber tire wheel-arches hugging the concrete beam
      for (const bx of [-0.78, 0.78]) {
        const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.32, 0.04), silverMat);
        hatch.position.set(bx, -0.26, sz + (sz > 0 ? 0.13 : -0.13));
        car.add(hatch);
        const guideWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10), darkMat);
        guideWheel.position.set(bx, -0.44, sz * 0.72);
        car.add(guideWheel);
      }
    }

    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(carLen, 0.64, carW), whiteMat);
    lowerBody.position.y = 0.38;
    lowerBody.castShadow = true;
    car.add(lowerBody);

    const greenBand = new THREE.Mesh(new THREE.BoxGeometry(carLen + 0.015, 0.28, carW + 0.025), greenMat);
    greenBand.position.y = 0.44;
    car.add(greenBand);
    const silverBelt = new THREE.Mesh(new THREE.BoxGeometry(carLen + 0.02, 0.075, carW + 0.03), silverMat);
    silverBelt.position.y = 0.63;
    car.add(silverBelt);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(carLen, 0.26, carW - 0.08), whiteMat);
    roof.position.y = 1.65;
    roof.castShadow = true;
    car.add(roof);
    const roofCrown = new THREE.Mesh(new THREE.BoxGeometry(carLen - 0.04, 0.09, carW - 0.34), whiteMat);
    roofCrown.position.y = 1.8;
    car.add(roofCrown);
    const roofGreen = new THREE.Mesh(new THREE.BoxGeometry(carLen + 0.01, 0.09, carW + 0.02), greenMat);
    roofGreen.position.y = 1.54;
    car.add(roofGreen);

    // Louvered rooftop HVAC pod
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.13, 1.04), silverMat);
    hvac.position.y = 1.9;
    car.add(hvac);
    const hvacGrille = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.03, 0.84), darkMat);
    hvacGrille.position.y = 1.97;
    car.add(hvacGrille);

    // Recessed illuminated passenger cabin interior
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(carLen - 0.14, 0.82, 0.12), interiorMat);
    backWall.position.set(0, 1.11, -carW * 0.41);
    car.add(backWall);

    const ceilPanel = new THREE.Mesh(new THREE.BoxGeometry(carLen - 0.16, 0.07, carW - 0.24), interiorMat);
    ceilPanel.position.set(0, 1.49, 0);
    car.add(ceilPanel);

    const seatRow = new THREE.Mesh(new THREE.BoxGeometry(carLen - 0.45, 0.22, 0.34), seatMat);
    seatRow.position.set(0, 0.84, -carW * 0.24);
    car.add(seatRow);

    const railBar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, carLen - 0.4, 6), silverMat);
    railBar.rotation.z = Math.PI / 2;
    railBar.position.set(0, 1.4, 0.08);
    car.add(railBar);

    for (let hx = -0.9; hx <= 0.95; hx += 0.45) {
      const strapRing = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 6, 10), strapMat);
      strapRing.position.set(hx, 1.29, 0.08);
      car.add(strapRing);
    }

    // Window mullions, silver window frames & etched sliding-door seams
    for (const px of [-carLen * 0.47, -0.52, 0.52, carLen * 0.47]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.82, 0.1), whiteMat);
      mullion.position.set(px, 1.11, carW * 0.47);
      car.add(mullion);
    }
    for (const wy of [0.71, 1.51]) {
      const wFrame = new THREE.Mesh(new THREE.BoxGeometry(carLen - 0.1, 0.04, 0.07), silverMat);
      wFrame.position.set(0, wy, carW * 0.485);
      car.add(wFrame);
    }
    for (const dx of [-0.52, 0.52]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.016, 1.32, 0.025), darkMat);
      seam.position.set(dx, 0.88, carW * 0.506);
      car.add(seam);
    }

    const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(carLen - 0.22, 0.78), glassMat);
    frontGlass.position.set(0, 1.11, carW * 0.49);
    car.add(frontGlass);

    if (c === 0 || c === numCars - 1) {
      const isEastHead = c === numCars - 1;
      const cab = createMonorailCab(isEastHead);
      cab.position.set(isEastHead ? carLen * 0.5 : -carLen * 0.5, 0, 0);
      if (!isEastHead) cab.rotation.y = Math.PI;
      car.add(cab);
    }

    train.add(car);

    // Articulated 4-pleat dark rubber accordion gangway bellows between cars!
    if (c < numCars - 1) {
      const gx = cx + carLen * 0.5 + carGap * 0.5;
      for (let p = -1.5; p <= 1.5; p += 1.0) {
        const pleat = new THREE.Mesh(
          new THREE.BoxGeometry(0.044, 1.48, carW * 0.78 + (Math.abs(p) < 1 ? 0.045 : 0)),
          darkMat
        );
        pleat.position.set(gx + p * 0.052, 1.0, 0);
        train.add(pleat);
      }
    }
  }

  return train;
}

/**
 * Refined iconic crimson-and-cream Yangtze River Cableway Gondola (长江索道):
 * - Articulated 4-wheel grooved roller trolley carriage riding directly on the twin cables
 * - Curved steel swan-neck hanger arm & suspension yoke
 * - Sculpted beveled cream roof crown with roof vents, wrap-around window frames & safety bars
 * - Warm lit interior showing overhead stainless handrails, straps & 5 standing passengers
 * - Lower crimson hull with brushed-chrome rub-rail & crisp 长江索道 livery plaque
 */
function buildYangtzeCablewayGondola(
  emissiveList: DioramaLayerHandles['emissiveMaterials']
): THREE.Group {
  const gondola = new THREE.Group();

  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xc42424,
    roughness: 0.32,
    metalness: 0.22,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xf4e8d0,
    roughness: 0.38,
    metalness: 0.1,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x454c56,
    roughness: 0.38,
    metalness: 0.76,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd0d8e0,
    roughness: 0.22,
    metalness: 0.88,
  });
  const darkFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1c2128,
    roughness: 0.45,
    metalness: 0.42,
  });
  const interiorGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4ae,
    emissive: 0xffb852,
    emissiveIntensity: 0.94,
    roughness: 0.48,
  });
  emissiveList.push({
    material: interiorGlowMat,
    nightIntensity: 0.94,
    dayIntensity: 0.28,
    snowIntensity: 0.98,
  });

  // 1. Articulated 4-Wheel Roller Trolley Carriage gripping BOTH suspension cables (local y = 0)
  const trolleyFrame = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.14, 0.38), steelMat);
  trolleyFrame.position.y = 0.07;
  gondola.add(trolleyFrame);

  for (const wx of [-0.62, -0.22, 0.22, 0.62]) {
    for (const wz of [-0.14, 0.14]) {
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.075, 12), chromeMat);
      roller.rotation.x = Math.PI / 2;
      roller.position.set(wx, 0.01, wz);
      gondola.add(roller);
    }
    const axlePin = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.44, 6), steelMat);
    axlePin.rotation.x = Math.PI / 2;
    axlePin.position.set(wx, 0.01, 0);
    gondola.add(axlePin);
  }

  // Sculpted steel swan-neck hanger truss & shock-absorber suspension yoke
  const hangerCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.36, 0.02, 0),
    new THREE.Vector3(-0.48, -0.34, 0.04),
    new THREE.Vector3(-0.56, -0.76, 0),
  ]);
  const hangerCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.36, 0.02, 0),
    new THREE.Vector3(0.48, -0.34, 0.04),
    new THREE.Vector3(0.56, -0.76, 0),
  ]);
  gondola.add(new THREE.Mesh(new THREE.TubeGeometry(hangerCurveL, 10, 0.042, 6, false), steelMat));
  gondola.add(new THREE.Mesh(new THREE.TubeGeometry(hangerCurveR, 10, 0.042, 6, false), steelMat));

  const crossBrace = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.06, 0.08), steelMat);
  crossBrace.position.set(0, -0.36, 0.02);
  gondola.add(crossBrace);

  const yoke = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.11, 0.28), steelMat);
  yoke.position.set(0, -0.75, 0);
  gondola.add(yoke);

  // 2. Gondola Cabin Body (local y = -0.80 down to -2.06)
  // Sculpted beveled cream roof crown + twin ventilation hatches
  const cabinRoof = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.15, 1.28), creamMat);
  cabinRoof.position.y = -0.84;
  gondola.add(cabinRoof);
  const roofCrown = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 1.06), creamMat);
  roofCrown.position.y = -0.75;
  gondola.add(roofCrown);
  for (const vx of [-0.62, 0.62]) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.32), steelMat);
    vent.position.set(vx, -0.7, 0);
    gondola.add(vent);
  }

  // Warm illuminated cabin interior ceiling & recessed backdrop + overhead chrome handrails!
  const cabinCeil = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.07, 1.08), interiorGlowMat);
  cabinCeil.position.y = -0.94;
  gondola.add(cabinCeil);
  const cabinCore = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.56, 0.9), interiorGlowMat);
  cabinCore.position.y = -1.23;
  gondola.add(cabinCore);

  // Visible chrome interior handrail bars & passenger silhouettes inside panoramic windows
  for (const rz of [-0.48, 0.48]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.34, 6), chromeMat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, -1.32, rz);
    gondola.add(rail);
  }
  const silMat = new THREE.MeshStandardMaterial({ color: 0x241e1c, roughness: 0.8 });
  for (const [px, pz, hSc] of [
    [-0.82, 0.18, 0.96],
    [-0.36, -0.14, 1.04],
    [0.08, 0.2, 0.92],
    [0.48, -0.16, 1.02],
    [0.86, 0.12, 0.98],
  ] as const) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.092, 0.42 * hSc, 7), silMat);
    p.position.set(px, -1.3, pz);
    gondola.add(p);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 6), silMat);
    hd.position.set(px, -1.04 * hSc, pz);
    gondola.add(hd);
  }

  // Wrap-around dark window mullions, cream corner posts & horizontal glass safety frames!
  for (const px of [-1.24, -0.58, 0.0, 0.58, 1.24]) {
    for (const pz of [-0.6, 0.6]) {
      const isCorner = Math.abs(px) > 1.0;
      const mul = new THREE.Mesh(
        new THREE.BoxGeometry(isCorner ? 0.12 : 0.065, 0.62, isCorner ? 0.12 : 0.06),
        isCorner ? creamMat : darkFrameMat
      );
      mul.position.set(px, -1.22, pz);
      gondola.add(mul);
    }
  }
  for (const px of [-1.24, 1.24]) {
    const endMullion = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.06), darkFrameMat);
    endMullion.position.set(px, -1.22, 0);
    gondola.add(endMullion);
  }
  const winBelt = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.055, 1.28), darkFrameMat);
  winBelt.position.y = -1.5;
  gondola.add(winBelt);

  // Lower crimson gondola hull with brushed-chrome rub-rail bumper strip
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.54, 1.26), crimsonMat);
  lowerHull.position.y = -1.78;
  lowerHull.castShadow = true;
  gondola.add(lowerHull);

  const rubRail = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.05, 1.32), chromeMat);
  rubRail.position.y = -1.98;
  gondola.add(rubRail);

  const livTex = createSignTexture({
    width: 320,
    height: 84,
    bg: '#b42222',
    border: '#f2ddb2',
    title: '长江索道',
    subtitle: 'YANGTZE RIVER CABLEWAY',
    textColor: '#fff4da',
    serif: true,
  });
  const livMat = new THREE.MeshStandardMaterial({
    map: livTex,
    emissiveMap: livTex,
    emissive: 0xffd2a8,
    emissiveIntensity: 0.56,
    roughness: 0.34,
  });
  emissiveList.push({ material: livMat, nightIntensity: 0.56, dayIntensity: 0.22, snowIntensity: 0.6 });

  for (const sz of [-0.638, 0.638]) {
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 0.44), livMat);
    plaque.position.set(0, -1.76, sz);
    if (sz < 0) plaque.rotation.y = Math.PI;
    gondola.add(plaque);
  }

  return gondola;
}

/** Build an authentic crisp X-braced steel lattice Yangtze Cableway support pylon tower with warning beacons */
function buildCablewayPylon(
  baseX: number,
  baseY: number,
  baseZ: number,
  topY: number,
  steelMat: THREE.MeshStandardMaterial,
  beaconMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const h = topY - baseY;
  const botW = 0.96;
  const topW = 0.5;

  const corners: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const cornerAt = (idx: number, t: number): THREE.Vector3 => {
    const [sx, sz] = corners[idx];
    const w = THREE.MathUtils.lerp(botW, topW, t) * 0.5;
    return new THREE.Vector3(baseX + sx * w, baseY + t * h, baseZ + sz * w);
  };

  // Helper to place slender steel strut between two 3D points
  const strutGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.0, 4);
  const addStrut = (p0: THREE.Vector3, p1: THREE.Vector3, radScale = 1.0) => {
    const m = new THREE.Mesh(strutGeo, steelMat);
    const len = p0.distanceTo(p1);
    m.scale.set(radScale, len, radScale);
    m.position.copy(p0).add(p1).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize());
    g.add(m);
  };

  // 4 tapered main steel corner chords
  for (let c = 0; c < 4; c++) {
    addStrut(cornerAt(c, 0), cornerAt(c, 1), 2.8);
  }

  // 8 lattice bays with horizontal perimeter rings AND crisp diagonal X-bracing on ALL 4 faces!
  const levels = 8;
  for (let i = 0; i < levels; i++) {
    const t0 = i / levels;
    const t1 = (i + 1) / levels;
    for (let f = 0; f < 4; f++) {
      const fNext = (f + 1) % 4;
      const a0 = cornerAt(f, t0);
      const b0 = cornerAt(fNext, t0);
      const a1 = cornerAt(f, t1);
      const b1 = cornerAt(fNext, t1);
      // Horizontal tie at top of bay
      addStrut(a1, b1, 1.4);
      // Crisp X-bracing diagonals on every bay face!
      addStrut(a0, b1, 0.95);
      addStrut(b0, a1, 0.95);
    }
  }

  // Top maintenance gallery platform + safety guardrail + grooved twin cable saddles + red aviation warning beacons!
  const platformDeck = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.09, 1.48), steelMat);
  platformDeck.position.set(baseX, topY - 0.18, baseZ);
  g.add(platformDeck);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.18, 1.38), steelMat);
  saddle.position.set(baseX, topY + 0.08, baseZ);
  g.add(saddle);

  // Twin curved cable-saddle cheek plates flanking suspension cables
  for (const dz of [-0.14, 0.14]) {
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 0.08), steelMat);
    shoe.position.set(baseX, topY + 0.16, baseZ + dz);
    g.add(shoe);
  }

  // Aviation warning beacon mast + glowing crimson dome beacon
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.42, 6), steelMat);
  mast.position.set(baseX, topY + 0.34, baseZ);
  g.add(mast);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 7), beaconMat);
  beacon.position.set(baseX, topY + 0.56, baseZ);
  g.add(beacon);

  return g;
}

export function buildTierSkyRail(clipPlanes: THREE.Plane[]): SkyRailHandles {
  const group = new THREE.Group();
  group.name = 'tierSkyRail';

  const snowMeshes: THREE.Object3D[] = [];
  const emissiveMaterials: DioramaLayerHandles['emissiveMaterials'] = [];
  const lights: DioramaLayerHandles['lights'] = [];

  const creamMosaic = createMosaicFacadeTexture('cream');
  const terraMosaic = createMosaicFacadeTexture('terracotta');
  const concreteMosaic = createMosaicFacadeTexture('concrete');
  const winTex1 = createApartmentWindowTexture(1); // warm tungsten living room
  const winTex2 = createApartmentWindowTexture(2); // cool fluorescent study/kitchen w/ blinds
  const winTex3 = createApartmentWindowTexture(3); // soft peach-amber bedroom
  const winTex4 = createApartmentWindowTexture(4); // neutral warm-cream kitchen/hall

  const creamMat = new THREE.MeshStandardMaterial({
    map: creamMosaic.map,
    bumpMap: creamMosaic.bumpMap,
    bumpScale: 0.05,
    roughness: 0.84,
    metalness: 0.04,
  });
  const terraMat = new THREE.MeshStandardMaterial({
    map: terraMosaic.map,
    bumpMap: terraMosaic.bumpMap,
    bumpScale: 0.05,
    roughness: 0.84,
    metalness: 0.04,
  });
  const concreteWallMat = new THREE.MeshStandardMaterial({
    map: concreteMosaic.map,
    bumpMap: concreteMosaic.bumpMap,
    bumpScale: 0.05,
    roughness: 0.86,
  });
  const concreteStructMat = new THREE.MeshStandardMaterial({
    color: 0x82868c,
    roughness: 0.82,
    metalness: 0.06,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x262b32,
    roughness: 0.55,
    metalness: 0.55,
  });
  const cageGreenMat = new THREE.MeshStandardMaterial({
    color: 0x1e4d3a,
    roughness: 0.62,
    metalness: 0.42,
  });
  const acUnitMat = new THREE.MeshStandardMaterial({
    color: 0xb6b4ac,
    roughness: 0.68,
    metalness: 0.15,
  });
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xbac2cc,
    roughness: 0.28,
    metalness: 0.82,
  });
  const matteSnowMat = new THREE.MeshStandardMaterial({
    color: 0xd0dae6,
    roughness: 0.92,
    metalness: 0.0,
  });

  const litWinMatA = new THREE.MeshStandardMaterial({
    map: winTex1,
    emissiveMap: winTex1,
    emissive: 0xffd292,
    emissiveIntensity: 0.74,
    roughness: 0.35,
  });
  emissiveMaterials.push({
    material: litWinMatA,
    nightIntensity: 0.74,
    dayIntensity: 0.12,
    snowIntensity: 0.78,
  });

  const litWinMatCool = new THREE.MeshStandardMaterial({
    map: winTex2,
    emissiveMap: winTex2,
    emissive: 0xc2e0f8,
    emissiveIntensity: 0.66,
    roughness: 0.35,
  });
  emissiveMaterials.push({
    material: litWinMatCool,
    nightIntensity: 0.66,
    dayIntensity: 0.1,
    snowIntensity: 0.7,
  });

  const litWinMatPeach = new THREE.MeshStandardMaterial({
    map: winTex3,
    emissiveMap: winTex3,
    emissive: 0xffb874,
    emissiveIntensity: 0.62,
    roughness: 0.35,
  });
  emissiveMaterials.push({
    material: litWinMatPeach,
    nightIntensity: 0.62,
    dayIntensity: 0.1,
    snowIntensity: 0.68,
  });

  const litWinMatB = new THREE.MeshStandardMaterial({
    map: winTex4,
    emissiveMap: winTex4,
    emissive: 0xffe4b8,
    emissiveIntensity: 0.56,
    roughness: 0.35,
  });
  emissiveMaterials.push({
    material: litWinMatB,
    nightIntensity: 0.56,
    dayIntensity: 0.1,
    snowIntensity: 0.62,
  });
  const litWinPalette = [litWinMatA, litWinMatCool, litWinMatPeach, litWinMatB];

  const darkWinMat = new THREE.MeshStandardMaterial({
    color: 0x1a222c,
    roughness: 0.22,
    metalness: 0.55,
  });

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff3b2c,
    emissive: 0xff2618,
    emissiveIntensity: 1.38,
    roughness: 0.2,
  });
  emissiveMaterials.push({
    material: beaconMat,
    nightIntensity: 1.38,
    dayIntensity: 0.4,
    snowIntensity: 1.38,
  });

  // =========================================================================
  // 1. ARCHITECTURAL DATUM PLATFORM UNDER TIER +1 REAR SKYLINE
  // =========================================================================
  const skyBaseDeck = new THREE.Mesh(
    new THREE.BoxGeometry(23.8, 0.18, 6.8),
    new THREE.MeshStandardMaterial({ color: 0x32363d, roughness: 0.9 })
  );
  skyBaseDeck.position.set(0, 3.84, -6.35);
  group.add(skyBaseDeck);

  // =========================================================================
  // 2. LIZIBA MONORAIL-THROUGH-BUILDING (李子坝单轨穿楼)
  //    Shifted cleanly West to x = [-7.0 .. +1.6] (width = 8.6, center = -2.7)
  //    leaving a WIDE OPEN 5.8m+ East monorail showcase span (+1.6..+7.4)!
  //    Tunnel cavity: y = [7.85 .. 11.65], z = [-7.85 .. -4.55] — ZERO CLIPPING!
  // =========================================================================
  const lizibaW = 8.6;
  const lizibaX = -2.7; // spans [-7.0 .. +1.6]
  const lizibaZ = -6.2; // spans [-9.2 .. -3.2]

  // 2A. Lower Podium Floors 1-2 (y = 3.92..7.85)
  const lowerPodium = new THREE.Mesh(new THREE.BoxGeometry(lizibaW, 3.93, 6.0), creamMat);
  lowerPodium.position.set(lizibaX, 5.885, lizibaZ);
  lowerPodium.castShadow = true;
  lowerPodium.receiveShadow = true;
  group.add(lowerPodium);

  // 2B. Upper Apartment Floors 6-8 (y = 11.65..15.85)
  const upperTower = new THREE.Mesh(new THREE.BoxGeometry(lizibaW, 4.2, 6.0), creamMat);
  upperTower.position.set(lizibaX, 13.75, lizibaZ);
  upperTower.castShadow = true;
  upperTower.receiveShadow = true;
  group.add(upperTower);

  // Terracotta architectural string-course bands across Liziba tower
  for (const by of [7.82, 11.68, 15.72]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(lizibaW + 0.14, 0.24, 6.14), terraMat);
    band.position.set(lizibaX, by, lizibaZ);
    group.add(band);
  }

  // 2C. Front Tunnel Cheek Wall (Floors 3-5, z = -4.55..-3.20)
  const frontCheek = new THREE.Mesh(new THREE.BoxGeometry(lizibaW, 3.8, 1.35), creamMat);
  frontCheek.position.set(lizibaX, 9.75, -3.875);
  frontCheek.castShadow = true;
  frontCheek.receiveShadow = true;
  group.add(frontCheek);

  // 2D. Back Tunnel Cheek Wall (Floors 3-5, z = -9.20..-7.85)
  const backCheek = new THREE.Mesh(new THREE.BoxGeometry(lizibaW, 3.8, 1.35), creamMat);
  backCheek.position.set(lizibaX, 9.75, -8.525);
  backCheek.castShadow = true;
  group.add(backCheek);

  // 2E. Internal Hollow Tunnel Warm Recessed Rim Lighting + Illuminated Station Fascia
  const tunnelStripMat = new THREE.MeshStandardMaterial({
    color: 0xffe6ba,
    emissive: 0xffc66e,
    emissiveIntensity: 0.96,
    roughness: 0.35,
  });
  emissiveMaterials.push({
    material: tunnelStripMat,
    nightIntensity: 0.96,
    dayIntensity: 0.45,
    snowIntensity: 1.0,
  });

  const tunnelCeilingStrip = new THREE.Mesh(new THREE.BoxGeometry(lizibaW - 0.3, 0.1, 0.56), tunnelStripMat);
  tunnelCeilingStrip.position.set(lizibaX, 11.56, lizibaZ);
  group.add(tunnelCeilingStrip);

  const internalPlatform = new THREE.Mesh(new THREE.BoxGeometry(lizibaW - 0.1, 0.32, 0.95), concreteStructMat);
  internalPlatform.position.set(lizibaX, 8.22, -7.35);
  group.add(internalPlatform);

  // Crisp bright「李子坝站 · LIZIBA」fascia sign + warm portal inner rim strips!
  const lizibaSignTex = createSignTexture({
    width: 448,
    height: 112,
    bg: '#145638',
    border: '#e2f2e8',
    title: '李子坝站 · LIZIBA',
    subtitle: 'CRT LINE 2 · MONORAIL THROUGH BUILDING',
    textColor: '#ffffff',
    glowColor: '#3ee892',
  });
  const lizibaSignMat = new THREE.MeshStandardMaterial({
    map: lizibaSignTex,
    emissiveMap: lizibaSignTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.88,
    roughness: 0.34,
  });
  emissiveMaterials.push({
    material: lizibaSignMat,
    nightIntensity: 0.88,
    dayIntensity: 0.45,
    snowIntensity: 0.9,
  });

  const westPortalX = lizibaX - lizibaW * 0.5 - 0.04; // -7.04
  const eastPortalX = lizibaX + lizibaW * 0.5 + 0.04; // +1.64

  // Internal acoustic baffle ribs lining the hollow Liziba monorail tunnel interior
  for (let rx = lizibaX - 3.6; rx <= lizibaX + 3.6; rx += 1.44) {
    const baffleTop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 3.25), concreteStructMat);
    baffleTop.position.set(rx, 11.42, lizibaZ);
    group.add(baffleTop);
  }

  const hazardYellowMat = new THREE.MeshStandardMaterial({ color: 0xe6b420, roughness: 0.48 });

  // Crisp stepped architectural concrete portal collar + steel gantry brackets for「李子坝站 · LIZIBA」!
  for (const px of [westPortalX, eastPortalX]) {
    const dir = px > 0 ? 1 : -1;
    // Outer chamfered architectural concrete portal collar
    const collarTop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 4.1), concreteStructMat);
    collarTop.position.set(px, 11.74, lizibaZ);
    group.add(collarTop);

    const lintelInner = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 3.66), darkMetalMat);
    lintelInner.position.set(px + dir * 0.14, 11.54, lizibaZ);
    group.add(lintelInner);

    for (const jz of [-4.46, -7.94]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.02, 0.36), concreteStructMat);
      jamb.position.set(px, 9.76, jz);
      group.add(jamb);
      // Lower clearance safety warning stripe on portal jamb base
      const warnBand = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.24, 0.38), hazardYellowMat);
      warnBand.position.set(px, 8.2, jz);
      group.add(warnBand);
    }

    // Warm recessed rim light strip lining the portal arch soffit & jambs
    const topRim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 3.24), tunnelStripMat);
    topRim.position.set(px, 11.44, lizibaZ);
    group.add(topRim);

    // Steel gantry truss frame proudly suspending「李子坝站 · LIZIBA」illuminated signboard!
    for (const gz of [-7.72, -4.68]) {
      const gantryArm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.08), darkMetalMat);
      gantryArm.position.set(px + dir * 0.16, 12.16, gz);
      group.add(gantryArm);
      const gantryDiag = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.06), darkMetalMat);
      gantryDiag.position.set(px + dir * 0.14, 12.36, gz);
      gantryDiag.rotation.z = dir * -0.58;
      group.add(gantryDiag);
    }

    const signBacking = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.82, 3.5), darkMetalMat);
    signBacking.position.set(px + dir * 0.2, 12.12, lizibaZ);
    group.add(signBacking);
    const portalSign = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.74, 3.38), lizibaSignMat);
    portalSign.position.set(px + dir * 0.24, 12.12, lizibaZ);
    group.add(portalSign);
  }

  // Front facade windows: mixed warm/cool tungsten room glows, 3D protruding 防盗网 cages with
  // potted plants & colorful drying laundry hints, weathered rain streaks & external AC compressors!
  const lizibaFloors = [4.95, 6.55, 8.75, 10.45, 12.65, 14.35];
  const lizibaCols = [-5.85, -4.28, -2.7, -1.12, 0.45];
  for (let fi = 0; fi < lizibaFloors.length; fi++) {
    const fy = lizibaFloors[fi];
    for (let ci = 0; ci < lizibaCols.length; ci++) {
      const fx = lizibaCols[ci];
      const seed = fi * 7 + ci * 3 + 1;
      const lit = seed % 5 !== 0;
      const winM = litWinPalette[(fi * 3 + ci) % litWinPalette.length];
      addChongqingApartmentWindow(
        group,
        fx,
        fy,
        -3.2,
        0.96,
        0.9,
        lit,
        fi >= 1 && (fi + ci) % 2 === 0,
        fi >= 1 && (fi * 3 + ci) % 3 === 1,
        winM,
        darkWinMat,
        cageGreenMat,
        acUnitMat,
        darkMetalMat,
        1,
        seed
      );
    }
  }

  // East-facing (+X) windows on upper & lower floors of Liziba (strictly outside tunnel opening)
  for (const fy of [5.3, 6.7, 12.75, 14.35]) {
    for (const fz of [-7.75, -4.65]) {
      const wIdx = Math.abs(Math.round(fy * 2 + fz)) % litWinPalette.length;
      const sidePane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.08, 0.88),
        litWinPalette[wIdx]
      );
      sidePane.rotation.y = Math.PI / 2;
      sidePane.position.set(lizibaX + lizibaW * 0.5 + 0.02, fy, fz);
      group.add(sidePane);
    }
  }

  // Liziba Rooftop: Parapet Wall with weathered drip trim, Stair Bulkhead Penthouse,
  // Stainless Water Tanks + Piping, Classic Solar Water Heater (太阳能热水器) &「重庆 · 山城」Neon Sign!
  const parapetH = 0.48;
  const parapetF = new THREE.Mesh(new THREE.BoxGeometry(lizibaW, parapetH, 0.24), concreteStructMat);
  parapetF.position.set(lizibaX, 15.85 + parapetH * 0.5, -3.32);
  const parapetB = parapetF.clone();
  parapetB.position.z = -9.08;
  const parapetL = new THREE.Mesh(new THREE.BoxGeometry(0.24, parapetH, 6.0), concreteStructMat);
  parapetL.position.set(lizibaX - lizibaW * 0.5 + 0.12, 15.85 + parapetH * 0.5, lizibaZ);
  const parapetR = parapetL.clone();
  parapetR.position.x = lizibaX + lizibaW * 0.5 - 0.12;
  group.add(parapetF, parapetB, parapetL, parapetR);

  // Subtle weathered rain-drip streaks descending below roof parapet coping
  const roofStainMat = new THREE.MeshBasicMaterial({
    color: 0x201c19,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  for (let rx = lizibaX - 3.6; rx <= lizibaX + 3.6; rx += 1.2) {
    const drip = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.55), roofStainMat);
    drip.position.set(rx, 15.42, -3.185);
    group.add(drip);
  }

  const lizibaSnow = new THREE.Mesh(new THREE.BoxGeometry(lizibaW - 0.5, 0.1, 5.5), matteSnowMat);
  lizibaSnow.position.set(lizibaX, 15.9, lizibaZ);
  lizibaSnow.visible = false;
  snowMeshes.push(lizibaSnow);
  group.add(lizibaSnow);

  // Concrete Stair Bulkhead Penthouse with steel roof-access door, louvered vent & rooftop antenna mast
  const penthouse = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.6, 2.25), concreteWallMat);
  penthouse.position.set(lizibaX - 2.15, 16.64, -7.2);
  penthouse.castShadow = true;
  group.add(penthouse);
  const penthouseCoping = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.12, 2.42), concreteStructMat);
  penthouseCoping.position.set(lizibaX - 2.15, 17.46, -7.2);
  group.add(penthouseCoping);
  const roofDoor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.22, 0.08), darkMetalMat);
  roofDoor.position.set(lizibaX - 2.15, 16.46, -6.06);
  group.add(roofDoor);
  const antennaMast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.032, 2.1, 6), stainlessMat);
  antennaMast.position.set(lizibaX - 3.1, 18.4, -7.8);
  group.add(antennaMast);
  const antennaBar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.03, 0.03), stainlessMat);
  antennaBar.position.set(lizibaX - 3.1, 19.1, -7.8);
  group.add(antennaBar);

  // Rooftop Classic Chinese Solar Water Heater (太阳能热水器: steel A-frame + silver horizontal tank + 10 vacuum tubes!)
  const solarGrp = new THREE.Group();
  solarGrp.position.set(lizibaX + 0.15, 15.86, -6.75);
  const solarTank = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.75, 14), stainlessMat);
  solarTank.rotation.z = Math.PI / 2;
  solarTank.position.set(0, 1.08, -0.36);
  solarGrp.add(solarTank);
  const solarTubeMat = new THREE.MeshStandardMaterial({ color: 0x162436, roughness: 0.16, metalness: 0.65 });
  for (let i = 0; i < 10; i++) {
    const tx = -0.76 + (i / 9) * 1.52;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.18, 7), solarTubeMat);
    tube.position.set(tx, 0.58, 0.08);
    tube.rotation.x = 0.72;
    solarGrp.add(tube);
  }
  for (const fx of [-0.72, 0.72]) {
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.04, 0.05), darkMetalMat);
    legB.position.set(fx, 0.52, -0.36);
    solarGrp.add(legB);
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.05), darkMetalMat);
    legF.position.set(fx, 0.12, 0.48);
    solarGrp.add(legF);
    const baseRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.92), darkMetalMat);
    baseRail.position.set(fx, 0.04, 0.06);
    solarGrp.add(baseRail);
  }
  group.add(solarGrp);

  // Twin Stainless Rooftop Water Tanks with connecting plumbing pipes
  for (const tx of [lizibaX + 2.05, lizibaX + 3.15]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.08, 14), stainlessMat);
    tank.position.set(tx, 16.74, -7.65);
    tank.castShadow = true;
    group.add(tank);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.36, 8), darkMetalMat);
    leg.position.set(tx, 16.03, -7.65);
    group.add(leg);
  }
  const tankPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 7), darkMetalMat);
  tankPipe.rotation.z = Math.PI / 2;
  tankPipe.position.set(lizibaX + 2.6, 16.32, -7.15);
  group.add(tankPipe);
  const riserPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.6, 7), darkMetalMat);
  riserPipe.position.set(lizibaX + 2.6, 16.08, -7.15);
  group.add(riserPipe);

  const roofNeonTex = createSignTexture({
    width: 512,
    height: 160,
    bg: '#1c090e',
    border: '#ff5238',
    title: '重庆 · 山城',
    subtitle: 'CHONGQING 8D MOUNTAIN CITY',
    textColor: '#ffcf6e',
    serif: true,
    glowColor: '#ff381e',
  });
  const roofNeonMat = new THREE.MeshStandardMaterial({
    map: roofNeonTex,
    emissiveMap: roofNeonTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.24,
    roughness: 0.32,
  });
  emissiveMaterials.push({
    material: roofNeonMat,
    nightIntensity: 1.24,
    dayIntensity: 0.35,
    snowIntensity: 1.28,
  });
  const roofSign = new THREE.Mesh(new THREE.BoxGeometry(4.85, 1.38, 0.18), roofNeonMat);
  roofSign.position.set(lizibaX + 0.1, 17.05, -3.55);
  group.add(roofSign);

  for (const sx of [lizibaX - 1.8, lizibaX + 0.1, lizibaX + 2.0]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.55, 0.09), darkMetalMat);
    strut.position.set(sx, 16.58, -3.72);
    group.add(strut);
    const diag = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.35, 0.07), darkMetalMat);
    diag.position.set(sx, 16.45, -4.15);
    diag.rotation.x = 0.62;
    group.add(diag);
  }

  // =========================================================================
  // 3. FLANKING REAR CHONGQING TOWERS (Narrowed & pushed cleanly to outer edges
  //    so +1.6..+7.4 is a dramatic wide-open elevated monorail & cableway sky vista!)
  // =========================================================================
  // Rear-Left Terracotta Tower (x = -11.6..-7.5, z = -9.6..-7.95, y = 3.92..13.0)
  const leftTower = new THREE.Mesh(new THREE.BoxGeometry(4.1, 9.08, 1.65), terraMat);
  leftTower.position.set(-9.55, 8.46, -8.78);
  leftTower.castShadow = true;
  group.add(leftTower);

  for (let fy = 5.4; fy <= 12.0; fy += 1.65) {
    for (const fx of [-10.7, -9.55, -8.4]) {
      const s = Math.abs(Math.round(fy * 3 + fx * 5));
      addChongqingApartmentWindow(
        group,
        fx,
        fy,
        -7.94,
        0.78,
        0.8,
        ((Math.round(fy) + Math.round(fx)) % 3 !== 0),
        fy > 6.5,
        false,
        litWinPalette[s % litWinPalette.length],
        darkWinMat,
        cageGreenMat,
        acUnitMat,
        darkMetalMat,
        1,
        s
      );
    }
  }
  const leftTowerSnow = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.09, 1.5), matteSnowMat);
  leftTowerSnow.position.set(-9.55, 13.05, -8.78);
  leftTowerSnow.visible = false;
  snowMeshes.push(leftTowerSnow);
  group.add(leftTowerSnow);

  // Rear-Right Concrete Tower (x = +7.5..+11.6, z = -9.6..-8.05, y = 3.92..13.8)
  const rightTower = new THREE.Mesh(new THREE.BoxGeometry(4.1, 9.88, 1.55), concreteWallMat);
  rightTower.position.set(9.55, 8.86, -8.82);
  rightTower.castShadow = true;
  group.add(rightTower);

  for (let fy = 5.4; fy <= 12.6; fy += 1.65) {
    for (const fx of [8.45, 9.8]) {
      const s = Math.abs(Math.round(fy * 5 + fx * 3));
      addChongqingApartmentWindow(
        group,
        fx,
        fy,
        -8.04,
        0.84,
        0.82,
        ((Math.round(fy * 2) + Math.round(fx)) % 4 !== 0),
        fy > 6.5,
        Math.round(fy) % 2 === 0,
        litWinPalette[s % litWinPalette.length],
        darkWinMat,
        cageGreenMat,
        acUnitMat,
        darkMetalMat,
        1,
        s
      );
    }
  }
  const rightTowerSnow = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.09, 1.45), matteSnowMat);
  rightTowerSnow.position.set(9.55, 13.85, -8.82);
  rightTowerSnow.visible = false;
  snowMeshes.push(rightTowerSnow);
  group.add(rightTowerSnow);

  const towerNeonTex = createSignTexture({
    width: 112,
    height: 416,
    bg: '#0c1c28',
    border: '#3ad0e8',
    title: '雾都山城',
    textColor: '#9cf4ff',
    vertical: true,
    serif: true,
    glowColor: '#28c6e4',
  });
  const towerNeonMat = new THREE.MeshStandardMaterial({
    map: towerNeonTex,
    emissiveMap: towerNeonTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.12,
    roughness: 0.3,
  });
  emissiveMaterials.push({
    material: towerNeonMat,
    nightIntensity: 1.12,
    dayIntensity: 0.3,
    snowIntensity: 1.15,
  });
  const towerNeon = new THREE.Mesh(new THREE.BoxGeometry(0.68, 3.15, 0.14), towerNeonMat);
  towerNeon.position.set(11.12, 11.95, -7.92);
  group.add(towerNeon);

  // =========================================================================
  // 4. ELEVATED CONCRETE STRADDLE-BEAM VIADUCT, CATWALK RAILINGS & RIVETED PIERS
  // =========================================================================
  const beamMat = new THREE.MeshStandardMaterial({
    color: 0x8a8e94,
    roughness: 0.78,
    metalness: 0.08,
  });
  const straddleBeam = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.8, 0.62), beamMat);
  straddleBeam.position.set(0, 8.45, lizibaZ);
  straddleBeam.castShadow = true;
  straddleBeam.receiveShadow = true;
  group.add(straddleBeam);

  // Steel power-collector busbar rail mounted along front beam flank
  const powerBusbar = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.06, 0.06), stainlessMat);
  powerBusbar.position.set(0, 8.54, lizibaZ + 0.33);
  group.add(powerBusbar);

  // Side maintenance catwalk deck + safety handrail stanchions & twin steel guardrails!
  const catwalk = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.08, 0.42), darkMetalMat);
  catwalk.position.set(0, 8.15, lizibaZ - 0.54);
  group.add(catwalk);

  for (const ry of [8.64, 9.02]) {
    const cwRail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 24.0, 6), stainlessMat);
    cwRail.rotation.z = Math.PI / 2;
    cwRail.position.set(0, ry, lizibaZ - 0.73);
    group.add(cwRail);
  }
  for (let sx = -11.4; sx <= 11.45; sx += 1.2) {
    // Skip stanchions inside the Liziba building footprint where internal platform takes over
    if (sx > -7.0 && sx < 1.6) continue;
    const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.9, 5), darkMetalMat);
    stanchion.position.set(sx, 8.6, lizibaZ - 0.73);
    group.add(stanchion);
  }

  // Flared T-shaped concrete piers outside Liziba with riveted steel expansion joints & bearings!
  for (const px of [-9.6, 5.4, 10.2]) {
    const pierCol = new THREE.Mesh(new THREE.BoxGeometry(0.88, 4.18, 0.88), concreteStructMat);
    pierCol.position.set(px, 5.96, lizibaZ);
    pierCol.castShadow = true;
    group.add(pierCol);

    const pierCap = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.42, 1.32), concreteStructMat);
    pierCap.position.set(px, 7.88, lizibaZ);
    group.add(pierCap);

    // Elastomeric bridge bearing pad & riveted steel expansion joint collar at beam-to-pier interface!
    const bearingPad = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.14, 0.88), darkMetalMat);
    bearingPad.position.set(px, 8.14, lizibaZ);
    group.add(bearingPad);

    const steelJointCollar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.86, 0.72), darkMetalMat);
    steelJointCollar.position.set(px, 8.45, lizibaZ);
    group.add(steelJointCollar);

    // Riveted flange plates on both faces of the expansion joint
    for (const rz of [-0.37, 0.37]) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, 0.03), stainlessMat);
      plate.position.set(px, 8.45, lizibaZ + rz);
      group.add(plate);
    }
  }

  // 4-Car Chongqing CRT Line 2 Straddle Monorail riding smoothly on top of the concrete beam!
  const monorail = buildCRTLine2Monorail(clipPlanes, emissiveMaterials);
  monorail.position.set(5.2, 8.85, lizibaZ);
  group.add(monorail);

  // =========================================================================
  // 5. OVERHEAD YANGTZE RIVER CABLEWAY (长江索道) — ELEVATED WITH CRISP SKY SEPARATION!
  // =========================================================================
  const pylonSteelMat = new THREE.MeshStandardMaterial({
    color: 0x3b424c,
    roughness: 0.48,
    metalness: 0.72,
  });

  // Raised & brought slightly forward so the crimson-and-cream gondola floats with
  // dramatic sky & depth separation above the roofline and in the open East sky vista!
  const pLeft = new THREE.Vector3(-11.15, 18.25, -1.45);
  const pRight = new THREE.Vector3(11.15, 18.85, -1.75);

  const leftPylon = buildCablewayPylon(pLeft.x, 3.88, pLeft.z, pLeft.y, pylonSteelMat, beaconMat);
  const rightPylon = buildCablewayPylon(pRight.x, 3.88, pRight.z, pRight.y, pylonSteelMat, beaconMat);
  group.add(leftPylon, rightPylon);

  const midPt = pLeft.clone().lerp(pRight, 0.5);
  midPt.y -= 0.72;
  const cableCurve = new THREE.CatmullRomCurve3([pLeft, midPt, pRight]);
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x20252c, roughness: 0.4, metalness: 0.85 });

  for (const dz of [-0.14, 0.14]) {
    const pts = cableCurve.getPoints(28).map((p) => new THREE.Vector3(p.x, p.y, p.z + dz));
    const c = new THREE.CatmullRomCurve3(pts);
    const wire = new THREE.Mesh(new THREE.TubeGeometry(c, 32, 0.025, 5, false), cableMat);
    group.add(wire);
  }
  const haulPts = cableCurve.getPoints(24).map((p) => new THREE.Vector3(p.x, p.y + 0.24, p.z));
  const haulWire = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(haulPts), 28, 0.015, 4, false),
    cableMat
  );
  group.add(haulWire);

  const gondola = buildYangtzeCablewayGondola(emissiveMaterials);
  const cableAngleY = Math.atan2(-(pRight.z - pLeft.z), pRight.x - pLeft.x);
  gondola.rotation.y = cableAngleY;
  group.add(gondola);

  // =========================================================================
  // 6. CALIBRATED TIER +1 ACCENT LIGHTS (Crisp Liziba East Portal + Rooftop Neon)
  // =========================================================================
  const tunnelWarmLight = new THREE.PointLight(0xffcf88, 13.5, 12.5, 1.55);
  tunnelWarmLight.position.set(lizibaX + 1.8, 10.65, lizibaZ + 0.5);
  group.add(tunnelWarmLight);
  lights.push({ light: tunnelWarmLight, nightIntensity: 13.5, dayIntensity: 4.5, snowIntensity: 14.5 });

  // Dedicated balanced portal accent spotlighting the emerging CRT Line 2 monorail (zero glare!)
  const portalHeroLight = new THREE.PointLight(0xffe0aa, 7.2, 12.0, 1.65);
  portalHeroLight.position.set(3.8, 11.4, -3.5);
  group.add(portalHeroLight);
  lights.push({ light: portalHeroLight, nightIntensity: 7.2, dayIntensity: 2.5, snowIntensity: 8.0 });

  const roofNeonLight = new THREE.PointLight(0xff4e2c, 11.0, 12.0, 1.65);
  roofNeonLight.position.set(lizibaX + 0.1, 16.9, -2.2);
  group.add(roofNeonLight);
  lights.push({ light: roofNeonLight, nightIntensity: 11.0, dayIntensity: 1.5, snowIntensity: 12.0 });

  // Batch static sub-meshes inside monorail, cableway gondola, lattice pylons & static Liziba tower (60 FPS locked!)
  optimizeStaticGroup(monorail);
  optimizeStaticGroup(gondola);
  optimizeStaticGroup(leftPylon);
  optimizeStaticGroup(rightPylon);
  optimizeStaticGroup(group, [monorail, gondola, ...snowMeshes]);

  let monorailX = 5.2;
  let cablewayT = 0.7;
  const gondolaLocalPos = new THREE.Vector3(4.4, 16.8, -1.6);

  function update(simTime: number, _dt: number, convergence: boolean): void {
    // 1. CRT Line 2 Monorail: during Convergence, 2.8–3.2 full emerald-and-silver cars
    //    emerge dramatically out of the lit East Liziba building tunnel (+1.6) across the wide open beam!
    if (convergence) {
      monorailX = 4.2 + Math.sin(simTime * 0.85 - 2.3) * 2.2;
    } else {
      const cycle = ((simTime % 14.0) + 14.0) % 14.0;
      const frac = cycle / 14.0;
      monorailX = -19.0 + frac * 38.5;
    }
    monorail.position.x = monorailX;

    // 2. Yangtze River Cableway gondola: floats cleanly in the open East sky gap above the monorail!
    if (convergence) {
      cablewayT = 0.67 + Math.sin(simTime * 0.45 - 1.2) * 0.1;
    } else {
      cablewayT = 0.18 + 0.68 * (0.5 - 0.5 * Math.cos(simTime * 0.28));
    }
    const gPos = cableCurve.getPoint(cablewayT);
    gondola.position.copy(gPos);
    gondola.rotation.z = Math.sin(simTime * 1.15) * 0.032;
    gondola.rotation.x = Math.cos(simTime * 0.9) * 0.018;

    // Store cabin center for exact live CAD leader-line targeting
    gondolaLocalPos.set(gPos.x, gPos.y - 1.35, gPos.z);
  }

  return {
    group,
    snowMeshes,
    emissiveMaterials,
    lights,
    update,
    getMonorailX: () => monorailX,
    getCablewayT: () => cablewayT,
    getGondolaLocalPos: () => gondolaLocalPos,
  };
}
