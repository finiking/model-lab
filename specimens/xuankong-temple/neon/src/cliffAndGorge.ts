import * as THREE from 'three';
import { BeamSpec, WeatherMode } from './types';
import { MaterialTextureSet } from './textures';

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
 * Exact deterministic Z coordinate of the sheer Jinlong Gorge cliff face
 * at world (x, y). Shared between cliff mesh, 27 carved rock sockets, and
 * 27 cantilevered hemlock beams so every beam seats precisely into its cavity.
 */
export function getCliffFaceZ(x: number, y: number): number {
  const clampedX = Math.max(-9.0, Math.min(9.0, x));
  // Concave protective cliff amphitheater hugging the monastery
  const concave = 0.025 * Math.min(clampedX * clampedX, 46.0);
  // Subtle natural sedimentary relief
  const strata =
    Math.sin(x * 0.48 + 0.4) * 0.14 +
    Math.sin(y * 0.65 + x * 0.22) * 0.09 +
    Math.cos(y * 1.45 - x * 0.35) * 0.04;

  let z = -1.78 + concave + strata;

  // Lower cliff foot & river bank talus slope (y < 2.6)
  if (y < 2.6) {
    const t = Math.max(0, (2.6 - y) / 2.6);
    z += t * t * 1.85;
  }

  // Iconic upper overhanging rock canopy (天然岩檐遮蔽) above y = 13.6
  if (y > 13.6) {
    const t = Math.min(1, (y - 13.6) / 3.8);
    // Smooth S-curve outward overhang peaking around y = 16.5..18.4
    const overhang = t * t * (3 - 2 * t) * 4.35;
    // Slight rocky arch higher at center
    const centerBoost = Math.max(0, 1 - (clampedX * clampedX) / 68.0) * 0.85 * t;
    z += overhang + centerBoost;
  }

  // Uppermost summit crown tapering gently back near y > 18.2
  if (y > 18.2) {
    const t = Math.min(1, (y - 18.2) / 2.0);
    z -= t * t * 1.65;
  }

  return z;
}

/**
 * Exact 27 cantilevered hemlock beams (27 根铁杉半插飞梁) anchored into 27 carved rock sockets:
 * - South Pavilion (南楼): 6 lower + 5 upper = 11 beams
 * - Suspended Connecting Walkway (长线凌空栈道): 5 beams
 * - North Pavilion / Sanjiao Hall (北楼·三教殿): 6 lower + 5 upper = 11 beams
 * Total = 27 authentic cantilevered beams.
 */
export function buildBeamSpecs(): BeamSpec[] {
  const specs: BeamSpec[] = [];
  let id = 1;

  const pushBeam = (
    x: number,
    y: number,
    outreach: number,
    embedDepth: number,
    width: number,
    height: number,
    zone: 'south' | 'bridge' | 'north',
    tier: 'lower' | 'upper'
  ) => {
    specs.push({
      id: id++,
      x,
      y,
      cliffZ: getCliffFaceZ(x, y),
      outreach,
      embedDepth,
      width,
      height,
      zone,
      tier,
    });
  };

  // 1. South Pavilion Lower Deck (6 heavy main cantilevers, y = 5.25)
  const southLowerX = [-5.75, -4.95, -4.15, -3.35, -2.55, -1.75];
  for (const x of southLowerX) {
    pushBeam(x, 5.25, 2.75, 1.45, 0.21, 0.24, 'south', 'lower');
  }

  // 2. South Pavilion Upper Gallery Anchor Tier (5 cantilevers, y = 8.35)
  const southUpperX = [-5.35, -4.45, -3.55, -2.65, -1.85];
  for (const x of southUpperX) {
    pushBeam(x, 8.35, 2.25, 1.35, 0.17, 0.19, 'south', 'upper');
  }

  // 3. Suspended Connecting Bridge (5 cantilevered plank-bridge brackets, y = 6.35)
  const bridgeX = [-1.15, -0.55, 0.05, 0.65, 1.25];
  for (const x of bridgeX) {
    pushBeam(x, 6.35, 1.85, 1.30, 0.16, 0.18, 'bridge', 'lower');
  }

  // 4. North Pavilion Lower Deck (6 heavy main cantilevers, y = 5.65 — staggered higher!)
  const northLowerX = [1.85, 2.65, 3.45, 4.25, 5.05, 5.85];
  for (const x of northLowerX) {
    pushBeam(x, 5.65, 2.85, 1.45, 0.21, 0.24, 'north', 'lower');
  }

  // 5. North Pavilion / Sanjiao Hall Upper Anchor Tier (5 cantilevers, y = 8.95)
  const northUpperX = [2.15, 3.05, 3.95, 4.85, 5.65];
  for (const x of northUpperX) {
    pushBeam(x, 8.95, 2.35, 1.35, 0.17, 0.19, 'north', 'upper');
  }

  return specs; // Exactly 27 beams
}

export interface CliffAndGorgeBuild {
  root: THREE.Group;
  beamSpecs: BeamSpec[];
  socketGlowMaterial: THREE.MeshStandardMaterial;
  cliffSnowUniform: { value: number };
  pineMaterial: THREE.MeshStandardMaterial;
  riverMaterial: THREE.ShaderMaterial;
  cloudMeshes: Array<{
    mesh: THREE.Mesh;
    baseX: number;
    speed: number;
    span: number;
    phase: number;
    mat: THREE.ShaderMaterial;
  }>;
  snowPoints: THREE.Points;
  snowMaterial: THREE.PointsMaterial;
  snowVelocities: Float32Array;
  update: (time: number, dt: number, weather: WeatherMode, explodeProgress: number, stressFlow: boolean) => void;
}

export function buildCliffAndGorge(textures: MaterialTextureSet): CliffAndGorgeBuild {
  const root = new THREE.Group();
  root.name = 'CliffAndGorge';
  const beamSpecs = buildBeamSpecs();
  const rng = mulberry32(20261130);

  // =========================================================================
  // 1. MUSEUM WALNUT & BRUSHED-BRASS PLINTH (胡桃木与拉丝黄铜底座)
  // =========================================================================
  const plinthGroup = new THREE.Group();
  plinthGroup.name = 'MuseumPlinth';

  const walnutMat = new THREE.MeshStandardMaterial({
    map: textures.walnutMap,
    roughness: 0.56,
    metalness: 0.08,
    color: new THREE.Color('#3b281d'),
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#b69252'),
    roughness: 0.34,
    metalness: 0.82,
  });

  // Main upper plinth tier
  const upperBase = new THREE.Mesh(new THREE.BoxGeometry(19.0, 0.72, 13.0), walnutMat);
  upperBase.position.set(0, -0.36, -0.1);
  upperBase.receiveShadow = true;
  upperBase.castShadow = true;
  plinthGroup.add(upperBase);

  // Stepped wider lower footer
  const lowerBase = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.42, 13.6), walnutMat);
  lowerBase.position.set(0, -0.92, -0.1);
  lowerBase.receiveShadow = true;
  plinthGroup.add(lowerBase);

  // Brushed brass perimeter inlay strip between upper and lower tiers
  const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(19.16, 0.09, 13.16), brassMat);
  brassTrim.position.set(0, -0.71, -0.1);
  plinthGroup.add(brassTrim);

  // Thin brass top edge bezel framing the gorge diorama
  const topBezelParts: Array<[number, number, number, number, number, number]> = [
    [19.08, 0.07, 0.14, 0, 0.02, 6.38],
    [19.08, 0.07, 0.14, 0, 0.02, -6.58],
    [0.14, 0.07, 13.08, -9.48, 0.02, -0.1],
    [0.14, 0.07, 13.08, 9.48, 0.02, -0.1],
  ];
  for (const [w, h, d, x, y, z] of topBezelParts) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), brassMat);
    m.position.set(x, y, z);
    plinthGroup.add(m);
  }

  // Four brushed brass corner feet
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.9), brassMat);
      foot.position.set(sx * 9.2, -1.21, -0.1 + sz * 6.2);
      plinthGroup.add(foot);
    }
  }

  // Engraved front museum nameplate
  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.72, 0.12), brassMat);
  plaqueFrame.position.set(0, -0.45, 6.45);
  plinthGroup.add(plaqueFrame);

  const plaqueFaceMat = new THREE.MeshStandardMaterial({
    map: textures.museumPlaqueMap,
    roughness: 0.36,
    metalness: 0.65,
  });
  const plaqueFace = new THREE.Mesh(new THREE.PlaneGeometry(4.92, 0.60), plaqueFaceMat);
  plaqueFace.position.set(0, -0.45, 6.515);
  plinthGroup.add(plaqueFace);

  root.add(plinthGroup);

  // =========================================================================
  // 2. SHEER STRATIFIED CLIFF WALL WITH OVERHANG & 27 REAL RECESSED SOCKETS
  // =========================================================================
  const cliffSnowUniform = { value: 0.0 };
  const cliffMat = new THREE.MeshStandardMaterial({
    map: textures.cliffMap,
    bumpMap: textures.cliffBump,
    bumpScale: 0.24,
    roughness: 0.88,
    metalness: 0.04,
    vertexColors: true,
  });

  // Inject subtle snow-dusting on upward-facing cliff ledges in Winter Snow climate
  cliffMat.onBeforeCompile = (shader) => {
    shader.uniforms.uSnow = cliffSnowUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vCliffWorldNormal;
         varying vec3 vCliffWorldPos;`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
         vCliffWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vCliffWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uSnow;
         varying vec3 vCliffWorldNormal;
         varying vec3 vCliffWorldPos;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float snowUp = smoothstep(0.42, 0.84, vCliffWorldNormal.y);
         float snowNoise = fract(sin(dot(floor(vCliffWorldPos.xz * 7.0), vec2(12.9898, 78.233))) * 43758.5453);
         float snowMask = clamp(uSnow * snowUp * (0.72 + 0.28 * snowNoise), 0.0, 0.85);
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.76, 0.81, 0.86), snowMask);`
      );
  };

  // Build watertight sculpted cliff block: high-resolution front face + back/sides/top
  const cliffWidth = 18.6;
  const cliffHeight = 19.6;
  const segX = 148;
  const segY = 112;
  const backZ = -6.35;

  const frontGeo = new THREE.PlaneGeometry(cliffWidth, cliffHeight, segX, segY);
  const posAttr = frontGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);

  const cOchre = new THREE.Color('#dec5a3');
  const cIron = new THREE.Color('#a69b8f');
  const cDarkCrevice = new THREE.Color('#3c3128');
  const cMoss = new THREE.Color('#7a8c66');
  const cTmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i) + cliffHeight * 0.5; // 0 .. cliffHeight
    let pz = getCliffFaceZ(px, py);

    // Sculpted side framing buttresses on extreme left/right edges
    const absX = Math.abs(px);
    if (absX > 6.8) {
      const sideT = Math.min(1, (absX - 6.8) / 2.5);
      pz += sideT * sideT * 1.45 * (1 - Math.max(0, (py - 14.5) / 6.0));
    }

    // Stratified micro-chisel ledges
    const ledge = Math.sin(py * 2.7 + px * 0.35) * 0.09 + Math.sin(px * 1.9 - py * 1.1) * 0.05;
    pz += ledge;

    // REAL 27 CARVED ROCK SOCKETS: recess cliff vertices inward at each beam socket!
    let inSocket = 0;
    for (let b = 0; b < beamSpecs.length; b++) {
      const bm = beamSpecs[b];
      const dx = Math.abs(px - bm.x);
      const dy = Math.abs(py - bm.y);
      const hw = bm.width * 0.72;
      const hh = bm.height * 0.72;
      if (dx < hw + 0.09 && dy < hh + 0.09) {
        const sx = Math.max(0, 1 - Math.max(0, dx - hw * 0.55) / (hw * 0.65));
        const sy = Math.max(0, 1 - Math.max(0, dy - hh * 0.55) / (hh * 0.65));
        const depthMask = sx * sy;
        if (depthMask > inSocket) inSocket = depthMask;
      }
    }
    if (inSocket > 0.01) {
      pz -= inSocket * 1.15;
    }

    posAttr.setXYZ(i, px, py, pz);

    // Rich vertical geological vertex color variation
    const strataBand = 0.5 + 0.5 * Math.sin(py * 1.35 + px * 0.16);
    cTmp.copy(cIron).lerp(cOchre, strataBand * 0.82);

    // Darker cool shade directly beneath the natural overhanging rock canopy
    if (py > 12.2 && py < 15.6) {
      const underShade = Math.sin(((py - 12.2) / 3.4) * Math.PI);
      cTmp.lerp(cDarkCrevice, underShade * 0.42);
    }
    // Damp moss & darker wet limestone near the gorge stream
    if (py < 2.2) {
      const wet = 1 - py / 2.2;
      cTmp.lerp(cMoss, wet * 0.45);
      cTmp.multiplyScalar(0.75 + 0.25 * (1 - wet));
    }
    // Darken socket cavities deeply
    if (inSocket > 0.05) {
      cTmp.lerp(cDarkCrevice, Math.min(1, inSocket * 1.25));
    }

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }

  frontGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  frontGeo.computeVertexNormals();

  const cliffFrontMesh = new THREE.Mesh(frontGeo, cliffMat);
  cliffFrontMesh.castShadow = true;
  cliffFrontMesh.receiveShadow = true;
  root.add(cliffFrontMesh);

  // Build watertight sculpted back, left, right, and top rock faces seamlessly closing the cliff block
  const sideMat = new THREE.MeshStandardMaterial({
    map: textures.cliffMap,
    bumpMap: textures.cliffBump,
    bumpScale: 0.2,
    roughness: 0.9,
    color: new THREE.Color('#9c866e'),
  });
  sideMat.onBeforeCompile = cliffMat.onBeforeCompile;

  // Helper to stitch cliff side/top strips from frontGeo perimeter to backZ
  const buildPerimeterStrip = (indices: number[], targetPoints: Array<[number, number, number]>) => {
    const n = indices.length;
    const verts: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i < n; i++) {
      const fi = indices[i];
      const fx = posAttr.getX(fi);
      const fy = posAttr.getY(fi);
      const fz = posAttr.getZ(fi);
      const [bx, by, bz] = targetPoints[i];
      verts.push(fx, fy, fz, bx, by, bz);
      const u = i / Math.max(1, n - 1);
      uvs.push(u * 2.2, 0, u * 2.2, 1);
      if (i < n - 1) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        idx.push(a, b, c, b, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, sideMat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  const cols = segX + 1;
  // Top cap strip (row 0 in PlaneGeometry is top y)
  const topIdx: number[] = [];
  const topBack: Array<[number, number, number]> = [];
  for (let c = 0; c <= segX; c++) {
    topIdx.push(c);
    const x = posAttr.getX(c);
    // Natural jagged summit ridge
    const summitY = cliffHeight - 0.15 + Math.sin(x * 0.55) * 0.45 + Math.cos(x * 1.1) * 0.25;
    topBack.push([x, summitY, backZ]);
  }
  root.add(buildPerimeterStrip(topIdx, topBack));

  // Left cliff flank strip (col = 0, top to bottom)
  const leftIdx: number[] = [];
  const leftBack: Array<[number, number, number]> = [];
  for (let r = segY; r >= 0; r--) {
    const fi = r * cols;
    leftIdx.push(fi);
    leftBack.push([-cliffWidth * 0.5, posAttr.getY(fi), backZ]);
  }
  root.add(buildPerimeterStrip(leftIdx, leftBack));

  // Right cliff flank strip (col = segX, top to bottom)
  const rightIdx: number[] = [];
  const rightBack: Array<[number, number, number]> = [];
  for (let r = 0; r <= segY; r++) {
    const fi = r * cols + segX;
    rightIdx.push(fi);
    rightBack.push([cliffWidth * 0.5, posAttr.getY(fi), backZ]);
  }
  root.add(buildPerimeterStrip(rightIdx, rightBack));

  // Solid rear rock cut-face (clean museum geological slice at backZ)
  const backPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(cliffWidth, cliffHeight),
    new THREE.MeshStandardMaterial({
      map: textures.cliffMap,
      roughness: 0.94,
      color: new THREE.Color('#3b322b'),
    })
  );
  backPlane.position.set(0, cliffHeight * 0.5, backZ);
  backPlane.rotation.y = Math.PI;
  root.add(backPlane);

  // Additional sculptural overhanging limestone shelves framing the upper canopy (flat horizontal stratified ledges)
  const cragGeo = new THREE.SphereGeometry(1.0, 28, 20);
  const cragPos = cragGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cragPos.count; i++) {
    const vx = cragPos.getX(i);
    const vy = cragPos.getY(i);
    const vz = cragPos.getZ(i);
    // Angular horizontal sedimentary shelf stepping
    const shelf = 0.11 * Math.sin(vy * 9.5 + vx * 1.1) + 0.07 * Math.cos(vx * 4.2 + vz * 3.8);
    const flatTop = vy > 0.35 ? 0.35 + (vy - 0.35) * 0.45 : vy;
    cragPos.setXYZ(i, vx * (1 + shelf), flatTop * (0.95 + 0.05 * shelf), vz * (1 + shelf * 0.9));
  }
  cragGeo.computeVertexNormals();

  const cragConfigs: Array<[number, number, number, number, number, number, number]> = [
    [-6.6, 16.9, 1.35, 3.2, 1.55, 2.25, 0.12],
    [-2.4, 17.8, 2.35, 3.8, 1.45, 2.55, -0.08],
    [2.6, 17.9, 2.4, 3.9, 1.48, 2.5, 0.06],
    [6.7, 16.8, 1.3, 3.1, 1.6, 2.2, -0.14],
  ];
  for (const [cx, cy, cz, sx, sy, sz, rotY] of cragConfigs) {
    const m = new THREE.Mesh(cragGeo, sideMat);
    m.position.set(cx, cy, cz);
    m.scale.set(sx, sy, sz);
    m.rotation.set(0.1, rotY, (rng() - 0.5) * 0.2);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
  }

  // =========================================================================
  // 3. 27 AUTHENTIC CARVED ROCK SOCKETS (凿壁梁孔) + LUMINOUS FORCE RIMS
  // =========================================================================
  const socketGroup = new THREE.Group();
  socketGroup.name = 'CarvedRockSockets27';

  const socketInteriorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0c0908'),
    roughness: 0.98,
    metalness: 0.0,
  });
  const socketRimStoneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6a5743'),
    bumpMap: textures.cliffBump,
    bumpScale: 0.12,
    roughness: 0.9,
  });
  const socketGlowMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e2b15a'),
    emissive: new THREE.Color('#f4a836'),
    emissiveIntensity: 0.0,
    roughness: 0.35,
    metalness: 0.4,
    transparent: true,
    opacity: 0.0,
  });

  for (const bm of beamSpecs) {
    const holder = new THREE.Group();
    holder.position.set(bm.x, bm.y, bm.cliffZ);

    // Deep dark recessed rock chamber behind the cliff surface
    const cavity = new THREE.Mesh(
      new THREE.BoxGeometry(bm.width * 1.18, bm.height * 1.18, bm.embedDepth + 0.18),
      socketInteriorMat
    );
    cavity.position.z = -(bm.embedDepth + 0.1) * 0.5 + 0.04;
    holder.add(cavity);

    // Chiselled stone collar framing the square rock hole
    const t = 0.055;
    const w = bm.width * 1.26;
    const h = bm.height * 1.26;
    const collarBars: Array<[number, number, number, number, number]> = [
      [w + t * 2, t, 0.16, 0, h * 0.5 + t * 0.5],
      [w + t * 2, t, 0.16, 0, -(h * 0.5 + t * 0.5)],
      [t, h, 0.16, -(w * 0.5 + t * 0.5), 0],
      [t, h, 0.16, w * 0.5 + t * 0.5, 0],
    ];
    for (const [bw, bh, bd, bx, by] of collarBars) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), socketRimStoneMat);
      bar.position.set(bx, by, 0.03);
      holder.add(bar);
    }

    // Engineering luminous gold socket outline (illuminates during Explode / Stress Flow)
    const gw = bm.width * 1.38;
    const gh = bm.height * 1.38;
    const gt = 0.032;
    const glowBars: Array<[number, number, number, number]> = [
      [gw + gt, gt, 0, gh * 0.5],
      [gw + gt, gt, 0, -gh * 0.5],
      [gt, gh, -gw * 0.5, 0],
      [gt, gh, gw * 0.5, 0],
    ];
    for (const [bw, bh, bx, by] of glowBars) {
      const gbar = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.045), socketGlowMaterial);
      gbar.position.set(bx, by, 0.12);
      holder.add(gbar);
    }

    socketGroup.add(holder);
  }
  root.add(socketGroup);

  // =========================================================================
  // 4. CINNABAR-CARVED CLIFF INSCRIPTION "壮观" (朱砂摩崖石刻 — UNOBSTRUCTED!)
  // =========================================================================
  const inscriptionGroup = new THREE.Group();
  inscriptionGroup.name = 'ZhuangGuanInscription';
  const insX = -7.25;
  const insY = 4.65;
  const insZ = getCliffFaceZ(insX, insY) + 0.62;

  // Sculpted flat rock face tablet embedded organically into the unobstructed left cliff shoulder
  const tabletBack = new THREE.Mesh(
    new THREE.BoxGeometry(2.35, 2.95, 0.82),
    sideMat
  );
  tabletBack.position.set(0, 0, -0.38);
  inscriptionGroup.add(tabletBack);

  const tabletFaceMat = new THREE.MeshStandardMaterial({
    map: textures.zhuangGuanMap,
    bumpMap: textures.zhuangGuanBump,
    bumpScale: 0.14,
    roughness: 0.76,
    metalness: 0.04,
  });
  const tabletFace = new THREE.Mesh(new THREE.PlaneGeometry(2.16, 2.72), tabletFaceMat);
  tabletFace.position.set(0, 0, 0.045);
  tabletFace.receiveShadow = true;
  inscriptionGroup.add(tabletFace);

  inscriptionGroup.position.set(insX, insY, insZ);
  inscriptionGroup.rotation.y = 0.28; // Angled cleanly toward Hero & Explode cameras!
  root.add(inscriptionGroup);

  // =========================================================================
  // 5. ROCK-CUT ENTRY STAIRS & CLIFF GATEWAY (绝壁石阶与山门)
  // =========================================================================
  const stairGroup = new THREE.Group();
  stairGroup.name = 'CliffEntryStairs';
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.cliffMap,
    color: new THREE.Color('#9a856b'),
    bumpMap: textures.cliffBump,
    bumpScale: 0.1,
    roughness: 0.9,
  });
  const redTimberMat = new THREE.MeshStandardMaterial({
    map: textures.cinnabarWoodMap,
    roughness: 0.62,
    metalness: 0.05,
  });
  const darkTileMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2f353d'),
    roughness: 0.66,
    metalness: 0.14,
  });

  // Winding stone steps rising from gorge bank on right side up to North Pavilion entrance
  const stepCount = 24;
  for (let i = 0; i < stepCount; i++) {
    const t = i / (stepCount - 1);
    const sx = 8.15 - t * 2.25;
    const sy = 0.45 + t * 5.05;
    const sz = getCliffFaceZ(sx, sy) + 1.05 - t * 0.25 + Math.sin(t * Math.PI) * 0.42;
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.68), stoneMat);
    step.position.set(sx, sy, sz);
    step.castShadow = true;
    step.receiveShadow = true;
    stairGroup.add(step);

    // Stone wall support under stairs
    if (i % 2 === 0) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.85, sy, 0.56), stoneMat);
      pier.position.set(sx, sy * 0.5, sz - 0.06);
      pier.receiveShadow = true;
      stairGroup.add(pier);
    }

    // Small stone parapet posts on cliff edge
    if (i % 3 === 0) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.52, 0.11), stoneMat);
      post.position.set(sx + 0.18, sy + 0.34, sz + 0.28);
      stairGroup.add(post);
    }
  }

  // Lower Shanmen cliffside gateway (山门) at base of the stairs
  const gateGroup = new THREE.Group();
  gateGroup.position.set(7.85, 1.35, 1.15);
  gateGroup.rotation.y = -0.35;

  const gateWallL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.65, 0.42), stoneMat);
  gateWallL.position.set(-0.62, 0.82, 0);
  const gateWallR = gateWallL.clone();
  gateWallR.position.x = 0.62;
  const gateLintel = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.36, 0.48), redTimberMat);
  gateLintel.position.set(0, 1.56, 0);
  const gateRoof = new THREE.Mesh(new THREE.ConeGeometry(1.38, 0.58, 4), darkTileMat);
  gateRoof.rotation.y = Math.PI * 0.25;
  gateRoof.scale.set(1.22, 1.0, 0.72);
  gateRoof.position.set(0, 2.02, 0);
  const gatePlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.32),
    new THREE.MeshStandardMaterial({ map: textures.shanMenPlaqueMap, roughness: 0.45 })
  );
  gatePlaque.position.set(0, 1.56, 0.25);

  gateGroup.add(gateWallL, gateWallR, gateLintel, gateRoof, gatePlaque);
  stairGroup.add(gateGroup);
  root.add(stairGroup);

  // =========================================================================
  // 6. GORGE FLOOR, STRATIFIED RIVER BOULDERS & JADE-SLATE CANYON RIVER
  // =========================================================================
  const gorgeGroup = new THREE.Group();
  gorgeGroup.name = 'JinlongGorgeFloor';

  // Sculpted riverbanks flanking the winding stream
  const floorGeo = new THREE.PlaneGeometry(18.8, 12.6, 84, 56);
  floorGeo.rotateX(-Math.PI / 2);
  const fPos = floorGeo.attributes.position as THREE.BufferAttribute;
  const fCols = new Float32Array(fPos.count * 3);

  const riverCenterZ = (x: number) => 3.55 + Math.sin(x * 0.34 + 0.6) * 0.85;

  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const z = fPos.getZ(i);
    const rc = riverCenterZ(x);
    const distFromRiver = Math.abs(z - rc);

    // River channel carved cleanly below water level (y = 0.16)
    let y = 0.32;
    if (distFromRiver < 1.55) {
      const t = distFromRiver / 1.55;
      y = -0.18 + t * t * 0.52;
    } else {
      const bankT = Math.min(1, (distFromRiver - 1.55) / 3.0);
      y = 0.34 + bankT * 0.92 + Math.sin(x * 0.85 + z * 0.6) * 0.14;
    }
    // Gently raise rocky bank toward cliff foot
    if (z < 0.8) {
      y += Math.max(0, (0.8 - z) * 0.35);
    }
    // Keep clean lip inside plinth edges
    const edgeFade =
      Math.max(0, 1 - Math.max(0, Math.abs(x) - 8.4) / 1.0) *
      Math.max(0, 1 - Math.max(0, Math.abs(z + 0.1) - 5.5) / 0.9);
    y = Math.max(0.04, y * (0.25 + 0.75 * edgeFade));

    fPos.setY(i, y);

    // Damp river gravel near stream, warm ochre-moss on higher banks
    const wet = Math.max(0, 1 - distFromRiver / 2.2);
    cTmp.set('#b29b80').lerp(new THREE.Color('#5a6b62'), wet * 0.72);
    fCols[i * 3] = cTmp.r;
    fCols[i * 3 + 1] = cTmp.g;
    fCols[i * 3 + 2] = cTmp.b;
  }
  floorGeo.setAttribute('color', new THREE.BufferAttribute(fCols, 3));
  floorGeo.computeVertexNormals();

  const floorMesh = new THREE.Mesh(floorGeo, cliffMat);
  floorMesh.receiveShadow = true;
  gorgeGroup.add(floorMesh);

  // Sculpted gorge boulders lining the stream
  const boulderPositions: Array<[number, number, number, number, number, number]> = [
    [-7.6, 0.55, 2.2, 1.3, 0.75, 1.1],
    [-5.8, 0.32, 4.9, 1.15, 0.58, 0.95],
    [-3.4, 0.25, 2.1, 0.85, 0.45, 0.75],
    [-1.2, 0.24, 5.2, 1.25, 0.62, 0.88],
    [1.4, 0.28, 2.4, 0.92, 0.48, 0.82],
    [3.8, 0.36, 5.3, 1.35, 0.65, 1.05],
    [6.1, 0.48, 4.8, 1.1, 0.55, 0.92],
    [-8.0, 0.65, 5.1, 1.35, 0.82, 1.05],
    [7.9, 0.62, 3.3, 1.2, 0.72, 1.0],
    [-4.3, 0.14, 3.6, 0.52, 0.28, 0.46], // mid-stream stepping boulder
    [2.3, 0.15, 4.2, 0.58, 0.26, 0.48],  // mid-stream stepping boulder
  ];
  for (const [bx, by, bz, sx, sy, sz] of boulderPositions) {
    const b = new THREE.Mesh(cragGeo, sideMat);
    b.position.set(bx, by, bz);
    b.scale.set(sx, sy, sz);
    b.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.3);
    b.castShadow = true;
    b.receiveShadow = true;
    gorgeGroup.add(b);
  }

  // Custom GLSL Jade-Slate Canyon River (金龙峡碧溪) — Chrome Metal NaN-safe!
  const riverMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uWaterDeep: { value: new THREE.Color('#133334') },
      uWaterShallow: { value: new THREE.Color('#2c615b') },
      uSkyTint: { value: new THREE.Color('#b68c64') },
      uLanternGlow: { value: 0.65 },
      uSunDir: { value: new THREE.Vector3(-0.6, 0.45, 0.66).normalize() },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 p = position;
        float ripple = sin(p.x * 2.4 + uTime * 1.45) * 0.012 + cos(p.z * 3.1 - uTime * 1.15) * 0.01;
        p.y += ripple;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform vec3 uWaterDeep;
      uniform vec3 uWaterShallow;
      uniform vec3 uSkyTint;
      uniform float uLanternGlow;
      uniform vec3 uSunDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        float centerZ = 3.55 + sin(vWorldPos.x * 0.34 + 0.6) * 0.85;
        float dist = abs(vWorldPos.z - centerZ);
        float channelMask = 1.0 - smoothstep(1.05, 1.65, dist);
        if (channelMask < 0.01) discard;

        // Flow coordinates moving steadily down Jinlong Gorge
        vec2 flowUv1 = vec2(vWorldPos.x * 0.72 - uTime * 0.32, vWorldPos.z * 1.35);
        vec2 flowUv2 = vec2(vWorldPos.x * 1.45 - uTime * 0.58, vWorldPos.z * 2.2 + 4.1);
        float n1 = noise(flowUv1 * 2.4);
        float n2 = noise(flowUv2 * 3.1);
        float wave = n1 * 0.62 + n2 * 0.38;

        // Perturbed normal for gentle shimmer
        vec3 N = normalize(vec3((n1 - 0.5) * 0.24, 1.0, (n2 - 0.5) * 0.28));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 1e-5), 3.0);

        // Base jade-slate canyon stream gradient
        vec3 baseCol = mix(uWaterDeep, uWaterShallow, clamp(0.28 + wave * 0.55 + (1.0 - channelMask) * 0.35, 0.0, 1.0));

        // Subtle sky reflection (strictly capped below bloom threshold)
        vec3 col = mix(baseCol, uSkyTint * 0.68, clamp(fresnel * 0.55, 0.0, 0.62));

        // Soft specular sun/moon glint
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 1e-5), 42.0) * 0.42;
        col += uSkyTint * spec;

        // Shimmering reflections of the suspended crimson-gold lanterns above! (NaN-safe squared terms)
        float d1 = (vWorldPos.x + 3.6) * 0.68;
        float d2 = (vWorldPos.x - 0.05) * 0.85;
        float d3 = (vWorldPos.x - 3.85) * 0.65;
        float lx1 = exp(-(d1 * d1));
        float lx2 = exp(-(d2 * d2));
        float lx3 = exp(-(d3 * d3));
        float shimmer = 0.62 + 0.38 * sin(vWorldPos.z * 9.0 + uTime * 2.8 + n1 * 5.0);
        vec3 lanternRefl = vec3(0.88, 0.44, 0.16) * (lx1 + lx2 * 0.8 + lx3) * shimmer * uLanternGlow * 0.55;
        col += lanternRefl;

        // Soft white foam ribbons near river edges
        float foam = smoothstep(0.68, 0.92, wave) * smoothstep(0.35, 1.1, dist) * 0.16;
        col += vec3(0.75, 0.82, 0.84) * foam;

        // Edge feather at diorama plinth borders
        float edgeX = 1.0 - smoothstep(8.7, 9.25, abs(vWorldPos.x));
        float alpha = channelMask * edgeX * 0.9;
        gl_FragColor = vec4(min(col, vec3(0.84)), alpha);
      }
    `,
  });

  const riverMesh = new THREE.Mesh(new THREE.PlaneGeometry(18.6, 5.2, 64, 18), riverMaterial);
  riverMesh.rotation.x = -Math.PI / 2;
  riverMesh.position.set(0, 0.18, 3.55);
  riverMesh.renderOrder = 2;
  gorgeGroup.add(riverMesh);
  root.add(gorgeGroup);

  // =========================================================================
  // 7. GNARLED CLIFFSIDE SHANXI PINES (GPU-INSTANCED ALPHA-CUTOUT NEEDLE CLUSTERS)
  // =========================================================================
  const pineGroup = new THREE.Group();
  pineGroup.name = 'CliffsideShanxiPines';

  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.hemlockMap,
    color: new THREE.Color('#4c3a2d'),
    roughness: 0.92,
  });

  const pineMaterial = new THREE.MeshStandardMaterial({
    map: textures.pineNeedleMap,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.82,
    metalness: 0.02,
    color: new THREE.Color('#7ca274'),
  });

  // 10 gnarled pines placed organically on gorge banks, cliff crevices, and upper ledges
  interface PineDef {
    rootPos: THREE.Vector3;
    lean: THREE.Vector3;
    scale: number;
  }
  const pineDefs: PineDef[] = [
    { rootPos: new THREE.Vector3(-8.2, 0.75, 1.6), lean: new THREE.Vector3(0.6, 1.8, 0.7), scale: 1.15 },
    { rootPos: new THREE.Vector3(-8.25, 7.6, getCliffFaceZ(-8.25, 7.6) + 0.15), lean: new THREE.Vector3(0.4, 0.95, 1.25), scale: 0.92 },
    { rootPos: new THREE.Vector3(-7.8, 12.6, getCliffFaceZ(-7.8, 12.6) + 0.1), lean: new THREE.Vector3(0.7, 0.85, 1.25), scale: 0.88 },
    { rootPos: new THREE.Vector3(-5.2, 16.3, getCliffFaceZ(-5.2, 16.3) + 0.15), lean: new THREE.Vector3(-0.3, 1.05, 1.0), scale: 0.92 },
    { rootPos: new THREE.Vector3(1.8, 17.5, getCliffFaceZ(1.8, 17.5) + 0.05), lean: new THREE.Vector3(0.45, 1.1, 0.85), scale: 0.96 },
    { rootPos: new THREE.Vector3(7.6, 13.4, getCliffFaceZ(7.6, 13.4) + 0.15), lean: new THREE.Vector3(-0.6, 0.85, 1.25), scale: 0.94 },
    { rootPos: new THREE.Vector3(8.1, 6.2, getCliffFaceZ(8.1, 6.2) + 0.2), lean: new THREE.Vector3(-0.45, 0.9, 1.15), scale: 0.86 },
    { rootPos: new THREE.Vector3(-6.4, 0.55, 5.25), lean: new THREE.Vector3(0.35, 1.65, -0.25), scale: 1.05 },
    { rootPos: new THREE.Vector3(5.6, 0.55, 5.35), lean: new THREE.Vector3(-0.35, 1.45, -0.35), scale: 0.96 },
    { rootPos: new THREE.Vector3(-2.6, 1.85, getCliffFaceZ(-2.6, 1.85) + 0.2), lean: new THREE.Vector3(0.25, 0.85, 1.15), scale: 0.78 },
  ];

  const needleTransforms: Array<{ pos: THREE.Vector3; rot: THREE.Euler; scl: THREE.Vector3 }> = [];

  for (const pd of pineDefs) {
    const p0 = pd.rootPos.clone();
    const p1 = p0.clone().addScaledVector(pd.lean, 0.42).add(new THREE.Vector3((rng() - 0.5) * 0.22, 0.15, 0.22));
    const p2 = p0.clone().addScaledVector(pd.lean, 0.82).add(new THREE.Vector3((rng() - 0.5) * 0.28, 0.28, 0.18));
    const p3 = p0.clone().add(pd.lean).add(new THREE.Vector3((rng() - 0.5) * 0.2, 0.15, 0.1));

    const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
    const trunkGeo = new THREE.TubeGeometry(curve, 12, 0.085 * pd.scale, 6, false);
    // Taper trunk toward tip
    const tPos = trunkGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < tPos.count; i++) {
      const ringIdx = Math.floor(i / 7);
      const frac = ringIdx / 12;
      const center = curve.getPoint(Math.min(1, frac));
      const vx = tPos.getX(i) - center.x;
      const vy = tPos.getY(i) - center.y;
      const vz = tPos.getZ(i) - center.z;
      const taper = 1.0 - frac * 0.68;
      tPos.setXYZ(i, center.x + vx * taper, center.y + vy * taper, center.z + vz * taper);
    }
    trunkGeo.computeVertexNormals();
    const trunk = new THREE.Mesh(trunkGeo, barkMat);
    trunk.castShadow = true;
    pineGroup.add(trunk);

    // 2-3 secondary twisted boughs + layered flat bonsai needle pads
    const branchTips: THREE.Vector3[] = [p3];
    for (let b = 0; b < 3; b++) {
      const start = curve.getPoint(0.42 + b * 0.22);
      const sideAngle = (b - 1) * 1.15 + (rng() - 0.5) * 0.4;
      const bTip = start.clone().add(
        new THREE.Vector3(
          Math.cos(sideAngle) * 0.65 * pd.scale,
          (0.18 + rng() * 0.22) * pd.scale,
          (0.32 + Math.sin(sideAngle) * 0.4) * pd.scale
        )
      );
      const bMid = start.clone().lerp(bTip, 0.5).add(new THREE.Vector3(0, 0.1, 0.08));
      const bCurve = new THREE.CatmullRomCurve3([start, bMid, bTip]);
      const bMesh = new THREE.Mesh(new THREE.TubeGeometry(bCurve, 6, 0.036 * pd.scale, 5, false), barkMat);
      pineGroup.add(bMesh);
      branchTips.push(bTip);
    }

    // Populate delicate crossed alpha-cutout pine needle clusters around each bough tip
    for (const tip of branchTips) {
      const clusterCount = 9;
      for (let c = 0; c < clusterCount; c++) {
        const ox = (rng() - 0.5) * 0.68 * pd.scale;
        const oy = (rng() - 0.35) * 0.28 * pd.scale;
        const oz = (rng() - 0.5) * 0.62 * pd.scale;
        const cardScale = (0.48 + rng() * 0.34) * pd.scale;
        needleTransforms.push({
          pos: new THREE.Vector3(tip.x + ox, tip.y + oy, tip.z + oz),
          rot: new THREE.Euler(
            -Math.PI * 0.36 + (rng() - 0.5) * 0.65,
            rng() * Math.PI * 2,
            (rng() - 0.5) * 0.45
          ),
          scl: new THREE.Vector3(cardScale, cardScale * 0.85, cardScale),
        });
      }
    }
  }

  // Single GPU-instanced draw call for all pine needle clusters!
  const cardGeo = new THREE.PlaneGeometry(1.0, 1.0);
  const pineInstanced = new THREE.InstancedMesh(cardGeo, pineMaterial, needleTransforms.length);
  const dummy = new THREE.Object3D();
  needleTransforms.forEach((tr, idx) => {
    dummy.position.copy(tr.pos);
    dummy.rotation.copy(tr.rot);
    dummy.scale.copy(tr.scl);
    dummy.updateMatrix();
    pineInstanced.setMatrixAt(idx, dummy.matrix);
  });
  pineInstanced.instanceMatrix.needsUpdate = true;
  pineGroup.add(pineInstanced);
  root.add(pineGroup);

  // =========================================================================
  // 8. DRIFTING CANYON CLOUD SEA (峡谷云海多层漂浮雾带)
  // =========================================================================
  const cloudGroup = new THREE.Group();
  cloudGroup.name = 'CanyonCloudSea';
  const cloudMeshes: CliffAndGorgeBuild['cloudMeshes'] = [];

  const cloudLayers = [
    { x: -5.5, y: 2.35, z: 2.1, w: 9.2, h: 2.4, speed: 0.42, opacity: 0.34 },
    { x: 1.8, y: 2.85, z: 3.1, w: 10.6, h: 2.6, speed: 0.35, opacity: 0.30 },
    { x: 6.2, y: 1.95, z: 4.1, w: 8.8, h: 2.1, speed: 0.48, opacity: 0.28 },
    { x: -2.2, y: 3.65, z: 1.7, w: 9.8, h: 2.2, speed: 0.29, opacity: 0.24 },
    { x: 4.0, y: 3.95, z: 2.7, w: 8.4, h: 2.0, speed: 0.33, opacity: 0.22 },
    { x: -6.8, y: 1.65, z: 3.8, w: 8.2, h: 1.9, speed: 0.44, opacity: 0.28 },
  ];

  cloudLayers.forEach((cl, idx) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: textures.cloudWispMap },
        uColorA: { value: new THREE.Color('#6b7b99') },
        uColorB: { value: new THREE.Color('#c89c74') },
        uOpacity: { value: cl.opacity },
        uTime: { value: 0 },
        uPhase: { value: idx * 1.37 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D uMap;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        uniform float uTime;
        uniform float uPhase;
        void main() {
          vec2 uv = vUv;
          uv.x = fract(uv.x + uTime * 0.018);
          vec4 tex = texture2D(uMap, uv);
          // Smooth radial-like feathering so mist wisps drift seamlessly without hard edges
          float edgeX = smoothstep(0.0, 0.30, vUv.x) * (1.0 - smoothstep(0.70, 1.0, vUv.x));
          float edgeY = smoothstep(0.0, 0.36, vUv.y) * (1.0 - smoothstep(0.64, 1.0, vUv.y));
          float a = tex.a * edgeX * edgeY * uOpacity * 0.78;
          if (a < 0.004) discard;
          vec3 col = mix(uColorA, uColorB, clamp(vUv.y * 0.78 + 0.15 * sin(uPhase + uTime * 0.4), 0.0, 1.0));
          gl_FragColor = vec4(min(col, vec3(0.76)), a);
        }
      `,
    });

    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(cl.w, cl.h), mat);
    mesh.position.set(cl.x, cl.y, cl.z);
    mesh.rotation.x = -0.22;
    mesh.renderOrder = 4;
    cloudGroup.add(mesh);
    cloudMeshes.push({
      mesh,
      baseX: cl.x,
      speed: cl.speed,
      span: 16.5,
      phase: idx * 1.15,
      mat,
    });
  });
  root.add(cloudGroup);

  // =========================================================================
  // 9. WINTER SNOWFALL PARTICLE FIELD (绝壁飞雪)
  // =========================================================================
  const snowCount = 2200;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowVelocities = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (rng() - 0.5) * 24;
    snowPositions[i * 3 + 1] = rng() * 20;
    snowPositions[i * 3 + 2] = -3.0 + rng() * 14.0;

    snowVelocities[i * 3] = -0.45 - rng() * 0.55;      // gentle canyon cross-wind
    snowVelocities[i * 3 + 1] = -1.15 - rng() * 0.95;  // downward fall
    snowVelocities[i * 3 + 2] = (rng() - 0.5) * 0.28;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowMaterial = new THREE.PointsMaterial({
    map: textures.snowflakeMap,
    size: 0.22,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    color: new THREE.Color('#cfdbe8'), // strictly capped below bloom threshold!
  });
  const snowPoints = new THREE.Points(snowGeo, snowMaterial);
  snowPoints.renderOrder = 6;
  root.add(snowPoints);

  // =========================================================================
  // DETERMINISTIC UPDATE FUNCTION
  // =========================================================================
  let cloudOffsetAccum = 0;
  let snowAlpha = 0;

  const update = (
    time: number,
    dt: number,
    weather: WeatherMode,
    explodeProgress: number,
    stressFlow: boolean
  ) => {
    // 1. River shader uniforms
    riverMaterial.uniforms.uTime.value = time;
    if (weather === 'dusk') {
      riverMaterial.uniforms.uWaterDeep.value.set('#143536');
      riverMaterial.uniforms.uWaterShallow.value.set('#2c625c');
      riverMaterial.uniforms.uSkyTint.value.set('#c48c58');
      riverMaterial.uniforms.uLanternGlow.value = 0.62;
    } else if (weather === 'snow') {
      riverMaterial.uniforms.uWaterDeep.value.set('#152936');
      riverMaterial.uniforms.uWaterShallow.value.set('#2e505e');
      riverMaterial.uniforms.uSkyTint.value.set('#9ab0c4');
      riverMaterial.uniforms.uLanternGlow.value = 0.72;
    } else {
      riverMaterial.uniforms.uWaterDeep.value.set('#0a1924');
      riverMaterial.uniforms.uWaterShallow.value.set('#163442');
      riverMaterial.uniforms.uSkyTint.value.set('#46658d');
      riverMaterial.uniforms.uLanternGlow.value = 1.25;
    }

    // 2. Snow dusting on cliff & pine needles
    const targetSnow = weather === 'snow' ? 1.0 : 0.0;
    snowAlpha += (targetSnow - snowAlpha) * Math.min(1, dt * 4.5 + (dt === 0 ? 1 : 0));
    if (dt === 0) snowAlpha = targetSnow;
    cliffSnowUniform.value = snowAlpha;

    // Tint pine needles subtly frosty in winter snow without whiteout
    const basePine = new THREE.Color(weather === 'night' ? '#496348' : '#7ea376');
    const snowPine = new THREE.Color('#9db3b2');
    pineMaterial.color.copy(basePine).lerp(snowPine, snowAlpha * 0.62);

    // 3. Carved 27 socket luminous glow (active during Explode or Stress Flow)
    const socketActive = Math.max(explodeProgress, stressFlow ? 0.85 : 0.0);
    const pulse = 0.78 + 0.22 * Math.sin(time * 3.8);
    socketGlowMaterial.opacity = Math.min(0.95, socketActive * 1.15);
    socketGlowMaterial.emissiveIntensity = socketActive * (stressFlow ? 1.45 * pulse : 0.95);

    // 4. Drifting canyon cloud sea (accelerates 2.6x during Space Stress Flow!)
    const cloudSpeedMult = stressFlow ? 2.6 : 1.0;
    cloudOffsetAccum += dt * cloudSpeedMult;
    for (const cl of cloudMeshes) {
      const shifted = ((cl.baseX + cloudOffsetAccum * cl.speed + cl.span * 0.5) % cl.span) - cl.span * 0.5;
      cl.mesh.position.x = shifted;
      cl.mesh.position.y += Math.sin(time * 0.5 + cl.phase) * 0.0004;
      cl.mat.uniforms.uTime.value = time * cloudSpeedMult;

      if (weather === 'dusk') {
        cl.mat.uniforms.uColorA.value.set('#5a6b8a');
        cl.mat.uniforms.uColorB.value.set('#c49367');
        cl.mat.uniforms.uOpacity.value = 0.32;
      } else if (weather === 'snow') {
        cl.mat.uniforms.uColorA.value.set('#7c8fa6');
        cl.mat.uniforms.uColorB.value.set('#b4c3d4');
        cl.mat.uniforms.uOpacity.value = 0.30;
      } else {
        cl.mat.uniforms.uColorA.value.set('#1e2d48');
        cl.mat.uniforms.uColorB.value.set('#445c82');
        cl.mat.uniforms.uOpacity.value = 0.36;
      }
    }

    // 5. Falling snowflakes in Winter Snow climate
    snowMaterial.opacity = snowAlpha * 0.78;
    snowPoints.visible = snowAlpha > 0.01;
    if (snowPoints.visible && dt > 0) {
      const sp = snowPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        let sx = sp.getX(i) + snowVelocities[i * 3] * dt + Math.sin(time * 1.2 + i) * 0.08 * dt;
        let sy = sp.getY(i) + snowVelocities[i * 3 + 1] * dt;
        let sz = sp.getZ(i) + snowVelocities[i * 3 + 2] * dt;
        if (sy < 0.1) {
          sy = 19.8;
          sx = ((i * 73.13) % 24) - 12;
        }
        if (sx < -12) sx += 24;
        if (sx > 12) sx -= 24;
        sp.setXYZ(i, sx, sy, sz);
      }
      sp.needsUpdate = true;
    }
  };

  return {
    root,
    beamSpecs,
    socketGlowMaterial,
    cliffSnowUniform,
    pineMaterial,
    riverMaterial,
    cloudMeshes,
    snowPoints,
    snowMaterial,
    snowVelocities,
    update,
  };
}
