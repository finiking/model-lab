import * as THREE from 'three';
import { WATER_Y } from '../sim/constants';

/**
 * Shared GLSL functions injected across water, creature, reef, and volumetric shaders:
 *  - Exact 5-wave Gerstner height & normal (matches src/sim/waveMath.ts)
 *  - Dual-layer cellular wave-interference Caustics (sharp aquatic web filaments)
 *  - 3D Sonar Resonance spherical wave evaluator (3 simultaneous pulses)
 *  - Submersible Twin Volumetric Searchlight spot illumination evaluator
 */
export const GLSL_COMMON_CHUNK = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise2(p);
    p = rot * p * 2.02 + vec2(13.1, 7.7);
    a *= 0.5;
  }
  return v;
}

// Exact 5-wave Gerstner surface elevation matching src/sim/waveMath.ts
float evalGerstnerY(vec2 xz, float t) {
  float y = 0.0;
  float p0 = dot(xz, vec2(0.84, 0.54)) * 0.72 + t * 1.42 + 0.4;
  float s0 = sin(p0);
  y += 0.145 * (s0 + 0.18 * (s0 * s0 - 0.5));

  float p1 = dot(xz, vec2(-0.62, 0.78)) * 1.05 + t * 1.76 + 1.9;
  float s1 = sin(p1);
  y += 0.105 * (s1 + 0.18 * (s1 * s1 - 0.5));

  float p2 = dot(xz, vec2(0.28, -0.96)) * 1.55 + t * 2.15 + 3.1;
  float s2 = sin(p2);
  y += 0.068 * (s2 + 0.18 * (s2 * s2 - 0.5));

  float p3 = dot(xz, vec2(-0.94, -0.34)) * 2.25 + t * 2.65 + 0.8;
  float s3 = sin(p3);
  y += 0.044 * (s3 + 0.18 * (s3 * s3 - 0.5));

  float p4 = dot(xz, vec2(0.51, -0.86)) * 3.30 + t * 3.10 + 4.5;
  float s4 = sin(p4);
  y += 0.026 * (s4 + 0.18 * (s4 * s4 - 0.5));

  return ${WATER_Y.toFixed(2)} + y;
}

// Analytical surface normal from finite difference of Gerstner height + micro-ripples
vec3 evalGerstnerNormal(vec2 xz, float t) {
  float eps = 0.055;
  float hL = evalGerstnerY(xz - vec2(eps, 0.0), t);
  float hR = evalGerstnerY(xz + vec2(eps, 0.0), t);
  float hD = evalGerstnerY(xz - vec2(0.0, eps), t);
  float hU = evalGerstnerY(xz + vec2(0.0, eps), t);
  // Add fine capillary ripple normals
  float r1 = sin(xz.x * 5.8 + xz.y * 4.2 + t * 3.8) * 0.014;
  float r2 = cos(xz.x * 7.4 - xz.y * 6.1 - t * 4.4) * 0.011;
  return normalize(vec3((hL - hR) / (2.0 * eps) + r1, 1.0, (hD - hU) / (2.0 * eps) + r2));
}

// Sharp realistic underwater cellular caustics web (NaN/Inf-proof dual-phase refractive interference)
float causticsLayer(vec2 uv, float t) {
  vec2 p = mod(uv * 6.2831853, 6.2831853) - 250.0;
  vec2 i = p;
  float c = 1.0;
  float inten = 0.0055;
  for (int n = 0; n < 4; n++) {
    float tn = t * (1.0 - (3.2 / float(n + 1)));
    i = p + vec2(
      cos(tn - i.x) + sin(tn + i.y),
      sin(tn - i.y) + cos(tn + i.x)
    );
    float sx = sin(i.x + tn);
    float sy = cos(i.y + tn);
    sx = (sx >= 0.0 ? 1.0 : -1.0) * max(abs(sx), 1e-3);
    sy = (sy >= 0.0 ? 1.0 : -1.0) * max(abs(sy), 1e-3);
    float denom = max(length(vec2(p.x / (sx / inten), p.y / (sy / inten))), 1e-4);
    c += 1.0 / denom;
  }
  c = clamp(c * 0.25, 1e-4, 4.0);
  float v = clamp(1.17 - pow(c, 1.42), 0.0, 2.0);
  return clamp(pow(max(v, 1e-5), 8.5), 0.0, 2.0);
}

float evalCaustics(vec2 xz, float t) {
  // Crisp sunlit diagonal caustic web projection
  vec2 uv1 = xz * 0.145 + vec2(t * 0.014, -t * 0.011);
  vec2 uv2 = xz * 0.235 - vec2(t * 0.018, t * 0.013);
  return clamp(causticsLayer(uv1, t * 0.65) * 0.78 + causticsLayer(uv2, t * 0.85 + 2.4) * 0.44, 0.0, 2.2);
}

// 3D Sonar Resonance spherical wavefront evaluator across up to 3 active pulses
// uSonarWaves[i] = vec4(originX, originY, originZ, currentRadius)
// uSonarStrengths = vec3(s0, s1, s2)
float evalSonarField(vec3 worldPos, vec4 waves[3], vec3 strengths) {
  float total = 0.0;
  for (int i = 0; i < 3; i++) {
    float st = strengths[i];
    if (st > 0.001) {
      float d = length(worldPos - waves[i].xyz);
      float r = waves[i].w;
      float band = exp(-pow((d - r) / 0.48, 2.0));
      float echo = exp(-pow((d - (r - 1.15)) / 0.36, 2.0)) * 0.42 * step(1.15, r);
      float afterglow = smoothstep(r + 0.3, r - 2.6, d) * 0.24 * smoothstep(0.0, 1.5, r);
      total += (band + echo + afterglow) * st;
    }
  }
  return clamp(total, 0.0, 1.8);
}

// Mini Research Submersible dual forward searchlight spot illumination
vec3 evalSubSearchlight(vec3 worldPos, vec3 worldNormal, vec3 subPos, vec3 subDir, float intensity) {
  if (intensity <= 0.005) return vec3(0.0);
  vec3 toFrag = worldPos - subPos;
  float dist = length(toFrag);
  if (dist > 8.5 || dist < 0.08) return vec3(0.0);
  vec3 dir = toFrag / max(dist, 1e-4);
  vec3 safeSubDir = normalize(subDir + vec3(0.0, 0.0, 1e-5));
  vec3 safeN = normalize(worldNormal + vec3(0.0, 1e-5, 0.0));
  float cone = dot(dir, safeSubDir);
  float spot = smoothstep(0.72, 0.96, cone);
  float atten = 1.0 / (1.0 + 0.20 * dist + 0.075 * dist * dist);
  float ndl = max(0.24, dot(safeN, -dir));
  // Warm-white xenon core with cyan aquatic scatter edge
  vec3 beamCol = mix(vec3(0.28, 0.88, 1.0), vec3(1.0, 0.96, 0.82), smoothstep(0.82, 0.98, cone));
  return beamCol * spot * atten * ndl * intensity * 2.4;
}
`;

export interface SharedAbyssUniforms {
  uTime: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSunIntensity: { value: number };
  uCausticsIntensity: { value: number };
  uGodRayIntensity: { value: number };
  uBiolumeIntensity: { value: number };
  uWaterShallow: { value: THREE.Color };
  uWaterDeep: { value: THREE.Color };
  uSurfaceSky: { value: THREE.Color };
  uAmbientTop: { value: THREE.Color };
  uAmbientBottom: { value: THREE.Color };
  uExplode: { value: number };
  uSubPos: { value: THREE.Vector3 };
  uSubDir: { value: THREE.Vector3 };
  uSubLightIntensity: { value: number };
  uVentWorldPos: { value: THREE.Vector3 };
  uSonarWaves: { value: THREE.Vector4[] };
  uSonarStrengths: { value: THREE.Vector3 };
}

export function createSharedAbyssUniforms(): SharedAbyssUniforms {
  return {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.28, 0.92, 0.25).normalize() },
    uSunColor: { value: new THREE.Color(0.95, 0.99, 1.0) },
    uSunIntensity: { value: 1.0 },
    uCausticsIntensity: { value: 1.0 },
    uGodRayIntensity: { value: 1.0 },
    uBiolumeIntensity: { value: 0.34 },
    uWaterShallow: { value: new THREE.Color(0.11, 0.84, 0.88) },
    uWaterDeep: { value: new THREE.Color(0.02, 0.20, 0.36) },
    uSurfaceSky: { value: new THREE.Color(0.58, 0.94, 1.0) },
    uAmbientTop: { value: new THREE.Color(0.32, 0.76, 0.88) },
    uAmbientBottom: { value: new THREE.Color(0.04, 0.14, 0.24) },
    uExplode: { value: 0 },
    uSubPos: { value: new THREE.Vector3(0.5, -1.6, 0.5) },
    uSubDir: { value: new THREE.Vector3(0.6, -0.1, 0.8).normalize() },
    uSubLightIntensity: { value: 0.32 },
    uVentWorldPos: { value: new THREE.Vector3(2.35, -2.73, 1.65) },
    uSonarWaves: {
      value: [
        new THREE.Vector4(0, 0, 0, 0),
        new THREE.Vector4(0, 0, 0, 0),
        new THREE.Vector4(0, 0, 0, 0),
      ],
    },
    uSonarStrengths: { value: new THREE.Vector3(0, 0, 0) },
  };
}
