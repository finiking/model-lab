import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { MoodPresetConfig } from './moods';

export interface PostPipeline {
  composer: EffectComposer;
  bloomPass: UnrealBloomPass;
  gradePass: ShaderPass;
  resize: (width: number, height: number, pixelRatio: number) => void;
  updateMood: (mood: MoodPresetConfig, resonance: number, simTime: number) => void;
}

const InkMistGradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uVignetteStrength: { value: 0.34 },
    uVignetteTint: { value: new THREE.Color('#140c16') },
    uGradeTint: { value: new THREE.Color('#ffcb85') },
    uGradeAmount: { value: 0.08 },
    uSaturation: { value: 1.08 },
    uResonance: { value: 0.0 },
    uTime: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignetteStrength;
    uniform vec3 uVignetteTint;
    uniform vec3 uGradeTint;
    uniform float uGradeAmount;
    uniform float uSaturation;
    uniform float uResonance;
    uniform float uTime;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      // Restrained saturation calibration (rich dawn/night, refined Song ink scroll in ink mood)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      // Gentle atmospheric golden-mist warmth or ink-paper tone wash
      vec3 graded = mix(col, col * uGradeTint * 1.18, uGradeAmount);
      col = graded;

      // Subtle radial golden shimmer bloom lift during Space ceremonial alignment
      vec2 centered = vUv - vec2(0.5);
      float dist = length(centered * vec2(1.18, 1.0));
      float centerGlow = exp(-dist * dist * 4.5) * uResonance * 0.035;
      col += vec3(1.0, 0.84, 0.48) * centerGlow;

      // Subtle ink-wash vignette framing edges without darkening center
      float vig = smoothstep(0.42, 1.08, dist);
      col = mix(col, uVignetteTint, vig * uVignetteStrength);

      // Ultra-subtle cinema grain to prevent sky gradient banding
      float grain = (hash12(vUv * 1200.0 + fract(uTime * 0.17)) - 0.5) * 0.011;
      col = clamp(col + vec3(grain), 0.0, 1.0);

      gl_FragColor = vec4(col, tex.a);
    }
  `,
};

export function createPostPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  width: number,
  height: number
): PostPipeline {
  // Chrome Metal safety: standard HalfFloat render target (NO transmission materials in scene)
  const renderTarget = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });

  const composer = new EffectComposer(renderer, renderTarget);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Restrained UnrealBloomPass: threshold strictly >= 0.88 to prevent whiteout!
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.36, 0.55, 0.9);
  composer.addPass(bloomPass);

  // ACES Filmic tone mapping + sRGB output pass
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // Atmospheric golden-mist & subtle ink-wash vignette pass in sRGB space
  const gradePass = new ShaderPass(InkMistGradeShader);
  composer.addPass(gradePass);

  const resize = (w: number, h: number, pixelRatio: number) => {
    composer.setPixelRatio(pixelRatio);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  };

  const updateMood = (mood: MoodPresetConfig, resonance: number, simTime: number) => {
    const resSmooth = resonance * resonance * (3 - 2 * resonance);
    // Guarantee threshold stays strictly >= 0.88 at all times
    bloomPass.threshold = Math.max(0.88, mood.bloomThreshold - resSmooth * 0.008);
    bloomPass.strength = mood.bloomStrength + resSmooth * 0.065;
    bloomPass.radius = mood.bloomRadius;

    gradePass.uniforms.uVignetteStrength.value = mood.vignetteStrength;
    gradePass.uniforms.uVignetteTint.value.copy(mood.vignetteTint);
    gradePass.uniforms.uGradeTint.value.copy(mood.warmGradeTint);
    gradePass.uniforms.uGradeAmount.value = mood.warmGradeAmount;
    gradePass.uniforms.uSaturation.value = mood.saturation;
    gradePass.uniforms.uResonance.value = resSmooth;
    gradePass.uniforms.uTime.value = simTime;
  };

  return { composer, bloomPass, gradePass, resize, updateMood };
}
