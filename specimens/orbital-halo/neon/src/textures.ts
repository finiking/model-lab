import * as THREE from 'three';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

export interface SceneTextures {
  forerunnerArmor: PBRTextureSet;
  alpineRock: PBRTextureSet;
  ringOuterHull: PBRTextureSet;
  gasGiantMap: THREE.CanvasTexture;
  gasGiantRingsMap: THREE.CanvasTexture;
  flareSprite: THREE.CanvasTexture;
  dispose: () => void;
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

function hash2Periodic(ix: number, iy: number, px: number, py: number, seed: number): number {
  const x = ((ix % px) + px) % px;
  const y = ((iy % py) + py) % py;
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function valueNoisePeriodic(
  u: number,
  v: number,
  px: number,
  py: number,
  seed: number,
): number {
  const x = u * px;
  const y = v * py;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n00 = hash2Periodic(ix, iy, px, py, seed);
  const n10 = hash2Periodic(ix + 1, iy, px, py, seed);
  const n01 = hash2Periodic(ix, iy + 1, px, py, seed);
  const n11 = hash2Periodic(ix + 1, iy + 1, px, py, seed);
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function fbmPeriodic(
  u: number,
  v: number,
  baseX: number,
  baseY: number,
  octaves: number,
  seed: number,
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = baseX;
  let fy = baseY;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoisePeriodic(u, v, fx, fy, seed + i * 97);
    norm += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
  }
  return sum / norm;
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create 2D canvas context');
  }
  return [canvas, ctx];
}

function heightToNormalTexture(
  height: Float32Array,
  w: number,
  h: number,
  strength: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const d = img.data;

  const sample = (x: number, y: number): number => {
    const xx = ((x % w) + w) % w;
    const yy = ((y % h) + h) % h;
    return height[yy * w + xx];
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

      const nx = -dx * invLen;
      const ny = dy * invLen;
      const nz = dz * invLen;

      const idx = (y * w + x) * 4;
      d[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  colorSpace: THREE.ColorSpace,
  repeatX = 1,
  repeatY = 1,
  wrapS: THREE.Wrapping = THREE.RepeatWrapping,
  wrapT: THREE.Wrapping = THREE.RepeatWrapping,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = colorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function buildForerunnerArmor(): PBRTextureSet {
  const size = 512;
  const [albedoC, aCtx] = createCanvas(size, size);
  const [roughC, rCtx] = createCanvas(size, size);
  const [emissiveC, eCtx] = createCanvas(size, size);
  const height = new Float32Array(size * size);
  const rand = mulberry32(4109);

  // Base brushed silver-titanium grain
  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const brush = fbmPeriodic(u, v, 4, 64, 4, 17);
      const macro = fbmPeriodic(u, v, 6, 6, 3, 83);
      const streak = valueNoisePeriodic(u, v, 3, 96, 211);
      const metalLuma = 166 + (brush - 0.5) * 28 + (macro - 0.5) * 22 + (streak - 0.5) * 14;
      const idx = (y * size + x) * 4;
      aImg.data[idx] = Math.min(255, Math.max(0, Math.round(metalLuma * 0.94)));
      aImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(metalLuma * 0.98)));
      aImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(metalLuma * 1.05)));
      aImg.data[idx + 3] = 255;

      const roughVal = Math.min(255, Math.max(38, Math.round(74 + (1 - brush) * 58 + (macro - 0.5) * 32)));
      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;

      height[y * size + x] = 0.62 + (brush - 0.5) * 0.08 + (macro - 0.5) * 0.05;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Emissive starts pitch black
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Draw brutalist Forerunner oblique panel seams & chamfered recesses
  const [heightC, hCtx] = createCanvas(size, size);
  hCtx.fillStyle = 'rgb(160,160,160)';
  hCtx.fillRect(0, 0, size, size);

  // Stepped armor bands
  const bands = [
    { y: 24, h: 92, tone: 'rgba(218, 228, 240, 0.22)', hVal: 196 },
    { y: 146, h: 124, tone: 'rgba(130, 146, 166, 0.18)', hVal: 178 },
    { y: 300, h: 82, tone: 'rgba(205, 218, 234, 0.24)', hVal: 204 },
    { y: 410, h: 74, tone: 'rgba(110, 126, 148, 0.20)', hVal: 170 },
  ];

  for (const b of bands) {
    aCtx.fillStyle = b.tone;
    aCtx.fillRect(0, b.y, size, b.h);
    hCtx.fillStyle = `rgb(${b.hVal},${b.hVal},${b.hVal})`;
    hCtx.fillRect(0, b.y, size, b.h);

    // Chamfered dark gunmetal horizontal trench border
    aCtx.fillStyle = 'rgba(22, 29, 40, 0.82)';
    aCtx.fillRect(0, b.y - 4, size, 4);
    aCtx.fillRect(0, b.y + b.h, size, 5);
    hCtx.fillStyle = 'rgb(44,44,44)';
    hCtx.fillRect(0, b.y - 4, size, 4);
    hCtx.fillRect(0, b.y + b.h, size, 5);

    rCtx.fillStyle = 'rgb(196,196,196)';
    rCtx.fillRect(0, b.y - 4, size, 4);
    rCtx.fillRect(0, b.y + b.h, size, 5);
  }

  // Oblique 60-degree Forerunner chevron cuts and recessed cooling vents
  const drawChevronCut = (cx: number, cy: number, w: number, h: number) => {
    const drawPoly = (ctx: CanvasRenderingContext2D, stroke: string, lw: number, fill?: string) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + w * 0.25, cy - h);
      ctx.lineTo(cx + w * 0.75, cy - h);
      ctx.lineTo(cx + w, cy);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    };

    drawPoly(aCtx, 'rgba(18, 24, 34, 0.88)', 5, 'rgba(38, 48, 62, 0.42)');
    drawPoly(hCtx, 'rgb(30,30,30)', 6, 'rgb(96,96,96)');
    drawPoly(rCtx, 'rgb(210,210,210)', 5, 'rgb(150,150,150)');
  };

  drawChevronCut(32, 114, 180, 34);
  drawChevronCut(278, 114, 196, 34);
  drawChevronCut(120, 266, 260, 44);
  drawChevronCut(18, 378, 150, 28);
  drawChevronCut(322, 378, 168, 28);

  // Vertical recessed titanium channels
  for (let x = 64; x < size; x += 128) {
    aCtx.fillStyle = 'rgba(20, 26, 36, 0.78)';
    aCtx.fillRect(x - 3, 0, 6, size);
    hCtx.fillStyle = 'rgb(36,36,36)';
    hCtx.fillRect(x - 3, 0, 6, size);
    rCtx.fillStyle = 'rgb(185,185,185)';
    rCtx.fillRect(x - 3, 0, 6, size);

    // Bright specular bevel highlight beside seam
    aCtx.fillStyle = 'rgba(236, 244, 255, 0.34)';
    aCtx.fillRect(x + 3, 0, 2, size);
    rCtx.fillStyle = 'rgb(42,42,42)';
    rCtx.fillRect(x + 3, 0, 2, size);
  }

  // Crisp glowing sapphire Forerunner micro-glyph conduits
  const drawGlyphTrack = (y: number, segCount: number) => {
    eCtx.strokeStyle = '#6fd6ff';
    eCtx.fillStyle = '#a8e8ff';
    eCtx.lineWidth = 2.4;
    for (let i = 0; i < segCount; i++) {
      const x0 = Math.floor(rand() * (size - 84)) + 12;
      const len = 24 + Math.floor(rand() * 58);
      eCtx.fillRect(x0, y, len, 3);
      eCtx.fillStyle = '#3caeff';
      eCtx.fillRect(x0 - 3, y - 1, len + 6, 5);
      eCtx.fillStyle = '#dff7ff';
      eCtx.fillRect(x0 + 2, y + 0.5, len - 4, 2);
      // Small geometric diamond nodes
      eCtx.beginPath();
      eCtx.arc(x0 + len + 8, y + 1.5, 2.2, 0, Math.PI * 2);
      eCtx.fill();
    }
  };
  drawGlyphTrack(132, 4);
  drawGlyphTrack(284, 5);
  drawGlyphTrack(396, 4);

  // Fine vertical circuit strips along select ribs
  eCtx.fillStyle = '#4ec4ff';
  for (let i = 0; i < 6; i++) {
    const gx = 64 + (i % 4) * 128 + 14;
    const gy = 38 + Math.floor(rand() * 380);
    const gh = 26 + Math.floor(rand() * 54);
    eCtx.fillRect(gx, gy, 2.5, gh);
    eCtx.fillStyle = '#d2f5ff';
    eCtx.fillRect(gx + 0.5, gy + 4, 1.5, gh - 8);
    eCtx.fillStyle = '#4ec4ff';
  }

  // Merge panel heightfield with brushed micro-grain height
  const hData = hCtx.getImageData(0, 0, size, size).data;
  for (let i = 0; i < size * size; i++) {
    const panelH = hData[i * 4] / 255;
    height[i] = height[i] * 0.25 + panelH * 0.75;
  }

  return {
    map: configureTexture(albedoC, THREE.SRGBColorSpace, 1, 2),
    normalMap: heightToNormalTexture(height, size, size, 2.6, 1, 2),
    roughnessMap: configureTexture(roughC, THREE.NoColorSpace, 1, 2),
    emissiveMap: configureTexture(emissiveC, THREE.SRGBColorSpace, 1, 2),
  };
}

function buildAlpineRock(): PBRTextureSet {
  const size = 512;
  const [albedoC, aCtx] = createCanvas(size, size);
  const [roughC, rCtx] = createCanvas(size, size);
  const height = new Float32Array(size * size);

  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Glacial stratified fractures + craggy ridged noise
      const warpX = fbmPeriodic(u, v, 4, 4, 3, 301) * 0.14;
      const warpY = fbmPeriodic(u, v, 4, 4, 3, 419) * 0.14;
      const strata = fbmPeriodic(u + warpX, v + warpY, 6, 18, 5, 503);
      const cragRaw = fbmPeriodic(u, v, 10, 10, 5, 709);
      const ridge = 1.0 - Math.abs(cragRaw * 2.0 - 1.0);
      const fine = fbmPeriodic(u, v, 24, 24, 3, 911);

      const h = strata * 0.45 + ridge * 0.4 + fine * 0.15;
      height[y * size + x] = h;

      // Cool Nordic slate-granite palette with light mineral veins
      const shade = 52 + h * 86 + (ridge > 0.78 ? 22 : 0);
      const idx = (y * size + x) * 4;
      aImg.data[idx] = Math.min(255, Math.round(shade * 0.9));
      aImg.data[idx + 1] = Math.min(255, Math.round(shade * 0.96));
      aImg.data[idx + 2] = Math.min(255, Math.round(shade * 1.08));
      aImg.data[idx + 3] = 255;

      const rough = Math.min(255, Math.max(115, Math.round(225 - ridge * 68 - fine * 22)));
      rImg.data[idx] = rough;
      rImg.data[idx + 1] = rough;
      rImg.data[idx + 2] = rough;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: configureTexture(albedoC, THREE.SRGBColorSpace, 8, 8),
    normalMap: heightToNormalTexture(height, size, size, 3.2, 8, 8),
    roughnessMap: configureTexture(roughC, THREE.NoColorSpace, 8, 8),
  };
}

function buildRingOuterHull(): PBRTextureSet {
  const w = 1024;
  const h = 256;
  const [albedoC, aCtx] = createCanvas(w, h);
  const [roughC, rCtx] = createCanvas(w, h);
  const [emissiveC, eCtx] = createCanvas(w, h);
  const height = new Float32Array(w * h);
  const rand = mulberry32(9907);

  // Dark titanium base
  aCtx.fillStyle = '#4e5868';
  aCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#7c7c7c';
  rCtx.fillRect(0, 0, w, h);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  const [heightC, hCtx] = createCanvas(w, h);
  hCtx.fillStyle = 'rgb(130,130,130)';
  hCtx.fillRect(0, 0, w, h);

  // Layered megastructure armor plates & deep equatorial structural trenches
  for (let i = 0; i < 140; i++) {
    const px = Math.floor(rand() * w);
    const py = Math.floor(rand() * h);
    const pw = 18 + Math.floor(rand() * 78);
    const ph = 10 + Math.floor(rand() * 38);
    const tone = 68 + Math.floor(rand() * 68);
    const hv = 110 + Math.floor(rand() * 110);
    const rv = 70 + Math.floor(rand() * 110);

    aCtx.fillStyle = `rgb(${Math.round(tone * 0.92)},${Math.round(tone * 0.98)},${Math.round(tone * 1.09)})`;
    aCtx.fillRect(px, py, pw, ph);
    aCtx.strokeStyle = 'rgba(14, 18, 26, 0.85)';
    aCtx.lineWidth = 2;
    aCtx.strokeRect(px, py, pw, ph);

    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(px, py, pw, ph);
    hCtx.strokeStyle = 'rgb(28,28,28)';
    hCtx.strokeRect(px, py, pw, ph);

    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(px, py, pw, ph);
  }

  // Major longitudinal armor ribs along circumference
  const ribRows = [14, 52, 114, 142, 204, 240];
  for (const ry of ribRows) {
    aCtx.fillStyle = '#202834';
    aCtx.fillRect(0, ry - 4, w, 8);
    aCtx.fillStyle = '#9aa8ba';
    aCtx.fillRect(0, ry - 6, w, 2);
    hCtx.fillStyle = 'rgb(25,25,25)';
    hCtx.fillRect(0, ry - 4, w, 8);
    hCtx.fillStyle = 'rgb(235,235,235)';
    hCtx.fillRect(0, ry - 7, w, 3);
  }

  // Deep central megastructure trench
  aCtx.fillStyle = '#151b24';
  aCtx.fillRect(0, 118, w, 20);
  hCtx.fillStyle = 'rgb(16,16,16)';
  hCtx.fillRect(0, 118, w, 20);

  // Transverse buttress bulkheads every 32px
  for (let x = 0; x < w; x += 32) {
    aCtx.fillStyle = 'rgba(175, 190, 210, 0.35)';
    aCtx.fillRect(x, 0, 4, h);
    aCtx.fillStyle = 'rgba(12, 16, 22, 0.85)';
    aCtx.fillRect(x + 4, 0, 2, h);
    hCtx.fillStyle = 'rgb(220,220,220)';
    hCtx.fillRect(x, 0, 4, h);
    hCtx.fillStyle = 'rgb(30,30,30)';
    hCtx.fillRect(x + 4, 0, 2, h);
  }

  // Micro hull beacons & glowing equatorial harmonic conduits
  for (let x = 8; x < w; x += 16) {
    if (rand() > 0.32) {
      const isSapphire = rand() > 0.35;
      eCtx.fillStyle = isSapphire ? '#66ccff' : '#f2c36b';
      eCtx.fillRect(x, 126, 6 + Math.floor(rand() * 5), 3);
    }
    if (rand() > 0.65) {
      eCtx.fillStyle = rand() > 0.5 ? '#52c4ff' : '#ebba5c';
      const ly = rand() > 0.5 ? 50 : 202;
      eCtx.fillRect(x + 2, ly, 3, 2);
    }
  }

  const hData = hCtx.getImageData(0, 0, w, h).data;
  for (let i = 0; i < w * h; i++) {
    height[i] = hData[i * 4] / 255;
  }

  return {
    map: configureTexture(albedoC, THREE.SRGBColorSpace, 12, 1),
    normalMap: heightToNormalTexture(height, w, h, 3.0, 12, 1),
    roughnessMap: configureTexture(roughC, THREE.NoColorSpace, 12, 1),
    emissiveMap: configureTexture(emissiveC, THREE.SRGBColorSpace, 12, 1),
  };
}

function buildGasGiantTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const [canvas, ctx] = createCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const d = img.data;

  // Threshold-inspired pale ochre, ivory-cream, dusty bronze, and cool slate-blue atmospheric bands
  const bandPalette = [
    [164, 152, 134], // dusty polar ochre
    [198, 188, 168], // pale warm ivory
    [146, 154, 166], // high-altitude slate blue-gray
    [224, 210, 184], // luminous cream zone
    [176, 148, 114], // warm sandstone belt
    [212, 198, 174], // bright equatorial band
    [136, 148, 164], // cool atmospheric slate belt
    [194, 168, 132], // golden ochre zone
    [154, 134, 112], // deep umber shear belt
    [206, 196, 176], // southern cream belt
    [128, 140, 156], // southern polar slate
  ];

  const sampleBand = (t: number): [number, number, number] => {
    const clamped = Math.max(0, Math.min(0.9999, t));
    const scaled = clamped * (bandPalette.length - 1);
    const i0 = Math.floor(scaled);
    const i1 = Math.min(bandPalette.length - 1, i0 + 1);
    const f = scaled - i0;
    const sf = f * f * (3 - 2 * f);
    return [
      bandPalette[i0][0] + (bandPalette[i1][0] - bandPalette[i0][0]) * sf,
      bandPalette[i0][1] + (bandPalette[i1][1] - bandPalette[i0][1]) * sf,
      bandPalette[i0][2] + (bandPalette[i1][2] - bandPalette[i0][2]) * sf,
    ];
  };

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const jetShear = fbmPeriodic(u, v, 4, 10, 4, 131) - 0.5;
      const eddy = fbmPeriodic(u + jetShear * 0.14, v * 1.4, 8, 16, 4, 277) - 0.5;
      const fineStreaks = fbmPeriodic(u * 2.0 + eddy * 0.08, v, 16, 24, 3, 521) - 0.5;

      const warpedV = v + jetShear * 0.065 + eddy * 0.032 + Math.sin(v * 28.0) * 0.008;
      let [r, g, b] = sampleBand(warpedV);

      // Add a majestic pale-ochre anticyclonic oval storm in mid-southern latitude
      let du = u - 0.42;
      if (du > 0.5) du -= 1.0;
      if (du < -0.5) du += 1.0;
      const dv = (v - 0.61) * 2.25;
      const stormDist = Math.sqrt(du * du * 24.0 + dv * dv * 24.0);
      if (stormDist < 1.0) {
        const swirl = (1.0 - stormDist) * (1.0 - stormDist);
        const ring = Math.sin(stormDist * 10.0) * 0.12;
        r = r * (1 - swirl * 0.6) + (234 + ring * 25) * (swirl * 0.6);
        g = g * (1 - swirl * 0.6) + (196 + ring * 22) * (swirl * 0.6);
        b = b * (1 - swirl * 0.6) + (152 + ring * 18) * (swirl * 0.6);
      }

      // Subtle polar darkening & cloud micro-contrast
      const poleFade = 1.0 - Math.pow(Math.abs(v * 2.0 - 1.0), 3.4) * 0.28;
      const contrast = 1.0 + fineStreaks * 0.18;

      const idx = (y * w + x) * 4;
      d[idx] = Math.min(255, Math.max(0, Math.round(r * contrast * poleFade)));
      d[idx + 1] = Math.min(255, Math.max(0, Math.round(g * contrast * poleFade)));
      d[idx + 2] = Math.min(255, Math.max(0, Math.round(b * contrast * poleFade)));
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return configureTexture(
    canvas,
    THREE.SRGBColorSpace,
    1,
    1,
    THREE.RepeatWrapping,
    THREE.ClampToEdgeWrapping,
  );
}

function buildGasGiantRingsTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 16;
  const [canvas, ctx] = createCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const d = img.data;

  for (let x = 0; x < w; x++) {
    const t = x / (w - 1); // 0 = inner edge, 1 = outer edge
    // Soft fade at inner & outer margins
    const edgeFade =
      Math.min(1, Math.max(0, (t - 0.02) / 0.07)) * Math.min(1, Math.max(0, (0.98 - t) / 0.08));

    // Iconic multi-band density structure with Cassini & Encke gaps
    let density = 0.24 + 0.55 * Math.sin(t * Math.PI);
    density *= 0.68 + 0.32 * Math.sin(t * 72.0 + Math.sin(t * 19.0) * 1.4);
    density *= 0.78 + 0.22 * Math.cos(t * 185.0);

    // Inner C-ring translucent dust
    if (t < 0.2) density *= 0.35 + (t / 0.2) * 0.45;
    // Cassini Division gap
    if (t > 0.57 && t < 0.64) density *= 0.07;
    // Narrow Encke Division
    if (t > 0.84 && t < 0.865) density *= 0.14;

    const alpha = Math.max(0, Math.min(1, density * edgeFade * 0.88));
    // Warm sunlit ivory-ochre blended with cool icy slate ringlets
    const coolMix = 0.5 + 0.5 * Math.sin(t * 27.0);
    const r = Math.round(212 - coolMix * 26);
    const g = Math.round(206 - coolMix * 12);
    const b = Math.round(192 + coolMix * 24);

    for (let y = 0; y < h; y++) {
      const idx = (y * w + x) * 4;
      d[idx] = r;
      d[idx + 1] = g;
      d[idx + 2] = b;
      d[idx + 3] = Math.round(alpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  return configureTexture(
    canvas,
    THREE.SRGBColorSpace,
    1,
    1,
    THREE.ClampToEdgeWrapping,
    THREE.ClampToEdgeWrapping,
  );
}

function buildFlareSprite(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.14, 'rgba(220, 242, 255, 0.86)');
  grad.addColorStop(0.38, 'rgba(104, 198, 255, 0.32)');
  grad.addColorStop(0.7, 'rgba(54, 128, 220, 0.08)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return configureTexture(
    canvas,
    THREE.SRGBColorSpace,
    1,
    1,
    THREE.ClampToEdgeWrapping,
    THREE.ClampToEdgeWrapping,
  );
}

export function createSceneTextures(): SceneTextures {
  const forerunnerArmor = buildForerunnerArmor();
  const alpineRock = buildAlpineRock();
  const ringOuterHull = buildRingOuterHull();
  const gasGiantMap = buildGasGiantTexture();
  const gasGiantRingsMap = buildGasGiantRingsTexture();
  const flareSprite = buildFlareSprite();

  const dispose = () => {
    const sets = [forerunnerArmor, alpineRock, ringOuterHull];
    for (const set of sets) {
      set.map.dispose();
      set.normalMap.dispose();
      set.roughnessMap.dispose();
      set.emissiveMap?.dispose();
    }
    gasGiantMap.dispose();
    gasGiantRingsMap.dispose();
    flareSprite.dispose();
  };

  return {
    forerunnerArmor,
    alpineRock,
    ringOuterHull,
    gasGiantMap,
    gasGiantRingsMap,
    flareSprite,
    dispose,
  };
}
