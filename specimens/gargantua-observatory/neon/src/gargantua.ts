import * as THREE from 'three';

export const GARGANTUA_POS = new THREE.Vector3(-52.0, 10.5, -56.0);
export const GARGANTUA_BOUND_R = 46.0;
export const GARGANTUA_RS = 3.85;

export interface GargantuaSystem {
  group: THREE.Group;
  blackHoleMesh: THREE.Mesh;
  anchorWorldPos: THREE.Vector3;
  update: (
    simTime: number,
    blueshiftMix: number,
    nightMix: number,
    surgeIntensity: number,
    surgeWave: number,
    cameraPos: THREE.Vector3
  ) => void;
  dispose: () => void;
}

const VERT_SHADER = /* glsl */ `
varying vec3 vWorldPos;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAG_SHADER = /* glsl */ `
precision highp float;

varying vec3 vWorldPos;

uniform vec3 uBhPos;
uniform mat3 uBhInvRot;
uniform float uTime;
uniform float uRs;
uniform float uBoundR;
uniform float uBlueshift;
uniform float uNightMix;
uniform float uSurge;
uniform float uSurgeWave;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float hash31(vec3 p) {
  p = fract(p * vec3(443.8975, 397.2973, 491.1871));
  p += dot(p.zxy, p.yxz + 19.19);
  return fract(p.x * p.y * p.z);
}

float noise2(vec2 p) {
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
  float a = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * noise2(p);
    p = rot * p * 2.06 + vec2(13.7, 7.3);
    a *= 0.49;
  }
  return v;
}

vec2 rot2(vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

// Organic turbulent Keplerian plasma filaments (smooth silky outer falloff, zero onion-ring banding!)
float sampleDiskPlasma(vec2 xz, float r, float rIn, float rOut, float tSpin, out float filamentCore) {
  float rNorm = clamp((r - rIn) / max(rOut - rIn, 0.001), 0.0, 1.0);
  float twist = 5.4 / pow(max(r / rIn, 0.48), 0.72);
  float omega = 1.85 / pow(max(r / rIn, 0.52), 1.12);

  vec2 p1 = rot2(xz, twist - tSpin * omega * 0.50);
  vec2 p2 = rot2(xz, twist * 1.48 - tSpin * omega * 0.82 + 2.3);
  vec2 p3 = rot2(xz, twist * 2.10 - tSpin * omega * 1.15 - 1.4);

  // Domain-warped organic multi-scale turbulent plasma streams
  float warp = fbm2(p1 * 0.12 + vec2(0.0, tSpin * 0.05));
  float w1 = fbm2(p1 * 0.19 + vec2(warp * 2.6, -tSpin * 0.08));
  float w2 = fbm2(p2 * 0.34 + vec2(-tSpin * 0.11, warp * 2.2));
  float fine = fbm2(p3 * 0.72 + vec2(w1 * 2.1, w2 * 1.7));

  // Subtle sheared magnetic streaks (no harsh periodic onion rings!)
  float shearPhase = r * 1.35 + w1 * 5.8 + w2 * 3.2 - tSpin * 0.55;
  float softStreaks = 0.62 + 0.38 * sin(shearPhase);
  float wisps = mix(w1 * 0.58 + w2 * 0.42, fine, 0.38);
  float turbulence = smoothstep(0.18, 0.88, wisps * (0.72 + 0.42 * softStreaks));

  // Silky exponential outer fade so upper & lower lensed arches taper organically into obsidian cosmos
  float innerRamp = smoothstep(0.0, 0.085, rNorm);
  float outerTaper = pow(max(1.0 - rNorm, 0.0001), 2.15) * smoothstep(1.0, 0.68, rNorm);
  float innerCrest = exp(-pow((rNorm - 0.065) / 0.075, 2.0)) * 0.78;

  filamentCore = smoothstep(0.38, 0.86, fine * softStreaks);

  return innerRamp * outerTaper * (0.28 + 1.42 * turbulence) + innerCrest * (0.48 + 0.62 * wisps);
}

// Sculpted cinema blackbody palette (molten amber-gold -> incandescent cream; blueshift in Mood 2)
vec3 accretionColor(float temp, float blueshift, float nightMix) {
  float t = clamp(temp, 0.0, 1.45);

  // Mood 0: Iconic Interstellar Gargantua (deep crimson-amber receding -> molten gold -> hot ivory/ice-kiss approaching)
  vec3 g0 = vec3(0.38, 0.06, 0.015);
  vec3 g1 = vec3(0.84, 0.29, 0.07);
  vec3 g2 = vec3(0.98, 0.65, 0.22);
  vec3 g3 = vec3(1.00, 0.92, 0.74);
  vec3 g4 = vec3(0.90, 0.96, 1.00);

  vec3 colGold = mix(g0, g1, smoothstep(0.0, 0.34, t));
  colGold = mix(colGold, g2, smoothstep(0.28, 0.68, t));
  colGold = mix(colGold, g3, smoothstep(0.64, 1.06, t));
  colGold = mix(colGold, g4, smoothstep(1.06, 1.42, t) * 0.42);

  // Mood 1: High-energy Relativistic Blueshift (sapphire-white left + cobalt core + warm burnt-amber receding edge)
  vec3 b0 = vec3(0.42, 0.14, 0.09);
  vec3 b1 = vec3(0.14, 0.38, 0.82);
  vec3 b2 = vec3(0.38, 0.76, 1.00);
  vec3 b3 = vec3(0.92, 0.98, 1.00);

  vec3 colBlue = mix(b0, b1, smoothstep(0.0, 0.34, t));
  colBlue = mix(colBlue, b2, smoothstep(0.28, 0.74, t));
  colBlue = mix(colBlue, b3, smoothstep(0.72, 1.24, t));

  vec3 col = mix(colGold, colBlue, blueshift);
  // Mood 2 (Station Night): deeper velvety golden amber contrast
  col = mix(col, col * vec3(1.04, 0.88, 0.74), nightMix * 0.32);
  return col;
}

// Lensed Einstein-ring background stars & gravitational deflection ring shimmer
vec3 sampleLensedStarfield(vec3 dir, float deflection) {
  vec3 d = normalize(dir);
  vec3 starCol = vec3(0.0);

  vec3 cell1 = floor(d * 112.0);
  float h1 = hash31(cell1);
  if (h1 > 0.976) {
    vec3 center = normalize(cell1 + vec3(hash31(cell1 + 1.3), hash31(cell1 + 2.7), hash31(cell1 + 4.1)));
    float dist = length(d - center) * 112.0;
    float spark = exp(-dist * dist * 16.0) * smoothstep(0.976, 0.999, h1);
    vec3 tint = mix(vec3(1.0, 0.86, 0.66), vec3(0.70, 0.88, 1.0), hash31(cell1 + 9.2));
    starCol += tint * spark * 1.35;
  }

  vec3 cell2 = floor(d * 215.0);
  float h2 = hash31(cell2);
  if (h2 > 0.983) {
    vec3 center2 = normalize(cell2 + 0.5);
    float dist2 = length(d - center2) * 215.0;
    float spark2 = exp(-dist2 * dist2 * 18.0) * smoothstep(0.983, 0.999, h2);
    starCol += vec3(0.86, 0.90, 1.0) * spark2 * 0.65;
  }

  // Subtle Einstein-ring lensed dust arc around the black hole silhouette
  float einsteinArc = exp(-pow((deflection - 1.18) / 0.45, 2.0));
  vec3 einsteinTint = mix(vec3(0.92, 0.58, 0.24), vec3(0.38, 0.74, 1.0), uBlueshift);
  starCol += einsteinTint * einsteinArc * (0.065 + 0.10 * uSurge);

  return starCol;
}

void main() {
  vec3 roWorld = cameraPosition - uBhPos;
  vec3 rdWorld = normalize(vWorldPos - cameraPosition);

  vec3 ro = uBhInvRot * roWorld;
  vec3 rd = normalize(uBhInvRot * rdWorld);

  float bSphere = dot(ro, rd);
  float cSphere = dot(ro, ro) - uBoundR * uBoundR;
  float disc = bSphere * bSphere - cSphere;
  if (disc < 0.0) discard;

  float sqrtDisc = sqrt(max(disc, 0.0));
  float tStart = max(0.0, -bSphere - sqrtDisc);

  vec3 p = ro + rd * tStart;
  vec3 v = rd;
  vec3 hVec = cross(p, v);
  float h2 = dot(hVec, hVec);

  float rIn = uRs * 2.52;
  float rOut = uRs * 9.25;
  float tSpin = uTime * (0.65 + uSurge * 1.65);

  vec3 accumLight = vec3(0.0);
  float transmittance = 1.0;
  bool absorbed = false;
  int diskCrossings = 0;

  for (int i = 0; i < 156; i++) {
    float r2 = dot(p, p);
    float r = sqrt(max(r2, 1e-4));

    if (r < uRs * 1.03) {
      absorbed = true;
      break;
    }

    if (i > 4 && r > uBoundR * 1.03) {
      break;
    }

    float speed = max(length(v), 0.5);
    float dt = clamp(r * 0.058 / speed, 0.032, 1.22);
    if (r < rOut * 1.12 && abs(p.y) < 1.6) {
      dt = min(dt, 0.24);
    }

    float invR5 = 1.0 / max(r2 * r2 * r, 1e-4);
    vec3 a0 = -1.5 * uRs * h2 * p * invR5;

    vec3 pMid = p + v * (0.5 * dt) + a0 * (0.125 * dt * dt);
    float rMid2 = dot(pMid, pMid);
    float rMid = sqrt(max(rMid2, 1e-4));
    vec3 aMid = -1.5 * uRs * h2 * pMid / max(rMid2 * rMid2 * rMid, 1e-4);

    vec3 prevP = p;
    v = v + aMid * dt;
    p = p + (v - 0.5 * aMid * dt) * dt;

    // 1. Exact equatorial plane crossing (y = 0) -> razor-sharp double-warped accretion disk
    if ((prevP.y > 0.0 && p.y <= 0.0) || (prevP.y < 0.0 && p.y >= 0.0)) {
      float denom = prevP.y - p.y;
      float frac = abs(denom) > 1e-5 ? clamp(prevP.y / denom, 0.0, 1.0) : 0.5;
      vec3 hit = mix(prevP, p, frac);
      float hr = length(hit.xz);

      if (hr > rIn * 0.80 && hr < rOut) {
        diskCrossings++;
        float filamentCore = 0.0;
        float plasma = sampleDiskPlasma(hit.xz, hr, rIn, rOut, tSpin, filamentCore);

        // Relativistic Doppler Beaming (left edge approaches viewer -> hotter cream-white/blue-gold;
        // right edge recedes -> deeper molten amber-crimson!)
        vec3 velDir = normalize(vec3(hit.z, 0.0, -hit.x) + vec3(1e-5, 0.0, 0.0));
        vec3 rayDirNorm = normalize(v);
        float cosAlpha = dot(velDir, -rayDirNorm);

        float betaMax = mix(0.46, 0.58, max(uBlueshift, uSurge * 0.7));
        float beta = clamp(betaMax * sqrt(rIn / max(hr, rIn * 0.85)), 0.08, 0.60);
        float gamma = inversesqrt(max(1.0 - beta * beta, 0.08));
        float doppler = 1.0 / max(gamma * (1.0 - beta * cosAlpha), 0.28);

        // Sculpted Doppler intensity (hot luminous cream-white left, rich molten amber-crimson right!)
        float dopplerBoost = clamp(pow(doppler, 1.80), 0.24, 2.15);
        float temp = clamp(
          (0.26 + 0.58 * plasma + 0.24 * filamentCore) *
          mix(0.56, 1.36, clamp((doppler - 0.54) / 1.12, 0.0, 1.0)) +
          0.26 * exp(-max(hr - rIn, 0.0) * 0.28),
          0.0,
          1.45
        );

        // Slingshot relativistic gravitational ripple expanding outward across the disk!
        float ripple = 0.0;
        if (uSurge > 0.01) {
          float waveR = mix(rIn * 0.90, rOut * 1.02, uSurgeWave);
          ripple = exp(-pow((hr - waveR) / 1.6, 2.0)) * uSurge * 0.92;
          temp += ripple * 0.42;
        }

        vec3 diskCol = accretionColor(temp, clamp(uBlueshift + ripple * 0.58, 0.0, 1.0), uNightMix);
        float orderBoost = diskCrossings == 1 ? 1.0 : (diskCrossings == 2 ? 0.90 : 0.72);
        float density = clamp(plasma * 0.82, 0.0, 0.94);

        vec3 emission = diskCol * (plasma * dopplerBoost * (0.88 + 0.26 * uSurge) + ripple * 0.62) * orderBoost;
        accumLight += transmittance * emission;
        transmittance *= clamp(1.0 - density * 0.70, 0.14, 1.0);
      }
    }

    // 2. Subtle volumetric inner plasma corona haze (kept delicate so shadow stays pitch-black!)
    if (r > rIn * 0.88 && r < rOut * 0.85 && abs(p.y) < 0.95) {
      float hScale = mix(0.32, 0.78, clamp((r - rIn) / max(rOut - rIn, 0.01), 0.0, 1.0));
      float vertAtten = exp(-pow(p.y / hScale, 2.0));
      if (vertAtten > 0.05) {
        float radialGlow = smoothstep(rIn * 0.88, rIn * 1.25, r) * pow(max(1.0 - r / rOut, 0.0), 2.1);
        vec3 velDir = normalize(vec3(p.z, 0.0, -p.x) + vec3(1e-5, 0.0, 0.0));
        float cosA = dot(velDir, -normalize(v));
        float doppSoft = clamp(1.0 + 0.38 * cosA, 0.55, 1.45);
        vec3 coronaCol = accretionColor(0.45 + 0.32 * doppSoft, uBlueshift, uNightMix);
        accumLight += transmittance * coronaCol * vertAtten * radialGlow * doppSoft * dt * 0.032;
      }
    }
  }

  // Razor-thin incandescent Photon Ring right at critical impact parameter b_crit = 2.598 * Rs!
  float bImpact = sqrt(max(h2, 0.0));
  float bCrit = 2.598076 * uRs;
  float ringDist = abs(bImpact - bCrit) / uRs;
  float photonRing = exp(-pow(ringDist / 0.032, 2.0)) * 1.55 + exp(-pow(ringDist / 0.11, 2.0)) * 0.28;

  // Directional Doppler brightening on left rim of the photon ring
  vec3 rightAxis = normalize(cross(vec3(0.0, 1.0, 0.0), normalize(-ro)));
  float sideCoord = dot(cross(normalize(-ro), hVec / max(bImpact, 0.001)), vec3(0.0, 1.0, 0.0));
  float leftBias = clamp(1.02 - sideCoord * 0.24, 0.74, 1.32);
  // Prevent unused warning on rightAxis
  leftBias += 0.0 * rightAxis.x;

  vec3 ringTint = mix(
    vec3(1.0, 0.90, 0.64),
    vec3(0.72, 0.92, 1.0),
    clamp(uBlueshift + uSurge * 0.32, 0.0, 1.0)
  );

  // Expanding luminous Einstein-ring ripple during Slingshot Maneuver!
  float einsteinRipple = 0.0;
  if (uSurge > 0.01) {
    float rippleB = bCrit * (1.02 + uSurgeWave * 1.95);
    einsteinRipple = exp(-pow((bImpact - rippleB) / (uRs * 0.22), 2.0)) * uSurge * (1.0 - uSurgeWave * 0.62) * 1.15;
  }

  vec3 ringLight = ringTint * (photonRing * leftBias * (0.76 + 0.24 * uSurge) + einsteinRipple);
  vec3 totalLight = accumLight + ringLight * (0.42 + 0.58 * transmittance);

  // Sculpted cinema HDR soft-shoulder rolloff so bright crests trigger crisp bloom WITHOUT ever blowing out to white!
  totalLight = totalLight / (1.0 + totalLight * 0.34) * 1.32;

  float alpha = 1.0 - transmittance;

  if (absorbed) {
    // Pitch-black Event Horizon shadow cleanly masks stars behind Gargantua!
    vec3 shadowCol = vec3(0.005, 0.007, 0.012) * transmittance + totalLight;
    gl_FragColor = vec4(shadowCol, 1.0);
  } else {
    vec3 escapeDir = normalize(v);
    float deflection = acos(clamp(dot(rd, escapeDir), -1.0, 1.0));
    vec3 lensedStars = sampleLensedStarfield(escapeDir, deflection);

    float edgeMask = smoothstep(uBoundR * 0.99, uBoundR * 0.78, bImpact);
    vec3 outCol = totalLight + lensedStars * transmittance * edgeMask;
    float lum = max(outCol.r, max(outCol.g, outCol.b));
    float outAlpha = clamp(max(alpha, smoothstep(0.014, 0.30, lum)) * edgeMask, 0.0, 1.0);
    gl_FragColor = vec4(outCol, outAlpha);
  }
}
`;

export function createGargantuaSystem(): GargantuaSystem {
  const group = new THREE.Group();
  group.name = 'GargantuaSystem';

  // Iconic Interstellar inclination: ~9 deg elevation pitch showing prominent upper & lower lensed arches
  // plus graceful -10 deg cosmic diagonal sweep!
  const bhEuler = new THREE.Euler(
    THREE.MathUtils.degToRad(9.0),
    THREE.MathUtils.degToRad(18.0),
    THREE.MathUtils.degToRad(-10.5),
    'YXZ'
  );
  const bhQuat = new THREE.Quaternion().setFromEuler(bhEuler);
  const bhRotMat = new THREE.Matrix4().makeRotationFromQuaternion(bhQuat);
  const bhInvRot3 = new THREE.Matrix3().setFromMatrix4(bhRotMat).transpose();

  const bhUniforms = {
    uBhPos: { value: GARGANTUA_POS.clone() },
    uBhInvRot: { value: bhInvRot3 },
    uTime: { value: 0 },
    uRs: { value: GARGANTUA_RS },
    uBoundR: { value: GARGANTUA_BOUND_R },
    uBlueshift: { value: 0 },
    uNightMix: { value: 0 },
    uSurge: { value: 0 },
    uSurgeWave: { value: 0 },
  };

  const bhGeo = new THREE.SphereGeometry(GARGANTUA_BOUND_R, 64, 48);
  const bhMat = new THREE.ShaderMaterial({
    vertexShader: VERT_SHADER,
    fragmentShader: FRAG_SHADER,
    uniforms: bhUniforms,
    side: THREE.BackSide,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });

  const blackHoleMesh = new THREE.Mesh(bhGeo, bhMat);
  blackHoleMesh.name = 'GargantuaBlackHole';
  blackHoleMesh.position.copy(GARGANTUA_POS);
  blackHoleMesh.renderOrder = -10;
  blackHoleMesh.frustumCulled = false;
  group.add(blackHoleMesh);

  // --- Deep-space 3D Starfield ---
  const starCount = 3600;
  const starPos = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);

  let seed = 133791;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < starCount; i++) {
    const u = rand();
    const v = rand();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const rad = 150 + rand() * 85;

    const bandPull = rand() < 0.38 ? 0.35 : 1.0;
    const x = rad * Math.sin(phi) * Math.cos(theta);
    const y = rad * Math.cos(phi) * bandPull + x * 0.22;
    const z = rad * Math.sin(phi) * Math.sin(theta);

    starPos[i * 3] = x;
    starPos[i * 3 + 1] = y;
    starPos[i * 3 + 2] = z;

    const temp = rand();
    const c = new THREE.Color();
    if (temp < 0.25) c.setRGB(1.0, 0.85, 0.65);
    else if (temp < 0.72) c.setRGB(0.95, 0.93, 0.89);
    else c.setRGB(0.68, 0.86, 1.0);

    const dim = 0.42 + Math.pow(rand(), 1.8) * 0.75;
    starColors[i * 3] = c.r * dim;
    starColors[i * 3 + 1] = c.g * dim;
    starColors[i * 3 + 2] = c.b * dim;

    starSizes[i] = 1.05 + Math.pow(rand(), 4.2) * 3.6;
    starPhases[i] = rand() * Math.PI * 2;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));

  const starUniforms = {
    uTime: { value: 0 },
    uBlueshift: { value: 0 },
  };

  const starMat = new THREE.ShaderMaterial({
    uniforms: starUniforms,
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vTwinkle;
      uniform float uTime;
      uniform float uBlueshift;

      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        vTwinkle = 0.82 + 0.18 * sin(uTime * 1.6 + aPhase);
        vColor = mix(aColor, aColor * vec3(0.76, 0.94, 1.18), uBlueshift * 0.65);
        gl_PointSize = clamp(aSize * (230.0 / max(-mvPosition.z, 20.0)), 1.0, 5.2);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float core = exp(-d * d * 26.0);
        float halo = smoothstep(0.5, 0.0, d) * 0.24;
        float a = clamp(core + halo, 0.0, 1.0) * vTwinkle;
        gl_FragColor = vec4(vColor * (0.9 + core * 0.65), a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.name = 'DeepSpaceStarfield';
  starPoints.renderOrder = -20;
  group.add(starPoints);

  // --- High-Speed Relativistic Starlight Streak Parallax (Blueshift & Slingshot) ---
  const streakCount = 320;
  const streakPositions = new Float32Array(streakCount * 6);
  const streakSeeds = new Float32Array(streakCount * 4);

  for (let i = 0; i < streakCount; i++) {
    const angle = rand() * Math.PI * 2;
    const rad = 16 + rand() * 52;
    const sx = Math.cos(angle) * rad;
    const sy = Math.sin(angle) * rad * 0.7 + (rand() - 0.5) * 8;
    const sz = (rand() - 0.5) * 110;
    const spd = 18 + rand() * 28;
    streakSeeds[i * 4] = sx;
    streakSeeds[i * 4 + 1] = sy;
    streakSeeds[i * 4 + 2] = sz;
    streakSeeds[i * 4 + 3] = spd;
  }

  const streakGeo = new THREE.BufferGeometry();
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPositions, 3));
  const streakMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#8bd4ff'),
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const streakLines = new THREE.LineSegments(streakGeo, streakMat);
  streakLines.name = 'RelativisticStarStreaks';
  streakLines.frustumCulled = false;
  streakLines.renderOrder = -8;
  group.add(streakLines);

  // CAD callout anchor right on Gargantua's blazing upper-left photon ring
  const anchorWorldPos = GARGANTUA_POS.clone().add(new THREE.Vector3(-4.0, 9.8, 3.0));

  const update = (
    simTime: number,
    blueshiftMix: number,
    nightMix: number,
    surgeIntensity: number,
    surgeWave: number,
    _cameraPos: THREE.Vector3
  ) => {
    bhUniforms.uTime.value = simTime;
    bhUniforms.uBlueshift.value = blueshiftMix;
    bhUniforms.uNightMix.value = nightMix;
    bhUniforms.uSurge.value = surgeIntensity;
    bhUniforms.uSurgeWave.value = surgeWave;

    starUniforms.uTime.value = simTime;
    starUniforms.uBlueshift.value = blueshiftMix;

    const streakStrength = Math.max(blueshiftMix * 0.78, surgeIntensity * 0.96);
    streakLines.visible = streakStrength > 0.01;
    if (streakLines.visible) {
      streakMat.opacity = streakStrength * 0.58;
      streakMat.color
        .set('#f4d299')
        .lerp(new THREE.Color('#80d0ff'), Math.max(blueshiftMix, surgeIntensity * 0.7));
      const posAttr = streakGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const lenScale = 2.0 + streakStrength * 5.8;
      const dirX = 0.64;
      const dirY = -0.10;
      const dirZ = 0.76;
      for (let i = 0; i < streakCount; i++) {
        const bx = streakSeeds[i * 4];
        const by = streakSeeds[i * 4 + 1];
        const bz = streakSeeds[i * 4 + 2];
        const spd = streakSeeds[i * 4 + 3];
        const travel = ((((bz + simTime * spd) + 55) % 110) + 110) % 110 - 55;
        const px = bx + travel * dirX * 0.45;
        const py = by + travel * dirY * 0.45;
        const pz = travel * dirZ;
        arr[i * 6] = px;
        arr[i * 6 + 1] = py;
        arr[i * 6 + 2] = pz;
        arr[i * 6 + 3] = px - dirX * lenScale;
        arr[i * 6 + 4] = py - dirY * lenScale;
        arr[i * 6 + 5] = pz - dirZ * lenScale;
      }
      posAttr.needsUpdate = true;
    }
  };

  const dispose = () => {
    bhGeo.dispose();
    bhMat.dispose();
    starGeo.dispose();
    starMat.dispose();
    streakGeo.dispose();
    streakMat.dispose();
  };

  return {
    group,
    blackHoleMesh,
    anchorWorldPos,
    update,
    dispose,
  };
}
