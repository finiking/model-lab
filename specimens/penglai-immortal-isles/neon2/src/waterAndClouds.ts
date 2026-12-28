import * as THREE from 'three';
import { BAGUA_CENTER } from './presets';
import {
  createCloudOceanMaterial,
  createGodRayMaterial,
  createWaterfallMaterial,
  createYaochiWaterMaterial,
} from './shaders';
import { AtmospherePreset, ProceduralTextureSet, UpdatableSystem } from './types';

interface MistPlume {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  baseScale: number;
  phase: number;
  riseSpeed: number;
}

/**
 * Builds a gracefully curved parabolic waterfall ribbon sheet from a cliff lip downward.
 */
function buildWaterfallSheetGeometry(
  topPos: THREE.Vector3,
  bottomPos: THREE.Vector3,
  widthTop: number,
  widthBottom: number,
  forwardDir: THREE.Vector3,
  outwardBulge: number,
  segW = 8,
  segH = 22
): THREE.BufferGeometry {
  const right = new THREE.Vector3(-forwardDir.z, 0, forwardDir.x).normalize();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= segH; j++) {
    const v = j / segH; // 0 = bottom, 1 = top cliff lip
    const drop = 1.0 - v; // 0 at top -> 1 at bottom
    // Realistic parabolic water leap outward over lip, then gravity plunge
    const curveOut = Math.sin(Math.min(1, drop * 1.45) * Math.PI * 0.5) * outwardBulge;
    const center = new THREE.Vector3().lerpVectors(bottomPos, topPos, v);
    center.addScaledVector(forwardDir, curveOut);

    const w = THREE.MathUtils.lerp(widthBottom, widthTop, v);
    for (let i = 0; i <= segW; i++) {
      const u = i / segW;
      const offset = (u - 0.5) * w;
      // Subtle convex arch across waterfall width
      const crown = Math.sin(u * Math.PI) * 0.25;
      const px = center.x + right.x * offset + forwardDir.x * crown;
      const py = center.y;
      const pz = center.z + right.z * offset + forwardDir.z * crown;
      positions.push(px, py, pz);
      uvs.push(u, v);
    }
  }

  const stride = segW + 1;
  for (let j = 0; j < segH; j++) {
    for (let i = 0; i < segW; i++) {
      const a = j * stride + i;
      const b = a + 1;
      const c = (j + 1) * stride + i;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the emerald Yaochi Spirit Pool (山巅瑶池) nestled on Main Peak's Front-West Terrace
 * at (-7.4, 22.0, +10.2), complete with carved white-jade rim stones, animated caustics,
 * lotus pads, luminous pink-white lotus blossoms, and glowing waterfront lanterns.
 */
function buildYaochiSpiritPool(
  waterMat: THREE.ShaderMaterial,
  textures: ProceduralTextureSet
): { group: THREE.Group; lanternMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  group.name = 'YaochiSpiritPool';
  group.position.set(-7.4, 22.0, 10.2);

  const rx = 4.35;
  const rz = 3.55;

  const rimMat = new THREE.MeshStandardMaterial({
    map: textures.jadeMap,
    normalMap: textures.jadeNormal,
    roughness: 0.48,
    metalness: 0.06,
  });

  // Carved oval white-jade pool coping ring
  const rimPts = 32;
  const stoneGeo = new THREE.BoxGeometry(1.05, 0.42, 0.62);
  for (let i = 0; i < rimPts; i++) {
    const a = (i / rimPts) * Math.PI * 2;
    // Leave subtle spillway notch on front-west rim (around angle 2.2..2.65 rad -> -x, +z) for waterfall outflow
    if (a > 2.18 && a < 2.68) continue;
    const stone = new THREE.Mesh(stoneGeo, rimMat);
    stone.position.set(Math.cos(a) * rx, 0.14, Math.sin(a) * rz);
    stone.rotation.y = -a + Math.PI * 0.5;
    stone.receiveShadow = true;
    group.add(stone);
  }

  // Animated GLSL emerald caustic water surface
  const waterGeo = new THREE.CircleGeometry(1.0, 40);
  waterGeo.rotateX(-Math.PI * 0.5);
  waterGeo.scale(rx - 0.15, 1, rz - 0.15);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = 0.22;
  group.add(waterMesh);

  // Outflow jade spillway stream feeding cleanly out to the Main Yaochi Great Waterfall lip
  const spillGeo = new THREE.PlaneGeometry(2.8, 5.4, 4, 4);
  spillGeo.rotateX(-Math.PI * 0.5);
  const spillMesh = new THREE.Mesh(spillGeo, waterMat);
  spillMesh.position.set(-2.9, 0.18, 3.1);
  spillMesh.rotation.y = 0.45;
  group.add(spillMesh);

  // Floating emerald lotus pads & glowing pink-white lotus blossoms
  const padMat = new THREE.MeshStandardMaterial({
    color: '#2c7e5d',
    roughness: 0.65,
    metalness: 0.04,
  });
  const petalMat = new THREE.MeshStandardMaterial({
    color: '#ffe8f0',
    emissive: new THREE.Color('#ff9eb8'),
    emissiveIntensity: 0.35,
    roughness: 0.45,
  });

  const padPositions: [number, number, number, boolean][] = [
    [-1.8, -1.2, 0.52, true],
    [-1.1, -1.6, 0.4, false],
    [1.6, -1.3, 0.48, true],
    [2.2, -0.7, 0.36, false],
    [1.2, 1.4, 0.5, true],
    [0.4, 1.8, 0.38, false],
    [-0.5, -0.6, 0.44, true],
    [0.8, 0.2, 0.34, false],
    [-2.4, 0.4, 0.46, true],
    [2.4, 0.8, 0.42, false],
    [-0.2, 1.1, 0.36, false],
    [-1.6, 1.2, 0.42, true],
  ];

  const padGeo = new THREE.CylinderGeometry(1, 1, 0.05, 12, 1, false, 0.18, Math.PI * 1.88);
  const petalGeo = new THREE.ConeGeometry(0.11, 0.32, 5);

  for (const [px, pz, rad, hasFlower] of padPositions) {
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(px, 0.25, pz);
    pad.scale.set(rad, 1, rad);
    pad.rotation.y = px * 2.1 + pz;
    group.add(pad);

    if (hasFlower) {
      const flower = new THREE.Group();
      flower.position.set(px, 0.28, pz);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const p = new THREE.Mesh(petalGeo, petalMat);
        p.position.set(Math.cos(a) * 0.12, 0.11, Math.sin(a) * 0.12);
        p.rotation.z = -Math.cos(a) * 0.55;
        p.rotation.x = Math.sin(a) * 0.55;
        flower.add(p);
      }
      group.add(flower);
    }
  }

  // Waterfront stone lanterns flanking Yaochi Pool
  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#ffe3a8',
    emissive: new THREE.Color('#ffae42'),
    emissiveIntensity: 1.9,
    roughness: 0.3,
  });

  const lanternCoords: [number, number][] = [
    [3.8, -2.2],
    [3.6, 2.3],
    [-3.2, -2.6],
  ];
  for (const [lx, lz] of lanternCoords) {
    const lGroup = new THREE.Group();
    lGroup.position.set(lx, 0.0, lz);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.15, 6), rimMat);
    ped.position.y = 0.575;
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.42, 6), lanternMat);
    lamp.position.y = 1.35;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.32, 6), rimMat);
    cap.position.y = 1.7;
    lGroup.add(ped, lamp, cap);
    group.add(lGroup);
  }

  return { group, lanternMat };
}

export interface WaterAndCloudsResult {
  group: THREE.Group;
  system: UpdatableSystem;
}

export function createWaterAndCloudsSystem(textures: ProceduralTextureSet): WaterAndCloudsResult {
  const group = new THREE.Group();
  group.name = 'WaterfallsAndClouds';

  const waterfallMat = createWaterfallMaterial();
  const yaochiWaterMat = createYaochiWaterMaterial();
  const godRayMat = createGodRayMaterial();

  // 1. Emerald Yaochi Spirit Pool on Main Peak Front-West Terrace
  const yaochi = buildYaochiSpiritPool(yaochiWaterMat, textures);
  group.add(yaochi.group);

  // Small upper emerald spring pool on West Cliff behind the Viewing Kiosk
  const westSpringGeo = new THREE.CircleGeometry(2.6, 24);
  westSpringGeo.rotateX(-Math.PI * 0.5);
  const westSpring = new THREE.Mesh(westSpringGeo, yaochiWaterMat);
  westSpring.position.set(-34.8, 19.62, 10.6);
  group.add(westSpring);

  // 2. Four Multi-Tier Animated GLSL Celestial Waterfalls (九天悬崖飞瀑)
  interface FallSegment {
    top: [number, number, number];
    bot: [number, number, number];
    wTop: number;
    wBot: number;
    dir: [number, number, number];
    bulge: number;
  }

  const fallSegments: FallSegment[] = [
    // Waterfall 1 (Hero Main Yaochi Great Fall — boldly leaping over front-west cliff lip into full sight!)
    {
      top: [-10.8, 22.1, 15.2],
      bot: [-13.5, 11.3, 18.2],
      wTop: 3.1,
      wBot: 3.9,
      dir: [-0.45, 0, 0.89],
      bulge: 1.65,
    },
    {
      top: [-13.6, 11.5, 18.5],
      bot: [-15.2, -9.5, 21.4],
      wTop: 3.7,
      wBot: 5.2,
      dir: [-0.42, 0, 0.91],
      bulge: 1.85,
    },
    // Waterfall 2 (Main East Jade Ribbon Fall — cascading down front-east cliff lip!)
    {
      top: [11.8, 21.9, 14.2],
      bot: [14.4, 10.7, 17.2],
      wTop: 2.4,
      wBot: 3.1,
      dir: [0.55, 0, 0.83],
      bulge: 1.45,
    },
    {
      top: [14.6, 10.9, 17.5],
      bot: [16.4, -9.5, 20.2],
      wTop: 2.95,
      wBot: 4.3,
      dir: [0.52, 0, 0.85],
      bulge: 1.6,
    },
    // Waterfall 3 (West Cliff Primary Fall right beside Viewing Kiosk — bold 2-tier plunge!)
    {
      top: [-33.0, 19.6, 15.6],
      bot: [-33.5, 10.1, 18.8],
      wTop: 2.85,
      wBot: 3.6,
      dir: [-0.18, 0, 0.98],
      bulge: 1.5,
    },
    {
      top: [-33.5, 10.3, 19.0],
      bot: [-34.4, -9.5, 22.0],
      wTop: 3.4,
      wBot: 4.8,
      dir: [-0.2, 0, 0.98],
      bulge: 1.65,
    },
    // Waterfall 4 (West Cliff Outer Silk Cascade — tall sheer luminous ribbon!)
    {
      top: [-41.8, 19.4, 13.8],
      bot: [-44.6, -9.5, 17.2],
      wTop: 2.1,
      wBot: 3.5,
      dir: [-0.58, 0, 0.81],
      bulge: 1.6,
    },
    // Waterfall 5 (Upper Summit Spring Feeder cascading from Upper Plaza shelf straight into Yaochi Pool!)
    {
      top: [-10.5, 26.0, 5.2],
      bot: [-9.8, 22.0, 7.6],
      wTop: 1.75,
      wBot: 2.4,
      dir: [0.22, 0, 0.97],
      bulge: 0.65,
    },
  ];

  for (const seg of fallSegments) {
    const dir = new THREE.Vector3(...seg.dir).normalize();
    const geo = buildWaterfallSheetGeometry(
      new THREE.Vector3(...seg.top),
      new THREE.Vector3(...seg.bot),
      seg.wTop,
      seg.wBot,
      dir,
      seg.bulge
    );
    const mesh = new THREE.Mesh(geo, waterfallMat);
    group.add(mesh);

    // Subtle offset outer mist veil layer for volumetric depth
    const veilGeo = buildWaterfallSheetGeometry(
      new THREE.Vector3(...seg.top),
      new THREE.Vector3(...seg.bot),
      seg.wTop * 1.18,
      seg.wBot * 1.25,
      dir,
      seg.bulge + 0.36,
      6,
      14
    );
    const veil = new THREE.Mesh(veilGeo, waterfallMat);
    group.add(veil);
  }

  // 3. Shimmering Waterfall Plunge Mist Plumes (飞瀑水雾) at splash ledges & cloud sea impact zones
  const mistMat = new THREE.MeshBasicMaterial({
    map: textures.mistPuff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    color: new THREE.Color('#c2ebe6'),
  });

  const mistCenters: [number, number, number, number][] = [
    // Splash ledges aligned with protruding waterfalls
    [-13.8, 11.8, 18.8, 7.2],
    [14.7, 11.0, 17.6, 6.0],
    [-33.6, 10.5, 19.2, 6.8],
    // Cloud ocean plunge plumes
    [-15.4, 0.8, 22.0, 12.8],
    [16.5, 0.6, 20.6, 10.8],
    [-34.5, 0.8, 22.4, 12.0],
    [-44.8, 0.6, 17.5, 9.6],
    // Drifting chasm mist wisps weaving around bridges & floating island roots
    [0, 7.5, 25.5, 13.5],
    [21.0, 10.0, 6.8, 11.5],
    [-20.5, 9.5, 9.2, 11.5],
    [-21.0, 6.5, 34.5, 12.5],
    [-24.0, 14.0, -21.0, 15.0],
    [25.0, 13.0, -19.5, 15.0],
  ];

  const mistPlumes: MistPlume[] = [];
  const puffPlane = new THREE.PlaneGeometry(1, 1);

  for (let i = 0; i < mistCenters.length; i++) {
    const [mx, my, mz, sc] = mistCenters[i];
    // 3 crossed soft-puff planes per plume so it looks volumetric from all angles (Hero, Bridge, Waterfall, Zenith)
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(puffPlane, mistMat);
      const offsetX = (k - 1) * sc * 0.22;
      const offsetZ = ((k % 2) - 0.5) * sc * 0.22;
      const basePos = new THREE.Vector3(mx + offsetX, my + k * 0.45, mz + offsetZ);
      m.position.copy(basePos);
      m.scale.set(sc * (0.9 + k * 0.14), sc * (0.68 + k * 0.1), 1);
      m.rotation.y = (k * Math.PI) / 3 + i * 0.4;
      if (k === 2) {
        // Horizontal floating cloud ribbon for aerial Zenith readability
        m.rotation.x = -Math.PI * 0.5;
        m.scale.set(sc * 1.15, sc * 1.05, 1);
      }
      group.add(m);
      mistPlumes.push({
        mesh: m,
        basePos,
        baseScale: sc,
        phase: i * 1.7 + k * 2.1,
        riseSpeed: 0.45 + (k % 2) * 0.2,
      });
    }
  }

  // 4. Boundless 3-Layer Custom GLSL Rolling Sea of Clouds (无尽云海 — strictly circular radial fade, ZERO square slabs)
  const cloudMats: THREE.ShaderMaterial[] = [];
  const cloudHeights = [0.5, -5.2, -11.5];
  for (let l = 0; l < 3; l++) {
    const mat = createCloudOceanMaterial(l);
    cloudMats.push(mat);
    const discGeo = new THREE.CircleGeometry(435, 96);
    discGeo.rotateX(-Math.PI * 0.5);
    // Subdivide radial/concentric ring mesh for smooth vertex billows
    const ringGeo = new THREE.PlaneGeometry(860, 860, 96, 96);
    ringGeo.rotateX(-Math.PI * 0.5);
    // Use ringGeo (masked strictly circularly in fragment shader by smoothstep(430, 260, vRadial) so 0 corners ever exist!)
    discGeo.dispose();
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.position.y = cloudHeights[l];
    mesh.renderOrder = -2 - l;
    group.add(mesh);
  }

  // 5. Volumetric Celestial God-Ray Light Shafts (天光灵柱) radiating from behind Bagua Halo
  const godRayGroup = new THREE.Group();
  godRayGroup.position.set(BAGUA_CENTER[0], BAGUA_CENTER[1], BAGUA_CENTER[2] - 2.0);
  const rayConfigs = [
    { angleZ: -0.62, len: 86, w: 12, yaw: -0.18 },
    { angleZ: -0.34, len: 94, w: 15, yaw: -0.08 },
    { angleZ: -0.1, len: 98, w: 16, yaw: 0.0 },
    { angleZ: 0.14, len: 96, w: 15, yaw: 0.08 },
    { angleZ: 0.38, len: 92, w: 14, yaw: 0.16 },
    { angleZ: 0.64, len: 84, w: 12, yaw: 0.24 },
  ];
  for (const rc of rayConfigs) {
    const rGeo = new THREE.PlaneGeometry(rc.w, rc.len);
    rGeo.translate(0, -rc.len * 0.42, 0);
    const ray = new THREE.Mesh(rGeo, godRayMat);
    ray.rotation.z = rc.angleZ;
    ray.rotation.y = rc.yaw;
    ray.rotation.x = 0.22;
    godRayGroup.add(ray);
  }
  group.add(godRayGroup);

  const system: UpdatableSystem = {
    update(time, _dt, resonanceLevel) {
      waterfallMat.uniforms.uTime.value = time;
      waterfallMat.uniforms.uResonance.value = resonanceLevel;
      yaochiWaterMat.uniforms.uTime.value = time;
      yaochiWaterMat.uniforms.uResonance.value = resonanceLevel;
      godRayMat.uniforms.uTime.value = time;
      godRayMat.uniforms.uResonance.value = resonanceLevel;

      for (const cm of cloudMats) {
        cm.uniforms.uTime.value = time;
        cm.uniforms.uResonance.value = resonanceLevel;
      }

      // Gently undulating waterfall spray & chasm mist plumes
      for (const p of mistPlumes) {
        const wave = Math.sin(time * p.riseSpeed + p.phase);
        p.mesh.position.y = p.basePos.y + wave * 0.65;
        p.mesh.position.x = p.basePos.x + Math.cos(time * 0.25 + p.phase) * 0.55;
      }
      mistMat.opacity = 0.36 + resonanceLevel * 0.16;
    },
    applyAtmosphere(preset: AtmospherePreset) {
      waterfallMat.uniforms.uCoreColor.value.set(preset.waterCore);
      waterfallMat.uniforms.uFoamColor.value.set(preset.waterFoam);
      waterfallMat.uniforms.uMistColor.value.set(preset.waterMist);
      waterfallMat.uniforms.uEmissiveBoost.value = preset.waterEmissiveBoost;

      yaochiWaterMat.uniforms.uCoreColor.value.set(preset.waterCore);
      yaochiWaterMat.uniforms.uFoamColor.value.set(preset.waterFoam);
      yaochiWaterMat.uniforms.uEmissiveBoost.value = preset.waterEmissiveBoost;

      mistMat.color.set(preset.waterMist);
      yaochi.lanternMat.emissiveIntensity = preset.lanternIntensity;

      godRayMat.uniforms.uColor.value.set(preset.godRayColor);
      godRayMat.uniforms.uBaseOpacity.value = preset.godRayOpacity;

      for (const cm of cloudMats) {
        cm.uniforms.uLitColor.value.set(preset.cloudLit);
        cm.uniforms.uMidColor.value.set(preset.cloudMid);
        cm.uniforms.uShadowColor.value.set(preset.cloudShadow);
        cm.uniforms.uRimColor.value.set(preset.cloudRim);
        cm.uniforms.uFogColor.value.set(preset.fogColor);
        cm.uniforms.uSunDir.value.set(...preset.sunDirection).normalize();
      }
    },
  };

  return { group, system };
}
