import * as THREE from 'three';

const GLSL_NOISE = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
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
  float amp = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += amp * valueNoise(p);
    p = rot * p * 2.04 + vec2(11.3, 7.7);
    amp *= 0.5;
  }
  return v;
}
`;

/** 1. Custom GLSL Curved Equatorial Deep-Ocean Shader */
export function createOceanMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.52, -0.72).normalize() },
      uSunColor: { value: new THREE.Color(0xffbe6b) },
      uShallowColor: { value: new THREE.Color(0x0c637a) },
      uDeepColor: { value: new THREE.Color(0x04172b) },
      uHorizonColor: { value: new THREE.Color(0x07101f) },
      uAuroraGlow: { value: 0.0 },
      uDysonGlow: { value: 0.0 },
      uPierAngleA: { value: 0.44 },
      uPierAngleB: { value: 2.55 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vLocalXZ;
      varying float vRadial;
      varying float vWaveH;

      void main() {
        vec3 pos = position;
        float r = length(pos.xz);
        vRadial = r;
        vLocalXZ = pos.xz;

        // Flat harbor basin inside r <= 11.4, smooth equatorial planetary curvature beyond
        float curveT = clamp((r - 11.4) / 16.6, 0.0, 1.0);
        float curvature = -2.75 * curveT * curveT;

        // Subtle vertex wave undulation (dampened inside central caisson lagoon)
        float waveMask = smoothstep(3.0, 9.0, r) * (1.0 - smoothstep(21.0, 27.5, r));
        float w1 = sin(pos.x * 0.55 + uTime * 1.15 + pos.z * 0.32) * 0.055;
        float w2 = cos(pos.z * 0.72 - uTime * 0.92 + pos.x * 0.28) * 0.04;
        float waveH = (w1 + w2) * waveMask;
        pos.y += curvature + waveH;
        vWaveH = waveH;

        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE}
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uHorizonColor;
      uniform float uAuroraGlow;
      uniform float uDysonGlow;
      uniform float uPierAngleA;
      uniform float uPierAngleB;

      varying vec3 vWorldPos;
      varying vec2 vLocalXZ;
      varying float vRadial;
      varying float vWaveH;

      // Signed radial distance to a hexagonal ring of circumradius R
      float hexRingDist(vec2 p, float R) {
        vec2 q = abs(p);
        float d = max(q.x * 0.8660254 + q.y * 0.5, q.y) - R * 0.8660254;
        return abs(d);
      }

      // Distance from point to radial pier segment [r0, r1] at angle theta
      float pierDist(vec2 p, float theta, float r0, float r1) {
        vec2 dir = vec2(cos(theta), sin(theta));
        float proj = clamp(dot(p, dir), r0, r1);
        vec2 closest = dir * proj;
        return length(p - closest);
      }

      void main() {
        float r = vRadial;
        // Smooth radial alpha dissolve into cosmic abyss (zero hard disc border!)
        float edgeFade = 1.0 - smoothstep(18.5, 27.6, r);
        if (edgeFade <= 0.002) discard;

        // Analytic multi-scale wave normal with crisp sunlit chop ripples
        vec2 p = vLocalXZ;
        float eps = 0.06;
        float n0 = fbm(p * 0.48 + vec2(uTime * 0.24, -uTime * 0.18)) * 0.58
                 + fbm(p * 1.45 + vec2(-uTime * 0.38, uTime * 0.30)) * 0.42;
        float nx = fbm((p + vec2(eps, 0.0)) * 0.48 + vec2(uTime * 0.24, -uTime * 0.18)) * 0.58
                 + fbm((p + vec2(eps, 0.0)) * 1.45 + vec2(-uTime * 0.38, uTime * 0.30)) * 0.42;
        float nz = fbm((p + vec2(0.0, eps)) * 0.48 + vec2(uTime * 0.24, -uTime * 0.18)) * 0.58
                 + fbm((p + vec2(0.0, eps)) * 1.45 + vec2(-uTime * 0.38, uTime * 0.30)) * 0.42;

        // Planetary curvature normal tilt
        float curveT = clamp((r - 11.4) / 16.6, 0.0, 1.0);
        vec2 radialDir = p / max(r, 1e-4);
        float slope = 5.5 * curveT / 16.6;

        vec3 N = normalize(vec3(
          -(nx - n0) * 3.1 + radialDir.x * slope,
          1.0,
          -(nz - n0) * 3.1 + radialDir.y * slope
        ));

        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);

        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(max(1.0 - ndv, 1e-5), 3.6);
        float ndl = max(dot(N, L), 0.0);

        // Rich turquoise-cobalt lagoon transitioning to deep oceanic sapphire
        float lagoonT = smoothstep(5.4, 20.5, r);
        vec3 baseWater = mix(uShallowColor, uDeepColor, lagoonT);

        // Subsurface sunlit turquoise scatter along wave crests
        float sss = pow(max(dot(V, -L + N * 0.65), 0.0), 2.8) * (1.0 - lagoonT * 0.45);
        baseWater += vec3(0.06, 0.42, 0.52) * sss * (0.45 + 0.55 * ndl);

        // Harbor warm amber reflections near inner anchor city
        float harborGlow = (1.0 - smoothstep(4.2, 13.5, r)) * (0.35 + 0.45 * n0);
        vec3 harborTint = vec3(0.95, 0.58, 0.22) * harborGlow * (0.30 + uAuroraGlow * 0.68);

        // Crisp molten-gold solar wave-glint sparkles
        float specTight = pow(max(dot(N, H), 1e-5), 140.0);
        float specBroad = pow(max(dot(N, H), 1e-5), 22.0);
        vec3 specCol = uSunColor * (specTight * 1.95 + specBroad * 0.34) * (0.5 + 0.5 * fresnel);

        // Sky / aurora reflection via Fresnel
        vec3 skyRefl = mix(vec3(0.05, 0.16, 0.34), uSunColor * 0.52, pow(max(dot(reflect(-V, N), L), 0.0), 3.2));
        skyRefl += vec3(0.08, 0.62, 0.54) * uAuroraGlow * (0.32 + 0.45 * n0);
        skyRefl += vec3(0.75, 0.44, 0.14) * uDysonGlow * 0.32;

        // Animated foam rings around inner island, hexagonal breakwaters, and twin radial piers
        float dIsland = abs(r - 5.7);
        float dInnerWall = hexRingDist(p, 7.1);
        float dOuterWall = hexRingDist(p, 10.65);
        float dPierA = pierDist(p, uPierAngleA, 6.8, 13.8);
        float dPierB = pierDist(p, uPierAngleB, 6.8, 13.8);

        float foamNoise = fbm(p * 1.85 + vec2(uTime * 0.35, -uTime * 0.25));
        float wavePulse = 0.5 + 0.5 * sin(uTime * 2.1 - r * 3.2);
        float fIsland = (1.0 - smoothstep(0.06, 0.56, dIsland)) * smoothstep(0.28, 0.70, foamNoise + 0.25 * wavePulse);
        float fInner = (1.0 - smoothstep(0.05, 0.48, dInnerWall)) * smoothstep(0.30, 0.72, foamNoise);
        float fOuter = (1.0 - smoothstep(0.07, 0.62, dOuterWall)) * smoothstep(0.26, 0.70, foamNoise + 0.26 * wavePulse);
        float fPiers = (1.0 - smoothstep(0.36, 0.88, min(dPierA, dPierB))) * smoothstep(0.30, 0.72, foamNoise);
        float foam = clamp(max(max(fIsland, fInner), max(fOuter, fPiers)), 0.0, 1.0);

        vec3 foamCol = mix(vec3(0.74, 0.90, 0.97), uSunColor * 0.92 + vec3(0.26), 0.32);

        vec3 col = baseWater * (0.50 + 0.65 * ndl) + skyRefl * (0.18 + 0.48 * fresnel) + specCol + harborTint;
        col = mix(col, foamCol, foam * 0.78);

        // Smooth abyss darkening toward planetary horizon edge
        col = mix(uHorizonColor, col, smoothstep(27.5, 16.0, r));

        gl_FragColor = vec4(col, edgeFade);
      }
    `,
  });
}

/** 2. Planetary Horizon Atmospheric Limb Glow Shader */
export function createHorizonLimbMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColorDay: { value: new THREE.Color(0x2890d8) },
      uColorSun: { value: new THREE.Color(0xf0a64c) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.52, -0.72).normalize() },
      uIntensity: { value: 0.42 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorDay;
      uniform vec3 uColorSun;
      uniform vec3 uSunDir;
      uniform float uIntensity;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vec2 rad = normalize(vWorldPos.xz + vec2(1e-5));
        float sunSide = smoothstep(-0.4, 0.85, dot(rad, normalize(uSunDir.xz + vec2(1e-5))));
        float band = sin(clamp(vUv.y, 0.0, 1.0) * 3.14159265);
        band = pow(max(band, 1e-5), 2.2);
        vec3 col = mix(uColorDay, uColorSun, sunSide * 0.65);
        gl_FragColor = vec4(col * uIntensity, band * 0.52);
      }
    `,
  });
}

/** 3. Stratospheric Volumetric Cloud Bank Annular Veil Shader */
export function createCloudVeilMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.52, -0.72).normalize() },
      uLitColor: { value: new THREE.Color(0xffcfa0) },
      uRimColor: { value: new THREE.Color(0xffa048) },
      uShadowColor: { value: new THREE.Color(0x1f365c) },
      uAuroraTint: { value: new THREE.Color(0x1ea896) },
      uAuroraAmount: { value: 0.0 },
      uOpacity: { value: 0.58 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vLocalXZ;
      varying float vHeight;
      void main() {
        vec3 pos = position;
        float r = length(pos.xz);
        float ang = atan(pos.z, pos.x);
        float swell = sin(ang * 5.0 + uTime * 0.14 + r * 0.25) * 0.35
                    + cos(ang * 8.0 - uTime * 0.11 + r * 0.18) * 0.22;
        pos.y += swell * smoothstep(5.0, 11.0, r) * (1.0 - smoothstep(17.5, 22.0, r));
        vLocalXZ = pos.xz;
        vHeight = swell;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE}
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uLitColor;
      uniform vec3 uRimColor;
      uniform vec3 uShadowColor;
      uniform vec3 uAuroraTint;
      uniform float uAuroraAmount;
      uniform float uOpacity;

      varying vec3 vWorldPos;
      varying vec2 vLocalXZ;
      varying float vHeight;

      void main() {
        float r = length(vLocalXZ);
        // Sculpted clear eye around elevator tether + soft outer stratospheric fade
        float innerMask = smoothstep(5.2, 8.6, r);
        float outerMask = 1.0 - smoothstep(15.5, 21.8, r);
        float radialMask = innerMask * outerMask;
        if (radialMask <= 0.004) discard;

        // Swirl polar coordinates gently over time
        float ang = atan(vLocalXZ.y, vLocalXZ.x) + uTime * 0.032 + 0.075 * r;
        vec2 swirlUv = vec2(cos(ang), sin(ang)) * r * 0.19;

        float n1 = fbm(swirlUv + vec2(uTime * 0.02, -uTime * 0.015));
        float n2 = fbm(swirlUv * 2.15 - vec2(uTime * 0.03, uTime * 0.025));
        float density = smoothstep(0.28, 0.78, n1 * 0.65 + n2 * 0.35) * radialMask;
        if (density <= 0.005) discard;

        vec2 sunXZ = normalize(uSunDir.xz + vec2(1e-5));
        vec2 posXZ = normalize(vLocalXZ + vec2(1e-5));
        float term = dot(posXZ, sunXZ) * 0.5 + 0.5;
        float topLight = clamp(0.45 + vHeight * 0.5 + n2 * 0.4, 0.0, 1.0);

        // Molten golden terminator on sun side, rich cobalt shadow on night side
        vec3 col = mix(uShadowColor, uLitColor, smoothstep(0.18, 0.86, term) * topLight);
        float silverRim = pow(max(term, 1e-5), 2.5) * (1.0 - density * 0.55);
        col += uRimColor * silverRim * 0.45;
        col = mix(col, col + uAuroraTint * 0.42, uAuroraAmount * (0.4 + 0.6 * n2));

        gl_FragColor = vec4(col, density * uOpacity);
      }
    `,
  });
}

/** 4. Volumetric Soft Backlit Instanced Cloud Puff Shader */
export function createCloudPuffMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.52, -0.72).normalize() },
      uLitColor: { value: new THREE.Color(0xffd7ad) },
      uRimColor: { value: new THREE.Color(0xff9c42) },
      uShadowColor: { value: new THREE.Color(0x1b3054) },
      uAuroraTint: { value: new THREE.Color(0x28bfa8) },
      uAuroraAmount: { value: 0.0 },
      uOpacity: { value: 0.48 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vInstSeed;

      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING
          vec4 instOrigin = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vInstSeed = fract(sin(dot(instOrigin.xz, vec2(12.9898, 78.233))) * 43758.5453);
          // Soft camera-facing cylindrical/spherical billboard preserving instance scale
          vec3 col0 = vec3(instanceMatrix[0][0], instanceMatrix[0][1], instanceMatrix[0][2]);
          vec3 col1 = vec3(instanceMatrix[1][0], instanceMatrix[1][1], instanceMatrix[1][2]);
          float sx = length(col0);
          float sy = length(col1);

          vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 worldPos = instOrigin.xyz + camRight * (position.x * sx) + camUp * (position.y * sy);
          vWorldPos = worldPos;
          gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
        #else
          vInstSeed = 0.5;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        #endif
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE}
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uLitColor;
      uniform vec3 uRimColor;
      uniform vec3 uShadowColor;
      uniform vec3 uAuroraTint;
      uniform float uAuroraAmount;
      uniform float uOpacity;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vInstSeed;

      void main() {
        vec2 centered = vUv * 2.0 - 1.0;
        float dist = length(centered);
        float softDisc = 1.0 - smoothstep(0.18, 0.96, dist);
        if (softDisc <= 0.003) discard;

        float n = fbm(vUv * 3.4 + vec2(vInstSeed * 17.3 + uTime * 0.05, vInstSeed * 9.1));
        float puff = smoothstep(0.16, 0.82, softDisc * (0.62 + 0.65 * n));
        if (puff <= 0.005) discard;

        // Height gradient within puff: sunlit golden crown, cool cobalt underside
        float crown = smoothstep(-0.6, 0.75, centered.y + (n - 0.5) * 0.45);
        float sunSide = dot(normalize(vWorldPos.xz + vec2(1e-5)), normalize(uSunDir.xz + vec2(1e-5))) * 0.5 + 0.5;

        vec3 col = mix(uShadowColor, uLitColor, clamp(crown * (0.32 + 0.78 * sunSide), 0.0, 1.0));
        float rimGlow = pow(max(1.0 - dist, 1e-5), 1.4) * pow(max(sunSide, 1e-5), 2.0) * crown;
        col += uRimColor * rimGlow * 0.42;
        col = mix(col, col + uAuroraTint * 0.35, uAuroraAmount * (0.45 + 0.55 * crown));

        gl_FragColor = vec4(col, puff * uOpacity);
      }
    `,
  });
}

/** 5. Blazing Distant Solar Corona & Coronal Streamer Shader */
export function createSolarCoronaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uCoreColor: { value: new THREE.Color(0xfff4d6) },
      uCoronaColor: { value: new THREE.Color(0xf29f38) },
      uOuterColor: { value: new THREE.Color(0xb84718) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE}
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uCoreColor;
      uniform vec3 uCoronaColor;
      uniform vec3 uOuterColor;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r >= 0.99) discard;

        float angle = atan(p.y, p.x);

        // Seamless polar coronal streamers
        vec2 polarDir = vec2(cos(angle), sin(angle));
        float rays1 = fbm(polarDir * 2.8 + vec2(r * 2.4 - uTime * 0.14, uTime * 0.08));
        float rays2 = fbm(polarDir * 5.6 - vec2(r * 3.1 - uTime * 0.22, -uTime * 0.11));
        float streamers = 0.65 + 0.6 * rays1 + 0.35 * rays2;

        // Crisp glowing solar photosphere + wide silky coronal halo (zero square edge)
        float edgeMask = 1.0 - smoothstep(0.65, 0.98, r);
        float core = exp(-r * r * 42.0);
        float innerCorona = exp(-r * 5.2) * streamers;
        float outerHalo = pow(max(1.0 - r, 1e-5), 2.8) * (0.45 + 0.55 * rays1);

        // Subtle horizontal anamorphic star diffraction spike
        float hSpike = exp(-abs(p.y) * 28.0) * exp(-abs(p.x) * 2.6) * 0.55;

        vec3 col = uCoreColor * core * 1.45
                 + uCoronaColor * innerCorona * 0.95
                 + uOuterColor * outerHalo * 0.72
                 + uCoreColor * hSpike * 0.5;

        col *= uIntensity * edgeMask;
        float alpha = clamp((core + innerCorona * 0.75 + outerHalo * 0.55 + hSpike * 0.4) * edgeMask * uIntensity, 0.0, 1.0);

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/** 6. Dyson Energy-Relay Beam & Tether Surge Shader */
export function createEnergyBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColorCore: { value: new THREE.Color(0xfff0b8) },
      uColorEdge: { value: new THREE.Color(0xf09d2c) },
      uIntensity: { value: 0.85 },
      uPulseSpeed: { value: 2.2 },
      uPulseFreq: { value: 10.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz + vec3(1e-5));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorCore;
      uniform vec3 uColorEdge;
      uniform float uIntensity;
      uniform float uPulseSpeed;
      uniform float uPulseFreq;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        float facing = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float core = pow(max(facing, 1e-5), 1.6);
        float endFade = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));
        float pulse = 0.65 + 0.35 * sin(vUv.y * uPulseFreq - uTime * uPulseSpeed);
        float packet = pow(max(0.5 + 0.5 * sin(vUv.y * (uPulseFreq * 0.35) - uTime * (uPulseSpeed * 1.6)), 1e-5), 6.0);

        vec3 col = mix(uColorEdge, uColorCore, clamp(core + packet * 0.45, 0.0, 1.0));
        float alpha = (core * 0.72 + packet * 0.42) * pulse * endFade * uIntensity;
        gl_FragColor = vec4(col * (0.75 + packet * 0.85) * uIntensity, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}

/** 7. Ionospheric Geomagnetic Aurora Curtain Shader */
export function createAuroraMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float sway = sin(uv.x * 12.566 + uTime * 0.65 + uv.y * 2.2) * 0.65
                   + cos(uv.x * 25.132 - uTime * 0.48) * 0.28;
        vec2 radDir = normalize(pos.xz + vec2(1e-5));
        pos.xz += radDir * sway;
        vWave = sway;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE}
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vWave;

      void main() {
        if (uOpacity <= 0.003) discard;

        // Vertical geomagnetic field striations & fine folding curtains
        float fold = sin(vUv.x * 18.85 + uTime * 0.42 + vUv.y * 1.6) * 0.5 + 0.5;
        float n1 = fbm(vec2(vUv.x * 18.0 + uTime * 0.08, vUv.y * 1.3 - uTime * 0.14));
        float n2 = fbm(vec2(vUv.x * 36.0 - uTime * 0.11, vUv.y * 2.5 + uTime * 0.09));
        float curtain = smoothstep(0.24, 0.88, 0.50 * n1 + 0.35 * n2 + 0.25 * fold);
        float rays = pow(max(curtain, 1e-5), 1.85);

        // Smooth organic bottom glow, airy wispy top, and soft horizontal taper
        float vMask = smoothstep(0.0, 0.22, vUv.y) * pow(max(1.0 - smoothstep(0.30, 1.0, vUv.y), 1e-5), 1.35);
        float hMask = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));

        // Saturated geomagnetic ramp: luminous emerald-teal -> electric cyan -> deep royal violet
        vec3 cEmerald = vec3(0.04, 0.78, 0.56);
        vec3 cCyan = vec3(0.10, 0.58, 0.92);
        vec3 cViolet = vec3(0.54, 0.18, 0.88);

        vec3 col = mix(cEmerald, cCyan, smoothstep(0.14, 0.48, vUv.y));
        col = mix(col, cViolet, smoothstep(0.42, 0.86, vUv.y));

        float shimmer = 0.70 + 0.30 * sin(vUv.x * 46.0 + uTime * 1.9 + vWave * 2.4);
        // Calibrated additive contribution so overlapping helical ribbons never whiteout!
        float alpha = rays * vMask * hMask * shimmer * uOpacity * 0.56;
        gl_FragColor = vec4(col * (0.72 * uOpacity), clamp(alpha, 0.0, 0.58));
      }
    `,
  });
}

/** 8. Generation Ark Fusion Drive Thrust Plume Shader */
export function createFusionPlumeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uThrottle: { value: 0.12 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz + vec3(1e-5));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE}
      uniform float uTime;
      uniform float uThrottle;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        // vUv.y = 1 at nozzle exit, 0 at exhaust tip
        float axial = clamp(vUv.y, 0.0, 1.0);
        float facing = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float core = pow(max(facing, 1e-5), 1.5);

        // Mach shock diamond oscillations along plume
        float mach = 0.62 + 0.38 * pow(max(0.5 + 0.5 * sin((1.0 - axial) * 28.0 - uTime * 22.0), 1e-5), 2.0);
        float turb = fbm(vec2(vUv.x * 6.0, (1.0 - axial) * 5.0 - uTime * 6.5));

        float lengthFade = pow(max(axial, 1e-5), 1.55) * smoothstep(0.0, 0.16, axial);
        vec3 innerCol = vec3(0.55, 0.92, 1.0);
        vec3 midCol = vec3(0.16, 0.68, 1.0);
        vec3 outerCol = vec3(1.0, 0.60, 0.18);

        vec3 col = mix(outerCol, midCol, smoothstep(0.18, 0.72, axial));
        col = mix(col, innerCol, smoothstep(0.60, 0.96, core * axial));

        // Calibrated luminance so 6 overlapping fusion jets look sculptural with ZERO whiteout!
        float power = (0.22 + 0.66 * uThrottle);
        float alpha = clamp(core * lengthFade * (0.68 + 0.34 * turb) * mach * power, 0.0, 0.62);
        gl_FragColor = vec4(col * power * (0.78 + 0.42 * mach), alpha);
      }
    `,
  });
}

/** 9. Stratosphere-to-Deep-Space Sky Dome Shader */
export function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenithColor: { value: new THREE.Color(0x04070e) },
      uMidSkyColor: { value: new THREE.Color(0x0a1c38) },
      uHorizonColor: { value: new THREE.Color(0x1b456d) },
      uTerminatorColor: { value: new THREE.Color(0xc9732e) },
      uNadirColor: { value: new THREE.Color(0x03060c) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.48, -0.75).normalize() },
      uTerminatorStrength: { value: 0.72 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenithColor;
      uniform vec3 uMidSkyColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uTerminatorColor;
      uniform vec3 uNadirColor;
      uniform vec3 uSunDir;
      uniform float uTerminatorStrength;
      varying vec3 vDir;

      void main() {
        vec3 d = normalize(vDir);
        float y = d.y;

        // Crisp atmospheric stratification: deep obsidian zenith -> cosmic cobalt -> low equatorial horizon
        vec3 col = mix(uHorizonColor, uMidSkyColor, smoothstep(-0.14, 0.14, y));
        col = mix(col, uZenithColor, smoothstep(0.08, 0.52, y));
        col = mix(uNadirColor, col, smoothstep(-0.46, -0.10, y));

        // Refined golden terminator ribbon tightly hugging the equatorial atmospheric horizon
        vec2 sunXZ = normalize(uSunDir.xz + vec2(1e-5));
        vec2 dirXZ = normalize(d.xz + vec2(1e-5));
        float sunAz = pow(max(dot(dirXZ, sunXZ) * 0.5 + 0.5, 1e-5), 3.0);
        float horizonBand = exp(-pow((y + 0.09) * 10.5, 2.0));
        col += uTerminatorColor * sunAz * horizonBand * uTerminatorStrength * 0.72;

        // Subtle high-altitude coronal glow tightly centered near the Solar Corona direction
        float sunHalo = pow(max(dot(d, normalize(uSunDir)), 0.0), 14.0);
        col += uTerminatorColor * sunHalo * 0.28 * uTerminatorStrength;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/** 10. Twinkling Starfield Shader */
export function createStarfieldMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.92 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aColor;
      uniform float uTime;
      varying vec3 vColor;
      varying float vTwinkle;
      varying float vHorizonMask;

      void main() {
        vColor = aColor;
        vTwinkle = 0.65 + 0.35 * sin(uTime * 1.45 + aPhase);
        vec3 dir = normalize(position);
        vHorizonMask = smoothstep(0.02, 0.26, dir.y);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (320.0 / max(-mvPos.z, 1.0));
        gl_PointSize = clamp(gl_PointSize, 1.0, 5.5);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;
      varying float vHorizonMask;

      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float d = length(p);
        if (d > 1.0) discard;
        float core = exp(-d * d * 5.2);
        gl_FragColor = vec4(vColor * vTwinkle, core * vHorizonMask * uOpacity);
      }
    `,
  });
}

/** 11. Anamorphic Cinema Post-Processing ShaderPass */
export const AnamorphicCinemaShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1440, 810) },
    uTime: { value: 0 },
    uFlareStrength: { value: 0.16 },
    uVignetteStrength: { value: 0.32 },
    uGrainStrength: { value: 0.011 },
    uFlareTint: { value: new THREE.Color(1.0, 0.80, 0.48) },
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
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uFlareStrength;
    uniform float uVignetteStrength;
    uniform float uGrainStrength;
    uniform vec3 uFlareTint;
    varying vec2 vUv;

    float hashGrain(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    vec3 sampleBright(vec2 uv) {
      vec3 c = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb;
      float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
      return c * smoothstep(1.08, 1.65, lum);
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = base.rgb;

      // Smooth continuous horizontal anamorphic lens flare streak (zero discrete ghost bars!)
      vec2 texel = vec2(1.0 / max(uResolution.x, 1.0), 1.0 / max(uResolution.y, 1.0));
      vec3 flare = vec3(0.0);
      flare += (sampleBright(vUv + vec2(texel.x * 4.0, 0.0)) + sampleBright(vUv - vec2(texel.x * 4.0, 0.0))) * 0.16;
      flare += (sampleBright(vUv + vec2(texel.x * 9.0, 0.0)) + sampleBright(vUv - vec2(texel.x * 9.0, 0.0))) * 0.14;
      flare += (sampleBright(vUv + vec2(texel.x * 15.0, 0.0)) + sampleBright(vUv - vec2(texel.x * 15.0, 0.0))) * 0.11;
      flare += (sampleBright(vUv + vec2(texel.x * 22.0, 0.0)) + sampleBright(vUv - vec2(texel.x * 22.0, 0.0))) * 0.085;
      flare += (sampleBright(vUv + vec2(texel.x * 30.0, 0.0)) + sampleBright(vUv - vec2(texel.x * 30.0, 0.0))) * 0.065;
      flare += (sampleBright(vUv + vec2(texel.x * 40.0, 0.0)) + sampleBright(vUv - vec2(texel.x * 40.0, 0.0))) * 0.045;
      flare += (sampleBright(vUv + vec2(texel.x * 52.0, 0.0)) + sampleBright(vUv - vec2(texel.x * 52.0, 0.0))) * 0.03;
      col += flare * uFlareTint * uFlareStrength;

      // Soft cinematic radial vignette
      vec2 vigUv = (vUv - 0.5) * vec2(1.15, 1.0);
      float vig = 1.0 - smoothstep(0.42, 0.96, length(vigUv));
      col *= mix(1.0 - uVignetteStrength, 1.0, vig);

      // Subtle micro film grain
      float grain = (hashGrain(vUv * uResolution + vec2(fract(uTime) * 73.1, fract(uTime * 1.37) * 91.7)) - 0.5) * 2.0;
      col += vec3(grain * uGrainStrength);

      gl_FragColor = vec4(max(col, vec3(0.0)), base.a);
    }
  `,
};
