import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createProceduralTextures } from './textures';
import { buildMethaloxEngine } from './engineGeometry';
import { createCalloutController } from './callouts';
import { createRocketAudio } from './audio';
import type { DioramaMetrics, DioramaStateOptions, ViewMode, WeatherMode } from './types';

// === DOM REFERENCES ===
const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement;
const calloutLayer = document.getElementById('callout-layer') as HTMLElement;
const calloutSvg = document.getElementById('callout-svg') as unknown as SVGSVGElement;
const statusDot = document.getElementById('status-dot') as HTMLElement;
const flowLegend = document.getElementById('flow-legend') as HTMLElement;
const telePc = document.getElementById('tele-pc') as HTMLElement;
const teleThrust = document.getElementById('tele-thrust') as HTMLElement;
const teleRpm = document.getElementById('tele-rpm') as HTMLElement;
const teleThrottle = document.getElementById('tele-throttle') as HTMLElement;
const btnAudio = document.getElementById('btn-audio') as HTMLButtonElement;
const audioIcon = document.getElementById('audio-icon') as HTMLElement;
const btnIgnite = document.getElementById('btn-ignite') as HTMLButtonElement;
const igniteLabel = document.getElementById('ignite-label') as HTMLElement;

// === RENDERER & SCENE ===
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.info.autoReset = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x060a14);
scene.fog = new THREE.FogExp2(0x060a14, 0.022);

// Studio reflections via procedural RoomEnvironment (strictly zero network requests)
const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.72;
pmrem.dispose();

// === CAMERA & CONTROLS ===
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 120);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 2.4;
controls.maxDistance = 28;
controls.maxPolarAngle = Math.PI * 0.56;
controls.minPolarAngle = Math.PI * 0.14;

const CAMERA_PRESETS: Record<ViewMode, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
  hero: {
    pos: new THREE.Vector3(7.15, 1.18, 12.65),
    target: new THREE.Vector3(0.0, 0.12, 0.0),
  },
  detail: {
    pos: new THREE.Vector3(3.05, 2.22, 4.15),
    target: new THREE.Vector3(0.0, 1.82, 0.0),
  },
  explode: {
    pos: new THREE.Vector3(7.85, 1.50, 14.35),
    target: new THREE.Vector3(0.0, 0.25, 0.0),
  },
};

camera.position.copy(CAMERA_PRESETS.hero.pos);
controls.target.copy(CAMERA_PRESETS.hero.target);
controls.update();

// === LIGHTING RIG ===
const hemiLight = new THREE.HemisphereLight(0x88b4ff, 0x161d2b, 0.58);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xdcebff, 2.1);
keyLight.position.set(7.5, 10.5, 9.5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 32;
keyLight.shadow.camera.left = -7;
keyLight.shadow.camera.right = 7;
keyLight.shadow.camera.top = 7;
keyLight.shadow.camera.bottom = -7;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const rimLightLeft = new THREE.DirectionalLight(0x52c4ff, 1.35);
rimLightLeft.position.set(-9.0, 4.5, -5.0);
scene.add(rimLightLeft);

const rimLightRight = new THREE.DirectionalLight(0xffb470, 0.95);
rimLightRight.position.set(8.5, 3.2, -6.5);
scene.add(rimLightRight);

const cutawayFillLight = new THREE.PointLight(0xe0efff, 2.4, 9.0, 1.8);
cutawayFillLight.position.set(2.8, 2.2, 3.4);
scene.add(cutawayFillLight);

// Subtle aerospace bay backdrop floor grid & architectural rear halo wall
const floorGeo = new THREE.PlaneGeometry(72, 72);
const floorMat = new THREE.MeshStandardMaterial({
  color: 0x0b111d,
  metalness: 0.45,
  roughness: 0.72,
});
const bayFloor = new THREE.Mesh(floorGeo, floorMat);
bayFloor.rotation.x = -Math.PI * 0.5;
bayFloor.position.y = -4.37;
bayFloor.receiveShadow = true;
scene.add(bayFloor);

const bayGrid = new THREE.GridHelper(36, 36, 0x263854, 0x142033);
bayGrid.position.y = -4.355;
scene.add(bayGrid);

// === PROCEDURAL TEXTURES & METHALOX ENGINE RIG ===
const textures = createProceduralTextures();
const engineRig = buildMethaloxEngine(textures);
scene.add(engineRig.root);

// === POST-PROCESSING (CHROME METAL SAFE: MSAA HalfFloatType + Selective Bloom >= 0.90) ===
const renderTarget = new THREE.WebGLRenderTarget(
  window.innerWidth * renderer.getPixelRatio(),
  window.innerHeight * renderer.getPixelRatio(),
  {
    type: THREE.HalfFloatType,
    samples: 4,
  }
);
const composer = new EffectComposer(renderer, renderTarget);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.20, // ultra-clean subtle aura, strictly ZERO bloom whiteout
  0.35,
  0.96  // strictly >= 0.90 threshold
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// === CALLOUTS & AUDIO ===
const callouts = createCalloutController(calloutLayer, calloutSvg);
const audio = createRocketAudio();

// === SIMULATION STATE ===
let currentView: ViewMode = 'hero';
let currentWeather: WeatherMode = 'staticfire';
let targetExplode = 0;
let explodeProgress = 0;
let simTime = 0;
let autoOrbit = false;
let ignitionSweepTimer = 0; // > 0 means Spacebar ignition + TVC gimbal sweep active
let cameraLerpActive = false;
const desiredCamPos = CAMERA_PRESETS.hero.pos.clone();
const desiredCamTarget = CAMERA_PRESETS.hero.target.clone();

// FPS smoothing
let fpsEstimate = 60;
let lastWallTime = performance.now();

function applyWeatherLighting(weather: WeatherMode) {
  if (weather === 'staticfire') {
    scene.background = new THREE.Color(0x050914);
    (scene.fog as THREE.FogExp2).color.setHex(0x050914);
    (scene.fog as THREE.FogExp2).density = 0.022;
    scene.environmentIntensity = 0.72;
    hemiLight.color.setHex(0x88b4ff);
    hemiLight.groundColor.setHex(0x161c2e);
    hemiLight.intensity = 0.56;
    keyLight.color.setHex(0xdcebff);
    keyLight.intensity = 2.05;
    rimLightLeft.color.setHex(0x52c4ff);
    rimLightLeft.intensity = 1.4;
    rimLightRight.color.setHex(0xffb470);
    rimLightRight.intensity = 0.95;
    cutawayFillLight.color.setHex(0xdcebff);
    cutawayFillLight.intensity = 1.95;
    bloomPass.strength = 0.20;
    bloomPass.threshold = 0.96;
    renderer.toneMappingExposure = 1.00;
    floorMat.color.setHex(0x0a101c);
  } else if (weather === 'chilldown') {
    scene.background = new THREE.Color(0x0d1b2f);
    (scene.fog as THREE.FogExp2).color.setHex(0x0d1b2f);
    (scene.fog as THREE.FogExp2).density = 0.017;
    scene.environmentIntensity = 0.92;
    hemiLight.color.setHex(0xbde2ff);
    hemiLight.groundColor.setHex(0x1b304a);
    hemiLight.intensity = 0.90;
    keyLight.color.setHex(0xe8f6ff);
    keyLight.intensity = 2.35;
    rimLightLeft.color.setHex(0x5cd8ff);
    rimLightLeft.intensity = 1.65;
    rimLightRight.color.setHex(0x74ffd4);
    rimLightRight.intensity = 1.05;
    cutawayFillLight.color.setHex(0xdcf4ff);
    cutawayFillLight.intensity = 2.55;
    bloomPass.strength = 0.16;
    bloomPass.threshold = 0.96;
    renderer.toneMappingExposure = 1.02;
    floorMat.color.setHex(0x132238);
  } else {
    // Thermal & X-Ray Telemetry Mode — crisp industrial dark-amber FLIR contrast, ZERO whiteout
    scene.background = new THREE.Color(0x0b0714);
    (scene.fog as THREE.FogExp2).color.setHex(0x0b0714);
    (scene.fog as THREE.FogExp2).density = 0.020;
    scene.environmentIntensity = 0.38;
    hemiLight.color.setHex(0x7058a8);
    hemiLight.groundColor.setHex(0x28120e);
    hemiLight.intensity = 0.44;
    keyLight.color.setHex(0xffd2a8);
    keyLight.intensity = 1.25;
    rimLightLeft.color.setHex(0x3a88ff);
    rimLightLeft.intensity = 1.20;
    rimLightRight.color.setHex(0xff7228);
    rimLightRight.intensity = 1.25;
    cutawayFillLight.color.setHex(0xffc694);
    cutawayFillLight.intensity = 1.45;
    bloomPass.strength = 0.18;
    bloomPass.threshold = 0.96;
    renderer.toneMappingExposure = 0.96;
    floorMat.color.setHex(0x120b1c);
  }
}

function syncHudUI() {
  document.querySelectorAll<HTMLButtonElement>('.mode-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.weather === currentWeather);
  });
  document.querySelectorAll<HTMLButtonElement>('.dock-btn[data-view]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === currentView);
  });

  statusDot.classList.remove('mode-chilldown', 'mode-thermal');
  if (currentWeather === 'chilldown') statusDot.classList.add('mode-chilldown');
  if (currentWeather === 'thermal') statusDot.classList.add('mode-thermal');

  flowLegend.classList.toggle('hidden', explodeProgress > 0.35);

  const firing = ignitionSweepTimer > 0;
  btnIgnite.classList.toggle('firing', firing);
  igniteLabel.textContent = firing ? '推力矢量摆动中...' : '满推力点火与摆动';
}

function setView(view: ViewMode, snap = false) {
  currentView = view;
  targetExplode = view === 'explode' ? 1 : 0;
  const preset = CAMERA_PRESETS[view];
  desiredCamPos.copy(preset.pos);
  desiredCamTarget.copy(preset.target);
  if (snap) {
    explodeProgress = targetExplode;
    camera.position.copy(desiredCamPos);
    controls.target.copy(desiredCamTarget);
    cameraLerpActive = false;
    controls.update();
  } else {
    cameraLerpActive = true;
  }
  syncHudUI();
}

function setWeather(weather: WeatherMode) {
  currentWeather = weather;
  applyWeatherLighting(weather);
  syncHudUI();
}

function triggerIgnitionSweep() {
  if (currentWeather === 'chilldown') {
    setWeather('staticfire');
  }
  if (currentView === 'explode') {
    setView('hero');
  }
  ignitionSweepTimer = 6.5;
  audio.triggerIgnitionSurge();
  syncHudUI();
}

function updateTelemetryDisplay(throttle: number, rpmRatio: number) {
  const isChill = currentWeather === 'chilldown';
  const pc = isChill ? 18 : Math.round(300 * throttle);
  const thrust = isChill ? 0 : Math.round(230 * throttle);
  const rpm = Math.round(36000 * rpmRatio);
  const pct = isChill ? 0 : Math.round(throttle * 100);

  telePc.innerHTML = `${pc}<small> bar</small>`;
  teleThrust.innerHTML = `${thrust}<small> tf</small>`;
  teleRpm.innerHTML = `${rpm.toLocaleString('en-US')}<small> RPM</small>`;
  teleThrottle.innerHTML = `${pct}<small>%</small>`;
}

// === CORE STEP & RENDER ===
function stepSimulation(dt: number, doRender = true) {
  const clampedDt = Math.min(Math.max(dt, 0), 0.1);
  simTime += clampedDt;

  // Smooth explode interpolation
  const expDiff = targetExplode - explodeProgress;
  if (Math.abs(expDiff) > 0.0005) {
    explodeProgress += expDiff * Math.min(1, clampedDt * 6.5);
  } else {
    explodeProgress = targetExplode;
  }

  // Camera smooth preset transition (cancelled immediately if user drags)
  if (cameraLerpActive) {
    const k = Math.min(1, clampedDt * 5.2);
    camera.position.lerp(desiredCamPos, k);
    controls.target.lerp(desiredCamTarget, k);
    if (
      camera.position.distanceTo(desiredCamPos) < 0.015 &&
      controls.target.distanceTo(desiredCamTarget) < 0.015
    ) {
      camera.position.copy(desiredCamPos);
      controls.target.copy(desiredCamTarget);
      cameraLerpActive = false;
    }
  } else if (autoOrbit) {
    const offset = camera.position.clone().sub(controls.target);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), clampedDt * 0.24);
    camera.position.copy(controls.target).add(offset);
  }
  controls.update();

  // Compute throttle, RPM, and TVC gimbal angles
  let throttle = currentWeather === 'chilldown' ? 0.0 : 1.0;
  let rpmRatio = currentWeather === 'chilldown' ? 0.14 : 1.0;
  let gimbalX = Math.sin(simTime * 0.75) * 0.025; // subtle alive micro-trim
  let gimbalZ = Math.cos(simTime * 0.55) * 0.015;

  if (ignitionSweepTimer > 0) {
    ignitionSweepTimer = Math.max(0, ignitionSweepTimer - clampedDt);
    const elapsed = 6.5 - ignitionSweepTimer;
    // Dramatic spool-up surge + full ±11° TVC gimbal sweep figure-8
    const spool = elapsed < 0.8 ? THREE.MathUtils.smoothstep(elapsed / 0.8, 0, 1) : 1.0;
    const surge = 1.0 + 0.08 * Math.sin(Math.min(elapsed, Math.PI));
    throttle = Math.max(0.35, spool) * surge;
    rpmRatio = 0.45 + 0.58 * spool;
    const sweepEnv = THREE.MathUtils.smoothstep(elapsed, 0.3, 1.0) * THREE.MathUtils.smoothstep(ignitionSweepTimer, 0.0, 0.9);
    gimbalX = Math.sin(elapsed * 2.15) * 0.195 * sweepEnv; // ~±11.2 degrees
    gimbalZ = Math.sin(elapsed * 4.30) * 0.065 * sweepEnv;
    if (ignitionSweepTimer === 0) {
      syncHudUI();
    }
  }

  // Update 3D aerospace engine assembly, shaders, particles, and dynamic lights
  engineRig.update({
    time: simTime,
    dt: clampedDt,
    weather: currentWeather,
    explodeProgress,
    throttle,
    gimbalAngleX: gimbalX,
    gimbalAngleZ: gimbalZ,
    rpmRatio,
  });

  // Update HUD telemetry & flow legend visibility
  updateTelemetryDisplay(throttle, rpmRatio);
  flowLegend.classList.toggle('hidden', explodeProgress > 0.35);

  // Update Audio
  audio.update({
    weather: currentWeather,
    throttle,
    rpmRatio,
    time: simTime,
  });

  // Update 8 Chinese CAD Callouts when in Explode View
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  callouts.update(camera, engineRig.anchors, explodeProgress > 0.48);

  if (doRender) {
    renderer.info.reset();
    composer.render();
  }
}

// Cancel camera transition if user manually interacts
controls.addEventListener('start', () => {
  cameraLerpActive = false;
});

// === UI EVENT HANDLERS ===
document.querySelectorAll<HTMLButtonElement>('.mode-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    const w = btn.dataset.weather as WeatherMode;
    if (w) setWeather(w);
  });
});

document.querySelectorAll<HTMLButtonElement>('.dock-btn[data-view]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const v = btn.dataset.view as ViewMode;
    if (v) setView(v);
  });
});

btnIgnite.addEventListener('click', () => {
  triggerIgnitionSweep();
});

btnAudio.addEventListener('click', () => {
  const on = audio.toggle();
  btnAudio.classList.toggle('active', on);
  audioIcon.textContent = on ? '🔊' : '🔇';
});

window.addEventListener('keydown', (ev) => {
  if (ev.repeat) return;
  if (ev.code === 'Digit1') {
    setView('hero');
  } else if (ev.code === 'Digit2') {
    setView('detail');
  } else if (ev.code === 'Digit3') {
    const order: WeatherMode[] = ['staticfire', 'chilldown', 'thermal'];
    const next = order[(order.indexOf(currentWeather) + 1) % order.length];
    setWeather(next);
  } else if (ev.code === 'Digit4') {
    setView(currentView === 'explode' ? 'hero' : 'explode');
  } else if (ev.code === 'Space') {
    ev.preventDefault();
    triggerIgnitionSweep();
  } else if (ev.code === 'KeyM') {
    const on = audio.toggle();
    btnAudio.classList.toggle('active', on);
    audioIcon.textContent = on ? '🔊' : '🔇';
  }
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
});

// === DETERMINISTIC AUTOMATION HOOKS (REQUIRED) ===
window.__setDioramaState = (opts: DioramaStateOptions) => {
  if (opts.weather) {
    setWeather(opts.weather);
  }
  if (opts.view) {
    setView(opts.view, true);
  }
  if (typeof opts.exploded === 'boolean') {
    targetExplode = opts.exploded ? 1 : 0;
    explodeProgress = targetExplode;
    if (opts.exploded && !opts.view) {
      currentView = 'explode';
    }
  }
  if (typeof opts.explodeProgress === 'number') {
    targetExplode = THREE.MathUtils.clamp(opts.explodeProgress, 0, 1);
    explodeProgress = targetExplode;
  }
  if (typeof opts.ignite === 'boolean') {
    ignitionSweepTimer = opts.ignite ? 4.8 : 0;
  }
  if (typeof opts.time === 'number') {
    simTime = opts.time;
  }
  if (typeof opts.autoOrbit === 'boolean') {
    autoOrbit = opts.autoOrbit;
  }
  syncHudUI();
  stepSimulation(0, true);
};

window.__advanceSimulation = (dt: number) => {
  stepSimulation(dt, true);
};

window.__setCameraPose = (pos: [number, number, number], target: [number, number, number]) => {
  cameraLerpActive = false;
  camera.position.set(pos[0], pos[1], pos[2]);
  controls.target.set(target[0], target[1], target[2]);
  controls.update();
  stepSimulation(0, true);
};

window.__getDioramaMetrics = (): DioramaMetrics => {
  const layout = callouts.getLayoutMetrics();
  return {
    fps: Math.round(fpsEstimate),
    triangles: renderer.info.render.triangles,
    drawCalls: renderer.info.render.calls,
    weather: currentWeather,
    view: currentView,
    exploded: explodeProgress > 0.5,
    explodeProgress: Number(explodeProgress.toFixed(3)),
    calloutCount: layout.calloutCount,
    calloutOverlaps: layout.calloutOverlaps,
    calloutOutOfBounds: layout.calloutOutOfBounds,
  };
};

// === INITIALIZE & ANIMATION LOOP ===
applyWeatherLighting(currentWeather);
syncHudUI();
stepSimulation(0, true);

function animate(now: number) {
  requestAnimationFrame(animate);
  const dtWall = Math.max((now - lastWallTime) / 1000, 0.001);
  lastWallTime = now;
  const instFps = Math.min(120, 1 / dtWall);
  fpsEstimate = fpsEstimate * 0.9 + instFps * 0.1;

  stepSimulation(dtWall, true);
}
requestAnimationFrame(animate);
