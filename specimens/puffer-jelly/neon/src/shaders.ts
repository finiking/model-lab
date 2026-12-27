import * as THREE from 'three';
import { ColourwaySpec } from './palettes';

export interface JellyUniforms {
  uInflation: { value: number };
  uTime: { value: number };
  uHappy: { value: number };
  uDorsalBase: { value: THREE.Color };
  uDorsalDeep: { value: THREE.Color };
  uSssGlow: { value: THREE.Color };
  uAirSacCore: { value: THREE.Color };
  uSpotColor: { value: THREE.Color };
  uSpotHalo: { value: THREE.Color };
  uBellyColor: { value: THREE.Color };
  uBellyPearl: { value: THREE.Color };
  uCheekBlush: { value: THREE.Color };
}

export interface SpineUniforms {
  uInflation: { value: number };
  uTime: { value: number };
  uSpineBase: { value: THREE.Color };
  uSpineTip: { value: THREE.Color };
  uSpineRim: { value: THREE.Color };
}

export interface FinUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: { value: number };
  uFlutterFreq: { value: number };
  uFlutterAmp: { value: number };
  uFinBase: { value: THREE.Color };
  uFinVein: { value: THREE.Color };
  uFinEdge: { value: THREE.Color };
  uInflation: { value: number };
}

/**
 * Creates the custom stretching-gelatin translucent pufferfish skin material.
 * Strictly Chrome Metal SAFE: uses MeshPhysicalMaterial with transmission = 0
 * plus custom onBeforeCompile GLSL implementing analytical Snell refraction of
 * the warm-cream studio cyclorama, inflation-coupled subsurface scattering,
 * visible luminous internal air-sac shimmer, parallax dorsal chromatophore spots,
 * pearlescent belly sheen, rosy blush cheeks, and crisp wet softbox clearcoat.
 */
export function createJellySkinMaterial(palette: ColourwaySpec): {
  material: THREE.MeshPhysicalMaterial;
  uniforms: JellyUniforms;
  applyPalette: (p: ColourwaySpec) => void;
} {
  const uniforms: JellyUniforms = {
    uInflation: { value: 0 },
    uTime: { value: 0 },
    uHappy: { value: 0 },
    uDorsalBase: { value: new THREE.Color(palette.dorsalBase) },
    uDorsalDeep: { value: new THREE.Color(palette.dorsalDeep) },
    uSssGlow: { value: new THREE.Color(palette.sssGlow) },
    uAirSacCore: { value: new THREE.Color(palette.airSacCore) },
    uSpotColor: { value: new THREE.Color(palette.spotColor) },
    uSpotHalo: { value: new THREE.Color(palette.spotHalo) },
    uBellyColor: { value: new THREE.Color(palette.bellyColor) },
    uBellyPearl: { value: new THREE.Color(palette.bellyPearl) },
    uCheekBlush: { value: new THREE.Color(palette.cheekBlush) },
  };

  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    roughness: 0.14,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    ior: 1.44,
    reflectivity: 0.85,
    envMapIntensity: 0.78,
  });

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        attribute vec3 aUnitDir;
        varying vec3 vUnitDir;
        varying vec3 vObjPos;
        varying vec3 vWorldNormalCustom;
        varying vec3 vWorldPosCustom;
        `
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vUnitDir = aUnitDir;
        vObjPos = position;
        vWorldNormalCustom = normalize(mat3(modelMatrix) * objectNormal);
        vWorldPosCustom = (modelMatrix * vec4(position, 1.0)).xyz;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uInflation;
        uniform float uTime;
        uniform float uHappy;
        uniform vec3 uDorsalBase;
        uniform vec3 uDorsalDeep;
        uniform vec3 uSssGlow;
        uniform vec3 uAirSacCore;
        uniform vec3 uSpotColor;
        uniform vec3 uSpotHalo;
        uniform vec3 uBellyColor;
        uniform vec3 uBellyPearl;
        uniform vec3 uCheekBlush;

        varying vec3 vUnitDir;
        varying vec3 vObjPos;
        varying vec3 vWorldNormalCustom;
        varying vec3 vWorldPosCustom;

        float pjHash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float pjNoise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(pjHash(i + vec3(0,0,0)), pjHash(i + vec3(1,0,0)), f.x),
                mix(pjHash(i + vec3(0,1,0)), pjHash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(pjHash(i + vec3(0,0,1)), pjHash(i + vec3(1,0,1)), f.x),
                mix(pjHash(i + vec3(0,1,1)), pjHash(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }

        // Smooth organic spherical spot kernel
        float pjSpot(vec3 dir, vec3 center, float radius) {
          float d = distance(dir, normalize(center));
          return 1.0 - smoothstep(radius * 0.42, radius, d);
        }

        // Analytical studio warm-cream cyclorama backdrop in linear sRGB along refracted ray
        vec3 sampleStudioBackdrop(vec3 rayDir) {
          float h = clamp(rayDir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 floorCream = vec3(0.81, 0.76, 0.67);
          vec3 topCream = vec3(0.91, 0.88, 0.82);
          vec3 bg = mix(floorCream, topCream, smoothstep(0.18, 0.82, h));
          // Overhead softbox luminous refracted highlight inside jelly
          float sb1 = smoothstep(0.55, 0.96, dot(rayDir, normalize(vec3(-0.36, 0.78, 0.51))));
          float sb2 = smoothstep(0.62, 0.97, dot(rayDir, normalize(vec3(0.54, 0.66, -0.52))));
          bg += vec3(0.55, 0.52, 0.46) * sb1 + vec3(0.38, 0.42, 0.46) * sb2;
          return bg;
        }
        `
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        vec3 uDir = normalize(vUnitDir);
        vec3 wNorm = normalize(vWorldNormalCustom);
        vec3 wView = normalize(cameraPosition - vWorldPosCustom);

        // Subtle view-parallax offset so chromatophore spots float gently beneath clear jelly coat
        vec3 spotDir = normalize(uDir - wView * (0.028 + 0.015 * uInflation));

        // Organic dorsal-to-belly contour (rich dorsal jewel coat wrapping warmly down flanks!)
        float cheekArch = exp(-pow((uDir.z - 0.52) * 2.2, 2.0)) * 0.12;
        float dorsalLine = -0.20 + cheekArch + 0.035 * sin(uDir.z * 6.5) * cos(uDir.x * 4.0);
        float dorsalMask = smoothstep(dorsalLine - 0.16, dorsalLine + 0.24, uDir.y);

        // Rich top crown jewel saturation
        float crownRich = smoothstep(0.10, 0.88, uDir.y);
        vec3 dorsalCol = mix(uDorsalBase, uDorsalDeep, crownRich * 0.52);

        // Cute symmetrical spotted dwarf puffer dorsal markings (organic saddle + round freckles)
        vec3 symDir = vec3(abs(spotDir.x), spotDir.y, spotDir.z);
        float spotScale = mix(1.04, 0.92, uInflation);
        float spots = 0.0;
        spots = max(spots, pjSpot(symDir, vec3(0.0,  0.86,  0.42), 0.22 * spotScale)); // cute forehead crown spot
        spots = max(spots, pjSpot(symDir, vec3(0.34, 0.84,  0.22), 0.18 * spotScale));
        spots = max(spots, pjSpot(symDir, vec3(0.56, 0.68,  0.28), 0.17 * spotScale));
        spots = max(spots, pjSpot(symDir, vec3(0.18, 0.94, -0.14), 0.25 * spotScale)); // dorsal saddle
        spots = max(spots, pjSpot(symDir, vec3(0.52, 0.72, -0.22), 0.21 * spotScale));
        spots = max(spots, pjSpot(symDir, vec3(0.76, 0.42, -0.06), 0.18 * spotScale));
        spots = max(spots, pjSpot(symDir, vec3(0.32, 0.74, -0.56), 0.21 * spotScale));
        spots = max(spots, pjSpot(symDir, vec3(0.60, 0.42, -0.52), 0.17 * spotScale));
        spots = max(spots, pjSpot(symDir, vec3(0.15, 0.56, -0.80), 0.18 * spotScale));
        spots = max(spots, pjSpot(symDir, vec3(0.74, 0.24,  0.34), 0.14 * spotScale));
        spots = max(spots, pjSpot(symDir, vec3(0.45, 0.54,  0.62), 0.13 * spotScale));

        // Organic ink-in-gelatin edge softness via gentle 3D noise
        float nSoft = pjNoise(spotDir * 9.5) * 0.15;
        float spotMask = smoothstep(0.22, 0.64, spots + nSoft - 0.06) * smoothstep(-0.18, 0.12, uDir.y);
        float haloMask = smoothstep(0.08, 0.50, spots + nSoft * 0.7) * smoothstep(-0.20, 0.10, uDir.y);

        // Spots stay richly distinct both calm AND puffed (translucent stretched caramel/berry/cobalt)
        float spotStrength = mix(0.95, 0.76, uInflation);
        dorsalCol = mix(dorsalCol, uSpotHalo, haloMask * 0.48 * spotStrength);
        dorsalCol = mix(dorsalCol, uSpotColor, spotMask * 0.85 * spotStrength);

        // Creamy pearlescent belly with faint vertical jelly pleat ribs that smooth out when puffed
        float bellyPleats = 0.5 + 0.5 * sin(uDir.x * 26.0);
        float pleatVis = (1.0 - uInflation) * 0.04 * (1.0 - dorsalMask);
        vec3 bellyCol = mix(uBellyColor, uBellyPearl, 0.25 + 0.22 * uInflation - pleatVis * bellyPleats);

        vec3 baseAlbed = mix(bellyCol, dorsalCol, dorsalMask);

        // Adorable rosy blush cheeks below the eyes (intensify when puffed or happy!)
        vec3 cheekL = normalize(vec3(0.58, -0.02, 0.78));
        float cheekD = distance(vec3(abs(uDir.x), uDir.y, uDir.z), cheekL);
        float blush = (1.0 - smoothstep(0.06, 0.30, cheekD)) * (0.56 + 0.22 * uInflation + 0.22 * uHappy);
        baseAlbed = mix(baseAlbed, uCheekBlush, clamp(blush, 0.0, 0.82));

        // Slight luminous thinning as balloon stretches without washing out jewel color!
        baseAlbed = mix(baseAlbed, mix(baseAlbed, uSssGlow, 0.38), uInflation * 0.26);

        diffuseColor.rgb = baseAlbed;
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        // Calm jelly has supple dimpled sheen; inflated balloon stretches taut & glass-slick!
        float dimpleNoise = pjNoise(vUnitDir * 14.0);
        float calmDimple = (1.0 - uInflation) * dimpleNoise * 0.075;
        roughnessFactor = clamp(mix(0.16, 0.055, uInflation) + calmDimple, 0.04, 0.28);
        `
      )
      .replace(
        '#include <transmission_fragment>',
        /* glsl */ `
        #include <transmission_fragment>
        {
          vec3 wN = normalize(vWorldNormalCustom);
          vec3 wV = normalize(cameraPosition - vWorldPosCustom);
          float NdotV = clamp(dot(wN, wV), 0.0, 1.0);
          float fresnel = pow(1.0 - NdotV, 2.4);

          // 1) Beer-Lambert jewel-gelatin analytical Snell refraction of warm studio cyclorama
          vec3 refrRay = refract(-wV, wN, 1.0 / mix(1.38, 1.26, uInflation));
          vec3 studioRefract = sampleStudioBackdrop(refrRay) * 0.76;

          float bellyFactor = 1.0 - smoothstep(-0.30, 0.14, vUnitDir.y);
          // Thicker optical path in center -> rich jewel color; thinner stretched balloon rim -> glowing crystal!
          float pathThickness = mix(1.35, 0.62, uInflation) * (0.55 + 0.45 * NdotV);
          vec3 absorptionTint = mix(uDorsalBase, uBellyColor, bellyFactor * 0.65);
          vec3 beerFilter = exp(-(vec3(1.0) - clamp(absorptionTint, 0.08, 0.98)) * pathThickness * 2.15);
          vec3 transmitted = studioRefract * mix(beerFilter, uSssGlow, 0.28 + 0.24 * uInflation);

          // 2) Visible luminous internal air-sac shimmer inside the stretched crystal balloon!
          // Softly glows from within as a warm jewel-tinted halo when inflated, without washing out albedo
          float innerSacMask = smoothstep(0.20, 0.88, NdotV) * smoothstep(0.12, 0.96, uInflation);
          float sacPulse = 0.92 + 0.08 * sin(uTime * 2.6 + vUnitDir.y * 4.2);
          float microSpeck = pow(pjNoise(vUnitDir * 19.0 - wV * 1.4 + vec3(0.0, uTime * 0.15, 0.0)), 6.5);
          vec3 airSacGlow = mix(uSssGlow, uAirSacCore, 0.45) * (0.16 * innerSacMask * sacPulse + 0.18 * microSpeck * (0.25 + 0.75 * uInflation));

          // 3) Dual-light Subsurface Scattering (overhead key + back-right rim) — deeply jewel tinted!
          vec3 keyDir = normalize(vec3(-4.2, 7.6, 5.2));
          vec3 rimDir = normalize(vec3(4.5, 5.4, -5.0));
          float keyBack = pow(clamp(dot(wV, -keyDir + wN * 0.48), 0.0, 1.0), 2.5);
          float rimBack = pow(clamp(dot(wV, -rimDir + wN * 0.52), 0.0, 1.0), 2.1);
          float wrapKey = clamp((dot(wN, keyDir) + 0.55) / 1.55, 0.0, 1.0);
          float wrapRim = clamp((dot(wN, rimDir) + 0.45) / 1.45, 0.0, 1.0);

          vec3 sssContrib = uSssGlow * (
            (keyBack * 0.34 + rimBack * 0.52) * mix(0.42, 0.92, uInflation) +
            (wrapKey * 0.08 + wrapRim * 0.10) * (0.45 + 0.55 * uInflation)
          );

          // 4) Pearlescent thin-film soap-balloon sheen at grazing curves & pearlescent belly
          float iriPhase = (1.0 - NdotV) * 5.0 + vUnitDir.y * 1.6 + uTime * 0.35;
          vec3 pearlRainbow = 0.5 + 0.5 * cos(iriPhase + vec3(0.0, 1.9, 3.8));
          float pearlAmt = fresnel * (0.09 + 0.16 * uInflation + 0.10 * bellyFactor);
          vec3 pearlSheen = mix(uBellyPearl, pearlRainbow, 0.42) * pearlAmt;

          // Blend sculpted PBR lit diffuse with Beer-Lambert jewel transmission BEFORE clearcoat & ACES!
          float transMix = clamp(mix(0.24, 0.52, uInflation) + fresnel * 0.18, 0.0, 0.60);
          totalDiffuse = mix(totalDiffuse * 0.84, transmitted, transMix);
          totalDiffuse += sssContrib * 0.46 + airSacGlow + pearlSheen;

          // Glowing jewel rim contour (luminous backlit gummy edge against warm cream!)
          totalDiffuse += mix(uSssGlow, uAirSacCore, 0.25) * fresnel * mix(0.16, 0.38, uInflation);
        }
        `
      );
  };

  material.customProgramCacheKey = () => 'puffer-jelly-skin-v2';

  const applyPalette = (p: ColourwaySpec) => {
    uniforms.uDorsalBase.value.set(p.dorsalBase);
    uniforms.uDorsalDeep.value.set(p.dorsalDeep);
    uniforms.uSssGlow.value.set(p.sssGlow);
    uniforms.uAirSacCore.value.set(p.airSacCore);
    uniforms.uSpotColor.value.set(p.spotColor);
    uniforms.uSpotHalo.value.set(p.spotHalo);
    uniforms.uBellyColor.value.set(p.bellyColor);
    uniforms.uBellyPearl.value.set(p.bellyPearl);
    uniforms.uCheekBlush.value.set(p.cheekBlush);
  };

  return { material, uniforms, applyPalette };
}

/**
 * Translucent glowing crystal-gelatin soft spines shader.
 * Base blends with skin colourway, tip glows like illuminated crystal dewdrop!
 */
export function createCrystalSpineMaterial(palette: ColourwaySpec): {
  material: THREE.MeshPhysicalMaterial;
  uniforms: SpineUniforms;
  applyPalette: (p: ColourwaySpec) => void;
} {
  const uniforms: SpineUniforms = {
    uInflation: { value: 0 },
    uTime: { value: 0 },
    uSpineBase: { value: new THREE.Color(palette.spineBase) },
    uSpineTip: { value: new THREE.Color(palette.spineTip) },
    uSpineRim: { value: new THREE.Color(palette.spineRim) },
  };

  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    roughness: 0.09,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.48,
    envMapIntensity: 0.92,
    transparent: true,
    opacity: 0.84,
  });

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying float vSpineH;
        varying vec3 vSpineWorldN;
        varying vec3 vSpineWorldP;
        `
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vSpineH = clamp(position.y, 0.0, 1.0);
        mat4 instMat = modelMatrix;
        #ifdef USE_INSTANCING
          instMat = modelMatrix * instanceMatrix;
        #endif
        vec3 sc2 = vec3(
          max(dot(instMat[0].xyz, instMat[0].xyz), 1e-6),
          max(dot(instMat[1].xyz, instMat[1].xyz), 1e-6),
          max(dot(instMat[2].xyz, instMat[2].xyz), 1e-6)
        );
        vSpineWorldN = normalize(mat3(instMat) * (objectNormal / sc2));
        vSpineWorldP = (instMat * vec4(position, 1.0)).xyz;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uInflation;
        uniform float uTime;
        uniform vec3 uSpineBase;
        uniform vec3 uSpineTip;
        uniform vec3 uSpineRim;
        varying float vSpineH;
        varying vec3 vSpineWorldN;
        varying vec3 vSpineWorldP;
        `
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        vec3 sCol = mix(uSpineBase, uSpineTip, smoothstep(0.18, 0.95, vSpineH));
        diffuseColor.rgb = sCol;
        // Translucent crystal spines: deeper jewel base, glass-clear glowing crystal tip!
        diffuseColor.a = mix(0.82, 0.56, smoothstep(0.15, 0.95, vSpineH));
        `
      )
      .replace(
        '#include <transmission_fragment>',
        /* glsl */ `
        #include <transmission_fragment>
        {
          vec3 wN = normalize(vSpineWorldN);
          vec3 wV = normalize(cameraPosition - vSpineWorldP);
          float fresnel = pow(1.0 - clamp(dot(wN, wV), 0.0, 1.0), 2.1);

          // Jewel-tinted crystal subsurface rim light catching studio back-light!
          vec3 rimDir = normalize(vec3(4.5, 5.4, -5.0));
          vec3 keyDir = normalize(vec3(-4.2, 7.6, 5.2));
          float backGlow = pow(clamp(dot(wV, -rimDir + wN * 0.45), 0.0, 1.0), 2.0) * 0.65 +
                           pow(clamp(dot(wV, -keyDir + wN * 0.45), 0.0, 1.0), 2.2) * 0.35;
          float tipGlow = smoothstep(0.32, 1.0, vSpineH) * (0.18 + 0.42 * uInflation);
          vec3 crystalGlow = mix(uSpineRim, uSpineTip, 0.35) * (fresnel * 0.62 + backGlow * 0.48 + tipGlow * 0.36);
          totalDiffuse = totalDiffuse * 0.78 + crystalGlow;
        }
        `
      );
  };

  material.customProgramCacheKey = () => 'puffer-crystal-spine-v2';

  const applyPalette = (p: ColourwaySpec) => {
    uniforms.uSpineBase.value.set(p.spineBase);
    uniforms.uSpineTip.value.set(p.spineTip);
    uniforms.uSpineRim.value.set(p.spineRim);
  };

  return { material, uniforms, applyPalette };
}

/**
 * Translucent veined gossamer fin ShaderMaterial with traveling-wave hummingbird flutter.
 * UV.x = radial distance from fin root (0) to feathered tip (1),
 * UV.y = fan angle coordinate across fin blade (0..1).
 */
export function createGossamerFinMaterial(palette: ColourwaySpec): {
  material: THREE.ShaderMaterial;
  uniforms: FinUniforms;
  applyPalette: (p: ColourwaySpec) => void;
} {
  const uniforms: FinUniforms = {
    uTime: { value: 0 },
    uFlutterFreq: { value: 26.0 },
    uFlutterAmp: { value: 0.08 },
    uFinBase: { value: new THREE.Color(palette.finBase) },
    uFinVein: { value: new THREE.Color(palette.finVein) },
    uFinEdge: { value: new THREE.Color(palette.finEdge) },
    uInflation: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlutterFreq;
      uniform float uFlutterAmp;
      varying vec2 vUv;
      varying vec3 vWorldN;
      varying vec3 vWorldP;

      void main() {
        vUv = uv;
        vec3 pos = position;

        // Traveling sinusoidal gossamer wave from fin root (uv.x=0) to trailing edge (uv.x=1)
        float flex = pow(uv.x, 1.45);
        float phase = uTime * uFlutterFreq - uv.x * 3.8 + (uv.y - 0.5) * 2.2;
        pos.z += sin(phase) * uFlutterAmp * flex;
        pos.y += cos(phase * 0.5) * uFlutterAmp * 0.22 * flex;

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldP = wp.xyz;
        vWorldN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uFinBase;
      uniform vec3 uFinVein;
      uniform vec3 uFinEdge;
      uniform float uInflation;
      varying vec2 vUv;
      varying vec3 vWorldN;
      varying vec3 vWorldP;

      void main() {
        // Scalloped feathered fin silhouette mask
        float r = vUv.x;
        float fan = vUv.y;
        float sideFade = smoothstep(0.0, 0.14, fan) * (1.0 - smoothstep(0.86, 1.0, fan));
        float scallop = 0.032 * sin(fan * 31.4159);
        float tipMask = 1.0 - smoothstep(0.84 + scallop, 0.99 + scallop, r);

        // Delicate radiating gossamer fin rays (veins)
        float rayWave = pow(0.5 + 0.5 * cos((fan - 0.5) * 44.0), 6.0);
        float rayWeight = rayWave * (1.0 - smoothstep(0.70, 0.98, r)) * 0.62;

        // Lighting + iridescent Fresnel gossamer edge
        vec3 N = normalize(vWorldN);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(cameraPosition - vWorldP);
        float fresnel = pow(1.0 - abs(dot(N, V)), 1.9);

        vec3 keyDir = normalize(vec3(-4.2, 7.6, 5.2));
        vec3 rimDir = normalize(vec3(4.5, 5.4, -5.0));
        float lit = 0.65 + 0.35 * abs(dot(N, keyDir)) + 0.35 * abs(dot(N, rimDir));

        vec3 col = mix(uFinBase, uFinEdge, smoothstep(0.35, 0.96, r));
        col = mix(col, uFinVein, rayWeight * 0.55);
        col *= lit;
        col += mix(uFinEdge, vec3(1.0, 0.99, 0.96), 0.5) * fresnel * (0.48 + 0.25 * uInflation);

        // Specular sheen highlight
        vec3 H = normalize(keyDir + V);
        float spec = pow(max(abs(dot(N, H)), 0.0), 42.0);
        col += vec3(1.0, 0.98, 0.95) * spec * 0.65;

        float baseAlpha = mix(0.68, 0.30, smoothstep(0.08, 0.92, r));
        float alpha = (baseAlpha + rayWeight * 0.26 + fresnel * 0.28) * sideFade * tipMask;
        if (alpha < 0.015) discard;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const applyPalette = (p: ColourwaySpec) => {
    uniforms.uFinBase.value.set(p.finBase);
    uniforms.uFinVein.value.set(p.finVein);
    uniforms.uFinEdge.value.set(p.finEdge);
  };

  return { material, uniforms, applyPalette };
}

/**
 * Shimmering iridescent soap-bubble shader for Deflate Fizz micro-bubbles.
 */
export function createIridescentBubbleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldN;
      varying vec3 vWorldP;
      void main() {
        mat4 instMat = modelMatrix;
        #ifdef USE_INSTANCING
          instMat = modelMatrix * instanceMatrix;
        #endif
        vWorldN = normalize(mat3(instMat) * normal);
        vWorldP = (instMat * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorldP, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldN;
      varying vec3 vWorldP;

      void main() {
        vec3 N = normalize(vWorldN);
        vec3 V = normalize(cameraPosition - vWorldP);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.0);

        // Thin-film soap iridescence (vibrant pearlescent rainbow readable cleanly on warm cream!)
        float phase = (1.0 - ndv) * 6.8 + vWorldP.y * 2.5 + uTime * 1.4;
        vec3 iri = 0.50 + 0.46 * cos(phase + vec3(0.0, 2.05, 4.1));
        vec3 rimContour = mix(vec3(0.32, 0.68, 0.84), iri, 0.72);
        vec3 col = mix(vec3(0.84, 0.95, 1.0), rimContour, 0.45 + 0.55 * fresnel);

        // Dual crisp studio softbox catchlights on every bubble
        vec3 keyDir = normalize(vec3(-0.36, 0.78, 0.51));
        vec3 rimDir = normalize(vec3(0.54, 0.66, -0.52));
        float spec1 = pow(max(dot(N, normalize(keyDir + V)), 0.0), 64.0);
        float spec2 = pow(max(dot(N, normalize(rimDir + V)), 0.0), 40.0);
        col += vec3(1.0) * (spec1 * 1.65 + spec2 * 0.82);

        float alpha = clamp(0.18 + fresnel * 0.78 + spec1 * 0.72 + spec2 * 0.30, 0.0, 0.96);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
