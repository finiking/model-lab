import * as THREE from 'three';
import { GLSL_COMMON_CHUNK, SharedAbyssUniforms } from './commonNoise';

/**
 * Sculpted Seabed + Basalt Canyon Terraces Shader (NaN-proof & vivid real-time floor caustics).
 */
export function createSeabedMaterial(shared: SharedAbyssUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uSunDir: shared.uSunDir,
      uSunColor: shared.uSunColor,
      uSunIntensity: shared.uSunIntensity,
      uCausticsIntensity: shared.uCausticsIntensity,
      uBiolumeIntensity: shared.uBiolumeIntensity,
      uAmbientTop: shared.uAmbientTop,
      uAmbientBottom: shared.uAmbientBottom,
      uSubPos: shared.uSubPos,
      uSubDir: shared.uSubDir,
      uSubLightIntensity: shared.uSubLightIntensity,
      uVentWorldPos: shared.uVentWorldPos,
      uSonarWaves: shared.uSonarWaves,
      uSonarStrengths: shared.uSonarStrengths,
    },
    vertexShader: /* glsl */ `
      attribute float aRockiness;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vNormalW;
      varying float vRockiness;

      void main() {
        vLocalPos = position;
        vRockiness = aRockiness;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunIntensity;
      uniform float uCausticsIntensity;
      uniform float uBiolumeIntensity;
      uniform vec3 uAmbientTop;
      uniform vec3 uAmbientBottom;
      uniform vec3 uSubPos;
      uniform vec3 uSubDir;
      uniform float uSubLightIntensity;
      uniform vec3 uVentWorldPos;
      uniform vec4 uSonarWaves[3];
      uniform vec3 uSonarStrengths;

      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vNormalW;
      varying float vRockiness;

      ${GLSL_COMMON_CHUNK}

      void main() {
        vec3 N = normalize(vNormalW + vec3(0.0, 1e-5, 0.0));
        vec3 L = normalize(uSunDir);

        float grain = fbm2(vLocalPos.xz * 2.8);
        float fineRipple = sin(vLocalPos.x * 8.5 + vLocalPos.z * 5.0 + grain * 4.5) * 0.5 + 0.5;
        // Rich submerged aquatic sand & dark volcanic basalt (prevents chalky whiteout so crisp caustics pop!)
        vec3 sandCol = mix(vec3(0.068, 0.152, 0.205), vec3(0.155, 0.268, 0.305), fineRipple * 0.55 + grain * 0.45);

        float strata = sin(vLocalPos.y * 14.0 + grain * 3.5) * 0.5 + 0.5;
        vec3 basaltCol = mix(vec3(0.024, 0.046, 0.078), vec3(0.072, 0.118, 0.162), strata * 0.65 + grain * 0.35);

        float rockBlend = clamp(vRockiness, 0.0, 1.0);
        vec3 albedo = mix(sandCol, basaltCol, rockBlend);

        float ndl = max(dot(N, L), 0.0);
        float hemi = N.y * 0.5 + 0.5;
        // Deep dramatic abyssal darkness when uSunIntensity drops in Midnight Abyss mode!
        vec3 ambient = mix(uAmbientBottom * 0.75, uAmbientTop * 0.72, hemi) * (0.14 + 0.66 * uSunIntensity);
        vec3 diffuse = albedo * (ambient + uSunColor * ndl * 0.62 * uSunIntensity);

        // VIVID REAL-TIME ANIMATED FLOOR CAUSTICS web contrasting sharply against submerged sand & terraces!
        float upward = smoothstep(0.15, 0.85, N.y);
        float caustRaw = evalCaustics(vLocalPos.xz * 1.25 + vec2(vLocalPos.y * 0.14, -vLocalPos.y * 0.12), uTime);
        float caustSharp = pow(max(caustRaw, 1e-5), 1.28);
        vec3 caustTint = mix(vec3(0.14, 0.88, 0.98), vec3(0.68, 0.99, 1.0), clamp(caustSharp * 0.75, 0.0, 1.0));
        vec3 caustLight = caustTint * caustSharp * upward * mix(0.95, 0.48, rockBlend) * uCausticsIntensity;

        // Warm molten-amber geothermal glow cast around hydrothermal vent
        float ventDist = length(vWorldPos - uVentWorldPos);
        float ventAtten = 1.0 / (1.0 + 0.48 * ventDist + 0.44 * ventDist * ventDist);
        float ventFlicker = 0.88 + 0.12 * sin(uTime * 3.8 + ventDist * 2.5);
        vec3 ventLight = vec3(1.0, 0.38, 0.08) * ventAtten * ventFlicker * (0.55 + 1.15 * uBiolumeIntensity);

        // Submersible twin volumetric searchlight beams cutting across the dark abyss canyon floor!
        vec3 subLight = evalSubSearchlight(vWorldPos, N, uSubPos, uSubDir, uSubLightIntensity);

        // 3D Sonar Resonance topographic contour wave
        float sonar = evalSonarField(vWorldPos, uSonarWaves, uSonarStrengths);
        float contour = smoothstep(0.84, 0.97, abs(sin(vLocalPos.y * 12.0)));
        vec3 sonarCol = vec3(0.16, 0.94, 1.0) * sonar * (0.55 + 0.85 * contour);

        vec3 col = diffuse + caustLight + ventLight * (albedo + 0.22) + subLight * (albedo * 1.85 + 0.22) + sonarCol;
        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(4.5)), 1.0);
      }
    `,
  });
}

/**
 * Museum Diorama Geological Cutaway Side Walls (sealing bottom basalt slab cleanly behind glass).
 */
export function createCutawayWallMaterial(shared: SharedAbyssUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunIntensity: shared.uSunIntensity,
      uSonarWaves: shared.uSonarWaves,
      uSonarStrengths: shared.uSonarStrengths,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vNormalW;
      void main() {
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uSunIntensity;
      uniform vec4 uSonarWaves[3];
      uniform vec3 uSonarStrengths;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vNormalW;

      ${GLSL_COMMON_CHUNK}

      void main() {
        float n = fbm2(vec2(vLocalPos.x + vLocalPos.z, vLocalPos.y * 2.4) * 1.4);
        float band1 = sin(vLocalPos.y * 9.5 + n * 2.2) * 0.5 + 0.5;
        float band2 = smoothstep(0.3, 0.8, sin(vLocalPos.y * 22.0 + n * 3.8) * 0.5 + 0.5);

        vec3 deepBasalt = vec3(0.032, 0.044, 0.068);
        vec3 midSlate = vec3(0.085, 0.115, 0.155);
        vec3 upperSandSediment = vec3(0.18, 0.22, 0.25);

        float heightT = smoothstep(-4.3, -2.0, vLocalPos.y);
        vec3 col = mix(deepBasalt, midSlate, band1 * 0.65 + band2 * 0.35);
        col = mix(col, upperSandSediment, smoothstep(0.68, 0.96, heightT) * 0.55);

        vec3 L = normalize(vec3(0.4, 0.7, 0.6));
        float lit = 0.55 + 0.45 * max(dot(normalize(vNormalW + vec3(0.0, 1e-5, 0.0)), L), 0.0);
        float sonar = evalSonarField(vWorldPos, uSonarWaves, uSonarStrengths);

        col *= lit * (0.45 + 0.55 * uSunIntensity);
        col += vec3(0.14, 0.85, 1.0) * sonar * 0.48;
        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(3.5)), 1.0);
      }
    `,
  });
}

/**
 * Hydrothermal Vent Volcanic Chimney Shader (NaN-proof!).
 */
export function createVentMaterial(shared: SharedAbyssUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uSunIntensity: shared.uSunIntensity,
      uBiolumeIntensity: shared.uBiolumeIntensity,
      uSubPos: shared.uSubPos,
      uSubDir: shared.uSubDir,
      uSubLightIntensity: shared.uSubLightIntensity,
      uSonarWaves: shared.uSonarWaves,
      uSonarStrengths: shared.uSonarStrengths,
    },
    vertexShader: /* glsl */ `
      attribute float aMagmaGlow;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vMagma;
      void main() {
        vMagma = aMagmaGlow;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSunIntensity;
      uniform float uBiolumeIntensity;
      uniform vec3 uSubPos;
      uniform vec3 uSubDir;
      uniform float uSubLightIntensity;
      uniform vec4 uSonarWaves[3];
      uniform vec3 uSonarStrengths;

      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vMagma;

      ${GLSL_COMMON_CHUNK}

      void main() {
        vec3 N = normalize(vNormalW + vec3(0.0, 1e-5, 0.0));
        vec3 rock = vec3(0.055, 0.068, 0.090) * (0.45 + 0.55 * uSunIntensity);
        float ndl = max(dot(N, normalize(vec3(0.3, 0.9, 0.2))), 0.18);

        float pulse = 0.78 + 0.22 * sin(uTime * 3.1 + vWorldPos.y * 5.0);
        float magmaMask = pow(max(clamp(vMagma, 0.0, 1.0), 1e-5), 1.35) * pulse;
        vec3 magmaCol = mix(vec3(0.95, 0.24, 0.02), vec3(1.0, 0.72, 0.22), clamp(magmaMask * 1.1, 0.0, 1.0));
        float magmaGain = 0.95 + 1.25 * uBiolumeIntensity;

        vec3 subLight = evalSubSearchlight(vWorldPos, N, uSubPos, uSubDir, uSubLightIntensity);
        float sonar = evalSonarField(vWorldPos, uSonarWaves, uSonarStrengths);

        vec3 col = rock * ndl + magmaCol * magmaMask * magmaGain + subLight * 0.42 + vec3(0.18, 0.92, 1.0) * sonar * 0.6;
        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(4.5)), 1.0);
      }
    `,
  });
}

/**
 * Swaying Branching Corals & Bioluminescent Sea Fans Shader (NaN-proof!).
 */
export function createCoralMaterial(shared: SharedAbyssUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uSunDir: shared.uSunDir,
      uSunIntensity: shared.uSunIntensity,
      uBiolumeIntensity: shared.uBiolumeIntensity,
      uSubPos: shared.uSubPos,
      uSubDir: shared.uSubDir,
      uSubLightIntensity: shared.uSubLightIntensity,
      uSonarWaves: shared.uSonarWaves,
      uSonarStrengths: shared.uSonarStrengths,
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 aCoralColor;
      attribute float aSway;
      attribute float aBioTip;

      varying vec3 vColor;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vBioTip;

      void main() {
        vec3 pos = position;
        float sway = aSway * aSway * 0.14;
        pos.x += sin(uTime * 1.45 + pos.x * 1.2 + pos.z * 0.9) * sway;
        pos.z += cos(uTime * 1.15 + pos.z * 1.3 - pos.x * 0.8) * sway * 0.85;

        vColor = aCoralColor;
        vBioTip = aBioTip;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uSunIntensity;
      uniform float uBiolumeIntensity;
      uniform vec3 uSubPos;
      uniform vec3 uSubDir;
      uniform float uSubLightIntensity;
      uniform vec4 uSonarWaves[3];
      uniform vec3 uSonarStrengths;

      varying vec3 vColor;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vBioTip;

      ${GLSL_COMMON_CHUNK}

      void main() {
        vec3 N = normalize(vNormalW + vec3(0.0, 1e-5, 0.0));
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        float ndl = max(dot(N, normalize(uSunDir)), 0.24);
        float rim = pow(max(1.0 - clamp(dot(N, V), 0.0, 1.0), 1e-5), 2.4);

        vec3 lit = vColor * (0.28 + 0.84 * ndl) * (0.25 + 0.80 * uSunIntensity);

        float sonar = evalSonarField(vWorldPos, uSonarWaves, uSonarStrengths);
        float pulse = 0.82 + 0.18 * sin(uTime * 2.2 + vWorldPos.x * 1.7 + vWorldPos.z * 1.4);
        vec3 glow = vColor * vBioTip * pulse * (0.24 + 0.88 * uBiolumeIntensity + sonar * 1.35);
        vec3 subLight = evalSubSearchlight(vWorldPos, N, uSubPos, uSubDir, uSubLightIntensity);

        vec3 col = lit + glow + vColor * rim * (0.18 + 0.32 * uBiolumeIntensity) + subLight * (vColor + 0.2) + vec3(0.24, 0.96, 1.0) * sonar * 0.55;
        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(4.0)), 1.0);
      }
    `,
  });
}

/**
 * Shimmering Rising Micro-Bubbles Point-Sprite Shader (NaN-proof!).
 */
export function createBubbleMaterial(shared: SharedAbyssUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunIntensity: shared.uSunIntensity,
      uBiolumeIntensity: shared.uBiolumeIntensity,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * (290.0 / max(1.0, -mvPos.z)), 1.5, 22.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uSunIntensity;
      uniform float uBiolumeIntensity;
      varying float vAlpha;
      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float r = length(uv);
        if (r > 1.0) discard;
        float rim = smoothstep(0.55, 0.88, r) * (1.0 - smoothstep(0.88, 1.0, r));
        float spec = exp(-pow(length(uv - vec2(-0.32, -0.32)) / 0.22, 2.0));
        float core = (1.0 - r) * 0.16;
        float intensity = clamp((rim * 0.85 + spec * 1.10 + core) * vAlpha * (0.55 + 0.45 * uSunIntensity + 0.25 * uBiolumeIntensity), 0.0, 1.2);
        vec3 col = mix(vec3(0.45, 0.94, 1.0), vec3(0.92, 0.99, 1.0), spec);
        gl_FragColor = vec4(clamp(col * intensity, vec3(0.0), vec3(2.5)), clamp(intensity, 0.0, 1.0));
      }
    `,
  });
}

/**
 * Bioluminescent Marine Snow & Glowing Plankton Motes Shader (NaN-proof!).
 */
export function createPlanktonMaterial(shared: SharedAbyssUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uSunIntensity: shared.uSunIntensity,
      uBiolumeIntensity: shared.uBiolumeIntensity,
      uSonarWaves: shared.uSonarWaves,
      uSonarStrengths: shared.uSonarStrengths,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aColor;

      varying vec3 vColor;
      varying float vTwinkle;
      varying vec3 vWorldPos;

      void main() {
        vec3 pos = position;
        pos.x += sin(uTime * 0.45 + aPhase) * 0.16;
        pos.y += cos(uTime * 0.38 + aPhase * 1.3) * 0.12;
        pos.z += sin(uTime * 0.42 + aPhase * 0.8) * 0.16;

        vColor = aColor;
        vTwinkle = 0.55 + 0.45 * sin(uTime * 2.4 + aPhase * 3.7);
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;

        vec4 mvPos = viewMatrix * wp;
        gl_PointSize = clamp(aSize * (250.0 / max(1.0, -mvPos.z)), 1.5, 18.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uSunIntensity;
      uniform float uBiolumeIntensity;
      uniform vec4 uSonarWaves[3];
      uniform vec3 uSonarStrengths;

      varying vec3 vColor;
      varying float vTwinkle;
      varying vec3 vWorldPos;

      ${GLSL_COMMON_CHUNK}

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float r = length(uv);
        if (r > 1.0) discard;
        float soft = pow(max(1.0 - r, 1e-5), 2.2);
        float sonar = evalSonarField(vWorldPos, uSonarWaves, uSonarStrengths);
        float power = clamp((0.26 + 0.30 * uSunIntensity + 0.85 * uBiolumeIntensity + sonar * 1.4) * vTwinkle, 0.0, 2.2);
        vec3 col = mix(vColor, vec3(0.45, 0.98, 1.0), clamp(sonar * 0.5, 0.0, 0.7));
        gl_FragColor = vec4(clamp(col * soft * power, vec3(0.0), vec3(3.0)), clamp(soft * min(1.0, power), 0.0, 1.0));
      }
    `,
  });
}
