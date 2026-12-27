import * as THREE from 'three';

export interface SharedTangMaterials {
  crimsonWood: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  goldBronze: THREE.MeshStandardMaterial;
  darkTile: THREE.MeshStandardMaterial;
  eavePlaster: THREE.MeshStandardMaterial;
  snowMat: THREE.MeshStandardMaterial;
  lanternSilkRed: THREE.MeshStandardMaterial;
  lanternSilkAmber: THREE.MeshStandardMaterial;
}

/**
 * Helper to create a curved High Tang sweeping concave roof slope height at normalized t in [0..1]
 * (0 = top ridge, 1 = outer flying eave tip with subtle upward sweep).
 */
function tangCurveProfile(t: number, height: number, upturn: number): number {
  // Concave Tang pagoda sweep: steep near ridge, sweeping gently out and flaring up at eave tip
  const baseDrop = Math.pow(1 - t, 1.55) * height;
  const flare = Math.pow(Math.max(0, t - 0.68) / 0.32, 2.0) * upturn;
  return baseDrop + flare;
}

/**
 * Builds a High Tang stepped Dougong (斗拱) timber bracket cluster
 */
export function buildDougongCluster(mats: SharedTangMaterials, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const s = scale;
  // Bearing block (栌斗)
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.11 * s, 0.24 * s), mats.crimsonWood);
  g.add(cap);
  // Lower bracket arm (华拱)
  const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 0.10 * s, 0.52 * s), mats.crimsonWood);
  arm1.position.set(0, 0.10 * s, 0.08 * s);
  g.add(arm1);
  // Cross arm (泥道拱)
  const cross = new THREE.Mesh(new THREE.BoxGeometry(0.56 * s, 0.10 * s, 0.14 * s), mats.crimsonWood);
  cross.position.set(0, 0.10 * s, 0);
  g.add(cross);
  // Upper stepped cantilevered arm (令拱)
  const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.16 * s, 0.11 * s, 0.78 * s), mats.crimsonWood);
  arm2.position.set(0, 0.21 * s, 0.16 * s);
  g.add(arm2);
  // Gold end-caps (散斗)
  for (const dz of [-0.18, 0.24, 0.50]) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.18 * s, 0.08 * s, 0.14 * s), mats.goldBronze);
    block.position.set(0, 0.29 * s, dz * s);
    g.add(block);
  }
  return g;
}

export interface OctagonalRoofResult {
  group: THREE.Group;
  snowMeshes: THREE.Mesh[];
  hangingLanterns: THREE.Object3D[];
}

/**
 * Grand Sweeping High-Tang Octagonal Pagoda Roof (八角重檐唐风飞檐)
 * Includes:
 * - True curved concave swept octagonal shell (underside painted crimson/gold)
 * - 3D Instanced dark-jade/charcoal cylindrical ceramic tiles (筒瓦) + gilded drip ends (瓦当)
 * - 8 sweeping upturned corner hip ridges (戗脊) with gilded finials & corner wind-bells
 * - 8 hanging crimson/amber silk palace lanterns under the eaves
 * - Matching snow cover mesh for Auspicious Imperial Snow mode (长安瑞雪)
 */
export function buildOctagonalTangRoof(
  opts: {
    innerRadius: number;
    outerRadius: number;
    height: number;
    upturn?: number;
    tileRows?: number;
    addLanterns?: boolean;
    lanternMat?: 'red' | 'amber';
    ringTip?: boolean;
  },
  mats: SharedTangMaterials
): OctagonalRoofResult {
  const {
    innerRadius,
    outerRadius,
    height,
    upturn = 0.42,
    tileRows = 9,
    addLanterns = true,
    lanternMat = 'red',
    ringTip = false,
  } = opts;

  const group = new THREE.Group();
  const snowMeshes: THREE.Mesh[] = [];
  const hangingLanterns: THREE.Object3D[] = [];

  const sides = 8;
  const rings = 10;

  // Build custom sweeping octagonal curved roof mesh (with upturned corner vertices!)
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Also snow cover offset +0.085m above tile surface
  const snowPositions: number[] = [];

  for (let side = 0; side < sides; side++) {
    const a0 = (side / sides) * Math.PI * 2 + Math.PI / 8;
    const a1 = ((side + 1) / sides) * Math.PI * 2 + Math.PI / 8;
    const baseVert = positions.length / 3;

    // Subdivide along each face horizontally (uSteps=4) so corner upturn curves gracefully!
    const uSteps = 4;
    for (let r = 0; r <= rings; r++) {
      const tv = r / rings; // 0=top ridge, 1=outer eave
      const rad = THREE.MathUtils.lerp(innerRadius, outerRadius, tv);
      const yBase = tangCurveProfile(tv, height, upturn * 0.55);

      for (let u = 0; u <= uSteps; u++) {
        const tu = u / uSteps;
        const cornerFactor = Math.pow(Math.abs(tu - 0.5) * 2, 2.0); // 1 at corners, 0 at face mid
        const cornerFlare = Math.pow(tv, 2.2) * cornerFactor * upturn * 0.95;
        const cornerReach = 1.0 + Math.pow(tv, 1.8) * cornerFactor * 0.08;

        const x0 = Math.cos(a0) * rad * cornerReach;
        const z0 = Math.sin(a0) * rad * cornerReach;
        const x1 = Math.cos(a1) * rad * cornerReach;
        const z1 = Math.sin(a1) * rad * cornerReach;

        const x = THREE.MathUtils.lerp(x0, x1, tu);
        const z = THREE.MathUtils.lerp(z0, z1, tu);
        const y = yBase + cornerFlare;

        positions.push(x, y, z);
        uvs.push(tu * 2, tv * 2);
        // Snow settles softly over the 3D ceramic tiles on all 8 sweeping eaves
        const snowLift = 0.118 + (1 - tv) * 0.032;
        snowPositions.push(x * 0.996, y + snowLift, z * 0.996);
      }
    }

    const rowStride = uSteps + 1;
    for (let r = 0; r < rings; r++) {
      for (let u = 0; u < uSteps; u++) {
        const i0 = baseVert + r * rowStride + u;
        const i1 = i0 + 1;
        const i2 = i0 + rowStride;
        const i3 = i2 + 1;
        // Outward-and-upward (+Y) front-face winding
        indices.push(i0, i1, i2);
        indices.push(i1, i3, i2);
      }
    }
  }

  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roofGeo.setIndex(indices);
  roofGeo.computeVertexNormals();

  // Top ceramic slate backing
  const roofMesh = new THREE.Mesh(roofGeo, mats.darkTile);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Crimson timber soffit / eave underside slightly beneath roof shell (DoubleSide so underside is rich crimson!)
  const soffitMat = mats.crimsonWood.clone();
  soffitMat.side = THREE.DoubleSide;
  const soffitMesh = new THREE.Mesh(roofGeo, soffitMat);
  soffitMesh.position.y = -0.09;
  soffitMesh.scale.set(0.985, 0.98, 0.985);
  group.add(soffitMesh);

  // Snow blanket overlay (toggled in Auspicious Imperial Snow mode)
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.Float32BufferAttribute(snowPositions, 3));
  snowGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  snowGeo.setIndex(indices);
  snowGeo.computeVertexNormals();
  const snowMesh = new THREE.Mesh(snowGeo, mats.snowMat);
  snowMesh.receiveShadow = true;
  snowMesh.visible = false;
  group.add(snowMesh);
  snowMeshes.push(snowMesh);

  // 3D INSTANCED CYLINDRICAL CERAMIC ROOF TILES (筒瓦) across all 8 slopes!
  const tileRibGeo = new THREE.CylinderGeometry(0.055, 0.062, 1.0, 6, 1);
  tileRibGeo.rotateX(Math.PI / 2); // Align length along local Z
  const tileMatrices: THREE.Matrix4[] = [];
  const dripMatrices: THREE.Matrix4[] = [];

  const dummy = new THREE.Object3D();
  const pTop = new THREE.Vector3();
  const pBot = new THREE.Vector3();
  const mid = new THREE.Vector3();

  for (let side = 0; side < sides; side++) {
    const a0 = (side / sides) * Math.PI * 2 + Math.PI / 8;
    const a1 = ((side + 1) / sides) * Math.PI * 2 + Math.PI / 8;

    for (let k = 0; k < tileRows; k++) {
      const tu = (k + 0.5) / tileRows;
      const cornerFactor = Math.pow(Math.abs(tu - 0.5) * 2, 2.0);

      // 3 tile segments along slope to follow the concave Tang curve cleanly!
      const segs = 3;
      for (let s = 0; s < segs; s++) {
        const t0 = s / segs;
        const t1 = (s + 1) / segs;

        const r0 = THREE.MathUtils.lerp(innerRadius, outerRadius, t0) * (1 + Math.pow(t0, 1.8) * cornerFactor * 0.08);
        const r1 = THREE.MathUtils.lerp(innerRadius, outerRadius, t1) * (1 + Math.pow(t1, 1.8) * cornerFactor * 0.08);

        const y0 = tangCurveProfile(t0, height, upturn * 0.55) + Math.pow(t0, 2.2) * cornerFactor * upturn * 0.95 + 0.045;
        const y1 = tangCurveProfile(t1, height, upturn * 0.55) + Math.pow(t1, 2.2) * cornerFactor * upturn * 0.95 + 0.045;

        pTop.set(
          THREE.MathUtils.lerp(Math.cos(a0) * r0, Math.cos(a1) * r0, tu),
          y0,
          THREE.MathUtils.lerp(Math.sin(a0) * r0, Math.sin(a1) * r0, tu)
        );
        pBot.set(
          THREE.MathUtils.lerp(Math.cos(a0) * r1, Math.cos(a1) * r1, tu),
          y1,
          THREE.MathUtils.lerp(Math.sin(a0) * r1, Math.sin(a1) * r1, tu)
        );

        const len = pTop.distanceTo(pBot);
        mid.addVectors(pTop, pBot).multiplyScalar(0.5);
        dummy.position.copy(mid);
        dummy.lookAt(pBot);
        dummy.scale.set(1, 0.82, len * 1.04);
        dummy.updateMatrix();
        tileMatrices.push(dummy.matrix.clone());

        // Gilded eave-end circular drip tile (瓦当) at the bottom segment
        if (s === segs - 1) {
          dummy.position.copy(pBot);
          dummy.lookAt(pBot.clone().add(pBot.clone().sub(pTop)));
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          dripMatrices.push(dummy.matrix.clone());
        }
      }
    }
  }

  const instTiles = new THREE.InstancedMesh(tileRibGeo, mats.darkTile, tileMatrices.length);
  tileMatrices.forEach((m, i) => instTiles.setMatrixAt(i, m));
  instTiles.instanceMatrix.needsUpdate = true;
  instTiles.castShadow = true;
  instTiles.receiveShadow = true;
  group.add(instTiles);

  const dripGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.06, 8);
  dripGeo.rotateX(Math.PI / 2);
  const instDrips = new THREE.InstancedMesh(dripGeo, mats.goldBronze, dripMatrices.length);
  dripMatrices.forEach((m, i) => instDrips.setMatrixAt(i, m));
  instDrips.instanceMatrix.needsUpdate = true;
  group.add(instDrips);

  // 8 Curved Upturned Hip Ridges (戗脊) + Gilded Corner Finials + Hanging Palace Lanterns
  for (let side = 0; side < sides; side++) {
    const a = (side / sides) * Math.PI * 2 + Math.PI / 8;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const tv = i / 8;
      const rad = THREE.MathUtils.lerp(innerRadius, outerRadius, tv) * (1 + Math.pow(tv, 1.8) * 0.085);
      const y = tangCurveProfile(tv, height, upturn * 0.55) + Math.pow(tv, 2.2) * upturn * 0.98 + 0.095;
      pts.push(new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const ridgeGeo = new THREE.TubeGeometry(curve, 12, 0.085, 6, false);
    const ridgeMesh = new THREE.Mesh(ridgeGeo, mats.darkTile);
    ridgeMesh.castShadow = true;
    group.add(ridgeMesh);

    // Gilded dragon/phoenix upturned finial at corner tip
    const tip = pts[pts.length - 1];
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 6), mats.goldBronze);
    finial.position.set(tip.x * 1.015, tip.y + 0.14, tip.z * 1.015);
    finial.rotation.z = -Math.cos(a) * 0.42;
    finial.rotation.x = Math.sin(a) * 0.42;
    group.add(finial);

    // Gilded wind-bell (风铎) & hanging silk palace lantern under each upturned corner!
    if (addLanterns) {
      const hangPivot = new THREE.Group();
      hangPivot.position.set(tip.x * 0.94, tip.y - 0.08, tip.z * 0.94);

      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 5), mats.goldBronze);
      cord.position.y = -0.17;
      hangPivot.add(cord);

      // Palace lantern cap & base
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.07, 6), mats.goldBronze);
      cap.position.y = -0.36;
      hangPivot.add(cap);

      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.14, 0.34, 6),
        lanternMat === 'red' ? mats.lanternSilkRed : mats.lanternSilkAmber
      );
      body.position.y = -0.55;
      hangPivot.add(body);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.06, 6), mats.goldBronze);
      base.position.y = -0.74;
      hangPivot.add(base);

      // Crimson silk tassel
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.22, 5), mats.crimsonWood);
      tassel.position.y = -0.88;
      tassel.rotation.x = Math.PI;
      hangPivot.add(tassel);

      group.add(hangPivot);
      hangingLanterns.push(hangPivot);
    }
  }

  // Optional gilded roof crown ring at inner top edge
  if (ringTip) {
    const crownRing = new THREE.Mesh(
      new THREE.TorusGeometry(innerRadius * 0.97, 0.09, 8, 8),
      mats.goldBronze
    );
    crownRing.rotation.x = Math.PI / 2;
    crownRing.rotation.z = Math.PI / 8;
    crownRing.position.y = height + 0.06;
    group.add(crownRing);
  }

  return { group, snowMeshes, hangingLanterns };
}

/**
 * High Tang Rectangular Hip-and-Gable Pavilion Roof (唐风歇山顶) for Market Pavilions & Galleries
 * Includes sweeping eaves, 3D instanced ceramic tiles (筒瓦), gilded chiwen (鸱吻) ridge finials, and snow cover!
 */
export function buildGableHipTangRoof(
  opts: {
    width: number; // along X
    depth: number; // along Z
    height: number;
    upturn?: number;
    tileCols?: number;
  },
  mats: SharedTangMaterials
): { group: THREE.Group; snowMeshes: THREE.Mesh[] } {
  const { width, depth, height, upturn = 0.26, tileCols = 14 } = opts;
  const group = new THREE.Group();
  const snowMeshes: THREE.Mesh[] = [];

  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const ridgeHalfW = Math.max(0.4, halfW - halfD * 0.52);

  // Build front (+Z) and back (-Z) sweeping concave tile slopes + left/right hip skirts
  const slopeGeo = new THREE.BufferGeometry();
  const verts: number[] = [];
  const snowVerts: number[] = [];
  const idx: number[] = [];

  const uSteps = 8;
  const vSteps = 6;

  function addFace(signZ: number) {
    const base = verts.length / 3;
    for (let iv = 0; iv <= vSteps; iv++) {
      const tv = iv / vSteps; // 0=ridge, 1=eave
      const curHalfW = THREE.MathUtils.lerp(ridgeHalfW, halfW, tv);
      const z = signZ * tv * halfD;
      const yBase = tangCurveProfile(tv, height, upturn * 0.5);

      for (let iu = 0; iu <= uSteps; iu++) {
        const tu = iu / uSteps;
        const x = THREE.MathUtils.lerp(-curHalfW, curHalfW, tu);
        const cornerFactor = Math.pow(Math.abs(tu - 0.5) * 2, 2.2);
        const flare = Math.pow(tv, 2.0) * cornerFactor * upturn;
        const y = yBase + flare;

        verts.push(x, y, z);
        snowVerts.push(x * 0.992, y + 0.075, z * 0.992);
      }
    }
    const stride = uSteps + 1;
    for (let iv = 0; iv < vSteps; iv++) {
      for (let iu = 0; iu < uSteps; iu++) {
        const a = base + iv * stride + iu;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        if (signZ > 0) {
          idx.push(a, c, b, b, c, d);
        } else {
          idx.push(a, b, c, b, d, c);
        }
      }
    }
  }

  function addSideHip(signX: number) {
    const base = verts.length / 3;
    for (let iv = 0; iv <= vSteps; iv++) {
      const tv = iv / vSteps;
      const x = signX * THREE.MathUtils.lerp(ridgeHalfW, halfW, tv);
      const curHalfD = tv * halfD;
      const yBase = tangCurveProfile(tv, height, upturn * 0.5);

      for (let iu = 0; iu <= 4; iu++) {
        const tu = iu / 4;
        const z = THREE.MathUtils.lerp(-curHalfD, curHalfD, tu);
        const cornerFactor = Math.pow(Math.abs(tu - 0.5) * 2, 2.2);
        const flare = Math.pow(tv, 2.0) * cornerFactor * upturn;
        const y = yBase + flare;

        verts.push(x, y, z);
        snowVerts.push(x * 0.992, y + 0.075, z * 0.992);
      }
    }
    const stride = 5;
    for (let iv = 0; iv < vSteps; iv++) {
      for (let iu = 0; iu < 4; iu++) {
        const a = base + iv * stride + iu;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        if (signX > 0) {
          idx.push(a, b, c, b, d, c);
        } else {
          idx.push(a, c, b, b, c, d);
        }
      }
    }
  }

  addFace(1);
  addFace(-1);
  addSideHip(1);
  addSideHip(-1);

  slopeGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  slopeGeo.setIndex(idx);
  slopeGeo.computeVertexNormals();

  const roofMesh = new THREE.Mesh(slopeGeo, mats.darkTile);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  const soffit = new THREE.Mesh(slopeGeo, mats.crimsonWood);
  soffit.position.y = -0.07;
  soffit.scale.set(0.985, 0.96, 0.985);
  group.add(soffit);

  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.Float32BufferAttribute(snowVerts, 3));
  snowGeo.setIndex(idx);
  snowGeo.computeVertexNormals();
  const snowMesh = new THREE.Mesh(snowGeo, mats.snowMat);
  snowMesh.visible = false;
  snowMesh.receiveShadow = true;
  group.add(snowMesh);
  snowMeshes.push(snowMesh);

  // 3D Instanced Cylindrical Roof Tiles (筒瓦) along both front & back slopes
  const tileGeo = new THREE.CylinderGeometry(0.044, 0.05, 1.0, 6);
  tileGeo.rotateX(Math.PI / 2);
  const matsList: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const mid = new THREE.Vector3();

  for (const signZ of [-1, 1]) {
    for (let col = 0; col < tileCols; col++) {
      const tu = (col + 0.5) / tileCols;
      const cornerFactor = Math.pow(Math.abs(tu - 0.5) * 2, 2.2);
      for (let s = 0; s < 2; s++) {
        const t0 = s * 0.5;
        const t1 = (s + 1) * 0.5;
        const w0 = THREE.MathUtils.lerp(ridgeHalfW, halfW, t0);
        const w1 = THREE.MathUtils.lerp(ridgeHalfW, halfW, t1);
        p0.set(
          THREE.MathUtils.lerp(-w0, w0, tu),
          tangCurveProfile(t0, height, upturn * 0.5) + Math.pow(t0, 2.0) * cornerFactor * upturn + 0.04,
          signZ * t0 * halfD
        );
        p1.set(
          THREE.MathUtils.lerp(-w1, w1, tu),
          tangCurveProfile(t1, height, upturn * 0.5) + Math.pow(t1, 2.0) * cornerFactor * upturn + 0.04,
          signZ * t1 * halfD
        );
        mid.addVectors(p0, p1).multiplyScalar(0.5);
        dummy.position.copy(mid);
        dummy.lookAt(p1);
        dummy.scale.set(1, 0.8, p0.distanceTo(p1) * 1.05);
        dummy.updateMatrix();
        matsList.push(dummy.matrix.clone());
      }
    }
  }

  const inst = new THREE.InstancedMesh(tileGeo, mats.darkTile, matsList.length);
  matsList.forEach((m, i) => inst.setMatrixAt(i, m));
  inst.instanceMatrix.needsUpdate = true;
  inst.castShadow = true;
  group.add(inst);

  // Main Ridge Beam (正脊) + Gilded Tang Chiwen Owl-Tail Finials (鸱吻)
  const ridgeBeam = new THREE.Mesh(
    new THREE.BoxGeometry(ridgeHalfW * 2 + 0.16, 0.18, 0.18),
    mats.darkTile
  );
  ridgeBeam.position.y = height + 0.08;
  group.add(ridgeBeam);

  for (const sx of [-1, 1]) {
    const chiwen = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 6), mats.goldBronze);
    chiwen.position.set(sx * (ridgeHalfW + 0.05), height + 0.28, 0);
    chiwen.rotation.z = -sx * 0.25;
    group.add(chiwen);
  }

  return { group, snowMeshes };
}
