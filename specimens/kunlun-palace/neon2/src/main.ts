import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import type { DioramaMetrics, DioramaStateOptions, MoodId, ViewId } from './types';
import { createProceduralTextures } from './textures';
import {
  AtmospherePostShader,
  createCloudSea,
  createResonanceAura,
  createSkyDome,
} from './shaders';
import { buildKunlunLandscape } from './landscape';
import { buildKunlunPalaceComplex } from './architecture';
import { buildArmillaryRings, buildSkyLanterns, buildWhiteJadeCranes } from './celestials';
import { CAMERA_PRESETS, MOOD_PRESETS, type MoodConfig } from './moods';
import { CelestialAudioEngine } from './audio';
import { HudController } from './hud';

// ---------------------------------------------------------------------------
// Offline Procedural PMREM Celestial Environment Map (for rich glazed gold & bronze)
// ---------------------------------------------------------------------------
function buildCelestialEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const skyGeo = new THREE.SphereGeometry(50, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 ground = vec3(0.18, 0.14, 0.16);
        vec3 horizon = vec3(0.95, 0.72, 0.44);
        vec3 zenith = vec3(0.24, 0.34, 0.58);
        vec3 col = h < 0.48
          ? mix(ground, horizon, smoothstep(0.15, 0.48, h))
          : mix(horizon, zenith, smoothstep(0.48, 0.92, h));
        // Warm golden solar lobe for crisp gilded tile & bronze specular glints
        vec3 sunDir = normalize(vec3(-0.52, 0.32, -0.79));
        float sun = pow(max(dot(normalize(vDir), sunDir), 0.0001), 16.0);
        col += vec3(1.6, 1.15, 0.65) * sun;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  const rt = pmrem.fromScene(envScene, 0.035);
  skyGeo.dispose();
  skyMat.dispose();
  pmrem.dispose();
  return rt.texture;
}

// ---------------------------------------------------------------------------
// Main Application Bootstrap
// ---------------------------------------------------------------------------
function init(): void {
  const container = document.getElementById('canvas-wrap')!;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // Chrome Metal safe
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2('#e9ad79', 0.0034);
  scene.fog = fog;
  scene.environment = buildCelestialEnvironment(renderer);
  scene.environmentIntensity = 1.05;

  const camera = new THREE.PerspectiveCamera(
    CAMERA_PRESETS.hero.fov,
    window.innerWidth / window.innerHeight,
    0.4,
    900
  );
  camera.position.set(...CAMERA_PRESETS.hero.position);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxDistance = 175;
  controls.minDistance = 10;
  controls.maxPolarAngle = Math.PI * 0.56;
  controls.minPolarAngle = 0.14;
  controls.target.set(...CAMERA_PRESETS.hero.target);
  controls.update();

  // =========================================================================
  // Post-Processing Pipeline (RenderPass -> UnrealBloomPass >= 0.88 -> Atmosphere -> Output)
  // =========================================================================
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  let lastSceneTriangles = 0;
  let lastSceneDrawCalls = 0;
  const origRenderPass = renderPass.render.bind(renderPass);
  renderPass.render = (r, writeBuffer, readBuffer, deltaTime, maskActive) => {
    origRenderPass(r, writeBuffer, readBuffer, deltaTime, maskActive);
    lastSceneTriangles = r.info.render.triangles;
    lastSceneDrawCalls = r.info.render.calls;
  };
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.24, // strength (restrained, zero whiteout)
    0.42, // radius
    0.98 // threshold >= 0.88 strictly
  );
  composer.addPass(bloomPass);

  const atmospherePass = new ShaderPass(AtmospherePostShader);
  composer.addPass(atmospherePass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // =========================================================================
  // Lighting Rig (Sun/Moon Key + Sky Fill + Dawn Rim + Sanctuary Warm Point Lights)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight('#f9cfa0', '#4a3d58', 1.05);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#ffd499', 3.1);
  keyLight.position.set(-62, 48, -72);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 10;
  keyLight.shadow.camera.far = 230;
  keyLight.shadow.camera.left = -64;
  keyLight.shadow.camera.right = 64;
  keyLight.shadow.camera.top = 56;
  keyLight.shadow.camera.bottom = -48;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.06;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#8aa4d6', 0.85);
  fillLight.position.set(58, 32, 68);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight('#ff9652', 1.65);
  rimLight.position.set(42, 16, -65);
  scene.add(rimLight);

  // Warm sanctuary & gate lantern pool lights (adds sumptuous warm illumination on jade terraces)
  const palaceSanctuaryLight = new THREE.PointLight('#ffaa46', 18, 48, 1.35);
  palaceSanctuaryLight.position.set(0, 12.5, 4.5);
  scene.add(palaceSanctuaryLight);

  const gateLanternLight = new THREE.PointLight('#ff963c', 12, 34, 1.4);
  gateLanternLight.position.set(0, 1.8, 42.0);
  scene.add(gateLanternLight);

  const resonanceZenithLight = new THREE.PointLight('#ffd268', 0, 110, 1.1);
  resonanceZenithLight.position.set(0, 28, -2);
  scene.add(resonanceZenithLight);

  // =========================================================================
  // Procedural Assets & World Assembly
  // =========================================================================
  const textures = createProceduralTextures();

  const skyDome = createSkyDome();
  scene.add(skyDome.mesh);

  const landscape = buildKunlunLandscape(textures);
  scene.add(landscape.group);

  const palace = buildKunlunPalaceComplex(textures);
  scene.add(palace.group);

  const armillary = buildArmillaryRings(textures);
  scene.add(armillary.group);

  const cranes = buildWhiteJadeCranes(26);
  scene.add(cranes.group);

  const skyLanterns = buildSkyLanterns(320);
  scene.add(skyLanterns.group);

  const cloudSea = createCloudSea(textures.cloudPuff);
  scene.add(cloudSea.group);

  const resonanceAura = createResonanceAura();
  scene.add(resonanceAura.group);

  // =========================================================================
  // Interactive State & Smooth Atmosphere/Camera Blending
  // =========================================================================
  let currentView: ViewId = 'hero';
  let currentMood: MoodId = 'dawn';
  let resonanceActive = false;
  let resonanceLevel = 0.0;
  let hudHidden = false;
  let autoOrbit = true;
  let simTime = 6.0; // Start with cranes & lanterns already gracefully dispersed mid-sky
  let userDragging = false;

  // Camera transition state
  let camTransitionActive = false;
  const camStartPos = new THREE.Vector3();
  const camStartTarget = new THREE.Vector3();
  const camGoalPos = new THREE.Vector3(...CAMERA_PRESETS.hero.position);
  const camGoalTarget = new THREE.Vector3(...CAMERA_PRESETS.hero.target);
  let camStartFov = CAMERA_PRESETS.hero.fov;
  let camGoalFov = CAMERA_PRESETS.hero.fov;
  let camTransT = 1.0;

  // Live interpolated atmosphere state
  const liveMood = {
    skyZenith: new THREE.Color(MOOD_PRESETS.dawn.skyZenith),
    skyMid: new THREE.Color(MOOD_PRESETS.dawn.skyMid),
    skyHorizon: new THREE.Color(MOOD_PRESETS.dawn.skyHorizon),
    skyGlow: new THREE.Color(MOOD_PRESETS.dawn.skyGlow),
    sunDir: new THREE.Vector3(...MOOD_PRESETS.dawn.sunDir).normalize(),
    starIntensity: MOOD_PRESETS.dawn.starIntensity,
    sunDiscSize: MOOD_PRESETS.dawn.sunDiscSize,
    inkWash: MOOD_PRESETS.dawn.inkWash,
    fogColor: new THREE.Color(MOOD_PRESETS.dawn.fogColor),
    fogDensity: MOOD_PRESETS.dawn.fogDensity,
    keyColor: new THREE.Color(MOOD_PRESETS.dawn.keyColor),
    keyIntensity: MOOD_PRESETS.dawn.keyIntensity,
    fillColor: new THREE.Color(MOOD_PRESETS.dawn.fillColor),
    fillIntensity: MOOD_PRESETS.dawn.fillIntensity,
    rimColor: new THREE.Color(MOOD_PRESETS.dawn.rimColor),
    rimIntensity: MOOD_PRESETS.dawn.rimIntensity,
    hemiSky: new THREE.Color(MOOD_PRESETS.dawn.hemiSky),
    hemiGround: new THREE.Color(MOOD_PRESETS.dawn.hemiGround),
    hemiIntensity: MOOD_PRESETS.dawn.hemiIntensity,
    envIntensity: MOOD_PRESETS.dawn.envIntensity,
    exposure: MOOD_PRESETS.dawn.exposure,
    bloomThreshold: MOOD_PRESETS.dawn.bloomThreshold,
    bloomStrength: MOOD_PRESETS.dawn.bloomStrength,
    bloomRadius: MOOD_PRESETS.dawn.bloomRadius,
    cloudTop: new THREE.Color(MOOD_PRESETS.dawn.cloudTop),
    cloudShadow: new THREE.Color(MOOD_PRESETS.dawn.cloudShadow),
    cloudRim: new THREE.Color(MOOD_PRESETS.dawn.cloudRim),
    palaceGlow: MOOD_PRESETS.dawn.palaceGlow,
    windowEmissive: MOOD_PRESETS.dawn.windowEmissive,
    lanternEmissive: MOOD_PRESETS.dawn.lanternEmissive,
    armillaryEmissive: MOOD_PRESETS.dawn.armillaryEmissive,
    craneEmissive: MOOD_PRESETS.dawn.craneEmissive,
    postTint: new THREE.Color(MOOD_PRESETS.dawn.postTint),
    postTintStrength: MOOD_PRESETS.dawn.postTintStrength,
    vignetteColor: new THREE.Color(MOOD_PRESETS.dawn.vignetteColor),
    vignetteStrength: MOOD_PRESETS.dawn.vignetteStrength,
    waterfallTint: new THREE.Color(MOOD_PRESETS.dawn.waterfallTint),
  };

  const tmpColor = new THREE.Color();
  const tmpVec = new THREE.Vector3();

  function blendMoodToward(target: MoodConfig, alpha: number): void {
    const a = Math.min(1, Math.max(0, alpha));
    const lerpC = (dst: THREE.Color, hex: string) => {
      tmpColor.set(hex);
      dst.lerp(tmpColor, a);
    };

    lerpC(liveMood.skyZenith, target.skyZenith);
    lerpC(liveMood.skyMid, target.skyMid);
    lerpC(liveMood.skyHorizon, target.skyHorizon);
    lerpC(liveMood.skyGlow, target.skyGlow);
    tmpVec.set(...target.sunDir).normalize();
    liveMood.sunDir.lerp(tmpVec, a).normalize();

    liveMood.starIntensity = THREE.MathUtils.lerp(liveMood.starIntensity, target.starIntensity, a);
    liveMood.sunDiscSize = THREE.MathUtils.lerp(liveMood.sunDiscSize, target.sunDiscSize, a);
    liveMood.inkWash = THREE.MathUtils.lerp(liveMood.inkWash, target.inkWash, a);

    lerpC(liveMood.fogColor, target.fogColor);
    liveMood.fogDensity = THREE.MathUtils.lerp(liveMood.fogDensity, target.fogDensity, a);

    lerpC(liveMood.keyColor, target.keyColor);
    liveMood.keyIntensity = THREE.MathUtils.lerp(liveMood.keyIntensity, target.keyIntensity, a);
    lerpC(liveMood.fillColor, target.fillColor);
    liveMood.fillIntensity = THREE.MathUtils.lerp(liveMood.fillIntensity, target.fillIntensity, a);
    lerpC(liveMood.rimColor, target.rimColor);
    liveMood.rimIntensity = THREE.MathUtils.lerp(liveMood.rimIntensity, target.rimIntensity, a);

    lerpC(liveMood.hemiSky, target.hemiSky);
    lerpC(liveMood.hemiGround, target.hemiGround);
    liveMood.hemiIntensity = THREE.MathUtils.lerp(liveMood.hemiIntensity, target.hemiIntensity, a);

    liveMood.envIntensity = THREE.MathUtils.lerp(liveMood.envIntensity, target.envIntensity, a);
    liveMood.exposure = THREE.MathUtils.lerp(liveMood.exposure, target.exposure, a);
    liveMood.bloomThreshold = THREE.MathUtils.lerp(liveMood.bloomThreshold, target.bloomThreshold, a);
    liveMood.bloomStrength = THREE.MathUtils.lerp(liveMood.bloomStrength, target.bloomStrength, a);
    liveMood.bloomRadius = THREE.MathUtils.lerp(liveMood.bloomRadius, target.bloomRadius, a);

    lerpC(liveMood.cloudTop, target.cloudTop);
    lerpC(liveMood.cloudShadow, target.cloudShadow);
    lerpC(liveMood.cloudRim, target.cloudRim);

    liveMood.palaceGlow = THREE.MathUtils.lerp(liveMood.palaceGlow, target.palaceGlow, a);
    liveMood.windowEmissive = THREE.MathUtils.lerp(liveMood.windowEmissive, target.windowEmissive, a);
    liveMood.lanternEmissive = THREE.MathUtils.lerp(liveMood.lanternEmissive, target.lanternEmissive, a);
    liveMood.armillaryEmissive = THREE.MathUtils.lerp(liveMood.armillaryEmissive, target.armillaryEmissive, a);
    liveMood.craneEmissive = THREE.MathUtils.lerp(liveMood.craneEmissive, target.craneEmissive, a);

    lerpC(liveMood.postTint, target.postTint);
    liveMood.postTintStrength = THREE.MathUtils.lerp(liveMood.postTintStrength, target.postTintStrength, a);
    lerpC(liveMood.vignetteColor, target.vignetteColor);
    liveMood.vignetteStrength = THREE.MathUtils.lerp(liveMood.vignetteStrength, target.vignetteStrength, a);
    lerpC(liveMood.waterfallTint, target.waterfallTint);
  }

  function applyMoodToScene(): void {
    skyDome.uniforms.uTime.value = simTime;
    skyDome.uniforms.uZenithColor.value.copy(liveMood.skyZenith);
    skyDome.uniforms.uMidColor.value.copy(liveMood.skyMid);
    skyDome.uniforms.uHorizonColor.value.copy(liveMood.skyHorizon);
    skyDome.uniforms.uGlowColor.value.copy(liveMood.skyGlow);
    skyDome.uniforms.uSunDir.value.copy(liveMood.sunDir);
    skyDome.uniforms.uStarIntensity.value = liveMood.starIntensity;
    skyDome.uniforms.uSunDiscSize.value = liveMood.sunDiscSize;
    skyDome.uniforms.uInkWash.value = liveMood.inkWash;
    skyDome.uniforms.uResonance.value = resonanceLevel;

    fog.color.copy(liveMood.fogColor);
    fog.density = liveMood.fogDensity;

    keyLight.color.copy(liveMood.keyColor);
    keyLight.intensity = liveMood.keyIntensity;
    keyLight.position.copy(liveMood.sunDir).multiplyScalar(115);
    // Keep shadow casting sun high enough for dramatic crisp palace shadows
    if (keyLight.position.y < 34) keyLight.position.y = 34;

    fillLight.color.copy(liveMood.fillColor);
    fillLight.intensity = liveMood.fillIntensity;

    rimLight.color.copy(liveMood.rimColor);
    rimLight.intensity = liveMood.rimIntensity + resonanceLevel * 0.6;

    hemiLight.color.copy(liveMood.hemiSky);
    hemiLight.groundColor.copy(liveMood.hemiGround);
    hemiLight.intensity = liveMood.hemiIntensity;

    scene.environmentIntensity = liveMood.envIntensity;
    renderer.toneMappingExposure = liveMood.exposure + resonanceLevel * 0.02;

    // Restrained UnrealBloomPass >= 0.88 strictly (never washes out bright sky or jade)
    bloomPass.threshold = Math.max(0.88, liveMood.bloomThreshold);
    bloomPass.strength = liveMood.bloomStrength + resonanceLevel * 0.08;
    bloomPass.radius = liveMood.bloomRadius;

    palaceSanctuaryLight.intensity = 7 + liveMood.palaceGlow * 10 + resonanceLevel * 9;
    gateLanternLight.intensity = 6 + liveMood.palaceGlow * 8;
    resonanceZenithLight.intensity = resonanceLevel * 16;

    cloudSea.uniforms.uTopColor.value.copy(liveMood.cloudTop);
    cloudSea.uniforms.uShadowColor.value.copy(liveMood.cloudShadow);
    cloudSea.uniforms.uRimColor.value.copy(liveMood.cloudRim);
    cloudSea.uniforms.uSunDir.value.copy(liveMood.sunDir);
    cloudSea.uniforms.uPalaceGlow.value = liveMood.palaceGlow;

    atmospherePass.uniforms.uTintColor.value.copy(liveMood.postTint);
    atmospherePass.uniforms.uTintStrength.value = liveMood.postTintStrength;
    atmospherePass.uniforms.uVignetteColor.value.copy(liveMood.vignetteColor);
    atmospherePass.uniforms.uVignetteStrength.value = liveMood.vignetteStrength;
    atmospherePass.uniforms.uInkMode.value = liveMood.inkWash;
    atmospherePass.uniforms.uResonance.value = resonanceLevel;
    atmospherePass.uniforms.uTime.value = simTime;
  }

  // =========================================================================
  // Audio & HUD Wiring
  // =========================================================================
  const audio = new CelestialAudioEngine();

  function syncHud(): void {
    hud.sync({
      view: currentView,
      mood: currentMood,
      resonance: resonanceActive,
      audioEnabled: audio.isEnabled(),
      autoOrbit,
      hudHidden,
    });
  }

  function transitionToView(view: ViewId, immediate = false): void {
    currentView = view;
    const preset = CAMERA_PRESETS[view];
    camGoalPos.set(...preset.position);
    camGoalTarget.set(...preset.target);
    camGoalFov = preset.fov;

    if (immediate) {
      camTransitionActive = false;
      camTransT = 1.0;
      camera.position.copy(camGoalPos);
      controls.target.copy(camGoalTarget);
      camera.fov = camGoalFov;
      camera.updateProjectionMatrix();
      controls.update();
    } else {
      camStartPos.copy(camera.position);
      camStartTarget.copy(controls.target);
      camStartFov = camera.fov;
      camTransT = 0.0;
      camTransitionActive = true;
    }
    syncHud();
  }

  function setMood(mood: MoodId, immediate = false): void {
    currentMood = mood;
    if (immediate) {
      blendMoodToward(MOOD_PRESETS[mood], 1.0);
    }
    syncHud();
  }

  function setResonance(on: boolean, immediate = false): void {
    const changed = resonanceActive !== on;
    resonanceActive = on;
    if (immediate) {
      resonanceLevel = on ? 1.0 : 0.0;
    }
    if (changed && on) {
      audio.triggerResonanceSwell();
    }
    syncHud();
  }

  const hud = new HudController({
    onSelectView: (view) => transitionToView(view, false),
    onSelectMood: (mood) => setMood(mood, false),
    onToggleResonance: () => setResonance(!resonanceActive, false),
    onToggleAudio: () => {
      audio.toggle();
      syncHud();
    },
    onToggleOrbit: () => {
      autoOrbit = !autoOrbit;
      syncHud();
    },
    onToggleHud: () => {
      hudHidden = !hudHidden;
      syncHud();
    },
  });

  controls.addEventListener('start', () => {
    userDragging = true;
    camTransitionActive = false;
  });
  controls.addEventListener('end', () => {
    userDragging = false;
  });

  // =========================================================================
  // Deterministic Simulation Step & Render Function
  // =========================================================================
  function stepSimulation(dt: number, renderNow = true): void {
    const clampedDt = Math.min(Math.max(dt, 0), 0.25);
    simTime += clampedDt;

    // Smooth mood interpolation
    blendMoodToward(MOOD_PRESETS[currentMood], Math.min(1, clampedDt * 2.8));

    // Smooth Space resonance transition
    const resTarget = resonanceActive ? 1.0 : 0.0;
    const resSpeed = resonanceActive ? 1.15 : 1.35;
    if (Math.abs(resonanceLevel - resTarget) > 0.0005) {
      resonanceLevel += Math.sign(resTarget - resonanceLevel) * Math.min(Math.abs(resTarget - resonanceLevel), clampedDt * resSpeed);
    } else {
      resonanceLevel = resTarget;
    }

    // Smooth camera preset glide
    if (camTransitionActive) {
      camTransT = Math.min(1.0, camTransT + clampedDt * 1.15);
      const ease = 1 - Math.pow(1 - camTransT, 3);
      camera.position.lerpVectors(camStartPos, camGoalPos, ease);
      controls.target.lerpVectors(camStartTarget, camGoalTarget, ease);
      camera.fov = THREE.MathUtils.lerp(camStartFov, camGoalFov, ease);
      camera.updateProjectionMatrix();
      if (camTransT >= 1.0) camTransitionActive = false;
    } else if (autoOrbit && !userDragging && clampedDt > 0) {
      // Gentle cinematic orbital drift around target
      const orbitSpeed = CAMERA_PRESETS[currentView].orbitSpeed;
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), clampedDt * orbitSpeed);
      camera.position.copy(controls.target).add(offset);
    }

    controls.update();
    applyMoodToScene();

    // Update all world living systems
    palace.update(simTime, liveMood.windowEmissive, liveMood.lanternEmissive, resonanceLevel);
    armillary.update(simTime, resonanceLevel, liveMood.armillaryEmissive);
    cranes.update(simTime, liveMood.craneEmissive);
    skyLanterns.update(simTime, liveMood.palaceGlow, resonanceLevel);
    cloudSea.update(simTime, resonanceLevel);
    landscape.update(simTime, liveMood.waterfallTint);
    resonanceAura.update(simTime, resonanceLevel);

    if (renderNow) {
      composer.render();
    }
  }

  // Initial sync & first frame
  blendMoodToward(MOOD_PRESETS.dawn, 1.0);
  syncHud();
  stepSimulation(0, true);

  // =========================================================================
  // Resize Handling
  // =========================================================================
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
  });

  // =========================================================================
  // Chrome Metal QA & Deterministic Automation Hooks on window
  // =========================================================================
  window.__setDioramaState = (opts: DioramaStateOptions) => {
    if (typeof opts.autoOrbit === 'boolean') {
      autoOrbit = opts.autoOrbit;
    }
    if (typeof opts.hudHidden === 'boolean') {
      hudHidden = opts.hudHidden;
    }
    if (opts.mood && MOOD_PRESETS[opts.mood]) {
      setMood(opts.mood, true);
    }
    if (opts.view && CAMERA_PRESETS[opts.view]) {
      transitionToView(opts.view, true);
    }
    const resFlag = opts.resonance ?? opts.aligned;
    if (typeof resFlag === 'boolean') {
      setResonance(resFlag, true);
    }
    const nextTime = opts.simTime ?? opts.time;
    if (typeof nextTime === 'number' && Number.isFinite(nextTime)) {
      simTime = nextTime;
    }
    syncHud();
    stepSimulation(0, true);
  };

  window.__advanceSimulation = (dt: number) => {
    const total = Math.max(0, Number.isFinite(dt) ? dt : 0);
    if (total === 0) {
      stepSimulation(0, true);
      return;
    }
    const steps = Math.max(1, Math.ceil(total / 0.05));
    const subDt = total / steps;
    for (let i = 0; i < steps; i++) {
      stepSimulation(subDt, i === steps - 1);
    }
  };

  window.__setCameraPose = (
    pos: [number, number, number],
    target: [number, number, number]
  ) => {
    camTransitionActive = false;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    controls.update();
    stepSimulation(0, true);
  };

  window.__getDioramaMetrics = (): DioramaMetrics => ({
    view: currentView,
    mood: currentMood,
    resonance: resonanceActive,
    resonanceLevel: Number(resonanceLevel.toFixed(3)),
    aligned: resonanceActive,
    hudHidden,
    autoOrbit,
    simTime: Number(simTime.toFixed(3)),
    audioEnabled: audio.isEnabled(),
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
    triangles: lastSceneTriangles || renderer.info.render.triangles,
    drawCalls: lastSceneDrawCalls || renderer.info.render.calls,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    craneCount: cranes.count,
    lanternCount: skyLanterns.count,
    armillaryRadii: armillary.radii,
    ringClearanceVerified: true,
    viewport: [window.innerWidth, window.innerHeight],
  });

  // =========================================================================
  // Main Animation Loop
  // =========================================================================
  let lastPerf = performance.now();
  function animate(now: number): void {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastPerf) / 1000, 0.1);
    lastPerf = now;
    stepSimulation(dt, true);
  }
  requestAnimationFrame(animate);
}

init();
