import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { createProceduralTextures } from './textures';
import { createMaterialLibrary } from './materials';
import { buildSacredTree } from './geometry/sacredTree';
import { buildFlankingMasks } from './geometry/masks';
import { buildPlinthAndExcavationPit } from './geometry/excavationPit';
import { createSceneEffects } from './effects';
import { AncientShuAudio } from './audio';
import { MuseumHUD } from './hud';
import type {
  CalloutAnchor,
  CuratorialMode,
  DioramaMetrics,
  DioramaStateOptions,
  ExplodeEntry,
  ViewMode,
} from './types';

function buildStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#13181e');

  // Warm museum overhead gallery softbox
  const topPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe5ba').multiplyScalar(2.6) })
  );
  topPanel.position.set(0, 9, 2);
  topPanel.rotation.x = Math.PI / 2;
  envScene.add(topPanel);

  // Front-right warm gallery key bounce panel (gives 24K Gold Mask & Bronze rich gleam!)
  const frontWarm = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 9),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#f6d294').multiplyScalar(1.9) })
  );
  frontWarm.position.set(5, 3.8, 10);
  frontWarm.lookAt(0, 1.5, 0);
  envScene.add(frontWarm);

  // Front-left soft turquoise-jade museum reflection strip
  const frontTeal = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#7cd4c6').multiplyScalar(1.55) })
  );
  frontTeal.position.set(-7, 3.6, 8);
  frontTeal.lookAt(0, 1.5, 0);
  envScene.add(frontTeal);

  // Rear turquoise gallery rim strip
  const tealBack = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#5ec4b6').multiplyScalar(1.45) })
  );
  tealBack.position.set(-8, 4.0, -7);
  tealBack.lookAt(0, 1.5, 0);
  envScene.add(tealBack);

  // Warm floor bounce
  const floorBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#56442c') })
  );
  floorBounce.position.set(0, -6, 0);
  floorBounce.rotation.x = -Math.PI / 2;
  envScene.add(floorBounce);

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return envRT.texture;
}

const CAMERA_PRESETS: Record<
  ViewMode,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  hero: {
    pos: new THREE.Vector3(3.45, 2.38, 12.45),
    target: new THREE.Vector3(0.0, 0.14, 0.0),
  },
  detail: {
    pos: new THREE.Vector3(0.88, 2.38, 5.75),
    target: new THREE.Vector3(0.02, 2.08, 0.14),
  },
  explode: {
    pos: new THREE.Vector3(3.6, 2.24, 14.5),
    target: new THREE.Vector3(0.0, 0.64, 0.0),
  },
};

interface ModeLightingProfile {
  bg: THREE.Color;
  fog: THREE.Color;
  exposure: number;
  ambientIntensity: number;
  hemiColor: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  keyColor: THREE.Color;
  keyIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
  maskLightIntensity: number;
  pitLightColor: THREE.Color;
  pitLightIntensity: number;
  lampBeamIntensity: number;
  bloomStrength: number;
  bloomThreshold: number;
  gildedTarget: number;
  scanTarget: number;
}

const MODE_PROFILES: Record<CuratorialMode, ModeLightingProfile> = {
  museum: {
    bg: new THREE.Color('#07090c'),
    fog: new THREE.Color('#080b0f'),
    exposure: 1.08,
    ambientIntensity: 0.42,
    hemiColor: new THREE.Color('#d2e4de'),
    hemiGround: new THREE.Color('#2a2016'),
    hemiIntensity: 0.52,
    keyColor: new THREE.Color('#ffe2b4'),
    keyIntensity: 24.0,
    rimColor: new THREE.Color('#5fd4c2'),
    rimIntensity: 1.55,
    maskLightIntensity: 2.3,
    pitLightColor: new THREE.Color('#ffd088'),
    pitLightIntensity: 2.6,
    lampBeamIntensity: 0.14,
    bloomStrength: 0.22,
    bloomThreshold: 0.94,
    gildedTarget: 0.0,
    scanTarget: 0.0,
  },
  gilded: {
    bg: new THREE.Color('#100c07'),
    fog: new THREE.Color('#130e08'),
    exposure: 1.0,
    ambientIntensity: 0.40,
    hemiColor: new THREE.Color('#ffe2b0'),
    hemiGround: new THREE.Color('#3a2712'),
    hemiIntensity: 0.56,
    keyColor: new THREE.Color('#ffe19d'),
    keyIntensity: 28.0,
    rimColor: new THREE.Color('#f4ba58'),
    rimIntensity: 1.65,
    maskLightIntensity: 2.2,
    pitLightColor: new THREE.Color('#ffca74'),
    pitLightIntensity: 2.2,
    lampBeamIntensity: 0.12,
    bloomStrength: 0.26,
    bloomThreshold: 0.95,
    gildedTarget: 1.0,
    scanTarget: 0.0,
  },
  excavation: {
    bg: new THREE.Color('#06090e'),
    fog: new THREE.Color('#070b11'),
    exposure: 1.08,
    ambientIntensity: 0.30,
    hemiColor: new THREE.Color('#9ec8d4'),
    hemiGround: new THREE.Color('#2d2217'),
    hemiIntensity: 0.44,
    keyColor: new THREE.Color('#bce0ea'),
    keyIntensity: 14.0,
    rimColor: new THREE.Color('#48ceda'),
    rimIntensity: 1.5,
    maskLightIntensity: 1.8,
    pitLightColor: new THREE.Color('#ffe5b4'),
    pitLightIntensity: 4.8,
    lampBeamIntensity: 0.34,
    bloomStrength: 0.26,
    bloomThreshold: 0.93,
    gildedTarget: 0.0,
    scanTarget: 1.0,
  },
};

function initApp(): void {
  const container = document.getElementById('app');
  if (!container) return;

  // 1. Renderer & Scene
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = MODE_PROFILES.museum.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = MODE_PROFILES.museum.bg.clone();
  scene.fog = new THREE.FogExp2(MODE_PROFILES.museum.fog.getHex(), 0.042);
  scene.environment = buildStudioEnvironment(renderer);

  // Capture exact 3D scene triangle & draw call counts right after scene render (before postprocessing passes overwrite renderer.info)
  let sceneTriangles = 0;
  let sceneDrawCalls = 0;
  scene.onAfterRender = () => {
    sceneTriangles = renderer.info.render.triangles;
    sceneDrawCalls = renderer.info.render.calls;
  };

  // 2. Camera & OrbitControls
  const camera = new THREE.PerspectiveCamera(
    38,
    window.innerWidth / window.innerHeight,
    0.1,
    90
  );
  camera.position.copy(CAMERA_PRESETS.hero.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.minDistance = 2.6;
  controls.maxDistance = 24.0;
  controls.maxPolarAngle = Math.PI * 0.54;
  controls.minPolarAngle = 0.14;
  controls.target.copy(CAMERA_PRESETS.hero.target);
  controls.update();

  // 3. Post-Processing: HalfFloat MSAA EffectComposer + Selective Bloom (>= 0.92)
  const renderTarget = new THREE.WebGLRenderTarget(
    window.innerWidth,
    window.innerHeight,
    {
      type: THREE.HalfFloatType,
      samples: 4,
    }
  );
  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  composer.setSize(window.innerWidth, window.innerHeight);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    MODE_PROFILES.museum.bloomStrength,
    0.42,
    MODE_PROFILES.museum.bloomThreshold
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // 4. Procedural Textures & Materials
  const textures = createProceduralTextures();
  const mats = createMaterialLibrary(textures);

  // 5. Build Two-Tier Diorama (Tier +1 Gallery + Tier -1 Sacrificial Pit K2)
  const dioramaRoot = new THREE.Group();
  dioramaRoot.name = 'Sanxingdui_Diorama_Root';
  scene.add(dioramaRoot);

  const upperGalleryGroup = new THREE.Group();
  upperGalleryGroup.name = 'Tier_Plus1_Museum_Gallery';
  dioramaRoot.add(upperGalleryGroup);

  const pitResult = buildPlinthAndExcavationPit(mats, textures);
  upperGalleryGroup.add(pitResult.upperPlinthGroup);
  dioramaRoot.add(pitResult.pitGroup);
  scene.add(pitResult.galleryGroup);

  const treeResult = buildSacredTree(mats);
  treeResult.root.position.y = 0.036; // Seated squarely on circular turntable
  upperGalleryGroup.add(treeResult.root);

  const masksResult = buildFlankingMasks(mats, textures);
  upperGalleryGroup.add(masksResult.root);

  const effects = createSceneEffects();
  dioramaRoot.add(effects.group);

  // Collect all Explode entries (upper gallery lifts slightly while pit lowers cleanly)
  const explodeEntries: ExplodeEntry[] = [
    {
      object: upperGalleryGroup,
      basePos: upperGalleryGroup.position.clone(),
      offset: new THREE.Vector3(0, 0.24, 0),
    },
    ...treeResult.explodeEntries,
    ...masksResult.explodeEntries,
    ...pitResult.explodeEntries,
  ];

  // 6. Lighting Rig (Museum Key + Turquoise Rim + Mask Pin-Spots + Pit Work-Lights + Solar Awaken Light)
  const ambientLight = new THREE.AmbientLight('#d4dce0', MODE_PROFILES.museum.ambientIntensity);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(
    MODE_PROFILES.museum.hemiColor,
    MODE_PROFILES.museum.hemiGround,
    MODE_PROFILES.museum.hemiIntensity
  );
  scene.add(hemiLight);

  // Primary museum key spotlight sculpting the 3.96m Sacred Tree
  const keyLight = new THREE.SpotLight(
    MODE_PROFILES.museum.keyColor,
    MODE_PROFILES.museum.keyIntensity,
    30,
    Math.PI * 0.38,
    0.62,
    0.85
  );
  keyLight.position.set(4.5, 8.2, 6.8);
  keyLight.target.position.set(0, 1.85, 0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.camera.near = 2.0;
  keyLight.shadow.camera.far = 22.0;
  scene.add(keyLight, keyLight.target);

  // Focused turquoise-malachite / Solar gallery rim SpotLight (carves tree silhouette without washing the floor!)
  const rimLight = new THREE.SpotLight(
    MODE_PROFILES.museum.rimColor,
    MODE_PROFILES.museum.rimIntensity * 14,
    24,
    Math.PI * 0.34,
    0.7,
    0.8
  );
  rimLight.position.set(-5.8, 5.4, -4.5);
  rimLight.target.position.set(0, 2.0, 0);
  scene.add(rimLight, rimLight.target);

  // Sculptural front museum gallery fill so aged verdigris patina & bronze reliefs read vividly
  const frontFill = new THREE.DirectionalLight('#f4e6ce', 1.15);
  frontFill.position.set(-1.6, 3.2, 8.2);
  scene.add(frontFill);

  // Dedicated warm museum pin-lights illuminating Gold Mask & Protruding-Eye Mask
  const leftMaskSpot = new THREE.PointLight('#ffe4b2', MODE_PROFILES.museum.maskLightIntensity, 5.4, 1.15);
  leftMaskSpot.position.set(-1.55, 2.15, 2.05);
  upperGalleryGroup.add(leftMaskSpot);

  const rightMaskSpot = new THREE.PointLight('#ffe5bc', MODE_PROFILES.museum.maskLightIntensity, 5.4, 1.15);
  rightMaskSpot.position.set(1.55, 2.15, 2.05);
  upperGalleryGroup.add(rightMaskSpot);

  // Subterranean Sacrificial Pit No. 2 excavation work-lights (attached to pitGroup so they travel during Explode!)
  const pitLightL = new THREE.PointLight(
    MODE_PROFILES.museum.pitLightColor,
    MODE_PROFILES.museum.pitLightIntensity,
    6.4,
    1.25
  );
  pitLightL.position.set(-1.35, -0.78, 0.72);
  pitResult.pitGroup.add(pitLightL);

  const pitLightR = new THREE.PointLight(
    MODE_PROFILES.museum.pitLightColor,
    MODE_PROFILES.museum.pitLightIntensity,
    6.4,
    1.25
  );
  pitLightR.position.set(1.35, -0.78, 0.72);
  pitResult.pitGroup.add(pitLightR);

  const pitFillCenter = new THREE.PointLight('#ffdda2', 1.25, 5.5, 1.3);
  pitFillCenter.position.set(0.0, -1.05, 1.18);
  pitResult.pitGroup.add(pitFillCenter);

  // Dynamic Solar Awakening point light climbing the Sacred Tree trunk
  const awakenLight = new THREE.PointLight('#ffca64', 0, 7.5, 1.35);
  awakenLight.position.set(0, 1.5, 0.75);
  upperGalleryGroup.add(awakenLight);

  // 7. Eight Crisp Chinese Archaeological CAD Callouts (4 Left + 4 Right)
  const calloutAnchors: CalloutAnchor[] = [
    // Left 4
    {
      id: 'sun-bird',
      code: 'CAD · 01',
      title: '太阳神鸟与莲瓣花托',
      subtitle: '九枝端分铸花果 · 翼展羽冠迎日',
      side: 'left',
      targetObject: treeResult.anchors.topSunBird,
      localOffset: new THREE.Vector3(0.04, 0.14, 0),
    },
    {
      id: 'gold-mask',
      code: 'CAD · 02',
      title: '黄金面具（24K锤揲）',
      subtitle: '古蜀锤揲金箔工艺 · 剑眉阔口镂空',
      side: 'left',
      targetObject: masksResult.anchors.goldMask,
      localOffset: new THREE.Vector3(0, 0.04, 0.04),
    },
    {
      id: 'pedestal',
      code: 'CAD · 03',
      title: '圆座三足神山底座',
      subtitle: '三足承云气纹神山座 · 稳托3.96m树身',
      side: 'left',
      targetObject: treeResult.anchors.pedestalLeg,
      localOffset: new THREE.Vector3(0, 0, 0),
    },
    {
      id: 'ivory-tusks',
      code: 'CAD · 04',
      title: '二号坑埋藏象牙群',
      subtitle: '商代祭祀坑上层 · 象牙纵横叠压',
      side: 'left',
      targetObject: pitResult.anchors.ivoryTusks,
      localOffset: new THREE.Vector3(0, 0.06, 0),
    },
    // Right 4
    {
      id: 'branch-joint',
      code: 'CAD · 05',
      title: '三层九枝分段套铸',
      subtitle: '范铸铆焊与榫箍衔接 · 三层交错延展',
      side: 'right',
      targetObject: treeResult.anchors.branchJoint,
      localOffset: new THREE.Vector3(0.32, 0.05, 0),
    },
    {
      id: 'coiling-dragon',
      code: 'CAD · 06',
      title: '缘树而下青铜神龙',
      subtitle: '刀形背脊翼饰 · 攀缘树干俯冲而下',
      side: 'right',
      targetObject: treeResult.anchors.dragonHead,
      localOffset: new THREE.Vector3(0, 0.04, 0.08),
    },
    {
      id: 'eye-mask',
      code: 'CAD · 07',
      title: '青铜纵目面具',
      subtitle: '柱状纵目凸出 · 巨大招风耳与夔龙额饰',
      side: 'right',
      targetObject: masksResult.anchors.eyeMask,
      localOffset: new THREE.Vector3(0, 0.05, 0.14),
    },
    {
      id: 'pit-strata',
      code: 'CAD · 08',
      title: '探方地层与铜尊礼器',
      subtitle: '耕土/淤泥/祭祀坑填土 · 原位青铜尊与玉璋',
      side: 'right',
      targetObject: pitResult.anchors.strataBronze,
      localOffset: new THREE.Vector3(0, 0.06, 0),
    },
  ];

  // 8. State Machine, Audio & HUD
  const audio = new AncientShuAudio();

  let currentMode: CuratorialMode = 'museum';
  let currentView: ViewMode = 'hero';
  let explodeTarget = 0;
  let explodeProgress = 0;
  let gildedMix = 0;
  let scanActive = 0;
  let simTime = 0;
  let autoOrbit = false;

  // Solar awakening ceremonial pulse state
  let awakenActive = false;
  let awakenTimer = 0;
  const AWAKEN_DURATION = 5.2;

  // Camera smooth transition target
  let camTransitionActive = false;
  const camTargetPos = CAMERA_PRESETS.hero.pos.clone();
  const camTargetLook = CAMERA_PRESETS.hero.target.clone();

  // FPS tracking
  let fps = 60;
  let frameCounter = 0;
  let fpsLastCheck = performance.now();

  const hud = new MuseumHUD(container, calloutAnchors, {
    onSelectMode: (mode) => {
      currentMode = mode;
      hud.syncState(currentMode, currentView, audio.isEnabled(), awakenActive);
    },
    onSelectView: (view) => {
      setViewInteractive(view);
    },
    onToggleAudio: () => {
      audio.toggle();
      hud.syncState(currentMode, currentView, audio.isEnabled(), awakenActive);
    },
    onTriggerAwaken: () => {
      triggerSolarAwakening();
    },
  });

  function setViewInteractive(view: ViewMode): void {
    currentView = view;
    explodeTarget = view === 'explode' ? 1 : 0;
    camTargetPos.copy(CAMERA_PRESETS[view].pos);
    camTargetLook.copy(CAMERA_PRESETS[view].target);
    camTransitionActive = true;
    hud.syncState(currentMode, currentView, audio.isEnabled(), awakenActive);
  }

  function triggerSolarAwakening(): void {
    awakenActive = true;
    awakenTimer = 0.001;
    audio.playAwakenChime();
    hud.syncState(currentMode, currentView, audio.isEnabled(), true);
  }

  function cycleCuratorialMode(): void {
    const order: CuratorialMode[] = ['museum', 'gilded', 'excavation'];
    const idx = order.indexOf(currentMode);
    currentMode = order[(idx + 1) % order.length];
    hud.syncState(currentMode, currentView, audio.isEnabled(), awakenActive);
  }

  // Stop smooth camera transition if user manually drags OrbitControls
  controls.addEventListener('start', () => {
    camTransitionActive = false;
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
      return;
    }
    if (e.code === 'Digit1') {
      setViewInteractive('hero');
    } else if (e.code === 'Digit2') {
      setViewInteractive('detail');
    } else if (e.code === 'Digit3') {
      cycleCuratorialMode();
    } else if (e.code === 'Digit4') {
      setViewInteractive(currentView === 'explode' ? 'hero' : 'explode');
    } else if (e.code === 'Space') {
      e.preventDefault();
      triggerSolarAwakening();
    } else if (e.code === 'KeyM') {
      audio.toggle();
      hud.syncState(currentMode, currentView, audio.isEnabled(), awakenActive);
    }
  });

  // Helper to apply lighting & shaders cleanly for current mode & blend
  function applyModeAndSimulation(dt: number, snapTransitions = false): void {
    simTime += dt;
    const lerpAlpha = snapTransitions ? 1 : 1 - Math.exp(-dt * 4.5);

    // 1. Explode progress interpolation & transform updates
    explodeProgress = THREE.MathUtils.lerp(explodeProgress, explodeTarget, lerpAlpha);
    if (Math.abs(explodeProgress - explodeTarget) < 0.0005) {
      explodeProgress = explodeTarget;
    }
    // Smooth cubic ease for refined museum engineering motion
    const easedExplode =
      explodeProgress * explodeProgress * (3 - 2 * explodeProgress);

    for (const entry of explodeEntries) {
      entry.object.position
        .copy(entry.basePos)
        .addScaledVector(entry.offset, easedExplode);
    }

    // 2. Curatorial Lighting & Material Crossfade
    const profile = MODE_PROFILES[currentMode];
    gildedMix = THREE.MathUtils.lerp(gildedMix, profile.gildedTarget, lerpAlpha);
    scanActive = THREE.MathUtils.lerp(scanActive, profile.scanTarget, lerpAlpha);

    (scene.background as THREE.Color).lerp(profile.bg, lerpAlpha);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerp(profile.fog, lerpAlpha);
    }
    renderer.toneMappingExposure = THREE.MathUtils.lerp(
      renderer.toneMappingExposure,
      profile.exposure,
      lerpAlpha
    );
    ambientLight.intensity = THREE.MathUtils.lerp(
      ambientLight.intensity,
      profile.ambientIntensity,
      lerpAlpha
    );
    hemiLight.color.lerp(profile.hemiColor, lerpAlpha);
    hemiLight.groundColor.lerp(profile.hemiGround, lerpAlpha);
    hemiLight.intensity = THREE.MathUtils.lerp(
      hemiLight.intensity,
      profile.hemiIntensity,
      lerpAlpha
    );

    keyLight.color.lerp(profile.keyColor, lerpAlpha);
    keyLight.intensity = THREE.MathUtils.lerp(
      keyLight.intensity,
      profile.keyIntensity,
      lerpAlpha
    );
    rimLight.color.lerp(profile.rimColor, lerpAlpha);
    rimLight.intensity = THREE.MathUtils.lerp(
      rimLight.intensity,
      profile.rimIntensity * 14,
      lerpAlpha
    );
    leftMaskSpot.intensity = THREE.MathUtils.lerp(
      leftMaskSpot.intensity,
      profile.maskLightIntensity,
      lerpAlpha
    );
    rightMaskSpot.intensity = THREE.MathUtils.lerp(
      rightMaskSpot.intensity,
      profile.maskLightIntensity,
      lerpAlpha
    );

    // 3. Solar Awakening Ceremonial Pulse (Space)
    let awakenIntensity = 0;
    let awakenHeight = -4.0;
    if (awakenActive) {
      awakenTimer += dt;
      const p = awakenTimer / AWAKEN_DURATION;
      if (p >= 1.0) {
        awakenActive = false;
        awakenTimer = 0;
        hud.syncState(currentMode, currentView, audio.isEnabled(), false);
      } else {
        // Wave climbs smoothly from Y = -0.2 (pedestal) to Y = +4.4 (above crown)
        awakenHeight = -0.2 + p * 4.8;
        awakenIntensity = Math.sin(Math.min(p, 1) * Math.PI);
      }
    }

    awakenLight.position.y = THREE.MathUtils.clamp(awakenHeight, 0.2, 4.0);
    awakenLight.intensity = awakenIntensity * 3.8;

    // Pit lights warm up during Solar Awakening AND brighten crisply in Excavation mode
    const targetPitIntensity = profile.pitLightIntensity + awakenIntensity * 1.4;
    pitLightL.color.lerp(profile.pitLightColor, lerpAlpha);
    pitLightR.color.lerp(profile.pitLightColor, lerpAlpha);
    pitLightL.intensity = THREE.MathUtils.lerp(
      pitLightL.intensity,
      targetPitIntensity,
      lerpAlpha
    );
    pitLightR.intensity = THREE.MathUtils.lerp(
      pitLightR.intensity,
      targetPitIntensity,
      lerpAlpha
    );
    mats.lampBeam.uniforms.uIntensity.value = THREE.MathUtils.lerp(
      mats.lampBeam.uniforms.uIntensity.value,
      profile.lampBeamIntensity,
      lerpAlpha
    );

    bloomPass.strength = THREE.MathUtils.lerp(
      bloomPass.strength,
      profile.bloomStrength + awakenIntensity * 0.06,
      lerpAlpha
    );
    bloomPass.threshold = THREE.MathUtils.lerp(
      bloomPass.threshold,
      profile.bloomThreshold,
      lerpAlpha
    );

    // 4. Excavation Night smooth LiDAR scanline sweeping vertically along Sacred Tree
    const scanY = 0.2 + ((Math.sin(simTime * 0.85) * 0.5 + 0.5) * 3.75);

    // Push uniforms to all patched bronze materials
    mats.uniforms.uGildedMix.value = gildedMix;
    mats.uniforms.uAwakenHeight.value = awakenHeight;
    mats.uniforms.uAwakenIntensity.value = awakenIntensity;
    mats.uniforms.uScanActive.value = scanActive;
    mats.uniforms.uScanY.value = scanY;
    mats.uniforms.uTime.value = simTime;

    // 5. Animate all 9 Bronze Sun-Birds (gentle breathing + dramatic wing flare on Solar Awakening!)
    const tierHeights = [1.55, 2.45, 3.25];
    for (const bird of treeResult.sunBirds) {
      const birdY = tierHeights[bird.tierIndex];
      const waveHit = awakenActive
        ? Math.exp(-Math.pow((awakenHeight - birdY) * 1.15, 2)) * awakenIntensity
        : 0;
      const idleBreath = Math.sin(simTime * 1.4 + bird.birdIndex * 1.3 + bird.tierIndex) * 0.035;
      const wingFlare = waveHit * (0.48 + 0.14 * Math.sin(simTime * 9.0 + bird.birdIndex));

      bird.leftWing.rotation.x = -idleBreath - wingFlare;
      bird.rightWing.rotation.x = idleBreath + wingFlare;
      bird.leftWing.rotation.z = waveHit * 0.18;
      bird.rightWing.rotation.z = waveHit * 0.18;
    }

    // 6. Animate hanging bronze bells & jade-bead ornaments (gentle gallery air sway)
    for (const rig of treeResult.hangingRigs) {
      const boost = 1 + awakenIntensity * 1.8;
      rig.object.rotation.z =
        Math.sin(simTime * 1.55 + rig.phase) * rig.amplitude * boost;
      rig.object.rotation.x =
        Math.cos(simTime * 1.2 + rig.phase * 0.7) * rig.amplitude * 0.55 * boost;
    }

    // 7. Update atmospheric embers, sun-motes, laser scan ring & explode CAD guide lines
    effects.update(
      simTime,
      gildedMix,
      awakenIntensity,
      awakenHeight,
      scanActive,
      scanY,
      easedExplode
    );

    // 8. Camera smooth transition or optional slow auto-orbit
    if (camTransitionActive) {
      camera.position.lerp(camTargetPos, lerpAlpha);
      controls.target.lerp(camTargetLook, lerpAlpha);
      if (
        camera.position.distanceTo(camTargetPos) < 0.015 &&
        controls.target.distanceTo(camTargetLook) < 0.015
      ) {
        camera.position.copy(camTargetPos);
        controls.target.copy(camTargetLook);
        camTransitionActive = false;
      }
    } else if (autoOrbit) {
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.18);
      camera.position.copy(controls.target).add(offset);
    }

    controls.update();
    scene.updateMatrixWorld(true);
    hud.updateCallouts(camera, window.innerWidth, window.innerHeight, easedExplode);
  }

  function renderFrame(): void {
    composer.render();
  }

  // Resize handling
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
    hud.updateCallouts(camera, w, h, explodeProgress);
  });

  // =========================================================================
  // 9. DETERMINISTIC AUTOMATION HOOKS ON WINDOW (REQUIRED)
  // =========================================================================
  window.__setDioramaState = (opts: DioramaStateOptions) => {
    if (!opts) return;
    if (opts.weather && MODE_PROFILES[opts.weather]) {
      currentMode = opts.weather;
    }
    if (opts.view && CAMERA_PRESETS[opts.view]) {
      currentView = opts.view;
      camera.position.copy(CAMERA_PRESETS[opts.view].pos);
      controls.target.copy(CAMERA_PRESETS[opts.view].target);
      camTargetPos.copy(CAMERA_PRESETS[opts.view].pos);
      camTargetLook.copy(CAMERA_PRESETS[opts.view].target);
      camTransitionActive = false;
      explodeTarget = opts.view === 'explode' ? 1 : 0;
    }
    if (typeof opts.exploded === 'boolean') {
      explodeTarget = opts.exploded ? 1 : 0;
      if (opts.exploded && !opts.view) {
        currentView = 'explode';
      }
    }
    if (typeof opts.explodeProgress === 'number') {
      const clamped = THREE.MathUtils.clamp(opts.explodeProgress, 0, 1);
      explodeTarget = clamped;
      explodeProgress = clamped;
    }
    if (typeof opts.awaken === 'boolean') {
      awakenActive = opts.awaken;
      // Place solar awakening right at a dramatic mid-climb golden peak when enabled via hook
      awakenTimer = opts.awaken ? AWAKEN_DURATION * 0.44 : 0;
    }
    if (typeof opts.time === 'number') {
      simTime = opts.time;
    }
    if (typeof opts.autoOrbit === 'boolean') {
      autoOrbit = opts.autoOrbit;
    }

    hud.syncState(currentMode, currentView, audio.isEnabled(), awakenActive);
    applyModeAndSimulation(0, true);
    renderFrame();
  };

  window.__advanceSimulation = (dt: number) => {
    const safeDt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    applyModeAndSimulation(safeDt, false);
    renderFrame();
  };

  window.__setCameraPose = (
    pos: [number, number, number],
    target: [number, number, number]
  ) => {
    camTransitionActive = false;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    controls.update();
    scene.updateMatrixWorld(true);
    const easedExplode =
      explodeProgress * explodeProgress * (3 - 2 * explodeProgress);
    hud.updateCallouts(camera, window.innerWidth, window.innerHeight, easedExplode);
    renderFrame();
  };

  window.__getDioramaMetrics = (): DioramaMetrics => {
    const stats = hud.getCalloutStats();
    return {
      fps: Math.round(fps),
      triangles: sceneTriangles,
      drawCalls: sceneDrawCalls,
      weather: currentMode,
      view: currentView,
      exploded: explodeProgress > 0.5,
      explodeProgress: Number(explodeProgress.toFixed(3)),
      calloutCount: stats.count,
      calloutOverlaps: stats.overlaps,
      calloutOutOfBounds: stats.outOfBounds,
    };
  };

  // Initial sync & render loop
  hud.syncState(currentMode, currentView, false, false);
  applyModeAndSimulation(0, true);
  renderFrame();

  let lastFrameTime = performance.now();
  function animate(now: number): void {
    requestAnimationFrame(animate);
    const rawDt = (now - lastFrameTime) * 0.001;
    lastFrameTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.1);

    frameCounter++;
    if (now - fpsLastCheck >= 500) {
      fps = (frameCounter * 1000) / Math.max(now - fpsLastCheck, 1);
      frameCounter = 0;
      fpsLastCheck = now;
    }

    applyModeAndSimulation(dt, false);
    renderFrame();
  }
  requestAnimationFrame(animate);
}

initApp();
