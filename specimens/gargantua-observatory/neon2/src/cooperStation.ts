import * as THREE from 'three';
import { ProceduralTexturePack } from './textures';
import {
  CUTAWAY_MAX_RAD,
  CUTAWAY_MIN_RAD,
  R_HULL_INNER,
  R_HULL_OUTER,
  R_WATER,
  STATION_LENGTH,
  VALLEY_HALF_LEN,
  clamp,
  createSeededRng,
  getRiverCenterX,
  getRiverHalfWidth,
  getRiverSlope,
  sampleValley,
  smoothstep,
  wrapAnglePi,
} from './valleyMath';

export interface CooperStationAnchors {
  outerHull: THREE.Object3D;
  mirrorWings: THREE.Object3D;
  valleyShell: THREE.Object3D;
  solarSpine: THREE.Object3D;
  dockingHub: THREE.Object3D;
  counterRings: THREE.Object3D;
  shuttles: THREE.Object3D;
}

export interface CooperStationSystem {
  root: THREE.Group;
  anchors: CooperStationAnchors;
  instancedPropsTotal: number;
  getSpinAngle: () => number;
  getDetailCameraPose: () => { pos: [number, number, number]; target: [number, number, number] };
  update: (
    simTime: number,
    explode: number,
    moodWeights: { gold: number; blueshift: number; night: number },
    slingshotIntensity: number
  ) => void;
  dispose: () => void;
}

interface PropPlacement {
  x: number;
  phi: number;
  radius: number;
  yaw: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

/**
 * Injects exact 120° station-local cutaway angular discard into a Standard PBR material
 * belonging to the rotating habitat drum so the valley & river visibly rotate continuously
 * behind the stationary titanium cutaway frame without ever blocking the camera's view.
 */
function applyCutawayClipShader(
  mat: THREE.MeshStandardMaterial,
  spinUniform: { value: number },
  cacheKey: string
): void {
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCutSpin = spinUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vCylLocalYZ;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCylLocalYZ = position.yz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vCylLocalYZ;
        uniform float uCutSpin;`
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float _cs = cos(uCutSpin);
        float _sn = sin(uCutSpin);
        float _yr = vCylLocalYZ.x * _cs - vCylLocalYZ.y * _sn;
        float _zr = vCylLocalYZ.x * _sn + vCylLocalYZ.y * _cs;
        float _ang = atan(_yr, _zr);
        if (_ang > ${CUTAWAY_MIN_RAD.toFixed(5)} && _ang < ${CUTAWAY_MAX_RAD.toFixed(5)}) {
          discard;
        }`
      );
  };
}

/**
 * Builds a thick solid cylindrical arc shell along X in [-length/2, +length/2],
 * covering polar angle theta in [startAngle, endAngle], where y = r*sin(theta), z = r*cos(theta).
 * Includes outer wall, inner wall, both longitudinal cutaway edge fascia caps, and both end rings.
 */
function createSolidArcShellGeometry(
  length: number,
  rInner: number,
  rOuter: number,
  startAngle: number,
  endAngle: number,
  arcSegments: number,
  axialSegments = 16
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const halfL = length * 0.5;
  const arcSpan = endAngle - startAngle;

  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n0: [number, number, number],
    n1: [number, number, number],
    n2: [number, number, number],
    n3: [number, number, number],
    uv0: [number, number],
    uv1: [number, number],
    uv2: [number, number],
    uv3: [number, number]
  ) => {
    const base = positions.length / 3;
    positions.push(...p0, ...p1, ...p2, ...p3);
    normals.push(...n0, ...n1, ...n2, ...n3);
    uvs.push(...uv0, ...uv1, ...uv2, ...uv3);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  // 1) Outer & inner cylindrical surfaces
  for (let ix = 0; ix < axialSegments; ix++) {
    const u0 = ix / axialSegments;
    const u1 = (ix + 1) / axialSegments;
    const x0 = -halfL + u0 * length;
    const x1 = -halfL + u1 * length;

    for (let ia = 0; ia < arcSegments; ia++) {
      const v0 = ia / arcSegments;
      const v1 = (ia + 1) / arcSegments;
      const a0 = startAngle + v0 * arcSpan;
      const a1 = startAngle + v1 * arcSpan;

      const s0 = Math.sin(a0);
      const c0 = Math.cos(a0);
      const s1 = Math.sin(a1);
      const c1 = Math.cos(a1);

      // Outer surface (normal outward: (0, sin, cos))
      pushQuad(
        [x0, rOuter * s0, rOuter * c0],
        [x1, rOuter * s0, rOuter * c0],
        [x1, rOuter * s1, rOuter * c1],
        [x0, rOuter * s1, rOuter * c1],
        [0, s0, c0],
        [0, s0, c0],
        [0, s1, c1],
        [0, s1, c1],
        [u0 * 4, v0 * 3],
        [u1 * 4, v0 * 3],
        [u1 * 4, v1 * 3],
        [u0 * 4, v1 * 3]
      );

      // Inner surface (normal inward: (0, -sin, -cos))
      pushQuad(
        [x0, rInner * s1, rInner * c1],
        [x1, rInner * s1, rInner * c1],
        [x1, rInner * s0, rInner * c0],
        [x0, rInner * s0, rInner * c0],
        [0, -s1, -c1],
        [0, -s1, -c1],
        [0, -s0, -c0],
        [0, -s0, -c0],
        [u0 * 4, v1 * 3],
        [u1 * 4, v1 * 3],
        [u1 * 4, v0 * 3],
        [u0 * 4, v0 * 3]
      );
    }
  }

  // 2) Longitudinal cutaway edge caps (startAngle & endAngle)
  const addLongitudinalCap = (angle: number, flipNormal: boolean) => {
    const s = Math.sin(angle);
    const c = Math.cos(angle);
    // Tangent along increasing angle is (0, cos, -sin)
    const nx = 0;
    const ny = flipNormal ? c : -c;
    const nz = flipNormal ? -s : s;
    const pIn0: [number, number, number] = [-halfL, rInner * s, rInner * c];
    const pIn1: [number, number, number] = [halfL, rInner * s, rInner * c];
    const pOut1: [number, number, number] = [halfL, rOuter * s, rOuter * c];
    const pOut0: [number, number, number] = [-halfL, rOuter * s, rOuter * c];
    if (!flipNormal) {
      pushQuad(pIn0, pIn1, pOut1, pOut0, [nx, ny, nz], [nx, ny, nz], [nx, ny, nz], [nx, ny, nz], [0, 0], [4, 0], [4, 0.3], [0, 0.3]);
    } else {
      pushQuad(pOut0, pOut1, pIn1, pIn0, [nx, ny, nz], [nx, ny, nz], [nx, ny, nz], [nx, ny, nz], [0, 0], [4, 0], [4, 0.3], [0, 0.3]);
    }
  };
  addLongitudinalCap(startAngle, false);
  addLongitudinalCap(endAngle, true);

  // 3) Fore (+halfL) and Aft (-halfL) annular end caps
  for (let ia = 0; ia < arcSegments; ia++) {
    const v0 = ia / arcSegments;
    const v1 = (ia + 1) / arcSegments;
    const a0 = startAngle + v0 * arcSpan;
    const a1 = startAngle + v1 * arcSpan;
    const s0 = Math.sin(a0);
    const c0 = Math.cos(a0);
    const s1 = Math.sin(a1);
    const c1 = Math.cos(a1);

    // Fore cap (+X)
    pushQuad(
      [halfL, rInner * s0, rInner * c0],
      [halfL, rOuter * s0, rOuter * c0],
      [halfL, rOuter * s1, rOuter * c1],
      [halfL, rInner * s1, rInner * c1],
      [1, 0, 0],
      [1, 0, 0],
      [1, 0, 0],
      [1, 0, 0],
      [v0 * 3, 0],
      [v0 * 3, 0.3],
      [v1 * 3, 0.3],
      [v1 * 3, 0]
    );

    // Aft cap (-X)
    pushQuad(
      [-halfL, rInner * s1, rInner * c1],
      [-halfL, rOuter * s1, rOuter * c1],
      [-halfL, rOuter * s0, rOuter * c0],
      [-halfL, rInner * s0, rInner * c0],
      [-1, 0, 0],
      [-1, 0, 0],
      [-1, 0, 0],
      [-1, 0, 0],
      [v1 * 3, 0],
      [v1 * 3, 0.3],
      [v0 * 3, 0.3],
      [v0 * 3, 0]
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds the full 360° displaced concave valley geometry synced to `sampleValley(x, phi)`.
 */
function createInvertedValleyGeometry(segX = 112, segPhi = 128): THREE.BufferGeometry {
  const vertCount = (segX + 1) * (segPhi + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  let ptr = 0;
  let uvPtr = 0;
  for (let ip = 0; ip <= segPhi; ip++) {
    const v = ip / segPhi;
    const phi = v * Math.PI * 2.0;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const x = (u * 2.0 - 1.0) * VALLEY_HALF_LEN;
      const s = sampleValley(x, phi);
      const r = s.radius;

      positions[ptr++] = x;
      positions[ptr++] = r * sp;
      positions[ptr++] = r * cp;

      uvs[uvPtr++] = u;
      uvs[uvPtr++] = v;
    }
  }

  const stride = segX + 1;
  for (let ip = 0; ip < segPhi; ip++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = ip * stride + ix;
      const b = a + 1;
      const c = (ip + 1) * stride + ix;
      const d = c + 1;
      // Winding order so front face & normals point INWARD toward cylinder center axis!
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the 360° curved winding sky-river water surface mesh strictly following the carved river channel
 * at constant radius R_WATER, curving along the valley floor, up the back wall, and upside-down overhead!
 */
function createSkyRiverGeometry(segPhi = 192, segAcross = 10): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ip = 0; ip <= segPhi; ip++) {
    const v = ip / segPhi;
    const phi = v * Math.PI * 2.0;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    const cx = getRiverCenterX(phi);
    const slope = getRiverSlope(phi);
    const perpCorrection = Math.sqrt(1.0 + (slope / 6.3) * (slope / 6.3));
    const halfSpanX = (getRiverHalfWidth(phi) + 0.24) * perpCorrection;

    for (let ia = 0; ia <= segAcross; ia++) {
      const u = ia / segAcross;
      const x = clamp(cx + (u * 2.0 - 1.0) * halfSpanX, -VALLEY_HALF_LEN + 0.05, VALLEY_HALF_LEN - 0.05);
      positions.push(x, R_WATER * sp, R_WATER * cp);
      // Inward radial normal
      normals.push(0, -sp, -cp);
      uvs.push(u, v * 14.0);
    }
  }

  const stride = segAcross + 1;
  for (let ip = 0; ip < segPhi; ip++) {
    for (let ia = 0; ia < segAcross; ia++) {
      const a = ip * stride + ia;
      const b = a + 1;
      const c = (ip + 1) * stride + ia;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds a pitched gable roof prism (base at y = 0, ridge at y = height).
 */
function createGableRoofGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const verts = new Float32Array([
    // Left slope
    -hw, 0, -hd,  0, h, -hd,  0, h, hd,
    -hw, 0, -hd,  0, h, hd,  -hw, 0, hd,
    // Right slope
    hw, 0, hd,   0, h, hd,   0, h, -hd,
    hw, 0, hd,   0, h, -hd,  hw, 0, -hd,
    // Front gable triangle
    -hw, 0, hd,  0, h, hd,   hw, 0, hd,
    // Back gable triangle
    hw, 0, -hd,  0, h, -hd,  -hw, 0, -hd,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an elevated arched sky-river bridge geometry (spanning along local X, arch rising along +Y).
 */
function createRiverBridgeGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const span = 2.45;
  const width = 0.28;
  const segs = 12;

  // Deck + arched underside
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = (t - 0.5) * span;
    const archH = 0.24 * Math.sin(t * Math.PI);
    const deckTop = 0.08 + archH * 0.72;
    const deckBot = -0.05 + archH * 0.58;
    const hw = width * 0.5;

    // 4 cross-section vertices: top-left, top-right, bot-right, bot-left
    positions.push(
      x, deckTop, -hw,
      x, deckTop, hw,
      x, deckBot, hw,
      x, deckBot, -hw
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    // Top
    indices.push(a + 0, a + 1, b + 1, a + 0, b + 1, b + 0);
    // Side +Z
    indices.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
    // Bottom
    indices.push(a + 2, a + 3, b + 3, a + 2, b + 3, b + 2);
    // Side -Z
    indices.push(a + 3, a + 0, b + 0, a + 3, b + 0, b + 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sleek Interstellar Ranger wedge-lifting-body orbital shuttle with custom GLSL thruster plume!
 */
function createRangerShuttle(
  plumeUniforms: { uTime: { value: number }; uSlingshot: { value: number }; uBlue: { value: number } },
  hullMat: THREE.MeshStandardMaterial,
  darkHeatshieldMat: THREE.MeshStandardMaterial,
  glassMat: THREE.MeshStandardMaterial,
  glowAmberMat: THREE.MeshBasicMaterial
): THREE.Group {
  const g = new THREE.Group();

  // Wedge lifting-body fuselage vertices (nose toward +Z, tail at -Z)
  const bodyGeo = new THREE.BufferGeometry();
  const v = new Float32Array([
    // Upper faceted nose deck (2 triangles)
    0, 0.12, 1.35,   -0.58, 0.16, -0.85,  0, 0.34, -0.15,
    0, 0.12, 1.35,    0, 0.34, -0.15,     0.58, 0.16, -0.85,
    // Upper rear deck
    -0.58, 0.16, -0.85, -0.46, 0.24, -1.05, 0, 0.34, -0.15,
    0, 0.34, -0.15,     -0.46, 0.24, -1.05, 0.46, 0.24, -1.05,
    0, 0.34, -0.15,      0.46, 0.24, -1.05, 0.58, 0.16, -0.85,
    // Side bevels left
    0, 0.12, 1.35,  -0.68, -0.06, -0.88, -0.58, 0.16, -0.85,
    0, 0.12, 1.35,   0, -0.04, 1.25,     -0.68, -0.06, -0.88,
    // Side bevels right
    0, 0.12, 1.35,   0.58, 0.16, -0.85,  0.68, -0.06, -0.88,
    0, 0.12, 1.35,   0.68, -0.06, -0.88, 0, -0.04, 1.25,
    // Rear transom
    -0.68, -0.06, -0.88,  0.68, -0.06, -0.88, 0.46, 0.24, -1.05,
    -0.68, -0.06, -0.88,  0.46, 0.24, -1.05, -0.46, 0.24, -1.05,
  ]);
  bodyGeo.setAttribute('position', new THREE.BufferAttribute(v, 3));
  bodyGeo.computeVertexNormals();
  const upperMesh = new THREE.Mesh(bodyGeo, hullMat);
  g.add(upperMesh);

  // Dark carbon-carbon thermal heatshield belly
  const bellyGeo = new THREE.BufferGeometry();
  const bv = new Float32Array([
    0, -0.04, 1.25,  0.68, -0.06, -0.88,  -0.68, -0.06, -0.88,
  ]);
  bellyGeo.setAttribute('position', new THREE.BufferAttribute(bv, 3));
  bellyGeo.computeVertexNormals();
  const bellyMesh = new THREE.Mesh(bellyGeo, darkHeatshieldMat);
  g.add(bellyMesh);

  // Tinted cockpit canopy window
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.58), glassMat);
  canopy.position.set(0, 0.25, 0.26);
  canopy.rotation.x = 0.22;
  g.add(canopy);

  // Subtle warm cockpit accent strip
  const cockpitGlow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.08), glowAmberMat);
  cockpitGlow.position.set(0, 0.25, 0.46);
  g.add(cockpitGlow);

  // Twin rear aerospike thruster nozzles with glowing recessed ion core discs
  const nozzleGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.24, 12);
  nozzleGeo.rotateX(Math.PI * 0.5);
  const nozzleCoreGeo = new THREE.CircleGeometry(0.105, 14);
  nozzleCoreGeo.rotateY(Math.PI); // faces -Z toward camera behind Ranger
  const nozzleCoreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.75, 1.15, 1.55),
  });
  for (const sx of [-0.26, 0.26]) {
    const nozzle = new THREE.Mesh(nozzleGeo, darkHeatshieldMat);
    nozzle.position.set(sx, 0.06, -1.04);
    g.add(nozzle);

    const core = new THREE.Mesh(nozzleCoreGeo, nozzleCoreMat);
    core.position.set(sx, 0.06, -1.165);
    g.add(core);

    // Custom GLSL animated plasma exhaust plume
    const plumeGeo = new THREE.ConeGeometry(0.13, 1.65, 14, 1, true);
    plumeGeo.translate(0, -0.825, 0);
    plumeGeo.rotateX(-Math.PI * 0.5); // apex at nozzle z=0, cone flaring toward -Z!
    const plumeMat = new THREE.ShaderMaterial({
      uniforms: plumeUniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        uniform float uSlingshot;
        void main() {
          vUv = uv;
          vec3 p = position;
          // Stretch exhaust dramatically during slingshot burn!
          p.z *= (1.0 + uSlingshot * 2.65);
          p.xy *= (1.0 + uSlingshot * 0.48);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform float uTime;
        uniform float uSlingshot;
        uniform float uBlue;
        void main() {
          // vUv.y = 1 at cone tip (nozzle), 0 at far tail
          float axial = smoothstep(0.0, 0.92, vUv.y);
          float pulse = 0.82 + 0.18 * sin(uTime * 28.0 - vUv.y * 16.0);
          float shockDiamond = 0.72 + 0.28 * pow(max(0.0, sin(vUv.y * 24.0 - uTime * 18.0)), 4.0);
          vec3 goldPlume = mix(vec3(0.95, 0.48, 0.14), vec3(1.15, 0.96, 0.78), axial);
          vec3 bluePlume = mix(vec3(0.28, 0.68, 1.15), vec3(0.95, 1.05, 1.25), axial);
          vec3 col = mix(goldPlume, bluePlume, clamp(uBlue * 0.75 + uSlingshot * 0.65, 0.0, 1.0));
          float alpha = pow(axial, 1.55) * pulse * (0.62 + uSlingshot * 0.55);
          gl_FragColor = vec4(col * shockDiamond * (1.25 + uSlingshot * 1.45), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const plume = new THREE.Mesh(plumeGeo, plumeMat);
    plume.position.set(sx, 0.06, -1.12);
    g.add(plume);
  }

  return g;
}

export function createCooperStation(textures: ProceduralTexturePack): CooperStationSystem {
  const root = new THREE.Group();
  root.name = 'CooperStationRoot';

  // Iconic angled cinematic megastructure attitude positioned lower-right so ENTIRE
  // Cooper Station (aft gyro to fore zero-G docking hub) AND unobstructed Gargantua frame hero view!
  root.position.set(5.4, -3.5, 1.0);
  root.rotation.set(0.07, -0.36, 0.10);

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

  const spinUniform = { value: 0.42 }; // Initial hero spin phase placing scenic river/villages in view!
  let currentSpinAngle = 0.42;

  // =========================================================================
  // Shared PBR Materials (Zero transmission > 0 for Chrome Metal MSAA safety!)
  // =========================================================================
  const hullMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.hull.map,
      normalMap: textures.hull.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: textures.hull.roughnessMap,
      roughness: 0.92,
      metalness: 0.74,
      color: new THREE.Color('#c5ccd6'),
    })
  );

  const darkRibMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.hull.map,
      normalMap: textures.hull.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.44,
      metalness: 0.82,
      color: new THREE.Color('#5a6372'),
    })
  );

  const goldFoilMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.goldFoil.map,
      normalMap: textures.goldFoil.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: textures.goldFoil.roughnessMap,
      roughness: 0.85,
      metalness: 0.92,
      color: new THREE.Color('#f4c45c'),
    })
  );

  const mirrorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.mirrorArray.map,
      normalMap: textures.mirrorArray.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: textures.mirrorArray.roughnessMap,
      roughness: 0.88,
      metalness: 0.84,
      color: new THREE.Color('#dad5c8'),
    })
  );

  const dockingMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.docking.map,
      normalMap: textures.docking.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: textures.docking.roughnessMap,
      emissiveMap: textures.docking.emissiveMap,
      emissive: new THREE.Color('#ffd08a'),
      emissiveIntensity: 1.15,
      roughness: 0.82,
      metalness: 0.78,
    })
  );

  const amberBeaconMat = trackMat(
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 0.95, 0.36) })
  );
  const iceBeaconMat = trackMat(
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 1.05, 1.55) })
  );

  // =========================================================================
  // 1. OUTER ARMORED HULL GROUP (240° Titanium Cutaway Shell + 9 Hoop Ribs + Gold Foil)
  // =========================================================================
  const outerHullGroup = new THREE.Group();
  outerHullGroup.name = 'OuterArmoredHull';
  root.add(outerHullGroup);

  const hullStartAngle = CUTAWAY_MAX_RAD; // +70°
  const hullEndAngle = CUTAWAY_MIN_RAD + Math.PI * 2; // +310° (spans 240°)

  const mainShellGeo = trackGeo(
    createSolidArcShellGeometry(
      STATION_LENGTH,
      R_HULL_INNER,
      R_HULL_OUTER,
      hullStartAngle,
      hullEndAngle,
      64,
      14
    )
  );
  const mainShell = new THREE.Mesh(mainShellGeo, hullMat);
  mainShell.castShadow = true;
  mainShell.receiveShadow = true;
  outerHullGroup.add(mainShell);

  // Engineered longitudinal cutaway fascia frames bridging R=6.28 -> R=7.18 along both cutaway lips!
  // Completely seals the cross-section between outer titanium armor and inner rotating valley!
  const fasciaGeo = trackGeo(new THREE.BoxGeometry(STATION_LENGTH + 0.12, 0.96, 0.24));
  for (const edgeAng of [CUTAWAY_MAX_RAD, CUTAWAY_MIN_RAD]) {
    const s = Math.sin(edgeAng);
    const c = Math.cos(edgeAng);
    const midR = 6.72;
    const fascia = new THREE.Mesh(fasciaGeo, darkRibMat);
    fascia.position.set(0, midR * s, midR * c);
    // Align box Y along radial vector (0, s, c)
    fascia.rotation.x = Math.atan2(c, s);
    fascia.castShadow = true;
    fascia.receiveShadow = true;
    outerHullGroup.add(fascia);

    // Subtle warm inspection handrail strip along the inner edge of the cutaway fascia
    const stripGeo = trackGeo(new THREE.BoxGeometry(STATION_LENGTH - 0.6, 0.045, 0.05));
    const strip = new THREE.Mesh(stripGeo, amberBeaconMat);
    strip.position.set(0, 6.42 * s, 6.42 * c);
    strip.rotation.x = Math.atan2(c, s);
    outerHullGroup.add(strip);
  }

  // 9 Massive External Structural Hoop Ribs wrapping the 240° armored exterior
  const ribGeo = trackGeo(
    createSolidArcShellGeometry(0.48, R_HULL_OUTER - 0.04, R_HULL_OUTER + 0.44, hullStartAngle - 0.015, hullEndAngle + 0.015, 56, 1)
  );
  const ribCount = 9;
  for (let i = 0; i < ribCount; i++) {
    const t = i / (ribCount - 1);
    const rx = -11.6 + t * 23.2;
    const rib = new THREE.Mesh(ribGeo, darkRibMat);
    rib.position.x = rx;
    rib.castShadow = true;
    rib.receiveShadow = true;
    outerHullGroup.add(rib);
  }

  // Recessed Gold-Foil MLI Thermal Baffle Bays between structural ribs
  const foilBayGeo = trackGeo(
    createSolidArcShellGeometry(1.95, R_HULL_OUTER + 0.01, R_HULL_OUTER + 0.14, hullStartAngle + 0.12, hullEndAngle - 0.12, 40, 1)
  );
  for (let i = 0; i < ribCount - 1; i++) {
    if (i % 2 === 1) continue; // Alternating titanium & gold-foil thermal bays!
    const rx = -10.15 + i * 2.9;
    const bay = new THREE.Mesh(foilBayGeo, goldFoilMat);
    bay.position.x = rx;
    bay.receiveShadow = true;
    outerHullGroup.add(bay);
  }

  // Longitudinal dorsal & ventral megastructure spine beams along the exterior
  const spineBeamGeo = trackGeo(new THREE.BoxGeometry(STATION_LENGTH + 0.4, 0.56, 0.72));
  for (const angDeg of [125, 180, 235]) {
    const a = (angDeg * Math.PI) / 180;
    const r = R_HULL_OUTER + 0.36;
    const beam = new THREE.Mesh(spineBeamGeo, darkRibMat);
    beam.position.set(0, r * Math.sin(a), r * Math.cos(a));
    beam.rotation.x = Math.atan2(Math.cos(a), Math.sin(a));
    beam.castShadow = true;
    outerHullGroup.add(beam);
  }

  // =========================================================================
  // 2. HELIOSTAT MIRROR SHUTTER WINGS (Upper & Lower flanking the 120° cutaway)
  // =========================================================================
  const mirrorWingsGroup = new THREE.Group();
  mirrorWingsGroup.name = 'MirrorShutterWings';
  root.add(mirrorWingsGroup);

  const upperWingGroup = new THREE.Group();
  const lowerWingGroup = new THREE.Group();
  mirrorWingsGroup.add(upperWingGroup, lowerWingGroup);

  const buildMirrorWing = (
    targetGroup: THREE.Group,
    hingeAngle: number,
    flareAngle: number,
    wingWidth: number,
    isUpper: boolean
  ) => {
    const sH = Math.sin(hingeAngle);
    const cH = Math.cos(hingeAngle);
    const hingeR = R_HULL_OUTER + 0.14;
    const wingLen = STATION_LENGTH - 1.2;

    const pivot = new THREE.Group();
    pivot.position.set(0, hingeR * sH, hingeR * cH);
    // Orient local +Y outward along flareAngle in YZ plane: (0, sin(flare), cos(flare))
    // Rotating local +Y=(0,1,0) around X by angle alpha -> (0, cos(alpha), sin(alpha))
    // So set rotation.x = atan2(cos(flareAngle), sin(flareAngle))!
    pivot.rotation.x = Math.atan2(Math.cos(flareAngle), Math.sin(flareAngle));
    targetGroup.add(pivot);

    // Primary reflective mirror face (facing inward toward the cutaway opening!)
    const panelThickness = 0.18;
    const panelGeo = trackGeo(new THREE.BoxGeometry(wingLen, wingWidth, panelThickness));
    const panel = new THREE.Mesh(panelGeo, mirrorMat);
    panel.position.set(0, wingWidth * 0.52, 0);
    panel.castShadow = true;
    panel.receiveShadow = true;
    pivot.add(panel);

    // Structural titanium perimeter rails & cross-ribs on back of mirror wing
    const railGeo = trackGeo(new THREE.BoxGeometry(wingLen + 0.25, 0.24, 0.34));
    for (const ry of [0.16, wingWidth * 0.52, wingWidth * 0.98]) {
      const rail = new THREE.Mesh(railGeo, darkRibMat);
      rail.position.set(0, ry, isUpper ? -0.14 : 0.14);
      pivot.add(rail);
    }

    // Gold-foil thermal backing plates along wing outer side
    const backFoilGeo = trackGeo(new THREE.BoxGeometry(wingLen - 1.4, wingWidth * 0.72, 0.06));
    const backFoil = new THREE.Mesh(backFoilGeo, goldFoilMat);
    backFoil.position.set(0, wingWidth * 0.52, isUpper ? -0.22 : 0.22);
    pivot.add(backFoil);

    // 7 articulated structural cross-trusses & hinge knuckles
    const crossGeo = trackGeo(new THREE.BoxGeometry(0.24, wingWidth + 0.15, 0.36));
    const hingeGeo = trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.52, 12));
    hingeGeo.rotateZ(Math.PI * 0.5);
    for (let i = 0; i < 7; i++) {
      const tx = -wingLen * 0.45 + (i / 6) * (wingLen * 0.9);
      const cross = new THREE.Mesh(crossGeo, darkRibMat);
      cross.position.set(tx, wingWidth * 0.52, isUpper ? -0.12 : 0.12);
      pivot.add(cross);

      const knuckle = new THREE.Mesh(hingeGeo, darkRibMat);
      knuckle.position.set(tx, 0, 0);
      pivot.add(knuckle);
    }

    // Tip navigation marker strips
    const tipStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(wingLen * 0.85, 0.06, 0.08)),
      isUpper ? iceBeaconMat : amberBeaconMat
    );
    tipStrip.position.set(0, wingWidth + 0.08, 0);
    pivot.add(tipStrip);
  };

  // Upper wing hinges at +70°, flares open upward/back (+108°) — sleek architectural framing, zero Gargantua occlusion!
  buildMirrorWing(upperWingGroup, CUTAWAY_MAX_RAD, (108 * Math.PI) / 180, 3.55, true);
  // Lower wing hinges at -50°, flares open downward/back (-86°) — balances the silhouette cleanly!
  buildMirrorWing(lowerWingGroup, CUTAWAY_MIN_RAD, (-86 * Math.PI) / 180, 3.45, false);

  // =========================================================================
  // 3. INVERTED-GRAVITY PASTORAL VALLEY SHELL + SKY-RIVER + INSTANCED PROPS
  // =========================================================================
  const valleyGroup = new THREE.Group();
  valleyGroup.name = 'InvertedValleyShell';
  root.add(valleyGroup);

  // Rotating habitat cylinder (rotates smoothly around X while cutaway shader keeps 120° window open!)
  const rotatingHabitatGroup = new THREE.Group();
  rotatingHabitatGroup.name = 'RotatingHabitatDrum';
  valleyGroup.add(rotatingHabitatGroup);

  const valleyGeo = trackGeo(createInvertedValleyGeometry(112, 128));
  const valleyMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.valley.map,
      normalMap: textures.valley.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: textures.valley.roughnessMap,
      roughness: 0.96,
      metalness: 0.04,
      emissiveMap: textures.valley.emissiveMap,
      emissive: new THREE.Color('#ffbe5e'),
      emissiveIntensity: 0.08,
      color: new THREE.Color('#ece6d6'),
    })
  );
  applyCutawayClipShader(valleyMat, spinUniform, 'cooper-valley-cutaway-v1');

  const valleyMesh = new THREE.Mesh(valleyGeo, valleyMat);
  valleyMesh.receiveShadow = true;
  rotatingHabitatGroup.add(valleyMesh);

  // Curved 360° Reflective Sky-River (curving across the floor, up the curved wall, and upside-down overhead!)
  const riverGeo = trackGeo(createSkyRiverGeometry(192, 10));
  const riverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2c6684'),
      roughness: 0.08,
      metalness: 0.68,
      emissive: new THREE.Color('#142a3a'),
      emissiveIntensity: 0.28,
      normalMap: textures.valley.normalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
    })
  );
  applyCutawayClipShader(riverMat, spinUniform, 'cooper-river-cutaway-v1');

  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  riverMesh.receiveShadow = true;
  rotatingHabitatGroup.add(riverMesh);

  // Engineered concentric interior end-cap pressure bulkheads (clean 360° ribbed structural domes at x = ±12.22)
  const bulkheadDiscGeo = trackGeo(new THREE.RingGeometry(0.55, 6.46, 48));
  const bulkheadDiscMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.docking.map,
      normalMap: textures.docking.normalMap,
      roughness: 0.68,
      metalness: 0.76,
      color: new THREE.Color('#4a5362'),
      side: THREE.DoubleSide,
    })
  );
  const bulkheadRingGeo = trackGeo(new THREE.TorusGeometry(3.85, 0.16, 10, 48));
  const bulkheadGlowRingGeo = trackGeo(new THREE.TorusGeometry(2.05, 0.06, 8, 36));
  const bulkheadSpokeGeo = trackGeo(new THREE.BoxGeometry(0.18, 5.85, 0.14));

  for (const sx of [-1, 1]) {
    const capGroup = new THREE.Group();
    capGroup.position.x = sx * (VALLEY_HALF_LEN + 0.06);
    capGroup.rotation.y = sx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;

    const disc = new THREE.Mesh(bulkheadDiscGeo, bulkheadDiscMat);
    capGroup.add(disc);

    const midRing = new THREE.Mesh(bulkheadRingGeo, darkRibMat);
    midRing.position.z = 0.08;
    capGroup.add(midRing);

    const glowRing = new THREE.Mesh(bulkheadGlowRingGeo, amberBeaconMat);
    glowRing.position.z = 0.1;
    capGroup.add(glowRing);

    for (let si = 0; si < 8; si++) {
      const a = (si / 8) * Math.PI * 2;
      const sp = new THREE.Mesh(bulkheadSpokeGeo, darkRibMat);
      sp.position.set(Math.sin(a) * 3.45, Math.cos(a) * 3.45, 0.09);
      sp.rotation.z = -a;
      capGroup.add(sp);
    }

    valleyGroup.add(capGroup);
  }

  // =========================================================================
  // GPU-Instanced Inverted-Gravity Micro-Architecture & Cypress/Pine Clusters
  // Strictly positioned on sampleValley(x, phi) and oriented radially INWARD!
  // =========================================================================
  const rng = createSeededRng(20670412);

  const farmhousePlacements: PropPlacement[] = [];
  const barnPlacements: PropPlacement[] = [];
  const waterTowerPlacements: PropPlacement[] = [];
  const bridgePlacements: PropPlacement[] = [];
  const treePlacements: PropPlacement[] = [];
  const lampPlacements: PropPlacement[] = [];

  // A) 10 Scenic Elevated Arched Bridges spanning directly across the winding Sky-River!
  const bridgeCount = 10;
  for (let i = 0; i < bridgeCount; i++) {
    const phi = ((i + 0.35) / bridgeCount) * Math.PI * 2.0;
    const rx = getRiverCenterX(phi);
    if (Math.abs(rx) > VALLEY_HALF_LEN - 1.8) continue;
    const slope = getRiverSlope(phi);
    // Tangent along river in (x, arc) is (slope, 6.3). Bridge spans PERPENDICULAR to river!
    const riverAngle = Math.atan2(6.3, slope);
    const bridgeYaw = riverAngle + Math.PI * 0.5;
    const halfW = getRiverHalfWidth(phi);
    bridgePlacements.push({
      x: rx,
      phi,
      radius: R_WATER - 0.02,
      yaw: bridgeYaw,
      scaleX: (halfW * 2.35) / 2.45,
      scaleY: 1.0,
      scaleZ: 1.0,
    });
  }

  // B) 320 Warm-Lit White/Timber Farmhouses clustered organically along riverbanks & terraced plots
  const occupiedSpots: Array<[number, number]> = [];
  const isClearOfBuildings = (x: number, phi: number, minDist: number): boolean => {
    for (let i = 0; i < occupiedSpots.length; i++) {
      const dx = x - occupiedSpots[i][0];
      let dPhi = Math.abs(phi - occupiedSpots[i][1]);
      if (dPhi > Math.PI) dPhi = Math.PI * 2 - dPhi;
      const arc = dPhi * 6.2;
      if (dx * dx + arc * arc < minDist * minDist) return false;
    }
    return true;
  };

  for (let attempt = 0; attempt < 1800 && farmhousePlacements.length < 320; attempt++) {
    const phi = rng() * Math.PI * 2.0;
    // Bias 55% of farmhouses near scenic riverside hamlets
    const nearRiver = rng() < 0.55;
    const rx = getRiverCenterX(phi);
    const side = rng() > 0.5 ? 1 : -1;
    const x = nearRiver
      ? rx + side * (getRiverHalfWidth(phi) + 0.72 + rng() * 2.4)
      : (rng() * 2 - 1) * (VALLEY_HALF_LEN - 1.15);

    if (Math.abs(x) > VALLEY_HALF_LEN - 0.95) continue;
    const s = sampleValley(x, phi);
    if (s.riverDist < 0.55) continue; // Strict zero clipping with sky-river!
    if (!isClearOfBuildings(x, phi, 0.44)) continue;

    occupiedSpots.push([x, phi]);
    const baseS = 0.78 + rng() * 0.52;
    farmhousePlacements.push({
      x,
      phi,
      radius: s.radius + 0.035, // Foundation sunk 0.035 into terrain -> zero floating!
      yaw: rng() * Math.PI * 2,
      scaleX: baseS * (0.95 + rng() * 0.45),
      scaleY: baseS * (0.85 + rng() * 0.35),
      scaleZ: baseS * (0.85 + rng() * 0.35),
    });
  }

  // C) 72 Timber/Red Barns & Agricultural Silos
  for (let attempt = 0; attempt < 600 && barnPlacements.length < 72; attempt++) {
    const phi = rng() * Math.PI * 2.0;
    const x = (rng() * 2 - 1) * (VALLEY_HALF_LEN - 1.35);
    const s = sampleValley(x, phi);
    if (s.riverDist < 0.85) continue;
    if (!isClearOfBuildings(x, phi, 0.58)) continue;

    occupiedSpots.push([x, phi]);
    const sc = 0.88 + rng() * 0.44;
    barnPlacements.push({
      x,
      phi,
      radius: s.radius + 0.035,
      yaw: rng() * Math.PI * 2,
      scaleX: sc * 1.15,
      scaleY: sc,
      scaleZ: sc * 0.9,
    });
  }

  // D) 34 Iconic Midwest Miniature Water Towers
  for (let attempt = 0; attempt < 400 && waterTowerPlacements.length < 34; attempt++) {
    const phi = rng() * Math.PI * 2.0;
    const x = (rng() * 2 - 1) * (VALLEY_HALF_LEN - 1.5);
    const s = sampleValley(x, phi);
    if (s.riverDist < 0.95) continue;
    if (!isClearOfBuildings(x, phi, 0.75)) continue;

    occupiedSpots.push([x, phi]);
    const sc = 0.85 + rng() * 0.38;
    waterTowerPlacements.push({
      x,
      phi,
      radius: s.radius + 0.03,
      yaw: rng() * Math.PI * 2,
      scaleX: sc,
      scaleY: sc,
      scaleZ: sc,
    });
  }

  // E) 680 Cypress & Pine Tree Clusters (strictly outside river & clear of buildings!)
  for (let attempt = 0; attempt < 2600 && treePlacements.length < 680; attempt++) {
    const phi = rng() * Math.PI * 2.0;
    const x = (rng() * 2 - 1) * (VALLEY_HALF_LEN - 0.65);
    const s = sampleValley(x, phi);
    if (s.riverDist < 0.38) continue;
    if (!isClearOfBuildings(x, phi, 0.34)) continue;

    const sc = 0.68 + rng() * 0.85;
    treePlacements.push({
      x,
      phi,
      radius: s.radius + 0.025,
      yaw: rng() * Math.PI * 2,
      scaleX: sc * (0.85 + rng() * 0.3),
      scaleY: sc * (0.95 + rng() * 0.55),
      scaleZ: sc * (0.85 + rng() * 0.3),
    });
  }

  // F) 190 Riverside & Rural Golden Streetlamp / Homestead Beacons (sparkle in Nightfall mood!)
  for (let i = 0; i < 190; i++) {
    const phi = (i / 190) * Math.PI * 2.0;
    const side = i % 2 === 0 ? 1 : -1;
    const x = clamp(
      getRiverCenterX(phi) + side * (getRiverHalfWidth(phi) + 0.58),
      -VALLEY_HALF_LEN + 0.7,
      VALLEY_HALF_LEN - 0.7
    );
    const s = sampleValley(x, phi);
    if (s.riverDist < 0.25) continue;
    lampPlacements.push({
      x,
      phi,
      radius: s.radius - 0.06,
      yaw: 0,
      scaleX: 1,
      scaleY: 1,
      scaleZ: 1,
    });
  }

  // Build InstancedMeshes with crisp miniature proportions (origin y=0 at ground, growing along +Y)
  const houseWallGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.16, 0.18));
  houseWallGeo.translate(0, 0.08, 0);
  const houseWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ded4c0'),
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const houseWallsIM = new THREE.InstancedMesh(houseWallGeo, houseWallMat, farmhousePlacements.length);
  houseWallsIM.receiveShadow = true;

  const houseRoofGeo = trackGeo(createGableRoofGeometry(0.27, 0.10, 0.21));
  houseRoofGeo.translate(0, 0.155, 0);
  const houseRoofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#7c533e'),
      roughness: 0.86,
      metalness: 0.05,
    })
  );
  const houseRoofsIM = new THREE.InstancedMesh(houseRoofGeo, houseRoofMat, farmhousePlacements.length);

  // Subtle natural timber/shingle roof tint variation
  const roofPalette = [
    new THREE.Color('#7a523e'),
    new THREE.Color('#53565d'),
    new THREE.Color('#8f6041'),
    new THREE.Color('#625448'),
  ];
  for (let i = 0; i < farmhousePlacements.length; i++) {
    houseRoofsIM.setColorAt(i, roofPalette[i % roofPalette.length]);
  }
  if (houseRoofsIM.instanceColor) houseRoofsIM.instanceColor.needsUpdate = true;

  // Fine crisp miniature golden farmhouse window ribbons (never bulky glowing white blocks!)
  const houseWinGeo = trackGeo(new THREE.BoxGeometry(0.248, 0.036, 0.10));
  houseWinGeo.translate(0, 0.088, 0);
  const houseWinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f6d79c'),
      emissive: new THREE.Color('#ffb444'),
      emissiveIntensity: 0.25,
      roughness: 0.28,
      metalness: 0.08,
    })
  );
  const houseWinsIM = new THREE.InstancedMesh(houseWinGeo, houseWinMat, farmhousePlacements.length);

  // Timber & warm-terracotta Barns
  const barnBodyGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.25, 0.26));
  barnBodyGeo.translate(0, 0.125, 0);
  const barnMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#9c4430'),
      roughness: 0.8,
      metalness: 0.06,
    })
  );
  const barnsIM = new THREE.InstancedMesh(barnBodyGeo, barnMat, barnPlacements.length);

  const barnRoofGeo = trackGeo(createGableRoofGeometry(0.41, 0.15, 0.29));
  barnRoofGeo.translate(0, 0.245, 0);
  const barnRoofsIM = new THREE.InstancedMesh(barnRoofGeo, darkRibMat, barnPlacements.length);

  // Miniature Water Towers (vertical cylinder tank + narrow pedestal)
  const towerGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.07, 0.42, 8));
  towerGeo.translate(0, 0.21, 0);
  const towerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#cfd4da'),
      roughness: 0.52,
      metalness: 0.45,
    })
  );
  const waterTowersIM = new THREE.InstancedMesh(towerGeo, towerMat, waterTowerPlacements.length);

  // Elevated Arched Sky-River Bridges
  const bridgeGeo = trackGeo(createRiverBridgeGeometry());
  const bridgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d6cab6'),
      roughness: 0.62,
      metalness: 0.22,
    })
  );
  const bridgesIM = new THREE.InstancedMesh(bridgeGeo, bridgeMat, bridgePlacements.length);

  // Cypress / Pine Trees (sculpted slender evergreen silhouette)
  const treeGeo = trackGeo(new THREE.ConeGeometry(0.12, 0.44, 6));
  treeGeo.translate(0, 0.22, 0);
  const treeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#4a6942'),
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const treesIM = new THREE.InstancedMesh(treeGeo, treeMat, treePlacements.length);
  const treeColors = [
    new THREE.Color('#3f5c39'),
    new THREE.Color('#4e6f43'),
    new THREE.Color('#5a7547'),
    new THREE.Color('#354f34'),
  ];
  for (let i = 0; i < treePlacements.length; i++) {
    treesIM.setColorAt(i, treeColors[i % treeColors.length]);
  }
  if (treesIM.instanceColor) treesIM.instanceColor.needsUpdate = true;

  // Golden Riverside Streetlamps & Homestead Night Beacons
  const lampGeo = trackGeo(new THREE.SphereGeometry(0.048, 6, 6));
  const lampMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.4, 0.96, 0.42),
    })
  );
  const lampsIM = new THREE.InstancedMesh(lampGeo, lampMat, lampPlacements.length);

  const allInstancedMeshes = [
    houseWallsIM,
    houseRoofsIM,
    houseWinsIM,
    barnsIM,
    barnRoofsIM,
    waterTowersIM,
    bridgesIM,
    treesIM,
    lampsIM,
  ];
  for (const im of allInstancedMeshes) {
    im.frustumCulled = false;
    valleyGroup.add(im);
  }

  const instancedPropsTotal =
    farmhousePlacements.length * 3 +
    barnPlacements.length * 2 +
    waterTowerPlacements.length +
    bridgePlacements.length +
    treePlacements.length +
    lampPlacements.length;

  // Pre-allocated math helpers for zero-GC radial inward matrix updates
  const _m = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _up = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _fwd = new THREE.Vector3();
  const _rYaw = new THREE.Vector3();
  const _fYaw = new THREE.Vector3();
  const _scale = new THREE.Vector3();
  const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

  const updateInstancedSet = (
    meshes: THREE.InstancedMesh[],
    placements: PropPlacement[],
    spinAngle: number,
    extraScale = 1.0
  ) => {
    const cs = Math.cos(spinAngle);
    const sn = Math.sin(spinAngle);
    const edgeMargin = 0.055; // ~3.2° tuck right beneath titanium cutaway fascia lip
    const rampWidth = 0.085;

    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      const y0 = p.radius * Math.sin(p.phi);
      const z0 = p.radius * Math.cos(p.phi);
      // Exact Three.js rotation.x = spinAngle
      const yRot = y0 * cs - z0 * sn;
      const zRot = y0 * sn + z0 * cs;
      const theta = wrapAnglePi(Math.atan2(yRot, zRot));

      // Hide cleanly inside the 120° cutaway window (-50° to +70°) with smooth emergence under fascia
      if (theta > CUTAWAY_MIN_RAD - edgeMargin && theta < CUTAWAY_MAX_RAD + edgeMargin) {
        for (let mi = 0; mi < meshes.length; mi++) {
          meshes[mi].setMatrixAt(i, _zeroMat);
        }
        continue;
      }

      // Soft scale ramp near cutaway fascia lips so buildings slide out gracefully without pop
      const distLow = Math.abs(wrapAnglePi(theta - (CUTAWAY_MIN_RAD - edgeMargin)));
      const distHigh = Math.abs(wrapAnglePi(theta - (CUTAWAY_MAX_RAD + edgeMargin)));
      const lipFade = smoothstep(0.0, rampWidth, Math.min(distLow, distHigh));
      const visScale = lipFade * extraScale;

      const st = Math.sin(theta);
      const ct = Math.cos(theta);

      // Radially INWARD normal pointing directly toward central cylinder X-axis!
      _up.set(0, -st, -ct);
      _right.set(1, 0, 0);
      _fwd.set(0, ct, -st); // right x up = (0, cos, -sin) -> right-handed basis!

      const cy = Math.cos(p.yaw);
      const sy = Math.sin(p.yaw);
      _rYaw.set(cy, ct * sy, -st * sy);
      _fYaw.set(-sy, ct * cy, -st * cy);

      _m.makeBasis(_rYaw, _up, _fYaw);
      _scale.set(p.scaleX * visScale, p.scaleY * visScale, p.scaleZ * visScale);
      _m.scale(_scale);
      _pos.set(p.x, yRot, zRot);
      _m.setPosition(_pos);

      for (let mi = 0; mi < meshes.length; mi++) {
        meshes[mi].setMatrixAt(i, _m);
      }
    }

    for (let mi = 0; mi < meshes.length; mi++) {
      meshes[mi].instanceMatrix.needsUpdate = true;
    }
  };

  // =========================================================================
  // 4. CENTRAL LINEAR SOLAR-PIPE LIGHT CORE & TRANSLUCENT AXIAL CLOUD RIBBON
  // =========================================================================
  const solarSpineGroup = new THREE.Group();
  solarSpineGroup.name = 'SolarLightSpine';
  root.add(solarSpineGroup);

  const solarCoreGeo = trackGeo(new THREE.CylinderGeometry(0.13, 0.13, STATION_LENGTH - 1.4, 18));
  solarCoreGeo.rotateZ(Math.PI * 0.5);
  const solarCoreMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.38, 1.24, 0.94),
    })
  );
  const solarCoreMesh = new THREE.Mesh(solarCoreGeo, solarCoreMat);
  solarSpineGroup.add(solarCoreMesh);

  // Soft luminous plasma sheath around solar pipe
  const solarHaloGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, STATION_LENGTH - 1.6, 18, 1, true));
  solarHaloGeo.rotateZ(Math.PI * 0.5);
  const solarHaloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffdca2'),
      transparent: true,
      opacity: 0.19,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const solarHaloMesh = new THREE.Mesh(solarHaloGeo, solarHaloMat);
  solarSpineGroup.add(solarHaloMesh);

  // 11 delicate machined golden-titanium axial suspension rings along the solar pipe
  const collarGeo = trackGeo(new THREE.TorusGeometry(0.26, 0.036, 8, 20));
  collarGeo.rotateY(Math.PI * 0.5);
  for (let i = 0; i < 11; i++) {
    const cx = -11.0 + (i / 10) * 22.0;
    const collar = new THREE.Mesh(collarGeo, goldFoilMat);
    collar.position.x = cx;
    solarSpineGroup.add(collar);
  }

  // Translucent Axial Zero-G Cloud Ribbon (3 sculpted helical cloud streams + soft drifting axial cloud wisps!)
  const cloudRibbonMats: THREE.MeshBasicMaterial[] = [];
  const cloudRibbonMeshes: THREE.Mesh[] = [];
  for (let layer = 0; layer < 3; layer++) {
    const segsX = 64;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const radius = 0.92 + layer * 0.52;
    const width = 1.48 + layer * 0.42;
    const phase = layer * 2.15;
    const turns = 1.45 + layer * 0.45;

    for (let i = 0; i <= segsX; i++) {
      const t = i / segsX;
      const x = (t - 0.5) * (STATION_LENGTH - 3.2);
      const ang = t * Math.PI * 2.0 * turns + phase;
      const cy = Math.sin(ang) * radius;
      const cz = Math.cos(ang) * radius;
      const ty = Math.cos(ang) * width * 0.5;
      const tz = -Math.sin(ang) * width * 0.5;
      positions.push(x, cy - ty, cz - tz);
      positions.push(x, cy + ty, cz + tz);
      uvs.push(t * 2.4, 0);
      uvs.push(t * 2.4, 1);
    }
    for (let i = 0; i < segsX; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }

    const rGeo = trackGeo(new THREE.BufferGeometry());
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    rGeo.setIndex(indices);

    const cloudTexClone = textures.cloudRibbon.clone();
    cloudTexClone.needsUpdate = true;
    const rMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: cloudTexClone,
        color: new THREE.Color('#fff4e2'),
        transparent: true,
        opacity: 0.34 - layer * 0.05,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    cloudRibbonMats.push(rMat);

    const rMesh = new THREE.Mesh(rGeo, rMat);
    rMesh.renderOrder = 3;
    solarSpineGroup.add(rMesh);
    cloudRibbonMeshes.push(rMesh);
  }

  // Drifting volumetric soft cloud-puff sprites floating around the zero-G cloud spine
  const cloudPuffMat = trackMat(
    new THREE.SpriteMaterial({
      map: textures.softGlow,
      color: new THREE.Color('#f4ede2'),
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    })
  );
  const cloudPuffs: Array<{ sp: THREE.Sprite; baseX: number; rad: number; ang: number; speed: number }> = [];
  for (let i = 0; i < 32; i++) {
    const sp = new THREE.Sprite(cloudPuffMat);
    const bx = -10.4 + (i / 31) * 20.8;
    const rad = 0.55 + ((i * 7) % 11) * 0.14;
    const ang = i * 1.37;
    const sc = 1.6 + (i % 5) * 0.45;
    sp.scale.set(sc * 1.9, sc * 0.72, 1);
    sp.position.set(bx, Math.sin(ang) * rad, Math.cos(ang) * rad);
    sp.renderOrder = 4;
    solarSpineGroup.add(sp);
    cloudPuffs.push({ sp, baseX: bx, rad, ang, speed: 0.08 + (i % 4) * 0.025 });
  }

  // Interior linear illumination PointLights along the solar pipe (warms the 360° valley!)
  const interiorLights: THREE.PointLight[] = [];
  for (const lx of [-6.8, 0, 6.8]) {
    const pl = new THREE.PointLight('#ffebd0', 22.0, 22.0, 1.45);
    pl.position.set(lx, 0, 0);
    solarSpineGroup.add(pl);
    interiorLights.push(pl);
  }

  // =========================================================================
  // 5. STATIONARY AXIAL ZERO-G DOCKING HUB (Fore +X) & AFT GYRO STABILIZER (-X)
  // =========================================================================
  const dockingHubGroup = new THREE.Group();
  dockingHubGroup.name = 'AxialDockingHub';
  root.add(dockingHubGroup);

  const foreHubSub = new THREE.Group();
  const aftHubSub = new THREE.Group();
  dockingHubGroup.add(foreHubSub, aftHubSub);

  // Fore tapered hollow aerospace pressure cone (openEnded + DoubleSide so Explode view shows authentic shell!)
  const coneMat = trackMat(hullMat.clone());
  coneMat.side = THREE.DoubleSide;
  const foreConeGeo = trackGeo(new THREE.CylinderGeometry(2.15, 6.75, 2.2, 48, 1, true));
  foreConeGeo.rotateZ(-Math.PI * 0.5);
  const foreCone = new THREE.Mesh(foreConeGeo, coneMat);
  foreCone.position.x = 13.75;
  foreCone.castShadow = true;
  foreCone.receiveShadow = true;
  foreHubSub.add(foreCone);

  const foreRimRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(6.75, 0.14, 10, 48)).rotateY(Math.PI * 0.5),
    darkRibMat
  );
  foreRimRing.position.x = 12.66;
  foreHubSub.add(foreRimRing);

  // Central stationary zero-G docking spire (x = 14.8 to 19.6)
  const spireCoreGeo = trackGeo(new THREE.CylinderGeometry(1.18, 1.65, 3.6, 24));
  spireCoreGeo.rotateZ(-Math.PI * 0.5);
  const spireCore = new THREE.Mesh(spireCoreGeo, dockingMat);
  spireCore.position.x = 16.5;
  spireCore.castShadow = true;
  foreHubSub.add(spireCore);

  // Spherical zero-G transfer atrium node at x = 18.6
  const nodeSphere = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.38, 24, 18)), hullMat);
  nodeSphere.position.x = 18.4;
  foreHubSub.add(nodeSphere);

  // Luminous equatorial observation collar on the transfer sphere
  const obsRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.38, 0.08, 10, 32)), amberBeaconMat);
  obsRing.rotation.y = Math.PI * 0.5;
  obsRing.position.x = 18.4;
  foreHubSub.add(obsRing);

  // 4 Radial Zero-G Ranger Docking Arms with glowing guidance collars
  const armGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 2.35, 14));
  const collarRingGeo = trackGeo(new THREE.TorusGeometry(0.42, 0.055, 8, 18));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const armHolder = new THREE.Group();
    armHolder.position.set(18.4, 0, 0);
    armHolder.rotation.x = a;

    const arm = new THREE.Mesh(armGeo, darkRibMat);
    arm.position.y = 2.05;
    armHolder.add(arm);

    const dockPad = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.46, 0.42, 0.32, 16)),
      dockingMat
    );
    dockPad.position.y = 3.25;
    armHolder.add(dockPad);

    const guideRing = new THREE.Mesh(collarRingGeo, i % 2 === 0 ? iceBeaconMat : amberBeaconMat);
    guideRing.rotation.x = Math.PI * 0.5;
    guideRing.position.y = 3.42;
    armHolder.add(guideRing);

    foreHubSub.add(armHolder);
  }

  // Forward telemetry comm-needle & dish
  const antennaShaft = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.06, 0.16, 2.9, 10)).rotateZ(-Math.PI * 0.5),
    darkRibMat
  );
  antennaShaft.position.x = 20.9;
  foreHubSub.add(antennaShaft);

  const tipBeacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 10, 10)), iceBeaconMat);
  tipBeacon.position.x = 22.4;
  foreHubSub.add(tipBeacon);

  // Aft tapered hollow aerospace pressure cone + Reaction Gyro Stabilizer (x = -12.7 to -17.4)
  const aftConeGeo = trackGeo(new THREE.CylinderGeometry(6.75, 2.35, 2.3, 48, 1, true));
  aftConeGeo.rotateZ(-Math.PI * 0.5);
  const aftCone = new THREE.Mesh(aftConeGeo, coneMat);
  aftCone.position.x = -13.85;
  aftCone.castShadow = true;
  aftCone.receiveShadow = true;
  aftHubSub.add(aftCone);

  const aftRimRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(6.75, 0.14, 10, 48)).rotateY(Math.PI * 0.5),
    darkRibMat
  );
  aftRimRing.position.x = -12.7;
  aftHubSub.add(aftRimRing);

  const aftHousing = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.72, 1.35, 2.6, 24)).rotateZ(-Math.PI * 0.5),
    dockingMat
  );
  aftHousing.position.x = -16.1;
  aftHubSub.add(aftHousing);

  const aftThrusterRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.15, 0.11, 10, 28)).rotateY(Math.PI * 0.5),
    amberBeaconMat
  );
  aftThrusterRing.position.x = -17.4;
  aftHubSub.add(aftThrusterRing);

  // =========================================================================
  // 6. COUNTER-ROTATING EXTERNAL DOCKING & STABILIZER RINGS
  // =========================================================================
  const counterRingsGroup = new THREE.Group();
  counterRingsGroup.name = 'CounterRotatingRings';
  root.add(counterRingsGroup);

  const buildCounterRing = (
    radius: number,
    tubeRadius: number,
    spokeCount: number,
    innerR: number,
    accentMat: THREE.Material
  ): THREE.Group => {
    const rg = new THREE.Group();
    const mainTorus = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(radius, tubeRadius, 12, 64)).rotateY(Math.PI * 0.5),
      darkRibMat
    );
    mainTorus.castShadow = true;
    rg.add(mainTorus);

    // Secondary gold thermal collar band
    const goldBand = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(radius - tubeRadius * 0.72, tubeRadius * 0.34, 8, 48)).rotateY(Math.PI * 0.5),
      goldFoilMat
    );
    rg.add(goldBand);

    // Radial spokes & docking node pods
    const spokeLen = radius - innerR;
    const spokeGeo = trackGeo(new THREE.BoxGeometry(0.24, spokeLen, 0.24));
    const podGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.52, 0.52));
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, hullMat);
      const midR = innerR + spokeLen * 0.5;
      spoke.position.set(0, Math.sin(a) * midR, Math.cos(a) * midR);
      spoke.rotation.x = Math.atan2(Math.cos(a), Math.sin(a));
      rg.add(spoke);

      const pod = new THREE.Mesh(podGeo, dockingMat);
      pod.position.set(0, Math.sin(a) * (radius + tubeRadius * 0.65), Math.cos(a) * (radius + tubeRadius * 0.65));
      pod.rotation.x = Math.atan2(Math.cos(a), Math.sin(a));
      rg.add(pod);

      const lightDot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 8, 8)), accentMat);
      lightDot.position.set(0.34, Math.sin(a) * (radius + tubeRadius), Math.cos(a) * (radius + tubeRadius));
      rg.add(lightDot);
    }
    return rg;
  };

  const foreOuterRing = buildCounterRing(7.72, 0.26, 8, 6.75, iceBeaconMat);
  foreOuterRing.position.x = 12.65;
  const foreInnerRing = buildCounterRing(4.35, 0.20, 6, 2.1, amberBeaconMat);
  foreInnerRing.position.x = 15.15;
  const aftOuterRing = buildCounterRing(7.72, 0.26, 8, 6.75, amberBeaconMat);
  aftOuterRing.position.x = -12.65;

  counterRingsGroup.add(foreOuterRing, foreInnerRing, aftOuterRing);

  // =========================================================================
  // 7. ORBITAL RANGER SHUTTLES (4 Craft with Animated GLSL Thruster Plumes!)
  // =========================================================================
  const shuttlesGroup = new THREE.Group();
  shuttlesGroup.name = 'OrbitalShuttles';
  root.add(shuttlesGroup);

  const rangerHullMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#eae4d8'),
      roughness: 0.34,
      metalness: 0.32,
    })
  );
  const rangerHeatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#22262e'),
      roughness: 0.68,
      metalness: 0.55,
    })
  );
  const rangerGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#162436'),
      roughness: 0.08,
      metalness: 0.88,
    })
  );

  const plumeUniforms = {
    uTime: { value: 0 },
    uSlingshot: { value: 0 },
    uBlue: { value: 0 },
  };

  const rangers: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const r = createRangerShuttle(
      plumeUniforms,
      rangerHullMat,
      rangerHeatMat,
      rangerGlassMat,
      amberBeaconMat
    );
    const sc = i === 0 ? 1.15 : 0.92;
    r.scale.setScalar(sc);
    shuttlesGroup.add(r);
    rangers.push(r);
  }

  // Create CAD Anchor markers attached to exact assemblies so Explode Callouts track smoothly!
  const makeAnchor = (parent: THREE.Object3D, x: number, y: number, z: number): THREE.Object3D => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };

  const anchors: CooperStationAnchors = {
    outerHull: makeAnchor(outerHullGroup, -5.5, -5.2, -5.6),
    mirrorWings: makeAnchor(upperWingGroup, -2.5, 8.8, 2.2),
    valleyShell: makeAnchor(valleyGroup, -2.0, -5.2, 2.4),
    solarSpine: makeAnchor(solarSpineGroup, 1.5, 0.4, 0.2),
    dockingHub: makeAnchor(foreHubSub, 18.6, 1.2, 0.6),
    counterRings: makeAnchor(foreOuterRing, 0.0, 6.2, 4.4),
    shuttles: rangers[0],
  };

  // Pre-allocated colors for mood blending
  const valleyDayCol = new THREE.Color('#ece6d6');
  const valleyBlueCol = new THREE.Color('#dce8f4');
  const valleyNightCol = new THREE.Color('#27324b');

  const houseWallDayCol = new THREE.Color('#ded4c0');
  const houseWallBlueCol = new THREE.Color('#d2dce8');
  const houseWallNightCol = new THREE.Color('#2b364d');

  const riverDayCol = new THREE.Color('#2c6b8a');
  const riverBlueCol = new THREE.Color('#3380b2');
  const riverNightCol = new THREE.Color('#1a2b46');

  const solarGoldCol = new THREE.Color(1.38, 1.24, 0.94);
  const solarBlueCol = new THREE.Color(1.12, 1.38, 1.68);
  const solarNightCol = new THREE.Color(0.52, 0.30, 0.14);

  const cloudGoldCol = new THREE.Color('#fff3df');
  const cloudBlueCol = new THREE.Color('#dff2ff');
  const cloudNightCol = new THREE.Color('#5a6b8e');

  const interiorLightGold = new THREE.Color('#ffead0');
  const interiorLightBlue = new THREE.Color('#d4eeff');
  const interiorLightNight = new THREE.Color('#5a6fa0');

  const tmpPos = new THREE.Vector3();
  const tmpNext = new THREE.Vector3();

  const mixThreeColors = (
    out: THREE.Color,
    c0: THREE.Color,
    w0: number,
    c1: THREE.Color,
    w1: number,
    c2: THREE.Color,
    w2: number
  ): THREE.Color => {
    out.r = c0.r * w0 + c1.r * w1 + c2.r * w2;
    out.g = c0.g * w0 + c1.g * w1 + c2.g * w2;
    out.b = c0.b * w0 + c1.b * w1 + c2.b * w2;
    return out;
  };

  // Initialize instanced props at starting spin angle
  updateInstancedSet([houseWallsIM, houseRoofsIM, houseWinsIM], farmhousePlacements, currentSpinAngle);
  updateInstancedSet([barnsIM, barnRoofsIM], barnPlacements, currentSpinAngle);
  updateInstancedSet([waterTowersIM], waterTowerPlacements, currentSpinAngle);
  updateInstancedSet([bridgesIM], bridgePlacements, currentSpinAngle);
  updateInstancedSet([treesIM], treePlacements, currentSpinAngle);
  updateInstancedSet([lampsIM], lampPlacements, currentSpinAngle);

  return {
    root,
    anchors,
    instancedPropsTotal,
    getSpinAngle: () => currentSpinAngle,
    getDetailCameraPose: () => {
      root.updateMatrixWorld(true);
      // Positioned cleanly right outside the sunlit 120° cutaway rim peering diagonally down
      // the full concave inverted-gravity valley, upside-down river, glowing houses, cloud spine & Ranger!
      const pWorld = root.localToWorld(new THREE.Vector3(7.4, 0.95, 11.4));
      const tWorld = root.localToWorld(new THREE.Vector3(-4.2, -0.35, -3.2));
      return {
        pos: [Number(pWorld.x.toFixed(3)), Number(pWorld.y.toFixed(3)), Number(pWorld.z.toFixed(3))],
        target: [Number(tWorld.x.toFixed(3)), Number(tWorld.y.toFixed(3)), Number(tWorld.z.toFixed(3))],
      };
    },
    update(simTime, explode, moodWeights, slingshotIntensity) {
      // Smooth continuous rotation of O'Neill habitat cylinder (0.14 rad/s baseline)
      const spinSpeed = 0.14 + slingshotIntensity * 0.10;
      currentSpinAngle = 0.42 + simTime * spinSpeed;
      rotatingHabitatGroup.rotation.x = currentSpinAngle;
      spinUniform.value = currentSpinAngle;

      // Update GPU-instanced inverted-gravity micro-world synced to rotation
      updateInstancedSet([houseWallsIM, houseRoofsIM, houseWinsIM], farmhousePlacements, currentSpinAngle);
      updateInstancedSet([barnsIM, barnRoofsIM], barnPlacements, currentSpinAngle);
      updateInstancedSet([waterTowersIM], waterTowerPlacements, currentSpinAngle);
      updateInstancedSet([bridgesIM], bridgePlacements, currentSpinAngle);
      updateInstancedSet([treesIM], treePlacements, currentSpinAngle);
      // Lamps grow brighter & fuller in Nightfall mood
      const lampScale = 0.55 + moodWeights.night * 0.85;
      updateInstancedSet([lampsIM], lampPlacements, currentSpinAngle, lampScale);

      // Counter-rotating external docking & stabilizer rings
      foreOuterRing.rotation.x = simTime * 0.21;
      foreInnerRing.rotation.x = -simTime * 0.15;
      aftOuterRing.rotation.x = -simTime * 0.21;

      // Axial cloud ribbon gentle zero-G drift & spiral rotation
      for (let i = 0; i < cloudRibbonMeshes.length; i++) {
        cloudRibbonMeshes[i].rotation.x = simTime * (0.045 + i * 0.02) * (i % 2 === 0 ? 1 : -1);
        const tex = cloudRibbonMats[i].map;
        if (tex) {
          tex.offset.x = (simTime * (0.028 + i * 0.012)) % 1.0;
        }
        mixThreeColors(
          cloudRibbonMats[i].color,
          cloudGoldCol,
          moodWeights.gold,
          cloudBlueCol,
          moodWeights.blueshift,
          cloudNightCol,
          moodWeights.night
        );
        cloudRibbonMats[i].opacity = (0.34 - i * 0.05) * (1.0 - moodWeights.night * 0.42);
      }

      // Soft axial cloud puff drift along zero-G centerline
      mixThreeColors(
        cloudPuffMat.color,
        cloudGoldCol,
        moodWeights.gold,
        cloudBlueCol,
        moodWeights.blueshift,
        cloudNightCol,
        moodWeights.night
      );
      cloudPuffMat.opacity = 0.19 * (1.0 - moodWeights.night * 0.52);
      for (let i = 0; i < cloudPuffs.length; i++) {
        const p = cloudPuffs[i];
        const a = p.ang + simTime * p.speed;
        p.sp.position.set(p.baseX + Math.sin(simTime * 0.15 + i) * 0.45, Math.sin(a) * p.rad, Math.cos(a) * p.rad);
      }

      // Mood lighting & emissive transformation inside Cooper Station!
      mixThreeColors(
        valleyMat.color,
        valleyDayCol,
        moodWeights.gold,
        valleyBlueCol,
        moodWeights.blueshift,
        valleyNightCol,
        moodWeights.night
      );
      // Nightfall ignites thousands of golden village & road lights 360° upside-down!
      valleyMat.emissiveIntensity = 0.07 + moodWeights.night * 2.45;

      mixThreeColors(
        riverMat.color,
        riverDayCol,
        moodWeights.gold,
        riverBlueCol,
        moodWeights.blueshift,
        riverNightCol,
        moodWeights.night
      );
      riverMat.emissiveIntensity = 0.26 + moodWeights.gold * 0.12 + moodWeights.blueshift * 0.22 + moodWeights.night * 0.35;

      // Farmhouse walls shift cleanly into deep evening silhouette at night while golden windows pop!
      mixThreeColors(
        houseWallMat.color,
        houseWallDayCol,
        moodWeights.gold,
        houseWallBlueCol,
        moodWeights.blueshift,
        houseWallNightCol,
        moodWeights.night
      );
      houseWinMat.emissiveIntensity = 0.24 + moodWeights.night * 2.55;
      valleyMat.emissiveIntensity = 0.05 + moodWeights.night * 3.05;
      lampMat.color.setRGB(
        1.15 + moodWeights.night * 1.15,
        0.78 + moodWeights.night * 0.72,
        0.32 + moodWeights.night * 0.26
      );

      // Central Solar-Pipe Light Core dims to twilight ember in Nightfall so curved night city shines!
      mixThreeColors(
        solarCoreMat.color,
        solarGoldCol,
        moodWeights.gold,
        solarBlueCol,
        moodWeights.blueshift,
        solarNightCol,
        moodWeights.night
      );
      solarHaloMat.opacity = 0.26 * (1.0 - moodWeights.night * 0.68);

      const interiorIntensity =
        24.0 * moodWeights.gold + 22.0 * moodWeights.blueshift + 5.2 * moodWeights.night;
      for (const pl of interiorLights) {
        pl.intensity = interiorIntensity;
        mixThreeColors(
          pl.color,
          interiorLightGold,
          moodWeights.gold,
          interiorLightBlue,
          moodWeights.blueshift,
          interiorLightNight,
          moodWeights.night
        );
      }

      // Explode CAD Axial & Radial Separation (smooth eased transitions)
      const e = explode * explode * (3 - 2 * explode);
      outerHullGroup.position.set(0, -2.5 * e, -5.6 * e);
      upperWingGroup.position.set(0, 4.4 * e, 2.2 * e);
      lowerWingGroup.position.set(0, -4.4 * e, 2.2 * e);
      solarSpineGroup.position.set(0, 5.6 * e, 4.2 * e);
      foreHubSub.position.set(6.4 * e, 0, 0);
      aftHubSub.position.set(-5.0 * e, 0, 0);
      foreOuterRing.position.x = 12.65 + 3.1 * e;
      foreInnerRing.position.x = 15.15 + 4.4 * e;
      aftOuterRing.position.x = -12.65 - 2.8 * e;

      // Update Ranger Orbital Shuttles (smooth glide + dramatic Slingshot burn + clean Explode showcase)
      plumeUniforms.uTime.value = simTime;
      plumeUniforms.uSlingshot.value = slingshotIntensity;
      plumeUniforms.uBlue.value = moodWeights.blueshift;

      const evalRangerCurve = (idx: number, t: number, out: THREE.Vector3): THREE.Vector3 => {
        if (idx === 0) {
          // Hero Ranger-01: gliding gracefully right past the cutaway rim toward Fore Docking Collar!
          // Framed cleanly in BOTH Hero view AND Detail valley view!
          const u = (t * 0.075) % 1.0;
          const x = 1.6 + Math.sin(u * Math.PI * 2) * 3.4 + e * 6.8;
          const y = 0.85 + Math.cos(u * Math.PI * 2) * 0.95 + e * 3.2;
          const z = 7.45 + Math.sin(u * Math.PI * 2 + 0.8) * 0.85 + e * 2.6;
          return out.set(x, y, z);
        }
        if (idx === 1) {
          // Ranger-02: hovering & aligning near the Fore Zero-G Docking Hub
          const a = t * 0.26 + 0.5;
          return out.set(
            18.6 + Math.sin(a) * 1.2 + e * 6.8,
            3.8 + Math.cos(a) * 0.85 + e * 1.8,
            3.4 + Math.sin(a * 0.7) * 1.4
          );
        }
        if (idx === 2) {
          // Ranger-03: outer inclined patrol orbit around the megastructure
          const a = t * 0.22 + 2.1;
          return out.set(
            Math.cos(a) * 15.5,
            Math.sin(a) * 10.2 + 1.5,
            Math.sin(a) * 6.2 + 8.5 + e * 3.0
          );
        }
        // Ranger-04: lower-fore slingshot vanguard
        const a = t * 0.30 + 4.4;
        return out.set(
          11.2 + Math.sin(a) * 4.2 + e * 4.5,
          -5.8 + Math.cos(a) * 1.4 - e * 1.6,
          7.6 + Math.cos(a) * 2.4 + e * 1.5
        );
      };

      const speedMult = 1.0 + slingshotIntensity * 2.2;
      const tFlight = simTime * speedMult;
      for (let i = 0; i < rangers.length; i++) {
        evalRangerCurve(i, tFlight, tmpPos);
        evalRangerCurve(i, tFlight + 0.08, tmpNext);
        rangers[i].position.copy(tmpPos);
        rangers[i].lookAt(root.localToWorld(tmpNext.clone()));
        // Bank dynamically into slingshot curve
        if (slingshotIntensity > 0.01) {
          rangers[i].rotateZ(slingshotIntensity * 0.42 * (i % 2 === 0 ? 1 : -1));
        }
      }
    },
    dispose() {
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
    },
  };
}
