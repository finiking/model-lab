import * as THREE from 'three';
import type { SongTextures } from './textures';
import { createMountainMaterial, createMistWispMaterial } from './shaders';

export interface NatureAssembly {
  root: THREE.Group;
  mountainMaterials: THREE.ShaderMaterial[];
  mistMaterials: THREE.ShaderMaterial[];
  update: (
    time: number,
    dt: number,
    rainAmount: number,
    snowAmount: number,
    mistOpacity: number,
    fogColor: THREE.Color
  ) => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createSoftCircleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(235,242,248,1)');
  grad.addColorStop(0.55, 'rgba(220,230,240,0.7)');
  grad.addColorStop(1, 'rgba(220,230,240,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createWestLakeNature(textures: SongTextures): NatureAssembly {
  const root = new THREE.Group();
  const rand = seededRand(2026);

  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.walnutWood,
    color: '#4e3c2f',
    roughness: 0.92,
    metalness: 0.02,
  });

  // =========================================================================
  // 1. SCULPTURAL WEEPING WILLOWS (西湖垂柳) — GPU-INSTANCED ALPHA-CUTOUT FRONDS
  // Strictly ZERO chunky green spheres!
  // =========================================================================
  const willowFrondSpecs: Array<{ pos: THREE.Vector3; rotY: number; scaleX: number; scaleY: number; phase: number }> = [];

  const willowTreePlacements: Array<{ x: number; y: number; z: number; leanX: number; leanZ: number; scale: number }> = [
    { x: -11.3, y: 1.55, z: 6.4, leanX: 1.85, leanZ: -0.45, scale: 1.05 }, // South-West leaning gracefully over water
    { x: -11.0, y: 1.55, z: -1.4, leanX: 1.95, leanZ: 0.35, scale: 0.95 }, // North-West by teahouse
    { x: 11.4, y: 1.55, z: -2.6, leanX: -2.05, leanZ: -0.25, scale: 1.08 }, // East Bank by lotus cove
    { x: 15.8, y: 1.55, z: -10.2, leanX: -1.65, leanZ: 0.90, scale: 0.96 }, // Behind East Pavilion
    { x: -16.2, y: 1.55, z: -11.0, leanX: 1.50, leanZ: 0.85, scale: 0.92 }, // Behind West Teahouse
  ];

  for (const wt of willowTreePlacements) {
    const s = wt.scale;
    // Curved main trunk using CatmullRomCurve3
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(wt.x, wt.y, wt.z),
      new THREE.Vector3(wt.x + wt.leanX * 0.35 * s, wt.y + 1.65 * s, wt.z + wt.leanZ * 0.35 * s),
      new THREE.Vector3(wt.x + wt.leanX * 0.78 * s, wt.y + 3.25 * s, wt.z + wt.leanZ * 0.75 * s),
      new THREE.Vector3(wt.x + wt.leanX * 1.15 * s, wt.y + 4.35 * s, wt.z + wt.leanZ * 1.05 * s),
    ]);
    const trunkMesh = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 12, 0.22 * s, 7, false), barkMat);
    trunkMesh.castShadow = true;
    root.add(trunkMesh);

    const crownOrigin = trunkCurve.getPoint(0.82);

    // 6 graceful arching primary willow boughs radiating outward
    for (let b = 0; b < 6; b++) {
      const a = (b / 6) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const reach = (2.1 + rand() * 1.25) * s;
      const bMid = new THREE.Vector3(
        crownOrigin.x + Math.cos(a) * reach * 0.55,
        crownOrigin.y + (0.85 + rand() * 0.55) * s,
        crownOrigin.z + Math.sin(a) * reach * 0.55
      );
      const bTip = new THREE.Vector3(
        crownOrigin.x + Math.cos(a) * reach,
        crownOrigin.y + (0.35 + rand() * 0.45) * s,
        crownOrigin.z + Math.sin(a) * reach
      );
      const bCurve = new THREE.CatmullRomCurve3([crownOrigin, bMid, bTip]);
      const bMesh = new THREE.Mesh(new THREE.TubeGeometry(bCurve, 8, 0.085 * s, 6, false), barkMat);
      bMesh.castShadow = true;
      root.add(bMesh);

      // Attach delicate hanging willow frond curtains along each arching bough
      for (let f = 0; f < 11; f++) {
        const t = 0.25 + (f / 10) * 0.75;
        const pt = bCurve.getPoint(t);
        const jitterX = (rand() - 0.5) * 0.55;
        const jitterZ = (rand() - 0.5) * 0.55;
        const frondH = (1.85 + rand() * 1.35) * s;
        const frondW = (0.85 + rand() * 0.45) * s;
        const phase = rand() * Math.PI * 2;
        const baseRotY = rand() * Math.PI;

        // Crossed twin cards for volumetric 360-degree weeping willow drapes
        willowFrondSpecs.push({
          pos: new THREE.Vector3(pt.x + jitterX, pt.y - frondH * 0.46, pt.z + jitterZ),
          rotY: baseRotY,
          scaleX: frondW,
          scaleY: frondH,
          phase,
        });
        willowFrondSpecs.push({
          pos: new THREE.Vector3(pt.x + jitterX, pt.y - frondH * 0.46, pt.z + jitterZ),
          rotY: baseRotY + Math.PI * 0.5,
          scaleX: frondW,
          scaleY: frondH,
          phase,
        });
      }
    }
  }

  // GPU-instanced willow fronds with alpha cutout (zero chunky blobs!)
  const willowMat = new THREE.MeshStandardMaterial({
    map: textures.willowFrond,
    color: '#9db494',
    alphaTest: 0.32,
    roughness: 0.82,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const willowCardGeo = new THREE.PlaneGeometry(1, 1);
  const willowInstanced = new THREE.InstancedMesh(willowCardGeo, willowMat, willowFrondSpecs.length);
  willowInstanced.castShadow = false;
  willowInstanced.receiveShadow = true;
  root.add(willowInstanced);

  const dummy = new THREE.Object3D();
  function updateWillowInstances(time: number, snowAmount: number) {
    // Shift willow foliage gently toward frosted winter celadon-silver in snow climate
    willowMat.color.setRGB(
      0.61 + snowAmount * 0.16,
      0.70 + snowAmount * 0.10,
      0.58 + snowAmount * 0.22
    );
    for (let i = 0; i < willowFrondSpecs.length; i++) {
      const f = willowFrondSpecs[i];
      const swayZ = Math.sin(time * 1.45 + f.phase) * 0.09;
      const swayX = Math.cos(time * 1.15 + f.phase * 1.3) * 0.06;
      dummy.position.copy(f.pos);
      dummy.rotation.set(swayX, f.rotY, swayZ);
      dummy.scale.set(f.scaleX, f.scaleY, 1);
      dummy.updateMatrix();
      willowInstanced.setMatrixAt(i, dummy.matrix);
    }
    willowInstanced.instanceMatrix.needsUpdate = true;
  }
  updateWillowInstances(0, 0);

  // =========================================================================
  // 2. BLOOMING SONG PLUM TREES (疏影梅树) — GPU-INSTANCED BLOSSOM CLUSTERS
  // =========================================================================
  const plumBlossomSpecs: Array<{ pos: THREE.Vector3; rot: THREE.Euler; scale: number }> = [];
  const plumTrees: Array<{ x: number; y: number; z: number; scale: number }> = [
    { x: 16.4, y: 1.55, z: -4.2, scale: 0.95 },
    { x: 15.6, y: 1.55, z: 3.4, scale: 0.85 },
    { x: -16.8, y: 1.55, z: 4.8, scale: 0.88 },
  ];

  for (const pt of plumTrees) {
    const s = pt.scale;
    const tCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(pt.x, pt.y, pt.z),
      new THREE.Vector3(pt.x + 0.35 * s, pt.y + 1.15 * s, pt.z - 0.25 * s),
      new THREE.Vector3(pt.x - 0.25 * s, pt.y + 2.25 * s, pt.z + 0.18 * s),
    ]);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(tCurve, 8, 0.14 * s, 6, false), barkMat));

    const top = tCurve.getPoint(1);
    for (let b = 0; b < 5; b++) {
      const a = (b / 5) * Math.PI * 2 + rand() * 0.5;
      const bTip = new THREE.Vector3(
        top.x + Math.cos(a) * (1.35 + rand() * 0.65) * s,
        top.y + (0.65 + rand() * 0.85) * s,
        top.z + Math.sin(a) * (1.35 + rand() * 0.65) * s
      );
      const bCurve = new THREE.CatmullRomCurve3([
        top,
        top.clone().lerp(bTip, 0.5).add(new THREE.Vector3(0, 0.35 * s, 0)),
        bTip,
      ]);
      root.add(new THREE.Mesh(new THREE.TubeGeometry(bCurve, 6, 0.055 * s, 5, false), barkMat));

      for (let c = 0; c < 7; c++) {
        const bp = bCurve.getPoint(0.32 + (c / 6) * 0.68);
        const sc = (0.72 + rand() * 0.42) * s;
        plumBlossomSpecs.push({
          pos: bp.clone().add(new THREE.Vector3((rand() - 0.5) * 0.42, (rand() - 0.5) * 0.32, (rand() - 0.5) * 0.42)),
          rot: new THREE.Euler((rand() - 0.5) * 0.6, rand() * Math.PI * 2, (rand() - 0.5) * 0.6),
          scale: sc,
        });
      }
    }
  }

  const plumMat = new THREE.MeshStandardMaterial({
    map: textures.plumBlossom,
    color: '#e5cfd1',
    alphaTest: 0.35,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const plumInstanced = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), plumMat, plumBlossomSpecs.length);
  plumBlossomSpecs.forEach((p, idx) => {
    dummy.position.copy(p.pos);
    dummy.rotation.copy(p.rot);
    dummy.scale.set(p.scale, p.scale, 1);
    dummy.updateMatrix();
    plumInstanced.setMatrixAt(idx, dummy.matrix);
  });
  plumInstanced.instanceMatrix.needsUpdate = true;
  root.add(plumInstanced);

  // =========================================================================
  // 3. WEST LAKE LOTUS COVE (西湖残荷与粉莲) — CUPPED LEAVES & PINK BLOSSOMS
  // =========================================================================
  const lotusLeafMat = new THREE.MeshStandardMaterial({
    map: textures.lotusLeaf,
    color: '#88a47c',
    alphaTest: 0.42,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const stemMat = new THREE.MeshStandardMaterial({ color: '#455c42', roughness: 0.85 });
  const petalOuterMat = new THREE.MeshStandardMaterial({ color: '#d89ca4', roughness: 0.62, side: THREE.DoubleSide });
  const petalInnerMat = new THREE.MeshStandardMaterial({ color: '#e6c8cc', roughness: 0.58, side: THREE.DoubleSide });
  const stamenMat = new THREE.MeshStandardMaterial({ color: '#cfa95c', roughness: 0.7 });

  // Lotus patches tucked gracefully along the calm East & West water coves (clearing ship lane X in [-3.5, +3.5])
  const lotusZones: Array<{ cx: number; cz: number; rx: number; rz: number; count: number }> = [
    { cx: 6.8, cz: -7.4, rx: 2.6, rz: 3.4, count: 24 },
    { cx: 7.4, cz: -2.8, rx: 1.9, rz: 1.8, count: 10 },
    { cx: -6.8, cz: -10.2, rx: 2.3, rz: 1.8, count: 12 },
    { cx: -7.2, cz: 7.8, rx: 2.0, rz: 2.4, count: 10 },
  ];

  // Slightly cupped lotus leaf disk geometry
  const leafGeo = new THREE.CircleGeometry(0.45, 14);
  leafGeo.rotateX(-Math.PI * 0.5);
  const lPos = leafGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < lPos.count; i++) {
    const lx = lPos.getX(i);
    const lz = lPos.getZ(i);
    const r = Math.hypot(lx, lz);
    lPos.setY(i, r * r * 0.24);
  }
  leafGeo.computeVertexNormals();

  const lotusCenters: Array<[number, number]> = [];
  for (const zSpec of lotusZones) {
    for (let i = 0; i < zSpec.count; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand());
      const x = Math.max(-9.4, Math.min(9.4, zSpec.cx + Math.cos(a) * zSpec.rx * r));
      const z = Math.max(-11.8, Math.min(11.6, zSpec.cz + Math.sin(a) * zSpec.rz * r));
      if (Math.abs(x) < 3.8) continue; // Keep central shipping channel clear for the Song merchant ship!

      const elevated = rand() > 0.58;
      const y = elevated ? 0.18 + rand() * 0.26 : 0.045;
      const sc = 0.72 + rand() * 0.65;

      const leaf = new THREE.Mesh(leafGeo, lotusLeafMat);
      leaf.position.set(x, y, z);
      leaf.rotation.set((rand() - 0.5) * 0.16, rand() * Math.PI * 2, (rand() - 0.5) * 0.16);
      leaf.scale.setScalar(sc);
      root.add(leaf);

      if (elevated) {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, y + 0.15, 5), stemMat);
        stem.position.set(x, y * 0.5, z);
        root.add(stem);
      }

      if (i % 4 === 0) {
        lotusCenters.push([x + (rand() - 0.5) * 0.25, z + (rand() - 0.5) * 0.25]);
      }
    }
  }

  // Sculpted pale-pink & cream multi-petal Song lotus blossoms (粉莲)
  for (const [fx, fz] of lotusCenters) {
    const flower = new THREE.Group();
    const fy = 0.34 + rand() * 0.18;
    flower.position.set(fx, fy, fz);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, fy + 0.12, 5), stemMat);
    stem.position.y = -fy * 0.5;
    flower.add(stem);

    for (let ring = 0; ring < 2; ring++) {
      const petals = ring === 0 ? 7 : 5;
      const tilt = ring === 0 ? 0.92 : 0.52;
      const pMat = ring === 0 ? petalOuterMat : petalInnerMat;
      for (let p = 0; p < petals; p++) {
        const pa = (p / petals) * Math.PI * 2 + ring * 0.4;
        const petal = new THREE.Mesh(new THREE.SphereGeometry(0.095, 6, 5), pMat);
        petal.scale.set(0.55, 1.45, 0.25);
        petal.position.set(Math.cos(pa) * 0.09, 0.05, Math.sin(pa) * 0.09);
        petal.rotation.order = 'YXZ';
        petal.rotation.y = -pa + Math.PI * 0.5;
        petal.rotation.x = tilt;
        flower.add(petal);
      }
    }
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.032, 0.08, 7), stamenMat);
    pod.position.y = 0.07;
    flower.add(pod);
    root.add(flower);
  }

  // =========================================================================
  // 4. DISTANT LAYERED SONG-PAINTING MOUNTAINS (青绿远山)
  // =========================================================================
  const mountainMaterials: THREE.ShaderMaterial[] = [];
  const mountainRings: Array<{
    radius: number;
    maxH: number;
    seedOffset: number;
    peakColor: string;
    baseColor: string;
    opacity: number;
  }> = [
    { radius: 56, maxH: 15.5, seedOffset: 1.2, peakColor: '#3d5a5f', baseColor: '#253942', opacity: 0.92 },
    { radius: 78, maxH: 23.0, seedOffset: 4.7, peakColor: '#4c696f', baseColor: '#314752', opacity: 0.82 },
    { radius: 102, maxH: 29.0, seedOffset: 9.1, peakColor: '#607a82', baseColor: '#425864', opacity: 0.68 },
  ];

  for (const mr of mountainRings) {
    const mat = createMountainMaterial();
    mat.uniforms.uPeakColor.value.set(mr.peakColor);
    mat.uniforms.uBaseColor.value.set(mr.baseColor);
    mat.uniforms.uOpacity.value = mr.opacity;
    mountainMaterials.push(mat);

    // Sculpted mountain ridge arc wrapping 250 degrees around the northern/side horizons (-Z, -X, +X)
    const segs = 72;
    const arcStart = -Math.PI * 0.16;
    const arcEnd = Math.PI * 1.16;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const theta = arcStart + t * (arcEnd - arcStart);
      const x = Math.cos(theta) * mr.radius;
      const z = -Math.sin(theta) * mr.radius;

      // Multi-harmonic poetic Song mountain silhouette (smooth rolling West Lake hills)
      const edgeFade = Math.sin(t * Math.PI);
      const hRaw =
        0.46 +
        0.28 * Math.sin(t * 11.0 + mr.seedOffset) +
        0.16 * Math.sin(t * 23.0 + mr.seedOffset * 2.1) +
        0.10 * Math.cos(t * 37.0 - mr.seedOffset);
      const h = Math.max(0.5, hRaw * mr.maxH * (0.35 + 0.65 * edgeFade));

      // Bottom skirt vertex & Ridge crest vertex
      positions.push(x, -4.5, z);
      positions.push(x * 0.94, h, z * 0.94);
    }

    for (let i = 0; i < segs; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }

    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    mGeo.setIndex(indices);
    mGeo.computeVertexNormals();
    const mMesh = new THREE.Mesh(mGeo, mat);
    mMesh.material = mat;
    mat.side = THREE.DoubleSide;
    root.add(mMesh);
  }

  // =========================================================================
  // 5. DRIFTING WEST LAKE MIST WISPS UNDER BRIDGE ARCH & WILLOWS
  // =========================================================================
  const mistMaterials: THREE.ShaderMaterial[] = [];
  const mistPlanes: Array<{ mesh: THREE.Mesh; baseX: number; speed: number; phase: number }> = [];
  const mistConfigs: Array<[number, number, number, number, number]> = [
    [-4.5, 1.35, -3.5, 14, 3.2],
    [4.2, 1.65, -5.8, 16, 3.6],
    [0.0, 1.15, -1.2, 15, 2.8],
    [-8.5, 2.15, -9.5, 14, 3.4],
    [8.2, 1.95, -9.2, 15, 3.4],
  ];
  for (let i = 0; i < mistConfigs.length; i++) {
    const [mx, my, mz, mw, mh] = mistConfigs[i];
    const mm = createMistWispMaterial();
    mistMaterials.push(mm);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), mm);
    mesh.position.set(mx, my, mz);
    root.add(mesh);
    mistPlanes.push({ mesh, baseX: mx, speed: 0.25 + i * 0.05, phase: i * 1.4 });
  }

  // =========================================================================
  // 6. FINE SILVER SONG RAIN STREAKS (西湖烟雨) & GENTLE SNOWFLAKES (断桥残雪)
  // =========================================================================
  // Rain: 850 slender angled silver rain streaks
  const rainCount = 850;
  const rainPos = new Float32Array(rainCount * 2 * 3);
  const rainSeeds = new Float32Array(rainCount * 4);
  for (let i = 0; i < rainCount; i++) {
    rainSeeds[i * 4 + 0] = (rand() - 0.5) * 42; // x
    rainSeeds[i * 4 + 1] = rand() * 20; // y
    rainSeeds[i * 4 + 2] = (rand() - 0.5) * 32; // z
    rainSeeds[i * 4 + 3] = 12.0 + rand() * 5.0; // fall speed
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: '#b4c8ce',
    transparent: true,
    opacity: 0.34,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  root.add(rainLines);

  // Snow: 1,050 gentle swirling snowflakes with soft circular alpha texture
  const snowCount = 1050;
  const snowPos = new Float32Array(snowCount * 3);
  const snowSeeds = new Float32Array(snowCount * 4);
  for (let i = 0; i < snowCount; i++) {
    snowSeeds[i * 4 + 0] = (rand() - 0.5) * 44;
    snowSeeds[i * 4 + 1] = rand() * 19;
    snowSeeds[i * 4 + 2] = (rand() - 0.5) * 34;
    snowSeeds[i * 4 + 3] = 0.95 + rand() * 0.85;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowPointsMat = new THREE.PointsMaterial({
    map: createSoftCircleTexture(),
    color: '#d4dde4', // Capped below bloom threshold!
    size: 0.24,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const snowPoints = new THREE.Points(snowGeo, snowPointsMat);
  root.add(snowPoints);

  function update(
    time: number,
    _dt: number,
    rainAmount: number,
    snowAmount: number,
    mistOpacity: number,
    fogColor: THREE.Color
  ) {
    // 1. Update swaying GPU-instanced weeping willow fronds
    updateWillowInstances(time, snowAmount);

    // 2. Update distant Song mountains fog & snow crest uniforms
    for (const mm of mountainMaterials) {
      mm.uniforms.uMistColor.value.copy(fogColor);
      mm.uniforms.uSnowAmount.value = snowAmount;
    }

    // 3. Update low lake mist wisps
    for (const mp of mistPlanes) {
      mp.mesh.position.x = mp.baseX + Math.sin(time * mp.speed + mp.phase) * 2.2;
      const mat = mp.mesh.material as THREE.ShaderMaterial;
      mat.uniforms.uTime.value = time;
      mat.uniforms.uOpacity.value = mistOpacity;
      mat.uniforms.uColor.value.copy(fogColor);
      mp.mesh.visible = mistOpacity > 0.01;
    }

    // 4. Update deterministic silver rain streaks
    rainLines.visible = rainAmount > 0.02;
    if (rainLines.visible) {
      rainMat.opacity = rainAmount * 0.34;
      const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < rainCount; i++) {
        const bx = rainSeeds[i * 4 + 0];
        const by = rainSeeds[i * 4 + 1];
        const bz = rainSeeds[i * 4 + 2];
        const sp = rainSeeds[i * 4 + 3];
        const y = ((by - time * sp) % 20 + 20) % 20;
        const x = bx - (20 - y) * 0.08;
        const idx = i * 6;
        posAttr.array[idx + 0] = x;
        posAttr.array[idx + 1] = y;
        posAttr.array[idx + 2] = bz;
        posAttr.array[idx + 3] = x + 0.065;
        posAttr.array[idx + 4] = y + 0.72;
        posAttr.array[idx + 5] = bz;
      }
      posAttr.needsUpdate = true;
    }

    // 5. Update deterministic gentle drifting snowflakes
    snowPoints.visible = snowAmount > 0.02;
    if (snowPoints.visible) {
      snowPointsMat.opacity = snowAmount * 0.80;
      const posAttr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        const bx = snowSeeds[i * 4 + 0];
        const by = snowSeeds[i * 4 + 1];
        const bz = snowSeeds[i * 4 + 2];
        const sp = snowSeeds[i * 4 + 3];
        const y = ((by - time * sp) % 19 + 19) % 19;
        const driftX = Math.sin(time * 0.65 + i) * 0.85;
        const driftZ = Math.cos(time * 0.55 + i * 1.3) * 0.65;
        const idx = i * 3;
        posAttr.array[idx + 0] = bx + driftX;
        posAttr.array[idx + 1] = y;
        posAttr.array[idx + 2] = bz + driftZ;
      }
      posAttr.needsUpdate = true;
    }
  }

  return {
    root,
    mountainMaterials,
    mistMaterials,
    update,
  };
}
