import * as THREE from 'three';
import { clamp, mulberry32, smoothstep, tileFbm2D } from './noise';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

export interface ProceduralTextures {
  cliff: PBRTextureSet;
  vine: PBRTextureSet;
  foliageMap: THREE.CanvasTexture;
  foliageEmissive: THREE.CanvasTexture;
  mistPuff: THREE.CanvasTexture;
  gasGiantMap: THREE.CanvasTexture;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  clampEdge = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildNormalFromHeight(
  height: Float32Array,
  size: number,
  strength: number
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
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
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function createCliffPBR(): PBRTextureSet {
  const size = 512;
  const height = new Float32Array(size * size);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  const cImg = cCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const emCanvas = document.createElement('canvas');
  emCanvas.width = size;
  emCanvas.height = size;
  const eCtx = emCanvas.getContext('2d')!;
  const eImg = eCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;

      const warpU = (tileFbm2D(u, v, 4, 4, 4, 101) - 0.5) * 0.22;
      const warpV = (tileFbm2D(u + 0.37, v + 0.19, 4, 4, 4, 211) - 0.5) * 0.18;

      // Organic warped horizontal sedimentary basalt strata (no orthogonal grid artifacts)
      const strataPhase = (v + warpV * 0.85) * Math.PI * 2 * 7.0;
      const strataWave = Math.sin(strataPhase) * 0.5 + 0.5;
      const strataStep = smoothstep(0.18, 0.82, strataWave);
      const strataSeam = Math.pow(1.0 - Math.abs(Math.sin(strataPhase)), 8.0);

      // Organic warped columnar rock fractures
      const colNoise = tileFbm2D(u + warpU, v * 0.45 + warpV * 0.4, 9, 5, 4, 307);
      const colCrack = smoothstep(0.64, 0.95, 1.0 - Math.abs(colNoise * 2.0 - 1.0));

      // Fine basalt micro-grain & rock spalling
      const rockDetail = tileFbm2D(u + warpU * 0.5, v + warpV * 0.5, 10, 10, 4, 419);
      const fineGrain = tileFbm2D(u, v, 24, 24, 3, 523);

      // Vertical damp seepage & moss streaks
      const streakMask = tileFbm2D(u + warpU * 0.4, v * 0.3, 10, 3, 4, 631);
      const mossStreak = smoothstep(0.54, 0.78, streakMask) * (0.45 + 0.55 * strataStep);
      const wetSeep = smoothstep(0.60, 0.84, tileFbm2D(u + 0.5 + warpU * 0.3, v * 0.3, 8, 3, 3, 739));

      const h = clamp(
        0.34 * strataStep + 0.36 * rockDetail + 0.16 * fineGrain - 0.24 * colCrack - 0.12 * strataSeam,
        0,
        1
      );
      height[y * size + x] = h;

      // Rich layered slate-basalt + warm sandstone quartz bands + damp emerald moss streaks
      const warmBand = smoothstep(0.35, 0.75, tileFbm2D(u * 0.5 + warpU * 0.5, v + warpV * 0.5, 4, 8, 3, 829));
      let r = 64 + h * 58 + warmBand * 26 - colCrack * 28 - strataSeam * 20;
      let g = 69 + h * 54 + warmBand * 18 - colCrack * 26 - strataSeam * 18;
      let b = 72 + h * 46 + warmBand * 4 - colCrack * 20 - strataSeam * 14;

      // Blend damp vertical moss/lichen streaks into cliff rock
      if (mossStreak > 0.01) {
        const m = mossStreak * 0.68;
        r = r * (1 - m) + (34 + fineGrain * 22) * m;
        g = g * (1 - m) + (82 + fineGrain * 38) * m;
        b = b * (1 - m) + (50 + fineGrain * 20) * m;
      }

      // Damp seepage darkens rock slightly
      const dampDark = 1.0 - wetSeep * 0.24;
      const idx = (y * size + x) * 4;
      cImg.data[idx] = clamp(Math.round(r * dampDark), 0, 255);
      cImg.data[idx + 1] = clamp(Math.round(g * dampDark), 0, 255);
      cImg.data[idx + 2] = clamp(Math.round(b * dampDark), 0, 255);
      cImg.data[idx + 3] = 255;

      // Roughness: dry basalt ~0.82-0.94, wet channels glossy ~0.26-0.42
      const rough = clamp(0.86 - wetSeep * 0.52 - mossStreak * 0.1 + (0.5 - fineGrain) * 0.12, 0.22, 0.96);
      const rVal = Math.round(rough * 255);
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;

      // Surgical, intricate glowing bioluminescent mycelial veins & spore clusters tucked into crevices
      const veinField = tileFbm2D(u + warpU * 0.9, v + warpV * 0.9, 8, 8, 4, 941);
      const veinLine = Math.pow(smoothstep(0.76, 0.985, 1.0 - Math.abs(veinField * 2.0 - 1.0)), 2.4);
      const sporeDots = Math.pow(smoothstep(0.80, 0.96, tileFbm2D(u, v, 20, 20, 2, 1061)), 2.0);
      const bio = clamp(
        (strataSeam * 0.72 + colCrack * 0.65 + mossStreak * 0.35) * veinLine * 1.45 +
          sporeDots * (0.35 + mossStreak * 0.85),
        0,
        1
      );
      const hueShift = tileFbm2D(u + warpU * 0.3, v + warpV * 0.3, 5, 5, 2, 1181);
      // Layered Pandora sapphire (#3cc4ff), violet-orchid (#b07cff), & sparse jewel magenta flecks
      const magMask = smoothstep(0.76, 0.95, tileFbm2D(u, v, 7, 7, 2, 1217));
      let er = (0.18 + 0.56 * hueShift) * bio;
      let eg = (0.78 - 0.42 * hueShift) * bio;
      let eb = (1.0 - 0.04 * hueShift) * bio;
      if (magMask > 0.01) {
        er = er * (1 - magMask * 0.6) + 0.96 * bio * magMask * 0.6;
        eg = eg * (1 - magMask * 0.6) + 0.24 * bio * magMask * 0.6;
        eb = eb * (1 - magMask * 0.6) + 0.88 * bio * magMask * 0.6;
      }
      eImg.data[idx] = clamp(Math.round(er * 255), 0, 255);
      eImg.data[idx + 1] = clamp(Math.round(eg * 255), 0, 255);
      eImg.data[idx + 2] = clamp(Math.round(eb * 255), 0, 255);
      eImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);
  const normalCanvas = buildNormalFromHeight(height, size, 3.4);

  return {
    map: configureTexture(colorCanvas, true, 3, 3),
    normalMap: configureTexture(normalCanvas, false, 3, 3),
    roughnessMap: configureTexture(roughCanvas, false, 3, 3),
    emissiveMap: configureTexture(emCanvas, true, 3, 3),
  };
}

function createVinePBR(): PBRTextureSet {
  const size = 256;
  const height = new Float32Array(size * size);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  const cImg = cCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const emCanvas = document.createElement('canvas');
  emCanvas.width = size;
  emCanvas.height = size;
  const eCtx = emCanvas.getContext('2d')!;
  const eImg = eCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Spiral twisted fibrous bark
      const twist = (u + v * 1.5) * Math.PI * 2 * 6;
      const strand = Math.sin(twist) * 0.5 + 0.5;
      const bark = tileFbm2D(u, v, 8, 16, 3, 1301);
      const h = clamp(0.55 * strand + 0.45 * bark, 0, 1);
      height[y * size + x] = h;

      const moss = smoothstep(0.55, 0.85, tileFbm2D(u, v, 6, 10, 3, 1423));
      const r = 42 + h * 36 - moss * 14;
      const g = 56 + h * 42 + moss * 34;
      const b = 36 + h * 20 + moss * 12;

      const idx = (y * size + x) * 4;
      cImg.data[idx] = clamp(Math.round(r), 0, 255);
      cImg.data[idx + 1] = clamp(Math.round(g), 0, 255);
      cImg.data[idx + 2] = clamp(Math.round(b), 0, 255);
      cImg.data[idx + 3] = 255;

      const rv = Math.round(clamp(0.84 - h * 0.16, 0.45, 0.94) * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      // Glowing bioluminescent pollen nodules spiraling along the vine
      const ring = Math.pow(Math.sin((v * 8.0 + u * 0.5) * Math.PI * 2) * 0.5 + 0.5, 5.0);
      const nodule = smoothstep(0.55, 0.92, tileFbm2D(u, v, 10, 20, 2, 1511));
      const glow = clamp(ring * 0.75 + nodule * strand * 0.65, 0, 1);
      const isViolet = smoothstep(0.4, 0.7, Math.sin(v * Math.PI * 4) * 0.5 + 0.5);
      eImg.data[idx] = Math.round((0.32 + 0.46 * isViolet) * glow * 255);
      eImg.data[idx + 1] = Math.round((0.82 - 0.34 * isViolet) * glow * 255);
      eImg.data[idx + 2] = Math.round(1.0 * glow * 255);
      eImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);
  const normalCanvas = buildNormalFromHeight(height, size, 2.8);

  return {
    map: configureTexture(colorCanvas, true, 1, 6),
    normalMap: configureTexture(normalCanvas, false, 1, 6),
    roughnessMap: configureTexture(roughCanvas, false, 1, 6),
    emissiveMap: configureTexture(emCanvas, true, 1, 6),
  };
}

function createFoliageTextures(): { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture } {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const emCanvas = document.createElement('canvas');
  emCanvas.width = size;
  emCanvas.height = size;
  const eCtx = emCanvas.getContext('2d')!;
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  const rng = mulberry32(42071);
  const cx = size * 0.5;
  const cy = size * 0.54;

  // Draw dense layered jungle canopy leaf clusters & radiating palm/fern fronds
  const leafCount = 92;
  for (let i = 0; i < leafCount; i++) {
    const layer = i / leafCount; // 0 = shadowed underside, 1 = bright sunlit top
    const angle = rng() * Math.PI * 2;
    const dist = (0.06 + Math.pow(rng(), 0.72) * 0.32) * size;
    const lx = cx + Math.cos(angle) * dist;
    const ly = cy + Math.sin(angle) * dist * 0.82 - layer * 28;
    const len = (42 + rng() * 68) * (1.0 - layer * 0.25);
    const wid = len * (0.34 + rng() * 0.24);
    const rot = angle + (rng() - 0.5) * 0.8;

    // Rich emerald-jade-olive tropical canopy palette
    const hue = 112 + rng() * 44; // deep teal-emerald to warm sunlit jungle green
    const sat = 42 + rng() * 24;
    const light = 14 + layer * 26 + rng() * 10;

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);

    const grad = ctx.createLinearGradient(-len * 0.5, 0, len * 0.5, 0);
    grad.addColorStop(0, `hsl(${hue - 8}, ${sat}%, ${Math.max(8, light - 10)}%)`);
    grad.addColorStop(0.55, `hsl(${hue}, ${sat + 6}%, ${light}%)`);
    grad.addColorStop(1, `hsl(${hue + 14}, ${sat + 10}%, ${Math.min(58, light + 12)}%)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-len * 0.48, 0);
    ctx.quadraticCurveTo(0, -wid, len * 0.52, 0);
    ctx.quadraticCurveTo(0, wid, -len * 0.48, 0);
    ctx.closePath();
    ctx.fill();

    // Crisp leaf midrib highlight
    ctx.strokeStyle = `hsla(${hue + 16}, ${sat + 12}%, ${Math.min(68, light + 18)}%, 0.45)`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-len * 0.4, 0);
    ctx.lineTo(len * 0.42, 0);
    ctx.stroke();
    ctx.restore();

    // Subtle bioluminescent veins & glowing tips on upper exotic leaves
    if (layer > 0.42 && rng() > 0.45) {
      eCtx.save();
      eCtx.translate(lx, ly);
      eCtx.rotate(rot);
      const isOrchid = rng() > 0.62;
      const tipGrad = eCtx.createRadialGradient(len * 0.25, 0, 2, len * 0.25, 0, len * 0.42);
      tipGrad.addColorStop(0, isOrchid ? 'rgba(182, 128, 255, 0.92)' : 'rgba(78, 206, 255, 0.92)');
      tipGrad.addColorStop(0.5, isOrchid ? 'rgba(140, 86, 235, 0.35)' : 'rgba(46, 156, 235, 0.35)');
      tipGrad.addColorStop(1, 'rgba(0,0,0,0)');
      eCtx.fillStyle = tipGrad;
      eCtx.beginPath();
      eCtx.ellipse(len * 0.16, 0, len * 0.38, wid * 0.55, 0, 0, Math.PI * 2);
      eCtx.fill();
      eCtx.restore();
    }
  }

  return {
    map: configureTexture(canvas, true, 1, 1, true),
    emissive: configureTexture(emCanvas, true, 1, 1, true),
  };
}

function createMistPuffTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ny = (y / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * 2 - 1;
      const r = Math.sqrt(nx * nx + ny * ny);
      const radial = Math.pow(clamp(1.0 - r, 0, 1), 1.65);

      const n1 = tileFbm2D(x / size, y / size, 4, 4, 4, 2203);
      const n2 = tileFbm2D(x / size + 0.23, y / size + 0.41, 8, 8, 3, 2311);
      const billow = smoothstep(0.18, 0.85, radial * (0.58 + 0.55 * n1 + 0.22 * n2));

      // Encode subtle top-lit shading in RGB and soft billow density in alpha
      const topLight = clamp(0.76 - ny * 0.22 + (n1 - 0.5) * 0.18, 0.45, 1.0);
      const v = Math.round(topLight * 255);
      const idx = (y * size + x) * 4;
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = clamp(Math.round(billow * 255), 0, 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return configureTexture(canvas, true, 1, 1, true);
}

function createGasGiantTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);

  // Polyphemus-inspired swirling banded gas giant: cerulean, cream-ivory, amber-ochre, cobalt storms
  for (let y = 0; y < height; y++) {
    const v = y / height;
    const lat = (v - 0.5) * Math.PI;
    const poleFactor = Math.abs(Math.sin(lat));

    for (let x = 0; x < width; x++) {
      const u = x / width;
      const turb1 = tileFbm2D(u, v, 6, 12, 4, 3109);
      const turb2 = tileFbm2D(u + turb1 * 0.14, v + (turb1 - 0.5) * 0.05, 12, 20, 4, 3221);
      const bandCoord = v + (turb1 - 0.5) * 0.055 + (turb2 - 0.5) * 0.025;

      const b1 = Math.sin(bandCoord * Math.PI * 13.0) * 0.5 + 0.5;
      const b2 = Math.cos(bandCoord * Math.PI * 23.0 + 1.1) * 0.5 + 0.5;
      const b3 = Math.sin(bandCoord * Math.PI * 7.0 - 0.4) * 0.5 + 0.5;

      // Great oval cyclone eye
      const dx = ((u - 0.38 + 1.5) % 1) - 0.5;
      const dy = (v - 0.62) * 2.1;
      const stormDist = Math.sqrt(dx * dx * 6.0 + dy * dy * 14.0);
      const storm = smoothstep(0.55, 0.05, stormDist);

      // Base palette mix
      let r = 82 + b1 * 96 + b2 * 38 + b3 * 22;
      let g = 128 + b1 * 76 + b2 * 32 + b3 * 16;
      let b = 166 + b1 * 56 + b2 * 18 - b3 * 14;

      // Warm golden-ochre equatorial belts
      const warmBelt = smoothstep(0.55, 0.92, b1 * (1.0 - poleFactor * 0.65));
      r = r * (1 - warmBelt * 0.35) + 236 * warmBelt * 0.35;
      g = g * (1 - warmBelt * 0.35) + 196 * warmBelt * 0.35;
      b = b * (1 - warmBelt * 0.35) + 148 * warmBelt * 0.35;

      // Deep azure storm bands
      const darkBand = smoothstep(0.58, 0.95, 1.0 - b2) * 0.45;
      r *= 1.0 - darkBand * 0.48;
      g *= 1.0 - darkBand * 0.32;
      b *= 1.0 - darkBand * 0.16;

      // Cyclone eye swirl highlight
      if (storm > 0.01) {
        const swirl = 0.65 + 0.35 * Math.sin(stormDist * 18.0 + turb2 * 6.0);
        r = r * (1 - storm * 0.65) + 230 * swirl * storm * 0.65;
        g = g * (1 - storm * 0.65) + 185 * swirl * storm * 0.65;
        b = b * (1 - storm * 0.65) + 150 * swirl * storm * 0.65;
      }

      // Polar atmospheric darkening
      const polar = smoothstep(0.68, 0.98, poleFactor);
      r = r * (1 - polar * 0.42) + 46 * polar * 0.42;
      g = g * (1 - polar * 0.36) + 74 * polar * 0.36;
      b = b * (1 - polar * 0.25) + 112 * polar * 0.25;

      const idx = (y * width + x) * 4;
      img.data[idx] = clamp(Math.round(r), 0, 255);
      img.data[idx + 1] = clamp(Math.round(g), 0, 255);
      img.data[idx + 2] = clamp(Math.round(b), 0, 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return configureTexture(canvas, true, 1, 1, false);
}

export function createProceduralTextures(): ProceduralTextures {
  const foliage = createFoliageTextures();
  return {
    cliff: createCliffPBR(),
    vine: createVinePBR(),
    foliageMap: foliage.map,
    foliageEmissive: foliage.emissive,
    mistPuff: createMistPuffTexture(),
    gasGiantMap: createGasGiantTexture(),
  };
}
