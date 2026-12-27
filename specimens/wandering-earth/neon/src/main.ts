import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createMaterialTextureSet } from './textures';
import { createSkyDomeMaterial } from './shaders';
import { buildPlinthAndSurface } from './builders/buildPlinthAndSurface';
import { buildCrustAndReactor } from './builders/buildCrustAndReactor';
import { buildUndergroundCity } from './builders/buildUndergroundCity';
import { DioramaHud } from './hud';
import { EngineAudioEngine } from './audio';
import type { CalloutSpec, DioramaMetrics, DioramaState, StatePatch, ViewMode, WeatherMode } from './types';

const app = document.getElementById('app')!;

// =========================================================================
// 1. RENDERER, SCENE, CAMERA & CHROME METAL-SAFE COMPOSER
// =========================================================================
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#071222', 0.0044);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.25, 420);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 12;
controls.maxDistance = 95;
controls.maxPolarAngle = Math.PI * 0.62;
controls.minPolarAngle = 0.24;

// MSAA HalfFloat EffectComposer (Strictly NO MeshPhysicalMaterial transmission anywhere!)
const renderTarget = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
  type: THREE.HalfFloatType,
  samples: 4,
});
const composer = new EffectComposer(renderer, renderTarget);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.42, // strength
  0.52, // radius
  0.92 // high selective threshold >= 0.90 to guarantee ZERO snow/daylight whiteout
);
const outputPass = new OutputPass();
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);

// =========================================================================
// 2. SKY DOME, GALLERY FLOOR & LIGHTING RIG
// =========================================================================
const skyMat = createSkyDomeMaterial();
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 24), skyMat);
scene.add(skyDome);

// Subtle dark museum gallery floor catcher below plinth
const floorMat = new THREE.MeshStandardMaterial({
  color: '#090e17',
  roughness: 0.72,
  metalness: 0.35,
});
const galleryFloor = new THREE.Mesh(new THREE.CircleGeometry(68, 48), floorMat);
galleryFloor.rotation.x = -Math.PI / 2;
galleryFloor.position.y = -11.88;
galleryFloor.receiveShadow = true;
scene.add(galleryFloor);

// Lighting Rig (modulated smoothly across thrust / day / festival)
const hemiLight = new THREE.HemisphereLight('#78b4e8', '#2c1e16', 0.72);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight('#b6d8f8', 1.85);
keyLight.position.set(26, 38, 22);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 6;
keyLight.shadow.camera.far = 110;
keyLight.shadow.camera.left = -22;
keyLight.shadow.camera.right = 22;
keyLight.shadow.camera.top = 28;
keyLight.shadow.camera.bottom = -20;
keyLight.shadow.bias = -0.0006;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight('#4ab4ff', 0.95);
rimLight.position.set(-28, 22, -24);
scene.add(rimLight);

// Dynamic nozzle thruster sky-bounce light illuminating upper engine armor & snowdrifts
const thrusterBounceLight = new THREE.PointLight('#4ccdff', 26, 42, 1.45);
thrusterBounceLight.position.set(0, 17.8, 0);
scene.add(thrusterBounceLight);

// Warm cutaway fill light gently accenting the subterranean city opening
const cutawayFillLight = new THREE.PointLight('#ff9a4c', 10, 26, 1.5);
cutawayFillLight.position.set(14.5, -6.0, 14.5);
scene.add(cutawayFillLight);

// =========================================================================
// 3. BUILD ALL THREE TIERS + PLINTH + CAD EXPLODE GUIDE AXES
// =========================================================================
const textures = createMaterialTextureSet();
const dioramaRoot = new THREE.Group();
scene.add(dioramaRoot);

const surfaceBuilt = buildPlinthAndSurface(textures);
const crustBuilt = buildCrustAndReactor(textures);
const undergroundBuilt = buildUndergroundCity(textures);

dioramaRoot.add(surfaceBuilt.plinthGroup);
dioramaRoot.add(undergroundBuilt.tierUnderground);
dioramaRoot.add(crustBuilt.tierCrust);
dioramaRoot.add(surfaceBuilt.tierSurface);

// 3-Tier Explode CAD Technical Guide Axes (cyan-amber vertical rails + elevation ticks)
const explodeGuides = new THREE.Group();
const guideCyanMat = new THREE.MeshBasicMaterial({
  color: '#48d4ff',
  transparent: true,
  opacity: 0,
  depthWrite: false,
});
const guideAmberMat = new THREE.MeshBasicMaterial({
  color: '#ffae48',
  transparent: true,
  opacity: 0,
  depthWrite: false,
});

const cornerCoords: Array<[number, number]> = [
  [12.52, 12.52],
  [-12.52, 12.52],
  [12.52, -12.52],
  [-12.52, -12.52],
];
for (const [cx, cz] of cornerCoords) {
  const upperRod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 16.5, 6), guideCyanMat);
  upperRod.position.set(cx, 4.2, cz);
  explodeGuides.add(upperRod);

  const lowerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 13.0, 6), guideAmberMat);
  lowerRod.position.set(cx, -8.5, cz);
  explodeGuides.add(lowerRod);

  // Elevation tick collars
  for (const ty of [7.2, 2.5, -3.4, -7.2, -13.4]) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.45), ty < -3.0 ? guideAmberMat : guideCyanMat);
    tick.position.set(cx, ty, cz);
    explodeGuides.add(tick);
  }
}
// Central plasma vertical engineering axis visible through gaps during explode
const centerAxis = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 25, 8), guideCyanMat);
centerAxis.position.set(0, -0.5, 0);
explodeGuides.add(centerAxis);

dioramaRoot.add(explodeGuides);

// =========================================================================
// 4. CAMERA PRESETS & STATE MANAGEMENT
// =========================================================================
const CAMERA_PRESETS: Record<ViewMode, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
  hero: {
    pos: new THREE.Vector3(36.5, 10.6, 39.5),
    target: new THREE.Vector3(0.0, 4.4, 0.0),
  },
  detail: {
    pos: new THREE.Vector3(14.8, -2.5, 22.8),
    target: new THREE.Vector3(0.4, -4.3, -0.6),
  },
  explode: {
    pos: new THREE.Vector3(44.5, 13.5, 47.5),
    target: new THREE.Vector3(0.0, 1.4, 0.0),
  },
};

const state: DioramaState = {
  view: 'hero',
  weather: 'thrust',
  exploded: false,
  ignition: false,
  autoOrbit: false,
  audioEnabled: false,
  time: 2.8,
};

// Smooth animation interpolation factors
let explodeFactor = 0;
let ignitionFactor = 0;
let dayMix = 0;
let festivalMix = 0;

let camTargetPos = CAMERA_PRESETS.hero.pos.clone();
let camTargetLook = CAMERA_PRESETS.hero.target.clone();
let camLerping = false;

camera.position.copy(CAMERA_PRESETS.hero.pos);
controls.target.copy(CAMERA_PRESETS.hero.target);
controls.update();

// Stop camera auto-lerp as soon as user drags OrbitControls manually
controls.addEventListener('start', () => {
  camLerping = false;
});

// =========================================================================
// 5. HUD, 8 UEG CAD CALLOUTS & WEBAUDIO
// =========================================================================
const audio = new EngineAudioEngine();

const hud = new DioramaHud(app, {
  onSelectView: (view) => applyView(view, false),
  onSelectWeather: (weather) => applyWeather(weather, false),
  onToggleIgnition: () => toggleIgnition(),
  onToggleAudio: () => {
    state.audioEnabled = audio.toggle();
    audio.setState(state.weather, state.ignition);
    hud.syncState(state);
  },
});

const calloutSpecs: CalloutSpec[] = [
  // 4 LEFT CAD CARDS (Surface -> Crust -> Underground)
  {
    id: 'ueg-nozzle',
    code: 'UEG-01',
    title: '重核聚变磁约束喷口',
    subtitle: '150亿吨推力 · 万米蓝白等离子激波柱',
    tier: 'surface',
    side: 'left',
    accent: 'cyan',
    anchorObject: surfaceBuilt.tierSurface,
    localOffset: new THREE.Vector3(-1.8, 14.5, 1.8),
  },
  {
    id: 'ueg-conveyor',
    code: 'UEG-02',
    title: '巨型斜臂与运石传送桥',
    subtitle: 'CN171六轴重型运石车 · 冰原矿石补给线',
    tier: 'surface',
    side: 'left',
    accent: 'cyan',
    anchorObject: surfaceBuilt.tierSurface,
    localOffset: new THREE.Vector3(-6.2, 4.6, 8.8),
  },
  {
    id: 'ueg-reactor',
    code: 'UEG-03',
    title: '重核聚变主炉芯与磁环',
    subtitle: '三轴逆旋磁约束环 · 液态金属冷却管网',
    tier: 'crust',
    side: 'left',
    accent: 'amber',
    anchorObject: crustBuilt.tierCrust,
    localOffset: new THREE.Vector3(-1.4, -0.4, 2.2),
  },
  {
    id: 'ueg-street',
    code: 'UEG-04',
    title: '地下城人造天幕与商街',
    subtitle: '-5000m恒温+22°C · 老北京涮肉与烟火气',
    tier: 'underground',
    side: 'left',
    accent: 'crimson',
    anchorObject: undergroundBuilt.tierUnderground,
    localOffset: new THREE.Vector3(-3.2, -6.6, 3.6),
  },
  // 4 RIGHT CAD CARDS (Surface -> Elevator -> Crust -> Underground)
  {
    id: 'ueg-ruins',
    code: 'UEG-05',
    title: '极寒冰原与冰封都市遗址',
    subtitle: '地表-84°C · 冰川裂隙与断裂高架桥残骸',
    tier: 'surface',
    side: 'right',
    accent: 'cyan',
    anchorObject: surfaceBuilt.tierSurface,
    localOffset: new THREE.Vector3(8.8, 5.2, -7.2),
  },
  {
    id: 'ueg-elevator',
    code: 'UEG-06',
    title: '地表高速装甲电梯井',
    subtitle: '纵贯冻土与岩层 · 直抵地下城地铁枢纽',
    tier: 'surface',
    side: 'right',
    accent: 'cyan',
    anchorObject: surfaceBuilt.tierSurface,
    localOffset: new THREE.Vector3(9.8, 4.6, 2.2),
  },
  {
    id: 'ueg-strata',
    code: 'UEG-07',
    title: '冻土玄武岩地质剖层',
    subtitle: '地热涡轮换热机组 · 深层承重锚固基桩',
    tier: 'crust',
    side: 'right',
    accent: 'amber',
    anchorObject: crustBuilt.tierCrust,
    localOffset: new THREE.Vector3(7.8, -0.6, -1.6),
  },
  {
    id: 'ueg-metro',
    code: 'UEG-08',
    title: '地下城环线轻轨与春节灯廊',
    subtitle: '高架环形轻轨列车 · 春节十二响红灯笼街',
    tier: 'underground',
    side: 'right',
    accent: 'crimson',
    anchorObject: undergroundBuilt.tierUnderground,
    localOffset: new THREE.Vector3(5.4, -6.5, 4.2),
  },
];
hud.setCallouts(calloutSpecs);

function applyView(view: ViewMode, instant: boolean): void {
  state.view = view;
  state.exploded = view === 'explode';
  const preset = CAMERA_PRESETS[view];
  camTargetPos.copy(preset.pos);
  camTargetLook.copy(preset.target);

  if (instant) {
    camera.position.copy(preset.pos);
    controls.target.copy(preset.target);
    controls.update();
    camLerping = false;
    explodeFactor = state.exploded ? 1 : 0;
  } else {
    camLerping = true;
  }
  hud.syncState(state);
}

function applyWeather(weather: WeatherMode, instant: boolean): void {
  state.weather = weather;
  if (instant) {
    dayMix = weather === 'day' ? 1 : 0;
    festivalMix = weather === 'festival' ? 1 : 0;
  }
  audio.setState(state.weather, state.ignition);
  hud.syncState(state);
}

function toggleIgnition(forceVal?: boolean, instant = false): void {
  state.ignition = forceVal !== undefined ? forceVal : !state.ignition;
  if (instant) {
    ignitionFactor = state.ignition ? 1 : 0;
  } else if (state.ignition) {
    audio.triggerIgnitionPulse();
  }
  audio.setState(state.weather, state.ignition);
  hud.syncState(state);
}

hud.syncState(state);

// Keyboard Controls (1/2/3/4/Space/M)
window.addEventListener('keydown', (ev) => {
  if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) return;
  if (ev.code === 'Digit1') {
    applyView('hero', false);
  } else if (ev.code === 'Digit2') {
    applyView('detail', false);
  } else if (ev.code === 'Digit3') {
    const order: WeatherMode[] = ['thrust', 'day', 'festival'];
    const next = order[(order.indexOf(state.weather) + 1) % order.length];
    applyWeather(next, false);
  } else if (ev.code === 'Digit4') {
    applyView(state.exploded ? 'hero' : 'explode', false);
  } else if (ev.code === 'Space') {
    ev.preventDefault();
    toggleIgnition();
  } else if (ev.code === 'KeyM') {
    state.audioEnabled = audio.toggle();
    audio.setState(state.weather, state.ignition);
    hud.syncState(state);
  }
});

// =========================================================================
// 6. CLIMATE LIGHTING, TIER SEPARATION & SIMULATION TICK
// =========================================================================
const colSkyThrustZ = new THREE.Color('#040915');
const colSkyThrustH = new THREE.Color('#0f2340');
const colSkyDayZ = new THREE.Color('#5a7a99');
const colSkyDayH = new THREE.Color('#9ab6cc');
const colSkyFestZ = new THREE.Color('#0b0714');
const colSkyFestH = new THREE.Color('#251428');

const colFogThrust = new THREE.Color('#071222');
const colFogDay = new THREE.Color('#8da9c2');
const colFogFest = new THREE.Color('#140c1a');

const tmpZ = new THREE.Color();
const tmpH = new THREE.Color();
const tmpFog = new THREE.Color();

let lastTruckPhase = 0;
let lastMetroPhase = 0;
let lastElevatorY = 0;

function updateClimateVisuals(): void {
  // Sky dome smooth interpolation
  tmpZ.copy(colSkyThrustZ).lerp(colSkyDayZ, dayMix).lerp(colSkyFestZ, festivalMix);
  tmpH.copy(colSkyThrustH).lerp(colSkyDayH, dayMix).lerp(colSkyFestH, festivalMix);
  skyMat.uniforms.uZenithColor.value.copy(tmpZ);
  skyMat.uniforms.uHorizonColor.value.copy(tmpH);
  skyMat.uniforms.uBottomColor.value
    .set('#03060c')
    .lerp(new THREE.Color('#304356'), dayMix)
    .lerp(new THREE.Color('#0a060e'), festivalMix);
  skyMat.uniforms.uTime.value = state.time;
  skyMat.uniforms.uAuroraStrength.value = (1.0 - dayMix) * (0.58 + festivalMix * 0.25);
  skyMat.uniforms.uStarStrength.value = 1.0 - dayMix;
  skyMat.uniforms.uSunStrength.value = dayMix;
  skyMat.uniforms.uFestivalMix.value = festivalMix;

  // Scene Fog
  tmpFog.copy(colFogThrust).lerp(colFogDay, dayMix).lerp(colFogFest, festivalMix);
  (scene.fog as THREE.FogExp2).color.copy(tmpFog);
  (scene.fog as THREE.FogExp2).density = THREE.MathUtils.lerp(0.0046, 0.0036, dayMix);

  // Gallery floor tint
  floorMat.color.set('#080d16').lerp(new THREE.Color('#3b4c5e'), dayMix).lerp(new THREE.Color('#100a14'), festivalMix);

  // Key, Hemisphere & Rim lights — strictly calibrated in Day mode to avoid ANY whiteout!
  hemiLight.color.set('#78b4e8').lerp(new THREE.Color('#c8ddf0'), dayMix).lerp(new THREE.Color('#b88aa0'), festivalMix);
  hemiLight.groundColor.set('#2c1e16').lerp(new THREE.Color('#4d5e70'), dayMix).lerp(new THREE.Color('#3c1c14'), festivalMix);
  hemiLight.intensity = THREE.MathUtils.lerp(0.75, 1.05, dayMix);

  keyLight.color.set('#b4d8f8').lerp(new THREE.Color('#e4edf5'), dayMix).lerp(new THREE.Color('#f0c2a8'), festivalMix);
  keyLight.intensity = THREE.MathUtils.lerp(1.75, 1.92, dayMix);

  rimLight.color.set('#46b4ff').lerp(new THREE.Color('#9ec4e2'), dayMix).lerp(new THREE.Color('#ff6e48'), festivalMix);
  rimLight.intensity = THREE.MathUtils.lerp(1.05, 0.62, dayMix);

  // Thruster plasma sky bounce light
  thrusterBounceLight.color
    .set('#4ccdff')
    .lerp(new THREE.Color('#86d8ff'), dayMix * 0.4)
    .lerp(new THREE.Color('#ff7e48'), festivalMix * 0.65);
  thrusterBounceLight.intensity = (26 + ignitionFactor * 18) * THREE.MathUtils.lerp(1.0, 0.32, dayMix);

  // Cutaway warm ambient fill
  cutawayFillLight.intensity = 9.5 + festivalMix * 4.5;

  // Exposure & Selective Bloom (Disciplined across ALL 3 modes -> razor-sharp shock diamonds & ZERO snow whiteout!)
  renderer.toneMappingExposure = THREE.MathUtils.lerp(1.04, 0.92, dayMix) + festivalMix * 0.03;
  bloomPass.threshold = THREE.MathUtils.lerp(0.93, 0.96, dayMix);
  bloomPass.strength = THREE.MathUtils.lerp(0.36 + ignitionFactor * 0.08 + festivalMix * 0.04, 0.20, dayMix);
  bloomPass.radius = THREE.MathUtils.lerp(0.42, 0.32, dayMix);
}

function stepSimulation(dt: number, instantBlend = false): void {
  state.time += dt;

  // Smoothly blend mode factors
  const k = instantBlend ? 1.0 : Math.min(1.0, dt * 4.8);
  explodeFactor = THREE.MathUtils.lerp(explodeFactor, state.exploded ? 1 : 0, k);
  ignitionFactor = THREE.MathUtils.lerp(ignitionFactor, state.ignition ? 1 : 0, k);
  dayMix = THREE.MathUtils.lerp(dayMix, state.weather === 'day' ? 1 : 0, k);
  festivalMix = THREE.MathUtils.lerp(festivalMix, state.weather === 'festival' ? 1 : 0, k);

  // Smooth vertical separation of the 3 engineering tiers + plinth during Explode!
  const easeExp = explodeFactor * explodeFactor * (3 - 2 * explodeFactor);
  surfaceBuilt.tierSurface.position.y = easeExp * 4.2;
  crustBuilt.tierCrust.position.y = easeExp * 0.1;
  undergroundBuilt.tierUnderground.position.y = -easeExp * 3.2;
  surfaceBuilt.plinthGroup.position.y = -easeExp * 4.0;
  galleryFloor.position.y = -11.88 - easeExp * 4.0;

  // CAD vertical guide axes fade cleanly in when exploded
  guideCyanMat.opacity = easeExp * 0.72;
  guideAmberMat.opacity = easeExp * 0.72;
  explodeGuides.visible = easeExp > 0.01;

  // Update all 3 tiers' animations & shaders
  lastTruckPhase = surfaceBuilt.updateSurface(state.time, dt, ignitionFactor, festivalMix, dayMix);
  crustBuilt.updateCrust(state.time, dt, ignitionFactor, festivalMix);
  const ug = undergroundBuilt.updateUnderground(state.time, dt, ignitionFactor, festivalMix, dayMix);
  lastMetroPhase = ug.metroPhase;

  // In assembled view, elevator capsule traverses the full vertical shaft seamlessly from -8.0 up to +3.1;
  // in Explode view, smoothly dock it cleanly within Tier -1 so it never floats in empty air!
  const dockedY = -6.5 + Math.sin(state.time * 1.1) * 1.4;
  const targetElevY = THREE.MathUtils.lerp(ug.elevatorLocalY, dockedY, easeExp);
  undergroundBuilt.elevatorCapsule.position.y = targetElevY;
  lastElevatorY = targetElevY;

  updateClimateVisuals();

  // Camera transition or gentle auto-orbit
  if (camLerping) {
    const ck = Math.min(1.0, dt * 4.5);
    camera.position.lerp(camTargetPos, ck);
    controls.target.lerp(camTargetLook, ck);
    if (camera.position.distanceTo(camTargetPos) < 0.08 && controls.target.distanceTo(camTargetLook) < 0.08) {
      camLerping = false;
    }
  } else if (state.autoOrbit) {
    const offset = camera.position.clone().sub(controls.target);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.14);
    camera.position.copy(controls.target).add(offset);
  }

  controls.update();
  scene.updateMatrixWorld(true);
  hud.updateCallouts(camera, window.innerWidth, window.innerHeight, state.exploded);
}

// FPS & Real Scene Render Stats tracker (captures scene triangles/drawCalls across EffectComposer passes)
let frameAccum = 0;
let frameCount = 0;
let measuredFps = 60;
let lastPerf = performance.now();
let sceneTriangles = 0;
let sceneDrawCalls = 0;

renderer.info.autoReset = false;

function renderFrame(): void {
  renderer.info.reset();
  composer.render();
  // Capture total scene geometry + post passes accurately
  sceneTriangles = renderer.info.render.triangles;
  sceneDrawCalls = renderer.info.render.calls;
}

function animate(now: number): void {
  requestAnimationFrame(animate);
  const rawDt = (now - lastPerf) / 1000;
  lastPerf = now;
  const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

  frameAccum += rawDt;
  frameCount++;
  if (frameAccum >= 0.4) {
    measuredFps = Math.round((frameCount / frameAccum) * 10) / 10;
    frameAccum = 0;
    frameCount = 0;
  }

  stepSimulation(dt, false);
  renderFrame();
}

// Resize handling
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
  hud.updateCallouts(camera, w, h, state.exploded);
});

// =========================================================================
// 7. DETERMINISTIC AUTOMATION HOOKS (REQUIRED BY SPEC)
// =========================================================================
window.__setDioramaState = (opts: StatePatch) => {
  if (opts.weather !== undefined) {
    applyWeather(opts.weather, true);
  }
  if (opts.view !== undefined) {
    applyView(opts.view, true);
  }
  if (opts.exploded !== undefined) {
    state.exploded = opts.exploded;
    explodeFactor = opts.exploded ? 1 : 0;
    if (opts.exploded && opts.view === undefined) {
      state.view = 'explode';
      camera.position.copy(CAMERA_PRESETS.explode.pos);
      controls.target.copy(CAMERA_PRESETS.explode.target);
      controls.update();
      camLerping = false;
    }
  }
  if (opts.ignition !== undefined) {
    toggleIgnition(opts.ignition, true);
  }
  if (opts.autoOrbit !== undefined) {
    state.autoOrbit = opts.autoOrbit;
  }
  if (opts.time !== undefined) {
    state.time = opts.time;
  }
  hud.syncState(state);
  stepSimulation(0, true);
  renderFrame();
};

window.__advanceSimulation = (dt: number) => {
  stepSimulation(dt, false);
  renderFrame();
};

window.__setCameraPose = (pos: [number, number, number], target: [number, number, number]) => {
  camLerping = false;
  camera.position.set(pos[0], pos[1], pos[2]);
  controls.target.set(target[0], target[1], target[2]);
  controls.update();
  scene.updateMatrixWorld(true);
  hud.updateCallouts(camera, window.innerWidth, window.innerHeight, state.exploded);
  renderFrame();
};

window.__getDioramaMetrics = (): DioramaMetrics => {
  const calloutStats = hud.getCalloutStats(window.innerWidth, window.innerHeight);
  return {
    fps: measuredFps,
    triangles: sceneTriangles,
    drawCalls: sceneDrawCalls,
    weather: state.weather,
    view: state.view,
    exploded: state.exploded,
    ignition: state.ignition,
    calloutCount: calloutStats.calloutCount,
    calloutOverlaps: calloutStats.calloutOverlaps,
    calloutOutOfBounds: calloutStats.calloutOutOfBounds,
    calloutBounds: calloutStats.calloutBounds,
    elevatorY: Number(lastElevatorY.toFixed(2)),
    metroPhase: Number(lastMetroPhase.toFixed(3)),
    truckPhase: Number(lastTruckPhase.toFixed(3)),
  };
};

// Initial deterministic tick & start RAF loop
stepSimulation(0, true);
renderFrame();
requestAnimationFrame(animate);
