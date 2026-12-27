import * as THREE from 'three';

export interface PBRMaterialMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

export interface ProceduralTexturePack {
  glazedGoldRoof: PBRMaterialMaps;
  celadonRoof: PBRMaterialMaps;
  whiteJade: PBRMaterialMaps;
  jadeBalustrade: PBRMaterialMaps;
  vermilionWood: PBRMaterialMaps;
  hexiBeam: PBRMaterialMaps;
  latticeWindow: PBRMaterialMaps;
  karstRock: PBRMaterialMaps;
  armillaryBronze: PBRMaterialMaps;
  dragonDanbi: PBRMaterialMaps;
  courtyardPaving: PBRMaterialMaps;
  plaquePalace: THREE.CanvasTexture;
  plaqueGate: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  cloudPuff: THREE.CanvasTexture;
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

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  wrap: THREE.Wrapping = THREE.RepeatWrapping
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function heightCanvasToNormalCanvas(
  heightCanvas: HTMLCanvasElement,
  strength = 2.6,
  wrapX = true,
  wrapY = true
): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const srcData = srcCtx.getImageData(0, 0, w, h).data;
  const [outCanvas, outCtx] = makeCanvas(w, h);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const sx = wrapX ? ((x % w) + w) % w : Math.max(0, Math.min(w - 1, x));
    const sy = wrapY ? ((y % h) + h) % h : Math.max(0, Math.min(h - 1, y));
    return srcData[(sy * w + sx) * 4] / 255;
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

function buildGlazedRoofTiles(isGold: boolean): PBRMaterialMaps {
  const w = 512;
  const h = 512;
  const [cCol, ctxCol] = makeCanvas(w, h);
  const [cHgt, ctxHgt] = makeCanvas(w, h);
  const [cRgh, ctxRgh] = makeCanvas(w, h);
  const rand = mulberry32(isGold ? 104729 : 229937);

  const cols = 16;
  const rows = 12;
  const cw = w / cols;
  const rh = h / rows;

  // Base mortar/valley backdrop
  ctxCol.fillStyle = isGold ? '#5c3c0e' : '#133133';
  ctxCol.fillRect(0, 0, w, h);
  ctxHgt.fillStyle = '#202020';
  ctxHgt.fillRect(0, 0, w, h);
  ctxRgh.fillStyle = '#888888';
  ctxRgh.fillRect(0, 0, w, h);

  // Draw overlapping cylindrical bamboo-like glazed tiles (筒瓦 + 板瓦)
  for (let row = 0; row < rows; row++) {
    const y0 = row * rh;
    for (let col = 0; col < cols; col++) {
      const x0 = col * cw;
      const jitter = (rand() - 0.5) * 14;

      // Subtle celadon jade trim near bottom row of tile sheet (eave edge)
      const isTrim = isGold && row === rows - 1;
      const baseGold = isTrim ? false : isGold;

      // Valley pan tile (板瓦)
      const panGrad = ctxCol.createLinearGradient(x0, y0, x0 + cw, y0);
      if (baseGold) {
        panGrad.addColorStop(0, `rgb(${155 + jitter}, ${104 + jitter * 0.6}, ${24})`);
        panGrad.addColorStop(0.5, `rgb(${214 + jitter}, ${156 + jitter * 0.7}, ${44})`);
        panGrad.addColorStop(1, `rgb(${150 + jitter}, ${98 + jitter * 0.6}, ${22})`);
      } else {
        panGrad.addColorStop(0, `rgb(${26 + jitter * 0.3}, ${76 + jitter * 0.5}, ${74 + jitter * 0.5})`);
        panGrad.addColorStop(0.5, `rgb(${54 + jitter * 0.4}, ${126 + jitter * 0.6}, ${118 + jitter * 0.6})`);
        panGrad.addColorStop(1, `rgb(${24 + jitter * 0.3}, ${72 + jitter * 0.5}, ${70 + jitter * 0.5})`);
      }
      ctxCol.fillStyle = panGrad;
      ctxCol.fillRect(x0, y0, cw, rh - 1.5);

      // Raised cylindrical rib tile (筒瓦) centered on boundary
      const ribW = cw * 0.44;
      const ribX = x0 + (cw - ribW) * 0.5;
      const ribGrad = ctxCol.createLinearGradient(ribX, y0, ribX + ribW, y0);
      if (baseGold) {
        ribGrad.addColorStop(0, `rgb(${138 + jitter}, ${90 + jitter * 0.5}, ${18})`);
        ribGrad.addColorStop(0.32, `rgb(${246 + jitter * 0.5}, ${194 + jitter * 0.5}, ${72})`);
        ribGrad.addColorStop(0.52, `rgb(${255}, ${218 + jitter * 0.4}, ${105})`);
        ribGrad.addColorStop(0.8, `rgb(${212 + jitter}, ${148 + jitter * 0.6}, ${38})`);
        ribGrad.addColorStop(1, `rgb(${120 + jitter}, ${78 + jitter * 0.5}, ${16})`);
      } else {
        ribGrad.addColorStop(0, `rgb(${22}, ${62}, ${64})`);
        ribGrad.addColorStop(0.35, `rgb(${84 + jitter * 0.4}, ${166 + jitter * 0.5}, ${152 + jitter * 0.5})`);
        ribGrad.addColorStop(0.55, `rgb(${112 + jitter * 0.4}, ${194 + jitter * 0.5}, ${176 + jitter * 0.5})`);
        ribGrad.addColorStop(1, `rgb(${18}, ${54}, ${56})`);
      }
      ctxCol.fillStyle = ribGrad;
      ctxCol.fillRect(ribX, y0, ribW, rh);

      // Horizontal overlapping lap lip shadow
      ctxCol.fillStyle = 'rgba(24, 14, 4, 0.36)';
      ctxCol.fillRect(x0, y0 + rh - 3.5, cw, 3.5);
      ctxCol.fillStyle = 'rgba(255, 240, 190, 0.22)';
      ctxCol.fillRect(x0, y0, cw, 2);

      // Height map: curved cylinder rib + stepped row lap
      const hGrad = ctxHgt.createLinearGradient(x0, y0, x0 + cw, y0);
      hGrad.addColorStop(0, '#555555');
      hGrad.addColorStop(0.24, '#707070');
      hGrad.addColorStop(0.36, '#c8c8c8');
      hGrad.addColorStop(0.5, '#ffffff');
      hGrad.addColorStop(0.64, '#c8c8c8');
      hGrad.addColorStop(0.76, '#707070');
      hGrad.addColorStop(1, '#555555');
      ctxHgt.fillStyle = hGrad;
      ctxHgt.fillRect(x0, y0, cw, rh - 2.5);
      ctxHgt.fillStyle = '#242424';
      ctxHgt.fillRect(x0, y0 + rh - 2.5, cw, 2.5);

      // Roughness: glossy glazed ceramic on rib crest, slightly rougher in seams
      const rVal = Math.round(52 + rand() * 24);
      ctxRgh.fillStyle = `rgb(${rVal + 24},${rVal + 24},${rVal + 24})`;
      ctxRgh.fillRect(x0, y0, cw, rh);
      ctxRgh.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      ctxRgh.fillRect(ribX, y0, ribW, rh - 2);
      ctxRgh.fillStyle = '#b0b0b0';
      ctxRgh.fillRect(x0, y0 + rh - 2.5, cw, 2.5);
    }
  }

  // Ornate circular eave end-caps (瓦当) on bottom edge
  for (let col = 0; col < cols; col++) {
    const cx = col * cw + cw * 0.5;
    const cy = h - rh * 0.35;
    ctxCol.fillStyle = isGold ? '#f5cb62' : '#70c4b2';
    ctxCol.beginPath();
    ctxCol.arc(cx, cy, cw * 0.24, 0, Math.PI * 2);
    ctxCol.fill();
    ctxCol.strokeStyle = isGold ? '#8d5b14' : '#1b4744';
    ctxCol.lineWidth = 2;
    ctxCol.stroke();
  }

  const cNrm = heightCanvasToNormalCanvas(cHgt, 3.2);
  return {
    map: configureTexture(cCol, true, 1, 1),
    normalMap: configureTexture(cNrm, false, 1, 1),
    roughnessMap: configureTexture(cRgh, false, 1, 1),
  };
}

function buildWhiteJade(carvedRelief: boolean): PBRMaterialMaps {
  const w = 512;
  const h = 512;
  const [cCol, ctxCol] = makeCanvas(w, h);
  const [cHgt, ctxHgt] = makeCanvas(w, h);
  const [cRgh, ctxRgh] = makeCanvas(w, h);
  const rand = mulberry32(carvedRelief ? 44123 : 88211);

  // Warm creamy white-jade marble base (汉白玉)
  ctxCol.fillStyle = '#eee6d6';
  ctxCol.fillRect(0, 0, w, h);
  ctxHgt.fillStyle = '#b4b4b4';
  ctxHgt.fillRect(0, 0, w, h);
  ctxRgh.fillStyle = '#707070';
  ctxRgh.fillRect(0, 0, w, h);

  // Soft mineral veining
  for (let i = 0; i < 65; i++) {
    const x0 = rand() * w;
    const y0 = rand() * h;
    ctxCol.strokeStyle =
      rand() > 0.45
        ? `rgba(186, 178, 162, ${0.14 + rand() * 0.16})`
        : `rgba(164, 184, 176, ${0.08 + rand() * 0.1})`;
    ctxCol.lineWidth = 1 + rand() * 4;
    ctxCol.beginPath();
    ctxCol.moveTo(x0, y0);
    ctxCol.bezierCurveTo(
      x0 + (rand() - 0.5) * 140,
      y0 + (rand() - 0.5) * 90,
      x0 + (rand() - 0.5) * 200,
      y0 + (rand() - 0.5) * 140,
      x0 + (rand() - 0.5) * 260,
      y0 + (rand() - 0.5) * 180
    );
    ctxCol.stroke();
  }

  // Subtle ashlar stone block joints
  if (!carvedRelief) {
    const rows = 4;
    const cols = 4;
    const rh = h / rows;
    const cw = w / cols;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + offset;
        const shade = Math.round((rand() - 0.5) * 10);
        ctxCol.fillStyle = `rgba(${236 + shade}, ${228 + shade}, ${212 + shade}, 0.35)`;
        ctxCol.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      }
      ctxCol.strokeStyle = 'rgba(132, 120, 102, 0.35)';
      ctxCol.lineWidth = 2;
      ctxCol.beginPath();
      ctxCol.moveTo(0, y);
      ctxCol.lineTo(w, y);
      ctxCol.stroke();

      ctxHgt.strokeStyle = '#606060';
      ctxHgt.lineWidth = 3;
      ctxHgt.beginPath();
      ctxHgt.moveTo(0, y);
      ctxHgt.lineTo(w, y);
      ctxHgt.stroke();

      for (let c = 0; c <= cols; c++) {
        const x = (c * cw + offset) % w;
        ctxCol.beginPath();
        ctxCol.moveTo(x, y);
        ctxCol.lineTo(x, y + rh);
        ctxCol.stroke();
        ctxHgt.beginPath();
        ctxHgt.moveTo(x, y);
        ctxHgt.lineTo(x, y + rh);
        ctxHgt.stroke();
      }
    }
  } else {
    // Carved Auspicious Cloud Relief Panel (汉白玉如意云纹栏板)
    const pad = 28;
    ctxCol.strokeStyle = 'rgba(155, 140, 118, 0.72)';
    ctxCol.lineWidth = 10;
    ctxCol.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    ctxCol.strokeStyle = 'rgba(255, 250, 240, 0.85)';
    ctxCol.lineWidth = 4;
    ctxCol.strokeRect(pad + 14, pad + 14, w - (pad + 14) * 2, h - (pad + 14) * 2);

    ctxHgt.fillStyle = '#888888';
    ctxHgt.fillRect(pad + 12, pad + 12, w - (pad + 12) * 2, h - (pad + 12) * 2);
    ctxHgt.strokeStyle = '#ececec';
    ctxHgt.lineWidth = 14;
    ctxHgt.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

    // Draw auspicious Ruyi cloud spirals across center panel
    const drawCloudSpiral = (cx: number, cy: number, radius: number) => {
      ctxCol.strokeStyle = 'rgba(162, 148, 125, 0.58)';
      ctxCol.lineWidth = 7;
      ctxCol.beginPath();
      ctxCol.arc(cx, cy, radius, 0, Math.PI * 1.65);
      ctxCol.stroke();
      ctxCol.strokeStyle = 'rgba(255, 252, 244, 0.9)';
      ctxCol.lineWidth = 3.5;
      ctxCol.beginPath();
      ctxCol.arc(cx - 2, cy - 2, radius, 0, Math.PI * 1.65);
      ctxCol.stroke();

      ctxHgt.strokeStyle = '#ffffff';
      ctxHgt.lineWidth = 10;
      ctxHgt.beginPath();
      ctxHgt.arc(cx, cy, radius, 0, Math.PI * 1.65);
      ctxHgt.stroke();
    };

    const centers: Array<[number, number, number]> = [
      [w * 0.5, h * 0.5, 68],
      [w * 0.28, h * 0.5, 42],
      [w * 0.72, h * 0.5, 42],
      [w * 0.5, h * 0.28, 36],
      [w * 0.5, h * 0.72, 36],
    ];
    for (const [cx, cy, rad] of centers) {
      drawCloudSpiral(cx, cy, rad);
    }
  }

  // Subtle crystalline marble roughness speckling
  for (let i = 0; i < 600; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const s = 2 + rand() * 8;
    const v = 90 + Math.round(rand() * 48);
    ctxRgh.fillStyle = `rgba(${v},${v},${v},0.16)`;
    ctxRgh.fillRect(x, y, s, s);
  }

  const cNrm = heightCanvasToNormalCanvas(cHgt, carvedRelief ? 3.5 : 1.9);
  return {
    map: configureTexture(cCol, true, 1, 1),
    normalMap: configureTexture(cNrm, false, 1, 1),
    roughnessMap: configureTexture(cRgh, false, 1, 1),
  };
}

function buildVermilionWood(): PBRMaterialMaps {
  const w = 256;
  const h = 512;
  const [cCol, ctxCol] = makeCanvas(w, h);
  const [cHgt, ctxHgt] = makeCanvas(w, h);
  const [cRgh, ctxRgh] = makeCanvas(w, h);
  const rand = mulberry32(99311);

  // Rich palace cinnabar lacquer (朱红大漆)
  const bg = ctxCol.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#8d1d17');
  bg.addColorStop(0.5, '#a8261d');
  bg.addColorStop(1, '#7a1712');
  ctxCol.fillStyle = bg;
  ctxCol.fillRect(0, 0, w, h);

  ctxHgt.fillStyle = '#808080';
  ctxHgt.fillRect(0, 0, w, h);
  ctxRgh.fillStyle = '#505050';
  ctxRgh.fillRect(0, 0, w, h);

  // Fine vertical timber grain under satin lacquer
  for (let x = 0; x < w; x += 2) {
    const alpha = 0.05 + rand() * 0.1;
    ctxCol.fillStyle = rand() > 0.5 ? `rgba(60, 8, 6, ${alpha})` : `rgba(218, 72, 46, ${alpha * 0.8})`;
    ctxCol.fillRect(x, 0, 1 + rand() * 2, h);
    const hv = 118 + Math.round((rand() - 0.5) * 24);
    ctxHgt.fillStyle = `rgb(${hv},${hv},${hv})`;
    ctxHgt.fillRect(x, 0, 2, h);
  }

  // Gilded collar rings near top and bottom of pillar
  const drawGoldBand = (y: number, bandH: number) => {
    const g = ctxCol.createLinearGradient(0, y, 0, y + bandH);
    g.addColorStop(0, '#966b1b');
    g.addColorStop(0.5, '#f2c864');
    g.addColorStop(1, '#8c6115');
    ctxCol.fillStyle = g;
    ctxCol.fillRect(0, y, w, bandH);
    ctxHgt.fillStyle = '#e0e0e0';
    ctxHgt.fillRect(0, y, w, bandH);
    ctxRgh.fillStyle = '#2d2d2d';
    ctxRgh.fillRect(0, y, w, bandH);
  };
  drawGoldBand(22, 16);
  drawGoldBand(h - 32, 14);

  const cNrm = heightCanvasToNormalCanvas(cHgt, 1.8);
  return {
    map: configureTexture(cCol, true, 1, 1),
    normalMap: configureTexture(cNrm, false, 1, 1),
    roughnessMap: configureTexture(cRgh, false, 1, 1),
  };
}

function buildHexiBeam(): PBRMaterialMaps {
  const w = 512;
  const h = 128;
  const [cCol, ctxCol] = makeCanvas(w, h);
  const [cHgt, ctxHgt] = makeCanvas(w, h);
  const [cRgh, ctxRgh] = makeCanvas(w, h);

  // Imperial Hexi polychrome painting (和玺彩画: 青绿金龙纹)
  ctxCol.fillStyle = '#143b5c';
  ctxCol.fillRect(0, 0, w, h);
  ctxCol.fillStyle = '#185449';
  ctxCol.fillRect(0, 18, w, h - 36);

  ctxHgt.fillStyle = '#808080';
  ctxHgt.fillRect(0, 0, w, h);
  ctxRgh.fillStyle = '#858585';
  ctxRgh.fillRect(0, 0, w, h);

  // Gold border fillets
  ctxCol.fillStyle = '#e8b64a';
  ctxCol.fillRect(0, 8, w, 6);
  ctxCol.fillRect(0, h - 14, w, 6);
  ctxCol.fillStyle = '#c83a28';
  ctxCol.fillRect(0, 14, w, 4);
  ctxCol.fillRect(0, h - 18, w, 4);

  // Repeating gold-leaf imperial cloud & dragon medallions
  for (let i = 0; i < 4; i++) {
    const cx = i * 128 + 64;
    const cy = h * 0.5;
    ctxCol.fillStyle = '#12314e';
    ctxCol.beginPath();
    ctxCol.ellipse(cx, cy, 48, 30, 0, 0, Math.PI * 2);
    ctxCol.fill();
    ctxCol.strokeStyle = '#f2c85b';
    ctxCol.lineWidth = 4;
    ctxCol.stroke();

    // Stylized golden scroll inside medallion
    ctxCol.strokeStyle = '#ffd978';
    ctxCol.lineWidth = 3;
    ctxCol.beginPath();
    ctxCol.moveTo(cx - 32, cy);
    ctxCol.bezierCurveTo(cx - 18, cy - 22, cx + 18, cy + 22, cx + 32, cy);
    ctxCol.stroke();

    ctxCol.beginPath();
    ctxCol.arc(cx, cy, 12, 0, Math.PI * 2);
    ctxCol.stroke();

    ctxHgt.strokeStyle = '#ffffff';
    ctxHgt.lineWidth = 5;
    ctxHgt.beginPath();
    ctxHgt.ellipse(cx, cy, 48, 30, 0, 0, Math.PI * 2);
    ctxHgt.stroke();

    ctxRgh.strokeStyle = '#2c2c2c';
    ctxRgh.lineWidth = 6;
    ctxRgh.beginPath();
    ctxRgh.ellipse(cx, cy, 48, 30, 0, 0, Math.PI * 2);
    ctxRgh.stroke();
  }

  const cNrm = heightCanvasToNormalCanvas(cHgt, 2.2);
  return {
    map: configureTexture(cCol, true, 1, 1),
    normalMap: configureTexture(cNrm, false, 1, 1),
    roughnessMap: configureTexture(cRgh, false, 1, 1),
  };
}

function buildLatticeWindow(): PBRMaterialMaps {
  const w = 512;
  const h = 512;
  const [cCol, ctxCol] = makeCanvas(w, h);
  const [cHgt, ctxHgt] = makeCanvas(w, h);
  const [cRgh, ctxRgh] = makeCanvas(w, h);
  const [cEmi, ctxEmi] = makeCanvas(w, h);

  // Warm backlit mulberry paper sanctuary glow (窗纸暖灯)
  const glow = ctxCol.createRadialGradient(w * 0.5, h * 0.45, 24, w * 0.5, h * 0.5, w * 0.7);
  glow.addColorStop(0, '#fff2c8');
  glow.addColorStop(0.55, '#f2b85c');
  glow.addColorStop(1, '#c47228');
  ctxCol.fillStyle = glow;
  ctxCol.fillRect(0, 0, w, h);

  const emiGrad = ctxEmi.createRadialGradient(w * 0.5, h * 0.45, 16, w * 0.5, h * 0.5, w * 0.68);
  emiGrad.addColorStop(0, '#ffe8a8');
  emiGrad.addColorStop(0.6, '#eb9f3c');
  emiGrad.addColorStop(1, '#9c4e12');
  ctxEmi.fillStyle = emiGrad;
  ctxEmi.fillRect(0, 0, w, h);

  ctxHgt.fillStyle = '#505050';
  ctxHgt.fillRect(0, 0, w, h);
  ctxRgh.fillStyle = '#a0a0a0';
  ctxRgh.fillRect(0, 0, w, h);

  // Lower solid vermilion-and-gold waist panel (裙板)
  const skirtY = Math.round(h * 0.72);
  ctxCol.fillStyle = '#7e1c14';
  ctxCol.fillRect(0, skirtY, w, h - skirtY);
  ctxEmi.fillStyle = '#000000';
  ctxEmi.fillRect(0, skirtY, w, h - skirtY);
  ctxHgt.fillStyle = '#d4d4d4';
  ctxHgt.fillRect(0, skirtY, w, h - skirtY);

  // Gold carved frame on lower panel
  ctxCol.strokeStyle = '#d9a43c';
  ctxCol.lineWidth = 6;
  ctxCol.strokeRect(24, skirtY + 20, w - 48, h - skirtY - 40);

  // Traditional Chinese Sanjiao-Liuwan lattice mullion grid (菱花窗棂)
  const drawMullion = (x1: number, y1: number, x2: number, y2: number, lw: number) => {
    ctxCol.strokeStyle = '#5e1710';
    ctxCol.lineWidth = lw;
    ctxCol.beginPath();
    ctxCol.moveTo(x1, y1);
    ctxCol.lineTo(x2, y2);
    ctxCol.stroke();

    ctxEmi.strokeStyle = '#060301';
    ctxEmi.lineWidth = lw;
    ctxEmi.beginPath();
    ctxEmi.moveTo(x1, y1);
    ctxEmi.lineTo(x2, y2);
    ctxEmi.stroke();

    ctxHgt.strokeStyle = '#f2f2f2';
    ctxHgt.lineWidth = lw + 2;
    ctxHgt.beginPath();
    ctxHgt.moveTo(x1, y1);
    ctxHgt.lineTo(x2, y2);
    ctxHgt.stroke();
  };

  // Outer door stile frames
  drawMullion(10, 0, 10, h, 20);
  drawMullion(w - 10, 0, w - 10, h, 20);
  drawMullion(w * 0.5, 0, w * 0.5, h, 14);
  drawMullion(0, 12, w, 12, 22);
  drawMullion(0, skirtY, w, skirtY, 18);

  // Fine lattice grid + diamond flower motifs in upper pane
  const step = 46;
  for (let x = step; x < w; x += step) {
    drawMullion(x, 12, x, skirtY, 5);
  }
  for (let y = step; y < skirtY; y += step) {
    drawMullion(10, y, w - 10, y, 5);
  }
  for (let y = step; y < skirtY - step * 0.5; y += step * 2) {
    for (let x = step; x < w - step * 0.5; x += step * 2) {
      drawMullion(x - step, y, x, y - step, 3.5);
      drawMullion(x, y - step, x + step, y, 3.5);
      drawMullion(x + step, y, x, y + step, 3.5);
      drawMullion(x, y + step, x - step, y, 3.5);
    }
  }

  const cNrm = heightCanvasToNormalCanvas(cHgt, 2.8);
  return {
    map: configureTexture(cCol, true, 1, 1),
    normalMap: configureTexture(cNrm, false, 1, 1),
    roughnessMap: configureTexture(cRgh, false, 1, 1),
    emissiveMap: configureTexture(cEmi, true, 1, 1),
  };
}

function buildKarstRock(): PBRMaterialMaps {
  const w = 512;
  const h = 512;
  const [cCol, ctxCol] = makeCanvas(w, h);
  const [cHgt, ctxHgt] = makeCanvas(w, h);
  const [cRgh, ctxRgh] = makeCanvas(w, h);
  const rand = mulberry32(55109);

  // Deep ink-slate Kunlun mountain rock (青墨斧劈皴石壁)
  ctxCol.fillStyle = '#262d38';
  ctxCol.fillRect(0, 0, w, h);
  ctxHgt.fillStyle = '#7c7c7c';
  ctxHgt.fillRect(0, 0, w, h);
  ctxRgh.fillStyle = '#d8d8d8';
  ctxRgh.fillRect(0, 0, w, h);

  // Painterly diagonal & vertical fractured limestone facets (natural shan-shui rock strokes)
  for (let i = 0; i < 320; i++) {
    const cx = rand() * w;
    const cy = rand() * h;
    const rw = 14 + rand() * 44;
    const rh = 34 + rand() * 110;
    const tilt = (rand() - 0.5) * 0.35;
    const lum = 28 + Math.round(rand() * 42);
    const cool = Math.round(rand() * 16);

    ctxCol.save();
    ctxCol.translate(cx, cy);
    ctxCol.rotate(tilt);
    ctxCol.fillStyle = `rgba(${lum}, ${lum + 7 + Math.round(cool * 0.45)}, ${lum + 16 + cool}, ${0.28 + rand() * 0.32})`;
    ctxCol.beginPath();
    ctxCol.moveTo(-rw * 0.5, -rh * 0.42);
    ctxCol.lineTo(rw * 0.45, -rh * 0.5);
    ctxCol.lineTo(rw * 0.52, rh * 0.44);
    ctxCol.lineTo(-rw * 0.44, rh * 0.5);
    ctxCol.closePath();
    ctxCol.fill();
    ctxCol.restore();

    const hv = 48 + Math.round(rand() * 168);
    ctxHgt.save();
    ctxHgt.translate(cx, cy);
    ctxHgt.rotate(tilt);
    ctxHgt.fillStyle = `rgba(${hv},${hv},${hv},0.36)`;
    ctxHgt.beginPath();
    ctxHgt.moveTo(-rw * 0.5, -rh * 0.42);
    ctxHgt.lineTo(rw * 0.45, -rh * 0.5);
    ctxHgt.lineTo(rw * 0.52, rh * 0.44);
    ctxHgt.lineTo(-rw * 0.44, rh * 0.5);
    ctxHgt.closePath();
    ctxHgt.fill();
    ctxHgt.restore();
  }

  // Organic weathered cliff fissures + subtle mineral-jade / lichen veins
  for (let i = 0; i < 85; i++) {
    const x0 = rand() * w;
    const y0 = rand() * h;
    const x1 = x0 + (rand() - 0.5) * 95;
    const y1 = y0 + 24 + rand() * 88;
    const isJade = rand() > 0.72;
    ctxCol.strokeStyle = isJade ? 'rgba(62, 102, 92, 0.32)' : 'rgba(14, 17, 24, 0.48)';
    ctxCol.lineWidth = 1.5 + rand() * 3.5;
    ctxCol.beginPath();
    ctxCol.moveTo(x0, y0);
    ctxCol.quadraticCurveTo((x0 + x1) * 0.5 + (rand() - 0.5) * 26, (y0 + y1) * 0.5, x1, y1);
    ctxCol.stroke();

    ctxHgt.strokeStyle = 'rgba(20, 20, 20, 0.55)';
    ctxHgt.lineWidth = 2.5;
    ctxHgt.beginPath();
    ctxHgt.moveTo(x0, y0);
    ctxHgt.quadraticCurveTo((x0 + x1) * 0.5 + (rand() - 0.5) * 26, (y0 + y1) * 0.5, x1, y1);
    ctxHgt.stroke();
  }

  const cNrm = heightCanvasToNormalCanvas(cHgt, 2.8);
  return {
    map: configureTexture(cCol, true, 3, 3),
    normalMap: configureTexture(cNrm, false, 3, 3),
    roughnessMap: configureTexture(cRgh, false, 3, 3),
  };
}

function buildArmillaryBronze(): PBRMaterialMaps {
  const w = 1024;
  const h = 256;
  const [cCol, ctxCol] = makeCanvas(w, h);
  const [cHgt, ctxHgt] = makeCanvas(w, h);
  const [cRgh, ctxRgh] = makeCanvas(w, h);
  const [cEmi, ctxEmi] = makeCanvas(w, h);
  const rand = mulberry32(77728);

  // Ancient gilded bronze band (鎏金古铜浑天环)
  const bg = ctxCol.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#c8973a');
  bg.addColorStop(0.14, '#6e4e1f');
  bg.addColorStop(0.22, '#3a2b17');
  bg.addColorStop(0.5, '#4b371d');
  bg.addColorStop(0.78, '#3a2b17');
  bg.addColorStop(0.86, '#6e4e1f');
  bg.addColorStop(1, '#c8973a');
  ctxCol.fillStyle = bg;
  ctxCol.fillRect(0, 0, w, h);

  ctxHgt.fillStyle = '#707070';
  ctxHgt.fillRect(0, 0, w, h);
  ctxRgh.fillStyle = '#5c5c5c';
  ctxRgh.fillRect(0, 0, w, h);
  ctxEmi.fillStyle = '#000000';
  ctxEmi.fillRect(0, 0, w, h);

  // Patina micro-texture
  for (let i = 0; i < 700; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctxCol.fillStyle =
      rand() > 0.6 ? 'rgba(62, 92, 78, 0.14)' : 'rgba(240, 198, 96, 0.12)';
    ctxCol.fillRect(x, y, 2 + rand() * 8, 2 + rand() * 5);
  }

  // Raised gilded top & bottom degree rail borders
  const drawRail = (y: number, rh: number) => {
    ctxCol.fillStyle = '#eab94d';
    ctxCol.fillRect(0, y, w, rh);
    ctxHgt.fillStyle = '#f2f2f2';
    ctxHgt.fillRect(0, y, w, rh);
    ctxRgh.fillStyle = '#282828';
    ctxRgh.fillRect(0, y, w, rh);
  };
  drawRail(6, 16);
  drawRail(h - 22, 16);
  drawRail(30, 5);
  drawRail(h - 35, 5);

  // Fine astronomical graduation ticks (周天三百六十五度刻度)
  const tickCount = 112;
  for (let i = 0; i < tickCount; i++) {
    const x = (i / tickCount) * w;
    const major = i % 4 === 0;
    const len = major ? 24 : 12;
    ctxCol.fillStyle = major ? '#ffe082' : '#d6a442';
    ctxCol.fillRect(x, 36, major ? 3 : 1.5, len);
    ctxCol.fillRect(x, h - 36 - len, major ? 3 : 1.5, len);

    ctxEmi.fillStyle = major ? '#ffcf5c' : '#805c1c';
    ctxEmi.fillRect(x, 36, major ? 3 : 1.5, len);
    ctxEmi.fillRect(x, h - 36 - len, major ? 3 : 1.5, len);

    ctxHgt.fillStyle = '#ffffff';
    ctxHgt.fillRect(x, 36, major ? 3 : 1.5, len);
    ctxHgt.fillRect(x, h - 36 - len, major ? 3 : 1.5, len);
  }

  // 28 Lunar Mansion constellations + luminous star-constellation glyphs (二十八宿星轨符文)
  const mansions = [
    '角', '亢', '氐', '房', '心', '尾', '箕',
    '斗', '牛', '女', '虚', '危', '室', '壁',
    '奎', '娄', '胃', '昴', '毕', '觜', '参',
    '井', '鬼', '柳', '星', '张', '翼', '轸',
  ];
  const segW = w / 14; // 14 per UV wrap (repeated 2x around full ring = 28!)
  ctxCol.font = 'bold 34px "Songti SC", "STSong", serif';
  ctxCol.textAlign = 'center';
  ctxCol.textBaseline = 'middle';
  ctxEmi.font = 'bold 34px "Songti SC", "STSong", serif';
  ctxEmi.textAlign = 'center';
  ctxEmi.textBaseline = 'middle';
  ctxHgt.font = 'bold 34px "Songti SC", "STSong", serif';
  ctxHgt.textAlign = 'center';
  ctxHgt.textBaseline = 'middle';

  for (let i = 0; i < 14; i++) {
    const cx = i * segW + segW * 0.5;
    const cy = h * 0.5;
    const glyph = mansions[i % mansions.length];

    // Seal cartouche ring
    ctxCol.strokeStyle = '#f5ca60';
    ctxCol.lineWidth = 2.5;
    ctxCol.beginPath();
    ctxCol.arc(cx, cy, 26, 0, Math.PI * 2);
    ctxCol.stroke();

    ctxEmi.strokeStyle = '#ffcb52';
    ctxEmi.lineWidth = 2.5;
    ctxEmi.beginPath();
    ctxEmi.arc(cx, cy, 26, 0, Math.PI * 2);
    ctxEmi.stroke();

    // Glyph
    ctxCol.fillStyle = '#ffe599';
    ctxCol.fillText(glyph, cx, cy + 2);
    ctxEmi.fillStyle = '#ffd96b';
    ctxEmi.fillText(glyph, cx, cy + 2);
    ctxHgt.fillStyle = '#ffffff';
    ctxHgt.fillText(glyph, cx, cy + 2);

    // Constellation star dots & linking lines between cartouches
    const sx1 = cx + 28;
    const sx2 = cx + segW - 28;
    const sy1 = cy + (i % 2 === 0 ? -16 : 16);
    const sy2 = cy + (i % 2 === 0 ? 14 : -14);
    const smx = (sx1 + sx2) * 0.5;
    const smy = cy + ((i % 3) - 1) * 18;

    ctxEmi.strokeStyle = 'rgba(255, 212, 108, 0.85)';
    ctxEmi.lineWidth = 2;
    ctxEmi.beginPath();
    ctxEmi.moveTo(sx1, sy1);
    ctxEmi.lineTo(smx, smy);
    ctxEmi.lineTo(sx2, sy2);
    ctxEmi.stroke();

    ctxCol.strokeStyle = '#f0be52';
    ctxCol.lineWidth = 2;
    ctxCol.beginPath();
    ctxCol.moveTo(sx1, sy1);
    ctxCol.lineTo(smx, smy);
    ctxCol.lineTo(sx2, sy2);
    ctxCol.stroke();

    for (const [px, py] of [
      [sx1, sy1],
      [smx, smy],
      [sx2, sy2],
    ]) {
      ctxEmi.fillStyle = '#fff5cc';
      ctxEmi.beginPath();
      ctxEmi.arc(px, py, 3.6, 0, Math.PI * 2);
      ctxEmi.fill();
      ctxCol.fillStyle = '#fff1b8';
      ctxCol.beginPath();
      ctxCol.arc(px, py, 3.6, 0, Math.PI * 2);
      ctxCol.fill();
    }
  }

  const cNrm = heightCanvasToNormalCanvas(cHgt, 3.0);
  return {
    map: configureTexture(cCol, true, 4, 1),
    normalMap: configureTexture(cNrm, false, 4, 1),
    roughnessMap: configureTexture(cRgh, false, 4, 1),
    emissiveMap: configureTexture(cEmi, true, 4, 1),
  };
}

function buildDragonDanbi(): PBRMaterialMaps {
  const w = 256;
  const h = 512;
  const [cCol, ctxCol] = makeCanvas(w, h);
  const [cHgt, ctxHgt] = makeCanvas(w, h);
  const [cRgh, ctxRgh] = makeCanvas(w, h);

  // White-jade Imperial Dragon Carpet Slab (云龙丹陛石)
  ctxCol.fillStyle = '#ede5d4';
  ctxCol.fillRect(0, 0, w, h);
  ctxHgt.fillStyle = '#707070';
  ctxHgt.fillRect(0, 0, w, h);
  ctxRgh.fillStyle = '#686868';
  ctxRgh.fillRect(0, 0, w, h);

  // Carved double border frame
  ctxCol.strokeStyle = '#b9a684';
  ctxCol.lineWidth = 10;
  ctxCol.strokeRect(12, 12, w - 24, h - 24);
  ctxHgt.strokeStyle = '#f0f0f0';
  ctxHgt.lineWidth = 12;
  ctxHgt.strokeRect(12, 12, w - 24, h - 24);

  // Swirling auspicious cloud waves & serpentine imperial dragon relief
  ctxCol.strokeStyle = '#d4b572';
  ctxCol.lineWidth = 14;
  ctxCol.lineCap = 'round';
  ctxCol.beginPath();
  ctxCol.moveTo(w * 0.5, h * 0.88);
  ctxCol.bezierCurveTo(w * 0.16, h * 0.72, w * 0.84, h * 0.56, w * 0.5, h * 0.42);
  ctxCol.bezierCurveTo(w * 0.18, h * 0.3, w * 0.78, h * 0.2, w * 0.5, h * 0.14);
  ctxCol.stroke();

  ctxHgt.strokeStyle = '#ffffff';
  ctxHgt.lineWidth = 18;
  ctxHgt.lineCap = 'round';
  ctxHgt.beginPath();
  ctxHgt.moveTo(w * 0.5, h * 0.88);
  ctxHgt.bezierCurveTo(w * 0.16, h * 0.72, w * 0.84, h * 0.56, w * 0.5, h * 0.42);
  ctxHgt.bezierCurveTo(w * 0.18, h * 0.3, w * 0.78, h * 0.2, w * 0.5, h * 0.14);
  ctxHgt.stroke();

  // Golden Flaming Pearl at top
  ctxCol.fillStyle = '#e5b74d';
  ctxCol.beginPath();
  ctxCol.arc(w * 0.5, h * 0.09, 14, 0, Math.PI * 2);
  ctxCol.fill();
  ctxHgt.fillStyle = '#ffffff';
  ctxHgt.beginPath();
  ctxHgt.arc(w * 0.5, h * 0.09, 16, 0, Math.PI * 2);
  ctxHgt.fill();

  // Sea-wave cliffs at bottom (海水江崖)
  for (let i = 0; i < 6; i++) {
    const cx = 36 + i * 36;
    ctxCol.strokeStyle = '#baa98c';
    ctxCol.lineWidth = 4;
    ctxCol.beginPath();
    ctxCol.arc(cx, h - 34, 18, Math.PI, 0);
    ctxCol.stroke();
    ctxHgt.strokeStyle = '#dcdcdc';
    ctxHgt.lineWidth = 5;
    ctxHgt.beginPath();
    ctxHgt.arc(cx, h - 34, 18, Math.PI, 0);
    ctxHgt.stroke();
  }

  const cNrm = heightCanvasToNormalCanvas(cHgt, 3.8, false, false);
  return {
    map: configureTexture(cCol, true, 1, 1, THREE.ClampToEdgeWrapping),
    normalMap: configureTexture(cNrm, false, 1, 1, THREE.ClampToEdgeWrapping),
    roughnessMap: configureTexture(cRgh, false, 1, 1, THREE.ClampToEdgeWrapping),
  };
}

function buildCourtyardPaving(): PBRMaterialMaps {
  const w = 512;
  const h = 512;
  const [cCol, ctxCol] = makeCanvas(w, h);
  const [cHgt, ctxHgt] = makeCanvas(w, h);
  const [cRgh, ctxRgh] = makeCanvas(w, h);
  const rand = mulberry32(314159);

  ctxCol.fillStyle = '#dfd7c7';
  ctxCol.fillRect(0, 0, w, h);
  ctxHgt.fillStyle = '#b0b0b0';
  ctxHgt.fillRect(0, 0, w, h);
  ctxRgh.fillStyle = '#848484';
  ctxRgh.fillRect(0, 0, w, h);

  const n = 8;
  const step = w / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const tint = Math.round((rand() - 0.5) * 14);
      const isAccent = (x + y) % 4 === 0;
      const r = (isAccent ? 216 : 226) + tint;
      const g = (isAccent ? 206 : 218) + tint;
      const b = (isAccent ? 186 : 202) + tint;
      ctxCol.fillStyle = `rgb(${r},${g},${b})`;
      ctxCol.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);

      const rv = 105 + Math.round(rand() * 35);
      ctxRgh.fillStyle = `rgb(${rv},${rv},${rv})`;
      ctxRgh.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
    }
  }

  ctxCol.strokeStyle = 'rgba(116, 106, 90, 0.48)';
  ctxCol.lineWidth = 2;
  ctxHgt.strokeStyle = '#484848';
  ctxHgt.lineWidth = 3;
  for (let i = 0; i <= n; i++) {
    const p = i * step;
    ctxCol.beginPath();
    ctxCol.moveTo(p, 0);
    ctxCol.lineTo(p, h);
    ctxCol.moveTo(0, p);
    ctxCol.lineTo(w, p);
    ctxCol.stroke();

    ctxHgt.beginPath();
    ctxHgt.moveTo(p, 0);
    ctxHgt.lineTo(p, h);
    ctxHgt.moveTo(0, p);
    ctxHgt.lineTo(w, p);
    ctxHgt.stroke();
  }

  const cNrm = heightCanvasToNormalCanvas(cHgt, 2.0);
  return {
    map: configureTexture(cCol, true, 6, 6),
    normalMap: configureTexture(cNrm, false, 6, 6),
    roughnessMap: configureTexture(cRgh, false, 6, 6),
  };
}

function buildSoftGlowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255, 250, 232, 1)');
  g.addColorStop(0.28, 'rgba(255, 212, 122, 0.72)');
  g.addColorStop(0.65, 'rgba(240, 152, 54, 0.2)');
  g.addColorStop(1, 'rgba(240, 152, 54, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return configureTexture(c, true, 1, 1, THREE.ClampToEdgeWrapping);
}

function buildCloudPuffTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(60491);
  ctx.clearRect(0, 0, 256, 256);

  // Multi-lobe painterly soft cloud puff
  for (let i = 0; i < 18; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = rand() * 54;
    const cx = 128 + Math.cos(angle) * dist * 1.15;
    const cy = 128 + Math.sin(angle) * dist * 0.72;
    const rad = 36 + rand() * 54;
    const g = ctx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
    g.addColorStop(0, 'rgba(255, 252, 246, 0.24)');
    g.addColorStop(0.55, 'rgba(246, 240, 230, 0.11)');
    g.addColorStop(1, 'rgba(246, 240, 230, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  return configureTexture(c, true, 1, 1, THREE.ClampToEdgeWrapping);
}

function buildImperialPlaqueTexture(text: string, bgColor: string): THREE.CanvasTexture {
  const w = 512;
  const h = 200;
  const [c, ctx] = makeCanvas(w, h);

  // Lacquered plaque board
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, bgColor);
  grad.addColorStop(1, '#1c0c0a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Ornate gilded double-dragon border frame
  ctx.strokeStyle = '#e8b64a';
  ctx.lineWidth = 12;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.strokeStyle = '#ffd978';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // Corner auspicious cloud motifs
  for (const [cx, cy] of [
    [36, 36],
    [w - 36, 36],
    [36, h - 36],
    [w - 36, h - 36],
  ]) {
    ctx.fillStyle = '#f2c85b';
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Classical gold-leaf imperial serif calligraphy
  ctx.font = '700 84px "Songti SC", "STSong", "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillText(text, w * 0.5 + 3, h * 0.53 + 3);
  const textGrad = ctx.createLinearGradient(0, 44, 0, h - 44);
  textGrad.addColorStop(0, '#fff2bc');
  textGrad.addColorStop(0.5, '#f2c352');
  textGrad.addColorStop(1, '#c88d24');
  ctx.fillStyle = textGrad;
  ctx.fillText(text, w * 0.5, h * 0.53);

  return configureTexture(c, true, 1, 1, THREE.ClampToEdgeWrapping);
}

export function createProceduralTextures(): ProceduralTexturePack {
  return {
    glazedGoldRoof: buildGlazedRoofTiles(true),
    celadonRoof: buildGlazedRoofTiles(false),
    whiteJade: buildWhiteJade(false),
    jadeBalustrade: buildWhiteJade(true),
    vermilionWood: buildVermilionWood(),
    hexiBeam: buildHexiBeam(),
    latticeWindow: buildLatticeWindow(),
    karstRock: buildKarstRock(),
    armillaryBronze: buildArmillaryBronze(),
    dragonDanbi: buildDragonDanbi(),
    courtyardPaving: buildCourtyardPaving(),
    plaquePalace: buildImperialPlaqueTexture('凌霄宝殿', '#243a5e'),
    plaqueGate: buildImperialPlaqueTexture('南 天 门', '#7e1a14'),
    softGlow: buildSoftGlowTexture(),
    cloudPuff: buildCloudPuffTexture(),
  };
}
