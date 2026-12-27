import * as THREE from 'three';

export interface CoatingLayerConfig {
  /** Optical coating thickness in nanometers (e.g. 285 = emerald/magenta, 390 = violet/amber, 235 = gold/cyan) */
  thicknessNm: number;
  /** Primary tint bias for studio specular reflections */
  tintHex: string;
  /** Secondary grazing-angle tint */
  grazingHex: string;
  /** Reflection intensity multiplier */
  intensity?: number;
}

const VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uThicknessNm;
  uniform vec3 uTint;
  uniform vec3 uGrazingTint;
  uniform float uIntensity;
  uniform float uFlashBoost;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  // Rectangular softbox / window reflection helper with crisp cross-mullions
  float studioWindowMask(vec3 reflDir, vec3 lightDir, vec3 upRef, float w, float h, float sharpness, bool paned) {
    vec3 f = normalize(lightDir);
    vec3 r = normalize(cross(upRef, f));
    vec3 u = cross(f, r);
    float d = dot(reflDir, f);
    if (d <= 0.0) return 0.0;
    vec2 p = vec2(dot(reflDir, r) / d, dot(reflDir, u) / d);
    vec2 q = abs(p) - vec2(w, h);
    float box = 1.0 - smoothstep(-sharpness, sharpness, max(q.x, q.y));
    if (paned) {
      float mullionX = smoothstep(0.008, 0.022, abs(p.x));
      float mullionY = smoothstep(0.008, 0.022, abs(p.y));
      box *= (0.18 + 0.82 * mullionX * mullionY);
    }
    return box;
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    if (dot(N, V) < 0.0) {
      N = -N;
    }

    float cosTheta = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = 0.035 + 0.965 * pow(1.0 - cosTheta, 3.8);

    // Quarter-wave MgF2 (n = 1.38) thin-film interference phase across RGB wavelengths
    float nFilm = 1.38;
    float sinThetaSq = (1.0 - cosTheta * cosTheta) / (nFilm * nFilm);
    float cosThetaFilm = sqrt(max(0.05, 1.0 - sinThetaSq));
    float opd = 2.0 * nFilm * uThicknessNm * cosThetaFilm;

    // Constructive/destructive interference fringes (quarter-wave anti-reflection residual)
    vec3 wavelengths = vec3(645.0, 532.0, 458.0);
    vec3 phase = 6.2831853 * (opd / wavelengths) + 3.1415926;
    vec3 thinFilmRGB = 0.5 + 0.5 * cos(phase);
    thinFilmRGB = mix(thinFilmRGB, uTint, 0.48);
    thinFilmRGB = mix(thinFilmRGB, uGrazingTint, pow(1.0 - cosTheta, 2.1) * 0.65);

    // Reflected ray into virtual optical studio
    vec3 R = reflect(-V, N);

    // 1. Key 4-pane studio window reflection (-6.5, 3.2, 7.5)
    float win1 = studioWindowMask(R, vec3(-0.62, 0.34, 0.71), vec3(0.0, 1.0, 0.0), 0.24, 0.19, 0.025, true);

    // 2. Overhead softbox strip (0.0, 9.5, 2.5)
    float softTop = studioWindowMask(R, vec3(0.0, 0.94, 0.34), vec3(0.0, 0.0, -1.0), 0.42, 0.16, 0.05, false);

    // 3. Right warm kicker softbox (+7.5, 2.4, 6.2)
    float rimRight = studioWindowMask(R, vec3(0.74, 0.24, 0.63), vec3(0.0, 1.0, 0.0), 0.16, 0.32, 0.04, false);

    // 4. Secondary circular studio spot lobe for continuous 360° glint
    float spotBack = pow(max(0.0, dot(R, normalize(vec3(-0.35, 0.55, -0.75)))), 42.0);
    float spotLow = pow(max(0.0, dot(R, normalize(vec3(0.38, -0.45, 0.81)))), 56.0);

    // Edge bevel radial sheen near retaining ring
    vec2 centeredUv = (vUv - 0.5) * 2.0;
    float rho = length(centeredUv);
    float edgeGlow = smoothstep(0.78, 0.99, rho) * 0.22;

    float specTotal = win1 * 1.45 + softTop * 0.92 + rimRight * 1.05 + spotBack * 0.85 + spotLow * 0.65;

    vec3 sheenColor = thinFilmRGB * (fresnel * 0.58 + edgeGlow);
    vec3 specColor = mix(thinFilmRGB, vec3(1.0), 0.22) * specTotal;
    vec3 finalColor = (sheenColor + specColor) * uIntensity + vec3(0.65, 0.9, 1.0) * uFlashBoost * 0.18;

    float alpha = clamp((fresnel * 0.52 + specTotal * 0.82 + edgeGlow * 0.5) * uIntensity, 0.02, 0.94);
    gl_FragColor = vec4(finalColor, alpha);
  }
`;

export function createMultiCoatingMaterial(cfg: CoatingLayerConfig): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uThicknessNm: { value: cfg.thicknessNm },
      uTint: { value: new THREE.Color(cfg.tintHex) },
      uGrazingTint: { value: new THREE.Color(cfg.grazingHex) },
      uIntensity: { value: cfg.intensity ?? 1.0 },
      uFlashBoost: { value: 0.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
