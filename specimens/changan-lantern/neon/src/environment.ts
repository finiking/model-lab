import * as THREE from 'three';
import type { TextureBundle } from './textures';
import type { WeatherMode } from './types';
import { TOWER_CENTER_X, TOWER_CENTER_Z } from './geometry/tierTop';

export interface EnvironmentSystem {
  group: THREE.Group;
  explodeGuides: THREE.Group;
  lights: {
    hemi: THREE.HemisphereLight;
    key: THREE.DirectionalLight;
    rim: THREE.DirectionalLight;
    towerWarm: THREE.PointLight;
    canalGlow: THREE.PointLight;
    vaultWarm1: THREE.PointLight;
    vaultWarm2: THREE.PointLight;
  };
  applyWeather: (weather: WeatherMode, festivalFactor: number) => void;
  update: (time: number, dt: number, weather: WeatherMode, festivalFactor: number, explodeT: number) => void;
}

/** Custom Gradient High-Tang Sky Dome (Night Indigo + Stars + Moon / Sunlit Chang'an Day / Auspicious Snow Dusk) */
function createSkyDome(): { mesh: THREE.Mesh; uniforms: Record<string, THREE.IUniform> } {
  const uniforms: Record<string, THREE.IUniform> = {
    uZenith: { value: new THREE.Color('#070c1c') },
    uMid: { value: new THREE.Color('#131d38') },
    uHorizon: { value: new THREE.Color('#271e30') },
    uGround: { value: new THREE.Color('#060913') },
    uStarVisibility: { value: 1.0 },
    uMoonPos: { value: new THREE.Vector3(-0.46, 0.56, -0.68).normalize() },
    uMoonIntensity: { value: 1.0 },
    uTime: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform float uStarVisibility;
      uniform vec3 uMoonPos;
      uniform float uMoonIntensity;
      uniform float uTime;

      varying vec3 vDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.45, 1.0);
        float up = clamp(h, 0.0, 1.0);

        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.34, up));
        col = mix(col, uZenith, smoothstep(0.28, 0.88, up));
        // Refined museum gallery backdrop below horizon (never electric blue in daylight!)
        col = mix(col, uGround, smoothstep(0.02, -0.28, h));

        // Subtle crisp starfield at night (strictly guarded pow!)
        if (uStarVisibility > 0.02 && up > 0.08) {
          vec3 grid = floor(d * 175.0);
          float r = hash31(grid);
          if (r > 0.992) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 2.2 + r * 90.0);
            float star = smoothstep(0.992, 0.999, r) * twinkle * smoothstep(0.08, 0.35, up);
            col += vec3(0.88, 0.91, 1.0) * star * uStarVisibility * 0.95;
          }
        }

        // Poetic Full Lantern-Festival Moon (上元明月) in upper-left sky!
        if (uMoonIntensity > 0.02) {
          float mDot = max(dot(d, normalize(uMoonPos)), 0.0);
          float disc = smoothstep(0.9978, 0.9987, mDot);
          float halo = pow(max(mDot, 1e-5), 42.0) * 0.24;
          col += vec3(0.98, 0.93, 0.80) * disc * 0.85 * uMoonIntensity;
          col += vec3(0.62, 0.66, 0.82) * halo * uMoonIntensity;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), mat);
  return { mesh, uniforms };
}

/** Build 3-Tier Explode CAD Golden Technical Axes & Tier Datum Frames */
function createExplodeGuides(): THREE.Group {
  const g = new THREE.Group();
  g.visible = false;

  const axisMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#f0c264'),
    transparent: true,
    opacity: 0.82,
  });

  const lineMat = new THREE.LineDashedMaterial({
    color: new THREE.Color('#e8b85a'),
    dashSize: 0.45,
    gapSize: 0.32,
    transparent: true,
    opacity: 0.68,
  });

  // Central golden hydraulic transmission axis rod linking Tier -1 -> Tier 0 -> Tier +1!
  const centerAxis = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 34.5, 8), axisMat);
  centerAxis.position.set(TOWER_CENTER_X, 6.2, TOWER_CENTER_Z);
  g.add(centerAxis);

  // 4 Vertical corner alignment dashed CAD drop-lines
  for (const [cx, cz] of [
    [-10.8, -10.8],
    [10.8, -10.8],
    [-10.8, 10.8],
    [10.8, 10.8],
  ]) {
    const pts = [new THREE.Vector3(cx, -13.2, cz), new THREE.Vector3(cx, 18.5, cz)];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(geo, lineMat);
    line.computeLineDistances();
    g.add(line);
  }

  // Horizontal golden datum separator rings marking Tier +1 / Tier 0 / Tier -1 planes
  const ringMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#e8b85a'),
    transparent: true,
    opacity: 0.46,
  });

  for (const [yPlane, r] of [
    [4.6, 6.4],
    [-2.4, 11.4],
  ]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      pts.push(new THREE.Vector3(TOWER_CENTER_X + Math.cos(a) * r, yPlane, TOWER_CENTER_Z + Math.sin(a) * r));
    }
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat));
  }

  return g;
}

export function createEnvironment(
  scene: THREE.Scene,
  textures: TextureBundle
): EnvironmentSystem {
  const group = new THREE.Group();
  scene.add(group);

  // 1. Gradient Sky Dome
  const sky = createSkyDome();
  group.add(sky.mesh);

  // 2. Museum-Grade Lighting Rig (sculpted rim + warm lantern bounce + bright hydraulic vault)
  const hemi = new THREE.HemisphereLight('#7a9ad6', '#2b1c18', 0.68);
  group.add(hemi);

  const key = new THREE.DirectionalLight('#a8c4f4', 1.25);
  key.position.set(18, 28, 22);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 4;
  key.shadow.camera.far = 85;
  key.shadow.camera.left = -22;
  key.shadow.camera.right = 22;
  key.shadow.camera.top = 26;
  key.shadow.camera.bottom = -16;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  group.add(key);

  const rim = new THREE.DirectionalLight('#ffba72', 0.65);
  rim.position.set(-20, 14, -18);
  group.add(rim);

  // Warm Lantern Tower Interior & Balcony Radiance
  const towerWarm = new THREE.PointLight('#ff9c3c', 22, 28, 1.5);
  towerWarm.position.set(TOWER_CENTER_X, 8.8, TOWER_CENTER_Z + 1.8);
  group.add(towerWarm);

  // Qujiang Canal Market & Arch Bridge Warm Festival Fill (elevated cleanly above bridge finial to avoid glare)
  const canalGlow = new THREE.PointLight('#ff9638', 14, 28, 1.5);
  canalGlow.position.set(0, 4.9, 5.2);
  group.add(canalGlow);

  // Subterranean Hydraulic Vault Warm Oil-Lamp Illumination (soft balanced glow, zero floor/brass blowout!)
  const vaultWarm1 = new THREE.PointLight('#ffa64d', 12, 26, 1.55);
  vaultWarm1.position.set(-3.4, -3.2, 6.2);
  group.add(vaultWarm1);

  const vaultWarm2 = new THREE.PointLight('#ffd28e', 11, 26, 1.55);
  vaultWarm2.position.set(3.2, -3.4, 5.8);
  group.add(vaultWarm2);

  // Subtle Museum Showcase Floor Shadow Disc below the Rosewood Plinth
  const fog = new THREE.FogExp2('#101729', 0.0052);
  scene.fog = fog;

  // 3. Drifting Auspicious Snowflakes (长安瑞雪 — 750 delicate falling snow crystals!)
  const SNOW_COUNT = 750;
  const snowPos = new Float32Array(SNOW_COUNT * 3);
  const snowPhase = new Float32Array(SNOW_COUNT);
  let sSeed = 7711;
  const sRand = () => {
    sSeed = (sSeed * 1664525 + 1013904223) >>> 0;
    return sSeed / 4294967296;
  };
  for (let i = 0; i < SNOW_COUNT; i++) {
    snowPos[i * 3] = (sRand() - 0.5) * 38;
    snowPos[i * 3 + 1] = -2 + sRand() * 32;
    snowPos[i * 3 + 2] = (sRand() - 0.5) * 38;
    snowPhase[i] = sRand() * Math.PI * 2;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({
    map: textures.snowflakeMap,
    color: new THREE.Color('#dce6f4'),
    size: 0.34,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.visible = false;
  group.add(snowPoints);

  // 4. Golden Festival Surge Spark Embers (subtle warm firefly dust rising during Space surge!)
  const EMBER_COUNT = 120;
  const emberPos = new Float32Array(EMBER_COUNT * 3);
  const emberPhase = new Float32Array(EMBER_COUNT);
  for (let i = 0; i < EMBER_COUNT; i++) {
    emberPos[i * 3] = (sRand() - 0.5) * 20;
    emberPos[i * 3 + 1] = 0.5 + sRand() * 20;
    emberPos[i * 3 + 2] = (sRand() - 0.5) * 20;
    emberPhase[i] = sRand() * Math.PI * 2;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({
    map: textures.glowSpriteMap,
    color: new THREE.Color('#ffbe58'),
    size: 0.28,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  group.add(emberPoints);

  // 5. Explode CAD Guides
  const explodeGuides = createExplodeGuides();
  group.add(explodeGuides);

  function applyWeather(weather: WeatherMode, festivalFactor: number) {
    const boost = 1 + festivalFactor * 0.22;

    if (weather === 'lantern') {
      sky.uniforms.uZenith.value.set('#070c1c');
      sky.uniforms.uMid.value.set('#141f3b');
      sky.uniforms.uHorizon.value.set('#2c2030');
      sky.uniforms.uGround.value.set('#070a14');
      sky.uniforms.uStarVisibility.value = 1.0;
      sky.uniforms.uMoonIntensity.value = 1.0;
      fog.color.set('#11182c');
      fog.density = 0.0048;

      hemi.color.set('#7a9ad6');
      hemi.groundColor.set('#331f16');
      hemi.intensity = 0.72;

      key.color.set('#9ebcf2');
      key.intensity = 1.25;
      key.position.set(16, 28, 22);

      rim.color.set('#ffaa5a');
      rim.intensity = 0.78 * boost;

      towerWarm.intensity = 24 * boost;
      canalGlow.intensity = 18 * boost;
      vaultWarm1.intensity = 15;
      vaultWarm2.intensity = 13;
      snowPoints.visible = false;
    } else if (weather === 'day') {
      sky.uniforms.uZenith.value.set('#3b7bb8');
      sky.uniforms.uMid.value.set('#84b8dd');
      sky.uniforms.uHorizon.value.set('#f1d4ab');
      sky.uniforms.uGround.value.set('#c4b8a6');
      sky.uniforms.uStarVisibility.value = 0.0;
      sky.uniforms.uMoonIntensity.value = 0.0;
      fog.color.set('#d4d8dc');
      fog.density = 0.0028;

      hemi.color.set('#d6ebff');
      hemi.groundColor.set('#947a5e');
      hemi.intensity = 1.08;

      key.color.set('#ffe2b4');
      key.intensity = 2.50;
      key.position.set(26, 26, 20);

      rim.color.set('#8cbde8');
      rim.intensity = 0.70;

      towerWarm.intensity = 6 * boost;
      canalGlow.intensity = 5 * boost;
      vaultWarm1.intensity = 16;
      vaultWarm2.intensity = 14;
      snowPoints.visible = false;
    } else {
      // Auspicious Imperial Snow (长安瑞雪): poetic indigo-slate snow night, ZERO whiteout!
      sky.uniforms.uZenith.value.set('#0e1728');
      sky.uniforms.uMid.value.set('#202f49');
      sky.uniforms.uHorizon.value.set('#35445c');
      sky.uniforms.uGround.value.set('#0e1624');
      sky.uniforms.uStarVisibility.value = 0.22;
      sky.uniforms.uMoonIntensity.value = 0.55;
      fog.color.set('#1e2b40');
      fog.density = 0.0054;

      hemi.color.set('#a8c2e2');
      hemi.groundColor.set('#362c2b');
      hemi.intensity = 0.88;

      key.color.set('#c4daf4');
      key.intensity = 1.42;
      key.position.set(18, 28, 22);

      rim.color.set('#ffae62');
      rim.intensity = 0.66 * boost;

      towerWarm.intensity = 22 * boost;
      canalGlow.intensity = 17 * boost;
      vaultWarm1.intensity = 15;
      vaultWarm2.intensity = 13;
      snowPoints.visible = true;
    }
  }

  function update(
    time: number,
    dt: number,
    weather: WeatherMode,
    festivalFactor: number,
    explodeT: number
  ) {
    sky.uniforms.uTime.value = time;
    explodeGuides.visible = explodeT > 0.05;

    // Gentle snowfall animation
    if (weather === 'snow') {
      const posAttr = snowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < SNOW_COUNT; i++) {
        let x = posAttr.getX(i);
        let y = posAttr.getY(i);
        let z = posAttr.getZ(i);
        y -= (1.35 + (i % 5) * 0.22) * dt;
        x += Math.sin(time * 0.8 + snowPhase[i]) * 0.42 * dt;
        z += Math.cos(time * 0.65 + snowPhase[i]) * 0.32 * dt;
        if (y < -2.5) {
          y = 28.5;
        }
        posAttr.setXYZ(i, x, y, z);
      }
      posAttr.needsUpdate = true;
    }

    // Golden festival ember shimmer during Space surge
    emberMat.opacity = festivalFactor * (weather === 'day' ? 0.22 : 0.68);
    if (festivalFactor > 0.02) {
      const posAttr = emberGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < EMBER_COUNT; i++) {
        let x = posAttr.getX(i);
        let y = posAttr.getY(i);
        let z = posAttr.getZ(i);
        y += (1.1 + (i % 4) * 0.35) * dt;
        x += Math.sin(time * 1.4 + emberPhase[i]) * 0.45 * dt;
        if (y > 22.0) y = 0.8;
        posAttr.setXYZ(i, x, y, z);
      }
      posAttr.needsUpdate = true;
    }

    // Subtle organic candle flicker on warm point lights
    const flicker = 1.0 + Math.sin(time * 5.2) * 0.03 + Math.cos(time * 8.7) * 0.02;
    if (weather !== 'day') {
      towerWarm.intensity = (weather === 'snow' ? 22 : 24) * (1 + festivalFactor * 0.22) * flicker;
    }
  }

  return {
    group,
    explodeGuides,
    lights: { hemi, key, rim, towerWarm, canalGlow, vaultWarm1, vaultWarm2 },
    applyWeather,
    update,
  };
}
