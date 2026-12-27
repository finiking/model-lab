import * as THREE from 'three';
import type { WeatherMode } from './types';
import {
  createAtmosphereHaloMaterial,
  createAuroraMaterial,
  createCloudDeckMaterial,
  createFrozenEarthMaterial,
  createGasStreamMaterial,
  createIgnitionBeamMaterial,
  createIgnitionShockwaveMaterial,
  createJupiterMaterial,
  createSolarCoronaMaterial,
  createSolarPhotosphereMaterial,
} from './shaders';

export interface OrbitalTrafficRig {
  group: THREE.Group;
  update: (time: number) => void;
}

export interface CosmicEnvironmentRig {
  root: THREE.Group;
  setWeather: (weather: WeatherMode) => void;
  update: (time: number, dt: number, weather: WeatherMode, ignitionTime: number, ignitionActive: boolean, camera: THREE.Camera, stationAftWorld: THREE.Vector3) => void;
  getIgnitionFlashIntensity: () => number;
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

/**
 * Crisp multi-temperature deep space starfield + subtle Milky Way dust band
 */
function buildStarfield(): THREE.Group {
  const group = new THREE.Group();
  const rng = mulberry32(8848);

  const count = 3600;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);

  const starPalette = [
    new THREE.Color('#b8d6ff'), // O/B blue-white
    new THREE.Color('#dceaff'), // A crisp white
    new THREE.Color('#fff5e4'), // F/G solar ivory
    new THREE.Color('#ffdca8'), // K warm amber
    new THREE.Color('#ffbd8a'), // M pale orange
  ];

  // Tilted galactic plane normal for subtle Milky Way density clustering
  const galacticNormal = new THREE.Vector3(0.32, 0.82, -0.48).normalize();
  const tmp = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const inBand = i < 1400;
    let x = 0;
    let y = 0;
    let z = 0;

    if (inBand) {
      // Cluster softly along Milky Way great circle
      const theta = rng() * Math.PI * 2;
      const spread = (rng() - 0.5) * 0.34 + (rng() - 0.5) * 0.22;
      const uAxis = new THREE.Vector3(1, 0, 0).cross(galacticNormal).normalize();
      const vAxis = new THREE.Vector3().crossVectors(galacticNormal, uAxis).normalize();
      tmp
        .copy(uAxis)
        .multiplyScalar(Math.cos(theta))
        .addScaledVector(vAxis, Math.sin(theta))
        .addScaledVector(galacticNormal, spread)
        .normalize();
      x = tmp.x;
      y = tmp.y;
      z = tmp.z;
    } else {
      const u = rng();
      const v = rng();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      x = Math.sin(phi) * Math.cos(theta);
      y = Math.cos(phi);
      z = Math.sin(phi) * Math.sin(theta);
    }

    const r = 460 + rng() * 140;
    positions[i * 3] = x * r;
    positions[i * 3 + 1] = y * r;
    positions[i * 3 + 2] = z * r;

    const c = starPalette[Math.floor(rng() * starPalette.length)];
    const bright = inBand ? 0.38 + rng() * 0.52 : 0.45 + Math.pow(rng(), 2.2) * 0.7;
    colors[i * 3] = c.r * bright;
    colors[i * 3 + 1] = c.g * bright;
    colors[i * 3 + 2] = c.b * bright;

    sizes[i] = inBand ? 1.1 + rng() * 1.8 : 1.2 + Math.pow(rng(), 3.2) * 3.4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute vec3 color;
      varying vec3 vColor;
      void main() {
        vColor = color;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * (520.0 / max(-mvPosition.z, 1.0)), 1.2, 5.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 5.8);
        gl_FragColor = vec4(vColor * core, core);
      }
    `,
  });

  const stars = new THREE.Points(geo, mat);
  group.add(stars);

  // Subtle faint Milky Way dust ribbon sky dome (crisp, zero muddy blotches)
  const mwGeo = new THREE.SphereGeometry(590, 48, 32);
  const mwMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uGalNormal: { value: galacticNormal },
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
      uniform vec3 uGalNormal;

      float h31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      float vn(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(h31(i), h31(i + vec3(1,0,0)), u.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), u.x), u.y),
          mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), u.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), u.x), u.y),
          u.z
        );
      }

      void main() {
        vec3 d = normalize(vDir);
        float planeDist = abs(dot(d, uGalNormal));
        float band = exp(-planeDist * planeDist * 28.0);
        float dust = vn(d * 6.5) * 0.55 + vn(d * 14.0) * 0.30 + vn(d * 28.0) * 0.15;
        float rift = smoothstep(0.32, 0.72, dust);
        vec3 baseSpace = vec3(0.008, 0.012, 0.022);
        vec3 mwCol = mix(vec3(0.035, 0.055, 0.095), vec3(0.085, 0.072, 0.068), vn(d * 4.0));
        vec3 col = baseSpace + mwCol * band * rift * 0.72;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  group.add(new THREE.Mesh(mwGeo, mwMat));

  return group;
}

/**
 * 16 Autonomous Orbital Shuttles & Fuel Tugs flying smooth 3D Bézier approach/departure lanes
 */
function buildOrbitalTraffic(): OrbitalTrafficRig {
  const group = new THREE.Group();
  group.name = 'OrbitalTraffic';

  const count = 16;
  const curves: THREE.CatmullRomCurve3[] = [];
  const speeds: number[] = [];
  const phases: number[] = [];
  const scales: number[] = [];

  const rng = mulberry32(4242);

  // Curated safe 3D curved orbital docking & transfer lanes strictly clearing rings & wings!
  for (let i = 0; i < count; i++) {
    const laneType = i % 4;
    const pts: THREE.Vector3[] = [];
    const signZ = i % 2 === 0 ? 1 : -1;
    const signY = (i >> 1) % 2 === 0 ? 1 : -1;

    if (laneType === 0) {
      // Approach lane sweeping past Forward Docking Cross-Hub & Command Core
      const rOff = 7.4 + rng() * 3.8;
      pts.push(
        new THREE.Vector3(24 + rng() * 6, signY * (4 + rng() * 4), signZ * (12 + rng() * 5)),
        new THREE.Vector3(12.5, signY * rOff, signZ * (5.2 + rng() * 2.5)),
        new THREE.Vector3(7.8, signY * (6.9 + rng() * 1.4), signZ * 2.6),
        new THREE.Vector3(4.5, signY * (10.5 + rng() * 2.5), -signZ * (9 + rng() * 4)),
        new THREE.Vector3(18 + rng() * 5, -signY * (7 + rng() * 4), -signZ * (14 + rng() * 5))
      );
    } else if (laneType === 1) {
      // Wide orbital patrol arcing outside Outer Habitation Gravity Megaring (R >= 14.8)
      const rad = 14.8 + rng() * 4.2;
      const xCenter = -3.4 + (rng() - 0.5) * 4.0;
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2 + i * 0.4;
        pts.push(
          new THREE.Vector3(
            xCenter + Math.sin(ang * 2) * 3.2,
            Math.cos(ang) * rad,
            Math.sin(ang) * rad
          )
        );
      }
    } else if (laneType === 2) {
      // Fuel Tug transit sweeping from forward docking hub over top/bottom to aft fuel bay
      const yArc = signY * (14.4 + rng() * 2.6);
      pts.push(
        new THREE.Vector3(15.5, signY * 6.5, signZ * 7.5),
        new THREE.Vector3(5.0, yArc, signZ * 8.5),
        new THREE.Vector3(-8.5, yArc * 0.92, signZ * 10.5),
        new THREE.Vector3(-21.0, signY * 7.5, signZ * 4.5),
        new THREE.Vector3(-12.0, -signY * 14.8, -signZ * 10.5),
        new THREE.Vector3(9.5, -signY * 8.2, -signZ * 8.5)
      );
    } else {
      // Inner-outer corridor shuttle weaving cleanly around forward starboard observation zone
      const zArc = signZ * (14.2 + rng() * 4.0);
      pts.push(
        new THREE.Vector3(21.0, 2.5 * signY, zArc * 0.65),
        new THREE.Vector3(9.8, 4.8 * signY, zArc * 0.48),
        new THREE.Vector3(-1.5, 13.8 * signY, zArc * 0.72),
        new THREE.Vector3(-16.5, 9.5 * signY, zArc * 0.95),
        new THREE.Vector3(-6.0, -13.6 * signY, zArc * 0.6),
        new THREE.Vector3(13.0, -7.5 * signY, zArc * 0.85)
      );
    }

    curves.push(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5));
    speeds.push(0.015 + rng() * 0.012);
    phases.push(rng());
    scales.push(0.52 + rng() * 0.28);
  }

  // Sculpted angular hard-sci-fi orbital transport wedge fuselage (InstancedMesh)
  const hullGeo = new THREE.CylinderGeometry(0.11, 0.30, 1.25, 4);
  hullGeo.rotateY(Math.PI / 4);
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.scale(1.1, 0.58, 1.0);
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xd0d8e4,
    roughness: 0.48,
    metalness: 0.35,
  });
  const hullInst = new THREE.InstancedMesh(hullGeo, hullMat, count);

  // Twin side wing/cargo nacelles
  const podGeo = new THREE.BoxGeometry(0.76, 0.14, 0.52);
  const podMat = new THREE.MeshStandardMaterial({
    color: 0x2c3645,
    roughness: 0.48,
    metalness: 0.72,
  });
  const podInst = new THREE.InstancedMesh(podGeo, podMat, count);

  // Crisp cyan thruster tail flame
  const engineGeo = new THREE.ConeGeometry(0.11, 0.58, 8);
  engineGeo.rotateX(-Math.PI / 2);
  const engineMat = new THREE.MeshBasicMaterial({
    color: 0x4cd4ff,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const engineInst = new THREE.InstancedMesh(engineGeo, engineMat, count);

  // Alternating red/amber aviation navigation strobes
  const strobeGeo = new THREE.SphereGeometry(0.065, 6, 6);
  const strobeMat = new THREE.MeshBasicMaterial({ color: 0xff5522 });
  const strobeInst = new THREE.InstancedMesh(strobeGeo, strobeMat, count);

  group.add(hullInst, podInst, engineInst, strobeInst);

  const pos = new THREE.Vector3();
  const nextPos = new THREE.Vector3();
  const dummy = new THREE.Object3D();
  const engineOffset = new THREE.Vector3();
  const strobeOffset = new THREE.Vector3();

  const update = (time: number) => {
    for (let i = 0; i < count; i++) {
      const t = (phases[i] + time * speeds[i]) % 1.0;
      const tNext = (t + 0.004) % 1.0;
      curves[i].getPointAt(t, pos);
      curves[i].getPointAt(tNext, nextPos);

      const s = scales[i];
      dummy.position.copy(pos);
      dummy.lookAt(nextPos);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      hullInst.setMatrixAt(i, dummy.matrix);

      // Cargo/wing saddle slightly aft
      dummy.updateMatrix();
      podInst.setMatrixAt(i, dummy.matrix);

      // Cyan engine glow cone trailing behind shuttle
      engineOffset.set(0, 0, -0.86 * s).applyQuaternion(dummy.quaternion);
      dummy.position.copy(pos).add(engineOffset);
      dummy.scale.set(s, s, s * (0.85 + 0.25 * Math.sin(time * 18.0 + i * 2.1)));
      dummy.updateMatrix();
      engineInst.setMatrixAt(i, dummy.matrix);

      // Blinking top navigation strobe
      const blink = Math.sin(time * 5.2 + i * 1.9) > 0.2 ? 1.0 : 0.15;
      strobeOffset.set(0, 0.22 * s, 0.15 * s).applyQuaternion(dummy.quaternion);
      dummy.position.copy(pos).add(strobeOffset);
      dummy.scale.setScalar(s * blink);
      dummy.updateMatrix();
      strobeInst.setMatrixAt(i, dummy.matrix);
    }

    hullInst.instanceMatrix.needsUpdate = true;
    podInst.instanceMatrix.needsUpdate = true;
    engineInst.instanceMatrix.needsUpdate = true;
    strobeInst.instanceMatrix.needsUpdate = true;
  };

  return { group, update };
}

export function buildCosmicEnvironment(): CosmicEnvironmentRig {
  const root = new THREE.Group();
  root.name = 'CosmicEnvironmentRoot';

  // 1. Deep Starfield & Faint Milky Way Band
  const starfield = buildStarfield();
  root.add(starfield);

  // =========================================================================
  // MOOD 1: JUPITER ROCHE LIMIT (`木星洛希极限`)
  // =========================================================================
  const jupiterGroup = new THREE.Group();
  jupiterGroup.name = 'JupiterRocheBackdrop';

  const jupiterPos = new THREE.Vector3(-62, -108, -225);
  const jupiterR = 135;

  const jupiterMat = createJupiterMaterial();
  const jupiterMesh = new THREE.Mesh(new THREE.SphereGeometry(jupiterR, 96, 64), jupiterMat);
  jupiterMesh.position.copy(jupiterPos);
  // Subtle axial tilt orienting Great Red Spot squarely into the unobstructed sunlit upper-right quadrant!
  jupiterMesh.rotation.set(0.04, 0.0, -0.16);
  jupiterGroup.add(jupiterMesh);

  // Warm Amber-Orange Jovian Atmospheric Limb Scattering Halo (smooth zero-edge decay!)
  const jupiterHaloMat = createAtmosphereHaloMaterial(0xff8436, 0.72, 1.0 / 1.07);
  const jupiterHalo = new THREE.Mesh(
    new THREE.SphereGeometry(jupiterR * 1.07, 64, 48),
    jupiterHaloMat
  );
  jupiterHalo.position.copy(jupiterPos);
  jupiterGroup.add(jupiterHalo);

  // Distant Frozen Earth Crescent in upper-left background
  const distantEarthPos = new THREE.Vector3(-218, -10, -106);
  const distantEarthR = 15.5;
  const distantEarthMat = createFrozenEarthMaterial();
  distantEarthMat.uniforms.uEngineBoost.value = 1.5;
  const distantEarth = new THREE.Mesh(
    new THREE.SphereGeometry(distantEarthR, 48, 36),
    distantEarthMat
  );
  distantEarth.position.copy(distantEarthPos);
  jupiterGroup.add(distantEarth);

  const distantEarthHaloMat = createAtmosphereHaloMaterial(0x38b6ff, 0.85, 1.0 / 1.12);
  const distantEarthHalo = new THREE.Mesh(
    new THREE.SphereGeometry(distantEarthR * 1.12, 36, 28),
    distantEarthHaloMat
  );
  distantEarthHalo.position.copy(distantEarthPos);
  jupiterGroup.add(distantEarthHalo);

  // Breathtaking Curved Roche-Limit Captured Atmospheric Gas Accretion Ribbon
  // Sweeps high & unobstructed across deep space from Distant Frozen Earth into Jupiter's sunlit upper limb!
  const gasImpactPoint = new THREE.Vector3(-72, -6, -138);
  const gasMidIgnitionPoint = new THREE.Vector3(-120, 7, -128);
  const gasCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-206, -9, -108),
    new THREE.Vector3(-164, 4, -118),
    gasMidIgnitionPoint,
    gasImpactPoint,
    new THREE.Vector3(-56, -28, -148),
  ]);

  const gasStreamMat = createGasStreamMaterial();
  // Core volumetric glowing plasma-gas tube
  const gasTubeGeo = new THREE.TubeGeometry(gasCurve, 96, 3.8, 18, false);
  const gasTube = new THREE.Mesh(gasTubeGeo, gasStreamMat);
  jupiterGroup.add(gasTube);

  // Outer wispy accretion veil envelope
  const gasOuterMat = createGasStreamMaterial();
  gasOuterMat.uniforms.uOpacity.value = 0.48;
  const gasOuterGeo = new THREE.TubeGeometry(gasCurve, 96, 8.6, 18, false);
  const gasOuter = new THREE.Mesh(gasOuterGeo, gasOuterMat);
  jupiterGroup.add(gasOuter);

  // Streaming ionized atmospheric gas particles flowing along the Roche-limit ribbon
  const gasParticleCount = 420;
  const gpPositions = new Float32Array(gasParticleCount * 3);
  const gpColors = new Float32Array(gasParticleCount * 3);
  const gpPhases = new Float32Array(gasParticleCount);
  const gpOffsets: THREE.Vector3[] = [];
  const gpRng = mulberry32(9911);
  for (let i = 0; i < gasParticleCount; i++) {
    gpPhases[i] = gpRng();
    gpOffsets.push(
      new THREE.Vector3(
        (gpRng() - 0.5) * 9.5,
        (gpRng() - 0.5) * 9.5,
        (gpRng() - 0.5) * 9.5
      )
    );
    const col = new THREE.Color().setHSL(0.55 - gpPhases[i] * 0.46, 0.85, 0.72);
    gpColors[i * 3] = col.r;
    gpColors[i * 3 + 1] = col.g;
    gpColors[i * 3 + 2] = col.b;
  }
  const gpGeo = new THREE.BufferGeometry();
  gpGeo.setAttribute('position', new THREE.BufferAttribute(gpPositions, 3));
  gpGeo.setAttribute('color', new THREE.BufferAttribute(gpColors, 3));
  // Soft radial Gaussian plasma wisps (zero blocky square point sprites!)
  const gpMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 color;
      varying vec3 vColor;
      void main() {
        vColor = color;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(680.0 / max(-mvPosition.z, 1.0), 2.5, 9.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float glow = exp(-d * d * 4.2) * (1.0 - d);
        gl_FragColor = vec4(vColor * glow * 0.78, glow * 0.72);
      }
    `,
  });
  const gasParticles = new THREE.Points(gpGeo, gpMat);
  jupiterGroup.add(gasParticles);

  root.add(jupiterGroup);

  // =========================================================================
  // MOOD 2: HERO FROZEN EARTH LIMB & POLAR AURORA (`领航低轨极光`)
  // =========================================================================
  const earthGroup = new THREE.Group();
  earthGroup.name = 'FrozenEarthAuroraBackdrop';
  earthGroup.visible = false;

  const heroEarthPos = new THREE.Vector3(-76, -172, -126);
  const heroEarthR = 138;

  const heroEarthMat = createFrozenEarthMaterial();
  heroEarthMat.uniforms.uEngineBoost.value = 1.65;
  const heroEarth = new THREE.Mesh(
    new THREE.SphereGeometry(heroEarthR, 96, 64),
    heroEarthMat
  );
  heroEarth.position.copy(heroEarthPos);
  heroEarth.rotation.set(0.35, -0.65, 0.22);
  earthGroup.add(heroEarth);

  const cloudDeckMat = createCloudDeckMaterial();
  const cloudDeck = new THREE.Mesh(
    new THREE.SphereGeometry(heroEarthR * 1.012, 72, 48),
    cloudDeckMat
  );
  cloudDeck.position.copy(heroEarthPos);
  earthGroup.add(cloudDeck);

  // Electric Sapphire-Cyan Rayleigh/Mie Horizon Atmosphere Halo (smooth zero-edge decay!)
  const heroEarthHaloMat = createAtmosphereHaloMaterial(0x28a4ff, 0.85, 1.0 / 1.072);
  heroEarthHaloMat.uniforms.uSunDir.value.set(-0.82, 0.36, 0.44).normalize();
  const heroEarthHalo = new THREE.Mesh(
    new THREE.SphereGeometry(heroEarthR * 1.072, 64, 48),
    heroEarthHaloMat
  );
  heroEarthHalo.position.copy(heroEarthPos);
  earthGroup.add(heroEarthHalo);

  // 3 Layered 3D Polar Aurora Curtains rising vividly into the dark starfield above Frozen Earth's sapphire limb!
  const auroraMat = createAuroraMaterial();
  const buildAuroraRibbon = (
    radius: number,
    height: number,
    arcSpan: number,
    posOffset: [number, number, number],
    rotEuler: [number, number, number]
  ) => {
    const geo = new THREE.CylinderGeometry(
      radius * 1.04,
      radius,
      height,
      72,
      8,
      true,
      -arcSpan * 0.5,
      arcSpan
    );
    const mesh = new THREE.Mesh(geo, auroraMat);
    mesh.position.set(
      heroEarthPos.x + posOffset[0],
      heroEarthPos.y + posOffset[1],
      heroEarthPos.z + posOffset[2]
    );
    mesh.rotation.set(rotEuler[0], rotEuler[1], rotEuler[2]);
    earthGroup.add(mesh);
    return mesh;
  };

  buildAuroraRibbon(88, 34, Math.PI * 0.62, [8, 142, -16], [0.22, 0.62, -0.14]);
  buildAuroraRibbon(104, 42, Math.PI * 0.56, [-12, 148, -28], [0.18, 0.86, 0.08]);
  buildAuroraRibbon(72, 26, Math.PI * 0.70, [26, 136, -6], [0.26, 0.38, -0.20]);

  root.add(earthGroup);

  // =========================================================================
  // MOOD 3: SOLAR HELIUM-FLASH ALERT (`太阳氦闪警报`)
  // =========================================================================
  const flareGroup = new THREE.Group();
  flareGroup.name = 'SolarHeliumFlashBackdrop';
  flareGroup.visible = false;

  const flareSunPos = new THREE.Vector3(-176, -24, -138);
  const flareSunR = 46;

  const solarPhotoMat = createSolarPhotosphereMaterial();
  const flareSun = new THREE.Mesh(
    new THREE.SphereGeometry(flareSunR, 64, 48),
    solarPhotoMat
  );
  flareSun.position.copy(flareSunPos);
  flareGroup.add(flareSun);

  const solarCoronaMat = createSolarCoronaMaterial();
  const solarCoronaBillboard = new THREE.Mesh(
    new THREE.PlaneGeometry(295, 295),
    solarCoronaMat
  );
  solarCoronaBillboard.position.copy(flareSunPos);
  flareGroup.add(solarCoronaBillboard);

  // 3 Blazing Curved Solar Prominence Plasma Loops arching off the helium-flash surface
  const promMat = new THREE.MeshBasicMaterial({
    color: 0xff6b22,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const promConfigs = [
    { r: 22, tube: 1.6, rot: [0.4, 0.6, 0.8], offset: [32, 24, 18] },
    { r: 28, tube: 1.9, rot: [-0.6, 0.2, 1.3], offset: [34, -18, 22] },
    { r: 19, tube: 1.3, rot: [0.9, -0.5, 0.3], offset: [18, 36, 20] },
  ];
  for (const pc of promConfigs) {
    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(pc.r, pc.tube, 10, 36, Math.PI * 1.15),
      promMat
    );
    loop.position.set(
      flareSunPos.x + pc.offset[0],
      flareSunPos.y + pc.offset[1],
      flareSunPos.z + pc.offset[2]
    );
    loop.rotation.set(pc.rot[0], pc.rot[1], pc.rot[2]);
    flareGroup.add(loop);
  }

  // 220 High-Energy Solar Wind Particle Streaks racing past the station!
  const windCount = 220;
  const windGeo = new THREE.BoxGeometry(2.6, 0.06, 0.06);
  const windMat = new THREE.MeshBasicMaterial({
    color: 0xffb258,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const windInst = new THREE.InstancedMesh(windGeo, windMat, windCount);
  const windSeeds: Array<{ base: THREE.Vector3; speed: number; phase: number; len: number }> = [];
  const wRng = mulberry32(7733);
  const windDir = new THREE.Vector3(0.74, 0.14, 0.66).normalize();
  const windQuat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(1, 0, 0),
    windDir
  );
  for (let i = 0; i < windCount; i++) {
    windSeeds.push({
      base: new THREE.Vector3(
        (wRng() - 0.5) * 65,
        (wRng() - 0.5) * 42,
        (wRng() - 0.5) * 55
      ),
      speed: 24 + wRng() * 28,
      phase: wRng() * 80,
      len: 0.7 + wRng() * 1.8,
    });
  }
  flareGroup.add(windInst);

  root.add(flareGroup);

  // =========================================================================
  // JOVIAN IGNITION / NAVIGATOR OVERDRIVE SEQUENCE FX (`Space 点燃木星`)
  // =========================================================================
  const ignitionGroup = new THREE.Group();
  ignitionGroup.name = 'JovianIgnitionFX';
  ignitionGroup.visible = false;

  const ignitionBeamMat = createIgnitionBeamMaterial();
  const ignitionBeamGeo = new THREE.CylinderGeometry(0.45, 2.2, 1.0, 20, 1, true);
  // Shift cylinder so y=0 is start, y=1 is end
  ignitionBeamGeo.translate(0, 0.5, 0);
  const ignitionBeam = new THREE.Mesh(ignitionBeamGeo, ignitionBeamMat);
  ignitionGroup.add(ignitionBeam);

  // Expanding Incandescent Combustion Fireball & Dual Shockwave Rings in the Gas Stream!
  const shockMat = createIgnitionShockwaveMaterial();
  const shockSphere = new THREE.Mesh(new THREE.SphereGeometry(1.0, 40, 28), shockMat);
  shockSphere.position.copy(gasMidIgnitionPoint);
  ignitionGroup.add(shockSphere);

  const shockRingGeo = new THREE.TorusGeometry(1.0, 0.024, 12, 96);
  const shockRingMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uOpacity: { value: 0.0 },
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
      uniform float uOpacity;
      void main() {
        vec3 n = normalize(vNormalWorld);
        vec3 v = normalize(cameraPosition - vWorldPos);
        float core = pow(max(abs(dot(n, v)), 1e-5), 1.35);
        vec3 col = mix(vec3(1.0, 0.44, 0.10), vec3(1.0, 0.88, 0.56), core);
        float alpha = core * uOpacity;
        gl_FragColor = vec4(col * alpha * 1.1, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
  const shockRing1 = new THREE.Mesh(shockRingGeo, shockRingMat);
  shockRing1.position.copy(gasMidIgnitionPoint);
  shockRing1.rotation.set(0.55, 0.42, 0.2);

  const shockRing2 = new THREE.Mesh(shockRingGeo, shockRingMat);
  shockRing2.position.copy(gasImpactPoint);
  shockRing2.rotation.set(-0.35, 0.85, 0.45);
  ignitionGroup.add(shockRing1, shockRing2);

  root.add(ignitionGroup);

  // =========================================================================
  // 16 AUTONOMOUS ORBITAL SHUTTLES & FUEL TUGS
  // =========================================================================
  const traffic = buildOrbitalTraffic();
  root.add(traffic.group);

  let currentIgnitionFlash = 0;
  const tmpPt = new THREE.Vector3();
  const windDummy = new THREE.Object3D();
  const beamDir = new THREE.Vector3();
  const beamQuat = new THREE.Quaternion();
  const upVec = new THREE.Vector3(0, 1, 0);

  const setWeather = (weather: WeatherMode) => {
    jupiterGroup.visible = weather === 'jupiter';
    earthGroup.visible = weather === 'earth';
    flareGroup.visible = weather === 'flare';
  };

  const update = (
    time: number,
    _dt: number,
    weather: WeatherMode,
    ignitionTime: number,
    ignitionActive: boolean,
    camera: THREE.Camera,
    stationAftWorld: THREE.Vector3
  ) => {
    traffic.update(time);

    // Update Jupiter Roche-Limit scene
    if (jupiterGroup.visible) {
      jupiterMat.uniforms.uTime.value = time;
      distantEarthMat.uniforms.uTime.value = time;
      gasStreamMat.uniforms.uTime.value = time;
      gasOuterMat.uniforms.uTime.value = time;

      // Animate streaming atmospheric gas particles from Earth -> Jupiter
      const posAttr = gpGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < gasParticleCount; i++) {
        const u = (gpPhases[i] + time * 0.055) % 1.0;
        gasCurve.getPointAt(u, tmpPt);
        const spread = 0.55 + Math.sin(u * Math.PI) * 0.85;
        posAttr.setXYZ(
          i,
          tmpPt.x + gpOffsets[i].x * spread,
          tmpPt.y + gpOffsets[i].y * spread,
          tmpPt.z + gpOffsets[i].z * spread
        );
      }
      posAttr.needsUpdate = true;
    }

    // Update Hero Frozen Earth & Polar Aurora scene
    if (earthGroup.visible) {
      heroEarthMat.uniforms.uTime.value = time;
      cloudDeckMat.uniforms.uTime.value = time;
      auroraMat.uniforms.uTime.value = time;
      heroEarth.rotation.y = -0.65 + time * 0.008;
      cloudDeck.rotation.y = -0.65 + time * 0.013;
    }

    // Update Solar Helium-Flash scene
    if (flareGroup.visible) {
      solarPhotoMat.uniforms.uTime.value = time;
      solarCoronaMat.uniforms.uTime.value = time;
      solarCoronaBillboard.lookAt(camera.position);

      for (let i = 0; i < windCount; i++) {
        const s = windSeeds[i];
        const travel = ((s.phase + time * s.speed) % 110) - 55;
        windDummy.position
          .copy(s.base)
          .addScaledVector(windDir, travel);
        windDummy.quaternion.copy(windQuat);
        windDummy.scale.set(s.len, 1, 1);
        windDummy.updateMatrix();
        windInst.setMatrixAt(i, windDummy.matrix);
      }
      windInst.instanceMatrix.needsUpdate = true;
    }

    // Update Jovian Ignition / Navigator Overdrive Cascade (`0 -> 11.5s`)
    currentIgnitionFlash = 0;
    if (ignitionActive && ignitionTime >= 0 && ignitionTime <= 11.5) {
      ignitionGroup.visible = true;

      // Beam builds swiftly t=0.2..1.6s, peaks t=1.6..5.2s, fades t=5.2..7.2s
      const beamRampIn = THREE.MathUtils.smoothstep(ignitionTime, 0.15, 1.35);
      const beamRampOut = 1.0 - THREE.MathUtils.smoothstep(ignitionTime, 4.8, 7.2);
      const beamStrength = beamRampIn * beamRampOut;

      // Target point cleanly in the Roche-limit gas stream above/behind station (ZERO station whiteout!)
      const targetPt =
        weather === 'jupiter'
          ? gasMidIgnitionPoint
          : new THREE.Vector3(-92, 16, -110);

      beamDir.subVectors(targetPt, stationAftWorld);
      const beamLen = beamDir.length();
      beamQuat.setFromUnitVectors(upVec, beamDir.clone().normalize());
      ignitionBeam.position.copy(stationAftWorld);
      ignitionBeam.quaternion.copy(beamQuat);
      ignitionBeam.scale.set(
        0.55 + beamStrength * 0.45,
        beamLen * Math.min(1.0, THREE.MathUtils.smoothstep(ignitionTime, 0.08, 1.35)),
        0.55 + beamStrength * 0.45
      );
      ignitionBeamMat.uniforms.uTime.value = time;
      ignitionBeamMat.uniforms.uStrength.value = beamStrength;

      // Sculptural expanding fiery-gold combustion fireball & dual shock rings in the gas stream
      const boomProgress = THREE.MathUtils.clamp((ignitionTime - 1.3) / 6.5, 0, 1);
      const shockFadeIn = THREE.MathUtils.smoothstep(ignitionTime, 1.3, 2.5);
      const shockFadeOut = 1.0 - THREE.MathUtils.smoothstep(ignitionTime, 5.8, 9.6);
      const shockStrength = shockFadeIn * shockFadeOut;

      shockSphere.position.copy(targetPt);
      const fireballScale = 2.0 + Math.pow(boomProgress, 0.65) * 24.0;
      shockSphere.scale.setScalar(fireballScale);
      shockMat.uniforms.uTime.value = time;
      shockMat.uniforms.uStrength.value = shockStrength;

      shockRing1.position.copy(targetPt);
      shockRing1.scale.setScalar(3.5 + Math.pow(boomProgress, 0.55) * 38.0);

      shockRing2.position.copy(weather === 'jupiter' ? gasImpactPoint : targetPt);
      const ring2Prog = THREE.MathUtils.clamp((ignitionTime - 2.3) / 6.0, 0, 1);
      shockRing2.scale.setScalar(2.0 + Math.pow(ring2Prog, 0.6) * 32.0);
      shockRingMat.uniforms.uOpacity.value = shockStrength * 0.72;

      // Combustion wave racing down Roche-limit gas stream into Jupiter!
      const gasWave = THREE.MathUtils.clamp((ignitionTime - 1.5) / 5.2, 0, 1.2) * shockFadeOut;
      gasStreamMat.uniforms.uIgnitionWave.value = gasWave;
      gasOuterMat.uniforms.uIgnitionWave.value = gasWave;

      // Thermal impact flash illuminating Jupiter's cloud deck & bouncing back on station hull!
      const jupFlash =
        THREE.MathUtils.smoothstep(ignitionTime, 1.8, 3.6) *
        (1.0 - THREE.MathUtils.smoothstep(ignitionTime, 5.8, 10.2));
      jupiterMat.uniforms.uIgnitionFlash.value = jupFlash;
      currentIgnitionFlash = Math.max(shockStrength, jupFlash);
    } else {
      ignitionGroup.visible = false;
      gasStreamMat.uniforms.uIgnitionWave.value = 0;
      gasOuterMat.uniforms.uIgnitionWave.value = 0;
      jupiterMat.uniforms.uIgnitionFlash.value = 0;
    }
  };

  return {
    root,
    setWeather,
    update,
    getIgnitionFlashIntensity: () => currentIgnitionFlash,
  };
}
