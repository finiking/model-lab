import * as THREE from 'three';

const GLSL_NOISE_LIB = /* glsl */ `
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float vnoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);

  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

  float nx00 = mix(n000, n100, u.x);
  float nx10 = mix(n010, n110, u.x);
  float nx01 = mix(n001, n101, u.x);
  float nx11 = mix(n011, n111, u.x);

  float nxy0 = mix(nx00, nx10, u.y);
  float nxy1 = mix(nx01, nx11, u.y);
  return mix(nxy0, nxy1, u.z);
}

float fbm(vec3 p) {
  float val = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 5; i++) {
    val += amp * vnoise(p);
    p = p * 2.04 + vec3(13.1, 7.7, 5.3);
    amp *= 0.5;
  }
  return val;
}
`;

/**
 * 1. Colossal Banded Jupiter Shader with Turbulent Zonal Jets & Great Red Spot Vortex
 * Linear luminance calibrated strictly below bloom threshold (0.95) for razor-sharp IMAX banding.
 */
export function createJupiterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.32, 0.42, 0.85).normalize() },
      uIgnitionFlash: { value: 0 },
      uImpactDir: { value: new THREE.Vector3(-0.32, 0.58, 0.75).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying vec3 vLocalDir;

      void main() {
        vLocalDir = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE_LIB}
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying vec3 vLocalDir;

      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uIgnitionFlash;
      uniform vec3 uImpactDir;

      void main() {
        vec3 n = normalize(vNormalWorld);
        vec3 p = normalize(vLocalDir);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);

        // Slow atmospheric differential rotation
        float drift = uTime * 0.012;
        float lon = atan(p.z, p.x) + drift;
        float lat = asin(clamp(p.y, -0.999, 0.999));

        // Domain-warped zonal turbulent jet streams
        vec3 sampleP = vec3(cos(lon) * 2.8, p.y * 6.8, sin(lon) * 2.8);
        float warp1 = fbm(sampleP + vec3(drift * 1.4, 0.0, -drift));
        float warp2 = fbm(sampleP * 2.3 + vec3(warp1 * 2.4, p.y * 2.2, warp1 * 1.8));
        float fineTurb = fbm(sampleP * 5.8 + vec3(warp2 * 2.8, warp1 * 1.4, 0.0));

        float bandLat = lat * 12.5 + (warp1 - 0.5) * 1.45 + (warp2 - 0.5) * 0.72;
        float zoneWave = sin(bandLat) * 0.5 + 0.5;
        float subBand = sin(bandLat * 2.45 + warp2 * 3.1) * 0.5 + 0.5;
        float shearStreak = fbm(vec3(lon * 6.0 + warp2 * 3.5, lat * 22.0, 1.7));

        // Deep, rich Cassini / Juno Jovian palette (linear calibrated below 0.80 -> zero bloom washout)
        vec3 creamZone = vec3(0.76, 0.65, 0.51);
        vec3 ochreBelt = vec3(0.60, 0.36, 0.19);
        vec3 rustBelt = vec3(0.42, 0.16, 0.08);
        vec3 slateBand = vec3(0.28, 0.25, 0.26);
        vec3 darkPolar = vec3(0.18, 0.17, 0.20);

        vec3 col = mix(ochreBelt, creamZone, smoothstep(0.24, 0.78, zoneWave));
        col = mix(col, rustBelt, smoothstep(0.50, 0.90, subBand) * 0.80);
        col = mix(col, slateBand, smoothstep(0.58, 0.94, shearStreak) * 0.45);
        col *= (0.78 + 0.36 * fineTurb);

        // High-latitude polar darkening
        float polarMask = smoothstep(0.56, 0.95, abs(p.y));
        col = mix(col, darkPolar, polarMask * 0.82);

        // Iconic Great Red Spot vortex positioned clearly in the visible sunlit upper-right quadrant!
        float grsLon = 0.86 + drift * 0.4;
        float grsLat = 0.48;
        float dLon = atan(sin(lon - grsLon), cos(lon - grsLon));
        float dLat = lat - grsLat;
        vec2 grsUV = vec2(dLon / 0.30, dLat / 0.16);
        float grsR = length(grsUV);

        if (grsR < 1.7) {
          float angle = atan(grsUV.y, grsUV.x);
          float swirl = angle + (1.7 - grsR) * 4.2 + uTime * 0.09;
          float vortexTex = fbm(vec3(cos(swirl) * grsR * 3.2, sin(swirl) * grsR * 3.2, grsR * 3.6));

          // Pale turbulent collar ring carving out the Great Red Spot
          float collar = smoothstep(1.42, 0.98, grsR) * smoothstep(0.68, 0.98, grsR);
          col = mix(col, creamZone * 1.12, collar * 0.72);

          // Deep crimson-terracotta spiral eye
          float coreMask = smoothstep(1.04, 0.22, grsR);
          vec3 grsOuter = vec3(0.64, 0.21, 0.09);
          vec3 grsInner = vec3(0.42, 0.09, 0.04);
          vec3 grsCol = mix(grsOuter, grsInner, smoothstep(0.22, 0.82, vortexTex));
          col = mix(col, grsCol, coreMask * 0.94);
        }

        // Solar terminator & physical limb darkening
        float ndotl = dot(n, normalize(uSunDir));
        float dayFactor = smoothstep(-0.14, 0.56, ndotl);
        float ndotv = max(dot(n, viewDir), 0.0);
        float limbDark = pow(max(ndotv, 1e-5), 0.42);

        // Warm copper twilight scatter along the terminator
        vec3 terminatorTint = vec3(0.54, 0.20, 0.07) * smoothstep(-0.22, 0.10, ndotl) * (1.0 - smoothstep(0.05, 0.42, ndotl));
        vec3 litCol = col * (0.032 + dayFactor * 0.92 * limbDark) + terminatorTint * 0.22;

        // Warm amber-orange atmospheric Fresnel rim scattering
        float fresnel = pow(max(1.0 - ndotv, 1e-5), 3.6);
        vec3 rimColor = vec3(0.86, 0.44, 0.18);
        litCol += rimColor * fresnel * (0.10 + 0.56 * smoothstep(-0.20, 0.45, ndotl));

        // Localized Jovian Ignition fiery combustion glow on upper-left cloud tops (capped against whiteout)
        if (uIgnitionFlash > 0.001) {
          float impactDot = max(dot(n, normalize(uImpactDir)), 0.0);
          float hotspot = pow(max(impactDot, 1e-5), 11.0);
          float shockRing = exp(-pow((acos(clamp(impactDot, -1.0, 1.0)) - (0.09 + uIgnitionFlash * 0.34)) * 18.0, 2.0));
          vec3 flashCol = vec3(0.96, 0.52, 0.14) * hotspot * 1.15 + vec3(0.95, 0.32, 0.06) * shockRing * 0.85;
          litCol += flashCol * uIgnitionFlash;
        }

        gl_FragColor = vec4(litCol, 1.0);
      }
    `,
  });
}

/**
 * 2. Smooth Exponential Planetary Atmospheric Limb Scattering Halo (ZERO hard outer edge!)
 */
export function createAtmosphereHaloMaterial(
  colorHex: number,
  intensity = 0.72,
  surfaceRatio = 0.935
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uSunDir: { value: new THREE.Vector3(-0.32, 0.42, 0.85).normalize() },
      uIntensity: { value: intensity },
      uSurfaceNdotV: { value: Math.sqrt(Math.max(1.0 - surfaceRatio * surfaceRatio, 0.01)) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      uniform vec3 uColor;
      uniform vec3 uSunDir;
      uniform float uIntensity;
      uniform float uSurfaceNdotV;

      void main() {
        vec3 n = normalize(vNormalWorld);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        // BackSide normal points outward; at silhouette edge dot(n, viewDir) = 0; toward center = -1.
        // Inside the planet surface (ndotv > uSurfaceNdotV), the planet sphere occludes this shell.
        float ndotv = clamp(-dot(n, viewDir), 0.0, 1.0);
        float t = clamp(ndotv / max(uSurfaceNdotV, 0.05), 0.0, 1.0);
        // Smooth exponential decay to 0.0 right at the outer halo edge!
        float glow = pow(max(t, 1e-5), 3.4) * smoothstep(0.0, 0.16, t);
        float sunBias = smoothstep(-0.35, 0.48, dot(n, normalize(uSunDir)));
        float alpha = glow * (0.20 + 0.80 * sunBias) * uIntensity;
        gl_FragColor = vec4(uColor * alpha, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}

/**
 * 3. Frozen Earth Surface Shader with Glacial Continents, Terminator & 10,000 Planetary Engines
 */
export function createFrozenEarthMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      // Angled sun creates dramatic sunlit glacial left-limb + rich night hemisphere full of Planetary Engine cyan lights!
      uSunDir: { value: new THREE.Vector3(-0.82, 0.36, 0.44).normalize() },
      uEngineBoost: { value: 1.45 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE_LIB}
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying vec3 vLocalDir;

      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uEngineBoost;

      void main() {
        vec3 n = normalize(vNormalWorld);
        vec3 p = normalize(vLocalDir);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);

        // Glacial continents & frozen fractured oceans
        float contNoise = fbm(p * 3.2 + vec3(1.4, -0.6, 2.2));
        float detailNoise = fbm(p * 10.5 + vec3(contNoise * 1.5));
        float cracks = abs(fbm(p * 18.0) - 0.5);

        float landMask = smoothstep(0.45, 0.56, contNoise);

        // Calibrated strictly below bloom threshold (0.95) for sharp icy detail!
        vec3 frozenOcean = mix(vec3(0.09, 0.20, 0.36), vec3(0.38, 0.58, 0.74), smoothstep(0.07, 0.01, cracks) * 0.62);
        vec3 glacialLand = mix(vec3(0.46, 0.58, 0.69), vec3(0.74, 0.81, 0.88), smoothstep(0.30, 0.74, detailNoise));
        vec3 albedo = mix(frozenOcean, glacialLand, landMask);

        float ndotl = dot(n, normalize(uSunDir));
        float day = smoothstep(-0.14, 0.38, ndotl);
        float night = smoothstep(0.14, -0.18, ndotl);

        // Vivid electric sapphire Rayleigh atmospheric limb scattering
        float ndotv = max(dot(n, viewDir), 0.0);
        float fresnel = pow(max(1.0 - ndotv, 1e-5), 3.2);
        float twilight = smoothstep(-0.24, 0.04, ndotl) * (1.0 - smoothstep(0.02, 0.32, ndotl));

        vec3 col = albedo * (0.042 + day * 0.82);
        col += vec3(0.14, 0.56, 1.0) * fresnel * (0.30 + 0.85 * smoothstep(-0.25, 0.45, ndotl));
        col += vec3(0.12, 0.46, 0.92) * twilight * 0.24;

        // 10,000 Planetary Engines: crisp pinpoint cyan-blue fusion beacons across the night-side terminator!
        vec3 engGrid = p * 56.0;
        vec3 cellId = floor(engGrid);
        vec3 cellF = fract(engGrid) - 0.5;
        float rnd = hash31(cellId);
        float clusterMask = smoothstep(0.36, 0.62, fbm(p * 5.8 + vec3(3.2, 0.9, -2.4)));

        float engineDot = 0.0;
        if (rnd > 0.68 && landMask > 0.28) {
          vec3 jitter = vec3(hash31(cellId + 7.1), hash31(cellId + 19.3), hash31(cellId + 31.7)) - 0.5;
          float d = length(cellF - jitter * 0.42);
          float pulse = 0.78 + 0.22 * sin(uTime * 3.2 + rnd * 42.0);
          engineDot = smoothstep(0.22, 0.025, d) * pulse * (0.45 + 0.55 * clusterMask);
        }

        // Secondary finer engine clusters
        vec3 engGrid2 = p * 98.0;
        vec3 c2 = floor(engGrid2);
        vec3 f2 = fract(engGrid2) - 0.5;
        float r2 = hash31(c2 + 101.0);
        if (r2 > 0.82 && landMask > 0.35) {
          float d2 = length(f2);
          engineDot += smoothstep(0.20, 0.02, d2) * 0.75;
        }

        vec3 engineColor = vec3(0.32, 0.88, 1.0) * 1.45 * uEngineBoost;
        col += engineColor * engineDot * (0.14 + 0.86 * night);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * 4. Animated Translucent Cloud Deck Parallax Shader for Frozen Earth
 */
export function createCloudDeckMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.82, 0.36, 0.44).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE_LIB}
      varying vec3 vNormalWorld;
      varying vec3 vLocalDir;
      uniform float uTime;
      uniform vec3 uSunDir;

      void main() {
        vec3 p = normalize(vLocalDir);
        vec3 n = normalize(vNormalWorld);

        float ang = uTime * 0.018;
        float ca = cos(ang);
        float sa = sin(ang);
        vec3 rp = vec3(p.x * ca - p.z * sa, p.y, p.x * sa + p.z * ca);

        float w = fbm(rp * 4.2 + vec3(0.0, uTime * 0.006, 0.0));
        float clouds = fbm(rp * 7.8 + vec3(w * 2.1, -w * 1.4, w * 1.8));
        float alpha = smoothstep(0.50, 0.80, clouds) * 0.46;

        float ndotl = dot(n, normalize(uSunDir));
        float lit = 0.06 + smoothstep(-0.16, 0.42, ndotl) * 0.70;
        vec3 col = mix(vec3(0.32, 0.56, 0.82), vec3(0.84, 0.90, 0.96), lit) * lit;

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * 5. Polar Aurora Curtain Shader (Electric Cyan -> Sapphire -> Violet)
 */
export function createAuroraMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float wave = sin(uv.x * 16.0 + uTime * 0.85) * 3.2 + cos(uv.x * 9.0 - uTime * 0.55) * 2.2;
        pos.z += wave * (0.25 + uv.y * 0.75);
        pos.y += sin(uv.x * 12.0 + uTime * 0.6) * 1.4;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE_LIB}
      varying vec2 vUv;
      uniform float uTime;
      uniform float uOpacity;

      void main() {
        float x = vUv.x;
        float y = vUv.y;

        // Vertical luminous aurora curtains & rays
        float rays1 = fbm(vec3(x * 28.0 + uTime * 0.25, y * 1.8, uTime * 0.14));
        float rays2 = fbm(vec3(x * 58.0 - uTime * 0.35, y * 1.2, 3.7));
        float streak = smoothstep(0.28, 0.78, rays1 * 0.62 + rays2 * 0.38);

        // Crisp luminous lower arc, feathery vertical fade upward
        float vMask = smoothstep(0.0, 0.16, y) * pow(max(1.0 - y, 1e-5), 1.45);
        float hMask = smoothstep(0.0, 0.14, x) * smoothstep(1.0, 0.86, x);

        vec3 baseCol = vec3(0.22, 0.90, 1.0);
        vec3 midCol = vec3(0.24, 0.52, 1.0);
        vec3 topCol = vec3(0.62, 0.28, 0.98);

        vec3 col = mix(baseCol, midCol, smoothstep(0.14, 0.52, y));
        col = mix(col, topCol, smoothstep(0.46, 0.90, y));

        float alpha = (0.24 + streak * 0.76) * vMask * hMask * 0.76 * uOpacity;
        gl_FragColor = vec4(col * (0.78 + streak * 0.45) * alpha, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}

/**
 * 6. Roche-Limit Captured Atmospheric Gas Accretion Ribbon Shader
 */
export function createGasStreamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIgnitionWave: { value: 0 },
      uOpacity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE_LIB}
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalWorld;

      uniform float uTime;
      uniform float uIgnitionWave;
      uniform float uOpacity;

      void main() {
        float u = vUv.x;
        float v = vUv.y;

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float centerCore = pow(max(abs(dot(normalize(vNormalWorld), viewDir)), 1e-5), 0.78);
        float endFade = smoothstep(0.0, 0.07, u) * smoothstep(1.0, 0.88, u);

        float flow = u * 8.5 - uTime * 0.62;
        float f1 = fbm(vec3(flow, v * 5.2 + sin(u * 6.5 - uTime * 0.45) * 0.35, uTime * 0.12));
        float f2 = fbm(vec3(flow * 2.4 + f1 * 1.4, v * 11.0, -uTime * 0.22));
        float filaments = smoothstep(0.20, 0.80, f1 * 0.60 + f2 * 0.40);

        // Icy cyan-sapphire Earth oxygen-nitrogen -> incandescent amber-orange plasma plunging into Jupiter!
        vec3 earthGas = vec3(0.32, 0.82, 1.0);
        vec3 midPlasma = vec3(0.72, 0.84, 0.96);
        vec3 jovianIon = vec3(0.98, 0.56, 0.22);

        vec3 col = mix(earthGas, midPlasma, smoothstep(0.15, 0.50, u));
        col = mix(col, jovianIon, smoothstep(0.46, 0.88, u));

        // Fiery-gold combustion wave racing down the captured hydrogen-oxygen stream (calibrated against whiteout)
        float burn = 0.0;
        if (uIgnitionWave > 0.001) {
          float waveFront = mix(0.22, 1.12, clamp(uIgnitionWave, 0.0, 1.0));
          float behindFront = smoothstep(waveFront + 0.14, waveFront - 0.18, u) * smoothstep(0.12, 0.34, u);
          float frontPeak = exp(-pow((u - waveFront) * 9.0, 2.0));
          burn = clamp(behindFront * 0.78 + frontPeak * 1.05, 0.0, 1.15);

          vec3 fireCol = mix(vec3(0.96, 0.32, 0.06), vec3(1.0, 0.78, 0.32), clamp(frontPeak * 0.75 + f2 * 0.45, 0.0, 1.0));
          col = mix(col, fireCol * 1.18, clamp(burn, 0.0, 1.0));
        }

        float alpha = (0.22 + filaments * 0.62) * centerCore * endFade * uOpacity * (1.0 + burn * 0.55);
        gl_FragColor = vec4(col * alpha * 0.92, clamp(alpha, 0.0, 0.92));
      }
    `,
  });
}

/**
 * 7. Solar Helium-Flash Photosphere & Radial Corona Shaders
 */
export function createSolarPhotosphereMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE_LIB}
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying vec3 vLocalDir;
      uniform float uTime;

      void main() {
        vec3 n = normalize(vNormalWorld);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndotv = max(dot(n, viewDir), 0.0);

        vec3 p = normalize(vLocalDir) * 5.2;
        float g1 = fbm(p + vec3(uTime * 0.15, -uTime * 0.11, uTime * 0.08));
        float g2 = fbm(p * 2.4 + vec3(g1 * 2.2) - vec3(uTime * 0.22));
        float gran = clamp(g1 * 0.55 + g2 * 0.45, 0.0, 1.0);

        vec3 deepRed = vec3(0.84, 0.15, 0.03);
        vec3 flareOrange = vec3(0.98, 0.46, 0.08);
        vec3 hotGold = vec3(1.0, 0.84, 0.44);

        vec3 col = mix(deepRed, flareOrange, smoothstep(0.22, 0.66, gran));
        col = mix(col, hotGold, smoothstep(0.60, 0.94, gran) * (0.4 + 0.6 * ndotv));

        float rim = pow(max(1.0 - ndotv, 1e-5), 2.2);
        col += vec3(0.98, 0.34, 0.06) * rim * 0.68;

        gl_FragColor = vec4(col * 1.08, 1.0);
      }
    `,
  });
}

export function createSolarCoronaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.85 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE_LIB}
      varying vec2 vUv;
      uniform float uTime;
      uniform float uIntensity;

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float r = length(centered);
        float ang = atan(centered.y, centered.x);

        float rays = fbm(vec3(cos(ang) * 4.5, sin(ang) * 4.5, uTime * 0.25));
        float rays2 = fbm(vec3(cos(ang * 2.0) * 6.0, sin(ang * 2.0) * 6.0, -uTime * 0.35 + 4.1));
        float coronaNoise = 0.58 + 0.52 * (rays * 0.6 + rays2 * 0.4);

        float coreHalo = exp(-r * 2.8) * 0.85;
        float outerRays = smoothstep(1.0, 0.18, r) * pow(max(1.0 - r, 1e-5), 2.2) * coronaNoise;
        float strength = (coreHalo + outerRays * 0.78) * smoothstep(1.0, 0.74, r) * uIntensity;

        vec3 col = mix(vec3(0.92, 0.20, 0.04), vec3(1.0, 0.72, 0.28), smoothstep(0.75, 0.15, r));
        gl_FragColor = vec4(col * strength, clamp(strength, 0.0, 1.0));
      }
    `,
  });
}

/**
 * 8. MOSS 550W Crimson Optical Aperture Core Shader
 * Uses exact planar local-space XY coordinates (NOT equirectangular sphere UVs) for razor-sharp concentric optical iris!
 */
export function createMossEyeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAlert: { value: 0 },
      uIgnition: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      void main() {
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform float uAlert;
      uniform float uIgnition;

      void main() {
        // Exact planar circular lens coordinate normalized to radius 0.58
        vec2 p = vLocalPos.xy / 0.58;
        float r = length(p);

        float freq = 2.0 + uAlert * 3.8 + uIgnition * 5.2;
        float pulse = 0.86 + 0.14 * sin(uTime * freq) + uIgnition * 0.35;

        // Deep obsidian optical camera glass base
        vec3 col = vec3(0.025, 0.008, 0.010);

        // Iconic concentric MOSS / 550W crimson-vermilion optical core + inner lens reflections
        float pupilCore = smoothstep(0.24, 0.0, r);
        float innerGlow = exp(-r * r * 6.5);
        float ring1 = exp(-pow((r - 0.36) * 20.0, 2.0));
        float ring2 = exp(-pow((r - 0.58) * 22.0, 2.0));
        float ring3 = exp(-pow((r - 0.80) * 26.0, 2.0));

        col += vec3(1.0, 0.12, 0.04) * innerGlow * 1.45 * pulse;
        col += vec3(1.0, 0.72, 0.42) * pupilCore * 1.35 * pulse;
        col += vec3(1.0, 0.22, 0.06) * ring1 * 0.95 * pulse;
        col += vec3(0.82, 0.12, 0.05) * ring2 * 0.62;
        col += vec3(0.55, 0.10, 0.08) * ring3 * 0.40;

        // Subtle curved glass Fresnel coating reflection + crisp camera-lens highlight crescent
        vec3 n = normalize(vNormalWorld);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(max(1.0 - max(dot(n, viewDir), 0.0), 1e-5), 2.6);
        col += vec3(0.88, 0.32, 0.24) * fresnel * 0.42;

        float specCrescent = smoothstep(0.14, 0.03, length(p - vec2(-0.32, 0.34)));
        float specTiny = smoothstep(0.07, 0.015, length(p - vec2(0.24, -0.26)));
        col += vec3(1.0, 0.94, 0.90) * specCrescent * 0.78;
        col += vec3(1.0, 0.55, 0.42) * specTiny * 0.45;

        float mask = smoothstep(1.02, 0.94, r);
        gl_FragColor = vec4(col * mask, 1.0);
      }
    `,
  });
}

/**
 * 9. Aft Fusion Thruster Mach-Diamond Exhaust Plume Shader
 */
export function createThrusterPlumeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPower: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform float uPower;

      void main() {
        float axial = clamp(vUv.y, 0.0, 1.0);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float edgeFade = pow(max(abs(dot(normalize(vNormalWorld), viewDir)), 1e-5), 0.72);

        float flicker = 0.92 + 0.08 * sin(uTime * 38.0 + axial * 14.0);
        float diamonds = 0.66 + 0.34 * pow(max(sin(axial * 22.0 - uTime * 14.0) * 0.5 + 0.5, 1e-5), 2.0);
        float core = pow(max(axial, 1e-5), 1.4) * edgeFade;

        vec3 outerCyan = vec3(0.16, 0.66, 1.0);
        vec3 hotCore = vec3(0.86, 0.96, 1.0);
        vec3 col = mix(outerCyan, hotCore, smoothstep(0.45, 0.95, axial * diamonds));

        float alpha = core * diamonds * flicker * clamp(uPower * 0.55, 0.14, 0.95);
        gl_FragColor = vec4(col * alpha * (0.85 + min(uPower, 2.2) * 0.35), clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}

/**
 * 10. Molten-Salt Thermal Radiator Animated Heat-Load Material
 */
export function createRadiatorMaterial(
  map: THREE.Texture,
  normalMap: THREE.Texture,
  roughnessMap: THREE.Texture,
  emissiveMap: THREE.Texture
): { material: THREE.MeshStandardMaterial; uniforms: { uTime: { value: number }; uHeat: { value: number } } } {
  const mat = new THREE.MeshStandardMaterial({
    map,
    normalMap,
    roughnessMap,
    emissiveMap,
    emissive: new THREE.Color('#ff5e22'),
    emissiveIntensity: 1.05,
    metalness: 0.55,
    roughness: 0.65,
  });
  return {
    material: mat,
    uniforms: {
      uTime: { value: 0 },
      uHeat: { value: 1.0 },
    },
  };
}

/**
 * 11. Jovian Ignition Focused Plasma Beam & Expanding Fiery Combustion Shockwave Shaders
 * Carefully balanced linear radiance so the combustion shockwave looks blazing & sculptural with ZERO whiteout!
 */
export function createIgnitionBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE_LIB}
      varying vec2 vUv;
      uniform float uTime;
      uniform float uStrength;

      void main() {
        float radial = 1.0 - abs(vUv.x - 0.5) * 2.0;
        float core = pow(max(radial, 1e-5), 2.8);
        float streak = 0.72 + 0.28 * fbm(vec3(vUv.y * 14.0 - uTime * 9.0, vUv.x * 6.0, uTime * 2.0));
        float ends = smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.88, vUv.y);

        vec3 col = mix(vec3(0.28, 0.82, 1.0), vec3(1.0, 0.92, 0.72), smoothstep(0.45, 0.96, core));
        col = mix(col, vec3(1.0, 0.52, 0.14), smoothstep(0.40, 0.95, vUv.y) * 0.72);

        float alpha = core * streak * ends * uStrength * 0.92;
        gl_FragColor = vec4(col * alpha * 1.25, clamp(alpha, 0.0, 0.95));
      }
    `,
  });
}

export function createIgnitionShockwaveMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE_LIB}
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying vec3 vLocalDir;
      uniform float uTime;
      uniform float uStrength;

      void main() {
        vec3 n = normalize(vNormalWorld);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndotv = abs(dot(n, viewDir));
        float rim = pow(max(1.0 - ndotv, 1e-5), 2.1);
        float turb = fbm(vLocalDir * 5.2 + vec3(uTime * 1.4, -uTime * 0.9, uTime * 0.6));

        // Rich sculptural fiery vermilion -> amber -> hot gold core (capped against whiteout!)
        vec3 deepFire = vec3(0.88, 0.22, 0.04);
        vec3 midAmber = vec3(1.0, 0.52, 0.10);
        vec3 hotGold = vec3(1.0, 0.86, 0.48);

        vec3 col = mix(deepFire, midAmber, smoothstep(0.24, 0.66, turb));
        col = mix(col, hotGold, smoothstep(0.62, 0.92, turb * 0.75 + (1.0 - rim) * 0.35));

        float alpha = (0.14 + rim * 0.68) * (0.48 + turb * 0.52) * uStrength * 0.85;
        gl_FragColor = vec4(col * alpha * 1.12, clamp(alpha, 0.0, 0.9));
      }
    `,
  });
}

/**
 * 12. Cinema Anamorphic Post-Processing ShaderPass
 */
export const AnamorphicCinemaShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1440, 810) },
    uTime: { value: 0 },
    uStreakIntensity: { value: 0.14 },
    uWarmBias: { value: 0.0 },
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
    uniform float uStreakIntensity;
    uniform float uWarmBias;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);

      // Gentle optical edge chromatic aberration
      vec2 caOffset = centered * r2 * 0.0036;
      float rCh = texture2D(tDiffuse, clamp(vUv + caOffset, 0.001, 0.999)).r;
      float gCh = texture2D(tDiffuse, vUv).g;
      float bCh = texture2D(tDiffuse, clamp(vUv - caOffset, 0.001, 0.999)).b;
      vec3 col = vec3(rCh, gCh, bCh);

      // Restrained horizontal anamorphic lens streak on true high-energy emissive highlights only
      vec2 texel = vec2(1.0 / max(uResolution.x, 1.0), 0.0);
      vec3 streak = vec3(0.0);
      for (int i = -4; i <= 4; i++) {
        if (i == 0) continue;
        float fi = float(i);
        float w = exp(-abs(fi) * 0.45);
        vec2 suv = clamp(vUv + texel * fi * 8.0, 0.001, 0.999);
        vec3 s = texture2D(tDiffuse, suv).rgb;
        float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
        vec3 bright = max(s - vec3(0.92), vec3(0.0)) * smoothstep(0.92, 1.35, lum);
        streak += bright * w;
      }
      vec3 anamTint = mix(vec3(0.76, 0.88, 1.0), vec3(1.0, 0.82, 0.64), clamp(uWarmBias * 0.5 + 0.5, 0.0, 1.0));
      col += streak * anamTint * uStreakIntensity * 0.18;

      // Subtle cinema split-toning
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = mix(vec3(0.96, 0.99, 1.04), vec3(1.01, 0.98, 0.97), clamp(uWarmBias * 0.5 + 0.5, 0.0, 1.0));
      vec3 hiTint = mix(vec3(0.98, 1.01, 1.04), vec3(1.03, 1.0, 0.96), clamp(uWarmBias * 0.5 + 0.5, 0.0, 1.0));
      col *= mix(shadowTint, hiTint, smoothstep(0.15, 0.75, luma));

      // Soft cinema vignette
      float vig = 1.0 - smoothstep(0.45, 1.15, length(centered * vec2(1.22, 1.0)));
      col *= mix(0.86, 1.0, vig);

      // Ultra-fine film grain
      float grain = (rand(vUv * uResolution + fract(uTime) * 17.0) - 0.5) * 0.012;
      col = max(col + vec3(grain), vec3(0.0));

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
