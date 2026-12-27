import * as THREE from 'three';
import {
  CUBE_WORLD_Y,
  STRATA_OFFSETS,
  VENT_POS,
  WATER_INNER_HALF,
  WATER_Y,
} from './constants';
import { evalSeabedHeight } from './waveMath';
import { SardineBoidsSim, SonarImpulse } from './boidsSim';

export interface JellyfishEntity {
  id: number;
  basePos: THREE.Vector3;
  pos: THREE.Vector3;
  scale: number;
  phaseOffset: number;
  primaryHex: string;
  secondaryHex: string;
  coreHex: string;
  driftRadius: number;
  driftSpeed: number;
  tiltX: number;
  tiltZ: number;
  lastPulseCycle: number;
}

export interface ActiveSonarWave {
  originLocal: THREE.Vector3; // cube-local origin
  originWorld: THREE.Vector3;
  radius: number;
  age: number;
  maxDuration: number;
  strength: number;
  answeredWhale: boolean;
  chimesTriggered: number;
}

export interface AudioCallbacks {
  onSonarPing: (simTime: number, pan: number) => void;
  onWhaleSong: (simTime: number, pan: number, intensity: number) => void;
  onJellyChime: (simTime: number, freq: number, pan: number, velocity: number) => void;
  onBubblePop: (simTime: number, freq: number, pan: number, velocity: number) => void;
}

// Ethereal D-Dorian aquatic scale for bioluminescent jellyfish chimes
const JELLY_CHIME_NOTES = [293.66, 349.23, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];

export class EcosystemSimulation {
  simTime = 0;
  readonly boids = new SardineBoidsSim(360);

  // Humpback Whale state (cube-local)
  readonly whalePos = new THREE.Vector3(0, 1.35, 0);
  readonly whaleForward = new THREE.Vector3(1, 0, 0);
  readonly whaleQuat = new THREE.Quaternion();
  readonly whaleCapsules: [THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  whaleTurnBank = 0;
  whaleSongGlow = 0;
  private nextAmbientWhaleTime = 3.2;

  // 10 Living Bioluminescent Jellyfish
  readonly jellyfish: JellyfishEntity[] = [];

  // Mini Deep-Sea Research Submersible state (cube-local)
  readonly subPos = new THREE.Vector3(-1.2, -2.05, 1.4);
  readonly subForward = new THREE.Vector3(0.8, -0.08, 0.4).normalize();
  readonly subQuat = new THREE.Quaternion();
  subPropAngle = 0;

  // Active 3D Sonar Pulses (up to 3 simultaneous)
  readonly activeSonars: ActiveSonarWave[] = [];

  // Rising micro-bubbles (420 particles)
  readonly bubbleCount = 420;
  readonly bubblePos: Float32Array;
  readonly bubbleSizes: Float32Array;
  readonly bubbleAlphas: Float32Array;
  readonly bubbleSpeeds: Float32Array;
  readonly bubbleKinds: Uint8Array; // 0 = vent, 1 = whale trail, 2 = ambient/sub
  private nextBubbleAudioTime = 0.45;
  private rng = 42424219;

  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpUp = new THREE.Vector3(0, 1, 0);
  private readonly tmpPrevPos = new THREE.Vector3();
  private readonly tmpNextPos = new THREE.Vector3();
  private readonly tmpNext2Pos = new THREE.Vector3();
  private readonly tmpT1 = new THREE.Vector3();
  private readonly tmpT2 = new THREE.Vector3();
  private readonly tmpCross = new THREE.Vector3();

  constructor() {
    // Initialize 10 diverse bioluminescent jellyfish distributed gracefully across the twilight/midwater zone
    const configs: Array<{
      x: number; y: number; z: number; scale: number;
      p: string; s: string; c: string; phase: number;
    }> = [
      { x: -2.55, y: -0.25, z: 2.05, scale: 0.74, p: '#38f2ff', s: '#0284c7', c: '#f472b6', phase: 0.2 },
      { x: 2.75, y: 0.15, z: 2.15, scale: 0.68, p: '#e879f9', s: '#7c3aed', c: '#38f2ff', phase: 1.4 },
      { x: -3.15, y: -0.95, z: -0.65, scale: 0.58, p: '#fb923c', s: '#ec4899', c: '#fde68a', phase: 2.6 },
      { x: 0.45, y: -0.85, z: 2.85, scale: 0.62, p: '#22d3ee', s: '#3b82f6', c: '#e879f9', phase: 3.8 },
      { x: 2.85, y: -0.65, z: -1.75, scale: 0.72, p: '#d946ef', s: '#6366f1', c: '#67e8f9', phase: 0.9 },
      { x: -1.45, y: -1.25, z: -2.45, scale: 0.54, p: '#49f5ff', s: '#06b6d4', c: '#fbbf24', phase: 4.5 },
      { x: 1.55, y: -0.15, z: -2.85, scale: 0.50, p: '#ff7eb3', s: '#a855f7', c: '#fef08a', phase: 5.1 },
      { x: -0.25, y: -0.45, z: -0.55, scale: 0.66, p: '#c084fc', s: '#0ea5e9', c: '#f9a8d4', phase: 2.1 },
      { x: 3.45, y: -1.15, z: 0.45, scale: 0.46, p: '#38f2ff', s: '#14b8a6', c: '#fde047', phase: 3.2 },
      { x: -2.05, y: 0.35, z: -1.65, scale: 0.52, p: '#f472b6', s: '#9333ea', c: '#67e8f9', phase: 4.9 },
    ];

    configs.forEach((cfg, idx) => {
      this.jellyfish.push({
        id: idx,
        basePos: new THREE.Vector3(cfg.x, cfg.y, cfg.z),
        pos: new THREE.Vector3(cfg.x, cfg.y, cfg.z),
        scale: cfg.scale,
        phaseOffset: cfg.phase,
        primaryHex: cfg.p,
        secondaryHex: cfg.s,
        coreHex: cfg.c,
        driftRadius: 0.32 + (idx % 3) * 0.14,
        driftSpeed: 0.24 + (idx % 4) * 0.055,
        tiltX: ((idx % 2 === 0 ? 1 : -1) * 0.14),
        tiltZ: (((idx + 1) % 3 - 1) * 0.12),
        lastPulseCycle: -1,
      });
    });

    // Initialize rising micro-bubbles
    this.bubblePos = new Float32Array(this.bubbleCount * 3);
    this.bubbleSizes = new Float32Array(this.bubbleCount);
    this.bubbleAlphas = new Float32Array(this.bubbleCount);
    this.bubbleSpeeds = new Float32Array(this.bubbleCount);
    this.bubbleKinds = new Uint8Array(this.bubbleCount);

    for (let i = 0; i < this.bubbleCount; i++) {
      const kind = i < 180 ? 0 : i < 330 ? 1 : 2;
      this.bubbleKinds[i] = kind;
      this.respawnBubble(i, true);
    }

    // Prime initial positions at t = 0
    this.sampleWhalePath(0, this.whalePos);
    this.sampleSubPath(0, this.subPos);
  }

  private rand(): number {
    this.rng = (this.rng * 1664525 + 1013904223) >>> 0;
    return this.rng / 0xffffffff;
  }

  private respawnBubble(i: number, randomHeight: boolean): void {
    const kind = this.bubbleKinds[i];
    const ix = i * 3;
    if (kind === 0) {
      // Hydrothermal vent chimney rising stream
      const ang = this.rand() * Math.PI * 2;
      const r = this.rand() * 0.38;
      this.bubblePos[ix] = VENT_POS[0] + Math.cos(ang) * r;
      this.bubblePos[ix + 2] = VENT_POS[2] + Math.sin(ang) * r;
      this.bubblePos[ix + 1] = randomHeight
        ? -2.0 + this.rand() * 5.1
        : -2.05 + this.rand() * 0.35;
      this.bubbleSizes[i] = 0.055 + this.rand() * 0.085;
      this.bubbleSpeeds[i] = 0.85 + this.rand() * 0.65;
    } else if (kind === 1) {
      // Shimmering wake trail shed from the humpback whale's flippers & tail flukes
      const spread = (this.rand() - 0.5) * 1.4;
      this.bubblePos[ix] = this.whalePos.x - this.whaleForward.x * (1.2 + this.rand() * 1.1) + spread;
      this.bubblePos[ix + 1] = randomHeight
        ? this.whalePos.y + this.rand() * (WATER_Y - this.whalePos.y - 0.1)
        : this.whalePos.y + (this.rand() - 0.5) * 0.45;
      this.bubblePos[ix + 2] = this.whalePos.z - this.whaleForward.z * (1.2 + this.rand() * 1.1) + (this.rand() - 0.5) * 1.1;
      this.bubbleSizes[i] = 0.04 + this.rand() * 0.065;
      this.bubbleSpeeds[i] = 0.45 + this.rand() * 0.48;
    } else {
      // Submersible thruster & ambient benthic micro-bubbles
      const fromSub = i % 2 === 0;
      if (fromSub) {
        this.bubblePos[ix] = this.subPos.x - this.subForward.x * 0.58 + (this.rand() - 0.5) * 0.14;
        this.bubblePos[ix + 1] = randomHeight ? -2.2 + this.rand() * 5.0 : this.subPos.y + (this.rand() - 0.5) * 0.12;
        this.bubblePos[ix + 2] = this.subPos.z - this.subForward.z * 0.58 + (this.rand() - 0.5) * 0.14;
      } else {
        this.bubblePos[ix] = (this.rand() - 0.5) * 8.6;
        this.bubblePos[ix + 2] = (this.rand() - 0.5) * 8.6;
        this.bubblePos[ix + 1] = randomHeight ? -2.6 + this.rand() * 5.6 : evalSeabedHeight(this.bubblePos[ix], this.bubblePos[ix + 2]) + 0.15;
      }
      this.bubbleSizes[i] = 0.038 + this.rand() * 0.06;
      this.bubbleSpeeds[i] = 0.55 + this.rand() * 0.50;
    }
    this.bubbleAlphas[i] = 0.35 + this.rand() * 0.55;
  }

  /**
   * Graceful sweeping 3D orbital/Lissajous patrol path keeping the 4.4-unit Humpback Whale
   * safely inside the 10x10 glass cube while gliding magnificently past every camera angle!
   */
  sampleWhalePath(t: number, out: THREE.Vector3): THREE.Vector3 {
    const omega = 0.215; // ~29s majestic full grand tour
    const a = t * omega + 0.55;
    // Softly sculpted rounded-square / oval orbital figure with gentle graceful weave
    const x = Math.cos(a) * 2.52 + Math.sin(a * 2.0) * 0.32;
    const z = Math.sin(a) * 2.38 - Math.cos(a * 2.0) * 0.22;
    const y = 1.32 + Math.sin(a * 1.5 + 0.4) * 0.42;
    return out.set(x, y, z);
  }

  /**
   * Deliberate deep-canyon inspection figure-8 path for the mini acrylic research submersible,
   * sweeping its twin volumetric searchlights past the hydrothermal vent, basalt terraces & coral!
   */
  sampleSubPath(t: number, out: THREE.Vector3): THREE.Vector3 {
    const a = t * 0.24 + 1.1;
    const x = Math.sin(a) * 2.15 - 0.15;
    const z = Math.sin(a * 2.0) * 1.15 + 1.15;
    const floorY = evalSeabedHeight(x, z);
    const y = Math.max(floorY + 0.72, -2.02 + Math.sin(t * 0.55) * 0.18);
    return out.set(x, y, z);
  }

  triggerSonar(originLocal?: THREE.Vector3, callbacks?: AudioCallbacks): void {
    const origin = originLocal ? originLocal.clone() : new THREE.Vector3(0, 0.25, 0);
    // Clamp inside cube
    origin.x = Math.max(-WATER_INNER_HALF + 0.5, Math.min(WATER_INNER_HALF - 0.5, origin.x));
    origin.y = Math.max(-3.0, Math.min(WATER_Y - 0.4, origin.y));
    origin.z = Math.max(-WATER_INNER_HALF + 0.5, Math.min(WATER_INNER_HALF - 0.5, origin.z));

    const wave: ActiveSonarWave = {
      originLocal: origin,
      originWorld: origin.clone().add(new THREE.Vector3(0, CUBE_WORLD_Y, 0)),
      radius: 0.08,
      age: 0,
      maxDuration: 3.8,
      strength: 1.0,
      answeredWhale: false,
      chimesTriggered: 0,
    };

    if (this.activeSonars.length >= 3) {
      this.activeSonars.shift();
    }
    this.activeSonars.push(wave);

    const pan = Math.max(-0.85, Math.min(0.85, origin.x / WATER_INNER_HALF));
    callbacks?.onSonarPing(this.simTime, pan);
  }

  step(dt: number, explodeFactor: number, callbacks?: AudioCallbacks): void {
    this.simTime += dt;
    const t = this.simTime;

    // ---------------------------------------------------------------------
    // 1. HUMPBACK WHALE KINEMATICS (POSITION, TANGENT, CURVATURE BANKING)
    // ---------------------------------------------------------------------
    const eps = 0.06;
    this.sampleWhalePath(t - eps, this.tmpPrevPos);
    this.sampleWhalePath(t, this.whalePos);
    this.sampleWhalePath(t + eps, this.tmpNextPos);
    this.sampleWhalePath(t + eps * 2, this.tmpNext2Pos);

    this.tmpT1.subVectors(this.tmpNextPos, this.tmpPrevPos).normalize();
    this.tmpT2.subVectors(this.tmpNext2Pos, this.whalePos).normalize();
    this.whaleForward.copy(this.tmpT1);

    // Smooth turn curvature for subtle hydrodynamic roll banking + spine flex
    this.tmpCross.crossVectors(this.tmpT1, this.tmpT2);
    const targetBank = Math.max(-1.0, Math.min(1.0, this.tmpCross.y * 14.0));
    this.whaleTurnBank += (targetBank - this.whaleTurnBank) * Math.min(1, dt * 3.5);

    // Build whale orientation quaternion (whale geometry faces +Z)
    this.tmpMat.lookAt(this.tmpNextPos, this.whalePos, this.tmpUp);
    this.whaleQuat.setFromRotationMatrix(this.tmpMat);
    // Apply subtle natural roll bank around local forward +Z axis
    const rollQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -this.whaleTurnBank * 0.28);
    this.whaleQuat.multiply(rollQuat);

    // Populate 3 whale body avoidance capsules (head, torso, tail) for live Boids parting!
    this.whaleCapsules[0].copy(this.whalePos).addScaledVector(this.whaleForward, 1.35);
    this.whaleCapsules[1].copy(this.whalePos);
    this.whaleCapsules[2].copy(this.whalePos).addScaledVector(this.whaleForward, -1.35);

    // Whale song luminescence decay + periodic natural ambient whale song
    this.whaleSongGlow = Math.max(0, this.whaleSongGlow - dt * 0.34);
    if (t >= this.nextAmbientWhaleTime) {
      this.whaleSongGlow = 1.0;
      const pan = Math.max(-0.8, Math.min(0.8, this.whalePos.x / 4.2));
      callbacks?.onWhaleSong(t, pan, 0.78);
      this.nextAmbientWhaleTime = t + 6.2 + this.rand() * 2.8;
    }

    // ---------------------------------------------------------------------
    // 2. BIOLUMINESCENT JELLYFISH COLONY (10 LIVING JELLIES)
    // ---------------------------------------------------------------------
    for (let i = 0; i < this.jellyfish.length; i++) {
      const j = this.jellyfish[i];
      const ang = t * j.driftSpeed + j.phaseOffset;
      const pulsePhase = t * 2.15 + j.phaseOffset;
      // Gentle rhythmic upward jet-thrust bob synchronized with bell contraction!
      const jetBob = Math.sin(pulsePhase - 0.8) * 0.14;
      const baseY = explodeFactor > 0.1
        ? THREE.MathUtils.lerp(j.basePos.y, -0.55 + ((i % 3) - 1) * 0.32, explodeFactor)
        : j.basePos.y;

      j.pos.set(
        j.basePos.x + Math.cos(ang) * j.driftRadius,
        baseY + jetBob + Math.sin(t * 0.35 + j.phaseOffset) * 0.24,
        j.basePos.z + Math.sin(ang * 0.85) * j.driftRadius
      );

      // Emit delicate glassy bioluminescent chime on select rhythmic bell contractions
      const cycle = Math.floor(pulsePhase / (Math.PI * 2));
      if (cycle !== j.lastPulseCycle && j.lastPulseCycle >= 0) {
        if ((cycle + i) % 3 === 0) {
          const note = JELLY_CHIME_NOTES[(i + cycle) % JELLY_CHIME_NOTES.length];
          const pan = Math.max(-0.85, Math.min(0.85, j.pos.x / 4.5));
          callbacks?.onJellyChime(t, note, pan, 0.32 + j.scale * 0.22);
        }
      }
      j.lastPulseCycle = cycle;
    }

    // ---------------------------------------------------------------------
    // 3. MINI DEEP-SEA RESEARCH SUBMERSIBLE
    // ---------------------------------------------------------------------
    this.sampleSubPath(t, this.subPos);
    this.sampleSubPath(t + 0.08, this.tmpNextPos);
    this.subForward.subVectors(this.tmpNextPos, this.subPos).normalize();
    // Slight gentle nose-down inspection tilt toward reef & vent
    this.tmpNextPos.y -= 0.012;
    this.tmpMat.lookAt(this.tmpNextPos, this.subPos, this.tmpUp);
    this.subQuat.setFromRotationMatrix(this.tmpMat);
    this.subPropAngle += dt * 11.5;

    // ---------------------------------------------------------------------
    // 4. 3D SONAR RESONANCE PULSES (WAVE EXPANSION + ANSWERING WHALE SONG)
    // ---------------------------------------------------------------------
    const sonarImpulses: SonarImpulse[] = [];
    for (let i = this.activeSonars.length - 1; i >= 0; i--) {
      const s = this.activeSonars[i];
      s.age += dt;
      if (s.age >= s.maxDuration) {
        this.activeSonars.splice(i, 1);
        continue;
      }
      const prog = s.age / s.maxDuration;
      s.radius = 0.1 + s.age * 3.45; // sweeps across entire 10-unit cube in ~3.2s
      s.strength = Math.pow(1.0 - prog, 1.35);
      s.originWorld.set(s.originLocal.x, s.originLocal.y + CUBE_WORLD_Y, s.originLocal.z);

      sonarImpulses.push({
        x: s.originLocal.x,
        y: s.originLocal.y,
        z: s.originLocal.z,
        radius: s.radius,
        strength: s.strength,
      });

      // Trigger cascading bioluminescent jellyfish chimes as the spherical sonar wave sweeps outward!
      const targetChimes = Math.min(4, Math.floor(s.age / 0.32));
      while (s.chimesTriggered < targetChimes) {
        const idx = s.chimesTriggered;
        const note = JELLY_CHIME_NOTES[(idx * 2 + 2) % JELLY_CHIME_NOTES.length];
        const pan = (idx % 2 === 0 ? -0.55 : 0.55) * (0.5 + idx * 0.12);
        callbacks?.onJellyChime(t, note, pan, 0.62);
        s.chimesTriggered++;
      }

      // Answering ethereal Humpback Whale song ~0.68s after Sonar ping!
      if (!s.answeredWhale && s.age >= 0.68) {
        s.answeredWhale = true;
        this.whaleSongGlow = 1.0;
        const pan = Math.max(-0.8, Math.min(0.8, this.whalePos.x / 4.2));
        callbacks?.onWhaleSong(t, pan, 1.0);
        // Push back next ambient whale call so calls breathe musically
        this.nextAmbientWhaleTime = Math.max(this.nextAmbientWhaleTime, t + 5.8);
      }
    }

    // ---------------------------------------------------------------------
    // 5. 360 SILVER SARDINE 3D BOIDS FLOCKING
    // ---------------------------------------------------------------------
    this.boids.step(dt, t, this.whaleCapsules, this.subPos, sonarImpulses, explodeFactor);

    // ---------------------------------------------------------------------
    // 6. RISING MICRO-BUBBLES (VENT + WHALE WAKE + SUBMERSIBLE THRUSTER)
    // ---------------------------------------------------------------------
    const maxY = WATER_Y - 0.12;
    for (let i = 0; i < this.bubbleCount; i++) {
      const ix = i * 3;
      this.bubblePos[ix + 1] += this.bubbleSpeeds[i] * dt;
      // Subtle buoyant helical wobble
      const wobble = Math.sin(t * 3.0 + i * 0.7) * 0.22 * dt;
      const wobbleZ = Math.cos(t * 2.6 + i * 1.1) * 0.22 * dt;
      this.bubblePos[ix] = Math.max(-WATER_INNER_HALF + 0.15, Math.min(WATER_INNER_HALF - 0.15, this.bubblePos[ix] + wobble));
      this.bubblePos[ix + 2] = Math.max(-WATER_INNER_HALF + 0.15, Math.min(WATER_INNER_HALF - 0.15, this.bubblePos[ix + 2] + wobbleZ));

      if (this.bubblePos[ix + 1] >= maxY) {
        this.respawnBubble(i, false);
      }
    }

    // Periodic gentle rising bubble acoustic micro-pops
    if (t >= this.nextBubbleAudioTime) {
      const freq = 340 + this.rand() * 440;
      const pan = (this.rand() - 0.5) * 1.3;
      callbacks?.onBubblePop(t, freq, pan, 0.24 + this.rand() * 0.22);
      this.nextBubbleAudioTime = t + 0.62 + this.rand() * 0.75;
    }
  }

  /**
   * Computes world-space offset for a given depth stratum accounting for CUBE_WORLD_Y & explodeFactor.
   */
  static stratumWorldY(stratum: keyof typeof STRATA_OFFSETS, explodeFactor: number): number {
    return CUBE_WORLD_Y + STRATA_OFFSETS[stratum] * explodeFactor;
  }
}
