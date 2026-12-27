import * as THREE from 'three';
import type { SimulationState } from './types';

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface CosmicEnvironmentSystem {
  group: THREE.Group;
  update: (state: SimulationState, camera: THREE.Camera, dt: number) => void;
  dispose: () => void;
}

/**
 * Builds:
 *  - Abyssal pitch-black cosmic sky dome with crisp restrained Milky Way band
 *  - 16,500 razor-sharp multi-magnitude procedural pinpoint stars (Planck blackbody tints)
 *  - Solitary distant pale-gold Sol (4.2 LY ahead along -Z)
 *  - Distant Alpha Centauri triad (`三体星系残影`, far behind along +Z)
 *  - Sculptural Volumetric 3D Interstellar Dust Cloud (`星际尘埃云带`) + 14,500 streaming dust particles
 */
export function createCosmicEnvironmentSystem(): CosmicEnvironmentSystem {
  const group = new THREE.Group();
  group.name = 'CosmicEnvironment';
  const disposables: Array<{ dispose: () => void }> = [];

  // =========================================================================
  // 1. DEEP ABYSSAL SKY DOME & RESTRAINED MILKY WAY BAND
  // =========================================================================
  const skyGeo = new THREE.SphereGeometry(3600, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uDust: { value: 1.0 },
      uVoid: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uDust;
      uniform float uVoid;
      varying vec3 vDir;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * noise3(p);
          p = p * 2.07 + vec3(1.7, -2.3, 0.9);
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);

        // True abyssal obsidian cosmic void (keeps Void phase razor-stark and infinite!)
        vec3 col = vec3(0.004, 0.006, 0.013);

        // Tight, restrained diagonal Milky Way dust band
        vec3 galNormal = normalize(vec3(0.42, 0.85, -0.31));
        float galLat = dot(d, galNormal);
        float band = exp(-pow(abs(galLat) * 6.4, 1.8));
        float coreBand = exp(-pow(abs(galLat) * 14.0, 1.6));

        float cloud = fbm(d * 4.8);
        float fine = fbm(d * 11.5 + vec3(3.1, -1.2, 2.4));
        float darkRift = smoothstep(0.36, 0.66, fbm(d * 7.2 + vec3(0.4, 2.1, -1.8)));
        float riftCarve = 1.0 - coreBand * darkRift * 0.82;

        float mwVisibility = 0.72 + uVoid * 0.38;
        vec3 mwCol = mix(vec3(0.015, 0.024, 0.044), vec3(0.042, 0.052, 0.082), cloud);
        float bulge = max(dot(d, normalize(vec3(-0.65, 0.12, -0.75))), 0.0);
        mwCol += vec3(0.028, 0.021, 0.015) * pow(max(bulge, 1e-5), 4.0);

        col += mwCol * band * (0.42 + 0.72 * fine) * riftCarve * mwVisibility;

        // Subtle distant interstellar cloud backdrop ONLY during Dust phase (100% gone in Void!)
        float dustBackdrop = exp(-pow(abs(d.y * 1.45 - d.x * 0.18) * 3.2, 2.0));
        float dCloud = smoothstep(0.28, 0.82, fbm(d * 5.2 + vec3(1.1, 0.3, -2.0)));
        col += mix(vec3(0.018, 0.032, 0.058), vec3(0.045, 0.036, 0.028), fine * 0.35) * dustBackdrop * dCloud * uDust * 0.85;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  group.add(skyMesh);
  disposables.push(skyGeo, skyMat);

  // =========================================================================
  // 2. ULTRA-CRISP MULTI-MAGNITUDE PROCEDURAL STARFIELD (16,500 pinpoint stars)
  // =========================================================================
  const starCount = 16500;
  const starRng = createRng(993101);
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const starSize = new Float32Array(starCount);
  const starBright = new Float32Array(starCount);

  const spectralColors: Array<[number, number, number, number]> = [
    [0.68, 0.82, 1.0, 0.15],
    [0.88, 0.93, 1.0, 0.28],
    [1.0, 0.97, 0.92, 0.29],
    [1.0, 0.9, 0.74, 0.18],
    [1.0, 0.76, 0.56, 0.1],
  ];

  const galN = new THREE.Vector3(0.42, 0.85, -0.31).normalize();
  const tmpV = new THREE.Vector3();

  for (let i = 0; i < starCount; i++) {
    const inPlane = starRng() < 0.38;
    const theta = starRng() * Math.PI * 2;
    const cosPhi = starRng() * 2 - 1;
    const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
    tmpV.set(sinPhi * Math.cos(theta), cosPhi, sinPhi * Math.sin(theta));

    if (inPlane) {
      const proj = tmpV.dot(galN);
      const latTarget = (starRng() - 0.5) * 0.34 * Math.pow(starRng(), 0.75);
      tmpV.addScaledVector(galN, latTarget - proj).normalize();
    }

    const r = 2900 + starRng() * 480;
    starPos[i * 3] = tmpV.x * r;
    starPos[i * 3 + 1] = tmpV.y * r;
    starPos[i * 3 + 2] = tmpV.z * r;

    const magRoll = starRng();
    let mag: number;
    if (magRoll > 0.992) {
      mag = 0.88 + starRng() * 0.25;
    } else if (magRoll > 0.935) {
      mag = 0.52 + starRng() * 0.34;
    } else {
      mag = 0.18 + Math.pow(starRng(), 2.1) * 0.38;
    }

    let acc = 0;
    const spRoll = starRng();
    let sc = spectralColors[1];
    for (const c of spectralColors) {
      acc += c[3];
      if (spRoll <= acc) {
        sc = c;
        break;
      }
    }

    starCol[i * 3] = sc[0];
    starCol[i * 3 + 1] = sc[1];
    starCol[i * 3 + 2] = sc[2];
    starBright[i] = mag;
    starSize[i] = mag > 0.85 ? 5.0 + starRng() * 2.0 : 1.4 + mag * 2.6;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(starCol, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
  starGeo.setAttribute('aBright', new THREE.BufferAttribute(starBright, 1));

  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uTime: { value: 0 },
      uVoidBoost: { value: 1.0 },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aBright;

      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vBright;
      varying float vSeed;

      void main() {
        vColor = aColor;
        vBright = aBright;
        vSeed = fract(position.x * 0.013 + position.y * 0.029 + position.z * 0.017);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * uPixelRatio, 1.1, 9.8);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uVoidBoost;

      varying vec3 vColor;
      varying float vBright;
      varying float vSeed;

      void main() {
        vec2 p = gl_PointCoord - vec2(0.5);
        float r2 = dot(p, p);
        if (r2 > 0.25) discard;

        float core = exp(-r2 * 48.0);
        float halo = exp(-r2 * 14.0) * 0.22 * vBright;

        float spikeMask = smoothstep(0.78, 0.96, vBright);
        float spikeH = exp(-abs(p.y) * 40.0) * exp(-abs(p.x) * 8.0);
        float spikeV = exp(-abs(p.x) * 40.0) * exp(-abs(p.y) * 8.0);
        float spikes = (spikeH + spikeV) * 0.44 * spikeMask;

        float shimmer = 0.95 + 0.05 * sin(uTime * 1.4 + vSeed * 62.8);

        float lum = (core + halo + spikes) * vBright * shimmer * uVoidBoost;
        vec3 col = vColor * lum;
        if (lum < 0.008) discard;
        gl_FragColor = vec4(col, clamp(lum, 0.0, 1.0));
      }
    `,
  });

  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.frustumCulled = false;
  group.add(starPoints);
  disposables.push(starGeo, starMat);

  // =========================================================================
  // 3. DISTANT SOL (4.2 LY ahead along -Z: solitary pale-gold star!)
  // =========================================================================
  const solGeo = new THREE.PlaneGeometry(220, 220);
  const solMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float core = exp(-pow(r * 25.0, 2.0)) * 2.2;
        float innerGlow = exp(-pow(r * 7.8, 1.5)) * 0.52;
        float outerMist = exp(-pow(r * 2.9, 1.3)) * 0.12;

        float spikeH = exp(-abs(p.y) * 76.0) * exp(-abs(p.x) * 3.4) * 0.68;
        float spikeV = exp(-abs(p.x) * 76.0) * exp(-abs(p.y) * 3.4) * 0.52;
        float diag = (exp(-abs(p.x + p.y) * 98.0) + exp(-abs(p.x - p.y) * 98.0)) * exp(-r * 6.5) * 0.14;

        float shimmer = 0.97 + 0.03 * sin(uTime * 1.1);
        vec3 col = vec3(1.0, 0.96, 0.85) * core
                 + vec3(0.95, 0.78, 0.46) * (innerGlow + spikeH + spikeV + diag)
                 + vec3(0.80, 0.62, 0.34) * outerMist;
        col *= shimmer;

        float alpha = clamp(core + innerGlow + outerMist + spikeH + spikeV, 0.0, 1.0);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const solBillboard = new THREE.Mesh(solGeo, solMat);
  solBillboard.position.set(0, 48, -2520);
  solBillboard.frustumCulled = false;
  group.add(solBillboard);
  disposables.push(solGeo, solMat);

  // =========================================================================
  // 4. DISTANT ALPHA CENTAURI TRIAD (`三体星系残影`, far behind along +Z)
  // =========================================================================
  const triGeo = new THREE.PlaneGeometry(280, 280);
  const triMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;

      vec3 starDot(vec2 p, vec2 center, float radiusScale, vec3 tint, float boost) {
        vec2 d = p - center;
        float r = length(d);
        float c = exp(-pow(r * radiusScale, 2.0)) * 1.5;
        float h = exp(-pow(r * radiusScale * 0.28, 1.4)) * 0.30;
        float sp = (exp(-abs(d.y) * 90.0) * exp(-abs(d.x) * 6.5)
                  + exp(-abs(d.x) * 90.0) * exp(-abs(d.y) * 6.5)) * 0.22;
        return tint * (c + h + sp) * boost;
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        if (length(p) > 1.0) discard;

        float a = uTime * 0.05;
        vec2 cA = vec2(-0.075, 0.045);
        vec2 cB = vec2(0.065, -0.025) + vec2(cos(a), sin(a)) * 0.008;
        vec2 cP = vec2(0.16, -0.14);

        vec3 col = vec3(0.0);
        col += starDot(p, cA, 34.0, vec3(1.0, 0.92, 0.78), 1.05);
        col += starDot(p, cB, 40.0, vec3(1.0, 0.80, 0.56), 0.85);
        col += starDot(p, cP, 54.0, vec3(0.95, 0.48, 0.34), 0.52);

        float triadHalo = exp(-pow(length(p - vec2(0.02, -0.01)) * 3.1, 2.0)) * 0.08;
        col += vec3(0.55, 0.62, 0.78) * triadHalo;

        float lum = max(col.r, max(col.g, col.b));
        if (lum < 0.004) discard;
        gl_FragColor = vec4(col, clamp(lum, 0.0, 1.0));
      }
    `,
  });
  const alphaCentauriBillboard = new THREE.Mesh(triGeo, triMat);
  alphaCentauriBillboard.position.set(-195, 138, 2450);
  alphaCentauriBillboard.frustumCulled = false;
  group.add(alphaCentauriBillboard);
  disposables.push(triGeo, triMat);

  // =========================================================================
  // 5. SCULPTURAL VOLUMETRIC 3D INTERSTELLAR DUST CLOUD (`星际尘埃云带`)
  // =========================================================================
  const dustStrataGroup = new THREE.Group();
  const dustStrataMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uTravelDist: { value: 0 },
      uDust: { value: 1.0 },
      uBraking: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vLayerSeed;

      attribute float aLayerSeed;

      void main() {
        vUv = uv;
        vLayerSeed = aLayerSeed;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uTravelDist;
      uniform float uDust;
      uniform float uBraking;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vLayerSeed;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.12);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = rot * p * 2.04 + vec2(1.9, -1.4);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        // Completely vanishes in clear Void phase!
        float activeDust = uDust + uBraking * 0.22;
        if (activeDust < 0.01) discard;

        vec2 centered = (vUv - 0.5) * 2.0;
        float r2 = dot(centered, centered);
        if (r2 >= 1.0) discard;
        float radialMask = pow(max(1.0 - r2, 1e-5), 1.85);

        // Seamless edge-on plane fade
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = abs(dot(normalize(vNormalW), V));
        float grazingFade = smoothstep(0.10, 0.46, ndotv);

        float camDist = length(cameraPosition - vWorldPos);
        float nearFade = smoothstep(45.0, 165.0, camDist);

        // Domain-warped sculptural cosmic dust tendrils flowing smoothly aft (+Z)
        vec2 flowCoord = vWorldPos.xz * 0.0016 + vec2(vLayerSeed * 11.7, -uTravelDist * 0.0014);
        float w1 = fbm(flowCoord);
        float w2 = fbm(flowCoord * 2.1 + vec2(w1 * 1.8, -w1 * 1.1));
        // High-contrast ridged filament wisps so dust cloud looks genuinely sculpted, NOT uniform fog!
        float ridge = 1.0 - abs(w2 * 2.0 - 1.0);
        float wisp = smoothstep(0.26, 0.82, w1 * 0.52 + pow(max(ridge, 1e-5), 1.45) * 0.58);

        // Sweeping diagonal cosmic dust belt crossing the fleet path
        float diagBand = exp(-pow(((vWorldPos.z - vWorldPos.x * 0.34) - 160.0) / 560.0, 2.0));

        // Subtle fleet-corridor sheared glow (darkened slightly inside wake core so wakes pop!)
        float aftOfProw = smoothstep(-150.0, 90.0, vWorldPos.z);
        float corridorR = length(vec2(vWorldPos.x / (185.0 + max(vWorldPos.z, 0.0) * 0.54), vWorldPos.y / 120.0));
        float scarCarve = mix(1.0, smoothstep(0.18, 0.88, corridorR) * 0.65 + 0.35, aftOfProw * 0.62);
        float shearRim = exp(-pow((corridorR - 0.92) / 0.36, 2.0)) * aftOfProw * 0.52;

        // Cold dusty silver-blue, deep slate-violet, and warm backlit amber-gold dust fringes
        vec3 coldSilverBlue = vec3(0.32, 0.56, 0.88);
        vec3 slateViolet = vec3(0.24, 0.30, 0.58);
        vec3 backlitAmber = vec3(0.76, 0.54, 0.28);

        float backlitEdge = smoothstep(0.42, 0.80, ridge) * smoothstep(380.0, -340.0, vWorldPos.z);

        vec3 col = mix(slateViolet, coldSilverBlue, w1);
        col = mix(col, backlitAmber, backlitEdge * 0.52 * uDust);
        col += vec3(0.34, 0.62, 0.94) * shearRim;
        col = mix(col, vec3(0.48, 0.34, 0.84), uBraking * 0.58);

        float density = wisp * radialMask * grazingFade * nearFade * (0.48 + 0.52 * diagBand) * scarCarve;
        float alpha = density * activeDust * 0.175;
        vec3 outCol = clamp(col * alpha * 1.65, vec3(0.0), vec3(0.34));

        if (length(outCol) < 0.001) discard;
        gl_FragColor = vec4(outCol, clamp(alpha, 0.0, 0.34));
      }
    `,
  });
  disposables.push(dustStrataMat);

  const layerRng = createRng(51923);
  interface LayerSpec {
    pos: [number, number, number];
    size: [number, number];
    rot: [number, number, number];
  }

  const layerSpecs: LayerSpec[] = [
    // Sweeping broad dust belt strata (magnificent in Overhead View 4 & Hero View 1!)
    { pos: [0, -42, 130], size: [2100, 1550], rot: [-Math.PI / 2 + 0.05, 0.04, 0.12] },
    { pos: [-140, 14, 240], size: [1850, 1380], rot: [-Math.PI / 2 - 0.06, -0.05, -0.18] },
    { pos: [160, 52, 40], size: [1880, 1420], rot: [-Math.PI / 2 + 0.08, 0.06, 0.24] },
    { pos: [-80, -90, 330], size: [2150, 1480], rot: [-Math.PI / 2 - 0.04, 0.03, -0.1] },
    { pos: [110, 102, 270], size: [1780, 1320], rot: [-Math.PI / 2 + 0.07, -0.04, 0.15] },
    { pos: [0, -145, 180], size: [2200, 1600], rot: [-Math.PI / 2 + 0.02, 0.0, 0.08] },
    { pos: [-260, 4, -90], size: [1520, 1180], rot: [-Math.PI / 2 - 0.09, 0.07, 0.35] },
    { pos: [280, -22, 440], size: [1740, 1280], rot: [-Math.PI / 2 + 0.06, -0.08, -0.26] },

    // Sweeping cross-tilted sculptural nebula curtains (rich depth in Hero 1, Flagship 2, Vanguard 3!)
    { pos: [-380, 22, 170], size: [1380, 720], rot: [0.22, 0.88, -0.14] },
    { pos: [390, -14, 200], size: [1380, 720], rot: [-0.18, -0.82, 0.16] },
    { pos: [-290, 72, -120], size: [1240, 600], rot: [0.34, 0.56, -0.22] },
    { pos: [310, -52, -100], size: [1240, 600], rot: [-0.28, -0.58, 0.18] },
    { pos: [0, 28, 490], size: [1820, 820], rot: [0.16, 0.12, 0.08] },
    { pos: [-160, -34, 670], size: [1920, 880], rot: [-0.14, -0.16, -0.1] },
    { pos: [140, 58, -260], size: [1440, 660], rot: [0.18, 0.24, -0.12] },
    { pos: [-210, -56, 340], size: [1480, 680], rot: [-0.24, 0.42, 0.14] },
    { pos: [230, 44, 400], size: [1460, 680], rot: [0.25, -0.44, -0.15] },
    { pos: [0, 148, 100], size: [1780, 1260], rot: [-Math.PI / 2 + 0.11, 0.02, -0.06] },
  ];

  layerSpecs.forEach((spec, idx) => {
    const geo = new THREE.PlaneGeometry(spec.size[0], spec.size[1], 1, 1);
    const seedVal = (idx + 0.5) / layerSpecs.length + layerRng() * 0.05;
    const seeds = new Float32Array(geo.attributes.position.count).fill(seedVal);
    geo.setAttribute('aLayerSeed', new THREE.BufferAttribute(seeds, 1));

    const mesh = new THREE.Mesh(geo, dustStrataMat);
    mesh.position.set(...spec.pos);
    mesh.rotation.set(...spec.rot);
    mesh.frustumCulled = false;
    dustStrataGroup.add(mesh);
    disposables.push(geo);
  });

  group.add(dustStrataGroup);

  // =========================================================================
  // 6. STREAMING INTERSTELLAR DUST PARTICLES (14,500 depth-faded cosmic motes)
  // =========================================================================
  const moteCount = 14500;
  const moteRng = createRng(774129);
  const motePos = new Float32Array(moteCount * 3);
  const moteCol = new Float32Array(moteCount * 3);
  const moteSize = new Float32Array(moteCount);
  const moteKind = new Float32Array(moteCount);

  const spanX = 1480;
  const spanY = 560;
  const minZ = -440;
  const spanZ = 1520;

  for (let i = 0; i < moteCount; i++) {
    const x = (moteRng() - 0.5) * spanX;
    const ySpread = (moteRng() + moteRng() - 1.0) * 0.5;
    const y = ySpread * spanY + Math.sin(x * 0.004) * 42;
    const z = minZ + moteRng() * spanZ;

    motePos[i * 3] = x;
    motePos[i * 3 + 1] = y;
    motePos[i * 3 + 2] = z;

    const kindRoll = moteRng();
    if (kindRoll < 0.16) {
      // Backlit warm amber-gold dust mote
      moteCol[i * 3] = 0.88;
      moteCol[i * 3 + 1] = 0.70;
      moteCol[i * 3 + 2] = 0.48;
      moteSize[i] = 2.0 + moteRng() * 3.2;
      moteKind[i] = 1.0;
    } else if (kindRoll < 0.78) {
      // Cold dusty silver-blue mote
      moteCol[i * 3] = 0.52 + moteRng() * 0.18;
      moteCol[i * 3 + 1] = 0.72 + moteRng() * 0.16;
      moteCol[i * 3 + 2] = 0.96;
      moteSize[i] = 1.5 + moteRng() * 3.4;
      moteKind[i] = 0.4;
    } else {
      // Soft slate-violet nebula dust wisp
      moteCol[i * 3] = 0.40;
      moteCol[i * 3 + 1] = 0.48;
      moteCol[i * 3 + 2] = 0.80;
      moteSize[i] = 7.0 + moteRng() * 13.0;
      moteKind[i] = 0.0;
    }
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aColor', new THREE.BufferAttribute(moteCol, 3));
  moteGeo.setAttribute('aSize', new THREE.BufferAttribute(moteSize, 1));
  moteGeo.setAttribute('aKind', new THREE.BufferAttribute(moteKind, 1));

  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTravelDist: { value: 0 },
      uMinZ: { value: minZ },
      uSpanZ: { value: spanZ },
      uDust: { value: 1.0 },
      uBraking: { value: 0.0 },
      uSpeed: { value: 1.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aKind;

      uniform float uTravelDist;
      uniform float uMinZ;
      uniform float uSpanZ;
      uniform float uSpeed;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vKind;
      varying float vFade;

      void main() {
        vColor = aColor;
        vKind = aKind;

        vec3 p = position;
        float zRel = mod(p.z - uMinZ + uTravelDist, uSpanZ);
        p.z = uMinZ + zRel;

        float zFrac = zRel / max(uSpanZ, 1.0);
        float volumeEdge = smoothstep(0.0, 0.09, zFrac) * smoothstep(1.0, 0.88, zFrac);

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        float dist = max(-mvPos.z, 1.0);

        float nearFade = smoothstep(14.0, 58.0, dist);
        float farFade = smoothstep(1550.0, 320.0, dist);
        vFade = volumeEdge * nearFade * farFade;

        gl_Position = projectionMatrix * mvPos;
        float speedScale = 1.0 + clamp((uSpeed - 1.0) / 3.0, 0.0, 1.0) * 0.28;
        float pSize = (aSize * speedScale * 230.0 * uPixelRatio) / dist;
        gl_PointSize = clamp(pSize, 1.0, aKind < 0.2 ? 32.0 : 8.0);
      }
    `,
    fragmentShader: `
      uniform float uDust;
      uniform float uBraking;
      uniform float uSpeed;

      varying vec3 vColor;
      varying float vKind;
      varying float vFade;

      void main() {
        vec2 p = gl_PointCoord - vec2(0.5);
        float r2 = dot(p, p);
        if (r2 > 0.25) discard;

        float falloff = vKind < 0.2
          ? exp(-r2 * 14.0) * 0.075
          : exp(-r2 * 28.0) * 0.38;

        // Completely clear out in Void phase (only faintest cosmic vacuum speck survives)
        float phaseAlpha = 0.015 + uDust * 0.82 + uBraking * 0.30;
        float speedBoost = 0.92 + 0.38 * clamp((uSpeed - 1.0) / 3.0, 0.0, 1.0);

        vec3 col = mix(vColor, vec3(0.66, 0.56, 1.0), uBraking * 0.48);
        float alpha = falloff * vFade * phaseAlpha * speedBoost;
        if (alpha < 0.002) discard;

        gl_FragColor = vec4(col * alpha, clamp(alpha, 0.0, 0.65));
      }
    `,
  });

  const motePoints = new THREE.Points(moteGeo, moteMat);
  motePoints.frustumCulled = false;
  group.add(motePoints);
  disposables.push(moteGeo, moteMat);

  let travelDist = 0;

  const update = (state: SimulationState, camera: THREE.Camera, dt: number) => {
    const t = state.time;
    const { dust, voidPhase, braking } = state.phaseWeights;
    const spd = state.speedMultiplier;

    const flowRate = 28.0 * spd * (1.0 - braking * 0.22);
    travelDist += dt * flowRate;

    skyMat.uniforms.uDust.value = dust;
    skyMat.uniforms.uVoid.value = voidPhase;

    starMat.uniforms.uTime.value = t;
    starMat.uniforms.uVoidBoost.value = 1.0 + voidPhase * 0.32;

    solMat.uniforms.uTime.value = t;
    triMat.uniforms.uTime.value = t;

    dustStrataMat.uniforms.uTime.value = t;
    dustStrataMat.uniforms.uTravelDist.value = travelDist;
    dustStrataMat.uniforms.uDust.value = dust;
    dustStrataMat.uniforms.uBraking.value = braking;

    moteMat.uniforms.uTravelDist.value = travelDist;
    moteMat.uniforms.uDust.value = dust;
    moteMat.uniforms.uBraking.value = braking;
    moteMat.uniforms.uSpeed.value = spd;

    solBillboard.quaternion.copy(camera.quaternion);
    alphaCentauriBillboard.quaternion.copy(camera.quaternion);
  };

  return {
    group,
    update,
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
