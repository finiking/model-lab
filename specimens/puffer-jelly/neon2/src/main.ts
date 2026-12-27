import './styles.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PufferAudio } from './audio';
import { PufferCreature } from './pufferCreature';
import { StudioProps } from './props';
import { PufferSimulation } from './simulation';
import { createStudio } from './studio';
import { COLOURWAYS, InteractionAction, StudyMetrics, StudyStatePatch } from './types';
import { bindSpecimenUI } from './ui';

const DEFAULT_CAM_POS = new THREE.Vector3(0.45, 2.08, 6.25);
const DEFAULT_CAM_TARGET = new THREE.Vector3(0.18, 0.92, 0.0);

function bootstrap(): void {
  const canvas = document.getElementById('studio-canvas') as HTMLCanvasElement;

  // 1. WebGL2 Renderer (Chrome Metal safe — PCFShadowMap, no transmission+MSAA bugs)
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // 2. Scene & Macro Photography Camera
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf4f1ea);

  const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.copy(DEFAULT_CAM_POS);

  // 3. Studio Cyclorama, Procedural PMREM Softbox IBL, & Dynamic Contact Shadow/Caustic
  const studio = createStudio(renderer);
  scene.environment = studio.envTexture;
  scene.add(studio.group);

  // 4. Hero Creature, Props & Audio
  const audio = new PufferAudio();
  const creature = new PufferCreature(COLOURWAYS.amber);
  const props = new StudioProps();
  scene.add(creature.root);
  scene.add(props.group);

  // 5. Smooth Camera OrbitControls
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.minDistance = 3.2;
  controls.maxDistance = 11.5;
  controls.minPolarAngle = 0.22;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.target.copy(DEFAULT_CAM_TARGET);
  controls.update();

  // 6. Simulation & Editorial UI
  let uiSync: ((fps: number) => void) | null = null;
  const sim = new PufferSimulation(creature, props, studio, audio, () => {
    uiSync?.(smoothedFps);
  });

  const resetCamera = () => {
    camera.position.copy(DEFAULT_CAM_POS);
    controls.target.copy(DEFAULT_CAM_TARGET);
    controls.update();
  };

  const ui = bindSpecimenUI(sim, creature, audio, resetCamera);
  uiSync = ui.syncFromSim;

  // 7. Pointer Interaction: Click to Poke, Drag to Grab/Lift/Toss, Drag Studio to Orbit
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const dragPlane = new THREE.Plane();
  const dragHit = new THREE.Vector3();
  const grabOffset = new THREE.Vector3();
  const localHitDir = new THREE.Vector3();

  let pointerDownOnPuffer = false;
  let pointerIdActive = -1;
  let downClientX = 0;
  let downClientY = 0;
  let hasStartedDrag = false;
  let savedHitLocal = new THREE.Vector3(0, 0.25, 0.96).normalize();

  const updatePointerNdc = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
  };

  const raycastPuffer = (): THREE.Intersection | null => {
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObject(creature.raycastProxy, false);
    return hits.length > 0 ? hits[0] : null;
  };

  canvas.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.button !== 0) return;
    audio.unlockFromGesture();
    updatePointerNdc(e);
    const hit = raycastPuffer();
    if (!hit) return;

    pointerDownOnPuffer = true;
    pointerIdActive = e.pointerId;
    downClientX = e.clientX;
    downClientY = e.clientY;
    hasStartedDrag = false;
    controls.enabled = false;
    canvas.setPointerCapture(e.pointerId);

    // Compute local hit direction for localized poke dent wave
    localHitDir.copy(hit.point);
    creature.root.worldToLocal(localHitDir).normalize();
    savedHitLocal.copy(localHitDir);

    // Prepare camera-facing studio drag plane passing through puffer center
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), sim.pos);
    if (raycaster.ray.intersectPlane(dragPlane, dragHit)) {
      grabOffset.copy(sim.pos).sub(dragHit);
    } else {
      grabOffset.set(0, 0, 0);
    }
  });

  canvas.addEventListener('pointermove', (e: PointerEvent) => {
    updatePointerNdc(e);

    if (pointerDownOnPuffer && e.pointerId === pointerIdActive) {
      const moveDist = Math.hypot(e.clientX - downClientX, e.clientY - downClientY);
      if (!hasStartedDrag && moveDist > 7) {
        hasStartedDrag = true;
        canvas.classList.add('is-grabbing');
        sim.beginGrab(sim.pos);
      }
      if (hasStartedDrag) {
        raycaster.setFromCamera(pointerNdc, camera);
        if (raycaster.ray.intersectPlane(dragPlane, dragHit)) {
          dragHit.add(grabOffset);
          sim.moveGrab(dragHit);
        }
      }
      return;
    }

    // Hover cursor feedback
    const hit = raycastPuffer();
    canvas.classList.toggle('is-hover-puffer', hit !== null);
  });

  const finishPointer = (e: PointerEvent) => {
    if (!pointerDownOnPuffer || e.pointerId !== pointerIdActive) return;
    pointerDownOnPuffer = false;
    pointerIdActive = -1;
    controls.enabled = true;
    canvas.classList.remove('is-grabbing');
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture already released
    }

    if (hasStartedDrag) {
      sim.releaseGrab();
    } else {
      // Quick click/tap -> juicy Poke & Puff!
      sim.triggerPoke(savedHitLocal);
      ui.flashAction('poke');
    }
  };

  canvas.addEventListener('pointerup', finishPointer);
  canvas.addEventListener('pointercancel', finishPointer);

  // 8. Responsive Resize Handling
  window.addEventListener('resize', () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  });

  // 9. Frame Loop + FPS Telemetry
  let smoothedFps = 60;
  let lastFrameMs = performance.now();
  let telemetryAccum = 0;

  const renderSingleFrame = () => {
    controls.update();
    renderer.render(scene, camera);
  };

  const animate = (nowMs: number) => {
    requestAnimationFrame(animate);
    const rawDt = Math.max(0.0001, (nowMs - lastFrameMs) / 1000);
    lastFrameMs = nowMs;

    const instFps = Math.min(120, 1 / rawDt);
    smoothedFps = smoothedFps * 0.9 + instFps * 0.1;

    sim.step(Math.min(rawDt, 0.05), false);
    renderSingleFrame();

    telemetryAccum += rawDt;
    if (telemetryAccum >= 0.08) {
      telemetryAccum = 0;
      ui.syncFromSim(smoothedFps);
    }
  };

  // Initial synchronous render
  sim.syncVisuals(0);
  renderSingleFrame();
  requestAnimationFrame(animate);

  // 10. Deterministic QA Hooks on window (REQUIRED)
  window.__setStudyState = (opts: StudyStatePatch) => {
    if (!opts || typeof opts !== 'object') return;
    if (opts.colourway && COLOURWAYS[opts.colourway]) {
      sim.setColourway(opts.colourway);
    }
    if (typeof opts.elasticity === 'number' && Number.isFinite(opts.elasticity)) {
      sim.setElasticity(opts.elasticity);
    }
    if (typeof opts.halfSpeed === 'boolean') {
      sim.halfSpeed = opts.halfSpeed;
    }
    if (typeof opts.showMesh === 'boolean') {
      sim.setShowMesh(opts.showMesh);
    }
    if (typeof opts.paused === 'boolean') {
      sim.paused = opts.paused;
    }
    if (typeof opts.time === 'number' && Number.isFinite(opts.time)) {
      sim.simTime = opts.time;
    }
    if (typeof opts.inflation === 'number' && Number.isFinite(opts.inflation)) {
      sim.setInflationImmediate(opts.inflation);
    }
    sim.syncVisuals(0);
    ui.syncFromSim(smoothedFps);
    renderSingleFrame();
  };

  window.__triggerInteraction = (action: InteractionAction) => {
    sim.triggerInteraction(action);
    sim.syncVisuals(0);
    ui.syncFromSim(smoothedFps);
    renderSingleFrame();
  };

  window.__advanceSimulation = (dt: number) => {
    if (typeof dt === 'number' && Number.isFinite(dt) && dt > 0) {
      sim.step(dt, true);
    } else {
      sim.syncVisuals(0);
    }
    ui.syncFromSim(smoothedFps);
    renderSingleFrame();
  };

  window.__getStudyMetrics = (): StudyMetrics => {
    const info = renderer.info.render;
    return {
      fps: Math.round(smoothedFps),
      triangles: info.triangles,
      drawCalls: info.calls,
      colourway: sim.colourway,
      inflationPct: Math.round(Math.max(0, Math.min(1, sim.inflation)) * 100),
      elasticity: Number(sim.elasticity.toFixed(2)),
      squashPct: Math.round(Math.abs(sim.squash) * 100),
      showMesh: sim.showMesh,
    };
  };
}

bootstrap();
