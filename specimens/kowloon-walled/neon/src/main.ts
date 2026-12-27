import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import {
  CAMERA_PRESETS,
  type DioramaMetrics,
  type DioramaStateOptions,
  type ViewMode,
  type WeatherMode,
} from './types';
import { createSkyDomeMaterial } from './shaders';
import { buildBaseAndSubUtility } from './geometry/baseAndSubUtility';
import { buildGroundAlley } from './geometry/groundAlley';
import { buildTowersAndCutaway } from './geometry/towersAndCutaway';
import { buildRooftopAndJetliner } from './geometry/rooftopAndJetliner';
import { buildAtmosphere } from './geometry/atmosphere';
import { KowloonAudioEngine } from './audio';
import { DioramaHud } from './hud';

// --- Renderer & Postprocessing Setup (Chrome Metal-Safe) ---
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
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.info.autoReset = false;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#0e1a28', 0.0085);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.25, 280);
camera.position.set(...CAMERA_PRESETS.hero.pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 8.0;
controls.maxDistance = 68.0;
controls.maxPolarAngle = Math.PI * 0.54;
controls.target.set(...CAMERA_PRESETS.hero.target);
controls.update();

// MSAA HalfFloat RenderTarget for crisp Chrome Metal postprocessing (zero transmission materials in scene!)
const renderTarget = new THREE.WebGLRenderTarget(
  Math.max(1, Math.floor(window.innerWidth * renderer.getPixelRatio())),
  Math.max(1, Math.floor(window.innerHeight * renderer.getPixelRatio())),
  {
    type: THREE.HalfFloatType,
    samples: 4,
  }
);
const composer = new EffectComposer(renderer, renderTarget);
const renderPass = new RenderPass(scene, camera);

// Capture true 3D scene triangles & drawCalls right after the main RenderPass (before postprocessing passes)
let lastSceneTriangles = 0;
let lastSceneDrawCalls = 0;
const origRenderPass = renderPass.render.bind(renderPass);
renderPass.render = (r, writeBuffer, readBuffer, deltaTime, maskActive) => {
  r.info.reset();
  origRenderPass(r, writeBuffer, readBuffer, deltaTime, maskActive);
  lastSceneTriangles = r.info.render.triangles;
  lastSceneDrawCalls = r.info.render.calls;
};
composer.addPass(renderPass);

// Strictly calibrated selective bloom: threshold >= 0.92, gentle strength so neon characters NEVER blow out to white!
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.32,
  0.40,
  0.93
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// --- Atmospheric Sky Dome ---
const skyMat = createSkyDomeMaterial();
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 20), skyMat);
scene.add(skyDome);

// --- Lighting Rig (Smoothly Interpolated Across 3 Hong Kong Climates) ---
const hemiLight = new THREE.HemisphereLight('#5c84a8', '#2a221d', 0.95);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight('#8eb8e0', 1.45);
keyLight.position.set(22, 30, 18);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 4;
keyLight.shadow.camera.far = 90;
keyLight.shadow.camera.left = -22;
keyLight.shadow.camera.right = 22;
keyLight.shadow.camera.top = 24;
keyLight.shadow.camera.bottom = -14;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

// Secondary warm museum fill so front facade, iron cages & subterranean Qing wall read with sculptural clarity
const rimFillLight = new THREE.DirectionalLight('#f0a668', 0.62);
rimFillLight.position.set(-18, 12, 22);
scene.add(rimFillLight);

const subShowcaseLight = new THREE.PointLight('#e8b472', 3.4, 18.0, 1.5);
subShowcaseLight.position.set(1.5, -1.2, 12.2);
scene.add(subShowcaseLight);

// --- Assemble 3-Tier Kowloon Walled City Diorama ---
const dioramaRoot = new THREE.Group();
dioramaRoot.name = 'KowloonWalledCityDiorama';
scene.add(dioramaRoot);

const { plinthGroup, subUtilityGroup, drainWaterMat } = buildBaseAndSubUtility();
const { groundAlleyGroup, templeGroup, wetAlleyMat, flickerTubeMat, alleyLights } = buildGroundAlley();
const {
  leftWingGroup,
  rightWingGroup,
  frontFacadeGroup,
  coreLightwellGroup,
  rooftopPads,
  swayingSigns,
  neonEmissiveMaterials,
  interiorLights,
} = buildTowersAndCutaway();
const {
  rooftopGroup,
  flightGroup,
  jetlinerRoot,
  turbineFans,
  strobeRedMat,
  strobeGreenMat,
  beaconMat,
  landingConeMat,
  vortexTrailMat,
  laundryItems,
  pigeons,
} = buildRooftopAndJetliner(rooftopPads);
const atmosphere = buildAtmosphere();

dioramaRoot.add(
  plinthGroup,
  subUtilityGroup,
  groundAlleyGroup,
  templeGroup,
  leftWingGroup,
  rightWingGroup,
  frontFacadeGroup,
  coreLightwellGroup,
  rooftopGroup,
  flightGroup,
  atmosphere.rainGroup,
  atmosphere.steamGroup,
  atmosphere.cadAxisGroup
);

// --- Interactive State ---
let currentView: ViewMode = 'hero';
let currentWeather: WeatherMode = 'rain';
let isExploded = false;
let explodeTarget = 0;
let explodeProgress = 0;
let simTime = 0;
let autoOrbit = false;

// Flyover event state
let flyoverActive = false;
let flyoverElapsed = 0;
const FLYOVER_DURATION = 6.2;

// Camera smooth transition state
let camLerpActive = false;
const camTargetPos = new THREE.Vector3(...CAMERA_PRESETS.hero.pos);
const camTargetLook = new THREE.Vector3(...CAMERA_PRESETS.hero.target);

// FPS rolling tracker
let fpsEstimate = 60;
let frameCount = 0;
let lastFpsSample = performance.now();

const audio = new KowloonAudioEngine();

// Climate visual configurations (strictly zero-whiteout calibrated)
interface ClimateVisuals {
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  skyGlow: string;
  sunDir: [number, number, number];
  sunIntensity: number;
  cloudStrength: number;
  fogColor: string;
  fogDensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiInt: number;
  keyColor: string;
  keyInt: number;
  keyPos: [number, number, number];
  rimColor: string;
  rimInt: number;
  exposure: number;
  bloomStrength: number;
  bloomThreshold: number;
  rainStrength: number;
  windSlant: number;
  wetness: number;
  rainRipples: number;
  neonBoost: number;
  duskMix: number;
  neonEmissiveScale: number;
  landingConeOpacity: number;
}

const CLIMATE_CONFIGS: Record<WeatherMode, ClimateVisuals> = {
  rain: {
    skyZenith: '#070e18',
    skyMid: '#11243a',
    skyHorizon: '#20374c',
    skyGlow: '#325668',
    sunDir: [-0.6, 0.25, -0.75],
    sunIntensity: 0.14,
    cloudStrength: 0.62,
    fogColor: '#0f1e2e',
    fogDensity: 0.0076,
    hemiSky: '#7ea8cf',
    hemiGround: '#3d3028',
    hemiInt: 1.38,
    keyColor: '#a6ccf0',
    keyInt: 1.72,
    keyPos: [22, 30, 20],
    rimColor: '#f5b06e',
    rimInt: 0.92,
    exposure: 1.05,
    bloomStrength: 0.33,
    bloomThreshold: 0.92,
    rainStrength: 0.85,
    windSlant: 0.18,
    wetness: 0.95,
    rainRipples: 1.0,
    neonBoost: 1.14,
    duskMix: 0.0,
    neonEmissiveScale: 1.06,
    landingConeOpacity: 0.25,
  },
  dusk: {
    skyZenith: '#21183a',
    skyMid: '#7d3b54',
    skyHorizon: '#e48c4e',
    skyGlow: '#f6b264',
    sunDir: [-0.72, 0.22, 0.65],
    sunIntensity: 0.72,
    cloudStrength: 0.48,
    fogColor: '#482d3c',
    fogDensity: 0.0058,
    hemiSky: '#f0a884',
    hemiGround: '#43344e',
    hemiInt: 1.55,
    keyColor: '#ffae62',
    keyInt: 2.65,
    keyPos: [-24, 17, 24],
    rimColor: '#b090d4',
    rimInt: 1.15,
    exposure: 1.02,
    bloomStrength: 0.25,
    bloomThreshold: 0.95,
    rainStrength: 0.0,
    windSlant: 0.06,
    wetness: 0.68,
    rainRipples: 0.0,
    neonBoost: 0.92,
    duskMix: 0.85,
    neonEmissiveScale: 0.96,
    landingConeOpacity: 0.15,
  },
  typhoon: {
    skyZenith: '#050b12',
    skyMid: '#0f202c',
    skyHorizon: '#1f3745',
    skyGlow: '#325a6a',
    sunDir: [0.4, 0.35, -0.8],
    sunIntensity: 0.10,
    cloudStrength: 0.90,
    fogColor: '#0e1e2a',
    fogDensity: 0.0102,
    hemiSky: '#6a96ae',
    hemiGround: '#2f2b27',
    hemiInt: 1.28,
    keyColor: '#8ec2de',
    keyInt: 1.58,
    keyPos: [18, 28, 22],
    rimColor: '#eca262',
    rimInt: 0.86,
    exposure: 1.00,
    bloomStrength: 0.27,
    bloomThreshold: 0.95,
    rainStrength: 1.55,
    windSlant: 0.48,
    wetness: 1.0,
    rainRipples: 1.55,
    neonBoost: 1.18,
    duskMix: 0.0,
    neonEmissiveScale: 1.02,
    landingConeOpacity: 0.31,
  },
};

function applyClimateImmediate(mode: WeatherMode): void {
  const cfg = CLIMATE_CONFIGS[mode];
  skyMat.uniforms.uZenithColor.value.set(cfg.skyZenith);
  skyMat.uniforms.uMidColor.value.set(cfg.skyMid);
  skyMat.uniforms.uHorizonColor.value.set(cfg.skyHorizon);
  skyMat.uniforms.uGlowColor.value.set(cfg.skyGlow);
  skyMat.uniforms.uSunDir.value.set(...cfg.sunDir).normalize();
  skyMat.uniforms.uSunIntensity.value = cfg.sunIntensity;
  skyMat.uniforms.uCloudStrength.value = cfg.cloudStrength;
  skyMat.uniforms.uLightning.value = 0.0;

  (scene.fog as THREE.FogExp2).color.set(cfg.fogColor);
  (scene.fog as THREE.FogExp2).density = cfg.fogDensity;

  hemiLight.color.set(cfg.hemiSky);
  hemiLight.groundColor.set(cfg.hemiGround);
  hemiLight.intensity = cfg.hemiInt;

  keyLight.color.set(cfg.keyColor);
  keyLight.intensity = cfg.keyInt;
  keyLight.position.set(...cfg.keyPos);

  rimFillLight.color.set(cfg.rimColor);
  rimFillLight.intensity = cfg.rimInt;

  renderer.toneMappingExposure = cfg.exposure;
  bloomPass.strength = cfg.bloomStrength;
  bloomPass.threshold = cfg.bloomThreshold;

  wetAlleyMat.uniforms.uWetness.value = cfg.wetness;
  wetAlleyMat.uniforms.uRainRipples.value = cfg.rainRipples;
  wetAlleyMat.uniforms.uNeonBoost.value = cfg.neonBoost;
  wetAlleyMat.uniforms.uDuskMix.value = cfg.duskMix;
  wetAlleyMat.uniforms.uSkyReflect.value.set(cfg.skyHorizon);

  landingConeMat.uniforms.uOpacity.value = cfg.landingConeOpacity;

  neonEmissiveMaterials.forEach((m) => {
    m.emissiveIntensity = 1.08 * cfg.neonEmissiveScale;
  });

  // Slightly soften indoor alley lights in dusk so daylight sunset shines through
  const lightScale = mode === 'dusk' ? 0.72 : 1.0;
  alleyLights.forEach((l, idx) => {
    l.intensity = (idx === 2 ? 5.6 : 5.0) * lightScale;
  });
  interiorLights.forEach((l, idx) => {
    l.intensity = (idx === 0 ? 7.5 : 6.0) * lightScale;
  });
}

function applyExplodeTransforms(progress: number): void {
  const p = Math.max(0, Math.min(1, progress));
  const e = p * p * (3 - 2 * p);

  flightGroup.position.set(0, e * 3.1, 0);
  rooftopGroup.position.set(0, e * 2.55, 0);
  frontFacadeGroup.position.set(0, e * 0.25, e * 3.65);
  leftWingGroup.position.set(-e * 3.15, e * 0.15, 0);
  rightWingGroup.position.set(e * 3.15, e * 0.15, 0);
  coreLightwellGroup.position.set(0, e * 0.45, -e * 1.1);
  templeGroup.position.set(0, e * 0.30, -1.6);
  groundAlleyGroup.position.set(0, -e * 0.35, 0);
  subUtilityGroup.position.set(0, -e * 2.60, 0);
  plinthGroup.position.set(0, -e * 3.55, 0);
}

// Anchor resolver map for 8 CAD callouts
const anchorResolvers = {
  flight: flightGroup,
  rooftop: rooftopGroup,
  frontFacade: frontFacadeGroup,
  groundAlley: groundAlleyGroup,
  rightWing: rightWingGroup,
  coreLightwell: coreLightwellGroup,
  temple: templeGroup,
  subUtility: subUtilityGroup,
};

function setView(view: ViewMode, snap = false): void {
  currentView = view;
  isExploded = view === 'explode';
  explodeTarget = isExploded ? 1 : 0;

  const preset = CAMERA_PRESETS[view];
  camTargetPos.set(...preset.pos);
  camTargetLook.set(...preset.target);

  if (snap) {
    camera.position.copy(camTargetPos);
    controls.target.copy(camTargetLook);
    controls.update();
    camLerpActive = false;
    explodeProgress = explodeTarget;
    applyExplodeTransforms(explodeProgress);
  } else {
    camLerpActive = true;
  }
  syncHud();
}

function setWeather(mode: WeatherMode): void {
  currentWeather = mode;
  applyClimateImmediate(mode);
  audio.setWeather(mode);
  syncHud();
}

function triggerFlyover(): void {
  flyoverActive = true;
  flyoverElapsed = 0;
  audio.triggerJetFlyover();
  syncHud();
}

const hud = new DioramaHud(document.getElementById('hud-root')!, {
  onViewChange: (v) => setView(v, false),
  onWeatherChange: (w) => setWeather(w),
  onToggleAudio: () => {
    audio.toggle();
    syncHud();
  },
  onTriggerFlyover: () => triggerFlyover(),
});

function computeJetlinerPose(t: number): { wakeStrength: number; altMeters: number } {
  let wakeStrength = 0.0;
  let altMeters = 18.0;

  if (flyoverActive) {
    const u = Math.min(1, flyoverElapsed / FLYOVER_DURATION);
    // Smooth S-curve sweep from back-left Checkerboard turn right across the rooftops to front-right
    const s = u * u * (3 - 2 * u);
    const x = THREE.MathUtils.lerp(-16.5, 17.5, s);
    const z = THREE.MathUtils.lerp(-9.5, 9.2, s) + Math.sin(s * Math.PI) * 1.4;
    // Dramatic low swoop dip right over the rooftop antenna forest at u ~ 0.5
    const y = 19.2 - Math.sin(s * Math.PI) * 2.4;
    const bankRoll = 0.36 * Math.sin(s * Math.PI) + 0.14;
    const pitch = -0.10 + (s - 0.5) * 0.14;

    jetlinerRoot.position.set(x, y, z);
    jetlinerRoot.rotation.set(bankRoll, -0.48 + Math.sin(s * Math.PI) * 0.12, pitch);

    wakeStrength = Math.exp(-Math.pow((u - 0.52) / 0.19, 2));
    altMeters = 12 + (y - 16.8) * 6;
    vortexTrailMat.opacity = 0.24 + wakeStrength * 0.28;
    landingConeMat.uniforms.uOpacity.value = CLIMATE_CONFIGS[currentWeather].landingConeOpacity + wakeStrength * 0.10;
  } else {
    // Iconic museum floating approach pose right above the rooftops with subtle aerodynamic hover breathing
    const breathY = Math.sin(t * 1.15) * 0.14;
    const bankWave = Math.sin(t * 0.85) * 0.032;
    const typhoonJitter = currentWeather === 'typhoon' ? Math.sin(t * 5.2) * 0.038 : 0;

    jetlinerRoot.position.set(
      0.2 + Math.sin(t * 0.55) * 0.26,
      16.9 + breathY,
      0.6 + Math.cos(t * 0.55) * 0.18
    );
    jetlinerRoot.rotation.set(0.24 + bankWave + typhoonJitter, -0.48, -0.09 + Math.cos(t * 0.9) * 0.015);
    vortexTrailMat.opacity = currentWeather === 'dusk' ? 0.16 : 0.26;
    landingConeMat.uniforms.uOpacity.value = CLIMATE_CONFIGS[currentWeather].landingConeOpacity;
    altMeters = 18.0 + breathY * 4.0;
  }

  return { wakeStrength, altMeters };
}

function syncHud(altMeters = 18): void {
  hud.syncState(currentView, currentWeather, audio.isEnabled(), flyoverActive, altMeters);
}

/**
 * Advances every shader, turbine, strobe, laundry line, swaying neon sign, pigeon, rain streak, and camera step.
 */
function stepSimulation(dt: number): void {
  const clampedDt = Math.min(Math.max(dt, 0), 0.1);
  simTime += clampedDt;

  if (flyoverActive) {
    flyoverElapsed += clampedDt;
    if (flyoverElapsed >= FLYOVER_DURATION) {
      flyoverActive = false;
      flyoverElapsed = 0;
      syncHud(18);
    }
  }

  // Smoothly approach explode target
  if (Math.abs(explodeTarget - explodeProgress) > 0.0005) {
    explodeProgress += (explodeTarget - explodeProgress) * Math.min(1, clampedDt * 5.5);
    if (Math.abs(explodeTarget - explodeProgress) < 0.002) explodeProgress = explodeTarget;
    applyExplodeTransforms(explodeProgress);
  }

  // Smooth camera transition
  if (camLerpActive) {
    const k = Math.min(1, clampedDt * 5.2);
    camera.position.lerp(camTargetPos, k);
    controls.target.lerp(camTargetLook, k);
    if (camera.position.distanceTo(camTargetPos) < 0.05 && controls.target.distanceTo(camTargetLook) < 0.05) {
      camLerpActive = false;
    }
  }

  if (autoOrbit && !camLerpActive) {
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.65;
  } else {
    controls.autoRotate = false;
  }
  controls.update();

  // Update shaders
  skyMat.uniforms.uTime.value = simTime;
  wetAlleyMat.uniforms.uTime.value = simTime;
  landingConeMat.uniforms.uTime.value = simTime;
  drainWaterMat.uniforms.uTime.value = simTime;

  const climateCfg = CLIMATE_CONFIGS[currentWeather];

  // Subtle typhoon distant storm sheet lightning (strictly luminance-capped so ZERO bloom whiteout!)
  if (currentWeather === 'typhoon') {
    const pulse = Math.pow(Math.max(Math.sin(simTime * 0.9) * Math.sin(simTime * 3.7), 0), 12);
    skyMat.uniforms.uLightning.value = pulse * 0.55;
    keyLight.intensity = climateCfg.keyInt + pulse * 0.45;
  } else {
    skyMat.uniforms.uLightning.value = 0;
  }

  // Jetliner pose, spinning turbofan blades & synchronized aviation strobes
  const { wakeStrength, altMeters } = computeJetlinerPose(simTime);
  for (const fan of turbineFans) {
    fan.rotation.x += clampedDt * (18.0 + wakeStrength * 14.0);
  }

  const strobePhase = (simTime * 1.45) % 1.0;
  const strobeFlash = strobePhase < 0.12 || (strobePhase > 0.20 && strobePhase < 0.30) ? 1.45 : 0.65;
  strobeRedMat.emissiveIntensity = strobeFlash;
  strobeGreenMat.emissiveIntensity = strobeFlash;
  const beaconPulse = Math.sin(simTime * 4.2) > 0.3 ? 1.42 : 0.45;
  beaconMat.emissiveIntensity = beaconPulse;

  // Wind & jetliner wake turbulence on swaying neon signs & fluttering rooftop laundry
  const gustAmp = (currentWeather === 'typhoon' ? 0.085 : currentWeather === 'rain' ? 0.022 : 0.012) + wakeStrength * 0.095;
  for (const s of swayingSigns) {
    s.pivot.rotation.z = s.baseRotZ + Math.sin(simTime * (2.6 + wakeStrength * 3.2) + s.phase) * gustAmp;
    s.pivot.rotation.x = s.baseRotX + Math.cos(simTime * 2.1 + s.phase) * gustAmp * 0.55;
  }

  const laundryAmp = (currentWeather === 'typhoon' ? 0.55 : 0.16) + wakeStrength * 0.62;
  for (const l of laundryItems) {
    l.mesh.rotation.x = l.baseRotX + Math.abs(Math.sin(simTime * 4.4 + l.phase)) * laundryAmp;
  }

  // Alley fluorescent tube subtle flicker during typhoon gusts or jetliner wake
  if (currentWeather === 'typhoon' || wakeStrength > 0.25) {
    const fl = Math.sin(simTime * 37.0) * Math.sin(simTime * 13.7);
    flickerTubeMat.emissiveIntensity = fl > 0.55 ? 0.25 : 1.08;
  } else {
    flickerTubeMat.emissiveIntensity = 1.05;
  }

  // Circling rooftop pigeons
  for (const pg of pigeons) {
    const a = simTime * pg.speed + pg.phase;
    const x = pg.center.x + Math.cos(a) * pg.radius;
    const z = pg.center.z + Math.sin(a) * pg.radius;
    const y = pg.center.y + Math.sin(a * 2.0) * 0.25;
    pg.mesh.position.set(x, y, z);
    pg.mesh.rotation.y = -a;
    const flap = Math.sin(simTime * 16.0 + pg.phase) * 0.65;
    pg.wingL.rotation.z = flap;
    pg.wingR.rotation.z = -flap;
  }

  // Update rain streaks, steam wisps & CAD guide rails
  atmosphere.update(clampedDt, simTime, climateCfg.rainStrength, climateCfg.windSlant + wakeStrength * 0.22, explodeProgress);

  if (flyoverActive) {
    syncHud(altMeters);
  }
}

function renderFrame(): void {
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  composer.render();
  hud.updateCadCallouts(explodeProgress, camera, anchorResolvers);
}

// --- Keyboard Shortcuts (1, 2, 3, 4, Space, M) ---
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.key === '1') {
    setView('hero');
  } else if (e.key === '2') {
    setView('detail');
  } else if (e.key === '3') {
    const order: WeatherMode[] = ['rain', 'dusk', 'typhoon'];
    const next = order[(order.indexOf(currentWeather) + 1) % order.length];
    setWeather(next);
  } else if (e.key === '4') {
    setView(currentView === 'explode' ? 'hero' : 'explode');
  } else if (e.code === 'Space') {
    e.preventDefault();
    triggerFlyover();
  } else if (e.key === 'm' || e.key === 'M') {
    audio.toggle();
    syncHud();
  }
});

// Cancel camera lerp when user manually drags OrbitControls
controls.addEventListener('start', () => {
  camLerpActive = false;
});

// Resize handler
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
  hud.updateCadCallouts(explodeProgress, camera, anchorResolvers);
});

// --- Deterministic Automation Hooks (Required) ---
window.__setDioramaState = (opts: DioramaStateOptions) => {
  if (typeof opts.time === 'number') {
    simTime = opts.time;
  }
  if (typeof opts.autoOrbit === 'boolean') {
    autoOrbit = opts.autoOrbit;
  }
  if (opts.weather) {
    currentWeather = opts.weather;
    applyClimateImmediate(currentWeather);
    audio.setWeather(currentWeather);
  }
  if (opts.view) {
    setView(opts.view, true);
  }
  if (typeof opts.exploded === 'boolean') {
    isExploded = opts.exploded;
    explodeTarget = isExploded ? 1 : 0;
    explodeProgress = explodeTarget;
    if (isExploded) currentView = 'explode';
    applyExplodeTransforms(explodeProgress);
  }
  if (typeof opts.explodeProgress === 'number') {
    explodeProgress = Math.max(0, Math.min(1, opts.explodeProgress));
    explodeTarget = explodeProgress;
    isExploded = explodeProgress > 0.5;
    applyExplodeTransforms(explodeProgress);
  }
  if (typeof opts.flyover === 'boolean') {
    flyoverActive = opts.flyover;
    flyoverElapsed = opts.flyover ? FLYOVER_DURATION * 0.48 : 0;
  }

  stepSimulation(0);
  syncHud();
  renderFrame();
};

window.__advanceSimulation = (dt: number) => {
  stepSimulation(dt);
  renderFrame();
};

window.__setCameraPose = (pos: [number, number, number], target: [number, number, number]) => {
  camLerpActive = false;
  camera.position.set(pos[0], pos[1], pos[2]);
  controls.target.set(target[0], target[1], target[2]);
  controls.update();
  renderFrame();
};

window.__getDioramaMetrics = (): DioramaMetrics => {
  const calloutStats = hud.measureCallouts(explodeProgress);
  return {
    fps: Math.round(fpsEstimate),
    triangles: lastSceneTriangles,
    drawCalls: lastSceneDrawCalls,
    weather: currentWeather,
    view: currentView,
    exploded: isExploded,
    explodeProgress: Number(explodeProgress.toFixed(3)),
    calloutCount: calloutStats.calloutCount,
    calloutOverlaps: calloutStats.calloutOverlaps,
    calloutOutOfBounds: calloutStats.calloutOutOfBounds,
  };
};

// --- Initial Hero State & Animation Loop ---
applyClimateImmediate('rain');
applyExplodeTransforms(0);
syncHud(18);
stepSimulation(0.016);
renderFrame();

let prevNow = performance.now();
function animate(now: number): void {
  requestAnimationFrame(animate);
  const dt = (now - prevNow) / 1000;
  prevNow = now;

  frameCount++;
  if (now - lastFpsSample >= 500) {
    fpsEstimate = (frameCount * 1000) / Math.max(1, now - lastFpsSample);
    frameCount = 0;
    lastFpsSample = now;
  }

  stepSimulation(dt);
  renderFrame();
}
requestAnimationFrame(animate);
