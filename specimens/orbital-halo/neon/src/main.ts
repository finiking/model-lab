import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createSceneTextures } from './textures';
import { CinematicPostShader } from './shaders';
import {
  buildWorld,
  GAS_GIANT_POS,
  getTerrainHeight,
  WATER_Y,
} from './world';
import { createHud } from './hud';
import { createSoundscape } from './audio';
import {
  CameraPoseInput,
  CameraPreset,
  DioramaMetrics,
  DioramaStatePatch,
  MoodId,
  ViewId,
} from './types';

const CAMERA_PRESETS: Record<ViewId, CameraPreset> = {
  hero: {
    id: 'hero',
    label: '星环天穹全景',
    key: '1',
    position: [-8.5, 13.8, 38.0],
    target: [5.5, 38.0, -76.0],
    fov: 56,
    minDistance: 12,
    maxDistance: 950,
  },
  spire: {
    id: 'spire',
    label: '先行者光塔仰望',
    key: '2',
    position: [-9.8, 5.8, 4.5],
    target: [12.5, 34.5, -24.5],
    fov: 56,
    minDistance: 8,
    maxDistance: 240,
  },
  orbital: {
    id: 'orbital',
    label: '轨道全景俯瞰',
    key: '3',
    position: [455.0, 295.0, 465.0],
    target: [48.0, 248.0, -65.0],
    fov: 48,
    minDistance: 240,
    maxDistance: 1200,
  },
  lake: {
    id: 'lake',
    label: '冰湖倒影视角',
    key: '4',
    position: [0.5, 2.4, 29.0],
    target: [3.5, 24.0, -74.0],
    fov: 55,
    minDistance: 6,
    maxDistance: 260,
  },
};

const VIEW_BY_NUM: Record<number, ViewId> = {
  1: 'hero',
  2: 'spire',
  3: 'orbital',
  4: 'lake',
};

const MOOD_ORDER: MoodId[] = ['day', 'eclipse', 'night'];

interface MoodConfig {
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  fillColor: THREE.Color;
  fillIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  horizonColor: THREE.Color;
  midSkyColor: THREE.Color;
  zenithColor: THREE.Color;
  ringDayTint: THREE.Color;
  ringNightAmbient: THREE.Color;
  ringHazeColor: THREE.Color;
  ringHazeStrength: number;
  starVisibility: number;
  waterShallow: THREE.Color;
  waterDeep: THREE.Color;
  waterSkyTint: THREE.Color;
  waterReflStrength: number;
  waterFogDensity: number;
  beamIntensity: number;
  spireEmissive: number;
  spirePointIntensity: number;
  auroraOpacity: number;
  eclipseStrength: number;
  umbraCenterTheta: number;
  coronaIntensity: number;
  nightMode: number;
  bloomStrength: number;
  bloomThreshold: number;
  streakIntensity: number;
  streakTint: THREE.Color;
  exposure: number;
}

const MOOD_CONFIGS: Record<MoodId, MoodConfig> = {
  day: {
    sunDir: new THREE.Vector3(0.58, 0.74, 0.34).normalize(),
    sunColor: new THREE.Color(0xfff4df),
    sunIntensity: 2.85,
    fillColor: new THREE.Color(0x63aff5),
    fillIntensity: 0.86,
    hemiSky: new THREE.Color(0x7cc0fa),
    hemiGround: new THREE.Color(0x243449),
    hemiIntensity: 0.94,
    horizonColor: new THREE.Color(0x5faae8),
    midSkyColor: new THREE.Color(0x133b78),
    zenithColor: new THREE.Color(0x030712),
    ringDayTint: new THREE.Color(0xfff4e4),
    ringNightAmbient: new THREE.Color(0x112038),
    ringHazeColor: new THREE.Color(0x4c96db),
    ringHazeStrength: 0.22,
    starVisibility: 0.88,
    waterShallow: new THREE.Color(0x165e7e),
    waterDeep: new THREE.Color(0x051830),
    waterSkyTint: new THREE.Color(0x63b2f0),
    waterReflStrength: 0.96,
    waterFogDensity: 0.0028,
    beamIntensity: 0.95,
    spireEmissive: 1.25,
    spirePointIntensity: 32,
    auroraOpacity: 0.0,
    eclipseStrength: 0.0,
    umbraCenterTheta: 1.25,
    coronaIntensity: 0.0,
    nightMode: 0.0,
    bloomStrength: 0.24,
    bloomThreshold: 0.92,
    streakIntensity: 0.08,
    streakTint: new THREE.Color(0x66c8ff),
    exposure: 1.05,
  },
  eclipse: {
    // Sun slides directly behind the colossal Gas Giant -> dramatic umbra + sculpted diamond-ring corona!
    sunDir: GAS_GIANT_POS.clone().normalize(),
    sunColor: new THREE.Color(0xffbd72),
    sunIntensity: 1.15,
    fillColor: new THREE.Color(0x489cf5),
    fillIntensity: 0.95,
    hemiSky: new THREE.Color(0x32558a),
    hemiGround: new THREE.Color(0x0b1220),
    hemiIntensity: 0.58,
    horizonColor: new THREE.Color(0x3a4868),
    midSkyColor: new THREE.Color(0x0d1a38),
    zenithColor: new THREE.Color(0x02040a),
    ringDayTint: new THREE.Color(0xffc98a),
    ringNightAmbient: new THREE.Color(0x0c1629),
    ringHazeColor: new THREE.Color(0x1a2e52),
    ringHazeStrength: 0.24,
    starVisibility: 1.0,
    waterShallow: new THREE.Color(0x103652),
    waterDeep: new THREE.Color(0x030b18),
    waterSkyTint: new THREE.Color(0x4c9ce8),
    waterReflStrength: 1.0,
    waterFogDensity: 0.0026,
    beamIntensity: 1.55,
    spireEmissive: 2.1,
    spirePointIntensity: 78,
    auroraOpacity: 0.20,
    eclipseStrength: 1.0,
    umbraCenterTheta: 1.12,
    coronaIntensity: 0.96,
    nightMode: 0.26,
    bloomStrength: 0.28,
    bloomThreshold: 0.92,
    streakIntensity: 0.12,
    streakTint: new THREE.Color(0xdccba4),
    exposure: 1.04,
  },
  night: {
    sunDir: new THREE.Vector3(-0.35, 0.56, -0.75).normalize(),
    sunColor: new THREE.Color(0x88b4f2),
    sunIntensity: 0.78,
    fillColor: new THREE.Color(0x5288e8),
    fillIntensity: 0.70,
    hemiSky: new THREE.Color(0x2a4980),
    hemiGround: new THREE.Color(0x080f1c),
    hemiIntensity: 0.58,
    horizonColor: new THREE.Color(0x152748),
    midSkyColor: new THREE.Color(0x081229),
    zenithColor: new THREE.Color(0x02040a),
    ringDayTint: new THREE.Color(0x9ec4f8),
    ringNightAmbient: new THREE.Color(0x0c1930),
    ringHazeColor: new THREE.Color(0x132444),
    ringHazeStrength: 0.22,
    starVisibility: 1.15,
    waterShallow: new THREE.Color(0x0b2a46),
    waterDeep: new THREE.Color(0x030a16),
    waterSkyTint: new THREE.Color(0x4b8fe8),
    waterReflStrength: 1.04,
    waterFogDensity: 0.0024,
    beamIntensity: 1.32,
    spireEmissive: 1.8,
    spirePointIntensity: 62,
    auroraOpacity: 0.70,
    eclipseStrength: 0.0,
    umbraCenterTheta: 2.0,
    coronaIntensity: 0.0,
    nightMode: 0.92,
    bloomStrength: 0.27,
    bloomThreshold: 0.90,
    streakIntensity: 0.10,
    streakTint: new THREE.Color(0x52c4ff),
    exposure: 1.06,
  },
};

const errors: string[] = [];
window.addEventListener('error', (ev) => {
  errors.push(ev.message || 'Unknown window error');
});
window.addEventListener('unhandledrejection', (ev) => {
  errors.push(String(ev.reason));
});

const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.localClippingEnabled = false;
renderer.info.autoReset = false;

const camera = new THREE.PerspectiveCamera(
  CAMERA_PRESETS.hero.fov,
  window.innerWidth / window.innerHeight,
  0.35,
  4200,
);
camera.position.set(...CAMERA_PRESETS.hero.position);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(...CAMERA_PRESETS.hero.target);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxDistance = CAMERA_PRESETS.hero.maxDistance;
controls.minDistance = CAMERA_PRESETS.hero.minDistance;
controls.update();

// Real-time Planar Water Reflection RenderTarget
const reflectionRT = new THREE.WebGLRenderTarget(1024, 576, {
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  format: THREE.RGBAFormat,
  type: THREE.UnsignedByteType,
  depthBuffer: true,
});
const reflectionCamera = new THREE.PerspectiveCamera();
const textureBiasMatrix = new THREE.Matrix4().set(
  0.5, 0.0, 0.0, 0.5,
  0.0, 0.5, 0.0, 0.5,
  0.0, 0.0, 0.5, 0.5,
  0.0, 0.0, 0.0, 1.0,
);
const reflMatrix = new THREE.Matrix4();
const tmpForward = new THREE.Vector3();
const tmpReflForward = new THREE.Vector3();
const tmpReflTarget = new THREE.Vector3();

// Build procedural PBR textures & world geometry
const textures = createSceneTextures();
const world = buildWorld(textures, reflectionRT.texture);

// HDR EffectComposer (Chrome Metal safe: HalfFloatType RT, zero transmission materials, OutputPass tone-mapping)
const composerTarget = new THREE.WebGLRenderTarget(
  Math.max(1, Math.floor(window.innerWidth * renderer.getPixelRatio())),
  Math.max(1, Math.floor(window.innerHeight * renderer.getPixelRatio())),
  {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    samples: 0,
  },
);

const composer = new EffectComposer(renderer, composerTarget);
const renderPass = new RenderPass(world.scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.34,
  0.52,
  0.90,
);
composer.addPass(bloomPass);

const cinematicPass = new ShaderPass(CinematicPostShader);
cinematicPass.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
composer.addPass(cinematicPass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

// Simulation & Camera Transition State
let currentView: ViewId = 'hero';
let currentMood: MoodId = 'day';
let eclipseCycle = false;
let eclipsePhase = 0.0; // 0..1 continuous cycle
let hudVisible = true;
let simTime = 0.0;
let orbitalSpin = 0.0;
let currentTotality = 0.0;

// Camera smooth lerp state (snapped immediately via __setDioramaState or __setCameraPose)
const camLerpStartPos = new THREE.Vector3().copy(camera.position);
const camLerpEndPos = new THREE.Vector3().copy(camera.position);
const camLerpStartTarget = new THREE.Vector3().copy(controls.target);
const camLerpEndTarget = new THREE.Vector3().copy(controls.target);
let camLerpStartFov = camera.fov;
let camLerpEndFov = camera.fov;
let camLerpProgress = 1.0;

// Mood interpolation helpers
const tmpColorA = new THREE.Color();
const tmpSunDir = new THREE.Vector3();
const tmpCoronaOffset = new THREE.Vector3();

const soundscape = createSoundscape();

const applyCameraPreset = (view: ViewId, immediate: boolean) => {
  currentView = view;
  const preset = CAMERA_PRESETS[view];
  controls.minDistance = preset.minDistance;
  controls.maxDistance = preset.maxDistance;

  if (immediate) {
    camera.position.set(...preset.position);
    controls.target.set(...preset.target);
    camera.fov = preset.fov;
    camera.updateProjectionMatrix();
    controls.update();
    camLerpProgress = 1.0;
    if (view !== 'orbital') {
      orbitalSpin = 0;
      world.ringSpinGroup.rotation.x = 0;
    }
  } else {
    camLerpStartPos.copy(camera.position);
    camLerpEndPos.set(...preset.position);
    camLerpStartTarget.copy(controls.target);
    camLerpEndTarget.set(...preset.target);
    camLerpStartFov = camera.fov;
    camLerpEndFov = preset.fov;
    camLerpProgress = 0.0;
  }
  syncHud();
};

const hud = createHud({
  onSelectView: (view) => applyCameraPreset(view, false),
  onSelectMood: (mood) => {
    currentMood = mood;
    eclipseCycle = false;
    if (mood === 'eclipse') {
      eclipsePhase = 0.5;
    } else if (mood === 'day') {
      eclipsePhase = 0.0;
    }
    syncHud();
  },
  onCycleMood: () => {
    const idx = MOOD_ORDER.indexOf(currentMood);
    const next = MOOD_ORDER[(idx + 1) % MOOD_ORDER.length];
    currentMood = next;
    eclipseCycle = false;
    if (next === 'eclipse') eclipsePhase = 0.5;
    syncHud();
  },
  onToggleEclipseCycle: () => {
    eclipseCycle = !eclipseCycle;
    if (eclipseCycle) {
      // Start smoothly approaching eclipse so user sees immediate motion & corona ramp
      eclipsePhase = 0.16;
    }
    syncHud();
  },
  onToggleAudio: () => {
    void soundscape.toggle().then(() => syncHud());
  },
  onToggleHud: () => {
    hudVisible = !hudVisible;
    syncHud();
  },
  onResetCamera: () => applyCameraPreset(currentView, false),
});

function syncHud() {
  hud.sync({
    view: currentView,
    mood: currentMood,
    eclipseCycle,
    eclipsePhase,
    hudVisible,
    audioActive: soundscape.active,
  });
}

// Cancel automatic camera glide if user grabs mouse/wheel manually
controls.addEventListener('start', () => {
  camLerpProgress = 1.0;
});

function computeSpaceBlend(): number {
  const distFromValley = Math.hypot(camera.position.x, camera.position.y - 16, camera.position.z);
  return THREE.MathUtils.smoothstep(distFromValley, 165, 340);
}

function updateAtmosphereAndWorld(dt: number) {
  simTime += dt;

  // Smooth camera transition
  if (camLerpProgress < 1.0) {
    camLerpProgress = Math.min(1.0, camLerpProgress + dt * 1.15);
    const t = camLerpProgress;
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    camera.position.lerpVectors(camLerpStartPos, camLerpEndPos, ease);
    controls.target.lerpVectors(camLerpStartTarget, camLerpEndTarget, ease);
    camera.fov = THREE.MathUtils.lerp(camLerpStartFov, camLerpEndFov, ease);
    camera.updateProjectionMatrix();
  }

  controls.update();

  const spaceBlend = computeSpaceBlend();

  // Gentle ground clearance guard in valley views so OrbitControls stays above terrain & water
  if (spaceBlend < 0.25 && Math.abs(camera.position.x) < 31 && camera.position.z > -85 && camera.position.z < 62) {
    const floorY = Math.max(WATER_Y + 0.9, getTerrainHeight(camera.position.x, camera.position.z) + 1.15);
    if (camera.position.y < floorY) {
      camera.position.y = floorY;
    }
  }

  // Majestic slow Ringworld axial rotation in Orbital view; locked cleanly to 0 in Valley views
  if (spaceBlend > 0.65) {
    orbitalSpin += dt * 0.022;
    world.ringSpinGroup.rotation.x = orbitalSpin;
  } else {
    orbitalSpin *= Math.max(0, 1 - dt * 5.0);
    if (Math.abs(orbitalSpin) < 0.0002) orbitalSpin = 0;
    world.ringSpinGroup.rotation.x = orbitalSpin;
  }

  // Determine effective cosmic mood / dynamic Eclipse Cycle interpolation
  let effectiveConfig = MOOD_CONFIGS[currentMood];
  let totality = currentMood === 'eclipse' ? 1.0 : 0.0;
  let umbraTheta = effectiveConfig.umbraCenterTheta;
  let diamondAngle = 2.42;
  let diamondBoost = 1.0;

  if (eclipseCycle) {
    // Full dramatic real-time eclipse & terminator sweep every 18 seconds
    eclipsePhase = (eclipsePhase + dt / 18.0) % 1.0;
    // Bell-shaped totality curve peaking at phase = 0.5
    const distFromPeak = Math.abs(eclipsePhase - 0.5) * 2.0; // 0 at peak, 1 at ends
    totality = THREE.MathUtils.smoothstep(1.0 - distFromPeak, 0.14, 0.88);
    // Sweep the colossal circular umbra smoothly across the entire visible arching Ringworld!
    umbraTheta = THREE.MathUtils.lerp(0.28, 2.38, eclipsePhase);
    // Diamond-ring bead sweeps around Gas Giant limb and peaks brightly right at ingress & egress!
    diamondAngle = THREE.MathUtils.lerp(0.55, 3.65, eclipsePhase);
    const contactFlash = Math.exp(-Math.pow((distFromPeak - 0.26) / 0.14, 2.0));
    diamondBoost = 0.72 + contactFlash * 1.15;

    // Interpolate smoothly between Day and Eclipse presets
    const dayCfg = MOOD_CONFIGS.day;
    const eclCfg = MOOD_CONFIGS.eclipse;
    tmpSunDir.copy(dayCfg.sunDir).lerp(eclCfg.sunDir, totality).normalize();

    applyInterpolatedMood(dayCfg, eclCfg, totality, tmpSunDir, umbraTheta, diamondAngle, diamondBoost, spaceBlend);
  } else {
    tmpSunDir.copy(effectiveConfig.sunDir);
    if (currentMood === 'eclipse') {
      // Gentle living corona shimmer & slight umbra drift
      umbraTheta = 1.18 + Math.sin(simTime * 0.22) * 0.14;
      diamondAngle = 2.38 + Math.sin(simTime * 0.35) * 0.08;
      diamondBoost = 1.08 + Math.sin(simTime * 1.4) * 0.10;
    }
    applyInterpolatedMood(
      effectiveConfig,
      effectiveConfig,
      0.0,
      tmpSunDir,
      umbraTheta,
      diamondAngle,
      diamondBoost,
      spaceBlend,
    );
  }

  currentTotality = totality;

  // Animate Forerunner Spires (counter-rotating floating rings, energy core bob, harmonic beam surge)
  const surgeSpeed = 1.0 + Math.max(totality, currentMood === 'eclipse' ? 1.0 : 0.0) * 1.35;
  let minSpireDist = 9999;

  for (let i = 0; i < world.spires.length; i++) {
    const sp = world.spires[i];
    for (const fr of sp.floatingRings) {
      fr.mesh.rotation.y += dt * fr.speed * surgeSpeed;
      fr.mesh.position.y = fr.baseY + Math.sin(simTime * 0.85 + fr.phase) * 0.42;
    }
    sp.coreMesh.rotation.y = simTime * 0.65 * surgeSpeed + i;
    sp.coreMesh.position.y = sp.coreBaseY + Math.sin(simTime * 1.3 + i * 1.7) * 0.35;
    sp.beamCoreMat.uniforms.uTime.value = simTime;
    sp.beamHaloMat.uniforms.uTime.value = simTime;

    const d = camera.position.distanceTo(sp.position);
    if (d < minSpireDist) minSpireDist = d;
  }

  for (const mb of world.orbitalBeamMats) {
    mb.uniforms.uTime.value = simTime;
  }

  // Update dynamic shader clocks & Gas Giant Corona alignment relative to active camera
  world.ringSurfaceMat.uniforms.uTime.value = simTime;
  world.skyDomeMat.uniforms.uTime.value = simTime;
  world.waterMat.uniforms.uTime.value = simTime;
  world.gasGiantMat.uniforms.uTime.value = simTime;
  world.eclipseCoronaMat.uniforms.uTime.value = simTime;
  world.auroraMat.uniforms.uTime.value = simTime;

  // Position corona billboard slightly behind Gas Giant along camera->planet ray so planet cleanly occults center
  tmpCoronaOffset.copy(GAS_GIANT_POS).sub(camera.position).normalize();
  world.eclipseCoronaMesh.position.copy(GAS_GIANT_POS).addScaledVector(tmpCoronaOffset, 24);
  world.eclipseCoronaMesh.lookAt(camera.position);

  // Keep sky dome centered on camera so stars never parallax-clip
  world.skyDome.position.copy(camera.position);

  // Update Audio proximity & cosmic swells
  const spireProximity = 1.0 - THREE.MathUtils.smoothstep(minSpireDist, 24, 150);
  soundscape.update({
    mood: currentMood,
    totality,
    spaceBlend,
    spireProximity,
  });

  if (eclipseCycle) {
    syncHud();
  }
}

function applyInterpolatedMood(
  a: MoodConfig,
  b: MoodConfig,
  t: number,
  sunDir: THREE.Vector3,
  umbraTheta: number,
  diamondAngle: number,
  diamondBoost: number,
  spaceBlend: number,
) {
  const lerp = THREE.MathUtils.lerp;

  // Lights
  world.sunLight.position.copy(sunDir).multiplyScalar(170);
  world.sunLight.color.copy(a.sunColor).lerp(b.sunColor, t);
  world.sunLight.intensity = lerp(a.sunIntensity, b.sunIntensity, t);

  world.fillLight.color.copy(a.fillColor).lerp(b.fillColor, t);
  world.fillLight.intensity = lerp(a.fillIntensity, b.fillIntensity, t);

  world.hemiLight.color.copy(a.hemiSky).lerp(b.hemiSky, t);
  world.hemiLight.groundColor.copy(a.hemiGround).lerp(b.hemiGround, t);
  world.hemiLight.intensity = lerp(a.hemiIntensity, b.hemiIntensity, t);

  // Sky Dome
  world.skyDomeMat.uniforms.uSunDir.value.copy(sunDir);
  world.skyDomeMat.uniforms.uHorizonColor.value.copy(a.horizonColor).lerp(b.horizonColor, t);
  world.skyDomeMat.uniforms.uMidSkyColor.value.copy(a.midSkyColor).lerp(b.midSkyColor, t);
  world.skyDomeMat.uniforms.uZenithColor.value.copy(a.zenithColor).lerp(b.zenithColor, t);
  world.skyDomeMat.uniforms.uStarVisibility.value = lerp(a.starVisibility, b.starVisibility, t);
  world.skyDomeMat.uniforms.uSpaceBlend.value = spaceBlend;
  const eclStrength = lerp(a.eclipseStrength, b.eclipseStrength, t);
  const nightModeVal = lerp(a.nightMode, b.nightMode, t);
  world.skyDomeMat.uniforms.uEclipseStrength.value = eclStrength;
  world.skyDomeMat.uniforms.uNightMode.value = nightModeVal;

  // Ringworld Surface Shader
  world.ringSurfaceMat.uniforms.uSunDir.value.copy(sunDir);
  world.ringSurfaceMat.uniforms.uDayTint.value.copy(a.ringDayTint).lerp(b.ringDayTint, t);
  world.ringSurfaceMat.uniforms.uNightAmbient.value.copy(a.ringNightAmbient).lerp(b.ringNightAmbient, t);
  world.ringSurfaceMat.uniforms.uHazeColor.value.copy(a.ringHazeColor).lerp(b.ringHazeColor, t);
  world.ringSurfaceMat.uniforms.uHazeStrength.value = lerp(a.ringHazeStrength, b.ringHazeStrength, t);
  world.ringSurfaceMat.uniforms.uSpaceBlend.value = spaceBlend;
  world.ringSurfaceMat.uniforms.uEclipseStrength.value = eclStrength;
  world.ringSurfaceMat.uniforms.uUmbraCenterTheta.value = umbraTheta;
  world.ringSurfaceMat.uniforms.uNightMode.value = lerp(a.nightMode, b.nightMode, t);
  world.ringSurfaceMat.uniforms.uCityGlowBoost.value = 1.05 + eclStrength * 0.45 + spaceBlend * 0.25;

  // Ringworld Outer Hull & Inner Atmospheric Halo
  world.ringHullMat.emissiveIntensity = 0.65 + eclStrength * 0.85 + lerp(a.nightMode, b.nightMode, t) * 0.55;
  world.ringAtmoRimMat.uniforms.uOpacity.value =
    (0.24 + spaceBlend * 0.16) * (1.0 - lerp(a.nightMode, b.nightMode, t) * 0.35);

  // Gas Giant, Ice Rings & Diamond-Ring Solar Corona
  world.gasGiantMat.uniforms.uSunDir.value.copy(sunDir);
  world.gasGiantMat.uniforms.uEclipseStrength.value = eclStrength;
  world.gasRingMat.uniforms.uSunDir.value.copy(sunDir);
  world.gasRingMat.uniforms.uEclipseStrength.value = eclStrength;

  const coronaInt = lerp(a.coronaIntensity, b.coronaIntensity, t);
  world.eclipseCoronaMat.uniforms.uIntensity.value = coronaInt;
  world.eclipseCoronaMat.uniforms.uDiamondAngle.value = diamondAngle;
  world.eclipseCoronaMat.uniforms.uDiamondBoost.value = diamondBoost;
  world.eclipseCoronaMesh.visible = coronaInt > 0.01;

  // Alpine Fjord Mirror Water
  world.waterMat.uniforms.uSunDir.value.copy(sunDir);
  world.waterMat.uniforms.uSunColor.value.copy(a.sunColor).lerp(b.sunColor, t);
  world.waterMat.uniforms.uShallowColor.value.copy(a.waterShallow).lerp(b.waterShallow, t);
  world.waterMat.uniforms.uDeepColor.value.copy(a.waterDeep).lerp(b.waterDeep, t);
  world.waterMat.uniforms.uSkyTint.value.copy(a.waterSkyTint).lerp(b.waterSkyTint, t);
  world.waterMat.uniforms.uReflectionStrength.value = lerp(a.waterReflStrength, b.waterReflStrength, t);
  world.waterMat.uniforms.uFogColor.value.copy(a.ringHazeColor).lerp(b.ringHazeColor, t);
  world.waterMat.uniforms.uFogDensity.value = lerp(a.waterFogDensity, b.waterFogDensity, t);

  // Forerunner Spire Beams, Emissive Armor & Point Lights
  const beamInt = lerp(a.beamIntensity, b.beamIntensity, t);
  const spireEmissive = lerp(a.spireEmissive, b.spireEmissive, t);
  const ptInt = lerp(a.spirePointIntensity, b.spirePointIntensity, t);
  world.forerunnerMat.emissiveIntensity = spireEmissive;

  tmpColorA.setHex(0x88dcff).lerp(new THREE.Color(0xc4f2ff), Math.min(1, (beamInt - 1.0) * 0.7));
  world.forerunnerGlowMat.color.copy(tmpColorA);

  for (const sp of world.spires) {
    sp.beamCoreMat.uniforms.uIntensity.value = beamInt;
    sp.beamHaloMat.uniforms.uIntensity.value = beamInt * 0.78;
    if (sp.beaconLight) {
      sp.beaconLight.intensity = ptInt;
    }
  }
  for (const mb of world.orbitalBeamMats) {
    mb.uniforms.uIntensity.value = (0.65 + eclStrength * 1.15 + lerp(a.nightMode, b.nightMode, t) * 0.75) * (0.75 + spaceBlend * 0.55);
  }

  // Polar Aurora Curtains (fade smoothly out in Orbital space view)
  const auroraOp = lerp(a.auroraOpacity, b.auroraOpacity, t) * (1.0 - spaceBlend);
  world.auroraMat.uniforms.uOpacity.value = auroraOp;
  world.auroraGroup.visible = auroraOp > 0.01;

  // Post-processing Bloom, Anamorphic Sky-Beam Streak & Exposure
  bloomPass.strength = lerp(a.bloomStrength, b.bloomStrength, t);
  bloomPass.threshold = lerp(a.bloomThreshold, b.bloomThreshold, t);
  cinematicPass.uniforms.uStreakIntensity.value = lerp(a.streakIntensity, b.streakIntensity, t);
  cinematicPass.uniforms.uStreakTint.value.copy(a.streakTint).lerp(b.streakTint, t);
  renderer.toneMappingExposure = lerp(a.exposure, b.exposure, t);
}

let shadowMapInitialized = false;

function renderPlanarWaterReflection() {
  const spaceBlend = computeSpaceBlend();
  if (spaceBlend > 0.72 || camera.position.y <= WATER_Y + 0.05) {
    return;
  }

  // Mirror camera eye across horizontal water plane y = WATER_Y; tilt reflection look slightly upward
  // with wider FOV so full arching Ringworld + spire beams + aurora stay cleanly inside reflectionRT
  reflectionCamera.fov = Math.min(82, camera.fov + 14);
  reflectionCamera.aspect = camera.aspect;
  reflectionCamera.near = camera.near;
  reflectionCamera.far = camera.far;
  reflectionCamera.updateProjectionMatrix();

  reflectionCamera.position.set(
    camera.position.x,
    2 * WATER_Y - camera.position.y,
    camera.position.z,
  );

  tmpForward.set(0, 0, -1).applyQuaternion(camera.quaternion);
  tmpReflForward.set(tmpForward.x, Math.max(0.14, -tmpForward.y * 0.4 + 0.16), tmpForward.z).normalize();
  tmpReflTarget.copy(reflectionCamera.position).add(tmpReflForward);
  reflectionCamera.up.set(0, 1, 0);
  reflectionCamera.lookAt(tmpReflTarget);
  reflectionCamera.updateMatrixWorld(true);

  // Projective texture matrix mapping any water-plane worldPos -> reflected pixel in reflectionRT
  reflMatrix.copy(textureBiasMatrix);
  reflMatrix.multiply(reflectionCamera.projectionMatrix);
  reflMatrix.multiply(reflectionCamera.matrixWorldInverse);
  world.waterMat.uniforms.uTextureMatrix.value.copy(reflMatrix);

  // Hide water & enable underwater clipping so submerged lake-bed never blocks reflectionCamera
  world.waterMesh.visible = false;
  renderer.localClippingEnabled = true;
  for (const m of world.clipMaterials) {
    m.clippingPlanes = [world.waterClipPlane];
  }
  for (const sm of world.shaderClipMaterials) {
    sm.uniforms.uClipY.value = WATER_Y - 0.05;
  }

  // Keep sky dome centered on reflection camera during reflection pass
  world.skyDome.position.copy(reflectionCamera.position);

  // Align eclipse corona to reflection camera for crisp mirrored diamond-ring reflection
  if (world.eclipseCoronaMesh.visible) {
    tmpCoronaOffset.copy(GAS_GIANT_POS).sub(reflectionCamera.position).normalize();
    world.eclipseCoronaMesh.position.copy(GAS_GIANT_POS).addScaledVector(tmpCoronaOffset, 24);
    world.eclipseCoronaMesh.lookAt(reflectionCamera.position);
  }

  const prevTarget = renderer.getRenderTarget();
  const prevShadows = renderer.shadowMap.autoUpdate;
  // On frame 0 allow shadowMap autoUpdate so Three.js creates/binds the PCFShadowMap depth texture cleanly!
  renderer.shadowMap.autoUpdate = !shadowMapInitialized;
  renderer.setRenderTarget(reflectionRT);
  renderer.clear();
  renderer.render(world.scene, reflectionCamera);
  shadowMapInitialized = true;
  renderer.setRenderTarget(prevTarget);
  renderer.shadowMap.autoUpdate = prevShadows;

  // Restore main-pass state
  world.waterMesh.visible = true;
  renderer.localClippingEnabled = false;
  for (const m of world.clipMaterials) {
    m.clippingPlanes = null;
  }
  for (const sm of world.shaderClipMaterials) {
    sm.uniforms.uClipY.value = -9999.0;
  }
  world.skyDome.position.copy(camera.position);
  if (world.eclipseCoronaMesh.visible) {
    tmpCoronaOffset.copy(GAS_GIANT_POS).sub(camera.position).normalize();
    world.eclipseCoronaMesh.position.copy(GAS_GIANT_POS).addScaledVector(tmpCoronaOffset, 24);
    world.eclipseCoronaMesh.lookAt(camera.position);
  }
}

let smoothedFps = 60;
let lastFrameMs = performance.now();
let lastDrawCalls = 0;
let lastTriangles = 0;

function renderFrame() {
  renderPlanarWaterReflection();
  renderer.info.reset();
  composer.render();
  shadowMapInitialized = true;
  lastDrawCalls = renderer.info.render.calls;
  lastTriangles = renderer.info.render.triangles;
}

function getMetrics(): DioramaMetrics {
  const info = renderer.info;
  return {
    view: currentView,
    mood: currentMood,
    eclipseCycle,
    eclipsePhase: Number(eclipsePhase.toFixed(4)),
    totality: Number(currentTotality.toFixed(4)),
    time: Number(simTime.toFixed(3)),
    fps: Math.round(smoothedFps),
    drawCalls: lastDrawCalls,
    triangles: lastTriangles,
    geometries: info.memory.geometries,
    textures: info.memory.textures,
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
    resolution: [window.innerWidth, window.innerHeight],
    audioActive: soundscape.active,
    errors: [...errors],
  };
}

// Expose deterministic QA hooks
window.__setDioramaState = (patch: DioramaStatePatch): DioramaMetrics => {
  if (patch.view !== undefined) {
    const resolvedView =
      typeof patch.view === 'number' ? VIEW_BY_NUM[patch.view] ?? 'hero' : patch.view;
    applyCameraPreset(resolvedView, true);
  }
  if (patch.mood !== undefined) {
    currentMood = patch.mood;
    if (patch.eclipseCycle === undefined) {
      eclipseCycle = false;
    }
  }
  if (patch.eclipseCycle !== undefined) {
    eclipseCycle = patch.eclipseCycle;
  }
  if (patch.eclipsePhase !== undefined) {
    eclipsePhase = ((patch.eclipsePhase % 1) + 1) % 1;
  }
  if (patch.hudVisible !== undefined) {
    hudVisible = patch.hudVisible;
  }
  if (patch.time !== undefined) {
    simTime = patch.time;
  }

  syncHud();
  updateAtmosphereAndWorld(0);
  renderFrame();
  return getMetrics();
};

window.__advanceSimulation = (dt: number): DioramaMetrics => {
  const safeDt = Math.max(0, Math.min(30, Number(dt) || 0));
  updateAtmosphereAndWorld(safeDt);
  renderFrame();
  return getMetrics();
};

window.__setCameraPose = (pose: CameraPoseInput): DioramaMetrics => {
  camera.position.set(...pose.position);
  controls.target.set(...pose.target);
  if (pose.fov !== undefined) {
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
  }
  camLerpProgress = 1.0;
  controls.update();
  updateAtmosphereAndWorld(0);
  renderFrame();
  return getMetrics();
};

window.__getDioramaMetrics = (): DioramaMetrics => getMetrics();

function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.resolution.set(w, h);
  cinematicPass.uniforms.uResolution.value.set(w, h);
}
window.addEventListener('resize', handleResize);

// Initial synchronous frame + continuous animation loop
syncHud();
updateAtmosphereAndWorld(0);
renderFrame();

let rafId = 0;
function animate(nowMs: number) {
  rafId = requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;
  smoothedFps = smoothedFps * 0.92 + (1 / dt) * 0.08;

  updateAtmosphereAndWorld(dt);
  renderFrame();
}
rafId = requestAnimationFrame(animate);

window.addEventListener('beforeunload', () => {
  cancelAnimationFrame(rafId);
  window.removeEventListener('resize', handleResize);
  hud.dispose();
  soundscape.dispose();
  reflectionRT.dispose();
  composerTarget.dispose();
  composer.dispose();
  world.dispose();
  textures.dispose();
  renderer.dispose();
});
