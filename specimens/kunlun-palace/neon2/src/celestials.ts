import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures';

export interface ArmillaryRingsRig {
  group: THREE.Group;
  radii: [number, number, number];
  bandMaterial: THREE.MeshStandardMaterial;
  orbMaterial: THREE.MeshStandardMaterial;
  update: (time: number, resonanceLevel: number, baseEmissive: number) => void;
}

export interface CranesRig {
  group: THREE.Group;
  count: number;
  material: THREE.MeshStandardMaterial;
  update: (time: number, emissiveIntensity: number) => void;
}

export interface SkyLanternsRig {
  group: THREE.Group;
  count: number;
  update: (time: number, moodGlow: number, resonanceLevel: number) => void;
}

// ---------------------------------------------------------------------------
// Three Colossal Counter-Rotating Bronze-Gold Celestial Armillary Rings
// (三重悬空浑天星轨金环) — Strictly Mathematical Zero-Clipping Clearance!
// Center: (0, 22.5, -2.0)
//   Ring 1: R = 29.5  (strictly in clear annulus between Palace R<=22 & Pagodas R>=33.8)
//   Ring 2: R = 50.5  (strictly outside Pagodas R<=44.2 & South Gate R<=47.5)
//   Ring 3: R = 61.0  (strictly outside everything & inside Rear Spires R>=72.0)
// ---------------------------------------------------------------------------
export function buildArmillaryRings(textures: ProceduralTexturePack): ArmillaryRingsRig {
  const group = new THREE.Group();
  group.position.set(0, 24.5, -2.0);

  const radii: [number, number, number] = [29.5, 50.5, 61.0];

  const bandMaterial = new THREE.MeshStandardMaterial({
    map: textures.armillaryBronze.map,
    normalMap: textures.armillaryBronze.normalMap,
    normalScale: new THREE.Vector2(1.5, 1.5),
    roughnessMap: textures.armillaryBronze.roughnessMap,
    roughness: 0.34,
    metalness: 0.82,
    emissive: new THREE.Color('#ffbe46'),
    emissiveMap: textures.armillaryBronze.emissiveMap,
    emissiveIntensity: 0.9,
    side: THREE.DoubleSide,
  });

  const rimGoldMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#eab94d'),
    roughness: 0.25,
    metalness: 0.9,
  });

  const darkBronzeMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4a3720'),
    roughness: 0.44,
    metalness: 0.78,
  });

  const orbMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fff1c0'),
    roughness: 0.16,
    metalness: 0.35,
    emissive: new THREE.Color('#ffca52'),
    emissiveIntensity: 2.2,
  });

  const trailMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffd36e'),
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const glowSpriteMat = new THREE.SpriteMaterial({
    map: textures.softGlow,
    color: new THREE.Color('#ffd46e'),
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  interface RingInstance {
    tiltPivot: THREE.Group;
    spinGroup: THREE.Group;
    radius: number;
    spinSpeed: number;
    baseTiltX: number;
    baseTiltZ: number;
    alignedTiltX: number;
    alignedTiltZ: number;
    baseYaw: number;
    orbs: Array<{ holder: THREE.Group; phase: number; speed: number }>;
  }

  const ringSpecs = [
    {
      radius: radii[0],
      bandHeight: 2.05,
      tubeR: 0.26,
      spinSpeed: 0.085,
      baseTiltX: 0.26, // ~15 deg => south arc floats gracefully around Palace upper eaves (Y=+16.9)
      baseTiltZ: 0.12,
      alignedTiltX: 0.2,
      alignedTiltZ: 0.0,
      baseYaw: 0.28,
      orbCount: 3,
      orbSize: 0.62,
    },
    {
      radius: radii[1],
      bandHeight: 2.55,
      tubeR: 0.32,
      spinSpeed: -0.055,
      baseTiltX: -0.22, // negative tiltX lifts southern (+Z) arc HIGH above South Gate (Y=+35.5)!
      baseTiltZ: 0.18,
      alignedTiltX: -0.22,
      alignedTiltZ: 0.0,
      baseYaw: -0.35,
      orbCount: 4,
      orbSize: 0.85,
    },
    {
      radius: radii[2],
      bandHeight: 2.95,
      tubeR: 0.38,
      spinSpeed: 0.038,
      baseTiltX: -0.34, // negative tiltX lifts southern arc overhead (Y=+44.8), dips gracefully behind palace!
      baseTiltZ: -0.16,
      alignedTiltX: -0.36,
      alignedTiltZ: 0.0,
      baseYaw: 0.18,
      orbCount: 5,
      orbSize: 1.0,
    },
  ];

  const rings: RingInstance[] = [];

  for (let rIdx = 0; rIdx < ringSpecs.length; rIdx++) {
    const spec = ringSpecs[rIdx];
    const tiltPivot = new THREE.Group();
    const spinGroup = new THREE.Group();
    tiltPivot.add(spinGroup);
    group.add(tiltPivot);

    // 1. Etched 28-Mansion Celestial Constellation Cylindrical Band (open-ended dual-sided)
    const bandGeo = new THREE.CylinderGeometry(
      spec.radius,
      spec.radius,
      spec.bandHeight,
      96,
      1,
      true
    );
    const bandMesh = new THREE.Mesh(bandGeo, bandMaterial);
    spinGroup.add(bandMesh);

    // 2. Twin Beveled Gilded Bronze Rim Torus Rails (upper & lower rims)
    for (const sy of [-1, 1]) {
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(spec.radius, spec.tubeR, 10, 96),
        rimGoldMaterial
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = sy * (spec.bandHeight * 0.5);
      spinGroup.add(rim);

      // Inner dark bronze structural rib
      const innerRim = new THREE.Mesh(
        new THREE.TorusGeometry(spec.radius - spec.tubeR * 1.4, spec.tubeR * 0.55, 8, 96),
        darkBronzeMaterial
      );
      innerRim.rotation.x = Math.PI / 2;
      innerRim.position.y = sy * (spec.bandHeight * 0.36);
      spinGroup.add(innerRim);
    }

    // 3. 28 Lunar Mansion Degree Lugs (二十八宿刻度榫) & 4 Cardinal Cloud-Scroll Brackets (四象卡扣)
    const lugGeo = new THREE.BoxGeometry(0.32, spec.bandHeight + 0.58, 0.72);
    const cardinalGeo = new THREE.BoxGeometry(0.95, spec.bandHeight + 1.35, 1.35);
    const cardinalDiscGeo = new THREE.TorusGeometry(spec.bandHeight * 0.44, 0.12, 8, 18);

    for (let m = 0; m < 28; m++) {
      const a = (m / 28) * Math.PI * 2;
      const isCardinal = m % 7 === 0;
      const node = new THREE.Group();
      node.position.set(Math.cos(a) * spec.radius, 0, Math.sin(a) * spec.radius);
      node.rotation.y = -a + Math.PI / 2;

      if (isCardinal) {
        const bracket = new THREE.Mesh(cardinalGeo, rimGoldMaterial);
        node.add(bracket);
        const halo = new THREE.Mesh(cardinalDiscGeo, rimGoldMaterial);
        halo.position.z = 0.72;
        node.add(halo);
        const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), orbMaterial);
        jewel.position.z = 0.74;
        node.add(jewel);
      } else {
        const lug = new THREE.Mesh(lugGeo, darkBronzeMaterial);
        node.add(lug);
      }
      spinGroup.add(node);
    }

    // 4. Orbiting Luminous Golden Celestial Orbs (日月五星金珠) + Delicate Light-Trail Arcs
    const orbs: Array<{ holder: THREE.Group; phase: number; speed: number }> = [];
    const orbitR = spec.radius + spec.tubeR * 3.8;
    const trackRail = new THREE.Mesh(
      new THREE.TorusGeometry(orbitR, 0.06, 6, 96),
      rimGoldMaterial
    );
    trackRail.rotation.x = Math.PI / 2;
    spinGroup.add(trackRail);

    for (let o = 0; o < spec.orbCount; o++) {
      const holder = new THREE.Group();
      const phase = (o / spec.orbCount) * Math.PI * 2 + rIdx * 0.9;
      const orbMesh = new THREE.Mesh(new THREE.SphereGeometry(spec.orbSize, 16, 12), orbMaterial);
      orbMesh.position.set(orbitR, 0, 0);
      holder.add(orbMesh);

      // Mini astrolabe gimbal ring encircling each celestial orb
      const miniRing = new THREE.Mesh(
        new THREE.TorusGeometry(spec.orbSize * 1.48, 0.06, 6, 20),
        rimGoldMaterial
      );
      miniRing.position.set(orbitR, 0, 0);
      miniRing.rotation.x = Math.PI * 0.32;
      holder.add(miniRing);

      // Luminous soft halo sprite
      const sprite = new THREE.Sprite(glowSpriteMat);
      sprite.position.set(orbitR, 0, 0);
      sprite.scale.setScalar(spec.orbSize * 5.2);
      holder.add(sprite);

      // Delicate luminous orbital comet-arc trail behind orb
      const trailArc = new THREE.Mesh(
        new THREE.RingGeometry(orbitR - 0.22, orbitR + 0.22, 24, 1, -0.42, 0.42),
        trailMat
      );
      trailArc.rotation.x = -Math.PI / 2;
      holder.add(trailArc);

      spinGroup.add(holder);
      orbs.push({
        holder,
        phase,
        speed: (o % 2 === 0 ? 1 : -1) * (0.14 + rIdx * 0.03),
      });
    }

    rings.push({
      tiltPivot,
      spinGroup,
      radius: spec.radius,
      spinSpeed: spec.spinSpeed,
      baseTiltX: spec.baseTiltX,
      baseTiltZ: spec.baseTiltZ,
      alignedTiltX: spec.alignedTiltX,
      alignedTiltZ: spec.alignedTiltZ,
      baseYaw: spec.baseYaw,
      orbs,
    });
  }

  const update = (time: number, resonanceLevel: number, baseEmissive: number) => {
    // Smooth ceremonial alignment: rings glide symmetrically onto the palace meridian axis!
    const resSmooth = resonanceLevel * resonanceLevel * (3 - 2 * resonanceLevel);

    // Cascading golden luminescence wave on etched 28-mansion star glyphs
    const wave = 0.5 + 0.5 * Math.sin(time * 2.6);
    bandMaterial.emissiveIntensity = baseEmissive + resSmooth * (1.85 + 0.45 * wave);
    orbMaterial.emissiveIntensity = 1.9 + resSmooth * 1.65;
    trailMat.opacity = 0.3 + resSmooth * 0.42;
    glowSpriteMat.opacity = 0.62 + resSmooth * 0.34;

    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      const freeTiltX = r.baseTiltX + Math.sin(time * 0.16 + i * 2.1) * 0.04;
      const freeTiltZ = r.baseTiltZ + Math.cos(time * 0.13 + i * 1.7) * 0.04;
      const freeYaw = r.baseYaw + time * (i === 1 ? -0.015 : 0.012);

      r.tiltPivot.rotation.x = THREE.MathUtils.lerp(freeTiltX, r.alignedTiltX, resSmooth);
      r.tiltPivot.rotation.z = THREE.MathUtils.lerp(freeTiltZ, r.alignedTiltZ, resSmooth);
      r.tiltPivot.rotation.y = THREE.MathUtils.lerp(freeYaw, 0.0, resSmooth);

      // Smooth axial spin — locks cardinal nodes gently forward during alignment while orbs still orbit!
      const freeSpin = time * r.spinSpeed + i * 1.05;
      const alignedSpin = Math.round(freeSpin / (Math.PI * 0.5)) * (Math.PI * 0.5) + time * 0.018 * (i === 1 ? -1 : 1);
      r.spinGroup.rotation.y = THREE.MathUtils.lerp(freeSpin, alignedSpin, resSmooth * 0.85);

      for (const orb of r.orbs) {
        orb.holder.rotation.y = orb.phase + time * orb.speed * (1.0 + resSmooth * 1.4);
      }
    }
  };

  return { group, radii, bandMaterial, orbMaterial, update };
}

// ---------------------------------------------------------------------------
// 26 Articulated Luminous White-Jade Celestial Cranes (群鹤翔云)
// ---------------------------------------------------------------------------
export function buildWhiteJadeCranes(count = 26): CranesRig {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fbf7ee'),
    roughness: 0.38,
    metalness: 0.06,
    emissive: new THREE.Color('#fff1d4'),
    emissiveIntensity: 0.45,
  });

  const tipMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1d2028'),
    roughness: 0.65,
    metalness: 0.05,
  });

  const crownMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d9452e'),
    roughness: 0.45,
    emissive: new THREE.Color('#d9452e'),
    emissiveIntensity: 0.3,
  });

  // Shared lightweight geometries
  const torsoGeo = new THREE.ConeGeometry(0.18, 0.95, 7);
  torsoGeo.rotateX(Math.PI / 2);
  const neckGeo = new THREE.CylinderGeometry(0.055, 0.08, 0.68, 6);
  neckGeo.rotateX(Math.PI / 2 - 0.14);
  const headGeo = new THREE.SphereGeometry(0.085, 7, 6);
  const beakGeo = new THREE.ConeGeometry(0.032, 0.3, 5);
  beakGeo.rotateX(Math.PI / 2);
  const tailGeo = new THREE.ConeGeometry(0.14, 0.52, 5);
  tailGeo.rotateX(-Math.PI / 2);

  // Inner & outer articulated wing feathers
  const innerWingGeo = new THREE.BoxGeometry(0.85, 0.04, 0.42);
  innerWingGeo.translate(0.42, 0, 0);
  const outerWingGeo = new THREE.BoxGeometry(0.75, 0.03, 0.28);
  outerWingGeo.translate(0.36, 0, -0.05);

  interface CraneAgent {
    root: THREE.Group;
    leftInner: THREE.Group;
    leftOuter: THREE.Group;
    rightInner: THREE.Group;
    rightOuter: THREE.Group;
    orbitRadiusX: number;
    orbitRadiusZ: number;
    centerY: number;
    yAmp: number;
    speed: number;
    phase: number;
    flapFreq: number;
    flapPhase: number;
    direction: number;
  }

  const cranes: CraneAgent[] = [];

  for (let i = 0; i < count; i++) {
    const root = new THREE.Group();
    const scale = 0.85 + (i % 5) * 0.14;
    root.scale.setScalar(scale);

    const torso = new THREE.Mesh(torsoGeo, bodyMat);
    root.add(torso);

    const neck = new THREE.Mesh(neckGeo, bodyMat);
    neck.position.set(0, 0.06, 0.62);
    root.add(neck);

    const head = new THREE.Mesh(headGeo, bodyMat);
    head.position.set(0, 0.12, 0.95);
    root.add(head);

    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), crownMat);
    crown.position.set(0, 0.17, 0.96);
    root.add(crown);

    const beak = new THREE.Mesh(beakGeo, tipMat);
    beak.position.set(0, 0.11, 1.15);
    root.add(beak);

    const tail = new THREE.Mesh(tailGeo, tipMat);
    tail.position.set(0, 0.02, -0.64);
    root.add(tail);

    // Articulated two-segment right wing
    const rightInner = new THREE.Group();
    rightInner.position.set(0.14, 0.04, 0.08);
    rightInner.add(new THREE.Mesh(innerWingGeo, bodyMat));
    const rightOuter = new THREE.Group();
    rightOuter.position.set(0.84, 0, 0);
    rightOuter.add(new THREE.Mesh(outerWingGeo, tipMat));
    rightInner.add(rightOuter);
    root.add(rightInner);

    // Articulated two-segment left wing (mirrored)
    const leftInner = new THREE.Group();
    leftInner.position.set(-0.14, 0.04, 0.08);
    leftInner.scale.x = -1;
    leftInner.add(new THREE.Mesh(innerWingGeo, bodyMat));
    const leftOuter = new THREE.Group();
    leftOuter.position.set(0.84, 0, 0);
    leftOuter.add(new THREE.Mesh(outerWingGeo, tipMat));
    leftInner.add(leftOuter);
    root.add(leftInner);

    group.add(root);

    // Curated sky flight bands strictly clear of palace roof & pagodas!
    // Band A: gracefully circling around Grand Palace eaves (R = 14..24, Y = 15..27)
    // Band B: wide soaring flocks sweeping between South Gate, Bridge & Star Pagodas (R = 26..46, Y = 11..32)
    const isInnerFlock = i < 12;
    const orbitRadiusX = isInnerFlock ? 14.5 + (i % 6) * 2.1 : 27.0 + ((i - 12) % 7) * 3.1;
    const orbitRadiusZ = isInnerFlock ? 13.5 + (i % 5) * 2.2 : 25.5 + ((i - 12) % 6) * 3.4;
    const centerY = isInnerFlock ? 16.5 + (i % 5) * 2.4 : 18.5 + ((i - 12) % 6) * 2.6;

    cranes.push({
      root,
      leftInner,
      leftOuter,
      rightInner,
      rightOuter,
      orbitRadiusX,
      orbitRadiusZ,
      centerY,
      yAmp: 1.4 + (i % 4) * 0.65,
      speed: (isInnerFlock ? 0.2 : 0.13) + (i % 5) * 0.018,
      phase: (i / count) * Math.PI * 2 + (isInnerFlock ? 0.4 : 1.8),
      flapFreq: 3.8 + (i % 4) * 0.45,
      flapPhase: i * 1.17,
      direction: i % 3 === 0 ? -1 : 1,
    });
  }

  const posNow = new THREE.Vector3();
  const posNext = new THREE.Vector3();

  const update = (time: number, emissiveIntensity: number) => {
    bodyMat.emissiveIntensity = emissiveIntensity;

    for (let i = 0; i < cranes.length; i++) {
      const c = cranes[i];
      const evalPos = (t: number, out: THREE.Vector3) => {
        const a = c.phase + t * c.speed * c.direction;
        // Subtle harmonic figure-weave so flight looks alive and organic
        const rx = c.orbitRadiusX + Math.sin(a * 2.0 + i) * 1.8;
        const rz = c.orbitRadiusZ + Math.cos(a * 1.5 - i) * 1.8;
        const y = c.centerY + Math.sin(a * 1.7 + c.flapPhase) * c.yAmp;
        out.set(Math.cos(a) * rx, y, -2.0 + Math.sin(a) * rz);
      };

      evalPos(time, posNow);
      evalPos(time + 0.06, posNext);
      c.root.position.copy(posNow);
      c.root.lookAt(posNext);

      // Natural crane bank into turn
      c.root.rotateZ(c.direction * 0.24);

      // Rhythmic flapping alternating smoothly with graceful glides
      const glideGate = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(time * 0.65 + c.flapPhase), 1.6);
      const flap = Math.sin(time * c.flapFreq + c.flapPhase) * 0.52 * glideGate;
      const outerLag = Math.sin(time * c.flapFreq + c.flapPhase - 0.65) * 0.44 * glideGate;

      c.rightInner.rotation.z = flap;
      c.rightOuter.rotation.z = outerLag;
      c.leftInner.rotation.z = -flap;
      c.leftOuter.rotation.z = outerLag;
    }
  };

  return { group, count, material: bodyMat, update };
}

// ---------------------------------------------------------------------------
// 320 Rising Glowing Kongming Sky-Lanterns (千盏孔明灯) — Custom Shader InstancedMesh
// ---------------------------------------------------------------------------
export function buildSkyLanterns(count = 320): SkyLanternsRig {
  const group = new THREE.Group();

  // Stylized tapered rice-paper sky lantern silhouette
  const baseGeo = new THREE.CylinderGeometry(0.32, 0.22, 0.66, 6, 1, false);
  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = baseGeo.index;
  instGeo.attributes.position = baseGeo.attributes.position;
  instGeo.attributes.uv = baseGeo.attributes.uv;
  instGeo.instanceCount = count;

  const seeds = new Float32Array(count * 4);
  const origins = new Float32Array(count * 3);

  const hash = (n: number) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  for (let i = 0; i < count; i++) {
    // Launch lanterns from terraces, bridges, South Gate plaza, and pagoda flanks
    const zone = i % 5;
    let ox = 0;
    let oy = -2;
    let oz = 0;
    if (zone === 0 || zone === 1) {
      // Main courtyard & palace flanks
      const ang = hash(i * 3.1) * Math.PI * 2;
      const rad = 11 + hash(i * 5.7) * 26;
      ox = Math.cos(ang) * rad;
      oz = -2 + Math.sin(ang) * rad;
      oy = -1 + hash(i * 7.3) * 4;
    } else if (zone === 2) {
      // South Heaven Gate & Sky-Bridge corridor
      ox = (hash(i * 4.3) - 0.5) * 26;
      oz = 18 + hash(i * 6.1) * 32;
      oy = -7.5 + hash(i * 8.9) * 3.5;
    } else if (zone === 3) {
      // West & East Star Pagodas
      const side = i % 2 === 0 ? -1 : 1;
      const ang = hash(i * 9.2) * Math.PI * 2;
      ox = side * 39 + Math.cos(ang) * (5 + hash(i * 11.4) * 11);
      oz = -4 + Math.sin(ang) * (5 + hash(i * 13.7) * 11);
      oy = -3 + hash(i * 15.1) * 5;
    } else {
      // Wide majestic celestial canopy drifting through the armillary rings
      const ang = hash(i * 17.3) * Math.PI * 2;
      const rad = 18 + hash(i * 19.7) * 44;
      ox = Math.cos(ang) * rad;
      oz = -2 + Math.sin(ang) * rad;
      oy = 2 + hash(i * 21.9) * 12;
    }

    origins[i * 3] = ox;
    origins[i * 3 + 1] = oy;
    origins[i * 3 + 2] = oz;

    seeds[i * 4] = hash(i * 23.1); // initial cycle phase [0, 1)
    seeds[i * 4 + 1] = 0.72 + hash(i * 29.3) * 0.75; // rise speed factor
    seeds[i * 4 + 2] = 0.72 + hash(i * 31.7) * 0.68; // scale factor
    seeds[i * 4 + 3] = hash(i * 37.9) * Math.PI * 2; // sway phase
  }

  instGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(origins, 3));
  instGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));

  const uniforms = {
    uTime: { value: 0 },
    uGlow: { value: 1.0 },
    uResonance: { value: 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec3 aOrigin;
      attribute vec4 aSeed;

      uniform float uTime;
      uniform float uResonance;

      varying vec2 vUv;
      varying float vLife;
      varying float vFlicker;

      void main() {
        vUv = uv;
        float speed = aSeed.y * (1.0 + uResonance * 1.15);
        float cycle = fract(aSeed.x + uTime * 0.018 * speed);
        vLife = cycle;

        float riseH = 54.0 + aSeed.z * 16.0;
        float swayX = sin(uTime * 0.55 + aSeed.w + cycle * 6.0) * (1.6 + cycle * 2.8);
        float swayZ = cos(uTime * 0.45 + aSeed.w * 1.3 + cycle * 5.0) * (1.6 + cycle * 2.8);

        // Gentle spiral convergence boost toward sky during Space resonance
        float spiralAngle = uResonance * cycle * 0.65;
        vec2 baseXZ = aOrigin.xz + vec2(swayX, swayZ);
        float c = cos(spiralAngle);
        float s = sin(spiralAngle);
        vec2 finalXZ = vec2(baseXZ.x * c - baseXZ.y * s, baseXZ.x * s + baseXZ.y * c);

        vec3 worldCenter = vec3(finalXZ.x, aOrigin.y + cycle * riseH, finalXZ.y);
        float sc = aSeed.z * (0.85 + 0.35 * sin(cycle * 3.14159265));
        vec3 wp = worldCenter + position * sc;

        vFlicker = 0.88 + 0.12 * sin(uTime * 5.2 + aSeed.w * 7.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uGlow;
      uniform float uResonance;

      varying vec2 vUv;
      varying float vLife;
      varying float vFlicker;

      void main() {
        // Warm silk/rice-paper Kongming sky-lantern gradient with wooden burner frame at bottom
        float core = exp(-pow((vUv.y - 0.26) * 3.4, 2.0));
        vec3 topPaper = vec3(0.76, 0.24, 0.08);
        vec3 midAmber = vec3(0.96, 0.58, 0.18);
        vec3 flameCore = vec3(1.0, 0.88, 0.56);

        vec3 col = mix(midAmber, topPaper, smoothstep(0.32, 0.96, vUv.y));
        col = mix(col, flameCore, core * 0.72);
        // Dark bamboo frame rim at bottom & top seam
        float rim = smoothstep(0.11, 0.04, vUv.y) + smoothstep(0.92, 0.98, vUv.y) * 0.5;
        col *= (1.0 - rim * 0.62);

        float lumScale = 0.78 + uGlow * 0.52 + uResonance * 0.42;
        col *= lumScale * vFlicker;

        // Smooth spawn-in and fade-out high in the heavens
        float fade = smoothstep(0.0, 0.08, vLife) * (1.0 - smoothstep(0.84, 1.0, vLife));
        gl_FragColor = vec4(col, fade * 0.9);
      }
    `,
  });

  const mesh = new THREE.Mesh(instGeo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  group.add(mesh);

  const update = (time: number, moodGlow: number, resonanceLevel: number) => {
    uniforms.uTime.value = time;
    uniforms.uGlow.value = moodGlow;
    uniforms.uResonance.value = resonanceLevel;
  };

  return { group, count, update };
}
