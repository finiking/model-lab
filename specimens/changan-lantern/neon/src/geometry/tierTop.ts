import * as THREE from 'three';
import type { TextureBundle } from '../textures';
import { buildDougongCluster, buildOctagonalTangRoof, type SharedTangMaterials } from './tangRoof';

export const TOWER_CENTER_X = 0;
export const TOWER_CENTER_Z = -2.2;

export interface TierTopSystem {
  group: THREE.Group;
  snowMeshes: THREE.Mesh[];
  emissiveMaterials: {
    silkCarousel: THREE.MeshStandardMaterial;
    silkBelfry: THREE.MeshStandardMaterial;
    lanternRed: THREE.MeshStandardMaterial;
    lanternAmber: THREE.MeshStandardMaterial;
    jadeCore: THREE.MeshStandardMaterial;
  };
  skyLanternCount: number;
  update: (
    time: number,
    dt: number,
    shaftAngle: number,
    weather: 'lantern' | 'day' | 'snow',
    festivalFactor: number
  ) => number;
}

/** Build custom sculpted tapered octagonal sky lantern geometry with vertex color warm gradient */
function createSkyLanternGeometry(): THREE.BufferGeometry {
  // Open-bottom tapered paper lantern body
  const geo = new THREE.CylinderGeometry(0.20, 0.13, 0.36, 6, 4, true);
  // Subtle organic pillow bulge in the middle
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cBot = new THREE.Color('#ffcf6e'); // Warm candle mouth
  const cMid = new THREE.Color('#e6822b'); // Oiled honey-amber silk
  const cTop = new THREE.Color('#9c361a'); // Warm crimson crown
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = (y + 0.18) / 0.36; // 0 bottom -> 1 top
    const bulge = 1.0 + Math.sin(ny * Math.PI) * 0.24;
    pos.setXYZ(i, x * bulge, y, z * bulge);

    if (ny < 0.45) {
      tmp.lerpColors(cBot, cMid, ny / 0.45);
    } else {
      tmp.lerpColors(cMid, cTop, (ny - 0.45) / 0.55);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Build engraved octagonal carved railing band around a pavilion tier */
function buildOctagonalBalustrade(
  radius: number,
  height: number,
  mats: SharedTangMaterials
): THREE.Group {
  const g = new THREE.Group();
  const sides = 8;
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2 + Math.PI / 8;
    const a1 = ((i + 1) / sides) * Math.PI * 2 + Math.PI / 8;
    const p0 = new THREE.Vector3(Math.cos(a0) * radius, 0, Math.sin(a0) * radius);
    const p1 = new THREE.Vector3(Math.cos(a1) * radius, 0, Math.sin(a1) * radius);
    const len = p0.distanceTo(p1);
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    const angle = Math.atan2(p1.x - p0.x, p1.z - p0.z);

    // Top & bottom rail bars
    for (const ry of [0.10, height]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len), mats.crimsonWood);
      rail.position.set(mid.x, ry, mid.z);
      rail.rotation.y = angle;
      g.add(rail);
    }
    // Mid fretwork gold accent bar
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, len * 0.94), mats.goldBronze);
    midBar.position.set(mid.x, height * 0.55, mid.z);
    midBar.rotation.y = angle;
    g.add(midBar);

    // Baluster spindles
    const count = 4;
    for (let k = 1; k < count; k++) {
      const t = k / count;
      const sx = THREE.MathUtils.lerp(p0.x, p1.x, t);
      const sz = THREE.MathUtils.lerp(p0.z, p1.z, t);
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.05, height * 0.88, 0.05), mats.crimsonWood);
      sp.position.set(sx, height * 0.5, sz);
      g.add(sp);
    }

    // Corner newel post with gilded finial
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, height + 0.14, 0.13), mats.crimsonWood);
    post.position.set(p0.x, (height + 0.14) * 0.5, p0.z);
    g.add(post);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), mats.goldBronze);
    knob.position.set(p0.x, height + 0.18, p0.z);
    g.add(knob);
  }
  return g;
}

/**
 * TIER +1: Grand Octagonal Tang Lantern Tower (上元大仙灯楼)
 *          + Water-Driven Bronze Armillary Sphere (水运浑天仪)
 *          + 180 Instanced Drifting Sky Lanterns (漫天孔明灯)
 */
export function buildTierTop(
  textures: TextureBundle,
  sharedMats: SharedTangMaterials
): TierTopSystem {
  const group = new THREE.Group();
  const snowMeshes: THREE.Mesh[] = [];
  const allHangingLanterns: THREE.Object3D[] = [];

  const towerGroup = new THREE.Group();
  towerGroup.position.set(TOWER_CENTER_X, 0, TOWER_CENTER_Z);
  group.add(towerGroup);

  // Calibrated Silk Lantern Materials (glow richly like oiled silk — NEVER blown-out flat white!)
  const silkCarouselMat = new THREE.MeshStandardMaterial({
    map: textures.silkCarouselMap,
    emissiveMap: textures.silkCarouselMap,
    emissive: new THREE.Color('#ec9434'),
    emissiveIntensity: 0.72,
    roughness: 0.55,
    metalness: 0.04,
  });

  const silkBelfryMat = new THREE.MeshStandardMaterial({
    map: textures.silkBelfryMap,
    emissiveMap: textures.silkBelfryMap,
    emissive: new THREE.Color('#e88a2e'),
    emissiveIntensity: 0.66,
    roughness: 0.58,
    metalness: 0.04,
  });

  const bronzeEngravedMat = new THREE.MeshStandardMaterial({
    map: textures.armillaryScaleMap,
    color: new THREE.Color('#d2ae66'),
    metalness: 0.84,
    roughness: 0.28,
    emissive: new THREE.Color('#3b2810'),
    emissiveIntensity: 0.12,
  });

  const antiqueBronzeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9a773c'),
    metalness: 0.86,
    roughness: 0.30,
  });

  const chasedGoldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ebb957'),
    metalness: 0.90,
    roughness: 0.22,
    emissive: new THREE.Color('#4a310e'),
    emissiveIntensity: 0.16,
  });

  const jadeCoreMat = new THREE.MeshStandardMaterial({
    map: textures.celestialJadeMap,
    emissiveMap: textures.celestialJadeMap,
    emissive: new THREE.Color('#46a894'),
    emissiveIntensity: 0.68,
    roughness: 0.28,
    metalness: 0.18,
  });

  // =========================================================================
  // CENTRAL HYDRAULIC DRIVE SHAFT rising through the heart of the Lantern Tower
  // =========================================================================
  const towerShaft = new THREE.Group();
  const mainShaftRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.26, 12.6, 12),
    chasedGoldMat
  );
  mainShaftRod.position.y = 1.95 + 6.3;
  towerShaft.add(mainShaftRod);

  // Decorative helical bronze collars & visible carousel drive spur ring on shaft
  for (let i = 0; i < 6; i++) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 16), antiqueBronzeMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 2.6 + i * 2.0;
    towerShaft.add(collar);
  }
  // Visible interior horizontal drive gear at Ground Hall ceiling coupling to Carousel
  const shaftGear = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.16, 16), antiqueBronzeMat);
  shaftGear.position.y = 5.65;
  towerShaft.add(shaftGear);
  towerGroup.add(towerShaft);

  // =========================================================================
  // LEVEL 1: GROUND COLONNADE HALL (一层承天明堂, Y = 1.95 .. 5.35)
  // =========================================================================
  const y1Base = 1.95;
  const h1 = 3.35;
  const r1Outer = 3.68;
  const r1Inner = 2.55;

  // Octagonal carved floor slab resting cleanly on Tier 0 Sumeru marble plinth
  const baseRing = new THREE.Mesh(
    new THREE.CylinderGeometry(r1Outer + 0.35, r1Outer + 0.42, 0.18, 8),
    sharedMats.crimsonWood
  );
  baseRing.rotation.y = Math.PI / 8;
  baseRing.position.y = y1Base + 0.09;
  baseRing.receiveShadow = true;
  towerGroup.add(baseRing);

  // 8 outer crimson pillars + carved stone drum plinths + Dougong brackets + arched lintels
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const cx = Math.cos(a) * r1Outer;
    const cz = Math.sin(a) * r1Outer;

    // White stone column drum base (柱础)
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.29, 0.24, 10),
      sharedMats.eavePlaster
    );
    plinth.position.set(cx, y1Base + 0.22, cz);
    towerGroup.add(plinth);

    // Crimson lacquered pillar
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.18, h1 - 0.25, 10),
      sharedMats.crimsonWood
    );
    col.position.set(cx, y1Base + 0.25 + (h1 - 0.25) * 0.5, cz);
    col.castShadow = true;
    towerGroup.add(col);

    // Stepped Tang Dougong bracket crowning each pillar
    const dougong = buildDougongCluster(sharedMats, 0.92);
    dougong.position.set(cx, y1Base + h1 - 0.14, cz);
    dougong.rotation.y = -a + Math.PI / 2;
    towerGroup.add(dougong);

    // Horizontal gilded architrave beam connecting to next pillar
    const aNext = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
    const nx = Math.cos(aNext) * r1Outer;
    const nz = Math.sin(aNext) * r1Outer;
    const midX = (cx + nx) * 0.5;
    const midZ = (cz + nz) * 0.5;
    const span = Math.hypot(nx - cx, nz - cz);
    const beamAngle = Math.atan2(nx - cx, nz - cz);

    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.34, span),
      sharedMats.crimsonWood
    );
    lintel.position.set(midX, y1Base + h1 - 0.24, midZ);
    lintel.rotation.y = beamAngle;
    towerGroup.add(lintel);

    // Gold decorative architrave strip
    const goldTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.08, span * 0.96),
      sharedMats.goldBronze
    );
    goldTrim.position.set(midX, y1Base + h1 - 0.36, midZ);
    goldTrim.rotation.y = beamAngle;
    towerGroup.add(goldTrim);

    // Mid-bay Dougong bracket
    const midDg = buildDougongCluster(sharedMats, 0.78);
    midDg.position.set(midX, y1Base + h1 - 0.12, midZ);
    midDg.rotation.y = beamAngle - Math.PI / 2;
    towerGroup.add(midDg);

    // Inner recessed glowing silk lantern panels on alternating bays (leaving front +Z & cardinal arches semi-open so interior drive shaft glows visibly!)
    const isOpenArch = i % 2 === 1;
    if (!isOpenArch) {
      const ix0 = Math.cos(a) * r1Inner;
      const iz0 = Math.sin(a) * r1Inner;
      const ix1 = Math.cos(aNext) * r1Inner;
      const iz1 = Math.sin(aNext) * r1Inner;
      const iSpan = Math.hypot(ix1 - ix0, iz1 - iz0);
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(iSpan * 0.94, h1 - 0.55), silkBelfryMat);
      panel.position.set((ix0 + ix1) * 0.5, y1Base + h1 * 0.48, (iz0 + iz1) * 0.5);
      panel.lookAt((ix0 + ix1) * 1.5, y1Base + h1 * 0.48, (iz0 + iz1) * 1.5);
      towerGroup.add(panel);
    } else {
      // Ornate open vermilion doorway frame + hanging crimson hall lantern
      const ix0 = Math.cos(a) * r1Inner;
      const iz0 = Math.sin(a) * r1Inner;
      const ix1 = Math.cos(aNext) * r1Inner;
      const iz1 = Math.sin(aNext) * r1Inner;
      const hallLantern = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.16, 0.44, 6),
        sharedMats.lanternSilkAmber
      );
      hallLantern.position.set((ix0 + ix1) * 0.5, y1Base + h1 - 0.95, (iz0 + iz1) * 0.5);
      towerGroup.add(hallLantern);
    }
  }

  // First Sweeping Octagonal Tang Eave (一层飞檐, Y = 5.20 .. 6.28, outer R = 5.35m!)
  const roof1 = buildOctagonalTangRoof(
    {
      innerRadius: 2.95,
      outerRadius: 5.32,
      height: 1.12,
      upturn: 0.48,
      tileRows: 10,
      addLanterns: true,
      lanternMat: 'red',
    },
    sharedMats
  );
  roof1.group.position.y = y1Base + h1 - 0.08;
  towerGroup.add(roof1.group);
  snowMeshes.push(...roof1.snowMeshes);
  allHangingLanterns.push(...roof1.hangingLanterns);

  // =========================================================================
  // LEVEL 2: ROTATING SILK-SCREEN CAROUSEL TIER (二层走马灯层, Y = 6.22 .. 9.35)
  // =========================================================================
  const y2Base = 6.22;
  const h2 = 3.10;
  const r2Balcony = 3.45;
  const r2Drum = 2.68;

  // Stationary balcony platform & carved balustrade surrounding the rotating carousel!
  const deck2 = new THREE.Mesh(
    new THREE.CylinderGeometry(r2Balcony + 0.08, r2Balcony + 0.14, 0.22, 8),
    sharedMats.crimsonWood
  );
  deck2.rotation.y = Math.PI / 8;
  deck2.position.y = y2Base;
  towerGroup.add(deck2);

  const rail2 = buildOctagonalBalustrade(r2Balcony - 0.04, 0.62, sharedMats);
  rail2.position.y = y2Base + 0.10;
  towerGroup.add(rail2);

  // Outer stationary structural corner columns framing the rotating carousel drum
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const cx = Math.cos(a) * (r2Balcony - 0.18);
    const cz = Math.sin(a) * (r2Balcony - 0.18);
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.145, h2, 10),
      sharedMats.crimsonWood
    );
    col.position.set(cx, y2Base + h2 * 0.5, cz);
    col.castShadow = true;
    towerGroup.add(col);

    const dg = buildDougongCluster(sharedMats, 0.80);
    dg.position.set(cx, y2Base + h2 - 0.12, cz);
    dg.rotation.y = -a + Math.PI / 2;
    towerGroup.add(dg);
  }

  // ROTATING OCTAGONAL SILK CAROUSEL DRUM (走马灯旋转芯)
  const carouselGroup = new THREE.Group();
  carouselGroup.position.y = y2Base + 0.12;

  const carouselDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(r2Drum, r2Drum, h2 - 0.24, 8, 1, true),
    silkCarouselMat
  );
  carouselDrum.position.y = (h2 - 0.24) * 0.5;
  carouselGroup.add(carouselDrum);

  // Carved crimson & gold corner ribs and horizontal trim bands attached to rotating drum
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, h2 - 0.20, 0.12),
      sharedMats.darkTimber
    );
    rib.position.set(Math.cos(a) * (r2Drum + 0.03), (h2 - 0.24) * 0.5, Math.sin(a) * (r2Drum + 0.03));
    rib.rotation.y = -a;
    carouselGroup.add(rib);

    // Gilded rotating relief brackets around the carousel rim
    const medallion = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), chasedGoldMat);
    medallion.position.set(
      Math.cos(a) * (r2Drum + 0.14),
      (h2 - 0.24) * 0.5,
      Math.sin(a) * (r2Drum + 0.14)
    );
    carouselGroup.add(medallion);
  }

  for (const ty of [0.06, h2 - 0.30]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r2Drum + 0.02, 0.075, 6, 8), chasedGoldMat);
    ring.rotation.x = Math.PI / 2;
    ring.rotation.z = Math.PI / 8;
    ring.position.y = ty;
    carouselGroup.add(ring);
  }
  towerGroup.add(carouselGroup);

  // Second Sweeping Octagonal Tang Eave (二层飞檐, Y = 9.25 .. 10.28, outer R = 4.42m)
  const roof2 = buildOctagonalTangRoof(
    {
      innerRadius: 2.25,
      outerRadius: 4.42,
      height: 1.04,
      upturn: 0.44,
      tileRows: 8,
      addLanterns: true,
      lanternMat: 'amber',
    },
    sharedMats
  );
  roof2.group.position.y = y2Base + h2 - 0.06;
  towerGroup.add(roof2.group);
  snowMeshes.push(...roof2.snowMeshes);
  allHangingLanterns.push(...roof2.hangingLanterns);

  // =========================================================================
  // LEVEL 3: CELESTIAL LANTERN BELFRY (三层摘星灯阁, Y = 10.20 .. 12.68)
  // =========================================================================
  const y3Base = 10.20;
  const h3 = 2.45;
  const r3Balcony = 2.55;
  const r3Wall = 1.98;

  const deck3 = new THREE.Mesh(
    new THREE.CylinderGeometry(r3Balcony + 0.06, r3Balcony + 0.10, 0.18, 8),
    sharedMats.crimsonWood
  );
  deck3.rotation.y = Math.PI / 8;
  deck3.position.y = y3Base;
  towerGroup.add(deck3);

  const rail3 = buildOctagonalBalustrade(r3Balcony - 0.04, 0.52, sharedMats);
  rail3.position.y = y3Base + 0.08;
  towerGroup.add(rail3);

  // Glowing silk octagonal belfry core
  const belfryCore = new THREE.Mesh(
    new THREE.CylinderGeometry(r3Wall, r3Wall, h3 - 0.16, 8),
    silkBelfryMat
  );
  belfryCore.rotation.y = Math.PI / 8;
  belfryCore.position.y = y3Base + h3 * 0.5;
  towerGroup.add(belfryCore);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, h3, 8),
      sharedMats.crimsonWood
    );
    col.position.set(Math.cos(a) * (r3Wall + 0.18), y3Base + h3 * 0.5, Math.sin(a) * (r3Wall + 0.18));
    towerGroup.add(col);

    const dg = buildDougongCluster(sharedMats, 0.68);
    dg.position.set(Math.cos(a) * (r3Wall + 0.18), y3Base + h3 - 0.12, Math.sin(a) * (r3Wall + 0.18));
    dg.rotation.y = -a + Math.PI / 2;
    towerGroup.add(dg);
  }

  // Crowning Third Sweeping Octagonal Tang Roof (三层宝顶飞檐, Y = 12.60 .. 14.08)
  const roof3 = buildOctagonalTangRoof(
    {
      innerRadius: 1.15,
      outerRadius: 3.45,
      height: 1.44,
      upturn: 0.42,
      tileRows: 7,
      addLanterns: true,
      lanternMat: 'red',
      ringTip: true,
    },
    sharedMats
  );
  roof3.group.position.y = y3Base + h3 - 0.06;
  towerGroup.add(roof3.group);
  snowMeshes.push(...roof3.snowMeshes);
  allHangingLanterns.push(...roof3.hangingLanterns);

  // =========================================================================
  // CROWNING WATER-DRIVEN BRONZE ARMILLARY SPHERE (水运浑天仪, Y = 14.05 .. 19.65)
  // =========================================================================
  const armillaryBaseY = 14.05;
  const armillaryGroup = new THREE.Group();
  armillaryGroup.position.y = armillaryBaseY;
  towerGroup.add(armillaryGroup);

  // Gilded Bronze Lotus Pedestal (鎏金莲花须弥宝座)
  const lotusLower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.38, 0.36, 12),
    antiqueBronzeMat
  );
  lotusLower.position.y = 0.18;
  armillaryGroup.add(lotusLower);

  const lotusWaist = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.12, 0.28, 12),
    chasedGoldMat
  );
  lotusWaist.position.y = 0.48;
  armillaryGroup.add(lotusWaist);

  // 12 Sculpted Golden Lotus Petals crowning the pedestal
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.48, 5), chasedGoldMat);
    petal.position.set(Math.cos(a) * 1.10, 0.44, Math.sin(a) * 1.10);
    petal.rotation.z = -Math.cos(a) * 0.58;
    petal.rotation.x = Math.sin(a) * 0.58;
    armillaryGroup.add(petal);
  }

  // Central Hydraulic Bevel Coupling Box at base of Armillary Sphere
  const coupler = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.55, 12), antiqueBronzeMat);
  coupler.position.y = 0.85;
  armillaryGroup.add(coupler);

  const sphereCenterY = 3.05; // World Y = 17.10!
  const horizonRadius = 2.28;

  // 4 Sculpted Tang Bronze Support Dragons (四龙承仪) curving from pedestal up to Horizon Ring!
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ca * 0.85, 0.62, sa * 0.85),
      new THREE.Vector3(ca * 1.65, 1.25, sa * 1.65),
      new THREE.Vector3(ca * 1.38, 2.15, sa * 1.38),
      new THREE.Vector3(ca * horizonRadius * 0.96, sphereCenterY - 0.12, sa * horizonRadius * 0.96),
    ]);
    const dragonBody = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 18, 0.115, 8, false),
      antiqueBronzeMat
    );
    dragonBody.castShadow = true;
    armillaryGroup.add(dragonBody);

    // Gilded dragon crest / cloud finial at claw support
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 1), chasedGoldMat);
    crest.position.set(ca * (horizonRadius + 0.08), sphereCenterY, sa * (horizonRadius + 0.08));
    armillaryGroup.add(crest);
  }

  // Fixed Outer Horizon Ring (地平环) with engraved bronze scale & 4 cardinal medallions
  const horizonRing = new THREE.Mesh(
    new THREE.TorusGeometry(horizonRadius, 0.105, 12, 64),
    bronzeEngravedMat
  );
  horizonRing.rotation.x = Math.PI / 2;
  horizonRing.position.y = sphereCenterY;
  horizonRing.castShadow = true;
  armillaryGroup.add(horizonRing);

  const horizonRimInner = new THREE.Mesh(
    new THREE.TorusGeometry(horizonRadius - 0.14, 0.035, 8, 64),
    chasedGoldMat
  );
  horizonRimInner.rotation.x = Math.PI / 2;
  horizonRimInner.position.y = sphereCenterY;
  armillaryGroup.add(horizonRimInner);

  // Fixed Outer Meridian Ring (子午环, vertical in YZ plane)
  const meridianRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.14, 0.095, 12, 64),
    bronzeEngravedMat
  );
  meridianRing.rotation.y = Math.PI / 2;
  meridianRing.position.y = sphereCenterY;
  meridianRing.castShadow = true;
  armillaryGroup.add(meridianRing);

  // Cardinal Gilded Cloud Finials at Meridian North/South/Zenith/Nadir
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const ornament = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), chasedGoldMat);
    ornament.position.set(0, sphereCenterY + Math.cos(a) * 2.30, Math.sin(a) * 2.30);
    armillaryGroup.add(ornament);
  }

  // Gilded Flame-Pearl Finial crowning the very zenith of the Meridian Ring (Y ~ 19.7m!)
  const zenithSpire = new THREE.Group();
  zenithSpire.position.set(0, sphereCenterY + 2.26, 0);
  const spireStem = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.56, 8), chasedGoldMat);
  spireStem.position.y = 0.28;
  zenithSpire.add(spireStem);
  const spirePearl = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 12, 12),
    sharedMats.lanternSilkAmber
  );
  spirePearl.position.y = 0.22;
  zenithSpire.add(spirePearl);
  armillaryGroup.add(zenithSpire);

  // POLAR AXIS PIVOT tilted accurately to High Tang Chang'an Latitude (34.26° N!)
  const polarTiltGroup = new THREE.Group();
  polarTiltGroup.position.y = sphereCenterY;
  polarTiltGroup.rotation.x = THREE.MathUtils.degToRad(90 - 34.26); // Polar axis elevated 34.26° above horizon!
  armillaryGroup.add(polarTiltGroup);

  // Polar Pivot Axis Rod (天轴)
  const polarRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 4.30, 10),
    chasedGoldMat
  );
  polarTiltGroup.add(polarRod);

  // ROTATING EQUATORIAL ASSEMBLY (赤道环 — mechanically driven by hydraulic shaft!)
  const equatorialAssembly = new THREE.Group();
  polarTiltGroup.add(equatorialAssembly);

  const equatorialRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.90, 0.088, 12, 64),
    bronzeEngravedMat
  );
  equatorialRing.rotation.x = Math.PI / 2;
  equatorialAssembly.add(equatorialRing);

  // 28 Lunar Mansion Gilded Studs (二十八宿金钉) around the Equatorial Ring
  const studGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const studInst = new THREE.InstancedMesh(studGeo, chasedGoldMat, 28);
  const studDummy = new THREE.Object3D();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    studDummy.position.set(Math.cos(a) * 1.98, 0, Math.sin(a) * 1.98);
    studDummy.updateMatrix();
    studInst.setMatrixAt(i, studDummy.matrix);
  }
  studInst.instanceMatrix.needsUpdate = true;
  equatorialAssembly.add(studInst);

  // ROTATING ECLIPTIC RING (黄道环, tilted 23.4° relative to equator)
  const eclipticAssembly = new THREE.Group();
  eclipticAssembly.rotation.z = THREE.MathUtils.degToRad(23.4);
  equatorialAssembly.add(eclipticAssembly);

  const eclipticRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.70, 0.072, 10, 64),
    chasedGoldMat
  );
  eclipticRing.rotation.x = Math.PI / 2;
  eclipticAssembly.add(eclipticRing);

  // 12 Solar-Term Diamond Medallions on Ecliptic
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const med = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), antiqueBronzeMat);
    med.position.set(Math.cos(a) * 1.70, 0, Math.sin(a) * 1.70);
    eclipticAssembly.add(med);
  }

  // INNER COLURE & SIGHTING TUBE RING (玉衡窥管环)
  const innerSightAssembly = new THREE.Group();
  equatorialAssembly.add(innerSightAssembly);

  const innerRing1 = new THREE.Mesh(
    new THREE.TorusGeometry(1.38, 0.055, 10, 48),
    antiqueBronzeMat
  );
  innerSightAssembly.add(innerRing1);

  const innerRing2 = new THREE.Mesh(
    new THREE.TorusGeometry(1.38, 0.052, 10, 48),
    chasedGoldMat
  );
  innerRing2.rotation.y = Math.PI / 2;
  innerSightAssembly.add(innerRing2);

  // Twin gilded cross sighting tube (玉衡窥管)
  const sightTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 2.65, 10),
    chasedGoldMat
  );
  sightTube.rotation.z = Math.PI / 3;
  innerSightAssembly.add(sightTube);

  // CENTRAL CELESTIAL JADE-GOLD STAR SPHERE (天球仪核心)
  const jadeSphere = new THREE.Mesh(new THREE.SphereGeometry(0.56, 28, 20), jadeCoreMat);
  innerSightAssembly.add(jadeSphere);

  // Delicate gilded equatorial clasp around the jade core
  const coreClasp = new THREE.Mesh(new THREE.TorusGeometry(0.585, 0.025, 8, 36), chasedGoldMat);
  coreClasp.rotation.x = Math.PI / 2;
  innerSightAssembly.add(coreClasp);

  // =========================================================================
  // 180 DRIFTING SKY LANTERNS (漫天孔明灯 — 140 base + 40 Festival Surge Wave!)
  // =========================================================================
  const TOTAL_SKY_LANTERNS = 180;
  const BASE_LANTERNS = 140;

  const lanternBodyGeo = createSkyLanternGeometry();
  const lanternBodyMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    emissive: new THREE.Color('#ff9d3b'),
    emissiveIntensity: 0.78, // Crisp warm amber ember, NEVER muddy white fog!
    roughness: 0.65,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const flameGeo = new THREE.SphereGeometry(0.052, 6, 6);
  const flameMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffe8a6'),
    emissive: new THREE.Color('#ffbd55'),
    emissiveIntensity: 1.35, // Kisses bloom selectively for crisp sparkling lantern cores
    roughness: 0.3,
  });

  const skyLanternMesh = new THREE.InstancedMesh(lanternBodyGeo, lanternBodyMat, TOTAL_SKY_LANTERNS);
  const skyFlameMesh = new THREE.InstancedMesh(flameGeo, flameMat, TOTAL_SKY_LANTERNS);
  skyLanternMesh.frustumCulled = false;
  skyFlameMesh.frustumCulled = false;
  group.add(skyLanternMesh);
  group.add(skyFlameMesh);

  interface SkyLanternState {
    baseAngle: number;
    radius: number;
    baseY: number;
    riseSpeed: number;
    swayAmp: number;
    swayFreq: number;
    phase: number;
    scale: number;
    isSurge: boolean;
  }

  const lanterns: SkyLanternState[] = [];
  let seed = 10741;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < TOTAL_SKY_LANTERNS; i++) {
    const isSurge = i >= BASE_LANTERNS;
    const angle = nextRand() * Math.PI * 2;
    // Keep a graceful halo around & above the tower without colliding into the core roof
    const radius = isSurge ? 3.8 + nextRand() * 8.5 : 5.4 + nextRand() * 14.5;
    const baseY = isSurge ? 1.8 + nextRand() * 11.0 : 4.2 + nextRand() * 19.5;
    lanterns.push({
      baseAngle: angle,
      radius,
      baseY,
      riseSpeed: isSurge ? 0.65 + nextRand() * 0.45 : 0.24 + nextRand() * 0.26,
      swayAmp: 0.28 + nextRand() * 0.55,
      swayFreq: 0.45 + nextRand() * 0.65,
      phase: nextRand() * Math.PI * 2,
      scale: 0.72 + nextRand() * 0.56,
      isSurge,
    });
  }

  const dummy = new THREE.Object3D();
  const flameDummy = new THREE.Object3D();
  let lanternTravel = 0;
  let surgeWaveProgress = 0;

  function update(
    time: number,
    dt: number,
    shaftAngle: number,
    weather: 'lantern' | 'day' | 'snow',
    festivalFactor: number
  ): number {
    // 1. Mechanically couple tower shaft, rotating middle carousel, and crowning Armillary Sphere!
    towerShaft.rotation.y = shaftAngle;
    carouselGroup.rotation.y = shaftAngle * 0.38;

    // Equatorial ring coupled directly to shaft, Ecliptic precesses gently, Inner sighting ring & jade sphere turn gracefully
    equatorialAssembly.rotation.y = shaftAngle * 0.62;
    eclipticAssembly.rotation.y = -shaftAngle * 0.24;
    innerSightAssembly.rotation.z = shaftAngle * 0.35;
    jadeSphere.rotation.y = shaftAngle * 0.85;

    // 2. Gentle breeze sway on hanging corner palace lanterns
    for (let i = 0; i < allHangingLanterns.length; i++) {
      const h = allHangingLanterns[i];
      h.rotation.z = Math.sin(time * 1.45 + i * 0.9) * 0.055;
      h.rotation.x = Math.cos(time * 1.15 + i * 1.3) * 0.04;
    }

    // 3. Calibrate emissives cleanly per climate (ZERO whiteout in snow/day/night!)
    const dayScale = weather === 'day' ? 0.22 : weather === 'snow' ? 0.92 : 1.0;
    const surgeBoost = 1.0 + festivalFactor * 0.16;
    silkCarouselMat.emissiveIntensity = 0.72 * dayScale * surgeBoost;
    silkBelfryMat.emissiveIntensity = 0.66 * dayScale * surgeBoost;
    jadeCoreMat.emissiveIntensity = (weather === 'day' ? 0.36 : 0.68) * surgeBoost;

    // Sky lanterns glow vividly at night/snow, and stay delicately translucent & sparse in daytime
    lanternBodyMat.emissiveIntensity =
      weather === 'day' ? 0.18 : weather === 'snow' ? 0.70 * surgeBoost : 0.78 * surgeBoost;
    flameMat.emissiveIntensity = weather === 'day' ? 0.30 : 1.28 * surgeBoost;

    // 4. Advance drifting sky lanterns smoothly & deterministically
    const speedMult = 1.0 + festivalFactor * 1.55;
    lanternTravel += dt * speedMult;
    surgeWaveProgress = THREE.MathUtils.lerp(
      surgeWaveProgress,
      festivalFactor > 0.05 ? 1 : 0,
      Math.min(1, dt * 2.5)
    );

    const minY = 3.2;
    const maxY = 24.5;
    const spanY = maxY - minY;
    let activeCount = 0;

    for (let i = 0; i < TOTAL_SKY_LANTERNS; i++) {
      const L = lanterns[i];

      // In daytime keep fewer distant lanterns visible so sunlit Chang'an sky stays clean & natural
      let visScale = L.scale;
      if (weather === 'day' && i % 3 !== 0 && !L.isSurge) {
        visScale = 0;
      }
      if (L.isSurge) {
        visScale *= surgeWaveProgress;
      }

      if (visScale <= 0.01) {
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        skyLanternMesh.setMatrixAt(i, dummy.matrix);
        skyFlameMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      activeCount++;
      const rawY = L.baseY + lanternTravel * L.riseSpeed;
      const wrappedY = minY + ((((rawY - minY) % spanY) + spanY) % spanY);
      // Smoothly fade-in at launch bottom and fade-out at high altitude so there is zero harsh pop
      const edgeFade =
        THREE.MathUtils.smoothstep(wrappedY, minY, minY + 2.4) *
        (1.0 - THREE.MathUtils.smoothstep(wrappedY, maxY - 2.8, maxY));

      const driftAngle = L.baseAngle + time * 0.032 + Math.sin(time * L.swayFreq + L.phase) * 0.05;
      const radialSway = L.radius + Math.cos(time * L.swayFreq * 0.8 + L.phase) * L.swayAmp;
      const x = TOWER_CENTER_X + Math.cos(driftAngle) * radialSway;
      const z = TOWER_CENTER_Z + Math.sin(driftAngle) * radialSway;

      // Subtle warm flicker on flame scale
      const flicker = 0.86 + Math.sin(time * 7.5 + L.phase * 3.1) * 0.14;
      const s = visScale * edgeFade;

      dummy.position.set(x, wrappedY, z);
      dummy.rotation.set(
        Math.sin(time * L.swayFreq + L.phase) * 0.08,
        driftAngle,
        Math.cos(time * L.swayFreq + L.phase) * 0.08
      );
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      skyLanternMesh.setMatrixAt(i, dummy.matrix);

      flameDummy.position.set(x, wrappedY - 0.11 * s, z);
      flameDummy.scale.setScalar(s * flicker);
      flameDummy.updateMatrix();
      skyFlameMesh.setMatrixAt(i, flameDummy.matrix);
    }

    skyLanternMesh.instanceMatrix.needsUpdate = true;
    skyFlameMesh.instanceMatrix.needsUpdate = true;

    return activeCount;
  }

  return {
    group,
    snowMeshes,
    emissiveMaterials: {
      silkCarousel: silkCarouselMat,
      silkBelfry: silkBelfryMat,
      lanternRed: sharedMats.lanternSilkRed,
      lanternAmber: sharedMats.lanternSilkAmber,
      jadeCore: jadeCoreMat,
    },
    skyLanternCount: BASE_LANTERNS,
    update,
  };
}
