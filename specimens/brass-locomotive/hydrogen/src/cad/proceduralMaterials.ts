import * as THREE from 'three';

function createRivetedBumpTexture(repeatX = 4, repeatY = 2): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle brushed metal grain
  for (let y = 0; y < 512; y += 2) {
    const v = 122 + Math.floor(Math.sin(y * 0.37) * 6 + ((y * 17) % 9));
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 512, 1);
  }

  // Panel seam lines
  ctx.strokeStyle = '#505050';
  ctx.lineWidth = 3;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Embossed dome rivets along seams
  const drawRivet = (rx: number, ry: number) => {
    const grad = ctx.createRadialGradient(rx - 1, ry - 1, 0.5, rx, ry, 5);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, '#c8c8c8');
    grad.addColorStop(1, '#707070');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
    ctx.fill();
  };

  for (let gx = 0; gx < 512; gx += 128) {
    for (let y = 12; y < 512; y += 24) {
      drawRivet(gx + 10, y);
      if (gx > 0) drawRivet(gx - 10, y);
    }
  }
  for (let gy = 0; gy < 512; gy += 128) {
    for (let x = 16; x < 512; x += 24) {
      drawRivet(x, gy + 10);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function createBrushedRoughnessTexture(base = 0.22, contrast = 0.08): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const baseByte = Math.round(base * 255);
  ctx.fillStyle = `rgb(${baseByte},${baseByte},${baseByte})`;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y++) {
    const jitter = (Math.sin(y * 0.71) * 0.5 + Math.cos(y * 1.93) * 0.5) * contrast * 255;
    const val = Math.min(255, Math.max(0, Math.round(baseByte + jitter)));
    ctx.fillStyle = `rgb(${val},${val},${val})`;
    ctx.fillRect(0, y, 256, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

function createWoodSleeperTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#3b2b21';
  ctx.fillRect(0, 0, 256, 128);

  for (let y = 0; y < 128; y += 2) {
    const streak = Math.sin(y * 0.35) * 8 + ((y * 13) % 11) - 5;
    const r = Math.min(255, Math.max(0, 62 + streak));
    const g = Math.min(255, Math.max(0, 44 + streak * 0.8));
    const b = Math.min(255, Math.max(0, 33 + streak * 0.6));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, 256, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createBallastTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4f4d4a';
  ctx.fillRect(0, 0, 256, 256);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const sz = 1.5 + rand() * 3.8;
    const shade = Math.round(52 + rand() * 68);
    ctx.fillStyle = `rgb(${shade + 4},${shade + 2},${shade})`;
    ctx.fillRect(x, y, sz, sz * 0.85);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 2);
  return tex;
}

export function createGaugeDialTexture(label = 'BOILER BAR', maxVal = 24): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f5eedc';
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1f2329';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, Math.PI * 2);
  ctx.stroke();

  // Ticks
  for (let i = 0; i <= 24; i++) {
    const a = (Math.PI * 0.75) + (i / 24) * (Math.PI * 1.5);
    const r0 = i % 4 === 0 ? 84 : 96;
    const r1 = 108;
    ctx.strokeStyle = i >= 20 ? '#b92b27' : '#1f2329';
    ctx.lineWidth = i % 4 === 0 ? 3.5 : 1.8;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
    ctx.lineTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
    ctx.stroke();
  }

  ctx.fillStyle = '#20242b';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 168);
  ctx.font = '13px monospace';
  ctx.fillText(`0-${maxVal}`, 128, 188);

  // Needle pointing around 72% nominal operating pressure
  const needleA = Math.PI * 0.75 + 0.73 * Math.PI * 1.5;
  ctx.strokeStyle = '#c83424';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128 - Math.cos(needleA) * 18, 128 - Math.sin(needleA) * 18);
  ctx.lineTo(128 + Math.cos(needleA) * 92, 128 + Math.sin(needleA) * 92);
  ctx.stroke();

  ctx.fillStyle = '#d49d3b';
  ctx.beginPath();
  ctx.arc(128, 128, 10, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNumberplateTexture(text = '4621'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b1d21';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#eab853';
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, 484, 228);

  ctx.fillStyle = '#eab853';
  ctx.font = 'bold 104px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 112);

  ctx.font = 'bold 26px monospace';
  ctx.fillText('PACIFIC // BRASS & STEAM', 256, 194);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSteamSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);

  // Soft billowing cluster of overlapping radial puffs
  const puffs = [
    [128, 128, 86, 0.52],
    [102, 114, 58, 0.36],
    [152, 116, 56, 0.36],
    [124, 148, 62, 0.32],
    [144, 144, 52, 0.28],
    [108, 142, 48, 0.28],
  ];

  for (const [cx, cy, r, alpha] of puffs) {
    const grad = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    grad.addColorStop(0.5, `rgba(235, 242, 250, ${alpha * 0.55})`);
    grad.addColorStop(1, 'rgba(220, 232, 245, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFireboxEmberMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPulse: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vPos;
      void main() {
        vUv = uv;
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPulse;
      varying vec2 vUv;
      varying vec3 vPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 p = vPos.xz * 7.5;
        float n1 = noise(p + vec2(uTime * 0.25, -uTime * 0.15));
        float n2 = noise(p * 2.4 - vec2(uTime * 0.4, uTime * 0.3));
        float coals = smoothstep(0.32, 0.72, n1 * 0.65 + n2 * 0.35);
        float glow = (1.0 - coals) * (0.85 + 0.35 * sin(uTime * 4.2 + n1 * 6.0) + 0.35 * uPulse);
        vec3 darkCoal = vec3(0.11, 0.05, 0.03);
        vec3 redEmber = vec3(1.8, 0.28, 0.02);
        vec3 hotYellow = vec3(3.4, 1.65, 0.28);
        vec3 col = mix(darkCoal, redEmber, clamp(glow * 1.1, 0.0, 1.0));
        col = mix(col, hotYellow, smoothstep(0.55, 1.15, glow));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export interface LocomotiveMaterialSet {
  smokeboxBlack: THREE.MeshStandardMaterial;
  boilerIron: THREE.MeshStandardMaterial;
  cabLacquer: THREE.MeshStandardMaterial;
  brassPolished: THREE.MeshStandardMaterial;
  bronzeBell: THREE.MeshStandardMaterial;
  copperTube: THREE.MeshStandardMaterial;
  copperFirebox: THREE.MeshStandardMaterial;
  machinedSteel: THREE.MeshStandardMaterial;
  darkSteelFrame: THREE.MeshStandardMaterial;
  castIron: THREE.MeshStandardMaterial;
  wheelCrimson: THREE.MeshStandardMaterial;
  sleeperWood: THREE.MeshStandardMaterial;
  ballastStone: THREE.MeshStandardMaterial;
  viaductStone: THREE.MeshStandardMaterial;
  cabGlass: THREE.MeshPhysicalMaterial;
  headlampGlass: THREE.MeshStandardMaterial;
  gaugeDial: THREE.MeshStandardMaterial;
  numberplate: THREE.MeshStandardMaterial;
  fireboxEmber: THREE.ShaderMaterial;
  xrayShell: THREE.MeshBasicMaterial;
  xrayWireframe: THREE.MeshBasicMaterial;
  ghostDimmed: THREE.MeshStandardMaterial;
  steamSpriteTexture: THREE.CanvasTexture;
}

let cachedMaterials: LocomotiveMaterialSet | null = null;

export function getLocomotiveMaterials(): LocomotiveMaterialSet {
  if (cachedMaterials) return cachedMaterials;

  const rivetBump = createRivetedBumpTexture(4, 2);
  const rivetBumpCab = createRivetedBumpTexture(2, 2);
  const brushedBrassRough = createBrushedRoughnessTexture(0.17, 0.06);
  const brushedSteelRough = createBrushedRoughnessTexture(0.22, 0.08);
  const sleeperTex = createWoodSleeperTexture();
  const ballastTex = createBallastTexture();
  const gaugeTex = createGaugeDialTexture('STEAM BAR', 24);
  const plateTex = createNumberplateTexture('4621');
  const steamTex = createSteamSpriteTexture();

  cachedMaterials = {
    smokeboxBlack: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2d3239'),
      metalness: 0.72,
      roughness: 0.46,
      bumpMap: rivetBump,
      bumpScale: 0.012,
      side: THREE.DoubleSide,
    }),
    boilerIron: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#35404d'),
      metalness: 0.78,
      roughness: 0.35,
      bumpMap: rivetBump,
      bumpScale: 0.01,
      side: THREE.DoubleSide,
    }),
    cabLacquer: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#27333d'),
      metalness: 0.62,
      roughness: 0.34,
      bumpMap: rivetBumpCab,
      bumpScale: 0.008,
    }),
    brassPolished: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#eab752'),
      metalness: 0.94,
      roughness: 0.18,
      roughnessMap: brushedBrassRough,
    }),
    bronzeBell: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#dfa042'),
      metalness: 0.92,
      roughness: 0.22,
      roughnessMap: brushedBrassRough,
    }),
    copperTube: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#dc794a'),
      metalness: 0.90,
      roughness: 0.24,
      roughnessMap: brushedSteelRough,
      emissive: new THREE.Color('#4f1a06'),
      emissiveIntensity: 0.22,
    }),
    copperFirebox: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#cc6738'),
      metalness: 0.84,
      roughness: 0.32,
      emissive: new THREE.Color('#8a2b08'),
      emissiveIntensity: 0.45,
    }),
    machinedSteel: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d2dae3'),
      metalness: 0.92,
      roughness: 0.20,
      roughnessMap: brushedSteelRough,
    }),
    darkSteelFrame: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#3d444e'),
      metalness: 0.76,
      roughness: 0.42,
    }),
    castIron: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#474e58'),
      metalness: 0.68,
      roughness: 0.56,
      side: THREE.DoubleSide,
    }),
    wheelCrimson: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#9c2824'),
      metalness: 0.34,
      roughness: 0.36,
    }),
    sleeperWood: new THREE.MeshStandardMaterial({
      map: sleeperTex,
      roughness: 0.88,
      metalness: 0.05,
    }),
    ballastStone: new THREE.MeshStandardMaterial({
      map: ballastTex,
      roughness: 0.92,
      metalness: 0.04,
      bumpMap: ballastTex,
      bumpScale: 0.04,
    }),
    viaductStone: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#5a5d63'),
      roughness: 0.85,
      metalness: 0.08,
    }),
    cabGlass: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#b6d6e8'),
      transparent: true,
      opacity: 0.35,
      roughness: 0.08,
      metalness: 0.1,
    }),
    headlampGlass: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#fff4d0'),
      emissive: new THREE.Color('#ffcf70'),
      emissiveIntensity: 2.6,
      roughness: 0.1,
      metalness: 0.1,
    }),
    gaugeDial: new THREE.MeshStandardMaterial({
      map: gaugeTex,
      emissive: new THREE.Color('#ffda99'),
      emissiveMap: gaugeTex,
      emissiveIntensity: 0.65,
      roughness: 0.35,
    }),
    numberplate: new THREE.MeshStandardMaterial({
      map: plateTex,
      metalness: 0.65,
      roughness: 0.32,
    }),
    fireboxEmber: createFireboxEmberMaterial(),
    xrayShell: new THREE.MeshBasicMaterial({
      color: new THREE.Color('#2c9fe8'),
      transparent: true,
      opacity: 0.055,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    xrayWireframe: new THREE.MeshBasicMaterial({
      color: new THREE.Color('#56c8ff'),
      wireframe: true,
      transparent: true,
      opacity: 0.16,
    }),
    ghostDimmed: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#51667c'),
      transparent: true,
      opacity: 0.18,
      roughness: 0.6,
      metalness: 0.2,
      depthWrite: false,
    }),
    steamSpriteTexture: steamTex,
  };

  return cachedMaterials;
}
