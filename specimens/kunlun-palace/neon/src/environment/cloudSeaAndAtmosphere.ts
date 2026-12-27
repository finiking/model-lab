import * as THREE from 'three';
import { PalaceTextureLibrary } from '../textures';

export interface AtmosphereVisualParams {
  skyZenith: THREE.Color;
  skyMid: THREE.Color;
  skyHorizon: THREE.Color;
  sunColor: THREE.Color;
  sunDir: THREE.Vector3;
  starIntensity: number;
  cloudLightColor: THREE.Color;
  cloudShadowColor: THREE.Color;
  cloudRimColor: THREE.Color;
  cloudMistTint: THREE.Color;
  cloudPuffOpacity: number;
  lanternGlow: number;
  lanternScale: number;
  godRayColor: THREE.Color;
  godRayOpacity: number;
  craneTint: THREE.Color;
  moteColor: THREE.Color;
}

export interface EnvironmentBuildResult {
  group: THREE.Group;
  craneCount: number;
  skyLanternCount: number;
  update: (simTime: number, resonance: number, params: AtmosphereVisualParams, camera: THREE.Camera) => void;
}

function makeSeededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Builds an articulated stylized white-jade crane mesh (仙鹤) centered at origin,
 * facing +Z with sweeping wings along ±X and vertex color accents (red crown, dark wingtips/tail).
 */
function createCraneGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    colA: [number, number, number],
    colB: [number, number, number] = colA,
    colC: [number, number, number] = colA
  ) => {
    positions.push(...a, ...b, ...c);
    colors.push(...colA, ...colB, ...colC);
  };

  const ivory: [number, number, number] = [0.98, 0.96, 0.91];
  const warmWhite: [number, number, number] = [1.0, 0.98, 0.94];
  const inkTip: [number, number, number] = [0.14, 0.16, 0.2];
  const vermilionCrown: [number, number, number] = [0.88, 0.22, 0.16];
  const goldBeak: [number, number, number] = [0.9, 0.72, 0.34];

  // Slender fuselage diamond + outstretched neck (+Z) + dark tail fan (-Z)
  // Top body
  pushTri([0, 0.16, 0.52], [-0.18, 0.04, 0.05], [0.18, 0.04, 0.05], warmWhite);
  pushTri([0, 0.16, 0.52], [0.18, 0.04, 0.05], [0, 0.08, -0.68], warmWhite, ivory, inkTip);
  pushTri([0, 0.16, 0.52], [0, 0.08, -0.68], [-0.18, 0.04, 0.05], warmWhite, inkTip, ivory);
  // Bottom keel
  pushTri([0, -0.1, 0.48], [0.18, 0.04, 0.05], [-0.18, 0.04, 0.05], ivory);
  pushTri([0, -0.1, 0.48], [0, 0.04, -0.68], [0.18, 0.04, 0.05], ivory, inkTip, ivory);
  pushTri([0, -0.1, 0.48], [-0.18, 0.04, 0.05], [0, 0.04, -0.68], ivory, ivory, inkTip);

  // Graceful long S-neck + red crown head + golden beak
  pushTri([0, 0.14, 0.46], [-0.07, 0.08, 0.46], [0, 0.2, 1.05], warmWhite);
  pushTri([0, 0.14, 0.46], [0, 0.2, 1.05], [0.07, 0.08, 0.46], warmWhite);
  pushTri([0, 0.24, 1.04], [-0.06, 0.18, 0.98], [0.06, 0.18, 0.98], vermilionCrown);
  pushTri([0, 0.21, 1.05], [-0.04, 0.17, 1.04], [0, 0.16, 1.38], goldBeak);
  pushTri([0, 0.21, 1.05], [0, 0.16, 1.38], [0.04, 0.17, 1.04], goldBeak);

  // Trailing black tail feathers & stretched legs
  pushTri([0, 0.06, -0.52], [-0.22, 0.02, -1.06], [0.22, 0.02, -1.06], ivory, inkTip, inkTip);
  pushTri([0, 0.02, -0.52], [0.22, 0.02, -1.06], [-0.22, 0.02, -1.06], ivory, inkTip, inkTip);

  // Sweeping multi-segment articulated wings (subdivided along X so vertex shader bends smoothly!)
  for (const side of [-1, 1]) {
    const stations: Array<[number, number, number, number, [number, number, number]]> = [
      // [x, y, zLead, zTrail, color]
      [0.14, 0.06, 0.34, -0.34, warmWhite],
      [0.56, 0.12, 0.38, -0.44, warmWhite],
      [1.04, 0.1, 0.24, -0.48, ivory],
      [1.52, 0.02, 0.02, -0.42, ivory],
      [1.96, -0.06, -0.22, -0.44, inkTip],
    ];
    for (let i = 0; i < stations.length - 1; i++) {
      const [x0, y0, zl0, zt0, c0] = stations[i];
      const [x1, y1, zl1, zt1, c1] = stations[i + 1];
      const p00: [number, number, number] = [side * x0, y0, zl0];
      const p01: [number, number, number] = [side * x0, y0, zt0];
      const p10: [number, number, number] = [side * x1, y1, zl1];
      const p11: [number, number, number] = [side * x1, y1, zt1];

      // Double-sided wing feathers (top + underside)
      if (side === 1) {
        pushTri(p00, p01, p10, c0, c0, c1);
        pushTri(p10, p01, p11, c1, c0, c1);
        pushTri(p00, p10, p01, c0, c1, c0);
        pushTri(p10, p11, p01, c1, c1, c0);
      } else {
        pushTri(p00, p10, p01, c0, c1, c0);
        pushTri(p10, p11, p01, c1, c1, c0);
        pushTri(p00, p01, p10, c0, c0, c1);
        pushTri(p10, p01, p11, c1, c0, c1);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a traditional tapered Kongming sky lantern geometry (孔明灯).
 */
function createSkyLanternGeometry(): THREE.BufferGeometry {
  // Tapered 6-sided paper lantern: slightly wider upper dome, narrower glowing base rim
  const geo = new THREE.CylinderGeometry(0.36, 0.24, 0.72, 6, 3, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = (y + 0.36) / 0.72; // 0 bottom, 1 top
    const bulge = 1.0 + Math.sin(t * Math.PI) * 0.24;
    pos.setX(i, pos.getX(i) * bulge);
    pos.setZ(i, pos.getZ(i) * bulge);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildCloudSeaAndAtmosphere(textures: PalaceTextureLibrary): EnvironmentBuildResult {
  const group = new THREE.Group();
  group.name = 'CloudSeaAndAtmosphere';
  const rand = makeSeededRand(20261206);

  // =========================================================================
  // 1. PROCEDURAL ATMOSPHERIC SKY DOME (Dawn Sun / Starlit Night / Song Ink)
  // =========================================================================
  const skyUniforms = {
    uTime: { value: 0 },
    uZenith: { value: new THREE.Color('#19335c') },
    uMid: { value: new THREE.Color('#c86446') },
    uHorizon: { value: new THREE.Color('#ffbe6e') },
    uSunColor: { value: new THREE.Color('#fff0c2') },
    uSunDir: { value: new THREE.Vector3(-0.55, 0.22, -0.8).normalize() },
    uStarIntensity: { value: 0.05 },
    uResonance: { value: 0.0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uStarIntensity;
      uniform float uResonance;
      varying vec3 vWorldDir;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
        float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
        float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
        float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = p * 2.04 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.3, 1.0);
        float horizonBand = smoothstep(-0.08, 0.26, h);
        float upperBand = smoothstep(0.14, 0.78, h);

        vec3 col = mix(uHorizon, uMid, horizonBand);
        col = mix(col, uZenith, upperBand);

        // Soft below-horizon cloud-sea bounce tint
        if (h < 0.0) {
          col = mix(uHorizon * 0.72, uZenith * 0.35, clamp(-h * 3.2, 0.0, 1.0));
        }

        // Solar / Lunar disc & restrained atmospheric Mie scattering aura (zero whiteout!)
        vec3 sDir = normalize(uSunDir);
        float sunCos = max(0.0, dot(dir, sDir));
        float sunGlow = pow(sunCos, 8.0) * 0.24 + pow(sunCos, 42.0) * 0.26;
        float sunDisc = smoothstep(0.9972, 0.9994, sunCos) * 0.68;
        col += uSunColor * (sunGlow + sunDisc) * (0.78 + 0.14 * uResonance);

        // High-altitude silk cloud wisps (流云)
        if (h > -0.02) {
          vec2 skyUv = dir.xz / (h + 0.28) * 1.45 + vec2(uTime * 0.008, -uTime * 0.004);
          float wisp = fbm(skyUv * vec2(1.1, 2.2));
          float wispMask = smoothstep(0.46, 0.78, wisp) * smoothstep(-0.02, 0.16, h) * smoothstep(0.92, 0.22, h);
          vec3 wispCol = mix(uHorizon * 0.96, uSunColor * 0.85, pow(sunCos, 2.5) * 0.5);
          col = mix(col, wispCol, wispMask * 0.28);
        }

        // Crisp twinkling celestial starfield & faint Milky Way arc (strong in Night mood)
        if (uStarIntensity > 0.01 && h > 0.02) {
          vec3 grid = floor(dir * 260.0);
          float rnd = hash3(grid);
          float star = smoothstep(0.991, 0.9995, rnd);
          float twinkle = 0.65 + 0.35 * sin(uTime * (2.0 + rnd * 5.0) + rnd * 62.0);
          float elevMask = smoothstep(0.02, 0.24, h);
          vec3 starCol = mix(vec3(0.78, 0.89, 1.0), vec3(1.0, 0.91, 0.72), fract(rnd * 37.0));
          col += starCol * star * twinkle * elevMask * uStarIntensity * 1.65;

          // Milky Way luminous veil
          float galacticBand = exp(-pow((dir.x * 0.55 + dir.y * 0.5 - dir.z * 0.42 - 0.15) * 4.2, 2.0));
          float nebula = fbm(dir.xz * 4.5 + dir.y * 3.0);
          col += vec3(0.28, 0.42, 0.72) * galacticBand * smoothstep(0.35, 0.82, nebula) * elevMask * uStarIntensity * 0.34;
        }

        // Subtle zenith golden radiance lift during Space Resonance (kept cleanly below bloom threshold)
        float zenithHalo = smoothstep(0.38, 0.96, h) * uResonance * 0.11;
        col += vec3(0.96, 0.72, 0.32) * zenithHalo;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 48, 32), skyMat);
  skyDome.name = 'SkyDome';
  group.add(skyDome);

  // =========================================================================
  // 2. MULTI-LAYERED ROLLING NINE-HEAVEN CLOUD SEA (九霄云海, 3 GLSL strata)
  // =========================================================================
  const cloudSeaUniforms = {
    uTime: { value: 0 },
    uLightColor: { value: new THREE.Color('#ffd394') },
    uShadowColor: { value: new THREE.Color('#5a3d5e') },
    uRimColor: { value: new THREE.Color('#fff2cf') },
    uSunDir: { value: new THREE.Vector3(-0.55, 0.22, -0.8).normalize() },
    uResonance: { value: 0 },
  };

  const createCloudLayerMat = (layerIndex: number, opacity: number, waveAmp: number) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: layerIndex === 2,
      side: THREE.FrontSide,
      uniforms: {
        ...cloudSeaUniforms,
        uLayerOffset: { value: layerIndex * 3.7 },
        uOpacity: { value: opacity },
        uWaveAmp: { value: waveAmp },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uLayerOffset;
        uniform float uWaveAmp;
        varying vec3 vWorldPos;
        varying float vBillow;
        varying float vRadial;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash2(i);
          float b = hash2(i + vec2(1.0, 0.0));
          float c = hash2(i + vec2(0.0, 1.0));
          float d = hash2(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = p * 2.03 + vec2(3.1, 1.7);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 pos = position;
          vec4 wp0 = modelMatrix * vec4(pos, 1.0);
          vec2 drift = vec2(uTime * (0.016 + uLayerOffset * 0.0018), uTime * 0.009);
          vec2 p = wp0.xz * 0.0145 + drift + vec2(uLayerOffset, -uLayerOffset * 0.6);

          float warp = fbm(p * 0.85 + vec2(uTime * 0.006, 0.0));
          float billow = fbm(p + vec2(warp * 0.9, -warp * 0.7));

          // Gently surge cloud crests around cliffs & beneath bridges
          float h = (billow - 0.45) * uWaveAmp;
          pos.y += h;

          vec4 wp = modelMatrix * vec4(pos, 1.0);
          vWorldPos = wp.xyz;
          vBillow = billow;
          vRadial = length(wp.xz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uLightColor;
        uniform vec3 uShadowColor;
        uniform vec3 uRimColor;
        uniform vec3 uSunDir;
        uniform float uResonance;
        uniform float uLayerOffset;
        uniform float uOpacity;
        varying vec3 vWorldPos;
        varying float vBillow;
        varying float vRadial;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash2(i);
          float b = hash2(i + vec2(1.0, 0.0));
          float c = hash2(i + vec2(0.0, 1.0));
          float d = hash2(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = p * 2.06 + vec2(5.2, 1.3);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 drift = vec2(uTime * (0.018 + uLayerOffset * 0.002), uTime * 0.01);
          vec2 uv = vWorldPos.xz * 0.022 + drift + vec2(uLayerOffset * 1.3);
          float detail = fbm(uv);
          float detailSun = fbm(uv + normalize(uSunDir.xz + vec2(0.001)) * 0.14);

          // Analytical sunlight slope & silver-lining scattering across billowing ridges
          float crest = clamp(vBillow * 0.65 + detail * 0.45, 0.0, 1.0);
          float sunSlope = clamp((detail - detailSun) * 2.8 + 0.52, 0.0, 1.0);
          float lit = smoothstep(0.24, 0.84, crest * 0.72 + sunSlope * 0.34);

          vec3 col = mix(uShadowColor, uLightColor, lit);
          // Warm glowing golden silver-lining on high cloud peaks + resonance radiance
          float rimMask = smoothstep(0.62, 0.94, crest);
          col = mix(col, uRimColor, rimMask * (0.55 + 0.25 * uResonance));

          // Golden glow reflection from palace core under central chasm
          float palaceGlow = exp(-vRadial * 0.018) * (0.22 + 0.35 * uResonance);
          col += uRimColor * palaceGlow * 0.45;

          // Smooth circular horizon feathering so there is zero hard geometry edge
          float horizonFade = 1.0 - smoothstep(230.0, 440.0, vRadial);
          float wispAlpha = smoothstep(0.22, 0.62, crest);
          float alpha = mix(wispAlpha, 1.0, step(0.85, uOpacity)) * uOpacity * horizonFade;
          if (alpha < 0.01) discard;

          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

  // 3 stacked billowing circular cloud ocean strata
  const cloudLayers: Array<{ y: number; radius: number; segs: number; opacity: number; amp: number }> = [
    { y: -13.5, radius: 440, segs: 96, opacity: 0.68, amp: 8.5 },
    { y: -19.5, radius: 460, segs: 84, opacity: 0.86, amp: 10.5 },
    { y: -27.0, radius: 480, segs: 64, opacity: 1.0, amp: 7.5 },
  ];

  cloudLayers.forEach((cfg, idx) => {
    const geo = new THREE.PlaneGeometry(cfg.radius * 2, cfg.radius * 2, cfg.segs, cfg.segs);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, createCloudLayerMat(idx, cfg.opacity, cfg.amp));
    mesh.position.y = cfg.y;
    mesh.name = `CloudSeaLayer_${idx}`;
    group.add(mesh);
  });

  // =========================================================================
  // 3. DRIFTING VOLUMETRIC MIST CLUSTERS hugging cliff flanks & beneath bridges
  // =========================================================================
  interface CloudPuffData {
    sprite: THREE.Sprite;
    basePos: THREE.Vector3;
    orbitRadius: number;
    angle: number;
    speed: number;
    baseScale: number;
    bobPhase: number;
  }
  const cloudPuffs: CloudPuffData[] = [];
  const puffMatTemplate = new THREE.SpriteMaterial({
    map: textures.cloudPuff,
    color: new THREE.Color('#ffe8cf'),
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  // Strategic cloud puffs swirling right underneath the arched jade bridges and around cliff shoulders
  const puffZones: Array<[number, number, number, number]> = [
    [0, -9.8, 39, 19],
    [-12, -9.2, 41, 18],
    [12, -9.2, 41, 18],
    [-26, -8.5, 18, 20],
    [26, -8.5, 18, 20],
    [-29, -8.0, -14, 18],
    [29, -8.0, -14, 18],
    [0, -8.8, -31, 20],
    [-46, -9.5, -10, 22],
    [46, -9.5, -10, 22],
    [-18, -11.0, 68, 24],
    [18, -11.0, 68, 24],
  ];

  for (let i = 0; i < 64; i++) {
    let bx: number;
    let by: number;
    let bz: number;
    let sc: number;
    if (i < puffZones.length) {
      [bx, by, bz, sc] = puffZones[i];
    } else {
      const ang = rand() * Math.PI * 2;
      const rad = 28 + rand() * 88;
      bx = Math.cos(ang) * rad;
      bz = Math.sin(ang) * rad;
      by = -14.5 + rand() * 8.5;
      sc = 18 + rand() * 24;
    }
    const sp = new THREE.Sprite(puffMatTemplate.clone());
    sp.position.set(bx, by, bz);
    sp.scale.set(sc * 1.75, sc * 0.72, 1);
    group.add(sp);

    cloudPuffs.push({
      sprite: sp,
      basePos: new THREE.Vector3(bx, by, bz),
      orbitRadius: 2.5 + rand() * 5.0,
      angle: rand() * Math.PI * 2,
      speed: 0.04 + rand() * 0.08,
      baseScale: sc,
      bobPhase: rand() * Math.PI * 2,
    });
  }

  // =========================================================================
  // 4. 26 ARTICULATED LUMINOUS WHITE-JADE CRANES (群鹤翔云)
  // =========================================================================
  const craneCount = 26;
  const craneGeo = createCraneGeometry();
  const phaseArr = new Float32Array(craneCount);
  for (let i = 0; i < craneCount; i++) {
    phaseArr[i] = rand() * Math.PI * 2;
  }
  craneGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phaseArr, 1));

  const craneUniforms = {
    uTime: { value: 0 },
    uTint: { value: new THREE.Color('#fff9ed') },
    uSunDir: { value: new THREE.Vector3(-0.55, 0.22, -0.8).normalize() },
  };

  const craneMat = new THREE.ShaderMaterial({
    uniforms: craneUniforms,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute vec3 color;
      uniform float uTime;
      varying vec3 vColor;
      varying vec3 vNormalW;

      void main() {
        vec3 p = position;
        // Articulated graceful crane wingbeat bending smoothly outward along wingspan
        float wingDist = max(0.0, abs(p.x) - 0.14);
        float flap = sin(uTime * 4.2 + aPhase - wingDist * 0.95);
        p.y += flap * pow(wingDist, 1.32) * 0.34;
        // Slight feather tip sweep back during downstroke
        p.z -= abs(flap) * wingDist * 0.06;

        vec4 worldPos = modelMatrix * instanceMatrix * vec4(p, 1.0);
        mat3 instNormalMat = mat3(modelMatrix * instanceMatrix);
        vNormalW = normalize(instNormalMat * normal);
        vColor = color;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTint;
      uniform vec3 uSunDir;
      varying vec3 vColor;
      varying vec3 vNormalW;

      void main() {
        float ndl = dot(normalize(vNormalW), normalize(uSunDir)) * 0.5 + 0.5;
        vec3 lit = vColor * uTint * (0.68 + 0.52 * ndl);
        // Subtle luminous white-jade rim sheen so cranes remain readable even in dusk/night/ink
        lit += uTint * 0.16;
        gl_FragColor = vec4(lit, 1.0);
      }
    `,
  });

  const craneInst = new THREE.InstancedMesh(craneGeo, craneMat, craneCount);
  craneInst.frustumCulled = false;
  craneInst.name = 'WhiteJadeCranes';
  group.add(craneInst);

  interface CraneOrbit {
    radiusX: number;
    radiusZ: number;
    centerX: number;
    centerZ: number;
    baseY: number;
    bobAmp: number;
    speed: number;
    phase: number;
    scale: number;
    dir: 1 | -1;
  }

  const craneOrbits: CraneOrbit[] = [];
  for (let i = 0; i < craneCount; i++) {
    const innerFlock = i < 12;
    craneOrbits.push({
      radiusX: innerFlock ? 22 + rand() * 14 : 38 + rand() * 24,
      radiusZ: innerFlock ? 20 + rand() * 16 : 36 + rand() * 26,
      centerX: (rand() - 0.5) * 6,
      centerZ: innerFlock ? 4 + (rand() - 0.5) * 10 : 6 + (rand() - 0.5) * 16,
      baseY: innerFlock ? 18 + rand() * 16 : 7 + rand() * 22,
      bobAmp: 1.2 + rand() * 2.4,
      speed: (innerFlock ? 0.14 : 0.1) + rand() * 0.06,
      phase: (i / craneCount) * Math.PI * 2 + rand() * 0.4,
      scale: 0.92 + rand() * 0.42,
      dir: i % 3 === 0 ? -1 : 1,
    });
  }

  // =========================================================================
  // 5. 360 RISING GLOWING SKY LANTERNS (千盏孔明灯)
  // =========================================================================
  const skyLanternCount = 360;
  const lanternGeo = createSkyLanternGeometry();
  const lSeedAttr = new Float32Array(skyLanternCount);
  for (let i = 0; i < skyLanternCount; i++) {
    lSeedAttr[i] = rand() * 100.0;
  }
  lanternGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(lSeedAttr, 1));

  const lanternUniforms = {
    uTime: { value: 0 },
    uGlow: { value: 1.0 },
    uResonance: { value: 0.0 },
  };

  const skyLanternMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: lanternUniforms,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      varying float vHeightT;
      varying float vSeed;
      void main() {
        vHeightT = clamp((position.y + 0.36) / 0.72, 0.0, 1.0);
        vSeed = aSeed;
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uGlow;
      uniform float uResonance;
      varying float vHeightT;
      varying float vSeed;

      void main() {
        float flicker = 0.9 + 0.1 * sin(uTime * 5.2 + vSeed * 1.9);
        vec3 coreFlame = vec3(1.0, 0.82, 0.42);
        vec3 silkMid = vec3(0.95, 0.46, 0.14);
        vec3 topRim = vec3(0.76, 0.22, 0.09);
        vec3 col = mix(coreFlame, silkMid, smoothstep(0.06, 0.58, vHeightT));
        col = mix(col, topRim, smoothstep(0.58, 1.0, vHeightT));
        float intensity = (0.95 + 0.45 * (1.0 - vHeightT)) * flicker * uGlow * (1.0 + 0.22 * uResonance);
        gl_FragColor = vec4(col * intensity, 0.94);
      }
    `,
  });

  const skyLanternInst = new THREE.InstancedMesh(lanternGeo, skyLanternMat, skyLanternCount);
  skyLanternInst.frustumCulled = false;
  skyLanternInst.name = 'SkyLanterns';
  group.add(skyLanternInst);

  interface SkyLanternData {
    angle: number;
    radius: number;
    baseY: number;
    riseSpan: number;
    riseSpeed: number;
    swayAmp: number;
    phase: number;
    scale: number;
  }
  const lanternsData: SkyLanternData[] = [];
  for (let i = 0; i < skyLanternCount; i++) {
    // Concentrate lanterns rising around terraces, bridges, South Gate, and drifting up into the Armillary Rings
    const band = rand();
    let rad: number;
    let angle = rand() * Math.PI * 2;
    if (band < 0.35) {
      // Near Grand Palace & Terraces
      rad = 14 + rand() * 24;
    } else if (band < 0.65) {
      // Along South Sky-Bridge & Gate axis
      rad = 26 + rand() * 38;
      angle = (rand() - 0.5) * 1.3 + Math.PI * 0.5; // centered around +Z
    } else {
      // Sweeping wide ring rising through Armillary sphere
      rad = 36 + rand() * 44;
    }
    lanternsData.push({
      angle,
      radius: rad,
      baseY: -6.0 + rand() * 16.0,
      riseSpan: 64.0 + rand() * 34.0,
      riseSpeed: 0.95 + rand() * 1.15,
      swayAmp: 0.9 + rand() * 1.8,
      phase: rand() * 100.0,
      scale: 0.52 + rand() * 0.38,
    });
  }

  // =========================================================================
  // 6. SOFT VOLUMETRIC CELESTIAL GOD-RAYS (天光神芒)
  // =========================================================================
  const godRayUniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color('#ffd98a') },
    uOpacity: { value: 0.16 },
    uResonance: { value: 0.0 },
  };

  const godRayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    uniforms: godRayUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uResonance;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;

      void main() {
        float sideSoft = pow(max(0.0, dot(normalize(vNormalV), normalize(vViewDir))), 2.2);
        float vertical = smoothstep(0.0, 0.38, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
        float streak = 0.65 + 0.35 * sin(vUv.x * 18.84 + uTime * 0.55);
        // Restrained translucent shafts so palace architecture stays razor-sharp (zero whiteout!)
        float alpha = sideSoft * vertical * streak * (uOpacity + uResonance * 0.048);
        gl_FragColor = vec4(uColor * (0.78 + uResonance * 0.16), alpha);
      }
    `,
  });

  const godRaysGroup = new THREE.Group();
  godRaysGroup.name = 'CelestialGodRays';
  // Delicate flanking celestial sunbeams angling across the valleys & outer eaves without veiling the Grand Hall
  const raySpecs: Array<[number, number, number, number, number, number, number]> = [
    [-34, 58, -32, 6, 15, 112, 0.28],
    [34, 58, -32, 6, 15, 112, 0.2],
    [-46, 52, 16, 5, 13, 102, 0.26],
    [48, 52, 14, 5, 13, 102, 0.22],
    [0, 68, -46, 7, 17, 118, 0.24],
  ];
  for (const [x, y, z, tr, br, h, tz] of raySpecs) {
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(tr, br, h, 24, 1, true), godRayMat);
    cone.position.set(x, y, z);
    cone.rotation.z = tz;
    cone.rotation.x = 0.14;
    godRaysGroup.add(cone);
  }
  group.add(godRaysGroup);

  // =========================================================================
  // 7. FLOATING GOLDEN CELESTIAL AURA MOTES (金尘灵气)
  // =========================================================================
  const moteCount = 420;
  const motePositions = new Float32Array(moteCount * 3);
  const motePhases = new Float32Array(moteCount);
  const moteSizes = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = 6 + rand() * 76;
    motePositions[i * 3] = Math.cos(a) * r;
    motePositions[i * 3 + 1] = -4 + rand() * 78;
    motePositions[i * 3 + 2] = Math.sin(a) * r;
    motePhases[i] = rand() * Math.PI * 2;
    moteSizes[i] = 1.4 + rand() * 2.8;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhases, 1));
  moteGeo.setAttribute('aSize', new THREE.BufferAttribute(moteSizes, 1));

  const moteUniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color('#ffda82') },
    uResonance: { value: 0 },
  };
  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: moteUniforms,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSize;
      uniform float uTime;
      uniform float uResonance;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.y += mod(uTime * (0.45 + uResonance * 0.65) + aPhase * 8.0, 56.0) - 18.0;
        p.x += sin(uTime * 0.4 + aPhase) * 1.6;
        p.z += cos(uTime * 0.35 + aPhase) * 1.6;
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        float dist = max(1.0, -mvPos.z);
        gl_PointSize = clamp(aSize * (220.0 / dist), 1.5, 14.0);
        vAlpha = (0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 2.2 + aPhase * 3.0))) * (0.55 + 0.45 * uResonance);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.2);
        gl_FragColor = vec4(uColor * 1.35, glow * vAlpha * 0.72);
      }
    `,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  group.add(motes);

  // Reusable transform objects for per-frame InstancedMesh updates
  const dummy = new THREE.Object3D();
  const posNow = new THREE.Vector3();
  const posNext = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const lookMat = new THREE.Matrix4();
  const bankQuat = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);

  const update = (
    simTime: number,
    resonance: number,
    params: AtmosphereVisualParams,
    _camera: THREE.Camera
  ) => {
    const resSmooth = resonance * resonance * (3 - 2 * resonance);

    // 1. Update Sky Dome
    skyUniforms.uTime.value = simTime;
    skyUniforms.uZenith.value.copy(params.skyZenith);
    skyUniforms.uMid.value.copy(params.skyMid);
    skyUniforms.uHorizon.value.copy(params.skyHorizon);
    skyUniforms.uSunColor.value.copy(params.sunColor);
    skyUniforms.uSunDir.value.copy(params.sunDir);
    skyUniforms.uStarIntensity.value = params.starIntensity;
    skyUniforms.uResonance.value = resSmooth;

    // 2. Update Rolling Cloud Sea
    cloudSeaUniforms.uTime.value = simTime;
    cloudSeaUniforms.uLightColor.value.copy(params.cloudLightColor);
    cloudSeaUniforms.uShadowColor.value.copy(params.cloudShadowColor);
    cloudSeaUniforms.uRimColor.value.copy(params.cloudRimColor);
    cloudSeaUniforms.uSunDir.value.copy(params.sunDir);
    cloudSeaUniforms.uResonance.value = resSmooth;

    // 3. Update Volumetric Mist Puffs
    for (let i = 0; i < cloudPuffs.length; i++) {
      const cp = cloudPuffs[i];
      const a = cp.angle + simTime * cp.speed;
      cp.sprite.position.set(
        cp.basePos.x + Math.cos(a) * cp.orbitRadius,
        cp.basePos.y + Math.sin(simTime * 0.25 + cp.bobPhase) * 1.1,
        cp.basePos.z + Math.sin(a) * cp.orbitRadius
      );
      const sm = cp.sprite.material as THREE.SpriteMaterial;
      sm.color.copy(params.cloudMistTint);
      sm.opacity = params.cloudPuffOpacity * (0.78 + 0.22 * Math.sin(simTime * 0.3 + cp.bobPhase));
    }

    // 4. Update 26 Articulated White-Jade Cranes banking along elliptical flight paths
    craneUniforms.uTime.value = simTime;
    craneUniforms.uTint.value.copy(params.craneTint);
    craneUniforms.uSunDir.value.copy(params.sunDir);

    const evalCranePos = (o: CraneOrbit, t: number, out: THREE.Vector3) => {
      const a = o.phase + t * o.speed * o.dir;
      const x = o.centerX + Math.cos(a) * o.radiusX;
      const z = o.centerZ + Math.sin(a) * o.radiusZ;
      const y = o.baseY + Math.sin(a * 2.0 + o.phase) * o.bobAmp;
      out.set(x, y, z);
    };

    for (let i = 0; i < craneCount; i++) {
      const o = craneOrbits[i];
      evalCranePos(o, simTime, posNow);
      evalCranePos(o, simTime + 0.12, posNext);
      forward.copy(posNext).sub(posNow).normalize();

      dummy.position.copy(posNow);
      lookMat.lookAt(posNext, posNow, THREE.Object3D.DEFAULT_UP);
      dummy.quaternion.setFromRotationMatrix(lookMat);
      // Graceful banking tilt into the curve
      const bankAngle = -o.dir * (0.28 + 0.1 * Math.sin(simTime * 0.7 + o.phase));
      bankQuat.setFromAxisAngle(zAxis, bankAngle);
      dummy.quaternion.multiply(bankQuat);
      dummy.scale.setScalar(o.scale);
      dummy.updateMatrix();
      craneInst.setMatrixAt(i, dummy.matrix);
    }
    craneInst.instanceMatrix.needsUpdate = true;

    // 5. Update 360 Rising Glowing Sky Lanterns (surge gracefully upward on Space Resonance)
    lanternUniforms.uTime.value = simTime;
    lanternUniforms.uGlow.value = params.lanternGlow;
    lanternUniforms.uResonance.value = resSmooth;

    const surgeMult = 1.0 + resSmooth * 1.45;
    for (let i = 0; i < skyLanternCount; i++) {
      const ld = lanternsData[i];
      const prog = ((simTime * ld.riseSpeed * surgeMult + ld.phase * 1.7) % ld.riseSpan) / ld.riseSpan;
      const y = ld.baseY + prog * ld.riseSpan;
      // Subtle inward spiral toward the high celestial armillary rings as lanterns ascend
      const spiralAngle = ld.angle + prog * (0.45 + resSmooth * 0.55) + Math.sin(simTime * 0.35 + ld.phase) * 0.04;
      const r = ld.radius * (1.0 - prog * 0.14);
      const x = Math.cos(spiralAngle) * r + Math.sin(simTime * 0.6 + ld.phase) * ld.swayAmp;
      const z = Math.sin(spiralAngle) * r + Math.cos(simTime * 0.55 + ld.phase) * ld.swayAmp;

      // Fade scale gracefully at birth & zenith disappearance
      const fadeScale = Math.min(1, prog * 9.0) * Math.min(1, (1.0 - prog) * 6.5);
      const sc = ld.scale * params.lanternScale * fadeScale;

      dummy.position.set(x, y, z);
      dummy.rotation.set(
        Math.sin(simTime * 0.9 + ld.phase) * 0.07,
        simTime * 0.25 + ld.phase,
        Math.cos(simTime * 0.8 + ld.phase) * 0.07
      );
      dummy.scale.setScalar(Math.max(0.001, sc));
      dummy.updateMatrix();
      skyLanternInst.setMatrixAt(i, dummy.matrix);
    }
    skyLanternInst.instanceMatrix.needsUpdate = true;

    // 6. Update Celestial God-Rays & Aura Motes
    godRayUniforms.uTime.value = simTime;
    godRayUniforms.uColor.value.copy(params.godRayColor);
    godRayUniforms.uOpacity.value = params.godRayOpacity;
    godRayUniforms.uResonance.value = resSmooth;

    moteUniforms.uTime.value = simTime;
    moteUniforms.uColor.value.copy(params.moteColor);
    moteUniforms.uResonance.value = resSmooth;
  };

  return {
    group,
    craneCount,
    skyLanternCount,
    update,
  };
}
