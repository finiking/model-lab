import * as THREE from 'three';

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

export interface MaterialTextureSet {
  cliffMap: THREE.CanvasTexture;
  cliffBump: THREE.CanvasTexture;
  zhuangGuanMap: THREE.CanvasTexture;
  zhuangGuanBump: THREE.CanvasTexture;
  hemlockMap: THREE.CanvasTexture;
  hemlockBump: THREE.CanvasTexture;
  cinnabarWoodMap: THREE.CanvasTexture;
  walnutMap: THREE.CanvasTexture;
  museumPlaqueMap: THREE.CanvasTexture;
  latticeWindowMap: THREE.CanvasTexture;
  sanJiaoPlaqueMap: THREE.CanvasTexture;
  nanLouPlaqueMap: THREE.CanvasTexture;
  shanMenPlaqueMap: THREE.CanvasTexture;
  pineNeedleMap: THREE.CanvasTexture;
  cloudWispMap: THREE.CanvasTexture;
  snowflakeMap: THREE.CanvasTexture;
  tileBumpMap: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function createCliffPair(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const W = 1024;
  const H = 1024;
  const [c, ctx] = makeCanvas(W, H);
  const [bc, bctx] = makeCanvas(W, H);
  const rng = mulberry32(7071);

  // Base Jinlong Gorge warm weathered dark-ochre / iron-limestone fill
  ctx.fillStyle = '#7c654d';
  ctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, W, H);

  // Horizontal & slightly tilted sedimentary strata bands
  const palette = [
    '#917353', // warm sunlit ochre sandstone
    '#716153', // iron-grey shale
    '#a3815c', // golden weathered ochre
    '#5e5248', // canyon slate band
    '#856e57', // dusty Shanxi limestone
    '#ab8257', // rich ochre iron-oxide streak
    '#4f443c', // deep cliff fissure tone
  ];

  let y = 0;
  while (y < H) {
    const bandH = 14 + rng() * 44;
    const col = palette[Math.floor(rng() * palette.length)];
    const tilt = (rng() - 0.5) * 26;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= W; x += 64) {
      const wave = Math.sin(x * 0.008 + y * 0.03) * 7 + (rng() - 0.5) * 5;
      ctx.lineTo(x, y + (x / W) * tilt + wave);
    }
    ctx.lineTo(W, y + bandH + tilt);
    ctx.lineTo(0, y + bandH);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.78;
    ctx.fill();
    ctx.restore();

    // Corresponding bump ledge
    const bLum = Math.floor(85 + rng() * 95);
    bctx.fillStyle = `rgb(${bLum},${bLum},${bLum})`;
    bctx.fillRect(0, y, W, bandH);

    // Dark bedding seam line
    ctx.strokeStyle = 'rgba(22, 18, 15, 0.52)';
    ctx.lineWidth = 1.5 + rng() * 2.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= W; x += 64) {
      ctx.lineTo(x, y + (x / W) * tilt + Math.sin(x * 0.011 + y) * 4);
    }
    ctx.stroke();

    bctx.strokeStyle = 'rgba(20, 20, 20, 0.8)';
    bctx.lineWidth = 3;
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(W, y + tilt);
    bctx.stroke();

    y += bandH * 0.88;
  }

  // Vertical tectonic fractures & rain-wash mineral streaks
  for (let i = 0; i < 110; i++) {
    const sx = rng() * W;
    const sy = rng() * H;
    const len = 80 + rng() * 340;
    const isDark = rng() > 0.35;
    ctx.strokeStyle = isDark
      ? `rgba(24, 19, 16, ${0.18 + rng() * 0.28})`
      : `rgba(146, 108, 68, ${0.14 + rng() * 0.22})`;
    ctx.lineWidth = 1 + rng() * 3.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    let cx = sx;
    for (let s = 0; s < 8; s++) {
      cx += (rng() - 0.5) * 14;
      ctx.lineTo(cx, sy + (len * (s + 1)) / 8);
    }
    ctx.stroke();

    if (isDark) {
      bctx.strokeStyle = 'rgba(28,28,28,0.55)';
      bctx.lineWidth = 2;
      bctx.beginPath();
      bctx.moveTo(sx, sy);
      bctx.lineTo(cx, sy + len);
      bctx.stroke();
    }
  }

  // Fine mineral grain speckles & subtle mountain moss flecks
  for (let i = 0; i < 4200; i++) {
    const gx = rng() * W;
    const gy = rng() * H;
    const r = 0.8 + rng() * 2.6;
    const pick = rng();
    if (pick < 0.45) {
      ctx.fillStyle = `rgba(30, 24, 20, ${0.12 + rng() * 0.16})`;
    } else if (pick < 0.88) {
      ctx.fillStyle = `rgba(165, 134, 96, ${0.09 + rng() * 0.14})`;
    } else {
      ctx.fillStyle = `rgba(74, 86, 56, ${0.14 + rng() * 0.16})`;
    }
    ctx.fillRect(gx, gy, r * 1.4, r);

    const bl = pick < 0.5 ? 60 : 185;
    bctx.fillStyle = `rgba(${bl},${bl},${bl},0.22)`;
    bctx.fillRect(gx, gy, r * 1.4, r);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.5, 2.5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2.5, 2.5);
  bump.anisotropy = 4;

  return { map, bump };
}

function createZhuangGuanPair(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const W = 512;
  const H = 640;
  const [c, ctx] = makeCanvas(W, H);
  const [bc, bctx] = makeCanvas(W, H);
  const rng = mulberry32(9912);

  // Chiseled warm ochre-limestone cliff tablet background
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#8d7458');
  grad.addColorStop(0.5, '#7c654c');
  grad.addColorStop(1, '#68543f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  bctx.fillStyle = '#989898';
  bctx.fillRect(0, 0, W, H);

  // Subtle horizontal rock grain
  for (let i = 0; i < 420; i++) {
    const y = rng() * H;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(30,24,18,0.14)' : 'rgba(155,126,90,0.10)';
    ctx.fillRect(rng() * W, y, 24 + rng() * 110, 2 + rng() * 4);
    bctx.fillStyle = rng() > 0.5 ? 'rgba(60,60,60,0.2)' : 'rgba(180,180,180,0.2)';
    bctx.fillRect(rng() * W, y, 24 + rng() * 90, 2 + rng() * 3);
  }

  // Subtle carved border frame on the cliff face
  ctx.strokeStyle = 'rgba(35, 25, 19, 0.45)';
  ctx.lineWidth = 6;
  ctx.strokeRect(26, 26, W - 52, H - 52);

  const drawCalligraphy = (
    targetCtx: CanvasRenderingContext2D,
    fillStyle: string,
    shadowColor: string,
    offsetX: number,
    offsetY: number
  ) => {
    targetCtx.save();
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'middle';
    targetCtx.font = '900 225px "Songti SC", "STSong", "Kaiti SC", "Noto Serif SC", serif';
    targetCtx.fillStyle = fillStyle;
    targetCtx.shadowColor = shadowColor;
    targetCtx.shadowBlur = 4;
    targetCtx.shadowOffsetX = offsetX;
    targetCtx.shadowOffsetY = offsetY;
    targetCtx.fillText('壮', W * 0.5, H * 0.31);
    targetCtx.fillText('观', W * 0.5, H * 0.72);

    // Li Bai's legendary extra dot beside 壮!
    targetCtx.beginPath();
    targetCtx.ellipse(W * 0.76, H * 0.39, 13, 21, -0.35, 0, Math.PI * 2);
    targetCtx.fill();

    // Small vertical signature "唐李白书" on left edge
    targetCtx.font = '700 28px "Songti SC", "STSong", serif';
    const sig = ['唐', '李', '白', '书'];
    sig.forEach((ch, idx) => {
      targetCtx.fillText(ch, 66, 370 + idx * 36);
    });
    targetCtx.restore();
  };

  // Recessed shadow groove
  drawCalligraphy(ctx, 'rgba(28, 12, 8, 0.78)', 'rgba(0,0,0,0.5)', 4, 5);
  // Crisp cinnabar pigment fill
  drawCalligraphy(ctx, '#c83420', 'rgba(42, 10, 6, 0.6)', 2, 2);

  // Deep chiseled bump recess
  drawCalligraphy(bctx, '#1c1c1c', 'rgba(0,0,0,0.8)', 0, 0);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bump = new THREE.CanvasTexture(bc);
  bump.anisotropy = 4;

  return { map, bump };
}

function createHemlockPair(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const W = 512;
  const H = 512;
  const [c, ctx] = makeCanvas(W, H);
  const [bc, bctx] = makeCanvas(W, H);
  const rng = mulberry32(4411);

  // Dark oiled Shanxi hemlock timber (桐油铁杉)
  ctx.fillStyle = '#473021';
  ctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, W, H);

  for (let y = 0; y < H; y += 2) {
    const tone = Math.sin(y * 0.08) * 14 + (rng() - 0.5) * 18;
    const r = Math.min(255, Math.max(0, 74 + tone));
    const g = Math.min(255, Math.max(0, 49 + tone * 0.7));
    const b = Math.min(255, Math.max(0, 34 + tone * 0.5));
    ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
    ctx.fillRect(0, y, W, 2.5);

    const bl = Math.min(255, Math.max(0, 128 + tone * 2.2));
    bctx.fillStyle = `rgb(${bl | 0},${bl | 0},${bl | 0})`;
    bctx.fillRect(0, y, W, 2.5);
  }

  // Timber drying splits
  for (let i = 0; i < 36; i++) {
    const sy = rng() * H;
    const sx = rng() * W;
    const len = 60 + rng() * 200;
    ctx.strokeStyle = 'rgba(20, 12, 8, 0.55)';
    ctx.lineWidth = 1 + rng() * 1.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + len, sy + (rng() - 0.5) * 4);
    ctx.stroke();

    bctx.strokeStyle = 'rgba(20,20,20,0.75)';
    bctx.lineWidth = 1.5;
    bctx.beginPath();
    bctx.moveTo(sx, sy);
    bctx.lineTo(sx + len, sy);
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  return { map, bump };
}

function createCinnabarWoodMap(): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const [c, ctx] = makeCanvas(W, H);
  const rng = mulberry32(3198);

  // Aged architectural Chinese cinnabar lacquer (朱红古漆)
  ctx.fillStyle = '#7e241b';
  ctx.fillRect(0, 0, W, H);

  for (let y = 0; y < H; y += 3) {
    const v = (rng() - 0.5) * 18 + Math.sin(y * 0.06) * 10;
    ctx.fillStyle = `rgb(${(128 + v) | 0}, ${(36 + v * 0.4) | 0}, ${(27 + v * 0.35) | 0})`;
    ctx.fillRect(0, y, W, 3.5);
  }

  // Subtle patina darkening near joints
  for (let i = 0; i < 55; i++) {
    ctx.fillStyle = `rgba(38, 12, 9, ${0.08 + rng() * 0.14})`;
    ctx.fillRect(rng() * W, rng() * H, 20 + rng() * 90, 2 + rng() * 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createWalnutMap(): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const [c, ctx] = makeCanvas(W, H);
  const rng = mulberry32(8221);

  ctx.fillStyle = '#251912';
  ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 2) {
    const wave = Math.sin(y * 0.05) * 9 + (rng() - 0.5) * 8;
    ctx.fillStyle = `rgb(${(38 + wave) | 0}, ${(25 + wave * 0.7) | 0}, ${(18 + wave * 0.5) | 0})`;
    ctx.fillRect(0, y, W, 2.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMuseumPlaqueMap(): THREE.CanvasTexture {
  const W = 1024;
  const H = 220;
  const [c, ctx] = makeCanvas(W, H);

  // Brushed antique brass background
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#967642');
  grad.addColorStop(0.35, '#c4a265');
  grad.addColorStop(0.68, '#a6854d');
  grad.addColorStop(1, '#7f6132');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Fine horizontal brushed lines
  for (let y = 0; y < H; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,245,220,0.06)' : 'rgba(20,14,6,0.06)';
    ctx.fillRect(0, y, W, 1);
  }

  // Recessed double border
  ctx.strokeStyle = '#332411';
  ctx.lineWidth = 5;
  ctx.strokeRect(14, 14, W - 28, H - 28);
  ctx.strokeStyle = 'rgba(255,238,195,0.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, W - 44, H - 44);

  // Engraved lettering
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#24170a';
  ctx.font = '700 56px "Songti SC", "STSong", "Noto Serif SC", serif';
  ctx.fillText('山西浑源 · 恒山悬空寺', W * 0.5, H * 0.42);

  ctx.font = '600 24px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillStyle = '#3a2611';
  ctx.fillText('XUANKONG CLIFF MONASTERY  ·  1:100 CANTILEVERED TIMBER MECHANICS', W * 0.5, H * 0.74);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createPlaqueMap(text: string): THREE.CanvasTexture {
  const W = 512;
  const H = 192;
  const [c, ctx] = makeCanvas(W, H);

  // Deep imperial lacquer dark blue-black plaque
  ctx.fillStyle = '#141923';
  ctx.fillRect(0, 0, W, H);

  // Gold carved frame
  ctx.strokeStyle = '#d4a654';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.strokeStyle = '#8b6528';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  // Golden calligraphy
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 94px "Songti SC", "STSong", "Noto Serif SC", serif';
  ctx.fillStyle = '#ecc574';
  ctx.fillText(text, W * 0.5, H * 0.53);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createLatticeWindowMap(): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const [c, ctx] = makeCanvas(W, H);

  // Warm rice-paper interior glow (calibrated below whiteout)
  const rad = ctx.createRadialGradient(W * 0.5, H * 0.55, 25, W * 0.5, H * 0.5, W * 0.65);
  rad.addColorStop(0, '#ffcf7d');
  rad.addColorStop(0.55, '#e29642');
  rad.addColorStop(1, '#8c441c');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, W, H);

  // Crisp traditional timber lattice bars (格扇)
  ctx.strokeStyle = '#4c1812';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);

  // Vertical & horizontal mullions
  const cols = 4;
  const rows = 4;
  ctx.lineWidth = 8;
  for (let i = 1; i < cols; i++) {
    const x = (W / cols) * i;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let j = 1; j < rows; j++) {
    const y = (H / rows) * j;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Delicate diamond filigree inside each cell
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#601f17';
  const cw = W / cols;
  const ch = H / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const cx = (i + 0.5) * cw;
      const cy = (j + 0.5) * ch;
      ctx.beginPath();
      ctx.moveTo(cx, cy - ch * 0.36);
      ctx.lineTo(cx + cw * 0.36, cy);
      ctx.lineTo(cx, cy + ch * 0.36);
      ctx.lineTo(cx - cw * 0.36, cy);
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPineNeedleMap(): THREE.CanvasTexture {
  const W = 256;
  const H = 256;
  const [c, ctx] = makeCanvas(W, H);
  const rng = mulberry32(5527);

  ctx.clearRect(0, 0, W, H);

  // Draw organic clusters of radiating Shanxi mountain pine needles (alpha-cutout)
  const centers = [
    [128, 134, 72],
    [82, 118, 56],
    [174, 120, 56],
    [128, 84, 58],
    [98, 158, 48],
    [158, 156, 48],
  ];

  // Small dark woody twigs connecting clusters
  ctx.strokeStyle = '#3b2b1e';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 198);
  ctx.lineTo(128, 90);
  ctx.moveTo(128, 145);
  ctx.lineTo(80, 118);
  ctx.moveTo(128, 142);
  ctx.lineTo(175, 120);
  ctx.stroke();

  for (const [cx, cy, radius] of centers) {
    const count = 44;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const len = radius * (0.55 + rng() * 0.52);
      const ex = cx + Math.cos(angle) * len;
      const ey = cy + Math.sin(angle) * len * 0.78;
      const tone = rng();
      if (tone < 0.35) {
        ctx.strokeStyle = '#1f3623';
      } else if (tone < 0.78) {
        ctx.strokeStyle = '#2d4b30';
      } else {
        ctx.strokeStyle = '#40633f';
      }
      ctx.lineWidth = 2.0 + rng() * 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createCloudWispMap(): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const [c, ctx] = makeCanvas(W, H);
  const rng = mulberry32(6019);

  ctx.clearRect(0, 0, W, H);
  for (let i = 0; i < 42; i++) {
    const x = W * (0.16 + rng() * 0.68);
    const y = H * (0.28 + rng() * 0.44);
    const rx = 55 + rng() * 115;
    const ry = 22 + rng() * 48;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    g.addColorStop(0, `rgba(255, 255, 255, ${0.14 + rng() * 0.14})`);
    g.addColorStop(0.55, `rgba(255, 255, 255, ${0.06 + rng() * 0.06})`);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSnowflakeMap(): THREE.CanvasTexture {
  const W = 64;
  const H = 64;
  const [c, ctx] = makeCanvas(W, H);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
  g.addColorStop(0, 'rgba(240, 248, 255, 0.95)');
  g.addColorStop(0.45, 'rgba(218, 234, 248, 0.55)');
  g.addColorStop(1, 'rgba(210, 228, 245, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTileBumpMap(): THREE.CanvasTexture {
  const W = 256;
  const H = 256;
  const [c, ctx] = makeCanvas(W, H);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, W, H);
  // Subtle ceramic glaze horizontal step lines
  for (let y = 0; y < H; y += 32) {
    ctx.fillStyle = '#383838';
    ctx.fillRect(0, y, W, 3);
    ctx.fillStyle = '#b4b4b4';
    ctx.fillRect(0, y + 3, W, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createAllTextures(): MaterialTextureSet {
  const cliff = createCliffPair();
  const zhuang = createZhuangGuanPair();
  const hemlock = createHemlockPair();
  return {
    cliffMap: cliff.map,
    cliffBump: cliff.bump,
    zhuangGuanMap: zhuang.map,
    zhuangGuanBump: zhuang.bump,
    hemlockMap: hemlock.map,
    hemlockBump: hemlock.bump,
    cinnabarWoodMap: createCinnabarWoodMap(),
    walnutMap: createWalnutMap(),
    museumPlaqueMap: createMuseumPlaqueMap(),
    latticeWindowMap: createLatticeWindowMap(),
    sanJiaoPlaqueMap: createPlaqueMap('三教殿'),
    nanLouPlaqueMap: createPlaqueMap('南  楼'),
    shanMenPlaqueMap: createPlaqueMap('悬空寺'),
    pineNeedleMap: createPineNeedleMap(),
    cloudWispMap: createCloudWispMap(),
    snowflakeMap: createSnowflakeMap(),
    tileBumpMap: createTileBumpMap(),
  };
}
