export const SHARED_GLSL = /* glsl */ `
uniform float uTime;
uniform float uBrushThickness;
uniform float uSplitX;
uniform vec2 uResolution;
uniform vec3 uPal[16];
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAmbientSky;
uniform vec3 uAmbientGround;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uBeamOrigin;
uniform vec3 uBeamDir;
uniform vec3 uBeamColor;
uniform float uBeamIntensity;
uniform vec3 uLanternPos;
uniform vec3 uLanternColor;
uniform float uLanternIntensity;
uniform vec3 uPlayerPos;
uniform vec3 uPlayerVel;
uniform float uWindStrength;
uniform float uSnowMix;
uniform float uHueJitter;
uniform float uSkySwirlSpeed;
uniform float uExposure;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise21(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// Hue rotation around luma axis + subtle broken-color complementary glaze
vec3 applyComplementaryJitter(vec3 col, float jitter, float amp) {
  float angle = jitter * amp * 3.14159;
  const vec3 k = vec3(0.57735, 0.57735, 0.57735);
  float cosA = cos(angle);
  float sinA = sin(angle);
  vec3 rotated = col * cosA + cross(k, col) * sinA + k * dot(k, col) * (1.0 - cosA);

  // Classic impressionist / Van Gogh broken-color complementary accent on select strokes
  float compMask = smoothstep(0.68, 0.96, abs(jitter));
  vec3 compColor = vec3(1.0) - col;
  // Keep luminance matched so complementary strokes harmonize naturally
  float lumOrig = dot(col, vec3(0.299, 0.587, 0.114));
  float lumComp = max(0.08, dot(compColor, vec3(0.299, 0.587, 0.114)));
  compColor *= lumOrig / lumComp;

  vec3 mixed = mix(rotated, mix(rotated, compColor, 0.34), compMask * amp * 2.2);
  return clamp(mixed, 0.0, 1.45);
}

// Evaluates real-time sweeping lighthouse spotlight + wet oil specular grazing catch
vec3 evalLighthouseBeam(vec3 worldPos, vec3 N, vec3 V, float gloss) {
  vec3 toFrag = worldPos - uBeamOrigin;
  float dist = length(toFrag);
  vec3 L = -toFrag / max(dist, 0.001);
  float forwardDot = dot(-L, normalize(uBeamDir));

  // Soft wide outer cone + bright inner Fresnel core
  float outerCone = smoothstep(0.855, 0.965, forwardDot);
  float innerCone = smoothstep(0.955, 0.994, forwardDot);
  float atten = 1.0 / (1.0 + dist * dist * 0.00145);
  float cone = (outerCone * 0.65 + innerCone * 0.95) * atten * uBeamIntensity;

  if (cone <= 0.001) return vec3(0.0);

  float ndl = max(dot(N, L), 0.0) * 0.8 + 0.2;
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), gloss);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);

  return uBeamColor * cone * (ndl * 0.72 + spec * (1.45 + fresnel * 1.1));
}

// Evaluates explorer's glowing hand lantern warm point light
vec3 evalLanternLight(vec3 worldPos, vec3 N, vec3 V, float gloss) {
  vec3 toLight = uLanternPos - worldPos;
  float dist = length(toLight);
  if (dist > 15.0) return vec3(0.0);
  vec3 L = toLight / max(dist, 0.001);
  float flicker = 0.93 + 0.07 * sin(uTime * 11.5) * cos(uTime * 7.3);
  float atten = (1.0 / (1.0 + dist * dist * 0.14)) * smoothstep(15.0, 2.0, dist);
  float ndl = max(dot(N, L), 0.0) * 0.75 + 0.25;
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), gloss * 0.75);
  return uLanternColor * uLanternIntensity * flicker * atten * (ndl * 0.9 + spec * 0.75);
}

vec3 evalOceanWaveOffset(vec2 xz, float t, float wind) {
  float w1 = sin(xz.x * 0.24 - xz.y * 0.19 + t * (1.35 + wind * 0.35));
  float w2 = cos(xz.x * 0.14 + xz.y * 0.31 - t * (1.05 + wind * 0.25));
  float w3 = sin(xz.x * 0.45 + xz.y * 0.38 + t * (1.9 + wind * 0.45));
  float y = (w1 * 0.34 + w2 * 0.24 + w3 * 0.12) * (0.75 + 0.4 * wind);
  float dx = (w2 * 0.28 + w3 * 0.12) * 0.55;
  float dz = (w1 * 0.28 - w3 * 0.12) * 0.55;
  return vec3(dx, y, dz);
}

vec3 toneMapImpasto(vec3 color) {
  vec3 c = color * uExposure;
  // Filmic oil-paint curve preserving rich saturated midtones & creamy highlights
  vec3 num = c * (2.51 * c + 0.03);
  vec3 den = c * (2.43 * c + 0.59) + 0.14;
  return clamp(num / den, 0.0, 1.0);
}
`;

export const IMPASTO_STROKE_VERT = /* glsl */ `
precision highp float;

attribute vec3 aCenter;
attribute vec3 aTangent;
attribute vec3 aNormal;
attribute vec3 aScale;
attribute vec4 aPigment;

varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vTangent;
varying vec3 vBitangent;
varying vec4 vPigment;
varying float vWaveCrest;
varying float vViewDist;

${SHARED_GLSL}

void main() {
  vUv = uv;
  vPigment = aPigment;
  vWaveCrest = 0.0;

  float layerId = floor(aPigment.x + 0.5);
  float phase = aPigment.w;

  vec3 center = aCenter;
  vec3 tangent = normalize(aTangent);
  vec3 normal = normalize(aNormal);

  // Keep bitangent orthogonal
  vec3 bitangent = normalize(cross(normal, tangent));
  tangent = normalize(cross(bitangent, normal));

  // Local coordinates on the 3D arched brushstroke card (position.x in [-0.5, 0.5], position.y in [-0.5, 0.5])
  float thicknessScale = mix(0.62, 1.52, uBrushThickness);
  float strokeLen = aScale.x * mix(0.84, 1.24, uBrushThickness);
  float strokeWid = aScale.y * thicknessScale;
  float archHeight = aScale.z * mix(0.55, 1.55, uBrushThickness);

  vec3 localOffset =
    tangent * (position.x * strokeLen) +
    bitangent * (position.y * strokeWid) +
    normal * (position.z * archHeight);

  // Layer-specific world-space procedural animation
  if (layerId < 0.5) {
    // 0: Swirling Van Gogh sky dome vortices breathing along tangent flow
    float pulse = sin(uTime * (0.9 + uSkySwirlSpeed * 2.2) + phase) * 0.42;
    center += tangent * pulse;
  } else if (layerId < 1.5) {
    // 1: Glowing Moon/Sun & Swirling Stars halo shimmer
    float shimmer = 0.92 + 0.16 * sin(uTime * 2.2 + phase * 2.0);
    localOffset *= shimmer;
    center += tangent * (sin(uTime * 0.8 + phase) * 0.25);
  } else if (layerId < 3.5) {
    // 2 & 3: Churning Turquoise Surf & Breaking Foam
    vec3 wOff = evalOceanWaveOffset(center.xz, uTime, uWindStrength);
    center += wOff;
    vWaveCrest = clamp(wOff.y * 1.45 + 0.35, 0.0, 1.0);
    // Tilt wave strokes slightly with swell
    float tilt = cos(center.x * 0.24 - center.z * 0.19 + uTime * (1.35 + uWindStrength * 0.35)) * 0.24;
    normal = normalize(normal + tangent * tilt);
    bitangent = normalize(cross(normal, tangent));
  } else if (layerId > 5.5 && layerId < 6.5) {
    // 6: Swaying Golden Wheat Field + Physical Leg-Parting around Explorer!
    float tipWeight = smoothstep(0.05, 1.0, uv.x);
    float windWave =
      sin(uTime * (2.1 + uWindStrength * 0.95) + center.x * 0.26 + center.z * 0.19 + phase * 0.35) +
      0.42 * cos(uTime * 3.8 + center.x * 0.65 - center.z * 0.45);
    vec3 windPush = vec3(0.42, -0.08, 0.28) * windWave * (0.34 + 0.28 * uWindStrength) * tipWeight;

    // Physical parting around explorer's legs
    vec2 toStroke = center.xz - uPlayerPos.xz;
    float dPlayer = length(toStroke);
    float yDiff = abs(center.y - uPlayerPos.y);
    float partRadius = 2.65;
    float proximity = (1.0 - smoothstep(0.25, partRadius, dPlayer)) * smoothstep(2.8, 0.6, yDiff);
    vec2 pushDir = dPlayer > 0.001 ? (toStroke / dPlayer) : vec2(1.0, 0.0);
    float speedBoost = 1.0 + min(length(uPlayerVel.xz) * 0.16, 0.85);
    vec3 partVec = vec3(pushDir.x, -0.58, pushDir.y) * proximity * 1.38 * speedBoost * tipWeight;

    localOffset += windPush + partVec;
  } else if (layerId > 6.5 && layerId < 7.5) {
    // 7: Gnarled Cypress Flame Foliage swaying in coastal wind
    float swayAmp = clamp((center.y - 6.0) * 0.065, 0.02, 0.68) * uWindStrength;
    float sway = sin(uTime * (1.7 + uWindStrength * 0.6) + center.x * 0.35 + phase * 0.5);
    center.x += sway * swayAmp;
    center.z += cos(uTime * 1.4 + phase) * swayAmp * 0.55;
  } else if (layerId > 8.5) {
    // 9: Airborne Drifting Petals / Snowflakes / Firefly Star-Motes
    float fallSpeed = mix(-0.42, 1.85, uSnowMix);
    float driftSpeed = 1.35 + uWindStrength * 0.95;
    vec3 p = center;
    p.x += uTime * driftSpeed * 0.85 + sin(uTime * 0.8 + phase) * 1.8;
    p.z += uTime * driftSpeed * 0.45 + cos(uTime * 0.7 + phase * 1.3) * 1.8;
    p.y -= uTime * fallSpeed + sin(uTime * 1.6 + phase * 2.0) * 0.55;

    // Seamless wrap inside headland coastal volume
    p.x = mod(p.x + 34.0, 74.0) - 34.0;
    p.z = mod(p.z + 24.0, 66.0) - 24.0;
    p.y = mod(p.y - 2.0, 19.0) + 2.5;

    // Physical parting swirl around the explorer
    vec3 toMote = p - (uPlayerPos + vec3(0.0, 1.1, 0.0));
    float dm = length(toMote);
    float swirlMask = 1.0 - smoothstep(0.5, 3.6, dm);
    vec3 pushOut = dm > 0.001 ? normalize(toMote) : vec3(0.0, 1.0, 0.0);
    p += (pushOut * 1.7 + vec3(-pushOut.z, 0.65, pushOut.x) * 0.95) * swirlMask;

    center = p;

    // Gentle flutter spin
    float spin = uTime * (1.8 + 0.6 * uWindStrength) + phase * 3.0;
    float cs = cos(spin);
    float sn = sin(spin);
    vec3 rotT = tangent * cs + bitangent * sn;
    vec3 rotB = -tangent * sn + bitangent * cs;
    localOffset =
      rotT * (position.x * strokeLen) +
      rotB * (position.y * strokeWid) +
      normal * (position.z * archHeight);
  }

  vec4 worldPos4 = modelMatrix * vec4(center + localOffset, 1.0);
  vWorldPos = worldPos4.xyz;

  mat3 normalMat = mat3(modelMatrix);
  vNormal = normalize(normalMat * normal);
  vTangent = normalize(normalMat * tangent);
  vBitangent = normalize(normalMat * bitangent);

  vec4 mvPos = viewMatrix * worldPos4;
  vViewDist = -mvPos.z;
  gl_Position = projectionMatrix * mvPos;
}
`;

export const IMPASTO_STROKE_FRAG = /* glsl */ `
precision highp float;

varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vTangent;
varying vec3 vBitangent;
varying vec4 vPigment;
varying float vWaveCrest;
varying float vViewDist;

${SHARED_GLSL}

vec3 resolveLayerPigment(float layerId, float tone, float jitter, vec3 N, out float emissiveAmt, out float glossAmt) {
  emissiveAmt = 0.0;
  glossAmt = 34.0;
  vec3 col = uPal[8];

  if (layerId < 0.5) {
    // 0: Swirling Sky Dome
    vec3 mid = mix(uPal[2], uPal[1], smoothstep(0.0, 0.55, tone));
    col = mix(mid, uPal[0], smoothstep(0.45, 1.0, tone));
    // Occasional glowing brushstroke streaks inside sky vortices
    float goldStreak = smoothstep(0.76, 0.96, abs(jitter)) * (1.0 - tone * 0.55);
    col = mix(col, uPal[3], goldStreak * 0.42);
    emissiveAmt = 0.92;
    glossAmt = 18.0;
  } else if (layerId < 1.5) {
    // 1: Moon/Sun & Swirling Star Halos
    col = mix(uPal[1], uPal[3], smoothstep(0.05, 0.85, tone));
    if (tone > 0.82) col = mix(col, vec3(1.0, 0.98, 0.90), 0.55);
    emissiveAmt = 1.15;
    glossAmt = 14.0;
  } else if (layerId < 2.5) {
    // 2: Churning Turquoise Surf
    float crest = clamp(tone * 0.65 + vWaveCrest * 0.55, 0.0, 1.0);
    col = mix(uPal[4], uPal[5], smoothstep(0.08, 0.72, crest));
    col = mix(col, uPal[6], smoothstep(0.68, 0.98, crest) * 0.82);
    glossAmt = 52.0;
  } else if (layerId < 3.5) {
    // 3: Breaking Shoreline Foam Ribbons
    col = mix(uPal[5], uPal[6], smoothstep(0.15, 0.78, tone + vWaveCrest * 0.25));
    glossAmt = 46.0;
  } else if (layerId < 4.5) {
    // 4: Coastal Cliffside & Stepping Stones
    col = mix(uPal[7], uPal[8], tone);
    // Alpine Snow Impasto blanket on upward-facing cliff ledges
    float snowCap = uSnowMix * smoothstep(0.32, 0.82, N.y) * smoothstep(-0.2, 0.6, jitter + 0.5);
    col = mix(col, vec3(0.95, 0.97, 1.0), snowCap * 0.9);
    glossAmt = 28.0;
  } else if (layerId < 5.5) {
    // 5: Coastal Meadow Grass
    col = mix(uPal[9], uPal[10], tone * 0.42);
    float snowBlanket = uSnowMix * smoothstep(0.1, 0.9, tone + 0.35);
    col = mix(col, vec3(0.94, 0.97, 1.0), snowBlanket * 0.85);
    glossAmt = 24.0;
  } else if (layerId < 6.5) {
    // 6: Swaying Golden Wheat Field
    float stalkGrad = clamp(tone * 0.45 + vUv.x * 0.75, 0.0, 1.0);
    col = mix(uPal[10], uPal[11], stalkGrad);
    // Frosted golden stalks in Alpine Snow Impasto
    col = mix(col, vec3(0.96, 0.98, 1.0), uSnowMix * smoothstep(0.35, 0.95, stalkGrad) * 0.72);
    glossAmt = 30.0;
  } else if (layerId < 7.5) {
    // 7: Gnarled Cypress Flame Foliage with Van Gogh emerald-teal rim highlights
    col = mix(uPal[12] * 1.25, uPal[13] * 1.32, smoothstep(0.1, 0.92, tone));
    float flameRim = smoothstep(0.65, 0.98, tone);
    col = mix(col, mix(uPal[5], uPal[11], 0.35), flameRim * 0.24);
    // Rim snow on cypress boughs in Alpine Snow palette
    float cSnow = uSnowMix * smoothstep(0.45, 0.95, tone) * 0.78;
    col = mix(col, vec3(0.92, 0.96, 1.0), cSnow);
    glossAmt = 26.0;
  } else if (layerId < 8.5) {
    // 8: Stone Windmill, Lighthouse & Masonry
    if (tone > 0.84) {
      // Vermilion lighthouse stripe / roof terracotta accent
      col = uPal[15];
    } else if (tone < 0.24) {
      // Dark timber sails / weathered stone shadow
      col = mix(uPal[7], uPal[10], 0.35);
    } else {
      col = mix(uPal[8], uPal[14], smoothstep(0.24, 0.82, tone));
    }
    float roofSnow = uSnowMix * smoothstep(0.45, 0.88, N.y) * 0.82;
    col = mix(col, vec3(0.96, 0.98, 1.0), roofSnow);
    glossAmt = 36.0;
  } else {
    // 9: Airborne Drifting Petals / Snowflakes / Firefly Motes
    vec3 petalOrMote = mix(uPal[3], uPal[15], smoothstep(0.2, 0.85, tone));
    col = mix(petalOrMote, vec3(0.97, 0.99, 1.0), uSnowMix);
    emissiveAmt = mix(0.75, 0.35, uSnowMix);
    glossAmt = 22.0;
  }

  return applyComplementaryJitter(col, jitter, uHueJitter);
}

vec3 wireColorForLayer(float layerId) {
  if (layerId < 1.5) return vec3(0.38, 0.82, 1.0);   // Sky vortices: cyan
  if (layerId < 3.5) return vec3(0.18, 0.96, 0.88);  // Ocean surf: turquoise
  if (layerId < 4.5) return vec3(0.98, 0.68, 0.42);  // Cliffs & stones: ochre
  if (layerId < 5.5) return vec3(0.46, 0.95, 0.58);  // Meadow: mint
  if (layerId < 6.5) return vec3(1.0, 0.86, 0.32);   // Wheat: gold
  if (layerId < 7.5) return vec3(0.28, 0.92, 0.56);  // Cypress: emerald
  if (layerId < 8.5) return vec3(1.0, 0.52, 0.44);   // Windmill / Lighthouse: coral
  return vec3(1.0, 0.72, 0.96);                      // Airborne motes: rose-white
}

void main() {
  float layerId = floor(vPigment.x + 0.5);
  float tone = vPigment.y;
  float jitter = vPigment.z;
  float phase = vPigment.w;

  // Check Raw 3D Wireframe vs Painted Impasto split curtain!
  float screenX = gl_FragCoord.x / max(uResolution.x, 1.0);
  if (screenX < uSplitX) {
    // RAW 3D WIREFRAME STROKES (proving every brushstroke is a real 3D oriented polygon card)
    vec2 f = fwidth(vUv);
    vec2 edgeD = min(vUv, 1.0 - vUv) / max(f, vec2(0.0001));
    float border = 1.0 - smoothstep(0.0, 1.35, min(edgeD.x, edgeD.y));

    // Center spine rib (at u = 0.5 where our 2x1 arched card bends) + subtle diagonal wireframe line
    float midRib = 1.0 - smoothstep(0.0, 1.15, abs(vUv.x - 0.5) / max(f.x, 0.0001));
    float diag = 1.0 - smoothstep(0.0, 1.1, abs(fract(vUv.x * 2.0) - vUv.y) / max(length(f), 0.0001));

    float wire = max(border, max(midRib * 0.75, diag * 0.38));
    if (wire < 0.08 && layerId < 1.5 && vViewDist > 55.0) {
      // Keep distant sky wireframes airy & crisp
      discard;
    }

    vec3 wCol = wireColorForLayer(layerId);
    // Subtle depth fade on wireframe grid
    float depthFade = exp(-vViewDist * 0.0055);
    vec3 fillCol = vec3(0.04, 0.06, 0.10) + wCol * 0.14;
    vec3 finalWire = mix(fillCol, wCol * 1.15, wire);
    finalWire = mix(vec3(0.04, 0.06, 0.11), finalWire, clamp(depthFade + 0.25, 0.0, 1.0));
    gl_FragColor = vec4(finalWire, 1.0);
    return;
  }

  // --- PAINTED IMPASTO OIL MODE ---
  vec2 uv = vUv;
  float u = uv.x;
  float v = uv.y;
  float vDist = abs(v - 0.5) * 2.0; // 0 at center, 1 at lateral edge

  // Multi-frequency hog-bristle hair tracks running along stroke travel (u)
  float bristleSeed = phase * 5.73 + jitter * 11.3;
  float bristle1 = sin(v * 34.0 + bristleSeed + sin(u * 4.5 + phase) * 0.55);
  float bristle2 = sin(v * 72.0 - bristleSeed * 1.7 + u * 2.1);
  float bristleFine = noise21(vec2(u * 5.0 + phase, v * 26.0 + bristleSeed));
  float grooves = bristle1 * 0.5 + bristle2 * 0.28 + (bristleFine - 0.5) * 0.45;

  // Organic filbert-brush silhouette with frayed bristle start & tail
  float endTaper = smoothstep(0.0, 0.17 + bristleFine * 0.08, u) *
                   smoothstep(1.0, 0.78 - bristleFine * 0.11, u);
  // Wheat stalks taper to pointed painterly tips; airborne petals/snowflakes use soft oval dab
  float sideProfile = (layerId > 5.5 && layerId < 6.5)
    ? mix(0.88, 0.24, u * u)
    : (0.86 + 0.12 * sin(u * 3.14159));
  float fray = grooves * 0.095 * (1.0 - 0.45 * endTaper);
  float mask = endTaper * smoothstep(sideProfile + fray, sideProfile - 0.16 + fray, vDist);
  if (layerId > 8.5) {
    float radDab = length((uv - 0.5) * vec2(1.9, 2.2));
    mask = 1.0 - smoothstep(0.45, 0.95, radDab);
  }

  if (mask < 0.34) discard;

  // --- THICK PAINT-EDGE NORMAL RIDGES + BRISTLE GROOVE RELIEF ---
  // Thick bead of wet oil paint pushed up along lateral edges & lift-off lip
  float lateralBead = exp(-pow((vDist - (sideProfile - 0.14)) / 0.11, 2.0));
  float liftLip = exp(-pow((u - 0.82) / 0.095, 2.0)) * (1.0 - vDist * 0.45);

  // Analytical derivatives for razor-sharp impasto normal perturbation
  float dh_dv_grooves = cos(v * 34.0 + bristleSeed + sin(u * 4.5 + phase) * 0.55) * 1.15 +
                        cos(v * 72.0 - bristleSeed * 1.7 + u * 2.1) * 0.65;
  float signV = v >= 0.5 ? 1.0 : -1.0;
  float dh_dv_bead = -signV * ((vDist - (sideProfile - 0.14)) / 0.06) * lateralBead * 2.4;
  float dh_du_lip = -((u - 0.82) / 0.055) * liftLip * 1.6 + (bristleFine - 0.5) * 0.35;

  float relief = mix(0.24, 0.68, uBrushThickness);
  vec3 baseN = normalize(vNormal);
  // Flip normal smoothly for backfaces so thin double-sided wheat/cypress/surf strokes light cleanly
  if (!gl_FrontFacing) baseN = -baseN;

  vec3 N = normalize(
    baseN
    - normalize(vBitangent) * (dh_dv_grooves * 0.22 + dh_dv_bead * 0.42) * relief
    - normalize(vTangent) * (dh_du_lip * 0.38) * relief
  );

  float emissiveAmt;
  float glossAmt;
  vec3 pigment = resolveLayerPigment(layerId, tone, jitter, N, emissiveAmt, glossAmt);

  // Subtle wet-on-wet pigment loading variation along bristles (loaded start, textured tail)
  pigment *= (0.91 + 0.12 * grooves + 0.11 * lateralBead + 0.08 * liftLip);

  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uSunDir);

  vec3 litColor;
  if (emissiveAmt > 0.8) {
    // Sky & celestial impasto: vibrant painted strokes with subtle grazing brushstroke relief
    float ridgeLight = 0.88 + 0.22 * max(dot(N, L), 0.0) + 0.18 * lateralBead;
    litColor = pigment * ridgeLight * emissiveAmt;
  } else {
    // Half-Lambert painterly diffuse + hemisphere sky/ground oil bounce
    float ndl = dot(N, L);
    float diffuse = smoothstep(-0.35, 1.0, ndl);
    vec3 hemi = mix(uAmbientGround, uAmbientSky, N.y * 0.5 + 0.5);

    // Wet oil-paint specular grazing light catching bristle ridges & thick edges
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), glossAmt);
    float grazing = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    float wetBoost = mix(0.45, 1.35, uBrushThickness) * (0.65 + 0.85 * lateralBead + 0.55 * liftLip);

    vec3 keyLit = pigment * (hemi * 0.62 + uSunColor * diffuse * 0.92);
    vec3 wetSpec = uSunColor * spec * (0.36 + grazing * 0.52) * wetBoost;

    // Real-time sweeping lighthouse beam & explorer hand lantern!
    vec3 beamLit = evalLighthouseBeam(vWorldPos, N, V, glossAmt) * (0.55 + 0.45 * pigment + lateralBead * 0.5);
    vec3 lanternLit = evalLanternLight(vWorldPos, N, V, glossAmt) * (0.45 + 0.55 * pigment);

    litColor = keyLit + wetSpec + beamLit + lanternLit + pigment * emissiveAmt * 0.6;

    // Painterly aerial perspective haze
    float fogFactor = 1.0 - exp(-pow(vViewDist * uFogDensity, 1.35));
    litColor = mix(litColor, uFogColor, clamp(fogFactor * 0.88, 0.0, 0.88));
  }

  gl_FragColor = vec4(toneMapImpasto(litColor), 1.0);
}
`;

/**
 * Surface-Anchored Triplanar Impasto Underpainting Shader:
 * Anchored strictly in 3D WORLD SPACE (zero screen-space swimming!).
 * Provides rich linen-and-palette-knife painted body beneath the 126,000+ 3D brushstroke cards.
 */
export const UNDERPAINTING_VERT = /* glsl */ `
precision highp float;

attribute float aMatId;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vMatId;
varying float vViewDist;

${SHARED_GLSL}

void main() {
  vMatId = aMatId;
  vec3 pos = position;
  vec3 norm = normal;

  // Animate ocean underpainting mesh in lockstep with the surf brushstrokes
  if (aMatId > 0.5 && aMatId < 1.5) {
    vec4 wp0 = modelMatrix * vec4(pos, 1.0);
    vec3 wOff = evalOceanWaveOffset(wp0.xz, uTime, uWindStrength);
    pos += wOff;
    // Approximate perturbed wave normal
    float nx = cos(wp0.x * 0.24 - wp0.z * 0.19 + uTime * (1.35 + uWindStrength * 0.35)) * 0.16;
    float nz = -sin(wp0.x * 0.14 + wp0.z * 0.31 - uTime * (1.05 + uWindStrength * 0.25)) * 0.16;
    norm = normalize(vec3(nx, 1.0, nz));
  }

  vec4 worldPos4 = modelMatrix * vec4(pos, 1.0);
  vWorldPos = worldPos4.xyz;
  vNormal = normalize(mat3(modelMatrix) * norm);
  vec4 mvPos = viewMatrix * worldPos4;
  vViewDist = -mvPos.z;
  gl_Position = projectionMatrix * mvPos;
}
`;

export const UNDERPAINTING_FRAG = /* glsl */ `
precision highp float;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vMatId;
varying float vViewDist;

${SHARED_GLSL}

// World-space triplanar directional impasto relief (zero screen-space swimming)
vec2 triplanarImpasto(vec3 p, vec3 n, float scale) {
  vec3 w = pow(abs(n), vec3(4.0));
  w /= max(w.x + w.y + w.z, 0.001);

  float sx = noise21(p.zy * vec2(scale * 0.55, scale * 2.4));
  float sy = noise21(p.xz * vec2(scale * 1.4, scale * 0.6));
  float sz = noise21(p.xy * vec2(scale * 0.55, scale * 2.4));
  float stroke = sx * w.x + sy * w.y + sz * w.z;

  // Subtle woven linen canvas tooth anchored in world space
  float lx = sin(p.z * 14.0) * sin(p.y * 14.0);
  float ly = sin(p.x * 14.0) * sin(p.z * 14.0);
  float lz = sin(p.x * 14.0) * sin(p.y * 14.0);
  float linen = (lx * w.x + ly * w.y + lz * w.z) * 0.5 + 0.5;
  return vec2(stroke, linen);
}

void main() {
  float matId = floor(vMatId + 0.5);
  vec3 N = normalize(vNormal);

  // Split-curtain Raw Wireframe side: dark studio blueprint grid so 3D wireframe strokes pop!
  float screenX = gl_FragCoord.x / max(uResolution.x, 1.0);
  if (screenX < uSplitX) {
    if (matId > 4.5 && matId < 5.5) {
      // Sky dome on wireframe side: deep dark blueprint indigo
      gl_FragColor = vec4(0.03, 0.045, 0.085, 1.0);
      return;
    }
    vec3 gridP = vWorldPos * 0.5;
    vec3 g = abs(fract(gridP - 0.5) - 0.5) / max(fwidth(gridP), vec3(0.0005));
    float line = 1.0 - min(min(g.x, g.y), g.z);
    line = smoothstep(0.2, 0.9, line);
    vec3 baseSlate = vec3(0.045, 0.06, 0.095);
    vec3 gridCol = vec3(0.14, 0.24, 0.38);
    gl_FragColor = vec4(mix(baseSlate, gridCol, line * 0.6), 1.0);
    return;
  }

  // 5: Sky Dome Underpainting (Van Gogh swirling vortex canvas wash)
  if (matId > 4.5 && matId < 5.5) {
    vec3 dir = normalize(vWorldPos);
    float elev = clamp(dir.y * 1.25 + 0.12, 0.0, 1.0);
    float swirl = sin(atan(dir.z, dir.x) * 6.0 + elev * 9.0 - uTime * uSkySwirlSpeed * 1.2) * 0.5 + 0.5;
    vec3 skyCol = mix(uPal[2], uPal[1], smoothstep(0.0, 0.45, elev));
    skyCol = mix(skyCol, uPal[0], smoothstep(0.38, 0.95, elev));
    skyCol = mix(skyCol, uPal[1] * 1.15, swirl * 0.22);

    // Radiant celestial halo around Sun/Moon direction
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float halo = pow(sunDot, 12.0) * 0.72 + pow(sunDot, 95.0) * 1.35;
    skyCol += uPal[3] * halo;

    gl_FragColor = vec4(toneMapImpasto(skyCol), 1.0);
    return;
  }

  vec2 imp = triplanarImpasto(vWorldPos, N, 0.95);
  float relief = mix(0.14, 0.38, uBrushThickness);
  vec3 pertN = normalize(N + vec3(imp.x - 0.5, (imp.y - 0.5) * 0.4, (imp.x - 0.5) * -0.7) * relief);

  vec3 pigment = uPal[8];
  float gloss = 24.0;
  float emissive = 0.0;

  if (matId < 0.5) {
    // 0: Coastal Cliffside Terrain & Stepping Stones
    float slope = clamp(N.y, 0.0, 1.0);
    float isGrass = smoothstep(0.76, 0.92, slope) * smoothstep(3.2, 5.2, vWorldPos.y);
    vec3 rockCol = mix(uPal[7], uPal[8], smoothstep(0.18, 0.85, imp.x * 0.65 + slope * 0.45));
    vec3 grassCol = mix(uPal[9], uPal[10], imp.x * 0.52);
    pigment = mix(rockCol, grassCol, isGrass);
    // Snow impasto cover in Alpine palette
    float snow = uSnowMix * smoothstep(0.38, 0.82, slope) * smoothstep(1.2, 4.0, vWorldPos.y);
    pigment = mix(pigment, vec3(0.93, 0.96, 1.0), snow * 0.88);
    gloss = 22.0;
  } else if (matId < 1.5) {
    // 1: Ocean Surface Underpainting
    float foam = smoothstep(0.22, 0.75, vWorldPos.y + imp.x * 0.22);
    pigment = mix(uPal[4], uPal[5], smoothstep(0.15, 0.85, imp.x * 0.7 + 0.2));
    pigment = mix(pigment, uPal[6], foam * 0.55);
    gloss = 54.0;
  } else if (matId < 2.5) {
    // 2: Stone Windmill & Lighthouse Cream Masonry
    pigment = mix(uPal[8], uPal[14], 0.52 + imp.x * 0.38);
    pigment = mix(pigment, vec3(0.95, 0.98, 1.0), uSnowMix * smoothstep(0.55, 0.9, N.y) * 0.78);
    gloss = 30.0;
  } else if (matId < 3.5) {
    // 3: Lighthouse Vermilion Bands / Roof Accent / Timber
    pigment = mix(uPal[15] * 0.82, uPal[15] * 1.08, imp.x);
    gloss = 34.0;
  } else if (matId < 4.5) {
    // 4: Warm Glowing Window / Fresnel Lighthouse Lantern Core
    pigment = mix(uPal[3], vec3(1.0, 0.97, 0.86), 0.55);
    emissive = 1.65;
  } else {
    // 6: Dark Cypress Core Trunk / Timber
    pigment = mix(uPal[12], uPal[7], imp.x * 0.45);
    gloss = 18.0;
  }

  pigment *= (0.92 + imp.y * 0.14);

  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uSunDir);
  float diffuse = smoothstep(-0.32, 1.0, dot(pertN, L));
  vec3 hemi = mix(uAmbientGround, uAmbientSky, pertN.y * 0.5 + 0.5);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(pertN, H), 0.0), gloss);

  vec3 col = pigment * (hemi * 0.58 + uSunColor * diffuse * 0.88)
           + uSunColor * spec * 0.28 * mix(0.5, 1.3, uBrushThickness)
           + evalLighthouseBeam(vWorldPos, pertN, V, gloss) * (0.5 + 0.5 * pigment)
           + evalLanternLight(vWorldPos, pertN, V, gloss) * (0.45 + 0.55 * pigment)
           + pigment * emissive;

  float fogFactor = 1.0 - exp(-pow(vViewDist * uFogDensity, 1.35));
  col = mix(col, uFogColor, clamp(fogFactor * 0.9, 0.0, 0.9));

  gl_FragColor = vec4(toneMapImpasto(col), 1.0);
}
`;

/**
 * Volumetric Sweeping Lighthouse Beam Shader
 */
export const BEAM_VERT = /* glsl */ `
precision highp float;

varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vNormal;

void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const BEAM_FRAG = /* glsl */ `
precision highp float;

varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vNormal;

${SHARED_GLSL}

void main() {
  float screenX = gl_FragCoord.x / max(uResolution.x, 1.0);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 N = normalize(vNormal);
  float edgeSoft = pow(abs(dot(N, V)), 2.35);

  // vUv.y = 0 at lighthouse Fresnel apex, 1 at far cone end; smooth zero at both ends so no hard rim!
  float axial = smoothstep(0.0, 0.08, vUv.y) * pow(smoothstep(1.0, 0.16, vUv.y), 1.6);

  if (screenX < uSplitX) {
    // Wireframe volumetric light cone ribs on left split
    vec2 f = fwidth(vUv * vec2(12.0, 8.0));
    vec2 g = abs(fract(vUv * vec2(12.0, 8.0) - 0.5) - 0.5) / max(f, vec2(0.001));
    float rib = 1.0 - smoothstep(0.0, 1.25, min(g.x, g.y));
    float alpha = rib * axial * 0.55;
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(vec3(1.0, 0.92, 0.52), alpha);
    return;
  }

  // Painterly swirling atmospheric mist motes inside the volumetric beam
  float mist = 0.78 + 0.22 * sin(vUv.y * 18.0 - uTime * 2.2 + vUv.x * 12.566);
  float coreBoost = 0.65 + 0.65 * (1.0 - vUv.y);
  float alpha = edgeSoft * axial * mist * 0.30 * clamp(uBeamIntensity * 0.62, 0.40, 1.4);
  gl_FragColor = vec4(uBeamColor * (1.25 + 0.42 * coreBoost), alpha);
}
`;

/**
 * Third-Person Explorer + Wind-Billowing Cape Shader
 */
export const EXPLORER_VERT = /* glsl */ `
precision highp float;

attribute float aPartId;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vUv;
varying float vPartId;

uniform float uPlayerSpeed;
${SHARED_GLSL}

void main() {
  vUv = uv;
  vPartId = aPartId;
  vec3 pos = position;
  vec3 norm = normal;

  // Part 2 = Wind-billowing explorer cape!
  if (aPartId > 1.5 && aPartId < 2.5) {
    float hang = clamp(1.0 - uv.y, 0.0, 1.0); // 0 at shoulders, 1 at hem
    float windAmp = (0.18 + uWindStrength * 0.14 + uPlayerSpeed * 0.045) * hang * hang;
    float flutter = sin(uTime * (6.2 + uPlayerSpeed * 1.1) - hang * 6.5 + uv.x * 4.0) * windAmp;
    float trail = (0.14 + uPlayerSpeed * 0.075 + uWindStrength * 0.06) * hang * hang;
    pos.z -= trail + flutter * 0.6;
    pos.x += cos(uTime * 5.1 - hang * 5.0 + uv.x * 3.2) * windAmp * 0.55;
    pos.y += abs(flutter) * 0.25;
    norm = normalize(norm + vec3(flutter * 0.8, 0.0, -trail * 0.7));
  }

  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * norm);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const EXPLORER_FRAG = /* glsl */ `
precision highp float;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vUv;
varying float vPartId;

${SHARED_GLSL}

void main() {
  float part = floor(vPartId + 0.5);
  float screenX = gl_FragCoord.x / max(uResolution.x, 1.0);

  if (screenX < uSplitX) {
    vec2 g = abs(fract(vUv * 8.0 - 0.5) - 0.5) / max(fwidth(vUv * 8.0), vec2(0.001));
    float line = 1.0 - smoothstep(0.0, 1.25, min(g.x, g.y));
    vec3 wCol = part > 2.5 ? vec3(1.0, 0.88, 0.38) : vec3(1.0, 0.48, 0.42);
    gl_FragColor = vec4(mix(vec3(0.06, 0.08, 0.13), wCol, line), 1.0);
    return;
  }

  // Painterly bristle ridges on explorer clothes & cape
  float brush = noise21(vUv * vec2(10.0, 28.0));
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  N = normalize(N + vec3(brush - 0.5, 0.0, 0.5 - brush) * 0.22);

  vec3 pigment;
  float emissive = 0.0;
  if (part < 0.5) {
    // 0: Coat / boots (deep navy-umber)
    pigment = mix(vec3(0.12, 0.16, 0.26), uPal[7], 0.45);
  } else if (part < 1.5) {
    // 1: Hat & warm scarf / leather
    pigment = mix(vec3(0.24, 0.18, 0.14), uPal[10], 0.35);
  } else if (part < 2.5) {
    // 2: Iconic billowing painter's cape (vibrant accent vermilion/ochre)
    pigment = mix(uPal[15] * 0.78, uPal[15] * 1.15, brush * 0.65 + (1.0 - vUv.y) * 0.35);
  } else if (part < 3.5) {
    // 3: Glowing lantern glass core
    pigment = mix(uLanternColor, vec3(1.0, 0.97, 0.85), 0.65);
    emissive = 2.2;
  } else {
    // 4: Brass lantern frame & skin tone
    pigment = vec3(0.86, 0.68, 0.44);
  }

  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uSunDir);
  float diff = smoothstep(-0.3, 1.0, dot(N, L));
  vec3 hemi = mix(uAmbientGround, uAmbientSky, N.y * 0.5 + 0.5);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 28.0);

  vec3 col = pigment * (hemi * 0.6 + uSunColor * diff * 0.85)
           + uSunColor * spec * 0.28
           + evalLighthouseBeam(vWorldPos, N, V, 30.0) * (0.5 + 0.5 * pigment)
           + evalLanternLight(vWorldPos, N, V, 26.0) * (0.5 + 0.5 * pigment)
           + pigment * emissive;

  gl_FragColor = vec4(toneMapImpasto(col), 1.0);
}
`;
