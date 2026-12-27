import * as THREE from 'three';

export interface PBRMaterialMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

export interface StationTextureSuite {
  hull: PBRMaterialMaps;
  armor: PBRMaterialMaps;
  goldFoil: PBRMaterialMaps;
  solar: PBRMaterialMaps;
  habWindows: PBRMaterialMaps;
  cryoVault: PBRMaterialMaps;
  radiator: PBRMaterialMaps;
  mossPlate: PBRMaterialMaps;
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
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable');
  }
  return [canvas, ctx];
}

function heightCanvasToNormalCanvas(
  heightCanvas: HTMLCanvasElement,
  strength: number
): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const srcData = srcCtx.getImageData(0, 0, w, h).data;

  const [outCanvas, outCtx] = makeCanvas(w, h);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return srcData[(wy * w + wx) * 4] / 255;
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

      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildHullTextures(anisotropy: number): PBRMaterialMaps {
  const w = 1024;
  const h = 1024;
  const rand = mulberry32(1017);

  const [cCol, col] = makeCanvas(w, h);
  const [cHgt, hgt] = makeCanvas(w, h);
  const [cRgh, rgh] = makeCanvas(w, h);

  // Base ceramic thermal off-white
  col.fillStyle = '#d8dee6';
  col.fillRect(0, 0, w, h);
  hgt.fillStyle = '#c8c8c8';
  hgt.fillRect(0, 0, w, h);
  rgh.fillStyle = '#8b8b8b'; // ~0.54 roughness
  rgh.fillRect(0, 0, w, h);

  // Ceramic tile grid with subtle value variation & thermal weathering
  const cols = 8;
  const rows = 8;
  const tw = w / cols;
  const th = h / rows;

  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const x = gx * tw;
      const y = gy * th;
      const tone = 210 + Math.floor((rand() - 0.5) * 24);
      const warmShift = Math.floor((rand() - 0.5) * 8);
      col.fillStyle = `rgb(${tone + warmShift}, ${tone + 2}, ${tone + 6})`;
      col.fillRect(x + 2, y + 2, tw - 4, th - 4);

      // Subtle micro-scorch along edge
      if (rand() < 0.38) {
        const grad = col.createLinearGradient(x, y, x, y + th * 0.45);
        grad.addColorStop(0, 'rgba(42, 46, 54, 0.16)');
        grad.addColorStop(1, 'rgba(42, 46, 54, 0)');
        col.fillStyle = grad;
        col.fillRect(x + 2, y + 2, tw - 4, th * 0.45);
      }

      // Height panel elevation
      const hVal = 192 + Math.floor((rand() - 0.5) * 18);
      hgt.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      hgt.fillRect(x + 3, y + 3, tw - 6, th - 6);

      // Roughness per panel
      const rVal = 128 + Math.floor((rand() - 0.5) * 34);
      rgh.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rgh.fillRect(x + 3, y + 3, tw - 6, th - 6);

      // Corner rivets
      const inset = 9;
      const rivets = [
        [x + inset, y + inset],
        [x + tw - inset, y + inset],
        [x + inset, y + th - inset],
        [x + tw - inset, y + th - inset],
      ];
      for (const [rx, ry] of rivets) {
        col.fillStyle = 'rgba(72, 82, 96, 0.55)';
        col.beginPath();
        col.arc(rx, ry, 2.2, 0, Math.PI * 2);
        col.fill();

        hgt.fillStyle = '#ffffff';
        hgt.beginPath();
        hgt.arc(rx, ry, 2.2, 0, Math.PI * 2);
        hgt.fill();

        rgh.fillStyle = '#484848';
        rgh.beginPath();
        rgh.arc(rx, ry, 2.2, 0, Math.PI * 2);
        rgh.fill();
      }
    }
  }

  // Deep recessed panel seam grooves
  col.strokeStyle = '#3c4552';
  col.lineWidth = 3.5;
  hgt.strokeStyle = '#242424';
  hgt.lineWidth = 4;
  rgh.strokeStyle = '#505050';
  rgh.lineWidth = 3.5;

  for (let i = 0; i <= cols; i++) {
    const x = i * tw;
    col.beginPath();
    col.moveTo(x, 0);
    col.lineTo(x, h);
    col.stroke();
    hgt.beginPath();
    hgt.moveTo(x, 0);
    hgt.lineTo(x, h);
    hgt.stroke();
    rgh.beginPath();
    rgh.moveTo(x, 0);
    rgh.lineTo(x, h);
    rgh.stroke();
  }
  for (let j = 0; j <= rows; j++) {
    const y = j * th;
    col.beginPath();
    col.moveTo(0, y);
    col.lineTo(w, y);
    col.stroke();
    hgt.beginPath();
    hgt.moveTo(0, y);
    hgt.lineTo(w, y);
    hgt.stroke();
    rgh.beginPath();
    rgh.moveTo(0, y);
    rgh.lineTo(w, y);
    rgh.stroke();
  }

  // Dark slate technical sub-panels & inspection hatches
  const darkPanels = [
    [1, 1],
    [5, 2],
    [2, 5],
    [6, 6],
  ];
  for (const [gx, gy] of darkPanels) {
    const x = gx * tw + 12;
    const y = gy * th + 16;
    const pw = tw - 24;
    const ph = th - 32;
    col.fillStyle = '#333b47';
    col.fillRect(x, y, pw, ph);
    col.strokeStyle = '#5a6575';
    col.lineWidth = 2;
    col.strokeRect(x + 3, y + 3, pw - 6, ph - 6);

    hgt.fillStyle = '#707070';
    hgt.fillRect(x, y, pw, ph);
    rgh.fillStyle = '#5c5c5c';
    rgh.fillRect(x, y, pw, ph);
  }

  // Aerospace UEGC vermilion & charcoal technical stripe band
  col.fillStyle = '#d44b24';
  col.fillRect(0, th * 3 + 14, w, 16);
  col.fillStyle = '#242a34';
  col.fillRect(0, th * 3 + 32, w, 7);

  // Hazard chevrons on one bay
  col.save();
  col.beginPath();
  col.rect(tw * 4 + 6, th * 4 + 8, tw - 12, 20);
  col.clip();
  col.fillStyle = '#d89b28';
  col.fillRect(tw * 4 + 6, th * 4 + 8, tw - 12, 20);
  col.fillStyle = '#1f252e';
  for (let sx = -24; sx < tw + 24; sx += 18) {
    col.beginPath();
    col.moveTo(tw * 4 + sx, th * 4 + 8);
    col.lineTo(tw * 4 + sx + 9, th * 4 + 8);
    col.lineTo(tw * 4 + sx - 4, th * 4 + 28);
    col.lineTo(tw * 4 + sx - 13, th * 4 + 28);
    col.closePath();
    col.fill();
  }
  col.restore();

  // Crisp stenciled serial markings: CN-01, UEGC, UEG-NAV
  col.fillStyle = '#202833';
  col.font = '700 44px monospace';
  col.fillText('UEGC', tw * 0.25, th * 2.66);
  col.font = '700 38px monospace';
  col.fillText('CN-01', tw * 3.15, th * 1.65);
  col.font = '700 32px monospace';
  col.fillText('UEG-NAV', tw * 5.08, th * 5.64);
  col.fillStyle = '#c9441e';
  col.font = '700 22px monospace';
  col.fillText('SEC-04 // ISS', tw * 0.28, th * 6.55);

  // Subtle dust/micrometeoroid pitting
  for (let i = 0; i < 420; i++) {
    const px = rand() * w;
    const py = rand() * h;
    const rad = 0.8 + rand() * 2.1;
    col.fillStyle = `rgba(38, 44, 54, ${0.06 + rand() * 0.14})`;
    col.beginPath();
    col.arc(px, py, rad, 0, Math.PI * 2);
    col.fill();
  }

  const cNorm = heightCanvasToNormalCanvas(cHgt, 2.2);
  return {
    map: finalizeTexture(cCol, anisotropy, true),
    normalMap: finalizeTexture(cNorm, anisotropy, false),
    roughnessMap: finalizeTexture(cRgh, anisotropy, false),
  };
}

function buildArmorTextures(anisotropy: number): PBRMaterialMaps {
  const w = 512;
  const h = 512;
  const rand = mulberry32(2029);

  const [cCol, col] = makeCanvas(w, h);
  const [cHgt, hgt] = makeCanvas(w, h);
  const [cRgh, rgh] = makeCanvas(w, h);

  col.fillStyle = '#2d3542';
  col.fillRect(0, 0, w, h);
  hgt.fillStyle = '#909090';
  hgt.fillRect(0, 0, w, h);
  rgh.fillStyle = '#626262';
  rgh.fillRect(0, 0, w, h);

  // Brushed titanium directional grain
  for (let i = 0; i < 1600; i++) {
    const y = rand() * h;
    const x = rand() * w;
    const len = 18 + rand() * 88;
    const v = 38 + Math.floor(rand() * 34);
    col.fillStyle = `rgba(${v}, ${v + 7}, ${v + 16}, 0.25)`;
    col.fillRect(x, y, len, 1.2);
    const rv = 70 + Math.floor(rand() * 55);
    rgh.fillStyle = `rgba(${rv}, ${rv}, ${rv}, 0.28)`;
    rgh.fillRect(x, y, len, 1.4);
  }

  // Heavy structural armor ribs & bolted plates
  const grid = 4;
  const step = w / grid;
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const x = gx * step;
      const y = gy * step;
      const shade = 44 + Math.floor((rand() - 0.5) * 14);
      col.fillStyle = `rgb(${shade}, ${shade + 7}, ${shade + 15})`;
      col.fillRect(x + 4, y + 4, step - 8, step - 8);

      col.strokeStyle = 'rgba(130, 146, 168, 0.22)';
      col.lineWidth = 1.5;
      col.strokeRect(x + 6, y + 6, step - 12, step - 12);

      hgt.fillStyle = '#b4b4b4';
      hgt.fillRect(x + 5, y + 5, step - 10, step - 10);

      // Recessed louver vents on alternating plates
      if ((gx + gy) % 2 === 0) {
        for (let k = 0; k < 5; k++) {
          const ly = y + 20 + k * 14;
          col.fillStyle = '#181e26';
          col.fillRect(x + 18, ly, step - 36, 5);
          hgt.fillStyle = '#303030';
          hgt.fillRect(x + 18, ly, step - 36, 5);
        }
      }
    }
  }

  col.strokeStyle = '#151a22';
  col.lineWidth = 4;
  hgt.strokeStyle = '#202020';
  hgt.lineWidth = 4;
  for (let i = 0; i <= grid; i++) {
    const p = i * step;
    col.beginPath();
    col.moveTo(p, 0);
    col.lineTo(p, h);
    col.stroke();
    col.beginPath();
    col.moveTo(0, p);
    col.lineTo(w, p);
    col.stroke();

    hgt.beginPath();
    hgt.moveTo(p, 0);
    hgt.lineTo(p, h);
    hgt.stroke();
    hgt.beginPath();
    hgt.moveTo(0, p);
    hgt.lineTo(w, p);
    hgt.stroke();
  }

  const cNorm = heightCanvasToNormalCanvas(cHgt, 2.5);
  return {
    map: finalizeTexture(cCol, anisotropy, true),
    normalMap: finalizeTexture(cNorm, anisotropy, false),
    roughnessMap: finalizeTexture(cRgh, anisotropy, false),
  };
}

function buildGoldFoilTextures(anisotropy: number): PBRMaterialMaps {
  const w = 512;
  const h = 512;
  const rand = mulberry32(3041);

  const [cCol, col] = makeCanvas(w, h);
  const [cHgt, hgt] = makeCanvas(w, h);
  const [cRgh, rgh] = makeCanvas(w, h);

  // Tileable faceted Kapton crinkle via Voronoi cell ridges
  const cells = 28;
  const pts: Array<[number, number, number]> = [];
  for (let i = 0; i < cells; i++) {
    pts.push([rand(), rand(), 0.72 + rand() * 0.28]);
  }

  const colImg = col.createImageData(w, h);
  const hgtImg = hgt.createImageData(w, h);
  const rghImg = rgh.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const ny = y / h;
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      let d1 = 999;
      let d2 = 999;
      let facetTone = 0.85;

      for (let i = 0; i < pts.length; i++) {
        let dx = nx - pts[i][0];
        let dy = ny - pts[i][1];
        if (dx > 0.5) dx -= 1;
        if (dx < -0.5) dx += 1;
        if (dy > 0.5) dy -= 1;
        if (dy < -0.5) dy += 1;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          facetTone = pts[i][2];
        } else if (d < d2) {
          d2 = d;
        }
      }

      const crease = Math.min(1, (d2 - d1) * 14.0);
      const microWave =
        0.5 +
        0.5 * Math.sin(nx * Math.PI * 18 + ny * Math.PI * 10 + facetTone * 6.0) *
          Math.cos(ny * Math.PI * 16 - nx * Math.PI * 8);

      const heightVal = Math.max(
        0,
        Math.min(1, 0.25 + 0.52 * crease + 0.23 * microWave * facetTone)
      );

      // Rich gold-amber Kapton MLI palette
      const rC = Math.min(255, Math.round((198 + 52 * heightVal) * facetTone));
      const gC = Math.min(255, Math.round((132 + 64 * heightVal) * facetTone));
      const bC = Math.min(255, Math.round((24 + 42 * heightVal) * facetTone));

      const roughVal = Math.round((0.18 + (1 - crease) * 0.24) * 255);
      const hByte = Math.round(heightVal * 255);

      const idx = (y * w + x) * 4;
      colImg.data[idx] = rC;
      colImg.data[idx + 1] = gC;
      colImg.data[idx + 2] = bC;
      colImg.data[idx + 3] = 255;

      hgtImg.data[idx] = hByte;
      hgtImg.data[idx + 1] = hByte;
      hgtImg.data[idx + 2] = hByte;
      hgtImg.data[idx + 3] = 255;

      rghImg.data[idx] = roughVal;
      rghImg.data[idx + 1] = roughVal;
      rghImg.data[idx + 2] = roughVal;
      rghImg.data[idx + 3] = 255;
    }
  }

  col.putImageData(colImg, 0, 0);
  hgt.putImageData(hgtImg, 0, 0);
  rgh.putImageData(rghImg, 0, 0);

  // Subtle MLI tape seam lines
  col.strokeStyle = 'rgba(135, 86, 18, 0.48)';
  col.lineWidth = 2;
  col.strokeRect(1, 1, w - 2, h - 2);
  col.beginPath();
  col.moveTo(0, h / 2);
  col.lineTo(w, h / 2);
  col.stroke();

  const cNorm = heightCanvasToNormalCanvas(cHgt, 4.4);
  return {
    map: finalizeTexture(cCol, anisotropy, true, 2, 2),
    normalMap: finalizeTexture(cNorm, anisotropy, false, 2, 2),
    roughnessMap: finalizeTexture(cRgh, anisotropy, false, 2, 2),
  };
}

function buildSolarTextures(anisotropy: number): PBRMaterialMaps {
  const w = 1024;
  const h = 512;
  const rand = mulberry32(4051);

  const [cCol, col] = makeCanvas(w, h);
  const [cHgt, hgt] = makeCanvas(w, h);
  const [cRgh, rgh] = makeCanvas(w, h);

  // Dark anodized structural backing
  col.fillStyle = '#09101d';
  col.fillRect(0, 0, w, h);
  hgt.fillStyle = '#383838';
  hgt.fillRect(0, 0, w, h);
  rgh.fillStyle = '#a8a8a8';
  rgh.fillRect(0, 0, w, h);

  const cols = 16;
  const rows = 8;
  const cw = w / cols;
  const ch = h / rows;

  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const x = gx * cw + 3;
      const y = gy * ch + 3;
      const pw = cw - 6;
      const ph = ch - 6;

      // Deep navy-cobalt monocrystalline silicon wafer with subtle cell sheen variance
      const shift = Math.floor((rand() - 0.5) * 18);
      const grad = col.createLinearGradient(x, y, x + pw, y + ph);
      grad.addColorStop(0, `rgb(${12 + shift}, ${28 + shift}, ${68 + shift})`);
      grad.addColorStop(0.5, `rgb(${18 + shift}, ${42 + shift}, ${96 + shift})`);
      grad.addColorStop(1, `rgb(${10 + shift}, ${24 + shift}, ${62 + shift})`);
      col.fillStyle = grad;
      col.fillRect(x, y, pw, ph);

      // Subtle beveled cell corners (characteristic of real aerospace solar cells)
      col.fillStyle = '#b98336';
      col.fillRect(x, y, 3, 3);
      col.fillRect(x + pw - 3, y + ph - 3, 3, 3);

      // Fine silver-blue micro-finger traces
      col.strokeStyle = 'rgba(120, 168, 224, 0.22)';
      col.lineWidth = 1;
      for (let fy = y + 6; fy < y + ph - 3; fy += 6) {
        col.beginPath();
        col.moveTo(x + 2, fy);
        col.lineTo(x + pw - 2, fy);
        col.stroke();
      }

      // Gold-copper vertical busbar interconnects
      col.fillStyle = '#d39a3e';
      col.fillRect(x + pw * 0.32, y, 2.2, ph);
      col.fillRect(x + pw * 0.68, y, 2.2, ph);

      // Height & glossy silicon roughness
      hgt.fillStyle = '#d0d0d0';
      hgt.fillRect(x, y, pw, ph);
      hgt.fillStyle = '#ececec';
      hgt.fillRect(x + pw * 0.32, y, 2.2, ph);
      hgt.fillRect(x + pw * 0.68, y, 2.2, ph);

      rgh.fillStyle = '#222222'; // Ultra-glossy silicon wafer (0.13)
      rgh.fillRect(x, y, pw, ph);
      rgh.fillStyle = '#525252'; // Satin copper busbars
      rgh.fillRect(x + pw * 0.32, y, 2.2, ph);
      rgh.fillRect(x + pw * 0.68, y, 2.2, ph);
    }
  }

  // Heavy gold-copper module frame busbar rails every 4 columns & 4 rows
  col.fillStyle = '#c48a32';
  for (let i = 0; i <= cols; i += 4) {
    col.fillRect(i * cw - 2, 0, 4, h);
  }
  for (let j = 0; j <= rows; j += 4) {
    col.fillRect(0, j * ch - 2, w, 4);
  }

  const cNorm = heightCanvasToNormalCanvas(cHgt, 2.4);
  return {
    map: finalizeTexture(cCol, anisotropy, true, 3, 1),
    normalMap: finalizeTexture(cNorm, anisotropy, false, 3, 1),
    roughnessMap: finalizeTexture(cRgh, anisotropy, false, 3, 1),
  };
}

function buildHabWindowTextures(anisotropy: number): PBRMaterialMaps {
  const w = 1024;
  const h = 256;
  const rand = mulberry32(5077);

  const [cCol, col] = makeCanvas(w, h);
  const [cHgt, hgt] = makeCanvas(w, h);
  const [cRgh, rgh] = makeCanvas(w, h);
  const [cEmi, emi] = makeCanvas(w, h);

  // Outer ceramic frame
  col.fillStyle = '#cdd5df';
  col.fillRect(0, 0, w, h);
  hgt.fillStyle = '#d4d4d4';
  hgt.fillRect(0, 0, w, h);
  rgh.fillStyle = '#828282';
  rgh.fillRect(0, 0, w, h);
  emi.fillStyle = '#000000';
  emi.fillRect(0, 0, w, h);

  // Dark recessed architectural corridor channel (2 deck tiers!)
  const decks = [
    { y: 34, h: 82 },
    { y: 140, h: 82 },
  ];

  for (const deck of decks) {
    col.fillStyle = '#181e28';
    col.fillRect(0, deck.y - 6, w, deck.h + 12);
    hgt.fillStyle = '#383838';
    hgt.fillRect(0, deck.y - 4, w, deck.h + 8);
    rgh.fillStyle = '#161616'; // glossy glass panes
    rgh.fillRect(0, deck.y, w, deck.h);

    const bays = 32;
    const bw = w / bays;
    for (let i = 0; i < bays; i++) {
      const bx = i * bw + 4;
      const pw = bw - 8;
      const litRoll = rand();

      if (litRoll > 0.14) {
        // Warm tungsten-amber civic & habitation corridor interiors
        const warmChoices = ['#ffca7a', '#ffad4d', '#ffe0a8', '#ff9838'];
        const accentChoice = litRoll > 0.92 ? '#8be0ff' : warmChoices[Math.floor(rand() * warmChoices.length)];

        // Subtle vertical gradient inside cabin room (ceiling strips brightest)
        const grad = emi.createLinearGradient(bx, deck.y, bx, deck.y + deck.h);
        grad.addColorStop(0, accentChoice);
        grad.addColorStop(0.55, accentChoice);
        grad.addColorStop(1, '#7a4518');

        emi.fillStyle = grad;
        emi.fillRect(bx, deck.y + 4, pw, deck.h - 8);

        col.fillStyle = accentChoice;
        col.fillRect(bx, deck.y + 4, pw, deck.h - 8);

        // Interior structural deck shelf / silhouette hint
        if (rand() < 0.55) {
          emi.fillStyle = 'rgba(18, 14, 12, 0.58)';
          emi.fillRect(bx, deck.y + deck.h * 0.62, pw, 8);
        }
      } else {
        // Dimly lit observation bay
        col.fillStyle = '#1d2736';
        col.fillRect(bx, deck.y + 4, pw, deck.h - 8);
        emi.fillStyle = '#221a12';
        emi.fillRect(bx, deck.y + 4, pw, deck.h - 8);
      }

      // Vertical mullions
      col.fillStyle = '#343d4b';
      col.fillRect(i * bw, deck.y - 4, 4, deck.h + 8);
      hgt.fillStyle = '#c8c8c8';
      hgt.fillRect(i * bw, deck.y - 4, 4, deck.h + 8);
      emi.fillStyle = '#000000';
      emi.fillRect(i * bw, deck.y - 4, 4, deck.h + 8);
    }
  }

  // Center structural divider stripe with subtle vermilion safety trim
  col.fillStyle = '#3b4452';
  col.fillRect(0, 124, w, 10);
  col.fillStyle = '#d44b24';
  col.fillRect(0, 127, w, 3);

  const cNorm = heightCanvasToNormalCanvas(cHgt, 2.2);
  return {
    map: finalizeTexture(cCol, anisotropy, true, 6, 1),
    normalMap: finalizeTexture(cNorm, anisotropy, false, 6, 1),
    roughnessMap: finalizeTexture(cRgh, anisotropy, false, 6, 1),
    emissiveMap: finalizeTexture(cEmi, anisotropy, true, 6, 1),
  };
}

function buildCryoVaultTextures(anisotropy: number): PBRMaterialMaps {
  const w = 1024;
  const h = 256;
  const rand = mulberry32(6089);

  const [cCol, col] = makeCanvas(w, h);
  const [cHgt, hgt] = makeCanvas(w, h);
  const [cRgh, rgh] = makeCanvas(w, h);
  const [cEmi, emi] = makeCanvas(w, h);

  col.fillStyle = '#c2ccd8';
  col.fillRect(0, 0, w, h);
  hgt.fillStyle = '#bcbcbc';
  hgt.fillRect(0, 0, w, h);
  rgh.fillStyle = '#787878';
  rgh.fillRect(0, 0, w, h);
  emi.fillStyle = '#000000';
  emi.fillRect(0, 0, w, h);

  const vaults = 12;
  const vw = w / vaults;

  for (let i = 0; i < vaults; i++) {
    const x = i * vw;
    // Recessed slate cryo-vault door bay
    col.fillStyle = '#374252';
    col.fillRect(x + 8, 22, vw - 16, h - 44);
    col.fillStyle = '#cdd6e2';
    col.fillRect(x + 14, 34, vw - 28, h - 76);

    hgt.fillStyle = '#606060';
    hgt.fillRect(x + 8, 22, vw - 16, h - 44);
    hgt.fillStyle = '#dedede';
    hgt.fillRect(x + 14, 34, vw - 28, h - 76);

    // Cryo vault ribs
    col.strokeStyle = '#475365';
    col.lineWidth = 2.5;
    col.strokeRect(x + 14, 34, vw - 28, h - 76);

    // Serial stencil
    col.fillStyle = '#253040';
    col.font = '700 18px monospace';
    col.fillText(`ARK-${String(i + 1).padStart(2, '0')}`, x + 18, 66);

    // Cool ice-blue status indicator strips & telemetry LEDs
    const stripColor = rand() > 0.12 ? '#59d6ff' : '#9eeeff';
    col.fillStyle = stripColor;
    col.fillRect(x + 16, h - 38, vw - 32, 9);
    col.fillRect(x + 18, 86, vw - 36, 5);

    emi.fillStyle = stripColor;
    emi.fillRect(x + 16, h - 38, vw - 32, 9);
    emi.fillRect(x + 18, 86, vw - 36, 5);

    // Small cryo telemetry bars
    for (let k = 0; k < 4; k++) {
      if (rand() > 0.2) {
        emi.fillStyle = '#8ce8ff';
        emi.fillRect(x + 20 + k * 12, 112, 7, 16);
      }
    }
  }

  const cNorm = heightCanvasToNormalCanvas(cHgt, 2.2);
  return {
    map: finalizeTexture(cCol, anisotropy, true, 4, 1),
    normalMap: finalizeTexture(cNorm, anisotropy, false, 4, 1),
    roughnessMap: finalizeTexture(cRgh, anisotropy, false, 4, 1),
    emissiveMap: finalizeTexture(cEmi, anisotropy, true, 4, 1),
  };
}

function buildRadiatorTextures(anisotropy: number): PBRMaterialMaps {
  const w = 512;
  const h = 512;

  const [cCol, col] = makeCanvas(w, h);
  const [cHgt, hgt] = makeCanvas(w, h);
  const [cRgh, rgh] = makeCanvas(w, h);
  const [cEmi, emi] = makeCanvas(w, h);

  col.fillStyle = '#1b1d22';
  col.fillRect(0, 0, w, h);
  hgt.fillStyle = '#404040';
  hgt.fillRect(0, 0, w, h);
  rgh.fillStyle = '#707070';
  rgh.fillRect(0, 0, w, h);
  emi.fillStyle = '#000000';
  emi.fillRect(0, 0, w, h);

  // Horizontal molten-salt cooling fins with radial thermal gradient (U = 0 root hot -> U = 1 tip cooler)
  const channels = 24;
  const ch = h / channels;
  for (let i = 0; i < channels; i++) {
    const y = i * ch;
    const gradCol = col.createLinearGradient(0, y, w, y);
    gradCol.addColorStop(0, '#5a2315');
    gradCol.addColorStop(0.5, '#3b1914');
    gradCol.addColorStop(1, '#201516');
    col.fillStyle = gradCol;
    col.fillRect(0, y + 3, w, ch - 6);

    const gradEmi = emi.createLinearGradient(0, y, w, y);
    gradEmi.addColorStop(0.0, '#ff8e38');
    gradEmi.addColorStop(0.32, '#f04618');
    gradEmi.addColorStop(0.7, '#a81c0c');
    gradEmi.addColorStop(1.0, '#4a0b06');
    emi.fillStyle = gradEmi;
    emi.fillRect(6, y + 4, w - 12, ch - 8);

    hgt.fillStyle = '#c8c8c8';
    hgt.fillRect(0, y + 3, w, ch - 6);
  }

  // Structural titanium cross ribs blocking glow cleanly
  for (let gx = 0; gx <= 4; gx++) {
    const x = gx * (w / 4) - 4;
    col.fillStyle = '#2b313c';
    col.fillRect(x, 0, 8, h);
    emi.fillStyle = '#000000';
    emi.fillRect(x, 0, 8, h);
    hgt.fillStyle = '#f0f0f0';
    hgt.fillRect(x, 0, 8, h);
  }

  const cNorm = heightCanvasToNormalCanvas(cHgt, 2.6);
  return {
    map: finalizeTexture(cCol, anisotropy, true),
    normalMap: finalizeTexture(cNorm, anisotropy, false),
    roughnessMap: finalizeTexture(cRgh, anisotropy, false),
    emissiveMap: finalizeTexture(cEmi, anisotropy, true),
  };
}

function buildMossPlateTextures(anisotropy: number): PBRMaterialMaps {
  const w = 512;
  const h = 512;

  const [cCol, col] = makeCanvas(w, h);
  const [cHgt, hgt] = makeCanvas(w, h);
  const [cRgh, rgh] = makeCanvas(w, h);
  const [cEmi, emi] = makeCanvas(w, h);

  col.fillStyle = '#1b2028';
  col.fillRect(0, 0, w, h);
  hgt.fillStyle = '#888888';
  hgt.fillRect(0, 0, w, h);
  rgh.fillStyle = '#484848';
  rgh.fillRect(0, 0, w, h);
  emi.fillStyle = '#000000';
  emi.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h / 2;

  // Concentric machined optical bezel tick marks
  for (let r = 135; r <= 235; r += 26) {
    col.strokeStyle = r === 187 ? '#6c7788' : '#353e4c';
    col.lineWidth = r === 187 ? 3 : 2;
    col.beginPath();
    col.arc(cx, cy, r, 0, Math.PI * 2);
    col.stroke();

    hgt.strokeStyle = '#d4d4d4';
    hgt.lineWidth = 3;
    hgt.beginPath();
    hgt.arc(cx, cy, r, 0, Math.PI * 2);
    hgt.stroke();
  }

  // Precision radial vernier ticks
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const major = i % 5 === 0;
    const r0 = major ? 196 : 204;
    const r1 = 222;
    col.strokeStyle = major ? '#a8b6c8' : '#556173';
    col.lineWidth = major ? 2.5 : 1.3;
    col.beginPath();
    col.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    col.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    col.stroke();
  }

  // MOSS 550W stenciled header & footer on bezel
  col.fillStyle = '#dbe4ef';
  col.font = '700 24px monospace';
  col.textAlign = 'center';
  col.fillText('550W · MOSS', cx, 58);
  col.font = '600 16px monospace';
  col.fillStyle = '#e8562a';
  col.fillText('UEGC QUANTUM CORE', cx, h - 42);

  // Subtle glowing micro-telemetry LEDs around rim
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const lx = cx + Math.cos(a) * 168;
    const ly = cy + Math.sin(a) * 168;
    const isRed = i % 3 === 0;
    emi.fillStyle = isRed ? '#ff3a1f' : '#45caff';
    emi.beginPath();
    emi.arc(lx, ly, 3.2, 0, Math.PI * 2);
    emi.fill();
  }

  const cNorm = heightCanvasToNormalCanvas(cHgt, 2.0);
  return {
    map: finalizeTexture(cCol, anisotropy, true),
    normalMap: finalizeTexture(cNorm, anisotropy, false),
    roughnessMap: finalizeTexture(cRgh, anisotropy, false),
    emissiveMap: finalizeTexture(cEmi, anisotropy, true),
  };
}

export function createStationTextures(
  renderer: THREE.WebGLRenderer
): StationTextureSuite {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return {
    hull: buildHullTextures(anisotropy),
    armor: buildArmorTextures(anisotropy),
    goldFoil: buildGoldFoilTextures(anisotropy),
    solar: buildSolarTextures(anisotropy),
    habWindows: buildHabWindowTextures(anisotropy),
    cryoVault: buildCryoVaultTextures(anisotropy),
    radiator: buildRadiatorTextures(anisotropy),
    mossPlate: buildMossPlateTextures(anisotropy),
  };
}
