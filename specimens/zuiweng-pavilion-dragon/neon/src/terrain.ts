import * as THREE from 'three';
import { createTerrainDetailTextures } from './textures';
import { MoodConfig } from './types';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Deterministic 2D value noise + fBm for natural Mount Langya limestone ridges
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm(x: number, z: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * (noise2D(x * freq, z * freq) * 2 - 1);
    freq *= 2.04;
    amp *= 0.5;
  }
  return val;
}

export function ridgedFbm(x: number, z: number, octaves = 4): number {
  let val = 0;
  let amp = 0.55;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    const n = 1.0 - Math.abs(noise2D(x * freq, z * freq) * 2 - 1);
    val += amp * n * n;
    freq *= 2.08;
    amp *= 0.5;
  }
  return val;
}

/**
 * Analytical Niangquan Brook centerline X(z)
 * Flows gracefully from North (-Z mountain gorge) past Zuiweng Pavilion (z≈0) and Arched Bridge (z≈10.8) toward South (+Z)
 */
export function brookCenterX(z: number): number {
  return 3.6 * Math.sin(z * 0.05) - 0.035 * z;
}

/**
 * Analytical Niangquan Brook water elevation Y(z) with stepped cascades and serene emerald pool near Zuiweng Pavilion
 */
export function brookWaterY(z: number): number {
  let y = 1.15 - z * 0.042;
  // Upper gorge stepped falls (z < -18)
  y += (1.0 - smoothstep(-36, -23, z)) * 3.6;
  y += (1.0 - smoothstep(-21, -12, z)) * 1.75;
  // Calm emerald spring pool alongside Zuiweng Pavilion (z ∈ [-9, +4.5])
  const poolFlat = smoothstep(-10, -6, z) * (1.0 - smoothstep(3.5, 6.5, z));
  y = y * (1.0 - poolFlat * 0.45) + 1.12 * (poolFlat * 0.45);
  // Scenic mini cascade just below pavilion before arched bridge
  y -= smoothstep(4.2, 7.6, z) * 0.68;
  // Lower downstream cascade
  y -= smoothstep(19, 29, z) * 1.05;
  return y;
}

/**
 * Half-width of Niangquan brook at z: widens into an emerald spring pool beside Zuiweng Pavilion
 */
export function brookHalfWidth(z: number): number {
  const poolWiden = Math.exp(-((z + 1.0) * (z + 1.0)) / 40.0) * 2.15;
  const bridgePinch = Math.exp(-((z - 10.8) * (z - 10.8)) / 20.0) * 0.48;
  return 2.45 + poolWiden - bridgePinch + 0.22 * Math.sin(z * 0.16);
}

/**
 * Architectural & scenic site constants shared across terrain, pavilion, environment, and dragon clearance
 */
export const SITES = {
  pavilion: { x: -6.2, z: -1.6, terraceY: 2.55, rotY: 0.44 },
  hall: { x: -14.2, z: -11.2, terraceY: 4.55, rotY: 0.54 },
  stele: { x: 11.4, z: -6.2, terraceY: 4.15, rotY: -0.45 },
  bridge: { x: brookCenterX(10.8), z: 10.8, waterY: brookWaterY(10.8), rotY: -0.14 },
} as const;

/**
 * Analytical Expansive Mount Langya Valley Amphitheater Height Y(x, z)
 * Wide open scenic valley basin around Zuiweng Pavilion, Niangquan Brook & Arched Stone Bridge
 * flanked by majestic layered Mount Langya autumn ridges and twin northern peaks — ZERO foreground camera wall!
 */
export function getTerrainHeight(x: number, z: number): number {
  const bx = brookCenterX(z);
  const dxBrook = Math.abs(x - bx);
  const hw = brookHalfWidth(z);
  const waterY = brookWaterY(z);

  // Smooth wide Mount Langya amphitheater valley envelope:
  // Keeps riverside banks around Zuiweng Pavilion, Arched Bridge, footpath & Stele Pavilion gentle (10-15° slopes),
  // then rises grandly into craggy autumn-maple Mount Langya peaks further out — ZERO sheer canyon walls blocking cameras!
  const valleyDist = Math.max(0, dxBrook - hw * 0.9);
  const basinMask = smoothstep(0.0, 24.0, valleyDist);
  const gentleBank = smoothstep(0, 22, valleyDist) * 2.9;
  const outerRidge = Math.pow(Math.max(0, valleyDist - 16.0) / 42.0, 1.48) * 29.0;

  // Northern twin Mount Langya peaks framing the misty dragon emergence gorge behind Zuiweng Pavilion
  const westPeak =
    36.0 * Math.exp(-((x + 48) * (x + 48)) / 1350.0 - ((z + 56) * (z + 56)) / 1350.0);
  const eastPeak =
    38.0 * Math.exp(-((x - 46) * (x - 46)) / 1400.0 - ((z + 60) * (z + 60)) / 1450.0);
  const northBackdropPeak =
    46.0 * Math.exp(-((x + 3) * (x + 3)) / 3200.0 - ((z + 108) * (z + 108)) / 2100.0);
  // Wide framing mid-ground autumn maple slopes far left & far right (creating poetic Song scroll framing!)
  const westFlankHill =
    22.0 * Math.exp(-((x + 56) * (x + 56)) / 1450.0 - ((z - 2) * (z - 2)) / 1750.0);
  const eastFlankHill =
    20.0 * Math.exp(-((x - 62) * (x - 62)) / 1550.0 - ((z - 6) * (z - 6)) / 1850.0);

  // Natural organic limestone & forest slope variation gated by basinMask so banks stay natural & walkable
  const macroNoise = fbm(x * 0.02 + 3.1, z * 0.02 - 1.7, 4) * (0.55 + basinMask * 4.4);
  const ridgeDetail = ridgedFbm(x * 0.045 - 2.3, z * 0.045 + 4.2, 3) * (0.25 + smoothstep(14, 48, valleyDist) * 6.0);

  // Open Southern amphitheater foreground vista (z > 6, x ∈ [-10, +34]) so Hero & Bridge cameras see the FULL valley!
  const southRightOpen =
    smoothstep(2, 20, z) * smoothstep(-6, 12, x) * (1.0 - smoothstep(26, 48, x)) * 0.68;

  const hillsTotal =
    (westPeak + eastPeak + northBackdropPeak + westFlankHill + eastFlankHill) *
    (0.18 + 0.82 * basinMask) *
    (1.0 - southRightOpen);

  let h =
    waterY +
    0.42 +
    gentleBank +
    outerRidge * (1.0 - southRightOpen * 0.72) +
    hillsTotal +
    macroNoise +
    ridgeDetail;

  // Smoothly carve the Niangquan brook riverbed below waterY (gentle natural mossy banks, zero vertical cliffs!)
  const riverCarve = 1.0 - smoothstep(hw * 0.65, hw * 1.75, dxBrook);
  const bedDepth = 1.25 + 0.35 * Math.exp(-((z + 1.0) * (z + 1.0)) / 42.0);
  const bedY = waterY - bedDepth;
  h = h * (1.0 - riverCarve) + bedY * riverCarve;

  // Sculpt solid level terrace shelves beneath architectural structures (zero floating foundations!)
  // 1) Zuiweng Pavilion Terrace
  const dPav = Math.hypot(x - SITES.pavilion.x, z - SITES.pavilion.z);
  const pavBlend = 1.0 - smoothstep(4.2, 7.6, dPav);
  h = h * (1.0 - pavBlend) + (SITES.pavilion.terraceY - 0.14) * pavBlend;

  // 2) Two-Worthy Hall Terrace
  const dHall = Math.hypot((x - SITES.hall.x) * 0.8, (z - SITES.hall.z) * 1.0);
  const hallBlend = 1.0 - smoothstep(4.8, 8.8, dHall);
  h = h * (1.0 - hallBlend) + (SITES.hall.terraceY - 0.14) * hallBlend;

  // 3) East Stele Pavilion Knoll Terrace
  const dStele = Math.hypot(x - SITES.stele.x, z - SITES.stele.z);
  const steleBlend = 1.0 - smoothstep(3.2, 6.8, dStele);
  h = h * (1.0 - steleBlend) + (SITES.stele.terraceY - 0.14) * steleBlend;

  // 4) Smooth Bridge Approach Banks (both West and East bridgeheads at z=10.8)
  const bridgeBankL = Math.hypot(x - (SITES.bridge.x - 4.2), z - SITES.bridge.z);
  const bridgeBankR = Math.hypot(x - (SITES.bridge.x + 4.2), z - SITES.bridge.z);
  const bLBlend = 1.0 - smoothstep(2.4, 6.2, bridgeBankL);
  const bRBlend = 1.0 - smoothstep(2.4, 6.2, bridgeBankR);
  const abutY = SITES.bridge.waterY + 1.02;
  h = h * (1.0 - bLBlend) + abutY * bLBlend;
  h = h * (1.0 - bRBlend) + abutY * bRBlend;

  // Outer perimeter gently rolls up into surrounding distant Song mountain rings (zero exposed edges!)
  const edgeDist = Math.hypot(x, z);
  const rimLift = smoothstep(98, 138, edgeDist) * (13.0 + 8.0 * Math.sin(Math.atan2(z, x) * 5.0 + 0.7));
  h += rimLift;

  return h;
}

export interface TerrainSystem {
  group: THREE.Group;
  skyMaterial: THREE.ShaderMaterial;
  distantRingMaterials: THREE.ShaderMaterial[];
  godRayMaterial: THREE.ShaderMaterial;
  godRaysGroup: THREE.Group;
  updateMood: (mood: MoodConfig, sunDir: THREE.Vector3) => void;
  updateTime: (time: number, descentBoost: number) => void;
}

export function createTerrainAndAtmosphere(): TerrainSystem {
  const group = new THREE.Group();
  group.name = 'MountLangyaValley';

  // 1. Main High-Detail Mount Langya Valley Terrain (280m × 280m, 196×196) with Procedural Detail PBR Maps
  const size = 280;
  const segs = 196;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, getTerrainHeight(x, z));
  }
  geo.computeVertexNormals();
  const norm = geo.attributes.normal;

  const cBed = new THREE.Color('#193030');
  const cMoss = new THREE.Color('#3b5134');
  const cDuff = new THREE.Color('#6c3e28');
  const cCrimsonLeaf = new THREE.Color('#963420');
  const cAmberLeaf = new THREE.Color('#a8682b');
  const cRock = new THREE.Color('#535b62');
  const cLimestoneHi = new THREE.Color('#70787e');
  const cDistantPine = new THREE.Color('#2c3e37');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = norm.getY(i);

    const bx = brookCenterX(z);
    const dxBrook = Math.abs(x - bx);
    const hw = brookHalfWidth(z);
    const n1 = noise2D(x * 0.085, z * 0.085);
    const n2 = noise2D(x * 0.21 + 11.4, z * 0.21 - 7.3);
    const n3 = noise2D(x * 0.14 - 5.2, z * 0.14 + 8.6);

    // Rich Song-landscape moss + autumn soil humus
    tmp.copy(cMoss).lerp(cDuff, smoothstep(0.28, 0.72, n1));

    // Warm autumn crimson & amber fallen maple leaf carpet beneath valley groves!
    const mapleZone = smoothstep(hw * 1.05, hw + 8.5, dxBrook) * (1.0 - smoothstep(26, 48, y));
    tmp.lerp(cCrimsonLeaf, mapleZone * smoothstep(0.42, 0.82, n2) * 0.62);
    tmp.lerp(cAmberLeaf, mapleZone * smoothstep(0.55, 0.88, n3) * 0.36);

    // Wet dark mossy river stones along Niangquan brook bed
    const riverMask = 1.0 - smoothstep(hw * 0.75, hw * 1.55, dxBrook);
    tmp.lerp(cBed, riverMask * 0.9);

    // Exposed craggy Mount Langya limestone cliffs on steep slopes
    const slopeRock = smoothstep(0.8, 0.45, ny);
    const rockShade = cRock.clone().lerp(cLimestoneHi, n2 * 0.58);
    tmp.lerp(rockShade, slopeRock * 0.92);

    // High peaks lean gracefully toward ink-pine blue-green
    const highMask = smoothstep(20, 44, y);
    tmp.lerp(cDistantPine, highMask * 0.45);

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const detailTex = createTerrainDetailTextures();
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detailTex.map,
    normalMap: detailTex.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: detailTex.roughnessMap,
    roughness: 0.92,
    metalness: 0.04,
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  group.add(terrainMesh);

  // 2. Three Concentric Layered Song-Dynasty Ink-Blue Horizon Mountain Rings ("环滁皆山也")
  const distantRingMaterials: THREE.ShaderMaterial[] = [];
  const ringConfigs = [
    { innerR: 118, outerR: 210, baseH: 18, peakH: 68, freq: 6.0, seed: 1.3, depthMix: 0.22 },
    { innerR: 195, outerR: 320, baseH: 28, peakH: 96, freq: 8.0, seed: 4.1, depthMix: 0.58 },
    { innerR: 300, outerR: 470, baseH: 40, peakH: 132, freq: 5.0, seed: 7.7, depthMix: 0.92 },
  ];

  for (const cfg of ringConfigs) {
    const rSegs = 128;
    const tSegs = 14;
    const rGeo = new THREE.BufferGeometry();
    const verts: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let it = 0; it <= tSegs; it++) {
      const vt = it / tSegs;
      const radius = cfg.innerR + (cfg.outerR - cfg.innerR) * vt;
      const ridgeArch = Math.sin(vt * Math.PI);
      const innerBlend = smoothstep(0.0, 0.22, vt);
      for (let ir = 0; ir <= rSegs; ir++) {
        const theta = (ir / rSegs) * Math.PI * 2;
        const px = Math.cos(theta) * radius;
        const pz = Math.sin(theta) * radius;

        const northBoost = 1.0 + 0.45 * Math.max(0, -Math.sin(theta));
        const nRidge =
          ridgedFbm(Math.cos(theta) * cfg.freq + cfg.seed, Math.sin(theta) * cfg.freq - cfg.seed, 4) *
          0.75 +
          0.25;
        const crag =
          Math.sin(theta * (cfg.freq * 1.5) + cfg.seed) * 0.16 +
          Math.cos(theta * (cfg.freq * 2.7) - cfg.seed * 1.4) * 0.09;

        let py = -12.0 + innerBlend * (cfg.baseH + cfg.peakH * ridgeArch * (nRidge + crag) * northBoost);
        if (it === 0) py = -14.0;
        if (it === tSegs) py = -22.0;

        verts.push(px, py, pz);
        uvs.push(ir / rSegs, vt);
      }
    }

    for (let it = 0; it < tSegs; it++) {
      for (let ir = 0; ir < rSegs; ir++) {
        const a = it * (rSegs + 1) + ir;
        const b = a + 1;
        const c = a + (rSegs + 1);
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    rGeo.setIndex(indices);
    rGeo.computeVertexNormals();

    const rMat = new THREE.ShaderMaterial({
      uniforms: {
        uMidColor: { value: new THREE.Color('#486073') },
        uFarColor: { value: new THREE.Color('#768ca1') },
        uHorizonColor: { value: new THREE.Color('#ead2b4') },
        uSunDir: { value: new THREE.Vector3(0.46, 0.34, -0.82).normalize() },
        uSunColor: { value: new THREE.Color('#ffe7ba') },
        uDepthMix: { value: cfg.depthMix },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal + vec3(1e-6));
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uMidColor;
        uniform vec3 uFarColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uDepthMix;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;

        void main() {
          vec3 n = normalize(vWorldNormal + vec3(1e-6));
          vec3 sDir = normalize(uSunDir + vec3(1e-6));
          float ndl = max(dot(n, sDir), 0.0);

          vec3 baseRidge = mix(uMidColor, uFarColor, uDepthMix);
          vec3 litRidge = baseRidge * (0.72 + 0.42 * ndl) + uSunColor * pow(max(ndl, 0.0), 3.0) * 0.14;

          float valleyMist = 1.0 - smoothstep(-2.0, 56.0, vWorldPos.y);
          vec3 col = mix(litRidge, uHorizonColor, clamp(valleyMist * 0.72 + uDepthMix * 0.38, 0.0, 0.92));

          vec3 viewDir = normalize(vWorldPos - cameraPosition + vec3(1e-6));
          float sunAlign = max(dot(viewDir, sDir), 0.0);
          col += uSunColor * pow(max(sunAlign, 0.0), 6.0) * 0.22 * (0.4 + 0.6 * uDepthMix);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.DoubleSide,
      fog: false,
    });

    const ringMesh = new THREE.Mesh(rGeo, rMat);
    group.add(ringMesh);
    distantRingMaterials.push(rMat);
  }

  // 3. Procedural Atmospheric Sky Dome
  const skyGeo = new THREE.SphereGeometry(540, 48, 32);
  const skyMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: new THREE.Color('#36587d') },
      uHorizon: { value: new THREE.Color('#ead2b4') },
      uGlow: { value: new THREE.Color('#ffd89e') },
      uSunColor: { value: new THREE.Color('#ffe7ba') },
      uSunDir: { value: new THREE.Vector3(0.46, 0.34, -0.82).normalize() },
      uSunSize: { value: 0.036 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz + vec3(1e-6));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGlow;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uSunSize;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbmCloud(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p = p * 2.05 + vec2(3.1, 1.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir + vec3(1e-6));
        vec3 sDir = normalize(uSunDir + vec3(1e-6));

        float h = clamp(dir.y, 0.0, 1.0);
        vec3 sky = mix(uHorizon, uZenith, pow(max(h, 0.0), 0.52));

        float cosTheta = max(dot(dir, sDir), 0.0);
        float horizonBand = exp(-abs(dir.y) * 5.5);
        sky = mix(sky, uGlow, horizonBand * (0.28 + 0.42 * pow(max(cosTheta, 0.0), 2.2)));
        sky += uGlow * pow(max(cosTheta, 0.0), 9.0) * 0.46;

        float disc = smoothstep(cos(uSunSize * 1.45), cos(uSunSize * 0.55), cosTheta);
        sky += uSunColor * disc * 0.88;

        if (dir.y > 0.03) {
          vec2 cloudUv = dir.xz / (dir.y + 0.24) * 0.85 + vec2(uTime * 0.006, -uTime * 0.002);
          float c = fbmCloud(cloudUv);
          float cloudMask = smoothstep(0.48, 0.78, c) * smoothstep(0.03, 0.26, dir.y) * (1.0 - smoothstep(0.55, 0.92, dir.y));
          vec3 cloudCol = mix(uHorizon * 1.05, uSunColor, 0.25 + 0.45 * pow(max(cosTheta, 0.0), 3.0));
          sky = mix(sky, cloudCol, cloudMask * 0.34);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMaterial);
  group.add(skyMesh);

  // 4. Volumetric Sunbeam / Moonbeam God-Ray Light Shafts (丁达尔山光) slanting from upper Mount Langya peaks!
  const godRaysGroup = new THREE.Group();
  godRaysGroup.name = 'MountLangyaSunbeams';

  const godRayMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#ffe2aa') },
      uOpacity: { value: 0.2 },
      uTime: { value: 0 },
      uDescentBoost: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal + vec3(1e-6));
        vViewDir = normalize(cameraPosition - wp.xyz + vec3(1e-6));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      uniform float uDescentBoost;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      void main() {
        float edgeX = sin(vUv.x * 3.14159265);
        float edgeY = smoothstep(0.0, 0.3, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
        float streak = 0.62 + 0.38 * sin(vUv.x * 16.0 + uTime * 0.22) * cos(vUv.x * 7.0 - uTime * 0.14);
        float facing = abs(dot(normalize(vNormalW + vec3(1e-6)), normalize(vViewDir + vec3(1e-6))));
        float fade = pow(max(facing, 0.0), 0.8);

        float alpha = pow(max(edgeX, 0.0), 1.8) * edgeY * streak * fade * uOpacity * (1.0 + uDescentBoost * 0.32);
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });

  const shaftSpecs: Array<{ pos: [number, number, number]; w: number; h: number; rotY: number; tiltZ: number; tiltX: number }> = [
    { pos: [6.0, 23.0, -28.0], w: 12.0, h: 44.0, rotY: 0.2, tiltZ: 0.42, tiltX: 0.15 },
    { pos: [-2.5, 21.5, -18.0], w: 10.5, h: 38.0, rotY: 0.34, tiltZ: 0.44, tiltX: 0.16 },
    { pos: [12.5, 22.0, -18.0], w: 11.0, h: 38.0, rotY: -0.18, tiltZ: 0.4, tiltX: 0.14 },
    { pos: [2.5, 19.0, -9.0], w: 9.0, h: 32.0, rotY: 0.26, tiltZ: 0.43, tiltX: 0.15 },
    { pos: [-9.0, 19.5, -12.0], w: 9.5, h: 32.0, rotY: 0.45, tiltZ: 0.44, tiltX: 0.14 },
    { pos: [16.0, 26.0, -40.0], w: 15.0, h: 48.0, rotY: 0.12, tiltZ: 0.38, tiltX: 0.16 },
    { pos: [-14.0, 25.5, -36.0], w: 14.0, h: 46.0, rotY: 0.28, tiltZ: 0.4, tiltX: 0.16 },
  ];

  for (const s of shaftSpecs) {
    const pGeo = new THREE.PlaneGeometry(s.w, s.h);
    const m1 = new THREE.Mesh(pGeo, godRayMaterial);
    m1.position.set(s.pos[0], s.pos[1], s.pos[2]);
    m1.rotation.set(s.tiltX, s.rotY, s.tiltZ);
    godRaysGroup.add(m1);

    const m2 = new THREE.Mesh(pGeo, godRayMaterial);
    m2.position.set(s.pos[0], s.pos[1], s.pos[2]);
    m2.rotation.set(s.tiltX, s.rotY + Math.PI * 0.45, s.tiltZ);
    godRaysGroup.add(m2);
  }
  group.add(godRaysGroup);

  const updateMood = (mood: MoodConfig, sunDir: THREE.Vector3) => {
    skyMaterial.uniforms.uZenith.value.set(mood.skyZenith);
    skyMaterial.uniforms.uHorizon.value.set(mood.skyHorizon);
    skyMaterial.uniforms.uGlow.value.set(mood.skyGlow);
    skyMaterial.uniforms.uSunColor.value.set(mood.sunColor);
    skyMaterial.uniforms.uSunDir.value.copy(sunDir);
    skyMaterial.uniforms.uSunSize.value = mood.sunSize;

    for (const rMat of distantRingMaterials) {
      rMat.uniforms.uMidColor.value.set(mood.mountainMidColor);
      rMat.uniforms.uFarColor.value.set(mood.mountainFarColor);
      rMat.uniforms.uHorizonColor.value.set(mood.skyHorizon);
      rMat.uniforms.uSunDir.value.copy(sunDir);
      rMat.uniforms.uSunColor.value.set(mood.sunColor);
    }

    godRayMaterial.uniforms.uColor.value.set(mood.godRayColor);
    godRayMaterial.uniforms.uOpacity.value = mood.godRayOpacity;
    const dirSign = sunDir.x >= 0 ? 1 : -1;
    godRaysGroup.children.forEach((child, idx) => {
      const spec = shaftSpecs[Math.floor(idx / 2)];
      child.rotation.z = spec.tiltZ * dirSign;
    });
  };

  const updateTime = (time: number, descentBoost: number) => {
    skyMaterial.uniforms.uTime.value = time;
    godRayMaterial.uniforms.uTime.value = time;
    godRayMaterial.uniforms.uDescentBoost.value = descentBoost;
  };

  return {
    group,
    skyMaterial,
    distantRingMaterials,
    godRayMaterial,
    godRaysGroup,
    updateMood,
    updateTime,
  };
}
