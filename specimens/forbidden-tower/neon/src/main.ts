import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import type { CameraPreset, DioramaMetrics, DioramaStateOptions, ViewMode, WeatherMode } from './types';
import { createProceduralTextures } from './textures';
import { createEnvironmentRig } from './environment';
import { buildForbiddenCornerTower } from './towerBuilder';
import { createWeatherSystem } from './weather';
import { PalaceSoundscape } from './audio';
import { MuseumHud } from './hud';

declare global {
  interface Window {
    __setDioramaState: (opts: DioramaStateOptions) => void;
    __advanceSimulation: (dt: number) => void;
    __setCameraPose: (pos: [number, number, number], target: [number, number, number]) => void;
    __getDioramaMetrics: () => DioramaMetrics;
  }
}

const CAMERA_PRESETS: Record<ViewMode, CameraPreset> = {
  // 1 角楼全景 — Majestic 3/4 museum framing with full tower, marble bastion & moat reflections cleanly above bottom dock
  hero: {
    position: [21.6, 11.8, 22.4],
    target: [0.85, 2.75, 0.85],
    fov: 37,
  },
  // 2 斗拱飞檐特写 — Intimate upward-angled close-up of golden eaves, ridge beasts, 和玺彩画, 斗拱 & lanterns
  detail: {
    position: [6.75, 4.3, 7.15],
    target: [1.1, 6.42, 1.1],
    fov: 39,
  },
  // 4 榫卯爆炸拆解 — Centered full-height architectural CAD framing cleanly inside the 4L+4R callout corridor above dock
  explode: {
    position: [33.4, 17.6, 35.6],
    target: [0.35, 8.25, 0.35],
    fov: 38,
  },
};

const WEATHER_ORDER: WeatherMode[] = ['snow', 'sunset', 'rain'];

function bootstrap(): void {
  const appEl = document.getElementById('app');
  if (!appEl) throw new Error('#app mount missing');

  // =========================================================================
  // 1. RENDERER & CHROME METAL-SAFE SELECTIVE BLOOM COMPOSER
  // =========================================================================
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  appEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    CAMERA_PRESETS.hero.fov,
    window.innerWidth / window.innerHeight,
    0.2,
    240
  );
  camera.position.set(...CAMERA_PRESETS.hero.position);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.minPolarAngle = 0.12;
  controls.minDistance = 5.0;
  controls.maxDistance = 68.0;
  controls.target.set(...CAMERA_PRESETS.hero.target);
  controls.update();

  // MSAA HalfFloat RenderTarget + Selective Bloom (threshold = 0.96 >= 0.90, ZERO whiteout!)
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

  // Capture authentic scene triangles & draw calls right after RenderPass (before post-processing quads reset info)
  let lastSceneTriangles = 0;
  let lastSceneDrawCalls = 0;
  const origRenderPassRender = renderPass.render.bind(renderPass);
  renderPass.render = (r, writeBuffer, readBuffer, deltaTime, maskActive) => {
    origRenderPassRender(r, writeBuffer, readBuffer, deltaTime, maskActive);
    lastSceneTriangles = r.info.render.triangles;
    lastSceneDrawCalls = r.info.render.calls;
  };
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.24, // refined subtle warm halo ONLY on glowing lanterns & bright gilded glints
    0.38,
    0.96  // strictly >= 0.90 — zero snow, marble, or ridge whiteout!
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // =========================================================================
  // 2. PROCEDURAL TEXTURES, ENVIRONMENT, CORNER TOWER & WEATHER
  // =========================================================================
  const textures = createProceduralTextures();
  const envRig = createEnvironmentRig(scene, renderer);
  const tower = buildForbiddenCornerTower(textures, envRig.moatMaterial);
  scene.add(tower.root);

  const weatherSys = createWeatherSystem(textures.particleSprite);
  scene.add(weatherSys.group);

  const audio = new PalaceSoundscape();

  // =========================================================================
  // 3. STATE MANAGEMENT & SMOOTH CAMERA / EXPLODE TRANSITIONS
  // =========================================================================
  let currentView: ViewMode = 'hero';
  let currentWeather: WeatherMode = 'snow';
  let explodeProgress = 0;
  let targetExplode = 0;
  let animateCycle = false;
  let cyclePhase = 0;
  let autoOrbit = false;
  let simTime = 0;
  let smoothedFps = 60;

  let cameraTransitionActive = false;
  const camTargetPos = new THREE.Vector3(...CAMERA_PRESETS.hero.position);
  const camTargetLook = new THREE.Vector3(...CAMERA_PRESETS.hero.target);
  let camTargetFov = CAMERA_PRESETS.hero.fov;

  // Cancel smooth camera lerp when user manually drags OrbitControls
  controls.addEventListener('start', () => {
    cameraTransitionActive = false;
  });

  const applyWeather = (mode: WeatherMode) => {
    currentWeather = mode;
    envRig.applyClimate(mode, renderer);
    tower.applyClimateMaterials(mode);
    weatherSys.applyClimate(mode);
    audio.setWeather(mode);
    bloomPass.strength = mode === 'rain' ? 0.31 : mode === 'snow' ? 0.24 : 0.22;
  };

  const selectView = (view: ViewMode, instant = false) => {
    currentView = view;
    const preset = CAMERA_PRESETS[view];
    camTargetPos.set(...preset.position);
    camTargetLook.set(...preset.target);
    camTargetFov = preset.fov;

    if (view === 'explode') {
      targetExplode = 1.0;
    } else if (!animateCycle) {
      targetExplode = 0.0;
    }

    if (instant) {
      camera.position.copy(camTargetPos);
      controls.target.copy(camTargetLook);
      camera.fov = camTargetFov;
      camera.updateProjectionMatrix();
      controls.update();
      cameraTransitionActive = false;
    } else {
      cameraTransitionActive = true;
    }
  };

  const toggleCycle = () => {
    animateCycle = !animateCycle;
    if (animateCycle) {
      cyclePhase = explodeProgress > 0.5 ? Math.PI : 0;
      if (currentView !== 'explode') {
        selectView('explode', false);
      }
    } else {
      targetExplode = currentView === 'explode' ? 1.0 : 0.0;
    }
  };

  const hud = new MuseumHud(appEl, tower.callouts, tower.assemblyCount, {
    onSelectView: (v) => {
      animateCycle = false;
      selectView(v, false);
    },
    onSelectWeather: (w) => {
      applyWeather(w);
    },
    onToggleCycle: () => toggleCycle(),
    onToggleAudio: () => {
      audio.toggle();
    },
  });

  // Initial hero snow state
  applyWeather('snow');
  tower.updateExplode(0);
  hud.syncState(currentView, currentWeather, explodeProgress, animateCycle, audio.isEnabled());

  // =========================================================================
  // 4. KEYBOARD SHORTCUTS (1, 2, 3, 4, Space, M)
  // =========================================================================
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Digit1') {
      animateCycle = false;
      selectView('hero', false);
    } else if (e.code === 'Digit2') {
      animateCycle = false;
      selectView('detail', false);
    } else if (e.code === 'Digit3') {
      const nextIdx = (WEATHER_ORDER.indexOf(currentWeather) + 1) % WEATHER_ORDER.length;
      applyWeather(WEATHER_ORDER[nextIdx]);
    } else if (e.code === 'Digit4') {
      animateCycle = false;
      selectView(currentView === 'explode' && targetExplode > 0.5 ? 'hero' : 'explode', false);
    } else if (e.code === 'Space') {
      e.preventDefault();
      toggleCycle();
    } else if (e.code === 'KeyM') {
      audio.toggle();
    }
  });

  // =========================================================================
  // 5. SIMULATION STEP & RENDER
  // =========================================================================
  const stepAndRender = (dt: number) => {
    const clampedDt = Math.min(Math.max(dt, 0), 0.1);
    simTime += clampedDt;

    // Animated explode <-> magnetic mortise-and-tenon snap assembly cycle
    if (animateCycle) {
      cyclePhase += clampedDt * 0.68;
      // Dwell briefly at 0% (assembled) and 100% (exploded) like museum CAD demo
      const rawWave = 0.5 - 0.5 * Math.cos(cyclePhase);
      explodeProgress = THREE.MathUtils.clamp((rawWave - 0.08) / 0.84, 0, 1);
    } else {
      const diff = targetExplode - explodeProgress;
      if (Math.abs(diff) > 0.0005) {
        explodeProgress += diff * Math.min(1, clampedDt * 4.8);
      } else {
        explodeProgress = targetExplode;
      }
    }

    tower.updateExplode(explodeProgress);
    tower.updateAnimation(simTime, currentWeather);
    envRig.updateUniforms(simTime, currentWeather, explodeProgress);
    weatherSys.update(simTime, clampedDt, currentWeather);
    audio.notifyExplodeProgress(explodeProgress);

    // Smooth camera preset transition
    if (cameraTransitionActive) {
      const lerpFactor = Math.min(1, clampedDt * 4.4);
      camera.position.lerp(camTargetPos, lerpFactor);
      controls.target.lerp(camTargetLook, lerpFactor);
      camera.fov = THREE.MathUtils.lerp(camera.fov, camTargetFov, lerpFactor);
      camera.updateProjectionMatrix();

      if (
        camera.position.distanceToSquared(camTargetPos) < 0.002 &&
        controls.target.distanceToSquared(camTargetLook) < 0.002
      ) {
        camera.position.copy(camTargetPos);
        controls.target.copy(camTargetLook);
        camera.fov = camTargetFov;
        camera.updateProjectionMatrix();
        cameraTransitionActive = false;
      }
    }

    if (autoOrbit) {
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.65;
    } else {
      controls.autoRotate = false;
    }

    controls.update();
    composer.render();

    hud.syncState(currentView, currentWeather, explodeProgress, animateCycle, audio.isEnabled());
    hud.updateCalloutLeaders(camera, tower.layerGroups);
  };

  // =========================================================================
  // 6. DETERMINISTIC AUTOMATION HOOKS ON WINDOW (REQUIRED)
  // =========================================================================
  window.__setDioramaState = (opts: DioramaStateOptions) => {
    if (opts.weather !== undefined) {
      applyWeather(opts.weather);
    }
    if (opts.animateCycle !== undefined) {
      animateCycle = Boolean(opts.animateCycle);
    }
    if (opts.autoOrbit !== undefined) {
      autoOrbit = Boolean(opts.autoOrbit);
    }
    if (opts.view !== undefined) {
      selectView(opts.view, true);
    }
    if (opts.exploded !== undefined) {
      targetExplode = opts.exploded ? 1.0 : 0.0;
      explodeProgress = targetExplode;
    }
    if (opts.explodeProgress !== undefined) {
      targetExplode = THREE.MathUtils.clamp(opts.explodeProgress, 0, 1);
      explodeProgress = targetExplode;
    }
    if (opts.time !== undefined) {
      simTime = opts.time;
    }

    // Apply immediately and render crisp deterministic frame
    tower.updateExplode(explodeProgress);
    tower.updateAnimation(simTime, currentWeather);
    envRig.updateUniforms(simTime, currentWeather, explodeProgress);
    weatherSys.update(simTime, 0, currentWeather);
    controls.update();
    composer.render();
    hud.syncState(currentView, currentWeather, explodeProgress, animateCycle, audio.isEnabled());
    hud.updateCalloutLeaders(camera, tower.layerGroups);
  };

  window.__advanceSimulation = (dt: number) => {
    stepAndRender(dt);
  };

  window.__setCameraPose = (
    pos: [number, number, number],
    target: [number, number, number]
  ) => {
    cameraTransitionActive = false;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    controls.update();
    composer.render();
    hud.updateCalloutLeaders(camera, tower.layerGroups);
  };

  window.__getDioramaMetrics = (): DioramaMetrics => {
    const layout = hud.auditCalloutLayout();
    return {
      fps: Number(smoothedFps.toFixed(1)),
      triangles: lastSceneTriangles,
      drawCalls: lastSceneDrawCalls,
      weather: currentWeather,
      view: currentView,
      exploded: explodeProgress >= 0.5,
      explodeProgress: Number(explodeProgress.toFixed(3)),
      calloutCount: layout.calloutCount,
      calloutOverlaps: layout.calloutOverlaps,
      calloutOutOfBounds: layout.calloutOutOfBounds,
    };
  };

  // =========================================================================
  // 7. RESIZE HANDLER & ANIMATION LOOP
  // =========================================================================
  const onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
    hud.updateCalloutLeaders(camera, tower.layerGroups);
  };
  window.addEventListener('resize', onResize);

  let lastFrameMs = performance.now();
  const loop = (now: number) => {
    const dt = (now - lastFrameMs) / 1000;
    lastFrameMs = now;
    if (dt > 0.001 && dt < 0.25) {
      const instantFps = 1 / dt;
      smoothedFps = smoothedFps * 0.88 + instantFps * 0.12;
    }
    stepAndRender(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

bootstrap();
