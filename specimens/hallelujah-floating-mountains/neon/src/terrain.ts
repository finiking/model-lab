import * as THREE from 'three';
import { ISLAND_SPECS } from './layout';
import { clamp, fbm3D, mulberry32, ridge3D, smoothstep } from './noise';
import { ProceduralTextures } from './textures';
import { IslandSpec, SharedUniforms } from './types';

export interface IslandRuntime {
  spec: IslandSpec;
  group: THREE.Group;
  baseY: number;
  currentBobY: number;
}

export interface TerrainSystem {
  group: THREE.Group;
  islands: Map<string, IslandRuntime>;
  canopyInstanceCount: number;
  update: (time: number) => void;
  getIslandOffsetY: (islandId: string) => number;
}

interface FoliagePlacement {
  pos: THREE.Vector3;
  scale: THREE.Vector3;
  rotY: number;
  tiltX: number;
  tiltZ: number;
  color: THREE.Color;
  bobParams: [number, number, number];
  isLantern: boolean;
}

interface TrunkPlacement {
  pos: THREE.Vector3;
  scale: THREE.Vector3;
  rotY: number;
  tiltX: number;
  tiltZ: number;
  bobParams: [number, number, number];
}

/**
 * Generates an iconic terraced inverted floating basalt monolith geometry
 * with overhanging grassy plateau lip, fluted vertical rock columns,
 * horizontal sedimentary steps, and craggy tapered underside spires.
 */
function buildMonolithGeometry(
  rx: number,
  rz: number,
  height: number,
  plateauHeight: number,
  seed: number,
  radialSegs = 52,
  heightSegs = 34
): THREE.BufferGeometry {
  const bottomY = plateauHeight - height;
  const ringStride = radialSegs + 1;
  const vertCount = (heightSegs + 1) * ringStride;

  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);

  const rng = mulberry32(seed * 97 + 13);
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  const p3 = rng() * Math.PI * 2;
  const lobeFreq1 = 3 + Math.floor(rng() * 2);
  const lobeFreq2 = 5 + Math.floor(rng() * 3);
  const skewX = (rng() - 0.5) * rx * 0.16;
  const skewZ = (rng() - 0.5) * rz * 0.16;

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs; // 0 = bottom inverted spire tip, 1 = top plateau crown center

    // Radial profile curve: sharp inverted keel -> terraced sheer walls -> dramatic overhanging rim -> domed plateau
    let profileR: number;
    let y: number;

    if (v <= 0.84) {
      const t = v / 0.84;
      y = bottomY + t * (height - 2.2);
      // Inverted spire silhouette with steep taper near bottom & overhanging flare near top lip
      const baseCurve = Math.pow(t, 0.52);
      const overhangFlare = smoothstep(0.68, 0.98, t) * 0.18;
      const undercut = -Math.sin(smoothstep(0.45, 0.88, t) * Math.PI) * 0.08;
      // Crisp terraced sedimentary shelves along the cliff height
      const strataStep =
        Math.sin(t * Math.PI * 10.5 + seed * 0.3) * 0.042 * smoothstep(0.12, 0.35, t);
      profileR = Math.max(0.014, baseCurve * 0.94 + overhangFlare + undercut + strataStep);
    } else {
      // Top plateau dome curving smoothly to center
      const topT = (v - 0.84) / 0.16; // 0 = cliff rim lip, 1 = center crown
      const lipFactor = Math.cos(topT * Math.PI * 0.5);
      profileR = Math.max(0.004, lipFactor * 1.09);
      const dome = Math.sin(topT * Math.PI * 0.5) * (2.6 + height * 0.032);
      y = plateauHeight - 2.2 + dome;
    }

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Angular architectural rock buttresses & vertical cliff clefts
      const lobe1 = Math.cos(theta * lobeFreq1 + p1) * 0.16;
      const lobe2 = Math.cos(theta * lobeFreq2 + p2) * 0.09;
      const flute = Math.cos(theta * 11 + p3) * 0.042 * smoothstep(0.08, 0.72, v) * (1 - smoothstep(0.84, 0.96, v));

      const sampleX = cosT * 1.45 + seed * 0.17;
      const sampleZ = sinT * 1.45 - seed * 0.23;
      const sampleY = v * 2.8;

      const crag = (fbm3D(sampleX, sampleY, sampleZ, 4, seed + 17) - 0.5) * 0.36;
      const ridge = (ridge3D(sampleX * 1.8, sampleY * 0.75, sampleZ * 1.8, 3, seed + 41) - 0.45) * 0.26;

      // Keep top plateau rolling but cleaner than jagged cliff walls
      const wallWeight = 1.0 - smoothstep(0.83, 0.98, v);
      const bottomPinch = smoothstep(0.0, 0.12, v);
      const radMod = 1.0 + (lobe1 + lobe2 + flute + crag + ridge * 0.85) * (0.28 + 0.72 * wallWeight) * bottomPinch;

      const curRx = rx * profileR * radMod;
      const curRz = rz * profileR * radMod;

      // Subtle lower root sway/skew so inverted monoliths look geologically organic
      const keelSkew = (1.0 - v) * (1.0 - v);
      const px = cosT * curRx + skewX * keelSkew;
      const pz = sinT * curRz + skewZ * keelSkew;

      // Organic micro-terracing and plateau hill undulation
      const plateauNoise =
        (fbm3D(cosT * 2.2 * profileR, 1.5, sinT * 2.2 * profileR, 3, seed + 73) - 0.5) *
        (2.4 + rx * 0.12) *
        smoothstep(0.82, 0.94, v);
      const bottomSpireJag =
        (ridge3D(cosT * 2.5, v * 3.0, sinT * 2.5, 2, seed + 89) - 0.5) *
        height *
        0.08 *
        (1.0 - smoothstep(0.0, 0.35, v));
      const py = y + plateauNoise - bottomSpireJag;

      const idx = iy * ringStride + ix;
      positions[idx * 3] = px;
      positions[idx * 3 + 1] = py;
      positions[idx * 3 + 2] = pz;

      uvs[idx * 2] = u * Math.max(2, Math.round((rx + rz) * 0.11));
      uvs[idx * 2 + 1] = v * Math.max(2, Math.round(height * 0.085));

      // Vertex Colors encode geological masks:
      // R = plateau/moss affinity, G = crevice ambient occlusion, B = subtle rim/vein bioluminescence affinity
      const mossMask = clamp(
        smoothstep(0.77, 0.90, v) + smoothstep(0.58, 0.84, ridge) * 0.22 * smoothstep(0.35, 0.85, v),
        0,
        1
      );
      const ao = clamp(
        0.34 + 0.66 * smoothstep(0.05, 0.84, v) - Math.max(0, -crag) * 0.55 - Math.max(0, -lobe1) * 0.35,
        0.22,
        1.0
      );
      const rimBand = smoothstep(0.78, 0.86, v) * (1.0 - smoothstep(0.88, 0.95, v));
      const bioAffinity = clamp(
        rimBand * 0.85 +
          (1.0 - smoothstep(0.0, 0.22, v)) * 0.55 +
          smoothstep(0.68, 0.94, ridge) * 0.35,
        0,
        1
      );

      colors[idx * 3] = mossMask;
      colors[idx * 3 + 1] = ao;
      colors[idx * 3 + 2] = bioAffinity;
    }
  }

  // Strictly OUTWARD-facing CCW winding: (c - a) x (b - a) = (+Y) x (+theta tangent) = +radial outward!
  const indices: number[] = [];
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * ringStride + ix;
      const b = a + 1;
      const c = a + ringStride;
      const d = c + 1;
      indices.push(a, c, d);
      indices.push(a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculptural natural stone arch span bridging between two points
 * with a flatter mossy upper deck and craggy stalactite-ribbed underside soffit.
 */
function buildNaturalArchGeometry(
  spanHalfWidth: number,
  archBaseY: number,
  archCrownY: number,
  deckThickness: number,
  depthHalf: number,
  seed: number
): THREE.BufferGeometry {
  const segU = 38; // along the arch span (-1 -> +1)
  const segV = 24; // around the cross-section
  const stride = segV + 1;
  const vertCount = (segU + 1) * stride;

  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);

  for (let iu = 0; iu <= segU; iu++) {
    const u = iu / segU; // 0..1 across arch
    const s = u * 2 - 1; // -1..+1
    const archCurve = 1.0 - s * s; // 0 at ends, 1 at keystone center

    const centerX = s * spanHalfWidth;
    // Underside curves steeply into cathedral arch opening; top forms a broad lush plateau bridge!
    const soffitY = archBaseY + archCurve * (archCrownY - archBaseY);
    const topY = archCrownY + deckThickness * (0.72 + 0.28 * Math.cos(s * Math.PI * 0.45));
    const midY = (soffitY + topY) * 0.5;
    const halfH = Math.max(2.6, (topY - soffitY) * 0.5);
    const halfD = depthHalf * (0.78 + 0.28 * (1.0 - archCurve * 0.55));

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const phi = v * Math.PI * 2;
      const cosP = Math.cos(phi); // Z direction
      const sinP = Math.sin(phi); // Y direction (+1 top plateau, -1 underside arch soffit)

      // Flatten top slightly so trees sit naturally on the stone bridge plateau
      let ly = sinP > 0 ? Math.pow(sinP, 0.72) * halfH : -Math.pow(-sinP, 1.15) * halfH;
      let lz = cosP * halfD;

      const n1 = fbm3D(centerX * 0.08 + seed, (midY + ly) * 0.1, lz * 0.09, 4, seed + 19) - 0.5;
      const n2 = ridge3D(centerX * 0.14, (midY + ly) * 0.12, lz * 0.14, 3, seed + 53) - 0.42;

      // Craggy hanging rock teeth, fluted basalt ribs & stratified front cliff faces
      const isUnderside = smoothstep(-0.22, -0.88, sinP);
      const isTop = smoothstep(0.35, 0.85, sinP);
      const strataRidge = Math.sin((midY + ly) * 0.85) * 0.65 * (1.0 - isTop);
      const colFlute = Math.cos(centerX * 0.48 + seed) * 1.15 * Math.abs(cosP);
      ly += n1 * 4.2 * (1.0 - isTop * 0.5) - Math.max(0, n2) * 4.8 * isUnderside;
      lz += (n1 * 3.8 + n2 * 2.6 + strataRidge + colFlute) * (0.65 + 0.35 * Math.abs(cosP));

      const idx = iu * stride + iv;
      positions[idx * 3] = centerX + n1 * 1.8;
      positions[idx * 3 + 1] = midY + ly;
      positions[idx * 3 + 2] = lz;

      uvs[idx * 2] = u * 4.2;
      uvs[idx * 2 + 1] = v * 2.4;

      const moss = clamp(isTop * 0.96 + smoothstep(0.18, 0.58, sinP) * 0.25, 0, 1);
      const ao = clamp(0.34 + 0.64 * (sinP * 0.5 + 0.5) - isUnderside * 0.26, 0.2, 1.0);
      // Bioluminescence concentrated strictly on underside soffit ribs & mossy cliff overhang lip!
      const lipEdge = smoothstep(0.12, 0.42, sinP) * (1.0 - smoothstep(0.48, 0.78, sinP));
      const bio = clamp(isUnderside * 0.68 * smoothstep(-0.1, 0.5, n2) + lipEdge * 0.72, 0, 1);

      colors[idx * 3] = moss;
      colors[idx * 3 + 1] = ao;
      colors[idx * 3 + 2] = bio;
    }
  }

  const indices: number[] = [];
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * stride + iv;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, d, b);
      indices.push(a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a rugged floating satellite boulder hovering near a monolith's magnetic keel */
function buildBoulderGeometry(radius: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.sqrt(x * x + y * y + z * z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;

    const n = fbm3D(nx * 2.1 + seed, ny * 2.4, nz * 2.1, 3, seed + 31);
    const taper = ny < 0 ? 1.0 + ny * 0.42 : 1.04 - ny * 0.12;
    const scale = (0.72 + n * 0.58) * taper;
    pos.setXYZ(i, x * scale, y * scale * 1.35, z * scale);

    col[i * 3] = smoothstep(0.28, 0.72, ny);
    col[i * 3 + 1] = clamp(0.45 + ny * 0.45, 0.25, 1.0);
    col[i * 3 + 2] = smoothstep(-0.2, -0.8, ny) * 0.8 + smoothstep(0.15, 0.5, ny) * 0.5;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Multi-card curved botanical canopy cluster geometry (5 crossed domed frond fans)
 * so every jungle crown looks lush, volumetric, and layered from every camera angle!
 */
function buildCanopyClusterGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const addCurvedCard = (
    rotY: number,
    tiltX: number,
    offsetY: number,
    scaleX: number,
    scaleY: number,
    droop: number
  ) => {
    const base = positions.length / 3;
    const cols = 2;
    const rows = 2;
    const mat = new THREE.Matrix4()
      .makeRotationY(rotY)
      .multiply(new THREE.Matrix4().makeRotationX(tiltX));

    const v = new THREE.Vector3();
    const n = new THREE.Vector3();

    for (let r = 0; r <= rows; r++) {
      const fv = r / rows;
      for (let c = 0; c <= cols; c++) {
        const fu = c / cols;
        const lx = (fu - 0.5) * 2.0 * scaleX;
        const lz = (fv - 0.5) * 2.0 * scaleY;
        const edgeDist = Math.sqrt(lx * lx + lz * lz);
        const ly = offsetY - edgeDist * edgeDist * droop;

        v.set(lx, ly, lz).applyMatrix4(mat);
        positions.push(v.x, v.y, v.z);

        // Soft dome normal biased upward for luscious sunlit canopy shading
        n.set(lx * 0.35, 1.0, lz * 0.35).normalize().applyMatrix4(mat).normalize();
        normals.push(n.x, n.y, n.z);
        uvs.push(fu, fv);
      }
    }

    const stride = cols + 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = base + r * stride + c;
        const b = a + 1;
        const d = a + stride;
        const e = d + 1;
        indices.push(a, d, b, b, d, e);
      }
    }
  };

  // Top domed crown umbrella + 3 angled side-draping frond fans + 1 upright crest
  addCurvedCard(0.0, 0.08, 0.72, 1.15, 1.15, 0.24);
  addCurvedCard(0.55, 0.62, 0.45, 1.05, 0.92, 0.18);
  addCurvedCard(2.65, 0.58, 0.42, 1.05, 0.92, 0.18);
  addCurvedCard(4.72, 0.64, 0.48, 1.02, 0.88, 0.18);
  addCurvedCard(1.42, 1.18, 0.52, 0.86, 0.78, 0.12);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Creates the custom-enhanced basalt/moss cliff PBR material with bioluminescence & Pulse Tide */
function createCliffMaterial(
  textures: ProceduralTextures,
  shared: SharedUniforms
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: textures.cliff.map,
    normalMap: textures.cliff.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: textures.cliff.roughnessMap,
    roughness: 0.92,
    metalness: 0.05,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: textures.cliff.emissiveMap,
    emissiveIntensity: 1.0,
    vertexColors: true,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime;
    shader.uniforms.uNightMix = shared.uNightMix;
    shader.uniforms.uSunsetMix = shared.uSunsetMix;
    shader.uniforms.uBiolumeIntensity = shared.uBiolumeIntensity;
    shader.uniforms.uPulseOrigin = shared.uPulseOrigin;
    shader.uniforms.uPulseRadius = shared.uPulseRadius;
    shader.uniforms.uPulseStrength = shared.uPulseStrength;
    shader.uniforms.uPulseWidth = shared.uPulseWidth;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vWorldPos;
         varying vec3 vWorldNorm;
         varying vec3 vRockMasks;`
      )
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
         vRockMasks = color.rgb;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vec4 wpRock = modelMatrix * vec4(transformed, 1.0);
         vWorldPos = wpRock.xyz;
         vWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         uniform float uNightMix;
         uniform float uSunsetMix;
         uniform float uBiolumeIntensity;
         uniform vec3 uPulseOrigin;
         uniform float uPulseRadius;
         uniform float uPulseStrength;
         uniform float uPulseWidth;
         varying vec3 vWorldPos;
         varying vec3 vWorldNorm;
         varying vec3 vRockMasks;`
      )
      .replace(
        '#include <color_fragment>',
        `// Blend natural cliff basalt with lush emerald-jade plateau turf & crevice AO
         vec3 nW = normalize(vWorldNorm);
         float upSlope = smoothstep(0.32, 0.72, nW.y);
         float mossCover = clamp(vRockMasks.r * 0.75 + upSlope * 0.78, 0.0, 1.0);
         float rockAO = clamp(vRockMasks.g, 0.24, 1.0);

         // Stratified basalt tint variation along world height
         float strataBand = sin(vWorldPos.y * 0.42 + sin(vWorldPos.x * 0.09) * 1.4) * 0.5 + 0.5;
         vec3 basaltTint = mix(vec3(0.40, 0.43, 0.46), vec3(0.66, 0.60, 0.52), strataBand * 0.55);
         // Deeper obsidian-indigo slate tone in Pandora Night so bioluminescent veins pop like jewels!
         basaltTint = mix(basaltTint, vec3(0.16, 0.22, 0.34), uNightMix * 0.72);
         // Underside deep wet slate tint
         float underMask = smoothstep(0.05, -0.58, nW.y);
         basaltTint = mix(basaltTint, vec3(0.20, 0.24, 0.31), underMask * 0.55);

         // Rich emerald-jade tropical plateau moss
         float mossVar = sin(vWorldPos.x * 0.17 + vWorldPos.z * 0.13) * 0.5 + 0.5;
         vec3 mossCol = mix(vec3(0.10, 0.33, 0.17), vec3(0.24, 0.47, 0.20), mossVar);
         mossCol = mix(mossCol, vec3(0.05, 0.18, 0.25), uNightMix * 0.68);

         diffuseColor.rgb *= mix(basaltTint, mossCol * 1.55, mossCover);
         diffuseColor.rgb *= (0.45 + 0.60 * rockAO);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         // Radial synchronized Bioluminescent Pulse Tide wave across the archipelago
         float pDist = length(vWorldPos - uPulseOrigin);
         float pBand = exp(-pow((pDist - uPulseRadius) / max(uPulseWidth, 1.0), 2.0));
         float pTrail = smoothstep(uPulseRadius + 5.0, uPulseRadius - 24.0, pDist) * smoothstep(uPulseRadius - 58.0, uPulseRadius - 10.0, pDist) * 0.24;
         float pulseWave = (pBand + pTrail) * uPulseStrength;

         // Organic macro colony patch mask so bioluminescent moss veins bloom in living natural drifts (not uniform wallpaper!)
         float colony1 = sin(vWorldPos.x * 0.085 + vWorldPos.z * 0.075) * cos(vWorldPos.y * 0.11 - vWorldPos.x * 0.05);
         float colony2 = sin(vWorldPos.y * 0.07 + vWorldPos.z * 0.11 + 1.4);
         float colonyMask = smoothstep(-0.18, 0.65, colony1 * 0.65 + colony2 * 0.45);
         vec3 crispVeins = pow(max(totalEmissiveRadiance, vec3(0.0)), vec3(1.8)) * 1.95 * (0.20 + 0.95 * colonyMask);

         // Gentle organic breathing along overhanging cliff rims & moss seams
         float breathe = 0.78 + 0.22 * sin(uTime * 1.35 + vWorldPos.x * 0.08 + vWorldPos.y * 0.14);
         float rimOnly = smoothstep(0.55, 0.95, vRockMasks.b) * (0.35 + 0.65 * colonyMask);
         float nightGlow = uBiolumeIntensity * breathe;

         // Layered Sapphire (#4ec6ff), Violet-Orchid (#b07cff), & jewel magenta bioluminescent cliff accents
         float colorShift = sin(vWorldPos.x * 0.06 - vWorldPos.z * 0.05 + vWorldPos.y * 0.09) * 0.5 + 0.5;
         vec3 bioTint = mix(vec3(0.20, 0.76, 1.0), vec3(0.70, 0.38, 1.0), colorShift);
         float magAccent = smoothstep(0.72, 0.95, sin(vWorldPos.x * 0.14 + vWorldPos.z * 0.13) * 0.5 + 0.5);
         bioTint = mix(bioTint, vec3(0.95, 0.26, 0.85), magAccent * 0.52);

         vec3 rimGlow = bioTint * rimOnly * (nightGlow * 0.17 + pulseWave * 0.58);
         vec3 veinGlow = crispVeins * (nightGlow * 1.35 + pulseWave * 2.15);

         // Softly compress peak emissive to prevent bloom whiteout while keeping electric jewel vividness
         totalEmissiveRadiance = min(veinGlow + rimGlow, vec3(1.28));

         // Sunset warm molten amber cloud-deck bounce light illuminating true overhanging undersides!
         float underBounce = smoothstep(-0.14, -0.86, normalize(vWorldNorm).y);
         totalEmissiveRadiance += vec3(0.60, 0.21, 0.06) * underBounce * uSunsetMix * 0.42;`
      );
  };

  return mat;
}

/** Creates the lush instanced jungle canopy material with locked island bobbing, wind sway & bioluminescence */
function createCanopyMaterial(
  textures: ProceduralTextures,
  shared: SharedUniforms
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: textures.foliageMap,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: textures.foliageEmissive,
    emissiveIntensity: 1.0,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.74,
    metalness: 0.02,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime;
    shader.uniforms.uNightMix = shared.uNightMix;
    shader.uniforms.uSunsetMix = shared.uSunsetMix;
    shader.uniforms.uBiolumeIntensity = shared.uBiolumeIntensity;
    shader.uniforms.uPulseOrigin = shared.uPulseOrigin;
    shader.uniforms.uPulseRadius = shared.uPulseRadius;
    shader.uniforms.uPulseStrength = shared.uPulseStrength;
    shader.uniforms.uPulseWidth = shared.uPulseWidth;
    shader.uniforms.uSunDir = shared.uSunDir;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         attribute vec3 aBobParams;
         uniform float uTime;
         varying vec3 vCanopyWorldPos;
         varying float vCanopyPhase;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         // Gentle wind rustling on outer leaf tips
         float tipMask = smoothstep(0.1, 0.9, length(position.xz));
         float sway = sin(uTime * 1.65 + aBobParams.z * 3.1 + position.x * 1.4) * 0.11 * tipMask;
         transformed.x += sway;
         transformed.z += cos(uTime * 1.32 + aBobParams.z * 2.3) * 0.09 * tipMask;`
      )
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = vec4( transformed, 1.0 );
         #ifdef USE_INSTANCING
           mvPosition = instanceMatrix * mvPosition;
         #endif
         // Synchronize vertical magnetic-levitation bobbing with parent island!
         float bobY = sin(uTime * aBobParams.y + aBobParams.z) * aBobParams.x;
         mvPosition.y += bobY;
         vec4 worldPosCanopy = modelMatrix * mvPosition;
         vCanopyWorldPos = worldPosCanopy.xyz;
         vCanopyPhase = aBobParams.z;
         mvPosition = viewMatrix * worldPosCanopy;
         gl_Position = projectionMatrix * mvPosition;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         uniform float uNightMix;
         uniform float uSunsetMix;
         uniform float uBiolumeIntensity;
         uniform vec3 uPulseOrigin;
         uniform float uPulseRadius;
         uniform float uPulseStrength;
         uniform float uPulseWidth;
         uniform vec3 uSunDir;
         varying vec3 vCanopyWorldPos;
         varying float vCanopyPhase;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         // Subtle golden-warm sunlit warmth in morning/sunset, enchanted cool jade-teal at night
         float dayW = clamp(1.0 - uNightMix - uSunsetMix, 0.0, 1.0);
         vec3 moodTint = vec3(1.04, 1.08, 0.96) * dayW
                       + vec3(0.56, 0.88, 1.04) * uNightMix
                       + vec3(1.18, 0.82, 0.62) * uSunsetMix;
         diffuseColor.rgb *= moodTint;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float pDist = length(vCanopyWorldPos - uPulseOrigin);
         float pBand = exp(-pow((pDist - uPulseRadius) / max(uPulseWidth, 1.0), 2.0));
         float pulseWave = pBand * uPulseStrength;
         float shimmer = 0.72 + 0.28 * sin(uTime * 1.9 + vCanopyPhase * 2.0 + vCanopyWorldPos.x * 0.12);

         // Subsurface backlit emerald translucency in bright sunlight
         vec3 viewDirC = normalize(cameraPosition - vCanopyWorldPos);
         float backLit = pow(max(dot(-viewDirC, normalize(uSunDir)), 0.0), 3.0);
         vec3 sss = mix(vec3(0.28, 0.52, 0.14), vec3(0.68, 0.32, 0.10), uSunsetMix) * backLit * (1.0 - uNightMix) * 0.28;

         // Bioluminescent night veins + wave surge (restrained, jewel-toned, zero whiteout)
         vec3 pulseTint = mix(vec3(0.22, 0.76, 1.0), vec3(0.70, 0.42, 1.0), 0.5 + 0.5 * sin(vCanopyWorldPos.z * 0.08));
         vec3 bioCanopy = totalEmissiveRadiance * (uBiolumeIntensity * 1.35 * shimmer + pulseWave * 2.1)
                        + pulseTint * pulseWave * 0.34;
         totalEmissiveRadiance = min(bioCanopy, vec3(1.18)) + sss;`
      );
  };

  return mat;
}

/** Creates glowing Pandora alien flower/fern lantern pods nestled along cliff rims */
function createLanternFloraMaterial(shared: SharedUniforms): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c8a8ff'),
    emissive: new THREE.Color('#78c8ff'),
    emissiveIntensity: 1.0,
    roughness: 0.42,
    metalness: 0.05,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime;
    shader.uniforms.uNightMix = shared.uNightMix;
    shader.uniforms.uBiolumeIntensity = shared.uBiolumeIntensity;
    shader.uniforms.uPulseOrigin = shared.uPulseOrigin;
    shader.uniforms.uPulseRadius = shared.uPulseRadius;
    shader.uniforms.uPulseStrength = shared.uPulseStrength;
    shader.uniforms.uPulseWidth = shared.uPulseWidth;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         attribute vec3 aBobParams;
         uniform float uTime;
         varying vec3 vLanternWorldPos;
         varying float vLanternPhase;`
      )
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = vec4( transformed, 1.0 );
         #ifdef USE_INSTANCING
           mvPosition = instanceMatrix * mvPosition;
         #endif
         mvPosition.y += sin(uTime * aBobParams.y + aBobParams.z) * aBobParams.x;
         vec4 wpL = modelMatrix * mvPosition;
         vLanternWorldPos = wpL.xyz;
         vLanternPhase = aBobParams.z;
         mvPosition = viewMatrix * wpL;
         gl_Position = projectionMatrix * mvPosition;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         uniform float uNightMix;
         uniform float uBiolumeIntensity;
         uniform vec3 uPulseOrigin;
         uniform float uPulseRadius;
         uniform float uPulseStrength;
         uniform float uPulseWidth;
         varying vec3 vLanternWorldPos;
         varying float vLanternPhase;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `float pDist = length(vLanternWorldPos - uPulseOrigin);
         float pBand = exp(-pow((pDist - uPulseRadius) / max(uPulseWidth, 1.0), 2.0));
         float pulseWave = pBand * uPulseStrength;
         float throb = 0.72 + 0.28 * sin(uTime * 2.2 + vLanternPhase * 4.7);
         float hueMix = 0.5 + 0.5 * sin(vLanternPhase * 7.3 + vLanternWorldPos.x * 0.14);
         // Layered Pandora sapphire (#4ec6ff), violet-orchid (#b07cff), & exotic rose-magenta accents
         vec3 bioCol = mix(vec3(0.30, 0.78, 1.0), vec3(0.76, 0.44, 1.0), hueMix);
         float magSpot = smoothstep(0.78, 0.98, sin(vLanternPhase * 13.0) * 0.5 + 0.5);
         bioCol = mix(bioCol, vec3(0.95, 0.38, 0.88), magSpot * 0.65);
         float strength = min(1.55, 0.14 + uBiolumeIntensity * 1.35 * throb + pulseWave * 1.85);
         totalEmissiveRadiance = bioCol * strength;`
      );
  };

  return mat;
}

/** Creates gnarled tree trunk material locked to parent island bobbing */
function createTrunkMaterial(shared: SharedUniforms): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3b3228'),
    roughness: 0.92,
    metalness: 0.02,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         attribute vec3 aBobParams;
         uniform float uTime;`
      )
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = vec4( transformed, 1.0 );
         #ifdef USE_INSTANCING
           mvPosition = instanceMatrix * mvPosition;
         #endif
         mvPosition.y += sin(uTime * aBobParams.y + aBobParams.z) * aBobParams.x;
         mvPosition = modelViewMatrix * mvPosition;
         gl_Position = projectionMatrix * mvPosition;`
      );
  };

  return mat;
}

export function createTerrainSystem(
  textures: ProceduralTextures,
  shared: SharedUniforms
): TerrainSystem {
  const group = new THREE.Group();
  group.name = 'FloatingArchipelago';

  const cliffMat = createCliffMaterial(textures, shared);
  const canopyMat = createCanopyMaterial(textures, shared);
  const lanternMat = createLanternFloraMaterial(shared);
  const trunkMat = createTrunkMaterial(shared);

  const islands = new Map<string, IslandRuntime>();
  const foliagePlacements: FoliagePlacement[] = [];
  const trunkPlacements: TrunkPlacement[] = [];

  const canopyPalette = [
    new THREE.Color('#1f5e35'), // deep emerald
    new THREE.Color('#277242'), // rich jade
    new THREE.Color('#368443'), // tropical verdant
    new THREE.Color('#1b4e34'), // shadowed rainforest teal-green
    new THREE.Color('#4a8d3c'), // sunlit canopy chartreuse-olive
    new THREE.Color('#2b6b4b'), // misty pine-jade
  ];

  for (const spec of ISLAND_SPECS) {
    const islandGroup = new THREE.Group();
    islandGroup.name = `Island_${spec.id}`;
    islandGroup.position.set(spec.position[0], spec.position[1], spec.position[2]);

    const rng = mulberry32(spec.seed * 313 + 7);
    const castShadows = spec.tier !== 'distant';
    const receiveShadows = spec.tier !== 'distant';

    if (spec.isHeroArch) {
      // === HERO COLOSSAL ARCH-MOUNTAIN ("HALLELUJAH SOVEREIGN") ===
      // Left monumental cliff buttress pillar (leans slightly inward toward arch)
      const leftLegGeo = buildMonolithGeometry(14.5, 13.5, 58, 22.5, spec.seed + 11, 56, 36);
      const leftLeg = new THREE.Mesh(leftLegGeo, cliffMat);
      leftLeg.position.set(-16.5, 0, -0.8);
      leftLeg.rotation.z = -0.07;
      leftLeg.castShadow = true;
      leftLeg.receiveShadow = true;
      islandGroup.add(leftLeg);

      // Right monumental cliff buttress pillar
      const rightLegGeo = buildMonolithGeometry(15.2, 13.8, 60, 23.0, spec.seed + 29, 56, 36);
      const rightLeg = new THREE.Mesh(rightLegGeo, cliffMat);
      rightLeg.position.set(16.2, 0.5, 0.5);
      rightLeg.rotation.z = 0.065;
      rightLeg.castShadow = true;
      rightLeg.receiveShadow = true;
      islandGroup.add(rightLeg);

      // Sweeping colossal natural stone arch bridge spanning smoothly across both legs!
      // Leaves a clean monumental portal at x ∈ [-10, +10], y ∈ [0, +16.5] (world y: 12..28.5)!
      const archGeo = buildNaturalArchGeometry(25.5, 9.5, 16.5, 8.8, 12.6, spec.seed + 77);
      const archMesh = new THREE.Mesh(archGeo, cliffMat);
      archMesh.position.set(0, 0, 0);
      archMesh.castShadow = true;
      archMesh.receiveShadow = true;
      islandGroup.add(archMesh);

      // Secondary dramatic protruding lookout spur on the front-left shoulder
      const spurGeo = buildMonolithGeometry(9.0, 7.8, 24, 15.0, spec.seed + 91, 32, 20);
      const spur = new THREE.Mesh(spurGeo, cliffMat);
      spur.position.set(-24.5, 3.0, 5.2);
      spur.castShadow = true;
      spur.receiveShadow = true;
      islandGroup.add(spur);

      // Populate dense lush emerald jungle canopy across the entire wide arch plateau!
      const heroCanopyCount = 310;
      for (let i = 0; i < heroCanopyCount; i++) {
        const u = (rng() - 0.5) * 2.0; // -1..1 along X
        const v = (rng() - 0.5) * 2.0; // -1..1 along Z
        const radial = Math.sqrt(u * u * 0.85 + v * v * 1.15);
        if (radial > 1.02) continue;

        const lx = u * 27.5;
        const lz = v * 12.2;
        const dome = Math.cos(clamp(radial, 0, 1) * Math.PI * 0.5) * 3.8;
        const bridgeCrown = 22.8 + dome + (rng() - 0.5) * 2.0;
        const s = (2.2 + rng() * 3.4) * (1.15 - radial * 0.35);

        foliagePlacements.push({
          pos: new THREE.Vector3(
            spec.position[0] + lx,
            spec.position[1] + bridgeCrown,
            spec.position[2] + lz
          ),
          scale: new THREE.Vector3(s * (0.9 + rng() * 0.35), s * (0.8 + rng() * 0.45), s * (0.9 + rng() * 0.35)),
          rotY: rng() * Math.PI * 2,
          tiltX: (rng() - 0.5) * 0.32,
          tiltZ: (rng() - 0.5) * 0.32,
          color: canopyPalette[Math.floor(rng() * canopyPalette.length)].clone(),
          bobParams: [spec.bobAmp, spec.bobSpeed, spec.bobPhase],
          isLantern: rng() > 0.88 && radial > 0.52,
        });

        // Gnarled ancient cliff-edge tree trunks & giant Spirit-Tree crown at arch keystone!
        if (i < 26 && radial < 0.86) {
          trunkPlacements.push({
            pos: new THREE.Vector3(
              spec.position[0] + lx,
              spec.position[1] + bridgeCrown - 1.2,
              spec.position[2] + lz
            ),
            scale: new THREE.Vector3(0.55 + rng() * 0.5, 2.8 + rng() * 3.2, 0.55 + rng() * 0.5),
            rotY: rng() * Math.PI * 2,
            tiltX: (rng() - 0.5) * 0.35,
            tiltZ: (rng() - 0.5) * 0.35,
            bobParams: [spec.bobAmp, spec.bobSpeed, spec.bobPhase],
          });
        }
      }

      // Add clinging moss & fern tufts on the outer ledges of both arch pillars
      for (let i = 0; i < 65; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const ang = rng() * Math.PI * 2;
        const ledgeH = 4.0 + rng() * 16.0;
        const rOff = 10.5 + (ledgeH / 22.0) * 5.2;
        const lx = side * 16.4 + Math.cos(ang) * rOff;
        const lz = Math.sin(ang) * (rOff * 0.82);
        // Keep the central arch opening clean and unobstructed!
        if (Math.abs(lx) < 10.2 && ledgeH < 17.5) continue;

        const s = 1.4 + rng() * 2.1;
        foliagePlacements.push({
          pos: new THREE.Vector3(
            spec.position[0] + lx,
            spec.position[1] + ledgeH,
            spec.position[2] + lz
          ),
          scale: new THREE.Vector3(s, s * 0.85, s),
          rotY: rng() * Math.PI * 2,
          tiltX: (rng() - 0.5) * 0.5,
          tiltZ: (rng() - 0.5) * 0.5,
          color: canopyPalette[Math.floor(rng() * canopyPalette.length)].clone(),
          bobParams: [spec.bobAmp, spec.bobSpeed, spec.bobPhase],
          isLantern: rng() > 0.78,
        });
      }
    } else {
      // === STANDARD SCULPTED FLOATING MONOLITH ===
      const rSegs = spec.tier === 'distant' ? 28 : 48;
      const hSegs = spec.tier === 'distant' ? 20 : 32;
      const geo = buildMonolithGeometry(
        spec.radiusX,
        spec.radiusZ,
        spec.height,
        spec.plateauHeight,
        spec.seed,
        rSegs,
        hSegs
      );
      const mesh = new THREE.Mesh(geo, cliffMat);
      mesh.castShadow = castShadows;
      mesh.receiveShadow = receiveShadows;
      islandGroup.add(mesh);

      // Extra cantilevered stone arch spur on Western Citadel for extra iconic silhouette!
      if (spec.id === 'hero-west') {
        const miniArchGeo = buildNaturalArchGeometry(11.5, 2.5, 7.5, 4.2, 5.2, spec.seed + 55);
        const miniArch = new THREE.Mesh(miniArchGeo, cliffMat);
        miniArch.position.set(14.0, 2.5, 4.5);
        miniArch.rotation.y = -0.35;
        miniArch.castShadow = true;
        miniArch.receiveShadow = true;
        islandGroup.add(miniArch);
      }

      // Populate lush emerald jungle canopy across top plateau & cliff ledges
      const areaFactor = (spec.radiusX * spec.radiusZ) / 220;
      const baseCount = spec.tier === 'distant' ? 38 : spec.tier === 'mid' ? 88 : 135;
      const tuftCount = Math.round(baseCount * clamp(areaFactor, 0.55, 2.0) * spec.canopyDensity);

      for (let i = 0; i < tuftCount; i++) {
        const isLedge = i > tuftCount * 0.8 && spec.tier !== 'distant';
        const ang = rng() * Math.PI * 2;
        if (isLedge) {
          const hFrac = 0.48 + rng() * 0.4;
          const rScale = 0.65 + hFrac * 0.38;
          const lx = Math.cos(ang) * spec.radiusX * rScale;
          const lz = Math.sin(ang) * spec.radiusZ * rScale;
          const ly = spec.plateauHeight - spec.height * (1.0 - hFrac);
          const s = (1.3 + rng() * 2.0) * (spec.radiusX / 15);
          foliagePlacements.push({
            pos: new THREE.Vector3(
              spec.position[0] + lx,
              spec.position[1] + ly,
              spec.position[2] + lz
            ),
            scale: new THREE.Vector3(s, s * 0.8, s),
            rotY: rng() * Math.PI * 2,
            tiltX: (rng() - 0.5) * 0.45,
            tiltZ: (rng() - 0.5) * 0.45,
            color: canopyPalette[Math.floor(rng() * canopyPalette.length)].clone(),
            bobParams: [spec.bobAmp, spec.bobSpeed, spec.bobPhase],
            isLantern: spec.hasLanternFlora && rng() > 0.78,
          });
        } else {
          const rad = Math.pow(rng(), 0.58) * 0.96;
          const lx = Math.cos(ang) * spec.radiusX * rad;
          const lz = Math.sin(ang) * spec.radiusZ * rad;
          const dome = Math.cos(rad * Math.PI * 0.5) * (2.6 + spec.height * 0.032);
          const ly = spec.plateauHeight - 1.4 + dome + (rng() - 0.5) * 1.4;
          const s = (1.9 + rng() * 3.1) * clamp(spec.radiusX / 16, 0.75, 1.55) * (1.12 - rad * 0.34);

          foliagePlacements.push({
            pos: new THREE.Vector3(
              spec.position[0] + lx,
              spec.position[1] + ly,
              spec.position[2] + lz
            ),
            scale: new THREE.Vector3(s * (0.9 + rng() * 0.3), s * (0.8 + rng() * 0.4), s * (0.9 + rng() * 0.3)),
            rotY: rng() * Math.PI * 2,
            tiltX: (rng() - 0.5) * 0.28,
            tiltZ: (rng() - 0.5) * 0.28,
            color: canopyPalette[Math.floor(rng() * canopyPalette.length)].clone(),
            bobParams: [spec.bobAmp, spec.bobSpeed, spec.bobPhase],
            isLantern: spec.hasLanternFlora && rng() > 0.88 && rad > 0.48,
          });

          if (spec.tier !== 'distant' && i < 11 && rad < 0.82) {
            trunkPlacements.push({
              pos: new THREE.Vector3(
                spec.position[0] + lx,
                spec.position[1] + ly - 1.2,
                spec.position[2] + lz
              ),
              scale: new THREE.Vector3(0.45 + rng() * 0.4, 2.2 + rng() * 2.6, 0.45 + rng() * 0.4),
              rotY: rng() * Math.PI * 2,
              tiltX: (rng() - 0.5) * 0.32,
              tiltZ: (rng() - 0.5) * 0.32,
              bobParams: [spec.bobAmp, spec.bobSpeed, spec.bobPhase],
            });
          }
        }
      }
    }

    // Orbiting magnetic-flux satellite rock shards hovering around lower tapered keel
    for (let sIdx = 0; sIdx < spec.satelliteCount; sIdx++) {
      const ang = (sIdx / Math.max(1, spec.satelliteCount)) * Math.PI * 2 + rng() * 0.7;
      const dist = (spec.radiusX * 0.65 + 4.5 + rng() * 8.5);
      const bx = Math.cos(ang) * dist;
      const bz = Math.sin(ang) * (dist * 0.82);
      const by = spec.plateauHeight - spec.height * (0.55 + rng() * 0.42);
      const bRad = 1.4 + rng() * 2.5;
      const bGeo = buildBoulderGeometry(bRad, spec.seed * 17 + sIdx * 31);
      const bMesh = new THREE.Mesh(bGeo, cliffMat);
      bMesh.position.set(bx, by, bz);
      bMesh.rotation.set(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5);
      bMesh.castShadow = castShadows;
      bMesh.receiveShadow = receiveShadows;
      islandGroup.add(bMesh);
    }

    group.add(islandGroup);
    islands.set(spec.id, {
      spec,
      group: islandGroup,
      baseY: spec.position[1],
      currentBobY: 0,
    });
  }

  // === BUILD SINGLE-DRAW-CALL INSTANCED EMERALD JUNGLE CANOPY ===
  const canopyGeo = buildCanopyClusterGeometry();
  const canopyCount = foliagePlacements.length;
  const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, canopyCount);
  canopyInst.name = 'JungleCanopyInstanced';
  canopyInst.castShadow = true;
  canopyInst.receiveShadow = true;
  canopyInst.frustumCulled = false;

  const canopyBobArray = new Float32Array(canopyCount * 3);
  const dummy = new THREE.Object3D();

  const lanternPlacements: FoliagePlacement[] = [];
  for (let i = 0; i < canopyCount; i++) {
    const p = foliagePlacements[i];
    dummy.position.copy(p.pos);
    dummy.rotation.set(p.tiltX, p.rotY, p.tiltZ);
    dummy.scale.copy(p.scale);
    dummy.updateMatrix();
    canopyInst.setMatrixAt(i, dummy.matrix);
    canopyInst.setColorAt(i, p.color);

    canopyBobArray[i * 3] = p.bobParams[0];
    canopyBobArray[i * 3 + 1] = p.bobParams[1];
    canopyBobArray[i * 3 + 2] = p.bobParams[2];

    if (p.isLantern) {
      lanternPlacements.push(p);
    }
  }
  canopyGeo.setAttribute('aBobParams', new THREE.InstancedBufferAttribute(canopyBobArray, 3));
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  group.add(canopyInst);

  // === BUILD INSTANCED PANDORA BIOLUMINESCENT LANTERN FLORA PODS ===
  if (lanternPlacements.length > 0) {
    const lanternGeo = new THREE.IcosahedronGeometry(0.68, 1);
    // Flatten slightly into glowing mushroom/umbrella lantern blossom
    lanternGeo.scale(1.25, 0.72, 1.25);
    const lCount = lanternPlacements.length;
    const lanternInst = new THREE.InstancedMesh(lanternGeo, lanternMat, lCount);
    lanternInst.name = 'BiolumeLanternFlora';
    lanternInst.frustumCulled = false;

    const lBobArray = new Float32Array(lCount * 3);
    for (let i = 0; i < lCount; i++) {
      const p = lanternPlacements[i];
      dummy.position.set(p.pos.x, p.pos.y + 0.65, p.pos.z);
      dummy.rotation.set(p.tiltX, p.rotY, p.tiltZ);
      const ls = clamp(p.scale.x * 0.34, 0.55, 1.35);
      dummy.scale.set(ls, ls, ls);
      dummy.updateMatrix();
      lanternInst.setMatrixAt(i, dummy.matrix);
      lBobArray[i * 3] = p.bobParams[0];
      lBobArray[i * 3 + 1] = p.bobParams[1];
      lBobArray[i * 3 + 2] = p.bobParams[2];
    }
    lanternGeo.setAttribute('aBobParams', new THREE.InstancedBufferAttribute(lBobArray, 3));
    lanternInst.instanceMatrix.needsUpdate = true;
    group.add(lanternInst);
  }

  // === BUILD INSTANCED GNARLED CLIFF TREE TRUNKS ===
  if (trunkPlacements.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.72, 1.0, 6, 3);
    trunkGeo.translate(0, 0.5, 0);
    const tCount = trunkPlacements.length;
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, tCount);
    trunkInst.name = 'CliffTreeTrunks';
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;
    trunkInst.frustumCulled = false;

    const tBobArray = new Float32Array(tCount * 3);
    for (let i = 0; i < tCount; i++) {
      const p = trunkPlacements[i];
      dummy.position.copy(p.pos);
      dummy.rotation.set(p.tiltX, p.rotY, p.tiltZ);
      dummy.scale.copy(p.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      tBobArray[i * 3] = p.bobParams[0];
      tBobArray[i * 3 + 1] = p.bobParams[1];
      tBobArray[i * 3 + 2] = p.bobParams[2];
    }
    trunkGeo.setAttribute('aBobParams', new THREE.InstancedBufferAttribute(tBobArray, 3));
    trunkInst.instanceMatrix.needsUpdate = true;
    group.add(trunkInst);
  }

  const update = (time: number) => {
    for (const runtime of islands.values()) {
      const bobY =
        Math.sin(time * runtime.spec.bobSpeed + runtime.spec.bobPhase) * runtime.spec.bobAmp;
      runtime.currentBobY = bobY;
      runtime.group.position.y = runtime.baseY + bobY;
    }
  };

  const getIslandOffsetY = (islandId: string): number => {
    return islands.get(islandId)?.currentBobY ?? 0;
  };

  return {
    group,
    islands,
    canopyInstanceCount: canopyCount,
    update,
    getIslandOffsetY,
  };
}
