import * as THREE from 'three';
import { ProceduralTextureSet } from './types';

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

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Failed to create 2D context');
  return [c, ctx];
}

function buildNormalFromHeight(heightCanvas: HTMLCanvasElement, strength = 2.6): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [outCanvas, outCtx] = makeCanvas(w, h);
  const out = outCtx.createImageData(w, h);
  const dst = out.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const u = sample(x, y - 1);
      const d = sample(x, y + 1);
      const dx = (l - r) * strength;
      const dy = (u - d) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(out, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  clamp = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function generateRockTextures(): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
} {
  const size = 512;
  const rand = mulberry32(4109);
  const [cColor, ctxColor] = makeCanvas(size, size);
  const [cHeight, ctxHeight] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  // Neutral luminous stone base so Song mineral blue-green/ochre vertex painting sings
  ctxColor.fillStyle = '#aebbb7';
  ctxColor.fillRect(0, 0, size, size);
  ctxHeight.fillStyle = '#808080';
  ctxHeight.fillRect(0, 0, size, size);
  ctxRough.fillStyle = '#c4c4c4';
  ctxRough.fillRect(0, 0, size, size);

  // Diagonal axe-cut karst facets (斧劈皴) & irregular mineral rock mottling
  for (let i = 0; i < 360; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 18 + rand() * 58;
    const h = 14 + rand() * 42;
    const shade = Math.floor(135 + rand() * 80);
    const cool = Math.floor(shade * (0.96 + rand() * 0.1));
    ctxColor.save();
    ctxColor.translate(x, y);
    ctxColor.rotate((rand() - 0.5) * 0.45);
    ctxColor.fillStyle = `rgba(${shade}, ${cool}, ${Math.min(255, cool + 8)}, ${0.11 + rand() * 0.14})`;
    ctxColor.fillRect(-w * 0.5, -h * 0.5, w, h);
    ctxColor.restore();

    const hv = Math.floor(78 + rand() * 115);
    ctxHeight.save();
    ctxHeight.translate(x, y);
    ctxHeight.rotate((rand() - 0.5) * 0.45);
    ctxHeight.fillStyle = `rgba(${hv}, ${hv}, ${hv}, 0.2)`;
    ctxHeight.fillRect(-w * 0.5, -h * 0.5, w, h);
    ctxHeight.restore();

    const rv = Math.floor(165 + rand() * 68);
    ctxRough.fillStyle = `rgba(${rv}, ${rv}, ${rv}, 0.2)`;
    ctxRough.fillRect(x, y, w, h);
  }

  // Stratified horizontal limestone bedding planes & mineral crevices
  for (let i = 0; i < 82; i++) {
    const y0 = rand() * size;
    ctxColor.strokeStyle = rand() > 0.38 ? 'rgba(32, 46, 52, 0.24)' : 'rgba(224, 232, 222, 0.2)';
    ctxColor.lineWidth = 1.2 + rand() * 2.2;
    ctxColor.beginPath();
    ctxHeight.strokeStyle = rand() > 0.38 ? 'rgba(32, 32, 32, 0.4)' : 'rgba(228, 228, 228, 0.28)';
    ctxHeight.lineWidth = ctxColor.lineWidth + 0.6;
    ctxHeight.beginPath();

    let cx = 0;
    let cy = y0;
    ctxColor.moveTo(cx, cy);
    ctxHeight.moveTo(cx, cy);
    while (cx < size) {
      cx += 20 + rand() * 32;
      cy += (rand() - 0.5) * 16;
      ctxColor.lineTo(cx, cy);
      ctxHeight.lineTo(cx, cy);
    }
    ctxColor.stroke();
    ctxHeight.stroke();
  }

  // Subtle fractured diagonal cliff cracks
  for (let i = 0; i < 36; i++) {
    const x0 = rand() * size;
    ctxColor.strokeStyle = 'rgba(24, 34, 40, 0.25)';
    ctxColor.lineWidth = 1 + rand() * 1.8;
    ctxColor.beginPath();
    ctxHeight.strokeStyle = 'rgba(20, 20, 20, 0.42)';
    ctxHeight.lineWidth = ctxColor.lineWidth + 0.8;
    ctxHeight.beginPath();
    let cx = x0;
    let cy = 0;
    ctxColor.moveTo(cx, cy);
    ctxHeight.moveTo(cx, cy);
    while (cy < size) {
      cy += 24 + rand() * 38;
      cx += (rand() - 0.35) * 18;
      ctxColor.lineTo(cx, cy);
      ctxHeight.lineTo(cx, cy);
    }
    ctxColor.stroke();
    ctxHeight.stroke();
  }

  const normal = buildNormalFromHeight(cHeight, 2.5);
  normal.repeat.set(3, 3);
  return {
    map: finalizeTexture(cColor, true, 3, 3),
    normal,
    rough: finalizeTexture(cRough, false, 3, 3),
  };
}

function generateRoofTextures(): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
} {
  const size = 512;
  const [cColor, ctxColor] = makeCanvas(size, size);
  const [cHeight, ctxHeight] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  const cols = 16;
  const rows = 16;
  const colW = size / cols;
  const rowH = size / rows;

  // Celadon-jade glazed tiles (青玉琉璃瓦) with imperial gold trim along eave bottom
  for (let c = 0; c < cols; c++) {
    const x = c * colW;
    const grad = ctxColor.createLinearGradient(x, 0, x + colW, 0);
    grad.addColorStop(0.0, '#183e42');
    grad.addColorStop(0.24, '#2d7673');
    grad.addColorStop(0.5, '#58b3a6');
    grad.addColorStop(0.76, '#2b6f6d');
    grad.addColorStop(1.0, '#143337');
    ctxColor.fillStyle = grad;
    ctxColor.fillRect(x, 0, colW + 0.5, size);

    const hGrad = ctxHeight.createLinearGradient(x, 0, x + colW, 0);
    hGrad.addColorStop(0.0, '#222222');
    hGrad.addColorStop(0.3, '#c8c8c8');
    hGrad.addColorStop(0.5, '#ffffff');
    hGrad.addColorStop(0.7, '#c8c8c8');
    hGrad.addColorStop(1.0, '#222222');
    ctxHeight.fillStyle = hGrad;
    ctxHeight.fillRect(x, 0, colW + 0.5, size);

    const rGrad = ctxRough.createLinearGradient(x, 0, x + colW, 0);
    rGrad.addColorStop(0.0, '#a8a8a8');
    rGrad.addColorStop(0.5, '#3b3b3b');
    rGrad.addColorStop(1.0, '#a8a8a8');
    ctxRough.fillStyle = rGrad;
    ctxRough.fillRect(x, 0, colW + 0.5, size);
  }

  // Horizontal tile overlap joints
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    ctxColor.fillStyle = 'rgba(10, 26, 28, 0.36)';
    ctxColor.fillRect(0, y, size, 3);
    ctxColor.fillStyle = 'rgba(195, 240, 228, 0.16)';
    ctxColor.fillRect(0, y + 3, size, 2);

    ctxHeight.fillStyle = 'rgba(20, 20, 20, 0.65)';
    ctxHeight.fillRect(0, y, size, 3);
  }

  // Imperial gilded drip-tiles (鎏金瓦当) along bottom eave band (v near 0 or 1)
  const goldBandH = rowH * 1.45;
  const gGrad = ctxColor.createLinearGradient(0, size - goldBandH, 0, size);
  gGrad.addColorStop(0, 'rgba(232, 184, 72, 0.0)');
  gGrad.addColorStop(0.28, '#d49d35');
  gGrad.addColorStop(0.68, '#f5d276');
  gGrad.addColorStop(1, '#b87f24');
  ctxColor.fillStyle = gGrad;
  ctxColor.fillRect(0, size - goldBandH, size, goldBandH);

  for (let c = 0; c < cols; c++) {
    const cx = (c + 0.5) * colW;
    const cy = size - goldBandH * 0.44;
    ctxColor.fillStyle = '#ffe294';
    ctxColor.beginPath();
    ctxColor.arc(cx, cy, colW * 0.34, 0, Math.PI * 2);
    ctxColor.fill();
    ctxColor.strokeStyle = '#996417';
    ctxColor.lineWidth = 2;
    ctxColor.stroke();

    ctxRough.fillStyle = '#2d2d2d';
    ctxRough.fillRect(c * colW, size - goldBandH, colW, goldBandH);
  }

  const normal = buildNormalFromHeight(cHeight, 3.0);
  normal.repeat.set(2, 1);
  return {
    map: finalizeTexture(cColor, true, 2, 1),
    normal,
    rough: finalizeTexture(cRough, false, 2, 1),
  };
}

function generateJadeTextures(): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
} {
  const size = 512;
  const rand = mulberry32(9201);
  const [cColor, ctxColor] = makeCanvas(size, size);
  const [cHeight, ctxHeight] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  ctxColor.fillStyle = '#ebe6d9';
  ctxColor.fillRect(0, 0, size, size);
  ctxHeight.fillStyle = '#989898';
  ctxHeight.fillRect(0, 0, size, size);
  ctxRough.fillStyle = '#7c7c7c';
  ctxRough.fillRect(0, 0, size, size);

  // Subtle warm-celadon white-jade marbling
  for (let i = 0; i < 120; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 20 + rand() * 65;
    const g = ctxColor.createRadialGradient(x, y, 2, x, y, rad);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(218, 224, 214, 0.22)' : 'rgba(255, 250, 238, 0.25)');
    g.addColorStop(1, 'rgba(235, 230, 217, 0)');
    ctxColor.fillStyle = g;
    ctxColor.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Carved stone ashlar courses & auspicious cloud relief panels
  const panelW = size / 4;
  const panelH = size / 4;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const px = c * panelW;
      const py = r * panelH;
      ctxColor.strokeStyle = 'rgba(135, 130, 118, 0.45)';
      ctxColor.lineWidth = 2;
      ctxColor.strokeRect(px + 2, py + 2, panelW - 4, panelH - 4);
      ctxColor.strokeStyle = 'rgba(178, 172, 156, 0.55)';
      ctxColor.strokeRect(px + 10, py + 10, panelW - 20, panelH - 20);

      ctxHeight.strokeStyle = '#404040';
      ctxHeight.lineWidth = 3;
      ctxHeight.strokeRect(px + 2, py + 2, panelW - 4, panelH - 4);
      ctxHeight.strokeStyle = '#c8c8c8';
      ctxHeight.lineWidth = 2;
      ctxHeight.strokeRect(px + 10, py + 10, panelW - 20, panelH - 20);

      // Cloud-scroll (祥云纹) motif inside each stone panel
      const cx = px + panelW * 0.5;
      const cy = py + panelH * 0.5;
      ctxColor.strokeStyle = 'rgba(155, 152, 138, 0.48)';
      ctxColor.lineWidth = 2.2;
      ctxColor.beginPath();
      ctxColor.arc(cx - 18, cy, 12, Math.PI * 0.4, Math.PI * 1.9);
      ctxColor.arc(cx, cy - 6, 15, Math.PI * 1.0, Math.PI * 2.1);
      ctxColor.arc(cx + 18, cy, 12, Math.PI * 1.1, Math.PI * 2.6);
      ctxColor.stroke();

      ctxHeight.strokeStyle = '#e2e2e2';
      ctxHeight.lineWidth = 3;
      ctxHeight.beginPath();
      ctxHeight.arc(cx - 18, cy, 12, Math.PI * 0.4, Math.PI * 1.9);
      ctxHeight.arc(cx, cy - 6, 15, Math.PI * 1.0, Math.PI * 2.1);
      ctxHeight.arc(cx + 18, cy, 12, Math.PI * 1.1, Math.PI * 2.6);
      ctxHeight.stroke();

      ctxRough.fillStyle = 'rgba(105, 105, 105, 0.35)';
      ctxRough.fillRect(px + 12, py + 12, panelW - 24, panelH - 24);
    }
  }

  const normal = buildNormalFromHeight(cHeight, 2.2);
  normal.repeat.set(2, 2);
  return {
    map: finalizeTexture(cColor, true, 2, 2),
    normal,
    rough: finalizeTexture(cRough, false, 2, 2),
  };
}

function generateWoodTextures(): { map: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const size = 256;
  const rand = mulberry32(731);
  const [cColor, ctxColor] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  ctxColor.fillStyle = '#8b241c';
  ctxColor.fillRect(0, 0, size, size);
  ctxRough.fillStyle = '#686868';
  ctxRough.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const w = 1 + rand() * 3.5;
    ctxColor.fillStyle = rand() > 0.5 ? 'rgba(60, 12, 10, 0.28)' : 'rgba(180, 62, 42, 0.2)';
    ctxColor.fillRect(x, 0, w, size);
    const rv = Math.floor(80 + rand() * 55);
    ctxRough.fillStyle = `rgba(${rv}, ${rv}, ${rv}, 0.35)`;
    ctxRough.fillRect(x, 0, w, size);
  }

  // Subtle imperial gold lacquer collar bands
  ctxColor.fillStyle = 'rgba(226, 174, 68, 0.85)';
  ctxColor.fillRect(0, 14, size, 8);
  ctxColor.fillRect(0, size - 22, size, 8);

  return {
    map: finalizeTexture(cColor, true, 1, 1),
    rough: finalizeTexture(cRough, false, 1, 1),
  };
}

function generateWindowTextures(): { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture } {
  const size = 256;
  const [cColor, ctxColor] = makeCanvas(size, size);
  const [cEmissive, ctxEmissive] = makeCanvas(size, size);

  // Warm backlit paper lantern amber gradient
  const grad = ctxEmissive.createRadialGradient(size * 0.5, size * 0.52, 12, size * 0.5, size * 0.5, size * 0.65);
  grad.addColorStop(0.0, '#fff2c2');
  grad.addColorStop(0.55, '#f6a83c');
  grad.addColorStop(1.0, '#a64f16');
  ctxEmissive.fillStyle = grad;
  ctxEmissive.fillRect(0, 0, size, size);

  ctxColor.fillStyle = grad;
  ctxColor.fillRect(0, 0, size, size);

  // Dark sandalwood classical Chinese fretwork lattice (回字纹 / 步步锦)
  const drawLattice = (ctx: CanvasRenderingContext2D, color: string) => {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    // Outer frame
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, size - 14, size - 14);
    // Vertical & horizontal mullions
    ctx.lineWidth = 7;
    const steps = 4;
    const cell = (size - 28) / steps;
    for (let i = 1; i < steps; i++) {
      const p = 14 + i * cell;
      ctx.beginPath();
      ctx.moveTo(p, 14);
      ctx.lineTo(p, size - 14);
      ctx.moveTo(14, p);
      ctx.lineTo(size - 14, p);
      ctx.stroke();
    }
    // Inner decorative corner squares inside each bay
    ctx.lineWidth = 4;
    for (let r = 0; r < steps; r++) {
      for (let c = 0; c < steps; c++) {
        const x = 14 + c * cell + 9;
        const y = 14 + r * cell + 9;
        ctx.strokeRect(x, y, cell - 18, cell - 18);
      }
    }
    // Central medallion diamond
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.24);
    ctx.lineTo(size * 0.76, size * 0.5);
    ctx.lineTo(size * 0.5, size * 0.76);
    ctx.lineTo(size * 0.24, size * 0.5);
    ctx.closePath();
    ctx.stroke();
  };

  drawLattice(ctxColor, '#361510');
  drawLattice(ctxEmissive, '#080402');

  return {
    map: finalizeTexture(cColor, true, 1, 1, true),
    emissive: finalizeTexture(cEmissive, true, 1, 1, true),
  };
}

function generateBronzeTextures(): { map: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const size = 256;
  const rand = mulberry32(5512);
  const [cColor, ctxColor] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  ctxColor.fillStyle = '#473c2e';
  ctxColor.fillRect(0, 0, size, size);
  ctxRough.fillStyle = '#757575';
  ctxRough.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 4 + rand() * 18;
    // Aged bronze & verdigris jade patina
    ctxColor.fillStyle =
      rand() > 0.65 ? 'rgba(68, 128, 114, 0.26)' : rand() > 0.35 ? 'rgba(128, 98, 56, 0.24)' : 'rgba(34, 28, 22, 0.32)';
    ctxColor.beginPath();
    ctxColor.arc(x, y, r, 0, Math.PI * 2);
    ctxColor.fill();

    const rv = Math.floor(65 + rand() * 110);
    ctxRough.fillStyle = `rgba(${rv}, ${rv}, ${rv}, 0.35)`;
    ctxRough.beginPath();
    ctxRough.arc(x, y, r, 0, Math.PI * 2);
    ctxRough.fill();
  }

  return {
    map: finalizeTexture(cColor, true, 2, 2),
    rough: finalizeTexture(cRough, false, 2, 2),
  };
}

function generateBaguaRingTexture(): THREE.CanvasTexture {
  const size = 1024;
  const [canvas, ctx] = makeCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  // Subtle luminous circular wash band
  const ringWash = ctx.createRadialGradient(cx, cy, size * 0.28, cx, cy, size * 0.49);
  ringWash.addColorStop(0.0, 'rgba(88, 223, 202, 0.0)');
  ringWash.addColorStop(0.25, 'rgba(88, 223, 202, 0.16)');
  ringWash.addColorStop(0.62, 'rgba(242, 193, 85, 0.24)');
  ringWash.addColorStop(0.92, 'rgba(242, 193, 85, 0.08)');
  ringWash.addColorStop(1.0, 'rgba(242, 193, 85, 0.0)');
  ctx.fillStyle = ringWash;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  ctx.fill();

  // Concentric gilded compass rings
  const drawCircle = (radius: number, width: number, color: string, dash: number[] = []) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  drawCircle(size * 0.472, 7, '#f8d57e');
  drawCircle(size * 0.456, 2.5, 'rgba(130, 245, 225, 0.9)');
  drawCircle(size * 0.44, 3, '#e8b64a', [10, 8]);
  drawCircle(size * 0.352, 5, '#f2c55c');
  drawCircle(size * 0.335, 2.5, 'rgba(115, 240, 220, 0.85)');
  drawCircle(size * 0.285, 4, '#e6b248');

  // 8-fold radial compass spokes & octagonal Bagua frame
  ctx.save();
  ctx.strokeStyle = 'rgba(248, 212, 126, 0.78)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * size * 0.285, cy + Math.sin(a) * size * 0.285);
    ctx.lineTo(cx + Math.cos(a) * size * 0.472, cy + Math.sin(a) * size * 0.472);
    ctx.stroke();
  }
  ctx.restore();

  // Authentic Bagua 8 Trigrams (先天八卦 binary yin/yang bar lines, 1 = solid yang, 0 = broken yin)
  const trigrams: [number, number, number][] = [
    [1, 1, 1], // Qian
    [1, 1, 0], // Dui
    [1, 0, 1], // Li
    [1, 0, 0], // Zhen
    [0, 1, 1], // Xun
    [0, 1, 0], // Kan
    [0, 0, 1], // Gen
    [0, 0, 0], // Kun
  ];

  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const bars = trigrams[i];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Draw 3 crisp concentric trigram bars at r = 0.375..0.418
    const barW = 92;
    const barH = 11;
    const gap = 16;
    const baseR = -size * 0.396;
    ctx.fillStyle = '#fff0bc';
    ctx.shadowColor = 'rgba(255, 212, 112, 0.85)';
    ctx.shadowBlur = 10;

    for (let b = 0; b < 3; b++) {
      const y = baseR + (b - 1) * 20;
      if (bars[b] === 1) {
        ctx.fillRect(-barW * 0.5, y - barH * 0.5, barW, barH);
      } else {
        const half = (barW - gap) * 0.5;
        ctx.fillRect(-barW * 0.5, y - barH * 0.5, half, barH);
        ctx.fillRect(gap * 0.5, y - barH * 0.5, half, barH);
      }
    }

    // Sword-star diamond node outside each trigram
    ctx.fillStyle = '#9cfdf0';
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.466);
    ctx.lineTo(7, -size * 0.456);
    ctx.lineTo(0, -size * 0.446);
    ctx.lineTo(-7, -size * 0.456);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  // 24 Celestial tick runes along inner ring
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI * 2) / 24;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.strokeStyle = i % 3 === 0 ? '#ffe59c' : 'rgba(130, 245, 228, 0.85)';
    ctx.lineWidth = i % 3 === 0 ? 4 : 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.332);
    ctx.lineTo(0, -size * 0.292);
    ctx.stroke();
    ctx.restore();
  }

  return finalizeTexture(canvas, true, 1, 1, true);
}

function generateBaguaInnerTexture(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  ctx.clearRect(0, 0, size, size);

  // Soft celestial core aura
  const core = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.48);
  core.addColorStop(0.0, 'rgba(255, 246, 206, 0.55)');
  core.addColorStop(0.32, 'rgba(105, 240, 222, 0.3)');
  core.addColorStop(0.75, 'rgba(242, 193, 85, 0.16)');
  core.addColorStop(1.0, 'rgba(242, 193, 85, 0.0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Concentric delicate rings & 12-point lotus sword mandala
  ctx.strokeStyle = '#ffdf8d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.43, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#7bf5e4';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.32, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.strokeStyle = i % 2 === 0 ? '#ffe599' : '#7ef8e8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.16);
    ctx.quadraticCurveTo(18, -size * 0.28, 0, -size * 0.42);
    ctx.quadraticCurveTo(-18, -size * 0.28, 0, -size * 0.16);
    ctx.stroke();
    ctx.restore();
  }

  // Stylized celestial Taiji Yin-Yang silhouette at center
  const tr = size * 0.135;
  ctx.strokeStyle = '#fff0be';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, tr, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy - tr * 0.5, tr * 0.5, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.arc(cx, cy + tr * 0.5, tr * 0.5, -Math.PI * 0.5, Math.PI * 0.5, true);
  ctx.stroke();

  ctx.fillStyle = '#fff5cc';
  ctx.beginPath();
  ctx.arc(cx, cy - tr * 0.5, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6cf7e6';
  ctx.beginPath();
  ctx.arc(cx, cy + tr * 0.5, 6, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTexture(canvas, true, 1, 1, true);
}

function generateTalismanRingTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = '#ffd978';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.44, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#6cf5e2';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = '#fff0b8';
    ctx.fillRect(-10, -size * 0.425, 20, 4);
    ctx.fillRect(-7, -size * 0.395, 14, 3);
    ctx.restore();
  }

  return finalizeTexture(canvas, true, 1, 1, true);
}

function generateCraneTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  // UV.x = 0 (center spine) to 1 (wing tip), UV.y = 0 (tail) to 1 (head)
  ctx.fillStyle = '#f6f3ea';
  ctx.fillRect(0, 0, size, size);

  // Subtle pearl feather striations
  ctx.strokeStyle = 'rgba(195, 205, 206, 0.38)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const y = (i / 24) * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + 8);
    ctx.stroke();
  }

  // Iconic red-crowned crane charcoal-ink primary wingtips along right edge (u > 0.72)
  const tipGrad = ctx.createLinearGradient(size * 0.68, 0, size, 0);
  tipGrad.addColorStop(0.0, 'rgba(24, 28, 34, 0.0)');
  tipGrad.addColorStop(0.35, 'rgba(26, 30, 38, 0.92)');
  tipGrad.addColorStop(1.0, '#141820');
  ctx.fillStyle = tipGrad;
  ctx.fillRect(size * 0.68, 0, size * 0.32, size);

  // Ink-black tail tips at bottom left
  ctx.fillStyle = '#1b2029';
  ctx.fillRect(0, 0, size * 0.25, size * 0.16);

  return finalizeTexture(canvas, true, 1, 1, true);
}

function generateMistPuffTexture(): THREE.CanvasTexture {
  const size = 256;
  const rand = mulberry32(8842);
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  for (let i = 0; i < 16; i++) {
    const a = rand() * Math.PI * 2;
    const dist = rand() * size * 0.22;
    const x = size * 0.5 + Math.cos(a) * dist;
    const y = size * 0.5 + Math.sin(a) * dist;
    const r = size * (0.2 + rand() * 0.18);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.28)');
    g.addColorStop(0.5, 'rgba(242, 252, 250, 0.12)');
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, true, 1, 1, true);
}

function generatePetalTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const g = ctx.createRadialGradient(size * 0.5, size * 0.62, 6, size * 0.5, size * 0.45, size * 0.46);
  g.addColorStop(0.0, '#ffe8ef');
  g.addColorStop(0.55, '#f9a8bf');
  g.addColorStop(1.0, '#e36f95');

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.9);
  ctx.bezierCurveTo(size * 0.12, size * 0.66, size * 0.12, size * 0.2, size * 0.44, size * 0.14);
  ctx.quadraticCurveTo(size * 0.5, size * 0.24, size * 0.56, size * 0.14);
  ctx.bezierCurveTo(size * 0.88, size * 0.2, size * 0.88, size * 0.66, size * 0.5, size * 0.9);
  ctx.closePath();
  ctx.fill();

  return finalizeTexture(canvas, true, 1, 1, true);
}

export function createProceduralTextures(): ProceduralTextureSet {
  const rock = generateRockTextures();
  const roof = generateRoofTextures();
  const jade = generateJadeTextures();
  const wood = generateWoodTextures();
  const win = generateWindowTextures();
  const bronze = generateBronzeTextures();

  return {
    rockMap: rock.map,
    rockNormal: rock.normal,
    rockRough: rock.rough,
    roofMap: roof.map,
    roofNormal: roof.normal,
    roofRough: roof.rough,
    jadeMap: jade.map,
    jadeNormal: jade.normal,
    jadeRough: jade.rough,
    woodMap: wood.map,
    woodRough: wood.rough,
    windowMap: win.map,
    windowEmissive: win.emissive,
    bronzeMap: bronze.map,
    bronzeRough: bronze.rough,
    baguaRing: generateBaguaRingTexture(),
    baguaInner: generateBaguaInnerTexture(),
    talismanRing: generateTalismanRingTexture(),
    craneMap: generateCraneTexture(),
    mistPuff: generateMistPuffTexture(),
    petalMap: generatePetalTexture(),
  };
}
