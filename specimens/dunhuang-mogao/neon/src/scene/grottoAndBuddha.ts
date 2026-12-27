import * as THREE from 'three';
import type { MaterialBank } from '../materials';

export interface GrottoBuildResult {
  root: THREE.Group;
  caissonRoofGroup: THREE.Group;
  mezzanineGroup: THREE.Group;
  buddhaGroup: THREE.Group;
  sunbeamGroup: THREE.Group;
  butterLampMeshes: THREE.Mesh[];
  snowMeshes: THREE.Object3D[];
}

export function buildGrottoAndBuddha(mats: MaterialBank): GrottoBuildResult {
  const root = new THREE.Group();
  root.name = 'GrottoAndBuddhaRoot';

  const caissonRoofGroup = new THREE.Group();
  caissonRoofGroup.name = 'CaissonCeilingAndRoofStrata';

  const mezzanineGroup = new THREE.Group();
  mezzanineGroup.name = 'InteriorTimberMezzanine';

  const buddhaGroup = new THREE.Group();
  buddhaGroup.name = 'ColossalMaitreyaBuddha';

  const sunbeamGroup = new THREE.Group();
  sunbeamGroup.name = 'VolumetricSunbeams';

  const butterLampMeshes: THREE.Mesh[] = [];
  const snowMeshes: THREE.Object3D[] = [];

  // =========================================================================
  // 1. PAINTED GROTTO MURAL WALLS (敦煌洞窟壁画墙面)
  // =========================================================================
  // Back wall mural (z = -16.05, width 17.8m, height 38.0m)
  const backMuralMesh = new THREE.Mesh(new THREE.PlaneGeometry(17.8, 38.0), mats.backMural);
  backMuralMesh.position.set(-3.4, 19.6, -16.02);
  backMuralMesh.receiveShadow = true;
  root.add(backMuralMesh);

  // West sutra mural wall (x = -12.18, depth 17.6m, height 38.0m)
  const westMuralMesh = new THREE.Mesh(new THREE.PlaneGeometry(17.6, 38.0), mats.sideMural);
  westMuralMesh.position.set(-12.15, 19.6, -7.25);
  westMuralMesh.rotation.y = Math.PI * 0.5;
  westMuralMesh.receiveShadow = true;
  root.add(westMuralMesh);

  // Decorative carved timber wainscot & painted dado molding along mural base
  const dadoBack = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.75, 0.25), mats.paintedBeam);
  dadoBack.position.set(-3.4, 1.0, -15.9);
  root.add(dadoBack);

  const dadoWest = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.75, 17.6), mats.paintedBeam);
  dadoWest.position.set(-12.0, 1.0, -7.25);
  root.add(dadoWest);

  // =========================================================================
  // 2. STEPPED INVERTED-HOPPER CAISSON CEILING (覆斗顶飞天藻井)
  //    Sits atop y = 38.2..45.2; lifts cleanly in Explode Mode!
  // =========================================================================
  const caissonCenter = new THREE.Vector3(-3.4, 38.4, -7.3);

  // 3 stepped recessed coffered hopper tiers (三层叠涩覆斗顶藻井)
  const tierDefs = [
    { w: 18.2, d: 18.0, y: 0.0, h: 1.35, wallThick: 1.4 },
    { w: 14.6, d: 14.4, y: 1.35, h: 1.25, wallThick: 1.3 },
    { w: 11.2, d: 11.0, y: 2.6, h: 1.1, wallThick: 1.1 },
  ];

  tierDefs.forEach((td, tIdx) => {
    const ty = caissonCenter.y + td.y;
    // Left, Back, Front coffer beams (East side subtly recessed for cutaway legibility!)
    const backBeam = new THREE.Mesh(
      new THREE.BoxGeometry(td.w, td.h, td.wallThick),
      tIdx % 2 === 0 ? mats.paintedBeam : mats.vermilionWood
    );
    backBeam.position.set(caissonCenter.x, ty + td.h * 0.5, caissonCenter.z - td.d * 0.5 + td.wallThick * 0.5);
    caissonRoofGroup.add(backBeam);

    const frontBeam = new THREE.Mesh(
      new THREE.BoxGeometry(td.w, td.h, td.wallThick),
      tIdx % 2 === 0 ? mats.paintedBeam : mats.vermilionWood
    );
    frontBeam.position.set(caissonCenter.x, ty + td.h * 0.5, caissonCenter.z + td.d * 0.5 - td.wallThick * 0.5);
    caissonRoofGroup.add(frontBeam);

    const westBeam = new THREE.Mesh(
      new THREE.BoxGeometry(td.wallThick, td.h, td.d - td.wallThick * 1.6),
      mats.vermilionWood
    );
    westBeam.position.set(caissonCenter.x - td.w * 0.5 + td.wallThick * 0.5, ty + td.h * 0.5, caissonCenter.z);
    caissonRoofGroup.add(westBeam);

    // Gilded corner rib accents on the stepped hopper
    const goldEdgeBack = new THREE.Mesh(
      new THREE.BoxGeometry(td.w - td.wallThick * 1.2, 0.18, 0.2),
      mats.gildedBronze
    );
    goldEdgeBack.position.set(caissonCenter.x, ty + 0.09, caissonCenter.z - td.d * 0.5 + td.wallThick);
    caissonRoofGroup.add(goldEdgeBack);

    const goldEdgeFront = new THREE.Mesh(
      new THREE.BoxGeometry(td.w - td.wallThick * 1.2, 0.18, 0.2),
      mats.gildedBronze
    );
    goldEdgeFront.position.set(caissonCenter.x, ty + 0.09, caissonCenter.z + td.d * 0.5 - td.wallThick);
    caissonRoofGroup.add(goldEdgeFront);
  });

  // Central luminous Flying Apsaras & Lotus Mandala Caisson Panel (飞天莲花藻井顶心)
  const caissonPanelMat = mats.caissonMural.clone();
  caissonPanelMat.side = THREE.DoubleSide;
  const caissonPanel = new THREE.Mesh(new THREE.PlaneGeometry(16.6, 16.4), caissonPanelMat);
  caissonPanel.position.set(caissonCenter.x, caissonCenter.y + 3.62, caissonCenter.z);
  caissonPanel.rotation.x = Math.PI * 0.5;
  caissonRoofGroup.add(caissonPanel);

  // Sloped painted hopper skirt panels angled down along back & west ceiling edges so camera sees rich mural angle
  const backSkirt = new THREE.Mesh(new THREE.PlaneGeometry(17.2, 4.4), caissonPanelMat);
  backSkirt.position.set(caissonCenter.x, caissonCenter.y + 2.0, caissonCenter.z - 7.1);
  backSkirt.rotation.x = 0.62;
  caissonRoofGroup.add(backSkirt);

  const westSkirt = new THREE.Mesh(new THREE.PlaneGeometry(17.0, 4.4), caissonPanelMat);
  westSkirt.position.set(caissonCenter.x - 7.1, caissonCenter.y + 2.0, caissonCenter.z);
  westSkirt.rotation.y = Math.PI * 0.5;
  westSkirt.rotation.x = 0.62;
  caissonRoofGroup.add(westSkirt);

  // Sculpted sandstone cliff roof strata slab sitting directly above the caisson vault
  const cliffRoofCap = new THREE.Mesh(new THREE.BoxGeometry(18.6, 3.2, 18.6), mats.sandstone);
  cliffRoofCap.position.set(caissonCenter.x, caissonCenter.y + 5.35, caissonCenter.z);
  cliffRoofCap.castShadow = true;
  cliffRoofCap.receiveShadow = true;
  caissonRoofGroup.add(cliffRoofCap);

  // Cutaway geological strata slice & brass frame on the east face of the lifting cliff roof cap
  const roofSectionSlice = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.25, 18.65), mats.cutawayStrata);
  roofSectionSlice.position.set(5.85, caissonCenter.y + 5.35, caissonCenter.z);
  caissonRoofGroup.add(roofSectionSlice);

  const roofBrassTrim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 18.8), mats.brushedBrass);
  roofBrassTrim.position.set(5.92, caissonCenter.y + 3.72, caissonCenter.z);
  caissonRoofGroup.add(roofBrassTrim);

  // Snow cap on top of Cave 96 cliff roof
  const roofCapSnow = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.45, 17.8), mats.snowCap);
  roofCapSnow.position.set(caissonCenter.x, caissonCenter.y + 7.1, caissonCenter.z);
  roofCapSnow.visible = false;
  caissonRoofGroup.add(roofCapSnow);
  snowMeshes.push(roofCapSnow);

  root.add(caissonRoofGroup);

  // =========================================================================
  // 3. INTERIOR TIMBER MEZZANINE VIEWING GALLERIES (窟内木构观佛回廊)
  // =========================================================================
  const galleryLevels = [8.2, 15.8, 23.4, 30.8];
  galleryLevels.forEach((gy, gIdx) => {
    // West viewing walkway hugging the mural wall (x: -11.95 to -9.3, z: -14.8 to +1.6)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.32, 16.4), mats.ochreTimber);
    deck.position.set(-10.65, gy, -6.6);
    deck.castShadow = true;
    deck.receiveShadow = true;
    mezzanineGroup.add(deck);

    // Front return gallery bridging to Nine-Story Pavilion interior (x: -9.3 to +2.4, z: +0.2 to +1.9)
    const frontBridge = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.3, 1.75), mats.ochreTimber);
    frontBridge.position.set(-3.4, gy, 1.05);
    mezzanineGroup.add(frontBridge);

    // Vermilion viewing balustrade facing the colossal Buddha
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 16.2), mats.vermilionWood);
    railTop.position.set(-9.42, gy + 1.18, -6.6);
    mezzanineGroup.add(railTop);

    const railMid = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 16.2), mats.vermilionWood);
    railMid.position.set(-9.42, gy + 0.62, -6.6);
    mezzanineGroup.add(railMid);

    // Gallery columns & floor brackets
    for (let c = 0; c < 6; c++) {
      const cz = -14.2 + c * 3.05;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 7.6, 8), mats.vermilionWood);
      post.position.set(-9.42, gy - 3.8, cz);
      mezzanineGroup.add(post);

      const bracket = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 0.24), mats.darkTimber);
      bracket.position.set(-10.6, gy - 0.24, cz);
      mezzanineGroup.add(bracket);
    }

    // Small glowing butter-lamps placed along the mezzanine rail
    for (const lz of [-11.5, -6.5, -1.5]) {
      const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.22, 8), mats.gildedBronze);
      holder.position.set(-9.42, gy + 1.32, lz);
      mezzanineGroup.add(holder);

      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), mats.butterLampGlow);
      flame.position.set(-9.42, gy + 1.52, lz);
      mezzanineGroup.add(flame);
      butterLampMeshes.push(flame);
    }

    // Interior timber staircase linking to the level below
    const prevY = gIdx === 0 ? 0.85 : galleryLevels[gIdx - 1];
    const stairSteps = 12;
    const zStart = gIdx % 2 === 0 ? -13.8 : -2.2;
    const zEnd = gIdx % 2 === 0 ? -8.6 : -7.4;
    for (let s = 0; s <= stairSteps; s++) {
      const t = s / stairSteps;
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 0.45), mats.ochreTimber);
      step.position.set(-11.1, THREE.MathUtils.lerp(prevY, gy, t), THREE.MathUtils.lerp(zStart, zEnd, t));
      mezzanineGroup.add(step);
    }
  });

  root.add(mezzanineGroup);

  // =========================================================================
  // 4. COLOSSAL 35.5m TANG MAITREYA BUDDHA (北大像 · 倚坐弥勒大佛)
  //    Base y = 0.6 → Crown Ushnisha y = 36.1 (exact 35.5m scale height!)
  // =========================================================================
  buddhaGroup.position.set(-3.6, 0.6, -8.4);
  // Subtle 7-degree turn toward +X so his serene face greets both front pavilion & right cutaway view!
  buddhaGroup.rotation.y = 0.12;

  // 4A. Multi-Tiered Carved Lotus Sumeru Pedestal (莲花须弥座, local y: 0 to 6.4)
  const pedBase = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.5, 9.6), mats.lotusStone);
  pedBase.position.set(0, 0.75, 0.3);
  pedBase.castShadow = true;
  pedBase.receiveShadow = true;
  buddhaGroup.add(pedBase);

  const pedWaist = new THREE.Mesh(new THREE.BoxGeometry(9.8, 2.2, 7.8), mats.lotusStone);
  pedWaist.position.set(0, 2.6, 0.1);
  pedWaist.castShadow = true;
  buddhaGroup.add(pedWaist);

  // Gilded relief trim panels around Sumeru waist
  const pedGoldBand = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.38, 8.0), mats.gildedBronze);
  pedGoldBand.position.set(0, 3.7, 0.1);
  buddhaGroup.add(pedGoldBand);

  const pedSeat = new THREE.Mesh(new THREE.BoxGeometry(10.8, 2.3, 8.6), mats.lotusStone);
  pedSeat.position.set(0, 4.95, 0.1);
  pedSeat.castShadow = true;
  buddhaGroup.add(pedSeat);

  // 24 Sculpted 3D Lotus Petals ringing the upper Sumeru Throne (仰莲瓣)
  const petalGeo = new THREE.SphereGeometry(0.95, 10, 8);
  petalGeo.scale(0.88, 1.65, 0.42);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const rx = 5.45;
    const rz = 4.35;
    const px = Math.cos(a) * rx;
    const pz = Math.sin(a) * rz + 0.1;
    const petal = new THREE.Mesh(petalGeo, i % 2 === 0 ? mats.buddhaRobeCrimson : mats.gildedBronze);
    petal.position.set(px, 5.2, pz);
    petal.lookAt(0, 6.2, 0.1);
    buddhaGroup.add(petal);
  }

  // Twin Sculpted Lotus Footstools for Maitreya's Pendant Feet (倚坐莲花脚踏)
  for (const side of [-1, 1]) {
    const footBase = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.82, 1.25, 14), mats.lotusStone);
    footBase.position.set(side * 2.35, 1.85, 4.45);
    buddhaGroup.add(footBase);

    const footRim = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.24, 8, 16), mats.gildedBronze);
    footRim.position.set(side * 2.35, 2.45, 4.45);
    footRim.rotation.x = Math.PI * 0.5;
    buddhaGroup.add(footRim);
  }

  // 4B. Pendant Seated Legs & Draped Crimson-Azurite Lower Robes (倚坐双腿与垂裳衣褶)
  // Upper seat cushion / hips
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.9, 4.8, 20), mats.buddhaRobeCrimson);
  hips.position.set(0, 8.2, -0.1);
  hips.scale.set(1.12, 1.0, 0.88);
  hips.castShadow = true;
  buddhaGroup.add(hips);

  for (const side of [-1, 1]) {
    // Thigh extending forward to knee
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(1.75, 3.6, 10, 14), mats.buddhaRobeCrimson);
    thigh.position.set(side * 2.45, 9.7, 2.05);
    thigh.rotation.x = Math.PI * 0.48;
    thigh.rotation.z = -side * 0.1;
    thigh.castShadow = true;
    buddhaGroup.add(thigh);

    // Knee dome
    const knee = new THREE.Mesh(new THREE.SphereGeometry(1.82, 14, 12), mats.buddhaRobeCrimson);
    knee.position.set(side * 2.45, 9.5, 4.15);
    buddhaGroup.add(knee);

    // Vertical pendant shin / calf draped in crimson & azurite folds
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.22, 6.2, 14), mats.buddhaRobeCrimson);
    calf.position.set(side * 2.4, 6.2, 4.25);
    calf.castShadow = true;
    buddhaGroup.add(calf);

    // Azurite inner robe hem cuff above ankle
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.22, 8, 14), mats.buddhaRobeAzurite);
    cuff.position.set(side * 2.4, 3.4, 4.3);
    cuff.rotation.x = Math.PI * 0.5;
    buddhaGroup.add(cuff);

    // Gilded-ochre bare Buddha foot resting serenely on lotus footstool
    const foot = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 10), mats.buddhaSkin);
    foot.scale.set(0.82, 0.45, 1.42);
    foot.position.set(side * 2.35, 2.82, 4.75);
    buddhaGroup.add(foot);
  }

  // Sculpted central cascading drapery apron between knees (倚坐垂褶)
  for (let f = 0; f < 5; f++) {
    const fold = new THREE.Mesh(
      new THREE.TorusGeometry(2.35 - f * 0.12, 0.24, 8, 16, Math.PI),
      f % 2 === 0 ? mats.buddhaRobeAzurite : mats.gildedBronze
    );
    fold.position.set(0, 8.6 - f * 1.05, 3.65);
    fold.rotation.z = Math.PI;
    fold.rotation.x = 0.25;
    buddhaGroup.add(fold);
  }

  // 4C. Monumental High-Tang Torso, Shoulders & Layered Monastic Kasaya (大佛胸腹与通肩袈裟)
  const lowerTorso = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.4, 6.5, 20), mats.buddhaRobeCrimson);
  lowerTorso.position.set(0, 13.6, -0.35);
  lowerTorso.scale.set(1.08, 1.0, 0.78);
  lowerTorso.castShadow = true;
  buddhaGroup.add(lowerTorso);

  const upperChest = new THREE.Mesh(new THREE.SphereGeometry(4.95, 20, 16), mats.buddhaRobeCrimson);
  upperChest.position.set(0, 19.6, -0.35);
  upperChest.scale.set(1.14, 1.08, 0.72);
  upperChest.castShadow = true;
  buddhaGroup.add(upperChest);

  // Exposed serene gilded-ochre chest & diagonal azurite monastic sash (僧祇支)
  const bareChest = new THREE.Mesh(new THREE.SphereGeometry(3.45, 16, 14), mats.buddhaSkin);
  bareChest.position.set(0, 21.0, 1.32);
  bareChest.scale.set(0.95, 0.88, 0.56);
  buddhaGroup.add(bareChest);

  const azuriteSash = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.56, 10, 24), mats.buddhaRobeAzurite);
  azuriteSash.position.set(0, 18.8, 0.2);
  azuriteSash.rotation.set(0.22, 0.08, 0.62);
  azuriteSash.scale.set(1.12, 1.0, 0.65);
  buddhaGroup.add(azuriteSash);

  // Rhythmic sculpted U-fold kasaya pleats across chest & belly (通肩U形衣纹)
  for (let p = 0; p < 4; p++) {
    const pleat = new THREE.Mesh(
      new THREE.TorusGeometry(3.6 + p * 0.36, 0.22, 8, 22, Math.PI * 0.92),
      p === 0 ? mats.gildedBronze : mats.buddhaRobeCrimson
    );
    pleat.position.set(0, 18.2 - p * 1.45, 2.65 - p * 0.14);
    pleat.rotation.z = Math.PI + 0.12;
    pleat.rotation.x = 0.22;
    buddhaGroup.add(pleat);
  }

  // Broad draped Tang shoulders wrapped seamlessly with a continuous kasaya shoulder mantle
  const shoulderMantle = new THREE.Mesh(
    new THREE.TorusGeometry(4.45, 1.48, 12, 28, Math.PI),
    mats.buddhaRobeCrimson
  );
  shoulderMantle.position.set(0, 19.6, -0.25);
  shoulderMantle.scale.set(1.16, 0.88, 0.92);
  shoulderMantle.castShadow = true;
  buddhaGroup.add(shoulderMantle);

  // Gold-bordered collar shawl rim
  const collarTrim = new THREE.Mesh(
    new THREE.TorusGeometry(3.15, 0.22, 8, 24, Math.PI * 1.15),
    mats.gildedBronze
  );
  collarTrim.position.set(0, 22.8, 1.25);
  collarTrim.rotation.z = Math.PI - 0.24;
  collarTrim.rotation.x = 0.42;
  buddhaGroup.add(collarTrim);

  // 4D. Continuous Sculpted Tang Draped Sleeves & Blessing Mudras (宽大垂袖 · 右施无畏印 · 左抚膝印)
  // Left arm: smooth continuous curved sleeve from shoulder -> elbow -> left knee
  const leftArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.75, 22.0, -0.25),
    new THREE.Vector3(-5.25, 17.8, 0.25),
    new THREE.Vector3(-4.85, 14.0, 1.65),
    new THREE.Vector3(-3.35, 11.75, 3.85),
  ]);
  const leftSleeve = new THREE.Mesh(
    new THREE.TubeGeometry(leftArmCurve, 22, 1.28, 14, false),
    mats.buddhaRobeCrimson
  );
  leftSleeve.castShadow = true;
  buddhaGroup.add(leftSleeve);

  const leftSleeveCuff = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.22, 8, 16), mats.buddhaRobeAzurite);
  leftSleeveCuff.position.set(-3.45, 11.8, 3.72);
  leftSleeveCuff.rotation.set(0.55, 0.45, 0.2);
  buddhaGroup.add(leftSleeveCuff);

  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 12), mats.buddhaSkin);
  leftHand.scale.set(0.95, 0.44, 1.36);
  leftHand.position.set(-2.75, 11.35, 4.45);
  buddhaGroup.add(leftHand);

  // Right arm: smooth continuous curved sleeve descending from shoulder -> elbow -> sweeping UP to raised Abhaya hand!
  const rightArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(4.75, 22.0, -0.25),
    new THREE.Vector3(5.35, 17.6, 0.15),
    new THREE.Vector3(4.95, 14.4, 1.65),
    new THREE.Vector3(3.95, 16.2, 3.25),
    new THREE.Vector3(3.35, 18.2, 3.85),
  ]);
  const rightSleeve = new THREE.Mesh(
    new THREE.TubeGeometry(rightArmCurve, 26, 1.24, 14, false),
    mats.buddhaRobeCrimson
  );
  rightSleeve.castShadow = true;
  buddhaGroup.add(rightSleeve);

  // Smooth draped silk sleeve fold tucked cleanly beneath the right elbow (宽袖垂褶)
  const rightDrape = new THREE.Mesh(new THREE.SphereGeometry(1.32, 14, 12), mats.buddhaRobeCrimson);
  rightDrape.scale.set(0.95, 1.38, 1.05);
  rightDrape.position.set(4.82, 14.3, 1.68);
  buddhaGroup.add(rightDrape);

  const rightCuff = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.2, 8, 16), mats.gildedBronze);
  rightCuff.position.set(3.4, 18.0, 3.8);
  rightCuff.rotation.set(0.95, -0.25, 0.2);
  buddhaGroup.add(rightCuff);

  // Raised blessing wrist, sculpted palm & graceful fingers (施无畏印)
  const rightWrist = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.66, 0.9, 12), mats.buddhaSkin);
  rightWrist.position.set(3.22, 18.6, 3.95);
  buddhaGroup.add(rightWrist);

  const rightPalm = new THREE.Mesh(new THREE.SphereGeometry(0.92, 14, 12), mats.buddhaSkin);
  rightPalm.scale.set(0.88, 1.08, 0.34);
  rightPalm.position.set(3.15, 19.65, 4.08);
  rightPalm.rotation.y = -0.18;
  buddhaGroup.add(rightPalm);

  for (let fi = 0; fi < 4; fi++) {
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.82, 6, 8), mats.buddhaSkin);
    finger.position.set(2.74 + fi * 0.28, 20.88 - Math.abs(fi - 1.5) * 0.1, 4.12);
    buddhaGroup.add(finger);
  }
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.68, 6, 8), mats.buddhaSkin);
  thumb.position.set(2.38, 19.75, 4.18);
  thumb.rotation.z = 0.58;
  buddhaGroup.add(thumb);

  // 4E. Serene Monumental Tang Head, Elongated Ears & Ushnisha (高唐庄严佛首与肉髻, local y: 24.4 to 35.5!)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.35, 2.4, 18), mats.buddhaSkin);
  neck.position.set(0, 25.1, -0.1);
  buddhaGroup.add(neck);

  // Auspicious triple neck rings (三道弯)
  for (let r = 0; r < 2; r++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.02 + r * 0.1, 0.09, 6, 18), mats.buddhaSkin);
    ring.position.set(0, 24.8 + r * 0.55, -0.05);
    ring.rotation.x = Math.PI * 0.5;
    buddhaGroup.add(ring);
  }

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 29.4, 0.15);
  // Gentle compassionate downward gaze toward pilgrims below
  headGroup.rotation.x = 0.12;

  // Plump oval High-Tang face
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(3.38, 28, 22), mats.buddhaSkin);
  cranium.scale.set(0.92, 1.15, 0.96);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Sculpted straight noble Tang nose bridge
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.48, 8), mats.buddhaSkin);
  nose.position.set(0, -0.18, 3.24);
  nose.rotation.x = 0.2;
  headGroup.add(nose);

  // Serene arched eyebrows & meditative half-closed eyes (柳叶眉与慈悲垂目) - safely below hairline!
  const browMat = new THREE.MeshStandardMaterial({ color: '#382a22', roughness: 0.78 });
  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.065, 6, 14, Math.PI * 0.72), browMat);
    brow.position.set(side * 1.04, 0.62, 2.94);
    brow.rotation.z = side * 0.14;
    brow.rotation.y = side * 0.28;
    headGroup.add(brow);

    // Subtle sculpted upper eyelid
    const lidCurve = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.065, 6, 12, Math.PI * 0.78), browMat);
    lidCurve.position.set(side * 1.04, 0.36, 3.04);
    lidCurve.rotation.z = Math.PI + side * 0.08;
    lidCurve.rotation.y = side * 0.26;
    headGroup.add(lidCurve);

    // Long pendulous auspicious Tang ears (垂肩大耳)
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.44, 2.35, 8, 12), mats.buddhaSkin);
    ear.position.set(side * 3.14, -0.38, -0.15);
    ear.rotation.z = -side * 0.08;
    headGroup.add(ear);
  }

  // Compassionate serene Tang lips
  const lips = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.1, 6, 14, Math.PI * 0.72),
    mats.buddhaRobeCrimson
  );
  lips.position.set(0, -1.35, 2.96);
  lips.rotation.z = Math.PI + 0.42;
  headGroup.add(lips);

  // Gilded forehead Urna jewel (白毫相)
  const urna = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mats.gildedBronze);
  urna.position.set(0, 1.04, 3.16);
  headGroup.add(urna);

  // Mineral-azurite High-Tang hair cap positioned cleanly ABOVE forehead & brows (ZERO clipping!)
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(3.46, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.48),
    mats.buddhaHair
  );
  hairCap.scale.set(0.95, 1.12, 1.0);
  hairCap.position.set(0, 0.62, -0.28);
  hairCap.rotation.x = -0.18;
  headGroup.add(hairCap);

  // Sculpted spiral hair-curl crown band (螺发发际) framing forehead cleanly
  for (let hc = -4; hc <= 4; hc++) {
    const a = hc * 0.26;
    const curl = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), mats.buddhaHair);
    curl.position.set(Math.sin(a) * 2.92, 1.85 - Math.abs(hc) * 0.08, Math.cos(a) * 2.65 - 0.18);
    headGroup.add(curl);
  }

  const ushnisha = new THREE.Mesh(new THREE.SphereGeometry(1.72, 18, 14), mats.buddhaHair);
  ushnisha.scale.set(1.0, 0.94, 1.0);
  ushnisha.position.set(0, 4.48, -0.25);
  headGroup.add(ushnisha);

  // Gilded lotus-jewel crest at front base of ushnisha
  const crestJewel = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mats.gildedBronze);
  crestJewel.position.set(0, 3.42, 1.55);
  headGroup.add(crestJewel);

  buddhaGroup.add(headGroup);

  // 4F. Sculpted 3D Gilded Flame Mandorla Halo behind Buddha (鎏金火焰背光)
  const haloRingOuter = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.34, 10, 36), mats.gildedBronze);
  haloRingOuter.position.set(0, 29.2, -3.5);
  buddhaGroup.add(haloRingOuter);

  const haloRingInner = new THREE.Mesh(new THREE.TorusGeometry(4.7, 0.22, 8, 32), mats.gildedBronze);
  haloRingInner.position.set(0, 29.2, -3.45);
  buddhaGroup.add(haloRingInner);

  const bodyMandorla = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.32, 10, 36), mats.gildedBronze);
  bodyMandorla.scale.set(0.95, 1.38, 1.0);
  bodyMandorla.position.set(0, 17.5, -3.95);
  buddhaGroup.add(bodyMandorla);

  // 4G. Offering Altar Table & Glowing Butter Lamps at Base of Lotus Throne (供佛案与酥油长明灯)
  const altar = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.55, 1.65), mats.vermilionWood);
  altar.position.set(0, 0.85, 6.95);
  buddhaGroup.add(altar);

  const altarTop = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.22, 1.95), mats.gildedBronze);
  altarTop.position.set(0, 1.68, 6.95);
  buddhaGroup.add(altarTop);

  for (let i = 0; i < 9; i++) {
    const lx = -3.1 + i * 0.775;
    const chalice = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.12, 0.36, 8), mats.gildedBronze);
    chalice.position.set(lx, 1.95, 6.95);
    buddhaGroup.add(chalice);

    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), mats.butterLampGlow);
    flame.scale.set(0.85, 1.35, 0.85);
    flame.position.set(lx, 2.28, 6.95);
    buddhaGroup.add(flame);
    butterLampMeshes.push(flame);
  }

  root.add(buddhaGroup);

  // =========================================================================
  // 5. VOLUMETRIC GOLDEN SUNLIGHT SHAFTS (穿透九层楼花窗的丁达尔佛光束)
  // =========================================================================
  const beamConfigs = [
    { from: new THREE.Vector3(-3.8, 33.8, 4.6), to: new THREE.Vector3(-3.6, 26.8, -6.2), rTop: 1.4, rBot: 3.4 },
    { from: new THREE.Vector3(-3.8, 26.2, 5.2), to: new THREE.Vector3(-3.6, 17.2, -6.5), rTop: 1.6, rBot: 4.1 },
    { from: new THREE.Vector3(-3.8, 17.5, 5.8), to: new THREE.Vector3(-3.6, 7.6, -5.8), rTop: 1.8, rBot: 4.4 },
  ];

  const up = new THREE.Vector3(0, 1, 0);
  for (const bc of beamConfigs) {
    const diff = new THREE.Vector3().subVectors(bc.to, bc.from);
    const len = diff.length();
    const coneGeo = new THREE.CylinderGeometry(bc.rTop, bc.rBot, len, 18, 1, true);
    const beamMesh = new THREE.Mesh(coneGeo, mats.sunbeamShader);
    beamMesh.position.copy(bc.from).addScaledVector(diff, 0.5);
    beamMesh.quaternion.setFromUnitVectors(up, diff.clone().normalize().negate());
    sunbeamGroup.add(beamMesh);
  }

  root.add(sunbeamGroup);

  return {
    root,
    caissonRoofGroup,
    mezzanineGroup,
    buddhaGroup,
    sunbeamGroup,
    butterLampMeshes,
    snowMeshes,
  };
}
