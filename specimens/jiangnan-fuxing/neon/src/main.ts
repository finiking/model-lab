import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { JiangnanSoundscape } from './audio';
import { createHud } from './hud';
import { createSkyMaterial } from './shaders';
import { createTextureLibrary } from './textures';
import { createTierCanal } from './tierCanal';
import { createTierSubway } from './tierSubway';
import { createTierViaduct, VIADUCT_Z } from './tierViaduct';
import type { DioramaMetrics, DioramaStatePatch, ViewMode, WeatherMode } from './types';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface CameraPreset {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

const CAMERA_PRESETS: Record<ViewMode, CameraPreset> = {
  // 1 姑苏全景: museum 3/4 framing cleanly showing Fuxing viaduct + Suzhou canal & bridge + cutaway metro, shield rings & pilings + plinth cleanly above bottom dock!
  hero: {
    pos: new THREE.Vector3(19.4, 12.6, 40.6),
    target: new THREE.Vector3(0.0, 0.35, -0.5),
    fov: 36,
  },
  // 2 雨巷拱桥特写: completely unobstructed canal-side close-up framing stone arch bridge, awning boat & bow lantern, umbrella walkers, Teahouse interior, weeping willows & Fuxing streaking overhead!
  detail: {
    pos: new THREE.Vector3(6.2, 3.1, 10.1),
    target: new THREE.Vector3(-1.4, 3.85, -1.2),
    fov: 45,
  },
  // 4 三层剖面拆解: balanced pulled-back framing showing full 3-tier vertical separation cleanly above bottom dock & between 4 left + 4 right CAD cards!
  explode: {
    pos: new THREE.Vector3(22.2, 14.2, 49.4),
    target: new THREE.Vector3(0.0, 0.25, -0.6),
    fov: 36,
  },
};

const WEATHER_ORDER: WeatherMode[] = ['rain', 'spring', 'snow'];

const appEl = document.getElementById('app')!;

// -----------------------------------------------------------------------------
// 1. WebGL2 Renderer + MSAA HalfFloatType EffectComposer (Chrome Metal Safe!)
// -----------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.localClippingEnabled = true;
appEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#243038', 0.0085);

const camera = new THREE.PerspectiveCamera(
  CAMERA_PRESETS.hero.fov,
  window.innerWidth / window.innerHeight,
  0.2,
  260
);
camera.position.copy(CAMERA_PRESETS.hero.pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(CAMERA_PRESETS.hero.target);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 8.0;
controls.maxDistance = 78.0;
controls.maxPolarAngle = Math.PI * 0.56;
controls.minPolarAngle = 0.22;
controls.update();

// MSAA HalfFloatType RenderTarget + Selective Restrained Bloom (threshold >= 0.92 -> ZERO snow/wall whiteout!)
const renderTarget = new THREE.WebGLRenderTarget(
  window.innerWidth * renderer.getPixelRatio(),
  window.innerHeight * renderer.getPixelRatio(),
  { type: THREE.HalfFloatType, samples: 4 }
);
const composer = new EffectComposer(renderer, renderTarget);
const renderPass = new RenderPass(scene, camera);

// Capture true 3D scene triangles & drawCalls right after RenderPass (before Bloom/OutputPass reset renderer.info!)
let sceneTriangles = 0;
let sceneDrawCalls = 0;
const statsCapturePass = {
  enabled: true,
  needsSwap: false,
  clear: false,
  renderToScreen: false,
  setSize() {},
  render(r: THREE.WebGLRenderer) {
    sceneTriangles = r.info.render.triangles;
    sceneDrawCalls = r.info.render.calls;
  },
  dispose() {},
};

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.22, // restrained strength
  0.42, // gentle radius
  0.92  // selective threshold >= 0.90!
);
const outputPass = new OutputPass();
composer.addPass(renderPass);
composer.addPass(statsCapturePass as unknown as RenderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);

// -----------------------------------------------------------------------------
// 2. Ink-Wash Sky Dome + Calibrated Multi-Climate Lighting Rig
// -----------------------------------------------------------------------------
const { material: skyMat, uniforms: skyUniforms } = createSkyMaterial();
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(140, 32, 20), skyMat);
scene.add(skyDome);

const hemiLight = new THREE.HemisphereLight('#7894a2', '#263034', 0.85);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight('#d8e6ee', 1.35);
keyLight.position.set(22, 32, 24);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.left = -22;
keyLight.shadow.camera.right = 22;
keyLight.shadow.camera.top = 22;
keyLight.shadow.camera.bottom = -16;
keyLight.shadow.camera.near = 6;
keyLight.shadow.camera.far = 90;
keyLight.shadow.bias = -0.00045;
keyLight.shadow.normalBias = 0.025;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight('#8ea8b8', 0.48);
rimLight.position.set(-24, 16, -20);
scene.add(rimLight);

// Subtle localized warm honey-amber practical point lights along Pingjiang Road shops (decaying smoothly)
const teaWarmLight = new THREE.PointLight('#f2ab54', 4.2, 11.5, 1.7);
teaWarmLight.position.set(-3.45, 2.35, -0.95);
scene.add(teaWarmLight);

const noodleWarmLight = new THREE.PointLight('#f2ab54', 3.8, 10.5, 1.7);
noodleWarmLight.position.set(3.75, 2.25, -0.95);
scene.add(noodleWarmLight);

// Crisp subterranean station fill lights (attached inside Tier -1 so they move cleanly during Explode!)
const textures = createTextureLibrary();
const viaductTier = createTierViaduct(textures);
const canalTier = createTierCanal(textures);
const subwayTier = createTierSubway(textures);

const subwayFillLeft = new THREE.PointLight('#dfe8e4', 5.4, 16, 1.5);
subwayFillLeft.position.set(-7.5, -2.4, 1.6);
subwayTier.group.add(subwayFillLeft);

const subwayFillRight = new THREE.PointLight('#dfe8e4', 5.2, 16, 1.5);
subwayFillRight.position.set(1.5, -2.4, 1.6);
subwayTier.group.add(subwayFillRight);

const pilingsFill = new THREE.PointLight('#ebd9be', 6.2, 16, 1.45);
pilingsFill.position.set(9.4, -2.5, 9.6);
subwayTier.group.add(pilingsFill);

const shieldFill = new THREE.PointLight('#d6e4e8', 5.2, 14, 1.5);
shieldFill.position.set(6.8, -2.2, 7.6);
subwayTier.group.add(shieldFill);

scene.add(subwayTier.plinthGroup);
scene.add(subwayTier.group);
scene.add(canalTier.group);
scene.add(viaductTier.group);

// -----------------------------------------------------------------------------
// 3. Pale-Gold Technical CAD Alignment Axes (visible in 3-Tier Explode Mode!)
// -----------------------------------------------------------------------------
const explodeAxesGroup = new THREE.Group();
explodeAxesGroup.visible = false;
const axisMat = new THREE.LineDashedMaterial({
  color: '#dfc48e',
  dashSize: 0.42,
  gapSize: 0.28,
  transparent: true,
  opacity: 0.65,
});

const axisCoords: Array<[number, number, number, number]> = [
  // 4 outer cutaway corners spanning all 3 tiers
  [-13.82, 9.22, -10.5, 15.2],
  [13.82, 9.22, -10.5, 15.2],
  [-13.82, -9.22, -10.5, 15.2],
  [13.82, -9.22, -10.5, 15.2],
  // 4 viaduct pier vertical alignment guide lines showing piers lifting off Tier 0 sockets!
  [-11.4, VIADUCT_Z, 0.85, 6.2],
  [-3.8, VIADUCT_Z, 0.85, 6.2],
  [3.8, VIADUCT_Z, 0.85, 6.2],
  [11.4, VIADUCT_Z, 0.85, 6.2],
];

for (const [ax, az, y0, y1] of axisCoords) {
  const g = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(ax, y0, az),
    new THREE.Vector3(ax, y1, az),
  ]);
  const line = new THREE.Line(g, axisMat);
  line.computeLineDistances();
  explodeAxesGroup.add(line);
}
scene.add(explodeAxesGroup);

// -----------------------------------------------------------------------------
// 4. Atmospheric Weather Particles: Slanted Silver Rain, Gentle Snowflakes, Spring Petals
// -----------------------------------------------------------------------------
const pRand = mulberry32(99103);

// Fine slanted silver Jiangnan rain streaks (LineSegments for razor-sharp silver needles!)
const rainCount = 900;
const rainPositions = new Float32Array(rainCount * 6);
const rainSeeds = new Float32Array(rainCount * 4); // x0, y0, z0, speed
for (let i = 0; i < rainCount; i++) {
  rainSeeds[i * 4] = (pRand() - 0.5) * 34;
  rainSeeds[i * 4 + 1] = pRand() * 20;
  rainSeeds[i * 4 + 2] = (pRand() - 0.5) * 24;
  rainSeeds[i * 4 + 3] = 15 + pRand() * 7;
}
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
const rainMat = new THREE.LineBasicMaterial({
  color: '#bccfd6',
  transparent: true,
  opacity: 0.28,
  depthWrite: false,
});
const rainLines = new THREE.LineSegments(rainGeo, rainMat);
scene.add(rainLines);

// Gentle Winter Snowflakes (matte soft ivory dots, zero bloom!)
const snowCount = 720;
const snowPositions = new Float32Array(snowCount * 3);
const snowSeeds = new Float32Array(snowCount * 4);
for (let i = 0; i < snowCount; i++) {
  snowSeeds[i * 4] = (pRand() - 0.5) * 34;
  snowSeeds[i * 4 + 1] = pRand() * 20;
  snowSeeds[i * 4 + 2] = (pRand() - 0.5) * 24;
  snowSeeds[i * 4 + 3] = 1.4 + pRand() * 1.1;
}
const snowGeo = new THREE.BufferGeometry();
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
const snowPointsMat = new THREE.PointsMaterial({
  color: '#ced8e2',
  size: 0.14,
  transparent: true,
  opacity: 0.0,
  depthWrite: false,
});
const snowPoints = new THREE.Points(snowGeo, snowPointsMat);
scene.add(snowPoints);

// Drifting Spring Peach Petals
const petalCount = 240;
const petalPositions = new Float32Array(petalCount * 3);
const petalSeeds = new Float32Array(petalCount * 4);
for (let i = 0; i < petalCount; i++) {
  petalSeeds[i * 4] = (pRand() - 0.5) * 28;
  petalSeeds[i * 4 + 1] = pRand() * 12;
  petalSeeds[i * 4 + 2] = (pRand() - 0.5) * 18;
  petalSeeds[i * 4 + 3] = 0.75 + pRand() * 0.65;
}
const petalGeo = new THREE.BufferGeometry();
petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPositions, 3));
const petalPointsMat = new THREE.PointsMaterial({
  color: '#f2b8c6',
  size: 0.14,
  transparent: true,
  opacity: 0.0,
  depthWrite: false,
});
const petalPoints = new THREE.Points(petalGeo, petalPointsMat);
scene.add(petalPoints);

function updateAtmosphereParticles(time: number, rainAmt: number, springAmt: number, snowAmt: number): void {
  // Keep all precipitation strictly ABOVE ground (Y >= 0.15) so ZERO rain/snow falls inside the subterranean metro!
  rainLines.visible = rainAmt > 0.02;
  if (rainLines.visible) {
    rainMat.opacity = 0.25 * rainAmt;
    const pos = rainGeo.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < rainCount; i++) {
      const x0 = rainSeeds[i * 4];
      const y0 = rainSeeds[i * 4 + 1];
      const z0 = rainSeeds[i * 4 + 2];
      const sp = rainSeeds[i * 4 + 3];
      const y = 17.5 - (((y0 + time * sp) % 16.6) + 16.6) % 16.6; // range [0.9 .. 17.5] strictly above canal!
      const x = x0 - (17.5 - y) * 0.08;
      const idx = i * 6;
      arr[idx] = x;
      arr[idx + 1] = y;
      arr[idx + 2] = z0;
      arr[idx + 3] = x - 0.065;
      arr[idx + 4] = y - 0.68;
      arr[idx + 5] = z0;
    }
    pos.needsUpdate = true;
  }

  snowPoints.visible = snowAmt > 0.02;
  if (snowPoints.visible) {
    snowPointsMat.opacity = 0.78 * snowAmt;
    const pos = snowGeo.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < snowCount; i++) {
      const x0 = snowSeeds[i * 4];
      const y0 = snowSeeds[i * 4 + 1];
      const z0 = snowSeeds[i * 4 + 2];
      const sp = snowSeeds[i * 4 + 3];
      const y = 16.5 - (((y0 + time * sp) % 15.8) + 15.8) % 15.8; // range [0.7 .. 16.5] strictly above canal!
      const idx = i * 3;
      arr[idx] = x0 + Math.sin(time * 0.9 + i) * 0.65;
      arr[idx + 1] = y;
      arr[idx + 2] = z0 + Math.cos(time * 0.7 + i * 1.3) * 0.45;
    }
    pos.needsUpdate = true;
  }

  petalPoints.visible = springAmt > 0.02;
  if (petalPoints.visible) {
    petalPointsMat.opacity = 0.78 * springAmt;
    const pos = petalGeo.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < petalCount; i++) {
      const x0 = petalSeeds[i * 4];
      const y0 = petalSeeds[i * 4 + 1];
      const z0 = petalSeeds[i * 4 + 2];
      const sp = petalSeeds[i * 4 + 3];
      const y = 10.5 - (((y0 + time * sp) % 10.2) + 10.2) % 10.2; // range [0.3 .. 10.5]
      const idx = i * 3;
      arr[idx] = x0 + Math.sin(time * 1.2 + i) * 0.85 + ((time * 0.55) % 8.0) - 4.0;
      arr[idx + 1] = y;
      arr[idx + 2] = z0 + Math.cos(time * 0.9 + i) * 0.65;
    }
    pos.needsUpdate = true;
  }
}

// -----------------------------------------------------------------------------
// 5. Simulation State, Camera Transitions, Audio & Museum HUD
// -----------------------------------------------------------------------------
let currentView: ViewMode = 'hero';
let currentWeather: WeatherMode = 'rain';
let exploded = false;
let explodeFactor = 0;
let autoOrbit = false;
let simTime = 3.4;

// Synchronized Peak Convergence ("古今三层交汇"):
// At phase = 0.5 (or deterministic convergence=true at t=3.4), Fuxing, Boats & Metro align!
let convergenceActive = false;
let convergenceElapsed = 0;
const CONVERGENCE_DURATION = 6.8;

// Smooth weather blend weights
const weatherWeights = { rain: 1, spring: 0, snow: 0 };

// Camera glide state
let camLerpActive = false;
const camGoalPos = CAMERA_PRESETS.hero.pos.clone();
const camGoalTarget = CAMERA_PRESETS.hero.target.clone();
let camGoalFov = CAMERA_PRESETS.hero.fov;

// Live telemetry snapshot
let lastFuxingX = 0;
let lastMetroX = -4.2;
let lastBoat1X = 2.1;
let lastBoat2X = -4.1;
let lastFps = 60;
const frameDeltaSamples: number[] = [];

const soundscape = new JiangnanSoundscape();

function applyCameraPreset(view: ViewMode, immediate = false): void {
  const preset = CAMERA_PRESETS[view];
  camGoalPos.copy(preset.pos);
  camGoalTarget.copy(preset.target);
  camGoalFov = preset.fov;
  if (immediate) {
    camera.position.copy(camGoalPos);
    controls.target.copy(camGoalTarget);
    camera.fov = camGoalFov;
    camera.updateProjectionMatrix();
    controls.update();
    camLerpActive = false;
  } else {
    camLerpActive = true;
  }
}

function setWeather(weather: WeatherMode, immediate = false): void {
  currentWeather = weather;
  soundscape.setWeather(weather);
  if (immediate) {
    weatherWeights.rain = weather === 'rain' ? 1 : 0;
    weatherWeights.spring = weather === 'spring' ? 1 : 0;
    weatherWeights.snow = weather === 'snow' ? 1 : 0;
  }
}

function setViewMode(view: ViewMode, immediate = false): void {
  currentView = view;
  exploded = view === 'explode';
  if (immediate) {
    explodeFactor = exploded ? 1 : 0;
  }
  applyCameraPreset(view, immediate);
}

function triggerConvergence(deterministicAtPeak = false): void {
  convergenceActive = true;
  convergenceElapsed = deterministicAtPeak ? CONVERGENCE_DURATION * 0.5 : 0.0;
}

const hud = createHud(appEl, {
  onSelectView(view) {
    setViewMode(view, false);
  },
  onSelectWeather(weather) {
    setWeather(weather, false);
  },
  onToggleExplode() {
    if (exploded) setViewMode('hero', false);
    else setViewMode('explode', false);
  },
  onTriggerConvergence() {
    triggerConvergence(false);
  },
  onToggleAudio() {
    soundscape.toggle();
    soundscape.setWeather(currentWeather);
  },
});

// Stop automatic preset glide if user manually orbits
controls.addEventListener('start', () => {
  camLerpActive = false;
  autoOrbit = false;
});

// Keyboard shortcuts: 1 Hero, 2 Detail, 3 Cycle Climate, 4 Explode, Space Convergence, M Audio
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Digit1') {
    setViewMode('hero', false);
  } else if (e.code === 'Digit2') {
    setViewMode('detail', false);
  } else if (e.code === 'Digit3') {
    const nextIdx = (WEATHER_ORDER.indexOf(currentWeather) + 1) % WEATHER_ORDER.length;
    setWeather(WEATHER_ORDER[nextIdx], false);
  } else if (e.code === 'Digit4') {
    if (exploded) setViewMode('hero', false);
    else setViewMode('explode', false);
  } else if (e.code === 'Space') {
    e.preventDefault();
    triggerConvergence(false);
  } else if (e.code === 'KeyM') {
    soundscape.toggle();
    soundscape.setWeather(currentWeather);
  }
});

// Calibrated Climate Lighting & Exposure Interpolator (ZERO whiteout in snow or spring!)
const fogRain = new THREE.Color('#253139');
const fogSpring = new THREE.Color('#b6c8c6');
const fogSnow = new THREE.Color('#26323f');

const hemiSkyRain = new THREE.Color('#7c98a8');
const hemiSkySpring = new THREE.Color('#dcebe9');
const hemiSkySnow = new THREE.Color('#8699ad');

const hemiGndRain = new THREE.Color('#263034');
const hemiGndSpring = new THREE.Color('#5a6760');
const hemiGndSnow = new THREE.Color('#303842');

const keyRain = new THREE.Color('#c8dae6');
const keySpring = new THREE.Color('#fff2dc');
const keySnow = new THREE.Color('#c4d4e6');

function blend3Colors(
  out: THREE.Color,
  c1: THREE.Color,
  w1: number,
  c2: THREE.Color,
  w2: number,
  c3: THREE.Color,
  w3: number
): void {
  out.setRGB(
    c1.r * w1 + c2.r * w2 + c3.r * w3,
    c1.g * w1 + c2.g * w2 + c3.g * w3,
    c1.b * w1 + c2.b * w2 + c3.b * w3
  );
}

function applyClimateLighting(r: number, sp: number, sn: number): void {
  // Blend scene fog color & density
  const fog = scene.fog as THREE.FogExp2;
  blend3Colors(fog.color, fogRain, r, fogSpring, sp, fogSnow, sn);
  fog.density = 0.0078 * r + 0.0046 * sp + 0.0072 * sn;

  blend3Colors(hemiLight.color, hemiSkyRain, r, hemiSkySpring, sp, hemiSkySnow, sn);
  blend3Colors(hemiLight.groundColor, hemiGndRain, r, hemiGndSpring, sp, hemiGndSnow, sn);
  hemiLight.intensity = 0.86 * r + 1.02 * sp + 0.78 * sn;

  blend3Colors(keyLight.color, keyRain, r, keySpring, sp, keySnow, sn);
  // Restrained light intensities so bright whitewashed walls & winter snow stay cleanly below bloom threshold!
  keyLight.intensity = 1.25 * r + 1.68 * sp + 1.05 * sn;
  keyLight.position.set(
    20 * r + 26 * sp + 16 * sn,
    30 * r + 34 * sp + 26 * sn,
    24 * r + 22 * sp + 24 * sn
  );

  // Calibrated practical shop warmth (stronger in evening rain & snow dusk, soft in spring morning)
  const warmScale = 1.0 * r + 0.25 * sp + 1.08 * sn;
  teaWarmLight.intensity = 4.2 * warmScale;
  noodleWarmLight.intensity = 3.8 * warmScale;

  // Exposure & Selective Bloom strictly tuned per climate (ZERO whiteout!)
  renderer.toneMappingExposure = 1.02 * r + 0.91 * sp + 0.88 * sn;
  bloomPass.threshold = 0.92;
  bloomPass.strength = 0.24 * r + 0.12 * sp + 0.16 * sn;
}

// -----------------------------------------------------------------------------
// 6. Core Deterministic Simulation Step & Render Function
// -----------------------------------------------------------------------------
function stepSimulation(dt: number, snapTransitions = false): void {
  const clampedDt = Math.max(0, Math.min(dt, 0.25));
  simTime += clampedDt;

  // Smooth weather blend
  const wRate = snapTransitions ? 1.0 : Math.min(1, clampedDt * 3.8);
  weatherWeights.rain = THREE.MathUtils.lerp(weatherWeights.rain, currentWeather === 'rain' ? 1 : 0, wRate);
  weatherWeights.spring = THREE.MathUtils.lerp(weatherWeights.spring, currentWeather === 'spring' ? 1 : 0, wRate);
  weatherWeights.snow = THREE.MathUtils.lerp(weatherWeights.snow, currentWeather === 'snow' ? 1 : 0, wRate);
  const sum = Math.max(weatherWeights.rain + weatherWeights.spring + weatherWeights.snow, 1e-5);
  const r = weatherWeights.rain / sum;
  const sp = weatherWeights.spring / sum;
  const sn = weatherWeights.snow / sum;

  skyUniforms.uTime.value = simTime;
  skyUniforms.uRainAmount.value = r;
  skyUniforms.uSpringAmount.value = sp;
  skyUniforms.uSnowAmount.value = sn;
  applyClimateLighting(r, sp, sn);

  // Smooth 3-tier vertical Explode separation
  const targetExplode = exploded ? 1 : 0;
  explodeFactor = snapTransitions
    ? targetExplode
    : THREE.MathUtils.lerp(explodeFactor, targetExplode, Math.min(1, clampedDt * 4.5));
  const easeExp = explodeFactor * explodeFactor * (3 - 2 * explodeFactor);
  viaductTier.group.position.y = easeExp * 4.4;
  canalTier.group.position.y = easeExp * 0.15;
  subwayTier.group.position.y = -easeExp * 3.7;
  subwayTier.plinthGroup.position.y = -easeExp * 4.05;
  explodeAxesGroup.visible = easeExp > 0.04;
  axisMat.opacity = easeExp * 0.68;

  // Synchronized Peak Convergence phase
  let convPhase: number | null = null;
  if (convergenceActive) {
    convergenceElapsed += clampedDt;
    if (convergenceElapsed >= CONVERGENCE_DURATION) {
      convergenceActive = false;
      convPhase = null;
    } else {
      convPhase = convergenceElapsed / CONVERGENCE_DURATION;
    }
  }

  // Update all 3 architectural tiers!
  const vRes = viaductTier.update(simTime, sn, sp, convPhase);
  const cRes = canalTier.update(simTime, r, sp, sn, convPhase);
  const sRes = subwayTier.update(simTime, convPhase);

  lastFuxingX = vRes.fuxingX;
  lastMetroX = sRes.metroX;
  lastBoat1X = cRes.boat1X;
  lastBoat2X = cRes.boat2X;

  // Trigger live contextual audio cues (only active when user enabled audio)
  if (Math.abs(vRes.fuxingX) < 1.2) {
    soundscape.triggerFuxingPass(simTime);
  }
  if (Math.abs(sRes.metroX + 4.2) < 0.35) {
    soundscape.triggerMetroChime(simTime);
  }

  updateAtmosphereParticles(simTime, r, sp, sn);

  // Smooth camera transition or subtle auto-orbit
  if (camLerpActive) {
    const k = Math.min(1, clampedDt * 4.8);
    camera.position.lerp(camGoalPos, k);
    controls.target.lerp(camGoalTarget, k);
    camera.fov = THREE.MathUtils.lerp(camera.fov, camGoalFov, k);
    camera.updateProjectionMatrix();
    if (camera.position.distanceTo(camGoalPos) < 0.04 && controls.target.distanceTo(camGoalTarget) < 0.04) {
      camLerpActive = false;
    }
  } else if (autoOrbit) {
    const offset = camera.position.clone().sub(controls.target);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), clampedDt * 0.14);
    camera.position.copy(controls.target).add(offset);
  }

  controls.update();
  composer.render();

  hud.syncState({
    view: currentView,
    weather: currentWeather,
    exploded,
    convergence: convergenceActive,
    audioOn: soundscape.isEnabled(),
    fuxingKmh: vRes.speedKmh,
    metroStatus: sRes.stationStatus,
  });

  hud.updateCallouts(easeExp, camera, {
    upper: viaductTier.group,
    middle: canalTier.group,
    lower: subwayTier.group,
  });
}

// -----------------------------------------------------------------------------
// 7. Required Deterministic Automation Hooks on window
// -----------------------------------------------------------------------------
window.__setDioramaState = (opts: DioramaStatePatch) => {
  if (typeof opts.weather === 'string') {
    setWeather(opts.weather, true);
  }
  if (typeof opts.view === 'string') {
    setViewMode(opts.view, true);
  }
  if (typeof opts.exploded === 'boolean') {
    exploded = opts.exploded;
    explodeFactor = exploded ? 1 : 0;
    if (exploded && currentView !== 'explode') {
      currentView = 'explode';
      applyCameraPreset('explode', true);
    } else if (!exploded && currentView === 'explode') {
      currentView = 'hero';
      applyCameraPreset('hero', true);
    }
  }
  if (typeof opts.autoOrbit === 'boolean') {
    autoOrbit = opts.autoOrbit;
  }
  if (typeof opts.time === 'number' && Number.isFinite(opts.time)) {
    simTime = opts.time;
  }
  if (typeof opts.convergence === 'boolean') {
    if (opts.convergence) {
      // Deterministic convergence sets peak alignment at time = 3.4 (phase = 0.5)!
      convergenceActive = true;
      convergenceElapsed = ((simTime % CONVERGENCE_DURATION) + CONVERGENCE_DURATION) % CONVERGENCE_DURATION;
    } else {
      convergenceActive = false;
    }
  }
  stepSimulation(0, true);
};

window.__advanceSimulation = (dt: number) => {
  stepSimulation(dt, false);
};

window.__setCameraPose = (pos: [number, number, number], target: [number, number, number]) => {
  camLerpActive = false;
  autoOrbit = false;
  camera.position.set(pos[0], pos[1], pos[2]);
  controls.target.set(target[0], target[1], target[2]);
  controls.update();
  stepSimulation(0, true);
};

window.__getDioramaMetrics = (): DioramaMetrics => {
  const calloutStats = hud.measureCalloutMetrics();
  return {
    fps: lastFps,
    triangles: sceneTriangles,
    drawCalls: sceneDrawCalls,
    weather: currentWeather,
    view: currentView,
    exploded,
    convergence: convergenceActive,
    calloutCount: calloutStats.calloutCount,
    calloutOverlaps: calloutStats.calloutOverlaps,
    calloutOutOfBounds: calloutStats.calloutOutOfBounds,
    hudOverlaps: calloutStats.hudOverlaps,
    fuxingX: Number(lastFuxingX.toFixed(2)),
    metroX: Number(lastMetroX.toFixed(2)),
    boat1X: Number(lastBoat1X.toFixed(2)),
    boat2X: Number(lastBoat2X.toFixed(2)),
    time: Number(simTime.toFixed(3)),
  };
};

// Resize handler
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
});

// Start render loop with initial crisp frame
let prevNow = performance.now();
stepSimulation(0, true);

function animate(now: number): void {
  requestAnimationFrame(animate);
  const dt = Math.min((now - prevNow) * 0.001, 0.1);
  prevNow = now;

  if (dt > 0.0005) {
    frameDeltaSamples.push(dt);
    if (frameDeltaSamples.length > 30) frameDeltaSamples.shift();
    const avg = frameDeltaSamples.reduce((a, b) => a + b, 0) / frameDeltaSamples.length;
    lastFps = Number((1 / avg).toFixed(1));
  }

  stepSimulation(dt, false);
}
requestAnimationFrame(animate);
