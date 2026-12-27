import * as THREE from 'three';
import { MaterialLibrary } from '../textures';
import { createEnergyBeamMaterial, createSolarCoronaMaterial } from '../shaders';

export interface DysonSwarmResult {
  dysonGroup: THREE.Group;
  solarCoronaMesh: THREE.Mesh;
  solarCoronaMat: THREE.ShaderMaterial;
  relayBeamMat: THREE.ShaderMaterial;
  sunWorldPos: THREE.Vector3;
  update: (
    time: number,
    cameraPos: THREE.Vector3,
    targetWorldPos: THREE.Vector3,
    auroraWeight: number,
    dysonWeight: number,
    surgeBoost: number
  ) => void;
}

interface MirrorSpec {
  ringIdx: number;
  baseAngle: number;
  radius: number;
  yOffset: number;
  zDepth: number;
  scale: number;
  speed: number;
  tiltYaw: number;
  tiltPitch: number;
  isRelayNode: boolean;
}

export function buildDysonSwarm(mats: MaterialLibrary): DysonSwarmResult {
  const dysonGroup = new THREE.Group();
  dysonGroup.name = 'DysonSwarmCollectorArc';

  // Blazing Solar Corona positioned cleanly in the upper-right celestial pocket behind the Dyson arc
  const sunLocalPos = new THREE.Vector3(18.5, 42.0, -44.0);

  const solarCoronaMat = createSolarCoronaMaterial();
  const coronaGeo = new THREE.PlaneGeometry(29.0, 29.0);
  const solarCoronaMesh = new THREE.Mesh(coronaGeo, solarCoronaMat);
  solarCoronaMesh.position.copy(sunLocalPos);
  solarCoronaMesh.renderOrder = 2;
  dysonGroup.add(solarCoronaMesh);

  // ---------------------------------------------------------------------------
  // 288 GPU-Instanced Tilted Golden Hexagonal Solar Collector Mirrors
  // Arranged in 4 majestic, cleanly spaced concentric counter-precessing celestial arcs
  // sweeping symmetrically behind the Orbital Drydock so starry space shines between every hex!
  // ---------------------------------------------------------------------------
  const ringConfigs = [
    { count: 52, radius: 19.5, arcStart: 0.36, arcEnd: 2.78, speed: 0.032, scale: 0.92, zBias: -26.0 },
    { count: 66, radius: 23.6, arcStart: 0.28, arcEnd: 2.86, speed: -0.025, scale: 1.00, zBias: -29.0 },
    { count: 80, radius: 27.8, arcStart: 0.22, arcEnd: 2.92, speed: 0.019, scale: 1.08, zBias: -32.0 },
    { count: 90, radius: 32.0, arcStart: 0.18, arcEnd: 2.96, speed: -0.014, scale: 1.15, zBias: -35.5 },
  ];

  const mirrorSpecs: MirrorSpec[] = [];
  const relayNodeIndices: number[] = [];

  for (let r = 0; r < ringConfigs.length; r++) {
    const cfg = ringConfigs[r];
    for (let i = 0; i < cfg.count; i++) {
      const frac = i / Math.max(cfg.count - 1, 1);
      const angle = cfg.arcStart + frac * (cfg.arcEnd - cfg.arcStart);
      const yOffset = ((i % 3) - 1) * 0.45;
      // Curve gently forward toward flanks while staying strictly behind drydock (z <= -16)
      const zDepth = cfg.zBias + Math.pow(Math.abs(frac - 0.5) * 2.0, 1.8) * 6.5;
      const idx = mirrorSpecs.length;

      // 8 balanced relay node mirrors (4 left side, 4 right side) linking cleanly to Receiver Spire
      const isRelay =
        (r === 0 && (i === 9 || i === 19 || i === 32 || i === 42)) ||
        (r === 1 && (i === 12 || i === 24 || i === 42 || i === 54));
      if (isRelay) relayNodeIndices.push(idx);

      mirrorSpecs.push({
        ringIdx: r,
        baseAngle: angle,
        radius: cfg.radius,
        yOffset,
        zDepth,
        scale: cfg.scale * (isRelay ? 1.24 : 0.88 + ((i * 7) % 5) * 0.05),
        speed: cfg.speed,
        tiltYaw: ((i % 7) - 3) * 0.075,
        tiltPitch: ((i % 5) - 2) * 0.065,
        isRelayNode: isRelay,
      });
    }
  }

  const totalMirrors = mirrorSpecs.length; // 288 mirrors!

  // Sleek crisp beveled 24K molten-gold hexagonal mirror plate (open spacing, zero clumping)
  const hexPlateGeo = new THREE.CylinderGeometry(0.58, 0.62, 0.11, 6);
  hexPlateGeo.rotateX(Math.PI / 2);

  // Subtle metallic dark-bronze structural backing rim (thin precision bezel, zero cartoon outline)
  const hexRimGeo = new THREE.CylinderGeometry(0.655, 0.665, 0.07, 6);
  hexRimGeo.rotateX(Math.PI / 2);
  hexRimGeo.translate(0, 0, -0.045);

  const mirrorPlates = new THREE.InstancedMesh(hexPlateGeo, mats.dysonGoldMirror, totalMirrors);
  const mirrorRims = new THREE.InstancedMesh(hexRimGeo, mats.dysonRim, totalMirrors);
  dysonGroup.add(mirrorPlates);
  dysonGroup.add(mirrorRims);

  // Crisp glowing emitter prisms on the 8 Relay Mirrors
  const relayNodeMat = new THREE.MeshBasicMaterial({
    color: 0xffebb0,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const relayNodeGeo = new THREE.OctahedronGeometry(0.28, 0);
  const relayNodesMesh = new THREE.InstancedMesh(
    relayNodeGeo,
    relayNodeMat,
    relayNodeIndices.length
  );
  dysonGroup.add(relayNodesMesh);

  // 8 Crisp Golden Energy-Relay Guide Beams -> Drydock Receiver Spire
  const relayBeamMat = createEnergyBeamMaterial();
  relayBeamMat.uniforms.uColorCore.value.setHex(0xfff5c8);
  relayBeamMat.uniforms.uColorEdge.value.setHex(0xf2a12c);
  relayBeamMat.uniforms.uIntensity.value = 0.68;
  relayBeamMat.uniforms.uPulseFreq.value = 14.0;
  relayBeamMat.uniforms.uPulseSpeed.value = 3.2;

  const beamUnitGeo = new THREE.CylinderGeometry(0.055, 0.10, 1.0, 8, 1, true);
  const beamMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < relayNodeIndices.length; i++) {
    const bm = new THREE.Mesh(beamUnitGeo, relayBeamMat);
    bm.renderOrder = 7;
    dysonGroup.add(bm);
    beamMeshes.push(bm);
  }

  // Symmetrical grand celestial arc center behind the Orbital Drydock
  const arcCenter = new THREE.Vector3(1.5, 22.5, 0.0);
  const dummy = new THREE.Object3D();
  // Aim mirrors slightly toward the sunlit camera/drydock bisector so every facet glints golden!
  const glintTarget = new THREE.Vector3(18.0, 38.0, 26.0);
  const mirrorPos = new THREE.Vector3();
  const localSpirePos = new THREE.Vector3();
  const beamDir = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const relayPositions: THREE.Vector3[] = relayNodeIndices.map(() => new THREE.Vector3());

  // Elegant slight celestial inclination (-11 deg roll) sweeping grandly across upper sky
  const arcTiltQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, 0.06, -0.14));

  const computeMirrorPos = (spec: MirrorSpec, time: number, out: THREE.Vector3) => {
    const drift = Math.sin(time * spec.speed * 1.4 + spec.ringIdx * 0.9) * 0.11;
    const ang = spec.baseAngle + drift;

    out.set(
      Math.cos(ang) * spec.radius * 1.06,
      Math.sin(ang) * spec.radius * 0.72 + spec.yOffset,
      0
    );
    out.applyQuaternion(arcTiltQuat);
    out.x += arcCenter.x;
    out.y += arcCenter.y;
    out.z = spec.zDepth;
  };

  return {
    dysonGroup,
    solarCoronaMesh,
    solarCoronaMat,
    relayBeamMat,
    sunWorldPos: sunLocalPos.clone(),
    update(
      time: number,
      cameraPos: THREE.Vector3,
      targetWorldPos: THREE.Vector3,
      auroraWeight: number,
      dysonWeight: number,
      surgeBoost: number
    ) {
      solarCoronaMat.uniforms.uTime.value = time;
      solarCoronaMat.uniforms.uIntensity.value =
        1.08 - auroraWeight * 0.62 + dysonWeight * 0.44;
      solarCoronaMesh.lookAt(cameraPos);

      let rIdx = 0;
      for (let i = 0; i < totalMirrors; i++) {
        const spec = mirrorSpecs[i];
        computeMirrorPos(spec, time, mirrorPos);

        dummy.position.copy(mirrorPos);
        dummy.lookAt(glintTarget);
        dummy.rotateY(spec.tiltYaw + Math.sin(time * 0.35 + i * 0.4) * 0.05);
        dummy.rotateX(spec.tiltPitch + Math.cos(time * 0.4 + i * 0.27) * 0.04);
        dummy.rotateZ((i % 6) * (Math.PI / 6));
        dummy.scale.setScalar(spec.scale);
        dummy.updateMatrix();

        mirrorPlates.setMatrixAt(i, dummy.matrix);
        mirrorRims.setMatrixAt(i, dummy.matrix);

        if (spec.isRelayNode && rIdx < relayPositions.length) {
          relayPositions[rIdx].copy(mirrorPos);
          dummy.scale.setScalar(1.0 + dysonWeight * 0.65);
          dummy.updateMatrix();
          relayNodesMesh.setMatrixAt(rIdx, dummy.matrix);
          rIdx++;
        }
      }
      mirrorPlates.instanceMatrix.needsUpdate = true;
      mirrorRims.instanceMatrix.needsUpdate = true;
      relayNodesMesh.instanceMatrix.needsUpdate = true;

      localSpirePos.copy(targetWorldPos);
      dysonGroup.worldToLocal(localSpirePos);

      relayBeamMat.uniforms.uTime.value = time;
      const beamStrength = Math.max(
        0.14,
        0.58 - auroraWeight * 0.44 + dysonWeight * 0.92 + surgeBoost * 0.55
      );
      relayBeamMat.uniforms.uIntensity.value = beamStrength;
      const beamWidth = 0.68 + dysonWeight * 0.95 + surgeBoost * 0.42;

      for (let i = 0; i < beamMeshes.length; i++) {
        const start = relayPositions[i];
        beamDir.subVectors(localSpirePos, start);
        const len = Math.max(beamDir.length(), 0.1);
        const bm = beamMeshes[i];
        bm.position.copy(start).addScaledVector(beamDir, 0.5);
        bm.quaternion.setFromUnitVectors(upVec, beamDir.clone().divideScalar(len));
        bm.scale.set(beamWidth, len, beamWidth);
      }

      mats.dysonGoldMirror.emissiveIntensity =
        0.28 - auroraWeight * 0.14 + dysonWeight * 0.48;
    },
  };
}
