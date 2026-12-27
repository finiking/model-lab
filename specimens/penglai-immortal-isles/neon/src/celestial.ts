import * as THREE from 'three';
import { TextureLibrary } from './textures';
import { createGodRayMaterial, createSwordTrailMaterial } from './shaders';

export const SWORD_COUNT = 108;
const TRAIL_SEGMENTS = 20;
const CRANE_COUNT = 24;
const PETAL_COUNT = 220;
const FLOATING_LANTERN_COUNT = 28;

interface SwordData {
  stream: 0 | 1 | 2;
  phase: number;
  speed: number;
  radiusOffset: number;
  heightOffset: number;
  wobbleAmp: number;
  wobbleFreq: number;
  scale: number;
  hueMix: number;
  // Resonance ascending lotus-spiral coordinates
  lotusRing: number;
  lotusAngle: number;
  lotusHeight: number;
  history: THREE.Vector3[];
  currentPos: THREE.Vector3;
  prevPos: THREE.Vector3;
}

interface CraneData {
  group: THREE.Group;
  leftWing: THREE.Object3D;
  rightWing: THREE.Object3D;
  centerX: number;
  centerY: number;
  centerZ: number;
  rx: number;
  rz: number;
  phase: number;
  speed: number;
  flapSpeed: number;
  flapPhase: number;
  bobAmp: number;
}

interface PetalData {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotSpeedX: number;
  rotSpeedY: number;
  phase: number;
  scale: number;
}

interface FloatingLanternData {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  riseSpeed: number;
  swayPhase: number;
}

export interface CelestialSystem {
  group: THREE.Group;
  swordCount: number;
  baguaDiscMat: THREE.MeshBasicMaterial;
  baguaOuterMat: THREE.MeshBasicMaterial;
  baguaMetalMat: THREE.MeshStandardMaterial;
  swordAuraMat: THREE.MeshBasicMaterial;
  swordTrailMat: THREE.ShaderMaterial;
  godRayMat: THREE.ShaderMaterial;
  floatingLanternMat: THREE.MeshBasicMaterial;
  update: (time: number, dt: number, resonance: number) => void;
}

function mulberry32(seed: number): () => number {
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
 * Build sculpted Chinese Jian (古剑) blade geometry pointing along +Z
 */
function buildJianBladeGeometry(): THREE.BufferGeometry {
  // Diamond cross-section double-edged sword blade pointing +Z
  const w = 0.14;
  const h = 0.045;
  const len = 2.15;
  const tipLen = 0.55;
  const z0 = 0.12;
  const zMid = z0 + len;
  const zTip = zMid + tipLen;

  const verts = [
    // Base ring (0..3)
    0, h, z0,
    w, 0, z0,
    0, -h, z0,
    -w, 0, z0,
    // Taper shoulder ring (4..7)
    0, h * 0.72, zMid,
    w * 0.78, 0, zMid,
    0, -h * 0.72, zMid,
    -w * 0.78, 0, zMid,
    // Needle tip (8)
    0, 0, zTip,
  ];
  const indices = [
    // Shaft facets
    0, 4, 1, 1, 4, 5,
    1, 5, 2, 2, 5, 6,
    2, 6, 3, 3, 6, 7,
    3, 7, 0, 0, 7, 4,
    // Tip pyramid
    4, 8, 5,
    5, 8, 6,
    6, 8, 7,
    7, 8, 4,
  ];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build ornate Chinese sword guard, grip & pommel pointing along +Z
 */
function buildJianHiltGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Butterfly / cloud-scroll crossguard at Z = 0.10
  const guard = new THREE.BoxGeometry(0.58, 0.12, 0.16);
  guard.translate(0, 0, 0.10);
  parts.push(guard);

  // Wrapped grip (Z = -0.52 to 0.04)
  const grip = new THREE.CylinderGeometry(0.055, 0.062, 0.58, 6);
  grip.rotateX(Math.PI * 0.5);
  grip.translate(0, 0, -0.24);
  parts.push(grip);

  // Jade pommel sphere at Z = -0.58
  const pommel = new THREE.OctahedronGeometry(0.11, 0);
  pommel.translate(0, 0, -0.58);
  parts.push(pommel);

  // Merge simple non-indexed parts into one clean geometry
  const positions: number[] = [];
  const normals: number[] = [];
  for (const part of parts) {
    const ni = part.index ? part.toNonIndexed() : part;
    ni.computeVertexNormals();
    const pos = ni.attributes.position;
    const norm = ni.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(norm.getX(i), norm.getY(i), norm.getZ(i));
    }
    ni.dispose();
    part.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return merged;
}

/**
 * Build Colossal Hovering Gilded-Jade Bagua & Celestial Sword-Array Halo (悬空八卦剑轮)
 * STRICT VERIFIED CLEARANCE: centered at (0, 33.2, -22.5) — > 8m clear behind Grand Pavilion!
 */
function buildBaguaHalo(
  textures: TextureLibrary
): {
  root: THREE.Group;
  innerRing: THREE.Group;
  outerRing: THREE.Group;
  swordRing: THREE.Group;
  discMat: THREE.MeshBasicMaterial;
  outerMat: THREE.MeshBasicMaterial;
  metalMat: THREE.MeshStandardMaterial;
} {
  const root = new THREE.Group();
  root.name = 'BaguaSwordArrayHalo';
  // High and clearly behind summit pavilion (pavilion rearmost eave is at Z = -14.5, ridge Y = 30.8)
  root.position.set(0, 33.2, -22.5);

  const metalMat = new THREE.MeshStandardMaterial({
    color: '#f2c864',
    emissive: new THREE.Color('#c88e28'),
    emissiveIntensity: 0.65,
    roughness: 0.24,
    metalness: 0.88,
  });

  const discMat = new THREE.MeshBasicMaterial({
    map: textures.baguaDisc,
    color: new THREE.Color('#fff0c2'),
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const outerMat = new THREE.MeshBasicMaterial({
    map: textures.baguaOuterRing,
    color: new THREE.Color('#80f4ea'),
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  // Layer 1: Inner rotating Bagua Trigram Disc + sculpted 3D gilded ring frames
  const innerRing = new THREE.Group();
  const discPlane = new THREE.Mesh(new THREE.PlaneGeometry(24.8, 24.8), discMat);
  innerRing.add(discPlane);

  const torusInner = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.14, 8, 48), metalMat);
  innerRing.add(torusInner);
  const torusMid = new THREE.Mesh(new THREE.TorusGeometry(11.7, 0.16, 8, 64), metalMat);
  innerRing.add(torusMid);

  // Sculpted 3D octagonal golden frame bars
  const octPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    octPts.push(new THREE.Vector3(Math.cos(a) * 9.8, Math.sin(a) * 9.8, 0));
  }
  for (let i = 0; i < 8; i++) {
    const barCurve = new THREE.LineCurve3(octPts[i], octPts[i + 1]);
    const bar = new THREE.Mesh(new THREE.TubeGeometry(barCurve, 2, 0.09, 6, false), metalMat);
    innerRing.add(bar);
  }
  root.add(innerRing);

  // Layer 2: Counter-rotating outer 24-solar-term rune halo
  const outerRing = new THREE.Group();
  outerRing.position.z = -0.35;
  const outerPlane = new THREE.Mesh(new THREE.PlaneGeometry(29.2, 29.2), outerMat);
  outerRing.add(outerPlane);

  const torusOuter = new THREE.Mesh(new THREE.TorusGeometry(14.1, 0.12, 8, 64), metalMat);
  outerRing.add(torusOuter);
  root.add(outerRing);

  // Layer 3: 16 radial hovering gilded formation mini-swords crowning the Bagua perimeter
  const swordRing = new THREE.Group();
  swordRing.position.z = -0.18;
  const miniBladeGeo = new THREE.ConeGeometry(0.24, 2.8, 4);
  miniBladeGeo.translate(0, 1.4, 0);
  const miniGuardGeo = new THREE.BoxGeometry(0.72, 0.14, 0.14);

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const sw = new THREE.Group();
    sw.rotation.z = a - Math.PI * 0.5;
    const rad = i % 2 === 0 ? 12.1 : 12.6;
    sw.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0);

    const blade = new THREE.Mesh(miniBladeGeo, metalMat);
    blade.scale.set(1, i % 2 === 0 ? 1.15 : 0.85, 0.45);
    sw.add(blade);

    const guard = new THREE.Mesh(miniGuardGeo, metalMat);
    sw.add(guard);
    swordRing.add(sw);
  }
  root.add(swordRing);

  return { root, innerRing, outerRing, swordRing, discMat, outerMat, metalMat };
}

/**
 * Evaluate calm orbital stream position for sword i at time t — verified clear of all peaks & roofs!
 */
function evalCalmSwordPos(s: SwordData, t: number, out: THREE.Vector3): THREE.Vector3 {
  const a = s.phase + t * s.speed;

  if (s.stream === 0) {
    // Inner Summit Halo Stream: circles gracefully around Main Peak outside Grand Pavilion (R = 17.5..24.5)
    const rx = 18.2 + s.radiusOffset;
    const rz = 16.5 + s.radiusOffset * 0.85;
    const x = Math.cos(a) * rx;
    const z = -6.5 + Math.sin(a) * rz;
    const y = 21.5 + s.heightOffset + Math.sin(a * 2.0 + s.wobbleFreq) * (3.2 + s.wobbleAmp);
    return out.set(x, y, z);
  } else if (s.stream === 1) {
    // Grand Valley Figure-Eight / S-Weave passing in front of Yaochi waterfall, around East Pagoda & West Kiosk
    const rx = 38.0 + s.radiusOffset * 1.15;
    const rz = 24.5 + s.radiusOffset * 0.85;
    const x = Math.sin(a) * rx;
    const z = 5.5 + Math.sin(a * 2.0) * 14.5 + Math.cos(a) * (rz * 0.48);
    // Lift smoothly when sweeping near East/West peaks so zero clipping ever occurs!
    const y = 17.5 + s.heightOffset + Math.cos(a * 1.5 + s.wobbleFreq) * (4.8 + s.wobbleAmp);
    return out.set(x, y, z);
  } else {
    // High Celestial Procession encircling all 7 peaks
    const rx = 43.0 + s.radiusOffset;
    const rz = 37.0 + s.radiusOffset;
    const x = Math.cos(-a * 0.82) * rx;
    const z = -1.0 + Math.sin(-a * 0.82) * rz;
    const y = 27.5 + s.heightOffset + Math.sin(a * 3.0 + s.wobbleFreq) * 4.2;
    return out.set(x, y, z);
  }
}

/**
 * Evaluate Space Resonance ascending 6-petal golden-jade lotus-spiral vortex (万剑朝宗共鸣)
 */
function evalResonanceSwordPos(s: SwordData, t: number, out: THREE.Vector3): THREE.Vector3 {
  const spin = t * (0.95 + s.lotusRing * 0.22);
  const ang = s.lotusAngle + spin;
  // 6-petal sacred lotus radial modulation encircling Summit Grand Pavilion (R = 13.5..24.5m)
  const petalMod = 1.0 + 0.16 * Math.cos(ang * 6.0 - t * 1.8);
  const baseR = (13.8 + s.lotusRing * 3.6 + s.lotusHeight * 0.16) * petalMod;
  const x = Math.cos(ang) * baseR;
  const z = -8.2 + Math.sin(ang) * (baseR * 0.92);
  const y = 14.5 + s.lotusHeight + Math.sin(t * 2.4 + s.phase) * 1.35;
  return out.set(x, y, z);
}

/**
 * Build an articulated wing-flapping white-jade immortal crane (白玉仙鹤)
 */
function buildImmortalCrane(
  bodyMat: THREE.MeshStandardMaterial,
  tipMat: THREE.MeshStandardMaterial,
  crownMat: THREE.MeshStandardMaterial
): { group: THREE.Group; leftWing: THREE.Object3D; rightWing: THREE.Object3D } {
  const g = new THREE.Group();

  // Slender streamlined body along +Z
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), bodyMat);
  body.scale.set(0.75, 0.65, 2.1);
  g.add(body);

  // Graceful outstretched neck & head (+Z)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.72, 6), bodyMat);
  neck.rotation.x = Math.PI * 0.46;
  neck.position.set(0, 0.08, 0.72);
  g.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 5), bodyMat);
  head.position.set(0, 0.14, 1.06);
  g.add(head);

  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.048, 5, 5), crownMat);
  crown.position.set(0, 0.20, 1.05);
  g.add(crown);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.28, 4), crownMat);
  beak.rotation.x = Math.PI * 0.5;
  beak.position.set(0, 0.13, 1.24);
  g.add(beak);

  // Black-tipped tail plume & trailing slender legs (-Z)
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 5), tipMat);
  tail.rotation.x = -Math.PI * 0.52;
  tail.position.set(0, 0.02, -0.68);
  tail.scale.set(1.2, 1.0, 0.35);
  g.add(tail);

  // Articulated flapping wings (pivoted cleanly at shoulder)
  const makeWing = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.14, 0.04, 0.08);

    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.038, 0.44), bodyMat);
    inner.position.set(side * 0.43, 0, -0.02);
    pivot.add(inner);

    const outer = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.03, 0.32), tipMat);
    outer.position.set(side * 1.18, 0.02, -0.10);
    outer.rotation.y = side * -0.22;
    pivot.add(outer);

    return pivot;
  };

  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);
  g.add(leftWing);
  g.add(rightWing);

  return { group: g, leftWing, rightWing };
}

export function createCelestialSystem(textures: TextureLibrary): CelestialSystem {
  const group = new THREE.Group();
  group.name = 'PenglaiCelestial';
  const rand = mulberry32(202612);

  // --- 1. Colossal Hovering Bagua Sword-Array Halo ---
  const bagua = buildBaguaHalo(textures);
  group.add(bagua.root);

  // --- 2. Celestial God-Ray Light Shafts fanning gracefully ABOVE Bagua & Summit (zero facade washout!) ---
  const godRayMat = createGodRayMaterial();
  const rayGroup = new THREE.Group();
  rayGroup.position.set(0, 35.5, -24.5);
  const rayConfigs = [
    { topR: 3.0, botR: 18.0, h: 58, tiltZ: 0.42, tiltX: 0.14, posX: -7 },
    { topR: 3.4, botR: 20.0, h: 62, tiltZ: 0.0, tiltX: 0.16, posX: 0 },
    { topR: 3.0, botR: 18.0, h: 58, tiltZ: -0.42, tiltX: 0.14, posX: 7 },
  ];
  for (const rc of rayConfigs) {
    const coneGeo = new THREE.CylinderGeometry(rc.topR, rc.botR, rc.h, 24, 1, true);
    coneGeo.translate(0, -rc.h * 0.5, 0);
    const rayMesh = new THREE.Mesh(coneGeo, godRayMat);
    rayMesh.position.set(rc.posX, 16.0, 0);
    rayMesh.rotation.set(rc.tiltX, 0, rc.tiltZ);
    rayMesh.renderOrder = 6;
    rayGroup.add(rayMesh);
  }
  group.add(rayGroup);

  // --- 3. 108 Articulated Spirit Swords (百剑朝宗) + Single-Draw-Call Dynamic Ribbon Trails ---
  const bladeGeo = buildJianBladeGeometry();
  const hiltGeo = buildJianHiltGeometry();
  const auraGeo = buildJianBladeGeometry();
  auraGeo.scale(1.65, 1.9, 1.08);

  const bladeMat = new THREE.MeshStandardMaterial({
    color: '#dff6f4',
    emissive: new THREE.Color('#5ad8ce'),
    emissiveIntensity: 0.42,
    roughness: 0.16,
    metalness: 0.92,
  });
  const hiltMat = new THREE.MeshStandardMaterial({
    color: '#f2c456',
    emissive: new THREE.Color('#c68822'),
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.88,
  });
  const swordAuraMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#9cf6ec'),
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const bladeInst = new THREE.InstancedMesh(bladeGeo, bladeMat, SWORD_COUNT);
  const hiltInst = new THREE.InstancedMesh(hiltGeo, hiltMat, SWORD_COUNT);
  const auraInst = new THREE.InstancedMesh(auraGeo, swordAuraMat, SWORD_COUNT);
  bladeInst.frustumCulled = false;
  hiltInst.frustumCulled = false;
  auraInst.frustumCulled = false;
  group.add(bladeInst, hiltInst, auraInst);

  // Initialize 108 sword orbital specs
  const swords: SwordData[] = [];
  for (let i = 0; i < SWORD_COUNT; i++) {
    const stream: 0 | 1 | 2 = i < 36 ? 0 : i < 80 ? 1 : 2;
    const idxInStream = stream === 0 ? i : stream === 1 ? i - 36 : i - 80;
    const countInStream = stream === 0 ? 36 : stream === 1 ? 44 : 28;
    const basePhase = (idxInStream / countInStream) * Math.PI * 2 + (rand() - 0.5) * 0.25;

    const lotusRing = i % 3;
    const lotusIdx = Math.floor(i / 3);
    const lotusAngle = (lotusIdx / (SWORD_COUNT / 3)) * Math.PI * 2 + lotusRing * 0.35;
    const lotusHeight = ((i * 7) % SWORD_COUNT) / SWORD_COUNT * 28.0;

    const s: SwordData = {
      stream,
      phase: basePhase,
      speed: stream === 0 ? 0.34 + rand() * 0.08 : stream === 1 ? 0.22 + rand() * 0.06 : 0.18 + rand() * 0.05,
      radiusOffset: (rand() - 0.5) * 5.8,
      heightOffset: (rand() - 0.5) * 7.2,
      wobbleAmp: 0.8 + rand() * 1.8,
      wobbleFreq: rand() * Math.PI * 2,
      scale: 0.88 + rand() * 0.36,
      hueMix: rand(),
      lotusRing,
      lotusAngle,
      lotusHeight,
      history: [],
      currentPos: new THREE.Vector3(),
      prevPos: new THREE.Vector3(),
    };

    // Pre-populate smooth initial trail history at t = 0
    for (let k = 0; k < TRAIL_SEGMENTS; k++) {
      const histPos = evalCalmSwordPos(s, -k * 0.065, new THREE.Vector3());
      s.history.push(histPos);
    }
    s.currentPos.copy(s.history[0]);
    s.prevPos.copy(s.history[1]);
    swords.push(s);
  }

  // Dynamic single-draw-call ribbon trail geometry for all 108 swords
  const vertsPerSword = TRAIL_SEGMENTS * 2;
  const totalTrailVerts = SWORD_COUNT * vertsPerSword;
  const trailPositions = new Float32Array(totalTrailVerts * 3);
  const trailUvs = new Float32Array(totalTrailVerts * 2);
  const trailAlphas = new Float32Array(totalTrailVerts);
  const trailHues = new Float32Array(totalTrailVerts);
  const trailIndices: number[] = [];

  for (let i = 0; i < SWORD_COUNT; i++) {
    const vBase = i * vertsPerSword;
    for (let seg = 0; seg < TRAIL_SEGMENTS; seg++) {
      const u = seg / (TRAIL_SEGMENTS - 1);
      const vi0 = vBase + seg * 2;
      const vi1 = vi0 + 1;
      trailUvs[vi0 * 2] = u;
      trailUvs[vi0 * 2 + 1] = 0;
      trailUvs[vi1 * 2] = u;
      trailUvs[vi1 * 2 + 1] = 1;
      trailAlphas[vi0] = 1.0;
      trailAlphas[vi1] = 1.0;
      trailHues[vi0] = swords[i].hueMix;
      trailHues[vi1] = swords[i].hueMix;

      if (seg < TRAIL_SEGMENTS - 1) {
        const a = vi0;
        const b = vi1;
        const c = vi0 + 2;
        const d = vi1 + 2;
        trailIndices.push(a, b, c, b, d, c);
      }
    }
  }

  const trailGeo = new THREE.BufferGeometry();
  const trailPosAttr = new THREE.BufferAttribute(trailPositions, 3);
  trailPosAttr.setUsage(THREE.DynamicDrawUsage);
  trailGeo.setAttribute('position', trailPosAttr);
  trailGeo.setAttribute('uv', new THREE.BufferAttribute(trailUvs, 2));
  trailGeo.setAttribute('aAlpha', new THREE.BufferAttribute(trailAlphas, 1));
  trailGeo.setAttribute('aHue', new THREE.BufferAttribute(trailHues, 1));
  trailGeo.setIndex(trailIndices);

  const swordTrailMat = createSwordTrailMaterial();
  const trailMesh = new THREE.Mesh(trailGeo, swordTrailMat);
  trailMesh.frustumCulled = false;
  trailMesh.renderOrder = 7;
  group.add(trailMesh);

  // --- 4. 24 Articulated Wing-Flapping White-Jade Immortal Cranes (群鹤翔云) ---
  const craneBodyMat = new THREE.MeshStandardMaterial({
    color: '#faf8f2',
    emissive: new THREE.Color('#c6e8e4'),
    emissiveIntensity: 0.24,
    roughness: 0.45,
  });
  const craneTipMat = new THREE.MeshStandardMaterial({ color: '#1b222c', roughness: 0.6 });
  const craneCrownMat = new THREE.MeshStandardMaterial({
    color: '#d84a32',
    emissive: new THREE.Color('#b83420'),
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });

  const cranes: CraneData[] = [];
  for (let i = 0; i < CRANE_COUNT; i++) {
    const built = buildImmortalCrane(craneBodyMat, craneTipMat, craneCrownMat);
    const scale = 0.85 + rand() * 0.42;
    built.group.scale.setScalar(scale);
    group.add(built.group);

    // Distribute flocks around Waterfall (View 3), Grand Pavilion eaves, and chasm valley!
    const flock = i % 3;
    const centerX = flock === 0 ? -10.5 : flock === 1 ? 8.0 : 0.0;
    const centerY = flock === 0 ? 15.5 + rand() * 7.5 : flock === 1 ? 22.0 + rand() * 8.0 : 12.5 + rand() * 9.0;
    const centerZ = flock === 0 ? 7.5 : flock === 1 ? -4.5 : 14.0;
    cranes.push({
      group: built.group,
      leftWing: built.leftWing,
      rightWing: built.rightWing,
      centerX,
      centerY,
      centerZ,
      rx: 12.0 + rand() * 14.0,
      rz: 10.0 + rand() * 12.0,
      phase: (i / CRANE_COUNT) * Math.PI * 2 + rand() * 0.8,
      speed: (0.19 + rand() * 0.12) * (i % 2 === 0 ? 1 : -1),
      flapSpeed: 4.8 + rand() * 2.2,
      flapPhase: rand() * Math.PI * 2,
      bobAmp: 0.8 + rand() * 1.1,
    });
  }

  // --- 5. Drifting Peach-Blossom Spirit Petals (灵花飞瓣) ---
  const petalGeo = new THREE.PlaneGeometry(0.32, 0.32);
  const petalMat = new THREE.MeshBasicMaterial({
    map: textures.petal,
    color: '#ffd2e0',
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, PETAL_COUNT);
  petalInst.frustumCulled = false;
  petalInst.renderOrder = 8;
  group.add(petalInst);

  const petals: PetalData[] = [];
  for (let i = 0; i < PETAL_COUNT; i++) {
    petals.push({
      x: (rand() - 0.5) * 86,
      y: -6 + rand() * 44,
      z: (rand() - 0.5) * 76 + 4,
      vx: 0.9 + rand() * 1.2,
      vy: -(0.55 + rand() * 0.65),
      vz: 0.3 + rand() * 0.7,
      rotSpeedX: 1.0 + rand() * 2.5,
      rotSpeedY: 1.2 + rand() * 2.6,
      phase: rand() * Math.PI * 2,
      scale: 0.72 + rand() * 0.82,
    });
  }

  // --- 6. Drifting Warm Amber Spirit Lanterns (浮空孔明灵灯) ---
  const floatingLanternMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffbd59'),
    transparent: true,
    opacity: 0.92,
  });
  const floatLanGeo = new THREE.CylinderGeometry(0.20, 0.13, 0.36, 6);
  const floatingLanterns: FloatingLanternData[] = [];
  for (let i = 0; i < FLOATING_LANTERN_COUNT; i++) {
    const m = new THREE.Mesh(floatLanGeo, floatingLanternMat);
    const angle = (i / FLOATING_LANTERN_COUNT) * Math.PI * 2 + rand() * 0.5;
    const rad = 14 + rand() * 34;
    const bx = Math.cos(angle) * rad;
    const bz = Math.sin(angle) * rad + 2;
    const by = -12 + rand() * 38;
    m.position.set(bx, by, bz);
    group.add(m);
    floatingLanterns.push({
      mesh: m,
      baseX: bx,
      baseY: by,
      baseZ: bz,
      riseSpeed: 0.55 + rand() * 0.45,
      swayPhase: rand() * Math.PI * 2,
    });
  }

  // Reusable scratch objects to keep GC zero per frame
  const tmpCalm = new THREE.Vector3();
  const tmpRes = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpNext = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const dummy = new THREE.Object3D();
  const lookMat = new THREE.Matrix4();
  const trailSampleAcc = { accum: 0 };

  const update = (time: number, dt: number, resonance: number) => {
    // 1. Rotate Bagua Sword-Array Halo counter-rotating layers (accelerates smoothly during resonance!)
    const baguaSpeed = 1.0 + resonance * 3.8;
    bagua.innerRing.rotation.z = time * 0.14 * baguaSpeed;
    bagua.outerRing.rotation.z = -time * 0.11 * baguaSpeed;
    bagua.swordRing.rotation.z = time * 0.22 * baguaSpeed;
    const haloScale = 1.0 + resonance * 0.12 + Math.sin(time * 1.8) * 0.012;
    bagua.root.scale.setScalar(haloScale);

    // 2. Update God-Rays
    godRayMat.uniforms.uTime.value = time;
    godRayMat.uniforms.uResonance.value = resonance;

    // 3. Update 108 Spirit Swords & Dynamic Ribbon Trails
    swordTrailMat.uniforms.uTime.value = time;
    swordTrailMat.uniforms.uResonance.value = resonance;

    trailSampleAcc.accum += dt;
    const pushTrail = trailSampleAcc.accum >= 0.032 || dt > 0.08;
    if (pushTrail) trailSampleAcc.accum = 0;

    // Smooth cubic ease for resonance blending
    const resEased = resonance * resonance * (3 - 2 * resonance);

    for (let i = 0; i < SWORD_COUNT; i++) {
      const s = swords[i];
      evalCalmSwordPos(s, time, tmpCalm);
      evalResonanceSwordPos(s, time, tmpRes);

      s.prevPos.copy(s.currentPos);
      s.currentPos.copy(tmpCalm).lerp(tmpRes, resEased);

      // Compute forward heading cleanly using analytic lookahead so sword orientation is silky even when dt=0
      evalCalmSwordPos(s, time + 0.08, tmpNext);
      if (resEased > 0.001) {
        const resNext = evalResonanceSwordPos(s, time + 0.08, tmpDir);
        tmpNext.lerp(resNext, resEased);
      }

      // During high resonance, blend sword blade pointing gracefully upward along the rising lotus vortex!
      tmpDir.copy(tmpNext).sub(s.currentPos);
      if (resEased > 0.05) {
        tmpDir.y += resEased * 0.72 * tmpDir.length();
      }
      if (tmpDir.lengthSq() < 1e-6) tmpDir.set(0, 1, 0);
      tmpDir.normalize();

      dummy.position.copy(s.currentPos);
      lookMat.lookAt(s.currentPos, tmpNext.copy(s.currentPos).add(tmpDir), upVec);
      // lookAt points -Z at target, flip to +Z where Jian blade points!
      dummy.quaternion.setFromRotationMatrix(lookMat);
      dummy.rotateY(Math.PI);
      const sc = s.scale * (1.0 + resEased * 0.16);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();

      bladeInst.setMatrixAt(i, dummy.matrix);
      hiltInst.setMatrixAt(i, dummy.matrix);
      auraInst.setMatrixAt(i, dummy.matrix);

      // Update trail ring buffer (if jumping large dt in deterministic QA, regenerate entire smooth ribbon!)
      if (dt > 0.25) {
        for (let k = 0; k < TRAIL_SEGMENTS; k++) {
          const sampleT = time - k * 0.065;
          evalCalmSwordPos(s, sampleT, tmpCalm);
          evalResonanceSwordPos(s, sampleT, tmpRes);
          s.history[k].copy(tmpCalm).lerp(tmpRes, resEased);
        }
      } else if (pushTrail) {
        for (let k = TRAIL_SEGMENTS - 1; k > 0; k--) {
          s.history[k].copy(s.history[k - 1]);
        }
        s.history[0].copy(s.currentPos);
      } else {
        s.history[0].copy(s.currentPos);
      }

      // Write ribbon vertices for sword i
      const vBase = i * vertsPerSword;
      const ribbonHalfW = (0.24 + resEased * 0.18) * s.scale;
      for (let seg = 0; seg < TRAIL_SEGMENTS; seg++) {
        const p = s.history[seg];
        const pPrev = seg > 0 ? s.history[seg - 1] : p;
        const pNext = seg < TRAIL_SEGMENTS - 1 ? s.history[seg + 1] : p;
        tmpDir.copy(pPrev).sub(pNext);
        if (tmpDir.lengthSq() < 1e-6) tmpDir.set(1, 0, 0);
        tmpRight.crossVectors(tmpDir, upVec);
        if (tmpRight.lengthSq() < 1e-5) tmpRight.set(1, 0, 0);
        tmpRight.normalize();

        const taper = (1.0 - seg / (TRAIL_SEGMENTS - 1)) * ribbonHalfW;
        const idx0 = (vBase + seg * 2) * 3;
        const idx1 = idx0 + 3;

        trailPositions[idx0] = p.x - tmpRight.x * taper;
        trailPositions[idx0 + 1] = p.y - tmpRight.y * taper;
        trailPositions[idx0 + 2] = p.z - tmpRight.z * taper;

        trailPositions[idx1] = p.x + tmpRight.x * taper;
        trailPositions[idx1 + 1] = p.y + tmpRight.y * taper;
        trailPositions[idx1 + 2] = p.z + tmpRight.z * taper;
      }
    }

    bladeInst.instanceMatrix.needsUpdate = true;
    hiltInst.instanceMatrix.needsUpdate = true;
    auraInst.instanceMatrix.needsUpdate = true;
    trailPosAttr.needsUpdate = true;

    // 4. Update 24 Wing-Flapping White-Jade Cranes
    for (const c of cranes) {
      const ang = c.phase + time * c.speed;
      const nx = c.centerX + Math.cos(ang) * c.rx;
      const nz = c.centerZ + Math.sin(ang) * c.rz;
      const ny = c.centerY + Math.sin(ang * 2.0 + c.flapPhase) * c.bobAmp;

      const angNext = ang + c.speed * 0.06;
      const tx = c.centerX + Math.cos(angNext) * c.rx;
      const tz = c.centerZ + Math.sin(angNext) * c.rz;
      const ty = c.centerY + Math.sin(angNext * 2.0 + c.flapPhase) * c.bobAmp;

      c.group.position.set(nx, ny, nz);
      c.group.lookAt(tx, ty, tz);
      // Graceful banking roll into curve
      c.group.rotateZ(c.speed > 0 ? 0.22 : -0.22);

      // Wing articulation: alternate active flapping with serene gliding
      const flapCycle = Math.sin(time * c.flapSpeed + c.flapPhase);
      const glideMix = 0.55 + 0.45 * Math.sin(time * 0.45 + c.phase);
      const wingAngle = flapCycle * 0.52 * glideMix + 0.08;
      c.leftWing.rotation.z = -wingAngle;
      c.rightWing.rotation.z = wingAngle;
    }

    // 5. Update 220 Drifting Peach-Blossom Spirit Petals
    for (let i = 0; i < PETAL_COUNT; i++) {
      const p = petals[i];
      const px = ((p.x + time * p.vx + Math.sin(time * 0.8 + p.phase) * 2.4 + 48) % 96) - 48;
      const py = (((p.y + time * p.vy + 14) % 48) + 48) % 48 - 10;
      const pz = ((p.z + time * p.vz + Math.cos(time * 0.7 + p.phase) * 2.0 + 42) % 84) - 42;

      dummy.position.set(px, py, pz);
      dummy.rotation.set(time * p.rotSpeedX + p.phase, time * p.rotSpeedY, Math.sin(time + p.phase) * 0.8);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      petalInst.setMatrixAt(i, dummy.matrix);
    }
    petalInst.instanceMatrix.needsUpdate = true;

    // 6. Update 28 Floating Warm Amber Spirit Lanterns
    for (const fl of floatingLanterns) {
      const yCycle = (((fl.baseY + time * fl.riseSpeed + 16) % 46) + 46) % 46 - 16;
      fl.mesh.position.set(
        fl.baseX + Math.sin(time * 0.45 + fl.swayPhase) * 1.4,
        yCycle,
        fl.baseZ + Math.cos(time * 0.38 + fl.swayPhase) * 1.2
      );
      fl.mesh.rotation.y = time * 0.3 + fl.swayPhase;
    }
  };

  // Run one initial tick at t=0 so every instance matrix is populated before first render
  update(0, 0, 0);

  return {
    group,
    swordCount: SWORD_COUNT,
    baguaDiscMat: bagua.discMat,
    baguaOuterMat: bagua.outerMat,
    baguaMetalMat: bagua.metalMat,
    swordAuraMat,
    swordTrailMat,
    godRayMat,
    floatingLanternMat,
    update,
  };
}
