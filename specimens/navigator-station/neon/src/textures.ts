import * as THREE from 'three';
import type { WeatherMode } from './types';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

export interface StationTextureLibrary {
  hullCeramic: PBRTextureSet;
  titaniumArmor: PBRTextureSet;
  kaptonFoil: PBRTextureSet;
  solarPanel: PBRTextureSet;
  habWindows: PBRTextureSet;
  cryoVault: PBRTextureSet;
  radiatorFins: PBRTextureSet;
  mossBezel: THREE.CanvasTexture;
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
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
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

/**
 * Converts a grayscale height canvas into a seamless tangent-space normal map.
 */
function heightCanvasToNormal(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [outCanvas, outCtx] = makeCanvas(w, h);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const tc = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const ml = sample(x - 1, y);
      const mr = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const bc = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * strength;
      const dy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * strength;

      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1.0;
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

  outCtx.putImageData(outImg, 0, 0);
  return finalizeTexture(outCanvas, anisotropy, false, repeatX, repeatY);
}

function buildHullCeramic(anisotropy: number): PBRTextureSet {
  const S = 1024;
  const rng = mulberry32(101);
  const [cCanvas, cCtx] = makeCanvas(S, S);
  const [hCanvas, hCtx] = makeCanvas(S, S);
  const [rCanvas, rCtx] = makeCanvas(S, S);

  // Base ceramic ivory-white
  cCtx.fillStyle = '#dce2ea';
  cCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#c8c8c8';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#828282';
  rCtx.fillRect(0, 0, S, S);

  // Subdivided aerospace hull plates (8 x 8 with variable tile tone & micro-scorch)
  const cols = 8;
  const rows = 8;
  const cw = S / cols;
  const ch = S / rows;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cw;
      const y = row * ch;
      const toneShift = Math.floor((rng() - 0.5) * 24);
      const isSlateAccent = (row === 3 && col % 2 === 0) || (row === 6 && col === 5);

      let baseR = 222 + toneShift;
      let baseG = 228 + toneShift;
      let baseB = 236 + toneShift;
      let roughVal = 115 + Math.floor(rng() * 40);

      if (isSlateAccent) {
        baseR = 92 + Math.floor(toneShift * 0.5);
        baseG = 102 + Math.floor(toneShift * 0.5);
        baseB = 116 + Math.floor(toneShift * 0.5);
        roughVal = 96 + Math.floor(rng() * 30);
      }

      cCtx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      cCtx.fillRect(x + 2, y + 2, cw - 4, ch - 4);

      const hVal = 190 + Math.floor((rng() - 0.5) * 26);
      hCtx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      hCtx.fillRect(x + 3, y + 3, cw - 6, ch - 6);

      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(x + 2, y + 2, cw - 4, ch - 4);

      // Subtle thermal weathering streak along seam
      const grad = cCtx.createLinearGradient(x, y, x, y + ch * 0.35);
      grad.addColorStop(0, 'rgba(38, 44, 54, 0.14)');
      grad.addColorStop(1, 'rgba(38, 44, 54, 0.0)');
      cCtx.fillStyle = grad;
      cCtx.fillRect(x + 2, y + 2, cw - 4, ch * 0.35);

      // Dark panel bevel seams
      cCtx.strokeStyle = 'rgba(26, 32, 42, 0.72)';
      cCtx.lineWidth = 2.5;
      cCtx.strokeRect(x + 1, y + 1, cw - 2, ch - 2);

      hCtx.strokeStyle = '#303030';
      hCtx.lineWidth = 4;
      hCtx.strokeRect(x + 1, y + 1, cw - 2, ch - 2);

      rCtx.strokeStyle = '#d8d8d8';
      rCtx.lineWidth = 3;
      rCtx.strokeRect(x + 1, y + 1, cw - 2, ch - 2);

      // Corner rivets
      const inset = 9;
      const pts = [
        [x + inset, y + inset],
        [x + cw - inset, y + inset],
        [x + inset, y + ch - inset],
        [x + cw - inset, y + ch - inset],
      ];
      for (const [rx, ry] of pts) {
        cCtx.fillStyle = 'rgba(42, 50, 62, 0.45)';
        cCtx.beginPath();
        cCtx.arc(rx, ry, 2.2, 0, Math.PI * 2);
        cCtx.fill();

        hCtx.fillStyle = '#f0f0f0';
        hCtx.beginPath();
        hCtx.arc(rx, ry, 2.2, 0, Math.PI * 2);
        hCtx.fill();
      }
    }
  }

  // Aerospace UEGC vermilion-orange service stripe band
  const bandY = ch * 2 + 12;
  cCtx.fillStyle = '#cf4721';
  cCtx.fillRect(0, bandY, S, 16);
  cCtx.fillStyle = '#252c36';
  cCtx.fillRect(0, bandY + 18, S, 6);

  // Hazard chevron patch
  const hzX = cw * 1 + 8;
  const hzY = ch * 5 + 8;
  cCtx.save();
  cCtx.beginPath();
  cCtx.rect(hzX, hzY, cw * 1.8, 22);
  cCtx.clip();
  cCtx.fillStyle = '#d98a22';
  cCtx.fillRect(hzX, hzY, cw * 1.8, 22);
  cCtx.fillStyle = '#1b2028';
  for (let i = -30; i < cw * 2; i += 24) {
    cCtx.beginPath();
    cCtx.moveTo(hzX + i, hzY + 22);
    cCtx.lineTo(hzX + i + 12, hzY + 22);
    cCtx.lineTo(hzX + i + 26, hzY);
    cCtx.lineTo(hzX + i + 14, hzY);
    cCtx.closePath();
    cCtx.fill();
  }
  cCtx.restore();

  // Crisp stenciled industrial serial markings
  cCtx.fillStyle = 'rgba(26, 33, 44, 0.85)';
  cCtx.font = '700 32px ui-monospace, Menlo, monospace';
  cCtx.fillText('UEGC', cw * 0.22, ch * 1.68);
  cCtx.fillText('CN-01', cw * 4.18, ch * 1.68);
  cCtx.font = '700 26px ui-monospace, Menlo, monospace';
  cCtx.fillText('UEG-NAV', cw * 2.15, ch * 4.66);
  cCtx.fillStyle = '#cf4721';
  cCtx.font = '700 22px ui-monospace, Menlo, monospace';
  cCtx.fillText('ISS // 550W', cw * 5.15, ch * 4.66);

  // Micro surface grain
  for (let i = 0; i < 4000; i++) {
    const gx = rng() * S;
    const gy = rng() * S;
    const alpha = rng() * 0.06;
    cCtx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(20,25,35,${alpha})`;
    cCtx.fillRect(gx, gy, 2, 2);
  }

  return {
    map: finalizeTexture(cCanvas, anisotropy, true),
    normalMap: heightCanvasToNormal(hCanvas, 2.2, anisotropy),
    roughnessMap: finalizeTexture(rCanvas, anisotropy, false),
  };
}

function buildTitaniumArmor(anisotropy: number): PBRTextureSet {
  const S = 512;
  const rng = mulberry32(202);
  const [cCanvas, cCtx] = makeCanvas(S, S);
  const [hCanvas, hCtx] = makeCanvas(S, S);
  const [rCanvas, rCtx] = makeCanvas(S, S);

  cCtx.fillStyle = '#3c4450';
  cCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#a0a0a0';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#6c6c6c';
  rCtx.fillRect(0, 0, S, S);

  // Horizontal brushed metallic streaks
  for (let i = 0; i < 1600; i++) {
    const y = rng() * S;
    const x = rng() * S;
    const len = 16 + rng() * 90;
    const v = 52 + Math.floor(rng() * 34);
    cCtx.fillStyle = `rgba(${v},${v + 6},${v + 14},0.28)`;
    cCtx.fillRect(x, y, len, 1.5);
    const rv = 88 + Math.floor(rng() * 54);
    rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.25)`;
    rCtx.fillRect(x, y, len, 1.5);
  }

  // Heavy structural ribs & armor plates
  const grid = 4;
  const step = S / grid;
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const x = c * step;
      const y = r * step;
      const shift = Math.floor((rng() - 0.5) * 16);
      cCtx.fillStyle = `rgba(${64 + shift}, ${72 + shift}, ${84 + shift}, 0.55)`;
      cCtx.fillRect(x + 4, y + 4, step - 8, step - 8);

      cCtx.strokeStyle = 'rgba(15, 19, 25, 0.85)';
      cCtx.lineWidth = 3;
      cCtx.strokeRect(x + 2, y + 2, step - 4, step - 4);

      hCtx.fillStyle = '#d4d4d4';
      hCtx.fillRect(x + 6, y + 6, step - 12, step - 12);
      hCtx.strokeStyle = '#242424';
      hCtx.lineWidth = 5;
      hCtx.strokeRect(x + 2, y + 2, step - 4, step - 4);

      // Louvered vent detail in alternating cells
      if ((r + c) % 2 === 0) {
        for (let k = 0; k < 5; k++) {
          const ly = y + 26 + k * 14;
          cCtx.fillStyle = '#1f252e';
          cCtx.fillRect(x + 22, ly, step - 44, 5);
          hCtx.fillStyle = '#383838';
          hCtx.fillRect(x + 22, ly, step - 44, 5);
        }
      }
    }
  }

  return {
    map: finalizeTexture(cCanvas, anisotropy, true),
    normalMap: heightCanvasToNormal(hCanvas, 2.8, anisotropy),
    roughnessMap: finalizeTexture(rCanvas, anisotropy, false),
  };
}

function buildKaptonFoil(anisotropy: number): PBRTextureSet {
  const S = 512;
  const rng = mulberry32(303);
  const [cCanvas, cCtx] = makeCanvas(S, S);
  const [hCanvas, hCtx] = makeCanvas(S, S);
  const [rCanvas, rCtx] = makeCanvas(S, S);

  cCtx.fillStyle = '#d49424';
  cCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#484848';
  rCtx.fillRect(0, 0, S, S);

  // Crinkled diamond / polygonal MLI facets
  const cells = 16;
  const step = S / cells;
  const pts: Array<Array<{ x: number; y: number; z: number }>> = [];
  for (let y = 0; y <= cells; y++) {
    pts[y] = [];
    for (let x = 0; x <= cells; x++) {
      const ix = x % cells;
      const iy = y % cells;
      // Deterministic wrapped jitter
      const localRng = mulberry32(30300 + iy * 97 + ix * 31);
      const jx = (localRng() - 0.5) * step * 0.65;
      const jy = (localRng() - 0.5) * step * 0.65;
      const jz = localRng();
      pts[y][x] = { x: x * step + jx, y: y * step + jy, z: jz };
    }
  }

  const drawTri = (
    p0: { x: number; y: number; z: number },
    p1: { x: number; y: number; z: number },
    p2: { x: number; y: number; z: number }
  ) => {
    const avg = (p0.z + p1.z + p2.z) / 3;
    const slope = (p1.z - p0.z) * 0.6 + (p2.z - p0.z) * 0.4;
    const bright = Math.max(0, Math.min(1, 0.55 + slope * 0.85));

    const r = Math.round(168 + bright * 82);
    const g = Math.round(108 + bright * 95);
    const b = Math.round(18 + bright * 48);

    cCtx.fillStyle = `rgb(${r},${g},${b})`;
    cCtx.beginPath();
    cCtx.moveTo(p0.x, p0.y);
    cCtx.lineTo(p1.x, p1.y);
    cCtx.lineTo(p2.x, p2.y);
    cCtx.closePath();
    cCtx.fill();

    const hv = Math.round(40 + avg * 200);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.beginPath();
    hCtx.moveTo(p0.x, p0.y);
    hCtx.lineTo(p1.x, p1.y);
    hCtx.lineTo(p2.x, p2.y);
    hCtx.closePath();
    hCtx.fill();

    const rv = Math.round(45 + (1 - bright) * 65);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.beginPath();
    rCtx.moveTo(p0.x, p0.y);
    rCtx.lineTo(p1.x, p1.y);
    rCtx.lineTo(p2.x, p2.y);
    rCtx.closePath();
    rCtx.fill();
  };

  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const a = pts[y][x];
      const b = pts[y][x + 1];
      const c = pts[y + 1][x + 1];
      const d = pts[y + 1][x];
      if ((x + y) % 2 === 0) {
        drawTri(a, b, c);
        drawTri(a, c, d);
      } else {
        drawTri(a, b, d);
        drawTri(b, c, d);
      }
    }
  }

  // Fine foil crinkle creases
  for (let i = 0; i < 180; i++) {
    const x1 = rng() * S;
    const y1 = rng() * S;
    const ang = rng() * Math.PI * 2;
    const len = 10 + rng() * 32;
    const x2 = x1 + Math.cos(ang) * len;
    const y2 = y1 + Math.sin(ang) * len;

    hCtx.strokeStyle = rng() > 0.5 ? 'rgba(255,255,255,0.45)' : 'rgba(20,20,20,0.45)';
    hCtx.lineWidth = 1.4;
    hCtx.beginPath();
    hCtx.moveTo(x1, y1);
    hCtx.lineTo(x2, y2);
    hCtx.stroke();
  }

  return {
    map: finalizeTexture(cCanvas, anisotropy, true),
    normalMap: heightCanvasToNormal(hCanvas, 4.2, anisotropy),
    roughnessMap: finalizeTexture(rCanvas, anisotropy, false),
  };
}

function buildSolarPanel(anisotropy: number): PBRTextureSet {
  const S = 1024;
  const rng = mulberry32(404);
  const [cCanvas, cCtx] = makeCanvas(S, S);
  const [hCanvas, hCtx] = makeCanvas(S, S);
  const [rCanvas, rCtx] = makeCanvas(S, S);

  cCtx.fillStyle = '#09152d';
  cCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#404040';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#555555';
  rCtx.fillRect(0, 0, S, S);

  const cols = 8;
  const rows = 16;
  const cw = S / cols;
  const ch = S / rows;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cw;
      const y = row * ch;
      const jitter = Math.floor((rng() - 0.5) * 14);

      // Deep navy-cobalt silicon wafer with subtle cell sheen variation
      const grad = cCtx.createLinearGradient(x, y, x + cw, y + ch);
      grad.addColorStop(0, `rgb(${12 + jitter}, ${32 + jitter}, ${78 + jitter})`);
      grad.addColorStop(0.5, `rgb(${16 + jitter}, ${46 + jitter}, ${108 + jitter})`);
      grad.addColorStop(1, `rgb(${10 + jitter}, ${28 + jitter}, ${70 + jitter})`);
      cCtx.fillStyle = grad;
      cCtx.fillRect(x + 3, y + 2, cw - 6, ch - 4);

      // Raised glass wafer surface
      hCtx.fillStyle = '#d6d6d6';
      hCtx.fillRect(x + 3, y + 2, cw - 6, ch - 4);

      // Glossy low roughness on silicon glass, rougher on frames
      const rv = 42 + Math.floor(rng() * 26);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x + 3, y + 2, cw - 6, ch - 4);

      // Micro silver collector fingers inside cell
      cCtx.fillStyle = 'rgba(130, 175, 225, 0.24)';
      for (let fy = y + 8; fy < y + ch - 4; fy += 7) {
        cCtx.fillRect(x + 5, fy, cw - 10, 1);
      }

      // Metallic gold-copper busbar interconnects
      cCtx.fillStyle = '#d49b42';
      cCtx.fillRect(x + cw * 0.28, y + 2, 2.5, ch - 4);
      cCtx.fillRect(x + cw * 0.72, y + 2, 2.5, ch - 4);

      hCtx.fillStyle = '#efefef';
      hCtx.fillRect(x + cw * 0.28, y + 2, 2.5, ch - 4);
      hCtx.fillRect(x + cw * 0.72, y + 2, 2.5, ch - 4);
    }
  }

  // Structural copper-gold horizontal power rails every 4 rows
  for (let r = 0; r <= rows; r += 4) {
    const y = r * ch;
    cCtx.fillStyle = '#b98234';
    cCtx.fillRect(0, y - 3, S, 6);
    rCtx.fillStyle = '#383838';
    rCtx.fillRect(0, y - 3, S, 6);
    hCtx.fillStyle = '#f8f8f8';
    hCtx.fillRect(0, y - 3, S, 6);
  }

  return {
    map: finalizeTexture(cCanvas, anisotropy, true, 1, 2),
    normalMap: heightCanvasToNormal(hCanvas, 2.0, anisotropy, 1, 2),
    roughnessMap: finalizeTexture(rCanvas, anisotropy, false, 1, 2),
  };
}

function buildHabWindows(anisotropy: number): PBRTextureSet {
  const S = 1024;
  const rng = mulberry32(505);
  const [cCanvas, cCtx] = makeCanvas(S, S);
  const [eCanvas, eCtx] = makeCanvas(S, S);
  const [hCanvas, hCtx] = makeCanvas(S, S);
  const [rCanvas, rCtx] = makeCanvas(S, S);

  // Dark anodized hull framing around window corridors
  cCtx.fillStyle = '#242b36';
  cCtx.fillRect(0, 0, S, S);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#d8d8d8';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#8c8c8c';
  rCtx.fillRect(0, 0, S, S);

  // 3 civic habitat deck bands running horizontally
  const bands = [
    { y: 110, h: 170 },
    { y: 410, h: 210 },
    { y: 740, h: 160 },
  ];

  const cols = 24;
  const cw = S / cols;

  for (const band of bands) {
    // Exterior white ceramic trim rails above and below corridor
    cCtx.fillStyle = '#cbd4df';
    cCtx.fillRect(0, band.y - 34, S, 24);
    cCtx.fillRect(0, band.y + band.h + 10, S, 24);

    for (let i = 0; i < cols; i++) {
      const x = i * cw;
      const lit = rng();
      const wx = x + 5;
      const ww = cw - 10;
      const wy = band.y + 8;
      const wh = band.h - 16;

      // Recessed window pocket
      hCtx.fillStyle = '#2a2a2a';
      hCtx.fillRect(wx, wy, ww, wh);
      rCtx.fillStyle = '#202020';
      rCtx.fillRect(wx, wy, ww, wh);

      if (lit > 0.16) {
        // Warm tungsten-amber civic interior illumination
        const warmShift = rng();
        const rCol = 255;
        const gCol = Math.round(174 + warmShift * 42);
        const bCol = Math.round(92 + warmShift * 44);
        const intensity = 0.55 + rng() * 0.45;

        const grad = eCtx.createLinearGradient(wx, wy, wx, wy + wh);
        grad.addColorStop(
          0,
          `rgba(${Math.round(rCol * intensity)},${Math.round(gCol * intensity)},${Math.round(
            bCol * intensity
          )},1)`
        );
        grad.addColorStop(
          0.6,
          `rgba(${Math.round(rCol * intensity * 0.85)},${Math.round(
            gCol * intensity * 0.78
          )},${Math.round(bCol * intensity * 0.65)},1)`
        );
        grad.addColorStop(
          1,
          `rgba(${Math.round(rCol * intensity * 0.35)},${Math.round(
            gCol * intensity * 0.32
          )},${Math.round(bCol * intensity * 0.28)},1)`
        );

        eCtx.fillStyle = grad;
        eCtx.fillRect(wx, wy, ww, wh);

        cCtx.fillStyle = grad;
        cCtx.fillRect(wx, wy, ww, wh);

        // Interior floor mezzanine & structural mullion silhouettes
        eCtx.fillStyle = 'rgba(20, 14, 10, 0.58)';
        eCtx.fillRect(wx, wy + wh * 0.52, ww, 5);
        cCtx.fillStyle = 'rgba(20, 14, 10, 0.58)';
        cCtx.fillRect(wx, wy + wh * 0.52, ww, 5);
      } else {
        // Unlit/night cabin with subtle cool reflection
        cCtx.fillStyle = '#141d2b';
        cCtx.fillRect(wx, wy, ww, wh);
        eCtx.fillStyle = '#08121c';
        eCtx.fillRect(wx, wy, ww, wh);
      }
    }
  }

  return {
    map: finalizeTexture(cCanvas, anisotropy, true, 6, 1),
    normalMap: heightCanvasToNormal(hCanvas, 2.5, anisotropy, 6, 1),
    roughnessMap: finalizeTexture(rCanvas, anisotropy, false, 6, 1),
    emissiveMap: finalizeTexture(eCanvas, anisotropy, true, 6, 1),
  };
}

function buildCryoVault(anisotropy: number): PBRTextureSet {
  const S = 512;
  const rng = mulberry32(606);
  const [cCanvas, cCtx] = makeCanvas(S, S);
  const [eCanvas, eCtx] = makeCanvas(S, S);
  const [hCanvas, hCtx] = makeCanvas(S, S);
  const [rCanvas, rCtx] = makeCanvas(S, S);

  cCtx.fillStyle = '#bcc6d4';
  cCtx.fillRect(0, 0, S, S);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#b0b0b0';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#7e7e7e';
  rCtx.fillRect(0, 0, S, S);

  const cols = 4;
  const rows = 4;
  const cw = S / cols;
  const ch = S / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      const y = r * ch;
      // Cryo vault recessed armored slate door
      cCtx.fillStyle = (r + c) % 2 === 0 ? '#cad4e2' : '#96a3b5';
      cCtx.fillRect(x + 4, y + 4, cw - 8, ch - 8);
      cCtx.strokeStyle = '#252d3a';
      cCtx.lineWidth = 3;
      cCtx.strokeRect(x + 3, y + 3, cw - 6, ch - 6);

      // Dark slate inset panel
      cCtx.fillStyle = '#313c4b';
      cCtx.fillRect(x + 16, y + 18, cw - 32, ch - 46);
      hCtx.fillStyle = '#505050';
      hCtx.fillRect(x + 16, y + 18, cw - 32, ch - 46);

      // Cool ice-blue cryogenic telemetry status bar
      const glow = 0.65 + rng() * 0.35;
      const cyCol = `rgb(${Math.round(76 * glow)}, ${Math.round(215 * glow)}, ${Math.round(255 * glow)})`;
      cCtx.fillStyle = cyCol;
      cCtx.fillRect(x + 22, y + ch - 20, cw - 44, 6);
      eCtx.fillStyle = cyCol;
      eCtx.fillRect(x + 22, y + ch - 20, cw - 44, 6);

      // Small cryo status pips
      for (let p = 0; p < 3; p++) {
        eCtx.fillStyle = p === 2 && rng() > 0.7 ? '#f5a63c' : '#58d8ff';
        eCtx.fillRect(x + 24 + p * 12, y + 24, 6, 4);
      }
    }
  }

  return {
    map: finalizeTexture(cCanvas, anisotropy, true, 2, 1),
    normalMap: heightCanvasToNormal(hCanvas, 2.4, anisotropy, 2, 1),
    roughnessMap: finalizeTexture(rCanvas, anisotropy, false, 2, 1),
    emissiveMap: finalizeTexture(eCanvas, anisotropy, true, 2, 1),
  };
}

function buildRadiatorFins(anisotropy: number): PBRTextureSet {
  const S = 512;
  const [cCanvas, cCtx] = makeCanvas(S, S);
  const [eCanvas, eCtx] = makeCanvas(S, S);
  const [hCanvas, hCtx] = makeCanvas(S, S);
  const [rCanvas, rCtx] = makeCanvas(S, S);

  cCtx.fillStyle = '#241a18';
  cCtx.fillRect(0, 0, S, S);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#505050';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#909090';
  rCtx.fillRect(0, 0, S, S);

  // Vertical molten-salt heat pipes (bottom y=S = root near reactor hot orange, top y=0 = outer tip cherry crimson)
  const pipes = 16;
  const pw = S / pipes;
  for (let i = 0; i < pipes; i++) {
    const x = i * pw;
    const grad = eCtx.createLinearGradient(x, S, x, 0);
    grad.addColorStop(0.0, '#ff9c3b');
    grad.addColorStop(0.38, '#ee521c');
    grad.addColorStop(0.78, '#9e1c0e');
    grad.addColorStop(1.0, '#4a0c08');

    eCtx.fillStyle = grad;
    eCtx.fillRect(x + 4, 6, pw - 8, S - 12);

    cCtx.fillStyle = '#3b2420';
    cCtx.fillRect(x + 4, 6, pw - 8, S - 12);

    hCtx.fillStyle = '#c8c8c8';
    hCtx.fillRect(x + 4, 6, pw - 8, S - 12);
  }

  // Dark carbon-titanium horizontal manifold cross-ribs
  for (let y = 0; y <= S; y += S / 4) {
    cCtx.fillStyle = '#1b1f26';
    cCtx.fillRect(0, y - 6, S, 12);
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, y - 6, S, 12);
    hCtx.fillStyle = '#f2f2f2';
    hCtx.fillRect(0, y - 6, S, 12);
  }

  return {
    map: finalizeTexture(cCanvas, anisotropy, true),
    normalMap: heightCanvasToNormal(hCanvas, 2.2, anisotropy),
    roughnessMap: finalizeTexture(rCanvas, anisotropy, false),
    emissiveMap: finalizeTexture(eCanvas, anisotropy, true),
  };
}

function buildMossBezel(anisotropy: number): THREE.CanvasTexture {
  const S = 512;
  const [canvas, ctx] = makeCanvas(S, S);
  const cx = S / 2;
  const cy = S / 2;

  ctx.fillStyle = '#202630';
  ctx.fillRect(0, 0, S, S);

  // Machined concentric brushed rings
  for (let r = 248; r > 90; r -= 2) {
    const shade = 34 + Math.round(Math.sin(r * 0.45) * 10);
    ctx.strokeStyle = `rgb(${shade},${shade + 4},${shade + 10})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Degree calibration ticks
  ctx.strokeStyle = 'rgba(220, 230, 244, 0.7)';
  for (let i = 0; i < 72; i++) {
    const ang = (i / 72) * Math.PI * 2;
    const inner = i % 6 === 0 ? 188 : 200;
    const outer = 216;
    ctx.lineWidth = i % 6 === 0 ? 2.4 : 1.1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
    ctx.lineTo(cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer);
    ctx.stroke();
  }

  // Vermilion telemetry arc accent
  ctx.strokeStyle = '#e8562a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 228, -0.7, 0.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 228, Math.PI - 0.7, Math.PI + 0.7);
  ctx.stroke();

  // Micro laser-engraved 550W // MOSS markings
  ctx.fillStyle = '#dce4f0';
  ctx.font = '700 22px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('550W // MOSS', cx, 56);
  ctx.font = '600 16px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#e8562a';
  ctx.fillText('UEGC NAVIGATOR AI', cx, S - 36);

  return finalizeTexture(canvas, anisotropy, true);
}

export function createStationTextures(renderer: THREE.WebGLRenderer): StationTextureLibrary {
  const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  return {
    hullCeramic: buildHullCeramic(maxAniso),
    titaniumArmor: buildTitaniumArmor(maxAniso),
    kaptonFoil: buildKaptonFoil(maxAniso),
    solarPanel: buildSolarPanel(maxAniso),
    habWindows: buildHabWindows(maxAniso),
    cryoVault: buildCryoVault(maxAniso),
    radiatorFins: buildRadiatorFins(maxAniso),
    mossBezel: buildMossBezel(maxAniso),
  };
}

/**
 * Generates a procedural orbital PMREM environment map tailored to the active cosmic atmosphere.
 */
export function createOrbitalEnvironment(
  renderer: THREE.WebGLRenderer,
  weather: WeatherMode
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  // Deep space dark ambient dome with subtle planetary bounce hemisphere
  const domeGeo = new THREE.SphereGeometry(50, 32, 24);
  const topColor =
    weather === 'flare'
      ? new THREE.Color('#221116')
      : weather === 'earth'
      ? new THREE.Color('#091426')
      : new THREE.Color('#0c101b');
  const bottomColor =
    weather === 'flare'
      ? new THREE.Color('#8c2d10')
      : weather === 'earth'
      ? new THREE.Color('#1d6ca8')
      : new THREE.Color('#7a3e1c');

  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uTop: { value: topColor },
      uBottom: { value: bottomColor },
      uSunDir: {
        value:
          weather === 'flare'
            ? new THREE.Vector3(-0.35, 0.25, -0.9).normalize()
            : new THREE.Vector3(0.55, 0.62, 0.56).normalize(),
      },
      uSunCol: {
        value:
          weather === 'flare'
            ? new THREE.Color('#ffaa55')
            : weather === 'earth'
            ? new THREE.Color('#eef7ff')
            : new THREE.Color('#fff1d6'),
      },
      uPlanetDir: {
        value:
          weather === 'earth'
            ? new THREE.Vector3(0.0, -0.78, -0.62).normalize()
            : new THREE.Vector3(0.32, -0.35, -0.88).normalize(),
      },
      uPlanetCol: {
        value:
          weather === 'flare'
            ? new THREE.Color('#ff5522')
            : weather === 'earth'
            ? new THREE.Color('#44beff')
            : new THREE.Color('#e88442'),
      },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uTop;
      uniform vec3 uBottom;
      uniform vec3 uSunDir;
      uniform vec3 uSunCol;
      uniform vec3 uPlanetDir;
      uniform vec3 uPlanetCol;

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBottom, uTop, pow(max(h, 1e-5), 0.7));

        float pDot = max(dot(d, uPlanetDir), 0.0);
        col += uPlanetCol * pow(max(pDot, 1e-5), 2.5) * 1.35;

        float sDot = max(dot(d, uSunDir), 0.0);
        col += uSunCol * pow(max(sDot, 1e-5), 48.0) * 6.0;
        col += uSunCol * pow(max(sDot, 1e-5), 6.0) * 0.45;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  // Crisp studio orbital reflection panels for metallic highlights on Kapton foil & solar panels
  const panelMat1 = new THREE.MeshBasicMaterial({
    color: weather === 'earth' ? 0x8bd8ff : weather === 'flare' ? 0xff9b52 : 0xffe4bd,
  });
  const panel1 = new THREE.Mesh(new THREE.PlaneGeometry(18, 8), panelMat1);
  panel1.position.set(22, 18, 22);
  panel1.lookAt(0, 0, 0);
  envScene.add(panel1);

  const panelMat2 = new THREE.MeshBasicMaterial({
    color: weather === 'earth' ? 0x3daeff : weather === 'flare' ? 0xe04820 : 0xd67438,
  });
  const panel2 = new THREE.Mesh(new THREE.PlaneGeometry(28, 14), panelMat2);
  panel2.position.set(14, -18, -24);
  panel2.lookAt(0, 0, 0);
  envScene.add(panel2);

  const rt = pmrem.fromScene(envScene, 0.03);

  domeGeo.dispose();
  domeMat.dispose();
  panel1.geometry.dispose();
  panelMat1.dispose();
  panel2.geometry.dispose();
  panelMat2.dispose();
  pmrem.dispose();

  return rt.texture;
}
