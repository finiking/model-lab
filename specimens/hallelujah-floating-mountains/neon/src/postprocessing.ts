import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SharedUniforms } from './types';

export interface PostPipeline {
  composer: EffectComposer;
  bloomPass: UnrealBloomPass;
  atmospherePass: ShaderPass;
  resize: (width: number, height: number, pixelRatio: number) => void;
  updateSunScreen: (camera: THREE.PerspectiveCamera) => void;
  render: () => void;
}

const ATMOSPHERE_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uSunScreenPos: { value: new THREE.Vector2(0.7, 0.72) },
    uSunScreenVis: { value: 0.6 },
    uGodRayStrength: { value: 0.24 },
    uGodRayColor: { value: new THREE.Color('#ffd38a') },
    uNightMix: { value: 0.0 },
    uSunsetMix: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D tDiffuse;
    uniform vec2 uSunScreenPos;
    uniform float uSunScreenVis;
    uniform float uGodRayStrength;
    uniform vec3 uGodRayColor;
    uniform float uNightMix;
    uniform float uSunsetMix;

    varying vec2 vUv;

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = base.rgb;

      // Subtle screen-space radial volumetric god-ray scatter toward projected sun position
      if (uSunScreenVis > 0.01 && uGodRayStrength > 0.005) {
        vec2 delta = (uSunScreenPos - vUv) * 0.048;
        vec2 sampleUv = vUv;
        float decay = 1.0;
        vec3 rayAccum = vec3(0.0);

        for (int i = 0; i < 8; i++) {
          sampleUv += delta;
          vec2 clamped = clamp(sampleUv, vec2(0.001), vec2(0.999));
          vec3 s = texture2D(tDiffuse, clamped).rgb;
          float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
          float brightMask = smoothstep(0.62, 1.35, lum);
          rayAccum += s * brightMask * decay;
          decay *= 0.84;
        }
        float sunProximity = exp(-length(vUv - uSunScreenPos) * 1.35);
        col += (rayAccum / 8.0) * uGodRayColor * uGodRayStrength * uSunScreenVis * (0.48 + 0.52 * sunProximity);
      }

      // Subtle aerial warmth & cinematic filmic contrast without crushing shadow detail
      float dayWeight = clamp(1.0 - uNightMix - uSunsetMix, 0.0, 1.0);
      vec3 gradeTint = vec3(1.015, 1.005, 0.985) * dayWeight
                     + vec3(0.95, 1.01, 1.07) * uNightMix
                     + vec3(1.05, 0.98, 0.94) * uSunsetMix;
      col *= gradeTint;

      // Restrained natural cinema vignette
      vec2 centered = vUv * 2.0 - 1.0;
      float vig = 1.0 - dot(centered * vec2(0.82, 0.95), centered * vec2(0.82, 0.95)) * 0.20;
      col *= clamp(vig, 0.74, 1.0);

      gl_FragColor = vec4(max(col, vec3(0.0)), base.a);
    }
  `,
};

export function createPostPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  shared: SharedUniforms,
  width: number,
  height: number,
  pixelRatio: number
): PostPipeline {
  // Chrome Metal safe MSAA HDR render target (strictly zero transmission materials in scene)
  const renderTarget = new THREE.WebGLRenderTarget(
    Math.max(1, Math.floor(width * pixelRatio)),
    Math.max(1, Math.floor(height * pixelRatio)),
    {
      type: THREE.HalfFloatType,
      samples: 4,
      depthBuffer: true,
    }
  );

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Restrained high-threshold UnrealBloomPass (>= 0.88 threshold strictly, zero whiteout)
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.34, // strength (adjusted smoothly per mood)
    0.58, // radius
    0.90  // threshold >= 0.88
  );
  composer.addPass(bloomPass);

  const atmospherePass = new ShaderPass(ATMOSPHERE_GRADE_SHADER);
  atmospherePass.uniforms.uNightMix = shared.uNightMix;
  atmospherePass.uniforms.uSunsetMix = shared.uSunsetMix;
  composer.addPass(atmospherePass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const sunWorldTemp = new THREE.Vector3();
  const sunNdcTemp = new THREE.Vector3();
  const camFwd = new THREE.Vector3();

  const updateSunScreen = (cam: THREE.PerspectiveCamera) => {
    cam.getWorldDirection(camFwd);
    const alignment = camFwd.dot(shared.uSunDir.value);
    sunWorldTemp.copy(cam.position).addScaledVector(shared.uSunDir.value, 500);
    sunNdcTemp.copy(sunWorldTemp).project(cam);

    atmospherePass.uniforms.uSunScreenPos.value.set(
      sunNdcTemp.x * 0.5 + 0.5,
      sunNdcTemp.y * 0.5 + 0.5
    );
    // Smoothly enable screen-space rays when sun lies roughly ahead of camera
    const vis = THREE.MathUtils.smoothstep(alignment, -0.05, 0.55);
    atmospherePass.uniforms.uSunScreenVis.value = vis;
  };

  const resize = (w: number, h: number, pr: number) => {
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  };

  renderer.info.autoReset = false;

  const render = () => {
    renderer.info.reset();
    composer.render();
  };

  return {
    composer,
    bloomPass,
    atmospherePass,
    resize,
    updateSunScreen,
    render,
  };
}
