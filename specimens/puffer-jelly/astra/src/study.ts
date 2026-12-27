import * as THREE from 'three';

export const SKIN_COLUMNS = 120;
export const SKIN_ROWS = 78;

export const editions = {
  amber: {
    name: 'Amber Spot',
    back: '#e78828',
    side: '#ffc66a',
    belly: '#fff0d4',
    spot: '#843d1b',
    fin: '#e99945',
    cheek: '#ed826d',
    accent: '#b66023',
    soft: '#f5e3cb',
  },
  sakura: {
    name: 'Sakura Pearl',
    back: '#ea8daf',
    side: '#ffccd2',
    belly: '#fff1e7',
    spot: '#b45772',
    fin: '#f3a8b7',
    cheek: '#fa9893',
    accent: '#ac5870',
    soft: '#f6e1e6',
  },
  lagoon: {
    name: 'Lagoon Jelly',
    back: '#50bbd1',
    side: '#a3e5e4',
    belly: '#edf4df',
    spot: '#336d9e',
    fin: '#6bd3d4',
    cheek: '#ecb1a1',
    accent: '#407d8d',
    soft: '#dfeeed',
  },
  milk: {
    name: 'Milk Matcha',
    back: '#d5d1ab',
    side: '#f1eacf',
    belly: '#fff3db',
    spot: '#68674e',
    fin: '#d8cda8',
    cheek: '#eca38e',
    accent: '#83745a',
    soft: '#eee8d9',
  },
} as const;
export type Edition = keyof typeof editions;
export type Action = 'poke' | 'deflate' | 'bounce' | 'feed';
export type Options = {
  colourway?: Edition;
  inflation?: number;
  elasticity?: number;
  halfSpeed?: boolean;
  showMesh?: boolean;
  paused?: boolean;
  time?: number;
};
export const clamp = THREE.MathUtils.clamp;
export const mix = THREE.MathUtils.lerp;
export function smooth(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
export function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// An axial deformation field keeps the skin, sockets, fins and spine roots registered.
export function surface(
  x: number,
  y: number,
  z: number,
  p: number,
  pos: THREE.Vector3,
  normal: THREE.Vector3,
) {
  const q = 1 - p, a = q * 1.15 * (.97 + .15 * z - .135 * z * z) + p * 1.46;
  const b = q * .923 * (.99 + .085 * z - .065 * z * z) + p * 1.435, c = 1.34 * q + 1.46 * p;
  const flat = Math.max(0, -y - .52), lift = .15 * q;
  const da = q * 1.15 * (.15 - .27 * z), db = q * .923 * (.085 - .13 * z);
  pos.set(x * a, y * b + .036 * q * z + lift * flat * flat, z * c);
  const nx = x / a, ny = y / (b - 2 * lift * flat);
  const cx = Math.abs(x) - .54, cy = y + .13, cz = z - .83;
  const cheek = (.027 + .146 * p) * Math.exp(-28 * cx * cx - 44 * cy * cy - 23 * cz * cz);
  const muzzle = .100 * Math.exp(-24 * x * x - 36 * (y + .115) * (y + .115) - 35 * (z - 1) * (z - 1));
  pos.z += muzzle;
  pos.x += x * cheek;
  pos.y += y * cheek;
  pos.z += z * cheek;
  normal.set(
    nx + Math.sign(x) * cx * 56 * cheek / a + x * 48 * muzzle / a,
    ny + cy * 88 * cheek / b + (y + .115) * 72 * muzzle / b,
    (z - nx * x * da - ny * (y * db + .036 * q)) / c + cz * 46 * cheek / c,
  ).normalize();
}
export function support(p: number) {
  return mix(.875, 1.43, p);
}
export type Sfx = (kind: 'gulp' | 'fizz' | 'impact' | 'crunch', amount: number) => void;
export interface Bubble {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  age: number;
  life: number;
  phase: number;
}
export class Simulation {
  time = 0;
  p = 0;
  target = 0;
  pv = 0;
  elasticity = .76;
  halfSpeed = false;
  paused = false;
  showMesh = false;
  edition: Edition = 'amber';
  x = 0;
  z = 0;
  altitude = 0;
  vx = 0;
  vz = 0;
  vy = 0;
  squash = 0;
  squashV = 0;
  roll = 0;
  rollV = 0;
  contact = 0;
  rebound = 0;
  cameraLift = 0;
  yaw = 0;
  yawV = 0;
  held = false;
  holdClock = 0;
  autoDeflate = false;
  gulp = 0;
  fizz = 0;
  happy = 0;
  feeding = -1;
  clamX = -1.45;
  clamZ = .6;
  clamY = 0;
  clamVisible = false;
  chomps = 0;
  impacts = 0;
  emitted = 0;
  bubbles: Bubble[] = [];
  private bubbleCredit = 0;
  private rng = randomSource(808);
  private accumulator = 0;
  onSound: Sfx = () => {};
  onFixedStep: (dt: number) => void = () => {};
  private mouth = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private euler = new THREE.Euler();
  resetMotion(time = 0) {
    this.time = time;
    this.x =
      this.z =
      this.altitude =
      this.vx =
      this.vy =
      this.vz =
        0;
    this.squash =
      this.squashV =
      this.roll =
      this.rollV =
      this.yaw =
      this.yawV =
      this.contact =
      this.rebound =
      this.cameraLift =
        0;
    this.held = this.autoDeflate = this.clamVisible = false;
    this.holdClock =
      this.fizz =
      this.gulp =
      this.happy =
        0;
    this.feeding = -1;
    this.bubbles.length = 0;
    this.accumulator = this.bubbleCredit = 0;
    this.impacts = this.chomps = this.emitted = 0;
    this.target = this.p;
    this.pv = 0;
    this.rng = randomSource(808);
  }
  trigger(action: Action) {
    if (action === 'poke') {
      this.target = Math.min(1, this.target + .35);
      this.pv += .37;
      this.gulp = 1;
      this.rollV -= .32;
      this.squashV += .9;
      this.autoDeflate = true;
      this.holdClock = 0;
      this.onSound('gulp', .5 + .42 * this.target);
    } else if (action === 'deflate') {
      this.target = 0;
      this.pv = Math.min(this.pv, -.18);
      this.fizz = 1.6;
      this.bubbleCredit = 3;
      this.autoDeflate = false;
      this.holdClock = 0;
      this.rollV += .44;
      this.squashV -= .45;
      this.onSound('fizz', .86);
    } else if (action === 'bounce') {
      this.held = false;
      this.target = 1;
      this.autoDeflate = true;
      this.holdClock = 0;
      this.gulp = 1;
      this.contact = this.rebound = 0;
      this.vy = 6.75;
      this.vx = this.x > .2 ? -1.28 : 1.28;
      this.vz = -.20;
      this.rollV = -this.vx * .66;
      this.squashV -= .95;
      this.onSound('gulp', .82);
    } else if (action === 'feed') {
      this.feeding = 0;
      this.happy = 0;
      this.clamVisible = true;
      this.clamX = clamp(this.x - 1.94, -2.76, .2);
      this.clamZ = this.z + .86;
      this.clamY = 2.25;
    }
  }
  advance(dt: number) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.accumulator += Math.min(dt, 30) * (this.halfSpeed ? .5 : 1);
    const h = 1 / 120;
    while (this.accumulator + 1e-10 >= h) {
      this.step(h);
      this.onFixedStep(h);
      this.accumulator = Math.max(0, this.accumulator - h);
    }
  }
  pose(position: THREE.Vector3, rotation: THREE.Euler, scale: THREE.Vector3) {
    const breath = .007 * Math.sin(this.time * 2.3) * (1 - .7 * this.p);
    const sy = clamp(1 - this.squash + breath, .64, 1.21), lateral = 1 / Math.sqrt(sy);
    scale.set(lateral, sy, lateral);
    rotation.set(
      -.026 + .025 * Math.sin(this.time * 2.1) + .022 * this.gulp,
      -.69 + this.yaw + .018 * Math.sin(this.time * 1.1),
      this.roll + .013 * Math.sin(this.time * 1.9),
      'YXZ',
    );
    position.set(this.x, support(this.p) * sy + this.altitude + .012, this.z);
  }
  private posePos = new THREE.Vector3();
  private poseScale = new THREE.Vector3();
  mouthWorld(out: THREE.Vector3) {
    this.pose(this.posePos, this.euler, this.poseScale);
    this.q.setFromEuler(this.euler);
    return out.set(0, -.095, 1.34 + .12 * this.p + .181).multiply(this.poseScale).applyQuaternion(this.q)
      .add(this.posePos);
  }
  private emit() {
    this.mouthWorld(this.mouth);
    const rand = this.rng, speed = mix(1.10, 3.55, rand()), az = -.83 + this.yaw + (rand() - .5) * .75;
    this.bubbles.push({
      x: this.mouth.x,
      y: this.mouth.y + (rand() - .5) * .04,
      z: this.mouth.z,
      vx: Math.sin(az) * speed,
      vy: mix(.10, 1.02, rand()),
      vz: Math.cos(az) * speed,
      r: .028 + .105 * Math.pow(rand(), 1.9),
      age: 0,
      life: 1.05 + rand() * 1.42,
      phase: rand() * 6.283,
    });
    this.emitted++;
  }
  private step(h: number) {
    this.time += h;
    const kp = this.target < this.p ? 19 : 34, kd = this.target < this.p ? 6.2 : 7.7;
    this.pv += (kp * (this.target - this.p) - kd * this.pv) * h;
    this.p = clamp(this.p + this.pv * h, 0, 1.035);
    if (this.p === 0 && this.pv < 0) this.pv = 0;
    if (Math.abs(this.p - this.target) < .0002 && Math.abs(this.pv) < .003) {
      this.p = this.target;
      this.pv = 0;
    }
    if (this.autoDeflate && this.target === 1 && this.p > .985) {
      this.holdClock += h;
      if (this.holdClock > 6.2) this.trigger('deflate');
    }
    this.gulp = Math.max(0, this.gulp - h * 1.65);
    this.happy = Math.max(0, this.happy - h * .67);
    if (this.feeding >= 0) {
      this.feeding += h;
      const f = this.feeding;
      if (f < .55) this.clamY = Math.max(.24, 2.25 - 7.1 * f * f);
      if (f >= .55 && f < 1.27 && !this.held) {
        if (f - h < .55) {
          this.vy = 2.8;
          this.onSound('impact', .22);
        }
        this.vx += ((this.clamX + .70 - this.x) * 15 - this.vx * 3.3) * h;
        this.vz += ((this.clamZ - .65 - this.z) * 15 - this.vz * 3.3) * h;
      }
      if (f >= 1.30 && this.clamVisible) {
        this.clamVisible = false;
        this.happy = 1;
        this.vx *= .18;
        this.vz *= .22;
        this.squashV += 1.35;
        this.rollV += .52;
        this.onSound('crunch', .86);
        this.chomps++;
      }
      if (f > 2.9) this.feeding = -1;
    }
    if (!this.held) {
      if (this.altitude <= 0 && this.vy < 0) this.vy = 0;
      if (this.contact > 0) {
        this.contact = Math.max(0, this.contact - h);
        if (this.contact === 0) {
          this.vy = this.rebound;
          this.rebound = 0;
        }
      }
      const airborne = this.altitude > .00001 || this.vy > 0;
      if (airborne) {
        this.vy -= 16.5 * h;
        this.altitude += this.vy * h;
        if (this.altitude <= 0) {
          const speed = -this.vy;
          this.altitude = 0;
          this.vy = 0;
          this.rebound = speed * (.18 + .54 * this.elasticity + .12 * this.p);
          if (speed > .45) {
            this.impacts++;
            this.squashV += Math.min(7.2, speed * (.61 + .48 * this.elasticity));
            this.rollV -= this.vx * .26;
            this.onSound('impact', Math.min(1, speed / 6.2));
          }
          if (this.rebound > .58) this.contact = clamp(.045 + .013 * speed, .05, .101);
          else this.rebound = 0;
          this.vx *= .79;
          this.vz *= .76;
        }
      } else if (!this.clamVisible) {
        this.vx += (-this.x * 1.28 - this.vx * 1.6) * h;
        this.vz += (-this.z * 1.4 - this.vz * 1.7) * h;
      }
      this.x = clamp(this.x + this.vx * h, -2.35, 2.35);
      this.z = clamp(this.z + this.vz * h, -1.6, 1.9);
    }
    if (!this.held) {
      this.cameraLift += (this.altitude * .65 - this.cameraLift) * (1 - Math.exp(-8.5 * h));
    }
    const stretch = this.held ? -.042 : -Math.min(.105, Math.abs(this.vy) * .018);
    this.squashV += ((stretch - this.squash) * 155 - this.squashV * (12.5 - 3 * this.elasticity)) * h;
    this.squash = clamp(this.squash + this.squashV * h, -.175, .35);
    this.rollV += (-this.roll * 27 - this.rollV * 4.2) * h;
    this.roll = clamp(this.roll + this.rollV * h, -.5, .5);
    this.yawV += (-this.yaw * 15 - this.yawV * 4) * h;
    this.yaw = clamp(this.yaw + this.yawV * h, -.55, .55);
    if (this.fizz > 0) {
      this.fizz = Math.max(0, this.fizz - h);
      this.bubbleCredit += h * (17 + 32 * this.fizz / 1.6);
      while (this.bubbleCredit >= 1) {
        this.bubbleCredit--;
        if (this.bubbles.length < 95) this.emit();
      }
    }
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.age += h;
      if (b.age >= b.life) {
        this.bubbles.splice(i, 1);
        continue;
      }
      b.vx += (-b.vx * .84 + .17 * Math.sin(this.time * 6 + b.phase)) * h;
      b.vz -= b.vz * .77 * h;
      b.vy += (.68 + .16 * Math.sin(this.time * 5 + b.phase) - b.vy * .18) * h;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.z += b.vz * h;
    }
  }
}
