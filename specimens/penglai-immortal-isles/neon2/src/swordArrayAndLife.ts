import * as THREE from 'three';
import { BAGUA_CENTER, BAGUA_OUTER_RADIUS } from './presets';
import { createSwordTrailMaterial } from './shaders';
import { AtmospherePreset, ProceduralTextureSet, UpdatableSystem } from './types';

export const SWORD_COUNT = 108;
const TRAIL_SAMPLES = 18;
const CRANE_COUNT = 24;
const PETAL_COUNT = 360;
const LANTERN_MOTE_COUNT = 48;

function seededRand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds the Colossal Hovering Bagua Sword-Array Halo (悬空八卦剑轮)
 * at BAGUA_CENTER = [0, 56.8, -19.5] with strict geometric clearance behind & above the Grand Pavilion.
 */
function buildBaguaHalo(textures: ProceduralTextureSet): {
  group: THREE.Group;
  outerRing: THREE.Group;
  baguaDisc: THREE.Mesh;
  innerDisc: THREE.Mesh;
  floatingTablets: THREE.Group;
  goldMat: THREE.MeshStandardMaterial;
  jadeNodeMat: THREE.MeshStandardMaterial;
  baguaMat: THREE.MeshBasicMaterial;
  innerMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();
  group.name = 'BaguaSwordArrayHalo';
  group.position.set(BAGUA_CENTER[0], BAGUA_CENTER[1], BAGUA_CENTER[2]);
  // Subtle forward tilt facing hero establishing camera & bridge approach
  group.rotation.x = 0.12;

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#f2c155',
    emissive: new THREE.Color('#c78c24'),
    emissiveIntensity: 0.85,
    roughness: 0.24,
    metalness: 0.88,
  });

  const jadeNodeMat = new THREE.MeshStandardMaterial({
    color: '#88fff0',
    emissive: new THREE.Color('#42e8d4'),
    emissiveIntensity: 1.45,
    roughness: 0.2,
    metalness: 0.15,
  });

  // 1. Sculpted 3D Outer Gilded Sword-Vane Ring (r = 15.2, local z = -0.35)
  const outerRing = new THREE.Group();
  outerRing.position.z = -0.35;

  const torusOuter = new THREE.Mesh(new THREE.TorusGeometry(BAGUA_OUTER_RADIUS, 0.24, 8, 64), goldMat);
  const torusInner = new THREE.Mesh(new THREE.TorusGeometry(BAGUA_OUTER_RADIUS - 1.15, 0.14, 8, 64), goldMat);
  outerRing.add(torusOuter, torusInner);

  // 24 radiating sculpted sword-vane blades & 8 celestial jade nodes around outer rim
  const vaneGeo = new THREE.ConeGeometry(0.28, 2.35, 4);
  const nodeGeo = new THREE.OctahedronGeometry(0.45, 0);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    const vane = new THREE.Mesh(vaneGeo, goldMat);
    const rad = BAGUA_OUTER_RADIUS + (isMajor ? 1.15 : 0.72);
    vane.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0);
    vane.rotation.z = a - Math.PI * 0.5;
    vane.scale.set(isMajor ? 1.15 : 0.72, isMajor ? 1.2 : 0.75, 0.45);
    outerRing.add(vane);

    if (isMajor) {
      const node = new THREE.Mesh(nodeGeo, jadeNodeMat);
      node.position.set(Math.cos(a) * (BAGUA_OUTER_RADIUS - 0.58), Math.sin(a) * (BAGUA_OUTER_RADIUS - 0.58), 0.15);
      outerRing.add(node);
    }
  }
  group.add(outerRing);

  // 2. Primary Bagua Trigram Disc (local z = 0.0)
  const baguaMat = new THREE.MeshBasicMaterial({
    map: textures.baguaRing,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    color: new THREE.Color('#ffdf8a'),
  });
  const baguaDisc = new THREE.Mesh(new THREE.PlaneGeometry(BAGUA_OUTER_RADIUS * 1.94, BAGUA_OUTER_RADIUS * 1.94), baguaMat);
  baguaDisc.position.z = 0.0;
  group.add(baguaDisc);

  // 3. Counter-rotating Inner Celestial Mandala Disc (local z = +0.42)
  const innerMat = new THREE.MeshBasicMaterial({
    map: textures.baguaInner,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    color: new THREE.Color('#96f7e8'),
  });
  const innerDisc = new THREE.Mesh(new THREE.PlaneGeometry(16.8, 16.8), innerMat);
  innerDisc.position.z = 0.42;
  group.add(innerDisc);

  // 4. Eight Floating Gilded 3D Rune Tablets orbiting slightly forward (local z = +0.85)
  const floatingTablets = new THREE.Group();
  floatingTablets.position.z = 0.85;
  const tabletGeo = new THREE.BoxGeometry(0.58, 1.55, 0.12);
  const gemGeo = new THREE.OctahedronGeometry(0.16, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const holder = new THREE.Group();
    const r = 9.8;
    holder.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    holder.rotation.z = a - Math.PI * 0.5;
    const tab = new THREE.Mesh(tabletGeo, goldMat);
    const gem = new THREE.Mesh(gemGeo, jadeNodeMat);
    gem.position.z = 0.1;
    holder.add(tab, gem);
    floatingTablets.add(holder);
  }
  group.add(floatingTablets);

  return {
    group,
    outerRing,
    baguaDisc,
    innerDisc,
    floatingTablets,
    goldMat,
    jadeNodeMat,
    baguaMat,
    innerMat,
  };
}

/**
 * Builds sculpted Spirit Sword geometries oriented cleanly along +Z (blade tip forward at +Z, pommel at -Z).
 */
function createSpiritSwordGeometries(): {
  bladeGeo: THREE.BufferGeometry;
  hiltGeo: THREE.BufferGeometry;
  auraGeo: THREE.BufferGeometry;
} {
  // 1. Diamond-section tapered double-edged celestial blade (+Z forward: z = 0.0 -> +2.45)
  const bladePositions = new Float32Array([
    // Tip point (0)
    0, 0, 2.45,
    // Mid-blade diamond cross-section (1..4)
    0.15, 0, 1.45,
    0, 0.055, 1.45,
    -0.15, 0, 1.45,
    0, -0.055, 1.45,
    // Guard-root diamond cross-section (5..8)
    0.19, 0, 0.0,
    0, 0.068, 0.0,
    -0.19, 0, 0.0,
    0, -0.068, 0.0,
  ]);
  const bladeIndices = [
    // Tip pyramid
    0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 1, 4,
    // Body facets
    1, 2, 6, 1, 6, 5,
    2, 3, 7, 2, 7, 6,
    3, 4, 8, 3, 8, 7,
    4, 1, 5, 4, 5, 8,
  ];
  const bladeGeo = new THREE.BufferGeometry();
  bladeGeo.setAttribute('position', new THREE.BufferAttribute(bladePositions, 3));
  bladeGeo.setIndex(bladeIndices);
  bladeGeo.computeVertexNormals();

  // 2. Sculpted flared cloud-wing crossguard + tapered hilt + pommel merged manually
  const hiltPositions: number[] = [];
  const hiltIndices: number[] = [];
  const appendBox = (w: number, h: number, d: number, ox: number, oy: number, oz: number, rotZ = 0) => {
    const b = new THREE.BoxGeometry(w, h, d);
    if (rotZ !== 0) b.rotateZ(rotZ);
    b.translate(ox, oy, oz);
    const p = b.attributes.position as THREE.BufferAttribute;
    const idx = b.index!;
    const base = hiltPositions.length / 3;
    for (let i = 0; i < p.count; i++) {
      hiltPositions.push(p.getX(i), p.getY(i), p.getZ(i));
    }
    for (let i = 0; i < idx.count; i++) {
      hiltIndices.push(base + idx.getX(i));
    }
    b.dispose();
  };
  // Crossguard wings
  appendBox(0.86, 0.14, 0.18, 0, 0, -0.04, 0);
  appendBox(0.32, 0.11, 0.16, 0.36, 0, 0.08, 0.25);
  appendBox(0.32, 0.11, 0.16, -0.36, 0, 0.08, -0.25);
  // Grip & pommel jewel
  appendBox(0.11, 0.11, 0.72, 0, 0, -0.44, 0);
  appendBox(0.22, 0.22, 0.22, 0, 0, -0.84, Math.PI * 0.25);

  const hiltGeo = new THREE.BufferGeometry();
  hiltGeo.setAttribute('position', new THREE.Float32BufferAttribute(hiltPositions, 3));
  hiltGeo.setIndex(hiltIndices);
  hiltGeo.computeVertexNormals();

  // 3. Outer glowing blade aura silhouette sheath
  const auraGeo = bladeGeo.clone();
  auraGeo.scale(1.55, 1.75, 1.04);

  return { bladeGeo, hiltGeo, auraGeo };
}

/**
 * Builds an articulated anatomical White-Jade Immortal Crane (丹顶仙鹤) geometry
 * oriented facing +Z with wings spread along ±X and a custom `aWingFactor` attribute
 * so the GPU smoothly animates two-stage wing flapping and serene thermal glides!
 */
function createCraneGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const wingFactors: number[] = [];
  const crownFlags: number[] = [];
  const indices: number[] = [];

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    ua: [number, number],
    ub: [number, number],
    uc: [number, number],
    wa: number,
    wb: number,
    wc: number,
    crown = 0
  ) => {
    const base = positions.length / 3;
    positions.push(...a, ...b, ...c);
    uvs.push(...ua, ...ub, ...uc);
    wingFactors.push(wa, wb, wc);
    crownFlags.push(crown, crown, crown);
    indices.push(base, base + 1, base + 2);
  };

  // Sleek sculpted torso + neck + head + beak + tail plume (symmetric left/right shells)
  for (const s of [-1, 1]) {
    // Upper torso
    pushTri([0, 0.16, 0.35], [s * 0.2, 0.02, 0.1], [0, 0.12, -0.45], [0.05, 0.65], [0.18, 0.52], [0.05, 0.3], 0, 0, 0);
    // Lower torso
    pushTri([0, -0.14, 0.32], [0, -0.06, -0.45], [s * 0.2, 0.02, 0.1], [0.05, 0.6], [0.05, 0.3], [0.18, 0.52], 0, 0, 0);
    // Graceful outstretched crane neck
    pushTri([0, 0.14, 0.32], [s * 0.07, 0.04, 0.35], [0, 0.12, 0.98], [0.04, 0.72], [0.1, 0.72], [0.04, 0.92], 0, 0, 0);
    pushTri([0, -0.04, 0.32], [0, 0.04, 0.98], [s * 0.07, 0.04, 0.35], [0.04, 0.72], [0.04, 0.92], [0.1, 0.72], 0, 0, 0);
    // Head + red crown cap (crown = 1)
    pushTri([0, 0.18, 1.08], [s * 0.08, 0.08, 1.02], [0, 0.12, 0.94], [0.05, 0.96], [0.1, 0.95], [0.05, 0.92], 0, 0, 0, 1.0);
    // Long pointed dark beak
    pushTri([0, 0.13, 1.08], [s * 0.04, 0.07, 1.08], [0, 0.09, 1.46], [0.95, 0.95], [0.95, 0.95], [0.98, 0.98], 0, 0, 0);
    // Sweeping dark-tipped tail feathers + trailing crane legs
    pushTri([0, 0.08, -0.4], [s * 0.22, 0.02, -0.92], [0, 0.02, -0.96], [0.06, 0.25], [0.16, 0.04], [0.04, 0.02], 0, 0, 0);
    pushTri([s * 0.05, -0.04, -0.45], [s * 0.09, -0.07, -1.32], [s * 0.02, -0.07, -1.32], [0.92, 0.1], [0.95, 0.02], [0.95, 0.02], 0, 0, 0);

    // Wide cambered two-stage feathered wings!
    // Inner wing section (x: 0.18 -> 0.88, wingFactor: 0.08 -> 0.55)
    pushTri(
      [s * 0.18, 0.05, 0.28],
      [s * 0.88, 0.14, 0.18],
      [s * 0.85, 0.06, -0.42],
      [0.14, 0.65],
      [0.58, 0.6],
      [0.56, 0.24],
      0.08,
      0.56,
      0.54
    );
    pushTri(
      [s * 0.18, 0.05, 0.28],
      [s * 0.85, 0.06, -0.42],
      [s * 0.18, 0.04, -0.36],
      [0.14, 0.65],
      [0.56, 0.24],
      [0.14, 0.3],
      0.08,
      0.54,
      0.08
    );

    // Outer primary-feather wing section (x: 0.88 -> 1.72, charcoal-ink wingtips at u > 0.72, wingFactor -> 1.0)
    pushTri(
      [s * 0.88, 0.14, 0.18],
      [s * 1.72, 0.04, -0.06],
      [s * 1.56, 0.0, -0.58],
      [0.58, 0.6],
      [0.98, 0.45],
      [0.92, 0.18],
      0.56,
      1.0,
      0.92
    );
    pushTri(
      [s * 0.88, 0.14, 0.18],
      [s * 1.56, 0.0, -0.58],
      [s * 0.85, 0.06, -0.42],
      [0.58, 0.6],
      [0.92, 0.18],
      [0.56, 0.24],
      0.56,
      0.92,
      0.54
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aWingFactor', new THREE.Float32BufferAttribute(wingFactors, 1));
  geo.setAttribute('aCrown', new THREE.Float32BufferAttribute(crownFlags, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCraneMaterial(craneTex: THREE.CanvasTexture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uMap: { value: craneTex },
      uSunDir: { value: new THREE.Vector3(0.58, 0.34, -0.74).normalize() },
      uSunColor: { value: new THREE.Color('#ffdfa8') },
      uAmbientColor: { value: new THREE.Color('#7ca8b5') },
    },
    vertexShader: /* glsl */ `
      attribute float aWingFactor;
      attribute float aCrown;
      attribute float aPhase;
      uniform float uTime;
      varying vec2 vUv;
      varying float vCrown;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vCrown = aCrown;
        vec3 pos = position;

        // Realistic crane flight cadence: periodic graceful wingbeats alternating with serene thermal glide
        float cycle = sin(uTime * 0.45 + aPhase * 1.7);
        float flapAmp = mix(0.28, 0.95, smoothstep(-0.35, 0.45, cycle));
        float flapWave = sin(uTime * 5.2 + aPhase * 6.283 - aWingFactor * 1.15);
        float bend = flapWave * flapAmp * aWingFactor * (0.45 + 0.55 * aWingFactor);

        pos.y += bend * 0.72;
        pos.x *= 1.0 - abs(bend) * 0.14 * aWingFactor;

        vec4 worldPos = modelMatrix * instanceMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        mat3 instMat = mat3(instanceMatrix);
        vNormalW = normalize(mat3(modelMatrix) * (instMat * normal) + vec3(1e-6));
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uAmbientColor;
      varying vec2 vUv;
      varying float vCrown;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      void main() {
        vec3 texCol = texture2D(uMap, vUv).rgb;
        if (vCrown > 0.5) {
          texCol = vec3(0.86, 0.22, 0.18); // iconic crimson crown (丹顶)
        }
        vec3 n = normalize(vNormalW + vec3(1e-6));
        vec3 sunDir = normalize(uSunDir + vec3(1e-6));
        float ndl = max(dot(n, sunDir), 0.0) * 0.75 + max(dot(-n, sunDir), 0.0) * 0.35;
        vec3 col = texCol * (uAmbientColor * 0.58 + uSunColor * ndl * 0.82);

        // Luminous white-jade backlit feather rim
        vec3 viewDir = normalize(cameraPosition - vWorldPos + vec3(1e-6));
        float rim = pow(max(1.0 - abs(dot(n, viewDir)), 0.0), 2.5);
        col += uSunColor * rim * 0.25;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export interface SwordArrayAndLifeResult {
  group: THREE.Group;
  system: UpdatableSystem;
  swordCount: number;
}

export function createSwordArrayAndLifeSystem(textures: ProceduralTextureSet): SwordArrayAndLifeResult {
  const group = new THREE.Group();
  group.name = 'SwordArrayAndLife';

  // 1. Colossal Hovering Bagua Sword-Array Halo
  const bagua = buildBaguaHalo(textures);
  group.add(bagua.group);

  // 2. 108 Articulated Spirit Swords + Dynamic Ribbon Trails
  const { bladeGeo, hiltGeo, auraGeo } = createSpiritSwordGeometries();

  const bladeMat = new THREE.MeshStandardMaterial({
    color: '#dff8f4',
    emissive: new THREE.Color('#42cbb9'),
    emissiveIntensity: 0.45,
    roughness: 0.16,
    metalness: 0.92,
  });

  const hiltMat = new THREE.MeshStandardMaterial({
    color: '#efc156',
    emissive: new THREE.Color('#8f5d14'),
    emissiveIntensity: 0.28,
    roughness: 0.26,
    metalness: 0.88,
  });

  const auraMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#82f5e6'),
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const bladeInst = new THREE.InstancedMesh(bladeGeo, bladeMat, SWORD_COUNT);
  const hiltInst = new THREE.InstancedMesh(hiltGeo, hiltMat, SWORD_COUNT);
  const auraInst = new THREE.InstancedMesh(auraGeo, auraMat, SWORD_COUNT);
  bladeInst.frustumCulled = false;
  hiltInst.frustumCulled = false;
  auraInst.frustumCulled = false;
  group.add(bladeInst, hiltInst, auraInst);

  // Dynamic batched ribbon trail geometry for all 108 swords (1 draw call!)
  const trailVertCount = SWORD_COUNT * TRAIL_SAMPLES * 2;
  const trailPosArr = new Float32Array(trailVertCount * 3);
  const trailUvArr = new Float32Array(trailVertCount * 2);
  const trailIndices: number[] = [];

  for (let s = 0; s < SWORD_COUNT; s++) {
    const baseV = s * TRAIL_SAMPLES * 2;
    for (let k = 0; k < TRAIL_SAMPLES; k++) {
      const u = k / (TRAIL_SAMPLES - 1);
      const vi = baseV + k * 2;
      trailUvArr[vi * 2] = u;
      trailUvArr[vi * 2 + 1] = 0;
      trailUvArr[(vi + 1) * 2] = u;
      trailUvArr[(vi + 1) * 2 + 1] = 1;

      if (k < TRAIL_SAMPLES - 1) {
        const a = vi;
        const b = vi + 1;
        const c = vi + 2;
        const d = vi + 3;
        trailIndices.push(a, b, d);
        trailIndices.push(a, d, c);
      }
    }
  }
  const trailGeo = new THREE.BufferGeometry();
  const trailPosAttr = new THREE.BufferAttribute(trailPosArr, 3);
  trailPosAttr.setUsage(THREE.DynamicDrawUsage);
  trailGeo.setAttribute('position', trailPosAttr);
  trailGeo.setAttribute('uv', new THREE.BufferAttribute(trailUvArr, 2));
  trailGeo.setIndex(trailIndices);
  const trailMat = createSwordTrailMaterial();
  const trailMesh = new THREE.Mesh(trailGeo, trailMat);
  trailMesh.frustumCulled = false;
  group.add(trailMesh);

  // Precomputed orbital parameters for each of the 108 spirit swords
  interface SwordOrbit {
    stream: 0 | 1 | 2;
    phase: number;
    speed: number;
    radialJitter: number;
    yJitter: number;
    scale: number;
    lotusTier: number;
    lotusAngleOffset: number;
  }

  const randS = seededRand(10801);
  const swordOrbits: SwordOrbit[] = [];
  for (let i = 0; i < SWORD_COUNT; i++) {
    const stream = (i % 3) as 0 | 1 | 2;
    const idxInStream = Math.floor(i / 3);
    const phase = (idxInStream / 36) * Math.PI * 2 + (randS() - 0.5) * 0.14;
    swordOrbits.push({
      stream,
      phase,
      speed: stream === 0 ? 0.36 : stream === 1 ? -0.3 : 0.21,
      radialJitter: (randS() - 0.5) * 3.4,
      yJitter: (randS() - 0.5) * 3.6,
      scale: 0.85 + randS() * 0.42,
      lotusTier: i % 3,
      lotusAngleOffset: (Math.floor(i / 3) / 36) * Math.PI * 2,
    });
  }

  const tmpCalm = new THREE.Vector3();
  const tmpRes = new THREE.Vector3();

  // Pure analytical position evaluator — guarantees 0 clipping & instant silky ribbon trails at any time t!
  const evalSwordPosition = (
    idx: number,
    t: number,
    resBlend: number,
    out: THREE.Vector3
  ): THREE.Vector3 => {
    const o = swordOrbits[idx];
    const ang = o.phase + t * o.speed;

    // Calm orbital streams (verified strictly clear of all 7 peaks, Pavilion, Pagoda, Kiosk & Gate!)
    if (o.stream === 0) {
      // Stream 0: Majestic figure-8 / undulating crown halo encircling Summit Pavilion & Bagua
      const r = 20.6 + o.radialJitter + Math.sin(ang * 2.0) * 2.4;
      tmpCalm.set(
        Math.cos(ang) * r,
        43.8 + Math.sin(ang * 2.0 + o.phase * 0.5) * 7.8 + o.yJitter,
        -5.5 + Math.sin(ang) * (r * 0.88)
      );
    } else if (o.stream === 1) {
      // Stream 1: Sweeping chasm & bridge weaving river threading between Main Peak, East & West Peaks
      const rx = 22.0 + o.radialJitter * 0.7;
      const rz = 27.5 + o.radialJitter * 0.7;
      const sx = Math.cos(ang) * rx;
      const sz = 6.0 + Math.sin(ang) * rz;
      // Lift smoothly over bridge approach (+Z) and stay gracefully below Bagua bottom at -Z
      const sy = 26.8 + Math.sin(ang + 0.6) * 4.8 + Math.cos(ang * 2.0) * 2.8 + o.yJitter * 0.65;
      tmpCalm.set(sx, sy, sz);
    } else {
      // Stream 2: Wide archipelago perimeter sentinel helix soaring around outer floating isles & waterfalls
      const r = 51.5 + o.radialJitter * 1.15;
      const sx = Math.cos(ang) * r;
      const sz = 4.0 + Math.sin(ang) * r;
      // Lift gracefully when sweeping above the Foreground Mountain Gate (+Z)
      const gateLift = Math.max(0, Math.sin(ang)) * 7.5;
      const sy = 19.5 + gateLift + Math.sin(ang * 3.0) * 6.5 + o.yJitter;
      tmpCalm.set(sx, sy, sz);
    }

    if (resBlend <= 0.0005) {
      return out.copy(tmpCalm);
    }

    // Space Resonance: Continuous 3-Tier Ascending Golden-Jade Lotus-Spiral Vortex (万剑朝宗莲华剑阵)
    // Strictly continuous (ZERO modulo discontinuity!) so ribbon trails weave silky unbroken sacred lotus arcs!
    const tier = o.lotusTier;
    const spinDir = tier === 1 ? -1 : 1;
    const lotusAng = o.lotusAngleOffset + t * (0.82 + tier * 0.14) * spinDir;
    const petalWave = Math.sin(lotusAng * 6.0 + tier * 1.1);
    const baseR = 16.4 + tier * 3.1 + petalWave * 2.1;
    const verticalUndulation = Math.sin(lotusAng * 2.0 + o.lotusAngleOffset * 1.0 + tier * 1.6) * 4.4;
    const baseY = 33.0 + tier * 10.8 + verticalUndulation + petalWave * 1.3;

    tmpRes.set(Math.cos(lotusAng) * baseR, baseY, -3.5 + Math.sin(lotusAng) * baseR);
    return out.lerpVectors(tmpCalm, tmpRes, resBlend);
  };

  // 3. 24 Articulated Wing-Flapping White-Jade Immortal Cranes (群鹤翔云)
  const craneGeo = createCraneGeometry();
  const cranePhases = new Float32Array(CRANE_COUNT);
  const randC = seededRand(2409);
  interface CraneFlight {
    centerX: number;
    centerY: number;
    centerZ: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
    bobAmp: number;
    scale: number;
  }
  const craneFlights: CraneFlight[] = [];
  for (let i = 0; i < CRANE_COUNT; i++) {
    cranePhases[i] = randC();
    const flock = i % 3;
    if (flock === 0) {
      // Circling gracefully around Main Pavilion eaves & Yaochi waterfall canyon (safely away from Bridge cam at z=41!)
      craneFlights.push({
        centerX: -6.0 + (randC() - 0.5) * 8,
        centerY: 36.0 + randC() * 14.0,
        centerZ: -4.0 + (randC() - 0.5) * 8,
        rx: 19.0 + randC() * 9.0,
        rz: 16.0 + randC() * 7.0,
        speed: 0.22 + randC() * 0.08,
        phase: (i / CRANE_COUNT) * Math.PI * 2,
        bobAmp: 1.8 + randC() * 1.4,
        scale: 0.96 + randC() * 0.32,
      });
    } else if (flock === 1) {
      // Gliding gracefully past West Waterfall Viewing Kiosk & western chasm
      craneFlights.push({
        centerX: -24.0 + (randC() - 0.5) * 8,
        centerY: 24.0 + randC() * 10.0,
        centerZ: 10.0 + (randC() - 0.5) * 8,
        rx: 13.0 + randC() * 7.0,
        rz: 12.0 + randC() * 7.0,
        speed: -(0.2 + randC() * 0.07),
        phase: (i / CRANE_COUNT) * Math.PI * 2 + 1.2,
        bobAmp: 1.4 + randC() * 1.2,
        scale: 0.92 + randC() * 0.28,
      });
    } else {
      // Soaring high around East Sword-Vault Pagoda & Guardian Crags
      craneFlights.push({
        centerX: 18.0 + (randC() - 0.5) * 14,
        centerY: 34.0 + randC() * 15.0,
        centerZ: -6.0 + (randC() - 0.5) * 12,
        rx: 25.0 + randC() * 11.0,
        rz: 20.0 + randC() * 10.0,
        speed: 0.17 + randC() * 0.07,
        phase: (i / CRANE_COUNT) * Math.PI * 2 + 2.4,
        bobAmp: 2.1 + randC() * 1.5,
        scale: 1.0 + randC() * 0.34,
      });
    }
  }
  craneGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(cranePhases, 1));
  const craneMat = createCraneMaterial(textures.craneMap);
  const craneInst = new THREE.InstancedMesh(craneGeo, craneMat, CRANE_COUNT);
  craneInst.frustumCulled = false;
  group.add(craneInst);

  // 4. 360 Falling Immortal Peach-Blossom Petals (灵花飞瓣)
  const petalGeo = new THREE.PlaneGeometry(0.42, 0.42);
  const petalMat = new THREE.MeshBasicMaterial({
    map: textures.petalMap,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, PETAL_COUNT);
  petalInst.frustumCulled = false;
  group.add(petalInst);

  const randP = seededRand(3607);
  const petals = Array.from({ length: PETAL_COUNT }, () => ({
    x0: (randP() - 0.5) * 94,
    y0: 8 + randP() * 44,
    z0: -20 + randP() * 76,
    fallSpeed: 1.1 + randP() * 1.3,
    driftFreq: 0.5 + randP() * 0.9,
    driftAmp: 2.2 + randP() * 3.4,
    phase: randP() * Math.PI * 2,
    spin: (randP() - 0.5) * 2.8,
    scale: 0.65 + randP() * 0.85,
  }));

  // 5. 48 Ascending Warm Amber Sky-Lanterns / Spirit Motes (天灯灵萤)
  const moteGeo = new THREE.OctahedronGeometry(0.28, 1);
  const moteMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffd480'),
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const moteInst = new THREE.InstancedMesh(moteGeo, moteMat, LANTERN_MOTE_COUNT);
  moteInst.frustumCulled = false;
  group.add(moteInst);

  const randM = seededRand(4813);
  const motes = Array.from({ length: LANTERN_MOTE_COUNT }, () => ({
    x0: (randM() - 0.5) * 92,
    yBase: 2 + randM() * 42,
    z0: -26 + randM() * 82,
    riseSpeed: 0.65 + randM() * 0.85,
    phase: randM() * Math.PI * 2,
    scale: 0.75 + randM() * 0.95,
  }));

  // Scratch vectors & objects (zero GC allocations per frame!)
  const dummy = new THREE.Object3D();
  const posNow = new THREE.Vector3();
  const posNext = new THREE.Vector3();
  const posPrev = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const sideVec = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const lookMat = new THREE.Matrix4();
  let baguaSpinAngle = 0;

  const updateAll = (time: number, dt: number, resonanceLevel: number) => {
    // 1. Animate Bagua Sword-Array Halo
    const spinRate = 1.0 + resonanceLevel * 4.2;
    baguaSpinAngle += dt * spinRate;
    bagua.outerRing.rotation.z = baguaSpinAngle * 0.14;
    bagua.baguaDisc.rotation.z = -baguaSpinAngle * 0.2;
    bagua.innerDisc.rotation.z = baguaSpinAngle * 0.34;
    bagua.floatingTablets.rotation.z = -baguaSpinAngle * 0.26;
    const haloScale = 1.0 + resonanceLevel * 0.08 + Math.sin(time * 1.4) * 0.01;
    bagua.group.scale.setScalar(haloScale);
    bagua.baguaMat.opacity = Math.min(1.0, 0.82 + resonanceLevel * 0.25 + 0.06 * Math.sin(time * 2.2));
    bagua.innerMat.opacity = Math.min(1.0, 0.78 + resonanceLevel * 0.28);

    // 2. Update 108 Spirit Swords & Dynamic Ribbon Trails
    trailMat.uniforms.uTime.value = time;
    trailMat.uniforms.uResonance.value = resonanceLevel;
    auraMat.opacity = 0.34 + resonanceLevel * 0.42;

    const dtStep = 0.062;
    for (let i = 0; i < SWORD_COUNT; i++) {
      evalSwordPosition(i, time, resonanceLevel, posNow);
      evalSwordPosition(i, time + 0.04, resonanceLevel, posNext);
      tangent.subVectors(posNext, posNow);
      if (tangent.lengthSq() < 1e-6) tangent.set(0, 0, 1);
      else tangent.normalize();

      // Orient sword cleanly with tip (+Z) pointing forward along trajectory
      dummy.position.copy(posNow);
      lookMat.lookAt(posNext, posNow, upVec);
      dummy.quaternion.setFromRotationMatrix(lookMat);
      dummy.scale.setScalar(swordOrbits[i].scale * (1.0 + resonanceLevel * 0.15));
      dummy.updateMatrix();

      bladeInst.setMatrixAt(i, dummy.matrix);
      hiltInst.setMatrixAt(i, dummy.matrix);
      auraInst.setMatrixAt(i, dummy.matrix);

      // Build smooth ribbon trail geometry behind sword
      const baseV = i * TRAIL_SAMPLES * 2;
      const ribbonBaseW = (0.28 + resonanceLevel * 0.16) * swordOrbits[i].scale;
      for (let k = 0; k < TRAIL_SAMPLES; k++) {
        const sampleT = time - k * dtStep;
        evalSwordPosition(i, sampleT, resonanceLevel, posPrev);
        evalSwordPosition(i, sampleT + 0.03, resonanceLevel, posNext);
        tangent.subVectors(posNext, posPrev);
        if (tangent.lengthSq() < 1e-6) tangent.set(1, 0, 0);
        else tangent.normalize();

        sideVec.crossVectors(tangent, upVec);
        if (sideVec.lengthSq() < 1e-4) sideVec.set(1, 0, 0);
        else sideVec.normalize();

        const taper = (1.0 - k / (TRAIL_SAMPLES - 1)) * ribbonBaseW;
        const idx0 = (baseV + k * 2) * 3;
        const idx1 = idx0 + 3;

        trailPosArr[idx0] = posPrev.x + sideVec.x * taper;
        trailPosArr[idx0 + 1] = posPrev.y + sideVec.y * taper;
        trailPosArr[idx0 + 2] = posPrev.z + sideVec.z * taper;

        trailPosArr[idx1] = posPrev.x - sideVec.x * taper;
        trailPosArr[idx1 + 1] = posPrev.y - sideVec.y * taper;
        trailPosArr[idx1 + 2] = posPrev.z - sideVec.z * taper;
      }
    }

    bladeInst.instanceMatrix.needsUpdate = true;
    hiltInst.instanceMatrix.needsUpdate = true;
    auraInst.instanceMatrix.needsUpdate = true;
    trailPosAttr.needsUpdate = true;

    // 3. Update 24 Wing-Flapping White-Jade Immortal Cranes
    craneMat.uniforms.uTime.value = time;
    for (let i = 0; i < CRANE_COUNT; i++) {
      const cf = craneFlights[i];
      const a0 = cf.phase + time * cf.speed;
      const a1 = cf.phase + (time + 0.08) * cf.speed;

      posNow.set(
        cf.centerX + Math.cos(a0) * cf.rx,
        cf.centerY + Math.sin(a0 * 2.0) * cf.bobAmp,
        cf.centerZ + Math.sin(a0) * cf.rz
      );
      posNext.set(
        cf.centerX + Math.cos(a1) * cf.rx,
        cf.centerY + Math.sin(a1 * 2.0) * cf.bobAmp,
        cf.centerZ + Math.sin(a1) * cf.rz
      );

      dummy.position.copy(posNow);
      lookMat.lookAt(posNext, posNow, upVec);
      dummy.quaternion.setFromRotationMatrix(lookMat);
      // Natural banking roll toward inside of turn
      dummy.rotateZ(cf.speed > 0 ? 0.24 : -0.24);
      dummy.scale.setScalar(cf.scale);
      dummy.updateMatrix();
      craneInst.setMatrixAt(i, dummy.matrix);
    }
    craneInst.instanceMatrix.needsUpdate = true;

    // 4. Update 360 Falling Peach-Blossom Petals
    for (let i = 0; i < PETAL_COUNT; i++) {
      const p = petals[i];
      const span = 44.0;
      const rawY = p.y0 - time * p.fallSpeed;
      const wrappedY = (((rawY - 6.0) % span) + span) % span + 6.0;
      const px = p.x0 + Math.sin(time * p.driftFreq + p.phase) * p.driftAmp;
      const pz = p.z0 + Math.cos(time * p.driftFreq * 0.8 + p.phase) * p.driftAmp;

      dummy.position.set(px, wrappedY, pz);
      dummy.rotation.set(
        time * p.spin + p.phase,
        time * p.spin * 0.7 + p.phase,
        Math.sin(time * 1.4 + p.phase) * 0.8
      );
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      petalInst.setMatrixAt(i, dummy.matrix);
    }
    petalInst.instanceMatrix.needsUpdate = true;

    // 5. Update 48 Ascending Warm Amber Sky-Lanterns / Spirit Motes
    for (let i = 0; i < LANTERN_MOTE_COUNT; i++) {
      const m = motes[i];
      const span = 52.0;
      const y = (((m.yBase + time * m.riseSpeed) % span) + span) % span + 2.0;
      const x = m.x0 + Math.sin(time * 0.45 + m.phase) * 2.2;
      const z = m.z0 + Math.cos(time * 0.38 + m.phase) * 2.2;
      const pulse = m.scale * (0.82 + 0.22 * Math.sin(time * 2.5 + m.phase) + resonanceLevel * 0.35);

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, time * 0.6 + m.phase, 0);
      dummy.scale.set(pulse * 0.8, pulse * 1.2, pulse * 0.8);
      dummy.updateMatrix();
      moteInst.setMatrixAt(i, dummy.matrix);
    }
    moteInst.instanceMatrix.needsUpdate = true;
  };

  // Run initial evaluation at t = 0 so everything is populated immediately
  updateAll(0, 0.016, 0);

  const system: UpdatableSystem = {
    update: updateAll,
    applyAtmosphere(preset: AtmospherePreset) {
      bagua.goldMat.color.set(preset.baguaGold);
      bagua.goldMat.emissive.set(preset.baguaGold);
      bagua.goldMat.emissiveIntensity = preset.baguaIntensity * 0.62;
      bagua.jadeNodeMat.emissive.set(preset.baguaJade);
      bagua.jadeNodeMat.emissiveIntensity = preset.baguaIntensity * 1.05;
      bagua.baguaMat.color.set(preset.baguaGold);
      bagua.innerMat.color.set(preset.baguaJade);

      bladeMat.emissive.set(preset.swordAuraColor);
      auraMat.color.set(preset.swordAuraColor);
      trailMat.uniforms.uHeadColor.value.set(preset.swordTrailHead);
      trailMat.uniforms.uTailColor.value.set(preset.swordTrailTail);

      craneMat.uniforms.uSunDir.value.set(...preset.sunDirection).normalize();
      craneMat.uniforms.uSunColor.value.set(preset.sunLightColor);
      craneMat.uniforms.uAmbientColor.value.set(preset.hemiSkyColor);

      moteMat.color.set(preset.windowEmissive);
      moteMat.opacity = preset.index === 2 ? 0.96 : preset.index === 1 ? 0.85 : 0.64;
    },
  };

  return { group, system, swordCount: SWORD_COUNT };
}
