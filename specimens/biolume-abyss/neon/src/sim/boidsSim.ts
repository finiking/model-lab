import * as THREE from 'three';
import { WATER_INNER_HALF, WATER_Y } from './constants';
import { evalSeabedHeight } from './waveMath';

export interface SonarImpulse {
  x: number;
  y: number;
  z: number;
  radius: number;
  strength: number;
}

/**
 * Genuine Real-Time 3D Boids Flocking Engine for 360 Silver Sardines:
 *  - Separation, Alignment, Cohesion
 *  - Soft cube-wall & seabed containment
 *  - Active 3-capsule Humpback Whale avoidance (mesmerizing parting silver ribbons!)
 *  - Submersible avoidance + 3D Sonar Pulse radial scatter & graceful reformation
 *  - Cleanly compacts vertically into Stratum 2 (-120m) during 4-Strata Exploded View
 */
export class SardineBoidsSim {
  readonly count: number;
  readonly pos: Float32Array;
  readonly vel: Float32Array;
  readonly phases: Float32Array;
  readonly speeds: Float32Array;
  readonly scales: Float32Array;

  private readonly dummy = new THREE.Object3D();
  private readonly lookTarget = new THREE.Vector3();

  constructor(count = 360) {
    this.count = count;
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.phases = new Float32Array(count);
    this.speeds = new Float32Array(count);
    this.scales = new Float32Array(count);

    // Deterministic PRNG for consistent organic initial baitball torus
    let rng = 9048123;
    const rand = () => {
      rng = (rng * 1664525 + 1013904223) >>> 0;
      return rng / 0xffffffff;
    };

    for (let i = 0; i < count; i++) {
      const ang = rand() * Math.PI * 2;
      const r = 1.65 + (rand() - 0.5) * 2.15;
      const y = 0.65 + (rand() - 0.5) * 1.65;
      this.pos[i * 3 + 0] = Math.cos(ang) * r;
      this.pos[i * 3 + 1] = y;
      this.pos[i * 3 + 2] = Math.sin(ang) * r;

      // Tangent schooling velocity
      const spd = 1.65 + rand() * 0.55;
      this.vel[i * 3 + 0] = -Math.sin(ang) * spd;
      this.vel[i * 3 + 1] = (rand() - 0.5) * 0.25;
      this.vel[i * 3 + 2] = Math.cos(ang) * spd;

      this.phases[i] = rand() * Math.PI * 2;
      this.speeds[i] = 12.5 + rand() * 5.5;
      this.scales[i] = 0.82 + rand() * 0.42;
    }
  }

  step(
    dt: number,
    time: number,
    whaleCapsules: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3],
    subPos: THREE.Vector3,
    sonars: readonly SonarImpulse[],
    explodeFactor: number
  ): void {
    const n = this.count;
    const pos = this.pos;
    const vel = this.vel;

    const sepDistSq = 0.48 * 0.48;
    const alignDistSq = 1.45 * 1.45;
    const cohDistSq = 2.05 * 2.05;

    // Slowly migrating swirling baitball center inside upper-mid pelagic basin
    const attractX = Math.cos(time * 0.26) * 2.25;
    const attractZ = Math.sin(time * 0.34) * 2.15;
    const attractY = 1.38 + Math.sin(time * 0.42) * 0.35;

    const boundX = WATER_INNER_HALF - 0.62;
    const minY = explodeFactor > 0.15 ? 0.55 : -1.55;
    const maxY = WATER_Y - 0.72;

    const minSpeed = 1.38;
    const maxSpeed = 3.15;

    for (let i = 0; i < n; i++) {
      const ix = i * 3;
      const px = pos[ix];
      const py = pos[ix + 1];
      const pz = pos[ix + 2];
      let vx = vel[ix];
      let vy = vel[ix + 1];
      let vz = vel[ix + 2];

      let sepX = 0, sepY = 0, sepZ = 0, sepCount = 0;
      let aliX = 0, aliY = 0, aliZ = 0, aliCount = 0;
      let cohX = 0, cohY = 0, cohZ = 0, cohCount = 0;

      // Fast strided neighbor scan (checks 90 evenly spaced flockmates per fish per frame for silky 60fps)
      const stride = 4;
      const offset = i % stride;
      for (let j = offset; j < n; j += stride) {
        if (j === i) continue;
        const jx = j * 3;
        const dx = px - pos[jx];
        const dy = py - pos[jx + 1];
        const dz = pz - pos[jx + 2];
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq > cohDistSq || dSq < 0.00001) continue;

        if (dSq < sepDistSq) {
          const inv = 1.0 / (Math.sqrt(dSq) + 0.05);
          sepX += dx * inv;
          sepY += dy * inv;
          sepZ += dz * inv;
          sepCount++;
        }
        if (dSq < alignDistSq) {
          aliX += vel[jx];
          aliY += vel[jx + 1];
          aliZ += vel[jx + 2];
          aliCount++;
        }
        cohX += pos[jx];
        cohY += pos[jx + 1];
        cohZ += pos[jx + 2];
        cohCount++;
      }

      let ax = 0, ay = 0, az = 0;
      if (sepCount > 0) {
        ax += (sepX / sepCount) * 3.1;
        ay += (sepY / sepCount) * 3.1;
        az += (sepZ / sepCount) * 3.1;
      }
      if (aliCount > 0) {
        ax += (aliX / aliCount - vx) * 1.45;
        ay += (aliY / aliCount - vy) * 1.45;
        az += (aliZ / aliCount - vz) * 1.45;
      }
      if (cohCount > 0) {
        ax += (cohX / cohCount - px) * 0.92;
        ay += (cohY / cohCount - py) * 0.92;
        az += (cohZ / cohCount - pz) * 0.92;
      }

      // Gentle schooling vortex ribbon around moving pelagic anchor
      const toAx = attractX - px;
      const toAy = attractY - py;
      const toAz = attractZ - pz;
      const distA = Math.hypot(toAx, toAz) + 0.01;
      // Pull softly inward + swirl tangentially
      ax += toAx * 0.42 + (-toAz / distA) * 0.72;
      ay += toAy * (explodeFactor > 0.15 ? 2.2 : 0.75);
      az += toAz * 0.42 + (toAx / distA) * 0.72;

      // Active Humpback Whale predator avoidance across 3 live spine capsules (parting ribbons!)
      for (let c = 0; c < 3; c++) {
        const wc = whaleCapsules[c];
        const dx = px - wc.x;
        const dy = py - wc.y;
        const dz = pz - wc.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        const avoidR = c === 1 ? 2.15 : 1.75;
        if (dSq < avoidR * avoidR && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const push = Math.pow(1.0 - d / avoidR, 1.5) * 11.5;
          ax += (dx / d) * push;
          ay += (dy / d) * push * 0.85;
          az += (dz / d) * push;
        }
      }

      // Submersible gentle avoidance
      {
        const dx = px - subPos.x;
        const dy = py - subPos.y;
        const dz = pz - subPos.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < 1.35 * 1.35 && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const push = (1.0 - d / 1.35) * 6.0;
          ax += (dx / d) * push;
          ay += (dy / d) * push;
          az += (dz / d) * push;
        }
      }

      // 3D Sonar Resonance wavefront radial scatter!
      for (let s = 0; s < sonars.length; s++) {
        const sn = sonars[s];
        if (sn.strength <= 0.02) continue;
        const dx = px - sn.x;
        const dy = py - sn.y;
        const dz = pz - sn.z;
        const d = Math.hypot(dx, dy, dz) + 0.001;
        const waveGap = Math.abs(d - sn.radius);
        if (waveGap < 1.1) {
          const impulse = (1.0 - waveGap / 1.1) * sn.strength * 14.0;
          ax += (dx / d) * impulse;
          ay += (dy / d) * impulse * 0.65;
          az += (dz / d) * impulse;
        }
      }

      // Soft optical-glass cube wall & seabed/surface containment
      const wallMargin = 0.85;
      if (px > boundX - wallMargin) ax -= (px - (boundX - wallMargin)) * 6.5;
      if (px < -boundX + wallMargin) ax += (-boundX + wallMargin - px) * 6.5;
      if (pz > boundX - wallMargin) az -= (pz - (boundX - wallMargin)) * 6.5;
      if (pz < -boundX + wallMargin) az += (-boundX + wallMargin - pz) * 6.5;

      const floorY = Math.max(minY, evalSeabedHeight(px, pz) + 0.72);
      if (py < floorY + 0.55) ay += (floorY + 0.55 - py) * 7.2;
      if (py > maxY - 0.55) ay -= (py - (maxY - 0.55)) * 7.2;

      vx += ax * dt;
      vy += ay * dt;
      vz += az * dt;

      // Clamp speed within naturalistic sardine swim speed range
      const spd = Math.hypot(vx, vy, vz);
      if (spd > maxSpeed) {
        const k = maxSpeed / spd;
        vx *= k; vy *= k; vz *= k;
      } else if (spd < minSpeed && spd > 0.0001) {
        const k = minSpeed / spd;
        vx *= k; vy *= k; vz *= k;
      }
      // Slight vertical damping so sardines swim predominantly horizontally like a real school
      vy *= 0.985;

      let nx = px + vx * dt;
      let ny = py + vy * dt;
      let nz = pz + vz * dt;

      // Hard safety clamp strictly inside glass cube
      nx = Math.max(-boundX, Math.min(boundX, nx));
      nz = Math.max(-boundX, Math.min(boundX, nz));
      ny = Math.max(floorY, Math.min(maxY, ny));

      pos[ix] = nx;
      pos[ix + 1] = ny;
      pos[ix + 2] = nz;
      vel[ix] = vx;
      vel[ix + 1] = vy;
      vel[ix + 2] = vz;
    }
  }

  writeToInstancedMesh(mesh: THREE.InstancedMesh): void {
    const n = this.count;
    const pos = this.pos;
    const vel = this.vel;
    const scales = this.scales;
    const dummy = this.dummy;
    const target = this.lookTarget;

    for (let i = 0; i < n; i++) {
      const ix = i * 3;
      const px = pos[ix];
      const py = pos[ix + 1];
      const pz = pos[ix + 2];
      dummy.position.set(px, py, pz);
      target.set(px + vel[ix], py + vel[ix + 1], pz + vel[ix + 2]);
      dummy.lookAt(target);
      const s = scales[i];
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}
