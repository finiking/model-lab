import * as THREE from 'three';
import type { WeatherMode } from './types';

function createEnvTextureForMode(mode: WeatherMode): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Base vertical sky-to-ground gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (mode === 'broadcast') {
    grad.addColorStop(0.0, '#040814');
    grad.addColorStop(0.35, '#0c1a33');
    grad.addColorStop(0.49, '#314f74');
    grad.addColorStop(0.515, '#9cb9d6'); // Crisp moonlit snow-peak horizon band
    grad.addColorStop(0.56, '#27384d');
    grad.addColorStop(0.76, '#141a24');
    grad.addColorStop(1.0, '#090b10');
  } else if (mode === 'blizzard') {
    grad.addColorStop(0.0, '#09101d');
    grad.addColorStop(0.38, '#1a2a40');
    grad.addColorStop(0.50, '#5a7490');
    grad.addColorStop(0.53, '#7b93ab');
    grad.addColorStop(0.65, '#1d2734');
    grad.addColorStop(1.0, '#0b0e14');
  } else {
    // 'droplet' metallic twilight dawn: dramatic mirror reflection contrast!
    grad.addColorStop(0.0, '#091526');
    grad.addColorStop(0.28, '#1b3554');
    grad.addColorStop(0.45, '#5982ab');
    grad.addColorStop(0.505, '#d2e2f0'); // Crisp silver-ice dawn horizon
    grad.addColorStop(0.525, '#8ba8c4');
    grad.addColorStop(0.60, '#213247');
    grad.addColorStop(0.82, '#101824');
    grad.addColorStop(1.0, '#070b12');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle mountain ridge silhouette right along horizon (y ~ 256)
  ctx.fillStyle = mode === 'droplet' ? '#1c2b3c' : '#111a26';
  ctx.beginPath();
  ctx.moveTo(0, 272);
  for (let x = 0; x <= w; x += 8) {
    const ridge =
      Math.sin(x * 0.022) * 14 +
      Math.sin(x * 0.067 + 1.2) * 8 +
      Math.cos(x * 0.14) * 4;
    ctx.lineTo(x, 266 + ridge);
  }
  ctx.lineTo(w, 330);
  ctx.lineTo(0, 330);
  ctx.closePath();
  ctx.fill();

  // Snow highlights along the reflected ridge
  ctx.strokeStyle = mode === 'droplet' ? 'rgba(210, 228, 244, 0.72)' : 'rgba(155, 188, 220, 0.52)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 8) {
    const ridge =
      Math.sin(x * 0.022) * 14 +
      Math.sin(x * 0.067 + 1.2) * 8 +
      Math.cos(x * 0.14) * 4;
    if (x === 0) ctx.moveTo(x, 266 + ridge);
    else ctx.lineTo(x, 266 + ridge);
  }
  ctx.stroke();

  // Crisp stars in upper hemisphere for mirror reflections
  const starCount = mode === 'broadcast' ? 280 : mode === 'droplet' ? 120 : 60;
  for (let i = 0; i < starCount; i++) {
    const sx = (Math.abs(Math.sin(i * 17.31) * 43758.5) % 1) * w;
    const sy = (Math.abs(Math.sin(i * 53.77) * 19283.1) % 1) * (h * 0.44);
    const r = 0.8 + (i % 4) * 0.45;
    ctx.fillStyle = i % 5 === 0 ? 'rgba(255, 228, 190, 0.92)' : 'rgba(218, 236, 255, 0.88)';
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Reflected crimson-amber 25MW Red Coast radio beam streak in the mirror environment!
  if (mode === 'broadcast') {
    const beamGrad = ctx.createLinearGradient(560, 260, 740, 30);
    beamGrad.addColorStop(0, 'rgba(255, 92, 42, 0.92)');
    beamGrad.addColorStop(0.5, 'rgba(255, 140, 56, 0.58)');
    beamGrad.addColorStop(1, 'rgba(255, 120, 50, 0.0)');
    ctx.strokeStyle = beamGrad;
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(575, 264);
    ctx.lineTo(725, 36);
    ctx.stroke();

    // Warm reflection strip from underground tungsten bunker
    const bunkerGlow = ctx.createRadialGradient(512, 345, 12, 512, 345, 130);
    bunkerGlow.addColorStop(0, 'rgba(255, 148, 66, 0.62)');
    bunkerGlow.addColorStop(0.6, 'rgba(215, 72, 34, 0.22)');
    bunkerGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bunkerGlow;
    ctx.fillRect(360, 240, 310, 210);
  } else if (mode === 'blizzard') {
    // Sweeping white-blue searchlight streak in reflection
    const sl = ctx.createLinearGradient(240, 250, 480, 90);
    sl.addColorStop(0, 'rgba(210, 232, 255, 0.72)');
    sl.addColorStop(1, 'rgba(180, 212, 245, 0.0)');
    ctx.strokeStyle = sl;
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(240, 255);
    ctx.lineTo(480, 90);
    ctx.stroke();

    // Crimson alert reflection below
    const alertGlow = ctx.createRadialGradient(500, 350, 10, 500, 350, 110);
    alertGlow.addColorStop(0, 'rgba(255, 68, 48, 0.65)');
    alertGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = alertGlow;
    ctx.fillRect(380, 240, 240, 220);
  } else {
    // High-contrast studio metallic dawn rim-light bands for razor-sharp liquid-mercury Droplet reflections
    const rim = ctx.createRadialGradient(760, 220, 24, 760, 220, 250);
    rim.addColorStop(0, 'rgba(242, 248, 255, 0.98)');
    rim.addColorStop(0.4, 'rgba(178, 212, 240, 0.58)');
    rim.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rim;
    ctx.fillRect(480, 20, 520, 340);

    // Upper-left metallic sky reflection band so the Droplet's upper dorsal flank gleams liquid-silver
    const upperBand = ctx.createLinearGradient(0, 70, 0, 190);
    upperBand.addColorStop(0, 'rgba(130, 178, 222, 0.0)');
    upperBand.addColorStop(0.5, 'rgba(202, 228, 248, 0.72)');
    upperBand.addColorStop(1, 'rgba(130, 178, 222, 0.0)');
    ctx.fillStyle = upperBand;
    ctx.fillRect(0, 70, w, 120);

    // Subtle cool cyan reflection glint on left
    const rim2 = ctx.createRadialGradient(210, 210, 14, 210, 210, 160);
    rim2.addColorStop(0, 'rgba(168, 230, 255, 0.72)');
    rim2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rim2;
    ctx.fillRect(40, 60, 340, 280);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface EnvironmentRig {
  skyMesh: THREE.Mesh;
  starPoints: THREE.Points;
  envMaps: Record<WeatherMode, THREE.Texture>;
  applyWeather: (scene: THREE.Scene, mode: WeatherMode) => void;
  update: (time: number, mode: WeatherMode) => void;
}

export function createEnvironmentRig(renderer: THREE.WebGLRenderer): EnvironmentRig {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envMaps: Record<WeatherMode, THREE.Texture> = {
    broadcast: pmrem.fromEquirectangular(createEnvTextureForMode('broadcast')).texture,
    blizzard: pmrem.fromEquirectangular(createEnvTextureForMode('blizzard')).texture,
    droplet: pmrem.fromEquirectangular(createEnvTextureForMode('droplet')).texture,
  };
  // Keep PMREMGenerator alive so Three.js parallel shader compilation checks never hit disposed programs!

  // Sky Dome Shader
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: new THREE.Color('#040814') },
      uMid: { value: new THREE.Color('#0c1930') },
      uHorizon: { value: new THREE.Color('#1c304c') },
      uGround: { value: new THREE.Color('#070b12') },
      uDawnGlow: { value: new THREE.Color('#3b5b7d') },
      uDawnStrength: { value: 0.15 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uDawnGlow;
      uniform float uDawnStrength;
      varying vec3 vDir;

      void main() {
        float y = vDir.y;
        vec3 col;
        if (y >= 0.0) {
          float t1 = smoothstep(0.0, 0.28, y);
          float t2 = smoothstep(0.22, 0.85, y);
          col = mix(uHorizon, uMid, t1);
          col = mix(col, uZenith, t2);
        } else {
          float g = smoothstep(0.0, -0.35, y);
          col = mix(uHorizon, uGround, g);
        }

        // Directional twilight/polar glow near back-right horizon
        vec3 glowDir = normalize(vec3(0.55, 0.10, -0.82));
        float align = max(dot(normalize(vDir), glowDir), 0.0);
        float glow = pow(max(align, 1e-5), 4.0) * smoothstep(-0.15, 0.08, y) * smoothstep(0.55, 0.08, y);
        col += uDawnGlow * glow * uDawnStrength;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });

  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(120, 48, 32), skyMat);
  skyMesh.renderOrder = -10;

  // Starfield + Alpha Centauri triple-star target cluster
  const starCount = 1100;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const starSize = new Float32Array(starCount);

  for (let i = 0; i < starCount; i++) {
    const u = Math.abs(Math.sin(i * 12.9898 + 0.5) * 43758.5453) % 1;
    const v = Math.abs(Math.sin(i * 78.233 + 1.7) * 28461.9123) % 1;
    const theta = u * Math.PI * 2;
    const phi = Math.acos(0.06 + v * 0.94); // upper hemisphere
    const r = 95.0;

    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const tint = i % 7;
    if (tint === 0) {
      starCol[i * 3] = 1.0; starCol[i * 3 + 1] = 0.86; starCol[i * 3 + 2] = 0.72;
    } else if (tint === 1) {
      starCol[i * 3] = 0.74; starCol[i * 3 + 1] = 0.88; starCol[i * 3 + 2] = 1.0;
    } else {
      starCol[i * 3] = 0.92; starCol[i * 3 + 1] = 0.95; starCol[i * 3 + 2] = 1.0;
    }
    starSize[i] = 1.3 + (i % 5) * 0.55;
  }

  // Place iconic Alpha Centauri triple-star glimmer in the upper-right sky along beam vector
  const centauri: [number, number, number, number, number, number][] = [
    [34, 62, -52, 1.0, 0.92, 0.72],
    [37.5, 64.5, -50, 1.0, 0.72, 0.52],
    [35.2, 60.0, -53.5, 0.72, 0.9, 1.0],
  ];
  for (let j = 0; j < centauri.length; j++) {
    const idx = starCount - 1 - j;
    const [x, y, z, cr, cg, cb] = centauri[j];
    starPos[idx * 3] = x;
    starPos[idx * 3 + 1] = y;
    starPos[idx * 3 + 2] = z;
    starCol[idx * 3] = cr;
    starCol[idx * 3 + 1] = cg;
    starCol[idx * 3 + 2] = cb;
    starSize[idx] = 4.2;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));

  const starMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.95 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      varying vec3 vColor;
      varying float vTwinkle;
      uniform float uTime;
      uniform float uPixelRatio;

      void main() {
        vColor = color;
        float seed = position.x * 0.13 + position.z * 0.27;
        vTwinkle = 0.72 + 0.28 * sin(uTime * 1.9 + seed);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio, 1.0, 7.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;
        float core = pow(max(1.0 - d * 2.0, 1e-5), 2.2);
        gl_FragColor = vec4(vColor, core * vTwinkle * uOpacity);
      }
    `,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });

  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.renderOrder = -9;

  function applyWeather(scene: THREE.Scene, mode: WeatherMode): void {
    scene.environment = envMaps[mode];

    if (mode === 'broadcast') {
      skyMat.uniforms.uZenith.value.set('#030712');
      skyMat.uniforms.uMid.value.set('#0b162b');
      skyMat.uniforms.uHorizon.value.set('#1a2b44');
      skyMat.uniforms.uGround.value.set('#060910');
      skyMat.uniforms.uDawnGlow.value.set('#5a322e');
      skyMat.uniforms.uDawnStrength.value = 0.24;
      starMat.uniforms.uOpacity.value = 0.95;
      scene.fog = new THREE.FogExp2('#0c1526', 0.011);
    } else if (mode === 'blizzard') {
      skyMat.uniforms.uZenith.value.set('#060c18');
      skyMat.uniforms.uMid.value.set('#142236');
      skyMat.uniforms.uHorizon.value.set('#283b52');
      skyMat.uniforms.uGround.value.set('#080d14');
      skyMat.uniforms.uDawnGlow.value.set('#3c5674');
      skyMat.uniforms.uDawnStrength.value = 0.20;
      starMat.uniforms.uOpacity.value = 0.28;
      scene.fog = new THREE.FogExp2('#162334', 0.022);
    } else {
      // 'droplet' metallic steel-blue twilight dawn (strictly bloom-safe!)
      skyMat.uniforms.uZenith.value.set('#0c1b30');
      skyMat.uniforms.uMid.value.set('#1c3654');
      skyMat.uniforms.uHorizon.value.set('#44678a');
      skyMat.uniforms.uGround.value.set('#0d1622');
      skyMat.uniforms.uDawnGlow.value.set('#7a9cb8');
      skyMat.uniforms.uDawnStrength.value = 0.42;
      starMat.uniforms.uOpacity.value = 0.42;
      scene.fog = new THREE.FogExp2('#243b54', 0.012);
    }
  }

  function update(time: number, _mode: WeatherMode): void {
    starMat.uniforms.uTime.value = time;
  }

  return {
    skyMesh,
    starPoints,
    envMaps,
    applyWeather,
    update,
  };
}
