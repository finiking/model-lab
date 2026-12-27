import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createAtmosphereController } from './atmosphere';
import { PandoraSoundscape } from './audio';
import { createCloudSeaSystem } from './cloudSea';
import { CAMERA_PRESETS, ISLAND_SPECS } from './layout';
import { createPostPipeline } from './postprocessing';
import { createSkySystem } from './sky';
import { createTerrainSystem } from './terrain';
import { createProceduralTextures } from './textures';
import {
  CameraPoseInput,
  DioramaMetrics,
  DioramaStateInput,
  MOOD_LABELS,
  MOOD_ORDER,
  MoodId,
  SharedUniforms,
  VIEW_ORDER,
  ViewId,
} from './types';
import { createVineSystem } from './vines';
import { createWaterfallSystem } from './waterfalls';
import { createWildlifeSystem } from './wildlife';

function main(): void {
  const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement | null;
  if (!canvas) {
    throw new Error('Missing #scene-canvas element');
  }

  // === 1. RENDERER (Chrome Metal safe: PCFShadowMap, ACESFilmicToneMapping) ===
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // === 2. SCENE, CAMERA & ORBIT CONTROLS ===
  const scene = new THREE.Scene();
  const initialPreset = CAMERA_PRESETS.hero;
  const camera = new THREE.PerspectiveCamera(
    initialPreset.fov,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.8,
    1800
  );
  camera.position.set(...initialPreset.position);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.rotateSpeed = 0.65;
  controls.zoomSpeed = 0.85;
  controls.panSpeed = 0.7;
  controls.minDistance = 18;
  controls.maxDistance = 320;
  controls.maxPolarAngle = Math.PI * 0.76;
  controls.minPolarAngle = 0.14;
  controls.target.set(...initialPreset.target);
  controls.update();

  // === 3. SHARED GLOBAL SIMULATION UNIFORMS ===
  const shared: SharedUniforms = {
    uTime: { value: 0 },
    uNightMix: { value: 0 },
    uSunsetMix: { value: 0 },
    uBiolumeIntensity: { value: 0.03 },
    uPulseOrigin: { value: new THREE.Vector3(0, 32, 0) },
    uPulseRadius: { value: -50 },
    uPulseStrength: { value: 0 },
    uPulseWidth: { value: 24 },
    uSunDir: { value: new THREE.Vector3(0.56, 0.34, -0.75).normalize() },
    uSunColor: { value: new THREE.Color('#ffdca0') },
    uFogColor: { value: new THREE.Color('#95c4ca') },
    uAmbientTint: { value: new THREE.Color('#92dce8') },
  };

  // === 4. PROCEDURAL PBR TEXTURES & WORLD SYSTEMS ===
  const textures = createProceduralTextures();
  const sky = createSkySystem(shared, textures.gasGiantMap);
  const terrain = createTerrainSystem(textures, shared);
  const waterfalls = createWaterfallSystem(shared, textures.mistPuff);
  const vines = createVineSystem(textures, shared);
  const cloudSea = createCloudSeaSystem(shared, textures.mistPuff);
  const wildlife = createWildlifeSystem(shared);

  scene.add(sky.group);
  scene.add(terrain.group);
  scene.add(waterfalls.group);
  scene.add(vines.group);
  scene.add(cloudSea.group);
  scene.add(wildlife.group);

  // === 5. POST-PROCESSING & ATMOSPHERE LIGHTING ===
  const post = createPostPipeline(
    renderer,
    scene,
    camera,
    shared,
    window.innerWidth,
    window.innerHeight,
    pixelRatio
  );
  const atmosphere = createAtmosphereController(scene, renderer, post, shared);
  const soundscape = new PandoraSoundscape();

  // === 6. CAMERA TRANSITIONS, IDLE CINEMATIC DRIFT & BIOLUME PULSE TIDE ===
  let currentView: ViewId = 'hero';
  let simTime = 0;
  let userManualCamera = false;

  const camFromPos = new THREE.Vector3(...initialPreset.position);
  const camToPos = new THREE.Vector3(...initialPreset.position);
  const camFromTarget = new THREE.Vector3(...initialPreset.target);
  const camToTarget = new THREE.Vector3(...initialPreset.target);
  let camFromFov = initialPreset.fov;
  let camToFov = initialPreset.fov;
  let camLerpT = 1.0;

  let pulseActive = false;
  let pulseElapsed = 0;
  const PULSE_DURATION = 7.4;

  // Pause gentle idle camera float if the user manually orbits/zooms
  controls.addEventListener('start', () => {
    userManualCamera = true;
    camLerpT = 1.0;
  });

  // === 7. HUD ELEMENTS & STATE SYNC ===
  const hudEl = document.getElementById('hud') as HTMLDivElement;
  const moodBadgeEl = document.getElementById('mood-indicator') as HTMLSpanElement;
  const btnAudio = document.getElementById('btn-audio') as HTMLButtonElement;
  const btnHudToggle = document.getElementById('btn-hud-toggle') as HTMLButtonElement;
  const btnHudRestore = document.getElementById('btn-hud-restore') as HTMLButtonElement;
  const btnPulse = document.getElementById('btn-pulse') as HTMLButtonElement;
  const viewButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-view]'));
  const moodButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-mood]'));

  let hudVisible = true;

  const setHudVisibility = (visible: boolean) => {
    hudVisible = visible;
    hudEl.classList.toggle('is-hidden', !visible);
    btnHudRestore.hidden = visible;
  };

  const syncHudButtons = () => {
    const mood = atmosphere.getMood();
    hudEl.dataset.mood = mood;
    moodBadgeEl.textContent = MOOD_LABELS[mood];
    viewButtons.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.view === currentView);
    });
    moodButtons.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.mood === mood);
    });
    btnPulse.classList.toggle('is-pulsing', pulseActive);
  };

  const selectView = (view: ViewId, immediate = false) => {
    const preset = CAMERA_PRESETS[view];
    currentView = view;
    userManualCamera = false;

    if (immediate) {
      camLerpT = 1.0;
      camera.position.set(...preset.position);
      controls.target.set(...preset.target);
      camera.fov = preset.fov;
      camera.updateProjectionMatrix();
      controls.update();
    } else {
      camFromPos.copy(camera.position);
      camToPos.set(...preset.position);
      camFromTarget.copy(controls.target);
      camToTarget.set(...preset.target);
      camFromFov = camera.fov;
      camToFov = preset.fov;
      camLerpT = 0.0;
    }
    syncHudButtons();
  };

  const selectMood = (mood: MoodId, immediate = false) => {
    atmosphere.setTargetMood(mood, immediate);
    soundscape.setMood(mood);
    syncHudButtons();
  };

  const triggerBiolumePulse = (startProgress = 0) => {
    pulseActive = true;
    pulseElapsed = THREE.MathUtils.clamp(startProgress, 0, 0.99) * PULSE_DURATION;
    if (startProgress === 0) {
      soundscape.triggerPulseChime();
    }
    updatePulseUniforms();
    syncHudButtons();
  };

  const updatePulseUniforms = () => {
    if (!pulseActive) {
      shared.uPulseStrength.value = 0;
      shared.uPulseRadius.value = -50;
      return;
    }
    const p = THREE.MathUtils.clamp(pulseElapsed / PULSE_DURATION, 0, 1);
    // Expanding radial wave from Hero Arch Spirit Plateau across the entire floating archipelago
    shared.uPulseRadius.value = p * 255.0;
    const envelope = Math.sin(p * Math.PI);
    const crestBoost = 0.85 + 0.35 * Math.sin(p * Math.PI * 3.0);
    shared.uPulseStrength.value = envelope * crestBoost * 1.25;
  };

  // Button listeners
  viewButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.view as ViewId | undefined;
      if (v && v in CAMERA_PRESETS) selectView(v, false);
    });
  });

  moodButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.mood as MoodId | undefined;
      if (m && MOOD_ORDER.includes(m)) selectMood(m, false);
    });
  });

  btnPulse.addEventListener('click', () => triggerBiolumePulse(0));

  btnAudio.addEventListener('click', () => {
    const active = soundscape.toggle();
    btnAudio.setAttribute('aria-pressed', String(active));
  });

  btnHudToggle.addEventListener('click', () => setHudVisibility(false));
  btnHudRestore.addEventListener('click', () => setHudVisibility(true));

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const key = e.key.toLowerCase();
    if (key === '1') selectView('hero');
    else if (key === '2') selectView('arch');
    else if (key === '3') selectView('abyss');
    else if (key === '4') selectView('summit');
    else if (e.code === 'Space') {
      e.preventDefault();
      triggerBiolumePulse(0);
    } else if (key === 'm' || e.code === 'Tab') {
      e.preventDefault();
      const idx = MOOD_ORDER.indexOf(atmosphere.getMood());
      selectMood(MOOD_ORDER[(idx + 1) % MOOD_ORDER.length]);
    } else if (key === 'q') selectMood('morning');
    else if (key === 'w') selectMood('night');
    else if (key === 'e') selectMood('sunset');
    else if (key === 'h') setHudVisibility(!hudVisible);
    else if (key === 's') {
      const active = soundscape.toggle();
      btnAudio.setAttribute('aria-pressed', String(active));
    }
  });

  // === 8. SIMULATION STEP & RENDER LOOP ===
  const stepSimulation = (dt: number, applyIdleDrift = true) => {
    simTime += dt;
    shared.uTime.value = simTime;

    // Advance Bioluminescent Pulse Tide
    if (pulseActive) {
      pulseElapsed += dt;
      if (pulseElapsed >= PULSE_DURATION) {
        pulseActive = false;
        pulseElapsed = 0;
        syncHudButtons();
      }
      updatePulseUniforms();
    }

    // Smooth camera preset transitions
    if (camLerpT < 1.0) {
      camLerpT = Math.min(1.0, camLerpT + dt * 0.92);
      const ease = 1.0 - Math.pow(1.0 - camLerpT, 3);
      camera.position.lerpVectors(camFromPos, camToPos, ease);
      controls.target.lerpVectors(camFromTarget, camToTarget, ease);
      camera.fov = THREE.MathUtils.lerp(camFromFov, camToFov, ease);
      camera.updateProjectionMatrix();
    } else if (applyIdleDrift && !userManualCamera) {
      // Gentle living cinematic aerial breathing around active preset
      const preset = CAMERA_PRESETS[currentView];
      const f = preset.driftFreq;
      camera.position.set(
        preset.position[0] + Math.sin(simTime * f) * preset.driftAmp[0],
        preset.position[1] + Math.sin(simTime * f * 1.37 + 0.8) * preset.driftAmp[1],
        preset.position[2] + Math.cos(simTime * f * 0.85) * preset.driftAmp[2]
      );
      controls.target.set(
        preset.target[0] + Math.sin(simTime * f * 0.72) * 0.6,
        preset.target[1] + Math.cos(simTime * f * 0.9) * 0.35,
        preset.target[2]
      );
    }

    controls.update();
    atmosphere.update(dt);
    terrain.update(simTime);
    waterfalls.update(simTime, terrain.getIslandOffsetY);
    wildlife.update(simTime);
    sky.update(camera.position, simTime);
    post.updateSunScreen(camera);
  };

  const renderFrame = () => {
    post.render();
  };

  // === 9. RESIZE HANDLING ===
  const handleResize = () => {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    post.resize(w, h, pr);
  };
  window.addEventListener('resize', handleResize);

  // === 10. CHROME METAL QA AUTOMATION HOOKS ===
  window.__setDioramaState = (input: DioramaStateInput) => {
    hudEl.classList.add('no-transition');
    if (input.view !== undefined) {
      const v: ViewId =
        typeof input.view === 'number'
          ? VIEW_ORDER[THREE.MathUtils.clamp(Math.floor(input.view), 0, VIEW_ORDER.length - 1)]
          : input.view;
      if (v in CAMERA_PRESETS) {
        selectView(v, true);
      }
    }
    if (input.mood !== undefined) {
      const m: MoodId =
        typeof input.mood === 'number'
          ? MOOD_ORDER[THREE.MathUtils.clamp(Math.floor(input.mood), 0, MOOD_ORDER.length - 1)]
          : input.mood;
      if (MOOD_ORDER.includes(m)) {
        selectMood(m, true);
      }
    }
    if (input.pulse !== undefined) {
      if (input.pulse === false) {
        pulseActive = false;
        pulseElapsed = 0;
        updatePulseUniforms();
        syncHudButtons();
      } else if (input.pulse === true) {
        triggerBiolumePulse(0.28);
      } else if (typeof input.pulse === 'number') {
        if (input.pulse <= 0) {
          pulseActive = false;
          pulseElapsed = 0;
          updatePulseUniforms();
          syncHudButtons();
        } else {
          triggerBiolumePulse(input.pulse);
        }
      }
    }
    if (input.hudVisible !== undefined) {
      setHudVisibility(input.hudVisible);
    }
    if (typeof input.time === 'number' && Number.isFinite(input.time)) {
      simTime = input.time;
    }
    void hudEl.offsetWidth;
    hudEl.classList.remove('no-transition');
    stepSimulation(0, false);
    renderFrame();
  };

  window.__advanceSimulation = (dt: number) => {
    const safeDt = Number.isFinite(dt) ? dt : 0.016;
    // Step cleanly in <=0.1s slices for smooth deterministic updates
    const steps = Math.max(1, Math.ceil(Math.abs(safeDt) / 0.1));
    const slice = safeDt / steps;
    for (let i = 0; i < steps; i++) {
      stepSimulation(slice, false);
    }
    renderFrame();
  };

  window.__setCameraPose = (pose: CameraPoseInput) => {
    userManualCamera = true;
    camLerpT = 1.0;
    camera.position.set(...pose.position);
    controls.target.set(...pose.target);
    if (typeof pose.fov === 'number' && pose.fov > 10 && pose.fov < 120) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
    controls.update();
    stepSimulation(0, false);
    renderFrame();
  };

  window.__getDioramaMetrics = (): DioramaMetrics => ({
    view: currentView,
    mood: atmosphere.getMood(),
    time: Number(simTime.toFixed(3)),
    pulseActive,
    pulseProgress: pulseActive ? Number((pulseElapsed / PULSE_DURATION).toFixed(3)) : 0,
    monolithCount: ISLAND_SPECS.length,
    waterfallCount: waterfalls.count,
    vineCount: vines.vineCount,
    flyerCount: wildlife.flyerCount,
    sporeCount: wildlife.sporeCount,
    canopyInstances: terrain.canopyInstanceCount,
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    cameraPosition: [
      Number(camera.position.x.toFixed(2)),
      Number(camera.position.y.toFixed(2)),
      Number(camera.position.z.toFixed(2)),
    ],
    cameraTarget: [
      Number(controls.target.x.toFixed(2)),
      Number(controls.target.y.toFixed(2)),
      Number(controls.target.z.toFixed(2)),
    ],
    fov: Number(camera.fov.toFixed(1)),
    viewport: { width: window.innerWidth, height: window.innerHeight },
    audioEnabled: soundscape.isEnabled(),
    audioRmsTarget: [0.12, 0.15],
    audioPeakLimit: 0.82,
  });

  // Initial deterministic frame at t=0.5s so flock & water are gracefully mid-motion
  stepSimulation(0.5, false);
  renderFrame();
  syncHudButtons();

  // Real-time animation loop
  let lastNow = performance.now();
  const animate = (now: number) => {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    stepSimulation(dt, true);
    renderFrame();
  };
  requestAnimationFrame(animate);
}

main();
