import * as THREE from 'three';
import { BeamSpec, StiltSpec } from './types';

export interface StressFlowBuild {
  root: THREE.Group;
  update: (time: number, explodeProgress: number, stressFlow: boolean) => void;
}

/**
 * Builds two synchronized engineering visualization layers:
 * 1. Explode Force Axes: luminous gold horizontal cantilever tension/compression rails
 *    connecting each of the 27 carved rock sockets straight to its extracted hemlock beam,
 *    plus vertical alignment guides under the lifted roofs.
 * 2. Space Stress-Flow Pulses: glowing animated golden load-transfer streams flowing
 *    from pavilion roofs -> columns -> 27 cantilevered hemlock beams -> straight into the
 *    27 cliff rock sockets (plus subtle secondary flow down the 16 slender stilts).
 */
export function buildStressFlow(
  beamSpecs: BeamSpec[],
  stiltSpecs: StiltSpec[]
): StressFlowBuild {
  const root = new THREE.Group();
  root.name = 'StructuralStressFlow';

  // =========================================================================
  // 1. EXPLODE HORIZONTAL CANTILEVER FORCE-AXIS RAILS (27 SOCKET -> BEAM AXES)
  // =========================================================================
  const axisGroup = new THREE.Group();
  axisGroup.name = 'ExplodeForceAxes';

  const axisShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColorTension: { value: new THREE.Color('#ffbe4f') },
      uColorCompress: { value: new THREE.Color('#ff6e30') },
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
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColorTension;
      uniform vec3 uColorCompress;
      void main() {
        // Dashed engineering axis + directional chevron pulses moving inward into cliff
        float dash = smoothstep(0.32, 0.55, sin(vUv.y * 42.0 + uTime * 4.5));
        float pulse = pow(max(0.5 + 0.5 * sin(vUv.y * 12.0 + uTime * 5.2), 1e-5), 3.0);
        vec3 col = mix(uColorTension, uColorCompress, vUv.y * 0.65);
        float alpha = uOpacity * (0.28 + 0.42 * dash + 0.30 * pulse);
        gl_FragColor = vec4(col * 1.15, clamp(alpha, 0.0, 0.92));
      }
    `,
  });

  const axisMeshes: Array<{ mesh: THREE.Mesh; bm: BeamSpec }> = [];
  const unitAxisGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.0, 6);
  unitAxisGeo.rotateX(Math.PI * 0.5); // align cylinder along Z

  for (const bm of beamSpecs) {
    const m = new THREE.Mesh(unitAxisGeo, axisShaderMat);
    m.renderOrder = 7;
    axisGroup.add(m);
    axisMeshes.push({ mesh: m, bm });
  }

  // Vertical roof-lift guide lines (8 corner plumb lines connecting pavilions to lifted roofs)
  const roofGuides: Array<{ mesh: THREE.Mesh; x: number; baseY: number; baseZ: number }> = [];
  const roofGuideGeo = new THREE.CylinderGeometry(0.014, 0.014, 1.0, 5);
  const guideAnchors: Array<[number, number, number]> = [
    [-5.65, 11.8, -0.35],
    [-1.95, 11.8, -0.35],
    [-5.65, 11.8, 0.85],
    [-1.95, 11.8, 0.85],
    [1.95, 12.3, -0.32],
    [5.75, 12.3, -0.32],
    [1.95, 12.3, 0.96],
    [5.75, 12.3, 0.96],
  ];
  for (const [gx, gy, gz] of guideAnchors) {
    const gm = new THREE.Mesh(roofGuideGeo, axisShaderMat);
    gm.renderOrder = 7;
    axisGroup.add(gm);
    roofGuides.push({ mesh: gm, x: gx, baseY: gy, baseZ: gz });
  }
  root.add(axisGroup);

  // =========================================================================
  // 2. SPACE STRESS-FLOW LOAD-TRANSFER PULSES (屋檐 -> 柱网 -> 27 飞梁 -> 岩孔)
  // =========================================================================
  const flowGroup = new THREE.Group();
  flowGroup.name = 'LoadTransferFlow';

  const flowShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uActive: { value: 0 },
      uColorCore: { value: new THREE.Color('#ffd36b') },
      uColorTrail: { value: new THREE.Color('#f07224') },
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
      uniform float uTime;
      uniform float uActive;
      uniform vec3 uColorCore;
      uniform vec3 uColorTrail;
      void main() {
        // Traveling golden load-transfer packets flowing from vUv.x = 0 (roof) -> 1 (rock socket)
        float phase = fract(vUv.x * 2.4 - uTime * 0.92);
        float head = smoothstep(0.68, 0.96, phase) * (1.0 - smoothstep(0.96, 1.0, phase));
        float tail = pow(max(phase, 1e-5), 4.0) * 0.72;
        float glow = clamp(head * 1.45 + tail, 0.0, 1.5);
        float radial = 1.0 - abs(vUv.y - 0.5) * 1.8;
        vec3 col = mix(uColorTrail, uColorCore, clamp(head + 0.3, 0.0, 1.0));
        float a = uActive * (0.14 + glow * 0.86) * clamp(radial, 0.25, 1.0);
        gl_FragColor = vec4(col * (1.05 + head * 0.55), clamp(a, 0.0, 0.96));
      }
    `,
  });

  // Primary cantilever load paths: drop from pavilion upper eaves -> floor deck -> straight into cliff socket!
  const beamFlowTubes: THREE.Mesh[] = [];
  for (const bm of beamSpecs) {
    const startY = bm.zone === 'bridge' ? bm.y + 1.65 : bm.tier === 'lower' ? bm.y + 5.8 : bm.y + 3.2;
    const frontZ = bm.cliffZ + bm.outreach * 0.85;
    const p0 = new THREE.Vector3(bm.x, startY, frontZ);
    const p1 = new THREE.Vector3(bm.x, bm.y + 0.35, frontZ);
    const p2 = new THREE.Vector3(bm.x, bm.y + 0.06, bm.cliffZ + bm.outreach * 0.35);
    const p3 = new THREE.Vector3(bm.x, bm.y + 0.04, bm.cliffZ - bm.embedDepth * 0.75);
    const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.036, 6, false), flowShaderMat);
    tube.renderOrder = 8;
    flowGroup.add(tube);
    beamFlowTubes.push(tube);
  }

  // Secondary gentler flow along the 16 slender vertical stilts (showing live-load auxiliary prop path)
  const stiltFlowMat = flowShaderMat.clone();
  stiltFlowMat.uniforms = {
    uTime: { value: 0 },
    uActive: { value: 0 },
    uColorCore: { value: new THREE.Color('#7cc9f0') },
    uColorTrail: { value: new THREE.Color('#3b7cb8') },
  };

  for (const st of stiltSpecs) {
    const curve = new THREE.LineCurve3(
      new THREE.Vector3(st.x, st.topY, st.z + 0.04),
      new THREE.Vector3(st.x, st.bottomY, st.z + 0.04)
    );
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.022, 5, false), stiltFlowMat);
    tube.renderOrder = 8;
    flowGroup.add(tube);
  }

  root.add(flowGroup);

  const update = (time: number, explodeProgress: number, stressFlow: boolean) => {
    const p = explodeProgress * explodeProgress * (3 - 2 * explodeProgress);

    // 1. Update Explode horizontal cantilever force-axis rails
    axisShaderMat.uniforms.uTime.value = time;
    axisShaderMat.uniforms.uOpacity.value = Math.min(1, p * 1.35);
    axisGroup.visible = p > 0.015;

    if (axisGroup.visible) {
      const beamPullZ = p * 2.95;
      for (const item of axisMeshes) {
        const socketZ = item.bm.cliffZ - 0.12;
        const beamRearZ = item.bm.cliffZ - item.bm.embedDepth + beamPullZ + 0.08;
        const span = Math.max(0.05, beamRearZ - socketZ);
        item.mesh.position.set(item.bm.x, item.bm.y, socketZ + span * 0.5);
        item.mesh.scale.set(1, 1, span);
      }

      const roofLiftY = p * 2.15;
      const pavPullZ = p * 4.25;
      for (const rg of roofGuides) {
        const spanY = Math.max(0.05, roofLiftY - 0.15);
        rg.mesh.position.set(rg.x, rg.baseY + p * 0.24 + spanY * 0.5, rg.baseZ + pavPullZ);
        rg.mesh.scale.set(1, spanY, 1);
      }
    }

    // 2. Update Space Stress-Flow energy paths
    const activeVal = stressFlow ? 1.0 : 0.0;
    flowShaderMat.uniforms.uTime.value = time;
    flowShaderMat.uniforms.uActive.value = activeVal;
    stiltFlowMat.uniforms.uTime.value = time * 0.72;
    stiltFlowMat.uniforms.uActive.value = activeVal * 0.55;
    flowGroup.visible = stressFlow;
    // Shift beam flow tubes cleanly with exploded beams when both Space + Explode are active
    flowGroup.position.set(0, 0, p * 2.95);
  };

  return { root, update };
}
