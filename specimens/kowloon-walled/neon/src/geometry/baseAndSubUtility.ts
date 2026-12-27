import * as THREE from 'three';
import { createQingGraniteTexture, createPlinthPlaqueTexture } from '../textures';
import { createDrainWaterMaterial } from '../shaders';

export interface BaseAndSubUtilityResult {
  plinthGroup: THREE.Group;
  subUtilityGroup: THREE.Group;
  drainWaterMat: THREE.ShaderMaterial;
}

export function buildBaseAndSubUtility(): BaseAndSubUtilityResult {
  const plinthGroup = new THREE.Group();
  plinthGroup.name = 'MuseumPlinth';

  const subUtilityGroup = new THREE.Group();
  subUtilityGroup.name = 'SubUtilityCutaway';

  // --- 1. Obsidian & Brushed Brass Museum Exhibition Plinth ---
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: '#11141a',
    roughness: 0.38,
    metalness: 0.25,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#c2984e',
    roughness: 0.32,
    metalness: 0.82,
  });
  const darkBrassMat = new THREE.MeshStandardMaterial({
    color: '#6e542a',
    roughness: 0.42,
    metalness: 0.72,
  });

  // Main stepped obsidian pedestal
  const lowerPlinth = new THREE.Mesh(new THREE.BoxGeometry(23.4, 0.72, 23.4), obsidianMat);
  lowerPlinth.position.set(0, -3.56, 0);
  lowerPlinth.receiveShadow = true;
  plinthGroup.add(lowerPlinth);

  const upperPlinth = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.42, 22.2), obsidianMat);
  upperPlinth.position.set(0, -3.02, 0);
  upperPlinth.receiveShadow = true;
  plinthGroup.add(upperPlinth);

  // Brushed brass perimeter trim band around plinth collar
  const trimThickness = 0.08;
  const trimSpan = 22.36;
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(trimSpan, 0.12, trimThickness), brassMat);
  frontTrim.position.set(0, -2.82, trimSpan * 0.5);
  const backTrim = frontTrim.clone();
  backTrim.position.z = -trimSpan * 0.5;
  const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(trimThickness, 0.12, trimSpan), brassMat);
  leftTrim.position.set(-trimSpan * 0.5, -2.82, 0);
  const rightTrim = leftTrim.clone();
  rightTrim.position.x = trimSpan * 0.5;
  plinthGroup.add(frontTrim, backTrim, leftTrim, rightTrim);

  // Brass Museum Exhibition Plaque centered on front plinth face
  const plaqueTex = createPlinthPlaqueTexture();
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: plaqueTex,
    roughness: 0.36,
    metalness: 0.65,
  });
  const plaqueMesh = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.82, 0.08), plaqueMat);
  plaqueMesh.position.set(0, -3.44, 11.74);
  plinthGroup.add(plaqueMesh);

  // --- 2. Subterranean Cutaway Chamber (TIER -1: y = -2.80 to -0.08) ---
  const soilDarkMat = new THREE.MeshStandardMaterial({
    color: '#1b1917',
    roughness: 0.92,
    metalness: 0.05,
  });
  const concreteCutMat = new THREE.MeshStandardMaterial({
    color: '#3b3c3a',
    roughness: 0.88,
    metalness: 0.05,
  });
  const rustPipeMat = new THREE.MeshStandardMaterial({
    color: '#6e3d28',
    roughness: 0.72,
    metalness: 0.45,
  });
  const castIronMat = new THREE.MeshStandardMaterial({
    color: '#2c3036',
    roughness: 0.58,
    metalness: 0.65,
  });
  const pvcPipeMat = new THREE.MeshStandardMaterial({
    color: '#6b757d',
    roughness: 0.48,
    metalness: 0.12,
  });
  const copperPipeMat = new THREE.MeshStandardMaterial({
    color: '#467364',
    roughness: 0.46,
    metalness: 0.58,
  });
  const valveRedMat = new THREE.MeshStandardMaterial({
    color: '#a82c24',
    roughness: 0.42,
    metalness: 0.35,
  });

  // Floor of subterranean cutaway chamber
  const subFloor = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.18, 20.6), soilDarkMat);
  subFloor.position.set(0, -2.72, 0);
  subFloor.receiveShadow = true;
  subUtilityGroup.add(subFloor);

  // Back-left structural earth cutaway core (leaving front +Z and right +X cleanly exposed)
  const coreEarth = new THREE.Mesh(new THREE.BoxGeometry(15.6, 2.52, 14.4), soilDarkMat);
  coreEarth.position.set(-2.2, -1.42, -2.6);
  subUtilityGroup.add(coreEarth);

  // Cutaway concrete ceiling soffit slab beneath ground alley
  const streetSoffit = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.24, 20.6), concreteCutMat);
  streetSoffit.position.set(0, -0.14, 0);
  subUtilityGroup.add(streetSoffit);

  // --- 3. Qing-Dynasty 1847 Kowloon Walled City Granite Fortress Remnant Wall ---
  const graniteTex = createQingGraniteTexture();
  graniteTex.repeat.set(3, 1.4);
  const graniteMat = new THREE.MeshStandardMaterial({
    map: graniteTex,
    roughness: 0.86,
    metalness: 0.06,
  });

  // Main stepped Qing stone fortress wall running along front-left cutaway (x: -9.6 to -0.8, z: 7.4 to 9.4)
  const qingWallBase = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.15, 1.75), graniteMat);
  qingWallBase.position.set(-5.2, -1.56, 8.2);
  qingWallBase.castShadow = true;
  qingWallBase.receiveShadow = true;
  subUtilityGroup.add(qingWallBase);

  // Stepped battered granite stone blocks protruding organically for archaeological authenticity
  const blockSpecs: Array<[number, number, number, number, number, number]> = [
    [-8.6, -2.25, 9.25, 1.8, 0.72, 0.65],
    [-6.6, -2.25, 9.28, 1.9, 0.74, 0.68],
    [-4.5, -2.22, 9.24, 1.9, 0.78, 0.62],
    [-2.4, -2.28, 9.20, 1.7, 0.68, 0.60],
    [-7.6, -1.50, 9.12, 2.1, 0.70, 0.45],
    [-5.1, -1.48, 9.10, 2.3, 0.72, 0.48],
    [-2.7, -1.52, 9.08, 1.8, 0.66, 0.42],
    [-6.3, -0.78, 8.95, 2.8, 0.65, 0.42],
    [-3.3, -0.82, 8.92, 2.4, 0.62, 0.40],
  ];
  for (const [bx, by, bz, bw, bh, bd] of blockSpecs) {
    const blk = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), graniteMat);
    blk.position.set(bx, by, bz);
    subUtilityGroup.add(blk);
  }

  // Secondary Qing stone corner pier visible along right cutaway face
  const qingRightPier = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.0, 4.6), graniteMat);
  qingRightPier.position.set(8.6, -1.62, -6.2);
  subUtilityGroup.add(qingRightPier);

  // --- 4. Concrete Foundation Pile Columns ---
  const pilePositions: Array<[number, number]> = [
    [-8.8, 5.2], [-4.2, 5.8], [0.6, 5.6], [4.8, 5.8], [8.8, 5.4],
    [8.8, 1.2], [8.8, -2.8], [5.4, 8.8], [1.4, 8.8],
  ];
  for (const [px, pz] of pilePositions) {
    const pile = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.48, 0.68), concreteCutMat);
    pile.position.set(px, -1.44, pz);
    subUtilityGroup.add(pile);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.28, 0.96), concreteCutMat);
    cap.position.set(px, -0.34, pz);
    subUtilityGroup.add(cap);
  }

  // --- 5. Subterranean Storm Drainage Channel & Flowing Runoff Water ---
  const drainTroughWallL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.05, 8.8), concreteCutMat);
  drainTroughWallL.position.set(-0.78, -2.12, 5.4);
  const drainTroughWallR = drainTroughWallL.clone();
  drainTroughWallR.position.x = 0.78;
  subUtilityGroup.add(drainTroughWallL, drainTroughWallR);

  const drainWaterMat = createDrainWaterMaterial();
  const drainWater = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 8.8), drainWaterMat);
  drainWater.rotation.x = -Math.PI / 2;
  drainWater.position.set(0, -2.18, 5.4);
  subUtilityGroup.add(drainWater);

  // Rusted storm grille bars at cutaway mouth of drain
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.82, 0.05), rustPipeMat);
    bar.position.set(i * 0.24, -2.18, 9.75);
    subUtilityGroup.add(bar);
  }

  // --- 6. Chaotic Municipal Water Mains & Illegal Tap-Off Pipe Network ---
  const addCurvedPipe = (pts: Array<[number, number, number]>, radius: number, mat: THREE.Material) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const geo = new THREE.TubeGeometry(curve, 22, radius, 10, false);
    const mesh = new THREE.Mesh(geo, mat);
    subUtilityGroup.add(mesh);
  };

  // Primary horizontal municipal water mains along front (+Z) & right (+X) cutaway bays
  addCurvedPipe([[-9.8, -0.85, 6.8], [-3.2, -0.88, 7.1], [2.4, -0.82, 7.3], [7.8, -0.86, 7.2], [9.5, -0.86, 6.2]], 0.22, castIronMat);
  addCurvedPipe([[-9.6, -1.55, 6.4], [-1.8, -1.52, 6.9], [3.6, -1.58, 7.6], [8.6, -1.54, 7.5], [9.4, -1.54, 2.2]], 0.18, rustPipeMat);
  addCurvedPipe([[8.4, -0.95, 9.2], [8.5, -0.92, 4.2], [8.3, -1.05, -0.8], [8.5, -0.98, -7.8]], 0.20, castIronMat);
  addCurvedPipe([[7.8, -1.75, 9.0], [7.9, -1.68, 3.6], [7.8, -1.72, -2.5], [7.9, -1.70, -8.5]], 0.16, pvcPipeMat);

  // Bolted flange collars & red gate valve handwheels along the exposed front mains
  const flangeSpots: Array<[number, number, number]> = [
    [-0.4, -0.84, 7.22], [3.2, -0.83, 7.28], [6.4, -0.85, 7.22],
    [1.8, -1.55, 7.35], [5.8, -1.56, 7.56],
  ];
  for (const [fx, fy, fz] of flangeSpots) {
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 12), darkBrassMat);
    flange.rotation.z = Math.PI / 2;
    flange.position.set(fx, fy, fz);
    subUtilityGroup.add(flange);

    // Valve stem + red wheel
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 8), brassMat);
    stem.position.set(fx, fy + 0.22, fz + 0.16);
    stem.rotation.x = Math.PI * 0.35;
    subUtilityGroup.add(stem);

    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 8, 14), valveRedMat);
    wheel.position.set(fx, fy + 0.34, fz + 0.32);
    subUtilityGroup.add(wheel);
  }

  // Illegal spiderweb booster tap-off pipes branching upward into the towers
  const tapOffCurves: Array<{ pts: Array<[number, number, number]>; r: number; mat: THREE.Material }> = [
    { pts: [[1.6, -1.55, 7.3], [1.9, -1.25, 8.3], [2.4, -0.65, 8.6], [2.4, -0.10, 8.5]], r: 0.085, mat: copperPipeMat },
    { pts: [[2.9, -0.83, 7.3], [3.5, -1.10, 8.5], [4.2, -0.58, 8.7], [4.3, -0.10, 8.4]], r: 0.075, mat: copperPipeMat },
    { pts: [[4.4, -1.56, 7.5], [5.0, -1.95, 8.6], [6.2, -1.15, 8.8], [6.4, -0.12, 8.5]], r: 0.095, mat: pvcPipeMat },
    { pts: [[6.8, -0.86, 7.2], [7.4, -1.40, 8.4], [8.2, -0.70, 8.6], [8.3, -0.10, 8.2]], r: 0.08, mat: rustPipeMat },
    { pts: [[-1.6, -1.52, 6.9], [-1.1, -1.10, 8.0], [-1.8, -0.55, 8.3], [-2.0, -0.12, 8.0]], r: 0.075, mat: copperPipeMat },
    { pts: [[8.5, -0.92, 4.2], [9.1, -1.22, 3.4], [9.0, -0.55, 2.8], [8.7, -0.12, 2.7]], r: 0.085, mat: copperPipeMat },
    { pts: [[7.9, -1.68, 2.2], [8.9, -2.05, 1.4], [9.1, -1.10, 0.6], [8.8, -0.12, 0.5]], r: 0.09, mat: pvcPipeMat },
    { pts: [[8.4, -1.05, -1.8], [9.1, -1.55, -2.6], [8.9, -0.65, -3.5], [8.6, -0.12, -3.6]], r: 0.08, mat: rustPipeMat },
    { pts: [[3.6, -2.30, 8.8], [4.8, -2.25, 8.9], [6.4, -2.10, 8.7], [7.8, -1.72, 8.2]], r: 0.11, mat: pvcPipeMat },
    { pts: [[1.2, -2.28, 8.5], [2.4, -2.20, 9.0], [3.1, -1.45, 9.0], [3.1, -0.12, 8.8]], r: 0.07, mat: rustPipeMat },
  ];
  for (const cfg of tapOffCurves) {
    addCurvedPipe(cfg.pts, cfg.r, cfg.mat);
  }

  // --- 7. Clean Museum Acrylic Cutaway Framing (Chrome Metal-Safe: transmission 0, depthWrite false) ---
  const acrylicMat = new THREE.MeshStandardMaterial({
    color: '#88b8c8',
    transparent: true,
    opacity: 0.11,
    roughness: 0.12,
    metalness: 0.1,
    depthWrite: false,
  });
  const frontAcrylic = new THREE.Mesh(new THREE.PlaneGeometry(20.6, 2.55), acrylicMat);
  frontAcrylic.position.set(0, -1.42, 10.32);
  const rightAcrylic = new THREE.Mesh(new THREE.PlaneGeometry(20.6, 2.55), acrylicMat);
  rightAcrylic.rotation.y = Math.PI / 2;
  rightAcrylic.position.set(10.32, -1.42, 0);
  const leftAcrylic = new THREE.Mesh(new THREE.PlaneGeometry(20.6, 2.55), acrylicMat);
  leftAcrylic.rotation.y = -Math.PI / 2;
  leftAcrylic.position.set(-10.32, -1.42, 0);
  subUtilityGroup.add(frontAcrylic, rightAcrylic, leftAcrylic);

  // Delicate brass corner posts framing the subterranean cutaway vitrine
  const cornerCoords: Array<[number, number]> = [
    [-10.34, 10.34], [10.34, 10.34], [10.34, -10.34], [-10.34, -10.34],
  ];
  for (const [cx, cz] of cornerCoords) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.66, 0.11), brassMat);
    post.position.set(cx, -1.42, cz);
    subUtilityGroup.add(post);
  }

  // Subtle warm museum showcase light strip + internal cutaway illumination for Qing wall & pipe matrix
  const soffitLightBar = new THREE.Mesh(
    new THREE.BoxGeometry(16.0, 0.04, 0.06),
    new THREE.MeshBasicMaterial({ color: '#c89e5a' })
  );
  soffitLightBar.position.set(0, -0.28, 10.12);
  subUtilityGroup.add(soffitLightBar);

  const subLightLeft = new THREE.PointLight('#e2ae64', 4.2, 13.5, 1.5);
  subLightLeft.position.set(-4.5, -1.1, 10.6);
  const subLightRight = new THREE.PointLight('#68c4d4', 3.8, 13.5, 1.5);
  subLightRight.position.set(5.4, -1.1, 10.4);
  const subLightEast = new THREE.PointLight('#d89c58', 3.6, 13.0, 1.5);
  subLightEast.position.set(10.6, -1.1, 1.8);
  subUtilityGroup.add(subLightLeft, subLightRight, subLightEast);

  return { plinthGroup, subUtilityGroup, drainWaterMat };
}
