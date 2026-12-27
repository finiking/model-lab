import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { CameraViewId } from './types';

export interface CameraPreset {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  driftAmp: THREE.Vector3;
  driftFreq: number;
}

/**
 * 4 Pure Cinema Camera Views (NO Explode, NO CAD overlays):
 *  - hero:     Grand sweeping 3/4 establishing shot of the 1,047-ship wedge carving parallel wakes toward distant Sol
 *  - flagship: Monumental low-angle close-up beside Lead Flagship Leviathan, showcasing floating magnetic rings & bow shock
 *  - vanguard: Forward perspective past mirror-chrome advance Droplet probes looking back at the looming 1,000-ship armada
 *  - wake:     High-altitude telescopic dark-forest view of a thousand parallel wakes slicing across the cosmic dust cloud
 */
export const CAMERA_PRESETS: Record<CameraViewId, CameraPreset> = {
  hero: {
    pos: new THREE.Vector3(260, 114, 415),
    target: new THREE.Vector3(-28, -6, -45),
    fov: 46,
    driftAmp: new THREE.Vector3(9.5, 4.2, 6.0),
    driftFreq: 0.075,
  },
  flagship: {
    pos: new THREE.Vector3(-78, -14, -108),
    target: new THREE.Vector3(3, 1, -18),
    fov: 43,
    driftAmp: new THREE.Vector3(3.2, 1.8, 2.8),
    driftFreq: 0.095,
  },
  vanguard: {
    pos: new THREE.Vector3(12.8, -2.6, -241.5),
    target: new THREE.Vector3(-1.5, 0.8, -45),
    fov: 46,
    driftAmp: new THREE.Vector3(1.1, 0.5, 0.85),
    driftFreq: 0.11,
  },
  wake: {
    pos: new THREE.Vector3(195, 645, 470),
    target: new THREE.Vector3(0, 0, 155),
    fov: 46,
    driftAmp: new THREE.Vector3(14.0, 6.0, 10.0),
    driftFreq: 0.06,
  },
};

export interface CameraController {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  setView: (view: CameraViewId, immediate?: boolean) => void;
  setPose: (pos: [number, number, number], target: [number, number, number]) => void;
  setAutoOrbit: (enabled: boolean) => void;
  update: (dt: number, simTime: number) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

export function createCameraController(domElement: HTMLElement): CameraController {
  const aspect = Math.max(window.innerWidth, 1) / Math.max(window.innerHeight, 1);
  const camera = new THREE.PerspectiveCamera(46, aspect, 0.6, 8500);

  const controls = new OrbitControls(camera, domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.85;
  controls.panSpeed = 0.65;
  controls.minDistance = 8;
  controls.maxDistance = 1650;

  let currentView: CameraViewId = 'hero';
  let autoDriftEnabled = true;
  let userInteracted = false;
  let customPoseLocked = false;

  // Smooth transition state
  let transitioning = false;
  let transitionProgress = 1;
  const transitionDuration = 1.25;
  const startPos = new THREE.Vector3();
  const startTarget = new THREE.Vector3();
  let startFov = 46;
  const desiredPos = new THREE.Vector3();
  const desiredTarget = new THREE.Vector3();
  let desiredFov = 46;

  // Base anchor for subtle zero-drift relative orbit
  const basePos = CAMERA_PRESETS.hero.pos.clone();
  const baseTarget = CAMERA_PRESETS.hero.target.clone();
  const tmpPos = new THREE.Vector3();

  // Initialize cleanly to Hero establishing view
  camera.position.copy(CAMERA_PRESETS.hero.pos);
  controls.target.copy(CAMERA_PRESETS.hero.target);
  camera.fov = CAMERA_PRESETS.hero.fov;
  camera.updateProjectionMatrix();
  controls.update();

  const onControlStart = () => {
    userInteracted = true;
    transitioning = false;
    customPoseLocked = false;
  };
  controls.addEventListener('start', onControlStart);

  const setView = (view: CameraViewId, immediate = false) => {
    currentView = view;
    const preset = CAMERA_PRESETS[view];
    basePos.copy(preset.pos);
    baseTarget.copy(preset.target);
    desiredPos.copy(preset.pos);
    desiredTarget.copy(preset.target);
    desiredFov = preset.fov;
    userInteracted = false;
    customPoseLocked = false;

    if (immediate) {
      transitioning = false;
      transitionProgress = 1;
      camera.position.copy(preset.pos);
      controls.target.copy(preset.target);
      camera.fov = preset.fov;
      camera.updateProjectionMatrix();
      controls.update();
    } else {
      startPos.copy(camera.position);
      startTarget.copy(controls.target);
      startFov = camera.fov;
      transitionProgress = 0;
      transitioning = true;
    }
  };

  const setPose = (pos: [number, number, number], target: [number, number, number]) => {
    transitioning = false;
    userInteracted = true;
    customPoseLocked = true;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    camera.updateProjectionMatrix();
    controls.update();
  };

  const setAutoOrbit = (enabled: boolean) => {
    autoDriftEnabled = enabled;
    if (enabled) {
      userInteracted = false;
      customPoseLocked = false;
    }
  };

  const update = (dt: number, simTime: number) => {
    const preset = CAMERA_PRESETS[currentView];

    if (transitioning) {
      transitionProgress = Math.min(1, transitionProgress + dt / transitionDuration);
      // Cubic smooth ease-in-out
      const t = transitionProgress;
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      camera.position.lerpVectors(startPos, desiredPos, ease);
      controls.target.lerpVectors(startTarget, desiredTarget, ease);
      camera.fov = THREE.MathUtils.lerp(startFov, desiredFov, ease);
      camera.updateProjectionMatrix();

      if (transitionProgress >= 1) {
        transitioning = false;
      }
      controls.update();
      return;
    }

    if (autoDriftEnabled && !userInteracted && !customPoseLocked) {
      // Serene ultra-slow cinematic cosmic drift around preset vantage
      const w = simTime * preset.driftFreq;
      tmpPos.set(
        basePos.x + Math.sin(w) * preset.driftAmp.x,
        basePos.y + Math.sin(w * 0.73 + 1.1) * preset.driftAmp.y,
        basePos.z + Math.cos(w * 0.62) * preset.driftAmp.z,
      );
      camera.position.lerp(tmpPos, Math.min(1, dt * 3.0 + 0.08));
      controls.target.lerp(baseTarget, Math.min(1, dt * 3.0 + 0.08));
    }

    controls.update();
  };

  const resize = (width: number, height: number) => {
    camera.aspect = Math.max(width, 1) / Math.max(height, 1);
    camera.updateProjectionMatrix();
  };

  const dispose = () => {
    controls.removeEventListener('start', onControlStart);
    controls.dispose();
  };

  return {
    camera,
    controls,
    setView,
    setPose,
    setAutoOrbit,
    update,
    resize,
    dispose,
  };
}
