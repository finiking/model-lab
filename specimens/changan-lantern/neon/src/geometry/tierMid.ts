import * as THREE from 'three';
import type { TextureBundle } from '../textures';
import { buildDougongCluster, buildGableHipTangRoof, type SharedTangMaterials } from './tangRoof';
import { TOWER_CENTER_X, TOWER_CENTER_Z } from './tierTop';

export interface TierMidSystem {
  group: THREE.Group;
  snowMeshes: THREE.Mesh[];
  waterUniforms: Record<string, THREE.IUniform>;
  update: (
    time: number,
    dt: number,
    shaftAngle: number,
    weather: 'lantern' | 'day' | 'snow',
    festivalFactor: number
  ) => void;
}

const CANAL_Z_MIN = 2.6;
const CANAL_Z_MAX = 7.4;
const CANAL_CENTER_Z = 5.0;
const WATER_Y = -0.24;
const BANK_TOP_Y = 0.55;

/** Custom GLSL Qujiang Canal Shimmering Dark-Jade Water Shader (Chrome Metal NaN-safe) */
function createQujiangWaterMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: Record<string, THREE.IUniform>;
} {
  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uWeather: { value: 0 }, // 0=lantern night, 1=tang day, 2=imperial snow
    uBoat0: { value: new THREE.Vector3(-4.2, 0, 4.18) },
    uBoat1: { value: new THREE.Vector3(4.5, 0, 5.82) },
    uFestival: { value: 0 },
  };

  const vertexShader = /* glsl */ `
    uniform float uTime;
    varying vec3 vWorldPos;
    varying vec2 vUv;
    varying float vWaveH;

    void main() {
      vUv = uv;
      vec3 p = position;
      float w1 = sin(p.x * 2.1 - uTime * 1.45 + p.z * 1.3) * 0.018;
      float w2 = cos(p.x * 3.8 + uTime * 1.9 - p.z * 2.9) * 0.011;
      float w3 = sin((p.x + p.z) * 5.6 - uTime * 2.4) * 0.006;
      p.y += w1 + w2 + w3;
      vWaveH = w1 + w2 + w3;
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const fragmentShader = /* glsl */ `
    uniform float uTime;
    uniform float uWeather;
    uniform vec3 uBoat0;
    uniform vec3 uBoat1;
    uniform float uFestival;

    varying vec3 vWorldPos;
    varying vec2 vUv;
    varying float vWaveH;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float waveNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float boatWake(vec2 pos, vec2 boatPos, float dirX) {
      vec2 rel = pos - boatPos;
      // Behind boat along -dirX
      float behind = -rel.x * dirX;
      if (behind < -1.1 || behind > 5.8) return 0.0;
      float spread = 0.42 + max(behind, 0.0) * 0.24;
      float distFromV = abs(abs(rel.y) - spread * 0.62);
      float vLine = exp(-pow(max(distFromV, 1e-5) * 4.2, 2.0));
      float ripple = 0.5 + 0.5 * sin(behind * 10.5 - uTime * 6.5);
      float fade = smoothstep(-0.8, 0.4, behind) * (1.0 - smoothstep(1.8, 5.6, behind));
      return vLine * ripple * fade;
    }

    void main() {
      vec2 wp = vWorldPos.xz;

      // Multi-octave canal ripples
      float n1 = waveNoise(wp * 2.4 + vec2(-uTime * 0.55, uTime * 0.22));
      float n2 = waveNoise(wp * 5.8 + vec2(-uTime * 0.92, -uTime * 0.48));
      float n3 = waveNoise(wp * 11.2 + vec2(uTime * 0.4, uTime * 1.1));
      float ripple = (n1 * 0.5 + n2 * 0.35 + n3 * 0.15) - 0.5;

      vec3 N = normalize(vec3(ripple * 0.48, 1.0, (n2 - n1) * 0.52));
      vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
      float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 1e-5), 3.0);

      // Base dark-jade Qujiang canal palette per climate
      vec3 nightDeep = vec3(0.025, 0.075, 0.088);
      vec3 nightSky  = vec3(0.08, 0.14, 0.24);
      vec3 dayDeep   = vec3(0.045, 0.19, 0.21);
      vec3 daySky    = vec3(0.32, 0.58, 0.72);
      vec3 snowDeep  = vec3(0.038, 0.095, 0.125);
      vec3 snowSky   = vec3(0.18, 0.25, 0.36);

      float isDay = 1.0 - smoothstep(0.0, 0.5, abs(uWeather - 1.0));
      float isSnow = smoothstep(1.5, 2.0, uWeather);

      vec3 baseCol = mix(nightDeep, dayDeep, isDay);
      baseCol = mix(baseCol, snowDeep, isSnow);
      vec3 skyRef = mix(nightSky, daySky, isDay);
      skyRef = mix(skyRef, snowSky, isSnow);

      vec3 col = mix(baseCol, skyRef, fresnel * 0.52);

      // Shimmering crimson-and-gold reflection of the Giant Lantern Tower centered at X=0!
      float shimmerX = wp.x + ripple * 2.2;
      float towerCore = exp(-pow(max(abs(shimmerX) * 0.36, 1e-5), 2.0));
      float towerBroad = exp(-pow(max(abs(shimmerX) * 0.16, 1e-5), 2.0));
      float shimmerBand = 0.55 + 0.45 * sin(wp.y * 8.5 + ripple * 14.0 - uTime * 3.1);
      float nightGain = mix(1.0, 0.28, isDay) * (1.0 + uFestival * 0.22);

      vec3 lanternGold = vec3(0.95, 0.58, 0.18);
      vec3 lanternCrimson = vec3(0.76, 0.20, 0.12);
      col += lanternGold * towerCore * shimmerBand * 0.58 * nightGain;
      col += lanternCrimson * towerBroad * (0.45 + 0.55 * n2) * 0.32 * nightGain;

      // Bank-side lantern reflections along North (Z=2.6) and South (Z=7.4) quays
      float bankDist = min(abs(wp.y - 2.65), abs(wp.y - 7.35));
      float bankGlow = exp(-pow(max(bankDist * 1.15, 1e-5), 1.6));
      float bankLanternPattern = 0.5 + 0.5 * sin(wp.x * 2.3 + ripple * 6.0);
      col += vec3(0.92, 0.44, 0.16) * bankGlow * bankLanternPattern * 0.34 * nightGain;

      // Warm underside reflection under Stone Arch Bridge at X = 0
      float bridgeShadow = exp(-pow(max(abs(wp.x) * 0.85, 1e-5), 2.2));
      col *= (1.0 - bridgeShadow * 0.38);
      col += vec3(0.86, 0.50, 0.18) * bridgeShadow * 0.16 * nightGain;

      // Dynamic wake ripples & glowing boat reflections behind both pleasure boats
      float wake0 = boatWake(wp, uBoat0.xz, 1.0);
      float wake1 = boatWake(wp, uBoat1.xz, -1.0);
      float totalWake = clamp(wake0 + wake1, 0.0, 1.0);
      vec3 wakeColor = mix(vec3(0.95, 0.72, 0.36), vec3(0.86, 0.93, 0.96), isDay);
      col += wakeColor * totalWake * (0.36 + 0.18 * uFestival);

      // Subtle warm glow pool directly around each painted boat
      float bGlow0 = exp(-pow(max(length((wp - uBoat0.xz) * vec2(0.55, 1.15)), 1e-5), 2.0));
      float bGlow1 = exp(-pow(max(length((wp - uBoat1.xz) * vec2(0.55, 1.15)), 1e-5), 2.0));
      col += vec3(0.95, 0.52, 0.18) * (bGlow0 + bGlow1) * 0.38 * nightGain;

      // Sun/moon specular sparkle glints
      vec3 L = normalize(mix(vec3(-0.35, 0.72, -0.58), vec3(0.58, 0.65, 0.42), isDay));
      vec3 H = normalize(L + V);
      float spec = pow(max(dot(N, H), 1e-5), 52.0);
      col += mix(vec3(0.85, 0.88, 0.98), vec3(1.0, 0.92, 0.74), isDay) * spec * mix(0.45, 0.88, isDay);

      // Subtle shoreline wet edge darkening
      float edgeAO = smoothstep(0.0, 0.35, bankDist);
      col *= mix(0.68, 1.0, edgeAO);

      gl_FragColor = vec4(col, 0.95);
    }
  `;

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: true,
  });

  return { material, uniforms };
}

/** Build a finely proportioned miniature Tang dynasty festival pedestrian (汉服仕女/文士) */
function createTangPedestrian(
  robeHex: number,
  sashHex: number,
  hasLantern: boolean,
  hasFan: boolean,
  mats: SharedTangMaterials
): THREE.Group {
  const g = new THREE.Group();
  const robeMat = new THREE.MeshStandardMaterial({ color: robeHex, roughness: 0.72 });
  const sashMat = new THREE.MeshStandardMaterial({ color: sashHex, roughness: 0.68 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xebd0b6, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1b1718, roughness: 0.55 });

  // Flowing Tang Ruqun skirt / long robe
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.21, 0.64, 8), robeMat);
  skirt.position.y = 0.32;
  skirt.castShadow = true;
  g.add(skirt);

  // Upper bodice + wide sleeves
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.12, 0.32, 8), sashMat);
  torso.position.y = 0.76;
  g.add(torso);

  // Wide draped Tang silk sleeves
  for (const sx of [-1, 1]) {
    const sleeve = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.26, 6), robeMat);
    sleeve.position.set(sx * 0.13, 0.74, 0.03);
    sleeve.rotation.z = sx * 0.42;
    g.add(sleeve);
  }

  // Head + High Tang Chignon (高髻)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 10), skinMat);
  head.position.y = 1.00;
  g.add(head);

  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 8), hairMat);
  bun.position.set(0, 1.07, -0.02);
  g.add(bun);

  // Optional glowing hand lantern on thin bamboo stick
  if (hasLantern) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 4), mats.goldBronze);
    stick.position.set(0.22, 0.86, 0.16);
    stick.rotation.x = 0.55;
    g.add(stick);

    const miniLantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 8, 8),
      mats.lanternSilkAmber
    );
    miniLantern.position.set(0.22, 0.82, 0.31);
    g.add(miniLantern);
  }

  // Optional round painted Tang silk fan (团扇)
  if (hasFan) {
    const fan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.10, 0.10, 0.015, 12),
      new THREE.MeshStandardMaterial({ color: 0xf4e4c4, roughness: 0.65 })
    );
    fan.rotation.x = Math.PI / 2;
    fan.position.set(-0.18, 0.84, 0.14);
    g.add(fan);
  }

  return g;
}

/** Build a richly detailed painted Tang pleasure boat (画舫) — height <= 1.42m above water so it clears the stone arch! */
function createPaintedTangBoat(
  mats: SharedTangMaterials,
  curtainMat: THREE.MeshStandardMaterial,
  snowMeshes: THREE.Mesh[]
): THREE.Group {
  const boat = new THREE.Group();

  // Upturned dark-lacquer wooden hull oriented along X (prow at +X)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-1.68, 0.24);
  hullShape.quadraticCurveTo(-1.45, -0.14, -1.05, -0.16);
  hullShape.lineTo(1.05, -0.16);
  hullShape.quadraticCurveTo(1.48, -0.14, 1.72, 0.28);
  hullShape.lineTo(1.42, 0.22);
  hullShape.lineTo(-1.38, 0.20);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.96,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  hullGeo.translate(0, 0, -0.48);
  const hull = new THREE.Mesh(hullGeo, mats.darkTimber);
  hull.castShadow = true;
  boat.add(hull);

  // Crimson & gilded hull gunwale trim rails
  for (const sz of [-0.48, 0.48]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.07, 0.06), mats.crimsonWood);
    trim.position.set(0, 0.25, sz);
    boat.add(trim);
    const goldRail = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.03, 0.07), mats.goldBronze);
    goldRail.position.set(0, 0.29, sz);
    boat.add(goldRail);
  }

  // Gilded Phoenix/Dragon Prow Ornament (+X bow)
  const prowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.58, 0.25, 0),
    new THREE.Vector3(1.86, 0.44, 0),
    new THREE.Vector3(1.76, 0.62, 0),
  ]);
  const prow = new THREE.Mesh(new THREE.TubeGeometry(prowCurve, 8, 0.055, 6, false), mats.goldBronze);
  boat.add(prow);

  // Vermilion Open-Frame Pavilion Cabin (Y = 0.22 .. 0.98)
  for (const sx of [-0.78, 0, 0.78]) {
    for (const sz of [-0.41, 0.41]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.76, 6), mats.crimsonWood);
      p.position.set(sx, 0.60, sz);
      boat.add(p);
    }
  }

  // Glowing translucent warm silk cabin curtains (纱幔)
  const cabinGlow = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.56, 0.72), curtainMat);
  cabinGlow.position.set(0, 0.58, 0);
  boat.add(cabinGlow);

  // Sweeping upturned dark-tile boat cabin roof (apex at Y = 1.38 — clears bridge underside at Y = 1.68!)
  const boatRoof = buildGableHipTangRoof(
    { width: 2.18, depth: 1.24, height: 0.42, upturn: 0.14, tileCols: 9 },
    mats
  );
  boatRoof.group.position.set(0, 0.96, 0);
  boat.add(boatRoof.group);
  snowMeshes.push(...boatRoof.snowMeshes);

  // 4 Hanging Crimson Silk Lanterns under boat eaves + bow lantern
  for (const sx of [-0.92, 0.92]) {
    for (const sz of [-0.52, 0.52]) {
      const lan = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 8, 8),
        mats.lanternSilkRed
      );
      lan.position.set(sx, 0.84, sz);
      boat.add(lan);
    }
  }
  const bowLantern = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), mats.lanternSilkAmber);
  bowLantern.position.set(1.76, 0.50, 0);
  boat.add(bowLantern);

  // Boatman at stern (-X) with bamboo punting pole
  const boatman = createTangPedestrian(0x284359, 0x7b5634, false, false, mats);
  boatman.scale.setScalar(0.68);
  boatman.position.set(-1.18, 0.20, 0);
  boat.add(boatman);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.55, 5), mats.goldBronze);
  pole.position.set(-1.26, 0.44, 0.24);
  pole.rotation.z = 0.55;
  pole.rotation.x = 0.28;
  boat.add(pole);

  return boat;
}

/** Build a sculpted botanical Tang Tree (Weeping Willow or Blooming Plum — ZERO low-poly blobs!) */
function createTangTree(
  kind: 'willow' | 'plum',
  textures: TextureBundle,
  mats: SharedTangMaterials,
  snowMeshes: THREE.Mesh[],
  seedStart: number
): THREE.Group {
  const g = new THREE.Group();
  let s = seedStart;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const barkMat = new THREE.MeshStandardMaterial({
    color: kind === 'plum' ? 0x2d1f1b : 0x3b2d22,
    roughness: 0.9,
  });

  // Sculpted twisted trunk curving gracefully
  const h = kind === 'willow' ? 3.2 : 2.6;
  const leanX = (rand() - 0.5) * 0.9;
  const leanZ = kind === 'willow' ? 0.55 : (rand() - 0.5) * 0.7;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.35, h * 0.38, leanZ * 0.28),
    new THREE.Vector3(leanX * 0.78, h * 0.74, leanZ * 0.65),
    new THREE.Vector3(leanX, h, leanZ),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 10, 0.14, 7, false), barkMat);
  trunk.castShadow = true;
  g.add(trunk);

  // 4-5 gnarled spreading boughs + alpha-cutout painted botanical leaf/blossom cards
  const leafMat = new THREE.MeshStandardMaterial({
    map: kind === 'willow' ? textures.willowFrondMap : textures.plumBlossomMap,
    alphaTest: 0.32,
    transparent: false,
    side: THREE.DoubleSide,
    roughness: 0.74,
    emissive: new THREE.Color(kind === 'plum' ? '#3d151d' : '#102418'),
    emissiveIntensity: 0.18,
  });

  const branchCount = kind === 'willow' ? 4 : 6;
  const cardGeo =
    kind === 'willow'
      ? new THREE.PlaneGeometry(0.92, 1.56)
      : new THREE.PlaneGeometry(1.18, 1.08);

  for (let b = 0; b < branchCount; b++) {
    const a = (b / branchCount) * Math.PI * 2 + rand() * 0.5;
    const reach = (kind === 'willow' ? 1.35 : 1.15) + rand() * 0.65;
    const startPt = trunkCurve.getPoint(0.55 + rand() * 0.42);
    const midPt = startPt
      .clone()
      .add(new THREE.Vector3(Math.cos(a) * reach * 0.55, 0.45 + rand() * 0.35, Math.sin(a) * reach * 0.55));
    const endPt = startPt
      .clone()
      .add(new THREE.Vector3(Math.cos(a) * reach, 0.35 + rand() * 0.5, Math.sin(a) * reach));

    const boughCurve = new THREE.CatmullRomCurve3([startPt, midPt, endPt]);
    const bough = new THREE.Mesh(new THREE.TubeGeometry(boughCurve, 7, 0.055, 5, false), barkMat);
    bough.castShadow = true;
    g.add(bough);

    // Crossed alpha-cutout botanical cards clustered naturally along each bough
    const cardsPerBough = kind === 'willow' ? 3 : 5;
    for (let c = 0; c < cardsPerBough; c++) {
      const pt = boughCurve.getPoint(0.45 + (c / cardsPerBough) * 0.55);
      const card = new THREE.Mesh(cardGeo, leafMat);
      if (kind === 'willow') {
        // Airy cascading willow tendrils fanning organically downward (never a boxy hedge!)
        card.position.set(
          pt.x + (rand() - 0.5) * 0.42,
          pt.y - 0.58 + (rand() - 0.5) * 0.18,
          pt.z + (rand() - 0.5) * 0.42
        );
        card.rotation.y = a + (c - 1) * 0.85 + rand() * 0.4;
        card.rotation.z = (rand() - 0.5) * 0.22;
      } else {
        // Layered criss-cross Tang plum blossom sprays!
        card.position.set(
          pt.x + (rand() - 0.5) * 0.52,
          pt.y + 0.12 + (rand() - 0.5) * 0.38,
          pt.z + (rand() - 0.5) * 0.52
        );
        card.rotation.set((rand() - 0.5) * 0.65, rand() * Math.PI, (rand() - 0.5) * 0.55);
      }
      g.add(card);
    }

    // Soft snow dusting along top of bough in Snow mode
    const snowDot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 5), mats.snowMat);
    snowDot.scale.set(1.4, 0.35, 1.2);
    snowDot.position.copy(endPt).add(new THREE.Vector3(0, 0.18, 0));
    snowDot.visible = false;
    g.add(snowDot);
    snowMeshes.push(snowDot);
  }

  return g;
}

/** Build a Two-Story High Tang Market Pavilion (东西市酒楼与茶肆) with real 3D recessed interior & calligraphy banners */
function buildTangMarketPavilion(
  opts: {
    width: number;
    depth: number;
    bannerLeft: THREE.CanvasTexture;
    bannerRight: THREE.CanvasTexture;
    pennantTex: THREE.CanvasTexture;
    latticeMat: THREE.MeshStandardMaterial;
    plasterMat: THREE.MeshStandardMaterial;
  },
  mats: SharedTangMaterials,
  snowMeshes: THREE.Mesh[],
  swayingPennants: THREE.Object3D[]
): THREE.Group {
  const { width, depth, bannerLeft, bannerRight, pennantTex, latticeMat, plasterMat } = opts;
  const g = new THREE.Group();

  const h1 = 2.05;
  const h2 = 1.65;

  // Dressed stone foundation plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.32, 0.24, depth + 0.32),
    new THREE.MeshStandardMaterial({ color: 0x5c626a, roughness: 0.86 })
  );
  plinth.position.y = 0.12;
  plinth.receiveShadow = true;
  g.add(plinth);

  // GROUND FLOOR: Real 3D recessed open timber arcade (NOT flat textured box!)
  // Recessed glowing inner tavern wall (set back 0.45m from front columns!)
  const innerWall = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.55, h1 - 0.1, depth - 0.85),
    plasterMat
  );
  innerWall.position.set(0, 0.24 + (h1 - 0.1) * 0.5, -0.22);
  g.add(innerWall);

  // Glowing carved lattice windows & open shop doorway recessed inside front arcade
  const frontZ = depth * 0.5 - 0.62;
  const winW = (width - 1.1) / 3;
  for (let i = -1; i <= 1; i++) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(winW * 0.86, h1 * 0.68), latticeMat);
    win.position.set(i * (winW + 0.08), 0.24 + h1 * 0.46, frontZ);
    g.add(win);
  }
  // Warm timber market counter & glowing miniature lantern display inside front arcade!
  const counter = new THREE.Mesh(new THREE.BoxGeometry(width - 1.0, 0.52, 0.34), mats.darkTimber);
  counter.position.set(0, 0.50, depth * 0.5 - 0.36);
  g.add(counter);

  // Exterior Ground-Floor Crimson Columns (4 front + 4 back)
  for (let i = 0; i < 4; i++) {
    const x = THREE.MathUtils.lerp(-width * 0.46, width * 0.46, i / 3);
    for (const z of [-depth * 0.44, depth * 0.44]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, h1, 8), mats.crimsonWood);
      col.position.set(x, 0.24 + h1 * 0.5, z);
      col.castShadow = true;
      g.add(col);
    }
  }

  // First-floor overhanging timber eave skirt + 2nd-floor balcony
  const eave1 = buildGableHipTangRoof(
    { width: width + 0.95, depth: depth + 0.95, height: 0.46, upturn: 0.14, tileCols: 12 },
    mats
  );
  eave1.group.position.y = 0.24 + h1 - 0.08;
  g.add(eave1.group);
  snowMeshes.push(...eave1.snowMeshes);

  // SECOND FLOOR GALLERY (with recessed crimson lattice & glowing interior)
  const y2 = 0.24 + h1 + 0.26;
  const w2 = width * 0.84;
  const d2 = depth * 0.78;

  const upperCore = new THREE.Mesh(new THREE.BoxGeometry(w2 - 0.24, h2, d2 - 0.24), plasterMat);
  upperCore.position.y = y2 + h2 * 0.5;
  g.add(upperCore);

  // 2nd floor front & side glowing carved lattice windows
  const upperFrontWin = new THREE.Mesh(new THREE.PlaneGeometry(w2 * 0.78, h2 * 0.66), latticeMat);
  upperFrontWin.position.set(0, y2 + h2 * 0.52, d2 * 0.5 - 0.10);
  g.add(upperFrontWin);

  for (const sx of [-1, 1]) {
    const sideWin = new THREE.Mesh(new THREE.PlaneGeometry(d2 * 0.62, h2 * 0.64), latticeMat);
    sideWin.position.set(sx * (w2 * 0.5 - 0.10), y2 + h2 * 0.52, 0);
    sideWin.rotation.y = (sx * Math.PI) / 2;
    g.add(sideWin);
  }

  // 2nd floor exterior crimson columns & carved balcony railing
  for (let i = 0; i < 4; i++) {
    const x = THREE.MathUtils.lerp(-w2 * 0.48, w2 * 0.48, i / 3);
    for (const z of [-d2 * 0.48, d2 * 0.48]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.085, h2, 8), mats.crimsonWood);
      col.position.set(x, y2 + h2 * 0.5, z);
      g.add(col);
      if (z > 0) {
        const dg = buildDougongCluster(mats, 0.55);
        dg.position.set(x, y2 + h2 - 0.08, z);
        g.add(dg);
      }
    }
  }

  // Balcony front balustrade
  const balRail = new THREE.Mesh(new THREE.BoxGeometry(w2 + 0.36, 0.07, 0.07), mats.crimsonWood);
  balRail.position.set(0, y2 + 0.42, d2 * 0.5 + 0.26);
  g.add(balRail);
  for (let k = 0; k <= 6; k++) {
    const bx = THREE.MathUtils.lerp(-w2 * 0.5 - 0.15, w2 * 0.5 + 0.15, k / 6);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.06), mats.crimsonWood);
    post.position.set(bx, y2 + 0.22, d2 * 0.5 + 0.26);
    g.add(post);
  }

  // Crowning High-Tang Hip-and-Gable Roof (歇山顶) with 3D instanced ceramic tiles!
  const topRoof = buildGableHipTangRoof(
    { width: w2 + 1.25, depth: d2 + 1.18, height: 1.05, upturn: 0.26, tileCols: 13 },
    mats
  );
  topRoof.group.position.y = y2 + h2 - 0.05;
  g.add(topRoof.group);
  snowMeshes.push(...topRoof.snowMeshes);

  // CRISP VERTICAL TANG CALLIGRAPHY SHOP SIGNBOARDS (长安酒肆 / 胡姬酒家 / 上元灯市 / 平康茶坊)
  const makeSign = (tex: THREE.CanvasTexture, xPos: number) => {
    const signMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color('#c88234'),
      emissiveIntensity: 0.32,
      roughness: 0.48,
    });
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.28, 0.06), signMat);
    board.position.set(xPos, 0.24 + h1 * 0.64, depth * 0.5 + 0.14);
    g.add(board);
  };
  makeSign(bannerLeft, -width * 0.44);
  makeSign(bannerRight, width * 0.44);

  // SWAYING TANG WINE PENNANT (酒旗) on angled bamboo pole!
  const polePivot = new THREE.Group();
  polePivot.position.set(width * 0.38, y2 + 0.32, depth * 0.5 + 0.05);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.35, 6), mats.goldBronze);
  pole.rotation.x = 0.72;
  pole.position.set(0, 0.42, 0.44);
  polePivot.add(pole);

  const pennantPivot = new THREE.Group();
  pennantPivot.position.set(0, 0.85, 0.88);
  const pennantMat = new THREE.MeshStandardMaterial({
    map: pennantTex,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });
  const pennant = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.92), pennantMat);
  pennant.position.y = -0.46;
  pennantPivot.add(pennant);
  polePivot.add(pennantPivot);
  g.add(polePivot);
  swayingPennants.push(pennantPivot);

  // Hanging string of glowing crimson & apricot silk lanterns across the shopfront eaves!
  for (let i = 0; i < 6; i++) {
    const lx = THREE.MathUtils.lerp(-width * 0.46, width * 0.46, i / 5);
    const sag = Math.sin((i / 5) * Math.PI) * 0.12;
    const lan = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 8, 8),
      i % 2 === 0 ? mats.lanternSilkRed : mats.lanternSilkAmber
    );
    lan.position.set(lx, 0.24 + h1 - 0.34 - sag, depth * 0.5 + 0.34);
    g.add(lan);
  }

  return g;
}

/**
 * TIER 0: Qujiang Lantern Festival Canal Street, Stone Arch Bridge, 2 Gliding Pleasure Boats,
 *         Tang Market Pavilions, Sumeru White-Marble Tower Pedestal, Lotus Lanterns, Trees & Pedestrians
 */
export function buildTierMid(
  textures: TextureBundle,
  sharedMats: SharedTangMaterials
): TierMidSystem {
  const group = new THREE.Group();
  const snowMeshes: THREE.Mesh[] = [];
  const swayingPennants: THREE.Object3D[] = [];

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMasonryMap,
    bumpMap: textures.stoneMasonryBump,
    bumpScale: 0.04,
    roughness: 0.84,
    metalness: 0.06,
  });

  const marbleMat = new THREE.MeshStandardMaterial({
    map: textures.marbleReliefMap,
    color: new THREE.Color('#dfd7c8'),
    roughness: 0.62,
    metalness: 0.04,
  });

  const plasterMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dbd0be'),
    roughness: 0.85,
  });

  const latticeMat = new THREE.MeshStandardMaterial({
    map: textures.latticeWindowMap,
    emissiveMap: textures.latticeWindowEmissive,
    emissive: new THREE.Color('#eb9336'),
    emissiveIntensity: 0.72,
    roughness: 0.55,
  });

  const boatCurtainMat = new THREE.MeshStandardMaterial({
    map: textures.silkBelfryMap,
    emissiveMap: textures.silkBelfryMap,
    emissive: new THREE.Color('#f0983b'),
    emissiveIntensity: 0.74,
    roughness: 0.55,
  });

  // =========================================================================
  // 1. QUJIANG CANAL EMBANKMENTS, FLOOR SLABS & SUB-SLAB BASE
  // =========================================================================
  // North Bank Terrace (Z in [-10.8, 2.6], Y from -1.15 to +0.55)
  const northBank = new THREE.Mesh(new THREE.BoxGeometry(21.6, 1.70, 13.4), stoneMat);
  northBank.position.set(0, -0.30, -4.10);
  northBank.receiveShadow = true;
  group.add(northBank);

  // South Bank Promenade (Z in [7.4, 10.8], Y from -1.15 to +0.55)
  const southBank = new THREE.Mesh(new THREE.BoxGeometry(21.6, 1.70, 3.4), stoneMat);
  southBank.position.set(0, -0.30, 9.10);
  southBank.receiveShadow = true;
  group.add(southBank);

  // Dark carved canal bed beneath water (Y = -1.15)
  const canalBed = new THREE.Mesh(
    new THREE.BoxGeometry(21.6, 0.24, 5.2),
    new THREE.MeshStandardMaterial({ color: 0x1e282c, roughness: 0.92 })
  );
  canalBed.position.set(0, -1.08, CANAL_CENTER_Z);
  group.add(canalBed);

  // Dressed bluestone quay coping stones along both canal banks + snow strips!
  for (const quayZ of [CANAL_Z_MIN, CANAL_Z_MAX]) {
    const coping = new THREE.Mesh(new THREE.BoxGeometry(21.6, 0.14, 0.36), marbleMat);
    coping.position.set(0, BANK_TOP_Y + 0.05, quayZ);
    coping.receiveShadow = true;
    group.add(coping);

    const snowStrip = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.05, 0.28), sharedMats.snowMat);
    snowStrip.position.set(0, BANK_TOP_Y + 0.13, quayZ);
    snowStrip.visible = false;
    group.add(snowStrip);
    snowMeshes.push(snowStrip);
  }

  // Soft snow ground drifts across North Plaza & South Promenade (for Snow Mode!)
  const plazaSnow = new THREE.Mesh(new THREE.PlaneGeometry(21.0, 12.8), sharedMats.snowMat);
  plazaSnow.rotation.x = -Math.PI / 2;
  plazaSnow.position.set(0, BANK_TOP_Y + 0.03, -4.1);
  plazaSnow.receiveShadow = true;
  plazaSnow.visible = false;
  group.add(plazaSnow);
  snowMeshes.push(plazaSnow);

  const southSnow = new THREE.Mesh(new THREE.PlaneGeometry(21.0, 3.0), sharedMats.snowMat);
  southSnow.rotation.x = -Math.PI / 2;
  southSnow.position.set(0, BANK_TOP_Y + 0.03, 9.1);
  southSnow.receiveShadow = true;
  southSnow.visible = false;
  group.add(southSnow);
  snowMeshes.push(southSnow);

  // Carved Stone Canal Water-Gates (东西水门拱洞) at X = ±10.45 so boats emerge cleanly!
  for (const sx of [-1, 1]) {
    const gate = new THREE.Group();
    gate.position.set(sx * 10.45, 0, CANAL_CENTER_Z);
    for (const dz of [-2.45, 2.45]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.8, 0.72), stoneMat);
      pier.position.set(0, 0.9, dz);
      gate.add(pier);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.65, 5.6), stoneMat);
    lintel.position.set(0, 2.25, 0);
    gate.add(lintel);

    const gateRoof = buildGableHipTangRoof(
      { width: 1.55, depth: 6.1, height: 0.62, upturn: 0.14, tileCols: 6 },
      sharedMats
    );
    gateRoof.group.position.set(0, 2.55, 0);
    gate.add(gateRoof.group);
    snowMeshes.push(...gateRoof.snowMeshes);
    group.add(gate);
  }

  // =========================================================================
  // 2. QUJIANG CANAL WATER PLANE (GLSL Reflective Shader) + 36 LOTUS RIVER LANTERNS
  // =========================================================================
  const { material: waterMat, uniforms: waterUniforms } = createQujiangWaterMaterial();
  const waterGeo = new THREE.PlaneGeometry(21.4, CANAL_Z_MAX - CANAL_Z_MIN, 72, 24);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, WATER_Y, CANAL_CENTER_Z);
  group.add(waterMesh);

  // 36 Glowing River Lotus Lanterns (曲江河灯) floating along the canal!
  const LOTUS_COUNT = 36;
  const lotusPetalGeo = new THREE.CylinderGeometry(0.16, 0.08, 0.08, 7);
  const lotusMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f7a498'),
    emissive: new THREE.Color('#e86d42'),
    emissiveIntensity: 0.75,
    roughness: 0.45,
  });
  const lotusCoreGeo = new THREE.SphereGeometry(0.055, 6, 6);
  const lotusCoreMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffe8a8'),
    emissive: new THREE.Color('#ffb84d'),
    emissiveIntensity: 1.25,
    roughness: 0.3,
  });
  const lotusMesh = new THREE.InstancedMesh(lotusPetalGeo, lotusMat, LOTUS_COUNT);
  const lotusCores = new THREE.InstancedMesh(lotusCoreGeo, lotusCoreMat, LOTUS_COUNT);
  group.add(lotusMesh, lotusCores);

  const lotusData: Array<{ x: number; z: number; speed: number; phase: number; scale: number }> = [];
  for (let i = 0; i < LOTUS_COUNT; i++) {
    // Keep lotus lanterns concentrated near both banks & gentle center ribbons (clear of boat hulls)
    const band = i % 3;
    const z =
      band === 0
        ? 2.95 + ((i * 0.37) % 0.65)
        : band === 1
          ? 6.45 + ((i * 0.41) % 0.68)
          : 4.82 + ((i * 0.29) % 0.36);
    lotusData.push({
      x: -9.8 + (i / LOTUS_COUNT) * 19.6,
      z,
      speed: 0.18 + (i % 5) * 0.045,
      phase: i * 1.17,
      scale: 0.78 + (i % 4) * 0.14,
    });
  }

  // =========================================================================
  // 3. GRAND WHITE-MARBLE OCTAGONAL SUMERU PEDESTAL (汉白玉须弥座)
  // =========================================================================
  const pedestalGroup = new THREE.Group();
  pedestalGroup.position.set(TOWER_CENTER_X, BANK_TOP_Y, TOWER_CENTER_Z);

  // Lower marble stepped terrace
  const pedLower = new THREE.Mesh(
    new THREE.CylinderGeometry(4.48, 4.65, 0.46, 8),
    marbleMat
  );
  pedLower.rotation.y = Math.PI / 8;
  pedLower.position.y = 0.23;
  pedLower.receiveShadow = true;
  pedestalGroup.add(pedLower);

  // Carved lotus-petal Sumeru waist (须弥束腰)
  const pedWaist = new THREE.Mesh(
    new THREE.CylinderGeometry(4.06, 4.18, 0.56, 8),
    marbleMat
  );
  pedWaist.rotation.y = Math.PI / 8;
  pedWaist.position.y = 0.74;
  pedestalGroup.add(pedWaist);

  // Upper marble terrace deck (Y world = 0.55 + 1.40 = 1.95 -> meets Tier +1 Tower!)
  const pedTop = new THREE.Mesh(
    new THREE.CylinderGeometry(4.28, 4.16, 0.38, 8),
    marbleMat
  );
  pedTop.rotation.y = Math.PI / 8;
  pedTop.position.y = 1.21;
  pedTop.receiveShadow = true;
  pedestalGroup.add(pedTop);

  // Central Gilded Bronze Hydraulic Shaft Collar embedded in the marble pedestal top (revealed cleanly in Explode mode!)
  const collarSocket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.78, 0.22, 16),
    sharedMats.goldBronze
  );
  collarSocket.position.y = 1.44;
  pedestalGroup.add(collarSocket);

  const midShaftStub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 2.65, 12),
    sharedMats.goldBronze
  );
  midShaftStub.position.y = 0.15; // Extends from marble top down through slab to meet Tier -1 shaft!
  pedestalGroup.add(midShaftStub);

  // 8 Carved Marble Corner Balustrade Posts & Stone Palace Lanterns around the pedestal!
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.62, 0.20), marbleMat);
    post.position.set(Math.cos(a) * 4.12, 1.66, Math.sin(a) * 4.12);
    pedestalGroup.add(post);

    const lamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.10, 0.22, 6),
      sharedMats.lanternSilkAmber
    );
    lamp.position.set(Math.cos(a) * 4.12, 2.08, Math.sin(a) * 4.12);
    pedestalGroup.add(lamp);
  }

  // Grand Imperial Marble Staircase descending South (+Z) toward the Stone Arch Bridge
  for (let step = 0; step < 7; step++) {
    const t = step / 6;
    const sy = 1.32 - t * 1.16;
    const sz = 3.92 + t * 0.72;
    const tread = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.20, 0.24), marbleMat);
    tread.position.set(0, sy, sz);
    tread.receiveShadow = true;
    pedestalGroup.add(tread);
  }
  // Stepped marble stair cheek walls (丹陛扶手)
  for (const sx of [-1.14, 1.14]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.25, 1.15), marbleMat);
    cheek.position.set(sx, 0.62, 4.24);
    cheek.rotation.x = 0.62;
    pedestalGroup.add(cheek);
  }
  group.add(pedestalGroup);

  // =========================================================================
  // 4. CARVED STONE ARCH BRIDGE (青石虹桥) spanning Qujiang Canal at X = 0
  // =========================================================================
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(0, 0, CANAL_CENTER_Z);

  // Extruded true carved stone arch profile in the YZ plane (extruded along X!)
  // Arch span Z in [-2.65, +2.65] -> world Z in [2.35, 7.65]
  // Underside arch peaks at Y = +1.85 so boats (Y <= 1.18) glide cleanly underneath!
  const archShape = new THREE.Shape();
  archShape.moveTo(-2.78, BANK_TOP_Y);
  // Curved top roadway deck ascending gently to Y = 2.26 at center
  archShape.quadraticCurveTo(0, 2.66, 2.78, BANK_TOP_Y);
  archShape.lineTo(2.78, -0.35);
  archShape.lineTo(2.22, -0.35);
  // High graceful barrel arch underside (clearance Y = 1.84 at Z=0, Y = 1.66 at boat lanes Z=±0.82!)
  archShape.quadraticCurveTo(0, 3.05, -2.22, -0.35);
  archShape.lineTo(-2.78, -0.35);
  archShape.closePath();

  const bridgeGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: 2.52,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  // Extrude was in XY with depth along Z; rotate +90° around Y so arch profile runs along Z and width runs along X!
  bridgeGeo.translate(0, 0, -1.26);
  bridgeGeo.rotateY(Math.PI / 2);

  const bridgeMesh = new THREE.Mesh(bridgeGeo, stoneMat);
  bridgeMesh.castShadow = true;
  bridgeMesh.receiveShadow = true;
  bridgeGroup.add(bridgeMesh);

  // Helper to evaluate exact bridge deck top Y at local z in [-2.65, 2.65]
  const bridgeDeckY = (zLocal: number): number => {
    const u = zLocal / 2.78; // -1..1
    return BANK_TOP_Y + (1 - u * u) * 1.12 + 0.02;
  };

  // Carved stone steps & snow mantle along the curved arch bridge deck
  for (let i = -10; i <= 10; i++) {
    const zl = (i / 10) * 2.55;
    const dy = bridgeDeckY(zl);
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.08, 0.25), marbleMat);
    step.position.set(0, dy - 0.02, zl);
    step.receiveShadow = true;
    bridgeGroup.add(step);

    const stepSnow = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.045, 0.22), sharedMats.snowMat);
    stepSnow.position.set(0, dy + 0.04, zl);
    stepSnow.visible = false;
    bridgeGroup.add(stepSnow);
    snowMeshes.push(stepSnow);
  }

  // Carved marble balustrades + lantern-topped stone posts (桥栏与桥头宫灯) on East & West edges!
  for (const sx of [-1.20, 1.20]) {
    const railPts: THREE.Vector3[] = [];
    for (let i = -5; i <= 5; i++) {
      const zl = (i / 5) * 2.58;
      const dy = bridgeDeckY(zl);
      railPts.push(new THREE.Vector3(sx, dy + 0.56, zl));

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.66, 0.15), marbleMat);
      post.position.set(sx, dy + 0.32, zl);
      bridgeGroup.add(post);

      // Stone lotus lantern crowning every other post + apex posts!
      if (Math.abs(i) === 0 || Math.abs(i) === 3 || Math.abs(i) === 5) {
        const lan = new THREE.Mesh(
          new THREE.CylinderGeometry(0.085, 0.08, 0.20, 6),
          sharedMats.lanternSilkAmber
        );
        lan.position.set(sx, dy + 0.74, zl);
        bridgeGroup.add(lan);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.10, 6), sharedMats.goldBronze);
        cap.position.set(sx, dy + 0.87, zl);
        bridgeGroup.add(cap);
      }
    }
    const railCurve = new THREE.CatmullRomCurve3(railPts);
    const handrail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 20, 0.055, 6, false), marbleMat);
    bridgeGroup.add(handrail);
  }
  group.add(bridgeGroup);

  // =========================================================================
  // 5. TWO PAINTED TANG PLEASURE BOATS (画舫) gliding under the arch bridge!
  // =========================================================================
  const boat0 = createPaintedTangBoat(sharedMats, boatCurtainMat, snowMeshes);
  boat0.position.set(-4.2, WATER_Y, 4.18);
  group.add(boat0);

  const boat1 = createPaintedTangBoat(sharedMats, boatCurtainMat, snowMeshes);
  boat1.position.set(4.5, WATER_Y, 5.82);
  boat1.rotation.y = Math.PI; // Sails smoothly in opposite direction (-X)!
  group.add(boat1);

  // =========================================================================
  // 6. EAST & WEST TANG MARKET PAVILIONS (东西市酒楼与茶肆) + GALLERIES + SOUTH KIOSKS
  // =========================================================================
  const westMarket = buildTangMarketPavilion(
    {
      width: 4.55,
      depth: 3.35,
      bannerLeft: textures.shopBanners.changanWine,
      bannerRight: textures.shopBanners.hujiTavern,
      pennantTex: textures.winePennants[0],
      latticeMat,
      plasterMat,
    },
    sharedMats,
    snowMeshes,
    swayingPennants
  );
  westMarket.position.set(-7.65, BANK_TOP_Y, 0.15);
  group.add(westMarket);

  const eastMarket = buildTangMarketPavilion(
    {
      width: 4.55,
      depth: 3.35,
      bannerLeft: textures.shopBanners.lanternMarket,
      bannerRight: textures.shopBanners.pingkangTea,
      pennantTex: textures.winePennants[1],
      latticeMat,
      plasterMat,
    },
    sharedMats,
    snowMeshes,
    swayingPennants
  );
  eastMarket.position.set(7.65, BANK_TOP_Y, 0.15);
  group.add(eastMarket);

  // Rear Flanking Single-Story Garden Galleries (东西廊庑) enclosing the Imperial Plaza backdrop
  for (const sx of [-1, 1]) {
    const gallery = new THREE.Group();
    gallery.position.set(sx * 7.85, BANK_TOP_Y, -6.55);
    gallery.rotation.y = sx * -0.18;

    const gPlinth = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.22, 2.7), stoneMat);
    gPlinth.position.y = 0.11;
    gallery.add(gPlinth);

    const gBody = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.85, 2.1), plasterMat);
    gBody.position.y = 0.22 + 0.92;
    gallery.add(gBody);

    const gWin = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.2), latticeMat);
    gWin.position.set(0, 0.22 + 0.96, 1.07);
    gallery.add(gWin);

    for (const cx of [-1.85, 0, 1.85]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.88, 7), sharedMats.crimsonWood);
      col.position.set(cx, 0.22 + 0.94, 1.18);
      gallery.add(col);
    }

    const gRoof = buildGableHipTangRoof(
      { width: 4.9, depth: 3.3, height: 0.92, upturn: 0.22, tileCols: 11 },
      sharedMats
    );
    gRoof.group.position.y = 2.06;
    gallery.add(gRoof.group);
    snowMeshes.push(...gRoof.snowMeshes);
    group.add(gallery);
  }

  // South Quay Open Corner Lantern Viewing Kiosks (leaving front center completely unobstructed!)
  for (const sx of [-1, 1]) {
    const kiosk = new THREE.Group();
    kiosk.position.set(sx * 8.15, BANK_TOP_Y, 9.05);

    const kBase = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 0.22, 6), marbleMat);
    kBase.position.y = 0.11;
    kiosk.add(kBase);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.072, 1.75, 6), sharedMats.crimsonWood);
      col.position.set(Math.cos(a) * 1.18, 0.22 + 0.88, Math.sin(a) * 1.18);
      kiosk.add(col);
    }

    const kRoof = buildGableHipTangRoof(
      { width: 3.0, depth: 2.75, height: 0.78, upturn: 0.20, tileCols: 8 },
      sharedMats
    );
    kRoof.group.position.y = 1.94;
    kiosk.add(kRoof.group);
    snowMeshes.push(...kRoof.snowMeshes);

    // Warm central hanging lantern inside kiosk
    const kLantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.14, 0.36, 6),
      sharedMats.lanternSilkAmber
    );
    kLantern.position.y = 1.62;
    kiosk.add(kLantern);

    group.add(kiosk);
  }

  // Canal-side Festival Lantern Arches & Strings lining the North & South quays!
  for (const lx of [-8.8, -6.2, -3.5, 3.5, 6.2, 8.8]) {
    for (const lz of [CANAL_Z_MIN - 0.18, CANAL_Z_MAX + 0.18]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.85, 6), sharedMats.crimsonWood);
      post.position.set(lx, BANK_TOP_Y + 0.92, lz);
      group.add(post);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.36), sharedMats.crimsonWood);
      const dir = lz < CANAL_CENTER_Z ? 1 : -1;
      arm.position.set(lx, BANK_TOP_Y + 1.80, lz + dir * 0.16);
      group.add(arm);

      const lan = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 8, 8),
        Math.abs(lx) > 6 ? sharedMats.lanternSilkRed : sharedMats.lanternSilkAmber
      );
      lan.position.set(lx, BANK_TOP_Y + 1.64, lz + dir * 0.30);
      group.add(lan);
    }
  }

  // =========================================================================
  // 7. 18 TANG FESTIVAL PEDESTRIANS (汉服仕女/游人) ON BRIDGE & CANAL QUAYS
  // =========================================================================
  const pedPalette: Array<[number, number]> = [
    [0xc43b30, 0xf2c97d], // Vermilion & gold Tang court silk
    [0x467b6c, 0xf0dfc2], // Celadon & ivory Ruqun
    [0xcf7c34, 0x8f2422], // Apricot ochre & crimson
    [0x7b3e62, 0xe8c796], // Tang plum-purple & champagne
    [0x2b486b, 0xd9b872], // Scholar indigo Yuanlingpao
    [0xd65e68, 0xf4e4d0], // Peach-blossom & cream silk
  ];

  const pedPlacements: Array<{ x: number; y: number; z: number; ry: number; lantern: boolean; fan: boolean }> = [
    // On the carved stone arch bridge admiring the gliding boats & lantern tower!
    { x: -0.62, y: bridgeDeckY(-0.2), z: CANAL_CENTER_Z - 0.2, ry: -1.2, lantern: true, fan: false },
    { x: 0.58, y: bridgeDeckY(0.15), z: CANAL_CENTER_Z + 0.15, ry: 1.4, lantern: false, fan: true },
    { x: -0.45, y: bridgeDeckY(1.15), z: CANAL_CENTER_Z + 1.15, ry: 0.4, lantern: true, fan: false },
    { x: 0.48, y: bridgeDeckY(-1.25), z: CANAL_CENTER_Z - 1.25, ry: 2.8, lantern: true, fan: true },
    { x: -0.15, y: bridgeDeckY(1.95), z: CANAL_CENTER_Z + 1.95, ry: 0.1, lantern: false, fan: true },
    // Along North Bank & outside Wine Taverns / Lantern Market
    { x: -5.4, y: BANK_TOP_Y, z: 2.15, ry: 0.3, lantern: true, fan: false },
    { x: -4.8, y: BANK_TOP_Y, z: 2.05, ry: -0.5, lantern: false, fan: true },
    { x: -7.1, y: BANK_TOP_Y, z: 2.12, ry: 0.15, lantern: true, fan: false },
    { x: 5.3, y: BANK_TOP_Y, z: 2.18, ry: -0.4, lantern: true, fan: true },
    { x: 6.4, y: BANK_TOP_Y, z: 2.10, ry: 0.25, lantern: false, fan: true },
    { x: 7.9, y: BANK_TOP_Y, z: 2.12, ry: -0.2, lantern: true, fan: false },
    // On Imperial Plaza in front of Lantern Tower stairs
    { x: -2.2, y: BANK_TOP_Y, z: 1.92, ry: 0.9, lantern: true, fan: false },
    { x: 2.35, y: BANK_TOP_Y, z: 1.88, ry: -0.8, lantern: false, fan: true },
    // Strolling South Bank promenade watching the canal
    { x: -3.6, y: BANK_TOP_Y, z: 8.15, ry: 2.9, lantern: true, fan: false },
    { x: -2.7, y: BANK_TOP_Y, z: 8.35, ry: 2.6, lantern: false, fan: true },
    { x: 2.4, y: BANK_TOP_Y, z: 8.10, ry: -2.8, lantern: true, fan: false },
    { x: 3.4, y: BANK_TOP_Y, z: 8.28, ry: -2.5, lantern: true, fan: true },
    { x: 5.2, y: BANK_TOP_Y, z: 8.35, ry: -2.9, lantern: false, fan: true },
  ];

  pedPlacements.forEach((p, idx) => {
    const [robe, sash] = pedPalette[idx % pedPalette.length];
    const fig = createTangPedestrian(robe, sash, p.lantern, p.fan, sharedMats);
    fig.position.set(p.x, p.y, p.z);
    fig.rotation.y = p.ry;
    fig.scale.setScalar(0.84 + (idx % 3) * 0.05);
    group.add(fig);
  });

  // =========================================================================
  // 8. SCULPTED WEEPING WILLOWS & BLOOMING PLUM TREES (ZERO low-poly blobs!)
  // =========================================================================
  const willow1 = createTangTree('willow', textures, sharedMats, snowMeshes, 101);
  willow1.position.set(-4.95, BANK_TOP_Y, 2.05);
  willow1.scale.setScalar(0.88);
  group.add(willow1);

  const willow2 = createTangTree('willow', textures, sharedMats, snowMeshes, 202);
  willow2.position.set(5.45, BANK_TOP_Y, 8.05);
  willow2.rotation.y = Math.PI;
  willow2.scale.setScalar(0.86);
  group.add(willow2);

  const plum1 = createTangTree('plum', textures, sharedMats, snowMeshes, 303);
  plum1.position.set(-5.35, BANK_TOP_Y, -5.65);
  group.add(plum1);

  const plum2 = createTangTree('plum', textures, sharedMats, snowMeshes, 404);
  plum2.position.set(5.35, BANK_TOP_Y, -5.65);
  group.add(plum2);

  const plum3 = createTangTree('plum', textures, sharedMats, snowMeshes, 505);
  plum3.position.set(-6.35, BANK_TOP_Y, 9.25);
  plum3.scale.setScalar(0.86);
  group.add(plum3);

  // =========================================================================
  // ANIMATION LOOP (boats gliding cleanly through bridge arch, lotus lanterns, pennants, water shader)
  // =========================================================================
  let boat0X = -2.35;
  let boat1X = 2.65;
  const lotusDummy = new THREE.Object3D();

  function update(
    time: number,
    dt: number,
    shaftAngle: number,
    weather: 'lantern' | 'day' | 'snow',
    festivalFactor: number
  ) {
    midShaftStub.rotation.y = shaftAngle;

    const weatherVal = weather === 'day' ? 1.0 : weather === 'snow' ? 2.0 : 0.0;
    waterUniforms.uTime.value = time;
    waterUniforms.uWeather.value = weatherVal;
    waterUniforms.uFestival.value = festivalFactor;

    const dayEmissive = weather === 'day' ? 0.18 : weather === 'snow' ? 0.90 : 1.0;
    latticeMat.emissiveIntensity = 0.72 * dayEmissive * (1 + festivalFactor * 0.14);
    boatCurtainMat.emissiveIntensity = 0.74 * dayEmissive * (1 + festivalFactor * 0.16);
    lotusMat.emissiveIntensity = 0.76 * dayEmissive;
    lotusCoreMat.emissiveIntensity = 1.22 * dayEmissive;

    // 1. Glide both painted pleasure boats smoothly under the carved stone arch bridge!
    const speed = (0.72 + festivalFactor * 0.92) * dt;
    boat0X += speed;
    if (boat0X > 9.95) boat0X = -9.95;

    boat1X -= speed * 0.88;
    if (boat1X < -9.95) boat1X = 9.95;

    boat0.position.x = boat0X;
    boat0.position.y = WATER_Y + Math.sin(time * 2.1) * 0.025;
    boat0.rotation.z = Math.sin(time * 1.7) * 0.018;
    boat0.rotation.x = Math.cos(time * 1.9) * 0.016;

    boat1.position.x = boat1X;
    boat1.position.y = WATER_Y + Math.cos(time * 2.3 + 1.2) * 0.025;
    boat1.rotation.z = Math.cos(time * 1.8) * 0.018;
    boat1.rotation.x = Math.sin(time * 2.0) * 0.016;

    waterUniforms.uBoat0.value.set(boat0.position.x, WATER_Y, boat0.position.z);
    waterUniforms.uBoat1.value.set(boat1.position.x, WATER_Y, boat1.position.z);

    // 2. Drift floating river lotus lanterns gently along canal current
    for (let i = 0; i < LOTUS_COUNT; i++) {
      const L = lotusData[i];
      L.x += L.speed * dt * (1 + festivalFactor * 0.5);
      if (L.x > 9.9) L.x = -9.9;
      const bobY = WATER_Y + 0.03 + Math.sin(time * 2.4 + L.phase) * 0.018;
      lotusDummy.position.set(L.x, bobY, L.z + Math.sin(time * 0.6 + L.phase) * 0.08);
      lotusDummy.rotation.set(0, time * 0.4 + L.phase, 0);
      lotusDummy.scale.setScalar(L.scale);
      lotusDummy.updateMatrix();
      lotusMesh.setMatrixAt(i, lotusDummy.matrix);

      lotusDummy.position.y = bobY + 0.04;
      lotusDummy.scale.setScalar(L.scale * (0.88 + Math.sin(time * 6.5 + L.phase) * 0.12));
      lotusDummy.updateMatrix();
      lotusCores.setMatrixAt(i, lotusDummy.matrix);
    }
    lotusMesh.instanceMatrix.needsUpdate = true;
    lotusCores.instanceMatrix.needsUpdate = true;

    // 3. Gentle wind sway on Tang market wine pennants (酒旗)
    swayingPennants.forEach((p, idx) => {
      p.rotation.z = Math.sin(time * 2.2 + idx * 1.7) * 0.14 + 0.06;
      p.rotation.x = Math.cos(time * 1.6 + idx * 1.1) * 0.07;
    });
  }

  return { group, snowMeshes, waterUniforms, update };
}
