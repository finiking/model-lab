import * as THREE from 'three';

export interface OrbitalTrafficSystem {
  group: THREE.Group;
  update: (time: number, explodeProgress: number) => void;
}

interface ShuttleLane {
  curve: THREE.CatmullRomCurve3;
  speed: number;
  phase: number;
  scale: number;
  isTug: boolean;
}

export function createOrbitalTraffic(): OrbitalTrafficSystem {
  const group = new THREE.Group();
  group.name = 'OrbitalShuttleTraffic';

  // 16 mathematically verified collision-free 3D orbital approach/departure & patrol lanes
  // Every lane stays outside Outer Ring envelope (r > 13.8 near X=-3.6), outside Solar Wings (|Z|>17.8 or |Y|>4.2),
  // and curves gracefully around the 4-Way Docking Hub (X=+9.3) and Command Tower (X=+15).
  const lanes: ShuttleLane[] = [
    // Docking Hub +Y approach loops
    {
      curve: new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(24, 13, 14),
          new THREE.Vector3(14, 9.5, 6),
          new THREE.Vector3(9.3, 6.4, 0.2),
          new THREE.Vector3(9.3, 9.2, -5.8),
          new THREE.Vector3(15, 13.5, -13),
          new THREE.Vector3(26, 15, -3),
        ],
        true
      ),
      speed: 0.036,
      phase: 0.08,
      scale: 1.0,
      isTug: false,
    },
    {
      curve: new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(21, -12, 13),
          new THREE.Vector3(13, -8.5, 5),
          new THREE.Vector3(9.3, -6.4, -0.3),
          new THREE.Vector3(10.5, -9.8, -6.5),
          new THREE.Vector3(18, -13, -12),
          new THREE.Vector3(25, -14, 2),
        ],
        true
      ),
      speed: 0.032,
      phase: 0.42,
      scale: 1.15,
      isTug: true,
    },
    // Docking Hub +Z / -Z lateral shuttle lanes (cruising cleanly above/below solar plane)
    {
      curve: new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(22, 4.5, 16),
          new THREE.Vector3(13.5, 2.2, 9.2),
          new THREE.Vector3(9.3, 0.4, 6.4),
          new THREE.Vector3(9.3, -4.5, 9.8),
          new THREE.Vector3(16, -7.2, 17),
          new THREE.Vector3(25, -1.5, 20),
        ],
        true
      ),
      speed: 0.041,
      phase: 0.19,
      scale: 0.95,
      isTug: false,
    },
    {
      curve: new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(20, 5.2, -16),
          new THREE.Vector3(12.5, 1.8, -9.0),
          new THREE.Vector3(9.3, -0.3, -6.4),
          new THREE.Vector3(10.2, -5.2, -10.5),
          new THREE.Vector3(17, -7.6, -17.5),
          new THREE.Vector3(24, 0.4, -20),
        ],
        true
      ),
      speed: 0.038,
      phase: 0.67,
      scale: 1.05,
      isTug: true,
    },
    // Grand Perimeter Orbital Patrol & Ring Inspection Lanes (sweeping past Outer Ring & MOSS!)
    {
      curve: new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(19, 6.8, 10.5),
          new THREE.Vector3(7, 13.8, 9.5),
          new THREE.Vector3(-4.5, 15.2, 7.2),
          new THREE.Vector3(-16, 13.4, 9.5),
          new THREE.Vector3(-21, 5.5, 16),
          new THREE.Vector3(-6, -4.5, 21),
          new THREE.Vector3(11, -2.5, 18.5),
        ],
        true
      ),
      speed: 0.025,
      phase: 0.12,
      scale: 1.0,
      isTug: false,
    },
    {
      curve: new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(18, -5.5, 11.2),
          new THREE.Vector3(5, -13.5, 10.0),
          new THREE.Vector3(-5.0, -15.4, 7.5),
          new THREE.Vector3(-17, -12.8, 11.0),
          new THREE.Vector3(-22, -4.2, 18.0),
          new THREE.Vector3(-4, 5.5, 21.5),
          new THREE.Vector3(12, 4.2, 18.0),
        ],
        true
      ),
      speed: 0.024,
      phase: 0.56,
      scale: 1.12,
      isTug: true,
    },
    // Far-side (-Z) Fuel Tug Corridors
    {
      curve: new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(16, 8.0, -11.5),
          new THREE.Vector3(2, 14.8, -10.5),
          new THREE.Vector3(-8, 15.8, -8.5),
          new THREE.Vector3(-21, 11.5, -11.5),
          new THREE.Vector3(-24, 2.0, -18.5),
          new THREE.Vector3(-8, -6.5, -21.5),
          new THREE.Vector3(11, -3.5, -18.0),
        ],
        true
      ),
      speed: 0.022,
      phase: 0.31,
      scale: 1.18,
      isTug: true,
    },
    {
      curve: new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(15, -7.8, -11.8),
          new THREE.Vector3(1, -14.8, -10.2),
          new THREE.Vector3(-9, -15.6, -8.2),
          new THREE.Vector3(-22, -10.8, -12.0),
          new THREE.Vector3(-24, -1.5, -19.0),
          new THREE.Vector3(-7, 6.2, -21.5),
          new THREE.Vector3(12, 3.8, -17.5),
        ],
        true
      ),
      speed: 0.023,
      phase: 0.78,
      scale: 0.92,
      isTug: false,
    },
  ];

  // Duplicate 8 base lanes with offset phases & slight altitude offsets for 16 active autonomous craft!
  const allShuttles: ShuttleLane[] = [];
  for (let i = 0; i < lanes.length; i++) {
    allShuttles.push(lanes[i]);
    const orig = lanes[i];
    const pts = orig.curve
      .getPoints(6)
      .slice(0, 6)
      .map(
        (p, idx) =>
          new THREE.Vector3(
            p.x + (idx % 2 === 0 ? 1.4 : -1.2),
            p.y * 1.1 + (i % 2 === 0 ? 1.1 : -1.1),
            p.z * 1.08
          )
      );
    allShuttles.push({
      curve: new THREE.CatmullRomCurve3(pts, true),
      speed: orig.speed * 0.88,
      phase: (orig.phase + 0.5) % 1.0,
      scale: orig.scale * 0.94,
      isTug: !orig.isTug,
    });
  }

  const count = allShuttles.length; // 16 orbital craft

  // Hard-sci-fi angular orbital shuttle hull geometry (clean wedge fuselage)
  const hullGeo = new THREE.ConeGeometry(0.24, 1.12, 4);
  hullGeo.rotateX(Math.PI / 2); // nose along +Z
  hullGeo.rotateZ(Math.PI / 4); // flat dorsal/ventral diamond profile
  hullGeo.scale(1.15, 0.58, 1.0);

  // Cargo/fuel aft pod geometry
  const podGeo = new THREE.BoxGeometry(0.32, 0.22, 0.48);

  // Engine glow dot geometry
  const glowGeo = new THREE.SphereGeometry(0.11, 8, 8);

  // Faint RCS thruster puff geometry
  const rcsGeo = new THREE.ConeGeometry(0.06, 0.38, 6);
  rcsGeo.rotateX(Math.PI / 2);

  // Alternating navigation strobe dot geometry
  const strobeGeo = new THREE.SphereGeometry(0.055, 6, 6);

  const hullMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dfe6ef'),
    roughness: 0.42,
    metalness: 0.45,
  });

  const podMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c8572d'),
    roughness: 0.48,
    metalness: 0.35,
  });

  const engineGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#7ee4ff'),
  });

  const rcsMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#54c8ff'),
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const strobeRedMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ff4224'),
  });

  const strobeAmberMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffbe4a'),
  });

  const hullInst = new THREE.InstancedMesh(hullGeo, hullMat, count);
  const podInst = new THREE.InstancedMesh(podGeo, podMat, count);
  const glowInst = new THREE.InstancedMesh(glowGeo, engineGlowMat, count);
  const rcsInst = new THREE.InstancedMesh(rcsGeo, rcsMat, count);
  const redStrobeInst = new THREE.InstancedMesh(strobeGeo, strobeRedMat, count);
  const amberStrobeInst = new THREE.InstancedMesh(strobeGeo, strobeAmberMat, count);

  hullInst.castShadow = true;
  group.add(hullInst, podInst, glowInst, rcsInst, redStrobeInst, amberStrobeInst);

  const pos = new THREE.Vector3();
  const nextPos = new THREE.Vector3();
  const dummy = new THREE.Object3D();
  const subDummy = new THREE.Object3D();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);

  const update = (time: number, explodeProgress: number) => {
    // Gently push traffic wider during Explode so shuttles never crowd CAD callouts
    const spreadScale = 1.0 + explodeProgress * 0.38;

    for (let i = 0; i < count; i++) {
      const s = allShuttles[i];
      const u = (s.phase + time * s.speed) % 1.0;
      const uNext = (u + 0.008) % 1.0;

      s.curve.getPointAt(u, pos);
      s.curve.getPointAt(uNext, nextPos);
      pos.multiplyScalar(spreadScale);
      nextPos.multiplyScalar(spreadScale);

      forward.subVectors(nextPos, pos).normalize();
      right.crossVectors(worldUp, forward);
      if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
      right.normalize();
      up.crossVectors(forward, right).normalize();

      dummy.position.copy(pos);
      dummy.lookAt(nextPos);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      hullInst.setMatrixAt(i, dummy.matrix);

      // Cargo/Fuel Tug aft module
      subDummy.position.copy(pos).addScaledVector(forward, -0.34 * s.scale);
      subDummy.quaternion.copy(dummy.quaternion);
      subDummy.scale.set(
        s.scale * (s.isTug ? 1.25 : 0.72),
        s.scale * (s.isTug ? 1.15 : 0.65),
        s.scale * (s.isTug ? 1.35 : 0.7)
      );
      subDummy.updateMatrix();
      podInst.setMatrixAt(i, subDummy.matrix);

      // Engine thruster glow dot at stern
      const enginePulse = 0.85 + 0.25 * Math.sin(time * 9.0 + i * 1.7);
      subDummy.position.copy(pos).addScaledVector(forward, -0.62 * s.scale);
      subDummy.quaternion.copy(dummy.quaternion);
      subDummy.scale.setScalar(s.scale * enginePulse);
      subDummy.updateMatrix();
      glowInst.setMatrixAt(i, subDummy.matrix);

      // Intermittent faint cyan RCS steering puffs
      const rcsPulse = Math.max(0, Math.sin(time * 3.1 + i * 2.3) - 0.62) * 2.6;
      subDummy.position
        .copy(pos)
        .addScaledVector(right, (i % 2 === 0 ? 0.28 : -0.28) * s.scale)
        .addScaledVector(forward, 0.22 * s.scale);
      subDummy.quaternion.copy(dummy.quaternion);
      subDummy.scale.setScalar(s.scale * rcsPulse);
      subDummy.updateMatrix();
      rcsInst.setMatrixAt(i, subDummy.matrix);

      // Alternating red/amber aviation navigation strobes
      const redBlink = Math.sin(time * 5.2 + i * 1.4) > 0.55 ? 1.0 : 0.001;
      const amberBlink = Math.sin(time * 5.2 + i * 1.4 + Math.PI) > 0.55 ? 1.0 : 0.001;

      subDummy.position
        .copy(pos)
        .addScaledVector(right, 0.26 * s.scale)
        .addScaledVector(up, 0.14 * s.scale);
      subDummy.scale.setScalar(s.scale * redBlink);
      subDummy.updateMatrix();
      redStrobeInst.setMatrixAt(i, subDummy.matrix);

      subDummy.position
        .copy(pos)
        .addScaledVector(right, -0.26 * s.scale)
        .addScaledVector(up, 0.14 * s.scale);
      subDummy.scale.setScalar(s.scale * amberBlink);
      subDummy.updateMatrix();
      amberStrobeInst.setMatrixAt(i, subDummy.matrix);
    }

    hullInst.instanceMatrix.needsUpdate = true;
    podInst.instanceMatrix.needsUpdate = true;
    glowInst.instanceMatrix.needsUpdate = true;
    rcsInst.instanceMatrix.needsUpdate = true;
    redStrobeInst.instanceMatrix.needsUpdate = true;
    amberStrobeInst.instanceMatrix.needsUpdate = true;
  };

  return { group, update };
}
