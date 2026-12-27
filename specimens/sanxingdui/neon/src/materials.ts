import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';

export interface BronzeShaderUniforms {
  uGildedMix: { value: number };
  uAwakenHeight: { value: number };
  uAwakenIntensity: { value: number };
  uScanActive: { value: number };
  uScanY: { value: number };
  uTime: { value: number };
}

export interface MaterialLibrary {
  uniforms: BronzeShaderUniforms;
  bronzeTree: THREE.MeshStandardMaterial;
  bronzeDark: THREE.MeshStandardMaterial;
  bronzeBird: THREE.MeshStandardMaterial;
  bronzeDragon: THREE.MeshStandardMaterial;
  bronzeEyeMask: THREE.MeshStandardMaterial;
  bronzePit: THREE.MeshStandardMaterial;
  goldMask: THREE.MeshStandardMaterial;
  brassInlay: THREE.MeshStandardMaterial;
  obsidianPlinth: THREE.MeshStandardMaterial;
  standMetal: THREE.MeshStandardMaterial;
  acrylicCutaway: THREE.MeshPhysicalMaterial;
  acrylicEdgeGlow: THREE.ShaderMaterial;
  soilStrata: THREE.MeshStandardMaterial;
  pitFloor: THREE.MeshStandardMaterial;
  ivoryTusk: THREE.MeshStandardMaterial;
  nephriteJade: THREE.MeshStandardMaterial;
  woodStake: THREE.MeshStandardMaterial;
  stringGrid: THREE.MeshBasicMaterial;
  lampBody: THREE.MeshStandardMaterial;
  lampHead: THREE.MeshStandardMaterial;
  lampEmissive: THREE.MeshBasicMaterial;
  lampBeam: THREE.ShaderMaterial;
  galleryFloor: THREE.MeshStandardMaterial;
}

function patchBronzeMaterial(
  mat: THREE.MeshStandardMaterial,
  uniforms: BronzeShaderUniforms,
  gildedTint: THREE.Color,
  enableEffects = true
): THREE.MeshStandardMaterial {
  mat.customProgramCacheKey = () =>
    `sanxingdui-bronze-${gildedTint.getHexString()}-${enableEffects ? 'fx' : 'base'}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGildedMix = uniforms.uGildedMix;
    shader.uniforms.uAwakenHeight = uniforms.uAwakenHeight;
    shader.uniforms.uAwakenIntensity = uniforms.uAwakenIntensity;
    shader.uniforms.uScanActive = uniforms.uScanActive;
    shader.uniforms.uScanY = uniforms.uScanY;
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uGildedTint = { value: gildedTint };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vSxdWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 sxdWp = modelMatrix * vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          sxdWp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        #endif
        vSxdWorldPos = sxdWp.xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vSxdWorldPos;
        uniform float uGildedMix;
        uniform float uAwakenHeight;
        uniform float uAwakenIntensity;
        uniform float uScanActive;
        uniform float uScanY;
        uniform float uTime;
        uniform vec3 uGildedTint;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float sxdLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        vec3 sxdNewlyCast = uGildedTint * (0.62 + 0.65 * clamp(sxdLum, 0.05, 1.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, sxdNewlyCast, clamp(uGildedMix, 0.0, 1.0));`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, clamp(roughnessFactor * 0.44 + 0.08, 0.18, 0.42), clamp(uGildedMix, 0.0, 1.0));`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.92, clamp(uGildedMix, 0.0, 1.0));`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        ${
          enableEffects
            ? `
        // Solar Awakening rising golden pulse (localized around Sacred Tree + sculpted detail preserved!)
        float sxdWaveDist = abs(vSxdWorldPos.y - uAwakenHeight);
        float sxdBand = exp(-pow(max(sxdWaveDist * 2.3, 1e-5), 2.0));
        float sxdTrail = smoothstep(uAwakenHeight + 0.32, uAwakenHeight - 1.5, vSxdWorldPos.y)
                       * smoothstep(uAwakenHeight - 2.4, uAwakenHeight - 0.25, vSxdWorldPos.y);
        float sxdRadialFocus = exp(-pow(max(length(vSxdWorldPos.xz) * 0.48, 1e-5), 2.0));
        float sxdDetailMod = 0.32 + 0.68 * clamp(sxdLum * 1.4, 0.0, 1.0);
        float sxdGoldPulse = (sxdBand * 0.62 + sxdTrail * 0.14) * clamp(uAwakenIntensity, 0.0, 1.0) * (0.28 + 0.72 * sxdRadialFocus) * sxdDetailMod;
        totalEmissiveRadiance += vec3(0.98, 0.72, 0.24) * sxdGoldPulse;

        // Subtle newly-cast gilded warm sheen without blowing out bloom
        totalEmissiveRadiance += vec3(0.11, 0.068, 0.015) * clamp(uGildedMix, 0.0, 1.0);

        // Excavation Night cyan-gold archaeological LiDAR scanline
        if (uScanActive > 0.01 && vSxdWorldPos.y > -0.15) {
          float sxdScanD = abs(vSxdWorldPos.y - uScanY);
          float sxdLine = exp(-pow(max(sxdScanD * 14.0, 1e-5), 2.0));
          float sxdHalo = exp(-pow(max(sxdScanD * 3.2, 1e-5), 2.0));
          float sxdGrid = smoothstep(0.95, 0.995, abs(sin(vSxdWorldPos.y * 26.0))) * 0.14;
          vec3 sxdScanCol = mix(vec3(0.26, 0.85, 0.90), vec3(0.96, 0.78, 0.36), 0.32);
          totalEmissiveRadiance += sxdScanCol * (sxdLine * 0.68 + sxdHalo * 0.14 + sxdGrid) * uScanActive;
        }
        `
            : `
        totalEmissiveRadiance += vec3(0.08, 0.05, 0.012) * clamp(uGildedMix, 0.0, 1.0);
        `
        }`
      );
  };

  return mat;
}

export function createMaterialLibrary(textures: ProceduralTextureSet): MaterialLibrary {
  const uniforms: BronzeShaderUniforms = {
    uGildedMix: { value: 0 },
    uAwakenHeight: { value: -5 },
    uAwakenIntensity: { value: 0 },
    uScanActive: { value: 0 },
    uScanY: { value: 1.5 },
    uTime: { value: 0 },
  };

  const bronzeTree = patchBronzeMaterial(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#a6cbb8'),
      map: textures.bronzeColor,
      bumpMap: textures.bronzeBump,
      bumpScale: 0.015,
      roughnessMap: textures.bronzeRoughness,
      roughness: 0.52,
      metalness: 0.58,
    }),
    uniforms,
    new THREE.Color('#e4b652'),
    true
  );

  const bronzeDark = patchBronzeMaterial(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#86ab98'),
      map: textures.bronzeColor,
      bumpMap: textures.bronzeBump,
      bumpScale: 0.018,
      roughnessMap: textures.bronzeRoughness,
      roughness: 0.58,
      metalness: 0.54,
    }),
    uniforms,
    new THREE.Color('#ca9838'),
    true
  );

  const bronzeBird = patchBronzeMaterial(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#c2d6b6'),
      map: textures.bronzeColor,
      bumpMap: textures.bronzeBump,
      bumpScale: 0.012,
      roughnessMap: textures.bronzeRoughness,
      roughness: 0.42,
      metalness: 0.64,
    }),
    uniforms,
    new THREE.Color('#f4ce6a'),
    true
  );

  const bronzeDragon = patchBronzeMaterial(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#9ec4b0'),
      map: textures.bronzeColor,
      bumpMap: textures.bronzeBump,
      bumpScale: 0.016,
      roughnessMap: textures.bronzeRoughness,
      roughness: 0.46,
      metalness: 0.62,
    }),
    uniforms,
    new THREE.Color('#eabe5a'),
    true
  );

  const bronzeEyeMask = patchBronzeMaterial(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#a4cab8'),
      map: textures.bronzeColor,
      bumpMap: textures.bronzeBump,
      bumpScale: 0.016,
      roughnessMap: textures.bronzeRoughness,
      roughness: 0.48,
      metalness: 0.60,
    }),
    uniforms,
    new THREE.Color('#e8bc58'),
    true
  );

  const bronzePit = patchBronzeMaterial(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#8cb5a0'),
      map: textures.bronzeColor,
      bumpMap: textures.bronzeBump,
      bumpScale: 0.016,
      roughnessMap: textures.bronzeRoughness,
      roughness: 0.64,
      metalness: 0.50,
    }),
    uniforms,
    new THREE.Color('#d6a648'),
    false
  );

  const goldMask = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f7d574'),
    map: textures.goldColor,
    bumpMap: textures.goldBump,
    bumpScale: 0.012,
    roughnessMap: textures.goldRoughness,
    roughness: 0.35,
    metalness: 0.82,
    emissive: new THREE.Color('#422906'),
    emissiveIntensity: 0.20,
  });

  const brassInlay = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cfa454'),
    roughness: 0.34,
    metalness: 0.88,
    bumpMap: textures.plinthMeanderBump,
    bumpScale: 0.012,
  });

  const obsidianPlinth = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#222429'),
    map: textures.obsidianColor,
    bumpMap: textures.obsidianBump,
    bumpScale: 0.008,
    roughness: 0.42,
    metalness: 0.22,
  });

  const standMetal = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2a2824'),
    roughness: 0.46,
    metalness: 0.78,
  });

  // Anti-reflective Fresnel acrylic cutaway — strictly transmission: 0 & depthWrite: false!
  const acrylicCutaway = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#cde6e8'),
    transparent: true,
    opacity: 0.11,
    transmission: 0,
    depthWrite: false,
    roughness: 0.08,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    side: THREE.FrontSide,
  });

  const acrylicEdgeGlow = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color('#8cd3d6') },
      uOpacity: { value: 0.28 },
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        float ndv = clamp(abs(dot(normalize(vNormalW), normalize(vViewDir))), 0.0, 1.0);
        float fresnel = pow(max(1.0 - ndv, 1e-5), 2.8);
        gl_FragColor = vec4(uColor, fresnel * uOpacity);
      }
    `,
  });

  const soilStrata = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c8b8a4'),
    map: textures.soilStrataColor,
    bumpMap: textures.soilStrataBump,
    bumpScale: 0.032,
    roughness: 0.92,
    metalness: 0.02,
  });

  const pitFloor = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#bda68e'),
    map: textures.pitFloorColor,
    bumpMap: textures.pitFloorBump,
    bumpScale: 0.028,
    roughness: 0.94,
    metalness: 0.02,
  });

  const ivoryTusk = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f0e4cc'),
    map: textures.ivoryColor,
    bumpMap: textures.ivoryBump,
    bumpScale: 0.014,
    roughness: 0.56,
    metalness: 0.04,
  });

  const nephriteJade = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#95c4a8'),
    map: textures.jadeColor,
    roughness: 0.28,
    metalness: 0.08,
    emissive: new THREE.Color('#163024'),
    emissiveIntensity: 0.14,
  });

  const woodStake = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8c6844'),
    roughness: 0.86,
    metalness: 0.02,
  });

  const stringGrid = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#efeae0'),
    transparent: true,
    opacity: 0.82,
  });

  const lampBody = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#343940'),
    roughness: 0.45,
    metalness: 0.72,
  });

  const lampHead = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d29a2e'),
    roughness: 0.38,
    metalness: 0.48,
  });

  const lampEmissive = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffebc2'),
  });

  const lampBeam = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color('#ffe2a8') },
      uIntensity: { value: 0.16 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        float fade = smoothstep(0.0, 0.85, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float edge = pow(max(abs(dot(normalize(vNormalW), normalize(vViewDir))), 1e-5), 1.4);
        gl_FragColor = vec4(uColor, fade * edge * uIntensity);
      }
    `,
  });

  const galleryFloor = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#090b0e'),
    roughness: 0.88,
    metalness: 0.08,
  });

  return {
    uniforms,
    bronzeTree,
    bronzeDark,
    bronzeBird,
    bronzeDragon,
    bronzeEyeMask,
    bronzePit,
    goldMask,
    brassInlay,
    obsidianPlinth,
    standMetal,
    acrylicCutaway,
    acrylicEdgeGlow,
    soilStrata,
    pitFloor,
    ivoryTusk,
    nephriteJade,
    woodStake,
    stringGrid,
    lampBody,
    lampHead,
    lampEmissive,
    lampBeam,
    galleryFloor,
  };
}
