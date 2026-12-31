import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import {
  CAMERA_PRESETS,
  COLLECTIBLE_TURTLES,
  CameraPosePatch,
  CollectibleTurtleId,
  DioramaMetrics,
  DioramaStatePatch,
  MOOD_PRESETS,
  MoodId,
  WORLD,
  ViewId,
} from './types';
import { ZenVignetteShader, createSkyDomeMaterial } from './shaders';
import { buildMountainTerrain } from './terrain';
import { buildTianranTemple } from './temple';
import { buildWishingPond } from './pond';
import { buildPondCreatures } from './creatures';
import { buildBambooFishingRig } from './fishing';
import { ZenAudioEngine } from './audio';

function main(): void {
  const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement;
  const hudRoot = document.getElementById('hud-root') as HTMLDivElement;
  const restoreHudBtn = document.getElementById('restore-hud-btn') as HTMLButtonElement;
  const hideHudBtn = document.getElementById('hide-hud-btn') as HTMLButtonElement;
  const castBtn = document.getElementById('cast-btn') as HTMLButtonElement;
  const caughtCountEl = document.getElementById('caught-count') as HTMLElement;
  const audioBtn = document.getElementById('audio-btn') as HTMLButtonElement;
  const audioLabel = document.getElementById('audio-label') as HTMLElement;
  const catchBanner = document.getElementById('catch-banner') as HTMLDivElement;
  const catchOrderEl = document.getElementById('catch-order') as HTMLElement;
  const catchNameEl = document.getElementById('catch-name') as HTMLElement;
  const catchBlessingEl = document.getElementById('catch-blessing') as HTMLElement;
  const camButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.cam-btn'));
  const moodButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.mood-btn'));

  // =========================================================================
  // 1. RENDERER, SCENE, CAMERA & POST-PROCESSING (Chrome Metal MSAA Safe!)
  // =========================================================================
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(MOOD_PRESETS[0].fogColor, MOOD_PRESETS[0].fogDensity);
  scene.fog = fog;

  // Lightweight procedural PMREM sky-courtyard environment map so bronze cauldron, gold coins,
  // brass fishing ferrules & golden turtle shells gleam warmly instead of reflecting dark void!
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(
    new THREE.SphereGeometry(20, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xe6dec8, side: THREE.BackSide })
  );
  const envSunPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshBasicMaterial({ color: 0xfff2cf, side: THREE.DoubleSide })
  );
  envSunPanel.position.set(10, 11, 8);
  envSunPanel.lookAt(0, 0, 0);
  const envGroundPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshBasicMaterial({ color: 0x4e6b58, side: THREE.DoubleSide })
  );
  envGroundPanel.rotation.x = -Math.PI * 0.5;
  envGroundPanel.position.y = -6;
  envScene.add(envSky, envSunPanel, envGroundPanel);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  scene.environmentIntensity = 0.65;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(
    CAMERA_PRESETS[1].fov,
    window.innerWidth / window.innerHeight,
    0.15,
    460
  );
  camera.position.set(...CAMERA_PRESETS[1].position);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minPolarAngle = 0.14;
  controls.minDistance = 2.4;
  controls.maxDistance = 56.0;
  controls.target.set(...CAMERA_PRESETS[1].target);
  controls.update();

  // EffectComposer with restrained UnrealBloomPass (threshold >= 0.88, zero whiteout) + Zen Vignette
  // Capture true main-scene triangles & drawCalls immediately after RenderPass (before post passes reset info!)
  let sceneTriangles = 0;
  let sceneDrawCalls = 0;
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  const origRenderPassRender = renderPass.render.bind(renderPass);
  renderPass.render = (r, writeBuffer, readBuffer, deltaTime, maskActive) => {
    r.info.reset();
    origRenderPassRender(r, writeBuffer, readBuffer, deltaTime, maskActive);
    sceneTriangles = r.info.render.triangles;
    sceneDrawCalls = r.info.render.calls;
  };
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    MOOD_PRESETS[0].bloomStrength,
    0.42,
    MOOD_PRESETS[0].bloomThreshold
  );
  composer.addPass(bloomPass);

  const vignettePass = new ShaderPass(ZenVignetteShader);
  composer.addPass(vignettePass);
  composer.addPass(new OutputPass());

  // =========================================================================
  // 2. SKY DOME & LIGHTING RIG
  // =========================================================================
  const skyMaterial = createSkyDomeMaterial();
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 20), skyMaterial);
  scene.add(skyDome);

  const sunLight = new THREE.DirectionalLight(MOOD_PRESETS[0].sunColor, MOOD_PRESETS[0].sunIntensity);
  sunLight.position.set(...MOOD_PRESETS[0].sunPosition);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 95;
  sunLight.shadow.camera.left = -24;
  sunLight.shadow.camera.right = 24;
  sunLight.shadow.camera.top = 24;
  sunLight.shadow.camera.bottom = -22;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);

  const hemiLight = new THREE.HemisphereLight(
    MOOD_PRESETS[0].hemiSky,
    MOOD_PRESETS[0].hemiGround,
    MOOD_PRESETS[0].hemiIntensity
  );
  scene.add(hemiLight);

  const fillLight = new THREE.DirectionalLight(MOOD_PRESETS[0].fillColor, MOOD_PRESETS[0].fillIntensity);
  fillLight.position.set(-14, 12, 18);
  scene.add(fillLight);

  // Subtle dedicated highlight light on the mid-air turtle spotlight zone (warm morning/dusk or crisp moonlight rim!)
  const catchSpotlight = new THREE.PointLight(0xfff1d2, 0.0, 7.5, 1.5);
  catchSpotlight.position.set(1.8, 3.2, 6.2);
  scene.add(catchSpotlight);

  // =========================================================================
  // 3. BUILD WORLD MODULES
  // =========================================================================
  const terrain = buildMountainTerrain();
  scene.add(terrain.group);

  const temple = buildTianranTemple();
  scene.add(temple.group);

  const pond = buildWishingPond();
  scene.add(pond.group);

  const creatures = buildPondCreatures();
  scene.add(creatures.group);

  const fishing = buildBambooFishingRig();
  scene.add(fishing.group);

  // Soft moonlit temple fireflies glowing gently over the lotus pond in Mood 2
  const FIREFLY_COUNT = 38;
  const fireflyGeo = new THREE.SphereGeometry(0.036, 6, 6);
  const fireflyMat = new THREE.MeshBasicMaterial({
    color: 0xffdf82,
    transparent: true,
    opacity: 0.0,
  });
  const fireflies = new THREE.InstancedMesh(fireflyGeo, fireflyMat, FIREFLY_COUNT);
  const fireflySeeds = Array.from({ length: FIREFLY_COUNT }, (_, i) => ({
    x: -6.2 + ((i * 37) % 100) / 100 * 12.6,
    y: 0.45 + ((i * 23) % 100) / 100 * 2.4,
    z: -0.6 + ((i * 53) % 100) / 100 * 8.6,
    ph: i * 1.37,
  }));
  scene.add(fireflies);

  // =========================================================================
  // 4. APPLICATION STATE & MOOD / CAMERA CONTROLLERS
  // =========================================================================
  const audio = new ZenAudioEngine();
  let currentView: ViewId = 1;
  let currentMood: MoodId = 0;
  let simTime = 1.6; // Start alive right at Frame 0!
  let paused = false;
  let castActive = false;
  let castProgress = 0.0;
  let currentTurtleIndex: CollectibleTurtleId = 0;
  let nextTurtleIndex: CollectibleTurtleId = 0;
  let caughtCount = 0;
  let hudHidden = false;

  // Audio cue guard flags per cast cycle
  let cueSplashFired = false;
  let cueBiteFired = false;
  let cueHoistFired = false;
  let cueReleaseFired = false;

  // Camera transition state
  let camTransition: {
    active: boolean;
    t: number;
    duration: number;
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
    fromFov: number;
    toFov: number;
  } = {
    active: false,
    t: 0,
    duration: 0.72,
    fromPos: new THREE.Vector3(),
    toPos: new THREE.Vector3(),
    fromTarget: new THREE.Vector3(),
    toTarget: new THREE.Vector3(),
    fromFov: 42,
    toFov: 42,
  };

  const applyMood = (moodId: MoodId) => {
    currentMood = moodId;
    const m = MOOD_PRESETS[moodId];

    sunLight.position.set(...m.sunPosition);
    sunLight.color.setHex(m.sunColor);
    sunLight.intensity = m.sunIntensity;

    hemiLight.color.setHex(m.hemiSky);
    hemiLight.groundColor.setHex(m.hemiGround);
    hemiLight.intensity = m.hemiIntensity;

    fillLight.color.setHex(m.fillColor);
    fillLight.intensity = m.fillIntensity;

    fog.color.setHex(m.fogColor);
    fog.density = m.fogDensity;

    const sunDir = new THREE.Vector3(...m.sunPosition).normalize();
    skyMaterial.uniforms.uTopColor.value.setHex(m.skyTop);
    skyMaterial.uniforms.uMidColor.value.setHex(m.skyMid);
    skyMaterial.uniforms.uHorizonColor.value.setHex(m.skyHorizon);
    skyMaterial.uniforms.uSunDir.value.copy(sunDir);
    skyMaterial.uniforms.uSunColor.value.setHex(m.sunDiscColor);
    skyMaterial.uniforms.uMoonWeight.value = m.moonWeight;

    for (const mat of terrain.mountainMaterials) {
      mat.uniforms.uNearColor.value.setHex(m.mountainNear);
      mat.uniforms.uFarColor.value.setHex(m.mountainFar);
      mat.uniforms.uFogColor.value.setHex(m.fogColor);
      mat.uniforms.uSunDir.value.copy(sunDir);
      mat.uniforms.uSunColor.value.setHex(m.sunColor);
    }
    for (const mat of terrain.mistMaterials) {
      mat.uniforms.uColor.value.setHex(m.mistTint);
      mat.uniforms.uOpacity.value = m.mistOpacity;
    }

    pond.waterMaterial.uniforms.uSunDir.value.copy(sunDir);
    pond.waterMaterial.uniforms.uSunColor.value.setHex(m.sunColor);
    pond.waterMaterial.uniforms.uShallowColor.value.setHex(m.waterShallow);
    pond.waterMaterial.uniforms.uDeepColor.value.setHex(m.waterDeep);
    pond.waterMaterial.uniforms.uSkyReflect.value.setHex(m.waterSkyReflect);
    pond.waterMaterial.uniforms.uLanternGlow.value = m.lanternIntensity * 0.35;

    pond.causticsMaterial.uniforms.uSunColor.value.setHex(m.sunColor);
    pond.causticsMaterial.uniforms.uCausticIntensity.value = m.causticIntensity;
    pond.coinMaterial.emissiveIntensity = m.coinGlow;
    pond.streamMaterial.uniforms.uTint.value.setHex(moodId === 2 ? 0x89b8d4 : moodId === 1 ? 0xedd3b8 : 0xcff3ec);

    // Temple lanterns, lattice windows, stone garden lanterns & incense smoke tint
    for (const lm of temple.lanternGlowMats) lm.emissiveIntensity = m.lanternEmissive;
    for (const ll of temple.lanternLights) ll.intensity = m.lanternIntensity;
    for (const sm of terrain.stoneLanternGlowMats) sm.emissiveIntensity = m.lanternEmissive * 0.92;
    for (const sl of terrain.stoneLanternLights) sl.intensity = m.lanternIntensity * 0.65;
    temple.latticeMat.emissiveIntensity = moodId === 0 ? 0.55 : moodId === 1 ? 1.55 : 1.95;
    temple.incenseSmokeMat.uniforms.uColor.value.setHex(moodId === 2 ? 0xa9bed4 : moodId === 1 ? 0xf2ccb0 : 0xebe4d6);

    fireflyMat.opacity = moodId === 2 ? 0.85 : 0.0;
    fireflies.visible = moodId === 2;

    bloomPass.strength = m.bloomStrength;
    bloomPass.threshold = m.bloomThreshold;
    renderer.toneMappingExposure = m.exposure;
    scene.environmentIntensity = moodId === 2 ? 0.24 : moodId === 1 ? 0.48 : 0.66;

    vignettePass.uniforms.uVignetteStrength.value = moodId === 2 ? 0.32 : 0.20;
    vignettePass.uniforms.uWarmth.value = moodId === 1 ? 0.08 : 0.03;
    vignettePass.uniforms.uMoodTint.value.setHex(moodId === 2 ? 0xdbe9ff : moodId === 1 ? 0xffe2c4 : 0xfff7e8);

    moodButtons.forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.mood) === moodId);
    });
  };

  const setView = (viewId: ViewId, instant = false) => {
    currentView = viewId;
    const preset = CAMERA_PRESETS[viewId];
    camButtons.forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.view) === viewId);
    });

    if (instant) {
      camTransition.active = false;
      camera.position.set(...preset.position);
      controls.target.set(...preset.target);
      camera.fov = preset.fov;
      camera.updateProjectionMatrix();
      controls.update();
    } else {
      camTransition = {
        active: true,
        t: 0,
        duration: 0.68,
        fromPos: camera.position.clone(),
        toPos: new THREE.Vector3(...preset.position),
        fromTarget: controls.target.clone(),
        toTarget: new THREE.Vector3(...preset.target),
        fromFov: camera.fov,
        toFov: preset.fov,
      };
    }
  };

  const triggerCast = (forcedIndex?: number) => {
    if (typeof forcedIndex === 'number' && Number.isFinite(forcedIndex)) {
      currentTurtleIndex = ((((Math.floor(forcedIndex) % 5) + 5) % 5) as CollectibleTurtleId);
      nextTurtleIndex = (((currentTurtleIndex + 1) % 5) as CollectibleTurtleId);
    } else {
      currentTurtleIndex = nextTurtleIndex;
      nextTurtleIndex = (((nextTurtleIndex + 1) % 5) as CollectibleTurtleId);
    }
    castActive = true;
    castProgress = 0.0;
    cueSplashFired = false;
    cueBiteFired = false;
    cueHoistFired = false;
    cueReleaseFired = false;
    audio.playCastWhoosh();
    updateHudCastState();
  };

  const updateHudCastState = () => {
    castBtn.classList.toggle('casting', castActive);
    const label = castBtn.querySelector('.cta-label');
    if (label) {
      label.textContent = castActive ? '提竿钓龟中…' : '甩竿钓龟';
    }
    caughtCountEl.textContent = String(caughtCount);
  };

  const toggleHud = (forceHidden?: boolean) => {
    hudHidden = typeof forceHidden === 'boolean' ? forceHidden : !hudHidden;
    hudRoot.classList.toggle('hidden', hudHidden);
    restoreHudBtn.classList.toggle('visible', hudHidden);
  };

  // =========================================================================
  // 5. SIMULATION STEP & RENDER PIPELINE
  // =========================================================================
  const fireflyDummy = new THREE.Object3D();

  const evaluateWorld = (dt: number) => {
    // Advance cast cycle when active and unpaused
    if (castActive && dt > 0) {
      castProgress += dt / WORLD.CAST_DURATION;
      if (!cueSplashFired && castProgress >= 0.14) {
        cueSplashFired = true;
        audio.playWaterPlop(false);
      }
      if (!cueBiteFired && castProgress >= 0.24) {
        cueBiteFired = true;
        audio.playBiteAndReel();
      }
      if (!cueHoistFired && castProgress >= 0.42) {
        cueHoistFired = true;
        audio.playHoistChime();
      }
      if (!cueReleaseFired && castProgress >= 0.87) {
        cueReleaseFired = true;
        audio.playWaterPlop(true);
      }
      if (castProgress >= 1.0) {
        castActive = false;
        castProgress = 0.0;
        caughtCount += 1;
        updateHudCastState();
      }
    }

    // Update sky, terrain, temple, fishing rig, pond & creatures
    skyMaterial.uniforms.uTime.value = simTime;
    terrain.update(simTime, dt);
    temple.update(simTime);

    const fishOut = fishing.evaluate(castActive, castProgress, currentTurtleIndex, caughtCount, simTime);
    pond.update(simTime, fishOut.bobberXZ, fishOut.rippleStrength, fishOut.splashAge, fishOut.splashXZ);
    creatures.update(simTime, fishOut.bobberXZ, castActive);

    // Subtle rim spotlight boost on the mid-air hoisted turtle during climax (especially vivid in dusk & moonlight!)
    const inSpotlight = castActive && castProgress >= 0.38 && castProgress <= 0.78;
    catchSpotlight.intensity = inSpotlight ? (currentMood === 2 ? 2.4 : 1.15) : 0.0;
    catchSpotlight.color.setHex(currentMood === 2 ? 0xd2e7ff : 0xfff0cc);

    // Update Zen vermilion-seal catch banner
    if (fishOut.showBanner) {
      const spec = COLLECTIBLE_TURTLES[fishOut.activeSpeciesId];
      catchOrderEl.textContent = `第 ${fishOut.bannerOrder} 只`;
      catchNameEl.textContent = spec.name;
      catchBlessingEl.textContent = spec.blessing;
      catchBanner.classList.add('visible');
    } else {
      catchBanner.classList.remove('visible');
    }

    // Animate moonlight fireflies when in Mood 2
    if (fireflies.visible) {
      for (let i = 0; i < FIREFLY_COUNT; i++) {
        const f = fireflySeeds[i];
        fireflyDummy.position.set(
          f.x + Math.sin(simTime * 0.75 + f.ph) * 0.48,
          f.y + Math.sin(simTime * 1.45 + f.ph * 1.3) * 0.25,
          f.z + Math.cos(simTime * 0.68 + f.ph) * 0.45
        );
        const pulse = 0.55 + 0.55 * Math.sin(simTime * 3.1 + f.ph * 2.1);
        fireflyDummy.scale.setScalar(pulse);
        fireflyDummy.updateMatrix();
        fireflies.setMatrixAt(i, fireflyDummy.matrix);
      }
      fireflies.instanceMatrix.needsUpdate = true;
    }

    audio.update(dt);
  };

  // =========================================================================
  // 6. INTERACTION: BUTTONS, HOTKEYS & RAYCAST CLICK-ON-POND TO CAST
  // =========================================================================
  camButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = Number(btn.dataset.view) as ViewId;
      setView(v, false);
    });
  });

  moodButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = Number(btn.dataset.mood) as MoodId;
      applyMood(m);
    });
  });

  castBtn.addEventListener('click', () => triggerCast());
  hideHudBtn.addEventListener('click', () => toggleHud(true));
  restoreHudBtn.addEventListener('click', () => toggleHud(false));

  audioBtn.addEventListener('click', () => {
    const on = audio.toggle();
    audioBtn.classList.toggle('playing', on);
    audioLabel.textContent = on ? '禅音开' : '禅音';
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Space') {
      e.preventDefault();
      triggerCast();
    } else if (e.key === '1') {
      setView(1, false);
    } else if (e.key === '2') {
      setView(2, false);
    } else if (e.key === '3') {
      setView(3, false);
    } else if (e.key === '4') {
      setView(4, false);
    } else if (e.key === 'm' || e.key === 'M') {
      applyMood(((currentMood + 1) % 3) as MoodId);
    } else if (e.key === 'h' || e.key === 'H') {
      toggleHud();
    }
  });

  // Click directly on the emerald wishing pond water to cast! (Distinguishes clean click from OrbitControls drag)
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownXY: [number, number] | null = null;

  const hitsPond = (clientX: number, clientY: number): boolean => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(pond.waterMesh, false);
    return hits.length > 0;
  };

  canvas.addEventListener('pointerdown', (e) => {
    pointerDownXY = [e.clientX, e.clientY];
    camTransition.active = false;
  });

  canvas.addEventListener('pointermove', (e) => {
    canvas.classList.toggle('pond-hover', hitsPond(e.clientX, e.clientY));
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!pointerDownXY) return;
    const dist = Math.hypot(e.clientX - pointerDownXY[0], e.clientY - pointerDownXY[1]);
    pointerDownXY = null;
    if (dist < 6 && hitsPond(e.clientX, e.clientY)) {
      triggerCast();
    }
  });

  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
  });

  // =========================================================================
  // 7. DETERMINISTIC CHROME METAL QA HOOKS
  // =========================================================================
  let smoothedFps = 60;
  let lastFrameMs = performance.now();

  const renderOnce = () => {
    composer.render();
  };

  window.__setDioramaState = (patch: DioramaStatePatch) => {
    if (typeof patch.mood === 'number') {
      applyMood(patch.mood);
    }
    if (typeof patch.view === 'number') {
      setView(patch.view, true);
    }
    if (typeof patch.turtleIndex === 'number') {
      currentTurtleIndex = ((((Math.floor(patch.turtleIndex) % 5) + 5) % 5) as CollectibleTurtleId);
    }
    if (typeof patch.castActive === 'boolean') {
      castActive = patch.castActive;
      if (!castActive && typeof patch.castProgress !== 'number') {
        castProgress = 0.0;
      }
    }
    if (typeof patch.castProgress === 'number') {
      castProgress = THREE.MathUtils.clamp(patch.castProgress, 0, 1);
    }
    if (typeof patch.paused === 'boolean') {
      paused = patch.paused;
    }
    if (typeof patch.time === 'number') {
      simTime = patch.time;
    }
    updateHudCastState();
    // Snap catchBanner immediately without transition ghosting during deterministic QA state jumps
    catchBanner.style.transition = 'none';
    evaluateWorld(0);
    void catchBanner.offsetWidth;
    catchBanner.style.transition = '';
    renderOnce();
  };

  window.__triggerCast = (turtleIndex?: number) => {
    triggerCast(turtleIndex);
    evaluateWorld(0);
    renderOnce();
  };

  window.__advanceSimulation = (dt: number) => {
    const step = Math.max(0, dt);
    simTime += step;
    evaluateWorld(step);
    renderOnce();
  };

  window.__setCameraPose = (pose: CameraPosePatch) => {
    camTransition.active = false;
    camera.position.set(...pose.position);
    controls.target.set(...pose.target);
    controls.update();
    renderOnce();
  };

  window.__getDioramaMetrics = (): DioramaMetrics => ({
    fps: Math.round(smoothedFps),
    triangles: sceneTriangles,
    drawCalls: sceneDrawCalls,
    view: currentView,
    mood: currentMood,
    castActive,
    castProgress: Number(castProgress.toFixed(3)),
    caughtCount,
    turtleCount: creatures.turtleCount,
    koiCount: creatures.koiCount,
  });

  // =========================================================================
  // 8. INITIALIZE DEFAULT HERO STATE & MAIN LOOP
  // =========================================================================
  applyMood(0);
  setView(1, true);
  evaluateWorld(0);

  const tick = (nowMs: number) => {
    requestAnimationFrame(tick);
    const rawDt = (nowMs - lastFrameMs) / 1000;
    lastFrameMs = nowMs;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    smoothedFps = THREE.MathUtils.lerp(smoothedFps, 1 / Math.max(rawDt, 0.004), 0.08);

    if (camTransition.active) {
      camTransition.t = Math.min(1, camTransition.t + dt / camTransition.duration);
      const ease = 1 - Math.pow(1 - camTransition.t, 3);
      camera.position.lerpVectors(camTransition.fromPos, camTransition.toPos, ease);
      controls.target.lerpVectors(camTransition.fromTarget, camTransition.toTarget, ease);
      camera.fov = THREE.MathUtils.lerp(camTransition.fromFov, camTransition.toFov, ease);
      camera.updateProjectionMatrix();
      if (camTransition.t >= 1) camTransition.active = false;
    }

    controls.update();

    if (!paused) {
      simTime += dt;
      evaluateWorld(dt);
    }

    renderOnce();
  };

  requestAnimationFrame(tick);
}

main();
