import * as THREE from 'three';
import type { ProceduralTextures } from './textures';
import {
  CUT_MAX,
  CUT_MIN,
  HULL_INNER_R,
  HULL_OUTER_R,
  RIVER_WATER_H,
  RIVER_WATER_R,
  SOLID_ARC,
  SOLID_START,
  STATION_HALF_LEN,
  STATION_LENGTH,
  TERRAIN_BASE_R,
  VALLEY_HALF_LEN,
  cylPoint,
  getRiverCenterX,
  getRiverHalfWidth,
  getRoadFactor,
  getTerrainHeight,
  hash2,
  lerp,
} from './valleyMath';

export interface StationCounts {
  instanceCount: number;
  houseCount: number;
  barnCount: number;
  towerCount: number;
  bridgeCount: number;
  treeCount: number;
  lampCount: number;
  shuttleCount: number;
}

export interface CooperStationSystem {
  root: THREE.Group;
  counts: StationCounts;
  anchors: Record<string, THREE.Object3D>;
  solarLights: THREE.PointLight[];
  update: (
    simTime: number,
    drumAngle: number,
    explodeFactor: number,
    blueshiftMix: number,
    nightMix: number,
    surgeIntensity: number
  ) => void;
  dispose: () => void;
}

interface CutawayUniforms {
  uDrumAngle: { value: number };
  uCutMin: { value: number };
  uCutMax: { value: number };
}

/** Attach GPU cutaway clip in station-local angle frame to a continuous MeshStandardMaterial */
function attachSurfaceCutaway(
  mat: THREE.MeshStandardMaterial,
  sharedUniforms: CutawayUniforms,
  cacheKey: string
): void {
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDrumAngle = sharedUniforms.uDrumAngle;
    shader.uniforms.uCutMin = sharedUniforms.uCutMin;
    shader.uniforms.uCutMax = sharedUniforms.uCutMax;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uDrumAngle;
varying vec2 vCutYZ;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float _ca = cos(uDrumAngle);
float _sa = sin(uDrumAngle);
vCutYZ = vec2(position.y * _ca - position.z * _sa, position.y * _sa + position.z * _ca);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uCutMin;
uniform float uCutMax;
varying vec2 vCutYZ;`
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
float _cutAng = atan(vCutYZ.x, vCutYZ.y);
if (_cutAng > uCutMin && _cutAng < uCutMax) discard;`
      );
  };
}

/** Attach GPU cutaway culling based on instance origin to an InstancedMesh MeshStandardMaterial */
function attachInstancedCutaway(
  mat: THREE.MeshStandardMaterial,
  sharedUniforms: CutawayUniforms,
  cacheKey: string
): void {
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDrumAngle = sharedUniforms.uDrumAngle;
    shader.uniforms.uCutMin = sharedUniforms.uCutMin;
    shader.uniforms.uCutMax = sharedUniforms.uCutMax;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uDrumAngle;
uniform float uCutMin;
uniform float uCutMax;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
vec3 _ic = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
float _ca = cos(uDrumAngle);
float _sa = sin(uDrumAngle);
float _cy = _ic.y * _ca - _ic.z * _sa;
float _cz = _ic.y * _sa + _ic.z * _ca;
float _ang = atan(_cy, _cz);
// Smooth scale-tuck inside the 3-degree bezel rail margin to avoid popping or half-sliced roofs
float _edgeLow = smoothstep(uCutMin - 0.015, uCutMin - 0.075, _ang);
float _edgeHigh = smoothstep(uCutMax + 0.015, uCutMax + 0.075, _ang);
float _vis = max(_edgeLow, _edgeHigh);
transformed *= _vis;
#endif`
      );
  };
}

/** Build a thick partial cylindrical shell (240-deg cutaway manifold) aligned along local X-axis */
function buildThickArcShellGeometry(
  length: number,
  rInner: number,
  rOuter: number,
  thetaStart: number,
  thetaArc: number,
  segX: number,
  segT: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const halfL = length * 0.5;

  const pushSurface = (radius: number, outward: boolean) => {
    const base = positions.length / 3;
    for (let it = 0; it <= segT; it++) {
      const vt = it / segT;
      const th = thetaStart + vt * thetaArc;
      const sinT = Math.sin(th);
      const cosT = Math.cos(th);
      for (let ix = 0; ix <= segX; ix++) {
        const ux = ix / segX;
        const x = -halfL + ux * length;
        positions.push(x, radius * sinT, radius * cosT);
        const sgn = outward ? 1 : -1;
        normals.push(0, sgn * sinT, sgn * cosT);
        uvs.push(ux, vt);
      }
    }
    const stride = segX + 1;
    for (let it = 0; it < segT; it++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = base + it * stride + ix;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        if (outward) {
          indices.push(a, b, d, a, d, c);
        } else {
          indices.push(a, d, b, a, c, d);
        }
      }
    }
  };

  pushSurface(rOuter, true);
  pushSurface(rInner, false);

  // Longitudinal cutaway edge walls at thetaStart and thetaStart + thetaArc
  const pushCutWall = (th: number, flip: boolean) => {
    const base = positions.length / 3;
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    const nx = 0;
    const ny = (flip ? 1 : -1) * cosT;
    const nz = (flip ? -1 : 1) * sinT;

    for (let ix = 0; ix <= segX; ix++) {
      const ux = ix / segX;
      const x = -halfL + ux * length;
      positions.push(x, rInner * sinT, rInner * cosT);
      normals.push(nx, ny, nz);
      uvs.push(ux, 0);

      positions.push(x, rOuter * sinT, rOuter * cosT);
      normals.push(nx, ny, nz);
      uvs.push(ux, 1);
    }

    for (let ix = 0; ix < segX; ix++) {
      const a = base + ix * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (flip) {
        indices.push(a, c, d, a, d, b);
      } else {
        indices.push(a, d, c, a, b, d);
      }
    }
  };

  pushCutWall(thetaStart, false);
  pushCutWall(thetaStart + thetaArc, true);

  // Endcap annular rims at x = -halfL and x = +halfL
  const pushEndCap = (xPos: number, dirX: number) => {
    const base = positions.length / 3;
    for (let it = 0; it <= segT; it++) {
      const vt = it / segT;
      const th = thetaStart + vt * thetaArc;
      const sinT = Math.sin(th);
      const cosT = Math.cos(th);

      positions.push(xPos, rInner * sinT, rInner * cosT);
      normals.push(dirX, 0, 0);
      uvs.push(0, vt);

      positions.push(xPos, rOuter * sinT, rOuter * cosT);
      normals.push(dirX, 0, 0);
      uvs.push(1, vt);
    }
    for (let it = 0; it < segT; it++) {
      const a = base + it * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (dirX > 0) {
        indices.push(a, b, d, a, d, c);
      } else {
        indices.push(a, d, b, a, c, d);
      }
    }
  };

  pushEndCap(-halfL, -1);
  pushEndCap(halfL, 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Build the 360-degree inverted pastoral valley terrain mesh inside the cylinder */
function buildInvertedTerrainGeometry(segX = 156, segT = 176): THREE.BufferGeometry {
  const positions = new Float32Array((segX + 1) * (segT + 1) * 3);
  const uvs = new Float32Array((segX + 1) * (segT + 1) * 2);
  const indices: number[] = [];

  let ptr = 0;
  let uvPtr = 0;
  for (let it = 0; it <= segT; it++) {
    const vt = it / segT;
    const theta = vt * Math.PI * 2;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    for (let ix = 0; ix <= segX; ix++) {
      const ux = ix / segX;
      const x = (ux * 2 - 1) * VALLEY_HALF_LEN;
      const h = getTerrainHeight(x, theta);
      const r = TERRAIN_BASE_R - h;

      positions[ptr++] = x;
      positions[ptr++] = r * sinT;
      positions[ptr++] = r * cosT;

      uvs[uvPtr++] = ux;
      uvs[uvPtr++] = vt;
    }
  }

  const stride = segX + 1;
  for (let it = 0; it < segT; it++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = it * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // Winding facing radially INWARD toward the cylinder axis
      indices.push(a, d, b, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Build the 360-degree curved reflective sky-river water ribbon nestled into the riverbed */
function buildSkyRiverGeometry(segW = 12, segT = 220): THREE.BufferGeometry {
  const positions = new Float32Array((segW + 1) * (segT + 1) * 3);
  const normals = new Float32Array((segW + 1) * (segT + 1) * 3);
  const uvs = new Float32Array((segW + 1) * (segT + 1) * 2);
  const indices: number[] = [];

  let pPtr = 0;
  let nPtr = 0;
  let uvPtr = 0;
  for (let it = 0; it <= segT; it++) {
    const vt = it / segT;
    const theta = vt * Math.PI * 2;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const cx = getRiverCenterX(theta);
    const hw = getRiverHalfWidth(theta) * 1.18;

    for (let iw = 0; iw <= segW; iw++) {
      const uw = iw / segW;
      const x = cx + (uw * 2 - 1) * hw;
      positions[pPtr++] = x;
      positions[pPtr++] = RIVER_WATER_R * sinT;
      positions[pPtr++] = RIVER_WATER_R * cosT;

      // Facing radially inward toward the central solar light core
      normals[nPtr++] = 0;
      normals[nPtr++] = -sinT;
      normals[nPtr++] = -cosT;

      uvs[uvPtr++] = uw;
      uvs[uvPtr++] = vt;
    }
  }

  const stride = segW + 1;
  for (let it = 0; it < segT; it++) {
    for (let iw = 0; iw < segW; iw++) {
      const a = it * stride + iw;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, d, b, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Build a detailed Interstellar-inspired Ranger Orbital Shuttle (sleek faceted lifting body + GLSL feathered plasma jets) */
function createRangerShuttle(
  id: number,
  whiteMat: THREE.MeshStandardMaterial,
  darkMat: THREE.MeshStandardMaterial,
  canopyMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial
): {
  group: THREE.Group;
  plumeL: THREE.Mesh;
  plumeR: THREE.Mesh;
  strobeL: THREE.Mesh;
  strobeR: THREE.Mesh;
  plumeUniforms: {
    uColorCore: { value: THREE.Color };
    uColorOuter: { value: THREE.Color };
    uOpacity: { value: number };
    uTime: { value: number };
  };
} {
  const group = new THREE.Group();
  group.name = `RangerShuttle_${id}`;

  // Faceted lifting-body wedge fuselage (length ~2.4 along +Z forward)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, 1.38);
  hullShape.lineTo(0.40, 0.56);
  hullShape.lineTo(0.90, -0.78);
  hullShape.lineTo(0.76, -1.05);
  hullShape.lineTo(-0.76, -1.05);
  hullShape.lineTo(-0.90, -0.78);
  hullShape.lineTo(-0.40, 0.56);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.20,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI * 0.5);
  hullGeo.translate(0, 0.10, 0);

  const dorsalMesh = new THREE.Mesh(hullGeo, whiteMat);
  dorsalMesh.castShadow = true;
  group.add(dorsalMesh);

  // Dark carbon thermal heat-shield underbelly & leading-edge trim
  const bellyGeo = new THREE.BoxGeometry(1.44, 0.08, 1.94);
  const bellyMesh = new THREE.Mesh(bellyGeo, darkMat);
  bellyMesh.position.set(0, -0.14, -0.06);
  group.add(bellyMesh);

  // Sleek dark carbon chine stripes flanking dorsal hull (Interstellar Ranger signature!)
  const stripeGeo = new THREE.BoxGeometry(0.10, 0.05, 1.56);
  const stripeL = new THREE.Mesh(stripeGeo, darkMat);
  stripeL.position.set(-0.56, 0.14, -0.24);
  stripeL.rotation.y = 0.28;
  const stripeR = new THREE.Mesh(stripeGeo, darkMat);
  stripeR.position.set(0.56, 0.14, -0.24);
  stripeR.rotation.y = -0.28;
  group.add(stripeL, stripeR);

  // Dorsal spine cabin fairing + Endurance circular docking airlock ring
  const spineGeo = new THREE.BoxGeometry(0.42, 0.12, 1.32);
  const spineMesh = new THREE.Mesh(spineGeo, whiteMat);
  spineMesh.position.set(0, 0.18, -0.18);
  group.add(spineMesh);

  const hatchRingGeo = new THREE.TorusGeometry(0.14, 0.025, 8, 20);
  hatchRingGeo.rotateX(Math.PI * 0.5);
  const hatchRing = new THREE.Mesh(hatchRingGeo, darkMat);
  hatchRing.position.set(0, 0.25, -0.34);
  group.add(hatchRing);

  // Sculpted faceted dark cockpit canopy + window mullions
  const canopyFrame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.52), darkMat);
  canopyFrame.position.set(0, 0.19, 0.44);
  canopyFrame.rotation.x = 0.26;
  group.add(canopyFrame);

  const canopyGlass = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.42), canopyMat);
  canopyGlass.position.set(0, 0.21, 0.46);
  canopyGlass.rotation.x = 0.26;
  group.add(canopyGlass);

  // Gold foil aft thermal manifold collar
  const aftManifold = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.20, 0.18), goldMat);
  aftManifold.position.set(0, 0.0, -1.04);
  group.add(aftManifold);

  // Twin aft plasma-aerospike nozzles
  const nozzleGeo = new THREE.CylinderGeometry(0.10, 0.14, 0.22, 12);
  nozzleGeo.rotateX(Math.PI * 0.5);
  const nozL = new THREE.Mesh(nozzleGeo, darkMat);
  nozL.position.set(-0.33, -0.01, -1.16);
  const nozR = new THREE.Mesh(nozzleGeo, darkMat);
  nozR.position.set(0.33, -0.01, -1.16);
  group.add(nozL, nozR);

  // Wingtip canted vertical stabilizers
  const finGeo = new THREE.BoxGeometry(0.055, 0.24, 0.52);
  const finL = new THREE.Mesh(finGeo, darkMat);
  finL.position.set(-0.86, 0.06, -0.78);
  finL.rotation.z = 0.28;
  const finR = new THREE.Mesh(finGeo, darkMat);
  finR.position.set(0.86, 0.06, -0.78);
  finR.rotation.z = -0.28;
  group.add(finL, finR);

  // Custom GLSL feathered plasma thruster plume (smooth radial & axial falloff, zero harsh cone edge!)
  const plumeGeo = new THREE.ConeGeometry(0.15, 1.75, 16, 1, true);
  plumeGeo.rotateX(-Math.PI * 0.5);
  plumeGeo.translate(0, 0, -0.875);

  const plumeUniforms = {
    uColorCore: { value: new THREE.Color('#e8f7ff') },
    uColorOuter: { value: new THREE.Color('#5fbaff') },
    uOpacity: { value: 0.72 },
    uTime: { value: 0 },
  };

  const plumeMat = new THREE.ShaderMaterial({
    uniforms: plumeUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uColorCore;
      uniform vec3 uColorOuter;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        // vUv.y = 0 at nozzle base, 1 at tapered tip
        float axial = pow(max(1.0 - vUv.y, 0.0), 1.85) * smoothstep(0.0, 0.08, vUv.y);
        float center = pow(max(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.0), 1.55);
        float machDiamond = 0.82 + 0.18 * sin(vUv.y * 28.0 - uTime * 32.0);
        float intensity = axial * center * machDiamond;
        vec3 col = mix(uColorOuter, uColorCore, smoothstep(0.18, 0.78, intensity));
        float a = clamp(intensity * uOpacity * 1.45, 0.0, 1.0);
        if (a < 0.01) discard;
        gl_FragColor = vec4(col * (1.05 + intensity * 0.65), a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const plumeL = new THREE.Mesh(plumeGeo, plumeMat);
  plumeL.position.set(-0.33, -0.01, -1.24);
  plumeL.renderOrder = 12;
  const plumeR = new THREE.Mesh(plumeGeo, plumeMat);
  plumeR.position.set(0.33, -0.01, -1.24);
  plumeR.renderOrder = 12;
  group.add(plumeL, plumeR);

  // Wingtip navigation strobes (coral amber + ice blue — zero neon green!)
  const strobeGeo = new THREE.SphereGeometry(0.04, 8, 8);
  const strobeL = new THREE.Mesh(
    strobeGeo,
    new THREE.MeshBasicMaterial({ color: '#ff8a47' })
  );
  strobeL.position.set(-0.90, 0.16, -0.82);
  const strobeR = new THREE.Mesh(
    strobeGeo,
    new THREE.MeshBasicMaterial({ color: '#78d2ff' })
  );
  strobeR.position.set(0.90, 0.16, -0.82);
  group.add(strobeL, strobeR);

  return { group, plumeL, plumeR, strobeL, strobeR, plumeUniforms };
}

/** Build a radially-inward orthonormal transform matrix on the inner cylinder wall */
function makeInwardMatrix(
  x: number,
  theta: number,
  radius: number,
  yaw: number,
  sx: number,
  sy: number,
  sz: number
): THREE.Matrix4 {
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  // Radially inward UP vector pointing straight toward the central cylinder axis
  const up = new THREE.Vector3(0, -sinT, -cosT);
  const tX = new THREE.Vector3(1, 0, 0);
  const tTheta = new THREE.Vector3(0, cosT, -sinT);

  const cy = Math.cos(yaw);
  const syaw = Math.sin(yaw);

  const right = new THREE.Vector3()
    .addScaledVector(tX, cy)
    .addScaledVector(tTheta, syaw);
  const forward = new THREE.Vector3()
    .addScaledVector(tX, -syaw)
    .addScaledVector(tTheta, cy);

  const m = new THREE.Matrix4();
  m.makeBasis(
    right.multiplyScalar(sx),
    up.clone().multiplyScalar(sy),
    forward.multiplyScalar(sz)
  );
  m.setPosition(x, radius * sinT, radius * cosT);
  return m;
}

export function createCooperStation(textures: ProceduralTextures): CooperStationSystem {
  const root = new THREE.Group();
  root.name = 'CooperStationRoot';
  // Balanced foreground lower-right composition leaving Gargantua 100% unobstructed upper-left!
  root.position.set(4.1, -3.5, 1.5);
  root.rotation.set(0.05, -0.32, 0.10);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // Shared GPU cutaway uniforms for continuously rotating interior valley & instances
  const cutUniforms: CutawayUniforms = {
    uDrumAngle: { value: 0 },
    uCutMin: { value: CUT_MIN },
    uCutMax: { value: CUT_MAX },
  };

  // =========================================================================
  // Shared Aerospace Materials (Procedural Canvas2D PBR — ZERO transmission!)
  // =========================================================================
  const hullMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#c5ccd6'),
      map: textures.hull.map,
      normalMap: textures.hull.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: textures.hull.roughnessMap,
      roughness: 0.72,
      metalness: 0.72,
      emissive: new THREE.Color('#ffbe6b'),
      emissiveMap: textures.hull.emissiveMap,
      emissiveIntensity: 0.9,
      envMapIntensity: 1.15,
    })
  );

  const darkTiMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#3e4652'),
      roughness: 0.44,
      metalness: 0.84,
      envMapIntensity: 1.25,
    })
  );

  const satinTiMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#9ea7b4'),
      roughness: 0.36,
      metalness: 0.78,
      envMapIntensity: 1.2,
    })
  );

  const goldFoilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f0be58'),
      map: textures.goldFoil.map,
      normalMap: textures.goldFoil.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: textures.goldFoil.roughnessMap,
      roughness: 0.34,
      metalness: 0.92,
      envMapIntensity: 1.45,
    })
  );

  const mirrorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ece5d8'),
      map: textures.mirror.map,
      normalMap: textures.mirror.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: textures.mirror.roughnessMap,
      roughness: 0.22,
      metalness: 0.92,
      envMapIntensity: 1.65,
    })
  );

  const amberGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f2a83b'),
      emissive: new THREE.Color('#f2a83b'),
      emissiveIntensity: 2.2,
      roughness: 0.25,
      metalness: 0.1,
    })
  );

  const iceGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#82d0ff'),
      emissive: new THREE.Color('#6bc6ff'),
      emissiveIntensity: 2.0,
      roughness: 0.25,
      metalness: 0.1,
    })
  );

  const coralGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e0622d'),
      emissive: new THREE.Color('#e0622d'),
      emissiveIntensity: 1.85,
      roughness: 0.3,
      metalness: 0.1,
    })
  );

  // =========================================================================
  // 1. OUTER ARMORED TITANIUM-COMPOSITE HULL (240° Cutaway Shell + Ribs + Gyros)
  // =========================================================================
  const outerHullGroup = new THREE.Group();
  outerHullGroup.name = 'OuterArmoredHull';
  root.add(outerHullGroup);

  const mainShellGeo = trackGeo(
    buildThickArcShellGeometry(
      STATION_LENGTH,
      HULL_INNER_R,
      HULL_OUTER_R,
      SOLID_START,
      SOLID_ARC,
      36,
      72
    )
  );
  const mainShellMesh = new THREE.Mesh(mainShellGeo, hullMat);
  mainShellMesh.castShadow = true;
  mainShellMesh.receiveShadow = true;
  outerHullGroup.add(mainShellMesh);

  // 13 Heavy Machined Circumferential Hoop Ribs along the 240° armored exterior
  const ribPositionsX = [-12.2, -10.2, -8.2, -6.2, -4.2, -2.1, 0, 2.1, 4.2, 6.2, 8.2, 10.2, 12.2];
  const hoopRibGeo = trackGeo(
    buildThickArcShellGeometry(0.44, HULL_OUTER_R - 0.04, HULL_OUTER_R + 0.36, SOLID_START - 0.01, SOLID_ARC + 0.02, 2, 64)
  );
  for (let i = 0; i < ribPositionsX.length; i++) {
    const rib = new THREE.Mesh(hoopRibGeo, i % 3 === 0 ? satinTiMat : darkTiMat);
    rib.position.x = ribPositionsX[i];
    rib.castShadow = true;
    rib.receiveShadow = true;
    outerHullGroup.add(rib);
  }

  // Two colossal full-360° structural end-frame rings framing the habitat cylinder ends
  const endRingGeo = trackGeo(new THREE.TorusGeometry(HULL_OUTER_R + 0.12, 0.32, 16, 84));
  endRingGeo.rotateY(Math.PI * 0.5);
  const endRingPos = new THREE.Mesh(endRingGeo, satinTiMat);
  endRingPos.position.x = STATION_HALF_LEN - 0.15;
  endRingPos.castShadow = true;
  const endRingNeg = new THREE.Mesh(endRingGeo, satinTiMat);
  endRingNeg.position.x = -STATION_HALF_LEN + 0.15;
  endRingNeg.castShadow = true;
  outerHullGroup.add(endRingPos, endRingNeg);

  // Gold MLI Kapton Thermal Baffle Bays nestled cleanly between exterior hull ribs
  const baffleGeo = trackGeo(
    buildThickArcShellGeometry(1.42, HULL_OUTER_R - 0.01, HULL_OUTER_R + 0.14, SOLID_START + 0.16, SOLID_ARC - 0.32, 4, 44)
  );
  for (const bx of [-9.2, -5.2, -1.05, 3.15, 7.2, 11.2]) {
    const baffle = new THREE.Mesh(baffleGeo, goldFoilMat);
    baffle.position.x = bx;
    baffle.receiveShadow = true;
    outerHullGroup.add(baffle);
  }

  // Longitudinal Structural Spine Keels along solid hull exterior
  const keelAngles = [112, 148, 185, 222, 258, 294].map((d) => (d * Math.PI) / 180);
  const keelGeo = trackGeo(new THREE.BoxGeometry(STATION_LENGTH - 0.8, 0.34, 0.42));
  for (const ka of keelAngles) {
    const keel = new THREE.Mesh(keelGeo, darkTiMat);
    const r = HULL_OUTER_R + 0.22;
    keel.position.set(0, r * Math.sin(ka), r * Math.cos(ka));
    keel.rotation.x = -ka;
    keel.castShadow = true;
    outerHullGroup.add(keel);
  }

  // Chamfered Cutaway Section Frame Bezels (lining top +80° and bottom -40° cutaway rims)
  const bezelMainGeo = trackGeo(new THREE.BoxGeometry(STATION_LENGTH + 0.1, 0.34, 0.62));
  const bezelTrimGeo = trackGeo(new THREE.BoxGeometry(STATION_LENGTH - 0.4, 0.09, 0.12));
  for (const edgeAng of [CUT_MIN, CUT_MAX]) {
    const bezelHolder = new THREE.Group();
    const rMid = (HULL_INNER_R + HULL_OUTER_R) * 0.5 + 0.02;
    bezelHolder.position.set(0, rMid * Math.sin(edgeAng), rMid * Math.cos(edgeAng));
    bezelHolder.rotation.x = -edgeAng;

    const mainBeam = new THREE.Mesh(bezelMainGeo, darkTiMat);
    mainBeam.castShadow = true;
    mainBeam.receiveShadow = true;
    bezelHolder.add(mainBeam);

    const goldLiner = new THREE.Mesh(bezelTrimGeo, goldFoilMat);
    goldLiner.position.set(0, edgeAng === CUT_MAX ? -0.16 : 0.16, -0.14);
    bezelHolder.add(goldLiner);

    // Subtle warm recessed frame guide strips along cutaway edge
    const lightStripGeo = trackGeo(new THREE.BoxGeometry(STATION_LENGTH - 2.0, 0.04, 0.05));
    const lightStrip = new THREE.Mesh(lightStripGeo, amberGlowMat);
    lightStrip.position.set(0, edgeAng === CUT_MAX ? -0.17 : 0.17, 0.16);
    bezelHolder.add(lightStrip);

    outerHullGroup.add(bezelHolder);
  }

  // 2 External Counter-Rotating Stabilizer Gyro Rings (spin opposite to the habitat drum!)
  const counterGyroGroup = new THREE.Group();
  counterGyroGroup.name = 'CounterRotatingGyroRings';
  outerHullGroup.add(counterGyroGroup);

  const gyroTorusGeo = trackGeo(new THREE.TorusGeometry(HULL_OUTER_R + 0.78, 0.16, 12, 96));
  gyroTorusGeo.rotateY(Math.PI * 0.5);
  const gyroPodGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.32, 0.48));
  const beaconGeo = trackGeo(new THREE.SphereGeometry(0.085, 10, 10));

  const gyroRings: THREE.Group[] = [];
  for (const gx of [-11.3, 11.3]) {
    const ringGrp = new THREE.Group();
    ringGrp.position.x = gx;

    const mainTorus = new THREE.Mesh(gyroTorusGeo, satinTiMat);
    mainTorus.castShadow = true;
    ringGrp.add(mainTorus);

    // 12 Counter-weight thruster pods + warm amber / ice-blue nav beacons around the gyro ring
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const rPod = HULL_OUTER_R + 0.78;
      const pod = new THREE.Mesh(gyroPodGeo, k % 2 === 0 ? darkTiMat : goldFoilMat);
      pod.position.set(0, rPod * Math.sin(a), rPod * Math.cos(a));
      pod.rotation.x = -a;
      ringGrp.add(pod);

      if (k % 3 === 0) {
        const bMesh = new THREE.Mesh(beaconGeo, k % 6 === 0 ? amberGlowMat : iceGlowMat);
        bMesh.position.set(0, (rPod + 0.24) * Math.sin(a), (rPod + 0.24) * Math.cos(a));
        ringGrp.add(bMesh);
      }
    }

    counterGyroGroup.add(ringGrp);
    gyroRings.push(ringGrp);
  }

  // =========================================================================
  // 2. COLOSSAL HINGED SOLAR MIRROR-PANEL SHUTTERS (Flanking the 120° Cutaway)
  // =========================================================================
  const mirrorWingsGroup = new THREE.Group();
  mirrorWingsGroup.name = 'MirrorShutterWings';
  root.add(mirrorWingsGroup);

  const buildMirrorWing = (hingeAngle: number, flareDeg: number, trussSide: number): THREE.Group => {
    const wingPivot = new THREE.Group();
    const rHinge = HULL_OUTER_R + 0.14;
    wingPivot.position.set(0, rHinge * Math.sin(hingeAngle), rHinge * Math.cos(hingeAngle));

    // Under rotation.x = -alpha, local +Z points strictly outward at cylindrical angle alpha!
    const alpha = hingeAngle + THREE.MathUtils.degToRad(flareDeg);
    wingPivot.rotation.x = -alpha;

    const wingLen = 23.4;
    const wingW = 3.55;

    // Reflective multi-panel mirror sheet extending cleanly outward along +Z
    const panelGeo = trackGeo(new THREE.BoxGeometry(wingLen, 0.11, wingW));
    const panel = new THREE.Mesh(panelGeo, mirrorMat);
    panel.position.set(0, 0, wingW * 0.5 + 0.22);
    panel.castShadow = true;
    panel.receiveShadow = true;
    wingPivot.add(panel);

    // Outer perimeter titanium frame rails
    const railLongGeo = trackGeo(new THREE.BoxGeometry(wingLen + 0.3, 0.22, 0.22));
    const railInner = new THREE.Mesh(railLongGeo, darkTiMat);
    railInner.position.set(0, trussSide * 0.04, 0.22);
    const railOuter = new THREE.Mesh(railLongGeo, satinTiMat);
    railOuter.position.set(0, trussSide * 0.04, wingW + 0.25);
    wingPivot.add(railInner, railOuter);

    // 7 Transverse backing truss ribs + gold thermal hinge actuators
    const ribCrossGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.26, wingW + 0.24));
    const hingeBootGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.58, 10));
    hingeBootGeo.rotateZ(Math.PI * 0.5);

    for (let i = 0; i < 7; i++) {
      const rx = -wingLen * 0.47 + (i / 6) * (wingLen * 0.94);
      const rib = new THREE.Mesh(ribCrossGeo, darkTiMat);
      rib.position.set(rx, trussSide * 0.13, wingW * 0.5 + 0.22);
      wingPivot.add(rib);

      const hinge = new THREE.Mesh(hingeBootGeo, goldFoilMat);
      hinge.position.set(rx, 0, 0);
      wingPivot.add(hinge);
    }

    return wingPivot;
  };

  // Top shutter (+80°) flares gracefully back-upward to +112°; Bottom shutter (-40°) flares outward to -66°
  const upperWing = buildMirrorWing(CUT_MAX, 32, 1);
  const lowerWing = buildMirrorWing(CUT_MIN, -26, -1);
  mirrorWingsGroup.add(upperWing, lowerWing);

  // =========================================================================
  // 3. STATIONARY AXIAL ZERO-G DOCKING HUB (+X) & AFT STABILIZER SPIRE (-X)
  // =========================================================================
  const dockingHubGroup = new THREE.Group();
  dockingHubGroup.name = 'AxialDockingHub';
  root.add(dockingHubGroup);

  const forwardHub = new THREE.Group();
  forwardHub.name = 'ForwardDockingHub';
  dockingHubGroup.add(forwardHub);

  // Conical stepped forward pressure bulkhead (240° partial endcap so interior remains visible!)
  const buildEndBulkhead = (xBase: number, dir: number): THREE.Group => {
    const grp = new THREE.Group();
    grp.position.x = xBase;

    // Outer stepped transition collar (partial 240° dome cone)
    const step1Geo = trackGeo(
      new THREE.CylinderGeometry(3.8, HULL_OUTER_R - 0.05, 1.85, 56, 1, true, SOLID_START, SOLID_ARC)
    );
    step1Geo.rotateZ(dir > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
    if (dir < 0) step1Geo.rotateX(Math.PI); // align partial theta if mirrored
    // Better: construct explicitly with exact theta alignment via Lathe-like custom geometry?
    // Wait: Three.js CylinderGeometry theta=0 starts at +Z and winds toward +X.
    // Let's build an exact 240° partial conical ring aligned with our (y=r*sinT, z=r*cosT) convention!
    step1Geo.dispose();

    const makePartialCone = (x0: number, r0: number, x1: number, r1: number, mat: THREE.Material) => {
      const segT = 56;
      const pos: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= segT; i++) {
        const th = SOLID_START + (i / segT) * SOLID_ARC;
        const s = Math.sin(th);
        const c = Math.cos(th);
        pos.push(x0, r0 * s, r0 * c);
        pos.push(x1, r1 * s, r1 * c);
      }
      for (let i = 0; i < segT; i++) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        if (dir > 0) idx.push(a, b, d, a, d, c);
        else idx.push(a, d, b, a, c, d);
      }
      const g = trackGeo(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.material = mat;
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    const coneMat = trackMat(hullMat.clone());
    coneMat.side = THREE.DoubleSide;
    grp.add(makePartialCone(0, HULL_OUTER_R, dir * 1.9, 3.65, coneMat));
    grp.add(makePartialCone(dir * 1.9, 3.65, dir * 2.55, 2.45, darkTiMat));

    // Full 360° stationary magnetic bearing isolation collar
    const bearingGeo = trackGeo(new THREE.CylinderGeometry(2.55, 2.55, 0.78, 40));
    bearingGeo.rotateZ(Math.PI * 0.5);
    const bearing = new THREE.Mesh(bearingGeo, darkTiMat);
    bearing.position.x = dir * 2.65;
    bearing.castShadow = true;
    grp.add(bearing);

    // Sculpted interior bulkhead observatory hub (recessed spoked architectural bulkhead facing inside the cylinder!)
    const innerHubX = dir * 2.24;
    const innerRimGeo = trackGeo(new THREE.TorusGeometry(2.38, 0.16, 12, 48));
    innerRimGeo.rotateY(Math.PI * 0.5);
    const innerRimMesh = new THREE.Mesh(innerRimGeo, satinTiMat);
    innerRimMesh.position.set(innerHubX, 0, 0);
    grp.add(innerRimMesh);

    const midRingGeo = trackGeo(new THREE.TorusGeometry(1.42, 0.09, 10, 36));
    midRingGeo.rotateY(Math.PI * 0.5);
    const midRingMesh = new THREE.Mesh(midRingGeo, goldFoilMat);
    midRingMesh.position.set(innerHubX - dir * 0.06, 0, 0);
    grp.add(midRingMesh);

    const coreSocketGeo = trackGeo(new THREE.TorusGeometry(0.58, 0.08, 10, 28));
    coreSocketGeo.rotateY(Math.PI * 0.5);
    const coreSocketMesh = new THREE.Mesh(coreSocketGeo, amberGlowMat);
    coreSocketMesh.position.set(innerHubX - dir * 0.10, 0, 0);
    grp.add(coreSocketMesh);

    // 8 radial interior bulkhead structural spokes framing the solar pipe socket
    const spokeGeo = trackGeo(new THREE.BoxGeometry(0.14, 1.85, 0.11));
    for (let sp = 0; sp < 8; sp++) {
      const sa = (sp / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, satinTiMat);
      spoke.position.set(innerHubX - dir * 0.05, 1.42 * Math.sin(sa), 1.42 * Math.cos(sa));
      spoke.rotation.x = Math.PI * 0.5 - sa;
      grp.add(spoke);
    }

    const goldCollarGeo = trackGeo(new THREE.TorusGeometry(2.58, 0.14, 12, 48));
    goldCollarGeo.rotateY(Math.PI * 0.5);
    const goldCollar = new THREE.Mesh(goldCollarGeo, goldFoilMat);
    goldCollar.position.x = dir * 2.65;
    grp.add(goldCollar);

    // 8 Radial structural buttress struts bracing the endcap to the bearing collar
    const upVec = new THREE.Vector3(0, 1, 0);
    for (let k = 0; k < 8; k++) {
      const a = SOLID_START + ((k + 0.5) / 8) * SOLID_ARC;
      const p0 = new THREE.Vector3(0, (HULL_OUTER_R - 0.15) * Math.sin(a), (HULL_OUTER_R - 0.15) * Math.cos(a));
      const p1 = new THREE.Vector3(dir * 2.45, 2.52 * Math.sin(a), 2.52 * Math.cos(a));
      const delta = new THREE.Vector3().subVectors(p1, p0);
      const len = delta.length();
      const strutGeo = trackGeo(new THREE.BoxGeometry(0.22, len, 0.22));
      const strut = new THREE.Mesh(strutGeo, darkTiMat);
      strut.position.copy(p0).addScaledVector(delta, 0.5);
      strut.quaternion.setFromUnitVectors(upVec, delta.clone().normalize());
      grp.add(strut);
    }

    return grp;
  };

  forwardHub.add(buildEndBulkhead(STATION_HALF_LEN, 1));

  // Forward Zero-G Docking Core (+X = 15.6 .. 20.4)
  const dockCoreGeo = trackGeo(new THREE.CylinderGeometry(1.55, 1.85, 3.6, 24));
  dockCoreGeo.rotateZ(Math.PI * 0.5);
  const dockCore = new THREE.Mesh(dockCoreGeo, hullMat);
  dockCore.position.x = STATION_HALF_LEN + 4.35;
  dockCore.castShadow = true;
  forwardHub.add(dockCore);

  // Illuminated docking collar rings
  const dockGlowRingGeo = trackGeo(new THREE.TorusGeometry(1.68, 0.065, 10, 48));
  dockGlowRingGeo.rotateY(Math.PI * 0.5);
  const dockRing1 = new THREE.Mesh(dockGlowRingGeo, amberGlowMat);
  dockRing1.position.x = STATION_HALF_LEN + 3.5;
  const dockRing2 = new THREE.Mesh(dockGlowRingGeo, iceGlowMat);
  dockRing2.position.x = STATION_HALF_LEN + 5.2;
  forwardHub.add(dockRing1, dockRing2);

  // 4 Radial Zero-G Docking Piers with pressurized Ranger airlock rings
  const pierArmGeo = trackGeo(new THREE.BoxGeometry(0.68, 2.35, 0.62));
  const airlockRingGeo = trackGeo(new THREE.TorusGeometry(0.42, 0.08, 10, 24));
  for (let p = 0; p < 4; p++) {
    const pa = (p * Math.PI) / 2 + Math.PI / 4;
    const pier = new THREE.Group();
    pier.position.set(STATION_HALF_LEN + 4.4, 0, 0);
    pier.rotation.x = pa;

    const arm = new THREE.Mesh(pierArmGeo, satinTiMat);
    arm.position.y = 2.45;
    arm.castShadow = true;
    pier.add(arm);

    const airlock = new THREE.Mesh(airlockRingGeo, darkTiMat);
    airlock.rotation.x = Math.PI * 0.5;
    airlock.position.y = 3.68;
    pier.add(airlock);

    const portLight = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.32, 0.04, 8, 20)),
      p % 2 === 0 ? amberGlowMat : iceGlowMat
    );
    portLight.rotation.x = Math.PI * 0.5;
    portLight.position.y = 3.74;
    pier.add(portLight);

    forwardHub.add(pier);
  }

  // Forward Approach Guidance Halo Ring & Communications Spire
  const approachHaloGeo = trackGeo(new THREE.TorusGeometry(2.65, 0.11, 12, 56));
  approachHaloGeo.rotateY(Math.PI * 0.5);
  const approachHalo = new THREE.Mesh(approachHaloGeo, satinTiMat);
  approachHalo.position.x = STATION_HALF_LEN + 6.45;
  forwardHub.add(approachHalo);

  // 4 slender struts holding the approach halo
  const haloStrutGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 8));
  haloStrutGeo.rotateZ(Math.PI * 0.5);
  for (let s = 0; s < 4; s++) {
    const sa = (s * Math.PI) / 2;
    const st = new THREE.Mesh(haloStrutGeo, darkTiMat);
    st.position.set(STATION_HALF_LEN + 5.65, 2.05 * Math.sin(sa), 2.05 * Math.cos(sa));
    forwardHub.add(st);

    const guideBeacon = new THREE.Mesh(beaconGeo, s % 2 === 0 ? iceGlowMat : amberGlowMat);
    guideBeacon.position.set(STATION_HALF_LEN + 6.55, 2.65 * Math.sin(sa), 2.65 * Math.cos(sa));
    forwardHub.add(guideBeacon);
  }

  // Axial nose sensor mast
  const spireGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.34, 2.4, 12));
  spireGeo.rotateZ(-Math.PI * 0.5);
  const spire = new THREE.Mesh(spireGeo, satinTiMat);
  spire.position.x = STATION_HALF_LEN + 7.25;
  forwardHub.add(spire);

  // Aft (-X) Reactor & Radiator Stabilizer Hub
  const aftHub = new THREE.Group();
  aftHub.name = 'AftStabilizerHub';
  dockingHubGroup.add(aftHub);
  aftHub.add(buildEndBulkhead(-STATION_HALF_LEN, -1));

  const aftCoreGeo = trackGeo(new THREE.CylinderGeometry(1.7, 1.4, 3.9, 24));
  aftCoreGeo.rotateZ(Math.PI * 0.5);
  const aftCore = new THREE.Mesh(aftCoreGeo, darkTiMat);
  aftCore.position.x = -STATION_HALF_LEN - 4.4;
  aftHub.add(aftCore);

  // 6 Aft Thermal Dissipation Radiator Wings with subtle coral-amber heat-exchange veins
  const radFinGeo = trackGeo(new THREE.BoxGeometry(3.2, 2.55, 0.09));
  const radGlowGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.14, 0.11));
  for (let f = 0; f < 6; f++) {
    const fa = (f / 6) * Math.PI * 2;
    const finHolder = new THREE.Group();
    finHolder.position.x = -STATION_HALF_LEN - 4.65;
    finHolder.rotation.x = fa;

    const fin = new THREE.Mesh(radFinGeo, darkTiMat);
    fin.position.y = 2.65;
    finHolder.add(fin);

    const vein = new THREE.Mesh(radGlowGeo, coralGlowMat);
    vein.position.y = 3.25;
    finHolder.add(vein);

    aftHub.add(finHolder);
  }

  // =========================================================================
  // 4. INVERTED-GRAVITY 360° PASTORAL VALLEY SHELL (Continuously Rotating!)
  // =========================================================================
  const landscapeGroup = new THREE.Group();
  landscapeGroup.name = 'InvertedLandscapeShell';
  root.add(landscapeGroup);

  const rotatingDrum = new THREE.Group();
  rotatingDrum.name = 'RotatingHabitatDrum';
  landscapeGroup.add(rotatingDrum);

  // Terrain mesh with procedural patchwork farmland PBR + nighttime emissive glow + GPU cutaway!
  const terrainGeo = trackGeo(buildInvertedTerrainGeometry(156, 176));
  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      map: textures.valley.map,
      normalMap: textures.valley.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: textures.valley.roughnessMap,
      roughness: 0.92,
      metalness: 0.02,
      emissive: new THREE.Color('#ffbe66'),
      emissiveMap: textures.valley.emissiveMap,
      emissiveIntensity: 0.08,
      envMapIntensity: 0.45,
      side: THREE.FrontSide,
    })
  );
  attachSurfaceCutaway(terrainMat, cutUniforms, 'valley-terrain-cutaway');

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  rotatingDrum.add(terrainMesh);

  // Winding 360° Reflective Sky-River Water Ribbon (curves up walls & upside-down overhead!)
  const riverGeo = trackGeo(buildSkyRiverGeometry(12, 220));
  const riverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1d4f7a'),
      normalMap: textures.waterNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.10,
      metalness: 0.78,
      emissive: new THREE.Color('#143554'),
      emissiveIntensity: 0.42,
      envMapIntensity: 2.1,
      side: THREE.FrontSide,
    })
  );
  attachSurfaceCutaway(riverMat, cutUniforms, 'sky-river-cutaway');

  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  riverMesh.receiveShadow = true;
  rotatingDrum.add(riverMesh);

  // Stationary Cutaway Soil-Bedrock Cross-Section End-Walls sealing the 120° cutaway edges
  const soilMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.soilSection.map,
      normalMap: textures.soilSection.normalMap,
      roughnessMap: textures.soilSection.roughnessMap,
      roughness: 0.88,
      metalness: 0.18,
      side: THREE.DoubleSide,
    })
  );

  for (const edgeAng of [CUT_MIN, CUT_MAX]) {
    const wallGeo = trackGeo(new THREE.PlaneGeometry(VALLEY_HALF_LEN * 2, HULL_INNER_R - 5.92, 16, 1));
    const wallMesh = new THREE.Mesh(wallGeo, soilMat);
    const rCenter = (HULL_INNER_R + 5.92) * 0.5;
    wallMesh.position.set(0, rCenter * Math.sin(edgeAng), rCenter * Math.cos(edgeAng));
    // Orient radial height along the cylinder radius
    wallMesh.rotation.x = Math.PI * 0.5 - edgeAng;
    landscapeGroup.add(wallMesh);
  }

  // --- GPU-INSTANCED INVERTED CIVILIZATION (Strictly Oriented Radially Inward!) ---
  const houseBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ede5d6'),
      roughness: 0.76,
      metalness: 0.04,
    })
  );
  const houseRoofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#3b414c'),
      roughness: 0.68,
      metalness: 0.18,
    })
  );
  const houseWinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffda8c'),
      emissive: new THREE.Color('#ffb84d'),
      emissiveIntensity: 0.55,
      roughness: 0.2,
    })
  );
  const barnBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#9a442e'),
      roughness: 0.82,
      metalness: 0.05,
    })
  );
  const siloMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#c8c1b4'),
      roughness: 0.42,
      metalness: 0.58,
    })
  );
  const bridgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d2cab8'),
      roughness: 0.52,
      metalness: 0.35,
    })
  );
  const bridgeArchMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#9ea7b4'),
      roughness: 0.38,
      metalness: 0.78,
      envMapIntensity: 1.2,
    })
  );
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#5a4332'),
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const pineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'), // tinted per-instance with natural forest pine greens
      roughness: 0.86,
      metalness: 0.02,
    })
  );
  const lampPostMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#474f5c'),
      roughness: 0.5,
      metalness: 0.72,
    })
  );
  const lampBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffdb94'),
      emissive: new THREE.Color('#ffbe58'),
      emissiveIntensity: 0.52,
      roughness: 0.18,
    })
  );

  // Apply GPU cutaway clipping to ALL instanced interior materials (including bridge arches!)
  attachInstancedCutaway(houseBodyMat, cutUniforms, 'inst-house-body');
  attachInstancedCutaway(houseRoofMat, cutUniforms, 'inst-house-roof');
  attachInstancedCutaway(houseWinMat, cutUniforms, 'inst-house-win');
  attachInstancedCutaway(barnBodyMat, cutUniforms, 'inst-barn-body');
  attachInstancedCutaway(siloMat, cutUniforms, 'inst-silo');
  attachInstancedCutaway(bridgeMat, cutUniforms, 'inst-bridge');
  attachInstancedCutaway(bridgeArchMat, cutUniforms, 'inst-bridge-arch');
  attachInstancedCutaway(trunkMat, cutUniforms, 'inst-trunk');
  attachInstancedCutaway(pineMat, cutUniforms, 'inst-pine');
  attachInstancedCutaway(lampPostMat, cutUniforms, 'inst-lamppost');
  attachInstancedCutaway(lampBulbMat, cutUniforms, 'inst-lampbulb');

  // Unit geometries anchored cleanly at y = 0 (with -0.05 foundation sink so zero floating on hills!)
  const houseBodyGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.20, 0.21));
  houseBodyGeo.translate(0, 0.07, 0);

  const houseRoofGeo = trackGeo(new THREE.ConeGeometry(0.22, 0.13, 4));
  houseRoofGeo.rotateY(Math.PI * 0.25);
  houseRoofGeo.scale(1.12, 1.0, 0.88);
  houseRoofGeo.translate(0, 0.23, 0);

  const houseWinGeo = trackGeo(new THREE.BoxGeometry(0.30, 0.075, 0.16));
  houseWinGeo.translate(0, 0.10, 0);

  const barnBodyGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.25, 0.24));
  barnBodyGeo.translate(0, 0.09, 0);

  const barnRoofGeo = trackGeo(new THREE.CylinderGeometry(0.13, 0.16, 0.40, 6));
  barnRoofGeo.rotateZ(Math.PI * 0.5);
  barnRoofGeo.translate(0, 0.25, 0);

  const siloGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.38, 10));
  siloGeo.translate(0.25, 0.16, 0.06);

  const towerTankGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.10, 0.14, 10));
  towerTankGeo.translate(0, 0.34, 0);
  const towerLegGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.085, 0.32, 6));
  towerLegGeo.translate(0, 0.12, 0);

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.028, 0.12, 6));
  trunkGeo.translate(0, 0.04, 0);
  const canopyLowGeo = trackGeo(new THREE.ConeGeometry(0.105, 0.22, 7));
  canopyLowGeo.translate(0, 0.16, 0);
  const canopyTopGeo = trackGeo(new THREE.ConeGeometry(0.078, 0.20, 7));
  canopyTopGeo.translate(0, 0.27, 0);

  const lampPostGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.014, 0.18, 5));
  lampPostGeo.translate(0, 0.07, 0);
  const lampBulbGeo = trackGeo(new THREE.SphereGeometry(0.036, 7, 7));
  lampBulbGeo.translate(0, 0.175, 0);

  // Collect deterministic placements strictly synchronized with valleyMath
  const houseMatrices: THREE.Matrix4[] = [];
  const houseColors: THREE.Color[] = [];
  const barnMatrices: THREE.Matrix4[] = [];
  const towerMatrices: THREE.Matrix4[] = [];
  const treeMatrices: THREE.Matrix4[] = [];
  const treeColors: THREE.Color[] = [];
  const lampMatrices: THREE.Matrix4[] = [];

  const isDryLand = (x: number, theta: number, margin = 1.24): boolean => {
    if (Math.abs(x) > VALLEY_HALF_LEN - 0.85) return false;
    const dist = Math.abs(x - getRiverCenterX(theta));
    return dist > getRiverHalfWidth(theta) * margin;
  };

  // 1. Place ~265 White/Timber Pastoral Farmhouses clustered along scenic valleys & roads
  for (let i = 0; i < 620 && houseMatrices.length < 268; i++) {
    const u = hash2(i * 1.73, 4.19);
    const v = hash2(i * 3.17, 9.81);
    const x = (u * 2 - 1) * (VALLEY_HALF_LEN - 1.0);
    const theta = v * Math.PI * 2;
    if (!isDryLand(x, theta, 1.28)) continue;

    // Bias houses gently toward roadside & riverbank settlements
    const road = getRoadFactor(x, theta);
    const rx = getRiverCenterX(theta);
    const nearValley = Math.abs(x - rx) < 4.5 ? 0.55 : 0.25;
    if (hash2(i, 17.3) > nearValley + road * 0.65) continue;

    const h = getTerrainHeight(x, theta);
    const r = TERRAIN_BASE_R - h + 0.04; // sink base 0.04 into hillside
    const scale = 0.78 + hash2(i, 22.1) * 0.54;
    const yaw = hash2(i, 31.4) * Math.PI * 2;
    houseMatrices.push(makeInwardMatrix(x, theta, r, yaw, scale, scale, scale));

    const tint = hash2(i, 41.7);
    const col = new THREE.Color().setRGB(
      lerp(0.86, 0.96, tint),
      lerp(0.82, 0.92, tint),
      lerp(0.75, 0.86, tint)
    );
    houseColors.push(col);
  }

  // 2. Place ~96 Red-Ochre & Timber Barns + Silos
  for (let i = 0; i < 340 && barnMatrices.length < 96; i++) {
    const u = hash2(i * 2.41 + 11, 6.13);
    const v = hash2(i * 5.29 + 3, 14.7);
    const x = (u * 2 - 1) * (VALLEY_HALF_LEN - 1.3);
    const theta = v * Math.PI * 2;
    if (!isDryLand(x, theta, 1.42)) continue;
    const h = getTerrainHeight(x, theta);
    const r = TERRAIN_BASE_R - h + 0.04;
    const scale = 0.82 + hash2(i, 52.3) * 0.42;
    const yaw = hash2(i, 61.9) * Math.PI * 2;
    barnMatrices.push(makeInwardMatrix(x, theta, r, yaw, scale, scale, scale));
  }

  // 3. Place ~56 Miniature Water Towers
  for (let i = 0; i < 200 && towerMatrices.length < 56; i++) {
    const u = hash2(i * 4.13 + 7, 2.83);
    const v = hash2(i * 7.61 + 5, 19.4);
    const x = (u * 2 - 1) * (VALLEY_HALF_LEN - 1.4);
    const theta = v * Math.PI * 2;
    if (!isDryLand(x, theta, 1.48)) continue;
    const h = getTerrainHeight(x, theta);
    const r = TERRAIN_BASE_R - h + 0.03;
    const scale = 0.85 + hash2(i, 73.1) * 0.35;
    towerMatrices.push(makeInwardMatrix(x, theta, r, 0, scale, scale, scale));
  }

  // 4. Place ~1240 Cypress & Pine Tree Clusters along riverbanks, hedgerows & hillsides
  for (let i = 0; i < 2600 && treeMatrices.length < 1240; i++) {
    const u = hash2(i * 1.31 + 29, 8.77);
    const v = hash2(i * 2.89 + 41, 12.33);
    const x = (u * 2 - 1) * (VALLEY_HALF_LEN - 0.65);
    const theta = v * Math.PI * 2;
    if (!isDryLand(x, theta, 1.16)) continue;
    if (getRoadFactor(x, theta) > 0.38) continue;

    const h = getTerrainHeight(x, theta);
    const r = TERRAIN_BASE_R - h + 0.03;
    const sXZ = 0.68 + hash2(i, 81.2) * 0.78;
    const sY = 0.72 + hash2(i, 89.6) * 0.92;
    const yaw = hash2(i, 94.1) * Math.PI * 2;
    treeMatrices.push(makeInwardMatrix(x, theta, r, yaw, sXZ, sY, sXZ));

    // Strictly organic natural botanical forest pine/cypress tones (zero neon!)
    const gRnd = hash2(i, 103.5);
    const treeCol = new THREE.Color().setRGB(
      lerp(0.17, 0.31, gRnd),
      lerp(0.27, 0.42, gRnd),
      lerp(0.18, 0.25, gRnd)
    );
    treeColors.push(treeCol);
  }

  // 5. Place ~380 Golden Curved-Road Streetlamps tracing the 360° river boulevards & ring highways
  const lampCountRing = 95;
  for (let i = 0; i < lampCountRing; i++) {
    const theta = (i / lampCountRing) * Math.PI * 2;
    const rx = getRiverCenterX(theta);
    const rw = getRiverHalfWidth(theta);

    const candidates = [rx + rw + 0.92, rx - rw - 0.98, 8.2, -8.2];
    for (let c = 0; c < candidates.length; c++) {
      const lx = candidates[c];
      if (Math.abs(lx) > VALLEY_HALF_LEN - 0.9) continue;
      if (Math.abs(lx - rx) < rw * 1.1) continue;
      const h = getTerrainHeight(lx, theta);
      const r = TERRAIN_BASE_R - h + 0.02;
      lampMatrices.push(makeInwardMatrix(lx, theta, r, 0, 1, 1, 1));
    }
  }

  // 6. Place 16 Sleek Elevated Arch Bridges spanning cleanly across the winding sky-river!
  const bridgeCount = 16;
  const bridgeDeckGeo = trackGeo(new THREE.BoxGeometry(1.0, 0.045, 0.22));
  bridgeDeckGeo.translate(0, 0.16, 0);
  const bridgeArchGeo = trackGeo(new THREE.TorusGeometry(0.47, 0.026, 7, 16, Math.PI));
  bridgeArchGeo.translate(0, 0.03, 0);
  // Subtle slender warm parapet accent strip (not an oversized neon plank!)
  const bridgeLampGeo = trackGeo(new THREE.BoxGeometry(0.90, 0.018, 0.025));
  bridgeLampGeo.translate(0, 0.20, 0.10);

  const bridgeMatrices: THREE.Matrix4[] = [];
  for (let b = 0; b < bridgeCount; b++) {
    const theta = ((b + 0.35) / bridgeCount) * Math.PI * 2;
    const cx = getRiverCenterX(theta);
    const span = getRiverHalfWidth(theta) * 2.42;
    const r = RIVER_WATER_R;
    bridgeMatrices.push(makeInwardMatrix(cx, theta, r, 0, span, 1.0, 1.0));
  }

  // Instantiate all GPU InstancedMeshes
  const buildInst = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    mats: THREE.Matrix4[],
    colors?: THREE.Color[]
  ): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(geo, mat, mats.length);
    for (let i = 0; i < mats.length; i++) {
      im.setMatrixAt(i, mats[i]);
      if (colors) im.setColorAt(i, colors[i]);
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.frustumCulled = false;
    rotatingDrum.add(im);
    return im;
  };

  buildInst(houseBodyGeo, houseBodyMat, houseMatrices, houseColors);
  buildInst(houseRoofGeo, houseRoofMat, houseMatrices);
  buildInst(houseWinGeo, houseWinMat, houseMatrices);

  buildInst(barnBodyGeo, barnBodyMat, barnMatrices);
  buildInst(barnRoofGeo, houseRoofMat, barnMatrices);
  buildInst(siloGeo, siloMat, barnMatrices);

  buildInst(towerLegGeo, lampPostMat, towerMatrices);
  buildInst(towerTankGeo, siloMat, towerMatrices);

  buildInst(bridgeDeckGeo, bridgeMat, bridgeMatrices);
  buildInst(bridgeArchGeo, bridgeArchMat, bridgeMatrices);
  buildInst(bridgeLampGeo, lampBulbMat, bridgeMatrices);

  buildInst(trunkGeo, trunkMat, treeMatrices);
  buildInst(canopyLowGeo, pineMat, treeMatrices, treeColors);
  buildInst(canopyTopGeo, pineMat, treeMatrices, treeColors);

  buildInst(lampPostGeo, lampPostMat, lampMatrices);
  buildInst(lampBulbGeo, lampBulbMat, lampMatrices);

  // =========================================================================
  // 5. CENTRAL LINEAR SOLAR-PIPE LIGHT CORE & TRANSLUCENT AXIAL CLOUD RIBBON
  // =========================================================================
  const solarCoreGroup = new THREE.Group();
  solarCoreGroup.name = 'CentralSolarLightSpine';
  root.add(solarCoreGroup);

  const solarPipeLen = 23.2;

  // Inner luminous plasma solar-pipe filament (refined architectural proportions — no washout!)
  const solarPipeGeo = trackGeo(new THREE.CylinderGeometry(0.13, 0.13, solarPipeLen, 20));
  solarPipeGeo.rotateZ(Math.PI * 0.5);
  const solarPipeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#fff5dc'),
      emissive: new THREE.Color('#ffd078'),
      emissiveIntensity: 1.75,
      roughness: 0.18,
      metalness: 0.0,
    })
  );
  const solarPipeMesh = new THREE.Mesh(solarPipeGeo, solarPipeMat);
  solarCoreGroup.add(solarPipeMesh);

  // Soft volumetric optical glow sleeve around the solar pipe (custom Fresnel GLSL)
  const haloUniforms = {
    uColor: { value: new THREE.Color('#ffd68a') },
    uOpacity: { value: 0.26 },
  };
  const haloGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.46, solarPipeLen + 0.4, 24, 1, true));
  haloGeo.rotateZ(Math.PI * 0.5);
  const haloMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: haloUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        varying vec2 vUv;
        void main() {
          float centerCore = pow(max(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.0), 2.4);
          float endFade = smoothstep(0.0, 0.09, vUv.y) * smoothstep(1.0, 0.91, vUv.y);
          float a = centerCore * endFade * uOpacity;
          gl_FragColor = vec4(uColor * (1.2 + centerCore * 0.6), a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    })
  );
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.renderOrder = 8;
  solarCoreGroup.add(haloMesh);

  // 12 Helical Gold-Titanium Emitter Containment Rings along the solar spine
  const emitterRingGeo = trackGeo(new THREE.TorusGeometry(0.46, 0.045, 10, 28));
  emitterRingGeo.rotateY(Math.PI * 0.5);
  for (let i = 0; i < 12; i++) {
    const ex = -10.6 + (i / 11) * 21.2;
    const eRing = new THREE.Mesh(emitterRingGeo, i % 2 === 0 ? goldFoilMat : satinTiMat);
    eRing.position.x = ex;
    solarCoreGroup.add(eRing);
  }

  // Delicate Translucent Axial Cloud Ribbon (2 layered wispy volumetric cylindrical shells)
  const cloudUniforms = {
    uTime: { value: 0 },
    uCloudColor: { value: new THREE.Color('#f7efe0') },
    uRimColor: { value: new THREE.Color('#f6b756') },
    uOpacity: { value: 0.34 },
  };

  const cloudMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: cloudUniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform float uTime;
        uniform vec3 uCloudColor;
        uniform vec3 uRimColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.5);
          return fract(p.x * p.y);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = p * 2.04 + vec2(7.1, 3.3);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          // Seamless drifting spiral cloud ribbon along cylinder axis
          float ang = vUv.x * 6.2831853;
          vec2 p = vec2(cos(ang) * 1.4, sin(ang) * 1.4) + vec2(vUv.y * 5.5 - uTime * 0.08, uTime * 0.05);
          float w1 = fbm(p);
          float w2 = fbm(p * 1.9 + vec2(w1 * 1.6, -uTime * 0.04));
          float spiral = 0.5 + 0.5 * sin(ang * 2.0 + vUv.y * 8.0 - uTime * 0.22 + w1 * 3.0);
          float density = smoothstep(0.42, 0.84, w2 * 0.72 + spiral * 0.36);

          float endMask = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
          float fresnel = pow(max(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.0), 0.65);

          float a = density * endMask * fresnel * uOpacity;
          if (a < 0.01) discard;
          vec3 col = mix(uRimColor, uCloudColor, smoothstep(0.45, 0.88, w2));
          gl_FragColor = vec4(col, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const cloudShell1Geo = trackGeo(new THREE.CylinderGeometry(1.55, 1.55, 21.8, 36, 1, true));
  cloudShell1Geo.rotateZ(Math.PI * 0.5);
  const cloudShell1 = new THREE.Mesh(cloudShell1Geo, cloudMat);
  cloudShell1.renderOrder = 9;

  const cloudShell2Geo = trackGeo(new THREE.CylinderGeometry(2.35, 2.35, 20.4, 36, 1, true));
  cloudShell2Geo.rotateZ(Math.PI * 0.5);
  const cloudShell2 = new THREE.Mesh(cloudShell2Geo, cloudMat);
  cloudShell2.rotation.x = 1.4;
  cloudShell2.renderOrder = 9;

  solarCoreGroup.add(cloudShell1, cloudShell2);

  // 3 Interior Linear Solar PointLights lighting the full 360° inverted pastoral valley!
  const solarLights: THREE.PointLight[] = [];
  for (const lx of [-7.8, 0.0, 7.8]) {
    const pl = new THREE.PointLight('#ffe8be', 36, 16, 1.45);
    pl.position.set(lx, 0, 0);
    solarCoreGroup.add(pl);
    solarLights.push(pl);
  }

  // =========================================================================
  // 6. ORBITAL RANGER SHUTTLES (3 Detailed Interstellar Lifting-Body Craft)
  // =========================================================================
  const shuttlesGroup = new THREE.Group();
  shuttlesGroup.name = 'OrbitalRangerShuttles';
  root.add(shuttlesGroup);

  const rangerWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#eae3d6'),
      roughness: 0.36,
      metalness: 0.25,
      envMapIntensity: 1.2,
    })
  );
  const rangerDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1f2530'),
      roughness: 0.52,
      metalness: 0.65,
    })
  );
  const rangerCanopyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0c121c'),
      emissive: new THREE.Color('#5ea8dc'),
      emissiveIntensity: 0.28,
      roughness: 0.08,
      metalness: 0.92,
      envMapIntensity: 1.8,
    })
  );

  const rangers = [
    createRangerShuttle(1, rangerWhiteMat, rangerDarkMat, rangerCanopyMat, goldFoilMat),
    createRangerShuttle(2, rangerWhiteMat, rangerDarkMat, rangerCanopyMat, goldFoilMat),
    createRangerShuttle(3, rangerWhiteMat, rangerDarkMat, rangerCanopyMat, goldFoilMat),
  ];

  // Crisp megascale proportions: Ranger 01 approaching docking hub, Ranger 02 skimming cutaway rim, Ranger 03 orbiting Gargantua
  rangers[0].group.scale.setScalar(0.95);
  rangers[1].group.scale.setScalar(0.62);
  rangers[2].group.scale.setScalar(0.88);
  for (const r of rangers) shuttlesGroup.add(r.group);

  // =========================================================================
  // 8 CAD CALLOUT 3D ANCHORS (Attached directly to sub-assemblies so they move in Explode!)
  // =========================================================================
  const makeAnchor = (parent: THREE.Object3D, x: number, y: number, z: number): THREE.Object3D => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };

  const anchors: Record<string, THREE.Object3D> = {
    hull: makeAnchor(outerHullGroup, -6.5, 5.8, -3.5),
    mirrors: makeAnchor(mirrorWingsGroup, 2.0, 9.2, 2.6),
    gyro: makeAnchor(outerHullGroup, -11.3, -6.4, 3.6),
    valley: makeAnchor(landscapeGroup, -2.5, -4.6, -2.4),
    docking: makeAnchor(forwardHub, STATION_HALF_LEN + 4.8, 2.0, 1.4),
    solar: makeAnchor(solarCoreGroup, 4.2, 0.3, 0.5),
    ranger: makeAnchor(rangers[0].group, 0, 0.25, 0),
  };

  // =========================================================================
  // UPDATE LOOP (Continuous Rotation, Explode Separation, Moods & Slingshot!)
  // =========================================================================
  const tmpPos = new THREE.Vector3();
  const tmpNext = new THREE.Vector3();
  const tmpLookMat = new THREE.Matrix4();
  const tmpLocalUp = new THREE.Vector3(0, 1, 0);
  const tmpGoldCol = new THREE.Color('#ffd480');
  const tmpBlueCol = new THREE.Color('#c8ecff');
  const tmpNightCol = new THREE.Color('#7a9ad6');
  const tmpCloudGold = new THREE.Color('#f7efe0');
  const tmpCloudBlue = new THREE.Color('#d2ecff');
  const tmpCloudNight = new THREE.Color('#5a729c');

  const orientShuttleLocal = (grp: THREE.Group, pos: THREE.Vector3, nextPos: THREE.Vector3, bankRoll: number) => {
    grp.position.copy(pos);
    // Nose points along local +Z, so Matrix4.lookAt(nextPos, pos, up) aligns local +Z with (nextPos - pos)!
    tmpLookMat.lookAt(nextPos, pos, tmpLocalUp);
    grp.quaternion.setFromRotationMatrix(tmpLookMat);
    grp.rotateZ(bankRoll);
  };

  const update = (
    simTime: number,
    drumAngle: number,
    explodeFactor: number,
    blueshiftMix: number,
    nightMix: number,
    surgeIntensity: number
  ) => {
    // 1. Continuous smooth rotation of the 360° inverted habitat cylinder!
    rotatingDrum.rotation.x = drumAngle;
    cutUniforms.uDrumAngle.value = drumAngle;

    // 2. Counter-rotating external stabilizer gyro rings (opposite spin!)
    gyroRings[0].rotation.x = -drumAngle * 1.45;
    gyroRings[1].rotation.x = -drumAngle * 1.45 + 0.65;

    // 3. Animated sky-river water ripples & cutaway soil strata scroll
    textures.waterNormal.offset.set(simTime * 0.028, simTime * 0.085);
    textures.soilSection.map.offset.x = (drumAngle * 0.4) % 1;

    // 4. Axial cloud drift
    cloudUniforms.uTime.value = simTime;
    cloudShell1.rotation.x = drumAngle * 0.28 + simTime * 0.03;
    cloudShell2.rotation.x = drumAngle * 0.18 - simTime * 0.02 + 1.4;

    // 5. Smooth Axial + Radial Explode Separation (Key 4)
    const e = explodeFactor * explodeFactor * (3 - 2 * explodeFactor);
    outerHullGroup.position.set(0, e * 2.7, -e * 4.0);
    mirrorWingsGroup.position.set(0, e * 1.0, e * 2.6);
    upperWing.position.set(
      0,
      (HULL_OUTER_R + 0.14) * Math.sin(CUT_MAX) + e * 2.4,
      (HULL_OUTER_R + 0.14) * Math.cos(CUT_MAX) + e * 1.1
    );
    lowerWing.position.set(
      0,
      (HULL_OUTER_R + 0.14) * Math.sin(CUT_MIN) - e * 2.6,
      (HULL_OUTER_R + 0.14) * Math.cos(CUT_MIN) + e * 1.2
    );
    forwardHub.position.set(e * 3.4, 0, 0);
    aftHub.position.set(-e * 3.6, 0, 0);
    landscapeGroup.position.set(0, -e * 0.85, 0);
    solarCoreGroup.position.set(0, e * 0.45, e * 4.2);

    // 6. Mood-driven lighting, solar spine & nighttime village glow!
    const dayLevel = 1.0 - nightMix * 0.86;
    const pipeCol = tmpGoldCol
      .clone()
      .lerp(tmpBlueCol, blueshiftMix)
      .lerp(tmpNightCol, nightMix);
    solarPipeMat.emissive.copy(pipeCol);
    solarPipeMat.emissiveIntensity = lerp(1.68, 0.92, nightMix) + surgeIntensity * 0.48;
    haloUniforms.uColor.value.copy(pipeCol);
    haloUniforms.uOpacity.value = lerp(0.25, 0.14, nightMix) + surgeIntensity * 0.10;

    for (const pl of solarLights) {
      pl.color.copy(pipeCol);
      pl.intensity = lerp(42, 7.2, nightMix) * lerp(1.0, 0.96, blueshiftMix);
    }

    // Nighttime 360° golden civilization glow inside the inverted valley!
    terrainMat.emissiveIntensity = lerp(0.06, 2.35, nightMix) + blueshiftMix * 0.08;
    houseWinMat.emissiveIntensity = lerp(0.35, 3.8, nightMix);
    lampBulbMat.emissiveIntensity = lerp(0.38, 3.6, nightMix);

    // Sky-river tint shifts subtly between sunlit sapphire-gold, icy cobalt, and midnight mirror
    riverMat.color
      .set('#1f5584')
      .lerp(new THREE.Color('#1d4f8c'), blueshiftMix)
      .lerp(new THREE.Color('#0c1b30'), nightMix);
    riverMat.emissive
      .set('#143554')
      .lerp(new THREE.Color('#1c4c80'), blueshiftMix)
      .lerp(new THREE.Color('#141c2c'), nightMix);
    riverMat.emissiveIntensity = lerp(0.42, 0.58, blueshiftMix) * lerp(1.0, 0.45, nightMix);

    // Cloud tint
    cloudUniforms.uCloudColor.value
      .copy(tmpCloudGold)
      .lerp(tmpCloudBlue, blueshiftMix)
      .lerp(tmpCloudNight, nightMix);
    cloudUniforms.uRimColor.value
      .set('#f6b756')
      .lerp(new THREE.Color('#6bc6ff'), blueshiftMix)
      .lerp(new THREE.Color('#d88842'), nightMix);
    cloudUniforms.uOpacity.value = lerp(0.38, 0.21, nightMix);

    // Subtle exterior observation slits warm up at night
    hullMat.emissiveIntensity = lerp(0.85, 1.45, nightMix);

    // 7. Choreographed Ranger Shuttle Trajectories + Slingshot Thruster Burn!
    const tOrbit = simTime * (1.0 + surgeIntensity * 1.15);

    // Ranger 01: Gliding gracefully toward the +X zero-G axial docking collar
    const calcR1 = (t: number, out: THREE.Vector3) => {
      const ph = t * 0.24 + 0.55;
      const sx = STATION_HALF_LEN + 5.8 + Math.cos(ph) * 1.8 + e * 3.2;
      const sy = 2.6 + Math.sin(ph) * 1.5 + e * 0.9;
      const sz = 4.2 + Math.sin(ph * 0.7) * 1.6 + e * 1.2;
      out.set(sx, sy, sz);
    };
    calcR1(tOrbit, tmpPos);
    calcR1(tOrbit + 0.08, tmpNext);
    orientShuttleLocal(rangers[0].group, tmpPos, tmpNext, -0.22 - surgeIntensity * 0.35);

    // Ranger 02: Sweeping gracefully along the open cutaway rim (visibly framed inside Detail Key 2!)
    const calcR2 = (t: number, out: THREE.Vector3) => {
      const ph = t * 0.22 + 0.12;
      const sx = -1.2 + Math.sin(ph) * 4.6;
      const sy = -1.75 + Math.cos(ph * 1.1) * 0.75 + e * 0.5;
      const sz = 5.45 + Math.cos(ph) * 0.85 + e * 3.8;
      out.set(sx, sy, sz);
    };
    calcR2(tOrbit, tmpPos);
    calcR2(tOrbit + 0.08, tmpNext);
    orientShuttleLocal(rangers[1].group, tmpPos, tmpNext, 0.28);

    // Ranger 03: High outer orbital patrol silhouetted against Gargantua's blazing golden arc!
    const calcR3 = (t: number, out: THREE.Vector3) => {
      const ph = t * 0.19 + 2.15;
      const sx = -14.2 + Math.cos(ph) * 5.2 - e * 1.8;
      const sy = 9.4 + Math.sin(ph * 1.1) * 2.0 + e * 2.2;
      const sz = 3.8 + Math.sin(ph) * 3.8 + e * 1.2;
      out.set(sx, sy, sz);
    };
    calcR3(tOrbit, tmpPos);
    calcR3(tOrbit + 0.08, tmpNext);
    orientShuttleLocal(rangers[2].group, tmpPos, tmpNext, -0.20);

    // Feathered plasma thruster jets intensify vividly during Slingshot Maneuver!
    const flicker = 0.92 + 0.08 * Math.sin(simTime * 42.0);
    const plumeLen = (0.78 + surgeIntensity * 2.35) * flicker;
    const plumeRad = 0.92 + surgeIntensity * 0.72;
    for (let i = 0; i < rangers.length; i++) {
      const r = rangers[i];
      r.plumeL.scale.set(plumeRad, plumeRad, plumeLen);
      r.plumeR.scale.set(plumeRad, plumeRad, plumeLen);
      r.plumeUniforms.uTime.value = simTime;
      r.plumeUniforms.uOpacity.value = Math.min(1.0, 0.62 + surgeIntensity * 0.38);
      r.plumeUniforms.uColorCore.value
        .set('#e8f7ff')
        .lerp(new THREE.Color('#fff4d4'), surgeIntensity * 0.45);
      r.plumeUniforms.uColorOuter.value
        .set('#5eb8ff')
        .lerp(new THREE.Color('#f2a83b'), surgeIntensity * 0.55)
        .lerp(new THREE.Color('#6bc6ff'), blueshiftMix * 0.5);
    }

    // Silence unused warning for dayLevel
    void dayLevel;
    void RIVER_WATER_H;
    void cylPoint;
  };

  const counts: StationCounts = {
    houseCount: houseMatrices.length,
    barnCount: barnMatrices.length,
    towerCount: towerMatrices.length,
    bridgeCount: bridgeMatrices.length,
    treeCount: treeMatrices.length,
    lampCount: lampMatrices.length,
    shuttleCount: rangers.length,
    instanceCount:
      houseMatrices.length * 3 +
      barnMatrices.length * 3 +
      towerMatrices.length * 2 +
      bridgeMatrices.length * 3 +
      treeMatrices.length * 3 +
      lampMatrices.length * 2,
  };

  const dispose = () => {
    for (const g of disposableGeos) g.dispose();
    for (const m of disposableMats) m.dispose();
  };

  return {
    root,
    counts,
    anchors,
    solarLights,
    update,
    dispose,
  };
}
