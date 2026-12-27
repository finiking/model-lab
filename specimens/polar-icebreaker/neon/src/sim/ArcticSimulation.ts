import * as THREE from 'three';
import { ArcticAudio } from './ArcticAudio';
import { IceFieldSystem } from './IceFieldSystem';
import { IcebreakerVessel } from './IcebreakerVessel';
import { OceanSystem } from './OceanSystem';
import { ParticlesAndIcebergs } from './ParticlesAndIcebergs';
import { SkyAuroraSystem } from './SkyAuroraSystem';
import { ShipPhysicsState, SimMode, TelemetrySnapshot } from './types';

interface CameraPreset {
  relAzimuth: number; // angle around ship relative to ship heading (0 = directly ahead of bow)
  polar: number; // radians from +Y zenith (PI/2 = horizon; ~1.35-1.44 = dramatic low maritime angle)
  distance: number;
  targetFwd: number;
  targetY: number;
}

const CAMERA_PRESETS: Record<SimMode, CameraPreset> = {
  // Key 1: Low dramatic bow-quarter camera right above the ice shelf watching the red bow split slabs
  dusk: {
    relAzimuth: 0.56,
    polar: 1.42,
    distance: 36.5,
    targetFwd: 10.5,
    targetY: 2.8,
  },
  // Key 2 / Space: Dynamic forward-quarter kinetic action angle framing the pressure ridge ramming surge
  ramming: {
    relAzimuth: -0.62,
    polar: 1.33,
    distance: 43.0,
    targetFwd: 13.0,
    targetY: 3.4,
  },
  // Key 3: Majestic Polar Night showcase framing glowing ship, sweeping searchlights, icebergs & towering Aurora
  aurora: {
    relAzimuth: 2.34,
    polar: 1.38,
    distance: 51.0,
    targetFwd: 8.5,
    targetY: 7.4,
  },
};

export class ArcticSimulation {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly fog: THREE.FogExp2;

  // Lighting rig
  private readonly keyLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly auroraLight: THREE.DirectionalLight;

  // Simulation subsystems
  private readonly skyAurora: SkyAuroraSystem;
  private readonly ocean: OceanSystem;
  private readonly vessel: IcebreakerVessel;
  private readonly iceField: IceFieldSystem;
  private readonly particlesAndIcebergs: ParticlesAndIcebergs;
  private readonly audio = new ArcticAudio();

  // Mode & atmospheric interpolation
  private mode: SimMode = 'dusk';
  private nightFactor = 0.0;
  private targetNightFactor = 0.0;

  // Ship physics state
  private readonly ship: ShipPhysicsState = {
    x: 0,
    z: 0,
    heading: 0,
    speed: 6.4,
    throttle: 0.68,
    rudder: 0,
    pitch: 0,
    pitchVel: 0,
    roll: 0,
    rollVel: 0,
    heave: 0,
    heaveVel: 0,
    rammingTimer: 0,
    impactShake: 0,
  };

  // Camera smooth orbit + scroll zoom state
  private camRelAzimuth = CAMERA_PRESETS.dusk.relAzimuth;
  private camPolar = CAMERA_PRESETS.dusk.polar;
  private camDistance = CAMERA_PRESETS.dusk.distance;
  private camTargetFwd = CAMERA_PRESETS.dusk.targetFwd;
  private camTargetY = CAMERA_PRESETS.dusk.targetY;

  private targetRelAzimuth = CAMERA_PRESETS.dusk.relAzimuth;
  private targetPolar = CAMERA_PRESETS.dusk.polar;
  private targetDistance = CAMERA_PRESETS.dusk.distance;
  private targetLookFwd = CAMERA_PRESETS.dusk.targetFwd;
  private targetLookY = CAMERA_PRESETS.dusk.targetY;

  // Pointer drag state
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Keyboard input state
  private readonly keys = new Set<string>();
  private hudSteerBias = 0;

  // Loop & telemetry callback
  private rafId = 0;
  private elapsedTime = 0;
  private lastFrameMs = 0;
  private telemetryAccum = 0;
  private readonly onTelemetry: (snap: TelemetrySnapshot) => void;
  private disposed = false;

  // Scratch vectors
  private readonly stackWorldPos = [new THREE.Vector3(), new THREE.Vector3()];
  private readonly duskFogCol = new THREE.Color('#6c849d');
  private readonly nightFogCol = new THREE.Color('#061423');
  private readonly curFogCol = new THREE.Color('#6c849d');
  private readonly duskKeyCol = new THREE.Color('#ffbd7a');
  private readonly nightKeyCol = new THREE.Color('#6898c8');

  constructor(container: HTMLElement, onTelemetry: (snap: TelemetrySnapshot) => void) {
    this.container = container;
    this.onTelemetry = onTelemetry;

    // 1. Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Fog
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(this.duskFogCol.getHex(), 0.002);
    this.scene.fog = this.fog;

    // Procedural PMREM environment for crisp reflections on glass, red steel hull & wet glacial ice
    this.buildProceduralEnvironment();

    // 3. Camera
    this.camera = new THREE.PerspectiveCamera(
      48,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.5,
      1400
    );

    // 4. Lighting Rig
    this.hemiLight = new THREE.HemisphereLight('#7aa8d8', '#30495e', 0.95);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#ffbd7a', 2.85);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 10;
    this.keyLight.shadow.camera.far = 260;
    const d = 72;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.00045;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    // Soft emerald-cyan Aurora overhead bounce light (active in Polar Night)
    this.auroraLight = new THREE.DirectionalLight('#2cf5a2', 0.0);
    this.auroraLight.position.set(-20, 85, 65);
    this.scene.add(this.auroraLight);

    // 5. Subsystems
    this.skyAurora = new SkyAuroraSystem();
    this.scene.add(this.skyAurora.root);

    this.ocean = new OceanSystem(this.skyAurora.sunDirection);
    this.scene.add(this.ocean.mesh);

    this.vessel = new IcebreakerVessel();
    this.scene.add(this.vessel.root);

    this.iceField = new IceFieldSystem();
    this.scene.add(this.iceField.root);

    this.particlesAndIcebergs = new ParticlesAndIcebergs();
    this.scene.add(this.particlesAndIcebergs.root);

    // 6. Bind DOM listeners
    this.bindEvents();

    // Initial telemetry emit & start render loop
    this.emitTelemetry();
    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private buildProceduralEnvironment(): void {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();

    // Simple gradient dome inside PMREM capture
    const envGeo = new THREE.SphereGeometry(20, 16, 12);
    const envMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vPos;
        void main() {
          float y = vPos.y * 0.5 + 0.5;
          vec3 col = mix(vec3(0.08, 0.16, 0.25), vec3(0.55, 0.72, 0.90), smoothstep(0.3, 0.85, y));
          col += vec3(0.95, 0.65, 0.35) * pow(max(0.0, dot(vPos, normalize(vec3(0.55, 0.2, 0.8)))), 6.0);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    envScene.add(new THREE.Mesh(envGeo, envMat));
    const rt = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = rt.texture;
    envGeo.dispose();
    envMat.dispose();
    pmrem.dispose();
  }

  // --- PUBLIC MODE & CONTROL API ---

  public setMode(nextMode: SimMode): void {
    this.mode = nextMode;
    const preset = CAMERA_PRESETS[nextMode];
    this.targetRelAzimuth = preset.relAzimuth;
    this.targetPolar = preset.polar;
    this.targetDistance = preset.distance;
    this.targetLookFwd = preset.targetFwd;
    this.targetLookY = preset.targetY;

    if (nextMode === 'dusk') {
      this.targetNightFactor = 0.0;
      if (this.ship.throttle < 0.45) this.ship.throttle = 0.68;
      if (this.ship.rammingTimer > 0) this.ship.rammingTimer = 0;
    } else if (nextMode === 'ramming') {
      this.targetNightFactor = 0.08; // Crisp high-contrast arctic twilight for ridge ramming
      this.triggerRammingSurge();
    } else if (nextMode === 'aurora') {
      this.targetNightFactor = 1.0;
      if (this.ship.throttle < 0.4) this.ship.throttle = 0.62;
    }

    this.emitTelemetry();
  }

  public triggerRammingSurge(): void {
    this.mode = 'ramming';
    this.ship.rammingTimer = 11.0;
    this.ship.throttle = 1.0;
    // Immediately give a crisp forward surge kick and spawn a multi-meter pressure ridge directly ahead!
    this.ship.speed = Math.max(this.ship.speed, 9.8);
    this.iceField.spawnPressureRidgeAhead(this.ship.x, this.ship.z, this.ship.heading);

    const preset = CAMERA_PRESETS.ramming;
    this.targetRelAzimuth = preset.relAzimuth;
    this.targetPolar = preset.polar;
    this.targetDistance = preset.distance;
    this.targetLookFwd = preset.targetFwd;
    this.targetLookY = preset.targetY;
    this.targetNightFactor = 0.08;

    this.emitTelemetry();
  }

  public adjustThrottle(delta: number): void {
    this.ship.throttle = THREE.MathUtils.clamp(this.ship.throttle + delta, -0.35, 1.0);
    this.emitTelemetry();
  }

  public setThrottle(value: number): void {
    this.ship.throttle = THREE.MathUtils.clamp(value, -0.35, 1.0);
    this.emitTelemetry();
  }

  public setHudSteer(bias: number): void {
    this.hudSteerBias = THREE.MathUtils.clamp(bias, -1, 1);
  }

  public toggleAudio(): boolean {
    const on = this.audio.toggle();
    this.emitTelemetry();
    return on;
  }

  // --- EVENT HANDLERS ---

  private readonly onKeyDown = (e: KeyboardEvent) => {
    // Do not hijack typing if any input focused
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    this.keys.add(e.code);

    if (e.code === 'Digit1' || e.key === '1') {
      e.preventDefault();
      this.setMode('dusk');
    } else if (e.code === 'Digit2' || e.key === '2' || e.code === 'Space') {
      e.preventDefault();
      this.triggerRammingSurge();
    } else if (e.code === 'Digit3' || e.key === '3') {
      e.preventDefault();
      this.setMode('aurora');
    } else if (e.code === 'KeyM') {
      e.preventDefault();
      this.toggleAudio();
    } else if (
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown'
    ) {
      e.preventDefault();
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private readonly onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.renderer.domElement.setPointerCapture(e.pointerId);
  };

  private readonly onPointerMove = (e: PointerEvent) => {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    this.targetRelAzimuth -= dx * 0.0065;
    this.targetPolar = THREE.MathUtils.clamp(this.targetPolar - dy * 0.0052, 0.24, 1.49);
  };

  private readonly onPointerUp = (e: PointerEvent) => {
    this.isDragging = false;
    if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
      this.renderer.domElement.releasePointerCapture(e.pointerId);
    }
  };

  private readonly onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const zoomStep = e.deltaY * 0.032;
    this.targetDistance = THREE.MathUtils.clamp(this.targetDistance + zoomStep, 17, 120);
  };

  private readonly onResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private unbindEvents(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('wheel', this.onWheel);
  }

  // --- MAIN SIMULATION LOOP ---

  private readonly loop = (nowMs: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = (nowMs - this.lastFrameMs) / 1000;
    this.lastFrameMs = nowMs;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.elapsedTime += dt;

    this.stepPhysicsAndControls(dt);
    this.stepAtmosphereAndLighting(dt);
    this.stepCamera(dt);

    this.renderer.render(this.scene, this.camera);

    this.telemetryAccum += dt;
    if (this.telemetryAccum >= 0.12) {
      this.telemetryAccum = 0;
      this.emitTelemetry();
    }
  };

  private stepPhysicsAndControls(dt: number): void {
    const s = this.ship;

    // 1. Throttle & Steering Input
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
      s.throttle = Math.min(1.0, s.throttle + dt * 0.55);
    }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
      s.throttle = Math.max(-0.35, s.throttle - dt * 0.65);
    }

    let steerTarget = this.hudSteerBias;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steerTarget += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steerTarget -= 1;
    steerTarget = THREE.MathUtils.clamp(steerTarget, -1, 1);

    s.rudder = THREE.MathUtils.lerp(s.rudder, steerTarget, Math.min(1, dt * 4.5));

    // Ramming reactor overdrive timer
    if (s.rammingTimer > 0) {
      s.rammingTimer = Math.max(0, s.rammingTimer - dt);
    }
    const rammingFactor = s.rammingTimer > 0 ? Math.min(1, s.rammingTimer / 1.5) : 0;

    // Effective speed (ramming boosts nuclear output to 118%!)
    const maxCruiseSpeed = 9.4;
    const targetSpeed = (s.throttle + rammingFactor * 0.52) * maxCruiseSpeed;
    const accelRate = rammingFactor > 0.1 ? 2.4 : 1.15;
    s.speed = THREE.MathUtils.lerp(s.speed, targetSpeed, Math.min(1, dt * accelRate));

    // Rudder turn rate (scales with forward flow over rudders, plus azimuthal thruster low-speed authority)
    const turnAuthority = 0.22 + Math.min(1.0, Math.abs(s.speed) / 6.0) * 0.36;
    const dirSign = s.speed >= -0.2 ? 1 : -1;
    s.heading += s.rudder * turnAuthority * dirSign * dt;

    // Advance vessel world position
    const fwdX = Math.sin(s.heading);
    const fwdZ = Math.cos(s.heading);
    s.x += fwdX * s.speed * dt;
    s.z += fwdZ * s.speed * dt;

    // 2. Step Pack-Ice Fracture, Pressure Ridge & Buoyancy Wake Physics
    const iceResult = this.iceField.update(
      this.elapsedTime,
      dt,
      s.x,
      s.z,
      s.heading,
      s.speed,
      rammingFactor
    );

    // Apply physical impact impulses to ship pitch (bow rides up onto thick ice!), roll & heave
    s.pitchVel += iceResult.pitchImpulse;
    s.rollVel += iceResult.rollImpulse;
    s.heaveVel += iceResult.heaveImpulse;

    // Natural vessel trim: slight bow-up squat under full reactor ramming + steering heel into turns
    const targetPitch = rammingFactor * 0.028 + Math.sin(this.elapsedTime * 0.85) * 0.005;
    const targetRoll = -s.rudder * Math.min(1, Math.abs(s.speed) / 10) * 0.042 + Math.cos(this.elapsedTime * 0.7) * 0.006;
    const targetHeave = Math.sin(this.elapsedTime * 0.92) * 0.08 + rammingFactor * 0.12;

    // Damped spring-mass hull buoyancy dynamics
    s.pitchVel += ((targetPitch - s.pitch) * 7.8 - s.pitchVel * 3.1) * dt;
    s.rollVel += ((targetRoll - s.roll) * 6.4 - s.rollVel * 2.8) * dt;
    s.heaveVel += ((targetHeave - s.heave) * 8.2 - s.heaveVel * 3.2) * dt;

    s.pitch = THREE.MathUtils.clamp(s.pitch + s.pitchVel * dt, -0.09, 0.16);
    s.roll = THREE.MathUtils.clamp(s.roll + s.rollVel * dt, -0.14, 0.14);
    s.heave = THREE.MathUtils.clamp(s.heave + s.heaveVel * dt, -0.55, 1.15);

    // Update Vessel 3D transform, spinning radars, lights & volumetric searchlights
    this.vessel.root.position.set(s.x, 0, s.z);
    this.vessel.root.rotation.y = s.heading;
    this.vessel.update(this.elapsedTime, dt, this.nightFactor, s.pitch, s.roll, s.heave, rammingFactor);

    // Handle fracture impacts -> Spray, 3D Ice Shards, Camera Shake & Procedural WebAudio
    const shipVelX = fwdX * s.speed;
    const shipVelZ = fwdZ * s.speed;
    for (let i = 0; i < iceResult.impacts.length; i++) {
      const ev = iceResult.impacts[i];
      this.particlesAndIcebergs.emitImpact(ev, shipVelX, shipVelZ);
      this.audio.triggerIceCrack(ev.intensity, ev.isRidge);
      const shakeKick = ev.isRidge ? 0.55 : 0.14 * ev.intensity;
      s.impactShake = Math.min(1.0, s.impactShake + shakeKick);
    }
    s.impactShake = Math.max(0, s.impactShake - dt * 2.2);

    // Compute world-space reactor stack vent positions for cold-air steam emission
    this.vessel.root.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) {
      this.stackWorldPos[i].copy(this.vessel.stackAnchors[i]).applyMatrix4(this.vessel.hullGroup.matrixWorld);
    }

    // Update Ocean Wake Shader, Particles & Icebergs, Procedural Audio
    this.ocean.update(
      this.elapsedTime,
      this.nightFactor,
      s.x,
      s.z,
      s.heading,
      s.speed,
      rammingFactor,
      this.curFogCol,
      this.fog.density
    );

    this.particlesAndIcebergs.update(
      this.elapsedTime,
      dt,
      this.nightFactor,
      s.x,
      s.z,
      s.heading,
      s.speed,
      this.stackWorldPos,
      rammingFactor
    );

    this.audio.update(s.speed / maxCruiseSpeed, rammingFactor, this.nightFactor);
  }

  private stepAtmosphereAndLighting(dt: number): void {
    // Smooth atmospheric transition between Golden Dusk (0) and Polar Night + Aurora (1)
    this.nightFactor = THREE.MathUtils.lerp(this.nightFactor, this.targetNightFactor, Math.min(1, dt * 1.8));
    const nf = this.nightFactor;

    this.skyAurora.update(this.elapsedTime, nf, this.ship.x, this.ship.z);

    // Fog color & density
    this.curFogCol.copy(this.duskFogCol).lerp(this.nightFogCol, nf);
    this.fog.color.copy(this.curFogCol);
    this.fog.density = THREE.MathUtils.lerp(0.0019, 0.0022, nf);

    // Directional Sun (Golden Dusk) <-> Cool Polar Moonlight (Polar Night)
    this.keyLight.color.copy(this.duskKeyCol).lerp(this.nightKeyCol, nf);
    this.keyLight.intensity = THREE.MathUtils.lerp(2.95, 0.62, nf);

    const sunDir = this.skyAurora.sunDirection;
    this.keyLight.position.set(
      this.ship.x + sunDir.x * 110,
      Math.max(22, sunDir.y * 145 + nf * 42),
      this.ship.z + sunDir.z * 110
    );
    this.keyLight.target.position.set(this.ship.x, 0, this.ship.z);
    this.keyLight.target.updateMatrixWorld();

    // Hemisphere ambient fill
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.96, 0.36, nf);
    this.hemiLight.color.set('#7aa8d8').lerp(new THREE.Color('#19465c'), nf);
    this.hemiLight.groundColor.set('#2c4459').lerp(new THREE.Color('#091926'), nf);

    // Animated emerald-cyan Aurora sky bounce lighting onto the snow & ship in Polar Night
    const auroraPulse = 0.78 + 0.22 * Math.sin(this.elapsedTime * 1.15);
    this.auroraLight.intensity = nf * 0.92 * auroraPulse;
    this.auroraLight.position.set(this.ship.x - 25, 90, this.ship.z + 65);
    this.auroraLight.color.set('#22f59e').lerp(
      new THREE.Color('#6648ff'),
      0.22 + 0.18 * Math.sin(this.elapsedTime * 0.48)
    );

    // Subtle tone-mapping exposure boost in Polar Night so Aurora & Searchlights pop crisply
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.06, 1.24, nf);
  }

  private stepCamera(dt: number): void {
    const smooth = Math.min(1, dt * 4.2);

    // Shortest-angle angular lerp for smooth mode switching
    let dAz = this.targetRelAzimuth - this.camRelAzimuth;
    while (dAz > Math.PI) dAz -= Math.PI * 2;
    while (dAz < -Math.PI) dAz += Math.PI * 2;
    this.camRelAzimuth += dAz * smooth;

    this.camPolar = THREE.MathUtils.lerp(this.camPolar, this.targetPolar, smooth);
    this.camDistance = THREE.MathUtils.lerp(this.camDistance, this.targetDistance, smooth);
    this.camTargetFwd = THREE.MathUtils.lerp(this.camTargetFwd, this.targetLookFwd, smooth);
    this.camTargetY = THREE.MathUtils.lerp(this.camTargetY, this.targetLookY, smooth);

    const worldAz = this.ship.heading + this.camRelAzimuth;
    const fwdX = Math.sin(this.ship.heading);
    const fwdZ = Math.cos(this.ship.heading);

    const lookX = this.ship.x + fwdX * this.camTargetFwd;
    const lookY = this.camTargetY + this.ship.heave * 0.45;
    const lookZ = this.ship.z + fwdZ * this.camTargetFwd;

    const sinP = Math.sin(this.camPolar);
    const cosP = Math.cos(this.camPolar);

    // Impact micro-shake during heavy ridge ramming
    const shake = this.ship.impactShake * this.ship.impactShake * 0.48;
    const sx = shake > 0.001 ? Math.sin(this.elapsedTime * 47.0) * shake : 0;
    const sy = shake > 0.001 ? Math.cos(this.elapsedTime * 53.0) * shake * 0.75 : 0;

    const camX = lookX + Math.sin(worldAz) * sinP * this.camDistance + sx;
    const camY = Math.max(1.85, lookY + cosP * this.camDistance + sy);
    const camZ = lookZ + Math.cos(worldAz) * sinP * this.camDistance;

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(lookX, lookY, lookZ);
  }

  private emitTelemetry(): void {
    const s = this.ship;
    const ramming = s.rammingTimer > 0;
    const headingNorm = (((-s.heading * 180) / Math.PI) % 360 + 360) % 360;

    let ridgeDist: number | null = null;
    if (this.iceField.activeRidgePos) {
      const dx = this.iceField.activeRidgePos.x - s.x;
      const dz = this.iceField.activeRidgePos.z - s.z;
      const ahead = dx * Math.sin(s.heading) + dz * Math.cos(s.heading);
      if (ahead > -10) {
        ridgeDist = Math.max(0, Math.round(ahead - 18));
      }
    }

    this.onTelemetry({
      mode: this.mode,
      speedKnots: Math.round(s.speed * 1.65 * 10) / 10,
      throttlePct: Math.round(s.throttle * 100),
      reactorOutputPct: ramming ? Math.round(108 + Math.min(10, s.rammingTimer)) : Math.max(18, Math.round(Math.abs(s.throttle) * 94)),
      headingDeg: Math.round(headingNorm),
      rudderDeg: Math.round(s.rudder * 35),
      iceThicknessM: Math.round(this.iceField.currentIceThicknessM * 10) / 10,
      brokenFloes: this.iceField.totalBrokenFloes,
      ridgeDistanceM: ridgeDist,
      pitchDeg: Math.round(((s.pitch * 180) / Math.PI) * 10) / 10,
      rollDeg: Math.round(((s.roll * 180) / Math.PI) * 10) / 10,
      audioEnabled: this.audio.isEnabled(),
      rammingActive: ramming,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.unbindEvents();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
