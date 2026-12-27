import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import type { DioramaMetrics, DioramaStateOptions, ViewMode, WeatherMode } from './types';
import { createOrbitalEnvironment, createStationTextures } from './textures';
import { AnamorphicCinemaShader } from './shaders';
import { buildNavigatorStation } from './station';
import { buildCosmicEnvironment } from './environment';
import { SpaceAudioEngine } from './audio';
import { StationHUDController } from './hud';

interface CameraPreset {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<ViewMode, CameraPreset> = {
  hero: {
    pos: new THREE.Vector3(23.5, 11.4, 29.8),
    target: new THREE.Vector3(-1.2, -0.4, 0.0),
  },
  detail: {
    pos: new THREE.Vector3(19.2, 3.6, 12.2),
    target: new THREE.Vector3(8.6, 0.15, 0.6),
  },
  explode: {
    pos: new THREE.Vector3(5.5, 18.0, 62.5),
    target: new THREE.Vector3(-1.4, -0.2, 0.0),
  },
};

const WEATHER_ORDER: WeatherMode[] = ['jupiter', 'earth', 'flare'];

function bootstrap(): void {
  const container = document.getElementById('canvas-wrap')!;
  const width = window.innerWidth || 1440;
  const height = window.innerHeight || 810;

  // =========================================================================
  // 1. RENDERER (Chrome Metal ANGLE Safe: PCFShadowMap, ACESFilmicToneMapping)
  // =========================================================================
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#04060b');

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 1200);
  camera.position.copy(CAMERA_PRESETS.hero.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 4.2;
  controls.maxDistance = 120;
  controls.target.copy(CAMERA_PRESETS.hero.target);
  controls.update();

  // =========================================================================
  // 2. PROCEDURAL PBR TEXTURES, ORBITAL PMREM ENVIRONMENTS & LIGHT RIG
  // =========================================================================
  const textures = createStationTextures(renderer);
  const envMaps: Record<WeatherMode, THREE.Texture> = {
    jupiter: createOrbitalEnvironment(renderer, 'jupiter'),
    earth: createOrbitalEnvironment(renderer, 'earth'),
    flare: createOrbitalEnvironment(renderer, 'flare'),
  };
  scene.environment = envMaps.jupiter;

  // Harsh Solar Directional Key Light (casts razor-sharp 2048 PCF shadows across rings & trusses)
  const sunLight = new THREE.DirectionalLight(0xfff5e4, 3.65);
  sunLight.position.set(34, 28, 32);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 6;
  sunLight.shadow.camera.far = 115;
  sunLight.shadow.camera.left = -25;
  sunLight.shadow.camera.right = 25;
  sunLight.shadow.camera.top = 22;
  sunLight.shadow.camera.bottom = -22;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.032;
  scene.add(sunLight);

  // Colored Planetary Bounce Fill Light (warm copper in Jupiter, icy azure in Earth, fiery orange in Flare)
  const bounceLight = new THREE.DirectionalLight(0xe87d38, 1.9);
  bounceLight.position.set(16, -24, -36);
  scene.add(bounceLight);

  // Crisp Cold Deep-Space Rim Backlight separating dark carbon & titanium trusses
  const rimLight = new THREE.DirectionalLight(0x74a8e8, 0.85);
  rimLight.position.set(-30, 14, -22);
  scene.add(rimLight);

  // Subtle orbital ambient floor so shadowed hull crevices stay readable
  const hemiLight = new THREE.HemisphereLight(0x9ab8dc, 0x5c341d, 0.36);
  scene.add(hemiLight);

  // Dynamic fiery-gold Jovian Ignition flash light
  const ignitionLight = new THREE.PointLight(0xff9c3b, 0.0, 260, 1.2);
  ignitionLight.position.set(-48, -10, -52);
  scene.add(ignitionLight);

  // =========================================================================
  // 3. BUILD 2.5 KM NAVIGATOR STATION + COSMIC ENVIRONMENT + ORBITAL TRAFFIC
  // =========================================================================
  const station = buildNavigatorStation(textures);
  scene.add(station.root);

  const cosmic = buildCosmicEnvironment();
  scene.add(cosmic.root);

  // =========================================================================
  // 4. CINEMA OPTICAL POST-PROCESSING (MSAA HalfFloat + Selective Bloom >= 0.94)
  // =========================================================================
  const renderTarget = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, renderTarget);

  let lastSceneTriangles = 0;
  let lastSceneDrawCalls = 0;
  const renderPass = new RenderPass(scene, camera);
  const origRender = renderPass.render.bind(renderPass);
  renderPass.render = (r, writeBuf, readBuf, deltaTime, maskActive) => {
    origRender(r, writeBuf, readBuf, deltaTime, maskActive);
    lastSceneTriangles = r.info.render.triangles;
    lastSceneDrawCalls = r.info.render.calls;
  };
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.32, // restrained strength: crisp selective glow with ZERO whiteout
    0.34,
    0.95 // strict high threshold >= 0.88 so sunlit ceramic hull & planets stay razor sharp
  );
  composer.addPass(bloomPass);

  const anamorphicPass = new ShaderPass(AnamorphicCinemaShader);
  anamorphicPass.uniforms.uResolution.value.set(width, height);
  composer.addPass(anamorphicPass);

  composer.addPass(new OutputPass());

  // =========================================================================
  // 5. SIMULATION STATE, CAMERA TRANSITIONS & AUDIO
  // =========================================================================
  const audio = new SpaceAudioEngine();

  let viewMode: ViewMode = 'hero';
  let weatherMode: WeatherMode = 'jupiter';
  let targetExplode = 0;
  let explodeProgress = 0;
  let ignitionActive = false;
  let ignitionTime = 0;
  let hudHidden = false;
  let simTime = 0;
  let autoOrbit = true;
  let manualPoseLocked = false;

  const camTargetPos = CAMERA_PRESETS.hero.pos.clone();
  const camTargetLook = CAMERA_PRESETS.hero.target.clone();
  let cameraTransitionAlpha = 1.0;

  let fpsSmoothed = 60;
  const aftWorldPos = new THREE.Vector3();

  // Pause gentle auto-orbit if user interacts directly with OrbitControls
  controls.addEventListener('start', () => {
    autoOrbit = false;
    cameraTransitionAlpha = 1.0;
    manualPoseLocked = true;
  });

  const applyAtmosphereLighting = (w: WeatherMode) => {
    scene.environment = envMaps[w];
    cosmic.setWeather(w);

    if (w === 'jupiter') {
      sunLight.color.set('#fff3dc');
      sunLight.intensity = 2.75;
      sunLight.position.set(34, 28, 32);

      bounceLight.color.set('#e87c36');
      bounceLight.intensity = 1.65;
      bounceLight.position.set(16, -24, -36);

      rimLight.color.set('#7aaee8');
      rimLight.intensity = 0.78;
      hemiLight.color.set('#9ab8dc');
      hemiLight.groundColor.set('#6e3b1c');
      hemiLight.intensity = 0.34;

      anamorphicPass.uniforms.uWarmBias.value = 0.35;
      renderer.toneMappingExposure = 1.04;
    } else if (w === 'earth') {
      sunLight.color.set('#eef6ff');
      sunLight.intensity = 2.70;
      sunLight.position.set(32, 26, 36);

      bounceLight.color.set('#3cb8ff');
      bounceLight.intensity = 1.75;
      bounceLight.position.set(0, -34, -22);

      rimLight.color.set('#96d2ff');
      rimLight.intensity = 0.85;
      hemiLight.color.set('#b4d8f8');
      hemiLight.groundColor.set('#1c4c78');
      hemiLight.intensity = 0.36;

      anamorphicPass.uniforms.uWarmBias.value = -0.55;
      renderer.toneMappingExposure = 1.04;
    } else {
      // Solar Helium-Flash Alert
      sunLight.color.set('#ff9b42');
      sunLight.intensity = 3.55;
      sunLight.position.set(-34, 16, -28);

      bounceLight.color.set('#e8451c');
      bounceLight.intensity = 1.75;
      bounceLight.position.set(-20, -18, -32);

      // Steel front fill so station details stay razor-crisp against the blazing solar flare
      rimLight.color.set('#98b4d8');
      rimLight.intensity = 1.45;
      rimLight.position.set(28, 16, 32);

      hemiLight.color.set('#ffd0a6');
      hemiLight.groundColor.set('#661c10');
      hemiLight.intensity = 0.36;

      anamorphicPass.uniforms.uWarmBias.value = 0.78;
      renderer.toneMappingExposure = 1.02;
    }
  };

  const setView = (v: ViewMode, snap = false) => {
    viewMode = v;
    targetExplode = v === 'explode' ? 1 : 0;
    manualPoseLocked = false;
    autoOrbit = v === 'hero';

    const preset = CAMERA_PRESETS[v];
    camTargetPos.copy(preset.pos);
    camTargetLook.copy(preset.target);

    if (snap) {
      camera.position.copy(preset.pos);
      controls.target.copy(preset.target);
      cameraTransitionAlpha = 1.0;
      controls.update();
    } else {
      cameraTransitionAlpha = 0.0;
    }
    syncHUD();
  };

  const setWeather = (w: WeatherMode) => {
    weatherMode = w;
    applyAtmosphereLighting(w);
    syncHUD();
  };

  const triggerIgnition = (fromHook = false) => {
    ignitionActive = true;
    ignitionTime = fromHook ? 0.25 : 0.05;
    audio.playIgnition();
    syncHUD();
  };

  const hud = new StationHUDController(station.callouts, {
    onSelectView: (v) => setView(v, false),
    onSelectWeather: (w) => setWeather(w),
    onCycleWeather: () => {
      const idx = WEATHER_ORDER.indexOf(weatherMode);
      setWeather(WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length]);
    },
    onIgnite: () => triggerIgnition(false),
    onToggleAudio: () => {
      audio.toggle();
      syncHUD();
    },
    onToggleHud: () => {
      hudHidden = !hudHidden;
      syncHUD();
    },
  });

  function syncHUD(): void {
    hud.syncState(viewMode, weatherMode, ignitionActive, audio.isEnabled(), hudHidden);
  }

  applyAtmosphereLighting(weatherMode);
  syncHUD();

  // =========================================================================
  // 6. DETERMINISTIC SIMULATION UPDATE & RENDER PASS
  // =========================================================================
  const updateSimulation = (dt: number) => {
    const safeDt = Math.max(0, Math.min(dt, 2.0));
    simTime += safeDt;

    // Smooth engineering explode interpolation
    if (Math.abs(explodeProgress - targetExplode) > 0.0005) {
      const rate = 1.0 - Math.exp(-safeDt * 4.5);
      explodeProgress = THREE.MathUtils.lerp(explodeProgress, targetExplode, rate);
      if (Math.abs(explodeProgress - targetExplode) < 0.001) {
        explodeProgress = targetExplode;
      }
    }

    // Apply smooth S-curve explode offsets across all 8 engineering modules
    const eEase = explodeProgress * explodeProgress * (3 - 2 * explodeProgress);
    for (const mod of Object.values(station.modules)) {
      mod.group.position
        .copy(mod.basePosition)
        .addScaledVector(mod.explodeOffset, eEase);
    }
    // Separate Port/Starboard Solar Wing clusters radially along ±Z during Explode
    station.solarPortGroup.position.z = -3.0 * eEase;
    station.solarStarboardGroup.position.z = 3.0 * eEase;
    station.explodeGuides.visible = eEase > 0.02;

    // Dual Counter-Rotating Gravity Centrifuge Rings (strict opposite angular momentum!)
    station.outerRingRotating.rotation.x = simTime * 0.085;
    station.innerRingRotating.rotation.x = -simTime * 0.145;

    // Animated Illuminated Radial Elevator Transit Pods along the 6 Outer Ring spokes
    for (const pod of station.elevatorPods) {
      const s = 0.5 + 0.5 * Math.sin(simTime * pod.speed + pod.phase);
      const smoothS = s * s * (3 - 2 * s);
      pod.mesh.position.y = THREE.MathUtils.lerp(pod.minRadius, pod.maxRadius, smoothS);
    }

    // Gentle solar-tracking pitch oscillation on the 8 Photovoltaic Wings
    for (let i = 0; i < station.solarPanels.length; i++) {
      const sign = i < 4 ? 1 : -1;
      station.solarPanels[i].rotation.z =
        sign * (0.14 + 0.09 * Math.sin(simTime * 0.18 + i * 0.35));
    }

    // Jovian Ignition cascade timer (`0 -> 11.5s`)
    let ignitionPulse = 0;
    if (ignitionActive) {
      ignitionTime += safeDt;
      if (ignitionTime > 11.5) {
        ignitionActive = false;
        ignitionTime = 0;
        syncHUD();
      } else {
        ignitionPulse =
          THREE.MathUtils.smoothstep(ignitionTime, 0.0, 1.0) *
          (1.0 - THREE.MathUtils.smoothstep(ignitionTime, 6.5, 10.5));
      }
    }

    // MOSS 550W Crimson Optical Core & Flare Alert Cadence
    const flareAlert = weatherMode === 'flare' ? 1.0 : 0.0;
    station.mossUniforms.uTime.value = simTime;
    station.mossUniforms.uAlert.value = flareAlert;
    station.mossUniforms.uIgnition.value = ignitionPulse;
    station.mossPointLight.intensity =
      2.0 + 0.75 * Math.sin(simTime * (2.2 + flareAlert * 4.0 + ignitionPulse * 5.0)) + ignitionPulse * 2.2;

    // Aft Fusion Propulsion Cluster overdrive Mach-diamond plumes
    const thrusterPower = 0.85 + ignitionPulse * 2.35 + flareAlert * 0.25;
    station.thrusterPlumeUniforms.uTime.value = simTime;
    station.thrusterPlumeUniforms.uPower.value = thrusterPower;

    const plumeStretch = 0.82 + ignitionPulse * 1.95;
    for (const plume of station.thrusterPlumes) {
      const baseX = plume.userData.baseX as number;
      const baseSY = plume.userData.baseScaleY as number;
      plume.scale.set(plumeStretch, baseSY * (1 + ignitionPulse * 0.35), baseSY * (1 + ignitionPulse * 0.35));
      plume.position.x = baseX - 2.6 * plumeStretch;
    }

    // Molten-Salt Thermal Radiator Fin Bank dynamic heat pulse
    const heatLoad = 1.0 + flareAlert * 1.05 + ignitionPulse * 0.95;
    const radWave = 0.92 + 0.12 * Math.sin(simTime * 1.65);
    station.radiatorUniforms.uTime.value = simTime;
    station.radiatorUniforms.uHeat.value = heatLoad;
    station.radiatorMaterial.emissiveIntensity = 1.02 * heatLoad * radWave;

    // Aviation & Emergency Crimson Strobe Rhythms
    const redPulse = Math.sin(simTime * 3.8) > 0.35 ? 1.0 : 0.12;
    const whitePulse = Math.sin(simTime * 3.8 + 1.5) > 0.55 ? 1.0 : 0.1;
    const amberPulse = 0.5 + 0.5 * Math.sin(simTime * 5.2);
    const emergPulse =
      flareAlert > 0.5 || ignitionPulse > 0.1
        ? Math.sin(simTime * 9.0) > 0 ? 1.0 : 0.12
        : 0.18;

    station.strobeMaterials.red.color.setRGB(1.0 * redPulse, 0.16 * redPulse, 0.1 * redPulse);
    station.strobeMaterials.white.color.setRGB(0.95 * whitePulse, 0.97 * whitePulse, 1.0 * whitePulse);
    station.strobeMaterials.amber.color.setRGB(1.0 * amberPulse, 0.68 * amberPulse, 0.22 * amberPulse);
    station.strobeMaterials.emergency.color.setRGB(1.4 * emergPulse, 0.14 * emergPulse, 0.08 * emergPulse);

    // Update Cosmic Backdrops, Planetary Shaders, Shuttles & Jovian Ignition Cascade
    station.aftNozzleAnchor.updateWorldMatrix(true, false);
    station.aftNozzleAnchor.getWorldPosition(aftWorldPos);

    cosmic.update(
      simTime,
      safeDt,
      weatherMode,
      ignitionTime,
      ignitionActive,
      camera,
      aftWorldPos
    );

    // Dynamic warm fiery-gold ignition bounce across the 2.5km hull (strictly ZERO whiteout!)
    const flash = cosmic.getIgnitionFlashIntensity();
    ignitionLight.position.set(-64, 14, -68);
    ignitionLight.intensity = flash * 32.0;
    bloomPass.strength = 0.32 + flash * 0.08 + flareAlert * 0.05;

    // Smooth camera preset interpolation & serene Hero orbital drift
    if (!manualPoseLocked && cameraTransitionAlpha < 1.0) {
      cameraTransitionAlpha = Math.min(1.0, cameraTransitionAlpha + safeDt * 1.45);
      const t = 1.0 - Math.pow(1.0 - cameraTransitionAlpha, 3);
      camera.position.lerp(camTargetPos, Math.min(1.0, t * 0.18 + safeDt * 2.5));
      controls.target.lerp(camTargetLook, Math.min(1.0, t * 0.18 + safeDt * 2.5));
    } else if (autoOrbit && viewMode === 'hero' && !manualPoseLocked && safeDt > 0) {
      // Gentle cinematic orbital drift around the megastructure
      const driftAngle = safeDt * 0.042;
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), driftAngle);
      camera.position.copy(controls.target).add(offset);
    }

    controls.update();

    // Update Anamorphic Cinema Post-Processing Shader
    anamorphicPass.uniforms.uTime.value = simTime;
    anamorphicPass.uniforms.uStreakIntensity.value =
      0.16 + flash * 0.20 + flareAlert * 0.08;
  };

  const renderFrame = () => {
    composer.render();
    hud.updateCallouts(
      camera,
      explodeProgress,
      renderer.domElement.clientWidth || window.innerWidth,
      renderer.domElement.clientHeight || window.innerHeight
    );
  };

  // =========================================================================
  // 7. EXACT DETERMINISTIC AUTOMATION HOOKS ON `window`
  // =========================================================================
  window.__setDioramaState = (opts: DioramaStateOptions) => {
    if (opts.weather !== undefined) {
      setWeather(opts.weather);
    }
    if (opts.view !== undefined) {
      setView(opts.view, true);
    }
    if (opts.exploded !== undefined) {
      targetExplode = opts.exploded ? 1 : 0;
      explodeProgress = targetExplode;
      if (opts.exploded && opts.view === undefined) {
        viewMode = 'explode';
      }
    }
    if (opts.explodeProgress !== undefined) {
      const clamped = THREE.MathUtils.clamp(opts.explodeProgress, 0, 1);
      targetExplode = clamped;
      explodeProgress = clamped;
    }
    if (opts.autoOrbit !== undefined) {
      autoOrbit = opts.autoOrbit;
    }
    if (opts.hudHidden !== undefined) {
      hudHidden = opts.hudHidden;
    }
    if (opts.ignite !== undefined) {
      if (opts.ignite) {
        if (!ignitionActive) {
          ignitionActive = true;
          ignitionTime = 0.25;
        }
      } else {
        ignitionActive = false;
        ignitionTime = 0;
      }
    }
    if (opts.time !== undefined) {
      simTime = opts.time;
    }

    syncHUD();
    updateSimulation(0);
    renderFrame();
  };

  window.__advanceSimulation = (dt: number) => {
    // Sub-step large dt values smoothly so animation curves remain clean
    const total = Math.max(0, dt);
    const steps = Math.max(1, Math.ceil(total / 0.1));
    const stepDt = total / steps;
    for (let i = 0; i < steps; i++) {
      updateSimulation(stepDt);
    }
    renderFrame();
  };

  window.__setCameraPose = (
    pos: [number, number, number],
    target: [number, number, number]
  ) => {
    autoOrbit = false;
    manualPoseLocked = true;
    cameraTransitionAlpha = 1.0;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    controls.update();
    renderFrame();
  };

  window.__getDioramaMetrics = (): DioramaMetrics => {
    const cMetrics = hud.getCalloutMetrics();
    return {
      fps: Math.round(fpsSmoothed),
      triangles: lastSceneTriangles,
      drawCalls: lastSceneDrawCalls,
      weather: weatherMode,
      view: viewMode,
      exploded: explodeProgress > 0.5,
      explodeProgress: Number(explodeProgress.toFixed(3)),
      calloutCount: cMetrics.calloutCount,
      calloutOverlaps: cMetrics.calloutOverlaps,
      calloutOutOfBounds: cMetrics.calloutOutOfBounds,
    };
  };

  // Responsive viewport resize
  window.addEventListener('resize', () => {
    const nw = window.innerWidth || 1440;
    const nh = window.innerHeight || 810;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh);
    composer.setSize(nw, nh);
    bloomPass.resolution.set(nw, nh);
    anamorphicPass.uniforms.uResolution.value.set(nw, nh);
    renderFrame();
  });

  // Main requestAnimationFrame loop
  let lastNow = performance.now();
  const tick = (now: number) => {
    requestAnimationFrame(tick);
    const dt = Math.min((now - lastNow) / 1000, 0.05);
    lastNow = now;
    if (dt > 0.0001) {
      const instFps = 1 / dt;
      fpsSmoothed = fpsSmoothed * 0.9 + Math.min(instFps, 120) * 0.1;
    }
    updateSimulation(dt);
    renderFrame();
  };

  updateSimulation(0);
  renderFrame();
  requestAnimationFrame(tick);
}

bootstrap();
