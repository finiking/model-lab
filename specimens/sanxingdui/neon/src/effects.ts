import * as THREE from 'three';

export interface SceneEffects {
  group: THREE.Group;
  emberPoints: THREE.Points;
  sunMotePoints: THREE.Points;
  scanRing: THREE.Mesh;
  explodeGuides: THREE.Group;
  update: (
    time: number,
    gildedMix: number,
    awakenIntensity: number,
    awakenHeight: number,
    scanActive: number,
    scanY: number,
    explodeProgress: number
  ) => void;
}

export function createSceneEffects(): SceneEffects {
  const group = new THREE.Group();
  group.name = 'Atmospheric_And_CAD_Effects';

  // 1. Drifting Museum Dust / Gilded Ritual Embers (Points with guarded GLSL)
  const emberCount = 220;
  const emberPos = new Float32Array(emberCount * 3);
  const emberSeeds = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    const a = ((i * 2.39996) % (Math.PI * 2));
    const r = 0.4 + ((i * 37) % 100) / 100 * 3.1;
    emberPos[i * 3] = Math.cos(a) * r;
    emberPos[i * 3 + 1] = -0.3 + ((i * 53) % 100) / 100 * 4.8;
    emberPos[i * 3 + 2] = Math.sin(a) * r;
    emberSeeds[i * 3] = (i * 0.137) % 1.0;
    emberSeeds[i * 3 + 1] = 0.5 + ((i * 19) % 100) / 100;
    emberSeeds[i * 3 + 2] = 0.4 + ((i * 29) % 100) / 100;
  }

  const emberGeom = new THREE.BufferGeometry();
  emberGeom.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  emberGeom.setAttribute('aSeed', new THREE.BufferAttribute(emberSeeds, 3));

  const emberMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uGildedMix: { value: 0 },
      uAwaken: { value: 0 },
    },
    vertexShader: `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uGildedMix;
      uniform float uAwaken;
      varying float vAlpha;
      varying float vWarmth;
      void main() {
        vec3 p = position;
        float speed = mix(0.11, 0.36, clamp(uGildedMix + uAwaken * 0.6, 0.0, 1.0));
        p.y = mod(p.y + uTime * speed * aSeed.y + 0.5, 5.0) - 0.4;
        p.x += sin(uTime * 0.45 + aSeed.x * 12.0) * 0.14;
        p.z += cos(uTime * 0.38 + aSeed.z * 12.0) * 0.14;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = max(-mv.z, 0.8);
        float baseSize = mix(14.0, 26.0, clamp(uGildedMix + uAwaken * 0.5, 0.0, 1.0));
        gl_PointSize = clamp(baseSize * aSeed.z / dist, 1.5, 11.0);
        gl_Position = projectionMatrix * mv;

        float fadeY = smoothstep(-0.4, 0.4, p.y) * smoothstep(4.6, 3.4, p.y);
        float twinkle = 0.55 + 0.45 * sin(uTime * 2.2 + aSeed.x * 24.0);
        vAlpha = fadeY * twinkle * mix(0.24, 0.72, clamp(uGildedMix + uAwaken * 0.7, 0.0, 1.0));
        vWarmth = clamp(uGildedMix * 0.85 + uAwaken * 0.8 + aSeed.x * 0.25, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying float vWarmth;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        float soft = smoothstep(0.5, 0.05, d);
        float core = pow(max(soft, 1e-5), 1.8);
        vec3 dustCol = vec3(0.76, 0.82, 0.78);
        vec3 goldCol = vec3(1.0, 0.76, 0.30);
        vec3 col = mix(dustCol, goldCol, vWarmth);
        gl_FragColor = vec4(col, core * vAlpha);
      }
    `,
  });
  const emberPoints = new THREE.Points(emberGeom, emberMat);
  group.add(emberPoints);

  // 2. Solar Awakening Rising Sun-Motes around the 9 branches & trunk
  const moteCount = 135;
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const tier = i % 3;
    const branch = Math.floor(i / 3) % 3;
    const angle = branch * ((Math.PI * 2) / 3) + tier * 0.7 + (i % 7) * 0.18;
    const radius = [1.14, 0.94, 0.72][tier] + (((i * 17) % 10) - 5) * 0.04;
    const baseY = [1.55, 2.45, 3.28][tier];
    motePos[i * 3] = Math.cos(angle) * radius;
    motePos[i * 3 + 1] = baseY;
    motePos[i * 3 + 2] = -Math.sin(angle) * radius;
    motePhase[i] = (i * 0.23) % 1.0;
  }
  const moteGeom = new THREE.BufferGeometry();
  moteGeom.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeom.setAttribute('aPhase', new THREE.BufferAttribute(motePhase, 1));

  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uAwaken: { value: 0 },
      uAwakenHeight: { value: 0 },
    },
    vertexShader: `
      attribute float aPhase;
      uniform float uTime;
      uniform float uAwaken;
      uniform float uAwakenHeight;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float lift = fract(uTime * 0.45 + aPhase);
        p.y += lift * 0.85 * uAwaken;
        p.x += sin(uTime * 2.5 + aPhase * 15.0) * 0.08 * lift;
        p.z += cos(uTime * 2.2 + aPhase * 15.0) * 0.08 * lift;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(24.0 / max(-mv.z, 0.8), 2.0, 12.0);
        gl_Position = projectionMatrix * mv;

        float reached = smoothstep(p.y - 0.6, p.y + 0.35, uAwakenHeight + 0.5);
        vAlpha = uAwaken * reached * sin(lift * 3.14159) * 0.82;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float g = pow(max(smoothstep(0.5, 0.02, d), 1e-5), 1.6);
        gl_FragColor = vec4(1.0, 0.80, 0.34, g * vAlpha);
      }
    `,
  });
  const sunMotePoints = new THREE.Points(moteGeom, moteMat);
  group.add(sunMotePoints);

  // 3. Excavation Night Archaeological Cyan-Gold Laser Scan Ring
  const scanRingMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uActive: { value: 0 },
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
      uniform float uActive;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float edge = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        float dash = 0.65 + 0.35 * sin(vUv.x * 62.83 + uTime * 3.0);
        vec3 col = mix(vec3(0.24, 0.84, 0.90), vec3(0.96, 0.78, 0.34), 0.35);
        gl_FragColor = vec4(col, edge * dash * uActive * 0.42);
      }
    `,
  });
  const scanRing = new THREE.Mesh(
    new THREE.CylinderGeometry(1.52, 1.52, 0.045, 64, 1, true),
    scanRingMat
  );
  scanRing.position.y = 1.6;
  scanRing.visible = false;
  group.add(scanRing);

  // 4. Warm Gold CAD Explode Axes & Radial Guide Lines (visible during Explode mode)
  const explodeGuides = new THREE.Group();
  explodeGuides.name = 'Explode_CAD_Guides';
  const guideMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#e6bc64'),
    transparent: true,
    opacity: 0,
  });

  // Central vertical piece-mold assembly axis
  const addLine = (a: THREE.Vector3, b: THREE.Vector3) => {
    const geom = new THREE.BufferGeometry().setFromPoints([a, b]);
    explodeGuides.add(new THREE.Line(geom, guideMat));
  };

  addLine(new THREE.Vector3(0, -2.1, 0), new THREE.Vector3(0, 5.15, 0));

  // Corner vertical elevation datum axes between gallery plinth & sacrificial pit
  for (const sx of [-2.48, 2.48]) {
    for (const sz of [-1.68, 1.68]) {
      addLine(new THREE.Vector3(sx, -2.5, sz), new THREE.Vector3(sx, 0.35, sz));
    }
  }

  // Radial branch explosion axes for 3 tiers
  const tierGuideSpecs = [
    { y: 1.78, baseAngle: 0.32, r: 1.48 },
    { y: 3.02, baseAngle: 1.38, r: 1.32 },
    { y: 4.18, baseAngle: 0.78, r: 1.12 },
  ];
  tierGuideSpecs.forEach((tg) => {
    for (let b = 0; b < 3; b++) {
      const a = tg.baseAngle + (b * Math.PI * 2) / 3;
      addLine(
        new THREE.Vector3(0, tg.y, 0),
        new THREE.Vector3(Math.cos(a) * tg.r, tg.y, -Math.sin(a) * tg.r)
      );
    }
  });
  group.add(explodeGuides);

  return {
    group,
    emberPoints,
    sunMotePoints,
    scanRing,
    explodeGuides,
    update(
      time,
      gildedMix,
      awakenIntensity,
      awakenHeight,
      scanActive,
      scanY,
      explodeProgress
    ) {
      emberMat.uniforms.uTime.value = time;
      emberMat.uniforms.uGildedMix.value = gildedMix;
      emberMat.uniforms.uAwaken.value = awakenIntensity;

      moteMat.uniforms.uTime.value = time;
      moteMat.uniforms.uAwaken.value = awakenIntensity;
      moteMat.uniforms.uAwakenHeight.value = awakenHeight;

      scanRing.visible = scanActive > 0.02;
      scanRing.position.y = scanY;
      scanRingMat.uniforms.uActive.value = scanActive;
      scanRingMat.uniforms.uTime.value = time;

      guideMat.opacity = Math.max(0, (explodeProgress - 0.12) / 0.88) * 0.45;
      explodeGuides.visible = explodeProgress > 0.08;
    },
  };
}
