import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { CAMERA_PRESETS, MOODS } from './moods';
import { createTextureLibrary } from './textures';
import { AtmosphericVignetteShader, createSkyDomeMaterial } from './shaders';
import { createTerrainSystem } from './terrain';
import { createArchitectureSystem } from './architecture';
import { createCelestialSystem } from './celestial';
import { createHud } from './hud';
import { PenglaiSoundscape } from './audio';
import { CameraPoseInput, DioramaMetrics, DioramaStateInput, MoodConfig, MoodIndex, ViewIndex } from './types';

function init(): void {
  const mount = document.getElementById('app')!;
  const hudRoot = document.getElementById('hud')!;

  const width = window.innerWidth;
  const height = window.innerHeight;

  // --- Renderer (Chrome Metal WebGL2 safe: PCFShadowMap, ACESFilmic, no transmission MSAA conflicts) ---
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = MOODS[0].exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(MOODS[0].fogColor, MOODS[0].fogDensity);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(CAMERA_PRESETS[0].fov, width / height, 0.5, 950);
  camera.position.set(...CAMERA_PRESETS[0].position);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...CAMERA_PRESETS[0].target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.minDistance = 12;
  controls.maxDistance = 148;
  controls.maxPolarAngle = Math.PI * 0.62;
  controls.minPolarAngle = 0.14;
  controls.update();

  // --- Lighting Rig ---
  const keyLight = new THREE.DirectionalLight(MOODS[0].keyColor, MOODS[0].keyIntensity);
  keyLight.position.set(
    MOODS[0].sunDirection[0] * 110,
    MOODS[0].sunDirection[1] * 110,
    MOODS[0].sunDirection[2] * 110
  );
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 25;
  keyLight.shadow.camera.far = 230;
  const sc = 56;
  keyLight.shadow.camera.left = -sc;
  keyLight.shadow.camera.right = sc;
  keyLight.shadow.camera.top = sc;
  keyLight.shadow.camera.bottom = -sc;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.04;
  scene.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(MOODS[0].hemiSky, MOODS[0].hemiGround, MOODS[0].hemiIntensity);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(MOODS[0].rimColor, MOODS[0].rimIntensity);
  rimLight.position.set(...MOODS[0].rimPosition);
  scene.add(rimLight);

  // Subtle warm point light illuminating the Summit Grand Pavilion veranda & Yaochi plaza
  const palaceGlowLight = new THREE.PointLight('#ffb95c', 2.4, 34, 1.5);
  palaceGlowLight.position.set(0, 19.5, -2.5);
  scene.add(palaceGlowLight);

  const gateGlowLight = new THREE.PointLight('#ff9a44', 1.8, 22, 1.5);
  gateGlowLight.position.set(1.5, 8.2, 34.4);
  scene.add(gateGlowLight);

  // --- Procedural Textures & World Systems ---
  const textures = createTextureLibrary();

  // Celestial Sky Dome
  const skyMat = createSkyDomeMaterial();
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(480, 40, 28), skyMat);
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);

  const terrain = createTerrainSystem(textures);
  scene.add(terrain.group);

  const architecture = createArchitectureSystem(textures);
  scene.add(architecture.group);

  const celestial = createCelestialSystem(textures);
  scene.add(celestial.group);

  // --- Post-Processing Pipeline ---
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  let lastSceneTriangles = 0;
  let lastSceneDrawCalls = 0;
  const origRenderPassRender = renderPass.render.bind(renderPass);
  renderPass.render = (r, wb, rb, dt, ma) => {
    r.info.reset();
    origRenderPassRender(r, wb, rb, dt, ma);
    lastSceneTriangles = r.info.render.triangles;
    lastSceneDrawCalls = r.info.render.calls;
  };
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    MOODS[0].bloomStrength,
    MOODS[0].bloomRadius,
    MOODS[0].bloomThreshold
  );
  composer.addPass(bloomPass);

  const vignettePass = new ShaderPass(AtmosphericVignetteShader);
  composer.addPass(vignettePass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // --- Simulation State ---
  let currentView: ViewIndex = 1;
  let currentMood: MoodIndex = 0;
  let simTime = 0;
  let paused = false;

  // Resonance state: smooth ceremonial envelope (or locked active via QA hook)
  let resonanceFactor = 0;
  let resonanceTimer = 0;
  let resonanceLocked = false;
  const RESONANCE_DURATION = 10.5;

  // Smooth camera transition state
  let isTransitioningCam = false;
  const camStartPos = new THREE.Vector3();
  const camStartTarget = new THREE.Vector3();
  const camGoalPos = new THREE.Vector3(...CAMERA_PRESETS[0].position);
  const camGoalTarget = new THREE.Vector3(...CAMERA_PRESETS[0].target);
  let camStartFov = CAMERA_PRESETS[0].fov;
  let camGoalFov = CAMERA_PRESETS[0].fov;
  let camTransitionT = 1;

  // Interrupt smooth camera transition immediately if user manually orbits
  controls.addEventListener('start', () => {
    isTransitioningCam = false;
  });

  // --- Mood Application ---
  const tmpColor = new THREE.Color();
  const tmpColor2 = new THREE.Color();
  const tmpVec = new THREE.Vector3();

  const applyMood = (mood: MoodConfig, blend = 1.0) => {
    const lerpCol = (target: THREE.Color, hex: string) => {
      if (blend >= 0.999) target.set(hex);
      else target.lerp(tmpColor.set(hex), blend);
    };
    const lerpNum = (cur: number, dst: number) => (blend >= 0.999 ? dst : THREE.MathUtils.lerp(cur, dst, blend));

    // Sky
    lerpCol(skyMat.uniforms.uZenith.value, mood.skyZenith);
    lerpCol(skyMat.uniforms.uMid.value, mood.skyMid);
    lerpCol(skyMat.uniforms.uHorizon.value, mood.skyHorizon);
    lerpCol(skyMat.uniforms.uNadir.value, mood.skyNadir);
    lerpCol(skyMat.uniforms.uSunColor.value, mood.sunColor);
    tmpVec.set(...mood.sunDirection).normalize();
    if (blend >= 0.999) skyMat.uniforms.uSunDir.value.copy(tmpVec);
    else skyMat.uniforms.uSunDir.value.lerp(tmpVec, blend).normalize();
    skyMat.uniforms.uSunSize.value = lerpNum(skyMat.uniforms.uSunSize.value, mood.sunSize);
    skyMat.uniforms.uStarIntensity.value = lerpNum(skyMat.uniforms.uStarIntensity.value, mood.starIntensity);

    // Lights
    lerpCol(keyLight.color, mood.keyColor);
    keyLight.intensity = lerpNum(keyLight.intensity, mood.keyIntensity);
    const sunDirCur = skyMat.uniforms.uSunDir.value as THREE.Vector3;
    keyLight.position.set(sunDirCur.x * 110, Math.max(sunDirCur.y * 110, 26), sunDirCur.z * 110);

    lerpCol(hemiLight.color, mood.hemiSky);
    lerpCol(hemiLight.groundColor, mood.hemiGround);
    hemiLight.intensity = lerpNum(hemiLight.intensity, mood.hemiIntensity);

    lerpCol(rimLight.color, mood.rimColor);
    rimLight.intensity = lerpNum(rimLight.intensity, mood.rimIntensity);
    rimLight.position.lerp(tmpVec.set(...mood.rimPosition), blend >= 0.999 ? 1 : blend);

    // Fog & 3-layer misty Song ink-wash horizon mountain rings
    lerpCol(fog.color, mood.fogColor);
    fog.density = lerpNum(fog.density, mood.fogDensity);
    terrain.horizonMaterials.forEach((hm, idx) => {
      const targetHex = idx === 0 ? mood.horizonNearColor : mood.horizonFarColor;
      lerpCol(hm.uniforms.uColor.value, targetHex);
      lerpCol(hm.uniforms.uMistColor.value, mood.fogColor);
    });

    // Cloud sea
    for (const cm of terrain.cloudMaterials) {
      lerpCol(cm.uniforms.uCrestColor.value, mood.cloudCrest);
      lerpCol(cm.uniforms.uMidColor.value, mood.cloudMid);
      lerpCol(cm.uniforms.uTroughColor.value, mood.cloudTrough);
      lerpCol(cm.uniforms.uRimColor.value, mood.cloudRim);
      lerpCol(cm.uniforms.uFogColor.value, mood.fogColor);
      cm.uniforms.uSunDir.value.copy(sunDirCur);
    }

    // Waterfalls & Yaochi Pool & Mist
    lerpCol(terrain.waterfallMaterial.uniforms.uCoreColor.value, mood.waterfallCore);
    lerpCol(terrain.waterfallMaterial.uniforms.uFoamColor.value, mood.waterfallFoam);
    terrain.waterfallMaterial.uniforms.uGlow.value = lerpNum(
      terrain.waterfallMaterial.uniforms.uGlow.value,
      mood.waterfallGlow
    );
    lerpCol(terrain.mistMaterial.color, mood.waterfallFoam);
    lerpCol(terrain.poolMaterial.uniforms.uDeepColor.value, mood.poolDeep);
    lerpCol(terrain.poolMaterial.uniforms.uShallowColor.value, mood.poolShallow);
    lerpCol(terrain.poolMaterial.uniforms.uCausticColor.value, mood.poolCaustic);

    // Spirit-vein crystals
    lerpCol(terrain.crystalMaterial.uniforms.uGlowColor.value, mood.crystalColor);
    terrain.crystalMaterial.uniforms.uIntensity.value = lerpNum(
      terrain.crystalMaterial.uniforms.uIntensity.value,
      mood.crystalIntensity
    );

    // Architectural glowing windows, lanterns & palace point glow
    lerpCol(architecture.windowMaterial.emissive, mood.windowEmissive);
    architecture.windowMaterial.emissiveIntensity = lerpNum(
      architecture.windowMaterial.emissiveIntensity,
      mood.windowIntensity
    );
    lerpCol(architecture.lanternMaterial.emissive, mood.lanternColor);
    architecture.lanternMaterial.emissiveIntensity = lerpNum(
      architecture.lanternMaterial.emissiveIntensity,
      mood.lanternIntensity
    );
    palaceGlowLight.intensity = lerpNum(palaceGlowLight.intensity, mood.windowIntensity * 2.1);
    gateGlowLight.intensity = lerpNum(gateGlowLight.intensity, mood.lanternIntensity * 1.4);

    // Bagua Halo, Sword Trails, God-Rays
    lerpCol(celestial.baguaDiscMat.color, mood.baguaPrimary);
    lerpCol(celestial.baguaOuterMat.color, mood.baguaSecondary);
    celestial.baguaMetalMat.emissiveIntensity = lerpNum(
      celestial.baguaMetalMat.emissiveIntensity,
      0.55 + mood.baguaIntensity * 0.35 + resonanceFactor * 0.85
    );
    lerpCol(celestial.swordAuraMat.color, mood.swordAuraColor);
    lerpCol(celestial.swordTrailMat.uniforms.uPrimaryColor.value, mood.swordAuraColor);
    lerpCol(celestial.swordTrailMat.uniforms.uSecondaryColor.value, mood.swordTrailColor);
    celestial.swordTrailMat.uniforms.uGlow.value = lerpNum(
      celestial.swordTrailMat.uniforms.uGlow.value,
      mood.swordGlow
    );
    lerpCol(celestial.godRayMat.uniforms.uColor.value, mood.godRayColor);
    celestial.godRayMat.uniforms.uOpacity.value = lerpNum(
      celestial.godRayMat.uniforms.uOpacity.value,
      mood.godRayBaseOpacity
    );

    // Post-processing (restrained bloom threshold >= 0.88 prevents whiteout!)
    renderer.toneMappingExposure = lerpNum(renderer.toneMappingExposure, mood.exposure);
    bloomPass.threshold = Math.max(0.88, lerpNum(bloomPass.threshold, mood.bloomThreshold));
    bloomPass.strength = lerpNum(bloomPass.strength, mood.bloomStrength + resonanceFactor * 0.06);
    bloomPass.radius = lerpNum(bloomPass.radius, mood.bloomRadius);
    vignettePass.uniforms.uVignetteStrength.value = lerpNum(
      vignettePass.uniforms.uVignetteStrength.value,
      mood.vignetteStrength
    );
    lerpCol(tmpColor2.copy(vignettePass.uniforms.uTintColor.value), mood.tintColor);
    vignettePass.uniforms.uTintColor.value.copy(tmpColor2);
    vignettePass.uniforms.uTintStrength.value = lerpNum(
      vignettePass.uniforms.uTintStrength.value,
      mood.tintStrength
    );
  };

  // --- Audio & HUD ---
  const soundscape = new PenglaiSoundscape();

  const selectView = (view: ViewIndex, instant = false) => {
    currentView = view;
    const preset = CAMERA_PRESETS.find((p) => p.id === view) || CAMERA_PRESETS[0];
    if (instant) {
      isTransitioningCam = false;
      camera.position.set(...preset.position);
      controls.target.set(...preset.target);
      camera.fov = preset.fov;
      camera.updateProjectionMatrix();
      controls.update();
    } else {
      camStartPos.copy(camera.position);
      camStartTarget.copy(controls.target);
      camStartFov = camera.fov;
      camGoalPos.set(...preset.position);
      camGoalTarget.set(...preset.target);
      camGoalFov = preset.fov;
      camTransitionT = 0;
      isTransitioningCam = true;
    }
    hud.syncState(currentView, currentMood, resonanceFactor > 0.05 || resonanceTimer > 0, soundscape.isEnabled());
  };

  const selectMood = (mood: MoodIndex, instant = false) => {
    currentMood = mood;
    if (instant) {
      applyMood(MOODS[currentMood], 1.0);
    }
    hud.syncState(currentView, currentMood, resonanceFactor > 0.05 || resonanceTimer > 0, soundscape.isEnabled());
  };

  const triggerResonance = () => {
    resonanceLocked = false;
    resonanceTimer = RESONANCE_DURATION;
    soundscape.triggerResonanceSwell();
    hud.syncState(currentView, currentMood, true, soundscape.isEnabled());
  };

  const hud = createHud(hudRoot, {
    onSelectView: (v) => selectView(v, false),
    onSelectMood: (m) => selectMood(m, false),
    onTriggerResonance: () => triggerResonance(),
    onToggleAudio: () => soundscape.toggle(),
  });
  hud.syncState(currentView, currentMood, false, false);

  // --- Step Simulation & Render ---
  let smoothedFps = 60;
  let lastWallMs = performance.now();

  const stepSimulation = (dt: number) => {
    simTime += dt;

    // Update resonance envelope
    if (resonanceLocked) {
      resonanceFactor = 1.0;
    } else if (resonanceTimer > 0) {
      resonanceTimer = Math.max(0, resonanceTimer - dt);
      const elapsed = RESONANCE_DURATION - resonanceTimer;
      if (elapsed < 1.5) {
        resonanceFactor = Math.min(1, elapsed / 1.5);
      } else if (resonanceTimer < 2.2) {
        resonanceFactor = Math.max(0, resonanceTimer / 2.2);
      } else {
        resonanceFactor = 1.0;
      }
      if (resonanceTimer === 0) {
        resonanceFactor = 0;
        hud.syncState(currentView, currentMood, false, soundscape.isEnabled());
      }
    } else {
      resonanceFactor = Math.max(0, resonanceFactor - dt * 0.7);
    }

    // Smooth camera preset glide
    if (isTransitioningCam) {
      camTransitionT = Math.min(1, camTransitionT + dt * 0.85);
      const ease = camTransitionT < 0.5
        ? 4 * camTransitionT * camTransitionT * camTransitionT
        : 1 - Math.pow(-2 * camTransitionT + 2, 3) / 2;
      camera.position.lerpVectors(camStartPos, camGoalPos, ease);
      controls.target.lerpVectors(camStartTarget, camGoalTarget, ease);
      camera.fov = THREE.MathUtils.lerp(camStartFov, camGoalFov, ease);
      camera.updateProjectionMatrix();
      if (camTransitionT >= 1) isTransitioningCam = false;
    }

    controls.update();

    // Smooth mood interpolation during live interactive use
    applyMood(MOODS[currentMood], Math.min(1, dt * 3.2));

    skyMat.uniforms.uTime.value = simTime;
    skyMat.uniforms.uResonance.value = resonanceFactor;
    vignettePass.uniforms.uResonance.value = resonanceFactor;

    terrain.update(simTime, camera, resonanceFactor);
    architecture.update(simTime, camera, resonanceFactor);
    celestial.update(simTime, dt, resonanceFactor);
  };

  const renderFrame = () => {
    composer.render();
  };

  // --- Deterministic QA Hooks on window ---
  window.__setDioramaState = (state: DioramaStateInput) => {
    if (typeof state.paused === 'boolean') {
      paused = state.paused;
    }
    if (typeof state.view === 'number' && state.view >= 1 && state.view <= 4) {
      selectView(state.view, true);
    }
    if (typeof state.mood === 'number' && state.mood >= 0 && state.mood <= 2) {
      selectMood(state.mood, true);
    }
    if (typeof state.resonance === 'boolean') {
      resonanceLocked = state.resonance;
      resonanceTimer = state.resonance ? RESONANCE_DURATION : 0;
      resonanceFactor = state.resonance ? 1.0 : 0.0;
    }
    if (typeof state.time === 'number') {
      const delta = Math.max(0.5, Math.abs(state.time - simTime));
      simTime = state.time;
      // Snap mood & re-evaluate all animations + sword trails cleanly at exact timestamp!
      applyMood(MOODS[currentMood], 1.0);
      skyMat.uniforms.uTime.value = simTime;
      skyMat.uniforms.uResonance.value = resonanceFactor;
      vignettePass.uniforms.uResonance.value = resonanceFactor;
      terrain.update(simTime, camera, resonanceFactor);
      architecture.update(simTime, camera, resonanceFactor);
      celestial.update(simTime, delta, resonanceFactor);
    } else {
      applyMood(MOODS[currentMood], 1.0);
      skyMat.uniforms.uTime.value = simTime;
      skyMat.uniforms.uResonance.value = resonanceFactor;
      vignettePass.uniforms.uResonance.value = resonanceFactor;
      terrain.update(simTime, camera, resonanceFactor);
      architecture.update(simTime, camera, resonanceFactor);
      celestial.update(simTime, 0.35, resonanceFactor);
    }

    hud.syncState(currentView, currentMood, resonanceFactor > 0.05, soundscape.isEnabled());
    renderFrame();
  };

  window.__triggerResonance = () => {
    triggerResonance();
    resonanceFactor = 1.0;
    applyMood(MOODS[currentMood], 1.0);
    celestial.update(simTime, 0.35, resonanceFactor);
    renderFrame();
  };

  window.__advanceSimulation = (dt: number) => {
    const safeDt = Math.max(0, dt);
    const steps = Math.max(1, Math.min(60, Math.ceil(safeDt / 0.05)));
    const stepDt = safeDt / steps;
    for (let i = 0; i < steps; i++) {
      stepSimulation(stepDt);
    }
    renderFrame();
  };

  window.__setCameraPose = (pose: CameraPoseInput) => {
    isTransitioningCam = false;
    camera.position.set(...pose.position);
    controls.target.set(...pose.target);
    controls.update();
    renderFrame();
  };

  window.__getDioramaMetrics = (): DioramaMetrics => {
    return {
      fps: Math.round(smoothedFps),
      triangles: lastSceneTriangles,
      drawCalls: lastSceneDrawCalls,
      view: currentView,
      mood: currentMood,
      resonanceActive: resonanceFactor > 0.05,
      swordCount: celestial.swordCount,
      peakCount: terrain.peakCount,
    };
  };

  // --- Resize Handling ---
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  });

  // --- Initial crisp render & RAF loop ---
  applyMood(MOODS[0], 1.0);
  stepSimulation(0.016);
  renderFrame();

  const animate = (nowMs: number) => {
    requestAnimationFrame(animate);
    const rawDt = (nowMs - lastWallMs) / 1000;
    lastWallMs = nowMs;
    if (rawDt > 0.001 && rawDt < 0.5) {
      smoothedFps = smoothedFps * 0.9 + (1 / rawDt) * 0.1;
    }

    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    if (!paused) {
      stepSimulation(dt);
    } else {
      controls.update();
    }
    renderFrame();
  };
  requestAnimationFrame(animate);
}

init();
