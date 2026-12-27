import * as THREE from 'three';
import { GLSL_COMMON_CHUNK, SharedAbyssUniforms } from './commonNoise';

/**
 * Volumetric Diagonal Underwater Tyndall God Rays (V2 Upgraded — Rich Shimmering Sunbeams!):
 *  - Soft view-angle-faded additive sunbeams descending from the Gerstner wave surface
 *  - Multi-band animated caustic shaft striations clearly visible both from gallery exterior & underwater dive!
 */
export function createGodRayMaterial(shared: SharedAbyssUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uGodRayIntensity: shared.uGodRayIntensity,
      uSunColor: shared.uSunColor,
      uWaterShallow: shared.uWaterShallow,
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uGodRayIntensity;
      uniform vec3 uSunColor;
      uniform vec3 uWaterShallow;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;

      void main() {
        if (uGodRayIntensity <= 0.005) discard;
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        float viewSoft = pow(max(abs(dot(normalize(vNormalW), V)), 1e-5), 1.05);

        float across = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265);
        across = pow(max(across, 1e-5), 1.55);
        float topFade = smoothstep(1.0, 0.86, vUv.y);
        float botFade = smoothstep(0.0, 0.62, vUv.y);

        // Crisp multi-frequency golden-turquoise sunlight curtain shafts synced to wave motion
        float shaft1 = 0.50 + 0.50 * sin(vUv.x * 18.0 + uTime * 1.15 + vWorldPos.x * 0.85);
        float shaft2 = 0.55 + 0.45 * cos(vUv.x * 31.0 - uTime * 1.75 + vWorldPos.z * 1.15);
        float coreRay = pow(max(shaft1 * shaft2, 1e-5), 0.75);
        float beam = across * topFade * botFade * viewSoft * (0.45 + 0.95 * coreRay);

        vec3 rayCol = mix(uWaterShallow * 1.15, uSunColor * 1.12, 0.30 + 0.55 * vUv.y);
        float alpha = clamp(beam * 0.25 * uGodRayIntensity, 0.0, 0.65);
        gl_FragColor = vec4(clamp(rayCol * alpha, vec3(0.0), vec3(2.5)), alpha);
      }
    `,
  });
}

/**
 * Mini Submersible Twin Volumetric Searchlight Cones (NaN-proof!):
 */
export function createSearchlightConeMaterial(shared: SharedAbyssUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uSubLightIntensity: shared.uSubLightIntensity,
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSubLightIntensity;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;

      ${GLSL_COMMON_CHUNK}

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        float edgeSoft = pow(max(abs(dot(normalize(vNormalW), V)), 1e-5), 1.55);

        float uy = clamp(vUv.y, 0.0, 1.0);
        float along = pow(max(uy, 1e-5), 1.55) * smoothstep(1.0, 0.92, uy);
        float dust = 0.76 + 0.24 * vnoise2(vWorldPos.xz * 2.8 + vec2(0.0, uTime * 0.45));

        vec3 col = mix(vec3(0.24, 0.88, 1.0), vec3(1.0, 0.96, 0.78), pow(max(uy, 1e-5), 2.1));
        float intensity = clamp(edgeSoft * along * dust * 0.29 * uSubLightIntensity, 0.0, 0.85);
        gl_FragColor = vec4(clamp(col * intensity, vec3(0.0), vec3(3.0)), intensity);
      }
    `,
  });
}

/**
 * 3D Expanding Spherical Sonar Resonance Shell (NaN-proof!):
 */
export function createSonarSphereMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0 },
      uProgress: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position + vec3(1e-5));
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStrength;
      uniform float uProgress;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying vec3 vLocalDir;

      void main() {
        if (uStrength <= 0.002) discard;
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        float ndv = clamp(abs(dot(normalize(vNormalW), V)), 0.0, 1.0);
        float rim = pow(max(1.0 - ndv, 1e-5), 2.35);

        float rings = 0.60 + 0.40 * sin(vLocalDir.y * 28.0 - uTime * 10.0);
        float meridian = 0.75 + 0.25 * cos(atan(vLocalDir.z, vLocalDir.x + 1e-5) * 16.0);
        float pulse = clamp((rim * 1.15 + 0.06) * rings * meridian * uStrength, 0.0, 1.5);

        vec3 col = mix(vec3(0.08, 0.84, 1.0), vec3(0.68, 0.99, 1.0), rim);
        gl_FragColor = vec4(clamp(col * pulse * 0.82, vec3(0.0), vec3(3.5)), clamp(pulse * 0.82, 0.0, 0.92));
      }
    `,
  });
}

/**
 * Hydrothermal Vent Rising Shimmer & Mineral Smoke Plume Shader (NaN-proof!):
 */
export function createVentPlumeMaterial(shared: SharedAbyssUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uBiolumeIntensity: shared.uBiolumeIntensity,
      uSunIntensity: shared.uSunIntensity,
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float h = uv.y;
        pos.x += sin(uTime * 2.1 + h * 6.5) * 0.14 * h;
        pos.z += cos(uTime * 1.7 + h * 5.8 + 1.2) * 0.14 * h;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBiolumeIntensity;
      uniform float uSunIntensity;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;

      ${GLSL_COMMON_CHUNK}

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        float edge = pow(max(abs(dot(normalize(vNormalW), V)), 1e-5), 1.25);

        float n = fbm2(vec2(vUv.x * 5.0 + sin(vUv.y * 4.0) * 0.4, vUv.y * 3.8 - uTime * 0.72));
        float verticalEnv = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        float plume = smoothstep(0.24, 0.78, n) * verticalEnv * edge;

        float ember = smoothstep(0.42, 0.0, vUv.y) * (0.75 + 0.55 * uBiolumeIntensity);
        vec3 smokeCol = mix(vec3(0.06, 0.10, 0.15), vec3(0.14, 0.22, 0.28), uSunIntensity);
        vec3 magmaCol = vec3(1.0, 0.42, 0.10) * 1.55;
        vec3 col = mix(smokeCol, magmaCol, clamp(ember, 0.0, 1.0));

        float alpha = clamp(plume * (0.44 + 0.25 * ember), 0.0, 0.72);
        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(3.5)), alpha);
      }
    `,
  });
}
