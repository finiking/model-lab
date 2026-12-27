import * as THREE from 'three';

/**
 * All shaders strictly guard pow(max(x, 1e-5), y), sqrt(max(x, 0.0)), and divisions
 * to guarantee zero NaN/Inf artifacts on Apple Silicon Chrome Metal.
 */

export function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uZenithColor: { value: new THREE.Color('#040915') },
      uHorizonColor: { value: new THREE.Color('#0e1f38') },
      uBottomColor: { value: new THREE.Color('#03060c') },
      uAuroraStrength: { value: 0.55 },
      uStarStrength: { value: 0.9 },
      uSunStrength: { value: 0.0 },
      uSunDir: { value: new THREE.Vector3(-0.62, 0.24, -0.74).normalize() },
      uFestivalMix: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      uniform float uAuroraStrength;
      uniform float uStarStrength;
      uniform float uSunStrength;
      uniform vec3 uSunDir;
      uniform float uFestivalMix;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, -1.0, 1.0);

        vec3 col;
        if (h >= 0.0) {
          float t = pow(max(h, 1e-5), 0.58);
          col = mix(uHorizonColor, uZenithColor, t);
        } else {
          float t = pow(max(-h, 1e-5), 0.65);
          col = mix(uHorizonColor, uBottomColor, t);
        }

        // Subtle atmospheric horizon band
        float horizonGlow = exp(-abs(h) * 8.5);
        vec3 festHorizon = vec3(0.32, 0.11, 0.14);
        col += mix(vec3(0.03, 0.07, 0.12), festHorizon, uFestivalMix) * horizonGlow * 0.55;

        // Subtle arctic aurora ribbons at polar night
        if (uAuroraStrength > 0.01 && h > 0.05) {
          float ang = atan(d.z, d.x);
          float wave1 = sin(ang * 3.0 + uTime * 0.16 + sin(ang * 5.0 - uTime * 0.11) * 0.6);
          float wave2 = sin(ang * 5.0 - uTime * 0.22 + h * 6.0);
          float band = exp(-pow(max(abs(h - 0.34 - wave1 * 0.07), 1e-5), 2.0) * 65.0);
          float curtain = smoothstep(-0.3, 0.9, wave2) * band;
          vec3 auroraCol = mix(vec3(0.10, 0.52, 0.66), vec3(0.55, 0.22, 0.36), uFestivalMix * 0.65);
          col += auroraCol * curtain * uAuroraStrength * 0.36;
        }

        // Crisp procedural polar starfield
        if (uStarStrength > 0.01 && h > 0.04) {
          vec2 uv = vec2(atan(d.z, d.x) * 38.0, asin(clamp(d.y, -1.0, 1.0)) * 38.0);
          vec2 cell = floor(uv);
          vec2 f = fract(uv) - 0.5;
          float rnd = hash21(cell);
          if (rnd > 0.965) {
            float dist = length(f);
            float star = smoothstep(0.18, 0.02, dist) * smoothstep(0.04, 0.25, h);
            float twinkle = 0.72 + 0.28 * sin(uTime * 2.2 + rnd * 120.0);
            col += vec3(0.76, 0.88, 1.0) * star * twinkle * uStarStrength * 0.85;
          }
        }

        // Pale polar twilight sun (capped safely to prevent bloom whiteout)
        if (uSunStrength > 0.01) {
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          float halo = pow(max(sunDot, 1e-5), 14.0) * 0.22 + pow(max(sunDot, 1e-5), 140.0) * 0.32;
          col += vec3(0.76, 0.84, 0.92) * halo * uSunStrength;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function createPlasmaCoreMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIgnition: { value: 0 },
      uFestival: { value: 0 },
      uDayDim: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIgnition;
      uniform float uFestival;
      uniform float uDayDim;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        float fresnel = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float core = pow(max(fresnel, 1e-5), 2.1);

        float speed = 6.5 + uIgnition * 4.5;
        float flow1 = sin(vUv.y * 34.0 - uTime * speed + sin(vUv.x * 12.566) * 0.4) * 0.5 + 0.5;
        float flow2 = sin(vUv.y * 58.0 - uTime * (speed * 1.4) - vUv.x * 18.84) * 0.5 + 0.5;
        float turbulence = 0.78 + 0.22 * (flow1 * 0.65 + flow2 * 0.35);

        // Crisp standing-wave intensity nodes right in core
        float mach = pow(max(0.5 + 0.5 * sin(vUv.y * 36.0 - uTime * (4.2 + uIgnition * 3.5)), 1e-5), 4.0);

        float bottomFade = smoothstep(0.0, 0.05, vUv.y);
        float topFade = 1.0 - smoothstep(0.62, 1.0, vUv.y);

        vec3 cyanCore = vec3(0.34, 0.86, 1.0);
        vec3 festCore = vec3(1.0, 0.64, 0.34);
        vec3 col = mix(cyanCore, festCore, uFestival * 0.52);
        col = mix(col, vec3(0.84, 0.97, 1.0), mach * 0.55);

        float intensity = (0.64 + mach * 0.42 + uIgnition * 0.22) * turbulence * core * bottomFade * topFade * uDayDim;
        gl_FragColor = vec4(col * intensity * 0.98, clamp(intensity, 0.0, 0.88));
      }
    `,
  });
}

export function createPlasmaShockMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIgnition: { value: 0 },
      uFestival: { value: 0 },
      uDayDim: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIgnition;
      uniform float uFestival;
      uniform float uDayDim;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float softBody = pow(max(ndotv, 1e-5), 2.1);

        // Razor-sharp Supersonic Mach Shock Diamonds ascending smoothly
        float diamondFreq = 32.0 + uIgnition * 6.0;
        float phase = vUv.y * diamondFreq - uTime * (4.2 + uIgnition * 3.8);
        float diamond = pow(max(0.5 + 0.5 * sin(phase), 1e-5), 7.0);

        // Spiral ionized plasma filaments
        float streak = pow(max(0.5 + 0.5 * sin(vUv.x * 25.132 + vUv.y * 12.0 - uTime * 3.8), 1e-5), 3.5);

        float bottomFade = smoothstep(0.0, 0.06, vUv.y);
        float topFade = 1.0 - smoothstep(0.55, 1.0, vUv.y);

        vec3 electricBlue = vec3(0.04, 0.48, 1.0);
        vec3 shockWhite = vec3(0.38, 0.88, 1.0);
        vec3 festCrimson = vec3(1.0, 0.26, 0.16);
        vec3 festGold = vec3(1.0, 0.74, 0.24);

        vec3 baseCol = mix(electricBlue, festCrimson, uFestival * 0.58);
        vec3 peakCol = mix(shockWhite, festGold, uFestival * 0.65);

        vec3 col = mix(baseCol, peakCol, diamond * 0.82);
        float energy = (0.30 + diamond * 0.95 + streak * 0.20) * (1.0 + uIgnition * 0.26);
        float alpha = softBody * bottomFade * topFade * energy * uDayDim;

        gl_FragColor = vec4(col * alpha * 0.96, clamp(alpha, 0.0, 0.84));
      }
    `,
  });
}

export function createPlasmaHaloMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uIgnition: { value: 0 },
      uFestival: { value: 0 },
      uDayDim: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIgnition;
      uniform float uFestival;
      uniform float uDayDim;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        float ndotv = max(dot(normalize(vNormal), normalize(vViewDir)), 0.0);
        float soft = pow(max(ndotv, 1e-5), 3.2);
        float pulse = 0.88 + 0.12 * sin(vUv.y * 14.0 - uTime * 3.4);
        float bottomFade = smoothstep(0.0, 0.12, vUv.y);
        float topFade = 1.0 - smoothstep(0.45, 1.0, vUv.y);

        vec3 col = mix(vec3(0.08, 0.48, 0.96), vec3(0.95, 0.36, 0.22), uFestival * 0.52);
        float alpha = soft * bottomFade * topFade * pulse * (0.24 + uIgnition * 0.10) * uDayDim;
        gl_FragColor = vec4(col * alpha, clamp(alpha, 0.0, 0.42));
      }
    `,
  });
}

export function createReactorCoreMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIgnition: { value: 0 },
      uFestival: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vPos;
      varying vec3 vViewDir;
      void main() {
        vPos = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIgnition;
      uniform float uFestival;
      varying vec3 vNormal;
      varying vec3 vPos;
      varying vec3 vViewDir;

      void main() {
        float speed = 2.6 + uIgnition * 3.8;
        float w1 = sin(vPos.x * 5.2 + uTime * speed) * cos(vPos.y * 5.8 - uTime * (speed * 0.85));
        float w2 = sin(vPos.z * 6.4 - uTime * (speed * 1.15) + vPos.y * 3.4);
        float bands = 0.5 + 0.5 * sin((w1 + w2) * 3.2 + uTime * 1.4);

        float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);
        float rim = pow(max(1.0 - ndotv, 1e-5), 2.0);

        vec3 deepAmber = vec3(0.96, 0.48, 0.14);
        vec3 hotCyan = vec3(0.32, 0.88, 1.0);
        vec3 coreWhite = vec3(1.0, 0.96, 0.88);

        vec3 base = mix(deepAmber, hotCyan, smoothstep(0.28, 0.78, bands));
        base = mix(base, vec3(1.0, 0.44, 0.24), uFestival * 0.35);
        vec3 col = mix(base, coreWhite, pow(max(ndotv, 1e-5), 1.8) * (0.55 + uIgnition * 0.35));
        col += hotCyan * rim * (0.65 + uIgnition * 0.55);

        gl_FragColor = vec4(col * (1.05 + uIgnition * 0.42), 1.0);
      }
    `,
  });
}

/**
 * Crystal-clear anti-reflective Fresnel acrylic cutaway panel.
 * Strictly NO transmission (Metal safe!), depthWrite: false, crisp glass rim reflection.
 */
export function createAcrylicCutawayMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTint: { value: new THREE.Color('#9ad8f8') },
      uOpacityBoost: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTint;
      uniform float uOpacityBoost;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float fresnel = pow(max(1.0 - ndotv, 1e-5), 3.2);

        // Subtle machined bevel border along panel perimeter
        float edgeX = min(vUv.x, 1.0 - vUv.x);
        float edgeY = min(vUv.y, 1.0 - vUv.y);
        float border = 1.0 - smoothstep(0.004, 0.018, min(edgeX, edgeY));

        // Etched technical depth ticks along side edge
        float tickArea = step(0.955, vUv.x) * step(0.08, vUv.y) * step(vUv.y, 0.92);
        float tickLine = smoothstep(0.92, 0.99, sin(vUv.y * 94.247) * 0.5 + 0.5) * tickArea;

        // Subtle diagonal museum reflection sheen
        float sheen = exp(-pow(max(abs((vUv.x + vUv.y * 0.65) - 0.85), 1e-5), 2.0) * 28.0) * 0.055;

        float alpha = (0.032 + fresnel * 0.17 + border * 0.28 + tickLine * 0.35 + sheen) * uOpacityBoost;
        vec3 col = mix(uTint, vec3(0.88, 0.96, 1.0), border * 0.6 + fresnel * 0.4);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.44));
      }
    `,
  });
}

export function createHoloSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uFestival: { value: 0 },
      uDayMix: { value: 0 },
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
      uniform float uFestival;
      uniform float uDayMix;
      varying vec2 vUv;

      void main() {
        // Warm nostalgic sunset / daylight dome gradient
        vec3 sunsetLow = vec3(1.0, 0.62, 0.32);
        vec3 sunsetHigh = vec3(0.46, 0.64, 0.84);
        vec3 dayLow = vec3(0.94, 0.82, 0.64);
        vec3 dayHigh = vec3(0.42, 0.72, 0.92);
        vec3 festLow = vec3(1.0, 0.44, 0.24);
        vec3 festHigh = vec3(0.76, 0.36, 0.32);

        vec3 lowC = mix(sunsetLow, dayLow, uDayMix);
        vec3 highC = mix(sunsetHigh, dayHigh, uDayMix);
        lowC = mix(lowC, festLow, uFestival);
        highC = mix(highC, festHigh, uFestival);

        vec3 sky = mix(lowC, highC, smoothstep(0.05, 0.95, vUv.y));

        // Soft drifting holographic clouds
        float c1 = sin(vUv.x * 16.0 + uTime * 0.14) * cos(vUv.y * 7.0 - uTime * 0.06);
        float c2 = sin(vUv.x * 29.0 - uTime * 0.19 + vUv.y * 5.0);
        float cloud = smoothstep(0.15, 0.82, 0.5 + 0.35 * c1 + 0.22 * c2);
        sky = mix(sky, vec3(1.0, 0.88, 0.72), cloud * 0.34);

        // Subtle LED panel grid seams so it authentically reads as artificial subterranean sky-screen
        float gx = smoothstep(0.96, 1.0, abs(sin(vUv.x * 3.14159 * 14.0)));
        float gy = smoothstep(0.95, 1.0, abs(sin(vUv.y * 3.14159 * 6.0)));
        float grid = max(gx, gy);
        sky *= (1.0 - grid * 0.26);

        gl_FragColor = vec4(sky * 0.96, 1.0);
      }
    `,
  });
}

export function createSnowParticlesMaterial(sprite: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uSprite: { value: sprite },
      uWind: { value: 1.0 },
      uOpacity: { value: 0.58 },
      uColor: { value: new THREE.Color('#cde6fa') },
    },
    vertexShader: /* glsl */ `
      attribute float aSpeed;
      attribute float aPhase;
      attribute float aSize;
      uniform float uTime;
      uniform float uWind;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        float t = uTime * aSpeed;
        // Wrap within surface box
        p.x = mod(p.x + t * 2.6 * uWind + 16.0, 32.0) - 16.0;
        p.y = mod(p.y - t * 1.45 + 14.0, 18.0) + 2.4;
        p.z = mod(p.z + sin(uTime * 0.7 + aPhase) * 0.9 + t * 0.85 * uWind + 16.0, 32.0) - 16.0;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * (105.0 / max(-mv.z, 2.0)), 1.2, 5.2);

        float edgeFade = 1.0 - smoothstep(12.0, 16.0, max(abs(p.x), abs(p.z)));
        vAlpha = edgeFade * (0.45 + 0.55 * sin(uTime * 1.5 + aPhase));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying float vAlpha;

      void main() {
        vec4 s = texture2D(uSprite, gl_PointCoord);
        float a = s.a * vAlpha * uOpacity;
        if (a < 0.02) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
}

export function createPlasmaSparkMaterial(sprite: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIgnition: { value: 0 },
      uFestival: { value: 0 },
      uSprite: { value: sprite },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aRadius;
      attribute float aSpeed;
      uniform float uTime;
      uniform float uIgnition;
      varying float vLife;
      varying float vSeed;

      void main() {
        float speed = aSpeed * (1.0 + uIgnition * 0.95);
        float life = fract(aPhase + uTime * speed * 0.24);
        vLife = life;
        vSeed = aPhase;

        float angle = aPhase * 62.83 + uTime * (1.8 + uIgnition * 1.6) + life * 4.2;
        float r = aRadius * (0.72 + life * 0.92);
        vec3 p = vec3(
          cos(angle) * r,
          14.0 + life * (19.0 + uIgnition * 4.5),
          sin(angle) * r
        );

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((3.6 + (1.0 - life) * 3.4) * (135.0 / max(-mv.z, 2.0)), 1.5, 8.5);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      uniform float uFestival;
      varying float vLife;
      varying float vSeed;

      void main() {
        vec4 s = texture2D(uSprite, gl_PointCoord);
        float fade = smoothstep(0.0, 0.12, vLife) * (1.0 - smoothstep(0.65, 1.0, vLife));
        vec3 cyanCol = mix(vec3(0.32, 0.84, 1.0), vec3(0.92, 0.98, 1.0), 1.0 - vLife);
        vec3 festCol = vSeed > 0.5 ? vec3(1.0, 0.42, 0.24) : vec3(1.0, 0.82, 0.34);
        vec3 col = mix(cyanCol, festCol, uFestival * 0.72);
        float a = s.a * fade * 0.78;
        if (a < 0.02) discard;
        gl_FragColor = vec4(col * 1.05, a);
      }
    `,
  });
}

export function createFestivalFireworkMaterial(sprite: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uActive: { value: 0 },
      uSprite: { value: sprite },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aCenter;
      attribute vec3 aDir;
      attribute float aDelay;
      attribute float aColorIdx;
      uniform float uTime;
      uniform float uActive;
      varying float vFade;
      varying float vColorIdx;

      void main() {
        vColorIdx = aColorIdx;
        float cycle = 3.0;
        float age = fract((uTime + aDelay) / cycle);
        // Smooth shell bloom expansion + graceful gravity droop
        float burst = pow(max(age, 1e-5), 0.55);
        vec3 p = aCenter + aDir * (burst * 4.8) + vec3(0.0, -age * age * 1.5, 0.0);

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((6.8 * (1.0 - age * 0.5)) * (210.0 / max(-mv.z, 2.0)), 2.2, 14.0) * step(0.02, uActive);

        vFade = smoothstep(0.0, 0.07, age) * (1.0 - smoothstep(0.60, 1.0, age)) * uActive;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      varying float vFade;
      varying float vColorIdx;

      void main() {
        if (vFade < 0.02) discard;
        vec4 s = texture2D(uSprite, gl_PointCoord);
        vec3 c0 = vec3(1.0, 0.30, 0.22); // Vivid Festival Vermilion
        vec3 c1 = vec3(1.0, 0.80, 0.26); // Festival Gold
        vec3 c2 = vec3(0.36, 0.88, 1.0); // Plasma Cyan
        vec3 col = vColorIdx < 0.33 ? c0 : (vColorIdx < 0.66 ? c1 : c2);
        gl_FragColor = vec4(col * 1.25, s.a * vFade);
      }
    `,
  });
}
