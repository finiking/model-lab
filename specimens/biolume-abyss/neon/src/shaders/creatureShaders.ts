import * as THREE from 'three';
import { GLSL_COMMON_CHUNK, SharedAbyssUniforms } from './commonNoise';

/**
 * Hero Humpback Whale Custom GLSL Shader (V2 Sculpted Deep-Ocean Shading + Zero Whiteout Glare!):
 *  - Rich dark oceanic slate-indigo dorsal hide + restrained pleated belly (cleanly below bloom threshold!)
 *  - Razor-crisp animated dorsal wave caustics contrasted vividly against deep navy skin
 *  - Ethereal electric-cyan bioluminescent constellation lines (igniting in Abyss mode & on Sonar Pulse!)
 */
export function createWhaleMaterial(shared: SharedAbyssUniforms): THREE.ShaderMaterial {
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
      uSonarWaves: shared.uSonarWaves,
      uSonarStrengths: shared.uSonarStrengths,
      uTurnBank: { value: 0 },
      uSongGlow: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uTurnBank;
      attribute float aSwimPhase;
      attribute float aVentral;
      attribute float aBioMask;
      attribute float aFinSide;

      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying vec2 vUv;
      varying float vSwimPhase;
      varying float vVentral;
      varying float vBioMask;

      void main() {
        vec3 pos = position;
        vec3 n = normal;

        float safePhase = max(clamp(aSwimPhase, 0.0, 1.15), 1e-4);
        float wavePhase = uTime * 2.15 - aSwimPhase * 4.4;
        float amp = pow(safePhase, 2.15) * 0.42;
        float dy = sin(wavePhase) * amp;
        float headNod = -sin(uTime * 2.15) * 0.042 * (1.0 - smoothstep(0.0, 0.35, aSwimPhase));
        pos.y += dy + headNod;

        float curveX = uTurnBank * pow(aSwimPhase - 0.25, 2.0) * 0.34;
        pos.x += curveX;

        if (abs(aFinSide) > 0.5) {
          float span = max(0.0, (abs(pos.x) - 0.42) / 1.48);
          float flap = sin(uTime * 2.15 - 1.1) * 0.13 * span * span;
          float bankTilt = uTurnBank * aFinSide * 0.15 * span;
          pos.y += flap + bankTilt;
          pos.z -= abs(flap) * 0.16;
        }

        float dAmp = 2.15 * pow(safePhase, 1.15) * 0.42;
        float slope = cos(wavePhase) * amp * (-4.4) + sin(wavePhase) * dAmp;
        n = normalize(n + vec3(0.0, 0.0, -slope * 0.20));

        vUv = uv;
        vSwimPhase = aSwimPhase;
        vVentral = aVentral;
        vBioMask = aBioMask;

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
      uniform float uCausticsIntensity;
      uniform float uBiolumeIntensity;
      uniform vec3 uAmbientTop;
      uniform vec3 uAmbientBottom;
      uniform vec3 uSubPos;
      uniform vec3 uSubDir;
      uniform float uSubLightIntensity;
      uniform vec4 uSonarWaves[3];
      uniform vec3 uSonarStrengths;
      uniform float uSongGlow;

      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying vec2 vUv;
      varying float vSwimPhase;
      varying float vVentral;
      varying float vBioMask;

      ${GLSL_COMMON_CHUNK}

      void main() {
        vec3 N = normalize(vNormalW + vec3(0.0, 1e-5, 0.0));
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        vec3 L = normalize(uSunDir);

        // Deep rich oceanic indigo-slate dorsal hide vs restrained creamy-blue ventral belly (ZERO whiteout glare!)
        float mottle = fbm2(vec2(vSwimPhase * 13.0, vUv.y * 9.0));
        float fineSkin = fbm2(vec2(vSwimPhase * 42.0, vUv.y * 30.0));
        float barnacles = smoothstep(0.75, 0.90, fbm2(vec2(vSwimPhase * 28.0 + 4.0, vUv.y * 22.0)));

        vec3 dorsalCol = mix(vec3(0.022, 0.056, 0.118), vec3(0.058, 0.128, 0.215), mottle * 0.72 + fineSkin * 0.28);
        vec3 ventralCol = mix(vec3(0.32, 0.44, 0.52), vec3(0.49, 0.60, 0.67), mottle);
        vec3 albedo = mix(dorsalCol, ventralCol, clamp(vVentral, 0.0, 1.0));
        albedo = mix(albedo, vec3(0.56, 0.66, 0.72), barnacles * (0.24 + 0.30 * vVentral));

        // Pelagic underwater lighting (rich directional form modeling)
        float ndl = max(dot(N, L), 0.0);
        float hemi = N.y * 0.5 + 0.5;
        vec3 ambient = mix(uAmbientBottom * 0.9, uAmbientTop * 0.62, hemi) * (0.50 + 0.36 * uSunIntensity);
        vec3 diffuse = albedo * (ambient + uSunColor * ndl * 0.68 * uSunIntensity);

        // Restrained wet hydro-skin specular highlight + grazing turquoise rim
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 1e-5), 64.0) * (0.14 + 0.28 * uSunIntensity) * (1.0 - 0.55 * vVentral);
        float rim = pow(max(1.0 - clamp(dot(N, V), 0.0, 1.0), 1e-5), 3.6);
        vec3 rimCol = mix(vec3(0.08, 0.66, 0.90), vec3(0.32, 0.88, 0.98), uSunIntensity);

        // SHARP REAL-TIME OVERHEAD CAUSTICS WEB projected vividly across the dark indigo dorsal back!
        float dorsalFace = smoothstep(-0.05, 0.72, N.y);
        float caust = evalCaustics(vWorldPos.xz * 1.55 - vWorldPos.y * 0.22, uTime);
        vec3 caustLight = vec3(0.36, 0.95, 1.0) * caust * dorsalFace * (0.76 - 0.35 * vVentral) * uCausticsIntensity;

        // Submersible twin searchlights illuminating the whale when sweeping nearby
        vec3 subBeam = evalSubSearchlight(vWorldPos, N, uSubPos, uSubDir, uSubLightIntensity);

        // ETHEREAL BIOLUMINESCENT CONSTELLATION LINES & STAR NODES
        float sonar = evalSonarField(vWorldPos, uSonarWaves, uSonarStrengths);
        float pulseWave = 0.65 + 0.35 * sin(uTime * 2.4 - vSwimPhase * 8.0);
        float fineVein = smoothstep(0.36, 0.84, vBioMask);
        float starNodes = pow(max(smoothstep(0.66, 0.92, vnoise2(vec2(vSwimPhase * 34.0, vUv.y * 24.0))), 1e-5), 2.0);
        float constell = (fineVein * pulseWave + starNodes * 0.90 * fineVein);

        // Subtle in sunlit mode (so it never washes out skin), radiant in Twilight/Abyss & on Sonar Pulse!
        float abyssMask = smoothstep(0.35, 1.1, uBiolumeIntensity);
        float bioPower = (0.12 + 1.15 * abyssMask) * uBiolumeIntensity + sonar * 1.65 + uSongGlow * 0.62;
        vec3 bioCol = mix(vec3(0.06, 0.80, 1.0), vec3(0.56, 0.97, 1.0), starNodes + sonar * 0.35);
        vec3 biolume = bioCol * constell * bioPower;

        vec3 sonarSweep = vec3(0.18, 0.94, 1.0) * sonar * (0.38 + 0.62 * rim);

        vec3 color = diffuse + caustLight + subBeam * (albedo * 1.5 + 0.22) + uSunColor * spec + rimCol * rim * (0.20 + 0.30 * uBiolumeIntensity) + biolume + sonarSweep;
        gl_FragColor = vec4(clamp(color, vec3(0.0), vec3(4.2)), 1.0);
      }
    `,
  });
}

/**
 * Translucent Subsurface-Scattered Bioluminescent Jellyfish Umbrella Bell Shader (NaN-proof!).
 */
export function createJellyBellMaterial(
  shared: SharedAbyssUniforms,
  primaryHex: string,
  secondaryHex: string,
  phaseOffset: number
): THREE.ShaderMaterial {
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
      uPrimaryColor: { value: new THREE.Color(primaryHex) },
      uSecondaryColor: { value: new THREE.Color(secondaryHex) },
      uPhaseOffset: { value: phaseOffset },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPhaseOffset;
      attribute float aBellProfile;
      attribute float aRadialRib;

      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vProfile;
      varying float vRib;
      varying float vPulse;

      void main() {
        vec3 pos = position;
        float safeProf = max(aBellProfile, 1e-4);
        float p = uTime * 2.15 + uPhaseOffset - aBellProfile * 1.85;
        float contract = sin(p);
        float radialScale = 1.0 + contract * 0.16 * pow(safeProf, 1.25);
        pos.xz *= radialScale;
        pos.y += -contract * 0.11 * (1.0 - aBellProfile * 0.6);

        vProfile = aBellProfile;
        vRib = aRadialRib;
        vPulse = 0.5 + 0.5 * contract;

        vec4 wp = modelMatrix * vec4(pos, 1.0);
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
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;

      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vProfile;
      varying float vRib;
      varying float vPulse;

      ${GLSL_COMMON_CHUNK}

      void main() {
        vec3 N = normalize(vNormalW + vec3(0.0, 1e-5, 0.0));
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(max(1.0 - ndv, 1e-5), 2.2);

        float marginGlow = smoothstep(0.70, 1.0, vProfile);
        float apexGlow = 1.0 - smoothstep(0.0, 0.55, vProfile);
        float ribGlow = pow(max(vRib, 1e-5), 3.0) * (0.35 + 0.65 * vProfile);

        float sonar = evalSonarField(vWorldPos, uSonarWaves, uSonarStrengths);
        vec3 subLight = evalSubSearchlight(vWorldPos, N, uSubPos, uSubDir, uSubLightIntensity);

        vec3 baseCol = mix(uSecondaryColor, uPrimaryColor, smoothstep(0.15, 0.92, vProfile));
        baseCol = mix(baseCol, vec3(0.45, 0.98, 1.0), clamp(sonar * 0.45, 0.0, 0.7));

        // Restrained jewel-like luminance so overlapping translucent jellyfish bells keep rich multi-hue detail!
        float lumScale = (0.38 + 0.35 * uBiolumeIntensity) * (0.84 + 0.28 * vPulse) + sonar * 0.72;
        float structure = fresnel * 0.88 + marginGlow * 0.68 + ribGlow * 0.42 + apexGlow * 0.18 + 0.05;
        vec3 col = baseCol * structure * lumScale + subLight * 0.30;

        float alpha = clamp(structure * (0.40 + 0.18 * uBiolumeIntensity + 0.22 * sonar), 0.04, 0.82);
        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(2.4)), alpha);
      }
    `,
  });
}

/**
 * Warm Glowing Inner Gonads & Manubrium Core inside the translucent jellyfish bell (NaN-proof!).
 */
export function createJellyGonadMaterial(
  shared: SharedAbyssUniforms,
  coreHex: string,
  phaseOffset: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uBiolumeIntensity: shared.uBiolumeIntensity,
      uSonarWaves: shared.uSonarWaves,
      uSonarStrengths: shared.uSonarStrengths,
      uCoreColor: { value: new THREE.Color(coreHex) },
      uPhaseOffset: { value: phaseOffset },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPhaseOffset;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vPulse;
      void main() {
        vec3 pos = position;
        float p = sin(uTime * 2.15 + uPhaseOffset);
        pos.xz *= (1.0 + p * 0.08);
        pos.y += -p * 0.07;
        vPulse = 0.5 + 0.5 * p;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBiolumeIntensity;
      uniform vec4 uSonarWaves[3];
      uniform vec3 uSonarStrengths;
      uniform vec3 uCoreColor;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vPulse;

      ${GLSL_COMMON_CHUNK}

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        float ndv = clamp(abs(dot(normalize(vNormalW + vec3(0.0, 1e-5, 0.0)), V)), 0.0, 1.0);
        float glow = 0.45 + 0.55 * pow(max(ndv, 1e-5), 0.7);
        float sonar = evalSonarField(vWorldPos, uSonarWaves, uSonarStrengths);
        float inten = (0.62 + 0.58 * uBiolumeIntensity + sonar * 1.1) * (0.85 + 0.30 * vPulse);
        vec3 col = mix(uCoreColor, vec3(1.0, 0.96, 0.92), 0.25) * glow * inten;
        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(4.0)), clamp(glow * 0.72, 0.1, 0.92));
      }
    `,
  });
}

/**
 * Flowing Ruffled Oral Arms & Delicate Marginal Tentacles Shader (NaN-proof!).
 */
export function createJellyStrandMaterial(
  shared: SharedAbyssUniforms,
  primaryHex: string,
  secondaryHex: string,
  phaseOffset: number,
  isOralArm: boolean
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uBiolumeIntensity: shared.uBiolumeIntensity,
      uSonarWaves: shared.uSonarWaves,
      uSonarStrengths: shared.uSonarStrengths,
      uPrimaryColor: { value: new THREE.Color(primaryHex) },
      uSecondaryColor: { value: new THREE.Color(secondaryHex) },
      uPhaseOffset: { value: phaseOffset },
      uIsOralArm: { value: isOralArm ? 1.0 : 0.0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPhaseOffset;
      uniform float uIsOralArm;
      attribute float aTrailT;
      attribute float aStrandId;

      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vTrailT;

      void main() {
        vec3 pos = position;
        float t = max(aTrailT, 1e-4);
        float w1 = uTime * 2.15 + uPhaseOffset - t * 4.6 + aStrandId;
        float w2 = uTime * 1.35 - t * 3.1 + aStrandId * 1.7;
        float swayAmp = (uIsOralArm > 0.5 ? 0.18 : 0.26) * pow(t, 1.35);

        pos.x += sin(w1) * swayAmp + cos(w2) * swayAmp * 0.45;
        pos.z += cos(w1 * 0.92) * swayAmp + sin(w2 * 1.1) * swayAmp * 0.45;
        pos.y += -sin(uTime * 2.15 + uPhaseOffset - t * 2.2) * 0.085;

        vUv = uv;
        vTrailT = aTrailT;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBiolumeIntensity;
      uniform vec4 uSonarWaves[3];
      uniform vec3 uSonarStrengths;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform float uIsOralArm;

      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vTrailT;

      ${GLSL_COMMON_CHUNK}

      void main() {
        float sonar = evalSonarField(vWorldPos, uSonarWaves, uSonarStrengths);
        float edgeDist = clamp(abs(vUv.x - 0.5) * 2.0, 0.0, 1.0);
        float ribbonProfile = uIsOralArm > 0.5
          ? (0.35 + 0.65 * pow(max(edgeDist, 1e-5), 1.6))
          : (1.0 - edgeDist * 0.4) * (0.65 + 0.35 * sin(vTrailT * 34.0 - uTime * 4.2));

        float tipFade = (1.0 - smoothstep(0.62, 1.0, vTrailT)) * smoothstep(0.0, 0.06, vTrailT);
        vec3 col = mix(uSecondaryColor, uPrimaryColor, clamp(vTrailT, 0.0, 1.0));
        col = mix(col, vec3(0.45, 0.98, 1.0), clamp(sonar * 0.45, 0.0, 0.7));

        float inten = (0.44 + 0.58 * uBiolumeIntensity + sonar * 1.05) * (uIsOralArm > 0.5 ? 0.95 : 0.78);
        float alpha = clamp(ribbonProfile * tipFade * (uIsOralArm > 0.5 ? 0.64 : 0.54), 0.0, 0.92);
        gl_FragColor = vec4(clamp(col * inten * alpha, vec3(0.0), vec3(4.0)), alpha);
      }
    `,
  });
}

/**
 * 360-Instance Silver Sardine Baitball Custom GLSL Shader (V2 Metallic Scale Counter-Shading + NaN-proof!):
 */
export function createSardineMaterial(shared: SharedAbyssUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uSunDir: shared.uSunDir,
      uSunColor: shared.uSunColor,
      uSunIntensity: shared.uSunIntensity,
      uBiolumeIntensity: shared.uBiolumeIntensity,
      uAmbientTop: shared.uAmbientTop,
      uAmbientBottom: shared.uAmbientBottom,
      uSubPos: shared.uSubPos,
      uSubDir: shared.uSubDir,
      uSubLightIntensity: shared.uSubLightIntensity,
      uSonarWaves: shared.uSonarWaves,
      uSonarStrengths: shared.uSonarStrengths,
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aSwimT;
      attribute float aFlank;
      attribute vec2 aInstanceData; // x = phase, y = tailSpeed

      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vFlank;
      varying float vSwimT;

      void main() {
        vec3 pos = position;
        float phase = aInstanceData.x;
        float freq = aInstanceData.y;

        float safeSwim = max(aSwimT, 1e-4);
        float tailBend = sin(uTime * freq + phase - aSwimT * 5.2) * 0.036 * pow(safeSwim, 1.45);
        pos.x += tailBend;

        vec4 instPos = instanceMatrix * vec4(pos, 1.0);
        vec4 wp = modelMatrix * instPos;
        vWorldPos = wp.xyz;

        mat3 instNormalMat = mat3(modelMatrix) * mat3(instanceMatrix);
        vNormalW = normalize(instNormalMat * normal);
        vFlank = aFlank;
        vSwimT = aSwimT;

        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunIntensity;
      uniform float uBiolumeIntensity;
      uniform vec3 uAmbientTop;
      uniform vec3 uAmbientBottom;
      uniform vec3 uSubPos;
      uniform vec3 uSubDir;
      uniform float uSubLightIntensity;
      uniform vec4 uSonarWaves[3];
      uniform vec3 uSonarStrengths;

      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vFlank;
      varying float vSwimT;

      ${GLSL_COMMON_CHUNK}

      void main() {
        vec3 N = normalize(vNormalW + vec3(0.0, 1e-5, 0.0));
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        vec3 L = normalize(uSunDir);

        // Crisp metallic counter-shading: deep steel-cobalt back vs mirror-silver flanks & belly!
        vec3 dorsal = vec3(0.024, 0.092, 0.215);
        vec3 silver = vec3(0.82, 0.93, 1.00);
        float flankSharp = smoothstep(0.18, 0.78, vFlank);
        vec3 base = mix(dorsal, silver, flankSharp);

        float ndl = max(dot(N, L), 0.0);
        float hemi = N.y * 0.5 + 0.5;
        vec3 ambient = mix(uAmbientBottom * 0.85, uAmbientTop * 0.75, hemi) * (0.42 + 0.55 * uSunIntensity);

        // Sharp mercury-silver metallic scale glint as fish bank through sunbeams!
        vec3 H = normalize(L + V);
        float glint = pow(max(dot(N, H), 1e-5), 52.0) * (0.55 + 1.85 * uSunIntensity) * (0.30 + 0.70 * flankSharp);
        float rim = pow(max(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 1e-5), 2.4);

        vec3 subLight = evalSubSearchlight(vWorldPos, N, uSubPos, uSubDir, uSubLightIntensity);

        float sonar = evalSonarField(vWorldPos, uSonarWaves, uSonarStrengths);
        float lateralBand = exp(-pow((vFlank - 0.55) / 0.16, 2.0));
        vec3 bioCol = vec3(0.24, 0.92, 1.0) * (lateralBand * uBiolumeIntensity * 0.68 + sonar * 1.15);

        vec3 col = base * (ambient + uSunColor * ndl * 0.88 * uSunIntensity)
          + uSunColor * glint
          + subLight * (base * 1.55 + 0.35)
          + vec3(0.32, 0.88, 1.0) * rim * (0.24 + 0.26 * uBiolumeIntensity)
          + bioCol;

        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(4.0)), 1.0);
      }
    `,
  });
}
