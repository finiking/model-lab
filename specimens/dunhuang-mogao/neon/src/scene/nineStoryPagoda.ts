import * as THREE from 'three';
import type { MaterialBank } from '../materials';
import { createPlaqueTexture } from '../textures';
import type { LanternRef, WindBellRef } from '../types';

export interface PagodaBuildResult {
  pagodaGroup: THREE.Group;
  windBells: WindBellRef[];
  lanterns: LanternRef[];
  snowMeshes: THREE.Object3D[];
}

interface TilePlacement {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  scale: THREE.Vector3;
}

/**
 * Generates a concave sweeping Chinese flying-eave roof shell (反宇飞檐翘角)
 * spanning `width` (X) × `depth` (Z), rising `rise` (Y), with upturned corner tips.
 */
function createFlyingEaveRoofGeo(
  bottomW: number,
  topW: number,
  bottomD: number,
  topD: number,
  rise: number,
  cornerLift: number,
  frontOnlyHip = true
): THREE.BufferGeometry {
  const segU = 18; // along X
  const segV = 8; // along slope from bottom eave to top ridge
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Helper to append a curved trapezoidal roof face
  const addCurvedFace = (
    bl: THREE.Vector3,
    br: THREE.Vector3,
    tr: THREE.Vector3,
    tl: THREE.Vector3,
    liftLeft: boolean,
    liftRight: boolean
  ) => {
    const baseIndex = positions.length / 3;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV; // 0 = bottom eave, 1 = top ridge
      // Concave Chinese sag (举折 curve)
      const curveY = Math.pow(v, 1.48);
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const bot = new THREE.Vector3().lerpVectors(bl, br, u);
        const top = new THREE.Vector3().lerpVectors(tl, tr, u);
        const x = THREE.MathUtils.lerp(bot.x, top.x, v);
        const z = THREE.MathUtils.lerp(bot.z, top.z, v);
        let y = THREE.MathUtils.lerp(bot.y, top.y, curveY);

        // Sweeping upturned flying eave corners (翼角起翘)
        const eaveFactor = Math.pow(1 - v, 2.0);
        const leftCorner = liftLeft ? Math.pow(Math.max(0, 1 - u * 3.1), 2.1) : 0;
        const rightCorner = liftRight ? Math.pow(Math.max(0, (u - 0.68) / 0.32), 2.1) : 0;
        y += (leftCorner + rightCorner) * cornerLift * eaveFactor;

        positions.push(x, y, z);
        uvs.push(u, v);
      }
    }

    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = baseIndex + iv * (segU + 1) + iu;
        const b = a + 1;
        const c = a + (segU + 1);
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }
  };

  const bHalfW = bottomW * 0.5;
  const tHalfW = topW * 0.5;
  const bFrontZ = bottomD * 0.5;
  const bBackZ = -bottomD * 0.5;
  const tFrontZ = topD * 0.5;
  const tBackZ = -topD * 0.5;

  // Front sweeping slope (+Z)
  addCurvedFace(
    new THREE.Vector3(-bHalfW, 0, bFrontZ),
    new THREE.Vector3(bHalfW, 0, bFrontZ),
    new THREE.Vector3(tHalfW, rise, tFrontZ),
    new THREE.Vector3(-tHalfW, rise, tFrontZ),
    true,
    true
  );

  // Left (West) side slope (-X)
  addCurvedFace(
    new THREE.Vector3(-bHalfW, 0, bBackZ),
    new THREE.Vector3(-bHalfW, 0, bFrontZ),
    new THREE.Vector3(-tHalfW, rise, tFrontZ),
    new THREE.Vector3(-tHalfW, rise, tBackZ),
    !frontOnlyHip,
    true
  );

  // Right (East) side slope (+X)
  addCurvedFace(
    new THREE.Vector3(bHalfW, 0, bFrontZ),
    new THREE.Vector3(bHalfW, 0, bBackZ),
    new THREE.Vector3(tHalfW, rise, tBackZ),
    new THREE.Vector3(tHalfW, rise, tFrontZ),
    true,
    !frontOnlyHip
  );

  // Rear slope for crowning 9th story roof
  if (!frontOnlyHip) {
    addCurvedFace(
      new THREE.Vector3(bHalfW, 0, bBackZ),
      new THREE.Vector3(-bHalfW, 0, bBackZ),
      new THREE.Vector3(-tHalfW, rise, tBackZ),
      new THREE.Vector3(tHalfW, rise, tBackZ),
      true,
      true
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function addWindBell(
  parent: THREE.Object3D,
  mats: MaterialBank,
  x: number,
  y: number,
  z: number,
  phase: number,
  windBells: WindBellRef[]
): void {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);

  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 5), mats.gildedBronze);
  wire.position.y = -0.17;
  pivot.add(wire);

  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 8), mats.gildedBronze);
  bell.position.y = -0.44;
  pivot.add(bell);

  const clapper = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, 0.14), mats.gildedBronze);
  clapper.position.y = -0.74;
  pivot.add(clapper);

  parent.add(pivot);
  windBells.push({ pivot, phase, amp: 0.12 + (phase % 0.07) });
}

export function buildNineStoryPagoda(mats: MaterialBank): PagodaBuildResult {
  const pagodaGroup = new THREE.Group();
  pagodaGroup.name = 'NineStoryPagoda';
  // Anchored neatly in front of Cave 96 recess (center x = -3.8, base z = +6.4)
  pagodaGroup.position.set(-3.8, 0, 6.4);

  const windBells: WindBellRef[] = [];
  const lanterns: LanternRef[] = [];
  const snowMeshes: THREE.Object3D[] = [];
  const tilePlacements: TilePlacement[] = [];

  const roofTileMatDouble = mats.roofTile.clone();
  roofTileMatDouble.side = THREE.DoubleSide;
  const snowMatDouble = mats.snowCap.clone();
  snowMatDouble.side = THREE.DoubleSide;

  // =========================================================================
  // 1. GROUND STONE TERRACE, SPIRIT RAMP & CEREMONIAL ENTRY (九层楼台基与御路丹陛)
  // =========================================================================
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(17.4, 1.5, 11.4), mats.courtyardStone);
  terrace.position.set(0, 0.75, 0.4);
  terrace.castShadow = true;
  terrace.receiveShadow = true;
  pagodaGroup.add(terrace);

  // Carved stone terrace balustrades flanking the central entry steps
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.85, 0.36), mats.courtyardStone);
    rail.position.set(side * 5.6, 1.9, 5.9);
    pagodaGroup.add(rail);

    for (let p = 0; p < 4; p++) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.15, 0.38), mats.lotusStone);
      post.position.set(side * (3.0 + p * 1.8), 2.05, 5.9);
      pagodaGroup.add(post);
    }
  }

  // Central ceremonial stone steps + dragon-lotus spirit ramp (御路丹陛)
  for (let s = 0; s < 6; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(5.4, 0.25, 0.45 + (5 - s) * 0.42),
      mats.courtyardStone
    );
    step.position.set(0, 0.125 + s * 0.25, 6.1 + (5 - s) * 0.21);
    step.receiveShadow = true;
    pagodaGroup.add(step);
  }
  const spiritRamp = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.18, 2.7), mats.lotusStone);
  spiritRamp.position.set(0, 0.86, 7.15);
  spiritRamp.rotation.x = 0.52;
  pagodaGroup.add(spiritRamp);

  // =========================================================================
  // 2. NINE ASCENDING TAPERING WOODEN STORIES (一层至九层依山木构)
  // =========================================================================
  const storySpecs = [
    { y: 1.5, h: 4.9, w: 14.8, d: 8.6, bays: 5 }, // Story 1
    { y: 6.4, h: 4.3, w: 13.6, d: 7.9, bays: 5 }, // Story 2
    { y: 10.7, h: 4.1, w: 12.4, d: 7.3, bays: 5 }, // Story 3
    { y: 14.8, h: 3.9, w: 11.2, d: 6.8, bays: 3 }, // Story 4
    { y: 18.7, h: 3.7, w: 10.1, d: 6.3, bays: 3 }, // Story 5
    { y: 22.4, h: 3.5, w: 9.0, d: 5.8, bays: 3 }, // Story 6
    { y: 25.9, h: 3.3, w: 7.9, d: 5.3, bays: 3 }, // Story 7
    { y: 29.2, h: 3.2, w: 6.8, d: 4.9, bays: 3 }, // Story 8
    { y: 32.4, h: 3.4, w: 5.7, d: 4.5, bays: 3 }, // Story 9
  ];

  // Authentic "北大像" horizontal signboard above Story 1 portal
  const beiDaXiangTex = createPlaqueTexture('北 大 像', undefined, '#1b2c3b', '#e5bc69', '#f6d687');
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: beiDaXiangTex,
    roughness: 0.42,
    metalness: 0.25,
  });

  const upVec = new THREE.Vector3(0, 1, 0);

  storySpecs.forEach((st, idx) => {
    const storyG = new THREE.Group();
    storyG.name = `PagodaStory_${idx + 1}`;
    // Align back of each story near cliff face (-4.2) so pagoda steps cleanly back as it rises
    const zCenter = -4.2 + st.d * 0.5;
    storyG.position.set(0, st.y, zCenter);

    const halfW = st.w * 0.5;
    const halfD = st.d * 0.5;

    // 2A. Ochre earthen core wall (front + west side; east side gracefully open-timbered at back so cutaway reads cleanly!)
    const frontWall = new THREE.Mesh(
      new THREE.BoxGeometry(st.w - 0.8, st.h - 0.65, 0.55),
      idx === 0 ? mats.vermilionWood : mats.ochreTimber
    );
    frontWall.position.set(0, (st.h - 0.65) * 0.5, halfD - 0.55);
    frontWall.castShadow = true;
    frontWall.receiveShadow = true;
    storyG.add(frontWall);

    // West side infill wall
    const westWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, st.h - 0.65, st.d - 0.8),
      mats.ochreTimber
    );
    westWall.position.set(-halfW + 0.45, (st.h - 0.65) * 0.5, 0);
    westWall.castShadow = true;
    storyG.add(westWall);

    // East side open timber gallery colonnade (preserves exterior authenticity while revealing interior depth)
    const eastRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.88, st.d - 0.8),
      mats.vermilionWood
    );
    eastRail.position.set(halfW - 0.25, 0.48, 0);
    storyG.add(eastRail);

    // 2B. Front & Side Vermilion Timber Columns (朱红檐柱)
    const colCount = st.bays + 1;
    for (let c = 0; c < colCount; c++) {
      const cx = -halfW + 0.35 + (c / (colCount - 1)) * (st.w - 0.7);
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24 - idx * 0.008, 0.27 - idx * 0.008, st.h, 10),
        mats.vermilionWood
      );
      col.position.set(cx, st.h * 0.5, halfD - 0.16);
      col.castShadow = true;
      storyG.add(col);

      // Stone plinth drum (柱础)
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.22, 10), mats.lotusStone);
      drum.position.set(cx, 0.11, halfD - 0.16);
      storyG.add(drum);
    }

    // Side columns (west & east)
    for (const side of [-1, 1]) {
      for (const cz of [-halfD + 0.4, 0]) {
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.24, st.h, 8),
          mats.vermilionWood
        );
        col.position.set(side * (halfW - 0.25), st.h * 0.5, cz);
        storyG.add(col);
      }
    }

    // 2C. Glowing Backlit Lattice Windows & Doors (直棂花窗与朱门)
    const bayW = (st.w - 1.1) / st.bays;
    for (let b = 0; b < st.bays; b++) {
      const bx = -halfW + 0.55 + (b + 0.5) * bayW;
      const isCenter = b === Math.floor(st.bays / 2);
      const winW = bayW * (isCenter ? 0.74 : 0.62);
      const winH = st.h * (idx === 0 && isCenter ? 0.68 : 0.56);

      const winPane = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), mats.latticeWindow);
      winPane.position.set(bx, st.h * (idx === 0 && isCenter ? 0.36 : 0.48), halfD - 0.24);
      storyG.add(winPane);

      // Window sill / red balustrade
      if (!(idx === 0 && isCenter)) {
        const bal = new THREE.Mesh(
          new THREE.BoxGeometry(bayW * 0.88, 0.72, 0.16),
          mats.vermilionWood
        );
        bal.position.set(bx, 0.44, halfD - 0.14);
        storyG.add(bal);
      }
    }

    // Story 1 "北大像" horizontal signboard + flanking entrance lanterns
    if (idx === 0) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.25, 0.22), plaqueMat);
      board.position.set(0, st.h - 1.0, halfD + 0.12);
      storyG.add(board);

      for (const lx of [-2.4, 2.4]) {
        const lp = new THREE.Group();
        lp.position.set(lx, st.h - 0.55, halfD + 0.32);
        const lMat = mats.lanternGlow.clone();
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), lMat);
        globe.scale.set(0.85, 1.2, 0.85);
        globe.position.y = -0.58;
        lp.add(globe);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.14, 8), mats.darkTimber);
        cap.position.y = -0.2;
        lp.add(cap);
        storyG.add(lp);
        lanterns.push({
          mesh: globe,
          material: lMat,
          pivot: lp,
          phase: lx * 0.7,
          baseEmissive: 1.5,
        });
      }
    }

    // 2D. Painted Dunhuang Architrave Beam (青绿彩画额枋) & Multi-Tiered DouGong Brackets (斗拱)
    const architrave = new THREE.Mesh(
      new THREE.BoxGeometry(st.w + 0.25, 0.62, 0.52),
      mats.paintedBeam
    );
    architrave.position.set(0, st.h - 0.32, halfD - 0.12);
    storyG.add(architrave);

    const douGongCount = Math.max(4, st.bays * 2 + 1);
    for (let d = 0; d < douGongCount; d++) {
      const dx = -halfW + 0.3 + (d / (douGongCount - 1)) * (st.w - 0.6);
      // Two-stepped corbel bracket cluster
      const dg1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.68), mats.vermilionWood);
      dg1.position.set(dx, st.h - 0.02, halfD + 0.18);
      storyG.add(dg1);
      const dg2 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 1.08), mats.ochreTimber);
      dg2.position.set(dx, st.h + 0.2, halfD + 0.36);
      storyG.add(dg2);
    }

    // Side painted architraves & brackets
    for (const side of [-1, 1]) {
      const sideBeam = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.56, st.d + 0.2),
        mats.paintedBeam
      );
      sideBeam.position.set(side * (halfW - 0.16), st.h - 0.32, 0);
      storyG.add(sideBeam);
    }

    // 2E. Sweeping Concave Upturned Flying Eaves Roof (飞檐翘角)
    const isTop = idx === storySpecs.length - 1;
    const eaveOverhang = isTop ? 2.4 : 2.1 - idx * 0.05;
    const roofBotW = st.w + eaveOverhang * 2;
    const roofTopW = isTop ? 1.4 : st.w - 0.6;
    const roofBotD = st.d + eaveOverhang * (isTop ? 1.9 : 1.35);
    const roofTopD = isTop ? 0.45 : st.d - 0.8;
    const roofRise = isTop ? 3.9 : 1.65 - idx * 0.03;
    const cornerLift = isTop ? 1.25 : 0.78 - idx * 0.02;

    const roofGeo = createFlyingEaveRoofGeo(
      roofBotW,
      roofTopW,
      roofBotD,
      roofTopD,
      roofRise,
      cornerLift,
      !isTop
    );
    const roofMesh = new THREE.Mesh(roofGeo, roofTileMatDouble);
    const roofY = st.h + 0.14;
    const roofZ = isTop ? 0 : eaveOverhang * 0.32;
    roofMesh.position.set(0, roofY, roofZ);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    storyG.add(roofMesh);

    // Snow cap hugging the concave roof slope (toggled in snow mode)
    const roofSnow = new THREE.Mesh(roofGeo, snowMatDouble);
    roofSnow.position.set(0, roofY + 0.14, roofZ);
    roofSnow.scale.set(0.985, 0.99, 0.985);
    roofSnow.visible = false;
    storyG.add(roofSnow);
    snowMeshes.push(roofSnow);

    // Gilded ridge lines & upturned corner hip ridges (垂脊与吻兽)
    for (const side of [-1, 1]) {
      const pBot = new THREE.Vector3(
        side * roofBotW * 0.5,
        roofY + cornerLift + 0.06,
        roofZ + roofBotD * 0.5
      );
      const pTop = new THREE.Vector3(
        side * roofTopW * 0.5,
        roofY + roofRise + 0.08,
        roofZ + roofTopD * 0.5
      );
      const dir = new THREE.Vector3().subVectors(pTop, pBot);
      const len = dir.length();
      const ridge = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.22, len),
        isTop ? mats.gildedBronze : mats.roofTile
      );
      ridge.position.copy(pBot).addScaledVector(dir, 0.5);
      ridge.lookAt(pTop);
      storyG.add(ridge);

      // Corner ridge beast finial (翼角套兽)
      const beast = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 6), mats.gildedBronze);
      beast.position.copy(pBot).add(new THREE.Vector3(0, 0.24, 0));
      beast.rotation.z = -side * 0.25;
      storyG.add(beast);

      // Gently swaying Gilded Corner Wind-Bell (鎏金风铎)
      addWindBell(
        storyG,
        mats,
        pBot.x * 0.98,
        pBot.y - 0.16,
        pBot.z * 0.98,
        idx * 0.9 + (side > 0 ? 0.4 : 2.1),
        windBells
      );
    }

    // Collect GPU-instanced ribbed ceramic roof tile (筒瓦) placements along front & side roof slopes
    const frontCols = Math.max(11, Math.floor(roofBotW * 1.45));
    const slopeLen = Math.hypot((roofBotD - roofTopD) * 0.5, roofRise);
    const frontStartZ = roofZ + roofBotD * 0.5;
    const frontEndZ = roofZ + roofTopD * 0.5;

    for (let ti = 0; ti < frontCols; ti++) {
      const u = (ti + 0.5) / frontCols;
      const bx = THREE.MathUtils.lerp(-roofBotW * 0.48, roofBotW * 0.48, u);
      const tx = THREE.MathUtils.lerp(-roofTopW * 0.48, roofTopW * 0.48, u);
      const leftCorner = Math.pow(Math.max(0, 1 - u * 3.1), 2.1);
      const rightCorner = Math.pow(Math.max(0, (u - 0.68) / 0.32), 2.1);
      const lift = (leftCorner + rightCorner) * cornerLift;

      const p0 = new THREE.Vector3(bx, st.y + roofY + lift + 0.07, zCenter + frontStartZ);
      const p1 = new THREE.Vector3(tx, st.y + roofY + roofRise + 0.05, zCenter + frontEndZ);
      const mid = new THREE.Vector3().lerpVectors(p0, p1, 0.5);
      const dir = new THREE.Vector3().subVectors(p1, p0).normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(upVec, dir);

      tilePlacements.push({
        pos: mid,
        quat,
        scale: new THREE.Vector3(0.14, slopeLen * 0.96, 0.14),
      });
    }

    // Side roof tiles (west & east slopes)
    const sideCols = Math.max(5, Math.floor(roofBotD * 0.95));
    for (const side of [-1, 1]) {
      for (let si = 0; si < sideCols; si++) {
        const u = (si + 0.5) / sideCols;
        const bz = THREE.MathUtils.lerp(roofZ - roofBotD * 0.45, roofZ + roofBotD * 0.45, u);
        const tz = THREE.MathUtils.lerp(roofZ - roofTopD * 0.45, roofZ + roofTopD * 0.45, u);
        const p0 = new THREE.Vector3(side * roofBotW * 0.49, st.y + roofY + 0.07, zCenter + bz);
        const p1 = new THREE.Vector3(side * roofTopW * 0.49, st.y + roofY + roofRise + 0.05, zCenter + tz);
        const mid = new THREE.Vector3().lerpVectors(p0, p1, 0.5);
        const dir = new THREE.Vector3().subVectors(p1, p0).normalize();
        const quat = new THREE.Quaternion().setFromUnitVectors(upVec, dir);
        tilePlacements.push({
          pos: mid,
          quat,
          scale: new THREE.Vector3(0.13, p0.distanceTo(p1) * 0.94, 0.13),
        });
      }
    }

    // 2F. Top 9th Story Main Ridge, Crowning Gilded Bronze Finial & Ornamental Chains (鎏金宝顶与宝顶铁链)
    if (isTop) {
      const topRidgeY = roofY + roofRise + 0.16;
      const mainRidge = new THREE.Mesh(
        new THREE.BoxGeometry(roofTopW + 0.7, 0.42, 0.42),
        mats.gildedBronze
      );
      mainRidge.position.set(0, topRidgeY, roofZ);
      storyG.add(mainRidge);

      // Crowning Gilded Bronze Finial (须弥莲座鎏金宝顶)
      const finialGroup = new THREE.Group();
      finialGroup.position.set(0, topRidgeY + 0.15, roofZ);

      const fBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 0.52, 12), mats.gildedBronze);
      fBase.position.y = 0.26;
      finialGroup.add(fBase);

      const fOrb1 = new THREE.Mesh(new THREE.SphereGeometry(0.54, 14, 12), mats.gildedBronze);
      fOrb1.position.y = 0.95;
      finialGroup.add(fOrb1);

      const fNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.55, 10), mats.gildedBronze);
      fNeck.position.y = 1.6;
      finialGroup.add(fNeck);

      const fOrb2 = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), mats.gildedBronze);
      fOrb2.position.y = 2.08;
      finialGroup.add(fOrb2);

      const fSpire = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.55, 10), mats.gildedBronze);
      fSpire.position.y = 3.05;
      finialGroup.add(fSpire);

      storyG.add(finialGroup);

      // 4 Ornamental bronze chains sweeping from the finial orb down to the 4 upturned 9th-story corners
      const chainTop = new THREE.Vector3(0, topRidgeY + 1.85, roofZ);
      const corners: [number, number][] = [
        [-1, 1],
        [1, 1],
        [-1, -1],
        [1, -1],
      ];
      for (const [sx, sz] of corners) {
        const cornerPt = new THREE.Vector3(
          sx * roofBotW * 0.49,
          roofY + cornerLift + 0.25,
          roofZ + sz * roofBotD * 0.49
        );
        const midPt = new THREE.Vector3()
          .lerpVectors(chainTop, cornerPt, 0.5)
          .add(new THREE.Vector3(0, -0.55, 0));
        const curve = new THREE.QuadraticBezierCurve3(chainTop, midPt, cornerPt);
        const chainGeo = new THREE.TubeGeometry(curve, 12, 0.045, 5, false);
        const chainMesh = new THREE.Mesh(chainGeo, mats.gildedBronze);
        storyG.add(chainMesh);
      }
    }

    pagodaGroup.add(storyG);
  });

  // =========================================================================
  // 3. GPU-INSTANCED RIBBED CERAMIC ROOF TILES (筒瓦 InstancedMesh)
  // =========================================================================
  const tileGeo = new THREE.CylinderGeometry(0.7, 0.82, 1.0, 6, 1, false, 0, Math.PI);
  const tileInst = new THREE.InstancedMesh(tileGeo, mats.roofTile, tilePlacements.length);
  tileInst.name = 'InstancedCeramicRoofTiles';
  const dummyMat = new THREE.Matrix4();
  tilePlacements.forEach((tp, i) => {
    dummyMat.compose(tp.pos, tp.quat, tp.scale);
    tileInst.setMatrixAt(i, dummyMat);
  });
  tileInst.instanceMatrix.needsUpdate = true;
  tileInst.castShadow = true;
  tileInst.receiveShadow = true;
  pagodaGroup.add(tileInst);

  return {
    pagodaGroup,
    windBells,
    lanterns,
    snowMeshes,
  };
}
