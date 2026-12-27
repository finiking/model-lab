import * as THREE from 'three';
import type { SongTextures } from './textures';
import { createBannerMaterial } from './shaders';

export interface ArchitectureAssembly {
  root: THREE.Group;
  windowMaterials: THREE.MeshStandardMaterial[];
  lanternLights: THREE.PointLight[];
  snowMeshes: THREE.Mesh[];
  bannerMaterial: THREE.ShaderMaterial;
  cutawayCapGroup: THREE.Group;
  update: (time: number, explodeProgress: number, snowAmount: number, lanternStrength: number, windStrength: number) => void;
}

/**
 * Helper to build an authentic curved Song-dynasty concave hip-and-gable roof slope
 */
function createCurvedRoofSlope(
  width: number,
  depth: number,
  rise: number,
  roofMat: THREE.Material,
  ridgeMat: THREE.Material,
  snowMat: THREE.Material,
  snowMeshes: THREE.Mesh[]
): THREE.Group {
  const g = new THREE.Group();
  const segX = 12;
  const segZ = 10;

  // Build both pitched roof faces with subtle concave Song 举折 curve & gentle upturned corner eaves (飞檐)
  for (const side of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(width, depth * 0.54, segX, segZ);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i); // along ridge [-width/2, +width/2]
      const py = pos.getY(i); // along slope [-depth*0.27, +depth*0.27]
      const t = Math.max(0, Math.min(1, (py + depth * 0.27) / Math.max(depth * 0.54, 1e-5))); // 0 = eaves edge, 1 = top ridge
      const xNorm = Math.max(0, Math.min(1, Math.abs(px) / Math.max(width * 0.5, 1e-5)));

      // Authentic Song concave roof curve (举折平缓)
      const curveY = rise * Math.pow(t, 1.38);
      // Graceful subtle corner upturn near outer eaves corners (飞檐)
      const cornerLift = Math.pow(xNorm, 2.6) * (1.0 - t) * 0.34;
      const zOut = side * ((1.0 - t) * depth * 0.52);

      pos.setXYZ(i, px, curveY + cornerLift, zOut);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, roofMat);
    mesh.material = roofMat;
    (roofMat as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);

    // Subtle snow dusting duplicate lifted slightly above tiles
    const snowGeo = geo.clone();
    const snowMesh = new THREE.Mesh(snowGeo, snowMat);
    snowMesh.position.y = 0.045;
    snowMeshes.push(snowMesh);
    g.add(snowMesh);
  }

  // Main ceramic roof ridge (正脊)
  const mainRidge = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.22, 0.22), ridgeMat);
  mainRidge.position.y = rise + 0.08;
  mainRidge.castShadow = true;
  g.add(mainRidge);

  // Song roof-ridge owl-tail finials (鸱吻) at both ridge ends
  for (const side of [-1, 1]) {
    const chiwen = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.26), ridgeMat);
    chiwen.position.set(side * (width * 0.46), rise + 0.24, 0);
    chiwen.rotation.z = side * -0.18;
    g.add(chiwen);
  }

  // Gable triangular infill panels (山花) under the hip-and-gable ends
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-depth * 0.42, 0);
  gableShape.lineTo(0, rise * 0.96);
  gableShape.lineTo(depth * 0.42, 0);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.14, bevelEnabled: false });
  for (const side of [-1, 1]) {
    const gable = new THREE.Mesh(gableGeo, ridgeMat);
    gable.rotation.y = Math.PI * 0.5;
    gable.position.set(side * (width * 0.39) - 0.07, 0.05, 0);
    g.add(gable);
  }

  return g;
}

export function createSongArchitecture(textures: SongTextures): ArchitectureAssembly {
  const root = new THREE.Group();
  const windowMaterials: THREE.MeshStandardMaterial[] = [];
  const lanternLights: THREE.PointLight[] = [];
  const snowMeshes: THREE.Mesh[] = [];

  // Shared Song materials
  const graniteMat = new THREE.MeshStandardMaterial({
    map: textures.graniteAshlar,
    bumpMap: textures.graniteBump,
    bumpScale: 0.08,
    color: '#9b9d96',
    roughness: 0.88,
    metalness: 0.04,
  });
  const graniteDarkMat = new THREE.MeshStandardMaterial({
    map: textures.graniteAshlar,
    color: '#6e726c',
    roughness: 0.90,
    metalness: 0.04,
  });
  const cedarMat = new THREE.MeshStandardMaterial({
    map: textures.cedarWood,
    color: '#bd8856',
    roughness: 0.78,
    metalness: 0.03,
  });
  const walnutMat = new THREE.MeshStandardMaterial({
    map: textures.walnutWood,
    color: '#69442a',
    roughness: 0.82,
    metalness: 0.04,
  });
  const pilingWoodMat = new THREE.MeshStandardMaterial({
    map: textures.walnutWood,
    color: '#7c5737',
    roughness: 0.86,
    metalness: 0.02,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    color: '#cfc9bc', // Restrained Song lime-washed plaster wall (strictly below bloom!)
    roughness: 0.90,
    metalness: 0.01,
  });
  const roofTileMat = new THREE.MeshStandardMaterial({
    map: textures.celadonRoofTiles,
    bumpMap: textures.celadonRoofBump,
    bumpScale: 0.06,
    color: '#6a797e',
    roughness: 0.68,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const roofRidgeMat = new THREE.MeshStandardMaterial({
    color: '#465257',
    roughness: 0.65,
    metalness: 0.10,
  });
  const vermilionMat = new THREE.MeshStandardMaterial({
    color: '#96372b',
    roughness: 0.65,
    metalness: 0.04,
  });
  const rosewoodMat = new THREE.MeshStandardMaterial({
    map: textures.rosewoodPlinth,
    color: '#3c2119',
    roughness: 0.48,
    metalness: 0.12,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#9c804c',
    roughness: 0.48,
    metalness: 0.58,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    map: textures.soilStrata,
    color: '#7f7261',
    roughness: 0.94,
    metalness: 0.02,
  });
  const snowRoofMat = new THREE.MeshStandardMaterial({
    color: '#cbd4dc', // Capped below bloom threshold for zero whiteout!
    roughness: 0.88,
    metalness: 0.02,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
  });

  const warmWindowMat = new THREE.MeshStandardMaterial({
    map: textures.latticeWindow,
    color: '#f2cb8a',
    emissive: new THREE.Color('#ff9d3b'),
    emissiveIntensity: 1.35,
    roughness: 0.45,
  });
  windowMaterials.push(warmWindowMat);

  const warmLanternMat = new THREE.MeshStandardMaterial({
    color: '#ffe0a8',
    emissive: new THREE.Color('#ff9c38'),
    emissiveIntensity: 1.65,
    roughness: 0.38,
  });
  windowMaterials.push(warmLanternMat);

  // =========================================================================
  // 1. DARK-ROSEWOOD & BRUSHED-BRASS MUSEUM EXHIBITION PLINTH (37.6m x 25.6m)
  // =========================================================================
  const plinthGroup = new THREE.Group();
  root.add(plinthGroup);

  // Lower solid rosewood museum base pedestal (Y in [-4.55, -3.55])
  const lowerPlinth = new THREE.Mesh(new THREE.BoxGeometry(38.4, 1.0, 26.4), rosewoodMat);
  lowerPlinth.position.set(0, -4.05, 0);
  lowerPlinth.receiveShadow = true;
  plinthGroup.add(lowerPlinth);

  // Upper rosewood bezel rim wrapping the diorama perimeter (Y in [-3.55, -2.45])
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(37.4, 1.1, 25.4), rosewoodMat);
  basePlate.position.set(0, -3.0, 0);
  plinthGroup.add(basePlate);

  // Brushed-brass chamfer trim strips wrapping the plinth perimeter
  const brassTrimLower = new THREE.Mesh(new THREE.BoxGeometry(38.52, 0.10, 26.52), brassMat);
  brassTrimLower.position.set(0, -3.55, 0);
  plinthGroup.add(brassTrimLower);

  const brassTrimUpper = new THREE.Mesh(new THREE.BoxGeometry(37.55, 0.08, 25.55), brassMat);
  brassTrimUpper.position.set(0, -2.46, 0);
  plinthGroup.add(brassTrimUpper);

  // Front engraved brushed-brass museum nameplate (汴京虹桥与西湖烟雨)
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: textures.plinthPlaque,
    roughness: 0.36,
    metalness: 0.62,
  });
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.18, 0.09), plaqueMat);
  plaque.position.set(0, -3.96, 13.22);
  plinthGroup.add(plaque);

  // Canal riverbed cobble/silt floor (Y = -2.48) spanning X in [-10.2, +10.2], Z in [-12.5, +12.5]
  const riverbed = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.24, 25.0), soilMat);
  riverbed.position.set(0, -2.48, 0);
  riverbed.receiveShadow = true;
  plinthGroup.add(riverbed);

  // Subtle submerged river boulders & stones on the canal bed
  const rockMat = new THREE.MeshStandardMaterial({ color: '#555852', roughness: 0.92 });
  const rockCoords: Array<[number, number, number]> = [
    [-7.8, -2.28, 7.5], [-5.2, -2.30, 9.8], [-2.1, -2.32, 10.6],
    [3.4, -2.28, 9.4], [6.8, -2.25, 8.2], [8.3, -2.22, 6.2],
    [-8.4, -2.24, 2.2], [8.5, -2.24, 2.6], [-6.1, -2.30, -4.5],
  ];
  for (const [rx, ry, rz] of rockCoords) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), rockMat);
    r.scale.set(1.3, 0.55, 1.1);
    r.position.set(rx, ry, rz);
    plinthGroup.add(r);
  }

  // Clean translucent celadon water cross-section glass walls at Z = +12.5 and Z = -12.5
  // (Standard transparent material, ZERO transmission -> 100% Chrome Metal safe!)
  const waterCutMat = new THREE.MeshStandardMaterial({
    color: '#2d5256',
    roughness: 0.22,
    metalness: 0.05,
    transparent: true,
    opacity: 0.56,
    side: THREE.DoubleSide,
  });
  for (const zEdge of [-12.5, 12.5]) {
    const waterWall = new THREE.Mesh(new THREE.PlaneGeometry(20.0, 2.48), waterCutMat);
    waterWall.position.set(0, -1.24, zEdge);
    plinthGroup.add(waterWall);
  }

  // =========================================================================
  // 2. GRANITE EMBANKMENTS & STRUCTURAL CUTAWAY ABUTMENTS + TIMBER PILINGS
  // =========================================================================
  // WEST EMBANKMENT (X in [-18.4, -10.0], Z in [-12.5, +12.5])
  const westBankMain = new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.92, 25.0), graniteMat);
  westBankMain.position.set(-14.2, -0.52, 0);
  westBankMain.castShadow = true;
  westBankMain.receiveShadow = true;
  root.add(westBankMain);

  // West quay granite coping & pavement
  const westPaving = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.22, 25.2), graniteDarkMat);
  westPaving.position.set(-14.2, 1.48, 0);
  westPaving.receiveShadow = true;
  root.add(westPaving);

  // West snow dusting along bank edge
  const westSnow = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.05, 24.4), snowRoofMat);
  westSnow.position.set(-14.2, 1.62, 0);
  snowMeshes.push(westSnow);
  root.add(westSnow);

  // EAST EMBANKMENT — Split into Rear Solid Bank (Z in [-12.5, +4.4])
  // AND Front Structural Cutaway Section (Z in [+4.4, +12.5]) exposing Granite Abutment & Timber Pilings!
  const eastBankRear = new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.92, 17.0), graniteMat);
  eastBankRear.position.set(14.2, -0.52, -4.0);
  eastBankRear.castShadow = true;
  eastBankRear.receiveShadow = true;
  root.add(eastBankRear);

  const eastPavingRear = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.22, 17.2), graniteDarkMat);
  eastPavingRear.position.set(14.2, 1.48, -4.0);
  eastPavingRear.receiveShadow = true;
  root.add(eastPavingRear);

  const eastSnowRear = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.05, 16.6), snowRoofMat);
  eastSnowRear.position.set(14.2, 1.62, -4.0);
  snowMeshes.push(eastSnowRear);
  root.add(eastSnowRear);

  // Outer East soil embankment behind the cutaway chamber (X in [+14.8, +18.4], Z in [+4.4, +12.5])
  const eastOuterFlank = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.92, 8.1), graniteMat);
  eastOuterFlank.position.set(16.6, -0.52, 8.45);
  eastOuterFlank.castShadow = true;
  eastOuterFlank.receiveShadow = true;
  root.add(eastOuterFlank);

  const eastOuterPaving = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 8.2), graniteDarkMat);
  eastOuterPaving.position.set(16.6, 1.48, 8.45);
  eastOuterPaving.receiveShadow = true;
  root.add(eastOuterPaving);

  // --- HERO STRUCTURAL CUTAWAY CHAMBER: STEPPED GRANITE ABUTMENT + SUBMERGED PINE TIMBER PILINGS ---
  // Positioned right at the East Bridge Abutment's south flank (X in [+9.6, +14.8], Z in [+4.4, +12.4])
  // So it is clearly visible in Hero 3/4 view AND crystal-clear in Explode CAD view!
  const cutawayGroup = new THREE.Group();
  root.add(cutawayGroup);

  // Back cutaway soil strata wall inside the pocket
  const strataBack = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.6, 0.35), soilMat);
  strataBack.position.set(12.2, -1.65, 4.55);
  cutawayGroup.add(strataBack);

  const strataFloor = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.32, 8.0), soilMat);
  strataFloor.position.set(12.2, -3.35, 8.45);
  cutawayGroup.add(strataFloor);

  // Thin brushed-brass museum architectural cutaway framing trim around the cutaway pocket
  const trimBarV = new THREE.Mesh(new THREE.BoxGeometry(0.09, 4.9, 0.09), brassMat);
  trimBarV.position.set(14.8, -0.95, 12.42);
  const trimBarH = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.09, 0.09), brassMat);
  trimBarH.position.set(12.2, -3.45, 12.42);
  cutawayGroup.add(trimBarV, trimBarH);

  // Stepped Song Granite Bridge Abutment Courses (石砌桥台) directly taking the East arch thrust!
  const stepSpecs: Array<{ x: number; y: number; w: number; h: number; zLen: number; zCenter: number }> = [
    { x: 11.4, y: 1.15, w: 3.1, h: 0.68, zLen: 5.8, zCenter: 2.2 }, // Top skewback block under bridge
    { x: 11.8, y: 0.45, w: 3.8, h: 0.72, zLen: 6.4, zCenter: 2.6 }, // Mid stepped course
    { x: 12.1, y: -0.25, w: 4.4, h: 0.70, zLen: 7.4, zCenter: 3.6 }, // Lower broad footing
    { x: 12.2, y: 0.85, w: 3.4, h: 0.65, zLen: 3.2, zCenter: 6.5 }, // Exposed cutaway granite step face
    { x: 12.3, y: 0.15, w: 4.1, h: 0.72, zLen: 3.8, zCenter: 7.0 }, // Lower exposed cutaway stone step
  ];
  for (const st of stepSpecs) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(st.w, st.h, st.zLen), graniteMat);
    block.position.set(st.x, st.y, st.zCenter);
    block.castShadow = true;
    block.receiveShadow = true;
    cutawayGroup.add(block);
  }

  // Horizontal Timber Grillage Sleeper Beams (卧木排架) sandwiched directly beneath the granite footing!
  for (const gz of [5.4, 6.6, 7.8, 9.0]) {
    const sleeper = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 0.28), cedarMat);
    sleeper.position.set(12.1, -0.35, gz);
    sleeper.castShadow = true;
    cutawayGroup.add(sleeper);
  }
  for (const gx of [10.4, 11.5, 12.6, 13.7]) {
    const longBeam = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 4.4), walnutMat);
    longBeam.position.set(gx, -0.58, 7.2);
    cutawayGroup.add(longBeam);
  }

  // Driven Submerged Song Pine Timber Pilings (水下松木桩基础) — 4 columns x 4 rows driven deep into silt!
  const pilingXs = [10.4, 11.5, 12.6, 13.7];
  const pilingZs = [5.4, 6.6, 7.8, 9.0];
  for (const px of pilingXs) {
    for (const pz of pilingZs) {
      // Main cylindrical pine log shaft
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 2.35, 10), pilingWoodMat);
      log.position.set(px, -1.85, pz);
      log.castShadow = true;
      log.receiveShadow = true;
      cutawayGroup.add(log);

      // Tapered driven tip penetrating riverbed silt
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 10), walnutMat);
      tip.rotation.x = Math.PI;
      tip.position.set(px, -3.22, pz);
      cutawayGroup.add(tip);
    }
  }

  // Translucent cutaway soil-strata front cap that slides gently open during Explode mode
  const cutawayCapGroup = new THREE.Group();
  root.add(cutawayCapGroup);
  const frontStrataPanel = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 1.35, 0.14),
    new THREE.MeshStandardMaterial({
      map: textures.soilStrata,
      color: '#6b5e4e',
      transparent: true,
      opacity: 0.48,
      roughness: 0.9,
    })
  );
  frontStrataPanel.position.set(12.2, -2.65, 10.6);
  cutawayCapGroup.add(frontStrataPanel);

  // Matching front-face exposed West Bank piling cross-section strip at Z = +12.52
  for (let i = 0; i < 4; i++) {
    const wx = -10.6 - i * 1.15;
    const wPile = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 2.25, 8), pilingWoodMat);
    wPile.position.set(wx, -1.75, 12.42);
    root.add(wPile);
  }

  // Sloping stone bridge approach ramps connecting embankments (Y=1.55) to bridge ends (X=+-10.2, Y=1.68)
  for (const side of [-1, 1]) {
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.36, 5.7), graniteDarkMat);
    ramp.position.set(side * 11.4, 1.56, 1.8);
    ramp.rotation.z = side * -0.04;
    ramp.receiveShadow = true;
    root.add(ramp);

    // Carved stone steps flanking the approach
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 5.65), graniteMat);
      step.position.set(side * (12.8 + s * 0.45), 1.62 - s * 0.08, 1.8);
      root.add(step);
    }
  }

  // Carved Granite Riverside Balustrade Posts & Rails along front West Bank
  for (let z = 5.4; z <= 11.4; z += 1.5) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.86, 0.24), graniteMat);
    post.position.set(-10.25, 1.98, z);
    post.castShadow = true;
    root.add(post);
  }
  const westRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 6.2), graniteMat);
  westRail.position.set(-10.25, 2.26, 8.4);
  root.add(westRail);

  // =========================================================================
  // 3. SONG WATERSIDE TEAHOUSE & WINE SHOP (十千脚店 / 临水茶坊) — WEST BANK
  // Positioned at X = -13.6, Z = -6.8 with timber-stilt veranda projecting over water to X = -9.5!
  // =========================================================================
  const teahouse = new THREE.Group();
  teahouse.position.set(-13.6, 1.58, -6.8);
  root.add(teahouse);

  // Overhanging waterside wooden veranda deck (临水木廊) extending toward canal (+X)
  const verandaDeck = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.18, 7.6), cedarMat);
  verandaDeck.position.set(0.95, 0.08, 0);
  verandaDeck.castShadow = true;
  verandaDeck.receiveShadow = true;
  teahouse.add(verandaDeck);

  // Submerged wooden stilt pilings supporting the overhanging waterside veranda
  for (const sz of [-3.3, -1.1, 1.1, 3.3]) {
    const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 4.1, 8), walnutMat);
    stilt.position.set(3.85, -1.95, sz);
    stilt.castShadow = true;
    teahouse.add(stilt);
    // Diagonal knee brace
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 0.12), walnutMat);
    brace.position.set(3.45, -0.45, sz);
    brace.rotation.z = -0.58;
    teahouse.add(brace);
  }

  // Ground-floor Song timber posts & recessed candlelit 3D tea-room interior!
  const gHeight = 2.65;
  const colXs = [-1.85, 0.45, 2.65];
  const colZs = [-3.3, -1.1, 1.1, 3.3];
  for (const cx of colXs) {
    for (const cz of colZs) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, gHeight, 8), walnutMat);
      col.position.set(cx, gHeight * 0.5 + 0.12, cz);
      col.castShadow = true;
      teahouse.add(col);
    }
  }

  // Back & side plaster walls leaving the canal-facing (+X) front open with folded lattice doors!
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, gHeight, 6.7), plasterMat);
  backWall.position.set(-1.85, gHeight * 0.5 + 0.12, 0);
  teahouse.add(backWall);

  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(4.4, gHeight, 0.20), plasterMat);
    sideWall.position.set(0.4, gHeight * 0.5 + 0.12, side * 3.3);
    teahouse.add(sideWall);
  }

  // Recessed warm candlelit 3D tea interior (tables, stools, glowing back ink-screen)
  const interiorBackGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 2.2),
    warmWindowMat
  );
  interiorBackGlow.rotation.y = Math.PI * 0.5;
  interiorBackGlow.position.set(-1.68, 1.38, 0);
  teahouse.add(interiorBackGlow);

  // 3D Tea tables & stools inside ground-floor tea room
  for (const tz of [-1.7, 0.2, 1.9]) {
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.58, 0.85), walnutMat);
    tbl.position.set(0.85, 0.45, tz);
    teahouse.add(tbl);
    // Warm celadon teapot on table
    const pot = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#7a9488', roughness: 0.35 })
    );
    pot.position.set(0.85, 0.82, tz);
    teahouse.add(pot);
    for (const sx of [0.15, 1.55]) {
      const stool = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.32), cedarMat);
      stool.position.set(sx, 0.34, tz);
      teahouse.add(stool);
    }
  }

  // Folded Song wooden lattice doors (格子门) framing the waterside tea veranda
  for (const dz of [-2.45, 2.45]) {
    const latticeDoor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.25, 1.55), warmWindowMat);
    latticeDoor.position.set(2.58, 1.32, dz);
    teahouse.add(latticeDoor);
  }

  // Waterside veranda low vermilion-and-cedar railings
  const vRailZ = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, 7.2), vermilionMat);
  vRailZ.position.set(3.92, 0.88, 0);
  teahouse.add(vRailZ);
  for (let rz = -3.3; rz <= 3.31; rz += 1.1) {
    const vp = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.82, 0.10), walnutMat);
    vp.position.set(3.92, 0.54, rz);
    teahouse.add(vp);
  }

  // First-floor overhanging eave skirt (腰檐)
  const lowerEave = createCurvedRoofSlope(8.4, 2.4, 0.65, roofTileMat, roofRidgeMat, snowRoofMat, snowMeshes);
  lowerEave.rotation.y = Math.PI * 0.5;
  lowerEave.position.set(3.15, 2.68, 0);
  teahouse.add(lowerEave);

  // Second story (二层雅座) timber frame, balcony & glowing oiled-paper windows
  const uBaseY = 2.85;
  const uHeight = 2.25;
  const upperBox = new THREE.Mesh(new THREE.BoxGeometry(4.1, uHeight, 5.9), plasterMat);
  upperBox.position.set(0.35, uBaseY + uHeight * 0.5, 0);
  upperBox.castShadow = true;
  upperBox.receiveShadow = true;
  teahouse.add(upperBox);

  // Glowing Song lattice windows on canal-facing (+X) & bridge-facing (+Z) facades
  for (const wz of [-1.85, 0, 1.85]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.48, 1.32), warmWindowMat);
    win.position.set(2.42, uBaseY + 1.18, wz);
    teahouse.add(win);
  }
  for (const wx of [-0.65, 1.15]) {
    const winS = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.42, 0.12), warmWindowMat);
    winS.position.set(wx, uBaseY + 1.18, 2.98);
    teahouse.add(winS);
  }

  // Second-story cantilevered balcony & vermilion railing (平座栏杆)
  const balcony = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.14, 7.1), cedarMat);
  balcony.position.set(0.65, uBaseY, 0);
  teahouse.add(balcony);

  const bRailFront = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 7.0), vermilionMat);
  bRailFront.position.set(3.32, uBaseY + 0.72, 0);
  teahouse.add(bRailFront);

  // Authentic Song eaves bracket blocks (斗拱) under upper roof
  for (let bz = -2.7; bz <= 2.71; bz += 0.9) {
    const dougong = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.24), cedarMat);
    dougong.position.set(2.52, uBaseY + uHeight - 0.08, bz);
    teahouse.add(dougong);
  }

  // Upper crowning Song 歇山顶 celadon ribbed-tile roof
  const upperRoof = createCurvedRoofSlope(8.6, 6.9, 2.05, roofTileMat, roofRidgeMat, snowRoofMat, snowMeshes);
  upperRoof.rotation.y = Math.PI * 0.5;
  upperRoof.position.set(0.45, uBaseY + uHeight + 0.05, 0);
  teahouse.add(upperRoof);

  // Hanging silk palace lanterns along waterside veranda + warm point light!
  for (const lz of [-2.2, 0, 2.2]) {
    const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.38, 6), warmLanternMat);
    lan.position.set(3.75, 2.32, lz);
    teahouse.add(lan);
    const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.10, 6), walnutMat);
    lCap.position.set(3.75, 2.55, lz);
    teahouse.add(lCap);
  }
  const teahouseLight = new THREE.PointLight('#ffaa4e', 4.5, 16.0, 1.5);
  teahouseLight.position.set(3.4, 2.2, 0.4);
  teahouse.add(teahouseLight);
  lanternLights.push(teahouseLight);

  // Tall bamboo pole & GLSL wind-swaying Song wine banner ("十千脚店")
  const bannerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 7.6, 8), cedarMat);
  bannerPole.position.set(3.65, 3.85, 3.55);
  bannerPole.rotation.z = -0.14;
  teahouse.add(bannerPole);

  const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.25, 6), cedarMat);
  crossBar.rotation.z = Math.PI * 0.5;
  crossBar.position.set(4.55, 7.25, 3.55);
  teahouse.add(crossBar);

  const bannerMaterial = createBannerMaterial(textures.wineBanner);
  const bannerGeo = new THREE.PlaneGeometry(1.15, 2.45, 8, 16);
  const bannerMesh = new THREE.Mesh(bannerGeo, bannerMaterial);
  bannerMesh.position.set(4.62, 6.02, 3.55);
  teahouse.add(bannerMesh);

  // Moored wooden Song sampan (乌篷小舟) bobbing quietly at the teahouse jetty!
  const sampan = new THREE.Group();
  sampan.position.set(-8.3, 0.06, -5.8);
  sampan.rotation.y = 0.22;
  root.add(sampan);

  const sHull = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.36, 3.4), walnutMat);
  sHull.scale.set(0.92, 1.0, 1.0);
  sampan.add(sHull);
  const sCanopy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.56, 1.65, 12, 1, true, -Math.PI * 0.45, Math.PI * 0.9),
    new THREE.MeshStandardMaterial({ map: textures.bambooRoof, color: '#6b5e4c', side: THREE.DoubleSide })
  );
  sCanopy.rotation.z = Math.PI * 0.5;
  sCanopy.rotation.y = Math.PI * 0.5;
  sCanopy.position.set(0, 0.22, 0.1);
  sampan.add(sCanopy);
  const sLantern = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), warmLanternMat);
  sLantern.position.set(0, 0.48, -1.42);
  sampan.add(sLantern);

  // =========================================================================
  // 4. WEST LAKE HEXAGONAL PAVILION (西湖烟雨亭) & ZIGZAG WALKWAY — EAST BANK
  // =========================================================================
  const pavilion = new THREE.Group();
  pavilion.position.set(13.6, 1.58, -7.2);
  root.add(pavilion);

  // Raised hexagonal granite platform
  const pavBase = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 3.05, 0.52, 6), graniteMat);
  pavBase.position.y = 0.26;
  pavBase.castShadow = true;
  pavBase.receiveShadow = true;
  pavilion.add(pavBase);

  // 6 slender Song cedar columns & vermilion bench railings (美人靠)
  const pavR = 2.25;
  const pavH = 2.75;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * pavR;
    const cz = Math.sin(a) * pavR;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, pavH, 8), cedarMat);
    col.position.set(cx, 0.52 + pavH * 0.5, cz);
    col.castShadow = true;
    pavilion.add(col);

    // Connect adjacent columns with Song bench railings (skip entrance bay i=2)
    if (i !== 2) {
      const aNext = ((i + 1) / 6) * Math.PI * 2;
      const mx = (cx + Math.cos(aNext) * pavR) * 0.5;
      const mz = (cz + Math.sin(aNext) * pavR) * 0.5;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(pavR * 0.96, 0.56, 0.10), vermilionMat);
      rail.position.set(mx, 0.88, mz);
      rail.rotation.y = -((a + aNext) * 0.5) + Math.PI * 0.5;
      pavilion.add(rail);
    }
  }

  // Graceful hexagonal upturned Song pavilion roof (六角攒尖顶)
  const pavRoofGeo = new THREE.ConeGeometry(3.65, 1.95, 6, 6);
  const rPos = pavRoofGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const y = rPos.getY(i);
    const z = rPos.getZ(i);
    const r = Math.hypot(x, z);
    // Concave Song sweep + gentle upturned hexagonal eave tips
    const t = Math.max(0, Math.min(1, (y + 0.975) / 1.95));
    const concaveY = -0.975 + 1.95 * Math.pow(t, 1.48) + (1 - t) * Math.pow(r / 3.65, 2.2) * 0.28;
    rPos.setY(i, concaveY);
  }
  pavRoofGeo.computeVertexNormals();
  const pavRoof = new THREE.Mesh(pavRoofGeo, roofTileMat);
  pavRoof.position.y = 0.52 + pavH + 0.85;
  pavRoof.castShadow = true;
  pavRoof.receiveShadow = true;
  pavilion.add(pavRoof);

  const pavSnowRoof = new THREE.Mesh(pavRoofGeo.clone(), snowRoofMat);
  pavSnowRoof.position.y = pavRoof.position.y + 0.05;
  snowMeshes.push(pavSnowRoof);
  pavilion.add(pavSnowRoof);

  // Bronze lotus roof finial (宝顶)
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), brassMat);
  finial.scale.set(1, 1.55, 1);
  finial.position.y = 0.52 + pavH + 1.98;
  pavilion.add(finial);

  // Hanging silk lantern inside hexagonal pavilion
  const pavLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.44, 6), warmLanternMat);
  pavLantern.position.set(0, 2.72, 0);
  pavilion.add(pavLantern);

  const pavLight = new THREE.PointLight('#ffaa52', 3.4, 14.0, 1.5);
  pavLight.position.set(0, 2.55, 0);
  pavilion.add(pavLight);
  lanternLights.push(pavLight);

  // Zigzag wooden walkway (九曲木桥) curving out over the East lotus cove!
  const zigSegs: Array<{ x1: number; z1: number; x2: number; z2: number }> = [
    { x1: 11.4, z1: -5.2, x2: 8.8, z2: -6.2 },
    { x1: 8.8, z1: -6.2, x2: 8.2, z2: -9.4 },
    { x1: 8.2, z1: -9.4, x2: 10.6, z2: -10.4 },
  ];
  for (const seg of zigSegs) {
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, len + 0.15), cedarMat);
    deck.position.set((seg.x1 + seg.x2) * 0.5, 0.58, (seg.z1 + seg.z2) * 0.5);
    deck.rotation.y = angle;
    deck.castShadow = true;
    deck.receiveShadow = true;
    root.add(deck);

    // Wooden stilts into lotus pond
    for (const end of [0.15, 0.85]) {
      const px = seg.x1 + dx * end;
      const pz = seg.z1 + dz * end;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.9, 6), walnutMat);
      post.position.set(px, -0.88, pz);
      root.add(post);
    }
  }

  // =========================================================================
  // 5. SONG RIVERSIDE MARKET AWNING, STONE STELE & GARDEN LANTERNS
  // =========================================================================
  // South-West riverside market pavilion stall (虹桥西市)
  const marketStall = new THREE.Group();
  marketStall.position.set(-14.2, 1.58, 7.8);
  root.add(marketStall);

  for (const sx of [-1.6, 1.6]) {
    for (const sz of [-1.3, 1.3]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.35, 6), walnutMat);
      post.position.set(sx, 1.18, sz);
      post.castShadow = true;
      marketStall.add(post);
    }
  }
  const stallRoof = createCurvedRoofSlope(4.2, 3.5, 0.95, roofTileMat, roofRidgeMat, snowRoofMat, snowMeshes);
  stallRoof.position.y = 2.35;
  marketStall.add(stallRoof);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.72, 0.85), cedarMat);
  counter.position.set(0, 0.36, 0.5);
  marketStall.add(counter);

  const stallLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.32, 6), warmLanternMat);
  stallLantern.position.set(1.35, 2.02, 0.95);
  marketStall.add(stallLantern);

  // East Bank Song Carved Stone Bridge Stele (虹桥碑)
  const stele = new THREE.Group();
  stele.position.set(15.6, 1.58, 5.4);
  root.add(stele);
  const steleBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.34, 0.72), graniteDarkMat);
  steleBase.position.y = 0.17;
  const steleBody = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.85, 0.24), graniteMat);
  steleBody.position.y = 1.24;
  steleBody.castShadow = true;
  const steleCap = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.32, 0.42), graniteDarkMat);
  steleCap.position.y = 2.28;
  stele.add(steleBase, steleBody, steleCap);

  // Carved Stone Garden Lanterns (石灯笼) along West & East embankments
  const stoneLanternCoords: Array<[number, number]> = [
    [-11.2, -1.8], [-11.2, 5.8], [11.2, -1.8], [14.8, -2.5],
  ];
  for (const [lx, lz] of stoneLanternCoords) {
    const sl = new THREE.Group();
    sl.position.set(lx, 1.58, lz);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.95, 6), graniteMat);
    ped.position.y = 0.48;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 6), warmLanternMat);
    core.position.y = 1.08;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.24, 6), graniteDarkMat);
    cap.position.y = 1.32;
    sl.add(ped, core, cap);
    root.add(sl);
  }

  // =========================================================================
  // PER-FRAME UPDATE
  // =========================================================================
  function update(
    time: number,
    explodeProgress: number,
    snowAmount: number,
    lanternStrength: number,
    windStrength: number
  ) {
    bannerMaterial.uniforms.uTime.value = time;
    bannerMaterial.uniforms.uWindStrength.value = windStrength;

    // Gentle bobbing of moored sampan at the teahouse jetty
    sampan.position.y = 0.06 + Math.sin(time * 1.7 + 1.2) * 0.025;
    sampan.rotation.z = Math.sin(time * 1.3) * 0.028;

    // Slide front cutaway strata cap gently outward during Explode mode
    const ease = explodeProgress * explodeProgress * (3 - 2 * explodeProgress);
    cutawayCapGroup.position.z = ease * 1.35;

    // Snow dusting visibility on ceramic roofs & banks
    snowRoofMat.opacity = snowAmount * 0.88;
    const showSnow = snowAmount > 0.02;
    for (const sm of snowMeshes) {
      sm.visible = showSnow;
    }

    // Warm Song lantern & candlelit window intensity
    warmWindowMat.emissiveIntensity = 0.22 + lanternStrength * 1.25;
    warmLanternMat.emissiveIntensity = 0.35 + lanternStrength * 1.45;
    teahouseLight.intensity = lanternStrength * 4.6;
    pavLight.intensity = lanternStrength * 3.4;
  }

  return {
    root,
    windowMaterials,
    lanternLights,
    snowMeshes,
    bannerMaterial,
    cutawayCapGroup,
    update,
  };
}
