import * as THREE from 'three';
import type { WeatherMode } from './types';

export interface CosmicBackdrop {
  group: THREE.Group;
  update: (
    time: number,
    weather: WeatherMode,
    ignitePhase: number,
    igniteIntensity: number,
    stationAftWorld: THREE.Vector3
  ) => void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Reusable GLSL Simplex / Value 3D Noise snippet with strict NaN/Inf safety
const GLSL_NOISE_3D = /* glsl */ `
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float vnoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);

    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * vnoise(p);
      p = p * 2.03 + vec3(17.1, 31.7, 11.3);
      a *= 0.5;
    }
    return v;
  }
`;

function createStarfieldAndMilkyWay(): {
  stars: THREE.Points;
  milkyWay: THREE.Mesh;
  starMat: THREE.ShaderMaterial;
} {
  const rand = mulberry32(9001);
  const count = 6200;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);

  const palette = [
    new THREE.Color('#a8ccff'), // O/B blue-white
    new THREE.Color('#ddeaff'), // A crisp white-blue
    new THREE.Color('#f7f9ff'), // F pure white
    new THREE.Color('#fff2d6'), // G warm solar white
    new THREE.Color('#ffd39e'), // K pale amber
    new THREE.Color('#ffae7a'), // M soft coral-amber
  ];

  // Tilt Galactic plane gently across deep sky
  const galAxis = new THREE.Vector3(0.32, 0.86, 0.39).normalize();
  const galU = new THREE.Vector3(1, 0, 0).cross(galAxis).normalize();
  const galV = new THREE.Vector3().crossVectors(galAxis, galU).normalize();

  for (let i = 0; i < count; i++) {
    const r = 370 + rand() * 80;
    let dir: THREE.Vector3;

    if (i < count * 0.36) {
      // Concentrate 36% gently along the Milky Way band for organic cosmic depth
      const lon = rand() * Math.PI * 2;
      const lat = (rand() + rand() + rand() - 1.5) * 0.24;
      const cLat = Math.cos(lat);
      dir = new THREE.Vector3()
        .addScaledVector(galU, Math.cos(lon) * cLat)
        .addScaledVector(galV, Math.sin(lon) * cLat)
        .addScaledVector(galAxis, Math.sin(lat))
        .normalize();
    } else {
      const u = rand() * 2 - 1;
      const theta = rand() * Math.PI * 2;
      const s = Math.sqrt(Math.max(1 - u * u, 0));
      dir = new THREE.Vector3(s * Math.cos(theta), u, s * Math.sin(theta));
    }

    positions[i * 3] = dir.x * r;
    positions[i * 3 + 1] = dir.y * r;
    positions[i * 3 + 2] = dir.z * r;

    const c = palette[Math.floor(rand() * palette.length)];
    const mag = Math.pow(rand(), 3.2);
    const bright = 0.42 + mag * 0.95;
    colors[i * 3] = c.r * bright;
    colors[i * 3 + 1] = c.g * bright;
    colors[i * 3 + 2] = c.b * bright;

    sizes[i] = 1.15 + mag * 3.8;
    phases[i] = rand() * Math.PI * 2;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 color;
      varying vec3 vColor;
      varying float vTwinkle;
      uniform float uTime;
      uniform float uPixelRatio;

      void main() {
        vColor = color;
        vTwinkle = 0.86 + 0.14 * sin(uTime * 1.4 + aPhase);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio, 1.0, 8.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec2 p = gl_PointCoord - vec2(0.5);
        float d2 = dot(p, p);
        if (d2 > 0.25) discard;
        // Crisp pinpoint optical core (zero muddy blotches)
        float core = exp(-d2 * 42.0);
        float halo = exp(-d2 * 11.0) * 0.28;
        float alpha = clamp((core + halo) * vTwinkle, 0.0, 1.0);
        gl_FragColor = vec4(vColor * (core * 1.3 + halo * 0.7), alpha);
      }
    `,
  });

  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;

  // Delicate Milky Way Dust Band Sphere (subtle low-opacity cosmic backdrop, zero blotches)
  const mwMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uGalAxis: { value: galAxis },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 uGalAxis;
      ${GLSL_NOISE_3D}

      void main() {
        vec3 d = normalize(vDir);
        float lat = abs(dot(d, normalize(uGalAxis)));
        float band = exp(-lat * lat * 18.0);
        float dust = fbm(d * 5.2);
        float rift = smoothstep(0.38, 0.68, fbm(d * 9.5 + vec3(4.2, -2.1, 1.8)));
        float lum = band * dust * (1.0 - 0.55 * rift) * 0.11;
        vec3 col = mix(vec3(0.16, 0.22, 0.36), vec3(0.36, 0.32, 0.28), dust);
        gl_FragColor = vec4(col * lum, lum);
      }
    `,
  });

  const milkyWay = new THREE.Mesh(new THREE.SphereGeometry(440, 36, 24), mwMat);
  milkyWay.frustumCulled = false;

  return { stars, milkyWay, starMat };
}

function createColossalJupiter(): {
  group: THREE.Group;
  surfaceMat: THREE.ShaderMaterial;
  haloMat: THREE.ShaderMaterial;
} {
  const group = new THREE.Group();
  group.name = 'ColossalJupiter';
  const radius = 128;

  const surfaceMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.72, 0.52, 0.46).normalize() },
      uIgniteOrigin: { value: new THREE.Vector3(0.42, 0.62, 0.66).normalize() },
      uIgniteWave: { value: 0.0 },
      uIgniteIntensity: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vLocalPos = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uIgniteOrigin;
      uniform float uIgniteWave;
      uniform float uIgniteIntensity;
      ${GLSL_NOISE_3D}

      void main() {
        vec3 p = normalize(vLocalPos);
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Spherical coordinates for zonal Jovian jet streams
        float lat = asin(clamp(p.y, -0.999, 0.999));
        float lon = atan(p.z, p.x);

        // Differential zonal shear flow + rich multi-scale Kelvin-Helmholtz turbulent eddy warp
        float flow = uTime * 0.012;
        vec3 warpCoord = vec3(p.x * 4.2 + flow, p.y * 10.5, p.z * 4.2 - flow * 0.7);
        float w1 = fbm(warpCoord);
        float w2 = fbm(warpCoord * 2.4 + vec3(w1 * 1.7, -w1 * 0.9, w1 * 1.3));
        float fineTurb = fbm(p * 18.0 + vec3(w2 * 2.2, flow * 3.0, -w1 * 1.8));
        float warpedLat = lat + (w1 - 0.5) * 0.15 + (w2 - 0.5) * 0.075;

        // High-contrast Jovian cloud belts: cream zones, golden-ochre, burnt-sienna rust, dark umber & slate festoons
        float b1 = 0.5 + 0.5 * sin(warpedLat * 21.0);
        float b2 = 0.5 + 0.5 * sin(warpedLat * 42.0 + 1.1 + w1 * 2.8);
        float b3 = 0.5 + 0.5 * cos(warpedLat * 12.0 - 0.5);
        float eqDark = exp(-pow((warpedLat - 0.18) * 7.5, 2.0)) + exp(-pow((warpedLat + 0.24) * 8.2, 2.0));

        vec3 creamZone    = vec3(0.76, 0.66, 0.51);
        vec3 goldenOchre  = vec3(0.64, 0.42, 0.21);
        vec3 rustBelt     = vec3(0.45, 0.19, 0.09);
        vec3 darkUmber    = vec3(0.28, 0.13, 0.07);
        vec3 slateFestoon = vec3(0.32, 0.36, 0.42);
        vec3 polarUmber   = vec3(0.24, 0.21, 0.19);

        vec3 albedo = mix(goldenOchre, creamZone, smoothstep(0.24, 0.78, b1));
        albedo = mix(albedo, rustBelt, smoothstep(0.45, 0.88, b2) * (1.0 - smoothstep(0.75, 1.2, abs(lat))));
        albedo = mix(albedo, darkUmber, clamp(eqDark * 0.78, 0.0, 0.85));
        albedo = mix(albedo, slateFestoon, smoothstep(0.56, 0.84, w2) * smoothstep(0.52, 0.0, abs(lat)) * 0.48);
        albedo = mix(albedo, polarUmber, smoothstep(0.72, 1.32, abs(lat)) * 0.75);
        albedo *= (0.78 + 0.32 * b3 + (fineTurb - 0.5) * 0.22);

        // Iconic Swirling Great Red Spot Vortex — framed cleanly in open lower-left Jupiter quadrant!
        vec2 grsCenter = vec2(0.18, 0.72); // (lat, lon) squarely visible below the aft solar array!
        float dLon = atan(sin(lon - grsCenter.y), cos(lon - grsCenter.y));
        vec2 dGrs = vec2((lat - grsCenter.x) / 0.14, dLon / 0.25);
        float grsR = length(dGrs);
        if (grsR < 1.55) {
          float angle = atan(dGrs.y, dGrs.x);
          float swirl = fbm(vec3(
            cos(angle + (1.55 - grsR) * 6.0 + uTime * 0.08) * grsR * 2.8,
            sin(angle + (1.55 - grsR) * 6.0 + uTime * 0.08) * grsR * 2.8,
            grsR * 3.4
          ));
          float coreMask = smoothstep(1.06, 0.14, grsR);
          float eyeRing = exp(-pow((grsR - 0.52) * 5.0, 2.0));
          float collarMask = smoothstep(1.48, 0.96, grsR) * smoothstep(0.66, 1.0, grsR);
          vec3 grsCol = mix(vec3(0.56, 0.14, 0.06), vec3(0.86, 0.34, 0.13), swirl);
          grsCol += vec3(0.16, 0.06, 0.02) * eyeRing;
          albedo = mix(albedo, creamZone * 1.12, collarMask * 0.72);
          albedo = mix(albedo, grsCol, coreMask * 0.94);
        }

        // Solar terminator, limb darkening, and warm amber-orange atmospheric Fresnel rim scattering
        float ndotl = dot(N, L);
        float diffuse = smoothstep(-0.18, 0.68, ndotl);
        float twilight = exp(-pow(max(abs(ndotl + 0.03), 1e-5) * 4.2, 2.0));
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float limbDark = pow(max(ndotv, 1e-5), 0.36);
        float fresnel = pow(max(1.0 - ndotv, 1e-5), 3.4);

        vec3 lit = albedo * (0.04 + 0.92 * diffuse) * limbDark;
        lit += vec3(0.62, 0.25, 0.09) * twilight * 0.22 * limbDark;
        lit += vec3(0.88, 0.48, 0.18) * fresnel * (0.12 + 0.58 * smoothstep(-0.25, 0.45, ndotl));

        // === JOVIAN IGNITION EXPANDING PLASMA SHOCKWAVE (crisp fiery ring, ZERO whiteout!) ===
        if (uIgniteIntensity > 0.005) {
          float angDist = acos(clamp(dot(N, normalize(uIgniteOrigin)), -1.0, 1.0));
          float ringRadius = 0.08 + uIgniteWave * 0.68;
          float ringEdge = exp(-pow((angDist - ringRadius) * 18.0, 2.0));
          float ring2 = exp(-pow((angDist - ringRadius * 0.62) * 22.0, 2.0)) * 0.55;
          float coreBlast = exp(-angDist * angDist * (22.0 + (1.0 - uIgniteWave) * 20.0));
          float turb = 0.62 + 0.58 * fbm(p * 18.0 - vec3(uTime * 1.4));
          vec3 shockCol =
            vec3(1.0, 0.45, 0.10) * (ringEdge + ring2) * turb * 0.95 +
            vec3(1.0, 0.78, 0.42) * coreBlast * 0.68;
          lit += shockCol * uIgniteIntensity;
        }

        gl_FragColor = vec4(min(lit, vec3(1.45)), 1.0);
      }
    `,
  });

  const planetMesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 96, 64),
    surfaceMat
  );
  // Gentle oblique axial tilt so banded zones & Great Red Spot sweep dramatically across the background
  planetMesh.rotation.set(0.06, 0.0, -0.2);
  group.add(planetMesh);

  // Outer Jovian Atmospheric Fresnel Scattering Halo
  const haloMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.72, 0.52, 0.46).normalize() },
      uIgniteIntensity: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      uniform vec3 uSunDir;
      uniform float uIgniteIntensity;

      void main() {
        vec3 N = normalize(vNormalWorld);
        vec3 V = normalize(cameraPosition - vWorldPos);
        // BackSide normal faces outward; view ray grazing limb has dot(-N, V) small
        float rim = pow(max(1.0 - abs(dot(N, V)), 1e-5), 3.6);
        float sunMask = smoothstep(-0.35, 0.55, dot(N, normalize(uSunDir)));
        vec3 col = mix(vec3(0.88, 0.48, 0.18), vec3(1.0, 0.72, 0.36), uIgniteIntensity * 0.5);
        float alpha = rim * (0.16 + 0.58 * sunMask + uIgniteIntensity * 0.25);
        gl_FragColor = vec4(col * alpha, clamp(alpha, 0.0, 0.85));
      }
    `,
  });

  const haloMesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.038, 64, 48),
    haloMat
  );
  group.add(haloMesh);

  return { group, surfaceMat, haloMat };
}

function createFrozenEarth(): {
  group: THREE.Group;
  surfaceMat: THREE.ShaderMaterial;
  haloMat: THREE.ShaderMaterial;
  auroraGroup: THREE.Group;
  auroraMats: THREE.ShaderMaterial[];
} {
  const group = new THREE.Group();
  group.name = 'FrozenEarth';

  const surfaceMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.68, 0.56, 0.46).normalize() },
      uEngineBoost: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vLocalPos = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uEngineBoost;
      ${GLSL_NOISE_3D}

      void main() {
        vec3 p = normalize(vLocalPos);
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Glacial continents & frozen sea-ice ocean basins
        float cont = fbm(p * 3.1 + vec3(1.4, -0.8, 2.2));
        float detail = fbm(p * 11.0);
        float cracks = abs(fbm(p * 18.0) - 0.5);
        float isLand = smoothstep(0.47, 0.55, cont);

        vec3 frozenOcean = mix(vec3(0.11, 0.20, 0.34), vec3(0.32, 0.46, 0.60), smoothstep(0.02, 0.14, cracks));
        vec3 glacialLand = mix(vec3(0.46, 0.55, 0.66), vec3(0.70, 0.77, 0.84), detail);
        vec3 surfaceCol = mix(frozenOcean, glacialLand, isLand);

        // Animated translucent high-altitude cloud deck parallax (capped cleanly below bloom threshold!)
        float cloudDrift = uTime * 0.008;
        vec3 cloudP = vec3(p.x * 4.8 + cloudDrift, p.y * 5.2, p.z * 4.8 - cloudDrift * 0.6);
        float cloud = smoothstep(0.48, 0.78, fbm(cloudP));
        vec3 cloudCol = vec3(0.72, 0.80, 0.88);
        surfaceCol = mix(surfaceCol, cloudCol, cloud * 0.46);

        // Day/night terminator + electric sapphire-cyan Rayleigh/Mie limb scattering
        float ndotl = dot(N, L);
        float dayLit = smoothstep(-0.14, 0.58, ndotl);
        float nightMask = smoothstep(0.20, -0.18, ndotl);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(max(1.0 - ndotv, 1e-5), 3.2);

        vec3 lit = surfaceCol * (0.045 + 0.82 * dayLit);
        // Electric sapphire-cyan Rayleigh scattering rim glow
        vec3 rayleigh = vec3(0.18, 0.68, 1.0) * fresnel * (0.28 + 0.78 * smoothstep(-0.28, 0.45, ndotl));
        lit += rayleigh;

        // === 10,000 PLANETARY ENGINES (crisp pinpoint cyan-blue lights across night continents & terminator) ===
        vec3 engGrid = floor(p * 74.0);
        float cellRand = hash31(engGrid);
        vec3 cellFrac = fract(p * 74.0) - vec3(0.5);
        float pin = exp(-dot(cellFrac, cellFrac) * 42.0);
        float clusterMask = smoothstep(0.38, 0.64, cont) * smoothstep(0.78, 0.96, cellRand);
        float flicker = 0.84 + 0.16 * sin(uTime * 3.5 + cellRand * 40.0);
        vec3 engineGlow = vec3(0.35, 0.90, 1.0) * pin * clusterMask * (0.18 + 1.15 * nightMask) * flicker * 2.4 * uEngineBoost;
        lit += engineGlow;

        gl_FragColor = vec4(lit, 1.0);
      }
    `,
  });

  // Unit-scaled radius=1.0 sphere; group.scale sets true size per atmosphere (17 in Jupiter mood, 126 in Earth mood!)
  const earthMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.0, 88, 60),
    surfaceMat
  );
  group.add(earthMesh);

  // Outer Rayleigh/Mie Electric Sapphire-Cyan Atmospheric Horizon Halo
  const haloMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.68, 0.56, 0.46).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      uniform vec3 uSunDir;

      void main() {
        vec3 N = normalize(vNormalWorld);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float rim = pow(max(1.0 - abs(dot(N, V)), 1e-5), 3.4);
        float sunBias = smoothstep(-0.35, 0.5, dot(N, normalize(uSunDir)));
        vec3 col = mix(vec3(0.14, 0.56, 1.0), vec3(0.45, 0.86, 1.0), sunBias);
        float alpha = rim * (0.28 + 0.72 * sunBias);
        gl_FragColor = vec4(col * alpha * 1.15, clamp(alpha, 0.0, 0.9));
      }
    `,
  });

  const haloMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.045, 64, 48),
    haloMat
  );
  group.add(haloMesh);

  // === Shimmering Polar Aurora Curtains (3 layered curved ribbons dancing boldly over Earth's upper horizon!) ===
  const auroraGroup = new THREE.Group();
  const auroraMats: THREE.ShaderMaterial[] = [];

  for (let i = 0; i < 3; i++) {
    const r = 1.042 + i * 0.018;
    const h = 0.135 + i * 0.025;
    const arcGeo = new THREE.CylinderGeometry(
      r * 0.46,
      r * 0.56,
      h,
      96,
      1,
      true,
      -0.65 + i * 0.18,
      2.45
    );

    const aMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.0 },
        uPhase: { value: i * 1.7 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uPhase;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float ripple = sin(uv.x * 16.0 + uTime * 0.9 + uPhase) * 0.036
                       + sin(uv.x * 32.0 - uTime * 1.3 + uPhase) * 0.016;
          pos.xz *= (1.0 + ripple);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uOpacity;
        uniform float uPhase;

        void main() {
          float rays = 0.5 + 0.5 * sin(vUv.x * 52.0 + uTime * 1.1 + uPhase);
          float rays2 = 0.5 + 0.5 * sin(vUv.x * 98.0 - uTime * 1.8 + uPhase * 2.1);
          float curtain = pow(max(rays * 0.65 + rays2 * 0.35, 1e-5), 1.65);

          float vert = smoothstep(0.0, 0.20, vUv.y) * pow(max(1.0 - vUv.y, 1e-5), 1.35);
          float edge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);

          vec3 lowCyan = vec3(0.22, 0.88, 1.0);
          vec3 midAqua = vec3(0.30, 0.66, 1.0);
          vec3 hiViolet = vec3(0.62, 0.34, 0.98);
          vec3 col = mix(lowCyan, midAqua, smoothstep(0.15, 0.52, vUv.y));
          col = mix(col, hiViolet, smoothstep(0.52, 0.94, vUv.y));

          float alpha = curtain * vert * edge * uOpacity * 0.92;
          gl_FragColor = vec4(col * alpha * 1.45, clamp(alpha, 0.0, 0.88));
        }
      `,
    });

    auroraMats.push(aMat);
    const ribbon = new THREE.Mesh(arcGeo, aMat);
    ribbon.position.set(0.08 + 0.03 * i, 0.91 + i * 0.015, 0.18 + 0.04 * i);
    ribbon.rotation.set(0.32, 0.25 + i * 0.22, -0.22);
    auroraGroup.add(ribbon);
  }
  group.add(auroraGroup);

  return { group, surfaceMat, haloMat, auroraGroup, auroraMats };
}

function createRocheGasStream(): {
  group: THREE.Group;
  streamMats: THREE.ShaderMaterial[];
  streamCurve: THREE.CatmullRomCurve3;
} {
  const group = new THREE.Group();
  group.name = 'RocheCapturedGasStream';

  // Sweeping graceful S-curved accretion arc from Frozen Earth limb behind station into Jupiter's atmosphere
  const streamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-10, -15, -124), // Earth limb capture root
    new THREE.Vector3(-18, -4, -108),
    new THREE.Vector3(-36, 3, -92), // Sweeps gracefully across starry upper-center gap!
    new THREE.Vector3(-62, -12, -82),
    new THREE.Vector3(-82, -36, -84), // Spirals into Jupiter's upper cloud bands
  ]);

  const streamMats: THREE.ShaderMaterial[] = [];

  // 2 concentric volumetric accretion sheaths (fine swirling filaments, never chalky fog)
  const layers = [
    { radius: 1.85, opacity: 0.54, speed: 0.24, freq: 1.2 },
    { radius: 4.3, opacity: 0.24, speed: 0.16, freq: 0.78 },
  ];

  for (const cfg of layers) {
    const geo = new THREE.TubeGeometry(streamCurve, 96, cfg.radius, 20, false);
    // Taper tube gently thinner at Earth origin and flare wider where it enters Jupiter's atmosphere
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const center = new THREE.Vector3();
    const vert = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const u = THREE.MathUtils.clamp(uv.getX(i), 0, 1);
      streamCurve.getPointAt(u, center);
      vert.fromBufferAttribute(pos, i).sub(center);
      const taper = 0.42 + 0.95 * Math.sin(u * Math.PI * 0.72) + u * 0.65;
      vert.multiplyScalar(taper).add(center);
      pos.setXYZ(i, vert.x, vert.y, vert.z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uVisibility: { value: 1.0 },
        uIgniteWave: { value: 0.0 },
        uIgniteIntensity: { value: 0.0 },
        uSpeed: { value: cfg.speed },
        uOpacity: { value: cfg.opacity },
        uFreq: { value: cfg.freq },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        uniform float uTime;
        uniform float uVisibility;
        uniform float uIgniteWave;
        uniform float uIgniteIntensity;
        uniform float uSpeed;
        uniform float uOpacity;
        uniform float uFreq;
        ${GLSL_NOISE_3D}

        void main() {
          float u = clamp(vUv.x, 0.0, 1.0);
          float v = vUv.y;

          // Volumetric edge softness via view-normal alignment (zero hard tube outline)
          float facing = abs(dot(normalize(vNormalView), normalize(vViewDir)));
          float softEdge = pow(max(facing, 1e-5), 1.9);

          // Flowing crisp multi-strand plasma-gas filaments streaming Earth (u=0) -> Jupiter (u=1)
          float flow = u * 9.0 * uFreq - uTime * uSpeed * 3.2;
          float strand = 0.5 + 0.5 * sin(v * 25.1327 + u * 14.0 - uTime * 1.4);
          float n1 = fbm(vec3(flow, sin(v * 6.28318) * 1.6, cos(v * 6.28318) * 1.6));
          float n2 = fbm(vec3(flow * 2.4 + 3.1, v * 6.0 - u * 4.5, uTime * 0.25));
          float filaments = smoothstep(0.34, 0.84, n1 * 0.55 + n2 * 0.35 + strand * 0.22);

          // End fade so ribbon melts seamlessly out of Earth and into Jupiter
          float endFade = smoothstep(0.0, 0.14, u) * smoothstep(1.0, 0.82, u);

          // Electric sapphire-cyan Earth gas transitioning into fiery golden-amber Jovian shock stream
          vec3 earthCyan = vec3(0.32, 0.82, 1.0);
          vec3 midAqua   = vec3(0.68, 0.86, 0.98);
          vec3 jupAmber  = vec3(1.0, 0.56, 0.18);
          vec3 col = mix(earthCyan, midAqua, smoothstep(0.08, 0.45, u));
          col = mix(col, jupAmber, smoothstep(0.38, 0.90, u));

          // === TRAVELING JOVIAN IGNITION FLAME FRONT (vivid fiery orange-gold igniting the full gas ribbon!) ===
          float waveFront = exp(-pow((u - uIgniteWave) * 5.2, 2.0));
          float ignitedArc = smoothstep(0.08, 0.36, u) * smoothstep(0.98, 0.58, u);
          float ignitionBoost = (waveFront * 1.65 + ignitedArc * 1.15) * uIgniteIntensity;
          vec3 fireCol = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.82, 0.40), clamp(waveFront * 0.85, 0.0, 1.0));
          col = mix(col, fireCol, clamp(ignitionBoost * 0.88, 0.0, 1.0));

          float alpha = softEdge * filaments * endFade * uOpacity * uVisibility * (1.0 + ignitionBoost * 0.85);
          gl_FragColor = vec4(col * (0.95 + ignitionBoost * 0.52), clamp(alpha, 0.0, 0.84));
        }
      `,
    });

    streamMats.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    group.add(mesh);
  }

  return { group, streamMats, streamCurve };
}

function createSolarFlareSystem(): {
  group: THREE.Group;
  coronaMat: THREE.ShaderMaterial;
  windInst: THREE.InstancedMesh;
  windData: Array<{ basePos: THREE.Vector3; speed: number; phase: number; len: number }>;
} {
  const group = new THREE.Group();
  group.name = 'SolarHeliumFlash';

  // Blazing Solar Helium-Flash Corona Billboard positioned behind upper-left horizon in 'flare' mood
  const coronaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uOpacity;
      ${GLSL_NOISE_3D}

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);
        float rays = fbm(vec3(cos(angle) * 3.8, sin(angle) * 3.8, uTime * 0.35 + r * 2.4));
        float rays2 = fbm(vec3(cos(angle) * 8.5, sin(angle) * 8.5, -uTime * 0.55 + r * 1.5));

        // Controlled solar helium-flash core + dynamic fiery crimson-amber prominence corona (strictly zero whiteout)
        float core = exp(-r * r * 26.0);
        float innerHalo = exp(-r * 4.2) * (0.64 + 0.48 * rays);
        float streamer = exp(-r * 2.4) * smoothstep(0.36, 0.86, rays * 0.6 + rays2 * 0.5) * (1.0 - r);

        vec3 colCore = vec3(1.0, 0.86, 0.62);
        vec3 colMid  = vec3(0.95, 0.42, 0.12);
        vec3 colOut  = vec3(0.76, 0.14, 0.06);

        vec3 col = colCore * core * 0.98 + colMid * innerHalo * 0.76 + colOut * streamer * 0.74;
        float alpha = clamp((core * 0.9 + innerHalo * 0.78 + streamer * 0.68) * uOpacity, 0.0, 0.88);
        gl_FragColor = vec4(col * uOpacity, alpha);
      }
    `,
  });

  const coronaPlane = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), coronaMat);
  coronaPlane.position.set(-162, 16, -118);
  coronaPlane.lookAt(new THREE.Vector3(24, 13.5, 36));
  group.add(coronaPlane);

  // High-energy solar wind particle streaks streaming across space past the station
  const rand = mulberry32(7731);
  const windCount = 150;
  const windGeo = new THREE.BoxGeometry(0.032, 0.032, 3.2);
  const windMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffaa58'),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const windInst = new THREE.InstancedMesh(windGeo, windMat, windCount);
  const windData: Array<{
    basePos: THREE.Vector3;
    speed: number;
    phase: number;
    len: number;
  }> = [];

  for (let i = 0; i < windCount; i++) {
    windData.push({
      basePos: new THREE.Vector3(
        (rand() - 0.5) * 68,
        (rand() - 0.5) * 44,
        -28 + rand() * 40
      ),
      speed: 26 + rand() * 34,
      phase: rand(),
      len: 0.65 + rand() * 1.45,
    });
  }
  group.add(windInst);

  return { group, coronaMat, windInst, windData };
}

function createIgnitionFX(): {
  group: THREE.Group;
  beamMesh: THREE.Mesh;
  beamMat: THREE.ShaderMaterial;
  shockMesh: THREE.Mesh;
  shockMat: THREE.ShaderMaterial;
} {
  const group = new THREE.Group();
  group.name = 'JovianIgnitionFX';

  // High-energy focused ignition beam launching from Navigator Station into Jupiter's captured gas stream
  const beamGeo = new THREE.CylinderGeometry(0.28, 1.05, 1.0, 20, 1, true);
  // Align cylinder along +Z from 0..1 so lookAt aims it cleanly from station aft to target
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, 0, 0.5);

  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0.0 },
      uIntensity: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      uniform float uTime;
      uniform float uProgress;
      uniform float uIntensity;

      void main() {
        // vUv.y: 0 at station aft -> 1 at gas stream / Jupiter impact
        float axial = clamp(vUv.y, 0.0, 1.0);
        float tipMask = smoothstep(uProgress + 0.04, uProgress - 0.14, axial);
        float facing = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float core = pow(max(facing, 1e-5), 1.85);
        float pulse = 0.82 + 0.18 * sin(axial * 45.0 - uTime * 32.0);

        vec3 cyanStart = vec3(0.45, 0.88, 1.0);
        vec3 goldEnd   = vec3(1.0, 0.58, 0.18);
        vec3 col = mix(cyanStart, goldEnd, smoothstep(0.16, 0.84, axial));
        col += vec3(0.22, 0.22, 0.22) * pow(max(facing, 1e-5), 5.0);

        float alpha = core * tipMask * pulse * uIntensity * 0.72;
        gl_FragColor = vec4(col * (0.95 + uIntensity * 0.25), clamp(alpha, 0.0, 0.78));
      }
    `,
  });

  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.visible = false;
  group.add(beamMesh);

  // Expanding fiery-gold volumetric shockwave halo blooming cleanly at Jupiter's upper atmosphere (ZERO whiteout!)
  const shockMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uWave: { value: 0.0 },
      uIntensity: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uWave;
      uniform float uIntensity;
      ${GLSL_NOISE_3D}

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);
        float n = fbm(vec3(cos(angle) * 5.2, sin(angle) * 5.2, r * 6.0 - uTime * 1.4));
        float ringR = clamp(0.14 + uWave * 0.72, 0.12, 0.88);
        float ring = exp(-pow((r - ringR) * 14.0, 2.0)) * (0.65 + 0.58 * n);
        float innerRing = exp(-pow((r - ringR * 0.58) * 16.0, 2.0)) * 0.45;
        float core = exp(-r * r * (24.0 + (1.0 - uWave) * 16.0));

        vec3 colCore = vec3(1.0, 0.84, 0.52);
        vec3 colRing = vec3(1.0, 0.44, 0.10);
        vec3 col = colCore * core * 0.95 + colRing * (ring + innerRing) * 0.98;
        float alpha = clamp((core * 0.7 + (ring + innerRing) * 0.85) * (1.0 - r) * uIntensity, 0.0, 0.74);
        gl_FragColor = vec4(col * uIntensity, alpha);
      }
    `,
  });

  const shockMesh = new THREE.Mesh(new THREE.PlaneGeometry(86, 86), shockMat);
  shockMesh.position.set(-72, -16, -86);
  shockMesh.lookAt(new THREE.Vector3(24.5, 13.5, 36.5));
  shockMesh.visible = false;
  group.add(shockMesh);

  return { group, beamMesh, beamMat, shockMesh, shockMat };
}

export function createCosmicBackdrop(): CosmicBackdrop {
  const group = new THREE.Group();
  group.name = 'CosmicBackdropRoot';

  const { stars, milkyWay, starMat } = createStarfieldAndMilkyWay();
  const jupiter = createColossalJupiter();
  const earth = createFrozenEarth();
  const roche = createRocheGasStream();
  const flare = createSolarFlareSystem();
  const igniteFX = createIgnitionFX();

  group.add(
    stars,
    milkyWay,
    jupiter.group,
    earth.group,
    roche.group,
    flare.group,
    igniteFX.group
  );

  // Target transforms for Jupiter & Earth across the 3 orbital atmospheres
  const jupPosJupiter = new THREE.Vector3(-132, -134, -104);
  const jupPosEarth = new THREE.Vector3(-195, 92, -260);
  const jupPosFlare = new THREE.Vector3(-148, -148, -124);

  const earthPosJupiter = new THREE.Vector3(-10, -16, -134);
  const earthPosEarth = new THREE.Vector3(-62, -144, -124);
  const earthPosFlare = new THREE.Vector3(24, -22, -155);

  const sunJupiter = new THREE.Vector3(0.72, 0.52, 0.46).normalize();
  // Oblique grazing terminator sun in Earth low-orbit so sunlit ice + Rayleigh glow AND dark-side 10,000 Planetary Engines both shine!
  const sunEarth = new THREE.Vector3(0.90, 0.24, -0.36).normalize();
  const sunFlare = new THREE.Vector3(-0.62, 0.32, -0.71).normalize();

  const igniteImpactPoint = new THREE.Vector3(-72, -16, -86);
  const dummy = new THREE.Object3D();
  const windDir = new THREE.Vector3(0.78, 0.16, 0.6).normalize();
  const windQuat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    windDir
  );

  const update = (
    time: number,
    weather: WeatherMode,
    ignitePhase: number,
    igniteIntensity: number,
    stationAftWorld: THREE.Vector3
  ) => {
    starMat.uniforms.uTime.value = time;

    // Configure Planetary Positions, Scales & Atmosphere Visibility deterministically per mood
    const isJup = weather === 'jupiter';
    const isEarth = weather === 'earth';
    const isFlare = weather === 'flare';

    const sunDir = isJup ? sunJupiter : isEarth ? sunEarth : sunFlare;

    // 1. Colossal Jupiter
    jupiter.group.position.copy(
      isJup ? jupPosJupiter : isEarth ? jupPosEarth : jupPosFlare
    );
    jupiter.group.scale.setScalar(isJup ? 1.0 : isEarth ? 0.14 : 0.86);
    jupiter.surfaceMat.uniforms.uTime.value = time;
    jupiter.surfaceMat.uniforms.uSunDir.value.copy(sunDir);
    jupiter.haloMat.uniforms.uSunDir.value.copy(sunDir);

    // 2. Frozen Earth + Rayleigh Halo + Polar Aurora Curtains
    earth.group.position.copy(
      isJup ? earthPosJupiter : isEarth ? earthPosEarth : earthPosFlare
    );
    earth.group.scale.setScalar(isJup ? 16.5 : isEarth ? 124.0 : 12.5);
    earth.surfaceMat.uniforms.uTime.value = time;
    earth.surfaceMat.uniforms.uSunDir.value.copy(sunDir);
    earth.surfaceMat.uniforms.uEngineBoost.value = isEarth ? 1.45 : 0.9;
    earth.haloMat.uniforms.uSunDir.value.copy(sunDir);

    const auroraOpacity = isEarth ? 0.95 : 0.0;
    earth.auroraGroup.visible = auroraOpacity > 0.01;
    for (const am of earth.auroraMats) {
      am.uniforms.uTime.value = time;
      am.uniforms.uOpacity.value = auroraOpacity;
    }

    // 3. Roche-Limit Captured Gas Stream (heroic in Jupiter mood, subtle ember in Flare, hidden in Earth low-orbit)
    const streamVis = isJup ? 1.0 : isFlare ? 0.36 : 0.0;
    roche.group.visible = streamVis > 0.01 || igniteIntensity > 0.02;
    const waveProgress = THREE.MathUtils.clamp((ignitePhase - 0.18) / 0.56, 0, 1);
    for (const sm of roche.streamMats) {
      sm.uniforms.uTime.value = time;
      sm.uniforms.uVisibility.value = Math.max(streamVis, igniteIntensity * 0.85);
      sm.uniforms.uIgniteWave.value = 0.42 + waveProgress * 0.58;
      sm.uniforms.uIgniteIntensity.value = igniteIntensity;
    }

    // 4. Solar Helium-Flash Corona & Solar Wind Particle Streaks
    const flareVis = isFlare ? 1.0 : 0.0;
    flare.group.visible = flareVis > 0.01;
    flare.coronaMat.uniforms.uTime.value = time;
    flare.coronaMat.uniforms.uOpacity.value = flareVis;
    const windMat = flare.windInst.material as THREE.MeshBasicMaterial;
    windMat.opacity = flareVis * 0.42;

    if (flare.group.visible) {
      for (let i = 0; i < flare.windData.length; i++) {
        const w = flare.windData[i];
        const travel = ((time * w.speed * 0.015 + w.phase) % 1.0) - 0.5;
        dummy.position
          .copy(w.basePos)
          .addScaledVector(windDir, travel * 78);
        dummy.quaternion.copy(windQuat);
        dummy.scale.set(1, 1, w.len);
        dummy.updateMatrix();
        flare.windInst.setMatrixAt(i, dummy.matrix);
      }
      flare.windInst.instanceMatrix.needsUpdate = true;
    }

    // 5. Jovian Ignition Focused Beam & Expanding Plasma Shockwave
    const beamActive = igniteIntensity > 0.01 && ignitePhase > 0.08 && ignitePhase < 0.86;
    igniteFX.beamMesh.visible = beamActive;
    if (beamActive) {
      const dist = stationAftWorld.distanceTo(igniteImpactPoint);
      igniteFX.beamMesh.position.copy(stationAftWorld);
      igniteFX.beamMesh.lookAt(igniteImpactPoint);
      igniteFX.beamMesh.scale.set(
        1.0 + igniteIntensity * 0.7,
        1.0 + igniteIntensity * 0.7,
        dist
      );
      igniteFX.beamMat.uniforms.uTime.value = time;
      igniteFX.beamMat.uniforms.uProgress.value = THREE.MathUtils.clamp(
        (ignitePhase - 0.08) / 0.24,
        0,
        1
      );
      igniteFX.beamMat.uniforms.uIntensity.value =
        igniteIntensity * smoothstepJS(0.86, 0.58, ignitePhase);
    }

    const shockPhase = THREE.MathUtils.clamp((ignitePhase - 0.24) / 0.72, 0, 1);
    const shockFade =
      smoothstepJS(0.24, 0.40, ignitePhase) * smoothstepJS(1.0, 0.72, ignitePhase);
    igniteFX.shockMesh.visible = shockFade > 0.01;
    igniteFX.shockMat.uniforms.uTime.value = time;
    igniteFX.shockMat.uniforms.uWave.value = shockPhase;
    igniteFX.shockMat.uniforms.uIntensity.value = shockFade * 0.92;

    jupiter.surfaceMat.uniforms.uIgniteWave.value = shockPhase;
    jupiter.surfaceMat.uniforms.uIgniteIntensity.value = shockFade * 0.95;
    jupiter.haloMat.uniforms.uIgniteIntensity.value = shockFade * 0.75;
  };

  return { group, update };
}

function smoothstepJS(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}
