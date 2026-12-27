import * as THREE from 'three';
import { ProceduralTextures } from './textures';

export type WeatherMode = 'sunrise' | 'night' | 'snow';

export interface EnvironmentRig {
  group: THREE.Group;
  skyUniforms: {
    uZenithColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uGroundColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uNightFactor: { value: number };
    uSnowFactor: { value: number };
    uTime: { value: number };
  };
  cloudUniforms: {
    uTime: { value: number };
    uBaseColor: { value: THREE.Color };
    uHighlightColor: { value: THREE.Color };
    uOpacity: { value: number };
    uSunDir: { value: THREE.Vector3 };
  };
  peakUniforms: {
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uRockColor: { value: THREE.Color };
    uSnowColor: { value: THREE.Color };
    uFogColor: { value: THREE.Color };
  };
  snowPoints: THREE.Points;
  goldMotes: THREE.Points;
  update: (
    time: number,
    dt: number,
    sunDir: THREE.Vector3,
    weather: WeatherMode,
    alpenglowBoost: number
  ) => void;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates a procedural PMREM cubemap for rich gilded bronze & copper specular reflections.
 */
export function createPlateauEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const envSkyGeo = new THREE.SphereGeometry(20, 32, 16);
  const envSkyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(vec3(0.24, 0.20, 0.18), vec3(0.18, 0.36, 0.68), smoothstep(0.45, 0.92, h));
        // Warm golden plateau sun disk reflection for gilded roofs
        vec3 sunDir = normalize(vec3(0.65, 0.28, 0.58));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        col += vec3(1.0, 0.78, 0.42) * pow(max(s, 1e-5), 14.0) * 2.2;
        // Soft warm alpenglow horizon band
        float horizon = exp(-abs(vDir.y) * 5.0);
        col += vec3(0.75, 0.46, 0.24) * horizon * 0.55;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(envSkyGeo, envSkyMat));

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  envSkyGeo.dispose();
  envSkyMat.dispose();
  return rt.texture;
}

export function buildPlateauEnvironment(textures: ProceduralTextures): EnvironmentRig {
  const group = new THREE.Group();

  // =========================================================================
  // 1. HIGH-ALTITUDE QINGHAI-TIBET SKY DOME (Alpenglow / Starry Milky Way / Twilight Snow)
  // =========================================================================
  const skyUniforms = {
    uZenithColor: { value: new THREE.Color('#132d5e') },
    uHorizonColor: { value: new THREE.Color('#c97a49') },
    uGroundColor: { value: new THREE.Color('#282433') },
    uSunDir: { value: new THREE.Vector3(0.7, 0.24, 0.65).normalize() },
    uSunColor: { value: new THREE.Color('#ffbe6b') },
    uNightFactor: { value: 0.0 },
    uSnowFactor: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  const skyGeo = new THREE.SphereGeometry(180, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uNightFactor;
      uniform float uSnowFactor;
      uniform float uTime;

      varying vec3 vWorldDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float y = dir.y;

        // Crisp rarefied high-altitude Tibetan plateau sky gradient:
        // warm golden alpenglow hugs the low horizon, rising rapidly into sapphire-cobalt zenith!
        float midT = smoothstep(-0.04, 0.14, y);
        float highT = smoothstep(0.06, 0.42, y);
        vec3 midSky = mix(uHorizonColor, mix(uHorizonColor, uZenithColor, 0.72), midT);
        vec3 col = mix(midSky, uZenithColor, highT);
        if (y < -0.02) {
          float dnT = clamp((-y - 0.02) * 3.5, 0.0, 1.0);
          col = mix(uHorizonColor * 0.74, uGroundColor, dnT);
        }

        // Low-angle Tibetan alpenglow sun halo (safely bounded against bloom whiteout)
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float sunGlow = pow(max(sunDot, 1e-5), 9.0) * 0.34 + pow(max(sunDot, 1e-5), 54.0) * 0.44;
        col += uSunColor * sunGlow * (1.0 - uNightFactor * 0.85) * (1.0 - uSnowFactor * 0.65);

        // Starry high-altitude Milky Way & razor-sharp circular pinpoint stars in Night mode
        if (uNightFactor > 0.01 && y > -0.06) {
          float elevMask = smoothstep(-0.04, 0.12, y);
          // Milky Way diagonal luminous dust band
          float bandCoord = dir.x * 0.48 + dir.y * 0.58 - dir.z * 0.65;
          float mw = exp(-bandCoord * bandCoord * 16.0);
          float mwGrain = 0.62 + 0.38 * sin(dir.x * 28.0 + dir.z * 21.0) * cos(dir.y * 24.0);
          col += vec3(0.24, 0.34, 0.56) * mw * mwGrain * 0.44 * uNightFactor * elevMask;

          // Circular pinpoint starfield (ZERO square grid blocks!)
          vec3 scaled = dir * 135.0;
          vec3 cell = floor(scaled);
          vec3 local = fract(scaled) - 0.5;
          float starRand = hash31(cell);
          if (starRand > 0.968) {
            vec3 jitter = vec3(
              hash31(cell + vec3(1.7, 3.1, 5.3)),
              hash31(cell + vec3(7.1, 2.3, 9.7)),
              hash31(cell + vec3(4.3, 8.9, 1.1))
            ) - 0.5;
            float dist = length(local - jitter * 0.45);
            float pinpoint = smoothstep(0.18, 0.02, dist);
            float twinkle = 0.74 + 0.26 * sin(uTime * 2.6 + starRand * 628.0);
            float bri = smoothstep(0.968, 0.999, starRand) * pinpoint * twinkle * 1.35;
            vec3 starCol = mix(vec3(0.80, 0.90, 1.0), vec3(1.0, 0.93, 0.80), fract(starRand * 73.1));
            col += starCol * bri * uNightFactor * elevMask;
          }
        }

        col = min(col, vec3(0.90));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  // =========================================================================
  // 2. DISTANT SNOW-CAPPED HIMALAYAN / NYENCHEN TANGLHA MOUNTAIN RING
  // =========================================================================
  const peakUniforms = {
    uSunDir: { value: new THREE.Vector3(0.7, 0.24, 0.65).normalize() },
    uSunColor: { value: new THREE.Color('#ffbe74') },
    uRockColor: { value: new THREE.Color('#2c3345') },
    uSnowColor: { value: new THREE.Color('#c8d0db') },
    uFogColor: { value: new THREE.Color('#6f6880') },
  };

  const ringSegs = 192;
  const ringRows = 14;
  const peakGeo = new THREE.CylinderGeometry(88, 106, 30, ringSegs, ringRows, true);
  const pPos = peakGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const x = pPos.getX(i);
    const y = pPos.getY(i); // [-15, +15]
    const z = pPos.getZ(i);
    const ang = Math.atan2(z, x);
    const tHeight = (y + 15) / 30; // 0 at base, 1 at crest

    // Natural multi-octave Himalayan / Nyenchen Tanglha alpine skyline (crisp ridges, never spiky triangles)
    const backBoost = 0.85 + 0.48 * Math.max(0, -Math.sin(ang));
    const ridge =
      (Math.abs(Math.sin(ang * 4.0 + 0.7)) * 7.5 +
        Math.abs(Math.cos(ang * 9.0 - 0.5)) * 4.8 +
        Math.abs(Math.sin(ang * 19.0 + 1.2)) * 2.4 +
        Math.sin(ang * 37.0) * 0.95) *
      backBoost;

    const radialJag = 1.0 + Math.sin(ang * 15.0 + tHeight * 4.5) * 0.055 + Math.cos(ang * 29.0) * 0.025;
    const newY = -9.5 + tHeight * (8.5 + ridge);
    pPos.setXYZ(i, x * radialJag, newY, z * radialJag);
  }
  peakGeo.computeVertexNormals();

  const peakMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: peakUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uRockColor;
      uniform vec3 uSnowColor;
      uniform vec3 uFogColor;

      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 L = normalize(uSunDir);
        float ndl = max(dot(N, L), 0.0);

        // Natural alpine snow caps + ridged facets catching golden sunrise alpenglow
        float ridgeDetail = sin(vWorldPos.x * 0.22 + vWorldPos.z * 0.19) * 1.4;
        float snowMask = smoothstep(5.0, 12.2, vWorldPos.y + N.y * 2.8 + ridgeDetail);
        vec3 albedo = mix(uRockColor, uSnowColor, snowMask);

        vec3 lit = albedo * (vec3(0.38, 0.46, 0.64) + uSunColor * ndl * 0.85);
        // Soft aerial perspective mist blending base into plateau cloud sea
        float haze = smoothstep(-5.0, 15.0, vWorldPos.y);
        vec3 finalCol = mix(uFogColor, lit, 0.30 + 0.65 * haze);
        finalCol = min(finalCol, vec3(0.86));
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
  const peakRing = new THREE.Mesh(peakGeo, peakMat);
  group.add(peakRing);

  // =========================================================================
  // 3. SOFT DRIFTING GLSL PLATEAU CLOUD SEA (`高原云海`)
  // =========================================================================
  const cloudUniforms = {
    uTime: { value: 0.0 },
    uBaseColor: { value: new THREE.Color('#6a6c82') },
    uHighlightColor: { value: new THREE.Color('#e8b27c') },
    uOpacity: { value: 0.62 },
    uSunDir: { value: new THREE.Vector3(0.7, 0.24, 0.65).normalize() },
  };

  const cloudMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: cloudUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uHighlightColor;
      uniform float uOpacity;
      uniform vec3 uSunDir;

      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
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
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * noise(p);
          p = p * 2.03 + vec2(11.7, 5.3);
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 p = vWorldPos.xz * 0.048;
        float t = uTime * 0.045;
        float n1 = fbm(p + vec2(t, t * 0.35));
        float n2 = fbm(p * 1.8 - vec2(t * 0.65, -t * 0.4));
        float cloud = smoothstep(0.32, 0.78, n1 * 0.65 + n2 * 0.45);

        // Keep center museum plinth footprint softly clear while enveloping outer mountain flanks
        float dist = length(vWorldPos.xz * vec2(0.055, 0.075));
        float innerCut = smoothstep(0.75, 1.28, dist);
        float outerFade = 1.0 - smoothstep(3.2, 5.2, dist);

        float alpha = cloud * innerCut * outerFade * uOpacity;
        if (alpha < 0.01) discard;

        // Warm golden sunlit cloud tops facing sun direction
        float sunSide = clamp(dot(normalize(vWorldPos.xz + vec2(1e-4)), normalize(uSunDir.xz + vec2(1e-4))) * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBaseColor, uHighlightColor, clamp(n2 * 0.65 + sunSide * 0.45, 0.0, 1.0));
        col = min(col, vec3(0.84));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  // Two layered undulating cloud planes for rich plateau cloud sea parallax
  for (const [yOff, rot] of [
    [0.15, 0],
    [-0.95, 0.7],
  ]) {
    const cPlane = new THREE.Mesh(new THREE.PlaneGeometry(185, 185, 1, 1), cloudMat);
    cPlane.rotation.x = -Math.PI * 0.5;
    cPlane.rotation.z = rot;
    cPlane.position.y = yOff;
    group.add(cPlane);
  }

  // =========================================================================
  // 4. SACRED HIMALAYAN SNOWFALL PARTICLES (`雪域飞雪`)
  // =========================================================================
  const snowCount = 1400;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount * 2);
  const rngSnow = seededRandom(1234);

  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3 + 0] = (rngSnow() - 0.5) * 48;
    snowPositions[i * 3 + 1] = rngSnow() * 32;
    snowPositions[i * 3 + 2] = (rngSnow() - 0.5) * 42;
    snowSpeeds[i * 2 + 0] = 1.4 + rngSnow() * 1.8; // fall speed
    snowSpeeds[i * 2 + 1] = rngSnow() * Math.PI * 2; // sway phase
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowMat = new THREE.PointsMaterial({
    map: textures.snowflakeMap,
    color: '#d8e6f5',
    size: 0.28,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.visible = false;
  group.add(snowPoints);

  // =========================================================================
  // 5. GOLDEN SUNRISE DUST MOTES (`日照金山晨光微尘`)
  // =========================================================================
  const moteCount = 160;
  const motePositions = new Float32Array(moteCount * 3);
  const moteBase = new Float32Array(moteCount * 3);
  const rngMote = seededRandom(5678);

  for (let i = 0; i < moteCount; i++) {
    const mx = (rngMote() - 0.5) * 26;
    const my = 4.5 + rngMote() * 17.5;
    const mz = (rngMote() - 0.5) * 18 + 1.5;
    motePositions[i * 3 + 0] = mx;
    motePositions[i * 3 + 1] = my;
    motePositions[i * 3 + 2] = mz;
    moteBase[i * 3 + 0] = mx;
    moteBase[i * 3 + 1] = my;
    moteBase[i * 3 + 2] = mz;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: textures.flameMap,
    color: '#ffd88c',
    size: 0.22,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const goldMotes = new THREE.Points(moteGeo, moteMat);
  group.add(goldMotes);

  // =========================================================================
  // CLIMATE UPDATE LOOP
  // =========================================================================
  const update = (
    time: number,
    dt: number,
    sunDir: THREE.Vector3,
    weather: WeatherMode,
    alpenglowBoost: number
  ) => {
    skyUniforms.uTime.value = time;
    skyUniforms.uSunDir.value.copy(sunDir);
    cloudUniforms.uTime.value = time;
    cloudUniforms.uSunDir.value.copy(sunDir);
    peakUniforms.uSunDir.value.copy(sunDir);

    if (weather === 'sunrise') {
      skyUniforms.uZenithColor.value.set('#0f2f6d');
      skyUniforms.uHorizonColor.value
        .set('#d98d5c')
        .lerp(new THREE.Color('#e89448'), alpenglowBoost * 0.45);
      skyUniforms.uGroundColor.value.set('#2c3348');
      skyUniforms.uSunColor.value.set('#ffc77a');
      skyUniforms.uNightFactor.value = 0.0;
      skyUniforms.uSnowFactor.value = 0.0;

      cloudUniforms.uBaseColor.value.set('#7a87a6');
      cloudUniforms.uHighlightColor.value.set('#e5d2bc');
      cloudUniforms.uOpacity.value = 0.68;

      peakUniforms.uSunColor.value.set('#ffbe70');
      peakUniforms.uRockColor.value.set('#384664');
      peakUniforms.uSnowColor.value.set('#d5dae3');
      peakUniforms.uFogColor.value.set('#7e88a6');

      snowPoints.visible = false;
      snowMat.opacity = 0.0;
      goldMotes.visible = true;
      moteMat.opacity = 0.28 + alpenglowBoost * 0.34;
    } else if (weather === 'night') {
      skyUniforms.uZenithColor.value.set('#050a18');
      skyUniforms.uHorizonColor.value.set('#14203b');
      skyUniforms.uGroundColor.value.set('#070b14');
      skyUniforms.uSunColor.value.set('#6b88b8');
      skyUniforms.uNightFactor.value = 1.0;
      skyUniforms.uSnowFactor.value = 0.0;

      cloudUniforms.uBaseColor.value.set('#10192e');
      cloudUniforms.uHighlightColor.value.set('#283b62');
      cloudUniforms.uOpacity.value = 0.48;

      peakUniforms.uSunColor.value.set('#4c6896');
      peakUniforms.uRockColor.value.set('#111829');
      peakUniforms.uSnowColor.value.set('#4c5c7a');
      peakUniforms.uFogColor.value.set('#111c33');

      snowPoints.visible = false;
      snowMat.opacity = 0.0;
      goldMotes.visible = false;
    } else {
      // Sacred Himalayan Twilight Snowfall (`雪域飞雪`)
      skyUniforms.uZenithColor.value.set('#172c44');
      skyUniforms.uHorizonColor.value.set('#4a6982');
      skyUniforms.uGroundColor.value.set('#1d2a3a');
      skyUniforms.uSunColor.value.set('#d9b68c');
      skyUniforms.uNightFactor.value = 0.0;
      skyUniforms.uSnowFactor.value = 1.0;

      cloudUniforms.uBaseColor.value.set('#425870');
      cloudUniforms.uHighlightColor.value.set('#8aa4ba');
      cloudUniforms.uOpacity.value = 0.72;

      peakUniforms.uSunColor.value.set('#b4c4d4');
      peakUniforms.uRockColor.value.set('#2d3e52');
      peakUniforms.uSnowColor.value.set('#b8c6d6');
      peakUniforms.uFogColor.value.set('#47627a');

      snowPoints.visible = true;
      snowMat.opacity = 0.78;
      goldMotes.visible = false;

      // Update gentle drifting snowflakes
      const posAttr = snowGeo.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const stepDt = Math.min(Math.max(dt, 0), 0.1);
      for (let i = 0; i < snowCount; i++) {
        const spd = snowSpeeds[i * 2 + 0];
        const ph = snowSpeeds[i * 2 + 1];
        let x = arr[i * 3 + 0] + Math.sin(time * 0.8 + ph) * 0.42 * stepDt + 0.35 * stepDt;
        let y = arr[i * 3 + 1] - spd * stepDt;
        let z = arr[i * 3 + 2] + Math.cos(time * 0.7 + ph) * 0.32 * stepDt;

        if (y < 0.2) y += 31.8;
        if (x > 24) x -= 48;
        if (x < -24) x += 48;
        if (z > 21) z -= 42;
        if (z < -21) z += 42;

        arr[i * 3 + 0] = x;
        arr[i * 3 + 1] = y;
        arr[i * 3 + 2] = z;
      }
      posAttr.needsUpdate = true;
    }

    // Update golden sunrise dust motes
    if (goldMotes.visible) {
      const mAttr = moteGeo.attributes.position as THREE.BufferAttribute;
      const mArr = mAttr.array as Float32Array;
      for (let i = 0; i < moteCount; i++) {
        const bx = moteBase[i * 3 + 0];
        const by = moteBase[i * 3 + 1];
        const bz = moteBase[i * 3 + 2];
        mArr[i * 3 + 0] = bx + Math.sin(time * 0.45 + i * 0.8) * 0.9;
        mArr[i * 3 + 1] = by + Math.sin(time * 0.32 + i * 1.3) * 0.65;
        mArr[i * 3 + 2] = bz + Math.cos(time * 0.4 + i * 0.6) * 0.75;
      }
      mAttr.needsUpdate = true;
    }
  };

  return {
    group,
    skyUniforms,
    cloudUniforms,
    peakUniforms,
    snowPoints,
    goldMotes,
    update,
  };
}
