import * as THREE from 'three';

/**
 * Chrome Metal ANGLE-safe GLSL Wet Chongqing Mountain Road & Bluestone Shader
 * - All pow(max(x, 1e-5), y) guarded against NaN/Inf
 * - Micro-grain asphalt normal perturbation
 * - Shimmering crimson/amber/emerald neon puddle streaks
 * - 3-layer concentric raindrop ripples
 * - Crisp road lane markings & crosswalk stripes
 * - Smooth 3-climate transitions (rain / day / snow, zero snow whiteout)
 */
export function createWetRoadMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: {
    uTime: { value: number };
    uRain: { value: number };
    uSnow: { value: number };
    uDay: { value: number };
  };
} {
  const uniforms = {
    uTime: { value: 0 },
    uRain: { value: 1.0 },
    uSnow: { value: 0.0 },
    uDay: { value: 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform float uRain;
      uniform float uSnow;
      uniform float uDay;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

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

      float rippleLayer(vec2 p, float t, float scale) {
        vec2 cell = floor(p * scale);
        vec2 local = fract(p * scale) - 0.5;
        float h = hash21(cell);
        float phase = fract(t * (0.55 + h * 0.45) + h * 6.2831);
        vec2 offset = vec2(hash21(cell + 13.1), hash21(cell + 37.7)) - 0.5;
        float d = length(local - offset * 0.42);
        float radius = phase * 0.46;
        float ring1 = exp(-pow(max(abs(d - radius) * 28.0, 1e-5), 2.0));
        float ring2 = exp(-pow(max(abs(d - radius * 0.62) * 34.0, 1e-5), 2.0)) * 0.45;
        return (ring1 + ring2) * (1.0 - phase) * smoothstep(0.0, 0.08, phase);
      }

      void main() {
        vec2 wp = vWorldPos.xz;
        float zCoord = wp.y;
        float xCoord = wp.x;

        // Multi-octave micro-grain asphalt bump + aggregate sparkle
        float grainCoarse = noise2D(wp * 11.0);
        float grainMid = noise2D(wp * 29.0 + vec2(5.2, 3.8));
        float grainFine = noise2D(wp * 68.0 - vec2(1.9, 8.4));
        float grain = grainCoarse * 0.45 + grainMid * 0.35 + grainFine * 0.20;

        // Subtle asphalt crack / tar repair seam
        float crackWave = sin(xCoord * 0.55 + noise2D(wp * 1.4) * 3.2);
        float tarSeam = smoothstep(0.985, 0.998, abs(crackWave)) * 0.28;

        // Glossy tire-track wetness channels along eastbound & westbound wheel paths
        float track1 = exp(-pow(max((zCoord - 5.18) * 2.5, 1e-5), 2.0));
        float track2 = exp(-pow(max((zCoord - 6.22) * 2.5, 1e-5), 2.0));
        float track3 = exp(-pow(max((zCoord - 7.58) * 2.5, 1e-5), 2.0));
        float track4 = exp(-pow(max((zCoord - 8.62) * 2.5, 1e-5), 2.0));
        float tireTracks = clamp(track1 + track2 + track3 + track4, 0.0, 1.0);

        // Standing puddles concentrated near curbs, crosswalk & tire ruts
        float curbGutter = smoothstep(5.05, 4.35, zCoord) + smoothstep(8.75, 9.45, zCoord);
        float puddleNoise = noise2D(wp * 0.46 + vec2(3.1, 1.7)) * 0.65 + noise2D(wp * 1.15 - vec2(2.4, 4.1)) * 0.35;
        float puddleMask = clamp(smoothstep(0.34, 0.68, puddleNoise) + tireTracks * 0.36 + curbGutter * 0.32, 0.0, 1.0);
        float wetness = mix(0.16, 0.95, uRain) * (0.58 + 0.42 * puddleMask);

        // 3-layer concentric raindrop ripples
        float rip = 0.0;
        if (uRain > 0.01) {
          rip += rippleLayer(wp, uTime, 1.15) * 0.55;
          rip += rippleLayer(wp + vec2(4.3, 2.7), uTime * 1.18, 1.85) * 0.38;
          rip += rippleLayer(wp + vec2(-2.9, 6.1), uTime * 0.92, 2.65) * 0.28;
          rip *= uRain * (0.42 + 0.58 * puddleMask);
        }

        // Perturbed normal from multi-octave asphalt micro-grain + raindrop ripples (smoother inside glossy tire tracks/puddles)
        float roughMask = 1.0 - puddleMask * uRain * 0.62;
        float gx = (noise2D(wp * 22.0 + vec2(0.06, 0.0)) - noise2D(wp * 22.0 - vec2(0.06, 0.0))) * roughMask;
        float gz = (noise2D(wp * 22.0 + vec2(0.0, 0.06)) - noise2D(wp * 22.0 - vec2(0.0, 0.06))) * roughMask;
        vec3 N = normalize(vWorldNormal + vec3(gx * 0.22 + rip * 0.22, 0.0, gz * 0.22 - rip * 0.22));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(max(1.0 - ndotv, 1e-5), 2.8);

        // Base asphalt color across climates (deep wet-polished obsidian at night — zero pale silver washout!)
        vec3 asphaltNight = mix(vec3(0.015, 0.018, 0.027), vec3(0.036, 0.041, 0.054), grain);
        asphaltNight *= (1.0 - tireTracks * 0.32 * uRain - tarSeam * 0.45);
        vec3 asphaltDay = mix(vec3(0.175, 0.180, 0.192), vec3(0.245, 0.250, 0.262), grain);
        asphaltDay *= (1.0 - tireTracks * 0.10 - tarSeam * 0.25);
        vec3 baseCol = mix(asphaltNight, asphaltDay, uDay);

        // Road centerline double-dashed paint (z ~ 6.85), curb edge lines & crosswalk zebra stripes (x in [2.5, 5.1])
        float centerLine = smoothstep(0.085, 0.028, abs(zCoord - 6.85)) *
          step(0.42, fract(xCoord * 0.32));
        float edgeLines = smoothstep(0.07, 0.02, abs(zCoord - 4.42)) +
          smoothstep(0.07, 0.02, abs(zCoord - 9.28));
        float stopLine = smoothstep(0.11, 0.03, abs(xCoord - 2.05)) *
          step(6.95, zCoord) * step(zCoord, 9.15);

        float inCrosswalk = step(2.5, xCoord) * step(xCoord, 5.1) *
          step(4.65, zCoord) * step(zCoord, 9.05);
        float zebra = inCrosswalk * step(0.42, fract((zCoord - 4.65) * 1.45));
        float wearMask = 0.72 + 0.28 * noise2D(wp * 4.5);

        float paintMask = clamp((centerLine * 0.84 + edgeLines * 0.50 + zebra * 0.74 + stopLine * 0.65) * wearMask, 0.0, 1.0);
        vec3 paintCol = mix(vec3(0.22, 0.21, 0.19), vec3(0.64, 0.61, 0.54), uDay);
        // Subtle warm yellow centerline hue
        vec3 lineCol = mix(paintCol, mix(vec3(0.38, 0.28, 0.10), vec3(0.76, 0.62, 0.24), uDay), centerLine);
        baseCol = mix(baseCol, lineCol, paintMask * (1.0 - uSnow * 0.55));

        // Saturated Shimmering Chongqing Crimson / Amber / Ruby / Cobalt / Cyan Neon Puddle Reflections!
        float shimmer = 0.74 + 0.26 * sin(uTime * 2.35 + wp.x * 1.85 + wp.y * 2.6 + grain * 7.0);
        float hotpotGlow = exp(-pow(max((xCoord + 5.4) * 0.32, 1e-5), 2.0)) *
          smoothstep(9.55, 4.15, zCoord);
        float rubyVerticalGlow = exp(-pow(max((xCoord + 2.1) * 0.52, 1e-5), 2.0)) *
          smoothstep(9.35, 4.15, zCoord);
        float stairGlow = exp(-pow(max((xCoord + 0.1) * 0.44, 1e-5), 2.0)) *
          smoothstep(9.3, 4.15, zCoord);
        float noodleGlow = exp(-pow(max((xCoord - 4.2) * 0.34, 1e-5), 2.0)) *
          smoothstep(9.55, 4.15, zCoord);
        float shibatiBlue = exp(-pow(max((xCoord - 6.85) * 0.62, 1e-5), 2.0)) *
          smoothstep(8.4, 4.2, zCoord);
        float teaCyan = exp(-pow(max((xCoord - 9.4) * 0.36, 1e-5), 2.0)) *
          smoothstep(9.4, 4.2, zCoord);
        float streetlampPoolL = exp(-pow(max(length(vec2(xCoord + 9.6, zCoord - 4.9)) * 0.55, 1e-5), 2.0));
        float streetlampPoolR = exp(-pow(max(length(vec2(xCoord - 6.2, zCoord - 5.1)) * 0.58, 1e-5), 2.0));
        float streetlampPoolF = exp(-pow(max(length(vec2(xCoord - 10.6, zCoord - 8.8)) * 0.58, 1e-5), 2.0));

        vec3 neonReflect = vec3(0.0);
        neonReflect += vec3(0.95, 0.16, 0.06) * hotpotGlow * 0.52;
        neonReflect += vec3(0.92, 0.08, 0.18) * rubyVerticalGlow * 0.44;
        neonReflect += vec3(0.96, 0.26, 0.08) * stairGlow * 0.42;
        neonReflect += vec3(0.98, 0.48, 0.10) * noodleGlow * 0.46;
        neonReflect += vec3(0.10, 0.38, 0.96) * shibatiBlue * 0.34;
        neonReflect += vec3(0.08, 0.70, 0.88) * teaCyan * 0.36;
        neonReflect += vec3(0.96, 0.60, 0.18) * (streetlampPoolL + streetlampPoolR + streetlampPoolF) * 0.30;

        // Vertically stretched wet-puddle neon reflection ribbons boosted along glossy tire tracks & puddles
        float streak = 0.38 + 0.62 * noise2D(vec2(wp.x * 3.1, wp.y * 0.46 + uTime * 0.14));
        float mirrorBoost = 0.26 + 0.74 * puddleMask + tireTracks * 0.26;
        float nightFactor = (1.0 - uDay * 0.92);
        float fresnelCapped = clamp(0.28 + 0.48 * fresnel, 0.0, 0.72);
        vec3 reflRaw = neonReflect * streak * shimmer * mirrorBoost * (0.34 + 0.66 * wetness) * fresnelCapped * nightFactor;
        // Soft saturation-preserving compression so neon reflections stay rich & never desaturate into white!
        vec3 reflCol = reflRaw / (vec3(1.0) + reflRaw * 0.95);

        // Crisp subtle raindrop ring glints catching the neon sky & shop signs (never milky grey!)
        vec3 rippleTint = mix(vec3(0.28, 0.38, 0.56), vec3(0.92, 0.46, 0.22), clamp(hotpotGlow + noodleGlow, 0.0, 1.0));
        vec3 rippleGlint = rippleTint * rip * (0.16 + 0.28 * fresnelCapped) * (0.28 + 0.72 * nightFactor);

        // Subtle specular night-sky bounce on wet puddles & polished tire ruts
        vec3 skySpec = mix(vec3(0.045, 0.075, 0.145), vec3(0.32, 0.36, 0.40), uDay) *
          fresnelCapped * wetness * (0.24 + tireTracks * 0.16);

        vec3 color = baseCol + reflCol + rippleGlint + skySpec;

        // Snow gutter dusting (strictly matte, capped luminance to avoid bloom whiteout!)
        if (uSnow > 0.01) {
          float edgeSnow = smoothstep(4.95, 4.25, zCoord) + smoothstep(8.75, 9.45, zCoord);
          float patchSnow = smoothstep(0.46, 0.80, noise2D(wp * 0.65 + vec2(11.4, 2.3)));
          float snowAmt = clamp((edgeSnow * 0.72 + patchSnow * 0.38 - tireTracks * 0.26) * uSnow, 0.0, 0.82);
          vec3 snowColor = vec3(0.60, 0.65, 0.72);
          color = mix(color, snowColor, snowAmt);
        }

        // Safety clamp against NaN / whiteout spikes
        color = clamp(color, vec3(0.0), vec3(0.88));
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });

  return { material, uniforms };
}

/** 3-Climate Procedural Chongqing Mountain-City Sky Dome */
export function createSkyDomeMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: {
    uTopColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uGlowColor: { value: THREE.Color };
    uTime: { value: number };
    uDay: { value: number };
  };
} {
  const uniforms = {
    uTopColor: { value: new THREE.Color(0x060b16) },
    uMidColor: { value: new THREE.Color(0x111a2c) },
    uHorizonColor: { value: new THREE.Color(0x281822) },
    uGlowColor: { value: new THREE.Color(0x5a2824) },
    uTime: { value: 0 },
    uDay: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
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
      precision highp float;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGlowColor;
      uniform float uTime;
      uniform float uDay;
      varying vec3 vDir;

      void main() {
        vec3 d = normalize(vDir);
        float elev = clamp(d.y, -0.35, 1.0);

        // In day mode, shift sky horizon bands down slightly so 3/4 isometric views
        // show radiant cerulean sky transitioning warmly into apricot-gold river mist!
        float lowStart = mix(-0.08, -0.26, uDay);
        float midEnd = mix(0.28, 0.06, uDay);
        float topEnd = mix(0.82, 0.42, uDay);

        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(lowStart, midEnd, elev));
        col = mix(col, uTopColor, smoothstep(midEnd - 0.04, topEnd, elev));

        // Subtle misty mountain horizon glow (warm city bounce at night / warm golden haze in day)
        float az = atan(d.z, d.x);
        float ridge = 0.04 * sin(az * 3.0 + 0.8) + 0.02 * sin(az * 7.0 - 1.2) - uDay * 0.14;
        float mistBand = exp(-pow(max((elev - ridge) * mix(8.5, 5.2, uDay), 1e-5), 2.0));
        col += uGlowColor * mistBand * mix(0.22, 0.28, uDay);

        // Soft sunlit warm disc during 江城晴午
        if (uDay > 0.01) {
          vec3 sunDir = normalize(vec3(0.42, 0.24, -0.87));
          float sunDot = max(dot(d, sunDir), 0.0);
          float sunHalo = pow(max(sunDot, 1e-5), 10.0) * 0.36 + pow(max(sunDot, 1e-5), 64.0) * 0.42;
          col += vec3(1.0, 0.86, 0.62) * sunHalo * uDay;
        }

        // Subtle drifting clouds
        float cloud = sin(az * 5.0 + uTime * 0.03) * cos(elev * 14.0 - uTime * 0.02);
        col += mix(vec3(0.025, 0.03, 0.04), vec3(0.08, 0.075, 0.065), uDay) *
          smoothstep(0.2, 0.9, cloud) * smoothstep(-0.08, 0.35, elev);

        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(0.92)), 1.0);
      }
    `,
  });

  return { material, uniforms };
}

/**
 * Low-Glare Museum Fresnel Acrylic Panel (Chrome Metal MSAA safe: transmission: 0, depthWrite: false)
 */
export function createAcrylicGlassMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTint: { value: new THREE.Color(0x96bcd8) },
      uEdgeGlow: { value: new THREE.Color(0xd8e8f8) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uTint;
      uniform vec3 uEdgeGlow;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        float ndotv = abs(dot(normalize(vNormalW), normalize(vViewDir)));
        float fresnel = pow(max(1.0 - ndotv, 1e-5), 5.5);
        float border = smoothstep(0.025, 0.0, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
        float alpha = clamp(0.008 + fresnel * 0.062 + border * 0.22, 0.0, 0.24);
        vec3 col = mix(uTint, uEdgeGlow, clamp(fresnel * 0.75 + border, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/** Soft Fresnel volumetric streetlamp / headlight cone shader */
export function createVolumetricHaloMaterial(colorHex: number, opacity = 0.24): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        float verticalFade = smoothstep(0.0, 0.85, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
        float edgeFade = pow(max(abs(dot(normalize(vNormalW), normalize(vViewDir))), 1e-5), 1.45);
        float a = clamp(verticalFade * edgeFade * uOpacity, 0.0, 0.45);
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
  });
}

/** Soft Metal-safe spherical Fresnel atmospheric halo for hanging lantern clusters */
export function createLanternHaloMaterial(colorHex: number, opacity = 0.16): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        float ndotv = clamp(dot(normalize(vNormalW), normalize(vViewDir)), 0.0, 1.0);
        float glow = pow(max(ndotv, 1e-5), 2.4) * uOpacity;
        gl_FragColor = vec4(uColor * glow, glow);
      }
    `,
  });
}

/** Apply gentle wind breeze sway vertex shader patch to GPU-instanced Banyan foliage */
export function applyLeafSwayShader(
  material: THREE.MeshStandardMaterial,
  timeUniform: { value: number }
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = timeUniform;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uWindTime;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #else
        vec3 instOrigin = vec3(0.0);
      #endif
      float windPhase = uWindTime * 1.65 + instOrigin.x * 0.72 + instOrigin.z * 0.58 + instOrigin.y * 0.45;
      float tipFactor = clamp(uv.y, 0.0, 1.0);
      transformed.x += sin(windPhase) * 0.048 * tipFactor;
      transformed.z += cos(windPhase * 0.82) * 0.034 * tipFactor;`
    );
  };
  material.customProgramCacheKey = () => 'cq-banyan-leaf-sway-v1';
}
