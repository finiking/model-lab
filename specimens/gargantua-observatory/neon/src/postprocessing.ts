import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';

export interface PostPipeline {
  composer: EffectComposer;
  bloomPass: UnrealBloomPass;
  anamorphicPass: ShaderPass;
  fxaaPass: ShaderPass;
  getSceneRenderStats: () => { drawCalls: number; triangles: number };
  resize: (width: number, height: number, dpr: number) => void;
  update: (simTime: number, blueshiftMix: number, nightMix: number, surgeIntensity: number) => void;
  dispose: () => void;
}

const AnamorphicCinemaShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1440, 810) },
    uTime: { value: 0 },
    uGlareTint: { value: new THREE.Color('#f2a83b') },
    uGlareStrength: { value: 0.22 },
    uGrainStrength: { value: 0.015 },
    uVignette: { value: 0.22 },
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
    uniform vec2 uResolution;
    uniform float uTime;
    uniform vec3 uGlareTint;
    uniform float uGlareStrength;
    uniform float uGrainStrength;
    uniform float uVignette;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    float luma(vec3 c) {
      return dot(c, vec3(0.2126, 0.7152, 0.0722));
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = base.rgb;

      // Subtle 70mm IMAX horizontal anamorphic lens glare on super-bright HDR crests only
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      vec3 streak = vec3(0.0);
      float weights[5];
      weights[0] = 0.30;
      weights[1] = 0.22;
      weights[2] = 0.16;
      weights[3] = 0.10;
      weights[4] = 0.06;

      for (int i = 1; i <= 4; i++) {
        float off = float(i) * 5.5 * texel.x;
        vec3 sL = texture2D(tDiffuse, vec2(clamp(vUv.x - off, 0.001, 0.999), vUv.y)).rgb;
        vec3 sR = texture2D(tDiffuse, vec2(clamp(vUv.x + off, 0.001, 0.999), vUv.y)).rgb;
        float bL = smoothstep(0.92, 1.85, luma(sL));
        float bR = smoothstep(0.92, 1.85, luma(sR));
        streak += (sL * bL + sR * bR) * weights[i];
      }

      col += streak * uGlareTint * uGlareStrength;

      // Gentle theatrical vignette keeping focus framed on Gargantua & Cooper Station
      vec2 centered = (vUv - 0.5) * vec2(1.12, 1.0);
      float vig = 1.0 - smoothstep(0.45, 0.95, length(centered)) * uVignette;
      col *= vig;

      // Fine 70mm film grain
      float grain = (hash12(gl_FragCoord.xy + fract(uTime * 17.3) * 100.0) - 0.5) * uGrainStrength;
      col = max(col + grain, vec3(0.0));

      gl_FragColor = vec4(col, base.a);
    }
  `,
};

export function createPostPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  width: number,
  height: number,
  dpr: number
): PostPipeline {
  // Chrome Metal safe HalfFloat render target (samples: 0 -> zero MSAA/Metal resolve warnings!)
  const renderTarget = new THREE.WebGLRenderTarget(
    Math.max(1, Math.floor(width * dpr)),
    Math.max(1, Math.floor(height * dpr)),
    {
      type: THREE.HalfFloatType,
      samples: 0,
    }
  );

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(dpr);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  let lastSceneDrawCalls = 0;
  let lastSceneTriangles = 0;
  const origRender = renderPass.render.bind(renderPass);
  renderPass.render = (r, wb, rb, dt, maskActive) => {
    origRender(r, wb, rb, dt, maskActive);
    lastSceneDrawCalls = r.info.render.calls;
    lastSceneTriangles = r.info.render.triangles;
  };
  composer.addPass(renderPass);

  // High-threshold Bloom (>= 0.88 strictly, zero whiteout!)
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.34, // crisp selective HDR aura
    0.46, // radius
    0.90  // threshold (>= 0.88!)
  );
  composer.addPass(bloomPass);

  // Anamorphic golden glare + subtle 70mm grain pass (runs in linear HDR before tone-map)
  const anamorphicPass = new ShaderPass(AnamorphicCinemaShader);
  anamorphicPass.uniforms.uResolution.value.set(width * dpr, height * dpr);
  composer.addPass(anamorphicPass);

  // Proper ACESFilmicToneMapping + sRGB OutputPass
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // Crisp post-tonemap FXAA anti-aliasing (zero Metal MSAA issues)
  const fxaaPass = new ShaderPass(FXAAShader);
  fxaaPass.uniforms.resolution.value.set(1 / (width * dpr), 1 / (height * dpr));
  composer.addPass(fxaaPass);

  const goldTint = new THREE.Color('#f2a83b');
  const blueTint = new THREE.Color('#6bc6ff');
  const coralTint = new THREE.Color('#e88b48');

  const resize = (w: number, h: number, newDpr: number) => {
    composer.setPixelRatio(newDpr);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
    anamorphicPass.uniforms.uResolution.value.set(w * newDpr, h * newDpr);
    fxaaPass.uniforms.resolution.value.set(1 / Math.max(1, w * newDpr), 1 / Math.max(1, h * newDpr));
  };

  const update = (simTime: number, blueshiftMix: number, nightMix: number, surgeIntensity: number) => {
    anamorphicPass.uniforms.uTime.value = simTime;
    const tint = goldTint
      .clone()
      .lerp(blueTint, Math.max(blueshiftMix, surgeIntensity * 0.45))
      .lerp(coralTint, nightMix * 0.45);
    anamorphicPass.uniforms.uGlareTint.value.copy(tint);
    anamorphicPass.uniforms.uGlareStrength.value = 0.21 + surgeIntensity * 0.24 + blueshiftMix * 0.06;

    // Keep threshold strictly >= 0.88 at all times
    bloomPass.threshold = 0.90;
    bloomPass.strength = 0.34 + surgeIntensity * 0.14 + nightMix * 0.10;
  };

  const dispose = () => {
    renderTarget.dispose();
    bloomPass.dispose();
    composer.dispose();
  };

  return {
    composer,
    bloomPass,
    anamorphicPass,
    fxaaPass,
    getSceneRenderStats: () => ({
      drawCalls: lastSceneDrawCalls,
      triangles: lastSceneTriangles,
    }),
    resize,
    update,
    dispose,
  };
}
