import * as THREE from 'three';
import type { MaterialLibrary } from '../materials';
import type { ExplodeEntry, HangingOrnamentRig, SunBirdRig } from '../types';

/**
 * Generates a smooth, organically tapered tubular mesh along any 3D curve.
 */
export function createTaperedTubeGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegments: number,
  radialSegments: number,
  radiusFn: (t: number) => number,
  closedEnds = true
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, P);
    const radius = Math.max(radiusFn(t), 0.0015);
    const normal = frames.normals[i];
    const binormal = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = -Math.cos(theta);

      N.x = cos * normal.x + sin * binormal.x;
      N.y = cos * normal.y + sin * binormal.y;
      N.z = cos * normal.z + sin * binormal.z;
      N.normalize();

      v.x = P.x + radius * N.x;
      v.y = P.y + radius * N.y;
      v.z = P.z + radius * N.z;

      positions.push(v.x, v.y, v.z);
      normals.push(N.x, N.y, N.z);
      uvs.push(t * 2.5, j / radialSegments);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  if (closedEnds) {
    // Start cap
    const p0 = curve.getPointAt(0);
    const t0 = curve.getTangentAt(0).negate();
    const startCenter = positions.length / 3;
    positions.push(p0.x, p0.y, p0.z);
    normals.push(t0.x, t0.y, t0.z);
    uvs.push(0, 0.5);
    for (let j = 0; j < radialSegments; j++) {
      indices.push(startCenter, j + 1, j);
    }

    // End cap
    const p1 = curve.getPointAt(1);
    const t1 = curve.getTangentAt(1);
    const endCenter = positions.length / 3;
    positions.push(p1.x, p1.y, p1.z);
    normals.push(t1.x, t1.y, t1.z);
    uvs.push(1, 0.5);
    const baseRing = tubularSegments * stride;
    for (let j = 0; j < radialSegments; j++) {
      indices.push(endCenter, baseRing + j, baseRing + j + 1);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  return geom;
}

function createWingFeatherGeometry(length: number, width: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(length * 0.32, width * 0.55, length * 0.78, width * 0.28);
  shape.quadraticCurveTo(length, width * 0.08, length, 0);
  shape.quadraticCurveTo(length * 0.72, -width * 0.24, length * 0.28, -width * 0.26);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geom.translate(0, 0, -0.004);
  return geom;
}

function buildSunBird(
  mats: MaterialLibrary,
  tierIndex: number,
  birdIndex: number
): SunBirdRig {
  const root = new THREE.Group();
  root.name = `SunBird_T${tierIndex + 1}_B${birdIndex + 1}`;

  // Teardrop avian torso (oriented facing +X)
  const bodyPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const r = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.044;
    bodyPts.push(new THREE.Vector2(Math.max(r, 0.002), (t - 0.5) * 0.17));
  }
  const bodyGeom = new THREE.LatheGeometry(bodyPts, 16);
  bodyGeom.rotateZ(-Math.PI / 2 + 0.22);
  const body = new THREE.Mesh(bodyGeom, mats.bronzeBird);
  body.position.set(0, 0.095, 0);
  body.scale.set(1.05, 0.88, 0.78);
  body.castShadow = true;
  root.add(body);

  // Graceful S-curved neck
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.055, 0.115, 0),
    new THREE.Vector3(0.085, 0.165, 0),
    new THREE.Vector3(0.078, 0.215, 0),
    new THREE.Vector3(0.098, 0.245, 0),
  ]);
  const neckGeom = createTaperedTubeGeometry(
    neckCurve,
    12,
    10,
    (t) => 0.023 * (1 - 0.35 * t)
  );
  const neck = new THREE.Mesh(neckGeom, mats.bronzeBird);
  neck.castShadow = true;
  root.add(neck);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 12), mats.bronzeBird);
  head.position.set(0.105, 0.252, 0);
  head.scale.set(1.18, 0.92, 0.82);
  head.castShadow = true;
  root.add(head);

  // Piercing archaic eye rings (left & right)
  const eyeRingGeom = new THREE.TorusGeometry(0.0085, 0.0025, 8, 14);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeRingGeom, mats.bronzeDark);
    eye.position.set(0.114, 0.257, side * 0.02);
    root.add(eye);
  }

  // Curved hooked beak
  const beakCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.128, 0.254, 0),
    new THREE.Vector3(0.165, 0.252, 0),
    new THREE.Vector3(0.186, 0.238, 0),
  ]);
  const beak = new THREE.Mesh(
    createTaperedTubeGeometry(beakCurve, 8, 8, (t) => 0.011 * (1 - 0.85 * t)),
    mats.bronzeBird
  );
  root.add(beak);

  // Swept twin phoenix head crests (羽冠)
  for (let c = 0; c < 2; c++) {
    const crestCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.095, 0.272, 0),
      new THREE.Vector3(0.055 - c * 0.018, 0.312 - c * 0.015, 0),
      new THREE.Vector3(-0.015 - c * 0.022, 0.308 - c * 0.026, 0),
      new THREE.Vector3(-0.055 - c * 0.015, 0.285 - c * 0.022, 0),
    ]);
    const crest = new THREE.Mesh(
      createTaperedTubeGeometry(crestCurve, 12, 8, (t) => 0.0085 * (1 - 0.72 * t)),
      mats.bronzeBird
    );
    root.add(crest);
  }

  // Articulated outstretched swept wings (left & right)
  const makeWing = (side: -1 | 1): THREE.Group => {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(0.015, 0.112, side * 0.032);

    // Upper shoulder ridge
    const sparCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.02, 0.052, side * 0.068),
      new THREE.Vector3(-0.068, 0.088, side * 0.145),
      new THREE.Vector3(-0.125, 0.105, side * 0.205),
    ]);
    const spar = new THREE.Mesh(
      createTaperedTubeGeometry(sparCurve, 10, 8, (t) => 0.012 * (1 - 0.65 * t)),
      mats.bronzeBird
    );
    wingPivot.add(spar);

    // 4 layered bronze feather blades fanning outward
    const bladeLengths = [0.165, 0.195, 0.175, 0.135];
    for (let f = 0; f < 4; f++) {
      const feather = new THREE.Mesh(
        createWingFeatherGeometry(bladeLengths[f], 0.038 - f * 0.003),
        f % 2 === 0 ? mats.bronzeBird : mats.bronzeTree
      );
      feather.position.set(-0.012 * f, 0.018 + f * 0.012, side * (0.024 + f * 0.034));
      feather.rotation.y = side * (Math.PI * 0.48 + f * 0.11);
      feather.rotation.z = 0.28 + f * 0.09;
      feather.rotation.x = side * (-0.18 - f * 0.06);
      feather.castShadow = true;
      wingPivot.add(feather);
    }

    return wingPivot;
  };

  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);
  root.add(leftWing, rightWing);

  // Sweeping forked tail plumes (长尾翎)
  const tailOffsets = [-0.016, 0, 0.016];
  tailOffsets.forEach((zOff, idx) => {
    const extraLen = idx === 1 ? 0.045 : 0;
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.068, 0.075, zOff * 0.5),
      new THREE.Vector3(-0.145, 0.062 + (idx === 1 ? 0.01 : 0), zOff * 1.4),
      new THREE.Vector3(-0.225 - extraLen, 0.088 + (idx === 1 ? 0.014 : 0), zOff * 2.2),
      new THREE.Vector3(-0.265 - extraLen, 0.118, zOff * 2.6),
    ]);
    const tail = new THREE.Mesh(
      createTaperedTubeGeometry(tailCurve, 12, 8, (t) => 0.011 * (1 - 0.72 * t)),
      mats.bronzeBird
    );
    tail.castShadow = true;
    root.add(tail);
  });

  // Slender clawed legs gripping blossom fruit
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.0065, 0.075, 8),
      mats.bronzeDark
    );
    leg.position.set(0.006, 0.035, side * 0.018);
    leg.rotation.z = -0.14;
    root.add(leg);

    const claw = new THREE.Mesh(
      new THREE.TorusGeometry(0.012, 0.0032, 6, 10, Math.PI),
      mats.bronzeDark
    );
    claw.position.set(0.012, 0.004, side * 0.018);
    claw.rotation.x = Math.PI / 2;
    root.add(claw);
  }

  return {
    root,
    leftWing,
    rightWing,
    blossomWorldPos: new THREE.Vector3(),
    tierIndex,
    birdIndex,
    baseLocalPos: new THREE.Vector3(),
  };
}

function buildSunBlossom(mats: MaterialLibrary): THREE.Group {
  const blossom = new THREE.Group();

  // Calyx base cup
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.026, 0.055, 14),
    mats.bronzeDark
  );
  cup.position.y = 0.022;
  blossom.add(cup);

  // 6 sculpted recurved bronze lotus petals (莲瓣花托)
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.quadraticCurveTo(0.036, 0.028, 0.028, 0.088);
  petalShape.quadraticCurveTo(0, 0.116, -0.028, 0.088);
  petalShape.quadraticCurveTo(-0.036, 0.028, 0, 0);

  const petalGeom = new THREE.ExtrudeGeometry(petalShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelSize: 0.003,
    bevelThickness: 0.003,
    bevelSegments: 2,
  });
  petalGeom.translate(0, 0, -0.004);

  for (let p = 0; p < 6; p++) {
    const angle = (p / 6) * Math.PI * 2;
    const petalPivot = new THREE.Group();
    petalPivot.rotation.y = angle;
    const petal = new THREE.Mesh(petalGeom, mats.bronzeTree);
    petal.position.set(0, 0.026, 0.032);
    petal.rotation.x = 0.62;
    petal.castShadow = true;
    petalPivot.add(petal);
    blossom.add(petalPivot);
  }

  // Central domed sun-fruit (果实)
  const fruit = new THREE.Mesh(
    new THREE.SphereGeometry(0.044, 16, 12),
    mats.bronzeBird
  );
  fruit.position.y = 0.065;
  fruit.scale.set(1.0, 0.84, 1.0);
  fruit.castShadow = true;
  blossom.add(fruit);

  // Subtle decorative bead ring around fruit base
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.048, 0.006, 8, 20),
    mats.bronzeDark
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.052;
  blossom.add(ring);

  return blossom;
}

function buildHangingOrnament(
  mats: MaterialLibrary,
  seedIdx: number
): THREE.Group {
  const g = new THREE.Group();

  // Suspension link
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, 0.085, 6),
    mats.bronzeDark
  );
  rod.position.y = -0.042;
  g.add(rod);

  // Pierced jade bead / bi-disc (玉珠/玉璧挂饰)
  const jadeDisc = new THREE.Mesh(
    new THREE.TorusGeometry(0.022, 0.008, 8, 16),
    mats.nephriteJade
  );
  jadeDisc.position.y = -0.095;
  jadeDisc.rotation.y = (seedIdx % 3) * 0.6;
  g.add(jadeDisc);

  // Ancient Shu almond-shaped bronze ritual bell (铜铃)
  const bellPts = [
    new THREE.Vector2(0.008, 0.04),
    new THREE.Vector2(0.022, 0.032),
    new THREE.Vector2(0.028, 0.0),
    new THREE.Vector2(0.034, -0.042),
    new THREE.Vector2(0.029, -0.042),
    new THREE.Vector2(0.022, 0.004),
  ];
  const bellGeom = new THREE.LatheGeometry(bellPts, 14);
  bellGeom.scale(1.0, 1.0, 0.72);
  const bell = new THREE.Mesh(bellGeom, mats.bronzeBird);
  bell.position.y = -0.155;
  bell.castShadow = true;
  g.add(bell);

  // Bell clapper bead
  const clapper = new THREE.Mesh(
    new THREE.SphereGeometry(0.009, 8, 8),
    mats.bronzeDark
  );
  clapper.position.y = -0.205;
  g.add(clapper);

  return g;
}

function buildPedestal(mats: MaterialLibrary): THREE.Group {
  const pedestal = new THREE.Group();
  pedestal.name = 'SacredTree_Pedestal';

  // Circular ring foot (底圈)
  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.034, 12, 48),
    mats.bronzeDark
  );
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.034;
  baseRing.castShadow = true;
  baseRing.receiveShadow = true;
  pedestal.add(baseRing);

  // Secondary recessed inner ring
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.49, 0.018, 10, 42),
    mats.bronzeTree
  );
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = 0.045;
  pedestal.add(innerRing);

  // Three-part domed conical mountain mound (三面坡神山圆座)
  const domePts = [
    new THREE.Vector2(0.50, 0.14),
    new THREE.Vector2(0.47, 0.22),
    new THREE.Vector2(0.41, 0.30),
    new THREE.Vector2(0.35, 0.34),
    new THREE.Vector2(0.32, 0.42),
    new THREE.Vector2(0.24, 0.47),
    new THREE.Vector2(0.21, 0.54),
    new THREE.Vector2(0.135, 0.59),
    new THREE.Vector2(0.115, 0.64),
  ];
  const domeGeom = new THREE.LatheGeometry(domePts, 36);
  const dome = new THREE.Mesh(domeGeom, mats.bronzeTree);
  dome.castShadow = true;
  dome.receiveShadow = true;
  pedestal.add(dome);

  // Terraced stepped bronze collars on the dome
  for (const [y, r] of [
    [0.16, 0.505],
    [0.33, 0.365],
    [0.48, 0.245],
    [0.61, 0.132],
  ]) {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.014, 10, 36),
      mats.bronzeDark
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = y;
    pedestal.add(collar);
  }

  // Three strong splayed arched bronze legs (三足) + cloud-scroll mountain ribs
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const legGroup = new THREE.Group();
    legGroup.rotation.y = angle;

    // Arched bronze leg sweeping from outer ring foot up into the mountain mound
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.62, 0.032, 0),
      new THREE.Vector3(0.58, 0.18, 0),
      new THREE.Vector3(0.46, 0.34, 0),
      new THREE.Vector3(0.26, 0.50, 0),
      new THREE.Vector3(0.125, 0.61, 0),
    ]);
    const legMesh = new THREE.Mesh(
      createTaperedTubeGeometry(legCurve, 18, 12, (t) => 0.046 * (1 - 0.42 * t)),
      mats.bronzeDark
    );
    legMesh.castShadow = true;
    legGroup.add(legMesh);

    // Sculpted bronze foot pad resting squarely on plinth
    const footPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.072, 0.045, 12),
      mats.bronzeDark
    );
    footPad.position.set(0.62, 0.022, 0);
    footPad.castShadow = true;
    legGroup.add(footPad);

    // Cloud-scroll openwork relief loops flanking each mountain ridge (古蜀云气纹)
    for (const side of [-1, 1]) {
      const scrollCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.49, 0.16, side * 0.08),
        new THREE.Vector3(0.45, 0.28, side * 0.15),
        new THREE.Vector3(0.35, 0.36, side * 0.11),
        new THREE.Vector3(0.28, 0.44, side * 0.05),
      ]);
      const scroll = new THREE.Mesh(
        createTaperedTubeGeometry(scrollCurve, 12, 8, (t) => 0.014 * (1 - 0.35 * t)),
        mats.bronzeBird
      );
      legGroup.add(scroll);
    }

    // Inner diagonal bronze brace strut under dome
    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.018, 0.32, 8),
      mats.bronzeDark
    );
    strut.position.set(0.34, 0.12, 0);
    strut.rotation.z = 1.15;
    legGroup.add(strut);

    pedestal.add(legGroup);
  }

  // Casting tenon plug revealed in Explode view
  const socketTenon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.064, 0.14, 16),
    mats.bronzeDark
  );
  socketTenon.position.y = 0.67;
  pedestal.add(socketTenon);

  return pedestal;
}

function buildTrunkSection(
  mats: MaterialLibrary,
  yBottom: number,
  yTop: number,
  rBottom: number,
  rTop: number,
  includeTenon: boolean
): THREE.Group {
  const sec = new THREE.Group();
  const h = yTop - yBottom;
  const yMid = (yBottom + yTop) * 0.5;

  // Main slender bronze shaft
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(rTop, rBottom, h, 24),
    mats.bronzeTree
  );
  shaft.position.y = yMid;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  sec.add(shaft);

  // 8 vertical fluted bronze ribs along shaft
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0085, 0.0105, h * 0.96, 6),
      i % 2 === 0 ? mats.bronzeDark : mats.bronzeTree
    );
    const rAvg = (rBottom + rTop) * 0.5;
    rib.position.set(Math.cos(a) * rAvg, yMid, Math.sin(a) * rAvg);
    sec.add(rib);
  }

  // Segmented piece-mold casting collar ring at top & bottom (分段套铸节箍)
  for (const [yy, rr] of [
    [yBottom + 0.025, rBottom * 1.18],
    [yTop - 0.025, rTop * 1.2],
  ]) {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(rr, 0.014, 10, 24),
      mats.bronzeDark
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = yy;
    sec.add(collar);

    // Rivet bosses around casting seam
    for (let r = 0; r < 6; r++) {
      const ra = (r / 6) * Math.PI * 2;
      const boss = new THREE.Mesh(
        new THREE.SphereGeometry(0.009, 8, 8),
        mats.bronzeBird
      );
      boss.position.set(Math.cos(ra) * (rr + 0.011), yy, Math.sin(ra) * (rr + 0.011));
      sec.add(boss);
    }
  }

  // Internal bronze casting tenon plug revealed when separated in Explode view
  if (includeTenon) {
    const tenon = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop * 0.68, rTop * 0.72, 0.14, 14),
      mats.bronzeDark
    );
    tenon.position.y = yTop + 0.05;
    sec.add(tenon);
  }

  return sec;
}

function buildBranchAssembly(
  mats: MaterialLibrary,
  tierIndex: number,
  branchIdx: number,
  angleRad: number,
  spanRadius: number,
  tierY: number,
  sunBirds: SunBirdRig[],
  hangingRigs: HangingOrnamentRig[],
  explodeEntries: ExplodeEntry[]
): { branchGroup: THREE.Group; birdAnchor: THREE.Object3D } {
  const branchGroup = new THREE.Group();
  branchGroup.name = `Branch_T${tierIndex + 1}_B${branchIdx + 1}`;
  branchGroup.position.set(0, tierY, 0);
  branchGroup.rotation.y = angleRad;

  // Casting mortise socket collar at trunk junction + exposed tenon plug
  const socket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.044, 0.11, 12),
    mats.bronzeDark
  );
  socket.rotation.z = Math.PI / 2;
  socket.position.set(0.085, 0, 0);
  branchGroup.add(socket);

  const tenonPlug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.11, 10),
    mats.bronzeBird
  );
  tenonPlug.rotation.z = Math.PI / 2;
  tenonPlug.position.set(0.015, 0, 0);
  branchGroup.add(tenonPlug);

  // Main doubly-curved arched bronze bough (arches out, dips gracefully, curls upturned at tip!)
  const tipX = spanRadius;
  const tipY = 0.08 + tierIndex * 0.02;
  const mainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.055, 0.0, 0),
    new THREE.Vector3(spanRadius * 0.30, 0.16, 0),
    new THREE.Vector3(spanRadius * 0.62, 0.04, 0),
    new THREE.Vector3(spanRadius * 0.86, -0.09, 0),
    new THREE.Vector3(tipX * 0.98, -0.02, 0),
    new THREE.Vector3(tipX, tipY, 0),
  ]);
  const mainBough = new THREE.Mesh(
    createTaperedTubeGeometry(
      mainCurve,
      26,
      12,
      (t) => 0.034 * (1 - 0.48 * t) + 0.005 * Math.sin(t * Math.PI * 3)
    ),
    mats.bronzeTree
  );
  mainBough.castShadow = true;
  mainBough.receiveShadow = true;
  branchGroup.add(mainBough);

  // Sculpted decorative ridge flanges along branch upper spine
  for (let k = 1; k <= 4; k++) {
    const pt = mainCurve.getPointAt(k * 0.18);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.026 - k * 0.002, 0.0055, 6, 14),
      mats.bronzeDark
    );
    ring.position.copy(pt);
    ring.rotation.y = Math.PI / 2;
    branchGroup.add(ring);
  }

  // Secondary lower curled spur (下垂弯枝) branching at mid-bough
  const spurStart = mainCurve.getPointAt(0.46);
  const spurCurve = new THREE.CatmullRomCurve3([
    spurStart.clone(),
    new THREE.Vector3(spurStart.x + 0.15, spurStart.y - 0.15, 0.02),
    new THREE.Vector3(spurStart.x + 0.27, spurStart.y - 0.29, 0.0),
    new THREE.Vector3(spurStart.x + 0.21, spurStart.y - 0.36, -0.01),
  ]);
  const spur = new THREE.Mesh(
    createTaperedTubeGeometry(spurCurve, 16, 8, (t) => 0.018 * (1 - 0.65 * t)),
    mats.bronzeDark
  );
  spur.castShadow = true;
  branchGroup.add(spur);

  // Curved bronze leaf-blades (铜叶) along the lower spur
  const leafGeom = createWingFeatherGeometry(0.11, 0.042);
  for (const side of [-1, 1]) {
    const leafPos = spurCurve.getPointAt(0.58);
    const leaf = new THREE.Mesh(leafGeom, mats.bronzeTree);
    leaf.position.copy(leafPos);
    leaf.rotation.set(side * 0.35, side * 0.48, -0.65);
    branchGroup.add(leaf);
  }

  // Dangling bronze ritual bell + jade ring on spur tip
  const spurTip = spurCurve.getPointAt(0.95);
  const ornament = buildHangingOrnament(mats, tierIndex * 3 + branchIdx);
  ornament.position.copy(spurTip);
  branchGroup.add(ornament);
  hangingRigs.push({
    object: ornament,
    phase: tierIndex * 1.7 + branchIdx * 2.1,
    amplitude: 0.055,
  });

  // Sculpted Bronze Sun-Blossom (果实花托) at upturned branch tip
  const blossom = buildSunBlossom(mats);
  blossom.position.set(tipX, tipY - 0.012, 0);
  branchGroup.add(blossom);

  // Sculpted Bronze Sun-Bird (太阳神鸟) perched proudly atop the blossom!
  const birdRig = buildSunBird(mats, tierIndex, branchIdx);
  birdRig.root.position.set(tipX, tipY + 0.095, 0);
  // Slight organic head turn so birds feel alive and regal
  birdRig.root.rotation.y = (branchIdx % 2 === 0 ? 1 : -1) * 0.22;
  birdRig.baseLocalPos.copy(birdRig.root.position);
  branchGroup.add(birdRig.root);

  sunBirds.push(birdRig);

  // Bird lifts cleanly directly above its blossom in Explode mode
  explodeEntries.push({
    object: birdRig.root,
    basePos: birdRig.root.position.clone(),
    offset: new THREE.Vector3(0.08, 0.34, 0),
  });

  return { branchGroup, birdAnchor: birdRig.root };
}

function buildCoilingDragon(mats: MaterialLibrary): {
  dragonGroup: THREE.Group;
  headAnchor: THREE.Object3D;
} {
  const dragonGroup = new THREE.Group();
  dragonGroup.name = 'SacredTree_CoilingDragon';

  // Sinuous descending bronze dragon (缘树而下青铜神龙) spiraling down front-right flank of trunk
  const bodyPoints: THREE.Vector3[] = [];
  const totalPts = 28;
  for (let i = 0; i <= totalPts; i++) {
    const t = i / totalPts; // 0 = upper tail (Y=3.36), 1 = lower head (Y=0.76)
    const y = 3.36 - t * 2.58;
    const angle = -0.35 + t * Math.PI * 1.38 + Math.sin(t * Math.PI * 5.0) * 0.16;
    const radius = 0.165 + Math.sin(t * Math.PI) * 0.075 + (t > 0.85 ? (t - 0.85) * 0.9 : 0);
    bodyPoints.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
  }
  const dragonCurve = new THREE.CatmullRomCurve3(bodyPoints);

  const dragonBody = new THREE.Mesh(
    createTaperedTubeGeometry(
      dragonCurve,
      72,
      14,
      (t) => {
        if (t < 0.12) return 0.014 + t * 0.24; // tapered curled tail
        if (t > 0.88) return 0.044 + (t - 0.88) * 0.08; // muscular neck to head
        return 0.042 + Math.sin(t * Math.PI) * 0.014;
      }
    ),
    mats.bronzeDragon
  );
  dragonBody.castShadow = true;
  dragonBody.receiveShadow = true;
  dragonGroup.add(dragonBody);

  // Dorsal serrated bronze blade ridge fins (背脊刀形翼饰) along spine
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.052, 0.015);
  finShape.quadraticCurveTo(0.072, 0.052, 0.028, 0.068);
  finShape.lineTo(-0.012, 0.032);
  finShape.closePath();
  const finGeom = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelSize: 0.002,
    bevelThickness: 0.002,
    bevelSegments: 1,
  });
  finGeom.translate(0, 0, -0.004);

  for (let i = 3; i <= 25; i++) {
    const t = i / 28;
    const pt = dragonCurve.getPointAt(t);
    const tangent = dragonCurve.getTangentAt(t);
    const radialOut = new THREE.Vector3(pt.x, 0, pt.z).normalize();

    const fin = new THREE.Mesh(finGeom, mats.bronzeBird);
    fin.position.copy(pt).addScaledVector(radialOut, 0.032);
    const m = new THREE.Matrix4().lookAt(
      fin.position,
      fin.position.clone().add(tangent),
      radialOut
    );
    fin.quaternion.setFromRotationMatrix(m);
    fin.scale.setScalar(0.85 + Math.sin(t * Math.PI) * 0.35);
    fin.castShadow = true;
    dragonGroup.add(fin);
  }

  // 4 clutching clawed bronze limbs gripping the trunk
  for (const tLimb of [0.34, 0.72]) {
    const pt = dragonCurve.getPointAt(tLimb);
    const inward = new THREE.Vector3(-pt.x, 0, -pt.z).normalize();
    const sideVec = new THREE.Vector3(-inward.z, 0, inward.x);
    for (const side of [-1, 1]) {
      const shoulder = pt.clone().addScaledVector(sideVec, side * 0.038);
      const elbow = shoulder
        .clone()
        .addScaledVector(sideVec, side * 0.065)
        .add(new THREE.Vector3(0, -0.05, 0));
      const paw = shoulder
        .clone()
        .addScaledVector(inward, 0.13)
        .addScaledVector(sideVec, side * 0.04)
        .add(new THREE.Vector3(0, -0.09, 0));

      const limbCurve = new THREE.CatmullRomCurve3([shoulder, elbow, paw]);
      const limb = new THREE.Mesh(
        createTaperedTubeGeometry(limbCurve, 10, 8, (u) => 0.018 * (1 - 0.45 * u)),
        mats.bronzeDark
      );
      limb.castShadow = true;
      dragonGroup.add(limb);

      // 3 bronze claws at paw
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(
          new THREE.ConeGeometry(0.007, 0.034, 6),
          mats.bronzeBird
        );
        claw.position.copy(paw).add(new THREE.Vector3(0, c * 0.014, 0));
        claw.rotation.z = Math.PI / 2;
        dragonGroup.add(claw);
      }
    }
  }

  // Sculpted archaic Shu Dragon Head descending at lower front flank
  const headPos = dragonCurve.getPointAt(1.0);
  const headTangent = dragonCurve.getTangentAt(1.0);
  const headGroup = new THREE.Group();
  headGroup.name = 'Dragon_Head';
  headGroup.position.copy(headPos);
  // Orient head looking outward-downward toward gallery viewer
  const lookTarget = headPos
    .clone()
    .add(new THREE.Vector3(headPos.x * 1.4, -0.22, headPos.z * 1.6))
    .addScaledVector(headTangent, 0.25);
  headGroup.lookAt(lookTarget);

  // Cranium & snout
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.088, 0.145), mats.bronzeDragon);
  skull.position.set(0, 0.01, 0.04);
  skull.castShadow = true;
  headGroup.add(skull);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.062, 0.13), mats.bronzeBird);
  snout.position.set(0, -0.008, 0.145);
  snout.castShadow = true;
  headGroup.add(snout);

  // Flared nose scroll crest
  const noseScroll = new THREE.Mesh(
    new THREE.TorusGeometry(0.026, 0.009, 8, 16, Math.PI * 1.3),
    mats.bronzeBird
  );
  noseScroll.position.set(0, 0.032, 0.205);
  noseScroll.rotation.y = Math.PI / 2;
  headGroup.add(noseScroll);

  // Lower jaw slightly parted revealing archaic fangs
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.028, 0.115), mats.bronzeDark);
  jaw.position.set(0, -0.056, 0.125);
  jaw.rotation.x = 0.22;
  headGroup.add(jaw);

  // Protruding archaic dragon eyes + raised brow ridges
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.CylinderGeometry(0.019, 0.022, 0.035, 12),
      mats.bronzeBird
    );
    eye.rotation.z = Math.PI / 2;
    eye.position.set(side * 0.062, 0.028, 0.075);
    headGroup.add(eye);

    // Sweeping curved bronze dragon horn (双角)
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.042, 0.052, 0.02),
      new THREE.Vector3(side * 0.095, 0.118, -0.04),
      new THREE.Vector3(side * 0.135, 0.155, -0.14),
      new THREE.Vector3(side * 0.115, 0.205, -0.19),
    ]);
    const horn = new THREE.Mesh(
      createTaperedTubeGeometry(hornCurve, 12, 8, (t) => 0.016 * (1 - 0.72 * t)),
      mats.bronzeBird
    );
    horn.castShadow = true;
    headGroup.add(horn);

    // Scrolled mustache tendrils (龙须)
    const whiskerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.044, -0.015, 0.175),
      new THREE.Vector3(side * 0.115, -0.01, 0.21),
      new THREE.Vector3(side * 0.155, 0.032, 0.165),
    ]);
    const whisker = new THREE.Mesh(
      createTaperedTubeGeometry(whiskerCurve, 10, 6, (t) => 0.008 * (1 - 0.65 * t)),
      mats.bronzeBird
    );
    headGroup.add(whisker);
  }

  dragonGroup.add(headGroup);
  return { dragonGroup, headAnchor: headGroup };
}

export interface SacredTreeBuildResult {
  root: THREE.Group;
  sunBirds: SunBirdRig[];
  hangingRigs: HangingOrnamentRig[];
  explodeEntries: ExplodeEntry[];
  anchors: {
    topSunBird: THREE.Object3D;
    pedestalLeg: THREE.Object3D;
    branchJoint: THREE.Object3D;
    dragonHead: THREE.Object3D;
  };
}

export function buildSacredTree(mats: MaterialLibrary): SacredTreeBuildResult {
  const root = new THREE.Group();
  root.name = 'Sanxingdui_No1_Bronze_Sacred_Tree';

  const sunBirds: SunBirdRig[] = [];
  const hangingRigs: HangingOrnamentRig[] = [];
  const explodeEntries: ExplodeEntry[] = [];

  // 1. Three-legged domed circular bronze pedestal (Y = 0 .. 0.64)
  const pedestal = buildPedestal(mats);
  root.add(pedestal);
  explodeEntries.push({
    object: pedestal,
    basePos: pedestal.position.clone(),
    offset: new THREE.Vector3(0, 0.08, 0),
  });

  // 2. Segmented Ribbed Vertical Trunk (4 cast tiers reaching Y = 3.96m!)
  const trunkLower = buildTrunkSection(mats, 0.60, 1.46, 0.088, 0.076, true);
  const trunkMid1 = buildTrunkSection(mats, 1.46, 2.36, 0.075, 0.064, true);
  const trunkMid2 = buildTrunkSection(mats, 2.36, 3.18, 0.063, 0.052, true);
  const trunkCrown = buildTrunkSection(mats, 3.18, 3.74, 0.051, 0.038, false);

  // Crown lotus finial reaching exact 3.96m monument height
  const crownBlossom = buildSunBlossom(mats);
  crownBlossom.position.set(0, 3.74, 0);
  crownBlossom.scale.setScalar(1.18);
  trunkCrown.add(crownBlossom);

  const finialSpire = new THREE.Mesh(
    new THREE.ConeGeometry(0.022, 0.14, 12),
    mats.bronzeBird
  );
  finialSpire.position.set(0, 3.89, 0);
  trunkCrown.add(finialSpire);

  root.add(trunkLower, trunkMid1, trunkMid2, trunkCrown);

  explodeEntries.push(
    {
      object: trunkLower,
      basePos: trunkLower.position.clone(),
      offset: new THREE.Vector3(0, 0.24, 0),
    },
    {
      object: trunkMid1,
      basePos: trunkMid1.position.clone(),
      offset: new THREE.Vector3(0, 0.56, 0),
    },
    {
      object: trunkMid2,
      basePos: trunkMid2.position.clone(),
      offset: new THREE.Vector3(0, 0.88, 0),
    },
    {
      object: trunkCrown,
      basePos: trunkCrown.position.clone(),
      offset: new THREE.Vector3(0, 1.18, 0),
    }
  );

  // 3. Three Tiers × Three Curving Arched Bronze Branches (9 branches + 9 Sun-Birds)
  const tiers = [
    { y: 1.44, span: 1.14, baseAngle: 0.32, yExplode: 0.34, rExplode: 0.36 },
    { y: 2.34, span: 0.94, baseAngle: 1.38, yExplode: 0.68, rExplode: 0.42 },
    { y: 3.16, span: 0.72, baseAngle: 0.78, yExplode: 1.02, rExplode: 0.44 },
  ];

  let topSunBirdAnchor: THREE.Object3D = trunkCrown;
  let branchJointAnchor: THREE.Object3D = trunkMid2;

  tiers.forEach((tier, tIdx) => {
    for (let b = 0; b < 3; b++) {
      const angle = tier.baseAngle + (b * Math.PI * 2) / 3;
      const { branchGroup, birdAnchor } = buildBranchAssembly(
        mats,
        tIdx,
        b,
        angle,
        tier.span,
        tier.y,
        sunBirds,
        hangingRigs,
        explodeEntries
      );
      root.add(branchGroup);

      const radialDir = new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle));
      explodeEntries.push({
        object: branchGroup,
        basePos: branchGroup.position.clone(),
        offset: new THREE.Vector3(
          radialDir.x * tier.rExplode,
          tier.yExplode,
          radialDir.z * tier.rExplode
        ),
      });

      // Pick crisp left-facing Tier 3 sun-bird and right-facing Tier 2 branch joint as CAD anchors
      if (tIdx === 2 && b === 1) {
        topSunBirdAnchor = birdAnchor;
      }
      if (tIdx === 1 && b === 2) {
        branchJointAnchor = branchGroup;
      }
    }
  });

  // 4. Coiling Descending Bronze Dragon (缘树而下青铜神龙)
  const { dragonGroup, headAnchor } = buildCoilingDragon(mats);
  root.add(dragonGroup);
  explodeEntries.push({
    object: dragonGroup,
    basePos: dragonGroup.position.clone(),
    offset: new THREE.Vector3(0.46, 0.42, 0.38),
  });

  // Pedestal left-front anchor marker
  const pedestalLegAnchor = new THREE.Object3D();
  pedestalLegAnchor.position.set(-0.52, 0.28, 0.32);
  pedestal.add(pedestalLegAnchor);

  return {
    root,
    sunBirds,
    hangingRigs,
    explodeEntries,
    anchors: {
      topSunBird: topSunBirdAnchor,
      pedestalLeg: pedestalLegAnchor,
      branchJoint: branchJointAnchor,
      dragonHead: headAnchor,
    },
  };
}
