import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export interface PostProcessingRig {
  composer: EffectComposer;
  bloomPass: UnrealBloomPass;
  anamorphicPass: ShaderPass;
  resize: (width: number, height: number, pixelRatio: number) => void;
  update: (time: number, brakingWeight: number, speedMultiplier: number) => void;
  dispose: () => void;
}

/**
 * Custom Anamorphic Deep-Space ShaderPass (linear HDR before OutputPass, pure GLSL ES 1.00):
 * - Silky-smooth continuous horizontal anamorphic optical streak on brightest specular / drive / star peaks
 * - Gentle cinematic edge vignette
 * - Ultra-fine photographic sensor grain
 * - Strict Chrome Metal ANGLE safety (zero GLSL3-only functions, clamped HDR range)
 */
const AnamorphicSpaceShader = {
  name: 'AnamorphicSpaceShader',
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1440, 810) },
    uTime: { value: 0 },
    uStreakStrength: { value: 0.14 },
    uStreakTint: { value: new THREE.Color('#78bfff') },
    uVignette: { value: 0.24 },
    uGrain: { value: 0.008 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uStreakStrength;
    uniform vec3 uStreakTint;
    uniform float uVignette;
    uniform float uGrain;

    varying vec2 vUv;

    float luma(vec3 c) {
      return dot(c, vec3(0.2126, 0.7152, 0.0722));
    }

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    vec3 safeColor(vec3 c) {
      return clamp(c, vec3(0.0), vec3(8.0));
    }

    void main() {
      vec4 baseSample = texture2D(tDiffuse, vUv);
      vec3 col = safeColor(baseSample.rgb);

      // Continuous, smooth 10-tap linear horizontal anamorphic optical streak (ZERO discrete dot beads!)
      vec2 texel = vec2(1.0 / max(uResolution.x, 1.0), 1.0 / max(uResolution.y, 1.0));
      vec3 streak = vec3(0.0);
      const float threshold = 0.96;

      for (int i = 1; i <= 10; i++) {
        float fi = float(i);
        float offset = fi * 2.1 * texel.x;
        float weight = exp(-fi * 0.27) * 0.085;

        vec3 sL = safeColor(texture2D(tDiffuse, vec2(clamp(vUv.x - offset, 0.001, 0.999), vUv.y)).rgb);
        vec3 sR = safeColor(texture2D(tDiffuse, vec2(clamp(vUv.x + offset, 0.001, 0.999), vUv.y)).rgb);

        float bL = smoothstep(threshold, threshold + 1.2, luma(sL));
        float bR = smoothstep(threshold, threshold + 1.2, luma(sR));

        streak += (sL * bL + sR * bR) * weight;
      }

      col += streak * uStreakTint * uStreakStrength;

      // Gentle cinematic vignette
      vec2 dc = vUv - vec2(0.5);
      float r2 = dot(dc, dc);
      float vig = clamp(1.0 - r2 * uVignette * 2.1, 0.64, 1.0);
      col *= vig;

      // Ultra-fine photographic grain
      float g = hash12(gl_FragCoord.xy + vec2(fract(uTime * 17.3) * 191.0, fract(uTime * 9.7) * 137.0)) - 0.5;
      col = max(col + vec3(g * uGrain), vec3(0.0));

      gl_FragColor = vec4(col, baseSample.a);
    }
  `,
};

export function createPostProcessing(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
): PostProcessingRig {
  const width = Math.max(window.innerWidth, 1);
  const height = Math.max(window.innerHeight, 1);
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  // MSAA HalfFloatType RenderTarget (100% Chrome Metal safe: zero transmission > 0 in scene)
  const renderTarget = new THREE.WebGLRenderTarget(
    Math.floor(width * pixelRatio),
    Math.floor(height * pixelRatio),
    {
      type: THREE.HalfFloatType,
      samples: 4,
    },
  );

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Strictly high-threshold refined UnrealBloomPass (>= 0.90) -> crisp optical glow, ZERO whiteout!
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.24, // refined subtle glow
    0.38,
    0.92, // strictly >= 0.88
  );
  composer.addPass(bloomPass);

  const anamorphicPass = new ShaderPass(AnamorphicSpaceShader);
  anamorphicPass.uniforms.uResolution.value.set(width * pixelRatio, height * pixelRatio);
  composer.addPass(anamorphicPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  return {
    composer,
    bloomPass,
    anamorphicPass,
    resize: (w: number, h: number, pr: number) => {
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
      bloomPass.resolution.set(w, h);
      anamorphicPass.uniforms.uResolution.value.set(w * pr, h * pr);
    },
    update: (time: number, brakingWeight: number, speedMultiplier: number) => {
      anamorphicPass.uniforms.uTime.value = time;
      anamorphicPass.uniforms.uStreakStrength.value =
        0.13 + brakingWeight * 0.09 + Math.max(0, speedMultiplier - 1.0) * 0.015;
      anamorphicPass.uniforms.uStreakTint.value.setRGB(
        0.48 + brakingWeight * 0.28,
        0.74 - brakingWeight * 0.16,
        1.0,
      );
      bloomPass.strength = 0.23 + brakingWeight * 0.07;
    },
    dispose: () => {
      renderTarget.dispose();
      bloomPass.dispose();
      anamorphicPass.dispose();
      outputPass.dispose();
      composer.dispose();
    },
  };
}
