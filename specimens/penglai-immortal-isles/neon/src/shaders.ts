import * as THREE from 'three';

const GLSL_UTILS = /* glsl */ `
float safePow(float x, float y) {
  return pow(max(x, 1e-5), y);
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm4(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += amp * vnoise(p);
    p = m * p * 2.04 + vec2(17.1, 31.7);
    amp *= 0.5;
  }
  return v;
}
`;

export function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color('#1d5a7c') },
      uMid: { value: new THREE.Color('#68b6ba') },
      uHorizon: { value: new THREE.Color('#f4d4a4') },
      uNadir: { value: new THREE.Color('#4c7d8a') },
      uSunColor: { value: new THREE.Color('#ffe8bc') },
      uSunDir: { value: new THREE.Vector3(0.36, 0.42, -0.83).normalize() },
      uSunSize: { value: 0.042 },
      uStarIntensity: { value: 0.0 },
      uResonance: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uNadir;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uSunSize;
      uniform float uStarIntensity;
      uniform float uResonance;
      varying vec3 vWorldDir;

      ${GLSL_UTILS}

      void main() {
        vec3 dir = normalize(vWorldDir + vec3(1e-6));
        float h = dir.y;

        vec3 col = mix(uHorizon, uMid, smoothstep(-0.04, 0.28, h));
        col = mix(col, uZenith, smoothstep(0.22, 0.85, h));
        col = mix(uNadir, col, smoothstep(-0.42, -0.02, h));

        // Painted high-altitude silk cirrus wisps
        if (h > -0.02) {
          vec2 uv = dir.xz / (h + 0.24) * 1.15;
          float c1 = fbm4(uv * 1.2 + vec2(uTime * 0.008, -uTime * 0.004));
          float c2 = fbm4(uv * 2.4 - vec2(uTime * 0.011, uTime * 0.005) + vec2(c1 * 1.4));
          float wisp = smoothstep(0.46, 0.82, c2) * smoothstep(-0.02, 0.16, h) * smoothstep(0.92, 0.22, h);
          vec3 wispCol = mix(uHorizon, uSunColor, 0.45);
          col = mix(col, wispCol, wisp * 0.34);
        }

        // Sun / Moon disc & balanced Mie aureole (safePow guarantees zero NaN!)
        vec3 sunDir = normalize(uSunDir + vec3(1e-6));
        float cosTheta = clamp(dot(dir, sunDir), 0.0, 1.0);
        float haloWide = safePow(cosTheta, 6.0) * 0.26;
        float haloMid = safePow(cosTheta, 42.0) * 0.46;
        float disc = smoothstep(cos(uSunSize * 1.25), cos(uSunSize * 0.65), cosTheta);
        col += uSunColor * (haloWide + haloMid + disc * 0.95);

        // Starry firmament & Milky Way arc (星河) in night / twilight moods
        if (uStarIntensity > 0.01 && h > -0.05) {
          float skyMask = smoothstep(-0.02, 0.20, h) * uStarIntensity;
          float bandCoord = dot(dir, normalize(vec3(0.42, 0.55, 0.72)));
          float band = exp(-bandCoord * bandCoord * 11.0);
          float safeZ = abs(dir.z) < 1e-4 ? 1e-4 : dir.z;
          vec2 starUv = vec2(atan(dir.x, safeZ) * 28.0, asin(clamp(dir.y, -0.999, 0.999)) * 28.0);
          float mwNoise = fbm4(starUv * 0.25 + vec2(3.2, 1.7));
          vec3 mwCol = mix(vec3(0.28, 0.54, 0.92), vec3(0.56, 0.88, 0.98), mwNoise);
          col += mwCol * band * smoothstep(0.30, 0.78, mwNoise) * 0.48 * skyMask;

          vec2 cell = floor(starUv * 3.8);
          vec2 f = fract(starUv * 3.8) - 0.5;
          float rnd = hash21(cell);
          if (rnd > 0.958) {
            float d = length(f);
            float twinkle = 0.70 + 0.30 * sin(uTime * (2.0 + rnd * 4.5) + rnd * 62.8);
            float star = smoothstep(0.19, 0.01, d) * twinkle * smoothstep(0.958, 0.998, rnd);
            vec3 starTint = mix(vec3(0.76, 0.90, 1.0), vec3(1.0, 0.94, 0.78), fract(rnd * 37.1));
            col += starTint * star * 1.45 * skyMask;
          }
        }

        // Golden-jade zenith aura during Space resonance
        float resCos = clamp(dot(dir, normalize(vec3(0.0, 0.30, -0.95))), 0.0, 1.0);
        float resGlow = safePow(resCos, 6.0);
        col += mix(uSunColor, vec3(0.45, 0.92, 0.86), 0.35) * resGlow * uResonance * 0.24;

        gl_FragColor = vec4(clamp(col, 0.0, 4.0), 1.0);
      }
    `,
  });
}

/**
 * Multi-layer boundless rolling cloud sea shader (无尽翻涌云海)
 */
export function createCloudSeaMaterial(layerIndex: number): THREE.ShaderMaterial {
  const isLower = layerIndex === 0;
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: isLower,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uLayer: { value: layerIndex },
      uCrestColor: { value: new THREE.Color('#faf2e5') },
      uMidColor: { value: new THREE.Color('#8ec4c2') },
      uTroughColor: { value: new THREE.Color('#35687a') },
      uRimColor: { value: new THREE.Color('#ffe5bd') },
      uFogColor: { value: new THREE.Color('#98c9c4') },
      uSunDir: { value: new THREE.Vector3(0.36, 0.42, -0.83).normalize() },
      uResonance: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uLayer;
      varying vec3 vWorldPos;
      varying float vBillow;

      ${GLSL_UTILS}

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float speed = 0.014 + uLayer * 0.008;
        vec2 p = wp.xz * (0.016 + uLayer * 0.005) + vec2(uTime * speed, -uTime * speed * 0.45);
        float n1 = fbm4(p);
        float n2 = fbm4(p * 1.9 + vec2(n1 * 1.4, -uTime * 0.012));
        float billow = n1 * 0.62 + n2 * 0.38;

        float amp = 8.0 - uLayer * 1.8;
        wp.y += (billow - 0.5) * amp;

        vBillow = billow;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLayer;
      uniform vec3 uCrestColor;
      uniform vec3 uMidColor;
      uniform vec3 uTroughColor;
      uniform vec3 uRimColor;
      uniform vec3 uFogColor;
      uniform vec3 uSunDir;
      uniform float uResonance;
      varying vec3 vWorldPos;
      varying float vBillow;

      ${GLSL_UTILS}

      void main() {
        float dist = length(vWorldPos.xz);
        float edgeFade = 1.0 - smoothstep(185.0, 335.0, dist);
        if (edgeFade < 0.004) discard;

        float speed = 0.016 + uLayer * 0.010;
        vec2 uv = vWorldPos.xz * (0.024 + uLayer * 0.008);
        vec2 drift = vec2(uTime * speed, -uTime * speed * 0.55);
        float warp = fbm4(uv * 0.85 + drift);
        float density = fbm4(uv * 1.65 + vec2(warp * 1.45, -warp * 0.95) + drift * 1.2);
        float puff = mix(vBillow, density, 0.58);

        vec3 viewDir = normalize(cameraPosition - vWorldPos + vec3(1e-6));
        vec3 sunDir = normalize(uSunDir + vec3(1e-6));
        float sunForward = safePow(clamp(dot(-viewDir, sunDir), 0.0, 1.0), 4.0);

        vec3 col = mix(uTroughColor, uMidColor, smoothstep(0.24, 0.62, puff));
        col = mix(col, uCrestColor, smoothstep(0.50, 0.84, puff));
        col += uRimColor * (sunForward * 0.24 + smoothstep(0.62, 0.92, puff) * 0.16);

        float peakAura = exp(-dist * dist / 2600.0);
        col += mix(vec3(0.24, 0.85, 0.82), vec3(0.95, 0.78, 0.36), uResonance * 0.65) * peakAura * (0.12 + uResonance * 0.20);

        float fogMix = smoothstep(115.0, 300.0, dist);
        col = mix(col, uFogColor, fogMix * 0.82);

        float alpha;
        if (uLayer < 0.5) {
          alpha = smoothstep(0.16, 0.52, puff + 0.24) * edgeFade * 0.97;
        } else if (uLayer < 1.5) {
          alpha = smoothstep(0.36, 0.72, puff) * edgeFade * 0.68;
        } else {
          alpha = smoothstep(0.45, 0.78, puff) * edgeFade * 0.45;
        }
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(clamp(col, 0.0, 3.0), alpha);
      }
    `,
  });
}

/**
 * Animated GLSL celestial cliff waterfall shader (九天悬崖飞瀑)
 */
export function createWaterfallMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uCoreColor: { value: new THREE.Color('#7ce8de') },
      uFoamColor: { value: new THREE.Color('#f5fffd') },
      uGlow: { value: 0.58 },
      uResonance: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float midMask = sin(uv.y * 3.14159265);
        pos += normal * (sin(uv.y * 14.0 - uTime * 5.8 + uv.x * 6.0) * 0.16 * midMask);
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal + vec3(1e-6));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCoreColor;
      uniform vec3 uFoamColor;
      uniform float uGlow;
      uniform float uResonance;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      ${GLSL_UTILS}

      void main() {
        float edgeMask = smoothstep(0.0, 0.20, vUv.x) * smoothstep(1.0, 0.80, vUv.x);
        float topFade = smoothstep(0.0, 0.06, vUv.y);
        float bottomFade = 1.0 - smoothstep(0.78, 1.0, vUv.y);

        float s1 = fbm4(vec2(vUv.x * 8.0, vUv.y * 5.5 - uTime * 1.45));
        float s2 = fbm4(vec2(vUv.x * 16.0 + 3.1, vUv.y * 10.0 - uTime * 2.35));
        float streak = vnoise(vec2(vUv.x * 26.0, vUv.y * 4.2 - uTime * 3.1));

        float waterBody = smoothstep(0.18, 0.72, s1 * 0.6 + s2 * 0.4);
        float foamRibbons = smoothstep(0.50, 0.84, s2 * 0.58 + streak * 0.52);

        float lipFoam = exp(-vUv.y * 10.5) * 0.85;
        float mistSpray = smoothstep(0.58, 0.94, vUv.y) * 0.45;
        float foam = clamp(foamRibbons * 0.82 + lipFoam + mistSpray * 0.4, 0.0, 1.0);

        vec3 viewDir = normalize(cameraPosition - vWorldPos + vec3(1e-6));
        float ndv = clamp(abs(dot(viewDir, normalize(vNormalW + vec3(1e-6)))), 0.0, 1.0);
        float fresnel = safePow(1.0 - ndv, 2.2);
        vec3 prism = vec3(0.45, 0.96, 0.90) * fresnel * 0.35;

        vec3 col = mix(uCoreColor, uFoamColor, foam);
        col += prism;
        col *= (0.86 + uGlow * 0.34 + uResonance * 0.24);
        col += vec3(0.95, 0.80, 0.42) * foamRibbons * uResonance * 0.36;

        float alpha = edgeMask * topFade * bottomFade * clamp(0.48 + waterBody * 0.42 + foam * 0.32, 0.0, 0.94);
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(clamp(col, 0.0, 3.0), alpha);
      }
    `,
  });
}

/**
 * Luminous emerald-jade Yaochi Spirit Pool surface shader (山巅瑶池)
 */
export function createYaochiPoolMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color('#0f6a68') },
      uShallowColor: { value: new THREE.Color('#38c7b8') },
      uCausticColor: { value: new THREE.Color('#b8fff5') },
      uResonance: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 pos = position;
        pos.y += sin(pos.x * 1.4 + uTime * 1.6) * 0.03 + cos(pos.z * 1.6 - uTime * 1.3) * 0.025;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uCausticColor;
      uniform float uResonance;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      ${GLSL_UTILS}

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float r = length(centered);
        float shallowMask = smoothstep(0.28, 0.96, r);

        vec2 p = vWorldPos.xz * 0.65;
        float n1 = fbm4(p + vec2(uTime * 0.16, -uTime * 0.12));
        float n2 = fbm4(p * 1.6 - vec2(uTime * 0.14, uTime * 0.19));
        float ridge = clamp(1.0 - abs(n1 - n2) * 3.8, 0.0, 1.0);
        float caustic = safePow(ridge, 3.2);

        float ripple = sin(r * 18.0 - uTime * 2.2) * 0.5 + 0.5;
        caustic += smoothstep(0.84, 0.99, ripple) * 0.18 * max(1.0 - r, 0.0);

        vec3 viewDir = normalize(cameraPosition - vWorldPos + vec3(1e-6));
        float fresnel = safePow(1.0 - clamp(viewDir.y, 0.0, 1.0), 3.0);

        vec3 col = mix(uDeepColor, uShallowColor, shallowMask * 0.78 + n1 * 0.22);
        col += uCausticColor * (caustic * (0.62 + uResonance * 0.35) + fresnel * 0.30);
        col += vec3(0.95, 0.80, 0.45) * caustic * uResonance * 0.30;

        gl_FragColor = vec4(clamp(col, 0.0, 3.0), 0.94);
      }
    `,
  });
}

/**
 * Softly pulsing cyan-jade spirit-vein crystal material (灵脉晶根)
 */
export function createCrystalMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color('#186878') },
      uGlowColor: { value: new THREE.Color('#4af6e8') },
      uIntensity: { value: 1.65 },
      uResonance: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vLocalY;
      void main() {
        vLocalY = position.y;
        vec4 localPos = vec4(position, 1.0);
        vec3 localNorm = normal;
        #ifdef USE_INSTANCING
          localPos = instanceMatrix * localPos;
          localNorm = mat3(instanceMatrix) * localNorm;
        #endif
        vec4 wp = modelMatrix * localPos;
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * localNorm + vec3(1e-6));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uGlowColor;
      uniform float uIntensity;
      uniform float uResonance;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vLocalY;

      ${GLSL_UTILS}

      void main() {
        vec3 n = normalize(vNormalW + vec3(1e-6));
        vec3 v = normalize(cameraPosition - vWorldPos + vec3(1e-6));
        float ndv = clamp(abs(dot(n, v)), 0.0, 1.0);
        float fresnel = safePow(1.0 - ndv, 2.0);

        float pulse = 0.82 + 0.18 * sin(uTime * 1.85 + vWorldPos.x * 0.25 + vWorldPos.z * 0.2);
        float tipGlow = smoothstep(0.15, 0.95, abs(vLocalY));
        vec3 glowHue = mix(uGlowColor, vec3(1.0, 0.86, 0.44), uResonance * 0.40);

        vec3 col = mix(uBaseColor, glowHue, 0.42 + fresnel * 0.52 + tipGlow * 0.30);
        col *= (0.78 + (uIntensity * 0.44 + uResonance * 0.36) * pulse);
        gl_FragColor = vec4(clamp(col, 0.0, 3.2), 1.0);
      }
    `,
  });
}

/**
 * Luminous ribbon trails trailing behind all 108 flying spirit swords (剑气尾迹)
 */
export function createSwordTrailMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uPrimaryColor: { value: new THREE.Color('#9cf6ec') },
      uSecondaryColor: { value: new THREE.Color('#f6d88a') },
      uGlow: { value: 1.25 },
      uResonance: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aAlpha;
      attribute float aHue;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vHue;
      void main() {
        vUv = uv;
        vAlpha = aAlpha;
        vHue = aHue;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform float uGlow;
      uniform float uResonance;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vHue;

      ${GLSL_UTILS}

      void main() {
        float across = clamp(1.0 - abs(vUv.y * 2.0 - 1.0), 0.0, 1.0);
        float core = safePow(across, 1.55);

        float along = safePow(clamp(1.0 - vUv.x, 0.0, 1.0), 1.75);
        float shimmer = 0.84 + 0.16 * sin(vUv.x * 16.0 - uTime * 9.5 + vHue * 6.2831);

        vec3 baseCol = mix(uPrimaryColor, uSecondaryColor, clamp(vHue * 0.55 + uResonance * 0.62, 0.0, 1.0));
        vec3 col = mix(baseCol, vec3(1.0, 0.96, 0.84), core * along * 0.42);
        float intensity = (0.50 + uGlow * 0.34 + uResonance * 0.44) * shimmer;
        float alpha = core * along * vAlpha * clamp(0.46 + uResonance * 0.32, 0.0, 0.84);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(clamp(col * intensity, 0.0, 3.0), alpha);
      }
    `,
  });
}

/**
 * Soft celestial god-ray shafts radiating from behind the summit & Bagua halo (天光神柱)
 */
export function createGodRayMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#ffe6b3') },
      uOpacity: { value: 0.12 },
      uResonance: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal + vec3(1e-6));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uResonance;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      ${GLSL_UTILS}

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos + vec3(1e-6));
        float ndv = clamp(abs(dot(viewDir, normalize(vNormalW + vec3(1e-6)))), 0.0, 1.0);
        float facing = safePow(ndv, 1.5);
        float verticalFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        float radialRays = 0.65 + 0.35 * sin(vUv.x * 37.699 + uTime * 0.35);
        float a = facing * verticalFade * radialRays * (uOpacity + uResonance * 0.11);
        if (a < 0.004) discard;
        gl_FragColor = vec4(clamp(uColor, 0.0, 2.0), clamp(a, 0.0, 0.42));
      }
    `,
  });
}

/**
 * Song-dynasty distant ink-wash horizon mountain shader with smooth misty top/bottom fade
 */
export function createHorizonMountainMaterial(colorHex: string, opacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uMistColor: { value: new THREE.Color('#98c9c4') },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      attribute float aRidgeH;
      varying float vRidgeH;
      void main() {
        vRidgeH = aRidgeH;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uMistColor;
      uniform float uOpacity;
      varying float vRidgeH;
      void main() {
        // Ink-wash fades softly into lower valley mist like a Song scroll painting
        vec3 col = mix(uMistColor, uColor, smoothstep(0.10, 0.82, vRidgeH));
        float alpha = smoothstep(0.02, 0.35, vRidgeH) * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Post-processing subtle atmospheric ink-wash vignette & color cohesion pass (NaN-hardened!)
 */
export const AtmosphericVignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignetteStrength: { value: 0.22 },
    uTintColor: { value: new THREE.Color('#eef8f4') },
    uTintStrength: { value: 0.05 },
    uResonance: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignetteStrength;
    uniform vec3 uTintColor;
    uniform float uTintStrength;
    uniform float uResonance;
    varying vec2 vUv;

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = max(tex.rgb, vec3(0.0));

      col = mix(col, col * uTintColor, uTintStrength);
      col = col / (vec3(1.0) + max(col - vec3(0.95), vec3(0.0)) * 0.22);

      vec2 d = (vUv - 0.5) * vec2(1.18, 1.0);
      float vig = 1.0 - smoothstep(0.46, 1.08, length(d)) * uVignetteStrength;
      col *= vig;

      col += vec3(0.012, 0.010, 0.004) * uResonance * max(1.0 - length(d), 0.0);

      gl_FragColor = vec4(clamp(col, 0.0, 2.0), 1.0);
    }
  `,
};
