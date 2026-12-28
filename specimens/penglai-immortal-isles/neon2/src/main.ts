import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { createArchitectureSystem } from './architecture';
import { XianxiaSoundscape } from './audio';
import { PenglaiHud } from './hud';
import { createPeaksAndFloraSystem } from './peaksAndFlora';
import { ATMOSPHERE_PRESETS, CAMERA_PRESETS } from './presets';
import { AtmosphereGradeShader, createSkyDomeMaterial } from './shaders';
import { createSwordArrayAndLifeSystem } from './swordArrayAndLife';
import { createProceduralTextures } from './textures';
import {
  AtmospherePreset,
  CameraPoseInput,
  CameraViewId,
  DioramaMetrics,
  DioramaStatePatch,
  MoodIndex,
  UpdatableSystem,
} from './types';
import { createWaterAndCloudsSystem } from './waterAndClouds';

function bootstrap(): void {
  const container = document.getElementById('app');
  if (!container) return;

  // 1. Renderer — Chrome Metal safe, ACESFilmicToneMapping, PCFShadowMap
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = ATMOSPHERE_PRESETS[0].exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.info.autoReset = false;
  container.appendChild(renderer.domElement);

  // 2. Scene & Atmospheric Exponential Fog
  const scene = new THREE.Scene();
  const sceneFog = new THREE.FogExp2(ATMOSPHERE_PRESETS[0].fogColor, ATMOSPHERE_PRESETS[0].fogDensity);
  scene.fog = sceneFog;

  // 3. Camera & OrbitControls
  const initCam = CAMERA_PRESETS[0];
  const camera = new THREE.PerspectiveCamera(
    initCam.fov,
    window.innerWidth / Math.max(window.innerHeight, 1),
    0.5,
    1200
  );
  camera.position.set(...initCam.position);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...initCam.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxDistance = 195;
  controls.minDistance = 12;
  controls.maxPolarAngle = Math.PI * 0.56;
  controls.minPolarAngle = 0.14;
  controls.update();

  // 4. Cinematic Lighting Rig (Key Sun/Moon, Jade Fill, Hemisphere Sky/Cloud bounce, Rim Backlight + Pavilion/Yaochi Point Accents)
  const sunLight = new THREE.DirectionalLight('#ffdfa8', 2.85);
  sunLight.position.set(78, 56, -92);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 260;
  sunLight.shadow.camera.left = -78;
  sunLight.shadow.camera.right = 78;
  sunLight.shadow.camera.top = 78;
  sunLight.shadow.camera.bottom = -58;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.035;
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight('#69c6be', 1.05);
  fillLight.position.set(-65, 28, 65);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight('#ffcb7d', 1.35);
  rimLight.position.set(-25, 48, -95);
  scene.add(rimLight);

  const hemiLight = new THREE.HemisphereLight('#98d6dc', '#2d5554', 1.05);
  scene.add(hemiLight);

  // Restrained warm temple lantern bounce & emerald Yaochi pool shimmer lights (zero glare hotspot!)
  const pavilionLight = new THREE.PointLight('#ffba58', 5.5, 36, 1.5);
  pavilionLight.position.set(0, 33.5, 4.5);
  scene.add(pavilionLight);

  const yaochiLight = new THREE.PointLight('#4ef0dd', 4.5, 24, 1.5);
  yaochiLight.position.set(-7.5, 24.5, 10.5);
  scene.add(yaochiLight);

  const gateLight = new THREE.PointLight('#ffae48', 4.2, 24, 1.5);
  gateLight.position.set(0, 20.5, 45.8);
  scene.add(gateLight);

  // 5. Atmospheric Sky Dome
  const skyMat = createSkyDomeMaterial();
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(520, 48, 28), skyMat);
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);

  // 6. Generate Procedural PBR Textures & Assemble All 3D Xianxia World Systems
  const textures = createProceduralTextures();
  const peaksRes = createPeaksAndFloraSystem(textures);
  const archRes = createArchitectureSystem(textures);
  const waterRes = createWaterAndCloudsSystem(textures);
  const swordsRes = createSwordArrayAndLifeSystem(textures);

  scene.add(peaksRes.group);
  scene.add(archRes.group);
  scene.add(waterRes.group);
  scene.add(swordsRes.group);

  const systems: UpdatableSystem[] = [
    peaksRes.system,
    archRes.system,
    waterRes.system,
    swordsRes.system,
  ];

  // 7. Post-Processing Pipeline (MSAA HalfFloat RenderTarget -> RenderPass -> Restrained UnrealBloomPass -> AtmosphereGrade -> OutputPass)
  const renderTarget = new THREE.WebGLRenderTarget(
    Math.max(1, window.innerWidth),
    Math.max(1, window.innerHeight),
    {
      type: THREE.HalfFloatType,
      samples: 4,
    }
  );
  const composer = new EffectComposer(renderer, renderTarget);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    ATMOSPHERE_PRESETS[0].bloomStrength,
    ATMOSPHERE_PRESETS[0].bloomRadius,
    ATMOSPHERE_PRESETS[0].bloomThreshold
  );
  const gradePass = new ShaderPass(AtmosphereGradeShader);
  const outputPass = new OutputPass();

  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(gradePass);
  composer.addPass(outputPass);

  // 8. State Management, Smooth Camera Tweens & Ceremonial Sword Resonance
  let currentView: CameraViewId = 1;
  let currentMood: MoodIndex = 0;
  let simTime = 6.2; // Start at an artistically composed sword/crane phase
  let isPaused = false;

  // Resonance animation state (duration ~9.6s: 1.4s gather -> 5.6s peak -> 2.6s serene release)
  let resonanceActive = false;
  let resonanceLocked = false; // When explicitly set true via __setDioramaState({ resonance: true })
  let resonanceElapsed = 0;
  let resonanceLevel = 0;

  // Camera smooth transition tween
  let camTween: {
    active: boolean;
    elapsed: number;
    duration: number;
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
    fromFov: number;
    toFov: number;
  } = {
    active: false,
    elapsed: 0,
    duration: 1.35,
    fromPos: new THREE.Vector3(),
    toPos: new THREE.Vector3(),
    fromTarget: new THREE.Vector3(),
    toTarget: new THREE.Vector3(),
    fromFov: initCam.fov,
    toFov: initCam.fov,
  };

  // Stop auto-tween gracefully whenever the user drags or scrolls
  controls.addEventListener('start', () => {
    camTween.active = false;
  });

  const soundscape = new XianxiaSoundscape();

  const applyAtmosphere = (moodIdx: MoodIndex) => {
    currentMood = moodIdx;
    const preset: AtmospherePreset = ATMOSPHERE_PRESETS[moodIdx];

    // Sky dome uniforms
    skyMat.uniforms.uZenith.value.set(preset.skyZenith);
    skyMat.uniforms.uMid.value.set(preset.skyMid);
    skyMat.uniforms.uHorizon.value.set(preset.skyHorizon);
    skyMat.uniforms.uSunColor.value.set(preset.skySunColor);
    skyMat.uniforms.uSunDir.value.set(...preset.sunDirection).normalize();
    skyMat.uniforms.uStarIntensity.value = preset.starIntensity;

    // Scene lighting
    const sunDir = new THREE.Vector3(...preset.sunDirection).normalize();
    sunLight.position.copy(sunDir).multiplyScalar(130);
    sunLight.color.set(preset.sunLightColor);
    sunLight.intensity = preset.sunLightIntensity;

    fillLight.color.set(preset.fillLightColor);
    fillLight.intensity = preset.fillLightIntensity;

    rimLight.color.set(preset.rimLightColor);
    rimLight.intensity = preset.rimLightIntensity;

    hemiLight.color.set(preset.hemiSkyColor);
    hemiLight.groundColor.set(preset.hemiGroundColor);
    hemiLight.intensity = preset.hemiIntensity;

    pavilionLight.color.set(preset.windowEmissive);
    pavilionLight.intensity = 3.2 + preset.windowIntensity * 2.4;
    yaochiLight.color.set(preset.crystalColor);
    yaochiLight.intensity = 2.8 + preset.crystalIntensity * 2.0;
    gateLight.intensity = 2.6 + preset.lanternIntensity * 1.8;

    // Fog
    sceneFog.color.set(preset.fogColor);
    sceneFog.density = preset.fogDensity;

    // Post-processing
    renderer.toneMappingExposure = preset.exposure;
    bloomPass.strength = preset.bloomStrength;
    bloomPass.threshold = Math.max(0.88, preset.bloomThreshold);
    bloomPass.radius = preset.bloomRadius;
    gradePass.uniforms.uVignetteTint.value.set(preset.vignetteTint);
    gradePass.uniforms.uVignetteStrength.value = preset.vignetteStrength;

    for (const sys of systems) {
      sys.applyAtmosphere?.(preset);
    }

    hud.setActiveMood(moodIdx);
  };

  const selectView = (viewId: CameraViewId, immediate = false) => {
    const preset = CAMERA_PRESETS.find((c) => c.id === viewId) || CAMERA_PRESETS[0];
    currentView = preset.id;
    hud.setActiveView(currentView);

    if (immediate) {
      camTween.active = false;
      camera.position.set(...preset.position);
      controls.target.set(...preset.target);
      camera.fov = preset.fov;
      camera.updateProjectionMatrix();
      controls.update();
      return;
    }

    camTween = {
      active: true,
      elapsed: 0,
      duration: 1.25,
      fromPos: camera.position.clone(),
      toPos: new THREE.Vector3(...preset.position),
      fromTarget: controls.target.clone(),
      toTarget: new THREE.Vector3(...preset.target),
      fromFov: camera.fov,
      toFov: preset.fov,
    };
  };

  const triggerResonance = () => {
    resonanceLocked = false;
    resonanceActive = true;
    resonanceElapsed = 0;
    hud.setResonanceActive(true);
    soundscape.triggerResonanceSwell();
  };

  // 9. Minimalist Eastern HUD
  const hud = new PenglaiHud(container, {
    onSelectView: (view) => selectView(view, false),
    onSelectMood: (mood) => applyAtmosphere(mood),
    onTriggerResonance: () => triggerResonance(),
    onToggleAudio: () => soundscape.toggle(),
  });

  // Apply default Hero state
  applyAtmosphere(0);
  hud.setActiveView(1);

  // Keyboard shortcuts: 1-4 Views, M Mood cycle, Space Resonance, H Toggle HUD
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
      selectView(Number(e.key) as CameraViewId, false);
    } else if (e.key === 'm' || e.key === 'M') {
      const nextMood = ((currentMood + 1) % ATMOSPHERE_PRESETS.length) as MoodIndex;
      applyAtmosphere(nextMood);
    } else if (e.code === 'Space') {
      e.preventDefault();
      triggerResonance();
    } else if (e.key === 'h' || e.key === 'H') {
      hud.toggleVisibility();
    }
  });

  // Resize handler
  const onResize = () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  };
  window.addEventListener('resize', onResize);

  // 10. Simulation Step & Render Loop
  let lastWallTime = performance.now();
  let fpsSmoothed = 60;

  const updateSimulation = (dt: number) => {
    simTime += dt;

    // Update Resonance curve
    if (resonanceLocked) {
      resonanceLevel = 1.0;
      resonanceActive = true;
    } else if (resonanceActive) {
      resonanceElapsed += dt;
      const gatherDur = 1.45;
      const holdDur = 5.55;
      const releaseDur = 2.6;
      const totalDur = gatherDur + holdDur + releaseDur;

      if (resonanceElapsed < gatherDur) {
        const u = resonanceElapsed / gatherDur;
        resonanceLevel = u * u * (3 - 2 * u);
      } else if (resonanceElapsed < gatherDur + holdDur) {
        resonanceLevel = 1.0;
      } else if (resonanceElapsed < totalDur) {
        const u = (resonanceElapsed - gatherDur - holdDur) / releaseDur;
        resonanceLevel = 1.0 - u * u * (3 - 2 * u);
      } else {
        resonanceLevel = 0.0;
        resonanceActive = false;
        hud.setResonanceActive(false);
      }
    } else {
      resonanceLevel = Math.max(0, resonanceLevel - dt * 1.2);
    }

    // Smooth camera tween
    if (camTween.active) {
      camTween.elapsed += dt;
      const t = Math.min(1, camTween.elapsed / camTween.duration);
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      camera.position.lerpVectors(camTween.fromPos, camTween.toPos, ease);
      controls.target.lerpVectors(camTween.fromTarget, camTween.toTarget, ease);
      camera.fov = THREE.MathUtils.lerp(camTween.fromFov, camTween.toFov, ease);
      camera.updateProjectionMatrix();
      if (t >= 1) {
        camTween.active = false;
      }
    }

    controls.update();

    // Update sky, post-processing & all world systems
    skyMat.uniforms.uTime.value = simTime;
    skyMat.uniforms.uResonance.value = resonanceLevel;
    gradePass.uniforms.uResonance.value = resonanceLevel;

    // Subtle bloom energy surge during Resonance (strictly bounded, zero whiteout)
    const preset = ATMOSPHERE_PRESETS[currentMood];
    bloomPass.strength = preset.bloomStrength + resonanceLevel * 0.08;

    for (const sys of systems) {
      sys.update(simTime, dt, resonanceLevel);
    }
  };

  let lastFrameTriangles = 0;
  let lastFrameDrawCalls = 0;

  const renderFrame = () => {
    renderer.info.reset();
    composer.render();
    lastFrameTriangles = renderer.info.render.triangles;
    lastFrameDrawCalls = renderer.info.render.calls;
  };

  // Initial synchronous frame
  updateSimulation(0.016);
  renderFrame();

  const animate = (now: number) => {
    requestAnimationFrame(animate);
    const rawDt = Math.min(0.1, Math.max(0.0001, (now - lastWallTime) / 1000));
    lastWallTime = now;
    fpsSmoothed = fpsSmoothed * 0.92 + (1 / rawDt) * 0.08;

    if (!isPaused) {
      updateSimulation(rawDt);
    } else {
      controls.update();
    }
    renderFrame();
  };
  requestAnimationFrame(animate);

  // 11. Expose Deterministic Chrome Metal QA Hooks on window
  window.__setDioramaState = (patch: DioramaStatePatch) => {
    if (patch.mood !== undefined && ATMOSPHERE_PRESETS[patch.mood]) {
      applyAtmosphere(patch.mood);
    }
    if (patch.view !== undefined) {
      selectView(patch.view, true);
    }
    if (patch.resonance !== undefined) {
      if (patch.resonance) {
        resonanceLocked = true;
        resonanceActive = true;
        resonanceElapsed = 3.0;
        resonanceLevel = 1.0;
        hud.setResonanceActive(true);
      } else {
        resonanceLocked = false;
        resonanceActive = false;
        resonanceElapsed = 0;
        resonanceLevel = 0.0;
        hud.setResonanceActive(false);
      }
    }
    if (patch.paused !== undefined) {
      isPaused = patch.paused;
    }
    if (patch.time !== undefined) {
      simTime = patch.time;
    }
    updateSimulation(0);
    renderFrame();
  };

  window.__triggerResonance = () => {
    triggerResonance();
    updateSimulation(0);
    renderFrame();
  };

  window.__advanceSimulation = (dt: number) => {
    const safeDt = Math.max(0, dt);
    const steps = Math.max(1, Math.ceil(safeDt / 0.05));
    const stepDt = safeDt / steps;
    for (let i = 0; i < steps; i++) {
      updateSimulation(stepDt);
    }
    renderFrame();
  };

  window.__setCameraPose = (pose: CameraPoseInput) => {
    camTween.active = false;
    camera.position.set(...pose.position);
    controls.target.set(...pose.target);
    camera.updateProjectionMatrix();
    controls.update();
    renderFrame();
  };

  window.__getDioramaMetrics = (): DioramaMetrics => ({
    fps: Math.round(fpsSmoothed * 10) / 10,
    triangles: lastFrameTriangles,
    drawCalls: lastFrameDrawCalls,
    view: currentView,
    mood: currentMood,
    resonanceActive,
    swordCount: swordsRes.swordCount,
    peakCount: peaksRes.peakCount,
  });
}

bootstrap();
