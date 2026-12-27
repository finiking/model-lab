import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { createProceduralTextures } from './textures';
import { buildPotalaPalace } from './potala';
import {
  WeatherMode,
  buildPlateauEnvironment,
  createPlateauEnvMap,
} from './environment';
import { PlateauSoundscape } from './audio';
import { MuseumHUD, ViewPreset } from './hud';

interface DioramaStateOpts {
  view?: ViewPreset;
  weather?: WeatherMode;
  exploded?: boolean;
  explodeProgress?: number;
  alpenglow?: boolean;
  time?: number;
  autoOrbit?: boolean;
}

interface DioramaMetrics {
  fps: number;
  triangles: number;
  drawCalls: number;
  weather: WeatherMode;
  view: ViewPreset;
  exploded: boolean;
  explodeProgress: number;
  calloutCount: number;
  calloutOverlaps: number;
  calloutOutOfBounds: number;
}

declare global {
  interface Window {
    __setDioramaState: (opts: DioramaStateOpts) => void;
    __advanceSimulation: (dt: number) => void;
    __setCameraPose: (pos: [number, number, number], target: [number, number, number]) => void;
    __getDioramaMetrics: () => DioramaMetrics;
  }
}

const CAMERA_PRESETS: Record<ViewPreset, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
  hero: {
    pos: new THREE.Vector3(16.0, 17.6, 38.8),
    target: new THREE.Vector3(0.0, 9.8, 0.5),
  },
  detail: {
    pos: new THREE.Vector3(7.6, 16.5, 14.8),
    target: new THREE.Vector3(1.3, 14.9, 0.8),
  },
  explode: {
    pos: new THREE.Vector3(19.5, 24.8, 51.5),
    target: new THREE.Vector3(0.0, 14.4, 0.2),
  },
};

function main() {
  const container = document.getElementById('canvas-container')!;

  // =========================================================================
  // RENDERER & SCENE (Chrome Metal safe: HalfFloatType MSAA EffectComposer)
  // =========================================================================
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#636a84', 0.0046);
  scene.environment = createPlateauEnvMap(renderer);
  scene.environmentIntensity = 0.72;

  const camera = new THREE.PerspectiveCamera(
    37,
    window.innerWidth / window.innerHeight,
    0.2,
    380
  );
  camera.position.copy(CAMERA_PRESETS.hero.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.minDistance = 6.5;
  controls.maxDistance = 88.0;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.target.copy(CAMERA_PRESETS.hero.target);
  controls.update();

  // MSAA HalfFloatType RenderTarget + Selective Bloom (threshold >= 0.92, zero whiteout!)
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

  // Capture exact scene triangles & draw calls right after RenderPass (before Bloom/Output fullscreen quads)
  let sceneTriangles = 0;
  let sceneDrawCalls = 0;
  const origRenderPassRender = renderPass.render.bind(renderPass);
  renderPass.render = (r, writeBuf, readBuf, deltaTime, maskActive) => {
    origRenderPassRender(r, writeBuf, readBuf, deltaTime, maskActive);
    sceneTriangles = r.info.render.triangles;
    sceneDrawCalls = r.info.render.calls;
  };
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.20, // subtle selective bloom strength
    0.42, // soft radius
    0.94  // strict high threshold >= 0.90 so White Palace walls NEVER blow out!
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // =========================================================================
  // LIGHTING RIG (High-altitude Tibetan Plateau sunlight + cool sky fill)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight('#78a4e8', '#4d3a2c', 0.62);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#ffca84', 2.05);
  sunLight.position.set(28, 16, 24);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 4;
  sunLight.shadow.camera.far = 96;
  const d = 24;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.035;
  scene.add(sunLight);

  // Cool plateau atmospheric rim / shadow-side architectural fill
  const rimLight = new THREE.DirectionalLight('#7ea6de', 0.56);
  rimLight.position.set(-24, 18, -18);
  scene.add(rimLight);

  // Dedicated warm night architectural uplight grazing the Red Palace & golden roofs (clear of plinth!)
  const nightUplight = new THREE.SpotLight('#ffae48', 0.0, 46, Math.PI * 0.28, 0.78, 1.3);
  nightUplight.position.set(4.5, 11.8, 17.5);
  nightUplight.target.position.set(0.0, 15.8, 0.0);
  scene.add(nightUplight, nightUplight.target);

  // =========================================================================
  // BUILD PROCEDURAL ASSETS, POTALA PALACE & PLATEAU ENVIRONMENT
  // =========================================================================
  const textures = createProceduralTextures();
  const potala = buildPotalaPalace(textures);
  scene.add(potala.root);

  const envRig = buildPlateauEnvironment(textures);
  scene.add(envRig.group);

  const soundscape = new PlateauSoundscape();

  // =========================================================================
  // APPLICATION STATE
  // =========================================================================
  let currentView: ViewPreset = 'hero';
  let currentWeather: WeatherMode = 'sunrise';
  let targetExplode = 0;
  let explodeProgress = 0;
  let alpenglowActive = false;
  let alpenglowTimer = 0;
  let autoOrbit = false;
  let simTime = 0;

  let cameraTransitioning = false;
  const targetCamPos = CAMERA_PRESETS.hero.pos.clone();
  const targetCamLook = CAMERA_PRESETS.hero.target.clone();

  const sunDirVec = new THREE.Vector3(0.68, 0.25, 0.65).normalize();

  // FPS tracking
  let fpsSmoothed = 60;
  let lastWallMs = performance.now();

  const applyView = (view: ViewPreset, instant = false) => {
    currentView = view;
    hud.setView(view);
    targetExplode = view === 'explode' ? 1 : 0;
    targetCamPos.copy(CAMERA_PRESETS[view].pos);
    targetCamLook.copy(CAMERA_PRESETS[view].target);

    if (instant) {
      explodeProgress = targetExplode;
      potala.setExplodeProgress(explodeProgress);
      camera.position.copy(targetCamPos);
      controls.target.copy(targetCamLook);
      controls.update();
      cameraTransitioning = false;
    } else {
      cameraTransitioning = true;
    }
  };

  const applyWeather = (weather: WeatherMode) => {
    currentWeather = weather;
    hud.setWeather(weather);
  };

  const cycleWeather = () => {
    const order: WeatherMode[] = ['sunrise', 'night', 'snow'];
    const next = order[(order.indexOf(currentWeather) + 1) % order.length];
    applyWeather(next);
  };

  const toggleAlpenglow = () => {
    alpenglowActive = !alpenglowActive;
    if (alpenglowActive) {
      alpenglowTimer = 0;
      if (currentWeather !== 'sunrise') {
        applyWeather('sunrise');
      }
    }
    hud.setAlpenglowActive(alpenglowActive);
  };

  const hud = new MuseumHUD(potala.calloutAnchors, {
    onSelectView: (v) => applyView(v, false),
    onSelectWeather: (w) => applyWeather(w),
    onCycleWeather: () => cycleWeather(),
    onToggleAlpenglow: () => toggleAlpenglow(),
    onToggleAudio: () => soundscape.toggle(),
  });

  // Stop auto-transition if user manually grabs the camera
  controls.addEventListener('start', () => {
    cameraTransitioning = false;
  });

  // =========================================================================
  // LIGHTING & CLIMATE SYNCHRONIZATION
  // =========================================================================
  const updateAtmosphereAndLighting = (dt: number) => {
    let alpenglowBoost = 0;
    let sunAzimuth = 0.68; // golden morning sun grazing southern-eastern facade
    let sunElev = 0.27;

    if (alpenglowActive) {
      alpenglowTimer += dt;
      // Smooth 14-second ceremonial sunrise sweep across the palace
      const phase = (alpenglowTimer % 14.0) / 14.0;
      const sweep = Math.sin(phase * Math.PI);
      alpenglowBoost = sweep;
      sunAzimuth = -0.52 + phase * 1.65;
      sunElev = 0.14 + sweep * 0.24;
    }

    const rHoriz = Math.cos(sunElev);
    sunDirVec.set(
      Math.sin(sunAzimuth) * rHoriz,
      Math.sin(sunElev),
      Math.cos(sunAzimuth) * rHoriz
    ).normalize();

    let snowFactor = 0;
    let nightFactor = 0;
    let windStrength = 1.05 + alpenglowBoost * 0.55;

    if (currentWeather === 'sunrise') {
      sunLight.position.copy(sunDirVec).multiplyScalar(38);
      sunLight.color.set('#ffc578').lerp(new THREE.Color('#ff9d47'), alpenglowBoost * 0.42);
      sunLight.intensity = 1.92 + alpenglowBoost * 0.24;

      hemiLight.color.set('#7aa4e6');
      hemiLight.groundColor.set('#5a4332');
      hemiLight.intensity = 0.62;

      rimLight.color.set('#7fa8e0');
      rimLight.intensity = 0.52;

      nightUplight.intensity = 0.0;
      scene.environmentIntensity = 0.78;
      (scene.fog as THREE.FogExp2).color.set('#7e7386');
      (scene.fog as THREE.FogExp2).density = 0.0044;

      renderer.toneMappingExposure = 1.00;
      bloomPass.threshold = 0.94;
      bloomPass.strength = 0.20;

      potala.prayerFlagUniforms.uSunColor.value.set('#ffd08a');
      potala.prayerFlagUniforms.uAmbientColor.value.set('#6d88b5');
    } else if (currentWeather === 'night') {
      nightFactor = 1.0;
      windStrength = 0.85;
      sunDirVec.set(-0.55, 0.45, -0.65).normalize();
      sunLight.position.copy(sunDirVec).multiplyScalar(38);
      sunLight.color.set('#7c9ed4');
      sunLight.intensity = 0.58;

      hemiLight.color.set('#1f3158');
      hemiLight.groundColor.set('#18131a');
      hemiLight.intensity = 0.42;

      rimLight.color.set('#5c7eb8');
      rimLight.intensity = 0.36;

      // Warm ceremonial architectural lighting highlighting Red Palace & Golden Roofs
      nightUplight.intensity = 9.5;
      scene.environmentIntensity = 0.36;
      (scene.fog as THREE.FogExp2).color.set('#111b30');
      (scene.fog as THREE.FogExp2).density = 0.0046;

      renderer.toneMappingExposure = 1.06;
      bloomPass.threshold = 0.92;
      bloomPass.strength = 0.30;

      potala.prayerFlagUniforms.uSunColor.value.set('#5c78a8');
      potala.prayerFlagUniforms.uAmbientColor.value.set('#2a3652');
    } else {
      // Sacred Himalayan Twilight Snowfall (`雪域飞雪`) — strictly ZERO bloom whiteout!
      snowFactor = 1.0;
      windStrength = 1.38;
      sunDirVec.set(0.55, 0.34, 0.72).normalize();
      sunLight.position.copy(sunDirVec).multiplyScalar(38);
      sunLight.color.set('#d8c8b6');
      sunLight.intensity = 1.28;

      hemiLight.color.set('#6c8aa6');
      hemiLight.groundColor.set('#384454');
      hemiLight.intensity = 0.66;

      rimLight.color.set('#89acc8');
      rimLight.intensity = 0.46;

      nightUplight.intensity = 4.2;
      scene.environmentIntensity = 0.52;
      (scene.fog as THREE.FogExp2).color.set('#445e76');
      (scene.fog as THREE.FogExp2).density = 0.0068;

      renderer.toneMappingExposure = 0.96;
      bloomPass.threshold = 0.96;
      bloomPass.strength = 0.16;

      potala.prayerFlagUniforms.uSunColor.value.set('#b8c8d8');
      potala.prayerFlagUniforms.uAmbientColor.value.set('#566c84');
    }

    potala.update(simTime, windStrength, snowFactor, nightFactor);
    envRig.update(simTime, dt, sunDirVec, currentWeather, alpenglowBoost);
  };

  // =========================================================================
  // STEP & RENDER FUNCTION
  // =========================================================================
  const stepAndRender = (dt: number) => {
    const safeDt = Math.min(Math.max(dt, 0), 0.12);
    simTime += safeDt;

    // Smoothly interpolate explode separation
    if (Math.abs(explodeProgress - targetExplode) > 0.0005) {
      explodeProgress = THREE.MathUtils.lerp(
        explodeProgress,
        targetExplode,
        Math.min(1, safeDt * 5.2)
      );
      if (Math.abs(explodeProgress - targetExplode) < 0.002) {
        explodeProgress = targetExplode;
      }
      potala.setExplodeProgress(explodeProgress);
    }

    // Smooth camera preset transition
    if (cameraTransitioning) {
      const k = Math.min(1, safeDt * 4.8);
      camera.position.lerp(targetCamPos, k);
      controls.target.lerp(targetCamLook, k);
      if (
        camera.position.distanceTo(targetCamPos) < 0.05 &&
        controls.target.distanceTo(targetCamLook) < 0.05
      ) {
        camera.position.copy(targetCamPos);
        controls.target.copy(targetCamLook);
        cameraTransitioning = false;
      }
    } else if (autoOrbit) {
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), safeDt * 0.14);
      camera.position.copy(controls.target).add(offset);
    }

    controls.update();
    updateAtmosphereAndLighting(safeDt);

    // Update CAD callout screen projections after matrix update
    camera.updateMatrixWorld();
    potala.root.updateMatrixWorld(true);
    hud.updateCallouts(camera, potala, explodeProgress);

    composer.render();
  };

  // =========================================================================
  // RESIZE HANDLING
  // =========================================================================
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
  });

  // =========================================================================
  // DETERMINISTIC AUTOMATION HOOKS (REQUIRED)
  // =========================================================================
  window.__setDioramaState = (opts: DioramaStateOpts) => {
    if (opts.weather) {
      applyWeather(opts.weather);
    }
    if (opts.view) {
      applyView(opts.view, true);
    }
    if (typeof opts.exploded === 'boolean') {
      targetExplode = opts.exploded ? 1 : 0;
      explodeProgress = targetExplode;
      potala.setExplodeProgress(explodeProgress);
    }
    if (typeof opts.explodeProgress === 'number') {
      targetExplode = THREE.MathUtils.clamp(opts.explodeProgress, 0, 1);
      explodeProgress = targetExplode;
      potala.setExplodeProgress(explodeProgress);
    }
    if (typeof opts.alpenglow === 'boolean') {
      alpenglowActive = opts.alpenglow;
      hud.setAlpenglowActive(alpenglowActive);
    }
    if (typeof opts.time === 'number') {
      simTime = opts.time;
    }
    if (typeof opts.autoOrbit === 'boolean') {
      autoOrbit = opts.autoOrbit;
    }
    stepAndRender(0.016);
  };

  window.__advanceSimulation = (dt: number) => {
    const steps = Math.max(1, Math.ceil(Math.abs(dt) / 0.05));
    const subDt = dt / steps;
    for (let i = 0; i < steps; i++) {
      stepAndRender(subDt);
    }
  };

  window.__setCameraPose = (
    pos: [number, number, number],
    target: [number, number, number]
  ) => {
    cameraTransitioning = false;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    controls.update();
    stepAndRender(0.0);
  };

  window.__getDioramaMetrics = (): DioramaMetrics => {
    const cm = hud.computeCalloutMetrics();
    return {
      fps: Math.round(fpsSmoothed),
      triangles: sceneTriangles,
      drawCalls: sceneDrawCalls,
      weather: currentWeather,
      view: currentView,
      exploded: explodeProgress > 0.5,
      explodeProgress: Number(explodeProgress.toFixed(3)),
      calloutCount: cm.calloutCount,
      calloutOverlaps: cm.calloutOverlaps,
      calloutOutOfBounds: cm.calloutOutOfBounds,
    };
  };

  // =========================================================================
  // MAIN ANIMATION LOOP
  // =========================================================================
  const animate = () => {
    requestAnimationFrame(animate);
    const now = performance.now();
    const dt = (now - lastWallMs) / 1000;
    lastWallMs = now;
    if (dt > 0.0005 && dt < 0.5) {
      fpsSmoothed = fpsSmoothed * 0.9 + (1 / dt) * 0.1;
    }
    stepAndRender(dt);
  };

  // Initial deterministic frame
  stepAndRender(0.016);
  animate();
}

main();
