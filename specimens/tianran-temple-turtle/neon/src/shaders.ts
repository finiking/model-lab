import * as THREE from 'three';

/**
 * Custom Atmospheric Sky Dome (Morning Mountain Mist / Autumn Dusk / Moonlit Sanctuary)
 * Chrome Metal safe: strictly guarded pow(max(..., 0.0), ...), zero NaN vectors.
 */
export function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x7ea8c4) },
      uMidColor: { value: new THREE.Color(0xc8d9db) },
      uHorizonColor: { value: new THREE.Color(0xf4e3be) },
      uSunDir: { value: new THREE.Vector3(0.65, 0.45, 0.42).normalize() },
      uSunColor: { value: new THREE.Color(0xfff5d6) },
      uMoonWeight: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position + vec3(1e-6));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uMoonWeight;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 dir = normalize(vWorldDir + vec3(1e-6));
        float h = clamp(dir.y, -0.15, 1.0);
        float t1 = smoothstep(-0.04, 0.24, h);
        float t2 = smoothstep(0.18, 0.78, h);
        vec3 col = mix(uHorizonColor, uMidColor, t1);
        col = mix(col, uTopColor, t2);

        // Soft glowing sun / moon halo
        vec3 sDir = normalize(uSunDir + vec3(1e-6));
        float sunDot = max(dot(dir, sDir), 0.0);
        float halo = pow(sunDot, mix(7.0, 14.0, uMoonWeight)) * mix(0.45, 0.34, uMoonWeight);
        float disc = smoothstep(mix(0.9965, 0.9978, uMoonWeight), mix(0.9992, 0.9995, uMoonWeight), sunDot);
        col += uSunColor * halo;
        col = mix(col, uSunColor * mix(1.18, 1.25, uMoonWeight), disc);

        // Soft painterly cloud bands
        vec2 uv = dir.xz / (max(dir.y, 0.08) + 0.35);
        float band = sin(uv.x * 1.4 + uTime * 0.018) * cos(uv.y * 1.1 - uTime * 0.012);
        float cloud = smoothstep(0.15, 0.85, band * 0.5 + 0.5) * smoothstep(0.02, 0.28, h) * (1.0 - smoothstep(0.45, 0.9, h));
        col = mix(col, mix(uHorizonColor, uSunColor, 0.4), cloud * mix(0.18, 0.07, uMoonWeight));

        // Crisp subtle stars in Moonlight mood
        if (uMoonWeight > 0.05 && dir.y > 0.06) {
          vec2 starGrid = floor(dir.xz / (dir.y + 0.25) * 90.0);
          float starSeed = hash21(starGrid);
          float twinkle = 0.65 + 0.35 * sin(uTime * 1.8 + starSeed * 62.0);
          float star = step(0.9935, starSeed) * smoothstep(0.08, 0.35, dir.y) * twinkle * uMoonWeight;
          col += vec3(0.86, 0.92, 1.0) * star * 0.85;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Song-ink layered distant Mount Qingshi & Dabie Mountain ridge shader.
 */
export function createMountainRidgeMaterial(layerFactor: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uNearColor: { value: new THREE.Color(0x45605c) },
      uFarColor: { value: new THREE.Color(0xaabcb8) },
      uFogColor: { value: new THREE.Color(0xd9e1da) },
      uSunDir: { value: new THREE.Vector3(0.65, 0.45, 0.42).normalize() },
      uSunColor: { value: new THREE.Color(0xfff0cf) },
      uLayer: { value: layerFactor },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal + vec3(1e-6));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uNearColor;
      uniform vec3 uFarColor;
      uniform vec3 uFogColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uLayer;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 n = normalize(vWorldNormal + vec3(1e-6));
        vec3 s = normalize(uSunDir + vec3(1e-6));
        float ndl = max(dot(n, s), 0.0);
        vec3 base = mix(uNearColor, uFarColor, uLayer);
        // Song-ink ridge darkening at crests, mist lightening in valleys
        float heightGrad = smoothstep(-2.0, 26.0, vWorldPos.y);
        vec3 shaded = base * (0.76 + 0.36 * ndl) + uSunColor * pow(ndl, 3.0) * 0.14 * (1.0 - uLayer * 0.5);
        float valleyMist = (1.0 - heightGrad) * (0.38 + 0.34 * uLayer);
        vec3 col = mix(shaded, uFogColor, clamp(valleyMist + uLayer * 0.32, 0.0, 0.86));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Crystal-clear Custom GLSL Emerald Wishing Pond Surface Shader:
 * - Multi-layer wind ripples
 * - Continuous concentric rings at the bamboo spring water spout
 * - Interactive concentric splash & nibble rings around the fishing bobber
 * - Physical Fresnel reflection blending transparent emerald water into sky/temple glint
 * - Soft shoreline foam against pond stone edges and mossy basking rocks
 * - NO transmission > 0 (100% Chrome Metal MSAA safe!)
 */
export function createPondWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0.0 },
      uSunDir: { value: new THREE.Vector3(0.65, 0.45, 0.42).normalize() },
      uSunColor: { value: new THREE.Color(0xfff0cf) },
      uShallowColor: { value: new THREE.Color(0x2c9b84) },
      uDeepColor: { value: new THREE.Color(0x0d4f49) },
      uSkyReflect: { value: new THREE.Color(0xcfe2dc) },
      uSpoutPos: { value: new THREE.Vector2(5.35, 1.55) },
      uBobberPos: { value: new THREE.Vector2(1.52, 4.22) },
      uRippleStrength: { value: 0.45 },
      uSplashAge: { value: 10.0 },
      uSplashPos: { value: new THREE.Vector2(1.52, 4.22) },
      uLanternGlow: { value: 0.45 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uSpoutPos;
      uniform vec2 uBobberPos;
      uniform float uRippleStrength;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float dSpout = length(wp.xz - uSpoutPos);
        float dBobber = length(wp.xz - uBobberPos);

        float w1 = sin(wp.x * 1.45 + uTime * 1.15) * cos(wp.z * 1.25 - uTime * 0.95) * 0.011;
        float w2 = sin(dSpout * 7.5 - uTime * 4.8) * exp(-dSpout * 0.55) * 0.018;
        float w3 = sin(dBobber * 8.2 - uTime * 5.6) * exp(-dBobber * 0.72) * 0.022 * uRippleStrength;
        wp.y += w1 + w2 + w3;

        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uSkyReflect;
      uniform vec2 uSpoutPos;
      uniform vec2 uBobberPos;
      uniform float uRippleStrength;
      uniform float uSplashAge;
      uniform vec2 uSplashPos;
      uniform float uLanternGlow;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float pondEdgeSDF(vec2 p) {
        vec2 q = abs(p - vec2(0.0, 4.1)) - vec2(7.4 - 1.65, 4.5 - 1.65);
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 1.65;
      }

      float waveHeight(vec2 p) {
        float h = 0.0;
        h += sin(p.x * 2.1 + uTime * 1.35 + sin(p.y * 1.4)) * 0.008;
        h += cos(p.y * 2.6 - uTime * 1.12 + cos(p.x * 1.7)) * 0.007;
        h += sin((p.x + p.y) * 3.8 + uTime * 1.9) * 0.004;

        // Continuous bamboo spring splash rings
        float ds = length(p - uSpoutPos);
        h += sin(ds * 11.5 - uTime * 6.4) * exp(-ds * 0.62) * 0.026;

        // Continuous interactive bobber/nibble ripples
        float db = length(p - uBobberPos);
        h += sin(db * 13.0 - uTime * 7.2) * exp(-db * 0.85) * 0.024 * uRippleStrength;

        // Expanding shock-ring on cast splash / turtle release splash
        if (uSplashAge < 3.0) {
          float dr = length(p - uSplashPos);
          float ringRadius = uSplashAge * 2.35;
          float band = exp(-pow((dr - ringRadius) * 3.2, 2.0)) * exp(-uSplashAge * 1.15);
          h += sin((dr - ringRadius) * 18.0) * band * 0.045;
        }
        return h;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float sdf = pondEdgeSDF(p);
        if (sdf > 0.04) discard;

        // Analytic-finite-difference surface normal
        float eps = 0.04;
        float hL = waveHeight(p - vec2(eps, 0.0));
        float hR = waveHeight(p + vec2(eps, 0.0));
        float hD = waveHeight(p - vec2(0.0, eps));
        float hU = waveHeight(p + vec2(0.0, eps));
        vec3 N = normalize(vec3(hL - hR, 2.0 * eps, hD - hU) + vec3(1e-6));

        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-6));
        vec3 L = normalize(uSunDir + vec3(1e-6));
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = 0.06 + 0.94 * pow(max(1.0 - ndotv, 0.0), 4.0);

        // Shallow edge vs deep emerald center color
        float edgeProx = smoothstep(-1.85, -0.05, sdf);
        vec3 waterCol = mix(uDeepColor, uShallowColor, edgeProx * 0.78 + 0.14);

        // Sky & subtle golden temple/ginkgo warm reflection
        vec3 R = reflect(-V, N);
        float skyMix = clamp(R.y * 0.65 + 0.35, 0.0, 1.0);
        vec3 reflCol = mix(uShallowColor * 0.85, uSkyReflect, skyMix);
        // Warm reflection shimmer from temple & lanterns across north/east water
        float templeZone = smoothstep(5.5, -0.5, p.y) * smoothstep(7.5, 0.0, abs(p.x));
        reflCol += vec3(0.95, 0.62, 0.24) * templeZone * (0.08 + 0.24 * uLanternGlow) * (0.5 + 0.5 * sin(p.x * 3.5 + uTime * 2.1));

        // Crisp sun/moon specular sparkle
        vec3 H = normalize(L + V + vec3(1e-6));
        float spec = pow(max(dot(N, H), 0.0), 140.0) * 1.15;
        float broadSpec = pow(max(dot(N, H), 0.0), 26.0) * 0.18;

        // Foam rings at bamboo spout, bobber splash, and shoreline edge
        float ds = length(p - uSpoutPos);
        float spoutFoam = exp(-ds * 2.6) * (0.55 + 0.35 * sin(ds * 18.0 - uTime * 9.0));
        float db = length(p - uBobberPos);
        float bobberFoam = exp(-db * 3.2) * uRippleStrength * 0.42;

        float splashFoam = 0.0;
        if (uSplashAge < 2.2) {
          float dr = length(p - uSplashPos);
          float rr = uSplashAge * 2.35;
          splashFoam = exp(-pow((dr - rr) * 4.4, 2.0)) * exp(-uSplashAge * 1.25) * 0.72;
        }

        float shoreFoam = smoothstep(-0.22, -0.02, sdf) * (0.28 + 0.15 * sin(p.x * 7.0 + p.y * 6.0 + uTime * 2.0));
        float foam = clamp(spoutFoam + bobberFoam + splashFoam + shoreFoam, 0.0, 0.88);

        vec3 col = mix(waterCol, reflCol, fresnel * 0.72);
        col += uSunColor * (spec + broadSpec);
        col = mix(col, vec3(0.92, 0.97, 0.95), foam * 0.72);

        // Keep top-down view crystal-clear so koi, turtles, lotus basin & sunken coins shine through!
        float alpha = mix(0.34, 0.78, fresnel);
        alpha = max(alpha, foam * 0.78);
        alpha *= smoothstep(0.02, -0.10, sdf);

        gl_FragColor = vec4(col, clamp(alpha, 0.28, 0.86));
      }
    `,
  });
}

/**
 * Custom GLSL Underwater Voronoi Caustics material for the mossy pond floor & submerged stone.
 */
export function createPondFloorCausticsMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uSunColor: { value: new THREE.Color(0xfff0cf) },
      uCausticIntensity: { value: 1.05 },
      uBaseTint: { value: new THREE.Color(0x2d5446) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal + vec3(1e-6));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunColor;
      uniform float uCausticIntensity;
      uniform vec3 uBaseTint;
      varying vec3 vWorldPos;
      varying vec3 vNormal;

      vec2 hash22(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }

      float voronoiCaustic(vec2 uv, float t) {
        vec2 i = floor(uv);
        vec2 f = fract(uv);
        float minDist = 1.0;
        float secondDist = 1.0;
        for (int y = -1; y <= 1; y++) {
          for (int x = -1; x <= 1; x++) {
            vec2 neighbor = vec2(float(x), float(y));
            vec2 pt = hash22(i + neighbor);
            pt = 0.5 + 0.42 * sin(t + 6.2831 * pt);
            float d = length(neighbor + pt - f);
            if (d < minDist) {
              secondDist = minDist;
              minDist = d;
            } else if (d < secondDist) {
              secondDist = d;
            }
          }
        }
        float edge = clamp(secondDist - minDist, 0.0, 1.0);
        return pow(max(1.0 - smoothstep(0.0, 0.24, edge), 0.0), 2.2);
      }

      void main() {
        vec2 p = vWorldPos.xz;
        // Procedural mossy stone tiles + river pebble grain
        vec2 tile = fract(p * 0.65);
        float seam = smoothstep(0.02, 0.06, tile.x) * smoothstep(0.02, 0.06, tile.y)
                   * smoothstep(0.02, 0.06, 1.0 - tile.x) * smoothstep(0.02, 0.06, 1.0 - tile.y);
        float moss = 0.5 + 0.5 * sin(p.x * 1.1 + sin(p.y * 0.9)) * cos(p.y * 1.2);
        vec3 stone = mix(uBaseTint * 0.62, uBaseTint * 1.18, seam);
        stone = mix(stone, vec3(0.18, 0.42, 0.29), moss * 0.35);

        // Two overlapping animated Voronoi caustic webs — strictly attenuated on steep stone walls!
        float upFacing = pow(max(vNormal.y, 0.0), 2.2);
        float submergedMask = smoothstep(-0.04, -0.45, vWorldPos.y);
        float c1 = voronoiCaustic(p * 1.12 + vec2(uTime * 0.08, -uTime * 0.06), uTime * 1.05);
        float c2 = voronoiCaustic(p * 1.62 + vec2(-uTime * 0.06, uTime * 0.09), uTime * 1.32 + 2.4);
        float caustic = clamp((c1 * 0.62 + c2 * 0.50), 0.0, 1.15) * upFacing * submergedMask;

        // Wet dark mossy stone wall tint on vertical basin sides
        vec3 wallStone = mix(vec3(0.20, 0.28, 0.24), vec3(0.14, 0.22, 0.19), seam);
        stone = mix(wallStone, stone, upFacing);

        // Gentle bridge shadow across west arch
        float underBridge = exp(-pow((p.x + 3.55) * 0.72, 2.0)) * smoothstep(-0.5, 0.6, p.y) * smoothstep(8.6, 7.6, p.y);
        float shadowFactor = 1.0 - underBridge * 0.52;

        float depthFade = clamp(1.0 + vWorldPos.y * 0.14, 0.56, 1.0);
        vec3 col = stone * (0.68 + 0.32 * max(vNormal.y, 0.0)) * shadowFactor;
        col += uSunColor * vec3(0.74, 1.0, 0.90) * caustic * 0.52 * uCausticIntensity * depthFade * shadowFactor;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/** Flowing sparkling bamboo-spout mountain spring water stream shader. */
export function createWaterStreamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0.0 },
      uTint: { value: new THREE.Color(0xcff3ec) },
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
      uniform vec3 uTint;
      varying vec2 vUv;
      void main() {
        float streak1 = sin(vUv.x * 16.0 - uTime * 12.0 + sin(vUv.y * 12.0)) * 0.5 + 0.5;
        float streak2 = sin(vUv.x * 28.0 - uTime * 17.5 + vUv.y * 18.0) * 0.5 + 0.5;
        float sparkle = pow(max(streak1 * streak2, 0.0), 1.6);
        float endFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
        vec3 col = mix(uTint, vec3(1.0), sparkle * 0.72);
        float alpha = (0.48 + 0.42 * sparkle) * endFade;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/** Translucent curling bronze-cauldron incense smoke wisps shader. */
export function createIncenseSmokeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0.0 },
      uColor: { value: new THREE.Color(0xeae3d4) },
      uOpacity: { value: 0.24 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aPhase;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float rise = uv.y;
        pos.x += sin(rise * 4.2 - uTime * 1.15 + aPhase) * 0.42 * rise + rise * rise * 0.35;
        pos.z += cos(rise * 3.8 - uTime * 0.95 + aPhase * 1.7) * 0.34 * rise;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float centerMask = 1.0 - abs(vUv.x * 2.0 - 1.0);
        centerMask = pow(max(centerMask, 0.0), 1.8);
        float vertical = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.32, vUv.y);
        float wisp = 0.62 + 0.38 * sin(vUv.y * 10.0 - uTime * 2.2 + vUv.x * 5.0);
        float alpha = centerMask * vertical * wisp * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/** Soft drifting mountain cloud/mist ribbon shader. */
export function createMountainMistMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0.0 },
      uColor: { value: new THREE.Color(0xf2ebd9) },
      uOpacity: { value: 0.32 },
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
      uniform float uOpacity;
      varying vec2 vUv;

      float noise(vec2 p) {
        return sin(p.x) * cos(p.y) * 0.5 + 0.5;
      }

      void main() {
        vec2 uv = vUv;
        float n1 = noise(vec2(uv.x * 5.5 + uTime * 0.06, uv.y * 3.2));
        float n2 = noise(vec2(uv.x * 11.0 - uTime * 0.04, uv.y * 6.5 + 1.7));
        float cloud = mix(n1, n2, 0.42);
        float edgeX = smoothstep(0.0, 0.25, uv.x) * smoothstep(1.0, 0.75, uv.x);
        float edgeY = smoothstep(0.0, 0.35, uv.y) * smoothstep(1.0, 0.65, uv.y);
        float alpha = smoothstep(0.28, 0.85, cloud) * edgeX * edgeY * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/** Subtle Zen mountain-mist atmospheric grade & ink-vignette post-processing ShaderPass. */
export const ZenVignetteShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uVignetteStrength: { value: 0.22 },
    uWarmth: { value: 0.04 },
    uMoodTint: { value: new THREE.Color(0xfff5e2) },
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
    uniform float uWarmth;
    uniform vec3 uMoodTint;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec2 d = vUv - vec2(0.5);
      float dist = dot(d, d);
      float vig = 1.0 - smoothstep(0.18, 0.68, dist) * uVignetteStrength;
      vec3 col = tex.rgb * mix(vec3(1.0), uMoodTint, uWarmth);
      col *= vig;
      gl_FragColor = vec4(col, tex.a);
    }
  `,
};
