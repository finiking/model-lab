import * as THREE from 'three';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

export interface PalaceTextureLibrary {
  goldRoof: PBRTextureSet;
  jadeRoof: PBRTextureSet;
  whiteJade: PBRTextureSet;
  jadePaving: PBRTextureSet;
  vermilionWood: PBRTextureSet;
  architravePaint: PBRTextureSet;
  latticeWindow: PBRTextureSet;
  karstRock: PBRTextureSet;
  armillaryBronze: PBRTextureSet;
  plaqueMainHall: THREE.CanvasTexture;
  plaqueSouthGate: THREE.CanvasTexture;
  lanternSilk: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  cloudPuff: THREE.CanvasTexture;
}

function makeSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  wrapS: THREE.Wrapping = THREE.RepeatWrapping,
  wrapT: THREE.Wrapping = THREE.RepeatWrapping
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a tangent-space normal map from a grayscale height canvas using Sobel gradients.
 */
function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.6): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const outCtx = out.getContext('2d')!;
  const dstImg = outCtx.createImageData(w, h);
  const dst = dstImg.data;

  const sample = (x: number, y: number): number => {
    const xx = ((x % w) + w) % w;
    const yy = ((y % h) + h) % h;
    return src[(yy * w + xx) * 4] / 255;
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
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(dstImg, 0, 0);
  return out;
}

function createGlazedRoofSet(variant: 'gold' | 'jade'): PBRTextureSet {
  const size = 512;
  const colorC = document.createElement('canvas');
  const heightC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  colorC.width = heightC.width = roughC.width = size;
  colorC.height = heightC.height = roughC.height = size;

  const cCtx = colorC.getContext('2d')!;
  const hCtx = heightC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;
  const rand = makeSeededRandom(variant === 'gold' ? 1042 : 2088);

  const cols = 16;
  const rows = 12;
  const colW = size / cols;
  const rowH = size / rows;

  // Base fill
  cCtx.fillStyle = variant === 'gold' ? '#b87f1e' : '#1b5350';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#383838';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#505050';
  rCtx.fillRect(0, 0, size, size);

  for (let row = 0; row < rows; row++) {
    const y0 = row * rowH;
    for (let col = 0; col < cols; col++) {
      const x0 = col * colW;
      const toneShift = (rand() - 0.5) * 18;

      // Pan valley + semicylindrical barrel tile (筒瓦)
      const gradC = cCtx.createLinearGradient(x0, y0, x0 + colW, y0);
      if (variant === 'gold') {
        const g1 = Math.max(80, Math.min(255, Math.round(142 + toneShift)));
        const g2 = Math.max(120, Math.min(255, Math.round(218 + toneShift)));
        const g3 = Math.max(90, Math.min(255, Math.round(168 + toneShift)));
        gradC.addColorStop(0.0, `rgb(${Math.round(g1 * 0.68)}, ${Math.round(g1 * 0.5)}, 28)`);
        gradC.addColorStop(0.22, `rgb(${Math.round(g3)}, ${Math.round(g3 * 0.72)}, 38)`);
        gradC.addColorStop(0.5, `rgb(${Math.min(255, g2 + 26)}, ${Math.round(g2 * 0.84)}, 72)`);
        gradC.addColorStop(0.78, `rgb(${Math.round(g3)}, ${Math.round(g3 * 0.7)}, 34)`);
        gradC.addColorStop(1.0, `rgb(${Math.round(g1 * 0.58)}, ${Math.round(g1 * 0.44)}, 24)`);
      } else {
        const j1 = Math.max(20, Math.min(220, Math.round(48 + toneShift * 0.6)));
        const j2 = Math.max(40, Math.min(240, Math.round(128 + toneShift * 0.8)));
        gradC.addColorStop(0.0, `rgb(18, ${j1}, ${j1 + 10})`);
        gradC.addColorStop(0.25, `rgb(32, ${Math.round(j2 * 0.82)}, ${Math.round(j2 * 0.82)})`);
        gradC.addColorStop(0.5, `rgb(78, ${Math.min(240, j2 + 34)}, ${Math.min(235, j2 + 26)})`);
        gradC.addColorStop(0.78, `rgb(30, ${Math.round(j2 * 0.78)}, ${Math.round(j2 * 0.78)})`);
        gradC.addColorStop(1.0, `rgb(16, ${j1}, ${j1 + 8})`);
      }
      cCtx.fillStyle = gradC;
      cCtx.fillRect(x0, y0, colW + 0.5, rowH + 0.5);

      // Horizontal overlap shadow at tile joint
      const jointGrad = cCtx.createLinearGradient(0, y0, 0, y0 + rowH);
      jointGrad.addColorStop(0.0, 'rgba(20, 12, 6, 0.42)');
      jointGrad.addColorStop(0.14, 'rgba(20, 12, 6, 0.0)');
      jointGrad.addColorStop(0.82, 'rgba(255, 240, 190, 0.08)');
      jointGrad.addColorStop(1.0, 'rgba(255, 232, 160, 0.2)');
      cCtx.fillStyle = jointGrad;
      cCtx.fillRect(x0, y0, colW, rowH);

      // Subtle jade-celadon kiln shimmer in gold valley crevices
      if (variant === 'gold' && rand() > 0.65) {
        cCtx.fillStyle = 'rgba(60, 140, 128, 0.08)';
        cCtx.fillRect(x0, y0, colW * 0.2, rowH);
      }

      // Height map for curved barrel ribs + bamboo overlap step
      const hGrad = hCtx.createLinearGradient(x0, y0, x0 + colW, y0);
      hGrad.addColorStop(0.0, '#2a2a2a');
      hGrad.addColorStop(0.22, '#808080');
      hGrad.addColorStop(0.5, '#f2f2f2');
      hGrad.addColorStop(0.78, '#808080');
      hGrad.addColorStop(1.0, '#2a2a2a');
      hCtx.fillStyle = hGrad;
      hCtx.fillRect(x0, y0, colW + 0.5, rowH + 0.5);

      const hStep = hCtx.createLinearGradient(0, y0, 0, y0 + rowH);
      hStep.addColorStop(0.0, 'rgba(0,0,0,0.45)');
      hStep.addColorStop(0.12, 'rgba(0,0,0,0.0)');
      hStep.addColorStop(0.92, 'rgba(255,255,255,0.16)');
      hStep.addColorStop(1.0, 'rgba(0,0,0,0.35)');
      hCtx.fillStyle = hStep;
      hCtx.fillRect(x0, y0, colW, rowH);

      // Roughness map (glossy glazed ridges, slightly rougher valleys)
      const rGrad = rCtx.createLinearGradient(x0, y0, x0 + colW, y0);
      const rBase = Math.round(52 + rand() * 22);
      rGrad.addColorStop(0.0, `rgb(${rBase + 48},${rBase + 48},${rBase + 48})`);
      rGrad.addColorStop(0.5, `rgb(${rBase},${rBase},${rBase})`);
      rGrad.addColorStop(1.0, `rgb(${rBase + 48},${rBase + 48},${rBase + 48})`);
      rCtx.fillStyle = rGrad;
      rCtx.fillRect(x0, y0, colW + 0.5, rowH + 0.5);
    }
  }

  return {
    map: configureTexture(colorC, true),
    normalMap: configureTexture(heightToNormalCanvas(heightC, 3.2), false),
    roughnessMap: configureTexture(roughC, false),
  };
}

function createWhiteJadeSet(): PBRTextureSet {
  const size = 512;
  const colorC = document.createElement('canvas');
  const heightC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  colorC.width = heightC.width = roughC.width = size;
  colorC.height = heightC.height = roughC.height = size;

  const cCtx = colorC.getContext('2d')!;
  const hCtx = heightC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;
  const rand = makeSeededRandom(3109);

  // Warm white-jade stone base
  cCtx.fillStyle = '#efe8db';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#909090';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#787878';
  rCtx.fillRect(0, 0, size, size);

  // Subtle jade veining
  for (let i = 0; i < 60; i++) {
    const x0 = rand() * size;
    const y0 = rand() * size;
    cCtx.strokeStyle =
      i % 3 === 0 ? 'rgba(182, 174, 158, 0.22)' : 'rgba(218, 208, 188, 0.26)';
    cCtx.lineWidth = 1 + rand() * 3.5;
    cCtx.beginPath();
    cCtx.moveTo(x0, y0);
    cCtx.bezierCurveTo(
      x0 + (rand() - 0.5) * 140,
      y0 + (rand() - 0.5) * 140,
      x0 + (rand() - 0.5) * 180,
      y0 + (rand() - 0.5) * 180,
      x0 + (rand() - 0.5) * 220,
      y0 + (rand() - 0.5) * 220
    );
    cCtx.stroke();
  }

  // Carved Chinese cloud-scroll relief border bands (汉白玉如意云纹)
  const bands = [64, 192, 320, 448];
  for (const by of bands) {
    // Border grooves
    cCtx.strokeStyle = 'rgba(140, 128, 108, 0.36)';
    cCtx.lineWidth = 3;
    cCtx.strokeRect(0, by - 46, size, 92);

    hCtx.strokeStyle = '#3c3c3c';
    hCtx.lineWidth = 4;
    hCtx.strokeRect(0, by - 46, size, 92);

    // Repeating spiral cloud curls
    const motifs = 8;
    const step = size / motifs;
    for (let m = 0; m < motifs; m++) {
      const cx = (m + 0.5) * step;
      const drawScroll = (ctx: CanvasRenderingContext2D, stroke: string, lw: number) => {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx - 10, by, 14, Math.PI * 0.2, Math.PI * 1.8);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + 12, by + 2, 11, -Math.PI * 0.8, Math.PI * 0.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - 26, by + 16);
        ctx.quadraticCurveTo(cx, by - 22, cx + 26, by + 16);
        ctx.stroke();
      };
      drawScroll(cCtx, 'rgba(155, 142, 120, 0.34)', 3.2);
      drawScroll(hCtx, '#e2e2e2', 5.0);
      drawScroll(rCtx, '#585858', 4.5);
    }
  }

  // Fine stone speckle
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = rand() > 0.5 ? 'rgba(255,252,244,0.22)' : 'rgba(150,140,124,0.16)';
    cCtx.fillStyle = v;
    cCtx.fillRect(x, y, 2, 2);
  }

  return {
    map: configureTexture(colorC, true),
    normalMap: configureTexture(heightToNormalCanvas(heightC, 2.4), false),
    roughnessMap: configureTexture(roughC, false),
  };
}

function createJadePavingSet(): PBRTextureSet {
  const size = 512;
  const colorC = document.createElement('canvas');
  const heightC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  colorC.width = heightC.width = roughC.width = size;
  colorC.height = heightC.height = roughC.height = size;

  const cCtx = colorC.getContext('2d')!;
  const hCtx = heightC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;
  const rand = makeSeededRandom(4407);

  cCtx.fillStyle = '#c8beae';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#303030';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset;
      const y = r * rh;
      const v = Math.round(226 + (rand() - 0.5) * 18);
      cCtx.fillStyle = `rgb(${v}, ${v - 7}, ${v - 18})`;
      cCtx.fillRect(x + 2.5, y + 2.5, cw - 5, rh - 5);

      hCtx.fillStyle = `rgb(${180 + Math.round(rand() * 25)}, ${180 + Math.round(rand() * 25)}, ${180 + Math.round(rand() * 25)})`;
      hCtx.fillRect(x + 3, y + 3, cw - 6, rh - 6);

      const rg = Math.round(108 + rand() * 34);
      rCtx.fillStyle = `rgb(${rg},${rg},${rg})`;
      rCtx.fillRect(x + 3, y + 3, cw - 6, rh - 6);
    }
  }

  return {
    map: configureTexture(colorC, true, 4, 4),
    normalMap: configureTexture(heightToNormalCanvas(heightC, 2.2), false, 4, 4),
    roughnessMap: configureTexture(roughC, false, 4, 4),
  };
}

function createVermilionWoodSet(): PBRTextureSet {
  const size = 512;
  const colorC = document.createElement('canvas');
  const heightC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  colorC.width = heightC.width = roughC.width = size;
  colorC.height = heightC.height = roughC.height = size;

  const cCtx = colorC.getContext('2d')!;
  const hCtx = heightC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;
  const rand = makeSeededRandom(5513);

  cCtx.fillStyle = '#8b1f19';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#5a5a5a';
  rCtx.fillRect(0, 0, size, size);

  // Fine vertical lacquered wood grain
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const w = 0.8 + rand() * 2.4;
    const shade = rand() > 0.5 ? 'rgba(176, 46, 32, 0.22)' : 'rgba(64, 12, 10, 0.24)';
    cCtx.fillStyle = shade;
    cCtx.fillRect(x, 0, w, size);

    const hv = Math.round(112 + rand() * 32);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(x, 0, w, size);

    const rv = Math.round(72 + rand() * 34);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, 0, w, size);
  }

  // Gold leaf collar trim at top & bottom edges
  const drawCollar = (y: number, h: number) => {
    const grad = cCtx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, '#c8922c');
    grad.addColorStop(0.5, '#f4ca64');
    grad.addColorStop(1, '#a6721c');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, y, size, h);

    hCtx.fillStyle = '#dcdcdc';
    hCtx.fillRect(0, y, size, h);
    rCtx.fillStyle = '#383838';
    rCtx.fillRect(0, y, size, h);
  };
  drawCollar(0, 26);
  drawCollar(size - 24, 24);

  return {
    map: configureTexture(colorC, true),
    normalMap: configureTexture(heightToNormalCanvas(heightC, 1.5), false),
    roughnessMap: configureTexture(roughC, false),
  };
}

function createArchitravePaintSet(): PBRTextureSet {
  const size = 512;
  const colorC = document.createElement('canvas');
  const heightC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  colorC.width = heightC.width = roughC.width = size;
  colorC.height = heightC.height = roughC.height = size;

  const cCtx = colorC.getContext('2d')!;
  const hCtx = heightC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;

  // Traditional imperial Hexi blue-celadon architrave painting (金龙和玺彩画)
  cCtx.fillStyle = '#153b4a';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#787878';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#888888';
  rCtx.fillRect(0, 0, size, size);

  // Horizontal blue / malachite / gold bands
  cCtx.fillStyle = '#1c5956';
  cCtx.fillRect(0, 96, size, 320);
  cCtx.fillStyle = '#142f48';
  cCtx.fillRect(0, 152, size, 208);

  // Gold filigree trim lines
  const lines = [24, 88, 148, 364, 424, 488];
  for (const ly of lines) {
    cCtx.fillStyle = '#e8b64a';
    cCtx.fillRect(0, ly - 5, size, 10);
    hCtx.fillStyle = '#e0e0e0';
    hCtx.fillRect(0, ly - 5, size, 10);
    rCtx.fillStyle = '#404040';
    rCtx.fillRect(0, ly - 5, size, 10);
  }

  // Golden cloud & dragon-scroll medallions
  for (let i = 0; i < 4; i++) {
    const cx = (i + 0.5) * (size / 4);
    const cy = size * 0.5;
    cCtx.strokeStyle = '#f2c866';
    cCtx.lineWidth = 4;
    cCtx.beginPath();
    cCtx.arc(cx, cy, 44, 0, Math.PI * 2);
    cCtx.stroke();
    cCtx.beginPath();
    cCtx.arc(cx, cy, 26, 0, Math.PI * 2);
    cCtx.stroke();

    // Inner lotus cross
    for (let a = 0; a < 8; a++) {
      const ang = (a * Math.PI) / 4;
      cCtx.beginPath();
      cCtx.moveTo(cx + Math.cos(ang) * 14, cy + Math.sin(ang) * 14);
      cCtx.lineTo(cx + Math.cos(ang) * 42, cy + Math.sin(ang) * 42);
      cCtx.stroke();
    }

    hCtx.strokeStyle = '#f0f0f0';
    hCtx.lineWidth = 5;
    hCtx.beginPath();
    hCtx.arc(cx, cy, 44, 0, Math.PI * 2);
    hCtx.stroke();
  }

  return {
    map: configureTexture(colorC, true),
    normalMap: configureTexture(heightToNormalCanvas(heightC, 2.0), false),
    roughnessMap: configureTexture(roughC, false),
  };
}

function createLatticeWindowSet(): PBRTextureSet {
  const size = 512;
  const colorC = document.createElement('canvas');
  const heightC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  const emisC = document.createElement('canvas');
  colorC.width = heightC.width = roughC.width = emisC.width = size;
  colorC.height = heightC.height = roughC.height = emisC.height = size;

  const cCtx = colorC.getContext('2d')!;
  const hCtx = heightC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;
  const eCtx = emisC.getContext('2d')!;

  // Warm illuminated Xuan paper gradient (brighter in center, soft candle warmth)
  const paperGrad = cCtx.createRadialGradient(size * 0.5, size * 0.45, 24, size * 0.5, size * 0.5, size * 0.65);
  paperGrad.addColorStop(0, '#fff2c8');
  paperGrad.addColorStop(0.55, '#f2b862');
  paperGrad.addColorStop(1, '#c9762e');
  cCtx.fillStyle = paperGrad;
  cCtx.fillRect(0, 0, size, size);

  const emisGrad = eCtx.createRadialGradient(size * 0.5, size * 0.45, 20, size * 0.5, size * 0.5, size * 0.68);
  emisGrad.addColorStop(0, '#ffdf9e');
  emisGrad.addColorStop(0.6, '#e59a42');
  emisGrad.addColorStop(1, '#8c4412');
  eCtx.fillStyle = emisGrad;
  eCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#404040';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#b0b0b0';
  rCtx.fillRect(0, 0, size, size);

  // Lower solid vermilion wood wainscot panel (裙板)
  const skirtY = size * 0.7;
  cCtx.fillStyle = '#6f1814';
  cCtx.fillRect(0, skirtY, size, size - skirtY);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, skirtY, size, size - skirtY);
  hCtx.fillStyle = '#b4b4b4';
  hCtx.fillRect(0, skirtY, size, size - skirtY);
  rCtx.fillStyle = '#666666';
  rCtx.fillRect(0, skirtY, size, size - skirtY);

  // Gold carved frame inside lower skirt
  cCtx.strokeStyle = '#d9a43f';
  cCtx.lineWidth = 4;
  cCtx.strokeRect(24, skirtY + 20, size - 48, size - skirtY - 40);

  // Intricate dark-vermilion palace latticework (菱花格扇)
  const drawLattice = (ctx: CanvasRenderingContext2D, color: string, thick: number, thin: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = thick;
    ctx.strokeRect(8, 8, size - 16, size - 16);
    ctx.strokeRect(8, 8, size - 16, skirtY - 8);

    // Vertical door stiles (4 panels)
    const panels = 4;
    const pw = size / panels;
    for (let i = 1; i < panels; i++) {
      ctx.beginPath();
      ctx.moveTo(i * pw, 0);
      ctx.lineTo(i * pw, size);
      ctx.stroke();
    }

    // Horizontal & diagonal diamond mullions inside each window panel
    ctx.lineWidth = thin;
    const cellsY = 6;
    const ch = skirtY / cellsY;
    for (let p = 0; p < panels; p++) {
      const px = p * pw;
      for (let r = 0; r < cellsY; r++) {
        const py = r * ch;
        ctx.strokeRect(px + 8, py + 6, pw - 16, ch - 12);
        // Inner diamond motif
        ctx.beginPath();
        ctx.moveTo(px + pw * 0.5, py + 6);
        ctx.lineTo(px + pw - 10, py + ch * 0.5);
        ctx.lineTo(px + pw * 0.5, py + ch - 6);
        ctx.lineTo(px + 10, py + ch * 0.5);
        ctx.closePath();
        ctx.stroke();
      }
    }
  };

  drawLattice(cCtx, '#561310', 14, 5);
  drawLattice(eCtx, '#000000', 16, 6);
  drawLattice(hCtx, '#eaeaea', 14, 5);
  drawLattice(rCtx, '#525252', 14, 5);

  return {
    map: configureTexture(colorC, true),
    normalMap: configureTexture(heightToNormalCanvas(heightC, 2.5), false),
    roughnessMap: configureTexture(roughC, false),
    emissiveMap: configureTexture(emisC, true),
  };
}

function createKarstRockSet(): PBRTextureSet {
  const size = 512;
  const colorC = document.createElement('canvas');
  const heightC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  colorC.width = heightC.width = roughC.width = size;
  colorC.height = heightC.height = roughC.height = size;

  const cCtx = colorC.getContext('2d')!;
  const hCtx = heightC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;
  const rand = makeSeededRandom(6721);

  // Dark ink-slate limestone base with subtle Song mineral-blue undertones
  cCtx.fillStyle = '#2d333b';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);

  // Vertical karst cliff strata & axe-cut (斧劈皴) ink-wash brush fractures
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 3 + rand() * 16;
    const h = 48 + rand() * 210;
    const tone = rand();

    if (tone < 0.35) {
      cCtx.fillStyle = `rgba(19, 23, 29, ${0.28 + rand() * 0.35})`;
      hCtx.fillStyle = `rgba(28, 28, 28, ${0.35 + rand() * 0.35})`;
    } else if (tone < 0.78) {
      cCtx.fillStyle = `rgba(68, 78, 88, ${0.22 + rand() * 0.28})`;
      hCtx.fillStyle = `rgba(205, 205, 205, ${0.25 + rand() * 0.35})`;
    } else {
      // Subtle mineral malachite-azure stone patina
      cCtx.fillStyle = `rgba(52, 86, 92, ${0.18 + rand() * 0.2})`;
      hCtx.fillStyle = `rgba(175, 175, 175, ${0.25 + rand() * 0.2})`;
    }

    cCtx.fillRect(x, y - size, w, h);
    cCtx.fillRect(x, y, w, h);
    hCtx.fillRect(x, y - size, w, h);
    hCtx.fillRect(x, y, w, h);
  }

  // Horizontal sedimentary fracture ledges
  for (let i = 0; i < 48; i++) {
    const y = rand() * size;
    const thick = 1.5 + rand() * 5;
    cCtx.fillStyle = 'rgba(14, 17, 22, 0.34)';
    cCtx.fillRect(0, y, size, thick);
    hCtx.fillStyle = 'rgba(20, 20, 20, 0.55)';
    hCtx.fillRect(0, y, size, thick);
    rCtx.fillStyle = 'rgba(235, 235, 235, 0.45)';
    rCtx.fillRect(0, y, size, thick);
  }

  return {
    map: configureTexture(colorC, true, 3, 2),
    normalMap: configureTexture(heightToNormalCanvas(heightC, 3.8), false, 3, 2),
    roughnessMap: configureTexture(roughC, false, 3, 2),
  };
}

function createArmillaryBronzeSet(): PBRTextureSet {
  const w = 1024;
  const h = 256;
  const colorC = document.createElement('canvas');
  const heightC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  const emisC = document.createElement('canvas');
  colorC.width = heightC.width = roughC.width = emisC.width = w;
  colorC.height = heightC.height = roughC.height = emisC.height = h;

  const cCtx = colorC.getContext('2d')!;
  const hCtx = heightC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;
  const eCtx = emisC.getContext('2d')!;
  const rand = makeSeededRandom(8848);

  // Ancient patinated dark gilded bronze base
  const bronzeGrad = cCtx.createLinearGradient(0, 0, 0, h);
  bronzeGrad.addColorStop(0.0, '#785822');
  bronzeGrad.addColorStop(0.14, '#3d2d18');
  bronzeGrad.addColorStop(0.5, '#2b2013');
  bronzeGrad.addColorStop(0.86, '#3d2d18');
  bronzeGrad.addColorStop(1.0, '#785822');
  cCtx.fillStyle = bronzeGrad;
  cCtx.fillRect(0, 0, w, h);

  hCtx.fillStyle = '#787878';
  hCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#707070';
  rCtx.fillRect(0, 0, w, h);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  // Subtle bronze patina noise
  for (let i = 0; i < 600; i++) {
    cCtx.fillStyle = rand() > 0.5 ? 'rgba(180, 140, 64, 0.08)' : 'rgba(20, 14, 8, 0.14)';
    cCtx.fillRect(rand() * w, rand() * h, 4 + rand() * 20, 2 + rand() * 6);
  }

  // Raised golden upper & lower border rails
  const drawRail = (y: number, rh: number) => {
    cCtx.fillStyle = '#e8b64a';
    cCtx.fillRect(0, y, w, rh);
    hCtx.fillStyle = '#f0f0f0';
    hCtx.fillRect(0, y, w, rh);
    rCtx.fillStyle = '#363636';
    rCtx.fillRect(0, y, w, rh);
  };
  drawRail(8, 12);
  drawRail(30, 5);
  drawRail(h - 35, 5);
  drawRail(h - 20, 12);

  // Astronomical degree ticks along top & bottom edges
  const ticks = 112;
  for (let i = 0; i < ticks; i++) {
    const tx = (i / ticks) * w;
    const major = i % 4 === 0;
    const len = major ? 26 : 13;
    const lw = major ? 3 : 1.5;

    cCtx.fillStyle = major ? '#ffda78' : '#c9973b';
    cCtx.fillRect(tx, 36, lw, len);
    cCtx.fillRect(tx, h - 36 - len, lw, len);

    hCtx.fillStyle = '#dcdcdc';
    hCtx.fillRect(tx, 36, lw, len);
    hCtx.fillRect(tx, h - 36 - len, lw, len);

    if (major) {
      eCtx.fillStyle = '#ffbe4d';
      eCtx.fillRect(tx, 36, lw, len);
      eCtx.fillRect(tx, h - 36 - len, lw, len);
    }
  }

  // 28 Lunar Mansion glyphs + connected constellation star maps (二十八宿星图)
  const mansions = ['角', '亢', '氐', '房', '心', '尾', '箕', '斗', '牛', '女', '虚', '危', '室', '壁'];
  const segW = w / mansions.length;

  cCtx.textAlign = 'center';
  cCtx.textBaseline = 'middle';
  eCtx.textAlign = 'center';
  eCtx.textBaseline = 'middle';
  hCtx.textAlign = 'center';
  hCtx.textBaseline = 'middle';

  const fontStr = '700 32px "Songti SC", "STSong", "Noto Serif CJK SC", serif';
  cCtx.font = fontStr;
  eCtx.font = fontStr;
  hCtx.font = fontStr;

  for (let i = 0; i < mansions.length; i++) {
    const sx = i * segW;
    const cx = sx + segW * 0.28;
    const cy = h * 0.5;

    // Divider fret
    cCtx.strokeStyle = '#c49235';
    cCtx.lineWidth = 2;
    cCtx.beginPath();
    cCtx.moveTo(sx, 48);
    cCtx.lineTo(sx, h - 48);
    cCtx.stroke();

    // Glyph medallion circle
    cCtx.strokeStyle = '#f2c866';
    cCtx.lineWidth = 2.5;
    cCtx.beginPath();
    cCtx.arc(cx, cy, 24, 0, Math.PI * 2);
    cCtx.stroke();

    eCtx.strokeStyle = '#d98f2b';
    eCtx.lineWidth = 2;
    eCtx.beginPath();
    eCtx.arc(cx, cy, 24, 0, Math.PI * 2);
    eCtx.stroke();

    // Mansion character
    cCtx.fillStyle = '#ffe599';
    cCtx.fillText(mansions[i], cx, cy + 2);
    eCtx.fillStyle = '#ffcf66';
    eCtx.fillText(mansions[i], cx, cy + 2);
    hCtx.fillStyle = '#f4f4f4';
    hCtx.fillText(mansions[i], cx, cy + 2);

    // Constellation asterism dots & connecting lines
    const starCount = 4 + (i % 3);
    const pts: Array<[number, number]> = [];
    for (let s = 0; s < starCount; s++) {
      const px = sx + segW * (0.56 + (s / Math.max(1, starCount - 1)) * 0.36);
      const py = h * (0.34 + rand() * 0.32);
      pts.push([px, py]);
    }

    const drawStars = (ctx: CanvasRenderingContext2D, lineCol: string, dotCol: string) => {
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let s = 0; s < pts.length; s++) {
        if (s === 0) ctx.moveTo(pts[s][0], pts[s][1]);
        else ctx.lineTo(pts[s][0], pts[s][1]);
      }
      ctx.stroke();

      ctx.fillStyle = dotCol;
      for (const [px, py] of pts) {
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    drawStars(cCtx, 'rgba(244, 206, 114, 0.85)', '#fff2c2');
    drawStars(eCtx, 'rgba(255, 198, 88, 0.85)', '#fff0b8');
    drawStars(hCtx, '#cccccc', '#ffffff');
  }

  return {
    map: configureTexture(colorC, true, 6, 1),
    normalMap: configureTexture(heightToNormalCanvas(heightC, 2.4), false, 6, 1),
    roughnessMap: configureTexture(roughC, false, 6, 1),
    emissiveMap: configureTexture(emisC, true, 6, 1),
  };
}

function createImperialPlaqueTexture(text: string): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Deep imperial lapis-indigo lacquer background
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#10213d');
  bg.addColorStop(0.5, '#193259');
  bg.addColorStop(1, '#0d1a31');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Carved gilded double frame
  ctx.strokeStyle = '#e8b64a';
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, w - 24, h - 24);
  ctx.strokeStyle = '#fff0b8';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, w - 56, h - 56);

  // Corner cloud fretwork
  ctx.fillStyle = '#e8b64a';
  const corners = [
    [32, 32],
    [w - 48, 32],
    [32, h - 48],
    [w - 48, h - 48],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillRect(cx, cy, 16, 16);
  }

  // Calligraphic golden characters
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 84px "Songti SC", "STSong", "Noto Serif CJK SC", serif';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  const textGrad = ctx.createLinearGradient(0, 64, 0, 192);
  textGrad.addColorStop(0, '#fff4c8');
  textGrad.addColorStop(0.45, '#f2c154');
  textGrad.addColorStop(1, '#c88820');
  ctx.fillStyle = textGrad;
  ctx.fillText(text, w * 0.5, h * 0.53);

  return configureTexture(c, true, 1, 1, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping);
}

function createLanternSilkTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#b5281c');
  g.addColorStop(0.28, '#e85d26');
  g.addColorStop(0.55, '#ffbe55');
  g.addColorStop(0.82, '#e04f24');
  g.addColorStop(1, '#9e2017');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle vertical bamboo lantern ribs
  ctx.strokeStyle = 'rgba(92, 20, 12, 0.42)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const x = (i / 8) * 256;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  // Gold filigree trim
  ctx.fillStyle = '#f2c761';
  ctx.fillRect(0, 0, 256, 16);
  ctx.fillRect(0, 240, 256, 16);

  return configureTexture(c, true);
}

function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size * 0.5, size * 0.5, 2, size * 0.5, size * 0.5, size * 0.5);
  g.addColorStop(0.0, 'rgba(255, 248, 224, 1.0)');
  g.addColorStop(0.22, 'rgba(255, 214, 122, 0.72)');
  g.addColorStop(0.55, 'rgba(232, 160, 62, 0.22)');
  g.addColorStop(1.0, 'rgba(232, 160, 62, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return configureTexture(c, true, 1, 1, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping);
}

function createCloudPuffTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRandom(9091);

  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2 + rand() * 0.4;
    const dist = i < 4 ? rand() * 24 : 26 + rand() * 48;
    const cx = size * 0.5 + Math.cos(angle) * dist * 1.15;
    const cy = size * 0.52 + Math.sin(angle) * dist * 0.65;
    const rad = 42 + rand() * 44;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
    g.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  return configureTexture(c, true, 1, 1, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping);
}

export function createPalaceTextures(): PalaceTextureLibrary {
  return {
    goldRoof: createGlazedRoofSet('gold'),
    jadeRoof: createGlazedRoofSet('jade'),
    whiteJade: createWhiteJadeSet(),
    jadePaving: createJadePavingSet(),
    vermilionWood: createVermilionWoodSet(),
    architravePaint: createArchitravePaintSet(),
    latticeWindow: createLatticeWindowSet(),
    karstRock: createKarstRockSet(),
    armillaryBronze: createArmillaryBronzeSet(),
    plaqueMainHall: createImperialPlaqueTexture('凌霄宝殿'),
    plaqueSouthGate: createImperialPlaqueTexture('南天门'),
    lanternSilk: createLanternSilkTexture(),
    softGlow: createSoftGlowTexture(),
    cloudPuff: createCloudPuffTexture(),
  };
}
