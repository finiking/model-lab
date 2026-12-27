import * as THREE from 'three';

/**
 * Atmospheric Hong Kong Sky Dome Shader (3 climates: rain night, Victoria Harbour dusk, Signal-8 typhoon).
 * Strictly Chrome Metal-safe: all pow() base clamped >= 1e-5, zero NaN/Inf.
 */
export function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uZenithColor: { value: new THREE.Color('#070d16') },
      uMidColor: { value: new THREE.Color('#101f30') },
      uHorizonColor: { value: new THREE.Color('#1e2d3e') },
      uGlowColor: { value: new THREE.Color('#2d4a58') },
      uSunDir: { value: new THREE.Vector3(-0.65, 0.22, -0.72).normalize() },
      uSunIntensity: { value: 0.08 },
      uCloudStrength: { value: 0.55 },
      uLightning: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uZenithColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGlowColor;
      uniform vec3 uSunDir;
      uniform float uSunIntensity;
      uniform float uCloudStrength;
      uniform float uLightning;

      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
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
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * noise(p);
          p *= 2.03;
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, -0.35, 1.0);

        // Smooth 3-stop sky gradient
        float upT = clamp(h * 1.4, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.35, upT));
        col = mix(col, uZenithColor, smoothstep(0.28, 0.92, upT));

        // Lower urban ambient reflection band
        float below = smoothstep(0.02, -0.28, h);
        col = mix(col, uZenithColor * 0.65, below);

        // Soft drifting humid cloud layers
        if (h > -0.05) {
          float denom = max(abs(h) + 0.22, 0.22);
          vec2 uv = d.xz / denom * 1.6 + vec2(uTime * 0.018, uTime * 0.008);
          float c = fbm(uv);
          float cloudMask = smoothstep(0.36, 0.78, c) * smoothstep(-0.02, 0.22, h) * uCloudStrength;
          col = mix(col, uGlowColor * 1.12, cloudMask * 0.42);
        }

        // Sunset / Moon directional atmospheric halo
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        float halo = pow(max(sunDot, 1e-5), 8.0) * 0.45 + pow(max(sunDot, 1e-5), 64.0) * 0.7;
        col += uGlowColor * halo * uSunIntensity;

        // Subtle Lion Rock / Kowloon hill ridge silhouette along far back horizon
        float az = atan(d.x, d.z);
        float ridge = 0.05 + 0.032 * sin(az * 3.0 + 1.2) + 0.018 * sin(az * 7.0 - 0.5) + 0.01 * cos(az * 13.0);
        float hillMask = smoothstep(ridge + 0.014, ridge - 0.006, h) * smoothstep(-0.18, -0.02, h);
        col = mix(col, uZenithColor * 0.72, hillMask * 0.55);

        // Strictly capped subtle distant typhoon storm illumination (zero whiteout)
        col += vec3(0.10, 0.16, 0.22) * clamp(uLightning, 0.0, 0.65) * smoothstep(0.0, 0.6, h);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Custom GLSL Wet Reflective Puddle Alley Pavement Shader.
 * Renders rain-slick Hong Kong asphalt/concrete with animated raindrop concentric ripples
 * and rich multi-color reflected neon shimmer (vermilion, jade, amber, cyan) without heavy RTT passes.
 */
export function createWetAlleyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWetness: { value: 0.92 },
      uRainRipples: { value: 1.0 },
      uNeonBoost: { value: 1.0 },
      uSkyReflect: { value: new THREE.Color('#1a3044') },
      uSunsetTint: { value: new THREE.Color('#d87846') },
      uDuskMix: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uWetness;
      uniform float uRainRipples;
      uniform float uNeonBoost;
      uniform vec3 uSkyReflect;
      uniform vec3 uSunsetTint;
      uniform float uDuskMix;

      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying vec3 vNormalW;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      // Procedural raindrop ripple normal perturbation
      vec2 rainRippleGrad(vec2 p, float t) {
        vec2 acc = vec2(0.0);
        for (int i = 0; i < 2; i++) {
          float scale = i == 0 ? 1.7 : 2.9;
          vec2 gp = p * scale;
          vec2 id = floor(gp);
          vec2 gv = fract(gp) - 0.5;
          float rnd = hash21(id + float(i) * 19.3);
          float phase = fract(t * (0.75 + rnd * 0.45) + rnd);
          vec2 center = (vec2(hash21(id + 3.1), hash21(id + 7.7)) - 0.5) * 0.45;
          vec2 diff = gv - center;
          float dist = length(diff);
          float ring = sin((dist - phase * 0.48) * 34.0) * exp(-dist * 7.0) * (1.0 - phase);
          acc += normalize(diff + vec2(1e-4)) * ring * 0.12;
        }
        return acc;
      }

      void main() {
        vec2 wp = vWorldPos.xz;

        // Concrete paving slabs & curb grit
        float slabX = abs(fract(wp.x * 0.65) - 0.5);
        float slabZ = abs(fract(wp.y * 0.65) - 0.5);
        float seam = smoothstep(0.46, 0.50, max(slabX, slabZ));
        float grit = noise(wp * 3.8) * 0.14 + noise(wp * 11.0) * 0.07;

        // Puddle mask (strongest along central alley canyon x in [-2.6, 2.6] and z > -1.5)
        float puddleNoise = noise(wp * 0.48 + vec2(1.3, -2.1)) * 0.65 + noise(wp * 1.15) * 0.35;
        float alleyChannel = smoothstep(4.2, 1.2, abs(wp.x)) * 0.32 + smoothstep(3.5, 0.8, abs(wp.y - 0.8)) * 0.25;
        float puddle = smoothstep(0.34, 0.66, puddleNoise + alleyChannel) * uWetness;

        // Perturbed normal from ripples + asphalt micro-roughness
        vec2 rip = rainRippleGrad(wp, uTime) * uRainRipples * puddle;
        vec2 micro = (vec2(noise(wp * 9.0), noise(wp * 9.0 + 17.3)) - 0.5) * (1.0 - puddle * 0.72) * 0.18;
        vec3 N = normalize(vec3(rip.x + micro.x, 1.0, rip.y + micro.y));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotV = max(dot(N, V), 1e-4);
        float fresnel = 0.08 + 0.92 * pow(max(1.0 - NdotV, 1e-5), 4.0);

        // Dark damp Hong Kong wet alley asphalt/stone base
        vec3 baseCol = vec3(0.036, 0.042, 0.050) + vec3(grit * 0.14);
        baseCol *= (1.0 - seam * 0.36);
        baseCol *= (1.0 - puddle * 0.48); // wet puddles mirror-dark

        // Anisotropic neon bounce reflections stretched along camera-to-surface reflection direction
        vec3 R = reflect(-V, N);
        vec2 refXZ = wp + R.xz * 2.2 + rip * 4.2;

        // 5 signature neon reflection pools mapped to real 3D neon & shop locations:
        float dCharSiu = length((refXZ - vec2(-2.5, 6.4)) * vec2(0.42, 0.22));
        float dDentist = length((refXZ - vec2(2.6, 6.2)) * vec2(0.42, 0.22));
        float dAlleyCenter = length((refXZ - vec2(0.0, 5.2)) * vec2(0.36, 0.20));
        float dMidNeon = length((refXZ - vec2(0.1, 2.0)) * vec2(0.36, 0.26));
        float dTemple  = length((refXZ - vec2(0.0, -1.5)) * vec2(0.38, 0.36));

        vec3 neonRef = vec3(0.0);
        neonRef += vec3(0.98, 0.36, 0.15) * exp(-dCharSiu * 1.25) * 1.15;
        neonRef += vec3(0.14, 0.88, 0.70) * exp(-dDentist * 1.25) * 1.12;
        neonRef += vec3(0.96, 0.62, 0.20) * exp(-dAlleyCenter * 1.35) * 0.78;
        neonRef += vec3(0.95, 0.32, 0.22) * exp(-dMidNeon * 1.30) * 0.68;
        neonRef += vec3(0.94, 0.40, 0.20) * exp(-dTemple * 1.40) * 0.65;

        // Subtle animated neon water shimmer
        float shimmer = 0.82 + 0.18 * sin(refXZ.y * 5.8 - uTime * 2.8 + rip.x * 22.0);
        neonRef *= shimmer * uNeonBoost;

        vec3 envRef = mix(uSkyReflect * 0.55, uSunsetTint * 0.62, uDuskMix);
        vec3 reflection = (envRef * 0.42 + neonRef) * (0.36 + 0.64 * fresnel) * (0.28 + 0.72 * puddle);

        // Cap output luminance well below bloom whiteout threshold
        vec3 finalCol = min(baseCol + reflection, vec3(0.84));
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
}

/**
 * Volumetric Jetliner Landing Light Cone Shader (Chrome Metal-safe, soft edge falloff, capped alpha).
 */
export function createLandingLightConeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#ffdca2') },
      uOpacity: { value: 0.24 },
    },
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
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        // vUv.y: 1 at cone apex (lamp), 0 at far open mouth
        float axial = pow(max(vUv.y, 1e-5), 1.65) * smoothstep(0.0, 0.15, vUv.y);
        float edge = pow(max(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1e-5), 1.5);
        float mist = 0.88 + 0.12 * sin(vUv.y * 18.0 - uTime * 3.5);
        float alpha = clamp(axial * edge * mist * uOpacity, 0.0, 0.36);
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * Subterranean Storm Drainage Water Shader (flowing dark reflective runoff in the cutaway channel).
 */
export function createDrainWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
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
      varying vec2 vUv;
      void main() {
        float wave = sin(vUv.x * 26.0 - uTime * 4.2) * 0.5 + 0.5;
        float streak = sin(vUv.y * 16.0 + vUv.x * 12.0 - uTime * 3.0) * 0.5 + 0.5;
        vec3 col = mix(vec3(0.06, 0.13, 0.16), vec3(0.16, 0.32, 0.36), wave * 0.55 + streak * 0.25);
        gl_FragColor = vec4(col, 0.82);
      }
    `,
  });
}
