import * as THREE from 'three';
import { PalaceTextureLibrary } from '../textures';

export interface ArmillaryBuildResult {
  group: THREE.Group;
  update: (simTime: number, resonance: number, moodNightFactor: number, moodInkFactor: number) => void;
  computeMinClearance: (obstacleBoxes: THREE.Box3[]) => number;
}

interface RingConfig {
  name: string;
  radius: number;
  bandHeight: number;
  thickness: number;
  baseTiltX: number;
  baseTiltZ: number;
  alignedTiltX: number;
  alignedTiltZ: number;
  spinSpeed: number;
  precessSpeed: number;
  precessAmp: number;
  orbSpecs: Array<{ angle: number; color: string; size: number; radialOffset: number }>;
}

/**
 * Builds a clean rectangular-section circular ring band with proper UVs on
 * outer cylindrical face, inner cylindrical face, and top/bottom beveled rims
 * so the etched 28-mansion constellation chart reads crisply from every angle.
 */
function createProfiledRingBand(
  radius: number,
  bandHeight: number,
  thickness: number,
  radialSegs = 128,
  uvRepeat = 8
): THREE.BufferGeometry {
  const rOut = radius + thickness * 0.5;
  const rIn = radius - thickness * 0.5;
  const hh = bandHeight * 0.5;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pushStrip = (
    r0: number,
    y0: number,
    r1: number,
    y1: number,
    ny0: number,
    nr0: number,
    v0: number,
    v1: number
  ) => {
    const startIdx = positions.length / 3;
    for (let i = 0; i <= radialSegs; i++) {
      const frac = i / radialSegs;
      const a = frac * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const u = frac * uvRepeat;

      positions.push(ca * r0, y0, sa * r0);
      normals.push(ca * nr0, ny0, sa * nr0);
      uvs.push(u, v0);

      positions.push(ca * r1, y1, sa * r1);
      normals.push(ca * nr0, ny0, sa * nr0);
      uvs.push(u, v1);
    }

    for (let i = 0; i < radialSegs; i++) {
      const a = startIdx + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  };

  // Outer etched band face
  pushStrip(rOut, -hh, rOut, hh, 0, 1, 0, 1);
  // Inner etched band face (flipped winding via order)
  pushStrip(rIn, hh, rIn, -hh, 0, -1, 1, 0);
  // Top rim
  pushStrip(rOut, hh, rIn, hh, 1, 0, 0.05, 0.14);
  // Bottom rim
  pushStrip(rIn, -hh, rOut, -hh, -1, 0, 0.86, 0.95);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function buildCelestialArmillary(textures: PalaceTextureLibrary): ArmillaryBuildResult {
  const group = new THREE.Group();
  group.name = 'CelestialArmillaryRings';
  // Centered high above the Grand Celestial Hall so all 3 titanic rings crown the palace with wide clearance
  group.position.set(0, 38.0, -3.0);

  const deg = THREE.MathUtils.degToRad;

  const ringConfigs: RingConfig[] = [
    {
      name: 'InnerEquatorialRing',
      radius: 66.5,
      bandHeight: 2.55,
      thickness: 0.98,
      baseTiltX: deg(-13),
      baseTiltZ: deg(8),
      alignedTiltX: deg(-17),
      alignedTiltZ: deg(0),
      spinSpeed: 0.075,
      precessSpeed: 0.12,
      precessAmp: deg(1.8),
      orbSpecs: [
        { angle: 0.4, color: '#ffe188', size: 1.6, radialOffset: 0 },
        { angle: Math.PI + 0.4, color: '#ffbd58', size: 1.3, radialOffset: 0 },
      ],
    },
    {
      name: 'MiddleEclipticRing',
      radius: 76.0,
      bandHeight: 2.9,
      thickness: 1.1,
      baseTiltX: deg(-19),
      baseTiltZ: deg(-11),
      alignedTiltX: deg(-23),
      alignedTiltZ: deg(0),
      spinSpeed: -0.052,
      precessSpeed: 0.09,
      precessAmp: deg(2.0),
      orbSpecs: [
        { angle: 1.2, color: '#9cd2ff', size: 1.75, radialOffset: 0 },
        { angle: 3.4, color: '#ffd26b', size: 1.4, radialOffset: 0 },
        { angle: 5.2, color: '#ff9c54', size: 1.25, radialOffset: 0 },
      ],
    },
    {
      name: 'OuterHuntianMeridianRing',
      radius: 86.0,
      bandHeight: 3.3,
      thickness: 1.22,
      baseTiltX: deg(-25),
      baseTiltZ: deg(13),
      alignedTiltX: deg(-30),
      alignedTiltZ: deg(0),
      spinSpeed: 0.036,
      precessSpeed: 0.07,
      precessAmp: deg(1.8),
      orbSpecs: [
        { angle: 0.9, color: '#ffd97a', size: 2.0, radialOffset: 0 },
        { angle: 2.8, color: '#7cc4ff', size: 1.55, radialOffset: 0 },
        { angle: 4.9, color: '#ffb85c', size: 1.5, radialOffset: 0 },
      ],
    },
  ];

  // Shared patinated gilded bronze band material with luminous constellation emissive map
  const ringBandMat = new THREE.MeshStandardMaterial({
    map: textures.armillaryBronze.map,
    normalMap: textures.armillaryBronze.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: textures.armillaryBronze.roughnessMap,
    roughness: 0.34,
    metalness: 0.84,
    emissive: new THREE.Color('#ffbd4a'),
    emissiveMap: textures.armillaryBronze.emissiveMap,
    emissiveIntensity: 0.9,
  });

  const goldRailMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f0c256'),
    roughness: 0.24,
    metalness: 0.9,
    emissive: new THREE.Color('#7a4d0e'),
    emissiveIntensity: 0.22,
  });

  const darkBronzeFinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6b4f24'),
    roughness: 0.36,
    metalness: 0.86,
  });

  // Custom GLSL shimmering golden celestial wave ribbon running alongside each ring
  const auraUniforms = {
    uTime: { value: 0 },
    uResonance: { value: 0 },
    uGlowBoost: { value: 1.0 },
    uColorA: { value: new THREE.Color('#ffd36a') },
    uColorB: { value: new THREE.Color('#7ac4ff') },
  };

  const auraShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: auraUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uResonance;
      uniform float uGlowBoost;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;

      void main() {
        float edge = sin(vUv.y * 3.14159265);
        edge = pow(max(0.0, edge), 1.8);
        float wave1 = 0.5 + 0.5 * sin(vUv.x * 6.2831853 * 4.0 - uTime * 2.2);
        float wave2 = 0.5 + 0.5 * sin(vUv.x * 6.2831853 * 14.0 + uTime * 1.4);
        float pulse = mix(0.28, 1.0, wave1 * 0.65 + wave2 * 0.35);
        vec3 col = mix(uColorA, uColorB, 0.22 * sin(vUv.x * 6.2831853 * 2.0) + 0.22);
        float alpha = edge * (0.06 + 0.22 * uResonance) * pulse * uGlowBoost;
        gl_FragColor = vec4(col * (0.95 + uResonance * 0.42), alpha);
      }
    `,
  });

  interface RingRuntime {
    cfg: RingConfig;
    tiltHolder: THREE.Group;
    spinner: THREE.Group;
    orbGlows: THREE.Sprite[];
    orbMeshes: THREE.Mesh[];
  }

  const runtimes: RingRuntime[] = [];

  for (let idx = 0; idx < ringConfigs.length; idx++) {
    const cfg = ringConfigs[idx];
    const tiltHolder = new THREE.Group();
    tiltHolder.name = `${cfg.name}_Tilt`;
    tiltHolder.rotation.order = 'XYZ';
    tiltHolder.rotation.set(cfg.baseTiltX, 0, cfg.baseTiltZ);

    const spinner = new THREE.Group();
    spinner.name = `${cfg.name}_Spin`;
    tiltHolder.add(spinner);

    // 1. Sculpted bronze constellation band
    const bandGeo = createProfiledRingBand(cfg.radius, cfg.bandHeight, cfg.thickness, 128, 8 + idx * 2);
    const bandMesh = new THREE.Mesh(bandGeo, ringBandMat);
    spinner.add(bandMesh);

    // 2. Raised gleaming golden upper & lower rim rails
    const railOffsetY = cfg.bandHeight * 0.5 + 0.12;
    for (const sy of [-1, 1]) {
      const outerRail = new THREE.Mesh(
        new THREE.TorusGeometry(cfg.radius + cfg.thickness * 0.35, 0.16, 8, 128),
        goldRailMat
      );
      outerRail.rotation.x = Math.PI / 2;
      outerRail.position.y = sy * railOffsetY;
      spinner.add(outerRail);

      const innerRail = new THREE.Mesh(
        new THREE.TorusGeometry(cfg.radius - cfg.thickness * 0.35, 0.13, 8, 128),
        goldRailMat
      );
      innerRail.rotation.x = Math.PI / 2;
      innerRail.position.y = sy * railOffsetY;
      spinner.add(innerRail);
    }

    // 3. 28 Lunar Mansion carved bronze radial fin markers (二十八宿铜标)
    const finCount = 28;
    const finGeo = new THREE.BoxGeometry(0.92, cfg.bandHeight * 1.48, 0.28);
    const finInst = new THREE.InstancedMesh(finGeo, darkBronzeFinMat, finCount);
    const dummy = new THREE.Object3D();
    for (let m = 0; m < finCount; m++) {
      const a = (m / finCount) * Math.PI * 2;
      const rFin = cfg.radius + cfg.thickness * 0.5 + 0.38;
      dummy.position.set(Math.cos(a) * rFin, 0, Math.sin(a) * rFin);
      dummy.rotation.set(0, -a, 0);
      const isCardinal = m % 7 === 0;
      dummy.scale.set(isCardinal ? 1.55 : 1.0, isCardinal ? 1.32 : 1.0, isCardinal ? 1.35 : 1.0);
      dummy.updateMatrix();
      finInst.setMatrixAt(m, dummy.matrix);
    }
    finInst.instanceMatrix.needsUpdate = true;
    spinner.add(finInst);

    // 4. Subtle gossamer golden meridian aura ribbon hovering inside the ring
    const auraGeo = new THREE.CylinderGeometry(
      cfg.radius - cfg.thickness * 0.72,
      cfg.radius - cfg.thickness * 0.72,
      cfg.bandHeight * 1.85,
      96,
      1,
      true
    );
    const auraMesh = new THREE.Mesh(auraGeo, auraShaderMat);
    spinner.add(auraMesh);

    // 5. Orbiting Luminous Celestial Orbs riding on sculpted bronze gimbal cages
    const orbGlows: THREE.Sprite[] = [];
    const orbMeshes: THREE.Mesh[] = [];
    for (const os of cfg.orbSpecs) {
      const orbAnchor = new THREE.Group();
      const ox = Math.cos(os.angle) * (cfg.radius + os.radialOffset);
      const oz = Math.sin(os.angle) * (cfg.radius + os.radialOffset);
      orbAnchor.position.set(ox, 0, oz);
      orbAnchor.rotation.y = -os.angle;

      // Sculpted twin bronze gimbal hoops cradling the celestial orb
      const hoop1 = new THREE.Mesh(
        new THREE.TorusGeometry(os.size * 1.32, 0.11, 8, 28),
        goldRailMat
      );
      orbAnchor.add(hoop1);

      const hoop2 = new THREE.Mesh(
        new THREE.TorusGeometry(os.size * 1.52, 0.09, 8, 28),
        goldRailMat
      );
      hoop2.rotation.y = Math.PI * 0.5;
      orbAnchor.add(hoop2);

      // Luminous celestial pearl core
      const orbMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(os.color),
        emissive: new THREE.Color(os.color),
        emissiveIntensity: 1.55,
        roughness: 0.16,
        metalness: 0.25,
      });
      const orbMesh = new THREE.Mesh(new THREE.SphereGeometry(os.size * 0.82, 20, 16), orbMat);
      orbAnchor.add(orbMesh);
      orbMeshes.push(orbMesh);

      // Soft additive celestial halo
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: textures.softGlow,
          color: new THREE.Color(os.color),
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      glow.scale.set(os.size * 5.8, os.size * 5.8, 1);
      orbAnchor.add(glow);
      orbGlows.push(glow);

      spinner.add(orbAnchor);
    }

    group.add(tiltHolder);
    runtimes.push({ cfg, tiltHolder, spinner, orbGlows, orbMeshes });
  }

  const update = (
    simTime: number,
    resonance: number,
    moodNightFactor: number,
    moodInkFactor: number
  ) => {
    const resSmooth = resonance * resonance * (3 - 2 * resonance);

    // Update luminous etched bronze runes & gold rails based on mood + resonance
    const baseRuneGlow = THREE.MathUtils.lerp(0.85, 2.05, moodNightFactor);
    const inkSoften = THREE.MathUtils.lerp(1.0, 0.68, moodInkFactor);
    ringBandMat.emissiveIntensity = (baseRuneGlow * inkSoften) + resSmooth * 1.35;
    goldRailMat.emissiveIntensity = 0.2 + resSmooth * 0.55 + moodNightFactor * 0.2;

    auraUniforms.uTime.value = simTime;
    auraUniforms.uResonance.value = resSmooth;
    auraUniforms.uGlowBoost.value = THREE.MathUtils.lerp(0.85, 1.45, moodNightFactor) * THREE.MathUtils.lerp(1.0, 0.72, moodInkFactor);

    for (let i = 0; i < runtimes.length; i++) {
      const rt = runtimes[i];
      const { cfg } = rt;

      // Subtle poetic precession that smoothly locks into sacred axial alignment on Space Resonance
      const precessX = Math.sin(simTime * cfg.precessSpeed + i * 1.4) * cfg.precessAmp * (1 - resSmooth);
      const precessZ = Math.cos(simTime * cfg.precessSpeed * 0.8 + i * 2.1) * cfg.precessAmp * (1 - resSmooth);

      rt.tiltHolder.rotation.x = THREE.MathUtils.lerp(cfg.baseTiltX + precessX, cfg.alignedTiltX, resSmooth);
      rt.tiltHolder.rotation.z = THREE.MathUtils.lerp(cfg.baseTiltZ + precessZ, cfg.alignedTiltZ, resSmooth);

      // Majestic counter-rotation around each ring's polar axis, subtly accelerating during resonance
      const spinPhase = simTime * cfg.spinSpeed * (1.0 + resSmooth * 0.55);
      rt.spinner.rotation.y = spinPhase;

      // Pulse orbiting celestial orbs softly
      for (let j = 0; j < rt.orbGlows.length; j++) {
        const pulse = 0.92 + 0.08 * Math.sin(simTime * 2.4 + i * 1.7 + j * 2.3);
        const sp = rt.orbGlows[j];
        const baseScale = cfg.orbSpecs[j].size * 5.8;
        sp.scale.setScalar(baseScale * pulse * (1.0 + resSmooth * 0.38));
        (sp.material as THREE.SpriteMaterial).opacity =
          THREE.MathUtils.clamp((0.56 + moodNightFactor * 0.28 + resSmooth * 0.25) * inkSoften, 0.25, 0.95);
        const om = rt.orbMeshes[j].material as THREE.MeshStandardMaterial;
        om.emissiveIntensity = 1.35 + moodNightFactor * 0.6 + resSmooth * 0.9;
      }
    }
  };

  /**
   * Mathematically computes exact minimum 3D Euclidean clearance (in meters) between
   * all 3 armillary rings' geometry envelopes and every palace/pagoda/gate bounding box.
   */
  const computeMinClearance = (obstacleBoxes: THREE.Box3[]): number => {
    group.updateMatrixWorld(true);
    let minClear = Infinity;
    const localPt = new THREE.Vector3();
    const worldPt = new THREE.Vector3();
    const closest = new THREE.Vector3();

    for (const rt of runtimes) {
      const { radius, bandHeight, thickness } = rt.cfg;
      const ringHalfEnvelope = Math.hypot(thickness * 0.5 + 0.5, bandHeight * 0.5);
      const samples = 72;
      for (let s = 0; s < samples; s++) {
        const a = (s / samples) * Math.PI * 2;
        localPt.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
        worldPt.copy(localPt).applyMatrix4(rt.spinner.matrixWorld);
        for (const box of obstacleBoxes) {
          box.clampPoint(worldPt, closest);
          const dist = worldPt.distanceTo(closest) - ringHalfEnvelope;
          if (dist < minClear) minClear = dist;
        }
      }
    }
    return Number.isFinite(minClear) ? Number(minClear.toFixed(2)) : 0;
  };

  return { group, update, computeMinClearance };
}
