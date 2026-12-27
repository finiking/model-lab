import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  CAMERA_PRESETS,
  DioramaMetrics,
  DioramaStateOptions,
  ViewMode,
  WeatherMode,
} from './types';
import { createAllTextures } from './textures';
import { buildCliffAndGorge } from './cliffAndGorge';
import { buildXuankongTemple } from './templeGeometry';
import { buildStressFlow } from './stressFlow';
import { CanyonSoundscape } from './audio';
import { MuseumHud } from './ui';

declare global {
  interface Window {
    __setDioramaState: (opts: DioramaStateOptions) => void;
    __advanceSimulation: (dt: number) => void;
    __setCameraPose: (pos: [number, number, number], target: [number, number, number]) => void;
    __getDioramaMetrics: () => DioramaMetrics;
  }
}

function createCanyonEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#1d2430');

  const topLight = new THREE.Mesh(
    new THREE.SphereGeometry(8, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#d8a675', side: THREE.BackSide })
  );
  envScene.add(topLight);

  const warmPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 6),
    new THREE.MeshBasicMaterial({ color: '#c48349', side: THREE.DoubleSide })
  );
  warmPanel.position.set(-5, 3, 5);
  warmPanel.lookAt(0, 0, 0);
  envScene.add(warmPanel);

  const coolPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 6),
    new THREE.MeshBasicMaterial({ color: '#587294', side: THREE.DoubleSide })
  );
  coolPanel.position.set(5, 4, -4);
  coolPanel.lookAt(0, 0, 0);
  envScene.add(coolPanel);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

function createSkyDome(): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
} {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color('#1c2740') },
      uMid: { value: new THREE.Color('#474354') },
      uHorizon: { value: new THREE.Color('#a46a42') },
      uSunDir: { value: new THREE.Vector3(-0.62, 0.24, -0.74).normalize() },
      uSunColor: { value: new THREE.Color('#d48c4a') },
      uSunStrength: { value: 0.42 },
      uStars: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunStrength;
      uniform float uStars;
      uniform float uTime;

      float hash31(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        float upper = smoothstep(0.46, 0.88, h);
        float midT = smoothstep(0.32, 0.62, h);
        vec3 col = mix(uHorizon, uMid, midT);
        col = mix(col, uZenith, upper);

        // Soft warm mountain sunset / moon halo (strictly capped below bloom threshold!)
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        float halo = pow(max(sunDot, 1e-5), 7.0) * uSunStrength * 0.55;
        float core = pow(max(sunDot, 1e-5), 48.0) * uSunStrength * 0.45;
        col += uSunColor * (halo + core);

        // Crisp pinpoint stars in Night mode above the canyon rim (smooth radial disc, zero blocky squares)
        if (uStars > 0.01 && d.y > 0.04) {
          vec3 scaled = d * 155.0;
          vec3 grid = floor(scaled);
          vec3 cell = fract(scaled) - 0.5;
          float s = hash31(grid);
          float dist = length(cell);
          float pinpoint = 1.0 - smoothstep(0.06, 0.22, dist);
          float twinkle = 0.72 + 0.28 * sin(uTime * 1.8 + s * 60.0);
          float starMask = smoothstep(0.992, 0.999, s) * pinpoint * smoothstep(0.04, 0.32, d.y) * uStars * twinkle;
          col += vec3(0.75, 0.84, 0.96) * starMask * 0.72;
        }

        // Strict luminance cap (< 0.80) so sky NEVER triggers bloom whiteout
        gl_FragColor = vec4(min(col, vec3(0.78)), 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(92, 32, 24), material);
  return { mesh, material };
}

function main(): void {
  const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#242733', 0.0115);
  scene.environment = createCanyonEnvironment(renderer);
  scene.environmentIntensity = 0.45;

  const camera = new THREE.PerspectiveCamera(
    CAMERA_PRESETS.hero.fov ?? 38,
    window.innerWidth / window.innerHeight,
    0.15,
    180
  );
  camera.position.set(...CAMERA_PRESETS.hero.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(...CAMERA_PRESETS.hero.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.minDistance = 5.5;
  controls.maxDistance = 42.0;
  controls.maxPolarAngle = Math.PI * 0.51;
  controls.minPolarAngle = 0.14;
  controls.update();

  // =========================================================================
  // SKY DOME & 3-CLIMATE LIGHTING RIG
  // =========================================================================
  const sky = createSkyDome();
  scene.add(sky.mesh);

  const hemiLight = new THREE.HemisphereLight('#8ca5c7', '#4a382b', 0.92);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#ffb266', 2.75);
  sunLight.position.set(-16, 14, 15);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 56;
  sunLight.shadow.camera.left = -15;
  sunLight.shadow.camera.right = 15;
  sunLight.shadow.camera.top = 22;
  sunLight.shadow.camera.bottom = -4;
  sunLight.shadow.bias = -0.00055;
  sunLight.shadow.normalBias = 0.035;
  scene.add(sunLight);

  // Warm canyon rim/bounce fill light sculpting cliff strata & cantilevered underside
  const fillLight = new THREE.DirectionalLight('#c98652', 0.62);
  fillLight.position.set(14, 7, 12);
  scene.add(fillLight);

  // Subtle under-deck uplight revealing the 27 rock-embedded cantilevers & slender stilts
  const gorgeBounceLight = new THREE.PointLight('#d48e54', 1.35, 22, 1.4);
  gorgeBounceLight.position.set(0.5, 2.8, 5.2);
  scene.add(gorgeBounceLight);

  // =========================================================================
  // BUILD PROCEDURAL TEXTURES, CLIFF & GORGE, TEMPLE, AND STRESS FLOW
  // =========================================================================
  const textures = createAllTextures();
  const cliffAndGorge = buildCliffAndGorge(textures);
  scene.add(cliffAndGorge.root);

  const temple = buildXuankongTemple(cliffAndGorge.beamSpecs, textures);
  scene.add(temple.root);

  const stressFlowVis = buildStressFlow(cliffAndGorge.beamSpecs, temple.stiltSpecs);
  scene.add(stressFlowVis.root);

  // =========================================================================
  // MSAA HALF-FLOAT COMPOSER + SELECTIVE BLOOM (ZERO WHITEOUT!)
  // =========================================================================
  const rt = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, rt);
  const renderPass = new RenderPass(scene, camera);
  let lastSceneTriangles = 0;
  let lastSceneDrawCalls = 0;
  const origRenderPass = renderPass.render.bind(renderPass);
  renderPass.render = (r, writeBuffer, readBuffer, deltaTime, maskActive) => {
    origRenderPass(r, writeBuffer, readBuffer, deltaTime, maskActive);
    lastSceneTriangles = r.info.render.triangles;
    lastSceneDrawCalls = r.info.render.calls;
  };
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.26, // subtle warm lantern glow strength
    0.45, // radius
    0.92  // strict high threshold >= 0.90 so snow/sky/cliff NEVER bloom!
  );
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  // =========================================================================
  // STATE, AUDIO & HUD
  // =========================================================================
  let currentView: ViewMode = 'hero';
  let currentWeather: WeatherMode = 'dusk';
  let exploded = false;
  let targetExplode = 0.0;
  let explodeProgress = 0.0;
  let stressFlow = false;
  let autoOrbit = false;
  let simTime = 0.0;

  let cameraLerpActive = false;
  const targetCamPos = new THREE.Vector3(...CAMERA_PRESETS.hero.pos);
  const targetCamLook = new THREE.Vector3(...CAMERA_PRESETS.hero.target);
  let targetFov = CAMERA_PRESETS.hero.fov ?? 38;

  const soundscape = new CanyonSoundscape();

  const applyWeatherVisuals = (w: WeatherMode) => {
    if (w === 'dusk') {
      sky.material.uniforms.uZenith.value.set('#1b2742');
      sky.material.uniforms.uMid.value.set('#4c4456');
      sky.material.uniforms.uHorizon.value.set('#a86c43');
      sky.material.uniforms.uSunDir.value.set(-0.62, 0.24, -0.74).normalize();
      sky.material.uniforms.uSunColor.value.set('#d98d48');
      sky.material.uniforms.uSunStrength.value = 0.44;
      sky.material.uniforms.uStars.value = 0.0;

      (scene.fog as THREE.FogExp2).color.set('#2b2936');
      (scene.fog as THREE.FogExp2).density = 0.011;

      sunLight.color.set('#ffb870');
      sunLight.intensity = 3.1;
      sunLight.position.set(-14, 13.0, 18);
      hemiLight.color.set('#9ab4d6');
      hemiLight.groundColor.set('#664c38');
      hemiLight.intensity = 1.15;
      fillLight.color.set('#da9960');
      fillLight.intensity = 0.85;
      gorgeBounceLight.color.set('#dc985c');
      gorgeBounceLight.intensity = 1.65;

      renderer.toneMappingExposure = 1.04;
      bloomPass.strength = 0.26;
      bloomPass.threshold = 0.92;
      scene.environmentIntensity = 0.46;
    } else if (w === 'snow') {
      // Crisp overcast Hengshan winter snow — strictly zero whiteout!
      sky.material.uniforms.uZenith.value.set('#42566e');
      sky.material.uniforms.uMid.value.set('#6b7f96');
      sky.material.uniforms.uHorizon.value.set('#8a9bb0');
      sky.material.uniforms.uSunDir.value.set(-0.45, 0.58, 0.68).normalize();
      sky.material.uniforms.uSunColor.value.set('#b4c6d9');
      sky.material.uniforms.uSunStrength.value = 0.16;
      sky.material.uniforms.uStars.value = 0.0;

      (scene.fog as THREE.FogExp2).color.set('#62758a');
      (scene.fog as THREE.FogExp2).density = 0.0135;

      sunLight.color.set('#d4e4f4');
      sunLight.intensity = 1.9;
      sunLight.position.set(-12, 19, 14);
      hemiLight.color.set('#a8bfd8');
      hemiLight.groundColor.set('#4c5866');
      hemiLight.intensity = 1.02;
      fillLight.color.set('#8ca8c7');
      fillLight.intensity = 0.52;
      gorgeBounceLight.color.set('#9ab4cf');
      gorgeBounceLight.intensity = 0.95;

      renderer.toneMappingExposure = 0.95;
      bloomPass.strength = 0.20;
      bloomPass.threshold = 0.95;
      scene.environmentIntensity = 0.36;
    } else {
      // Dramatic Lantern Gorge Night (山岚夜灯)
      sky.material.uniforms.uZenith.value.set('#080d1a');
      sky.material.uniforms.uMid.value.set('#111d34');
      sky.material.uniforms.uHorizon.value.set('#1f314f');
      sky.material.uniforms.uSunDir.value.set(0.45, 0.42, -0.78).normalize();
      sky.material.uniforms.uSunColor.value.set('#5e82b5');
      sky.material.uniforms.uSunStrength.value = 0.28;
      sky.material.uniforms.uStars.value = 1.0;

      (scene.fog as THREE.FogExp2).color.set('#0e1728');
      (scene.fog as THREE.FogExp2).density = 0.013;

      sunLight.color.set('#7398cf');
      sunLight.intensity = 1.05;
      sunLight.position.set(13, 18, 12);
      hemiLight.color.set('#334c75');
      hemiLight.groundColor.set('#1c181a');
      hemiLight.intensity = 0.52;
      fillLight.color.set('#446494');
      fillLight.intensity = 0.35;
      gorgeBounceLight.color.set('#d47634');
      gorgeBounceLight.intensity = 1.85;

      renderer.toneMappingExposure = 1.08;
      bloomPass.strength = 0.38;
      bloomPass.threshold = 0.90;
      scene.environmentIntensity = 0.24;
    }
  };

  const setView = (view: ViewMode, snap = false) => {
    currentView = view;
    if (view === 'explode') {
      exploded = true;
      targetExplode = 1.0;
      if (snap) explodeProgress = 1.0;
      soundscape.triggerTimberResonance();
    } else {
      exploded = false;
      targetExplode = 0.0;
      if (snap) explodeProgress = 0.0;
    }

    const preset = CAMERA_PRESETS[view];
    targetCamPos.set(...preset.pos);
    targetCamLook.set(...preset.target);
    targetFov = preset.fov ?? 38;

    if (snap) {
      camera.position.copy(targetCamPos);
      controls.target.copy(targetCamLook);
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
      controls.update();
      cameraLerpActive = false;
    } else {
      cameraLerpActive = true;
    }
    hud.syncState(currentView, currentWeather, explodeProgress, stressFlow, soundscape.isEnabled());
  };

  const setWeather = (w: WeatherMode) => {
    currentWeather = w;
    applyWeatherVisuals(w);
    soundscape.setWeather(w);
    hud.syncState(currentView, currentWeather, explodeProgress, stressFlow, soundscape.isEnabled());
  };

  const toggleStressFlow = () => {
    stressFlow = !stressFlow;
    hud.syncState(currentView, currentWeather, explodeProgress, stressFlow, soundscape.isEnabled());
  };

  const toggleAudio = () => {
    soundscape.toggle();
    hud.syncState(currentView, currentWeather, explodeProgress, stressFlow, soundscape.isEnabled());
  };

  const hud = new MuseumHud({
    onSelectView: (v) => setView(v, false),
    onSelectWeather: (w) => setWeather(w),
    onToggleStressFlow: () => toggleStressFlow(),
    onToggleAudio: () => toggleAudio(),
  });

  // Stop smooth camera glide if user grabs mouse to orbit manually
  controls.addEventListener('start', () => {
    cameraLerpActive = false;
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === 'Digit1') {
      setView('hero');
    } else if (e.code === 'Digit2') {
      setView('detail');
    } else if (e.code === 'Digit3') {
      const order: WeatherMode[] = ['dusk', 'snow', 'night'];
      const next = order[(order.indexOf(currentWeather) + 1) % order.length];
      setWeather(next);
    } else if (e.code === 'Digit4') {
      setView(currentView === 'explode' ? 'hero' : 'explode');
    } else if (e.code === 'Space') {
      e.preventDefault();
      toggleStressFlow();
    } else if (e.code === 'KeyM') {
      toggleAudio();
    }
  });

  // Resize handler
  const onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  // =========================================================================
  // SIMULATION STEP & RENDER LOOP
  // =========================================================================
  let fpsAvg = 60;
  let lastFrameTs = performance.now();

  const stepAndRender = (dt: number) => {
    simTime += dt;

    // Smoothly approach targetExplode during interactive playback
    if (dt > 0) {
      const diff = targetExplode - explodeProgress;
      if (Math.abs(diff) > 0.0005) {
        explodeProgress += diff * Math.min(1, dt * 4.2);
      } else {
        explodeProgress = targetExplode;
      }
    }

    if (cameraLerpActive && dt > 0) {
      const k = Math.min(1, dt * 4.6);
      camera.position.lerp(targetCamPos, k);
      controls.target.lerp(targetCamLook, k);
      camera.fov += (targetFov - camera.fov) * k;
      camera.updateProjectionMatrix();
      if (
        camera.position.distanceTo(targetCamPos) < 0.03 &&
        controls.target.distanceTo(targetCamLook) < 0.03
      ) {
        cameraLerpActive = false;
      }
    }

    if (autoOrbit && dt > 0 && !cameraLerpActive) {
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.14);
      camera.position.copy(controls.target).add(offset);
    }

    controls.update();

    sky.material.uniforms.uTime.value = simTime;
    cliffAndGorge.update(simTime, dt, currentWeather, explodeProgress, stressFlow);
    temple.update(simTime, dt, currentWeather, explodeProgress);
    stressFlowVis.update(simTime, explodeProgress, stressFlow);

    hud.syncState(currentView, currentWeather, explodeProgress, stressFlow, soundscape.isEnabled());
    composer.render();
    hud.updateCallouts(camera, explodeProgress);
  };

  // Initial Hero Dusk setup
  applyWeatherVisuals('dusk');
  setView('hero', true);
  stepAndRender(0);

  // =========================================================================
  // DETERMINISTIC AUTOMATION HOOKS ON WINDOW
  // =========================================================================
  window.__setDioramaState = (opts: DioramaStateOptions) => {
    if (opts.weather !== undefined) {
      currentWeather = opts.weather;
      applyWeatherVisuals(currentWeather);
    }
    if (opts.view !== undefined) {
      setView(opts.view, true);
    }
    if (opts.exploded !== undefined) {
      exploded = opts.exploded;
      targetExplode = exploded ? 1.0 : 0.0;
      explodeProgress = targetExplode;
      if (exploded && currentView !== 'explode') {
        currentView = 'explode';
      }
    }
    if (opts.explodeProgress !== undefined) {
      explodeProgress = Math.max(0, Math.min(1, opts.explodeProgress));
      targetExplode = explodeProgress;
      exploded = explodeProgress > 0.5;
    }
    if (opts.stressFlow !== undefined) {
      stressFlow = opts.stressFlow;
    }
    if (opts.time !== undefined) {
      simTime = opts.time;
    }
    if (opts.autoOrbit !== undefined) {
      autoOrbit = opts.autoOrbit;
    }
    stepAndRender(0);
  };

  window.__advanceSimulation = (dt: number) => {
    stepAndRender(dt);
  };

  window.__setCameraPose = (pos: [number, number, number], target: [number, number, number]) => {
    cameraLerpActive = false;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    controls.update();
    stepAndRender(0);
  };

  window.__getDioramaMetrics = (): DioramaMetrics => {
    const cm = hud.getCalloutMetrics();
    return {
      fps: Math.round(fpsAvg),
      triangles: lastSceneTriangles,
      drawCalls: lastSceneDrawCalls,
      weather: currentWeather,
      view: currentView,
      exploded,
      explodeProgress: Number(explodeProgress.toFixed(3)),
      calloutCount: cm.calloutCount,
      calloutOverlaps: cm.calloutOverlaps,
      calloutOutOfBounds: cm.calloutOutOfBounds,
    };
  };

  // Continuous RAF loop
  const animate = (now: number) => {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTs) / 1000));
    lastFrameTs = now;
    fpsAvg = fpsAvg * 0.92 + (1 / dt) * 0.08;
    stepAndRender(dt);
  };
  requestAnimationFrame(animate);
}

main();
