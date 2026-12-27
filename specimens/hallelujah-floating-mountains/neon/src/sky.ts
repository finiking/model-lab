import * as THREE from 'three';
import { SharedUniforms } from './types';

export interface SkySystem {
  group: THREE.Group;
  update: (cameraPos: THREE.Vector3, time: number) => void;
}

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  precision highp float;

  varying vec3 vWorldDir;

  uniform float uTime;
  uniform float uNightMix;
  uniform float uSunsetMix;
  uniform vec3 uSunDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = rot * p * 2.05;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.35, 1.0);
    float up = clamp(dir.y, 0.0, 1.0);
    float sunCos = max(dot(dir, normalize(uSunDir)), 0.0);

    // 1) Morning tropical sky (rich cerulean-turquoise zenith -> luminous tropical aqua -> warm gold mist horizon)
    vec3 mZenith = vec3(0.055, 0.30, 0.54);
    vec3 mMid = vec3(0.22, 0.60, 0.74);
    vec3 mHorizon = vec3(0.86, 0.81, 0.68);
    vec3 mBelow = vec3(0.36, 0.54, 0.62);
    vec3 morningCol = mix(mHorizon, mMid, pow(up, 0.42));
    morningCol = mix(morningCol, mZenith, pow(up, 1.05));
    morningCol = mix(morningCol, mBelow, smoothstep(0.02, -0.28, h));
    morningCol += vec3(1.0, 0.84, 0.56) * pow(sunCos, 6.0) * 0.34;
    morningCol += vec3(1.0, 0.94, 0.80) * pow(sunCos, 96.0) * 0.62;

    // 2) Pandora bioluminescent alien night (deep obsidian-indigo + nebula + luminescent horizon mist)
    vec3 nZenith = vec3(0.012, 0.024, 0.068);
    vec3 nMid = vec3(0.032, 0.088, 0.195);
    vec3 nHorizon = vec3(0.068, 0.185, 0.315);
    vec3 nBelow = vec3(0.022, 0.055, 0.115);
    vec3 nightCol = mix(nHorizon, nMid, pow(up, 0.42));
    nightCol = mix(nightCol, nZenith, pow(up, 1.08));
    nightCol = mix(nightCol, nBelow, smoothstep(0.02, -0.26, h));
    // Soft moonlit halo
    nightCol += vec3(0.32, 0.62, 0.95) * pow(sunCos, 10.0) * 0.24;

    // 3) Sunset storm-gold sky (deep stormy violet -> crimson-rose -> molten amber-gold horizon)
    vec3 sZenith = vec3(0.095, 0.058, 0.165);
    vec3 sMid = vec3(0.49, 0.165, 0.235);
    vec3 sHorizon = vec3(0.95, 0.48, 0.22);
    vec3 sBelow = vec3(0.18, 0.10, 0.19);
    vec3 sunsetCol = mix(sHorizon, sMid, pow(up, 0.48));
    sunsetCol = mix(sunsetCol, sZenith, pow(up, 1.2));
    sunsetCol = mix(sunsetCol, sBelow, smoothstep(0.02, -0.28, h));
    sunsetCol += vec3(1.0, 0.62, 0.25) * pow(sunCos, 4.5) * 0.62;
    sunsetCol += vec3(1.0, 0.88, 0.64) * pow(sunCos, 80.0) * 0.95;

    float dayWeight = clamp(1.0 - uNightMix - uSunsetMix, 0.0, 1.0);
    vec3 col = morningCol * dayWeight + nightCol * uNightMix + sunsetCol * uSunsetMix;

    // High-altitude sunlit cirrus cloud streaks
    if (dir.y > 0.02) {
      vec2 skyUv = dir.xz / (dir.y + 0.18) * 1.15 + vec2(uTime * 0.0045, -uTime * 0.002);
      float c1 = fbm(skyUv * vec2(1.4, 2.4));
      float c2 = fbm(skyUv * vec2(3.1, 1.8) + vec2(c1 * 0.8, -c1 * 0.4));
      float cirrus = smoothstep(0.46, 0.80, c1 * 0.55 + c2 * 0.55) * smoothstep(0.02, 0.26, dir.y) * smoothstep(0.92, 0.35, dir.y);

      vec3 cMorning = mix(vec3(0.84, 0.90, 0.92), vec3(1.0, 0.93, 0.78), pow(sunCos, 2.0));
      vec3 cNight = vec3(0.14, 0.30, 0.48) * (0.55 + 0.45 * pow(sunCos, 2.0));
      vec3 cSunset = mix(vec3(0.32, 0.12, 0.22), vec3(1.0, 0.62, 0.28), pow(sunCos, 1.6));
      vec3 cCol = cMorning * dayWeight + cNight * uNightMix + cSunset * uSunsetMix;
      col = mix(col, cCol, cirrus * (0.48 * dayWeight + 0.24 * uNightMix + 0.62 * uSunsetMix));
    }

    // Crisp pinpoint circular stars & faint Pandora sapphire/violet nebula in night mode
    if (uNightMix > 0.01 && dir.y > -0.02) {
      vec2 starCoord = vec2(atan(dir.z, dir.x) * 95.0, asin(clamp(dir.y, -1.0, 1.0)) * 140.0);
      vec2 cellId = floor(starCoord);
      vec2 cellUv = fract(starCoord);
      float starRand = hash21(cellId);
      float starRand2 = hash21(cellId + vec2(17.3, 41.7));
      if (starRand > 0.955) {
        vec2 center = vec2(0.25 + 0.5 * starRand2, 0.25 + 0.5 * fract(starRand * 19.3));
        float d = length(cellUv - center);
        float radius = mix(0.065, 0.14, fract(starRand * 73.1));
        float starPoint = exp(-pow(d / radius, 2.0));
        float twinkle = 0.72 + 0.28 * sin(uTime * 2.2 + starRand * 80.0);
        vec3 starTint = mix(vec3(0.70, 0.88, 1.0), vec3(1.0, 0.90, 0.78), fract(starRand * 37.0));
        col += starTint * starPoint * twinkle * uNightMix * smoothstep(-0.02, 0.24, dir.y) * 1.05;
      }

      // Subtle diagonal cosmic nebula ribbon
      float nebBand = exp(-pow((dir.y * 0.85 - dir.x * 0.45 - 0.12) * 3.4, 2.0));
      float nebNoise = fbm(dir.xz * 3.5 + vec2(1.7, 2.9));
      vec3 nebCol = mix(vec3(0.09, 0.28, 0.58), vec3(0.36, 0.16, 0.62), nebNoise);
      col += nebCol * nebBand * nebNoise * uNightMix * 0.26;
    }

    // Crisp sun core disc (never blown out excessively)
    float sunDisc = smoothstep(0.9988, 0.9996, sunCos);
    vec3 discCol = mix(vec3(1.0, 0.95, 0.82), vec3(1.0, 0.78, 0.48), uSunsetMix);
    col += discCol * sunDisc * (1.0 - uNightMix * 0.85) * 0.95;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const PLANET_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDirW = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PLANET_FRAG = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewDirW;

  uniform sampler2D uPlanetMap;
  uniform vec3 uSunDir;
  uniform float uTime;
  uniform float uNightMix;
  uniform float uSunsetMix;

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(vViewDirW);
    vec3 L = normalize(uSunDir);

    // Subtle slow atmospheric rotation
    vec2 uv = vec2(fract(vUv.x + uTime * 0.0012), vUv.y);
    vec3 albedo = texture2D(uPlanetMap, uv).rgb;

    // Terminator crescent lighting
    float ndl = dot(N, L);
    float lit = smoothstep(-0.18, 0.58, ndl);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);

    float dayWeight = clamp(1.0 - uNightMix - uSunsetMix, 0.0, 1.0);

    // Atmospheric tint per mood
    vec3 litTint = vec3(1.02, 0.97, 0.88) * dayWeight
                 + vec3(0.62, 0.84, 1.12) * uNightMix
                 + vec3(1.12, 0.70, 0.48) * uSunsetMix;

    vec3 rimCol = vec3(0.55, 0.86, 0.96) * dayWeight
                + vec3(0.32, 0.76, 1.0) * uNightMix
                + vec3(1.0, 0.58, 0.34) * uSunsetMix;

    vec3 col = albedo * litTint * (0.12 + 0.92 * lit);
    col += rimCol * fresnel * (0.38 * lit + 0.16 * uNightMix);

    // In daytime atmospheric haze, the unlit side melts smoothly into the turquoise sky while banded lit crescent looms majestically!
    float alphaBase = mix(0.04, 0.86, lit) * dayWeight
                    + mix(0.14, 0.95, lit) * uNightMix
                    + mix(0.08, 0.86, lit) * uSunsetMix;
    float edgeFeather = smoothstep(0.0, 0.20, max(dot(N, V), 0.0));
    float alpha = clamp((alphaBase + fresnel * 0.30 * lit) * edgeFeather, 0.0, 0.96);

    gl_FragColor = vec4(col, alpha);
  }
`;

const GODRAY_VERT = /* glsl */ `
  varying vec2 vUv;
  varying float vViewFade;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec3 N = normalize(mat3(modelMatrix) * normal);
    vec3 V = normalize(cameraPosition - wp.xyz);
    vViewFade = pow(abs(dot(N, V)), 0.7);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const GODRAY_FRAG = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  varying float vViewFade;

  uniform float uTime;
  uniform float uNightMix;
  uniform float uSunsetMix;
  uniform float uPhase;

  void main() {
    float edgeX = sin(vUv.x * 3.14159265);
    edgeX = pow(max(edgeX, 0.0), 1.8);
    float fadeY = smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.12, vUv.y);

    // Soft drifting mist striations along the volumetric beam
    float streak1 = sin(vUv.x * 14.0 + uPhase + uTime * 0.14) * 0.5 + 0.5;
    float streak2 = sin(vUv.x * 27.0 - uPhase * 1.7 - uTime * 0.09 + vUv.y * 3.0) * 0.5 + 0.5;
    float mist = 0.55 + 0.45 * (streak1 * 0.65 + streak2 * 0.35);

    float dayWeight = clamp(1.0 - uNightMix - uSunsetMix, 0.0, 1.0);
    vec3 col = vec3(1.0, 0.87, 0.62) * dayWeight
             + vec3(0.32, 0.68, 1.0) * uNightMix
             + vec3(1.0, 0.56, 0.25) * uSunsetMix;

    float strength = 0.115 * dayWeight + 0.048 * uNightMix + 0.175 * uSunsetMix;
    float alpha = edgeX * fadeY * mist * vViewFade * strength;

    gl_FragColor = vec4(col, alpha);
  }
`;

export function createSkySystem(
  shared: SharedUniforms,
  gasGiantMap: THREE.CanvasTexture
): SkySystem {
  const group = new THREE.Group();
  group.name = 'SkySystem';

  // 1. Procedural atmospheric sky dome
  const skyGeo = new THREE.SphereGeometry(880, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: shared.uTime,
      uNightMix: shared.uNightMix,
      uSunsetMix: shared.uSunsetMix,
      uSunDir: shared.uSunDir,
    },
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  skyMesh.renderOrder = -10;
  group.add(skyMesh);

  // 2. Banded Gas Giant Planet ("Polyphemus") framed cleanly in open upper turquoise sky above the peaks
  const planetGroup = new THREE.Group();
  const planetGeo = new THREE.SphereGeometry(96, 48, 36);
  const planetMat = new THREE.ShaderMaterial({
    vertexShader: PLANET_VERT,
    fragmentShader: PLANET_FRAG,
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      uPlanetMap: { value: gasGiantMap },
      uSunDir: shared.uSunDir,
      uTime: shared.uTime,
      uNightMix: shared.uNightMix,
      uSunsetMix: shared.uSunsetMix,
    },
  });
  const planetMesh = new THREE.Mesh(planetGeo, planetMat);
  planetMesh.position.set(-54, 134, -490);
  planetMesh.rotation.set(0.22, 0.45, -0.32);
  planetMesh.renderOrder = -8;
  planetGroup.add(planetMesh);

  // Subtle companion crescent moon near the gas giant
  const moonGeo = new THREE.SphereGeometry(18, 28, 20);
  const moonMat = planetMat.clone();
  moonMat.uniforms = {
    uPlanetMap: { value: gasGiantMap },
    uSunDir: shared.uSunDir,
    uTime: shared.uTime,
    uNightMix: shared.uNightMix,
    uSunsetMix: shared.uSunsetMix,
  };
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.position.set(58, 152, -525);
  moonMesh.rotation.set(-0.3, 1.1, 0.45);
  moonMesh.renderOrder = -8;
  planetGroup.add(moonMesh);

  group.add(planetGroup);

  // 3. Diagonal 3D Volumetric Sunbeam / God-Ray Shafts piercing through mountain arches
  const raysGroup = new THREE.Group();
  raysGroup.name = 'VolumetricGodRays';
  const raySpecs: Array<{
    pos: [number, number, number];
    w: number;
    h: number;
    rotY: number;
    phase: number;
  }> = [
    // Piercing right through the Hero Stone Arch!
    { pos: [6, 18, -6], w: 28, h: 120, rotY: 0.22, phase: 0.4 },
    { pos: [2, 22, -16], w: 34, h: 135, rotY: -0.35, phase: 1.8 },
    // Sweeping past Eastern Cascade and Western Citadel
    { pos: [42, 28, -28], w: 40, h: 145, rotY: 0.12, phase: 2.9 },
    { pos: [-40, 26, -24], w: 38, h: 140, rotY: -0.25, phase: 4.1 },
    // Broad distant misty sun shafts over the archipelago
    { pos: [88, 34, -78], w: 56, h: 170, rotY: 0.18, phase: 5.2 },
    { pos: [-82, 32, -88], w: 54, h: 165, rotY: -0.15, phase: 0.9 },
    { pos: [-10, 44, -120], w: 68, h: 190, rotY: 0.05, phase: 3.3 },
  ];

  const rayPivots: THREE.Object3D[] = [];
  for (const rs of raySpecs) {
    const geo = new THREE.PlaneGeometry(rs.w, rs.h, 1, 1);
    const mat = new THREE.ShaderMaterial({
      vertexShader: GODRAY_VERT,
      fragmentShader: GODRAY_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      uniforms: {
        uTime: shared.uTime,
        uNightMix: shared.uNightMix,
        uSunsetMix: shared.uSunsetMix,
        uPhase: { value: rs.phase },
      },
    });
    const pivot = new THREE.Group();
    pivot.position.set(rs.pos[0], rs.pos[1], rs.pos[2]);
    // Two crossed planes per volumetric beam so it never flattens from side angles
    const m1 = new THREE.Mesh(geo, mat);
    m1.rotation.y = rs.rotY;
    const m2 = new THREE.Mesh(geo, mat);
    m2.rotation.y = rs.rotY + Math.PI * 0.45;
    pivot.add(m1, m2);
    pivot.renderOrder = 4;
    raysGroup.add(pivot);
    rayPivots.push(pivot);
  }
  group.add(raysGroup);

  const upAxis = new THREE.Vector3(0, 1, 0);
  const sunQuat = new THREE.Quaternion();

  const update = (cameraPos: THREE.Vector3, _time: number) => {
    // Keep sky dome & distant planet centered relative to camera parallax
    skyMesh.position.copy(cameraPos);
    planetGroup.position.set(cameraPos.x * 0.94, cameraPos.y * 0.94, cameraPos.z * 0.94);

    // Align volumetric light shafts smoothly along active sun ray vector
    sunQuat.setFromUnitVectors(upAxis, shared.uSunDir.value);
    for (let i = 0; i < rayPivots.length; i++) {
      rayPivots[i].quaternion.copy(sunQuat);
    }
  };

  return { group, update };
}
