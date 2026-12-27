import * as THREE from 'three';
import {
  createBowShockGeometry,
  createCruiserGeometrySet,
  createDropletGeometry,
  createFlagshipGeometrySet,
  createFrigateGeometrySet,
  createPlumeNeedleGeometry,
  createWakeRibbonGeometry,
} from './geometries';
import type { MaterialTextureBundle } from './textures';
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

interface ShipEntry {
  pos: THREE.Vector3;
  scale: number;
  lengthScale: number;
  classType: 'flagship' | 'cruiser' | 'frigate' | 'droplet';
  noseZ: number;
  sternZ: number;
  beamRadius: number;
  wakeLength: number;
  seed: number;
}

interface FlagshipRig {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  midRing: THREE.Mesh;
  foreRing: THREE.Mesh;
  bowShock: THREE.Mesh;
  brakingCone: THREE.Mesh;
  basePos: THREE.Vector3;
  scale: number;
  seed: number;
}

interface DropletRig {
  group: THREE.Group;
  haloRing: THREE.Mesh;
  basePos: THREE.Vector3;
  scale: number;
  seed: number;
}

export interface FleetSystem {
  group: THREE.Group;
  shipCount: number;
  leadFlagshipPos: THREE.Vector3;
  leadDropletPos: THREE.Vector3;
  update: (state: SimulationState) => void;
  dispose: () => void;
}

function createBowShockMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDust: { value: 1.0 },
      uBraking: { value: 0.0 },
      uSpeed: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying float vSeed;
      varying float vGain;

      #ifdef USE_INSTANCING
        attribute float aSeed;
        attribute float aBowGain;
      #endif

      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING
          vSeed = aSeed;
          vGain = aBowGain;
          mat4 instMat = instanceMatrix;
          vec4 worldPos = modelMatrix * instMat * vec4(position, 1.0);
          mat3 normMat = mat3(modelMatrix) * mat3(instMat);
          vNormalW = normalize(normMat * normal);
        #else
          vSeed = 0.37;
          vGain = 0.88;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
        #endif
        vViewDirW = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDust;
      uniform float uBraking;
      uniform float uSpeed;

      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying float vSeed;
      varying float vGain;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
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

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewDirW);
        float ndotv = abs(dot(N, V));

        // Razor-thin Fresnel plasma bow-wave so dark obsidian prow stays crystal clear inside!
        float fresnel = pow(max(1.0 - ndotv, 1e-5), 2.55);
        float coreShell = pow(max(1.0 - ndotv, 1e-5), 1.15) * 0.11;

        float apexBright = exp(-pow(vUv.y * 2.8, 2.0));
        float axialFade = smoothstep(0.0, 0.05, vUv.y) * pow(max(1.0 - vUv.y, 1e-5), 1.55);

        float flow = uTime * (0.9 + 0.6 * uSpeed) + vSeed * 19.0;
        float stria = noise2(vec2(vUv.x * 16.0, vUv.y * 10.0 - flow * 1.4));
        float plasma = 0.68 + 0.32 * stria;

        // Concentric electromagnetic braking field waves active during Antimatter Braking phase
        float brakeRipples = 0.62 + 0.38 * sin(vUv.y * 38.0 - uTime * (4.6 + uSpeed * 1.5) + vSeed * 12.0);

        // Cold luminous sapphire-cyan ionized dust bow shock
        vec3 dustCol = mix(vec3(0.28, 0.58, 0.96), vec3(0.74, 0.90, 1.0), apexBright * 0.68 + fresnel * 0.32);
        dustCol += vec3(0.20, 0.13, 0.06) * (1.0 - apexBright) * stria * uDust;

        // Vivid pale-violet to ice-white forward antimatter braking shield
        vec3 brakeCol = mix(vec3(0.60, 0.40, 1.0), vec3(0.95, 0.93, 1.0), apexBright * 0.62 + fresnel * 0.45);

        float dustGain = (0.02 + 0.78 * uDust) * (0.9 + 0.34 * clamp((uSpeed - 1.0) / 3.0, 0.0, 1.0));
        float brakeGain = uBraking * 1.42 * brakeRipples;

        vec3 col = dustCol * dustGain + brakeCol * brakeGain;
        float alpha = (fresnel * 0.88 + coreShell + apexBright * 0.30) * axialFade * plasma * vGain;
        alpha *= clamp(dustGain + brakeGain * 0.95, 0.0, 1.45);

        col = clamp(col * alpha, vec3(0.0), vec3(1.18));
        if (length(col) < 0.002) discard;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
      }
    `,
  });
}

function createWakeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDust: { value: 1.0 },
      uBraking: { value: 0.0 },
      uSpeed: { value: 1.0 },
    },
    vertexShader: `
      attribute float aWakeSeed;
      attribute float aWakeBoost;

      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying float vSeed;
      varying float vBoost;

      void main() {
        vUv = uv;
        vSeed = aWakeSeed;
        vBoost = aWakeBoost;
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        mat3 normMat = mat3(modelMatrix) * mat3(instanceMatrix);
        vNormalW = normalize(normMat * normal);
        vViewDirW = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDust;
      uniform float uBraking;
      uniform float uSpeed;

      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying float vSeed;
      varying float vBoost;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.17, 789.31));
        p += dot(p, p + 31.42);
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

      void main() {
        float phaseAmp = 0.008 + 1.0 * uDust + 0.28 * uBraking;
        if (phaseAmp < 0.015) discard;

        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewDirW);
        float ndotv = abs(dot(N, V));
        // Boost visibility gracefully from high-altitude overhead telescopic View 4!
        float overheadFactor = smoothstep(0.32, 0.88, abs(V.y));

        float axial = vUv.y; // 0 at ship -> 1 at far tail
        float headFade = smoothstep(0.0, 0.09, axial);
        float tailFade = pow(max(1.0 - axial, 1e-5), 1.32);

        float flow = uTime * (0.48 + 0.38 * uSpeed) + vSeed * 27.0;

        float shapeMask = 0.0;
        float shearCoord = 0.0;

        if (vUv.x > 1.5) {
          // Crossed axial wake card: razor-crisp hollowed twin sheared dust-tunnel walls
          float lat = abs((vUv.x - 2.0) * 2.0 - 1.0);
          float outerWall = exp(-pow((lat - 0.76) / 0.19, 2.0));
          float innerMist = exp(-pow(lat / 0.50, 2.0)) * 0.16;
          float edgeClip = smoothstep(1.0, 0.88, lat);
          float viewFade = smoothstep(0.14, 0.54, ndotv);
          shapeMask = (outerWall * 0.95 + innerMist) * edgeClip * viewFade * (1.0 + overheadFactor * 0.85);
          shearCoord = (vUv.x - 2.0) * 6.0;
        } else {
          // Hollow 3D cylinder dust-tunnel sheath: tight Fresnel outer wall
          float wallRim = pow(max(1.0 - ndotv, 1e-5), 1.85);
          shapeMask = wallRim * 0.82 + 0.05;
          shearCoord = vUv.x * 10.0;
        }

        float f1 = noise2(vec2(shearCoord, axial * 12.0 - flow));
        float f2 = noise2(vec2(shearCoord * 2.1 + 7.3, axial * 24.0 - flow * 1.7));
        float turb = 0.62 + 0.38 * f1 + 0.22 * f2;

        // Luminous silver-sapphire ionized dust walls with subtle warm backlit amber-dust fringes
        vec3 nearCol = vec3(0.42, 0.72, 1.0);
        vec3 farCol = vec3(0.16, 0.32, 0.58);
        vec3 amberRim = vec3(0.58, 0.42, 0.24) * smoothstep(0.16, 0.82, axial) * f1 * uDust;
        vec3 brakeTint = vec3(0.56, 0.40, 0.96);

        vec3 baseCol = mix(nearCol, farCol, pow(max(axial, 1e-5), 0.72)) + amberRim * 0.42;
        baseCol = mix(baseCol, brakeTint, uBraking * 0.65);

        float speedAmp = 0.95 + 0.42 * clamp((uSpeed - 1.0) / 3.0, 0.0, 1.0);
        float alpha = shapeMask * headFade * tailFade * turb * phaseAmp * speedAmp * vBoost;

        // Golden sweet-spot gain: unmistakably carved wakes in Hero & Wake views, ZERO snowy whiteout!
        float gain = mix(0.28, 0.44, overheadFactor);
        vec3 outCol = clamp(baseCol * alpha * gain, vec3(0.0), vec3(0.56));

        if (length(outCol) < 0.0012) discard;
        gl_FragColor = vec4(outCol, clamp(alpha * 0.36, 0.0, 0.65));
      }
    `,
  });
}

function createPlumeMaterial(isBrakingForward: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: isBrakingForward ? 0.0 : 1.0 },
      uSpeed: { value: 1.0 },
      uForwardMode: { value: isBrakingForward ? 1.0 : 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vSeed;
      varying float vGain;
      #ifdef USE_INSTANCING
        attribute float aPlumeSeed;
        attribute float aPlumeGain;
      #endif

      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING
          vSeed = aPlumeSeed;
          vGain = aPlumeGain;
          vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vSeed = 0.5;
          vGain = 1.05;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uSpeed;
      uniform float uForwardMode;

      varying vec2 vUv;
      varying float vSeed;
      varying float vGain;

      void main() {
        if (uIntensity < 0.01) discard;

        float rad = abs(vUv.x * 2.0 - 1.0);
        float axial = vUv.y; // 0 = engine nozzle, 1 = needle tip

        // Tight, razor-clinical collimated Cherenkov beam (zero diffuse haze!)
        float coreBeam = exp(-pow(rad / 0.19, 2.0));
        float outerHalo = exp(-pow(rad / 0.54, 2.0)) * 0.34;
        float axialFalloff = smoothstep(0.0, 0.03, axial) * pow(max(1.0 - axial, 1e-5), 1.85);

        float pulse = 0.90 + 0.10 * sin(axial * 30.0 - uTime * (6.8 + uSpeed * 2.4) + vSeed * 25.0);

        vec3 aftCore = vec3(0.84, 0.94, 1.0);
        vec3 aftSheath = mix(vec3(0.28, 0.62, 1.0), vec3(0.42, 0.36, 0.92), axial);

        vec3 fwdCore = vec3(0.95, 0.92, 1.0);
        vec3 fwdSheath = mix(vec3(0.64, 0.42, 1.0), vec3(0.42, 0.72, 1.0), axial);

        vec3 coreCol = mix(aftCore, fwdCore, uForwardMode);
        vec3 sheathCol = mix(aftSheath, fwdSheath, uForwardMode);

        vec3 col = coreCol * coreBeam * 0.92 + sheathCol * outerHalo * 0.76;
        float speedGain = 0.95 + 0.30 * clamp((uSpeed - 1.0) / 3.0, 0.0, 1.0);
        col *= axialFalloff * pulse * uIntensity * speedGain * vGain;

        col = clamp(col, vec3(0.0), vec3(1.18));
        if (length(col) < 0.002) discard;
        gl_FragColor = vec4(col, clamp((coreBeam + outerHalo) * axialFalloff * uIntensity * vGain, 0.0, 0.9));
      }
    `,
  });
}

/**
 * Generates the mathematically disciplined 1,047-vessel Trisolaran First Fleet formation.
 * Flight heading: -Z (toward distant Sol). Trailing wakes stretch along +Z.
 */
function generateFleetManifest(): ShipEntry[] {
  const rng = createRng(20070501);
  const ships: ShipEntry[] = [];

  // 1. THREE HERO FLAGSHIP LEVIATHANS (generous commanding negative-space spacing!)
  const flagshipSpecs: Array<{ pos: [number, number, number]; scale: number }> = [
    { pos: [0, 0, -24], scale: 1.0 },
    { pos: [-112, 26, 82], scale: 0.86 },
    { pos: [116, -22, 98], scale: 0.84 },
  ];

  flagshipSpecs.forEach((spec, idx) => {
    ships.push({
      pos: new THREE.Vector3(...spec.pos),
      scale: spec.scale,
      lengthScale: 1.0,
      classType: 'flagship',
      noseZ: -82 * spec.scale,
      sternZ: 72 * spec.scale,
      beamRadius: 15.5 * spec.scale,
      wakeLength: 740 * spec.scale,
      seed: 0.11 + idx * 0.29,
    });
  });

  // 2. FOUR ADVANCE VANGUARD STRONG-INTERACTION DROPLET PROBES (`水滴编队`)
  // Clean non-overlapping diamond vanguard lattice framed inside View 3!
  const dropletSpecs: Array<{ pos: [number, number, number]; scale: number }> = [
    { pos: [0.5, 1.5, -214], scale: 1.0 },
    { pos: [-16.2, 8.8, -196], scale: 0.82 },
    { pos: [12.5, -4.6, -200], scale: 0.82 },
    { pos: [-3.8, -8.5, -189], scale: 0.75 },
  ];

  dropletSpecs.forEach((spec, idx) => {
    ships.push({
      pos: new THREE.Vector3(...spec.pos),
      scale: spec.scale,
      lengthScale: 1.0,
      classType: 'droplet',
      noseZ: -4.2 * spec.scale,
      sternZ: 7.4 * spec.scale,
      beamRadius: 2.5 * spec.scale,
      wakeLength: 210 * spec.scale,
      seed: 0.73 + idx * 0.17,
    });
  });

  // Generous sacred empty-space corridors around Hero Flagships & Vanguard Droplets!
  const isClear = (x: number, y: number, z: number, minPad: number): boolean => {
    for (let i = 0; i < 3; i++) {
      const f = flagshipSpecs[i];
      const dx = x - f.pos[0];
      const dy = y - f.pos[1];
      const dz = z - f.pos[2];
      // Wide majestic breathing corridor around Lead Flagship I so View 2 is uncluttered!
      const rx = (i === 0 ? 58 : 38) * f.scale + minPad;
      const ry = (i === 0 ? 44 : 30) * f.scale + minPad;
      const rz = (i === 0 ? 132 : 102) * f.scale + minPad;
      const dNorm = Math.hypot(dx / rx, dy / ry, dz / rz);
      if (dNorm < 1.0) return false;
    }
    // Keep clear of Flagship close-up camera sightline (-76, -15, -108) -> (3, 1, -18)
    if (z < -40 && z > -150 && x < -15 && x > -115 && y < 22 && y > -48) return false;
    // Keep clear of Vanguard Droplets & Vanguard camera corridor
    if (z < -130 && Math.hypot(x, y) < 62) return false;
    return true;
  };

  // 3. 320 MAINLINE HEAVY CRUISERS (`主力恒星级战舰`)
  const targetCruisers = 320;
  let cruiserCount = 0;

  const ranks = 16;
  for (let r = 0; r < ranks && cruiserCount < targetCruisers; r++) {
    const rankFrac = r / (ranks - 1);
    const zBase = -110 + rankFrac * 620;
    const maxSpanX = 68 + rankFrac * 340;
    const layersY = r < 3 ? 3 : 5;
    const colsPerSide = Math.max(2, Math.round(3 + rankFrac * 5));

    for (let ly = 0; ly < layersY && cruiserCount < targetCruisers; ly++) {
      const yFrac = (ly / (layersY - 1)) * 2 - 1;
      const yMax = 34 + rankFrac * 92;
      for (const side of [-1, 1]) {
        for (let c = 0; c < colsPerSide && cruiserCount < targetCruisers; c++) {
          const cFrac = (c + 0.45) / colsPerSide;
          const x = side * (28 + cFrac * (maxSpanX - 28)) + (rng() - 0.5) * 11.0;
          const z = zBase + cFrac * 86 + Math.abs(yFrac) * 32 + (rng() - 0.5) * 16.0;
          const yEnvelope = 1.0 - cFrac * 0.42;
          const y = yFrac * yMax * yEnvelope + (rng() - 0.5) * 9.0;

          if (!isClear(x, y, z, 14)) continue;
          if (rng() > 0.74 && r > 2) continue;

          const scale = 0.8 + rng() * 0.34;
          ships.push({
            pos: new THREE.Vector3(x, y, z),
            scale,
            lengthScale: 0.92 + rng() * 0.22,
            classType: 'cruiser',
            noseZ: -22.5 * scale,
            sternZ: 20.5 * scale,
            beamRadius: 4.5 * scale,
            wakeLength: 390 + rng() * 240,
            seed: rng(),
          });
          cruiserCount++;
        }
      }
    }
  }

  let guard = 0;
  while (cruiserCount < targetCruisers && guard < 5000) {
    guard++;
    const rankFrac = Math.pow(rng(), 0.85);
    const side = rng() < 0.5 ? -1 : 1;
    const cFrac = Math.pow(rng(), 0.76);
    const maxSpanX = 72 + rankFrac * 345;
    const x = side * (24 + cFrac * maxSpanX);
    const z = -104 + rankFrac * 640 + cFrac * 80;
    const y = (rng() * 2 - 1) * (30 + rankFrac * 88) * (1.0 - cFrac * 0.4);
    if (!isClear(x, y, z, 14)) continue;

    const scale = 0.8 + rng() * 0.34;
    ships.push({
      pos: new THREE.Vector3(x, y, z),
      scale,
      lengthScale: 0.92 + rng() * 0.22,
      classType: 'cruiser',
      noseZ: -22.5 * scale,
      sternZ: 20.5 * scale,
      beamRadius: 4.5 * scale,
      wakeLength: 380 + rng() * 240,
      seed: rng(),
    });
    cruiserCount++;
  }

  // 4. 720 ESCORT & BIOSPHERE / TRANSPORT FRIGATES (`护卫与生态舰`)
  const targetFrigates = 720;
  let frigateCount = 0;
  guard = 0;
  while (frigateCount < targetFrigates && guard < 10000) {
    guard++;
    const rankFrac = Math.pow(rng(), 0.82);
    const zBase = -108 + rankFrac * 860;
    const maxSpanX = 82 + rankFrac * 480;
    const maxSpanY = 40 + rankFrac * 145;

    const mode = rng();
    let x = 0;
    let y = 0;
    let z = zBase;

    if (mode < 0.64) {
      const side = rng() < 0.5 ? -1 : 1;
      const wingT = Math.pow(rng(), 0.78);
      x = side * (22 + wingT * maxSpanX);
      const strata = Math.round((rng() * 2 - 1) * 3) / 3;
      y = strata * maxSpanY * (1.0 - wingT * 0.42) + (rng() - 0.5) * 11.0;
      z = zBase + wingT * 112 + Math.abs(strata) * 38 + (rng() - 0.5) * 20.0;
    } else {
      const ang = rng() * Math.PI * 2;
      const rad = 0.22 + 0.78 * Math.sqrt(rng());
      x = Math.cos(ang) * rad * maxSpanX * 0.8;
      y = Math.sin(ang) * rad * maxSpanY * 0.78;
      z = zBase + rad * 88;
    }

    if (!isClear(x, y, z, 10)) continue;

    const scale = 0.74 + rng() * 0.44;
    ships.push({
      pos: new THREE.Vector3(x, y, z),
      scale,
      lengthScale: 0.88 + rng() * 0.28,
      classType: 'frigate',
      noseZ: -12.0 * scale,
      sternZ: 10.3 * scale,
      beamRadius: 2.2 * scale,
      wakeLength: 280 + rng() * 260,
      seed: rng(),
    });
    frigateCount++;
  }

  return ships;
}

export function createFleetSystem(textures: MaterialTextureBundle): FleetSystem {
  const group = new THREE.Group();
  group.name = 'TrisolaranFirstFleet';

  const manifest = generateFleetManifest();
  const disposables: Array<{ dispose: () => void }> = [];

  // True Austere Dark Obsidian-Titanium Alien Armor Materials (NO washed-out white wireframe!)
  const hullMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#7a8da6'),
    map: textures.hull.map,
    normalMap: textures.hull.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.hull.roughnessMap,
    roughness: 0.92,
    metalness: 0.88,
    emissive: new THREE.Color('#66beff'),
    emissiveMap: textures.hull.emissiveMap,
    emissiveIntensity: 0.72,
    envMapIntensity: 1.05,
  });
  disposables.push(hullMaterial);

  const innerCoreMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#425064'),
    map: textures.hull.map,
    normalMap: textures.hull.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.hull.roughnessMap,
    roughness: 0.95,
    metalness: 0.82,
    envMapIntensity: 0.72,
  });
  disposables.push(innerCoreMaterial);

  const ringMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9db2cc'),
    map: textures.ring.map,
    normalMap: textures.ring.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.ring.roughnessMap,
    roughness: 0.84,
    metalness: 0.94,
    emissive: new THREE.Color('#6cc4ff'),
    emissiveMap: textures.ring.emissiveMap,
    emissiveIntensity: 0.95,
    envMapIntensity: 1.32,
  });
  disposables.push(ringMaterial);

  const conduitMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#a4d8ff'),
    emissive: new THREE.Color('#5cb8ff'),
    emissiveIntensity: 1.28,
    roughness: 0.22,
    metalness: 0.25,
  });
  disposables.push(conduitMaterial);

  // Absolute Liquid-Chrome Strong-Interaction Mirror Material for Vanguard Droplet Probes (`水滴`)
  // Strictly transmission: 0 (Chrome Metal safe) + high-contrast cosmic reflection map!
  const dropletMirrorMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e8f2ff'),
    metalness: 1.0,
    roughness: 0.012,
    envMapIntensity: 1.48,
  });
  disposables.push(dropletMirrorMaterial);

  const dropletHaloMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#7ec8ff'),
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(dropletHaloMaterial);

  const bowShockMat = createBowShockMaterial();
  const wakeMat = createWakeMaterial();
  const aftPlumeMat = createPlumeMaterial(false);
  const brakingPlumeMat = createPlumeMaterial(true);
  disposables.push(bowShockMat, wakeMat, aftPlumeMat, brakingPlumeMat);

  // =========================================================================
  // 1. HERO FLAGSHIP LEVIATHANS (3 multi-mesh high-detail assemblies)
  // =========================================================================
  const flagshipGeos = createFlagshipGeometrySet();
  const bowGeo = createBowShockGeometry(1.0, 1.0, 42, 22);
  const plumeGeo = createPlumeNeedleGeometry();
  disposables.push(
    flagshipGeos.armorHull,
    flagshipGeos.innerCore,
    flagshipGeos.conduits,
    flagshipGeos.outerRing,
    flagshipGeos.midRing,
    flagshipGeos.foreRing,
    bowGeo,
    plumeGeo,
  );

  const flagshipRigs: FlagshipRig[] = [];
  const flagshipEntries = manifest.filter((s) => s.classType === 'flagship');

  flagshipEntries.forEach((entry, idx) => {
    const fg = new THREE.Group();
    fg.position.copy(entry.pos);
    fg.scale.setScalar(entry.scale);

    const armor = new THREE.Mesh(flagshipGeos.armorHull, hullMaterial);
    const core = new THREE.Mesh(flagshipGeos.innerCore, innerCoreMaterial);
    const conduits = new THREE.Mesh(flagshipGeos.conduits, conduitMaterial);

    const isLead = idx === 0;
    armor.castShadow = isLead;
    armor.receiveShadow = isLead;
    core.castShadow = isLead;
    core.receiveShadow = isLead;

    // 3 Magnetically Suspended Floating Concentric Containment Rings (ZERO struts!)
    const outerRing = new THREE.Mesh(flagshipGeos.outerRing, ringMaterial);
    outerRing.position.z = -4.0;
    outerRing.castShadow = isLead;
    outerRing.receiveShadow = isLead;

    const midRing = new THREE.Mesh(flagshipGeos.midRing, ringMaterial);
    midRing.position.z = 4.2;
    midRing.castShadow = isLead;
    midRing.receiveShadow = isLead;

    const foreRing = new THREE.Mesh(flagshipGeos.foreRing, ringMaterial);
    foreRing.position.z = -28.0;
    foreRing.castShadow = isLead;
    foreRing.receiveShadow = isLead;

    const bowShock = new THREE.Mesh(bowGeo, bowShockMat);
    bowShock.position.set(0, 0, -87.0);
    bowShock.scale.set(21.0, 15.0, 58.0);

    const aftPlume = new THREE.Mesh(plumeGeo, aftPlumeMat);
    aftPlume.position.set(0, 0, 71.5);
    aftPlume.scale.set(3.2, 3.2, 96.0);

    // Forward Antimatter Braking Cone (ignites ahead of prow during `braking` phase!)
    const brakingCone = new THREE.Mesh(plumeGeo, brakingPlumeMat);
    brakingCone.position.set(0, 0, -82.5);
    brakingCone.rotation.y = Math.PI;
    brakingCone.scale.set(8.2, 8.2, 94.0);

    fg.add(armor, core, conduits, outerRing, midRing, foreRing, bowShock, aftPlume, brakingCone);
    group.add(fg);

    flagshipRigs.push({
      group: fg,
      outerRing,
      midRing,
      foreRing,
      bowShock,
      brakingCone,
      basePos: entry.pos.clone(),
      scale: entry.scale,
      seed: entry.seed,
    });
  });

  // =========================================================================
  // 2. ADVANCE VANGUARD STRONG-INTERACTION DROPLET PROBES (`水滴`, 4 Probes)
  // =========================================================================
  const dropletGeo = createDropletGeometry(11.5, 2.45);
  const dropletHaloGeo = new THREE.TorusGeometry(1.16, 0.042, 10, 48);
  disposables.push(dropletGeo, dropletHaloGeo);

  const dropletRigs: DropletRig[] = [];
  const dropletEntries = manifest.filter((s) => s.classType === 'droplet');

  dropletEntries.forEach((entry) => {
    const dg = new THREE.Group();
    dg.position.copy(entry.pos);
    dg.scale.setScalar(entry.scale);

    const body = new THREE.Mesh(dropletGeo, dropletMirrorMaterial);
    const haloRing = new THREE.Mesh(dropletHaloGeo, dropletHaloMaterial);
    haloRing.position.z = 8.4;

    const miniBow = new THREE.Mesh(bowGeo, bowShockMat);
    miniBow.position.set(0, 0, -5.0);
    miniBow.scale.set(3.1, 3.1, 10.5);

    const miniPlume = new THREE.Mesh(plumeGeo, aftPlumeMat);
    miniPlume.position.set(0, 0, 7.6);
    miniPlume.scale.set(0.24, 0.24, 14.0);

    dg.add(body, haloRing, miniBow, miniPlume);
    group.add(dg);

    dropletRigs.push({
      group: dg,
      haloRing,
      basePos: entry.pos.clone(),
      scale: entry.scale,
      seed: entry.seed,
    });
  });

  // =========================================================================
  // 3. MAINLINE HEAVY CRUISERS (320 GPU InstancedMesh)
  // =========================================================================
  const cruiserGeos = createCruiserGeometrySet();
  disposables.push(cruiserGeos.hull, cruiserGeos.core);

  const cruiserEntries = manifest.filter((s) => s.classType === 'cruiser');
  const cruiserHullInst = new THREE.InstancedMesh(
    cruiserGeos.hull,
    hullMaterial,
    cruiserEntries.length,
  );
  const cruiserCoreInst = new THREE.InstancedMesh(
    cruiserGeos.core,
    conduitMaterial,
    cruiserEntries.length,
  );
  const cruiserBowGeo = bowGeo.clone();
  const cruiserBowSeeds = new Float32Array(cruiserEntries.length);
  const cruiserBowGains = new Float32Array(cruiserEntries.length);
  cruiserBowGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(cruiserBowSeeds, 1));
  cruiserBowGeo.setAttribute('aBowGain', new THREE.InstancedBufferAttribute(cruiserBowGains, 1));
  disposables.push(cruiserBowGeo);

  const cruiserBowInst = new THREE.InstancedMesh(
    cruiserBowGeo,
    bowShockMat,
    cruiserEntries.length,
  );

  const dummy = new THREE.Object3D();
  const instCol = new THREE.Color();

  cruiserEntries.forEach((s, i) => {
    dummy.position.copy(s.pos);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(s.scale, s.scale, s.scale * s.lengthScale);
    dummy.updateMatrix();
    cruiserHullInst.setMatrixAt(i, dummy.matrix);
    cruiserCoreInst.setMatrixAt(i, dummy.matrix);

    const tint = 0.78 + s.seed * 0.28;
    instCol.setRGB(tint * 0.9, tint * 0.96, tint * 1.04);
    cruiserHullInst.setColorAt(i, instCol);

    dummy.position.set(s.pos.x, s.pos.y, s.pos.z - 24.0 * s.scale * s.lengthScale);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(6.4 * s.scale, 4.5 * s.scale, 19.5 * s.scale * s.lengthScale);
    dummy.updateMatrix();
    cruiserBowInst.setMatrixAt(i, dummy.matrix);
    cruiserBowSeeds[i] = s.seed;
    cruiserBowGains[i] = 0.36 + s.seed * 0.14;
  });

  cruiserHullInst.instanceMatrix.needsUpdate = true;
  if (cruiserHullInst.instanceColor) cruiserHullInst.instanceColor.needsUpdate = true;
  cruiserCoreInst.instanceMatrix.needsUpdate = true;
  cruiserBowInst.instanceMatrix.needsUpdate = true;
  cruiserBowGeo.attributes.aSeed.needsUpdate = true;
  cruiserBowGeo.attributes.aBowGain.needsUpdate = true;
  cruiserHullInst.frustumCulled = false;
  cruiserCoreInst.frustumCulled = false;
  cruiserBowInst.frustumCulled = false;

  group.add(cruiserHullInst, cruiserCoreInst, cruiserBowInst);

  // =========================================================================
  // 4. ESCORT & TRANSPORT FRIGATES (720 GPU InstancedMesh)
  // =========================================================================
  const frigateGeos = createFrigateGeometrySet();
  disposables.push(frigateGeos.hull, frigateGeos.core);

  const frigateEntries = manifest.filter((s) => s.classType === 'frigate');
  const frigateHullInst = new THREE.InstancedMesh(
    frigateGeos.hull,
    hullMaterial,
    frigateEntries.length,
  );
  const frigateCoreInst = new THREE.InstancedMesh(
    frigateGeos.core,
    conduitMaterial,
    frigateEntries.length,
  );

  frigateEntries.forEach((s, i) => {
    dummy.position.copy(s.pos);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(s.scale, s.scale, s.scale * s.lengthScale);
    dummy.updateMatrix();
    frigateHullInst.setMatrixAt(i, dummy.matrix);
    frigateCoreInst.setMatrixAt(i, dummy.matrix);

    const tint = 0.72 + s.seed * 0.32;
    instCol.setRGB(tint * 0.88, tint * 0.95, tint * 1.04);
    frigateHullInst.setColorAt(i, instCol);
  });

  frigateHullInst.instanceMatrix.needsUpdate = true;
  if (frigateHullInst.instanceColor) frigateHullInst.instanceColor.needsUpdate = true;
  frigateCoreInst.instanceMatrix.needsUpdate = true;
  frigateHullInst.frustumCulled = false;
  frigateCoreInst.frustumCulled = false;

  group.add(frigateHullInst, frigateCoreInst);

  // =========================================================================
  // 5. INSTANCED ANTIMATTER PLUMES (Aft Needles + Forward Braking Cones)
  // =========================================================================
  const warshipEntries = [...cruiserEntries, ...frigateEntries];
  const aftInstGeo = plumeGeo.clone();
  const aftSeeds = new Float32Array(warshipEntries.length);
  const aftGains = new Float32Array(warshipEntries.length);
  aftInstGeo.setAttribute('aPlumeSeed', new THREE.InstancedBufferAttribute(aftSeeds, 1));
  aftInstGeo.setAttribute('aPlumeGain', new THREE.InstancedBufferAttribute(aftGains, 1));
  disposables.push(aftInstGeo);

  const aftPlumeInst = new THREE.InstancedMesh(aftInstGeo, aftPlumeMat, warshipEntries.length);

  const brakeInstGeo = plumeGeo.clone();
  const brakeSeeds = new Float32Array(warshipEntries.length);
  const brakeGains = new Float32Array(warshipEntries.length);
  brakeInstGeo.setAttribute('aPlumeSeed', new THREE.InstancedBufferAttribute(brakeSeeds, 1));
  brakeInstGeo.setAttribute('aPlumeGain', new THREE.InstancedBufferAttribute(brakeGains, 1));
  disposables.push(brakeInstGeo);

  const brakePlumeInst = new THREE.InstancedMesh(
    brakeInstGeo,
    brakingPlumeMat,
    warshipEntries.length,
  );

  warshipEntries.forEach((s, i) => {
    const isCruiser = s.classType === 'cruiser';
    const sternOffset = s.sternZ * s.lengthScale;
    const noseOffset = s.noseZ * s.lengthScale;

    // Razor-slim collimated aft propulsion needle (prevents dense-core whiteout!)
    dummy.position.set(s.pos.x, s.pos.y, s.pos.z + sternOffset);
    dummy.rotation.set(0, 0, 0);
    const pRad = isCruiser ? 0.85 * s.scale : 0.42 * s.scale;
    const pLen = isCruiser ? 30.0 * s.scale : 16.5 * s.scale;
    dummy.scale.set(pRad, pRad, pLen);
    dummy.updateMatrix();
    aftPlumeInst.setMatrixAt(i, dummy.matrix);
    aftSeeds[i] = s.seed;
    aftGains[i] = isCruiser ? 0.48 : 0.25;

    // Forward antimatter braking plume cone (points forward along -Z in braking phase!)
    dummy.position.set(s.pos.x, s.pos.y, s.pos.z + noseOffset - 0.6);
    dummy.rotation.set(0, Math.PI, 0);
    const bRad = isCruiser ? 2.5 * s.scale : 1.05 * s.scale;
    const bLen = isCruiser ? 34.0 * s.scale : 17.0 * s.scale;
    dummy.scale.set(bRad, bRad, bLen);
    dummy.updateMatrix();
    brakePlumeInst.setMatrixAt(i, dummy.matrix);
    brakeSeeds[i] = s.seed;
    brakeGains[i] = isCruiser ? 0.62 : 0.28;
  });

  aftPlumeInst.instanceMatrix.needsUpdate = true;
  aftInstGeo.attributes.aPlumeSeed.needsUpdate = true;
  aftInstGeo.attributes.aPlumeGain.needsUpdate = true;
  aftPlumeInst.frustumCulled = false;

  brakePlumeInst.instanceMatrix.needsUpdate = true;
  brakeInstGeo.attributes.aPlumeSeed.needsUpdate = true;
  brakeInstGeo.attributes.aPlumeGain.needsUpdate = true;
  brakePlumeInst.frustumCulled = false;

  group.add(aftPlumeInst, brakePlumeInst);

  // =========================================================================
  // 6. 1,047 PARALLEL LUMINOUS DUST-TUNNEL WAKE RIBBONS (Single GPU InstancedMesh!)
  // =========================================================================
  const wakeGeo = createWakeRibbonGeometry();
  const wakeSeeds = new Float32Array(manifest.length);
  const wakeBoosts = new Float32Array(manifest.length);
  wakeGeo.setAttribute('aWakeSeed', new THREE.InstancedBufferAttribute(wakeSeeds, 1));
  wakeGeo.setAttribute('aWakeBoost', new THREE.InstancedBufferAttribute(wakeBoosts, 1));
  disposables.push(wakeGeo);

  const wakeInst = new THREE.InstancedMesh(wakeGeo, wakeMat, manifest.length);

  manifest.forEach((s, i) => {
    // Flagship wakes emerge cleanly aft of the floating magnetic rings & stern shroud!
    const startZ =
      s.classType === 'flagship'
        ? s.pos.z + 44 * s.scale
        : s.classType === 'droplet'
          ? s.pos.z + 4.5 * s.scale
          : s.pos.z + s.sternZ * 0.65 * s.lengthScale;

    dummy.position.set(s.pos.x, s.pos.y, startZ);
    dummy.rotation.set(0, 0, 0);

    const wRad =
      s.classType === 'flagship'
        ? 15.5 * s.scale
        : s.classType === 'cruiser'
          ? 4.2 * s.scale
          : s.classType === 'droplet'
            ? 1.7 * s.scale
            : 2.2 * s.scale;

    dummy.scale.set(wRad, wRad * 0.82, s.wakeLength);
    dummy.updateMatrix();
    wakeInst.setMatrixAt(i, dummy.matrix);

    wakeSeeds[i] = s.seed;
    wakeBoosts[i] =
      s.classType === 'flagship'
        ? 1.48
        : s.classType === 'cruiser'
          ? 0.72 + s.seed * 0.22
          : s.classType === 'droplet'
            ? 0.56
            : 0.42 + s.seed * 0.18;
  });

  wakeInst.instanceMatrix.needsUpdate = true;
  wakeGeo.attributes.aWakeSeed.needsUpdate = true;
  wakeGeo.attributes.aWakeBoost.needsUpdate = true;
  wakeInst.frustumCulled = false;

  group.add(wakeInst);

  // Subtle dynamic point light anchored to Lead Flagship prow for realistic phase illumination
  const flagshipProwLight = new THREE.PointLight('#68b8ff', 28, 160, 1.6);
  flagshipProwLight.position.set(0, 4, -84);
  flagshipRigs[0].group.add(flagshipProwLight);

  const flagshipSternLight = new THREE.PointLight('#52a4ff', 22, 120, 1.7);
  flagshipSternLight.position.set(0, 0, 82);
  flagshipRigs[0].group.add(flagshipSternLight);

  const update = (state: SimulationState) => {
    const t = state.time;
    const { dust, braking } = state.phaseWeights;
    const spd = state.speedMultiplier;

    bowShockMat.uniforms.uTime.value = t;
    bowShockMat.uniforms.uDust.value = dust;
    bowShockMat.uniforms.uBraking.value = braking;
    bowShockMat.uniforms.uSpeed.value = spd;

    wakeMat.uniforms.uTime.value = t;
    wakeMat.uniforms.uDust.value = dust;
    wakeMat.uniforms.uBraking.value = braking;
    wakeMat.uniforms.uSpeed.value = spd;

    aftPlumeMat.uniforms.uTime.value = t;
    // In braking phase, aft propulsion throttles cleanly down to 8% standby while forward braking ignites!
    aftPlumeMat.uniforms.uIntensity.value = Math.max(0.08, 1.0 - braking * 0.92);
    aftPlumeMat.uniforms.uSpeed.value = spd;

    brakingPlumeMat.uniforms.uTime.value = t;
    brakingPlumeMat.uniforms.uIntensity.value = braking * 1.25;
    brakingPlumeMat.uniforms.uSpeed.value = spd;

    conduitMaterial.emissive.setRGB(
      0.38 + braking * 0.32,
      0.72 - braking * 0.2,
      1.0,
    );
    conduitMaterial.emissiveIntensity = 1.25 + braking * 0.45 + (spd - 1.0) * 0.06;

    for (const rig of flagshipRigs) {
      const ringSpeed = 0.24 + (spd - 1.0) * 0.08 + braking * 0.24;
      rig.outerRing.rotation.z = t * ringSpeed + rig.seed * 6.28;
      rig.midRing.rotation.z = -t * ringSpeed * 1.55 + rig.seed * 3.14;
      rig.foreRing.rotation.z = t * ringSpeed * 2.1 - rig.seed * 4.5;

      const bobY = Math.sin(t * 0.32 + rig.seed * 9.0) * 0.52;
      rig.group.position.y = rig.basePos.y + bobY;

      const brakeExpand = 1.0 + braking * 0.25;
      rig.bowShock.scale.set(
        21.0 * brakeExpand,
        15.0 * brakeExpand,
        58.0 * (1.0 + braking * 0.18),
      );
    }

    for (const d of dropletRigs) {
      d.group.position.y = d.basePos.y + Math.sin(t * 0.55 + d.seed * 11.0) * 0.22;
      const haloPulse = 0.96 + 0.06 * Math.sin(t * 2.4 + d.seed * 14.0);
      d.haloRing.scale.setScalar(haloPulse);
    }
    dropletHaloMaterial.opacity = 0.58 + dust * 0.16 + braking * 0.2;

    flagshipProwLight.color.setRGB(
      0.42 + braking * 0.42,
      0.74 - braking * 0.2,
      1.0,
    );
    flagshipProwLight.intensity = 10 + dust * 26 + braking * 95;
    flagshipSternLight.intensity = 22 * Math.max(0.12, 1.0 - braking * 0.88) * (0.9 + spd * 0.1);
  };

  return {
    group,
    shipCount: manifest.length,
    leadFlagshipPos: flagshipRigs[0].basePos.clone(),
    leadDropletPos: dropletRigs[0].basePos.clone(),
    update,
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
