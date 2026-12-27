import * as THREE from 'three';
import { CosmicMood } from './types';
import { createSeededRng } from './valleyMath';

export interface GargantuaSystem {
  group: THREE.Group;
  bhCenterWorld: THREE.Vector3;
  bhAnchorTopWorld: THREE.Vector3;
  update: (
    simTime: number,
    moodWeights: { gold: number; blueshift: number; night: number },
    slingshotIntensity: number,
    cameraPos: THREE.Vector3
  ) => void;
  dispose: () => void;
}

const GARGANTUA_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const GARGANTUA_FRAG = /* glsl */ `
  precision highp float;

  varying vec3 vWorldPos;

  uniform vec3 uBHCenter;
  uniform float uBHScale;       // world units per Schwarzschild radius R_s
  uniform float uBoundRadiusBH; // bounding sphere radius in R_s units
  uniform mat3 uWorldToBH;      // world -> BH local frame (disk on y = 0)
  uniform float uTime;
  uniform vec3 uMoodWeights;    // x = gold, y = blueshift, z = night
  uniform float uSlingshot;     // 0..1 relativistic slingshot surge

  // Fast hash & 3D value noise for seamless spiraling plasma filaments
  float hash31(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3D(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }

  float fbm3D(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * noise3D(p);
      p = p * 2.06 + vec3(13.7, -7.3, 19.1);
      a *= 0.49;
    }
    return v;
  }

  // Procedural lensed starfield in deflected ray direction (creates real Einstein rings!)
  vec3 sampleLensedStars(vec3 dir) {
    vec3 d = normalize(dir);
    vec3 col = vec3(0.0);

    // Layer 1: crisp distant stars
    vec3 p1 = d * 135.0;
    vec3 id1 = floor(p1);
    vec3 f1 = fract(p1) - 0.5;
    float h1 = hash31(id1);
    if (h1 > 0.968) {
      vec3 jitter = (vec3(hash31(id1 + 1.1), hash31(id1 + 2.3), hash31(id1 + 3.7)) - 0.5) * 0.65;
      float dist = length(f1 - jitter);
      float s = smoothstep(0.18, 0.02, dist) * pow((h1 - 0.968) / 0.032, 1.4);
      vec3 starTint = mix(vec3(1.0, 0.86, 0.68), vec3(0.74, 0.88, 1.0), hash31(id1 + 9.4));
      col += starTint * s * 1.45;
    }

    // Layer 2: finer star dust
    vec3 p2 = d * 240.0;
    vec3 id2 = floor(p2);
    vec3 f2 = fract(p2) - 0.5;
    float h2 = hash31(id2 + 41.2);
    if (h2 > 0.975) {
      float dist = length(f2);
      float s = smoothstep(0.24, 0.03, dist);
      col += vec3(0.92, 0.89, 0.84) * s * 0.62;
    }

    // Subtle galactic dust ribbon behind Gargantua
    float band = exp(-abs(d.y * 1.45 + d.x * 0.48) * 3.8);
    float dustN = fbm3D(d * 3.5 + vec3(1.2, 0.4, -0.8));
    vec3 goldDust = vec3(0.12, 0.075, 0.038);
    vec3 blueDust = vec3(0.045, 0.085, 0.145);
    vec3 dustCol = goldDust * (uMoodWeights.x + uMoodWeights.z) + blueDust * uMoodWeights.y;
    col += dustCol * band * smoothstep(0.32, 0.85, dustN) * 0.65;

    return col;
  }

  // Palette mapping by temperature t in [0, 1.6] and active Cosmic Mood
  vec3 accretionPalette(float temp) {
    float t = clamp(temp, 0.0, 1.6);

    // 1) Gargantua Gold (Interstellar iconic molten amber -> gold -> blazing cream-white/blue-gold)
    vec3 gLow = vec3(0.62, 0.14, 0.035);
    vec3 gMid = vec3(0.96, 0.54, 0.13);
    vec3 gHigh = vec3(1.00, 0.89, 0.66);
    vec3 gHot = vec3(0.96, 0.98, 1.05);
    vec3 colGold = mix(gLow, gMid, smoothstep(0.05, 0.55, t));
    colGold = mix(colGold, gHigh, smoothstep(0.48, 1.05, t));
    colGold = mix(colGold, gHot, smoothstep(1.0, 1.55, t));

    // 2) Relativistic Blueshift (cobalt -> electric ice-blue -> blazing sapphire-white)
    vec3 bLow = vec3(0.22, 0.20, 0.48);
    vec3 bMid = vec3(0.26, 0.66, 0.98);
    vec3 bHigh = vec3(0.76, 0.93, 1.04);
    vec3 bHot = vec3(0.98, 0.99, 1.12);
    vec3 colBlue = mix(bLow, bMid, smoothstep(0.05, 0.52, t));
    colBlue = mix(colBlue, bHigh, smoothstep(0.48, 1.02, t));
    colBlue = mix(colBlue, bHot, smoothstep(1.0, 1.55, t));

    // 3) Nightfall Burnished Gold (slightly deeper molten amber-gold so interior lights shine)
    vec3 nLow = vec3(0.50, 0.11, 0.03);
    vec3 nMid = vec3(0.92, 0.46, 0.11);
    vec3 nHigh = vec3(1.00, 0.82, 0.52);
    vec3 nHot = vec3(1.02, 0.94, 0.78);
    vec3 colNight = mix(nLow, nMid, smoothstep(0.05, 0.55, t));
    colNight = mix(colNight, nHigh, smoothstep(0.5, 1.08, t));
    colNight = mix(colNight, nHot, smoothstep(1.05, 1.55, t));

    return colGold * uMoodWeights.x + colBlue * uMoodWeights.y + colNight * uMoodWeights.z;
  }

  // Evaluates relativistic swirling accretion disk emission & optical density at crossing point pHit
  vec4 evaluateDiskCrossing(vec3 pHit, vec3 rayDir, float crossingIndex) {
    float r = length(pHit.xz);
    float rIn = 1.98;
    float rOut = 7.45;
    if (r < rIn * 0.92 || r > rOut) return vec4(0.0);

    // Smooth radial density envelope with crisp ISCO plunge glow
    float innerFade = smoothstep(rIn * 0.95, rIn + 0.48, r);
    float outerFade = 1.0 - smoothstep(4.25, rOut, r);
    float radialCore = exp(-(r - 2.35) * 0.42);
    float radialEnv = innerFade * outerFade;

    // Seamless logarithmic spiral differential Keplerian shear (zero atan seam!)
    float ang = atan(pHit.z, pHit.x);
    float spinRate = (0.48 + uSlingshot * 1.45) * pow(2.6 / max(r, 1.5), 1.08);
    float spiralPhi = ang + 3.65 * log(max(r, 1.05)) - uTime * spinRate;

    // Evaluate noise in continuous Cartesian spiral coords -> 100% seamless
    vec3 q1 = vec3(cos(spiralPhi) * 2.1, sin(spiralPhi) * 2.1, r * 1.55 - uTime * 0.16);
    vec3 q2 = vec3(cos(spiralPhi * 2.0 + 1.2) * 3.6, sin(spiralPhi * 2.0 + 1.2) * 3.6, r * 3.1 - uTime * 0.28);

    float nBroad = fbm3D(q1);
    float nFine = fbm3D(q2);

    // Concentric shearing plasma lanes & dark dust gaps (razor-crisp IMAX filament contrast!)
    float rings = 0.52 + 0.48 * sin(r * 7.8 - uTime * (0.95 + uSlingshot * 2.2) + nBroad * 5.2);
    float fineRings = 0.55 + 0.45 * sin(r * 16.5 + nFine * 4.5 - uTime * 1.4);
    float filaments = pow(clamp(mix(nBroad, nFine, 0.50) * 0.68 + rings * 0.28 + fineRings * 0.14, 0.0, 1.25), 1.38);
    float plasmaDensity = clamp((filaments - 0.12) * 1.32, 0.03, 1.15) * radialEnv;

    // Relativistic Doppler beaming: left edge approaches viewer (+Z), right edge recedes (-Z)
    vec3 tanVel = normalize(vec3(pHit.z, 0.0, -pHit.x) + vec3(1e-5, 0.0, 0.0));
    float dopplerCos = dot(tanVel, -normalize(rayDir));
    float beta = clamp(sqrt(0.52 / max(r, 1.55)), 0.0, 0.56) * (1.0 + uSlingshot * 0.14);
    float dopplerD = sqrt(max(0.08, 1.0 - beta * beta)) / max(0.38, 1.0 - beta * dopplerCos);
    float dopplerBoost = clamp(pow(dopplerD, 1.48), 0.34, 1.88);

    // Temperature rises near inner edge + on approaching side + during slingshot
    float temp = radialCore * 0.72 + filaments * 0.45 + (dopplerD - 0.96) * 0.68 + uSlingshot * 0.20;
    vec3 diskCol = accretionPalette(temp);

    // Crisp hot pale-gold / blue-white core on strongly approaching inner plasma without whiteout
    float approachHot = smoothstep(1.22, 1.72, dopplerD) * smoothstep(3.8, 2.05, r);
    diskCol = mix(diskCol, vec3(0.96, 0.98, 1.06), approachHot * 0.34);

    // Higher-order light echoes (2nd/3rd crossing near photon sphere) are razor sharp & luminous
    float echoScale = crossingIndex < 0.5 ? 1.0 : (crossingIndex < 1.5 ? 0.74 : 0.48);
    float brightness = (0.58 + radialCore * 0.82 + uSlingshot * 0.38) * dopplerBoost * echoScale;

    vec3 emission = diskCol * plasmaDensity * brightness;
    float alpha = clamp(plasmaDensity * (0.78 + radialCore * 0.32), 0.0, 0.96);

    return vec4(emission, alpha);
  }

  void main() {
    // Ray in world space -> BH local normalized units (1 unit = R_s)
    vec3 roWorld = (cameraPosition - uBHCenter) / uBHScale;
    vec3 rdWorld = normalize(vWorldPos - cameraPosition);

    vec3 ro = uWorldToBH * roWorld;
    vec3 rd0 = normalize(uWorldToBH * rdWorld);

    // Analytic ray-sphere intersection with bounding sphere of radius uBoundRadiusBH
    float bHalf = dot(ro, rd0);
    float c = dot(ro, ro) - uBoundRadiusBH * uBoundRadiusBH;
    float disc = bHalf * bHalf - c;
    if (disc < 0.0) discard;

    float sqrtDisc = sqrt(disc);
    float tEnter = max(0.0, -bHalf - sqrtDisc);
    float tExit = -bHalf + sqrtDisc;
    if (tExit <= 0.0) discard;

    // Impact parameter for smooth outer fade
    float impactB = length(cross(ro, rd0));
    float outerBoundFade = 1.0 - smoothstep(uBoundRadiusBH * 0.76, uBoundRadiusBH * 0.98, impactB);

    vec3 p = ro + rd0 * tEnter;
    vec3 v = rd0;

    // Conserved Schwarzschild specific angular momentum squared h^2 = |p x v|^2
    vec3 Lvec = cross(p, v);
    float h2 = dot(Lvec, Lvec);

    vec3 accumRGB = vec3(0.0);
    float transmittance = 1.0;
    float minR = 100.0;
    float crossings = 0.0;
    bool captured = false;

    // Exact Schwarzschild null geodesic RK2 integration: d2p/dl2 = -1.5 * h^2 * p / r^5
    for (int i = 0; i < 124; i++) {
      float r2 = dot(p, p);
      float r = sqrt(max(r2, 1e-4));
      minR = min(minR, r);

      if (r < 1.015) {
        captured = true;
        break;
      }
      if (r > uBoundRadiusBH + 0.35 && dot(p, v) > 0.0) {
        break;
      }

      // Adaptive step size: fine near photon sphere and equatorial disk plane
      float stepLen = clamp(r * 0.088, 0.042, 0.44);
      if (r < 5.0) {
        stepLen = min(stepLen, max(0.032, abs(p.y) * 0.36 + 0.036));
      }
      float speed = max(length(v), 0.25);
      float dlam = stepLen / speed;

      // RK2 midpoint geodesic step (preserves exact h2 and photon sphere at r = 1.5 R_s)
      vec3 a1 = -1.5 * h2 * p / (r2 * r2 * r);
      vec3 pMid = p + v * (0.5 * dlam);
      vec3 vMid = v + a1 * (0.5 * dlam);
      float rMid2 = max(dot(pMid, pMid), 0.25);
      float rMid = sqrt(rMid2);
      vec3 aMid = -1.5 * h2 * pMid / (rMid2 * rMid2 * rMid);

      vec3 pPrev = p;
      vec3 vPrev = v;
      p = p + vMid * dlam;
      v = v + aMid * dlam;

      // Subtle volumetric plasma corona around equatorial disk thickness (tight so filaments stay crisp!)
      float rCyl = length(p.xz);
      if (abs(p.y) < 0.32 && rCyl > 1.92 && rCyl < 7.2) {
        float hThick = 0.09 + 0.022 * (rCyl - 2.0);
        float yFall = exp(-(p.y * p.y) / max(0.003, hThick * hThick));
        float rEnv = smoothstep(1.92, 2.38, rCyl) * (1.0 - smoothstep(4.4, 7.2, rCyl));
        vec3 tanVel = normalize(vec3(p.z, 0.0, -p.x) + vec3(1e-5, 0.0, 0.0));
        float dCos = dot(tanVel, -normalize(v));
        float beta = clamp(sqrt(0.46 / max(rCyl, 1.5)), 0.0, 0.52);
        float dFac = sqrt(1.0 - beta * beta) / max(0.42, 1.0 - beta * dCos);
        vec3 haloTint = accretionPalette(0.40 + 0.40 * exp(-(rCyl - 2.2) * 0.48) + (dFac - 1.0) * 0.45);
        float haloGlow = yFall * rEnv * stepLen * 0.075 * pow(dFac, 1.15) * (1.0 + uSlingshot * 0.32);
        accumRGB += transmittance * haloTint * haloGlow;
      }

      // Exact equatorial disk crossing detection (captures front disk + upper & lower lensed arches!)
      if ((pPrev.y > 0.0 && p.y <= 0.0) || (pPrev.y < 0.0 && p.y >= 0.0)) {
        float frac = abs(pPrev.y) / max(1e-5, abs(pPrev.y) + abs(p.y));
        vec3 pHit = mix(pPrev, p, frac);
        vec3 vHit = normalize(mix(vPrev, v, frac));
        vec4 diskSample = evaluateDiskCrossing(pHit, vHit, crossings);
        if (diskSample.a > 0.001) {
          accumRGB += transmittance * diskSample.rgb;
          transmittance *= (1.0 - diskSample.a * 0.84);
          crossings += 1.0;
          if (transmittance < 0.02) break;
        }
      }
    }

    // Razor-thin incandescent Photon Ring right at critical photon sphere grazing radius (minR -> 1.50 R_s)
    float photonRing = 0.0;
    if (!captured) {
      float prSharp = exp(-pow((minR - 1.504) / 0.048, 2.0));
      float prHalo = exp(-pow((minR - 1.55) / 0.16, 2.0)) * 0.22;
      photonRing = (prSharp * 1.38 + prHalo) * (1.0 + uSlingshot * 0.65);
    } else {
      // Hairline rim hugging the black Event Horizon shadow edge
      photonRing = smoothstep(2.48, 2.596, impactB) * 0.45;
    }

    // Subtle azimuthal brightness asymmetry on photon ring (stronger on approaching left side)
    float ringAsym = 0.80 + 0.34 * clamp(-dot(normalize(p.xz), vec2(1.0, 0.0)), -1.0, 1.0);
    vec3 prCol = accretionPalette(1.12 + uSlingshot * 0.22);
    accumRGB += prCol * photonRing * ringAsym * (0.52 + 0.48 * transmittance);

    // Slingshot Einstein-Ring gravitational light ripple expanding outward from shadow
    if (uSlingshot > 0.005) {
      float wave1 = fract(uTime * 0.42);
      float wave2 = fract(uTime * 0.42 + 0.5);
      float rWave1 = 2.62 + wave1 * 5.6;
      float rWave2 = 2.62 + wave2 * 5.6;
      float ring1 = exp(-pow((impactB - rWave1) / 0.15, 2.0)) * (1.0 - wave1);
      float ring2 = exp(-pow((impactB - rWave2) / 0.17, 2.0)) * (1.0 - wave2) * 0.72;
      vec3 rippleTint = mix(vec3(1.0, 0.84, 0.52), vec3(0.58, 0.86, 1.08), uMoodWeights.y * 0.85 + 0.28);
      accumRGB += rippleTint * (ring1 + ring2) * uSlingshot * 0.92 * outerBoundFade;
    }

    // Subtle tight gravitational corona halo around the black hole (keeps surrounding space obsidian!)
    float corona = exp(-max(0.0, impactB - 2.58) * 0.92) * 0.08 * outerBoundFade;
    vec3 coronaTint = accretionPalette(0.55);
    accumRGB += coronaTint * corona * (0.45 + 0.55 * transmittance);

    // Deflected background starfield + Einstein-ring lensing opacity
    float finalAlpha = 0.0;
    if (captured) {
      // Pitch-black Event Horizon shadow strictly occludes background stars!
      finalAlpha = 1.0;
    } else {
      vec3 rdFinal = normalize(v);
      float deflect = acos(clamp(dot(rd0, rdFinal), -1.0, 1.0));
      float lensZone = smoothstep(0.055, 0.38, deflect) * outerBoundFade;

      vec3 lensedBG = sampleLensedStars(rdFinal);
      // Faint Einstein-ring starlight caustic near high-deflection zone
      float caustic = smoothstep(0.45, 1.45, deflect) * 0.14 * (1.0 + uSlingshot * 0.6);
      lensedBG += accretionPalette(0.85) * caustic;

      accumRGB += transmittance * lensedBG * lensZone;

      float diskOpacity = 1.0 - transmittance;
      float lumAlpha = clamp(max(accumRGB.r, max(accumRGB.g, accumRGB.b)) * 0.35, 0.0, 0.85);
      finalAlpha = clamp(max(max(diskOpacity, lensZone * 0.96), lumAlpha), 0.0, 1.0) * outerBoundFade;
      accumRGB *= outerBoundFade;
    }

    // Controlled HDR ceiling so UnrealBloomPass (>= 0.88) blooms only the photon ring & hottest filaments!
    accumRGB = min(accumRGB, vec3(2.25));

    gl_FragColor = vec4(accumRGB, finalAlpha);
  }
`;

export function createGargantuaSystem(softGlowTex: THREE.CanvasTexture): GargantuaSystem {
  const group = new THREE.Group();
  group.name = 'GargantuaSystem';

  // Positioned upper-left behind Cooper Station so ENTIRE Event Horizon shadow, Photon Ring,
  // and BOTH upper & lower lensed golden arches frame the megastructure completely unobstructed!
  const bhCenterWorld = new THREE.Vector3(-33.5, 16.5, -72.0);
  const bhScale = 4.65; // world units per R_s
  const boundRadiusBH = 9.6;
  const boundRadiusWorld = bhScale * boundRadiusBH;

  // Classic Interstellar inclination (~8.5° pitch revealing both upper & lower arches + -14° diagonal sweep)
  const diskQuat = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(0.15, 0.14, -0.24, 'YXZ')
  );
  const worldToBH = new THREE.Matrix3().setFromMatrix4(
    new THREE.Matrix4().makeRotationFromQuaternion(diskQuat.clone().invert())
  );

  // Anchor point on upper lensed photon arch for Explode CAD callout #01
  const bhAnchorLocal = new THREE.Vector3(0.0, 2.95 * bhScale, 0.0).applyQuaternion(diskQuat);
  const bhAnchorTopWorld = bhCenterWorld.clone().add(bhAnchorLocal);

  const bhUniforms = {
    uBHCenter: { value: bhCenterWorld.clone() },
    uBHScale: { value: bhScale },
    uBoundRadiusBH: { value: boundRadiusBH },
    uWorldToBH: { value: worldToBH },
    uTime: { value: 0 },
    uMoodWeights: { value: new THREE.Vector3(1, 0, 0) },
    uSlingshot: { value: 0 },
  };

  const bhGeo = new THREE.SphereGeometry(boundRadiusWorld, 48, 36);
  const bhMat = new THREE.ShaderMaterial({
    vertexShader: GARGANTUA_VERT,
    fragmentShader: GARGANTUA_FRAG,
    uniforms: bhUniforms,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });

  const bhMesh = new THREE.Mesh(bhGeo, bhMat);
  bhMesh.position.copy(bhCenterWorld);
  bhMesh.frustumCulled = false;
  bhMesh.renderOrder = -5;
  group.add(bhMesh);

  // =========================================================================
  // Deep Cosmic Background Starfield (4,200 crisp color-graded stars)
  // =========================================================================
  const rng = createSeededRng(42077);
  const starCount = 4200;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const starSize = new Float32Array(starCount);

  const cWarm = new THREE.Color('#fff1d4');
  const cIvory = new THREE.Color('#f4eee2');
  const cIce = new THREE.Color('#a6d8ff');
  const cGold = new THREE.Color('#f5be6b');
  const tmpCol = new THREE.Color();

  for (let i = 0; i < starCount; i++) {
    const u = rng() * 2 - 1;
    const phi = rng() * Math.PI * 2;
    const sinT = Math.sqrt(Math.max(0, 1 - u * u));
    const r = 175 + rng() * 145;

    starPos[i * 3] = r * sinT * Math.cos(phi);
    starPos[i * 3 + 1] = r * u;
    starPos[i * 3 + 2] = r * sinT * Math.sin(phi);

    const pick = rng();
    if (pick < 0.45) tmpCol.copy(cIvory);
    else if (pick < 0.72) tmpCol.copy(cWarm);
    else if (pick < 0.90) tmpCol.copy(cIce);
    else tmpCol.copy(cGold);

    const lum = 0.42 + Math.pow(rng(), 2.2) * 0.95;
    starCol[i * 3] = tmpCol.r * lum;
    starCol[i * 3 + 1] = tmpCol.g * lum;
    starCol[i * 3 + 2] = tmpCol.b * lum;

    starSize[i] = 1.0 + Math.pow(rng(), 3.2) * 3.4;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));

  const starUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };

  const starMat = new THREE.ShaderMaterial({
    uniforms: starUniforms,
    vertexShader: /* glsl */ `
      attribute float aSize;
      varying vec3 vColor;
      varying float vTwinkle;
      uniform float uTime;
      uniform float uPixelRatio;
      void main() {
        vColor = color;
        float phase = dot(position.xyz, vec3(0.13, 0.27, 0.19));
        vTwinkle = 0.84 + 0.16 * sin(uTime * 1.4 + phase);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio * (185.0 / max(1.0, -mv.z)), 1.0, 5.2);
        gl_Position = projectionMatrix * mv;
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
        float core = smoothstep(0.5, 0.05, d);
        gl_FragColor = vec4(vColor * vTwinkle * core, core);
      }
    `,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.renderOrder = -12;
  group.add(starPoints);

  // =========================================================================
  // Relativistic Starlight Streak Parallax (for Blueshift Mood & Slingshot!)
  // =========================================================================
  const streakCount = 420;
  const streakPos = new Float32Array(streakCount * 2 * 3);
  const streakSeed = new Float32Array(streakCount * 2);
  const streakEndFlag = new Float32Array(streakCount * 2);
  const streakBasePositions: THREE.Vector3[] = [];

  for (let i = 0; i < streakCount; i++) {
    const angle = rng() * Math.PI * 2;
    const rad = 16 + rng() * 68;
    const zPos = (rng() - 0.5) * 145;
    const bx = Math.cos(angle) * rad;
    const by = Math.sin(angle) * rad * 0.65;
    streakBasePositions.push(new THREE.Vector3(bx, by, zPos));

    const s = rng();
    for (let k = 0; k < 2; k++) {
      const idx = (i * 2 + k) * 3;
      streakPos[idx] = bx;
      streakPos[idx + 1] = by;
      streakPos[idx + 2] = zPos;
      streakSeed[i * 2 + k] = s;
      streakEndFlag[i * 2 + k] = k; // 0 = head, 1 = tail
    }
  }

  const streakGeo = new THREE.BufferGeometry();
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
  streakGeo.setAttribute('aSeed', new THREE.BufferAttribute(streakSeed, 1));
  streakGeo.setAttribute('aEnd', new THREE.BufferAttribute(streakEndFlag, 1));

  const streakUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
    uColor: { value: new THREE.Color('#8cd4ff') },
  };

  const streakMat = new THREE.ShaderMaterial({
    uniforms: streakUniforms,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aEnd;
      varying float vFade;
      uniform float uTime;
      uniform float uIntensity;
      void main() {
        vec3 p = position;
        // High-speed streaming parallel to orbital slingshot vector
        float speed = 34.0 + aSeed * 42.0;
        float span = 145.0;
        float travel = mod(p.z + uTime * speed + 72.5, span) - 72.5;
        float streakLen = (2.8 + aSeed * 6.5) * (0.4 + uIntensity * 1.45);
        p.z = travel - aEnd * streakLen;
        p.x += aEnd * streakLen * 0.24;
        p.y -= aEnd * streakLen * 0.08;

        float edgeFade = smoothstep(-72.5, -52.0, travel) * (1.0 - smoothstep(48.0, 72.5, travel));
        vFade = (1.0 - aEnd * 0.92) * edgeFade * uIntensity;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vFade;
      uniform vec3 uColor;
      void main() {
        if (vFade < 0.01) discard;
        gl_FragColor = vec4(uColor * (1.15 * vFade), vFade * 0.85);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const streakLines = new THREE.LineSegments(streakGeo, streakMat);
  streakLines.frustumCulled = false;
  streakLines.renderOrder = -4;
  group.add(streakLines);

  // Subtle distant golden/sapphire cosmic nebula haze sprites behind the scene
  const hazeSprites: THREE.Sprite[] = [];
  const hazeData: Array<{ pos: [number, number, number]; scale: number; tint: string }> = [
    { pos: [-78, 22, -135], scale: 115, tint: '#3d2511' },
    { pos: [62, -18, -140], scale: 120, tint: '#142338' },
    { pos: [-10, 36, -150], scale: 105, tint: '#2e1d10' },
  ];
  for (const h of hazeData) {
    const mat = new THREE.SpriteMaterial({
      map: softGlowTex,
      color: new THREE.Color(h.tint),
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(...h.pos);
    sp.scale.set(h.scale, h.scale * 0.55, 1);
    sp.renderOrder = -11;
    group.add(sp);
    hazeSprites.push(sp);
  }

  const goldStreakColor = new THREE.Color('#ffd082');
  const blueStreakColor = new THREE.Color('#80d4ff');

  return {
    group,
    bhCenterWorld,
    bhAnchorTopWorld,
    update(simTime, moodWeights, slingshotIntensity, _cameraPos) {
      bhUniforms.uTime.value = simTime;
      bhUniforms.uMoodWeights.value.set(
        moodWeights.gold,
        moodWeights.blueshift,
        moodWeights.night
      );
      bhUniforms.uSlingshot.value = slingshotIntensity;

      starUniforms.uTime.value = simTime;

      const streakAmt = Math.min(1.0, moodWeights.blueshift * 0.78 + slingshotIntensity * 0.95);
      streakUniforms.uTime.value = simTime;
      streakUniforms.uIntensity.value = streakAmt;
      streakUniforms.uColor.value
        .copy(goldStreakColor)
        .lerp(blueStreakColor, Math.min(1.0, moodWeights.blueshift * 0.95 + 0.25));
      streakLines.visible = streakAmt > 0.015;

      // Keep subtle nebula sprites harmonized with cosmic mood
      for (let i = 0; i < hazeSprites.length; i++) {
        const m = hazeSprites[i].material as THREE.SpriteMaterial;
        m.opacity = 0.24 + moodWeights.blueshift * 0.08;
      }
    },
    dispose() {
      bhGeo.dispose();
      bhMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      streakGeo.dispose();
      streakMat.dispose();
      for (const sp of hazeSprites) {
        (sp.material as THREE.Material).dispose();
      }
    },
  };
}
