import * as THREE from 'three';
import type { WeatherMode } from './types';

export interface OrbitalEnvironments {
  jupiter: THREE.Texture;
  earth: THREE.Texture;
  flare: THREE.Texture;
  dispose: () => void;
}

function buildEnvTexture(
  pmrem: THREE.PMREMGenerator,
  config: {
    zenith: THREE.Color;
    horizon: THREE.Color;
    nadir: THREE.Color;
    sunDir: THREE.Vector3;
    sunColor: THREE.Color;
    sunIntensity: number;
    bounceDir: THREE.Vector3;
    bounceColor: THREE.Color;
    bounceIntensity: number;
  }
): THREE.Texture {
  const envScene = new THREE.Scene();

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: config.zenith },
      uHorizon: { value: config.horizon },
      uNadir: { value: config.nadir },
      uSunDir: { value: config.sunDir.clone().normalize() },
      uSunColor: { value: config.sunColor },
      uSunIntensity: { value: config.sunIntensity },
      uBounceDir: { value: config.bounceDir.clone().normalize() },
      uBounceColor: { value: config.bounceColor },
      uBounceIntensity: { value: config.bounceIntensity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uNadir;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunIntensity;
      uniform vec3 uBounceDir;
      uniform vec3 uBounceColor;
      uniform float uBounceIntensity;

      void main() {
        vec3 d = normalize(vDir);
        float y = clamp(d.y, -1.0, 1.0);
        vec3 base = y >= 0.0
          ? mix(uHorizon, uZenith, pow(max(y, 1e-5), 0.7))
          : mix(uHorizon, uNadir, pow(max(-y, 1e-5), 0.65));

        // Broad planetary bounce hemisphere for rich metallic reflections
        float bDot = max(dot(d, uBounceDir), 0.0);
        vec3 bounce = uBounceColor * (pow(max(bDot, 1e-5), 1.8) * uBounceIntensity);

        // Crisp solar specular disc & corona
        float sDot = max(dot(d, uSunDir), 0.0);
        float sunCore = pow(max(sDot, 1e-5), 140.0) * uSunIntensity;
        float sunGlow = pow(max(sDot, 1e-5), 12.0) * (uSunIntensity * 0.16);
        vec3 sun = uSunColor * (sunCore + sunGlow);

        // Subtle opposite cool cosmic fill so dark chrome never crushes to pure black
        float fillDot = max(dot(d, normalize(-uSunDir + vec3(0.2, 0.4, 0.3))), 0.0);
        vec3 cosmicFill = vec3(0.11, 0.16, 0.24) * (0.35 + 0.65 * fillDot);

        gl_FragColor = vec4(base + bounce + sun + cosmicFill, 1.0);
      }
    `,
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 24), mat);
  envScene.add(dome);

  const rt = pmrem.fromScene(envScene, 0.025);
  dome.geometry.dispose();
  mat.dispose();
  return rt.texture;
}

export function createOrbitalEnvironments(
  renderer: THREE.WebGLRenderer
): OrbitalEnvironments {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const jupiter = buildEnvTexture(pmrem, {
    zenith: new THREE.Color('#09101c'),
    horizon: new THREE.Color('#1a1c24'),
    nadir: new THREE.Color('#2c1c12'),
    sunDir: new THREE.Vector3(0.75, 0.52, 0.42),
    sunColor: new THREE.Color('#fff5e4'),
    sunIntensity: 4.5,
    bounceDir: new THREE.Vector3(-0.35, -0.32, -0.88),
    bounceColor: new THREE.Color('#e38d42'),
    bounceIntensity: 1.45,
  });

  const earth = buildEnvTexture(pmrem, {
    zenith: new THREE.Color('#060d19'),
    horizon: new THREE.Color('#13243b'),
    nadir: new THREE.Color('#1d4b78'),
    sunDir: new THREE.Vector3(0.68, 0.58, 0.44),
    sunColor: new THREE.Color('#f4f9ff'),
    sunIntensity: 4.4,
    bounceDir: new THREE.Vector3(0.1, -0.85, -0.52),
    bounceColor: new THREE.Color('#4ebeff'),
    bounceIntensity: 1.55,
  });

  const flare = buildEnvTexture(pmrem, {
    zenith: new THREE.Color('#140c10'),
    horizon: new THREE.Color('#2c1714'),
    nadir: new THREE.Color('#30120c'),
    sunDir: new THREE.Vector3(-0.55, 0.36, -0.75),
    sunColor: new THREE.Color('#ff9d52'),
    sunIntensity: 5.5,
    bounceDir: new THREE.Vector3(0.42, -0.3, 0.85),
    bounceColor: new THREE.Color('#d94b26'),
    bounceIntensity: 1.35,
  });

  pmrem.dispose();

  return {
    jupiter,
    earth,
    flare,
    dispose: () => {
      jupiter.dispose();
      earth.dispose();
      flare.dispose();
    },
  };
}

export function getEnvForWeather(
  envs: OrbitalEnvironments,
  weather: WeatherMode
): THREE.Texture {
  return envs[weather];
}
