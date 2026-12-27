import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import type { DioramaMetrics, DioramaStateOptions, ViewMode, WeatherMode } from './types';
import { createSongTextures } from './textures';
import { createSkyDomeMaterial, createWaterMaterial } from './shaders';
import { createRainbowBridge } from './bridge';
import { createSongMerchantShip } from './ship';
import { createSongArchitecture } from './architecture';
import { createWestLakeNature } from './nature';
import { SongAudioEngine } from './audio';
import { SongHud } from './hud';

interface ClimatePreset {
  zenith: THREE.Color;
  mid: THREE.Color;
  horizon: THREE.Color;
  fog: THREE.Color;
  fogDensity: number;
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  sunStrength: number;
  keyColor: THREE.Color;
  keyIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
  waterDeep: THREE.Color;
  waterShallow: THREE.Color;
  waterSky: THREE.Color;
  rainAmount: number;
  snowAmount: number;
  lanternStrength: number;
  mistOpacity: number;
  exposure: number;
  bloomThreshold: number;
  bloomStrength: number;
  bannerTint: THREE.Color;
}

const CLIMATES: Record<WeatherMode, ClimatePreset> = {
  // 1. 西湖烟雨 — Default Hero Mood: Soft celadon-indigo Song-scroll mist, silver rain, warm lantern reflections
  rain: {
    zenith: new THREE.Color('#283e4c'),
    mid: new THREE.Color('#4c6774'),
    horizon: new THREE.Color('#869fa4'),
    fog: new THREE.Color('#6f888f'),
    fogDensity: 0.0105,
    sunDir: new THREE.Vector3(-0.35, 0.44, 0.65).normalize(),
    sunColor: new THREE.Color('#d2e2df'),
    sunStrength: 0.16,
    keyColor: new THREE.Color('#cce0e4'),
    keyIntensity: 1.72,
    hemiSky: new THREE.Color('#a0bec7'),
    hemiGround: new THREE.Color('#4c4a42'),
    hemiIntensity: 1.15,
    rimColor: new THREE.Color('#8bb2be'),
    rimIntensity: 0.65,
    waterDeep: new THREE.Color('#1a383c'),
    waterShallow: new THREE.Color('#355b5f'),
    waterSky: new THREE.Color('#779499'),
    rainAmount: 1.0,
    snowAmount: 0.0,
    lanternStrength: 1.08,
    mistOpacity: 0.13,
    exposure: 1.02,
    bloomThreshold: 0.92,
    bloomStrength: 0.30,
    bannerTint: new THREE.Color('#d6d8d0'),
  },

  // 2. 清明晴光 — Luminous antique rice-paper & jade-gold Song scroll morning (ZERO whiteout!)
  morning: {
    zenith: new THREE.Color('#6b8fa3'),
    mid: new THREE.Color('#a7beb9'),
    horizon: new THREE.Color('#dfd7c2'),
    fog: new THREE.Color('#c8c9bc'),
    fogDensity: 0.0072,
    sunDir: new THREE.Vector3(-0.55, 0.48, 0.68).normalize(),
    sunColor: new THREE.Color('#f4dfba'),
    sunStrength: 0.34,
    keyColor: new THREE.Color('#ffe6c2'),
    keyIntensity: 2.05,
    hemiSky: new THREE.Color('#d2dfd9'),
    hemiGround: new THREE.Color('#6b5e4c'),
    hemiIntensity: 0.95,
    rimColor: new THREE.Color('#c8dce0'),
    rimIntensity: 0.45,
    waterDeep: new THREE.Color('#234a4b'),
    waterShallow: new THREE.Color('#47716e'),
    waterSky: new THREE.Color('#a7beb9'),
    rainAmount: 0.0,
    snowAmount: 0.0,
    lanternStrength: 0.28,
    mistOpacity: 0.06,
    exposure: 0.93,
    bloomThreshold: 0.96,
    bloomStrength: 0.18,
    bannerTint: new THREE.Color('#e6dfd0'),
  },

  // 3. 断桥残雪 — Quiet West Lake Snow Dusk with warm amber teahouse glow (ZERO whiteout!)
  snow: {
    zenith: new THREE.Color('#243140'),
    mid: new THREE.Color('#455568'),
    horizon: new THREE.Color('#8895a1'),
    fog: new THREE.Color('#6d7b89'),
    fogDensity: 0.0098,
    sunDir: new THREE.Vector3(0.35, 0.40, 0.68).normalize(),
    sunColor: new THREE.Color('#ccd8e4'),
    sunStrength: 0.18,
    keyColor: new THREE.Color('#ccdae8'),
    keyIntensity: 1.52,
    hemiSky: new THREE.Color('#9db1c5'),
    hemiGround: new THREE.Color('#4c4f56'),
    hemiIntensity: 1.05,
    rimColor: new THREE.Color('#95afc7'),
    rimIntensity: 0.62,
    waterDeep: new THREE.Color('#1b2e3a'),
    waterShallow: new THREE.Color('#344e5c'),
    waterSky: new THREE.Color('#7c8d9c'),
    rainAmount: 0.0,
    snowAmount: 1.0,
    lanternStrength: 1.25,
    mistOpacity: 0.11,
    exposure: 0.96,
    bloomThreshold: 0.94,
    bloomStrength: 0.28,
    bannerTint: new THREE.Color('#d6dce2'),
  },
};

interface CameraPose {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<ViewMode, CameraPose> = {
  // 1 虹桥全景: Poetic 3/4 Song-scroll museum framing showing full plinth, brass plaque, cutaway foundation, woven arch, ship, teahouse & willows cleanly above bottom dock
  hero: {
    pos: new THREE.Vector3(19.6, 14.8, 33.4),
    target: new THREE.Vector3(0.1, 1.35, 0.8),
  },
  // 2 编木拱与过桥特写: Dramatic low water-level close-up peering straight beneath the illuminated woven-timber arch belly as the Song boat lowers its mast underneath!
  detail: {
    pos: new THREE.Vector3(4.85, 2.05, 13.0),
    target: new THREE.Vector3(-0.2, 3.35, 1.35),
  },
  // 4 贯木拱力学拆解: Wide architectural CAD elevation framing all 4 exploded timber tiers + cutaway granite abutment & submerged timber pilings cleanly inside the 8 callout cards
  explode: {
    pos: new THREE.Vector3(7.2, 13.2, 38.2),
    target: new THREE.Vector3(0.4, 3.1, 2.2),
  },
};

function initApp() {
  const container = document.getElementById('app')!;

  // 1. Renderer — Chrome Metal Safe ACESFilmic + SRGB
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = CLIMATES.rain.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.position = 'fixed';
  renderer.domElement.style.inset = '0';
  renderer.domElement.style.zIndex = '1';
  container.appendChild(renderer.domElement);

  // 2. Scene & Camera
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(CLIMATES.rain.fog.getHex(), CLIMATES.rain.fogDensity);

  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.25, 320);
  camera.position.copy(CAMERA_PRESETS.hero.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(CAMERA_PRESETS.hero.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 6.5;
  controls.maxDistance = 62.0;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.update();

  // 3. Post-Processing: HalfFloat MSAA EffectComposer + Selective UnrealBloom (>= 0.90) + OutputPass
  const renderTarget = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, renderTarget);
  let sceneTriangles = 0;
  let sceneDrawCalls = 0;
  const renderPass = new RenderPass(scene, camera);
  const origRenderPass = renderPass.render.bind(renderPass);
  renderPass.render = (r, wb, rb, dt, ma) => {
    r.info.reset();
    origRenderPass(r, wb, rb, dt, ma);
    sceneTriangles = r.info.render.triangles;
    sceneDrawCalls = r.info.render.calls;
  };
  composer.addPass(renderPass);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    CLIMATES.rain.bloomStrength,
    0.42,
    CLIMATES.rain.bloomThreshold
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // 4. Lighting Rig
  const hemiLight = new THREE.HemisphereLight(
    CLIMATES.rain.hemiSky,
    CLIMATES.rain.hemiGround,
    CLIMATES.rain.hemiIntensity
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(CLIMATES.rain.keyColor, CLIMATES.rain.keyIntensity);
  keyLight.position.set(-18, 24, 16);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 75;
  keyLight.shadow.camera.left = -24;
  keyLight.shadow.camera.right = 24;
  keyLight.shadow.camera.top = 20;
  keyLight.shadow.camera.bottom = -16;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(CLIMATES.rain.rimColor, CLIMATES.rain.rimIntensity);
  rimLight.position.set(18, 12, -20);
  scene.add(rimLight);

  // Soft museum under-plinth warm fill so cutaway granite abutment & timber pilings read with sculptural clarity
  const cutawayFill = new THREE.PointLight('#ffd8a4', 4.6, 18.0, 1.35);
  cutawayFill.position.set(12.2, -0.8, 12.4);
  scene.add(cutawayFill);

  // Warm water-reflection uplight illuminating the interlocking 三节苗 / 五节苗 woven timber arch belly!
  const underArchBounce = new THREE.PointLight('#ffd59e', 5.2, 19.0, 1.3);
  underArchBounce.position.set(0.0, 1.65, 2.6);
  scene.add(underArchBounce);

  // Subtle museum front fill so willow fronds, cedar beams & stone quays never crush into dark silhouettes
  const galleryFill = new THREE.DirectionalLight('#d8e2e4', 0.48);
  galleryFill.position.set(12, 10, 26);
  scene.add(galleryFill);

  // 5. Sky Dome & West Lake / Bianhe Canal Water
  const skyMat = createSkyDomeMaterial();
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(165, 32, 20), skyMat);
  scene.add(skyDome);

  const waterMat = createWaterMaterial();
  const waterGeo = new THREE.PlaneGeometry(20.1, 25.0, 48, 56);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI * 0.5;
  waterMesh.position.set(0, 0.0, 0);
  scene.add(waterMesh);

  // 6. Build All Procedural Song-Dynasty World Assemblies (60+ distinct assemblies!)
  const textures = createSongTextures();
  const bridge = createRainbowBridge(textures);
  const ship = createSongMerchantShip(textures);
  const architecture = createSongArchitecture(textures);
  const nature = createWestLakeNature(textures);

  scene.add(bridge.root);
  scene.add(ship.root);
  scene.add(architecture.root);
  scene.add(nature.root);

  // 7. State Management
  let currentView: ViewMode = 'hero';
  let currentWeather: WeatherMode = 'rain';
  let simTime = 0;
  let explodeTarget = 0;
  let explodeProgress = 0;
  let autoOrbit = false;
  let boatPassTimer = 0; // >0 when Space demo climax is active
  let forcePulse = 0;

  // Smooth camera transition state
  let camAnimActive = false;
  const camTargetPos = CAMERA_PRESETS.hero.pos.clone();
  const camTargetLook = CAMERA_PRESETS.hero.target.clone();

  // Live interpolated climate values
  const live = {
    zenith: CLIMATES.rain.zenith.clone(),
    mid: CLIMATES.rain.mid.clone(),
    horizon: CLIMATES.rain.horizon.clone(),
    fog: CLIMATES.rain.fog.clone(),
    fogDensity: CLIMATES.rain.fogDensity,
    sunDir: CLIMATES.rain.sunDir.clone(),
    sunColor: CLIMATES.rain.sunColor.clone(),
    sunStrength: CLIMATES.rain.sunStrength,
    keyColor: CLIMATES.rain.keyColor.clone(),
    keyIntensity: CLIMATES.rain.keyIntensity,
    hemiSky: CLIMATES.rain.hemiSky.clone(),
    hemiGround: CLIMATES.rain.hemiGround.clone(),
    hemiIntensity: CLIMATES.rain.hemiIntensity,
    rimColor: CLIMATES.rain.rimColor.clone(),
    rimIntensity: CLIMATES.rain.rimIntensity,
    waterDeep: CLIMATES.rain.waterDeep.clone(),
    waterShallow: CLIMATES.rain.waterShallow.clone(),
    waterSky: CLIMATES.rain.waterSky.clone(),
    rainAmount: CLIMATES.rain.rainAmount,
    snowAmount: CLIMATES.rain.snowAmount,
    lanternStrength: CLIMATES.rain.lanternStrength,
    mistOpacity: CLIMATES.rain.mistOpacity,
    exposure: CLIMATES.rain.exposure,
    bloomThreshold: CLIMATES.rain.bloomThreshold,
    bloomStrength: CLIMATES.rain.bloomStrength,
    bannerTint: CLIMATES.rain.bannerTint.clone(),
  };

  function lerpClimate(target: ClimatePreset, alpha: number) {
    live.zenith.lerp(target.zenith, alpha);
    live.mid.lerp(target.mid, alpha);
    live.horizon.lerp(target.horizon, alpha);
    live.fog.lerp(target.fog, alpha);
    live.fogDensity += (target.fogDensity - live.fogDensity) * alpha;
    live.sunDir.lerp(target.sunDir, alpha).normalize();
    live.sunColor.lerp(target.sunColor, alpha);
    live.sunStrength += (target.sunStrength - live.sunStrength) * alpha;
    live.keyColor.lerp(target.keyColor, alpha);
    live.keyIntensity += (target.keyIntensity - live.keyIntensity) * alpha;
    live.hemiSky.lerp(target.hemiSky, alpha);
    live.hemiGround.lerp(target.hemiGround, alpha);
    live.hemiIntensity += (target.hemiIntensity - live.hemiIntensity) * alpha;
    live.rimColor.lerp(target.rimColor, alpha);
    live.rimIntensity += (target.rimIntensity - live.rimIntensity) * alpha;
    live.waterDeep.lerp(target.waterDeep, alpha);
    live.waterShallow.lerp(target.waterShallow, alpha);
    live.waterSky.lerp(target.waterSky, alpha);
    live.rainAmount += (target.rainAmount - live.rainAmount) * alpha;
    live.snowAmount += (target.snowAmount - live.snowAmount) * alpha;
    live.lanternStrength += (target.lanternStrength - live.lanternStrength) * alpha;
    live.mistOpacity += (target.mistOpacity - live.mistOpacity) * alpha;
    live.exposure += (target.exposure - live.exposure) * alpha;
    live.bloomThreshold += (target.bloomThreshold - live.bloomThreshold) * alpha;
    live.bloomStrength += (target.bloomStrength - live.bloomStrength) * alpha;
    live.bannerTint.lerp(target.bannerTint, alpha);

    // Push uniforms & renderer params
    skyMat.uniforms.uZenith.value.copy(live.zenith);
    skyMat.uniforms.uMid.value.copy(live.mid);
    skyMat.uniforms.uHorizon.value.copy(live.horizon);
    skyMat.uniforms.uSunDir.value.copy(live.sunDir);
    skyMat.uniforms.uSunColor.value.copy(live.sunColor);
    skyMat.uniforms.uSunStrength.value = live.sunStrength;

    (scene.fog as THREE.FogExp2).color.copy(live.fog);
    (scene.fog as THREE.FogExp2).density = live.fogDensity;

    keyLight.color.copy(live.keyColor);
    keyLight.intensity = live.keyIntensity;
    keyLight.position.copy(live.sunDir).multiplyScalar(32);
    keyLight.position.y = Math.max(14, keyLight.position.y);

    hemiLight.color.copy(live.hemiSky);
    hemiLight.groundColor.copy(live.hemiGround);
    hemiLight.intensity = live.hemiIntensity;

    rimLight.color.copy(live.rimColor);
    rimLight.intensity = live.rimIntensity;

    waterMat.uniforms.uDeepColor.value.copy(live.waterDeep);
    waterMat.uniforms.uShallowColor.value.copy(live.waterShallow);
    waterMat.uniforms.uSkyReflect.value.copy(live.waterSky);
    waterMat.uniforms.uRainIntensity.value = live.rainAmount;
    waterMat.uniforms.uLanternStrength.value = live.lanternStrength;
    waterMat.uniforms.uFogColor.value.copy(live.fog);
    waterMat.uniforms.uFogDensity.value = live.fogDensity;

    architecture.bannerMaterial.uniforms.uTint.value.copy(live.bannerTint);

    renderer.toneMappingExposure = live.exposure;
    bloomPass.threshold = live.bloomThreshold;
    bloomPass.strength = live.bloomStrength;
  }

  // 8. Audio & HUD
  const audio = new SongAudioEngine();

  function selectView(view: ViewMode, instant = false) {
    const prevExploded = explodeTarget > 0.5;
    currentView = view;
    explodeTarget = view === 'explode' ? 1 : 0;

    if (prevExploded !== (explodeTarget > 0.5)) {
      audio.playTimberCreak();
    }

    const preset = CAMERA_PRESETS[view];
    camTargetPos.copy(preset.pos);
    camTargetLook.copy(preset.target);

    if (view === 'detail') {
      // Position the Song ship right at the iconic mast-folding approach beneath the Rainbow Bridge!
      ship.setBoatZ(4.55);
    } else if (view === 'explode') {
      // Keep boat nicely framed under the arch so callout 06 points cleanly to the ship
      ship.setBoatZ(3.85);
    }

    if (instant) {
      camera.position.copy(preset.pos);
      controls.target.copy(preset.target);
      controls.update();
      camAnimActive = false;
      explodeProgress = explodeTarget;
    } else {
      camAnimActive = true;
    }

    hud.syncState(currentView, currentWeather, audio.isEnabled(), boatPassTimer > 0);
  }

  function selectWeather(weather: WeatherMode, instant = false) {
    currentWeather = weather;
    audio.setWeather(weather);
    if (instant) {
      lerpClimate(CLIMATES[weather], 1.0);
    }
    hud.syncState(currentView, currentWeather, audio.isEnabled(), boatPassTimer > 0);
  }

  function triggerBoatPass() {
    boatPassTimer = 8.5;
    forcePulse = 1.0;
    // Start ship cleanly just south of the bridge so the user watches the full mast-lowering glide under the arch!
    ship.setBoatZ(6.8);
    audio.playBoatPassChime();
    hud.syncState(currentView, currentWeather, audio.isEnabled(), true);
  }

  const hud = new SongHud(container, {
    onSelectView: (v) => selectView(v, false),
    onSelectWeather: (w) => selectWeather(w, false),
    onTriggerBoatPass: () => triggerBoatPass(),
    onToggleAudio: () => {
      audio.toggle();
      hud.syncState(currentView, currentWeather, audio.isEnabled(), boatPassTimer > 0);
    },
  });

  // Cancel scripted camera glide when user grabs OrbitControls directly
  controls.addEventListener('start', () => {
    camAnimActive = false;
    autoOrbit = false;
  });

  // Keyboard shortcuts: 1 Hero, 2 Detail, 3 Cycle Climate, 4 Explode, Space Boat Pass, M Audio
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key === '1') {
      selectView('hero', false);
    } else if (e.key === '2') {
      selectView('detail', false);
    } else if (e.key === '3') {
      const order: WeatherMode[] = ['rain', 'morning', 'snow'];
      const next = order[(order.indexOf(currentWeather) + 1) % order.length];
      selectWeather(next, false);
    } else if (e.key === '4') {
      selectView(currentView === 'explode' ? 'hero' : 'explode', false);
    } else if (e.code === 'Space') {
      e.preventDefault();
      triggerBoatPass();
    } else if (e.key === 'm' || e.key === 'M') {
      audio.toggle();
      hud.syncState(currentView, currentWeather, audio.isEnabled(), boatPassTimer > 0);
    }
  });

  // 9. Deterministic Simulation Step & Frame Render
  let fpsSmoothed = 60;
  let lastWallMs = performance.now();

  function stepSimulation(dt: number, instantClimate = false) {
    const safeDt = Math.max(0, Math.min(dt, 0.25));
    simTime += safeDt;

    // Interpolate climate smoothly
    lerpClimate(CLIMATES[currentWeather], instantClimate ? 1.0 : Math.min(1, safeDt * 3.8 + 0.02));

    // Interpolate explode progress smoothly
    if (!instantClimate) {
      explodeProgress += (explodeTarget - explodeProgress) * Math.min(1, safeDt * 4.5);
      if (Math.abs(explodeTarget - explodeProgress) < 0.002) explodeProgress = explodeTarget;
    }

    // Update Space boat-pass climax timer & golden force pulse
    if (boatPassTimer > 0) {
      boatPassTimer = Math.max(0, boatPassTimer - safeDt);
      forcePulse = Math.sin(Math.min(1, boatPassTimer / 8.5) * Math.PI);
      if (boatPassTimer === 0) {
        hud.syncState(currentView, currentWeather, audio.isEnabled(), false);
      }
    } else {
      forcePulse = Math.max(0, forcePulse - safeDt * 1.4);
    }

    // Smooth camera preset glide or gentle auto-orbit
    if (camAnimActive) {
      const k = Math.min(1, safeDt * 4.6);
      camera.position.lerp(camTargetPos, k);
      controls.target.lerp(camTargetLook, k);
      if (
        camera.position.distanceTo(camTargetPos) < 0.04 &&
        controls.target.distanceTo(camTargetLook) < 0.04
      ) {
        camera.position.copy(camTargetPos);
        controls.target.copy(camTargetLook);
        camAnimActive = false;
      }
    } else if (autoOrbit) {
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), safeDt * 0.14);
      camera.position.copy(controls.target).add(offset);
    }
    controls.update();

    // Update all assemblies deterministically
    const boatSpeedMult = boatPassTimer > 0 ? 2.15 : currentView === 'detail' ? 0.25 : 0.72;
    ship.update(simTime, safeDt, boatSpeedMult, live.lanternStrength);
    bridge.update(simTime, safeDt, explodeProgress, forcePulse, live.snowAmount, live.lanternStrength);
    architecture.update(simTime, explodeProgress, live.snowAmount, live.lanternStrength, 1.0 + live.rainAmount * 0.35);
    nature.update(simTime, safeDt, live.rainAmount, live.snowAmount, live.mistOpacity, live.fog);

    // Update sky & water shader time + boat position
    skyMat.uniforms.uTime.value = simTime;
    waterMat.uniforms.uTime.value = simTime;
    waterMat.uniforms.uBoatPos.value.set(0, 0, ship.getBoatZ());
    waterMat.uniforms.uPulseStrength.value = forcePulse;

    // Render via Chrome-Metal-safe EffectComposer
    composer.render();

    // Update 8 CAD callouts (strictly visible when explodeProgress >= 0.45)
    hud.updateCallouts(explodeProgress >= 0.45, camera, explodeProgress, ship.getBoatZ());
  }

  // 10. Deterministic Automation Hooks on window (REQUIRED)
  window.__setDioramaState = (opts: DioramaStateOptions) => {
    if (opts.weather) {
      selectWeather(opts.weather, true);
    }
    if (opts.view) {
      selectView(opts.view, true);
    }
    if (typeof opts.exploded === 'boolean') {
      explodeTarget = opts.exploded ? 1 : 0;
      explodeProgress = explodeTarget;
      if (opts.exploded && currentView !== 'explode') {
        currentView = 'explode';
      }
    }
    if (typeof opts.explodeProgress === 'number') {
      const clamped = Math.max(0, Math.min(1, opts.explodeProgress));
      explodeTarget = clamped;
      explodeProgress = clamped;
    }
    if (opts.boatPass) {
      boatPassTimer = 6.0;
      forcePulse = 0.85;
      ship.setBoatZ(4.55);
    }
    if (typeof opts.time === 'number') {
      simTime = opts.time;
    }
    if (typeof opts.autoOrbit === 'boolean') {
      autoOrbit = opts.autoOrbit;
    }
    hud.syncState(currentView, currentWeather, audio.isEnabled(), boatPassTimer > 0);
    stepSimulation(0, true);
  };

  window.__advanceSimulation = (dt: number) => {
    stepSimulation(dt, false);
  };

  window.__setCameraPose = (pos: [number, number, number], target: [number, number, number]) => {
    camAnimActive = false;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    controls.update();
    stepSimulation(0, true);
  };

  window.__getDioramaMetrics = (): DioramaMetrics => {
    const calloutStats = hud.measureCallouts();
    return {
      fps: Math.round(fpsSmoothed * 10) / 10,
      triangles: sceneTriangles,
      drawCalls: sceneDrawCalls,
      weather: currentWeather,
      view: currentView,
      exploded: explodeProgress > 0.5,
      explodeProgress: Math.round(explodeProgress * 1000) / 1000,
      calloutCount: calloutStats.calloutCount,
      calloutOverlaps: calloutStats.calloutOverlaps,
      calloutOutOfBounds: calloutStats.calloutOutOfBounds,
    };
  };

  // Resize handling
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
    stepSimulation(0, true);
  });

  // Initial deterministic hero frame
  lerpClimate(CLIMATES.rain, 1.0);
  ship.setBoatZ(5.85);
  stepSimulation(0, true);

  // Main requestAnimationFrame loop
  function animate(nowMs: number) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.1, Math.max(0.001, (nowMs - lastWallMs) / 1000));
    lastWallMs = nowMs;
    const instFps = 1 / dt;
    fpsSmoothed = fpsSmoothed * 0.92 + instFps * 0.08;
    stepSimulation(dt, false);
  }
  requestAnimationFrame(animate);
}

initApp();
