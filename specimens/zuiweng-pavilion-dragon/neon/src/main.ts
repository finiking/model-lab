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
  CameraViewId,
  DioramaMetrics,
  DioramaStatePatch,
  MOOD_CONFIGS,
  MoodConfig,
  MoodId,
} from './types';
import { createTerrainAndAtmosphere } from './terrain';
import { createNiangquanBrook } from './water';
import { createPavilionComplex } from './pavilion';
import { createMountLangyaEnvironment } from './environment';
import { createCelestialDragon, DRAGON_SEGMENTS } from './dragon';
import { EasternSoundscape } from './audio';
import { MinimalistHud } from './hud';

const DESCENT_DURATION_SEC = 10.0;

/**
 * Generates an offline procedural PMREM environment texture for rich PBR metallic reflections
 * on burnished gold dragon antlers, iridescent jade scales, and glazed Song roof tiles (0 network requests!)
 */
function buildProceduralEnvTexture(renderer: THREE.WebGLRenderer, mood: MoodConfig): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const skyGeo = new THREE.SphereGeometry(20, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(mood.skyZenith) },
      uMid: { value: new THREE.Color(mood.skyHorizon) },
      uBot: { value: new THREE.Color(mood.hemiGround) },
      uSun: { value: new THREE.Color(mood.sunColor) },
      uSunDir: { value: new THREE.Vector3(...mood.sunDirection).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position + vec3(1e-6));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uBot;
      uniform vec3 uSun;
      uniform vec3 uSunDir;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir + vec3(1e-6));
        vec3 col = d.y >= 0.0
          ? mix(uMid, uTop, pow(max(d.y, 0.0), 0.65))
          : mix(uMid * 0.6, uBot, clamp(-d.y * 1.4, 0.0, 1.0));
        float s = max(dot(d, normalize(uSunDir + vec3(1e-6))), 0.0);
        col += uSun * pow(max(s, 0.0), 12.0) * 1.4;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  const rt = pmrem.fromScene(envScene, 0.04);
  skyGeo.dispose();
  skyMat.dispose();
  pmrem.dispose();
  return rt.texture;
}

/**
 * Custom Atmospheric Song-Mist Grade & Subtle Ink-Vignette Post-Processing Shader
 */
const AtmosphericGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uGradeTint: { value: new THREE.Vector3(1.03, 1.0, 0.96) },
    uVignette: { value: 0.22 },
    uAuraPulse: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 uGradeTint;
    uniform float uVignette;
    uniform float uAuraPulse;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb * uGradeTint;

      // Subtle poetic warm lift during celestial dragon descent climax
      col += vec3(0.025, 0.018, 0.008) * uAuraPulse;

      // Restrained Song-ink radial edge vignette keeping center bright and luminous
      vec2 centered = vUv * 2.0 - 1.0;
      float r2 = dot(centered, centered);
      float vig = 1.0 - smoothstep(0.62, 1.95, r2) * uVignette;
      col *= vig;

      gl_FragColor = vec4(col, texel.a);
    }
  `,
};

function initApp(): void {
  const root = document.getElementById('canvas-root');
  if (!root) throw new Error('Missing #canvas-root');

  const width = window.innerWidth || 1440;
  const height = window.innerHeight || 810;

  // 1. Renderer (Chrome Metal safe: PCFShadowMap, ACESFilmicToneMapping, zero transmission>0)
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = MOOD_CONFIGS[0].exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  root.appendChild(renderer.domElement);

  // 2. Scene & Atmospheric Exponential Fog
  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(MOOD_CONFIGS[0].fogColor, MOOD_CONFIGS[0].fogDensity);
  scene.fog = fog;

  // 3. Camera & Smooth Damped OrbitControls
  const initPreset = CAMERA_PRESETS[1];
  const camera = new THREE.PerspectiveCamera(initPreset.fov, width / height, 0.25, 950);
  camera.position.set(...initPreset.position);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...initPreset.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxDistance = 120;
  controls.minDistance = 4.2;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.update();

  // 4. Three-Point + Hemisphere Cinema Lighting Rig
  const hemiLight = new THREE.HemisphereLight('#c8dcee', '#4a3326', 0.92);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#ffdfb0', 2.75);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 5;
  keyLight.shadow.camera.far = 155;
  keyLight.shadow.camera.left = -46;
  keyLight.shadow.camera.right = 46;
  keyLight.shadow.camera.top = 42;
  keyLight.shadow.camera.bottom = -42;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.03;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#7db5cc', 0.65);
  fillLight.position.set(-28, 22, 30);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight('#ffd48a', 0.85);
  rimLight.position.set(16, 18, -42);
  scene.add(rimLight);

  // 5. Build All World Subsystems
  const terrainSystem = createTerrainAndAtmosphere();
  scene.add(terrainSystem.group);

  const brookSystem = createNiangquanBrook();
  scene.add(brookSystem.mesh);

  const pavilionSystem = createPavilionComplex();
  scene.add(pavilionSystem.group);

  const environmentSystem = createMountLangyaEnvironment();
  scene.add(environmentSystem.group);

  const dragonSystem = createCelestialDragon();
  scene.add(dragonSystem.group);

  // 6. EffectComposer Pipeline (RenderPass -> Restrained UnrealBloomPass -> AtmosphericGrade -> OutputPass)
  const renderTarget = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, renderTarget);
  const renderPass = new RenderPass(scene, camera);

  // Capture TRUE scene render triangles & drawCalls right after RenderPass (before full-screen post passes reset renderer.info!)
  let sceneTriangles = 0;
  let sceneDrawCalls = 0;
  const origRenderPassRender = renderPass.render.bind(renderPass);
  renderPass.render = (rend, writeBuf, readBuf, deltaTime, maskActive) => {
    rend.info.autoReset = false;
    rend.info.reset();
    origRenderPassRender(rend, writeBuf, readBuf, deltaTime, maskActive);
    sceneTriangles = rend.info.render.triangles;
    sceneDrawCalls = rend.info.render.calls;
    rend.info.autoReset = true;
  };
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    MOOD_CONFIGS[0].bloomStrength,
    0.54,
    MOOD_CONFIGS[0].bloomThreshold
  );
  composer.addPass(bloomPass);

  const gradePass = new ShaderPass(AtmosphericGradeShader);
  composer.addPass(gradePass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // Pre-build 3 offline procedural PMREM environments (one per poetic mood, zero network requests!)
  const envTextures: Record<MoodId, THREE.Texture> = {
    0: buildProceduralEnvTexture(renderer, MOOD_CONFIGS[0]),
    1: buildProceduralEnvTexture(renderer, MOOD_CONFIGS[1]),
    2: buildProceduralEnvTexture(renderer, MOOD_CONFIGS[2]),
  };

  // 7. Runtime State
  let activeView: CameraViewId = 1;
  let activeMood: MoodId = 0;
  let descentActive = false;
  let descentProgress = 0;
  let paused = false;
  let simTime = 0;

  // Smooth camera transition state (when triggered interactively via UI/keyboard)
  let camTransitionActive = false;
  let camTransitionT = 0;
  const camStartPos = new THREE.Vector3();
  const camStartTarget = new THREE.Vector3();
  const camEndPos = new THREE.Vector3();
  const camEndTarget = new THREE.Vector3();
  let camStartFov = initPreset.fov;
  let camEndFov = initPreset.fov;

  // Stop automated camera lerp if user starts orbiting manually
  controls.addEventListener('start', () => {
    camTransitionActive = false;
  });

  const soundscape = new EasternSoundscape();

  const applyMood = (moodId: MoodId) => {
    activeMood = moodId;
    const cfg = MOOD_CONFIGS[moodId];
    const sunDir = new THREE.Vector3(...cfg.sunDirection).normalize();

    scene.environment = envTextures[moodId];
    fog.color.set(cfg.fogColor);
    fog.density = cfg.fogDensity;

    keyLight.color.set(cfg.keyColor);
    keyLight.intensity = cfg.keyIntensity;
    keyLight.position.copy(sunDir).multiplyScalar(68);

    fillLight.color.set(cfg.fillColor);
    fillLight.intensity = cfg.fillIntensity;

    hemiLight.color.set(cfg.hemiSky);
    hemiLight.groundColor.set(cfg.hemiGround);
    hemiLight.intensity = cfg.hemiIntensity;

    rimLight.color.set(cfg.rimColor);
    rimLight.intensity = cfg.rimIntensity;
    rimLight.position.set(sunDir.x * 38, sunDir.y * 28 + 10, sunDir.z * 48);

    renderer.toneMappingExposure = cfg.exposure;
    bloomPass.strength = cfg.bloomStrength;
    bloomPass.threshold = cfg.bloomThreshold;
    gradePass.uniforms.uGradeTint.value.set(...cfg.gradeTint);
    gradePass.uniforms.uVignette.value = cfg.vignetteStrength;

    terrainSystem.updateMood(cfg, sunDir);
    brookSystem.updateMood(cfg, sunDir);
    pavilionSystem.updateMood(cfg);
    environmentSystem.updateMood(cfg);
    dragonSystem.updateMood(cfg);
    soundscape.setMood(moodId);
    hud.setActiveMood(moodId);
  };

  const selectView = (viewId: CameraViewId, instant = false) => {
    activeView = viewId;
    const preset = CAMERA_PRESETS[viewId];
    hud.setActiveView(viewId);

    if (instant) {
      camTransitionActive = false;
      camera.position.set(...preset.position);
      controls.target.set(...preset.target);
      camera.fov = preset.fov;
      camera.updateProjectionMatrix();
      controls.update();
    } else {
      camStartPos.copy(camera.position);
      camStartTarget.copy(controls.target);
      camStartFov = camera.fov;
      camEndPos.set(...preset.position);
      camEndTarget.set(...preset.target);
      camEndFov = preset.fov;
      camTransitionT = 0;
      camTransitionActive = true;
    }
  };

  const triggerDescent = () => {
    descentActive = true;
    descentProgress = 0;
    hud.setDescentState(true, 0);
    soundscape.triggerDescentSwell();
  };

  const hud = new MinimalistHud({
    onSelectView: (v) => selectView(v, false),
    onSelectMood: (m) => applyMood(m),
    onTriggerDescent: () => triggerDescent(),
    onToggleAudio: () => soundscape.toggle(),
  });

  // Apply initial default hero mood (0: 琅琊秋雾落龙)
  applyMood(0);
  selectView(1, true);

  // 8. Simulation Step & Render Function
  let fpsSmoothed = 60;
  let lastWallNow = performance.now();

  const stepSimulation = (dt: number) => {
    const safeDt = Math.max(0, Math.min(dt, 0.25));
    simTime += safeDt;

    if (descentActive) {
      descentProgress += safeDt / DESCENT_DURATION_SEC;
      if (descentProgress >= 1.0) {
        descentProgress = 0.0;
        descentActive = false;
      }
      hud.setDescentState(descentActive, descentProgress);
    }

    if (camTransitionActive) {
      camTransitionT = Math.min(1, camTransitionT + safeDt * 1.15);
      const ease = 1 - Math.pow(1 - camTransitionT, 3);
      camera.position.lerpVectors(camStartPos, camEndPos, ease);
      controls.target.lerpVectors(camStartTarget, camEndTarget, ease);
      camera.fov = camStartFov + (camEndFov - camStartFov) * ease;
      camera.updateProjectionMatrix();
      if (camTransitionT >= 1) camTransitionActive = false;
    }

    const { headPos, auraBoost } = dragonSystem.update(simTime, descentActive, descentProgress);
    terrainSystem.updateTime(simTime, auraBoost);
    brookSystem.update(simTime, headPos, auraBoost);
    pavilionSystem.update(simTime, auraBoost);
    environmentSystem.update(simTime, safeDt, headPos, auraBoost, camera.position);
    gradePass.uniforms.uAuraPulse.value = auraBoost;

    controls.update();
  };

  const renderFrame = () => {
    composer.render();
  };

  // Initial synchronous frame
  stepSimulation(0.016);
  renderFrame();

  // 9. Main rAF Loop
  const animate = (now: number) => {
    requestAnimationFrame(animate);
    const dt = (now - lastWallNow) / 1000;
    lastWallNow = now;
    if (dt > 0.0005 && dt < 0.5) {
      const instFps = 1 / dt;
      fpsSmoothed = fpsSmoothed * 0.9 + Math.min(instFps, 120) * 0.1;
    }

    if (!paused) {
      stepSimulation(Math.min(dt, 0.05));
    } else {
      controls.update();
    }
    renderFrame();
  };
  requestAnimationFrame(animate);

  // 10. Responsive Resize Handler
  window.addEventListener('resize', () => {
    const w = window.innerWidth || 1440;
    const h = window.innerHeight || 810;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  });

  // 11. Deterministic Chrome Metal QA Hooks
  window.__setDioramaState = (patch: DioramaStatePatch) => {
    if (patch.mood !== undefined && (patch.mood === 0 || patch.mood === 1 || patch.mood === 2)) {
      applyMood(patch.mood);
    }
    if (patch.view !== undefined && patch.view >= 1 && patch.view <= 4) {
      selectView(patch.view, true);
    }
    if (patch.paused !== undefined) {
      paused = Boolean(patch.paused);
    }
    if (patch.time !== undefined && Number.isFinite(patch.time)) {
      simTime = patch.time;
    }
    if (patch.descent !== undefined) {
      descentActive = Boolean(patch.descent);
    }
    if (patch.descentProgress !== undefined && Number.isFinite(patch.descentProgress)) {
      descentProgress = Math.max(0, Math.min(1, patch.descentProgress));
      if (patch.descent === undefined) descentActive = true;
    }
    hud.setDescentState(descentActive, descentProgress);

    // Sync visuals deterministically at exact requested state without advancing clock
    const { headPos, auraBoost } = dragonSystem.update(simTime, descentActive, descentProgress);
    terrainSystem.updateTime(simTime, auraBoost);
    brookSystem.update(simTime, headPos, auraBoost);
    pavilionSystem.update(simTime, auraBoost);
    environmentSystem.update(simTime, 0, headPos, auraBoost, camera.position);
    gradePass.uniforms.uAuraPulse.value = auraBoost;
    controls.update();
    renderFrame();
  };

  window.__triggerDescent = () => {
    triggerDescent();
    const { headPos, auraBoost } = dragonSystem.update(simTime, descentActive, descentProgress);
    terrainSystem.updateTime(simTime, auraBoost);
    brookSystem.update(simTime, headPos, auraBoost);
    pavilionSystem.update(simTime, auraBoost);
    environmentSystem.update(simTime, 0, headPos, auraBoost, camera.position);
    gradePass.uniforms.uAuraPulse.value = auraBoost;
    renderFrame();
  };

  window.__advanceSimulation = (dt: number) => {
    const steps = Math.max(1, Math.ceil(Math.abs(dt) / 0.05));
    const subDt = dt / steps;
    for (let i = 0; i < steps; i++) {
      stepSimulation(subDt);
    }
    renderFrame();
  };

  window.__setCameraPose = (pose: { position: [number, number, number]; target: [number, number, number] }) => {
    camTransitionActive = false;
    camera.position.set(...pose.position);
    controls.target.set(...pose.target);
    controls.update();
    renderFrame();
  };

  window.__getDioramaMetrics = (): DioramaMetrics => ({
    fps: Math.round(fpsSmoothed * 10) / 10,
    triangles: sceneTriangles,
    drawCalls: sceneDrawCalls,
    view: activeView,
    mood: activeMood,
    descentActive,
    descentProgress: Math.round(descentProgress * 1000) / 1000,
    dragonSegments: DRAGON_SEGMENTS,
  });
}

initApp();
