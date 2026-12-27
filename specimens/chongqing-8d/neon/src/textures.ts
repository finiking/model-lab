import * as THREE from 'three';

const CJK_SANS =
  "'PingFang SC', 'Hiragino Sans GB', 'STHeiti', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif";
const CJK_SERIF =
  "'Songti SC', 'STSong', 'Hiragino Mincho ProN', 'Noto Serif CJK SC', serif";

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = repeatX === 1 ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = repeatY === 1 ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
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

/** Dark walnut woodgrain for museum plinth & Bayu timber structure */
export function createWalnutTexture(tone: 'plinth' | 'timber' = 'plinth'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(tone === 'plinth' ? 101 : 202);
  ctx.fillStyle = tone === 'plinth' ? '#241610' : '#3a2216';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.045) * 10 + Math.sin(y * 0.13) * 4;
    const shade = Math.floor((rand() - 0.5) * 18);
    const r = Math.max(12, Math.min(82, (tone === 'plinth' ? 38 : 62) + shade));
    const g = Math.max(8, Math.min(54, (tone === 'plinth' ? 23 : 37) + Math.floor(shade * 0.65)));
    const b = Math.max(5, Math.min(38, (tone === 'plinth' ? 16 : 24) + Math.floor(shade * 0.45)));
    ctx.strokeStyle = `rgb(${r},${g},${b})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + wave * 0.4, 340, y - wave * 0.4, 512, y);
    ctx.stroke();
  }
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = `rgba(10,5,3,${0.08 + rand() * 0.12})`;
    ctx.fillRect(0, rand() * 512, 512, 1 + rand() * 2.5);
  }
  return finalizeTexture(c, 2, 2, true);
}

/** Weathered cream/terracotta 1990s Chongqing ceramic mosaic facade for Liziba & towers */
export function createMosaicFacadeTexture(variant: 'cream' | 'terracotta' | 'concrete' = 'cream'): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rand = mulberry32(variant === 'cream' ? 303 : variant === 'terracotta' ? 404 : 505);

  const base =
    variant === 'cream'
      ? [168, 152, 132]
      : variant === 'terracotta'
        ? [154, 108, 88]
        : [118, 115, 110];

  ctx.fillStyle = '#5a524a';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, 512, 512);

  const cols = 16;
  const rows = 32;
  const tw = 512 / cols;
  const th = 512 / rows;

  for (let row = 0; row < rows; row++) {
    const bandShift = row % 8 === 0 ? -16 : 0;
    for (let col = 0; col < cols; col++) {
      const jitter = (rand() - 0.5) * 18 + bandShift;
      const r = Math.max(40, Math.min(220, base[0] + jitter));
      const g = Math.max(38, Math.min(210, base[1] + jitter * 0.92));
      const b = Math.max(36, Math.min(200, base[2] + jitter * 0.85));
      ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      ctx.fillRect(col * tw + 1.5, row * th + 1.2, tw - 3, th - 2.4);

      const bv = Math.floor(175 + (rand() - 0.5) * 45);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(col * tw + 1.5, row * th + 1.2, tw - 3, th - 2.4);
    }
  }

  // Chongqing humid rain weathering streaks running vertically
  for (let i = 0; i < 48; i++) {
    const x = rand() * 512;
    const w = 6 + rand() * 24;
    const h = 90 + rand() * 260;
    const y = rand() * 380;
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, 'rgba(38,34,30,0.22)');
    grad.addColorStop(0.5, 'rgba(38,36,32,0.12)');
    grad.addColorStop(1, 'rgba(38,36,32,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
  }

  // Subtle horizontal floor slab shadow bands
  for (let y = 0; y < 512; y += 128) {
    ctx.fillStyle = 'rgba(26,22,20,0.26)';
    ctx.fillRect(0, y, 512, 8);
  }

  return {
    map: finalizeTexture(c, 2, 2, true),
    bumpMap: finalizeTexture(bc, 2, 2, false),
  };
}

/** Weathered Chongqing sandstone retaining wall (堡坎) with damp moss seams */
export function createSandstoneWallTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rand = mulberry32(606);

  ctx.fillStyle = '#332d27';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#262626';
  bctx.fillRect(0, 0, 512, 512);

  const rows = 10;
  const rh = 512 / rows;

  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * -32;
    while (x < 512) {
      const bw = 58 + Math.floor(rand() * 56);
      const warm = (rand() - 0.5) * 26;
      const damp = r > 6 ? -16 : 0;
      const cr = Math.max(48, Math.min(168, 118 + warm + damp));
      const cg = Math.max(44, Math.min(154, 102 + warm * 0.85 + damp));
      const cb = Math.max(38, Math.min(132, 84 + warm * 0.72 + damp));
      ctx.fillStyle = `rgb(${cr | 0},${cg | 0},${cb | 0})`;
      ctx.fillRect(x + 2.5, r * rh + 2.5, bw - 5, rh - 5);

      // Chiseled stone grain
      for (let g = 0; g < 16; g++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,240,215,0.06)' : 'rgba(20,16,12,0.12)';
        ctx.fillRect(x + 4 + rand() * (bw - 10), r * rh + 4 + rand() * (rh - 10), 10, 2);
      }

      const bv = Math.floor(170 + (rand() - 0.5) * 55);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x + 3, r * rh + 3, bw - 6, rh - 6);
      x += bw;
    }
  }

  // Mossy damp vertical streaks & bottom cliff lichen
  for (let i = 0; i < 42; i++) {
    const mx = rand() * 512;
    const my = 120 + rand() * 380;
    const mw = 8 + rand() * 26;
    const mh = 35 + rand() * 140;
    const grad = ctx.createRadialGradient(mx, my, 2, mx, my, Math.max(mw, mh) * 0.6);
    grad.addColorStop(0, 'rgba(42, 66, 36, 0.42)');
    grad.addColorStop(1, 'rgba(42, 66, 36, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(mx - mw, my - mh * 0.5, mw * 2, mh);
  }

  return {
    map: finalizeTexture(c, 3, 1.5, true),
    bumpMap: finalizeTexture(bc, 3, 1.5, false),
  };
}

/** Stratified Sichuan/Chongqing mountain sandstone bedrock for underground cross-section */
export function createBedrockStrataTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(707);

  ctx.fillStyle = '#3c2c24';
  ctx.fillRect(0, 0, 512, 512);

  const bands = [
    { y: 0, h: 68, col: [84, 62, 48] },
    { y: 68, h: 74, col: [108, 72, 54] },
    { y: 142, h: 52, col: [68, 60, 56] },
    { y: 194, h: 96, col: [118, 76, 56] },
    { y: 290, h: 64, col: [78, 66, 60] },
    { y: 354, h: 88, col: [98, 64, 48] },
    { y: 442, h: 70, col: [58, 50, 48] },
  ];

  for (const b of bands) {
    ctx.fillStyle = `rgb(${b.col[0]},${b.col[1]},${b.col[2]})`;
    ctx.beginPath();
    ctx.moveTo(0, b.y);
    for (let x = 0; x <= 512; x += 32) {
      const undul = Math.sin(x * 0.02 + b.y * 0.05) * 9 + (rand() - 0.5) * 6;
      ctx.lineTo(x, b.y + undul);
    }
    ctx.lineTo(512, b.y + b.h + 12);
    ctx.lineTo(0, b.y + b.h + 12);
    ctx.closePath();
    ctx.fill();
  }

  // Sedimentary fracture lines & grain
  for (let i = 0; i < 420; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(22,16,14,0.22)' : 'rgba(210,164,128,0.10)';
    ctx.fillRect(x, y, 8 + rand() * 34, 1.5 + rand() * 2.5);
  }

  return finalizeTexture(c, 2, 1, true);
}

/** Wet bluestone flagstone slabs (青石板梯坎) with damp mossy joints & specular worn centers */
export function createBluestoneTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(808);
  ctx.fillStyle = '#1b2128';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * -44;
    while (x < 512) {
      const w = 96 + Math.floor(rand() * 64);
      const v = 54 + Math.floor((rand() - 0.5) * 22);
      ctx.fillStyle = `rgb(${v - 5},${v + 2},${v + 13})`;
      ctx.fillRect(x + 3, r * rh + 3, w - 6, rh - 6);
      // Subtle specular worn center highlight + damp chiseled grain
      const grad = ctx.createRadialGradient(x + w * 0.5, r * rh + rh * 0.5, 4, x + w * 0.5, r * rh + rh * 0.5, w * 0.52);
      grad.addColorStop(0, 'rgba(196,214,234,0.16)');
      grad.addColorStop(0.7, 'rgba(92,108,128,0.06)');
      grad.addColorStop(1, 'rgba(16,22,26,0.16)');
      ctx.fillStyle = grad;
      ctx.fillRect(x + 3, r * rh + 3, w - 6, rh - 6);

      // Subtle damp green moss creeping in joints
      if (rand() > 0.55) {
        ctx.fillStyle = 'rgba(42,72,38,0.34)';
        ctx.fillRect(x + 1, r * rh + 1, w - 2, 3.5);
      }
      x += w;
    }
  }
  return finalizeTexture(c, 2, 3, true);
}

/** Companion bump texture for wet bluestone flagstone slabs */
export function createBluestoneBumpTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(808);
  ctx.fillStyle = '#242424';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * -44;
    while (x < 512) {
      const w = 96 + Math.floor(rand() * 64);
      const v = 180 + Math.floor((rand() - 0.5) * 34);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x + 4, r * rh + 4, w - 8, rh - 8);
      x += w;
    }
  }
  return finalizeTexture(c, 2, 3, false);
}

/** Weathered Bayu mountain-city lime plaster wall texture with damp eave/base patina */
export function createWeatheredPlasterTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rand = mulberry32(8842);

  // Warm aged ivory-ochre plaster base (NOT stark hospital white!)
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
  baseGrad.addColorStop(0, '#afa18b');
  baseGrad.addColorStop(0.18, '#c6b8a0');
  baseGrad.addColorStop(0.75, '#bfb096');
  baseGrad.addColorStop(1, '#8c7e6a');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 512);

  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, 512, 512);

  // Subtle trowel mottled patina patches
  for (let i = 0; i < 180; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 12 + rand() * 44;
    const light = rand() > 0.52;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, light ? 'rgba(232,222,202,0.10)' : 'rgba(72,62,48,0.11)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    const bv = light ? 168 : 118;
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.22)`;
    bctx.fillRect(x - r * 0.4, y - r * 0.4, r * 0.8, r * 0.8);
  }

  // Humid Chongqing rainwater drip streaks descending from top eaves
  for (let i = 0; i < 36; i++) {
    const x = rand() * 512;
    const w = 4 + rand() * 14;
    const h = 70 + rand() * 210;
    const y = rand() * 120;
    const sg = ctx.createLinearGradient(x, y, x, y + h);
    sg.addColorStop(0, 'rgba(48,44,36,0.28)');
    sg.addColorStop(0.55, 'rgba(54,50,40,0.12)');
    sg.addColorStop(1, 'rgba(54,50,40,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(x, y, w, h);
  }

  // Fine aged plaster hairline cracks
  ctx.strokeStyle = 'rgba(62,54,44,0.22)';
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 10; k++) {
    let px = rand() * 512;
    let py = rand() * 512;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let s = 0; s < 5; s++) {
      px += (rand() - 0.5) * 32;
      py += 10 + rand() * 24;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  return {
    map: finalizeTexture(c, 1, 1, true),
    bumpMap: finalizeTexture(bc, 1, 1, false),
  };
}

/** Subway station glazed ceramic tile wall with Chongqing Rail crimson & amber accent stripes */
export function createSubwayTileTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(909);
  ctx.fillStyle = '#9aa0a6';
  ctx.fillRect(0, 0, 512, 512);

  const cols = 16;
  const rows = 16;
  const cw = 512 / cols;
  const rh = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      let base = [194, 198, 202];
      if (r === 7 || r === 8) base = [182, 42, 42]; // Chongqing crimson stripe
      else if (r === 9) base = [212, 138, 44]; // Amber highlight stripe
      else if (r >= 13) base = [108, 114, 122]; // Dark lower wainscoting
      const j = (rand() - 0.5) * 10;
      ctx.fillStyle = `rgb(${(base[0] + j) | 0},${(base[1] + j) | 0},${(base[2] + j) | 0})`;
      ctx.fillRect(col * cw + 1.5, r * rh + 1.5, cw - 3, rh - 3);
    }
  }

  return finalizeTexture(c, 4, 1, true);
}

/** Vaulted warm red-brick & stone texture for underground Air-Raid Shelter Hotpot Cave (防空洞老火锅) */
export function createShelterBrickTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(1010);
  ctx.fillStyle = '#281d18';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 16;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * -28;
    while (x < 512) {
      const w = 52 + Math.floor(rand() * 20);
      const j = (rand() - 0.5) * 32;
      const warmBrick = rand() > 0.25 ? 16 : -10;
      const cr = Math.max(76, Math.min(182, 134 + j + warmBrick));
      const cg = Math.max(46, Math.min(126, 78 + j * 0.78 + warmBrick * 0.4));
      const cb = Math.max(36, Math.min(104, 58 + j * 0.65));
      ctx.fillStyle = `rgb(${cr | 0},${cg | 0},${cb | 0})`;
      ctx.fillRect(x + 2.5, r * rh + 2.5, w - 5, rh - 5);

      // Subtle brick firing texture & warm mineral flecks
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,210,165,0.09)' : 'rgba(22,12,8,0.14)';
      ctx.fillRect(x + 5, r * rh + 4, w - 10, (rh - 8) * 0.45);
      x += w;
    }
  }
  return finalizeTexture(c, 3, 2, true);
}

/** Companion bump texture for Air-Raid Shelter red-brick masonry */
export function createShelterBrickBumpTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(1010);
  ctx.fillStyle = '#202020';
  ctx.fillRect(0, 0, 512, 512);
  const rows = 16;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * -28;
    while (x < 512) {
      const w = 52 + Math.floor(rand() * 20);
      const bv = Math.floor(175 + (rand() - 0.5) * 45);
      ctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      ctx.fillRect(x + 3, r * rh + 3, w - 6, rh - 6);
      x += w;
    }
  }
  return finalizeTexture(c, 3, 2, false);
}

/**
 * High-res 512x512 Botanical Alpha-Cutout Multi-Leaf Banyan Spray Texture (山城黄桷树)
 * Painted clusters of delicate pointed glossy oval banyan leaves on fine dark twigs.
 */
export function createBanyanLeafClusterTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(1212);
  ctx.clearRect(0, 0, 512, 512);

  // Fine branching dark twigs radiating from bottom-center
  ctx.strokeStyle = '#2f261d';
  ctx.lineCap = 'round';
  const stems: Array<[number, number, number, number, number]> = [
    [256, 472, 256, 110, 6],
    [256, 390, 118, 225, 4.2],
    [256, 375, 395, 212, 4.2],
    [256, 285, 134, 126, 3.4],
    [256, 275, 382, 118, 3.4],
    [186, 305, 86, 315, 2.8],
    [325, 298, 428, 305, 2.8],
  ];

  for (const [x0, y0, x1, y1, lw] of stems) {
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) * 0.5 + (rand() - 0.5) * 28, (y0 + y1) * 0.5, x1, y1);
    ctx.stroke();
  }

  function drawBanyanLeaf(
    cx: number,
    cy: number,
    len: number,
    wid: number,
    angle: number,
    hueShift: number
  ) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    const g1 = Math.floor(92 + hueShift * 26);
    const r1 = Math.floor(42 + hueShift * 22);
    const b1 = Math.floor(38 + hueShift * 12);

    const g2 = Math.floor(136 + hueShift * 34);
    const r2 = Math.floor(66 + hueShift * 26);
    const b2 = Math.floor(50 + hueShift * 14);

    const grad = ctx.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0, `rgb(${r1},${g1},${b1})`);
    grad.addColorStop(0.55, `rgb(${r2},${g2},${b2})`);
    grad.addColorStop(1, `rgb(${Math.min(185, r2 + 24)},${Math.min(198, g2 + 26)},${b2 + 10})`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.28, -wid * 0.95, len * 0.72, -wid * 0.85, len, 0);
    ctx.bezierCurveTo(len * 0.72, wid * 0.85, len * 0.28, wid * 0.95, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Subtle dark edge outline for alpha readability
    ctx.strokeStyle = 'rgba(20, 38, 22, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Pale midrib vein & lateral veins
    ctx.strokeStyle = 'rgba(176, 212, 138, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(len * 0.88, 0);
    ctx.stroke();

    ctx.lineWidth = 1.0;
    for (let v = 0.24; v <= 0.74; v += 0.16) {
      ctx.beginPath();
      ctx.moveTo(len * v, 0);
      ctx.lineTo(len * (v + 0.14), -wid * 0.45);
      ctx.moveTo(len * v, 0);
      ctx.lineTo(len * (v + 0.14), wid * 0.45);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Dense multi-leaf botanical bouquet (~28 crisp overlapping leaves)
  const leafAnchors: Array<[number, number, number, number, number]> = [
    [256, 132, 92, 34, -Math.PI * 0.52],
    [250, 152, 86, 32, -Math.PI * 0.78],
    [264, 152, 86, 32, -Math.PI * 0.22],
    [210, 182, 88, 34, -Math.PI * 0.88],
    [304, 182, 88, 34, -Math.PI * 0.12],
    [164, 165, 82, 31, -Math.PI * 0.68],
    [348, 165, 82, 31, -Math.PI * 0.32],
    [138, 220, 86, 33, -Math.PI * 0.96],
    [374, 220, 86, 33, -Math.PI * 0.04],
    [168, 254, 88, 35, Math.PI * 0.84],
    [346, 254, 88, 35, Math.PI * 0.16],
    [224, 232, 90, 35, -Math.PI * 0.62],
    [288, 232, 90, 35, -Math.PI * 0.38],
    [256, 256, 94, 36, -Math.PI * 0.48],
    [122, 304, 84, 32, Math.PI * 0.94],
    [390, 304, 84, 32, Math.PI * 0.06],
    [162, 336, 86, 33, Math.PI * 0.76],
    [350, 336, 86, 33, Math.PI * 0.24],
    [214, 312, 88, 34, Math.PI * 0.64],
    [298, 312, 88, 34, Math.PI * 0.36],
    [256, 348, 86, 33, -Math.PI * 0.56],
    [198, 386, 82, 31, Math.PI * 0.72],
    [314, 386, 82, 31, Math.PI * 0.28],
    [244, 412, 74, 28, Math.PI * 0.62],
    [270, 412, 74, 28, Math.PI * 0.38],
    [142, 266, 78, 30, -Math.PI * 0.82],
    [370, 266, 78, 30, -Math.PI * 0.18],
    [256, 198, 84, 32, -Math.PI * 0.34],
  ];

  for (const [x, y, l, w, ang] of leafAnchors) {
    drawBanyanLeaf(
      x + (rand() - 0.5) * 14,
      y + (rand() - 0.5) * 14,
      l * (0.88 + rand() * 0.24),
      w * (0.88 + rand() * 0.22),
      ang + (rand() - 0.5) * 0.22,
      rand()
    );
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Warm/cool varied inhabited Chongqing apartment window interior texture (curtains, blinds, room silhouettes) */
export function createApartmentWindowTexture(seed = 1): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(seed * 73 + 17);

  // Mix authentic Chongqing warm tungsten living rooms, soft amber bedrooms, and cool fluorescent kitchens/studies
  const mode = seed % 4;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  if (mode === 1) {
    // Rich warm tungsten living room
    grad.addColorStop(0, '#ffe4a8');
    grad.addColorStop(0.5, '#e8a24c');
    grad.addColorStop(1, '#7c4424');
  } else if (mode === 2) {
    // Cool white-blue fluorescent study / kitchen
    grad.addColorStop(0, '#d8eefc');
    grad.addColorStop(0.52, '#92b6d0');
    grad.addColorStop(1, '#445e76');
  } else if (mode === 3) {
    // Soft peach-amber bedroom with warm lamp
    grad.addColorStop(0, '#ffd49c');
    grad.addColorStop(0.55, '#cf7d42');
    grad.addColorStop(1, '#5e2f1e');
  } else {
    // Subtle neutral warm-cream kitchen/hallway
    grad.addColorStop(0, '#f4ebd4');
    grad.addColorStop(0.55, '#c4b28e');
    grad.addColorStop(1, '#685a46');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Varied interior silhouette props (bookshelf / table lamp / potted plant / pendant)
  ctx.fillStyle = mode === 2 ? 'rgba(32,48,66,0.34)' : 'rgba(74,38,22,0.34)';
  if (mode === 1) {
    // Drawn side curtains with scalloped inward gather + pendant lamp silhouette
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(58, 0);
    ctx.quadraticCurveTo(38, 128, 48, 256);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(198, 0);
    ctx.quadraticCurveTo(218, 128, 208, 256);
    ctx.lineTo(256, 256);
    ctx.closePath();
    ctx.fill();
    // Bookshelf silhouette at bottom
    ctx.fillStyle = 'rgba(54,28,16,0.42)';
    ctx.fillRect(62, 182, 72, 74);
  } else if (mode === 2) {
    // Venetian horizontal blinds partially lowered on upper half!
    ctx.fillStyle = 'rgba(42,60,78,0.36)';
    for (let by = 8; by < 138; by += 14) {
      ctx.fillRect(8, by, 240, 6);
    }
    // Hanging kitchen cabinet silhouette
    ctx.fillStyle = 'rgba(28,42,56,0.38)';
    ctx.fillRect(156, 174, 86, 82);
  } else if (mode === 3) {
    // Half-drawn left lace curtain + warm bedside table lamp silhouette
    ctx.fillStyle = 'rgba(116,48,34,0.44)';
    ctx.fillRect(0, 0, 108, 256);
    for (let fx = 16; fx < 104; fx += 22) {
      ctx.fillStyle = 'rgba(60,22,16,0.22)';
      ctx.fillRect(fx, 0, 8, 256);
    }
    ctx.fillStyle = 'rgba(64,30,18,0.45)';
    ctx.fillRect(160, 198, 52, 58);
  } else {
    // Minimal sheer curtains + houseplant silhouette on sill
    ctx.fillStyle = 'rgba(92,76,56,0.28)';
    ctx.fillRect(0, 0, 38, 256);
    ctx.fillRect(218, 0, 38, 256);
    ctx.fillStyle = 'rgba(44,58,34,0.45)';
    ctx.beginPath();
    ctx.arc(178, 212, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(166, 226, 24, 24);
  }

  // Interior ceiling lamp radial bloom
  const lampX = 110 + rand() * 44;
  const lamp = ctx.createRadialGradient(lampX, 52, 6, lampX, 52, 96);
  lamp.addColorStop(0, mode === 2 ? 'rgba(236,248,255,0.78)' : 'rgba(255,248,224,0.76)');
  lamp.addColorStop(1, 'rgba(255,220,160,0.0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, 256, 256);

  // Dark aluminum sliding window frame & transom sash
  ctx.strokeStyle = '#242930';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 246);
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 74);
  ctx.lineTo(256, 74);
  ctx.stroke();

  return finalizeTexture(c, 1, 1, true);
}

/** Crimson silk lantern texture with bamboo ribbing and golden traditional motif */
export function createLanternTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#7a1111');
  grad.addColorStop(0.18, '#d42c24');
  grad.addColorStop(0.5, '#f24b2c');
  grad.addColorStop(0.82, '#d42820');
  grad.addColorStop(1, '#701010');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Vertical bamboo ribs
  ctx.strokeStyle = 'rgba(72, 10, 8, 0.45)';
  ctx.lineWidth = 3;
  for (let x = 0; x < 256; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  // Gold equatorial bands
  ctx.fillStyle = '#e8b64c';
  ctx.fillRect(0, 14, 256, 12);
  ctx.fillRect(0, 230, 256, 12);

  // Traditional golden diamond emblem (渝)
  ctx.save();
  ctx.translate(128, 128);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = 'rgba(244, 192, 78, 0.28)';
  ctx.strokeStyle = '#f2c154';
  ctx.lineWidth = 4;
  ctx.fillRect(-30, -30, 60, 60);
  ctx.strokeRect(-30, -30, 60, 60);
  ctx.restore();

  ctx.fillStyle = '#ffd978';
  ctx.font = `700 44px ${CJK_SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('渝', 128, 130);

  return finalizeTexture(c, 1, 1, true);
}

/** Striped rain awning canvas texture for noodle shop */
export function createAwningTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const stripeW = 32;
  for (let x = 0; x < 256; x += stripeW) {
    ctx.fillStyle = (x / stripeW) % 2 === 0 ? '#a82622' : '#d6cbb8';
    ctx.fillRect(x, 0, stripeW, 256);
  }
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(0,0,0,0.22)');
  grad.addColorStop(0.85, 'rgba(0,0,0,0.04)');
  grad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return finalizeTexture(c, 2, 1, true);
}

export interface SignConfig {
  width: number;
  height: number;
  bg: string;
  border?: string;
  accent?: string;
  title: string;
  subtitle?: string;
  textColor: string;
  vertical?: boolean;
  serif?: boolean;
  glowColor?: string;
  badgeText?: string;
}

/** Crisp high-resolution Canvas2D Chinese signboard texture */
export function createSignTexture(cfg: SignConfig): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(cfg.width, cfg.height);
  ctx.fillStyle = cfg.bg;
  ctx.fillRect(0, 0, cfg.width, cfg.height);

  // Subtle gradient sheen
  const bgGrad = ctx.createLinearGradient(0, 0, 0, cfg.height);
  bgGrad.addColorStop(0, 'rgba(255,255,255,0.08)');
  bgGrad.addColorStop(0.5, 'rgba(0,0,0,0.0)');
  bgGrad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, cfg.width, cfg.height);

  if (cfg.border) {
    ctx.strokeStyle = cfg.border;
    ctx.lineWidth = Math.max(6, Math.min(cfg.width, cfg.height) * 0.045);
    const pad = ctx.lineWidth * 1.1;
    ctx.strokeRect(pad, pad, cfg.width - pad * 2, cfg.height - pad * 2);
  }

  if (cfg.accent) {
    ctx.fillStyle = cfg.accent;
    ctx.fillRect(0, cfg.height - Math.max(10, cfg.height * 0.1), cfg.width, Math.max(10, cfg.height * 0.1));
  }

  const fontStack = cfg.serif ? CJK_SERIF : CJK_SANS;

  if (cfg.glowColor) {
    ctx.shadowColor = cfg.glowColor;
    ctx.shadowBlur = 14;
  }

  ctx.fillStyle = cfg.textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (cfg.vertical) {
    const chars = Array.from(cfg.title);
    const fontSize = Math.min(cfg.width * 0.62, (cfg.height * 0.82) / Math.max(1, chars.length));
    ctx.font = `800 ${Math.floor(fontSize)}px ${fontStack}`;
    const step = (cfg.height * 0.82) / Math.max(1, chars.length);
    const startY = cfg.height * 0.09 + step * 0.5;
    chars.forEach((ch, idx) => {
      ctx.fillText(ch, cfg.width * 0.5, startY + idx * step);
    });
  } else {
    const hasSub = Boolean(cfg.subtitle);
    const mainY = hasSub ? cfg.height * 0.42 : cfg.height * 0.52;
    let mainFont = Math.floor(cfg.height * (hasSub ? 0.38 : 0.52));
    ctx.font = `800 ${mainFont}px ${fontStack}`;
    while (ctx.measureText(cfg.title).width > cfg.width * 0.86 && mainFont > 16) {
      mainFont -= 2;
      ctx.font = `800 ${mainFont}px ${fontStack}`;
    }

    if (cfg.badgeText) {
      const bx = cfg.width * 0.13;
      const br = cfg.height * 0.26;
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#c82b2b';
      ctx.beginPath();
      ctx.arc(bx, mainY, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${Math.floor(br * 0.95)}px ${CJK_SANS}`;
      ctx.fillText(cfg.badgeText, bx, mainY + 2);
      ctx.restore();

      ctx.font = `800 ${mainFont}px ${fontStack}`;
      ctx.fillStyle = cfg.textColor;
      ctx.fillText(cfg.title, cfg.width * 0.56, mainY);
    } else {
      ctx.fillText(cfg.title, cfg.width * 0.5, mainY);
    }

    if (cfg.subtitle) {
      ctx.shadowBlur = 0;
      let subFont = Math.floor(cfg.height * 0.19);
      ctx.font = `600 ${subFont}px ${CJK_SANS}`;
      while (ctx.measureText(cfg.subtitle).width > cfg.width * 0.86 && subFont > 12) {
        subFont -= 1;
        ctx.font = `600 ${subFont}px ${CJK_SANS}`;
      }
      ctx.fillStyle = cfg.border ?? '#f2d9a8';
      ctx.fillText(cfg.subtitle, cfg.width * (cfg.badgeText ? 0.56 : 0.5), cfg.height * 0.77);
    }
  }

  return finalizeTexture(c, 1, 1, true);
}

/** Authentic blue Chongqing license plate (渝A·8D023) */
export function createLicensePlateTexture(plate: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 84);
  ctx.fillStyle = '#14479e';
  ctx.fillRect(0, 0, 256, 84);
  ctx.strokeStyle = '#eef4ff';
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, 246, 74);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 44px ${CJK_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plate, 128, 44);
  return finalizeTexture(c, 1, 1, true);
}

/** Museum brushed-brass engraved front plinth plaque */
export function createBrassPlaqueTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 112);
  const grad = ctx.createLinearGradient(0, 0, 512, 112);
  grad.addColorStop(0, '#94743c');
  grad.addColorStop(0.35, '#c8a662');
  grad.addColorStop(0.65, '#a88446');
  grad.addColorStop(1, '#7c5d2c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 112);

  // Subtle horizontal brushed lines
  for (let y = 0; y < 112; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,244,210,0.08)' : 'rgba(40,26,8,0.08)';
    ctx.fillRect(0, y, 512, 1);
  }

  ctx.strokeStyle = '#402c12';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, 96);

  ctx.fillStyle = '#241708';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 28px ${CJK_SERIF}`;
  ctx.fillText('重庆 8D 山城雨夜 · 微缩建筑沙盘', 256, 42);
  ctx.font = `600 16px ${CJK_SANS}`;
  ctx.fillText('CHONGQING 8D RAIN BOX  ·  SCALE 1:150  ·  THREE-TIER CUTAWAY', 256, 79);

  return finalizeTexture(c, 1, 1, true);
}

/** Soft organic radial-feathered rising steam wisp alpha texture (zero hard card edges!) */
export function createSteamWispTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 192);
  ctx.clearRect(0, 0, 128, 192);

  const puffs: Array<[number, number, number, number]> = [
    [64, 146, 36, 0.38],
    [54, 108, 42, 0.34],
    [74, 78, 38, 0.28],
    [60, 48, 32, 0.18],
  ];
  for (const [px, py, r, alpha] of puffs) {
    const grad = ctx.createRadialGradient(px, py, 2, px, py, r);
    grad.addColorStop(0, `rgba(255, 240, 220, ${alpha})`);
    grad.addColorStop(0.55, `rgba(255, 232, 206, ${alpha * 0.45})`);
    grad.addColorStop(1, 'rgba(255, 230, 200, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Cast-iron round Chongqing municipal manhole cover (重庆市政) with waffle tread relief */
export function createManholeCoverTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);

  ctx.fillStyle = '#2b2f35';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, 256, 256);

  // Outer rim & recessed concentric rings
  const rings: Array<[number, number, string, string]> = [
    [122, 12, '#3a3f46', '#c8c8c8'],
    [104, 6, '#1f2328', '#303030'],
    [88, 5, '#42474e', '#d8d8d8'],
    [52, 4, '#444a52', '#dcdcdc'],
  ];
  for (const [r, lw, col, bcol] of rings) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();

    bctx.strokeStyle = bcol;
    bctx.lineWidth = lw;
    bctx.beginPath();
    bctx.arc(128, 128, r, 0, Math.PI * 2);
    bctx.stroke();
  }

  // Radial cast-iron tread ribs
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.strokeStyle = '#3f444c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 56, 128 + Math.sin(a) * 56);
    ctx.lineTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100);
    ctx.stroke();

    bctx.strokeStyle = '#c4c4c4';
    bctx.lineWidth = 4;
    bctx.beginPath();
    bctx.moveTo(128 + Math.cos(a) * 56, 128 + Math.sin(a) * 56);
    bctx.lineTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100);
    bctx.stroke();
  }

  // Center emblem text: 重庆市政
  ctx.fillStyle = '#5c626b';
  ctx.font = `700 22px ${CJK_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('重庆', 128, 114);
  ctx.fillText('市政', 128, 142);

  bctx.fillStyle = '#e4e4e4';
  bctx.font = `700 22px ${CJK_SANS}`;
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.fillText('重庆', 128, 114);
  bctx.fillText('市政', 128, 142);

  return {
    map: finalizeTexture(c, 1, 1, true),
    bumpMap: finalizeTexture(bc, 1, 1, false),
  };
}

/** Woven traditional doorway curtain (门帘) panel texture */
export function createNorenFabricTexture(
  char: string,
  bgHex: string,
  textHex: string,
  borderHex: string
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 192);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 128, 192);

  // Subtle vertical & horizontal linen weave
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let x = 0; x < 128; x += 6) ctx.fillRect(x, 0, 2, 192);
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let y = 0; y < 192; y += 6) ctx.fillRect(0, y, 128, 2);

  // Bottom decorative hem band
  ctx.fillStyle = borderHex;
  ctx.fillRect(0, 168, 128, 10);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 14, 108, 144);

  // Traditional centered calligraphy glyph
  ctx.fillStyle = textHex;
  ctx.font = `800 66px ${CJK_SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(char, 64, 90);

  return finalizeTexture(c, 1, 1, true);
}

/** Boiling Sichuan red-oil nine-grid hotpot broth texture (九宫格牛油红汤) */
export function createHotpotBrothTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(9527);

  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  grad.addColorStop(0, '#ff5418');
  grad.addColorStop(0.55, '#cc220c');
  grad.addColorStop(1, '#7a0e06');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Floating golden beef-tallow simmer bubbles
  for (let i = 0; i < 42; i++) {
    const x = 28 + rand() * 200;
    const y = 28 + rand() * 200;
    const r = 3 + rand() * 8;
    ctx.fillStyle = rand() > 0.35 ? 'rgba(255,176,68,0.48)' : 'rgba(255,228,148,0.52)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Floating dried red chilies & Sichuan peppercorns
  for (let i = 0; i < 24; i++) {
    const x = 32 + rand() * 192;
    const y = 32 + rand() * 192;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.fillStyle = '#8b0c06';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 34; i++) {
    const x = 32 + rand() * 192;
    const y = 32 + rand() * 192;
    ctx.fillStyle = rand() > 0.4 ? '#365826' : '#2a160c';
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(c, 1, 1, true);
}

/** Crisp Dot-Matrix Transit LED Destination Strip Texture (地铁/单轨车头LED屏) */
export function createLedMatrixTexture(
  text: string,
  colorHex: string,
  bgHex = '#090c10'
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(320, 64);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 320, 64);

  // Subtle LED dot grid background
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 4; y < 64; y += 6) {
    for (let x = 4; x < 320; x += 6) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 8;
  ctx.fillStyle = colorHex;
  ctx.font = `700 30px ${CJK_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 160, 34);

  return finalizeTexture(c, 1, 1, true);
}
