import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import {
  CalloutSpec,
  CosmicMood,
  DioramaMetrics,
  DioramaStateOptions,
  DioramaView,
  MOOD_ORDER,
} from './types';
import { createProceduralTexturePack } from './textures';
import { createGargantuaSystem } from './gargantua';
import { createCooperStation } from './cooperStation';
import { createOrganAudioEngine } from './audio';
import { createHudController } from './hud';

interface CameraPreset {
  pos: [number, number, number];
  target: [number, number, number];
}

// Carefully composed IMAX framing presets:
// 1) Hero: Gargantua's double-warped golden accretion disk dominates upper-left behind the
//    angled sunlit cutaway Cooper Station & gliding Ranger shuttle!
// 2) Detail: Soars right alongside the cutaway rim peering straight down the inverted valley,
//    reflective sky-river curving upside-down overhead, glowing farmhouses, cloud spine & Ranger!
// 4) Explode: Elevated wide architectural CAD elevation framing all 7 separated assemblies + Gargantua!
const CAMERA_PRESETS: Record<DioramaView, CameraPreset> = {
  hero: {
    pos: [13.2, 6.4, 44.8],
    target: [0.3, 0.8, -1.5],
  },
  detail: {
    pos: [14.0, 1.2, 12.0],
    target: [0.0, -2.5, -1.0],
  },
  explode: {
    pos: [15.5, 11.8, 54.0],
    target: [3.6, -1.4, -1.2],
  },
};

/**
 * Custom Post-Processing Shader: Subtle Panavision 70mm Anamorphic Golden/Sapphire Glare + Fine Film Grain
 * Runs in linear HDR before OutputPass (ACESFilmicToneMapping), strictly selective to avoid any whiteout.
 */
const AnamorphicGlareShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1440, 810) },
    uTime: { value: 0 },
    uGlareTint: { value: new THREE.Color('#f2b65a') },
    uGlareStrength: { value: 0.16 },
    uGrainAmount: { value: 0.012 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform vec3 uGlareTint;
    uniform float uGlareStrength;
    uniform float uGrainAmount;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = base.rgb;

      // Selective horizontal anamorphic streak extracted ONLY from high-HDR specular/plasma highlights (> 1.05)
      vec3 streak = vec3(0.0);
      float invW = 1.0 / max(1.0, uResolution.x);
      for (int i = -6; i <= 6; i++) {
        float fi = float(i);
        float offset = fi * 9.5 * invW;
        vec3 s = texture2D(tDiffuse, clamp(vUv + vec2(offset, 0.0), 0.001, 0.999)).rgb;
        float luma = dot(s, vec3(0.2126, 0.7152, 0.0722));
        float bright = max(0.0, luma - 1.08);
        float w = exp(-abs(fi) * 0.34);
        streak += s * (bright / max(0.001, luma)) * w;
      }
      streak *= 0.12;
      col += streak * uGlareTint * uGlareStrength;

      // Subtle cinema vignette framing the cosmos
      vec2 centered = vUv - 0.5;
      float vig = 1.0 - dot(centered, centered) * 0.38;
      col *= clamp(vig, 0.68, 1.0);

      // Ultra-fine 70mm film grain
      float grain = (hash12(vUv * uResolution + fract(uTime) * 137.0) - 0.5) * uGrainAmount;
      col = max(vec3(0.0), col + grain);

      gl_FragColor = vec4(col, base.a);
    }
  `,
};

function bootstrap(): void {
  const container = document.getElementById('app') as HTMLDivElement;
  let width = window.innerWidth || 1440;
  let height = window.innerHeight || 810;

  // Renderer — Chrome Metal safe, ACESFilmicToneMapping, PCFShadowMap
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;
  renderer.domElement.className = 'webgl-canvas';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#06080d');

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.15, 650);
  camera.position.set(...CAMERA_PRESETS.hero.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.minDistance = 6.5;
  controls.maxDistance = 88.0;
  controls.target.set(...CAMERA_PRESETS.hero.target);
  controls.update();

  // Procedural Canvas2D PBR textures + Cosmic PMREM environment
  const textures = createProceduralTexturePack(renderer);
  scene.environment = textures.envMap;
  scene.environmentIntensity = 0.78;

  // =========================================================================
  // Cinematic Three-Point + Relativistic Gravitational Lighting Rig
  // =========================================================================
  // 1) Harsh Molten-Gold Key Light emanating from Gargantua's direction (-X, +Y, -Z)
  const keyLight = new THREE.DirectionalLight('#ffbe62', 3.4);
  keyLight.position.set(-28, 15, -24);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 6;
  keyLight.shadow.camera.far = 92;
  keyLight.shadow.camera.left = -26;
  keyLight.shadow.camera.right = 26;
  keyLight.shadow.camera.top = 20;
  keyLight.shadow.camera.bottom = -20;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.035;
  scene.add(keyLight);

  // 2) Warm Daylight Sunbeam illuminating the cutaway rim & interior valley cleanly from front-above
  const frontFillLight = new THREE.DirectionalLight('#fff0d6', 1.45);
  frontFillLight.position.set(18, 16, 26);
  scene.add(frontFillLight);

  // 3) Relativistic Ice-Blue Rim Light sculpting the outer titanium ribs & Ranger hulls
  const rimLight = new THREE.DirectionalLight('#6bc6ff', 1.15);
  rimLight.position.set(26, -8, -18);
  scene.add(rimLight);

  // 4) Low cosmic hemisphere fill so dark sides retain machined titanium legibility
  const hemiLight = new THREE.HemisphereLight('#c4d8f2', '#261d16', 0.44);
  scene.add(hemiLight);

  // =========================================================================
  // Build Dual Megascale Marvels: Gargantua + Cooper Station
  // =========================================================================
  const gargantua = createGargantuaSystem(textures.softGlow);
  scene.add(gargantua.group);

  const station = createCooperStation(textures);
  scene.add(station.root);
  station.root.updateMatrixWorld(true);

  // Sync mathematically exact cutaway-rim Detail camera pose directly from station transform!
  const detailPose = station.getDetailCameraPose();
  CAMERA_PRESETS.detail.pos = detailPose.pos;
  CAMERA_PRESETS.detail.target = detailPose.target;

  // =========================================================================
  // Post-Processing: Linear HDR MSAA + High-Threshold UnrealBloom (>=0.88) + Anamorphic + ACES Output
  // =========================================================================
  const renderTarget = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.34, // crisp selective HDR bloom — preserves Gargantua spiral filament detail!
    0.46,
    0.92  // strictly >= 0.88 threshold -> zero whiteout!
  );
  composer.addPass(bloomPass);

  const anamorphicPass = new ShaderPass(AnamorphicGlareShader);
  anamorphicPass.uniforms.uResolution.value.set(width, height);
  composer.addPass(anamorphicPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // =========================================================================
  // 8 Non-Overlapping Bilingual CAD Callout Specifications for Explode View
  // =========================================================================
  const calloutSpecs: CalloutSpec[] = [
    {
      id: 'gargantua',
      index: '01',
      zh: '卡冈图雅光子环与吸积盘',
      en: 'GARGANTUA PHOTON RING & DISK',
      spec: 'b_crit = 2.598 Rₛ · DOPPLER BEAMING',
      accent: 'gold',
      side: 'left',
      preferredY: 0.22,
      getAnchorWorld: (out) => out.copy(gargantua.bhAnchorTopWorld),
    },
    {
      id: 'mirror-wings',
      index: '02',
      zh: '巨型太阳光反射镜翼',
      en: 'HELIOSTAT MIRROR SHUTTER WINGS',
      spec: '120° APERTURE · MULTI-CELL ARRAY',
      accent: 'ice',
      side: 'left',
      preferredY: 0.42,
      getAnchorWorld: (out) => station.anchors.mirrorWings.getWorldPosition(out),
    },
    {
      id: 'outer-hull',
      index: '03',
      zh: '钛合金复合外装甲壳体',
      en: 'TITANIUM-COMPOSITE ARMOR HULL',
      spec: 'R = 7.12 km · 9 HOOP RIBS + MLI FOIL',
      accent: 'gold',
      side: 'left',
      preferredY: 0.64,
      getAnchorWorld: (out) => station.anchors.outerHull.getWorldPosition(out),
    },
    {
      id: 'valley-shell',
      index: '04',
      zh: '360°翻转大地生态内壳',
      en: 'INVERTED-GRAVITY VALLEY SHELL',
      spec: '1.0G SPIN · SKY-RIVER & FARMLANDS',
      accent: 'gold',
      side: 'left',
      preferredY: 0.82,
      getAnchorWorld: (out) => station.anchors.valleyShell.getWorldPosition(out),
    },
    {
      id: 'solar-spine',
      index: '05',
      zh: '中轴零重力太阳光管与云带',
      en: 'AXIAL SOLAR-PIPE & CLOUD SPINE',
      spec: '0.0G CENTERLINE · LINEAR DAYLIGHT CORE',
      accent: 'gold',
      side: 'right',
      preferredY: 0.20,
      getAnchorWorld: (out) => station.anchors.solarSpine.getWorldPosition(out),
    },
    {
      id: 'counter-rings',
      index: '06',
      zh: '反向旋转陀螺稳定对接环',
      en: 'COUNTER-ROTATING STABILIZER RINGS',
      spec: '±0.21 rad/s · ZERO NET TORQUE',
      accent: 'ice',
      side: 'right',
      preferredY: 0.40,
      getAnchorWorld: (out) => station.anchors.counterRings.getWorldPosition(out),
    },
    {
      id: 'docking-hub',
      index: '07',
      zh: '轴向零重力静止对接枢纽',
      en: 'STATIONARY ZERO-G DOCKING HUB',
      spec: '4 RADIAL AIRLOCKS · LASER TELEMETRY',
      accent: 'ice',
      side: 'right',
      preferredY: 0.62,
      getAnchorWorld: (out) => station.anchors.dockingHub.getWorldPosition(out),
    },
    {
      id: 'shuttles',
      index: '08',
      zh: '游骑兵号轨道穿梭机编队',
      en: 'RANGER ORBITAL SHUTTLE FLIGHT',
      spec: '4 LIFTING-BODY CRAFT · PLASMA BURN',
      accent: 'coral',
      side: 'right',
      preferredY: 0.80,
      getAnchorWorld: (out) => station.anchors.shuttles.getWorldPosition(out),
    },
  ];

  // =========================================================================
  // Application Simulation State & Smooth Interpolation
  // =========================================================================
  const audio = createOrganAudioEngine();

  let currentView: DioramaView = 'hero';
  let currentMood: CosmicMood = 'gold';
  let targetExplode = 0;
  let explodeValue = 0;

  // Mood weights smoothly interpolated
  const moodWeights = { gold: 1, blueshift: 0, night: 0 };

  // Slingshot state: supports both user-triggered cinematic 7.5s pulse AND deterministic QA hold
  let slingshotForced = false;
  let slingshotPulseTimer = 0; // counts down from 7.5s when Space pressed
  let slingshotIntensity = 0;

  let hudHidden = false;
  let paused = false;
  let autoOrbit = false;
  let simTime = 0;
  let lastCalloutOverlapCount = 0;

  // Smooth camera transition state (cancelled cleanly if user drags OrbitControls)
  let camAnimActive = false;
  const camStartPos = new THREE.Vector3();
  const camStartTarget = new THREE.Vector3();
  const camEndPos = new THREE.Vector3();
  const camEndTarget = new THREE.Vector3();
  let camAnimT = 1;

  controls.addEventListener('start', () => {
    camAnimActive = false;
    autoOrbit = false;
  });

  const transitionToView = (view: DioramaView, immediate = false) => {
    currentView = view;
    targetExplode = view === 'explode' ? 1 : 0;
    const preset = CAMERA_PRESETS[view];

    if (immediate) {
      camAnimActive = false;
      explodeValue = targetExplode;
      camera.position.set(...preset.pos);
      controls.target.set(...preset.target);
      controls.update();
    } else {
      camStartPos.copy(camera.position);
      camStartTarget.copy(controls.target);
      camEndPos.set(...preset.pos);
      camEndTarget.set(...preset.target);
      camAnimT = 0;
      camAnimActive = true;
    }
  };

  const triggerUserSlingshot = () => {
    slingshotForced = false;
    slingshotPulseTimer = 7.5;
    audio.triggerSlingshotSwell();
  };

  const cycleMood = () => {
    const idx = MOOD_ORDER.indexOf(currentMood);
    currentMood = MOOD_ORDER[(idx + 1) % MOOD_ORDER.length];
  };

  const hud = createHudController(calloutSpecs, {
    onSelectView: (v) => transitionToView(v, false),
    onCycleMood: cycleMood,
    onTriggerSlingshot: triggerUserSlingshot,
    onToggleAudio: () => {
      audio.toggle();
    },
    onToggleOrbit: () => {
      autoOrbit = !autoOrbit;
    },
    onToggleHud: () => {
      hudHidden = !hudHidden;
      hud.setHudHidden(hudHidden);
    },
  });

  // Keyboard shortcuts: 1, 2, 3, 4, Space, M, O, H, R
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.key === '1') transitionToView('hero', false);
    else if (e.key === '2') transitionToView('detail', false);
    else if (e.key === '3') cycleMood();
    else if (e.key === '4') {
      transitionToView(currentView === 'explode' ? 'hero' : 'explode', false);
    } else if (e.code === 'Space') {
      e.preventDefault();
      triggerUserSlingshot();
    } else if (e.key === 'm' || e.key === 'M') {
      audio.toggle();
    } else if (e.key === 'o' || e.key === 'O') {
      autoOrbit = !autoOrbit;
    } else if (e.key === 'h' || e.key === 'H') {
      hudHidden = !hudHidden;
      hud.setHudHidden(hudHidden);
    } else if (e.key === 'r' || e.key === 'R') {
      slingshotForced = false;
      slingshotPulseTimer = 0;
      currentMood = 'gold';
      autoOrbit = false;
      transitionToView('hero', false);
    }
  });

  // Lighting & post-processing color palettes per mood
  const keyGold = new THREE.Color('#ffbe62');
  const keyBlue = new THREE.Color('#7ecbff');
  const keyNight = new THREE.Color('#f09c3e');

  const fillGold = new THREE.Color('#fff0d6');
  const fillBlue = new THREE.Color('#d2ecff');
  const fillNight = new THREE.Color('#4a5c88');

  const rimGold = new THREE.Color('#70c6ff');
  const rimBlue = new THREE.Color('#4aaeff');
  const rimNight = new THREE.Color('#f2a83b');

  const glareGold = new THREE.Color('#f2b65a');
  const glareBlue = new THREE.Color('#6ec8ff');
  const glareNight = new THREE.Color('#f29e44');

  const mixThreeColors = (
    out: THREE.Color,
    c0: THREE.Color,
    w0: number,
    c1: THREE.Color,
    w1: number,
    c2: THREE.Color,
    w2: number
  ): THREE.Color => {
    out.r = c0.r * w0 + c1.r * w1 + c2.r * w2;
    out.g = c0.g * w0 + c1.g * w1 + c2.g * w2;
    out.b = c0.b * w0 + c1.b * w1 + c2.b * w2;
    return out;
  };

  const applyLightingAndPost = () => {
    const wg = moodWeights.gold;
    const wb = moodWeights.blueshift;
    const wn = moodWeights.night;

    mixThreeColors(keyLight.color, keyGold, wg, keyBlue, wb, keyNight, wn);
    keyLight.intensity = (3.45 * wg + 3.8 * wb + 2.35 * wn) * (1.0 + slingshotIntensity * 0.28);

    mixThreeColors(frontFillLight.color, fillGold, wg, fillBlue, wb, fillNight, wn);
    frontFillLight.intensity = 1.48 * wg + 1.38 * wb + 0.42 * wn;

    mixThreeColors(rimLight.color, rimGold, wg, rimBlue, wb, rimNight, wn);
    rimLight.intensity = (1.15 * wg + 2.25 * wb + 1.25 * wn) * (1.0 + slingshotIntensity * 0.35);

    hemiLight.intensity = 0.44 * wg + 0.46 * wb + 0.24 * wn;
    scene.environmentIntensity = 0.80 * wg + 0.92 * wb + 0.56 * wn;

    bloomPass.strength = 0.32 + wb * 0.06 + wn * 0.07 + slingshotIntensity * 0.14;
    bloomPass.threshold = 0.92; // strictly >= 0.88

    mixThreeColors(
      anamorphicPass.uniforms.uGlareTint.value,
      glareGold,
      wg,
      glareBlue,
      wb,
      glareNight,
      wn
    );
    anamorphicPass.uniforms.uGlareStrength.value = 0.11 + wb * 0.06 + slingshotIntensity * 0.12;
    anamorphicPass.uniforms.uTime.value = simTime;
  };

  // Core simulation step & render function (used by both RAF loop and deterministic QA hook!)
  const stepAndRender = (dt: number, snapTransitions = false) => {
    const safeDt = Math.max(0, Math.min(dt, 0.25));
    simTime += safeDt;

    // Mood weights blend
    const blendRate = snapTransitions ? 1.0 : Math.min(1.0, safeDt * 4.5);
    const tGold = currentMood === 'gold' ? 1 : 0;
    const tBlue = currentMood === 'blueshift' ? 1 : 0;
    const tNight = currentMood === 'night' ? 1 : 0;
    moodWeights.gold += (tGold - moodWeights.gold) * blendRate;
    moodWeights.blueshift += (tBlue - moodWeights.blueshift) * blendRate;
    moodWeights.night += (tNight - moodWeights.night) * blendRate;

    // Explode smooth transition
    explodeValue += (targetExplode - explodeValue) * (snapTransitions ? 1.0 : Math.min(1.0, safeDt * 5.0));

    // Slingshot curve
    let targetSlingshot = 0;
    if (slingshotForced) {
      targetSlingshot = 1.0;
    } else if (slingshotPulseTimer > 0) {
      slingshotPulseTimer = Math.max(0, slingshotPulseTimer - safeDt);
      const elapsed = 7.5 - slingshotPulseTimer;
      // Smooth dramatic ramp up (0..1.2s), peak sustain (1.2..5.0s), smooth ease out (5.0..7.5s)
      if (elapsed < 1.2) {
        targetSlingshot = elapsed / 1.2;
      } else if (elapsed < 5.2) {
        targetSlingshot = 1.0;
      } else {
        targetSlingshot = Math.max(0, (7.5 - elapsed) / 2.3);
      }
    }
    slingshotIntensity +=
      (targetSlingshot - slingshotIntensity) * (snapTransitions ? 1.0 : Math.min(1.0, safeDt * 6.0));

    // Smooth camera preset animation
    if (camAnimActive) {
      camAnimT = Math.min(1, camAnimT + safeDt * 1.35);
      const ease = camAnimT < 0.5 ? 4 * camAnimT * camAnimT * camAnimT : 1 - Math.pow(-2 * camAnimT + 2, 3) / 2;
      camera.position.lerpVectors(camStartPos, camEndPos, ease);
      controls.target.lerpVectors(camStartTarget, camEndTarget, ease);
      if (camAnimT >= 1) camAnimActive = false;
    } else if (autoOrbit && !paused) {
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), safeDt * 0.11);
      camera.position.copy(controls.target).add(offset);
    }

    controls.update();

    // Update systems
    applyLightingAndPost();
    station.update(simTime, explodeValue, moodWeights, slingshotIntensity);
    station.root.updateMatrixWorld(true);
    gargantua.update(simTime, moodWeights, slingshotIntensity, camera.position);
    audio.setMoodAndSlingshot(moodWeights.blueshift, moodWeights.night, slingshotIntensity);

    // Render frame via HDR EffectComposer (track true total drawCalls & triangles across passes)
    renderer.info.reset();
    composer.render();

    // Update HUD & CAD Callout layout
    hud.updateControlsUI({
      view: currentView,
      mood: currentMood,
      slingshotActive: slingshotForced || slingshotPulseTimer > 0.05,
      audioEnabled: audio.isEnabled(),
      autoOrbit,
      spinRate: 0.14 + slingshotIntensity * 0.10,
      slingshotIntensity,
    });
    lastCalloutOverlapCount = hud.updateCallouts(camera, explodeValue, hudHidden, width, height);
  };

  // =========================================================================
  // Deterministic QA Hooks on `window`
  // =========================================================================
  window.__setDioramaState = (opts: DioramaStateOptions) => {
    if (typeof opts.paused === 'boolean') paused = opts.paused;
    if (typeof opts.autoOrbit === 'boolean') autoOrbit = opts.autoOrbit;

    if (typeof opts.simTime === 'number') simTime = opts.simTime;
    else if (typeof opts.time === 'number') simTime = opts.time;

    if (opts.mood && MOOD_ORDER.includes(opts.mood)) {
      currentMood = opts.mood;
      moodWeights.gold = currentMood === 'gold' ? 1 : 0;
      moodWeights.blueshift = currentMood === 'blueshift' ? 1 : 0;
      moodWeights.night = currentMood === 'night' ? 1 : 0;
    }

    if (opts.view) {
      transitionToView(opts.view, true);
    }

    if (typeof opts.exploded === 'boolean') {
      targetExplode = opts.exploded ? 1 : 0;
      explodeValue = targetExplode;
      if (opts.exploded && !opts.view) {
        currentView = 'explode';
      }
    }
    if (typeof opts.explode === 'number') {
      targetExplode = Math.max(0, Math.min(1, opts.explode));
      explodeValue = targetExplode;
    }

    if (typeof opts.slingshot === 'boolean') {
      slingshotForced = opts.slingshot;
      slingshotPulseTimer = 0;
      slingshotIntensity = opts.slingshot ? 1.0 : 0.0;
    }

    if (typeof opts.hudHidden === 'boolean') {
      hudHidden = opts.hudHidden;
      hud.setHudHidden(hudHidden);
    }

    // Immediately evaluate and render 1 exact deterministic frame
    stepAndRender(0, true);
  };

  window.__advanceSimulation = (dt: number) => {
    stepAndRender(dt, false);
  };

  window.__setCameraPose = (
    pos: [number, number, number],
    target: [number, number, number]
  ) => {
    camAnimActive = false;
    autoOrbit = false;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    controls.update();
    stepAndRender(0, true);
  };

  window.__getDioramaMetrics = (): DioramaMetrics => {
    const info = renderer.info;
    return {
      view: currentView,
      mood: currentMood,
      explode: Number(explodeValue.toFixed(3)),
      slingshotIntensity: Number(slingshotIntensity.toFixed(3)),
      slingshotActive: slingshotForced || slingshotPulseTimer > 0.05,
      simTime: Number(simTime.toFixed(3)),
      spinAngle: Number(station.getSpinAngle().toFixed(4)),
      hudHidden,
      autoOrbit,
      paused,
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      instancedPropsTotal: station.instancedPropsTotal,
      cameraPosition: [
        Number(camera.position.x.toFixed(3)),
        Number(camera.position.y.toFixed(3)),
        Number(camera.position.z.toFixed(3)),
      ],
      cameraTarget: [
        Number(controls.target.x.toFixed(3)),
        Number(controls.target.y.toFixed(3)),
        Number(controls.target.z.toFixed(3)),
      ],
      audio: audio.getMetrics(),
      calloutOverlapCount: lastCalloutOverlapCount,
      viewport: [width, height],
    };
  };

  // Responsive resize
  window.addEventListener('resize', () => {
    width = window.innerWidth || 1440;
    height = window.innerHeight || 810;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    composer.setSize(width, height);
    bloomPass.resolution.set(width, height);
    anamorphicPass.uniforms.uResolution.value.set(width, height);
  });

  // Initial synchronous frame + continuous RAF loop
  stepAndRender(0, true);

  let lastFrameMs = performance.now();
  const animate = (nowMs: number) => {
    requestAnimationFrame(animate);
    const dt = (nowMs - lastFrameMs) * 0.001;
    lastFrameMs = nowMs;
    if (!paused) {
      stepAndRender(dt, false);
    } else {
      controls.update();
      renderer.info.reset();
      composer.render();
      lastCalloutOverlapCount = hud.updateCallouts(camera, explodeValue, hudHidden, width, height);
    }
  };
  requestAnimationFrame(animate);
}

bootstrap();
