import * as THREE from 'three';
import {
  applyWillowSway,
  createCanalWaterMaterial,
  createClothFlagMaterial,
  createSteamMaterial,
} from './shaders';
import type { TextureLibrary } from './textures';
import { VIADUCT_Z } from './tierViaduct';

export interface CanalController {
  group: THREE.Group;
  update: (
    time: number,
    rainAmount: number,
    springAmount: number,
    snowAmount: number,
    convergencePhase: number | null
  ) => { boat1X: number; boat2X: number };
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

interface RoofSlopeSpec {
  cx: number;
  cy: number;
  cz: number;
  widthX: number; // along ridge X
  slopeLen: number;
  pitchRad: number; // angle from horizontal
  facingSign: number; // +1 faces +Z (front), -1 faces -Z (back)
}

interface BoatRig {
  root: THREE.Group;
  oarPivot: THREE.Group;
  armPivot: THREE.Group;
  baseZ: number;
  dir: number;
  lanternMat: THREE.MeshStandardMaterial;
}

interface WalkerRig {
  root: THREE.Group;
  umbrella: THREE.Group;
  x0: number;
  x1: number;
  z: number;
  yFn: (x: number, z: number) => number;
  phase: number;
  speed: number;
  onBridge: boolean;
}

/** Bridge deck height profile along Z for pedestrians crossing the arch bridge */
function bridgeSurfaceY(z: number): number {
  const cz = 2.8;
  const dz = Math.abs(z - cz);
  if (dz >= 2.95) return 0.85;
  const u = dz / 2.95;
  return 0.85 + Math.cos(u * Math.PI * 0.5) * 1.82;
}

export function createTierCanal(textures: TextureLibrary): CanalController {
  const group = new THREE.Group();
  group.name = 'TierMiddleCanal';

  const rand = mulberry32(202611);
  const uTime = { value: 0 };
  const uWind = { value: 0.72 };

  // ---------------------------------------------------------------------------
  // Shared Restrained Ink-Wash Materials (calibrated reflectance, ZERO neon!)
  // ---------------------------------------------------------------------------
  const plasterMat = new THREE.MeshStandardMaterial({
    map: textures.plasterColor,
    bumpMap: textures.plasterBump,
    bumpScale: 0.025,
    color: '#dad6cd', // calibrated below whiteout even in bright spring light
    roughness: 0.88,
    metalness: 0.0,
  });
  const tileDarkMat = new THREE.MeshStandardMaterial({
    color: '#282e35',
    roughness: 0.64,
    metalness: 0.08,
  });
  const tileRidgeMat = new THREE.MeshStandardMaterial({
    color: '#343b43',
    roughness: 0.72,
    metalness: 0.06,
  });
  const woodDarkMat = new THREE.MeshStandardMaterial({
    map: textures.woodDarkColor,
    color: '#523828',
    roughness: 0.78,
    metalness: 0.04,
  });
  const woodWarmMat = new THREE.MeshStandardMaterial({
    color: '#7a5236',
    roughness: 0.74,
    metalness: 0.04,
  });
  const flagstoneMat = new THREE.MeshStandardMaterial({
    map: textures.flagstoneColor,
    bumpMap: textures.flagstoneBump,
    bumpScale: 0.03,
    roughness: 0.42, // wet bluestone sheen in rain; modulated dynamically by weather
    metalness: 0.08,
  });
  const quayStoneMat = new THREE.MeshStandardMaterial({
    map: textures.quayStoneColor,
    roughness: 0.76,
    metalness: 0.04,
  });
  const bridgeStoneMat = new THREE.MeshStandardMaterial({
    map: textures.bridgeStoneColor,
    color: '#9aa2a7',
    roughness: 0.74,
    metalness: 0.05,
  });
  const brickGreyMat = new THREE.MeshStandardMaterial({
    color: '#5e646a',
    roughness: 0.86,
    metalness: 0.02,
  });
  const interiorWarmWallMat = new THREE.MeshStandardMaterial({
    color: '#d9bc8e',
    emissive: new THREE.Color('#c9863a'),
    emissiveIntensity: 0.56,
    roughness: 0.85,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: '#fae0a8',
    emissive: new THREE.Color('#f4a644'),
    emissiveIntensity: 1.38, // restrained honey-gold warm lantern catching soft selective bloom
    roughness: 0.35,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    map: textures.snowGrain,
    color: '#cfd7df', // matte winter snow, strictly ZERO emissive, ZERO bloom whiteout!
    roughness: 0.93,
    metalness: 0.0,
    transparent: true,
    opacity: 0.0,
  });

  // Glowing carved lattice window materials (honey-amber mulberry paper light)
  const windowMats = [
    textures.latticeWindowIce,
    textures.latticeWindowGrid,
    textures.latticeWindowMoon,
  ].map(
    (tex) =>
      new THREE.MeshStandardMaterial({
        map: tex,
        emissive: new THREE.Color('#e09b48'),
        emissiveMap: tex,
        emissiveIntensity: 0.82,
        roughness: 0.52,
      })
  );

  // ---------------------------------------------------------------------------
  // 1. Jade-Green Canal Water & Bluestone Embankments (江南水巷与青石板路)
  // ---------------------------------------------------------------------------
  const { material: waterMat, uniforms: waterUniforms } = createCanalWaterMaterial();
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(27.6, 5.25), waterMat);
  waterMesh.rotation.x = -Math.PI * 0.5;
  waterMesh.position.set(0, 0.0, 2.8);
  group.add(waterMesh);

  // Dark mossy canal bed slab below water (prevents any light leak from Tier -1)
  const canalBed = new THREE.Mesh(
    new THREE.BoxGeometry(27.6, 0.14, 5.4),
    new THREE.MeshStandardMaterial({ color: '#1b2624', roughness: 0.95 })
  );
  canalBed.position.set(0, -0.45, 2.8);
  group.add(canalBed);

  // North Bank Ground Block (Z = -9.2 to +0.2, Y = -0.48 to +0.85)
  const northEarth = new THREE.Mesh(new THREE.BoxGeometry(27.6, 1.33, 9.4), quayStoneMat);
  northEarth.position.set(0, 0.185, -4.5);
  northEarth.receiveShadow = true;
  group.add(northEarth);

  // Wet Bluestone Flagstone Alley Surface along North Bank (Z = -9.15 to +0.22)
  const northPaving = new THREE.Mesh(new THREE.BoxGeometry(27.62, 0.08, 9.38), flagstoneMat);
  northPaving.position.set(0, 0.85, -4.48);
  northPaving.receiveShadow = true;
  group.add(northPaving);

  // North canal bluestone coping curb & snow rim
  const northCurb = new THREE.Mesh(new THREE.BoxGeometry(27.62, 0.12, 0.28), bridgeStoneMat);
  northCurb.position.set(0, 0.90, 0.10);
  northCurb.receiveShadow = true;
  group.add(northCurb);

  // Concrete Viaduct Pier Foundation Socket Pads at Z = VIADUCT_Z (-7.1)
  const padMat = new THREE.MeshStandardMaterial({
    map: textures.concreteColor,
    color: '#9fa6ac',
    roughness: 0.82,
  });
  for (const px of [-11.4, -3.8, 3.8, 11.4]) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 1.55), padMat);
    pad.position.set(px, 0.92, VIADUCT_Z);
    pad.receiveShadow = true;
    group.add(pad);
  }

  // South Bank Foreground Embankment (Z = +5.4 to +9.2, Y = -0.48 to +0.85)
  const southEarth = new THREE.Mesh(new THREE.BoxGeometry(27.6, 1.33, 3.8), quayStoneMat);
  southEarth.position.set(0, 0.185, 7.3);
  southEarth.receiveShadow = true;
  group.add(southEarth);

  const southPaving = new THREE.Mesh(new THREE.BoxGeometry(27.62, 0.08, 3.82), flagstoneMat);
  southPaving.position.set(0, 0.85, 7.3);
  southPaving.receiveShadow = true;
  group.add(southPaving);

  // Low South Canal Bluestone Curb + Waterside Steps (河埠头)
  const southCurbLeft = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.16, 0.28), bridgeStoneMat);
  southCurbLeft.position.set(-7.7, 0.92, 5.52);
  group.add(southCurbLeft);
  const southCurbRight = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.16, 0.28), bridgeStoneMat);
  southCurbRight.position.set(7.7, 0.92, 5.52);
  group.add(southCurbRight);

  // Stone Water-Steps (河埠头) descending into canal on North & South banks
  for (const [sx, sz, sdir] of [
    [-7.1, 0.28, 1],
    [7.2, 0.28, 1],
    [-4.2, 5.32, -1],
  ]) {
    for (let st = 0; st < 4; st++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.18, 0.24), bridgeStoneMat);
      step.position.set(sx, 0.68 - st * 0.19, sz + sdir * st * 0.20);
      group.add(step);
    }
  }

  // Winter matte snow patches along north/south ground edges
  const snowNorthGround = new THREE.Mesh(new THREE.PlaneGeometry(27.4, 2.2), snowMat);
  snowNorthGround.rotation.x = -Math.PI * 0.5;
  snowNorthGround.position.set(0, 0.905, -0.75);
  group.add(snowNorthGround);

  const snowSouthGround = new THREE.Mesh(new THREE.PlaneGeometry(27.4, 3.4), snowMat);
  snowSouthGround.rotation.x = -Math.PI * 0.5;
  snowSouthGround.position.set(0, 0.905, 7.35);
  group.add(snowSouthGround);

  // ---------------------------------------------------------------------------
  // 2. Classical Suzhou Architecture (白墙黛瓦 · 马头墙 · 3D小青瓦 · 实景茶楼面馆)
  // ---------------------------------------------------------------------------
  const roofSlopes: RoofSlopeSpec[] = [];

  /** Adds a pitched dual-slope dark-tile roof with ridge beam, corner upturns & snow layer */
  function addSuzhouRoof(
    cx: number,
    eaveY: number,
    cz: number,
    widthX: number,
    depthZ: number,
    ridgeHeight: number
  ): void {
    const halfD = depthZ * 0.5 + 0.34; // graceful overhanging eaves
    const slopeLen = Math.hypot(halfD, ridgeHeight);
    const pitch = Math.atan2(ridgeHeight, halfD);

    for (const sign of [-1, 1]) {
      const midZ = cz + sign * halfD * 0.5;
      const midY = eaveY + ridgeHeight * 0.5;

      // Dark backing roof sheathing board
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(widthX + 0.36, 0.09, slopeLen + 0.04),
        tileDarkMat
      );
      deck.position.set(cx, midY, midZ);
      deck.rotation.x = sign * pitch;
      deck.castShadow = true;
      deck.receiveShadow = true;
      group.add(deck);

      // Matte winter snow dusting sheet cleanly nestled over the dark 小青瓦 roof tiles!
      const snowSheet = new THREE.Mesh(
        new THREE.PlaneGeometry(widthX + 0.18, slopeLen * 0.90),
        snowMat
      );
      snowSheet.position.set(cx, midY + 0.105, midZ + sign * 0.04);
      snowSheet.rotation.x = -Math.PI * 0.5 + sign * pitch;
      group.add(snowSheet);

      // Register slope for 3D instanced scalloped 小青瓦 tile ribs
      roofSlopes.push({
        cx,
        cy: midY,
        cz: midZ,
        widthX: widthX + 0.24,
        slopeLen,
        pitchRad: pitch,
        facingSign: sign,
      });
    }

    // Raised main ridge beam (正脊) + delicately upturned ridge finials (翘角)
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(widthX + 0.48, 0.20, 0.22), tileRidgeMat);
    ridge.position.set(cx, eaveY + ridgeHeight + 0.06, cz);
    ridge.castShadow = true;
    group.add(ridge);

    const ridgeSnow = new THREE.Mesh(new THREE.BoxGeometry(widthX + 0.44, 0.06, 0.18), snowMat);
    ridgeSnow.position.set(cx, eaveY + ridgeHeight + 0.18, cz);
    group.add(ridgeSnow);

    for (const sx of [-1, 1]) {
      const finial = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.18), tileRidgeMat);
      finial.position.set(cx + sx * (widthX * 0.5 + 0.22), eaveY + ridgeHeight + 0.16, cz);
      finial.rotation.z = -sx * 0.28;
      group.add(finial);
    }
  }

  /** Builds a multi-stepped whitewashed Suzhou Horse-Head Fire Wall (马头墙) with dark tile caps */
  function addMatouqiang(x: number, baseY: number, cz: number, depthZ: number, topH: number): void {
    const wallThick = 0.26;
    const tiers = [
      { zSpan: depthZ + 0.2, h: topH * 0.72 },
      { zSpan: depthZ * 0.64, h: topH * 0.88 },
      { zSpan: depthZ * 0.30, h: topH },
    ];
    for (const t of tiers) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, t.h, t.zSpan), plasterMat);
      wall.position.set(x, baseY + t.h * 0.5, cz);
      wall.castShadow = true;
      wall.receiveShadow = true;
      group.add(wall);

      // Charcoal tile coping cap (马头墙压顶瓦檐)
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(wallThick + 0.22, 0.10, t.zSpan + 0.24),
        tileRidgeMat
      );
      cap.position.set(x, baseY + t.h + 0.04, cz);
      cap.castShadow = true;
      group.add(cap);

      // Matte winter snow dusting along coping
      const capSnow = new THREE.Mesh(
        new THREE.BoxGeometry(wallThick + 0.16, 0.045, t.zSpan + 0.18),
        snowMat
      );
      capSnow.position.set(x, baseY + t.h + 0.11, cz);
      group.add(capSnow);
    }
  }

  /** Hanging traditional silk lantern with dark cap, warm honey-gold core & tassel */
  function addHangingLantern(x: number, y: number, z: number, scale = 1.0): void {
    const lg = new THREE.Group();
    lg.position.set(x, y, z);

    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 5), woodDarkMat);
    cord.position.y = 0.12;
    lg.add(cord);

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.14 * scale, 12, 10), lanternGlowMat);
    body.scale.set(0.92, 1.18, 0.92);
    body.position.y = -0.06 * scale;
    lg.add(body);

    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.10 * scale, 0.05 * scale, 10), woodDarkMat);
    topCap.position.y = 0.09 * scale;
    lg.add(topCap);

    const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.06 * scale, 0.05 * scale, 10), woodDarkMat);
    botCap.position.y = -0.22 * scale;
    lg.add(botCap);

    const tassel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015 * scale, 0.008 * scale, 0.14 * scale, 6),
      new THREE.MeshStandardMaterial({ color: '#a53129', roughness: 0.8 })
    );
    tassel.position.y = -0.31 * scale;
    lg.add(tassel);

    group.add(lg);
  }

  /** Helper to mount a carved glowing lattice window (花窗) onto a facade */
  function addLatticeWindow(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    styleIdx: number
  ): void {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.09), woodDarkMat);
    frame.position.set(x, y, z);
    group.add(frame);

    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), windowMats[styleIdx % windowMats.length]);
    pane.position.set(x, y, z + 0.052);
    group.add(pane);
  }

  // ---------------------------------------------------------------------------
  // BUILDING 1 (WEST WING): 2-Story Suzhou Waterside Residence (X = -12.4..-6.5)
  // ---------------------------------------------------------------------------
  {
    const cx = -9.45;
    const cz = -3.85;
    const w = 5.6;
    const d = 3.9;
    const h = 4.25;

    const mainBox = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), plasterMat);
    mainBox.position.set(cx, 0.85 + h * 0.5, cz);
    mainBox.castShadow = true;
    mainBox.receiveShadow = true;
    group.add(mainBox);

    // Dark timber plinth trim & floor division cornice
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.14, d + 0.16), woodDarkMat);
    trim.position.set(cx, 3.02, cz);
    group.add(trim);

    // Cantilevered waterside wooden veranda (美人靠) on front facade
    const verandaFloor = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 0.72), woodDarkMat);
    verandaFloor.position.set(cx + 0.4, 2.98, cz + d * 0.5 + 0.34);
    group.add(verandaFloor);
    const verandaRail = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.52, 0.08), woodDarkMat);
    verandaRail.position.set(cx + 0.4, 3.30, cz + d * 0.5 + 0.66);
    group.add(verandaRail);
    for (const bx of [-1.2, 0.0, 1.2]) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.42, 0.58), woodDarkMat);
      bracket.position.set(cx + 0.4 + bx, 2.75, cz + d * 0.5 + 0.22);
      group.add(bracket);
    }

    // Glowing carved Suzhou lattice windows
    addLatticeWindow(cx - 1.5, 4.05, cz + d * 0.5 + 0.02, 1.05, 0.92, 0);
    addLatticeWindow(cx + 0.2, 4.05, cz + d * 0.5 + 0.02, 1.25, 0.92, 1);
    addLatticeWindow(cx + 1.8, 4.05, cz + d * 0.5 + 0.02, 0.95, 0.92, 2);
    addLatticeWindow(cx - 1.4, 2.05, cz + d * 0.5 + 0.02, 1.10, 1.05, 1);
    addLatticeWindow(cx + 1.2, 2.05, cz + d * 0.5 + 0.02, 1.40, 1.15, 0);

    // Ground floor eaves canopy & hanging lantern
    const lowerEave = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.08, 0.68), tileDarkMat);
    lowerEave.position.set(cx, 2.86, cz + d * 0.5 + 0.30);
    lowerEave.rotation.x = 0.28;
    group.add(lowerEave);

    addHangingLantern(cx + 0.8, 2.66, cz + d * 0.5 + 0.48, 0.95);
    addSuzhouRoof(cx, 0.85 + h, cz, w, d, 1.35);
    addMatouqiang(cx - w * 0.5 - 0.10, 0.85, cz, d, h + 1.75);
    addMatouqiang(cx + w * 0.5 + 0.10, 0.85, cz, d, h + 1.60);
  }

  // ---------------------------------------------------------------------------
  // BUILDING 2 (HERO LEFT): 「平江评弹茶楼」— Real 3D Recessed Warm Interior + Balcony + Tea Pennant
  // ---------------------------------------------------------------------------
  const pennantMat = createClothFlagMaterial(textures.teaPennant, uTime);
  {
    const cx = -3.45;
    const cz = -3.85;
    const w = 5.4;
    const d = 4.1;
    const h = 4.55;
    const frontZ = cz + d * 0.5; // -1.80

    // Rear & side shell leaving front ground-floor bay deeply recessed (2.0m interior cavity!)
    const rearWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d * 0.52), plasterMat);
    rearWall.position.set(cx, 0.85 + h * 0.5, cz - d * 0.24);
    rearWall.castShadow = true;
    rearWall.receiveShadow = true;
    group.add(rearWall);

    for (const side of [-1, 1]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, h, d), plasterMat);
      sideWall.position.set(cx + side * (w * 0.5 - 0.16), 0.85 + h * 0.5, cz);
      sideWall.castShadow = true;
      group.add(sideWall);
    }

    // Upper floor slab & 2nd floor front recessed timber facade
    const floor2Slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), woodDarkMat);
    floor2Slab.position.set(cx, 3.12, cz);
    group.add(floor2Slab);

    // 3D RECESSED GROUND FLOOR TEAHOUSE INTERIOR (Warm glowing interior wall, screen, tea tables & lanterns!)
    const innerBack = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.65, 2.2), interiorWarmWallMat);
    innerBack.position.set(cx, 1.98, cz + 0.06);
    group.add(innerBack);

    const innerFloor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, 0.08, 2.0), woodWarmMat);
    innerFloor.position.set(cx, 0.90, cz + 1.05);
    group.add(innerFloor);

    // Carved wooden scholar screen (屏风) inside tea hall
    const screen = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.65, 0.06), woodDarkMat);
    screen.position.set(cx, 1.78, cz + 0.32);
    group.add(screen);

    // 3 Miniature Wooden Tea Tables + Stools + Tiny Porcelain Teapots inside recessed cavity
    const porcelainMat = new THREE.MeshStandardMaterial({ color: '#e5e2da', roughness: 0.35 });
    for (const tx of [-1.55, 0.0, 1.55]) {
      const table = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.58), woodWarmMat);
      table.position.set(cx + tx, 1.14, cz + 1.25);
      group.add(table);
      const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), porcelainMat);
      teapot.position.set(cx + tx, 1.41, cz + 1.25);
      group.add(teapot);
      for (const sx of [-0.46, 0.46]) {
        const stool = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.28, 0.20), woodDarkMat);
        stool.position.set(cx + tx + sx, 1.06, cz + 1.25);
        group.add(stool);
      }
    }

    // Open ground-floor carved timber colonnade columns across the front
    for (const colX of [-2.4, -0.95, 0.95, 2.4]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 2.25, 10), woodDarkMat);
      col.position.set(cx + colX, 2.0, frontZ - 0.06);
      group.add(col);
    }
    // Interior warm silk ceiling lanterns shining out onto the bluestone lane
    addHangingLantern(cx - 1.3, 2.86, cz + 1.35, 0.92);
    addHangingLantern(cx + 1.3, 2.86, cz + 1.35, 0.92);

    // 2nd Floor Recessed Warm Teahouse Gallery + Cantilevered Carved Wooden Balcony (美人靠)
    const upperBack = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, 2.2, 0.14), plasterMat);
    upperBack.position.set(cx, 4.28, frontZ - 0.65);
    group.add(upperBack);

    addLatticeWindow(cx - 1.45, 4.25, frontZ - 0.56, 1.15, 1.18, 0);
    addLatticeWindow(cx, 4.25, frontZ - 0.56, 1.35, 1.18, 1);
    addLatticeWindow(cx + 1.45, 4.25, frontZ - 0.56, 1.15, 1.18, 0);

    // Cantilevered Balcony Floor + Carved Balustrade overlooking the canal
    const balcFloor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.14, 0.92), woodDarkMat);
    balcFloor.position.set(cx, 3.16, frontZ + 0.18);
    group.add(balcFloor);
    const balcTopRail = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.08, 0.10), woodDarkMat);
    balcTopRail.position.set(cx, 3.74, frontZ + 0.58);
    group.add(balcTopRail);
    const balcBotRail = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.12, 0.08), woodDarkMat);
    balcBotRail.position.set(cx, 3.30, frontZ + 0.58);
    group.add(balcBotRail);
    for (let bx = -2.4; bx <= 2.41; bx += 0.4) {
      const baluster = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.44, 0.055), woodDarkMat);
      baluster.position.set(cx + bx, 3.52, frontZ + 0.58);
      group.add(baluster);
    }
    // 2nd Floor Balcony Posts & Eaves Lanterns
    for (const bx of [-2.4, -0.8, 0.8, 2.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 2.15, 8), woodDarkMat);
      post.position.set(cx + bx, 4.28, frontZ + 0.54);
      group.add(post);
    }
    addHangingLantern(cx - 1.65, 5.05, frontZ + 0.62, 0.95);
    addHangingLantern(cx + 1.65, 5.05, frontZ + 0.62, 0.95);

    // Crisp Lacquered Gold Calligraphy Plaque: 「平江茶楼」
    const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.72, 0.10), woodDarkMat);
    plaqueFrame.position.set(cx, 3.24, frontZ + 0.66);
    group.add(plaqueFrame);
    const plaqueFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.86, 0.64),
      new THREE.MeshStandardMaterial({
        map: textures.teahousePlaque,
        emissive: new THREE.Color('#7a5b28'),
        emissiveMap: textures.teahousePlaque,
        emissiveIntensity: 0.35,
        roughness: 0.42,
      })
    );
    plaqueFace.position.set(cx, 3.24, frontZ + 0.715);
    group.add(plaqueFace);

    // Gently Swaying Indigo-and-White Cloth Tea Pennant (青布茶旗) projecting over lane!
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.38, 6), woodWarmMat);
    pole.rotation.x = Math.PI * 0.5 - 0.18;
    pole.position.set(cx + 2.48, 3.88, frontZ + 0.96);
    group.add(pole);

    const pennantGeo = new THREE.PlaneGeometry(0.54, 1.24, 4, 10);
    const pennant = new THREE.Mesh(pennantGeo, pennantMat);
    pennant.position.set(cx + 2.48, 3.30, frontZ + 1.32);
    pennant.rotation.y = 0.25;
    pennant.castShadow = true;
    group.add(pennant);

    addSuzhouRoof(cx, 0.85 + h, cz + 0.25, w + 0.2, d + 0.7, 1.48);
    addMatouqiang(cx + w * 0.5 + 0.10, 0.85, cz, d + 0.1, h + 1.85);
  }

  // ---------------------------------------------------------------------------
  // DEEP SUZHOU ALLEYWAY ARCH GATE (砖雕门楼深巷) between Teahouse & Noodle Shop (X = -0.6..+1.0)
  // ---------------------------------------------------------------------------
  {
    const ax = 0.2;
    const az = -1.95;
    for (const sx of [-0.62, 0.62]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.95, 0.48), brickGreyMat);
      pier.position.set(ax + sx, 0.85 + 1.475, az);
      group.add(pier);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.58, 0.54), brickGreyMat);
    lintel.position.set(ax, 3.85, az);
    group.add(lintel);
    const gateRoof = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.14, 0.88), tileRidgeMat);
    gateRoof.position.set(ax, 4.20, az);
    group.add(gateRoof);
    const gateSnow = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.05, 0.80), snowMat);
    gateSnow.position.set(ax, 4.30, az);
    group.add(gateSnow);
    // Warm distant lantern glowing inside the misty deep alley
    addHangingLantern(ax, 3.32, az - 1.35, 0.85);
  }

  // ---------------------------------------------------------------------------
  // BUILDING 3 (HERO RIGHT): 「姑苏苏式面馆」— Recessed Warm Counter + Steam Wisps + Bamboo Tables
  // ---------------------------------------------------------------------------
  const steamMat = createSteamMaterial(uTime);
  {
    const cx = 3.75;
    const cz = -3.85;
    const w = 5.3;
    const d = 4.0;
    const h = 4.35;
    const frontZ = cz + d * 0.5; // -1.85

    // Rear & side shell with deep open ground-floor noodle shopfront
    const rearWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d * 0.54), plasterMat);
    rearWall.position.set(cx, 0.85 + h * 0.5, cz - d * 0.23);
    rearWall.castShadow = true;
    rearWall.receiveShadow = true;
    group.add(rearWall);

    for (const side of [-1, 1]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, h, d), plasterMat);
      sideWall.position.set(cx + side * (w * 0.5 - 0.16), 0.85 + h * 0.5, cz);
      sideWall.castShadow = true;
      group.add(sideWall);
    }

    // 2nd Floor Whitewashed Facade with Moon-Gate & Lattice Windows
    const upperFront = new THREE.Mesh(new THREE.BoxGeometry(w, 2.25, 0.28), plasterMat);
    upperFront.position.set(cx, 4.08, frontZ - 0.14);
    upperFront.castShadow = true;
    group.add(upperFront);

    addLatticeWindow(cx - 1.55, 4.10, frontZ + 0.02, 1.05, 0.96, 1);
    addLatticeWindow(cx, 4.10, frontZ + 0.02, 1.12, 1.12, 2); // Suzhou moon-gate circular 花窗!
    addLatticeWindow(cx + 1.55, 4.10, frontZ + 0.02, 1.05, 0.96, 0);

    // Recessed 3D Warm Noodle Counter Interior (Y = 0.85..2.98)
    const innerBack = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.65, 2.15), interiorWarmWallMat);
    innerBack.position.set(cx, 1.94, cz + 0.12);
    group.add(innerBack);

    // Timber serving counter + copper soup caldron + tiny porcelain noodle bowls
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.68, 0.58), woodWarmMat);
    counter.position.set(cx - 0.2, 1.22, frontZ - 0.72);
    group.add(counter);

    const copperPot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.22, 0.26, 12),
      new THREE.MeshStandardMaterial({ color: '#9c6438', roughness: 0.35, metalness: 0.72 })
    );
    copperPot.position.set(cx - 1.15, 1.68, frontZ - 0.72);
    group.add(copperPot);

    const bowlMat = new THREE.MeshStandardMaterial({ color: '#ece9e1', roughness: 0.32 });
    for (const bx of [-0.35, 0.18, 0.72]) {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.06, 0.09, 10), bowlMat);
      bowl.position.set(cx + bx, 1.61, frontZ - 0.70);
      group.add(bowl);
    }

    // Rising Warm Noodle Steam Wisps drifting gently out under the eaves!
    for (let s = 0; s < 3; s++) {
      const steamPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.55), steamMat);
      steamPlane.position.set(cx - 1.12 + s * 0.14, 2.48, frontZ - 0.58 + s * 0.18);
      steamPlane.rotation.y = (s - 1) * 0.45;
      group.add(steamPlane);
    }

    // Swung-open bi-fold dark timber shop doors & eaves overhang
    for (const side of [-1, 1]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.05, 0.07), woodDarkMat);
      door.position.set(cx + side * 2.25, 1.90, frontZ + 0.12);
      door.rotation.y = side * -1.1;
      group.add(door);
    }

    const shopEave = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.10, 0.78), tileDarkMat);
    shopEave.position.set(cx, 3.04, frontZ + 0.36);
    shopEave.rotation.x = 0.26;
    group.add(shopEave);

    // Carved Signboard 「姑苏苏式面馆」
    const signBack = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.64, 0.09), woodDarkMat);
    signBack.position.set(cx + 0.25, 3.20, frontZ + 0.56);
    group.add(signBack);
    const signFace = new THREE.Mesh(
      new THREE.PlaneGeometry(2.04, 0.56),
      new THREE.MeshStandardMaterial({
        map: textures.noodleSign,
        emissive: new THREE.Color('#7a5b28'),
        emissiveMap: textures.noodleSign,
        emissiveIntensity: 0.34,
        roughness: 0.42,
      })
    );
    signFace.position.set(cx + 0.25, 3.20, frontZ + 0.61);
    group.add(signFace);

    // Glowing Cylindrical Paper Lantern reading 「苏式头汤面」!
    const noodleLanternMat = new THREE.MeshStandardMaterial({
      map: textures.noodleLantern,
      emissive: new THREE.Color('#e8a850'),
      emissiveMap: textures.noodleLantern,
      emissiveIntensity: 0.92,
      roughness: 0.45,
    });
    const noodleLantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.78, 16),
      noodleLanternMat
    );
    noodleLantern.position.set(cx - 2.05, 2.48, frontZ + 0.62);
    group.add(noodleLantern);
    for (const ly of [2.88, 2.08]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.06, 12), woodDarkMat);
      cap.position.set(cx - 2.05, ly, frontZ + 0.62);
      group.add(cap);
    }

    // Outdoor Bamboo Tables & Chairs along the Flagstone Alley
    const bambooMat = new THREE.MeshStandardMaterial({ color: '#8f6c42', roughness: 0.78 });
    for (const ox of [-0.75, 1.35]) {
      const oTable = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.44, 0.54), bambooMat);
      oTable.position.set(cx + ox, 1.11, frontZ + 0.65);
      oTable.castShadow = true;
      group.add(oTable);
      for (const sx of [-0.46, 0.46]) {
        const chair = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.30, 0.22), bambooMat);
        chair.position.set(cx + ox + sx, 1.04, frontZ + 0.65);
        group.add(chair);
        const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.22), bambooMat);
        chairBack.position.set(cx + ox + sx * 1.18, 1.24, frontZ + 0.65);
        group.add(chairBack);
      }
    }

    addHangingLantern(cx + 1.85, 2.75, frontZ + 0.52, 0.88);
    addSuzhouRoof(cx, 0.85 + h, cz, w, d, 1.38);
    addMatouqiang(cx - w * 0.5 - 0.10, 0.85, cz, d, h + 1.65);
    addMatouqiang(cx + w * 0.5 + 0.10, 0.85, cz, d, h + 1.75);
  }

  // ---------------------------------------------------------------------------
  // BUILDING 4 (EAST WING) + WATERSIDE OCTAGONAL PAVILION (临水凉亭 above Ancient Timber Pilings!)
  // ---------------------------------------------------------------------------
  {
    const cx = 10.1;
    const cz = -4.0;
    const w = 5.4;
    const d = 3.6;
    const h = 4.05;

    const eastHouse = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), plasterMat);
    eastHouse.position.set(cx, 0.85 + h * 0.5, cz);
    eastHouse.castShadow = true;
    eastHouse.receiveShadow = true;
    group.add(eastHouse);

    addLatticeWindow(cx - 1.35, 3.85, cz + d * 0.5 + 0.02, 1.05, 0.92, 0);
    addLatticeWindow(cx + 1.15, 3.85, cz + d * 0.5 + 0.02, 1.05, 0.92, 1);
    addLatticeWindow(cx - 1.35, 2.02, cz + d * 0.5 + 0.02, 1.15, 1.05, 2);

    addSuzhouRoof(cx, 0.85 + h, cz, w, d, 1.28);
    addMatouqiang(cx + w * 0.5 + 0.10, 0.85, cz, d, h + 1.55);

    // Waterside Octagonal Suzhou Pavilion (临水八角亭) at X = +10.6, Z = -0.65
    const pavG = new THREE.Group();
    pavG.position.set(10.6, 0.88, -0.65);

    const pavDeck = new THREE.Mesh(new THREE.CylinderGeometry(1.58, 1.66, 0.22, 8), bridgeStoneMat);
    pavDeck.position.y = 0.11;
    pavDeck.receiveShadow = true;
    pavG.add(pavDeck);

    // 8 slender dark-timber pavilion columns + curved Meirenkao bench railings
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI * 2) / 8 + Math.PI / 8;
      const px = Math.cos(ang) * 1.28;
      const pz = Math.sin(ang) * 1.28;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 2.22, 8), woodDarkMat);
      col.position.set(px, 1.32, pz);
      col.castShadow = true;
      pavG.add(col);

      // Skip bench rail on west entrance face so walkers can step inside
      if (i !== 3 && i !== 4) {
        const angMid = ang + Math.PI / 8;
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.44, 0.10), woodDarkMat);
        rail.position.set(Math.cos(angMid) * 1.22, 0.48, Math.sin(angMid) * 1.22);
        rail.rotation.y = -angMid + Math.PI * 0.5;
        pavG.add(rail);
      }
    }

    // Double-tiered octagonal dark-tile pavilion roof with upturned eaves & lotus spire finial!
    const roofLower = new THREE.Mesh(new THREE.ConeGeometry(2.15, 0.92, 8), tileDarkMat);
    roofLower.position.y = 2.86;
    roofLower.castShadow = true;
    pavG.add(roofLower);

    const roofUpper = new THREE.Mesh(new THREE.ConeGeometry(1.32, 0.85, 8), tileDarkMat);
    roofUpper.position.y = 3.55;
    roofUpper.castShadow = true;
    pavG.add(roofUpper);

    const spire = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), tileRidgeMat);
    spire.position.y = 4.02;
    pavG.add(spire);

    // Matte winter snow dusting on pavilion octagonal roofs
    const pavSnow1 = new THREE.Mesh(new THREE.ConeGeometry(2.08, 0.88, 8), snowMat);
    pavSnow1.position.y = 2.91;
    pavG.add(pavSnow1);
    const pavSnow2 = new THREE.Mesh(new THREE.ConeGeometry(1.26, 0.80, 8), snowMat);
    pavSnow2.position.y = 3.60;
    pavG.add(pavSnow2);

    group.add(pavG);
    addHangingLantern(10.6, 3.05, -0.65, 0.92);
  }

  // ---------------------------------------------------------------------------
  // 3. 3D INSTANCED RIBBED SMALL ROOF TILES (小青瓦 — ~3,000+ Curved Clay Ribs!)
  // ---------------------------------------------------------------------------
  {
    const tileSpacingX = 0.16;
    const tileRadius = 0.052;
    // Count total rib instances across all roofs
    let totalRibs = 0;
    for (const s of roofSlopes) {
      totalRibs += Math.floor(s.widthX / tileSpacingX) + 1;
    }

    // Half-cylinder scalloped Chinese clay tile rib (筒瓦/小青瓦垄)
    const ribGeo = new THREE.CylinderGeometry(
      tileRadius,
      tileRadius,
      1.0,
      6,
      1,
      false,
      0,
      Math.PI
    );
    // Align cylinder axis along local Z so scale.z = slopeLen and curved crown faces +Y
    ribGeo.rotateX(Math.PI * 0.5);

    const ribInst = new THREE.InstancedMesh(ribGeo, tileRidgeMat, totalRibs);
    ribInst.castShadow = false;
    ribInst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    let idx = 0;
    for (const s of roofSlopes) {
      const count = Math.floor(s.widthX / tileSpacingX) + 1;
      for (let i = 0; i < count; i++) {
        const lx = -s.widthX * 0.5 + i * tileSpacingX;
        dummy.position.set(s.cx + lx, s.cy + 0.048, s.cz);
        dummy.rotation.set(s.facingSign * s.pitchRad, 0, 0);
        dummy.scale.set(1.0, 1.0, s.slopeLen + 0.04);
        dummy.updateMatrix();
        ribInst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    ribInst.instanceMatrix.needsUpdate = true;
    group.add(ribInst);
  }

  // ---------------------------------------------------------------------------
  // 4. Curved Weathered Bluestone Arch Bridge (青石拱桥) at X = +0.3, Z = +0.0..+5.6
  // ---------------------------------------------------------------------------
  {
    const bx = 0.3;
    const cz = 2.8;
    const bridgeW = 2.05;
    const archR = 2.08;
    const archCenterY = 0.18; // crown underside Y = 2.26 -> generous 1.25m clearance over boats!

    // True arched stone spandrel profile extruded along X (width = bridgeW)
    const archShape = new THREE.Shape();
    // Shape X = local Z relative to cz (-3.15 to +3.15), Shape Y = world Y
    archShape.moveTo(-3.15, 0.85);
    archShape.quadraticCurveTo(0, 3.65, 3.15, 0.85); // graceful camelback bridge top profile
    archShape.lineTo(3.15, -0.45);
    archShape.lineTo(archR, -0.45);
    archShape.lineTo(archR, archCenterY);
    archShape.absarc(0, archCenterY, archR, 0, Math.PI, false); // semicircular canal arch cutout!
    archShape.lineTo(-archR, -0.45);
    archShape.lineTo(-3.15, -0.45);
    archShape.closePath();

    const bridgeGeo = new THREE.ExtrudeGeometry(archShape, {
      depth: bridgeW,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    // Rotate so Shape X -> World Z, Depth -> World X
    bridgeGeo.rotateY(-Math.PI * 0.5);
    bridgeGeo.translate(bx + bridgeW * 0.5, 0, cz);

    const bridgeMesh = new THREE.Mesh(bridgeGeo, bridgeStoneMat);
    bridgeMesh.castShadow = true;
    bridgeMesh.receiveShadow = true;
    group.add(bridgeMesh);

    // Individual Beveled Voussoir Arch Ring Stones (拱券石) along both faces of the arch!
    const voussoirCount = 19;
    for (let i = 0; i < voussoirCount; i++) {
      const ang = (i + 0.5) * (Math.PI / voussoirCount);
      const vz = cz + Math.cos(ang) * (archR + 0.10);
      const vy = archCenterY + Math.sin(ang) * (archR + 0.10);
      const stone = new THREE.Mesh(new THREE.BoxGeometry(bridgeW + 0.12, 0.24, 0.26), bridgeStoneMat);
      stone.position.set(bx, vy, vz);
      stone.rotation.x = -(ang - Math.PI * 0.5);
      group.add(stone);
    }

    // Carved Stone Steps climbing both sides of the bridge + Curved Stone Balustrades & Lotus Pillars!
    const stepCount = 18;
    for (let i = 0; i <= stepCount; i++) {
      const u = (i / stepCount) * 2 - 1; // -1..+1
      const sz = cz + u * 2.86;
      const sy = bridgeSurfaceY(sz);
      const step = new THREE.Mesh(new THREE.BoxGeometry(bridgeW - 0.14, 0.12, 0.30), flagstoneMat);
      step.position.set(bx, sy - 0.04, sz);
      step.receiveShadow = true;
      group.add(step);

      // Matte snow dusting on bridge stone treads
      const sDust = new THREE.Mesh(new THREE.BoxGeometry(bridgeW - 0.26, 0.03, 0.24), snowMat);
      sDust.position.set(bx, sy + 0.03, sz);
      group.add(sDust);
    }

    // Carved Stone Balustrades (青石栏板) & Lotus-Bud Newel Pillars (望柱)
    for (const side of [-1, 1]) {
      const rx = bx + side * (bridgeW * 0.5 - 0.09);
      const railPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 16; i++) {
        const u = (i / 16) * 2 - 1;
        const sz = cz + u * 2.90;
        const sy = bridgeSurfaceY(sz) + 0.58;
        railPts.push(new THREE.Vector3(rx, sy, sz));
      }
      const railCurve = new THREE.CatmullRomCurve3(railPts);
      const railBeam = new THREE.Mesh(
        new THREE.TubeGeometry(railCurve, 24, 0.075, 6, false),
        bridgeStoneMat
      );
      railBeam.castShadow = true;
      group.add(railBeam);

      // Matte snow rim along bridge top stone handrail
      const snowRail = new THREE.Mesh(
        new THREE.TubeGeometry(railCurve, 24, 0.055, 5, false),
        snowMat
      );
      snowRail.position.y = 0.06;
      group.add(snowRail);

      // Carved stone balusters & lotus-bud finials
      for (const pz of [-2.85, -1.75, -0.65, 0.65, 1.75, 2.85]) {
        const sy = bridgeSurfaceY(cz + pz);
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.16), bridgeStoneMat);
        pillar.position.set(rx, sy + 0.36, cz + pz);
        pillar.castShadow = true;
        group.add(pillar);

        const lotus = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), bridgeStoneMat);
        lotus.scale.set(1, 1.25, 1);
        lotus.position.set(rx, sy + 0.77, cz + pz);
        group.add(lotus);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 5. Traditional Canal-Side Stone Lanterns (青石宫灯) along Pingjiang Alley
  // ---------------------------------------------------------------------------
  for (const lx of [-10.5, -5.8, 1.5, 6.9]) {
    const sl = new THREE.Group();
    sl.position.set(lx, 0.90, -0.05);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.92, 6), bridgeStoneMat);
    post.position.y = 0.46;
    sl.add(post);
    const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 6), lanternGlowMat);
    chamber.position.y = 1.02;
    sl.add(chamber);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 6), bridgeStoneMat);
    cap.position.y = 1.21;
    sl.add(cap);
    group.add(sl);
  }

  // ---------------------------------------------------------------------------
  // 6. 2 Traditional Dark-Wood Awning Boats (摇橹乌篷船) with Rowing Boatmen!
  // ---------------------------------------------------------------------------
  const boatClipPlanes = [
    new THREE.Plane(new THREE.Vector3(1, 0, 0), 13.75),
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), 13.75),
  ];

  const hullMat = new THREE.MeshStandardMaterial({
    map: textures.woodDarkColor,
    color: '#34241b',
    roughness: 0.72,
    metalness: 0.06,
    clippingPlanes: boatClipPlanes,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    map: textures.bambooCanopyColor,
    color: '#3c3631',
    roughness: 0.84,
    metalness: 0.03,
    side: THREE.DoubleSide,
    clippingPlanes: boatClipPlanes,
  });
  const boatmanCoatMat = new THREE.MeshStandardMaterial({
    color: '#2c3d4b',
    roughness: 0.85,
    clippingPlanes: boatClipPlanes,
  });
  const hatBambooMat = new THREE.MeshStandardMaterial({
    color: '#a98d5c',
    roughness: 0.82,
    clippingPlanes: boatClipPlanes,
  });

  function createAwningBoat(baseZ: number, dir: number): BoatRig {
    const root = new THREE.Group();
    root.position.set(0, 0.02, baseZ);
    if (dir < 0) root.rotation.y = Math.PI;

    // Tapered double-ended curved dark-timber hull
    const hullShape = new THREE.Shape();
    hullShape.moveTo(-1.58, 0.0);
    hullShape.quadraticCurveTo(-0.85, 0.44, 0.0, 0.45);
    hullShape.quadraticCurveTo(0.85, 0.44, 1.58, 0.0);
    hullShape.quadraticCurveTo(0.85, -0.44, 0.0, -0.45);
    hullShape.quadraticCurveTo(-0.85, -0.44, -1.58, 0.0);

    const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    hullGeo.rotateX(-Math.PI * 0.5);
    const hull = new THREE.Mesh(hullGeo, hullMat);
    hull.position.y = 0.02;
    hull.castShadow = true;
    root.add(hull);

    // Upturned curved bow & stern prows
    for (const sx of [-1, 1]) {
      const prow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.20), hullMat);
      prow.position.set(sx * 1.48, 0.25, 0);
      prow.rotation.z = sx * 0.42;
      root.add(prow);
    }

    // Arched Woven-Bamboo Canopy (乌篷) with ribbed bamboo hoops
    const canopyGeo = new THREE.CylinderGeometry(
      0.42,
      0.42,
      1.42,
      14,
      1,
      true,
      0,
      Math.PI
    );
    canopyGeo.rotateZ(Math.PI * 0.5);
    canopyGeo.rotateX(-Math.PI * 0.5);
    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.position.set(0.12, 0.28, 0);
    canopy.scale.set(1.0, 1.15, 0.96);
    canopy.castShadow = true;
    root.add(canopy);

    // Subtle matte snow dusting on top of awning canopy in winter
    const boatSnowMat = snowMat.clone();
    boatSnowMat.clippingPlanes = boatClipPlanes;
    const canopySnow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.43, 0.43, 1.34, 12, 1, true, Math.PI * 0.18, Math.PI * 0.64),
      snowMat
    );
    canopySnow.rotation.z = Math.PI * 0.5;
    canopySnow.rotation.x = -Math.PI * 0.5;
    canopySnow.position.set(0.12, 0.30, 0);
    canopySnow.scale.set(1.0, 1.16, 0.96);
    root.add(canopySnow);

    // Tiny warm glowing bow lantern suspended from curved pole!
    const bowHook = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.52, 5), hullMat);
    bowHook.position.set(1.36, 0.48, 0);
    bowHook.rotation.z = -0.32;
    root.add(bowHook);

    const lanternMat = new THREE.MeshStandardMaterial({
      color: '#ffe3a8',
      emissive: new THREE.Color('#f4a846'),
      emissiveIntensity: 1.55,
      roughness: 0.3,
      clippingPlanes: boatClipPlanes,
    });
    const bowLantern = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), lanternMat);
    bowLantern.scale.set(0.88, 1.18, 0.88);
    bowLantern.position.set(1.48, 0.60, 0);
    root.add(bowLantern);

    // Standing Stern Boatman (船夫) in Bamboo Hat + Articulated Rowing Oar (摇橹)
    const boatmanG = new THREE.Group();
    boatmanG.position.set(-1.02, 0.26, 0);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.42, 8), boatmanCoatMat);
    torso.position.y = 0.24;
    boatmanG.add(torso);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 8, 6),
      new THREE.MeshStandardMaterial({ color: '#d8b798', roughness: 0.8, clippingPlanes: boatClipPlanes })
    );
    head.position.y = 0.51;
    boatmanG.add(head);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.11, 10), hatBambooMat);
    hat.position.y = 0.59;
    boatmanG.add(hat);

    const armPivot = new THREE.Group();
    armPivot.position.set(0.0, 0.36, 0.08);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.025, 0.28, 6), boatmanCoatMat);
    arm.position.set(-0.08, -0.06, 0.08);
    arm.rotation.z = 0.72;
    armPivot.add(arm);
    boatmanG.add(armPivot);
    root.add(boatmanG);

    // Long stern sculling oar (摇橹) dipping smoothly into canal behind stern
    const oarPivot = new THREE.Group();
    oarPivot.position.set(-1.32, 0.34, 0.16);
    const oarShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.55, 6), hullMat);
    oarShaft.position.set(-0.34, -0.22, 0.02);
    oarShaft.rotation.z = -1.04;
    oarPivot.add(oarShaft);
    root.add(oarPivot);

    group.add(root);
    return { root, oarPivot, armPivot, baseZ, dir, lanternMat };
  }

  const boat1 = createAwningBoat(2.15, 1.0);
  const boat2 = createAwningBoat(3.55, -1.0);

  // ---------------------------------------------------------------------------
  // 7. Weeping Willows (垂柳) & Blossoming Peach Trees (桃花)
  //    2,200+ GPU-Instanced Alpha-Cutout Fronds & 480+ Peach Blossom Sprigs — ZERO SPHERES!
  // ---------------------------------------------------------------------------
  const barkMat = new THREE.MeshStandardMaterial({
    color: '#3a2d24',
    roughness: 0.92,
    metalness: 0.0,
  });

  const willowFrondMat = new THREE.MeshStandardMaterial({
    map: textures.willowFrond,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.0,
    emissive: new THREE.Color('#21321f'), // gentle backlit silk foliage sheen so fronds never crush black!
    emissiveIntensity: 0.34,
  });
  applyWillowSway(willowFrondMat, uTime, uWind, true);

  const peachBlossomMat = new THREE.MeshStandardMaterial({
    map: textures.peachBlossom,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.68,
    metalness: 0.0,
    emissive: new THREE.Color('#3b222a'),
    emissiveIntensity: 0.24,
  });
  applyWillowSway(peachBlossomMat, uTime, uWind, false);

  const willowTransforms: THREE.Matrix4[] = [];
  const willowColors: THREE.Color[] = [];
  const peachTransforms: THREE.Matrix4[] = [];
  const peachColors: THREE.Color[] = [];

  function addWeepingWillow(
    baseX: number,
    baseZ: number,
    leanX: number,
    leanZ: number,
    heightScale: number,
    frondCount: number
  ): void {
    const trunkPts = [
      new THREE.Vector3(baseX, 0.82, baseZ),
      new THREE.Vector3(baseX + leanX * 0.25, 0.82 + 1.15 * heightScale, baseZ + leanZ * 0.25),
      new THREE.Vector3(baseX + leanX * 0.65, 0.82 + 2.35 * heightScale, baseZ + leanZ * 0.68),
      new THREE.Vector3(baseX + leanX * 1.05, 0.82 + 3.25 * heightScale, baseZ + leanZ * 1.10),
    ];
    const trunkCurve = new THREE.CatmullRomCurve3(trunkPts);
    const trunkMesh = new THREE.Mesh(
      new THREE.TubeGeometry(trunkCurve, 12, 0.17 * heightScale, 7, false),
      barkMat
    );
    trunkMesh.castShadow = true;
    group.add(trunkMesh);

    const crownCenter = trunkPts[3];
    const branchTips: THREE.Vector3[] = [];

    // 7 arching primary weeping branches radiating from crown
    for (let b = 0; b < 7; b++) {
      const ang = (b / 7) * Math.PI * 2 + rand() * 0.4;
      const rad = (1.15 + rand() * 1.05) * heightScale;
      const midPt = new THREE.Vector3(
        crownCenter.x + Math.cos(ang) * rad * 0.55,
        crownCenter.y + (0.45 + rand() * 0.55) * heightScale,
        crownCenter.z + Math.sin(ang) * rad * 0.55
      );
      const endPt = new THREE.Vector3(
        crownCenter.x + Math.cos(ang) * rad,
        crownCenter.y + (0.05 + rand() * 0.48) * heightScale,
        crownCenter.z + Math.sin(ang) * rad
      );
      const bCurve = new THREE.CatmullRomCurve3([trunkPts[2].clone().lerp(crownCenter, 0.65), midPt, endPt]);
      const bMesh = new THREE.Mesh(
        new THREE.TubeGeometry(bCurve, 8, 0.055 * heightScale, 5, false),
        barkMat
      );
      bMesh.castShadow = true;
      group.add(bMesh);

      for (let t = 0.35; t <= 1.0; t += 0.22) {
        branchTips.push(bCurve.getPoint(t));
      }
    }

    // Spawn cascading alpha-cutout hanging willow-frond curtains along the arching branches!
    const dummy = new THREE.Object3D();
    for (let i = 0; i < frondCount; i++) {
      const anchor = branchTips[Math.floor(rand() * branchTips.length)];
      const jx = (rand() - 0.5) * 0.92 * heightScale;
      const jz = (rand() - 0.5) * 0.92 * heightScale;
      const jy = (rand() - 0.35) * 0.55 * heightScale;
      const wScale = (0.58 + rand() * 0.55) * heightScale;
      const hScale = (1.35 + rand() * 1.15) * heightScale;

      // Anchor hangs downward from branch tip (plane pivot shifted down by hScale * 0.5)
      dummy.position.set(anchor.x + jx, anchor.y + jy - hScale * 0.44, anchor.z + jz);
      dummy.rotation.set((rand() - 0.5) * 0.20, rand() * Math.PI * 2, (rand() - 0.5) * 0.18);
      dummy.scale.set(wScale, hScale, 1);
      dummy.updateMatrix();
      willowTransforms.push(dummy.matrix.clone());

      // Subtle natural olive-jade willow tint variation
      const col = new THREE.Color().setHSL(
        0.26 + (rand() - 0.5) * 0.04,
        0.34 + rand() * 0.14,
        0.44 + rand() * 0.14
      );
      willowColors.push(col);
    }
  }

  // 4 weeping willows framing the canal banks without blocking buildings, bridge, or viaduct!
  addWeepingWillow(-11.4, 6.3, 0.9, -1.5, 1.04, 560);
  addWeepingWillow(11.3, 6.4, -0.8, -1.4, 1.02, 540);
  addWeepingWillow(-7.5, -0.05, 0.5, 1.05, 0.92, 480);
  addWeepingWillow(8.3, -0.05, -0.4, 1.05, 0.94, 480);

  // Build single GPU-instanced willow foliage mesh (2,260 alpha-cutout hanging frond curtains!)
  const willowGeo = new THREE.PlaneGeometry(1.0, 1.0, 1, 3);
  const willowInst = new THREE.InstancedMesh(willowGeo, willowFrondMat, willowTransforms.length);
  for (let i = 0; i < willowTransforms.length; i++) {
    willowInst.setMatrixAt(i, willowTransforms[i]);
    willowInst.setColorAt(i, willowColors[i]);
  }
  willowInst.instanceMatrix.needsUpdate = true;
  if (willowInst.instanceColor) willowInst.instanceColor.needsUpdate = true;
  group.add(willowInst);

  // 2 Sculpted Spring Peach Blossom Trees (桃花) on South Canal Bank
  function addPeachTree(baseX: number, baseZ: number, leanX: number, leanZ: number, sprigCount: number): void {
    const tPts = [
      new THREE.Vector3(baseX, 0.84, baseZ),
      new THREE.Vector3(baseX + leanX * 0.35, 1.65, baseZ + leanZ * 0.35),
      new THREE.Vector3(baseX + leanX * 0.85, 2.38, baseZ + leanZ * 0.85),
    ];
    const tCurve = new THREE.CatmullRomCurve3(tPts);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(tCurve, 10, 0.11, 6, false), barkMat);
    trunk.castShadow = true;
    group.add(trunk);

    const anchors: THREE.Vector3[] = [];
    for (let b = 0; b < 6; b++) {
      const ang = (b / 6) * Math.PI * 2 + rand() * 0.5;
      const r = 0.72 + rand() * 0.65;
      const bEnd = new THREE.Vector3(
        tPts[2].x + Math.cos(ang) * r,
        tPts[2].y + 0.35 + rand() * 0.65,
        tPts[2].z + Math.sin(ang) * r
      );
      const bCurve = new THREE.CatmullRomCurve3([tPts[1].clone().lerp(tPts[2], 0.5), tPts[2], bEnd]);
      const branch = new THREE.Mesh(new THREE.TubeGeometry(bCurve, 6, 0.042, 5, false), barkMat);
      group.add(branch);
      anchors.push(bCurve.getPoint(0.65), bEnd);
    }

    const dummy = new THREE.Object3D();
    for (let i = 0; i < sprigCount; i++) {
      const a = anchors[Math.floor(rand() * anchors.length)];
      dummy.position.set(
        a.x + (rand() - 0.5) * 0.82,
        a.y + (rand() - 0.4) * 0.64,
        a.z + (rand() - 0.5) * 0.82
      );
      dummy.rotation.set((rand() - 0.5) * 0.9, rand() * Math.PI * 2, (rand() - 0.5) * 0.9);
      const sc = 0.46 + rand() * 0.34;
      dummy.scale.set(sc, sc, 1);
      dummy.updateMatrix();
      peachTransforms.push(dummy.matrix.clone());

      const col = new THREE.Color().setHSL(
        0.96 + (rand() - 0.5) * 0.03,
        0.48 + rand() * 0.15,
        0.78 + rand() * 0.12
      );
      peachColors.push(col);
    }
  }

  // Position peach trees framing left & right foreground banks while keeping central bridge & shops 100% unobstructed in Detail view!
  addPeachTree(-6.8, 6.8, 0.45, -0.70, 260);
  addPeachTree(8.6, 6.9, -0.45, -0.68, 260);

  const peachGeo = new THREE.PlaneGeometry(1.0, 1.0);
  const peachInst = new THREE.InstancedMesh(peachGeo, peachBlossomMat, peachTransforms.length);
  for (let i = 0; i < peachTransforms.length; i++) {
    peachInst.setMatrixAt(i, peachTransforms[i]);
    peachInst.setColorAt(i, peachColors[i]);
  }
  peachInst.instanceMatrix.needsUpdate = true;
  if (peachInst.instanceColor) peachInst.instanceColor.needsUpdate = true;
  group.add(peachInst);

  // Scattered fallen pink peach petals resting along the wet flagstones & floating gently on water!
  const fallenPetalCount = 260;
  const fallenGeo = new THREE.PlaneGeometry(0.11, 0.075);
  fallenGeo.rotateX(-Math.PI * 0.5);
  const fallenMat = new THREE.MeshStandardMaterial({
    color: '#efc0cb',
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const fallenPetals = new THREE.InstancedMesh(fallenGeo, fallenMat, fallenPetalCount);
  const petalDummy = new THREE.Object3D();
  for (let i = 0; i < fallenPetalCount; i++) {
    const onWater = i < 110;
    const px = (rand() - 0.5) * 23.0;
    const pz = onWater
      ? 0.45 + rand() * 4.7
      : rand() > 0.45
      ? -1.45 + rand() * 1.45
      : 5.75 + rand() * 2.75;
    petalDummy.position.set(px, onWater ? 0.018 : 0.905, pz);
    petalDummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const s = 0.7 + rand() * 0.7;
    petalDummy.scale.set(s, 1, s);
    petalDummy.updateMatrix();
    fallenPetals.setMatrixAt(i, petalDummy.matrix);
  }
  fallenPetals.instanceMatrix.needsUpdate = true;
  group.add(fallenPetals);

  // ---------------------------------------------------------------------------
  // 8. 7 Oil-Paper Umbrella Pedestrians (油纸伞行人) strolling Alley & Arch Bridge
  // ---------------------------------------------------------------------------
  const umbrellaPalettes = [
    '#dfd0b0', // warm bamboo-cream oiled paper
    '#a3bbb3', // pale Suzhou celadon
    '#b34b3d', // muted vermilion lacquer
    '#dfd0b0',
    '#445b6e', // slate ink-indigo
    '#b34b3d',
    '#a3bbb3',
  ];
  const cloakPalettes = ['#2f3840', '#3d332d', '#2b3d3c', '#4a3c35', '#2a323b', '#3e3932', '#333d42'];

  const walkers: WalkerRig[] = [];
  const walkerSpecs: Array<{
    x0: number;
    x1: number;
    z: number;
    phase: number;
    speed: number;
    onBridge: boolean;
  }> = [
    { x0: -9.8, x1: -4.2, z: -0.78, phase: 0.32, speed: 0.042, onBridge: false },
    { x0: -4.8, x1: -0.9, z: -0.95, phase: 0.65, speed: 0.036, onBridge: false },
    { x0: 1.4, x1: 6.2, z: -0.76, phase: 0.24, speed: 0.040, onBridge: false },
    { x0: 4.8, x1: 9.2, z: -1.02, phase: 0.72, speed: 0.035, onBridge: false },
    { x0: -0.45, x1: 5.55, z: 0.30, phase: 0.49, speed: 0.038, onBridge: true }, // crossing stone arch bridge crest!
    { x0: -8.5, x1: -2.4, z: 6.35, phase: 0.52, speed: 0.032, onBridge: false },
    { x0: 2.6, x1: 8.2, z: 6.42, phase: 0.18, speed: 0.034, onBridge: false },
  ];

  walkerSpecs.forEach((spec, i) => {
    const root = new THREE.Group();

    const coatMat = new THREE.MeshStandardMaterial({ color: cloakPalettes[i], roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: '#d9b99c', roughness: 0.78 });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#1b1a1c', roughness: 0.85 });

    // Slim proportioned 1:150 human silhouette (~0.68m height scaled cleanly to architecture)
    const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.125, 0.44, 8), coatMat);
    cloak.position.y = 0.28;
    cloak.castShadow = true;
    root.add(cloak);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), skinMat);
    head.position.y = 0.56;
    root.add(head);

    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hair.position.y = 0.575;
    root.add(hair);

    // Delicate 12-ribbed Chinese Oiled-Paper Umbrella (油纸伞)
    const umbrella = new THREE.Group();
    umbrella.position.set(0.06, 0.52, 0.04);
    umbrella.rotation.z = -0.14;
    umbrella.rotation.x = 0.12;

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.34, 5), woodWarmMat);
    handle.position.y = 0.08;
    umbrella.add(handle);

    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.11, 12, 1, true),
      new THREE.MeshStandardMaterial({
        color: umbrellaPalettes[i],
        roughness: 0.64,
        metalness: 0.04,
        side: THREE.DoubleSide,
      })
    );
    canopy.position.y = 0.24;
    canopy.castShadow = true;
    umbrella.add(canopy);

    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.03, 6), woodDarkMat);
    finial.position.y = 0.30;
    umbrella.add(finial);

    root.add(umbrella);
    group.add(root);

    walkers.push({
      root,
      umbrella,
      x0: spec.x0,
      x1: spec.x1,
      z: spec.z,
      yFn: spec.onBridge ? (_x, z) => bridgeSurfaceY(z) : () => 0.89,
      phase: spec.phase,
      speed: spec.speed,
      onBridge: spec.onBridge,
    });
  });

  // Reusable color helpers for subtle seasonal foliage modulation
  const willowRainTint = new THREE.Color('#95aa8c');
  const willowSpringTint = new THREE.Color('#c2dca2');
  const willowSnowTint = new THREE.Color('#aeb8bf');
  const peachRainTint = new THREE.Color('#d2b0b8');
  const peachSpringTint = new THREE.Color('#f7d0da');
  const peachSnowTint = new THREE.Color('#c7ced6');
  const tmpCol = new THREE.Color();

  return {
    group,
    update(time, rainAmount, springAmount, snowAmount, convergencePhase) {
      uTime.value = time;
      uWind.value = 0.55 + rainAmount * 0.45 + snowAmount * 0.25;

      // Update GLSL canal water uniforms
      waterUniforms.uTime.value = time;
      waterUniforms.uRainAmount.value = rainAmount;
      waterUniforms.uSpringAmount.value = springAmount;
      waterUniforms.uSnowAmount.value = snowAmount;

      // Wet bluestone paving sheen in rain vs dry crisp stone in spring vs frosted in snow
      flagstoneMat.roughness = 0.30 * rainAmount + 0.72 * springAmount + 0.64 * snowAmount;

      // Restrained snow opacity (0 in rain/spring, 0.92 matte dusting in winter)
      snowMat.opacity = snowAmount * 0.92;
      fallenPetals.visible = snowAmount < 0.55;

      // Seasonal foliage & warm interior light adaptation
      tmpCol.setRGB(
        willowRainTint.r * rainAmount + willowSpringTint.r * springAmount + willowSnowTint.r * snowAmount,
        willowRainTint.g * rainAmount + willowSpringTint.g * springAmount + willowSnowTint.g * snowAmount,
        willowRainTint.b * rainAmount + willowSpringTint.b * springAmount + willowSnowTint.b * snowAmount
      );
      willowFrondMat.color.copy(tmpCol);

      tmpCol.setRGB(
        peachRainTint.r * rainAmount + peachSpringTint.r * springAmount + peachSnowTint.r * snowAmount,
        peachRainTint.g * rainAmount + peachSpringTint.g * springAmount + peachSnowTint.g * snowAmount,
        peachRainTint.b * rainAmount + peachSpringTint.b * springAmount + peachSnowTint.b * snowAmount
      );
      peachBlossomMat.color.copy(tmpCol);

      const warmLightScale = 1.0 - springAmount * 0.58;
      lanternGlowMat.emissiveIntensity = 1.42 * warmLightScale;
      interiorWarmWallMat.emissiveIntensity = 0.58 * warmLightScale;
      for (const wm of windowMats) {
        wm.emissiveIntensity = 0.84 * warmLightScale;
      }
      boat1.lanternMat.emissiveIntensity = 1.55 * warmLightScale;
      boat2.lanternMat.emissiveIntensity = 1.55 * warmLightScale;

      // Animate 2 Traditional Dark-Wood Awning Boats smoothly under the stone arch bridge!
      let b1x: number;
      let b2x: number;
      if (convergencePhase !== null) {
        // Peak convergence (phase=0.5): Boat 1 emerges right out from arch bridge (+2.1), Boat 2 approaches (-4.1)!
        b1x = THREE.MathUtils.lerp(-5.8, 10.0, convergencePhase);
        b2x = THREE.MathUtils.lerp(4.2, -12.4, convergencePhase);
      } else {
        const t1 = (time * 0.032 + 0.56) % 1.0;
        const t2 = (time * 0.028 + 0.68) % 1.0;
        b1x = THREE.MathUtils.lerp(-14.2, 14.2, t1);
        b2x = THREE.MathUtils.lerp(14.2, -14.2, t2);
      }

      boat1.root.position.set(b1x, 0.02 + Math.sin(time * 2.1) * 0.012, boat1.baseZ);
      boat1.root.rotation.z = Math.sin(time * 1.7) * 0.018;
      boat1.oarPivot.rotation.y = Math.sin(time * 2.6) * 0.24;
      boat1.oarPivot.rotation.x = Math.cos(time * 2.6) * 0.08;
      boat1.armPivot.rotation.y = Math.sin(time * 2.6) * 0.20;

      boat2.root.position.set(b2x, 0.02 + Math.cos(time * 1.9) * 0.012, boat2.baseZ);
      boat2.root.rotation.z = Math.cos(time * 1.6) * 0.018;
      boat2.oarPivot.rotation.y = Math.sin(time * 2.4 + 1.2) * 0.24;
      boat2.oarPivot.rotation.x = Math.cos(time * 2.4 + 1.2) * 0.08;
      boat2.armPivot.rotation.y = Math.sin(time * 2.4 + 1.2) * 0.20;

      // Feed live boat positions & bow lantern shimmer into the GLSL canal shader!
      waterUniforms.uBoat1.value.set(b1x, boat1.baseZ, 1.0);
      waterUniforms.uBoat2.value.set(b2x, boat2.baseZ, -1.0);
      waterUniforms.uLanterns.value[6].set(b1x + 1.48, boat1.baseZ, 0.9);
      waterUniforms.uLanterns.value[7].set(b2x - 1.48, boat2.baseZ, 0.9);

      // Animate Oil-Paper Umbrella Pedestrians gently strolling along alley & arch bridge
      for (let i = 0; i < walkers.length; i++) {
        const w = walkers[i];
        const raw = (w.phase + time * w.speed) % 2.0;
        const pingpong = raw <= 1.0 ? raw : 2.0 - raw;
        const goingPos = raw <= 1.0;

        if (w.onBridge) {
          // Walks across bridge along Z
          const curZ = THREE.MathUtils.lerp(w.x0, w.x1, pingpong);
          const curY = w.yFn(w.z, curZ);
          w.root.position.set(w.z, curY + Math.abs(Math.sin(time * 4.2 + i)) * 0.014, curZ);
          w.root.rotation.y = goingPos ? 0 : Math.PI;
        } else {
          const curX = THREE.MathUtils.lerp(w.x0, w.x1, pingpong);
          const curY = w.yFn(curX, w.z);
          w.root.position.set(curX, curY + Math.abs(Math.sin(time * 4.4 + i * 1.3)) * 0.014, w.z);
          w.root.rotation.y = goingPos ? Math.PI * 0.5 : -Math.PI * 0.5;
        }

        // Gentle oiled-paper umbrella bob; in spring sunlight, tilt back slightly like sun parasol
        w.umbrella.rotation.z = -0.12 - springAmount * 0.14 + Math.sin(time * 2.2 + i) * 0.03;
      }

      return { boat1X: b1x, boat2X: b2x };
    },
  };
}
