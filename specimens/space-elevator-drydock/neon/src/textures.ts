import * as THREE from 'three';

export interface PBRMaterialMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

export interface MaterialLibrary {
  titaniumArmor: THREE.MeshStandardMaterial;
  graphiteFrame: THREE.MeshStandardMaterial;
  dysonGoldMirror: THREE.MeshStandardMaterial;
  dysonRim: THREE.MeshStandardMaterial;
  arkCeramicHull: THREE.MeshStandardMaterial;
  arkDarkSpine: THREE.MeshStandardMaterial;
  oceanConcrete: THREE.MeshStandardMaterial;
  domeShell: THREE.MeshStandardMaterial;
  solarPanel: THREE.MeshStandardMaterial;
  glowGold: THREE.MeshStandardMaterial;
  glowCyan: THREE.MeshStandardMaterial;
  glowAmber: THREE.MeshStandardMaterial;
  glowVermilion: THREE.MeshStandardMaterial;
  copperAccent: THREE.MeshStandardMaterial;
  maps: PBRMaterialMaps[];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function heightToNormalCanvas(
  heightCanvas: HTMLCanvasElement,
  strength: number
): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255.0;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

function makeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repX = 1,
  repY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** 1. Brushed aerospace titanium & dark carbon-graphite shipyard armor */
function buildTitaniumArmorMaps(anisotropy: number): PBRMaterialMaps {
  const size = 512;
  const rand = seededRand(104729);

  const colorC = document.createElement('canvas');
  const heightC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  const emissC = document.createElement('canvas');
  colorC.width = heightC.width = roughC.width = emissC.width = size;
  colorC.height = heightC.height = roughC.height = emissC.height = size;

  const cCtx = colorC.getContext('2d')!;
  const hCtx = heightC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;
  const eCtx = emissC.getContext('2d')!;

  // Base brushed aerospace titanium slate
  cCtx.fillStyle = '#5c6675';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#626262';
  rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Subtle multi-tone armor plates
  const cols = 4;
  const rows = 4;
  const pw = size / cols;
  const ph = size / rows;

  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const x = gx * pw;
      const y = gy * ph;
      const v = Math.floor(82 + rand() * 34);
      const b = Math.min(255, v + 14);
      cCtx.fillStyle = `rgb(${v - 4}, ${v + 2}, ${b})`;
      cCtx.fillRect(x + 2, y + 2, pw - 4, ph - 4);

      const hVal = Math.floor(132 + rand() * 24);
      hCtx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      hCtx.fillRect(x + 3, y + 3, pw - 6, ph - 6);

      const rVal = Math.floor(72 + rand() * 44);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(x + 2, y + 2, pw - 4, ph - 4);

      // Panel chamfer seams
      cCtx.strokeStyle = '#252b35';
      cCtx.lineWidth = 3;
      cCtx.strokeRect(x + 1.5, y + 1.5, pw - 3, ph - 3);

      hCtx.strokeStyle = '#2c2c2c';
      hCtx.lineWidth = 4;
      hCtx.strokeRect(x + 1.5, y + 1.5, pw - 3, ph - 3);

      // Corner rivets
      const inset = 10;
      const corners = [
        [x + inset, y + inset],
        [x + pw - inset, y + inset],
        [x + inset, y + ph - inset],
        [x + pw - inset, y + ph - inset],
      ];
      for (const [rx, ry] of corners) {
        cCtx.fillStyle = '#3b4350';
        cCtx.beginPath();
        cCtx.arc(rx, ry, 2.5, 0, Math.PI * 2);
        cCtx.fill();

        hCtx.fillStyle = '#c8c8c8';
        hCtx.beginPath();
        hCtx.arc(rx, ry, 2.5, 0, Math.PI * 2);
        hCtx.fill();
      }
    }
  }

  // Brushed horizontal metal micro-grain
  for (let i = 0; i < 900; i++) {
    const y = rand() * size;
    const x = rand() * size;
    const len = 18 + rand() * 80;
    const alpha = 0.03 + rand() * 0.06;
    cCtx.fillStyle = rand() > 0.5 ? `rgba(235,244,255,${alpha})` : `rgba(14,18,26,${alpha})`;
    cCtx.fillRect(x, y, len, 1);
    rCtx.fillStyle = rand() > 0.5 ? `rgba(140,140,140,${alpha})` : `rgba(45,45,45,${alpha})`;
    rCtx.fillRect(x, y, len, 1);
  }

  // Gold docking alignment band & stenciled stripes
  cCtx.fillStyle = '#d39d3d';
  cCtx.fillRect(0, ph * 2 - 9, size, 6);
  cCtx.fillStyle = '#202631';
  for (let sx = 0; sx < size; sx += 28) {
    cCtx.fillRect(sx, ph * 2 - 9, 10, 6);
  }

  // Recessed glowing technical slit lamps (emissive)
  for (let gx = 0; gx < cols; gx++) {
    const x = gx * pw + pw * 0.35;
    const y = ph * 1.5;
    eCtx.fillStyle = gx % 2 === 0 ? '#3bb7f5' : '#f2ad3d';
    eCtx.fillRect(x, y, 22, 4);
    cCtx.fillStyle = gx % 2 === 0 ? '#76d6ff' : '#ffd27a';
    cCtx.fillRect(x, y, 22, 4);
  }

  const normalC = heightToNormalCanvas(heightC, 2.4);
  return {
    map: makeTexture(colorC, anisotropy, true, 2, 2),
    normalMap: makeTexture(normalC, anisotropy, false, 2, 2),
    roughnessMap: makeTexture(roughC, anisotropy, false, 2, 2),
    emissiveMap: makeTexture(emissC, anisotropy, true, 2, 2),
  };
}

/** 2. Faceted molten-gold Dyson collector mirror hex tiles */
function buildDysonHexMaps(anisotropy: number): PBRMaterialMaps {
  const size = 512;
  const rand = seededRand(88213);

  const colorC = document.createElement('canvas');
  const heightC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  colorC.width = heightC.width = roughC.width = size;
  colorC.height = heightC.height = roughC.height = size;

  const cCtx = colorC.getContext('2d')!;
  const hCtx = heightC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;

  cCtx.fillStyle = '#d79e33';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#404040';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#2d2d2d';
  rCtx.fillRect(0, 0, size, size);

  const hexR = 32;
  const dx = hexR * 1.5;
  const dy = hexR * Math.sqrt(3);

  const drawHex = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number
  ) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      const px = cx + Math.cos(a) * radius;
      const py = cy + Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  for (let col = -1; col <= Math.ceil(size / dx) + 1; col++) {
    for (let row = -1; row <= Math.ceil(size / dy) + 1; row++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 !== 0 ? dy * 0.5 : 0);

      const tone = rand();
      const rCol = Math.floor(220 + tone * 34);
      const gCol = Math.floor(156 + tone * 42);
      const bCol = Math.floor(42 + tone * 26);

      // Outer bevel
      drawHex(cCtx, cx, cy, hexR - 1.5);
      cCtx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
      cCtx.fill();
      cCtx.strokeStyle = '#6c4912';
      cCtx.lineWidth = 2.6;
      cCtx.stroke();

      // Inner reflective facet gradient
      const grad = cCtx.createLinearGradient(cx - hexR, cy - hexR, cx + hexR, cy + hexR);
      grad.addColorStop(0, 'rgba(255, 240, 180, 0.34)');
      grad.addColorStop(0.5, 'rgba(235, 174, 58, 0.06)');
      grad.addColorStop(1, 'rgba(128, 76, 12, 0.25)');
      drawHex(cCtx, cx, cy, hexR - 4);
      cCtx.fillStyle = grad;
      cCtx.fill();

      // Micro-grid circuit trace lines inside each hex
      cCtx.strokeStyle = 'rgba(255, 224, 130, 0.28)';
      cCtx.lineWidth = 1;
      cCtx.beginPath();
      cCtx.moveTo(cx - hexR * 0.55, cy);
      cCtx.lineTo(cx + hexR * 0.55, cy);
      cCtx.moveTo(cx, cy - hexR * 0.55);
      cCtx.lineTo(cx, cy + hexR * 0.55);
      cCtx.stroke();

      // Height bevel
      drawHex(hCtx, cx, cy, hexR - 1.5);
      hCtx.fillStyle = '#c8c8c8';
      hCtx.fill();
      drawHex(hCtx, cx, cy, hexR - 5);
      const hv = Math.floor(200 + tone * 38);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fill();
      drawHex(hCtx, cx, cy, hexR - 1.2);
      hCtx.strokeStyle = '#181818';
      hCtx.lineWidth = 3;
      hCtx.stroke();

      // Roughness variation (low roughness mirror interior, rougher seam)
      drawHex(rCtx, cx, cy, hexR - 3);
      const rv = Math.floor(28 + tone * 26);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fill();
      drawHex(rCtx, cx, cy, hexR - 1.2);
      rCtx.strokeStyle = '#909090';
      rCtx.lineWidth = 3;
      rCtx.stroke();
    }
  }

  const normalC = heightToNormalCanvas(heightC, 2.8);
  return {
    map: makeTexture(colorC, anisotropy, true, 1, 1),
    normalMap: makeTexture(normalC, anisotropy, false, 1, 1),
    roughnessMap: makeTexture(roughC, anisotropy, false, 1, 1),
  };
}

/** 3. Generation Ark white-ceramic & slate-steel segmented hull plating with viewport strips */
function buildArkHullMaps(anisotropy: number): PBRMaterialMaps {
  const size = 512;
  const rand = seededRand(314159);

  const colorC = document.createElement('canvas');
  const heightC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  const emissC = document.createElement('canvas');
  colorC.width = heightC.width = roughC.width = emissC.width = size;
  colorC.height = heightC.height = roughC.height = emissC.height = size;

  const cCtx = colorC.getContext('2d')!;
  const hCtx = heightC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;
  const eCtx = emissC.getContext('2d')!;

  cCtx.fillStyle = '#d4d8df';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#909090';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#707070';
  rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Ceramic hull tiles
  const rows = 8;
  const cols = 4;
  const pw = size / cols;
  const ph = size / rows;

  for (let r = 0; r < rows; r++) {
    const isSlateBand = r === 2 || r === 6;
    for (let c = 0; c < cols; c++) {
      const x = c * pw;
      const y = r * ph;
      if (isSlateBand) {
        const sv = Math.floor(66 + rand() * 24);
        cCtx.fillStyle = `rgb(${sv}, ${sv + 6}, ${sv + 16})`;
        rCtx.fillStyle = '#505050';
      } else {
        const wv = Math.floor(204 + rand() * 26);
        cCtx.fillStyle = `rgb(${wv}, ${wv + 2}, ${Math.min(255, wv + 8)})`;
        rCtx.fillStyle = `rgb(${Math.floor(88 + rand() * 28)},${Math.floor(88 + rand() * 28)},${Math.floor(88 + rand() * 28)})`;
      }
      cCtx.fillRect(x + 2, y + 2, pw - 4, ph - 4);
      rCtx.fillRect(x + 2, y + 2, pw - 4, ph - 4);

      const hv = isSlateBand ? 110 : Math.floor(156 + rand() * 24);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(x + 2, y + 2, pw - 4, ph - 4);

      cCtx.strokeStyle = '#4e5663';
      cCtx.lineWidth = 2;
      cCtx.strokeRect(x + 1, y + 1, pw - 2, ph - 2);
      hCtx.strokeStyle = '#383838';
      hCtx.lineWidth = 3;
      hCtx.strokeRect(x + 1, y + 1, pw - 2, ph - 2);
    }
  }

  // Gold-vermilion aerospace hull identification stripe
  cCtx.fillStyle = '#d89b38';
  cCtx.fillRect(0, ph * 3 - 5, size, 5);
  cCtx.fillStyle = '#cf4d30';
  cCtx.fillRect(0, ph * 3, size, 3);

  // Illuminated habitat viewport strips inside slate bands
  for (const bandRow of [2, 6]) {
    const wy = bandRow * ph + ph * 0.36;
    for (let x = 14; x < size - 14; x += 18) {
      if (rand() < 0.22) continue;
      const warm = rand() > 0.28;
      const winColor = warm ? '#ffcf7d' : '#7ae2ff';
      eCtx.fillStyle = winColor;
      eCtx.fillRect(x, wy, 10, 6);
      cCtx.fillStyle = winColor;
      cCtx.fillRect(x, wy, 10, 6);
      if (rand() > 0.35) {
        eCtx.fillRect(x, wy + 11, 10, 5);
        cCtx.fillRect(x, wy + 11, 10, 5);
      }
    }
  }

  const normalC = heightToNormalCanvas(heightC, 2.2);
  return {
    map: makeTexture(colorC, anisotropy, true, 3, 2),
    normalMap: makeTexture(normalC, anisotropy, false, 3, 2),
    roughnessMap: makeTexture(roughC, anisotropy, false, 3, 2),
    emissiveMap: makeTexture(emissC, anisotropy, true, 3, 2),
  };
}

/** 4. Ocean anchor reinforced sea-concrete & glowing harbor deck grids */
function buildOceanConcreteMaps(anisotropy: number): PBRMaterialMaps {
  const size = 512;
  const rand = seededRand(54321);

  const colorC = document.createElement('canvas');
  const heightC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  const emissC = document.createElement('canvas');
  colorC.width = heightC.width = roughC.width = emissC.width = size;
  colorC.height = heightC.height = roughC.height = emissC.height = size;

  const cCtx = colorC.getContext('2d')!;
  const hCtx = heightC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;
  const eCtx = emissC.getContext('2d')!;

  cCtx.fillStyle = '#4f5a67';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c0c0c0';
  rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Heavy sea-concrete modular slabs
  const grid = 8;
  const cell = size / grid;
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const v = Math.floor(72 + rand() * 24);
      cCtx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 16})`;
      cCtx.fillRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4);

      const hv = Math.floor(126 + rand() * 32);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4);

      const rv = Math.floor(160 + rand() * 50);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4);
    }
  }

  // Concrete aggregate speckle
  for (let i = 0; i < 3200; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const a = 0.04 + rand() * 0.08;
    cCtx.fillStyle = rand() > 0.5 ? `rgba(210,224,238,${a})` : `rgba(18,24,32,${a})`;
    cCtx.fillRect(px, py, 2, 2);
  }

  // Harbor safety guidelines & glowing amber/cyan deck strips
  cCtx.strokeStyle = '#d49a3a';
  cCtx.lineWidth = 3;
  cCtx.strokeRect(10, 10, size - 20, size - 20);

  for (let i = 1; i < grid; i += 2) {
    const pos = i * cell;
    eCtx.fillStyle = i % 4 === 1 ? '#f5aa3c' : '#40c2ff';
    eCtx.fillRect(pos - 2, 16, 4, size - 32);
    eCtx.fillRect(16, pos - 2, size - 32, 4);
    cCtx.fillStyle = i % 4 === 1 ? '#f5b856' : '#6ed2ff';
    cCtx.fillRect(pos - 2, 16, 4, size - 32);
  }

  const normalC = heightToNormalCanvas(heightC, 2.5);
  return {
    map: makeTexture(colorC, anisotropy, true, 3, 3),
    normalMap: makeTexture(normalC, anisotropy, false, 3, 3),
    roughnessMap: makeTexture(roughC, anisotropy, false, 3, 3),
    emissiveMap: makeTexture(emissC, anisotropy, true, 3, 3),
  };
}

/** Procedural photovoltaic solar vane texture */
function buildSolarPanelTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b2b4a';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 2;
  for (let x = 0; x <= size; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(130, 195, 255, 0.35)';
  ctx.lineWidth = 1;
  for (let y = 0; y <= size; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  return makeTexture(c, anisotropy, true, 2, 1);
}

/** Builds procedural Space-to-Horizon PMREM environment map for crisp metallic reflections */
export function buildOrbitalEnvironment(
  renderer: THREE.WebGLRenderer
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x091120);

  // Upper cosmic deep cobalt dome
  const domeGeo = new THREE.SphereGeometry(50, 32, 20);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {},
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        float y = vDir.y;
        vec3 deepSpace = vec3(0.03, 0.05, 0.11);
        vec3 horizonBlue = vec3(0.14, 0.36, 0.62);
        vec3 oceanBounce = vec3(0.09, 0.30, 0.44);
        vec3 col = mix(horizonBlue, deepSpace, smoothstep(-0.05, 0.55, y));
        col = mix(oceanBounce, col, smoothstep(-0.45, 0.04, y));

        // Molten golden solar bounce direction
        vec3 sunDir = normalize(vec3(0.42, 0.48, -0.77));
        float sunDot = max(dot(vDir, sunDir), 0.0);
        col += vec3(3.4, 2.25, 0.92) * pow(max(sunDot, 1e-5), 14.0);
        col += vec3(0.85, 0.52, 0.18) * pow(max(sunDot, 1e-5), 3.0);

        // Warm ivory-cobalt rim fill panel on opposite side (avoid green shift on gold mirrors)
        vec3 rimDir = normalize(vec3(-0.65, 0.28, 0.70));
        float rimDot = max(dot(vDir, rimDir), 0.0);
        col += vec3(0.42, 0.56, 0.86) * pow(max(rimDot, 1e-5), 4.0);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  // Crisp studio softbox light cards so titanium/gold bevels get sharp 24K golden specular bands
  const cardGeo = new THREE.PlaneGeometry(20, 9);
  const goldCard = new THREE.Mesh(
    cardGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 1.95, 0.88), side: THREE.DoubleSide })
  );
  goldCard.position.set(16, 16, -24);
  goldCard.lookAt(0, 0, 0);
  envScene.add(goldCard);

  const ivoryCard = new THREE.Mesh(
    cardGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.18, 1.08), side: THREE.DoubleSide })
  );
  ivoryCard.position.set(12, 14, 24);
  ivoryCard.lookAt(0, 0, 0);
  envScene.add(ivoryCard);

  const cobaltCard = new THREE.Mesh(
    cardGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 0.58, 1.15), side: THREE.DoubleSide })
  );
  cobaltCard.position.set(-22, -10, 18);
  cobaltCard.lookAt(0, 0, 0);
  envScene.add(cobaltCard);

  const envRT = pmrem.fromScene(envScene, 0.03);
  domeGeo.dispose();
  domeMat.dispose();
  cardGeo.dispose();
  pmrem.dispose();
  return envRT.texture;
}

export function createMaterialLibrary(
  renderer: THREE.WebGLRenderer
): MaterialLibrary {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const titaniumMaps = buildTitaniumArmorMaps(anisotropy);
  const dysonMaps = buildDysonHexMaps(anisotropy);
  const arkMaps = buildArkHullMaps(anisotropy);
  const concreteMaps = buildOceanConcreteMaps(anisotropy);
  const solarTex = buildSolarPanelTexture(anisotropy);

  const titaniumArmor = new THREE.MeshStandardMaterial({
    map: titaniumMaps.map,
    normalMap: titaniumMaps.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: titaniumMaps.roughnessMap,
    emissiveMap: titaniumMaps.emissiveMap,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.75,
    metalness: 0.78,
    roughness: 0.42,
  });

  const graphiteFrame = new THREE.MeshStandardMaterial({
    map: titaniumMaps.map,
    normalMap: titaniumMaps.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: titaniumMaps.roughnessMap,
    color: new THREE.Color(0x3a4352),
    metalness: 0.82,
    roughness: 0.46,
  });

  const dysonGoldMirror = new THREE.MeshStandardMaterial({
    map: dysonMaps.map,
    normalMap: dysonMaps.normalMap,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: dysonMaps.roughnessMap,
    color: new THREE.Color(0xffd26e),
    emissive: new THREE.Color(0xc47718),
    emissiveIntensity: 0.28,
    metalness: 0.95,
    roughness: 0.18,
  });

  const dysonRim = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x4a3d2d),
    metalness: 0.86,
    roughness: 0.34,
  });

  const arkCeramicHull = new THREE.MeshStandardMaterial({
    map: arkMaps.map,
    normalMap: arkMaps.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: arkMaps.roughnessMap,
    emissiveMap: arkMaps.emissiveMap,
    emissive: new THREE.Color(0xffe0a8),
    emissiveIntensity: 1.05,
    metalness: 0.36,
    roughness: 0.44,
  });

  const arkDarkSpine = new THREE.MeshStandardMaterial({
    map: titaniumMaps.map,
    normalMap: titaniumMaps.normalMap,
    color: new THREE.Color(0x313947),
    metalness: 0.86,
    roughness: 0.36,
  });

  const oceanConcrete = new THREE.MeshStandardMaterial({
    map: concreteMaps.map,
    normalMap: concreteMaps.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: concreteMaps.roughnessMap,
    emissiveMap: concreteMaps.emissiveMap,
    emissive: new THREE.Color(0xffcf88),
    emissiveIntensity: 0.65,
    metalness: 0.24,
    roughness: 0.78,
  });

  const domeShell = new THREE.MeshStandardMaterial({
    map: arkMaps.map,
    normalMap: arkMaps.normalMap,
    color: new THREE.Color(0xdde4ec),
    emissiveMap: arkMaps.emissiveMap,
    emissive: new THREE.Color(0xffbe66),
    emissiveIntensity: 0.85,
    metalness: 0.32,
    roughness: 0.36,
  });

  const solarPanel = new THREE.MeshStandardMaterial({
    map: solarTex,
    color: new THREE.Color(0xd2e4ff),
    emissive: new THREE.Color(0x1b335c),
    emissiveIntensity: 0.25,
    metalness: 0.78,
    roughness: 0.24,
  });

  const glowGold = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xffd27a),
    emissive: new THREE.Color(0xffb53d),
    emissiveIntensity: 1.55,
    metalness: 0.3,
    roughness: 0.25,
  });

  const glowCyan = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x8be4ff),
    emissive: new THREE.Color(0x3cc6ff),
    emissiveIntensity: 1.55,
    metalness: 0.2,
    roughness: 0.25,
  });

  const glowAmber = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xffd48f),
    emissive: new THREE.Color(0xff9c38),
    emissiveIntensity: 1.35,
    metalness: 0.2,
    roughness: 0.3,
  });

  const glowVermilion = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xff8461),
    emissive: new THREE.Color(0xff4c29),
    emissiveIntensity: 1.6,
    metalness: 0.2,
    roughness: 0.3,
  });

  const copperAccent = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xd69648),
    metalness: 0.9,
    roughness: 0.26,
  });

  return {
    titaniumArmor,
    graphiteFrame,
    dysonGoldMirror,
    dysonRim,
    arkCeramicHull,
    arkDarkSpine,
    oceanConcrete,
    domeShell,
    solarPanel,
    glowGold,
    glowCyan,
    glowAmber,
    glowVermilion,
    copperAccent,
    maps: [titaniumMaps, dysonMaps, arkMaps, concreteMaps],
  };
}
