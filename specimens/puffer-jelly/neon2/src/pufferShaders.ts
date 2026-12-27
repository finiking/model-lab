import * as THREE from 'three';
import { DEFORM_GLSL_CHUNK } from './pufferDeform';
import { ColourwayPalette } from './types';

export interface PufferShaderUniforms {
  uInflation: { value: number };
  uSquash: { value: number };
  uWobble: { value: THREE.Vector2 };
  uPokeDir: { value: THREE.Vector3 };
  uPokeAmp: { value: number };
  uPokePhase: { value: number };
  uTime: { value: number };
  uGrounded: { value: number };
  uHappy: { value: number };
  uDorsalBase: { value: THREE.Color };
  uDorsalBright: { value: THREE.Color };
  uSpotColor: { value: THREE.Color };
  uSpotHalo: { value: THREE.Color };
  uBellyColor: { value: THREE.Color };
  uSssColor: { value: THREE.Color };
  uRimIrid: { value: THREE.Color };
  uBlushColor: { value: THREE.Color };
  uSpineBase: { value: THREE.Color };
  uSpineTip: { value: THREE.Color };
  uFinColor: { value: THREE.Color };
  uFinVein: { value: THREE.Color };
  uAirSacColor: { value: THREE.Color };
  uWireColor: { value: THREE.Color };
  uFinFlutterFreq: { value: number };
  uFinFlutterAmp: { value: number };
  uFinPhase: { value: number };
}

export function createSharedPufferUniforms(palette: ColourwayPalette): PufferShaderUniforms {
  return {
    uInflation: { value: 0.0 },
    uSquash: { value: 0.0 },
    uWobble: { value: new THREE.Vector2(0, 0) },
    uPokeDir: { value: new THREE.Vector3(0, 0.3, 0.95).normalize() },
    uPokeAmp: { value: 0.0 },
    uPokePhase: { value: 0.0 },
    uTime: { value: 0.0 },
    uGrounded: { value: 1.0 },
    uHappy: { value: 0.0 },
    uDorsalBase: { value: new THREE.Color(palette.dorsalBase) },
    uDorsalBright: { value: new THREE.Color(palette.dorsalBright) },
    uSpotColor: { value: new THREE.Color(palette.spotColor) },
    uSpotHalo: { value: new THREE.Color(palette.spotHalo) },
    uBellyColor: { value: new THREE.Color(palette.bellyColor) },
    uSssColor: { value: new THREE.Color(palette.sssColor) },
    uRimIrid: { value: new THREE.Color(palette.rimIridescence) },
    uBlushColor: { value: new THREE.Color(palette.blushColor) },
    uSpineBase: { value: new THREE.Color(palette.spineBase) },
    uSpineTip: { value: new THREE.Color(palette.spineTip) },
    uFinColor: { value: new THREE.Color(palette.finColor) },
    uFinVein: { value: new THREE.Color(palette.finVein) },
    uAirSacColor: { value: new THREE.Color(palette.airSacColor) },
    uWireColor: { value: new THREE.Color(palette.wireColor) },
    uFinFlutterFreq: { value: 8.5 },
    uFinFlutterAmp: { value: 1.0 },
    uFinPhase: { value: 0.0 },
  };
}

export function applyPaletteToUniforms(u: PufferShaderUniforms, palette: ColourwayPalette): void {
  u.uDorsalBase.value.setHex(palette.dorsalBase);
  u.uDorsalBright.value.setHex(palette.dorsalBright);
  u.uSpotColor.value.setHex(palette.spotColor);
  u.uSpotHalo.value.setHex(palette.spotHalo);
  u.uBellyColor.value.setHex(palette.bellyColor);
  u.uSssColor.value.setHex(palette.sssColor);
  u.uRimIrid.value.setHex(palette.rimIridescence);
  u.uBlushColor.value.setHex(palette.blushColor);
  u.uSpineBase.value.setHex(palette.spineBase);
  u.uSpineTip.value.setHex(palette.spineTip);
  u.uFinColor.value.setHex(palette.finColor);
  u.uFinVein.value.setHex(palette.finVein);
  u.uAirSacColor.value.setHex(palette.airSacColor);
  u.uWireColor.value.setHex(palette.wireColor);
}

/**
 * Primary stretching-gelatin translucent skin shader (Chrome Metal safe).
 */
export function createJellyBodyMaterial(uniforms: PufferShaderUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uInflation: uniforms.uInflation,
      uSquash: uniforms.uSquash,
      uWobble: uniforms.uWobble,
      uPokeDir: uniforms.uPokeDir,
      uPokeAmp: uniforms.uPokeAmp,
      uPokePhase: uniforms.uPokePhase,
      uTime: uniforms.uTime,
      uGrounded: uniforms.uGrounded,
      uHappy: uniforms.uHappy,
      uDorsalBase: uniforms.uDorsalBase,
      uDorsalBright: uniforms.uDorsalBright,
      uSpotColor: uniforms.uSpotColor,
      uSpotHalo: uniforms.uSpotHalo,
      uBellyColor: uniforms.uBellyColor,
      uSssColor: uniforms.uSssColor,
      uRimIrid: uniforms.uRimIrid,
      uBlushColor: uniforms.uBlushColor,
    },
    vertexShader: /* glsl */ `
      ${DEFORM_GLSL_CHUNK}

      varying vec3 vUnitDir;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vLocalStretch;

      void main() {
        vec3 u = normalize(position);
        vUnitDir = u;

        // Build clean orthogonal tangent basis for exact finite-difference normals
        vec3 up = abs(u.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 t1 = normalize(cross(up, u));
        vec3 t2 = normalize(cross(u, t1));

        float eps = 0.012;
        vec3 p0 = evalDeformedBody(u);
        vec3 p1 = evalDeformedBody(normalize(u + t1 * eps));
        vec3 p2 = evalDeformedBody(normalize(u + t2 * eps));

        vec3 d1 = p1 - p0;
        vec3 d2 = p2 - p0;
        vec3 nLocal = normalize(cross(d1, d2));
        if (dot(nLocal, u) < 0.0) nLocal = -nLocal;

        float area = length(d1) * length(d2);
        vLocalStretch = clamp(sqrt(max(area, 0.00001)) / eps, 0.55, 1.85);

        vec4 wp = modelMatrix * vec4(p0, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * nLocal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uInflation;
      uniform float uHappy;
      uniform float uTime;
      uniform vec3 uDorsalBase;
      uniform vec3 uDorsalBright;
      uniform vec3 uSpotColor;
      uniform vec3 uSpotHalo;
      uniform vec3 uBellyColor;
      uniform vec3 uSssColor;
      uniform vec3 uRimIrid;
      uniform vec3 uBlushColor;

      varying vec3 vUnitDir;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vLocalStretch;

      // Soft photographic rectangular studio softbox reflection helper
      float softboxSpec(vec3 R, vec3 lightDir, vec3 upHint, vec2 halfSize, float softness) {
        vec3 L = normalize(lightDir);
        vec3 right = normalize(cross(upHint, L));
        vec3 up = normalize(cross(L, right));
        float denom = max(dot(R, L), 0.0001);
        if (dot(R, L) <= 0.02) return 0.0;
        vec3 proj = R / denom - L;
        vec2 uv = vec2(dot(proj, right), dot(proj, up));
        vec2 d = abs(uv) - halfSize;
        float dist = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
        return 1.0 - smoothstep(-softness, softness, dist);
      }

      // Organic hand-crafted dwarf puffer chromatophore spot field (seamless 3D)
      float spotBlob(vec3 u, vec3 center, float radius) {
        vec3 c = normalize(center);
        float d = length(u - c);
        return 1.0 - smoothstep(radius * 0.52, radius, d);
      }

      float evalPufferSpots(vec3 u, float inf) {
        // Mirror X for adorable natural bilateral symmetry with tiny organic offset
        vec3 m = vec3(abs(u.x), u.y, u.z);
        float stretchRad = mix(1.0, 0.88, inf); // spots spread slightly smaller as balloon stretches!

        float s = 0.0;
        // Forehead / crown signature pea-puffer saddle markings
        s = max(s, spotBlob(u, vec3(0.0, 0.84, 0.44), 0.24 * stretchRad));
        s = max(s, spotBlob(u, vec3(0.0, 0.96, -0.02), 0.28 * stretchRad));
        s = max(s, spotBlob(u, vec3(0.0, 0.78, -0.56), 0.23 * stretchRad));

        // Symmetric upper-back & shoulder rosettes
        s = max(s, spotBlob(m, vec3(0.46, 0.72, 0.34), 0.21 * stretchRad));
        s = max(s, spotBlob(m, vec3(0.58, 0.66, -0.14), 0.24 * stretchRad));
        s = max(s, spotBlob(m, vec3(0.42, 0.60, -0.58), 0.20 * stretchRad));
        s = max(s, spotBlob(m, vec3(0.76, 0.34, 0.14), 0.19 * stretchRad));
        s = max(s, spotBlob(m, vec3(0.74, 0.28, -0.34), 0.18 * stretchRad));

        // Cute smaller organic freckle dots near cheeks, temples & tail
        s = max(s, spotBlob(m, vec3(0.28, 0.84, 0.56), 0.13 * stretchRad));
        s = max(s, spotBlob(m, vec3(0.84, 0.46, -0.06), 0.14 * stretchRad));
        s = max(s, spotBlob(m, vec3(0.52, 0.34, -0.74), 0.15 * stretchRad));
        s = max(s, spotBlob(m, vec3(0.22, 0.48, -0.84), 0.13 * stretchRad));
        s = max(s, spotBlob(m, vec3(0.86, 0.12, -0.10), 0.12 * stretchRad));
        s = max(s, spotBlob(m, vec3(0.26, 0.94, -0.28), 0.14 * stretchRad));

        // Subtle organic asymmetry accents
        s = max(s, spotBlob(u, vec3(0.16, 0.72, 0.66), 0.10 * stretchRad));
        s = max(s, spotBlob(u, vec3(-0.22, 0.66, -0.70), 0.11 * stretchRad));

        // Restrict spots strictly to dorsal / upper-flank region (clean creamy belly!)
        float dorsalGate = smoothstep(-0.08, 0.22, u.y);
        return clamp(s * dorsalGate, 0.0, 1.0);
      }

      void main() {
        vec3 u = normalize(vUnitDir);
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float inf = clamp(uInflation, 0.0, 1.0);

        // Subtle calm supple micro-dimple sheen perturbation (pulls completely taut when inflated!)
        float dimpleWave = sin(u.x * 26.0) * sin(u.y * 26.0) * sin(u.z * 26.0);
        float suppleFactor = (1.0 - inf) * 0.032;
        vec3 Nsoft = normalize(N + vec3(
          cos(u.x * 26.0) * sin(u.z * 22.0),
          cos(u.y * 26.0) * sin(u.x * 22.0),
          cos(u.z * 26.0) * sin(u.y * 22.0)
        ) * suppleFactor);
        // Glossy clearcoat normal stays crisp & wet
        vec3 Ncoat = normalize(mix(Nsoft, N, 0.65 + 0.35 * inf));

        float NdotV = max(dot(Ncoat, V), 0.0);
        float fresnel = pow(1.0 - NdotV, 3.2);
        float fresnelSharp = pow(1.0 - NdotV, 4.8);

        // --- 1. Biological Skin Pigment & Chromatophore Pattern ---
        // Wavy organic lateral line between jewel dorsal back and creamy pearlescent belly
        float lateralWave = 0.065 * sin(u.z * 5.2) * cos(u.x * 3.0) - 0.08;
        // Forehead & muzzle stay slightly warmer dorsal, chin/belly transitions to pearlescent ivory
        float dorsalMask = smoothstep(lateralWave - 0.16, lateralWave + 0.24, u.y);

        // Dorsal gradient: slightly richer near top crown, glowing translucent jewel along flanks
        float crownGrad = smoothstep(0.05, 0.92, u.y);
        vec3 dorsalCol = mix(uDorsalBright, uDorsalBase, crownGrad * 0.72 + (1.0 - inf) * 0.18);

        // Spots with soft warm halo underneath the wet clearcoat (stay lovingly visible when stretched!)
        float spotMain = evalPufferSpots(u, inf);
        float spotHaloMask = clamp(evalPufferSpots(u, max(0.0, inf - 0.28)) * 0.85 - spotMain * 0.5, 0.0, 1.0);
        dorsalCol = mix(dorsalCol, uSpotHalo, spotHaloMask * mix(0.48, 0.36, inf));
        dorsalCol = mix(dorsalCol, uSpotColor, spotMain * mix(0.88, 0.74, inf));

        // Pearlescent creamy belly with subtle opalescent sheen
        vec3 pearlSheen = mix(vec3(1.0, 0.98, 0.95), uRimIrid, 0.45);
        vec3 bellyCol = mix(uBellyColor, pearlSheen, fresnel * 0.48 + inf * 0.16);

        vec3 baseAlbedo = mix(bellyCol, dorsalCol, dorsalMask);

        // Adorable subsurface rosy cheek blush pads on both cheeks
        vec3 m = vec3(abs(u.x), u.y, u.z);
        float cheekDist = length((m - vec3(0.56, -0.05, 0.68)) * vec3(1.15, 1.45, 1.15));
        float cheekMask = exp(-cheekDist * cheekDist * 11.5) * smoothstep(0.15, 0.55, u.z);
        float blushBoost = 0.34 + inf * 0.22 + uHappy * 0.34;
        baseAlbedo = mix(baseAlbedo, uBlushColor, clamp(cheekMask * blushBoost, 0.0, 0.68));

        // --- 2. Studio Lighting + Stretching-Gelatin Subsurface Scattering ---
        vec3 Lkey = normalize(vec3(0.36, 0.84, 0.41));
        vec3 Lfill = normalize(vec3(-0.74, 0.45, 0.48));
        vec3 Lrim = normalize(vec3(-0.18, 0.58, -0.79));

        // Soft wrapped diffuse (translucent gelatin wraps light way past 90 degrees!)
        float wrap = mix(0.55, 0.82, inf);
        float diffKey = clamp((dot(Nsoft, Lkey) + wrap) / (1.0 + wrap), 0.0, 1.0);
        float diffFill = clamp((dot(Nsoft, Lfill) + 0.65) / 1.65, 0.0, 1.0);

        // View-dependent internal thickness & glowing SSS transmission!
        // Thin when stretched taut (inflation -> 1.0) and near grazing edges
        float thinness = mix(0.42, 0.95, inf) * (0.55 + 0.45 * clamp(vLocalStretch - 0.72, 0.0, 1.0));
        float backScatterKey = pow(clamp(dot(V, -Lkey + Nsoft * 0.45), 0.0, 1.0), 2.2);
        float backScatterRim = pow(clamp(dot(V, -Lrim + Nsoft * 0.55), 0.0, 1.0), 2.0);
        float rimGlow = pow(1.0 - NdotV, mix(2.3, 1.65, inf));

        // Internal luminous jelly volume glow (warmer & more glowing when puffed, preserving rich honey hue!)
        vec3 sssTint = mix(uSssColor, mix(uSssColor, vec3(1.0, 0.99, 0.96), 0.42), 1.0 - dorsalMask);
        float sssIntensity =
          0.14 * (0.45 + 0.55 * inf) +
          backScatterKey * (0.20 + 0.26 * inf) +
          backScatterRim * (0.26 + 0.34 * inf) +
          rimGlow * (0.24 + 0.36 * inf) * thinness;
        // Modulate SSS gently across dark spots so chromatophore dots glow like caramel inside amber glass
        sssIntensity *= (1.0 - spotMain * 0.32);

        // Studio ambient & warm cream tabletop bounce under belly
        vec3 skyAmb = vec3(0.98, 0.97, 0.94);
        vec3 tableBounce = vec3(0.96, 0.92, 0.84) * smoothstep(0.25, -0.85, Nsoft.y) * 0.30;

        vec3 litJelly = baseAlbedo * (
          skyAmb * (0.38 + 0.10 * inf) +
          vec3(1.0, 0.98, 0.94) * diffKey * 0.62 +
          vec3(0.94, 0.96, 1.0) * diffFill * 0.20 +
          tableBounce
        );

        // Soft filmic screen-like SSS blend so warm honey-amber NEVER blows out into harsh yellow!
        vec3 sssGlow = sssTint * sssIntensity;
        vec3 color = litJelly + sssGlow * (vec3(1.0) - litJelly * 0.42);

        // Subtle pearlescent thin-film sheen on stretched skin
        float iridPhase = (1.0 - NdotV) * 4.5 + u.y * 1.4 + uTime * 0.35;
        vec3 pastelIrid = 0.5 + 0.5 * cos(vec3(0.0, 2.05, 4.1) + iridPhase);
        vec3 pearlEdge = mix(uRimIrid, pastelIrid, 0.26);
        color += pearlEdge * fresnel * mix(0.14, 0.34, inf);

        // --- 3. Crisp Dual-Layer Photography Studio Softbox Reflections ---
        vec3 R = reflect(-V, Ncoat);
        float coatSoft = mix(0.24, 0.10, inf); // tightens smoothly into taut balloon gloss!

        // Overhead main studio softbox positioned cleanly on upper crown (graceful curved arch!)
        float sbMain = softboxSpec(R, vec3(0.32, 0.92, 0.24), vec3(0.0, 0.0, -1.0), vec2(0.34, 0.19), coatSoft);
        // Side fill softbox strip
        float sbFill = softboxSpec(R, vec3(-0.78, 0.48, 0.40), vec3(0.0, 1.0, 0.0), vec2(0.15, 0.34), coatSoft * 1.35);
        // High back rim strip light
        float sbRim = softboxSpec(R, vec3(-0.10, 0.58, -0.80), vec3(0.0, 1.0, 0.0), vec2(0.50, 0.12), coatSoft * 1.15);

        // Tight wet-gelatin pinpoint Blinn-Phong glints
        vec3 Hkey = normalize(Lkey + V);
        float specTight = pow(max(dot(Ncoat, Hkey), 0.0), mix(72.0, 180.0, inf));
        vec3 Hrim = normalize(Lrim + V);
        float specRim = pow(max(dot(Ncoat, Hrim), 0.0), mix(40.0, 96.0, inf));

        float f0 = mix(0.04, 0.075, inf);
        float specWeight = f0 + (1.0 - f0) * fresnelSharp;
        vec3 studioRefl =
          vec3(1.0, 0.995, 0.98) * (sbMain * (0.36 + 0.30 * inf) + specTight * (0.28 + 0.30 * inf)) +
          vec3(0.95, 0.98, 1.0) * (sbFill * (0.20 + 0.15 * inf)) +
          vec3(1.0, 0.985, 0.95) * (sbRim * (0.30 + 0.25 * inf) + specRim * 0.24);

        color += studioRefl * (0.58 + specWeight * 0.88);

        // Slight supple micro-dimple tonal accent when calm
        color *= 1.0 + dimpleWave * (1.0 - inf) * 0.015;

        // --- 4. Inflation-Coupled Translucency Alpha ---
        // Calm = richer milky-jewel opacity (~0.92); Inflated = stretched translucent balloon (~0.77 center, crisp 0.95 Fresnel rim)
        float centerAlpha = mix(0.925, 0.775, inf);
        // Spots & creamy belly slightly denser than stretched flanks
        centerAlpha += spotMain * 0.045 + (1.0 - dorsalMask) * 0.035;
        float alpha = clamp(mix(centerAlpha, 0.965, fresnel * 0.72), 0.72, 0.98);

        gl_FragColor = vec4(color, alpha);
      }
    `,
  });
}

/**
 * Internal shimmering pearlescent air-sac core visible inside the translucent gelatin
 * as the puffer inflates into a crystal balloon!
 */
export function createAirSacMaterial(uniforms: PufferShaderUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uInflation: uniforms.uInflation,
      uSquash: uniforms.uSquash,
      uWobble: uniforms.uWobble,
      uPokeDir: uniforms.uPokeDir,
      uPokeAmp: uniforms.uPokeAmp,
      uPokePhase: uniforms.uPokePhase,
      uTime: uniforms.uTime,
      uGrounded: uniforms.uGrounded,
      uAirSacColor: uniforms.uAirSacColor,
      uSssColor: uniforms.uSssColor,
    },
    vertexShader: /* glsl */ `
      ${DEFORM_GLSL_CHUNK}

      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vUnitDir;

      void main() {
        vec3 u = normalize(position);
        vUnitDir = u;

        // Inner air-sac swells dramatically from small cozy core (0.62) to full luminous sac (0.84)
        float sacScale = mix(0.60, 0.84, clamp(uInflation, 0.0, 1.0));
        vec3 p = evalDeformedBody(u) * sacScale;
        p.y -= mix(0.06, 0.02, clamp(uInflation, 0.0, 1.0));

        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * u);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uInflation;
      uniform float uTime;
      uniform vec3 uAirSacColor;
      uniform vec3 uSssColor;

      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vUnitDir;

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotV = max(dot(N, V), 0.0);
        float inf = clamp(uInflation, 0.0, 1.0);

        // Soft glowing pearlescent core + subtle shimmering internal caustic waves
        float shimmer = 0.5 + 0.5 * sin(vUnitDir.y * 9.0 - uTime * 2.2 + sin(vUnitDir.x * 7.0 + uTime) * 1.4);
        float core = pow(NdotV, 1.25);
        float rim = pow(1.0 - NdotV, 2.2);

        vec3 col = mix(uSssColor, uAirSacColor, 0.55 + 0.35 * shimmer);
        col = mix(col, vec3(1.0, 0.995, 0.98), core * 0.42 + rim * 0.35);

        // Becomes clearly visible through the thinned outer gelatin when inflated
        float alpha = (0.34 + 0.46 * inf) * (0.48 + 0.52 * core);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
      }
    `,
  });
}

/**
 * Synchronized Show-Mesh wireframe topology overlay.
 */
export function createWireframeMaterial(uniforms: PufferShaderUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    wireframe: true,
    uniforms: {
      uInflation: uniforms.uInflation,
      uSquash: uniforms.uSquash,
      uWobble: uniforms.uWobble,
      uPokeDir: uniforms.uPokeDir,
      uPokeAmp: uniforms.uPokeAmp,
      uPokePhase: uniforms.uPokePhase,
      uTime: uniforms.uTime,
      uGrounded: uniforms.uGrounded,
      uWireColor: uniforms.uWireColor,
    },
    vertexShader: /* glsl */ `
      ${DEFORM_GLSL_CHUNK}
      varying float vHeight;
      void main() {
        vec3 u = normalize(position);
        vec3 p = evalDeformedBody(u) + u * 0.008;
        vHeight = u.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uWireColor;
      varying float vHeight;
      void main() {
        float alpha = mix(0.28, 0.56, smoothstep(-0.8, 0.7, vHeight));
        gl_FragColor = vec4(uWireColor, alpha);
      }
    `,
  });
}

/**
 * Translucent Crystal Soft Spines shader for 140+ InstancedMesh spines.
 */
export function createCrystalSpineMaterial(uniforms: PufferShaderUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uInflation: uniforms.uInflation,
      uSpineBase: uniforms.uSpineBase,
      uSpineTip: uniforms.uSpineTip,
      uSssColor: uniforms.uSssColor,
      uBellyColor: uniforms.uBellyColor,
      uRimIrid: uniforms.uRimIrid,
    },
    vertexShader: /* glsl */ `
      attribute float aSpineBelly;
      attribute float aSpineErect;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vH;
      varying float vBelly;
      varying float vErect;

      void main() {
        vH = clamp(position.y, 0.0, 1.0);
        vBelly = aSpineBelly;
        vErect = aSpineErect;

        vec4 instPos = instanceMatrix * vec4(position, 1.0);
        vec4 wp = modelMatrix * instPos;
        vWorldPos = wp.xyz;

        mat3 instMat3 = mat3(instanceMatrix);
        vec3 nInst = normalize(instMat3 * normal);
        vWorldNormal = normalize(mat3(modelMatrix) * nInst);

        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uInflation;
      uniform vec3 uSpineBase;
      uniform vec3 uSpineTip;
      uniform vec3 uSssColor;
      uniform vec3 uBellyColor;
      uniform vec3 uRimIrid;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vH;
      varying float vBelly;
      varying float vErect;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotV = max(dot(N, V), 0.0);
        float fresnel = pow(1.0 - NdotV, 2.4);

        vec3 Lkey = normalize(vec3(0.36, 0.84, 0.41));
        vec3 Lrim = normalize(vec3(-0.18, 0.58, -0.79));

        // Base blends seamlessly with translucent jelly, shaft & tip gleam luminous crystal!
        vec3 baseTint = mix(mix(uSpineBase, uSpineTip, 0.28), uBellyColor, vBelly);
        vec3 tipTint = mix(uSpineTip, vec3(1.0, 0.996, 0.985), 0.52);
        vec3 albedo = mix(baseTint, tipTint, smoothstep(0.05, 0.78, vH));

        float diff = clamp((dot(N, Lkey) + 0.78) / 1.78, 0.0, 1.0);
        float rimBack = pow(clamp(dot(V, -Lrim + N * 0.45), 0.0, 1.0), 1.7);
        float tipGlow = smoothstep(0.18, 1.0, vH) * (0.42 + 0.58 * vErect);

        // Crisp glossy wet gummy-crystal highlights
        vec3 Hkey = normalize(Lkey + V);
        float specKey = pow(max(dot(N, Hkey), 0.0), 96.0);
        vec3 Hrim = normalize(Lrim + V);
        float specRim = pow(max(dot(N, Hrim), 0.0), 52.0);

        vec3 col = albedo * (0.56 + 0.48 * diff);
        col += mix(uSssColor, uRimIrid, 0.58) * (fresnel * (0.62 + 0.35 * vErect) + rimBack * 0.52 * tipGlow);
        col += vec3(1.0, 0.995, 0.98) * (specKey * 0.92 + specRim * 0.58);

        // Smooth crystalline translucency: glassy translucent shaft with gleaming crystal tip
        float alpha = mix(0.84, 0.62, smoothstep(0.12, 0.80, vH));
        alpha = clamp(alpha + fresnel * 0.28 + specKey * 0.26, 0.52, 0.96);

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Translucent Veined Gossamer Fin Shader (pectoral, dorsal, and tail fins).
 */
export function createGossamerFinMaterial(
  uniforms: PufferShaderUniforms,
  sideSign: number,
  isTail = false
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uFinColor: uniforms.uFinColor,
      uFinVein: uniforms.uFinVein,
      uRimIrid: uniforms.uRimIrid,
      uFinPhase: uniforms.uFinPhase,
      uFinFlutterAmp: uniforms.uFinFlutterAmp,
      uSideSign: { value: sideSign },
      uIsTail: { value: isTail ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uFinPhase;
      uniform float uFinFlutterAmp;
      uniform float uSideSign;
      uniform float uIsTail;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv;
        vec3 p = position;

        // Gossamer traveling wave along fin length (uv.x = 0 at root, 1 at scalloped tip)
        float flex = uv.x * uv.x;
        float wave = sin(uFinPhase + uSideSign * 1.15 - uv.x * 3.8 + uv.y * 2.2) * 0.085 * flex * uFinFlutterAmp;
        if (uIsTail > 0.5) {
          p.x += wave * 1.45;
        } else {
          p.z += wave;
          p.y += cos(uFinPhase - uv.x * 2.4) * 0.04 * flex * uFinFlutterAmp;
        }

        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uFinColor;
      uniform vec3 uFinVein;
      uniform vec3 uRimIrid;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotV = max(dot(N, V), 0.0);
        float fresnel = pow(1.0 - NdotV, 2.0);

        // Delicate radial fin rays / gossamer veins radiating from root (uv.x=0, uv.y=0.5)
        float fanAngle = (vUv.y - 0.5) * 3.14159;
        float veinWave = pow(max(0.0, cos(fanAngle * 14.0)), 6.0);
        float veinFade = smoothstep(0.02, 0.25, vUv.x) * (1.0 - smoothstep(0.75, 0.99, vUv.x));
        float veins = veinWave * veinFade;

        // Soft scalloped translucent outer edge highlight
        float edgeRim = smoothstep(0.72, 0.98, vUv.x);

        vec3 Lkey = normalize(vec3(0.36, 0.84, 0.41));
        vec3 H = normalize(Lkey + V);
        float spec = pow(max(dot(N, H), 0.0), 42.0);

        vec3 col = mix(uFinColor, uFinVein, veins * 0.65 + edgeRim * 0.35);
        col += uRimIrid * (fresnel * 0.42 + spec * 0.48);

        // Sheer veil membrane: denser at root & veins, airy translucent in middle
        float rootDensity = 1.0 - smoothstep(0.0, 0.38, vUv.x);
        float alpha = 0.34 + rootDensity * 0.34 + veins * 0.24 + edgeRim * 0.16 + fresnel * 0.22;
        alpha *= 1.0 - smoothstep(0.95, 1.0, vUv.x);

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.84));
      }
    `,
  });
}

/**
 * Liquid-dark glossy jewel eye shader with refracted golden-pearl iris crescent
 * and crisp dual studio softbox catchlights (zero flat pasted stickers!).
 */
export function createLiquidEyeMaterial(irisColorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uIrisColor: { value: new THREE.Color(irisColorHex) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vLocalPos = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uIrisColor;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 u = normalize(vLocalPos);
        float NdotV = max(dot(N, V), 0.0);
        float fresnel = pow(1.0 - NdotV, 3.4);

        // Radial coordinate on front cornea (+Z)
        float radial = length(u.xy);

        // Deep rich obsidian-espresso liquid center
        vec3 deepPupil = vec3(0.045, 0.032, 0.028);
        vec3 outerLimbal = vec3(0.07, 0.055, 0.045);

        // Refracted luminous golden-pearl iris ring glowing softly around lower-outer pupil!
        float irisRing = smoothstep(0.46, 0.66, radial) * (1.0 - smoothstep(0.76, 0.90, radial));
        float lowerCrescent = smoothstep(0.55, -0.55, u.y) * 0.78 + 0.38;
        float fineRays = 0.88 + 0.12 * sin(atan(u.y, u.x) * 24.0);
        vec3 irisGlow = mix(uIrisColor, vec3(1.0, 0.97, 0.88), 0.25) * irisRing * lowerCrescent * fineRays * 0.92;

        // Subtle deep amber-chocolate depth glow inside pupil
        float depthGlow = smoothstep(0.7, 0.0, radial) * smoothstep(0.4, -0.7, u.y) * 0.12;
        vec3 col = mix(deepPupil, outerLimbal, smoothstep(0.68, 0.95, radial));
        col += irisGlow * smoothstep(0.05, 0.35, u.z);
        col += uIrisColor * depthGlow;

        // Crisp Dual Studio Softbox Catchlights directly on glossy cornea surface!
        // 1. Primary rounded overhead studio softbox glint (upper-left)
        vec2 c1 = (u.xy - vec2(-0.26, 0.31)) / vec2(0.24, 0.19);
        float catch1 = (1.0 - smoothstep(0.68, 1.0, length(c1))) * smoothstep(0.1, 0.4, u.z);
        // 2. Crisp secondary pinpoint bounce glint (lower-right)
        vec2 c2 = (u.xy - vec2(0.29, -0.25)) / vec2(0.11, 0.11);
        float catch2 = (1.0 - smoothstep(0.55, 1.0, length(c2))) * smoothstep(0.1, 0.4, u.z);

        // Wet studio specular reflections
        vec3 Lkey = normalize(vec3(0.35, 0.86, 0.42));
        vec3 Lfill = normalize(vec3(-0.72, 0.42, 0.55));
        float spec1 = pow(max(dot(N, normalize(Lkey + V)), 0.0), 140.0);
        float spec2 = pow(max(dot(N, normalize(Lfill + V)), 0.0), 64.0);

        col += vec3(0.95, 0.96, 0.98) * fresnel * 0.28;
        col += vec3(1.0, 0.995, 0.98) * (spec1 * 0.55 + spec2 * 0.22);
        col = mix(col, vec3(1.0, 0.998, 0.99), clamp(catch1 * 0.96 + catch2 * 0.88, 0.0, 0.98));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Shimmering iridescent micro-bubble shader for Deflate Fizz.
 */
export function createBubbleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vPhase;

      void main() {
        vec4 instOrigin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vPhase = instOrigin.x * 3.1 + instOrigin.y * 5.7 + instOrigin.z * 2.3;

        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vPhase;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotV = max(dot(N, V), 0.0);
        float fresnel = pow(1.0 - NdotV, 2.2);

        // Pastel soap-film rainbow iridescence
        float band = (1.0 - NdotV) * 5.5 + uTime * 1.4 + vPhase;
        vec3 rainbow = 0.62 + 0.38 * cos(vec3(0.0, 2.094, 4.188) + band);
        vec3 tint = mix(vec3(0.96, 0.99, 1.0), rainbow, 0.58);

        // Crisp studio softbox catchlights
        vec3 L1 = normalize(vec3(0.35, 0.85, 0.42));
        vec3 L2 = normalize(vec3(-0.65, 0.35, 0.62));
        float s1 = pow(max(dot(N, normalize(L1 + V)), 0.0), 96.0);
        float s2 = pow(max(dot(N, normalize(L2 + V)), 0.0), 48.0);

        vec3 col = tint * (0.78 + 0.35 * fresnel) + vec3(1.0) * (s1 * 1.25 + s2 * 0.45);
        float alpha = clamp(0.11 + fresnel * 0.72 + s1 * 0.85 + s2 * 0.25, 0.0, 0.96);

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}
