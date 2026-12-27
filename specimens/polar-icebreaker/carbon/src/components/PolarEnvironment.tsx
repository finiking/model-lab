import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ShipState, SimMode } from '../types';
import { VoronoiIceEngine, WAKE_TEX_SIZE } from '../sim/voronoiIceEngine';
import { clamp, hash2i, lerp } from '../utils/math';

interface PolarEnvironmentProps {
  shipRef: React.MutableRefObject<ShipState>;
  engine: VoronoiIceEngine;
  mode: SimMode;
}

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uNight;
  uniform float uSurge;
  uniform vec3 uSunDir;

  varying vec3 vDir;

  float hash13(vec3 p3) {
    p3 = fract(p3 * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash13(vec3(i, 0.0));
    float b = hash13(vec3(i + vec2(1.0, 0.0), 0.0));
    float c = hash13(vec3(i + vec2(0.0, 1.0), 0.0));
    float d = hash13(vec3(i + vec2(1.0, 1.0), 0.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y, -0.15, 1.0);
    float hPos = clamp(h, 0.0, 1.0);

    // Mode 1: Arctic Golden Dusk palette
    vec3 duskZenith = vec3(0.055, 0.135, 0.275);
    vec3 duskMid    = vec3(0.165, 0.285, 0.445);
    vec3 duskHoriz  = vec3(0.76, 0.50, 0.34);

    // Mode 2: Crisp Storm-Silver Ramming Surge palette
    vec3 surgeZenith = vec3(0.065, 0.145, 0.255);
    vec3 surgeMid    = vec3(0.19, 0.31, 0.44);
    vec3 surgeHoriz  = vec3(0.56, 0.64, 0.72);

    vec3 dayZenith = mix(duskZenith, surgeZenith, uSurge);
    vec3 dayMid    = mix(duskMid, surgeMid, uSurge);
    vec3 dayHoriz  = mix(duskHoriz, surgeHoriz, uSurge * 0.65);

    vec3 daySky = mix(dayHoriz, dayMid, smoothstep(0.0, 0.26, hPos));
    daySky = mix(daySky, dayZenith, smoothstep(0.22, 0.85, hPos));

    // Low Polar Twilight Sun Disc & Warm Golden Glow
    float sunCos = max(dot(dir, normalize(uSunDir)), 0.0);
    vec3 sunGlow = vec3(1.0, 0.62, 0.26) * pow(sunCos, 7.0) * 0.62 * (1.0 - uNight);
    vec3 sunCore = vec3(1.0, 0.88, 0.66) * smoothstep(0.9982, 0.9996, sunCos) * 2.6 * (1.0 - uNight);
    daySky += sunGlow + sunCore;

    // Mode 3: Deep Polar Night + Twinkling Stars + Ambient Sky Aurora Veil
    vec3 nightZenith = vec3(0.008, 0.018, 0.048);
    vec3 nightHoriz  = vec3(0.028, 0.082, 0.148);
    vec3 nightSky = mix(nightHoriz, nightZenith, pow(hPos, 0.55));

    if (uNight > 0.02 && h > 0.02) {
      // Crisp non-swimming starfield on sphere grid
      vec3 starCell = floor(dir * 260.0);
      float sVal = hash13(starCell);
      if (sVal > 0.9915) {
        vec3 cellCenter = normalize(starCell + 0.5);
        float angDist = length(dir - cellCenter) * 260.0;
        float twinkle = 0.65 + 0.35 * sin(uTime * (2.5 + sVal * 5.0) + sVal * 90.0);
        float starBright = smoothstep(0.42, 0.05, angDist) * twinkle * smoothstep(0.02, 0.22, h);
        vec3 starTint = mix(vec3(0.78, 0.88, 1.0), vec3(1.0, 0.93, 0.82), fract(sVal * 37.0));
        nightSky += starTint * starBright * 1.45;
      }

      // Diffuse overhead sky aurora glow backing the 3D aurora curtains
      vec2 auv = dir.xz / (dir.y + 0.28);
      float wave = sin(auv.x * 2.1 + uTime * 0.28 + noise2(auv * 1.5) * 2.5);
      float band = exp(-pow((auv.y - wave * 0.42 + 0.15) * 1.85, 2.0));
      float rays = 0.55 + 0.45 * noise2(vec2(auv.x * 9.5 + uTime * 0.45, auv.y * 3.0 - uTime * 0.2));
      vec3 auroraCol = mix(vec3(0.06, 0.95, 0.52), vec3(0.58, 0.22, 0.92), smoothstep(0.18, 0.65, hPos));
      nightSky += auroraCol * band * rays * smoothstep(0.03, 0.28, hPos) * 0.52;
    }

    vec3 col = mix(daySky, nightSky, uNight);
    // Below-horizon fog match
    vec3 underCol = mix(vec3(0.10, 0.18, 0.28), vec3(0.015, 0.045, 0.085), uNight);
    col = mix(underCol, col, smoothstep(-0.08, 0.02, h));

    gl_FragColor = vec4(col, 1.0);
  }
`;

const AURORA_CURTAIN_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;

  varying vec2 vUv;
  varying float vFold;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Large-scale sinuous Kelvin-Helmholtz geomagnetic curtain folds
    float s1 = sin(uv.x * 9.42 + uTime * 0.38 + uPhase) * 18.0;
    float s2 = cos(uv.x * 18.84 - uTime * 0.52 + uPhase * 1.7) * 7.5;
    float upperSway = uv.y * uv.y * 14.0 * sin(uv.x * 6.28 + uTime * 0.24 + uPhase);

    pos.z += s1 + s2 + upperSway;
    pos.x += cos(uv.x * 6.28 + uTime * 0.21 + uPhase) * 8.0 * uv.y;
    vFold = 0.5 + 0.5 * cos(uv.x * 9.42 + uTime * 0.38 + uPhase);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const AURORA_CURTAIN_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uNight;
  uniform float uPhase;

  varying vec2 vUv;
  varying float vFold;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    if (uNight < 0.01) discard;

    // Horizontal ends fade smoothly
    float edgeX = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);

    // Crisp bright bottom oxygen emission edge at vUv.y ~ 0.08, fading gracefully upward
    float vertProfile = smoothstep(0.0, 0.11, vUv.y) * pow(1.0 - vUv.y, 1.55);

    // Shimmering vertical magnetic ray striations
    float ray1 = noise2(vec2(vUv.x * 58.0 + uTime * 0.65 + uPhase, vUv.y * 2.4 - uTime * 0.25));
    float ray2 = noise2(vec2(vUv.x * 125.0 - uTime * 1.15 + uPhase * 2.0, vUv.y * 4.0));
    float striations = pow(0.45 * ray1 + 0.55 * ray2, 1.45) * 1.85;

    // Authentic Aurora Borealis Altitude Spectrum:
    // Intense Emerald-Cyan lower border -> Emerald core -> Violet/Magenta upper nitrogen crown!
    vec3 lowerEmerald = vec3(0.08, 1.0, 0.56);
    vec3 midTeal      = vec3(0.10, 0.88, 0.72);
    vec3 upperViolet  = vec3(0.68, 0.22, 0.98);
    vec3 fringePink   = vec3(0.95, 0.28, 0.72);

    vec3 col = mix(lowerEmerald, midTeal, smoothstep(0.05, 0.35, vUv.y));
    col = mix(col, upperViolet, smoothstep(0.28, 0.72, vUv.y));
    col = mix(col, fringePink, smoothstep(0.68, 0.96, vUv.y) * vFold);

    // Extra bright lower emission ribbon
    float bottomHotspot = exp(-pow((vUv.y - 0.10) * 13.0, 2.0)) * 0.75;
    col += vec3(0.25, 1.0, 0.68) * bottomHotspot;

    float alpha = edgeX * vertProfile * striations * (0.65 + 0.35 * vFold) * uNight * 0.72;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
  }
`;

const OCEAN_VERT = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldPos;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    // Subtle analytic Arctic swell matching buoyancy height
    float w1 = sin(wp.x * 0.09 + wp.z * 0.06 + uTime * 1.35) * 0.10;
    float w2 = cos(wp.x * -0.05 + wp.z * 0.12 + uTime * 1.05) * 0.07;
    wp.y += w1 + w2 - 0.06;
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const OCEAN_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uNight;
  uniform float uSurge;
  uniform vec3 uSunDir;
  uniform vec3 uCameraPos;
  uniform sampler2D uWakeMap;
  uniform float uWakeScale;

  varying vec3 vWorldPos;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec2 wxz = vWorldPos.xz;
    vec4 wake = texture2D(uWakeMap, wxz / uWakeScale);
    float churn = wake.r;
    float foam  = wake.g;
    float kelvin = wake.b;

    // Multi-octave capillary cold water ripples (amplified inside open-water wake channel!)
    float rippleAmp = 0.08 + churn * 0.16 + kelvin * 0.10;
    float n1 = noise2(wxz * 1.35 + vec2(uTime * 0.65, -uTime * 0.45));
    float n2 = noise2(wxz * 3.80 + vec2(-uTime * 1.15, uTime * 0.85));
    float n3 = noise2(wxz * 8.50 + vec2(uTime * 1.6, uTime * 1.2));

    vec3 normal = normalize(vec3(
      ((n1 - 0.5) + (n2 - 0.5) * 0.7 + (n3 - 0.5) * 0.35) * rippleAmp * 2.6,
      1.0,
      ((n2 - 0.5) - (n1 - 0.5) * 0.7 + (n3 - 0.5) * 0.35) * rippleAmp * 2.6
    ));

    vec3 viewDir = normalize(uCameraPos - vWorldPos);
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 4.0);

    // Deep cold abyssal Arctic water base
    vec3 deepDay   = vec3(0.022, 0.075, 0.135);
    vec3 deepNight = vec3(0.008, 0.028, 0.058);
    vec3 baseWater = mix(deepDay, deepNight, uNight);

    // Slightly lighter aerated teal-blue inside turbulent propeller wash
    vec3 aerated = mix(vec3(0.06, 0.21, 0.31), vec3(0.03, 0.11, 0.18), uNight);
    baseWater = mix(baseWater, aerated, churn * 0.45);

    // Sky & Aurora Fresnel reflection on dark open-water channel
    vec3 duskRefl  = mix(vec3(0.18, 0.30, 0.46), vec3(0.55, 0.45, 0.42), uSurge * 0.4);
    float auroraShimmer = 0.5 + 0.5 * sin(wxz.x * 0.08 + wxz.y * 0.05 + uTime * 0.9 + n1 * 3.0);
    vec3 nightRefl = mix(vec3(0.03, 0.24, 0.20), vec3(0.16, 0.09, 0.30), auroraShimmer);
    vec3 skyRefl   = mix(duskRefl, nightRefl, uNight);

    vec3 col = mix(baseWater, skyRefl, clamp(fresnel * 0.82, 0.0, 0.85));

    // Crisp Golden Dusk Sun Specular Glitter on Ripples!
    vec3 sunDir = normalize(uSunDir);
    vec3 halfVec = normalize(sunDir + viewDir);
    float spec = pow(max(dot(normal, halfVec), 0.0), 110.0);
    float broadSpec = pow(max(dot(normal, halfVec), 0.0), 22.0);
    vec3 sunSpecCol = mix(vec3(1.0, 0.72, 0.38), vec3(0.85, 0.92, 1.0), uSurge * 0.6);
    col += sunSpecCol * (spec * 1.85 + broadSpec * 0.24) * (1.0 - uNight * 0.92);

    // Polar Night Aurora Specular Shimmer on Open-Water Channel!
    if (uNight > 0.05) {
      vec3 auroraBounce = mix(vec3(0.08, 0.95, 0.55), vec3(0.58, 0.25, 0.95), n2);
      col += auroraBounce * (0.06 + 0.16 * fresnel) * (0.4 + 0.6 * churn) * uNight;
    }

    // White Brash-Ice Slush & Kelvin Foam Lace in Wake
    float lace = noise2(wxz * 2.6 + vec2(uTime * 0.25, -uTime * 0.35)) * 0.6 + n3 * 0.4;
    float foamMask = smoothstep(0.18, 0.72, foam * (0.55 + lace * 0.85));
    vec3 foamCol = mix(vec3(0.86, 0.93, 0.98), vec3(0.38, 0.54, 0.66), uNight * 0.68);
    col = mix(col, foamCol, clamp(foamMask * 0.88, 0.0, 0.92));

    // Distance atmospheric blend
    float dist = length(vWorldPos.xz - uCameraPos.xz);
    vec3 fogCol = mix(vec3(0.46, 0.44, 0.48), vec3(0.022, 0.062, 0.115), uNight);
    col = mix(col, fogCol, smoothstep(145.0, 340.0, dist));

    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Generates a jagged glacial / tabular Arctic iceberg BufferGeometry with vertex colors
 * (deep turquoise waterline base -> glacial cyan -> crisp snow-white peak).
 */
function createJaggedIcebergGeometry(seed: number): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(1.0, 1.0, 11, 5, false);
  geo.translate(0, 0.42, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const ang = Math.atan2(z, x);
    const hFrac = clamp(y + 0.08, 0, 1);

    // Sculpt craggy vertical ridges & asymmetric tabular shoulders
    const ridge1 = Math.sin(ang * 3 + seed * 1.3) * 0.24;
    const ridge2 = Math.cos(ang * 5 - seed * 2.1 + hFrac * 3.2) * 0.18;
    const facet = (hash2i(Math.round(x * 10) + seed, Math.round(z * 10) + i, 907) - 0.5) * 0.22;

    const radScale = 1.0 + ridge1 + ridge2 + facet;
    x *= radScale * (hFrac > 0.78 ? 1.28 : 1.0); // slight tabular shoulder flare
    z *= radScale * (hFrac > 0.78 ? 1.28 : 1.0);
    if (hFrac > 0.82) {
      y = 0.78 + (y - 0.78) * 0.45 + ridge1 * 0.14;
    }

    pos.setXYZ(i, x, y, z);

    // Subsurface glacial turquoise at waterline -> bright polar snow at summit
    const cWaterline = new THREE.Color('#38b6d6');
    const cMid       = new THREE.Color('#bce6f7');
    const cSnow      = new THREE.Color('#f4f9ff');
    const c = hFrac < 0.32
      ? cWaterline.clone().lerp(cMid, hFrac / 0.32)
      : cMid.clone().lerp(cSnow, (hFrac - 0.32) / 0.68);

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  // Convert to flat-faceted crystalline normals!
  const faceted = geo.toNonIndexed();
  faceted.computeVertexNormals();
  return faceted;
}

export const PolarEnvironment: React.FC<PolarEnvironmentProps> = ({ shipRef, engine, mode }) => {
  const skyGroupRef = useRef<THREE.Group>(null);
  const oceanMeshRef = useRef<THREE.Mesh>(null);
  const horizonIceRef = useRef<THREE.Mesh>(null);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const sunTarget = useMemo(() => new THREE.Object3D(), []);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);

  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uNight: { value: 0 },
          uSurge: { value: 0 },
          uSunDir: { value: new THREE.Vector3(0.65, 0.14, 0.74).normalize() },
        },
      }),
    []
  );

  const oceanMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: OCEAN_VERT,
        fragmentShader: OCEAN_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uNight: { value: 0 },
          uSurge: { value: 0 },
          uSunDir: { value: new THREE.Vector3(0.65, 0.14, 0.74).normalize() },
          uCameraPos: { value: new THREE.Vector3() },
          uWakeMap: { value: engine.wakeTexture },
          uWakeScale: { value: WAKE_TEX_SIZE },
        },
      }),
    [engine.wakeTexture]
  );

  // 4 layered undulating 3D Aurora Borealis curtains overhead
  const auroraCurtains = useMemo(() => {
    const configs = [
      { y: 108, zOffset: 95, rotY: 0.18, width: 420, height: 92, phase: 0.0 },
      { y: 122, zOffset: 35, rotY: -0.24, width: 460, height: 105, phase: 2.1 },
      { y: 115, zOffset: -45, rotY: 0.32, width: 430, height: 96, phase: 4.3 },
      { y: 132, zOffset: 155, rotY: -0.12, width: 480, height: 112, phase: 5.7 },
    ];
    return configs.map((cfg) => ({
      ...cfg,
      geo: new THREE.PlaneGeometry(cfg.width, cfg.height, 96, 18),
      mat: new THREE.ShaderMaterial({
        vertexShader: AURORA_CURTAIN_VERT,
        fragmentShader: AURORA_CURTAIN_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uNight: { value: 0 },
          uPhase: { value: cfg.phase },
        },
      }),
    }));
  }, []);

  // Pre-generate 4 distinct sculpted jagged iceberg archetypes
  const icebergArchetypes = useMemo(
    () => [
      createJaggedIcebergGeometry(11),
      createJaggedIcebergGeometry(29),
      createJaggedIcebergGeometry(47),
      createJaggedIcebergGeometry(73),
    ],
    []
  );

  const bergGroupRefs = useRef<(THREE.Group | null)[]>([]);

  // Outer Horizon Pack-Ice Shelf Ring (seamless beyond active Voronoi grid: inner R=118m to outer R=520m)
  const horizonRingGeo = useMemo(() => {
    const geo = new THREE.RingGeometry(118, 540, 64, 4);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const ship = shipRef.current;

    const targetNight = mode === 3 ? 1.0 : 0.0;
    const targetSurge = mode === 2 ? 1.0 : 0.0;
    const rate = clamp(dt * 2.4, 0, 1);

    const nextNight = lerp(skyMat.uniforms.uNight.value, targetNight, rate);
    const nextSurge = lerp(skyMat.uniforms.uSurge.value, targetSurge, rate);

    skyMat.uniforms.uTime.value = t;
    skyMat.uniforms.uNight.value = nextNight;
    skyMat.uniforms.uSurge.value = nextSurge;

    oceanMat.uniforms.uTime.value = t;
    oceanMat.uniforms.uNight.value = nextNight;
    oceanMat.uniforms.uSurge.value = nextSurge;
    oceanMat.uniforms.uCameraPos.value.copy(state.camera.position);

    for (let i = 0; i < auroraCurtains.length; i++) {
      auroraCurtains[i].mat.uniforms.uTime.value = t;
      auroraCurtains[i].mat.uniforms.uNight.value = nextNight;
    }

    // Follow ship XZ smoothly so ocean, sky, aurora & horizon never run out!
    if (skyGroupRef.current) {
      skyGroupRef.current.position.set(ship.x, 0, ship.z);
    }
    if (oceanMeshRef.current) {
      oceanMeshRef.current.position.set(ship.x, 0, ship.z);
    }
    if (horizonIceRef.current) {
      horizonIceRef.current.position.set(ship.x, 0.14, ship.z);
    }

    // Update scene directional & hemisphere lights smoothly for Golden Dusk / Surge / Polar Night Aurora
    if (sunLightRef.current) {
      const sunDir = skyMat.uniforms.uSunDir.value as THREE.Vector3;
      sunTarget.position.set(ship.x, 0, ship.z);
      sunLightRef.current.position.set(
        ship.x + sunDir.x * 120,
        24 + nextSurge * 18,
        ship.z + sunDir.z * 120
      );

      const duskSun = new THREE.Color('#ffaa58');
      const surgeSun = new THREE.Color('#dbeafe');
      const nightAuroraMoon = new THREE.Color('#2dd4bf');
      const targetCol = duskSun.lerp(surgeSun, nextSurge * 0.65).lerp(nightAuroraMoon, nextNight);

      sunLightRef.current.color.lerp(targetCol, rate);
      sunLightRef.current.intensity = lerp(
        sunLightRef.current.intensity,
        mode === 3 ? 0.55 : mode === 2 ? 2.65 : 2.35,
        rate
      );
    }

    if (hemiLightRef.current) {
      const skyC = mode === 3 ? new THREE.Color('#134e4a') : mode === 2 ? new THREE.Color('#7dd3fc') : new THREE.Color('#60a5fa');
      const gndC = mode === 3 ? new THREE.Color('#091526') : new THREE.Color('#1e3a5f');
      hemiLightRef.current.color.lerp(skyC, rate);
      hemiLightRef.current.groundColor.lerp(gndC, rate);
      hemiLightRef.current.intensity = lerp(
        hemiLightRef.current.intensity,
        mode === 3 ? 0.52 : 1.05,
        rate
      );
    }

    // Sync recycled iceberg positions
    for (let i = 0; i < engine.icebergs.length; i++) {
      const g = bergGroupRefs.current[i];
      const b = engine.icebergs[i];
      if (g && b) {
        g.position.set(b.x, -0.35, b.z);
        g.rotation.y = b.rotY;
        g.scale.set(b.radius, b.height, b.radius * 0.86);
      }
    }
  });

  return (
    <>
      <primitive object={sunTarget} />

      <directionalLight
        ref={sunLightRef}
        target={sunTarget}
        position={[80, 24, 90]}
        intensity={2.35}
        color="#ffaa58"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={15}
        shadow-camera-far={260}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
        shadow-bias={-0.0005}
      />

      <hemisphereLight ref={hemiLightRef} args={['#60a5fa', '#1e3a5f', 1.05]} />

      {/* Sky Dome & Multi-Curtain 3D Dancing Aurora Borealis */}
      <group ref={skyGroupRef}>
        <mesh material={skyMat} frustumCulled={false}>
          <sphereGeometry args={[620, 48, 32]} />
        </mesh>

        {auroraCurtains.map((curtain, idx) => (
          <mesh
            key={`aurora-curtain-${idx}`}
            geometry={curtain.geo}
            material={curtain.mat}
            position={[0, curtain.y, curtain.zOffset]}
            rotation={[0, curtain.rotY, 0]}
            frustumCulled={false}
            renderOrder={4}
          />
        ))}
      </group>

      {/* Cold Dark Specular Arctic Ocean Water + Dynamic Wake Channel */}
      <mesh
        ref={oceanMeshRef}
        material={oceanMat}
        rotation={[-Math.PI / 2, 0, 0]}
        frustumCulled={false}
        receiveShadow
      >
        <planeGeometry args={[680, 680, 96, 96]} />
      </mesh>

      {/* Outer Endless Horizon Ice Shelf */}
      <mesh ref={horizonIceRef} geometry={horizonRingGeo} receiveShadow frustumCulled={false}>
        <meshStandardMaterial
          color={mode === 3 ? '#1e3a52' : '#cfe5f5'}
          roughness={0.78}
          metalness={0.05}
        />
      </mesh>

      {/* Towering Jagged Glacial Icebergs */}
      <group>
        {engine.icebergs.map((berg, idx) => (
          <group
            key={`iceberg-${berg.id}`}
            ref={(el) => {
              bergGroupRefs.current[idx] = el;
            }}
            position={[berg.x, -0.35, berg.z]}
            rotation={[0, berg.rotY, 0]}
            scale={[berg.radius, berg.height, berg.radius * 0.86]}
          >
            <mesh
              geometry={icebergArchetypes[idx % icebergArchetypes.length]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial
                vertexColors
                roughness={0.48}
                metalness={0.08}
                emissive={mode === 3 ? '#0c3b4e' : '#082638'}
                emissiveIntensity={mode === 3 ? 0.35 : 0.15}
              />
            </mesh>
          </group>
        ))}
      </group>
    </>
  );
};
