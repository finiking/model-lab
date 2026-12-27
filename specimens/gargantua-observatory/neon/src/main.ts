import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createProceduralTextures } from './textures';
import { createGargantuaSystem, GARGANTUA_POS } from './gargantua';
import { createCooperStation } from './cooperStation';
import { createPostPipeline } from './postprocessing';
import { createOrganAudioEngine } from './audio';
import { createHudController, CAD_CALLOUTS } from './hud';
import {
  MOOD_DEFINITIONS,
  type CameraPoseInput,
  type CameraPreset,
  type CosmicMoodId,
  type DioramaMetrics,
  type DioramaStatePatch,
} from './types';

function boot(): void {
  const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false, // FXAA in EffectComposer handles AA cleanly on Chrome Metal
    powerPreference: 'high-performance',
    alpha: false,
  });

  const getDpr = () => Math.min(window.devicePixelRatio || 1, 2);
  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = getDpr();

  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // Chrome Metal safe

  const gl = renderer.getContext();
  const dbgExt = gl.getExtension('WEBGL_debug_renderer_info');
  const rendererString = dbgExt
    ? String(gl.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL))
    : String(gl.getParameter(gl.RENDERER));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#06080d');

  // Procedural Canvas2D PBR textures + cosmic PMREM reflections
  const textures = createProceduralTextures(renderer);
  scene.environment = textures.envMap;

  const camera = new THREE.PerspectiveCamera(42, width / Math.max(1, height), 0.15, 520);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.minDistance = 5.5;
  controls.maxDistance = 68;
  controls.maxPolarAngle = Math.PI * 0.96;

  // =========================================================================
  // DUAL MEGASCALE SYSTEMS: GARGANTUA BLACK HOLE + COOPER STATION
  // =========================================================================
  const gargantua = createGargantuaSystem();
  scene.add(gargantua.group);

  const station = createCooperStation(textures);
  scene.add(station.root);

  // =========================================================================
  // CINEMA LIGHTING RIG (Molten Gold Gargantua Key + Ice-Blue Rim + Interior Solar)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight('#d6dced', '#151b2a', 0.42);
  scene.add(hemiLight);

  // Harsh molten-gold gravitational key light raking from Gargantua across Cooper Station!
  const keyLight = new THREE.DirectionalLight('#ffb954', 3.45);
  keyLight.position.set(GARGANTUA_POS.x * 0.65, GARGANTUA_POS.y + 11.0, GARGANTUA_POS.z * 0.62);
  keyLight.target.position.copy(station.root.position);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 20;
  keyLight.shadow.camera.far = 115;
  keyLight.shadow.camera.left = -24;
  keyLight.shadow.camera.right = 24;
  keyLight.shadow.camera.top = 20;
  keyLight.shadow.camera.bottom = -20;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.03;
  scene.add(keyLight, keyLight.target);

  // Crisp relativistic ice-blue fill/rim light sculpting foreground titanium hull detail
  const rimLight = new THREE.DirectionalLight('#8ac8ff', 1.18);
  rimLight.position.set(24, 12, 30);
  rimLight.target.position.copy(station.root.position);
  scene.add(rimLight, rimLight.target);

  // Subtle warm under-fill bouncing up from sunlit mirror wing
  const bounceLight = new THREE.DirectionalLight('#f4cfa0', 0.55);
  bounceLight.position.set(4, -18, 18);
  scene.add(bounceLight);

  // Post-processing pipeline (Bloom threshold >= 0.88 + Anamorphic Glare + Film Grain + FXAA)
  const post = createPostPipeline(renderer, scene, camera, width, height, dpr);

  // Procedural Cathedral Pipe-Organ WebAudio Engine
  const audio = createOrganAudioEngine();

  // =========================================================================
  // CAMERA PRESETS (Hero / Detail / Explode)
  // =========================================================================
  station.root.updateMatrixWorld(true);

  const localToStationWorld = (x: number, y: number, z: number): THREE.Vector3 => {
    return station.root.localToWorld(new THREE.Vector3(x, y, z));
  };

  const CAMERA_PRESETS: Record<
    CameraPreset,
    { pos: THREE.Vector3; target: THREE.Vector3; fov: number }
  > = {
    // 1. Hero: Unobstructed Gargantua crowning upper-left sky + ENTIRE cutaway Cooper Station, axial docking hub & Ranger 01!
    hero: {
      pos: new THREE.Vector3(16.2, 4.2, 44.2),
      target: new THREE.Vector3(0.4, -0.5, -0.5),
      fov: 42,
    },
    // 2. Detail: Skimming right along the open cutaway rim peering inside at the curved upside-down river, houses, solar core, clouds & Ranger 02!
    detail: {
      pos: localToStationWorld(8.6, 1.8, 9.6),
      target: localToStationWorld(-4.6, 0.2, -2.8),
      fov: 46,
    },
    // 4. Explode: Wide CAD architectural overview framing all 6 separated assemblies + Gargantua cleanly between the 8 bilingual callout cards!
    explode: {
      pos: new THREE.Vector3(17.5, 12.2, 54.5),
      target: new THREE.Vector3(1.8, -1.6, 0.2),
      fov: 44,
    },
  };

  // =========================================================================
  // SIMULATION STATE
  // =========================================================================
  let currentPreset: CameraPreset = 'hero';
  let currentMood: CosmicMoodId = 0;
  let hudVisible = true;
  let paused = false;

  let simTime = 0;
  let drumAngle = 0.42; // Pleasant initial alignment showing the winding sky-river curving dramatically up the wall & overhead!

  let explodeFactor = 0;
  let targetExplode = 0;

  let blueshiftMix = 0;
  let nightMix = 0;

  // Slingshot maneuver state (6.5s dramatic relativistic surge!)
  const SLINGSHOT_DURATION = 6.5;
  let slingshotActive = false;
  let slingshotElapsed = 0;
  let slingshotProgress = 0;
  let surgeIntensity = 0;

  // Smooth camera transition glide
  let camGliding = false;
  const glideFromPos = new THREE.Vector3();
  const glideFromTarget = new THREE.Vector3();
  let glideFromFov = 42;
  const glideToPos = new THREE.Vector3();
  const glideToTarget = new THREE.Vector3();
  let glideToFov = 42;
  let glideT = 1;

  // Cancel auto-glide when user manually drags/zooms OrbitControls
  controls.addEventListener('start', () => {
    camGliding = false;
  });

  // Set initial Hero camera immediately
  camera.position.copy(CAMERA_PRESETS.hero.pos);
  camera.fov = CAMERA_PRESETS.hero.fov;
  camera.updateProjectionMatrix();
  controls.target.copy(CAMERA_PRESETS.hero.target);
  controls.update();

  // =========================================================================
  // HUD CONTROLLER & ACTIONS
  // =========================================================================
  let lastCalloutStats = { visibleCount: 0, overlaps: 0 };
  const anchorWorldCache: Record<string, THREE.Vector3> = {
    gargantua: new THREE.Vector3(),
    hull: new THREE.Vector3(),
    mirrors: new THREE.Vector3(),
    gyro: new THREE.Vector3(),
    valley: new THREE.Vector3(),
    docking: new THREE.Vector3(),
    solar: new THREE.Vector3(),
    ranger: new THREE.Vector3(),
  };

  const applyPreset = (preset: CameraPreset, instant = false) => {
    hud.setInstantTransitions(instant);
    currentPreset = preset;
    targetExplode = preset === 'explode' ? 1 : 0;
    const cfg = CAMERA_PRESETS[preset];

    if (instant) {
      camGliding = false;
      explodeFactor = targetExplode;
      camera.position.copy(cfg.pos);
      controls.target.copy(cfg.target);
      camera.fov = cfg.fov;
      camera.updateProjectionMatrix();
      controls.update();
    } else {
      glideFromPos.copy(camera.position);
      glideFromTarget.copy(controls.target);
      glideFromFov = camera.fov;
      glideToPos.copy(cfg.pos);
      glideToTarget.copy(cfg.target);
      glideToFov = cfg.fov;
      glideT = 0;
      camGliding = true;
    }

    hud.setPreset(preset);
  };

  const applyMood = (mood: CosmicMoodId, instant = false) => {
    currentMood = mood;
    if (instant) {
      blueshiftMix = mood === 1 ? 1 : 0;
      nightMix = mood === 2 ? 1 : 0;
    }
    hud.setMood(mood);
    audio.setMood(mood);
  };

  const triggerSlingshot = (progressOverride?: number) => {
    slingshotActive = true;
    slingshotElapsed =
      progressOverride !== undefined ? progressOverride * SLINGSHOT_DURATION : 0;
    slingshotProgress = Math.max(0, Math.min(1, slingshotElapsed / SLINGSHOT_DURATION));
    hud.setSlingshotActive(true, slingshotProgress);
    if (progressOverride === undefined) {
      audio.triggerSlingshot();
    }
  };

  const hud = createHudController({
    onSelectPreset: (p) => applyPreset(p, false),
    onSelectMood: (m) => applyMood(m, false),
    onTriggerSlingshot: () => triggerSlingshot(),
    onToggleAudio: () => {
      void audio.toggle().then((isPlaying) => hud.setAudioPlaying(isPlaying));
    },
    onToggleHud: () => {
      hudVisible = !hudVisible;
      hud.setHudVisible(hudVisible);
    },
  });

  hud.setPreset('hero');
  hud.setMood(0);

  // Keyboard hotkeys: 1 Hero, 2 Detail, 3 Cycle Cosmic Mood, 4 Explode, Space Slingshot, H HUD
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Digit1') {
      applyPreset('hero');
    } else if (e.code === 'Digit2') {
      applyPreset('detail');
    } else if (e.code === 'Digit3') {
      applyMood(((currentMood + 1) % 3) as CosmicMoodId);
    } else if (e.code === 'Digit4') {
      applyPreset(currentPreset === 'explode' ? 'hero' : 'explode');
    } else if (e.code === 'Space') {
      e.preventDefault();
      triggerSlingshot();
    } else if (e.code === 'KeyH') {
      hudVisible = !hudVisible;
      hud.setHudVisible(hudVisible);
    }
  });

  // =========================================================================
  // SIMULATION STEP & RENDER FRAME
  // =========================================================================
  const keyColGold = new THREE.Color('#ffb854');
  const keyColBlue = new THREE.Color('#7ecbff');
  const keyColNight = new THREE.Color('#f09d42');

  const rimColGold = new THREE.Color('#8ac8ff');
  const rimColBlue = new THREE.Color('#6bc6ff');
  const rimColNight = new THREE.Color('#4d6999');

  const stepSimulation = (dt: number) => {
    const safeDt = Math.max(0, Math.min(dt, 0.25));
    simTime += safeDt;

    // Slingshot relativistic surge envelope
    if (slingshotActive) {
      slingshotElapsed += safeDt;
      slingshotProgress = Math.min(1, slingshotElapsed / SLINGSHOT_DURATION);
      if (slingshotElapsed >= SLINGSHOT_DURATION) {
        slingshotActive = false;
        slingshotProgress = 0;
        surgeIntensity = 0;
        hud.setSlingshotActive(false, 0);
      } else {
        // Rapid thrust ramp-up -> sustained peak -> graceful relativistic settle
        const attack = Math.min(1, slingshotProgress / 0.14);
        const release = Math.min(1, (1 - slingshotProgress) / 0.34);
        surgeIntensity = Math.sin(attack * Math.PI * 0.5) * Math.pow(release, 1.35);
      }
    } else {
      surgeIntensity = Math.max(0, surgeIntensity - safeDt * 1.8);
    }

    // Continuous O'Neill cylinder spin (~0.52 RPM baseline, gentle boost during slingshot)
    const omega = 0.056 * (1.0 + surgeIntensity * 0.55);
    drumAngle = (drumAngle + omega * safeDt) % (Math.PI * 2);

    // Smooth mood & explode transitions
    const targetBlue = currentMood === 1 ? 1 : 0;
    const targetNight = currentMood === 2 ? 1 : 0;
    const lerpRate = 1 - Math.exp(-safeDt * 4.5);
    blueshiftMix += (targetBlue - blueshiftMix) * lerpRate;
    nightMix += (targetNight - nightMix) * lerpRate;
    explodeFactor += (targetExplode - explodeFactor) * (1 - Math.exp(-safeDt * 5.2));

    // Smooth camera preset glide
    if (camGliding) {
      glideT = Math.min(1, glideT + safeDt * 1.18);
      const ease = glideT < 0.5
        ? 4 * glideT * glideT * glideT
        : 1 - Math.pow(-2 * glideT + 2, 3) / 2;
      camera.position.lerpVectors(glideFromPos, glideToPos, ease);
      controls.target.lerpVectors(glideFromTarget, glideToTarget, ease);
      camera.fov = glideFromFov + (glideToFov - glideFromFov) * ease;
      camera.updateProjectionMatrix();
      if (glideT >= 1) camGliding = false;
    }

    controls.update();

    // Update lighting to match cosmic mood & slingshot surge
    keyLight.color
      .copy(keyColGold)
      .lerp(keyColBlue, Math.max(blueshiftMix, surgeIntensity * 0.35))
      .lerp(keyColNight, nightMix * 0.65);
    keyLight.intensity =
      (3.45 - nightMix * 0.85 + blueshiftMix * 0.35) * (1.0 + surgeIntensity * 0.32);

    rimLight.color
      .copy(rimColGold)
      .lerp(rimColBlue, blueshiftMix)
      .lerp(rimColNight, nightMix);
    rimLight.intensity = 1.15 + blueshiftMix * 0.72 - nightMix * 0.42 + surgeIntensity * 0.45;

    hemiLight.intensity = 0.44 - nightMix * 0.22 + blueshiftMix * 0.08;
    bounceLight.intensity = 0.52 - nightMix * 0.34;

    // Update Gargantua shader & starlight streaks
    const surgeWave = slingshotActive ? slingshotProgress : 0;
    gargantua.update(simTime, blueshiftMix, nightMix, surgeIntensity, surgeWave, camera.position);

    // Update Cooper Station rotation, explode assembly, interior glow & Ranger shuttles
    station.update(simTime, drumAngle, explodeFactor, blueshiftMix, nightMix, surgeIntensity);

    // Update post-processing
    post.update(simTime, blueshiftMix, nightMix, surgeIntensity);

    // Telemetry & CAD Callout projection
    const rpm = 0.52 * (1 + surgeIntensity * 0.55);
    const dilation = (currentMood === 1 ? 14.8 : 7.0) + surgeIntensity * 11.4;
    hud.updateTelemetry(rpm, dilation);

    station.root.updateMatrixWorld(true);
    const showCallouts = explodeFactor > 0.32 && hudVisible;
    if (showCallouts) {
      anchorWorldCache.gargantua.copy(gargantua.anchorWorldPos);
      for (const key of Object.keys(station.anchors)) {
        station.anchors[key].getWorldPosition(anchorWorldCache[key]);
      }
    }
    lastCalloutStats = hud.updateCallouts(showCallouts, anchorWorldCache, camera, width, height);
  };

  const renderFrame = () => {
    post.composer.render();
  };

  // Initial settle + first render
  stepSimulation(0);
  renderFrame();

  // Main RAF loop
  let prevPerf = performance.now();
  const animate = (now: number) => {
    requestAnimationFrame(animate);
    const dt = (now - prevPerf) / 1000;
    prevPerf = now;
    if (!paused) {
      stepSimulation(dt);
    }
    renderFrame();
  };
  requestAnimationFrame(animate);

  // Resize listener
  window.addEventListener('resize', () => {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = getDpr();
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    post.resize(width, height, dpr);
    stepSimulation(0);
    renderFrame();
  });

  // =========================================================================
  // DETERMINISTIC QA HOOKS
  // =========================================================================
  const collectMetrics = (): DioramaMetrics => {
    const moodDef = MOOD_DEFINITIONS[currentMood];
    const cal = audio.getCalibrationMetrics();
    const renderStats = post.getSceneRenderStats();
    return {
      preset: currentPreset,
      mood: currentMood,
      moodKey: moodDef.key,
      moodNameZh: moodDef.titleZh,
      explodeFactor: Number(explodeFactor.toFixed(4)),
      slingshotActive,
      slingshotProgress: Number(slingshotProgress.toFixed(4)),
      simTime: Number(simTime.toFixed(4)),
      drumAngle: Number(drumAngle.toFixed(4)),
      hudVisible,
      camera: {
        position: [
          Number(camera.position.x.toFixed(3)),
          Number(camera.position.y.toFixed(3)),
          Number(camera.position.z.toFixed(3)),
        ],
        target: [
          Number(controls.target.x.toFixed(3)),
          Number(controls.target.y.toFixed(3)),
          Number(controls.target.z.toFixed(3)),
        ],
        fov: Number(camera.fov.toFixed(2)),
      },
      renderer: {
        drawCalls: renderStats.drawCalls,
        triangles: renderStats.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        width,
        height,
        dpr,
        rendererString,
      },
      scene: {
        ...station.counts,
        calloutCount: CAD_CALLOUTS.length,
        calloutVisibleCount: lastCalloutStats.visibleCount,
        calloutOverlaps: lastCalloutStats.overlaps,
      },
      audio: {
        initialized: audio.isInitialized(),
        playing: audio.isPlaying(),
        offlineRms: cal.offlineRms,
        offlinePeak: cal.offlinePeak,
      },
    };
  };

  window.__setDioramaState = (patch: DioramaStatePatch): DioramaMetrics => {
    const instant = patch.instant ?? true;
    hud.setInstantTransitions(instant);

    if (patch.paused !== undefined) paused = patch.paused;
    if (patch.hudVisible !== undefined) {
      hudVisible = patch.hudVisible;
      hud.setHudVisible(hudVisible);
    }

    if (patch.mood !== undefined) {
      let mId: CosmicMoodId = 0;
      if (patch.mood === 'gold' || patch.mood === 0) mId = 0;
      else if (patch.mood === 'blueshift' || patch.mood === 1) mId = 1;
      else if (patch.mood === 'night' || patch.mood === 2) mId = 2;
      applyMood(mId, instant);
    }

    if (patch.preset !== undefined) {
      applyPreset(patch.preset, instant);
    }

    if (patch.explode !== undefined) {
      const val = typeof patch.explode === 'boolean' ? (patch.explode ? 1 : 0) : Math.max(0, Math.min(1, patch.explode));
      targetExplode = val;
      if (instant) explodeFactor = val;
    }

    if (patch.slingshot !== undefined) {
      if (patch.slingshot) {
        triggerSlingshot(patch.slingshotProgress ?? 0.35);
      } else {
        slingshotActive = false;
        slingshotElapsed = 0;
        slingshotProgress = 0;
        surgeIntensity = 0;
        hud.setSlingshotActive(false, 0);
      }
    } else if (patch.slingshotProgress !== undefined) {
      triggerSlingshot(patch.slingshotProgress);
    }

    if (patch.drumAngle !== undefined) {
      drumAngle = patch.drumAngle;
    }

    if (patch.time !== undefined) {
      simTime = patch.time;
    }

    stepSimulation(0);
    renderFrame();
    return collectMetrics();
  };

  window.__advanceSimulation = (dt: number): DioramaMetrics => {
    const steps = Math.max(1, Math.ceil(Math.abs(dt) / 0.05));
    const subDt = dt / steps;
    for (let i = 0; i < steps; i++) {
      stepSimulation(subDt);
    }
    renderFrame();
    return collectMetrics();
  };

  window.__setCameraPose = (pose: CameraPoseInput): DioramaMetrics => {
    camGliding = false;
    camera.position.set(pose.position[0], pose.position[1], pose.position[2]);
    controls.target.set(pose.target[0], pose.target[1], pose.target[2]);
    if (pose.fov !== undefined) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
    controls.update();
    stepSimulation(0);
    renderFrame();
    return collectMetrics();
  };

  window.__getDioramaMetrics = (): DioramaMetrics => collectMetrics();
}

boot();
