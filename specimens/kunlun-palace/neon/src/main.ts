import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  CAMERA_PRESETS,
  CameraPoseInput,
  CameraPresetId,
  DioramaMetrics,
  DioramaStateInput,
  MOOD_LIST,
  MoodId,
} from './types';
import { createPalaceTextures } from './textures';
import { buildKunlunMountains } from './geometry/mountainsBuilder';
import { buildKunlunPalaceComplex } from './geometry/palaceBuilder';
import { buildCelestialArmillary } from './geometry/armillaryBuilder';
import { buildCloudSeaAndAtmosphere } from './environment/cloudSeaAndAtmosphere';
import { createBlendedMoodState, lerpMoodState, MOOD_PRESETS } from './moods';
import { createPostPipeline } from './postprocessing';
import { KunlunSoundscape } from './audio';
import { KunlunHud } from './ui';

/**
 * Generates an offline procedural PMREM sky/horizon environment map so gilded bronze rings,
 * glazed imperial gold roofs, and jade surfaces have cinema-grade specular reflections.
 */
function createProceduralEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const skyGeo = new THREE.SphereGeometry(50, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        float y = clamp(vPos.y, -1.0, 1.0);
        vec3 bot = vec3(0.28, 0.20, 0.26);
        vec3 hor = vec3(1.15, 0.80, 0.48);
        vec3 top = vec3(0.28, 0.42, 0.68);
        vec3 col = y > 0.0 ? mix(hor, top, pow(y, 0.65)) : mix(hor, bot, pow(-y, 0.6));
        float sun = pow(max(0.0, dot(vPos, normalize(vec3(-0.6, 0.25, -0.75)))), 14.0);
        col += vec3(1.6, 1.35, 0.88) * sun;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  const rt = pmrem.fromScene(envScene, 0.04);
  skyGeo.dispose();
  skyMat.dispose();
  pmrem.dispose();
  return rt.texture;
}

function bootstrap(): void {
  const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement;
  const hudRoot = document.getElementById('hud-root') as HTMLElement;

  const width = window.innerWidth || 1440;
  const height = window.innerHeight || 810;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  // Renderer configured for macOS Chrome Angle/Metal safety & ACES Filmic look
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = MOOD_PRESETS.dawn.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.info.autoReset = false;

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(MOOD_PRESETS.dawn.fogColor.getHex(), MOOD_PRESETS.dawn.fogDensity);
  scene.fog = fog;
  scene.environment = createProceduralEnvMap(renderer);
  scene.environmentIntensity = 0.72;

  // Camera & OrbitControls
  const heroPreset = CAMERA_PRESETS[0];
  const camera = new THREE.PerspectiveCamera(heroPreset.fov, width / height, 0.5, 1100);
  camera.position.set(...heroPreset.position);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(...heroPreset.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.65;
  controls.zoomSpeed = 0.85;
  controls.panSpeed = 0.65;
  controls.minDistance = 12;
  controls.maxDistance = 240;
  controls.maxPolarAngle = Math.PI * 0.56;
  controls.update();

  // Procedural PBR textures & 3D World Builders
  const textures = createPalaceTextures();
  const mountains = buildKunlunMountains(textures);
  const palace = buildKunlunPalaceComplex(textures);
  const armillary = buildCelestialArmillary(textures);
  const environment = buildCloudSeaAndAtmosphere(textures);

  scene.add(environment.group);
  scene.add(mountains.group);
  scene.add(palace.group);
  scene.add(armillary.group);

  // Cinema Lighting Rig
  const sunLight = new THREE.DirectionalLight(
    MOOD_PRESETS.dawn.sunLightColor,
    MOOD_PRESETS.dawn.sunLightIntensity
  );
  sunLight.position.copy(MOOD_PRESETS.dawn.sunLightPos);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 300;
  sunLight.shadow.camera.left = -88;
  sunLight.shadow.camera.right = 88;
  sunLight.shadow.camera.top = 74;
  sunLight.shadow.camera.bottom = -74;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.08;
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight(
    MOOD_PRESETS.dawn.fillLightColor,
    MOOD_PRESETS.dawn.fillLightIntensity
  );
  fillLight.position.set(82, 34, 78);
  scene.add(fillLight);

  const hemiLight = new THREE.HemisphereLight(
    MOOD_PRESETS.dawn.hemiSkyColor,
    MOOD_PRESETS.dawn.hemiGroundColor,
    MOOD_PRESETS.dawn.hemiIntensity
  );
  scene.add(hemiLight);

  // Warm sanctuary bounce point lights illuminating white-jade terraces, gate & star pagodas
  const palaceLights: THREE.PointLight[] = [];
  const lightPositions: Array<[number, number, number, number]> = [
    [0, 17.5, 6.5, 72],
    [0, 5.5, 60.0, 48],
    [-40, 16.0, -20.0, 52],
    [40, 16.0, -20.0, 52],
  ];
  for (const [lx, ly, lz, dist] of lightPositions) {
    const pl = new THREE.PointLight(
      MOOD_PRESETS.dawn.palacePointColor,
      MOOD_PRESETS.dawn.palacePointIntensity,
      dist,
      1.6
    );
    pl.position.set(lx, ly, lz);
    scene.add(pl);
    palaceLights.push(pl);
  }

  // Post-Processing Pipeline (Bloom threshold >= 0.88 + ACES + Golden Mist & Ink Vignette)
  const post = createPostPipeline(renderer, scene, camera, width, height);
  post.resize(width, height, pixelRatio);

  // Procedural Eastern Soundscape
  const soundscape = new KunlunSoundscape();

  // Application State
  let targetMood: MoodId = 'dawn';
  const blendedMood = createBlendedMoodState('dawn');
  let activeView: CameraPresetId = 'hero';
  let hudVisible = true;
  let simTime = 0;

  // Ceremonial Resonance Envelope (Space)
  let resonanceLockedValue: number | null = null;
  let resonanceTimer = -1;
  const resonanceDuration = 12.0;
  let resonanceLevel = 0;

  // Smooth Camera Transition State
  let camTransition: {
    elapsed: number;
    duration: number;
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
    fromFov: number;
    toFov: number;
  } | null = null;

  controls.addEventListener('start', () => {
    camTransition = null;
  });

  const syncHud = () => {
    hud.update({
      mood: targetMood,
      view: activeView,
      resonanceActive: resonanceLevel > 0.08 || resonanceTimer >= 0,
      audioEnabled: soundscape.isEnabled(),
      hudVisible,
    });
  };

  const applyCameraPreset = (presetId: CameraPresetId, immediate = false) => {
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    activeView = presetId;
    if (immediate) {
      camTransition = null;
      camera.position.set(...preset.position);
      controls.target.set(...preset.target);
      camera.fov = preset.fov;
      camera.updateProjectionMatrix();
      controls.update();
    } else {
      camTransition = {
        elapsed: 0,
        duration: 1.25,
        fromPos: camera.position.clone(),
        toPos: new THREE.Vector3(...preset.position),
        fromTarget: controls.target.clone(),
        toTarget: new THREE.Vector3(...preset.target),
        fromFov: camera.fov,
        toFov: preset.fov,
      };
    }
    syncHud();
  };

  const setMood = (mood: MoodId, immediate = false) => {
    if (!MOOD_PRESETS[mood]) return;
    targetMood = mood;
    soundscape.setMood(mood);
    if (immediate) {
      lerpMoodState(blendedMood, MOOD_PRESETS[mood], 1.0);
    }
    syncHud();
  };

  const cycleMood = () => {
    const idx = MOOD_LIST.findIndex((m) => m.id === targetMood);
    const next = MOOD_LIST[(idx + 1) % MOOD_LIST.length].id;
    setMood(next, false);
  };

  const triggerResonance = () => {
    resonanceLockedValue = null;
    resonanceTimer = 0;
    soundscape.triggerResonanceSwell();
    syncHud();
  };

  const toggleAudio = () => {
    soundscape.toggle();
    syncHud();
  };

  const toggleHud = () => {
    hudVisible = !hudVisible;
    syncHud();
  };

  const hud = new KunlunHud(hudRoot, {
    onSelectView: (v) => applyCameraPreset(v, false),
    onSelectMood: (m) => setMood(m, false),
    onTriggerResonance: () => triggerResonance(),
    onToggleAudio: () => toggleAudio(),
    onToggleHud: () => toggleHud(),
  });
  syncHud();

  // Keyboard Controls
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key === '1') applyCameraPreset('hero', false);
    else if (e.key === '2') applyCameraPreset('gate', false);
    else if (e.key === '3') applyCameraPreset('eaves', false);
    else if (e.key === '4') applyCameraPreset('zenith', false);
    else if (e.key === 'm' || e.key === 'M') cycleMood();
    else if (e.code === 'Space') {
      e.preventDefault();
      triggerResonance();
    } else if (e.key === 'a' || e.key === 'A') toggleAudio();
    else if (e.key === 'h' || e.key === 'H') toggleHud();
  });

  // Resize Handler
  window.addEventListener('resize', () => {
    const w = window.innerWidth || 1440;
    const h = window.innerHeight || 810;
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    post.resize(w, h, pr);
  });

  // Core Deterministic Simulation & Render Step
  const stepSimulation = (dt: number) => {
    const clampedDt = Math.min(Math.max(dt, 0), 0.25);
    simTime += clampedDt;

    // Update smooth mood transition
    lerpMoodState(blendedMood, MOOD_PRESETS[targetMood], 1 - Math.exp(-clampedDt * 2.8));

    // Update ceremonial Resonance envelope (Space)
    if (resonanceLockedValue !== null) {
      resonanceLevel = THREE.MathUtils.clamp(resonanceLockedValue, 0, 1);
    } else if (resonanceTimer >= 0) {
      resonanceTimer += clampedDt;
      if (resonanceTimer >= resonanceDuration) {
        resonanceTimer = -1;
        resonanceLevel = 0;
        syncHud();
      } else {
        // Smooth ease-in (2.2s), majestic aligned hold (5.4s), serene return (4.4s)
        if (resonanceTimer < 2.2) {
          resonanceLevel = resonanceTimer / 2.2;
        } else if (resonanceTimer < 7.6) {
          resonanceLevel = 1.0;
        } else {
          resonanceLevel = Math.max(0, 1.0 - (resonanceTimer - 7.6) / 4.4);
        }
      }
    } else {
      resonanceLevel = Math.max(0, resonanceLevel - clampedDt * 1.5);
    }

    // Update smooth camera glide if active
    if (camTransition) {
      camTransition.elapsed += clampedDt;
      const rawT = Math.min(1, camTransition.elapsed / camTransition.duration);
      const ease = 1 - Math.pow(1 - rawT, 3);
      camera.position.lerpVectors(camTransition.fromPos, camTransition.toPos, ease);
      controls.target.lerpVectors(camTransition.fromTarget, camTransition.toTarget, ease);
      camera.fov = THREE.MathUtils.lerp(camTransition.fromFov, camTransition.toFov, ease);
      camera.updateProjectionMatrix();
      if (rawT >= 1) camTransition = null;
    }
    controls.update();

    // Apply mood & resonance to lighting, fog, PBR materials, armillary, and atmosphere
    const resSmooth = resonanceLevel * resonanceLevel * (3 - 2 * resonanceLevel);

    renderer.toneMappingExposure = blendedMood.exposure + resSmooth * 0.015;
    scene.environmentIntensity = THREE.MathUtils.lerp(0.66, 0.34, blendedMood.nightFactor);

    fog.color.copy(blendedMood.fogColor);
    fog.density = blendedMood.fogDensity;

    sunLight.color.copy(blendedMood.sunLightColor);
    sunLight.intensity = blendedMood.sunLightIntensity + resSmooth * 0.18;
    sunLight.position.copy(blendedMood.sunLightPos);

    fillLight.color.copy(blendedMood.fillLightColor);
    fillLight.intensity = blendedMood.fillLightIntensity;

    hemiLight.color.copy(blendedMood.hemiSkyColor);
    hemiLight.groundColor.copy(blendedMood.hemiGroundColor);
    hemiLight.intensity = blendedMood.hemiIntensity;

    for (let i = 0; i < palaceLights.length; i++) {
      const pl = palaceLights[i];
      pl.color.copy(blendedMood.palacePointColor);
      const scale = i === 0 ? 1.0 : 0.65;
      pl.intensity = (blendedMood.palacePointIntensity + resSmooth * 22) * scale;
    }

    palace.windowEmissiveMaterial.emissiveIntensity = blendedMood.windowEmissive + resSmooth * 0.28;
    palace.lanternEmissiveMaterial.emissiveIntensity = blendedMood.lanternEmissive + resSmooth * 0.25;
    palace.goldTrimMaterial.emissiveIntensity = 0.12 + resSmooth * 0.22 + blendedMood.nightFactor * 0.12;
    for (let i = 0; i < palace.lanternGlowSprites.length; i++) {
      const sp = palace.lanternGlowSprites[i];
      (sp.material as THREE.SpriteMaterial).opacity = THREE.MathUtils.clamp(
        blendedMood.lanternSpriteOpacity + resSmooth * 0.1,
        0.15,
        0.82
      );
    }

    // Update mountains & waterfalls mood tint
    mountains.rockMaterial.color.copy(blendedMood.rockColorTint);
    mountains.distantRockMaterial.color.copy(blendedMood.distantRockTint);
    mountains.foliageMaterial.color.copy(blendedMood.foliageTint);
    mountains.waterfallUniforms.uTime.value = simTime;
    mountains.waterfallUniforms.uColor.value.copy(blendedMood.waterfallColor);
    mountains.waterfallUniforms.uOpacity.value = blendedMood.waterfallOpacity;

    // Update Three Colossal Rotating Armillary Rings
    armillary.update(simTime, resonanceLevel, blendedMood.nightFactor, blendedMood.inkFactor);

    // Update Sky, Cloud Sea, Cranes, Sky Lanterns, God-Rays, Aura Motes
    environment.update(simTime, resonanceLevel, blendedMood.atmosphere, camera);

    // Update Post-Processing (Bloom + Golden Mist & Ink Vignette)
    post.updateMood(blendedMood, resonanceLevel, simTime);
  };

  let lastDrawCalls = 0;
  let lastTriangles = 0;

  const renderFrame = () => {
    renderer.info.reset();
    post.composer.render();
    lastDrawCalls = renderer.info.render.calls;
    lastTriangles = renderer.info.render.triangles;
  };

  const getMetrics = (): DioramaMetrics => {
    const ringClearanceMeters = armillary.computeMinClearance(palace.boundingBoxes);
    return {
      mood: targetMood,
      view: activeView,
      simTime: Number(simTime.toFixed(3)),
      resonanceLevel: Number(resonanceLevel.toFixed(3)),
      resonanceActive: resonanceLevel > 0.05,
      hudVisible,
      audioEnabled: soundscape.isEnabled(),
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
      cameraFov: Number(camera.fov.toFixed(1)),
      drawCalls: lastDrawCalls,
      triangles: lastTriangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      craneCount: environment.craneCount,
      skyLanternCount: environment.skyLanternCount,
      ringClearanceMeters,
      viewport: [canvas.clientWidth || width, canvas.clientHeight || height],
      audioRmsTarget: 0.135,
      audioPeakLimit: 0.8,
    };
  };

  // Expose Chrome Metal QA Hooks on window
  window.__setDioramaState = (input: DioramaStateInput): DioramaMetrics => {
    if (input.mood && MOOD_PRESETS[input.mood]) {
      setMood(input.mood, true);
    }
    const targetView = input.view ?? input.preset ?? input.camera;
    if (targetView) {
      applyCameraPreset(targetView, true);
    }
    if (typeof input.resonance === 'boolean') {
      resonanceLockedValue = input.resonance ? 1.0 : 0.0;
      resonanceTimer = -1;
    } else if (typeof input.resonance === 'number') {
      resonanceLockedValue = THREE.MathUtils.clamp(input.resonance, 0, 1);
      resonanceTimer = -1;
    }
    if (typeof input.hudVisible === 'boolean') {
      hudVisible = input.hudVisible;
    }
    if (typeof input.audioEnabled === 'boolean') {
      soundscape.setEnabled(input.audioEnabled);
    }
    if (typeof input.simTime === 'number') {
      simTime = input.simTime;
    }
    stepSimulation(0);
    syncHud();
    renderFrame();
    return getMetrics();
  };

  window.__advanceSimulation = (dt: number): DioramaMetrics => {
    const steps = Math.max(1, Math.ceil(Math.abs(dt) / 0.05));
    const subDt = dt / steps;
    for (let i = 0; i < steps; i++) {
      stepSimulation(subDt);
    }
    renderFrame();
    return getMetrics();
  };

  window.__setCameraPose = (pose: CameraPoseInput): DioramaMetrics => {
    camTransition = null;
    camera.position.set(...pose.position);
    controls.target.set(...pose.target);
    if (typeof pose.fov === 'number') {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
    controls.update();
    stepSimulation(0);
    renderFrame();
    return getMetrics();
  };

  window.__getDioramaMetrics = (): DioramaMetrics => getMetrics();

  // Initial deterministic setup & continuous animation loop
  stepSimulation(0);
  renderFrame();

  let lastTs = performance.now();
  const animate = (now: number) => {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastTs) / 1000, 0.1);
    lastTs = now;
    stepSimulation(dt);
    renderFrame();
  };
  requestAnimationFrame(animate);
}

bootstrap();
