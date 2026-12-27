import * as THREE from 'three';
import { createPlasmaTrailMaterial } from '../shaders';
import type { WeatherMode } from '../types';

export interface DropletRig {
  group: THREE.Group; // attaches to Tier +1
  dropletMesh: THREE.Mesh;
  update: (time: number, weather: WeatherMode, surge: number, maneuverT: number) => void;
  getWorldPosition: (target: THREE.Vector3) => THREE.Vector3;
  worldAnchors: {
    dropletBody: THREE.Object3D;
  };
}

/**
 * Generates a mathematically pure, C-infinity seamless teardrop solid of revolution
 * with exact analytic surface normals (zero faceted seams, zero pole pinching!).
 * Local +Z = rounded hemispherical nose, Local -Z = razor-tapered needle tail.
 */
function createSeamlessTeardropGeometry(
  halfLength = 1.48,
  maxRadius = 0.62,
  uSteps = 96,
  vSteps = 128
): THREE.BufferGeometry {
  const p = 0.64; // Teardrop taper exponent: seamless hemisphere -> slender needle tail
  const ringVerts = vSteps + 1;
  const vertexCount = (uSteps + 1) * ringVerts;

  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];

  for (let iu = 0; iu <= uSteps; iu++) {
    const fracU = iu / uSteps;
    const u = fracU * Math.PI;
    const sinU = Math.sin(u);
    const cosU = Math.cos(u);
    const c = Math.max(0.5 * (1.0 + cosU), 1e-6);

    const z = halfLength * cosU;
    const r = iu === 0 || iu === uSteps ? 0.0 : maxRadius * sinU * Math.pow(c, p);

    // Exact analytic tangent derivatives (dr/du, dz/du)
    const dzdu = -halfLength * sinU;
    const drdu =
      iu === 0
        ? maxRadius
        : iu === uSteps
        ? 0.0
        : maxRadius * (cosU * Math.pow(c, p) - 0.5 * p * sinU * sinU * Math.pow(c, p - 1.0));

    // Outward 2D profile normal in (r, z) plane: (-dzdu, drdu)
    let nr = -dzdu;
    let nz = drdu;
    if (iu === 0) {
      nr = 0;
      nz = 1;
    } else if (iu === uSteps) {
      nr = 0;
      nz = -1;
    } else {
      const nLen = Math.hypot(nr, nz) || 1.0;
      nr /= nLen;
      nz /= nLen;
    }

    for (let iv = 0; iv <= vSteps; iv++) {
      const fracV = iv / vSteps;
      const phi = fracV * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      const idx = iu * ringVerts + iv;
      positions[idx * 3] = r * cosP;
      positions[idx * 3 + 1] = r * sinP;
      positions[idx * 3 + 2] = z;

      normals[idx * 3] = nr * cosP;
      normals[idx * 3 + 1] = nr * sinP;
      normals[idx * 3 + 2] = nz;

      uvs[idx * 2] = fracV;
      uvs[idx * 2 + 1] = fracU;
    }
  }

  for (let iu = 0; iu < uSteps; iu++) {
    for (let iv = 0; iv < vSteps; iv++) {
      const a = iu * ringVerts + iv;
      const b = (iu + 1) * ringVerts + iv;
      const c = (iu + 1) * ringVerts + (iv + 1);
      const d = iu * ringVerts + (iv + 1);

      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Build a flat camera-friendly double-crossed glowing plasma ribbon between two 3D points */
function createPlasmaSegmentMesh(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  mat: THREE.ShaderMaterial
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  const geo = new THREE.PlaneGeometry(len, 0.24, 1, 1);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(p0).addScaledVector(dir, 0.5);

  // Align local +X along dir
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(1, 0, 0),
    dir.clone().normalize()
  );
  mesh.quaternion.copy(q);

  // Add perpendicular crossed ribbon so it looks sharp from every orbit angle
  const cross = new THREE.Mesh(geo, mat);
  cross.rotation.x = Math.PI / 2;
  mesh.add(cross);
  mesh.renderOrder = 9;
  return mesh;
}

export function buildDroplet(): DropletRig {
  const group = new THREE.Group();
  group.name = 'StrongInteractionDropletGroup';

  // Iconic hover station (upper-left sky counterpoint to monumental dish on right!)
  const P0 = new THREE.Vector3(-3.85, 9.05, 1.35);
  // Sharp right-angle / acute-angle inertialess maneuver waypoints cleanly framed inside Hero sky!
  const P1 = new THREE.Vector3(-6.45, 9.15, 1.85);
  const P2 = new THREE.Vector3(-4.65, 10.75, 0.95);
  const P3 = new THREE.Vector3(-2.45, 9.65, 2.25);

  // Movable Droplet carrier
  const dropletCarrier = new THREE.Group();
  dropletCarrier.position.copy(P0);
  group.add(dropletCarrier);

  // Mathematically pure mirror-chrome liquid-mercury teardrop (NO transmission!)
  const teardropGeo = createSeamlessTeardropGeometry(1.48, 0.62, 96, 128);
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#eef4fa'),
    metalness: 1.0,
    roughness: 0.015,
    clearcoat: 1.0,
    clearcoatRoughness: 0.01,
    envMapIntensity: 2.2,
  });

  const dropletMesh = new THREE.Mesh(teardropGeo, chromeMat);
  dropletMesh.castShadow = true;
  dropletCarrier.add(dropletMesh);

  // Delicate Icy-Blue Tail Halo Ring & Pinpoint Strong-Interaction Luminescence at needle tail (z = -1.48)
  const haloMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#74ebff'),
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const tailHalo = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.018, 12, 40), haloMat);
  tailHalo.position.set(0, 0, -1.52);
  dropletCarrier.add(tailHalo);

  const outerHaloMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#42bfff'),
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const tailHaloOuter = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.012, 10, 40), outerHaloMat);
  tailHaloOuter.position.set(0, 0, -1.58);
  dropletCarrier.add(tailHaloOuter);

  const tailTipMat = new THREE.MeshStandardMaterial({
    color: '#c8f8ff',
    emissive: '#62e0ff',
    emissiveIntensity: 2.4,
    roughness: 0.1,
  });
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), tailTipMat);
  tailTip.position.set(0, 0, -1.49);
  dropletCarrier.add(tailTip);

  // Subtle icy-blue rim light riding near the Droplet tail
  const tailLight = new THREE.PointLight('#6ce4ff', 3.2, 5.5, 1.8);
  tailLight.position.set(0, 0, -1.65);
  dropletCarrier.add(tailLight);

  // Razor-thin Icy-Blue Plasma Trail segments along the 4 sharp inertialess legs
  const segMats: THREE.ShaderMaterial[] = [
    createPlasmaTrailMaterial(),
    createPlasmaTrailMaterial(),
    createPlasmaTrailMaterial(),
    createPlasmaTrailMaterial(),
  ];
  const segPairs: [THREE.Vector3, THREE.Vector3][] = [
    [P0, P1],
    [P1, P2],
    [P2, P3],
    [P3, P0],
  ];
  segPairs.forEach(([a, b], i) => {
    const seg = createPlasmaSegmentMesh(a, b, segMats[i]);
    group.add(seg);
  });

  // Base eerie orientation: nose pointing gently down-right toward the Red Coast parabolic dish
  const dishTarget = new THREE.Vector3(0.65, 5.8, -0.65);
  const idleMatrix = new THREE.Matrix4().lookAt(dishTarget, P0, new THREE.Vector3(0, 1, 0));
  const idleQuat = new THREE.Quaternion().setFromRotationMatrix(idleMatrix);
  dropletCarrier.quaternion.copy(idleQuat);

  const anchorDroplet = new THREE.Object3D();
  anchorDroplet.position.set(0, 0.2, 0.2);
  dropletCarrier.add(anchorDroplet);

  const tmpPos = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpMat = new THREE.Matrix4();
  const tmpQuat = new THREE.Quaternion();
  const upVec = new THREE.Vector3(0, 1, 0);

  function update(time: number, weather: WeatherMode, surge: number, maneuverT: number): void {
    // Tune PMREM reflection richness per weather mode (strictly zero whiteout)
    chromeMat.envMapIntensity = weather === 'droplet' ? 2.45 : weather === 'broadcast' ? 2.25 : 1.95;

    // Default eerie near-stillness micro-levitation
    const breathY = Math.sin(time * 0.95) * 0.085;
    const breathX = Math.cos(time * 0.62) * 0.03;

    if (maneuverT <= 0.001 || maneuverT >= 0.999) {
      dropletCarrier.position.set(P0.x + breathX, P0.y + breathY, P0.z);
      dropletCarrier.quaternion.copy(idleQuat);
      // Subtle slow eerie roll/tilt
      dropletCarrier.rotateZ(Math.sin(time * 0.5) * 0.04);

      for (const m of segMats) m.uniforms.uOpacity.value = 0.0;
    } else {
      // Sharp inertialess right-angle maneuver with ZERO deceleration at vertices!
      // Phase windows:
      // [0.00 - 0.14]: charge & lock
      // [0.14 - 0.34]: Leg 0 (P0 -> P1) linear instant snap
      // [0.34 - 0.54]: Leg 1 (P1 -> P2) 90-degree sharp break
      // [0.54 - 0.72]: Leg 2 (P2 -> P3) acute sharp break
      // [0.72 - 0.88]: Leg 3 (P3 -> P0) return to hover
      // [0.88 - 1.00]: plasma trace lingers and fades
      let activeLeg = -1;
      let legFrac = 0;

      if (maneuverT < 0.14) {
        tmpPos.copy(P0);
        tmpPos.y += breathY;
        dropletCarrier.position.copy(tmpPos);
        dropletCarrier.quaternion.copy(idleQuat);
      } else if (maneuverT < 0.34) {
        activeLeg = 0;
        legFrac = (maneuverT - 0.14) / 0.20;
      } else if (maneuverT < 0.54) {
        activeLeg = 1;
        legFrac = (maneuverT - 0.34) / 0.20;
      } else if (maneuverT < 0.72) {
        activeLeg = 2;
        legFrac = (maneuverT - 0.54) / 0.18;
      } else if (maneuverT < 0.88) {
        activeLeg = 3;
        legFrac = (maneuverT - 0.72) / 0.16;
      } else {
        dropletCarrier.position.set(P0.x + breathX, P0.y + breathY, P0.z);
        dropletCarrier.quaternion.copy(idleQuat);
      }

      if (activeLeg >= 0) {
        const [a, b] = segPairs[activeLeg];
        tmpPos.lerpVectors(a, b, legFrac);
        dropletCarrier.position.copy(tmpPos);

        // Snap nose instantly to exact linear velocity vector (zero turn-arc inertia!)
        tmpDir.copy(b);
        tmpMat.lookAt(tmpDir, a, upVec);
        tmpQuat.setFromRotationMatrix(tmpMat);
        dropletCarrier.quaternion.copy(tmpQuat);
      }

      // Compute plasma trace fade per completed or active leg
      const legEnds = [0.34, 0.54, 0.72, 0.88];
      const legStarts = [0.14, 0.34, 0.54, 0.72];
      for (let i = 0; i < 4; i++) {
        if (maneuverT < legStarts[i]) {
          segMats[i].uniforms.uOpacity.value = 0.0;
        } else if (maneuverT <= legEnds[i]) {
          segMats[i].uniforms.uOpacity.value = 0.92;
        } else {
          const age = (maneuverT - legEnds[i]) / (1.0 - legEnds[i] + 0.05);
          segMats[i].uniforms.uOpacity.value = Math.max(0, 0.88 * (1.0 - age));
        }
      }
    }

    // Icy-blue tail halo ring pulse (brighter during maneuver & surge)
    const activeFlare = maneuverT > 0.01 && maneuverT < 0.92 ? 1.0 : 0.0;
    const pulse = 0.82 + 0.18 * Math.sin(time * 4.2);
    tailHalo.scale.setScalar(0.95 + 0.12 * Math.sin(time * 3.1) + activeFlare * 0.45);
    tailHaloOuter.scale.setScalar(1.0 + 0.16 * Math.cos(time * 2.5) + activeFlare * 0.65);
    haloMat.opacity = Math.min(1.0, (0.68 + activeFlare * 0.3 + surge * 0.2) * pulse);
    outerHaloMat.opacity = Math.min(0.75, (0.28 + activeFlare * 0.32 + surge * 0.18) * pulse);
    tailTipMat.emissiveIntensity = 1.9 + activeFlare * 1.8 + surge * 0.9;
    tailLight.intensity = 2.6 + activeFlare * 4.5 + surge * 2.0;
  }

  return {
    group,
    dropletMesh,
    update,
    getWorldPosition(target: THREE.Vector3) {
      return dropletCarrier.getWorldPosition(target);
    },
    worldAnchors: {
      dropletBody: anchorDroplet,
    },
  };
}
