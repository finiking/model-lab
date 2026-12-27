import * as THREE from 'three';

export interface LensCoatingOptions {
  /** Base optical thin-film thickness in nanometers (e.g. 460 for emerald/violet, 380 for cyan/magenta) */
  filmThicknessNm: number;
  /** Overall coating reflectance intensity */
  coatingStrength: number;
  /** Base glass tint (very subtle) */
  glassTint: THREE.ColorRepresentation;
  /** Glass body alpha (0.14..0.28) so inner iris blades remain crisp and visible */
  baseAlpha: number;
  /** Coating hue bias */
  accentShift?: number;
}

/**
 * Custom GLSL multi-layer optical anti-reflective (AR) thin-film interference shader.
 * Renders real curved-surface studio softbox reflections with angle-dependent emerald-green,
 * amethyst-violet, cyan-sapphire, and rose-magenta chromatic shifts as the user orbits 360°.
 */
export function createLensCoatingMaterial(opts: LensCoatingOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uFilmThickness: { value: opts.filmThicknessNm },
      uCoatingStrength: { value: opts.coatingStrength },
      uGlassTint: { value: new THREE.Color(opts.glassTint) },
      uBaseAlpha: { value: opts.baseAlpha },
      uAccentShift: { value: opts.accentShift ?? 0.0 },
      uFlashBoost: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying vec3 vLocalPos;

      void main() {
        vUv = uv;
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFilmThickness;
      uniform float uCoatingStrength;
      uniform vec3 uGlassTint;
      uniform float uBaseAlpha;
      uniform float uAccentShift;
      uniform float uFlashBoost;
      uniform float uTime;

      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying vec3 vLocalPos;

      // Physically-inspired multi-layer thin-film interference RGB spectrum
      vec3 thinFilmSpectrum(float cosTheta, float thicknessNm) {
        float nFilm = 1.38; // MgF2 / multi-layer AR coating index
        float sin2 = max(0.0, 1.0 - cosTheta * cosTheta);
        float cosT = sqrt(max(0.05, 1.0 - sin2 / (nFilm * nFilm)));
        float opd = 2.0 * nFilm * thicknessNm * cosT + uAccentShift;

        // Interference phase across Red (650nm), Green (532nm), Blue (455nm)
        vec3 lambda = vec3(650.0, 532.0, 455.0);
        vec3 phase = (6.2831853 * opd) / lambda;
        vec3 interf = 0.5 + 0.5 * cos(phase);

        // Layer 2 secondary interference harmonic for authentic Leica green-magenta-cyan dual sheen
        vec3 phase2 = (6.2831853 * (opd * 1.48 + 140.0)) / lambda;
        vec3 interf2 = 0.5 + 0.5 * cos(phase2);

        vec3 blended = mix(interf, interf2, 0.36);
        // Sculpt jewel-like emerald / amethyst / sapphire coating palette
        vec3 jewel = vec3(
          pow(blended.r, 1.35) * 0.92 + 0.08,
          pow(blended.g, 1.05) * 1.05 + 0.06,
          pow(blended.b, 1.15) * 1.08 + 0.10
        );
        return clamp(jewel, 0.0, 1.25);
      }

      // Evaluate crisp curved rectangular studio softbox reflection in reflection direction R
      float softbox(vec3 R, vec3 dir, vec2 halfSize, float sharpness) {
        vec3 d = normalize(dir);
        vec3 up = abs(d.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 right = normalize(cross(up, d));
        vec3 trueUp = cross(d, right);

        float forward = dot(R, d);
        if (forward <= 0.0) return 0.0;

        vec2 proj = vec2(dot(R, right), dot(R, trueUp)) / max(forward, 0.15);
        vec2 edge = smoothstep(halfSize + sharpness, halfSize - sharpness, abs(proj));
        return edge.x * edge.y * smoothstep(0.0, 0.25, forward);
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        // Handle both convex front and internal curved surfaces gracefully
        if (dot(N, V) < 0.0) N = -N;

        float NdotV = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - NdotV, 3.2);
        vec3 R = reflect(-V, N);

        // Multi-layer thin-film interference tint across view angle
        vec3 coatingColor = thinFilmSpectrum(NdotV, uFilmThickness);
        vec3 coatingRim = thinFilmSpectrum(NdotV * 0.65, uFilmThickness + 95.0);

        // Virtual studio softbox & strip light reflections gliding over curved glass
        float keyBox = softbox(R, normalize(vec3(0.35, 0.72, 0.60)), vec2(0.36, 0.22), 0.065);
        float coolStrip = softbox(R, normalize(vec3(-0.75, 0.35, 0.56)), vec2(0.14, 0.48), 0.055);
        float warmStrip = softbox(R, normalize(vec3(0.78, -0.15, 0.61)), vec2(0.16, 0.42), 0.06);
        float topArch = softbox(R, normalize(vec3(0.0, 0.94, 0.34)), vec2(0.55, 0.14), 0.08);
        float backRim = softbox(R, normalize(vec3(-0.25, 0.55, -0.80)), vec2(0.42, 0.18), 0.07);

        // Sharp pinpoint optical catchlight (iconic Leica lens jewel sparkle)
        vec3 L1 = normalize(vec3(0.42, 0.65, 0.63));
        vec3 H1 = normalize(L1 + V);
        float specPin1 = pow(max(dot(N, H1), 0.0), 160.0);

        vec3 L2 = normalize(vec3(-0.55, -0.25, 0.79));
        vec3 H2 = normalize(L2 + V);
        float specPin2 = pow(max(dot(N, H2), 0.0), 110.0);

        // Combine multi-coated specular reflections (tinted by thin-film interference!)
        vec3 reflColor = vec3(0.0);
        reflColor += keyBox * mix(vec3(1.0, 0.98, 0.94), coatingColor, 0.68) * 1.15;
        reflColor += coolStrip * mix(vec3(0.75, 0.92, 1.0), coatingRim, 0.72) * 0.92;
        reflColor += warmStrip * mix(vec3(1.0, 0.85, 0.68), coatingColor.bgr, 0.65) * 0.78;
        reflColor += topArch * mix(vec3(0.95, 0.98, 1.0), coatingColor, 0.55) * 0.72;
        reflColor += backRim * coatingRim * 0.65;
        reflColor += specPin1 * mix(vec3(1.0), coatingColor, 0.35) * 2.1;
        reflColor += specPin2 * coatingRim * 1.45;

        // Subtle curved edge ring refraction glow
        float rimGlow = smoothstep(0.55, 0.98, 1.0 - NdotV);
        vec3 ambientCoat = coatingColor * (0.14 + 0.45 * fresnel) + coatingRim * rimGlow * 0.32;

        // Shutter exposure internal optical flash glint
        vec3 flashGlint = vec3(1.0, 0.92, 0.76) * uFlashBoost * (0.28 + 0.5 * (1.0 - NdotV));

        vec3 finalColor = uGlassTint * 0.35 + (reflColor + ambientCoat) * uCoatingStrength + flashGlint;

        float reflEnergy = clamp((keyBox + coolStrip + warmStrip + topArch) * 0.52 + specPin1 + specPin2 * 0.7, 0.0, 0.88);
        float alpha = clamp(uBaseAlpha + fresnel * 0.46 + reflEnergy * 0.58 + uFlashBoost * 0.18, 0.10, 0.92);

        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
  });
}
