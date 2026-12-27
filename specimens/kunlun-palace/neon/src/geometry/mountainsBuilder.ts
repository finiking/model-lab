import * as THREE from 'three';
import { PalaceTextureLibrary } from '../textures';

export interface MountainsBuildResult {
  group: THREE.Group;
  rockMaterial: THREE.MeshStandardMaterial;
  distantRockMaterial: THREE.MeshStandardMaterial;
  foliageMaterial: THREE.MeshStandardMaterial;
  waterfallUniforms: {
    uTime: { value: number };
    uColor: { value: THREE.Color };
    uOpacity: { value: number };
  };
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2(x: number, y: number): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    v += amp * smoothNoise(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return v;
}

interface KarstPeakOptions {
  rxTop: number;
  rzTop: number;
  height: number;
  topY: number;
  seed: number;
  taperBottom?: number;
  bulgeMid?: number;
  pointedTop?: boolean;
  radialSegs?: number;
  heightSegs?: number;
}

/**
 * Generates a vertically fluted Eastern karst peak (昆仑青墨仙峰) with flat-topped
 * or jagged-pointed summit and Song-dynasty mineral vertex color shading.
 */
function createKarstPeakGeometry(opts: KarstPeakOptions): THREE.BufferGeometry {
  const {
    rxTop,
    rzTop,
    height,
    topY,
    seed,
    taperBottom = 0.36,
    bulgeMid = 1.24,
    pointedTop = false,
    radialSegs = 44,
    heightSegs = 28,
  } = opts;

  const geo = new THREE.CylinderGeometry(1, 1, height, radialSegs, heightSegs, false);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);

    // t = 0 at top, 1 at bottom
    const t = THREE.MathUtils.clamp(0.5 - vy / height, 0, 1);
    const angle = Math.atan2(vz, vx);
    const radialDist = Math.hypot(vx, vz);

    // Fluted vertical karst ribs (斧劈皴 rock facets)
    const flute1 = Math.abs(Math.sin(angle * 7.0 + seed * 1.7)) * 0.16;
    const flute2 = fbm2(Math.cos(angle) * 2.2 + seed, Math.sin(angle) * 2.2 + t * 2.4 + seed);
    const ledge = Math.sin(t * 22.0 + flute2 * 4.5) * 0.045 * Math.sin(t * Math.PI);

    // Floating-peak profile: flat plateau at t=0, dramatic rocky flare around t=0.14..0.38,
    // then tapering dramatically into jagged cloud-piercing limestone fang at depth
    let profile: number;
    if (pointedTop) {
      // Sculpted Song-dynasty karst crag profile: stepped vertical rock shoulders, NOT a smooth cone!
      const ridgeAsym = 0.76 + 0.42 * Math.sin(angle * 3.0 + seed * 2.1) + 0.26 * Math.cos(angle * 5.0 - seed);
      const stepCliff = Math.floor(t * 5.5) * 0.038 + Math.sin(t * 14.0 + flute2 * 3.0) * 0.06;
      const tip = Math.pow(THREE.MathUtils.clamp(t * 1.12, 0.04, 1.0), 0.46);
      profile = (tip * 0.88 + 0.14 + stepCliff) * ridgeAsym * (0.95 + 0.22 * Math.sin(t * Math.PI));
    } else {
      const shoulder = Math.sin(Math.min(1, t * 1.8) * Math.PI * 0.5);
      const bottomPinch = THREE.MathUtils.lerp(1.0, taperBottom, Math.pow(t, 1.45));
      profile = (1.0 + (bulgeMid - 1.0) * shoulder * (1 - t * 0.85)) * bottomPinch;
    }

    // Keep top rim & top cap clean and flush for building foundations
    const noiseScale = pointedTop ? 0.52 : THREE.MathUtils.smoothstep(t, 0.015, 0.14) * 0.36;
    const displacement = 1.0 + (flute2 - 0.48) * noiseScale * 2.3 - flute1 * noiseScale * 1.9 + ledge;

    let nx = vx * rxTop * profile * displacement;
    let nz = vz * rzTop * profile * displacement;
    let ny = topY - t * height;

    if (!pointedTop && t < 0.004) {
      // Flat horizontal summit cap cleanly seated at topY
      nx = vx * rxTop * (0.98 + (flute2 - 0.5) * 0.05);
      nz = vz * rzTop * (0.98 + (flute2 - 0.5) * 0.05);
      ny = topY;
    } else if (pointedTop && t < 0.16) {
      // Jagged craggy rock crown with multi-ridge summit instead of needle cone tip
      const cragY = (flute2 - 0.45) * 8.5 + Math.cos(angle * 3.0 + seed) * 2.8;
      ny += cragY * (1.0 - t / 0.16);
      if (radialDist < 0.05 && t < 0.01) {
        ny = topY + 1.8;
      }
    } else if (t > 0.992) {
      ny = topY - height - (flute2 * 4.0);
    }

    pos.setXYZ(i, nx, ny, nz);

    // Song-dynasty mineral-ink vertex tinting: warm weathered cliff tops, celadon-mineral ridges, deep ink valleys
    const ridgeMask = THREE.MathUtils.clamp((flute2 - 0.38) * 1.7, 0, 1);
    const depthFade = THREE.MathUtils.clamp(1.0 - t * 0.72, 0.24, 1.0);
    if (!pointedTop && t < 0.03) {
      // Summit stone shelf
      c.setRGB(0.46, 0.49, 0.51);
    } else {
      const r = THREE.MathUtils.lerp(0.16, 0.42, ridgeMask) * depthFade;
      const g = THREE.MathUtils.lerp(0.21, 0.50, ridgeMask) * depthFade;
      const b = THREE.MathUtils.lerp(0.26, 0.54, ridgeMask) * depthFade;
      c.setRGB(r, g, b);
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an Eastern gnarled cliff pine (迎客苍松) with twisted trunk and layered flat bonsai canopies.
 */
function createCliffPine(
  barkMat: THREE.Material,
  foliageMat: THREE.Material,
  scale = 1.0,
  seed = 1
): THREE.Group {
  const g = new THREE.Group();
  const s = (n: number) => hash2(seed * 13.7, n * 7.3);

  // Twisted bent trunk using CatmullRomCurve3
  const leanX = (s(1) - 0.5) * 1.6;
  const leanZ = (s(2) - 0.5) * 1.6;
  const h = (3.4 + s(3) * 1.8) * scale;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.35 * scale, 0),
    new THREE.Vector3(leanX * 0.45 * scale, h * 0.35, leanZ * 0.35 * scale),
    new THREE.Vector3(leanX * 0.95 * scale, h * 0.72, leanZ * 0.75 * scale),
    new THREE.Vector3(leanX * 0.65 * scale, h, leanZ * 0.55 * scale),
  ]);
  const trunkGeo = new THREE.TubeGeometry(curve, 10, 0.16 * scale, 6, false);
  const trunk = new THREE.Mesh(trunkGeo, barkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Reaching side bough
  const boughEnd = new THREE.Vector3(
    (leanX + (s(4) > 0.5 ? 1.5 : -1.5)) * scale,
    h * 0.72,
    (leanZ + (s(5) - 0.5) * 1.4) * scale
  );
  const boughCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(leanX * 0.6 * scale, h * 0.52, leanZ * 0.5 * scale),
    boughEnd.clone().lerp(new THREE.Vector3(leanX * 0.6 * scale, h * 0.68, leanZ * 0.5 * scale), 0.45),
    boughEnd,
  ]);
  const bough = new THREE.Mesh(new THREE.TubeGeometry(boughCurve, 6, 0.08 * scale, 5, false), barkMat);
  g.add(bough);

  // Layered cloud-shaped bonsai pine needle pads
  const padCenters = [
    { pos: new THREE.Vector3(leanX * 0.65 * scale, h + 0.15 * scale, leanZ * 0.55 * scale), rx: 1.55, ry: 0.42 },
    { pos: new THREE.Vector3(leanX * 0.25 * scale, h * 0.88, leanZ * 0.95 * scale), rx: 1.25, ry: 0.36 },
    { pos: boughEnd.clone().add(new THREE.Vector3(0, 0.18 * scale, 0)), rx: 1.35, ry: 0.36 },
    { pos: boughEnd.clone().add(new THREE.Vector3(0.45 * scale, -0.08 * scale, 0.25 * scale)), rx: 0.95, ry: 0.28 },
  ];

  for (const pad of padCenters) {
    const padGeo = new THREE.DodecahedronGeometry(1, 1);
    padGeo.scale(pad.rx * scale, pad.ry * scale, pad.rx * 0.88 * scale);
    const mesh = new THREE.Mesh(padGeo, foliageMat);
    mesh.position.copy(pad.pos);
    mesh.rotation.y = s(pad.rx * 10) * Math.PI * 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }

  return g;
}

function createWaterfallRibbon(
  start: THREE.Vector3,
  height: number,
  width: number,
  yaw: number,
  mat: THREE.ShaderMaterial
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, height, 6, 20);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = 0.5 - y / height; // 0 top, 1 bottom
    const curveZ = Math.pow(t, 0.55) * 2.8;
    const widen = 1.0 + t * 0.65;
    pos.setX(i, pos.getX(i) * widen);
    pos.setZ(i, curveZ);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(start.x, start.y - height * 0.5, start.z);
  mesh.rotation.y = yaw;
  return mesh;
}

export function buildKunlunMountains(textures: PalaceTextureLibrary): MountainsBuildResult {
  const group = new THREE.Group();
  group.name = 'KunlunMountains';

  const rockMaterial = new THREE.MeshStandardMaterial({
    map: textures.karstRock.map,
    normalMap: textures.karstRock.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: textures.karstRock.roughnessMap,
    roughness: 0.88,
    metalness: 0.06,
    vertexColors: true,
  });

  const distantRockMaterial = new THREE.MeshStandardMaterial({
    map: textures.karstRock.map,
    normalMap: textures.karstRock.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.94,
    metalness: 0.02,
    vertexColors: true,
  });

  const barkMaterial = new THREE.MeshStandardMaterial({
    color: 0x3b2a22,
    roughness: 0.92,
    metalness: 0.02,
  });

  const foliageMaterial = new THREE.MeshStandardMaterial({
    color: 0x22443f,
    roughness: 0.84,
    metalness: 0.04,
  });

  // 1. CENTRAL TOWERING KUNLUN SUMMIT (主峰)
  const centralPeak = new THREE.Mesh(
    createKarstPeakGeometry({
      rxTop: 26.8,
      rzTop: 25.4,
      height: 64,
      topY: 0.0,
      seed: 1.3,
      taperBottom: 0.44,
      bulgeMid: 1.18,
      radialSegs: 56,
      heightSegs: 32,
    }),
    rockMaterial
  );
  centralPeak.position.set(0, 0, 3.0);
  centralPeak.receiveShadow = true;
  centralPeak.castShadow = true;
  group.add(centralPeak);

  // Flanking crag spurs welded organically to central peak cliff flanks
  const spurs: Array<[number, number, number, number, number, number]> = [
    [-25, -5.0, 15, 7.5, 6.8, 34],
    [25, -5.0, 15, 7.5, 6.8, 34],
    [-22, -6.5, -13, 6.8, 6.5, 36],
    [22, -6.5, -13, 6.8, 6.5, 36],
  ];
  spurs.forEach(([x, topY, z, rx, rz, h], idx) => {
    const spur = new THREE.Mesh(
      createKarstPeakGeometry({
        rxTop: rx,
        rzTop: rz,
        height: h,
        topY,
        seed: 10 + idx * 3.1,
        pointedTop: true,
        taperBottom: 0.35,
        radialSegs: 24,
        heightSegs: 16,
      }),
      rockMaterial
    );
    spur.position.set(x, 0, z);
    spur.receiveShadow = true;
    spur.castShadow = true;
    group.add(spur);
  });

  // 2. SIX SATELLITE CLOUD-PIERCING ROCK SPIRES (六大卫峰)
  const satellites: Array<{
    name: string;
    x: number;
    z: number;
    topY: number;
    rx: number;
    rz: number;
    height: number;
    seed: number;
  }> = [
    // 1 & 2: West & East Side-Pavilion Peaks
    { name: 'WestPavilionPeak', x: -35, z: 6, topY: 0.0, rx: 10.6, rz: 10.2, height: 58, seed: 2.7 },
    { name: 'EastPavilionPeak', x: 35, z: 6, topY: 0.0, rx: 10.6, rz: 10.2, height: 58, seed: 3.9 },
    // 3 & 4: NW & NE Star-Pagoda Spires
    { name: 'NWStarPagodaPeak', x: -40, z: -20, topY: -2.0, rx: 11.2, rz: 11.2, height: 60, seed: 5.1 },
    { name: 'NEStarPagodaPeak', x: 40, z: -20, topY: -2.0, rx: 11.2, rz: 11.2, height: 60, seed: 6.4 },
    // 5: South Heaven Gate Fore-Peak (南天峰)
    { name: 'SouthGatePeak', x: 0, z: 60, topY: -4.5, rx: 15.2, rz: 11.8, height: 56, seed: 7.8 },
    // 6: North Guardian Cloud-Bell Peak (玄武背峰)
    { name: 'NorthGuardianPeak', x: 0, z: -45, topY: 2.0, rx: 10.2, rz: 9.4, height: 62, seed: 9.2 },
  ];

  for (const sat of satellites) {
    const mesh = new THREE.Mesh(
      createKarstPeakGeometry({
        rxTop: sat.rx,
        rzTop: sat.rz,
        height: sat.height,
        topY: sat.topY,
        seed: sat.seed,
        taperBottom: 0.28,
        bulgeMid: 1.24,
        radialSegs: 38,
        heightSegs: 24,
      }),
      rockMaterial
    );
    mesh.name = sat.name;
    mesh.position.set(sat.x, 0, sat.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Secondary floating limestone needles perched near satellite spires (strictly outside bridges & rings!)
  const floatingNeedles: Array<[number, number, number, number, number, number]> = [
    [-55, 6.0, -34, 6.2, 5.8, 52],
    [55, 7.5, -34, 6.4, 5.6, 54],
    [-54, -4.0, 24, 5.8, 5.4, 44],
    [54, -3.0, 25, 6.0, 5.2, 46],
    [-25, -7.5, 58, 5.5, 5.2, 42],
    [25, -6.8, 59, 5.4, 5.2, 42],
  ];
  floatingNeedles.forEach(([x, topY, z, rx, rz, h], i) => {
    const needle = new THREE.Mesh(
      createKarstPeakGeometry({
        rxTop: rx,
        rzTop: rz,
        height: h,
        topY,
        seed: 21 + i * 4.3,
        pointedTop: true,
        taperBottom: 0.22,
        radialSegs: 22,
        heightSegs: 16,
      }),
      rockMaterial
    );
    needle.position.set(x, 0, z);
    needle.receiveShadow = true;
    group.add(needle);
  });

  // 3. DISTANT MYTHIC HORIZON KARST MOUNTAINS (远山青墨剪影, outside R = 115m)
  const distantCrags: Array<[number, number, number, number, number, number]> = [
    [-130, 52, -145, 28, 22, 118],
    [-58, 66, -172, 34, 24, 132],
    [16, 48, -185, 32, 24, 115],
    [88, 64, -158, 30, 24, 128],
    [152, 42, -96, 26, 20, 108],
    [-156, 36, -68, 24, 20, 102],
    [-148, 26, 52, 24, 20, 96],
    [154, 28, 46, 26, 20, 96],
    [-92, 18, 152, 22, 18, 86],
    [98, 20, 148, 24, 18, 88],
  ];
  distantCrags.forEach(([x, topY, z, rx, rz, h], i) => {
    const crag = new THREE.Mesh(
      createKarstPeakGeometry({
        rxTop: rx,
        rzTop: rz,
        height: h,
        topY,
        seed: 51 + i * 5.7,
        pointedTop: true,
        taperBottom: 0.55,
        radialSegs: 28,
        heightSegs: 18,
      }),
      distantRockMaterial
    );
    crag.position.set(x, 0, z);
    group.add(crag);

    // Compound asymmetric Song-dynasty flanking crag shoulder so no mountain reads as a lone pyramid
    const sideSign = i % 2 === 0 ? 1 : -1;
    const shoulder = new THREE.Mesh(
      createKarstPeakGeometry({
        rxTop: rx * 0.72,
        rzTop: rz * 0.68,
        height: h * 0.82,
        topY: topY - 12 - (i % 3) * 4,
        seed: 91 + i * 7.3,
        pointedTop: true,
        taperBottom: 0.62,
        radialSegs: 22,
        heightSegs: 14,
      }),
      distantRockMaterial
    );
    shoulder.position.set(x + sideSign * rx * 0.62, 0, z + (i % 2 === 0 ? -8 : 8));
    group.add(shoulder);
  });

  // 4. CELESTIAL CLIFF PINES (迎客苍松) anchored organically along ledges
  const pinePlacements: Array<[number, number, number, number, number]> = [
    [-25.5, -0.4, 22.0, 1.15, 1],
    [25.5, -0.4, 22.0, 1.12, 2],
    [-26.2, -0.8, -6.5, 1.05, 3],
    [26.2, -0.8, -6.5, 1.08, 4],
    [-42.5, -0.2, 11.0, 1.18, 5],
    [42.5, -0.2, 11.0, 1.14, 6],
    [-31.0, -0.4, 13.5, 0.92, 7],
    [31.0, -0.4, 13.5, 0.94, 8],
    [-48.0, -2.2, -16.0, 1.16, 9],
    [48.0, -2.2, -16.0, 1.18, 10],
    [-44.0, -2.4, -29.0, 1.02, 11],
    [44.0, -2.4, -29.0, 1.04, 12],
    [-12.5, -4.6, 56.5, 1.1, 13],
    [12.5, -4.6, 56.5, 1.12, 14],
    [-11.8, -4.8, 66.0, 0.95, 15],
    [11.8, -4.8, 66.0, 0.96, 16],
    [-7.8, 1.6, -49.5, 1.2, 17],
    [7.8, 1.6, -49.5, 1.18, 18],
    [-24.0, -5.5, 16.5, 0.88, 19],
    [24.0, -5.5, 16.5, 0.9, 20],
  ];

  pinePlacements.forEach(([x, y, z, scale, seed]) => {
    const pine = createCliffPine(barkMaterial, foliageMaterial, scale, seed);
    pine.position.set(x, y, z);
    pine.rotation.y = seed * 1.47;
    group.add(pine);
  });

  // 5. CELESTIAL CLOUD-SEA WATERFALLS (九霄飞瀑) cascading from cliff edges into mist
  const waterfallUniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color('#fff2dc') },
    uOpacity: { value: 0.42 },
  };
  const waterfallMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: waterfallUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec2 flowUv = vec2(vUv.x * 4.5, vUv.y * 5.0 + uTime * 1.25);
        float n1 = noise(flowUv);
        float n2 = noise(flowUv * 2.3 + vec2(3.1, uTime * 0.7));
        float streak = smoothstep(0.28, 0.85, n1 * 0.65 + n2 * 0.35);

        float edgeFade = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
        float topFade = smoothstep(1.0, 0.86, vUv.y);
        float botFade = smoothstep(0.0, 0.36, vUv.y);
        float alpha = (0.35 + streak * 0.65) * edgeFade * topFade * botFade * uOpacity;
        gl_FragColor = vec4(uColor * (0.88 + streak * 0.28), alpha);
      }
    `,
  });

  group.add(createWaterfallRibbon(new THREE.Vector3(-25.8, -0.4, 9.5), 22, 2.6, -Math.PI * 0.42, waterfallMat));
  group.add(createWaterfallRibbon(new THREE.Vector3(25.8, -0.4, 9.5), 22, 2.6, Math.PI * 0.42, waterfallMat));
  group.add(createWaterfallRibbon(new THREE.Vector3(-6.2, 1.5, -40.2), 25, 2.2, 0.25, waterfallMat));
  group.add(createWaterfallRibbon(new THREE.Vector3(6.2, 1.5, -40.2), 25, 2.2, -0.25, waterfallMat));

  return {
    group,
    rockMaterial,
    distantRockMaterial,
    foliageMaterial,
    waterfallUniforms,
  };
}
