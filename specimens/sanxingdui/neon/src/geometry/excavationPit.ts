import * as THREE from 'three';
import type { MaterialLibrary } from '../materials';
import type { ProceduralTextureSet } from '../textures';
import type { ExplodeEntry } from '../types';
import { createTaperedTubeGeometry } from './sacredTree';

function buildIvoryTusk(
  mats: MaterialLibrary,
  length: number,
  curveAmt: number,
  baseRadius: number
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(length * 0.32, curveAmt * 0.36, curveAmt * 0.14),
    new THREE.Vector3(length * 0.68, curveAmt * 0.88, curveAmt * 0.08),
    new THREE.Vector3(length, curveAmt * 1.18, -curveAmt * 0.08),
  ]);
  const geom = createTaperedTubeGeometry(
    curve,
    24,
    12,
    (t) => baseRadius * Math.pow(Math.max(1 - t * 0.88, 0.08), 0.78)
  );
  const mesh = new THREE.Mesh(geom, mats.ivoryTusk);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildBronzeZunVessel(mats: MaterialLibrary, scale = 1): THREE.Group {
  const vessel = new THREE.Group();
  // Authentic Shang/Sanxingdui bronze Zun (大口尊) lathe silhouette
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.11, 0.0),
    new THREE.Vector2(0.10, 0.07),
    new THREE.Vector2(0.085, 0.12),
    new THREE.Vector2(0.135, 0.22),
    new THREE.Vector2(0.155, 0.30),
    new THREE.Vector2(0.125, 0.36),
    new THREE.Vector2(0.112, 0.42),
    new THREE.Vector2(0.185, 0.52),
    new THREE.Vector2(0.205, 0.54),
    new THREE.Vector2(0.19, 0.54),
    new THREE.Vector2(0.102, 0.42),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mats.bronzePit);
  body.castShadow = true;
  body.receiveShadow = true;
  vessel.add(body);

  // 4 vertical taotie bronze flanges (扉棱) + shoulder beast-head lugs (兽首耳)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const flange = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.24, 0.032),
      mats.bronzeDark
    );
    flange.position.set(Math.cos(a) * 0.148, 0.25, Math.sin(a) * 0.148);
    flange.rotation.y = -a + Math.PI / 2;
    vessel.add(flange);

    const lug = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 10, 8),
      mats.bronzeBird
    );
    lug.position.set(Math.cos(a) * 0.155, 0.33, Math.sin(a) * 0.155);
    vessel.add(lug);
  }

  vessel.scale.setScalar(scale);
  return vessel;
}

function buildBronzeSunWheel(mats: MaterialLibrary): THREE.Group {
  const wheel = new THREE.Group();
  const outer = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.018, 10, 32),
    mats.bronzePit
  );
  outer.castShadow = true;
  wheel.add(outer);

  const hub = new THREE.Mesh(
    new THREE.SphereGeometry(0.056, 14, 12),
    mats.bronzeBird
  );
  hub.scale.set(1, 1, 0.65);
  wheel.add(hub);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.015, 0.22, 8),
      mats.bronzePit
    );
    spoke.position.set(Math.cos(a) * 0.125, Math.sin(a) * 0.125, 0);
    spoke.rotation.z = a - Math.PI / 2;
    wheel.add(spoke);
  }
  return wheel;
}

function buildJadeZhangBlade(mats: MaterialLibrary): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-0.025, 0);
  shape.lineTo(0.025, 0);
  shape.lineTo(0.034, 0.24);
  shape.lineTo(0.052, 0.33);
  shape.lineTo(0.018, 0.30);
  shape.lineTo(0.0, 0.27);
  shape.lineTo(-0.018, 0.30);
  shape.lineTo(-0.048, 0.34);
  shape.lineTo(-0.032, 0.24);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelSize: 0.003,
    bevelThickness: 0.003,
    bevelSegments: 2,
  });
  const mesh = new THREE.Mesh(geom, mats.nephriteJade);
  mesh.castShadow = true;
  return mesh;
}

function buildTripodWorkLamp(
  mats: MaterialLibrary,
  aimTarget: THREE.Vector3
): { lampGroup: THREE.Group; headLightPos: THREE.Vector3; beamMesh: THREE.Mesh } {
  const lampGroup = new THREE.Group();

  // 3 splayed aluminum tripod legs
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.009, 0.42, 8),
      mats.lampBody
    );
    leg.position.set(Math.cos(a) * 0.075, 0.19, Math.sin(a) * 0.075);
    leg.rotation.z = Math.cos(a) * 0.36;
    leg.rotation.x = -Math.sin(a) * 0.36;
    lampGroup.add(leg);
  }

  // Telescoping mast
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.012, 0.34, 8),
    mats.lampBody
  );
  mast.position.y = 0.44;
  lampGroup.add(mast);

  // Swiveling work-lamp head aimed toward excavation pit floor
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.60, 0);
  headPivot.lookAt(aimTarget);

  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.11, 0.085),
    mats.lampHead
  );
  headPivot.add(housing);

  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.12, 0.02),
    mats.lampBody
  );
  bezel.position.z = 0.042;
  headPivot.add(bezel);

  const lens = new THREE.Mesh(
    new THREE.PlaneGeometry(0.132, 0.092),
    mats.lampEmissive
  );
  lens.position.z = 0.054;
  headPivot.add(lens);

  // Soft volumetric excavation floodlight cone
  const coneGeom = new THREE.ConeGeometry(0.55, 1.55, 18, 1, true);
  coneGeom.translate(0, -0.775, 0);
  coneGeom.rotateX(-Math.PI / 2);
  const beamMesh = new THREE.Mesh(coneGeom, mats.lampBeam);
  beamMesh.position.z = 0.06;
  headPivot.add(beamMesh);

  lampGroup.add(headPivot);

  return {
    lampGroup,
    headLightPos: new THREE.Vector3(0, 0.60, 0),
    beamMesh,
  };
}

export interface ExcavationPitBuildResult {
  upperPlinthGroup: THREE.Group;
  pitGroup: THREE.Group;
  acrylicFrontPane: THREE.Mesh;
  galleryGroup: THREE.Group;
  explodeEntries: ExplodeEntry[];
  anchors: {
    ivoryTusks: THREE.Object3D;
    strataBronze: THREE.Object3D;
  };
}

export function buildPlinthAndExcavationPit(
  mats: MaterialLibrary,
  textures: ProceduralTextureSet
): ExcavationPitBuildResult {
  const explodeEntries: ExplodeEntry[] = [];

  // =========================================================================
  // 1. UPPER MUSEUM PLINTH CROWN (Y = -0.18 .. 0.0)
  // =========================================================================
  const upperPlinthGroup = new THREE.Group();
  upperPlinthGroup.name = 'Museum_Gallery_Plinth';

  // Main obsidian platform slab
  const topSlab = new THREE.Mesh(
    new THREE.BoxGeometry(5.26, 0.16, 3.66),
    mats.obsidianPlinth
  );
  topSlab.position.y = -0.08;
  topSlab.receiveShadow = true;
  topSlab.castShadow = true;
  upperPlinthGroup.add(topSlab);

  // Inlaid brushed-brass Shu meander border rim
  const brassRim = new THREE.Mesh(
    new THREE.BoxGeometry(5.32, 0.052, 3.72),
    mats.brassInlay
  );
  brassRim.position.y = -0.028;
  upperPlinthGroup.add(brassRim);

  // Central stepped circular bronze turntable seating the Sacred Tree
  const turntableBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.06, 1.14, 0.045, 48),
    mats.obsidianPlinth
  );
  turntableBase.position.y = 0.015;
  turntableBase.receiveShadow = true;
  upperPlinthGroup.add(turntableBase);

  const turntableRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.07, 0.016, 10, 48),
    mats.brassInlay
  );
  turntableRing.rotation.x = Math.PI / 2;
  turntableRing.position.y = 0.036;
  upperPlinthGroup.add(turntableRing);

  const innerBrassRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.72, 0.01, 8, 42),
    mats.brassInlay
  );
  innerBrassRing.rotation.x = Math.PI / 2;
  innerBrassRing.position.y = 0.038;
  upperPlinthGroup.add(innerBrassRing);

  // Subtle low corner brass museum railing stanchions on upper plinth
  for (const sx of [-2.42, 2.42]) {
    for (const sz of [-1.62, 1.62]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.018, 0.24, 10),
        mats.brassInlay
      );
      post.position.set(sx, 0.12, sz);
      upperPlinthGroup.add(post);

      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 10, 8),
        mats.brassInlay
      );
      cap.position.set(sx, 0.245, sz);
      upperPlinthGroup.add(cap);
    }
  }

  // Center front gallery title plaque on upper plinth edge
  const mainPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.66, 0.19),
    new THREE.MeshStandardMaterial({
      map: textures.plaques.mainTitle,
      roughness: 0.4,
      metalness: 0.35,
    })
  );
  mainPlaque.position.set(0, 0.09, 1.78);
  mainPlaque.rotation.x = -0.45;
  upperPlinthGroup.add(mainPlaque);

  // =========================================================================
  // 2. SUBTERRANEAN SACRIFICIAL PIT NO. 2 EXCAVATION CUTAWAY (Y = -0.18..-2.48)
  // =========================================================================
  const pitGroup = new THREE.Group();
  pitGroup.name = 'Sacrificial_Pit_K2_Cutaway';

  const pitW = 4.96;
  const pitD = 3.36;
  const pitTopY = -0.18;
  const pitBotY = -2.26;
  const pitH = pitTopY - pitBotY; // 2.08m cutaway depth representing -4m
  const pitMidY = (pitTopY + pitBotY) * 0.5;

  // Heavy stepped obsidian & brass base plinth anchoring the excavation box
  const baseBlock = new THREE.Mesh(
    new THREE.BoxGeometry(5.38, 0.22, 3.78),
    mats.obsidianPlinth
  );
  baseBlock.position.y = pitBotY - 0.11;
  baseBlock.receiveShadow = true;
  pitGroup.add(baseBlock);

  const baseBrass = new THREE.Mesh(
    new THREE.BoxGeometry(5.44, 0.045, 3.84),
    mats.brassInlay
  );
  baseBrass.position.y = pitBotY - 0.018;
  pitGroup.add(baseBrass);

  // Four vertical brushed-brass cutaway frame columns
  const colPositions: [number, number][] = [
    [-pitW / 2, -pitD / 2],
    [pitW / 2, -pitD / 2],
    [-pitW / 2, pitD / 2],
    [pitW / 2, pitD / 2],
  ];
  colPositions.forEach(([cx, cz]) => {
    const col = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, pitH + 0.02, 0.068),
      mats.brassInlay
    );
    col.position.set(cx, pitMidY, cz);
    pitGroup.add(col);
  });

  // Back & side stratified Sichuan Basin alluvial soil cutaway walls
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(pitW - 0.08, pitH, 0.24),
    mats.soilStrata
  );
  backWall.position.set(0, pitMidY, -pitD / 2 + 0.14);
  backWall.receiveShadow = true;
  pitGroup.add(backWall);

  // Left & Right soil cutaway profile walls (with stepped excavation baulk ledges!)
  for (const side of [-1, 1]) {
    // Upper soil bank
    const upperWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, pitH * 0.48, pitD - 0.14),
      mats.soilStrata
    );
    upperWall.position.set(side * (pitW / 2 - 0.24), pitTopY - pitH * 0.24, 0.02);
    upperWall.receiveShadow = true;
    pitGroup.add(upperWall);

    // Lower terraced archaeological baulk step (探方隔梁台阶)
    const lowerStep = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, pitH * 0.52, pitD - 0.14),
      mats.soilStrata
    );
    lowerStep.position.set(side * (pitW / 2 - 0.40), pitBotY + pitH * 0.26, 0.02);
    lowerStep.receiveShadow = true;
    pitGroup.add(lowerStep);
  }

  // Rear stepped soil shelf inside Pit K2
  const rearStep = new THREE.Mesh(
    new THREE.BoxGeometry(pitW - 1.3, pitH * 0.36, 0.56),
    mats.soilStrata
  );
  rearStep.position.set(0, pitBotY + pitH * 0.18, -pitD / 2 + 0.52);
  rearStep.receiveShadow = true;
  pitGroup.add(rearStep);

  // Sculpted uneven compacted Pit K2 excavation floor (坑底硬土)
  const floorGeom = new THREE.PlaneGeometry(pitW - 0.9, pitD - 0.32, 32, 24);
  floorGeom.rotateX(-Math.PI / 2);
  const fPos = floorGeom.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const fx = fPos.getX(i);
    const fz = fPos.getZ(i);
    const h =
      Math.sin(fx * 1.9 + fz * 1.2) * 0.038 +
      Math.cos(fx * 3.4 - fz * 2.6) * 0.018;
    fPos.setY(i, h);
  }
  floorGeom.computeVertexNormals();
  const pitBed = new THREE.Mesh(floorGeom, mats.pitFloor);
  pitBed.position.set(0, pitBotY + 0.18, 0.06);
  pitBed.receiveShadow = true;
  pitGroup.add(pitBed);

  // Front cutaway earth-profile bevel lip at very bottom so pit floor shows thickness
  const frontSoilLip = new THREE.Mesh(
    new THREE.BoxGeometry(pitW - 0.1, 0.19, 0.12),
    mats.soilStrata
  );
  frontSoilLip.position.set(0, pitBotY + 0.095, pitD / 2 - 0.09);
  frontSoilLip.receiveShadow = true;
  pitGroup.add(frontSoilLip);

  // =========================================================================
  // 3. ARCHAEOLOGICAL STRING GRIDLINES (探方网格线) & NUMBERED STAKES (K2-01..04)
  // =========================================================================
  const gridY = -1.08;
  const gridMinX = -1.68;
  const gridMaxX = 1.68;
  const gridMinZ = -1.16;
  const gridMaxZ = 1.38;

  // Longitudinal string lines (Z-axis)
  for (let ix = 0; ix <= 4; ix++) {
    const x = gridMinX + ((gridMaxX - gridMinX) * ix) / 4;
    const str = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, gridMaxZ - gridMinZ, 6),
      mats.stringGrid
    );
    str.rotation.x = Math.PI / 2;
    str.position.set(x, gridY, (gridMinZ + gridMaxZ) * 0.5);
    pitGroup.add(str);
  }
  // Transverse string lines (X-axis)
  for (let iz = 0; iz <= 3; iz++) {
    const z = gridMinZ + ((gridMaxZ - gridMinZ) * iz) / 3;
    const str = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, gridMaxX - gridMinX, 6),
      mats.stringGrid
    );
    str.rotation.z = Math.PI / 2;
    str.position.set(0, gridY, z);
    pitGroup.add(str);
  }

  // 4 Numbered Wooden Archaeological Stakes (K2-01 .. K2-04)
  const stakeCoords: [number, number, number][] = [
    [-1.68, -1.16, 0.25],
    [1.68, -1.16, -0.25],
    [-1.68, 1.38, 0.35],
    [1.68, 1.38, -0.35],
  ];
  stakeCoords.forEach(([sx, sz, rotY], idx) => {
    const stakeGroup = new THREE.Group();
    stakeGroup.position.set(sx, pitBotY + 0.16, sz);

    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.018, 1.15, 8),
      mats.woodStake
    );
    post.position.y = 0.56;
    stakeGroup.add(post);

    const tag = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.16, 0.016),
      new THREE.MeshStandardMaterial({
        map: textures.stakeTags[idx],
        roughness: 0.6,
        metalness: 0.05,
      })
    );
    tag.position.set(0, 1.04, 0.025);
    tag.rotation.y = rotY;
    stakeGroup.add(tag);

    pitGroup.add(stakeGroup);
  });

  // Red-and-white metric archaeological scale rod (考古比例尺) on front-center pit floor
  const scaleRod = new THREE.Group();
  scaleRod.position.set(-0.22, pitBotY + 0.22, 1.18);
  scaleRod.rotation.y = 0.08;
  for (let s = 0; s < 6; s++) {
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.026, 0.048),
      new THREE.MeshStandardMaterial({
        color: s % 2 === 0 ? '#d83a2c' : '#f2ede2',
        roughness: 0.5,
      })
    );
    seg.position.x = (s - 2.5) * 0.14;
    scaleRod.add(seg);
  }
  pitGroup.add(scaleRod);

  // =========================================================================
  // 4. MINIATURE TRIPOD EXCAVATION WORK-LAMPS (探方三脚架工作灯)
  // =========================================================================
  const lampPlacements: { pos: [number, number, number]; target: [number, number, number] }[] = [
    { pos: [-1.92, -1.18, 0.85], target: [-0.35, -1.95, 0.1] },
    { pos: [1.92, -1.18, 0.85], target: [0.35, -1.95, 0.1] },
    { pos: [-1.88, -1.18, -0.78], target: [-0.2, -1.98, 0.15] },
    { pos: [1.88, -1.18, -0.78], target: [0.2, -1.98, 0.15] },
  ];
  lampPlacements.forEach(({ pos, target }) => {
    const localAim = new THREE.Vector3(
      target[0] - pos[0],
      target[1] - pos[1],
      target[2] - pos[2]
    );
    const { lampGroup } = buildTripodWorkLamp(mats, localAim);
    lampGroup.position.set(pos[0], pos[1], pos[2]);
    pitGroup.add(lampGroup);
  });

  // =========================================================================
  // 5. IN-SITU BURIED ANCIENT SHU ARTIFACTS (象牙群 / 铜尊 / 太阳轮 / 玉璋 / 玉璧)
  // =========================================================================
  const ivoryGroup = new THREE.Group();
  ivoryGroup.name = 'Buried_Ivory_Tusks';

  // 12 authentic criss-crossing buried elephant tusks (Sanxingdui K2 upper layer!)
  const tuskSpecs: {
    pos: [number, number, number];
    rot: [number, number, number];
    len: number;
    curve: number;
    rad: number;
  }[] = [
    { pos: [-1.32, -1.98, 0.45], rot: [0.12, 0.35, 0.08], len: 1.48, curve: 0.34, rad: 0.068 },
    { pos: [-1.18, -1.92, -0.25], rot: [-0.08, -0.22, 0.14], len: 1.56, curve: 0.38, rad: 0.072 },
    { pos: [-0.88, -1.84, 0.72], rot: [0.18, 0.62, -0.06], len: 1.32, curve: 0.30, rad: 0.062 },
    { pos: [-0.45, -1.90, -0.62], rot: [-0.14, 0.18, 0.12], len: 1.44, curve: 0.32, rad: 0.066 },
    { pos: [-1.05, -1.78, 0.12], rot: [0.22, -0.45, 0.05], len: 1.38, curve: 0.28, rad: 0.060 },
    { pos: [-0.15, -1.86, 0.56], rot: [-0.12, 0.92, 0.10], len: 1.28, curve: 0.34, rad: 0.064 },
    { pos: [0.12, -1.96, -0.42], rot: [0.15, -0.58, 0.08], len: 1.42, curve: 0.36, rad: 0.068 },
    { pos: [0.28, -1.82, 0.38], rot: [0.06, 2.65, 0.12], len: 1.36, curve: 0.30, rad: 0.062 },
    { pos: [0.65, -1.94, 0.78], rot: [-0.18, 2.28, 0.06], len: 1.24, curve: 0.28, rad: 0.058 },
    { pos: [1.08, -1.88, -0.18], rot: [0.16, 2.92, 0.14], len: 1.38, curve: 0.34, rad: 0.065 },
    { pos: [-0.62, -1.76, -0.04], rot: [0.28, 0.15, -0.10], len: 1.22, curve: 0.26, rad: 0.056 },
    { pos: [0.42, -1.79, 0.02], rot: [-0.22, -2.55, 0.08], len: 1.18, curve: 0.28, rad: 0.055 },
  ];

  tuskSpecs.forEach((spec) => {
    const tusk = buildIvoryTusk(mats, spec.len, spec.curve, spec.rad);
    tusk.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    tusk.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);
    ivoryGroup.add(tusk);
  });
  pitGroup.add(ivoryGroup);

  // Partially unearthed Bronze Zun / Lei ritual vessels (青铜尊/罍)
  const zun1 = buildBronzeZunVessel(mats, 1.05);
  zun1.position.set(0.88, -2.02, 0.32);
  zun1.rotation.set(0.55, 0.42, -0.35);
  pitGroup.add(zun1);

  const zun2 = buildBronzeZunVessel(mats, 0.85);
  zun2.position.set(-1.12, -2.04, 0.82);
  zun2.rotation.set(-0.68, 1.15, 0.48);
  pitGroup.add(zun2);

  const zun3 = buildBronzeZunVessel(mats, 0.92);
  zun3.position.set(0.18, -2.06, -0.64);
  zun3.rotation.set(0.82, -0.75, 0.28);
  pitGroup.add(zun3);

  // Iconic Sanxingdui Bronze Sun-Wheel (青铜太阳轮) half-buried in pit floor
  const sunWheel = buildBronzeSunWheel(mats);
  sunWheel.position.set(0.28, -1.94, 0.62);
  sunWheel.rotation.set(-1.18, 0.22, 0.34);
  pitGroup.add(sunWheel);

  // Jade Zhang forked ceremonial blades (玉璋) & Pierced Jade Bi discs (玉璧)
  const zhang1 = buildJadeZhangBlade(mats);
  zhang1.position.set(-0.48, -2.01, 0.84);
  zhang1.rotation.set(-1.42, 0.35, 0.62);
  pitGroup.add(zhang1);

  const zhang2 = buildJadeZhangBlade(mats);
  zhang2.position.set(0.98, -2.0, -0.44);
  zhang2.rotation.set(-1.38, -0.45, -0.82);
  pitGroup.add(zhang2);

  for (const [bx, bz, rx] of [
    [-0.12, 0.92, -1.45],
    [1.22, 0.72, -1.32],
  ]) {
    const jadeBi = new THREE.Mesh(
      new THREE.TorusGeometry(0.105, 0.032, 10, 28),
      mats.nephriteJade
    );
    jadeBi.scale.set(1, 1, 0.38);
    jadeBi.position.set(bx, -2.02, bz);
    jadeBi.rotation.set(rx, 0.2, 0.4);
    pitGroup.add(jadeBi);
  }

  // Half-buried bronze mask fragment near left-center tusks
  const maskFrag = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.13, 0.24, 14, 1, true, -0.8, 1.6),
    mats.bronzePit
  );
  maskFrag.position.set(-0.82, -1.98, -0.58);
  maskFrag.rotation.set(0.65, 0.82, -0.42);
  pitGroup.add(maskFrag);

  // =========================================================================
  // 6. ANTI-REFLECTIVE FRESNEL ACRYLIC CUTAWAY PANE (transmission: 0, depthWrite: false)
  // =========================================================================
  const acrylicFrontPane = new THREE.Mesh(
    new THREE.PlaneGeometry(pitW - 0.08, pitH - 0.04),
    mats.acrylicCutaway
  );
  acrylicFrontPane.position.set(0, pitMidY, pitD / 2 + 0.012);
  acrylicFrontPane.renderOrder = 4;
  pitGroup.add(acrylicFrontPane);

  // Subtle recessed glass-edge bevel sheen ONLY around the front viewing pane
  const edgeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#9cd8dc'),
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const topGlassEdge = new THREE.Mesh(
    new THREE.BoxGeometry(pitW - 0.1, 0.016, 0.016),
    edgeMat
  );
  topGlassEdge.position.set(0, pitTopY - 0.012, pitD / 2 + 0.015);
  pitGroup.add(topGlassEdge);

  const botGlassEdge = new THREE.Mesh(
    new THREE.BoxGeometry(pitW - 0.1, 0.016, 0.016),
    edgeMat
  );
  botGlassEdge.position.set(0, pitBotY + 0.012, pitD / 2 + 0.015);
  pitGroup.add(botGlassEdge);

  // Pit depth label plaque mounted cleanly on bottom-right brass base
  const pitPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.58, 0.17),
    new THREE.MeshStandardMaterial({
      map: textures.plaques.pitDepth,
      roughness: 0.42,
      metalness: 0.35,
    })
  );
  pitPlaque.position.set(1.82, pitBotY - 0.09, pitD / 2 + 0.23);
  pitPlaque.rotation.x = -0.35;
  pitGroup.add(pitPlaque);

  // Explode separation: Pit lowers cleanly -0.46m while upper plinth + tree rise +0.26m!
  explodeEntries.push(
    {
      object: pitGroup,
      basePos: pitGroup.position.clone(),
      offset: new THREE.Vector3(0, -0.48, 0),
    },
    {
      object: acrylicFrontPane,
      basePos: acrylicFrontPane.position.clone(),
      offset: new THREE.Vector3(0, 0, 0.38),
    }
  );

  // =========================================================================
  // 7. SANXINGDUI NEW MUSEUM OBSIDIAN GALLERY FLOOR & ARCHITECTURAL BACKDROP
  // =========================================================================
  const galleryGroup = new THREE.Group();
  galleryGroup.name = 'Museum_Gallery_Hall';

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(28, 64),
    mats.galleryFloor
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = pitBotY - 0.23;
  floor.receiveShadow = true;
  galleryGroup.add(floor);

  // Subtle concentric inlaid brass gallery floor rings
  for (const r of [4.2, 6.8]) {
    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(r, r + 0.028, 72),
      new THREE.MeshStandardMaterial({
        color: '#6b552c',
        roughness: 0.45,
        metalness: 0.72,
      })
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = pitBotY - 0.225;
    galleryGroup.add(floorRing);
  }

  // Subtle dark fluted architectural museum rotunda pillars far in background
  const pillarMat = new THREE.MeshStandardMaterial({
    color: '#14171c',
    roughness: 0.78,
    metalness: 0.18,
  });
  for (let i = -4; i <= 4; i++) {
    const angle = i * 0.24;
    const dist = 12.5;
    const pillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 11.5, 0.55),
      pillarMat
    );
    pillar.position.set(Math.sin(angle) * dist, 3.2, -Math.cos(angle) * dist);
    pillar.lookAt(0, 3.2, 0);
    galleryGroup.add(pillar);
  }

  // Anchors for Explode CAD callouts
  const ivoryAnchor = new THREE.Object3D();
  ivoryAnchor.position.set(-0.92, -1.82, 0.55);
  pitGroup.add(ivoryAnchor);

  const strataAnchor = new THREE.Object3D();
  strataAnchor.position.set(1.02, -1.78, 0.35);
  pitGroup.add(strataAnchor);

  return {
    upperPlinthGroup,
    pitGroup,
    acrylicFrontPane,
    galleryGroup,
    explodeEntries,
    anchors: {
      ivoryTusks: ivoryAnchor,
      strataBronze: strataAnchor,
    },
  };
}
