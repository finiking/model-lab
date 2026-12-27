import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import type { DioramaMetrics, DioramaStateOptions, ViewMode, WeatherMode } from './types';
import { createEnvironmentRig } from './environment';
import { createSnowstormSystem } from './shaders';
import { buildPlinthAndMountain } from './models/plinthAndMountain';
import { buildBunkerCutaway } from './models/bunker';
import { buildSummitProps } from './models/summitProps';
import { buildRadarDish } from './models/radarDish';
import { buildDroplet } from './models/droplet';
import { CadCalloutManager } from './callouts';
import { RedCoastAudio } from './audio';

// ── Camera Presets ──
const CAMERA_PRESETS: Record<ViewMode, { pos: [number, number, number]; target: [number, number, number] }> = {
  hero: {
    pos: [10.4, 4.9, 26.6],
    target: [-0.2, 1.55, -0.2],
  },
  detail: {
    pos: [-8.4, 10.1, 7.2],
    target: [-1.1, 8.0, 0.35],
  },
  explode: {
    pos: [13.2, 7.2, 36.2],
    target: [-0.2, 1.95, -0.2],
  },
};

const WEATHER_ORDER: WeatherMode[] = ['broadcast', 'blizzard', 'droplet'];

function createExplodeGuideAxes(): { group: THREE.Group; setOpacity: (alpha: number) => void } {
  const group = new THREE.Group();
  group.name = 'ExplodeGuideAxes';

  const specs: { x: number; z: number; y0: number; y1: number; color: string }[] = [
    { x: 0.65, z: -0.65, y0: -5.8, y1: 12.6, color: '#ff9d42' }, // Radar central azimuth shaft
    { x: 2.05, z: 0.15, y0: -4.2, y1: 6.2, color: '#ff7d3a' },   // Copper waveguide feed shaft
    { x: -3.85, z: 1.35, y0: 0.2, y1: 13.8, color: '#67d8ff' },  // Droplet vertical datum
    { x: -2.55, z: -0.1, y0: -6.8, y1: 1.2, color: '#67d8ff' },  // Control room cutaway datum
  ];

  const materials: THREE.LineDashedMaterial[] = [];

  for (const s of specs) {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(s.x, s.y0, s.z),
      new THREE.Vector3(s.x, s.y1, s.z),
    ]);
    const mat = new THREE.LineDashedMaterial({
      color: s.color,
      dashSize: 0.26,
      gapSize: 0.18,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    group.add(line);
    materials.push(mat);
  }

  return {
    group,
    setOpacity(alpha: number) {
      group.visible = alpha > 0.01;
      for (const m of materials) {
        m.opacity = alpha * 0.72;
      }
    },
  };
}

function init(): void {
  const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement;
  const calloutSvg = document.getElementById('callout-svg') as unknown as SVGSVGElement;
  const calloutLayer = document.getElementById('callout-layer') as HTMLDivElement;

  const width = window.innerWidth;
  const height = window.innerHeight;

  // ── Renderer & Tone Mapping ──
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(38, width / height, 0.15, 260);
  camera.position.set(...CAMERA_PRESETS.hero.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.target.set(...CAMERA_PRESETS.hero.target);
  controls.minDistance = 4.2;
  controls.maxDistance = 54.0;
  controls.maxPolarAngle = Math.PI * 0.62;
  controls.minPolarAngle = 0.12;
  controls.update();

  // ── Metal-Safe MSAA HalfFloat EffectComposer + Selective Bloom (>= 0.92) ──
  const renderTarget = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  let lastSceneTriangles = 0;
  let lastSceneDrawCalls = 0;
  const origRenderPass = renderPass.render.bind(renderPass);
  renderPass.render = (r, writeBuffer, readBuffer, deltaTime, maskActive) => {
    origRenderPass(r, writeBuffer, readBuffer, deltaTime, maskActive);
    lastSceneTriangles = r.info.render.triangles;
    lastSceneDrawCalls = r.info.render.calls;
  };
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.30, 0.42, 0.92);
  const outputPass = new OutputPass();

  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  // ── Sky, Starfield & Procedural PMREM Environment ──
  const envRig = createEnvironmentRig(renderer);
  scene.add(envRig.skyMesh);
  scene.add(envRig.starPoints);

  // ── Atmospheric Lighting Rig (Calibrated per weather, ZERO snow whiteout!) ──
  const hemiLight = new THREE.HemisphereLight('#7aa2cc', '#182230', 0.65);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#b4d0ee', 1.55);
  keyLight.position.set(16, 22, 14);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 65;
  const sBounds = 16;
  keyLight.shadow.camera.left = -sBounds;
  keyLight.shadow.camera.right = sBounds;
  keyLight.shadow.camera.top = sBounds;
  keyLight.shadow.camera.bottom = -sBounds;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  // Cool silver-blue rim backlight to carve out snow peaks, pine needles & dish lattice
  const rimLight = new THREE.DirectionalLight('#7cb2e6', 0.95);
  rimLight.position.set(-18, 14, -16);
  scene.add(rimLight);

  // Subtle crimson-amber bounce from the Red Coast radio transmission
  const beamBounceLight = new THREE.DirectionalLight('#ff6a3a', 0.38);
  beamBounceLight.position.set(8, 18, 2);
  scene.add(beamBounceLight);

  // ── 3-TIER ARCHITECTURAL GROUPS ──
  const dioramaRoot = new THREE.Group();
  scene.add(dioramaRoot);

  const tierPlus1Group = new THREE.Group();
  const tier0Group = new THREE.Group();
  const tierMinus1Group = new THREE.Group();
  dioramaRoot.add(tierMinus1Group, tier0Group, tierPlus1Group);

  // Build all modules
  const terrain = buildPlinthAndMountain();
  tierMinus1Group.add(terrain.plinthAndLowerCliff);
  tier0Group.add(terrain.summitTerrainGroup);

  const bunker = buildBunkerCutaway();
  tierMinus1Group.add(bunker.group);

  const summitProps = buildSummitProps();
  tier0Group.add(summitProps.group);

  const radar = buildRadarDish();
  tier0Group.add(radar.pedestalGroup);
  tierPlus1Group.add(radar.dishAssemblyGroup);

  const droplet = buildDroplet();
  tierPlus1Group.add(droplet.group);

  // Swirling 3D snowstorm particles
  const snowstorm = createSnowstormSystem(2600);
  scene.add(snowstorm.points);

  // Explode technical vertical guide axes
  const guideAxes = createExplodeGuideAxes();
  dioramaRoot.add(guideAxes.group);

  // ── 8 Chinese CAD Callout Cards (4 Left + 4 Right, 0 Crossings, 0 Overlaps) ──
  const calloutManager = new CadCalloutManager(calloutSvg, calloutLayer, [
    {
      id: 'droplet',
      code: 'CAD-01',
      tier: 'TIER +1',
      title: '水滴 · 强互作用力探测器',
      desc: '绝对光滑液态镜面壳体，尾部低温蓝光环，可执行锐角无惯性折返',
      side: 'left',
      anchor: droplet.worldAnchors.dropletBody,
    },
    {
      id: 'watchtower',
      code: 'CAD-02',
      tier: 'TIER 0',
      title: '大兴安岭雪松与警戒哨塔',
      desc: '雷达峰绝密防线、多层针叶雪松林与扫掠式高空探照灯塔',
      side: 'left',
      anchor: summitProps.worldAnchors.pinesAndTower,
    },
    {
      id: 'jeep',
      code: 'CAD-03',
      tier: 'TIER 0',
      title: 'BJ212 军用吉普与标语墙',
      desc: '1970s 军绿越野吉普、「探索宇宙奥秘」褪色红标语与除雪斜坡',
      side: 'left',
      anchor: summitProps.worldAnchors.jeepAndSlogan,
    },
    {
      id: 'control',
      code: 'CAD-04',
      tier: 'TIER -1',
      title: '红岸主控大厅（剖面）',
      desc: '1970s 示波器控制台、轨道绘图板与「不要回答！」红色告警灯箱',
      side: 'left',
      anchor: bunker.worldAnchors.controlRoom,
    },
    {
      id: 'beam',
      code: 'CAD-05',
      tier: 'TIER +1',
      title: '25 MW 太阳放大电磁波束',
      desc: '12,000 MHz 脉冲微波，经太阳对流层能量镜面增益射向半人马座 α',
      side: 'right',
      anchor: radar.worldAnchors.beamCore,
    },
    {
      id: 'dish',
      code: 'CAD-06',
      tier: 'TIER +1',
      title: '红岸 01 号巨型抛物面天线',
      desc: '28m 级空间桁架反射面、四腿馈源支撑臂与红橙色微波发射核心',
      side: 'right',
      anchor: radar.worldAnchors.dishReflector,
    },
    {
      id: 'pedestal',
      code: 'CAD-07',
      tier: 'TIER 0',
      title: '方位转台与俯仰大齿弧',
      desc: '八角钢筋混凝土基座、齿轮扇弧俯仰伺服机构与穿岩铜质波导',
      side: 'right',
      anchor: radar.worldAnchors.pedestalYoke,
    },
    {
      id: 'klystron',
      code: 'CAD-08',
      tier: 'TIER -1',
      title: '25 MW 速调管功放机房',
      desc: '三联大功率陶瓷-铜真空速调管阵列、铜波导竖井与冷却管网',
      side: 'right',
      anchor: bunker.worldAnchors.klystronVault,
    },
  ]);

  // ── Audio ──
  const audio = new RedCoastAudio();

  // ── Runtime State ──
  let weather: WeatherMode = 'broadcast';
  let view: ViewMode = 'hero';
  let exploded = false;
  let explodeProgress = 0;
  let targetExplode = 0;
  let simTime = 0;
  let autoOrbit = false;

  // Broadcast & Droplet Maneuver surge state
  let transmitActive = false;
  let transmitTimer = 0;
  const TRANSMIT_DURATION = 5.2;

  // Smooth camera transition state
  let camAnimating = false;
  const camTargetPos = new THREE.Vector3(...CAMERA_PRESETS.hero.pos);
  const camTargetLook = new THREE.Vector3(...CAMERA_PRESETS.hero.target);

  // FPS measurement
  let fps = 60;
  let lastWallTime = performance.now();

  // HUD DOM refs
  const modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-weather]'));
  const viewButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-view]'));
  const btnTransmit = document.getElementById('btn-transmit') as HTMLButtonElement;
  const btnAudio = document.getElementById('btn-audio') as HTMLButtonElement;
  const telePower = document.getElementById('tele-power') as HTMLElement;
  const teleDist = document.getElementById('tele-dist') as HTMLElement;
  const teleAlert = document.getElementById('tele-alert') as HTMLElement;

  function applyWeatherAtmosphere(mode: WeatherMode): void {
    weather = mode;
    envRig.applyWeather(scene, mode);
    audio.setWeather(mode);

    if (mode === 'broadcast') {
      renderer.toneMappingExposure = 1.05;
      bloomPass.strength = 0.31;
      bloomPass.threshold = 0.92;
      hemiLight.color.set('#7aa4d4');
      hemiLight.groundColor.set('#1a2230');
      hemiLight.intensity = 0.64;
      keyLight.color.set('#b8d4f2');
      keyLight.intensity = 1.50;
      keyLight.position.set(16, 22, 14);
      rimLight.color.set('#7bb4ec');
      rimLight.intensity = 0.96;
      beamBounceLight.intensity = 0.42;
    } else if (mode === 'blizzard') {
      renderer.toneMappingExposure = 1.00;
      bloomPass.strength = 0.28;
      bloomPass.threshold = 0.93;
      hemiLight.color.set('#7a94b4');
      hemiLight.groundColor.set('#141c28');
      hemiLight.intensity = 0.72;
      keyLight.color.set('#9ab8d8');
      keyLight.intensity = 1.15;
      keyLight.position.set(10, 20, 14);
      rimLight.color.set('#8db4dc');
      rimLight.intensity = 0.85;
      beamBounceLight.intensity = 0.22;
    } else {
      // 'droplet' metallic dawn twilight — strictly bloom-safe, crisp dark-silver contrast!
      renderer.toneMappingExposure = 0.96;
      bloomPass.strength = 0.24;
      bloomPass.threshold = 0.94;
      hemiLight.color.set('#92b8dc');
      hemiLight.groundColor.set('#1f2c3c');
      hemiLight.intensity = 0.76;
      keyLight.color.set('#cde0f2');
      keyLight.intensity = 1.48;
      keyLight.position.set(22, 14, -10); // Low metallic dawn grazing rim!
      rimLight.color.set('#9ec6eb');
      rimLight.intensity = 1.15;
      beamBounceLight.intensity = 0.14;
    }

    modeButtons.forEach((b) => b.classList.toggle('active', b.dataset.weather === mode));
  }

  function applyViewMode(nextView: ViewMode, instant = false): void {
    view = nextView;
    exploded = nextView === 'explode';
    targetExplode = exploded ? 1.0 : 0.0;

    const preset = CAMERA_PRESETS[nextView];
    camTargetPos.set(...preset.pos);
    camTargetLook.set(...preset.target);

    if (instant) {
      explodeProgress = targetExplode;
      camera.position.copy(camTargetPos);
      controls.target.copy(camTargetLook);
      controls.update();
      camAnimating = false;
    } else {
      camAnimating = true;
    }

    viewButtons.forEach((b) => b.classList.toggle('active', b.dataset.view === nextView));
  }

  function triggerBroadcast(): void {
    transmitActive = true;
    transmitTimer = 0.001;
    btnTransmit.classList.add('active');
    audio.playBroadcastPulse();
  }

  function updateExplodeTransforms(): void {
    // Smooth cubic ease for vertical 3-tier architectural separation
    const e = explodeProgress;
    const eased = e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2;

    tierPlus1Group.position.y = eased * 3.55;
    tier0Group.position.y = 0;
    tierMinus1Group.position.y = -eased * 2.85;

    guideAxes.setOpacity(THREE.MathUtils.smoothstep(eased, 0.08, 0.45));
    calloutManager.setVisible(eased > 0.55);
  }

  const dropletWorldPos = new THREE.Vector3();

  function stepSimulation(dt: number): void {
    const safeDt = Math.min(Math.max(dt, 0), 0.25);
    simTime += safeDt;

    // Smoothly approach explode target
    if (Math.abs(explodeProgress - targetExplode) > 0.0005) {
      explodeProgress += (targetExplode - explodeProgress) * Math.min(1, safeDt * 5.2);
    } else {
      explodeProgress = targetExplode;
    }
    updateExplodeTransforms();

    // Update broadcast surge & Droplet inertialess maneuver
    let surge = 0;
    let maneuverT = 0;
    if (transmitActive) {
      transmitTimer += safeDt;
      maneuverT = Math.min(1, transmitTimer / TRANSMIT_DURATION);
      // Fast rise, sustained peak, graceful decay
      surge = Math.sin(Math.min(1, maneuverT * 1.15) * Math.PI);
      if (transmitTimer >= TRANSMIT_DURATION) {
        transmitActive = false;
        transmitTimer = 0;
        btnTransmit.classList.remove('active');
      }
    }

    // Update all dynamic subsystems
    envRig.update(simTime, weather);
    droplet.update(simTime, weather, surge, maneuverT);
    droplet.getWorldPosition(dropletWorldPos);
    radar.update(simTime, weather, surge, dropletWorldPos);
    bunker.update(simTime, surge, weather);
    summitProps.update(simTime, weather, surge);

    // Snowfall intensity per atmosphere
    const snowIntensity = weather === 'blizzard' ? 1.0 : weather === 'broadcast' ? 0.34 : 0.16;
    const windStrength = weather === 'blizzard' ? 2.6 : weather === 'broadcast' ? 0.65 : 0.32;
    snowstorm.update(simTime, snowIntensity, windStrength);

    // Optional slow turntable auto-orbit
    if (autoOrbit && !camAnimating) {
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), safeDt * 0.14);
      camera.position.copy(controls.target).add(offset);
    }

    // Smooth camera preset glide
    if (camAnimating) {
      const k = Math.min(1, safeDt * 5.4);
      camera.position.lerp(camTargetPos, k);
      controls.target.lerp(camTargetLook, k);
      if (camera.position.distanceTo(camTargetPos) < 0.03 && controls.target.distanceTo(camTargetLook) < 0.03) {
        camera.position.copy(camTargetPos);
        controls.target.copy(camTargetLook);
        camAnimating = false;
      }
    }

    controls.update();

    // Update live telemetry HUD
    const livePower = (25.0 + surge * 14.8 + Math.sin(simTime * 2.1) * 0.2).toFixed(1);
    telePower.textContent = `${livePower} MW`;

    const distMeters = Math.round(dropletWorldPos.distanceTo(new THREE.Vector3(0.65, 4.65, -0.65)) * 52);
    teleDist.textContent = `${distMeters} m`;

    if (transmitActive) {
      teleAlert.textContent = '不要回答！波束发射中';
      teleAlert.classList.add('is-transmitting');
    } else if (weather === 'blizzard') {
      teleAlert.textContent = '极夜暴雪警戒';
      teleAlert.classList.remove('is-transmitting');
    } else if (weather === 'droplet') {
      teleAlert.textContent = '水滴强互作用体锁定';
      teleAlert.classList.remove('is-transmitting');
    } else {
      teleAlert.textContent = '太阳增益待发';
      teleAlert.classList.remove('is-transmitting');
    }
  }

  function renderFrame(): void {
    scene.updateMatrixWorld(true);
    composer.render();
    calloutManager.update(camera, window.innerWidth, window.innerHeight);
  }

  // Cancel preset glide when user manually drags OrbitControls
  controls.addEventListener('start', () => {
    camAnimating = false;
  });

  // ── UI & Keyboard Event Wiring ──
  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const w = btn.dataset.weather as WeatherMode;
      applyWeatherAtmosphere(w);
    });
  });

  viewButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.view as ViewMode;
      applyViewMode(v, false);
    });
  });

  btnTransmit.addEventListener('click', () => {
    triggerBroadcast();
  });

  btnAudio.addEventListener('click', () => {
    const on = audio.toggle();
    btnAudio.classList.toggle('active', on);
  });

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === 'Digit1') {
      applyViewMode('hero', false);
    } else if (e.code === 'Digit2') {
      applyViewMode('detail', false);
    } else if (e.code === 'Digit3') {
      const idx = (WEATHER_ORDER.indexOf(weather) + 1) % WEATHER_ORDER.length;
      applyWeatherAtmosphere(WEATHER_ORDER[idx]);
    } else if (e.code === 'Digit4') {
      applyViewMode(view === 'explode' ? 'hero' : 'explode', false);
    } else if (e.code === 'Space') {
      e.preventDefault();
      triggerBroadcast();
    } else if (e.code === 'KeyM') {
      const on = audio.toggle();
      btnAudio.classList.toggle('active', on);
    }
  });

  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
    calloutManager.update(camera, w, h);
  });

  // ── Deterministic Automation Hooks (Required by PROMPT.md) ──
  window.__setDioramaState = (opts: DioramaStateOptions = {}) => {
    if (opts.weather) {
      applyWeatherAtmosphere(opts.weather);
    }
    if (opts.view) {
      applyViewMode(opts.view, true);
    }
    if (typeof opts.exploded === 'boolean') {
      exploded = opts.exploded;
      targetExplode = exploded ? 1.0 : 0.0;
      explodeProgress = targetExplode;
      if (exploded && view !== 'explode') {
        view = 'explode';
        viewButtons.forEach((b) => b.classList.toggle('active', b.dataset.view === 'explode'));
      } else if (!exploded && view === 'explode') {
        view = 'hero';
        viewButtons.forEach((b) => b.classList.toggle('active', b.dataset.view === 'hero'));
      }
    }
    if (typeof opts.explodeProgress === 'number') {
      explodeProgress = THREE.MathUtils.clamp(opts.explodeProgress, 0, 1);
      targetExplode = explodeProgress;
      exploded = explodeProgress > 0.5;
    }
    if (typeof opts.transmit === 'boolean') {
      transmitActive = opts.transmit;
      transmitTimer = opts.transmit ? 3.1 : 0; // Peak 25MW beam + completed 2 sharp right-angle turns!
      btnTransmit.classList.toggle('active', transmitActive);
    }
    if (typeof opts.time === 'number') {
      simTime = opts.time;
    }
    if (typeof opts.autoOrbit === 'boolean') {
      autoOrbit = opts.autoOrbit;
    }
    stepSimulation(0);
    renderFrame();
  };

  window.__advanceSimulation = (dt: number) => {
    stepSimulation(dt);
    renderFrame();
  };

  window.__setCameraPose = (
    pos: [number, number, number],
    target: [number, number, number]
  ) => {
    camAnimating = false;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    controls.update();
    renderFrame();
  };

  window.__getDioramaMetrics = (): DioramaMetrics => {
    const cm = calloutManager.getMetrics();
    return {
      fps: Math.round(fps),
      triangles: lastSceneTriangles,
      drawCalls: lastSceneDrawCalls,
      weather,
      view,
      exploded,
      explodeProgress: Number(explodeProgress.toFixed(3)),
      calloutCount: cm.count,
      calloutOverlaps: cm.overlaps,
      calloutOutOfBounds: cm.outOfBounds,
    };
  };

  // Initialize default Solar Broadcast Hero atmosphere & pose
  applyWeatherAtmosphere('broadcast');
  applyViewMode('hero', true);
  stepSimulation(0);
  renderFrame();

  // Main animation loop
  function animate(): void {
    requestAnimationFrame(animate);
    const now = performance.now();
    const dt = (now - lastWallTime) * 0.001;
    lastWallTime = now;
    if (dt > 0.0001) {
      fps = fps * 0.9 + (1 / dt) * 0.1;
    }
    stepSimulation(dt);
    renderFrame();
  }
  requestAnimationFrame(animate);
}

init();
