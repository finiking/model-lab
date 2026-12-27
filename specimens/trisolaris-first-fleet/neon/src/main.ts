import './style.css';
import * as THREE from 'three';
import { createDeepSpaceAudioEngine } from './audio';
import { createCameraController } from './camera';
import { createCosmicEnvironmentSystem } from './environment';
import { createFleetSystem } from './fleet';
import { createHudController } from './hud';
import { createPostProcessing } from './postprocessing';
import { createMaterialTextureBundle } from './textures';
import type {
  CameraViewId,
  DioramaMetrics,
  DioramaStateOptions,
  SimulationState,
  VoyagePhase,
} from './types';

function targetPhaseWeights(phase: VoyagePhase) {
  return {
    dust: phase === 'dust' ? 1 : 0,
    voidPhase: phase === 'void' ? 1 : 0,
    braking: phase === 'braking' ? 1 : 0,
  };
}

function bootstrap(): void {
  const canvas = document.getElementById('viewport') as HTMLCanvasElement;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // Chrome Metal ANGLE safe
  renderer.info.autoReset = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#010206');

  // Procedural Canvas2D PBR textures + high-contrast HDR cosmic PMREM environment map
  const textures = createMaterialTextureBundle(renderer);
  scene.environment = textures.envMap;

  // =========================================================================
  // HIGH-CONTRAST SPACE CINEMATOGRAPHY LIGHTING RIG
  // =========================================================================
  // 1. Crisp distant starlight key DirectionalLight (high sculptural raking angle — avoids flat specular blowout!)
  const keyLight = new THREE.DirectionalLight('#fff0d6', 2.75);
  keyLight.position.set(-85, 225, -210);
  keyLight.target.position.set(0, 0, -24);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 90;
  keyLight.shadow.camera.far = 560;
  keyLight.shadow.camera.left = -115;
  keyLight.shadow.camera.right = 115;
  keyLight.shadow.camera.top = 115;
  keyLight.shadow.camera.bottom = -115;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.045;
  scene.add(keyLight, keyLight.target);

  // 2. Cool dusty nebula rim light ensuring razor-sharp obsidian silhouette separation against deep space
  const rimLight = new THREE.DirectionalLight('#78baff', 1.95);
  rimLight.position.set(195, -72, 215);
  scene.add(rimLight);

  // 3. Secondary upper-aft grazing light so overhead Wake View (4) catches crisp specular ridges on all 1,043 hulls
  const topRimLight = new THREE.DirectionalLight('#a6d0ff', 1.1);
  topRimLight.position.set(70, 180, 165);
  scene.add(topRimLight);

  // 4. Subtle cosmic bounce hemisphere fill (modulated across Dust / Void / Braking)
  const hemiLight = new THREE.HemisphereLight('#466898', '#141c2c', 0.62);
  scene.add(hemiLight);

  // =========================================================================
  // CORE SYSTEMS: CAMERA, COSMIC ENVIRONMENT, 1,047-SHIP FLEET, POST-PROCESSING, AUDIO
  // =========================================================================
  const camCtrl = createCameraController(renderer.domElement);
  const environment = createCosmicEnvironmentSystem();
  const fleet = createFleetSystem(textures);

  scene.add(environment.group);
  scene.add(fleet.group);

  const post = createPostProcessing(renderer, scene, camCtrl.camera);
  const audio = createDeepSpaceAudioEngine();

  // Simulation state
  const state: SimulationState = {
    time: 0,
    view: 'hero',
    weather: 'dust',
    speedBoost: false,
    speedMultiplier: 1.0,
    hudHidden: false,
    autoOrbit: true,
    phaseWeights: targetPhaseWeights('dust'),
  };

  const hud = createHudController({
    onSelectView: (view: CameraViewId) => {
      state.view = view;
      camCtrl.setView(view, false);
      hud.sync(state, audio.isEnabled(), fleet.shipCount);
    },
    onSelectPhase: (phase: VoyagePhase) => {
      state.weather = phase;
      hud.sync(state, audio.isEnabled(), fleet.shipCount);
    },
    onToggleSpeed: () => {
      state.speedBoost = !state.speedBoost;
      hud.sync(state, audio.isEnabled(), fleet.shipCount);
    },
    onToggleAudio: () => {
      const active = audio.toggle();
      hud.sync(state, active, fleet.shipCount);
      return active;
    },
    onToggleHudHidden: () => {
      state.hudHidden = !state.hudHidden;
      hud.sync(state, audio.isEnabled(), fleet.shipCount);
    },
  });

  hud.sync(state, false, fleet.shipCount);

  const updateLightingForPhase = () => {
    const { dust, voidPhase, braking } = state.phaseWeights;
    keyLight.intensity = 2.65 + voidPhase * 0.48 + braking * 0.12;
    rimLight.color.setRGB(
      0.48 + braking * 0.34 - voidPhase * 0.06,
      0.74 - braking * 0.2,
      1.0,
    );
    rimLight.intensity = 1.6 + dust * 0.35 + braking * 0.92;
    hemiLight.intensity = 0.4 + dust * 0.24 + braking * 0.26;
    hemiLight.color.setRGB(
      0.28 + braking * 0.26,
      0.42 - braking * 0.1,
      0.62 + braking * 0.26,
    );
  };

  const stepAndRender = (dt: number, snapTransitions = false) => {
    const safeDt = Math.max(0, Math.min(dt, 0.5));
    state.time += safeDt;

    // Smoothly blend voyage phase weights & speed multiplier (or snap immediately for deterministic hooks)
    const targetW = targetPhaseWeights(state.weather);
    const targetSpeed = state.speedBoost ? 4.0 : 1.0;

    if (snapTransitions) {
      state.phaseWeights.dust = targetW.dust;
      state.phaseWeights.voidPhase = targetW.voidPhase;
      state.phaseWeights.braking = targetW.braking;
      state.speedMultiplier = targetSpeed;
    } else {
      const k = 1 - Math.exp(-safeDt * 2.8);
      state.phaseWeights.dust += (targetW.dust - state.phaseWeights.dust) * k;
      state.phaseWeights.voidPhase += (targetW.voidPhase - state.phaseWeights.voidPhase) * k;
      state.phaseWeights.braking += (targetW.braking - state.phaseWeights.braking) * k;
      state.speedMultiplier += (targetSpeed - state.speedMultiplier) * (1 - Math.exp(-safeDt * 3.5));
    }

    updateLightingForPhase();
    camCtrl.update(safeDt, state.time);
    environment.update(state, camCtrl.camera, safeDt);
    fleet.update(state);
    post.update(state.time, state.phaseWeights.braking, state.speedMultiplier);
    audio.update(state);

    renderer.info.reset();
    post.composer.render();
  };

  // =========================================================================
  // DETERMINISTIC AUTOMATION HOOKS ON `window`
  // =========================================================================
  let smoothedFps = 60;
  let lastNow = performance.now();

  window.__setDioramaState = (opts: DioramaStateOptions) => {
    if (!opts) return;
    if (opts.view) {
      state.view = opts.view;
      camCtrl.setView(opts.view, true);
    }
    if (opts.weather) {
      state.weather = opts.weather;
    }
    if (typeof opts.speedBoost === 'boolean') {
      state.speedBoost = opts.speedBoost;
    }
    if (typeof opts.hudHidden === 'boolean') {
      state.hudHidden = opts.hudHidden;
    }
    if (typeof opts.time === 'number' && Number.isFinite(opts.time)) {
      state.time = opts.time;
    }
    if (typeof opts.autoOrbit === 'boolean') {
      state.autoOrbit = opts.autoOrbit;
      camCtrl.setAutoOrbit(opts.autoOrbit);
    }

    hud.sync(state, audio.isEnabled(), fleet.shipCount, true);
    stepAndRender(0, true);
  };

  window.__advanceSimulation = (dt: number) => {
    const safeDt = Number.isFinite(dt) ? Math.max(0, dt) : 0.016;
    stepAndRender(safeDt, false);
  };

  window.__setCameraPose = (
    pos: [number, number, number],
    target: [number, number, number],
  ) => {
    camCtrl.setPose(pos, target);
    stepAndRender(0, false);
  };

  window.__getDioramaMetrics = (): DioramaMetrics => ({
    fps: Math.round(smoothedFps * 10) / 10,
    triangles: renderer.info.render.triangles,
    drawCalls: renderer.info.render.calls,
    weather: state.weather,
    view: state.view,
    shipCount: fleet.shipCount,
  });

  // Resize handler
  const onResize = () => {
    const w = Math.max(window.innerWidth, 1);
    const h = Math.max(window.innerHeight, 1);
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    camCtrl.resize(w, h);
    post.resize(w, h, pr);
  };
  window.addEventListener('resize', onResize);

  // Initial synchronous render so frame 0 is immediately crisp
  stepAndRender(0.016, true);

  // Continuous cinema RAF loop
  let rafId = 0;
  const animate = (now: number) => {
    rafId = requestAnimationFrame(animate);
    const elapsedMs = now - lastNow;
    lastNow = now;
    if (elapsedMs > 0.1 && elapsedMs < 500) {
      const instFps = 1000 / elapsedMs;
      smoothedFps = smoothedFps * 0.9 + instFps * 0.1;
    }
    const dt = Math.min(Math.max(elapsedMs / 1000, 0.001), 0.05);
    stepAndRender(dt, false);
  };
  rafId = requestAnimationFrame(animate);

  window.addEventListener('beforeunload', () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    hud.dispose();
    audio.dispose();
    post.dispose();
    camCtrl.dispose();
    fleet.dispose();
    environment.dispose();
    textures.dispose();
    renderer.dispose();
  });
}

bootstrap();
