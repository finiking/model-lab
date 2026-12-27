import * as THREE from 'three';
import { CoastalAudioEngine } from './audio';
import { ExplorerController, ExplorerInput } from './explorer';
import {
  LivePaletteState,
  MASTER_PALETTES,
  createLivePaletteState,
  lerpLivePalette,
} from './palettes';
import {
  BEAM_FRAG,
  BEAM_VERT,
  EXPLORER_FRAG,
  EXPLORER_VERT,
  IMPASTO_STROKE_FRAG,
  IMPASTO_STROKE_VERT,
  UNDERPAINTING_FRAG,
  UNDERPAINTING_VERT,
} from './shaders';
import { StrokeBuildResult, buildAllBrushstrokes } from './strokeBuilder';
import { getZoneLabel } from './terrain';
import { WorldUnderpainting, buildWorldUnderpainting } from './worldMeshes';

export interface WorldTelemetry {
  zone: string;
  activeStrokes: number;
  totalStrokes: number;
  fps: number;
}

export class ImpastoWorld {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly uniforms: Record<string, THREE.IUniform>;
  private readonly strokes: StrokeBuildResult;
  private readonly underpainting: WorldUnderpainting;
  private readonly explorer: ExplorerController;
  private readonly audio = new CoastalAudioEngine();

  private readonly livePalette: LivePaletteState;
  private targetPaletteIdx = 0;
  private brushFactor = 1.0; // 0.3..1.0 controls thickness + active stroke density
  private splitX = 0.0;
  private targetSplitX = 0.0;

  private readonly input: ExplorerInput = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
    jumpQueued: false,
  };

  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private rafId = 0;
  private lastFrameTime = performance.now();
  private elapsed = 0;
  private fpsFrames = 0;
  private fpsAccum = 0;
  private currentFps = 60;
  private telemetryTimer = 0;
  private disposed = false;

  private readonly tmpBeamDir = new THREE.Vector3();
  private readonly onTelemetry?: (t: WorldTelemetry) => void;

  constructor(container: HTMLElement, onTelemetry?: (t: WorldTelemetry) => void) {
    this.container = container;
    this.onTelemetry = onTelemetry;

    // WebGL2 Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(62, width / Math.max(height, 1), 0.15, 420);

    // Initialize Palette State (Palette 1: Starry Cobalt Nocturne)
    this.livePalette = createLivePaletteState(MASTER_PALETTES[0]);

    const drawingSize = new THREE.Vector2();
    this.renderer.getDrawingBufferSize(drawingSize);

    // Shared World-Space Shader Uniforms
    this.uniforms = {
      uTime: { value: 0 },
      uBrushThickness: { value: 0.78 },
      uSplitX: { value: 0.0 },
      uResolution: { value: drawingSize },
      uPal: { value: this.livePalette.colors },
      uSunDir: { value: this.livePalette.sunDir },
      uSunColor: { value: this.livePalette.sunColor },
      uAmbientSky: { value: this.livePalette.ambientSky },
      uAmbientGround: { value: this.livePalette.ambientGround },
      uFogColor: { value: this.livePalette.fogColor },
      uFogDensity: { value: this.livePalette.fogDensity },
      uBeamOrigin: { value: new THREE.Vector3() },
      uBeamDir: { value: new THREE.Vector3(-0.7, -0.15, -0.7).normalize() },
      uBeamColor: { value: this.livePalette.beamColor },
      uBeamIntensity: { value: this.livePalette.beamIntensity },
      uLanternPos: { value: new THREE.Vector3() },
      uLanternColor: { value: this.livePalette.lanternColor },
      uLanternIntensity: { value: this.livePalette.lanternIntensity },
      uPlayerPos: { value: new THREE.Vector3() },
      uPlayerVel: { value: new THREE.Vector3() },
      uPlayerSpeed: { value: 0.0 },
      uWindStrength: { value: this.livePalette.windStrength },
      uSnowMix: { value: this.livePalette.snowMix },
      uHueJitter: { value: this.livePalette.hueJitter },
      uSkySwirlSpeed: { value: this.livePalette.skySwirlSpeed },
      uExposure: { value: this.livePalette.exposure },
    };

    // Custom GLSL Materials
    const strokeMat = new THREE.ShaderMaterial({
      vertexShader: IMPASTO_STROKE_VERT,
      fragmentShader: IMPASTO_STROKE_FRAG,
      uniforms: this.uniforms,
      side: THREE.DoubleSide,
      depthWrite: true,
      depthTest: true,
    });

    const underpaintingMat = new THREE.ShaderMaterial({
      vertexShader: UNDERPAINTING_VERT,
      fragmentShader: UNDERPAINTING_FRAG,
      uniforms: this.uniforms,
      side: THREE.FrontSide,
    });

    const beamMat = new THREE.ShaderMaterial({
      vertexShader: BEAM_VERT,
      fragmentShader: BEAM_FRAG,
      uniforms: this.uniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const explorerMat = new THREE.ShaderMaterial({
      vertexShader: EXPLORER_VERT,
      fragmentShader: EXPLORER_FRAG,
      uniforms: this.uniforms,
      side: THREE.FrontSide,
    });

    // Build World Underpainting + Landmarks + Volumetric Beam
    this.underpainting = buildWorldUnderpainting(underpaintingMat, beamMat);
    this.scene.add(this.underpainting.group);
    (this.uniforms.uBeamOrigin.value as THREE.Vector3).copy(this.underpainting.beamOrigin);

    // Build 128,400+ GPU-Instanced 3D Brushstroke Cards
    this.strokes = buildAllBrushstrokes(strokeMat);
    this.scene.add(this.strokes.worldMesh);
    this.underpainting.windmillHub.add(this.strokes.sailMesh);

    // Build Playable Third-Person Explorer + Wind-Billowing Cape + Glowing Hand Lantern
    this.explorer = new ExplorerController(explorerMat);
    this.scene.add(this.explorer.group);

    // Snap initial camera position immediately so frame 0 is framed cleanly
    this.explorer.update(0.016, 0, this.input, this.camera);
    this.camera.position.set(
      this.explorer.position.x - Math.sin(this.explorer.camYaw) * Math.cos(this.explorer.camPitch) * this.explorer.camDistance,
      this.explorer.position.y + 2.4 + Math.sin(this.explorer.camPitch) * this.explorer.camDistance,
      this.explorer.position.z - Math.cos(this.explorer.camYaw) * Math.cos(this.explorer.camPitch) * this.explorer.camDistance
    );
    this.camera.lookAt(
      this.explorer.position.x + Math.sin(this.explorer.camYaw) * 1.8,
      this.explorer.position.y + 3.05,
      this.explorer.position.z + Math.cos(this.explorer.camYaw) * 1.8
    );

    this.applyBrushFactor(this.brushFactor);
    this.bindEvents();
    this.emitTelemetry();
    this.loop();
  }

  getTotalStrokeCount(): number {
    return this.strokes.totalCount;
  }

  getActiveStrokeCount(): number {
    return this.strokes.worldGeometry.instanceCount + this.strokes.sailGeometry.instanceCount;
  }

  setPalette(index: number): void {
    const clamped = Math.max(0, Math.min(MASTER_PALETTES.length - 1, index));
    this.targetPaletteIdx = clamped;
    this.audio.playPaletteChime(clamped);
  }

  setBrushFactor(value: number): void {
    this.brushFactor = Math.max(0.25, Math.min(1.0, value));
    this.applyBrushFactor(this.brushFactor);
    this.emitTelemetry();
  }

  private applyBrushFactor(value: number): void {
    // Maps slider [0.25 .. 1.0] to smooth bristle relief/thickness AND active GPU stroke instance count
    this.uniforms.uBrushThickness.value = (value - 0.25) / 0.75;
    const densityFrac = 0.30 + ((value - 0.25) / 0.75) * 0.70;
    this.strokes.worldGeometry.instanceCount = Math.max(
      1000,
      Math.min(this.strokes.worldCount, Math.round(this.strokes.worldCount * densityFrac))
    );
    this.strokes.sailGeometry.instanceCount = Math.max(
      200,
      Math.min(this.strokes.sailCount, Math.round(this.strokes.sailCount * densityFrac))
    );
  }

  setSplitX(value: number, instant = false): void {
    this.targetSplitX = Math.max(0, Math.min(1, value));
    if (instant) {
      this.splitX = this.targetSplitX;
      this.uniforms.uSplitX.value = this.splitX;
    }
  }

  toggleAudio(): boolean {
    return this.audio.toggle();
  }

  private readonly handleResize = (): void => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / Math.max(height, 1);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.getDrawingBufferSize(this.uniforms.uResolution.value as THREE.Vector2);
  };

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.input.forward = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.input.backward = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.input.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.input.right = true;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.input.sprint = true;
        break;
      case 'Space':
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'BUTTON') {
          e.preventDefault();
          this.input.jumpQueued = true;
        }
        break;
      default:
        break;
    }
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.input.forward = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.input.backward = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.input.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.input.right = false;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.input.sprint = false;
        break;
      default:
        break;
    }
  };

  private readonly handleBlur = (): void => {
    this.input.forward = false;
    this.input.backward = false;
    this.input.left = false;
    this.input.right = false;
    this.input.sprint = false;
    this.dragging = false;
  };

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 && e.button !== 2) return;
    this.dragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.renderer.domElement.setPointerCapture(e.pointerId);
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.explorer.orbit(dx, dy);
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    if (!this.dragging) return;
    this.dragging = false;
    if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
      this.renderer.domElement.releasePointerCapture(e.pointerId);
    }
  };

  private readonly handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.explorer.zoom(e.deltaY);
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointercancel', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });
  }

  private emitTelemetry(): void {
    if (!this.onTelemetry) return;
    this.onTelemetry({
      zone: getZoneLabel(this.explorer.position.x, this.explorer.position.z),
      activeStrokes: this.getActiveStrokeCount(),
      totalStrokes: this.getTotalStrokeCount(),
      fps: this.currentFps,
    });
  }

  private readonly loop = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;
    this.elapsed += dt;

    // Smooth palette cross-fade
    const targetPalette = MASTER_PALETTES[this.targetPaletteIdx];
    lerpLivePalette(this.livePalette, targetPalette, 1 - Math.exp(-4.5 * dt));

    // Smooth split curtain animation
    this.splitX += (this.targetSplitX - this.splitX) * Math.min(1, dt * 16.0);
    if (Math.abs(this.targetSplitX - this.splitX) < 0.0008) {
      this.splitX = this.targetSplitX;
    }

    // Update Explorer Physics, Cape, Lantern & Camera
    this.explorer.update(dt, this.elapsed, this.input, this.camera, (sprint) => {
      this.audio.playFootstep(sprint);
    });

    // Rotate Windmill Sails (with 1,400 attached rotating brushstrokes!)
    this.underpainting.windmillHub.rotation.z -= dt * (0.42 + this.livePalette.windStrength * 0.24);

    // Sweep Volumetric Lighthouse Beam across churning waves & cliffside
    this.underpainting.beamPivot.rotation.y += dt * 0.36;
    const beamYaw = this.underpainting.beamPivot.rotation.y;
    // Beam cone points along +Z rotated downward by 0.16 rad in local space
    this.tmpBeamDir.set(Math.sin(beamYaw), -0.17, Math.cos(beamYaw)).normalize();
    (this.uniforms.uBeamDir.value as THREE.Vector3).copy(this.tmpBeamDir);

    // Sync Live Uniforms
    this.uniforms.uTime.value = this.elapsed;
    this.uniforms.uSplitX.value = this.splitX;
    this.uniforms.uFogDensity.value = this.livePalette.fogDensity;
    this.uniforms.uBeamIntensity.value = this.livePalette.beamIntensity;
    this.uniforms.uLanternIntensity.value = this.livePalette.lanternIntensity;
    this.uniforms.uWindStrength.value = this.livePalette.windStrength;
    this.uniforms.uSnowMix.value = this.livePalette.snowMix;
    this.uniforms.uHueJitter.value = this.livePalette.hueJitter;
    this.uniforms.uSkySwirlSpeed.value = this.livePalette.skySwirlSpeed;
    this.uniforms.uExposure.value = this.livePalette.exposure;

    (this.uniforms.uPlayerPos.value as THREE.Vector3).copy(this.explorer.position);
    (this.uniforms.uPlayerVel.value as THREE.Vector3).copy(this.explorer.velocity);
    this.uniforms.uPlayerSpeed.value = this.explorer.getSpeed();
    (this.uniforms.uLanternPos.value as THREE.Vector3).copy(this.explorer.lanternWorldPos);

    this.audio.update(this.elapsed, this.livePalette.windStrength);

    // Render Single-Pass World-Space Impasto Scene
    this.renderer.render(this.scene, this.camera);

    // Periodic Telemetry Update
    this.fpsFrames++;
    this.fpsAccum += dt;
    this.telemetryTimer += dt;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }
    if (this.telemetryTimer >= 0.25) {
      this.telemetryTimer = 0;
      this.emitTelemetry();
    }
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);

    const dom = this.renderer.domElement;
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointercancel', this.handlePointerUp);
    dom.removeEventListener('wheel', this.handleWheel);

    this.audio.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
