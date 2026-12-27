import * as THREE from 'three';
import {
  VALLEY_HALF_LEN,
  cylFbm,
  cylNoise,
  getRiverCenterX,
  getRiverHalfWidth,
  getRoadFactor,
  getTerrainHeight,
  hash2,
  lerp,
  smoothstep,
} from './valleyMath';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

export interface ProceduralTextures {
  hull: PBRTextureSet;
  goldFoil: PBRTextureSet;
  mirror: PBRTextureSet;
  valley: PBRTextureSet;
  soilSection: PBRTextureSet;
  waterNormal: THREE.CanvasTexture;
  envMap: THREE.Texture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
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
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Convert a floating-point heightfield [0..1] into a crisp tangent-space normal map via Sobel */
function heightToNormalCanvas(
  height: Float32Array,
  w: number,
  h: number,
  strength: number,
  wrapX = true,
  wrapY = true
): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const d = img.data;

  const sample = (x: number, y: number): number => {
    const sx = wrapX ? ((x % w) + w) % w : Math.max(0, Math.min(w - 1, x));
    const sy = wrapY ? ((y % h) + h) % h : Math.max(0, Math.min(h - 1, y));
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

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * w + x) * 4;
      d[idx] = Math.round(((-dx * invLen) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((-dy * invLen) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((dz * invLen) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** 1. Titanium-Composite Hard-Sci-Fi Hull PBR Set */
function createHullTextures(aniso: number): PBRTextureSet {
  const size = 1024;
  const [cColor, ctxC] = makeCanvas(size, size);
  const [cRough, ctxR] = makeCanvas(size, size);
  const [cEmis, ctxE] = makeCanvas(size, size);
  const height = new Float32Array(size * size);

  // Base brushed aerospace titanium-slate
  ctxC.fillStyle = '#7b828e';
  ctxC.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#737373';
  ctxR.fillRect(0, 0, size, size);
  ctxE.fillStyle = '#000000';
  ctxE.fillRect(0, 0, size, size);
  height.fill(0.55);

  // Draw interlocking armor plates with subtle tonal variation
  const cols = 8;
  const rows = 8;
  const pw = size / cols;
  const ph = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const rnd = hash2(c * 13.7 + 1.1, r * 29.3 + 4.2);
      const x0 = Math.floor(c * pw);
      const y0 = Math.floor(r * ph);
      const w = Math.ceil(pw);
      const h = Math.ceil(ph);

      // Vary between warm titanium ivory-grey, cool slate, and dark composite
      const tone = rnd < 0.25 ? 116 : rnd < 0.72 ? 136 : 158;
      const warmShift = rnd > 0.75 ? 7 : rnd < 0.2 ? -5 : 2;
      ctxC.fillStyle = `rgb(${tone + warmShift}, ${tone + 1}, ${tone - warmShift + 4})`;
      ctxC.fillRect(x0 + 2, y0 + 2, w - 4, h - 4);

      const roughVal = Math.round(78 + rnd * 68);
      ctxR.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
      ctxR.fillRect(x0 + 2, y0 + 2, w - 4, h - 4);

      // Brushed metal micro-grain streaks
      ctxC.fillStyle = 'rgba(244, 238, 226, 0.045)';
      for (let s = 0; s < 14; s++) {
        const sy = y0 + 4 + Math.floor(hash2(c * 31 + s, r * 17) * (h - 8));
        ctxC.fillRect(x0 + 4, sy, w - 8, 1);
      }

      // Recessed seam groove into heightfield
      const plateH = 0.52 + (rnd - 0.5) * 0.08;
      for (let py = y0; py < Math.min(size, y0 + h); py++) {
        for (let px = x0; px < Math.min(size, x0 + w); px++) {
          const edgeDist = Math.min(px - x0, x0 + w - 1 - px, py - y0, y0 + h - 1 - py);
          let hv = plateH;
          if (edgeDist < 2) hv = 0.14;
          else if (edgeDist < 5) hv = lerp(0.28, plateH, (edgeDist - 2) / 3);
          height[py * size + px] = hv;
        }
      }

      // Crisp panel seam line
      ctxC.strokeStyle = 'rgba(18, 22, 30, 0.72)';
      ctxC.lineWidth = 2.5;
      ctxC.strokeRect(x0 + 1, y0 + 1, w - 2, h - 2);

      // Subtle bevel specular lip
      ctxC.strokeStyle = 'rgba(244, 238, 226, 0.18)';
      ctxC.lineWidth = 1;
      ctxC.strokeRect(x0 + 3, y0 + 3, w - 6, h - 6);

      // Corner fasteners & rivets
      const inset = 10;
      const rivets = [
        [x0 + inset, y0 + inset],
        [x0 + w - inset, y0 + inset],
        [x0 + inset, y0 + h - inset],
        [x0 + w - inset, y0 + h - inset],
      ];
      ctxC.fillStyle = 'rgba(25, 30, 38, 0.55)';
      for (const [rx, ry] of rivets) {
        ctxC.beginPath();
        ctxC.arc(rx, ry, 2.2, 0, Math.PI * 2);
        ctxC.fill();
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const ix = Math.max(0, Math.min(size - 1, Math.round(rx + dx)));
            const iy = Math.max(0, Math.min(size - 1, Math.round(ry + dy)));
            height[iy * size + ix] = 0.78;
          }
        }
      }

      // Radiator louver vents on select bays
      if ((c + r * 3) % 7 === 0) {
        ctxC.fillStyle = '#313742';
        ctxC.fillRect(x0 + 18, y0 + 22, w - 36, h - 44);
        ctxR.fillStyle = '#c8c8c8';
        ctxR.fillRect(x0 + 18, y0 + 22, w - 36, h - 44);
        for (let ly = y0 + 28; ly < y0 + h - 26; ly += 8) {
          ctxC.fillStyle = '#5c6472';
          ctxC.fillRect(x0 + 22, ly, w - 44, 3);
          for (let px = x0 + 22; px < x0 + w - 22; px++) {
            height[ly * size + px] = 0.72;
            height[(ly + 3) * size + px] = 0.18;
          }
        }
      }

      // Subtle warm amber hull markings & observation port slits
      if ((r === 2 || r === 6) && c % 2 === 0) {
        ctxC.fillStyle = 'rgba(224, 152, 54, 0.78)';
        ctxC.fillRect(x0 + 16, y0 + h - 18, 28, 5);
        ctxC.fillStyle = 'rgba(244, 238, 226, 0.65)';
        ctxC.font = '600 10px monospace';
        ctxC.fillText(`C-0${c + 1}`, x0 + 50, y0 + h - 12);
      }

      // Warm illuminated observation slit windows
      if ((c * 5 + r * 3) % 11 === 0) {
        const wx = x0 + 28;
        const wy = y0 + Math.floor(h * 0.45);
        const ww = 34;
        const wh = 8;
        ctxC.fillStyle = '#181d26';
        ctxC.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
        ctxE.fillStyle = rnd > 0.45 ? '#f5b858' : '#7bc7ff';
        ctxE.fillRect(wx, wy, ww, wh);
      }
    }
  }

  // Add subtle orbital weathering noise
  for (let i = 0; i < 4200; i++) {
    const x = Math.floor(hash2(i * 1.13, 2.7) * size);
    const y = Math.floor(hash2(i * 3.71, 8.9) * size);
    const rad = 1 + hash2(i, 5.5) * 2.5;
    ctxC.fillStyle = i % 2 === 0 ? 'rgba(15,18,25,0.12)' : 'rgba(244,238,226,0.08)';
    ctxC.fillRect(x, y, rad * 3, 1);
  }

  const cNormal = heightToNormalCanvas(height, size, size, 3.6);
  return {
    map: configureTexture(cColor, aniso, true, 4, 2),
    normalMap: configureTexture(cNormal, aniso, false, 4, 2),
    roughnessMap: configureTexture(cRough, aniso, false, 4, 2),
    emissiveMap: configureTexture(cEmis, aniso, true, 4, 2),
  };
}

/** 2. Crinkled Gold MLI Kapton Thermal Blanket PBR Set */
function createGoldFoilTextures(aniso: number): PBRTextureSet {
  const size = 512;
  const [cColor, ctxC] = makeCanvas(size, size);
  const [cRough, ctxR] = makeCanvas(size, size);
  const height = new Float32Array(size * size);

  const imgC = ctxC.createImageData(size, size);
  const imgR = ctxR.createImageData(size, size);

  // Voronoi-like angular crinkled facets for realistic spacecraft MLI gold foil
  const cellCount = 26;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < cellCount; i++) {
    pts.push([hash2(i * 7.3, 1.9), hash2(i * 11.7, 5.3)]);
  }

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      let d1 = 99;
      let d2 = 99;
      for (let i = 0; i < cellCount; i++) {
        let dx = Math.abs(nx - pts[i][0]);
        let dy = Math.abs(ny - pts[i][1]);
        if (dx > 0.5) dx = 1 - dx;
        if (dy > 0.5) dy = 1 - dy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < d1) {
          d2 = d1;
          d1 = dist;
        } else if (dist < d2) {
          d2 = dist;
        }
      }

      const ridge = Math.max(0, Math.min(1, (d2 - d1) * 9.0));
      const micro = Math.sin((nx * 19 + ny * 13) * Math.PI * 2) * 0.12 +
        Math.cos((nx * 31 - ny * 23) * Math.PI * 2) * 0.08;
      const hv = Math.max(0, Math.min(1, ridge * 0.78 + 0.22 + micro));
      height[y * size + x] = hv;

      const idx = (y * size + x) * 4;
      imgC.data[idx] = Math.round(lerp(186, 250, hv));
      imgC.data[idx + 1] = Math.round(lerp(128, 202, hv));
      imgC.data[idx + 2] = Math.round(lerp(36, 92, hv));
      imgC.data[idx + 3] = 255;

      const rVal = Math.round(lerp(118, 46, hv));
      imgR.data[idx] = rVal;
      imgR.data[idx + 1] = rVal;
      imgR.data[idx + 2] = rVal;
      imgR.data[idx + 3] = 255;
    }
  }

  ctxC.putImageData(imgC, 0, 0);
  ctxR.putImageData(imgR, 0, 0);
  const cNormal = heightToNormalCanvas(height, size, size, 4.8);

  return {
    map: configureTexture(cColor, aniso, true, 3, 2),
    normalMap: configureTexture(cNormal, aniso, false, 3, 2),
    roughnessMap: configureTexture(cRough, aniso, false, 3, 2),
  };
}

/** 3. Solar Reflector Mirror Shutter Panel PBR Set */
function createMirrorTextures(aniso: number): PBRTextureSet {
  const size = 512;
  const [cColor, ctxC] = makeCanvas(size, size);
  const [cRough, ctxR] = makeCanvas(size, size);
  const height = new Float32Array(size * size);

  ctxC.fillStyle = '#d6d2c8';
  ctxC.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#262626';
  ctxR.fillRect(0, 0, size, size);
  height.fill(0.7);

  const cols = 8;
  const rows = 4;
  const pw = size / cols;
  const ph = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = Math.floor(c * pw);
      const y0 = Math.floor(r * ph);
      const rnd = hash2(c * 5.7, r * 13.1);

      const grad = ctxC.createLinearGradient(x0, y0, x0 + pw, y0 + ph);
      const tint = Math.round(208 + rnd * 26);
      grad.addColorStop(0, `rgb(${tint + 8}, ${tint + 2}, ${tint - 12})`);
      grad.addColorStop(0.5, `rgb(${tint + 14}, ${tint + 10}, ${tint - 4})`);
      grad.addColorStop(1, `rgb(${tint - 4}, ${tint - 6}, ${tint - 16})`);
      ctxC.fillStyle = grad;
      ctxC.fillRect(x0 + 3, y0 + 3, pw - 6, ph - 6);

      // Highly polished mirror roughness inside tiles, matte titanium seams
      ctxR.fillStyle = `rgb(${26 + Math.round(rnd * 14)}, ${26 + Math.round(rnd * 14)}, ${26 + Math.round(rnd * 14)})`;
      ctxR.fillRect(x0 + 3, y0 + 3, pw - 6, ph - 6);

      ctxC.strokeStyle = '#3c434f';
      ctxC.lineWidth = 4;
      ctxC.strokeRect(x0 + 1, y0 + 1, pw - 2, ph - 2);
      ctxR.strokeStyle = '#b4b4b4';
      ctxR.lineWidth = 5;
      ctxR.strokeRect(x0 + 1, y0 + 1, pw - 2, ph - 2);

      for (let py = y0; py < Math.min(size, y0 + ph); py++) {
        for (let px = x0; px < Math.min(size, x0 + pw); px++) {
          const dEdge = Math.min(px - x0, x0 + pw - 1 - px, py - y0, y0 + ph - 1 - py);
          height[py * size + px] = dEdge < 3 ? 0.25 : 0.72 + (rnd - 0.5) * 0.04;
        }
      }
    }
  }

  const cNormal = heightToNormalCanvas(height, size, size, 3.2);
  return {
    map: configureTexture(cColor, aniso, true, 3, 1),
    normalMap: configureTexture(cNormal, aniso, false, 3, 1),
    roughnessMap: configureTexture(cRough, aniso, false, 3, 1),
  };
}

/** 4. Inverted-Gravity Pastoral Valley Farmland PBR Set (organic Midwest patchwork synced with valleyMath!) */
function createValleyTextures(aniso: number): PBRTextureSet {
  const w = 1536;
  const h = 1024;
  const [cColor, ctxC] = makeCanvas(w, h);
  const [cRough, ctxR] = makeCanvas(w, h);
  const [cEmis, ctxE] = makeCanvas(w, h);

  const imgC = ctxC.createImageData(w, h);
  const imgR = ctxR.createImageData(w, h);
  const imgE = ctxE.createImageData(w, h);
  const height = new Float32Array(w * h);

  // Curated Midwest Interstellar pastoral agricultural palette (organic earth & golden wheat, zero neon!)
  const farmPalettes: Array<[number, number, number]> = [
    [186, 152, 88],  // sunlit golden wheat
    [154, 122, 68],  // harvested warm barley
    [92, 110, 66],   // sage pasture meadow
    [72, 92, 56],    // rich valley alfalfa
    [116, 94, 68],   // plowed dark loam
    [136, 124, 78],  // golden hayfield
    [56, 76, 48],    // deep cedar-pine woodland
    [168, 136, 78],  // ripening cornfield
    [82, 98, 62],    // terraced orchard grass
  ];

  for (let py = 0; py < h; py++) {
    const v = py / h;
    const theta = v * Math.PI * 2;
    const rx = getRiverCenterX(theta);
    const rw = getRiverHalfWidth(theta);

    for (let px = 0; px < w; px++) {
      const u = px / w;
      const x = (u * 2 - 1) * VALLEY_HALF_LEN;

      const distRiver = Math.abs(x - rx);
      const elev = getTerrainHeight(x, theta);
      const road = getRoadFactor(x, theta);
      const fbm = cylFbm(x * 1.3, theta);
      const fbmFine = cylNoise(x, theta, 1.85, 36, 11);

      // Multi-scale irregular organic field parcels warped gently by terrain contours (NO rigid checkerboard!)
      const warpX = (fbm - 0.5) * 1.45;
      const warpV = (cylNoise(x, theta, 0.35, 8, 7) - 0.5) * 0.045;
      const fx = (x + 24 + warpX) * 0.62;
      const fv = (((v + warpV) % 1) + 1) % 1 * 22;

      const macroX = Math.floor(fx * 0.5);
      const macroT = Math.floor(fv * 0.5);
      const subSplit = hash2(macroX * 13.7, macroT * 29.3);

      // Subdivide half of the parcels horizontally or circumferentially for varied aerial farm sizes!
      const cellX = subSplit > 0.45 ? Math.floor(fx) : macroX * 2;
      const cellT = subSplit < 0.62 ? Math.floor(fv) : macroT * 2;
      const localU = fx - Math.floor(fx);
      const localV = fv - Math.floor(fv);

      const cellRand = hash2(cellX * 19.1 + 3.1, cellT * 37.7 + 1.9);
      const pal = farmPalettes[Math.floor(cellRand * farmPalettes.length) % farmPalettes.length];

      // Plowed crop row striations + organic woodland biome blending
      const furrowPhase = cellRand > 0.5 ? localU * 14.0 : localV * 16.0;
      const furrow = Math.sin(furrowPhase * Math.PI * 2) * 0.5 + 0.5;
      const borderWidth = 0.038;
      const hedgerow =
        (subSplit > 0.45 && (localU < borderWidth || localU > 1 - borderWidth)) ||
        (subSplit < 0.62 && (localV < borderWidth || localV > 1 - borderWidth))
          ? 1.0
          : 0.0;

      // Soft biome color modulation so neighboring fields harmonize organically
      const macroTone = 0.84 + fbm * 0.30 + (fbmFine - 0.5) * 0.14;
      let r = pal[0] * (0.90 + furrow * 0.12) * macroTone;
      let g = pal[1] * (0.90 + furrow * 0.12) * macroTone;
      let b = pal[2] * (0.90 + furrow * 0.12) * macroTone;

      // Natural woodland forest groves blanketing ridges & river-bend groves
      const forestMask = smoothstep(0.56, 0.78, fbm + (elev - 0.34) * 0.65);
      r = lerp(r, 44 + fbmFine * 22, forestMask * 0.72);
      g = lerp(g, 62 + fbmFine * 24, forestMask * 0.72);
      b = lerp(b, 40 + fbmFine * 14, forestMask * 0.72);

      // Subtle dark cypress-hedgerow windbreaks between fields
      if (hedgerow > 0.5 && forestMask < 0.5) {
        r = lerp(r, 42, 0.42);
        g = lerp(g, 56, 0.42);
        b = lerp(b, 38, 0.42);
      }

      // Higher rocky terraced hillsides toward the amphitheater endcaps
      const hillFactor = smoothstep(0.40, 0.56, elev);
      r = lerp(r, 82 + fbmFine * 30, hillFactor * 0.55);
      g = lerp(g, 88 + fbmFine * 24, hillFactor * 0.55);
      b = lerp(b, 68 + fbmFine * 18, hillFactor * 0.55);

      // Endcap structural park embankment
      const endRim = smoothstep(10.8, VALLEY_HALF_LEN, Math.abs(x));
      r = lerp(r, 98, endRim * 0.62);
      g = lerp(g, 96, endRim * 0.62);
      b = lerp(b, 92, endRim * 0.62);

      let rough = 228 - furrow * 16;
      let hv = elev + furrow * 0.02 + hedgerow * 0.025 + forestMask * 0.03;

      // Lush green riparian bank -> warm sandy shingle -> deep submerged riverbed
      if (distRiver < rw * 1.55) {
        const ripT = smoothstep(rw * 1.05, rw * 1.55, distRiver);
        r = lerp(52, r, ripT * 0.65 + 0.35);
        g = lerp(74, g, ripT * 0.65 + 0.35);
        b = lerp(48, b, ripT * 0.65 + 0.35);
      }
      if (distRiver < rw * 1.32) {
        const bankT = smoothstep(rw * 0.88, rw * 1.32, distRiver);
        const wetBedR = 20;
        const wetBedG = 36;
        const wetBedB = 50;
        const sandR = 138;
        const sandG = 122;
        const sandB = 96;
        const mixBank = smoothstep(rw * 0.72, rw * 1.02, distRiver);
        const br = lerp(wetBedR, sandR, mixBank);
        const bg = lerp(wetBedG, sandG, mixBank);
        const bb = lerp(wetBedB, sandB, mixBank);

        r = lerp(br, r, bankT);
        g = lerp(bg, g, bankT);
        b = lerp(bb, b, bankT);
        rough = lerp(96, rough, bankT);
      }

      // Scenic limestone-paved country roadways
      if (road > 0.1 && distRiver > rw * 0.92) {
        r = lerp(r, 134, road * 0.68);
        g = lerp(g, 126, road * 0.68);
        b = lerp(b, 114, road * 0.68);
        rough = lerp(rough, 178, road * 0.6);
        hv = lerp(hv, elev + 0.012, road * 0.6);
      }

      // Nighttime Golden Constellation Emissive Map (curving road pearls + delicate village hamlets!)
      let er = 0;
      let eg = 0;
      let eb = 0;
      if (distRiver > rw * 1.04 && Math.abs(x) < VALLEY_HALF_LEN - 0.55) {
        if (road > 0.38) {
          const lampBead = Math.pow(Math.max(0, Math.sin(theta * 64.0 + x * 3.8)), 8.0);
          const glow = road * (0.28 + 1.15 * lampBead);
          er += 255 * glow;
          eg += 184 * glow;
          eb += 86 * glow;
        }
        // Organic glowing rural homestead clusters & village lights scattered across fields
        const hamletNoise = cylNoise(x, theta, 2.2, 54, 15);
        if (hamletNoise > 0.78 && forestMask < 0.6) {
          const spark = cylNoise(x, theta, 7.5, 168, 21);
          if (spark > 0.68) {
            const intensity = (spark - 0.68) * 3.4;
            er += 255 * intensity;
            eg += 196 * intensity;
            eb += 106 * intensity;
          }
        }
      }

      const idx = (py * w + px) * 4;
      imgC.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      imgC.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      imgC.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      imgC.data[idx + 3] = 255;

      const rByte = Math.max(40, Math.min(250, Math.round(rough)));
      imgR.data[idx] = rByte;
      imgR.data[idx + 1] = rByte;
      imgR.data[idx + 2] = rByte;
      imgR.data[idx + 3] = 255;

      imgE.data[idx] = Math.max(0, Math.min(255, Math.round(er)));
      imgE.data[idx + 1] = Math.max(0, Math.min(255, Math.round(eg)));
      imgE.data[idx + 2] = Math.max(0, Math.min(255, Math.round(eb)));
      imgE.data[idx + 3] = 255;

      height[py * w + px] = Math.max(0, Math.min(1, hv));
    }
  }

  ctxC.putImageData(imgC, 0, 0);
  ctxR.putImageData(imgR, 0, 0);
  ctxE.putImageData(imgE, 0, 0);

  const cNormal = heightToNormalCanvas(height, w, h, 4.4, false, true);

  return {
    map: configureTexture(cColor, aniso, true, 1, 1, THREE.ClampToEdgeWrapping, THREE.RepeatWrapping),
    normalMap: configureTexture(cNormal, aniso, false, 1, 1, THREE.ClampToEdgeWrapping, THREE.RepeatWrapping),
    roughnessMap: configureTexture(cRough, aniso, false, 1, 1, THREE.ClampToEdgeWrapping, THREE.RepeatWrapping),
    emissiveMap: configureTexture(cEmis, aniso, true, 1, 1, THREE.ClampToEdgeWrapping, THREE.RepeatWrapping),
  };
}

/** 5. Cutaway Soil-Bedrock & Subsurface Conduit Cross-Section PBR Set */
function createSoilSectionTextures(aniso: number): PBRTextureSet {
  const w = 512;
  const h = 128;
  const [cColor, ctxC] = makeCanvas(w, h);
  const [cRough, ctxR] = makeCanvas(w, h);
  const height = new Float32Array(w * h);

  // Stratified artificial soil crust over structural aluminum-titanium deck
  const grad = ctxC.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#4f603c'); // topsoil turf lip
  grad.addColorStop(0.18, '#5a4431'); // dark organic loam
  grad.addColorStop(0.48, '#46382d'); // engineered aggregate substrate
  grad.addColorStop(0.72, '#3c434d'); // titanium honeycomb structural deck
  grad.addColorStop(1.0, '#2a3038'); // pressure liner
  ctxC.fillStyle = grad;
  ctxC.fillRect(0, 0, w, h);

  ctxR.fillStyle = '#c4c4c4';
  ctxR.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const n = hash2(Math.floor(x / 3), Math.floor(y / 3));
      height[y * w + x] = 0.45 + n * 0.25 + (y > h * 0.68 ? 0.15 : 0);
    }
  }

  // Subsurface water/power utility conduits visible along cutaway edge!
  for (let x = 24; x < w; x += 64) {
    ctxC.fillStyle = '#b98338';
    ctxC.beginPath();
    ctxC.arc(x, Math.round(h * 0.78), 7, 0, Math.PI * 2);
    ctxC.fill();
    ctxC.strokeStyle = '#1b2029';
    ctxC.lineWidth = 2;
    ctxC.stroke();
    ctxR.fillStyle = '#484848';
    ctxR.beginPath();
    ctxR.arc(x, Math.round(h * 0.78), 7, 0, Math.PI * 2);
    ctxR.fill();
  }

  const cNormal = heightToNormalCanvas(height, w, h, 3.5);
  return {
    map: configureTexture(cColor, aniso, true, 4, 1),
    normalMap: configureTexture(cNormal, aniso, false, 4, 1),
    roughnessMap: configureTexture(cRough, aniso, false, 4, 1),
  };
}

/** 6. Seamless Animated Water Ripple Normal Map */
function createWaterNormalTexture(aniso: number): THREE.CanvasTexture {
  const size = 512;
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      let val = 0;
      val += Math.sin(u * 4 + v * 2) * 0.28;
      val += Math.cos(u * 7 - v * 5 + 1.1) * 0.22;
      val += Math.sin(u * 13 + v * 9 - 0.7) * 0.16;
      val += Math.cos(u * 19 - v * 17 + 2.3) * 0.11;
      val += Math.sin(u * 31 + v * 23) * 0.06;
      height[y * size + x] = val * 0.5 + 0.5;
    }
  }

  const cNormal = heightToNormalCanvas(height, size, size, 2.8);
  return configureTexture(cNormal, aniso, false, 4, 16);
}

/** 7. Procedural Cosmic + Gargantua Golden PMREM Environment Map */
function createCosmicEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const w = 1024;
  const h = 512;
  const [canvas, ctx] = makeCanvas(w, h);

  // Deep obsidian space gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#070b15');
  bg.addColorStop(0.5, '#0d1322');
  bg.addColorStop(1, '#05070d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Intense molten-gold Gargantua reflection lobe (upper-left-rear azimuth)
  const g1 = ctx.createRadialGradient(w * 0.26, h * 0.42, 8, w * 0.26, h * 0.42, 210);
  g1.addColorStop(0, 'rgba(255, 240, 200, 1.0)');
  g1.addColorStop(0.24, 'rgba(242, 168, 59, 0.92)');
  g1.addColorStop(0.58, 'rgba(224, 98, 45, 0.34)');
  g1.addColorStop(1, 'rgba(6, 8, 13, 0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  // Horizontal accretion streak reflection highlight
  const gBand = ctx.createLinearGradient(0, h * 0.36, 0, h * 0.48);
  gBand.addColorStop(0, 'rgba(242, 168, 59, 0)');
  gBand.addColorStop(0.5, 'rgba(255, 224, 164, 0.42)');
  gBand.addColorStop(1, 'rgba(242, 168, 59, 0)');
  ctx.fillStyle = gBand;
  ctx.fillRect(w * 0.08, h * 0.36, w * 0.38, h * 0.12);

  // Relativistic ice-blue cosmic counter-fill on opposite side
  const g2 = ctx.createRadialGradient(w * 0.78, h * 0.38, 10, w * 0.78, h * 0.38, 220);
  g2.addColorStop(0, 'rgba(135, 204, 255, 0.62)');
  g2.addColorStop(0.45, 'rgba(65, 118, 185, 0.25)');
  g2.addColorStop(1, 'rgba(6, 8, 13, 0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);

  // Warm sunlight reflection strip for the interior solar pipe bounce
  const g3 = ctx.createRadialGradient(w * 0.5, h * 0.15, 6, w * 0.5, h * 0.15, 140);
  g3.addColorStop(0, 'rgba(244, 238, 226, 0.45)');
  g3.addColorStop(1, 'rgba(6, 8, 13, 0)');
  ctx.fillStyle = g3;
  ctx.fillRect(0, 0, w, h);

  // Pinpoint starfield glints for sharp metallic specular kicks
  for (let i = 0; i < 650; i++) {
    const sx = hash2(i * 3.17, 1.3) * w;
    const sy = hash2(i * 7.91, 9.4) * h;
    const bright = hash2(i, 4.2);
    const rad = bright > 0.94 ? 1.8 : 0.9;
    ctx.fillStyle =
      bright > 0.8
        ? 'rgba(255, 240, 212, 0.9)'
        : bright > 0.45
          ? 'rgba(182, 218, 255, 0.7)'
          : 'rgba(244, 238, 226, 0.45)';
    ctx.beginPath();
    ctx.arc(sx, sy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const eqTex = new THREE.CanvasTexture(canvas);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;
  eqTex.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(eqTex);
  eqTex.dispose();
  pmrem.dispose();
  return rt.texture;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextures {
  const aniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const hull = createHullTextures(aniso);
  const goldFoil = createGoldFoilTextures(aniso);
  const mirror = createMirrorTextures(aniso);
  const valley = createValleyTextures(aniso);
  const soilSection = createSoilSectionTextures(aniso);
  const waterNormal = createWaterNormalTexture(aniso);
  const envMap = createCosmicEnvMap(renderer);

  const disposeSet = (set: PBRTextureSet) => {
    set.map.dispose();
    set.normalMap.dispose();
    set.roughnessMap.dispose();
    set.emissiveMap?.dispose();
  };

  return {
    hull,
    goldFoil,
    mirror,
    valley,
    soilSection,
    waterNormal,
    envMap,
    dispose: () => {
      disposeSet(hull);
      disposeSet(goldFoil);
      disposeSet(mirror);
      disposeSet(valley);
      disposeSet(soilSection);
      waterNormal.dispose();
      envMap.dispose();
    },
  };
}
