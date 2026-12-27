import * as THREE from 'three';
import { createWetAlleyMaterial } from '../shaders';
import { createShopTileTexture, createNeonSignTexture } from '../textures';

export interface GroundAlleyResult {
  groundAlleyGroup: THREE.Group;
  templeGroup: THREE.Group;
  wetAlleyMat: THREE.ShaderMaterial;
  flickerTubeMat: THREE.MeshStandardMaterial;
  alleyLights: THREE.PointLight[];
}

export function buildGroundAlley(): GroundAlleyResult {
  const groundAlleyGroup = new THREE.Group();
  groundAlleyGroup.name = 'GroundAlley';

  const templeGroup = new THREE.Group();
  templeGroup.name = 'TinHauTemple';

  const alleyLights: THREE.PointLight[] = [];

  // --- 1. Wet Reflective Puddle Pavement (Dragon Ferry Alley · 龙津路滴水暗巷) ---
  const wetAlleyMat = createWetAlleyMaterial();
  const pavement = new THREE.Mesh(new THREE.PlaneGeometry(20.6, 20.6, 1, 1), wetAlleyMat);
  pavement.rotation.x = -Math.PI / 2;
  pavement.position.set(0, 0.01, 0);
  pavement.receiveShadow = true;
  groundAlleyGroup.add(pavement);

  // Wet alley curbs flanking the main Dragon Ferry canyon (x = ±2.45)
  const curbMat = new THREE.MeshStandardMaterial({ color: '#393d40', roughness: 0.72, metalness: 0.08 });
  const curbL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 11.4), curbMat);
  curbL.position.set(-2.35, 0.07, 4.4);
  const curbR = curbL.clone();
  curbR.position.x = 2.35;
  groundAlleyGroup.add(curbL, curbR);

  // Overhead dripping iron & PVC pipes crisscrossing above the alley entrance (y = 2.65 - 2.95)
  const pipeDarkMat = new THREE.MeshStandardMaterial({ color: '#383d42', roughness: 0.62, metalness: 0.55 });
  const pipeRustMat = new THREE.MeshStandardMaterial({ color: '#6b412e', roughness: 0.76, metalness: 0.42 });
  for (let i = 0; i < 6; i++) {
    const z = 2.2 + i * 1.25;
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055 + (i % 2) * 0.025, 0.055 + (i % 2) * 0.025, 5.2, 8),
      i % 2 === 0 ? pipeDarkMat : pipeRustMat
    );
    pipe.rotation.z = Math.PI / 2 + (i % 3 - 1) * 0.02;
    pipe.position.set(0, 2.68 + (i % 3) * 0.14, z);
    groundAlleyGroup.add(pipe);
  }

  // Flickering alley overhead fluorescent tube (used in typhoon & jetliner wake events!)
  const flickerTubeMat = new THREE.MeshStandardMaterial({
    color: '#c8f0e8',
    emissive: new THREE.Color('#78d8c4'),
    emissiveIntensity: 1.05,
    roughness: 0.2,
  });
  const tubeFixture = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.07, 0.11), flickerTubeMat);
  tubeFixture.position.set(-2.15, 2.48, 5.8);
  tubeFixture.rotation.y = Math.PI / 2;
  groundAlleyGroup.add(tubeFixture);

  // --- 2. Recessed 3D 「龙城叉烧烧腊档」 (Left Front Corner Shop, x ∈ [-6.2, -2.5], z ∈ [4.2, 8.6]) ---
  const charSiuGroup = new THREE.Group();
  charSiuGroup.position.set(-4.3, 0, 6.4);
  groundAlleyGroup.add(charSiuGroup);

  const greenTileTex = createShopTileTexture('#cfe0d0');
  greenTileTex.repeat.set(2.5, 1.5);
  const shopWallMat = new THREE.MeshStandardMaterial({ map: greenTileTex, roughness: 0.42, metalness: 0.08 });
  const shopFloorMat = new THREE.MeshStandardMaterial({ color: '#453e38', roughness: 0.52 });
  const stainlessMat = new THREE.MeshStandardMaterial({ color: '#a8b2b8', roughness: 0.28, metalness: 0.82 });
  const woodBlockMat = new THREE.MeshStandardMaterial({ color: '#8f6239', roughness: 0.78 });

  // Recessed floor, back wall, left wall, ceiling
  const csFloor = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.10, 4.3), shopFloorMat);
  csFloor.position.set(0, 0.05, 0);
  const csBack = new THREE.Mesh(new THREE.BoxGeometry(3.7, 2.55, 0.14), shopWallMat);
  csBack.position.set(0, 1.32, -2.1);
  const csSide = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.55, 4.3), shopWallMat);
  csSide.position.set(-1.82, 1.32, 0);
  const csCeil = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.16, 4.3), new THREE.MeshStandardMaterial({ color: '#383430', roughness: 0.85 }));
  csCeil.position.set(0, 2.62, 0);
  charSiuGroup.add(csFloor, csBack, csSide, csCeil);

  // Warm interior ceiling strip light inside Char Siu shop
  const csLamp = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.06, 0.16),
    new THREE.MeshStandardMaterial({ color: '#ffe0a8', emissive: '#e89b44', emissiveIntensity: 1.05 })
  );
  csLamp.position.set(0.1, 2.48, 0.2);
  charSiuGroup.add(csLamp);

  // Stainless steel tiled counter facing the alley (+X) and front (+Z)
  const csCounter = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.92, 3.2), stainlessMat);
  csCounter.position.set(1.15, 0.50, 0.35);
  charSiuGroup.add(csCounter);

  // Warm illuminated glass roast-meat display cabinet (Chrome Metal-safe glass: transmission 0, depthWrite false)
  const cabinetGlassMat = new THREE.MeshStandardMaterial({
    color: '#ffe6b8',
    transparent: true,
    opacity: 0.22,
    roughness: 0.12,
    metalness: 0.1,
    depthWrite: false,
  });
  const cabinetFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.18, 2.35), cabinetGlassMat);
  cabinetFrame.position.set(1.22, 1.54, 0.45);
  charSiuGroup.add(cabinetFrame);

  // Stainless rail + 6 glistening glazed Roast Ducks & Char Siu pork strips hanging inside!
  const meatRail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.25, 8), stainlessMat);
  meatRail.rotation.x = Math.PI / 2;
  meatRail.position.set(1.22, 2.02, 0.45);
  charSiuGroup.add(meatRail);

  const duckMat = new THREE.MeshStandardMaterial({
    color: '#9c3614',
    emissive: '#361004',
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.15,
  });
  const charSiuMat = new THREE.MeshStandardMaterial({
    color: '#b82818',
    emissive: '#3c0c06',
    emissiveIntensity: 0.45,
    roughness: 0.26,
  });
  for (let i = 0; i < 6; i++) {
    const mz = -0.45 + i * 0.36;
    const isDuck = i < 3;
    const roast = isDuck
      ? new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), duckMat)
      : new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.14), charSiuMat);
    if (isDuck) roast.scale.set(0.82, 1.75, 0.95);
    roast.position.set(1.22, 1.66, mz);
    charSiuGroup.add(roast);

    const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 6), stainlessMat);
    hook.position.set(1.22, 1.92, mz);
    charSiuGroup.add(hook);
  }

  // Round wooden butcher chopping block & shiny steel cleaver
  const chopBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 12), woodBlockMat);
  chopBlock.position.set(0.35, 1.06, -0.55);
  const cleaver = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.26), stainlessMat);
  cleaver.position.set(0.38, 1.19, -0.52);
  cleaver.rotation.y = 0.42;
  charSiuGroup.add(chopBlock, cleaver);

  // Glowing fascia signboard above 「龙城叉烧」
  const csSignTex = createNeonSignTexture({
    text: '龙城叉烧',
    subText: 'ROAST DUCK · CHAR SIU',
    orientation: 'horizontal',
    primaryColor: '#ff7048',
    borderColor: '#f5b84c',
    bgColor: '#240f0c',
    serif: true,
  });
  const csSignMat = new THREE.MeshStandardMaterial({
    map: csSignTex.map,
    emissiveMap: csSignTex.emissiveMap,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 1.05,
    roughness: 0.32,
  });
  const csFascia = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.92, 0.16), csSignMat);
  csFascia.position.set(0.1, 2.75, 2.18);
  charSiuGroup.add(csFascia);

  const csLight = new THREE.PointLight('#ff9248', 5.2, 8.5, 1.7);
  csLight.position.set(-3.1, 1.85, 6.8);
  groundAlleyGroup.add(csLight);
  alleyLights.push(csLight);

  // --- 3. Recessed 3D 「无牌牙医诊所」 (Right Front Alley Shop, x ∈ [2.5, 6.2], z ∈ [4.2, 8.6]) ---
  const dentistGroup = new THREE.Group();
  dentistGroup.position.set(4.3, 0, 6.4);
  groundAlleyGroup.add(dentistGroup);

  const clinicTileTex = createShopTileTexture('#c2e0dc');
  clinicTileTex.repeat.set(2.5, 1.5);
  const clinicWallMat = new THREE.MeshStandardMaterial({ map: clinicTileTex, roughness: 0.38 });
  const clinicFloor = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.10, 4.3), new THREE.MeshStandardMaterial({ color: '#384644', roughness: 0.45 }));
  clinicFloor.position.set(0, 0.05, 0);
  const clinicBack = new THREE.Mesh(new THREE.BoxGeometry(3.7, 2.55, 0.14), clinicWallMat);
  clinicBack.position.set(0, 1.32, -2.1);
  const clinicSide = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.55, 4.3), clinicWallMat);
  clinicSide.position.set(1.82, 1.32, 0);
  const clinicCeil = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.16, 4.3), new THREE.MeshStandardMaterial({ color: '#2b3838', roughness: 0.8 }));
  clinicCeil.position.set(0, 2.62, 0);
  dentistGroup.add(clinicFloor, clinicBack, clinicSide, clinicCeil);

  // Classic cool jade-white clinic fluorescent ceiling tube
  const clinicLamp = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.06, 0.16),
    new THREE.MeshStandardMaterial({ color: '#d8fff4', emissive: '#6ad8c4', emissiveIntensity: 1.10 })
  );
  clinicLamp.position.set(-0.1, 2.48, 0.15);
  dentistGroup.add(clinicLamp);

  // Vintage 1980s turquoise reclining dentist chair + articulated overhead exam lamp!
  const chairMat = new THREE.MeshStandardMaterial({ color: '#2b7a72', roughness: 0.42 });
  const chairBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.36, 12), stainlessMat);
  chairBase.position.set(-0.2, 0.28, 0.2);
  const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.18, 0.95), chairMat);
  chairSeat.position.set(-0.2, 0.56, 0.25);
  const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.85, 0.16), chairMat);
  chairBack.position.set(-0.2, 0.92, -0.22);
  chairBack.rotation.x = -0.38;
  const examPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.75, 8), stainlessMat);
  examPole.position.set(0.45, 1.0, -0.35);
  const examArm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.05), stainlessMat);
  examArm.position.set(0.12, 1.82, -0.1);
  const examHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.10, 0.14, 10),
    new THREE.MeshStandardMaterial({ color: '#d8fff2', emissive: '#9aece0', emissiveIntensity: 0.95 })
  );
  examHead.position.set(-0.18, 1.72, 0.05);
  examHead.rotation.x = 0.25;
  dentistGroup.add(chairBase, chairSeat, chairBack, examPole, examArm, examHead);

  // Medicine cabinet along back wall
  const medCabinet = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.45, 0.38), new THREE.MeshStandardMaterial({ color: '#c4d4d0', roughness: 0.45 }));
  medCabinet.position.set(0.2, 0.85, -1.78);
  dentistGroup.add(medCabinet);

  // Glowing fascia sign above 「无牌牙医诊所」
  const denSignTex = createNeonSignTexture({
    text: '牙医诊所',
    subText: '镶牙拔牙 · DENTAL CLINIC',
    orientation: 'horizontal',
    primaryColor: '#56e8c8',
    borderColor: '#ff6454',
    bgColor: '#0c1d1c',
  });
  const denSignMat = new THREE.MeshStandardMaterial({
    map: denSignTex.map,
    emissiveMap: denSignTex.emissiveMap,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 1.05,
    roughness: 0.32,
  });
  const denFascia = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.92, 0.16), denSignMat);
  denFascia.position.set(-0.1, 2.75, 2.18);
  dentistGroup.add(denFascia);

  const clinicLight = new THREE.PointLight('#5de4c8', 4.8, 8.5, 1.7);
  clinicLight.position.set(3.2, 1.85, 6.7);
  groundAlleyGroup.add(clinicLight);
  alleyLights.push(clinicLight);

  // --- 4. Steaming Fishball Noodle Cart (`鱼蛋粉面档`) & Red Plastic Stools ---
  const cartGroup = new THREE.Group();
  cartGroup.position.set(-1.32, 0, 7.25);
  groundAlleyGroup.add(cartGroup);

  const cartBody = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.88, 0.78), stainlessMat);
  cartBody.position.set(0, 0.56, 0);
  cartGroup.add(cartBody);

  // Boiling broth pot with golden fishballs
  const brothPot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.24, 12), stainlessMat);
  brothPot.position.set(-0.24, 1.04, 0);
  const brothTop = new THREE.Mesh(
    new THREE.CircleGeometry(0.20, 12),
    new THREE.MeshStandardMaterial({ color: '#d89b44', emissive: '#583008', emissiveIntensity: 0.55 })
  );
  brothTop.rotation.x = -Math.PI / 2;
  brothTop.position.set(-0.24, 1.17, 0);
  cartGroup.add(brothPot, brothTop);

  // 4 cart corner canopy poles + weathered green tarp + hanging warm bare bulb
  const tarpMat = new THREE.MeshStandardMaterial({ color: '#2b5946', roughness: 0.84 });
  for (const [px, pz] of [[-0.54, -0.34], [0.54, -0.34], [-0.54, 0.34], [0.54, 0.34]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 6), pipeDarkMat);
    pole.position.set(px, 1.56, pz);
    cartGroup.add(pole);
  }
  const cartCanopy = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.06, 1.02), tarpMat);
  cartCanopy.position.set(0, 2.16, 0);
  cartCanopy.rotation.z = 0.08;
  cartGroup.add(cartCanopy);

  const cartBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 8, 8),
    new THREE.MeshStandardMaterial({ color: '#ffe8b0', emissive: '#f5a640', emissiveIntensity: 1.25 })
  );
  cartBulb.position.set(0.12, 1.88, 0);
  cartGroup.add(cartBulb);

  // Classic Hong Kong bright red plastic stools & folding metal table
  const redPlasticMat = new THREE.MeshStandardMaterial({ color: '#c42e24', roughness: 0.38 });
  const stoolCoords: Array<[number, number]> = [
    [-2.1, 8.3], [-1.5, 8.7], [-2.5, 8.9], [-0.45, 7.65], [-0.35, 6.95], [1.95, 8.1],
  ];
  for (const [sx, sz] of stoolCoords) {
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.06, 10), redPlasticMat);
    seat.position.set(sx, 0.42, sz);
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.40, 8, 1, true), redPlasticMat);
    legs.position.set(sx, 0.21, sz);
    groundAlleyGroup.add(seat, legs);
  }
  const foldTableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 14), stainlessMat);
  foldTableTop.position.set(-2.05, 0.72, 8.62);
  const foldTableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.22, 0.70, 8), pipeDarkMat);
  foldTableLeg.position.set(-2.05, 0.36, 8.62);
  groundAlleyGroup.add(foldTableTop, foldTableLeg);

  // --- 5. Six Miniature Pedestrians with Translucent Clear Plastic Umbrellas ---
  const clearUmbrellaMat = new THREE.MeshStandardMaterial({
    color: '#d8ecf4',
    transparent: true,
    opacity: 0.34,
    roughness: 0.14,
    metalness: 0.1,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#c89e7c', roughness: 0.7 });
  const coatColors = ['#26303d', '#4a2e2b', '#2f3d36', '#3d382c', '#1e2836', '#523b2e'];

  const pedConfigs: Array<{ x: number; z: number; rotY: number; umbrella: boolean }> = [
    { x: 0.55, z: 7.4, rotY: -0.35, umbrella: true },
    { x: -0.35, z: 5.1, rotY: 2.85, umbrella: true },
    { x: 1.15, z: 3.4, rotY: 0.25, umbrella: true },
    { x: -1.15, z: 2.3, rotY: -2.4, umbrella: true },
    { x: 0.35, z: 1.1, rotY: 0.1, umbrella: false },
    { x: -1.55, z: 6.55, rotY: 1.4, umbrella: false }, // stall vendor
  ];

  pedConfigs.forEach((p, idx) => {
    const ped = new THREE.Group();
    ped.position.set(p.x, 0, p.z);
    ped.rotation.y = p.rotY;

    const coatMat = new THREE.MeshStandardMaterial({ color: coatColors[idx % coatColors.length], roughness: 0.78 });
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.62, 6), pipeDarkMat);
    legL.position.set(-0.07, 0.31, 0);
    const legR = legL.clone();
    legR.position.x = 0.07;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.66, 8), coatMat);
    torso.position.set(0, 0.92, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), skinMat);
    head.position.set(0, 1.36, 0);
    ped.add(legL, legR, torso, head);

    if (p.umbrella) {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.72, 6), pipeDarkMat);
      handle.position.set(0.12, 1.42, 0.08);
      handle.rotation.z = -0.14;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
        clearUmbrellaMat
      );
      dome.position.set(0.16, 1.56, 0.08);
      dome.rotation.z = -0.14;
      ped.add(handle, dome);
    }

    groundAlleyGroup.add(ped);
  });

  // --- 6. Historic 「城寨天后古庙」 (Tin Hau Temple Courtyard at Bottom of Central Lightwell) ---
  templeGroup.position.set(0, 0, -1.6);

  const templeStoneMat = new THREE.MeshStandardMaterial({ color: '#58554f', roughness: 0.82 });
  const vermilionMat = new THREE.MeshStandardMaterial({ color: '#9c281e', roughness: 0.48 });
  const jadeRoofMat = new THREE.MeshStandardMaterial({ color: '#1f6448', roughness: 0.34, metalness: 0.22 });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: '#d8a444',
    emissive: '#4d3208',
    emissiveIntensity: 0.5,
    roughness: 0.32,
    metalness: 0.75,
  });

  // Raised stone courtyard platform
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.28, 3.8), templeStoneMat);
  terrace.position.set(0, 0.14, 0);
  terrace.receiveShadow = true;
  templeGroup.add(terrace);

  // Temple sanctuary walls (open front shrine bay facing +Z so visible from both Hero & Detail)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.0, 0.24), new THREE.MeshStandardMaterial({ color: '#4c4944', roughness: 0.85 }));
  backWall.position.set(0, 1.24, -1.35);
  const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.0, 2.6), new THREE.MeshStandardMaterial({ color: '#4c4944', roughness: 0.85 }));
  sideWallL.position.set(-1.82, 1.24, -0.15);
  const sideWallR = sideWallL.clone();
  sideWallR.position.x = 1.82;
  templeGroup.add(backWall, sideWallL, sideWallR);

  // Four vermilion lacquered entrance pillars
  for (const px of [-1.55, -0.68, 0.68, 1.55]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.10, 1.95, 10), vermilionMat);
    col.position.set(px, 1.22, 1.05);
    templeGroup.add(col);
  }

  // Glowing golden Tin Hau altar shrine inside sanctuary
  const altarTable = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.76, 0.68), vermilionMat);
  altarTable.position.set(0, 0.66, -0.82);
  const shrineBack = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.15, 0.12),
    new THREE.MeshStandardMaterial({ color: '#e2a840', emissive: '#b8681c', emissiveIntensity: 0.82, roughness: 0.35 })
  );
  shrineBack.position.set(0, 1.42, -1.16);
  templeGroup.add(altarTable, shrineBack);

  // Curved Lingnan green-glazed ceramic pitched tiled roof + upturned ridge
  const roofSlopeFront = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.16, 1.95), jadeRoofMat);
  roofSlopeFront.position.set(0, 2.52, 0.65);
  roofSlopeFront.rotation.x = 0.46;
  const roofSlopeBack = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.16, 1.95), jadeRoofMat);
  roofSlopeBack.position.set(0, 2.52, -0.82);
  roofSlopeBack.rotation.x = -0.46;
  const roofRidge = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.24, 0.24), goldTrimMat);
  roofRidge.position.set(0, 2.98, -0.08);
  templeGroup.add(roofSlopeFront, roofSlopeBack, roofRidge);

  // Upturned swallowtail ridge horns
  for (const dir of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 6), goldTrimMat);
    horn.position.set(dir * 2.46, 3.16, -0.08);
    horn.rotation.z = -dir * 0.45;
    templeGroup.add(horn);
  }

  // Temple signboard plaque 「天后古庙」
  const templePlaqueTex = createNeonSignTexture({
    text: '天后古庙',
    orientation: 'horizontal',
    primaryColor: '#f5be52',
    borderColor: '#e84c3a',
    bgColor: '#360d0b',
    serif: true,
  });
  const templePlaque = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 0.48, 0.10),
    new THREE.MeshStandardMaterial({
      map: templePlaqueTex.map,
      emissiveMap: templePlaqueTex.emissiveMap,
      emissive: '#ffffff',
      emissiveIntensity: 0.92,
    })
  );
  templePlaque.position.set(0, 2.15, 1.18);
  templeGroup.add(templePlaque);

  // Hanging red silk temple lanterns & spiral incense coils (`塔香`)
  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#e83c2a',
    emissive: '#d63220',
    emissiveIntensity: 1.05,
    roughness: 0.4,
  });
  for (const lx of [-1.12, 1.12]) {
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), lanternMat);
    lantern.scale.set(0.85, 1.2, 0.85);
    lantern.position.set(lx, 1.85, 1.32);
    templeGroup.add(lantern);
  }
  const incenseMat = new THREE.MeshStandardMaterial({
    color: '#c44c2e',
    emissive: '#6e200e',
    emissiveIntensity: 0.72,
  });
  for (const ix of [-0.55, 0, 0.55]) {
    const coil = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.34, 10, 1, true), incenseMat);
    coil.position.set(ix, 1.82, 0.25);
    templeGroup.add(coil);
  }

  // Stone courtyard incense burner cauldron (`香炉`)
  const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.56, 10), templeStoneMat);
  burner.position.set(0, 0.56, 1.48);
  const embers = new THREE.Mesh(
    new THREE.CircleGeometry(0.24, 10),
    new THREE.MeshStandardMaterial({ color: '#ff6e36', emissive: '#d43a12', emissiveIntensity: 1.0 })
  );
  embers.rotation.x = -Math.PI / 2;
  embers.position.set(0, 0.85, 1.48);
  templeGroup.add(burner, embers);

  const templeLight = new THREE.PointLight('#ff6e36', 5.6, 10.5, 1.65);
  templeLight.position.set(0, 1.85, 0.4);
  templeGroup.add(templeLight);
  alleyLights.push(templeLight);

  return { groundAlleyGroup, templeGroup, wetAlleyMat, flickerTubeMat, alleyLights };
}
