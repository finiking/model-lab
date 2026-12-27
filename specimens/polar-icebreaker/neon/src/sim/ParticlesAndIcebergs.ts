import * as THREE from 'three';
import { createSoftParticleTexture } from './ProceduralTextures';
import { ImpactEvent } from './types';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Builds a dramatic procedural crystalline Arctic iceberg (either jagged pinnacle or stepped tabular).
 */
function buildIcebergGeometry(seed: number, tabular: boolean): THREE.BufferGeometry {
  const rand = seededRand(seed);
  const geo = new THREE.IcosahedronGeometry(1.0, 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const rx = 0.8 + rand() * 0.7;
  const rz = 0.8 + rand() * 0.7;
  const ridgeAngle = rand() * Math.PI * 2;
  const cosA = Math.cos(ridgeAngle);
  const sinA = Math.sin(ridgeAngle);

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Rotate slightly for asymmetric glacier ridges
    const ux = x * cosA - z * sinA;
    const uz = x * sinA + z * cosA;

    const n1 = Math.sin(ux * 3.1 + seed) * Math.cos(uz * 2.7 - seed * 0.7);
    const n2 = Math.sin(ux * 6.5 + y * 4.2) * 0.16;

    if (tabular) {
      // Flat-topped Arctic tabular berg with sheer stepped cliffs
      y = y > 0.25 ? 0.42 + (y - 0.25) * 0.18 + n2 * 0.25 : y * 0.9;
      x = x * rx * (1.15 + n1 * 0.22 + n2);
      z = z * rz * (1.15 - n1 * 0.18 + n2);
    } else {
      // Jagged cathedral pinnacle iceberg
      const spire = y > 0 ? 1.0 - Math.pow(y, 1.3) * 0.58 : 1.15;
      const twinPeak = Math.abs(Math.sin(ux * 2.2 + seed)) * 0.42;
      x = x * rx * spire * (1.0 + n1 * 0.28 + n2);
      z = z * rz * spire * (1.0 - n1 * 0.24 + n2);
      y = y > 0 ? y * (1.15 + twinPeak) + n2 * 0.35 : y * 0.75;
    }

    // Shift slightly down so base sits firmly submerged in ice/ocean
    const finalY = y - 0.08;
    pos.setXYZ(i, x, finalY, z);

    // Vertex colors: snow-white top peaks, glacial cyan mid-cliffs, deep teal waterline
    const hNorm = THREE.MathUtils.clamp((finalY + 0.35) / 1.15, 0, 1);
    const r = THREE.MathUtils.lerp(0.24, 0.92, Math.pow(hNorm, 0.85));
    const g = THREE.MathUtils.lerp(0.62, 0.96, Math.pow(hNorm, 0.72));
    const b = THREE.MathUtils.lerp(0.84, 1.0, Math.pow(hNorm, 0.55));
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

interface ShardBody {
  active: boolean;
  age: number;
  maxAge: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  avx: number;
  avy: number;
  avz: number;
  scale: number;
}

interface SprayParticle {
  active: boolean;
  age: number;
  maxAge: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  isSteam: boolean;
}

/**
 * Manages:
 * - Sculpted Arctic Icebergs ringing the seascape (catching dusk sun & polar night searchlights)
 * - 3D ballistic tumbling Ice Shards bursting from bow fracture & pressure-ridge ramming
 * - White Ice-Crush Spray plumes & Twin Reactor Stack Steam particles
 * - Ambient wind-drifting Arctic snowfall crystals
 */
export class ParticlesAndIcebergs {
  public readonly root = new THREE.Group();

  // Icebergs
  private readonly icebergs: { mesh: THREE.Mesh; radius: number }[] = [];

  // 3D Tumbling Ice Shards
  private readonly maxShards = 260;
  private readonly shards: ShardBody[] = [];
  private readonly shardMesh: THREE.InstancedMesh;
  private shardCursor = 0;

  // Ice-Crush Spray + Stack Steam Particles
  private readonly maxSpray = 1100;
  private readonly sprays: SprayParticle[] = [];
  private sprayCursor = 0;
  private readonly sprayPositions: Float32Array;
  private readonly spraySizes: Float32Array;
  private readonly sprayAlphas: Float32Array;
  private readonly sprayGeo: THREE.BufferGeometry;
  private readonly sprayMat: THREE.ShaderMaterial;

  // Ambient Arctic Snowfall
  private readonly snowCount = 950;
  private readonly snowPositions: Float32Array;
  private readonly snowSeeds: Float32Array;
  private readonly snowGeo: THREE.BufferGeometry;
  private readonly snowMat: THREE.PointsMaterial;
  private readonly snowPoints: THREE.Points;

  private steamAccumulator = 0;

  // Scratch math
  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpEuler = new THREE.Euler();
  private readonly tmpScale = new THREE.Vector3();

  constructor() {
    const rand = seededRand(55123);

    // 1. SCULPTED ARCTIC ICEBERGS (22 varied bergs around the mid-to-far seascape)
    const bergMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.44,
      metalness: 0.06,
      flatShading: true,
    });

    const bergGeos = [
      buildIcebergGeometry(101, false),
      buildIcebergGeometry(202, false),
      buildIcebergGeometry(303, true),
      buildIcebergGeometry(404, false),
      buildIcebergGeometry(505, true),
    ];

    for (let i = 0; i < 22; i++) {
      const geo = bergGeos[i % bergGeos.length];
      const mesh = new THREE.Mesh(geo, bergMat);

      // Place a few dramatic bergs close enough (~68m..110m off bow flanks) to catch polar searchlights!
      const angle = (i / 22) * Math.PI * 2 + (rand() - 0.5) * 0.25;
      const dist = i < 6 ? 78 + rand() * 48 : 130 + rand() * 210;
      const scaleXZ = i < 6 ? 8.5 + rand() * 8.0 : 12.0 + rand() * 18.0;
      const scaleY = i < 6 ? 9.0 + rand() * 11.0 : 12.0 + rand() * 22.0;

      mesh.position.set(Math.sin(angle) * dist, 0.5, Math.cos(angle) * dist);
      mesh.scale.set(scaleXZ, scaleY, scaleXZ * (0.75 + rand() * 0.5));
      mesh.rotation.y = rand() * Math.PI * 2;
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      this.icebergs.push({ mesh, radius: scaleXZ });
      this.root.add(mesh);
    }

    // 2. 3D BALLISTIC TUMBLING ICE SHARDS
    const shardGeo = new THREE.OctahedronGeometry(0.45, 0);
    shardGeo.scale(1.25, 0.52, 0.9);
    const shardMat = new THREE.MeshStandardMaterial({
      color: '#ccf1ff',
      roughness: 0.25,
      metalness: 0.08,
      flatShading: true,
    });
    this.shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, this.maxShards);
    this.shardMesh.castShadow = true;
    this.shardMesh.frustumCulled = false;

    for (let i = 0; i < this.maxShards; i++) {
      this.shards.push({
        active: false,
        age: 0,
        maxAge: 2.2,
        x: 0,
        y: -40,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        avx: 0,
        avy: 0,
        avz: 0,
        scale: 1,
      });
      this.tmpMat.makeTranslation(0, -40, 0);
      this.shardMesh.setMatrixAt(i, this.tmpMat);
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;
    this.root.add(this.shardMesh);

    // 3. WHITE ICE-CRUSH SPRAY & REACTOR VENT STEAM PARTICLES
    const spriteTex = createSoftParticleTexture();
    this.sprayPositions = new Float32Array(this.maxSpray * 3);
    this.spraySizes = new Float32Array(this.maxSpray);
    this.sprayAlphas = new Float32Array(this.maxSpray);

    for (let i = 0; i < this.maxSpray; i++) {
      this.sprays.push({
        active: false,
        age: 0,
        maxAge: 1.5,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 1,
        isSteam: false,
      });
      this.sprayPositions[i * 3 + 1] = -50;
      this.spraySizes[i] = 0;
      this.sprayAlphas[i] = 0;
    }

    this.sprayGeo = new THREE.BufferGeometry();
    this.sprayGeo.setAttribute('position', new THREE.BufferAttribute(this.sprayPositions, 3));
    this.sprayGeo.setAttribute('aSize', new THREE.BufferAttribute(this.spraySizes, 1));
    this.sprayGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.sprayAlphas, 1));

    this.sprayMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uMap: { value: spriteTex },
        uTint: { value: new THREE.Color('#eef7ff') },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aAlpha;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (260.0 / max(1.0, -mvPos.z));
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform vec3 uTint;
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.004) discard;
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float a = tex.a * vAlpha;
          if (a <= 0.004) discard;
          gl_FragColor = vec4(uTint * tex.rgb, a);
        }
      `,
    });

    const sprayPoints = new THREE.Points(this.sprayGeo, this.sprayMat);
    sprayPoints.frustumCulled = false;
    this.root.add(sprayPoints);

    // 4. AMBIENT DRIFTING ARCTIC SNOWFLAKES
    this.snowPositions = new Float32Array(this.snowCount * 3);
    this.snowSeeds = new Float32Array(this.snowCount);
    for (let i = 0; i < this.snowCount; i++) {
      this.snowPositions[i * 3] = (rand() - 0.5) * 140;
      this.snowPositions[i * 3 + 1] = rand() * 44;
      this.snowPositions[i * 3 + 2] = (rand() - 0.5) * 140;
      this.snowSeeds[i] = rand() * Math.PI * 2;
    }
    this.snowGeo = new THREE.BufferGeometry();
    this.snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    this.snowMat = new THREE.PointsMaterial({
      map: spriteTex,
      color: '#e8f5ff',
      size: 0.42,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.snowPoints = new THREE.Points(this.snowGeo, this.snowMat);
    this.snowPoints.frustumCulled = false;
    this.root.add(this.snowPoints);
  }

  /**
   * Spawns dramatic white ice-crush spray plume + 3D flying crystalline ice shards at an impact site.
   */
  public emitImpact(ev: ImpactEvent, shipVelX: number, shipVelZ: number): void {
    const sprayCount = Math.floor((ev.isRidge ? 24 : 11) * (0.7 + ev.intensity * 0.6));
    const shardCount = Math.floor((ev.isRidge ? 14 : 5) * (0.7 + ev.intensity * 0.5));

    // White pulverized ice-crush spray burst
    for (let i = 0; i < sprayCount; i++) {
      const p = this.sprays[this.sprayCursor];
      this.sprayCursor = (this.sprayCursor + 1) % this.maxSpray;

      const spread = ev.isRidge ? 5.5 : 3.2;
      p.active = true;
      p.isSteam = false;
      p.age = 0;
      p.maxAge = 0.75 + Math.random() * 0.95;
      p.x = ev.x + (Math.random() - 0.5) * 2.2;
      p.y = ev.y + Math.random() * 0.9;
      p.z = ev.z + (Math.random() - 0.5) * 2.2;
      p.vx = shipVelX * 0.35 + ev.nx * (3.5 + Math.random() * spread) + (Math.random() - 0.5) * 3.0;
      p.vy = (2.8 + Math.random() * (ev.isRidge ? 6.8 : 4.2)) * (0.7 + ev.intensity * 0.4);
      p.vz = shipVelZ * 0.35 + ev.nz * (3.5 + Math.random() * spread) + (Math.random() - 0.5) * 3.0;
      p.size = (ev.isRidge ? 2.4 : 1.55) + Math.random() * 2.1;
    }

    // 3D tumbling ice shards launched into the Arctic air
    for (let i = 0; i < shardCount; i++) {
      const sh = this.shards[this.shardCursor];
      this.shardCursor = (this.shardCursor + 1) % this.maxShards;

      const speedMul = ev.isRidge ? 1.55 : 1.0;
      sh.active = true;
      sh.age = 0;
      sh.maxAge = 1.6 + Math.random() * 1.4;
      sh.x = ev.x + (Math.random() - 0.5) * 1.8;
      sh.y = ev.y + 0.35 + Math.random() * 0.7;
      sh.z = ev.z + (Math.random() - 0.5) * 1.8;
      sh.vx = shipVelX * 0.4 + ev.nx * (4.2 + Math.random() * 6.5) * speedMul + (Math.random() - 0.5) * 4.5;
      sh.vy = (4.2 + Math.random() * 6.8) * speedMul * (0.75 + ev.intensity * 0.35);
      sh.vz = shipVelZ * 0.4 + ev.nz * (4.2 + Math.random() * 6.5) * speedMul + (Math.random() - 0.5) * 4.5;
      sh.rx = Math.random() * Math.PI * 2;
      sh.ry = Math.random() * Math.PI * 2;
      sh.rz = Math.random() * Math.PI * 2;
      sh.avx = (Math.random() - 0.5) * 11;
      sh.avy = (Math.random() - 0.5) * 11;
      sh.avz = (Math.random() - 0.5) * 11;
      sh.scale = (ev.isRidge ? 0.75 : 0.45) + Math.random() * (ev.isRidge ? 1.15 : 0.72);
    }
  }

  public update(
    time: number,
    dt: number,
    nightFactor: number,
    shipX: number,
    shipZ: number,
    shipHeading: number,
    shipSpeed: number,
    stackWorldPositions: THREE.Vector3[],
    rammingFactor: number
  ): void {
    const fwdX = Math.sin(shipHeading);
    const fwdZ = Math.cos(shipHeading);

    // 1. Keep distant sculpted icebergs wrapped naturally around the ship's endless journey
    for (let i = 0; i < this.icebergs.length; i++) {
      const berg = this.icebergs[i];
      const dx = berg.mesh.position.x - shipX;
      const dz = berg.mesh.position.z - shipZ;
      const dist = Math.hypot(dx, dz);

      if (dist > 365) {
        // Respawn well ahead of the ship on the port or starboard bow sector (never directly blocking path)
        const flank = (i % 2 === 0 ? 1 : -1) * (0.28 + Math.random() * 0.85);
        const targetAng = shipHeading + flank;
        const newDist = 250 + Math.random() * 95;
        berg.mesh.position.x = shipX + Math.sin(targetAng) * newDist;
        berg.mesh.position.z = shipZ + Math.cos(targetAng) * newDist;
      }
      // Subtle massive iceberg ocean heave
      berg.mesh.position.y = 0.4 + Math.sin(time * 0.35 + i * 1.4) * 0.14;
    }

    // 2. Emit subtle white steam from twin nuclear reactor vents
    this.steamAccumulator += dt * (11 + rammingFactor * 14);
    while (this.steamAccumulator >= 1.0) {
      this.steamAccumulator -= 1.0;
      for (const anchor of stackWorldPositions) {
        const p = this.sprays[this.sprayCursor];
        this.sprayCursor = (this.sprayCursor + 1) % this.maxSpray;
        p.active = true;
        p.isSteam = true;
        p.age = 0;
        p.maxAge = 2.4 + Math.random() * 1.2;
        p.x = anchor.x + (Math.random() - 0.5) * 0.35;
        p.y = anchor.y;
        p.z = anchor.z + (Math.random() - 0.5) * 0.35;
        p.vx = fwdX * shipSpeed * 0.25 + 1.4 + (Math.random() - 0.5) * 0.8;
        p.vy = 2.6 + Math.random() * 1.4 + rammingFactor * 1.5;
        p.vz = fwdZ * shipSpeed * 0.25 - 1.1 + (Math.random() - 0.5) * 0.8;
        p.size = 1.6 + Math.random() * 1.2;
      }
    }

    // 3. Step 3D Tumbling Ice Shards
    for (let i = 0; i < this.maxShards; i++) {
      const sh = this.shards[i];
      if (!sh.active) continue;

      sh.age += dt;
      if (sh.age >= sh.maxAge) {
        sh.active = false;
        this.tmpMat.makeTranslation(0, -40, 0);
        this.shardMesh.setMatrixAt(i, this.tmpMat);
        continue;
      }

      if (sh.y > 0.05) {
        sh.vy -= 15.8 * dt;
      } else {
        // Splash damp into freezing sea
        sh.vy = (-0.2 - sh.y) * 5.0 - sh.vy * 0.3;
        sh.vx *= Math.exp(-3.0 * dt);
        sh.vz *= Math.exp(-3.0 * dt);
        sh.avx *= Math.exp(-2.5 * dt);
        sh.avy *= Math.exp(-2.5 * dt);
        sh.avz *= Math.exp(-2.5 * dt);
      }

      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.z += sh.vz * dt;
      sh.rx += sh.avx * dt;
      sh.ry += sh.avy * dt;
      sh.rz += sh.avz * dt;

      const fadeScale = sh.age > sh.maxAge * 0.72 ? 1.0 - (sh.age - sh.maxAge * 0.72) / (sh.maxAge * 0.28) : 1.0;
      const sc = sh.scale * Math.max(0.01, fadeScale);

      this.tmpPos.set(sh.x, sh.y, sh.z);
      this.tmpEuler.set(sh.rx, sh.ry, sh.rz);
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.set(sc, sc, sc);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.shardMesh.setMatrixAt(i, this.tmpMat);
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;

    // 4. Step White Ice-Crush Spray & Steam Particles
    // Tint spray smoothly from warm sunlit ice-white in Dusk to cool aurora-lit ice mist in Polar Night
    const duskTint = new THREE.Color('#fff4e8');
    const nightTint = new THREE.Color('#80d4e8');
    this.sprayMat.uniforms.uTint.value.copy(duskTint).lerp(nightTint, nightFactor * 0.72);

    for (let i = 0; i < this.maxSpray; i++) {
      const p = this.sprays[i];
      if (!p.active) {
        this.sprayAlphas[i] = 0;
        continue;
      }

      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.sprayAlphas[i] = 0;
        continue;
      }

      const life = p.age / p.maxAge;
      if (p.isSteam) {
        p.vy *= Math.exp(-0.4 * dt);
        p.vx += 0.65 * dt; // Gentle Arctic crosswind drift
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        this.spraySizes[i] = p.size * (1.0 + life * 2.8);
        this.sprayAlphas[i] = Math.sin(life * Math.PI) * (0.24 - nightFactor * 0.08);
      } else {
        p.vy -= 9.5 * dt;
        p.vx *= Math.exp(-1.1 * dt);
        p.vz *= Math.exp(-1.1 * dt);
        p.x += p.vx * dt;
        p.y = Math.max(0.08, p.y + p.vy * dt);
        p.z += p.vz * dt;
        this.spraySizes[i] = p.size * (0.75 + life * 1.9);
        this.sprayAlphas[i] = (1.0 - life) * (1.0 - life) * 0.68;
      }

      this.sprayPositions[i * 3] = p.x;
      this.sprayPositions[i * 3 + 1] = p.y;
      this.sprayPositions[i * 3 + 2] = p.z;
    }

    this.sprayGeo.attributes.position.needsUpdate = true;
    this.sprayGeo.attributes.aSize.needsUpdate = true;
    this.sprayGeo.attributes.aAlpha.needsUpdate = true;

    // 5. Step Ambient Arctic Windblown Snowflakes (wrapped around ship)
    this.snowPoints.position.set(shipX, 0, shipZ);
    const windX = 4.2 + rammingFactor * 2.5;
    const windZ = -2.8;
    const fallY = -3.4;

    for (let i = 0; i < this.snowCount; i++) {
      const idx = i * 3;
      const seed = this.snowSeeds[i];
      let sx = this.snowPositions[idx] + (windX + Math.sin(time * 1.1 + seed) * 1.2 - fwdX * shipSpeed) * dt;
      let sy = this.snowPositions[idx + 1] + fallY * dt;
      let sz = this.snowPositions[idx + 2] + (windZ + Math.cos(time * 0.9 + seed) * 1.2 - fwdZ * shipSpeed) * dt;

      if (sx > 70) sx -= 140;
      else if (sx < -70) sx += 140;
      if (sz > 70) sz -= 140;
      else if (sz < -70) sz += 140;
      if (sy < 0.2) sy += 44;

      this.snowPositions[idx] = sx;
      this.snowPositions[idx + 1] = sy;
      this.snowPositions[idx + 2] = sz;
    }
    this.snowGeo.attributes.position.needsUpdate = true;
    this.snowMat.opacity = 0.42 + nightFactor * 0.35;
  }
}
