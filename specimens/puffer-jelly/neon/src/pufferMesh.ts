import * as THREE from 'three';
import { ColourwaySpec } from './palettes';
import {
  createCrystalSpineMaterial,
  createGossamerFinMaterial,
  createJellySkinMaterial,
  FinUniforms,
  JellyUniforms,
  SpineUniforms,
} from './shaders';

export interface PufferDeformState {
  inflation: number; // 0..1 (can slightly overshoot ~1.06 on juicy poke spring)
  squash: number; // positive = squashed flat vertically, negative = stretched vertically
  wobblePhase: number;
  wobbleAmp: number;
  pokeDir: THREE.Vector3; // local unit dir of poke
  pokeDepth: number; // 0..0.35
  time: number;
  blink: number; // 0..1
  indignant: number; // 0..1
  squint: number; // 0..1 (deflating)
  happy: number; // 0..1 (eating clam)
  chewPhase: number; // 0..1 rhythmic mouth chew
  deflateBlow: number; // 0..1 mouth whistling pucker
  finEnergy: number; // 0..1 extra frantic flutter
  tailWag: number; // -1..1
}

interface SpineSite {
  dir: THREE.Vector3;
  tangentBack: THREE.Vector3;
  baseScale: number;
  lengthFactor: number;
  threshold: number;
  phaseOffset: number;
}

export interface PufferSpecimen {
  root: THREE.Group;
  bodyMesh: THREE.Mesh;
  wireMesh: THREE.Mesh;
  spineMesh: THREE.InstancedMesh;
  mouthWorldPos: THREE.Vector3;
  mouthWorldDir: THREE.Vector3;
  totalSpines: number;
  spinesErect: number;
  update: (state: PufferDeformState) => void;
  getBottomExtent: (inflation: number, squash: number) => number;
  getFootprintRadius: (inflation: number, squash: number) => number;
  applyPalette: (palette: ColourwaySpec) => void;
  setShowMesh: (show: boolean) => void;
  dispose: () => void;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Evaluates the base calm teardrop dwarf pufferfish shape at unit direction (ux, uy, uz).
 * Nose faces +Z, dorsal crown is +Y, pearlescent resting belly is -Y.
 */
function evalCalmShape(ux: number, uy: number, uz: number, out: THREE.Vector3): THREE.Vector3 {
  // Base chubby dwarf-puffer ellipsoid
  let rx = 0.72;
  let ry = 0.65;
  let rz = 1.04;

  // Taper smoothly toward rear tail peduncle (uz < -0.15)
  const rear = smoothstep(-0.10, -0.96, uz);
  const tailPinch = 1.0 - 0.68 * Math.pow(rear, 1.35);
  rx *= tailPinch;
  ry *= 1.0 - 0.62 * Math.pow(rear, 1.4);

  // Cute slightly plump cheeks & forehead fullness in front
  const frontFull = Math.exp(-Math.pow((uz - 0.42) * 2.1, 2));
  rx *= 1.0 + 0.13 * frontFull;
  ry *= 1.0 + 0.05 * frontFull;

  // Subtle pout snout taper at very nose tip (+Z)
  const snout = smoothstep(0.76, 1.0, uz);
  rx *= 1.0 - 0.10 * snout;
  ry *= 1.0 - 0.08 * snout;

  let x = ux * rx;
  let y = uy * ry;
  let z = uz * rz;

  // Slight adorable dorsal arch & tail lift
  y += 0.08 * rear * (1.0 - 0.3 * Math.abs(ux));

  // Gently cushioned pearlescent resting belly
  if (uy < -0.22) {
    const flat = smoothstep(-0.22, -0.92, uy);
    y += 0.085 * flat * (1.0 - 0.4 * rear);
  }

  // Cute subtle cheek pillows under the eyes
  const cheekZone =
    Math.exp(-Math.pow((Math.abs(ux) - 0.66) * 3.1, 2)) *
    Math.exp(-Math.pow((uy + 0.08) * 3.4, 2)) *
    Math.exp(-Math.pow((uz - 0.56) * 2.8, 2));
  x += Math.sign(ux) * 0.055 * cheekZone;
  z += 0.03 * cheekZone;

  // Tail peduncle extension slightly rearward
  z -= 0.16 * Math.pow(rear, 2.2);

  out.set(x, y, z);
  return out;
}

/**
 * Evaluates the inflated crystal-balloon sphere shape (~2.35x dramatic puff expansion!).
 * Lower belly and cheeks puff dramatically round while the tail pulls into a hilarious tiny stub.
 */
function evalPuffedShape(ux: number, uy: number, uz: number, out: THREE.Vector3): THREE.Vector3 {
  const baseRadius = 1.30;
  let rx = baseRadius * 1.02;
  let ry = baseRadius * 0.99;
  let rz = baseRadius * 1.01;

  // Extra belly-sac fullness on lower half (real puffers swallow into their belly sac)
  const bellySwell = smoothstep(0.15, -0.85, uy);
  rx *= 1.0 + 0.06 * bellySwell;
  rz *= 1.0 + 0.05 * bellySwell;

  // Hilarious puffed-out indignant cheeks
  const cheekPuff =
    Math.exp(-Math.pow((Math.abs(ux) - 0.68) * 2.6, 2)) *
    Math.exp(-Math.pow((uy + 0.04) * 2.8, 2)) *
    Math.exp(-Math.pow((uz - 0.54) * 2.6, 2));

  // Tiny stubby tail nub poking slightly out the back of the giant taut sphere
  const tailNub = smoothstep(-0.88, -0.995, uz);

  let x = ux * rx + Math.sign(ux) * 0.095 * cheekPuff;
  let y = uy * ry - 0.08 * bellySwell + 0.04 * tailNub;
  let z = uz * rz + 0.045 * cheekPuff - 0.13 * tailNub;

  // Slight gentle tabletop kiss flattening only on very bottom pole
  if (uy < -0.78) {
    const f = smoothstep(-0.78, -1.0, uy);
    y += 0.04 * f;
  }

  out.set(x, y, z);
  return out;
}

/**
 * Generates ~148 Fibonacci-sphere spine anchor sites masked cleanly away from
 * the adorable face (eyes, cheeks, mouth) and fin sockets.
 */
function buildSpineSites(targetCount: number): SpineSite[] {
  const sites: SpineSite[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const candidates = targetCount + 64;

  for (let i = 0; i < candidates; i++) {
    const y = 1 - (2 * (i + 0.5)) / candidates;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;
    const dir = new THREE.Vector3(x, y, z).normalize();

    // Exclude front face zone (eyes, brow, cheeks, mouth) so the face stays irresistibly cute & clear!
    if (dir.z > 0.54 && dir.y > -0.34 && Math.abs(dir.x) < 0.78) continue;
    if (dir.z > 0.74 && Math.abs(dir.x) < 0.56) continue;

    // Exclude left/right pectoral fin root sockets
    if (Math.abs(dir.x) > 0.78 && Math.abs(dir.y + 0.05) < 0.25 && Math.abs(dir.z - 0.14) < 0.26) continue;

    // Exclude tail peduncle & dorsal fin attachment strips
    if (dir.z < -0.84) continue;
    if (Math.abs(dir.x) < 0.15 && dir.y > 0.58 && dir.z < -0.10 && dir.z > -0.68) continue;

    // Exclude tiny very-bottom contact patch so spines don't poke awkwardly through the tabletop
    if (dir.y < -0.90) continue;

    // Tangent pointing softly backward along fish streamline (for calm tucked spine pose)
    const back = new THREE.Vector3(0, 0.08, -1);
    const tangentBack = back
      .clone()
      .addScaledVector(dir, -back.dot(dir))
      .normalize();
    if (tangentBack.lengthSq() < 0.01) tangentBack.set(0, 1, 0);

    // Slight natural biological variation: fuller bolder spines along flanks & belly, delicate near forehead
    const bellyBonus = smoothstep(0.35, -0.65, dir.y) * 0.25;
    const hash = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const baseScale = 0.85 + 0.30 * hash + bellyBonus * 0.35;
    const lengthFactor = 0.86 + 0.32 * ((hash * 3.7) % 1) + bellyBonus;
    // Threshold at which each spine visibly counts as erected (staggered organically across 0.12..0.72)
    const threshold = 0.12 + 0.58 * ((i * 0.6180339) % 1);

    sites.push({
      dir,
      tangentBack,
      baseScale,
      lengthFactor,
      threshold,
      phaseOffset: hash * Math.PI * 2,
    });
    if (sites.length >= targetCount) break;
  }

  return sites;
}

/**
 * Sculpted soft gelatin teardrop crystal spine (flared gummy base + softly rounded crystal tip).
 */
function createCrystalSpineGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.092, 0.0),
    new THREE.Vector2(0.076, 0.10),
    new THREE.Vector2(0.056, 0.28),
    new THREE.Vector2(0.040, 0.54),
    new THREE.Vector2(0.026, 0.78),
    new THREE.Vector2(0.015, 0.93),
    new THREE.Vector2(0.006, 0.985),
    new THREE.Vector2(0.0001, 1.0),
  ];
  const geom = new THREE.LatheGeometry(pts, 12);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Custom macro glossy eye ShaderMaterial:
 * Liquid obsidian pupil + luminous golden-pearl iris crescent + crisp dual studio catchlights
 * + smooth animated blink, indignant pupil dilation, deflate squint (> <), and happy crescent (^ ^)!
 */
function createMacroEyeMaterial(palette: ColourwaySpec, isRightEye: boolean): {
  material: THREE.ShaderMaterial;
  uniforms: Record<string, { value: unknown }>;
  applyPalette: (p: ColourwaySpec) => void;
} {
  const uniforms = {
    uIrisRing: { value: new THREE.Color(palette.irisRing) },
    uSkinTint: { value: new THREE.Color(palette.dorsalBase) },
    uBlink: { value: 0 },
    uIndignant: { value: 0 },
    uSquint: { value: 0 },
    uHappy: { value: 0 },
    uSide: { value: isRightEye ? 1.0 : -1.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldN;
      varying vec3 vWorldP;
      void main() {
        vLocalPos = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldP = wp.xyz;
        vWorldN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uIrisRing;
      uniform vec3 uSkinTint;
      uniform float uBlink;
      uniform float uIndignant;
      uniform float uSquint;
      uniform float uHappy;
      uniform float uSide;

      varying vec3 vLocalPos;
      varying vec3 vWorldN;
      varying vec3 vWorldP;

      void main() {
        vec3 p = normalize(vLocalPos);
        // Front of eye looks down +Z in eye-local space
        vec2 uv = p.xy;
        float r = length(uv);
        float front = step(-0.2, p.z);

        // Liquid dark glossy espresso-obsidian base
        vec3 pupilDark = vec3(0.012, 0.009, 0.008);
        vec3 scleraOuter = mix(uSkinTint * 0.36, vec3(0.06, 0.04, 0.035), 0.55);

        // Delicate luminous golden-pearl iris ring around giant adorable liquid pupil!
        // Pupil tightens indignantly (O _ O) when puffed up!
        float pupilR = mix(0.75, 0.56, uIndignant);
        float irisOuter = 0.89;
        float irisRing = smoothstep(pupilR - 0.05, pupilR + 0.04, r) * (1.0 - smoothstep(irisOuter - 0.05, irisOuter + 0.04, r));

        // Subtle radial shimmer + bright lower-crescent pearl glow inside iris
        float ang = atan(uv.y, uv.x);
        float radialFiber = 0.88 + 0.12 * sin(ang * 24.0);
        float lowerGlow = smoothstep(0.30, -0.75, uv.y) * 0.80 + 0.30;
        vec3 irisCol = mix(uIrisRing * 0.45, uIrisRing * 1.25 + vec3(0.14, 0.11, 0.06), lowerGlow * radialFiber);

        // Tiny bright pearl rim sparkle at bottom of iris
        float lowerArc = exp(-pow((r - 0.78) * 16.0, 2.0)) * smoothstep(-0.15, -0.75, uv.y);

        vec3 eyeCol = mix(pupilDark, irisCol, irisRing * front);
        eyeCol = mix(eyeCol, scleraOuter, smoothstep(irisOuter, 0.99, r));
        eyeCol += uIrisRing * lowerArc * 0.48 * front;

        // Crisp DUAL studio catchlights (baked cleanly in front cornea space so eyes sparkle at every angle!)
        vec2 c1 = uv - vec2(-0.26, 0.29);
        float catch1 = exp(-dot(c1 * vec2(1.0, 1.2), c1 * vec2(1.0, 1.2)) * 42.0);
        float catch1Sharp = smoothstep(0.28, 0.52, catch1);
        vec2 c2 = uv - vec2(0.27, -0.24);
        float catch2 = exp(-dot(c2, c2) * 140.0);
        float catch2Sharp = smoothstep(0.24, 0.52, catch2);

        // Real 3D glossy wet cornea specular reflection from overhead key light
        vec3 N = normalize(vWorldN);
        vec3 V = normalize(cameraPosition - vWorldP);
        vec3 L = normalize(vec3(-4.2, 7.6, 5.2));
        vec3 H = normalize(L + V);
        float specWet = pow(max(dot(N, H), 0.0), 96.0);
        float rimWet = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);

        eyeCol += vec3(1.0, 0.99, 0.97) * (catch1Sharp * 1.15 + catch2Sharp * 0.85) * front;
        eyeCol += vec3(1.0, 0.98, 0.94) * specWet * 0.92 + vec3(0.95, 0.92, 0.86) * rimWet * 0.22;

        // Warm lit jelly skin tone for smooth blink / happy (^ ^) / squint (> <) closed lids
        float lidLit = 0.65 + 0.35 * clamp(dot(N, L), 0.0, 1.0);
        vec3 closedLidBase = mix(uSkinTint, vec3(0.98, 0.95, 0.90), 0.38) * lidLit
                           + vec3(1.0, 0.98, 0.95) * (specWet * 0.45 + rimWet * 0.16);

        // Expression 1: Smooth cute eyelid blink
        float eyelidMask = 0.0;
        if (uBlink > 0.01) {
          float lidY = mix(1.05, -0.05, uBlink);
          eyelidMask = max(eyelidMask, smoothstep(lidY - 0.07, lidY + 0.05, uv.y));
        }

        // Expression 2: Joyful curved crescent happy eyes (^ ^) during Feed Clam!
        if (uHappy > 0.01) {
          float archY = 0.16 - 0.78 * uv.x * uv.x;
          float dArch = abs(uv.y - archY);
          float inSpan = 1.0 - smoothstep(0.46, 0.58, abs(uv.x));
          float stroke = (1.0 - smoothstep(0.068, 0.105, dArch)) * inSpan * front;
          vec3 happyFace = mix(closedLidBase, vec3(0.06, 0.035, 0.025), stroke);
          eyeCol = mix(eyeCol, happyFace, uHappy);
        }

        // Expression 3: Comedic deflate squint (> <) during Deflate Fizz!
        if (uSquint > 0.01) {
          float sx = uv.x * uSide;
          float chevDist = abs(abs(uv.y) - clamp((sx + 0.38) * 0.64, 0.0, 0.44));
          float inSpan = smoothstep(-0.44, -0.34, sx) * (1.0 - smoothstep(0.32, 0.44, sx));
          float stroke = (1.0 - smoothstep(0.065, 0.105, chevDist)) * inSpan * front;
          vec3 squintFace = mix(closedLidBase, vec3(0.06, 0.035, 0.025), stroke);
          eyeCol = mix(eyeCol, squintFace, uSquint);
        }

        // Apply blink lid smoothly on top if blinking
        if (eyelidMask > 0.001) {
          eyeCol = mix(eyeCol, closedLidBase, eyelidMask * (1.0 - max(uHappy, uSquint)));
        }

        gl_FragColor = vec4(eyeCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const applyPalette = (p: ColourwaySpec) => {
    uniforms.uIrisRing.value.set(p.irisRing);
    uniforms.uSkinTint.value.set(p.dorsalBase);
  };

  return { material, uniforms, applyPalette };
}

/**
 * Creates a gracefully shaped translucent fan fin BufferGeometry.
 * Root sits at local origin (x=0), blade extends outward along +X (uv.x = 0..1)
 * and fans vertically along Y (uv.y = 0..1) with gentle organic curvature.
 */
function createFanFinGeometry(
  length: number,
  spreadAngle: number,
  rootWidth: number,
  archZ: number,
  segsR = 14,
  segsA = 12
): THREE.BufferGeometry {
  const geom = new THREE.PlaneGeometry(1, 1, segsR, segsA);
  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i); // 0 = root, 1 = trailing edge
    const v = uv.getY(i); // 0..1 across fan width
    const fanSigned = (v - 0.5) * 2; // -1..1

    // Rounded paddle fan envelope
    const envelope = Math.sin(Math.PI * (0.14 + 0.72 * v));
    const rad = u * length * (0.74 + 0.26 * envelope);
    const angle = fanSigned * spreadAngle * 0.5 * (0.35 + 0.65 * Math.pow(u, 0.65));

    const x = Math.cos(angle) * rad;
    const y = Math.sin(angle) * rad + fanSigned * rootWidth * (1 - u) * 0.5;
    const z = Math.sin(u * Math.PI) * archZ * (1 - 0.35 * fanSigned * fanSigned);

    pos.setXYZ(i, x, y, z);
  }
  geom.computeVertexNormals();
  return geom;
}

export function createPufferSpecimen(initialPalette: ColourwaySpec): PufferSpecimen {
  const root = new THREE.Group();

  // 1) High-density deformable body sphere (72 x 54 = 7,776 tris — super smooth & clean wireframe)
  const bodyGeom = new THREE.SphereGeometry(1, 72, 54);
  const posAttr = bodyGeom.attributes.position as THREE.BufferAttribute;
  const vertCount = posAttr.count;

  const unitDirs = new Float32Array(vertCount * 3);
  const calmCoords = new Float32Array(vertCount * 3);
  const puffedCoords = new Float32Array(vertCount * 3);
  const tmp = new THREE.Vector3();

  for (let i = 0; i < vertCount; i++) {
    const ux = posAttr.getX(i);
    const uy = posAttr.getY(i);
    const uz = posAttr.getZ(i);
    const invLen = 1 / Math.max(1e-6, Math.hypot(ux, uy, uz));
    const nx = ux * invLen;
    const ny = uy * invLen;
    const nz = uz * invLen;

    unitDirs[i * 3] = nx;
    unitDirs[i * 3 + 1] = ny;
    unitDirs[i * 3 + 2] = nz;

    evalCalmShape(nx, ny, nz, tmp);
    calmCoords[i * 3] = tmp.x;
    calmCoords[i * 3 + 1] = tmp.y;
    calmCoords[i * 3 + 2] = tmp.z;

    evalPuffedShape(nx, ny, nz, tmp);
    puffedCoords[i * 3] = tmp.x;
    puffedCoords[i * 3 + 1] = tmp.y;
    puffedCoords[i * 3 + 2] = tmp.z;
  }

  bodyGeom.setAttribute('aUnitDir', new THREE.BufferAttribute(unitDirs, 3));

  const jellySkin = createJellySkinMaterial(initialPalette);
  const bodyMesh = new THREE.Mesh(bodyGeom, jellySkin.material);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.name = 'puffer-body';
  root.add(bodyMesh);

  // Clean technical editorial wireframe mesh overlay (shares live deformed bodyGeom!)
  const wireMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(initialPalette.wireColor),
    wireframe: true,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const wireMesh = new THREE.Mesh(bodyGeom, wireMat);
  wireMesh.visible = false;
  wireMesh.renderOrder = 3;
  root.add(wireMesh);

  // 2) 148 Translucent Soft Crystal Spines (InstancedMesh)
  const spineSites = buildSpineSites(148);
  const spineGeom = createCrystalSpineGeometry();
  const spineMatObj = createCrystalSpineMaterial(initialPalette);
  const spineMesh = new THREE.InstancedMesh(spineGeom, spineMatObj.material, spineSites.length);
  spineMesh.castShadow = false;
  spineMesh.receiveShadow = false;
  spineMesh.renderOrder = 2;
  spineMesh.frustumCulled = false;
  root.add(spineMesh);

  // Precompute calm dimples / puffed papillae influences per vertex from nearest spines for tactile skin realism
  const vertSpineProx = new Float32Array(vertCount);
  for (let i = 0; i < vertCount; i++) {
    const nx = unitDirs[i * 3];
    const ny = unitDirs[i * 3 + 1];
    const nz = unitDirs[i * 3 + 2];
    let maxDot = -1;
    for (let s = 0; s < spineSites.length; s++) {
      const sd = spineSites[s].dir;
      const d = nx * sd.x + ny * sd.y + nz * sd.z;
      if (d > maxDot) maxDot = d;
    }
    // Sharp Gaussian around each spine site
    const angDist = Math.max(0, 1 - maxDot);
    vertSpineProx[i] = Math.exp(-angDist * 260);
  }

  // 3) Expressive Giant Liquid-Dark Glossy Eyes + Cute Translucent Furrowed Brows
  const eyeGeom = new THREE.SphereGeometry(0.245, 28, 22);
  const eyeLeftObj = createMacroEyeMaterial(initialPalette, false);
  const eyeRightObj = createMacroEyeMaterial(initialPalette, true);

  const eyeLeft = new THREE.Mesh(eyeGeom, eyeLeftObj.material);
  const eyeRight = new THREE.Mesh(eyeGeom, eyeRightObj.material);
  eyeLeft.castShadow = true;
  eyeRight.castShadow = true;

  // Soft translucent eye-socket pillow rings cradling each eye
  const socketGeom = new THREE.TorusGeometry(0.235, 0.042, 12, 28);
  const socketMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialPalette.dorsalBase),
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.85,
  });
  const socketLeft = new THREE.Mesh(socketGeom, socketMat);
  const socketRight = new THREE.Mesh(socketGeom, socketMat);
  socketLeft.position.z = -0.045;
  socketRight.position.z = -0.045;

  const eyeGroupLeft = new THREE.Group();
  eyeGroupLeft.add(eyeLeft, socketLeft);
  const eyeGroupRight = new THREE.Group();
  eyeGroupRight.add(eyeRight, socketRight);
  root.add(eyeGroupLeft, eyeGroupRight);

  // Cute angry-cute furrowed eyebrows (appear/angle when puffed indignantly!)
  const browGeom = new THREE.CapsuleGeometry(0.036, 0.16, 8, 14);
  browGeom.rotateZ(Math.PI / 2);
  const browMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialPalette.browColor),
    roughness: 0.18,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.0,
  });
  const browLeft = new THREE.Mesh(browGeom, browMat);
  const browRight = new THREE.Mesh(browGeom, browMat);
  root.add(browLeft, browRight);

  // 4) Puckered Little "o" Pout Lips
  const mouthGroup = new THREE.Group();
  const lipMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialPalette.lipColor),
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    ior: 1.44,
  });
  const mouthCavityMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#4a1c22'),
  });

  // Sculpted cute plump "o" ring cushion + upper/lower cupid pout lobes
  const lipRingGeom = new THREE.TorusGeometry(0.095, 0.044, 14, 28);
  const lipRing = new THREE.Mesh(lipRingGeom, lipMat);
  lipRing.scale.set(1.18, 0.92, 1.05);

  const upperLobeGeom = new THREE.SphereGeometry(0.052, 16, 12);
  const upperLobe = new THREE.Mesh(upperLobeGeom, lipMat);
  upperLobe.scale.set(1.45, 0.72, 0.92);
  upperLobe.position.set(0, 0.082, 0.025);

  const lowerLobe = new THREE.Mesh(upperLobeGeom, lipMat);
  lowerLobe.scale.set(1.32, 0.72, 0.92);
  lowerLobe.position.set(0, -0.078, 0.02);

  const cavityGeom = new THREE.SphereGeometry(0.086, 14, 12);
  const cavity = new THREE.Mesh(cavityGeom, mouthCavityMat);
  cavity.scale.set(1.05, 0.82, 0.55);
  cavity.position.set(0, 0, -0.022);

  mouthGroup.add(lipRing, upperLobe, lowerLobe, cavity);
  root.add(mouthGroup);

  // 5) Translucent Fluttering Gossamer Fins (Pectoral L/R, Dorsal, Anal, Caudal Tail)
  const finMatObj = createGossamerFinMaterial(initialPalette);

  const pecGeom = createFanFinGeometry(0.62, 1.18, 0.16, 0.05, 14, 12);
  const pecLeft = new THREE.Mesh(pecGeom, finMatObj.material);
  const pecRight = new THREE.Mesh(pecGeom, finMatObj.material);
  pecLeft.renderOrder = 3;
  pecRight.renderOrder = 3;

  const pecPivotLeft = new THREE.Group();
  pecPivotLeft.add(pecLeft);
  // Mirror left fin so it points outward along -X
  pecLeft.scale.x = -1;

  const pecPivotRight = new THREE.Group();
  pecPivotRight.add(pecRight);

  const dorsalGeom = createFanFinGeometry(0.46, 0.98, 0.16, 0.02, 12, 10);
  const dorsalFin = new THREE.Mesh(dorsalGeom, finMatObj.material);
  dorsalFin.renderOrder = 3;
  const dorsalPivot = new THREE.Group();
  // Rotate so +X extends upward-back (+Y, -Z) and fan spreads in Y-Z plane
  dorsalFin.rotation.order = 'YXZ';
  dorsalFin.rotation.y = Math.PI / 2;
  dorsalFin.rotation.z = 1.05;
  dorsalPivot.add(dorsalFin);

  const analGeom = createFanFinGeometry(0.30, 0.85, 0.12, 0.015, 10, 8);
  const analFin = new THREE.Mesh(analGeom, finMatObj.material);
  analFin.renderOrder = 3;
  const analPivot = new THREE.Group();
  analFin.rotation.order = 'YXZ';
  analFin.rotation.y = Math.PI / 2;
  analFin.rotation.z = -1.15;
  analPivot.add(analFin);

  const tailGeom = createFanFinGeometry(0.74, 1.16, 0.15, 0.025, 14, 12);
  const tailFin = new THREE.Mesh(tailGeom, finMatObj.material);
  tailFin.renderOrder = 3;
  // Point +X toward -Z (tailward) so fan spreads in Y-Z plane
  tailFin.rotation.y = Math.PI / 2;
  const tailPivot = new THREE.Group();
  tailPivot.add(tailFin);

  root.add(pecPivotLeft, pecPivotRight, dorsalPivot, analPivot, tailPivot);

  // Reusable scratch vectors/matrices (zero GC churn per frame!)
  const tmpCalm = new THREE.Vector3();
  const tmpPuff = new THREE.Vector3();
  const tmpPt = new THREE.Vector3();
  const tmpPtT1 = new THREE.Vector3();
  const tmpPtT2 = new THREE.Vector3();
  const tmpNormal = new THREE.Vector3();
  const tmpUp = new THREE.Vector3(0, 1, 0);
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const tmpMat = new THREE.Matrix4();
  const tmpZero = new THREE.Vector3(0, 0, 0);
  const tmpTangent1 = new THREE.Vector3();
  const tmpTangent2 = new THREE.Vector3();
  const tmpSpineDir = new THREE.Vector3();
  const mouthWorldPos = new THREE.Vector3(0, 0, 1);
  const mouthWorldDir = new THREE.Vector3(0, 0, 1);

  /**
   * Shared exact analytical deformation of ANY point on the unit sphere (ux, uy, uz)
   * given live inflation, volume-preserving squash-and-stretch, jelly wobble harmonics,
   * and local poke dimple dent.
   */
  const evalDeformedPoint = (
    ux: number,
    uy: number,
    uz: number,
    inflation: number,
    squash: number,
    wobblePhase: number,
    wobbleAmp: number,
    pokeDir: THREE.Vector3,
    pokeDepth: number,
    spineProx: number,
    out: THREE.Vector3
  ): THREE.Vector3 => {
    const infClamped = clamp(inflation, 0, 1.12);
    const blend = smoothstep(0, 1, clamp(infClamped, 0, 1));
    const overScale = infClamped > 1 ? 1 + (infClamped - 1) * 0.65 : 1;

    evalCalmShape(ux, uy, uz, tmpCalm);
    evalPuffedShape(ux, uy, uz, tmpPuff);

    let x = (tmpCalm.x + (tmpPuff.x - tmpCalm.x) * blend) * overScale;
    let y = (tmpCalm.y + (tmpPuff.y - tmpCalm.y) * blend) * overScale;
    let z = (tmpCalm.z + (tmpPuff.z - tmpCalm.z) * blend) * overScale;

    // Tactile dimples when calm -> subtle spine papillae mounds when puffed!
    if (spineProx > 0.01) {
      const microOffset = (-0.018 * (1 - blend) + 0.022 * blend) * spineProx;
      x += ux * microOffset;
      y += uy * microOffset;
      z += uz * microOffset;
    }

    // Multi-mode harmonic jelly wobble (juicy gelatin ripple!)
    if (wobbleAmp > 0.0005) {
      const w1 = Math.sin(wobblePhase - uy * 3.1) * wobbleAmp;
      const w2 = Math.cos(wobblePhase * 1.45 + uz * 2.6 + ux * 1.8) * wobbleAmp * 0.45;
      x *= 1 + w1 * 0.72 + w2 * 0.35;
      z *= 1 + w1 * 0.72 - w2 * 0.35;
      y *= 1 - w1 * 0.55;
    }

    // Local poke indentation Gaussian dent + elastic rim bulge
    if (pokeDepth > 0.001) {
      const align = ux * pokeDir.x + uy * pokeDir.y + uz * pokeDir.z;
      const d2 = Math.max(0, 1 - align);
      const dent = Math.exp(-d2 * 14.0);
      const ring = Math.exp(-Math.pow((d2 - 0.18) * 7.5, 2)) * 0.28;
      const disp = (-dent + ring) * pokeDepth * (0.75 + 0.45 * blend);
      x += ux * disp;
      y += uy * disp;
      z += uz * disp;
    }

    // Volume-preserving squash-and-stretch deformation
    const clampedSquash = clamp(squash, -0.38, 0.48);
    const sy = Math.max(0.52, 1.0 - clampedSquash);
    const sHoriz = 1.0 / Math.sqrt(sy);
    x *= sHoriz;
    z *= sHoriz;
    y *= sy;

    // Extra soft jelly bottom cushion flatten on strong landing squash
    if (clampedSquash > 0.04 && uy < -0.2) {
      const botWeight = smoothstep(-0.2, -0.95, uy);
      y += clampedSquash * 0.14 * botWeight;
      const flare = 1 + clampedSquash * 0.16 * botWeight;
      x *= flare;
      z *= flare;
    }

    out.set(x, y, z);
    return out;
  };

  /**
   * Computes exact deformed point AND finite-difference surface normal for any unit direction.
   */
  const sampleSurfaceWithNormal = (
    dir: THREE.Vector3,
    state: PufferDeformState,
    outPos: THREE.Vector3,
    outNormal: THREE.Vector3
  ) => {
    evalDeformedPoint(
      dir.x,
      dir.y,
      dir.z,
      state.inflation,
      state.squash,
      state.wobblePhase,
      state.wobbleAmp,
      state.pokeDir,
      state.pokeDepth,
      0,
      outPos
    );

    // Orthonormal tangent basis on unit sphere
    if (Math.abs(dir.y) < 0.92) {
      tmpTangent1.set(-dir.z, 0, dir.x).normalize();
    } else {
      tmpTangent1.set(1, 0, 0);
    }
    tmpTangent2.crossVectors(dir, tmpTangent1).normalize();

    const eps = 0.025;
    const d1x = dir.x + tmpTangent1.x * eps;
    const d1y = dir.y + tmpTangent1.y * eps;
    const d1z = dir.z + tmpTangent1.z * eps;
    const inv1 = 1 / Math.hypot(d1x, d1y, d1z);
    evalDeformedPoint(
      d1x * inv1,
      d1y * inv1,
      d1z * inv1,
      state.inflation,
      state.squash,
      state.wobblePhase,
      state.wobbleAmp,
      state.pokeDir,
      state.pokeDepth,
      0,
      tmpPtT1
    );

    const d2x = dir.x + tmpTangent2.x * eps;
    const d2y = dir.y + tmpTangent2.y * eps;
    const d2z = dir.z + tmpTangent2.z * eps;
    const inv2 = 1 / Math.hypot(d2x, d2y, d2z);
    evalDeformedPoint(
      d2x * inv2,
      d2y * inv2,
      d2z * inv2,
      state.inflation,
      state.squash,
      state.wobblePhase,
      state.wobbleAmp,
      state.pokeDir,
      state.pokeDepth,
      0,
      tmpPtT2
    );

    tmpPtT1.sub(outPos);
    tmpPtT2.sub(outPos);
    outNormal.crossVectors(tmpPtT1, tmpPtT2).normalize();
    // Ensure normal faces outward
    if (outNormal.dot(dir) < 0) outNormal.negate();
  };

  // Predefined anatomical anchor directions on unit sphere
  const eyeAnchorLeft = new THREE.Vector3(-0.46, 0.25, 0.85).normalize();
  const eyeAnchorRight = new THREE.Vector3(0.46, 0.25, 0.85).normalize();
  const mouthAnchor = new THREE.Vector3(0, -0.05, 0.998).normalize();
  const pecAnchorLeft = new THREE.Vector3(-0.92, -0.06, 0.16).normalize();
  const pecAnchorRight = new THREE.Vector3(0.92, -0.06, 0.16).normalize();
  const dorsalAnchor = new THREE.Vector3(0, 0.84, -0.54).normalize();
  const analAnchor = new THREE.Vector3(0, -0.76, -0.65).normalize();
  const tailAnchor = new THREE.Vector3(0, 0.04, -0.998).normalize();

  const specimen: PufferSpecimen = {
    root,
    bodyMesh,
    wireMesh,
    spineMesh,
    mouthWorldPos,
    mouthWorldDir,
    totalSpines: spineSites.length,
    spinesErect: 0,

    getBottomExtent: (inflation: number, squash: number): number => {
      const inf = clamp(inflation, 0, 1.12);
      const blend = smoothstep(0, 1, clamp(inf, 0, 1));
      const over = inf > 1 ? 1 + (inf - 1) * 0.65 : 1;
      // Exact bottom extent evaluated at south pole (0, -1, 0)
      const calmBottom = 0.565; // 0.65 - 0.085 belly cushion
      const puffedBottom = 1.327; // 1.30*0.99 + 0.08 - 0.04
      const raw = (calmBottom + (puffedBottom - calmBottom) * blend) * over;
      const clampedSquash = clamp(squash, -0.38, 0.48);
      const sy = Math.max(0.52, 1.0 - clampedSquash);
      let y = raw * sy;
      if (clampedSquash > 0.04) {
        y -= clampedSquash * 0.14;
      }
      return Math.max(0.32, y);
    },

    getFootprintRadius: (inflation: number, squash: number): number => {
      const inf = clamp(inflation, 0, 1.12);
      const blend = smoothstep(0, 1, clamp(inf, 0, 1));
      const baseR = 0.86 + 0.64 * blend;
      const sy = Math.max(0.52, 1.0 - clamp(squash, -0.38, 0.48));
      return baseR / Math.sqrt(sy);
    },

    update: (state: PufferDeformState) => {
      const inf = clamp(state.inflation, 0, 1.12);
      const infNorm = clamp(inf, 0, 1);
      const blend = smoothstep(0, 1, infNorm);

      // Update body mesh vertices smoothly
      const posArr = posAttr.array as Float32Array;
      const overScale = inf > 1 ? 1 + (inf - 1) * 0.65 : 1;
      const clampedSquash = clamp(state.squash, -0.38, 0.48);
      const sy = Math.max(0.52, 1.0 - clampedSquash);
      const sHoriz = 1.0 / Math.sqrt(sy);
      const hasWobble = state.wobbleAmp > 0.0005;
      const hasPoke = state.pokeDepth > 0.001;
      const pdx = state.pokeDir.x;
      const pdy = state.pokeDir.y;
      const pdz = state.pokeDir.z;
      const pokeScale = state.pokeDepth * (0.75 + 0.45 * blend);

      for (let i = 0; i < vertCount; i++) {
        const i3 = i * 3;
        const ux = unitDirs[i3];
        const uy = unitDirs[i3 + 1];
        const uz = unitDirs[i3 + 2];

        let x = (calmCoords[i3] + (puffedCoords[i3] - calmCoords[i3]) * blend) * overScale;
        let y = (calmCoords[i3 + 1] + (puffedCoords[i3 + 1] - calmCoords[i3 + 1]) * blend) * overScale;
        let z = (calmCoords[i3 + 2] + (puffedCoords[i3 + 2] - calmCoords[i3 + 2]) * blend) * overScale;

        const sp = vertSpineProx[i];
        if (sp > 0.01) {
          const micro = (-0.018 * (1 - blend) + 0.022 * blend) * sp;
          x += ux * micro;
          y += uy * micro;
          z += uz * micro;
        }

        if (hasWobble) {
          const w1 = Math.sin(state.wobblePhase - uy * 3.1) * state.wobbleAmp;
          const w2 = Math.cos(state.wobblePhase * 1.45 + uz * 2.6 + ux * 1.8) * state.wobbleAmp * 0.45;
          x *= 1 + w1 * 0.72 + w2 * 0.35;
          z *= 1 + w1 * 0.72 - w2 * 0.35;
          y *= 1 - w1 * 0.55;
        }

        if (hasPoke) {
          const align = ux * pdx + uy * pdy + uz * pdz;
          const d2 = Math.max(0, 1 - align);
          const dent = Math.exp(-d2 * 14.0);
          const ring = Math.exp(-Math.pow((d2 - 0.18) * 7.5, 2)) * 0.28;
          const disp = (-dent + ring) * pokeScale;
          x += ux * disp;
          y += uy * disp;
          z += uz * disp;
        }

        x *= sHoriz;
        z *= sHoriz;
        y *= sy;

        if (clampedSquash > 0.04 && uy < -0.2) {
          const botWeight = smoothstep(-0.2, -0.95, uy);
          y += clampedSquash * 0.14 * botWeight;
          const flare = 1 + clampedSquash * 0.16 * botWeight;
          x *= flare;
          z *= flare;
        }

        posArr[i3] = x;
        posArr[i3 + 1] = y;
        posArr[i3 + 2] = z;
      }

      posAttr.needsUpdate = true;
      bodyGeom.computeVertexNormals();

      // Update body & spine shader uniforms
      const jU: JellyUniforms = jellySkin.uniforms;
      jU.uInflation.value = infNorm;
      jU.uTime.value = state.time;
      jU.uHappy.value = state.happy;
      // Modulate clearcoat roughness smoothly: calmer = slightly softer glossy jelly, puffed = tight glass balloon!
      jellySkin.material.clearcoatRoughness = 0.075 - 0.045 * infNorm;

      const sU: SpineUniforms = spineMatObj.uniforms;
      sU.uInflation.value = infNorm;
      sU.uTime.value = state.time;

      // Update all 148 crystal spines flush on the live deformed surface!
      let erectCount = 0;
      for (let i = 0; i < spineSites.length; i++) {
        const site = spineSites[i];
        sampleSurfaceWithNormal(site.dir, state, tmpPt, tmpNormal);

        // Local erection curve driven by inflation
        const localErect = smoothstep(site.threshold * 0.45, Math.min(1.0, site.threshold * 0.55 + 0.48), inf);
        if (infNorm >= site.threshold) erectCount++;

        // Tuck softly backward when calm; pop rigidly outward along surface normal when inflated!
        tmpSpineDir
          .copy(site.tangentBack)
          .lerp(tmpNormal, 0.25 + 0.75 * localErect)
          .normalize();

        // Add subtle organic jelly tip sway when bouncing/wobbling
        if (state.wobbleAmp > 0.002) {
          const sway = Math.sin(state.wobblePhase * 1.3 + site.phaseOffset) * state.wobbleAmp * 0.85 * localErect;
          tmpSpineDir.addScaledVector(site.tangentBack, sway).normalize();
        }

        tmpQuat.setFromUnitVectors(tmpUp, tmpSpineDir);

        // Calm: tucked nearly flush inside soft gelatin dimples! Puffed: sparkling 0.32 crystal thorns!
        const spineLen = (0.016 + 0.315 * localErect) * site.lengthFactor * (0.94 + 0.10 * infNorm);
        const spineRad = (0.30 + 0.72 * localErect) * site.baseScale;

        // Sink base gently into skin dimple when calm, rising cleanly flush on puffed balloon!
        tmpPt.addScaledVector(tmpNormal, -0.026 + 0.010 * localErect);
        tmpScale.set(spineRad, spineLen, spineRad);
        tmpMat.compose(tmpPt, tmpQuat, tmpScale);
        spineMesh.setMatrixAt(i, tmpMat);
      }
      spineMesh.instanceMatrix.needsUpdate = true;
      specimen.spinesErect = infNorm < 0.03 ? 0 : erectCount;

      // Update Giant Glossy Eyes + Furrowed Brows
      const eyeIndignant = clamp(Math.max(state.indignant, smoothstep(0.32, 0.88, infNorm)), 0, 1);
      const eyeScale = (0.94 + 0.20 * blend) * (1.0 + 0.13 * eyeIndignant);
      const eyeDirL = tmpCalm.set(-0.46 - 0.03 * blend, 0.25 + 0.08 * blend, 0.85).normalize();
      sampleSurfaceWithNormal(eyeDirL, state, tmpPt, tmpNormal);
      eyeGroupLeft.position.copy(tmpPt).addScaledVector(tmpNormal, -0.082 * eyeScale);
      // Orient eye forward-outward in LOCAL space (safe regardless of root translation/rotation)
      tmpSpineDir.set(-0.28, 0.12, 0.95).lerp(tmpNormal, 0.38).normalize();
      tmpMat.lookAt(tmpSpineDir, tmpZero, tmpUp);
      eyeGroupLeft.quaternion.setFromRotationMatrix(tmpMat);
      eyeGroupLeft.scale.set(eyeScale, eyeScale * (1 - 0.18 * clampedSquash), eyeScale);

      const eyeDirR = tmpPuff.set(0.46 + 0.03 * blend, 0.25 + 0.08 * blend, 0.85).normalize();
      sampleSurfaceWithNormal(eyeDirR, state, tmpPt, tmpNormal);
      eyeGroupRight.position.copy(tmpPt).addScaledVector(tmpNormal, -0.082 * eyeScale);
      tmpSpineDir.set(0.28, 0.12, 0.95).lerp(tmpNormal, 0.38).normalize();
      tmpMat.lookAt(tmpSpineDir, tmpZero, tmpUp);
      eyeGroupRight.quaternion.setFromRotationMatrix(tmpMat);
      eyeGroupRight.scale.set(eyeScale, eyeScale * (1 - 0.18 * clampedSquash), eyeScale);

      for (const eo of [eyeLeftObj, eyeRightObj]) {
        eo.uniforms.uBlink.value = state.blink;
        eo.uniforms.uIndignant.value = eyeIndignant;
        eo.uniforms.uSquint.value = state.squint;
        eo.uniforms.uHappy.value = state.happy;
      }

      // Cute angled grumpy-cute eyebrows appear when puffed indignantly (hidden when happy or calm)
      const browVis = clamp(eyeIndignant * (1 - state.happy) * (1 - state.squint * 0.7), 0, 1);
      browMat.opacity = browVis * 0.86;
      browLeft.visible = browVis > 0.03;
      browRight.visible = browVis > 0.03;
      if (browLeft.visible) {
        const bScale = 0.95 + 0.35 * blend;
        browLeft.position.copy(eyeGroupLeft.position).add(new THREE.Vector3(0.05, 0.25 * eyeScale, 0.14 * eyeScale));
        browLeft.rotation.set(0.18, -0.32, -0.34 - 0.16 * browVis);
        browLeft.scale.setScalar(bScale);

        browRight.position.copy(eyeGroupRight.position).add(new THREE.Vector3(-0.05, 0.25 * eyeScale, 0.14 * eyeScale));
        browRight.rotation.set(0.18, 0.32, 0.34 + 0.16 * browVis);
        browRight.scale.setScalar(bScale);
      }

      // Update Puckered "o" Pout Lips
      const mouthDir = tmpCalm.set(0, -0.05 + 0.10 * blend, 0.995).normalize();
      sampleSurfaceWithNormal(mouthDir, state, tmpPt, tmpNormal);
      mouthGroup.position.copy(tmpPt).addScaledVector(tmpNormal, 0.012 + 0.045 * state.deflateBlow);
      tmpMat.lookAt(tmpNormal, tmpZero, tmpUp);
      mouthGroup.quaternion.setFromRotationMatrix(tmpMat);
      const chewOpen = Math.abs(Math.sin(state.chewPhase * Math.PI * 2)) * 0.42;
      const mouthScaleBase = 0.96 + 0.26 * blend;
      const puckerX = mouthScaleBase * (1.0 - 0.24 * state.deflateBlow + 0.14 * state.happy);
      const puckerY = mouthScaleBase * (1.0 + 0.18 * state.deflateBlow + chewOpen);
      const puckerZ = mouthScaleBase * (1.0 + 0.45 * state.deflateBlow);
      mouthGroup.scale.set(puckerX, puckerY, puckerZ);

      // Update world mouth emitter transform for Deflate Fizz bubbles
      mouthGroup.updateWorldMatrix(true, false);
      mouthWorldPos.set(0, 0, 0.11).applyMatrix4(mouthGroup.matrixWorld);
      mouthWorldDir.set(0, 0.06, 1).transformDirection(mouthGroup.matrixWorld).normalize();

      // Update Translucent Gossamer Fins (high-frequency hummingbird flutter!)
      const fU: FinUniforms = finMatObj.uniforms;
      fU.uTime.value = state.time;
      fU.uInflation.value = infNorm;
      // Calm = gentle ~4.5 Hz flutter; Puffed = frantic hilarious ~12 Hz tiny-fin flapping!
      const frantic = clamp(blend * 0.85 + state.finEnergy + state.happy * 0.75, 0, 1.35);
      fU.uFlutterFreq.value = 24.0 + 34.0 * frantic;
      fU.uFlutterAmp.value = 0.065 + 0.075 * frantic;

      // Left & Right Pectoral Fins
      const pecFlap = Math.sin(state.time * (14 + 26 * frantic)) * (0.22 + 0.34 * frantic);
      const pecSize = 0.96 + 0.14 * blend; // tiny cute fins look hilariously small on giant balloon!

      sampleSurfaceWithNormal(pecAnchorLeft, state, tmpPt, tmpNormal);
      pecPivotLeft.position.copy(tmpPt).addScaledVector(tmpNormal, -0.02);
      pecPivotLeft.rotation.set(0.08, -0.32 + pecFlap, -0.14 + pecFlap * 0.42);
      pecPivotLeft.scale.setScalar(pecSize);

      sampleSurfaceWithNormal(pecAnchorRight, state, tmpPt, tmpNormal);
      pecPivotRight.position.copy(tmpPt).addScaledVector(tmpNormal, -0.02);
      pecPivotRight.rotation.set(0.08, 0.32 - pecFlap, 0.14 - pecFlap * 0.42);
      pecPivotRight.scale.setScalar(pecSize);

      // Dorsal Fin
      sampleSurfaceWithNormal(dorsalAnchor, state, tmpPt, tmpNormal);
      dorsalPivot.position.copy(tmpPt).addScaledVector(tmpNormal, -0.03);
      dorsalPivot.rotation.set(0, Math.sin(state.time * 12.0) * (0.14 + 0.16 * frantic), 0);
      dorsalPivot.scale.setScalar(0.95 + 0.12 * blend);

      // Anal Fin
      sampleSurfaceWithNormal(analAnchor, state, tmpPt, tmpNormal);
      analPivot.position.copy(tmpPt).addScaledVector(tmpNormal, -0.03);
      analPivot.rotation.set(0, Math.sin(state.time * 12.0 + 1.2) * (0.12 + 0.14 * frantic), 0);
      analPivot.scale.setScalar(0.88 + 0.10 * blend);

      // Caudal Tail Fin (smoothly wags when calm/happy, trembles rapidly when puffed!)
      sampleSurfaceWithNormal(tailAnchor, state, tmpPt, tmpNormal);
      tailPivot.position.copy(tmpPt).addScaledVector(tmpNormal, -0.03);
      const wagAngle =
        Math.sin(state.time * (5.2 + 12.0 * frantic)) * (0.24 + 0.22 * state.happy + 0.12 * frantic) +
        state.tailWag * 0.45;
      tailPivot.rotation.set(0.05, wagAngle, 0);
      tailPivot.scale.setScalar(1.0 - 0.08 * blend);
    },

    applyPalette: (palette: ColourwaySpec) => {
      jellySkin.applyPalette(palette);
      spineMatObj.applyPalette(palette);
      finMatObj.applyPalette(palette);
      eyeLeftObj.applyPalette(palette);
      eyeRightObj.applyPalette(palette);
      socketMat.color.set(palette.dorsalBase);
      browMat.color.set(palette.browColor);
      lipMat.color.set(palette.lipColor);
      wireMat.color.set(palette.wireColor);
    },

    setShowMesh: (show: boolean) => {
      wireMesh.visible = show;
    },

    dispose: () => {
      bodyGeom.dispose();
      jellySkin.material.dispose();
      wireMat.dispose();
      spineGeom.dispose();
      spineMatObj.material.dispose();
      eyeGeom.dispose();
      eyeLeftObj.material.dispose();
      eyeRightObj.material.dispose();
      socketGeom.dispose();
      socketMat.dispose();
      browGeom.dispose();
      browMat.dispose();
      lipRingGeom.dispose();
      upperLobeGeom.dispose();
      cavityGeom.dispose();
      lipMat.dispose();
      mouthCavityMat.dispose();
      pecGeom.dispose();
      dorsalGeom.dispose();
      analGeom.dispose();
      tailGeom.dispose();
      finMatObj.material.dispose();
    },
  };

  // Initialize neutral calm pose cleanly
  specimen.update({
    inflation: 0,
    squash: 0,
    wobblePhase: 0,
    wobbleAmp: 0,
    pokeDir: new THREE.Vector3(0, 0, 1),
    pokeDepth: 0,
    time: 0,
    blink: 0,
    indignant: 0,
    squint: 0,
    happy: 0,
    chewPhase: 0,
    deflateBlow: 0,
    finEnergy: 0,
    tailWag: 0,
  });

  // Also ensure unused anchor constants don't trigger unused-var warnings
  void eyeAnchorLeft;
  void eyeAnchorRight;
  void mouthAnchor;

  return specimen;
}
