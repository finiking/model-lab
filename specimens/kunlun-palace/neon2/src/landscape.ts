import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures';
import { createWaterfallMaterial } from './shaders';

export interface LandscapeRig {
  group: THREE.Group;
  waterfallMaterials: THREE.ShaderMaterial[];
  update: (time: number, waterfallTint: THREE.Color) => void;
}

function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2(x: number, z: number): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    v += amp * smoothNoise(x * freq, z * freq);
    freq *= 2.06;
    amp *= 0.5;
  }
  return v;
}

interface FloatingPeakOptions {
  radiusTop: number;
  radiusWaist: number;
  height: number;
  topY: number;
  flatTop: boolean;
  seed: number;
  stretchX?: number;
  stretchZ?: number;
  cragAmplitude?: number;
}

function buildFloatingKarstPeak(
  opts: FloatingPeakOptions,
  rockMat: THREE.MeshStandardMaterial
): THREE.Mesh {
  const radialSegs = 44;
  const heightSegs = 28;
  const geo = new THREE.CylinderGeometry(1, 0.08, opts.height, radialSegs, heightSegs, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const sx = opts.stretchX ?? 1.0;
  const sz = opts.stretchZ ?? 1.0;
  const cragAmp = opts.cragAmplitude ?? 0.28;

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // t = 1 at summit, t = 0 at bottom floating stalactite root
    const t = (v.y + opts.height * 0.5) / opts.height;
    const angle = Math.atan2(v.z, v.x);
    const radialNorm = Math.sqrt(v.x * v.x + v.z * v.z);

    // Classic Kunlun / Huangshan floating-island profile:
    // broad rocky crown near top, jagged overhanging waist, tapering craggy stalactite tail below
    let profile: number;
    if (opts.flatTop) {
      if (t > 0.92) {
        const u = (t - 0.92) / 0.08;
        profile = opts.radiusWaist * (1 - u) + opts.radiusTop * u;
      } else if (t > 0.52) {
        const u = (t - 0.52) / 0.4;
        profile = opts.radiusWaist * (0.76 + 0.24 * Math.pow(u, 0.55));
      } else {
        const u = t / 0.52;
        profile = opts.radiusWaist * 0.76 * Math.pow(Math.max(u, 0.001), 1.35);
      }
    } else {
      // Spire peak: organic Huangshan/Zhangjiajie rugged multi-ridge crag (avoid smooth cone!)
      if (t > 0.72) {
        const u = (1 - t) / 0.28;
        profile = opts.radiusTop * (0.28 + 0.72 * Math.pow(u, 0.58));
      } else if (t > 0.35) {
        const u = (t - 0.35) / 0.37;
        profile = opts.radiusWaist * (0.72 + 0.28 * Math.sin(u * Math.PI * 0.8));
      } else {
        const u = t / 0.35;
        profile = opts.radiusWaist * 0.72 * Math.pow(Math.max(u, 0.001), 1.45);
      }
    }

    // Crisp vertical karst cleavage flutes & asymmetric mountain crags
    const flute =
      Math.sin(angle * 5 + opts.seed) * 0.14 +
      Math.cos(angle * 9 - opts.seed * 1.7) * 0.09 +
      Math.sin(angle * 2 + opts.seed * 0.6) * 0.16;
    const noiseVal = fbm2(Math.cos(angle) * 2.1 + opts.seed, t * 4.5 + Math.sin(angle) * 2.1);
    const strataStep = Math.sin(t * 20.0 + noiseVal * 3.2) * 0.05;
    const cragFactor = 1.0 + (flute + (noiseVal - 0.5) * 2.0 * cragAmp + strataStep) * (opts.flatTop && t > 0.96 ? 0.18 : 1.0);

    // Top cap vertices stay flat on plateau if flatTop
    if (opts.flatTop && t > 0.995) {
      const capScale = radialNorm * opts.radiusTop;
      v.x = Math.cos(angle) * capScale * sx;
      v.z = Math.sin(angle) * capScale * sz;
      v.y = opts.topY;
    } else {
      const r = radialNorm > 0.0001 ? profile * cragFactor * Math.min(radialNorm / Math.max(0.08 + 0.92 * t, 0.08), 1.0) : 0;
      const ridgeSkew = !opts.flatTop ? Math.pow(t, 1.8) * Math.sin(opts.seed * 2.3) * opts.radiusTop * 0.55 : 0;
      v.x = Math.cos(angle) * r * sx + ridgeSkew;
      v.z = Math.sin(angle) * r * sz;
      const cragCrown = !opts.flatTop && t > 0.86
        ? (Math.sin(angle * 3 + opts.seed) * 2.6 + (noiseVal - 0.45) * 4.5) * ((t - 0.86) / 0.14)
        : 0;
      v.y = opts.topY - (1 - t) * opts.height + cragCrown;
    }

    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, rockMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildSacredCliffPines(
  positions: Array<{ pos: [number, number, number]; scale: number; rotY: number }>
): THREE.Group {
  const group = new THREE.Group();

  const trunkMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4a3123'),
    roughness: 0.92,
    metalness: 0.04,
  });

  const foliageMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1f4438'),
    roughness: 0.84,
    metalness: 0.04,
  });

  const goldNeedleMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2d5948'),
    roughness: 0.78,
    metalness: 0.06,
  });

  const trunkGeo = new THREE.CylinderGeometry(0.11, 0.26, 2.5, 7);
  const branchGeo = new THREE.CylinderGeometry(0.06, 0.13, 1.8, 6);
  const padGeo = new THREE.CylinderGeometry(1.15, 0.78, 0.44, 9);

  for (let i = 0; i < positions.length; i++) {
    const item = positions[i];
    const tree = new THREE.Group();
    tree.position.set(item.pos[0], item.pos[1], item.pos[2]);
    tree.rotation.y = item.rotY;
    tree.scale.setScalar(item.scale);

    // Gnarled leaning Huangshan-style pine trunk (迎客松)
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(0, 1.15, 0);
    trunk.rotation.z = -0.18;
    trunk.castShadow = true;
    tree.add(trunk);

    const b1 = new THREE.Mesh(branchGeo, trunkMat);
    b1.position.set(0.75, 2.0, 0.15);
    b1.rotation.z = -1.15;
    tree.add(b1);

    const b2 = new THREE.Mesh(branchGeo, trunkMat);
    b2.position.set(-0.55, 1.75, -0.2);
    b2.rotation.z = 1.05;
    tree.add(b2);

    // Layered cloud-like horizontal pine needle pads (松盖)
    const padCoords: Array<[number, number, number, number, boolean]> = [
      [0.2, 2.55, 0.0, 1.15, true],
      [1.35, 2.22, 0.25, 0.95, false],
      [-1.05, 1.98, -0.25, 0.85, false],
      [0.55, 2.88, -0.18, 0.72, true],
    ];
    for (const [px, py, pz, ps, bright] of padCoords) {
      const pad = new THREE.Mesh(padGeo, bright ? goldNeedleMat : foliageMat);
      pad.position.set(px, py, pz);
      pad.scale.set(ps, 0.85, ps * 0.82);
      pad.castShadow = true;
      pad.receiveShadow = true;
      tree.add(pad);
    }

    group.add(tree);
  }

  return group;
}

export function buildKunlunLandscape(textures: ProceduralTexturePack): LandscapeRig {
  const group = new THREE.Group();

  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.karstRock.map,
    normalMap: textures.karstRock.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: textures.karstRock.roughnessMap,
    roughness: 0.92,
    metalness: 0.06,
    color: new THREE.Color('#6f7b8c'),
  });

  const distantRockMat = new THREE.MeshStandardMaterial({
    map: textures.karstRock.map,
    roughness: 0.96,
    metalness: 0.02,
    color: new THREE.Color('#4d5e72'),
  });

  // 1. Central Towering Floating Jade-Peak (昆仑主峰) — cleanly supports Main Courtyard (Z=-16.5..+12.5, Y=0.0)
  // Carefully dimensioned in Z (stretchZ=0.63) so rock NEVER protrudes south into the lower Forecourt/Stairs (Y=-4.2, Z=+12.5..+21.5)!
  const mainPeak = buildFloatingKarstPeak(
    {
      radiusTop: 22.8,
      radiusWaist: 25.5,
      height: 56,
      topY: -0.4,
      flatTop: true,
      seed: 1.4,
      stretchX: 1.02,
      stretchZ: 0.62,
      cragAmplitude: 0.22,
    },
    rockMat
  );
  mainPeak.position.set(0, 0, -2.5);
  group.add(mainPeak);

  // Forecourt cliff buttress cleanly supporting the lower approach terrace at Z=16.6, Y=-4.2
  const foreButtress = buildFloatingKarstPeak(
    {
      radiusTop: 12.2,
      radiusWaist: 13.8,
      height: 46,
      topY: -4.5,
      flatTop: true,
      seed: 3.7,
      stretchX: 1.12,
      stretchZ: 0.54,
      cragAmplitude: 0.2,
    },
    rockMat
  );
  foreButtress.position.set(0, 0, 16.4);
  group.add(foreButtress);

  // Craggy side rock shoulders tucked solidly into main peak flanks (sealing cliff crevices, never blocking stairs)
  const shoulderDefs: Array<{ pos: [number, number, number]; r: number; h: number; seed: number }> = [
    { pos: [-19.5, -4.8, 9.5], r: 8.4, h: 42, seed: 8.2 },
    { pos: [19.5, -4.8, 9.5], r: 8.4, h: 42, seed: 9.1 },
    { pos: [-21.5, -3.5, -15.5], r: 8.5, h: 44, seed: 11.4 },
    { pos: [21.5, -3.5, -15.5], r: 8.5, h: 44, seed: 12.7 },
  ];
  for (const s of shoulderDefs) {
    const m = buildFloatingKarstPeak(
      {
        radiusTop: s.r * 0.45,
        radiusWaist: s.r,
        height: s.h,
        topY: s.pos[1],
        flatTop: false,
        seed: s.seed,
        cragAmplitude: 0.32,
      },
      rockMat
    );
    m.position.set(s.pos[0], 0, s.pos[2]);
    group.add(m);
  }

  // 2. Six Satellite Cloud-Piercing Rock Spires (六座卫星悬峰)
  // Satellite 1: South Heaven Gate Peak (南天峰)
  const southPeak = buildFloatingKarstPeak(
    {
      radiusTop: 11.8,
      radiusWaist: 13.8,
      height: 48,
      topY: -6.75,
      flatTop: true,
      seed: 5.2,
      stretchX: 1.25,
      stretchZ: 0.92,
      cragAmplitude: 0.26,
    },
    rockMat
  );
  southPeak.position.set(0, 0, 44.0);
  group.add(southPeak);

  // Satellite 2: West Celestial Star Pagoda Peak (西星阁峰)
  const westPeak = buildFloatingKarstPeak(
    {
      radiusTop: 10.2,
      radiusWaist: 12.5,
      height: 52,
      topY: -3.7,
      flatTop: true,
      seed: 14.3,
      cragAmplitude: 0.27,
    },
    rockMat
  );
  westPeak.position.set(-39.0, 0, -4.0);
  group.add(westPeak);

  // Satellite 3: East Celestial Star Pagoda Peak (东星阁峰)
  const eastPeak = buildFloatingKarstPeak(
    {
      radiusTop: 10.2,
      radiusWaist: 12.5,
      height: 52,
      topY: -3.7,
      flatTop: true,
      seed: 19.8,
      cragAmplitude: 0.27,
    },
    rockMat
  );
  eastPeak.position.set(39.0, 0, -4.0);
  group.add(eastPeak);

  // Satellite 4: Northwest Sentinel Spire (西北仙峰) — cleanly outside R3=61 armillary ring
  const nwSpire = buildFloatingKarstPeak(
    {
      radiusTop: 6.2,
      radiusWaist: 12.5,
      height: 76,
      topY: 27.5,
      flatTop: false,
      seed: 23.1,
      stretchX: 0.85,
      stretchZ: 1.08,
      cragAmplitude: 0.34,
    },
    rockMat
  );
  nwSpire.position.set(-56, 0, -52);
  group.add(nwSpire);

  // Satellite 5: Northeast Sentinel Spire (东北仙峰)
  const neSpire = buildFloatingKarstPeak(
    {
      radiusTop: 5.8,
      radiusWaist: 12.0,
      height: 74,
      topY: 25.0,
      flatTop: false,
      seed: 29.4,
      stretchX: 0.9,
      stretchZ: 1.0,
      cragAmplitude: 0.35,
    },
    rockMat
  );
  neSpire.position.set(58, 0, -54);
  group.add(neSpire);

  // Satellite 6: North Crown Sovereign Spire (北镇昆仑孤峰) — epic distant backdrop on meridian
  const northSpire = buildFloatingKarstPeak(
    {
      radiusTop: 8.5,
      radiusWaist: 17.5,
      height: 92,
      topY: 36.0,
      flatTop: false,
      seed: 37.9,
      stretchX: 1.15,
      stretchZ: 0.88,
      cragAmplitude: 0.33,
    },
    rockMat
  );
  northSpire.position.set(0, 0, -78);
  group.add(northSpire);

  // Two low foreground misty karst needles flanking the South Gate approach (below sightline)
  for (const side of [-1, 1]) {
    const needle = buildFloatingKarstPeak(
      {
        radiusTop: 2.6,
        radiusWaist: 6.2,
        height: 44,
        topY: -7.8,
        flatTop: false,
        seed: side < 0 ? 41.2 : 45.8,
        cragAmplitude: 0.34,
      },
      rockMat
    );
    needle.position.set(side * 28.5, 0, 34.5);
    group.add(needle);
  }

  // Distant Kunlun Shan-Shui Mountain Ring (远山墨影 — creates boundless megascale horizon)
  const distantSpecs: Array<[number, number, number, number, number]> = [
    [-128, -95, 52, 26, 61],
    [-82, -138, 62, 30, 62],
    [-26, -155, 58, 28, 63],
    [42, -148, 66, 32, 64],
    [108, -112, 54, 26, 65],
    [152, -48, 46, 22, 66],
    [-156, -34, 48, 24, 67],
    [-142, 62, 34, 22, 68],
    [146, 58, 36, 22, 69],
    [0, -182, 74, 38, 70],
  ];
  for (const [dx, dz, topY, rad, seed] of distantSpecs) {
    const peak = buildFloatingKarstPeak(
      {
        radiusTop: rad * 0.42,
        radiusWaist: rad,
        height: topY + 62,
        topY,
        flatTop: false,
        seed,
        cragAmplitude: 0.36,
      },
      distantRockMat
    );
    peak.position.set(dx, 0, dz);
    peak.castShadow = false;
    peak.receiveShadow = false;
    group.add(peak);
  }

  // Sacred gnarled cliffside pines (迎客古松) clinging gracefully to rocky ledges
  const pinePlacements: Array<{ pos: [number, number, number]; scale: number; rotY: number }> = [
    { pos: [-19.5, -1.2, 11.2], scale: 1.15, rotY: 0.5 },
    { pos: [19.8, -1.4, 10.6], scale: 1.2, rotY: 2.5 },
    { pos: [-11.5, -4.6, 20.8], scale: 0.95, rotY: 0.9 },
    { pos: [11.8, -4.6, 20.5], scale: 1.0, rotY: 2.2 },
    { pos: [-21.5, -2.5, -15.2], scale: 1.25, rotY: -0.7 },
    { pos: [21.8, -2.2, -15.5], scale: 1.18, rotY: -2.4 },
    { pos: [-11.8, -6.9, 41.2], scale: 1.05, rotY: 0.4 },
    { pos: [12.0, -6.9, 41.5], scale: 1.1, rotY: 2.8 },
    { pos: [-46.2, -4.2, -8.5], scale: 1.12, rotY: 0.3 },
    { pos: [-33.5, -4.0, 2.8], scale: 0.92, rotY: 1.5 },
    { pos: [46.5, -4.2, -8.0], scale: 1.15, rotY: 2.9 },
    { pos: [33.8, -4.0, 2.5], scale: 0.95, rotY: 1.7 },
    { pos: [-28.0, -8.8, 34.2], scale: 0.9, rotY: 0.6 },
    { pos: [28.2, -8.8, 34.6], scale: 0.92, rotY: 2.6 },
    { pos: [-51.5, 11.5, -48.5], scale: 1.35, rotY: 0.8 },
    { pos: [53.2, 10.2, -50.2], scale: 1.3, rotY: 2.3 },
    { pos: [-4.5, 14.5, -70.0], scale: 1.45, rotY: 1.2 },
  ];
  group.add(buildSacredCliffPines(pinePlacements));

  // Cascading Jade-Mist Waterfalls spilling cleanly out of cliff crevices into the cloud sea
  const waterfallMaterials: THREE.ShaderMaterial[] = [];
  const waterfallSpecs: Array<{ pos: [number, number, number]; rotY: number; w: number; h: number }> = [
    { pos: [-16.8, -13.5, 13.0], rotY: -0.58, w: 2.2, h: 19.0 },
    { pos: [17.0, -13.5, 12.8], rotY: 0.56, w: 2.1, h: 19.0 },
    { pos: [-43.0, -14.2, 2.2], rotY: -0.42, w: 1.6, h: 18.0 },
    { pos: [42.6, -14.2, 2.2], rotY: 0.44, w: 1.6, h: 18.0 },
    { pos: [52.2, 2.0, -44.8], rotY: -0.45, w: 2.4, h: 25.0 },
  ];

  for (const wf of waterfallSpecs) {
    const mat = createWaterfallMaterial();
    waterfallMaterials.push(mat);
    const geo = new THREE.PlaneGeometry(wf.w, wf.h, 4, 16);
    // Gentle outward parabolic waterfall arc
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const ny = (p.getY(i) + wf.h * 0.5) / wf.h; // 1 at top, 0 at bottom
      const arcOut = (1 - ny) * (1 - ny) * 1.65;
      p.setZ(i, arcOut);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(wf.pos[0], wf.pos[1], wf.pos[2]);
    mesh.rotation.y = wf.rotY;
    mesh.renderOrder = 4;
    group.add(mesh);
  }

  const update = (time: number, waterfallTint: THREE.Color) => {
    for (const m of waterfallMaterials) {
      m.uniforms.uTime.value = time;
      m.uniforms.uTint.value.copy(waterfallTint);
    }
  };

  return { group, waterfallMaterials, update };
}
