import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import './style.css';
import type {
  DioramaMetrics,
  DioramaStateOptions,
  ViewMode,
  WeatherMode,
} from './types';
import { createStationTextures } from './textures';
import { createOrbitalEnvironments, getEnvForWeather } from './environment';
import { createNavigatorStation } from './station';
import { createOrbitalTraffic } from './traffic';
import { createCosmicBackdrop } from './backdrop';
import { DeepSpaceAudio } from './audio';
import { AerospaceHUD } from './hud';

// ============================================================================
// Custom Anamorphic Cinema ShaderPass (Linear HDR -> feeds OutputPass)
// Subtle horizontal anamorphic highlight streak, gentle edge CA, cool/warm
// split-toning, soft optical vignette, micro film grain — strictly NaN/Inf safe.
// ============================================================================
const AnamorphicCinemaShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1440, 810) },
    uTime: { value: 0.0 },
    uStreakStrength: { value: 0.22 },
    uStreakTint: { value: new THREE.Color('#8ecfff') },
    uWarmShadow: { value: 0.0 },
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
    uniform float uStreakStrength;
    uniform vec3 uStreakTint;
    uniform float uWarmShadow;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 uv = vUv;
      vec2 centered = uv - 0.5;
      float r2 = dot(centered, centered);

      // Gentle radial edge chromatic aberration (zero at center, <= 0.0012 at far corners)
      vec2 caOffset = centered * (r2 * 0.0024);
      float rCh = texture2D(tDiffuse, clamp(uv + caOffset, 0.001, 0.999)).r;
      float gCh = texture2D(tDiffuse, uv).g;
      float bCh = texture2D(tDiffuse, clamp(uv - caOffset, 0.001, 0.999)).b;
      vec3 col = max(vec3(rCh, gCh, bCh), vec3(0.0));

      // Subtle horizontal anamorphic highlight streak from HDR peaks (> 0.95)
      vec2 texel = vec2(1.0 / max(uResolution.x, 1.0), 0.0);
      vec3 streak = vec3(0.0);
      for (int i = -6; i <= 6; i++) {
        if (i == 0) continue;
        float fi = float(i);
        float w = exp(-abs(fi) * 0.34);
        vec2 sUv = clamp(uv + texel * (fi * 4.5), 0.001, 0.999);
        vec3 sCol = max(texture2D(tDiffuse, sUv).rgb, vec3(0.0));
        float lum = dot(sCol, vec3(0.2126, 0.7152, 0.0722));
        float hi = max(lum - 0.96, 0.0);
        streak += sCol * (hi / max(lum, 1e-4)) * w;
      }
      col += streak * uStreakTint * (uStreakStrength * 0.065);

      // Tasteful cinematic cool-shadow / neutral-warm highlight split-toning
      float lumNow = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float shadowMask = exp(-lumNow * 3.8);
      float hiMask = smoothstep(0.35, 1.4, lumNow);
      vec3 coolTint = mix(vec3(0.95, 0.98, 1.04), vec3(1.03, 0.96, 0.93), uWarmShadow);
      vec3 hiTint = vec3(1.02, 1.0, 0.98);
      col *= mix(vec3(1.0), coolTint, shadowMask * 0.35);
      col *= mix(vec3(1.0), hiTint, hiMask * 0.16);

      // Soft optical cinema vignette
      float vig = clamp(1.0 - r2 * 0.62, 0.68, 1.0);
      col *= vig;

      // Subtle micro film grain
      float grain = (hash12(uv * uResolution + fract(uTime * 13.7) * 100.0) - 0.5) * 0.011;
      col = max(col + vec3(grain), vec3(0.0));

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

// ============================================================================
// Camera Presets & Atmosphere Lighting Profiles
// ============================================================================
const CAMERA_PRESETS: Record<
  ViewMode,
  { pos: THREE.Vector3; target: THREE.Vector3; fov: number }
> = {
  hero: {
    pos: new THREE.Vector3(24.5, 13.5, 36.5),
    target: new THREE.Vector3(-0.8, -0.55, 0.0),
    fov: 42,
  },
  detail: {
    // Macro close-up: unobstructed MOSS 550W crimson optical bay sharp on right foreground,
    // glowing tungsten-amber Outer Habitation Megaring, gold-foil cryo tanks & docking shuttles behind!
    pos: new THREE.Vector3(21.4, 1.5, 11.4),
    target: new THREE.Vector3(10.0, 0.1, 0.35),
    fov: 40,
  },
  explode: {
    // Clean CAD axial & radial separation centered comfortably between 4 left + 4 right callout cards
    pos: new THREE.Vector3(0.6, 17.5, 73.5),
    target: new THREE.Vector3(0.0, -0.4, 0.0),
    fov: 42,
  },
};

const LIGHTING_PROFILES: Record<
  WeatherMode,
  {
    sunPos: THREE.Vector3;
    sunColor: number;
    sunIntensity: number;
    bouncePos: THREE.Vector3;
    bounceColor: number;
    bounceIntensity: number;
    rimColor: number;
    rimIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    exposure: number;
    streakTint: number;
    warmShadow: number;
  }
> = {
  jupiter: {
    sunPos: new THREE.Vector3(44, 32, 28),
    sunColor: 0xfff5e4,
    sunIntensity: 3.8,
    bouncePos: new THREE.Vector3(-26, -24, -42),
    bounceColor: 0xe88a3a,
    bounceIntensity: 1.65,
    rimColor: 0x8cc2ff,
    rimIntensity: 0.72,
    hemiSky: 0x24344c,
    hemiGround: 0x4c2812,
    hemiIntensity: 0.42,
    exposure: 1.06,
    streakTint: 0xffc68a,
    warmShadow: 0.2,
  },
  earth: {
    sunPos: new THREE.Vector3(42, 36, 26),
    sunColor: 0xf4f9ff,
    sunIntensity: 3.7,
    bouncePos: new THREE.Vector3(-6, -42, -26),
    bounceColor: 0x4cc4ff,
    bounceIntensity: 1.85,
    rimColor: 0xaadfff,
    rimIntensity: 0.85,
    hemiSky: 0x1b2d47,
    hemiGround: 0x1a4a78,
    hemiIntensity: 0.46,
    exposure: 1.08,
    streakTint: 0x82dcff,
    warmShadow: 0.0,
  },
  flare: {
    sunPos: new THREE.Vector3(-42, 22, -46),
    sunColor: 0xffa04e,
    sunIntensity: 4.1,
    bouncePos: new THREE.Vector3(28, -14, 36),
    bounceColor: 0xd94822,
    bounceIntensity: 1.45,
    rimColor: 0xffb86b,
    rimIntensity: 1.05,
    hemiSky: 0x3b1e1a,
    hemiGround: 0x451a10,
    hemiIntensity: 0.44,
    exposure: 1.02,
    streakTint: 0xff9458,
    warmShadow: 0.85,
  },
};

const WEATHER_ORDER: WeatherMode[] = ['jupiter', 'earth', 'flare'];

// ============================================================================
// Application Bootstrap
// ============================================================================
function init(): void {
  const canvas = document.getElementById('webgl-canvas') as HTMLCanvasElement;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = LIGHTING_PROFILES.jupiter.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // Chrome Metal safe (never PCFSoftShadowMap)

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#04070d');

  const camera = new THREE.PerspectiveCamera(
    CAMERA_PRESETS.hero.fov,
    window.innerWidth / window.innerHeight,
    0.25,
    1200
  );
  camera.position.copy(CAMERA_PRESETS.hero.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = true;
  controls.minDistance = 6.5;
  controls.maxDistance = 125;
  controls.target.copy(CAMERA_PRESETS.hero.target);
  controls.update();

  // === Post-Processing Pipeline (MSAA HalfFloatType + Bloom >= 0.90 + Anamorphic Cinema + OutputPass) ===
  const renderTarget = new THREE.WebGLRenderTarget(
    window.innerWidth,
    window.innerHeight,
    {
      type: THREE.HalfFloatType,
      samples: 4,
    }
  );
  const composer = new EffectComposer(renderer, renderTarget);
  const renderPass = new RenderPass(scene, camera);

  // Track TRUE scene triangle & draw call counts right after RenderPass (before postprocessing passes overwrite renderer.info!)
  let sceneTriangles = 0;
  let sceneDrawCalls = 0;
  const origRenderPass = renderPass.render.bind(renderPass);
  renderPass.render = (r, writeBuffer, readBuffer, deltaTime, maskActive) => {
    r.info.autoReset = false;
    r.info.reset();
    origRenderPass(r, writeBuffer, readBuffer, deltaTime, maskActive);
    sceneTriangles = r.info.render.triangles;
    sceneDrawCalls = r.info.render.calls;
    r.info.autoReset = true;
  };

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.34,
    0.46,
    0.98 // Strictly >= 0.88: ONLY intentional HDR emissives bloom, ZERO whiteout on hull or planets!
  );
  const cinemaPass = new ShaderPass(AnamorphicCinemaShader);
  cinemaPass.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
  const outputPass = new OutputPass();

  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(cinemaPass);
  composer.addPass(outputPass);

  // === Procedural Orbital PMREM & PBR Textures ===
  const environments = createOrbitalEnvironments(renderer);
  scene.environment = getEnvForWeather(environments, 'jupiter');
  scene.environmentIntensity = 0.86;

  const textures = createStationTextures(renderer);

  // === Harsh Orbital Lighting Rig ===
  const solarLight = new THREE.DirectionalLight(0xfff5e4, 3.8);
  solarLight.position.copy(LIGHTING_PROFILES.jupiter.sunPos);
  solarLight.castShadow = true;
  solarLight.shadow.mapSize.set(2048, 2048);
  solarLight.shadow.camera.near = 10;
  solarLight.shadow.camera.far = 140;
  solarLight.shadow.camera.left = -28;
  solarLight.shadow.camera.right = 28;
  solarLight.shadow.camera.top = 24;
  solarLight.shadow.camera.bottom = -24;
  solarLight.shadow.bias = -0.00045;
  solarLight.shadow.normalBias = 0.045;
  scene.add(solarLight);

  const planetaryBounceLight = new THREE.DirectionalLight(0xe88a3a, 1.65);
  planetaryBounceLight.position.copy(LIGHTING_PROFILES.jupiter.bouncePos);
  scene.add(planetaryBounceLight);

  const cosmicRimLight = new THREE.DirectionalLight(0x8cc2ff, 0.72);
  cosmicRimLight.position.set(-18, 28, 34);
  scene.add(cosmicRimLight);

  const hemiLight = new THREE.HemisphereLight(0x24344c, 0x4c2812, 0.42);
  scene.add(hemiLight);

  // Subtle crimson local light right outside MOSS 550W optical aperture (illuminates titanium iris bezel in Detail!)
  const mossLocalLight = new THREE.PointLight(0xff3018, 2.2, 6.5, 2.0);
  scene.add(mossLocalLight);

  // Dynamic Ignition Plasma Surge Light
  const igniteSurgeLight = new THREE.PointLight(0x70d8ff, 0.0, 90, 1.5);
  scene.add(igniteSurgeLight);

  // === Build Scene Worlds ===
  const backdrop = createCosmicBackdrop();
  scene.add(backdrop.group);

  const station = createNavigatorStation(textures);
  scene.add(station.root);

  const traffic = createOrbitalTraffic();
  scene.add(traffic.group);

  // === Audio & Aerospace Editorial HUD ===
  const audio = new DeepSpaceAudio();

  // === Core Deterministic Simulation State ===
  let currentView: ViewMode = 'hero';
  let currentWeather: WeatherMode = 'jupiter';
  let exploded = false;
  let explodeProgress = 0.0;
  let targetExplode = 0.0;
  let hudHidden = false;
  let autoOrbit = true;
  let simTime = 0.0;

  // Jovian Ignition Sequence State (7.5s cinematic cycle)
  const IGNITE_DURATION = 7.5;
  let igniteActive = false;
  let igniteTimer = 0.0;

  // Smooth Camera Transition State
  let camTransitioning = false;
  const camStartPos = new THREE.Vector3();
  const camStartTarget = new THREE.Vector3();
  const camEndPos = new THREE.Vector3();
  const camEndTarget = new THREE.Vector3();
  let camStartFov = 42;
  let camEndFov = 42;
  let camLerpT = 1.0;

  // FPS Tracking
  let smoothedFps = 60;
  let lastWallNow = performance.now();

  const tempMossPos = new THREE.Vector3();
  const tempAftPos = new THREE.Vector3();

  const applyWeatherLighting = (weather: WeatherMode) => {
    const p = LIGHTING_PROFILES[weather];
    solarLight.position.copy(p.sunPos);
    solarLight.color.setHex(p.sunColor);
    solarLight.intensity = p.sunIntensity;

    planetaryBounceLight.position.copy(p.bouncePos);
    planetaryBounceLight.color.setHex(p.bounceColor);
    planetaryBounceLight.intensity = p.bounceIntensity;

    cosmicRimLight.color.setHex(p.rimColor);
    cosmicRimLight.intensity = p.rimIntensity;

    hemiLight.color.setHex(p.hemiSky);
    hemiLight.groundColor.setHex(p.hemiGround);
    hemiLight.intensity = p.hemiIntensity;

    renderer.toneMappingExposure = p.exposure;
    scene.environment = getEnvForWeather(environments, weather);
    cinemaPass.uniforms.uStreakTint.value.setHex(p.streakTint);
    cinemaPass.uniforms.uWarmShadow.value = p.warmShadow;
    audio.setWeather(weather);
  };

  const transitionToView = (view: ViewMode, instant = false) => {
    currentView = view;
    exploded = view === 'explode';
    targetExplode = exploded ? 1.0 : 0.0;
    if (instant) {
      explodeProgress = targetExplode;
    }

    const preset = CAMERA_PRESETS[view];
    if (instant) {
      camTransitioning = false;
      camLerpT = 1.0;
      camera.position.copy(preset.pos);
      controls.target.copy(preset.target);
      camera.fov = preset.fov;
      camera.updateProjectionMatrix();
      controls.update();
    } else {
      camStartPos.copy(camera.position);
      camStartTarget.copy(controls.target);
      camEndPos.copy(preset.pos);
      camEndTarget.copy(preset.target);
      camStartFov = camera.fov;
      camEndFov = preset.fov;
      camLerpT = 0.0;
      camTransitioning = true;
    }
    autoOrbit = view === 'hero';
    syncHud();
  };

  const triggerIgnition = (jumpToPeak = false) => {
    igniteActive = true;
    igniteTimer = jumpToPeak ? 2.55 : 0.0;
    audio.triggerIgnitionSound();
    syncHud();
  };

  const hud = new AerospaceHUD({
    onSelectView: (view) => transitionToView(view, false),
    onSelectWeather: (weather) => {
      currentWeather = weather;
      applyWeatherLighting(weather);
      syncHud();
    },
    onTriggerIgnite: () => triggerIgnition(false),
    onToggleAudio: () => {
      audio.toggle();
      syncHud();
    },
    onToggleHud: () => {
      hudHidden = !hudHidden;
      syncHud();
    },
  });

  const syncHud = () => {
    hud.syncState(
      currentView,
      currentWeather,
      audio.isEnabled(),
      hudHidden,
      igniteActive
    );
  };

  // Stop gentle orbital drift when user grabs the scene manually
  controls.addEventListener('start', () => {
    autoOrbit = false;
    camTransitioning = false;
  });

  // === Keyboard Shortcuts ===
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Digit1') {
      transitionToView('hero', false);
    } else if (e.code === 'Digit2') {
      transitionToView('detail', false);
    } else if (e.code === 'Digit3') {
      const nextIdx = (WEATHER_ORDER.indexOf(currentWeather) + 1) % WEATHER_ORDER.length;
      currentWeather = WEATHER_ORDER[nextIdx];
      applyWeatherLighting(currentWeather);
      syncHud();
    } else if (e.code === 'Digit4') {
      transitionToView(currentView === 'explode' ? 'hero' : 'explode', false);
    } else if (e.code === 'Space') {
      e.preventDefault();
      triggerIgnition(false);
    } else if (e.code === 'KeyM') {
      audio.toggle();
      syncHud();
    } else if (e.code === 'KeyH') {
      hudHidden = !hudHidden;
      syncHud();
    }
  });

  // === Resize Handling ===
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
    cinemaPass.uniforms.uResolution.value.set(w, h);
  });

  // === Deterministic Simulation Step + Render ===
  const stepAndRender = (dt: number) => {
    const clampedDt = Math.max(0, Math.min(dt, 2.0));
    simTime += clampedDt;

    // 1. Explode interpolation
    if (Math.abs(explodeProgress - targetExplode) > 1e-4) {
      const step = Math.min(1, clampedDt * 2.6);
      explodeProgress = THREE.MathUtils.lerp(explodeProgress, targetExplode, step);
      if (Math.abs(explodeProgress - targetExplode) < 0.002) {
        explodeProgress = targetExplode;
      }
    }

    // 2. Jovian Ignition Sequence Envelope (smooth buildup -> blazing surge & shockwave -> graceful decay)
    let ignitePhase = 0.0;
    let igniteIntensity = 0.0;
    if (igniteActive) {
      igniteTimer += clampedDt;
      if (igniteTimer >= IGNITE_DURATION) {
        igniteActive = false;
        igniteTimer = 0;
        syncHud();
      } else {
        ignitePhase = igniteTimer / IGNITE_DURATION;
        const rampUp = THREE.MathUtils.smoothstep(ignitePhase, 0.0, 0.2);
        const rampDown = 1.0 - THREE.MathUtils.smoothstep(ignitePhase, 0.68, 1.0);
        igniteIntensity = rampUp * rampDown;
      }
    }

    // 3. Camera Preset Transition OR Serene Hero Orbital Drift
    if (camTransitioning) {
      camLerpT = Math.min(1.0, camLerpT + clampedDt * 1.45);
      const ease = camLerpT * camLerpT * (3 - 2 * camLerpT);
      camera.position.lerpVectors(camStartPos, camEndPos, ease);
      controls.target.lerpVectors(camStartTarget, camEndTarget, ease);
      camera.fov = THREE.MathUtils.lerp(camStartFov, camEndFov, ease);
      camera.updateProjectionMatrix();
      if (camLerpT >= 1.0) {
        camTransitioning = false;
      }
    } else if (autoOrbit && currentView === 'hero' && clampedDt > 0) {
      // Gentle cinematic orbital drift around the station without losing Jupiter/Earth composition
      const base = CAMERA_PRESETS.hero.pos;
      const swayX = Math.sin(simTime * 0.12) * 2.4;
      const swayY = Math.sin(simTime * 0.09 + 0.8) * 0.85;
      const swayZ = Math.cos(simTime * 0.12) * 1.3 - 1.3;
      camera.position.set(base.x + swayX, base.y + swayY, base.z + swayZ);
    }
    controls.update();

    // 4. Update Station Megastructure, Shuttle Traffic & Cosmic Backdrop
    station.update(simTime, explodeProgress, currentWeather, ignitePhase, igniteIntensity);
    station.root.updateMatrixWorld(true);

    station.mossWorldTarget.getWorldPosition(tempMossPos);
    mossLocalLight.position.copy(tempMossPos);
    mossLocalLight.intensity = 1.8 + igniteIntensity * 3.0;

    station.aftThrusterOrigin.getWorldPosition(tempAftPos);
    igniteSurgeLight.position.copy(tempAftPos).add(new THREE.Vector3(-4, 0, 0));
    igniteSurgeLight.intensity = igniteIntensity * 4.5;
    igniteSurgeLight.color.setHex(ignitePhase > 0.34 ? 0xff9a44 : 0x70dcff);

    traffic.update(simTime, explodeProgress);
    backdrop.update(simTime, currentWeather, ignitePhase, igniteIntensity, tempAftPos);

    // 5. Dynamic Selective Bloom & Anamorphic Cinema Polish (strictly ZERO whiteout!)
    bloomPass.strength = 0.34 + igniteIntensity * 0.14 + (currentWeather === 'flare' ? 0.04 : 0.0);
    cinemaPass.uniforms.uTime.value = simTime;
    cinemaPass.uniforms.uStreakStrength.value = 0.2 + igniteIntensity * 0.2;

    // 6. Render Frame
    composer.render();

    // 7. Update Explode CAD Callouts & SVG Leader Lines
    hud.updateCallouts(explodeProgress, station.anchors, camera);
  };

  // === Deterministic Automation Hooks on window (REQUIRED for Automated QA) ===
  window.__setDioramaState = (opts: DioramaStateOptions = {}) => {
    if (opts.weather && WEATHER_ORDER.includes(opts.weather)) {
      currentWeather = opts.weather;
      applyWeatherLighting(currentWeather);
    }
    if (typeof opts.hudHidden === 'boolean') {
      hudHidden = opts.hudHidden;
    }
    if (typeof opts.time === 'number' && Number.isFinite(opts.time)) {
      simTime = opts.time;
    }
    if (opts.view) {
      transitionToView(opts.view, true);
    }
    if (typeof opts.exploded === 'boolean') {
      exploded = opts.exploded;
      targetExplode = exploded ? 1.0 : 0.0;
      explodeProgress = targetExplode;
      if (exploded && !opts.view) {
        currentView = 'explode';
      }
    }
    if (typeof opts.explodeProgress === 'number' && Number.isFinite(opts.explodeProgress)) {
      explodeProgress = THREE.MathUtils.clamp(opts.explodeProgress, 0, 1);
      targetExplode = explodeProgress;
      exploded = explodeProgress > 0.5;
    }
    if (typeof opts.ignite === 'boolean') {
      if (opts.ignite) {
        triggerIgnition(true);
      } else {
        igniteActive = false;
        igniteTimer = 0;
      }
    }
    if (typeof opts.autoOrbit === 'boolean') {
      autoOrbit = opts.autoOrbit;
    }

    syncHud();
    stepAndRender(0);
  };

  window.__advanceSimulation = (dt: number) => {
    const safeDt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    stepAndRender(safeDt);
  };

  window.__setCameraPose = (
    pos: [number, number, number],
    target: [number, number, number]
  ) => {
    autoOrbit = false;
    camTransitioning = false;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    camera.updateProjectionMatrix();
    controls.update();
    stepAndRender(0);
  };

  window.__getDioramaMetrics = (): DioramaMetrics => {
    const val = hud.validateCallouts();
    return {
      fps: Math.round(smoothedFps * 10) / 10,
      triangles: sceneTriangles,
      drawCalls: sceneDrawCalls,
      weather: currentWeather,
      view: currentView,
      exploded,
      explodeProgress: Math.round(explodeProgress * 1000) / 1000,
      calloutCount: val.calloutCount,
      calloutOverlaps: val.calloutOverlaps,
      calloutOutOfBounds: val.calloutOutOfBounds,
    };
  };

  // === Initial Sync & Animation Loop ===
  applyWeatherLighting(currentWeather);
  syncHud();
  stepAndRender(0);

  const animate = (now: number) => {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastWallNow) / 1000, 0.1);
    lastWallNow = now;
    if (dt > 0.0005) {
      const instFps = 1 / dt;
      smoothedFps = smoothedFps * 0.9 + Math.min(instFps, 144) * 0.1;
    }
    stepAndRender(dt);
  };
  requestAnimationFrame(animate);
}

init();
