import './styles.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { COLOURWAYS, ColourwayId } from './palettes';
import { createStudioRig } from './studio';
import { createPufferSpecimen } from './pufferMesh';
import { createBubbleSystem, createClamProp } from './effects';
import { createPufferPhysics } from './physics';
import { createPufferAudio } from './audio';
import { createEditorialUI } from './ui';

interface StudyStateOpts {
  colourway?: ColourwayId;
  inflation?: number;
  elasticity?: number;
  halfSpeed?: boolean;
  showMesh?: boolean;
  paused?: boolean;
  time?: number;
}

interface StudyMetrics {
  fps: number;
  triangles: number;
  drawCalls: number;
  colourway: ColourwayId;
  inflationPct: number;
  elasticity: number;
  squashPct: number;
  showMesh: boolean;
}

declare global {
  interface Window {
    __setStudyState: (opts: StudyStateOpts) => void;
    __triggerInteraction: (action: 'poke' | 'deflate' | 'bounce' | 'feed') => void;
    __advanceSimulation: (dt: number) => void;
    __getStudyMetrics: () => StudyMetrics;
  }
}

function bootstrap() {
  const host = document.getElementById('canvas-host') as HTMLElement;

  // WebGLRenderer — strictly Chrome Metal safe (native MSAA + PCFShadowMap, zero transmission composer bugs)
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  // Calibrated macro-studio telephoto lens: frames BOTH calm (0%) and full 2.5x spiked crystal sphere (100%) cleanly!
  const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 100);
  const DEFAULT_CAM_POS = new THREE.Vector3(-1.65, 2.55, 7.65);
  const DEFAULT_CAM_TARGET = new THREE.Vector3(0.22, 1.08, 0.0);
  camera.position.copy(DEFAULT_CAM_POS);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.minDistance = 3.2;
  controls.maxDistance = 12.0;
  controls.minPolarAngle = 0.18;
  controls.maxPolarAngle = Math.PI * 0.478; // stays cleanly above warm cream studio tabletop
  controls.target.copy(DEFAULT_CAM_TARGET);
  controls.update();

  // Studio Cyclorama, HDR Softbox PMREM, Lighting, Contact Shadow + Jelly Caustic
  const studio = createStudioRig(scene, renderer);

  // Hero Specimen, Micro-Bubbles & Pastel Clam
  let activeColourway: ColourwayId = 'amber';
  const specimen = createPufferSpecimen(COLOURWAYS[activeColourway]);
  scene.add(specimen.root);

  const bubbles = createBubbleSystem(scene, 130);
  const clam = createClamProp(scene);
  const audio = createPufferAudio();

  let halfSpeed = false;
  let showMesh = false;
  let paused = false;

  // Declared ahead for physics sync callback
  let ui!: ReturnType<typeof createEditorialUI>;

  const physics = createPufferPhysics(specimen, bubbles, clam, {
    onPoke: (inf) => {
      audio.playPokeGulp(inf);
    },
    onInflateGulp: () => {
      // Handled via poke or explicit trigger
    },
    onDeflateStart: () => {
      audio.playDeflateFizz();
    },
    onBounce: (speed, inf, el) => {
      audio.playBounceBoing(speed, inf, el);
    },
    onClamLand: () => {
      audio.playClamClink();
    },
    onClamCrunch: () => {
      audio.playClamCrunch();
    },
    onInflationSync: (inf) => {
      if (ui) ui.syncInflation(inf);
    },
  });

  const setColourway = (id: ColourwayId) => {
    if (!COLOURWAYS[id]) return;
    activeColourway = id;
    specimen.applyPalette(COLOURWAYS[id]);
    ui.syncColourway(id);
  };

  const triggerAction = (action: 'poke' | 'deflate' | 'bounce' | 'feed', fromUserGesture = false) => {
    if (fromUserGesture) audio.unlock();
    ui.pulseAction(action);
    if (action === 'poke') {
      physics.poke();
    } else if (action === 'deflate') {
      physics.triggerDeflate();
    } else if (action === 'bounce') {
      physics.triggerTossBounce();
      audio.playPokeGulp(0.95);
    } else if (action === 'feed') {
      physics.triggerFeedClam();
    }
  };

  // Unlock WebAudio strictly on real trusted user gestures (0 autoplay warnings in automated/headless runs!)
  const unlockOnTrustedGesture = (e: Event) => {
    if (e.isTrusted) audio.unlock();
  };
  window.addEventListener('pointerdown', unlockOnTrustedGesture, { capture: true, passive: true });
  window.addEventListener('keydown', unlockOnTrustedGesture, { capture: true, passive: true });

  ui = createEditorialUI({
    onSelectColourway: (id) => {
      setColourway(id);
    },
    onInflationInput: (val01) => {
      physics.setInflationDirect(val01, false);
    },
    onElasticityInput: (val01) => {
      physics.setElasticity(val01);
    },
    onAction: (action) => triggerAction(action, false),
    onToggleHalfSpeed: () => {
      halfSpeed = !halfSpeed;
      ui.syncPlayback({ halfSpeed, showMesh, sound: audio.enabled, paused });
    },
    onToggleShowMesh: () => {
      showMesh = !showMesh;
      specimen.setShowMesh(showMesh);
      ui.syncPlayback({ halfSpeed, showMesh, sound: audio.enabled, paused });
    },
    onToggleSound: () => {
      audio.setEnabled(!audio.enabled);
      ui.syncPlayback({ halfSpeed, showMesh, sound: audio.enabled, paused });
    },
    onTogglePause: () => {
      paused = !paused;
      ui.syncPlayback({ halfSpeed, showMesh, sound: audio.enabled, paused });
    },
    onReset: () => {
      halfSpeed = false;
      showMesh = false;
      paused = false;
      specimen.setShowMesh(false);
      physics.reset();
      setColourway('amber');
      ui.syncElasticity(physics.elasticity);
      ui.syncInflation(0);
      ui.syncPlayback({ halfSpeed, showMesh, sound: audio.enabled, paused });
      camera.position.copy(DEFAULT_CAM_POS);
      controls.target.copy(DEFAULT_CAM_TARGET);
      controls.update();
    },
  });

  setColourway('amber');
  ui.syncInflation(0);
  ui.syncElasticity(physics.elasticity);
  ui.syncPlayback({ halfSpeed, showMesh, sound: audio.enabled, paused });

  // ── Direct 3D Interaction: Poke vs Grab/Lift/Toss vs Orbit Studio ──
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const dragPlane = new THREE.Plane();
  const dragTarget = new THREE.Vector3();
  const hitLocalDir = new THREE.Vector3();
  const prevGrabWorld = new THREE.Vector3();
  const throwVelSmoothed = new THREE.Vector3();
  const camDirTmp = new THREE.Vector3();

  let pointerDownOnPuffer = false;
  let pointerMovedPx = 0;
  let pointerDownTime = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let lastMoveTime = 0;
  let grabbedActive = false;

  const updatePointerNdc = (e: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  };

  renderer.domElement.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.button !== 0) return;
    if (e.isTrusted) audio.unlock();
    updatePointerNdc(e);
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObject(specimen.bodyMesh, false);

    if (hits.length > 0) {
      pointerDownOnPuffer = true;
      grabbedActive = false;
      pointerMovedPx = 0;
      pointerDownTime = performance.now();
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      lastMoveTime = pointerDownTime;

      // Record exact local unit direction of poke
      hitLocalDir.copy(hits[0].point);
      specimen.root.worldToLocal(hitLocalDir);
      if (hitLocalDir.lengthSq() > 1e-5) hitLocalDir.normalize();

      // Setup camera-facing drag plane passing through puffer center
      camera.getWorldDirection(camDirTmp).negate();
      dragPlane.setFromNormalAndCoplanarPoint(camDirTmp, physics.pos);
      prevGrabWorld.copy(physics.pos);
      throwVelSmoothed.set(0, 0, 0);

      controls.enabled = false;
      renderer.domElement.setPointerCapture(e.pointerId);
    }
  });

  renderer.domElement.addEventListener('pointermove', (e: PointerEvent) => {
    updatePointerNdc(e);

    if (!pointerDownOnPuffer) {
      // Hover affordance cursor over puffer
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(specimen.bodyMesh, false);
      host.classList.toggle('is-hover-puffer', hits.length > 0);
      return;
    }

    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    pointerMovedPx += Math.hypot(dx, dy);
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;

    const now = performance.now();
    const dt = Math.max(0.004, (now - lastMoveTime) / 1000);
    lastMoveTime = now;

    if (!grabbedActive && (pointerMovedPx > 7 || now - pointerDownTime > 210)) {
      grabbedActive = true;
      physics.beginGrab();
      host.classList.add('is-grabbing');
    }

    if (grabbedActive) {
      raycaster.setFromCamera(pointerNdc, camera);
      if (raycaster.ray.intersectPlane(dragPlane, dragTarget)) {
        // Lift slightly above pointer ray so fingers/cursor don't obscure the cute face
        dragTarget.y = Math.max(specimen.getBottomExtent(physics.inflation, 0) + 0.15, dragTarget.y);
        const instVx = (dragTarget.x - prevGrabWorld.x) / dt;
        const instVy = (dragTarget.y - prevGrabWorld.y) / dt;
        const instVz = (dragTarget.z - prevGrabWorld.z) / dt;
        throwVelSmoothed.lerp(new THREE.Vector3(instVx, instVy, instVz), 0.42);
        prevGrabWorld.copy(dragTarget);
        physics.moveGrab(dragTarget, dt);
      }
    }
  });

  const endPointer = (e: PointerEvent) => {
    if (!pointerDownOnPuffer) return;
    pointerDownOnPuffer = false;
    controls.enabled = true;
    host.classList.remove('is-grabbing');

    if (renderer.domElement.hasPointerCapture(e.pointerId)) {
      renderer.domElement.releasePointerCapture(e.pointerId);
    }

    if (grabbedActive) {
      grabbedActive = false;
      physics.releaseGrab(throwVelSmoothed);
    } else {
      // Short click/tap -> Poke & Puff right where user clicked!
      ui.pulseAction('poke');
      physics.poke(hitLocalDir);
    }
  };

  renderer.domElement.addEventListener('pointerup', endPointer);
  renderer.domElement.addEventListener('pointercancel', endPointer);

  // Keyboard shortcuts
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === 'Digit1') {
      triggerAction('poke');
    } else if (e.code === 'Digit2') {
      triggerAction('deflate');
    } else if (e.code === 'Digit3') {
      triggerAction('bounce');
    } else if (e.code === 'Digit4' || e.code === 'Space') {
      e.preventDefault();
      triggerAction('feed');
    } else if (e.code === 'KeyM') {
      audio.setEnabled(!audio.enabled);
      ui.syncPlayback({ halfSpeed, showMesh, sound: audio.enabled, paused });
    } else if (e.code === 'KeyR') {
      physics.reset();
      ui.syncInflation(0);
    }
  });

  // Resize handling
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });

  // Optical 5 cm scale rule helper (1 world unit = 2 cm -> 5 cm = 2.5 world units)
  const scaleLeftPt = new THREE.Vector3();
  const scaleRightPt = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const updateOpticalScaleBar = () => {
    camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    scaleLeftPt.copy(controls.target).addScaledVector(camRight, -1.25).project(camera);
    scaleRightPt.copy(controls.target).addScaledVector(camRight, 1.25).project(camera);
    const px = Math.abs(scaleRightPt.x - scaleLeftPt.x) * 0.5 * window.innerWidth;
    ui.updateScaleBarPx(px);
  };

  // Render helper shared by RAF loop and deterministic QA hooks
  let smoothedFps = 60;
  let lastFrameMs = performance.now();
  let lastTelMs = 0;

  const renderSingleFrame = () => {
    const bottomY = specimen.getBottomExtent(physics.inflation, physics.squash);
    const heightAboveTable = Math.max(0, physics.pos.y - bottomY);
    const footprint = specimen.getFootprintRadius(physics.inflation, physics.squash);

    studio.updateCaustic(
      physics.pos.x,
      physics.pos.z,
      heightAboveTable,
      footprint,
      Math.max(0, Math.min(1, physics.inflation)),
      physics.squash,
      COLOURWAYS[activeColourway],
      physics.time
    );

    controls.update();
    renderer.render(scene, camera);
    updateOpticalScaleBar();
  };

  const animate = (nowMs: number) => {
    requestAnimationFrame(animate);
    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;

    const instFps = 1 / rawDt;
    smoothedFps = smoothedFps * 0.9 + Math.min(120, instFps) * 0.1;

    if (!paused) {
      const simDt = halfSpeed ? rawDt * 0.5 : rawDt;
      physics.step(simDt);
    }

    renderSingleFrame();

    if (nowMs - lastTelMs > 85) {
      lastTelMs = nowMs;
      ui.updateTelemetry(
        smoothedFps,
        Math.min(100, Math.max(0, physics.inflation * 100)),
        specimen.spinesErect,
        specimen.totalSpines
      );
    }
  };

  // ── Deterministic QA Hooks (REQUIRED) ──
  window.__setStudyState = (opts: StudyStateOpts) => {
    if (opts.colourway && COLOURWAYS[opts.colourway]) {
      setColourway(opts.colourway);
    }
    if (typeof opts.elasticity === 'number' && Number.isFinite(opts.elasticity)) {
      const el = opts.elasticity > 1 ? opts.elasticity / 100 : opts.elasticity;
      physics.setElasticity(el);
      ui.syncElasticity(physics.elasticity);
    }
    if (typeof opts.inflation === 'number' && Number.isFinite(opts.inflation)) {
      const inf = opts.inflation > 1 ? opts.inflation / 100 : opts.inflation;
      physics.setInflationDirect(inf, true);
      ui.syncInflation(inf);
    }
    if (typeof opts.halfSpeed === 'boolean') {
      halfSpeed = opts.halfSpeed;
    }
    if (typeof opts.showMesh === 'boolean') {
      showMesh = opts.showMesh;
      specimen.setShowMesh(showMesh);
    }
    if (typeof opts.paused === 'boolean') {
      paused = opts.paused;
    }
    if (typeof opts.time === 'number' && Number.isFinite(opts.time) && opts.time > 0) {
      const targetAdvance = Math.min(opts.time, 5.0);
      const stepChunk = 1 / 60;
      let rem = targetAdvance;
      while (rem > 1e-4) {
        const dt = Math.min(stepChunk, rem);
        physics.step(dt);
        rem -= dt;
      }
    }

    ui.syncPlayback({ halfSpeed, showMesh, sound: audio.enabled, paused });
    ui.updateTelemetry(
      smoothedFps,
      Math.min(100, Math.max(0, physics.inflation * 100)),
      specimen.spinesErect,
      specimen.totalSpines
    );
    renderSingleFrame();
  };

  window.__triggerInteraction = (action: 'poke' | 'deflate' | 'bounce' | 'feed') => {
    triggerAction(action);
    ui.updateTelemetry(
      smoothedFps,
      Math.min(100, Math.max(0, physics.inflation * 100)),
      specimen.spinesErect,
      specimen.totalSpines
    );
    renderSingleFrame();
  };

  window.__advanceSimulation = (dt: number) => {
    const total = Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 10));
    const chunk = 1 / 60;
    let rem = total;
    while (rem > 1e-5) {
      const stepDt = Math.min(chunk, rem);
      physics.step(stepDt);
      rem -= stepDt;
    }
    if (total === 0) {
      physics.step(0);
    }
    ui.syncInflation(physics.targetInflation);
    ui.updateTelemetry(
      smoothedFps,
      Math.min(100, Math.max(0, physics.inflation * 100)),
      specimen.spinesErect,
      specimen.totalSpines
    );
    renderSingleFrame();
  };

  window.__getStudyMetrics = (): StudyMetrics => ({
    fps: Math.round(smoothedFps),
    triangles: renderer.info.render.triangles,
    drawCalls: renderer.info.render.calls,
    colourway: activeColourway,
    inflationPct: Math.round(Math.max(0, Math.min(100, physics.inflation * 100))),
    elasticity: Math.round(physics.elasticity * 100) / 100,
    squashPct: Math.round(Math.abs(physics.squash) * 100),
    showMesh,
  });

  // Initial synchronous render & launch animation loop
  renderSingleFrame();
  requestAnimationFrame(animate);
}

bootstrap();
