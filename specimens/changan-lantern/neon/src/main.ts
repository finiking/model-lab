import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { createTextureBundle } from './textures';
import type { SharedTangMaterials } from './geometry/tangRoof';
import { buildTierTop } from './geometry/tierTop';
import { buildTierMid } from './geometry/tierMid';
import { buildTierSub } from './geometry/tierSub';
import { createEnvironment } from './environment';
import { createHud } from './hud';
import { ChanganAudioEngine } from './audio';
import type { DioramaMetrics, DioramaStatePatch, ViewMode, WeatherMode } from './types';

interface CameraPreset {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<ViewMode, CameraPreset> = {
  // 1. Hero: Grand 3/4 Museum View showing Armillary Sphere + Lantern Tower + Arch Bridge & Boats + Subterranean Waterwheel Vault cleanly above bottom dock
  hero: {
    pos: new THREE.Vector3(28.5, 11.4, 42.8),
    target: new THREE.Vector3(0.0, 2.35, 0.2),
  },
  // 2. Detail: Cinematic Canal-Level Close-up straight down Qujiang Canal framing painted pleasure boats gliding under stone arch bridge, lotus lanterns, market pavilions & Giant Lantern Tower soaring above
  detail: {
    pos: new THREE.Vector3(-8.4, 2.35, 6.25),
    target: new THREE.Vector3(0.6, 1.95, 3.95),
  },
  // 4. Explode: Clean 3-Tier Hydraulic CAD Separation centered cleanly between Left & Right callout columns & above bottom dock
  explode: {
    pos: new THREE.Vector3(36.8, 13.6, 52.8),
    target: new THREE.Vector3(0.0, 2.65, 0.0),
  },
};

const WEATHER_ORDER: WeatherMode[] = ['lantern', 'day', 'snow'];

function main() {
  const appRoot = document.getElementById('app')!;
  const canvasHost = document.createElement('div');
  canvasHost.id = 'canvas-host';
  appRoot.appendChild(canvasHost);

  // =========================================================================
  // RENDERER & MSAA HALF-FLOAT COMPOSER (100% Chrome Metal Safe, ZERO transmission > 0)
  // =========================================================================
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;
  canvasHost.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.25, 320);
  camera.position.copy(CAMERA_PRESETS.hero.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.minDistance = 7;
  controls.maxDistance = 95;
  controls.maxPolarAngle = Math.PI * 0.56;
  controls.target.copy(CAMERA_PRESETS.hero.target);
  controls.update();

  // Selective Bloom Post-Processing (strictly threshold >= 0.94 so silk & snow NEVER wash out!)
  const renderTarget = new THREE.WebGLRenderTarget(
    Math.max(1, Math.floor(window.innerWidth * renderer.getPixelRatio())),
    Math.max(1, Math.floor(window.innerHeight * renderer.getPixelRatio())),
    {
      type: THREE.HalfFloatType,
      samples: 4,
    }
  );
  const composer = new EffectComposer(renderer, renderTarget);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.32, // Controlled soft lantern halo strength
    0.42, // Crisp radius
    0.94  // Threshold >= 0.90 so oiled-silk panels & snow stay razor-crisp!
  );
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  // =========================================================================
  // PROCEDURAL TEXTURES & SHARED HIGH-TANG MATERIALS
  // =========================================================================
  const textures = createTextureBundle();

  const sharedMats: SharedTangMaterials = {
    crimsonWood: new THREE.MeshStandardMaterial({
      map: textures.crimsonTimberMap,
      color: new THREE.Color('#a62a20'),
      roughness: 0.48,
      metalness: 0.08,
    }),
    darkTimber: new THREE.MeshStandardMaterial({
      map: textures.darkWoodMap,
      color: new THREE.Color('#472c1d'),
      roughness: 0.72,
      metalness: 0.06,
    }),
    goldBronze: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e2b354'),
      metalness: 0.88,
      roughness: 0.24,
    }),
    darkTile: new THREE.MeshStandardMaterial({
      map: textures.ceramicTileMap,
      color: new THREE.Color('#34494e'),
      roughness: 0.44,
      metalness: 0.18,
    }),
    eavePlaster: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d8cec0'),
      roughness: 0.82,
    }),
    // Soft pearl-blue snow (albedo capped strictly <= 0.80, emissive=0 -> ZERO snow bloom whiteout!)
    snowMat: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#c8d5e4'),
      roughness: 0.84,
      metalness: 0.02,
    }),
    // Crimson & Amber hanging palace silk lanterns (carefully capped luminance!)
    lanternSilkRed: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#c83422'),
      emissive: new THREE.Color('#e04824'),
      emissiveIntensity: 0.85,
      roughness: 0.55,
    }),
    lanternSilkAmber: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e89c3e'),
      emissive: new THREE.Color('#ef9632'),
      emissiveIntensity: 0.82,
      roughness: 0.52,
    }),
  };

  // =========================================================================
  // ASSEMBLE THREE VERTICAL TIERS + ENVIRONMENT
  // =========================================================================
  const env = createEnvironment(scene, textures);
  const tierTop = buildTierTop(textures, sharedMats);
  const tierMid = buildTierMid(textures, sharedMats);
  const tierSub = buildTierSub(textures, sharedMats);

  scene.add(tierSub.group);
  scene.add(tierMid.group);
  scene.add(tierTop.group);

  const allSnowMeshes: THREE.Mesh[] = [...tierTop.snowMeshes, ...tierMid.snowMeshes];

  // =========================================================================
  // INTERACTIVE STATE, AUDIO & HUD
  // =========================================================================
  let currentView: ViewMode = 'hero';
  let currentWeather: WeatherMode = 'lantern';
  let exploded = false;
  let festival = false;
  let autoOrbit = false;

  let explodeT = 0;
  let festivalT = 0;
  let simTime = 0;
  let wheelAngle = 0;
  let shaftAngle = 0;
  let customCamActive = false;

  const camDesiredPos = CAMERA_PRESETS.hero.pos.clone();
  const camDesiredTarget = CAMERA_PRESETS.hero.target.clone();
  let cameraTransitionActive = false;

  const audio = new ChanganAudioEngine();

  function syncSnowAndBloom() {
    const isSnow = currentWeather === 'snow';
    for (const m of allSnowMeshes) m.visible = isSnow;

    const dayScale = currentWeather === 'day' ? 0.22 : isSnow ? 0.88 : 1.0;
    const surgeBoost = 1 + festivalT * 0.14;
    sharedMats.lanternSilkRed.emissiveIntensity = 0.86 * dayScale * surgeBoost;
    sharedMats.lanternSilkAmber.emissiveIntensity = 0.82 * dayScale * surgeBoost;

    if (currentWeather === 'lantern') {
      bloomPass.threshold = 0.94;
      bloomPass.strength = 0.34 + festivalT * 0.08;
      bloomPass.radius = 0.42;
      renderer.toneMappingExposure = 1.04;
    } else if (currentWeather === 'day') {
      bloomPass.threshold = 1.08;
      bloomPass.strength = 0.14;
      bloomPass.radius = 0.30;
      renderer.toneMappingExposure = 0.98;
    } else {
      // Auspicious Imperial Snow: strict bloom guard -> ZERO snow whiteout!
      bloomPass.threshold = 0.98;
      bloomPass.strength = 0.24;
      bloomPass.radius = 0.36;
      renderer.toneMappingExposure = 0.99;
    }
  }

  function applyView(view: ViewMode, snapImmediately = false) {
    currentView = view;
    exploded = view === 'explode';
    customCamActive = false;
    const preset = CAMERA_PRESETS[view];
    camDesiredPos.copy(preset.pos);
    camDesiredTarget.copy(preset.target);

    if (snapImmediately) {
      camera.position.copy(preset.pos);
      controls.target.copy(preset.target);
      controls.update();
      cameraTransitionActive = false;
      explodeT = exploded ? 1 : 0;
    } else {
      cameraTransitionActive = true;
    }
    hud.setState(currentView, currentWeather, festival, audio.enabled);
  }

  function applyWeatherState(weather: WeatherMode) {
    currentWeather = weather;
    env.applyWeather(currentWeather, festivalT);
    syncSnowAndBloom();
    hud.setState(currentView, currentWeather, festival, audio.enabled);
  }

  function toggleFestival(force?: boolean) {
    festival = typeof force === 'boolean' ? force : !festival;
    audio.setFestival(festival);
    hud.setState(currentView, currentWeather, festival, audio.enabled);
  }

  const hud = createHud(appRoot, {
    onSelectView: (v) => applyView(v, false),
    onSelectWeather: (w) => applyWeatherState(w),
    onToggleFestival: () => toggleFestival(),
    onToggleAudio: () => {
      audio.toggle();
      hud.setState(currentView, currentWeather, festival, audio.enabled);
    },
  });

  // Cancel scripted camera lerp if user starts orbiting manually
  controls.addEventListener('start', () => {
    cameraTransitionActive = false;
    customCamActive = false;
  });

  // Keyboard shortcuts (`1`, `2`, `3`, `4`, `Space`, `M`)
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === 'Digit1') applyView('hero', false);
    else if (e.code === 'Digit2') applyView('detail', false);
    else if (e.code === 'Digit3') {
      const next = WEATHER_ORDER[(WEATHER_ORDER.indexOf(currentWeather) + 1) % WEATHER_ORDER.length];
      applyWeatherState(next);
    } else if (e.code === 'Digit4') applyView(exploded ? 'hero' : 'explode', false);
    else if (e.code === 'Space') {
      e.preventDefault();
      toggleFestival();
    } else if (e.code === 'KeyM') {
      audio.toggle();
      hud.setState(currentView, currentWeather, festival, audio.enabled);
    }
  });

  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  });

  // =========================================================================
  // DETERMINISTIC SIMULATION STEP
  // =========================================================================
  let lastLanternsAloft = 140;
  let fpsAvg = 60;
  let lastRafTs = performance.now();

  function stepSimulation(dt: number, snapTransitions = false) {
    const clampedDt = Math.max(0, Math.min(dt, 0.25));
    simTime += clampedDt;

    // Smooth Explode & Festival blending
    const targetExplode = exploded ? 1 : 0;
    const targetFestival = festival ? 1 : 0;
    if (snapTransitions) {
      explodeT = targetExplode;
      festivalT = targetFestival;
    } else {
      const rate = Math.min(1, clampedDt * 4.5);
      explodeT = THREE.MathUtils.lerp(explodeT, targetExplode, rate);
      festivalT = THREE.MathUtils.lerp(festivalT, targetFestival, rate);
    }

    // Apply smooth 3-tier vertical Explode separation along golden CAD axes
    const ease = explodeT * explodeT * (3 - 2 * explodeT);
    tierTop.group.position.y = ease * 4.75;
    tierMid.group.position.y = ease * 0.35;
    tierSub.group.position.y = -ease * 4.85;

    // Advance mechanically coupled hydraulic shaft & waterwheel!
    const speedMult = 1.0 + festivalT * 1.45;
    const wheelOmega = -0.58 * speedMult; // Clockwise viewed from +Z
    wheelAngle += wheelOmega * clampedDt;
    // Gear train ratio: 24/16 * 16/18 * 14/14 = 24/18 = 4/3
    shaftAngle = -wheelAngle * (24 / 18);

    // Update all 3 vertical tiers + environment
    lastLanternsAloft = tierTop.update(simTime, clampedDt, shaftAngle, currentWeather, festivalT);
    tierMid.update(simTime, clampedDt, shaftAngle, currentWeather, festivalT);
    tierSub.update(simTime, clampedDt, wheelAngle, shaftAngle, currentWeather, festivalT);
    env.applyWeather(currentWeather, festivalT);
    env.update(simTime, clampedDt, currentWeather, festivalT, explodeT);
    syncSnowAndBloom();

    // Camera animation or gentle optional auto-orbit
    if (cameraTransitionActive && !customCamActive) {
      const k = Math.min(1, clampedDt * 4.8);
      camera.position.lerp(camDesiredPos, k);
      controls.target.lerp(camDesiredTarget, k);
      if (
        camera.position.distanceTo(camDesiredPos) < 0.04 &&
        controls.target.distanceTo(camDesiredTarget) < 0.04
      ) {
        cameraTransitionActive = false;
      }
    } else if (autoOrbit && !customCamActive) {
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), clampedDt * 0.14);
      camera.position.copy(controls.target).add(offset);
    }

    controls.update();
    scene.updateMatrixWorld(true);

    // Update CAD callouts & museum telemetry
    hud.updateCallouts(explodeT > 0.55, camera, {
      top: tierTop.group,
      mid: tierMid.group,
      sub: tierSub.group,
    });

    const armillaryRpm = (Math.abs(wheelOmega) * (24 / 18) * 0.62 * 60) / (Math.PI * 2);
    const waterFlow = 1.84 * speedMult;
    hud.updateTelemetry({
      armillaryRpm,
      waterFlow,
      lanternsAloft: lastLanternsAloft,
    });

    renderer.info.reset();
    composer.render();
  }

  // Initial Hero State Setup
  applyWeatherState('lantern');
  applyView('hero', true);
  stepSimulation(0.016, true);

  // =========================================================================
  // REQUIRED DETERMINISTIC AUTOMATION HOOKS ON window
  // =========================================================================
  window.__setDioramaState = (opts: DioramaStatePatch) => {
    if (typeof opts.time === 'number') {
      simTime = opts.time;
    }
    if (typeof opts.autoOrbit === 'boolean') {
      autoOrbit = opts.autoOrbit;
    }
    if (opts.weather) {
      currentWeather = opts.weather;
    }
    if (typeof opts.festival === 'boolean') {
      festival = opts.festival;
      festivalT = festival ? 1 : 0;
      audio.setFestival(festival);
    }
    if (opts.view) {
      applyView(opts.view, true);
    }
    if (typeof opts.exploded === 'boolean') {
      exploded = opts.exploded;
      explodeT = exploded ? 1 : 0;
      if (exploded && !opts.view) {
        applyView('explode', true);
      } else if (!exploded && currentView === 'explode' && !opts.view) {
        applyView('hero', true);
      }
    }
    applyWeatherState(currentWeather);
    stepSimulation(0.0, true);
  };

  window.__advanceSimulation = (dt: number) => {
    stepSimulation(dt, false);
  };

  window.__setCameraPose = (pos: [number, number, number], target: [number, number, number]) => {
    customCamActive = true;
    cameraTransitionActive = false;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    controls.update();
    scene.updateMatrixWorld(true);
    hud.updateCallouts(explodeT > 0.55, camera, {
      top: tierTop.group,
      mid: tierMid.group,
      sub: tierSub.group,
    });
    renderer.info.reset();
    renderer.info.reset();
    composer.render();
  };

  window.__getDioramaMetrics = (): DioramaMetrics => {
    const callout = hud.measureCalloutGeometry();
    return {
      fps: Number(fpsAvg.toFixed(1)),
      triangles: renderer.info.render.triangles,
      drawCalls: renderer.info.render.calls,
      weather: currentWeather,
      view: currentView,
      exploded,
      festival,
      calloutCount: callout.calloutCount,
      calloutOverlaps: callout.calloutOverlaps,
      calloutOutOfBounds: callout.calloutOutOfBounds,
    };
  };

  // Main Animation Loop
  function animate(now: number) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastRafTs) / 1000));
    lastRafTs = now;
    const instFps = 1 / dt;
    fpsAvg = fpsAvg * 0.9 + instFps * 0.1;
    stepSimulation(dt, false);
  }
  requestAnimationFrame(animate);
}

main();
