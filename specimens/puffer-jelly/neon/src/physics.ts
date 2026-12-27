import * as THREE from 'three';
import { PufferDeformState, PufferSpecimen } from './pufferMesh';
import { BubbleSystem, ClamProp } from './effects';

export interface PhysicsCallbacks {
  onPoke?: (inflation: number) => void;
  onInflateGulp?: (inflation: number) => void;
  onDeflateStart?: () => void;
  onBounce?: (impactSpeed: number, inflation: number, elasticity: number) => void;
  onClamLand?: () => void;
  onClamCrunch?: () => void;
  onInflationSync?: (inflation: number) => void;
}

export interface PufferPhysics {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  inflation: number;
  targetInflation: number;
  elasticity: number;
  squash: number;
  time: number;
  isGrabbed: boolean;
  getDeformState: () => PufferDeformState;
  step: (dt: number) => void;
  poke: (localDir?: THREE.Vector3) => void;
  triggerDeflate: () => void;
  triggerTossBounce: () => void;
  triggerFeedClam: () => void;
  setInflationDirect: (value: number, snap?: boolean) => void;
  setElasticity: (value: number) => void;
  beginGrab: () => void;
  moveGrab: (worldTarget: THREE.Vector3, dt: number) => void;
  releaseGrab: (throwVel: THREE.Vector3) => void;
  reset: () => void;
}

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

function safeNum(v: number, fallback = 0): number {
  return Number.isFinite(v) ? v : fallback;
}

function wrapAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export function createPufferPhysics(
  specimen: PufferSpecimen,
  bubbles: BubbleSystem,
  clam: ClamProp,
  callbacks: PhysicsCallbacks = {}
): PufferPhysics {
  const SUBSTEP = 1 / 120;
  const GRAVITY = -16.8;
  const ARENA_RADIUS = 3.85;

  const pos = new THREE.Vector3(0, specimen.getBottomExtent(0, 0), 0);
  const vel = new THREE.Vector3(0, 0, 0);

  let yaw = 0.24; // charming slight 3/4 portrait turn toward camera!
  let pitch = 0;
  let roll = 0;
  let yawVel = 0;
  let pitchVel = 0;
  let rollVel = 0;

  let inflation = 0;
  let inflationVel = 0;
  let targetInflation = 0;
  let autoDeflateArmed = false;
  let fullPuffHoldTimer = 0;

  let elasticity = 0.78;
  let squash = 0;
  let squashVel = 0;

  let wobblePhase = 0;
  let wobbleAmp = 0;

  const pokeDir = new THREE.Vector3(0, 0.2, 1);
  let pokeDepth = 0;
  let pokeVel = 0;

  let time = 0;
  let accumulator = 0;
  let isGrabbed = false;

  // Facial expressions & choreography timers
  let blinkTimer = 2.4;
  let blink = 0;
  let indignantTimer = 0;
  let indignant = 0;
  let deflating = false;
  let deflateEmitAcc = 0;
  let squint = 0;
  let deflateBlow = 0;
  let happyTimer = 0;
  let happy = 0;
  let chewPhase = 0;
  let finEnergy = 0;
  let tailWag = 0;
  let hopCooldown = 0;

  const deformState: PufferDeformState = {
    inflation: 0,
    squash: 0,
    wobblePhase: 0,
    wobbleAmp: 0,
    pokeDir,
    pokeDepth: 0,
    time: 0,
    blink: 0,
    indignant: 0,
    squint: 0,
    happy: 0,
    chewPhase: 0,
    deflateBlow: 0,
    finEnergy: 0,
    tailWag: 0,
  };

  const syncSpecimenTransform = () => {
    pos.x = clamp(pos.x, -ARENA_RADIUS - 0.5, ARENA_RADIUS + 0.5);
    pos.y = clamp(pos.y, 0.25, 11.0);
    pos.z = clamp(pos.z, -ARENA_RADIUS - 0.5, ARENA_RADIUS + 0.5);

    const idleBob =
      !isGrabbed && Math.abs(vel.y) < 0.08 && pos.y <= specimen.getBottomExtent(inflation, squash) + 0.04
        ? Math.sin(time * 2.4) * 0.014 * (1 - 0.4 * clamp(inflation, 0, 1))
        : 0;

    specimen.root.position.set(pos.x, pos.y + idleBob, pos.z);
    specimen.root.rotation.order = 'YXZ';
    specimen.root.rotation.set(clamp(pitch, -1.2, 1.2), yaw, clamp(roll, -1.2, 1.2));

    deformState.inflation = clamp(inflation, 0, 1.12);
    deformState.squash = clamp(squash, -0.38, 0.48);
    deformState.wobblePhase = wobblePhase;
    deformState.wobbleAmp = clamp(wobbleAmp, 0, 0.14);
    deformState.pokeDepth = clamp(pokeDepth, 0, 0.34);
    deformState.time = time;
    deformState.blink = clamp(blink, 0, 1);
    deformState.indignant = clamp(indignant, 0, 1);
    deformState.squint = clamp(squint, 0, 1);
    deformState.happy = clamp(happy, 0, 1);
    deformState.chewPhase = chewPhase;
    deformState.deflateBlow = clamp(deflateBlow, 0, 1);
    deformState.finEnergy = clamp(finEnergy, 0, 1.2);
    deformState.tailWag = clamp(tailWag, -1, 1);

    specimen.update(deformState);
  };

  const substep = (dt: number) => {
    time += dt;

    // 1) Inflation spring oscillator (juicy balloon overshoot!)
    const prevTarget = targetInflation;
    if (deflating) {
      targetInflation = Math.max(0, targetInflation - dt * 0.68);
      // Emit continuous playful stream of shimmering iridescent micro-bubbles from "o" mouth!
      deflateEmitAcc += dt * (54 + 42 * clamp(inflation, 0, 1));
      if (deflateEmitAcc >= 1) {
        const count = Math.min(8, Math.floor(deflateEmitAcc));
        deflateEmitAcc -= count;
        bubbles.emitBurst(specimen.mouthWorldPos, specimen.mouthWorldDir, count, 1.8, 4.1, 0.055, 0.165);
      }
      // Subtle playful recoil wobble while exhaling!
      wobbleAmp = Math.max(wobbleAmp, 0.045 * clamp(inflation, 0, 1));
      const mouthPush = -0.95 * clamp(inflation, 0, 1);
      vel.x += Math.sin(yaw) * mouthPush * dt;
      vel.z += Math.cos(yaw) * mouthPush * dt;

      if (targetInflation <= 0.001 && inflation <= 0.04) {
        deflating = false;
        targetInflation = 0;
        autoDeflateArmed = false;
      }
    } else if (autoDeflateArmed && targetInflation >= 0.96 && !isGrabbed && !clam.active) {
      fullPuffHoldTimer += dt;
      if (fullPuffHoldTimer >= 7.5) {
        fullPuffHoldTimer = 0;
        physics.triggerDeflate();
      }
    } else {
      fullPuffHoldTimer = 0;
    }

    if (Math.abs(targetInflation - prevTarget) > 1e-4) {
      callbacks.onInflationSync?.(targetInflation);
    }

    const infStiff = deflating ? 52 : 76;
    const infDamp = deflating ? 10.5 : 8.2;
    const infAcc = (targetInflation - inflation) * infStiff - inflationVel * infDamp;
    inflationVel = clamp(inflationVel + infAcc * dt, -6, 6);
    inflation = clamp(inflation + inflationVel * dt, 0, 1.12);

    // 2) Squash-and-stretch elastic spring oscillator (lush juicy rubber-jelly visibility!)
    const el = clamp(elasticity, 0.2, 1.0);
    const squashStiff = 74 + 48 * el;
    const squashDamp = 9.4 - 4.8 * el; // higher elasticity -> juicier lingering jelly bounce!
    const squashAcc = -squash * squashStiff - squashVel * squashDamp;
    squashVel = clamp(squashVel + squashAcc * dt, -14, 14);
    squash = clamp(squash + squashVel * dt, -0.38, 0.48);

    // 3) Jelly harmonic wobble & poke dimple spring
    wobblePhase += dt * (11.5 + 4.5 * el + 3.0 * clamp(inflation, 0, 1));
    wobbleAmp *= Math.exp(-dt * (3.6 - 1.5 * el));
    if (wobbleAmp < 0.0004) wobbleAmp = 0;

    const pokeAcc = -pokeDepth * 190 - pokeVel * 14.5;
    pokeVel = clamp(pokeVel + pokeAcc * dt, -10, 10);
    pokeDepth = clamp(pokeDepth + pokeVel * dt, 0, 0.34);

    // 4) Clam chasing & joyful munching behavior
    if (clam.active && !clam.eaten && !isGrabbed) {
      const dx = clam.pos.x - pos.x;
      const dz = clam.pos.z - pos.z;
      const dist = Math.hypot(dx, dz);
      const desiredYaw = Math.atan2(dx, dz);
      const yawErr = wrapAngle(desiredYaw - yaw);
      yawVel += (yawErr * 16.0 - yawVel * 6.5) * dt;
      finEnergy = Math.max(finEnergy, 0.85);
      tailWag = Math.sin(time * 18.0);

      // Deflate slightly if super puffed so it can scoot over eagerly
      if (targetInflation > 0.35 && !deflating) {
        targetInflation = Math.max(0.15, targetInflation - dt * 0.55);
        callbacks.onInflationSync?.(targetInflation);
      }

      const eatDist = 0.58 + specimen.getFootprintRadius(inflation, 0) * 0.65;
      if (clam.landed && dist <= eatDist) {
        // Happy crunch!!
        clam.crunch();
        happyTimer = 3.2;
        chewPhase = 0;
        vel.x *= 0.25;
        vel.z *= 0.25;
        vel.y = Math.max(vel.y, 2.5);
        squashVel -= 3.2;
        wobbleAmp = Math.max(wobbleAmp, 0.065);
        // Joyful little celebratory sparkle bubbles!
        bubbles.emitBurst(specimen.mouthWorldPos, new THREE.Vector3(0, 1, 0), 16, 1.2, 2.8, 0.035, 0.095);
        callbacks.onClamCrunch?.();
      } else if (clam.landed) {
        // Excited little hops swimming/scooting toward the pastel clam!
        const dirX = dx / Math.max(0.001, dist);
        const dirZ = dz / Math.max(0.001, dist);
        vel.x += (dirX * 3.1 - vel.x) * Math.min(1, dt * 6.5);
        vel.z += (dirZ * 3.1 - vel.z) * Math.min(1, dt * 6.5);
        hopCooldown -= dt;
        const groundY = specimen.getBottomExtent(inflation, squash);
        if (pos.y <= groundY + 0.05 && hopCooldown <= 0) {
          vel.y = 3.1;
          squashVel -= 2.4;
          hopCooldown = 0.38;
        }
      }
    }

    // 5) Rigid body tabletop & gravity physics (when not grabbed)
    const restY = specimen.getBottomExtent(inflation, squash);
    if (!isGrabbed) {
      vel.y += GRAVITY * dt;
      pos.addScaledVector(vel, dt);

      // Tabletop collision & juicy rubber-ball rebound! (Only collide/damp when descending, never cancel upward launch!)
      if (pos.y < restY) {
        pos.y = restY;
        if (vel.y <= 0) {
          const impactSpeed = -vel.y;
          if (impactSpeed > 0.72) {
            // Inflated puffer bounces higher & juicier like a taut crystal rubber ball!
            const puffBounceBonus = 0.14 * clamp(inflation, 0, 1);
            const restitution = clamp(0.28 + 0.56 * el + puffBounceBonus, 0.22, 0.88);
            vel.y = impactSpeed * restitution;

            // Dramatic volume-preserving rubber-jelly impact squash!
            const impactSquash = clamp(impactSpeed * (0.044 + 0.024 * el), 0.10, 0.42);
            squash = Math.max(squash, impactSquash * 0.90);
            squashVel = Math.max(squashVel, impactSquash * 11.5);
            wobbleAmp = Math.max(wobbleAmp, clamp(impactSpeed * 0.013, 0.03, 0.12));

            // Slight comical tilt reaction on bounce
            pitchVel += vel.z * 0.35;
            rollVel -= vel.x * 0.35;

            // Ground sliding friction
            vel.x *= 0.86;
            vel.z *= 0.86;

            callbacks.onBounce?.(impactSpeed, clamp(inflation, 0, 1), el);
          } else {
            vel.y = 0;
            // Smooth tabletop damping
            const tableDrag = Math.exp(-dt * 6.0);
            vel.x *= tableDrag;
            vel.z *= tableDrag;
          }
        }
      } else {
        // Gentle air drag & slight upward stretch ONLY when soaring high in mid-air (never fights landing squash!)
        const airDrag = Math.exp(-dt * 0.35);
        vel.x *= airDrag;
        vel.z *= airDrag;
        if (pos.y > restY + 0.42 && Math.abs(vel.y) > 2.8 && squash < 0.10) {
          const stretchTarget = -clamp(Math.abs(vel.y) * 0.022, 0, 0.22);
          squash += (stretchTarget - squash) * Math.min(1, dt * 6);
        }
      }

      // Soft circular studio boundary so tossed puffer always rebounds gracefully back into frame
      const radial = Math.hypot(pos.x, pos.z);
      if (radial > ARENA_RADIUS) {
        const nx = pos.x / radial;
        const nz = pos.z / radial;
        pos.x = nx * ARENA_RADIUS;
        pos.z = nz * ARENA_RADIUS;
        const outward = vel.x * nx + vel.z * nz;
        if (outward > 0) {
          const wallRest = 0.55 + 0.25 * el;
          vel.x -= (1 + wallRest) * outward * nx;
          vel.z -= (1 + wallRest) * outward * nz;
          wobbleAmp = Math.max(wobbleAmp, 0.05);
        }
      }
    }

    // 6) Orientation & springy upright righting torque
    const targetPitch = isGrabbed ? clamp(-vel.z * 0.05, -0.35, 0.35) : clamp(vel.y * 0.035, -0.22, 0.22);
    const targetRoll = isGrabbed ? clamp(vel.x * 0.05, -0.35, 0.35) : 0;

    pitchVel += ((targetPitch - pitch) * 32 - pitchVel * 6.4) * dt;
    rollVel += ((targetRoll - roll) * 32 - rollVel * 6.4) * dt;
    yawVel *= Math.exp(-dt * 5.2);

    pitch = clamp(pitch + pitchVel * dt, -1.1, 1.1);
    roll = clamp(roll + rollVel * dt, -1.1, 1.1);
    yaw = wrapAngle(yaw + yawVel * dt);

    // 7) Expression state smoothing (blink, indignant O_O, deflate > <, happy ^ ^)
    blinkTimer -= dt;
    if (blinkTimer <= 0) {
      blinkTimer = 3.2 + (Math.sin(time * 7.13) * 0.5 + 0.5) * 2.2;
    }
    const blinkPhase = blinkTimer < 0.16 ? Math.sin((blinkTimer / 0.16) * Math.PI) : 0;
    blink += (blinkPhase - blink) * Math.min(1, dt * 28);

    indignantTimer = Math.max(0, indignantTimer - dt);
    const indTarget = indignantTimer > 0 ? 1 : clamp((inflation - 0.35) / 0.5, 0, 1);
    indignant += (indTarget - indignant) * Math.min(1, dt * 10);

    const squintTarget = deflating ? 1 : 0;
    squint += (squintTarget - squint) * Math.min(1, dt * 14);
    deflateBlow += (squintTarget - deflateBlow) * Math.min(1, dt * 12);

    if (happyTimer > 0) {
      happyTimer = Math.max(0, happyTimer - dt);
      chewPhase += dt * 2.6;
      finEnergy = Math.max(finEnergy, 0.92);
      // Cute happy little rhythmic bounce while chewing clam!
      if (happyTimer > 1.2 && pos.y <= restY + 0.03 && Math.sin(chewPhase * Math.PI * 2) > 0.85) {
        squashVel = Math.max(squashVel, 2.2);
      }
    } else {
      chewPhase = 0;
    }
    const happyTarget = happyTimer > 0 ? 1 : 0;
    happy += (happyTarget - happy) * Math.min(1, dt * 12);

    finEnergy *= Math.exp(-dt * 2.2);
    tailWag *= Math.exp(-dt * 4.5);

    // Step bubbles & clam inside exact same deterministic simulation loop!
    bubbles.step(dt, time);
    clam.step(dt, time, callbacks.onClamLand);
  };

  const physics: PufferPhysics = {
    pos,
    vel,
    get yaw() {
      return yaw;
    },
    set yaw(v: number) {
      yaw = safeNum(v, 0);
    },
    get pitch() {
      return pitch;
    },
    set pitch(v: number) {
      pitch = safeNum(v, 0);
    },
    get roll() {
      return roll;
    },
    set roll(v: number) {
      roll = safeNum(v, 0);
    },
    get inflation() {
      return inflation;
    },
    get targetInflation() {
      return targetInflation;
    },
    get elasticity() {
      return elasticity;
    },
    get squash() {
      return squash;
    },
    get time() {
      return time;
    },
    get isGrabbed() {
      return isGrabbed;
    },

    getDeformState: () => deformState,

    step: (dt: number) => {
      const clampedDt = clamp(dt, 0, 0.08);
      accumulator += clampedDt;
      let steps = 0;
      while (accumulator >= SUBSTEP && steps < 12) {
        substep(SUBSTEP);
        accumulator -= SUBSTEP;
        steps++;
      }
      if (steps === 12) accumulator = 0;
      syncSpecimenTransform();
    },

    poke: (localDir?: THREE.Vector3) => {
      deflating = false;
      happyTimer = 0;
      if (localDir && localDir.lengthSq() > 0.001) {
        pokeDir.copy(localDir).normalize();
      } else {
        pokeDir.set(0.28, 0.22, 0.93).normalize();
      }

      // Juicy localized dimple dent + elastic rebound!
      pokeDepth = 0.24;
      pokeVel = 0.6;

      // Each poke bumps inflation +35% (3 pokes hit 100% taut balloon!)
      const nextTarget = clamp(targetInflation + 0.35, 0, 1);
      targetInflation = nextTarget;
      autoDeflateArmed = nextTarget >= 0.96;
      fullPuffHoldTimer = 0;

      // Juicy overshoot impulse + indignant hop!
      inflationVel += 1.65;
      squashVel += 3.8;
      wobbleAmp = Math.max(wobbleAmp, 0.085);
      indignantTimer = 2.4;
      finEnergy = 1.0;

      // Little startled hop in place
      const restY = specimen.getBottomExtent(inflation, squash);
      if (!isGrabbed && pos.y <= restY + 0.12) {
        vel.y = Math.max(vel.y, 2.2 + 1.2 * nextTarget);
        pitchVel -= 1.8;
        yawVel += (pokeDir.x > 0 ? -1 : 1) * 1.6;
      }

      callbacks.onInflationSync?.(targetInflation);
      callbacks.onPoke?.(targetInflation);
      callbacks.onInflateGulp?.(targetInflation);
      syncSpecimenTransform();
    },

    triggerDeflate: () => {
      happyTimer = 0;
      autoDeflateArmed = false;
      fullPuffHoldTimer = 0;

      // If currently calm (0%), briefly puff a little playfully so Deflate Fizz ALWAYS shows joyous bubbles!
      if (inflation < 0.22 && targetInflation < 0.22) {
        inflation = 0.58;
        targetInflation = 0.58;
      }
      deflating = true;
      deflateEmitAcc = 0;
      finEnergy = 0.95;
      wobbleAmp = Math.max(wobbleAmp, 0.075);

      // Immediate playful initial bubble burst from puckered "o" mouth!
      syncSpecimenTransform();
      bubbles.emitBurst(specimen.mouthWorldPos, specimen.mouthWorldDir, 26, 2.0, 4.4, 0.055, 0.17);
      callbacks.onDeflateStart?.();
    },

    triggerTossBounce: () => {
      deflating = false;
      happyTimer = 0;
      autoDeflateArmed = false;
      isGrabbed = false;

      // Inflate dramatically into a taut crystal jelly ball & toss high across tabletop!
      targetInflation = 0.95;
      inflation = Math.max(inflation, 0.84);
      inflationVel = 0.85;
      indignantTimer = 2.0;
      finEnergy = 1.1;

      // Aim toss cleanly inside the hero open center stage (clear of right-hand specimen card!)
      const toStageX = (-0.28 - pos.x) * 0.65;
      const toStageZ = (0.12 - pos.z) * 0.55;
      vel.set(
        clamp(toStageX, -1.35, 1.35),
        7.8 + 1.5 * elasticity,
        clamp(toStageZ, -1.1, 1.1)
      );
      // Lift cleanly off table on launch so stretched underside clears y=0 smoothly
      pos.y = Math.max(pos.y, specimen.getBottomExtent(inflation, -0.22) + 0.04);
      pitchVel = -2.0;
      rollVel = 1.6;
      squash = -0.22; // stretched upward on launch!
      squashVel = -1.2;
      wobbleAmp = 0.08;

      callbacks.onInflationSync?.(targetInflation);
      callbacks.onInflateGulp?.(targetInflation);
      syncSpecimenTransform();
    },

    triggerFeedClam: () => {
      deflating = false;
      autoDeflateArmed = false;
      isGrabbed = false;

      // Drop pastel seashell nicely in front-right of the puffer inside the studio framing!
      const aheadX = clamp(pos.x + Math.sin(yaw + 0.32) * 1.85, -2.2, 2.2);
      const aheadZ = clamp(pos.z + Math.cos(yaw + 0.32) * 1.85, -1.8, 2.1);
      clam.spawn(aheadX, aheadZ);
      finEnergy = 0.9;
      syncSpecimenTransform();
    },

    setInflationDirect: (value: number, snap = false) => {
      const v = clamp(value, 0, 1);
      deflating = false;
      autoDeflateArmed = false;
      fullPuffHoldTimer = 0;
      targetInflation = v;
      if (snap) {
        inflation = v;
        inflationVel = 0;
        const restY = specimen.getBottomExtent(inflation, squash);
        if (pos.y < restY || Math.abs(vel.y) < 0.05) {
          pos.y = restY;
        }
      } else {
        // Gentle wobble cue when sliding inflation interactively
        wobbleAmp = Math.max(wobbleAmp, 0.024);
      }
      syncSpecimenTransform();
    },

    setElasticity: (value: number) => {
      elasticity = clamp(value, 0.2, 1.0);
    },

    beginGrab: () => {
      isGrabbed = true;
      deflating = false;
      autoDeflateArmed = false;
      vel.set(0, 0, 0);
      finEnergy = 1.0;
      indignantTimer = 1.6;
      squash = -0.14; // cute suspended stretch when picked up!
      wobbleAmp = 0.05;
    },

    moveGrab: (worldTarget: THREE.Vector3, dt: number) => {
      if (!isGrabbed) return;
      const safeDt = Math.max(0.004, Math.min(dt, 0.05));
      const minY = specimen.getBottomExtent(inflation, 0) + 0.12;
      const tx = clamp(worldTarget.x, -ARENA_RADIUS, ARENA_RADIUS);
      const ty = clamp(worldTarget.y, minY, 4.8);
      const tz = clamp(worldTarget.z, -ARENA_RADIUS, ARENA_RADIUS);

      const follow = 1 - Math.exp(-safeDt * 22);
      const prevX = pos.x;
      const prevY = pos.y;
      const prevZ = pos.z;

      pos.x += (tx - pos.x) * follow;
      pos.y += (ty - pos.y) * follow;
      pos.z += (tz - pos.z) * follow;

      vel.set((pos.x - prevX) / safeDt, (pos.y - prevY) / safeDt, (pos.z - prevZ) / safeDt);
      vel.clampLength(0, 14);
      squash = -0.14 - clamp(Math.abs(vel.y) * 0.015, 0, 0.14);
      wobbleAmp = Math.max(wobbleAmp, clamp(vel.length() * 0.008, 0.02, 0.075));
      finEnergy = 1.0;
      syncSpecimenTransform();
    },

    releaseGrab: (throwVel: THREE.Vector3) => {
      if (!isGrabbed) return;
      isGrabbed = false;
      vel.copy(throwVel).clampLength(0, 13.5);
      if (vel.length() > 2.2) {
        pitchVel += vel.z * 0.45;
        rollVel -= vel.x * 0.45;
      }
      wobbleAmp = Math.max(wobbleAmp, 0.065);
    },

    reset: () => {
      isGrabbed = false;
      deflating = false;
      autoDeflateArmed = false;
      fullPuffHoldTimer = 0;
      inflation = 0;
      inflationVel = 0;
      targetInflation = 0;
      elasticity = 0.78;
      squash = 0;
      squashVel = 0;
      wobbleAmp = 0;
      pokeDepth = 0;
      pokeVel = 0;
      yaw = 0.24;
      pitch = 0;
      roll = 0;
      yawVel = 0;
      pitchVel = 0;
      rollVel = 0;
      indignantTimer = 0;
      indignant = 0;
      squint = 0;
      deflateBlow = 0;
      happyTimer = 0;
      happy = 0;
      chewPhase = 0;
      finEnergy = 0;
      tailWag = 0;
      pos.set(0, specimen.getBottomExtent(0, 0), 0);
      vel.set(0, 0, 0);
      bubbles.clear();
      clam.hide();
      callbacks.onInflationSync?.(0);
      syncSpecimenTransform();
    },
  };

  syncSpecimenTransform();
  return physics;
}
