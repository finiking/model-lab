import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { createMaterialBank } from './materials';
import { buildCliffAndPlinth } from './scene/cliffAndPlinth';
import { buildNineStoryPagoda } from './scene/nineStoryPagoda';
import { buildGrottoAndBuddha } from './scene/grottoAndBuddha';
import { buildOasisAndProps } from './scene/oasisAndProps';
import { buildParticlesAndFx } from './scene/particlesAndFx';
import { MuseumHud } from './hud';
import { SilkRoadAudio } from './audio';
import type {
  CalloutSpec,
  DioramaMetrics,
  DioramaStateOptions,
  ViewMode,
  WeatherMode,
} from './types';

interface CameraPreset {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<ViewMode, CameraPreset> = {
  // Dramatic 3/4 museum framing: full Nine-Story Pavilion + gilded finial + unobstructed 35.5m Buddha cutaway + shimmering Crescent Oasis Spring & golden poplars cleanly above bottom dock!
  hero: {
    pos: new THREE.Vector3(58.0, 33.5, 56.5),
    target: new THREE.Vector3(0.5, 19.2, 2.2),
  },
  // Intimate cutaway close-up peering straight into the candlelit rock chamber: full serene Maitreya Buddha, painted murals, stepped Flying Apsaras caisson ceiling & interior timber mezzanine
  detail: {
    pos: new THREE.Vector3(37.0, 23.0, 17.5),
    target: new THREE.Vector3(-4.2, 21.6, -8.2),
  },
  // Wide architectural CAD explode perspective framing the lifted caisson roof & separated pagoda cleanly between 4+4 callout cards
  explode: {
    pos: new THREE.Vector3(66.0, 35.5, 65.0),
    target: new THREE.Vector3(-2.0, 24.0, 3.2),
  },
};

function easeInOutCubic(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function init(): void {
  const canvas = document.getElementById('viewport') as HTMLCanvasElement;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#3b271e', 0.0036);

  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.5, 480);
  camera.position.copy(CAMERA_PRESETS.hero.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 16;
  controls.maxDistance = 135;
  controls.target.copy(CAMERA_PRESETS.hero.target);
  controls.update();

  // =========================================================================
  // POST-PROCESSING (Metal-Safe HalfFloatType MSAA + Selective Bloom >= 0.92)
  // Zero transmission materials anywhere in scene!
  // =========================================================================
  const rt = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, rt);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.3, // subtle warm bloom strength
    0.42, // radius
    0.92 // strict threshold >= 0.90 -> zero snow/sky whiteout!
  );
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  // =========================================================================
  // MATERIALS & PROCEDURAL DUNHUANG DIORAMA ASSEMBLIES
  // =========================================================================
  const mats = createMaterialBank();

  // Sky Dome
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 20), mats.skyShader);
  scene.add(skyDome);

  // Diorama Root
  const dioramaRoot = new THREE.Group();
  dioramaRoot.name = 'DunhuangMogaoCave96Diorama';
  scene.add(dioramaRoot);

  const cliffRes = buildCliffAndPlinth(mats);
  const pagodaRes = buildNineStoryPagoda(mats);
  const grottoRes = buildGrottoAndBuddha(mats);
  const oasisRes = buildOasisAndProps(mats);
  const fx = buildParticlesAndFx(oasisRes.incenseOrigin);

  dioramaRoot.add(cliffRes.root);
  dioramaRoot.add(pagodaRes.pagodaGroup);
  dioramaRoot.add(grottoRes.root);
  dioramaRoot.add(oasisRes.root);
  dioramaRoot.add(fx.root);

  const allSnowMeshes: THREE.Object3D[] = [
    ...cliffRes.snowMeshes,
    ...pagodaRes.snowMeshes,
    ...grottoRes.snowMeshes,
    ...oasisRes.snowMeshes,
  ];
  const allLanterns = [...cliffRes.lanterns, ...pagodaRes.lanterns, ...oasisRes.lanterns];
  const allWindBells = pagodaRes.windBells;

  // Save base rest transforms for Explode interpolation
  const restPos = {
    pagoda: pagodaRes.pagodaGroup.position.clone(),
    caisson: grottoRes.caissonRoofGroup.position.clone(),
    walkways: cliffRes.westWalkwaysGroup.position.clone(),
    mezzanine: grottoRes.mezzanineGroup.position.clone(),
    buddha: grottoRes.buddhaGroup.position.clone(),
  };

  // =========================================================================
  // MUSEUM & HEXI CORRIDOR LIGHTING RIG
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight('#f2c894', '#4e3525', 0.62);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#ffb96e', 2.05);
  sunLight.position.set(42, 34, 40);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -46;
  sunLight.shadow.camera.right = 46;
  sunLight.shadow.camera.top = 52;
  sunLight.shadow.camera.bottom = -20;
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 165;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const rimFillLight = new THREE.DirectionalLight('#84a4c4', 0.55);
  rimFillLight.position.set(-48, 28, -32);
  scene.add(rimFillLight);

  // Warm museum preservation lighting inside the Cave 96 Grotto Chamber
  // Balanced warm sculptural lighting with zero specular whiteout on Buddha's face!
  const grottoFaceLight = new THREE.PointLight('#ffca7a', 52, 44, 1.35);
  grottoFaceLight.position.set(6.5, 29.8, 2.0);
  scene.add(grottoFaceLight);

  const grottoBodyLight = new THREE.PointLight('#ffae52', 74, 46, 1.35);
  grottoBodyLight.position.set(5.0, 14.5, 1.5);
  scene.add(grottoBodyLight);

  const grottoCaissonUpLight = new THREE.PointLight('#ffd288', 78, 38, 1.35);
  grottoCaissonUpLight.position.set(-3.4, 34.8, -7.2);
  scene.add(grottoCaissonUpLight);

  const courtyardLanternLight = new THREE.PointLight('#ff9e42', 55, 34, 1.5);
  courtyardLanternLight.position.set(-3.8, 6.5, 14.5);
  scene.add(courtyardLanternLight);

  // =========================================================================
  // 8 CRISP CHINESE CAD CALLOUT DEFINITIONS (4 Left + 4 Right)
  // =========================================================================
  const calloutSpecs: CalloutSpec[] = [
    // Left 4
    {
      id: 'cliff',
      indexLabel: '01',
      title: '鸣沙山砂岩崖体',
      desc: '酒泉系砂砾岩层理 · 45米垂直剖面呈现崖窟营建格局',
      side: 'left',
      anchorObject: cliffRes.root,
      localOffset: new THREE.Vector3(-23.0, 36.5, -6.0),
    },
    {
      id: 'walkways',
      indexLabel: '02',
      title: '千佛洞窟群与栈道',
      desc: '三层凿崖佛龛 · 悬挑木构栈道与木梯串联崖面洞窟',
      side: 'left',
      anchorObject: cliffRes.westWalkwaysGroup,
      localOffset: new THREE.Vector3(-22.0, 15.5, 5.2),
    },
    {
      id: 'mezzanine',
      indexLabel: '03',
      title: '窟内观佛回廊',
      desc: '依西壁架设四层观佛木梯 · 连通九层楼内外空间',
      side: 'left',
      anchorObject: grottoRes.mezzanineGroup,
      localOffset: new THREE.Vector3(-10.5, 22.0, -4.0),
    },
    {
      id: 'pagoda',
      indexLabel: '04',
      title: '九层楼木构立面',
      desc: '九檐逐层收分 · 筒瓦飞檐翘角、斗拱与鎏金风铎宝顶',
      side: 'left',
      anchorObject: pagodaRes.pagodaGroup,
      localOffset: new THREE.Vector3(-1.5, 18.0, 4.2),
    },
    // Right 4
    {
      id: 'caisson',
      indexLabel: '05',
      title: '覆斗顶飞天藻井',
      desc: '三层叠涩藻井 · 石青矿彩大莲花与丝带飞天壁画',
      side: 'right',
      anchorObject: grottoRes.caissonRoofGroup,
      localOffset: new THREE.Vector3(-1.0, 41.2, -7.2),
    },
    {
      id: 'anchors',
      indexLabel: '06',
      title: '崖体穿榫锚固梁',
      desc: '深嵌岩壁承重穿榫木梁 · 稳固拉结依山九层楼阁',
      side: 'right',
      anchorObject: cliffRes.rockAnchorsGroup,
      localOffset: new THREE.Vector3(1.2, 24.0, 3.0),
    },
    {
      id: 'buddha',
      indexLabel: '07',
      title: '北大像 · 弥勒大佛',
      desc: '通高35.5米初唐彩塑 · 倚坐莲花须弥座与敦煌背光壁画',
      side: 'right',
      anchorObject: grottoRes.buddhaGroup,
      localOffset: new THREE.Vector3(1.8, 22.0, 1.5),
    },
    {
      id: 'oasis',
      indexLabel: '08',
      title: '月牙泉与大漠胡杨',
      desc: '鸣沙山脚绿洲水脉 · 金秋胡杨、香炉前院与丝路行旅',
      side: 'right',
      anchorObject: oasisRes.root,
      localOffset: new THREE.Vector3(18.2, 1.2, 6.2),
    },
  ];

  // =========================================================================
  // STATE & CLIMATE CONFIGURATION
  // =========================================================================
  let currentWeather: WeatherMode = 'sunset';
  let currentView: ViewMode = 'hero';
  let exploded = false;
  let explodeProgress = 0;
  let targetExplode = 0;
  let ceremonyActive = false;
  let ceremonyPhase = 0;
  let autoOrbit = false;
  let simTime = 0;
  let fpsEstimate = 60;
  let lastFrameMs = performance.now();

  let camLerpActive = false;
  const camGoalPos = CAMERA_PRESETS.hero.pos.clone();
  const camGoalTarget = CAMERA_PRESETS.hero.target.clone();

  const audio = new SilkRoadAudio();

  const applyWeather = (w: WeatherMode) => {
    currentWeather = w;

    const isSnow = w === 'snow';
    for (const sm of allSnowMeshes) {
      sm.visible = isSnow;
    }

    if (w === 'sunset') {
      // Golden Silk Road Sunset (Default Hero Mood!)
      mats.skyShader.uniforms.uTopColor.value.set('#282542');
      mats.skyShader.uniforms.uMidColor.value.set('#9c5442');
      mats.skyShader.uniforms.uHorizonColor.value.set('#e09b5c');
      mats.skyShader.uniforms.uSunDir.value.set(-0.56, 0.22, -0.79).normalize();
      mats.skyShader.uniforms.uSunColor.value.set('#ffc978');
      mats.skyShader.uniforms.uSunStrength.value = 0.78;
      mats.skyShader.uniforms.uNightFactor.value = 0.0;

      mats.oasisWaterShader.uniforms.uShallowColor.value.set('#38857d');
      mats.oasisWaterShader.uniforms.uDeepColor.value.set('#143a44');
      mats.oasisWaterShader.uniforms.uReflectColor.value.set('#e5a55b');
      mats.oasisWaterShader.uniforms.uNightFactor.value = 0.0;

      mats.sunbeamShader.uniforms.uColor.value.set('#ffcb75');
      mats.sunbeamShader.uniforms.uOpacity.value = 0.2;

      scene.fog = new THREE.FogExp2('#422a1f', 0.0034);
      hemiLight.color.set('#f4c892');
      hemiLight.groundColor.set('#513422');
      hemiLight.intensity = 0.64;

      sunLight.color.set('#ffb86c');
      sunLight.intensity = 2.05;
      sunLight.position.set(42, 30, 38);

      rimFillLight.color.set('#8aa4c2');
      rimFillLight.intensity = 0.56;

      grottoFaceLight.intensity = 54;
      grottoBodyLight.intensity = 76;
      grottoCaissonUpLight.intensity = 80;
      courtyardLanternLight.intensity = 52;

      mats.latticeWindow.emissiveIntensity = 0.62;
      mats.backMural.emissiveIntensity = 0.36;
      mats.sideMural.emissiveIntensity = 0.34;
      mats.caissonMural.emissiveIntensity = 0.44;
      mats.poplarLeaf.color.set('#ffe26a');

      bloomPass.threshold = 0.92;
      bloomPass.strength = 0.32;
      renderer.toneMappingExposure = 1.02;
    } else if (w === 'night') {
      // Moonlit Desert Night & Drifting Sand (沙暴月夜)
      mats.skyShader.uniforms.uTopColor.value.set('#080d1c');
      mats.skyShader.uniforms.uMidColor.value.set('#142038');
      mats.skyShader.uniforms.uHorizonColor.value.set('#2b2c3f');
      mats.skyShader.uniforms.uSunDir.value.set(0.45, 0.42, -0.78).normalize();
      mats.skyShader.uniforms.uSunColor.value.set('#a8c4e8');
      mats.skyShader.uniforms.uSunStrength.value = 0.28;
      mats.skyShader.uniforms.uNightFactor.value = 1.0;

      mats.oasisWaterShader.uniforms.uShallowColor.value.set('#1c4c57');
      mats.oasisWaterShader.uniforms.uDeepColor.value.set('#0b1e29');
      mats.oasisWaterShader.uniforms.uReflectColor.value.set('#84a4c9');
      mats.oasisWaterShader.uniforms.uNightFactor.value = 1.0;

      mats.sunbeamShader.uniforms.uColor.value.set('#ffbc68');
      mats.sunbeamShader.uniforms.uOpacity.value = 0.14;

      scene.fog = new THREE.FogExp2('#131929', 0.0046);
      hemiLight.color.set('#6988b8');
      hemiLight.groundColor.set('#261a14');
      hemiLight.intensity = 0.48;

      sunLight.color.set('#96b5df');
      sunLight.intensity = 0.92;
      sunLight.position.set(34, 44, -26);

      rimFillLight.color.set('#6884ad');
      rimFillLight.intensity = 0.48;

      // Glowing warm interior Buddha cavern & lanterns pop dramatically against indigo Gobi night!
      grottoFaceLight.intensity = 76;
      grottoBodyLight.intensity = 98;
      grottoCaissonUpLight.intensity = 104;
      courtyardLanternLight.intensity = 115;

      mats.latticeWindow.emissiveIntensity = 1.25;
      mats.backMural.emissiveIntensity = 0.48;
      mats.sideMural.emissiveIntensity = 0.44;
      mats.caissonMural.emissiveIntensity = 0.56;
      mats.poplarLeaf.color.set('#d9b24a');

      bloomPass.threshold = 0.9;
      bloomPass.strength = 0.44;
      renderer.toneMappingExposure = 0.98;
    } else {
      // Rare Desert Snowfall (敦煌飞雪 — Strictly ZERO bloom whiteout!)
      mats.skyShader.uniforms.uTopColor.value.set('#37495e');
      mats.skyShader.uniforms.uMidColor.value.set('#64788c');
      mats.skyShader.uniforms.uHorizonColor.value.set('#9baab8');
      mats.skyShader.uniforms.uSunDir.value.set(-0.4, 0.34, -0.75).normalize();
      mats.skyShader.uniforms.uSunColor.value.set('#d8d2c5');
      mats.skyShader.uniforms.uSunStrength.value = 0.35;
      mats.skyShader.uniforms.uNightFactor.value = 0.0;

      mats.oasisWaterShader.uniforms.uShallowColor.value.set('#327275');
      mats.oasisWaterShader.uniforms.uDeepColor.value.set('#143540');
      mats.oasisWaterShader.uniforms.uReflectColor.value.set('#9eb3c4');
      mats.oasisWaterShader.uniforms.uNightFactor.value = 0.0;

      mats.sunbeamShader.uniforms.uColor.value.set('#ffcf84');
      mats.sunbeamShader.uniforms.uOpacity.value = 0.16;

      scene.fog = new THREE.FogExp2('#6e7c8a', 0.0038);
      hemiLight.color.set('#b8c8d8');
      hemiLight.groundColor.set('#5a4b40');
      hemiLight.intensity = 0.58;

      // Balanced crisp winter daylight so snow caps NEVER saturate or whiteout!
      sunLight.color.set('#dce4ec');
      sunLight.intensity = 1.28;
      sunLight.position.set(38, 42, 36);

      rimFillLight.color.set('#9ab0c8');
      rimFillLight.intensity = 0.44;

      // Crisp warm amber grotto contrast against winter sandstone & snow!
      grottoFaceLight.intensity = 64;
      grottoBodyLight.intensity = 86;
      grottoCaissonUpLight.intensity = 88;
      courtyardLanternLight.intensity = 78;

      mats.latticeWindow.emissiveIntensity = 0.92;
      mats.backMural.emissiveIntensity = 0.42;
      mats.sideMural.emissiveIntensity = 0.4;
      mats.caissonMural.emissiveIntensity = 0.5;
      mats.poplarLeaf.color.set('#f2ca58');

      bloomPass.threshold = 0.95;
      bloomPass.strength = 0.24;
      renderer.toneMappingExposure = 0.94;
    }

    hud.syncState(currentWeather, currentView, ceremonyActive, audio.isEnabled());
  };

  const applyView = (v: ViewMode, snapCamera = false) => {
    currentView = v;
    if (v === 'explode') {
      exploded = true;
      targetExplode = 1;
    } else {
      exploded = false;
      targetExplode = 0;
    }

    const preset = CAMERA_PRESETS[v];
    camGoalPos.copy(preset.pos);
    camGoalTarget.copy(preset.target);
    if (snapCamera) {
      camera.position.copy(preset.pos);
      controls.target.copy(preset.target);
      controls.update();
      camLerpActive = false;
    } else {
      camLerpActive = true;
    }

    hud.syncState(currentWeather, currentView, ceremonyActive, audio.isEnabled());
  };

  const toggleCeremony = () => {
    ceremonyActive = !ceremonyActive;
    if (ceremonyActive) {
      ceremonyPhase = 0;
      audio.triggerCeremonyChime();
    }
    hud.syncState(currentWeather, currentView, ceremonyActive, audio.isEnabled());
  };

  const hud = new MuseumHud(calloutSpecs, {
    onSelectWeather: (w) => applyWeather(w),
    onSelectView: (v) => applyView(v, false),
    onToggleCeremony: () => toggleCeremony(),
    onToggleAudio: () => {
      audio.toggle();
      hud.syncState(currentWeather, currentView, ceremonyActive, audio.isEnabled());
    },
  });

  // Keyboard shortcuts: 1, 2, 3 (cycle climate), 4 (explode), Space (ceremony), M (audio)
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Digit1') {
      applyView('hero', false);
    } else if (e.code === 'Digit2') {
      applyView('detail', false);
    } else if (e.code === 'Digit3') {
      const order: WeatherMode[] = ['sunset', 'night', 'snow'];
      const next = order[(order.indexOf(currentWeather) + 1) % order.length];
      applyWeather(next);
    } else if (e.code === 'Digit4') {
      applyView(currentView === 'explode' ? 'hero' : 'explode', false);
    } else if (e.code === 'Space') {
      e.preventDefault();
      toggleCeremony();
    } else if (e.code === 'KeyM') {
      audio.toggle();
      hud.syncState(currentWeather, currentView, ceremonyActive, audio.isEnabled());
    }
  });

  controls.addEventListener('start', () => {
    camLerpActive = false;
  });

  // =========================================================================
  // DETERMINISTIC SIMULATION STEP
  // =========================================================================
  const applyExplodeTransforms = (p: number) => {
    const e = easeInOutCubic(p);
    // Nine-Story Pavilion slides cleanly forward (+Z) exposing structural rock-anchor beams
    pagodaRes.pagodaGroup.position.set(
      restPos.pagoda.x,
      restPos.pagoda.y,
      restPos.pagoda.z + e * 15.8
    );
    // Stepped Flying Apsaras Caisson Ceiling & Cliff Roof Strata lift cleanly (+Y)
    grottoRes.caissonRoofGroup.position.set(
      restPos.caisson.x,
      restPos.caisson.y + e * 9.0,
      restPos.caisson.z
    );
    // West Cliff Walkways separate gently forward-left
    cliffRes.westWalkwaysGroup.position.set(
      restPos.walkways.x - e * 4.6,
      restPos.walkways.y,
      restPos.walkways.z + e * 7.4
    );
    // Interior Timber Mezzanine Galleries glide outward slightly
    grottoRes.mezzanineGroup.position.set(
      restPos.mezzanine.x - e * 3.4,
      restPos.mezzanine.y,
      restPos.mezzanine.z + e * 4.2
    );
    // Colossal Maitreya Buddha advances gently forward so back mandorla & lotus pedestal separate clearly
    grottoRes.buddhaGroup.position.set(
      restPos.buddha.x,
      restPos.buddha.y,
      restPos.buddha.z + e * 3.4
    );
    // Fade volumetric beams down during full explode so CAD lines read razor-sharp
    grottoRes.sunbeamGroup.visible = e < 0.72;
  };

  const stepSimulation = (dt: number) => {
    const clampedDt = Math.min(Math.max(dt, 0), 0.25);
    simTime += clampedDt;

    // Smooth camera preset transition
    if (camLerpActive) {
      const alpha = 1 - Math.exp(-clampedDt * 5.2);
      camera.position.lerp(camGoalPos, alpha);
      controls.target.lerp(camGoalTarget, alpha);
      if (
        camera.position.distanceTo(camGoalPos) < 0.08 &&
        controls.target.distanceTo(camGoalTarget) < 0.08
      ) {
        camera.position.copy(camGoalPos);
        controls.target.copy(camGoalTarget);
        camLerpActive = false;
      }
    }

    // Optional gentle museum turntable orbit
    if (autoOrbit && !camLerpActive) {
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), clampedDt * 0.16);
      camera.position.copy(controls.target).add(offset);
    }

    controls.update();

    // Smooth explode progress
    if (Math.abs(explodeProgress - targetExplode) > 0.0005) {
      explodeProgress = THREE.MathUtils.lerp(
        explodeProgress,
        targetExplode,
        1 - Math.exp(-clampedDt * 4.6)
      );
      if (Math.abs(explodeProgress - targetExplode) < 0.002) {
        explodeProgress = targetExplode;
      }
    }
    applyExplodeTransforms(explodeProgress);

    // Ceremonial Light Sweep (Space 佛窟光影巡礼)
    let ceremonyIntensity = 0;
    if (ceremonyActive) {
      ceremonyPhase += clampedDt * 0.42;
      ceremonyIntensity = 0.55 + 0.45 * Math.sin(ceremonyPhase * Math.PI);
      const sweep = Math.sin(ceremonyPhase * Math.PI * 0.85);
      // Shift desert sunbeam smoothly across the Maitreya Buddha's gilded face & chest
      grottoRes.sunbeamGroup.position.x = sweep * 2.2;
      grottoRes.sunbeamGroup.rotation.z = sweep * 0.08;
      grottoFaceLight.position.set(6.5 + sweep * 3.5, 29.8 + Math.cos(ceremonyPhase * 2) * 1.8, 2.0);
      mats.sunbeamShader.uniforms.uOpacity.value = 0.24 + ceremonyIntensity * 0.11;
    } else {
      grottoRes.sunbeamGroup.position.x = THREE.MathUtils.lerp(grottoRes.sunbeamGroup.position.x, 0, 0.1);
      grottoRes.sunbeamGroup.rotation.z = THREE.MathUtils.lerp(grottoRes.sunbeamGroup.rotation.z, 0, 0.1);
      grottoFaceLight.position.set(6.5, 29.8, 2.0);
    }

    // Sway gilded eave wind-bells (风铎) & hanging temple lanterns
    const windBoost = currentWeather === 'night' ? 1.85 : ceremonyActive ? 1.55 : 1.0;
    for (const wb of allWindBells) {
      wb.pivot.rotation.z = Math.sin(simTime * 2.1 + wb.phase) * wb.amp * windBoost;
      wb.pivot.rotation.x = Math.cos(simTime * 1.6 + wb.phase * 1.3) * wb.amp * 0.65 * windBoost;
    }

    const lanternBoost = currentWeather === 'night' ? 1.45 : currentWeather === 'snow' ? 1.2 : 1.0;
    for (const ln of allLanterns) {
      ln.pivot.rotation.z = Math.sin(simTime * 1.5 + ln.phase) * 0.08 * windBoost;
      const flicker = 0.92 + 0.08 * Math.sin(simTime * 5.2 + ln.phase * 3.1);
      ln.material.emissiveIntensity = ln.baseEmissive * lanternBoost * flicker * (1 + ceremonyIntensity * 0.28);
    }

    // Butter lamp organic shimmer
    const lampShimmer = 1.45 + 0.22 * Math.sin(simTime * 6.4) + ceremonyIntensity * 0.45;
    mats.butterLampGlow.emissiveIntensity = lampShimmer;

    // Update custom GLSL shaders
    mats.skyShader.uniforms.uTime.value = simTime;
    mats.oasisWaterShader.uniforms.uTime.value = simTime;
    mats.sunbeamShader.uniforms.uTime.value = simTime;

    // Update atmospheric particles & CAD explode axes
    fx.update(simTime, clampedDt, currentWeather, ceremonyIntensity, explodeProgress);

    // Update 8 Chinese CAD callout overlays
    hud.updateCallouts(camera, explodeProgress);
  };

  // Capture true scene triangle count & draw calls from RenderPass before Bloom/Output fullscreen passes reset renderer.info
  let lastSceneTriangles = 0;
  let lastSceneDrawCalls = 0;
  const origRenderPassRender = renderPass.render.bind(renderPass);
  renderPass.render = (r, writeBuffer, readBuffer, deltaTime, maskActive) => {
    origRenderPassRender(r, writeBuffer, readBuffer, deltaTime, maskActive);
    lastSceneTriangles = r.info.render.triangles;
    lastSceneDrawCalls = r.info.render.calls;
  };

  const renderFrame = () => {
    composer.render();
  };

  // Initialize default Hero Sunset mood
  applyWeather('sunset');
  applyView('hero', true);
  stepSimulation(0.016);
  renderFrame();

  // =========================================================================
  // REQUIRED DETERMINISTIC AUTOMATION HOOKS ON WINDOW
  // =========================================================================
  window.__setDioramaState = (opts: DioramaStateOptions) => {
    if (opts.weather) {
      applyWeather(opts.weather);
    }
    if (opts.view) {
      applyView(opts.view, true);
    }
    if (typeof opts.exploded === 'boolean') {
      exploded = opts.exploded;
      targetExplode = exploded ? 1 : 0;
      if (typeof opts.explodeProgress !== 'number') {
        explodeProgress = targetExplode;
      }
    }
    if (typeof opts.explodeProgress === 'number') {
      explodeProgress = THREE.MathUtils.clamp(opts.explodeProgress, 0, 1);
      targetExplode = explodeProgress;
      exploded = explodeProgress > 0.5;
    }
    if (typeof opts.ceremony === 'boolean') {
      ceremonyActive = opts.ceremony;
      if (ceremonyActive) ceremonyPhase = 0.45;
    }
    if (typeof opts.time === 'number') {
      simTime = opts.time;
    }
    if (typeof opts.autoOrbit === 'boolean') {
      autoOrbit = opts.autoOrbit;
    }

    hud.syncState(currentWeather, currentView, ceremonyActive, audio.isEnabled());
    applyExplodeTransforms(explodeProgress);
    stepSimulation(0.001);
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

  window.__setCameraPose = (
    pos: [number, number, number],
    target: [number, number, number]
  ) => {
    camLerpActive = false;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    controls.update();
    hud.updateCallouts(camera, explodeProgress);
    renderFrame();
  };

  window.__getDioramaMetrics = (): DioramaMetrics => {
    const cm = hud.getCalloutMetrics();
    return {
      fps: Math.round(fpsEstimate),
      triangles: lastSceneTriangles || renderer.info.render.triangles,
      drawCalls: lastSceneDrawCalls || renderer.info.render.calls,
      weather: currentWeather,
      view: currentView,
      exploded,
      explodeProgress: Number(explodeProgress.toFixed(3)),
      calloutCount: cm.calloutCount,
      calloutOverlaps: cm.calloutOverlaps,
      calloutOutOfBounds: cm.calloutOutOfBounds,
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
    hud.updateCallouts(camera, explodeProgress);
  });

  // Main Animation Loop
  const animate = (nowMs: number) => {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;
    fpsEstimate = THREE.MathUtils.lerp(fpsEstimate, 1 / dt, 0.08);
    stepSimulation(dt);
    renderFrame();
  };
  requestAnimationFrame(animate);
}

init();
