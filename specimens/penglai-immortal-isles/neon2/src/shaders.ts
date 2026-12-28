import * as THREE from 'three';

const NOISE_GLSL = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * noise2D(p);
    p = rot * p * 2.03 + vec2(17.1, 31.7);
    a *= 0.5;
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
      uZenith: { value: new THREE.Color('#1e4b68') },
      uMid: { value: new THREE.Color('#4c8899') },
      uHorizon: { value: new THREE.Color('#e9cca0') },
      uSunColor: { value: new THREE.Color('#ffe3a8') },
      uSunDir: { value: new THREE.Vector3(0.58, 0.34, -0.74).normalize() },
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
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uStarIntensity;
      uniform float uResonance;
      varying vec3 vWorldDir;
      ${NOISE_GLSL}

      void main() {
        vec3 dir = normalize(vWorldDir + vec3(1e-6));
        float h = clamp(dir.y, -0.25, 1.0);
        float upper = smoothstep(0.0, 0.34, max(h, 0.0));
        float high = smoothstep(0.24, 0.88, max(h, 0.0));

        vec3 col = mix(uHorizon, uMid, upper);
        col = mix(col, uZenith, high);

        // Soft mist absorption below horizon so lower sky blends seamlessly with cloud sea
        float below = smoothstep(0.02, -0.22, dir.y);
        col = mix(col, uHorizon * 0.72, below);

        // Solar / lunar glow & subtle atmospheric scatter
        vec3 sunDir = normalize(uSunDir + vec3(1e-6));
        float sunDot = max(dot(dir, sunDir), 0.0);
        float sunHalo = pow(max(sunDot, 0.0), 8.0) * 0.36 + pow(max(sunDot, 0.0), 48.0) * 0.45;
        float sunDisk = smoothstep(0.9962, 0.9986, sunDot) * 0.95;
        col += uSunColor * (sunHalo + sunDisk);

        // High-altitude silk cirrus clouds (卷云)
        if (dir.y > 0.02) {
          vec2 uv = dir.xz / (dir.y + 0.24);
          float c1 = fbm(uv * 1.15 + vec2(uTime * 0.008, -uTime * 0.004));
          float c2 = fbm(uv * 2.4 - vec2(uTime * 0.012, uTime * 0.006));
          float silk = smoothstep(0.46, 0.84, c1 * 0.65 + c2 * 0.35);
          float fade = smoothstep(0.02, 0.22, dir.y) * smoothstep(0.92, 0.35, dir.y);
          vec3 cloudTint = mix(uMid * 1.15 + vec3(0.08), uSunColor, 0.35 + 0.45 * pow(max(sunDot, 0.0), 3.0));
          col = mix(col, cloudTint, silk * fade * 0.32);
        }

        // Crisp twinkling starry firmament + Milky Way band in Starlit Moonnight
        if (uStarIntensity > 0.01 && dir.y > 0.04) {
          vec2 skyUV = dir.xz / (dir.y + 0.55);
          vec2 cell = floor(skyUV * 95.0);
          vec2 local = fract(skyUV * 95.0) - 0.5;
          float rnd = hash21(cell);
          float star = smoothstep(0.972, 0.998, rnd) * smoothstep(0.28, 0.02, length(local));
          float twinkle = 0.68 + 0.32 * sin(uTime * 2.2 + rnd * 62.0);
          float starFade = smoothstep(0.04, 0.32, dir.y);

          // Milky Way luminous silk sash across the zenith
          float bandCoord = dir.x * 0.65 + dir.z * 0.75 + 0.15;
          float milkyMask = exp(-bandCoord * bandCoord * 7.5) * starFade;
          float milkyTex = fbm(skyUV * 3.8 + vec2(3.2, -1.7));
          vec3 milkyCol = vec3(0.32, 0.56, 0.82) * milkyMask * smoothstep(0.32, 0.78, milkyTex) * 0.32;

          vec3 starCol = mix(vec3(0.84, 0.93, 1.0), vec3(1.0, 0.91, 0.74), fract(rnd * 17.3));
          col += (starCol * star * twinkle * 1.45 * starFade + milkyCol) * uStarIntensity;
        }

        // Gentle heavenly resonance aura behind Bagua direction
        vec3 resDir = normalize(vec3(0.0, 0.38, -0.92));
        float resGlow = pow(max(dot(dir, resDir), 0.0), 6.0) * uResonance * 0.28;
        col += mix(uSunColor, vec3(0.45, 0.95, 0.88), 0.35) * resGlow;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function createCloudOceanMaterial(layerIndex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uLayer: { value: layerIndex },
      uLitColor: { value: new THREE.Color('#f5ead6') },
      uMidColor: { value: new THREE.Color('#b5d0cd') },
      uShadowColor: { value: new THREE.Color('#49727d') },
      uRimColor: { value: new THREE.Color('#ffd898') },
      uFogColor: { value: new THREE.Color('#b7cec8') },
      uSunDir: { value: new THREE.Vector3(0.58, 0.34, -0.74).normalize() },
      uResonance: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uLayer;
      varying vec3 vWorldPos;
      varying float vRadial;
      varying float vWave;
      ${NOISE_GLSL}

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float r = length(wp.xz);
        vRadial = r;
        vec2 flow = vec2(uTime * (0.45 + uLayer * 0.18), -uTime * (0.28 + uLayer * 0.1));
        float billow = fbm(wp.xz * (0.015 + uLayer * 0.004) + flow * 0.045);
        float crest = sin(wp.x * 0.032 + uTime * 0.25 + uLayer) * cos(wp.z * 0.028 - uTime * 0.2) * 1.4;
        float disp = (billow - 0.45) * (7.5 - uLayer * 1.4) + crest;
        wp.y += disp * smoothstep(380.0, 90.0, r);
        vWave = billow;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLayer;
      uniform vec3 uLitColor;
      uniform vec3 uMidColor;
      uniform vec3 uShadowColor;
      uniform vec3 uRimColor;
      uniform vec3 uFogColor;
      uniform vec3 uSunDir;
      uniform float uResonance;
      varying vec3 vWorldPos;
      varying float vRadial;
      varying float vWave;
      ${NOISE_GLSL}

      void main() {
        vec2 p = vWorldPos.xz * (0.018 + uLayer * 0.006);
        vec2 drift1 = vec2(uTime * (0.022 + uLayer * 0.008), -uTime * 0.015);
        vec2 drift2 = vec2(-uTime * 0.014, uTime * 0.019);

        // Domain-warped billowing cloud texture
        float w1 = fbm(p + drift1);
        float w2 = fbm(p * 1.85 + vec2(w1 * 1.35, -w1 * 1.1) + drift2);
        float density = smoothstep(0.22 + uLayer * 0.05, 0.84, w1 * 0.52 + w2 * 0.48 + vWave * 0.14);

        // Directional sunlit silver/gold lining on cloud ridges
        vec3 sunDir = normalize(uSunDir + vec3(1e-6));
        float litSample = fbm(p + sunDir.xz * 0.35 + drift1);
        float ridgeLight = clamp((w2 - litSample) * 2.2 + 0.52, 0.0, 1.0);

        vec3 col = mix(uShadowColor, uMidColor, smoothstep(0.15, 0.72, density));
        col = mix(col, uLitColor, smoothstep(0.42, 0.88, ridgeLight * density + 0.15));

        // Forward scattering golden/moonlit rim toward sun
        vec3 viewDir = normalize(cameraPosition - vWorldPos + vec3(1e-6));
        float rim = pow(max(dot(-viewDir, sunDir), 0.0), 4.0) * 0.38;
        col += uRimColor * rim * density;

        // Subtle emerald/gold illumination ripple near central peaks during resonance
        float centerGlow = exp(-vRadial * vRadial * 0.00028) * uResonance;
        col += uRimColor * centerGlow * 0.28;

        // Seamless distance mist blend toward horizon (strictly zero hard square edges)
        float horizonBlend = smoothstep(135.0, 340.0, vRadial);
        col = mix(col, uFogColor, horizonBlend * 0.86);

        float edgeFade = smoothstep(430.0, 260.0, vRadial);
        float baseAlpha = (uLayer < 0.5) ? (0.48 + density * 0.44) : (0.34 + density * 0.42);
        float alpha = clamp(baseAlpha * edgeFade, 0.0, 0.94);
        if (alpha < 0.015) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export function createWaterfallMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uCoreColor: { value: new THREE.Color('#38b9ae') },
      uFoamColor: { value: new THREE.Color('#e4fbf7') },
      uMistColor: { value: new THREE.Color('#c2ebe6') },
      uEmissiveBoost: { value: 0.42 },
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
        // Subtle living water curtain undulation
        float sway = sin(uv.y * 14.0 + uTime * 5.2 + uv.x * 5.0) * 0.08 * sin(uv.y * 3.14159);
        pos += normal * sway;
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
      uniform vec3 uMistColor;
      uniform float uEmissiveBoost;
      uniform float uResonance;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      ${NOISE_GLSL}

      void main() {
        // vUv.y = 1 at cliff lip top, 0 at abyssal bottom
        float vDown = vUv.y + uTime * 0.85;
        float vFast = vUv.y * 1.8 + uTime * 1.55;

        float stream1 = fbm(vec2(vUv.x * 7.5, vDown * 3.6));
        float stream2 = noise2D(vec2(vUv.x * 18.0 + sin(vDown * 3.0) * 0.4, vFast * 6.5));
        float streaks = smoothstep(0.32, 0.78, stream1 * 0.62 + stream2 * 0.38);

        // Bright churning froth at cliff lip (vUv.y near 1) & plunge dispersion near bottom
        float topCrest = smoothstep(0.84, 0.99, vUv.y);
        float bottomSpray = smoothstep(0.24, 0.0, vUv.y);
        float edgeFeather = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);

        // Fresnel shimmer along curving water sheet
        vec3 viewDir = normalize(cameraPosition - vWorldPos + vec3(1e-6));
        float fresnel = pow(max(1.0 - abs(dot(normalize(vNormalW + vec3(1e-6)), viewDir)), 0.0), 2.2);

        vec3 col = mix(uCoreColor, uFoamColor, clamp(streaks * 0.75 + topCrest * 0.65, 0.0, 1.0));
        col = mix(col, uMistColor, bottomSpray * 0.55);
        col += uFoamColor * (fresnel * 0.32 + uEmissiveBoost * 0.38);

        // Spirit shimmer & soft rainbow-jade luminescence during Resonance
        float shimmer = sin(vUv.y * 24.0 + uTime * 7.0 + vUv.x * 9.0) * 0.5 + 0.5;
        col += mix(uFoamColor, vec3(0.55, 0.98, 0.92), 0.5) * uResonance * (0.25 + shimmer * 0.25);

        float bottomFade = smoothstep(0.0, 0.14, vUv.y);
        float topFade = smoothstep(1.0, 0.96, vUv.y);
        float alpha = (0.58 + streaks * 0.34 + topCrest * 0.25) * edgeFeather * bottomFade * (0.65 + topFade * 0.35);
        alpha = clamp(alpha, 0.0, 0.92);
        if (alpha < 0.02) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export function createYaochiWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uCoreColor: { value: new THREE.Color('#2ba89d') },
      uFoamColor: { value: new THREE.Color('#c8fff5') },
      uEmissiveBoost: { value: 0.45 },
      uResonance: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCoreColor;
      uniform vec3 uFoamColor;
      uniform float uEmissiveBoost;
      uniform float uResonance;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      ${NOISE_GLSL}

      void main() {
        vec2 centered = vUv * 2.0 - 1.0;
        float radial = length(centered);

        // Dual animated caustic layers
        float c1 = noise2D(vWorldPos.xz * 1.45 + vec2(uTime * 0.26, -uTime * 0.18));
        float c2 = noise2D(vWorldPos.xz * 2.35 + vec2(-uTime * 0.22, uTime * 0.29));
        float caustic = pow(max(1.0 - abs(c1 - c2) * 2.4, 0.0), 3.0);

        // Gentle concentric spirit ripples
        float ripple = sin(radial * 18.0 - uTime * 2.2) * 0.5 + 0.5;
        float rimFoam = smoothstep(0.76, 0.98, radial);

        vec3 deepJade = uCoreColor * 0.45;
        vec3 col = mix(deepJade, uCoreColor * 1.15, smoothstep(0.0, 0.85, radial));
        col += uFoamColor * (caustic * (0.48 + uEmissiveBoost * 0.35) + ripple * 0.07 + rimFoam * 0.35);

        vec3 viewDir = normalize(cameraPosition - vWorldPos + vec3(1e-6));
        float fresnel = pow(max(1.0 - abs(viewDir.y), 0.0), 3.0);
        col += uFoamColor * fresnel * 0.32;
        col += vec3(0.55, 0.96, 0.88) * uResonance * 0.24;

        gl_FragColor = vec4(col, 0.92);
      }
    `,
  });
}

export function createCrystalMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: false,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#48f0dc') },
      uIntensity: { value: 1.45 },
      uResonance: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec2 vUv;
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
      uniform float uIntensity;
      uniform float uResonance;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vec3 n = normalize(vNormalW + vec3(1e-6));
        vec3 v = normalize(cameraPosition - vWorldPos + vec3(1e-6));
        float fresnel = pow(max(1.0 - abs(dot(n, v)), 0.0), 2.1);
        float pulse = 0.78 + 0.22 * sin(uTime * 1.9 + vWorldPos.x * 0.22 + vWorldPos.z * 0.22);
        float resBoost = 1.0 + uResonance * 0.75;
        float tipGlow = smoothstep(0.15, 0.95, vUv.y);

        vec3 base = uColor * 0.32;
        vec3 core = uColor * (0.48 + tipGlow * 0.58 + fresnel * 0.65) * uIntensity * pulse * resBoost;
        vec3 finalCol = min(base + core, vec3(2.1));
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
}

export function createFarMountainMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    uniforms: {
      uNearColor: { value: new THREE.Color('#3b6d72') },
      uFarColor: { value: new THREE.Color('#7fa7a7') },
      uFogColor: { value: new THREE.Color('#b7cec8') },
      uSunColor: { value: new THREE.Color('#ffe3a8') },
      uSunDir: { value: new THREE.Vector3(0.58, 0.34, -0.74).normalize() },
    },
    vertexShader: /* glsl */ `
      attribute float aRing;
      varying float vHeight;
      varying float vRing;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vHeight = clamp((position.y + 8.0) / 72.0, 0.0, 1.0);
        vRing = aRing;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal + vec3(1e-6));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uNearColor;
      uniform vec3 uFarColor;
      uniform vec3 uFogColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      varying float vHeight;
      varying float vRing;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      void main() {
        // Song-dynasty ink-wash mountain layering: misty valley base, rich mineral silhouette peaks
        vec3 n = normalize(vNormalW + vec3(1e-6));
        vec3 sunDir = normalize(uSunDir + vec3(1e-6));
        float sunLit = max(dot(n, sunDir), 0.0);

        vec3 baseCol = mix(uNearColor, uFarColor, clamp(vRing, 0.0, 1.0));
        // Subtle sunlit ridge accent
        baseCol += uSunColor * sunLit * 0.14 * (1.0 - vRing * 0.5);
        // Atmospheric ink-mist rising from cloud sea base
        float valleyMist = smoothstep(0.52, 0.05, vHeight);
        vec3 col = mix(baseCol, uFogColor, clamp(valleyMist * 0.78 + vRing * 0.34, 0.0, 0.92));

        float alpha = smoothstep(0.0, 0.16, vHeight) * (0.94 - vRing * 0.2);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export function createGodRayMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#ffe2a6') },
      uBaseOpacity: { value: 0.16 },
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
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uBaseOpacity;
      uniform float uResonance;
      varying vec2 vUv;

      void main() {
        float across = sin(vUv.x * 3.1415926);
        across = pow(max(across, 0.0), 2.2);
        float along = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
        float shimmer = 0.85 + 0.15 * sin(uTime * 1.4 + vUv.x * 9.0 + vUv.y * 3.0);
        float alpha = across * along * shimmer * (uBaseOpacity + uResonance * 0.11);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

export function createSwordTrailMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uHeadColor: { value: new THREE.Color('#ffe6a3') },
      uTailColor: { value: new THREE.Color('#43cbb9') },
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
      uniform float uTime;
      uniform vec3 uHeadColor;
      uniform vec3 uTailColor;
      uniform float uResonance;
      varying vec2 vUv;

      void main() {
        // vUv.x: 0 = sword head, 1 = fading tail; vUv.y: 0..1 across width
        float lengthFade = pow(max(1.0 - vUv.x, 0.0), 1.65);
        float centerCore = 1.0 - abs(vUv.y * 2.0 - 1.0);
        centerCore = pow(max(centerCore, 0.0), 1.5);
        float energyPulse = 0.82 + 0.18 * sin(vUv.x * 16.0 - uTime * 9.0);

        vec3 col = mix(uHeadColor, uTailColor, smoothstep(0.0, 0.72, vUv.x));
        col *= (0.95 + uResonance * 0.28);
        float alpha = lengthFade * centerCore * energyPulse * (0.5 + uResonance * 0.22);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export const AtmosphereGradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uVignetteTint: { value: new THREE.Color('#0c1c24') },
    uVignetteStrength: { value: 0.28 },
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
    uniform vec3 uVignetteTint;
    uniform float uVignetteStrength;
    uniform float uResonance;
    varying vec2 vUv;

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      // Gentle highlight knee compression to prevent any accidental whiteout on sunlit edges
      col = col / (vec3(1.0) + max(col - vec3(0.95), vec3(0.0)) * 0.28);

      // Subtle poetic Song-dynasty ink-wash corner vignette
      vec2 centered = vUv - 0.5;
      float dist = length(centered * vec2(1.18, 1.0));
      float vig = smoothstep(0.38, 0.88, dist) * uVignetteStrength;
      col = mix(col, uVignetteTint, vig * 0.62);

      // Delicate warm aura lift during Space Resonance
      col += vec3(0.04, 0.032, 0.014) * uResonance * (1.0 - dist);

      gl_FragColor = vec4(col, tex.a);
    }
  `,
};
