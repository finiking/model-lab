import * as THREE from 'three';
import { createBubbleMaterial } from './pufferShaders';

interface BubbleParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  baseRadius: number;
  wobblePhase: number;
  wobbleFreq: number;
}

interface CrumbParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  age: number;
  maxAge: number;
  scale: number;
}

/**
 * Shimmering iridescent micro-bubbles for Deflate Fizz + glossy pastel baby clam prop
 * & shell sparkle confetti for Feed Clam.
 */
export class StudioProps {
  public readonly group = new THREE.Group();

  // Iridescent micro-bubbles
  private readonly maxBubbles = 96;
  private readonly bubbles: BubbleParticle[] = [];
  private readonly bubbleGeo: THREE.SphereGeometry;
  private readonly bubbleMat: THREE.ShaderMaterial;
  private readonly bubbleMesh: THREE.InstancedMesh;

  // Glossy pastel seashell clam prop
  public readonly clamGroup = new THREE.Group();
  private readonly clamTopPivot = new THREE.Group();
  private readonly clamBottomPivot = new THREE.Group();
  private readonly clamPearl: THREE.Mesh;
  public clamActive = false;
  public clamPos = new THREE.Vector3();
  public clamVel = new THREE.Vector3();
  private clamAge = 0;

  // Shell sparkle confetti when puffer crunches the clam
  private readonly maxCrumbs = 28;
  private readonly crumbs: CrumbParticle[] = [];
  private readonly crumbGeo: THREE.OctahedronGeometry;
  private readonly crumbMat: THREE.MeshPhysicalMaterial;
  private readonly crumbMesh: THREE.InstancedMesh;

  private readonly tmpMat4 = new THREE.Matrix4();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly zeroMat4 = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor() {
    // 1. Iridescent Micro-Bubbles InstancedMesh
    this.bubbleGeo = new THREE.SphereGeometry(1, 18, 14);
    this.bubbleMat = createBubbleMaterial();
    this.bubbleMesh = new THREE.InstancedMesh(this.bubbleGeo, this.bubbleMat, this.maxBubbles);
    this.bubbleMesh.renderOrder = 6;
    this.bubbleMesh.frustumCulled = false;

    for (let i = 0; i < this.maxBubbles; i++) {
      this.bubbles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        age: 0,
        maxAge: 2.2,
        baseRadius: 0.06,
        wobblePhase: i * 0.73,
        wobbleFreq: 3.2,
      });
      this.bubbleMesh.setMatrixAt(i, this.zeroMat4);
    }
    this.bubbleMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.bubbleMesh);

    // 2. Glossy Pastel Scalloped Seashell Clam Prop
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7cdd8,
      roughness: 0.22,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const ridgeMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff3eb,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });

    const buildValve = (isTop: boolean): THREE.Group => {
      const valve = new THREE.Group();
      const domeGeo = new THREE.SphereGeometry(0.24, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.48);
      const dome = new THREE.Mesh(domeGeo, shellMat);
      dome.scale.set(1.16, isTop ? 0.56 : -0.56, 1.06);
      dome.position.z = 0.16;
      dome.castShadow = true;
      valve.add(dome);

      // Cute fluted pastel ribs radiating from the hinge
      for (let k = -3; k <= 3; k++) {
        const angle = k * 0.21;
        const ribGeo = new THREE.CapsuleGeometry(0.022, 0.22, 4, 8);
        ribGeo.rotateX(Math.PI / 2);
        const rib = new THREE.Mesh(ribGeo, ridgeMat);
        rib.position.set(
          Math.sin(angle) * 0.16,
          isTop ? 0.065 - Math.abs(k) * 0.008 : -0.065 + Math.abs(k) * 0.008,
          0.16 + Math.cos(angle) * 0.04
        );
        rib.rotation.y = angle;
        rib.rotation.x = isTop ? 0.16 : -0.16;
        valve.add(rib);
      }
      return valve;
    };

    this.clamTopPivot.add(buildValve(true));
    this.clamBottomPivot.add(buildValve(false));
    this.clamGroup.add(this.clamTopPivot, this.clamBottomPivot);

    // Tiny luminous iridescent pearl peeking inside!
    const pearlGeo = new THREE.SphereGeometry(0.075, 18, 14);
    const pearlMat = new THREE.MeshPhysicalMaterial({
      color: 0xfffdf8,
      emissive: 0xffe8da,
      emissiveIntensity: 0.22,
      roughness: 0.08,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
    });
    this.clamPearl = new THREE.Mesh(pearlGeo, pearlMat);
    this.clamPearl.position.set(0, 0.02, 0.19);
    this.clamGroup.add(this.clamPearl);

    this.clamGroup.visible = false;
    this.group.add(this.clamGroup);

    // 3. Pastel Crunch Sparkle Confetti
    this.crumbGeo = new THREE.OctahedronGeometry(1, 0);
    this.crumbMat = new THREE.MeshPhysicalMaterial({
      color: 0xffd7e2,
      roughness: 0.2,
      clearcoat: 1.0,
    });
    this.crumbMesh = new THREE.InstancedMesh(this.crumbGeo, this.crumbMat, this.maxCrumbs);
    this.crumbMesh.renderOrder = 5;
    this.crumbMesh.frustumCulled = false;

    for (let i = 0; i < this.maxCrumbs; i++) {
      this.crumbs.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(),
        age: 0,
        maxAge: 0.9,
        scale: 0.05,
      });
      this.crumbMesh.setMatrixAt(i, this.zeroMat4);
    }
    this.crumbMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.crumbMesh);
  }

  /**
   * Emits a stream or burst of iridescent floating micro-bubbles from the puffer's mouth.
   */
  public spawnBubbleStream(
    origin: THREE.Vector3,
    forward: THREE.Vector3,
    count: number,
    seedOffset = 0
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.maxBubbles && spawned < count; i++) {
      const b = this.bubbles[i];
      if (b.active) continue;

      const s1 = Math.abs(Math.sin((i + 1 + seedOffset) * 19.31) * 43758.54) % 1;
      const s2 = Math.abs(Math.sin((i + 7 + seedOffset) * 31.17) * 29183.12) % 1;
      const s3 = Math.abs(Math.sin((i + 13 + seedOffset) * 47.73) * 18421.77) % 1;

      b.active = true;
      b.age = 0;
      b.maxAge = 1.65 + s1 * 1.65;
      b.baseRadius = 0.032 + s2 * 0.095;
      b.wobblePhase = s3 * Math.PI * 2;
      b.wobbleFreq = 2.6 + s1 * 2.8;

      // Spread out naturally in a joyful stream from the puckered mouth
      const spreadX = (s1 - 0.5) * 1.15;
      const spreadY = (s2 - 0.25) * 0.95;
      const spreadZ = (s3 - 0.5) * 0.55;

      b.pos.copy(origin);
      b.pos.x += (s1 - 0.5) * 0.08;
      b.pos.y += (s2 - 0.5) * 0.08;

      const speed = 1.65 + s3 * 2.25;
      b.vel.copy(forward).multiplyScalar(speed);
      b.vel.x += spreadX;
      b.vel.y += 0.85 + spreadY;
      b.vel.z += spreadZ;

      spawned++;
    }
  }

  public dropClam(targetPos: THREE.Vector3): void {
    this.clamActive = true;
    this.clamAge = 0;
    this.clamPos.set(targetPos.x, 1.85, targetPos.z);
    this.clamVel.set(0, -0.8, 0);
    this.clamGroup.visible = true;
    this.clamGroup.position.copy(this.clamPos);
    this.clamGroup.rotation.set(0, Math.atan2(-targetPos.x, -targetPos.z) + 0.35, 0);
    this.clamTopPivot.rotation.x = -0.32;
    this.clamBottomPivot.rotation.x = 0.08;
  }

  public crunchClam(): void {
    if (!this.clamActive) return;
    this.clamActive = false;
    this.clamGroup.visible = false;

    // Emit pastel shell confetti burst
    for (let i = 0; i < this.maxCrumbs; i++) {
      const c = this.crumbs[i];
      const ang = (i / this.maxCrumbs) * Math.PI * 2 + (i % 3) * 0.25;
      const spd = 1.2 + ((i * 37) % 10) * 0.22;
      c.active = true;
      c.age = 0;
      c.maxAge = 0.72 + (i % 5) * 0.11;
      c.scale = 0.028 + (i % 4) * 0.014;
      c.pos.copy(this.clamPos).add(new THREE.Vector3(0, 0.14, 0));
      c.vel.set(Math.cos(ang) * spd, 2.2 + (i % 6) * 0.42, Math.sin(ang) * spd);
      c.rot.set(i * 0.6, i * 1.1, i * 0.4);
      c.rotVel.set(7.0 + (i % 5), 5.5 + (i % 4), 6.2);
    }
  }

  public clearAll(): void {
    for (let i = 0; i < this.maxBubbles; i++) {
      this.bubbles[i].active = false;
      this.bubbleMesh.setMatrixAt(i, this.zeroMat4);
    }
    this.bubbleMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.maxCrumbs; i++) {
      this.crumbs[i].active = false;
      this.crumbMesh.setMatrixAt(i, this.zeroMat4);
    }
    this.crumbMesh.instanceMatrix.needsUpdate = true;

    this.clamActive = false;
    this.clamGroup.visible = false;
  }

  public update(dt: number, time: number, onClamLand?: () => void): void {
    this.bubbleMat.uniforms.uTime.value = time;

    // 1. Update floating iridescent bubbles
    for (let i = 0; i < this.maxBubbles; i++) {
      const b = this.bubbles[i];
      if (!b.active) {
        this.bubbleMesh.setMatrixAt(i, this.zeroMat4);
        continue;
      }

      b.age += dt;
      if (b.age >= b.maxAge) {
        b.active = false;
        this.bubbleMesh.setMatrixAt(i, this.zeroMat4);
        continue;
      }

      // Air drag + gentle buoyant rise + organic spiral drift
      const drag = Math.exp(-dt * 2.4);
      b.vel.x *= drag;
      b.vel.z *= drag;
      b.vel.y = b.vel.y * Math.exp(-dt * 1.4) + 1.15 * dt;

      b.pos.addScaledVector(b.vel, dt);
      b.pos.x += Math.sin(time * b.wobbleFreq + b.wobblePhase) * 0.32 * dt;
      b.pos.z += Math.cos(time * b.wobbleFreq * 0.85 + b.wobblePhase) * 0.32 * dt;
      if (b.pos.y < 0.08) {
        b.pos.y = 0.08;
        b.vel.y = Math.abs(b.vel.y) * 0.4 + 0.35;
      }

      // Grow swiftly out of mouth, then gently pop at end of life
      const t = b.age / b.maxAge;
      const growIn = Math.min(1, b.age / 0.12);
      const popOut = t > 0.88 ? Math.max(0, 1 - (t - 0.88) / 0.12) : 1.0;
      const wobbleScale = 1.0 + Math.sin(time * 9.0 + b.wobblePhase) * 0.08;
      const r = b.baseRadius * growIn * popOut;

      this.tmpQuat.identity();
      this.tmpScale.set(r * wobbleScale, r / wobbleScale, r * wobbleScale);
      this.tmpMat4.compose(b.pos, this.tmpQuat, this.tmpScale);
      this.bubbleMesh.setMatrixAt(i, this.tmpMat4);
    }
    this.bubbleMesh.instanceMatrix.needsUpdate = true;

    // 2. Update Pastel Clam Prop
    if (this.clamActive) {
      const prevY = this.clamPos.y;
      this.clamAge += dt;
      this.clamVel.y -= 13.5 * dt;
      this.clamPos.addScaledVector(this.clamVel, dt);
      const floorY = 0.135;
      if (this.clamPos.y <= floorY) {
        this.clamPos.y = floorY;
        if (prevY > floorY + 0.01 && Math.abs(this.clamVel.y) > 1.2) {
          onClamLand?.();
        }
        this.clamVel.y = Math.abs(this.clamVel.y) > 0.65 ? -this.clamVel.y * 0.36 : 0;
      }
      this.clamGroup.position.copy(this.clamPos);
      // Cute breathing clam mouth slightly opening & closing showing pearl
      const openWave = 0.24 + 0.16 * (0.5 + 0.5 * Math.sin(this.clamAge * 4.5));
      this.clamTopPivot.rotation.x = -openWave;
    }

    // 3. Update Pastel Shell Crunch Confetti
    for (let i = 0; i < this.maxCrumbs; i++) {
      const c = this.crumbs[i];
      if (!c.active) {
        this.crumbMesh.setMatrixAt(i, this.zeroMat4);
        continue;
      }
      c.age += dt;
      if (c.age >= c.maxAge) {
        c.active = false;
        this.crumbMesh.setMatrixAt(i, this.zeroMat4);
        continue;
      }
      c.vel.y -= 11.5 * dt;
      c.pos.addScaledVector(c.vel, dt);
      if (c.pos.y < 0.04) {
        c.pos.y = 0.04;
        c.vel.y = Math.abs(c.vel.y) * 0.35;
        c.vel.x *= 0.72;
        c.vel.z *= 0.72;
      }
      c.rot.x += c.rotVel.x * dt;
      c.rot.y += c.rotVel.y * dt;
      c.rot.z += c.rotVel.z * dt;

      const fade = 1.0 - Math.pow(c.age / c.maxAge, 2.0);
      this.tmpQuat.setFromEuler(c.rot);
      this.tmpScale.setScalar(c.scale * fade);
      this.tmpMat4.compose(c.pos, this.tmpQuat, this.tmpScale);
      this.crumbMesh.setMatrixAt(i, this.tmpMat4);
    }
    this.crumbMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.bubbleGeo.dispose();
    this.bubbleMat.dispose();
    this.crumbGeo.dispose();
    this.crumbMat.dispose();
    this.clamGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }
}
