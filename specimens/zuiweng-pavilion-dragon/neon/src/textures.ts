import * as THREE from 'three';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap?: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

// Deterministic hash for procedural texture generation (zero Math.random variance)
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to create 2D canvas context');
  return [canvas, ctx];
}

function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.8): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;
  const [nCanvas, nCtx] = makeCanvas(w, h);
  const dst = nCtx.createImageData(w, h);
  const out = dst.data;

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
      out[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }
  nCtx.putImageData(dst, 0, 0);
  return nCanvas;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  wrapS: THREE.Wrapping = THREE.RepeatWrapping,
  wrapT: THREE.Wrapping = THREE.RepeatWrapping
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Rich Celestial Eastern Dragon Scales & Ventral Belly Plates PBR Set
 * U wraps around circumference:
 *   - u ∈ [0.36, 0.64] => Ventral Belly (ribbed warm burnished-gold & bronze armored plates)
 *   - elsewhere => Overlapping Celadon-Azure, Jade-Emerald & Imperial-Gold rimmed scales!
 */
export function createDragonScaleTextures(): PBRTextureSet {
  const w = 1024;
  const h = 1024;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [hCanvas, hCtx] = makeCanvas(w, h);
  const [rCanvas, rCtx] = makeCanvas(w, h);
  const [mCanvas, mCtx] = makeCanvas(w, h);
  const [eCanvas, eCtx] = makeCanvas(w, h);

  // Base fill: deep jade-celadon shadow
  cCtx.fillStyle = '#0e3640';
  cCtx.fillRect(0, 0, w, h);
  hCtx.fillStyle = '#383838';
  hCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#707070';
  rCtx.fillRect(0, 0, w, h);
  mCtx.fillStyle = '#606060';
  mCtx.fillRect(0, 0, w, h);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  // 1) Draw overlapping imbricated dragon scales across the whole map
  const cols = 18;
  const rows = 26;
  const cellW = w / cols;
  const cellH = h / rows;

  for (let row = -1; row <= rows + 1; row++) {
    const offsetX = (row % 2) * (cellW * 0.5);
    for (let col = -1; col <= cols + 1; col++) {
      const cx = col * cellW + offsetX;
      const cy = row * cellH;
      const uNorm = (((cx / w) % 1) + 1) % 1;
      const n = hash2(col * 3.1, row * 5.7);

      // Distance from dorsal spine (u=0 or u=1) to flank
      const dorsalFactor = Math.max(0, 1.0 - Math.min(uNorm, 1.0 - uNorm) * 4.2);

      // Scale shape (pointed leaf-like overlapping dragon scale)
      const rx = cellW * 0.56;
      const ry = cellH * 0.72;

      const drawScalePath = (ctx: CanvasRenderingContext2D) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - ry * 0.78);
        ctx.bezierCurveTo(cx + rx * 0.92, cy - ry * 0.35, cx + rx, cy + ry * 0.35, cx, cy + ry * 0.92);
        ctx.bezierCurveTo(cx - rx, cy + ry * 0.35, cx - rx * 0.92, cy - ry * 0.35, cx, cy - ry * 0.78);
        ctx.closePath();
      };

      // Color gradient: rich celadon-azure to emerald-jade with burnished gold tip!
      const grad = cCtx.createRadialGradient(cx, cy - ry * 0.12, rx * 0.08, cx, cy + ry * 0.1, ry * 1.05);
      if (dorsalFactor > 0.45 && n > 0.35) {
        // Dorsal ridge gold-flecked celadon scales
        grad.addColorStop(0, '#5be0cc');
        grad.addColorStop(0.45, '#258784');
        grad.addColorStop(0.8, '#144b57');
        grad.addColorStop(1, '#d9aa42');
      } else {
        const tealShift = Math.floor(n * 22);
        grad.addColorStop(0, `rgb(${68 + tealShift}, ${202 + Math.floor(n * 18)}, ${186 + Math.floor(n * 22)})`);
        grad.addColorStop(0.42, `rgb(${26 + Math.floor(n * 14)}, ${134 + tealShift}, ${134 + Math.floor(n * 16)})`);
        grad.addColorStop(0.84, `rgb(${12 + Math.floor(n * 8)}, ${62 + Math.floor(n * 14)}, ${78 + Math.floor(n * 16)})`);
        grad.addColorStop(1, '#082530');
      }

      drawScalePath(cCtx);
      cCtx.fillStyle = grad;
      cCtx.fill();

      // Burnished imperial-gold scale rim & central keel vein
      cCtx.strokeStyle = dorsalFactor > 0.3 ? 'rgba(242, 198, 92, 0.85)' : 'rgba(222, 178, 78, 0.56)';
      cCtx.lineWidth = 2.4;
      cCtx.stroke();

      // Central keel highlight on each scale
      cCtx.beginPath();
      cCtx.moveTo(cx, cy - ry * 0.45);
      cCtx.lineTo(cx, cy + ry * 0.62);
      cCtx.strokeStyle = 'rgba(130, 238, 224, 0.35)';
      cCtx.lineWidth = 1.6;
      cCtx.stroke();

      // Height map (convex scale dome + sharp overlapping rim)
      const hGrad = hCtx.createRadialGradient(cx, cy - ry * 0.05, rx * 0.05, cx, cy + ry * 0.15, ry * 0.95);
      hGrad.addColorStop(0, '#f0f0f0');
      hGrad.addColorStop(0.65, '#a8a8a8');
      hGrad.addColorStop(0.92, '#5a5a5a');
      hGrad.addColorStop(1, '#1e1e1e');
      drawScalePath(hCtx);
      hCtx.fillStyle = hGrad;
      hCtx.fill();

      // Roughness map (glossy smooth scale centers, rougher edges)
      drawScalePath(rCtx);
      rCtx.fillStyle = dorsalFactor > 0.4 ? '#363636' : '#4a4a4a';
      rCtx.fill();
      rCtx.strokeStyle = '#999999';
      rCtx.lineWidth = 2.2;
      rCtx.stroke();

      // Metalness map (gold rims & jade iridescence metallic sheen)
      drawScalePath(mCtx);
      mCtx.fillStyle = dorsalFactor > 0.4 ? '#9e9e9e' : '#787878';
      mCtx.fill();
      mCtx.strokeStyle = '#ececec';
      mCtx.lineWidth = 2.4;
      mCtx.stroke();

      // Subtle emissive cyan-gold vein along rim for magical moonlight glow
      if (dorsalFactor > 0.25 || n > 0.65) {
        drawScalePath(eCtx);
        eCtx.strokeStyle = dorsalFactor > 0.35 ? 'rgba(235, 185, 78, 0.55)' : 'rgba(68, 200, 188, 0.35)';
        eCtx.lineWidth = 2.0;
        eCtx.stroke();
      }
    }
  }

  // 2) Ventral Ribbed Golden Belly Plates along u ∈ [0.37, 0.63]
  const bellyStart = Math.floor(w * 0.365);
  const bellyEnd = Math.floor(w * 0.635);
  const bellyW = bellyEnd - bellyStart;
  const plateCount = 34;
  const plateH = h / plateCount;

  // Soft transition border between scales and belly plates
  for (let i = 0; i < plateCount; i++) {
    const py = i * plateH;
    const pGrad = cCtx.createLinearGradient(bellyStart, py, bellyStart, py + plateH);
    pGrad.addColorStop(0, '#a6762e');
    pGrad.addColorStop(0.18, '#e8c468');
    pGrad.addColorStop(0.5, '#f6dc8d');
    pGrad.addColorStop(0.84, '#cf9e44');
    pGrad.addColorStop(1, '#5e3c16');

    cCtx.fillStyle = pGrad;
    cCtx.fillRect(bellyStart, py, bellyW, plateH);

    // Horizontal shading across belly curvature (darker near scale seam)
    const edgeShade = cCtx.createLinearGradient(bellyStart, 0, bellyEnd, 0);
    edgeShade.addColorStop(0, 'rgba(18, 42, 46, 0.85)');
    edgeShade.addColorStop(0.14, 'rgba(205, 150, 56, 0.15)');
    edgeShade.addColorStop(0.5, 'rgba(255, 240, 186, 0.18)');
    edgeShade.addColorStop(0.86, 'rgba(205, 150, 56, 0.15)');
    edgeShade.addColorStop(1, 'rgba(18, 42, 46, 0.85)');
    cCtx.fillStyle = edgeShade;
    cCtx.fillRect(bellyStart, py, bellyW, plateH);

    // Plate height ridge
    const hpGrad = hCtx.createLinearGradient(0, py, 0, py + plateH);
    hpGrad.addColorStop(0, '#323232');
    hpGrad.addColorStop(0.28, '#dcdcdc');
    hpGrad.addColorStop(0.76, '#b0b0b0');
    hpGrad.addColorStop(1, '#1c1c1c');
    hCtx.fillStyle = hpGrad;
    hCtx.fillRect(bellyStart + 10, py, bellyW - 20, plateH);

    // Metallic burnished gold belly plates
    rCtx.fillStyle = '#484848';
    rCtx.fillRect(bellyStart + 10, py, bellyW - 20, plateH - 2);
    mCtx.fillStyle = '#cfcfcf';
    mCtx.fillRect(bellyStart + 10, py, bellyW - 20, plateH - 2);
    eCtx.fillStyle = 'rgba(235, 182, 74, 0.22)';
    eCtx.fillRect(bellyStart + 16, py + plateH * 0.25, bellyW - 32, plateH * 0.45);
  }

  const nCanvas = heightToNormalCanvas(hCanvas, 3.6);
  return {
    map: finalizeTexture(cCanvas, true, 1, 9),
    normalMap: finalizeTexture(nCanvas, false, 1, 9),
    roughnessMap: finalizeTexture(rCanvas, false, 1, 9),
    metalnessMap: finalizeTexture(mCanvas, false, 1, 9),
    emissiveMap: finalizeTexture(eCanvas, true, 1, 9),
  };
}

/**
 * Weathered Song-Ming Charcoal-Ink & Celadon Glazed Roof Tiles PBR Set
 */
export function createRoofTileTextures(): PBRTextureSet {
  const w = 512;
  const h = 512;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [hCanvas, hCtx] = makeCanvas(w, h);
  const [rCanvas, rCtx] = makeCanvas(w, h);

  cCtx.fillStyle = '#242b31';
  cCtx.fillRect(0, 0, w, h);
  hCtx.fillStyle = '#444444';
  hCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#9a9a9a';
  rCtx.fillRect(0, 0, w, h);

  const cols = 16;
  const rows = 14;
  const cw = w / cols;
  const ch = h / rows;

  for (let col = 0; col < cols; col++) {
    const x = col * cw;
    // Concave pan tile (板瓦) + Convex cylinder tile (筒瓦)
    const panGrad = cCtx.createLinearGradient(x, 0, x + cw, 0);
    panGrad.addColorStop(0, '#182026');
    panGrad.addColorStop(0.24, '#2a373f');
    panGrad.addColorStop(0.46, '#3c4e56'); // subtle celadon glaze glint
    panGrad.addColorStop(0.7, '#222b32');
    panGrad.addColorStop(0.84, '#44575f'); // cylindrical ridge cap
    panGrad.addColorStop(1, '#171d22');
    cCtx.fillStyle = panGrad;
    cCtx.fillRect(x, 0, cw, h);

    const hGrad = hCtx.createLinearGradient(x, 0, x + cw, 0);
    hGrad.addColorStop(0, '#2c2c2c');
    hGrad.addColorStop(0.35, '#747474');
    hGrad.addColorStop(0.65, '#464646');
    hGrad.addColorStop(0.84, '#f2f2f2');
    hGrad.addColorStop(1, '#323232');
    hCtx.fillStyle = hGrad;
    hCtx.fillRect(x, 0, cw, h);

    const rGrad = rCtx.createLinearGradient(x, 0, x + cw, 0);
    rGrad.addColorStop(0, '#b5b5b5');
    rGrad.addColorStop(0.5, '#787878');
    rGrad.addColorStop(0.84, '#5a5a5a');
    rGrad.addColorStop(1, '#b5b5b5');
    rCtx.fillStyle = rGrad;
    rCtx.fillRect(x, 0, cw, h);

    // Horizontal overlapping tile lips + subtle mossy patina
    for (let row = 0; row < rows; row++) {
      const y = row * ch;
      const n = hash2(col * 7.3, row * 11.1);
      cCtx.fillStyle = 'rgba(8, 12, 16, 0.55)';
      cCtx.fillRect(x, y, cw, 3);
      cCtx.fillStyle = `rgba(90, 125, 118, ${0.08 + n * 0.14})`;
      cCtx.fillRect(x + 2, y + 3, cw - 4, ch * 0.35);

      // Subtle weathered moss fleck on select tiles
      if (n > 0.72) {
        cCtx.fillStyle = `rgba(88, 108, 62, ${(n - 0.72) * 0.9})`;
        cCtx.fillRect(x + 3, y + 2, cw * 0.65, 6);
      }

      hCtx.fillStyle = '#181818';
      hCtx.fillRect(x, y, cw, 3);
    }
  }

  const nCanvas = heightToNormalCanvas(hCanvas, 2.8);
  return {
    map: finalizeTexture(cCanvas, true, 2, 2),
    normalMap: finalizeTexture(nCanvas, false, 2, 2),
    roughnessMap: finalizeTexture(rCanvas, false, 2, 2),
  };
}

/**
 * Weathered Mossy Chuzhou Bluestone Masonry PBR Set (Terraces, Bridge, Stairs)
 */
export function createBluestoneTextures(): PBRTextureSet {
  const w = 512;
  const h = 512;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [hCanvas, hCtx] = makeCanvas(w, h);
  const [rCanvas, rCtx] = makeCanvas(w, h);

  cCtx.fillStyle = '#3c4347';
  cCtx.fillRect(0, 0, w, h);
  hCtx.fillStyle = '#202020';
  hCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, w, h);

  const rows = 8;
  const rowH = h / rows;

  for (let r = 0; r < rows; r++) {
    const cols = 4 + (r % 2);
    const colW = w / cols;
    const offset = (r % 2) * (colW * 0.45);
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset;
      const by = r * rowH;
      const n = hash2(c * 5.3 + r, r * 9.1);
      const base = 92 + Math.floor(n * 38);
      const blue = base + 10 + Math.floor(hash2(r, c) * 10);
      const green = base + 4;

      cCtx.fillStyle = `rgb(${base}, ${green}, ${blue})`;
      cCtx.fillRect(bx + 3, by + 3, colW - 6, rowH - 6);

      // Stone surface speckle
      for (let s = 0; s < 18; s++) {
        const sx = bx + 5 + hash2(c * 13 + s, r * 7) * (colW - 10);
        const sy = by + 5 + hash2(r * 17 + s, c * 11) * (rowH - 10);
        const sr = 2 + hash2(s, r + c) * 6;
        cCtx.fillStyle = s % 2 === 0 ? 'rgba(28, 34, 38, 0.16)' : 'rgba(182, 190, 195, 0.12)';
        cCtx.fillRect(sx, sy, sr, sr * 0.7);
      }

      // Mossy mortar seam tint
      if (n > 0.45) {
        cCtx.fillStyle = `rgba(74, 96, 56, ${(n - 0.4) * 0.55})`;
        cCtx.fillRect(bx + 2, by + 2, colW - 4, 7);
      }

      const hv = 160 + Math.floor(n * 65);
      hCtx.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
      hCtx.fillRect(bx + 4, by + 4, colW - 8, rowH - 8);

      const rv = 155 + Math.floor(n * 55);
      rCtx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
      rCtx.fillRect(bx + 3, by + 3, colW - 6, rowH - 6);
    }
  }

  const nCanvas = heightToNormalCanvas(hCanvas, 2.5);
  return {
    map: finalizeTexture(cCanvas, true, 2, 2),
    normalMap: finalizeTexture(nCanvas, false, 2, 2),
    roughnessMap: finalizeTexture(rCanvas, false, 2, 2),
  };
}

/**
 * Vermilion Lacquered Timber Columns & Beams PBR Set
 */
export function createVermilionWoodTextures(): PBRTextureSet {
  const w = 256;
  const h = 512;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [hCanvas, hCtx] = makeCanvas(w, h);
  const [rCanvas, rCtx] = makeCanvas(w, h);

  const grad = cCtx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#7c2017');
  grad.addColorStop(0.35, '#9d2b1d');
  grad.addColorStop(0.65, '#8c2419');
  grad.addColorStop(1, '#751d15');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, w, h);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#6c6c6c';
  rCtx.fillRect(0, 0, w, h);

  for (let i = 0; i < 64; i++) {
    const x = (i / 64) * w;
    const n = hash2(i, 3.7);
    cCtx.fillStyle = n > 0.5 ? 'rgba(54, 12, 8, 0.22)' : 'rgba(184, 62, 42, 0.16)';
    cCtx.fillRect(x, 0, 2 + n * 4, h);
    hCtx.fillStyle = n > 0.5 ? '#666666' : '#9c9c9c';
    hCtx.fillRect(x, 0, 2 + n * 3, h);
    rCtx.fillStyle = n > 0.5 ? '#828282' : '#585858';
    rCtx.fillRect(x, 0, 2 + n * 3, h);
  }

  const nCanvas = heightToNormalCanvas(hCanvas, 1.4);
  return {
    map: finalizeTexture(cCanvas, true, 1, 2),
    normalMap: finalizeTexture(nCanvas, false, 1, 2),
    roughnessMap: finalizeTexture(rCanvas, false, 1, 2),
  };
}

/**
 * Crisp Gilded Horizontal Calligraphy Plaque reading "醉 翁 亭"
 */
export function createZuiwengPlaqueTextures(): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 420;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [eCanvas, eCtx] = makeCanvas(w, h);

  // Deep antique ebony-ink lacquered wood board
  const bg = cCtx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#13161b');
  bg.addColorStop(0.5, '#191d24');
  bg.addColorStop(1, '#0e1116');
  cCtx.fillStyle = bg;
  cCtx.fillRect(0, 0, w, h);

  // Subtle dark wood grain
  for (let y = 0; y < h; y += 4) {
    const n = hash2(y, 1.9);
    cCtx.fillStyle = `rgba(255, 232, 195, ${n * 0.03})`;
    cCtx.fillRect(0, y, w, 2);
  }

  // Ornate gilded double border with corner fretwork (回纹)
  cCtx.strokeStyle = '#d9a944';
  cCtx.lineWidth = 14;
  cCtx.strokeRect(18, 18, w - 36, h - 36);

  cCtx.strokeStyle = '#f2cc70';
  cCtx.lineWidth = 4;
  cCtx.strokeRect(36, 36, w - 72, h - 72);

  // Corner gold medallions
  const corners: [number, number][] = [
    [48, 48],
    [w - 48, 48],
    [48, h - 48],
    [w - 48, h - 48],
  ];
  for (const [cx, cy] of corners) {
    cCtx.strokeStyle = '#e7bb58';
    cCtx.lineWidth = 4;
    cCtx.strokeRect(cx - 12, cy - 12, 24, 24);
  }

  // Emissive black base
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);
  eCtx.strokeStyle = '#6b4c14';
  eCtx.lineWidth = 4;
  eCtx.strokeRect(36, 36, w - 72, h - 72);

  // Small vermilion classical imperial seal on left side of plaque ("滁州")
  cCtx.fillStyle = '#b9311e';
  cCtx.fillRect(74, 152, 44, 114);
  cCtx.strokeStyle = '#e8b95a';
  cCtx.lineWidth = 2;
  cCtx.strokeRect(74, 152, 44, 114);
  cCtx.fillStyle = '#f5e6d2';
  cCtx.font = 'bold 28px "Kaiti SC", "STSong", serif';
  cCtx.textAlign = 'center';
  cCtx.textBaseline = 'middle';
  cCtx.fillText('滁', 96, 186);
  cCtx.fillText('山', 96, 232);

  // Bold gold-leaf calligraphy "醉 翁 亭"
  const drawCalligraphy = (ctx: CanvasRenderingContext2D, fill: string | CanvasGradient, shadow?: string) => {
    ctx.save();
    ctx.font = '700 218px "Xingkai SC", "Kaiti SC", "STSong", "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (shadow) {
      ctx.shadowColor = shadow;
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 5;
    }
    ctx.fillStyle = fill;
    // Slight traditional wide spacing
    ctx.fillText('醉', w * 0.27 + 22, h * 0.53);
    ctx.fillText('翁', w * 0.52 + 12, h * 0.53);
    ctx.fillText('亭', w * 0.77 + 2, h * 0.53);
    ctx.restore();
  };

  const goldGrad = cCtx.createLinearGradient(0, 80, 0, h - 80);
  goldGrad.addColorStop(0, '#fff0b3');
  goldGrad.addColorStop(0.32, '#f2c861');
  goldGrad.addColorStop(0.68, '#d49d34');
  goldGrad.addColorStop(1, '#fae08c');

  drawCalligraphy(cCtx, goldGrad, 'rgba(0, 0, 0, 0.85)');
  drawCalligraphy(eCtx, '#d6a33e');

  return {
    map: finalizeTexture(cCanvas, true, 1, 1, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping),
    emissiveMap: finalizeTexture(eCanvas, true, 1, 1, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping),
  };
}

/**
 * Inscribed Stone Stele Texture ("醉翁亭记") for the East Stele Pavilion
 */
export function createSteleTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const [canvas, ctx] = makeCanvas(w, h);

  ctx.fillStyle = '#252b30';
  ctx.fillRect(0, 0, w, h);

  // Subtle carved border
  ctx.strokeStyle = '#4e5860';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  // Title header
  ctx.fillStyle = '#c4b898';
  ctx.font = 'bold 26px "Kaiti SC", "STSong", serif';
  ctx.textAlign = 'center';
  ctx.fillText('醉翁亭记', w / 2, 54);

  // Vertical classical inscription lines
  const lines = [
    '环滁皆山也其西南诸峰',
    '林壑尤美望之蔚然而深',
    '秀者琅琊也山行六七里',
    '渐闻水声潺潺而泻出于',
    '两峰之间者酿泉也峰回',
    '路转有亭翼然临于泉上',
    '者醉翁亭也作亭者谁山',
  ];
  ctx.font = '15px "Kaiti SC", "STSong", serif';
  ctx.fillStyle = 'rgba(195, 198, 186, 0.65)';
  lines.forEach((line, idx) => {
    const x = w - 34 - idx * 28;
    for (let i = 0; i < line.length; i++) {
      ctx.fillText(line[i], x, 92 + i * 32);
    }
  });

  return finalizeTexture(canvas, true, 1, 1, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping);
}

/**
 * Warm Glowing Classical Lattice Window Texture (二贤堂)
 */
export function createLatticeWindowTextures(): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 256;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [eCanvas, eCtx] = makeCanvas(w, h);

  const warm = cCtx.createRadialGradient(w * 0.5, h * 0.55, 12, w * 0.5, h * 0.5, w * 0.72);
  warm.addColorStop(0, '#ffdfb0');
  warm.addColorStop(0.55, '#e89d4e');
  warm.addColorStop(1, '#9c5222');

  cCtx.fillStyle = warm;
  cCtx.fillRect(0, 0, w, h);

  const eWarm = eCtx.createRadialGradient(w * 0.5, h * 0.55, 10, w * 0.5, h * 0.5, w * 0.72);
  eWarm.addColorStop(0, '#ffcf80');
  eWarm.addColorStop(0.6, '#d67e30');
  eWarm.addColorStop(1, '#683010');
  eCtx.fillStyle = eWarm;
  eCtx.fillRect(0, 0, w, h);

  // Dark carved wooden Song lattice bars
  const drawLattice = (ctx: CanvasRenderingContext2D, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.lineWidth = 6;
    for (let i = 1; i < 4; i++) {
      const p = (i * w) / 4;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(w, p);
      ctx.stroke();
    }
    // Traditional diamond/octagonal center lattice accent
    ctx.lineWidth = 5;
    ctx.strokeRect(w * 0.25, h * 0.25, w * 0.5, h * 0.5);
  };

  drawLattice(cCtx, '#241410');
  drawLattice(eCtx, '#000000');

  return {
    map: finalizeTexture(cCanvas, true, 1, 1),
    emissiveMap: finalizeTexture(eCanvas, true, 1, 1),
  };
}

/**
 * Song Painted Architectural Eaves Beam (彩画额枋)
 */
export function createEaveBeamTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const [canvas, ctx] = makeCanvas(w, h);

  ctx.fillStyle = '#183f44';
  ctx.fillRect(0, 0, w, h);

  // Top and bottom gold & vermilion trim bands
  ctx.fillStyle = '#b93924';
  ctx.fillRect(0, 0, w, 16);
  ctx.fillRect(0, h - 16, w, 16);
  ctx.fillStyle = '#dfae48';
  ctx.fillRect(0, 16, w, 7);
  ctx.fillRect(0, h - 23, w, 7);

  // Repeating Song celadon-gold cloud scroll motifs
  ctx.strokeStyle = '#e5bc5b';
  ctx.lineWidth = 3.5;
  for (let i = 0; i < 8; i++) {
    const cx = i * 64 + 32;
    const cy = h * 0.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#2d7a78';
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2cc70';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, true, 2, 1);
}

/**
 * Soft Procedural Mist Puff / Cloud Texture for volumetric valley fog & dragon trails
 */
export function createMistPuffTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const puffs: [number, number, number, number][] = [
    [0.5, 0.5, 0.44, 0.45],
    [0.36, 0.46, 0.34, 0.34],
    [0.64, 0.52, 0.34, 0.34],
    [0.48, 0.38, 0.3, 0.28],
    [0.54, 0.62, 0.28, 0.24],
  ];

  for (const [nx, ny, nr, alpha] of puffs) {
    const gx = nx * size;
    const gy = ny * size;
    const gr = nr * size;
    const grad = ctx.createRadialGradient(gx, gy, gr * 0.05, gx, gy, gr);
    grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    grad.addColorStop(0.52, `rgba(255, 255, 255, ${alpha * 0.48})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, true, 1, 1, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping);
}

/**
 * Natural Fine-Grained Gnarled Bark Texture (512x512) for autumn maples and ancient pines
 */
export function createBarkTextures(): PBRTextureSet {
  const w = 512;
  const h = 512;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [hCanvas, hCtx] = makeCanvas(w, h);
  const [rCanvas, rCtx] = makeCanvas(w, h);

  cCtx.fillStyle = '#3d2e26';
  cCtx.fillRect(0, 0, w, h);
  hCtx.fillStyle = '#707070';
  hCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, w, h);

  for (let i = 0; i < 240; i++) {
    const x = hash2(i, 1.3) * w;
    const y = hash2(i, 4.7) * h;
    const rw = 1.5 + hash2(i, 7.1) * 4.5;
    const rh = 30 + hash2(i, 9.3) * 110;
    const dark = i % 3 === 0;
    const moss = i % 11 === 0;
    cCtx.fillStyle = moss ? 'rgba(72, 92, 54, 0.45)' : dark ? '#241a15' : i % 4 === 0 ? '#554539' : '#46372e';
    cCtx.fillRect(x, y, rw, rh);
    hCtx.fillStyle = dark ? '#343434' : '#b8b8b8';
    hCtx.fillRect(x, y, rw, rh);
  }

  const nCanvas = heightToNormalCanvas(hCanvas, 2.0);
  return {
    map: finalizeTexture(cCanvas, true, 1, 2),
    normalMap: finalizeTexture(nCanvas, false, 1, 2),
    roughnessMap: finalizeTexture(rCanvas, false, 1, 2),
  };
}

/**
 * Tiled Organic Mount Langya Terrain Micro-Detail Texture (Mossy Forest Floor + Stratified Stone Grain)
 */
export function createTerrainDetailTextures(): PBRTextureSet {
  const w = 512;
  const h = 512;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [hCanvas, hCtx] = makeCanvas(w, h);
  const [rCanvas, rCtx] = makeCanvas(w, h);

  // Neutral bright base so vertexColors drive macro hues cleanly while texture adds crisp natural grain
  cCtx.fillStyle = '#e0dfd8';
  cCtx.fillRect(0, 0, w, h);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#d6d6d6';
  rCtx.fillRect(0, 0, w, h);

  for (let i = 0; i < 950; i++) {
    const x = hash2(i, 2.1) * w;
    const y = hash2(i, 6.7) * h;
    const rx = 4 + hash2(i, 3.9) * 22;
    const ry = 3 + hash2(i, 8.3) * 16;
    const n = hash2(i, 11.5);

    cCtx.fillStyle = n > 0.55 ? 'rgba(255, 252, 244, 0.14)' : 'rgba(42, 48, 38, 0.18)';
    cCtx.beginPath();
    cCtx.ellipse(x, y, rx, ry, n * Math.PI, 0, Math.PI * 2);
    cCtx.fill();

    const hv = Math.floor(85 + n * 130);
    hCtx.fillStyle = `rgba(${hv}, ${hv}, ${hv}, 0.35)`;
    hCtx.beginPath();
    hCtx.ellipse(x, y, rx * 0.85, ry * 0.85, n * Math.PI, 0, Math.PI * 2);
    hCtx.fill();
  }

  // Fine fallen-leaf & pebble speckles
  for (let i = 0; i < 650; i++) {
    const x = hash2(i * 3.1, 1.7) * w;
    const y = hash2(i * 5.3, 4.1) * h;
    const s = 1.5 + hash2(i, 9.7) * 3.5;
    cCtx.fillStyle = i % 3 === 0 ? 'rgba(180, 92, 58, 0.16)' : 'rgba(26, 30, 26, 0.14)';
    cCtx.fillRect(x, y, s, s);
  }

  const nCanvas = heightToNormalCanvas(hCanvas, 2.2);
  return {
    map: finalizeTexture(cCanvas, true, 26, 26),
    normalMap: finalizeTexture(nCanvas, false, 26, 26),
    roughnessMap: finalizeTexture(rCanvas, false, 26, 26),
  };
}

/**
 * Painterly Dappled Foliage Canopy Texture (breaks up smooth maple/pine crowns into lush layered leaves!)
 */
export function createFoliageClusterTextures(): PBRTextureSet {
  const w = 512;
  const h = 512;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [hCanvas, hCtx] = makeCanvas(w, h);
  const [rCanvas, rCtx] = makeCanvas(w, h);

  cCtx.fillStyle = '#cfcac2';
  cCtx.fillRect(0, 0, w, h);
  hCtx.fillStyle = '#5a5a5a';
  hCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, w, h);

  // Overlapping brushstroke maple leaf clusters (light dappled tops, deep shadowed gaps)
  for (let i = 0; i < 620; i++) {
    const x = hash2(i, 1.9) * w;
    const y = hash2(i, 4.3) * h;
    const r = 7 + hash2(i, 8.7) * 19;
    const n = hash2(i, 12.1);

    const tone = Math.floor(145 + n * 108);
    cCtx.fillStyle = `rgba(${tone}, ${Math.floor(tone * 0.96)}, ${Math.floor(tone * 0.9)}, 0.72)`;
    cCtx.beginPath();
    cCtx.ellipse(x, y, r, r * 0.62, n * Math.PI * 2, 0, Math.PI * 2);
    cCtx.fill();

    // Subtle dark shadow pocket under leaf tuft
    cCtx.fillStyle = 'rgba(42, 22, 18, 0.16)';
    cCtx.beginPath();
    cCtx.arc(x + 2, y + 3, r * 0.45, 0, Math.PI * 2);
    cCtx.fill();

    const hv = Math.floor(90 + n * 155);
    hCtx.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
    hCtx.beginPath();
    hCtx.ellipse(x, y, r * 0.85, r * 0.55, n * Math.PI * 2, 0, Math.PI * 2);
    hCtx.fill();
  }

  const nCanvas = heightToNormalCanvas(hCanvas, 2.4);
  return {
    map: finalizeTexture(cCanvas, true, 2, 2),
    normalMap: finalizeTexture(nCanvas, false, 2, 2),
    roughnessMap: finalizeTexture(rCanvas, false, 2, 2),
  };
}
