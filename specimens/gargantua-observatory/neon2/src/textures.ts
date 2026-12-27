import * as THREE from 'three';
import {
  VALLEY_HALF_LEN,
  clamp,
  createSeededRng,
  getRiverCenterX,
  sampleValley,
  smoothstep,
} from './valleyMath';

export interface PBRMaterialMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

export interface ProceduralTexturePack {
  hull: PBRMaterialMaps;
  goldFoil: PBRMaterialMaps;
  mirrorArray: PBRMaterialMaps;
  docking: PBRMaterialMaps;
  valley: PBRMaterialMaps;
  cloudRibbon: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  envMap: THREE.Texture;
  dispose: () => void;
}

function configureTexture(
  tex: THREE.CanvasTexture,
  anisotropy: number,
  isColor: boolean,
  wrapS: THREE.Wrapping = THREE.RepeatWrapping,
  wrapT: THREE.Wrapping = THREE.RepeatWrapping
): THREE.CanvasTexture {
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a scalar height buffer (Float32Array in [0,1]) into a crisp Tangent-Space Normal Map.
 */
function buildNormalFromHeight(
  height: Float32Array,
  w: number,
  h: number,
  strength: number,
  anisotropy: number,
  wrapX = true,
  wrapY = true
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const data = img.data;

  const sample = (x: number, y: number): number => {
    const sx = wrapX ? ((x % w) + w) % w : clamp(x, 0, w - 1);
    const sy = wrapY ? ((y % h) + h) % h : clamp(y, 0, h - 1);
    return height[sy * w + sx];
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

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dX;
      const ny = -dY;
      const nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);

      const idx = (y * w + x) * 4;
      data[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return configureTexture(new THREE.CanvasTexture(canvas), anisotropy, false);
}

/**
 * 1. Titanium-Composite Megastructure Hull PBR (1024x1024)
 */
function createHullPBR(anisotropy: number): PBRMaterialMaps {
  const size = 1024;
  const rng = createSeededRng(104729);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const height = new Float32Array(size * size);
  height.fill(0.58);

  // Base brushed aerospace titanium-composite
  cCtx.fillStyle = '#8b929d';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(112,112,112)';
  rCtx.fillRect(0, 0, size, size);

  // Panel grid with varied composite alloys
  const cols = 8;
  const rows = 8;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let ry = 0; ry < rows; ry++) {
    for (let cx = 0; cx < cols; cx++) {
      const px = cx * cellW;
      const py = ry * cellH;
      const tone = 122 + Math.floor(rng() * 44);
      const warmShift = Math.floor((rng() - 0.45) * 14);
      const isDarkBay = rng() < 0.16;
      const r = isDarkBay ? 66 + Math.floor(rng() * 18) : tone + warmShift;
      const g = isDarkBay ? 70 + Math.floor(rng() * 18) : tone + Math.floor(warmShift * 0.5);
      const b = isDarkBay ? 78 + Math.floor(rng() * 20) : tone + 6;

      cCtx.fillStyle = `rgb(${r},${g},${b})`;
      cCtx.fillRect(px + 2, py + 2, cellW - 4, cellH - 4);

      const roughVal = isDarkBay ? 158 + Math.floor(rng() * 35) : 82 + Math.floor(rng() * 48);
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(px + 2, py + 2, cellW - 4, cellH - 4);

      // Subtle sub-panel plates & thermal stripes
      if (rng() > 0.35) {
        const subInset = 14;
        const delta = rng() > 0.5 ? 10 : -12;
        cCtx.fillStyle = `rgb(${clamp(r + delta, 40, 220)},${clamp(g + delta, 40, 220)},${clamp(b + delta, 40, 225)})`;
        cCtx.fillRect(px + subInset, py + subInset, cellW - subInset * 2, (cellH - subInset * 2) * 0.55);
      }

      // Gold/amber aerospace serial stripe on select panels
      if (rng() < 0.18) {
        cCtx.fillStyle = 'rgba(224, 152, 54, 0.62)';
        cCtx.fillRect(px + 10, py + cellH - 18, cellW * 0.34, 4);
      }

      // Brushed metal streaks
      for (let s = 0; s < 16; s++) {
        const sy = py + 4 + rng() * (cellH - 8);
        cCtx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(10,14,22,0.045)';
        cCtx.fillRect(px + 3, sy, cellW - 6, 1.5);
      }

      // Panel seam indentation in heightmap
      const panelH = isDarkBay ? 0.44 : 0.58 + (rng() - 0.5) * 0.08;
      for (let y = Math.floor(py); y < Math.floor(py + cellH); y++) {
        for (let x = Math.floor(px); x < Math.floor(px + cellW); x++) {
          const lx = x - px;
          const ly = y - py;
          let hVal = panelH;
          if (lx < 3 || lx >= cellW - 3 || ly < 3 || ly >= cellH - 3) {
            hVal = 0.14;
          } else if (lx < 6 || lx >= cellW - 6 || ly < 6 || ly >= cellH - 6) {
            hVal = panelH + 0.08; // raised bevel lip
          }
          height[y * size + x] = hVal;
        }
      }

      // Rivet bolts along panel perimeter
      const rivets = [
        [px + 10, py + 10],
        [px + cellW - 10, py + 10],
        [px + 10, py + cellH - 10],
        [px + cellW - 10, py + cellH - 10],
        [px + cellW * 0.5, py + 10],
        [px + cellW * 0.5, py + cellH - 10],
      ];
      cCtx.fillStyle = 'rgba(30,36,46,0.55)';
      for (const [rx, ry2] of rivets) {
        cCtx.beginPath();
        cCtx.arc(rx, ry2, 2.2, 0, Math.PI * 2);
        cCtx.fill();
        const ix = Math.round(rx);
        const iy = Math.round(ry2);
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (dx * dx + dy * dy <= 4) {
              const hx = (ix + dx + size) % size;
              const hy = (iy + dy + size) % size;
              height[hy * size + hx] = 0.78;
            }
          }
        }
      }
    }
  }

  // Dark recessed seams in albedo & high roughness in seams
  cCtx.strokeStyle = 'rgba(18, 22, 30, 0.85)';
  cCtx.lineWidth = 3;
  rCtx.strokeStyle = 'rgb(225,225,225)';
  rCtx.lineWidth = 4;
  for (let i = 0; i <= cols; i++) {
    const p = i * cellW;
    cCtx.beginPath();
    cCtx.moveTo(p, 0);
    cCtx.lineTo(p, size);
    cCtx.stroke();
    rCtx.beginPath();
    rCtx.moveTo(p, 0);
    rCtx.lineTo(p, size);
    rCtx.stroke();
  }
  for (let j = 0; j <= rows; j++) {
    const p = j * cellH;
    cCtx.beginPath();
    cCtx.moveTo(0, p);
    cCtx.lineTo(size, p);
    cCtx.stroke();
    rCtx.beginPath();
    rCtx.moveTo(0, p);
    rCtx.lineTo(size, p);
    rCtx.stroke();
  }

  // Fine high-frequency grain to heightmap
  for (let i = 0; i < height.length; i++) {
    height[i] += (rng() - 0.5) * 0.025;
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), anisotropy, true),
    normalMap: buildNormalFromHeight(height, size, size, 2.2, anisotropy, true, true),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), anisotropy, false),
  };
}

/**
 * 2. Gold-Foil MLI Thermal Baffle PBR (512x512) — crinkled faceted Kapton blanket
 */
function createGoldFoilPBR(anisotropy: number): PBRMaterialMaps {
  const size = 512;
  const rng = createSeededRng(88421);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  // Periodic multi-frequency faceted crinkle heightfield
  const height = new Float32Array(size * size);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 96; i++) {
    pts.push([rng() * size, rng() * size]);
  }

  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Closest two wrapped Voronoi points for crisp foil creases
      let d1 = 1e9;
      let d2 = 1e9;
      for (let i = 0; i < pts.length; i++) {
        let dx = Math.abs(x - pts[i][0]);
        let dy = Math.abs(y - pts[i][1]);
        if (dx > size * 0.5) dx = size - dx;
        if (dy > size * 0.5) dy = size - dy;
        const d = dx * dx + dy * dy;
        if (d < d1) {
          d2 = d1;
          d1 = d;
        } else if (d < d2) {
          d2 = d;
        }
      }
      const edge = Math.sqrt(d2) - Math.sqrt(d1);
      const ridge = clamp(edge / 32.0, 0, 1);
      const crinkle =
        0.55 * ridge +
        0.25 * Math.abs(Math.sin((x / size) * Math.PI * 12 + Math.cos((y / size) * Math.PI * 10) * 1.8)) +
        0.2 * Math.abs(Math.cos((y / size) * Math.PI * 16 - (x / size) * Math.PI * 8));

      height[y * size + x] = crinkle;

      const idx = (y * size + x) * 4;
      const glint = 0.8 + crinkle * 0.34;
      cImg.data[idx] = clamp(Math.round(218 * glint), 0, 255);
      cImg.data[idx + 1] = clamp(Math.round(154 * glint), 0, 255);
      cImg.data[idx + 2] = clamp(Math.round(48 * glint), 0, 255);
      cImg.data[idx + 3] = 255;

      const rv = clamp(Math.round(52 + (1.0 - ridge) * 58), 32, 130);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), anisotropy, true),
    normalMap: buildNormalFromHeight(height, size, size, 3.8, anisotropy, true, true),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), anisotropy, false),
  };
}

/**
 * 3. Heliostat Solar Mirror Shutter Panel PBR (512x512)
 */
function createMirrorPanelPBR(anisotropy: number): PBRMaterialMaps {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const height = new Float32Array(size * size);
  height.fill(0.7);

  // Subtle mirror silver-champagne reflective base
  const grad = cCtx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#dde4ec');
  grad.addColorStop(0.5, '#f2e8d4');
  grad.addColorStop(1, '#cfd9e6');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  // Mirror glass is ultra-glossy (low roughness)
  rCtx.fillStyle = 'rgb(22,22,22)';
  rCtx.fillRect(0, 0, size, size);

  const tiles = 8;
  const step = size / tiles;
  for (let j = 0; j < tiles; j++) {
    for (let i = 0; i < tiles; i++) {
      const px = i * step;
      const py = j * step;
      const tint = ((i + j) % 2 === 0 ? 6 : -4);
      cCtx.fillStyle = `rgba(${235 + tint}, ${228 + tint}, ${214}, 0.25)`;
      cCtx.fillRect(px + 3, py + 3, step - 6, step - 6);

      // Mullion structural grooves
      for (let y = Math.floor(py); y < Math.floor(py + step); y++) {
        for (let x = Math.floor(px); x < Math.floor(px + step); x++) {
          const lx = x - px;
          const ly = y - py;
          if (lx < 3 || lx >= step - 3 || ly < 3 || ly >= step - 3) {
            height[y * size + x] = 0.15;
          }
        }
      }
    }
  }

  cCtx.strokeStyle = '#3c434f';
  cCtx.lineWidth = 4;
  rCtx.strokeStyle = 'rgb(180,180,180)';
  rCtx.lineWidth = 5;
  for (let i = 0; i <= tiles; i++) {
    const p = i * step;
    cCtx.beginPath();
    cCtx.moveTo(p, 0);
    cCtx.lineTo(p, size);
    cCtx.stroke();
    cCtx.beginPath();
    cCtx.moveTo(0, p);
    cCtx.lineTo(size, p);
    cCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(p, 0);
    rCtx.lineTo(p, size);
    rCtx.stroke();
    rCtx.beginPath();
    rCtx.moveTo(0, p);
    rCtx.lineTo(size, p);
    rCtx.stroke();
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), anisotropy, true),
    normalMap: buildNormalFromHeight(height, size, size, 2.4, anisotropy, true, true),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), anisotropy, false),
  };
}

/**
 * 4. Docking Hub & Airlock Industrial PBR (512x512, amber/ivory/charcoal — ZERO green)
 */
function createDockingPBR(anisotropy: number): PBRMaterialMaps {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = size;
  emissiveCanvas.height = size;
  const eCtx = emissiveCanvas.getContext('2d')!;

  const height = new Float32Array(size * size);
  height.fill(0.55);

  cCtx.fillStyle = '#535a65';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(120,120,120)';
  rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Horizontal armored bands
  for (let y = 0; y < size; y += 64) {
    cCtx.fillStyle = y % 128 === 0 ? '#69717d' : '#4a515d';
    cCtx.fillRect(0, y + 3, size, 58);
    cCtx.fillStyle = '#242932';
    cCtx.fillRect(0, y, size, 3);
    for (let x = 0; x < size; x++) {
      for (let dy = 0; dy < 4; dy++) {
        height[((y + dy) % size) * size + x] = 0.15;
      }
    }
  }

  // Amber industrial docking guidance chevrons
  cCtx.fillStyle = '#d9932e';
  for (let x = 0; x < size; x += 32) {
    cCtx.beginPath();
    cCtx.moveTo(x, 224);
    cCtx.lineTo(x + 14, 224);
    cCtx.lineTo(x + 24, 246);
    cCtx.lineTo(x + 10, 246);
    cCtx.closePath();
    cCtx.fill();
  }

  // Warm ivory + ice-blue airlock slit windows in emissive map
  for (let x = 16; x < size; x += 48) {
    eCtx.fillStyle = x % 96 === 16 ? '#ffd48a' : '#84d0ff';
    eCtx.fillRect(x, 82, 22, 8);
    eCtx.fillRect(x, 342, 22, 8);
    cCtx.fillStyle = '#f4eee2';
    cCtx.fillRect(x, 82, 22, 8);
    cCtx.fillRect(x, 342, 22, 8);
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), anisotropy, true),
    normalMap: buildNormalFromHeight(height, size, size, 2.0, anisotropy, true, true),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), anisotropy, false),
    emissiveMap: configureTexture(new THREE.CanvasTexture(emissiveCanvas), anisotropy, true),
  };
}

/**
 * 5. Inverted Pastoral Valley Landscape PBR (2048x1024)
 * Strictly synced with `valleyMath.ts`:
 *   u in [0,1] -> x in [-VALLEY_HALF_LEN, +VALLEY_HALF_LEN]
 *   v in [0,1] -> phi in [0, 2π] (strictly periodic in v!)
 * Generates:
 *   - Albedo map (golden wheat fields, sage/olive pastures, plowed terracotta plots, farm roads, sandy riverbanks)
 *   - Normal map (terraced fields, plowed furrows, bank contours)
 *   - Roughness map (matte fields ~0.82, damp shore ~0.35, riverbed ~0.25)
 *   - Night Emissive map (thousands of warm golden villages, farm clusters, winding road ribbons & bridge lamps!)
 */
function createValleyPBR(anisotropy: number): PBRMaterialMaps {
  const w = 1536;
  const h = 768;
  const rng = createSeededRng(20141107);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = w;
  emissiveCanvas.height = h;
  const eCtx = emissiveCanvas.getContext('2d')!;
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  const cImg = cCtx.createImageData(w, h);
  const rImg = rCtx.createImageData(w, h);
  const height = new Float32Array(w * h);

  // Precompute deterministic agricultural patchwork palette (Interstellar Midwest Americana palette:
  // warm wheat gold, cornfield sage, harvested ochre, deep pine-green, terracotta earth — rich & cinematic!)
  const plotCols = 34;
  const plotRows = 28;
  const plotPalettes: Array<[number, number, number, number]> = [
    [118, 134, 72, 0.84],  // sunlit meadow sage
    [164, 136, 74, 0.80],  // golden wheat harvest
    [88, 108, 62, 0.86],   // lush pasture olive
    [136, 126, 74, 0.82],  // dry summer grass
    [146, 106, 66, 0.85],  // tilled warm ochre soil
    [76, 98, 58, 0.88],    // deep cornfield green
    [178, 148, 86, 0.78],  // ripe golden barley
    [104, 118, 68, 0.84],  // terraced hillside grass
  ];
  const plotChoice = new Uint8Array(plotCols * plotRows);
  const plotFurrowDir = new Uint8Array(plotCols * plotRows);
  for (let i = 0; i < plotChoice.length; i++) {
    plotChoice[i] = Math.floor(rng() * plotPalettes.length);
    plotFurrowDir[i] = rng() > 0.5 ? 1 : 0;
  }

  for (let py = 0; py < h; py++) {
    // Three.js CanvasTexture has flipY = true by default, so canvas row py corresponds to uv.y = 1 - py / h!
    const v = 1.0 - (py + 0.5) / h;
    const phi = v * Math.PI * 2.0;

    for (let px = 0; px < w; px++) {
      const u = (px + 0.5) / w;
      const x = (u * 2.0 - 1.0) * VALLEY_HALF_LEN;

      const s = sampleValley(x, phi);
      const idx = (py * w + px) * 4;

      // Subtle warp on plot boundaries so patchwork feels organically terraced rather than rigid checkerboard
      const warpU = u + 0.008 * Math.sin(phi * 3.0 + x * 0.4);
      const warpV = ((v + 0.009 * Math.cos(x * 0.55 + phi * 2.0)) % 1.0 + 1.0) % 1.0;

      const fx = clamp(warpU * plotCols, 0, plotCols - 0.001);
      const fy = (warpV * plotRows) % plotRows;
      const ci = Math.floor(fx);
      const ri = Math.floor(fy);
      const fracX = fx - ci;
      const fracY = fy - ri;

      const pIdx = ri * plotCols + ci;
      const pal = plotPalettes[plotChoice[pIdx]];
      const furrow = plotFurrowDir[pIdx]
        ? Math.sin(fracX * Math.PI * 16.0)
        : Math.sin(fracY * Math.PI * 16.0);

      // Hedgerow / dusty farm track along plot borders
      const borderDist = Math.min(fracX, 1.0 - fracX, fracY, 1.0 - fracY);
      const isHedgerow = borderDist < 0.048;
      const isRoad = (ci % 4 === 0 && fracX < 0.065) || (ri % 4 === 0 && fracY < 0.065);

      let cr = pal[0] + furrow * 6.5;
      let cg = pal[1] + furrow * 6.0;
      let cb = pal[2] + furrow * 3.5;
      let rough = pal[3];
      let hVal = 0.52 + s.hillFactor * 0.34 + furrow * 0.02;

      // Hilltop rocky/warm alpine shading near bulkheads
      const ridgeBlend = smoothstep(0.55, 0.96, s.hillFactor);
      cr = cr * (1 - ridgeBlend * 0.35) + 128 * ridgeBlend * 0.35;
      cg = cg * (1 - ridgeBlend * 0.35) + 116 * ridgeBlend * 0.35;
      cb = cb * (1 - ridgeBlend * 0.35) + 92 * ridgeBlend * 0.35;

      if (isHedgerow && s.riverDist > 0.35) {
        cr *= 0.68;
        cg *= 0.74;
        cb *= 0.64;
        hVal += 0.08;
        rough = 0.92;
      }

      if (isRoad && s.riverDist > 0.25) {
        cr = 166;
        cg = 152;
        cb = 128;
        rough = 0.78;
        hVal -= 0.025;
      }

      // Riverbank gravel/sand & submerged blue-teal riverbed under the curved water surface
      if (s.riverDist < 0.45) {
        const shoreT = 1.0 - smoothstep(-0.08, 0.45, s.riverDist);
        const bedT = 1.0 - smoothstep(-0.42, 0.04, s.riverDist);

        // Warm sandy river shore
        cr = cr * (1 - shoreT) + 162 * shoreT;
        cg = cg * (1 - shoreT) + 144 * shoreT;
        cb = cb * (1 - shoreT) + 108 * shoreT;
        rough = rough * (1 - shoreT) + 0.55 * shoreT;

        // Deep river basin color (visible gently through translucent reflective water)
        cr = cr * (1 - bedT) + 28 * bedT;
        cg = cg * (1 - bedT) + 56 * bedT;
        cb = cb * (1 - bedT) + 74 * bedT;
        rough = rough * (1 - bedT) + 0.24 * bedT;
        hVal = hVal * (1 - bedT) + 0.16 * bedT;
      }

      // Subtle micro-variation
      const grain = (Math.sin(px * 0.73 + py * 1.19) * Math.cos(px * 0.31 - py * 0.67)) * 5.0;
      cImg.data[idx] = clamp(Math.round(cr + grain), 12, 245);
      cImg.data[idx + 1] = clamp(Math.round(cg + grain), 12, 245);
      cImg.data[idx + 2] = clamp(Math.round(cb + grain * 0.7), 12, 245);
      cImg.data[idx + 3] = 255;

      const rv = clamp(Math.round(rough * 255), 24, 248);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      height[py * w + px] = hVal;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Paint Night Emissive Layer: glowing riverside boulevards, winding highway strings, and
  // hundreds of warm golden village & farmhouse light clusters wrapping 360° seamlessly!
  const drawWrappedCircle = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rad: number,
    color: string
  ) => {
    for (const dy of [-h, 0, h]) {
      if (cy + dy + rad >= 0 && cy + dy - rad <= h) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(cx, cy + dy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  // 1) Luminous golden riverside avenues following both banks of the winding sky-river 360°
  for (const side of [-1, 1]) {
    eCtx.strokeStyle = 'rgba(255, 192, 92, 0.52)';
    eCtx.lineWidth = 2.2;
    eCtx.beginPath();
    for (let step = 0; step <= 256; step++) {
      const v = step / 256;
      const phi = v * Math.PI * 2.0;
      const rx = getRiverCenterX(phi) + side * 1.48;
      const u = (rx / VALLEY_HALF_LEN) * 0.5 + 0.5;
      const px = u * w;
      const py = (1.0 - v) * h;
      if (step === 0) eCtx.moveTo(px, py);
      else eCtx.lineTo(px, py);
    }
    eCtx.stroke();

    // Individual warm streetlamp beads along both riverside roads
    for (let step = 0; step < 192; step++) {
      const v = step / 192;
      const phi = v * Math.PI * 2.0;
      const rx = getRiverCenterX(phi) + side * 1.48;
      const u = (rx / VALLEY_HALF_LEN) * 0.5 + 0.5;
      const px = u * w;
      const py = (1.0 - v) * h;
      drawWrappedCircle(eCtx, px, py, 2.0, 'rgba(255, 224, 152, 0.95)');
    }
  }

  // 2) Circumferential & axial glowing rural highway grid (wraps 360° upside-down!)
  for (let lane = 0; lane < 5; lane++) {
    const xLane = -9.2 + lane * 4.6;
    const px = ((xLane / VALLEY_HALF_LEN) * 0.5 + 0.5) * w;
    for (let step = 0; step < 120; step++) {
      const v = step / 120;
      const phi = v * Math.PI * 2.0;
      const s = sampleValley(xLane, phi);
      if (s.riverDist > 0.35) {
        const py = (1.0 - v) * h;
        drawWrappedCircle(eCtx, px, py, 1.5, 'rgba(248, 174, 72, 0.72)');
      }
    }
  }

  // 3) Warm illuminated village hamlets & scattered homestead windows (strictly outside river!)
  const villageCount = 46;
  for (let vIdx = 0; vIdx < villageCount; vIdx++) {
    const phi = rng() * Math.PI * 2.0;
    const xBase = (rng() * 2 - 1) * (VALLEY_HALF_LEN - 1.5);
    const sCenter = sampleValley(xBase, phi);
    if (sCenter.riverDist < 0.65) continue;

    const uCenter = (xBase / VALLEY_HALF_LEN) * 0.5 + 0.5;
    const vCenter = phi / (Math.PI * 2.0);
    const cx = uCenter * w;
    const cy = (1.0 - vCenter) * h;

    // Soft warm amber village halo
    const grad = eCtx.createRadialGradient(cx, cy, 1, cx, cy, 16 + rng() * 14);
    grad.addColorStop(0, 'rgba(255, 206, 118, 0.55)');
    grad.addColorStop(0.5, 'rgba(235, 146, 52, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    drawWrappedCircle(eCtx, cx, cy, 26, 'rgba(242, 168, 59, 0.14)');
    eCtx.fillStyle = grad;
    eCtx.beginPath();
    eCtx.arc(cx, cy, 26, 0, Math.PI * 2);
    eCtx.fill();

    // Cluster of crisp tiny golden house lights
    const houses = 9 + Math.floor(rng() * 14);
    for (let hi = 0; hi < houses; hi++) {
      const ox = (rng() - 0.5) * 38;
      const oy = (rng() - 0.5) * 28;
      const hx = clamp(cx + ox, 8, w - 8);
      const hy = ((cy + oy) % h + h) % h;
      const hPhi = (1.0 - hy / h) * Math.PI * 2.0;
      const hX = ((hx / w) * 2 - 1) * VALLEY_HALF_LEN;
      if (sampleValley(hX, hPhi).riverDist < 0.45) continue;

      const bright = rng() > 0.35;
      const rad = bright ? 2.1 : 1.4;
      const col = bright
        ? 'rgba(255, 232, 168, 0.96)'
        : rng() > 0.2
          ? 'rgba(246, 178, 76, 0.88)'
          : 'rgba(136, 205, 255, 0.72)';
      drawWrappedCircle(eCtx, hx, hy, rad, col);
    }
  }

  return {
    map: configureTexture(
      new THREE.CanvasTexture(colorCanvas),
      anisotropy,
      true,
      THREE.ClampToEdgeWrapping,
      THREE.RepeatWrapping
    ),
    normalMap: buildNormalFromHeight(height, w, h, 2.2, anisotropy, false, true),
    roughnessMap: configureTexture(
      new THREE.CanvasTexture(roughCanvas),
      anisotropy,
      false,
      THREE.ClampToEdgeWrapping,
      THREE.RepeatWrapping
    ),
    emissiveMap: configureTexture(
      new THREE.CanvasTexture(emissiveCanvas),
      anisotropy,
      true,
      THREE.ClampToEdgeWrapping,
      THREE.RepeatWrapping
    ),
  };
}

/**
 * 6. Silky Axial Zero-G Cloud Ribbon Texture (512x256)
 */
function createCloudRibbonTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);

  const hash = (x: number, y: number): number => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };

  const valueNoise = (x: number, y: number, periodX: number): number => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % periodX) + periodX) % periodX;
    const x1 = (x0 + 1) % periodX;
    const a = hash(x0, yi);
    const b = hash(x1, yi);
    const c = hash(x0, yi + 1);
    const d = hash(x1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };

  for (let py = 0; py < h; py++) {
    const ny = (py / (h - 1)) * 2 - 1;
    const edgeV = Math.pow(Math.max(0, 1 - ny * ny), 1.6);
    for (let px = 0; px < w; px++) {
      const nx = px / w;
      let fbm = 0;
      let amp = 0.55;
      let freqX = 6;
      let freqY = 3;
      for (let o = 0; o < 4; o++) {
        fbm += amp * valueNoise(nx * freqX + o * 1.7, (py / h) * freqY + o * 2.3, freqX);
        freqX *= 2;
        freqY *= 2;
        amp *= 0.5;
      }
      const wisp = smoothstep(0.32, 0.85, fbm) * edgeV;
      const idx = (py * w + px) * 4;
      img.data[idx] = 250;
      img.data[idx + 1] = 244;
      img.data[idx + 2] = 236;
      img.data[idx + 3] = clamp(Math.round(wisp * 235), 0, 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return configureTexture(
    new THREE.CanvasTexture(canvas),
    anisotropy,
    true,
    THREE.RepeatWrapping,
    THREE.ClampToEdgeWrapping
  );
}

/**
 * 7. Soft Radial Glow Sprite Texture (256x256)
 */
function createSoftGlowTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255, 252, 244, 1.0)');
  grad.addColorStop(0.22, 'rgba(255, 224, 166, 0.65)');
  grad.addColorStop(0.55, 'rgba(242, 168, 59, 0.18)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return configureTexture(
    new THREE.CanvasTexture(canvas),
    anisotropy,
    true,
    THREE.ClampToEdgeWrapping,
    THREE.ClampToEdgeWrapping
  );
}

/**
 * 8. Procedural Cosmic PMREM Environment Map (Gargantua golden hemisphere + sapphire cosmic rim)
 */
function createCosmicPMREM(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#070b14');

  // Monumental golden accretion-disk light card positioned in Gargantua's direction (-X, +Y, -Z)
  const goldenCard = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 18),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.65, 0.62), side: THREE.DoubleSide })
  );
  goldenCard.position.set(-18, 8, -22);
  goldenCard.lookAt(0, 0, 0);
  envScene.add(goldenCard);

  // Secondary warm golden bounce ring
  const upperArc = new THREE.Mesh(
    new THREE.TorusGeometry(14, 1.8, 12, 32),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.15, 0.45) })
  );
  upperArc.position.set(-16, 7, -20);
  upperArc.lookAt(0, 0, 0);
  envScene.add(upperArc);

  // Cool relativistic sapphire rim card on opposite cosmic side (+X, +Y, +Z)
  const iceCard = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.85, 1.35), side: THREE.DoubleSide })
  );
  iceCard.position.set(22, 12, 18);
  iceCard.lookAt(0, 0, 0);
  envScene.add(iceCard);

  // Soft warm nadir fill card
  const nadirCard = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 36),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 0.16, 0.12), side: THREE.DoubleSide })
  );
  nadirCard.position.set(0, -24, 0);
  nadirCard.lookAt(0, 0, 0);
  envScene.add(nadirCard);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();

  // Dispose temporary geometry/materials
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    }
  });

  return rt.texture;
}

export function createProceduralTexturePack(renderer: THREE.WebGLRenderer): ProceduralTexturePack {
  const anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const hull = createHullPBR(anisotropy);
  const goldFoil = createGoldFoilPBR(anisotropy);
  const mirrorArray = createMirrorPanelPBR(anisotropy);
  const docking = createDockingPBR(anisotropy);
  const valley = createValleyPBR(anisotropy);
  const cloudRibbon = createCloudRibbonTexture(anisotropy);
  const softGlow = createSoftGlowTexture(anisotropy);
  const envMap = createCosmicPMREM(renderer);

  const disposePack = (m: PBRMaterialMaps) => {
    m.map.dispose();
    m.normalMap.dispose();
    m.roughnessMap.dispose();
    m.emissiveMap?.dispose();
  };

  return {
    hull,
    goldFoil,
    mirrorArray,
    docking,
    valley,
    cloudRibbon,
    softGlow,
    envMap,
    dispose: () => {
      disposePack(hull);
      disposePack(goldFoil);
      disposePack(mirrorArray);
      disposePack(docking);
      disposePack(valley);
      cloudRibbon.dispose();
      softGlow.dispose();
      envMap.dispose();
    },
  };
}
