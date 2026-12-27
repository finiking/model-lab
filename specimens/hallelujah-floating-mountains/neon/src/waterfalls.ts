import * as THREE from 'three';
import { ISLAND_SPECS, WATERFALL_SPECS } from './layout';
import { mulberry32 } from './noise';
import { SharedUniforms, WaterfallSpec } from './types';

export interface WaterfallSystem {
  group: THREE.Group;
  count: number;
  update: (time: number, getIslandOffsetY: (id: string) => number) => void;
}

const WATERFALL_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uIslandBobY;
  uniform float uSeed;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNorm;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Anchor top lip tightly to parent island levitation; bottom plunge settles into mist basin
    float topPin = 1.0 - smoothstep(0.0, 0.85, uv.y);
    pos.y += uIslandBobY * topPin;

    // Subtle organic wind billow & cascade flutter along the falling curtain
    float flutterMask = sin(uv.y * 3.14159265);
    float swayX = sin(uTime * 1.45 - uv.y * 5.2 + uSeed) * 0.42 * flutterMask;
    float swayZ = cos(uTime * 1.18 - uv.y * 4.4 + uSeed * 1.7) * 0.36 * flutterMask;
    pos.x += swayX;
    pos.z += swayZ;

    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    vWorldNorm = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATERFALL_FRAG = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNorm;

  uniform float uTime;
  uniform float uNightMix;
  uniform float uSunsetMix;
  uniform float uBiolumeIntensity;
  uniform vec3 uPulseOrigin;
  uniform float uPulseRadius;
  uniform float uPulseStrength;
  uniform float uPulseWidth;
  uniform vec3 uSunDir;
  uniform vec3 uFogColor;
  uniform float uSeed;
  uniform float uVeilLayer; // 0.0 = dense inner core, 1.0 = airy outer spray veil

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
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = p * vec2(2.04, 1.95) + vec2(7.3, 3.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 N = normalize(vWorldNorm);
    vec3 L = normalize(uSunDir);

    // Dual-speed scrolling vertical aerated foam streaks
    float speed1 = mix(0.88, 0.68, uVeilLayer);
    float speed2 = mix(1.42, 1.12, uVeilLayer);

    float lateralWarp = (noise2(vec2(vUv.x * 4.0 + uSeed, vUv.y * 5.0 - uTime * 0.7)) - 0.5) * 0.14;
    vec2 flowUv1 = vec2((vUv.x + lateralWarp) * 6.5 + uSeed, vUv.y * 4.2 - uTime * speed1);
    vec2 flowUv2 = vec2((vUv.x - lateralWarp * 0.8) * 13.0 + uSeed * 2.1, vUv.y * 8.4 - uTime * speed2);

    float n1 = fbm(flowUv1);
    float n2 = fbm(flowUv2);
    float foamRibbon = smoothstep(0.28, 0.78, n1 * 0.62 + n2 * 0.48);
    float fineStreaks = smoothstep(0.45, 0.92, n2);

    // Bright churning lip crest at cliff overhang + misty plume breakup near bottom plunge
    float crestFoam = smoothstep(0.14, 0.01, vUv.y) * (0.7 + 0.3 * n2);
    float plungeDissolve = smoothstep(1.0, 0.72, vUv.y);
    float topFade = smoothstep(0.0, 0.035, vUv.y);

    // Feathered irregular horizontal edges so waterfall never looks like a hard ribbon strip
    float edgeDist = min(vUv.x, 1.0 - vUv.x);
    float edgeMask = smoothstep(0.0, 0.24 + n1 * 0.14, edgeDist);

    // Fresnel rim & backlit sunlight transmission through aerated falling water
    float ndv = abs(dot(N, V));
    float fresnel = pow(1.0 - ndv, 2.2);
    float backLit = pow(max(dot(-V, L), 0.0), 3.0);

    float dayWeight = clamp(1.0 - uNightMix - uSunsetMix, 0.0, 1.0);

    // Morning: luminous silver-aqua core with sunlit pearl-gold foam highlights
    vec3 mWater = mix(vec3(0.42, 0.78, 0.88), vec3(0.95, 0.97, 0.96), foamRibbon * 0.85 + crestFoam * 0.6);
    mWater += vec3(1.0, 0.90, 0.68) * (backLit * 0.48 + fresnel * 0.32 + fineStreaks * 0.18);

    // Night: electric Pandora cyan-sapphire glowing water with jewel cyan-violet shimmer (clean, zero whiteout!)
    vec3 nWater = mix(vec3(0.06, 0.48, 0.84), vec3(0.32, 0.86, 1.02), foamRibbon * 0.85 + crestFoam * 0.55);
    nWater += vec3(0.28, 0.64, 1.02) * (fresnel * 0.36 + fineStreaks * 0.24);

    // Sunset: warm apricot-silver water ignited by crimson-amber rim light
    vec3 sWater = mix(vec3(0.54, 0.44, 0.56), vec3(1.0, 0.82, 0.64), foamRibbon * 0.82 + crestFoam * 0.55);
    sWater += vec3(1.0, 0.58, 0.28) * (backLit * 0.62 + fresnel * 0.42 + fineStreaks * 0.22);

    vec3 col = mWater * dayWeight + nWater * uNightMix + sWater * uSunsetMix;

    // Synchronized Bioluminescent Pulse Tide surging cleanly down each cascade
    float pDist = length(vWorldPos - uPulseOrigin);
    float pBand = exp(-pow((pDist - uPulseRadius) / max(uPulseWidth, 1.0), 2.0)) * uPulseStrength;
    col += mix(vec3(0.22, 0.78, 1.05), vec3(0.68, 0.44, 1.05), 0.35) * pBand * 0.68;

    // Aerial perspective distance fog blend
    float camDist = length(cameraPosition - vWorldPos);
    float fogFactor = smoothstep(85.0, 390.0, camDist);
    col = mix(col, uFogColor, fogFactor * (0.58 - uNightMix * 0.25));

    float baseAlpha = mix(0.78, 0.38, uVeilLayer);
    float density = mix(0.35, 1.0, foamRibbon * 0.7 + crestFoam * 0.55 + fineStreaks * 0.35);
    float alpha = edgeMask * topFade * plungeDissolve * density * baseAlpha;
    alpha = clamp(alpha + pBand * 0.14 * edgeMask * plungeDissolve, 0.0, 0.92);

    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const MIST_VERT = /* glsl */ `
  attribute vec3 aOffset;
  attribute vec4 aParams; // x = scale, y = phase, z = speed, w = islandBobAmp

  uniform float uTime;
  uniform float uIslandBob;

  varying vec2 vUv;
  varying float vAlphaLife;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    float phase = aParams.y;
    float speed = aParams.z;
    float life = fract(uTime * speed + phase);

    // Rising billowing mist lifecycle: emerge -> expand -> drift upward -> dissolve smoothly
    float scale = aParams.x * (0.62 + life * 0.82);
    vec3 center = aOffset;
    center.y += life * (aParams.x * 0.72) + uIslandBob * aParams.w;
    center.x += sin(uTime * 0.55 + phase * 6.283) * (aParams.x * 0.16) + life * 2.2;
    center.z += cos(uTime * 0.48 + phase * 6.283) * (aParams.x * 0.16) + life * 1.4;

    // Camera-facing spherical billboard
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

    // Gentle swirl rotation per puff
    float rot = (phase * 6.283) + life * 0.85 * (mod(phase * 17.0, 2.0) > 1.0 ? 1.0 : -1.0);
    float cr = cos(rot);
    float sr = sin(rot);
    vec2 local = position.xy * scale;
    vec2 rotated = vec2(local.x * cr - local.y * sr, local.x * sr + local.y * cr);

    vec3 worldPos = center + right * rotated.x + up * rotated.y;
    vWorldPos = worldPos;
    vAlphaLife = sin(life * 3.14159265);

    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const MIST_FRAG = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  varying float vAlphaLife;
  varying vec3 vWorldPos;

  uniform sampler2D uMistTex;
  uniform float uNightMix;
  uniform float uSunsetMix;
  uniform vec3 uPulseOrigin;
  uniform float uPulseRadius;
  uniform float uPulseStrength;
  uniform float uPulseWidth;
  uniform vec3 uFogColor;

  void main() {
    vec4 tex = texture2D(uMistTex, vUv);
    if (tex.a < 0.02) discard;

    float dayWeight = clamp(1.0 - uNightMix - uSunsetMix, 0.0, 1.0);
    vec3 mCol = vec3(0.95, 0.94, 0.88) * tex.rgb;
    vec3 nCol = vec3(0.24, 0.72, 0.98) * (0.65 + 0.55 * tex.r);
    vec3 sCol = vec3(1.0, 0.68, 0.48) * tex.rgb;

    vec3 col = mCol * dayWeight + nCol * uNightMix + sCol * uSunsetMix;

    float pDist = length(vWorldPos - uPulseOrigin);
    float pBand = exp(-pow((pDist - uPulseRadius) / max(uPulseWidth, 1.0), 2.0)) * uPulseStrength;
    col += vec3(0.38, 0.86, 1.15) * pBand * 0.85;

    float camDist = length(cameraPosition - vWorldPos);
    float nearFade = smoothstep(8.0, 22.0, camDist);
    float fogFactor = smoothstep(95.0, 380.0, camDist);
    col = mix(col, uFogColor, fogFactor * 0.55);

    float alpha = tex.a * vAlphaLife * nearFade * (0.42 * dayWeight + 0.38 * uNightMix + 0.44 * uSunsetMix);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.75));
  }
`;

/** Builds a smooth parabolic arched waterfall curtain geometry */
function buildWaterfallRibbonGeometry(
  worldStart: THREE.Vector3,
  spec: WaterfallSpec,
  outwardOffset: number,
  widthScale: number
): THREE.BufferGeometry {
  const segX = 18;
  const segY = 44;
  const stride = segX + 1;
  const vertCount = (segY + 1) * stride;

  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  const dirLen = Math.hypot(spec.outwardDir[0], spec.outwardDir[1]) || 1;
  const dx = spec.outwardDir[0] / dirLen;
  const dz = spec.outwardDir[1] / dirLen;
  // Perpendicular tangent along waterfall width
  const tx = -dz;
  const tz = dx;

  const totalDrop = Math.max(8, worldStart.y - spec.plungeY);

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY; // 0 = cliff crest, 1 = deep mist plunge
    // Parabolic ballistic throw away from cliff face
    const throwFactor = 1.0 - Math.exp(-v * 2.55);
    const forward = spec.throwDist * throwFactor + outwardOffset;
    // Accelerating gravity curve near lip transitioning to near-vertical plunge
    const dropFactor = Math.pow(v, 1.24);
    const cy = worldStart.y - totalDrop * dropFactor;
    const cx = worldStart.x + dx * forward;
    const cz = worldStart.z + dz * forward;

    const curHalfW = (spec.crestWidth + (spec.bottomWidth - spec.crestWidth) * Math.pow(v, 0.85)) * 0.5 * widthScale;

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const s = u * 2 - 1; // -1..+1 across stream width
      // Slight convex cylindrical arch cross-section so waterfall has rich 3D volume from side angles
      const archBulge = (1.0 - s * s) * (1.2 + v * 1.4);

      const px = cx + tx * s * curHalfW + dx * archBulge;
      const pz = cz + tz * s * curHalfW + dz * archBulge;

      const idx = iy * stride + ix;
      positions[idx * 3] = px;
      positions[idx * 3 + 1] = cy;
      positions[idx * 3 + 2] = pz;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  const indices: number[] = [];
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createWaterfallSystem(
  shared: SharedUniforms,
  mistTexture: THREE.CanvasTexture
): WaterfallSystem {
  const group = new THREE.Group();
  group.name = 'SkyWaterfalls';

  const islandMap = new Map(ISLAND_SPECS.map((s) => [s.id, s]));
  const perWaterfallBindings: Array<{
    islandId: string;
    bobUniform: { value: number };
    mistBobUniform?: { value: number };
  }> = [];

  const mistOffsets: number[] = [];
  const mistParams: number[] = [];
  const rng = mulberry32(88421);

  WATERFALL_SPECS.forEach((wf, idx) => {
    const island = islandMap.get(wf.islandId);
    if (!island) return;

    const worldStart = new THREE.Vector3(
      island.position[0] + wf.startLocal[0],
      island.position[1] + wf.startLocal[1],
      island.position[2] + wf.startLocal[2]
    );
    const bobUniform = { value: 0 };

    // Inner core torrent + outer misty aerated spray curtain
    const layers: Array<{ offset: number; widthScale: number; veil: number; order: number }> = [
      { offset: 0.0, widthScale: 1.0, veil: 0.0, order: 2 },
      { offset: 1.15, widthScale: 1.24, veil: 1.0, order: 3 },
    ];

    for (const layer of layers) {
      const geo = buildWaterfallRibbonGeometry(worldStart, wf, layer.offset, layer.widthScale);
      const mat = new THREE.ShaderMaterial({
        vertexShader: WATERFALL_VERT,
        fragmentShader: WATERFALL_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        uniforms: {
          uTime: shared.uTime,
          uNightMix: shared.uNightMix,
          uSunsetMix: shared.uSunsetMix,
          uBiolumeIntensity: shared.uBiolumeIntensity,
          uPulseOrigin: shared.uPulseOrigin,
          uPulseRadius: shared.uPulseRadius,
          uPulseStrength: shared.uPulseStrength,
          uPulseWidth: shared.uPulseWidth,
          uSunDir: shared.uSunDir,
          uFogColor: shared.uFogColor,
          uIslandBobY: bobUniform,
          uSeed: { value: idx * 3.7 + layer.veil * 11.3 },
          uVeilLayer: { value: layer.veil },
        },
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = layer.order;
      mesh.frustumCulled = false;
      group.add(mesh);
    }

    perWaterfallBindings.push({ islandId: wf.islandId, bobUniform });

    // Compute plunge impact center & spawn billowing volumetric splash mist puffs
    const dirLen = Math.hypot(wf.outwardDir[0], wf.outwardDir[1]) || 1;
    const dx = wf.outwardDir[0] / dirLen;
    const dz = wf.outwardDir[1] / dirLen;
    const plungeX = worldStart.x + dx * (wf.throwDist * 0.94);
    const plungeZ = worldStart.z + dz * (wf.throwDist * 0.94);

    // Subtle crest spray hugging the cliff lip (soft, never circular dots)
    for (let c = 0; c < 2; c++) {
      mistOffsets.push(
        worldStart.x + dx * 2.2 + (rng() - 0.5) * wf.crestWidth * 0.8,
        worldStart.y - 4.2 - rng() * 3.0,
        worldStart.z + dz * 2.2 + (rng() - 0.5) * wf.crestWidth * 0.8
      );
      mistParams.push(
        wf.crestWidth * (1.8 + rng() * 0.9),
        rng(),
        0.14 + rng() * 0.1,
        0.0
      );
    }

    // Main billowing splash cloud plumes at plunge impact
    const puffCount = wf.isUpperTier ? 14 : 20;
    for (let p = 0; p < puffCount; p++) {
      const ang = rng() * Math.PI * 2;
      const spread = (0.15 + rng() * 0.95) * (wf.mistScale * 0.52);
      mistOffsets.push(
        plungeX + Math.cos(ang) * spread,
        wf.plungeY + (rng() - 0.25) * (wf.mistScale * 0.36),
        plungeZ + Math.sin(ang) * spread
      );
      mistParams.push(
        wf.mistScale * (0.78 + rng() * 0.72),
        rng(),
        0.07 + rng() * 0.08,
        0.0
      );
    }
  });

  // Single instanced draw call for all billowing waterfall splash mist clouds
  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = baseQuad.index;
  instGeo.attributes.position = baseQuad.attributes.position;
  instGeo.attributes.uv = baseQuad.attributes.uv;
  instGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(new Float32Array(mistOffsets), 3));
  instGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(new Float32Array(mistParams), 4));
  instGeo.instanceCount = mistOffsets.length / 3;

  const mistMat = new THREE.ShaderMaterial({
    vertexShader: MIST_VERT,
    fragmentShader: MIST_FRAG,
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: shared.uTime,
      uIslandBob: { value: 0 },
      uMistTex: { value: mistTexture },
      uNightMix: shared.uNightMix,
      uSunsetMix: shared.uSunsetMix,
      uPulseOrigin: shared.uPulseOrigin,
      uPulseRadius: shared.uPulseRadius,
      uPulseStrength: shared.uPulseStrength,
      uPulseWidth: shared.uPulseWidth,
      uFogColor: shared.uFogColor,
    },
  });

  const mistMesh = new THREE.Mesh(instGeo, mistMat);
  mistMesh.name = 'WaterfallSplashMist';
  mistMesh.frustumCulled = false;
  mistMesh.renderOrder = 5;
  group.add(mistMesh);

  const update = (_time: number, getIslandOffsetY: (id: string) => number) => {
    for (const b of perWaterfallBindings) {
      b.bobUniform.value = getIslandOffsetY(b.islandId);
    }
  };

  return {
    group,
    count: WATERFALL_SPECS.length,
    update,
  };
}
