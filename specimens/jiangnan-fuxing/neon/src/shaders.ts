import * as THREE from 'three';

export interface CanalWaterUniforms {
  uTime: { value: number };
  uRainAmount: { value: number };
  uSpringAmount: { value: number };
  uSnowAmount: { value: number };
  uBoat1: { value: THREE.Vector3 };
  uBoat2: { value: THREE.Vector3 };
  uLanterns: { value: THREE.Vector3[] };
}

export function createCanalWaterMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: CanalWaterUniforms;
} {
  const uniforms: CanalWaterUniforms = {
    uTime: { value: 0 },
    uRainAmount: { value: 1 },
    uSpringAmount: { value: 0 },
    uSnowAmount: { value: 0 },
    uBoat1: { value: new THREE.Vector3(2.2, 2.15, 1.0) },
    uBoat2: { value: new THREE.Vector3(-4.2, 3.55, -1.0) },
    uLanterns: {
      value: [
        new THREE.Vector3(-8.5, -1.2, 0.8),
        new THREE.Vector3(-4.6, -1.5, 1.0),
        new THREE.Vector3(-1.8, -1.5, 1.0),
        new THREE.Vector3(2.4, -1.5, 0.95),
        new THREE.Vector3(5.2, -1.5, 0.95),
        new THREE.Vector3(9.4, -1.1, 0.75),
        new THREE.Vector3(2.2, 2.15, 0.85),  // boat 1 bow lantern
        new THREE.Vector3(-4.2, 3.55, 0.85), // boat 2 bow lantern
      ],
    },
  };

  const material = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    transparent: false,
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
      uniform float uTime;
      uniform float uRainAmount;
      uniform float uSpringAmount;
      uniform float uSnowAmount;
      uniform vec3 uBoat1;
      uniform vec3 uBoat2;
      uniform vec3 uLanterns[8];

      varying vec3 vWorldPos;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      // Multi-ring expanding raindrop ripples
      float rainRippleLayer(vec2 p, float scale, float speed, float seed) {
        vec2 uv = p * scale;
        vec2 id = floor(uv);
        vec2 gv = fract(uv) - 0.5;
        float h = hash21(id + seed);
        float t = fract(uTime * speed + h * 7.13);
        vec2 center = (vec2(hash21(id + 1.7 + seed), hash21(id + 3.9 + seed)) - 0.5) * 0.45;
        float d = length(gv - center);
        float radius = t * 0.46;
        float ring = sin((d - radius) * 44.0) * exp(-abs(d - radius) * 18.0);
        float fade = (1.0 - t) * smoothstep(0.0, 0.08, t);
        return ring * fade;
      }

      // Kelvin V-shaped boat wake trailing behind a moving awning boat
      float boatWake(vec2 xz, vec3 boat) {
        float dir = boat.z; // +1 moving +X, -1 moving -X
        float along = (boat.x - xz.x) * dir;
        float side = abs(xz.y - boat.y);
        if (along < -0.5 || along > 5.8) return 0.0;
        float spread = 0.24 + max(along, 0.0) * 0.22;
        float edge = exp(-pow(max(abs(side - spread), 1e-5) * 4.5, 2.0));
        float wave = sin(along * 12.0 - uTime * 4.5) * 0.5 + 0.5;
        float env = smoothstep(-0.3, 0.45, along) * (1.0 - smoothstep(1.8, 5.6, along));
        return edge * (0.45 + 0.55 * wave) * env;
      }

      void main() {
        vec2 xz = vWorldPos.xz;

        // Gentle ink-jade canal current waves
        float flow1 = sin(xz.x * 1.65 + uTime * 0.9 + sin(xz.y * 2.1) * 0.6);
        float flow2 = cos(xz.x * 2.9 - xz.y * 3.4 - uTime * 1.15);
        float flow3 = sin(xz.x * 5.2 + xz.y * 4.7 + uTime * 1.5);
        float baseWave = (flow1 * 0.45 + flow2 * 0.35 + flow3 * 0.2) * 0.04;

        // Raindrop ripples (active in Jiangnan Rain mode)
        float rip = 0.0;
        if (uRainAmount > 0.01) {
          rip += rainRippleLayer(xz, 0.85, 0.72, 1.0);
          rip += rainRippleLayer(xz + vec2(3.7, 1.9), 1.25, 0.88, 17.3);
          rip += rainRippleLayer(xz + vec2(-2.1, 4.3), 1.65, 1.05, 31.7);
          rip *= uRainAmount;
        }

        // Boat wakes
        float wake1 = boatWake(xz, uBoat1);
        float wake2 = boatWake(xz, uBoat2);
        float wakeTotal = clamp(wake1 + wake2, 0.0, 1.2);

        // Analytical water normal perturbation
        vec3 N = normalize(vec3(
          (flow2 * 0.032 + rip * 0.11 + wakeTotal * 0.14),
          1.0,
          (flow1 * 0.038 + rip * 0.11 - wakeTotal * 0.12)
        ));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = 0.16 + 0.72 * pow(max(1.0 - ndotv, 1e-5), 3.1);

        // Restrained ink-jade deep water colors per climate (richer emerald-ink depth!)
        vec3 rainDeep = vec3(0.032, 0.088, 0.094);
        vec3 springDeep = vec3(0.078, 0.228, 0.212);
        vec3 snowDeep = vec3(0.050, 0.096, 0.122);

        vec3 rainSkyRef = vec3(0.15, 0.22, 0.26);
        vec3 springSkyRef = vec3(0.42, 0.58, 0.58);
        vec3 snowSkyRef = vec3(0.20, 0.26, 0.32);

        vec3 deepCol = rainDeep * uRainAmount + springDeep * uSpringAmount + snowDeep * uSnowAmount;
        vec3 skyRef = rainSkyRef * uRainAmount + springSkyRef * uSpringAmount + snowSkyRef * uSnowAmount;

        // Painterly reflection of whitewashed Suzhou walls & dark charcoal eaves near north bank (z ~ 0.2..3.6)
        float distFromNorth = clamp((xz.y - 0.15) / 4.2, 0.0, 1.0);
        float wallRefBand = smoothstep(0.02, 0.20, distFromNorth) * (1.0 - smoothstep(0.52, 0.84, distFromNorth));
        float tileBand = smoothstep(0.44, 0.64, distFromNorth) * (1.0 - smoothstep(0.76, 0.96, distFromNorth));
        float wobble = sin(xz.x * 3.8 + uTime * 1.4 + rip * 4.5) * 0.09;
        vec3 whiteWallCol = mix(vec3(0.28, 0.31, 0.32), vec3(0.62, 0.64, 0.60), uSpringAmount);
        vec3 darkTileCol = vec3(0.045, 0.062, 0.075);

        // Bridge shadow reflection under x ≈ 0.3
        float bridgeShade = 1.0 - 0.66 * exp(-pow(max((xz.x - 0.3) / 1.45, 1e-5), 2.0));

        vec3 envRef = skyRef;
        envRef = mix(envRef, whiteWallCol, clamp((wallRefBand + wobble * 0.22) * 0.50, 0.0, 0.56));
        envRef = mix(envRef, darkTileCol, tileBand * 0.48);
        envRef *= bridgeShade;

        vec3 col = mix(deepCol, envRef, clamp(fresnel * 0.72, 0.0, 0.78));

        // Subtle quay-wall ambient occlusion darkening right at canal edges
        float bankAO = smoothstep(0.18, 0.85, xz.y) * smoothstep(5.45, 4.75, xz.y);
        col *= (0.52 + 0.48 * bankAO);

        // Restrained warm honey-amber lantern reflections shimmering vertically across canal!
        float warmScale = mix(1.0, 0.28, uSpringAmount);
        vec3 lanternSum = vec3(0.0);
        for (int i = 0; i < 8; i++) {
          vec3 lp = uLanterns[i];
          float dx = xz.x - lp.x;
          float dz = xz.y - lp.y;
          float colWidth = (i >= 6) ? 0.52 : 0.85;
          float streak = exp(-pow(max(abs(dx) / colWidth, 1e-5), 2.0));
          float reach = (i >= 6)
            ? exp(-pow(max(abs(dz) / 1.15, 1e-5), 2.0))
            : smoothstep(-0.15, 0.85, dz) * exp(-max(dz, 0.0) * 0.34);
          float shimmer = 0.52 + 0.48 * sin(xz.y * 14.5 - uTime * 2.8 + float(i) * 1.9 + rip * 5.5);
          lanternSum += vec3(0.88, 0.56, 0.20) * streak * reach * shimmer * lp.z * 0.52;
        }
        col += lanternSum * warmScale * bridgeShade;

        // Delicate crisp silver raindrop ring glint & subtle V-wake foam lines
        float rippleGlint = clamp(abs(rip) * 0.24, 0.0, 0.26);
        vec3 foamTint = mix(vec3(0.58, 0.72, 0.74), vec3(0.76, 0.84, 0.84), uSpringAmount);
        col += foamTint * (rippleGlint + wakeTotal * 0.28);

        // Strict painterly ceiling (never triggers unwanted bloom blow-out)
        col = min(col, vec3(0.84));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  return { material, uniforms };
}

export interface SkyUniforms {
  uTime: { value: number };
  uRainAmount: { value: number };
  uSpringAmount: { value: number };
  uSnowAmount: { value: number };
}

export function createSkyMaterial(): { material: THREE.ShaderMaterial; uniforms: SkyUniforms } {
  const uniforms: SkyUniforms = {
    uTime: { value: 0 },
    uRainAmount: { value: 1 },
    uSpringAmount: { value: 0 },
    uSnowAmount: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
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
      uniform float uTime;
      uniform float uRainAmount;
      uniform float uSpringAmount;
      uniform float uSnowAmount;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * noise(p);
          p *= 2.04;
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
        float up = clamp(vDir.y, 0.0, 1.0);

        // Ink-wash blue-grey mist (rain), luminous celadon morning (spring), quiet snow dusk (snow)
        vec3 rainZenith = vec3(0.085, 0.125, 0.160);
        vec3 rainHorizon = vec3(0.225, 0.285, 0.320);
        vec3 rainLow = vec3(0.070, 0.095, 0.120);

        vec3 springZenith = vec3(0.46, 0.62, 0.66);
        vec3 springHorizon = vec3(0.76, 0.81, 0.78);
        vec3 springLow = vec3(0.52, 0.59, 0.58);

        vec3 snowZenith = vec3(0.115, 0.155, 0.210);
        vec3 snowHorizon = vec3(0.255, 0.305, 0.365);
        vec3 snowLow = vec3(0.088, 0.112, 0.148);

        vec3 zenith = rainZenith * uRainAmount + springZenith * uSpringAmount + snowZenith * uSnowAmount;
        vec3 horizon = rainHorizon * uRainAmount + springHorizon * uSpringAmount + snowHorizon * uSnowAmount;
        vec3 low = rainLow * uRainAmount + springLow * uSpringAmount + snowLow * uSnowAmount;

        vec3 sky = vDir.y >= 0.0
          ? mix(horizon, zenith, pow(max(up, 1e-5), 0.58))
          : mix(horizon, low, pow(max(-vDir.y, 1e-5), 0.45));

        // Layered ink-wash misty clouds
        vec2 cloudUv = vDir.xz / max(abs(vDir.y) + 0.32, 0.32) * 1.45 + vec2(uTime * 0.008, -uTime * 0.003);
        float c = fbm(cloudUv);
        float cloudMask = smoothstep(0.02, 0.42, vDir.y) * smoothstep(0.36, 0.76, c);
        vec3 cloudCol = mix(horizon * 1.15, vec3(0.84, 0.86, 0.83), uSpringAmount * 0.65);
        sky = mix(sky, cloudCol, cloudMask * 0.26);

        // Soft diffused sun / moon glow in upper left-back
        vec3 orbDir = normalize(vec3(-0.48, 0.44, -0.75));
        float orbDot = max(dot(normalize(vDir), orbDir), 0.0);
        float halo = pow(max(orbDot, 1e-5), 14.0);
        vec3 haloCol = mix(vec3(0.32, 0.38, 0.42), vec3(0.92, 0.86, 0.74), uSpringAmount);
        sky += haloCol * halo * (0.12 + 0.16 * uSpringAmount);

        // Clamp safely below bloom threshold
        sky = min(sky, vec3(0.86));
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  return { material, uniforms };
}

/** Anti-reflective museum Fresnel acrylic — NEVER uses transmission for Chrome Metal MSAA safety */
export function createAcrylicMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uRimColor: { value: new THREE.Color('#c8dde2') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vPosW;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uRimColor;
      varying vec3 vNormalW;
      varying vec3 vPosW;
      varying vec2 vUv;
      void main() {
        vec3 V = normalize(cameraPosition - vPosW);
        float fresnel = pow(max(1.0 - abs(dot(normalize(vNormalW), V)), 1e-5), 3.0);
        float edgeX = smoothstep(0.04, 0.0, vUv.x) + smoothstep(0.96, 1.0, vUv.x);
        float edgeY = smoothstep(0.05, 0.0, vUv.y) + smoothstep(0.95, 1.0, vUv.y);
        float border = clamp(edgeX + edgeY, 0.0, 1.0);
        float alpha = clamp(0.028 + fresnel * 0.14 + border * 0.24, 0.0, 0.34);
        vec3 col = mix(vec3(0.72, 0.84, 0.86), uRimColor, border);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/** Gentle wind-sway vertex shader injection for GPU-instanced weeping willow fronds & peach sprigs */
export function applyWillowSway(
  material: THREE.MeshStandardMaterial,
  uTime: { value: number },
  uWind: { value: number },
  hangMode: boolean
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uWind = uWind;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWind;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 instPos = vec3(0.0);
        #ifdef USE_INSTANCING
          instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #endif
        float flex = ${hangMode ? 'clamp(1.0 - uv.y, 0.0, 1.0)' : 'clamp(uv.y, 0.0, 1.0)'};
        float phase = instPos.x * 0.72 + instPos.z * 0.58;
        float swayX = sin(uTime * 1.45 + phase) * 0.18 * uWind * flex * flex;
        float swayZ = cos(uTime * 1.15 + phase * 1.3) * 0.12 * uWind * flex * flex;
        transformed.x += swayX;
        transformed.z += swayZ;`
      );
  };
  material.customProgramCacheKey = () => (hangMode ? 'willow-sway-hang' : 'peach-sway-tip');
}

export function createSteamMaterial(uTime: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime,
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
        float y = vUv.y;
        float sway = sin(y * 7.0 - uTime * 2.1) * 0.16 * y;
        float dx = abs((vUv.x - 0.5) - sway);
        float wisp = exp(-pow(max(dx / (0.12 + y * 0.22), 1e-5), 2.0));
        float env = smoothstep(0.0, 0.18, y) * (1.0 - smoothstep(0.55, 1.0, y));
        float pulse = 0.65 + 0.35 * sin(y * 9.0 - uTime * 2.8);
        float alpha = clamp(wisp * env * pulse * 0.34, 0.0, 0.34);
        gl_FragColor = vec4(vec3(0.86, 0.84, 0.80), alpha);
      }
    `,
  });
}

export function createClothFlagMaterial(
  map: THREE.CanvasTexture,
  uTime: { value: number }
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map,
    roughness: 0.86,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float hang = clamp(1.0 - uv.y, 0.0, 1.0);
        float wave = sin(uTime * 2.4 + uv.y * 5.2) * 0.09 * hang + cos(uTime * 1.5 + uv.x * 3.1) * 0.04 * hang;
        transformed.z += wave;
        transformed.x += sin(uTime * 1.9 + uv.y * 4.0) * 0.045 * hang;`
      );
  };
  mat.customProgramCacheKey = () => 'tea-pennant-cloth';
  return mat;
}
