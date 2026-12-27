import * as THREE from 'three';
import { ISLAND_SPECS, VINE_BRIDGE_SPECS } from './layout';
import { mulberry32 } from './noise';
import { ProceduralTextures } from './textures';
import { SharedUniforms } from './types';

export interface VineSystem {
  group: THREE.Group;
  vineCount: number;
}

/**
 * Generates merged catenary suspension vine bridges AND deep dangling cliff drapery vines
 * in a single efficient draw call with custom vertex wind sway, parent-island bobbing sync,
 * and Pandora Night + Pulse Tide bioluminescence!
 */
export function createVineSystem(
  textures: ProceduralTextures,
  shared: SharedUniforms
): VineSystem {
  const group = new THREE.Group();
  group.name = 'HangingVines';

  const islandMap = new Map(ISLAND_SPECS.map((s) => [s.id, s]));

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  // Per-vertex custom attributes:
  // aSwayData: (swayAmp, swayPhase, verticalT, unused)
  // aBobA: (amp, speed, phase) of anchor A
  // aBobB: (amp, speed, phase) of anchor B (weighted by verticalT!)
  const swayData: number[] = [];
  const bobA: number[] = [];
  const bobB: number[] = [];

  let totalVines = 0;

  const appendTubeCurve = (
    points: THREE.Vector3[],
    radiusStart: number,
    radiusEnd: number,
    radialSegs: number,
    swayAmp: number,
    swayPhase: number,
    isBridge: boolean,
    anchorBobA: [number, number, number],
    anchorBobB: [number, number, number]
  ) => {
    const curve = new THREE.CatmullRomCurve3(points);
    const tubularSegs = Math.max(12, Math.min(34, points.length * 3));
    const frames = curve.computeFrenetFrames(tubularSegs, false);

    const baseIndex = positions.length / 3;
    const ringStride = radialSegs + 1;
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();

    for (let i = 0; i <= tubularSegs; i++) {
      const t = i / tubularSegs;
      curve.getPointAt(t, p);
      const N = frames.normals[i];
      const B = frames.binormals[i];
      const r = radiusStart + (radiusEnd - radiusStart) * t;

      // For bridges, sway peaks at midpoint (sin(pi*t)) and is 0 at both anchors.
      // For dangling vines, sway grows cleanly from 0 at top cliff root to max at hanging tip (t^1.4).
      const weight = isBridge ? Math.sin(t * Math.PI) : Math.pow(t, 1.45);
      const bobBlend = isBridge ? t : 0.0;

      for (let j = 0; j <= radialSegs; j++) {
        const u = j / radialSegs;
        const phi = u * Math.PI * 2;
        const cosP = Math.cos(phi);
        const sinP = Math.sin(phi);

        n.set(
          cosP * N.x + sinP * B.x,
          cosP * N.y + sinP * B.y,
          cosP * N.z + sinP * B.z
        ).normalize();

        positions.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
        normals.push(n.x, n.y, n.z);
        uvs.push(u, t * (isBridge ? 6.0 : 4.0));

        swayData.push(swayAmp * weight, swayPhase, bobBlend, t);
        bobA.push(anchorBobA[0], anchorBobA[1], anchorBobA[2]);
        bobB.push(anchorBobB[0], anchorBobB[1], anchorBobB[2]);
      }
    }

    // Strictly OUTWARD-facing CCW winding around Frenet normal/binormal ring
    for (let i = 0; i < tubularSegs; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = baseIndex + i * ringStride + j;
        const b = a + 1;
        const c = a + ringStride;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
    totalVines++;
  };

  const rng = mulberry32(55129);

  // 1. Catenary Suspension Vine Bridges spanning between floating peaks
  for (const bridge of VINE_BRIDGE_SPECS) {
    const fromI = islandMap.get(bridge.fromIslandId);
    const toI = islandMap.get(bridge.toIslandId);
    if (!fromI || !toI) continue;

    const start = new THREE.Vector3(
      fromI.position[0] + bridge.fromLocal[0],
      fromI.position[1] + bridge.fromLocal[1],
      fromI.position[2] + bridge.fromLocal[2]
    );
    const end = new THREE.Vector3(
      toI.position[0] + bridge.toLocal[0],
      toI.position[1] + bridge.toLocal[1],
      toI.position[2] + bridge.toLocal[2]
    );

    const anchorA: [number, number, number] = [fromI.bobAmp, fromI.bobSpeed, fromI.bobPhase];
    const anchorB: [number, number, number] = [toI.bobAmp, toI.bobSpeed, toI.bobPhase];

    for (let s = 0; s < bridge.strandCount; s++) {
      const spreadOffset = (s - (bridge.strandCount - 1) * 0.5) * 1.35;
      const extraSag = bridge.sag * (0.85 + s * 0.22 + (rng() - 0.5) * 0.15);
      const pts: THREE.Vector3[] = [];
      const steps = 9;
      for (let k = 0; k <= steps; k++) {
        const f = k / steps;
        const pt = new THREE.Vector3().lerpVectors(start, end, f);
        // Parabolic catenary droop
        const sagFactor = 4 * f * (1 - f);
        pt.y -= extraSag * sagFactor;
        // Organic helical braid offset between companion strands
        const braidAngle = f * Math.PI * 3.0 + s * 2.1;
        pt.x += Math.cos(braidAngle) * spreadOffset * sagFactor * 0.7;
        pt.z += Math.sin(braidAngle) * spreadOffset * sagFactor * 0.7;
        pts.push(pt);
      }

      const rad = bridge.thickness * (s === 0 ? 1.0 : 0.64);
      appendTubeCurve(
        pts,
        rad,
        rad * 0.92,
        6,
        1.1 + rng() * 0.85,
        rng() * Math.PI * 2,
        true,
        anchorA,
        anchorB
      );
    }
  }

  // 2. Deep Dangling Jungle Vines hanging off cliff overhangs & Hero Arch soffit into the mist
  for (const island of ISLAND_SPECS) {
    if (island.tier === 'distant') continue;

    const hangCount = island.isHeroArch ? 28 : island.tier === 'hero' ? 14 : 7;
    const anchorBob: [number, number, number] = [island.bobAmp, island.bobSpeed, island.bobPhase];

    for (let i = 0; i < hangCount; i++) {
      let ax: number;
      let ay: number;
      let az: number;
      let vineLen: number;

      if (island.isHeroArch && i < 12) {
        // Curtain of lush dangling vines framing the monumental Hero Stone Arch soffit!
        const frac = i / 11;
        const s = frac * 2 - 1; // -1..+1 across arch span
        // Keep exact middle open for soaring winged flock; cluster thicker toward left/right arch ribs
        const archX = s * 17.5 + (rng() - 0.5) * 2.5;
        const soffitY = 9.5 + (1 - clamp01(Math.abs(archX) / 22)) * 6.5;
        ax = island.position[0] + archX;
        ay = island.position[1] + soffitY + 1.0;
        az = island.position[2] + (rng() - 0.5) * 14.5;
        vineLen = 11 + rng() * 20;
      } else {
        const ang = rng() * Math.PI * 2;
        const rimScale = 0.86 + rng() * 0.24;
        ax = island.position[0] + Math.cos(ang) * island.radiusX * rimScale;
        az = island.position[2] + Math.sin(ang) * island.radiusZ * rimScale;
        ay = island.position[1] + island.plateauHeight - 2.5 - rng() * 6.0;
        vineLen = 16 + rng() * 28;
      }

      const pts: THREE.Vector3[] = [];
      const steps = 6;
      const driftX = (rng() - 0.5) * 2.6;
      const driftZ = (rng() - 0.5) * 2.6;
      for (let k = 0; k <= steps; k++) {
        const f = k / steps;
        pts.push(
          new THREE.Vector3(
            ax + driftX * f + Math.sin(f * Math.PI * 2.2 + i) * 0.75 * f,
            ay - vineLen * f,
            az + driftZ * f + Math.cos(f * Math.PI * 1.9 + i) * 0.75 * f
          )
        );
      }

      const topR = 0.24 + rng() * 0.2;
      appendTubeCurve(
        pts,
        topR,
        0.045,
        5,
        1.5 + rng() * 1.6,
        rng() * Math.PI * 2,
        false,
        anchorBob,
        anchorBob
      );
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aSwayData', new THREE.Float32BufferAttribute(swayData, 4));
  geo.setAttribute('aBobA', new THREE.Float32BufferAttribute(bobA, 3));
  geo.setAttribute('aBobB', new THREE.Float32BufferAttribute(bobB, 3));
  geo.setIndex(indices);

  const mat = new THREE.MeshStandardMaterial({
    map: textures.vine.map,
    normalMap: textures.vine.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: textures.vine.roughnessMap,
    roughness: 0.85,
    metalness: 0.04,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: textures.vine.emissiveMap,
    emissiveIntensity: 1.0,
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
         attribute vec4 aSwayData;
         attribute vec3 aBobA;
         attribute vec3 aBobB;
         uniform float uTime;
         varying vec3 vVineWorldPos;
         varying float vVineT;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float bobYa = sin(uTime * aBobA.y + aBobA.z) * aBobA.x;
         float bobYb = sin(uTime * aBobB.y + aBobB.z) * aBobB.x;
         transformed.y += mix(bobYa, bobYb, aSwayData.z);

         // High-altitude wind current sway along catenary vines & hanging roots
         float wWave = sin(uTime * 1.15 + aSwayData.y + transformed.y * 0.075);
         float wCross = cos(uTime * 0.88 + aSwayData.y * 1.3 + transformed.x * 0.05);
         transformed.x += wWave * aSwayData.x;
         transformed.z += wCross * aSwayData.x * 0.72;
         vVineT = aSwayData.w;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vVineWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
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
         varying vec3 vVineWorldPos;
         varying float vVineT;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float pDist = length(vVineWorldPos - uPulseOrigin);
         float pBand = exp(-pow((pDist - uPulseRadius) / max(uPulseWidth, 1.0), 2.0)) * uPulseStrength;

         // Traveling bio-nerve impulses flowing gently along hanging Pandora vines at night (crisp sapphire/violet, zero blowout!)
         float nervePulse = pow(sin(vVineT * 10.0 - uTime * 2.2 + vVineWorldPos.x * 0.1) * 0.5 + 0.5, 4.0);
         float bioMix = 0.5 + 0.5 * sin(vVineWorldPos.x * 0.07 + vVineWorldPos.z * 0.08);
         vec3 bioCol = mix(vec3(0.20, 0.76, 1.0), vec3(0.72, 0.42, 1.0), bioMix);

         float nightBase = uBiolumeIntensity * (0.45 + 0.95 * nervePulse);
         vec3 vineGlow = totalEmissiveRadiance * (nightBase * 1.25 + pBand * 2.2)
                       + bioCol * (nightBase * 0.18 + pBand * 0.65);
         totalEmissiveRadiance = min(vineGlow, vec3(1.25));`
      );
  };

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'JungleVinesMerged';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  group.add(mesh);

  return { group, vineCount: totalVines };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}
