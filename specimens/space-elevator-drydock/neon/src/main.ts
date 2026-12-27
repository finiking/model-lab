import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import './styles.css';
import {
  AssemblyControl,
  AssemblyId,
  AtmosphereMode,
  DioramaMetrics,
  DioramaStateOptions,
  ViewMode,
} from './types';
import { buildOrbitalEnvironment, createMaterialLibrary } from './textures';
import {
  AnamorphicCinemaShader,
  createSkyDomeMaterial,
  createStarfieldMaterial,
} from './shaders';
import { buildOceanBase } from './builders/oceanBase';
import { buildTetherAndHub } from './builders/tetherAndHub';
import { buildDrydockAndArk } from './builders/drydockAndArk';
import { buildDysonSwarm } from './builders/dysonSwarm';
import { MuseumHUD } from './hud';
import { OrbitalSoundscape } from './audio';

// ---------------------------------------------------------------------------
// Camera Presets (tuned for 1440x810 cinema framing, ~44u vertical monument)
// ---------------------------------------------------------------------------
interface CameraPreset {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<ViewMode, CameraPreset> = {
  // Hero: captures entire vertical span from ocean anchor & cloud ring cleanly above dock to drydock, Ark, and sweeping Dyson arc
  hero: {
    pos: new THREE.Vector3(25.5, 25.0, 74.5),
    target: new THREE.Vector3(0.0, 18.6, -2.5),
  },
  // Detail: soaring right beside the 6 Ark fusion bells, 4 gantry arches, both illuminated bridge towers, welding sparks, drones, and Dyson mirrors behind
  detail: {
    pos: new THREE.Vector3(-16.4, 38.0, 16.8),
    target: new THREE.Vector3(0.4, 35.1, -1.2),
  },
  // Explode: balanced straight-on CAD elevation centering all 8 exploded assemblies cleanly above dock between the 4+4 callout columns
  explode: {
    pos: new THREE.Vector3(7.5, 22.0, 88.5),
    target: new THREE.Vector3(0.0, 19.0, 0.0),
  },
};

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Boot Application
// ---------------------------------------------------------------------------
const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud-root') as HTMLElement;

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false, // MSAA handled cleanly via HalfFloat EffectComposer render target
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap; // Strict Metal-safe PCFShadowMap

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050811);
scene.environment = buildOrbitalEnvironment(renderer);
scene.environmentIntensity = 0.88;

const camera = new THREE.PerspectiveCamera(
  41,
  window.innerWidth / window.innerHeight,
  0.25,
  450
);
camera.position.copy(CAMERA_PRESETS.hero.pos);

const controls = new OrbitControls(camera, canvas);
controls.target.copy(CAMERA_PRESETS.hero.target);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 7.5;
controls.maxDistance = 135;
controls.maxPolarAngle = Math.PI * 0.62;
controls.minPolarAngle = 0.14;
controls.update();

// ---------------------------------------------------------------------------
// Post-Processing Pipeline (MSAA HalfFloat -> Bloom >= 0.88 -> Anamorphic -> Output)
// ---------------------------------------------------------------------------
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

// Capture true 3D scene triangles & drawCalls immediately after RenderPass before post-passes overwrite renderer.info
let sceneTriangles = 0;
let sceneDrawCalls = 0;
const origRenderPass = renderPass.render.bind(renderPass);
renderPass.render = (r, writeBuf, readBuf, deltaTime, maskActive) => {
  origRenderPass(r, writeBuf, readBuf, deltaTime, maskActive);
  sceneTriangles = r.info.render.triangles;
  sceneDrawCalls = r.info.render.calls;
};
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.35, // strength: crisp luxury glow without haze or whiteout
  0.48, // radius
  0.91  // strict threshold >= 0.88 -> ZERO whiteout!
);
composer.addPass(bloomPass);

const cinemaPass = new ShaderPass(AnamorphicCinemaShader);
cinemaPass.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
composer.addPass(cinemaPass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

// ---------------------------------------------------------------------------
// Sky Dome & Deep-Space Starfield
// ---------------------------------------------------------------------------
const skyMat = createSkyDomeMaterial();
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(210, 40, 28), skyMat);
scene.add(skyDome);

const starMat = createStarfieldMaterial();
const starCount = 2400;
const starPos = new Float32Array(starCount * 3);
const starSize = new Float32Array(starCount);
const starPhase = new Float32Array(starCount);
const starCol = new Float32Array(starCount * 3);
const randStar = seededRand(20261206);
const tmpCol = new THREE.Color();

for (let i = 0; i < starCount; i++) {
  const u = randStar();
  const v = randStar();
  const theta = u * Math.PI * 2;
  const phi = Math.acos(2 * v - 1);
  const r = 165 + randStar() * 30;
  starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
  starPos[i * 3 + 1] = r * Math.cos(phi);
  starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

  starSize[i] = 0.75 + Math.pow(randStar(), 2.8) * 3.1;
  starPhase[i] = randStar() * Math.PI * 2;

  const temp = randStar();
  if (temp < 0.35) tmpCol.setHex(0xc8e1ff);
  else if (temp < 0.78) tmpCol.setHex(0xf6f2e8);
  else tmpCol.setHex(0xffd699);

  starCol[i * 3] = tmpCol.r;
  starCol[i * 3 + 1] = tmpCol.g;
  starCol[i * 3 + 2] = tmpCol.b;
}

const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));
starGeo.setAttribute('aColor', new THREE.BufferAttribute(starCol, 3));
const starfield = new THREE.Points(starGeo, starMat);
scene.add(starfield);

// ---------------------------------------------------------------------------
// Monumental Terminator Lighting Rig
// ---------------------------------------------------------------------------
const sunDirVec = new THREE.Vector3(24, 34, -36).normalize();

const sunKeyLight = new THREE.DirectionalLight(0xffcb80, 3.15);
sunKeyLight.position.set(28, 44, -34);
sunKeyLight.target.position.set(0, 22, 0);
sunKeyLight.castShadow = true;
sunKeyLight.shadow.mapSize.set(2048, 2048);
sunKeyLight.shadow.camera.near = 6;
sunKeyLight.shadow.camera.far = 130;
sunKeyLight.shadow.camera.left = -28;
sunKeyLight.shadow.camera.right = 28;
sunKeyLight.shadow.camera.top = 34;
sunKeyLight.shadow.camera.bottom = -28;
sunKeyLight.shadow.bias = -0.00045;
sunKeyLight.shadow.normalBias = 0.035;
scene.add(sunKeyLight);
scene.add(sunKeyLight.target);

// Cool cobalt-azure atmospheric bounce light rising from ocean/cloud deck onto drydock underside
const oceanBounceLight = new THREE.DirectionalLight(0x3a94e8, 1.35);
oceanBounceLight.position.set(-22, -8, 28);
oceanBounceLight.target.position.set(0, 24, 0);
scene.add(oceanBounceLight);
scene.add(oceanBounceLight.target);

// Crisp frontal hero sculpting fill so titanium bevels & Ark ceramic plates read clearly
const frontFillLight = new THREE.DirectionalLight(0x9ac6f2, 0.82);
frontFillLight.position.set(16, 26, 42);
scene.add(frontFillLight);

const hemiLight = new THREE.HemisphereLight(0x4c78b8, 0x162b40, 0.58);
scene.add(hemiLight);

// Dynamic localized lights for Drydock/Ark fusion engines, Dyson Spire, and Ocean Anchor City
const arkEngineLight = new THREE.PointLight(0x4cc9ff, 2.2, 24, 1.6);
arkEngineLight.position.set(-9.2, 34.85, 0);
scene.add(arkEngineLight);

const spireEnergyLight = new THREE.PointLight(0xffb848, 2.4, 28, 1.5);
spireEnergyLight.position.set(0, 42.6, 0);
scene.add(spireEnergyLight);

const harborWarmLight = new THREE.PointLight(0xffa648, 2.6, 24, 1.5);
harborWarmLight.position.set(0, 3.2, 0);
scene.add(harborWarmLight);

// ---------------------------------------------------------------------------
// Build Procedural PBR Materials & All Megastructure Assemblies
// ---------------------------------------------------------------------------
const mats = createMaterialLibrary(renderer);

const oceanBase = buildOceanBase(mats);
const tetherHub = buildTetherAndHub(mats);
const drydockArk = buildDrydockAndArk(mats);
const dysonSwarm = buildDysonSwarm(mats);

scene.add(oceanBase.oceanDiscGroup);
scene.add(oceanBase.oceanAnchorGroup);
scene.add(oceanBase.oceanBreakwatersGroup);
scene.add(tetherHub.tetherClimbersGroup);
scene.add(tetherHub.cloudRingGroup);
scene.add(tetherHub.midHubGroup);
scene.add(tetherHub.auroraGroup);
scene.add(drydockArk.drydockGroup);
scene.add(drydockArk.arkGroup);
scene.add(dysonSwarm.dysonGroup);

// ---------------------------------------------------------------------------
// 8 Multi-Axis Engineering Explode Assemblies & Crisp CAD Guide Axes
// ---------------------------------------------------------------------------
const assemblies = new Map<AssemblyId, AssemblyControl>([
  [
    'dyson',
    {
      id: 'dyson',
      group: dysonSwarm.dysonGroup,
      basePos: new THREE.Vector3(0, 0, 0),
      explodeOffset: new THREE.Vector3(4.5, 4.8, -3.5),
      anchorLocal: new THREE.Vector3(17.5, 41.5, -29.5),
    },
  ],
  [
    'drydock',
    {
      id: 'drydock',
      group: drydockArk.drydockGroup,
      basePos: new THREE.Vector3(0, 0, 0),
      explodeOffset: new THREE.Vector3(-8.2, 3.4, 0.8),
      anchorLocal: new THREE.Vector3(-4.2, 37.8, 2.2),
    },
  ],
  [
    'ark',
    {
      id: 'ark',
      group: drydockArk.arkGroup,
      basePos: new THREE.Vector3(0, 0, 0),
      explodeOffset: new THREE.Vector3(9.6, -2.6, 2.8),
      anchorLocal: new THREE.Vector3(2.4, 34.85, 1.5),
    },
  ],
  [
    'midHub',
    {
      id: 'midHub',
      group: tetherHub.midHubGroup,
      basePos: new THREE.Vector3(0, 17.6, 0),
      explodeOffset: new THREE.Vector3(-9.4, 2.6, 1.8),
      anchorLocal: new THREE.Vector3(-5.8, 0.2, 1.2),
    },
  ],
  [
    'tether',
    {
      id: 'tether',
      group: tetherHub.tetherClimbersGroup,
      basePos: new THREE.Vector3(0, 0, 0),
      explodeOffset: new THREE.Vector3(0.0, 0.4, 0.0),
      anchorLocal: new THREE.Vector3(-0.85, 14.5, 0.6),
    },
  ],
  [
    'cloudRing',
    {
      id: 'cloudRing',
      group: tetherHub.cloudRingGroup,
      basePos: new THREE.Vector3(0, 0, 0),
      explodeOffset: new THREE.Vector3(8.5, -1.2, -1.2),
      anchorLocal: new THREE.Vector3(9.8, 15.0, 2.0),
    },
  ],
  [
    'oceanAnchor',
    {
      id: 'oceanAnchor',
      group: oceanBase.oceanAnchorGroup,
      basePos: new THREE.Vector3(0, 0, 0),
      explodeOffset: new THREE.Vector3(-7.6, -2.4, 2.2),
      anchorLocal: new THREE.Vector3(-2.6, 3.4, 1.4),
    },
  ],
  [
    'oceanBreakwaters',
    {
      id: 'oceanBreakwaters',
      group: oceanBase.oceanBreakwatersGroup,
      basePos: new THREE.Vector3(0, 0, 0),
      explodeOffset: new THREE.Vector3(7.4, -3.2, 2.8),
      anchorLocal: new THREE.Vector3(8.4, 0.9, 3.6),
    },
  ],
]);

// Crisp CAD Guide Axis Lines connecting rest datum -> exploded position
const guideLineCount = assemblies.size;
const guidePositions = new Float32Array(guideLineCount * 6);
const guideGeo = new THREE.BufferGeometry();
guideGeo.setAttribute('position', new THREE.BufferAttribute(guidePositions, 3));
const guideMat = new THREE.LineDashedMaterial({
  color: 0xe8b24c,
  dashSize: 0.55,
  gapSize: 0.35,
  transparent: true,
  opacity: 0.0,
  depthWrite: false,
});
const cadGuideLines = new THREE.LineSegments(guideGeo, guideMat);
scene.add(cadGuideLines);

// ---------------------------------------------------------------------------
// Application State & Interactive Choreography
// ---------------------------------------------------------------------------
const soundscape = new OrbitalSoundscape();

let simTime = 0;
let currentView: ViewMode = 'hero';
let currentWeather: AtmosphereMode = 'terminator';
let targetExplode = 0;
let explodeProgress = 0;
let autoOrbit = true;
let userInteracting = false;

// Smooth atmosphere weights
let weightTerminator = 1.0;
let weightAurora = 0.0;
let weightDyson = 0.0;

// Camera smooth lerp state
let cameraTransitioning = false;
const camGoalPos = CAMERA_PRESETS.hero.pos.clone();
const camGoalTarget = CAMERA_PRESETS.hero.target.clone();
let heroOrbitAngle = 0;

// Ark Ignition & Undock Timeline (`Space 星舰点火出坞`, duration 8.5s)
const IGNITE_DURATION = 8.5;
let igniteActive = false;
let igniteClock = 0;

// Performance & Callout Telemetry
let lastFpsTime = performance.now();
let fpsFrames = 0;
let measuredFps = 60;
let lastCalloutResult = { calloutCount: 0, calloutOverlaps: 0, calloutOutOfBounds: 0 };

const spireWorldPos = new THREE.Vector3();
const restAnchorWorld = new THREE.Vector3();
const explodedAnchorWorld = new THREE.Vector3();

controls.addEventListener('start', () => {
  userInteracting = true;
  cameraTransitioning = false;
});
controls.addEventListener('end', () => {
  userInteracting = false;
});

function setViewMode(view: ViewMode, snap = false): void {
  currentView = view;
  targetExplode = view === 'explode' ? 1 : 0;
  hud.setView(view);

  const preset = CAMERA_PRESETS[view];
  camGoalPos.copy(preset.pos);
  camGoalTarget.copy(preset.target);
  heroOrbitAngle = 0;

  if (snap) {
    camera.position.copy(camGoalPos);
    controls.target.copy(camGoalTarget);
    cameraTransitioning = false;
    controls.update();
  } else {
    cameraTransitioning = true;
  }
}

function setAtmosphereMode(mode: AtmosphereMode, snap = false): void {
  currentWeather = mode;
  hud.setAtmosphere(mode);
  soundscape.setAtmosphere(mode);
  if (snap) {
    weightTerminator = mode === 'terminator' ? 1 : 0;
    weightAurora = mode === 'aurora' ? 1 : 0;
    weightDyson = mode === 'dyson' ? 1 : 0;
  }
}

function cycleAtmosphere(): void {
  const order: AtmosphereMode[] = ['terminator', 'aurora', 'dyson'];
  const next = order[(order.indexOf(currentWeather) + 1) % order.length];
  setAtmosphereMode(next, false);
}

function triggerIgnite(startAtPeak = false): void {
  igniteActive = true;
  igniteClock = startAtPeak ? 4.2 : 0.0;
  hud.setIgniting(true);
  soundscape.triggerIgnitionSound();
}

const hud = new MuseumHUD(hudRoot, {
  onSelectView: (view) => setViewMode(view, false),
  onSelectAtmosphere: (mode) => setAtmosphereMode(mode, false),
  onCycleAtmosphere: () => cycleAtmosphere(),
  onTriggerIgnite: () => triggerIgnite(false),
  onToggleAudio: () => soundscape.toggle(),
  onToggleHud: () => hud.setHudHidden(!hud.isHudHidden()),
});

// ---------------------------------------------------------------------------
// Atmosphere Visual Blending Helper
// ---------------------------------------------------------------------------
const colTmpA = new THREE.Color();
const colTmpB = new THREE.Color();
const colTmpC = new THREE.Color();

function blend3Colors(
  out: THREE.Color,
  cTerm: number,
  cAur: number,
  cDys: number,
  wT: number,
  wA: number,
  wD: number
): THREE.Color {
  colTmpA.setHex(cTerm);
  colTmpB.setHex(cAur);
  colTmpC.setHex(cDys);
  out.setRGB(
    colTmpA.r * wT + colTmpB.r * wA + colTmpC.r * wD,
    colTmpA.g * wT + colTmpB.g * wA + colTmpC.g * wD,
    colTmpA.b * wT + colTmpB.b * wA + colTmpC.b * wD
  );
  return out;
}

function applyAtmosphereVisuals(): void {
  const wT = weightTerminator;
  const wA = weightAurora;
  const wD = weightDyson;

  // Lighting colors & intensities
  blend3Colors(sunKeyLight.color, 0xffca7a, 0x6098d8, 0xffb347, wT, wA, wD);
  sunKeyLight.intensity = 3.2 * wT + 0.92 * wA + 4.05 * wD;

  blend3Colors(oceanBounceLight.color, 0x3b96eb, 0x26bfa2, 0xe8943a, wT, wA, wD);
  oceanBounceLight.intensity = 1.38 * wT + 1.55 * wA + 1.48 * wD;

  blend3Colors(frontFillLight.color, 0x9ac6f2, 0x7aa4e8, 0xffd08a, wT, wA, wD);
  frontFillLight.intensity = 0.85 * wT + 0.68 * wA + 1.05 * wD;

  blend3Colors(hemiLight.color, 0x4c78b8, 0x206878, 0xa86c34, wT, wA, wD);
  blend3Colors(hemiLight.groundColor, 0x162b40, 0x0e1d30, 0x362010, wT, wA, wD);
  hemiLight.intensity = 0.6 * wT + 0.52 * wA + 0.72 * wD;

  harborWarmLight.intensity = 2.4 * wT + 5.2 * wA + 3.0 * wD;
  spireEnergyLight.intensity = 2.2 * wT + 1.2 * wA + 6.4 * wD;

  // Sky dome shader (rich deep cosmic obsidian & sapphire-cobalt contrast in all 3 atmospheres!)
  blend3Colors(skyMat.uniforms.uZenithColor.value, 0x02050c, 0x02040a, 0x07050a, wT, wA, wD);
  blend3Colors(skyMat.uniforms.uMidSkyColor.value, 0x061329, 0x040f22, 0x160f14, wT, wA, wD);
  blend3Colors(skyMat.uniforms.uHorizonColor.value, 0x12345c, 0x081e36, 0x2c1b12, wT, wA, wD);
  blend3Colors(skyMat.uniforms.uTerminatorColor.value, 0xc86d28, 0x146a6c, 0xd47824, wT, wA, wD);
  skyMat.uniforms.uTerminatorStrength.value = 0.62 * wT + 0.34 * wA + 0.78 * wD;
  skyMat.uniforms.uSunDir.value.copy(sunDirVec);

  starMat.uniforms.uOpacity.value = 0.94 * wT + 1.0 * wA + 0.84 * wD;

  // Ocean shader
  blend3Colors(oceanBase.oceanMat.uniforms.uSunColor.value, 0xffbe6b, 0x6ad4e8, 0xffae3d, wT, wA, wD);
  blend3Colors(oceanBase.oceanMat.uniforms.uShallowColor.value, 0x0e738c, 0x062438, 0x1c4b5c, wT, wA, wD);
  blend3Colors(oceanBase.oceanMat.uniforms.uDeepColor.value, 0x031426, 0x020b1a, 0x0c131f, wT, wA, wD);
  oceanBase.oceanMat.uniforms.uSunDir.value.copy(sunDirVec);

  blend3Colors(oceanBase.horizonLimbMat.uniforms.uColorDay.value, 0x2890d8, 0x1ca898, 0xd47d2a, wT, wA, wD);
  blend3Colors(oceanBase.horizonLimbMat.uniforms.uColorSun.value, 0xf2a74c, 0x6c4de0, 0xffb84d, wT, wA, wD);
  oceanBase.horizonLimbMat.uniforms.uIntensity.value = 0.36 * wT + 0.48 * wA + 0.46 * wD;

  // Stratospheric clouds shader
  for (const cm of [tetherHub.cloudVeilMat, tetherHub.cloudPuffMat]) {
    blend3Colors(cm.uniforms.uLitColor.value, 0xffd5a6, 0x4b7496, 0xffbf6b, wT, wA, wD);
    blend3Colors(cm.uniforms.uRimColor.value, 0xff9c40, 0x35d6b8, 0xff8e2b, wT, wA, wD);
    blend3Colors(cm.uniforms.uShadowColor.value, 0x162b4c, 0x091428, 0x241714, wT, wA, wD);
    cm.uniforms.uSunDir.value.copy(sunDirVec);
  }

  // Subtle emissive night boost for Ocean City & Ark windows in Aurora night mode
  mats.oceanConcrete.emissiveIntensity = 0.68 * wT + 1.45 * wA + 0.85 * wD;
  mats.domeShell.emissiveIntensity = 0.85 * wT + 1.52 * wA + 0.95 * wD;
  mats.arkCeramicHull.emissiveIntensity = 1.05 * wT + 1.42 * wA + 1.15 * wD;

  // Post-processing optical calibration (always threshold >= 0.88, strictly ZERO whiteout!)
  bloomPass.strength = 0.34 * wT + 0.38 * wA + 0.40 * wD;
  renderer.toneMappingExposure = 1.05 * wT + 1.02 * wA + 1.02 * wD;
  blend3Colors(cinemaPass.uniforms.uFlareTint.value, 0xffcc7a, 0x72e2ff, 0xffb44d, wT, wA, wD);
  cinemaPass.uniforms.uFlareStrength.value = 0.14 * wT + 0.12 * wA + 0.18 * wD;
}

// ---------------------------------------------------------------------------
// Deterministic Simulation Step + Frame Render
// ---------------------------------------------------------------------------
function stepSimulation(dt: number): void {
  const safeDt = Math.max(0, Math.min(dt, 0.25));
  simTime += safeDt;

  // Smooth atmosphere weight transitions
  const lerpRate = Math.min(1, safeDt * 2.8);
  const tTerm = currentWeather === 'terminator' ? 1 : 0;
  const tAur = currentWeather === 'aurora' ? 1 : 0;
  const tDys = currentWeather === 'dyson' ? 1 : 0;
  weightTerminator += (tTerm - weightTerminator) * lerpRate;
  weightAurora += (tAur - weightAurora) * lerpRate;
  weightDyson += (tDys - weightDyson) * lerpRate;
  const wSum = Math.max(weightTerminator + weightAurora + weightDyson, 1e-4);
  weightTerminator /= wSum;
  weightAurora /= wSum;
  weightDyson /= wSum;

  // Smooth multi-axis explode interpolation
  const expStep = Math.min(1, safeDt * 2.4);
  explodeProgress += (targetExplode - explodeProgress) * expStep;
  if (Math.abs(targetExplode - explodeProgress) < 0.001) {
    explodeProgress = targetExplode;
  }

  // Ark Ignition & Undock Choreography (`Space 星舰点火出坞`)
  let clampOpen = 0;
  let surgeProgress = 0;
  let throttle = 0.12;
  let undockOffset = 0;

  if (igniteActive) {
    igniteClock += safeDt;
    if (igniteClock >= IGNITE_DURATION) {
      igniteActive = false;
      igniteClock = 0;
      hud.setIgniting(false);
    } else {
      const t = igniteClock;
      // 1. Clamps retract (0.0 -> 1.4s), hold open until 6.8s, close (6.8 -> 8.3s)
      if (t < 1.4) clampOpen = easeInOutCubic(t / 1.4);
      else if (t < 6.8) clampOpen = 1.0;
      else clampOpen = 1.0 - easeInOutCubic((t - 6.8) / 1.5);

      // 2. Energy surge races up entire elevator tether (0.5 -> 2.7s)
      if (t >= 0.5 && t <= 2.7) {
        surgeProgress = (t - 0.5) / 2.2;
      }

      // 3. All 6 Ark fusion bells ignite (2.0 -> 3.4s ramp, peak 3.4 -> 5.6s, cool 5.6 -> 7.2s)
      if (t >= 2.0 && t < 3.4) {
        throttle = 0.12 + 0.88 * easeInOutCubic((t - 2.0) / 1.4);
      } else if (t >= 3.4 && t < 5.6) {
        throttle = 1.0;
      } else if (t >= 5.6 && t < 7.2) {
        throttle = 1.0 - 0.88 * easeInOutCubic((t - 5.6) / 1.6);
      }

      // 4. Ark nudges smoothly forward out of gantry cradles (2.6 -> 5.4s), returns (5.6 -> 8.1s)
      if (t >= 2.6 && t < 5.4) {
        undockOffset = 3.4 * easeInOutCubic((t - 2.6) / 2.8);
      } else if (t >= 5.4 && t < 5.8) {
        undockOffset = 3.4;
      } else if (t >= 5.8 && t < 8.1) {
        undockOffset = 3.4 * (1.0 - easeInOutCubic((t - 5.8) / 2.3));
      }
    }
  }

  // Apply multi-axis explode offsets & update CAD guide lines
  const ep = easeInOutCubic(explodeProgress);
  oceanBase.oceanDiscGroup.position.set(0, -4.6 * ep, 0);

  let lineIdx = 0;
  for (const ctrl of assemblies.values()) {
    ctrl.group.position.copy(ctrl.basePos).addScaledVector(ctrl.explodeOffset, ep);
    ctrl.group.updateMatrixWorld(true);

    // CAD guide axis from rest anchor -> exploded anchor
    restAnchorWorld.copy(ctrl.basePos).add(ctrl.anchorLocal);
    explodedAnchorWorld.copy(ctrl.group.position).add(ctrl.anchorLocal);

    guidePositions[lineIdx * 6] = restAnchorWorld.x;
    guidePositions[lineIdx * 6 + 1] = restAnchorWorld.y;
    guidePositions[lineIdx * 6 + 2] = restAnchorWorld.z;
    guidePositions[lineIdx * 6 + 3] = explodedAnchorWorld.x;
    guidePositions[lineIdx * 6 + 4] = explodedAnchorWorld.y;
    guidePositions[lineIdx * 6 + 5] = explodedAnchorWorld.z;
    lineIdx++;
  }
  guideGeo.attributes.position.needsUpdate = true;
  cadGuideLines.computeLineDistances();
  guideMat.opacity = ep * 0.55;
  cadGuideLines.visible = ep > 0.02;

  // Apply atmosphere lighting & shaders
  applyAtmosphereVisuals();

  // Camera transition or gentle Hero auto-orbit
  if (cameraTransitioning) {
    const cStep = Math.min(1, safeDt * 3.6);
    camera.position.lerp(camGoalPos, cStep);
    controls.target.lerp(camGoalTarget, cStep);
    if (
      camera.position.distanceTo(camGoalPos) < 0.08 &&
      controls.target.distanceTo(camGoalTarget) < 0.08
    ) {
      cameraTransitioning = false;
    }
  } else if (autoOrbit && !userInteracting && currentView === 'hero' && explodeProgress < 0.05) {
    heroOrbitAngle += safeDt * 0.055;
    const base = CAMERA_PRESETS.hero.pos;
    const tgt = CAMERA_PRESETS.hero.target;
    const dx = base.x - tgt.x;
    const dz = base.z - tgt.z;
    const radius = Math.hypot(dx, dz);
    const baseAng = Math.atan2(dx, dz);
    // Serene gentle oscillation (+/- 12 deg) so the Dyson arc & Ark always stay majestically framed!
    const a = baseAng + Math.sin(heroOrbitAngle) * 0.21;
    camera.position.x = tgt.x + Math.sin(a) * radius;
    camera.position.z = tgt.z + Math.cos(a) * radius;
    camera.position.y = base.y + Math.sin(heroOrbitAngle * 0.7) * 0.75;
  }

  controls.update();

  // Update dynamic lights & all sub-assemblies
  const surgeBoost =
    surgeProgress > 0.01 && surgeProgress < 0.99 ? Math.sin(surgeProgress * Math.PI) : 0;

  arkEngineLight.position.set(
    drydockArk.arkGroup.position.x - 8.6 + undockOffset,
    drydockArk.arkGroup.position.y + 34.85,
    drydockArk.arkGroup.position.z
  );
  arkEngineLight.intensity = 1.6 + throttle * 4.8;
  arkEngineLight.color
    .setHex(0x4cc9ff)
    .lerp(new THREE.Color(0xffc966), Math.min(1, throttle * 0.48));

  spireWorldPos.copy(drydockArk.spireTipLocal).applyMatrix4(drydockArk.drydockGroup.matrixWorld);
  spireEnergyLight.position.copy(spireWorldPos);
  spireEnergyLight.intensity += surgeBoost * 6.0;

  starMat.uniforms.uTime.value = simTime;
  cinemaPass.uniforms.uTime.value = simTime;

  oceanBase.update(simTime, weightAurora, weightDyson);
  tetherHub.update(simTime, weightAurora, weightDyson, surgeProgress);
  drydockArk.update(simTime, weightDyson, clampOpen, throttle, undockOffset);
  dysonSwarm.update(
    simTime,
    camera.position,
    spireWorldPos,
    weightAurora,
    weightDyson,
    surgeBoost
  );

  // Render scene through cinema post-processing stack
  composer.render();

  // Update 8 bilingual CAD callout cards & SVG leader lines
  camera.updateMatrixWorld();
  lastCalloutResult = hud.updateCallouts(explodeProgress, assemblies, camera);
}

// ---------------------------------------------------------------------------
// Resize Handling
// ---------------------------------------------------------------------------
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
  cinemaPass.uniforms.uResolution.value.set(w, h);
});

// ---------------------------------------------------------------------------
// Required Deterministic Automation Hooks on window
// ---------------------------------------------------------------------------
window.__setDioramaState = (opts: DioramaStateOptions) => {
  hud.setInstantTransitions(true);
  if (typeof opts.autoOrbit === 'boolean') {
    autoOrbit = opts.autoOrbit;
  }
  if (opts.weather) {
    setAtmosphereMode(opts.weather, true);
  }
  if (opts.view) {
    setViewMode(opts.view, true);
  }
  if (typeof opts.exploded === 'boolean') {
    targetExplode = opts.exploded ? 1 : 0;
    explodeProgress = targetExplode;
    if (opts.exploded && !opts.view) {
      setViewMode('explode', true);
    }
  }
  if (typeof opts.explodeProgress === 'number') {
    const p = Math.max(0, Math.min(1, opts.explodeProgress));
    targetExplode = p;
    explodeProgress = p;
  }
  if (typeof opts.hudHidden === 'boolean') {
    hud.setHudHidden(opts.hudHidden);
  }
  if (typeof opts.time === 'number') {
    simTime = opts.time;
  }
  if (typeof opts.ignite === 'boolean') {
    if (opts.ignite) {
      igniteActive = true;
      igniteClock = 4.25; // Peak dramatic ignition frame: clamps open, 6 fusion plumes & shock rings blazing, Ark nudging out!
      hud.setIgniting(true);
    } else {
      igniteActive = false;
      igniteClock = 0;
      hud.setIgniting(false);
    }
  }

  stepSimulation(0);
  hud.setInstantTransitions(false);
};

window.__advanceSimulation = (dt: number) => {
  stepSimulation(dt);
};

window.__setCameraPose = (
  pos: [number, number, number],
  target: [number, number, number]
) => {
  cameraTransitioning = false;
  autoOrbit = false;
  camera.position.set(pos[0], pos[1], pos[2]);
  controls.target.set(target[0], target[1], target[2]);
  controls.update();
  stepSimulation(0);
};

window.__getDioramaMetrics = (): DioramaMetrics => {
  return {
    fps: Math.max(1, Math.round(measuredFps)),
    triangles: sceneTriangles,
    drawCalls: sceneDrawCalls,
    weather: currentWeather,
    view: currentView,
    exploded: explodeProgress > 0.5,
    explodeProgress: Number(explodeProgress.toFixed(3)),
    calloutCount: lastCalloutResult.calloutCount,
    calloutOverlaps: lastCalloutResult.calloutOverlaps,
    calloutOutOfBounds: lastCalloutResult.calloutOutOfBounds,
  };
};

// ---------------------------------------------------------------------------
// Main Animation Loop
// ---------------------------------------------------------------------------
let lastFrameTime = performance.now();
function animate(now: number): void {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastFrameTime) * 0.001, 0.1);
  lastFrameTime = now;

  fpsFrames++;
  if (now - lastFpsTime >= 500) {
    measuredFps = (fpsFrames * 1000) / (now - lastFpsTime);
    fpsFrames = 0;
    lastFpsTime = now;
  }

  stepSimulation(dt);
}

// Initial deterministic render frame before RAF loop kicks in
stepSimulation(0);
requestAnimationFrame(animate);
