import * as THREE from 'three';
import { brookCenterX, brookHalfWidth, brookWaterY } from './terrain';
import { MoodConfig } from './types';

export interface BrookSystem {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  updateMood: (mood: MoodConfig, sunDir: THREE.Vector3) => void;
  update: (time: number, dragonHeadPos: THREE.Vector3, auraBoost: number) => void;
}

/**
 * Custom GLSL Sparkling Niangquan Mountain Brook ("水声潺潺，而泻出于两峰之间者，酿泉也")
 * Features:
 *  - Stepped cascade slope detection -> surging white cascade froth & foam streaks
 *  - Emerald-jade depth absorption around the serene Zuiweng Pavilion spring pool
 *  - Multi-octave flowing ripple normals + Fresnel sky reflections
 *  - Live shimmering warm reflections from Zuiweng Pavilion lanterns & celestial dragon aura!
 */
export function createNiangquanBrook(): BrookSystem {
  const zMin = -58;
  const zMax = 66;
  const lenSegs = 210;
  const crossSegs = 20;

  const positions: number[] = [];
  const uvs: number[] = [];
  const slopes: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= lenSegs; iz++) {
    const v = iz / lenSegs;
    const z = zMin + (zMax - zMin) * v;
    const cx = brookCenterX(z);
    const wy = brookWaterY(z);
    const hw = brookHalfWidth(z) * 1.18;

    // Approximate local stream tangent & slope magnitude for cascade foam
    const dz = 0.5;
    const wyNext = brookWaterY(z + dz);
    const cxNext = brookCenterX(z + dz);
    const slope = Math.max(0, (wy - wyNext) / dz);

    // Perpendicular vector in XZ
    const tx = cxNext - cx;
    const tz = dz;
    const tLen = Math.hypot(tx, tz) || 1;
    const nx = tz / tLen;
    const nz = -tx / tLen;

    for (let ix = 0; ix <= crossSegs; ix++) {
      const u = ix / crossSegs;
      const offset = (u * 2 - 1) * hw;
      const px = cx + nx * offset;
      const pz = z + nz * offset;
      // Subtle meniscus curvature across brook width
      const edgeDip = Math.pow(Math.abs(u * 2 - 1), 3.0) * 0.08;
      positions.push(px, wy - edgeDip, pz);
      uvs.push(u, v * 28.0);
      slopes.push(slope);
    }
  }

  for (let iz = 0; iz < lenSegs; iz++) {
    for (let ix = 0; ix < crossSegs; ix++) {
      const a = iz * (crossSegs + 1) + ix;
      const b = a + 1;
      const c = a + (crossSegs + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aSlope', new THREE.Float32BufferAttribute(slopes, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color('#114a4c') },
      uShallowColor: { value: new THREE.Color('#2d8b7d') },
      uFoamColor: { value: new THREE.Color('#efe8db') },
      uSkyColor: { value: new THREE.Color('#e9cfb0') },
      uSpecColor: { value: new THREE.Color('#ffe5b2') },
      uSunDir: { value: new THREE.Vector3(0.48, 0.34, -0.81).normalize() },
      uFogColor: { value: new THREE.Color('#d7c9b8') },
      uFogDensity: { value: 0.0086 },
      uLanternGlow: { value: 1.0 },
      uDragonPos: { value: new THREE.Vector3(-0.5, 7.6, 1.4) },
      uAuraBoost: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSlope;
      uniform float uTime;
      varying vec2 vUv;
      varying float vSlope;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv;
        vSlope = aSlope;
        vec3 p = position;
        // Subtle live ripple displacement
        float ripple = sin(p.z * 2.1 - uTime * 3.8 + p.x * 1.4) * 0.025
                     + cos(p.z * 3.7 - uTime * 5.2 - p.x * 2.3) * 0.015;
        p.y += ripple * (1.0 + aSlope * 1.8);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal + vec3(1e-6));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFoamColor;
      uniform vec3 uSkyColor;
      uniform vec3 uSpecColor;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uLanternGlow;
      uniform vec3 uDragonPos;
      uniform float uAuraBoost;

      varying vec2 vUv;
      varying float vSlope;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p = p * 2.03 + vec2(1.7, 3.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float flowSpeed = 1.35 + vSlope * 3.4;
        vec2 flowUv1 = vec2(vUv.x * 4.2, vUv.y * 1.4 - uTime * flowSpeed * 0.58);
        vec2 flowUv2 = vec2(vUv.x * 7.8 + 2.1, vUv.y * 2.5 - uTime * flowSpeed * 0.92);

        float n1 = fbm(flowUv1);
        float n2 = fbm(flowUv2);
        float waveH = n1 * 0.6 + n2 * 0.4;

        // Perturbed water surface normal
        vec3 baseN = normalize(vWorldNormal + vec3(1e-6));
        vec3 perturb = vec3((n1 - 0.5) * 0.42 + (n2 - 0.5) * 0.28, 0.0, (n2 - 0.5) * 0.48);
        vec3 N = normalize(baseN + perturb * (0.65 + vSlope * 1.1) + vec3(1e-6));

        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-6));
        vec3 L = normalize(uSunDir + vec3(1e-6));

        // Bank shallow-to-deep emerald jade absorption
        float bankEdge = abs(vUv.x * 2.0 - 1.0);
        float centerDepth = 1.0 - pow(max(bankEdge, 0.0), 1.85);
        vec3 waterCol = mix(uShallowColor, uDeepColor, clamp(centerDepth * 0.85 + 0.1, 0.0, 1.0));

        // Subtle emerald sunlit caustics shimmer in shallow spring pool
        float caustic = smoothstep(0.54, 0.84, n1 * 0.55 + n2 * 0.55);
        waterCol += uShallowColor * caustic * 0.34;

        // Fresnel reflection of sky & autumn canopy glow
        float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0), 3.4);
        waterCol = mix(waterCol, uSkyColor * 0.92, clamp(fresnel * 0.68, 0.0, 0.78));

        // Crisp sun/moon sparkle glints on rushing ripples
        vec3 H = normalize(L + V + vec3(1e-6));
        float spec = pow(max(dot(N, H), 0.0), 96.0);
        waterCol += uSpecColor * spec * 1.25;

        // Warm shimmering reflections from Zuiweng Pavilion lanterns & bridge lanterns
        vec2 pavPos = vec2(-4.4, -0.6);
        float dPav = length(vWorldPos.xz - pavPos);
        float pavRefl = exp(-dPav * 0.24) * (0.55 + 0.45 * sin(vWorldPos.z * 5.2 - uTime * 4.5 + n1 * 7.0));
        waterCol += vec3(1.0, 0.62, 0.24) * pavRefl * 0.42 * uLanternGlow;

        vec2 bridgePos = vec2(1.6, 10.8);
        float dBridge = length(vWorldPos.xz - bridgePos);
        float bridgeRefl = exp(-dBridge * 0.36) * (0.55 + 0.45 * cos(vWorldPos.z * 4.4 - uTime * 3.8 + n2 * 6.0));
        waterCol += vec3(1.0, 0.64, 0.28) * bridgeRefl * 0.3 * uLanternGlow;

        // Celestial dragon celadon-gold shimmer reflected in Niangquan pool!
        float dDrag = length(vWorldPos.xz - uDragonPos.xz);
        float dragRefl = exp(-dDrag * 0.16) * (0.5 + 0.5 * waveH);
        waterCol += mix(vec3(0.32, 0.88, 0.78), vec3(1.0, 0.82, 0.38), 0.45 + 0.4 * uAuraBoost) * dragRefl * (0.24 + 0.36 * uAuraBoost);

        // Scrolling streaky white cascade foam & boulder froth (lets sparkling turquoise water peek through!)
        float foamNoise = fbm(vec2(vUv.x * 9.5, vUv.y * 2.2 - uTime * flowSpeed * 1.15));
        float cascadeFoam = smoothstep(0.09, 0.27, vSlope) * smoothstep(0.36, 0.78, foamNoise * 0.72 + n2 * 0.42);
        float streakFoam = smoothstep(0.64, 0.86, n2) * (0.22 + 0.65 * smoothstep(0.04, 0.16, vSlope));
        float shoreFoam = smoothstep(0.78, 0.96, bankEdge) * smoothstep(0.45, 0.76, n1);
        float foam = clamp(cascadeFoam * 0.92 + streakFoam * 0.48 + shoreFoam * 0.58, 0.0, 0.86);
        waterCol = mix(waterCol, uFoamColor, foam);

        // Exponential squared distance fog matching Three.js FogExp2
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        waterCol = mix(waterCol, uFogColor, clamp(fogFactor, 0.0, 1.0));

        // Clean shore alpha feathering
        float edgeAlpha = 1.0 - smoothstep(0.88, 1.0, bankEdge);
        float alpha = clamp(0.86 + foam * 0.14, 0.0, 0.98) * edgeAlpha;

        gl_FragColor = vec4(waterCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'NiangquanBrook';
  mesh.renderOrder = 2;

  const updateMood = (mood: MoodConfig, sunDir: THREE.Vector3) => {
    material.uniforms.uDeepColor.value.set(mood.waterDeep);
    material.uniforms.uShallowColor.value.set(mood.waterShallow);
    material.uniforms.uFoamColor.value.set(mood.waterFoam);
    material.uniforms.uSkyColor.value.set(mood.skyHorizon);
    material.uniforms.uSpecColor.value.set(mood.waterSpecColor);
    material.uniforms.uSunDir.value.copy(sunDir);
    material.uniforms.uFogColor.value.set(mood.fogColor);
    material.uniforms.uFogDensity.value = mood.fogDensity;
    material.uniforms.uLanternGlow.value = mood.lanternEmissiveBoost * 0.65;
  };

  const update = (time: number, dragonHeadPos: THREE.Vector3, auraBoost: number) => {
    material.uniforms.uTime.value = time;
    material.uniforms.uDragonPos.value.copy(dragonHeadPos);
    material.uniforms.uAuraBoost.value = auraBoost;
  };

  return { mesh, material, updateMood, update };
}
