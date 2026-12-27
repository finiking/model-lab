import * as THREE from 'three';
import { GLSL_COMMON_CHUNK, SharedAbyssUniforms } from './commonNoise';

/**
 * Dynamic Gerstner Wave Top Ocean Surface Shader (NaN-proof & optical museum grade):
 *  - Above surface: translucent turquoise-emerald absorption, sparkling Fresnel reflection,
 *    glittering sun facets, crisp white-foam crest accents, and capillary edge meniscus glow.
 *  - Below surface (Key 2 inside-tank dive): luminous Snell's Window total internal reflection!
 */
export function createWaterSurfaceMaterial(shared: SharedAbyssUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uSunDir: shared.uSunDir,
      uSunColor: shared.uSunColor,
      uSunIntensity: shared.uSunIntensity,
      uBiolumeIntensity: shared.uBiolumeIntensity,
      uWaterShallow: shared.uWaterShallow,
      uWaterDeep: shared.uWaterDeep,
      uSurfaceSky: shared.uSurfaceSky,
      uSonarWaves: shared.uSonarWaves,
      uSonarStrengths: shared.uSonarStrengths,
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vNormalW;
      varying float vWaveCrest;

      ${GLSL_COMMON_CHUNK}

      void main() {
        vec3 pos = position;
        float wy = evalGerstnerY(pos.xz, uTime);
        pos.y = wy;
        vec3 n = evalGerstnerNormal(pos.xz, uTime);

        vWaveCrest = clamp((wy - 3.30) * 3.1, -1.0, 1.0);
        vLocalPos = pos;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * n);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunIntensity;
      uniform float uBiolumeIntensity;
      uniform vec3 uWaterShallow;
      uniform vec3 uWaterDeep;
      uniform vec3 uSurfaceSky;
      uniform vec4 uSonarWaves[3];
      uniform vec3 uSonarStrengths;

      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vNormalW;
      varying float vWaveCrest;

      ${GLSL_COMMON_CHUNK}

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        bool fromBelow = !gl_FrontFacing;
        vec3 N = normalize(vNormalW) * (fromBelow ? -1.0 : 1.0);
        float rip1 = sin(vLocalPos.x * 11.0 + vLocalPos.z * 7.5 + uTime * 4.2);
        float rip2 = cos(vLocalPos.x * 8.3 - vLocalPos.z * 12.2 - uTime * 3.7);
        N = normalize(N + vec3(rip1 * 0.045, 0.0, rip2 * 0.045));

        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(max(1.0 - ndv, 1e-5), 3.6);
        vec3 L = normalize(uSunDir);

        float edgeDist = max(abs(vLocalPos.x), abs(vLocalPos.z));
        float edgeLine = smoothstep(4.62, 4.95, edgeDist);
        float sonar = evalSonarField(vWorldPos, uSonarWaves, uSonarStrengths);

        if (fromBelow) {
          float snellWindow = smoothstep(0.30, 0.76, ndv);
          float caust = evalCaustics(vLocalPos.xz * 1.15, uTime);
          vec3 skyCol = mix(uWaterShallow * 0.85, uSurfaceSky * 1.35, snellWindow) * (0.25 + 0.85 * uSunIntensity);
          vec3 tirCol = mix(uWaterDeep, uWaterShallow * 0.65, 0.45 + 0.45 * caust);
          vec3 col = mix(tirCol, skyCol, snellWindow);
          col += vec3(0.45, 0.96, 1.0) * caust * 0.38 * uSunIntensity;
          col += vec3(0.28, 0.96, 1.0) * sonar * 0.85;
          float alpha = mix(0.62, 0.28, snellWindow) + edgeLine * 0.28;
          gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(4.5)), clamp(alpha, 0.18, 0.88));
          return;
        }

        vec3 H = normalize(L + V);
        float ndh = max(dot(N, H), 1e-5);
        float specBroad = pow(ndh, 48.0) * 0.62;
        float specSparkle = pow(ndh, 300.0) * 1.95;

        float sss = clamp(vWaveCrest * 0.55 + 0.45, 0.0, 1.0) * pow(max(1.0 - ndv, 1e-5), 1.6);
        vec3 bodyCol = mix(uWaterDeep, uWaterShallow, 0.40 + 0.48 * sss);

        float foamNoise = fbm2(vLocalPos.xz * 2.2 + vec2(uTime * 0.35, -uTime * 0.28));
        float crestFoam = smoothstep(0.42, 0.96, vWaveCrest + foamNoise * 0.48) * (0.35 + 0.65 * uSunIntensity);

        vec3 skyRefl = uSurfaceSky * (0.28 + 0.72 * uSunIntensity);
        vec3 col = mix(bodyCol, skyRefl, fresnel * 0.70);
        col += uWaterShallow * sss * 0.42 * (0.2 + 0.8 * uSunIntensity);
        col += uSunColor * (specBroad + specSparkle) * (0.22 + 0.88 * uSunIntensity);
        col = mix(col, vec3(0.88, 0.98, 1.0), crestFoam * 0.55);

        vec3 meniscusCol = mix(vec3(0.32, 0.95, 1.0), vec3(0.82, 0.99, 1.0), uSunIntensity);
        col += meniscusCol * edgeLine * (0.68 + 0.45 * uBiolumeIntensity);

        float bioSpark = smoothstep(0.58, 0.96, vWaveCrest + foamNoise * 0.45) * uBiolumeIntensity;
        col += vec3(0.14, 0.86, 1.0) * bioSpark * 0.55;
        col += vec3(0.24, 0.96, 1.0) * sonar * 1.10;

        float alpha = clamp(0.25 + fresnel * 0.50 + crestFoam * 0.28 + edgeLine * 0.48 + sonar * 0.25, 0.20, 0.86);
        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(4.5)), alpha);
      }
    `,
  });
}

/**
 * Four Vertical Side Water Volume Curtains (NaN-proof, ultra-clear liquid meniscus):
 *  - Top edge tracks exact Gerstner wave elevation along all 4 glass walls!
 */
export function createSideWaterCurtainsMaterial(shared: SharedAbyssUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uSunIntensity: shared.uSunIntensity,
      uBiolumeIntensity: shared.uBiolumeIntensity,
      uWaterShallow: shared.uWaterShallow,
      uWaterDeep: shared.uWaterDeep,
      uExplode: shared.uExplode,
      uSonarWaves: shared.uSonarWaves,
      uSonarStrengths: shared.uSonarStrengths,
    },
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aBottomY;
      attribute vec3 aWallNormal;

      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vV;
      varying float vLocalY;

      ${GLSL_COMMON_CHUNK}

      void main() {
        float topY = evalGerstnerY(position.xz, uTime);
        float y = mix(aBottomY, topY, uv.y);
        vec3 pos = vec3(position.x, y, position.z);
        vV = uv.y;
        vLocalY = y;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * aWallNormal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSunIntensity;
      uniform float uBiolumeIntensity;
      uniform vec3 uWaterShallow;
      uniform vec3 uWaterDeep;
      uniform float uExplode;
      uniform vec4 uSonarWaves[3];
      uniform vec3 uSonarStrengths;

      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vV;
      varying float vLocalY;

      ${GLSL_COMMON_CHUNK}

      void main() {
        float vis = 1.0 - smoothstep(0.04, 0.36, uExplode);
        if (vis <= 0.004) discard;

        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        vec3 N = normalize(vNormalW);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(max(1.0 - ndv, 1e-5), 3.2);

        float depthT = smoothstep(-3.4, 3.4, vLocalY);
        vec3 waterTint = mix(uWaterDeep, uWaterShallow, pow(max(depthT, 1e-5), 1.35));

        float meniscus = smoothstep(0.955, 0.998, vV);
        float subMeniscus = smoothstep(0.86, 0.97, vV) * (1.0 - meniscus);
        float wallCaust = evalCaustics(vec2(vWorldPos.x + vWorldPos.z, vLocalY * 0.75), uTime) * depthT * uSunIntensity;
        float sonar = evalSonarField(vWorldPos, uSonarWaves, uSonarStrengths);

        vec3 col = waterTint * (0.50 + 0.52 * uSunIntensity);
        col += vec3(0.42, 0.95, 1.0) * wallCaust * 0.22;
        col += mix(vec3(0.32, 0.95, 1.0), vec3(0.85, 0.99, 1.0), uSunIntensity) * (meniscus * 1.15 + subMeniscus * 0.22);
        col += vec3(0.24, 0.96, 1.0) * sonar * 0.82;

        float baseAlpha = mix(0.065, 0.042, depthT) + fresnel * 0.13;
        float alpha = (baseAlpha + meniscus * 0.58 + subMeniscus * 0.08 + sonar * 0.22) * vis;
        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(4.5)), clamp(alpha, 0.0, 0.78));
      }
    `,
  });
}

/**
 * Rimless Architectural Starphire Optical Glass Enclosure (ZERO milky haze, NaN-proof).
 */
export function createOpticalGlassMaterial(shared: SharedAbyssUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunIntensity: shared.uSunIntensity,
      uExplode: shared.uExplode,
    },
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uSunIntensity;
      uniform float uExplode;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying vec2 vUv;

      void main() {
        float vis = 1.0 - smoothstep(0.05, 0.42, uExplode);
        if (vis <= 0.004) discard;

        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        vec3 N = normalize(vNormalW);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(max(1.0 - ndv, 1e-5), 4.4);

        float edgeX = min(vUv.x, 1.0 - vUv.x);
        float edgeY = min(vUv.y, 1.0 - vUv.y);
        float border = 1.0 - smoothstep(0.0, 0.016, min(edgeX, edgeY));
        float streak = exp(-pow((vUv.x * 0.85 + vUv.y * 0.45 - 0.82) / 0.14, 2.0)) * 0.048 * (0.3 + 0.7 * uSunIntensity);

        vec3 glassTint = mix(vec3(0.28, 0.78, 0.96), vec3(0.76, 0.96, 1.0), 0.55);
        float intensity = clamp((fresnel * 0.20 + border * 0.32 + streak) * vis, 0.0, 0.85);
        gl_FragColor = vec4(glassTint * intensity, intensity);
      }
    `,
  });
}

/**
 * Seamless Dark Infinity Gallery Backdrop Dome (#04070d -> subtle pelagic zenith halo, ZERO horizon seam!).
 */
export function createGalleryBackdropMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uZenithColor: { value: new THREE.Color(0.032, 0.075, 0.125) },
      uAbyssColor: { value: new THREE.Color(0.014, 0.026, 0.050) },
    },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenithColor;
      uniform vec3 uAbyssColor;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uAbyssColor * 0.72, uZenithColor, smoothstep(0.22, 0.95, h));
        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(1.5)), 1.0);
      }
    `,
  });
}

/**
 * Animated underwater caustic reflection projected onto the obsidian gallery pedestal.
 */
export function createPlinthCausticsMaterial(shared: SharedAbyssUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uSunIntensity: shared.uSunIntensity,
      uBiolumeIntensity: shared.uBiolumeIntensity,
      uWaterShallow: shared.uWaterShallow,
      uSonarStrengths: shared.uSonarStrengths,
      uExplode: shared.uExplode,
    },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vLocal;
      void main() {
        vUv = uv;
        vLocal = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSunIntensity;
      uniform float uBiolumeIntensity;
      uniform vec3 uWaterShallow;
      uniform vec3 uSonarStrengths;
      uniform float uExplode;
      varying vec2 vUv;
      varying vec3 vLocal;

      ${GLSL_COMMON_CHUNK}

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float boxFade = 1.0 - smoothstep(0.68, 0.98, max(abs(centered.x), abs(centered.y)));
        float radial = 1.0 - smoothstep(0.1, 1.15, length(centered));

        float c = evalCaustics(vLocal.xy * 0.9, uTime * 0.85);
        float sonarBoost = max(uSonarStrengths.x, max(uSonarStrengths.y, uSonarStrengths.z));

        vec3 baseGlow = uWaterShallow * (0.14 + 0.22 * uSunIntensity) * radial;
        vec3 caustGlow = vec3(0.32, 0.92, 1.0) * c * (0.16 + 0.30 * uSunIntensity) * boxFade;
        vec3 abyssAura = vec3(0.12, 0.65, 0.95) * radial * (0.12 + 0.16 * uBiolumeIntensity + 0.45 * sonarBoost);

        float ring = exp(-pow((length(centered) - 0.64) / 0.015, 2.0)) * 0.26;
        vec3 col = (baseGlow + caustGlow + abyssAura + vec3(0.28, 0.88, 1.0) * ring) * (1.0 - 0.55 * uExplode);
        float alpha = clamp((radial * 0.42 + c * 0.25 + ring) * boxFade, 0.0, 0.85);
        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(3.0)), alpha);
      }
    `,
  });
}
