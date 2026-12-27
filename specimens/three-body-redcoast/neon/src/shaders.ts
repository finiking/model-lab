import * as THREE from 'three';

/** 25 MW Solar-Amplification Radio Transmission Beam Cone (Metal-safe additive Fresnel GLSL) */
export function createRadioBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uSurge: { value: 0.0 },
      uColorCore: { value: new THREE.Color('#ff5d32') },
      uColorEdge: { value: new THREE.Color('#ff9d3b') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uSurge;
      uniform vec3 uColorCore;
      uniform vec3 uColorEdge;

      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;

      void main() {
        // vUv.y goes 0 at feed horn base -> 1 at sky tip
        float axialFade = smoothstep(0.0, 0.08, vUv.y) * pow(max(1.0 - vUv.y, 1e-5), 1.45);

        // Soft cylindrical Fresnel core (brighter at center, smooth falloff at edges)
        float ndotv = abs(dot(normalize(vNormalWorld), normalize(vViewDir)));
        float coreMask = pow(max(ndotv, 1e-5), 1.35);

        // Traveling microwave carrier pulses along beam axis
        float pulseSpeed = 3.2 + uSurge * 5.0;
        float wave1 = 0.5 + 0.5 * sin(vUv.y * 28.0 - uTime * pulseSpeed);
        float wave2 = 0.5 + 0.5 * sin(vUv.y * 64.0 - uTime * (pulseSpeed * 1.9));
        float carrier = 0.55 + 0.30 * pow(max(wave1, 1e-5), 2.5) + 0.15 * wave2;

        // Subtle helical phase lines
        float angleStripe = 0.85 + 0.15 * sin(vUv.x * 37.699 + vUv.y * 12.0 - uTime * 2.0);

        float alpha = axialFade * coreMask * carrier * angleStripe * (0.28 + uSurge * 0.24) * uIntensity;
        alpha = clamp(alpha, 0.0, 0.58);

        vec3 col = mix(uColorEdge, uColorCore, coreMask) * (0.85 + uSurge * 0.45);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/** Pulsing Concentric Frequency Wave Ring shader */
export function createWaveRingMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#ff7a3d') },
      uOpacity: { value: 0.7 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float radial = 1.0 - abs(vUv.y - 0.5) * 2.0;
        float glow = pow(max(radial, 1e-5), 1.8);
        gl_FragColor = vec4(uColor * 1.15, clamp(glow * uOpacity, 0.0, 0.85));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/** Volumetric Security Searchlight Cone */
export function createSearchlightMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#dbeaff') },
      uOpacity: { value: 0.18 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      void main() {
        float ndotv = abs(dot(normalize(vNormalWorld), normalize(vViewDir)));
        float edge = pow(max(ndotv, 1e-5), 1.6);
        float lenFade = smoothstep(0.0, 0.06, vUv.y) * pow(max(1.0 - vUv.y, 1e-5), 1.8);
        float a = clamp(edge * lenFade * uOpacity, 0.0, 0.42);
        gl_FragColor = vec4(uColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/** Crystal-Clear Anti-Reflective Fresnel Acrylic Cutaway Pane (NO transmission!) */
export function createAcrylicCutawayMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTint: { value: new THREE.Color('#9ec9e6') },
      uOpacity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTint;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      void main() {
        float ndotv = clamp(abs(dot(normalize(vNormalWorld), normalize(vViewDir))), 0.0, 1.0);
        float fresnel = pow(max(1.0 - ndotv, 1e-5), 3.4);

        // Delicate diagonal museum-glass reflection sheen & beveled border highlight
        float sheen = smoothstep(0.92, 1.0, sin((vUv.x * 0.75 + vUv.y * 0.55) * 6.2831));
        float edgeX = smoothstep(0.46, 0.50, abs(vUv.x - 0.5));
        float edgeY = smoothstep(0.45, 0.50, abs(vUv.y - 0.5));
        float border = max(edgeX, edgeY);

        float alpha = (0.03 + fresnel * 0.14 + sheen * 0.045 + border * 0.16) * uOpacity;
        vec3 col = mix(uTint, vec3(0.86, 0.94, 1.0), border * 0.7 + fresnel * 0.4);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.28));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/** 25 MW Vacuum Klystron Pulsing Microwave Core shader */
export function createKlystronPlasmaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSurge: { value: 0 },
      uPhase: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSurge;
      uniform float uPhase;
      varying vec2 vUv;
      void main() {
        float flow = 0.5 + 0.5 * sin(vUv.y * 24.0 - uTime * (4.0 + uSurge * 7.0) + uPhase);
        float pulse = 0.65 + 0.35 * sin(uTime * 3.0 + uPhase);
        vec3 amber = vec3(1.0, 0.54, 0.16);
        vec3 violet = vec3(0.68, 0.26, 0.96);
        vec3 col = mix(violet, amber, flow) * (0.85 + pulse * 0.3 + uSurge * 0.55);
        gl_FragColor = vec4(col, 0.94);
      }
    `,
    transparent: true,
  });
}

/** Droplet Inertialess Maneuver Icy-Blue Plasma Trail Ribbon */
export function createPlasmaTrailMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0.0 },
      uColor: { value: new THREE.Color('#6fe6ff') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float across = 1.0 - abs(vUv.y - 0.5) * 2.0;
        float core = pow(max(across, 1e-5), 2.2);
        float along = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
        float a = clamp(core * along * uOpacity, 0.0, 0.92);
        gl_FragColor = vec4(uColor * 1.25, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/** Swirling 3D Greater Khingan Snowfall / Blizzard Particle System */
export interface SnowstormHandle {
  points: THREE.Points;
  update: (time: number, intensity: number, windStrength: number) => void;
}

export function createSnowstormSystem(count = 2600): SnowstormHandle {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    // Deterministic pseudo-random distribution around the diorama volume
    const h1 = Math.abs(Math.sin(i * 12.9898 + 1.23) * 43758.5453) % 1;
    const h2 = Math.abs(Math.sin(i * 78.233 + 4.56) * 28461.1234) % 1;
    const h3 = Math.abs(Math.sin(i * 39.425 + 7.89) * 19532.9876) % 1;

    positions[i * 3] = (h1 - 0.5) * 34.0;
    positions[i * 3 + 1] = h2 * 22.0 - 4.0;
    positions[i * 3 + 2] = (h3 - 0.5) * 28.0;

    seeds[i * 3] = 0.55 + (i % 13) * 0.07; // fall speed
    seeds[i * 3 + 1] = (i % 100) * 0.0628; // swirl phase
    seeds[i * 3 + 2] = 1.6 + (i % 7) * 0.45; // flake size
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.35 },
      uWind: { value: 0.8 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uIntensity;
      uniform float uWind;
      uniform float uPixelRatio;

      varying float vAlpha;

      void main() {
        vec3 p = position;
        float speed = aSeed.x * (1.2 + uWind * 1.4);
        float phase = aSeed.y;

        // Vertical falling wrap within [-4, 18]
        p.y = mod(p.y - uTime * speed + 4.0, 22.0) - 4.0;
        // Horizontal gale sweep + turbulent swirl
        p.x = mod(p.x + uTime * uWind * 2.4 + sin(uTime * 1.3 + phase) * 0.9 + 17.0, 34.0) - 17.0;
        p.z = mod(p.z + uTime * uWind * 0.85 + cos(uTime * 1.1 + phase) * 0.7 + 14.0, 28.0) - 14.0;

        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        float dist = max(-mvPosition.z, 1.0);
        gl_PointSize = clamp((aSeed.z * 28.0 * uPixelRatio) / dist, 1.5, 9.5);
        gl_Position = projectionMatrix * mvPosition;

        // Fade near top/bottom wrap boundaries
        float yFade = smoothstep(-4.0, -1.5, p.y) * smoothstep(18.0, 15.0, p.y);
        vAlpha = yFade * uIntensity;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;
        float soft = pow(max(1.0 - d * 2.0, 1e-5), 1.8);
        gl_FragColor = vec4(0.78, 0.86, 0.94, soft * vAlpha * 0.72);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  return {
    points,
    update(time: number, intensity: number, windStrength: number) {
      mat.uniforms.uTime.value = time;
      mat.uniforms.uIntensity.value = intensity;
      mat.uniforms.uWind.value = windStrength;
    },
  };
}
