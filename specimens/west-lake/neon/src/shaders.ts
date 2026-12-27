import * as THREE from 'three';

/**
 * Song-scroll atmospheric sky dome shader (Chrome Metal NaN-safe)
 */
export function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color('#273b49') },
      uMid: { value: new THREE.Color('#4d6673') },
      uHorizon: { value: new THREE.Color('#869ca0') },
      uSunDir: { value: new THREE.Vector3(-0.45, 0.32, -0.82).normalize() },
      uSunColor: { value: new THREE.Color('#d8e2dc') },
      uSunStrength: { value: 0.22 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = position;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunStrength;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      void main() {
        vec3 dir = normalize(vWorldDir + vec3(1e-6));
        float h = clamp(dir.y, -0.1, 1.0);
        float hPos = clamp(h, 0.0, 1.0);

        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.34, hPos));
        col = mix(col, uZenith, smoothstep(0.28, 0.88, hPos));

        // Subtle Song-scroll silk cloud bands
        vec2 uv = dir.xz / max(abs(dir.y) + 0.25, 0.25);
        float c1 = noise2(uv * 1.4 + vec2(uTime * 0.012, -uTime * 0.006));
        float c2 = noise2(uv * 3.1 - vec2(uTime * 0.018, uTime * 0.009));
        float clouds = smoothstep(0.42, 0.85, c1 * 0.65 + c2 * 0.35) * smoothstep(0.04, 0.35, hPos) * (1.0 - smoothstep(0.55, 0.95, hPos));
        col = mix(col, mix(uHorizon, uSunColor, 0.35), clouds * 0.22);

        // Restrained misty sun/moon glow (strictly capped below bloom threshold)
        float sunAmt = max(dot(dir, normalize(uSunDir + vec3(1e-6))), 0.0);
        float halo = pow(max(sunAmt, 1e-5), 14.0) * 0.28 + pow(max(sunAmt, 1e-5), 96.0) * 0.35;
        col += uSunColor * halo * uSunStrength;

        // Seamless Song-scroll mist transition below horizon (no hard dark band behind plinth)
        col = mix(col, mix(uHorizon, uMid, 0.35), smoothstep(0.04, -0.22, h));

        gl_FragColor = vec4(clamp(col, 0.0, 0.86), 1.0);
      }
    `,
  });
}

/**
 * Misty Celadon West Lake / Bianhe Canal Water Shader
 * Features: raindrop concentric ripples, bridge-arch shadow, warm lantern reflections, boat bow lamp reflection.
 * Chrome Metal safe: zero transmission, all pow/div guarded.
 */
export function createWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color('#193338') },
      uShallowColor: { value: new THREE.Color('#35565a') },
      uSkyReflect: { value: new THREE.Color('#7a959a') },
      uRainIntensity: { value: 1.0 },
      uLanternStrength: { value: 1.0 },
      uBoatPos: { value: new THREE.Vector3(0.0, 0.0, 5.2) },
      uFogColor: { value: new THREE.Color('#667e85') },
      uFogDensity: { value: 0.012 },
      uPulseStrength: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        // Subtle calm lake breathing
        float w = sin(pos.x * 0.55 + uTime * 1.1) * cos(pos.y * 0.45 - uTime * 0.85) * 0.018;
        pos.z += w;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyReflect;
      uniform float uRainIntensity;
      uniform float uLanternStrength;
      uniform vec3 uBoatPos;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uPulseStrength;

      varying vec3 vWorldPos;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      // Procedural expanding concentric raindrop ripples across a tiled grid (delicate Song misty rain)
      float rainRipple(vec2 p, float t) {
        vec2 cell = floor(p);
        vec2 local = fract(p) - 0.5;
        float rnd = hash21(cell);
        float phase = fract(t * 0.68 + rnd * 6.2831);
        vec2 center = vec2(hash21(cell + 17.1) - 0.5, hash21(cell + 43.7) - 0.5) * 0.52;
        float dist = length(local - center);
        float radius = phase * 0.42;
        float ring = exp(-pow(max(abs(dist - radius) * 44.0, 0.0), 2.0));
        float fade = (1.0 - phase) * smoothstep(0.0, 0.10, phase);
        return ring * fade;
      }

      vec3 lanternReflection(vec2 xz, vec2 lampXZ, vec3 lampCol, float spread, float rippleN) {
        vec2 d = xz - lampXZ;
        // Focused vertical shimmer column on celadon lake surface
        float dx = d.x + rippleN * 0.42;
        float dz = d.y * 0.42;
        float dist2 = (dx * dx) / max(spread * spread * 0.42, 0.05) + (dz * dz) / max(spread * spread * 2.2, 0.05);
        float glow = exp(-dist2);
        float shimmer = 0.68 + 0.32 * sin(xz.y * 6.5 + uTime * 3.4 + rippleN * 10.0);
        return lampCol * glow * shimmer;
      }

      void main() {
        vec2 xz = vWorldPos.xz;

        // Multi-scale gentle West Lake ripples
        float n1 = valueNoise(xz * 0.85 + vec2(0.0, -uTime * 0.24));
        float n2 = valueNoise(xz * 2.15 + vec2(uTime * 0.14, -uTime * 0.42));
        float n3 = valueNoise(xz * 4.80 - vec2(uTime * 0.18, uTime * 0.31));
        float wave = (n1 * 0.5 + n2 * 0.32 + n3 * 0.18) - 0.5;

        // Raindrop rings (two overlapping scales)
        float r1 = rainRipple(xz * 0.62, uTime);
        float r2 = rainRipple(xz * 1.05 + vec2(4.3, 9.1), uTime * 1.15 + 2.7);
        float rainRings = (r1 * 0.7 + r2 * 0.55) * uRainIntensity;

        // Perturbed normal for crisp Fresnel sky reflection
        vec3 N = normalize(vec3(
          (n2 - 0.5) * 0.16 + (n3 - 0.5) * 0.09 + rainRings * 0.14,
          1.0,
          (n1 - 0.5) * 0.16 + (n3 - 0.5) * 0.09 + rainRings * 0.14
        ));
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-6));
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = 0.08 + 0.62 * pow(max(1.0 - ndotv, 1e-5), 3.4);

        // Bank proximity darkening & shallow celadon tint
        float distFromBank = max(0.0, 10.0 - abs(xz.x));
        float shallowMask = 1.0 - smoothstep(0.0, 3.2, distFromBank);
        vec3 baseWater = mix(uDeepColor, uShallowColor, 0.35 + shallowMask * 0.45);

        // Soft bridge arch shadow & woven-timber dark reflection around Z=1.8
        float underBridge = exp(-pow(max((xz.y - 1.8) / 3.4, 0.0), 2.0)) * smoothstep(10.6, 8.8, abs(xz.x));
        baseWater *= (1.0 - underBridge * 0.34);

        // Combine celadon body + Song-scroll sky reflection
        vec3 col = mix(baseWater, uSkyReflect, fresnel * 0.58);

        // Delicate silver raindrop ring highlights
        col += vec3(0.56, 0.70, 0.72) * rainRings * 0.16;

        // Subtle shoreline water foam line at X = +-9.95
        float bankEdge = smoothstep(0.45, 0.04, abs(abs(xz.x) - 9.95));
        float foamNoise = smoothstep(0.32, 0.75, n2 * 0.6 + n3 * 0.4);
        col = mix(col, mix(uSkyReflect, vec3(0.74, 0.80, 0.78), 0.45), bankEdge * foamNoise * 0.28);

        // Warm amber reflections of teahouse, pavilion, bridge lamps & boat bow lantern
        vec3 amber = vec3(0.95, 0.56, 0.22);
        vec3 warmGold = vec3(1.0, 0.70, 0.32);
        vec3 refl = vec3(0.0);
        // Teahouse waterside veranda lanterns (West Bank)
        refl += lanternReflection(xz, vec2(-9.1, -6.2), amber, 2.2, wave) * 0.52;
        refl += lanternReflection(xz, vec2(-9.2, -8.4), amber, 1.9, wave) * 0.36;
        // East pavilion & walkway lantern
        refl += lanternReflection(xz, vec2(9.2, -7.2), amber, 2.1, wave) * 0.38;
        // Bridge railing lamps
        refl += lanternReflection(xz, vec2(-3.8, 1.8), warmGold, 1.8, wave) * 0.24;
        refl += lanternReflection(xz, vec2(3.8, 1.8), warmGold, 1.8, wave) * 0.24;
        // Moving Song merchant ship bow lantern
        refl += lanternReflection(xz, uBoatPos.xz + vec2(0.0, -3.5), warmGold, 1.7, wave) * (0.58 + uPulseStrength * 0.32);

        col += refl * uLanternStrength;

        // Distance atmospheric mist blend
        float camDist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(max(camDist * uFogDensity, 0.0), 1.6));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.88));

        // Keep water strictly below bloom threshold unless lit by strong lantern specular
        gl_FragColor = vec4(clamp(col, 0.0, 0.90), 0.91);
      }
    `,
  });
}

/**
 * Animated V-shaped GLSL water wake trailing behind the passing Song merchant ship
 */
export function createBoatWakeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#bfd4d3') },
      uOpacity: { value: 0.36 },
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

      void main() {
        // vUv.y = 0 at bow/front of wake, 1 at trailing tail
        float y = vUv.y;
        float x = abs(vUv.x - 0.5) * 2.0; // 0 at center, 1 at outer edge

        // Expanding V-crest line
        float vEdge = mix(0.14, 0.92, y);
        float distToV = abs(x - vEdge);
        float crest = exp(-pow(max(distToV * 13.0, 0.0), 2.0));
        float innerWave = sin(y * 28.0 - uTime * 6.5 - x * 8.0) * 0.5 + 0.5;
        float innerMask = smoothstep(vEdge + 0.04, vEdge - 0.16, x) * 0.32 * innerWave;

        float trailFade = smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.45, 1.0, y));
        float alpha = (crest * 0.85 + innerMask) * trailFade * uOpacity;

        if (alpha < 0.01) discard;
        gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.65));
      }
    `,
  });
}

/**
 * Wind-swaying Song cloth banner shader ("十千脚店")
 */
export function createBannerMaterial(map: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: map },
      uTime: { value: 0 },
      uTint: { value: new THREE.Color('#d8d4c8') },
      uWindStrength: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWindStrength;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 pos = position;
        // Pin top edge (uv.y == 1) and left hoist edge slightly
        float flex = (1.0 - uv.y) * 0.75 + uv.x * 0.35;
        float w = sin(uv.y * 6.5 - uTime * 2.8 + uv.x * 3.0) * 0.14 * flex * uWindStrength;
        float w2 = cos(uv.y * 11.0 - uTime * 4.2) * 0.04 * flex * uWindStrength;
        pos.z += w + w2;
        pos.x += (w * 0.35);
        vWave = w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uTint;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        float shade = 0.86 + clamp(vWave * 1.4, -0.18, 0.18);
        vec3 col = tex.rgb * uTint * shade;
        gl_FragColor = vec4(clamp(col, 0.0, 0.88), 1.0);
      }
    `,
  });
}

/**
 * Distant layered Song-painting mountains (青绿远山) with vertical mist fade
 */
export function createMountainMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uPeakColor: { value: new THREE.Color('#3c595e') },
      uBaseColor: { value: new THREE.Color('#273d47') },
      uMistColor: { value: new THREE.Color('#7f969a') },
      uSnowAmount: { value: 0.0 },
      uOpacity: { value: 0.92 },
    },
    vertexShader: /* glsl */ `
      varying float vHeight;
      varying vec3 vNormal;
      void main() {
        vHeight = position.y;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uPeakColor;
      uniform vec3 uBaseColor;
      uniform vec3 uMistColor;
      uniform float uSnowAmount;
      uniform float uOpacity;
      varying float vHeight;
      varying vec3 vNormal;

      void main() {
        float hNorm = clamp(vHeight / 24.0, 0.0, 1.0);
        float light = clamp(dot(normalize(vNormal + vec3(1e-6)), normalize(vec3(-0.4, 0.7, 0.5))), 0.0, 1.0);
        vec3 col = mix(uBaseColor, uPeakColor, smoothstep(0.15, 0.85, hNorm));
        col *= (0.78 + light * 0.28);

        // Soft snow-dusted crests in winter dusk (strictly capped below bloom threshold)
        float snowMask = smoothstep(0.45, 0.82, hNorm) * smoothstep(0.25, 0.75, vNormal.y) * uSnowAmount;
        col = mix(col, vec3(0.75, 0.80, 0.84), snowMask * 0.75);

        // Classic Song painting misty base fade
        float baseMist = 1.0 - smoothstep(0.0, 0.42, hNorm);
        col = mix(col, uMistColor, baseMist * 0.85 + 0.14);

        gl_FragColor = vec4(clamp(col, 0.0, 0.84), uOpacity);
      }
    `,
  });
}

/**
 * Drifting low-lying West Lake mist wisp shader
 */
export function createMistWispMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color('#a4babd') },
      uOpacity: { value: 0.14 },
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
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r2 = dot(c, c);
        float soft = exp(-r2 * 2.8);
        float wisp = 0.75 + 0.25 * sin(vUv.x * 7.0 + uTime * 0.35);
        float a = soft * wisp * uOpacity;
        if (a < 0.005) discard;
        gl_FragColor = vec4(uColor, clamp(a, 0.0, 0.22));
      }
    `,
  });
}
