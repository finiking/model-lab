import * as THREE from 'three';
import { mulberry32 } from './noise';
import { SharedUniforms } from './types';

export interface WildlifeSystem {
  group: THREE.Group;
  flyerCount: number;
  sporeCount: number;
  update: (time: number) => void;
}

/**
 * Builds a sleek, sculpted 4-winged Pandora mountain flyer (Ikran/Banshee-inspired)
 * facing +Z, with wings extending along ±X and custom `aWingFlex` attribute for fluid curved wingbeats!
 */
function buildWingedFlyerGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const wingFlex: number[] = []; // (flexAmp, phaseLag, isBioTip)

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    ca: [number, number, number],
    cb: [number, number, number],
    cc: [number, number, number],
    fa: [number, number, number],
    fb: [number, number, number],
    fc: [number, number, number]
  ) => {
    positions.push(...a, ...b, ...c);
    colors.push(...ca, ...cb, ...cc);
    wingFlex.push(...fa, ...fb, ...fc);
  };

  const tealDark: [number, number, number] = [0.09, 0.36, 0.48];
  const tealMid: [number, number, number] = [0.16, 0.56, 0.68];
  const goldAccent: [number, number, number] = [0.92, 0.68, 0.28];
  const azureTip: [number, number, number] = [0.34, 0.82, 1.0];
  const violetBand: [number, number, number] = [0.58, 0.38, 0.88];

  // Sleek tapered fuselage, arched head crest & neck (facing +Z)
  // Top ridge & bottom keel
  const nose: [number, number, number] = [0, 0.14, 1.65];
  const crest: [number, number, number] = [0, 0.44, 1.05];
  const chest: [number, number, number] = [0, -0.18, 0.72];
  const back: [number, number, number] = [0, 0.22, 0.05];
  const hip: [number, number, number] = [0, 0.04, -0.85];
  const bodyL: [number, number, number] = [-0.24, 0.02, 0.22];
  const bodyR: [number, number, number] = [0.24, 0.02, 0.22];
  const tailEnd: [number, number, number] = [0, -0.02, -2.55];
  const tailFanL: [number, number, number] = [-0.34, 0.05, -2.85];
  const tailFanR: [number, number, number] = [0.34, 0.05, -2.85];

  const zeroFlex: [number, number, number] = [0, 0, 0];
  const tailFlex: [number, number, number] = [0.22, 2.2, 0.45];

  // Head & torso left/right
  pushTri(nose, crest, bodyL, goldAccent, azureTip, tealDark, zeroFlex, zeroFlex, zeroFlex);
  pushTri(nose, bodyR, crest, goldAccent, tealDark, azureTip, zeroFlex, zeroFlex, zeroFlex);
  pushTri(nose, bodyL, chest, goldAccent, tealDark, tealMid, zeroFlex, zeroFlex, zeroFlex);
  pushTri(nose, chest, bodyR, goldAccent, tealMid, tealDark, zeroFlex, zeroFlex, zeroFlex);

  pushTri(crest, back, bodyL, azureTip, tealMid, tealDark, zeroFlex, zeroFlex, zeroFlex);
  pushTri(crest, bodyR, back, azureTip, tealDark, tealMid, zeroFlex, zeroFlex, zeroFlex);
  pushTri(back, hip, bodyL, tealMid, tealDark, tealDark, zeroFlex, zeroFlex, zeroFlex);
  pushTri(back, bodyR, hip, tealMid, tealDark, tealDark, zeroFlex, zeroFlex, zeroFlex);
  pushTri(chest, bodyL, hip, tealMid, tealDark, tealDark, zeroFlex, zeroFlex, zeroFlex);
  pushTri(chest, hip, bodyR, tealMid, tealDark, tealDark, zeroFlex, zeroFlex, zeroFlex);

  // Twin graceful tail ribbon vanes
  pushTri(hip, tailEnd, tailFanL, tealDark, violetBand, azureTip, zeroFlex, tailFlex, tailFlex);
  pushTri(hip, tailFanR, tailEnd, tealDark, azureTip, violetBand, zeroFlex, tailFlex, tailFlex);

  // Build symmetrical left & right swept forewings + hindwings
  for (const side of [-1, 1]) {
    const flip = side < 0;
    const addWingTri = (
      p1: [number, number, number],
      p2: [number, number, number],
      p3: [number, number, number],
      c1: [number, number, number],
      c2: [number, number, number],
      c3: [number, number, number],
      f1: [number, number, number],
      f2: [number, number, number],
      f3: [number, number, number]
    ) => {
      if (flip) {
        pushTri(p1, p3, p2, c1, c3, c2, f1, f3, f2);
      } else {
        pushTri(p1, p2, p3, c1, c2, c3, f1, f2, f3);
      }
    };

    // Forewing (segmented into inner shoulder -> mid elbow -> swept outer wingtip for curved flex!)
    const rootLead: [number, number, number] = [side * 0.22, 0.08, 0.56];
    const rootTrail: [number, number, number] = [side * 0.2, 0.04, -0.34];
    const midLead: [number, number, number] = [side * 1.45, 0.24, 0.72];
    const midTrail: [number, number, number] = [side * 1.32, 0.08, -0.42];
    const outerLead: [number, number, number] = [side * 2.85, 0.12, 0.22];
    const outerTrail: [number, number, number] = [side * 2.45, -0.02, -0.58];
    const tipPeak: [number, number, number] = [side * 3.55, -0.04, -0.45];

    const fRoot: [number, number, number] = [0.04, 0.0, 0.0];
    const fMidL: [number, number, number] = [0.42, 0.35, 0.25];
    const fMidT: [number, number, number] = [0.45, 0.65, 0.3];
    const fOutL: [number, number, number] = [0.95, 0.78, 0.65];
    const fOutT: [number, number, number] = [0.98, 1.05, 0.75];
    const fTip: [number, number, number] = [1.28, 1.25, 1.0];

    addWingTri(rootLead, midLead, rootTrail, tealMid, tealMid, tealDark, fRoot, fMidL, fRoot);
    addWingTri(midLead, midTrail, rootTrail, tealMid, goldAccent, tealDark, fMidL, fMidT, fRoot);
    addWingTri(midLead, outerLead, midTrail, tealMid, violetBand, goldAccent, fMidL, fOutL, fMidT);
    addWingTri(outerLead, outerTrail, midTrail, violetBand, azureTip, goldAccent, fOutL, fOutT, fMidT);
    addWingTri(outerLead, tipPeak, outerTrail, violetBand, azureTip, azureTip, fOutL, fTip, fOutT);

    // Smaller aerodynamic aft hindwings
    const hRootL: [number, number, number] = [side * 0.16, 0.02, -0.45];
    const hRootT: [number, number, number] = [side * 0.12, 0.0, -1.08];
    const hTip: [number, number, number] = [side * 1.48, -0.04, -1.28];
    const fhTip: [number, number, number] = [0.58, 1.45, 0.85];
    addWingTri(hRootL, hTip, hRootT, tealDark, azureTip, violetBand, fRoot, fhTip, fRoot);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aWingFlex', new THREE.Float32BufferAttribute(wingFlex, 3));
  geo.computeVertexNormals();
  return geo;
}

const FLYER_VERT = /* glsl */ `
  attribute vec3 aWingFlex; // x = flexAmp, y = phaseLag, z = biolumeTip
  attribute vec4 aFlyerParams; // x = flapSpeed, y = flapPhase, z = glideOffset, w = scale

  uniform float uTime;

  varying vec3 vColor;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying float vBioTip;

  void main() {
    vColor = color;
    vBioTip = aWingFlex.z;

    vec3 pos = position;

    // Realistic rhythmic soaring: 3-4 energetic wingbeats alternating with graceful outstretched gliding!
    float glideCycle = sin(uTime * 0.52 + aFlyerParams.z);
    float beatEnergy = 0.24 + 0.76 * smoothstep(-0.25, 0.65, glideCycle);
    float flapPhase = uTime * aFlyerParams.x + aFlyerParams.y - aWingFlex.y;
    float flap = sin(flapPhase) * beatEnergy;

    // Curved dihedral wing stroke + subtle forward-aft feathering
    float flexY = flap * aWingFlex.x * 1.18 + (1.0 - beatEnergy) * 0.22 * aWingFlex.x;
    pos.y += flexY;
    pos.x *= 1.0 - abs(flap) * aWingFlex.x * 0.09;

    vec4 mvPos = vec4(pos, 1.0);
    #ifdef USE_INSTANCING
      mvPos = instanceMatrix * mvPos;
      mat3 instNormalMat = mat3(instanceMatrix);
      vNormalW = normalize(mat3(modelMatrix) * (instNormalMat * normal));
    #else
      vNormalW = normalize(mat3(modelMatrix) * normal);
    #endif

    vec4 wp = modelMatrix * mvPos;
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FLYER_FRAG = /* glsl */ `
  precision highp float;

  varying vec3 vColor;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying float vBioTip;

  uniform float uNightMix;
  uniform float uSunsetMix;
  uniform float uBiolumeIntensity;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uFogColor;
  uniform vec3 uPulseOrigin;
  uniform float uPulseRadius;
  uniform float uPulseStrength;
  uniform float uPulseWidth;

  void main() {
    vec3 N = normalize(vNormalW);
    if (!gl_FrontFacing) N = -N;
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPos);

    float ndl = max(dot(N, L), 0.0);
    float backLit = pow(max(dot(-V, L), 0.0), 2.5);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.2);

    float dayWeight = clamp(1.0 - uNightMix - uSunsetMix, 0.0, 1.0);
    vec3 amb = vec3(0.32, 0.44, 0.50) * dayWeight
             + vec3(0.10, 0.22, 0.36) * uNightMix
             + vec3(0.42, 0.22, 0.24) * uSunsetMix;

    vec3 col = vColor * (amb + uSunColor * (ndl * 0.92 + backLit * 0.38));
    col += uSunColor * fresnel * 0.28;

    // Iridescent Pandora bioluminescent wingtip patterns glowing in Night & Pulse Wave!
    float pDist = length(vWorldPos - uPulseOrigin);
    float pBand = exp(-pow((pDist - uPulseRadius) / max(uPulseWidth, 1.0), 2.0)) * uPulseStrength;
    vec3 bioCol = mix(vec3(0.32, 0.84, 1.08), vec3(0.76, 0.48, 1.08), 0.35);
    col += bioCol * vBioTip * (uBiolumeIntensity * 1.45 + pBand * 2.4);

    float dist = length(cameraPosition - vWorldPos);
    col = mix(col, uFogColor, smoothstep(105.0, 380.0, dist) * 0.55);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const SPORE_VERT = /* glsl */ `
  attribute vec4 aSporeSeed; // x = radius, y = angle, z = heightBase, w = size
  attribute vec3 aSporeMotion; // x = riseSpeed, y = swirlSpeed, z = hueShift

  uniform float uTime;
  uniform float uNightMix;
  uniform float uSunsetMix;
  uniform float uPixelRatio;
  uniform vec3 uPulseOrigin;
  uniform float uPulseRadius;
  uniform float uPulseStrength;
  uniform float uPulseWidth;

  varying float vHue;
  varying float vTwinkle;
  varying float vPulseBoost;
  varying float vFade;

  void main() {
    float r = aSporeSeed.x;
    float ang = aSporeSeed.y + uTime * aSporeMotion.y;
    float riseSpan = 96.0;
    float y = mod(aSporeSeed.z + uTime * aSporeMotion.x + 28.0, riseSpan) - 24.0;

    // Helical gentle air-current drift around floating mountains
    vec3 pos = vec3(
      cos(ang) * r + sin(uTime * 0.42 + aSporeSeed.y * 3.0) * 3.8,
      y + sin(uTime * 0.85 + aSporeSeed.y * 5.0) * 1.4,
      sin(ang) * r * 0.84 + cos(uTime * 0.38 + aSporeSeed.y * 2.7) * 3.8 - 10.0
    );

    float pDist = length(pos - uPulseOrigin);
    float pBand = exp(-pow((pDist - uPulseRadius) / max(uPulseWidth * 1.25, 1.0), 2.0)) * uPulseStrength;
    pos.y += pBand * 3.2;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float depth = max(8.0, -mvPos.z);
    // Larger, dreamier luminous spirit-seeds at night & during Pulse Wave
    float moodSize = mix(0.72, 1.38, uNightMix) + pBand * 0.85;
    gl_PointSize = clamp((aSporeSeed.w * moodSize * 210.0 * uPixelRatio) / depth, 2.0, 28.0);

    vHue = aSporeMotion.z;
    vTwinkle = 0.62 + 0.38 * sin(uTime * 2.6 + aSporeSeed.y * 19.0);
    vPulseBoost = pBand;
    // Smooth fade at top & bottom of vertical loop
    float loopFrac = (y + 24.0) / riseSpan;
    vFade = sin(clamp(loopFrac, 0.0, 1.0) * 3.14159265) * smoothstep(5.0, 18.0, depth);
  }
`;

const SPORE_FRAG = /* glsl */ `
  precision highp float;

  varying float vHue;
  varying float vTwinkle;
  varying float vPulseBoost;
  varying float vFade;

  uniform float uNightMix;
  uniform float uSunsetMix;

  void main() {
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    float d = length(uv);
    if (d > 1.0) discard;

    // Delicate glowing jellyfish/woodsprite dandelion halo: bright core + radial gossamer filaments
    float ang = atan(uv.y, uv.x);
    float filaments = 0.78 + 0.22 * sin(ang * 7.0 + vHue * 6.283);
    float core = exp(-d * d * 11.0);
    float halo = exp(-d * 3.1) * filaments;
    float shape = core * 1.25 + halo * 0.65;

    float dayWeight = clamp(1.0 - uNightMix - uSunsetMix, 0.0, 1.0);

    // Morning: sunlit warm golden-ivory pollen motes
    vec3 mCol = mix(vec3(1.0, 0.94, 0.78), vec3(0.86, 0.98, 1.0), vHue * 0.45);
    // Night: luminous Pandora sapphire (#4ec6ff), violet-orchid (#b07cff), & radiant pearl cores!
    vec3 nCol = mix(vec3(0.32, 0.82, 1.15), vec3(0.74, 0.50, 1.15), vHue);
    nCol = mix(nCol, vec3(0.96, 0.98, 1.15), core * 0.72);
    // Sunset: glowing molten amber & rose-gold embers/spores
    vec3 sCol = mix(vec3(1.0, 0.76, 0.44), vec3(1.0, 0.54, 0.68), vHue * 0.5);

    vec3 col = mCol * dayWeight + nCol * uNightMix + sCol * uSunsetMix;
    col += mix(vec3(0.36, 0.86, 1.18), vec3(0.78, 0.52, 1.18), vHue) * vPulseBoost * 1.4;

    float baseVis = 0.46 * dayWeight + 0.98 * uNightMix + 0.58 * uSunsetMix;
    float alpha = clamp(shape * vTwinkle * vFade * (baseVis + vPulseBoost * 0.85), 0.0, 0.96);
    gl_FragColor = vec4(col, alpha);
  }
`;

interface FlyerTrack {
  curve: THREE.CatmullRomCurve3;
  offsetT: number;
  speed: number;
  scale: number;
  lateralOffset: THREE.Vector3;
}

export function createWildlifeSystem(shared: SharedUniforms): WildlifeSystem {
  const group = new THREE.Group();
  group.name = 'PandoraWildlife';

  // === 1. 30 ARTICULATED WINGED MOUNTAIN FLYERS ===
  // 3 graceful fluid 3D figure-eight & stone-arch-threading flight highways
  const archFlockCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 18, -32), // approach from behind arch
      new THREE.Vector3(0.5, 19.5, 0), // glide cleanly right THROUGH Hero Stone Arch!
      new THREE.Vector3(10, 17, 28), // sweep past eastern waterfall spray
      new THREE.Vector3(36, 20, 34), // wide banking turn across eastern chasm
      new THREE.Vector3(46, 28, -4), // climb past eastern catch terrace
      new THREE.Vector3(24, 34, -44), // soar above rear mist valley
      new THREE.Vector3(-24, 24, -42), // figure-eight crossover behind arch
      new THREE.Vector3(-34, 18, 12), // bank around western overhang citadel
      new THREE.Vector3(-18, 16, 36), // dive gently toward front-left foreground
      new THREE.Vector3(-6, 17.5, 14), // line up back toward arch
    ],
    true,
    'centripetal'
  );

  const valleyFlockCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-42, 6, 24),
      new THREE.Vector3(-12, 3, 48),
      new THREE.Vector3(28, 7, 46),
      new THREE.Vector3(56, 12, 16),
      new THREE.Vector3(36, 16, -26),
      new THREE.Vector3(-8, 12, -48),
      new THREE.Vector3(-48, 14, -26),
      new THREE.Vector3(-56, 10, 4),
    ],
    true,
    'centripetal'
  );

  const summitFlockCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-48, 48, 18),
      new THREE.Vector3(-12, 54, 28),
      new THREE.Vector3(38, 50, 8),
      new THREE.Vector3(58, 46, -42),
      new THREE.Vector3(14, 56, -72),
      new THREE.Vector3(-46, 52, -56),
      new THREE.Vector3(-72, 46, -16),
    ],
    true,
    'centripetal'
  );

  const curves = [archFlockCurve, valleyFlockCurve, summitFlockCurve];
  const countsPerCurve = [12, 10, 8]; // 30 winged flyers total
  const flyerCount = countsPerCurve.reduce((a, b) => a + b, 0);

  const rng = mulberry32(73319);
  const tracks: FlyerTrack[] = [];
  const flyerParams = new Float32Array(flyerCount * 4);

  let fi = 0;
  curves.forEach((curve, cIdx) => {
    const count = countsPerCurve[cIdx];
    for (let k = 0; k < count; k++) {
      // Cluster loosely in fluid flocks with organic spacing
      const clusterBase = (k / count) + (rng() - 0.5) * 0.04;
      const spreadR = cIdx === 0 ? 3.2 : 6.0;
      tracks.push({
        curve,
        offsetT: (clusterBase + 1) % 1,
        speed: (cIdx === 0 ? 0.032 : cIdx === 1 ? 0.027 : 0.024) * (0.94 + rng() * 0.12),
        scale: (cIdx === 0 ? 1.15 : 1.05) * (0.85 + rng() * 0.36),
        lateralOffset: new THREE.Vector3(
          (rng() - 0.5) * spreadR * 2,
          (rng() - 0.5) * (cIdx === 0 ? 2.4 : 4.2),
          (rng() - 0.5) * spreadR * 1.4
        ),
      });

      flyerParams[fi * 4] = 5.4 + rng() * 1.8; // flap speed
      flyerParams[fi * 4 + 1] = rng() * Math.PI * 2; // flap phase
      flyerParams[fi * 4 + 2] = rng() * Math.PI * 2; // glide/flap rhythm phase
      flyerParams[fi * 4 + 3] = tracks[fi].scale;
      fi++;
    }
  });

  const flyerGeo = buildWingedFlyerGeometry();
  flyerGeo.setAttribute('aFlyerParams', new THREE.InstancedBufferAttribute(flyerParams, 4));

  const flyerMat = new THREE.ShaderMaterial({
    vertexShader: FLYER_VERT,
    fragmentShader: FLYER_FRAG,
    side: THREE.DoubleSide,
    vertexColors: true,
    fog: false,
    uniforms: {
      uTime: shared.uTime,
      uNightMix: shared.uNightMix,
      uSunsetMix: shared.uSunsetMix,
      uBiolumeIntensity: shared.uBiolumeIntensity,
      uSunDir: shared.uSunDir,
      uSunColor: shared.uSunColor,
      uFogColor: shared.uFogColor,
      uPulseOrigin: shared.uPulseOrigin,
      uPulseRadius: shared.uPulseRadius,
      uPulseStrength: shared.uPulseStrength,
      uPulseWidth: shared.uPulseWidth,
    },
  });

  const flyerInst = new THREE.InstancedMesh(flyerGeo, flyerMat, flyerCount);
  flyerInst.name = 'WingedMountainFlock';
  flyerInst.frustumCulled = false;
  group.add(flyerInst);

  // === 2. 920 DRIFTING BIOLUMINESCENT SPIRIT-SEED SPORES ===
  const sporeCount = 920;
  const sporePos = new Float32Array(sporeCount * 3);
  const sporeSeed = new Float32Array(sporeCount * 4);
  const sporeMotion = new Float32Array(sporeCount * 3);

  for (let i = 0; i < sporeCount; i++) {
    // Concentrate lush halo near hero archipelago while filling mid/far valley too
    const isHeroHalo = i < 520;
    const rad = isHeroHalo ? 6 + Math.pow(rng(), 0.72) * 76 : 40 + rng() * 135;
    const ang = rng() * Math.PI * 2;
    const yBase = rng() * 96;
    const size = (isHeroHalo ? 1.0 : 1.25) * (0.7 + rng() * 1.45);

    sporePos[i * 3] = 0;
    sporePos[i * 3 + 1] = 0;
    sporePos[i * 3 + 2] = 0;

    sporeSeed[i * 4] = rad;
    sporeSeed[i * 4 + 1] = ang;
    sporeSeed[i * 4 + 2] = yBase;
    sporeSeed[i * 4 + 3] = size;

    sporeMotion[i * 3] = 1.05 + rng() * 1.95; // gentle buoyant rise speed
    sporeMotion[i * 3 + 1] = (rng() > 0.5 ? 1 : -1) * (0.015 + rng() * 0.032); // helical swirl
    sporeMotion[i * 3 + 2] = rng(); // sapphire <-> violet-orchid hue
  }

  const sporeGeo = new THREE.BufferGeometry();
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
  sporeGeo.setAttribute('aSporeSeed', new THREE.BufferAttribute(sporeSeed, 4));
  sporeGeo.setAttribute('aSporeMotion', new THREE.BufferAttribute(sporeMotion, 3));

  const sporeMat = new THREE.ShaderMaterial({
    vertexShader: SPORE_VERT,
    fragmentShader: SPORE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: {
      uTime: shared.uTime,
      uNightMix: shared.uNightMix,
      uSunsetMix: shared.uSunsetMix,
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uPulseOrigin: shared.uPulseOrigin,
      uPulseRadius: shared.uPulseRadius,
      uPulseStrength: shared.uPulseStrength,
      uPulseWidth: shared.uPulseWidth,
    },
  });

  const sporePoints = new THREE.Points(sporeGeo, sporeMat);
  sporePoints.name = 'SpiritSeedSpores';
  sporePoints.frustumCulled = false;
  sporePoints.renderOrder = 6;
  group.add(sporePoints);

  // Reusable math temporaries for smooth zero-allocation per-frame flock updates
  const pCur = new THREE.Vector3();
  const pNext = new THREE.Vector3();
  const pPrev = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const prevFwd = new THREE.Vector3();
  const turnCross = new THREE.Vector3();
  const upVec = new THREE.Vector3();
  const rightVec = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const rotMat = new THREE.Matrix4();
  const scaleVec = new THREE.Vector3();
  const finalMat = new THREE.Matrix4();

  const update = (time: number) => {
    const dtStep = 0.008;
    for (let i = 0; i < flyerCount; i++) {
      const tr = tracks[i];
      const t = (tr.offsetT + time * tr.speed) % 1;
      const tNext = (t + dtStep) % 1;
      const tPrev = (t - dtStep + 1) % 1;

      tr.curve.getPointAt(t, pCur);
      tr.curve.getPointAt(tNext, pNext);
      tr.curve.getPointAt(tPrev, pPrev);

      fwd.subVectors(pNext, pCur).normalize();
      prevFwd.subVectors(pCur, pPrev).normalize();

      // Compute physical aerodynamic banking roll from horizontal turn curvature
      turnCross.crossVectors(prevFwd, fwd);
      const bankAngle = Math.max(-0.78, Math.min(0.78, -turnCross.y * 14.0));

      // Apply slight undulating soaring bob
      pCur.add(tr.lateralOffset);
      pCur.y += Math.sin(time * 1.4 + i * 1.9) * 0.65;

      // Orthonormal flight frame facing +Z along velocity tangent with natural bank angle
      rightVec.crossVectors(worldUp, fwd).normalize();
      upVec.crossVectors(fwd, rightVec).normalize();

      // Roll right & up around forward vector
      const cb = Math.cos(bankAngle);
      const sb = Math.sin(bankAngle);
      const rRollX = rightVec.x * cb + upVec.x * sb;
      const rRollY = rightVec.y * cb + upVec.y * sb;
      const rRollZ = rightVec.z * cb + upVec.z * sb;
      const uRollX = -rightVec.x * sb + upVec.x * cb;
      const uRollY = -rightVec.y * sb + upVec.y * cb;
      const uRollZ = -rightVec.z * sb + upVec.z * cb;

      rightVec.set(rRollX, rRollY, rRollZ);
      upVec.set(uRollX, uRollY, uRollZ);

      rotMat.makeBasis(rightVec, upVec, fwd);
      scaleVec.setScalar(tr.scale);
      finalMat.copy(rotMat).scale(scaleVec);
      finalMat.setPosition(pCur);
      flyerInst.setMatrixAt(i, finalMat);
    }
    flyerInst.instanceMatrix.needsUpdate = true;
  };

  // Initialize flock poses at t=0 immediately
  update(0);

  return { group, flyerCount, sporeCount, update };
}
