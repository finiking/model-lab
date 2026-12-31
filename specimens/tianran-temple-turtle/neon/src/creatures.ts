import * as THREE from 'three';
import { CollectibleTurtleId, WORLD } from './types';
import {
  TurtleShellTheme,
  createCopperCoinTexture,
  createKoiTexture,
  createLotusLeafTexture,
  createTurtleCarapaceTextures,
  createTurtleSkinTexture,
} from './textures';

export interface TurtleRig {
  root: THREE.Group;
  neckPivot: THREE.Group;
  headGroup: THREE.Group;
  mouthAnchor: THREE.Object3D;
  limbs: {
    fl: THREE.Group;
    fr: THREE.Group;
    bl: THREE.Group;
    br: THREE.Group;
  };
  tailPivot: THREE.Group;
  babyRig?: TurtleRig;
  sparkleGroup?: THREE.Group;
  animate: (mode: 'swim' | 'bask' | 'kick' | 'bite', time: number, phase: number) => void;
}

export interface PondCreaturesRig {
  group: THREE.Group;
  turtleCount: number;
  koiCount: number;
  update: (time: number, bobberXZ: [number, number], castActive: boolean) => void;
}

interface SharedTurtleAssets {
  carapaceGeo: THREE.BufferGeometry;
  plastronGeo: THREE.BufferGeometry;
  carapaceMats: Record<TurtleShellTheme, THREE.MeshStandardMaterial>;
  plastronMat: THREE.MeshStandardMaterial;
  skinMats: Record<'olive' | 'jade' | 'gold' | 'dark', THREE.MeshStandardMaterial>;
  eyeMat: THREE.MeshStandardMaterial;
  catchlightMat: THREE.MeshBasicMaterial;
  clawMat: THREE.MeshStandardMaterial;
  coinTex: THREE.CanvasTexture;
  lotusTex: THREE.CanvasTexture;
}

let cachedAssets: SharedTurtleAssets | null = null;

/**
 * Builds custom sculpted multi-plate domed turtle carapace geometry with:
 * - Ovoid anatomical planform (slightly wider posteriorly, gentle front nuchal notch)
 * - Raised dorsal vertebral keel & flared marginal skirt
 * - Top-down planar radial UVs matching the hexagonal scute PBR textures cleanly!
 */
function createCarapaceGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1.0, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Longitudinal length along +Z (head) to -Z (tail), width along X
    const lenScale = 1.24;
    const widScale = 0.94;
    const domeH = 0.62;

    // Subtle pear-shaped taper (slightly narrower near front neck opening, fuller mid-rear)
    const pear = 1.0 - z * 0.08;
    // Slight front nuchal notch at +Z rim & flared marginal lip near bottom edge
    const rimFactor = THREE.MathUtils.smoothstep(0.28 - y, 0.0, 0.35);
    const flare = 1.0 + rimFactor * 0.095;
    const nuchalDip = z > 0.72 && Math.abs(x) < 0.32 ? rimFactor * 0.08 : 0.0;

    // Subtle central dorsal ridge + gentle scute dome relief
    const keel = Math.exp(-x * x * 14.0) * Math.max(0, y) * 0.045;
    const nx = x * widScale * pear * flare;
    const nz = (z * lenScale * flare) - nuchalDip;
    const ny = Math.max(-0.04, y * domeH + keel - rimFactor * 0.04);

    pos.setXYZ(i, nx, ny, nz);

    // Planar top-down UVs centered at (0.5, 0.5) so hexagonal vertebral/costal/marginal scutes align perfectly
    const u = 0.5 + (nx / (widScale * 2.15));
    const v = 0.5 + (nz / (lenScale * 2.15));
    uv.setXY(i, THREE.MathUtils.clamp(u, 0.02, 0.98), THREE.MathUtils.clamp(v, 0.02, 0.98));
  }
  geo.computeVertexNormals();
  return geo;
}

function createPlastronGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1.0, 20, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
  geo.scale(0.86, 0.16, 1.12);
  return geo;
}

function getSharedTurtleAssets(): SharedTurtleAssets {
  if (cachedAssets) return cachedAssets;

  const themes: TurtleShellTheme[] = ['pond', 'golden', 'mossy', 'koi', 'xuanwu'];
  const carapaceMats = {} as Record<TurtleShellTheme, THREE.MeshStandardMaterial>;
  for (const th of themes) {
    const tex = createTurtleCarapaceTextures(th);
    const matParams: THREE.MeshStandardMaterialParameters = {
      map: tex.map,
      normalMap: tex.normalMap,
      roughnessMap: tex.roughnessMap,
      emissive: th === 'xuanwu' ? 0xf2bf49 : th === 'golden' ? 0x6b4508 : 0x000000,
      emissiveIntensity: th === 'xuanwu' ? 1.05 : th === 'golden' ? 0.18 : 0.0,
      roughness: th === 'golden' ? 0.24 : 0.32,
      metalness: th === 'golden' ? 0.62 : th === 'koi' ? 0.22 : 0.08,
    };
    if (tex.emissiveMap) {
      matParams.emissiveMap = tex.emissiveMap;
    }
    carapaceMats[th] = new THREE.MeshStandardMaterial(matParams);
  }

  const skinMats = {
    olive: new THREE.MeshStandardMaterial({
      map: createTurtleSkinTexture('#546e42'),
      roughness: 0.48,
      metalness: 0.04,
    }),
    jade: new THREE.MeshStandardMaterial({
      map: createTurtleSkinTexture('#467855'),
      roughness: 0.45,
      metalness: 0.06,
    }),
    gold: new THREE.MeshStandardMaterial({
      map: createTurtleSkinTexture('#827c44'),
      roughness: 0.42,
      metalness: 0.12,
    }),
    dark: new THREE.MeshStandardMaterial({
      map: createTurtleSkinTexture('#324b42'),
      roughness: 0.46,
      metalness: 0.08,
    }),
  };

  cachedAssets = {
    carapaceGeo: createCarapaceGeometry(),
    plastronGeo: createPlastronGeometry(),
    carapaceMats,
    plastronMat: new THREE.MeshStandardMaterial({
      color: 0xdccaa1,
      roughness: 0.54,
      metalness: 0.04,
    }),
    skinMats,
    eyeMat: new THREE.MeshStandardMaterial({
      color: 0x161210,
      roughness: 0.08,
      metalness: 0.2,
    }),
    catchlightMat: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    clawMat: new THREE.MeshStandardMaterial({ color: 0xcab892, roughness: 0.6 }),
    coinTex: createCopperCoinTexture(),
    lotusTex: createLotusLeafTexture(),
  };
  return cachedAssets;
}

/**
 * Constructs an anatomically rich sculpted Living Pond Turtle (许愿池灵龟):
 * +Z = forward (head), -Z = rear (tail), +Y = dorsal dome.
 * Nominal shell length ≈ 0.52m at scale = 1.0 (easily scaled for elders, babies, and hero catches).
 */
export function createSculptedTurtle(options: {
  theme: TurtleShellTheme;
  scale?: number;
  collectibleId?: CollectibleTurtleId;
}): TurtleRig {
  const assets = getSharedTurtleAssets();
  const root = new THREE.Group();
  const baseScale = (options.scale ?? 1.0) * 0.26;
  const body = new THREE.Group();
  body.scale.setScalar(baseScale);
  root.add(body);

  const skinMat =
    options.theme === 'golden'
      ? assets.skinMats.gold
      : options.theme === 'mossy'
        ? assets.skinMats.jade
        : options.theme === 'xuanwu'
          ? assets.skinMats.dark
          : assets.skinMats.olive;

  // 1. Sculpted multi-plate domed carapace + ventral plastron
  const carapace = new THREE.Mesh(assets.carapaceGeo, assets.carapaceMats[options.theme]);
  carapace.castShadow = true;
  carapace.receiveShadow = true;
  body.add(carapace);

  const plastron = new THREE.Mesh(assets.plastronGeo, assets.plastronMat);
  plastron.position.y = -0.02;
  plastron.castShadow = true;
  body.add(plastron);

  // Subtle gold rim trim for golden & fortune turtles
  if (options.theme === 'golden' || options.collectibleId === 4) {
    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.06, 0.055, 8, 28),
      new THREE.MeshStandardMaterial({ color: 0xf2c64b, roughness: 0.24, metalness: 0.85 })
    );
    rimRing.rotation.x = Math.PI * 0.5;
    rimRing.scale.set(0.92, 1.22, 1.0);
    rimRing.position.y = 0.02;
    body.add(rimRing);
  }

  // 2. Articulated tapered scaly neck + expressive turtle head + bright eyes
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.06, 1.04);
  body.add(neckPivot);

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.02, -0.08),
    new THREE.Vector3(0, 0.05, 0.22),
    new THREE.Vector3(0, 0.14, 0.48),
  ]);
  const neckMesh = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 10, 0.18, 10, false), skinMat);
  neckMesh.castShadow = true;
  neckPivot.add(neckMesh);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.16, 0.54);
  neckPivot.add(headGroup);

  // Cranium & slightly tapered snout
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), skinMat);
  skull.scale.set(0.96, 0.84, 1.28);
  skull.castShadow = true;
  headGroup.add(skull);

  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), skinMat);
  snout.scale.set(0.92, 0.72, 1.15);
  snout.position.set(0, -0.03, 0.21);
  headGroup.add(snout);

  // Warm cheek stripes (authentic Chinese pond slider marking)
  const cheekMat = new THREE.MeshStandardMaterial({
    color: options.theme === 'golden' ? 0xf5cc58 : 0xd45a35,
    roughness: 0.42,
  });
  for (const sx of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.065, 0.22), cheekMat);
    stripe.position.set(sx * 0.21, -0.01, -0.02);
    headGroup.add(stripe);

    // Bright glossy dark eyes with crisp white catchlights
    const eyeSocket = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), skinMat);
    eyeSocket.position.set(sx * 0.175, 0.075, 0.14);
    const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), assets.eyeMat);
    eyeBall.position.set(sx * 0.192, 0.08, 0.165);
    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), assets.catchlightMat);
    catchlight.position.set(sx * 0.215, 0.105, 0.205);
    headGroup.add(eyeSocket, eyeBall, catchlight);
  }

  // Exact mouth anchor at the front tip of the turtle's jaws for zero-gap fishing hook attachment!
  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.position.set(0, -0.04, 0.38);
  headGroup.add(mouthAnchor);

  // 3. Four Articulated Webbed Paddling Limbs (Shoulder/Hip + Forelimb + Splayed Webbed Foot + Claws)
  const makeLimb = (side: -1 | 1, isFront: boolean): THREE.Group => {
    const pivot = new THREE.Group();
    if (isFront) {
      pivot.position.set(side * 0.72, -0.02, 0.62);
    } else {
      pivot.position.set(side * 0.68, -0.04, -0.68);
    }

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.42, 9), skinMat);
    upper.rotation.z = side * (Math.PI * 0.5 - 0.22);
    upper.rotation.y = isFront ? -side * 0.32 : side * 0.42;
    upper.position.set(side * 0.20, -0.04, isFront ? 0.09 : -0.10);
    upper.castShadow = true;
    pivot.add(upper);

    // Broad sculpted webbed swimming paddle foot
    const paddle = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), skinMat);
    paddle.scale.set(isFront ? 1.28 : 1.18, 0.28, isFront ? 0.88 : 1.05);
    paddle.position.set(side * 0.46, -0.09, isFront ? 0.22 : -0.26);
    paddle.rotation.y = isFront ? -side * 0.45 : side * 0.38;
    paddle.castShadow = true;
    pivot.add(paddle);

    // 4 tiny carved claws on each webbed foot
    for (let c = 0; c < 4; c++) {
      const a = (c - 1.5) * 0.26;
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.11, 5), assets.clawMat);
      claw.rotation.x = Math.PI * 0.5;
      claw.rotation.z = -side * (0.4 + a);
      claw.position.set(
        side * (0.64 + Math.cos(a) * 0.06),
        -0.1,
        (isFront ? 0.34 : -0.38) + Math.sin(a) * 0.12
      );
      pivot.add(claw);
    }

    body.add(pivot);
    return pivot;
  };

  const limbs = {
    fl: makeLimb(-1, true),
    fr: makeLimb(1, true),
    bl: makeLimb(-1, false),
    br: makeLimb(1, false),
  };

  // 4. Tiny Pointed Scaly Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, -0.03, -1.16);
  const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.48, 8), skinMat);
  tailMesh.rotation.x = -Math.PI * 0.5 + 0.16;
  tailMesh.position.set(0, -0.02, -0.22);
  tailPivot.add(tailMesh);
  body.add(tailPivot);

  // 5. Collectible Hero Species Bespoke Props & Visual Personality!
  let babyRig: TurtleRig | undefined;
  let sparkleGroup: THREE.Group | undefined;

  if (options.collectibleId === 0) {
    // 金甲功德龟: gleaming square-hole ancient gold copper coin nestled proudly atop its carapace!
    const coinMat = new THREE.MeshStandardMaterial({
      map: assets.coinTex,
      color: 0xffe27a,
      roughness: 0.18,
      metalness: 0.88,
      emissive: 0xc98a18,
      emissiveIntensity: 0.32,
    });
    const bigCoin = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.085, 24), coinMat);
    bigCoin.position.set(0, 0.68, -0.02);
    bigCoin.rotation.x = 0.18;
    bigCoin.rotation.z = -0.12;
    bigCoin.castShadow = true;
    body.add(bigCoin);

    sparkleGroup = createSparkleHalo(0xffdf6e, 10, 1.35);
    body.add(sparkleGroup);
  } else if (options.collectibleId === 1) {
    // 摸鱼晒背龟: charming curled miniature lotus-leaf conical hat (荷叶斗笠) on its head + velvety moss tufts!
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 0.22, -0.02);
    hatGroup.rotation.x = -0.14;
    const hatGeo = new THREE.ConeGeometry(0.68, 0.26, 16, 1, true);
    const hp = hatGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < hp.count; i++) {
      const hx = hp.getX(i);
      const hz = hp.getZ(i);
      const ang = Math.atan2(hz, hx);
      const r = Math.hypot(hx, hz);
      if (r > 0.35) {
        hp.setY(i, hp.getY(i) + Math.sin(ang * 5.0) * 0.055);
      }
    }
    hatGeo.computeVertexNormals();
    const hatMat = new THREE.MeshStandardMaterial({
      map: assets.lotusTex,
      color: 0x64a85a,
      roughness: 0.48,
      side: THREE.DoubleSide,
    });
    const hatMesh = new THREE.Mesh(hatGeo, hatMat);
    hatMesh.castShadow = true;
    const hatKnot = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xd4462c, roughness: 0.5 })
    );
    hatKnot.position.y = 0.15;
    hatGroup.add(hatMesh, hatKnot);
    headGroup.add(hatGroup);

    // Velvety emerald moss tufts on carapace
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x5aa34e, roughness: 0.92, flatShading: true });
    for (const [mx, my, mz, mr] of [
      [-0.36, 0.54, -0.25, 0.22],
      [0.32, 0.52, 0.15, 0.19],
      [0.05, 0.58, -0.42, 0.20],
    ]) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(mr, 0), mossMat);
      puff.scale.set(1.2, 0.55, 1.1);
      puff.position.set(mx, my, mz);
      body.add(puff);
    }
  } else if (options.collectibleId === 2) {
    // 锦鲤附体龟: shimmering crimson-gold koi ribbon aura & trailing golden water sparkles!
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: 0xffb83d,
      emissive: 0xe66524,
      emissiveIntensity: 0.55,
      roughness: 0.26,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    for (const sx of [-1, 1]) {
      const finCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.82, 0.28, 0.35),
        new THREE.Vector3(sx * 1.25, 0.42, -0.15),
        new THREE.Vector3(sx * 1.05, 0.22, -0.95),
      ]);
      const ribbon = new THREE.Mesh(new THREE.TubeGeometry(finCurve, 14, 0.055, 6, false), ribbonMat);
      body.add(ribbon);
    }
    sparkleGroup = createSparkleHalo(0xffc954, 12, 1.45);
    body.add(sparkleGroup);
  } else if (options.collectibleId === 3) {
    // 百岁玄武老龟: noble elder with mossy chin beard wisps & glowing golden carapace rune halo!
    const beardMat = new THREE.MeshStandardMaterial({ color: 0x5c9678, roughness: 0.78 });
    for (const sx of [-1, 1]) {
      const wispCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.14, -0.09, 0.16),
        new THREE.Vector3(sx * 0.26, -0.26, 0.08),
        new THREE.Vector3(sx * 0.34, -0.42, -0.06),
      ]);
      const wisp = new THREE.Mesh(new THREE.TubeGeometry(wispCurve, 8, 0.032, 6, false), beardMat);
      headGroup.add(wisp);
    }
    sparkleGroup = createSparkleHalo(0xf3c85c, 10, 1.55);
    body.add(sparkleGroup);
  } else if (options.collectibleId === 4) {
    // 叠罗汉发财龟: adorable sculpted baby turtle riding piggyback on mama turtle's gold-rimmed shell!
    babyRig = createSculptedTurtle({ theme: 'golden', scale: 0.56 });
    babyRig.root.scale.setScalar(1 / baseScale);
    babyRig.root.position.set(0, 0.65, -0.04);
    babyRig.root.rotation.y = 0.16;
    body.add(babyRig.root);

    // Floating tiny golden wishing coins circling mama & baby!
    sparkleGroup = createSparkleHalo(0xffdf6e, 12, 1.5, assets.coinTex);
    body.add(sparkleGroup);
  }

  const animate = (mode: 'swim' | 'bask' | 'kick' | 'bite', time: number, phase: number) => {
    if (mode === 'bask') {
      // Relaxed sunbathing pose: neck stretched gently upward catching sun, limbs comfortably splayed
      neckPivot.rotation.set(-0.22 + Math.sin(time * 0.8 + phase) * 0.05, Math.sin(time * 0.55 + phase) * 0.14, 0);
      headGroup.rotation.set(-0.08, Math.sin(time * 0.6 + phase) * 0.1, 0);
      limbs.fl.rotation.set(0.08, 0.18, 0.12);
      limbs.fr.rotation.set(0.08, -0.18, -0.12);
      limbs.bl.rotation.set(-0.08, -0.25, 0.1);
      limbs.br.rotation.set(-0.08, 0.25, -0.1);
      tailPivot.rotation.y = Math.sin(time * 0.9 + phase) * 0.08;
    } else if (mode === 'swim') {
      // Smooth coordinated alternating breaststroke paddling
      const s = Math.sin(time * 4.2 + phase);
      const c = Math.cos(time * 4.2 + phase);
      neckPivot.rotation.set(-0.06 + Math.sin(time * 1.4 + phase) * 0.08, Math.sin(time * 1.2 + phase) * 0.12, 0);
      headGroup.rotation.set(0.04, 0, 0);
      limbs.fl.rotation.set(c * 0.22, s * 0.58, s * 0.14);
      limbs.fr.rotation.set(-c * 0.22, s * 0.58, -s * 0.14);
      limbs.bl.rotation.set(-c * 0.18, -s * 0.48, -s * 0.12);
      limbs.br.rotation.set(c * 0.18, -s * 0.48, s * 0.12);
      tailPivot.rotation.y = Math.sin(time * 4.5 + phase) * 0.34;
    } else if (mode === 'bite') {
      // Eagerly stretching neck forward & paddling vigorously to tug on the bait!
      const s = Math.sin(time * 9.5 + phase);
      neckPivot.rotation.set(-0.18, Math.sin(time * 7.0) * 0.16, 0);
      headGroup.rotation.set(-0.12, 0, 0);
      limbs.fl.rotation.set(0.28, s * 0.72, s * 0.28);
      limbs.fr.rotation.set(-0.28, -s * 0.72, -s * 0.28);
      limbs.bl.rotation.set(-0.24, -s * 0.65, 0.2);
      limbs.br.rotation.set(0.24, s * 0.65, -0.2);
      tailPivot.rotation.y = Math.sin(time * 11.0) * 0.48;
    } else {
      // Comical mid-air hero hoist: all 4 flippers kicking joyously & head craning!
      const f = time * 13.5 + phase;
      neckPivot.rotation.set(-0.14 + Math.sin(f * 0.35) * 0.1, Math.sin(f * 0.28) * 0.18, 0);
      headGroup.rotation.set(-0.08, Math.cos(f * 0.32) * 0.14, 0);
      limbs.fl.rotation.set(Math.sin(f) * 0.58, 0.22 + Math.cos(f) * 0.55, 0.26 + Math.sin(f) * 0.32);
      limbs.fr.rotation.set(Math.sin(f + Math.PI) * 0.58, -0.22 - Math.cos(f + Math.PI) * 0.55, -0.26 - Math.sin(f + Math.PI) * 0.32);
      limbs.bl.rotation.set(Math.sin(f + 1.4) * 0.52, -0.18 + Math.cos(f + 1.4) * 0.48, 0.22 + Math.sin(f + 1.4) * 0.28);
      limbs.br.rotation.set(Math.sin(f + 4.5) * 0.52, 0.18 - Math.cos(f + 4.5) * 0.48, -0.22 - Math.sin(f + 4.5) * 0.28);
      tailPivot.rotation.y = Math.sin(f * 1.1) * 0.55;
    }

    if (babyRig) {
      babyRig.animate(mode, time, phase + 1.7);
    }
    if (sparkleGroup) {
      sparkleGroup.rotation.y = time * 1.45;
      sparkleGroup.children.forEach((child, idx) => {
        child.position.y = Math.sin(time * 3.1 + idx * 1.2) * 0.24 + 0.35;
      });
    }
  };

  return {
    root,
    neckPivot,
    headGroup,
    mouthAnchor,
    limbs,
    tailPivot,
    babyRig,
    sparkleGroup,
    animate,
  };
}

function createSparkleHalo(colorHex: number, count: number, radius: number, coinTex?: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const mat = coinTex
    ? new THREE.MeshStandardMaterial({
        map: coinTex,
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.85,
      })
    : new THREE.MeshBasicMaterial({ color: colorHex });
  const geo = coinTex ? new THREE.CylinderGeometry(0.14, 0.14, 0.025, 10) : new THREE.OctahedronGeometry(0.085, 0);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const m = new THREE.Mesh(geo, mat);
    m.position.set(Math.cos(a) * radius, 0.35, Math.sin(a) * radius);
    if (coinTex) m.rotation.x = Math.PI * 0.5;
    g.add(m);
  }
  return g;
}

/** Builds an articulated swimming Koi fish with curved fins & undulating tail. */
interface KoiInstance {
  root: THREE.Group;
  tailPivot: THREE.Group;
  midPivot: THREE.Group;
  pathCenter: [number, number];
  rx: number;
  rz: number;
  speed: number;
  phase: number;
  depth: number;
  dir: 1 | -1;
}

function createKoiMesh(variant: 'kohaku' | 'ogon' | 'sanke', scale: number): {
  root: THREE.Group;
  midPivot: THREE.Group;
  tailPivot: THREE.Group;
} {
  const root = new THREE.Group();
  const tex = createKoiTexture(variant);
  const bodyMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.28,
    metalness: variant === 'ogon' ? 0.55 : 0.12,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: variant === 'ogon' ? 0xffe48c : 0xfaf2e4,
    roughness: 0.35,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
  });

  // Sculpted streamlined front torso + glossy eyes
  const front = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 10), bodyMat);
  front.scale.set(0.76, 0.88, 1.85);
  front.position.z = 0.08;
  root.add(front);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x151412, roughness: 0.12 });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), eyeMat);
    eye.position.set(sx * 0.056, 0.022, 0.22);
    root.add(eye);
  }

  // Flowing paired pectoral fins
  const pecGeo = new THREE.PlaneGeometry(0.18, 0.11);
  for (const sx of [-1, 1]) {
    const fin = new THREE.Mesh(pecGeo, finMat);
    fin.position.set(sx * 0.11, -0.04, 0.08);
    fin.rotation.x = Math.PI * 0.5;
    fin.rotation.z = sx * -0.45;
    root.add(fin);
  }

  // Curved dorsal fin
  const dorsal = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.11), finMat);
  dorsal.rotation.y = Math.PI * 0.5;
  dorsal.position.set(0, 0.105, -0.02);
  root.add(dorsal);

  // Seamless articulated tapered rear torso (smooth lathe profile overlapping front joint cleanly!)
  const midPivot = new THREE.Group();
  midPivot.position.set(0, 0, -0.02);
  const rearPts = [
    new THREE.Vector2(0.086, 0.04),
    new THREE.Vector2(0.084, -0.02),
    new THREE.Vector2(0.068, -0.11),
    new THREE.Vector2(0.042, -0.20),
    new THREE.Vector2(0.022, -0.28),
    new THREE.Vector2(0.012, -0.32),
  ];
  const rearGeo = new THREE.LatheGeometry(rearPts, 12);
  rearGeo.rotateX(Math.PI * 0.5);
  rearGeo.scale(0.84, 0.96, 1.0);
  const rear = new THREE.Mesh(rearGeo, bodyMat);
  midPivot.add(rear);
  root.add(midPivot);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.30);
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.quadraticCurveTo(0.09, 0.10, 0.19, 0.11);
  tailShape.quadraticCurveTo(0.13, 0.02, 0.10, 0);
  tailShape.quadraticCurveTo(0.13, -0.02, 0.19, -0.11);
  tailShape.quadraticCurveTo(0.09, -0.10, 0, 0);
  tailShape.closePath();
  const tailGeo = new THREE.ShapeGeometry(tailShape, 8);
  tailGeo.rotateY(Math.PI * 0.5);
  const tailMesh = new THREE.Mesh(tailGeo, finMat);
  tailPivot.add(tailMesh);
  midPivot.add(tailPivot);

  root.scale.setScalar(scale);
  return { root, midPivot, tailPivot };
}

/**
 * Builds the complete living ecosystem inside the Emerald Wishing Pond:
 * - 12 sculpted pond turtles:
 *   - 3 stacked sunbathing turtles (石上叠龟晒背) on the hero mossy rock at (3.72, 1.62)
 *   - 2 basking turtles on the north bridge mossy stone at (-0.35, 0.88)
 *   - 7 active swimming, breathing & bobber-nibbling pond turtles!
 * - 16 articulated swimming Koi (Kohaku, Ogon, Sanke) weaving smoothly through the water!
 */
export function buildPondCreatures(): PondCreaturesRig {
  const group = new THREE.Group();

  const baskingTurtles: Array<{ rig: TurtleRig; phase: number }> = [];
  const swimmingTurtles: Array<{
    rig: TurtleRig;
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
    baseY: number;
    curiousBobber: boolean;
    breather: boolean;
  }> = [];

  // 1. HERO 3-TIER SUNBATHING STACKED TURTLES (石上叠龟晒背) on Mossy Boulder (3.72, 1.62, topY = 0.24)
  const stackBottom = createSculptedTurtle({ theme: 'pond', scale: 1.38 });
  stackBottom.root.position.set(3.72, 0.26, 1.62);
  stackBottom.root.rotation.y = 0.42;
  group.add(stackBottom.root);
  baskingTurtles.push({ rig: stackBottom, phase: 0.2 });

  const stackMid = createSculptedTurtle({ theme: 'mossy', scale: 1.04 });
  stackMid.root.position.set(3.70, 0.50, 1.60);
  stackMid.root.rotation.y = 0.88;
  group.add(stackMid.root);
  baskingTurtles.push({ rig: stackMid, phase: 1.6 });

  const stackBaby = createSculptedTurtle({ theme: 'golden', scale: 0.68 });
  stackBaby.root.position.set(3.69, 0.68, 1.61);
  stackBaby.root.rotation.y = 0.12;
  group.add(stackBaby.root);
  baskingTurtles.push({ rig: stackBaby, phase: 3.1 });

  // 2. Two additional sunbathing turtles on secondary north boulder (-0.35, 0.88, topY = 0.18)
  const bask4 = createSculptedTurtle({ theme: 'pond', scale: 1.15 });
  bask4.root.position.set(-0.46, 0.20, 0.92);
  bask4.root.rotation.y = 0.85;
  group.add(bask4.root);
  baskingTurtles.push({ rig: bask4, phase: 2.3 });

  const bask5 = createSculptedTurtle({ theme: 'mossy', scale: 0.85 });
  bask5.root.position.set(-0.18, 0.20, 0.78);
  bask5.root.rotation.y = -0.35;
  group.add(bask5.root);
  baskingTurtles.push({ rig: bask5, phase: 4.1 });

  // 3. Seven Active Swimming, Surfacing & Curious Bobber-Nibbling Turtles!
  const swimSpecs: Array<{
    theme: TurtleShellTheme;
    scale: number;
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
    baseY: number;
    curiousBobber: boolean;
    breather: boolean;
  }> = [
    // Two curious turtles orbiting right around the floating red-white bobber from Frame 0!
    { theme: 'pond', scale: 1.18, cx: WORLD.BOBBER_IDLE_X, cz: WORLD.BOBBER_IDLE_Z, rx: 0.82, rz: 0.72, speed: 0.42, phase: 0.4, baseY: -0.14, curiousBobber: true, breather: false },
    { theme: 'golden', scale: 1.05, cx: WORLD.BOBBER_IDLE_X, cz: WORLD.BOBBER_IDLE_Z, rx: 1.12, rz: 0.95, speed: -0.36, phase: 3.5, baseY: -0.22, curiousBobber: true, breather: true },
    // Open-pond & lotus-basin swimming turtles (also visible in View 3 PondMacro!)
    { theme: 'mossy', scale: 1.12, cx: 2.25, cz: 2.75, rx: 1.45, rz: 1.05, speed: 0.32, phase: 1.2, baseY: -0.26, curiousBobber: false, breather: true },
    { theme: 'pond', scale: 1.08, cx: 4.15, cz: 3.45, rx: 1.15, rz: 1.15, speed: -0.28, phase: 2.7, baseY: -0.16, curiousBobber: false, breather: false },
    { theme: 'koi', scale: 1.02, cx: 0.25, cz: 5.55, rx: 1.85, rz: 1.15, speed: 0.26, phase: 4.4, baseY: -0.34, curiousBobber: false, breather: false },
    // Turtle gliding gracefully right underneath the arched carved stone bridge!
    { theme: 'xuanwu', scale: 1.22, cx: -3.55, cz: 4.15, rx: 2.15, rz: 1.85, speed: 0.22, phase: 5.2, baseY: -0.45, curiousBobber: false, breather: false },
    { theme: 'pond', scale: 0.96, cx: -1.45, cz: 2.85, rx: 1.35, rz: 1.25, speed: -0.34, phase: 0.9, baseY: -0.19, curiousBobber: false, breather: true },
  ];

  for (const sp of swimSpecs) {
    const rig = createSculptedTurtle({ theme: sp.theme, scale: sp.scale });
    group.add(rig.root);
    swimmingTurtles.push({ rig, ...sp });
  }

  // 4. Sixteen Articulated Swimming Koi (锦鲤) weaving smoothly through the emerald water!
  const koiList: KoiInstance[] = [];
  const koiVariants: Array<'kohaku' | 'ogon' | 'sanke'> = ['kohaku', 'ogon', 'sanke'];
  const koiPaths: Array<[number, number, number, number, number, number, 1 | -1]> = [
    [2.1, 3.0, 2.2, 1.4, 0.44, -0.42, 1],
    [2.3, 2.8, 1.8, 1.1, 0.52, -0.28, -1],
    [3.4, 3.5, 1.6, 1.3, 0.48, -0.35, 1],
    [1.2, 4.6, 2.5, 1.6, 0.40, -0.52, -1],
    [0.0, 3.8, 3.8, 2.1, 0.34, -0.62, 1],
    [-1.2, 4.4, 3.4, 1.9, 0.38, -0.48, -1],
    [-3.6, 4.1, 2.6, 2.4, 0.36, -0.58, 1],
    [-4.8, 3.2, 1.5, 1.8, 0.45, -0.36, -1],
    [4.4, 5.2, 1.5, 1.4, 0.42, -0.44, 1],
    [1.8, 2.2, 1.3, 0.9, 0.55, -0.24, 1],
    [3.1, 2.6, 1.2, 0.85, 0.50, -0.26, -1],
    [-0.5, 5.8, 2.4, 1.2, 0.46, -0.38, 1],
    [2.8, 5.6, 2.1, 1.3, 0.41, -0.50, -1],
    [-2.4, 2.6, 2.2, 1.4, 0.39, -0.46, 1],
    [0.6, 2.4, 1.9, 1.2, 0.47, -0.32, -1],
    [4.6, 3.0, 1.3, 1.1, 0.49, -0.30, 1],
  ];

  koiPaths.forEach((kp, idx) => {
    const variant = koiVariants[idx % koiVariants.length];
    const scale = 0.85 + (idx % 4) * 0.14;
    const koi = createKoiMesh(variant, scale);
    group.add(koi.root);
    koiList.push({
      ...koi,
      pathCenter: [kp[0], kp[1]],
      rx: kp[2],
      rz: kp[3],
      speed: kp[4],
      phase: idx * 1.17,
      depth: kp[5],
      dir: kp[6],
    });
  });

  const turtleCount = baskingTurtles.length + swimmingTurtles.length; // 5 + 7 = 12 living pond turtles
  const koiCount = koiList.length; // 16 swimming koi

  const update = (time: number, bobberXZ: [number, number], castActive: boolean) => {
    // Animate basking turtles gently
    for (const bt of baskingTurtles) {
      bt.rig.animate('bask', time, bt.phase);
    }

    // Animate swimming & surfacing turtles smoothly along their paths
    for (const st of swimmingTurtles) {
      const a = time * st.speed + st.phase;
      const cx = st.curiousBobber && !castActive ? bobberXZ[0] : st.cx;
      const cz = st.curiousBobber && !castActive ? bobberXZ[1] : st.cz;
      // Gentle figure-8 modulation for natural organic swimming
      const x = cx + Math.cos(a) * st.rx;
      const z = cz + Math.sin(a) * st.rz + Math.sin(a * 2.0) * 0.16;
      const dx = -Math.sin(a) * st.rx * st.speed;
      const dz = (Math.cos(a) * st.rz + 2.0 * Math.cos(a * 2.0) * 0.16) * st.speed;

      // Periodically surface to poke head above the emerald water & breathe!
      let y = st.baseY + Math.sin(time * 1.2 + st.phase) * 0.05;
      let pitch = 0;
      if (st.breather) {
        const surfWave = Math.sin(time * 0.55 + st.phase);
        if (surfWave > 0.45) {
          const lift = (surfWave - 0.45) / 0.55;
          y = THREE.MathUtils.lerp(st.baseY, -0.02, lift);
          pitch = -0.22 * lift;
        }
      }

      st.rig.root.position.set(x, y, z);
      st.rig.root.rotation.set(pitch, Math.atan2(dx, dz), Math.sin(time * 2.0 + st.phase) * 0.04);
      st.rig.animate('swim', time, st.phase);
    }

    // Animate articulated Koi with graceful S-body undulation
    for (const koi of koiList) {
      const a = time * koi.speed * koi.dir + koi.phase;
      const x = koi.pathCenter[0] + Math.cos(a) * koi.rx;
      const z = koi.pathCenter[1] + Math.sin(a) * koi.rz;
      const dx = -Math.sin(a) * koi.rx * koi.speed * koi.dir;
      const dz = Math.cos(a) * koi.rz * koi.speed * koi.dir;
      const y = koi.depth + Math.sin(time * 1.5 + koi.phase) * 0.06;

      koi.root.position.set(x, y, z);
      koi.root.rotation.set(0, Math.atan2(dx, dz), 0);

      const wag = Math.sin(time * 7.2 + koi.phase);
      koi.midPivot.rotation.y = wag * 0.24;
      koi.tailPivot.rotation.y = Math.sin(time * 7.2 + koi.phase - 0.85) * 0.42;
    }
  };

  update(0, [WORLD.BOBBER_IDLE_X, WORLD.BOBBER_IDLE_Z], false);

  return {
    group,
    turtleCount,
    koiCount,
    update,
  };
}
