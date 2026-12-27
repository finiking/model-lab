import * as THREE from 'three';

/**
 * Renders the seamless Arctic Sky Dome (Golden Dusk twilight <-> Deep Polar Night + twinkling stars)
 * plus 3 layered animated GLSL Aurora Borealis curtains dancing across the polar sky.
 */
export class SkyAuroraSystem {
  public readonly root = new THREE.Group();

  private readonly skyMat: THREE.ShaderMaterial;
  private readonly auroraMats: THREE.ShaderMaterial[] = [];
  private readonly auroraMeshes: THREE.Mesh[] = [];

  public readonly sunDirection = new THREE.Vector3(0.55, 0.135, 0.82).normalize();

  constructor() {
    // 1. Procedural Arctic Sky Dome (Radius 820)
    const skyGeo = new THREE.SphereGeometry(820, 48, 32);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uNight: { value: 0 },
        uSunDir: { value: this.sunDirection.clone() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uNight;
        uniform vec3 uSunDir;
        varying vec3 vWorldDir;

        float hash31(vec3 p) {
          p = fract(p * vec3(443.897, 441.423, 437.195));
          p += dot(p, p.yzx + 19.19);
          return fract((p.x + p.y) * p.z);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
          float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
          float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
          float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float elev = max(0.0, dir.y);

          // --- GOLDEN ARCTIC DUSK GRADIENT ---
          vec3 duskZenith = vec3(0.06, 0.14, 0.28);
          vec3 duskMid = vec3(0.20, 0.36, 0.56);
          vec3 duskHorizon = vec3(0.76, 0.50, 0.36);

          vec3 duskCol = mix(duskHorizon, duskMid, smoothstep(0.0, 0.24, elev));
          duskCol = mix(duskCol, duskZenith, smoothstep(0.18, 0.78, elev));

          // Warm Mie golden sun glow near low horizon sun
          float sunDot = max(0.0, dot(dir, normalize(uSunDir)));
          float sunHalo = pow(sunDot, 7.0) * 0.58 + pow(sunDot, 42.0) * 0.95;
          float sunDisc = smoothstep(0.9991, 0.99965, sunDot) * 2.6;
          duskCol += vec3(1.0, 0.68, 0.36) * sunHalo;
          duskCol += vec3(1.0, 0.92, 0.78) * sunDisc;

          // Subtle twilight ice-cloud cirrus streaks
          if (dir.y > 0.01) {
            vec2 cloudUv = dir.xz / (dir.y + 0.18) * 1.4 + vec2(uTime * 0.004, 0.0);
            float c1 = noise2(cloudUv * 2.2);
            float c2 = noise2(cloudUv * 5.0 + 3.1);
            float cloud = smoothstep(0.45, 0.85, c1 * 0.65 + c2 * 0.35) * smoothstep(0.01, 0.14, dir.y) * smoothstep(0.75, 0.18, dir.y);
            vec3 cloudCol = mix(vec3(0.82, 0.64, 0.54), vec3(1.0, 0.76, 0.48), pow(sunDot, 3.0));
            duskCol = mix(duskCol, cloudCol, cloud * 0.28);
          }

          // --- POLAR NIGHT SKY ---
          vec3 nightZenith = vec3(0.008, 0.018, 0.048);
          vec3 nightMid = vec3(0.016, 0.044, 0.095);
          vec3 nightHorizon = vec3(0.032, 0.088, 0.145);
          vec3 nightCol = mix(nightHorizon, nightMid, smoothstep(0.0, 0.28, elev));
          nightCol = mix(nightCol, nightZenith, smoothstep(0.22, 0.82, elev));

          // Soft emerald-teal aurora sky glow reflected in polar upper atmosphere
          float auroraBand = exp(-pow((elev - 0.32) * 3.8, 2.0));
          nightCol += vec3(0.02, 0.13, 0.10) * auroraBand;

          // Crisp multi-scale twinkling polar starfield
          if (dir.y > 0.02 && uNight > 0.05) {
            vec3 starCell = floor(dir * 260.0);
            float r = hash31(starCell);
            if (r > 0.992) {
              vec3 cellCenter = normalize(starCell + 0.5);
              float d = length(dir - cellCenter) * 260.0;
              float starBright = smoothstep(0.38, 0.04, d);
              float twinkle = 0.65 + 0.35 * sin(uTime * (2.0 + r * 6.0) + r * 120.0);
              vec3 starTint = mix(vec3(0.76, 0.88, 1.0), vec3(1.0, 0.92, 0.78), fract(r * 73.1));
              nightCol += starTint * starBright * twinkle * smoothstep(0.02, 0.18, dir.y) * 1.45;
            }
          }

          vec3 finalCol = mix(duskCol, nightCol, uNight);

          // Below-horizon dark ocean/ice reflection band
          if (dir.y < 0.0) {
            vec3 belowCol = mix(vec3(0.18, 0.24, 0.32), vec3(0.015, 0.035, 0.065), uNight);
            finalCol = mix(finalCol, belowCol, smoothstep(0.0, -0.08, dir.y));
          }

          gl_FragColor = vec4(finalCol, 1.0);
        }
      `,
    });

    const skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    skyMesh.frustumCulled = false;
    this.root.add(skyMesh);

    // 2. Multi-Layer Dancing GLSL Aurora Borealis Curtains
    this.createAuroraCurtain(0, 390, 145, 118, 0.0, 0.85, 1.0);
    this.createAuroraCurtain(1, 470, 180, 142, 1.7, 0.58, 0.88);
    this.createAuroraCurtain(2, 325, 125, 96, 3.4, -0.45, 0.78);
  }

  private createAuroraCurtain(
    index: number,
    radius: number,
    height: number,
    baseY: number,
    phase: number,
    yawOffset: number,
    intensityScale: number
  ): void {
    // Curved ribbon geometry arcing dramatically across the polar sky
    const segU = 110;
    const segV = 24;
    const geo = new THREE.BufferGeometry();
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const arcSpan = Math.PI * 1.45;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const angle = yawOffset + (u - 0.5) * arcSpan;
      // S-curve meandering magnetic curtain fold
      const rMod =
        radius +
        Math.sin(u * Math.PI * 3.0 + phase) * 58 +
        Math.cos(u * Math.PI * 5.0 + phase * 1.7) * 24;
      const x = Math.sin(angle) * rMod;
      const z = Math.cos(angle) * rMod;

      for (let iv = 0; iv <= segV; iv++) {
        const v = iv / segV; // 0 = lower bright emerald edge, 1 = upper violet crown
        const y = baseY + v * height;
        // Upper curtain tilts gently inward toward magnetic zenith
        const lean = 1.0 - v * 0.14;
        positions.push(x * lean, y, z * lean);
        uvs.push(u, v);
      }
    }

    const stride = segV + 1;
    for (let iu = 0; iu < segU; iu++) {
      for (let iv = 0; iv < segV; iv++) {
        const a = iu * stride + iv;
        const b = (iu + 1) * stride + iv;
        const c = (iu + 1) * stride + (iv + 1);
        const d = iu * stride + (iv + 1);
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uPhase: { value: phase + index * 2.1 },
        uScale: { value: intensityScale },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uPhase;
        varying vec2 vUv;

        void main() {
          vUv = uv;
          vec3 pos = position;
          // Graceful solar-wind undulation of the magnetic curtain folds
          float wave1 = sin(uv.x * 11.0 + uTime * 0.42 + uPhase) * 18.0;
          float wave2 = cos(uv.x * 21.0 - uTime * 0.65 + uPhase * 1.3) * 8.5;
          pos.x += (wave1 + wave2) * (0.45 + uv.y * 0.65);
          pos.z += sin(uv.x * 8.5 - uTime * 0.34 + uPhase) * 16.0;
          pos.y += sin(uv.x * 9.0 + uTime * 0.35 + uPhase) * 10.0 * (1.0 - uv.y * 0.5);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        uniform float uPhase;
        uniform float uScale;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          if (uOpacity <= 0.002) discard;

          // End caps smooth taper
          float edgeX = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);

          // Vertical magnetic field ray striations
          float rayCoord = vUv.x * 38.0 + sin(vUv.x * 9.0 + uTime * 0.25 + uPhase) * 1.8;
          float ray1 = noise(vec2(rayCoord, uTime * 0.22 + uPhase));
          float ray2 = noise(vec2(rayCoord * 2.4 + 4.2, -uTime * 0.34 + vUv.y * 1.2));
          float rays = smoothstep(0.22, 0.92, ray1 * 0.62 + ray2 * 0.55);

          // Shimmering vertical envelope: sharp luminous bottom rim, wispy tall upper curtains
          float lowerRim = smoothstep(0.0, 0.11, vUv.y);
          float upperFade = pow(max(0.0, 1.0 - vUv.y), 1.65);
          float pulse = 0.72 + 0.28 * sin(vUv.x * 16.0 - uTime * 0.9 + uPhase);

          // Authentic polar altitude emission colors:
          // Lower edge: intense emerald-mint oxygen 557.7nm
          // Mid: luminous cyan-teal
          // Upper tips: nitrogen/oxygen violet-magenta 630nm
          vec3 colEmerald = vec3(0.12, 1.0, 0.52);
          vec3 colTeal = vec3(0.05, 0.88, 0.86);
          vec3 colViolet = vec3(0.62, 0.24, 0.96);

          vec3 col = mix(colEmerald, colTeal, smoothstep(0.08, 0.42, vUv.y));
          col = mix(col, colViolet, smoothstep(0.40, 0.88, vUv.y));

          // Extra bright luminous ionization ribbon right along lower edge
          float bottomEdgeGlow = exp(-pow((vUv.y - 0.10) * 10.5, 2.0)) * 0.75;
          col += vec3(0.18, 1.0, 0.64) * bottomEdgeGlow;

          float alpha = edgeX * lowerRim * upperFade * (0.28 + rays * 0.88) * pulse * uOpacity * uScale * 0.68;
          gl_FragColor = vec4(col * alpha * 1.35, alpha);
        }
      `,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    this.auroraMats.push(mat);
    this.auroraMeshes.push(mesh);
    this.root.add(mesh);
  }

  public update(time: number, nightFactor: number, shipX: number, shipZ: number): void {
    // Keep sky dome and aurora centered on the moving vessel
    this.root.position.set(shipX, 0, shipZ);

    this.skyMat.uniforms.uTime.value = time;
    this.skyMat.uniforms.uNight.value = nightFactor;

    // Aurora smoothly emerges as Polar Night deepens
    const auroraOp = THREE.MathUtils.smoothstep(nightFactor, 0.12, 0.92);
    for (let i = 0; i < this.auroraMats.length; i++) {
      this.auroraMats[i].uniforms.uTime.value = time;
      this.auroraMats[i].uniforms.uOpacity.value = auroraOp;
      this.auroraMeshes[i].visible = auroraOp > 0.005;
    }
  }
}
