import * as THREE from 'three';
import { createIridescentBubbleMaterial } from './shaders';

interface BubbleParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  life: number;
  baseRadius: number;
  wobbleSeed: number;
}

export interface BubbleSystem {
  mesh: THREE.InstancedMesh;
  emitBurst: (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    count: number,
    speedMin?: number,
    speedMax?: number,
    radiusMin?: number,
    radiusMax?: number
  ) => void;
  step: (dt: number, time: number) => void;
  clear: () => void;
  dispose: () => void;
}

export interface ClamProp {
  group: THREE.Group;
  active: boolean;
  landed: boolean;
  eaten: boolean;
  pos: THREE.Vector3;
  spawn: (targetX: number, targetZ: number) => void;
  crunch: () => void;
  hide: () => void;
  step: (dt: number, time: number, onLand?: () => void) => void;
  dispose: () => void;
}

/**
 * Deterministic-friendly PRNG so QA captures remain visually rich and consistent.
 */
function createRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createBubbleSystem(scene: THREE.Scene, maxCount = 130): BubbleSystem {
  const geom = new THREE.SphereGeometry(1, 16, 12);
  const mat = createIridescentBubbleMaterial();
  const mesh = new THREE.InstancedMesh(geom, mat, maxCount);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  scene.add(mesh);

  const particles: BubbleParticle[] = [];
  for (let i = 0; i < maxCount; i++) {
    particles.push({
      active: false,
      pos: new THREE.Vector3(0, -100, 0),
      vel: new THREE.Vector3(),
      age: 0,
      life: 1,
      baseRadius: 0.05,
      wobbleSeed: i * 1.618,
    });
  }

  const rand = createRng(808);
  const tmpMat = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

  for (let i = 0; i < maxCount; i++) {
    mesh.setMatrixAt(i, zeroMat);
  }
  mesh.instanceMatrix.needsUpdate = true;

  let cursor = 0;

  const spawnOne = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    speedMin: number,
    speedMax: number,
    radiusMin: number,
    radiusMax: number
  ) => {
    const p = particles[cursor];
    cursor = (cursor + 1) % maxCount;

    const jitterX = (rand() - 0.5) * 0.14;
    const jitterY = (rand() - 0.5) * 0.12;
    const jitterZ = (rand() - 0.5) * 0.14;

    p.active = true;
    p.pos.set(origin.x + jitterX, origin.y + jitterY, origin.z + jitterZ);

    const speed = speedMin + rand() * (speedMax - speedMin);
    const sx = (rand() - 0.5) * 0.72;
    const sy = 0.25 + (rand() - 0.35) * 0.65;
    const sz = (rand() - 0.5) * 0.72;
    p.vel.set(dir.x + sx, dir.y + sy, dir.z + sz).normalize().multiplyScalar(speed);
    p.vel.y += 0.45 + rand() * 0.45;

    p.age = 0;
    p.life = 1.45 + rand() * 1.45;
    p.baseRadius = radiusMin + rand() * (radiusMax - radiusMin);
    p.wobbleSeed = rand() * Math.PI * 2;
  };

  return {
    mesh,
    emitBurst: (
      origin,
      dir,
      count,
      speedMin = 1.4,
      speedMax = 3.2,
      radiusMin = 0.045,
      radiusMax = 0.135
    ) => {
      for (let i = 0; i < count; i++) {
        spawnOne(origin, dir, speedMin, speedMax, radiusMin, radiusMax);
      }
    },
    step: (dt: number, time: number) => {
      mat.uniforms.uTime.value = time;
      const safeDt = Math.min(Math.max(dt, 0), 0.05);

      for (let i = 0; i < maxCount; i++) {
        const p = particles[i];
        if (!p.active) {
          mesh.setMatrixAt(i, zeroMat);
          continue;
        }

        p.age += safeDt;
        if (p.age >= p.life) {
          p.active = false;
          mesh.setMatrixAt(i, zeroMat);
          continue;
        }

        const t = p.age / p.life;
        // Buoyant rising + fluid air drag + dreamy studio swirl
        const drag = Math.exp(-safeDt * 2.15);
        p.vel.x *= drag;
        p.vel.z *= drag;
        p.vel.y = p.vel.y * Math.exp(-safeDt * 1.35) + 1.15 * safeDt;

        p.pos.x += (p.vel.x + Math.sin(time * 3.2 + p.wobbleSeed) * 0.28) * safeDt;
        p.pos.y += p.vel.y * safeDt;
        p.pos.z += (p.vel.z + Math.cos(time * 2.7 + p.wobbleSeed * 1.3) * 0.28) * safeDt;

        // Keep bubbles floating cleanly above the tabletop
        if (p.pos.y < p.baseRadius + 0.03) {
          p.pos.y = p.baseRadius + 0.03;
          p.vel.y = Math.abs(p.vel.y) * 0.5 + 0.25;
        }

        // Smooth pop-in -> gentle growth -> crisp pop-out at end of life
        const popIn = Math.min(1, p.age / 0.10);
        const popOut = t > 0.86 ? Math.max(0, 1 - (t - 0.86) / 0.14) : 1;
        const r = p.baseRadius * (0.72 + 0.48 * Math.min(1, t * 2.0)) * popIn * popOut;
        const wob = 1 + 0.09 * Math.sin(time * 9.5 + p.wobbleSeed);

        tmpPos.copy(p.pos);
        tmpScale.set(r * wob, r / wob, r * wob);
        tmpMat.compose(tmpPos, tmpQuat, tmpScale);
        mesh.setMatrixAt(i, tmpMat);
      }

      mesh.instanceMatrix.needsUpdate = true;
    },
    clear: () => {
      for (let i = 0; i < maxCount; i++) {
        particles[i].active = false;
        mesh.setMatrixAt(i, zeroMat);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose: () => {
      scene.remove(mesh);
      geom.dispose();
      mat.dispose();
    },
  };
}

/**
 * Sculpted ribbed half-shell geometry for the pastel glossy pearl-scallop seashell!
 */
function createScallopHalfGeometry(): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(0.30, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const pos = geom.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Flatten dome gently into a scalloped fan contour
    const angle = Math.atan2(x, z);
    const fan = 0.85 + 0.22 * Math.cos(angle * 0.5);
    const radial = Math.hypot(x, z);
    // 9 delicate radial scallop ridges
    const ridge = Math.sin(angle * 9.0) * 0.022 * Math.min(1, radial / 0.24);
    const edgeScallop = 1.0 + 0.045 * Math.cos(angle * 9.0) * Math.min(1, radial / 0.22);

    x *= 1.18 * fan * edgeScallop;
    z = (z + 0.07) * 1.04 * edgeScallop;
    y = y * 0.56 + ridge;

    pos.setXYZ(i, x, y, z);
  }
  geom.computeVertexNormals();
  return geom;
}

export function createClamProp(scene: THREE.Scene): ClamProp {
  const group = new THREE.Group();
  group.visible = false;

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f4a89e'),
    roughness: 0.16,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    ior: 1.48,
    side: THREE.DoubleSide,
  });

  const innerShellMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#fff2e6'),
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    side: THREE.DoubleSide,
  });

  const pearlMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#fffdf8'),
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    iridescence: 0.85,
    iridescenceIOR: 1.35,
  });

  const halfGeom = createScallopHalfGeometry();

  const lowerShell = new THREE.Mesh(halfGeom, shellMat);
  lowerShell.scale.y = -1;
  lowerShell.position.y = 0.15;
  lowerShell.castShadow = true;
  lowerShell.receiveShadow = true;

  const upperPivot = new THREE.Group();
  upperPivot.position.set(0, 0.16, -0.22);
  const upperShell = new THREE.Mesh(halfGeom, shellMat);
  upperShell.position.set(0, 0, 0.22);
  upperShell.castShadow = true;
  upperShell.receiveShadow = true;
  upperPivot.add(upperShell);
  upperPivot.rotation.x = -0.44; // peeking playfully open!

  // Subtle cream rim cushion & gleaming pearl nestled inside
  const innerDiscGeom = new THREE.CircleGeometry(0.24, 24);
  innerDiscGeom.rotateX(-Math.PI / 2);
  const innerDisc = new THREE.Mesh(innerDiscGeom, innerShellMat);
  innerDisc.position.set(0, 0.13, 0.03);

  const pearlGeom = new THREE.SphereGeometry(0.088, 18, 14);
  const pearl = new THREE.Mesh(pearlGeom, pearlMat);
  pearl.position.set(0, 0.20, 0.05);
  pearl.castShadow = true;

  // Soft radial studio shadow directly under the clam (smooth Gaussian penumbra, zero hard edge!)
  const shadowGeom = new THREE.PlaneGeometry(1.25, 1.25);
  shadowGeom.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uOpacity: { value: 0.28 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float a = exp(-d * d * 3.8) * uOpacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vec3(0.32, 0.26, 0.21), a);
      }
    `,
  });
  const clamShadow = new THREE.Mesh(shadowGeom, shadowMat);
  clamShadow.position.y = 0.004;

  const shellBody = new THREE.Group();
  shellBody.add(lowerShell, upperPivot, innerDisc, pearl);
  group.add(shellBody, clamShadow);
  scene.add(group);

  const pos = new THREE.Vector3(0, 0, 0);
  let vy = 0;
  let crunchTimer = 0;

  const prop: ClamProp = {
    group,
    active: false,
    landed: false,
    eaten: false,
    pos,
    spawn: (targetX: number, targetZ: number) => {
      prop.active = true;
      prop.landed = false;
      prop.eaten = false;
      crunchTimer = 0;
      pos.set(targetX, 2.75, targetZ);
      vy = -0.8;
      group.visible = true;
      shellBody.scale.setScalar(1);
      shellBody.rotation.set(0.18, Math.atan2(-targetX, -targetZ) + 0.35, -0.14);
      upperPivot.rotation.x = -0.32;
      group.position.set(pos.x, 0, pos.z);
      shellBody.position.y = pos.y;
    },
    crunch: () => {
      if (!prop.active || prop.eaten) return;
      prop.eaten = true;
      crunchTimer = 0.42;
    },
    hide: () => {
      prop.active = false;
      prop.landed = false;
      prop.eaten = false;
      group.visible = false;
    },
    step: (dt: number, time: number, onLand?: () => void) => {
      if (!prop.active) return;
      const safeDt = Math.min(Math.max(dt, 0), 0.05);

      if (prop.eaten) {
        crunchTimer -= safeDt;
        const t = Math.max(0, crunchTimer / 0.42);
        shellBody.scale.setScalar(t * t);
        shellBody.rotation.y += safeDt * 12;
        shellBody.position.y += safeDt * 1.1;
        shadowMat.uniforms.uOpacity.value = 0.28 * t;
        if (crunchTimer <= 0) {
          prop.hide();
        }
        return;
      }

      if (!prop.landed) {
        vy -= 14.5 * safeDt;
        pos.y += vy * safeDt;
        shellBody.rotation.z *= Math.exp(-safeDt * 4);
        shellBody.rotation.x *= Math.exp(-safeDt * 4);

        if (pos.y <= 0.0) {
          pos.y = 0.0;
          if (Math.abs(vy) > 1.6) {
            vy = -vy * 0.38;
            if (onLand) onLand();
          } else {
            vy = 0;
            prop.landed = true;
            shellBody.rotation.x = 0;
            shellBody.rotation.z = 0;
            if (onLand) onLand();
          }
        }
      } else {
        // Playful gentle opening/closing peek inviting the puffer to munch!
        upperPivot.rotation.x = -0.44 - 0.14 * Math.sin(time * 4.2);
      }

      group.position.set(pos.x, 0, pos.z);
      shellBody.position.y = pos.y;
      const airScale = 1 + pos.y * 0.24;
      clamShadow.scale.setScalar(airScale);
      shadowMat.uniforms.uOpacity.value = 0.30 * Math.exp(-pos.y * 0.55);
    },
    dispose: () => {
      scene.remove(group);
      halfGeom.dispose();
      innerDiscGeom.dispose();
      pearlGeom.dispose();
      shadowGeom.dispose();
      shellMat.dispose();
      innerShellMat.dispose();
      pearlMat.dispose();
      shadowMat.dispose();
    },
  };

  return prop;
}
