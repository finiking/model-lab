import * as THREE from 'three';

export interface BodyDeformParams {
  inflation: number; // 0..1 (with minor spring overshoot allowed e.g. -0.04..1.08)
  squash: number; // negative = compressed vertically, positive = stretched vertically
  wobbleX: number; // lateral jelly shear/jiggle
  wobbleZ: number;
  pokeDir: THREE.Vector3; // unit sphere direction of poke
  pokeAmp: number; // signed spring amplitude
  pokePhase: number;
  time: number;
  groundedFactor: number; // 1 when touching table, 0 when airborne
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Shared GLSL snippet that mirrors `evalDeformedBodyPoint` exactly so the
 * high-density body mesh, wireframe overlay, inner air-sac, spines, eyes,
 * lips, and fins stay 100% geometrically synchronized at all times.
 */
export const DEFORM_GLSL_CHUNK = /* glsl */ `
uniform float uInflation;
uniform float uSquash;
uniform vec2 uWobble;
uniform vec3 uPokeDir;
uniform float uPokeAmp;
uniform float uPokePhase;
uniform float uTime;
uniform float uGrounded;

vec3 evalCalmBody(vec3 u) {
  // Cute plump teardrop-oval Dwarf Pufferfish resting on pearlescent belly
  vec3 p = vec3(u.x * 0.78, u.y * 0.71, u.z * 1.00);

  // Taper smoothly toward rear tail peduncle (-Z) with cute lifted tail posture
  float rear = smoothstep(0.18, -1.0, u.z);
  float rearSq = rear * rear;
  p.x *= 1.0 - 0.50 * rearSq;
  p.y *= 1.0 - 0.42 * rearSq;
  p.y += 0.10 * rearSq;

  // Slightly fuller rounded brow/forehead and plump chubby cheeks (+Z)
  float front = smoothstep(-0.1, 0.75, u.z);
  p.y += 0.04 * front * max(0.0, u.y);

  float cheekDx = abs(u.x) - 0.66;
  float cheekDz = u.z - 0.34;
  float cheekDy = u.y + 0.08;
  float cheek = exp(-(cheekDx * cheekDx * 5.0 + cheekDz * cheekDz * 4.2 + cheekDy * cheekDy * 5.2));
  p.x += sign(u.x) * cheek * 0.075;
  p.z += cheek * 0.03;

  // Adorable gentle snout cushion around mouth (+Z)
  float snout = exp(-((u.x * u.x) * 9.0 + pow(u.y + 0.04, 2.0) * 10.0)) * smoothstep(0.65, 0.99, u.z);
  p.z += snout * 0.045;

  // Softly cushioned resting belly at bottom
  float bellyFlat = max(0.0, -u.y - 0.54) / 0.46;
  p.y += bellyFlat * bellyFlat * 0.055;

  return p;
}

vec3 evalPuffedBody(vec3 u) {
  // Giant taut crystal-jelly balloon sphere (~2.54x volume expansion!)
  vec3 p = vec3(u.x * 1.15, u.y * 1.10, u.z * 1.14);

  // Extra puffed indignant cheeks
  float cheekDx = abs(u.x) - 0.72;
  float cheekDz = u.z - 0.40;
  float cheekDy = u.y + 0.05;
  float cheek = exp(-(cheekDx * cheekDx * 4.2 + cheekDz * cheekDz * 4.2 + cheekDy * cheekDy * 4.5));
  p += u * (cheek * 0.055);

  // Subtle residual rear tail pinch so tiny tail fin stays perched cleanly
  float tailStub = smoothstep(-0.82, -1.0, u.z);
  p.x *= 1.0 - 0.14 * tailStub;
  p.y *= 1.0 - 0.12 * tailStub;
  p.z -= tailStub * 0.05;

  return p;
}

vec3 evalDeformedBody(vec3 uDir) {
  vec3 u = normalize(uDir);
  float inf = clamp(uInflation, -0.06, 1.12);
  vec3 calmP = evalCalmBody(u);
  vec3 puffP = evalPuffedBody(u);
  vec3 p = mix(calmP, puffP, clamp(inf, 0.0, 1.0));

  // Overshoot radial expansion when inflation spring pushes past 1.0
  float overshoot = max(0.0, inf - 1.0);
  p *= 1.0 + overshoot * 0.35;

  // Gentle organic breathing micro-pulse
  float breathAmp = mix(0.016, 0.010, clamp(inf, 0.0, 1.0));
  float breath = sin(uTime * 2.6 + u.z * 1.1) * breathAmp;
  p *= 1.0 + breath;

  // Localized juicy poke dent & traveling jelly ripple wave
  float dPoke = dot(u, normalize(uPokeDir));
  float dentMask = exp(-pow(1.0 - max(dPoke, 0.0), 2.0) * 14.0);
  float ringWave = sin((1.0 - dPoke) * 11.0 - uPokePhase) * exp(-pow(1.0 - max(dPoke, 0.0), 2.0) * 4.5);
  float pokeDisp = uPokeAmp * (dentMask * 0.165 + ringWave * 0.035);
  p += u * pokeDisp;

  // Volume-preserving squash-and-stretch
  float scaleY = clamp(1.0 + uSquash, 0.56, 1.48);
  float scaleXZ = 1.0 / sqrt(scaleY);

  // Extra bottom belly spread when squashing onto the studio tabletop
  float comp = max(0.0, -uSquash);
  float bottomSpread = 1.0 + comp * 0.22 * smoothstep(0.35, -0.82, u.y) * uGrounded;

  p.x *= scaleXZ * bottomSpread;
  p.z *= scaleXZ * bottomSpread;
  p.y *= scaleY;

  // Soft bottom contact cushion when grounded and squashed
  float contactMask = smoothstep(-0.62, -0.98, u.y) * uGrounded * comp;
  p.y += contactMask * 0.095;

  // Lateral jelly inertia wobble (top lags slightly behind base)
  float heightWeight = clamp((u.y + 0.72) * 0.65, 0.0, 1.25);
  p.x += uWobble.x * heightWeight;
  p.z += uWobble.y * heightWeight;

  return p;
}
`;

export function evalCalmBodyCPU(u: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
  let x = u.x * 0.78;
  let y = u.y * 0.71;
  let z = u.z * 1.0;

  const rear = smoothstep(0.18, -1.0, u.z);
  const rearSq = rear * rear;
  x *= 1.0 - 0.5 * rearSq;
  y *= 1.0 - 0.42 * rearSq;
  y += 0.1 * rearSq;

  const front = smoothstep(-0.1, 0.75, u.z);
  y += 0.04 * front * Math.max(0, u.y);

  const cheekDx = Math.abs(u.x) - 0.66;
  const cheekDz = u.z - 0.34;
  const cheekDy = u.y + 0.08;
  const cheek = Math.exp(-(cheekDx * cheekDx * 5.0 + cheekDz * cheekDz * 4.2 + cheekDy * cheekDy * 5.2));
  x += Math.sign(u.x) * cheek * 0.075;
  z += cheek * 0.03;

  const snout =
    Math.exp(-(u.x * u.x * 9.0 + (u.y + 0.04) * (u.y + 0.04) * 10.0)) * smoothstep(0.65, 0.99, u.z);
  z += snout * 0.045;

  const bellyFlat = Math.max(0, -u.y - 0.54) / 0.46;
  y += bellyFlat * bellyFlat * 0.055;

  return out.set(x, y, z);
}

export function evalPuffedBodyCPU(u: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
  let x = u.x * 1.15;
  let y = u.y * 1.1;
  let z = u.z * 1.14;

  const cheekDx = Math.abs(u.x) - 0.72;
  const cheekDz = u.z - 0.4;
  const cheekDy = u.y + 0.05;
  const cheek = Math.exp(-(cheekDx * cheekDx * 4.2 + cheekDz * cheekDz * 4.2 + cheekDy * cheekDy * 4.5));
  x += u.x * cheek * 0.055;
  y += u.y * cheek * 0.055;
  z += u.z * cheek * 0.055;

  const tailStub = smoothstep(-0.82, -1.0, u.z);
  x *= 1.0 - 0.14 * tailStub;
  y *= 1.0 - 0.12 * tailStub;
  z -= tailStub * 0.05;

  return out.set(x, y, z);
}

const _tmpCalm = new THREE.Vector3();
const _tmpPuff = new THREE.Vector3();
const _tmpU = new THREE.Vector3();
const _tmpPoke = new THREE.Vector3();

export function evalDeformedBodyCPU(
  uDir: THREE.Vector3,
  params: BodyDeformParams,
  out: THREE.Vector3
): THREE.Vector3 {
  _tmpU.copy(uDir).normalize();
  const inf = clamp(params.inflation, -0.06, 1.12);
  const inf01 = clamp(inf, 0.0, 1.0);

  evalCalmBodyCPU(_tmpU, _tmpCalm);
  evalPuffedBodyCPU(_tmpU, _tmpPuff);

  out.lerpVectors(_tmpCalm, _tmpPuff, inf01);

  const overshoot = Math.max(0, inf - 1.0);
  out.multiplyScalar(1.0 + overshoot * 0.35);

  const breathAmp = 0.016 * (1.0 - inf01) + 0.01 * inf01;
  const breath = Math.sin(params.time * 2.6 + _tmpU.z * 1.1) * breathAmp;
  out.multiplyScalar(1.0 + breath);

  _tmpPoke.copy(params.pokeDir).normalize();
  const dPoke = _tmpU.dot(_tmpPoke);
  const oneMinusD = 1.0 - Math.max(dPoke, 0);
  const dentMask = Math.exp(-oneMinusD * oneMinusD * 14.0);
  const ringWave =
    Math.sin((1.0 - dPoke) * 11.0 - params.pokePhase) * Math.exp(-oneMinusD * oneMinusD * 4.5);
  const pokeDisp = params.pokeAmp * (dentMask * 0.165 + ringWave * 0.035);
  out.addScaledVector(_tmpU, pokeDisp);

  const scaleY = clamp(1.0 + params.squash, 0.56, 1.48);
  const scaleXZ = 1.0 / Math.sqrt(scaleY);

  const comp = Math.max(0, -params.squash);
  const bottomSpread = 1.0 + comp * 0.22 * smoothstep(0.35, -0.82, _tmpU.y) * params.groundedFactor;

  out.x *= scaleXZ * bottomSpread;
  out.z *= scaleXZ * bottomSpread;
  out.y *= scaleY;

  const contactMask = smoothstep(-0.62, -0.98, _tmpU.y) * params.groundedFactor * comp;
  out.y += contactMask * 0.095;

  const heightWeight = clamp((_tmpU.y + 0.72) * 0.65, 0.0, 1.25);
  out.x += params.wobbleX * heightWeight;
  out.z += params.wobbleZ * heightWeight;

  return out;
}

const _nP0 = new THREE.Vector3();
const _nP1 = new THREE.Vector3();
const _nP2 = new THREE.Vector3();
const _nT1 = new THREE.Vector3();
const _nT2 = new THREE.Vector3();
const _nD1 = new THREE.Vector3();
const _nD2 = new THREE.Vector3();
const _nUp = new THREE.Vector3();

/**
 * Computes exact deformed position + outward surface normal + local surface stretch
 * at a given unit sphere direction.
 */
export function evalDeformedSurfaceFrameCPU(
  uDir: THREE.Vector3,
  params: BodyDeformParams,
  outPos: THREE.Vector3,
  outNormal: THREE.Vector3
): number {
  const u = _tmpU.copy(uDir).normalize();
  if (Math.abs(u.y) < 0.92) {
    _nUp.set(0, 1, 0);
  } else {
    _nUp.set(1, 0, 0);
  }
  _nT1.crossVectors(_nUp, u).normalize();
  _nT2.crossVectors(u, _nT1).normalize();

  const eps = 0.015;
  evalDeformedBodyCPU(u, params, _nP0);
  _nD1.copy(u).addScaledVector(_nT1, eps).normalize();
  _nD2.copy(u).addScaledVector(_nT2, eps).normalize();
  evalDeformedBodyCPU(_nD1, params, _nP1);
  evalDeformedBodyCPU(_nD2, params, _nP2);

  outPos.copy(_nP0);
  _nP1.sub(_nP0);
  _nP2.sub(_nP0);
  outNormal.crossVectors(_nP1, _nP2).normalize();
  if (outNormal.dot(u) < 0) {
    outNormal.negate();
  }

  // Approximate local area/linear stretch compared to calm rest baseline
  const area = _nP1.length() * _nP2.length();
  const stretch = Math.sqrt(Math.max(0.0001, area)) / eps;
  return stretch;
}

const _bottomDir = new THREE.Vector3(0, -1, 0);
const _bottomPos = new THREE.Vector3();

/**
 * Exact distance from puffer center to bottom-most belly point so it always
 * rests flush on the tabletop with zero sinking or floating gap.
 */
export function getPufferGroundRadius(params: BodyDeformParams): number {
  evalDeformedBodyCPU(_bottomDir, params, _bottomPos);
  return Math.max(0.32, -_bottomPos.y);
}
