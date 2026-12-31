import * as THREE from 'three';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap?: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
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

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Converts a grayscale height canvas into an OpenGL tangent-space normal map canvas. */
function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.4): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const [out, outCtx] = makeCanvas(w, h);
  const dst = outCtx.createImageData(w, h);

  const sample = (x: number, y: number): number => {
    const xx = (x + w) % w;
    const yy = (y + h) % h;
    return src[(yy * w + xx) * 4] / 255;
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
      const invLen = 1 / Math.hypot(dx, dy, dz);
      const idx = (y * w + x) * 4;
      dst.data[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      dst.data[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      dst.data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst.data[idx + 3] = 255;
    }
  }
  outCtx.putImageData(dst, 0, 0);
  return out;
}

/** Weathered warm ochre-yellow Chan temple plaster walls (古刹黄墙). */
export function createOchreWallTextures(): PBRTextureSet {
  const size = 512;
  const rng = mulberry32(1042);
  const [col, cCtx] = makeCanvas(size, size);
  const [hgt, hCtx] = makeCanvas(size, size);
  const [rgh, rCtx] = makeCanvas(size, size);

  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#c88d3a');
  grad.addColorStop(0.55, '#d59d45');
  grad.addColorStop(0.88, '#b98236');
  grad.addColorStop(1, '#7e6338');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);

  // Subtle stucco mottling & rain streaks
  for (let i = 0; i < 650; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 8 + rng() * 34;
    const dark = rng() > 0.48;
    cCtx.fillStyle = dark
      ? `rgba(118, 72, 24, ${0.03 + rng() * 0.05})`
      : `rgba(244, 212, 138, ${0.03 + rng() * 0.05})`;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const hv = Math.round(112 + rng() * 32);
    hCtx.fillStyle = `rgba(${hv},${hv},${hv},0.22)`;
    hCtx.beginPath();
    hCtx.arc(x, y, r * 0.65, 0, Math.PI * 2);
    hCtx.fill();
  }

  // Soft vertical rainwater weathering near top & damp moss hint at bottom
  for (let i = 0; i < 90; i++) {
    const x = rng() * size;
    const w = 2 + rng() * 7;
    const h = 80 + rng() * 240;
    cCtx.fillStyle = `rgba(92, 62, 28, ${0.04 + rng() * 0.06})`;
    cCtx.fillRect(x, 0, w, h);
    rCtx.fillStyle = `rgba(155, 155, 155, ${0.08 + rng() * 0.1})`;
    rCtx.fillRect(x, 0, w, h);
  }
  for (let i = 0; i < 70; i++) {
    const x = rng() * size;
    const y = size - rng() * 68;
    cCtx.fillStyle = `rgba(68, 92, 56, ${0.06 + rng() * 0.11})`;
    cCtx.beginPath();
    cCtx.arc(x, y, 8 + rng() * 18, 0, Math.PI * 2);
    cCtx.fill();
  }

  return {
    map: finalizeTexture(col, true, 2, 1),
    normalMap: finalizeTexture(heightToNormalCanvas(hgt, 2.0), false, 2, 1),
    roughnessMap: finalizeTexture(rgh, false, 2, 1),
  };
}

/** Weathered charcoal-celadon glazed barrel roof tiles (青瓦筒瓦). */
export function createRoofTileTextures(): PBRTextureSet {
  const size = 512;
  const rng = mulberry32(2077);
  const [col, cCtx] = makeCanvas(size, size);
  const [hgt, hCtx] = makeCanvas(size, size);
  const [rgh, rCtx] = makeCanvas(size, size);

  cCtx.fillStyle = '#313a40';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#505050';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#8e8e8e';
  rCtx.fillRect(0, 0, size, size);

  const cols = 16;
  const rows = 14;
  const cw = size / cols;
  const rh = size / rows;

  for (let c = 0; c < cols; c++) {
    const x0 = c * cw;
    // Barrel tile gradient across width
    const cg = cCtx.createLinearGradient(x0, 0, x0 + cw, 0);
    const toneShift = (rng() - 0.5) * 14;
    cg.addColorStop(0.0, `rgb(${32 + toneShift}, ${40 + toneShift}, ${46 + toneShift})`);
    cg.addColorStop(0.25, `rgb(${56 + toneShift}, ${68 + toneShift}, ${74 + toneShift})`);
    cg.addColorStop(0.55, `rgb(${78 + toneShift}, ${92 + toneShift}, ${96 + toneShift})`);
    cg.addColorStop(0.85, `rgb(${44 + toneShift}, ${54 + toneShift}, ${60 + toneShift})`);
    cg.addColorStop(1.0, `rgb(${24 + toneShift}, ${30 + toneShift}, ${36 + toneShift})`);
    cCtx.fillStyle = cg;
    cCtx.fillRect(x0, 0, cw, size);

    const hg = hCtx.createLinearGradient(x0, 0, x0 + cw, 0);
    hg.addColorStop(0, '#222222');
    hg.addColorStop(0.5, '#f0f0f0');
    hg.addColorStop(1, '#222222');
    hCtx.fillStyle = hg;
    hCtx.fillRect(x0, 0, cw, size);

    for (let r = 0; r < rows; r++) {
      const y0 = r * rh;
      // Tile overlap shadow line
      cCtx.fillStyle = 'rgba(12, 16, 20, 0.48)';
      cCtx.fillRect(x0, y0, cw, 4);
      // Glaze highlight near lip
      cCtx.fillStyle = 'rgba(165, 188, 190, 0.14)';
      cCtx.fillRect(x0 + cw * 0.25, y0 + rh - 6, cw * 0.45, 3);
      hCtx.fillStyle = 'rgba(20,20,20,0.65)';
      hCtx.fillRect(x0, y0, cw, 3);
      // Occasional moss speck in tile valleys
      if (rng() < 0.18) {
        cCtx.fillStyle = `rgba(74, 108, 66, ${0.18 + rng() * 0.22})`;
        cCtx.fillRect(x0, y0 + 2, 5, rh * 0.65);
      }
      // Subtle roughness variation
      const rv = Math.round(92 + rng() * 55);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x0 + 2, y0 + 2, cw - 4, rh - 4);
    }
  }

  return {
    map: finalizeTexture(col, true, 4, 2),
    normalMap: finalizeTexture(heightToNormalCanvas(hgt, 3.6), false, 4, 2),
    roughnessMap: finalizeTexture(rgh, false, 4, 2),
  };
}

/** Mossy bluestone temple courtyard flagstones (青石板). */
export function createBluestoneTextures(): PBRTextureSet {
  const size = 512;
  const rng = mulberry32(3089);
  const [col, cCtx] = makeCanvas(size, size);
  const [hgt, hCtx] = makeCanvas(size, size);
  const [rgh, rCtx] = makeCanvas(size, size);

  cCtx.fillStyle = '#47544c';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#202020';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  const rows = 6;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const cw = size / cols;
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset;
      const y = r * rh;
      const v = Math.round(108 + (rng() - 0.5) * 28);
      const b = Math.round(v + 8 + rng() * 8);
      const g = Math.round(v + 5 + rng() * 6);
      cCtx.fillStyle = `rgb(${v}, ${g}, ${b})`;
      cCtx.fillRect(x + 3, y + 3, cw - 6, rh - 6);

      // Inner chiselled stone speckles
      for (let k = 0; k < 24; k++) {
        const sx = x + 6 + rng() * (cw - 12);
        const sy = y + 6 + rng() * (rh - 12);
        cCtx.fillStyle = rng() > 0.5 ? 'rgba(215,222,220,0.08)' : 'rgba(35,44,46,0.12)';
        cCtx.fillRect(sx, sy, 4 + rng() * 14, 3 + rng() * 8);
      }

      // Moss hugging seams
      if (rng() < 0.65) {
        cCtx.fillStyle = `rgba(72, 108, 62, ${0.26 + rng() * 0.28})`;
        cCtx.fillRect(x + 2, y + 2, cw - 4, 4);
        cCtx.fillRect(x + 2, y + 2, 4, rh - 4);
      }

      const hv = Math.round(170 + rng() * 48);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(x + 4, y + 4, cw - 8, rh - 8);

      const rv = Math.round(145 + rng() * 55);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x + 4, y + 4, cw - 8, rh - 8);
    }
  }

  return {
    map: finalizeTexture(col, true, 6, 6),
    normalMap: finalizeTexture(heightToNormalCanvas(hgt, 2.8), false, 6, 6),
    roughnessMap: finalizeTexture(rgh, false, 6, 6),
  };
}

/** Carved white stone balustrade / bridge marble (汉白玉云纹). */
export function createCarvedMarbleTextures(): PBRTextureSet {
  const size = 512;
  const rng = mulberry32(4111);
  const [col, cCtx] = makeCanvas(size, size);
  const [hgt, hCtx] = makeCanvas(size, size);
  const [rgh, rCtx] = makeCanvas(size, size);

  cCtx.fillStyle = '#ddd7ca';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#a8a8a8';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, size, size);

  // Subtle marble veining & warm stone age patina
  for (let i = 0; i < 120; i++) {
    cCtx.strokeStyle = `rgba(148, 138, 122, ${0.05 + rng() * 0.08})`;
    cCtx.lineWidth = 1 + rng() * 3;
    cCtx.beginPath();
    const sy = rng() * size;
    cCtx.moveTo(0, sy);
    cCtx.bezierCurveTo(size * 0.33, sy + (rng() - 0.5) * 60, size * 0.66, sy + (rng() - 0.5) * 60, size, sy + (rng() - 0.5) * 40);
    cCtx.stroke();
  }

  // Carved traditional recessed frame + cloud scroll motif in center
  const drawCloudMotif = (ctx: CanvasRenderingContext2D, stroke: string, width: number) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.strokeRect(24, 24, size - 48, size - 48);
    ctx.strokeRect(42, 42, size - 84, size - 84);
    // Classical ruyi / cloud spirals
    for (let i = 0; i < 3; i++) {
      const cx = 128 + i * 128;
      const cy = size * 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0.2 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx - 28, cy + 12, 22, 0, Math.PI * 1.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 28, cy - 12, 22, Math.PI * 0.4, Math.PI * 2.0);
      ctx.stroke();
    }
  };

  drawCloudMotif(cCtx, 'rgba(116, 108, 95, 0.42)', 7);
  drawCloudMotif(hCtx, '#3a3a3a', 10);
  drawCloudMotif(rCtx, '#d8d8d8', 8);

  return {
    map: finalizeTexture(col, true, 1, 1),
    normalMap: finalizeTexture(heightToNormalCanvas(hgt, 3.0), false, 1, 1),
    roughnessMap: finalizeTexture(rgh, false, 1, 1),
  };
}

/** Gnarled ancient tree bark for golden ginkgo & cliff pines. */
export function createBarkTextures(): PBRTextureSet {
  const size = 256;
  const rng = mulberry32(5123);
  const [col, cCtx] = makeCanvas(size, size);
  const [hgt, hCtx] = makeCanvas(size, size);

  cCtx.fillStyle = '#5a4534';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const x = rng() * size;
    const w = 2 + rng() * 6;
    const dark = rng() > 0.45;
    cCtx.fillStyle = dark ? `rgba(38, 28, 20, ${0.28 + rng() * 0.3})` : `rgba(118, 96, 74, ${0.2 + rng() * 0.25})`;
    cCtx.fillRect(x, 0, w, size);
    hCtx.fillStyle = dark ? '#323232' : '#cfcfcf';
    hCtx.fillRect(x, 0, w * 0.85, size);
  }
  // Subtle green lichen spots
  for (let i = 0; i < 36; i++) {
    cCtx.fillStyle = `rgba(92, 118, 72, ${0.14 + rng() * 0.2})`;
    cCtx.beginPath();
    cCtx.arc(rng() * size, rng() * size, 4 + rng() * 11, 0, Math.PI * 2);
    cCtx.fill();
  }

  return {
    map: finalizeTexture(col, true, 2, 4),
    normalMap: finalizeTexture(heightToNormalCanvas(hgt, 3.2), false, 2, 4),
  };
}

/** Golden-green lacquered bamboo texture with dark nodes (竹节). */
export function createBambooTextures(): PBRTextureSet {
  const [col, cCtx] = makeCanvas(256, 512);
  const [hgt, hCtx] = makeCanvas(256, 512);
  const rng = mulberry32(6011);

  const g = cCtx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#80883a');
  g.addColorStop(0.35, '#b6b856');
  g.addColorStop(0.65, '#c7bd59');
  g.addColorStop(1, '#7a7e35');
  cCtx.fillStyle = g;
  cCtx.fillRect(0, 0, 256, 512);
  hCtx.fillStyle = '#888888';
  hCtx.fillRect(0, 0, 256, 512);

  // Fine longitudinal bamboo fibers
  for (let i = 0; i < 160; i++) {
    const x = rng() * 256;
    cCtx.fillStyle = rng() > 0.5 ? 'rgba(235, 224, 138, 0.14)' : 'rgba(65, 68, 28, 0.18)';
    cCtx.fillRect(x, 0, 1 + rng() * 2, 512);
  }

  // Dark bamboo node rings
  for (let y = 64; y < 512; y += 128) {
    cCtx.fillStyle = '#3d331d';
    cCtx.fillRect(0, y - 4, 256, 8);
    cCtx.fillStyle = 'rgba(232, 226, 178, 0.48)';
    cCtx.fillRect(0, y + 4, 256, 4);
    hCtx.fillStyle = '#ffffff';
    hCtx.fillRect(0, y - 5, 256, 10);
  }

  return {
    map: finalizeTexture(col, true, 1, 3),
    normalMap: finalizeTexture(heightToNormalCanvas(hgt, 2.5), false, 1, 3),
  };
}

/** Crisp gilded calligraphy temple plaque texture (天然禅寺 / 三祖殿). */
export function createCalligraphyPlaqueTexture(text: string, bgColor = '#1c2432'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 384);

  // Rich lacquered plaque background
  const bg = ctx.createLinearGradient(0, 0, 0, 384);
  bg.addColorStop(0, bgColor);
  bg.addColorStop(0.5, '#131a26');
  bg.addColorStop(1, bgColor);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 384);

  // Subtle wood grain sheen
  ctx.fillStyle = 'rgba(255, 214, 128, 0.04)';
  for (let y = 0; y < 384; y += 12) {
    ctx.fillRect(0, y, 1024, 3);
  }

  // Double gilded relief border + corner cloud accents
  ctx.strokeStyle = '#e5b857';
  ctx.lineWidth = 14;
  ctx.strokeRect(20, 20, 984, 344);
  ctx.strokeStyle = '#b9832c';
  ctx.lineWidth = 4;
  ctx.strokeRect(40, 40, 944, 304);

  // Corner gold medallions
  const corners = [
    [48, 48],
    [976, 48],
    [48, 336],
    [976, 336],
  ];
  ctx.fillStyle = '#e7be62';
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Small vermilion temple seal on the left
  ctx.fillStyle = '#c83b24';
  ctx.fillRect(76, 140, 44, 96);
  ctx.strokeStyle = '#f3d89c';
  ctx.lineWidth = 2;
  ctx.strokeRect(80, 144, 36, 88);
  ctx.fillStyle = '#f6e7c8';
  ctx.font = 'bold 24px "Songti SC", "STSong", "KaiTi", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('禅', 98, 169);
  ctx.fillText('印', 98, 207);

  // Grand golden brushed calligraphy
  const chars = Array.from(text);
  const fontSize = chars.length <= 3 ? 186 : 164;
  ctx.font = `700 ${fontSize}px "Songti SC", "STSong", "KaiTi", "Noto Serif SC", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const startX = 185;
  const endX = 910;
  const step = chars.length > 1 ? (endX - startX) / (chars.length - 1) : 0;

  chars.forEach((ch, idx) => {
    const cx = chars.length === 1 ? 540 : startX + idx * step;
    const cy = 196;
    // Soft deep gold bevel shadow
    ctx.fillStyle = '#6f4812';
    ctx.fillText(ch, cx + 4, cy + 5);
    // Luminous burnished gold gradient face
    const tg = ctx.createLinearGradient(0, cy - 88, 0, cy + 88);
    tg.addColorStop(0, '#fff0b3');
    tg.addColorStop(0.45, '#ebc05a');
    tg.addColorStop(1, '#c48a28');
    ctx.fillStyle = tg;
    ctx.fillText(ch, cx, cy);
  });

  const tex = finalizeTexture(c, true, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Warm candlelit Chinese timber lattice doors (隔扇门). */
export function createLatticeDoorTextures(): PBRTextureSet {
  const [col, cCtx] = makeCanvas(512, 512);
  const [emi, eCtx] = makeCanvas(512, 512);

  // Warm glowing rice-paper behind timber lattice
  const paper = cCtx.createRadialGradient(256, 220, 40, 256, 256, 300);
  paper.addColorStop(0, '#ffe3a3');
  paper.addColorStop(0.55, '#e8a855');
  paper.addColorStop(1, '#a66227');
  cCtx.fillStyle = paper;
  cCtx.fillRect(0, 0, 512, 512);

  eCtx.fillStyle = paper;
  eCtx.fillRect(0, 0, 512, 512);

  // Lower solid crimson-lacquered wainscot panel
  cCtx.fillStyle = '#6e1e17';
  cCtx.fillRect(0, 345, 512, 167);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 345, 512, 167);

  // Timber lattice mullions
  const drawLattice = (ctx: CanvasRenderingContext2D, fill: string) => {
    ctx.fillStyle = fill;
    // Outer frame
    ctx.fillRect(0, 0, 512, 20);
    ctx.fillRect(0, 332, 512, 22);
    ctx.fillRect(0, 0, 20, 512);
    ctx.fillRect(492, 0, 20, 512);
    ctx.fillRect(248, 0, 16, 512);

    // Classic ice-ray / grid fretwork
    for (let x = 64; x < 490; x += 64) {
      ctx.fillRect(x - 4, 20, 8, 315);
    }
    for (let y = 72; y < 332; y += 54) {
      ctx.fillRect(20, y - 4, 472, 8);
    }
  };
  drawLattice(cCtx, '#591a14');
  drawLattice(eCtx, '#000000');

  // Subtle gold trim on lower wainscot
  cCtx.strokeStyle = '#c8953d';
  cCtx.lineWidth = 4;
  cCtx.strokeRect(36, 370, 194, 114);
  cCtx.strokeRect(282, 370, 194, 114);

  return {
    map: finalizeTexture(col, true, 1, 1),
    emissiveMap: finalizeTexture(emi, true, 1, 1),
  };
}

export type TurtleShellTheme = 'pond' | 'golden' | 'mossy' | 'koi' | 'xuanwu';

/**
 * Anatomically structured multi-plate hexagonal turtle carapace PBR textures!
 * Renders distinct vertebral (center row), costal (side plates), and marginal (rim) scutes
 * with concentric keratin growth rings, dark grooves, wet specular roughness & optional runes.
 */
export function createTurtleCarapaceTextures(theme: TurtleShellTheme): PBRTextureSet {
  const size = 512;
  const rng = mulberry32(7700 + theme.charCodeAt(0) * 19);
  const [col, cCtx] = makeCanvas(size, size);
  const [hgt, hCtx] = makeCanvas(size, size);
  const [rgh, rCtx] = makeCanvas(size, size);
  const [emi, eCtx] = makeCanvas(size, size);

  const palettes: Record<
    TurtleShellTheme,
    { base: string; center: string; rim: string; seam: string; highlight: string }
  > = {
    pond: {
      base: '#3b4e2e',
      center: '#66753b',
      rim: '#9d7c3f',
      seam: '#1a2215',
      highlight: '#b4a356',
    },
    golden: {
      base: '#9f6e1c',
      center: '#e8b63a',
      rim: '#f5d26b',
      seam: '#3d2407',
      highlight: '#fff0ab',
    },
    mossy: {
      base: '#2b593c',
      center: '#498253',
      rim: '#739a54',
      seam: '#13291b',
      highlight: '#94ba6e',
    },
    koi: {
      base: '#efe8da',
      center: '#d83f25',
      rim: '#e3a535',
      seam: '#381f18',
      highlight: '#f7c552',
    },
    xuanwu: {
      base: '#192b28',
      center: '#28453f',
      rim: '#48685c',
      seam: '#0b1412',
      highlight: '#d9b24c',
    },
  };

  const pal = palettes[theme];

  cCtx.fillStyle = pal.base;
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#555555';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = theme === 'golden' ? '#464646' : '#585858';
  rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Outer marginal rim band (UV radial mapping: center = top of dome, outer circle = shell rim)
  const cx = size * 0.5;
  const cy = size * 0.5;
  const maxR = size * 0.48;

  const rimGrad = cCtx.createRadialGradient(cx, cy, maxR * 0.65, cx, cy, maxR);
  rimGrad.addColorStop(0, pal.base);
  rimGrad.addColorStop(0.84, pal.rim);
  rimGrad.addColorStop(1, pal.seam);
  cCtx.fillStyle = rimGrad;
  cCtx.fillRect(0, 0, size, size);

  // Draw marginal scute notches around perimeter
  const marginalCount = 22;
  for (let i = 0; i < marginalCount; i++) {
    const a = (i / marginalCount) * Math.PI * 2;
    const x1 = cx + Math.cos(a) * maxR * 0.80;
    const y1 = cy + Math.sin(a) * maxR * 0.80;
    const x2 = cx + Math.cos(a) * maxR * 1.03;
    const y2 = cy + Math.sin(a) * maxR * 1.03;
    cCtx.strokeStyle = pal.seam;
    cCtx.lineWidth = 5;
    cCtx.beginPath();
    cCtx.moveTo(x1, y1);
    cCtx.lineTo(x2, y2);
    cCtx.stroke();

    hCtx.strokeStyle = '#181818';
    hCtx.lineWidth = 7;
    hCtx.beginPath();
    hCtx.moveTo(x1, y1);
    hCtx.lineTo(x2, y2);
    hCtx.stroke();
  }

  // Helper to draw a sculpted polygonal scute with concentric growth rings
  const drawScute = (
    px: number,
    py: number,
    rx: number,
    ry: number,
    sides: number,
    rot: number,
    koiRed = false
  ) => {
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < sides; i++) {
      const a = rot + (i / sides) * Math.PI * 2;
      pts.push([px + Math.cos(a) * rx, py + Math.sin(a) * ry]);
    }

    const trace = (ctx: CanvasRenderingContext2D, scale: number) => {
      ctx.beginPath();
      pts.forEach(([x, y], idx) => {
        const sx = px + (x - px) * scale;
        const sy = py + (y - py) * scale;
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.closePath();
    };

    // Color fill with dome-like plate gradient
    trace(cCtx, 0.96);
    const pg = cCtx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
    if (theme === 'koi') {
      pg.addColorStop(0, koiRed ? '#e34828' : '#faf5e8');
      pg.addColorStop(0.65, koiRed ? '#be2a18' : '#e6dcc5');
      pg.addColorStop(1, '#4c2b1e');
    } else {
      pg.addColorStop(0, pal.highlight);
      pg.addColorStop(0.55, pal.center);
      pg.addColorStop(0.9, pal.base);
      pg.addColorStop(1, pal.seam);
    }
    cCtx.fillStyle = pg;
    cCtx.fill();

    // Concentric keratin growth rings
    for (const s of [0.82, 0.66, 0.48, 0.30]) {
      trace(cCtx, s);
      cCtx.strokeStyle =
        theme === 'golden' ? 'rgba(255, 240, 175, 0.34)' : 'rgba(20, 28, 16, 0.25)';
      cCtx.lineWidth = 2.2;
      cCtx.stroke();

      trace(hCtx, s);
      hCtx.strokeStyle = 'rgba(245, 245, 245, 0.32)';
      hCtx.lineWidth = 2.5;
      hCtx.stroke();
    }

    // Raised scute height dome + deep recessed groove
    trace(hCtx, 0.92);
    const hg = hCtx.createRadialGradient(px, py, 3, px, py, Math.max(rx, ry));
    hg.addColorStop(0, '#f0f0f0');
    hg.addColorStop(0.75, '#b8b8b8');
    hg.addColorStop(1, '#323232');
    hCtx.fillStyle = hg;
    hCtx.fill();

    trace(cCtx, 0.98);
    cCtx.strokeStyle = pal.seam;
    cCtx.lineWidth = 6;
    cCtx.stroke();

    trace(hCtx, 0.98);
    hCtx.strokeStyle = '#141414';
    hCtx.lineWidth = 8;
    hCtx.stroke();

    // Wet specular highlight center vs matte groove in roughness map
    trace(rCtx, 0.88);
    rCtx.fillStyle = theme === 'golden' ? '#363636' : '#4a4a4a';
    rCtx.fill();
    trace(rCtx, 0.98);
    rCtx.strokeStyle = '#c8c8c8';
    rCtx.lineWidth = 7;
    rCtx.stroke();

    // Golden rune inlays on Ancient Xuanwu Elder
    if (theme === 'xuanwu') {
      trace(eCtx, 0.62);
      eCtx.strokeStyle = '#f2c152';
      eCtx.lineWidth = 4;
      eCtx.stroke();
      trace(cCtx, 0.62);
      cCtx.strokeStyle = '#f0c45c';
      cCtx.lineWidth = 3.5;
      cCtx.stroke();
    }
  };

  // 5 Central hexagonal vertebral scutes along spine (Y axis = front to back)
  const vertebralYs = [126, 192, 256, 320, 384];
  vertebralYs.forEach((vy, i) => {
    const rx = i === 0 || i === 4 ? 42 : 48;
    const ry = 38;
    drawScute(cx, vy, rx, ry, 6, Math.PI / 6, i === 1 || i === 3);
  });

  // 4 pairs of lateral costal scutes flanking the spine
  const costalYs = [156, 224, 290, 354];
  costalYs.forEach((cyPos, i) => {
    const offsetX = i === 0 || i === 3 ? 88 : 104;
    const rx = i === 0 || i === 3 ? 48 : 54;
    const ry = 42;
    drawScute(cx - offsetX, cyPos, rx, ry, 6, 0, i === 0 || i === 2);
    drawScute(cx + offsetX, cyPos, rx, ry, 6, 0, i === 1 || i === 3);
  });

  // Theme-specific finishing details
  if (theme === 'mossy') {
    for (let i = 0; i < 85; i++) {
      const a = rng() * Math.PI * 2;
      const d = rng() * maxR * 0.85;
      cCtx.fillStyle = `rgba(92, 152, 74, ${0.18 + rng() * 0.25})`;
      cCtx.beginPath();
      cCtx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 5 + rng() * 14, 0, Math.PI * 2);
      cCtx.fill();
    }
  } else if (theme === 'koi') {
    // Shimmering gold brocade flecks & ink-black Sanke markings
    for (let i = 0; i < 24; i++) {
      const a = rng() * Math.PI * 2;
      const d = rng() * maxR * 0.72;
      cCtx.fillStyle = i % 3 === 0 ? 'rgba(22, 20, 22, 0.75)' : 'rgba(246, 198, 72, 0.78)';
      cCtx.beginPath();
      cCtx.ellipse(
        cx + Math.cos(a) * d,
        cy + Math.sin(a) * d,
        6 + rng() * 10,
        4 + rng() * 7,
        rng() * Math.PI,
        0,
        Math.PI * 2
      );
      cCtx.fill();
    }
  }

  return {
    map: finalizeTexture(col, true, 1, 1),
    normalMap: finalizeTexture(heightToNormalCanvas(hgt, 3.4), false, 1, 1),
    roughnessMap: finalizeTexture(rgh, false, 1, 1),
    emissiveMap: theme === 'xuanwu' ? finalizeTexture(emi, true, 1, 1) : undefined,
  };
}

/** Scaly olive-jade turtle skin texture for neck, head, legs, and tail. */
export function createTurtleSkinTexture(tint = '#556e43'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rng = mulberry32(8201 + tint.charCodeAt(2));
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 14) {
    for (let x = 0; x < 256; x += 14) {
      const ox = (Math.floor(y / 14) % 2) * 7;
      ctx.fillStyle = rng() > 0.45 ? 'rgba(225, 222, 165, 0.14)' : 'rgba(18, 28, 16, 0.18)';
      ctx.beginPath();
      ctx.arc(x + ox, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return finalizeTexture(c, true, 2, 2);
}

/** Koi fish skin patterns: Kohaku (crimson-white), Ogon (metallic gold), Sanke (calico). */
export function createKoiTexture(variant: 'kohaku' | 'ogon' | 'sanke'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  const rng = mulberry32(9100 + variant.charCodeAt(0) * 13);

  if (variant === 'ogon') {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#f5c542');
    g.addColorStop(0.5, '#ffd96e');
    g.addColorStop(1, '#d8921e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
  } else {
    ctx.fillStyle = '#faf5eb';
    ctx.fillRect(0, 0, 256, 128);
    // Bold crimson Kohaku patches
    ctx.fillStyle = '#d9381e';
    const spots = [
      [48, 64, 34, 28],
      [124, 58, 42, 34],
      [194, 68, 28, 24],
    ];
    for (const [x, y, rx, ry] of spots) {
      ctx.beginPath();
      ctx.ellipse(x + (rng() - 0.5) * 10, y + (rng() - 0.5) * 8, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (variant === 'sanke') {
      ctx.fillStyle = '#1b1d22';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.ellipse(38 + i * 36, 44 + (rng() - 0.5) * 34, 10 + rng() * 8, 8 + rng() * 6, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Subtle metallic scale shimmer
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 8; x < 256; x += 12) {
    for (let y = 8; y < 128; y += 12) {
      ctx.beginPath();
      ctx.arc(x, y, 5, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
    }
  }

  return finalizeTexture(c, true, 1, 1);
}

/** Ancient Chinese square-hole bronze/gold wishing coin texture (方孔铜钱). */
export function createCopperCoinTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const cx = 128;
  const cy = 128;

  const g = ctx.createRadialGradient(cx - 24, cy - 24, 12, cx, cy, 124);
  g.addColorStop(0, '#ffe89c');
  g.addColorStop(0.55, '#d9a43b');
  g.addColorStop(0.9, '#9f6d20');
  g.addColorStop(1, '#5d3c0f');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 124, 0, Math.PI * 2);
  ctx.fill();

  // Raised outer & inner coin rims
  ctx.strokeStyle = '#ffebb0';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, 110, 0, Math.PI * 2);
  ctx.stroke();

  // Center square hole
  ctx.fillStyle = '#2d1e0c';
  ctx.fillRect(cx - 32, cy - 32, 64, 64);
  ctx.strokeStyle = '#f3cc70';
  ctx.lineWidth = 7;
  ctx.strokeRect(cx - 35, cy - 35, 70, 70);

  // Four classical characters around square hole (天然通宝)
  ctx.fillStyle = '#6f4610';
  ctx.font = 'bold 34px "Songti SC", "STSong", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('天', cx, 56);
  ctx.fillText('然', cx, 200);
  ctx.fillText('通', 200, cy);
  ctx.fillText('宝', 56, cy);

  return finalizeTexture(c, true, 1, 1);
}

/** Veined lotus pad leaf texture. */
export function createLotusLeafTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const cx = 128;
  const cy = 128;
  const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, 124);
  g.addColorStop(0, '#78a653');
  g.addColorStop(0.55, '#467d47');
  g.addColorStop(0.92, '#2d5c38');
  g.addColorStop(1, '#24472c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Radial botanical veins
  ctx.strokeStyle = 'rgba(182, 214, 124, 0.38)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 124, cy + Math.sin(a) * 124);
    ctx.stroke();
  }
  ctx.fillStyle = '#a4c468';
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTexture(c, true, 1, 1);
}

/** Fan-shaped golden ginkgo leaf cluster alpha-cutout card texture (千年古银杏). */
export function createGinkgoLeafClusterTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rng = mulberry32(9901);
  ctx.clearRect(0, 0, 256, 256);

  // Draw 18 overlapping fan-shaped golden ginkgo leaves
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2 + (rng() - 0.5) * 0.4;
    const dist = 16 + rng() * 68;
    const lx = 128 + Math.cos(angle) * dist;
    const ly = 128 + Math.sin(angle) * dist;
    const rot = angle + (rng() - 0.5) * 0.7;
    const rad = 28 + rng() * 22;

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);

    const g = ctx.createRadialGradient(0, 0, 3, 0, 0, rad);
    const bright = rng() > 0.4;
    g.addColorStop(0, bright ? '#d7961e' : '#b87616');
    g.addColorStop(0.6, bright ? '#f4c63d' : '#e5ab2c');
    g.addColorStop(1, bright ? '#ffe073' : '#f2be42');

    // Classic bilobed ginkgo fan silhouette
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, rad, -0.78, -0.06);
    ctx.lineTo(rad * 0.65, 0);
    ctx.arc(0, 0, rad, 0.06, 0.78);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(130, 82, 12, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  const tex = finalizeTexture(c, true, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}
