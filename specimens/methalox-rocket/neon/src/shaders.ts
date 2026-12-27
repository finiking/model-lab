import * as THREE from 'three';

export interface PlumeUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uThrottle: THREE.IUniform<number>;
  uThermal: THREE.IUniform<number>;
  uIntensity: THREE.IUniform<number>;
}

const PLUME_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uThrottle;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float vAxial;

  void main() {
    vUv = uv;
    // uv.y = 1.0 at nozzle exit (top), 0.0 at bottom tip -> vAxial = 0 at exit, 1 at tail
    float axial = clamp(1.0 - uv.y, 0.0, 1.0);
    vAxial = axial;

    // 6 standing Prandtl-Meyer expansion/compression cells gently pinch the supersonic boundary
    float cellPhase = axial * 6.0 * 6.2831853;
    float pinch = 1.0 + 0.08 * sin(cellPhase - 0.6) * (1.0 - axial * 0.4);
    float flutter = 1.0 + 0.018 * sin(axial * 30.0 - uTime * 34.0) * axial * uThrottle;

    vec3 pos = position;
    pos.x *= pinch * flutter;
    pos.z *= pinch * flutter;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);

    gl_Position = projectionMatrix * mvPos;
  }
`;

const PLUME_CORE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uThrottle;
  uniform float uThermal;
  uniform float uIntensity;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float vAxial;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    float throttle = clamp(uThrottle, 0.0, 1.25);
    if (throttle < 0.01) discard;

    float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
    float centerCore = pow(max(ndotv, 1e-5), 1.9);
    float outerSheath = pow(max(ndotv, 1e-5), 0.9);

    // 6 crisp standing Mach cells with dark expansion zones between each diamond
    float cellCoord = vAxial * 6.0;
    float cellFrac = fract(cellCoord);
    float cellIdx = floor(cellCoord);
    // Keep top cells balanced and lower cells crisp so all 6 read vividly!
    float cellAtten = mix(0.78, 0.96, smoothstep(0.0, 1.5, cellIdx)) * exp(-cellIdx * 0.13);

    // Sharp V-chevron oblique shock lines forming true supersonic diamond lattice
    float radialFactor = 1.0 - centerCore;
    float chevronA = abs(cellFrac - (0.28 + 0.24 * radialFactor));
    float chevronB = abs(cellFrac - (0.68 - 0.24 * radialFactor));
    float obliqueDiamond = (
      exp(-pow(max(chevronA * 12.0, 1e-5), 1.8)) +
      exp(-pow(max(chevronB * 12.0, 1e-5), 1.8))
    ) * cellAtten;

    // Concentrated bright Mach cusp node at the diamond apex (cellFrac ~ 0.48)
    float distToApex = abs(cellFrac - 0.48);
    float apexNode = exp(-pow(max(distToApex * 8.5, 1e-5), 1.9)) * pow(max(centerCore, 1e-5), 1.4) * cellAtten;

    // Supersonic laminar flow streaks
    float flowNoise = noise(vec2(vUv.x * 16.0, vAxial * 18.0 - uTime * 24.0));
    float streak = 0.86 + 0.14 * flowNoise;

    float topFade = smoothstep(0.0, 0.04, vAxial);
    float tailFade = smoothstep(1.0, 0.72, vAxial);
    float envelope = topFade * tailFade;

    // Vivid Saturated Methalox Blue-Violet Palette (strictly avoiding white clipping!)
    vec3 deepIndigo = vec3(0.14, 0.10, 0.68);
    vec3 electricViolet = vec3(0.32, 0.36, 0.96);
    vec3 machSapphire = vec3(0.58, 0.76, 1.00);

    // Thermal Inspection False-Color Palette (deep plum -> crisp crimson-orange -> amber gold)
    vec3 thermEdge = vec3(0.24, 0.04, 0.36);
    vec3 thermMid = vec3(0.86, 0.26, 0.06);
    vec3 thermHot = vec3(0.98, 0.72, 0.22);

    vec3 cEdge = mix(deepIndigo, thermEdge, uThermal);
    vec3 cMid = mix(electricViolet, thermMid, uThermal);
    vec3 cHot = mix(machSapphire, thermHot, uThermal);

    // Low-opacity dark-violet shear body + high-contrast diamond shock lattice
    float baseJet = outerSheath * 0.22 * streak;
    vec3 col = cEdge * baseJet
             + cMid * (obliqueDiamond * 0.46 + centerCore * 0.14)
             + cHot * (apexNode * 0.66);

    col = col * uIntensity * min(throttle, 1.12);
    // Soft saturation shoulder keeping peak channel strictly < 0.88 (ZERO whiteout!)
    col = col / (vec3(1.0) + col * 0.45);

    float alpha = clamp((baseJet * 0.55 + obliqueDiamond * 0.58 + apexNode * 0.76) * envelope * min(throttle, 1.0), 0.0, 0.82);
    if (alpha < 0.004) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

const PLUME_SHEATH_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uThrottle;
  uniform float uThermal;
  uniform float uIntensity;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float vAxial;

  void main() {
    float throttle = clamp(uThrottle, 0.0, 1.25);
    if (throttle < 0.01) discard;

    float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
    float rim = pow(max(ndotv, 1e-5), 1.55);

    float pulse = 0.92 + 0.08 * sin(vAxial * 22.0 - uTime * 28.0);
    float topFade = smoothstep(0.0, 0.08, vAxial);
    float tailFade = smoothstep(1.0, 0.48, vAxial);

    vec3 methaloxSheath = mix(vec3(0.16, 0.18, 0.78), vec3(0.38, 0.22, 0.88), vAxial);
    vec3 thermalSheath = mix(vec3(0.58, 0.12, 0.06), vec3(0.24, 0.03, 0.32), vAxial);
    vec3 col = mix(methaloxSheath, thermalSheath, uThermal) * uIntensity * 0.34 * pulse;

    float alpha = clamp(rim * topFade * tailFade * 0.24 * min(throttle, 1.0), 0.0, 0.32);
    if (alpha < 0.003) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

const MACH_RING_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const MACH_RING_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uThrottle;
  uniform float uThermal;
  uniform float uRingIndex;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float throttle = clamp(uThrottle, 0.0, 1.25);
    if (throttle < 0.01) discard;

    float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
    // Razor-crisp diamond facet shading: luminous pointed Mach cone with vivid sapphire-violet rim
    float waist = 1.0 - abs(vUv.y * 2.0 - 1.0);
    float crispBand = pow(max(waist, 1e-5), 1.65);
    float coreTip = pow(max(waist, 1e-5), 4.2) * pow(max(ndotv, 1e-5), 1.2);
    float edgeHighlight = pow(max(1.0 - ndotv, 1e-5), 1.6) * 0.45 + pow(max(ndotv, 1e-5), 1.35) * 0.55;

    // Gentle attenuation across the 6 diamonds; top two diamonds slightly tamed so ZERO whiteout!
    float topBalance = mix(0.66, 0.96, smoothstep(0.0, 2.0, uRingIndex));
    float atten = topBalance * exp(-uRingIndex * 0.13);
    float flicker = 0.94 + 0.06 * sin(uTime * 34.0 - uRingIndex * 2.1);

    vec3 methaloxBody = vec3(0.30, 0.38, 0.96);
    vec3 methaloxTip = vec3(0.72, 0.86, 1.00);
    vec3 thermBody = vec3(0.88, 0.30, 0.08);
    vec3 thermTip = vec3(0.98, 0.78, 0.28);

    vec3 cBody = mix(methaloxBody, thermBody, uThermal);
    vec3 cTip = mix(methaloxTip, thermTip, uThermal);

    vec3 col = (cBody * crispBand * edgeHighlight * 0.72 + cTip * coreTip * 0.58) * atten * flicker;
    // Soft shoulder clamping
    col = col / (vec3(1.0) + col * 0.35);

    float alpha = clamp((crispBand * edgeHighlight * 0.62 + coreTip * 0.48) * atten * min(throttle, 1.0), 0.0, 0.76);
    if (alpha < 0.005) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

const CHAMBER_FLAME_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const CHAMBER_FLAME_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uThrottle;
  uniform float uThermal;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float throttle = clamp(uThrottle, 0.0, 1.25);
    if (throttle < 0.01) discard;

    float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
    float core = pow(max(ndotv, 1e-5), 1.55);

    // vUv.y = 1 near injector plate, 0 near throat exit
    float swirl = 0.88 + 0.12 * sin(vUv.y * 22.0 + uTime * 26.0 + vUv.x * 12.566);
    float throatHot = smoothstep(0.82, 0.12, vUv.y);

    // Rich translucent amber-violet combustion plasma inside cutaway chamber (never washes out copper!)
    vec3 fireCol = mix(vec3(0.76, 0.34, 0.14), vec3(0.38, 0.42, 0.94), throatHot);
    vec3 thermCol = mix(vec3(0.84, 0.24, 0.05), vec3(0.95, 0.66, 0.18), throatHot);
    vec3 col = mix(fireCol, thermCol, uThermal) * swirl * 0.56;

    float edgeFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
    float alpha = clamp(core * edgeFade * 0.52 * min(throttle, 1.0), 0.0, 0.58);
    if (alpha < 0.005) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

export function createPlumeCoreMaterial(sharedUniforms: PlumeUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    vertexShader: PLUME_VERTEX,
    fragmentShader: PLUME_CORE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function createPlumeSheathMaterial(sharedUniforms: PlumeUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    vertexShader: PLUME_VERTEX,
    fragmentShader: PLUME_SHEATH_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function createMachRingMaterial(
  sharedUniforms: PlumeUniforms,
  ringIndex: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uThrottle: sharedUniforms.uThrottle,
      uThermal: sharedUniforms.uThermal,
      uRingIndex: { value: ringIndex },
    },
    vertexShader: MACH_RING_VERTEX,
    fragmentShader: MACH_RING_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function createChamberFlameMaterial(sharedUniforms: PlumeUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uThrottle: sharedUniforms.uThrottle,
      uThermal: sharedUniforms.uThermal,
    },
    vertexShader: CHAMBER_FLAME_VERTEX,
    fragmentShader: CHAMBER_FLAME_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
