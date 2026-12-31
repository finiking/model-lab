import * as THREE from 'three';
import { WORLD } from './types';
import {
  createCalligraphyPlaqueTexture,
  createCarvedMarbleTextures,
  createLatticeDoorTextures,
  createOchreWallTextures,
  createRoofTileTextures,
} from './textures';
import { createIncenseSmokeMaterial } from './shaders';

export interface TempleRig {
  group: THREE.Group;
  lanternGlowMats: THREE.MeshStandardMaterial[];
  lanternLights: THREE.PointLight[];
  latticeMat: THREE.MeshStandardMaterial;
  incenseSmokeMat: THREE.ShaderMaterial;
  update: (time: number) => void;
}

/**
 * Builds a true classical Chinese curved hip-and-gable roof (歇山顶 / 飞檐翘角)
 * with authentic catenary sag (举折) and graceful upturned flying corner eaves.
 */
function createCurvedRoofGeometry(
  width: number,
  depth: number,
  height: number,
  ridgeWidth: number,
  eaveFlare = 0.42
): THREE.BufferGeometry {
  const segX = 28;
  const segZ = 16;
  const geo = new THREE.PlaneGeometry(1, 1, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;

  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const halfRidge = ridgeWidth * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i) * 2.0; // -1 .. +1
    const uz = pos.getZ(i) * 2.0; // -1 .. +1
    const ax = Math.abs(ux);
    const az = Math.abs(uz);

    // Distance from central hip-and-gable ridge spine (0 at ridge, 1 at eaves)
    const xPastRidge = Math.max(0, ax * halfW - halfRidge) / Math.max(0.001, halfW - halfRidge);
    const dist = Math.max(az, xPastRidge);

    // Authentic Chinese catenary roof curve (steep near ridge, graceful concave sweep near eaves)
    const slope = Math.pow(1.0 - THREE.MathUtils.clamp(dist, 0, 1), 1.48);
    // Upturned flying corner eaves (飞檐翘角)
    const cornerMask = Math.pow(ax * az, 2.2);
    const eaveLift = cornerMask * eaveFlare * THREE.MathUtils.smoothstep(dist, 0.55, 1.0);

    // Outward flare right at the flying tips
    const flareScale = 1.0 + cornerMask * 0.085;
    const wx = ux * halfW * flareScale;
    const wz = uz * halfD * flareScale;
    const wy = slope * height + eaveLift;

    pos.setXYZ(i, wx, wy, wz);
    uv.setXY(i, ux * 2.4, uz * 1.4);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the classical Sui-Tang-to-Ming Chan Zen Temple Ensemble (三祖天然禅寺古建群):
 * - Grand Patriarch Hall (三祖殿): double-eaved upturned roofs, Chiwen finials, DouGong brackets,
 *   weathered ochre walls, vermilion columns, candlelit lattice doors, gilded '天然禅寺' & '三祖殿' plaques
 * - Flanking Bell & Drum Pavilions (钟楼 / 鼓楼) + Side Timber Corridors (东西长廊)
 * - Hanging swaying amber palace lanterns
 * - Sculpted Bronze Tripod Incense Cauldron (青铜宝鼎香炉) with curling GLSL incense smoke wisps
 */
export function buildTianranTemple(): TempleRig {
  const group = new THREE.Group();
  const lanternGlowMats: THREE.MeshStandardMaterial[] = [];
  const lanternLights: THREE.PointLight[] = [];
  const swayingLanterns: Array<{ pivot: THREE.Group; phase: number }> = [];

  const ochreTex = createOchreWallTextures();
  const roofTex = createRoofTileTextures();
  const marbleTex = createCarvedMarbleTextures();
  const latticeTex = createLatticeDoorTextures();
  const plaqueMainTex = createCalligraphyPlaqueTexture('三祖殿', '#1b2434');
  const plaqueTempleTex = createCalligraphyPlaqueTexture('天然禅寺', '#2c1718');

  const ochreWallMat = new THREE.MeshStandardMaterial({
    map: ochreTex.map,
    normalMap: ochreTex.normalMap,
    roughnessMap: ochreTex.roughnessMap,
    roughness: 0.88,
    metalness: 0.02,
  });

  const roofTileMat = new THREE.MeshStandardMaterial({
    map: roofTex.map,
    normalMap: roofTex.normalMap,
    roughnessMap: roofTex.roughnessMap,
    roughness: 0.62,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });

  const vermilionMat = new THREE.MeshStandardMaterial({
    color: 0x8d241b,
    roughness: 0.42,
    metalness: 0.08,
  });

  const darkTimberMat = new THREE.MeshStandardMaterial({
    color: 0x3b2419,
    roughness: 0.72,
    metalness: 0.06,
  });

  const goldAccentMat = new THREE.MeshStandardMaterial({
    color: 0xdfb24a,
    roughness: 0.28,
    metalness: 0.78,
  });

  const celadonTrimMat = new THREE.MeshStandardMaterial({
    color: 0x356963,
    roughness: 0.62,
    metalness: 0.08,
  });

  const marbleMat = new THREE.MeshStandardMaterial({
    map: marbleTex.map,
    normalMap: marbleTex.normalMap,
    roughness: 0.58,
    metalness: 0.04,
  });

  const latticeMat = new THREE.MeshStandardMaterial({
    map: latticeTex.map,
    emissiveMap: latticeTex.emissiveMap,
    emissive: 0xffa742,
    emissiveIntensity: 0.75,
    roughness: 0.52,
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x62775f,
    roughness: 0.38,
    metalness: 0.58,
  });

  /** Helper to create a hanging ribbed palace lantern swaying under the eaves. */
  const addHangingLantern = (parent: THREE.Object3D, x: number, y: number, z: number, scale = 1.0, phase = 0) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);

    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34 * scale, 6), darkTimberMat);
    cord.position.y = -0.17 * scale;
    pivot.add(cord);

    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xffd07a,
      emissive: 0xff7a21,
      emissiveIntensity: 0.9,
      roughness: 0.36,
    });
    lanternGlowMats.push(glowMat);

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.22 * scale, 12, 10), glowMat);
    body.scale.set(1.0, 1.32, 1.0);
    body.position.y = -0.56 * scale;
    pivot.add(body);

    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.17 * scale, 0.06 * scale, 10), darkTimberMat);
    capTop.position.y = -0.3 * scale;
    const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * scale, 0.12 * scale, 0.06 * scale, 10), darkTimberMat);
    capBot.position.y = -0.82 * scale;
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.045 * scale, 0.24 * scale, 6), vermilionMat);
    tassel.position.y = -0.96 * scale;
    pivot.add(capTop, capBot, tassel);

    parent.add(pivot);
    swayingLanterns.push({ pivot, phase });
  };

  /** Helper to build curved roof ridge + Chiwen dragon-fish finials (鸱吻). */
  const addRidgeAndChiwen = (parent: THREE.Object3D, ridgeLen: number, y: number, zCenter = 0, scale = 1.0) => {
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(ridgeLen, 0.32 * scale, 0.28 * scale), roofTileMat);
    ridge.position.set(0, y + 0.12 * scale, zCenter);
    ridge.castShadow = true;
    parent.add(ridge);

    const goldTop = new THREE.Mesh(new THREE.BoxGeometry(ridgeLen + 0.1, 0.09 * scale, 0.14 * scale), goldAccentMat);
    goldTop.position.set(0, y + 0.31 * scale, zCenter);
    parent.add(goldTop);

    // Sculpted upturned Chiwen finials at both ends of the main ridge
    for (const dir of [-1, 1]) {
      const chiwen = new THREE.Group();
      chiwen.position.set(dir * (ridgeLen * 0.5 + 0.05), y + 0.16 * scale, zCenter);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.32 * scale, 0.62 * scale, 0.24 * scale), roofTileMat);
      body.position.set(dir * 0.06 * scale, 0.26 * scale, 0);
      body.rotation.z = -dir * 0.22;
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18 * scale, 0.42 * scale, 6), goldAccentMat);
      tail.position.set(dir * 0.22 * scale, 0.58 * scale, 0);
      tail.rotation.z = -dir * 0.52;
      chiwen.add(body, tail);
      parent.add(chiwen);
    }
  };

  /** Helper to add classical DouGong bracket eaves band (斗拱). */
  const addDouGongRow = (parent: THREE.Object3D, w: number, d: number, y: number, countX: number, countZ: number) => {
    // Painted architrave beam (额枋)
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.28, d + 0.25), celadonTrimMat);
    beam.position.y = y - 0.16;
    parent.add(beam);

    const bracketGeo = new THREE.BoxGeometry(0.24, 0.22, 0.42);
    const tierGeo = new THREE.BoxGeometry(0.36, 0.12, 0.56);
    for (let i = 0; i < countX; i++) {
      const x = THREE.MathUtils.lerp(-w * 0.46, w * 0.46, i / Math.max(1, countX - 1));
      for (const sz of [-1, 1]) {
        const b = new THREE.Mesh(bracketGeo, vermilionMat);
        b.position.set(x, y + 0.05, sz * (d * 0.5 + 0.08));
        const t = new THREE.Mesh(tierGeo, goldAccentMat);
        t.position.set(x, y + 0.18, sz * (d * 0.5 + 0.12));
        parent.add(b, t);
      }
    }
    for (let j = 1; j < countZ - 1; j++) {
      const z = THREE.MathUtils.lerp(-d * 0.44, d * 0.44, j / Math.max(1, countZ - 1));
      for (const sx of [-1, 1]) {
        const b = new THREE.Mesh(bracketGeo, vermilionMat);
        b.rotation.y = Math.PI * 0.5;
        b.position.set(sx * (w * 0.5 + 0.08), y + 0.05, z);
        const t = new THREE.Mesh(tierGeo, goldAccentMat);
        t.rotation.y = Math.PI * 0.5;
        t.position.set(sx * (w * 0.5 + 0.12), y + 0.18, z);
        parent.add(b, t);
      }
    }
  };

  // =========================================================================
  // 1. GRAND PATRIARCH HALL (三祖殿 — Hero Upper Courtyard Structure)
  // =========================================================================
  const hall = new THREE.Group();
  hall.position.set(0, WORLD.UPPER_TERRACE_Y, -13.6);

  // Double-tier molded Sumeru marble plinth (须弥座)
  const plinth1 = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.46, 9.8), marbleMat);
  plinth1.position.y = 0.23;
  const plinth2 = new THREE.Mesh(new THREE.BoxGeometry(14.9, 0.34, 9.1), marbleMat);
  plinth2.position.y = 0.63;
  plinth1.castShadow = plinth1.receiveShadow = true;
  plinth2.castShadow = plinth2.receiveShadow = true;
  hall.add(plinth1, plinth2);

  const hallFloorY = 0.80;

  // Main ochre-yellow temple walls recessed slightly inside the colonnade
  const mainWall = new THREE.Mesh(new THREE.BoxGeometry(12.2, 4.15, 6.8), ochreWallMat);
  mainWall.position.y = hallFloorY + 2.075;
  mainWall.castShadow = true;
  mainWall.receiveShadow = true;
  hall.add(mainWall);

  // Glowing candlelit timber lattice doors across the 3 central bays
  for (const bx of [-2.45, 0, 2.45]) {
    const door = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 3.35), latticeMat);
    door.position.set(bx, hallFloorY + 1.72, 3.43);
    hall.add(door);
  }

  // Vermilion lacquered perimeter columns (朱漆楹柱) on carved marble column bases (柱础)
  const colXs = [-6.6, -4.4, -2.2, 2.2, 4.4, 6.6];
  const colZs = [-3.9, 3.9];
  const colGeo = new THREE.CylinderGeometry(0.21, 0.24, 4.2, 12);
  const colBaseGeo = new THREE.CylinderGeometry(0.30, 0.35, 0.22, 10);
  for (const cx of colXs) {
    for (const cz of colZs) {
      const col = new THREE.Mesh(colGeo, vermilionMat);
      col.position.set(cx, hallFloorY + 2.1, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      const cBase = new THREE.Mesh(colBaseGeo, marbleMat);
      cBase.position.set(cx, hallFloorY + 0.11, cz);
      hall.add(col, cBase);
    }
  }
  // Side bay columns
  for (const sx of [-6.6, 6.6]) {
    for (const cz of [-1.3, 1.3]) {
      const col = new THREE.Mesh(colGeo, vermilionMat);
      col.position.set(sx, hallFloorY + 2.1, cz);
      col.castShadow = true;
      const cBase = new THREE.Mesh(colBaseGeo, marbleMat);
      cBase.position.set(sx, hallFloorY + 0.11, cz);
      hall.add(col, cBase);
    }
  }

  // Lower DouGong brackets + sweeping Lower Eave Roof (下檐)
  addDouGongRow(hall, 13.5, 8.1, hallFloorY + 4.18, 11, 6);
  const lowerRoof = new THREE.Mesh(createCurvedRoofGeometry(17.8, 12.2, 2.05, 11.4, 0.62), roofTileMat);
  lowerRoof.position.y = hallFloorY + 4.28;
  lowerRoof.castShadow = true;
  lowerRoof.receiveShadow = true;
  hall.add(lowerRoof);

  // Upper Clerestory Story (重檐平座层)
  const upperStoryY = hallFloorY + 5.75;
  const upperWall = new THREE.Mesh(new THREE.BoxGeometry(10.6, 2.15, 6.0), ochreWallMat);
  upperWall.position.y = upperStoryY + 1.075;
  upperWall.castShadow = true;
  upperWall.receiveShadow = true;
  hall.add(upperWall);

  // Upper story vermilion columns & clerestory lattice windows
  for (const cx of [-4.8, -2.4, 0, 2.4, 4.8]) {
    const uCol = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.15, 10), vermilionMat);
    uCol.position.set(cx, upperStoryY + 1.075, 3.05);
    hall.add(uCol);
  }
  for (const wx of [-3.6, -1.2, 1.2, 3.6]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.15), latticeMat);
    win.position.set(wx, upperStoryY + 1.05, 3.03);
    hall.add(win);
  }

  // Upper DouGong + Grand Double-Eaved Sweeping Hip-and-Gable Roof (重檐歇山顶)
  addDouGongRow(hall, 10.9, 6.3, upperStoryY + 2.15, 9, 5);
  const upperRoof = new THREE.Mesh(createCurvedRoofGeometry(15.2, 10.2, 3.25, 8.8, 0.78), roofTileMat);
  upperRoof.position.y = upperStoryY + 2.25;
  upperRoof.castShadow = true;
  upperRoof.receiveShadow = true;
  hall.add(upperRoof);

  addRidgeAndChiwen(hall, 8.9, upperStoryY + 5.42, 0, 1.15);

  // Crisp Gilded Horizontal Calligraphy Plaques:
  // 1) Upper main eave: '三祖殿'
  // 2) Lower front entrance eave: '天然禅寺'
  const addPlaque = (tex: THREE.Texture, w: number, h: number, y: number, z: number, tiltX: number) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, h + 0.16, 0.14), goldAccentMat);
    frame.position.set(0, y, z);
    frame.rotation.x = tiltX;
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.34,
        metalness: 0.35,
        emissiveMap: tex,
        emissive: 0xffd27a,
        emissiveIntensity: 0.22,
      })
    );
    face.position.z = 0.078;
    frame.add(face);
    hall.add(frame);
  };
  addPlaque(plaqueMainTex, 3.2, 1.16, upperStoryY + 1.82, 3.85, 0.12);
  addPlaque(plaqueTempleTex, 3.65, 1.30, hallFloorY + 3.88, 5.25, 0.14);

  // Hanging palace lanterns across Grand Hall front eaves (framing the '天然禅寺' plaque cleanly without covering characters!)
  for (const [i, lx] of ([-6.3, -4.45, -2.55, 2.55, 4.45, 6.3] as const).entries()) {
    addHangingLantern(hall, lx, hallFloorY + 4.25, 5.42, 1.02, i * 0.9);
  }
  const hallGlowLight = new THREE.PointLight(0xff9c42, 0.65, 16, 1.5);
  hallGlowLight.position.set(0, hallFloorY + 3.4, 5.6);
  hall.add(hallGlowLight);
  lanternLights.push(hallGlowLight);

  group.add(hall);

  // =========================================================================
  // 2. FLANKING BELL & DRUM PAVILIONS (钟楼 / 鼓楼) + SIDE CORRIDORS
  // =========================================================================
  const buildPavilion = (x: number, z: number, isBell: boolean) => {
    const pav = new THREE.Group();
    pav.position.set(x, WORLD.MID_TERRACE_Y, z);

    const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.52, 5.6), marbleMat);
    base.position.y = 0.26;
    base.castShadow = base.receiveShadow = true;
    pav.add(base);

    // Lower ochre masonry story with arched entrance
    const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.75, 4.4), ochreWallMat);
    lowerWall.position.y = 0.52 + 1.375;
    lowerWall.castShadow = lowerWall.receiveShadow = true;
    pav.add(lowerWall);

    // Arched glowing portal facing courtyard center
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.05), latticeMat);
    door.position.set(isBell ? 2.22 : -2.22, 1.62, 0);
    door.rotation.y = isBell ? Math.PI * 0.5 : -Math.PI * 0.5;
    pav.add(door);

    // Lower sweeping eave roof
    const lowRoof = new THREE.Mesh(createCurvedRoofGeometry(7.2, 7.2, 1.25, 2.2, 0.52), roofTileMat);
    lowRoof.position.y = 3.25;
    lowRoof.castShadow = true;
    pav.add(lowRoof);

    // Upper open timber gallery with vermilion columns
    const upY = 4.25;
    for (const sx of [-1.75, 1.75]) {
      for (const sz of [-1.75, 1.75]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.25, 10), vermilionMat);
        col.position.set(sx, upY + 1.125, sz);
        col.castShadow = true;
        pav.add(col);
      }
    }
    // Red timber balcony railing
    const bal = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.52, 3.8), vermilionMat);
    bal.position.y = upY + 0.28;
    pav.add(bal);

    // Iconic temple artifact inside upper gallery: suspended bronze Bell (钟) or Vermilion Drum (鼓)
    if (isBell) {
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.62, 1.15, 14), bronzeMat);
      bell.position.y = upY + 1.28;
      pav.add(bell);
    } else {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.88, 16), vermilionMat);
      drum.rotation.z = Math.PI * 0.5;
      drum.position.y = upY + 1.22;
      const drumHead = new THREE.Mesh(
        new THREE.CylinderGeometry(0.52, 0.52, 0.92, 16),
        new THREE.MeshStandardMaterial({ color: 0xe6d4b0, roughness: 0.65 })
      );
      drumHead.rotation.z = Math.PI * 0.5;
      drumHead.position.y = upY + 1.22;
      pav.add(drum, drumHead);
    }

    // Upper pagoda roof + golden lotus spire
    const topRoof = new THREE.Mesh(createCurvedRoofGeometry(6.4, 6.4, 2.25, 0.6, 0.62), roofTileMat);
    topRoof.position.y = upY + 2.22;
    topRoof.castShadow = true;
    pav.add(topRoof);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.72, 8), goldAccentMat);
    spire.position.y = upY + 4.72;
    pav.add(spire);

    // Hanging lanterns on courtyard-facing eaves
    const faceX = isBell ? 2.55 : -2.55;
    addHangingLantern(pav, faceX, 3.25, -1.7, 0.9, isBell ? 0.5 : 2.1);
    addHangingLantern(pav, faceX, 3.25, 1.7, 0.9, isBell ? 1.4 : 3.2);

    const pl = new THREE.PointLight(0xff9c3d, 0.5, 11.5, 1.6);
    pl.position.set(faceX * 0.9, 3.0, 0);
    pav.add(pl);
    lanternLights.push(pl);

    group.add(pav);
  };

  buildPavilion(-12.6, -5.2, true);
  buildPavilion(12.6, -5.2, false);

  // Side Covered Timber Corridors (东西回廊) connecting Grand Hall wings to flanking pavilions
  const buildSideCorridor = (side: -1 | 1) => {
    const corr = new THREE.Group();
    corr.position.set(side * 10.65, WORLD.UPPER_TERRACE_Y, -11.4);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.75, 6.4), ochreWallMat);
    backWall.position.set(side * 1.15, 1.38, 0);
    backWall.castShadow = backWall.receiveShadow = true;
    corr.add(backWall);

    for (const cz of [-2.7, -0.9, 0.9, 2.7]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 2.75, 10), vermilionMat);
      col.position.set(-side * 0.95, 1.38, cz);
      col.castShadow = true;
      corr.add(col);
    }
    const cRoof = new THREE.Mesh(createCurvedRoofGeometry(3.8, 7.6, 1.15, 0.4, 0.3), roofTileMat);
    cRoof.position.y = 2.75;
    cRoof.castShadow = true;
    corr.add(cRoof);

    addHangingLantern(corr, -side * 1.25, 2.72, -1.4, 0.85, side > 0 ? 1.8 : 4.0);
    addHangingLantern(corr, -side * 1.25, 2.72, 1.4, 0.85, side > 0 ? 2.8 : 5.1);
    group.add(corr);
  };
  buildSideCorridor(-1);
  buildSideCorridor(1);

  // =========================================================================
  // 3. SCULPTED BRONZE TRIPOD INCENSE CAULDRON (青铜宝鼎香炉) + GLSL SMOKE
  // =========================================================================
  const cauldron = new THREE.Group();
  cauldron.position.set(0, WORLD.MID_TERRACE_Y, -4.65);

  // Carved octagonal marble pedestal
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.28, 0.42, 8), marbleMat);
  ped.position.y = 0.21;
  ped.castShadow = ped.receiveShadow = true;
  cauldron.add(ped);

  // 3 sculpted curved tripod bronze legs (三足)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.68, 8), bronzeMat);
    leg.position.set(Math.cos(a) * 0.52, 0.72, Math.sin(a) * 0.52);
    leg.rotation.z = -Math.cos(a) * 0.14;
    leg.rotation.x = Math.sin(a) * 0.14;
    leg.castShadow = true;
    cauldron.add(leg);
  }

  // Sculpted cauldron bowl with bronze relief bands
  const bellyPts = [
    new THREE.Vector2(0.0, 0.92),
    new THREE.Vector2(0.58, 0.96),
    new THREE.Vector2(0.84, 1.24),
    new THREE.Vector2(0.86, 1.56),
    new THREE.Vector2(0.72, 1.72),
    new THREE.Vector2(0.82, 1.82),
    new THREE.Vector2(0.68, 1.82),
    new THREE.Vector2(0.64, 1.54),
  ];
  const belly = new THREE.Mesh(new THREE.LatheGeometry(bellyPts, 24), bronzeMat);
  belly.castShadow = true;
  belly.receiveShadow = true;
  cauldron.add(belly);

  // Decorative gilded relief ring around belly
  const goldBand = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.045, 8, 28), goldAccentMat);
  goldBand.rotation.x = Math.PI * 0.5;
  goldBand.position.y = 1.44;
  cauldron.add(goldBand);

  // Pair of upturned curved dragon-ear handles (双耳)
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 8, 16, Math.PI * 1.45), bronzeMat);
    ear.position.set(sx * 0.84, 1.86, 0);
    ear.rotation.z = sx * -0.45;
    ear.castShadow = true;
    cauldron.add(ear);
  }

  // Tiered pierced pagoda lid (宝盖) suspended on short bronze pillars above the incense bowl
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.54, 6), bronzeMat);
    pillar.position.set(Math.cos(a) * 0.58, 2.08, Math.sin(a) * 0.58);
    cauldron.add(pillar);
  }
  const lid = new THREE.Mesh(new THREE.ConeGeometry(0.82, 0.55, 8), bronzeMat);
  lid.position.y = 2.6;
  const lidFinial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), goldAccentMat);
  lidFinial.position.y = 2.92;
  cauldron.add(lid, lidFinial);

  // Glowing incense ash bed + red-tipped burning incense sticks (线香)
  const ashBed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.62, 0.06, 16),
    new THREE.MeshStandardMaterial({ color: 0x7e7971, roughness: 0.96 })
  );
  ashBed.position.y = 1.68;
  cauldron.add(ashBed);

  const stickMat = new THREE.MeshStandardMaterial({ color: 0xa68952, roughness: 0.85 });
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xff6229,
    emissive: 0xff4c12,
    emissiveIntensity: 2.2,
  });
  for (let s = 0; s < 15; s++) {
    const a = (s / 15) * Math.PI * 2;
    const r = 0.06 + (s % 3) * 0.12;
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.42, 5), stickMat);
    stick.position.set(Math.cos(a) * r, 1.88, Math.sin(a) * r);
    stick.rotation.z = (Math.cos(a) * 0.16);
    stick.rotation.x = (-Math.sin(a) * 0.16);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), emberMat);
    tip.position.y = 0.21;
    stick.add(tip);
    cauldron.add(stick);
  }

  // Rising curling translucent GLSL incense smoke wisps (20 crossed animated ribbons)
  const incenseSmokeMat = createIncenseSmokeMaterial();
  const smokeGroup = new THREE.Group();
  smokeGroup.position.y = 1.98;
  for (let i = 0; i < 16; i++) {
    const ribbonGeo = new THREE.PlaneGeometry(0.46 + (i % 3) * 0.14, 3.8 + (i % 4) * 0.45, 2, 22);
    ribbonGeo.translate(0, 1.9, 0);
    const count = ribbonGeo.attributes.position.count;
    const phases = new Float32Array(count);
    phases.fill(i * 1.13);
    ribbonGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    const ribbon = new THREE.Mesh(ribbonGeo, incenseSmokeMat);
    const a = (i / 16) * Math.PI * 2;
    ribbon.position.set(Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18);
    ribbon.rotation.y = a + i * 0.5;
    smokeGroup.add(ribbon);
  }
  cauldron.add(smokeGroup);
  group.add(cauldron);

  const update = (time: number) => {
    incenseSmokeMat.uniforms.uTime.value = time;
    for (const ln of swayingLanterns) {
      ln.pivot.rotation.z = Math.sin(time * 1.35 + ln.phase) * 0.055;
      ln.pivot.rotation.x = Math.cos(time * 1.05 + ln.phase * 1.3) * 0.035;
    }
  };

  return {
    group,
    lanternGlowMats,
    lanternLights,
    latticeMat,
    incenseSmokeMat,
    update,
  };
}
