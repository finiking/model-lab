import * as THREE from 'three';
import type { MaterialBank } from '../materials';
import type { LanternRef } from '../types';

export interface OasisBuildResult {
  root: THREE.Group;
  poplarLeavesInst: THREE.InstancedMesh;
  snowMeshes: THREE.Object3D[];
  lanterns: LanternRef[];
  incenseOrigin: THREE.Vector3;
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

/**
 * Signed distance helper for the Crescent Oasis Spring basin (月牙泉)
 * Centered squarely at (x = 18.2, z = 6.2) in the right foreground oasis!
 */
function crescentBasinDepth(wx: number, wz: number): number {
  const dx = (wx - 18.2) / 9.2;
  const dz = (wz - 6.2) / 6.2;
  const dist = Math.sqrt(dx * dx + dz * dz);
  if (dist < 1.05) {
    return Math.min(1, (1.05 - dist) * 2.6) * 1.45;
  }
  return 0;
}

export function buildOasisAndProps(mats: MaterialBank): OasisBuildResult {
  const root = new THREE.Group();
  root.name = 'OasisAndDesertForeground';

  const snowMeshes: THREE.Object3D[] = [];
  const lanterns: LanternRef[] = [];
  const rand = mulberry32(9611);

  // =========================================================================
  // 1. WIND-RIPPLED DESERT DUNES & CRESCENT OASIS BASIN (大漠沙丘与月牙泉盆地)
  // =========================================================================
  const terrainGeo = new THREE.PlaneGeometry(66.8, 50.8, 84, 68);
  terrainGeo.rotateX(-Math.PI * 0.5);
  const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);

    let y = 0.22;
    // Flat courtyard zone in front of Nine-Story Pavilion
    const inCourtyard = x > -24.5 && x < 5.6 && z > 10.5 && z < 23.5;
    // Flat cave interior zone
    const inCave = x > -13.0 && x < 6.0 && z > -16.5 && z < 11.0;

    if (!inCourtyard && !inCave) {
      // Sculpted wind-swept Mingsha desert sand dunes on right foreground & outer flanks
      const dune1 = Math.sin(x * 0.14 + z * 0.11) * 0.85;
      const dune2 = Math.cos(x * 0.24 - z * 0.17) * 0.45;
      const rightRise = Math.max(0, (x - 10) / 22) * Math.max(0, (-z - 2) / 18) * 3.2;
      const frontDune = Math.max(0, (x - 12) / 20) * Math.max(0, (z - 13) / 12) * 1.9;
      y = 0.55 + Math.max(0, dune1 + dune2 + 0.5) + rightRise + frontDune;
    }

    // Carve natural depression for Crescent Oasis Spring (月牙泉)
    const basin = crescentBasinDepth(x, z);
    if (basin > 0) {
      y = 0.52 - basin;
    }

    // Keep clean plinth edge height
    const edgeFadeX = Math.max(0, (Math.abs(x) - 31.2) / 2.2);
    const edgeFadeZ = Math.max(0, (Math.abs(z) - 23.2) / 2.2);
    const edgeFade = Math.min(1, Math.max(edgeFadeX, edgeFadeZ));
    y = THREE.MathUtils.lerp(y, 0.16, edgeFade);

    tPos.setY(i, y);
  }
  terrainGeo.computeVertexNormals();

  const terrainMesh = new THREE.Mesh(terrainGeo, mats.desertSand);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // Subtle desert dune snow blanket (hidden unless snow climate active)
  const snowDuneMesh = new THREE.Mesh(terrainGeo, mats.snowCap);
  snowDuneMesh.position.y = 0.14;
  snowDuneMesh.visible = false;
  snowDuneMesh.receiveShadow = true;
  root.add(snowDuneMesh);
  snowMeshes.push(snowDuneMesh);

  // =========================================================================
  // 2. CRESCENT OASIS SPRING WATER & SHORELINE (月牙泉水脉)
  // =========================================================================
  // Build custom crescent water plane shape (generous jewel-like Crescent Spring 月牙泉)
  // Centered squarely inside the carved oasis basin at (18.2, 6.2)
  const waterShape = new THREE.Shape();
  waterShape.moveTo(-7.8, 2.2);
  waterShape.bezierCurveTo(-4.8, -5.2, 5.2, -5.2, 8.2, 1.8);
  waterShape.bezierCurveTo(3.8, -1.0, -3.4, -0.8, -7.8, 2.2);

  const waterGeo = new THREE.ShapeGeometry(waterShape, 40);
  waterGeo.rotateX(-Math.PI * 0.5);
  // Normalize UVs cleanly for depth gradient
  waterGeo.computeBoundingBox();
  const wb = waterGeo.boundingBox!;
  const wUv = waterGeo.attributes.uv as THREE.BufferAttribute;
  const wPos = waterGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < wPos.count; i++) {
    const u = (wPos.getX(i) - wb.min.x) / Math.max(wb.max.x - wb.min.x, 1e-4);
    const v = (wPos.getZ(i) - wb.min.z) / Math.max(wb.max.z - wb.min.z, 1e-4);
    wUv.setXY(i, u, v);
  }

  const waterMesh = new THREE.Mesh(waterGeo, mats.oasisWaterShader);
  waterMesh.position.set(18.2, 0.52, 5.0);
  root.add(waterMesh);

  // Shoreline sandstone boulders & oasis reeds ringing the Crescent Spring
  const reedMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6b7f48'),
    roughness: 0.85,
  });
  const shorePts: [number, number][] = [
    [11.2, 5.6],
    [13.4, 8.6],
    [17.8, 10.2],
    [22.4, 9.2],
    [25.2, 6.4],
    [24.2, 3.6],
    [18.2, 4.2],
    [14.2, 4.6],
  ];
  for (const [sx, sz] of shorePts) {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.55 + rand() * 0.45, 0),
      mats.sandstone
    );
    rock.scale.set(1.3, 0.55, 1.1);
    rock.position.set(sx, 0.36, sz);
    rock.rotation.y = rand() * Math.PI * 2;
    root.add(rock);

    // Delicate lakeside desert reeds
    for (let r = 0; r < 5; r++) {
      const stalk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.045, 0.9 + rand() * 0.85, 5),
        reedMat
      );
      stalk.position.set(sx + (rand() - 0.5) * 1.4, 0.72, sz + (rand() - 0.5) * 1.4);
      stalk.rotation.z = (rand() - 0.5) * 0.28;
      stalk.rotation.x = (rand() - 0.5) * 0.22;
      root.add(stalk);
    }
  }

  // =========================================================================
  // 3. GNARLED DESERT POPLARS (胡杨) WITH GPU-INSTANCED ALPHA-CUTOUT LEAF CLUSTERS
  //    Strictly ZERO chunky low-poly spheres!
  // =========================================================================
  interface LeafCardTransform {
    pos: THREE.Vector3;
    quat: THREE.Quaternion;
    scale: THREE.Vector3;
    color: THREE.Color;
  }
  const leafCards: LeafCardTransform[] = [];
  const leafPalette = [
    new THREE.Color('#ffe466'),
    new THREE.Color('#f5c93c'),
    new THREE.Color('#ffec82'),
    new THREE.Color('#eab42e'),
    new THREE.Color('#f9d852'),
  ];

  const addGnarledPoplar = (tx: number, tz: number, heightScale: number, seedOffset: number) => {
    const treeG = new THREE.Group();
    treeG.position.set(tx, 0.35, tz);

    // Twisted multi-segment tapered trunk (胡杨苍劲曲干)
    let cur = new THREE.Vector3(0, 0, 0);
    const trunkSegments = 4;
    for (let s = 0; s < trunkSegments; s++) {
      const segH = (1.55 + rand() * 0.4) * heightScale;
      const rBot = (0.48 - s * 0.085) * heightScale;
      const rTop = (0.4 - s * 0.085) * heightScale;
      const leanX = Math.sin(seedOffset + s * 1.3) * 0.36 * heightScale;
      const leanZ = Math.cos(seedOffset + s * 1.1) * 0.32 * heightScale;
      const next = new THREE.Vector3(cur.x + leanX, cur.y + segH, cur.z + leanZ);

      const dir = new THREE.Vector3().subVectors(next, cur);
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, dir.length(), 7),
        mats.poplarBark
      );
      seg.position.copy(cur).addScaledVector(dir, 0.5);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      seg.castShadow = true;
      treeG.add(seg);
      cur = next;
    }

    // 5 Gnarled spreading limbs radiating from the upper crown
    const limbCount = 5;
    for (let b = 0; b < limbCount; b++) {
      const ang = (b / limbCount) * Math.PI * 2 + seedOffset * 0.7;
      const limbLen = (2.6 + rand() * 1.5) * heightScale;
      const limbEnd = new THREE.Vector3(
        cur.x + Math.cos(ang) * limbLen * 0.85,
        cur.y + limbLen * (0.48 + rand() * 0.34),
        cur.z + Math.sin(ang) * limbLen * 0.85
      );
      const dir = new THREE.Vector3().subVectors(limbEnd, cur);
      const limb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08 * heightScale, 0.21 * heightScale, dir.length(), 6),
        mats.poplarBark
      );
      limb.position.copy(cur).addScaledVector(dir, 0.5);
      limb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      limb.castShadow = true;
      treeG.add(limb);

      // Sub-branches & airy GPU-instanced golden alpha-cutout leaf clusters around each limb tip
      const clusterCenters = [
        limbEnd.clone().add(new THREE.Vector3(tx, 0.35, tz)),
        cur.clone().lerp(limbEnd, 0.65).add(new THREE.Vector3(tx, 0.65, tz)),
      ];
      for (const cc of clusterCenters) {
        const frondPairs = 12;
        for (let f = 0; f < frondPairs; f++) {
          const offset = new THREE.Vector3(
            (rand() - 0.5) * 2.5 * heightScale,
            (rand() - 0.35) * 1.65 * heightScale,
            (rand() - 0.5) * 2.5 * heightScale
          );
          const pos = cc.clone().add(offset);
          const cardScale = (1.35 + rand() * 0.95) * heightScale;
          const col = leafPalette[Math.floor(rand() * leafPalette.length)];
          const yaw = rand() * Math.PI * 2;
          const pitch = (rand() - 0.5) * 0.55;

          // Crossed pair of alpha-cutout botanical leaf fronds (airy, natural from all 360° angles!)
          for (const crossRot of [0, Math.PI * 0.5]) {
            const q = new THREE.Quaternion().setFromEuler(
              new THREE.Euler(pitch, yaw + crossRot, (rand() - 0.5) * 0.3)
            );
            leafCards.push({
              pos,
              quat: q,
              scale: new THREE.Vector3(cardScale, cardScale, cardScale),
              color: col,
            });
          }
        }
      }
    }

    // Light snow dusting tuft on branch forks (hidden unless snow climate)
    const branchSnow = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 0.22, 8), mats.snowCap);
    branchSnow.position.set(cur.x, cur.y + 1.15 * heightScale, cur.z);
    branchSnow.visible = false;
    treeG.add(branchSnow);
    snowMeshes.push(branchSnow);

    root.add(treeG);
  };

  // Carefully placed around Crescent Spring & courtyard flanks (ZERO occlusion of Buddha cutaway OR Crescent Spring!)
  addGnarledPoplar(10.8, 16.4, 1.04, 1.1);
  addGnarledPoplar(26.8, 11.8, 1.16, 2.4);
  addGnarledPoplar(27.2, -3.2, 1.02, 3.8);
  addGnarledPoplar(13.2, -4.6, 0.9, 4.9);
  addGnarledPoplar(-22.8, 17.8, 1.12, 6.2);

  // Build GPU-instanced alpha-cutout Desert Poplar leaf clusters
  const leafGeo = new THREE.PlaneGeometry(1.0, 1.0);
  const poplarLeavesInst = new THREE.InstancedMesh(leafGeo, mats.poplarLeaf, leafCards.length);
  poplarLeavesInst.name = 'InstancedDesertPoplarLeaves';
  const dummyMat = new THREE.Matrix4();
  leafCards.forEach((lc, i) => {
    dummyMat.compose(lc.pos, lc.quat, lc.scale);
    poplarLeavesInst.setMatrixAt(i, dummyMat);
    poplarLeavesInst.setColorAt(i, lc.color);
  });
  poplarLeavesInst.instanceMatrix.needsUpdate = true;
  if (poplarLeavesInst.instanceColor) poplarLeavesInst.instanceColor.needsUpdate = true;
  root.add(poplarLeavesInst);

  // =========================================================================
  // 4. TEMPLE APPROACH COURTYARD, INCENSE CAULDRON, LANTERNS & PILGRIMS
  // =========================================================================
  const courtyard = new THREE.Mesh(new THREE.BoxGeometry(28.5, 0.36, 12.6), mats.courtyardStone);
  courtyard.position.set(-9.0, 0.22, 17.4);
  courtyard.receiveShadow = true;
  root.add(courtyard);

  // Carved stone axial walkway leading straight to Nine-Story Pavilion stairs
  const axialWalk = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.42, 12.4), mats.lotusStone);
  axialWalk.position.set(-3.8, 0.25, 17.6);
  axialWalk.receiveShadow = true;
  root.add(axialWalk);

  // Bronze Tripod Temple Incense Burner (青铜三足香炉)
  const burnerGroup = new THREE.Group();
  burnerGroup.position.set(-3.8, 0.46, 17.2);

  const bPlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.55, 0.48, 8), mats.lotusStone);
  bPlinth.position.y = 0.24;
  burnerGroup.add(bPlinth);

  const bBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 1.05, 14), mats.gildedBronze);
  bBowl.position.y = 1.15;
  bBowl.castShadow = true;
  burnerGroup.add(bBowl);

  const bRim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.12, 8, 16), mats.gildedBronze);
  bRim.position.y = 1.66;
  bRim.rotation.x = Math.PI * 0.5;
  burnerGroup.add(bRim);

  const bEmber = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.12, 12), mats.butterLampGlow);
  bEmber.position.y = 1.62;
  burnerGroup.add(bEmber);

  root.add(burnerGroup);
  const incenseOrigin = new THREE.Vector3(-3.8, 2.2, 17.2);

  // Pair of Tall Wooden Temple Lantern Posts flanking the courtyard entrance
  const postCoords: [number, number][] = [
    [-9.2, 16.5],
    [1.6, 16.5],
    [-15.6, 15.0],
    [7.2, 14.5],
  ];
  postCoords.forEach(([px, pz], idx) => {
    const pGroup = new THREE.Group();
    pGroup.position.set(px, 0.4, pz);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.4, 8), mats.vermilionWood);
    pole.position.y = 2.2;
    pole.castShadow = true;
    pGroup.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.14), mats.vermilionWood);
    arm.position.set(0.38, 4.25, 0);
    pGroup.add(arm);

    const pivot = new THREE.Group();
    pivot.position.set(0.75, 4.18, 0);
    const lMat = mats.lanternGlow.clone();
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), lMat);
    globe.scale.set(0.85, 1.2, 0.85);
    globe.position.y = -0.42;
    pivot.add(globe);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.16, 8), mats.darkTimber);
    cap.position.y = -0.05;
    pivot.add(cap);
    pGroup.add(pivot);

    lanterns.push({
      mesh: globe,
      material: lMat,
      pivot,
      phase: idx * 1.3 + 0.5,
      baseEmissive: 1.45,
    });
    root.add(pGroup);
  });

  // Miniature Silk Road Pilgrims, Buddhist Monks & Scholars (丝路行旅与礼佛僧众, 1:100 human height ~1.7m)
  const pilgrimSpecs: { x: number; z: number; rot: number; robeColor: string }[] = [
    { x: -5.4, z: 15.2, rot: 0.25, robeColor: '#b5562b' },
    { x: -2.1, z: 15.6, rot: -0.35, robeColor: '#c98834' },
    { x: -6.8, z: 18.8, rot: 0.5, robeColor: '#365e75' },
    { x: -1.4, z: 19.6, rot: -0.2, robeColor: '#8d3625' },
    { x: 4.8, z: 16.2, rot: -0.9, robeColor: '#45705c' },
    { x: 6.1, z: 15.4, rot: -1.1, robeColor: '#c48f48' },
    { x: -13.2, z: 14.4, rot: 0.15, robeColor: '#a6432b' },
    { x: 10.6, z: 11.4, rot: -0.6, robeColor: '#396278' },
  ];

  for (const ps of pilgrimSpecs) {
    const fg = new THREE.Group();
    fg.position.set(ps.x, 0.42, ps.z);
    fg.rotation.y = ps.rot;

    const rMat = new THREE.MeshStandardMaterial({ color: ps.robeColor, roughness: 0.82 });
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.32, 8), rMat);
    robe.position.y = 0.66;
    robe.castShadow = true;
    fg.add(robe);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), mats.buddhaSkin);
    head.position.y = 1.46;
    fg.add(head);

    root.add(fg);
  }

  return {
    root,
    poplarLeavesInst,
    snowMeshes,
    lanterns,
    incenseOrigin,
  };
}
