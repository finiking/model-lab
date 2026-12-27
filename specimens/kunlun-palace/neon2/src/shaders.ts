import * as THREE from 'three';

export interface SkyDomeRig {
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uZenithColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uGlowColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uStarIntensity: { value: number };
    uSunDiscSize: { value: number };
    uInkWash: { value: number };
    uResonance: { value: number };
  };
}

export function createSkyDome(): SkyDomeRig {
  const uniforms = {
    uTime: { value: 0 },
    uZenithColor: { value: new THREE.Color('#273663') },
    uMidColor: { value: new THREE.Color('#b05c58') },
    uHorizonColor: { value: new THREE.Color('#f7b86e') },
    uGlowColor: { value: new THREE.Color('#ffe09c') },
    uSunDir: { value: new THREE.Vector3(-0.48, 0.24, -0.84).normalize() },
    uStarIntensity: { value: 0.08 },
    uSunDiscSize: { value: 1.0 },
    uInkWash: { value: 0.0 },
    uResonance: { value: 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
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
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGlowColor;
      uniform vec3 uSunDir;
      uniform float uStarIntensity;
      uniform float uSunDiscSize;
      uniform float uInkWash;
      uniform float uResonance;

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

      float fbm(vec2 p) {
        float s = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          s += a * noise2(p);
          p = p * 2.04 + vec2(17.1, 31.7);
          a *= 0.5;
        }
        return s;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.35, 1.0);
        float hPos = clamp(dir.y, 0.0, 1.0);

        // Rich three-stop sky elevation gradient
        float tMid = smoothstep(-0.04, 0.26, h);
        float tZen = smoothstep(0.18, 0.85, hPos);
        vec3 col = mix(uHorizonColor, uMidColor, tMid);
        col = mix(col, uZenithColor, tZen);

        // Soft wispy high-altitude silk clouds (朝霞彩云 / 水墨云气)
        if (dir.y > -0.05) {
          vec2 skyUv = dir.xz / (abs(dir.y) + 0.22);
          float wisp1 = fbm(skyUv * 0.85 + vec2(uTime * 0.012, -uTime * 0.008));
          float wisp2 = fbm(skyUv * 1.9 - vec2(uTime * 0.018, uTime * 0.01));
          float cloudBand = smoothstep(0.46, 0.82, wisp1 * 0.65 + wisp2 * 0.35);
          float elevMask = smoothstep(-0.02, 0.14, dir.y) * (1.0 - smoothstep(0.55, 0.92, dir.y));
          float sunSide = max(dot(dir, normalize(uSunDir)), 0.0);
          vec3 wispTint = mix(uMidColor * 1.15, uGlowColor * 1.08, pow(max(sunSide, 0.0001), 1.6));
          col = mix(col, wispTint, cloudBand * elevMask * (0.42 - uStarIntensity * 0.22));
        }

        // Solar / Lunar atmospheric halo & soft disc
        vec3 sDir = normalize(uSunDir);
        float sunCos = max(dot(dir, sDir), 0.0);
        float wideHalo = pow(max(sunCos, 0.0001), 4.0) * 0.42;
        float tightHalo = pow(max(sunCos, 0.0001), 36.0) * 0.58;
        float disc = smoothstep(0.9972 - 0.0018 * uSunDiscSize, 0.9994, sunCos);
        col += uGlowColor * (wideHalo + tightHalo) * (0.75 + 0.25 * uSunDiscSize);
        col += uGlowColor * disc * 0.95 * uSunDiscSize;

        // Starry firmament & Star River (星汉) for night mood
        if (uStarIntensity > 0.01 && dir.y > -0.02) {
          vec2 sph = vec2(atan(dir.z, dir.x), asin(clamp(dir.y, -1.0, 1.0)));
          vec2 starGrid = floor(sph * vec2(120.0, 88.0));
          vec2 starLocal = fract(sph * vec2(120.0, 88.0)) - 0.5;
          float rnd = hash21(starGrid);
          float dStar = length(starLocal);
          float star = smoothstep(0.16, 0.02, dStar) * step(0.962, rnd);
          float twinkle = 0.65 + 0.35 * sin(uTime * (1.6 + rnd * 3.0) + rnd * 40.0);
          vec3 starCol = mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.92, 0.74), fract(rnd * 13.7));
          float skyMask = smoothstep(0.0, 0.22, dir.y);
          col += starCol * star * twinkle * uStarIntensity * skyMask * 1.45;

          // Subtle diagonal Star River (银河 / 星汉) band
          float bandDist = abs(dir.x * 0.58 + dir.y * 0.62 - dir.z * 0.52 - 0.12);
          float bandMask = exp(-bandDist * bandDist * 14.0) * skyMask;
          float neb = fbm(sph * 4.2 + vec2(2.3, -1.1));
          col += vec3(0.32, 0.48, 0.82) * bandMask * smoothstep(0.35, 0.85, neb) * uStarIntensity * 0.36;
        }

        // Subtle Xuan-paper silk mineral wash in Ink mode
        if (uInkWash > 0.01) {
          float wash = fbm(dir.xz * 2.4 + vec2(0.0, uTime * 0.008));
          vec3 inkSilk = mix(vec3(0.84, 0.86, 0.83), vec3(0.42, 0.56, 0.64), smoothstep(0.12, 0.78, hPos));
          col = mix(col, inkSilk * (0.94 + 0.1 * wash), uInkWash * 0.32);
        }

        // Ceremonial golden zenith luminescence during Space resonance
        if (uResonance > 0.005) {
          float zenithGlow = pow(max(dir.y, 0.0001), 2.5);
          col += vec3(0.95, 0.74, 0.32) * zenithGlow * uResonance * 0.22;
        }

        // Lower horizon mist blend below cloud sea
        float lowerFade = smoothstep(-0.02, -0.26, dir.y);
        col = mix(col, uHorizonColor * 0.78, lowerFade * 0.75);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geo = new THREE.SphereGeometry(420, 48, 32);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

export interface CloudSeaRig {
  group: THREE.Group;
  uniforms: {
    uTime: { value: number };
    uTopColor: { value: THREE.Color };
    uShadowColor: { value: THREE.Color };
    uRimColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uPalaceGlow: { value: number };
    uResonance: { value: number };
    uOpacity: { value: number };
  };
  update: (time: number, resonance: number) => void;
}

export function createCloudSea(cloudPuffTex: THREE.CanvasTexture): CloudSeaRig {
  const group = new THREE.Group();
  const uniforms = {
    uTime: { value: 0 },
    uTopColor: { value: new THREE.Color('#fce5c7') },
    uShadowColor: { value: new THREE.Color('#5a516c') },
    uRimColor: { value: new THREE.Color('#ffbe6e') },
    uSunDir: { value: new THREE.Vector3(-0.48, 0.24, -0.84).normalize() },
    uPalaceGlow: { value: 0.45 },
    uResonance: { value: 0.0 },
    uOpacity: { value: 0.96 },
  };

  const makeLayerMat = (layerOffset: number, opacityScale: number, waveAmp: number) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        ...uniforms,
        uLayerOffset: { value: layerOffset },
        uOpacityScale: { value: opacityScale },
        uWaveAmp: { value: waveAmp },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uLayerOffset;
        uniform float uWaveAmp;

        varying vec3 vWorldPos;
        varying float vCrest;
        varying float vRadial;

        float hash21(vec2 p) {
          p = fract(p * vec2(234.34, 435.345));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float cloudFbm(vec2 p) {
          float s = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            s += a * vnoise(p);
            p = p * 2.02 + vec2(11.3, 27.9);
            a *= 0.5;
          }
          return s;
        }

        void main() {
          vec3 pos = position;
          vec4 wp0 = modelMatrix * vec4(pos, 1.0);
          vec2 flow = wp0.xz * 0.018 + vec2(uTime * 0.022 + uLayerOffset * 3.1, -uTime * 0.015 + uLayerOffset * 1.9);
          float h1 = cloudFbm(flow);
          float h2 = cloudFbm(flow * 2.15 - vec2(uTime * 0.014, uTime * 0.019));
          float crest = h1 * 0.68 + h2 * 0.32;

          // Keep the central bridge chasm softly lower so arches soar cleanly above rolling waves
          float rCenter = length(wp0.xz - vec2(0.0, 16.0));
          float chasmDip = smoothstep(5.0, 42.0, rCenter);
          float disp = (crest - 0.45) * uWaveAmp * (0.45 + 0.55 * chasmDip);
          pos.y += disp;

          vec4 wp = modelMatrix * vec4(pos, 1.0);
          vWorldPos = wp.xyz;
          vCrest = crest;
          vRadial = length(wp.xz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uTopColor;
        uniform vec3 uShadowColor;
        uniform vec3 uRimColor;
        uniform vec3 uSunDir;
        uniform float uPalaceGlow;
        uniform float uResonance;
        uniform float uOpacity;
        uniform float uLayerOffset;
        uniform float uOpacityScale;

        varying vec3 vWorldPos;
        varying float vCrest;
        varying float vRadial;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 19.19);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float s = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            s += a * vnoise(p);
            p = p * 2.07 + vec2(5.2, 13.8);
            a *= 0.5;
          }
          return s;
        }

        void main() {
          vec2 uv = vWorldPos.xz * 0.024 + vec2(uTime * 0.028 + uLayerOffset * 4.3, -uTime * 0.017);
          float detail = fbm(uv);
          float fine = fbm(uv * 2.4 - vec2(uTime * 0.016, uTime * 0.022));
          float billow = clamp(vCrest * 0.55 + detail * 0.33 + fine * 0.18, 0.0, 1.0);

          // Directional forward-scattered silver/gold cloud lining
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          vec3 sDir = normalize(uSunDir);
          float forwardScatter = pow(max(dot(-viewDir, sDir), 0.0001), 3.0);
          float rimMask = smoothstep(0.42, 0.86, billow);

          vec3 col = mix(uShadowColor, uTopColor, smoothstep(0.24, 0.78, billow));
          col += uRimColor * rimMask * (0.28 + 0.52 * forwardScatter);

          // Subtle warm golden sanctuary bounce directly beneath the palace peaks & bridges
          float palaceProx = exp(-dot(vWorldPos.xz, vWorldPos.xz) / 2600.0);
          col += vec3(0.95, 0.66, 0.32) * palaceProx * (0.14 * uPalaceGlow + 0.28 * uResonance) * rimMask;

          // Smooth circular outer fade so cloud sea melts seamlessly into horizon
          float edgeFade = 1.0 - smoothstep(135.0, 265.0, vRadial);
          float density = smoothstep(0.18, 0.64, billow) * edgeFade * uOpacity * uOpacityScale;
          if (density < 0.01) discard;

          gl_FragColor = vec4(col, clamp(density, 0.0, 0.96));
        }
      `,
    });

  // Upper billowing sea skimming around cliff waists
  const geoTop = new THREE.PlaneGeometry(540, 540, 150, 150);
  geoTop.rotateX(-Math.PI / 2);
  const topMesh = new THREE.Mesh(geoTop, makeLayerMat(0.0, 0.92, 6.2));
  topMesh.position.y = -15.5;
  topMesh.renderOrder = 2;
  group.add(topMesh);

  // Mid deep ocean layer for rich parallax depth through cloud troughs
  const geoMid = new THREE.PlaneGeometry(540, 540, 96, 96);
  geoMid.rotateX(-Math.PI / 2);
  const midMesh = new THREE.Mesh(geoMid, makeLayerMat(1.7, 0.96, 4.5));
  midMesh.position.y = -21.5;
  midMesh.renderOrder = 1;
  group.add(midMesh);

  // Deep lower horizon floor mist so looking straight down in Zenith never sees void
  const geoBase = new THREE.CircleGeometry(280, 64);
  geoBase.rotateX(-Math.PI / 2);
  const baseMat = makeLayerMat(3.4, 1.0, 2.2);
  const baseMesh = new THREE.Mesh(geoBase, baseMat);
  baseMesh.position.y = -27.5;
  baseMesh.renderOrder = 0;
  group.add(baseMesh);

  // Sculpted 3D drifting mist-veil wisps weaving gracefully under the arched bridges & around cliffs
  const wispConfigs: Array<{
    radius: number;
    angle: number;
    y: number;
    scaleX: number;
    scaleY: number;
    speed: number;
  }> = [];
  for (let i = 0; i < 42; i++) {
    const ringBand = i % 3;
    const radius = ringBand === 0 ? 18 + (i % 7) * 3.5 : ringBand === 1 ? 34 + (i % 9) * 4.2 : 58 + (i % 11) * 5.0;
    wispConfigs.push({
      radius,
      angle: (i / 42) * Math.PI * 2 + ringBand * 0.7,
      y: ringBand === 0 ? -10.5 - (i % 4) * 1.4 : -13.0 - (i % 5) * 1.5,
      scaleX: 16 + (i % 5) * 6.5,
      scaleY: 6.5 + (i % 4) * 2.2,
      speed: (i % 2 === 0 ? 1 : -1) * (0.012 + (i % 5) * 0.004),
    });
  }

  const wispMat = new THREE.SpriteMaterial({
    map: cloudPuffTex,
    color: new THREE.Color('#fff2de'),
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  const wisps: THREE.Sprite[] = [];
  for (const cfg of wispConfigs) {
    const sp = new THREE.Sprite(wispMat);
    sp.scale.set(cfg.scaleX, cfg.scaleY, 1);
    sp.position.set(Math.cos(cfg.angle) * cfg.radius, cfg.y, Math.sin(cfg.angle) * cfg.radius);
    sp.renderOrder = 3;
    group.add(sp);
    wisps.push(sp);
  }

  const update = (time: number, resonance: number) => {
    uniforms.uTime.value = time;
    uniforms.uResonance.value = resonance;
    wispMat.color.copy(uniforms.uTopColor.value).lerp(uniforms.uRimColor.value, 0.25 + resonance * 0.2);
    wispMat.opacity = 0.34 + resonance * 0.08;
    for (let i = 0; i < wisps.length; i++) {
      const cfg = wispConfigs[i];
      const a = cfg.angle + time * cfg.speed;
      wisps[i].position.set(
        Math.cos(a) * cfg.radius,
        cfg.y + Math.sin(time * 0.35 + i) * 0.8,
        Math.sin(a) * cfg.radius
      );
    }
  };

  return { group, uniforms, update };
}

export interface ResonanceAuraRig {
  group: THREE.Group;
  update: (time: number, resonanceLevel: number) => void;
}

export function createResonanceAura(): ResonanceAuraRig {
  const group = new THREE.Group();
  group.position.set(0, 12, -2);

  // Soft fanning volumetric golden god-ray sheets radiating from Palace zenith
  const rayUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
    uColor: { value: new THREE.Color('#f7c65a') },
  };

  const rayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: rayUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        if (uIntensity < 0.004) discard;
        // Distinct imperial-gold volumetric sunbeam shafts fanning outward across the cloud sea
        float horiz = sin(vUv.x * 3.14159265);
        float verticalFade = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.42, 1.0, vUv.y));
        float streaks = pow(max(0.5 + 0.5 * sin(vUv.x * 28.0 + uTime * 0.85), 0.0001), 2.2) *
                        (0.65 + 0.35 * cos(vUv.x * 11.0 - uTime * 0.45));
        float alpha = pow(max(horiz, 0.0001), 1.6) * verticalFade * streaks * uIntensity * 0.18;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  // 6 angled intersecting volumetric god-ray curtains fanning across the cloud sea
  const rayGeo = new THREE.CylinderGeometry(5.5, 42.0, 68.0, 32, 1, true);
  const coneMesh = new THREE.Mesh(rayGeo, rayMat);
  coneMesh.position.y = 14.0;
  coneMesh.renderOrder = 8;
  group.add(coneMesh);

  // Subtle golden horizontal star-halo ripple expanding over the palace courtyard
  const haloUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
    uColor: { value: new THREE.Color('#ffd97a') },
  };

  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: haloUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        if (uIntensity < 0.004) discard;
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float angle = atan(p.y, p.x);
        float pulse1 = exp(-pow((r - fract(uTime * 0.22)) * 12.0, 2.0));
        float pulse2 = exp(-pow((r - fract(uTime * 0.22 + 0.5)) * 12.0, 2.0));
        float ring1 = exp(-pow((r - 0.48) * 32.0, 2.0));
        float ring2 = exp(-pow((r - 0.82) * 32.0, 2.0));
        float spoke = pow(max(0.5 + 0.5 * cos(angle * 28.0 - uTime * 0.6), 0.0001), 6.0);
        float edgeMask = smoothstep(0.28, 0.38, r) * (1.0 - smoothstep(0.84, 1.0, r));
        float glow = ((pulse1 + pulse2) * 0.28 + (ring1 + ring2) * (0.48 + 0.52 * spoke)) * edgeMask;
        gl_FragColor = vec4(uColor, glow * uIntensity * 0.32);
      }
    `,
  });

  const haloPlane = new THREE.Mesh(new THREE.PlaneGeometry(132, 132), haloMat);
  haloPlane.rotation.x = -Math.PI / 2;
  haloPlane.position.y = 4.0;
  haloPlane.renderOrder = 7;
  group.add(haloPlane);

  const update = (time: number, resonanceLevel: number) => {
    rayUniforms.uTime.value = time;
    rayUniforms.uIntensity.value = resonanceLevel;
    haloUniforms.uTime.value = time;
    haloUniforms.uIntensity.value = resonanceLevel;
    coneMesh.rotation.y = time * 0.05;
    group.visible = resonanceLevel > 0.004;
  };

  return { group, update };
}

export function createWaterfallMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uTint: { value: new THREE.Color('#eef6fb') },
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

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float flow1 = noise(vec2(vUv.x * 10.0, vUv.y * 6.0 + uTime * 2.1));
        float flow2 = noise(vec2(vUv.x * 22.0, vUv.y * 12.0 + uTime * 3.4));
        float ribbon = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x));
        float vertical = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.84, 1.0, vUv.y));
        float foam = smoothstep(0.28, 0.85, flow1 * 0.6 + flow2 * 0.4);
        float alpha = ribbon * vertical * (0.28 + 0.56 * foam);
        gl_FragColor = vec4(uTint * (0.85 + 0.35 * foam), alpha * 0.72);
      }
    `,
  });
}

export const AtmospherePostShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTintColor: { value: new THREE.Color('#ffcf86') },
    uTintStrength: { value: 0.06 },
    uVignetteStrength: { value: 0.28 },
    uVignetteColor: { value: new THREE.Color('#09090e') },
    uInkMode: { value: 0.0 },
    uResonance: { value: 0.0 },
    uTime: { value: 0.0 },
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
    uniform vec3 uTintColor;
    uniform float uTintStrength;
    uniform float uVignetteStrength;
    uniform vec3 uVignetteColor;
    uniform float uInkMode;
    uniform float uResonance;
    uniform float uTime;

    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      // Subtle atmospheric golden mist lift in mid-highlights
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, col * uTintColor * 1.18, uTintStrength * (0.45 + 0.55 * luma));

      // Restrained Song-dynasty mineral-blue & warm-ink grade when in Ink mood
      if (uInkMode > 0.01) {
        vec3 gray = vec3(luma);
        vec3 desat = mix(col, gray, 0.26 * uInkMode);
        vec3 warmPaper = desat * vec3(1.01, 1.01, 0.96);
        // Preserve golden glazed roofs & red lacquer accents while softening shadows toward blue-ink
        float shadowMask = 1.0 - smoothstep(0.12, 0.55, luma);
        warmPaper = mix(warmPaper, mix(warmPaper, vec3(0.14, 0.23, 0.30), 0.35), shadowMask * uInkMode * 0.55);
        // Subtle Xuan paper silk fiber grain
        float grain = (hash(floor(vUv * vec2(720.0, 405.0))) - 0.5) * 0.022 * uInkMode;
        col = warmPaper + grain;
      }

      // Soft golden resonance sheen
      if (uResonance > 0.01) {
        col += vec3(0.12, 0.08, 0.02) * uResonance * smoothstep(0.2, 0.9, luma) * 0.35;
      }

      // Cinema ink-wash vignette framing
      vec2 centered = vUv - 0.5;
      float dist = dot(centered, centered);
      float vig = smoothstep(0.18, 0.62, dist);
      col = mix(col, uVignetteColor, vig * uVignetteStrength);

      gl_FragColor = vec4(max(col, vec3(0.0)), tex.a);
    }
  `,
};
