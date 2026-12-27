import * as THREE from 'three';

const WAKE_COUNT = 28;

/**
 * Custom GLSL Arctic Ocean Surface:
 * - Dark frigid abyssal water with multi-directional specular ripples
 * - Golden twilight sun glints <-> Polar night aurora reflection & moonlight
 * - Real-time 28-point world-space vessel wake trail painting turbulent white foam,
 *   propeller wash, and aerated turquoise slush directly along the broken ice channel.
 */
export class OceanSystem {
  public readonly mesh: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;

  // Ring buffer of recent ship wake positions: (worldX, worldZ, wakeWidth, intensity)
  private readonly wakePoints: THREE.Vector4[] = [];
  private lastWakeX = 0;
  private lastWakeZ = 0;
  private initializedWake = false;

  constructor(sunDir: THREE.Vector3) {
    for (let i = 0; i < WAKE_COUNT; i++) {
      this.wakePoints.push(new THREE.Vector4(0, -i * 5, 5.5, 0.0));
    }

    const geo = new THREE.PlaneGeometry(1500, 1500, 1, 1);
    geo.rotateX(-Math.PI * 0.5);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uNight: { value: 0 },
        uSunDir: { value: sunDir.clone() },
        uShipPos: { value: new THREE.Vector3() },
        uShipFwd: { value: new THREE.Vector2(0, 1) },
        uRamming: { value: 0 },
        uFogColor: { value: new THREE.Color('#6b7b8f') },
        uFogDensity: { value: 0.0022 },
        uWakePoints: { value: this.wakePoints },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uNight;
        uniform vec3 uSunDir;
        uniform vec3 uShipPos;
        uniform vec2 uShipFwd;
        uniform float uRamming;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform vec4 uWakePoints[${WAKE_COUNT}];

        varying vec3 vWorldPos;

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

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = m * p * 2.05;
            a *= 0.5;
          }
          return v;
        }

        float waveHeight(vec2 p, float t) {
          float w = 0.0;
          w += sin(p.x * 0.28 + p.y * 0.19 + t * 1.45) * 0.14;
          w += sin(p.x * -0.42 + p.y * 0.36 + t * 1.95) * 0.09;
          w += (noise(p * 0.45 + vec2(t * 0.4, -t * 0.3)) - 0.5) * 0.22;
          w += (noise(p * 1.35 + vec2(-t * 0.75, t * 0.55)) - 0.5) * 0.09;
          return w;
        }

        void main() {
          vec2 p = vWorldPos.xz;
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float dist = length(cameraPosition - vWorldPos);

          // Procedural wave normal via finite difference
          float eps = 0.22;
          float h0 = waveHeight(p, uTime);
          float hx = waveHeight(p + vec2(eps, 0.0), uTime);
          float hz = waveHeight(p + vec2(0.0, eps), uTime);
          vec3 N = normalize(vec3((h0 - hx) / eps, 1.0, (h0 - hz) / eps));

          // Compute dynamic open-water wake foam along ship's world trajectory
          float wakeFoam = 0.0;
          float propWash = 0.0;
          for (int i = 0; i < ${WAKE_COUNT}; i++) {
            vec4 wp = uWakePoints[i];
            if (wp.w > 0.01) {
              float d = length(p - wp.xy);
              float age = float(i) / float(${WAKE_COUNT});
              float halfW = wp.z * (0.85 + age * 0.65);
              float core = exp(-pow(d / max(1.0, halfW * 0.52), 2.0)) * wp.w * (1.0 - age * 0.85);
              float edge = exp(-pow((d - halfW * 0.82) / 1.9, 2.0)) * wp.w * (1.0 - age * 0.7);
              propWash = max(propWash, core);
              wakeFoam = max(wakeFoam, core * 0.92 + edge * 0.55);
            }
          }

          // Bow crush foam halo right around the cutting stem
          vec2 toShip = p - uShipPos.xz;
          vec2 right = vec2(uShipFwd.y, -uShipFwd.x);
          float localZ = dot(toShip, uShipFwd);
          float localX = dot(toShip, right);
          float bowProximity = exp(-pow((localZ - 14.5) / 6.5, 2.0) - pow(localX / (4.2 + uRamming * 2.0), 2.0));
          float hullRub = smoothstep(18.0, -16.0, localZ) * smoothstep(-19.5, -14.0, localZ) *
                          exp(-pow((abs(localX) - 5.2) / 1.65, 2.0));
          wakeFoam = max(wakeFoam, bowProximity * (0.78 + uRamming * 0.45));
          wakeFoam = max(wakeFoam, hullRub * 0.62);

          // Turbulent foam texture breakup
          float foamNoise = fbm(p * 0.52 - uShipFwd * uTime * 1.4);
          float foamFine = noise(p * 2.1 + vec2(uTime * 0.8, -uTime * 0.6));
          float foamMask = smoothstep(0.24, 0.82, wakeFoam * (0.65 + foamNoise * 0.72) + foamFine * wakeFoam * 0.35);

          // Perturb normal extra in turbulent prop wash
          N = normalize(N + vec3(foamNoise - 0.5, 0.0, foamFine - 0.5) * wakeFoam * 0.45);

          // Deep Arctic ocean palette
          vec3 duskDeep = vec3(0.014, 0.048, 0.088);
          vec3 duskShallow = vec3(0.035, 0.135, 0.215);
          vec3 nightDeep = vec3(0.005, 0.016, 0.036);
          vec3 nightShallow = vec3(0.012, 0.055, 0.092);

          vec3 deepCol = mix(duskDeep, nightDeep, uNight);
          vec3 shallowCol = mix(duskShallow, nightShallow, uNight);

          float fresnel = pow(1.0 - max(0.0, dot(N, viewDir)), 4.0);
          vec3 skyReflDusk = mix(vec3(0.24, 0.39, 0.56), vec3(0.90, 0.58, 0.38), pow(max(0.0, dot(reflect(-viewDir, N), uSunDir)), 3.0));
          vec3 skyReflNight = mix(vec3(0.02, 0.06, 0.11), vec3(0.08, 0.34, 0.26), 0.5 + 0.5 * sin(p.x * 0.015 + uTime * 0.4));
          vec3 skyRefl = mix(skyReflDusk, skyReflNight, uNight);

          vec3 waterCol = mix(deepCol, shallowCol, clamp(propWash * 0.9 + fresnel * 0.35, 0.0, 1.0));
          waterCol = mix(waterCol, skyRefl, fresnel * 0.72);

          // Crisp golden dusk sun specular glitter path
          vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
          float specBroad = pow(max(0.0, dot(N, halfVec)), 42.0) * 0.65;
          float specSharp = pow(max(0.0, dot(N, halfVec)), 280.0) * 2.4;
          vec3 sunSpec = vec3(1.0, 0.76, 0.46) * (specBroad + specSharp) * (1.0 - uNight);
          waterCol += sunSpec;

          // Polar Night emerald-cyan aurora shimmer reflected on dark choppy open water
          if (uNight > 0.02) {
            float auroraRipple = pow(max(0.0, dot(N, normalize(vec3(0.15, 0.75, 0.65) + viewDir))), 24.0);
            float shimmer = 0.55 + 0.45 * sin(p.x * 0.04 + p.y * 0.02 + uTime * 0.8);
            vec3 auroraTint = mix(vec3(0.08, 0.95, 0.58), vec3(0.45, 0.28, 0.92), 0.5 + 0.5 * sin(p.y * 0.02 - uTime * 0.35));
            waterCol += auroraTint * (auroraRipple * 0.52 + fresnel * 0.22 * shimmer) * uNight;
          }

          // Blend white-cyan ice-brash & propeller wake foam
          vec3 foamColDusk = vec3(0.84, 0.91, 0.96);
          vec3 foamColNight = vec3(0.28, 0.46, 0.56);
          vec3 foamCol = mix(foamColDusk, foamColNight, uNight * 0.82);
          waterCol = mix(waterCol, foamCol, clamp(foamMask * 0.88, 0.0, 0.92));

          // Exponential distance fog matching scene atmosphere
          float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
          waterCol = mix(waterCol, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(waterCol, 1.0);
        }
      `,
    });

    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.position.y = -0.14;
    this.mesh.renderOrder = -1;
  }

  public update(
    time: number,
    nightFactor: number,
    shipX: number,
    shipZ: number,
    heading: number,
    speed: number,
    rammingFactor: number,
    fogColor: THREE.Color,
    fogDensity: number
  ): void {
    this.mesh.position.x = shipX;
    this.mesh.position.z = shipZ;

    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);

    // Emit a wake node behind stern every ~4.6 units of ship travel
    const sternX = shipX - fwdX * 14.5;
    const sternZ = shipZ - fwdZ * 14.5;

    if (!this.initializedWake) {
      this.initializedWake = true;
      this.lastWakeX = sternX;
      this.lastWakeZ = sternZ;
      for (let i = 0; i < WAKE_COUNT; i++) {
        this.wakePoints[i].set(sternX - fwdX * i * 4.5, sternZ - fwdZ * i * 4.5, 5.4, Math.max(0, 1 - i / WAKE_COUNT) * 0.85);
      }
    } else {
      const moved = Math.hypot(sternX - this.lastWakeX, sternZ - this.lastWakeZ);
      if (moved >= 4.4) {
        for (let i = WAKE_COUNT - 1; i > 0; i--) {
          this.wakePoints[i].copy(this.wakePoints[i - 1]);
        }
        const wakeIntensity = THREE.MathUtils.clamp(Math.abs(speed) / 8.5, 0.25, 1.25);
        const wakeW = 5.4 + rammingFactor * 2.4;
        this.wakePoints[0].set(sternX, sternZ, wakeW, wakeIntensity);
        this.lastWakeX = sternX;
        this.lastWakeZ = sternZ;
      }
    }

    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uNight.value = nightFactor;
    this.material.uniforms.uShipPos.value.set(shipX, 0, shipZ);
    this.material.uniforms.uShipFwd.value.set(fwdX, fwdZ);
    this.material.uniforms.uRamming.value = rammingFactor;
    this.material.uniforms.uFogColor.value.copy(fogColor);
    this.material.uniforms.uFogDensity.value = fogDensity;
  }
}
