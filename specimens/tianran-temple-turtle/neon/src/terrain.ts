import * as THREE from 'three';
import { WORLD, pondSDF } from './types';
import {
  createBarkTextures,
  createBluestoneTextures,
  createCarvedMarbleTextures,
  createGinkgoLeafClusterTexture,
} from './textures';
import { createMountainMistMaterial, createMountainRidgeMaterial } from './shaders';

export interface TerrainRig {
  group: THREE.Group;
  mountainMaterials: THREE.ShaderMaterial[];
  mistMaterials: THREE.ShaderMaterial[];
  stoneLanternGlowMats: THREE.MeshStandardMaterial[];
  stoneLanternLights: THREE.PointLight[];
  update: (time: number, dt: number) => void;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Evaluates natural Mount Qingshi foothill terrain elevation outside the terraced temple pad.
 * Zero tabletop plinth: continuous mountain slopes rising behind the temple and sloping toward
 * the distant Lanjiang / Yangtze valley in front.
 */
function sampleMountainHeight(x: number, z: number): number {
  const r2 = x * x + z * z;
  // Flat stepped pad mask around the courtyard & temple complex
  const inCourtyardX = Math.max(0, Math.abs(x) - 16.2);
  const inCourtyardZ = z < -19.8 ? -19.8 - z : z > 12.6 ? z - 12.6 : 0;
  const padDist = Math.hypot(inCourtyardX, inCourtyardZ);
  const blend = THREE.MathUtils.smoothstep(padDist, 0.0, 14.0);

  // Base terraced ground beneath courtyard
  let baseY = WORLD.DECK_Y - 0.08;
  if (z < -8.2 && Math.abs(x) < 14.2) {
    baseY = WORLD.UPPER_TERRACE_Y - 0.08;
  } else if (z < -2.1 && Math.abs(x) < 16.5) {
    baseY = WORLD.MID_TERRACE_Y - 0.08;
  }

  // Pond basin depression
  const psdf = pondSDF(x, z);
  if (psdf < 0.75) {
    const t = THREE.MathUtils.smoothstep(psdf, -1.25, 0.55);
    baseY = THREE.MathUtils.lerp(WORLD.POND_FLOOR_Y - 0.12, baseY, t);
  }

  // Organic Dabie Mountain slopes rising to north (-Z) and flanks (±X), descending softly south-east (+Z)
  const northRise = Math.max(0, -z - 15.0) * 0.34;
  const flankRise = Math.max(0, Math.abs(x) - 16.0) * 0.19 * THREE.MathUtils.smoothstep(z, 26.0, -28.0);
  const southSlope = -Math.max(0, z - 13.5) * 0.18;
  const ridgeNoise =
    Math.sin(x * 0.065 + z * 0.04) * 2.4 +
    Math.cos(x * 0.11 - z * 0.085) * 1.45 +
    Math.sin(x * 0.24 + z * 0.21) * 0.55;
  const distantFalloff = THREE.MathUtils.clamp(1.0 - r2 / (140 * 140), 0.35, 1.0);
  const mountainY = WORLD.DECK_Y + northRise + flankRise + southSlope + ridgeNoise * distantFalloff;

  return THREE.MathUtils.lerp(baseY, mountainY, blend);
}

/**
 * Builds the continuous Mount Qingshi terrain, stepped bluestone terraces, carved stairs,
 * 5 layered Song-ink mountain silhouettes, distant Yangtze/Lanjiang valley shimmer,
 * ancient overhanging golden ginkgo tree + drifting leaves, cliff pines, mossy boulders, and stone lanterns.
 */
export function buildMountainTerrain(): TerrainRig {
  const group = new THREE.Group();
  const rng = seededRandom(20261219);
  const mountainMaterials: THREE.ShaderMaterial[] = [];
  const mistMaterials: THREE.ShaderMaterial[] = [];
  const stoneLanternGlowMats: THREE.MeshStandardMaterial[] = [];
  const stoneLanternLights: THREE.PointLight[] = [];

  const bluestone = createBluestoneTextures();
  const marble = createCarvedMarbleTextures();
  const bark = createBarkTextures();
  const ginkgoLeafTex = createGinkgoLeafClusterTexture();

  // 1. Continuous Mount Qingshi foothill terrain mesh (260m x 260m)
  const terrainGeo = new THREE.PlaneGeometry(260, 260, 150, 150);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cMoss = new THREE.Color(0x415b38);
  const cDeepPine = new THREE.Color(0x2c4430);
  const cRock = new THREE.Color(0x5d625a);
  const cGinkgoSoil = new THREE.Color(0x6e5f36);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = sampleMountainHeight(x, z);
    posAttr.setY(i, y);

    const n = 0.5 + 0.5 * Math.sin(x * 0.14) * Math.cos(z * 0.13);
    tmpColor.copy(cMoss).lerp(cDeepPine, THREE.MathUtils.clamp((y - 2.0) / 14.0, 0, 1));
    if (y > 8.0) tmpColor.lerp(cRock, 0.25 * n);
    // Warm fallen golden-leaf soil tint under the ancient ginkgo tree
    const dGinkgo = Math.hypot(x - 10.2, z - 1.6);
    if (dGinkgo < 6.5) {
      tmpColor.lerp(cGinkgoSoil, (1.0 - dGinkgo / 6.5) * 0.55);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  // Procedural earthy forest-floor moss & rock grain so distant mountain slopes feel rich & organic
  const groundCanvas = document.createElement('canvas');
  groundCanvas.width = 256;
  groundCanvas.height = 256;
  const gCtx = groundCanvas.getContext('2d')!;
  gCtx.fillStyle = '#c8cec4';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const gx = rng() * 256;
    const gy = rng() * 256;
    const gr = 2 + rng() * 9;
    gCtx.fillStyle = rng() > 0.45 ? 'rgba(92, 118, 76, 0.16)' : 'rgba(176, 168, 132, 0.15)';
    gCtx.beginPath();
    gCtx.arc(gx, gy, gr, 0, Math.PI * 2);
    gCtx.fill();
  }
  const groundTex = new THREE.CanvasTexture(groundCanvas);
  groundTex.wrapS = THREE.RepeatWrapping;
  groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.repeat.set(28, 28);
  groundTex.colorSpace = THREE.SRGBColorSpace;

  const terrainMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Stepped Bluestone Temple Courtyard Terraces (strictly grounded)
  const stoneDeckMat = new THREE.MeshStandardMaterial({
    map: bluestone.map,
    normalMap: bluestone.normalMap,
    roughnessMap: bluestone.roughnessMap,
    roughness: 0.84,
    metalness: 0.05,
  });
  const wallStoneMat = new THREE.MeshStandardMaterial({
    color: 0x7b807a,
    normalMap: bluestone.normalMap,
    roughness: 0.88,
    metalness: 0.04,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    map: marble.map,
    normalMap: marble.normalMap,
    roughnessMap: marble.roughnessMap,
    roughness: 0.58,
    metalness: 0.04,
  });

  // Lower courtyard promenade surrounding the emerald wishing pond (4 joined stone strips, zero pond overlap)
  const addDeckSlab = (x: number, yTop: number, z: number, w: number, h: number, d: number) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, stoneDeckMat);
    mesh.position.set(x, yTop - h * 0.5, z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);
  };
  // South promenade (z: 8.6 .. 12.6)
  addDeckSlab(0, WORLD.DECK_Y, 10.6, 31.0, 1.4, 4.0);
  // North lower strip (z: -2.2 .. -0.4)
  addDeckSlab(0, WORLD.DECK_Y, -1.3, 31.0, 1.4, 1.8);
  // West lower promenade (x: -15.5 .. -7.4)
  addDeckSlab(-11.45, WORLD.DECK_Y, 4.1, 8.1, 1.4, 9.0);
  // East lower promenade (x: 7.4 .. 15.5)
  addDeckSlab(11.45, WORLD.DECK_Y, 4.1, 8.1, 1.4, 9.0);

  // Fill rounded pond corner triangles cleanly on deck top (y = DECK_Y) so zero gap shows at pond corners
  const cornerShape = new THREE.Shape();
  cornerShape.moveTo(-15.5, -2.2);
  cornerShape.lineTo(15.5, -2.2);
  cornerShape.lineTo(15.5, 12.6);
  cornerShape.lineTo(-15.5, 12.6);
  cornerShape.closePath();

  const hole = new THREE.Path();
  const hx = WORLD.POND_HX;
  const hz = WORLD.POND_HZ;
  const cr = WORLD.POND_CORNER_R;
  const cz = WORLD.POND_CZ;
  hole.moveTo(-hx + cr, cz - hz);
  hole.lineTo(hx - cr, cz - hz);
  hole.quadraticCurveTo(hx, cz - hz, hx, cz - hz + cr);
  hole.lineTo(hx, cz + hz - cr);
  hole.quadraticCurveTo(hx, cz + hz, hx - cr, cz + hz);
  hole.lineTo(-hx + cr, cz + hz);
  hole.quadraticCurveTo(-hx, cz + hz, -hx, cz + hz - cr);
  hole.lineTo(-hx, cz - hz + cr);
  hole.quadraticCurveTo(-hx, cz - hz, -hx + cr, cz - hz);
  cornerShape.holes.push(hole);

  const deckCapGeo = new THREE.ShapeGeometry(cornerShape, 24);
  deckCapGeo.rotateX(Math.PI / 2);
  // Remap UVs nicely for tiled bluestone
  const dPos = deckCapGeo.attributes.position as THREE.BufferAttribute;
  const dUv = deckCapGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < dPos.count; i++) {
    dUv.setXY(i, dPos.getX(i) * 0.08, dPos.getZ(i) * 0.08);
  }
  const deckCap = new THREE.Mesh(deckCapGeo, stoneDeckMat);
  deckCap.position.y = WORLD.DECK_Y + 0.008;
  deckCap.receiveShadow = true;
  group.add(deckCap);

  // Middle Incense Terrace (y = 1.60, z: -8.4 .. -2.2)
  addDeckSlab(0, WORLD.MID_TERRACE_Y, -5.3, 32.0, 2.2, 6.2);
  // Retaining stone front wall lip
  const midLip = new THREE.Mesh(new THREE.BoxGeometry(32.2, 0.16, 0.34), marbleMat);
  midLip.position.set(0, WORLD.MID_TERRACE_Y - 0.06, -2.2);
  midLip.receiveShadow = true;
  midLip.castShadow = true;
  group.add(midLip);

  // Upper Grand Hall Terrace (y = 2.65, z: -19.5 .. -8.4)
  addDeckSlab(0, WORLD.UPPER_TERRACE_Y, -13.95, 25.4, 3.0, 11.1);
  const upperLip = new THREE.Mesh(new THREE.BoxGeometry(25.6, 0.16, 0.34), marbleMat);
  upperLip.position.set(0, WORLD.UPPER_TERRACE_Y - 0.06, -8.4);
  upperLip.receiveShadow = true;
  upperLip.castShadow = true;
  group.add(upperLip);

  // Carved stone steps with central imperial cloud-dragon ramp (丹陛御路石)
  const buildStaircase = (
    zTop: number,
    zBottom: number,
    yTop: number,
    yBottom: number,
    width: number,
    steps: number
  ) => {
    const depth = zBottom - zTop;
    const stepD = depth / steps;
    const stepH = (yTop - yBottom) / steps;
    for (let i = 0; i < steps; i++) {
      const h = yTop - yBottom - i * stepH;
      const z = zTop + (i + 0.5) * stepD;
      const step = new THREE.Mesh(new THREE.BoxGeometry(width, h, stepD + 0.03), marbleMat);
      step.position.set(0, yBottom + h * 0.5, z);
      step.castShadow = true;
      step.receiveShadow = true;
      group.add(step);
    }
    // Central carved ramp slab (丹陛石)
    const rampLen = Math.hypot(depth, yTop - yBottom);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, rampLen), marbleMat);
    ramp.position.set(0, (yTop + yBottom) * 0.5 + 0.06, (zTop + zBottom) * 0.5);
    ramp.rotation.x = Math.atan2(yTop - yBottom, depth);
    ramp.castShadow = true;
    ramp.receiveShadow = true;
    group.add(ramp);
    // Flanking stepped marble cheek walls
    for (const sx of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, rampLen + 0.12), marbleMat);
      cheek.position.set(sx * (width * 0.5 + 0.12), (yTop + yBottom) * 0.5 + 0.22, (zTop + zBottom) * 0.5);
      cheek.rotation.x = Math.atan2(yTop - yBottom, depth);
      cheek.castShadow = true;
      cheek.receiveShadow = true;
      group.add(cheek);
    }
  };
  buildStaircase(-2.2, -0.92, WORLD.MID_TERRACE_Y, WORLD.DECK_Y, 4.4, 6);
  buildStaircase(-8.4, -6.92, WORLD.UPPER_TERRACE_Y, WORLD.MID_TERRACE_Y, 5.2, 6);

  // Carved marble terrace balustrades framing the middle & upper terraces
  const addTerraceRail = (x1: number, x2: number, yBase: number, z: number) => {
    const len = Math.abs(x2 - x1);
    const cx = (x1 + x2) * 0.5;
    const base = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 0.22), marbleMat);
    base.position.set(cx, yBase + 0.07, z);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(len - 0.12, 0.48, 0.1), marbleMat);
    panel.position.set(cx, yBase + 0.38, z);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.08, 0.1, 0.22), marbleMat);
    rail.position.set(cx, yBase + 0.66, z);
    [base, panel, rail].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    });
    const postCount = Math.max(2, Math.round(len / 2.2) + 1);
    for (let i = 0; i < postCount; i++) {
      const px = THREE.MathUtils.lerp(x1, x2, i / (postCount - 1));
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.86, 0.18), marbleMat);
      post.position.set(px, yBase + 0.43, z);
      const lotusBud = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), marbleMat);
      lotusBud.scale.set(1, 1.35, 1);
      lotusBud.position.set(px, yBase + 0.94, z);
      post.castShadow = true;
      group.add(post, lotusBud);
    }
  };
  addTerraceRail(-15.5, -2.55, WORLD.MID_TERRACE_Y, -2.25);
  addTerraceRail(2.55, 15.5, WORLD.MID_TERRACE_Y, -2.25);
  addTerraceRail(-12.2, -2.95, WORLD.UPPER_TERRACE_Y, -8.45);
  addTerraceRail(2.95, 12.2, WORLD.UPPER_TERRACE_Y, -8.45);

  // 3. Five Layered Song-Ink Mount Qingshi & Dabie Mountain Ridges
  const ridgeConfigs = [
    { radius: 52, yBase: 1.5, amp: 14.5, freq: 3.0, phase: 0.4, layer: 0.08, arcStart: -Math.PI * 0.95, arcEnd: Math.PI * 0.18 },
    { radius: 74, yBase: 2.0, amp: 20.0, freq: 4.0, phase: 1.5, layer: 0.30, arcStart: -Math.PI * 1.12, arcEnd: Math.PI * 0.32 },
    { radius: 98, yBase: 1.0, amp: 26.5, freq: 5.0, phase: 2.7, layer: 0.55, arcStart: -Math.PI * 1.25, arcEnd: Math.PI * 0.48 },
    { radius: 128, yBase: -1.5, amp: 34.0, freq: 6.0, phase: 0.9, layer: 0.78, arcStart: -Math.PI, arcEnd: Math.PI },
    { radius: 162, yBase: -4.0, amp: 42.0, freq: 5.0, phase: 3.9, layer: 0.96, arcStart: -Math.PI, arcEnd: Math.PI },
  ];

  for (const cfg of ridgeConfigs) {
    const segs = 96;
    const rows = 14;
    const geo = new THREE.PlaneGeometry(1, 1, segs, rows);
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5;
      const v = p.getY(i) + 0.5;
      const ang = THREE.MathUtils.lerp(cfg.arcStart, cfg.arcEnd, u);
      // Organic rounded Song-ink Dabie Mountain silhouette profile (multi-harmonic ridges, zero sharp cones!)
      const h1 = 0.5 + 0.5 * Math.sin(ang * cfg.freq + cfg.phase);
      const h2 = 0.5 + 0.5 * Math.sin(ang * (cfg.freq * 1.9) - cfg.phase * 1.3);
      const h3 = 0.5 + 0.5 * Math.cos(ang * (cfg.freq * 3.4) + cfg.phase * 0.7);
      const peak = (h1 * 0.58 + h2 * 0.28 + h3 * 0.14) * cfg.amp;
      // Lower slightly toward south-east river valley opening (ang ~ +0.8..+1.8)
      const valleyDip = 1.0 - 0.55 * Math.exp(-Math.pow((ang - 1.15) * 1.6, 2));
      const crestY = cfg.yBase + Math.max(3.0, peak * valleyDip);
      const r = cfg.radius + (1.0 - v) * 24.0;
      const y = THREE.MathUtils.lerp(cfg.yBase - 12.0, crestY, v);
      p.setXYZ(i, Math.cos(ang) * r, y, Math.sin(ang) * r - 12.0);
    }
    geo.computeVertexNormals();
    const mat = createMountainRidgeMaterial(cfg.layer);
    mountainMaterials.push(mat);
    const ridgeMesh = new THREE.Mesh(geo, mat);
    group.add(ridgeMesh);
  }

  // Distant sunlit Yangtze / Lanjiang River ribbon (望江石 / 兰江照) glimpsed in the valley & View 4 Zenith
  const riverCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-85, -7.2, 68),
    new THREE.Vector3(-25, -7.2, 58),
    new THREE.Vector3(32, -7.2, 46),
    new THREE.Vector3(84, -7.2, 24),
    new THREE.Vector3(124, -7.2, -10),
  ]);
  const riverGeo = new THREE.TubeGeometry(riverCurve, 48, 8.5, 6, false);
  riverGeo.scale(1, 0.04, 1);
  const riverMat = new THREE.MeshStandardMaterial({
    color: 0x89b3b8,
    roughness: 0.24,
    metalness: 0.42,
    emissive: 0x26444b,
    emissiveIntensity: 0.22,
  });
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  riverMesh.position.y = -7.2;
  group.add(riverMesh);

  // 4. Drifting Mountain Cloud / Mist Ribbons in the Valleys Behind the Temple
  const mistConfigs = [
    { pos: [-16, 11.5, -38], scale: [64, 11, 1], rotY: 0.12 },
    { pos: [22, 14.5, -52], scale: [78, 13, 1], rotY: -0.18 },
    { pos: [-38, 9.0, -24], scale: [46, 9, 1], rotY: 0.48 },
    { pos: [42, 10.5, -26], scale: [48, 10, 1], rotY: -0.45 },
  ];
  for (const mc of mistConfigs) {
    const mat = createMountainMistMaterial();
    mistMaterials.push(mat);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1), mat);
    plane.position.set(mc.pos[0], mc.pos[1], mc.pos[2]);
    plane.scale.set(mc.scale[0], mc.scale[1], mc.scale[2]);
    plane.rotation.y = mc.rotY;
    group.add(plane);
  }

  // 5. HERO ANCIENT GOLDEN GINKGO TREE (千年古银杏) overhanging the East Courtyard & Pond!
  const barkMat = new THREE.MeshStandardMaterial({
    map: bark.map,
    normalMap: bark.normalMap,
    roughness: 0.9,
    metalness: 0.02,
  });

  const ginkgoGroup = new THREE.Group();
  // Positioned cleanly on the east terrace so its overhanging golden boughs frame the right side of the
  // wishing pond & bamboo spout WITHOUT hiding the central '天然禅寺 / 三祖殿' gilded plaques!
  ginkgoGroup.position.set(12.35, WORLD.DECK_Y, 0.95);

  // Stone planter ring grounding the ancient trunk cleanly on the east promenade
  const planterGeo = new THREE.CylinderGeometry(1.72, 1.92, 0.56, 12);
  const planter = new THREE.Mesh(planterGeo, wallStoneMat);
  planter.position.y = 0.28;
  planter.castShadow = true;
  planter.receiveShadow = true;
  ginkgoGroup.add(planter);

  const soilMound = new THREE.Mesh(
    new THREE.SphereGeometry(1.58, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0x5c532c, roughness: 0.96 })
  );
  soilMound.scale.set(1, 0.34, 1);
  soilMound.position.y = 0.45;
  ginkgoGroup.add(soilMound);

  // Helper to add a gnarled tapered branch along a spline
  const addBranch = (pts: THREE.Vector3[], rStart: number, rEnd: number, segs = 14) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, segs, 1.0, 9, false);
    const p = geo.attributes.position as THREE.BufferAttribute;
    const center = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const ringIdx = Math.floor(i / 10);
      const t = ringIdx / segs;
      curve.getPointAt(THREE.MathUtils.clamp(t, 0, 1), center);
      const r = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.85));
      const vx = p.getX(i) - center.x;
      const vy = p.getY(i) - center.y;
      const vz = p.getZ(i) - center.z;
      p.setXYZ(i, center.x + vx * r, center.y + vy * r, center.z + vz * r);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, barkMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    ginkgoGroup.add(mesh);
  };

  // Sculpted ancient twisting trunk
  addBranch(
    [
      new THREE.Vector3(0, 0.2, 0),
      new THREE.Vector3(-0.22, 1.8, -0.15),
      new THREE.Vector3(-0.55, 3.6, -0.3),
      new THREE.Vector3(-0.9, 5.4, -0.1),
      new THREE.Vector3(-0.6, 7.6, -0.4),
    ],
    0.72,
    0.26,
    18
  );

  // Sweeping overhanging golden boughs stretching gracefully over the pond & courtyard!
  const boughs: Array<{ pts: THREE.Vector3[]; r0: number; r1: number; crownPts: THREE.Vector3[] }> = [
    {
      // Dramatic bough sweeping left-forward over the east pond & bamboo spout
      pts: [
        new THREE.Vector3(-0.48, 3.6, -0.2),
        new THREE.Vector3(-2.1, 4.9, 0.45),
        new THREE.Vector3(-3.8, 5.5, 1.15),
        new THREE.Vector3(-4.9, 5.9, 1.45),
      ],
      r0: 0.34,
      r1: 0.08,
      crownPts: [
        new THREE.Vector3(-2.4, 5.4, 0.6),
        new THREE.Vector3(-3.8, 6.0, 1.1),
        new THREE.Vector3(-4.8, 6.2, 1.4),
        new THREE.Vector3(-3.9, 5.4, 1.9),
      ],
    },
    {
      // High sweeping bough reaching toward upper temple terrace
      pts: [
        new THREE.Vector3(-0.7, 4.9, -0.25),
        new THREE.Vector3(-2.5, 6.5, -1.7),
        new THREE.Vector3(-4.1, 7.4, -2.9),
      ],
      r0: 0.30,
      r1: 0.08,
      crownPts: [
        new THREE.Vector3(-2.5, 7.0, -1.7),
        new THREE.Vector3(-3.9, 7.8, -2.8),
        new THREE.Vector3(-2.0, 8.2, -2.4),
      ],
    },
    {
      // Central crown ascending peak
      pts: [
        new THREE.Vector3(-0.6, 6.6, -0.35),
        new THREE.Vector3(-0.3, 8.6, -0.2),
        new THREE.Vector3(0.4, 9.8, 0.2),
      ],
      r0: 0.26,
      r1: 0.07,
      crownPts: [
        new THREE.Vector3(-0.9, 8.6, -0.5),
        new THREE.Vector3(0.3, 9.7, 0.1),
        new THREE.Vector3(-0.4, 9.9, 0.8),
        new THREE.Vector3(1.4, 8.8, -0.6),
      ],
    },
    {
      // East-side balancing bough
      pts: [
        new THREE.Vector3(-0.2, 4.1, 0.1),
        new THREE.Vector3(1.6, 5.4, 0.9),
        new THREE.Vector3(3.1, 6.1, 1.2),
      ],
      r0: 0.28,
      r1: 0.08,
      crownPts: [
        new THREE.Vector3(1.6, 5.9, 0.9),
        new THREE.Vector3(2.9, 6.5, 1.1),
        new THREE.Vector3(2.2, 7.4, -0.3),
      ],
    },
    {
      // Back-east bough framing the Drum Pavilion
      pts: [
        new THREE.Vector3(-0.35, 4.6, -0.2),
        new THREE.Vector3(1.2, 6.2, -1.9),
        new THREE.Vector3(2.4, 7.1, -3.1),
      ],
      r0: 0.24,
      r1: 0.07,
      crownPts: [
        new THREE.Vector3(1.1, 6.8, -1.9),
        new THREE.Vector3(2.3, 7.5, -2.9),
      ],
    },
  ];

  const allCrownCenters: THREE.Vector3[] = [];
  for (const b of boughs) {
    addBranch(b.pts, b.r0, b.r1, 12);
    allCrownCenters.push(...b.crownPts);
  }
  // Exposed gnarled roots gripping the stone planter
  for (let r = 0; r < 5; r++) {
    const a = (r / 5) * Math.PI * 2 + 0.3;
    addBranch(
      [
        new THREE.Vector3(Math.cos(a) * 0.45, 0.85, Math.sin(a) * 0.45),
        new THREE.Vector3(Math.cos(a) * 1.05, 0.52, Math.sin(a) * 1.05),
        new THREE.Vector3(Math.cos(a) * 1.38, 0.26, Math.sin(a) * 1.38),
      ],
      0.22,
      0.08,
      6
    );
  }

  // Lush layered golden ginkgo canopy built from crossed instanced botanical fan-leaf cards (zero sphere blobs!)
  const leafCardGeo = new THREE.PlaneGeometry(1.55, 1.55);
  const leafCardMat = new THREE.MeshStandardMaterial({
    map: ginkgoLeafTex,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.62,
    metalness: 0.04,
    emissive: 0x5c3a06,
    emissiveIntensity: 0.16,
  });
  const totalCanopyCards = allCrownCenters.length * 24;
  const canopyInst = new THREE.InstancedMesh(leafCardGeo, leafCardMat, totalCanopyCards);
  canopyInst.castShadow = true;
  canopyInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const cGoldLight = new THREE.Color(0xffe066);
  const cGoldMid = new THREE.Color(0xf0b82e);
  const cGoldAmber = new THREE.Color(0xd6881c);
  const cLeaf = new THREE.Color();
  let cIdx = 0;
  for (const center of allCrownCenters) {
    for (let k = 0; k < 24; k++) {
      const theta = rng() * Math.PI * 2;
      const phi = (rng() - 0.5) * Math.PI * 0.72;
      const rad = 0.25 + rng() * 1.55;
      dummy.position.set(
        center.x + Math.cos(theta) * Math.cos(phi) * rad * 1.25,
        center.y + Math.sin(phi) * rad * 0.78,
        center.z + Math.sin(theta) * Math.cos(phi) * rad * 1.15
      );
      dummy.rotation.set(
        (rng() - 0.5) * 1.2,
        rng() * Math.PI * 2,
        (rng() - 0.5) * 1.1
      );
      const s = 0.72 + rng() * 0.75;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(cIdx, dummy.matrix);
      const hBlend = THREE.MathUtils.clamp((dummy.position.y - 4.5) / 6.0, 0, 1);
      cLeaf.copy(cGoldAmber).lerp(cGoldMid, rng() * 0.65 + 0.2).lerp(cGoldLight, hBlend * 0.55);
      canopyInst.setColorAt(cIdx, cLeaf);
      cIdx++;
    }
  }
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  ginkgoGroup.add(canopyInst);
  group.add(ginkgoGroup);

  // Secondary smaller golden ginkgo accent tree behind the West Bell Pavilion for warm visual balance
  const addSecondaryGinkgo = (x: number, z: number, scale: number) => {
    const y = sampleMountainHeight(x, z);
    const sg = new THREE.Group();
    sg.position.set(x, y - 0.1, z);
    sg.scale.setScalar(scale);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 4.4, 8), barkMat);
    trunk.position.y = 2.2;
    trunk.castShadow = true;
    sg.add(trunk);
    const cardInst = new THREE.InstancedMesh(leafCardGeo, leafCardMat, 65);
    cardInst.castShadow = true;
    for (let i = 0; i < 65; i++) {
      const a = rng() * Math.PI * 2;
      const r = rng() * 2.2;
      dummy.position.set(Math.cos(a) * r, 4.2 + (rng() - 0.35) * 2.4, Math.sin(a) * r);
      dummy.rotation.set((rng() - 0.5) * 1.1, rng() * Math.PI * 2, (rng() - 0.5) * 1.1);
      const sc = 0.75 + rng() * 0.6;
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      cardInst.setMatrixAt(i, dummy.matrix);
      cLeaf.copy(cGoldAmber).lerp(cGoldLight, rng());
      cardInst.setColorAt(i, cLeaf);
    }
    cardInst.instanceMatrix.needsUpdate = true;
    if (cardInst.instanceColor) cardInst.instanceColor.needsUpdate = true;
    sg.add(cardInst);
    group.add(sg);
  };
  addSecondaryGinkgo(-15.8, -11.5, 0.92);
  addSecondaryGinkgo(14.8, -12.6, 0.88);

  // 6. Drifting & Floating Golden Ginkgo Leaves (220 animated fan-shaped leaves!)
  const fallingLeafShape = new THREE.Shape();
  fallingLeafShape.moveTo(0, 0);
  fallingLeafShape.absarc(0, 0, 0.11, Math.PI * 0.2, Math.PI * 0.46, false);
  fallingLeafShape.lineTo(0, 0.065);
  fallingLeafShape.absarc(0, 0, 0.11, Math.PI * 0.54, Math.PI * 0.8, false);
  fallingLeafShape.closePath();
  const singleLeafGeo = new THREE.ShapeGeometry(fallingLeafShape, 6);
  const singleLeafMat = new THREE.MeshStandardMaterial({
    color: 0xf4c238,
    roughness: 0.48,
    metalness: 0.06,
    emissive: 0x614106,
    emissiveIntensity: 0.18,
    side: THREE.DoubleSide,
  });

  const DRIFT_COUNT = 165;
  const FLOAT_LEAF_COUNT = 55;
  const totalLeaves = DRIFT_COUNT + FLOAT_LEAF_COUNT;
  const leafInst = new THREE.InstancedMesh(singleLeafGeo, singleLeafMat, totalLeaves);
  interface LeafState {
    x0: number;
    y0: number;
    z0: number;
    fallSpeed: number;
    swayAmp: number;
    phase: number;
    floating: boolean;
    scale: number;
  }
  const leaves: LeafState[] = [];
  for (let i = 0; i < totalLeaves; i++) {
    const floating = i >= DRIFT_COUNT;
    if (floating) {
      // Gently floating golden ginkgo leaves resting on the emerald wishing pond surface
      const fx = -5.8 + rng() * 11.8;
      const fz = 0.2 + rng() * 7.8;
      leaves.push({
        x0: fx,
        y0: WORLD.WATER_Y + 0.015,
        z0: fz,
        fallSpeed: 0,
        swayAmp: 0.12 + rng() * 0.16,
        phase: rng() * Math.PI * 2,
        floating: true,
        scale: 0.85 + rng() * 0.55,
      });
    } else {
      leaves.push({
        x0: 2.2 + rng() * 12.2,
        y0: 1.2 + rng() * 9.8,
        z0: -5.2 + rng() * 10.6,
        fallSpeed: 0.34 + rng() * 0.42,
        swayAmp: 0.55 + rng() * 0.75,
        phase: rng() * Math.PI * 2,
        floating: false,
        scale: 0.8 + rng() * 0.65,
      });
    }
    cLeaf.copy(cGoldMid).lerp(cGoldLight, rng());
    leafInst.setColorAt(i, cLeaf);
  }
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  group.add(leafInst);

  // 7. Gnarled Mount Qingshi Cliff Pines (青狮山古松) framing ridges and courtyard flanks
  const pineNeedleMat = new THREE.MeshStandardMaterial({
    color: 0x264834,
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  const addCliffPine = (x: number, z: number, scale: number, leanX = 0) => {
    const y = sampleMountainHeight(x, z);
    const pine = new THREE.Group();
    pine.position.set(x, y - 0.15, z);
    pine.scale.setScalar(scale);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(leanX * 0.35, 2.2, 0.2),
      new THREE.Vector3(leanX * 0.8, 4.4, -0.15),
      new THREE.Vector3(leanX * 1.15, 6.2, 0.1),
    ]);
    const trunkGeo = new THREE.TubeGeometry(curve, 12, 0.24, 7, false);
    const tp = trunkGeo.attributes.position as THREE.BufferAttribute;
    const ctr = new THREE.Vector3();
    for (let i = 0; i < tp.count; i++) {
      const t = Math.floor(i / 8) / 12;
      curve.getPointAt(THREE.MathUtils.clamp(t, 0, 1), ctr);
      const s = THREE.MathUtils.lerp(1.25, 0.34, t);
      tp.setXYZ(i, ctr.x + (tp.getX(i) - ctr.x) * s, ctr.y + (tp.getY(i) - ctr.y) * s, ctr.z + (tp.getZ(i) - ctr.z) * s);
    }
    trunkGeo.computeVertexNormals();
    const trunk = new THREE.Mesh(trunkGeo, barkMat);
    trunk.castShadow = true;
    pine.add(trunk);

    // Classic Chinese layered soft umbrella pine needle boughs (organic multi-puff silhouettes)
    const padSpecs: Array<[number, number, number, number, number]> = [
      [leanX * 0.65 - 1.15, 3.6, 0.55, 1.52, 0.44],
      [leanX * 0.85 + 1.05, 4.5, -0.45, 1.62, 0.46],
      [leanX * 1.02 - 0.45, 5.4, -0.75, 1.78, 0.48],
      [leanX * 1.16 + 0.18, 6.3, 0.12, 1.96, 0.54],
    ];
    for (const [px, py, pz, rx, ry] of padSpecs) {
      for (let sub = 0; sub < 2; sub++) {
        const pad = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0, 2), pineNeedleMat);
        const sOff = sub === 0 ? 1.0 : 0.74;
        pad.scale.set(rx * sOff, ry * sOff, rx * 0.86 * sOff);
        pad.position.set(px + sub * 0.42, py + sub * 0.22, pz - sub * 0.32);
        pad.rotation.y = rng() * Math.PI * 2;
        pad.castShadow = true;
        pad.receiveShadow = true;
        pine.add(pad);
      }
    }
    group.add(pine);
  };

  const pineCoords: Array<[number, number, number, number]> = [
    [-16.2, 6.2, 1.08, 0.8],
    [-17.4, -1.8, 1.18, 0.6],
    [-19.5, -16.0, 1.32, 0.4],
    [-11.8, -22.2, 1.38, 0.2],
    [-4.2, -24.5, 1.44, -0.2],
    [5.8, -23.8, 1.35, 0.3],
    [13.4, -21.5, 1.42, -0.4],
    [18.8, -14.2, 1.28, -0.6],
    [17.6, -2.5, 1.12, -0.7],
    [16.2, 7.6, 1.05, -0.5],
    [-24.0, -9.5, 1.45, 0.3],
    [24.5, -8.5, 1.5, -0.4],
    [-22.5, 12.2, 1.15, 0.5],
    [21.8, 13.8, 1.22, -0.5],
    [-8.5, -29.0, 1.6, 0.1],
    [9.2, -28.5, 1.55, -0.2],
  ];
  for (const [px, pz, sc, lx] of pineCoords) {
    addCliffPine(px, pz, sc, lx);
  }

  // 8. Sculpted Mossy Courtyard Boulders around terraces & steps
  const boulderMat = new THREE.MeshStandardMaterial({
    color: 0x677265,
    roughness: 0.86,
    metalness: 0.04,
    flatShading: true,
  });
  const mossCapMat = new THREE.MeshStandardMaterial({
    color: 0x457340,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
  });
  const addMossyBoulder = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(x, y, z);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 1), boulderMat);
    rock.scale.set(sx, sy, sz);
    rock.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4);
    rock.castShadow = true;
    rock.receiveShadow = true;
    bGroup.add(rock);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.42),
      mossCapMat
    );
    cap.scale.set(sx * 0.9, sy * 0.62, sz * 0.9);
    cap.position.y = sy * 0.34;
    bGroup.add(cap);
    group.add(bGroup);
  };
  addMossyBoulder(-9.2, WORLD.DECK_Y + 0.32, 9.6, 1.05, 0.68, 0.88);
  addMossyBoulder(-10.4, WORLD.DECK_Y + 0.25, 8.7, 0.72, 0.52, 0.66);
  addMossyBoulder(9.6, WORLD.DECK_Y + 0.34, 9.4, 1.12, 0.65, 0.92);
  addMossyBoulder(8.6, WORLD.DECK_Y + 0.26, -0.9, 0.95, 0.58, 0.75);
  addMossyBoulder(-9.8, WORLD.MID_TERRACE_Y + 0.36, -3.2, 0.92, 0.62, 0.82);
  addMossyBoulder(8.9, WORLD.MID_TERRACE_Y + 0.32, -3.1, 0.88, 0.58, 0.78);

  // Sculpted multi-puff hillside shrubs, mossy stone groupings & slender bamboo groves blending courtyard into Mount Qingshi!
  const shrubDarkMat = new THREE.MeshStandardMaterial({ color: 0x2f5334, roughness: 0.92, flatShading: true });
  const shrubMidMat = new THREE.MeshStandardMaterial({ color: 0x456d40, roughness: 0.9, flatShading: true });
  const autumnMapleMat = new THREE.MeshStandardMaterial({ color: 0xa45424, roughness: 0.86, flatShading: true });
  const bambooStalkMat = new THREE.MeshStandardMaterial({ color: 0x527a44, roughness: 0.52 });

  const addOrganicShrubCluster = (cx: number, cz: number, rad: number, isMaple: boolean) => {
    const sy = sampleMountainHeight(cx, cz);
    const puffCount = 4;
    for (let k = 0; k < puffCount; k++) {
      const a = (k / puffCount) * Math.PI * 2 + rng() * 0.8;
      const dist = k === 0 ? 0 : rad * (0.35 + rng() * 0.25);
      const pr = rad * (k === 0 ? 0.58 : 0.36 + rng() * 0.18);
      const mat = isMaple ? (k % 2 === 0 ? autumnMapleMat : shrubMidMat) : k % 2 === 0 ? shrubDarkMat : shrubMidMat;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(pr, 1), mat);
      puff.scale.set(1.15, 0.72 + rng() * 0.25, 1.05);
      puff.position.set(cx + Math.cos(a) * dist, sy + pr * 0.42, cz + Math.sin(a) * dist);
      puff.rotation.set(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5);
      puff.castShadow = true;
      puff.receiveShadow = true;
      group.add(puff);
    }
  };

  const addBambooCluster = (cx: number, cz: number, stalks: number) => {
    const sy = sampleMountainHeight(cx, cz);
    for (let k = 0; k < stalks; k++) {
      const a = (k / stalks) * Math.PI * 2 + rng() * 0.6;
      const d = 0.15 + rng() * 0.85;
      const h = 3.4 + rng() * 2.4;
      const sx = cx + Math.cos(a) * d;
      const sz = cz + Math.sin(a) * d;
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.052, h, 6), bambooStalkMat);
      stalk.position.set(sx, sy + h * 0.5 - 0.1, sz);
      stalk.rotation.z = (rng() - 0.5) * 0.14;
      stalk.rotation.x = (rng() - 0.5) * 0.14;
      stalk.castShadow = true;
      group.add(stalk);
      // Delicate bamboo foliage puff near top
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 + rng() * 0.25, 0), shrubMidMat);
      crown.scale.set(1.3, 0.55, 1.1);
      crown.position.set(sx, sy + h - 0.25, sz);
      group.add(crown);
    }
  };

  const perimeterBlend: Array<[number, number, number, boolean]> = [
    [-15.8, 11.4, 1.45, false], [-13.6, 12.8, 1.25, false], [-9.6, 13.0, 1.35, false],
    [-6.2, 13.0, 1.15, false], [5.4, 13.1, 1.25, false], [10.4, 12.8, 1.4, true],
    [14.8, 11.8, 1.55, false], [15.9, 8.4, 1.4, false], [15.8, 4.2, 1.35, true],
    [-15.8, 7.6, 1.5, false], [-15.9, 3.2, 1.35, false], [-15.8, -0.8, 1.35, false],
    [-16.2, -7.8, 1.55, false], [16.2, -8.2, 1.55, true],
  ];
  for (const [sx, sz, rad, isMaple] of perimeterBlend) {
    addOrganicShrubCluster(sx, sz, rad, isMaple);
    const sy = sampleMountainHeight(sx, sz);
    addMossyBoulder(sx + (rng() - 0.5) * 1.4, sy + 0.16, sz + (rng() - 0.5) * 1.2, rad * 0.58, 0.48, rad * 0.52);
  }
  // Slender green Mount Qingshi bamboo groves flanking the east & west courtyard slopes
  addBambooCluster(-16.4, 1.8, 7);
  addBambooCluster(-15.5, 9.6, 6);
  addBambooCluster(15.6, 6.2, 7);
  addBambooCluster(16.4, -2.0, 6);

  // Winding stone pilgrimage steps descending the southern Mount Qingshi slope (no abrupt plaza edge!)
  for (let i = 0; i < 12; i++) {
    const sz = 12.9 + i * 0.78;
    const sx = -1.6 - Math.sin(i * 0.32) * 1.15;
    const sy = sampleMountainHeight(sx, sz);
    const step = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 0.85), stoneDeckMat);
    step.position.set(sx, sy + 0.1, sz);
    step.rotation.y = Math.cos(i * 0.32) * 0.18;
    step.receiveShadow = true;
    group.add(step);
  }

  // 9. Carved Stone Garden Lanterns (石灯笼) along steps, bridge & courtyard
  const stoneLanternMat = new THREE.MeshStandardMaterial({
    color: 0x9ca097,
    roughness: 0.84,
    metalness: 0.05,
  });

  const addStoneLantern = (x: number, yBase: number, z: number, withPointLight = false) => {
    const lg = new THREE.Group();
    lg.position.set(x, yBase, z);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.22, 6), stoneLanternMat);
    plinth.position.y = 0.11;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.78, 6), stoneLanternMat);
    shaft.position.y = 0.61;
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.2, 0.14, 6), stoneLanternMat);
    tray.position.y = 1.07;

    // Warm candle firebox core
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xffe4ad,
      emissive: 0xff9a36,
      emissiveIntensity: 0.85,
      roughness: 0.35,
    });
    stoneLanternGlowMats.push(glowMat);
    const firebox = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.32, 6), glowMat);
    firebox.position.y = 1.3;

    // 6 thin carved stone corner mullions around firebox
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.34, 0.045), stoneLanternMat);
      bar.position.set(Math.cos(a) * 0.19, 1.3, Math.sin(a) * 0.19);
      lg.add(bar);
    }

    // Sweeping hexagonal pagoda stone roof cap + lotus finial
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.28, 6), stoneLanternMat);
    roof.position.y = 1.6;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), stoneLanternMat);
    finial.scale.set(1, 1.4, 1);
    finial.position.y = 1.79;

    [plinth, shaft, tray, firebox, roof, finial].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      lg.add(m);
    });

    if (withPointLight) {
      const pl = new THREE.PointLight(0xffa042, 0.45, 8.5, 1.6);
      pl.position.set(0, 1.34, 0);
      lg.add(pl);
      stoneLanternLights.push(pl);
    }

    group.add(lg);
  };

  addStoneLantern(-5.25, WORLD.DECK_Y, 9.25, true);
  addStoneLantern(-1.85, WORLD.DECK_Y, 9.25, false);
  addStoneLantern(7.95, WORLD.DECK_Y, 7.65, true);
  addStoneLantern(8.15, WORLD.DECK_Y, 0.15, false);
  addStoneLantern(-2.85, WORLD.MID_TERRACE_Y, -2.55, true);
  addStoneLantern(2.85, WORLD.MID_TERRACE_Y, -2.55, true);
  addStoneLantern(-3.45, WORLD.UPPER_TERRACE_Y, -8.75, false);
  addStoneLantern(3.45, WORLD.UPPER_TERRACE_Y, -8.75, false);

  const update = (time: number, _dt: number) => {
    for (const m of mistMaterials) {
      m.uniforms.uTime.value = time;
    }

    // Animate drifting & pond-floating golden ginkgo leaves deterministically from time
    for (let i = 0; i < totalLeaves; i++) {
      const lf = leaves[i];
      if (lf.floating) {
        const fx = lf.x0 + Math.sin(time * 0.45 + lf.phase) * lf.swayAmp;
        const fz = lf.z0 + Math.cos(time * 0.38 + lf.phase * 1.3) * lf.swayAmp;
        dummy.position.set(fx, WORLD.WATER_Y + 0.016 + Math.sin(time * 1.8 + lf.phase) * 0.008, fz);
        dummy.rotation.set(-Math.PI * 0.5, 0, time * 0.25 + lf.phase);
        dummy.scale.setScalar(lf.scale);
      } else {
        const cycleHeight = 9.4;
        const yRaw = lf.y0 - ((time * lf.fallSpeed + lf.phase * 1.7) % cycleHeight);
        const y = yRaw < WORLD.WATER_Y + 0.05 ? yRaw + cycleHeight : yRaw;
        const driftX = lf.x0 - ((cycleHeight - y) * 0.52) + Math.sin(time * 1.25 + lf.phase) * lf.swayAmp;
        const driftZ = lf.z0 + Math.cos(time * 1.05 + lf.phase * 1.4) * (lf.swayAmp * 0.72);
        dummy.position.set(driftX, y, driftZ);
        dummy.rotation.set(
          time * 1.6 + lf.phase,
          time * 1.1 + lf.phase * 0.7,
          Math.sin(time * 2.1 + lf.phase) * 0.85
        );
        dummy.scale.setScalar(lf.scale);
      }
      dummy.updateMatrix();
      leafInst.setMatrixAt(i, dummy.matrix);
    }
    leafInst.instanceMatrix.needsUpdate = true;
  };

  // Initialize first frame positions immediately
  update(0, 0);

  return {
    group,
    mountainMaterials,
    mistMaterials,
    stoneLanternGlowMats,
    stoneLanternLights,
    update,
  };
}
