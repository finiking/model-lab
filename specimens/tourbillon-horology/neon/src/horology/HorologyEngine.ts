import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { HorologyAudioEngine } from './audio';
import { createHorologyEnvironments, HorologyEnvironments } from './environment';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import { ProjectedCallout, TelemetrySnapshot, TimeScaleMode } from './types';
import { createWatchAssembly, WatchAssembly } from './watchAssembly';

export interface EngineCallbacks {
  onTelemetry: (telemetry: TelemetrySnapshot) => void;
  onCallouts: (callouts: ProjectedCallout[], opacity: number) => void;
}

const CAMERA_ASSEMBLED_POS = new THREE.Vector3(3.8, 6.8, 7.1);
const CAMERA_ASSEMBLED_TARGET = new THREE.Vector3(0, 0.08, 0.22);

const CAMERA_EXPLODED_POS = new THREE.Vector3(9.8, 3.3, 12.8);
const CAMERA_EXPLODED_TARGET = new THREE.Vector3(0.15, 0.05, 0.0);

const CAMERA_MACRO_TOURBILLON_POS = new THREE.Vector3(1.4, 3.1, 4.3);
const CAMERA_MACRO_TOURBILLON_TARGET = new THREE.Vector3(0, 0.0, 1.42);

export class HorologyEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;

  private textures: ProceduralTexturePack;
  private environments: HorologyEnvironments;
  private watch: WatchAssembly;
  private audio: HorologyAudioEngine;

  // Lighting rig
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private bottomLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private lumePointLight: THREE.PointLight;
  private bgDay = new THREE.Color('#0c0f15');
  private bgNight = new THREE.Color('#020409');
  private stageGrid: THREE.Mesh;

  // Interactive & animation state
  private exploded = false;
  private explodeProgress = 0;
  private nocturnal = false;
  private nocturnalBlend = 0;
  private timeScale: TimeScaleMode = 1;
  private powerReserveHours = 56.4;
  private windingVelocity = 0;
  private windingPulse = 0;
  private simTime = 0;
  private hoveredCalloutId: string | null = null;
  private hoveredPartLabel: string | null = null;

  // Camera smooth interpolation
  private camLerpActive = false;
  private camTargetPos = CAMERA_ASSEMBLED_POS.clone();
  private camTargetLook = CAMERA_ASSEMBLED_TARGET.clone();

  // Pointer & Raycaster
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2(-99, -99);
  private isHoveringCrown = false;
  private activeEnvIsNight = false;

  // Loop management
  private rafId = 0;
  private lastNow = 0;
  private lastUiSync = 0;
  private disposed = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    // 1. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = false;
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Environments
    this.scene = new THREE.Scene();
    this.scene.background = this.bgDay.clone();
    this.scene.fog = new THREE.FogExp2('#0c0f15', 0.024);

    this.textures = createProceduralTextures();
    this.environments = createHorologyEnvironments(this.renderer);
    this.scene.environment = this.environments.daylightEnv;
    this.scene.environmentIntensity = 1.15;

    // 3. Camera & OrbitControls
    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    this.camera.position.copy(CAMERA_ASSEMBLED_POS);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_ASSEMBLED_TARGET);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = true;
    this.controls.minDistance = 2.6;
    this.controls.maxDistance = 26.0;
    this.controls.rotateSpeed = 0.85;
    this.controls.zoomSpeed = 0.95;
    this.controls.addEventListener('start', () => {
      this.camLerpActive = false;
    });
    this.controls.update();

    // 4. Studio Lighting Rig
    this.hemiLight = new THREE.HemisphereLight('#dce6f8', '#1b202b', 0.55);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fff2e0', 2.4);
    this.keyLight.position.set(7, 13, 8);
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight('#bcd6ff', 1.35);
    this.fillLight.position.set(-10, 6, 5);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight('#ffcf9e', 1.6);
    this.rimLight.position.set(-3, 7, -11);
    this.scene.add(this.rimLight);

    this.bottomLight = new THREE.DirectionalLight('#8ca4cf', 0.7);
    this.bottomLight.position.set(2, -10, 3);
    this.scene.add(this.bottomLight);

    // Subtle Super-LumiNova ambient aura light centered on dial in Nocturnal mode
    this.lumePointLight = new THREE.PointLight('#22f5d0', 0.0, 9.5, 1.8);
    this.lumePointLight.position.set(0, 1.4, 0.4);
    this.scene.add(this.lumePointLight);

    // Subtle obsidian watchmaker atelier floor reflection halo far below watch
    const floorGeo = new THREE.RingGeometry(4.2, 12.5, 96);
    const floorMat = new THREE.MeshBasicMaterial({
      color: '#1b2230',
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
    });
    this.stageGrid = new THREE.Mesh(floorGeo, floorMat);
    this.stageGrid.rotation.x = -Math.PI / 2;
    this.stageGrid.position.y = -5.2;
    this.scene.add(this.stageGrid);

    // 5. Post-Processing Pipeline (RenderPass -> Selective UnrealBloomPass -> OutputPass)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.18, 0.45, 0.88);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // 6. Build the 61-Part Tri-Axial Tourbillon Watch Assembly & Audio Engine
    this.watch = createWatchAssembly(this.textures);
    this.scene.add(this.watch.root);
    this.audio = new HorologyAudioEngine();

    // 7. DOM Event Listeners
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);

    // 8. Kick off RAF
    this.lastNow = performance.now();
    this.tick(this.lastNow);
  }

  // === PUBLIC INTERACTIVE CONTROLS ===

  public setAssembledView(): void {
    this.exploded = false;
    this.nocturnal = false;
    this.flyCameraTo(CAMERA_ASSEMBLED_POS, CAMERA_ASSEMBLED_TARGET);
    this.emitTelemetryNow();
  }

  public setExplodedView(exploded?: boolean): void {
    const next = exploded !== undefined ? exploded : !this.exploded;
    this.exploded = next;
    if (next) {
      this.flyCameraTo(CAMERA_EXPLODED_POS, CAMERA_EXPLODED_TARGET);
    } else {
      this.flyCameraTo(CAMERA_ASSEMBLED_POS, CAMERA_ASSEMBLED_TARGET);
    }
    this.emitTelemetryNow();
  }

  public toggleExploded(): void {
    this.setExplodedView(!this.exploded);
  }

  public toggleNocturnal(): void {
    this.nocturnal = !this.nocturnal;
    this.emitTelemetryNow();
  }

  public setNocturnal(next: boolean): void {
    this.nocturnal = next;
    this.emitTelemetryNow();
  }

  public focusTourbillonMacro(): void {
    this.exploded = false;
    this.flyCameraTo(CAMERA_MACRO_TOURBILLON_POS, CAMERA_MACRO_TOURBILLON_TARGET);
    this.emitTelemetryNow();
  }

  public setTimeScale(scale: TimeScaleMode): void {
    this.timeScale = scale;
    this.emitTelemetryNow();
  }

  public toggleTimeScale(): void {
    this.timeScale = this.timeScale === 1 ? 0.15 : 1;
    this.emitTelemetryNow();
  }

  public toggleAudio(): boolean {
    const enabled = this.audio.toggle();
    this.emitTelemetryNow();
    return enabled;
  }

  public windCrown(): void {
    this.windingVelocity = Math.min(3.5, this.windingVelocity + 2.1);
    this.windingPulse = 1.0;
    this.powerReserveHours = Math.min(72, this.powerReserveHours + 6.5);
    // Play 4 crisp mechanical ratchet clicks
    for (let i = 0; i < 4; i++) {
      this.audio.playWindingClick(i);
    }
    this.emitTelemetryNow();
  }

  public setHoveredCallout(calloutId: string | null): void {
    this.hoveredCalloutId = calloutId;
  }

  private flyCameraTo(pos: THREE.Vector3, target: THREE.Vector3): void {
    this.camTargetPos.copy(pos);
    this.camTargetLook.copy(target);
    this.camLerpActive = true;
  }

  // === POINTER RAYCASTING FOR INTERACTIVE CROWN & PART INSPECTION ===

  private handlePointerMove = (e: PointerEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const crownHits = this.raycaster.intersectObjects(this.watch.interactiveCrownMeshes, false);
    this.isHoveringCrown = crownHits.length > 0;
    this.renderer.domElement.style.cursor = this.isHoveringCrown ? 'pointer' : 'grab';

    if (this.isHoveringCrown) {
      this.hoveredPartLabel = 'Fluted Winding Crown — Click to Wind Mainspring';
    } else {
      const hits = this.raycaster.intersectObjects(this.watch.root.children, true);
      let foundLabel: string | null = null;
      for (const h of hits) {
        let cur: THREE.Object3D | null = h.object;
        while (cur && cur !== this.watch.root) {
          if (cur.userData?.partLabel) {
            foundLabel = String(cur.userData.partLabel);
            break;
          }
          cur = cur.parent;
        }
        if (foundLabel) break;
      }
      this.hoveredPartLabel = foundLabel;
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const crownHits = this.raycaster.intersectObjects(this.watch.interactiveCrownMeshes, false);
    if (crownHits.length > 0) {
      this.windCrown();
    }
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(width, height);
  };

  // === NON-OVERLAPPING 3D -> 2D CAD LEADER-LINE CALLOUT SOLVER ===

  private projectAndResolveCallouts(): void {
    const opacity = THREE.MathUtils.clamp((this.explodeProgress - 0.35) / 0.5, 0, 1);
    if (opacity <= 0.01) {
      this.callbacks.onCallouts([], 0);
      return;
    }

    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const worldPos = new THREE.Vector3();

    const leftItems: ProjectedCallout[] = [];
    const rightItems: ProjectedCallout[] = [];

    for (const binding of this.watch.callouts) {
      worldPos.copy(binding.localOffset);
      binding.anchorObject.localToWorld(worldPos);
      const projected = worldPos.clone().project(this.camera);

      const visible = projected.z >= -1 && projected.z <= 1;
      const sx = (projected.x * 0.5 + 0.5) * width;
      const sy = (-projected.y * 0.5 + 0.5) * height;

      const side = binding.spec.sidePreference;
      const item: ProjectedCallout = {
        id: binding.spec.id,
        code: binding.spec.code,
        title: binding.spec.title,
        subtitle: binding.spec.subtitle,
        accent: binding.spec.accent,
        anchorX: sx,
        anchorY: sy,
        elbowX: sx,
        elbowY: sy,
        labelX: side === 'left' ? 22 : width - 22,
        labelY: sy,
        side,
        visible,
      };
      if (side === 'left') leftItems.push(item);
      else rightItems.push(item);
    }

    const yMin = 108;
    const yMax = Math.max(yMin + 120, height - 128);
    const cardWidth = width < 960 ? 204 : 244;

    const layoutColumn = (items: ProjectedCallout[], side: 'left' | 'right') => {
      // Sort by projected vertical anchor position to prevent leader lines from crossing
      items.sort((a, b) => a.anchorY - b.anchorY);
      const count = items.length;
      if (count === 0) return;

      const minGap = Math.min(72, Math.max(46, (yMax - yMin) / Math.max(1, count)));

      // Seed desired Y clamped inside safe zone
      for (const it of items) {
        it.labelY = THREE.MathUtils.clamp(it.anchorY, yMin, yMax);
      }

      // Forward push-down pass
      for (let i = 1; i < count; i++) {
        if (items[i].labelY < items[i - 1].labelY + minGap) {
          items[i].labelY = items[i - 1].labelY + minGap;
        }
      }

      // Backward push-up pass if bottom overflows yMax
      if (items[count - 1].labelY > yMax) {
        items[count - 1].labelY = yMax;
        for (let i = count - 2; i >= 0; i--) {
          if (items[i].labelY > items[i + 1].labelY - minGap) {
            items[i].labelY = items[i + 1].labelY - minGap;
          }
        }
      }

      // Final clamp & clean elbow geometry
      const marginX = width < 960 ? 14 : 26;
      for (const it of items) {
        it.labelY = THREE.MathUtils.clamp(it.labelY, yMin, yMax);
        if (side === 'left') {
          it.labelX = marginX;
          const shelfEndX = marginX + cardWidth;
          it.elbowX = Math.min(it.anchorX - 18, shelfEndX + 26);
          it.elbowY = it.labelY;
        } else {
          it.labelX = width - marginX;
          const shelfEndX = width - marginX - cardWidth;
          it.elbowX = Math.max(it.anchorX + 18, shelfEndX - 26);
          it.elbowY = it.labelY;
        }
      }
    };

    layoutColumn(leftItems, 'left');
    layoutColumn(rightItems, 'right');

    this.callbacks.onCallouts([...leftItems, ...rightItems], opacity);
  }

  // === MAIN ANIMATION LOOP ===

  private lastKinematics = {
    outerAngleDeg: 0,
    midAngleDeg: 0,
    innerAngleDeg: 0,
    balanceAngleDeg: 0,
    beatIndex: 0,
  };

  private emitTelemetryNow(): void {
    this.callbacks.onTelemetry({
      exploded: this.exploded,
      explodeProgress: this.explodeProgress,
      nocturnal: this.nocturnal,
      timeScale: this.timeScale,
      audioEnabled: this.audio.isEnabled(),
      powerReserveHours: this.powerReserveHours,
      beatsPerSecond: 8 * this.timeScale,
      beatIndex: this.lastKinematics.beatIndex,
      outerAngleDeg: this.lastKinematics.outerAngleDeg,
      midAngleDeg: this.lastKinematics.midAngleDeg,
      innerAngleDeg: this.lastKinematics.innerAngleDeg,
      balanceAngleDeg: this.lastKinematics.balanceAngleDeg,
      partCount: this.watch.parts.length,
      hoveredPart: this.hoveredPartLabel,
      windingPulse: this.windingPulse,
    });
  }

  private tick = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.tick);

    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
    this.lastNow = now;

    // Advance watchmaker simulation clock at 1x Real-Time or 0.15x Macro Slow-Mo
    const simDt = rawDt * this.timeScale;
    this.simTime += simDt;

    // Very gentle realistic power reserve depletion while running (72h scale slightly accelerated for HUD liveness)
    this.powerReserveHours = Math.max(2, this.powerReserveHours - simDt * 0.012);

    // Decay crown winding momentum
    this.windingVelocity = Math.max(0, this.windingVelocity - rawDt * 2.6);
    this.windingPulse = Math.max(0, this.windingPulse - rawDt * 2.2);

    // Smooth axial CAD explosion interpolation
    const targetExplode = this.exploded ? 1 : 0;
    this.explodeProgress += (targetExplode - this.explodeProgress) * Math.min(1, rawDt * 5.2);
    if (Math.abs(targetExplode - this.explodeProgress) < 0.0008) {
      this.explodeProgress = targetExplode;
    }

    // Smooth Nocturnal Super-LumiNova lighting transition
    const targetNocturnal = this.nocturnal ? 1 : 0;
    this.nocturnalBlend += (targetNocturnal - this.nocturnalBlend) * Math.min(1, rawDt * 4.5);

    // Swap PMREM environment map cleanly at midpoint of transition
    const shouldUseNightEnv = this.nocturnalBlend > 0.5;
    if (shouldUseNightEnv !== this.activeEnvIsNight) {
      this.activeEnvIsNight = shouldUseNightEnv;
      this.scene.environment = shouldUseNightEnv
        ? this.environments.nocturnalEnv
        : this.environments.daylightEnv;
    }

    // Interpolate studio lighting & deep obsidian night background + bloom
    const nb = this.nocturnalBlend;
    const bgCol = this.bgDay.clone().lerp(this.bgNight, nb);
    this.scene.background = bgCol;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(bgCol);
    }

    this.scene.environmentIntensity = THREE.MathUtils.lerp(1.18, 0.36, nb);
    this.keyLight.intensity = THREE.MathUtils.lerp(2.45, 0.24, nb);
    this.fillLight.intensity = THREE.MathUtils.lerp(1.35, 0.28, nb);
    this.rimLight.intensity = THREE.MathUtils.lerp(1.6, 0.55, nb);
    this.bottomLight.intensity = THREE.MathUtils.lerp(0.7, 0.16, nb);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.55, 0.12, nb);
    this.lumePointLight.intensity = nb * 2.1;

    // Subtle specular bloom in Daylight -> lush emerald/turquoise Super-LumiNova bloom in Nocturnal!
    this.bloomPass.strength = THREE.MathUtils.lerp(0.16, 0.72, nb);
    this.bloomPass.threshold = THREE.MathUtils.lerp(0.9, 0.42, nb);
    this.bloomPass.radius = THREE.MathUtils.lerp(0.38, 0.68, nb);

    // Smooth camera preset glide (cancelled immediately on user orbit/zoom)
    if (this.camLerpActive) {
      const camAlpha = Math.min(1, rawDt * 4.8);
      this.camera.position.lerp(this.camTargetPos, camAlpha);
      this.controls.target.lerp(this.camTargetLook, camAlpha);
      if (
        this.camera.position.distanceTo(this.camTargetPos) < 0.025 &&
        this.controls.target.distanceTo(this.camTargetLook) < 0.025
      ) {
        this.camLerpActive = false;
      }
    }

    this.controls.update();

    // Update Watch Assembly kinematics, 4 Hz escapement, gears, explosion, and lume
    this.lastKinematics = this.watch.update({
      dt: rawDt,
      simTime: this.simTime,
      explodeProgress: this.explodeProgress,
      nocturnalBlend: this.nocturnalBlend,
      timeScale: this.timeScale,
      powerReserveHours: this.powerReserveHours,
      windingVelocity: this.windingVelocity,
      hoveredCalloutId: this.hoveredCalloutId,
      onEscapementBeat: (isTick) => {
        this.audio.playEscapementBeat(isTick, this.timeScale < 0.5);
      },
    });

    // Subtle floating atelier poise when assembled
    this.watch.root.position.y = Math.sin(now * 0.0008) * 0.04 * (1 - this.explodeProgress);

    // Render with postprocessing bloom
    this.composer.render();

    // Project non-overlapping CAD callouts every frame when exploded
    this.projectAndResolveCallouts();

    // Sync React HUD telemetry at ~20Hz
    if (now - this.lastUiSync > 50) {
      this.lastUiSync = now;
      this.emitTelemetryNow();
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);

    this.controls.dispose();
    this.watch.dispose();
    this.textures.dispose();
    this.environments.dispose();
    this.audio.dispose();
    this.stageGrid.geometry.dispose();
    (this.stageGrid.material as THREE.Material).dispose();
    this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
