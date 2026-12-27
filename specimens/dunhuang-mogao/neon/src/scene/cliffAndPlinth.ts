import * as THREE from 'three';
import type { MaterialBank } from '../materials';
import { createPlaqueTexture } from '../textures';
import type { LanternRef } from '../types';

export interface CliffBuildResult {
  root: THREE.Group;
  westWalkwaysGroup: THREE.Group;
  rockAnchorsGroup: THREE.Group;
  snowMeshes: THREE.Object3D[];
  lanterns: LanternRef[];
}

function createSculptedCliffMass(
  width: number,
  height: number,
  depth: number,
  segX: number,
  segY: number,
  segZ: number,
  deformFn: (x: number, y: number, z: number) => [number, number, number]
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(width, height, depth, segX, segY, segZ);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const [nx, ny, nz] = deformFn(x, y, z);
    pos.setXYZ(i, nx, ny, nz);
  }
  geo.computeVertexNormals();
  return geo;
}

function addLantern(
  parent: THREE.Object3D,
  mats: MaterialBank,
  x: number,
  y: number,
  z: number,
  phase: number,
  lanterns: LanternRef[]
): void {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);

  // Hanging cord
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 6), mats.darkTimber);
  cord.position.y = -0.22;
  pivot.add(cord);

  // Top & bottom caps
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.14, 8), mats.darkTimber);
  capTop.position.y = -0.48;
  pivot.add(capTop);

  const lMat = mats.lanternGlow.clone();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), lMat);
  body.scale.set(0.88, 1.18, 0.88);
  body.position.y = -0.78;
  pivot.add(body);

  const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.12, 8), mats.darkTimber);
  capBot.position.y = -1.1;
  pivot.add(capBot);

  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.3, 6), mats.vermilionWood);
  tassel.position.y = -1.3;
  pivot.add(tassel);

  parent.add(pivot);
  lanterns.push({
    mesh: body,
    material: lMat,
    pivot,
    phase,
    baseEmissive: 1.35,
  });
}

export function buildCliffAndPlinth(mats: MaterialBank): CliffBuildResult {
  const root = new THREE.Group();
  root.name = 'CliffAndPlinthRoot';

  const westWalkwaysGroup = new THREE.Group();
  westWalkwaysGroup.name = 'WestCliffWalkways';
  const rockAnchorsGroup = new THREE.Group();
  rockAnchorsGroup.name = 'StructuralRockAnchors';

  const snowMeshes: THREE.Object3D[] = [];
  const lanterns: LanternRef[] = [];

  // =========================================================================
  // 1. MUSEUM EXHIBITION PLINTH (暗胡桃木与嵌铜博物馆展台)
  // =========================================================================
  const plinthGroup = new THREE.Group();
  plinthGroup.name = 'MuseumPlinth';

  // Main walnut body
  const baseBox = new THREE.Mesh(new THREE.BoxGeometry(68, 3.4, 52), mats.walnutPlinth);
  baseBox.position.set(0, -1.9, 0);
  baseBox.receiveShadow = true;
  plinthGroup.add(baseBox);

  // Lower stepped foot molding
  const lowerStep = new THREE.Mesh(new THREE.BoxGeometry(70.2, 1.0, 54.2), mats.walnutPlinth);
  lowerStep.position.set(0, -3.9, 0);
  lowerStep.receiveShadow = true;
  plinthGroup.add(lowerStep);

  // Top chamfered stone exhibition rim
  const topRim = new THREE.Mesh(new THREE.BoxGeometry(67.2, 0.48, 51.2), mats.courtyardStone);
  topRim.position.set(0, -0.1, 0);
  topRim.receiveShadow = true;
  plinthGroup.add(topRim);

  // Inlaid brushed brass perimeter bands (upper & lower)
  const brassBandUpper = new THREE.Mesh(new THREE.BoxGeometry(68.24, 0.24, 52.24), mats.brushedBrass);
  brassBandUpper.position.set(0, -0.58, 0);
  plinthGroup.add(brassBandUpper);

  const brassBandLower = new THREE.Mesh(new THREE.BoxGeometry(68.24, 0.16, 52.24), mats.brushedBrass);
  brassBandLower.position.set(0, -3.22, 0);
  plinthGroup.add(brassBandLower);

  // Engraved front museum brass plaque
  const plaqueTex = createPlaqueTexture(
    '敦煌莫高窟 · 第96窟九层楼',
    'MOGAO CAVE 96 · 1:100 CLIFF CUTAWAY DIORAMA',
    '#22170f',
    '#d8aa5b',
    '#f3cf83'
  );
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: plaqueTex,
    roughness: 0.36,
    metalness: 0.58,
  });
  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(14.8, 2.35, 0.36), mats.brushedBrass);
  plaqueFrame.position.set(0, -1.95, 26.15);
  plinthGroup.add(plaqueFrame);

  const plaqueFace = new THREE.Mesh(new THREE.PlaneGeometry(14.2, 2.0), plaqueMat);
  plaqueFace.position.set(0, -1.95, 26.35);
  plinthGroup.add(plaqueFace);

  root.add(plinthGroup);

  // =========================================================================
  // 2. SCULPTED LAYERED MINGSHA SANDSTONE CLIFF (鸣沙山砂岩崖体)
  // =========================================================================
  const cliffGroup = new THREE.Group();
  cliffGroup.name = 'MingshaSandstoneCliff';

  // 2A. West Cliff Wing (x: -31.8 to -12.3, z: -23.5 to +3.4, y: 0 to 44)
  const westCliffGeo = createSculptedCliffMass(19.5, 44.0, 26.8, 20, 28, 16, (x, y, z) => {
    const ny = (y + 22) / 44; // 0 at bottom, 1 at top
    const strata = Math.sin(ny * Math.PI * 16) * 0.42 + Math.cos(ny * Math.PI * 7) * 0.28;
    let nx = x;
    let nz = z;
    let outY = y;

    // Gentle natural cliff batter (recedes slightly at upper levels)
    if (z > 0) {
      nz += strata * 0.65 - ny * 1.4;
    } else {
      nz += strata * 0.5;
    }
    // Outer left western flank tapers softly into desert dunes
    if (x < -8.2) {
      const edgeT = Math.min(1, (-x - 8.2) / 1.8);
      outY -= edgeT * edgeT * 6.5 * ny;
      nx -= ny * 1.2;
    }
    // Sculpted sandstone crest ridge along top
    if (y > 19.5) {
      const ridge =
        Math.sin((x + 12) * 0.24) * 1.8 +
        Math.cos((z + 4) * 0.2) * 1.4 -
        Math.max(0, (z - 4) * 0.35);
      outY += ridge;
    }
    // Keep inner cave wall seam crisp around x = +9.75 (world x = -12.3)
    if (x > 8.6) {
      nx = x;
    }
    return [nx, outY, nz];
  });
  const westCliff = new THREE.Mesh(westCliffGeo, mats.sandstone);
  westCliff.position.set(-22.05, 22.0, -10.0);
  westCliff.castShadow = true;
  westCliff.receiveShadow = true;
  cliffGroup.add(westCliff);

  // 2B. Rear Cliff Spine behind Cave 96 (x: -13.0 to +5.6, z: -23.8 to -16.2, y: 0 to 45.2)
  const rearSpineGeo = createSculptedCliffMass(18.6, 45.2, 7.6, 16, 24, 8, (x, y, z) => {
    const ny = (y + 22.6) / 45.2;
    const strata = Math.sin(ny * Math.PI * 18) * 0.35;
    let nz = z;
    let outY = y;
    // Keep front interior mural wall plane flat at z = +3.8 (world -16.2)
    if (z < 2.8) {
      nz += strata * 0.8 - ny * 0.9;
    }
    if (y > 20.5) {
      outY += Math.sin(x * 0.28) * 1.6 + Math.cos(z * 0.3) * 0.9;
    }
    // Keep cutaway seam at x = +9.3 (world +5.6) clean and flat!
    return [x, outY, nz];
  });
  const rearSpine = new THREE.Mesh(rearSpineGeo, mats.sandstone);
  rearSpine.position.set(-3.7, 22.6, -20.0);
  rearSpine.castShadow = true;
  rearSpine.receiveShadow = true;
  cliffGroup.add(rearSpine);

  // 2C. East-Back Terraced Cliff Spur (strictly behind z = -15.4 so cutaway stays 100% open!)
  const eastSpurGeo = createSculptedCliffMass(22.5, 38.0, 9.2, 22, 20, 8, (x, y, z) => {
    const tx = (x + 11.25) / 22.5; // 0 at cutaway x=+5.6, 1 at far right x=+28.1
    const ny = (y + 19.0) / 38.0;
    const strata = Math.sin(ny * Math.PI * 14 + tx * 2.5) * 0.4;
    // Dramatic descending sandstone cliff shoulder stepping down toward desert oasis
    const heightScale = 1.04 - tx * 0.68 - tx * tx * 0.14;
    let outY = -19.0 + (y + 19.0) * heightScale;
    if (ny > 0.85) {
      outY += Math.sin(tx * Math.PI * 3.0) * 1.3;
    }
    let nz = z + (z > 0 ? strata * 0.65 - ny * 1.1 : strata * 0.5);
    if (tx > 0.88) {
      nz -= (tx - 0.88) * 14.0;
    }
    return [x, outY, nz];
  });
  const eastSpur = new THREE.Mesh(eastSpurGeo, mats.sandstone);
  eastSpur.position.set(16.8, 19.0, -19.6);
  eastSpur.castShadow = true;
  eastSpur.receiveShadow = true;
  cliffGroup.add(eastSpur);

  // 2D. Architectural Cutaway Section Plane & Geological Strata Edge (x = +5.6)
  // Vertical slice on the rear spine cutaway face (z: -23.8 to -16.1, y: 0 to 45)
  const sectionSliceRear = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 44.6, 7.9),
    mats.cutawayStrata
  );
  sectionSliceRear.position.set(5.55, 22.3, -19.95);
  sectionSliceRear.receiveShadow = true;
  cliffGroup.add(sectionSliceRear);

  // Sleek brass architectural section frame along the cutaway vertical seam
  const brassVertA = new THREE.Mesh(new THREE.BoxGeometry(0.26, 44.8, 0.26), mats.brushedBrass);
  brassVertA.position.set(5.76, 22.4, -16.05);
  cliffGroup.add(brassVertA);

  const brassVertB = new THREE.Mesh(new THREE.BoxGeometry(0.26, 43.2, 0.26), mats.brushedBrass);
  brassVertB.position.set(5.76, 21.6, -23.85);
  cliffGroup.add(brassVertB);

  // Clean stepped cavern floor slab inside Cave 96 cutaway (visible at right section)
  const caveFloorCut = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.85, 18.2), mats.courtyardStone);
  caveFloorCut.position.set(-3.6, 0.42, -7.2);
  caveFloorCut.receiveShadow = true;
  cliffGroup.add(caveFloorCut);

  const brassFloorTrim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 18.3), mats.brushedBrass);
  brassFloorTrim.position.set(5.74, 0.65, -7.2);
  cliffGroup.add(brassFloorTrim);

  // 2E. Horizontal Cliff Ledges & Eroded Sandstone Outcrops on West & East Cliff
  const outcropSpecs: [number, number, number, number, number, number][] = [
    [-26.2, 8.8, 4.1, 7.6, 1.4, 2.2],
    [-18.8, 19.2, 3.8, 8.8, 1.3, 2.0],
    [-24.8, 29.8, 3.5, 9.5, 1.5, 2.2],
    [-15.2, 37.8, 3.2, 6.4, 1.8, 2.4],
    [11.8, 14.5, -14.8, 7.2, 1.5, 2.4],
    [20.2, 9.2, -15.2, 6.6, 1.4, 2.2],
    [-28.5, 2.1, 4.8, 5.2, 3.8, 4.2],
    [9.4, 1.8, -14.8, 4.8, 3.2, 3.6],
  ];
  for (const [ox, oy, oz, ow, oh, od] of outcropSpecs) {
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(ow, oh, od), mats.sandstone);
    ledge.position.set(ox, oy, oz);
    ledge.castShadow = true;
    ledge.receiveShadow = true;
    cliffGroup.add(ledge);

    // Snow ledge dusting (shown in snow climate)
    const ledgeSnow = new THREE.Mesh(
      new THREE.BoxGeometry(ow * 0.96, 0.34, od * 0.94),
      mats.snowCap
    );
    ledgeSnow.position.set(ox, oy + oh * 0.5 + 0.14, oz);
    ledgeSnow.visible = false;
    cliffGroup.add(ledgeSnow);
    snowMeshes.push(ledgeSnow);
  }

  // Wind-swept Mingsha snow dusting seated directly on West Cliff crest (no floating east slab)
  const westCrownSnow = new THREE.Mesh(
    new THREE.BoxGeometry(16.2, 0.42, 20.5),
    mats.snowCap
  );
  westCrownSnow.position.set(-21.8, 43.8, -10.5);
  westCrownSnow.rotation.z = 0.03;
  westCrownSnow.visible = false;
  cliffGroup.add(westCrownSnow);
  snowMeshes.push(westCrownSnow);

  root.add(cliffGroup);

  // =========================================================================
  // 3. FLANKING THOUSAND-BUDDHA CAVE PORTALS (千佛洞窟群)
  // =========================================================================
  const cavesGroup = new THREE.Group();
  cavesGroup.name = 'ThousandBuddhaCaves';

  const caveDarkMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#180f09'),
    roughness: 0.95,
  });

  const addCavePortal = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    hasBuddhaNiche: boolean
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);

    // Carved rock reveal arch / lintel
    const surround = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, h + 0.9, 1.35), mats.sandstone);
    surround.position.set(0, h * 0.5, -0.3);
    g.add(surround);

    // Deep dark rock opening
    const voidBox = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.45), caveDarkMat);
    voidBox.position.set(0, h * 0.5, -0.1);
    g.add(voidBox);

    // Timber doorway frame (vermilion lintel & jambs)
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.32, 0.45), mats.vermilionWood);
    lintel.position.set(0, h + 0.08, 0.45);
    g.add(lintel);

    const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(0.24, h, 0.42), mats.vermilionWood);
    leftJamb.position.set(-w * 0.5 - 0.08, h * 0.5, 0.42);
    g.add(leftJamb);

    const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(0.24, h, 0.42), mats.vermilionWood);
    rightJamb.position.set(w * 0.5 + 0.08, h * 0.5, 0.42);
    g.add(rightJamb);

    // Subtle timber eave hood over larger portals
    if (w >= 2.2) {
      const hood = new THREE.Mesh(new THREE.BoxGeometry(w + 1.3, 0.22, 1.1), mats.roofTile);
      hood.position.set(0, h + 0.42, 0.72);
      hood.rotation.x = 0.22;
      g.add(hood);
    }

    // Miniature dimly glowing gilded seated Buddha silhouette deep inside select caves
    if (hasBuddhaNiche) {
      const miniBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.45, 8), mats.lotusStone);
      miniBase.position.set(0, 0.4, 0.15);
      g.add(miniBase);

      const miniBody = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.05, 8), mats.buddhaRobeCrimson);
      miniBody.position.set(0, 1.08, 0.15);
      g.add(miniBody);

      const miniHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mats.buddhaSkin);
      miniHead.position.set(0, 1.72, 0.15);
      g.add(miniHead);

      const miniLamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mats.butterLampGlow);
      miniLamp.position.set(0, 0.65, 0.52);
      g.add(miniLamp);
    }

    cavesGroup.add(g);
  };

  // West Cliff 3 tiers of Mogao caves (12 portals)
  const westCaveCoords: [number, number, number, number, number, boolean][] = [
    [-27.5, 3.6, 3.4, 2.3, 3.2, true],
    [-23.2, 3.6, 3.4, 2.5, 3.4, true],
    [-19.0, 3.6, 3.4, 2.2, 3.2, false],
    [-15.2, 3.6, 3.4, 2.4, 3.3, true],
    [-26.8, 13.6, 3.0, 2.2, 3.0, false],
    [-22.6, 13.6, 3.0, 2.5, 3.3, true],
    [-18.4, 13.6, 3.0, 2.2, 3.1, true],
    [-14.8, 13.6, 3.0, 2.1, 3.0, false],
    [-25.4, 23.6, 2.6, 2.1, 2.9, true],
    [-21.0, 23.6, 2.6, 2.4, 3.1, true],
    [-16.6, 23.6, 2.6, 2.2, 3.0, false],
    [-18.8, 32.8, 2.2, 1.9, 2.5, false],
  ];
  for (const [cx, cy, cz, cw, ch, niche] of westCaveCoords) {
    addCavePortal(cx, cy, cz, cw, ch, niche);
  }

  // East-back cliff spur smaller historical caves (4 portals)
  const eastCaveCoords: [number, number, number, number, number, boolean][] = [
    [10.2, 3.2, -14.8, 2.2, 3.1, true],
    [14.6, 3.2, -14.8, 2.0, 2.9, false],
    [11.8, 15.6, -15.0, 2.1, 2.8, true],
    [18.8, 3.2, -14.9, 1.9, 2.6, false],
  ];
  for (const [cx, cy, cz, cw, ch, niche] of eastCaveCoords) {
    addCavePortal(cx, cy, cz, cw, ch, niche);
  }

  root.add(cavesGroup);

  // =========================================================================
  // 4. MULTI-LEVEL WOODEN CLIFFSIDE WALKWAYS (千佛洞木构栈道)
  // =========================================================================
  const walkwayTiers = [
    { y: 3.4, z: 4.9, xStart: -29.2, xEnd: -12.6 },
    { y: 13.4, z: 4.5, xStart: -28.4, xEnd: -12.4 },
    { y: 23.4, z: 4.1, xStart: -27.0, xEnd: -12.2 },
  ];

  walkwayTiers.forEach((tier, tIdx) => {
    const length = tier.xEnd - tier.xStart;
    const midX = (tier.xStart + tier.xEnd) * 0.5;

    // Plank deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(length, 0.34, 2.6), mats.ochreTimber);
    deck.position.set(midX, tier.y, tier.z);
    deck.castShadow = true;
    deck.receiveShadow = true;
    westWalkwaysGroup.add(deck);

    // Snow on walkway deck
    const deckSnow = new THREE.Mesh(new THREE.BoxGeometry(length * 0.98, 0.16, 2.3), mats.snowCap);
    deckSnow.position.set(midX, tier.y + 0.24, tier.z);
    deckSnow.visible = false;
    westWalkwaysGroup.add(deckSnow);
    snowMeshes.push(deckSnow);

    // Front wooden balustrade rail
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.16, 0.16), mats.vermilionWood);
    topRail.position.set(midX, tier.y + 1.25, tier.z + 1.18);
    westWalkwaysGroup.add(topRail);

    const midRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.1, 0.12), mats.vermilionWood);
    midRail.position.set(midX, tier.y + 0.68, tier.z + 1.18);
    westWalkwaysGroup.add(midRail);

    // Vertical posts & cantilevered rock-socketed support struts
    const postCount = 7;
    for (let i = 0; i < postCount; i++) {
      const px = tier.xStart + 0.5 + (i / (postCount - 1)) * (length - 1.0);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.8, 0.2), mats.vermilionWood);
      post.position.set(px, tier.y + 1.9, tier.z + 1.15);
      post.castShadow = true;
      westWalkwaysGroup.add(post);

      // Diagonal cantilever brace under walkway into cliff face
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.1, 0.22), mats.darkTimber);
      brace.position.set(px, tier.y - 1.25, tier.z + 0.15);
      brace.rotation.x = 0.65;
      westWalkwaysGroup.add(brace);

      // Horizontal rock-socketed ledger beam
      const ledger = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 3.2), mats.darkTimber);
      ledger.position.set(px, tier.y - 0.25, tier.z - 0.35);
      westWalkwaysGroup.add(ledger);

      if (i % 2 === 1) {
        addLantern(
          westWalkwaysGroup,
          mats,
          px,
          tier.y + 3.55,
          tier.z + 1.22,
          tIdx * 1.7 + i * 0.85,
          lanterns
        );
      }
    }

    // Sloped wooden walkway roof eaves
    const eave = new THREE.Mesh(new THREE.BoxGeometry(length + 0.8, 0.24, 3.0), mats.roofTile);
    eave.position.set(midX, tier.y + 3.95, tier.z + 0.15);
    eave.rotation.x = 0.16;
    eave.castShadow = true;
    westWalkwaysGroup.add(eave);

    const eaveSnow = new THREE.Mesh(new THREE.BoxGeometry(length + 0.6, 0.18, 2.7), mats.snowCap);
    eaveSnow.position.set(midX, tier.y + 4.14, tier.z + 0.15);
    eaveSnow.rotation.x = 0.16;
    eaveSnow.visible = false;
    westWalkwaysGroup.add(eaveSnow);
    snowMeshes.push(eaveSnow);
  });

  // Exterior timber staircases connecting walkway tiers & ground courtyard
  const addStairFlight = (
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number
  ) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;
    const steps = 14;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 0.58), mats.ochreTimber);
      step.position.set(x0 + dx * t, y0 + dy * t, z0 + dz * t);
      westWalkwaysGroup.add(step);
    }
    const len = Math.hypot(dx, dy, dz);
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, len), mats.darkTimber);
    stringer.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5 - 0.15, (z0 + z1) * 0.5);
    stringer.lookAt(x1, y1 - 0.15, z1);
    westWalkwaysGroup.add(stringer);
  };

  addStairFlight(-28.6, 0.2, 8.2, -28.6, 3.4, 5.2);
  addStairFlight(-27.8, 3.6, 6.2, -25.4, 13.4, 5.6);
  addStairFlight(-24.8, 13.6, 5.6, -22.2, 23.4, 5.2);

  root.add(westWalkwaysGroup);

  // =========================================================================
  // 5. STRUCTURAL ROCK-ANCHOR TIE BEAMS (崖体穿榫锚固木梁 - Revealed cleanly in Explode!)
  //    Tucked into the front cliff recess behind the pagoda facade so they NEVER cross the Buddha!
  // =========================================================================
  const anchorLevels = [8.4, 16.2, 24.0, 31.6, 37.8];
  anchorLevels.forEach((ay, idx) => {
    const westX = -10.6 + idx * 0.48;
    const eastX = 2.4 - idx * 0.58;
    for (const bx of [westX, eastX]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 4.4), mats.darkTimber);
      beam.position.set(bx, ay, 3.6);
      beam.castShadow = true;
      rockAnchorsGroup.add(beam);

      const collar1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.68, 0.36), mats.brushedBrass);
      collar1.position.set(bx, ay, 2.0);
      rockAnchorsGroup.add(collar1);

      const collar2 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.68, 0.36), mats.brushedBrass);
      collar2.position.set(bx, ay, 4.8);
      rockAnchorsGroup.add(collar2);
    }

    // Front lintel tie beam linking left & right rock anchors cleanly inside the pavilion frame
    const span = eastX - westX;
    const crossTie = new THREE.Mesh(
      new THREE.BoxGeometry(span + 0.5, 0.38, 0.42),
      mats.vermilionWood
    );
    crossTie.position.set((westX + eastX) * 0.5, ay + 0.08, 2.6);
    rockAnchorsGroup.add(crossTie);
  });

  root.add(rockAnchorsGroup);

  return {
    root,
    westWalkwaysGroup,
    rockAnchorsGroup,
    snowMeshes,
    lanterns,
  };
}
