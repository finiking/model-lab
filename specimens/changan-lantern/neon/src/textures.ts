import * as THREE from 'three';

export interface TextureBundle {
  silkCarouselMap: THREE.CanvasTexture;
  silkBelfryMap: THREE.CanvasTexture;
  armillaryScaleMap: THREE.CanvasTexture;
  celestialJadeMap: THREE.CanvasTexture;
  stoneMasonryMap: THREE.CanvasTexture;
  stoneMasonryBump: THREE.CanvasTexture;
  marbleReliefMap: THREE.CanvasTexture;
  crimsonTimberMap: THREE.CanvasTexture;
  darkWoodMap: THREE.CanvasTexture;
  ceramicTileMap: THREE.CanvasTexture;
  latticeWindowMap: THREE.CanvasTexture;
  latticeWindowEmissive: THREE.CanvasTexture;
  willowFrondMap: THREE.CanvasTexture;
  plumBlossomMap: THREE.CanvasTexture;
  plinthPlaqueMap: THREE.CanvasTexture;
  snowflakeMap: THREE.CanvasTexture;
  glowSpriteMap: THREE.CanvasTexture;
  shopBanners: Record<string, THREE.CanvasTexture>;
  winePennants: THREE.CanvasTexture[];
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
  {
    srgb = true,
    repeatX = 1,
    repeatY = 1,
    anisotropy = 4,
  }: { srgb?: boolean; repeatX?: number; repeatY?: number; anisotropy?: number } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic PRNG for procedural textures */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Glowing Tang Carousel Silk Mural (走马灯彩绘绢纱)
 * Carefully balanced amber/ochre luminance with crisp dark lacquer lattice & painted Tang motifs
 * so it NEVER blows out to flat white under bloom!
 */
function buildSilkCarouselTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  const rand = mulberry32(713);

  // Warm oiled-silk amber gradient (darker near top/bottom beams, richer amber core)
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0.0, '#7c3312');
  bg.addColorStop(0.14, '#c46c22');
  bg.addColorStop(0.50, '#df9337');
  bg.addColorStop(0.86, '#c66f22');
  bg.addColorStop(1.0, '#742d10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle woven silk fiber grain
  ctx.strokeStyle = 'rgba(92, 34, 8, 0.08)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 512; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }
  for (let x = 0; x < 1024; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // 4 distinct Tang festival vignettes around the octagon wrap (tiled twice around 8 faces)
  for (let panel = 0; panel < 4; panel++) {
    const px = panel * 256;
    const cx = px + 128;

    // Soft warm candle halo behind each bay (never pure white!)
    const halo = ctx.createRadialGradient(cx, 265, 18, cx, 265, 130);
    halo.addColorStop(0, 'rgba(255, 212, 128, 0.56)');
    halo.addColorStop(0.55, 'rgba(240, 152, 54, 0.22)');
    halo.addColorStop(1, 'rgba(140, 52, 16, 0.0)');
    ctx.fillStyle = halo;
    ctx.fillRect(px, 0, 256, 512);

    // Decorative Tang lotus medallion ring (宝相花团花)
    ctx.save();
    ctx.translate(cx, 256);
    ctx.strokeStyle = 'rgba(130, 38, 16, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 86, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(168, 52, 20, 0.50)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 76, 0, Math.PI * 2);
    ctx.stroke();

    // 12 floral petals around medallion
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = k % 2 === 0 ? 'rgba(156, 36, 20, 0.58)' : 'rgba(182, 78, 22, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, -64, 9, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Alternating Tang silhouettes inside each medallion:
    // Panel 0/2: Sweeping Flying Phoenix / Cloud Apsara; Panel 1/3: Galloping Tang Horse & Ribbon
    ctx.fillStyle = 'rgba(98, 24, 14, 0.80)';
    ctx.strokeStyle = 'rgba(98, 24, 14, 0.82)';
    ctx.lineWidth = 4;
    if (panel % 2 === 0) {
      // Stylized Phoenix / Feitian ribbons
      ctx.beginPath();
      ctx.moveTo(-48, 16);
      ctx.bezierCurveTo(-24, -46, 18, -42, 46, -12);
      ctx.bezierCurveTo(20, 4, -8, 10, -48, 16);
      ctx.fill();
      // Sweeping tail plumes
      for (let t = -1; t <= 1; t++) {
        ctx.beginPath();
        ctx.moveTo(-12, 8);
        ctx.quadraticCurveTo(-36, 26 + t * 14, -56, 40 + t * 12);
        ctx.stroke();
      }
      // Rising neck & crest
      ctx.beginPath();
      ctx.moveTo(14, -14);
      ctx.quadraticCurveTo(32, -38, 46, -28);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(46, -27, 6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Galloping Tang Heavenly Horse silhouette + floating clouds
      ctx.beginPath();
      ctx.ellipse(0, 4, 34, 16, -0.15, 0, Math.PI * 2);
      ctx.fill();
      // Neck & head
      ctx.beginPath();
      ctx.moveTo(20, -4);
      ctx.quadraticCurveTo(38, -28, 48, -24);
      ctx.lineTo(54, -14);
      ctx.lineTo(36, -6);
      ctx.closePath();
      ctx.fill();
      // Galloping legs
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-22, 12);
      ctx.lineTo(-42, 34);
      ctx.moveTo(-10, 14);
      ctx.lineTo(-18, 42);
      ctx.moveTo(18, 10);
      ctx.lineTo(42, 26);
      ctx.moveTo(24, 8);
      ctx.lineTo(48, 10);
      ctx.stroke();
      // Flowing tail
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-32, 0);
      ctx.quadraticCurveTo(-52, -12, -58, 10);
      ctx.stroke();
    }
    ctx.restore();

    // Tang auspicious cloud scrolls (祥云) top & bottom of each panel
    ctx.strokeStyle = 'rgba(138, 42, 16, 0.56)';
    ctx.lineWidth = 3;
    for (const cy of [84, 428]) {
      ctx.beginPath();
      ctx.moveTo(px + 34, cy);
      ctx.bezierCurveTo(px + 68, cy - 24, px + 96, cy + 20, px + 128, cy);
      ctx.bezierCurveTo(px + 160, cy - 20, px + 188, cy + 24, px + 222, cy);
      ctx.stroke();
      // Small spiral curl
      ctx.beginPath();
      ctx.arc(px + 84, cy - 4, 10, 0, Math.PI * 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px + 172, cy + 4, 10, Math.PI, Math.PI * 2.5);
      ctx.stroke();
    }

    // Crisp dark crimson-mahogany architectural wood lattice border (棂格)
    ctx.fillStyle = '#3b140d';
    ctx.fillRect(px, 0, 12, 512);
    ctx.fillRect(px + 244, 0, 12, 512);
    ctx.fillRect(px, 0, 256, 26);
    ctx.fillRect(px, 486, 256, 26);
    ctx.fillRect(px, 124, 256, 7);
    ctx.fillRect(px, 382, 256, 7);

    // Subtle gold inlay trim along top/bottom wooden bars
    ctx.fillStyle = '#c89238';
    ctx.fillRect(px + 12, 26, 232, 3);
    ctx.fillRect(px + 12, 483, 232, 3);

    // Top & bottom fretwork lattice bars
    ctx.fillStyle = '#4c1a10';
    for (let gx = px + 36; gx < px + 240; gx += 32) {
      ctx.fillRect(gx, 26, 5, 98);
      ctx.fillRect(gx, 389, 5, 94);
    }

    // Subtle warm paper speckles
    for (let s = 0; s < 35; s++) {
      ctx.fillStyle = `rgba(110, 42, 12, ${0.05 + rand() * 0.08})`;
      ctx.fillRect(px + 14 + rand() * 228, 30 + rand() * 450, 2 + rand() * 3, 2);
    }
  }

  return finalizeTexture(c, { srgb: true, repeatX: 2, repeatY: 1 });
}

/** Glowing Silk Screen for 1st & 3rd Tower Tiers (莲花窗棂绢纱) */
function buildSilkBelfryTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#853615');
  bg.addColorStop(0.5, '#d6822d');
  bg.addColorStop(1, '#7c3012');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle warm radial glow in center
  const rad = ctx.createRadialGradient(256, 256, 20, 256, 256, 210);
  rad.addColorStop(0, 'rgba(255, 206, 120, 0.50)');
  rad.addColorStop(1, 'rgba(130, 42, 14, 0.0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 512, 512);

  // Tang geometric fretwork (冰裂/龟背锦纹)
  ctx.strokeStyle = '#47170d';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 492);
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, 440, 440);

  // Vertical & horizontal mullions
  ctx.fillStyle = '#47170d';
  for (const x of [146, 252, 358]) ctx.fillRect(x, 36, 8, 440);
  for (const y of [154, 350]) ctx.fillRect(36, y, 440, 8);

  // Center Tang peony blossom motif
  ctx.save();
  ctx.translate(256, 256);
  ctx.strokeStyle = 'rgba(148, 38, 18, 0.72)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 68, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.fillStyle = 'rgba(164, 44, 20, 0.54)';
    ctx.beginPath();
    ctx.ellipse(0, -44, 12, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  return finalizeTexture(c, { srgb: true });
}

/** Antique Bronze Engraved Degree Scale for Armillary Sphere Rings */
function buildArmillaryScaleTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 128);
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#5a4326');
  grad.addColorStop(0.25, '#8c6b39');
  grad.addColorStop(0.5, '#a88446');
  grad.addColorStop(0.75, '#7c5d30');
  grad.addColorStop(1, '#4a361e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 128);

  // Verdigris patina hints in recesses
  ctx.fillStyle = 'rgba(54, 98, 86, 0.22)';
  ctx.fillRect(0, 0, 1024, 12);
  ctx.fillRect(0, 116, 1024, 12);

  // Engraved gold degree ticks (360-like dense divisions)
  for (let i = 0; i < 120; i++) {
    const x = (i / 120) * 1024;
    const major = i % 10 === 0;
    const med = i % 5 === 0;
    ctx.fillStyle = major ? '#f3cf7c' : '#d2a854';
    const h = major ? 34 : med ? 22 : 12;
    ctx.fillRect(x, 12, major ? 3 : 1.5, h);
    ctx.fillRect(x, 116 - h, major ? 3 : 1.5, h);
    if (major) {
      ctx.beginPath();
      ctx.arc(x + 1.5, 64, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Hairline equatorial groove
  ctx.fillStyle = '#3c2a16';
  ctx.fillRect(0, 62, 1024, 4);

  return finalizeTexture(c, { srgb: true, repeatX: 3, repeatY: 1 });
}

/** Celadon-Jade Celestial Star Sphere Texture (紫微垣星图) */
function buildCelestialJadeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#1f4f4b');
  grad.addColorStop(0.5, '#2e746b');
  grad.addColorStop(1, '#1c4441');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle celestial coordinate grid in gold
  ctx.strokeStyle = 'rgba(240, 198, 104, 0.35)';
  ctx.lineWidth = 1.2;
  for (let x = 0; x < 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 32; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Glowing golden constellations (Big Dipper & equatorial mansions)
  const rand = mulberry32(991);
  const stars: Array<[number, number]> = [];
  for (let i = 0; i < 64; i++) {
    stars.push([rand() * 512, 24 + rand() * 208]);
  }
  ctx.strokeStyle = 'rgba(255, 214, 120, 0.55)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < stars.length - 1; i += 3) {
    ctx.beginPath();
    ctx.moveTo(stars[i][0], stars[i][1]);
    ctx.lineTo(stars[i + 1][0], stars[i + 1][1]);
    if (i + 2 < stars.length) ctx.lineTo(stars[i + 2][0], stars[i + 2][1]);
    ctx.stroke();
  }
  for (const [sx, sy] of stars) {
    ctx.fillStyle = '#ffe29c';
    ctx.beginPath();
    ctx.arc(sx, sy, 2.2 + rand() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(c, { srgb: true });
}

/** Carved Tang Bluestone Masonry & Paving Texture */
function buildStoneMasonryTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rand = mulberry32(404);

  ctx.fillStyle = '#484f59';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = 512 / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset;
      const y = r * rowH;
      const shade = 74 + Math.floor(rand() * 26);
      const blueTint = 6 + Math.floor(rand() * 8);
      ctx.fillStyle = `rgb(${shade - 4}, ${shade}, ${shade + blueTint})`;
      ctx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);

      // Stone grain speckles
      for (let k = 0; k < 24; k++) {
        const g = shade - 16 + Math.floor(rand() * 32);
        ctx.fillStyle = `rgba(${g}, ${g + 2}, ${g + 6}, 0.28)`;
        ctx.fillRect(x + 4 + rand() * (colW - 10), y + 4 + rand() * (rowH - 10), 4 + rand() * 8, 2 + rand() * 4);
      }

      const bVal = 175 + Math.floor(rand() * 45);
      bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bctx.fillRect(x + 4, y + 4, colW - 8, rowH - 8);
    }
  }

  return {
    map: finalizeTexture(c, { srgb: true, repeatX: 2, repeatY: 2 }),
    bump: finalizeTexture(bc, { srgb: false, repeatX: 2, repeatY: 2 }),
  };
}

/** Carved Tang White Marble Sumeru Relief (汉白玉莲瓣须弥座) */
function buildMarbleReliefTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#d8d0c3');
  grad.addColorStop(0.5, '#c7bfb0');
  grad.addColorStop(1, '#aba293');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle carved lotus petal relief panels
  ctx.strokeStyle = 'rgba(112, 102, 88, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 12, 496, 232);
  ctx.strokeRect(18, 22, 476, 212);

  for (let i = 0; i < 8; i++) {
    const cx = 32 + i * 64;
    ctx.fillStyle = 'rgba(232, 224, 210, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, 128, 22, 74, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(128, 118, 102, 0.52)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Inner lotus vein
    ctx.beginPath();
    ctx.ellipse(cx, 128, 11, 46, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  return finalizeTexture(c, { srgb: true, repeatX: 2, repeatY: 1 });
}

/** Tang Crimson Lacquered Timber with Subtle Grain */
function buildCrimsonTimberTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(618);
  ctx.fillStyle = '#8e241b';
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 2) {
    const delta = Math.floor((rand() - 0.5) * 18);
    ctx.fillStyle = `rgb(${140 + delta}, ${35 + Math.floor(delta * 0.3)}, ${26 + Math.floor(delta * 0.2)})`;
    ctx.fillRect(x, 0, 2, 256);
  }
  return finalizeTexture(c, { srgb: true });
}

/** Dark Aged Cedar / Rosewood Timber */
function buildDarkWoodTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(808);
  ctx.fillStyle = '#3c2518';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 3) {
    const v = Math.floor((rand() - 0.5) * 20);
    ctx.fillStyle = `rgb(${62 + v}, ${38 + Math.floor(v * 0.6)}, ${25 + Math.floor(v * 0.4)})`;
    ctx.fillRect(0, y, 256, 3);
  }
  return finalizeTexture(c, { srgb: true });
}

/** Dark-Jade Charcoal Glazed Ceramic Tile Sheen */
function buildCeramicTileTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#1f2a2d');
  grad.addColorStop(0.5, '#33464b');
  grad.addColorStop(1, '#1b2427');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal tile overlap ribs
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = 'rgba(12, 16, 18, 0.45)';
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = 'rgba(130, 168, 164, 0.14)';
    ctx.fillRect(0, y + 4, 256, 3);
  }
  return finalizeTexture(c, { srgb: true });
}

/** Tang Shopfront Carved Lattice Window (直棂窗) */
function buildLatticeWindowTextures(): { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [ec, ectx] = makeCanvas(256, 256);

  // Warm oiled-paper window interior glow
  const g = ctx.createRadialGradient(128, 148, 16, 128, 140, 145);
  g.addColorStop(0, '#f4b65c');
  g.addColorStop(0.65, '#c87228');
  g.addColorStop(1, '#7a3514');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ectx.fillStyle = g;
  ectx.fillRect(0, 0, 256, 256);

  // Crisp crimson wooden vertical mullions (直棂)
  const drawFrame = (target: CanvasRenderingContext2D, color: string) => {
    target.fillStyle = color;
    target.fillRect(0, 0, 256, 16);
    target.fillRect(0, 240, 256, 16);
    target.fillRect(0, 0, 16, 256);
    target.fillRect(240, 0, 16, 256);
    target.fillRect(0, 118, 256, 12);
    for (let x = 38; x < 236; x += 26) {
      target.fillRect(x, 12, 6, 232);
    }
  };
  drawFrame(ctx, '#4f1810');
  drawFrame(ectx, '#000000');

  return {
    map: finalizeTexture(c, { srgb: true }),
    emissive: finalizeTexture(ec, { srgb: true }),
  };
}

/** Vertical High-Tang Calligraphy Shop Banner (长安酒肆 / 胡姬酒家 / 上元灯市 / 平康茶坊) */
function makeShopBannerTexture(
  text: string,
  bgTop: string,
  bgBot: string,
  goldColor = '#f4cb74'
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(160, 448);
  const grad = ctx.createLinearGradient(0, 0, 0, 448);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(1, bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 160, 448);

  // Ornate gilded Tang frame border
  ctx.strokeStyle = goldColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 140, 428);
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 124, 412);

  // Corner gold ruyi ornaments
  ctx.fillStyle = goldColor;
  for (const [cx, cy] of [
    [22, 22],
    [138, 22],
    [22, 426],
    [138, 426],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vertical Tang calligraphy characters
  ctx.fillStyle = '#fae1a2';
  ctx.font = '700 68px "Songti SC", "STSong", "KaiTi", "PingFang SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = Array.from(text);
  const startY = 82;
  const stepY = (376 - startY) / Math.max(chars.length - 1, 1);
  chars.forEach((ch, idx) => {
    const y = startY + idx * stepY;
    ctx.fillStyle = 'rgba(26, 8, 4, 0.65)';
    ctx.fillText(ch, 82, y + 3);
    ctx.fillStyle = '#fce09e';
    ctx.fillText(ch, 80, y);
  });

  // Crimson seal stamp at bottom
  ctx.fillStyle = '#c43424';
  ctx.fillRect(66, 396, 28, 24);
  ctx.strokeStyle = '#f4cb74';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(68, 398, 24, 20);

  return finalizeTexture(c, { srgb: true });
}

/** Swaying Cloth Wine Pennant (酒旗) with Scalloped Hem */
function makeWinePennantTexture(char: string, primary: string, trim: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  ctx.clearRect(0, 0, 128, 256);

  // Pennant body with triangular bottom swallowtail
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.moveTo(8, 8);
  ctx.lineTo(120, 8);
  ctx.lineTo(120, 212);
  ctx.lineTo(96, 248);
  ctx.lineTo(64, 208);
  ctx.lineTo(32, 248);
  ctx.lineTo(8, 212);
  ctx.closePath();
  ctx.fill();

  // Trim border
  ctx.strokeStyle = trim;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Central circle medallion + character
  ctx.fillStyle = '#f3e4c3';
  ctx.beginPath();
  ctx.arc(64, 106, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6c1f16';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#2d1410';
  ctx.font = '700 52px "Songti SC", "STSong", "PingFang SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(char, 64, 108);

  return finalizeTexture(c, { srgb: true });
}

/** Alpha-cutout Weeping Willow Cascading Fronds (垂柳枝叶 — organic arched teardrop silhouette!) */
function buildWillowFrondTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.clearRect(0, 0, 256, 512);
  const rand = mulberry32(331);

  // 6 graceful arched weeping willow tendrils radiating from a central upper twig (no boxy edges!)
  for (let s = 0; s < 6; s++) {
    const spread = ((s - 2.5) / 2.5); // -1 .. +1
    const startX = 128 + spread * 22;
    const startY = 18 + Math.abs(spread) * 28;
    const endX = 128 + spread * 92 + (rand() - 0.5) * 18;
    const len = (360 - Math.abs(spread) * 85) + rand() * 75;
    const ctrlX = (startX + endX) * 0.55 + spread * 28;
    const ctrlY = startY + len * 0.35;

    ctx.strokeStyle = '#3f5734';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, startY + len);
    ctx.stroke();

    const leafCount = 18;
    for (let i = 1; i < leafCount; i++) {
      const t = i / leafCount;
      const omt = 1 - t;
      const lx = omt * omt * startX + 2 * omt * t * ctrlX + t * t * endX;
      const ly = omt * omt * startY + 2 * omt * t * ctrlY + t * t * (startY + len);
      const leafSize = 1.0 - Math.pow(Math.abs(t - 0.45), 1.4) * 0.55;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(side * (0.48 + rand() * 0.32));
        const green = 98 + Math.floor(rand() * 44);
        ctx.fillStyle = `rgb(${48 + Math.floor(rand() * 24)}, ${green}, ${46 + Math.floor(rand() * 18)})`;
        ctx.beginPath();
        ctx.ellipse(side * 10 * leafSize, 3, 13 * leafSize, 3.0 * leafSize, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  return finalizeTexture(c, { srgb: true });
}

/** Alpha-cutout Blooming Tang Plum Blossom Spray (红梅花枝) */
function buildPlumBlossomTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  const rand = mulberry32(552);

  // Dark gnarled twigs
  ctx.strokeStyle = '#33201b';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(28, 232);
  ctx.quadraticCurveTo(106, 156, 212, 52);
  ctx.moveTo(92, 168);
  ctx.quadraticCurveTo(64, 108, 42, 46);
  ctx.moveTo(140, 122);
  ctx.quadraticCurveTo(188, 134, 228, 114);
  ctx.stroke();

  // 28 layered 5-petal Tang plum blossoms (rose-crimson to soft blush ivory)
  for (let b = 0; b < 28; b++) {
    const bx = 36 + rand() * 184;
    const by = 32 + rand() * 182;
    const r = 7 + rand() * 8;
    const palette = ['#d64860', '#e57688', '#f2a8b4', '#c93852', '#f7ccd2'];
    const col = palette[Math.floor(rand() * palette.length)];

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.fillStyle = col;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.52, 0, Math.PI * 2);
      ctx.fill();
    }
    // Golden stamen core
    ctx.fillStyle = '#f6d27a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return finalizeTexture(c, { srgb: true });
}

/** Museum Inlaid-Brass Plinth Nameplate */
function buildPlinthPlaqueTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(768, 144);
  const grad = ctx.createLinearGradient(0, 0, 768, 144);
  grad.addColorStop(0, '#967236');
  grad.addColorStop(0.5, '#d8b05e');
  grad.addColorStop(1, '#8c662c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 144);

  ctx.fillStyle = '#1e1410';
  ctx.fillRect(8, 8, 752, 128);
  ctx.strokeStyle = '#e0b863';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, 740, 116);

  ctx.fillStyle = '#f4d386';
  ctx.font = '700 40px "Songti SC", "STSong", "PingFang SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('大唐上元夜 · 巨型花灯楼与水运浑天仪', 384, 58);

  ctx.fillStyle = '#c8a052';
  ctx.font = '600 18px "SF Mono", ui-monospace, Menlo, monospace';
  ctx.fillText('CHANGAN LANTERN TOWER  ·  HIGH TANG 1:120 HYDRAULIC DIORAMA', 384, 102);

  return finalizeTexture(c, { srgb: true });
}

/** Soft Circular Crystal Snowflake Sprite */
function buildSnowflakeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  ctx.clearRect(0, 0, 64, 64);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
  g.addColorStop(0, 'rgba(240, 246, 255, 0.96)');
  g.addColorStop(0.45, 'rgba(215, 228, 246, 0.62)');
  g.addColorStop(1, 'rgba(200, 218, 240, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return finalizeTexture(c, { srgb: true });
}

/** Soft Warm Ember / Oil-Lamp Glow Sprite */
function buildGlowSpriteTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 232, 170, 0.95)');
  g.addColorStop(0.35, 'rgba(255, 168, 68, 0.45)');
  g.addColorStop(1, 'rgba(240, 110, 30, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return finalizeTexture(c, { srgb: true });
}

export function createTextureBundle(): TextureBundle {
  const stone = buildStoneMasonryTextures();
  const lattice = buildLatticeWindowTextures();
  return {
    silkCarouselMap: buildSilkCarouselTexture(),
    silkBelfryMap: buildSilkBelfryTexture(),
    armillaryScaleMap: buildArmillaryScaleTexture(),
    celestialJadeMap: buildCelestialJadeTexture(),
    stoneMasonryMap: stone.map,
    stoneMasonryBump: stone.bump,
    marbleReliefMap: buildMarbleReliefTexture(),
    crimsonTimberMap: buildCrimsonTimberTexture(),
    darkWoodMap: buildDarkWoodTexture(),
    ceramicTileMap: buildCeramicTileTexture(),
    latticeWindowMap: lattice.map,
    latticeWindowEmissive: lattice.emissive,
    willowFrondMap: buildWillowFrondTexture(),
    plumBlossomMap: buildPlumBlossomTexture(),
    plinthPlaqueMap: buildPlinthPlaqueTexture(),
    snowflakeMap: buildSnowflakeTexture(),
    glowSpriteMap: buildGlowSpriteTexture(),
    shopBanners: {
      changanWine: makeShopBannerTexture('长安酒肆', '#7d1b15', '#4b0f0c'),
      hujiTavern: makeShopBannerTexture('胡姬酒家', '#203b54', '#132436'),
      lanternMarket: makeShopBannerTexture('上元灯市', '#8f2218', '#52120d'),
      pingkangTea: makeShopBannerTexture('平康茶坊', '#1f493b', '#122c24'),
    },
    winePennants: [
      makeWinePennantTexture('酒', '#9e251c', '#e6b85c'),
      makeWinePennantTexture('茶', '#245849', '#dfc074'),
      makeWinePennantTexture('灯', '#b53a1e', '#f2c86a'),
      makeWinePennantTexture('唐', '#273c62', '#e4bc64'),
    ],
  };
}
