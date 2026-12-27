import * as THREE from 'three';
import type { MaterialLibrary } from '../materials';
import type { ProceduralTextureSet } from '../textures';
import type { ExplodeEntry } from '../types';
import { createTaperedTubeGeometry } from './sacredTree';

function buildMuseumStand(
  mats: MaterialLibrary,
  plaqueTex: THREE.CanvasTexture,
  standHeight = 1.06
): THREE.Group {
  const stand = new THREE.Group();

  // Heavy obsidian pedestal block
  const baseSlab = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.08, 0.50),
    mats.obsidianPlinth
  );
  baseSlab.position.y = 0.04;
  baseSlab.castShadow = true;
  baseSlab.receiveShadow = true;
  stand.add(baseSlab);

  // Brass plinth trim collar
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(0.64, 0.018, 0.52),
    mats.brassInlay
  );
  trim.position.y = 0.084;
  stand.add(trim);

  // Tapered museum column
  const column = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, standHeight - 0.14, 0.34),
    mats.obsidianPlinth
  );
  column.position.y = 0.09 + (standHeight - 0.14) * 0.5;
  column.castShadow = true;
  column.receiveShadow = true;
  stand.add(column);

  // Top brushed-brass cap plate
  const topCap = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.032, 0.38),
    mats.brassInlay
  );
  topCap.position.y = standHeight - 0.03;
  stand.add(topCap);

  // Slender acrylic-free museum steel armature rod holding the mask
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.018, 0.44, 12),
    mats.standMetal
  );
  rod.position.set(0, standHeight + 0.2, -0.05);
  stand.add(rod);

  // Horizontal cradle bar behind mask
  const crossBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.01, 0.32, 10),
    mats.standMetal
  );
  crossBar.rotation.z = Math.PI / 2;
  crossBar.position.set(0, standHeight + 0.38, -0.05);
  stand.add(crossBar);

  // Tilted museum label plaque at front base
  const plaqueHolder = new THREE.Group();
  plaqueHolder.position.set(0, 0.16, 0.22);
  plaqueHolder.rotation.x = -0.58;

  const plaqueBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.115, 0.014),
    mats.brassInlay
  );
  plaqueHolder.add(plaqueBack);

  const plaqueFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.345, 0.105),
    new THREE.MeshStandardMaterial({
      map: plaqueTex,
      roughness: 0.45,
      metalness: 0.35,
    })
  );
  plaqueFace.position.z = 0.008;
  plaqueHolder.add(plaqueFace);
  stand.add(plaqueHolder);

  return stand;
}

/**
 * Sculpted Sanxingdui 24K Gold Mask (黄金面具):
 * Angular sword-brows, wide pierced almond eyes, bold triangular nose bridge,
 * solemn wide flat mouth, sweeping geometric ears with pierced lobes,
 * curved subtly around a real ancient Shu facial cylinder!
 */
function buildGoldMaskMesh(mats: MaterialLibrary): THREE.Group {
  const mask = new THREE.Group();
  mask.name = 'Sanxingdui_Gold_Mask';

  // Build contoured face plate with pierced eyes & mouth cutouts
  const faceShape = new THREE.Shape();
  faceShape.moveTo(-0.24, 0.22);
  faceShape.quadraticCurveTo(0, 0.255, 0.24, 0.22);
  faceShape.lineTo(0.255, 0.02);
  faceShape.quadraticCurveTo(0.23, -0.17, 0.125, -0.235);
  faceShape.quadraticCurveTo(0, -0.255, -0.125, -0.235);
  faceShape.quadraticCurveTo(-0.23, -0.17, -0.255, 0.02);
  faceShape.closePath();

  // Pierced left & right almond eyes (镂空大眼)
  for (const side of [-1, 1]) {
    const eyeHole = new THREE.Path();
    eyeHole.moveTo(side * 0.042, 0.055);
    eyeHole.quadraticCurveTo(side * 0.115, 0.105, side * 0.195, 0.068);
    eyeHole.quadraticCurveTo(side * 0.115, 0.015, side * 0.042, 0.055);
    faceShape.holes.push(eyeHole);
  }

  // Pierced solemn wide mouth slit
  const mouthHole = new THREE.Path();
  mouthHole.moveTo(-0.115, -0.125);
  mouthHole.quadraticCurveTo(0, -0.108, 0.115, -0.125);
  mouthHole.quadraticCurveTo(0, -0.152, -0.115, -0.125);
  faceShape.holes.push(mouthHole);

  const faceGeom = new THREE.ExtrudeGeometry(faceShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelSize: 0.011,
    bevelThickness: 0.011,
    bevelSegments: 4,
    curveSegments: 24,
  });

  const facePlate = new THREE.Mesh(faceGeom, mats.goldMask);
  facePlate.castShadow = true;
  facePlate.receiveShadow = true;
  mask.add(facePlate);

  // Subtle recessed dark-bronze shadow backing behind pierced eyes & mouth
  const backing = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.38),
    mats.standMetal
  );
  backing.position.set(0, -0.01, -0.008);
  mask.add(backing);

  // Sculpted angled temple cheek side-wings wrapping cleanly around the mask
  for (const side of [-1, 1]) {
    const cheekWing = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.34, 0.016),
      mats.goldMask
    );
    cheekWing.position.set(side * 0.242, 0.01, -0.004);
    cheekWing.rotation.y = side * -0.52;
    mask.add(cheekWing);
  }

  // Crisp raised angular sword-eyebrows (剑眉)
  for (const side of [-1, 1]) {
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.025, 0.115, 0.036),
      new THREE.Vector3(side * 0.115, 0.150, 0.038),
      new THREE.Vector3(side * 0.215, 0.132, 0.034),
    ]);
    const brow = new THREE.Mesh(
      createTaperedTubeGeometry(browCurve, 12, 8, (t) => 0.013 * (1 - 0.25 * t)),
      mats.goldMask
    );
    brow.castShadow = true;
    mask.add(brow);

    // Raised eye rim bezels
    const upperRim = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.042, 0.056, 0.035),
      new THREE.Vector3(side * 0.115, 0.100, 0.036),
      new THREE.Vector3(side * 0.194, 0.068, 0.034),
    ]);
    mask.add(
      new THREE.Mesh(
        createTaperedTubeGeometry(upperRim, 12, 6, () => 0.0078),
        mats.goldMask
      )
    );
    const lowerRim = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.042, 0.056, 0.035),
      new THREE.Vector3(side * 0.115, 0.022, 0.036),
      new THREE.Vector3(side * 0.194, 0.068, 0.034),
    ]);
    mask.add(
      new THREE.Mesh(
        createTaperedTubeGeometry(lowerRim, 12, 6, () => 0.0078),
        mats.goldMask
      )
    );
  }

  // Bold high angular Sanxingdui triangular nose bridge (高挺棱角鼻梁)
  const nosePts = [
    new THREE.Vector3(0, 0.138, 0.036),
    new THREE.Vector3(0, -0.032, 0.114),
    new THREE.Vector3(-0.046, -0.052, 0.034),
    new THREE.Vector3(0.046, -0.052, 0.034),
    new THREE.Vector3(0, -0.068, 0.072),
  ];
  const noseVerts = new Float32Array([
    // Left facet
    nosePts[0].x, nosePts[0].y, nosePts[0].z,
    nosePts[2].x, nosePts[2].y, nosePts[2].z,
    nosePts[1].x, nosePts[1].y, nosePts[1].z,
    // Right facet
    nosePts[0].x, nosePts[0].y, nosePts[0].z,
    nosePts[1].x, nosePts[1].y, nosePts[1].z,
    nosePts[3].x, nosePts[3].y, nosePts[3].z,
    // Underside left
    nosePts[1].x, nosePts[1].y, nosePts[1].z,
    nosePts[2].x, nosePts[2].y, nosePts[2].z,
    nosePts[4].x, nosePts[4].y, nosePts[4].z,
    // Underside right
    nosePts[1].x, nosePts[1].y, nosePts[1].z,
    nosePts[4].x, nosePts[4].y, nosePts[4].z,
    nosePts[3].x, nosePts[3].y, nosePts[3].z,
  ]);
  const noseGeom = new THREE.BufferGeometry();
  noseGeom.setAttribute('position', new THREE.BufferAttribute(noseVerts, 3));
  noseGeom.computeVertexNormals();
  const nose = new THREE.Mesh(noseGeom, mats.goldMask);
  nose.castShadow = true;
  mask.add(nose);

  // Subtle folded forehead crown flange
  const crownRim = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.024, 0.042),
    mats.goldMask
  );
  crownRim.position.set(0, 0.232, -0.015);
  mask.add(crownRim);

  // Sweeping geometric Shu ears with pierced earlobes (大耳穿孔)
  for (const side of [-1, 1]) {
    const earShape = new THREE.Shape();
    earShape.moveTo(0, 0.13);
    earShape.quadraticCurveTo(side * 0.11, 0.145, side * 0.135, 0.06);
    earShape.quadraticCurveTo(side * 0.125, -0.08, side * 0.065, -0.145);
    earShape.quadraticCurveTo(side * 0.02, -0.155, 0, -0.09);
    earShape.closePath();

    const lobeHole = new THREE.Path();
    lobeHole.absarc(side * 0.055, -0.085, 0.022, 0, Math.PI * 2, false);
    earShape.holes.push(lobeHole);

    const earGeom = new THREE.ExtrudeGeometry(earShape, {
      depth: 0.015,
      bevelEnabled: true,
      bevelSize: 0.005,
      bevelThickness: 0.005,
      bevelSegments: 2,
    });
    const ear = new THREE.Mesh(earGeom, mats.goldMask);
    ear.position.set(side * 0.238, 0.0, -0.028);
    ear.rotation.y = side * -0.32;
    ear.castShadow = true;
    mask.add(ear);
  }

  return mask;
}

/**
 * Sculpted Sanxingdui Protruding-Eye Bronze Mask (青铜纵目面具):
 * Broad U-shaped bronze face, sweeping wing-like scrolling ears (巨大招风耳),
 * iconic twin cylindrical projecting eyes (柱状纵目), upturned curl nose,
 * wide enigmatic smile, and tall Kui-dragon scrolling forehead ornament (夔龙额饰)!
 */
function buildProtrudingEyeMaskMesh(mats: MaterialLibrary): THREE.Group {
  const mask = new THREE.Group();
  mask.name = 'Sanxingdui_Protruding_Eye_Mask';

  // Broad trapezoidal ancient Shu face shield
  const faceShape = new THREE.Shape();
  faceShape.moveTo(-0.30, 0.22);
  faceShape.quadraticCurveTo(0, 0.245, 0.30, 0.22);
  faceShape.lineTo(0.285, -0.06);
  faceShape.quadraticCurveTo(0.24, -0.21, 0.14, -0.235);
  faceShape.quadraticCurveTo(0, -0.25, -0.14, -0.235);
  faceShape.quadraticCurveTo(-0.24, -0.21, -0.285, -0.06);
  faceShape.closePath();

  const faceGeom = new THREE.ExtrudeGeometry(faceShape, {
    depth: 0.034,
    bevelEnabled: true,
    bevelSize: 0.014,
    bevelThickness: 0.014,
    bevelSegments: 4,
    curveSegments: 24,
  });

  const faceMesh = new THREE.Mesh(faceGeom, mats.bronzeEyeMask);
  faceMesh.castShadow = true;
  faceMesh.receiveShadow = true;
  mask.add(faceMesh);

  // Sweeping Giant Wing-Like Ears (巨大招风耳 flaring outward!)
  for (const side of [-1, 1]) {
    const earShape = new THREE.Shape();
    earShape.moveTo(0, 0.14);
    earShape.quadraticCurveTo(side * 0.14, 0.22, side * 0.30, 0.26);
    earShape.quadraticCurveTo(side * 0.34, 0.12, side * 0.26, -0.06);
    earShape.quadraticCurveTo(side * 0.16, -0.18, side * 0.02, -0.14);
    earShape.closePath();

    const earGeom = new THREE.ExtrudeGeometry(earShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelSize: 0.006,
      bevelThickness: 0.006,
      bevelSegments: 2,
    });
    const ear = new THREE.Mesh(earGeom, mats.bronzeEyeMask);
    ear.position.set(side * 0.275, 0.015, -0.035);
    ear.rotation.y = side * -0.22;
    ear.castShadow = true;
    mask.add(ear);

    // Raised ear scroll rim rib
    const earScroll = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.29, 0.14, -0.01),
      new THREE.Vector3(side * 0.44, 0.21, -0.045),
      new THREE.Vector3(side * 0.54, 0.22, -0.07),
      new THREE.Vector3(side * 0.49, 0.02, -0.065),
      new THREE.Vector3(side * 0.36, -0.11, -0.03),
    ]);
    mask.add(
      new THREE.Mesh(
        createTaperedTubeGeometry(earScroll, 14, 8, () => 0.011),
        mats.bronzeDark
      )
    );
  }

  // Iconic Dramatic Twin Cylindrical Projecting Eyes (柱状纵目!)
  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.135, 0.055, 0.025);
    eyeGroup.rotation.y = side * 0.06;

    // Almond eye socket frame
    const socket = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.016, 10, 22),
      mats.bronzeDark
    );
    socket.scale.set(1.25, 0.72, 1.0);
    eyeGroup.add(socket);

    // Projecting bronze eye cylinder (protrudes forward ~0.22m!)
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.046, 0.22, 22),
      mats.bronzeEyeMask
    );
    cyl.rotation.x = Math.PI / 2;
    cyl.position.z = 0.105;
    cyl.castShadow = true;
    eyeGroup.add(cyl);

    // Concentric incised pupil rings on the front tip of each projecting cylinder
    const tipRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.032, 0.0055, 8, 20),
      mats.bronzeBird
    );
    tipRing1.position.z = 0.214;
    eyeGroup.add(tipRing1);

    const tipRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.015, 0.0045, 8, 16),
      mats.bronzeDark
    );
    tipRing2.position.z = 0.216;
    eyeGroup.add(tipRing2);

    mask.add(eyeGroup);

    // Fierce curled eyebrow ridges (卷云眉)
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.032, 0.135, 0.044),
      new THREE.Vector3(side * 0.13, 0.175, 0.038),
      new THREE.Vector3(side * 0.245, 0.178, 0.015),
      new THREE.Vector3(side * 0.265, 0.145, 0.005),
    ]);
    const brow = new THREE.Mesh(
      createTaperedTubeGeometry(browCurve, 14, 8, (t) => 0.017 * (1 - 0.3 * t)),
      mats.bronzeDark
    );
    brow.castShadow = true;
    mask.add(brow);
  }

  // Broad hooked nose with twin curled nostril scrolls (如意卷云鼻)
  const noseBridge = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.155, 0.075),
    mats.bronzeEyeMask
  );
  noseBridge.position.set(0, 0.035, 0.056);
  noseBridge.rotation.x = -0.18;
  noseBridge.castShadow = true;
  mask.add(noseBridge);

  for (const side of [-1, 1]) {
    const nostrilScroll = new THREE.Mesh(
      new THREE.TorusGeometry(0.028, 0.011, 8, 16, Math.PI * 1.45),
      mats.bronzeBird
    );
    nostrilScroll.position.set(side * 0.052, -0.038, 0.062);
    nostrilScroll.rotation.z = side * 0.6;
    mask.add(nostrilScroll);
  }

  // Wide enigmatic upturned Sanxingdui smile (神秘微笑阔口)
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.20, -0.105, 0.015),
    new THREE.Vector3(-0.10, -0.142, 0.044),
    new THREE.Vector3(0, -0.152, 0.048),
    new THREE.Vector3(0.10, -0.142, 0.044),
    new THREE.Vector3(0.20, -0.105, 0.015),
  ]);
  const upperLip = new THREE.Mesh(
    createTaperedTubeGeometry(smileCurve, 18, 8, () => 0.015),
    mats.bronzeBird
  );
  upperLip.position.y = 0.016;
  mask.add(upperLip);

  const lowerLip = new THREE.Mesh(
    createTaperedTubeGeometry(smileCurve, 18, 8, () => 0.014),
    mats.bronzeDark
  );
  lowerLip.position.y = -0.016;
  mask.add(lowerLip);

  // Tall Iconic Kui-Dragon Scrolling Forehead Ornament (夔龙额饰 rising ~0.34m!)
  const crestGroup = new THREE.Group();
  crestGroup.position.set(0, 0.115, 0.058);

  const crestSpine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.14, 0.042),
    new THREE.Vector3(0, 0.26, 0.075),
    new THREE.Vector3(0, 0.34, 0.025),
    new THREE.Vector3(0, 0.32, -0.045),
  ]);
  const crestShaft = new THREE.Mesh(
    createTaperedTubeGeometry(crestSpine, 20, 10, (t) => 0.026 * (1 - 0.35 * t)),
    mats.bronzeEyeMask
  );
  crestShaft.castShadow = true;
  crestGroup.add(crestShaft);

  // Pair of curled cloud-flanges flanking the Kui-dragon ornament
  for (const side of [-1, 1]) {
    const flangeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.022, 0.18, 0.05),
      new THREE.Vector3(side * 0.095, 0.25, 0.06),
      new THREE.Vector3(side * 0.125, 0.32, 0.03),
      new THREE.Vector3(side * 0.072, 0.35, 0.01),
    ]);
    const flange = new THREE.Mesh(
      createTaperedTubeGeometry(flangeCurve, 14, 8, (t) => 0.014 * (1 - 0.55 * t)),
      mats.bronzeBird
    );
    flange.castShadow = true;
    crestGroup.add(flange);
  }
  mask.add(crestGroup);

  return mask;
}

export interface FlankingMasksBuildResult {
  root: THREE.Group;
  explodeEntries: ExplodeEntry[];
  anchors: {
    goldMask: THREE.Object3D;
    eyeMask: THREE.Object3D;
  };
}

export function buildFlankingMasks(
  mats: MaterialLibrary,
  textures: ProceduralTextureSet
): FlankingMasksBuildResult {
  const root = new THREE.Group();
  root.name = 'Flanking_Shu_Masks';
  const explodeEntries: ExplodeEntry[] = [];

  // LEFT STAND: Sanxingdui 24K Gold Mask (黄金面具)
  const leftStation = new THREE.Group();
  leftStation.position.set(-1.76, 0, 0.48);
  leftStation.rotation.y = 0.42;

  const leftStand = buildMuseumStand(mats, textures.plaques.goldMask, 1.06);
  leftStation.add(leftStand);

  const goldMask = buildGoldMaskMesh(mats);
  goldMask.position.set(0, 1.46, 0.03);
  leftStation.add(goldMask);
  root.add(leftStation);

  explodeEntries.push({
    object: goldMask,
    basePos: goldMask.position.clone(),
    offset: new THREE.Vector3(-0.22, 0.42, 0.16),
  });

  // RIGHT STAND: Sanxingdui Protruding-Eye Bronze Mask (青铜纵目面具)
  const rightStation = new THREE.Group();
  rightStation.position.set(1.76, 0, 0.48);
  rightStation.rotation.y = -0.42;

  const rightStand = buildMuseumStand(mats, textures.plaques.eyeMask, 1.04);
  rightStation.add(rightStand);

  const eyeMask = buildProtrudingEyeMaskMesh(mats);
  eyeMask.position.set(0, 1.46, 0.03);
  rightStation.add(eyeMask);
  root.add(rightStation);

  explodeEntries.push({
    object: eyeMask,
    basePos: eyeMask.position.clone(),
    offset: new THREE.Vector3(0.24, 0.42, 0.16),
  });

  return {
    root,
    explodeEntries,
    anchors: {
      goldMask,
      eyeMask,
    },
  };
}
