import * as THREE from 'three';
import { mulberry32 } from './noise';
import { SharedUniforms } from './types';

export interface CloudSeaSystem {
  group: THREE.Group;
}

const CLOUD_DECK_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uWaveScale;
  uniform float uLayerOffset;

  varying vec3 vWorldPos;
  varying float vBillow;
  varying float vRadial;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = rot * p * 2.02;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 pos = position;
    vec4 wpBase = modelMatrix * vec4(pos, 1.0);

    vec2 drift = vec2(uTime * 1.85, uTime * 0.72) * (1.0 + uLayerOffset * 0.45);
    vec2 sampleP = (wpBase.xz + drift) * 0.0085 + vec2(uLayerOffset * 13.7, uLayerOffset * 5.3);
    float h1 = fbm(sampleP);
    float h2 = fbm(sampleP * 2.3 - vec2(uTime * 0.015, -uTime * 0.01));
    float billow = h1 * 0.68 + h2 * 0.32;

    // Sculpted rolling cumulus billows with puffed tops
    float puff = pow(billow, 1.15) * uWaveScale;
    pos.y += puff;

    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    vBillow = billow;
    vRadial = length(wp.xz);

    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CLOUD_DECK_FRAG = /* glsl */ `
  precision highp float;

  varying vec3 vWorldPos;
  varying float vBillow;
  varying float vRadial;

  uniform float uTime;
  uniform float uNightMix;
  uniform float uSunsetMix;
  uniform vec3 uSunDir;
  uniform vec3 uFogColor;
  uniform vec3 uPulseOrigin;
  uniform float uPulseRadius;
  uniform float uPulseStrength;
  uniform float uPulseWidth;
  uniform float uIsUpperVeil;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = rot * p * 2.05;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 drift = vec2(uTime * 1.9, uTime * 0.72) * (1.0 + uIsUpperVeil * 0.55);
    vec2 p = (vWorldPos.xz + drift) * (uIsUpperVeil > 0.5 ? 0.0135 : 0.0105);

    float d0 = fbm(p);
    float dDetail = fbm(p * 2.6 + vec2(d0 * 1.15, -d0 * 0.85));
    float density = clamp(vBillow * 0.52 + d0 * 0.30 + dDetail * 0.28, 0.0, 1.0);

    // Procedural finite-difference billow normal for crisp sunlit cumulus crests
    float eps = 0.14;
    float dx = fbm(p + vec2(eps, 0.0)) - d0;
    float dz = fbm(p + vec2(0.0, eps)) - d0;
    vec3 N = normalize(vec3(-dx * 4.2, 1.0, -dz * 4.2));

    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndl = clamp(dot(N, L) * 0.55 + 0.45, 0.0, 1.0);
    // Henyey-Greenstein-inspired forward solar silver-lining glow
    float sunForward = pow(max(dot(-V, L), 0.0), 4.0);
    float crest = smoothstep(0.32, 0.82, density);

    float dayWeight = clamp(1.0 - uNightMix - uSunsetMix, 0.0, 1.0);

    // 1) Morning: sculpted warm golden-ivory sunlit cumulus crests over deep cool slate-teal valley troughs!
    vec3 mTrough = vec3(0.15, 0.34, 0.47);
    vec3 mMid = vec3(0.50, 0.68, 0.76);
    vec3 mCrest = vec3(1.0, 0.95, 0.84);
    vec3 mCol = mix(mTrough, mMid, smoothstep(0.16, 0.52, density));
    mCol = mix(mCol, mCrest, smoothstep(0.42, 0.84, crest * 0.78 + ndl * 0.38));
    mCol += vec3(1.0, 0.86, 0.56) * (sunForward * 0.38 + pow(crest, 1.8) * ndl * 0.28);

    // 2) Pandora Night: deep obsidian-indigo cloud abyss with cool moonlit sapphire crests
    vec3 nTrough = vec3(0.015, 0.038, 0.095);
    vec3 nCrest = vec3(0.09, 0.24, 0.44);
    vec3 nCol = mix(nTrough, nCrest, clamp(crest * 0.82 + ndl * 0.25, 0.0, 1.0));
    nCol += vec3(0.18, 0.54, 0.86) * (sunForward * 0.18 + pow(crest, 2.6) * 0.16);

    // 3) Sunset: brooding deep violet-indigo troughs beneath incandescent crimson & molten gold crests
    vec3 sTrough = vec3(0.10, 0.055, 0.17);
    vec3 sMid = vec3(0.68, 0.22, 0.24);
    vec3 sCrest = vec3(1.0, 0.70, 0.34);
    vec3 sCol = mix(sTrough, sMid, smoothstep(0.20, 0.58, density));
    sCol = mix(sCol, sCrest, smoothstep(0.50, 0.88, density * 0.72 + ndl * 0.46));
    sCol += vec3(1.0, 0.54, 0.22) * sunForward * 0.50;

    vec3 col = mCol * dayWeight + nCol * uNightMix + sCol * uSunsetMix;

    // Bioluminescent Pulse Tide shimmer reflecting softly across the mist ocean
    float pDist = length(vWorldPos - uPulseOrigin);
    float pBand = exp(-pow((pDist - uPulseRadius) / max(uPulseWidth * 1.4, 1.0), 2.0)) * uPulseStrength;
    col += mix(vec3(0.20, 0.72, 1.0), vec3(0.64, 0.40, 1.0), 0.35) * pBand * 0.42;

    // Seamless horizon aerial perspective fade into sky fog (preserve rich foreground cloud relief!)
    float horizonFade = smoothstep(280.0, 680.0, vRadial);
    col = mix(col, uFogColor, horizonFade);

    if (uIsUpperVeil > 0.5) {
      // Wispy upper drift veil wraps softly around lower island keels
      float wispAlpha = smoothstep(0.42, 0.82, density) * (1.0 - smoothstep(260.0, 500.0, vRadial));
      float camSoft = smoothstep(6.0, 26.0, length(cameraPosition - vWorldPos));
      float a = wispAlpha * camSoft * (0.42 * dayWeight + 0.32 * uNightMix + 0.46 * uSunsetMix);
      if (a < 0.01) discard;
      gl_FragColor = vec4(col, a);
    } else {
      float edgeAlpha = 1.0 - smoothstep(560.0, 720.0, vRadial);
      gl_FragColor = vec4(col, edgeAlpha);
    }
  }
`;

const BANK_VERT = /* glsl */ `
  attribute vec3 aOrigin;
  attribute vec4 aBankParams; // x = scaleX, y = scaleY, z = driftSpeed, w = phase

  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vPhase;

  void main() {
    vUv = uv;
    vPhase = aBankParams.w;

    // Continuous gentle horizontal wind drift wrapping smoothly across the valley
    vec3 center = aOrigin;
    float wrapSpan = 420.0;
    float shiftedX = mod(center.x + uTime * aBankParams.z + wrapSpan * 0.5, wrapSpan) - wrapSpan * 0.5;
    center.x = shiftedX;
    center.y += sin(uTime * 0.28 + aBankParams.w) * 1.6;

    // Camera-facing wide billowing cloud bank sprite
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 worldPos = center + right * (position.x * aBankParams.x) + up * (position.y * aBankParams.y);
    vWorldPos = worldPos;

    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const BANK_FRAG = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vPhase;

  uniform sampler2D uMistTex;
  uniform float uNightMix;
  uniform float uSunsetMix;
  uniform vec3 uSunDir;
  uniform vec3 uFogColor;
  uniform vec3 uPulseOrigin;
  uniform float uPulseRadius;
  uniform float uPulseStrength;
  uniform float uPulseWidth;

  void main() {
    vec4 tex = texture2D(uMistTex, vUv);
    if (tex.a < 0.02) discard;

    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);
    float sunForward = pow(max(dot(-V, L), 0.0), 3.0);
    float topGrad = smoothstep(0.08, 0.88, vUv.y);

    float dayWeight = clamp(1.0 - uNightMix - uSunsetMix, 0.0, 1.0);
    vec3 mCol = mix(vec3(0.46, 0.64, 0.72), vec3(0.98, 0.94, 0.85), topGrad * 0.8 + 0.15) * tex.rgb;
    mCol += vec3(1.0, 0.88, 0.64) * sunForward * 0.25;

    vec3 nCol = mix(vec3(0.04, 0.11, 0.22), vec3(0.18, 0.42, 0.64), topGrad * 0.75 + 0.15) * tex.rgb;
    nCol += vec3(0.24, 0.68, 0.98) * sunForward * 0.18;

    vec3 sCol = mix(vec3(0.20, 0.11, 0.25), vec3(1.0, 0.66, 0.36), topGrad * 0.82 + 0.12) * tex.rgb;
    sCol += vec3(1.0, 0.56, 0.25) * sunForward * 0.42;

    vec3 col = mCol * dayWeight + nCol * uNightMix + sCol * uSunsetMix;

    float pDist = length(vWorldPos - uPulseOrigin);
    float pBand = exp(-pow((pDist - uPulseRadius) / max(uPulseWidth * 1.4, 1.0), 2.0)) * uPulseStrength;
    col += vec3(0.32, 0.82, 1.1) * pBand * 0.48;

    float camDist = length(cameraPosition - vWorldPos);
    float nearFade = smoothstep(14.0, 44.0, camDist);
    float farFade = 1.0 - smoothstep(230.0, 440.0, length(vWorldPos.xz));
    col = mix(col, uFogColor, smoothstep(120.0, 380.0, camDist) * 0.55);

    float alpha = tex.a * nearFade * farFade * (0.28 * dayWeight + 0.22 * uNightMix + 0.34 * uSunsetMix);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createCloudSeaSystem(
  shared: SharedUniforms,
  mistTexture: THREE.CanvasTexture
): CloudSeaSystem {
  const group = new THREE.Group();
  group.name = 'RollingCloudSea';

  // 1. Primary sculpted rolling cumulus ocean deck
  const mainGeo = new THREE.PlaneGeometry(1480, 1480, 136, 136);
  mainGeo.rotateX(-Math.PI / 2);
  const mainMat = new THREE.ShaderMaterial({
    vertexShader: CLOUD_DECK_VERT,
    fragmentShader: CLOUD_DECK_FRAG,
    transparent: true,
    depthWrite: true,
    fog: false,
    uniforms: {
      uTime: shared.uTime,
      uWaveScale: { value: 34.0 },
      uLayerOffset: { value: 0.0 },
      uNightMix: shared.uNightMix,
      uSunsetMix: shared.uSunsetMix,
      uSunDir: shared.uSunDir,
      uFogColor: shared.uFogColor,
      uPulseOrigin: shared.uPulseOrigin,
      uPulseRadius: shared.uPulseRadius,
      uPulseStrength: shared.uPulseStrength,
      uPulseWidth: shared.uPulseWidth,
      uIsUpperVeil: { value: 0.0 },
    },
  });
  const mainDeck = new THREE.Mesh(mainGeo, mainMat);
  mainDeck.position.y = -42;
  mainDeck.frustumCulled = false;
  mainDeck.renderOrder = -2;
  group.add(mainDeck);

  // 2. Translucent upper swirling mist veil wrapping around lower floating rock tips
  const veilGeo = new THREE.PlaneGeometry(1080, 1080, 84, 84);
  veilGeo.rotateX(-Math.PI / 2);
  const veilMat = new THREE.ShaderMaterial({
    vertexShader: CLOUD_DECK_VERT,
    fragmentShader: CLOUD_DECK_FRAG,
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: shared.uTime,
      uWaveScale: { value: 14.0 },
      uLayerOffset: { value: 1.0 },
      uNightMix: shared.uNightMix,
      uSunsetMix: shared.uSunsetMix,
      uSunDir: shared.uSunDir,
      uFogColor: shared.uFogColor,
      uPulseOrigin: shared.uPulseOrigin,
      uPulseRadius: shared.uPulseRadius,
      uPulseStrength: shared.uPulseStrength,
      uPulseWidth: shared.uPulseWidth,
      uIsUpperVeil: { value: 1.0 },
    },
  });
  const veilDeck = new THREE.Mesh(veilGeo, veilMat);
  veilDeck.position.y = -27;
  veilDeck.frustumCulled = false;
  veilDeck.renderOrder = 1;
  group.add(veilDeck);

  // 3. 136 Volumetric Floating 3D Cloud Banks drifting lazily between lower mountain chasms
  const rng = mulberry32(99317);
  const bankCount = 136;
  const origins = new Float32Array(bankCount * 3);
  const bankParams = new Float32Array(bankCount * 4);

  for (let i = 0; i < bankCount; i++) {
    const ring = i < 42 ? 0 : i < 94 ? 1 : 2;
    const ang = rng() * Math.PI * 2;
    const minR = ring === 0 ? 34 : ring === 1 ? 85 : 155;
    const maxR = ring === 0 ? 95 : ring === 1 ? 175 : 290;
    const r = minR + rng() * (maxR - minR);

    origins[i * 3] = Math.cos(ang) * r;
    origins[i * 3 + 1] = -30 + rng() * (ring === 0 ? 18 : 34);
    origins[i * 3 + 2] = Math.sin(ang) * r;

    const w = (ring === 0 ? 36 : ring === 1 ? 56 : 82) * (0.75 + rng() * 0.65);
    const h = w * (0.44 + rng() * 0.22);
    bankParams[i * 4] = w;
    bankParams[i * 4 + 1] = h;
    bankParams[i * 4 + 2] = 0.8 + rng() * 1.6;
    bankParams[i * 4 + 3] = rng() * Math.PI * 2;
  }

  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const bankGeo = new THREE.InstancedBufferGeometry();
  bankGeo.index = baseQuad.index;
  bankGeo.attributes.position = baseQuad.attributes.position;
  bankGeo.attributes.uv = baseQuad.attributes.uv;
  bankGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(origins, 3));
  bankGeo.setAttribute('aBankParams', new THREE.InstancedBufferAttribute(bankParams, 4));
  bankGeo.instanceCount = bankCount;

  const bankMat = new THREE.ShaderMaterial({
    vertexShader: BANK_VERT,
    fragmentShader: BANK_FRAG,
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: shared.uTime,
      uMistTex: { value: mistTexture },
      uNightMix: shared.uNightMix,
      uSunsetMix: shared.uSunsetMix,
      uSunDir: shared.uSunDir,
      uFogColor: shared.uFogColor,
      uPulseOrigin: shared.uPulseOrigin,
      uPulseRadius: shared.uPulseRadius,
      uPulseStrength: shared.uPulseStrength,
      uPulseWidth: shared.uPulseWidth,
    },
  });

  const bankMesh = new THREE.Mesh(bankGeo, bankMat);
  bankMesh.name = 'VolumetricCloudBanks';
  bankMesh.frustumCulled = false;
  bankMesh.renderOrder = 1;
  group.add(bankMesh);

  return { group };
}
