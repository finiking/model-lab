import * as THREE from 'three';
import { PufferAudio } from './audio';
import { PufferCreature, PufferExpressionState } from './pufferCreature';
import { BodyDeformParams, getPufferGroundRadius } from './pufferDeform';
import { StudioProps } from './props';
import { StudioRig } from './studio';
import { COLOURWAYS, ColourwayId, InteractionAction } from './types';

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.max(lo, Math.min(hi, v));
}

function safeFinite(v: number, fallback = 0): number {
  return Number.isFinite(v) ? v : fallback;
}

type FeedPhase = 'idle' | 'seeking' | 'crunching' | 'celebrating';

export class PufferSimulation {
  public colourway: ColourwayId = 'amber';
  public inflation = 0.0;
  public targetInflation = 0.0;
  public inflationVel = 0.0;
  public elasticity = 0.78; // 0.20 .. 1.00
  public halfSpeed = false;
  public showMesh = false;
  public paused = false;
  public simTime = 0.0;

  // Rigid-body + soft-body state
  public readonly pos = new THREE.Vector3(0, 0.71, 0);
  public readonly vel = new THREE.Vector3(0, 0, 0);
  public yaw = 0.52; // classic 3/4 studio macro portrait showing eyes, pout, teardrop & fluttering tail
  public targetYaw = 0.52;
  public pitch = 0;
  public roll = 0;

  // Volume-preserving squash-and-stretch spring
  public squash = 0.0;
  public squashVel = 0.0;

  // Lateral jelly shear wobble
  public wobbleX = 0.0;
  public wobbleZ = 0.0;
  public wobbleVelX = 0.0;
  public wobbleVelZ = 0.0;

  // Localized poke dent wave
  public readonly pokeDir = new THREE.Vector3(0, 0.25, 0.96).normalize();
  public pokeAmp = 0.0;
  public pokeVel = 0.0;
  public pokePhase = 0.0;

  // Grab / lift / toss state
  public isGrabbed = false;
  public readonly grabTarget = new THREE.Vector3();
  private readonly grabPrevPos = new THREE.Vector3();
  private readonly grabSmoothVel = new THREE.Vector3();

  // Expressive animation timers
  private blinkCooldown = 3.2;
  private blinkProgress = 0;
  private indignantTimer = 0;
  private happyTimer = 0;
  private mouthOpenTimer = 0;
  private deflateFizzTimer = 0;
  private bubbleEmitAccum = 0;
  private bubbleSeed = 1;
  private finPhase = 0;

  // Feed Clam sequence
  private feedPhase: FeedPhase = 'idle';
  private feedTimer = 0;
  private hopCooldown = 0;
  private bounceCounter = 0;

  private readonly tmpMouthPos = new THREE.Vector3();
  private readonly tmpMouthFwd = new THREE.Vector3();
  private readonly tmpToClam = new THREE.Vector3();

  public readonly deformParams: BodyDeformParams = {
    inflation: 0,
    squash: 0,
    wobbleX: 0,
    wobbleZ: 0,
    pokeDir: this.pokeDir,
    pokeAmp: 0,
    pokePhase: 0,
    time: 0,
    groundedFactor: 1,
  };

  public readonly exprState: PufferExpressionState = {
    blink: 0,
    indignant: 0,
    happy: 0,
    mouthOpen: 0,
    mouthPurse: 0,
    mouthMunch: 0,
    finSpeed: 8.5,
    finPhase: 0,
  };

  private readonly creature: PufferCreature;
  private readonly props: StudioProps;
  private readonly studio: StudioRig;
  private readonly audio: PufferAudio;
  private onStateChanged?: () => void;

  constructor(
    creature: PufferCreature,
    props: StudioProps,
    studio: StudioRig,
    audio: PufferAudio,
    onStateChanged?: () => void
  ) {
    this.creature = creature;
    this.props = props;
    this.studio = studio;
    this.audio = audio;
    this.onStateChanged = onStateChanged;

    this.snapToRest();
  }

  public setColourway(id: ColourwayId): void {
    if (!COLOURWAYS[id]) return;
    this.colourway = id;
    this.creature.applyPalette(COLOURWAYS[id]);
    this.syncVisuals(0);
    this.onStateChanged?.();
  }

  public setInflationImmediate(val: number): void {
    const norm = val > 1.001 ? val / 100 : val;
    const clamped = clamp(norm, 0, 1);
    this.targetInflation = clamped;
    this.inflation = clamped;
    this.inflationVel = 0;
    this.indignantTimer = clamped > 0.45 ? 1.8 : 0;
    this.creature.snapSpinesToInflation(clamped);

    // Adjust vertical position cleanly so belly never clips floor
    this.syncDeformParams();
    const gr = getPufferGroundRadius(this.deformParams);
    if (this.pos.y < gr + 0.08) {
      this.pos.y = gr;
    }
    this.syncVisuals(0);
    this.onStateChanged?.();
  }

  public setInflationTarget(val: number): void {
    const norm = val > 1.001 ? val / 100 : val;
    this.targetInflation = clamp(norm, 0, 1);
    if (this.targetInflation > 0.4) {
      this.indignantTimer = Math.max(this.indignantTimer, 1.5);
    }
    this.onStateChanged?.();
  }

  public setElasticity(val: number): void {
    const norm = val > 1.001 ? val / 100 : val;
    this.elasticity = clamp(norm, 0.2, 1.0);
    this.onStateChanged?.();
  }

  public setShowMesh(show: boolean): void {
    this.showMesh = show;
    this.creature.setShowMesh(show);
    this.onStateChanged?.();
  }

  public reset(): void {
    this.targetInflation = 0.0;
    this.inflation = 0.0;
    this.inflationVel = 0.0;
    this.elasticity = 0.78;
    this.halfSpeed = false;
    this.showMesh = false;
    this.paused = false;
    this.creature.setShowMesh(false);
    this.props.clearAll();
    this.snapToRest();
    this.onStateChanged?.();
  }

  private snapToRest(): void {
    this.vel.set(0, 0, 0);
    this.yaw = 0.52;
    this.targetYaw = 0.52;
    this.pitch = 0;
    this.roll = 0;
    this.squash = 0;
    this.squashVel = 0;
    this.wobbleX = 0;
    this.wobbleZ = 0;
    this.wobbleVelX = 0;
    this.wobbleVelZ = 0;
    this.pokeAmp = 0;
    this.pokeVel = 0;
    this.indignantTimer = 0;
    this.happyTimer = 0;
    this.mouthOpenTimer = 0;
    this.deflateFizzTimer = 0;
    this.feedPhase = 'idle';
    this.feedTimer = 0;
    this.isGrabbed = false;
    this.creature.snapSpinesToInflation(this.inflation);
    this.syncDeformParams();
    const gr = getPufferGroundRadius(this.deformParams);
    this.pos.set(0, gr, 0);
    this.syncVisuals(0);
  }

  /**
   * Handles poking at a specific local direction (or front-side hero direction by default).
   */
  public triggerPoke(localDir?: THREE.Vector3): void {
    this.feedPhase = 'idle';
    this.happyTimer = 0;
    this.deflateFizzTimer = 0;

    if (localDir) {
      this.pokeDir.copy(localDir).normalize();
    } else {
      this.pokeDir.set(0.28, 0.34, 0.89).normalize();
    }

    // Bump inflation +35% per poke (3 pokes hit full 100% crystal balloon!)
    const wasFull = this.targetInflation >= 0.98;
    this.targetInflation = clamp(this.targetInflation + 0.35, 0, 1.0);
    this.inflationVel += wasFull ? 1.15 : 2.15;

    // Juicy inward poke dent + spring rebound wobble + startled micro-hop
    this.pokeAmp = -0.92;
    this.pokeVel = -1.9;
    this.pokePhase = 0;

    this.squashVel -= 2.4;
    this.wobbleVelX += (Math.random() - 0.5) * 1.4;
    this.wobbleVelZ -= 0.9;
    if (this.pos.y <= getPufferGroundRadius(this.deformParams) + 0.12) {
      this.vel.y = Math.max(this.vel.y, 1.85 + this.targetInflation * 1.15);
    }

    this.indignantTimer = 2.8;
    this.mouthOpenTimer = 0.42;
    this.audio.playInflateGulp(this.targetInflation);
    this.onStateChanged?.();
  }

  public triggerDeflate(): void {
    this.feedPhase = 'idle';
    this.happyTimer = 0;
    const prevInf = Math.max(this.inflation, this.targetInflation);

    // Smoothly deflate all the way back to calm chubby size with joyful bubble stream!
    this.targetInflation = 0.0;
    this.inflationVel = -Math.max(1.2, prevInf * 2.4);
    this.deflateFizzTimer = prevInf > 0.2 ? 1.15 : 0.82;
    this.bubbleEmitAccum = 0;
    this.indignantTimer = 0;

    // Playful recoil wobble while blowing bubbles
    this.wobbleVelZ -= 1.35;
    this.squashVel += 1.65;

    // Immediate opening puff of iridescent micro-bubbles!
    this.syncVisuals(0);
    this.creature.getMouthWorldPosition(this.tmpMouthPos);
    this.creature.getMouthWorldForward(this.tmpMouthFwd);
    this.props.spawnBubbleStream(this.tmpMouthPos, this.tmpMouthFwd, 18, ++this.bubbleSeed);

    this.audio.playDeflateFizz(Math.max(0.55, prevInf));
    this.onStateChanged?.();
  }

  public triggerBounce(): void {
    this.feedPhase = 'idle';
    this.happyTimer = 0;
    this.deflateFizzTimer = 0;
    this.isGrabbed = false;

    // Rapidly inflate into a taut crystal jelly ball & toss high inside the studio!
    this.targetInflation = 0.98;
    this.inflation = Math.max(this.inflation, 0.78);
    this.inflationVel = 2.1;
    this.indignantTimer = 2.6;
    this.mouthOpenTimer = 0.35;

    this.bounceCounter++;
    const sideDir = this.bounceCounter % 2 === 1 ? -1 : 1;
    // Aim nicely toward center so it never leaves camera framing
    const toCenterX = -this.pos.x * 0.45 + sideDir * 0.85;
    const toCenterZ = -this.pos.z * 0.45 + 0.15;

    this.vel.set(
      clamp(toCenterX, -1.65, 1.65),
      5.85 + this.elasticity * 1.45,
      clamp(toCenterZ, -1.25, 1.25)
    );
    this.squash = 0.24; // vertical stretch as it launches upward!
    this.squashVel = 1.4;
    this.wobbleVelX += sideDir * 1.1;

    this.audio.playInflateGulp(0.95);
    this.onStateChanged?.();
  }

  public triggerFeed(): void {
    this.deflateFizzTimer = 0;
    this.isGrabbed = false;

    // Drop glossy pastel baby clam right in front-right of the puffer inside studio view
    const clamTarget = new THREE.Vector3(
      clamp(this.pos.x + (this.pos.x > 0.3 ? -1.15 : 1.15), -1.45, 1.45),
      0,
      clamp(this.pos.z + 1.05, -0.4, 1.55)
    );
    this.props.dropClam(clamTarget);

    // If inflated, eagerly sigh down slightly so it can swim/hop & crunch happily
    if (this.targetInflation > 0.25) {
      this.targetInflation = 0.12;
      this.inflationVel = -1.4;
    }

    this.feedPhase = 'seeking';
    this.feedTimer = 0;
    this.hopCooldown = 0.08;
    this.indignantTimer = 0;
    this.onStateChanged?.();
  }

  public triggerInteraction(action: InteractionAction): void {
    switch (action) {
      case 'poke':
        this.triggerPoke();
        break;
      case 'deflate':
        this.triggerDeflate();
        break;
      case 'bounce':
        this.triggerBounce();
        break;
      case 'feed':
        this.triggerFeed();
        break;
    }
  }

  public beginGrab(worldPos: THREE.Vector3): void {
    this.isGrabbed = true;
    this.feedPhase = 'idle';
    this.grabTarget.copy(worldPos);
    this.grabPrevPos.copy(this.pos);
    this.grabSmoothVel.set(0, 0, 0);
    this.vel.set(0, 0, 0);
    this.squashVel += 2.2; // stretch slightly on lift!
  }

  public moveGrab(worldPos: THREE.Vector3): void {
    if (!this.isGrabbed) return;
    this.grabTarget.set(
      clamp(worldPos.x, -2.9, 2.9),
      clamp(worldPos.y, getPufferGroundRadius(this.deformParams) + 0.04, 4.2),
      clamp(worldPos.z, -2.5, 2.5)
    );
  }

  public releaseGrab(): void {
    if (!this.isGrabbed) return;
    this.isGrabbed = false;
    this.vel.set(
      clamp(this.grabSmoothVel.x * 1.12, -7.5, 7.5),
      clamp(this.grabSmoothVel.y * 1.08, -7.5, 8.8),
      clamp(this.grabSmoothVel.z * 1.12, -7.5, 7.5)
    );
    if (this.vel.length() > 1.8) {
      this.squashVel += 1.8;
    }
  }

  /**
   * Advances simulation deterministically with sub-stepping at 120 Hz (>= 60 Hz, NaN-safe).
   */
  public step(dtSeconds: number, ignorePause = false): void {
    if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return;
    if (this.paused && !ignorePause) return;

    const scaledDt = dtSeconds * (this.halfSpeed && !ignorePause ? 0.5 : 1.0);
    const totalDt = Math.min(scaledDt, 0.25);
    const maxSub = 1 / 120;
    const steps = Math.max(1, Math.ceil(totalDt / maxSub));
    const subDt = totalDt / steps;

    for (let i = 0; i < steps; i++) {
      this.substep(subDt);
    }

    this.syncVisuals(totalDt);
  }

  private substep(dt: number): void {
    this.simTime += dt;

    // 1. Inflation spring dynamics (overshoot bulge on gulp, elastic settle on deflate)
    const infStiff = this.targetInflation > this.inflation ? 54.0 : 28.0;
    const infDamp = this.targetInflation > this.inflation ? 7.2 : 6.4;
    const infAcc = (this.targetInflation - this.inflation) * infStiff - this.inflationVel * infDamp;
    this.inflationVel = clamp(this.inflationVel + infAcc * dt, -14, 14);
    this.inflation = clamp(this.inflation + this.inflationVel * dt, -0.04, 1.11);

    // 2. Poke dent spring & traveling wave
    const pokeAcc = -this.pokeAmp * 115.0 - this.pokeVel * 9.2;
    this.pokeVel = clamp(this.pokeVel + pokeAcc * dt, -24, 24);
    this.pokeAmp = clamp(this.pokeAmp + this.pokeVel * dt, -1.2, 1.2);
    this.pokePhase += dt * 16.5;

    // 3. Volume-preserving squash-and-stretch spring (elasticity controls jelly liveliness!)
    const sqStiff = 56.0 + this.elasticity * 32.0;
    const sqDamp = 5.4 - this.elasticity * 1.6;
    const sqAcc = -this.squash * sqStiff - this.squashVel * sqDamp;
    this.squashVel = clamp(this.squashVel + sqAcc * dt, -18, 18);
    this.squash = clamp(this.squash + this.squashVel * dt, -0.44, 0.42);

    // 4. Lateral jelly shear wobble spring
    const wobStiff = 78.0;
    const wobDamp = 7.4;
    this.wobbleVelX = clamp(this.wobbleVelX + (-this.wobbleX * wobStiff - this.wobbleVelX * wobDamp) * dt, -14, 14);
    this.wobbleVelZ = clamp(this.wobbleVelZ + (-this.wobbleZ * wobStiff - this.wobbleVelZ * wobDamp) * dt, -14, 14);
    this.wobbleX = clamp(this.wobbleX + this.wobbleVelX * dt, -0.26, 0.26);
    this.wobbleZ = clamp(this.wobbleZ + this.wobbleVelZ * dt, -0.26, 0.26);

    // 5. Rigid-body translation, gravity, tabletop bounce, & studio arena containment
    this.syncDeformParams();
    const groundR = getPufferGroundRadius(this.deformParams);

    if (this.isGrabbed) {
      // Smooth spring follow cursor when grabbed + slight lift stretch
      const followRate = 1.0 - Math.exp(-dt * 24.0);
      this.grabPrevPos.copy(this.pos);
      this.pos.lerp(this.grabTarget, followRate);
      const instVx = (this.pos.x - this.grabPrevPos.x) / Math.max(dt, 1e-4);
      const instVy = (this.pos.y - this.grabPrevPos.y) / Math.max(dt, 1e-4);
      const instVz = (this.pos.z - this.grabPrevPos.z) / Math.max(dt, 1e-4);
      const smooth = 1.0 - Math.exp(-dt * 18.0);
      this.grabSmoothVel.x += (instVx - this.grabSmoothVel.x) * smooth;
      this.grabSmoothVel.y += (instVy - this.grabSmoothVel.y) * smooth;
      this.grabSmoothVel.z += (instVz - this.grabSmoothVel.z) * smooth;

      // Subtle hang stretch & inertia wobble while carried
      this.squash += (0.09 - this.squash) * Math.min(1, dt * 8);
      this.wobbleVelX -= clamp(instVx * 0.22, -2.5, 2.5) * dt * 12;
      this.wobbleVelZ -= clamp(instVz * 0.22, -2.5, 2.5) * dt * 12;
    } else {
      // Gravity (buoyant crystal balloon feels delightfully springy!)
      const gravity = 14.8 - clamp(this.inflation, 0, 1) * 1.4;
      this.vel.y -= gravity * dt;

      // Air drag
      const airDrag = Math.exp(-dt * 0.45);
      this.vel.x *= airDrag;
      this.vel.z *= airDrag;

      this.pos.addScaledVector(this.vel, dt);

      // Vertical flight stretch when moving fast through air
      if (this.pos.y > groundR + 0.14) {
        const airStretch = clamp(Math.abs(this.vel.y) * 0.028, 0, 0.22);
        this.squashVel += (airStretch - this.squash) * 18.0 * dt;
      }

      // Tabletop impact & elastic rubber-jelly bounce!
      if (this.pos.y <= groundR) {
        this.pos.y = groundR;
        const impactSpeed = -this.vel.y;
        if (impactSpeed > 0.35) {
          const inf01 = clamp(this.inflation, 0, 1);
          // Calm jelly = denser squishy bounce; Puffed balloon = ultra-bouncy rubber crystal ball!
          const restitution = clamp((0.28 + inf01 * 0.34) + this.elasticity * (0.28 + inf01 * 0.14), 0.16, 0.89);

          // Dramatic juicy inward-compressing impact squash impulse!
          const initSquash = clamp(impactSpeed * (0.036 + this.elasticity * 0.012), 0.05, 0.24);
          this.squash = Math.min(this.squash, -initSquash);
          // Drive squash velocity NEGATIVE so jelly compresses smoothly deeper into peak pancake squash (~34-40%) before rebounding!
          this.squashVel = -clamp(impactSpeed * (0.78 + this.elasticity * 0.28), 1.4, 5.2);

          // Lateral jelly jiggle from horizontal impact velocity
          this.wobbleVelX += clamp(this.vel.x * 0.55, -2.4, 2.4);
          this.wobbleVelZ += clamp(this.vel.z * 0.55, -2.4, 2.4);

          if (impactSpeed > 0.65) {
            this.audio.playBounce(impactSpeed, inf01);
          }

          if (impactSpeed * restitution > 0.52) {
            this.vel.y = impactSpeed * restitution;
            this.vel.x *= 0.86;
            this.vel.z *= 0.86;
          } else {
            this.vel.y = 0;
            this.vel.x *= 0.72;
            this.vel.z *= 0.72;
          }
        } else {
          this.vel.y = 0;
          // Tabletop rolling friction
          const groundFriction = Math.exp(-dt * 5.8);
          this.vel.x *= groundFriction;
          this.vel.z *= groundFriction;
        }
      }

      // Soft invisible photography-studio tabletop arena boundary so puffer stays in hero framing
      const maxRadius = 2.35;
      const radialDist = Math.hypot(this.pos.x, this.pos.z);
      if (radialDist > maxRadius) {
        const nx = this.pos.x / radialDist;
        const nz = this.pos.z / radialDist;
        this.pos.x = nx * maxRadius;
        this.pos.z = nz * maxRadius;
        const vn = this.vel.x * nx + this.vel.z * nz;
        if (vn > 0) {
          this.vel.x -= 1.65 * vn * nx;
          this.vel.z -= 1.65 * vn * nz;
          this.squashVel -= 1.6;
        }
      }
    }

    // 6. Feed Clam autonomous cute swim-hop & crunch sequence
    this.updateFeedSequence(dt, groundR);

    // 7. Gentle attitude tilt (pitch & roll coupled to velocity & wobble)
    const speedXZ = Math.hypot(this.vel.x, this.vel.z);
    if (this.feedPhase === 'idle' && !this.isGrabbed && speedXZ > 0.55) {
      this.targetYaw = Math.atan2(this.vel.x, this.vel.z);
    } else if (this.feedPhase === 'idle' && speedXZ < 0.12 && this.pos.y <= groundR + 0.05) {
      // Gently turn back slightly toward the studio hero 3/4 view when idle
      const angleDiff = Math.atan2(Math.sin(0.52 - this.yaw), Math.cos(0.52 - this.yaw));
      this.yaw += angleDiff * Math.min(1, dt * 0.65);
    }

    if (this.feedPhase !== 'idle' || speedXZ > 0.55) {
      const diff = Math.atan2(Math.sin(this.targetYaw - this.yaw), Math.cos(this.targetYaw - this.yaw));
      this.yaw += diff * Math.min(1, dt * 6.5);
    }

    const targetPitch = clamp(-this.vel.y * 0.045, -0.28, 0.28);
    const targetRoll = clamp(-this.wobbleX * 0.55 - this.vel.x * 0.04, -0.32, 0.32);
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 10);
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 10);

    // 8. Expressive face timers, blinking, fin flutter & deflate bubble emission
    this.indignantTimer = Math.max(0, this.indignantTimer - dt);
    this.happyTimer = Math.max(0, this.happyTimer - dt);
    this.mouthOpenTimer = Math.max(0, this.mouthOpenTimer - dt);

    // Natural blinking every ~3.4s
    this.blinkCooldown -= dt;
    if (this.blinkCooldown <= 0) {
      this.blinkProgress += dt * 7.5;
      if (this.blinkProgress >= Math.PI) {
        this.blinkProgress = 0;
        this.blinkCooldown = 2.8 + (Math.sin(this.simTime * 3.7) * 0.5 + 0.5) * 2.4;
      }
    }

    // Continuous shimmering bubble stream during Deflate Fizz!
    if (this.deflateFizzTimer > 0) {
      this.deflateFizzTimer = Math.max(0, this.deflateFizzTimer - dt);
      this.bubbleEmitAccum += dt * 44.0;
      if (this.bubbleEmitAccum >= 1.0) {
        const count = Math.floor(this.bubbleEmitAccum);
        this.bubbleEmitAccum -= count;
        this.creature.root.position.copy(this.pos);
        this.creature.root.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ');
        this.creature.root.updateMatrixWorld(true);
        this.creature.getMouthWorldPosition(this.tmpMouthPos);
        this.creature.getMouthWorldForward(this.tmpMouthFwd);
        this.props.spawnBubbleStream(this.tmpMouthPos, this.tmpMouthFwd, Math.min(count, 4), ++this.bubbleSeed);
      }
    }

    // High-frequency hummingbird fin flutter (calm ~8 Hz -> puffed/airborne/happy ~23 Hz!)
    const inf01 = clamp(this.inflation, 0, 1);
    const airborneBoost = this.pos.y > groundR + 0.12 ? 9.5 : 0;
    const happyBoost = this.happyTimer > 0 ? 11.0 : 0;
    const targetFinFreq = 8.5 + inf01 * 14.5 + airborneBoost + happyBoost;
    this.exprState.finSpeed += (targetFinFreq - this.exprState.finSpeed) * Math.min(1, dt * 8);
    this.finPhase += dt * this.exprState.finSpeed * Math.PI * 2;
    this.exprState.finPhase = this.finPhase;

    // Update props (floating iridescent bubbles, pastel clam, shell sparkle crumbs)
    this.props.update(dt, this.simTime, () => {
      this.audio.playClamDrop();
    });

    // Strict NaN guard on core state
    this.pos.x = safeFinite(this.pos.x, 0);
    this.pos.y = safeFinite(this.pos.y, groundR);
    this.pos.z = safeFinite(this.pos.z, 0);
    this.vel.x = safeFinite(this.vel.x, 0);
    this.vel.y = safeFinite(this.vel.y, 0);
    this.vel.z = safeFinite(this.vel.z, 0);
    this.inflation = safeFinite(this.inflation, 0);
    this.squash = safeFinite(this.squash, 0);
  }

  private updateFeedSequence(dt: number, groundR: number): void {
    if (this.feedPhase === 'idle') return;
    this.feedTimer += dt;

    if (this.feedPhase === 'seeking') {
      if (!this.props.clamActive) {
        this.feedPhase = 'idle';
        return;
      }
      this.tmpToClam.set(this.props.clamPos.x - this.pos.x, 0, this.props.clamPos.z - this.pos.z);
      const dist = this.tmpToClam.length();
      if (dist > 0.05) {
        this.targetYaw = Math.atan2(this.tmpToClam.x, this.tmpToClam.z);
      }

      // Cute excited jelly hops toward the pastel clam!
      this.hopCooldown -= dt;
      const grounded = this.pos.y <= groundR + 0.04;
      if (dist > 0.85 && grounded && this.hopCooldown <= 0) {
        this.tmpToClam.normalize();
        this.vel.x = this.tmpToClam.x * 2.45;
        this.vel.z = this.tmpToClam.z * 2.45;
        this.vel.y = 2.85;
        this.squashVel += 1.6;
        this.hopCooldown = 0.32;
      }

      if (dist <= 0.92 && this.props.clamPos.y <= 0.25) {
        this.feedPhase = 'crunching';
        this.feedTimer = 0;
        this.vel.multiplyScalar(0.25);
        this.props.crunchClam();
        this.audio.playHappyCrunch();
        this.happyTimer = 3.2;
        this.squashVel -= 2.0;
      }
    } else if (this.feedPhase === 'crunching') {
      if (this.feedTimer >= 0.48) {
        this.feedPhase = 'celebrating';
        this.feedTimer = 0;
        // Two joyful celebratory hops!
        this.vel.y = 3.25;
        this.squashVel += 2.2;
      }
    } else if (this.feedPhase === 'celebrating') {
      const grounded = this.pos.y <= groundR + 0.04;
      if (this.feedTimer > 0.55 && this.feedTimer < 0.72 && grounded) {
        this.vel.y = 2.65;
        this.squashVel += 1.8;
      }
      if (this.feedTimer > 2.4) {
        this.feedPhase = 'idle';
      }
    }
  }

  private syncDeformParams(): void {
    this.deformParams.inflation = this.inflation;
    this.deformParams.squash = this.squash;
    this.deformParams.wobbleX = this.wobbleX;
    this.deformParams.wobbleZ = this.wobbleZ;
    this.deformParams.pokeDir.copy(this.pokeDir);
    this.deformParams.pokeAmp = this.pokeAmp;
    this.deformParams.pokePhase = this.pokePhase;
    this.deformParams.time = this.simTime;
    const gr = getPufferGroundRadius(this.deformParams);
    this.deformParams.groundedFactor = clamp(1.0 - (this.pos.y - gr) / 0.28, 0, 1);
  }

  public syncVisuals(dt: number): void {
    this.syncDeformParams();
    const inf01 = clamp(this.inflation, 0, 1);

    // Update expression state
    this.exprState.blink = this.blinkProgress > 0 ? Math.sin(this.blinkProgress) : 0;
    this.exprState.indignant = clamp(Math.max(this.indignantTimer / 1.2, (inf01 - 0.35) / 0.65), 0, 1);
    this.exprState.happy = clamp(this.happyTimer / 0.85, 0, 1);
    this.exprState.mouthOpen = clamp(this.mouthOpenTimer / 0.32, 0, 1);
    this.exprState.mouthPurse = clamp(this.deflateFizzTimer / 0.45, 0, 1);
    this.exprState.mouthMunch = this.feedPhase === 'crunching' ? clamp(1.0 - this.feedTimer / 0.52, 0, 1) : 0;

    // Apply world transform to puffer root
    this.creature.root.position.copy(this.pos);
    this.creature.root.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ');

    const groundR = this.creature.syncVisuals(this.deformParams, this.exprState, dt);

    // Update dynamic studio contact shadow & translucent jelly caustic glow underneath!
    this.studio.updateCausticAndShadow({
      x: this.pos.x,
      y: this.pos.y,
      z: this.pos.z,
      groundRadius: groundR,
      inflation: inf01,
      squash: this.squash,
      time: this.simTime,
      palette: COLOURWAYS[this.colourway],
    });
  }
}
