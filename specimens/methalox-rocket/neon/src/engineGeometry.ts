import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import {
  createChamberFlameMaterial,
  createMachRingMaterial,
  createPlumeCoreMaterial,
  createPlumeSheathMaterial,
  type PlumeUniforms,
} from './shaders';
import type { WeatherMode } from './types';

export interface CalloutAnchorMap {
  gimbal: THREE.Object3D;
  loxPump: THREE.Object3D;
  ch4Pump: THREE.Object3D;
  hotGasManifold: THREE.Object3D;
  injector: THREE.Object3D;
  copperLiner: THREE.Object3D;
  nozzle: THREE.Object3D;
  plume: THREE.Object3D;
}

export interface EngineRig {
  root: THREE.Group;
  enginePivot: THREE.Group;
  plumeUniforms: PlumeUniforms;
  anchors: CalloutAnchorMap;
  plumeLightMain: THREE.PointLight;
  plumeLightTrench: THREE.PointLight;
  chamberLight: THREE.PointLight;
  update: (params: {
    time: number;
    dt: number;
    weather: WeatherMode;
    explodeProgress: number;
    throttle: number;
    gimbalAngleX: number;
    gimbalAngleZ: number;
    rpmRatio: number;
  }) => void;
}

const CUT_PHI_START = Math.PI * 0.5;
const CUT_PHI_LENGTH = Math.PI * 1.5;

/**
 * Builds a solid 270-degree cutaway revolved shell (leaving the front-right +X/+Z 90° quadrant open)
 * complete with watertight machined cross-section end caps on both cut planes.
 */
function buildCutawayShell(
  outerPts: Array<[number, number]>,
  innerPts: Array<[number, number]>,
  segments: number,
  shellMat: THREE.Material,
  capMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();

  // Closed lathe cross-section loop: outer bottom->top, then inner top->bottom, back to outer[0]
  const lathePts: THREE.Vector2[] = [];
  for (const [r, y] of outerPts) lathePts.push(new THREE.Vector2(r, y));
  for (let i = innerPts.length - 1; i >= 0; i--) {
    lathePts.push(new THREE.Vector2(innerPts[i][0], innerPts[i][1]));
  }
  lathePts.push(new THREE.Vector2(outerPts[0][0], outerPts[0][1]));

  const latheGeo = new THREE.LatheGeometry(lathePts, segments, CUT_PHI_START, CUT_PHI_LENGTH);
  latheGeo.computeVertexNormals();
  const shellMesh = new THREE.Mesh(latheGeo, shellMat);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  group.add(shellMesh);

  // Solid 2D wall cross-section shape for the two cut planes
  const shape = new THREE.Shape();
  shape.moveTo(outerPts[0][0], outerPts[0][1]);
  for (let i = 1; i < outerPts.length; i++) {
    shape.lineTo(outerPts[i][0], outerPts[i][1]);
  }
  for (let i = innerPts.length - 1; i >= 0; i--) {
    shape.lineTo(innerPts[i][0], innerPts[i][1]);
  }
  shape.closePath();

  const capGeo = new THREE.ShapeGeometry(shape, 1);

  // Cap 1: phi = Math.PI / 2 -> lies in +X / Y plane (z = 0)
  const capX = new THREE.Mesh(capGeo, capMat);
  group.add(capX);

  // Cap 2: phi = 0 (2*PI) -> lies in +Z / Y plane (x = 0)
  const capZ = new THREE.Mesh(capGeo, capMat);
  capZ.rotation.y = -Math.PI * 0.5;
  group.add(capZ);

  return group;
}

/** Parabolic Rao Bell Nozzle contour radius r(y) for y in [-1.38, +0.50] */
function raoNozzleOuterRadius(y: number): number {
  const yThroat = 0.50;
  const yExit = -1.38;
  const t = THREE.MathUtils.clamp((yThroat - y) / (yThroat - yExit), 0, 1);
  // Smooth parabolic Rao contour: steep expansion after throat, gently straightening toward exit lip
  const rThroat = 0.36;
  const rExit = 1.04;
  const parabolic = 1.0 - Math.pow(1.0 - t, 1.82);
  return rThroat + (rExit - rThroat) * parabolic;
}

/** Copper main combustion chamber contour r(y) for y in [+0.50, +1.46] */
function chamberRadius(y: number): number {
  const yMin = 0.50;
  const yMax = 1.46;
  const t = THREE.MathUtils.clamp((y - yMin) / (yMax - yMin), 0, 1);
  // Converging throat at y=0.50 (r=0.36) expanding smoothly to cylindrical barrel (r=0.58)
  const s = t < 0.42 ? THREE.MathUtils.smoothstep(t / 0.42, 0, 1) : 1.0;
  return 0.36 + (0.58 - 0.36) * s;
}

interface FlowPathSpec {
  curve: THREE.CatmullRomCurve3;
  color: THREE.Color;
  endColor?: THREE.Color;
  speed: number;
  count: number;
  radius: number;
  category: 'lox' | 'ch4' | 'hotgas' | 'regen';
}

interface ThermalMatEntry {
  mat: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
  baseEmissive: THREE.Color;
  baseEmissiveIntensity: number;
  fireEmissive: THREE.Color;
  fireEmissiveIntensity: number;
  thermalColor: THREE.Color;
  thermalEmissive: THREE.Color;
  thermalEmissiveIntensity: number;
}

export function buildMethaloxEngine(textures: ProceduralTextureSet): EngineRig {
  const root = new THREE.Group();
  const thermalRegistry: ThermalMatEntry[] = [];

  const registerMat = (
    mat: THREE.MeshStandardMaterial,
    cfg: {
      fireEmissive?: number;
      fireIntensity?: number;
      thermalColor: number;
      thermalEmissive: number;
      thermalIntensity: number;
    }
  ): THREE.MeshStandardMaterial => {
    thermalRegistry.push({
      mat,
      baseColor: mat.color.clone(),
      baseEmissive: mat.emissive.clone(),
      baseEmissiveIntensity: mat.emissiveIntensity,
      fireEmissive: new THREE.Color(cfg.fireEmissive ?? 0x000000),
      fireEmissiveIntensity: cfg.fireIntensity ?? 0,
      thermalColor: new THREE.Color(cfg.thermalColor),
      thermalEmissive: new THREE.Color(cfg.thermalEmissive),
      thermalEmissiveIntensity: cfg.thermalIntensity,
    });
    return mat;
  };

  // === SHARED AEROSPACE MATERIALS ===
  const matTitaniumStand = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x3a4454,
      map: textures.standDeckAlbedo,
      bumpMap: textures.standDeckBump,
      bumpScale: 0.015,
      metalness: 0.78,
      roughness: 0.44,
    }),
    { thermalColor: 0x181c2c, thermalEmissive: 0x101830, thermalIntensity: 0.14 }
  );

  const matTitaniumFrame = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x627082,
      map: textures.inconelAlbedo,
      bumpMap: textures.inconelBump,
      bumpScale: 0.012,
      metalness: 0.84,
      roughness: 0.34,
    }),
    { thermalColor: 0x20263a, thermalEmissive: 0x162244, thermalIntensity: 0.16 }
  );

  const matInconel = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x9aa6b5,
      map: textures.inconelAlbedo,
      bumpMap: textures.inconelBump,
      bumpScale: 0.018,
      metalness: 0.88,
      roughness: 0.28,
    }),
    {
      fireEmissive: 0x261522,
      fireIntensity: 0.08,
      thermalColor: 0x452c58,
      thermalEmissive: 0x6e3a18,
      thermalIntensity: 0.34,
    }
  );

  const matInconelDark = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x586372,
      map: textures.inconelAlbedo,
      bumpMap: textures.inconelBump,
      bumpScale: 0.02,
      metalness: 0.86,
      roughness: 0.36,
    }),
    {
      fireEmissive: 0x201018,
      fireIntensity: 0.06,
      thermalColor: 0x2f1e44,
      thermalEmissive: 0x542c16,
      thermalIntensity: 0.28,
    }
  );

  const matNozzleBell = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x7c8796,
      map: textures.inconelAlbedo,
      bumpMap: textures.inconelBump,
      bumpScale: 0.022,
      metalness: 0.86,
      roughness: 0.30,
    }),
    {
      fireEmissive: 0x44224a,
      fireIntensity: 0.22,
      thermalColor: 0x3b2350,
      thermalEmissive: 0xc24a18,
      thermalIntensity: 0.56,
    }
  );

  const matNozzleInner = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0xb8764d,
      map: textures.copperAlbedo,
      bumpMap: textures.copperBump,
      bumpScale: 0.028,
      metalness: 0.84,
      roughness: 0.32,
      side: THREE.DoubleSide,
    }),
    {
      fireEmissive: 0x82365c,
      fireIntensity: 0.42,
      thermalColor: 0x802612,
      thermalEmissive: 0xe6621c,
      thermalIntensity: 0.72,
    }
  );

  const matCopperLiner = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0xc96e3c,
      map: textures.copperAlbedo,
      bumpMap: textures.copperBump,
      bumpScale: 0.032,
      metalness: 0.88,
      roughness: 0.28,
    }),
    {
      fireEmissive: 0xa83b14,
      fireIntensity: 0.34,
      thermalColor: 0x9c2c0e,
      thermalEmissive: 0xdc5e18,
      thermalIntensity: 0.68,
    }
  );

  const matCutCapSteel = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0xadb9c8,
      metalness: 0.86,
      roughness: 0.24,
      side: THREE.DoubleSide,
    }),
    {
      fireEmissive: 0x261d34,
      fireIntensity: 0.12,
      thermalColor: 0x45345e,
      thermalEmissive: 0x7c4016,
      thermalIntensity: 0.32,
    }
  );

  const matCutCapCopper = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc854c,
      metalness: 0.90,
      roughness: 0.22,
      side: THREE.DoubleSide,
    }),
    {
      fireEmissive: 0xb84818,
      fireIntensity: 0.36,
      thermalColor: 0xaa3c12,
      thermalEmissive: 0xe67020,
      thermalIntensity: 0.68,
    }
  );

  const matChrome = new THREE.MeshStandardMaterial({
    color: 0xcbd6e4,
    metalness: 0.94,
    roughness: 0.16,
  });

  const matBraidedHose = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x8995a4,
      map: textures.braidAlbedo,
      bumpMap: textures.braidBump,
      bumpScale: 0.035,
      metalness: 0.85,
      roughness: 0.36,
    }),
    { thermalColor: 0x2a2d48, thermalEmissive: 0x305088, thermalIntensity: 0.24 }
  );

  const matLoxCryo = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x7caac9,
      map: textures.frostAlbedo,
      metalness: 0.24,
      roughness: 0.72,
    }),
    {
      fireEmissive: 0x061b2c,
      fireIntensity: 0.10,
      thermalColor: 0x16327a,
      thermalEmissive: 0x1c68cc,
      thermalIntensity: 0.56,
    }
  );

  const matCh4Cryo = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x62a896,
      map: textures.frostAlbedo,
      metalness: 0.26,
      roughness: 0.68,
    }),
    {
      fireEmissive: 0x051f18,
      fireIntensity: 0.10,
      thermalColor: 0x124858,
      thermalEmissive: 0x1ea898,
      thermalIntensity: 0.52,
    }
  );

  const matHotManifold = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x867066,
      map: textures.inconelAlbedo,
      bumpMap: textures.inconelBump,
      bumpScale: 0.02,
      metalness: 0.82,
      roughness: 0.34,
    }),
    {
      fireEmissive: 0x782e0e,
      fireIntensity: 0.30,
      thermalColor: 0x862a0e,
      thermalEmissive: 0xd85c18,
      thermalIntensity: 0.68,
    }
  );

  const matPreburnerCoreLox = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x52aee8,
      emissive: 0x3686cc,
      emissiveIntensity: 0.52,
      metalness: 0.12,
      roughness: 0.35,
    }),
    {
      fireEmissive: 0x4ca2e6,
      fireIntensity: 0.55,
      thermalColor: 0xe86e20,
      thermalEmissive: 0xe05e18,
      thermalIntensity: 0.68,
    }
  );

  const matPreburnerCoreCh4 = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0xe68236,
      emissive: 0xd4601e,
      emissiveIntensity: 0.52,
      metalness: 0.12,
      roughness: 0.35,
    }),
    {
      fireEmissive: 0xdc621c,
      fireIntensity: 0.56,
      thermalColor: 0xe87622,
      thermalEmissive: 0xdc5c16,
      thermalIntensity: 0.68,
    }
  );

  const matImpellerLox = new THREE.MeshStandardMaterial({
    color: 0x88d4ff,
    metalness: 0.90,
    roughness: 0.18,
    emissive: 0x104870,
    emissiveIntensity: 0.35,
  });

  const matImpellerCh4 = new THREE.MeshStandardMaterial({
    color: 0x62e8c0,
    metalness: 0.90,
    roughness: 0.18,
    emissive: 0x0c4c3a,
    emissiveIntensity: 0.35,
  });

  const matTurbineBlade = new THREE.MeshStandardMaterial({
    color: 0xd99b66,
    metalness: 0.90,
    roughness: 0.22,
    emissive: 0x4d200a,
    emissiveIntensity: 0.28,
  });

  const matIndicatorLox = new THREE.MeshStandardMaterial({
    color: 0x38d6ff,
    emissive: 0x26c8ff,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  const matIndicatorCh4 = new THREE.MeshStandardMaterial({
    color: 0x24e6a8,
    emissive: 0x1cd89a,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  const matHydraulicBody = new THREE.MeshStandardMaterial({
    color: 0x404c5c,
    metalness: 0.84,
    roughness: 0.32,
  });

  const matBolt = new THREE.MeshStandardMaterial({
    color: 0xc2cedc,
    metalness: 0.92,
    roughness: 0.22,
  });

  const matGaugeFace = new THREE.MeshStandardMaterial({
    map: textures.gaugeDial,
    emissive: 0x1e344e,
    emissiveMap: textures.gaugeDial,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.1,
  });

  // =========================================================================
  // 1. HEAVY BRUSHED-TITANIUM STATIC-FIRE TEST STAND & FLAME DEFLECTOR PLINTH
  // =========================================================================
  const standGroup = new THREE.Group();
  root.add(standGroup);

  // Main test-bay deck plinth (y = -3.96 to -4.36)
  const deckGeo = new THREE.BoxGeometry(8.6, 0.40, 7.6);
  const deckMesh = new THREE.Mesh(deckGeo, matTitaniumStand);
  deckMesh.position.set(0, -4.16, -0.3);
  deckMesh.receiveShadow = true;
  standGroup.add(deckMesh);

  // Machined bevel border rails around plinth
  const trimFront = new THREE.Mesh(new THREE.BoxGeometry(8.7, 0.10, 0.14), matTitaniumFrame);
  trimFront.position.set(0, -3.94, 3.52);
  standGroup.add(trimFront);
  const trimBack = trimFront.clone();
  trimBack.position.z = -4.12;
  standGroup.add(trimBack);

  // Recessed water-cooled flame deflector trench chute underneath nozzle
  const trenchBasin = new THREE.Mesh(
    new THREE.CylinderGeometry(1.78, 1.98, 0.28, 36, 1, true),
    matInconelDark
  );
  trenchBasin.position.set(0, -3.86, 0);
  standGroup.add(trenchBasin);

  // Curved steel flame deflector ramp sweeping heat & exhaust cleanly toward rear-left
  const rampPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const x = -0.3 + t * 2.1;
    const y = -3.95 + Math.pow(t, 2.2) * 0.72;
    rampPts.push(new THREE.Vector2(x, y));
  }
  const deflectorCurve = new THREE.Shape();
  deflectorCurve.moveTo(-1.35, -3.95);
  deflectorCurve.quadraticCurveTo(0.0, -3.92, 1.55, -3.38);
  deflectorCurve.lineTo(1.55, -3.50);
  deflectorCurve.quadraticCurveTo(0.0, -4.02, -1.35, -4.02);
  deflectorCurve.closePath();

  const deflectorGeo = new THREE.ExtrudeGeometry(deflectorCurve, {
    depth: 2.2,
    bevelEnabled: false,
  });
  deflectorGeo.translate(0, 0, -1.1);
  const deflectorMesh = new THREE.Mesh(deflectorGeo, matInconelDark);
  deflectorMesh.rotation.y = Math.PI * 0.75;
  deflectorMesh.receiveShadow = true;
  standGroup.add(deflectorMesh);

  // Deflector guide vanes & heat-shield ribs
  for (let i = -3; i <= 3; i++) {
    const vane = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 1.95), matTitaniumFrame);
    vane.position.set(i * 0.36, -3.88, -0.15);
    vane.rotation.y = Math.PI * 0.15;
    standGroup.add(vane);
  }

  // Water-deluge suppression ring around the flame pit rim
  const delugeRing = new THREE.Mesh(new THREE.TorusGeometry(1.84, 0.065, 14, 48), matTitaniumFrame);
  delugeRing.rotation.x = Math.PI * 0.5;
  delugeRing.position.set(0, -3.78, 0);
  standGroup.add(delugeRing);

  // Heavy Cantilevered Open-Front A-Frame Static-Fire Gantry (100% unobstructed front viewing cone!)
  const columnCoords: Array<[number, number, number, number]> = [
    [-3.15, -0.45, -2.25, -0.35], // Mid-left buttress tower
    [3.15, -0.45, 2.25, -0.35],   // Mid-right buttress tower
    [-2.95, -2.55, -2.25, -2.05], // Rear-left main tower
    [2.95, -2.55, 2.25, -2.05],   // Rear-right main tower
  ];
  for (const [bx, bz, tx, tz] of columnCoords) {
    // Anchor footing pad with bolts
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.24, 0.66), matTitaniumFrame);
    foot.position.set(bx, -3.86, bz);
    standGroup.add(foot);

    // Tapered structural leg vector
    const p0 = new THREE.Vector3(bx, -3.76, bz);
    const p1 = new THREE.Vector3(tx, 4.18, tz);
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);

    const col = new THREE.Mesh(new THREE.BoxGeometry(0.26, len, 0.26), matTitaniumFrame);
    col.position.copy(mid);
    col.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    col.castShadow = true;
    col.receiveShadow = true;
    standGroup.add(col);

    // Gusset stiffener flanges along leg
    for (const frac of [0.24, 0.54, 0.82]) {
      const gp = new THREE.Vector3().lerpVectors(p0, p1, frac);
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.10, 0.34), matInconelDark);
      collar.position.copy(gp);
      collar.quaternion.copy(col.quaternion);
      standGroup.add(collar);
    }
  }

  // Rear & Side Cross-Bracing Beams (front 180° stays 100% open!)
  const addBeam = (a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material) => {
    const d = new THREE.Vector3().subVectors(b, a);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, d.length(), 10), mat);
    mesh.position.addVectors(a, b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    standGroup.add(mesh);
  };

  // Rear horizontal & X-brace trusses
  addBeam(new THREE.Vector3(-2.72, -1.1, -2.38), new THREE.Vector3(2.72, -1.1, -2.38), 0.08, matTitaniumFrame);
  addBeam(new THREE.Vector3(-2.46, 1.65, -2.20), new THREE.Vector3(2.46, 1.65, -2.20), 0.08, matTitaniumFrame);
  addBeam(new THREE.Vector3(-2.85, -3.2, -2.48), new THREE.Vector3(2.72, -1.1, -2.38), 0.055, matInconelDark);
  addBeam(new THREE.Vector3(2.85, -3.2, -2.48), new THREE.Vector3(-2.72, -1.1, -2.38), 0.055, matInconelDark);
  addBeam(new THREE.Vector3(-2.72, -1.1, -2.38), new THREE.Vector3(2.46, 1.65, -2.20), 0.055, matInconelDark);
  addBeam(new THREE.Vector3(2.72, -1.1, -2.38), new THREE.Vector3(-2.46, 1.65, -2.20), 0.055, matInconelDark);

  // Side horizontal tie bars & upper cantilever diagonal knee braces (left & right)
  for (const sx of [-1, 1]) {
    addBeam(new THREE.Vector3(sx * 2.86, -1.1, -0.42), new THREE.Vector3(sx * 2.72, -1.1, -2.38), 0.07, matTitaniumFrame);
    addBeam(new THREE.Vector3(sx * 2.55, 1.75, -0.38), new THREE.Vector3(sx * 2.46, 1.65, -2.20), 0.07, matTitaniumFrame);
    // Angled knee strut bracing the forward-cantilevered thrust crown
    addBeam(new THREE.Vector3(sx * 2.38, 2.75, -0.36), new THREE.Vector3(sx * 1.45, 4.12, 0.45), 0.085, matTitaniumFrame);
  }

  // Upper Cantilevered Thrust-Measurement Gantry Crown Deck (y = 4.20)
  const topFrameLeft = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.28, 3.05), matTitaniumFrame);
  topFrameLeft.position.set(-2.25, 4.20, -0.78);
  standGroup.add(topFrameLeft);
  const topFrameRight = topFrameLeft.clone();
  topFrameRight.position.x = 2.25;
  standGroup.add(topFrameRight);

  const topFrameBack = new THREE.Mesh(new THREE.BoxGeometry(4.80, 0.28, 0.32), matTitaniumFrame);
  topFrameBack.position.set(0, 4.20, -2.05);
  standGroup.add(topFrameBack);

  const topFrameFront = new THREE.Mesh(new THREE.BoxGeometry(4.80, 0.24, 0.26), matTitaniumFrame);
  topFrameFront.position.set(0, 4.20, 0.68);
  standGroup.add(topFrameFront);

  // Overhead Cross-Bridge Load-Cell Ring supporting the Gimbal Mount
  const bridgeBeamX = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.24, 0.62), matInconelDark);
  bridgeBeamX.position.set(0, 4.20, 0);
  standGroup.add(bridgeBeamX);
  const bridgeBeamZ = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 2.76), matInconelDark);
  bridgeBeamZ.position.set(0, 4.20, -0.68);
  standGroup.add(bridgeBeamZ);

  const thrustCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.82, 0.34, 32), matTitaniumFrame);
  thrustCollar.position.set(0, 4.12, 0);
  standGroup.add(thrustCollar);

  // Rear Insulated Titanium Cryogenic Feed Standpipes & Pressure Gauges (dark metallic, crisp color collars)
  const buildStandPipe = (x: number, matLed: THREE.Material) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 7.6, 16), matInconelDark);
    pipe.position.set(x, 0.2, -2.18);
    standGroup.add(pipe);

    // Subtle identification band rings
    for (const ry of [-1.2, 0.6, 2.6]) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.128, 0.08, 16), matTitaniumFrame);
      collar.position.set(x, ry, -2.18);
      standGroup.add(collar);
    }

    // Valve manifold block + aerospace pressure gauge
    const vBlock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.32), matInconelDark);
    vBlock.position.set(x, 1.45, -2.02);
    standGroup.add(vBlock);

    const gaugeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 24), matTitaniumFrame);
    gaugeBody.rotation.x = Math.PI * 0.5;
    gaugeBody.position.set(x, 1.52, -1.84);
    standGroup.add(gaugeBody);

    const gaugeFace = new THREE.Mesh(new THREE.CircleGeometry(0.125, 24), matGaugeFace);
    gaugeFace.position.set(x, 1.52, -1.798);
    standGroup.add(gaugeFace);

    const led = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 12), matLed);
    led.position.set(x, 1.24, -1.84);
    standGroup.add(led);
  };
  buildStandPipe(-1.72, matIndicatorLox);
  buildStandPipe(1.72, matIndicatorCh4);

  // =========================================================================
  // 2. GIMBALED ENGINE ROOT (pivots smoothly at cardan gimbal y = +3.68)
  // =========================================================================
  const enginePivot = new THREE.Group();
  enginePivot.position.set(0, 3.68, 0);
  root.add(enginePivot);

  // Helper offset: inside enginePivot, world y = localY + 3.68 -> so localY = worldY - 3.68.
  // Let's keep a clean inner engineAssembly translated by (0, -3.68, 0) so all component coordinates
  // stay in intuitive world-Y coordinates!
  const engineAssembly = new THREE.Group();
  engineAssembly.position.set(0, -3.68, 0);
  enginePivot.add(engineAssembly);

  // -------------------------------------------------------------------------
  // SUBGROUP A: GIMBAL MOUNT & HYDRAULIC TVC ACTUATORS (explodes UP)
  // -------------------------------------------------------------------------
  const gimbalGroup = new THREE.Group();
  engineAssembly.add(gimbalGroup);

  // Spherical cardan gimbal crosshead
  const gimbalCore = new THREE.Mesh(new THREE.SphereGeometry(0.34, 28, 24), matInconel);
  gimbalCore.position.set(0, 3.68, 0);
  gimbalGroup.add(gimbalCore);

  const gimbalRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.065, 16, 36), matTitaniumFrame);
  gimbalRing1.position.set(0, 3.68, 0);
  gimbalGroup.add(gimbalRing1);

  const gimbalRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.065, 16, 36), matTitaniumFrame);
  gimbalRing2.rotation.y = Math.PI * 0.5;
  gimbalRing2.position.set(0, 3.68, 0);
  gimbalGroup.add(gimbalRing2);

  // Upper machined thrust cone & 24-bolt flange
  const thrustCone = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.44, 0.42, 32), matInconel);
  thrustCone.position.set(0, 3.86, 0);
  gimbalGroup.add(thrustCone);

  const topFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.08, 36), matTitaniumFrame);
  topFlange.position.set(0, 3.98, 0);
  gimbalGroup.add(topFlange);

  const boltGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.07, 6);
  const flangeBolts = new THREE.InstancedMesh(boltGeo, matBolt, 24);
  const tmpMat4 = new THREE.Matrix4();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    tmpMat4.makeTranslation(Math.cos(a) * 0.65, 4.02, Math.sin(a) * 0.65);
    flangeBolts.setMatrixAt(i, tmpMat4);
  }
  flangeBolts.instanceMatrix.needsUpdate = true;
  gimbalGroup.add(flangeBolts);

  // Lower thrust strut dome linking gimbal down to main injector
  const thrustYoke = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.56, 0.74, 24), matInconelDark);
  thrustYoke.position.set(0, 3.16, 0);
  gimbalGroup.add(thrustYoke);

  // Twin Hydraulic TVC Actuators (dynamically articulate when gimbal flexes!)
  interface TvcActuatorRig {
    topStandPos: THREE.Vector3;
    bottomEngineLocal: THREE.Vector3;
    barrelMesh: THREE.Group;
    pistonMesh: THREE.Group;
  }
  const tvcActuators: TvcActuatorRig[] = [];

  const createTvcActuator = (topWorld: THREE.Vector3, bottomLocal: THREE.Vector3): TvcActuatorRig => {
    const barrelGroup = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 1.38, 20), matHydraulicBody);
    barrel.position.y = 0.69;
    barrelGroup.add(barrel);

    // Hydraulic servo valve block + nitrogen accumulator bottle on barrel side
    const servo = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.14), matTitaniumFrame);
    servo.position.set(0.11, 0.42, 0);
    barrelGroup.add(servo);
    const accum = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.24, 8, 16), matInconel);
    accum.position.set(-0.12, 0.54, 0);
    barrelGroup.add(accum);

    // Clevis mount ear
    const topEar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 14), matInconel);
    topEar.rotation.z = Math.PI * 0.5;
    barrelGroup.add(topEar);

    const pistonGroup = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 1.55, 16), matChrome);
    rod.position.y = 0.775;
    pistonGroup.add(rod);
    const botEar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 14), matInconel);
    botEar.rotation.z = Math.PI * 0.5;
    pistonGroup.add(botEar);

    // Attach to root so TVC bridges stationary gantry lug -> moving gimbaled engine lug!
    root.add(barrelGroup);
    root.add(pistonGroup);

    return { topStandPos: topWorld, bottomEngineLocal: bottomLocal, barrelMesh: barrelGroup, pistonMesh: pistonGroup };
  };

  tvcActuators.push(
    createTvcActuator(new THREE.Vector3(-1.42, 4.02, 0.82), new THREE.Vector3(-0.76, 1.48, 0.38)),
    createTvcActuator(new THREE.Vector3(1.42, 4.02, -0.82), new THREE.Vector3(0.76, 1.48, -0.38))
  );

  // Braided cryogenic umbilical flex hoses arching from top frame to upper manifolds
  const addCurvedPipe = (
    parent: THREE.Object3D,
    pts: THREE.Vector3[],
    radius: number,
    mat: THREE.Material,
    tubularSegments = 28
  ) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, 14, false);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return curve;
  };

  addCurvedPipe(
    gimbalGroup,
    [
      new THREE.Vector3(-0.56, 3.92, -0.35),
      new THREE.Vector3(-0.92, 3.72, -0.58),
      new THREE.Vector3(-1.10, 3.36, -0.22),
    ],
    0.055,
    matBraidedHose
  );
  addCurvedPipe(
    gimbalGroup,
    [
      new THREE.Vector3(0.56, 3.92, -0.35),
      new THREE.Vector3(0.92, 3.72, -0.58),
      new THREE.Vector3(1.10, 3.36, -0.22),
    ],
    0.055,
    matBraidedHose
  );

  // -------------------------------------------------------------------------
  // SUBGROUP B & C: DUAL FULL-FLOW TURBOPUMPS & PREBURNERS (LOX Left, CH4 Right)
  // -------------------------------------------------------------------------
  const spinningRotors: Array<{ obj: THREE.Object3D; dir: number; speedMul: number }> = [];

  const buildTurbopumpAssembly = (side: 'lox' | 'ch4'): THREE.Group => {
    const isLox = side === 'lox';
    const sx = isLox ? -1 : 1;
    const grp = new THREE.Group();
    grp.position.set(sx * 1.12, 2.48, 0.04);

    const matCryo = isLox ? matLoxCryo : matCh4Cryo;
    const matImp = isLox ? matImpellerLox : matImpellerCh4;
    const matInd = isLox ? matIndicatorLox : matIndicatorCh4;
    const matPbCore = isLox ? matPreburnerCoreLox : matPreburnerCoreCh4;

    // 1. Preburner Chamber (top section, y = +0.46 to +1.05 local) with 90° cutaway
    const pbOuter: Array<[number, number]> = [
      [0.24, 0.36],
      [0.34, 0.48],
      [0.36, 0.88],
      [0.28, 1.04],
      [0.18, 1.10],
    ];
    const pbInner: Array<[number, number]> = [
      [0.18, 0.36],
      [0.27, 0.48],
      [0.29, 0.88],
      [0.21, 1.00],
      [0.12, 1.06],
    ];
    const preburnerShell = buildCutawayShell(pbOuter, pbInner, 28, matInconel, matCutCapSteel);
    // Rotate left pump cutaway slightly so both left & right cutaways face the front-right Hero camera!
    preburnerShell.rotation.y = isLox ? -0.18 : 0.12;
    grp.add(preburnerShell);

    // Preburner glowing internal gas core visible in cutaway
    const pbCore = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.56, 20), matPbCore);
    pbCore.position.y = 0.72;
    grp.add(pbCore);

    // Preburner coaxial igniter cap + bolt ring
    const pbFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.06, 28), matInconelDark);
    pbFlange.position.y = 0.44;
    grp.add(pbFlange);

    // Glowing cryogenic indicator collar ring
    const indRing = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.022, 10, 36), matInd);
    indRing.rotation.x = Math.PI * 0.5;
    indRing.position.y = 0.92;
    grp.add(indRing);

    // 2. High-Speed Turbopump Housing & Volute (y = -0.34 to +0.36 local) with precision cutaway
    const volOuter: Array<[number, number]> = [
      [0.22, -0.38],
      [0.44, -0.26],
      [0.48, -0.06],
      [0.42, 0.10],
      [0.36, 0.24],
      [0.32, 0.38],
    ];
    const volInner: Array<[number, number]> = [
      [0.15, -0.38],
      [0.36, -0.26],
      [0.40, -0.06],
      [0.34, 0.10],
      [0.28, 0.24],
      [0.24, 0.38],
    ];
    const voluteShell = buildCutawayShell(volOuter, volInner, 32, matInconelDark, matCutCapSteel);
    voluteShell.rotation.y = isLox ? -0.18 : 0.12;
    grp.add(voluteShell);

    // 3. Spinning Dual-Stage Shaft + 12-Blade Centrifugal Impeller + 24-Blade Gas Turbine Rotor
    const rotorGroup = new THREE.Group();
    grp.add(rotorGroup);

    // Central titanium high-speed shaft
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.96, 18), matChrome);
    shaft.position.y = 0.04;
    rotorGroup.add(shaft);

    // Labyrinth seal divider collar between hot turbine (top) & cryo impeller (bottom)
    const sealCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.10, 20), matTitaniumFrame);
    sealCollar.position.y = 0.11;
    rotorGroup.add(sealCollar);

    // Centrifugal Impeller Hub (bottom stage, y = -0.14)
    const impHub = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.24, 24), matImp);
    impHub.position.y = -0.14;
    rotorGroup.add(impHub);

    const impBackplate = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.032, 28), matImp);
    impBackplate.position.y = -0.22;
    rotorGroup.add(impBackplate);

    // 12 Curved Swept Centrifugal Impeller Blades
    const bladeGeo = new THREE.BoxGeometry(0.18, 0.14, 0.024);
    for (let b = 0; b < 12; b++) {
      const a = (b / 12) * Math.PI * 2;
      const blade = new THREE.Mesh(bladeGeo, matImp);
      blade.position.set(Math.cos(a) * 0.24, -0.15, Math.sin(a) * 0.24);
      blade.rotation.y = -a + 0.48; // Swept centrifugal curvature
      blade.rotation.z = 0.24;
      rotorGroup.add(blade);
    }

    // Inducer auger fins at pump inlet nose
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.018), matChrome);
      fin.position.set(Math.cos(a) * 0.11, -0.32, Math.sin(a) * 0.11);
      fin.rotation.y = -a;
      fin.rotation.x = 0.55;
      rotorGroup.add(fin);
    }

    // Upper High-Pressure Gas Turbine Disc + 24 Angled Impulse Blades (y = +0.26)
    const turbDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.055, 24), matTurbineBlade);
    turbDisc.position.y = 0.26;
    rotorGroup.add(turbDisc);

    const tBladeGeo = new THREE.BoxGeometry(0.095, 0.085, 0.016);
    for (let tb = 0; tb < 24; tb++) {
      const a = (tb / 24) * Math.PI * 2;
      const tBlade = new THREE.Mesh(tBladeGeo, matTurbineBlade);
      tBlade.position.set(Math.cos(a) * 0.27, 0.26, Math.sin(a) * 0.27);
      tBlade.rotation.y = -a;
      tBlade.rotation.x = 0.42;
      rotorGroup.add(tBlade);
    }

    spinningRotors.push({ obj: rotorGroup, dir: isLox ? 1 : -1, speedMul: isLox ? 1.0 : 1.12 });

    // 4. Frosted Cryogenic Inlet Feed Elbow entering top-outer side
    addCurvedPipe(
      grp,
      [
        new THREE.Vector3(sx * 0.42, 1.32, -0.78),
        new THREE.Vector3(sx * 0.36, 1.24, -0.24),
        new THREE.Vector3(0.0, 1.10, 0.0),
      ],
      0.13,
      matCryo,
      20
    );

    // Lower frosted cryogenic suction duct
    addCurvedPipe(
      grp,
      [
        new THREE.Vector3(0.0, -0.38, 0.0),
        new THREE.Vector3(sx * 0.26, -0.58, -0.22),
        new THREE.Vector3(sx * 0.48, -0.62, -0.56),
      ],
      0.11,
      matCryo,
      18
    );

    // 5. Insulated Hot-Gas Transfer Manifold curving from turbine outlet inward into Main Injector Dome
    addCurvedPipe(
      grp,
      [
        new THREE.Vector3(-sx * 0.24, 0.22, -0.08),
        new THREE.Vector3(-sx * 0.52, -0.14, -0.12),
        new THREE.Vector3(-sx * 0.68, -0.56, -0.06),
        new THREE.Vector3(-sx * 0.78, -0.78, 0.0),
      ],
      0.145,
      matHotManifold,
      24
    );

    // Thermal expansion bellows rings along the hot-gas transfer manifold
    for (let r = 0; r < 4; r++) {
      const t = 0.25 + r * 0.16;
      const bRing = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.022, 10, 24), matTitaniumFrame);
      bRing.position.set(-sx * (0.36 + t * 0.32), 0.06 - t * 0.78, -0.08);
      bRing.rotation.z = sx * 0.55;
      grp.add(bRing);
    }

    // Flange bolt collar on pump discharge
    const dischRing = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 20), matTitaniumFrame);
    dischRing.position.set(0, -0.40, 0);
    grp.add(dischRing);

    return grp;
  };

  const loxPumpGroup = buildTurbopumpAssembly('lox');
  const ch4PumpGroup = buildTurbopumpAssembly('ch4');
  engineAssembly.add(loxPumpGroup);
  engineAssembly.add(ch4PumpGroup);

  // Extra CH4 Regenerative Cooling Downcomer & Return Riser connecting CH4 pump to Bell Nozzle Skirt
  const ch4PlumbingGroup = new THREE.Group();
  engineAssembly.add(ch4PlumbingGroup);

  // Downcomer (cold emerald-teal CH4 from CH4 pump down rear-right exterior to nozzle exit torus)
  addCurvedPipe(
    ch4PlumbingGroup,
    [
      new THREE.Vector3(1.42, 1.92, -0.28),
      new THREE.Vector3(1.36, 1.15, -0.58),
      new THREE.Vector3(1.16, 0.20, -0.66),
      new THREE.Vector3(1.06, -0.68, -0.52),
      new THREE.Vector3(0.92, -1.32, -0.48),
    ],
    0.072,
    matCh4Cryo,
    32
  );
  // Heated CH4 return manifold from upper nozzle jacket back to CH4 preburner
  addCurvedPipe(
    ch4PlumbingGroup,
    [
      new THREE.Vector3(0.70, 0.62, -0.36),
      new THREE.Vector3(1.08, 1.24, -0.34),
      new THREE.Vector3(1.22, 2.08, -0.22),
      new THREE.Vector3(1.16, 2.86, -0.12),
    ],
    0.068,
    matHotManifold,
    26
  );

  // -------------------------------------------------------------------------
  // SUBGROUP D: MAIN INJECTOR DOME & COAXIAL SWIRL INJECTOR PLATE (explodes UP)
  // -------------------------------------------------------------------------
  const injectorGroup = new THREE.Group();
  engineAssembly.add(injectorGroup);

  // Forged titanium main injector pressure dome (y = +1.50 to +2.06) with 90° cutaway
  const domeOuter: Array<[number, number]> = [
    [0.68, 1.48],
    [0.68, 1.66],
    [0.58, 1.90],
    [0.40, 2.06],
    [0.24, 2.12],
  ];
  const domeInner: Array<[number, number]> = [
    [0.58, 1.48],
    [0.58, 1.64],
    [0.48, 1.84],
    [0.30, 1.96],
    [0.14, 2.00],
  ];
  const injectorDome = buildCutawayShell(domeOuter, domeInner, 36, matInconel, matCutCapSteel);
  injectorGroup.add(injectorDome);

  // Heavy Copper-Bronze Coaxial Swirl Injector Plate (y = +1.44 to +1.54)
  const plateGeo = new THREE.CylinderGeometry(0.575, 0.575, 0.095, 36);
  const injectorPlate = new THREE.Mesh(plateGeo, matCopperLiner);
  injectorPlate.position.y = 1.49;
  injectorGroup.add(injectorPlate);

  // 96 Instanced Coaxial Swirl Injector Orifices protruding cleanly beneath the injector plate!
  const nozzleOrificeGeo = new THREE.CylinderGeometry(0.017, 0.022, 0.09, 8);
  const orificeRings = [
    { r: 0.11, count: 6 },
    { r: 0.21, count: 12 },
    { r: 0.31, count: 18 },
    { r: 0.41, count: 26 },
    { r: 0.50, count: 34 },
  ];
  const totalOrifices = orificeRings.reduce((acc, item) => acc + item.count, 0);
  const orificesInst = new THREE.InstancedMesh(nozzleOrificeGeo, matChrome, totalOrifices);
  let oi = 0;
  for (const ring of orificeRings) {
    for (let j = 0; j < ring.count; j++) {
      const a = (j / ring.count) * Math.PI * 2;
      tmpMat4.makeTranslation(Math.cos(a) * ring.r, 1.425, Math.sin(a) * ring.r);
      orificesInst.setMatrixAt(oi++, tmpMat4);
    }
  }
  orificesInst.instanceMatrix.needsUpdate = true;
  injectorGroup.add(orificesInst);

  // Central Spark / Torch Igniter Unit
  const torchIgniter = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.36, 16), matChrome);
  torchIgniter.position.y = 1.62;
  injectorGroup.add(torchIgniter);

  // Main Injector Flange Ring + 28 Bolts
  const injFlange = new THREE.Mesh(
    new THREE.CylinderGeometry(0.74, 0.74, 0.085, 36, 1, false, CUT_PHI_START, CUT_PHI_LENGTH),
    matTitaniumFrame
  );
  injFlange.position.y = 1.52;
  injectorGroup.add(injFlange);

  const injBolts = new THREE.InstancedMesh(boltGeo, matBolt, 21);
  for (let i = 0; i < 21; i++) {
    const a = CUT_PHI_START + 0.08 + (i / 20) * (CUT_PHI_LENGTH - 0.16);
    tmpMat4.makeTranslation(Math.sin(a) * 0.70, 1.57, Math.cos(a) * 0.70);
    injBolts.setMatrixAt(i, tmpMat4);
  }
  injBolts.instanceMatrix.needsUpdate = true;
  injectorGroup.add(injBolts);

  // -------------------------------------------------------------------------
  // SUBGROUP E: OUTER STRUCTURAL CHAMBER JACKET & BRAIDED PLUMBING (stays anchored)
  // -------------------------------------------------------------------------
  const chamberJacketGroup = new THREE.Group();
  engineAssembly.add(chamberJacketGroup);

  const jacketOuter: Array<[number, number]> = [];
  const jacketInner: Array<[number, number]> = [];
  for (let i = 0; i <= 16; i++) {
    const y = 0.50 + (i / 16) * 0.96;
    const r = chamberRadius(y);
    jacketOuter.push([r + 0.115, y]);
    jacketInner.push([r + 0.055, y]);
  }
  const jacketShell = buildCutawayShell(jacketOuter, jacketInner, 40, matInconel, matCutCapSteel);
  chamberJacketGroup.add(jacketShell);

  // Circumferential Structural Strengthening Rings around Chamber Jacket
  for (const ry of [0.68, 0.98, 1.28]) {
    const r = chamberRadius(ry) + 0.13;
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.028, 12, 40, CUT_PHI_LENGTH),
      matTitaniumFrame
    );
    band.rotation.x = Math.PI * 0.5;
    band.rotation.z = -CUT_PHI_START + Math.PI * 0.5;
    band.position.y = ry;
    chamberJacketGroup.add(band);
  }

  // Dense Exterior Braided Flex Hoses, Cryogenic Check Valves & Pressure Transducers (on non-cutaway 270°)
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * 0.72 + (i / 5) * Math.PI * 1.08;
    const rTop = 0.75;
    const rMid = 0.84;
    const rBot = 0.58;
    addCurvedPipe(
      chamberJacketGroup,
      [
        new THREE.Vector3(Math.sin(a) * rTop, 1.44, Math.cos(a) * rTop),
        new THREE.Vector3(Math.sin(a + 0.12) * rMid, 1.04, Math.cos(a + 0.12) * rMid),
        new THREE.Vector3(Math.sin(a + 0.06) * rBot, 0.58, Math.cos(a + 0.06) * rBot),
      ],
      0.028,
      matBraidedHose,
      18
    );

    // Cryogenic check valve & transducer boss
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.14, 12), matInconelDark);
    valve.position.set(Math.sin(a + 0.1) * (rMid + 0.03), 1.06, Math.cos(a + 0.1) * (rMid + 0.03));
    valve.rotation.z = 0.35;
    chamberJacketGroup.add(valve);

    const sensor = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.10, 10), matChrome);
    sensor.position.set(Math.sin(a) * (rTop + 0.04), 1.30, Math.cos(a) * (rTop + 0.04));
    sensor.rotation.set(Math.cos(a) * 1.1, 0, -Math.sin(a) * 1.1);
    chamberJacketGroup.add(sensor);
  }

  // -------------------------------------------------------------------------
  // SUBGROUP F: MILLED COPPER-ALLOY MAIN COMBUSTION LINER (slides OUT in Explode!)
  // -------------------------------------------------------------------------
  const copperLinerGroup = new THREE.Group();
  engineAssembly.add(copperLinerGroup);

  const linerOuter: Array<[number, number]> = [];
  const linerInner: Array<[number, number]> = [];
  for (let i = 0; i <= 18; i++) {
    const y = 0.48 + (i / 18) * 0.96;
    const r = chamberRadius(y);
    linerOuter.push([r + 0.048, y]);
    linerInner.push([r - 0.042, y]);
  }
  const copperLinerShell = buildCutawayShell(linerOuter, linerInner, 44, matCopperLiner, matCutCapCopper);
  copperLinerGroup.add(copperLinerShell);

  // 36 Milled 3D External Copper Micro-Cooling Channel Ribs wrapping the copper liner
  const ribMat = matCopperLiner;
  for (let i = 0; i < 36; i++) {
    const phi = CUT_PHI_START + 0.05 + (i / 35) * (CUT_PHI_LENGTH - 0.10);
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 10; s++) {
      const y = 0.50 + (s / 10) * 0.92;
      const r = chamberRadius(y) + 0.050;
      pts.push(new THREE.Vector3(Math.sin(phi) * r, y, Math.cos(phi) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const ribGeo = new THREE.TubeGeometry(curve, 12, 0.009, 5, false);
    const ribMesh = new THREE.Mesh(ribGeo, ribMat);
    copperLinerGroup.add(ribMesh);
  }

  // Internal Volumetric Combustion Flame Core visible inside the 90° cutaway chamber!
  const plumeUniforms: PlumeUniforms = {
    uTime: { value: 0 },
    uThrottle: { value: 1.0 },
    uThermal: { value: 0.0 },
    uIntensity: { value: 1.08 },
  };
  const chamberFlameMat = createChamberFlameMaterial(plumeUniforms);
  const chamberCorePts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const y = 0.42 + (i / 14) * 0.96;
    const r = chamberRadius(Math.max(y, 0.50)) - 0.10;
    chamberCorePts.push(new THREE.Vector2(Math.max(r, 0.16), y));
  }
  const chamberCoreGeo = new THREE.LatheGeometry(chamberCorePts, 28);
  const chamberFlameMesh = new THREE.Mesh(chamberCoreGeo, chamberFlameMat);
  chamberFlameMesh.renderOrder = 3;
  copperLinerGroup.add(chamberFlameMesh);

  // -------------------------------------------------------------------------
  // SUBGROUP G: REGENERATIVE-COOLING PARABOLIC RAO BELL NOZZLE (explodes DOWN)
  // -------------------------------------------------------------------------
  const nozzleGroup = new THREE.Group();
  engineAssembly.add(nozzleGroup);

  const bellOuter: Array<[number, number]> = [];
  const bellInner: Array<[number, number]> = [];
  const bellSteps = 26;
  for (let i = 0; i <= bellSteps; i++) {
    const y = -1.38 + (i / bellSteps) * (0.50 - -1.38);
    const rOut = raoNozzleOuterRadius(y);
    const wall = 0.068 - ((0.50 - y) / 1.88) * 0.016;
    bellOuter.push([rOut, y]);
    bellInner.push([rOut - wall, y]);
  }
  const nozzleBellShell = buildCutawayShell(bellOuter, bellInner, 56, matNozzleBell, matCutCapSteel);
  nozzleGroup.add(nozzleBellShell);

  // Dedicated copper-alloy regenerative inner wall skin along the cutaway interior for rich warm metallic contrast
  const innerSkinPts = bellInner.map(([r, y]) => new THREE.Vector2(r - 0.004, y));
  const innerSkinGeo = new THREE.LatheGeometry(innerSkinPts, 52, CUT_PHI_START, CUT_PHI_LENGTH);
  const innerSkinMesh = new THREE.Mesh(innerSkinGeo, matNozzleInner);
  nozzleGroup.add(innerSkinMesh);

  // 48 Crisp 3D Longitudinal Regenerative Micro-Cooling Channels milled along the nozzle wall
  const matMicroChannel = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x3ecfb2,
      emissive: 0x16806c,
      emissiveIntensity: 0.42,
      metalness: 0.65,
      roughness: 0.28,
    }),
    {
      fireEmissive: 0x22a88e,
      fireIntensity: 0.48,
      thermalColor: 0x20a898,
      thermalEmissive: 0x24d8b2,
      thermalIntensity: 0.72,
    }
  );

  // Exposed micro-cooling tubes right along the two cut-plane faces + outer cutaway rib showcase!
  for (let c = 0; c < 44; c++) {
    const phi = CUT_PHI_START + 0.03 + (c / 43) * (CUT_PHI_LENGTH - 0.06);
    const isNearCutEdge = c < 5 || c > 38;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 12; s++) {
      const y = -1.34 + (s / 12) * 1.80;
      const r = raoNozzleOuterRadius(y) + (isNearCutEdge ? 0.006 : 0.004);
      pts.push(new THREE.Vector3(Math.sin(phi) * r, y, Math.cos(phi) * r));
    }
    const chCurve = new THREE.CatmullRomCurve3(pts);
    const chGeo = new THREE.TubeGeometry(chCurve, 14, isNearCutEdge ? 0.011 : 0.0075, 5, false);
    const chMesh = new THREE.Mesh(chGeo, isNearCutEdge ? matMicroChannel : matCopperLiner);
    nozzleGroup.add(chMesh);
  }

  // 7 Crisp 3D Circumferential Stiffening Bands (加强箍) wrapped cleanly around the Rao Bell
  const bandYs = [0.22, -0.04, -0.30, -0.56, -0.82, -1.06, -1.28];
  for (let bi = 0; bi < bandYs.length; bi++) {
    const by = bandYs[bi];
    const br = raoNozzleOuterRadius(by) + 0.028;
    const thickness = bi === bandYs.length - 1 ? 0.038 : 0.026;
    const bandLathePts: THREE.Vector2[] = [
      new THREE.Vector2(br - 0.014, by - thickness * 0.65),
      new THREE.Vector2(br + thickness, by - thickness * 0.48),
      new THREE.Vector2(br + thickness, by + thickness * 0.48),
      new THREE.Vector2(br - 0.014, by + thickness * 0.65),
    ];
    const bandGeo = new THREE.LatheGeometry(bandLathePts, 52, CUT_PHI_START, CUT_PHI_LENGTH);
    const bandMesh = new THREE.Mesh(bandGeo, matTitaniumFrame);
    bandMesh.castShadow = true;
    nozzleGroup.add(bandMesh);
  }

  // Lower Nozzle Exit Regenerative Collector Torus Manifold (喷管出口集流环)
  const exitTorusPts: THREE.Vector2[] = [];
  const exitR = raoNozzleOuterRadius(-1.35) + 0.055;
  for (let k = 0; k <= 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    exitTorusPts.push(new THREE.Vector2(exitR + Math.cos(a) * 0.055, -1.34 + Math.sin(a) * 0.055));
  }
  const exitTorusGeo = new THREE.LatheGeometry(exitTorusPts, 52, CUT_PHI_START, CUT_PHI_LENGTH);
  const exitTorus = new THREE.Mesh(exitTorusGeo, matCh4Cryo);
  nozzleGroup.add(exitTorus);

  // -------------------------------------------------------------------------
  // SUBGROUP H: ANIMATED FULL-FLOW PROPELLANT STREAMS (LOX / CH4 / HOT GAS)
  // -------------------------------------------------------------------------
  const flowGroup = new THREE.Group();
  engineAssembly.add(flowGroup);

  const flowSpecs: FlowPathSpec[] = [
    // LOX Ice-Blue Feed -> LOX Pump -> LOX Preburner
    {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.55, 3.82, -0.78),
        new THREE.Vector3(-1.46, 3.68, -0.22),
        new THREE.Vector3(-1.12, 3.45, 0.04),
        new THREE.Vector3(-1.12, 2.38, 0.04),
      ]),
      color: new THREE.Color(0x38d6ff),
      speed: 0.42,
      count: 26,
      radius: 0.032,
      category: 'lox',
    },
    // Oxygen-Rich Hot Gas Transfer Manifold -> Main Injector Dome
    {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.12, 3.12, 0.04),
        new THREE.Vector3(-0.88, 2.66, -0.04),
        new THREE.Vector3(-0.62, 2.30, -0.08),
        new THREE.Vector3(-0.44, 1.92, -0.04),
        new THREE.Vector3(-0.28, 1.56, 0.04),
      ]),
      color: new THREE.Color(0x6ecaff),
      endColor: new THREE.Color(0xff9c3b),
      speed: 0.56,
      count: 24,
      radius: 0.034,
      category: 'hotgas',
    },
    // CH4 Emerald-Teal Feed -> CH4 Pump -> Downcomer to Nozzle Exit Lip
    {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.55, 3.82, -0.78),
        new THREE.Vector3(1.46, 3.68, -0.22),
        new THREE.Vector3(1.12, 3.45, 0.04),
        new THREE.Vector3(1.12, 2.32, 0.04),
        new THREE.Vector3(1.42, 1.92, -0.28),
        new THREE.Vector3(1.36, 1.15, -0.58),
        new THREE.Vector3(1.16, 0.20, -0.66),
        new THREE.Vector3(1.06, -0.68, -0.52),
        new THREE.Vector3(0.92, -1.32, -0.48),
      ]),
      color: new THREE.Color(0x24e6a8),
      speed: 0.32,
      count: 42,
      radius: 0.030,
      category: 'ch4',
    },
    // Regenerative Cooling Micro-Channels Flowing UP along the Exposed Cutaway Wall!
    {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(raoNozzleOuterRadius(-1.32) + 0.02, -1.32, 0.02),
        new THREE.Vector3(raoNozzleOuterRadius(-0.92) + 0.02, -0.92, 0.02),
        new THREE.Vector3(raoNozzleOuterRadius(-0.45) + 0.02, -0.45, 0.02),
        new THREE.Vector3(raoNozzleOuterRadius(0.05) + 0.02, 0.05, 0.02),
        new THREE.Vector3(raoNozzleOuterRadius(0.45) + 0.02, 0.45, 0.02),
        new THREE.Vector3(0.70, 0.68, -0.28),
        new THREE.Vector3(1.14, 1.45, -0.28),
        new THREE.Vector3(1.16, 2.86, -0.06),
      ]),
      color: new THREE.Color(0x24e6a8),
      endColor: new THREE.Color(0xff9b38),
      speed: 0.44,
      count: 34,
      radius: 0.026,
      category: 'regen',
    },
    // Second Regenerative Cooling Stream on the +Z Cutaway Edge!
    {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.02, -1.32, raoNozzleOuterRadius(-1.32) + 0.02),
        new THREE.Vector3(0.02, -0.88, raoNozzleOuterRadius(-0.88) + 0.02),
        new THREE.Vector3(0.02, -0.36, raoNozzleOuterRadius(-0.36) + 0.02),
        new THREE.Vector3(0.02, 0.14, raoNozzleOuterRadius(0.14) + 0.02),
        new THREE.Vector3(0.02, 0.48, raoNozzleOuterRadius(0.48) + 0.02),
      ]),
      color: new THREE.Color(0x24e6a8),
      endColor: new THREE.Color(0xffa442),
      speed: 0.52,
      count: 20,
      radius: 0.024,
      category: 'regen',
    },
    // Fuel-Rich Hot Gas Transfer Manifold -> Main Injector Dome
    {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.12, 3.12, 0.04),
        new THREE.Vector3(0.88, 2.66, -0.04),
        new THREE.Vector3(0.62, 2.30, -0.08),
        new THREE.Vector3(0.44, 1.92, -0.04),
        new THREE.Vector3(0.28, 1.56, 0.04),
      ]),
      color: new THREE.Color(0xff8432),
      endColor: new THREE.Color(0xffb44c),
      speed: 0.56,
      count: 24,
      radius: 0.034,
      category: 'hotgas',
    },
  ];

  // Subtle translucent luminous guide tubes along flow paths (especially clear in Chilldown mode!)
  const flowTubeMats: THREE.MeshBasicMaterial[] = [];
  for (const spec of flowSpecs) {
    const tubeGeo = new THREE.TubeGeometry(spec.curve, 36, spec.radius * 0.52, 8, false);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: spec.color,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    flowTubeMats.push(tubeMat);
    flowGroup.add(new THREE.Mesh(tubeGeo, tubeMat));
  }

  // Instanced glowing propellant flow beads
  const totalBeads = flowSpecs.reduce((sum, s) => sum + s.count, 0);
  const beadGeo = new THREE.SphereGeometry(1, 8, 8);
  const beadMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flowBeads = new THREE.InstancedMesh(beadGeo, beadMat, totalBeads);
  flowBeads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  flowBeads.renderOrder = 4;
  flowGroup.add(flowBeads);

  // -------------------------------------------------------------------------
  // SUBGROUP I: VOLUMETRIC METHALOX MACH-DIAMOND EXHAUST PLUME
  // -------------------------------------------------------------------------
  const plumeGroup = new THREE.Group();
  engineAssembly.add(plumeGroup);

  const plumeTopY = -1.32;
  const plumeLength = 2.48; // Reaches cleanly down to y = -3.80 above flame deflector trench
  const plumeCoreMat = createPlumeCoreMaterial(plumeUniforms);
  const plumeSheathMat = createPlumeSheathMaterial(plumeUniforms);

  // Tapered supersonic Mach-diamond core cylinder (single clean layer -> ZERO whiteout stacking!)
  const coreGeo = new THREE.CylinderGeometry(0.76, 0.30, plumeLength, 44, 64, true);
  coreGeo.translate(0, -plumeLength * 0.5, 0);
  const plumeCoreMesh = new THREE.Mesh(coreGeo, plumeCoreMat);
  plumeCoreMesh.position.y = plumeTopY;
  plumeCoreMesh.renderOrder = 5;
  plumeGroup.add(plumeCoreMesh);

  // Soft outer Fresnel violet-blue shear-layer sheath
  const sheathGeo = new THREE.CylinderGeometry(0.92, 0.48, plumeLength * 1.02, 36, 32, true);
  sheathGeo.translate(0, -plumeLength * 0.51, 0);
  const plumeSheathMesh = new THREE.Mesh(sheathGeo, plumeSheathMat);
  plumeSheathMesh.position.y = plumeTopY;
  plumeSheathMesh.renderOrder = 4;
  plumeGroup.add(plumeSheathMesh);

  // 6 Crisp 3D Standing Shock-Diamond Biconical Mach Cones (尖锐马赫环激波菱形节点)
  const machRings: Array<{ mesh: THREE.Mesh; baseY: number; baseScale: number }> = [];
  for (let m = 0; m < 6; m++) {
    const frac = (m + 0.46) / 6.0;
    const ry = plumeTopY - frac * plumeLength;
    const radius = THREE.MathUtils.lerp(0.46, 0.19, m / 5.5);
    const halfH = THREE.MathUtils.lerp(0.20, 0.13, m / 5.5);

    // Sharp biconical supersonic diamond profile
    const dPts = [
      new THREE.Vector2(0.015, -halfH),
      new THREE.Vector2(radius, 0.0),
      new THREE.Vector2(0.015, halfH),
    ];
    const dGeo = new THREE.LatheGeometry(dPts, 32);
    const dMat = createMachRingMaterial(plumeUniforms, m);
    const dMesh = new THREE.Mesh(dGeo, dMat);
    dMesh.position.y = ry;
    dMesh.renderOrder = 7;
    plumeGroup.add(dMesh);
    machRings.push({ mesh: dMesh, baseY: ry, baseScale: 1.0 });
  }

  // Dynamic Exhaust Plume & Chamber Radiance Point Lights (carefully calibrated, ZERO bloom blow-out!)
  const plumeLightMain = new THREE.PointLight(0x6e7eff, 7.2, 11.0, 1.7);
  plumeLightMain.position.set(0, -2.20, 0.72);
  engineAssembly.add(plumeLightMain);

  const plumeLightTrench = new THREE.PointLight(0x4c5eff, 4.8, 8.5, 1.8);
  plumeLightTrench.position.set(0, -3.45, 0.4);
  engineAssembly.add(plumeLightTrench);

  const chamberLight = new THREE.PointLight(0xff7d3a, 1.85, 4.0, 2.0);
  chamberLight.position.set(0.35, 1.02, 0.35);
  engineAssembly.add(chamberLight);

  // -------------------------------------------------------------------------
  // CRYOGENIC WHITE LOX/CH4 FROST VAPOR & HEAT-SHIMMER EMBER PARTICLES
  // -------------------------------------------------------------------------
  const frostCount = 72;
  const frostGeo = new THREE.BufferGeometry();
  const frostPos = new Float32Array(frostCount * 3);
  const frostSeeds = new Float32Array(frostCount * 4); // [side, phase, speed, spread]
  for (let i = 0; i < frostCount; i++) {
    frostSeeds[i * 4 + 0] = i % 2 === 0 ? -1 : 1;
    frostSeeds[i * 4 + 1] = (i * 0.6180339) % 1;
    frostSeeds[i * 4 + 2] = 0.22 + ((i * 19) % 17) * 0.014;
    frostSeeds[i * 4 + 3] = ((i * 37) % 100) / 100;
  }
  frostGeo.setAttribute('position', new THREE.BufferAttribute(frostPos, 3));
  const frostMat = new THREE.PointsMaterial({
    size: 0.68,
    map: textures.softSprite,
    color: 0xdaf2ff,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const frostPoints = new THREE.Points(frostGeo, frostMat);
  frostPoints.renderOrder = 8;
  engineAssembly.add(frostPoints);

  // Subtle heat-shimmer ember sparks drifting from plume shear edge
  const sparkCount = 42;
  const sparkGeo = new THREE.BufferGeometry();
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkSeeds = new Float32Array(sparkCount * 3);
  for (let i = 0; i < sparkCount; i++) {
    sparkSeeds[i * 3 + 0] = (i * 0.381966) % 1;
    sparkSeeds[i * 3 + 1] = (i / sparkCount) * Math.PI * 2;
    sparkSeeds[i * 3 + 2] = 0.65 + ((i * 29) % 13) * 0.05;
  }
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    size: 0.13,
    map: textures.softSprite,
    color: 0xb6c8ff,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.renderOrder = 8;
  plumeGroup.add(sparkPoints);

  // -------------------------------------------------------------------------
  // SUBGROUP J: CAD EXPLODE ENGINEERING GUIDE AXES (visible when exploded)
  // -------------------------------------------------------------------------
  const guideAxesGroup = new THREE.Group();
  engineAssembly.add(guideAxesGroup);

  const guideCyanMat = new THREE.LineBasicMaterial({
    color: 0x38d6ff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const guideAmberMat = new THREE.LineBasicMaterial({
    color: 0xffa63d,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });

  const addGuideLine = (a: THREE.Vector3, b: THREE.Vector3, mat: THREE.LineBasicMaterial) => {
    const g = new THREE.BufferGeometry().setFromPoints([a, b]);
    guideAxesGroup.add(new THREE.Line(g, mat));
  };

  // Main vertical engine centerline axis
  addGuideLine(new THREE.Vector3(0, 5.2, 0), new THREE.Vector3(0, -3.2, 0), guideCyanMat);
  // Radial left/right turbopump axes
  addGuideLine(new THREE.Vector3(-2.8, 2.75, 0.04), new THREE.Vector3(2.8, 2.75, 0.04), guideCyanMat);
  // Diagonal copper combustion liner slide-out axis
  addGuideLine(new THREE.Vector3(0, 1.0, 0), new THREE.Vector3(1.55, 1.0, 0.85), guideAmberMat);
  // Concentric alignment tick rings along centerline
  const guideRings: THREE.Mesh[] = [];
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x52d6ff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  for (const ry of [4.2, 2.1, 0.5, -1.9]) {
    const rMesh = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.009, 8, 48), ringMat);
    rMesh.rotation.x = Math.PI * 0.5;
    rMesh.position.y = ry;
    guideAxesGroup.add(rMesh);
    guideRings.push(rMesh);
  }

  // -------------------------------------------------------------------------
  // 8 EXACT 3D CALLOUT ANCHORS (Attached directly to each assembly so they track Explode!)
  // -------------------------------------------------------------------------
  const makeAnchor = (parent: THREE.Object3D, x: number, y: number, z: number): THREE.Object3D => {
    const a = new THREE.Object3D();
    a.position.set(x, y, z);
    parent.add(a);
    return a;
  };

  const anchors: CalloutAnchorMap = {
    gimbal: makeAnchor(gimbalGroup, -0.35, 3.85, 0.35),
    loxPump: makeAnchor(loxPumpGroup, -0.25, 0.20, 0.28),
    injector: makeAnchor(injectorGroup, -0.35, 1.56, 0.42),
    nozzle: makeAnchor(nozzleGroup, -0.58, -0.68, 0.48),
    ch4Pump: makeAnchor(ch4PumpGroup, 0.25, 0.20, 0.28),
    hotGasManifold: makeAnchor(ch4PumpGroup, -0.45, -0.36, 0.05),
    copperLiner: makeAnchor(copperLinerGroup, 0.35, 0.98, 0.45),
    plume: makeAnchor(plumeGroup, 0.22, -2.30, 0.25),
  };

  // Helper vectors for per-frame updates
  const upVec = new THREE.Vector3(0, 1, 0);
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpColor = new THREE.Color();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();

  // Base positions for explode offsets
  const loxBasePos = loxPumpGroup.position.clone();
  const ch4BasePos = ch4PumpGroup.position.clone();

  // =========================================================================
  // PER-FRAME DETERMINISTIC UPDATE
  // =========================================================================
  const update: EngineRig['update'] = ({
    time,
    dt,
    weather,
    explodeProgress,
    throttle,
    gimbalAngleX,
    gimbalAngleZ,
    rpmRatio,
  }) => {
    const isFire = weather === 'staticfire';
    const isChill = weather === 'chilldown';
    const isThermal = weather === 'thermal';

    // Smoothly attenuate gimbal angle during explode so CAD axes stay laser-straight
    const gScale = 1.0 - THREE.MathUtils.smoothstep(explodeProgress, 0.0, 0.35);
    enginePivot.rotation.z = gimbalAngleX * gScale;
    enginePivot.rotation.x = gimbalAngleZ * gScale;

    // 1. Axial & Radial Precision CAD Explode Separation
    const e = THREE.MathUtils.smoothstep(explodeProgress, 0, 1);
    gimbalGroup.position.set(0, e * 0.98, 0);
    loxPumpGroup.position.set(loxBasePos.x - e * 1.18, loxBasePos.y + e * 0.36, loxBasePos.z);
    ch4PumpGroup.position.set(ch4BasePos.x + e * 1.18, ch4BasePos.y + e * 0.36, ch4BasePos.z);
    injectorGroup.position.set(0, e * 0.48, e * 0.16);
    copperLinerGroup.position.set(e * 1.08, 0, e * 0.62);
    nozzleGroup.position.set(0, -e * 0.96, 0);
    plumeGroup.position.set(0, -e * 0.96, 0);
    ch4PlumbingGroup.visible = e < 0.25;
    flowGroup.visible = e < 0.35;

    // Guide axes visibility
    const guideOpacity = THREE.MathUtils.smoothstep(e, 0.06, 0.5) * 0.68;
    guideAxesGroup.visible = guideOpacity > 0.01;
    guideCyanMat.opacity = guideOpacity;
    guideAmberMat.opacity = guideOpacity * 0.9;
    ringMat.opacity = guideOpacity * 0.55;

    // 2. Spin Dual Turbopump Impellers & Turbines
    const visualSpinRate = (isChill ? 2.8 : 14.5) * Math.max(rpmRatio, 0.12);
    for (const r of spinningRotors) {
      r.obj.rotation.y += dt * visualSpinRate * r.dir * r.speedMul;
    }

    // 3. Articulate Hydraulic TVC Actuators between stationary gantry & moving engine!
    enginePivot.updateMatrixWorld(true);
    for (const act of tvcActuators) {
      tmpA.copy(act.topStandPos);
      tmpB.copy(act.bottomEngineLocal);
      engineAssembly.localToWorld(tmpB);
      // Offset bottom anchor slightly during explode
      tmpB.y += e * 0.35;

      tmpDir.subVectors(tmpB, tmpA);
      const dist = Math.max(tmpDir.length(), 0.01);
      tmpDir.divideScalar(dist);

      act.barrelMesh.position.copy(tmpA);
      act.barrelMesh.quaternion.setFromUnitVectors(upVec, tmpDir);

      act.pistonMesh.position.copy(tmpB);
      act.pistonMesh.quaternion.setFromUnitVectors(upVec, tmpDir.clone().negate());
    }

    // 4. Update Mach-Diamond Exhaust Plume & Chamber Flame Uniforms
    const activePlumeThrottle = isChill ? 0.0 : throttle;
    plumeUniforms.uTime.value = time;
    plumeUniforms.uThrottle.value = activePlumeThrottle;
    plumeUniforms.uThermal.value = isThermal ? 1.0 : 0.0;
    plumeUniforms.uIntensity.value = isThermal ? 0.90 : 0.96;

    const plumeVisible = activePlumeThrottle > 0.02;
    plumeCoreMesh.visible = plumeVisible;
    plumeSheathMesh.visible = plumeVisible;
    chamberFlameMesh.visible = plumeVisible;

    // Subtle acoustic breathing & throttle extension of plume and 6 standing shock-diamond rings
    const lenScale = 0.72 + 0.28 * THREE.MathUtils.clamp(activePlumeThrottle, 0, 1.15);
    plumeCoreMesh.scale.set(1, lenScale, 1);
    plumeSheathMesh.scale.set(1, lenScale, 1);

    for (let m = 0; m < machRings.length; m++) {
      const mr = machRings[m];
      mr.mesh.visible = plumeVisible;
      const acoustic = 1.0 + 0.045 * Math.sin(time * 32.0 - m * 1.45);
      const yOffset = (mr.baseY - plumeTopY) * lenScale;
      mr.mesh.position.y = plumeTopY + yOffset;
      mr.mesh.scale.set(acoustic, acoustic * lenScale, acoustic);
    }

    // 5. Update Dynamic Plume & Chamber Point Lights
    if (isChill) {
      plumeLightMain.intensity = 0.0;
      plumeLightTrench.intensity = 0.0;
      chamberLight.intensity = 0.32;
      chamberLight.color.setHex(0x66ccff);
    } else if (isThermal) {
      const flicker = 0.94 + 0.06 * Math.sin(time * 28.0);
      plumeLightMain.color.setHex(0xf26820);
      plumeLightMain.intensity = 5.2 * activePlumeThrottle * flicker;
      plumeLightTrench.color.setHex(0xd83c14);
      plumeLightTrench.intensity = 3.4 * activePlumeThrottle;
      chamberLight.color.setHex(0xe85a1c);
      chamberLight.intensity = 2.0 * activePlumeThrottle;
    } else {
      const flicker = 0.94 + 0.06 * Math.sin(time * 30.0);
      plumeLightMain.color.setHex(0x6d7eff);
      plumeLightMain.intensity = 7.4 * activePlumeThrottle * flicker;
      plumeLightTrench.color.setHex(0x4a5cff);
      plumeLightTrench.intensity = 4.6 * activePlumeThrottle * flicker;
      chamberLight.color.setHex(0xf07838);
      chamberLight.intensity = 1.85 * activePlumeThrottle;
    }

    // 6. Mode-Specific Material Grading (Static Fire vs Cryogenic Chilldown vs Thermal Inspection)
    for (const entry of thermalRegistry) {
      if (isThermal) {
        entry.mat.color.copy(entry.thermalColor);
        entry.mat.emissive.copy(entry.thermalEmissive);
        entry.mat.emissiveIntensity = entry.thermalEmissiveIntensity;
      } else if (isFire) {
        entry.mat.color.copy(entry.baseColor);
        entry.mat.emissive.copy(entry.fireEmissive);
        entry.mat.emissiveIntensity = entry.fireEmissiveIntensity * Math.max(activePlumeThrottle, 0.35);
      } else {
        entry.mat.color.copy(entry.baseColor);
        entry.mat.emissive.copy(entry.baseEmissive);
        entry.mat.emissiveIntensity = entry.baseEmissiveIntensity * 0.45;
      }
    }

    // 7. Animate Full-Flow Propellant Flow Beads along 3D FFSC Closed-Cycle Paths
    const tubeOp = isChill ? 0.46 : isThermal ? 0.24 : 0.22;
    for (const tm of flowTubeMats) tm.opacity = tubeOp;

    let beadIdx = 0;
    const flowSpeedMul = isChill ? 0.72 : 1.0 * Math.max(rpmRatio, 0.4);
    for (const spec of flowSpecs) {
      for (let i = 0; i < spec.count; i++) {
        const u = (i / spec.count + time * spec.speed * flowSpeedMul) % 1.0;
        spec.curve.getPointAt(u, tmpA);
        const pulse = spec.radius * (0.85 + 0.3 * Math.sin(u * Math.PI));
        tmpScale.set(pulse, pulse, pulse);
        tmpQuat.identity();
        tmpMat4.compose(tmpA, tmpQuat, tmpScale);
        flowBeads.setMatrixAt(beadIdx, tmpMat4);

        if (isChill && spec.category === 'hotgas') {
          // During chilldown, cold gaseous propellant purges through transfer manifolds
          tmpColor.setHex(0x64d8ff);
        } else if (spec.endColor) {
          tmpColor.copy(spec.color).lerp(spec.endColor, u);
        } else {
          tmpColor.copy(spec.color);
        }
        flowBeads.setColorAt(beadIdx, tmpColor);
        beadIdx++;
      }
    }
    flowBeads.instanceMatrix.needsUpdate = true;
    if (flowBeads.instanceColor) flowBeads.instanceColor.needsUpdate = true;

    // 8. Animate Ethereal Wispy Cryogenic LOX/CH4 Frost Vapor Clouds (stronger in Chilldown!)
    frostMat.opacity = isChill ? 0.24 : isThermal ? 0.05 : 0.10;
    frostMat.size = isChill ? 1.75 : 1.25;
    frostMat.color.setHex(isChill ? 0xcceeff : 0xa6d2f5);
    const fAttr = frostGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < frostCount; i++) {
      const side = frostSeeds[i * 4 + 0];
      const phase = frostSeeds[i * 4 + 1];
      const spd = frostSeeds[i * 4 + 2];
      const spread = frostSeeds[i * 4 + 3];
      const age = (time * spd + phase) % 1.0;

      const baseX = side * (1.28 + e * 1.15);
      const driftX = baseX + side * (age * 1.15 + Math.sin(age * 4.2 + spread * 6.28) * 0.28);
      const driftY = 3.05 - age * (isChill ? 3.5 : 2.3) + Math.cos(age * 3.5 + i) * 0.16;
      const driftZ = -0.35 + (spread - 0.5) * 0.85 + age * 0.25;
      fAttr.setXYZ(i, driftX, driftY, driftZ);
    }
    fAttr.needsUpdate = true;

    // 9. Animate Subtle Supersonic Shear-Layer Shimmer Sparks
    sparkPoints.visible = plumeVisible;
    sparkMat.color.setHex(isThermal ? 0xffa83c : 0xaac4ff);
    sparkMat.opacity = isThermal ? 0.52 : 0.58;
    const sAttr = sparkGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < sparkCount; i++) {
      const phase = sparkSeeds[i * 3 + 0];
      const ang = sparkSeeds[i * 3 + 1];
      const spd = sparkSeeds[i * 3 + 2];
      const age = (time * spd * 1.45 + phase) % 1.0;
      const rad = THREE.MathUtils.lerp(0.84, 0.42, age) + Math.sin(age * 14.0 + i) * 0.08;
      const sy = plumeTopY - age * plumeLength * lenScale;
      sAttr.setXYZ(i, Math.cos(ang + age * 1.2) * rad, sy, Math.sin(ang + age * 1.2) * rad);
    }
    sAttr.needsUpdate = true;
  };

  return {
    root,
    enginePivot,
    plumeUniforms,
    anchors,
    plumeLightMain,
    plumeLightTrench,
    chamberLight,
    update,
  };
}
