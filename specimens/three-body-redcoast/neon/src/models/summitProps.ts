import * as THREE from 'three';
import { evaluateSummitHeight } from './plinthAndMountain';
import { createSearchlightMaterial } from '../shaders';
import type { WeatherMode } from '../types';

export interface SummitPropsRig {
  group: THREE.Group;
  update: (time: number, weather: WeatherMode, surge: number) => void;
  worldAnchors: {
    pinesAndTower: THREE.Object3D;
    jeepAndSlogan: THREE.Object3D;
  };
}

/**
 * Builds a single multi-whorl Siberian Pine foliage geometry made of delicate drooping
 * radiating needle fronds (ZERO chunky cones or spheres!), with vertex colors separating
 * dark boreal pine-green undersides from frosted snow-dusted upper boughs.
 */
function createSiberianPineFoliageGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];

  const cPineDark = new THREE.Color('#1a3026');
  const cPineMid = new THREE.Color('#274336');
  const cSnowFrost = new THREE.Color('#a8bdd2'); // Bloom-safe icy snow dusting!
  const tmpColor = new THREE.Color();

  const pushTri = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    ca: THREE.Color,
    cb: THREE.Color,
    cc: THREE.Color
  ) => {
    const ab = new THREE.Vector3().subVectors(b, a);
    const ac = new THREE.Vector3().subVectors(c, a);
    const n = new THREE.Vector3().crossVectors(ab, ac).normalize();
    for (const [v, col] of [
      [a, ca],
      [b, cb],
      [c, cc],
    ] as const) {
      positions.push(v.x, v.y, v.z);
      normals.push(n.x, n.y, n.z);
      colors.push(col.r, col.g, col.b);
    }
  };

  // 8 ascending irregular whorls of drooping feathered pine boughs
  const tiers = 8;
  for (let t = 0; t < tiers; t++) {
    const frac = t / (tiers - 1); // 0 = bottom wide boughs, 1 = delicate spire tip
    const baseY = 0.42 + frac * 1.62;
    const boughLen = THREE.MathUtils.lerp(0.76, 0.16, Math.pow(frac, 0.88));
    const boughCount = frac < 0.72 ? 6 : 5;
    const droop = THREE.MathUtils.lerp(0.28, 0.06, frac);

    for (let b = 0; b < boughCount; b++) {
      const yaw = (b / boughCount) * Math.PI * 2 + t * 0.78;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      // Perpendicular horizontal vector
      const px = -sinY;
      const pz = cosY;

      // Each bough has 2 feathered needle frond leaflets + a snow-dusted upper ridge!
      const root = new THREE.Vector3(cosY * 0.04, baseY + 0.05, sinY * 0.04);
      const midTop = new THREE.Vector3(
        cosY * (boughLen * 0.52),
        baseY - droop * 0.22 + 0.05,
        sinY * (boughLen * 0.52)
      );
      const tip = new THREE.Vector3(
        cosY * boughLen,
        baseY - droop,
        sinY * boughLen
      );
      const spread = boughLen * 0.34;
      const leftWing = new THREE.Vector3(
        cosY * (boughLen * 0.56) + px * spread,
        baseY - droop * 0.55,
        sinY * (boughLen * 0.56) + pz * spread
      );
      const rightWing = new THREE.Vector3(
        cosY * (boughLen * 0.56) - px * spread,
        baseY - droop * 0.55,
        sinY * (boughLen * 0.56) - pz * spread
      );

      // Snow frost intensity higher on upper crown & upper ridge
      const snowMix = THREE.MathUtils.clamp(0.45 + frac * 0.42, 0.4, 0.88);
      const cRidge = tmpColor.copy(cPineMid).lerp(cSnowFrost, snowMix).clone();
      const cTip = tmpColor.copy(cPineMid).lerp(cSnowFrost, snowMix * 0.85).clone();

      // Left upper frond surface (double-sided visual richness with underside)
      pushTri(root, midTop, leftWing, cPineDark, cRidge, cPineMid);
      pushTri(midTop, tip, leftWing, cRidge, cTip, cPineMid);
      // Right upper frond surface
      pushTri(root, rightWing, midTop, cPineDark, cPineMid, cRidge);
      pushTri(midTop, rightWing, tip, cRidge, cPineMid, cTip);

      // Secondary needle sub-sprigs for organic ragged conifer silhouette
      const subTipL = new THREE.Vector3(
        cosY * (boughLen * 0.82) + px * (spread * 0.62),
        baseY - droop * 0.88,
        sinY * (boughLen * 0.82) + pz * (spread * 0.62)
      );
      const subTipR = new THREE.Vector3(
        cosY * (boughLen * 0.82) - px * (spread * 0.62),
        baseY - droop * 0.88,
        sinY * (boughLen * 0.82) - pz * (spread * 0.62)
      );
      pushTri(midTop, subTipL, leftWing, cRidge, cTip, cPineDark);
      pushTri(midTop, rightWing, subTipR, cRidge, cPineDark, cTip);
    }
  }

  // Tiny vertical spire leader needle tuft at crown apex
  const apexBase = new THREE.Vector3(0, 1.98, 0);
  const apexTop = new THREE.Vector3(0, 2.26, 0);
  for (let s = 0; s < 3; s++) {
    const a = (s / 3) * Math.PI * 2;
    const p1 = new THREE.Vector3(Math.cos(a) * 0.1, 2.02, Math.sin(a) * 0.1);
    const p2 = new THREE.Vector3(Math.cos(a + 2.1) * 0.1, 2.02, Math.sin(a + 2.1) * 0.1);
    pushTri(apexBase, p1, apexTop, cPineMid, cPineDark, cSnowFrost);
    pushTri(apexBase, apexTop, p2, cPineMid, cSnowFrost, cPineDark);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

/** Build Vintage 1970s Chinese BJ212 Olive-Green Military Jeep */
function buildBJ212Jeep(): THREE.Group {
  const jeep = new THREE.Group();
  jeep.name = 'BJ212MilitaryJeep';

  const oliveMat = new THREE.MeshStandardMaterial({
    color: '#46543a',
    roughness: 0.62,
    metalness: 0.24,
  });
  const canvasMat = new THREE.MeshStandardMaterial({
    color: '#5a6148',
    roughness: 0.86,
    metalness: 0.05,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: '#1b1f24',
    roughness: 0.88,
    metalness: 0.08,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#203244',
    roughness: 0.18,
    metalness: 0.72,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#fff2cc',
    emissive: '#ffcf78',
    emissiveIntensity: 2.1,
    roughness: 0.15,
  });
  const redStarMat = new THREE.MeshStandardMaterial({
    color: '#c93426',
    roughness: 0.5,
  });

  // Lower chassis tub
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.30, 1.48), oliveMat);
  body.position.set(0, 0.34, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  jeep.add(body);

  // Hood / engine bay
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.54), oliveMat);
  hood.position.set(0, 0.44, 0.44);
  hood.castShadow = true;
  jeep.add(hood);

  // Front fenders
  for (const fx of [-0.36, 0.36]) {
    const fender = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.52), oliveMat);
    fender.position.set(fx, 0.41, 0.45);
    jeep.add(fender);
  }

  // Front steel bumper
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.10), rubberMat);
  bumper.position.set(0, 0.24, 0.78);
  jeep.add(bumper);

  // Windshield frame & glass
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.05), oliveMat);
  windshield.position.set(0, 0.62, 0.18);
  windshield.rotation.x = -0.18;
  jeep.add(windshield);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.20, 0.06), glassMat);
  glass.position.set(0, 0.62, 0.18);
  glass.rotation.x = -0.18;
  jeep.add(glass);

  // Ribbed canvas soft-top roof
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.32, 0.90), canvasMat);
  top.position.set(0, 0.64, -0.26);
  top.castShadow = true;
  jeep.add(top);

  // Side windows on canvas doors
  for (const sx of [-0.355, 0.355]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.18), glassMat);
    win.position.set(sx, 0.65, -0.18);
    win.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    jeep.add(win);

    // Subtle red star military emblem on doors
    const star = new THREE.Mesh(new THREE.CircleGeometry(0.055, 5), redStarMat);
    star.position.set(sx + Math.sign(sx) * 0.028, 0.38, 0.02);
    star.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    jeep.add(star);
  }

  // 4 treaded wheels + rear mounted spare wheel
  const wheelGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.13, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.145, 12);
  hubGeo.rotateZ(Math.PI / 2);

  for (const wx of [-0.39, 0.39]) {
    for (const wz of [-0.46, 0.48]) {
      const wheel = new THREE.Mesh(wheelGeo, rubberMat);
      wheel.position.set(wx, 0.18, wz);
      wheel.castShadow = true;
      jeep.add(wheel);

      const hub = new THREE.Mesh(hubGeo, oliveMat);
      hub.position.set(wx, 0.18, wz);
      jeep.add(hub);
    }
  }
  const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.11, 16), rubberMat);
  spare.rotation.x = Math.PI / 2;
  spare.position.set(0, 0.44, -0.78);
  jeep.add(spare);

  // Twin warm headlights + soft headlight cones on the snow!
  const beamMat = createSearchlightMaterial();
  beamMat.uniforms.uColor.value.set('#ffe2a8');
  beamMat.uniforms.uOpacity.value = 0.22;

  for (const hx of [-0.24, 0.24]) {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.05, 12), headlightMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(hx, 0.42, 0.72);
    jeep.add(lamp);

    const coneGeo = new THREE.ConeGeometry(0.38, 2.2, 16, 1, true);
    coneGeo.translate(0, -1.1, 0);
    coneGeo.rotateX(-Math.PI / 2);
    const cone = new THREE.Mesh(coneGeo, beamMat);
    cone.position.set(hx, 0.40, 0.74);
    cone.rotation.x = 0.16;
    jeep.add(cone);
  }

  return jeep;
}

export function buildSummitProps(): SummitPropsRig {
  const group = new THREE.Group();
  group.name = 'SummitPropsGroup';

  // ── 1. GPU-INSTANCED SNOW-DUSTED GREATER KHINGAN SIBERIAN PINES ──
  const pinePlacements: [number, number, number, number][] = [
    // Left flank cluster (framing the watchtower & jeep, clear of bunker cutaway)
    [-6.9, 1.5, 1.15, 0.4],
    [-6.6, -0.3, 1.35, 1.8],
    [-7.1, -1.9, 1.05, 2.7],
    [-6.8, -3.9, 1.28, 0.9],
    [-5.5, -4.9, 1.42, 3.1],
    [-4.3, -4.4, 1.12, 1.2],
    [-4.6, -2.5, 0.92, 4.2],
    [-5.6, -0.9, 1.04, 2.1],
    [-6.4, 2.6, 0.88, 0.7],
    [-7.2, 0.4, 0.96, 5.1],
    // Back northern ridge treeline behind radar dish
    [-3.1, -5.2, 1.36, 1.5],
    [-1.8, -5.0, 1.22, 2.8],
    [-0.4, -5.3, 1.18, 0.3],
    [1.4, -5.2, 1.28, 3.9],
    [2.8, -5.0, 1.40, 1.1],
    [4.1, -4.8, 1.16, 4.7],
    [5.3, -4.6, 1.32, 2.4],
    [6.5, -4.2, 1.18, 0.8],
    // Right flank pine grove framing the radar pedestal & granite ridge
    [5.4, -3.1, 1.24, 3.3],
    [6.6, -2.2, 1.38, 1.9],
    [5.9, -1.0, 1.08, 5.0],
    [7.0, -0.4, 1.20, 0.6],
    [5.3, 0.6, 0.98, 2.5],
    [6.5, 1.1, 1.26, 4.1],
    [7.1, 2.1, 0.94, 1.4],
    [5.7, 2.3, 1.06, 3.7],
    [4.6, 1.8, 0.86, 0.2],
    [4.9, -1.9, 0.96, 2.9],
    [-3.6, -3.5, 1.02, 5.4],
    [-2.4, -4.1, 0.94, 1.6],
    [3.6, -3.6, 1.08, 4.0],
    [6.2, -3.3, 0.92, 2.2],
    [-6.2, -2.0, 0.85, 3.5],
    [6.0, 0.1, 0.88, 1.0],
    [-5.0, -3.8, 1.16, 4.8],
    [4.2, 2.8, 0.82, 2.0],
  ];

  const trunkGeo = new THREE.CylinderGeometry(0.032, 0.085, 1.85, 7);
  trunkGeo.translate(0, 0.92, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#3c2e24',
    roughness: 0.92,
    metalness: 0.04,
  });

  const foliageGeo = createSiberianPineFoliageGeometry();
  const foliageMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, pinePlacements.length);
  const foliageInst = new THREE.InstancedMesh(foliageGeo, foliageMat, pinePlacements.length);
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;
  foliageInst.castShadow = true;
  foliageInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  pinePlacements.forEach(([px, pz, sc, rot], idx) => {
    const py = evaluateSummitHeight(px, pz) - 0.06;
    dummy.position.set(px, py, pz);
    dummy.rotation.set(
      Math.sin(idx * 2.1) * 0.04,
      rot,
      Math.cos(idx * 1.7) * 0.04
    );
    dummy.scale.set(sc * 0.96, sc * 1.05, sc * 0.96);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
    foliageInst.setMatrixAt(idx, dummy.matrix);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  foliageInst.instanceMatrix.needsUpdate = true;

  group.add(trunkInst);
  group.add(foliageInst);

  // ── 2. VINTAGE 1970s BJ212 MILITARY JEEP ──
  const jeep = buildBJ212Jeep();
  const jx = -4.22;
  const jz = 1.56;
  const jy = evaluateSummitHeight(jx, jz) + 0.08;
  jeep.position.set(jx, jy, jz);
  jeep.rotation.y = 0.52;
  group.add(jeep);

  // Warm puddle point light right ahead of jeep headlights
  const jeepGlow = new THREE.PointLight('#ffd288', 2.8, 4.2, 1.8);
  jeepGlow.position.set(jx + 0.65, jy + 0.45, jz + 0.9);
  group.add(jeepGlow);

  // ── 3. SECURITY GUARD WATCHTOWER & SWEEPING SEARCHLIGHT ──
  const tower = new THREE.Group();
  const tx = -5.85;
  const tz = -2.85;
  const ty = evaluateSummitHeight(tx, tz) - 0.05;
  tower.position.set(tx, ty, tz);

  const steelMat = new THREE.MeshStandardMaterial({
    color: '#39434d',
    metalness: 0.64,
    roughness: 0.48,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: '#4c544b',
    roughness: 0.78,
    metalness: 0.16,
  });
  const cabinWinMat = new THREE.MeshStandardMaterial({
    color: '#ffe0a2',
    emissive: '#ffaa44',
    emissiveIntensity: 1.4,
    roughness: 0.22,
  });
  const snowRoofMat = new THREE.MeshStandardMaterial({
    color: '#b0c3d6',
    roughness: 0.78,
    metalness: 0.04,
  });

  // 4 tapered steel lattice legs
  const legHeight = 2.45;
  for (const [lx, lz] of [
    [-0.42, -0.42],
    [0.42, -0.42],
    [-0.42, 0.42],
    [0.42, 0.42],
  ] as const) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, legHeight, 8), steelMat);
    leg.position.set(lx * 0.85, legHeight * 0.5, lz * 0.85);
    leg.rotation.z = Math.sign(lx) * 0.08;
    leg.rotation.x = -Math.sign(lz) * 0.08;
    leg.castShadow = true;
    tower.add(leg);
  }
  // Horizontal bracing rings
  for (const hy of [0.8, 1.65, 2.38]) {
    const r = THREE.MathUtils.lerp(0.84, 0.68, hy / 2.45);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(r, 0.05, r), steelMat);
    brace.position.y = hy;
    tower.add(brace);
  }

  // Sentry cabin deck + glowing warm lookout windows + snow-capped roof
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.1, 1.06), steelMat);
  deck.position.y = 2.46;
  tower.add(deck);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.82, 0.82), cabinMat);
  cabin.position.y = 2.92;
  cabin.castShadow = true;
  tower.add(cabin);

  const winBand = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.24, 0.85), cabinWinMat);
  winBand.position.y = 3.04;
  tower.add(winBand);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.36, 4), snowRoofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 3.52;
  roof.castShadow = true;
  tower.add(roof);

  // Motorized Searchlight Turret mounted on watchtower deck corner
  const searchlightPivot = new THREE.Group();
  searchlightPivot.position.set(0.46, 2.82, 0.46);

  const slDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.26, 14), steelMat);
  slDrum.rotation.x = Math.PI / 2;
  searchlightPivot.add(slDrum);

  const slLens = new THREE.Mesh(
    new THREE.CircleGeometry(0.13, 14),
    new THREE.MeshStandardMaterial({
      color: '#eef6ff',
      emissive: '#cce4ff',
      emissiveIntensity: 2.0,
    })
  );
  slLens.position.z = 0.135;
  searchlightPivot.add(slLens);

  const slMat = createSearchlightMaterial();
  const slConeGeo = new THREE.ConeGeometry(1.18, 10.6, 24, 1, true);
  slConeGeo.translate(0, -5.3, 0);
  slConeGeo.rotateX(-Math.PI / 2);
  const slCone = new THREE.Mesh(slConeGeo, slMat);
  slCone.position.z = 0.15;
  searchlightPivot.add(slCone);

  tower.add(searchlightPivot);
  group.add(tower);

  const anchorPines = new THREE.Object3D();
  anchorPines.position.set(tx + 0.2, ty + 2.8, tz + 0.4);
  group.add(anchorPines);

  const anchorJeep = new THREE.Object3D();
  anchorJeep.position.set(jx + 0.5, jy + 0.55, jz + 0.5);
  group.add(anchorJeep);

  function update(time: number, weather: WeatherMode, surge: number): void {
    // Searchlight smoothly sweeps across the radar peak & snow pines
    const sweepSpeed = weather === 'blizzard' ? 0.65 : 0.38;
    searchlightPivot.rotation.y = 0.78 + Math.sin(time * sweepSpeed) * 0.54;
    searchlightPivot.rotation.x = 0.08 + Math.cos(time * sweepSpeed * 0.7) * 0.06;

    const baseOp = weather === 'blizzard' ? 0.24 : weather === 'broadcast' ? 0.11 : 0.05;
    slMat.uniforms.uOpacity.value = baseOp + surge * 0.05;
  }

  return {
    group,
    update,
    worldAnchors: {
      pinesAndTower: anchorPines,
      jeepAndSlogan: anchorJeep,
    },
  };
}
