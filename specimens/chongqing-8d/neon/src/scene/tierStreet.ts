import * as THREE from 'three';
import {
  createAwningTexture,
  createBanyanLeafClusterTexture,
  createBluestoneBumpTexture,
  createBluestoneTexture,
  createHotpotBrothTexture,
  createLanternTexture,
  createLicensePlateTexture,
  createManholeCoverTexture,
  createNorenFabricTexture,
  createSandstoneWallTexture,
  createSignTexture,
  createSteamWispTexture,
  createWalnutTexture,
  createWeatheredPlasterTexture,
} from '../textures';
import {
  applyLeafSwayShader,
  createLanternHaloMaterial,
  createVolumetricHaloMaterial,
  createWetRoadMaterial,
} from '../shaders';
import { optimizeStaticGroup } from './mergeStatic';
import type { DioramaLayerHandles, WeatherMode } from '../types';

export interface StreetHandles extends DioramaLayerHandles {
  update: (simTime: number, dt: number, weather: WeatherMode, convergence: boolean) => void;
  getBanyanLeafCount: () => number;
  getFallenLeafCount: () => number;
  getRoofTileCount: () => number;
  getTaxiCount: () => number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface RoofTileTransform {
  pos: THREE.Vector3;
  rot: THREE.Euler;
  scale: THREE.Vector3;
}

/**
 * Builds an authentic Bayu Chinese curved pitched roof with:
 * - Sweeping two-tier upturned corner flying eaves (飞檐翘角)
 * - Ornate dark-grey ridge beam (正脊) with pierced crest & twin upturned finials (吻兽)
 * - Under-eave carved timber rafter tails (挑檐椽子) & cantilevered dougong brackets (斗拱)
 * - Hundreds of GPU-instanced semicircular ribbed small tiles (小青瓦) collected into tileList
 * - Rain gutters & optional vertical downspouts + matte snow cap (zero bloom whiteout)
 */
function addBayuTiledRoof(
  parent: THREE.Group,
  width: number,
  depth: number,
  peakHeight: number,
  center: THREE.Vector3,
  tileList: RoofTileTransform[],
  snowMeshes: THREE.Object3D[],
  eaveMat: THREE.MeshStandardMaterial,
  ridgeMat: THREE.MeshStandardMaterial,
  snowMat: THREE.MeshStandardMaterial,
  singleSlopeFront = false,
  timberBracketMat?: THREE.MeshStandardMaterial,
  downspoutHeight = 0
): void {
  const roofGroup = new THREE.Group();
  roofGroup.position.copy(center);
  parent.add(roofGroup);

  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const overhang = 0.48;
  const wFull = width + overhang * 2;
  const dFull = depth + overhang * 2;
  const fasciaMat = eaveMat;
  const woodMat = timberBracketMat ?? eaveMat;
  const gutterMat = new THREE.MeshStandardMaterial({ color: 0x262b32, roughness: 0.52, metalness: 0.48 });

  // Helper to place authentic Bayu overhanging eave brackets (斗拱/挑檐椽) along front eave
  const addEaveRaftersAndBrackets = (frontZ: number, yPos: number) => {
    // Continuous fascia purlin beam under eave
    const purlin = new THREE.Mesh(new THREE.BoxGeometry(wFull - 0.16, 0.08, 0.09), woodMat);
    purlin.position.set(0, yPos - 0.04, frontZ - 0.16);
    roofGroup.add(purlin);

    // Fine exposed rafter tails (挑檐木椽) spaced evenly under the overhang
    const rafterCount = Math.max(8, Math.floor(wFull / 0.34));
    for (let i = 0; i <= rafterCount; i++) {
      const rx = -wFull * 0.47 + (i / rafterCount) * (wFull * 0.94);
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.06, 0.36), woodMat);
      rafter.position.set(rx, yPos - 0.05, frontZ - 0.1);
      rafter.rotation.x = 0.24;
      roofGroup.add(rafter);
    }

    // Stepped cantilevered dougong eave bracket clusters (斗拱)
    const bracketCount = Math.max(3, Math.floor(wFull / 1.55));
    for (let i = 0; i <= bracketCount; i++) {
      const bx = -halfW * 0.9 + (i / bracketCount) * (halfW * 1.8);
      const dou = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.22), woodMat);
      dou.position.set(bx, yPos - 0.14, frontZ - 0.28);
      roofGroup.add(dou);
      const gong = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.065, 0.14), woodMat);
      gong.position.set(bx, yPos - 0.09, frontZ - 0.2);
      roofGroup.add(gong);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.075, 0.34), woodMat);
      arm.position.set(bx, yPos - 0.18, frontZ - 0.28);
      arm.rotation.x = -0.35;
      roofGroup.add(arm);
    }
  };

  // Helper to sculpt graceful upturned Bayu corner flying eaves (飞檐翘角)
  const addFlyingCornerEave = (sx: number, sz: number, yBase: number) => {
    const cornerGroup = new THREE.Group();
    cornerGroup.position.set(sx * (wFull * 0.5 - 0.05), yBase, sz * (dFull * 0.5 - 0.05));
    // Lower sweeping wing base
    const wingBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.56), ridgeMat);
    wingBase.rotation.z = sx * 0.32;
    wingBase.rotation.x = sz * -0.26;
    wingBase.position.set(sx * 0.08, 0.11, sz * 0.08);
    cornerGroup.add(wingBase);
    // Upturned slender curled flying corner horn tip (翘角尖)
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 5), ridgeMat);
    tip.position.set(sx * 0.34, 0.31, sz * 0.34);
    tip.rotation.z = sx * -0.58;
    tip.rotation.x = sz * 0.58;
    cornerGroup.add(tip);
    // Carved timber corner eave support strut underneath
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.48), woodMat);
    strut.position.set(sx * 0.12, 0.02, sz * 0.12);
    strut.rotation.y = sx * sz * (Math.PI * 0.25);
    strut.rotation.x = sz * -0.32;
    cornerGroup.add(strut);
    roofGroup.add(cornerGroup);
  };

  if (singleSlopeFront) {
    // Shed/awning Bayu pitched roof sloping forward (+Z)
    const slopeLen = Math.hypot(dFull, peakHeight);
    const slopeAngle = Math.atan2(peakHeight, dFull);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(wFull, 0.1, slopeLen), fasciaMat);
    deck.position.set(0, peakHeight * 0.5, 0);
    deck.rotation.x = slopeAngle;
    deck.castShadow = true;
    deck.receiveShadow = true;
    roofGroup.add(deck);

    addEaveRaftersAndBrackets(halfD + overhang, 0.03);

    // Upturned front corner wings (飞檐翘角)
    for (const sx of [-1, 1]) {
      addFlyingCornerEave(sx, 1, 0.04);
    }

    // Front rain gutter & optional vertical downspout
    const gutter = new THREE.Mesh(new THREE.BoxGeometry(wFull + 0.04, 0.075, 0.095), gutterMat);
    gutter.position.set(0, -0.02, halfD + overhang + 0.04);
    roofGroup.add(gutter);

    if (downspoutHeight > 0.2) {
      const dsX = -wFull * 0.48;
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, downspoutHeight, 7), gutterMat);
      pipe.position.set(dsX, -downspoutHeight * 0.5 - 0.04, halfD + overhang - 0.18);
      roofGroup.add(pipe);
      const elbow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.24), gutterMat);
      elbow.position.set(dsX, -0.06, halfD + overhang - 0.06);
      roofGroup.add(elbow);
    }

    // Ribbed 小青瓦 instanced tile ribs along the single slope
    const cols = Math.max(8, Math.floor(wFull / 0.23));
    const rows = Math.max(5, Math.floor(slopeLen / 0.36));
    for (let c = 0; c <= cols; c++) {
      const tx = -wFull * 0.5 + (c / cols) * wFull;
      const edgeLift = Math.pow(Math.abs(tx / (wFull * 0.5)), 2.8) * 0.22;
      for (let r = 0; r < rows; r++) {
        const frac = (r + 0.5) / rows;
        const tz = -dFull * 0.5 + frac * dFull;
        const ty = peakHeight * (1 - frac) + 0.08 + edgeLift * frac;
        tileList.push({
          pos: new THREE.Vector3(center.x + tx, center.y + ty, center.z + tz),
          rot: new THREE.Euler(slopeAngle - edgeLift * 0.42, 0, 0),
          scale: new THREE.Vector3(0.11, 0.075, slopeLen / rows + 0.05),
        });
      }
    }

    const snowCap = new THREE.Mesh(
      new THREE.BoxGeometry(wFull * 0.96, 0.075, slopeLen * 0.92),
      snowMat
    );
    snowCap.position.set(0, peakHeight * 0.5 + 0.11, 0);
    snowCap.rotation.x = slopeAngle;
    snowCap.visible = false;
    snowMeshes.push(snowCap);
    roofGroup.add(snowCap);
    return;
  }

  // Dual-slope classic Bayu gable roof (悬山/歇山小青瓦屋顶)
  const halfSpan = dFull * 0.5;
  const slopeLen = Math.hypot(halfSpan, peakHeight);
  const slopeAngle = Math.atan2(peakHeight, halfSpan);

  for (const side of [-1, 1]) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(wFull, 0.11, slopeLen), fasciaMat);
    deck.position.set(0, peakHeight * 0.5, side * halfSpan * 0.5);
    deck.rotation.x = side * slopeAngle;
    deck.castShadow = true;
    deck.receiveShadow = true;
    roofGroup.add(deck);

    const snowSlope = new THREE.Mesh(
      new THREE.BoxGeometry(wFull * 0.95, 0.08, slopeLen * 0.9),
      snowMat
    );
    snowSlope.position.set(0, peakHeight * 0.5 + 0.12, side * halfSpan * 0.5);
    snowSlope.rotation.x = side * slopeAngle;
    snowSlope.visible = false;
    snowMeshes.push(snowSlope);
    roofGroup.add(snowSlope);
  }

  // Front overhang rafter tails & dougong brackets
  addEaveRaftersAndBrackets(halfD + overhang, 0.02);

  // Ornate stepped main ridge beam (正脊) + decorative pierced crest + upturned twin finials (吻兽/翘尾)
  const ridgeBase = new THREE.Mesh(new THREE.BoxGeometry(wFull + 0.24, 0.18, 0.24), ridgeMat);
  ridgeBase.position.set(0, peakHeight + 0.08, 0);
  roofGroup.add(ridgeBase);

  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(wFull + 0.34, 0.08, 0.18), ridgeMat);
  ridgeCap.position.set(0, peakHeight + 0.26, 0);
  roofGroup.add(ridgeCap);

  // Center jewel finial (宝顶) & ridge spacer posts
  const centerJewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), ridgeMat);
  centerJewel.position.set(0, peakHeight + 0.36, 0);
  roofGroup.add(centerJewel);

  const postCount = Math.max(4, Math.floor(wFull / 0.65));
  for (let i = 0; i <= postCount; i++) {
    const px = -wFull * 0.45 + (i / postCount) * (wFull * 0.9);
    const spacer = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.14), ridgeMat);
    spacer.position.set(px, peakHeight + 0.19, 0);
    roofGroup.add(spacer);
  }

  for (const sx of [-1, 1]) {
    // Curved upturned dragon-tail ridge finial (翘尾吻兽)
    const finialBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.22), ridgeMat);
    finialBase.position.set(sx * (wFull * 0.5 + 0.06), peakHeight + 0.22, 0);
    finialBase.rotation.z = sx * -0.22;
    roofGroup.add(finialBase);
    const finialCurl = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 5), ridgeMat);
    finialCurl.position.set(sx * (wFull * 0.5 + 0.18), peakHeight + 0.44, 0);
    finialCurl.rotation.z = sx * -0.45;
    roofGroup.add(finialCurl);

    // 4 Sculpted Upturned Corner Flying Eaves (飞檐翘角)
    for (const sz of [-1, 1]) {
      addFlyingCornerEave(sx, sz, 0.04);
    }

    // End gable bargeboard timber trim (悬山博风板)
    for (const side of [-1, 1]) {
      const barge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, slopeLen + 0.1), woodMat);
      barge.position.set(sx * (wFull * 0.5 - 0.02), peakHeight * 0.5 + 0.02, side * halfSpan * 0.5);
      barge.rotation.x = side * slopeAngle;
      roofGroup.add(barge);
    }
  }

  // Eave fascia rain gutters along front & back + vertical iron downspouts
  for (const sz of [-1, 1]) {
    const gutter = new THREE.Mesh(new THREE.BoxGeometry(wFull + 0.04, 0.075, 0.095), gutterMat);
    gutter.position.set(0, -0.02, sz * (dFull * 0.5 + 0.04));
    roofGroup.add(gutter);
  }
  if (downspoutHeight > 0.2) {
    for (const sx of [-1, 1]) {
      const dsX = sx * (halfW + 0.04);
      const dsZ = halfD + 0.08;
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, downspoutHeight, 7), gutterMat);
      pipe.position.set(dsX, -downspoutHeight * 0.5 - 0.04, dsZ);
      roofGroup.add(pipe);
      const elbow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, overhang + 0.08), gutterMat);
      elbow.position.set(dsX, -0.06, halfD + overhang * 0.5);
      roofGroup.add(elbow);
      // Mounting wall straps along downspout
      for (let sy = -0.7; sy > -downspoutHeight + 0.4; sy -= 1.05) {
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.014, 5, 10), gutterMat);
        strap.rotation.x = Math.PI / 2;
        strap.position.set(dsX, sy, dsZ);
        roofGroup.add(strap);
      }
    }
  }

  // Populate dense instanced ribbed dark-grey 小青瓦 tiles on BOTH slopes
  const cols = Math.max(10, Math.floor(wFull / 0.22));
  const rows = Math.max(4, Math.floor(slopeLen / 0.36));
  for (const side of [-1, 1]) {
    for (let c = 0; c <= cols; c++) {
      const tx = -wFull * 0.5 + (c / cols) * wFull;
      const cornerFactor = Math.pow(Math.abs(tx / (wFull * 0.5)), 2.6);
      for (let r = 0; r < rows; r++) {
        const frac = (r + 0.5) / rows;
        const tz = side * frac * halfSpan;
        const sweep = cornerFactor * frac * 0.24;
        const ty = peakHeight * (1 - frac) + 0.08 + sweep;
        tileList.push({
          pos: new THREE.Vector3(center.x + tx, center.y + ty, center.z + tz),
          rot: new THREE.Euler(side * (slopeAngle - sweep * 0.48), 0, 0),
          scale: new THREE.Vector3(0.11, 0.075, slopeLen / rows + 0.05),
        });
      }
    }
  }
}

/**
 * Builds a museum-grade smoothly sculpted yellow Chongqing Taxi (重庆黄色出租车 / 黄色“法拉利”):
 * - Extruded beveled lower chassis + curved hood & beveled rear trunk + emerald-teal lower skirt
 * - Recessed slatted front radiator grille + multi-element headlights (warm bulb + outer lens + turn)
 * - Tapered greenhouse with curved slanted windshield/rear glass, thin dark A/B/C pillars & side mirrors
 * - Visible interior dashboard, steering wheel, seats & driver silhouette
 * - Flared wheel arches, recessed dark wheel wells, rubber tires & 5-spoke silver alloy rims
 * - Multi-element crimson tail-light clusters, crisp Canvas2D blue Chinese license plates, roof TAXI beacon
 * - Soft Fresnel-faded volumetric headlight cones on the wet asphalt
 */
function buildChongqingTaxi(
  plateText: string,
  clipPlanes: THREE.Plane[],
  emissiveList: DioramaLayerHandles['emissiveMaterials'],
  volumetricCones: THREE.Mesh[],
  coneOpacity = 0.11
): THREE.Group {
  const taxi = new THREE.Group();

  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xeeb418,
    roughness: 0.4,
    metalness: 0.18,
    clippingPlanes: clipPlanes,
  });
  const tealSkirtMat = new THREE.MeshStandardMaterial({
    color: 0x156250,
    roughness: 0.4,
    metalness: 0.16,
    clippingPlanes: clipPlanes,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x101c28,
    roughness: 0.2,
    metalness: 0.62,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    clippingPlanes: clipPlanes,
  });
  const clearLensMat = new THREE.MeshStandardMaterial({
    color: 0xe6f2ff,
    roughness: 0.06,
    metalness: 0.35,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    clippingPlanes: clipPlanes,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x191d22,
    roughness: 0.72,
    metalness: 0.14,
    clippingPlanes: clipPlanes,
  });
  const pillarDarkMat = new THREE.MeshStandardMaterial({
    color: 0x12151a,
    roughness: 0.38,
    metalness: 0.42,
    clippingPlanes: clipPlanes,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd4dce6,
    roughness: 0.18,
    metalness: 0.9,
    clippingPlanes: clipPlanes,
  });
  const wheelRimMat = new THREE.MeshStandardMaterial({
    color: 0xc8d0da,
    roughness: 0.24,
    metalness: 0.85,
    clippingPlanes: clipPlanes,
  });
  const interiorMat = new THREE.MeshStandardMaterial({
    color: 0x2d2826,
    roughness: 0.82,
    clippingPlanes: clipPlanes,
  });
  const driverMat = new THREE.MeshStandardMaterial({
    color: 0x202632,
    roughness: 0.78,
    clippingPlanes: clipPlanes,
  });
  const driverSkinMat = new THREE.MeshStandardMaterial({
    color: 0xd8b294,
    roughness: 0.7,
    clippingPlanes: clipPlanes,
  });

  // 1. Sculpted beveled lower sedan body (ExtrudeGeometry side silhouette with curved hood & beveled rear trunk!)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-1.32, 0.22);
  bodyShape.lineTo(1.32, 0.22);
  bodyShape.quadraticCurveTo(1.42, 0.25, 1.42, 0.38); // front chin bumper curve
  bodyShape.quadraticCurveTo(1.41, 0.54, 1.24, 0.58); // beveled nose
  bodyShape.quadraticCurveTo(0.92, 0.65, 0.58, 0.68); // aerodynamic curved hood
  bodyShape.lineTo(-0.74, 0.69); // beltline deck
  bodyShape.quadraticCurveTo(-1.14, 0.68, -1.32, 0.62); // beveled rear trunk deck
  bodyShape.quadraticCurveTo(-1.42, 0.54, -1.4, 0.34); // rear tail curvature
  bodyShape.quadraticCurveTo(-1.39, 0.23, -1.32, 0.22);

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.04,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.055,
    bevelSegments: 3,
  });
  bodyGeo.translate(0, 0, -0.52);
  const lowerBody = new THREE.Mesh(bodyGeo, yellowMat);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  taxi.add(lowerBody);

  // Iconic Chongqing emerald-teal lower rocker skirt stripe conforming to lower body
  const skirtShape = new THREE.Shape();
  skirtShape.moveTo(-1.36, 0.2);
  skirtShape.lineTo(1.36, 0.2);
  skirtShape.lineTo(1.39, 0.33);
  skirtShape.lineTo(-1.39, 0.33);
  skirtShape.closePath();
  const skirtGeo = new THREE.ExtrudeGeometry(skirtShape, {
    depth: 1.12,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  skirtGeo.translate(0, 0, -0.56);
  const skirtBand = new THREE.Mesh(skirtGeo, tealSkirtMat);
  taxi.add(skirtBand);

  // Sculpted front & rear dark lower bumper spoilers + front air dam + twin exhaust tips
  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 1.14), darkMat);
  frontLip.position.set(1.38, 0.22, 0);
  taxi.add(frontLip);
  const rearLip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 1.14), darkMat);
  rearLip.position.set(-1.38, 0.22, 0);
  taxi.add(rearLip);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8), chromeMat);
  exhaust.rotation.z = Math.PI / 2;
  exhaust.position.set(-1.42, 0.2, 0.36);
  taxi.add(exhaust);

  // Recessed dark front radiator grille with 3 chrome horizontal slats & emblem
  const grilleRecess = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.56), darkMat);
  grilleRecess.position.set(1.42, 0.45, 0);
  taxi.add(grilleRecess);
  for (const gy of [0.40, 0.45, 0.50]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.016, 0.52), chromeMat);
    slat.position.set(1.465, gy, 0);
    taxi.add(slat);
  }
  const grilleBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 10), chromeMat);
  grilleBadge.rotation.z = Math.PI / 2;
  grilleBadge.position.set(1.47, 0.45, 0);
  taxi.add(grilleBadge);

  // Subtle hood crease ribs & chrome side door handles + door panel seams
  for (const sz of [-0.605, 0.605]) {
    for (const hx of [0.16, -0.32]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 0.025), chromeMat);
      handle.position.set(hx, 0.59, sz);
      taxi.add(handle);
    }
    for (const dx of [0.46, -0.05, -0.58]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.36, 0.015), darkMat);
      seam.position.set(dx, 0.49, sz * 0.99);
      taxi.add(seam);
    }
  }

  // 2. Sculpted Curved Sedan Roof Crown + Tapered Tumblehome Greenhouse!
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.68, 1.07);
  roofShape.quadraticCurveTo(-0.14, 1.17, 0.36, 1.07);
  roofShape.lineTo(0.32, 1.02);
  roofShape.quadraticCurveTo(-0.14, 1.11, -0.64, 1.02);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 0.84,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.035,
    bevelSegments: 3,
  });
  roofGeo.translate(0, 0, -0.42);
  const roofCrown = new THREE.Mesh(roofGeo, yellowMat);
  roofCrown.castShadow = true;
  taxi.add(roofCrown);

  // Interior Cabin Details (visible cleanly through translucent wraparound windshield & side windows!)
  const dashboard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.88), interiorMat);
  dashboard.position.set(0.46, 0.74, 0);
  taxi.add(dashboard);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.016, 6, 14), darkMat);
  steeringWheel.rotation.y = Math.PI / 2;
  steeringWheel.rotation.x = -0.25;
  steeringWheel.position.set(0.32, 0.83, -0.22); // Left-hand drive in China!
  taxi.add(steeringWheel);

  // Front bucket seats with headrests + rear bench
  for (const sz of [-0.22, 0.22]) {
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.3, 0.32), interiorMat);
    backrest.position.set(0.0, 0.82, sz);
    backrest.rotation.z = 0.14;
    taxi.add(backrest);
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.16), interiorMat);
    headrest.position.set(-0.04, 1.0, sz);
    taxi.add(headrest);
  }
  const rearBench = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.82), interiorMat);
  rearBench.position.set(-0.46, 0.81, 0);
  rearBench.rotation.z = 0.16;
  taxi.add(rearBench);

  // Driver silhouette seated on left (-Z side for +X heading = LHD!)
  const driverTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.12, 0.26, 8), driverMat);
  driverTorso.position.set(0.1, 0.82, -0.22);
  taxi.add(driverTorso);
  const driverHead = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 7), driverSkinMat);
  driverHead.position.set(0.09, 1.0, -0.22);
  taxi.add(driverHead);
  const driverHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.56),
    darkMat
  );
  driverHair.position.set(0.08, 1.02, -0.22);
  taxi.add(driverHair);

  // Slanted Curved Wrap-Around Front Windshield & Rear Window Glass
  const fGlassGrp = new THREE.Group();
  fGlassGrp.position.set(0.51, 0.89, 0);
  fGlassGrp.rotation.z = 0.66;
  const fGlassPane = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.56, 0.94), glassMat);
  fGlassGrp.add(fGlassPane);
  // Twin delicate windshield wiper blades
  for (const wz of [-0.2, 0.18]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.22, 0.016), darkMat);
    wiper.position.set(0.018, -0.17, wz);
    wiper.rotation.x = 0.82;
    fGlassGrp.add(wiper);
  }
  taxi.add(fGlassGrp);

  const rGlassGrp = new THREE.Group();
  rGlassGrp.position.set(-0.77, 0.89, 0);
  rGlassGrp.rotation.z = -0.68;
  const rGlassPane = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.52, 0.92), glassMat);
  rGlassGrp.add(rGlassPane);
  taxi.add(rGlassGrp);

  // Side windows tilted slightly inward (tumblehome!) + Thin Dark A/B/C Pillars + Yellow C-pillar Sail
  for (const sign of [-1, 1]) {
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.39, 0.02), glassMat);
    sideWin.position.set(-0.14, 0.87, sign * 0.49);
    sideWin.rotation.x = -sign * 0.16;
    taxi.add(sideWin);

    // Sleek angled A-pillar (thin yellow outer + dark inner)
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.56, 0.048), pillarDarkMat);
    aPillar.position.set(0.49, 0.89, sign * 0.48);
    aPillar.rotation.z = 0.64;
    aPillar.rotation.x = -sign * 0.16;
    taxi.add(aPillar);

    // Thin dark B-pillar dividing front & rear doors
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.42, 0.045), pillarDarkMat);
    bPillar.position.set(-0.08, 0.88, sign * 0.495);
    bPillar.rotation.x = -sign * 0.16;
    taxi.add(bPillar);

    // Sculpted C-pillar framing rear glass
    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.52, 0.055), yellowMat);
    cPillar.position.set(-0.73, 0.89, sign * 0.48);
    cPillar.rotation.z = -0.64;
    cPillar.rotation.x = -sign * 0.16;
    taxi.add(cPillar);

    // Aerodynamic wing mirror mounted on angled stalk
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.09), darkMat);
    stalk.position.set(0.48, 0.72, sign * 0.58);
    taxi.add(stalk);
    const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.065, 0.12), yellowMat);
    mirrorCap.position.set(0.46, 0.74, sign * 0.65);
    taxi.add(mirrorCap);
  }

  // 3. Aerodynamic Glowing "出租 · TAXI" Roof Lightbox Beacon
  const roofSignTex = createSignTexture({
    width: 192,
    height: 72,
    bg: '#fff4ca',
    border: '#175844',
    title: '出租 TAXI',
    textColor: '#124634',
  });
  const roofSignMat = new THREE.MeshStandardMaterial({
    map: roofSignTex,
    emissiveMap: roofSignTex,
    emissive: 0xffe69c,
    emissiveIntensity: 0.9,
    roughness: 0.28,
    clippingPlanes: clipPlanes,
  });
  emissiveList.push({
    material: roofSignMat,
    nightIntensity: 0.9,
    dayIntensity: 0.22,
    snowIntensity: 0.92,
  });
  const beaconPad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.54), darkMat);
  beaconPad.position.set(-0.08, 1.15, 0);
  taxi.add(beaconPad);
  const roofBox = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.145, 0.48), roofSignMat);
  roofBox.position.set(-0.08, 1.23, 0);
  taxi.add(roofBox);

  // 4. Crisp Blue Chongqing License Plates (渝A·8D023 / 渝A·6T918 / 渝A·3F520) Front & Rear!
  const plateTex = createLicensePlateTexture(plateText);
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    emissiveMap: plateTex,
    emissive: 0x6a90d8,
    emissiveIntensity: 0.36,
    roughness: 0.32,
    clippingPlanes: clipPlanes,
  });
  const frontPlateFrame = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.145, 0.41), darkMat);
  frontPlateFrame.position.set(1.455, 0.31, 0);
  taxi.add(frontPlateFrame);
  const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.125), plateMat);
  frontPlate.rotation.y = Math.PI / 2;
  frontPlate.position.set(1.472, 0.31, 0);
  taxi.add(frontPlate);

  const rearPlateFrame = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.145, 0.41), darkMat);
  rearPlateFrame.position.set(-1.435, 0.35, 0);
  taxi.add(rearPlateFrame);
  const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.125), plateMat);
  rearPlate.rotation.y = -Math.PI / 2;
  rearPlate.position.set(-1.452, 0.35, 0);
  taxi.add(rearPlate);

  // 5. Multi-Element Headlights (Recessed Housing + Warm Inner Bulb + Clear Outer Lens + Amber Turn)
  //    & Multi-Element Crimson Tail-Light Clusters
  const hlBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e2,
    emissive: 0xffe4a4,
    emissiveIntensity: 1.38,
    roughness: 0.15,
    clippingPlanes: clipPlanes,
  });
  emissiveList.push({ material: hlBulbMat, nightIntensity: 1.38, dayIntensity: 0.25, snowIntensity: 1.32 });

  const turnAmberMat = new THREE.MeshStandardMaterial({
    color: 0xffa828,
    emissive: 0xff8814,
    emissiveIntensity: 0.96,
    roughness: 0.25,
    clippingPlanes: clipPlanes,
  });
  emissiveList.push({ material: turnAmberMat, nightIntensity: 0.96, dayIntensity: 0.2, snowIntensity: 0.94 });

  const tlMat = new THREE.MeshStandardMaterial({
    color: 0xff3b2c,
    emissive: 0xff2014,
    emissiveIntensity: 1.34,
    roughness: 0.22,
    clippingPlanes: clipPlanes,
  });
  emissiveList.push({ material: tlMat, nightIntensity: 1.34, dayIntensity: 0.25, snowIntensity: 1.3 });

  const revLightMat = new THREE.MeshStandardMaterial({
    color: 0xeaf0f6,
    emissive: 0xd8e4f0,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    clippingPlanes: clipPlanes,
  });

  // Rear thin crimson tail-light clusters + trunk reflector accent strip
  const trunkTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.62), chromeMat);
  trunkTrim.position.set(-1.43, 0.55, 0);
  taxi.add(trunkTrim);

  for (const lz of [-0.41, 0.41]) {
    // Front multi-element wraparound headlamp pod
    const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.125, 0.27), darkMat);
    hlHousing.position.set(1.38, 0.48, lz);
    taxi.add(hlHousing);

    const innerBulb = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.05, 10), hlBulbMat);
    innerBulb.rotation.z = Math.PI / 2;
    innerBulb.position.set(1.425, 0.48, lz * 0.92);
    taxi.add(innerBulb);

    const turnDot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.085, 0.06), turnAmberMat);
    turnDot.position.set(1.41, 0.48, lz * 1.24);
    taxi.add(turnDot);

    const outerLens = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.28), clearLensMat);
    outerLens.position.set(1.445, 0.48, lz);
    taxi.add(outerLens);

    // Lower front bumper fog lamp pod
    const fogLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.04, 8), hlBulbMat);
    fogLamp.rotation.z = Math.PI / 2;
    fogLamp.position.set(1.42, 0.29, lz * 1.06);
    taxi.add(fogLamp);

    // Rear crimson tail-light cluster (ruby main bar + reverse optic + amber corner)
    const tlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.28), darkMat);
    tlHousing.position.set(-1.4, 0.52, lz);
    taxi.add(tlHousing);

    const tlRuby = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.065, 0.24), tlMat);
    tlRuby.position.set(-1.43, 0.535, lz);
    taxi.add(tlRuby);

    const tlRev = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.032, 0.09), revLightMat);
    tlRev.position.set(-1.43, 0.485, lz * 0.85);
    taxi.add(tlRev);

    // Soft Fresnel-faded volumetric headlight cone on the wet asphalt road
    const coneMat = createVolumetricHaloMaterial(0xffe6aa, coneOpacity);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.54, 2.5, 14, 1, true), coneMat);
    cone.rotation.z = Math.PI / 2 + 0.13;
    cone.position.set(2.6, 0.34, lz * 0.96);
    volumetricCones.push(cone);
    taxi.add(cone);
  }

  // 6. Flared Wheel Arches, Recessed Dark Wheel Wells, Rounded Tires & 5-Spoke Silver Alloy Rims!
  const tireTorusGeo = new THREE.TorusGeometry(0.175, 0.062, 8, 16);
  const rimRingGeo = new THREE.TorusGeometry(0.135, 0.016, 6, 16);
  const spokeGeo = new THREE.BoxGeometry(0.24, 0.026, 0.022);
  const wellGeo = new THREE.CylinderGeometry(0.265, 0.265, 0.14, 14);
  wellGeo.rotateX(Math.PI / 2);

  for (const wx of [-0.84, 0.86]) {
    for (const wz of [-0.55, 0.55]) {
      const sideSign = wz > 0 ? 1 : -1;

      // Dark recessed wheel well pocket
      const wheelWell = new THREE.Mesh(wellGeo, pillarDarkMat);
      wheelWell.position.set(wx, 0.24, wz - sideSign * 0.03);
      taxi.add(wheelWell);

      // Sculpted flared yellow fender arch + dark inner lip
      const flare = new THREE.Mesh(
        new THREE.TorusGeometry(0.275, 0.038, 7, 14, Math.PI),
        yellowMat
      );
      flare.position.set(wx, 0.24, wz + sideSign * 0.045);
      taxi.add(flare);

      const innerLip = new THREE.Mesh(
        new THREE.TorusGeometry(0.25, 0.022, 6, 12, Math.PI),
        darkMat
      );
      innerLip.position.set(wx, 0.24, wz + sideSign * 0.055);
      taxi.add(innerLip);

      // Rounded rubber tire + recessed brake rotor + 5-spoke silver alloy star rim!
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(wx, 0.235, wz);

      const tireCore = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.13, 14), darkMat);
      tireCore.rotation.x = Math.PI / 2;
      wheelGroup.add(tireCore);

      const tireTread = new THREE.Mesh(tireTorusGeo, darkMat);
      wheelGroup.add(tireTread);

      const rimOuter = new THREE.Mesh(rimRingGeo, wheelRimMat);
      rimOuter.position.z = sideSign * 0.058;
      wheelGroup.add(rimOuter);

      const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.03, 10), chromeMat);
      hubCap.rotation.x = Math.PI / 2;
      hubCap.position.z = sideSign * 0.062;
      wheelGroup.add(hubCap);

      // 5 radial silver alloy spokes
      for (let s = 0; s < 5; s++) {
        const spoke = new THREE.Mesh(spokeGeo, wheelRimMat);
        spoke.rotation.z = (s / 5) * Math.PI;
        spoke.position.z = sideSign * 0.056;
        wheelGroup.add(spoke);
      }

      taxi.add(wheelGroup);
    }
  }

  return taxi;
}

/**
 * Articulated proportioned miniature Chongqing pedestrian:
 * - Distinct legs/shoes in subtle stride, tailored trench coat/jacket with collar & shoulders
 * - Knit scarf, optional crossbody bag/tote, articulated arms, styled hair
 * - 8-ribbed translucent vinyl or colored cloth umbrella with curved J-handle & fine metal spoke tips!
 */
function buildPedestrianWithUmbrella(
  coatColor: number,
  umbrellaColor: number,
  translucentUmbrella: boolean,
  umbrellasOut: THREE.Object3D[],
  variantSeed = 1
): THREE.Group {
  const g = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.82 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.55 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6be9e, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x171514, roughness: 0.84 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2a2f36, metalness: 0.74, roughness: 0.34 });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x4b2b18, roughness: 0.55 });

  const scarfColors = [0xb8382c, 0xd8a84a, 0x3b6e58, 0xc8c0b4, 0x2c486e];
  const scarfMat = new THREE.MeshStandardMaterial({
    color: scarfColors[variantSeed % scarfColors.length],
    roughness: 0.86,
  });
  const bagMat = new THREE.MeshStandardMaterial({
    color: variantSeed % 2 === 0 ? 0x5c3622 : 0x242830,
    roughness: 0.62,
  });

  // Subtle walking stride legs + dark shoes resting cleanly at y = 0
  const stride = (variantSeed % 3 - 1) * 0.08;
  for (const [side, sx, dz] of [[-1, -0.058, stride], [1, 0.058, -stride]] as const) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.44, 7), pantsMat);
    leg.position.set(sx, 0.24, dz);
    leg.rotation.x = side * stride * 1.6;
    g.add(leg);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.052, 0.135), shoeMat);
    shoe.position.set(sx, 0.026, dz + 0.035);
    g.add(shoe);
  }

  // Tailored trench coat / jacket with flared hem, sculpted shoulder yoke & turned-up collar
  const isTrench = variantSeed % 2 === 0;
  const coatSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, isTrench ? 0.175 : 0.135, isTrench ? 0.42 : 0.3, 10),
    coatMat
  );
  coatSkirt.position.set(0, isTrench ? 0.54 : 0.59, 0);
  coatSkirt.castShadow = true;
  g.add(coatSkirt);

  const upperTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.112, 0.28, 10), coatMat);
  upperTorso.position.set(0, 0.78, 0);
  upperTorso.scale.set(1.16, 1.0, 0.78);
  upperTorso.castShadow = true;
  g.add(upperTorso);

  // Rounded shoulders + tailored coat collar + cozy knit scarf
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 7), coatMat);
  shoulders.scale.set(1.25, 0.55, 0.78);
  shoulders.position.set(0, 0.89, 0);
  g.add(shoulders);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.032, 6, 12), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0, 0.94, 0.01);
  g.add(scarf);
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.18, 0.028), scarfMat);
  scarfTail.position.set(-0.045, 0.84, 0.105);
  scarfTail.rotation.z = 0.14;
  g.add(scarfTail);

  // Articulated Left Arm (swinging / carrying shoulder tote or crossbody bag)
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.36, 7), coatMat);
  armL.position.set(-0.155, 0.72, -0.02);
  armL.rotation.z = 0.18;
  g.add(armL);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 5), skinMat);
  handL.position.set(-0.185, 0.54, -0.02);
  g.add(handL);

  if (variantSeed % 3 !== 2) {
    // Crossbody shoulder bag / tote hanging beside left hip
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.19, 0.21), bagMat);
    bag.position.set(-0.18, 0.58, 0.02);
    g.add(bag);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.32, 0.02), bagMat);
    strap.position.set(-0.14, 0.76, 0.06);
    strap.rotation.z = -0.3;
    g.add(strap);
  }

  // Articulated Right Arm raised forward gripping the umbrella J-handle
  const upperArmR = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.034, 0.22, 7), coatMat);
  upperArmR.position.set(0.15, 0.81, 0.04);
  upperArmR.rotation.z = -0.22;
  upperArmR.rotation.x = -0.45;
  g.add(upperArmR);

  const forearmR = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.2, 7), coatMat);
  forearmR.position.set(0.15, 0.77, 0.15);
  forearmR.rotation.x = Math.PI * 0.42;
  g.add(forearmR);

  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.034, 6, 5), skinMat);
  handR.position.set(0.14, 0.79, 0.23);
  g.add(handR);

  // Neck, Head & Hair Style
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.08, 7), skinMat);
  neck.position.set(0, 0.96, 0);
  g.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.098, 10, 8), skinMat);
  head.position.set(0, 1.06, 0.01);
  g.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.106, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hair.position.set(0, 1.075, -0.01);
  g.add(hair);
  if (variantSeed % 3 === 1) {
    // Low hair bun / bob silhouette
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.048, 7, 6), hairMat);
    bun.position.set(0, 1.04, -0.105);
    g.add(bun);
  }

  // 8-Ribbed Translucent Vinyl or Colored Cloth Umbrella with Curved J-Handle & Metal Spoke Tips!
  const umbGroup = new THREE.Group();
  umbGroup.position.set(0.14, 0.79, 0.22);
  umbGroup.rotation.z = -0.12;
  umbGroup.rotation.x = 0.06;

  // Slender steel shaft + top ferrule spike
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.78, 6), steelMat);
  shaft.position.y = 0.36;
  umbGroup.add(shaft);

  const ferrule = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.07, 6), steelMat);
  ferrule.position.y = 0.77;
  umbGroup.add(ferrule);

  // Curved wooden/dark J-handle held cleanly in hand
  const jHook = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.013, 6, 10, Math.PI), handleMat);
  jHook.rotation.z = Math.PI;
  jHook.position.set(-0.042, -0.02, 0);
  umbGroup.add(jHook);

  // 8-segment domed canopy (translucent vinyl shows glossy Fresnel sheen + internal ribs!)
  const canopyMat = new THREE.MeshStandardMaterial({
    color: umbrellaColor,
    roughness: translucentUmbrella ? 0.14 : 0.46,
    metalness: translucentUmbrella ? 0.16 : 0.06,
    transparent: translucentUmbrella,
    opacity: translucentUmbrella ? 0.56 : 1.0,
    side: THREE.DoubleSide,
    depthWrite: !translucentUmbrella,
  });
  const canopyRadius = 0.44;
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(canopyRadius, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.44),
    canopyMat
  );
  canopy.position.y = 0.44;
  canopy.scale.set(1.0, 0.66, 1.0);
  umbGroup.add(canopy);

  // 8 fine metallic umbrella ribs radiating from apex down to metallic spoke tips!
  const ribPitch = 0.44 * Math.PI;
  const rimR = canopyRadius * Math.sin(ribPitch);
  const rimY = 0.44 + canopyRadius * Math.cos(ribPitch) * 0.66;
  const apex = new THREE.Vector3(0, 0.44 + canopyRadius * 0.66, 0);
  const ribGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 1.0, 4);
  const tipGeo = new THREE.SphereGeometry(0.011, 5, 4);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const midPt = new THREE.Vector3(
      Math.cos(a) * rimR * 0.56,
      0.44 + canopyRadius * Math.cos(ribPitch * 0.52) * 0.66,
      Math.sin(a) * rimR * 0.56
    );
    const rimPt = new THREE.Vector3(Math.cos(a) * rimR, rimY, Math.sin(a) * rimR);

    // Upper & lower rib segments following the dome curve
    for (const [p0, p1] of [[apex, midPt], [midPt, rimPt]] as const) {
      const seg = new THREE.Mesh(ribGeo, steelMat);
      const len = p0.distanceTo(p1);
      seg.scale.set(1, len, 1);
      seg.position.copy(p0).add(p1).multiplyScalar(0.5);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize());
      umbGroup.add(seg);
    }

    // Fine metallic spoke tip bead at canopy edge
    const tip = new THREE.Mesh(tipGeo, steelMat);
    tip.position.copy(rimPt);
    umbGroup.add(tip);
  }

  umbrellasOut.push(umbGroup);
  g.add(umbGroup);
  return g;
}

/**
 * Detailed parked Chongqing delivery e-scooter (外卖电瓶车):
 * - Sculpted curved front apron, glowing round headlamp, handlebars with grips & twin mirrors
 * - Spoked wheels with fenders & kickstand, cushioned saddle, foot-deck
 * - Iconic yellow or blue insulated delivery box with reflective safety stripes & strap buckles
 */
function buildDeliveryScooter(
  boxColor: number,
  bodyColor: number,
  emissiveList: DioramaLayerHandles['emissiveMaterials']
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.34, metalness: 0.28 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.74 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xc2cad4, roughness: 0.24, metalness: 0.85 });
  const boxMat = new THREE.MeshStandardMaterial({ color: boxColor, roughness: 0.4, metalness: 0.08 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xeaf0f6, roughness: 0.3, metalness: 0.35 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c8,
    emissive: 0xffd27a,
    emissiveIntensity: 0.96,
    roughness: 0.2,
  });
  emissiveList.push({ material: lampMat, nightIntensity: 0.96, dayIntensity: 0.18, snowIntensity: 0.96 });

  // Step-through foot deck & rear battery cowling
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.1, 0.34), darkMat);
  deck.position.set(0.02, 0.25, 0);
  g.add(deck);

  const rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 0.32), bodyMat);
  rearBody.position.set(-0.18, 0.42, 0);
  g.add(rearBody);

  // Cushioned saddle seat
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.26), darkMat);
  seat.position.set(-0.14, 0.6, 0);
  g.add(seat);

  // Sculpted angled front leg-shield fairing + glowing round headlamp + instrument pod
  const frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.34), bodyMat);
  frontShield.position.set(0.39, 0.56, 0);
  frontShield.rotation.z = 0.2;
  g.add(frontShield);

  const headlampRim = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.07, 12), chromeMat);
  headlampRim.rotation.z = Math.PI / 2;
  headlampRim.position.set(0.49, 0.72, 0);
  g.add(headlampRim);
  const headlampLens = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.076, 12), lampMat);
  headlampLens.rotation.z = Math.PI / 2;
  headlampLens.position.set(0.495, 0.72, 0);
  g.add(headlampLens);

  // Handlebar stem, rubber grips, dash pod & twin mirrors on thin chrome stalks
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.34, 7), darkMat);
  stem.position.set(0.37, 0.78, 0);
  stem.rotation.z = 0.22;
  g.add(stem);

  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 7), darkMat);
  handlebar.rotation.x = Math.PI / 2;
  handlebar.position.set(0.34, 0.91, 0);
  g.add(handlebar);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.16), darkMat);
  dash.position.set(0.37, 0.93, 0);
  g.add(dash);

  for (const sz of [-0.22, 0.22]) {
    const mStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 5), chromeMat);
    mStalk.position.set(0.34, 0.98, sz);
    mStalk.rotation.x = sz > 0 ? 0.28 : -0.28;
    g.add(mStalk);
    const mHead = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.065, 0.11), darkMat);
    mHead.position.set(0.33, 1.06, sz * 1.18);
    g.add(mHead);
  }

  // Side kickstand resting cleanly at y = 0
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 5), chromeMat);
  stand.position.set(-0.08, 0.12, 0.16);
  stand.rotation.x = 0.35;
  g.add(stand);

  // Rear cargo rack + detailed insulated delivery thermal box with lid lip, reflective stripe & straps
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.34), darkMat);
  rack.position.set(-0.44, 0.57, 0);
  g.add(rack);

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.42), boxMat);
  box.position.set(-0.44, 0.81, 0);
  box.castShadow = true;
  g.add(box);

  const boxLid = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.065, 0.44), boxMat);
  boxLid.position.set(-0.44, 1.02, 0);
  g.add(boxLid);

  const refStripe = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.045, 0.43), stripeMat);
  refStripe.position.set(-0.44, 0.72, 0);
  g.add(refStripe);

  for (const sz of [-0.215, 0.215]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.015), darkMat);
    strap.position.set(-0.44, 0.81, sz);
    g.add(strap);
  }

  // Front & rear spoked wheels with curved fenders
  for (const wx of [-0.38, 0.46]) {
    const wGrp = new THREE.Group();
    wGrp.position.set(wx, 0.19, 0);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.048, 7, 14), darkMat);
    wGrp.add(tire);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 8), chromeMat);
    hub.rotation.x = Math.PI / 2;
    wGrp.add(hub);
    for (let s = 0; s < 4; s++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.016, 0.014), chromeMat);
      sp.rotation.z = (s / 4) * Math.PI;
      wGrp.add(sp);
    }
    const fender = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.024, 5, 10, Math.PI * 0.78), bodyMat);
    fender.rotation.z = 0.2;
    wGrp.add(fender);
    g.add(wGrp);
  }
  return g;
}

/** Build glowing crimson silk lantern with sculpted 3D vertical ribs, lotus gold collars & multi-tassel fringe */
function createSilkLantern(
  lanternMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial,
  scale = 1.0,
  ribMat?: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const darkRib = ribMat ?? goldMat;

  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.24, 5), goldMat);
  cord.position.y = -0.12;
  g.add(cord);

  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * scale, 0.145 * scale, 0.06 * scale, 10), goldMat);
  capTop.position.y = -0.24;
  g.add(capTop);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.225 * scale, 14, 10), lanternMat);
  body.scale.set(1.0, 1.18, 1.0);
  body.position.y = -0.47 * scale;
  g.add(body);

  // Subtle 3D meridian ribs wrapping the silk body for close-up craft authenticity
  for (let r = 0; r < 3; r++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.227 * scale, 0.007 * scale, 4, 16), darkRib);
    rib.position.y = -0.47 * scale;
    rib.scale.set(1.0, 1.18, 1.0);
    rib.rotation.y = (r / 3) * Math.PI;
    g.add(rib);
  }

  const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.135 * scale, 0.095 * scale, 0.06 * scale, 10), goldMat);
  capBot.position.y = -0.73 * scale;
  g.add(capBot);

  // Golden knot bead + crimson/gold multi-strand tassel
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.032 * scale, 6, 5), goldMat);
  knot.position.y = -0.78 * scale;
  g.add(knot);
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.022 * scale, 0.048 * scale, 0.24 * scale, 7), goldMat);
  tassel.position.y = -0.91 * scale;
  g.add(tassel);

  return g;
}

/** Stacked molded Chongqing beer crates (山城啤酒) filled with glossy green glass bottles */
function buildBeerCrateStack(crateColors: number[]): THREE.Group {
  const g = new THREE.Group();
  const bottleMat = new THREE.MeshStandardMaterial({
    color: 0x1d6832,
    roughness: 0.14,
    metalness: 0.18,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xe6b83c, roughness: 0.35, metalness: 0.6 });
  const botBodyGeo = new THREE.CylinderGeometry(0.03, 0.032, 0.17, 7);
  const botNeckGeo = new THREE.CylinderGeometry(0.012, 0.024, 0.08, 6);

  crateColors.forEach((col, level) => {
    const cMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.56, metalness: 0.04 });
    const cg = new THREE.Group();
    cg.position.y = level * 0.28;
    cg.rotation.y = (level % 2 === 0 ? 0.04 : -0.06);

    // Base + 4 corner posts + top/mid rim rails (hollow slatted beer crate!)
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.32), cMat);
    base.position.y = 0.015;
    cg.add(base);

    for (const ry of [0.13, 0.24]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.024), cMat);
      f.position.set(0, ry, 0.148);
      const b = f.clone();
      b.position.z = -0.148;
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.045, 0.32), cMat);
      l.position.set(-0.198, ry, 0);
      const r = l.clone();
      r.position.x = 0.198;
      cg.add(f, b, l, r);
    }
    for (const sx of [-0.195, 0.195]) {
      for (const sz of [-0.145, 0.145]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.27, 0.035), cMat);
        post.position.set(sx, 0.135, sz);
        cg.add(post);
      }
    }

    // Populate bottles inside the topmost crate (or exposed crate)
    if (level === crateColors.length - 1) {
      for (let ix = 0; ix < 4; ix++) {
        for (let iz = 0; iz < 3; iz++) {
          if (ix === 3 && iz === 2) continue; // lived-in missing bottle!
          const bx = -0.135 + ix * 0.09;
          const bz = -0.088 + iz * 0.088;
          const bb = new THREE.Mesh(botBodyGeo, bottleMat);
          bb.position.set(bx, 0.115, bz);
          cg.add(bb);
          const bn = new THREE.Mesh(botNeckGeo, bottleMat);
          bn.position.set(bx, 0.23, bz);
          cg.add(bn);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.014, 6), capMat);
          cap.position.set(bx, 0.274, bz);
          cg.add(cap);
        }
      }
    }

    g.add(cg);
  });
  return g;
}

/** Authentic molded red Chongqing plastic sidewalk stool (红塑料圆凳) with splayed legs & top finger hole */
function buildRedPlasticStool(stoolMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.155, 0.045, 10), stoolMat);
  seat.position.y = 0.42;
  g.add(seat);
  const darkHole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.05, 8),
    new THREE.MeshStandardMaterial({ color: 0x3b0c0a, roughness: 0.9 })
  );
  darkHole.position.y = 0.422;
  g.add(darkHole);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.43, 6), stoolMat);
    leg.position.set(Math.cos(a) * 0.11, 0.21, Math.sin(a) * 0.11);
    leg.rotation.z = -Math.cos(a) * 0.14;
    leg.rotation.x = Math.sin(a) * 0.14;
    g.add(leg);
  }
  const brace = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.014, 5, 10), stoolMat);
  brace.rotation.x = Math.PI / 2;
  brace.position.y = 0.18;
  g.add(brace);
  return g;
}

/** Swaying multi-flap fabric doorway curtain (门帘) on a bamboo rod */
function buildDoorwayNoren(
  chars: string[],
  bgHex: string,
  textHex: string,
  borderHex: string,
  totalWidth: number,
  flapHeight: number,
  swayingFlapsOut: THREE.Object3D[]
): THREE.Group {
  const g = new THREE.Group();
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0x8a6434, roughness: 0.65 });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, totalWidth + 0.22, 8), bambooMat);
  rod.rotation.z = Math.PI / 2;
  g.add(rod);

  const count = chars.length;
  const gap = 0.045;
  const flapW = (totalWidth - gap * (count - 1)) / count;
  for (let i = 0; i < count; i++) {
    const tex = createNorenFabricTexture(chars[i], bgHex, textHex, borderHex);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.86,
      side: THREE.DoubleSide,
    });
    const pivot = new THREE.Group();
    pivot.position.set(-totalWidth * 0.5 + flapW * 0.5 + i * (flapW + gap), 0, 0);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(flapW, flapHeight), mat);
    panel.position.y = -flapHeight * 0.5;
    pivot.add(panel);
    pivot.userData.swayOffset = i * 1.15 + totalWidth;
    swayingFlapsOut.push(pivot);
    g.add(pivot);
  }
  return g;
}

/** Stacked 3-tier woven bamboo steamer baskets (竹蒸笼) with rising warm steam */
function buildBambooSteamers(
  steamTex: THREE.CanvasTexture,
  steamMeshes: THREE.Mesh[]
): THREE.Group {
  const g = new THREE.Group();
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0xc89e64, roughness: 0.78 });
  const weaveBandMat = new THREE.MeshStandardMaterial({ color: 0x7a542a, roughness: 0.82 });

  for (let i = 0; i < 3; i++) {
    const tier = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.13, 14), bambooMat);
    tier.position.y = 0.065 + i * 0.135;
    g.add(tier);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.232, 0.014, 5, 16), weaveBandMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.12 + i * 0.135;
    g.add(rim);
  }
  // Slightly ajar woven bamboo lid letting steam escape!
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.06, 14), bambooMat);
  lid.position.set(0.03, 0.44, 0);
  lid.rotation.z = -0.09;
  g.add(lid);
  const lidHandle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 5, 10, Math.PI), weaveBandMat);
  lidHandle.position.set(0.03, 0.47, 0);
  g.add(lidHandle);

  const wisp = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.86),
    new THREE.MeshBasicMaterial({
      map: steamTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  wisp.position.set(0, 0.92, 0);
  wisp.userData.steamPhase = 4.2;
  wisp.userData.baseY = 0.88;
  steamMeshes.push(wisp);
  g.add(wisp);
  return g;
}

/** Illuminated standing sidewalk A-frame menu signboard (老火锅 · 现切鲜毛肚) */
function buildAFrameSign(
  emissiveList: DioramaLayerHandles['emissiveMaterials'],
  woodMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const tex = createSignTexture({
    width: 224,
    height: 320,
    bg: '#2c0d0c',
    border: '#eab44c',
    title: '老火锅',
    subtitle: '现切鲜毛肚 · 手工冰粉',
    textColor: '#ffda78',
    serif: true,
    glowColor: '#ff4820',
  });
  const signMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0xffd284,
    emissiveIntensity: 0.72,
    roughness: 0.36,
  });
  emissiveList.push({ material: signMat, nightIntensity: 0.72, dayIntensity: 0.22, snowIntensity: 0.76 });

  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffeaad,
    emissive: 0xffb84c,
    emissiveIntensity: 1.12,
    roughness: 0.2,
  });
  emissiveList.push({ material: lampMat, nightIntensity: 1.12, dayIntensity: 0.2, snowIntensity: 1.15 });

  for (const s of [-1, 1]) {
    const legBoard = new THREE.Group();
    legBoard.position.set(0, 0.44, s * 0.14);
    legBoard.rotation.x = -s * 0.24;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.86, 0.045), woodMat);
    legBoard.add(frame);

    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.68), signMat);
    face.position.set(0, 0.04, s * 0.026);
    if (s < 0) face.rotation.y = Math.PI;
    legBoard.add(face);
    g.add(legBoard);
  }
  // Tiny overhead warm hood lamp lighting the A-frame board
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.07), lampMat);
  lamp.position.set(0, 0.88, 0.08);
  g.add(lamp);

  return g;
}

/** Flush dark-iron storm-drain grate (雨水篦子) set along the road curb */
function buildStormDrainGrate(ironMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const troughMat = new THREE.MeshStandardMaterial({ color: 0x0a0d12, roughness: 0.95 });
  const trough = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.02, 0.34), troughMat);
  trough.position.y = 0.008;
  g.add(trough);

  const rimF = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.026, 0.04), ironMat);
  rimF.position.set(0, 0.014, 0.16);
  const rimB = rimF.clone();
  rimB.position.z = -0.16;
  g.add(rimF, rimB);

  for (let bx = -0.38; bx <= 0.39; bx += 0.085) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.026, 0.3), ironMat);
    bar.position.set(bx, 0.015, 0);
    g.add(bar);
  }
  return g;
}

/** Yellow-and-black striped Chinese municipal roadside steel bollard */
function buildRoadsideBollard(ironMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xdfb220, roughness: 0.42, metalness: 0.35 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.68, 10), yellowMat);
  post.position.y = 0.34;
  post.castShadow = true;
  g.add(post);

  for (const by of [0.18, 0.42, 0.62]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.09, 10), ironMat);
    band.position.y = by;
    g.add(band);
  }
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.054, 8, 6), ironMat);
  cap.position.y = 0.68;
  g.add(cap);
  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.095, 0.03, 10), ironMat);
  basePlate.position.y = 0.015;
  g.add(basePlate);
  return g;
}

/** Classic red municipal fire hydrant (消防栓) */
function buildFireHydrant(): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xb82420, roughness: 0.38, metalness: 0.35 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc49c48, roughness: 0.35, metalness: 0.78 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.08, 10), redMat);
  base.position.y = 0.04;
  g.add(base);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.54, 10), redMat);
  barrel.position.y = 0.34;
  barrel.castShadow = true;
  g.add(barrel);
  const bonnet = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55), redMat);
  bonnet.position.y = 0.6;
  g.add(bonnet);
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 6), brassMat);
  nut.position.y = 0.73;
  g.add(nut);
  for (const sx of [-0.125, 0.125]) {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.09, 8), brassMat);
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.set(sx, 0.45, 0);
    g.add(nozzle);
  }
  return g;
}

/** Chongqing dual-bin municipal street trash bin (可回收 / 其他垃圾) */
function buildStreetTrashBin(ironMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x1e5c94, roughness: 0.46, metalness: 0.25 });
  const greyBinMat = new THREE.MeshStandardMaterial({ color: 0x454c54, roughness: 0.52, metalness: 0.3 });

  const bodyL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.68, 0.32), blueMat);
  bodyL.position.set(-0.17, 0.36, 0);
  bodyL.castShadow = true;
  g.add(bodyL);
  const bodyR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.68, 0.32), greyBinMat);
  bodyR.position.set(0.17, 0.36, 0);
  bodyR.castShadow = true;
  g.add(bodyR);
  // Curved protective rain hood canopy
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.06, 0.38), ironMat);
  hood.position.set(0, 0.84, 0);
  g.add(hood);
  for (const sx of [-0.34, 0.34]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.84, 6), ironMat);
    post.position.set(sx, 0.42, 0);
    g.add(post);
  }
  return g;
}

export function buildTierStreet(clipPlanes: THREE.Plane[]): StreetHandles {
  const group = new THREE.Group();
  group.name = 'tierStreet';

  const snowMeshes: THREE.Object3D[] = [];
  const emissiveMaterials: DioramaLayerHandles['emissiveMaterials'] = [];
  const lights: DioramaLayerHandles['lights'] = [];
  const swayingLanterns: THREE.Object3D[] = [];
  const swayingFlaps: THREE.Object3D[] = [];
  const steamMeshes: THREE.Mesh[] = [];
  const umbrellas: THREE.Object3D[] = [];
  const volumetricHalos: THREE.Mesh[] = [];
  const tileTransforms: RoofTileTransform[] = [];

  // Shared procedural textures
  const walnutTimberTex = createWalnutTexture('timber');
  const sandstone = createSandstoneWallTexture();
  const bluestoneTex = createBluestoneTexture();
  const bluestoneBump = createBluestoneBumpTexture();
  const weatheredPlaster = createWeatheredPlasterTexture();
  const brothTex = createHotpotBrothTexture();
  const manholeTex = createManholeCoverTexture();
  const lanternTex = createLanternTexture();
  const awningTex = createAwningTexture();
  const leafClusterTex = createBanyanLeafClusterTexture();
  const steamTex = createSteamWispTexture();

  // Shared materials
  const timberMat = new THREE.MeshStandardMaterial({
    map: walnutTimberTex,
    roughness: 0.72,
    metalness: 0.05,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x26160e,
    roughness: 0.74,
    metalness: 0.05,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd4a44a,
    roughness: 0.36,
    metalness: 0.74,
  });
  const sandstoneMat = new THREE.MeshStandardMaterial({
    map: sandstone.map,
    bumpMap: sandstone.bumpMap,
    bumpScale: 0.11,
    roughness: 0.88,
    metalness: 0.03,
  });
  const bluestoneMat = new THREE.MeshStandardMaterial({
    map: bluestoneTex,
    bumpMap: bluestoneBump,
    bumpScale: 0.06,
    roughness: 0.28,
    metalness: 0.16,
  });
  const plasterWallMat = new THREE.MeshStandardMaterial({
    map: weatheredPlaster.map,
    bumpMap: weatheredPlaster.bumpMap,
    bumpScale: 0.04,
    roughness: 0.88,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x2e4a28,
    roughness: 0.92,
  });
  const greyBrickMat = new THREE.MeshStandardMaterial({
    color: 0x5c6066,
    roughness: 0.88,
  });
  const roofDeckMat = new THREE.MeshStandardMaterial({
    color: 0x2c3038,
    roughness: 0.72,
    metalness: 0.12,
  });
  const roofRidgeMat = new THREE.MeshStandardMaterial({
    color: 0x393e47,
    roughness: 0.65,
    metalness: 0.16,
  });
  // Strictly matte calibrated snow (ZERO bloom whiteout!)
  const matteSnowMat = new THREE.MeshStandardMaterial({
    color: 0xd2dce8,
    roughness: 0.92,
    metalness: 0.0,
  });

  const lanternMat = new THREE.MeshStandardMaterial({
    map: lanternTex,
    emissiveMap: lanternTex,
    emissive: 0xff4420,
    emissiveIntensity: 1.24,
    roughness: 0.42,
  });
  emissiveMaterials.push({
    material: lanternMat,
    nightIntensity: 1.24,
    dayIntensity: 0.36,
    snowIntensity: 1.28,
  });

  const eaveAmberMat = new THREE.MeshStandardMaterial({
    color: 0xffcf78,
    emissive: 0xff9b2e,
    emissiveIntensity: 1.12,
    roughness: 0.35,
  });
  emissiveMaterials.push({
    material: eaveAmberMat,
    nightIntensity: 1.12,
    dayIntensity: 0.18,
    snowIntensity: 1.18,
  });

  // Calibrated deep cozy dollhouse interior wall material (NO flat bright cream lightbox!)
  const warmInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x9c6e44,
    emissive: 0xd67c32,
    emissiveIntensity: 0.34,
    roughness: 0.78,
  });
  emissiveMaterials.push({
    material: warmInteriorMat,
    nightIntensity: 0.34,
    dayIntensity: 0.08,
    snowIntensity: 0.38,
  });

  // Soft amber rice-paper lattice window backing for upper Diaojiaolou & Tea House rooms
  const latticeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xc8955c,
    emissive: 0xe6923c,
    emissiveIntensity: 0.48,
    roughness: 0.68,
  });
  emissiveMaterials.push({
    material: latticeGlowMat,
    nightIntensity: 0.48,
    dayIntensity: 0.12,
    snowIntensity: 0.52,
  });

  // =========================================================================
  // 1. STRUCTURAL BASE DECK, GLSL WET ROAD & MOUNTAIN CLIFF TERRACING
  // =========================================================================
  const streetBaseDeck = new THREE.Mesh(
    new THREE.BoxGeometry(24.0, 0.32, 20.0),
    new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.92 })
  );
  streetBaseDeck.position.set(0, -0.16, 0);
  streetBaseDeck.receiveShadow = true;
  group.add(streetBaseDeck);

  // GLSL Wet Mountain Asphalt Road (z = 4.25..9.55, y = 0.015)
  const wetRoad = createWetRoadMaterial();
  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(23.96, 5.3), wetRoad.material);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0.015, 6.9);
  group.add(roadMesh);

  // Sidewalk curbs (front & shop-side wet bluestone sidewalks)
  const shopSidewalk = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.14, 1.38), bluestoneMat);
  shopSidewalk.position.set(0, 0.07, 3.56);
  shopSidewalk.receiveShadow = true;
  group.add(shopSidewalk);

  const frontCurb = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.14, 0.56), bluestoneMat);
  frontCurb.position.set(0, 0.07, 9.72);
  frontCurb.receiveShadow = true;
  group.add(frontCurb);

  // Matte snow strips along sidewalks for 山城初雪
  const sidewalkSnowL = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.05, 0.45), matteSnowMat);
  sidewalkSnowL.position.set(-7.4, 0.16, 3.98);
  sidewalkSnowL.visible = false;
  snowMeshes.push(sidewalkSnowL);
  group.add(sidewalkSnowL);

  const sidewalkSnowR = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.05, 0.45), matteSnowMat);
  sidewalkSnowR.position.set(7.1, 0.16, 3.98);
  sidewalkSnowR.visible = false;
  snowMeshes.push(sidewalkSnowR);
  group.add(sidewalkSnowR);

  // Rear High Cliff Terrace Slab (y = 0.0..+3.85, z = -10.0..-2.8) supporting Tier +1 Liziba
  const rearCliffBlock = new THREE.Mesh(new THREE.BoxGeometry(24.0, 3.85, 7.2), sandstoneMat);
  rearCliffBlock.position.set(0, 1.925, -6.4);
  rearCliffBlock.receiveShadow = true;
  rearCliffBlock.castShadow = true;
  group.add(rearCliffBlock);

  // Mid-Cliff Sandstone Retaining Wall (堡坎) left & right of central staircase
  const leftRetainingWall = new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.8, 3.1), sandstoneMat);
  leftRetainingWall.position.set(-7.15, 1.4, -1.28);
  leftRetainingWall.receiveShadow = true;
  leftRetainingWall.castShadow = true;
  group.add(leftRetainingWall);

  const rightRetainingWall = new THREE.Mesh(new THREE.BoxGeometry(9.8, 2.65, 3.0), sandstoneMat);
  rightRetainingWall.position.set(7.05, 1.325, -1.32);
  rightRetainingWall.receiveShadow = true;
  rightRetainingWall.castShadow = true;
  group.add(rightRetainingWall);

  // Carved stone coping parapet, mossy foundation buttresses & drainage weep-holes (青苔堡坎)
  const stoneCopingL = new THREE.Mesh(new THREE.BoxGeometry(9.7, 0.16, 0.34), bluestoneMat);
  stoneCopingL.position.set(-7.15, 2.86, 0.25);
  group.add(stoneCopingL);

  const stoneCopingR = new THREE.Mesh(new THREE.BoxGeometry(9.9, 0.16, 0.34), bluestoneMat);
  stoneCopingR.position.set(7.05, 2.7, 0.18);
  group.add(stoneCopingR);

  // Damp moss-stained stone foundation courses, stepped sandstone buttresses & drainage weep-holes
  const weepMat = new THREE.MeshStandardMaterial({ color: 0x161a18, roughness: 0.96 });
  for (const [bx, by, bz] of [
    [-11.2, 1.35, 0.32],
    [-9.2, 1.35, 0.32],
    [11.35, 1.32, 0.22],
    [2.32, 1.32, 0.22],
  ] as const) {
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.46, 2.58, 0.32), sandstoneMat);
    buttress.position.set(bx, by, bz);
    group.add(buttress);
    // Moss tuft clinging to damp stone mortar ledges
    const moss = new THREE.Mesh(new THREE.SphereGeometry(0.18, 7, 5), mossMat);
    moss.scale.set(1.4, 0.55, 0.8);
    moss.position.set(bx, by + 1.18, bz + 0.14);
    group.add(moss);
  }
  // Mossy stone side foundation wall visible on right outer cliff flank (+X)
  for (let mz = -2.2; mz <= 1.2; mz += 1.1) {
    const weep = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.18, 8), weepMat);
    weep.rotation.z = Math.PI / 2;
    weep.position.set(11.98, 1.15, mz);
    group.add(weep);
    const dripMoss = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.24), mossMat);
    dripMoss.position.set(11.98, 0.72, mz);
    group.add(dripMoss);
  }
  // Damp moss patches along bottom of staircase stone cheeks
  for (const [mx, my, mz] of [
    [-2.08, 0.38, 2.65],
    [-2.08, 1.55, 0.65],
    [1.88, 0.82, 1.88],
    [1.88, 2.15, -0.35],
    [-9.55, 0.24, 2.88],
    [11.32, 0.24, 2.9],
  ] as const) {
    const mTuft = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 5), mossMat);
    mTuft.scale.set(1.2, 0.45, 1.3);
    mTuft.position.set(mx, my, mz);
    group.add(mTuft);
  }

  // =========================================================================
  // 2. WET BLUESTONE MOUNTAIN STAIRCASE (青石板梯坎, x = -2.15..+1.95)
  // =========================================================================
  const stairSteps = 16;
  const stairStartZ = 3.15;
  const stairEndZ = -2.85;
  const stairTopY = 3.82;
  const stepDepth = (stairStartZ - stairEndZ) / stairSteps;
  const stepRise = stairTopY / stairSteps;

  for (let i = 0; i < stairSteps; i++) {
    const yTop = (i + 1) * stepRise;
    const zPos = stairStartZ - (i + 0.5) * stepDepth;
    const stepMesh = new THREE.Mesh(
      new THREE.BoxGeometry(4.02, yTop, stepDepth + 0.04),
      bluestoneMat
    );
    stepMesh.position.set(-0.1, yTop * 0.5, zPos);
    stepMesh.receiveShadow = true;
    stepMesh.castShadow = true;
    group.add(stepMesh);

    // Thin matte snow edging on step treads for snow mode
    if (i % 2 === 0) {
      const stepSnow = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.035, stepDepth * 0.6),
        matteSnowMat
      );
      stepSnow.position.set(i % 4 === 0 ? -1.4 : 1.2, yTop + 0.018, zPos);
      stepSnow.visible = false;
      snowMeshes.push(stepSnow);
      group.add(stepSnow);
    }
  }

  // Stepped sandstone side balustrades & black wrought-iron central/side handrails
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1b1f24, roughness: 0.45, metalness: 0.72 });
  const stairAngle = Math.atan2(stairTopY, stairStartZ - stairEndZ);
  const stairLen = Math.hypot(stairTopY, stairStartZ - stairEndZ);

  for (const sx of [-2.04, 1.84]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, stairLen, 8), ironMat);
    rail.rotation.x = Math.PI / 2 - stairAngle;
    rail.position.set(sx, stairTopY * 0.5 + 0.78, (stairStartZ + stairEndZ) * 0.5);
    group.add(rail);

    for (let p = 0; p <= 4; p++) {
      const t = p / 4;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.85, 6), ironMat);
      post.position.set(
        sx,
        t * stairTopY + 0.42,
        stairStartZ - t * (stairStartZ - stairEndZ)
      );
      group.add(post);
    }
  }

  // =========================================================================
  // 3. CLASSIC CHONGQING DIAOJIAOLOU (巴渝吊脚楼) +「重庆老火锅」RECESSED 3D INTERIOR
  // =========================================================================
  const diaoGroup = new THREE.Group();
  group.add(diaoGroup);

  // --- Ground Level Recessed 3D Interior:「重庆老火锅」(x = -8.6..-2.35, z = 0.25..3.05) ---
  const hpFloor = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.12, 2.9), darkWoodMat);
  hpFloor.position.set(-5.45, 0.14, 1.65);
  diaoGroup.add(hpFloor);

  // Recessed glowing warm back & side interior walls (depth 2.7m!) with timber wainscoting & menu plaques
  const hpBackWall = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.72, 0.14), warmInteriorMat);
  hpBackWall.position.set(-5.45, 1.54, 0.34);
  diaoGroup.add(hpBackWall);

  // Dark walnut wainscoting & interior wooden menu board inside「重庆老火锅」
  const hpWainscot = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.96, 0.12), darkWoodMat);
  hpWainscot.position.set(-5.45, 0.64, 0.42);
  diaoGroup.add(hpWainscot);

  const hpMenuTex = createSignTexture({
    width: 384,
    height: 112,
    bg: '#38120e',
    border: '#d6a046',
    title: '鲜毛肚 · 冰球鹅肠 · 嫩鸭血',
    subtitle: '老灶牛油红锅 · 巴适得板',
    textColor: '#f6d88e',
    serif: true,
  });
  const hpMenuMat = new THREE.MeshStandardMaterial({
    map: hpMenuTex,
    emissiveMap: hpMenuTex,
    emissive: 0xffcc7e,
    emissiveIntensity: 0.48,
    roughness: 0.55,
  });
  emissiveMaterials.push({ material: hpMenuMat, nightIntensity: 0.48, dayIntensity: 0.18, snowIntensity: 0.52 });
  const hpMenuBoard = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.82, 0.08), hpMenuMat);
  hpMenuBoard.position.set(-5.45, 2.04, 0.46);
  diaoGroup.add(hpMenuBoard);

  const hpSideWallL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.75, 2.86), timberMat);
  hpSideWallL.position.set(-8.52, 1.54, 1.66);
  diaoGroup.add(hpSideWallL);

  const hpSideWallR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.75, 2.86), timberMat);
  hpSideWallR.position.set(-2.36, 1.54, 1.66);
  diaoGroup.add(hpSideWallR);

  // Stilted Bayu timber pillars & diagonal knee-braces (吊脚木柱) along front facade
  for (const px of [-8.48, -6.52, -4.38, -2.42]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 2.88, 8), timberMat);
    pillar.position.set(px, 1.56, 3.04);
    pillar.castShadow = true;
    diaoGroup.add(pillar);

    // Stone column footing pad
    const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.2, 8), bluestoneMat);
    footing.position.set(px, 0.2, 3.04);
    diaoGroup.add(footing);

    // Diagonal timber eaves bracket (雀替/撑木)
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.1), timberMat);
    brace.position.set(px, 2.74, 3.22);
    brace.rotation.x = 0.56;
    diaoGroup.add(brace);
  }

  // Carved Wooden Lattice Windows (木雕花窗) flanking the wide open hotpot entrance!
  function addCarvedLatticeWindow(cx: number, cy: number, cz: number, w: number, h: number) {
    // Lower solid wainscot wooden apron
    const apron = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.34, 0.1), timberMat);
    apron.position.set(cx, cy - h * 0.33, cz);
    diaoGroup.add(apron);

    // Outer frame rails
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.1), timberMat);
    topRail.position.set(cx, cy + h * 0.48, cz);
    diaoGroup.add(topRail);

    // Fine carved wooden lattice bars (letting viewer look straight into the glowing 3D room!)
    const cols = 4;
    for (let i = 1; i < cols; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, h * 0.64, 0.06), darkWoodMat);
      bar.position.set(cx - w * 0.5 + (i / cols) * w, cy + h * 0.16, cz);
      diaoGroup.add(bar);
    }
    for (const ry of [0.02, 0.26]) {
      const hbar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, 0.06), darkWoodMat);
      hbar.position.set(cx, cy + ry * h, cz);
      diaoGroup.add(hbar);
    }
  }
  addCarvedLatticeWindow(-7.5, 1.48, 3.04, 1.82, 2.42);
  addCarvedLatticeWindow(-3.4, 1.48, 3.04, 1.82, 2.42);

  // REAL 3D Hotpot Furniture Inside「重庆老火锅」(visible through doorway & carved lattice!)
  const hpTableWood = new THREE.MeshStandardMaterial({ color: 0x5c3018, roughness: 0.62 });
  const hpCopper = new THREE.MeshStandardMaterial({ color: 0xcf9446, roughness: 0.32, metalness: 0.78 });
  const hpBroth = new THREE.MeshStandardMaterial({
    map: brothTex,
    emissiveMap: brothTex,
    color: 0xd42c14,
    emissive: 0xff4618,
    emissiveIntensity: 1.08,
    roughness: 0.2,
  });
  emissiveMaterials.push({ material: hpBroth, nightIntensity: 1.08, dayIntensity: 0.48, snowIntensity: 1.12 });
  const hpStoolMat = new THREE.MeshStandardMaterial({ color: 0xb02620, roughness: 0.48 });
  const pendantGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffdf9e,
    emissive: 0xffa638,
    emissiveIntensity: 1.15,
    roughness: 0.3,
  });
  emissiveMaterials.push({
    material: pendantGlowMat,
    nightIntensity: 1.15,
    dayIntensity: 0.35,
    snowIntensity: 1.18,
  });

  // Hanging dried crimson Sichuan chili strings (干辣椒串) framing the hotpot doorway!
  const chiliMat = new THREE.MeshStandardMaterial({ color: 0xbe1e14, roughness: 0.52 });
  for (const cx of [-6.32, -4.58]) {
    for (let k = 0; k < 5; k++) {
      const pod = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.11, 5), chiliMat);
      pod.position.set(cx + (k % 2 === 0 ? 0.025 : -0.025), 2.56 - k * 0.11, 2.94);
      pod.rotation.z = k % 2 === 0 ? 0.55 : -0.55;
      diaoGroup.add(pod);
    }
  }

  for (const tx of [-7.35, -5.45, -3.55]) {
    // Round wooden table
    const tblTop = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.6, 0.08, 16), hpTableWood);
    tblTop.position.set(tx, 0.84, 1.72);
    diaoGroup.add(tblTop);
    const tblPed = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.68, 8), hpTableWood);
    tblPed.position.set(tx, 0.48, 1.72);
    diaoGroup.add(tblPed);

    // Glowing red nine-grid hotpot bowl (九宫格)
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.12, 14), hpCopper);
    pot.position.set(tx, 0.92, 1.72);
    diaoGroup.add(pot);
    const soup = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 14), hpBroth);
    soup.position.set(tx, 0.98, 1.72);
    diaoGroup.add(soup);
    // Nine-grid crossbars
    for (const off of [-0.07, 0.07]) {
      const gb1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.02), hpCopper);
      gb1.position.set(tx, 1.0, 1.72 + off);
      diaoGroup.add(gb1);
      const gb2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.42), hpCopper);
      gb2.position.set(tx + off, 1.0, 1.72);
      diaoGroup.add(gb2);
    }

    // Authentic molded red plastic stools
    for (const [sx, sz] of [[-0.74, 0], [0.74, 0], [0, 0.72]]) {
      const stool = buildRedPlasticStool(hpStoolMat);
      stool.position.set(tx + sx, 0.16, 1.72 + sz);
      diaoGroup.add(stool);
    }

    // Warm woven bamboo pendant lamp hanging over table
    const pendant = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.22, 12, 1, true), timberMat);
    pendant.position.set(tx, 2.38, 1.72);
    diaoGroup.add(pendant);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), pendantGlowMat);
    bulb.position.set(tx, 2.3, 1.72);
    diaoGroup.add(bulb);

    // Subtle soft-feathered rising steam wisp above hotpot
    const steamMat = new THREE.MeshBasicMaterial({
      map: steamTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const wisp = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.9), steamMat);
    wisp.position.set(tx, 1.44, 1.72);
    wisp.userData.steamPhase = tx * 1.3;
    wisp.userData.baseY = 1.42;
    steamMeshes.push(wisp);
    diaoGroup.add(wisp);
  }

  // Swaying multi-flap fabric doorway curtain (门帘) tucked cleanly ABOVE「鲜毛肚」interior menu board!
  const hpNoren = buildDoorwayNoren(['老', '火', '锅'], '#7c1a16', '#f6d88a', '#d8a446', 1.86, 0.4, swayingFlaps);
  hpNoren.position.set(-5.45, 2.86, 3.06);
  diaoGroup.add(hpNoren);

  // Stacked green & yellow Chongqing beer crates (山城啤酒) + standing A-frame signboard outside Hotpot!
  const hpCrates = buildBeerCrateStack([0x246b38, 0xd8a822, 0x246b38]);
  hpCrates.position.set(-8.36, 0.14, 3.36);
  hpCrates.rotation.y = 0.12;
  diaoGroup.add(hpCrates);

  const hpAFrame = buildAFrameSign(emissiveMaterials, darkWoodMat);
  hpAFrame.position.set(-6.45, 0.14, 3.64);
  hpAFrame.rotation.y = 0.34;
  diaoGroup.add(hpAFrame);

  // --- Diaojiaolou 2nd Floor Cantilevered Timber Pavilion (y = 2.95..5.45) ---
  const fl2Deck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.22, 4.15), timberMat);
  fl2Deck.position.set(-5.65, 2.95, 1.32);
  fl2Deck.castShadow = true;
  diaoGroup.add(fl2Deck);

  // Authentic Bayu Cantilevered Stilt Struts & Diagonal Timber Braces (吊脚立柱/斜撑) supporting 2nd-floor overhang!
  for (const px of [-8.85, -7.25, -5.65, -4.05, -2.45]) {
    const diagStrut = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.92, 0.11), darkWoodMat);
    diagStrut.position.set(px, 2.52, 3.16);
    diagStrut.rotation.x = 0.64;
    diaoGroup.add(diagStrut);
    // Carved wooden beam-head joist projection under deck
    const joistHead = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.42), darkWoodMat);
    joistHead.position.set(px, 2.86, 3.32);
    diaoGroup.add(joistHead);
  }

  // Warm Hongyadong amber under-eave LED glow bars under 2nd floor overhang!
  const underEaveBar1 = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.08, 0.12), eaveAmberMat);
  underEaveBar1.position.set(-5.65, 2.84, 3.24);
  diaoGroup.add(underEaveBar1);

  // Recessed 2nd floor weathered lime-plaster wall framed with genuine Bayu 穿斗式 dark timber posts, beams & diagonal braces!
  const fl2Core = new THREE.Mesh(new THREE.BoxGeometry(6.35, 2.38, 3.1), plasterWallMat);
  fl2Core.position.set(-5.65, 4.24, 0.85);
  fl2Core.castShadow = true;
  diaoGroup.add(fl2Core);

  // Exposed dark-lacquered Bayu 穿斗 timber framework across 2nd floor front & side walls!
  for (const tx of [-8.78, -6.62, -4.68, -2.52]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, 2.42, 0.12), darkWoodMat);
    post.position.set(tx, 4.24, 2.4);
    diaoGroup.add(post);
  }
  for (const ty of [3.14, 5.18]) {
    const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(6.48, 0.13, 0.14), darkWoodMat);
    tieBeam.position.set(-5.65, ty, 2.4);
    diaoGroup.add(tieBeam);
  }
  // Diagonal timber knee-braces (穿斗斜撑) framing upper corners of 2nd floor plaster bays
  for (const [bx, dir] of [[-8.52, 1], [-6.88, -1], [-4.42, 1], [-2.78, -1]] as const) {
    const diag = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.56, 0.08), darkWoodMat);
    diag.position.set(bx, 4.95, 2.42);
    diag.rotation.z = dir * 0.72;
    diaoGroup.add(diag);
  }
  // Exposed side gable timber frame on right (-X staircase side) wall of 2nd floor
  for (const tz of [-0.62, 0.85, 2.32]) {
    const sPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.42, 0.12), darkWoodMat);
    sPost.position.set(-2.46, 4.24, tz);
    diaoGroup.add(sPost);
  }
  const sTie = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 3.16), darkWoodMat);
  sTie.position.set(-2.46, 4.24, 0.85);
  diaoGroup.add(sTie);

  // Glowing 2nd floor recessed intricate 3x3 carved wooden lattice window bays
  for (const wx of [-7.55, -5.65, -3.75]) {
    const winGlow = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.56, 0.12), latticeGlowMat);
    winGlow.position.set(wx, 4.25, 2.38);
    diaoGroup.add(winGlow);
    for (const dy of [-0.74, -0.25, 0.25, 0.74]) {
      const fH = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.055, 0.16), darkWoodMat);
      fH.position.set(wx, 4.25 + dy, 2.41);
      diaoGroup.add(fH);
    }
    for (const dx of [-0.67, -0.22, 0.22, 0.67]) {
      const fV = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.56, 0.16), darkWoodMat);
      fV.position.set(wx + dx, 4.25, 2.41);
      diaoGroup.add(fV);
    }
  }

  // 2nd floor veranda balcony pillars, diagonal eave braces & authentic Bayu「美人靠」canted carved balustrade!
  for (const px of [-9.05, -7.35, -5.65, -3.95, -2.25]) {
    const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 2.44, 8), timberMat);
    p2.position.set(px, 4.24, 3.22);
    diaoGroup.add(p2);
    // Decorative carved timber brackets (雀替) linking columns to upper eave beam
    for (const dx of [-0.2, 0.2]) {
      if ((px < -8.9 && dx < 0) || (px > -2.3 && dx > 0)) continue;
      const queti = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.08), darkWoodMat);
      queti.position.set(px + dx, 5.18, 3.22);
      queti.rotation.z = dx > 0 ? 0.42 : -0.42;
      diaoGroup.add(queti);
    }
  }
  const railSeat2 = new THREE.Mesh(new THREE.BoxGeometry(6.95, 0.07, 0.22), timberMat);
  railSeat2.position.set(-5.65, 3.28, 3.24);
  diaoGroup.add(railSeat2);
  const railTop2 = new THREE.Mesh(new THREE.BoxGeometry(7.02, 0.085, 0.12), timberMat);
  railTop2.position.set(-5.65, 3.84, 3.42);
  diaoGroup.add(railTop2);
  const railMid2 = new THREE.Mesh(new THREE.BoxGeometry(6.95, 0.06, 0.08), darkWoodMat);
  railMid2.position.set(-5.65, 3.55, 3.33);
  diaoGroup.add(railMid2);
  // Outward-canted 美人靠 leaning slats + carved X-fretwork balustrade panels
  for (let rx = -8.88; rx <= -2.38; rx += 0.34) {
    const bal = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.62, 0.045), darkWoodMat);
    bal.position.set(rx, 3.56, 3.34);
    bal.rotation.x = 0.28; // signature outward-canted 美人靠 profile!
    diaoGroup.add(bal);
  }
  for (const bx of [-8.2, -6.5, -4.8, -3.1]) {
    for (const rot of [0.62, -0.62]) {
      const fret = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.56, 0.04), darkWoodMat);
      fret.position.set(bx, 3.55, 3.34);
      fret.rotation.z = rot;
      fret.rotation.x = 0.28;
      diaoGroup.add(fret);
    }
  }

  // 2nd Floor lower apron eaves (小青瓦单坡挑檐 with exposed rafter tails, dougong & downspout!)
  addBayuTiledRoof(
    diaoGroup,
    7.4,
    1.55,
    0.72,
    new THREE.Vector3(-5.65, 5.26, 2.95),
    tileTransforms,
    snowMeshes,
    roofDeckMat,
    roofRidgeMat,
    matteSnowMat,
    true,
    darkWoodMat,
    5.05
  );

  // --- Diaojiaolou 3rd Floor Crown Pavilion (y = 5.45..7.55) + Sweeping Double-Slope Roof ---
  const fl3Core = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.72, 2.9), plasterWallMat);
  fl3Core.position.set(-5.85, 6.26, 0.72);
  fl3Core.castShadow = true;
  diaoGroup.add(fl3Core);

  // Authentic Bayu 穿斗 exposed timber posts, tie-beams & diagonal braces across 3rd floor!
  for (const tx of [-8.42, -6.48, -5.22, -3.28]) {
    const p3 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.74, 0.11), darkWoodMat);
    p3.position.set(tx, 6.26, 2.18);
    diaoGroup.add(p3);
  }
  for (const ty of [5.52, 6.98]) {
    const beam3 = new THREE.Mesh(new THREE.BoxGeometry(5.32, 0.11, 0.13), darkWoodMat);
    beam3.position.set(-5.85, ty, 2.18);
    diaoGroup.add(beam3);
  }
  for (const [bx, dir] of [[-8.16, 1], [-3.54, -1]] as const) {
    const brace3 = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.44, 0.07), darkWoodMat);
    brace3.position.set(bx, 6.76, 2.2);
    brace3.rotation.z = dir * 0.7;
    diaoGroup.add(brace3);
  }

  for (const wx of [-7.1, -5.85, -4.6]) {
    const w3 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.05, 0.1), latticeGlowMat);
    w3.position.set(wx, 6.28, 2.16);
    diaoGroup.add(w3);
    for (const dx of [-0.44, 0, 0.44]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.08, 0.14), darkWoodMat);
      bar.position.set(wx + dx, 6.28, 2.18);
      diaoGroup.add(bar);
    }
    for (const dy of [-0.5, 0, 0.5]) {
      const hbar = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.05, 0.14), darkWoodMat);
      hbar.position.set(wx, 6.28 + dy, 2.18);
      diaoGroup.add(hbar);
    }
  }

  // Warm amber under-eave glow bar under crown pavilion roof
  const underEaveBar2 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.07, 0.12), eaveAmberMat);
  underEaveBar2.position.set(-5.85, 7.04, 2.38);
  diaoGroup.add(underEaveBar2);

  // Crown sweeping Bayu double-slope 小青瓦 roof with upturned 飞檐翘角, dougong & downspouts!
  addBayuTiledRoof(
    diaoGroup,
    5.8,
    3.55,
    1.28,
    new THREE.Vector3(-5.85, 7.12, 0.72),
    tileTransforms,
    snowMeshes,
    roofDeckMat,
    roofRidgeMat,
    matteSnowMat,
    false,
    darkWoodMat,
    1.8
  );

  // Left annex stilt wing (x = -11.3..-8.8, y = 2.8..5.9) with authentic overhanging wooden stilt columns!
  const leftAnnex = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.45, 2.55), greyBrickMat);
  leftAnnex.position.set(-10.05, 4.02, 0.22);
  leftAnnex.castShadow = true;
  diaoGroup.add(leftAnnex);
  // Exposed dark timber stilt legs (吊脚木柱) & X-braces anchoring left annex down to the mossy stone foundation!
  for (const sx of [-11.15, -9.05]) {
    const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.82, 7), darkWoodMat);
    stilt.position.set(sx, 1.48, 1.42);
    diaoGroup.add(stilt);
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.09), darkWoodMat);
    knee.position.set(sx, 2.46, 1.05);
    knee.rotation.x = -0.58;
    diaoGroup.add(knee);
  }
  const annexWin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 0.1), latticeGlowMat);
  annexWin.position.set(-10.05, 4.18, 1.48);
  diaoGroup.add(annexWin);
  for (const dx of [-0.52, 0, 0.52]) {
    const ab = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.18, 0.14), darkWoodMat);
    ab.position.set(-10.05 + dx, 4.18, 1.5);
    diaoGroup.add(ab);
  }
  for (const dy of [-0.55, 0, 0.55]) {
    const hb = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.05, 0.14), darkWoodMat);
    hb.position.set(-10.05, 4.18 + dy, 1.5);
    diaoGroup.add(hb);
  }
  addBayuTiledRoof(
    diaoGroup,
    2.85,
    2.85,
    0.85,
    new THREE.Vector3(-10.05, 5.26, 0.22),
    tileTransforms,
    snowMeshes,
    roofDeckMat,
    roofRidgeMat,
    matteSnowMat,
    false,
    darkWoodMat
  );

  // --- Crisp Glowing Chinese Signboards on Diaojiaolou ---
  // Hero Sign: 重庆老火锅
  const hotpotSignTex = createSignTexture({
    width: 512,
    height: 144,
    bg: '#3c0b0c',
    border: '#f4b844',
    title: '重庆老火锅',
    subtitle: '老灶九宫格 · 正宗牛油红锅',
    textColor: '#ffda78',
    serif: true,
    glowColor: '#ff4b22',
  });
  const hotpotSignMat = new THREE.MeshStandardMaterial({
    map: hotpotSignTex,
    emissiveMap: hotpotSignTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.18,
    roughness: 0.32,
  });
  emissiveMaterials.push({
    material: hotpotSignMat,
    nightIntensity: 1.18,
    dayIntensity: 0.42,
    snowIntensity: 1.22,
  });
  const hotpotSign = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.94, 0.14), hotpotSignMat);
  hotpotSign.position.set(-5.45, 3.12, 3.44);
  diaoGroup.add(hotpotSign);

  // Vertical Neon Sign: 毛肚鸭肠 projecting beside the staircase
  const verticalSignTex = createSignTexture({
    width: 128,
    height: 448,
    bg: '#1c0c14',
    border: '#ff5238',
    title: '毛肚鸭肠',
    textColor: '#ffca64',
    vertical: true,
    serif: true,
    glowColor: '#ff3d24',
  });
  const verticalSignMat = new THREE.MeshStandardMaterial({
    map: verticalSignTex,
    emissiveMap: verticalSignTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.24,
    roughness: 0.3,
  });
  emissiveMaterials.push({
    material: verticalSignMat,
    nightIntensity: 1.24,
    dayIntensity: 0.38,
    snowIntensity: 1.26,
  });
  const verticalSign = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.38, 0.68), verticalSignMat);
  verticalSign.position.set(-2.14, 4.42, 3.36);
  diaoGroup.add(verticalSign);
  // Steel mounting brackets for vertical sign
  for (const by of [3.7, 5.1]) {
    const brk = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.06), ironMat);
    brk.position.set(-2.34, by, 3.36);
    diaoGroup.add(brk);
  }

  // Hanging crimson silk lanterns along Diaojiaolou eaves (with 3D ribs + soft Fresnel atmospheric halos!)
  const diaoLanternCoords: Array<[number, number, number, number]> = [
    [-8.4, 2.86, 3.32, 0.92],
    [-7.1, 2.86, 3.32, 0.96],
    [-3.7, 2.86, 3.32, 0.96],
    [-2.45, 2.86, 3.32, 0.92],
    [-8.5, 5.24, 3.68, 0.88],
    [-6.9, 5.24, 3.68, 0.92],
    [-5.4, 5.24, 3.68, 0.92],
    [-3.8, 5.24, 3.68, 0.92],
    [-2.5, 5.24, 3.68, 0.88],
    [-7.9, 7.06, 2.48, 0.82],
    [-5.85, 7.06, 2.48, 0.86],
    [-3.8, 7.06, 2.48, 0.82],
  ];
  for (const [lx, ly, lz, sc] of diaoLanternCoords) {
    const l = createSilkLantern(lanternMat, goldTrimMat, sc, darkWoodMat);
    l.position.set(lx, ly, lz);
    l.userData.swayOffset = lx * 0.7 + lz * 0.4;
    swayingLanterns.push(l);
    diaoGroup.add(l);
  }
  // Soft Metal-safe Fresnel atmospheric halos around key hanging lantern clusters (auto-dimmed in day!)
  const lanternHaloGeo = new THREE.SphereGeometry(1.15, 14, 10);
  const lanternHaloMat = createLanternHaloMaterial(0xff5a26, 0.14);
  for (const [hx, hy, hz, sc] of [
    [-5.5, 4.78, 3.65, 1.15],
    [-0.1, 3.95, 2.25, 1.05],
    [-0.1, 4.95, -0.25, 0.95],
    [8.9, 4.88, 3.3, 0.88],
  ] as const) {
    const halo = new THREE.Mesh(lanternHaloGeo, lanternHaloMat);
    halo.position.set(hx, hy, hz);
    halo.scale.set(sc * 1.4, sc * 0.8, sc * 0.9);
    volumetricHalos.push(halo);
    group.add(halo);
  }

  // =========================================================================
  // 4. RIGHT-SIDE OLD-STREET SHOPS:「山城小面·冰粉」&「山城茶馆·十八梯」
  // =========================================================================
  // --- 4A.「山城小面 · 冰粉」(x = 2.05..6.45, z = 0.25..3.05, y = 0..3.6) ---
  const noodleGroup = new THREE.Group();
  group.add(noodleGroup);

  const noodleBack = new THREE.Mesh(new THREE.BoxGeometry(4.35, 2.8, 0.16), warmInteriorMat);
  noodleBack.position.set(4.25, 1.48, 0.35);
  noodleGroup.add(noodleBack);

  // Dark wooden wainscoting & shelf trim behind noodle counter for dollhouse depth
  const noodleWainscot = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.98, 0.12), darkWoodMat);
  noodleWainscot.position.set(4.25, 0.62, 0.45);
  noodleGroup.add(noodleWainscot);
  const noodleShelf = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.06, 0.28), timberMat);
  noodleShelf.position.set(4.25, 1.54, 0.56);
  noodleGroup.add(noodleShelf);
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd2, roughness: 0.36 });
  for (let bx = 2.65; bx <= 5.85; bx += 0.52) {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.12, 10), ceramicMat);
    bowl.position.set(bx, 1.63, 0.56);
    noodleGroup.add(bowl);
  }

  const noodleSideL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.82, 2.8), greyBrickMat);
  noodleSideL.position.set(2.12, 1.48, 1.66);
  noodleGroup.add(noodleSideL);

  const noodleSideR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.82, 2.8), greyBrickMat);
  noodleSideR.position.set(6.38, 1.48, 1.66);
  noodleGroup.add(noodleSideR);

  // Recessed 3D Noodle Shop Counter, Steaming Stockpot, 3-Tier Bamboo Steamers (蒸笼) & Condiment Jars!
  const counterMat = new THREE.MeshStandardMaterial({ color: 0xb8b2a6, roughness: 0.48, metalness: 0.25 });
  const noodleCounter = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.92, 0.76), counterMat);
  noodleCounter.position.set(4.25, 0.56, 1.65);
  noodleGroup.add(noodleCounter);

  const stockpot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.26, 0.42, 14),
    new THREE.MeshStandardMaterial({ color: 0xc8d0d8, roughness: 0.28, metalness: 0.85 })
  );
  stockpot.position.set(3.25, 1.22, 1.62);
  noodleGroup.add(stockpot);

  // 3-tier woven bamboo steamer baskets (竹蒸笼) venting rising steam right beside the stockpot!
  const bambooSteamers = buildBambooSteamers(steamTex, steamMeshes);
  bambooSteamers.position.set(4.02, 1.02, 1.64);
  noodleGroup.add(bambooSteamers);

  // Condiment chili-oil jars & chopstick cylinder on noodle counter
  const chiliJarMat = new THREE.MeshStandardMaterial({ color: 0xba2818, roughness: 0.26 });
  for (const jx of [4.62, 4.86, 5.12]) {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.14, 8), jx < 4.9 ? chiliJarMat : ceramicMat);
    jar.position.set(jx, 1.09, 1.72);
    noodleGroup.add(jar);
  }

  // Noodle stockpot soft feathered steam wisp
  const noodleSteam = new THREE.Mesh(
    new THREE.PlaneGeometry(0.65, 0.95),
    new THREE.MeshBasicMaterial({
      map: steamTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  noodleSteam.position.set(3.25, 1.76, 1.62);
  noodleSteam.userData.steamPhase = 2.1;
  noodleSteam.userData.baseY = 1.72;
  steamMeshes.push(noodleSteam);
  noodleGroup.add(noodleSteam);

  // Hanging Menu Plaque inside noodle shop:「豌杂面 · 抄手 · 冰粉」
  const menuTex = createSignTexture({
    width: 384,
    height: 112,
    bg: '#4b1712',
    border: '#eab44c',
    title: '豌杂面 · 抄手 · 冰粉',
    subtitle: '二两小面 ¥8  ·  红糖冰粉 ¥6',
    textColor: '#ffe29c',
    serif: true,
  });
  const menuMat = new THREE.MeshStandardMaterial({
    map: menuTex,
    emissiveMap: menuTex,
    emissive: 0xffd288,
    emissiveIntensity: 0.72,
    roughness: 0.45,
  });
  emissiveMaterials.push({ material: menuMat, nightIntensity: 0.72, dayIntensity: 0.28, snowIntensity: 0.76 });
  const menuBoard = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.76, 0.08), menuMat);
  menuBoard.position.set(4.25, 2.26, 0.52);
  noodleGroup.add(menuBoard);

  // Authentic molded red plastic Chongqing stools (红塑料凳) around a folding sidewalk table with steaming bowls!
  for (const [sx, sz] of [[2.88, 2.58], [3.55, 2.58], [4.46, 2.68], [5.48, 2.68], [4.98, 3.16]] as const) {
    const stool = buildRedPlasticStool(hpStoolMat);
    stool.position.set(sx, 0.14, sz);
    noodleGroup.add(stool);
  }
  // Folding wooden sidewalk noodle table with slim folded legs, bowls, chili oil jar & chopsticks
  const sidewalkTblTop = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.64), timberMat);
  sidewalkTblTop.position.set(4.98, 0.74, 2.64);
  noodleGroup.add(sidewalkTblTop);
  for (const [lx, lz] of [[-0.36, -0.25], [0.36, -0.25], [-0.36, 0.25], [0.36, 0.25]] as const) {
    const tLeg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.6, 0.045), darkWoodMat);
    tLeg.position.set(4.98 + lx, 0.44, 2.64 + lz);
    noodleGroup.add(tLeg);
  }
  for (const [bx, bz] of [[4.76, 2.58], [5.18, 2.7]] as const) {
    const nBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.065, 0.09, 10), ceramicMat);
    nBowl.position.set(bx, 0.815, bz);
    noodleGroup.add(nBowl);
    const nSoup = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.02, 10), chiliJarMat);
    nSoup.position.set(bx, 0.85, bz);
    noodleGroup.add(nSoup);
  }
  const chopPot = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.14, 7), timberMat);
  chopPot.position.set(5.02, 0.84, 2.48);
  noodleGroup.add(chopPot);

  // Stacked beer crates tucked neatly beside the noodle shop corner
  const noodleCrates = buildBeerCrateStack([0xd8a822, 0x246b38]);
  noodleCrates.position.set(6.14, 0.14, 3.16);
  noodleCrates.rotation.y = -0.15;
  noodleGroup.add(noodleCrates);

  // Swaying multi-flap doorway curtain (门帘) tucked beneath the noodle shop awning
  const noodleNoren = buildDoorwayNoren(['山', '城', '小', '面'], '#22384e', '#f4e6c8', '#d4a652', 2.45, 0.48, swayingFlaps);
  noodleNoren.position.set(4.25, 2.38, 2.98);
  noodleGroup.add(noodleNoren);

  // Warm interior hanging bulb
  const noodleBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), pendantGlowMat);
  noodleBulb.position.set(4.25, 2.52, 1.85);
  noodleGroup.add(noodleBulb);

  // Striped red-and-cream canvas rain awning with front scalloped valance & steel arms
  const awningMat = new THREE.MeshStandardMaterial({
    map: awningTex,
    roughness: 0.78,
  });
  const awning = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.08, 1.15), awningMat);
  awning.position.set(4.25, 2.52, 3.25);
  awning.rotation.x = 0.32;
  awning.castShadow = true;
  noodleGroup.add(awning);

  // Ribbed 小青瓦 pitched roof crowning「山城小面」with rafter tails & dougong
  addBayuTiledRoof(
    noodleGroup,
    4.6,
    3.1,
    0.96,
    new THREE.Vector3(4.25, 2.95, 1.62),
    tileTransforms,
    snowMeshes,
    roofDeckMat,
    roofRidgeMat,
    matteSnowMat,
    true,
    darkWoodMat
  );

  // Signboard:「山城小面 · 冰粉」
  const noodleSignTex = createSignTexture({
    width: 448,
    height: 128,
    bg: '#781d16',
    border: '#f2c15a',
    title: '山城小面 · 冰粉',
    subtitle: 'CHONGQING NOODLES & BINGFEN',
    textColor: '#fff0c4',
    serif: true,
    glowColor: '#ff7030',
  });
  const noodleSignMat = new THREE.MeshStandardMaterial({
    map: noodleSignTex,
    emissiveMap: noodleSignTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.1,
    roughness: 0.34,
  });
  emissiveMaterials.push({
    material: noodleSignMat,
    nightIntensity: 1.1,
    dayIntensity: 0.38,
    snowIntensity: 1.14,
  });
  const noodleSign = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.78, 0.14), noodleSignMat);
  noodleSign.position.set(4.25, 3.44, 3.38);
  noodleGroup.add(noodleSign);

  // Hanging lantern beside noodle shop
  const noodleLantern = createSilkLantern(lanternMat, goldTrimMat, 0.88, darkWoodMat);
  noodleLantern.position.set(2.35, 2.66, 3.35);
  noodleLantern.userData.swayOffset = 1.6;
  swayingLanterns.push(noodleLantern);
  noodleGroup.add(noodleLantern);

  // --- 4B.「山城茶馆 · 烟火杂货铺」+ Retro Blue Enamel Street Plate「十八梯 · 8D山城」 ---
  const teaGroup = new THREE.Group();
  group.add(teaGroup);

  // Ground floor recessed warm grocery/tea shelves (x = 6.75..11.2, z = 0.0..3.05)
  const teaBackWall = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.75, 0.16), warmInteriorMat);
  teaBackWall.position.set(8.95, 1.48, 0.42);
  teaGroup.add(teaBackWall);

  const teaSideL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 5.45, 3.1), greyBrickMat);
  teaSideL.position.set(6.75, 2.82, 1.56);
  teaSideL.castShadow = true;
  teaGroup.add(teaSideL);

  const teaSideR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 5.45, 3.1), greyBrickMat);
  teaSideR.position.set(11.15, 2.82, 1.56);
  teaSideR.castShadow = true;
  teaGroup.add(teaSideR);

  // Illuminated wooden shop shelves stocked with tea canisters & jars inside ground floor!
  for (let sy = 0.85; sy <= 2.15; sy += 0.42) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.06, 0.36), timberMat);
    shelf.position.set(8.95, sy, 0.72);
    teaGroup.add(shelf);
    for (let jx = 7.35; jx <= 10.55; jx += 0.46) {
      const jarCol = ((Math.round(jx * 10) + Math.round(sy * 10)) % 3 === 0)
        ? 0xc44830
        : ((Math.round(jx * 10) % 2 === 0) ? 0x2e7a5a : 0xd6a648);
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.24, 8),
        new THREE.MeshStandardMaterial({ color: jarCol, roughness: 0.35 })
      );
      jar.position.set(jx, sy + 0.15, 0.72);
      teaGroup.add(jar);
    }
  }

  const teaCounter = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.88, 0.62), timberMat);
  teaCounter.position.set(8.95, 0.54, 2.02);
  teaGroup.add(teaCounter);

  // Brass tea kettle & miniature ceramic gaiwan cups (盖碗茶) on tea-house counter!
  const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), hpCopper);
  kettle.scale.set(1.0, 0.82, 1.0);
  kettle.position.set(8.35, 1.08, 2.04);
  teaGroup.add(kettle);
  for (const gx of [8.85, 9.25, 9.65]) {
    const gaiwan = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.08, 8), ceramicMat);
    gaiwan.position.set(gx, 1.02, 2.06);
    teaGroup.add(gaiwan);
  }

  // Swaying multi-flap fabric doorway curtain (门帘) across Tea House entrance
  const teaNoren = buildDoorwayNoren(['老', '茶', '馆'], '#1c3a32', '#f4dc96', '#cca24a', 1.82, 0.5, swayingFlaps);
  teaNoren.position.set(9.95, 2.72, 3.04);
  teaGroup.add(teaNoren);

  // Front wooden columns + diagonal knee-braces framing grocery/tea storefront
  for (const px of [6.88, 8.95, 11.02]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.75, 0.16), timberMat);
    p.position.set(px, 1.48, 3.04);
    teaGroup.add(p);
    const tBrace = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.56, 0.085), darkWoodMat);
    tBrace.position.set(px, 2.66, 3.22);
    tBrace.rotation.x = 0.58;
    teaGroup.add(tBrace);
  }

  // 2nd Floor Tea House Pavilion (y = 2.85..5.45) with genuine weathered plaster & Bayu 穿斗 timber framing!
  const teaFl2 = new THREE.Mesh(new THREE.BoxGeometry(4.36, 2.55, 2.85), plasterWallMat);
  teaFl2.position.set(8.95, 4.18, 1.42);
  teaFl2.castShadow = true;
  teaGroup.add(teaFl2);

  // Exposed dark-lacquered Bayu 穿斗 posts, tie-beams & diagonal braces across Tea House 2nd floor!
  for (const tx of [6.82, 8.95, 11.08]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, 2.58, 0.12), darkWoodMat);
    post.position.set(tx, 4.18, 2.86);
    teaGroup.add(post);
  }
  for (const ty of [3.02, 5.34]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.44, 0.12, 0.13), darkWoodMat);
    beam.position.set(8.95, ty, 2.86);
    teaGroup.add(beam);
  }
  for (const [bx, dir] of [[7.1, 1], [10.8, -1]] as const) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.08), darkWoodMat);
    brace.position.set(bx, 5.12, 2.88);
    brace.rotation.z = dir * 0.72;
    teaGroup.add(brace);
  }

  for (const wx of [7.88, 10.02]) {
    const tWin = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.42, 0.1), latticeGlowMat);
    tWin.position.set(wx, 4.24, 2.86);
    teaGroup.add(tWin);
    for (const dy of [-0.68, -0.22, 0.22, 0.68]) {
      const tBarH = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.055, 0.14), darkWoodMat);
      tBarH.position.set(wx, 4.24 + dy, 2.88);
      teaGroup.add(tBarH);
    }
    for (const dx of [-0.68, -0.22, 0.22, 0.68]) {
      const tBarV = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.46, 0.14), darkWoodMat);
      tBarV.position.set(wx + dx, 4.24, 2.88);
      teaGroup.add(tBarV);
    }
  }

  // 2nd floor tea balcony, carved 美人靠 railing & amber under-eave lighting
  const teaBalcony = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.14, 0.72), timberMat);
  teaBalcony.position.set(8.95, 2.92, 3.12);
  teaGroup.add(teaBalcony);
  const teaRailTop = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.07, 0.09), timberMat);
  teaRailTop.position.set(8.95, 3.52, 3.44);
  teaGroup.add(teaRailTop);
  for (let rx = 6.82; rx <= 11.08; rx += 0.35) {
    const tBal = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.56, 0.04), darkWoodMat);
    tBal.position.set(rx, 3.24, 3.4);
    tBal.rotation.x = 0.18;
    teaGroup.add(tBal);
  }
  const teaUnderGlow = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.07, 0.1), eaveAmberMat);
  teaUnderGlow.position.set(8.95, 2.82, 3.42);
  teaGroup.add(teaUnderGlow);

  // Sweeping Bayu double-slope 小青瓦 roof over「山城茶馆」with dougong, rafter tails & downspouts!
  addBayuTiledRoof(
    teaGroup,
    4.9,
    3.5,
    1.15,
    new THREE.Vector3(8.95, 5.48, 1.5),
    tileTransforms,
    snowMeshes,
    roofDeckMat,
    roofRidgeMat,
    matteSnowMat,
    false,
    darkWoodMat,
    5.25
  );

  // Signboard:「山城茶馆」
  const teaSignTex = createSignTexture({
    width: 384,
    height: 112,
    bg: '#1c2824',
    border: '#deb45e',
    title: '山城茶馆',
    subtitle: '老荫茶 · 盖碗茶 · 烟火杂货',
    textColor: '#f6d88c',
    serif: true,
    glowColor: '#ffaa40',
  });
  const teaSignMat = new THREE.MeshStandardMaterial({
    map: teaSignTex,
    emissiveMap: teaSignTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.98,
    roughness: 0.38,
  });
  emissiveMaterials.push({ material: teaSignMat, nightIntensity: 0.98, dayIntensity: 0.35, snowIntensity: 1.02 });
  const teaSign = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.72, 0.14), teaSignMat);
  teaSign.position.set(8.95, 3.24, 3.48);
  teaGroup.add(teaSign);

  // Iconic Retro Blue Enamel Chongqing Street Nameplate:「十八梯 · 8D山城」
  const plateSignTex = createSignTexture({
    width: 320,
    height: 128,
    bg: '#14448e',
    border: '#eef4ff',
    title: '十八梯 · 8D山城',
    subtitle: 'SHIBATI OLD STREET · YUZHONG',
    textColor: '#ffffff',
  });
  const streetPlateMat = new THREE.MeshStandardMaterial({
    map: plateSignTex,
    emissiveMap: plateSignTex,
    emissive: 0x8cb8ff,
    emissiveIntensity: 0.42,
    roughness: 0.28,
  });
  emissiveMaterials.push({
    material: streetPlateMat,
    nightIntensity: 0.42,
    dayIntensity: 0.15,
    snowIntensity: 0.44,
  });
  const streetPlate = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.56, 0.06), streetPlateMat);
  streetPlate.position.set(6.88, 2.28, 3.2);
  teaGroup.add(streetPlate);

  // Lanterns along Tea House eaves
  for (const lx of [7.15, 10.75]) {
    const l = createSilkLantern(lanternMat, goldTrimMat, 0.85, darkWoodMat);
    l.position.set(lx, 5.42, 3.28);
    l.userData.swayOffset = lx;
    swayingLanterns.push(l);
    teaGroup.add(l);
  }

  // =========================================================================
  // 5. GPU-INSTANCED 3D RIBBED DARK-GREY CHINESE ROOF TILES (小青瓦)
  // =========================================================================
  const tileGeo = new THREE.CylinderGeometry(1.0, 1.0, 1.0, 6, 1, false, 0, Math.PI);
  tileGeo.rotateX(Math.PI / 2);
  const tileMat = new THREE.MeshStandardMaterial({
    color: 0x3b414c,
    roughness: 0.54,
    metalness: 0.22,
  });
  const tileInst = new THREE.InstancedMesh(tileGeo, tileMat, tileTransforms.length);
  const dummy = new THREE.Object3D();
  const tileColor = new THREE.Color();
  const randTile = mulberry32(4141);
  for (let i = 0; i < tileTransforms.length; i++) {
    const tf = tileTransforms[i];
    dummy.position.copy(tf.pos);
    dummy.rotation.copy(tf.rot);
    dummy.scale.copy(tf.scale);
    dummy.updateMatrix();
    tileInst.setMatrixAt(i, dummy.matrix);
    const v = 0.82 + randTile() * 0.3;
    tileColor.setRGB(0.24 * v, 0.27 * v, 0.31 * v);
    tileInst.setColorAt(i, tileColor);
  }
  tileInst.instanceMatrix.needsUpdate = true;
  if (tileInst.instanceColor) tileInst.instanceColor.needsUpdate = true;
  tileInst.castShadow = true;
  tileInst.receiveShadow = true;
  group.add(tileInst);

  // =========================================================================
  // 6. CROSS-ALLEY DRAPED RED LANTERN GARLANDS OVER BLUESTONE STAIRCASE
  // =========================================================================
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.8 });
  const garlandSpecs: Array<{ z: number; y: number; count: number }> = [
    { z: 2.35, y: 4.55, count: 5 },
    { z: -0.25, y: 5.55, count: 5 },
  ];
  for (const gs of garlandSpecs) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const x = -2.35 + t * 4.55;
      const sag = Math.sin(t * Math.PI) * 0.42;
      pts.push(new THREE.Vector3(x, gs.y - sag, gs.z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.018, 5, false), wireMat);
    group.add(cable);

    for (let i = 1; i <= gs.count; i++) {
      const t = i / (gs.count + 1);
      const p = curve.getPoint(t);
      const lan = createSilkLantern(lanternMat, goldTrimMat, 0.82, darkWoodMat);
      lan.position.copy(p);
      lan.userData.swayOffset = i * 1.1 + gs.z;
      swayingLanterns.push(lan);
      group.add(lan);
    }
  }

  // =========================================================================
  // 7. LUSH WEEPING CHONGQING BANYAN TREES (山城黄桷树)
  //    Sculpted trunks + cliff aerial roots + 2,400+ GPU-Instanced Alpha-Cutout Foliage Clusters
  //    + 550+ Fallen Wet Leaves on steps & gutters (ZERO chunky icosahedrons!)
  // =========================================================================
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x3b2e24,
    roughness: 0.92,
    metalness: 0.02,
  });
  const rootMat = new THREE.MeshStandardMaterial({
    color: 0x4b3b2d,
    roughness: 0.9,
  });

  const leafTimeUniform = { value: 0 };
  const foliageMat = new THREE.MeshStandardMaterial({
    map: leafClusterTex,
    alphaTest: 0.44,
    side: THREE.DoubleSide,
    roughness: 0.62,
    metalness: 0.04,
  });
  applyLeafSwayShader(foliageMat, leafTimeUniform);

  // Crossed curved double-card botanical bouquet geometry for full 3D volumetric lushness!
  function createLeafBouquetGeometry(): THREE.BufferGeometry {
    const p1 = new THREE.PlaneGeometry(0.76, 0.76, 2, 2);
    const pos1 = p1.attributes.position;
    for (let i = 0; i < pos1.count; i++) {
      const x = pos1.getX(i);
      const y = pos1.getY(i);
      pos1.setZ(i, -0.09 * (x * x + y * y)); // organic droop cup
    }
    p1.computeVertexNormals();

    const p2 = p1.clone();
    p2.rotateY(Math.PI * 0.48);
    p2.rotateX(0.18);

    // Merge p1 & p2 manually
    const merged = new THREE.BufferGeometry();
    const count1 = p1.attributes.position.count;
    const count2 = p2.attributes.position.count;
    const positions = new Float32Array((count1 + count2) * 3);
    const normals = new Float32Array((count1 + count2) * 3);
    const uvs = new Float32Array((count1 + count2) * 2);

    positions.set(p1.attributes.position.array as Float32Array, 0);
    positions.set(p2.attributes.position.array as Float32Array, count1 * 3);
    normals.set(p1.attributes.normal.array as Float32Array, 0);
    normals.set(p2.attributes.normal.array as Float32Array, count1 * 3);
    uvs.set(p1.attributes.uv.array as Float32Array, 0);
    uvs.set(p2.attributes.uv.array as Float32Array, count1 * 2);

    const idx1 = Array.from(p1.index!.array);
    const idx2 = Array.from(p2.index!.array).map((v) => v + count1);
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    merged.setIndex([...idx1, ...idx2]);
    return merged;
  }

  const leafRand = mulberry32(7788);
  const leafInstances: Array<{
    pos: THREE.Vector3;
    rot: THREE.Euler;
    scale: number;
    color: THREE.Color;
  }> = [];

  function buildWeepingBanyan(
    basePos: THREE.Vector3,
    trunkLean: THREE.Vector3,
    scale: number,
    canopyCount: number,
    aerialRootCount: number
  ) {
    // Gnarled twisted main trunk
    const mid = basePos.clone().add(new THREE.Vector3(trunkLean.x * 0.45, 1.55 * scale, trunkLean.z * 0.45));
    const top = basePos.clone().add(new THREE.Vector3(trunkLean.x, 3.1 * scale, trunkLean.z));
    const trunkCurve = new THREE.CatmullRomCurve3([basePos, mid, top]);
    const trunkGeo = new THREE.TubeGeometry(trunkCurve, 12, 0.34 * scale, 8, false);
    const trunk = new THREE.Mesh(trunkGeo, barkMat);
    trunk.castShadow = true;
    group.add(trunk);

    // Flared surface buttress roots gripping cliff masonry
    for (let r = 0; r < 5; r++) {
      const ang = (r / 5) * Math.PI * 2 + 0.3;
      const rootCurve = new THREE.CatmullRomCurve3([
        basePos.clone().add(new THREE.Vector3(0, 0.72 * scale, 0)),
        basePos.clone().add(new THREE.Vector3(Math.cos(ang) * 0.55 * scale, 0.2 * scale, Math.sin(ang) * 0.55 * scale)),
        basePos.clone().add(new THREE.Vector3(Math.cos(ang) * 1.15 * scale, -0.85 * scale, Math.sin(ang) * 0.95 * scale)),
      ]);
      const rMesh = new THREE.Mesh(new THREE.TubeGeometry(rootCurve, 8, 0.08 * scale, 5, false), rootMat);
      group.add(rMesh);
    }

    // 7 spreading weeping boughs radiating from crown + hanging aerial roots (气生根)
    const branchTips: THREE.Vector3[] = [];
    const numBranches = 7;
    for (let b = 0; b < numBranches; b++) {
      const ang = (b / numBranches) * Math.PI * 2 + (leafRand() - 0.5) * 0.4;
      const reach = (1.85 + leafRand() * 1.35) * scale;
      const rise = (0.85 + leafRand() * 1.05) * scale;
      const p1 = top.clone().add(new THREE.Vector3(Math.cos(ang) * reach * 0.48, rise * 0.85, Math.sin(ang) * reach * 0.48));
      const p2 = top.clone().add(new THREE.Vector3(Math.cos(ang) * reach, rise * 0.52, Math.sin(ang) * reach));
      const bCurve = new THREE.CatmullRomCurve3([top, p1, p2]);
      const branch = new THREE.Mesh(new THREE.TubeGeometry(bCurve, 9, 0.11 * scale, 6, false), barkMat);
      branch.castShadow = true;
      group.add(branch);

      branchTips.push(p1, p2);
      // Secondary fork twig
      const ang2 = ang + (leafRand() > 0.5 ? 0.55 : -0.55);
      const p3 = p1.clone().add(new THREE.Vector3(Math.cos(ang2) * reach * 0.52, 0.45 * scale, Math.sin(ang2) * reach * 0.52));
      const subCurve = new THREE.CatmullRomCurve3([p1, p3]);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(subCurve, 6, 0.065 * scale, 5, false), barkMat));
      branchTips.push(p3);
    }

    // Draped vertical aerial roots hanging down from lower boughs!
    for (let ar = 0; ar < aerialRootCount; ar++) {
      const anchor = branchTips[ar % branchTips.length].clone();
      anchor.y -= 0.15;
      const dropLen = (1.4 + leafRand() * 1.4) * scale;
      const arCurve = new THREE.CatmullRomCurve3([
        anchor,
        anchor.clone().add(new THREE.Vector3((leafRand() - 0.5) * 0.25, -dropLen * 0.5, (leafRand() - 0.5) * 0.25)),
        anchor.clone().add(new THREE.Vector3((leafRand() - 0.5) * 0.3, -dropLen, (leafRand() - 0.5) * 0.3)),
      ]);
      const rootStrand = new THREE.Mesh(new THREE.TubeGeometry(arCurve, 7, 0.024 * scale, 4, false), rootMat);
      group.add(rootStrand);
    }

    // Distribute hundreds of lush overlapping botanical leaf-spray clusters around branch tips
    const perTip = Math.ceil(canopyCount / branchTips.length);
    for (const tip of branchTips) {
      for (let i = 0; i < perTip; i++) {
        const theta = leafRand() * Math.PI * 2;
        const r = Math.pow(leafRand(), 0.55) * 1.38 * scale;
        const dy = (leafRand() - 0.42) * 1.05 * scale;
        const pos = new THREE.Vector3(
          tip.x + Math.cos(theta) * r,
          tip.y + dy,
          tip.z + Math.sin(theta) * r
        );
        const rot = new THREE.Euler(
          (leafRand() - 0.5) * 0.9,
          leafRand() * Math.PI * 2,
          (leafRand() - 0.5) * 0.9
        );
        const sc = (0.72 + leafRand() * 0.68) * scale;
        // Rich Chongqing deep jade / olive-emerald / rain-kissed sage palette
        const shade = 0.62 + leafRand() * 0.46;
        const col = new THREE.Color().setRGB(
          0.34 * shade + leafRand() * 0.08,
          0.56 * shade + leafRand() * 0.1,
          0.30 * shade
        );
        leafInstances.push({ pos, rot, scale: sc, color: col });
      }
    }

    // Soft matte snow cushion tufts nestled on upper canopy for 山城初雪
    for (let s = 0; s < 5; s++) {
      const tip = branchTips[(s * 3) % branchTips.length];
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.55 * scale, 10, 6), matteSnowMat);
      tuft.scale.set(1.35, 0.26, 1.2);
      tuft.position.set(tip.x, tip.y + 0.58 * scale, tip.z);
      tuft.visible = false;
      snowMeshes.push(tuft);
      group.add(tuft);
    }
  }

  // 3 Iconic Cliffside Chongqing Banyan Trees (Total ~2,450 leaf cluster instances!)
  buildWeepingBanyan(new THREE.Vector3(2.35, 2.55, -0.95), new THREE.Vector3(-0.6, 0, 0.65), 1.08, 980, 14);
  buildWeepingBanyan(new THREE.Vector3(-10.75, 2.65, 1.55), new THREE.Vector3(0.55, 0, 0.55), 0.96, 820, 10);
  buildWeepingBanyan(new THREE.Vector3(10.15, 3.65, -2.05), new THREE.Vector3(-0.4, 0, 0.35), 0.88, 680, 8);

  const bouquetGeo = createLeafBouquetGeometry();
  const foliageInst = new THREE.InstancedMesh(bouquetGeo, foliageMat, leafInstances.length);
  for (let i = 0; i < leafInstances.length; i++) {
    const li = leafInstances[i];
    dummy.position.copy(li.pos);
    dummy.rotation.copy(li.rot);
    dummy.scale.setScalar(li.scale);
    dummy.updateMatrix();
    foliageInst.setMatrixAt(i, dummy.matrix);
    foliageInst.setColorAt(i, li.color);
  }
  foliageInst.instanceMatrix.needsUpdate = true;
  if (foliageInst.instanceColor) foliageInst.instanceColor.needsUpdate = true;
  foliageInst.castShadow = true;
  foliageInst.receiveShadow = true;
  group.add(foliageInst);

  // 560+ Fallen Wet Banyan Leaves scattered on bluestone steps & road gutters (auto-hidden in snow!)
  const fallenLeafCount = 560;
  const fallenGeo = new THREE.CircleGeometry(0.085, 6);
  fallenGeo.scale(1.45, 0.72, 1.0);
  fallenGeo.rotateX(-Math.PI / 2);
  const fallenMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.08,
  });
  const fallenInst = new THREE.InstancedMesh(fallenGeo, fallenMat, fallenLeafCount);
  const fallenRand = mulberry32(9911);
  const fCol = new THREE.Color();
  for (let i = 0; i < fallenLeafCount; i++) {
    let lx = 0;
    let ly = 0.04;
    let lz = 0;
    const zone = fallenRand();
    if (zone < 0.45) {
      // Scattered along the wet bluestone steps
      const stepIdx = Math.floor(fallenRand() * stairSteps);
      lx = -1.9 + fallenRand() * 3.6;
      ly = (stepIdx + 1) * stepRise + 0.015;
      lz = stairStartZ - (stepIdx + 0.5) * stepDepth + (fallenRand() - 0.5) * 0.22;
    } else if (zone < 0.8) {
      // Road gutters & shop sidewalk edges
      lx = -11.4 + fallenRand() * 22.8;
      lz = fallenRand() > 0.35 ? 3.55 + fallenRand() * 1.1 : 9.1 + fallenRand() * 0.55;
      ly = lz < 4.25 || lz > 9.45 ? 0.155 : 0.032;
    } else {
      // Sandstone retaining wall coping ledges
      lx = fallenRand() > 0.5 ? 2.4 + fallenRand() * 8.8 : -11.4 + fallenRand() * 8.8;
      ly = lx > 0 ? 2.8 : 2.96;
      lz = 0.1 + fallenRand() * 0.25;
    }
    dummy.position.set(lx, ly, lz);
    dummy.rotation.set(0, fallenRand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.65 + fallenRand() * 0.9);
    dummy.updateMatrix();
    fallenInst.setMatrixAt(i, dummy.matrix);

    // Wet olive-green / warm fallen ochre leaf variation
    if (fallenRand() > 0.38) {
      fCol.setRGB(0.24 + fallenRand() * 0.12, 0.38 + fallenRand() * 0.14, 0.18);
    } else {
      fCol.setRGB(0.46 + fallenRand() * 0.14, 0.36 + fallenRand() * 0.12, 0.14);
    }
    fallenInst.setColorAt(i, fCol);
  }
  fallenInst.instanceMatrix.needsUpdate = true;
  if (fallenInst.instanceColor) fallenInst.instanceColor.needsUpdate = true;
  group.add(fallenInst);

  // =========================================================================
  // 8. SCULPTED YELLOW CHONGQING TAXIS, FOREGROUND ROAD & CURB CRAFT,
  //    UTILITY POLES + TANGLED OVERHEAD WIRES, DELIVERY E-SCOOTERS & PEDESTRIANS
  // =========================================================================
  // Parked taxi uses gentler headlights so front grille & license plate stay crisp up close
  const taxiParked = buildChongqingTaxi('渝A·8D023', clipPlanes, emissiveMaterials, volumetricHalos, 0.075);
  taxiParked.position.set(-6.85, 0.02, 4.92);
  taxiParked.rotation.y = 0.06;
  group.add(taxiParked);

  const taxiEastbound = buildChongqingTaxi('渝A·6T918', clipPlanes, emissiveMaterials, volumetricHalos, 0.11);
  taxiEastbound.position.set(1.2, 0.02, 8.15);
  group.add(taxiEastbound);

  const taxiWestbound = buildChongqingTaxi('渝A·3F520', clipPlanes, emissiveMaterials, volumetricHalos, 0.11);
  taxiWestbound.position.set(5.8, 0.02, 5.72);
  taxiWestbound.rotation.y = Math.PI;
  group.add(taxiWestbound);

  // Flush Dark-Iron Storm-Drain Grates (雨水篦子) along BOTH curbs!
  for (const gx of [-8.8, -2.6, 1.4, 7.6]) {
    const grateN = buildStormDrainGrate(ironMat);
    grateN.position.set(gx, 0.014, 4.44);
    group.add(grateN);

    const grateS = buildStormDrainGrate(ironMat);
    grateS.position.set(gx + 1.2, 0.014, 9.28);
    group.add(grateS);
  }

  // Round Cast-Iron Municipal Manhole Covers (重庆市政) embedded in the wet asphalt!
  const manholeMat = new THREE.MeshStandardMaterial({
    map: manholeTex.map,
    bumpMap: manholeTex.bumpMap,
    bumpScale: 0.05,
    roughness: 0.44,
    metalness: 0.68,
  });
  const manholeGeo = new THREE.CylinderGeometry(0.46, 0.48, 0.024, 20);
  for (const [mx, mz] of [[-2.15, 6.88], [1.45, 8.35], [7.85, 6.65]] as const) {
    const cover = new THREE.Mesh(manholeGeo, manholeMat);
    cover.position.set(mx, 0.022, mz);
    cover.receiveShadow = true;
    group.add(cover);
  }

  // Black-and-Yellow Roadside Bollards & Sleek Municipal Curb Guardrail Segments!
  const bollardCoords: Array<[number, number]> = [
    [1.82, 4.14],
    [2.32, 4.14],
    [5.22, 4.14],
    [5.72, 4.14],
    [1.85, 9.54],
    [5.45, 9.54],
    [8.45, 9.54],
  ];
  for (const [bx, bz] of bollardCoords) {
    const bol = buildRoadsideBollard(ironMat);
    bol.position.set(bx, 0.14, bz);
    group.add(bol);
  }

  // Low dark-iron municipal pedestrian guardrail segments along outer curb edges
  const guardrailSegments: Array<[number, number, number]> = [
    [-10.2, -7.8, 4.14],
    [6.6, 8.9, 4.14],
    [-9.2, -4.4, 9.54],
    [-2.4, 1.2, 9.54],
    [6.2, 9.8, 9.54],
  ];
  for (const [x0, x1, gz] of guardrailSegments) {
    const span = x1 - x0;
    const cx = (x0 + x1) * 0.5;
    const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, span, 6), ironMat);
    topRail.rotation.z = Math.PI / 2;
    topRail.position.set(cx, 0.72, gz);
    group.add(topRail);
    const midRail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, span, 6), ironMat);
    midRail.rotation.z = Math.PI / 2;
    midRail.position.set(cx, 0.42, gz);
    group.add(midRail);
    const posts = Math.max(2, Math.round(span / 1.15));
    for (let i = 0; i <= posts; i++) {
      const px = x0 + (i / posts) * span;
      const gPost = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.62, 6), ironMat);
      gPost.position.set(px, 0.44, gz);
      group.add(gPost);
    }
  }

  // Red Municipal Fire Hydrant (消防栓) & Dual-Bin Street Trash Bin (分类垃圾桶)
  const hydrant = buildFireHydrant();
  hydrant.position.set(-9.18, 0.14, 3.92);
  group.add(hydrant);

  const trashBin = buildStreetTrashBin(ironMat);
  trashBin.position.set(2.04, 0.14, 3.88);
  trashBin.rotation.y = 0.08;
  group.add(trashBin);

  // Wrought-iron Chongqing streetlamps with soft Fresnel volumetric light halos
  // Carefully placed to keep Key 2 street tracking sightline 100% unobstructed!
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe8b8,
    emissive: 0xffb44c,
    emissiveIntensity: 1.32,
    roughness: 0.2,
  });
  emissiveMaterials.push({
    material: lampBulbMat,
    nightIntensity: 1.32,
    dayIntensity: 0.2,
    snowIntensity: 1.36,
  });

  const lampPositions: Array<[number, number, number, number]> = [
    [-9.85, 0.14, 3.82, 0.0],
    [6.18, 0.14, 3.82, 0.0],
    [10.85, 0.14, 9.65, Math.PI],
  ];
  for (const [lx, ly, lz, rotY] of lampPositions) {
    const lGroup = new THREE.Group();
    lGroup.position.set(lx, ly, lz);
    lGroup.rotation.y = rotY;

    const poleBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.32, 8), ironMat);
    poleBase.position.y = 0.16;
    lGroup.add(poleBase);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 3.8, 8), ironMat);
    pole.position.y = 1.9;
    pole.castShadow = true;
    lGroup.add(pole);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.85, 6), ironMat);
    arm.rotation.x = Math.PI / 2 - 0.25;
    arm.position.set(0, 3.68, 0.36);
    lGroup.add(arm);

    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 10), ironMat);
    shade.position.set(0, 3.74, 0.72);
    lGroup.add(shade);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), lampBulbMat);
    bulb.position.set(0, 3.64, 0.72);
    lGroup.add(bulb);

    // Soft Fresnel volumetric downward cone halo
    const haloMat = createVolumetricHaloMaterial(0xffb852, 0.18);
    const halo = new THREE.Mesh(new THREE.ConeGeometry(1.18, 3.45, 16, 1, true), haloMat);
    halo.position.set(0, 1.9, 0.72);
    volumetricHalos.push(halo);
    lGroup.add(halo);

    group.add(lGroup);
  }

  // Detailed Concrete Utility Poles with Climbing Pegs, Dual Crossarms, Ceramic Insulators,
  // Grey Finned Transformer & Realistic Tangled Overhead Black Utility Wires!
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x62666c, roughness: 0.9 });
  const xfmrMat = new THREE.MeshStandardMaterial({ color: 0x565c64, roughness: 0.62, metalness: 0.38 });
  const insulatorMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.24 });
  const poleCoords: Array<[number, number]> = [
    [-11.35, 3.55],
    [11.35, 3.55],
  ];
  for (const [px, pz] of poleCoords) {
    const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.135, 6.4, 8), poleMat);
    uPole.position.set(px, 3.2, pz);
    uPole.castShadow = true;
    group.add(uPole);

    // Steel climbing pegs alternating up the concrete pole
    for (let py = 1.6; py <= 5.2; py += 0.45) {
      const side = Math.round(py * 10) % 2 === 0 ? 1 : -1;
      const peg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.024, 0.024), ironMat);
      peg.position.set(px + side * 0.11, py, pz);
      group.add(peg);
    }

    // Dual crossarms (upper HV + lower telecom) with ceramic pin insulators & diagonal iron braces
    for (const cy of [5.92, 5.28]) {
      const crossarm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.44), ironMat);
      crossarm.position.set(px, cy, pz);
      group.add(crossarm);
      for (const dz of [-0.45, 0.45]) {
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.44, 0.04), ironMat);
        brace.position.set(px, cy - 0.18, pz + dz * 0.55);
        brace.rotation.x = dz > 0 ? 0.85 : -0.85;
        group.add(brace);
      }
      for (const iz of [-0.56, -0.18, 0.18, 0.56]) {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.052, 0.14, 8), insulatorMat);
        ins.position.set(px, cy + 0.11, pz + iz);
        group.add(ins);
      }
    }

    // Pole-mounted grey finned transformer + HV ceramic bushings + telecom junction box on right pole
    if (px > 0) {
      const xfmrGrp = new THREE.Group();
      xfmrGrp.position.set(px - 0.34, 4.56, pz);
      const xfmrDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 12), xfmrMat);
      xfmrGrp.add(xfmrDrum);
      // Cooling radiator fins arrayed around transformer body
      for (let f = 0; f < 8; f++) {
        const a = (f / 8) * Math.PI * 2;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.62, 0.14), xfmrMat);
        fin.position.set(Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26);
        fin.rotation.y = -a;
        xfmrGrp.add(fin);
      }
      // Twin white ceramic top bushings
      for (const bz of [-0.1, 0.1]) {
        const bush = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.038, 0.18, 7), insulatorMat);
        bush.position.set(0, 0.45, bz);
        xfmrGrp.add(bush);
      }
      group.add(xfmrGrp);

      // Steel utility meter box lower on pole
      const meterBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.22), xfmrMat);
      meterBox.position.set(px - 0.18, 2.35, pz + 0.12);
      group.add(meterBox);
    } else {
      // Junction box on left pole
      const jBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.2), xfmrMat);
      jBox.position.set(px + 0.18, 2.55, pz + 0.1);
      group.add(jBox);
    }
  }

  // Realistic Sagging Tangled Bundle of Overhead Black Utility & Telecom Wires crisscrossing above alley!
  const overheadWireSpecs: Array<[THREE.Vector3, THREE.Vector3, number, number]> = [
    [new THREE.Vector3(-11.35, 6.02, 2.99), new THREE.Vector3(11.35, 6.02, 2.99), 0.72, 0.015],
    [new THREE.Vector3(-11.35, 6.02, 3.37), new THREE.Vector3(11.35, 6.02, 3.37), 0.64, 0.014],
    [new THREE.Vector3(-11.35, 6.02, 3.73), new THREE.Vector3(11.35, 6.02, 3.73), 0.82, 0.016],
    [new THREE.Vector3(-11.35, 5.38, 3.12), new THREE.Vector3(11.35, 5.38, 3.12), 0.56, 0.013],
    [new THREE.Vector3(-11.35, 5.38, 3.92), new THREE.Vector3(11.35, 5.38, 3.92), 0.68, 0.018], // thick bundled telecom line
    // Diagonal branch drops feeding into Diaojiaolou & Tea House eaves!
    [new THREE.Vector3(-11.35, 5.38, 3.12), new THREE.Vector3(-5.85, 5.26, 2.55), 0.34, 0.012],
    [new THREE.Vector3(11.35, 5.38, 3.12), new THREE.Vector3(8.95, 5.42, 2.85), 0.24, 0.012],
    [new THREE.Vector3(-2.35, 5.22, 3.15), new THREE.Vector3(6.85, 5.32, 2.9), 0.44, 0.011],
  ];
  for (const [p0, p1, sag, rad] of overheadWireSpecs) {
    const mid = p0.clone().lerp(p1, 0.5);
    mid.y -= sag;
    const wireCurve = new THREE.CatmullRomCurve3([p0, mid, p1]);
    const wMesh = new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 22, rad, 4, false), wireMat);
    group.add(wMesh);
  }

  // Parked Delivery E-Scooters (外卖电瓶车) with Yellow & Blue insulated boxes, mirrors & headlamps!
  const scooterYellow = buildDeliveryScooter(0xf2b818, 0x262a32, emissiveMaterials);
  scooterYellow.position.set(5.55, 0.14, 3.68);
  scooterYellow.rotation.y = 0.28;
  group.add(scooterYellow);

  const scooterBlue = buildDeliveryScooter(0x1f82d8, 0xd8dce0, emissiveMaterials);
  scooterBlue.position.set(9.45, 0.14, 3.66);
  scooterBlue.rotation.y = -0.35;
  group.add(scooterBlue);

  // 10 Articulated Proportioned Miniature Chongqing Pedestrians with 8-Ribbed Umbrellas!
  const pedSpecs: Array<[number, number, number, number, number, number, boolean]> = [
    [-4.95, 0.14, 3.68, 0.2, 0x2c3c52, 0xe8f4ff, true],
    [-3.15, 0.14, 3.74, -0.35, 0x862c28, 0xc82a24, false],
    [-1.12, 0.62, 2.55, 3.1, 0x3b4836, 0xdeb032, false],
    [0.52, 1.38, 1.32, 0.1, 0x262830, 0xdcecf8, true],
    [-0.65, 2.34, -0.18, 3.05, 0x6c3e32, 0x28567c, false],
    [0.88, 3.28, -1.72, 0.05, 0x423a4c, 0xf0f6ff, true],
    [2.52, 0.14, 3.62, 0.45, 0x7c5830, 0x246b54, false],
    [4.12, 0.14, 3.78, -0.25, 0x2b3648, 0xe6f2ff, true],
    [7.85, 0.14, 3.72, 0.52, 0x883a3a, 0xd4382c, false],
    [3.82, 0.14, 9.64, -1.65, 0x323b44, 0xd8a828, false],
  ];
  pedSpecs.forEach(([px, py, pz, ry, coat, umbCol, trans], idx) => {
    const ped = buildPedestrianWithUmbrella(coat, umbCol, trans, umbrellas, idx + 1);
    ped.position.set(px, py, pz);
    ped.rotation.y = ry;
    group.add(ped);
  });

  // =========================================================================
  // 9. WARM CHONGQING STREET POINT LIGHTS (Hongyadong Glow + Lantern Pools)
  // =========================================================================
  const hotpotWarmLight = new THREE.PointLight(0xff7e34, 14.5, 14, 1.6);
  hotpotWarmLight.position.set(-5.4, 2.2, 2.05);
  group.add(hotpotWarmLight);
  lights.push({ light: hotpotWarmLight, nightIntensity: 14.5, dayIntensity: 3.5, snowIntensity: 16.0 });

  const diaoEaveLight = new THREE.PointLight(0xff9c3e, 14.0, 14, 1.6);
  diaoEaveLight.position.set(-5.6, 5.4, 3.8);
  group.add(diaoEaveLight);
  lights.push({ light: diaoEaveLight, nightIntensity: 14.0, dayIntensity: 2.5, snowIntensity: 16.0 });

  const stairLanternLight = new THREE.PointLight(0xff5e2c, 13.5, 13, 1.6);
  stairLanternLight.position.set(-0.1, 4.4, 1.4);
  group.add(stairLanternLight);
  lights.push({ light: stairLanternLight, nightIntensity: 13.5, dayIntensity: 2.0, snowIntensity: 15.0 });

  const noodleWarmLight = new THREE.PointLight(0xffa042, 13.5, 13, 1.6);
  noodleWarmLight.position.set(4.3, 2.4, 2.8);
  group.add(noodleWarmLight);
  lights.push({ light: noodleWarmLight, nightIntensity: 13.5, dayIntensity: 3.0, snowIntensity: 14.5 });

  const teaWarmLight = new THREE.PointLight(0xffaa52, 11.0, 12, 1.65);
  teaWarmLight.position.set(8.9, 2.8, 3.2);
  group.add(teaWarmLight);
  lights.push({ light: teaWarmLight, nightIntensity: 11.0, dayIntensity: 2.5, snowIntensity: 12.5 });

  // Batch static sub-meshes inside dynamic vehicles/lanterns/umbrellas AND static street tier (60 FPS locked!)
  optimizeStaticGroup(taxiParked, volumetricHalos);
  optimizeStaticGroup(taxiEastbound, volumetricHalos);
  optimizeStaticGroup(taxiWestbound, volumetricHalos);
  for (const u of umbrellas) optimizeStaticGroup(u);
  for (const l of swayingLanterns) optimizeStaticGroup(l);
  optimizeStaticGroup(group, [
    taxiParked,
    taxiEastbound,
    taxiWestbound,
    ...umbrellas,
    ...swayingLanterns,
    ...swayingFlaps,
    ...steamMeshes,
    ...volumetricHalos,
    ...snowMeshes,
  ]);

  function update(simTime: number, _dt: number, weather: WeatherMode, convergence: boolean): void {
    // Update GLSL wet road & banyan breeze uniforms
    wetRoad.uniforms.uTime.value = simTime;
    wetRoad.uniforms.uRain.value = weather === 'rain' ? 1.0 : 0.0;
    wetRoad.uniforms.uDay.value = weather === 'day' ? 1.0 : 0.0;
    wetRoad.uniforms.uSnow.value = weather === 'snow' ? 1.0 : 0.0;
    leafTimeUniform.value = simTime;

    // Auto-hide fallen wet leaves in snow mode; toggle umbrellas for rain/snow vs day
    fallenInst.visible = weather !== 'snow';
    const showUmbrellas = weather !== 'day';
    for (const u of umbrellas) {
      u.visible = showUmbrellas;
    }

    // Soften volumetric headlight & streetlamp cones during daylight
    const haloScale = weather === 'day' ? 0.0 : weather === 'snow' ? 0.9 : 1.0;
    for (const h of volumetricHalos) {
      h.visible = haloScale > 0.05;
    }

    // Animate yellow Chongqing taxis smoothly across the wet mountain road!
    const speedMult = convergence ? 1.38 : 1.0;
    if (convergence) {
      // During Space Convergence, frame both yellow taxis heroically crossing near center!
      const ePos = (((simTime * 4.4 * speedMult + 14.0) % 29.0) + 29.0) % 29.0 - 14.5;
      const wPos = 14.5 - ((((simTime * 3.9 * speedMult + 11.5) % 29.0) + 29.0) % 29.0);
      taxiEastbound.position.x = ePos;
      taxiWestbound.position.x = wPos;
    } else {
      const ePos = (((simTime * 3.4 + 13.0) % 30.0) + 30.0) % 30.0 - 15.0;
      const wPos = 15.0 - ((((simTime * 2.9 + 8.5) % 30.0) + 30.0) % 30.0);
      taxiEastbound.position.x = ePos;
      taxiWestbound.position.x = wPos;
    }

    // Gentle sway on all silk lanterns, multi-flap doorway curtains (门帘) & rising steam wisps
    for (const lan of swayingLanterns) {
      const off = lan.userData.swayOffset as number;
      lan.rotation.z = Math.sin(simTime * 1.55 + off) * 0.048;
      lan.rotation.x = Math.cos(simTime * 1.2 + off * 0.7) * 0.025;
    }
    for (const flap of swayingFlaps) {
      const off = flap.userData.swayOffset as number;
      flap.rotation.x = 0.05 + Math.sin(simTime * 1.9 + off) * 0.075;
    }
    for (const w of steamMeshes) {
      const ph = (w.userData.steamPhase as number) + simTime * 0.95;
      const baseY = w.userData.baseY as number;
      w.position.y = baseY + (ph % 1.0) * 0.42;
      const fade = Math.sin((ph % 1.0) * Math.PI);
      (w.material as THREE.MeshBasicMaterial).opacity = (weather === 'day' ? 0.28 : 0.5) * fade;
    }
  }

  return {
    group,
    snowMeshes,
    emissiveMaterials,
    lights,
    update,
    getBanyanLeafCount: () => leafInstances.length,
    getFallenLeafCount: () => fallenLeafCount,
    getRoofTileCount: () => tileTransforms.length,
    getTaxiCount: () => 3,
  };
}
