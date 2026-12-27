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

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextureSet {
  hexiMap: THREE.CanvasTexture;
  crimsonWallMap: THREE.CanvasTexture;
  crimsonWallBump: THREE.CanvasTexture;
  marbleMap: THREE.CanvasTexture;
  marbleBump: THREE.CanvasTexture;
  goldenTileMap: THREE.CanvasTexture;
  goldenTileBump: THREE.CanvasTexture;
  latticeMap: THREE.CanvasTexture;
  latticeEmissive: THREE.CanvasTexture;
  nanmuWoodMap: THREE.CanvasTexture;
  walnutWoodMap: THREE.CanvasTexture;
  gableCarvingMap: THREE.CanvasTexture;
  nameplateMap: THREE.CanvasTexture;
  particleSprite: THREE.CanvasTexture;
  stoneFootMap: THREE.CanvasTexture;
}

/**
 * 1. Imperial Qing Dynasty 金龙和玺彩画 (Hexi Polychrome Beam Painting)
 */
function buildHexiPainting(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 256);

  // Base imperial mineral lapis-blue & malachite-green background
  ctx.fillStyle = '#17385c';
  ctx.fillRect(0, 0, 1024, 256);

  // Outer gilded border frame
  ctx.fillStyle = '#205946';
  ctx.fillRect(0, 0, 210, 256);
  ctx.fillRect(814, 0, 210, 256);

  // Crimson inner trim strips top/bottom
  ctx.fillStyle = '#7e221b';
  ctx.fillRect(0, 0, 1024, 20);
  ctx.fillRect(0, 236, 1024, 20);

  // Gilded horizontal ruling lines (沥粉贴金)
  ctx.strokeStyle = '#e8b954';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 24, 1012, 208);

  // Crisp mineral-white inner double pinstripe
  ctx.strokeStyle = '#d7e3dc';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 32, 996, 192);

  // Vertical cartouche dividers (找头 / 箍头 / 枋心)
  const dividers = [72, 210, 814, 952];
  for (const x of dividers) {
    ctx.fillStyle = '#e5b349';
    ctx.fillRect(x - 4, 24, 8, 208);
    ctx.fillStyle = '#8b241d';
    ctx.fillRect(x - 1.5, 32, 3, 192);
  }

  // Central cartouche (枋心): twin sinuous gilded dragon & cloud scroll motif
  ctx.save();
  ctx.translate(512, 128);

  // Flanking cloud scrolls in gold + turquoise
  const drawScroll = (sx: number) => {
    ctx.save();
    ctx.scale(sx, 1);

    // Bracketed green-blue medallion outline
    ctx.strokeStyle = '#f0c45e';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(24, -76);
    ctx.bezierCurveTo(110, -76, 150, -56, 260, -68);
    ctx.bezierCurveTo(286, -42, 286, 42, 260, 68);
    ctx.bezierCurveTo(150, 56, 110, 76, 24, 76);
    ctx.stroke();

    // Sinuous gilded dragon spine
    ctx.strokeStyle = '#f2c762';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(46, 0);
    ctx.bezierCurveTo(86, -54, 146, 48, 198, -22);
    ctx.bezierCurveTo(222, -48, 248, -14, 256, 8);
    ctx.stroke();

    // Inner bright gold highlight
    ctx.strokeStyle = '#fbe199';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Stylized auspicious cloud whorls
    const clouds: [number, number, number][] = [
      [88, -42, 16],
      [148, 36, 18],
      [212, -38, 14],
      [114, 42, 13],
      [236, 34, 14],
    ];
    for (const [cx, cy, r] of clouds) {
      ctx.strokeStyle = '#2d8b6f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 1.5);
      ctx.stroke();

      ctx.strokeStyle = '#e9bb54';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.65, 0.4, Math.PI * 1.85);
      ctx.stroke();
    }

    ctx.restore();
  };
  drawScroll(1);
  drawScroll(-1);

  // Central flaming imperial pearl (火焰宝珠)
  ctx.fillStyle = '#c43422';
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f8d375';
  ctx.lineWidth = 4.5;
  ctx.stroke();

  ctx.fillStyle = '#fae08f';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Side 藻头 lotus-scroll motifs on left & right malachite panels
  const sideCenters = [141, 883];
  for (const cx of sideCenters) {
    ctx.save();
    ctx.translate(cx, 128);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = i % 2 === 0 ? '#1b4776' : '#e4b54d';
      ctx.beginPath();
      ctx.ellipse(30, 0, 22, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f5d27a';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#9c281e';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f6d170';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // End cap 箍头 stylized gold bands
  for (const x of [36, 988]) {
    ctx.fillStyle = '#183d66';
    ctx.fillRect(x - 24, 42, 48, 172);
    ctx.strokeStyle = '#e7b952';
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 20, 48, 40, 160);
    for (let y = 66; y <= 190; y += 31) {
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  return configureTex(c, 1, 1, true);
}

/**
 * 2. Imperial Crimson Plaster Brick Wall (宫墙朱红粉墙)
 */
function buildCrimsonWall(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rand = mulberry32(1420);

  // Rich Beijing palace vermilion-crimson stucco base
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#89271e');
  grad.addColorStop(0.65, '#7e221b');
  grad.addColorStop(1, '#5e1a15'); // subtle damp darkening near moat water line
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Subtle horizontal lime-plaster brick courses underneath
  const rowH = 32;
  for (let row = 0; row < 16; row++) {
    const y = row * rowH;
    const offset = (row % 2) * 32;
    for (let x = -32; x < 544; x += 64) {
      const shade = (rand() - 0.5) * 14;
      ctx.fillStyle = `rgba(${132 + shade}, ${34 + shade * 0.4}, ${27 + shade * 0.3}, 0.22)`;
      ctx.fillRect(x + offset + 2, y + 2, 60, rowH - 4);

      const bVal = Math.floor(124 + (rand() - 0.5) * 26);
      bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bctx.fillRect(x + offset + 2, y + 2, 60, rowH - 4);
    }
    // Mortar line
    bctx.fillStyle = '#5c5c5c';
    bctx.fillRect(0, y, 512, 2);
  }

  // Organic weathered mineral plaster mottle
  for (let i = 0; i < 650; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 6 + rand() * 28;
    const warm = rand() > 0.45;
    ctx.fillStyle = warm ? 'rgba(168, 56, 38, 0.045)' : 'rgba(54, 14, 12, 0.05)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: configureTex(c, 2, 1, true),
    bump: configureTex(bc, 2, 1, false),
  };
}

/**
 * 3. Carved Beijing Fangshan White Marble (汉白玉)
 * Strictly kept in matte alabaster luminance range (<= 0.82) to prevent snow/marble bloom whiteout!
 */
function buildWhiteMarble(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rand = mulberry32(1603);

  ctx.fillStyle = '#d3cbc0';
  ctx.fillRect(0, 0, 512, 512);

  bctx.fillStyle = '#848484';
  bctx.fillRect(0, 0, 512, 512);

  // Subtle carved ashlar block joints
  for (let y = 0; y < 512; y += 128) {
    const offset = ((y / 128) % 2) * 128;
    for (let x = -128; x < 640; x += 256) {
      const tint = (rand() - 0.5) * 12;
      ctx.fillStyle = `rgb(${210 + tint}, ${202 + tint}, ${191 + tint})`;
      ctx.fillRect(x + offset + 2, y + 2, 252, 124);

      // Subtle inset relief carving border on marble blocks
      ctx.strokeStyle = 'rgba(130, 122, 110, 0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + offset + 16, y + 16, 224, 96);

      bctx.strokeStyle = '#5a5a5a';
      bctx.lineWidth = 3;
      bctx.strokeRect(x + offset + 16, y + 16, 224, 96);
    }
    bctx.fillStyle = '#4f4f4f';
    bctx.fillRect(0, y, 512, 3);
  }

  // Delicate mineral marble veins
  for (let i = 0; i < 42; i++) {
    ctx.strokeStyle = `rgba(148, 141, 132, ${0.08 + rand() * 0.12})`;
    ctx.lineWidth = 1 + rand() * 2.5;
    ctx.beginPath();
    let vx = rand() * 512;
    let vy = rand() * 512;
    ctx.moveTo(vx, vy);
    for (let s = 0; s < 5; s++) {
      vx += (rand() - 0.3) * 85;
      vy += (rand() - 0.5) * 55;
      ctx.lineTo(vx, vy);
    }
    ctx.stroke();
  }

  // Subtle weathered stone dust near lower edge
  const dust = ctx.createLinearGradient(0, 440, 0, 512);
  dust.addColorStop(0, 'rgba(90, 82, 74, 0)');
  dust.addColorStop(1, 'rgba(90, 82, 74, 0.18)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, 440, 512, 72);

  return {
    map: configureTex(c, 2, 1, true),
    bump: configureTex(bc, 2, 1, false),
  };
}

/**
 * 4. Imperial Golden Glazed Roof Tiles (琉璃金瓦)
 */
function buildGoldenTile(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rand = mulberry32(1736);

  ctx.fillStyle = '#c98e22';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, 512, 512);

  const cols = 16;
  const colW = 512 / cols;
  const rows = 12;
  const rowH = 512 / rows;

  for (let col = 0; col < cols; col++) {
    const x = col * colW;
    // Pan valley + glazed cylindrical tube tile highlight
    const tileGrad = ctx.createLinearGradient(x, 0, x + colW, 0);
    tileGrad.addColorStop(0, '#8d5d12');
    tileGrad.addColorStop(0.22, '#c88b20');
    tileGrad.addColorStop(0.5, '#eab642');
    tileGrad.addColorStop(0.78, '#c4861d');
    tileGrad.addColorStop(1, '#7c5010');
    ctx.fillStyle = tileGrad;
    ctx.fillRect(x, 0, colW, 512);

    const bGrad = ctx.createLinearGradient(x, 0, x + colW, 0);
    bGrad.addColorStop(0, '#383838');
    bGrad.addColorStop(0.25, '#a8a8a8');
    bGrad.addColorStop(0.5, '#f0f0f0');
    bGrad.addColorStop(0.75, '#a8a8a8');
    bGrad.addColorStop(1, '#383838');
    bctx.fillStyle = bGrad;
    bctx.fillRect(x, 0, colW, 512);

    // Individual tile course overlaps & subtle kiln glaze tone shifts
    for (let row = 0; row < rows; row++) {
      const y = row * rowH;
      const delta = (rand() - 0.5) * 18;
      ctx.fillStyle =
        delta > 0
          ? `rgba(255, 224, 130, ${(delta / 120).toFixed(3)})`
          : `rgba(85, 42, 8, ${(-delta / 110).toFixed(3)})`;
      ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

      ctx.fillStyle = 'rgba(65, 36, 8, 0.34)';
      ctx.fillRect(x, y, colW, 3);
      bctx.fillStyle = '#303030';
      bctx.fillRect(x, y, colW, 3);
    }
  }

  return {
    map: configureTex(c, 3, 2, true),
    bump: configureTex(bc, 3, 2, false),
  };
}

/**
 * 5. Carved Palace Lattice Doors & Windows (三交六椀菱花隔扇门)
 */
function buildLatticeDoors(): { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [ec, ectx] = makeCanvas(512, 512);

  // Warm interior mulberry paper glow (高丽纸)
  const paperGrad = ctx.createRadialGradient(256, 220, 30, 256, 256, 300);
  paperGrad.addColorStop(0, '#ffcb72');
  paperGrad.addColorStop(0.65, '#de933d');
  paperGrad.addColorStop(1, '#965421');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, 512, 512);

  const emGrad = ectx.createRadialGradient(256, 200, 24, 256, 240, 280);
  emGrad.addColorStop(0, '#ffb64d');
  emGrad.addColorStop(0.6, '#c77024');
  emGrad.addColorStop(1, '#4c220a');
  ectx.fillStyle = emGrad;
  ectx.fillRect(0, 0, 512, 512);

  // Solid wooden lower kickboard (裙板 / 绦环板)
  ctx.fillStyle = '#6c1b15';
  ctx.fillRect(0, 358, 512, 154);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 358, 512, 154);

  // Gilded carved medallion on lower wooden panels
  const drawPanel = (x: number, w: number) => {
    ctx.strokeStyle = '#cf9c3f';
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 12, 376, w - 24, 118);
    ctx.strokeStyle = '#47100c';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 22, 386, w - 44, 98);
  };
  for (let i = 0; i < 4; i++) {
    drawPanel(i * 128, 128);
  }

  // Draw crisp 三交六椀菱花 lattice mullions across the 4 door leaves (upper 358px)
  const drawLatticeOn = (target: CanvasRenderingContext2D, color: string) => {
    target.strokeStyle = color;
    target.fillStyle = color;

    // 4 door leaf stiles + rails
    for (let i = 0; i <= 4; i++) {
      target.fillRect(i * 128 - 7, 0, 14, 512);
    }
    target.fillRect(0, 0, 512, 18);
    target.fillRect(0, 346, 512, 18);
    target.fillRect(0, 74, 512, 10);

    // Intricate diamond & floral wooden lattice inside each leaf
    target.lineWidth = 4.2;
    for (let leaf = 0; leaf < 4; leaf++) {
      const lx = leaf * 128 + 10;
      const lw = 108;
      // Top transom bars
      for (let gx = lx + 18; gx < lx + lw; gx += 18) {
        target.beginPath();
        target.moveTo(gx, 18);
        target.lineTo(gx, 74);
        target.stroke();
      }
      // Hexagonal / diamond 菱花 grid
      const cell = 36;
      for (let gy = 84; gy < 346; gy += cell) {
        for (let gx = lx; gx < lx + lw; gx += cell) {
          const cx = gx + cell * 0.5;
          const cy = gy + cell * 0.5;
          target.beginPath();
          target.moveTo(cx, gy);
          target.lineTo(gx + cell, cy);
          target.lineTo(cx, gy + cell);
          target.lineTo(gx, cy);
          target.closePath();
          target.stroke();

          // Horizontal & vertical cross-spokes
          target.beginPath();
          target.moveTo(gx, cy);
          target.lineTo(gx + cell, cy);
          target.moveTo(cx, gy);
          target.lineTo(cx, gy + cell);
          target.stroke();

          // Central flower boss
          target.beginPath();
          target.arc(cx, cy, 4.5, 0, Math.PI * 2);
          target.fill();
        }
      }
    }
  };

  drawLatticeOn(ctx, '#792018');
  drawLatticeOn(ectx, '#000000');

  return {
    map: configureTex(c, 1, 1, true),
    emissive: configureTex(ec, 1, 1, true),
  };
}

/**
 * 6. Natural Nanmu / Cedar Joinery Timber (金丝楠木原木) for Nine-Beam Truss & Tenons
 */
function buildWoodTexture(
  baseHex: string,
  grainDark: string,
  grainLight: string,
  seed: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 240; i++) {
    const y = rand() * 512;
    ctx.strokeStyle = rand() > 0.4 ? grainDark : grainLight;
    ctx.lineWidth = 1 + rand() * 3.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    const wave = (rand() - 0.5) * 14;
    ctx.bezierCurveTo(170, y + wave, 340, y - wave, 512, y);
    ctx.stroke();
  }

  return configureTex(c, 2, 1, true);
}

/**
 * 7. Carved Openwork Gable Pediment (山花板)
 */
function buildGableCarving(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);

  ctx.fillStyle = '#153440';
  ctx.fillRect(0, 0, 512, 256);

  // Ornamental gold scrollwork on dark green-blue lacquered wood
  ctx.strokeStyle = '#dfae46';
  ctx.lineWidth = 5;
  for (let x = 48; x < 480; x += 64) {
    for (let y = 40; y < 224; y += 56) {
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, Math.PI * 1.65);
      ctx.stroke();
      ctx.strokeStyle = '#25705a';
      ctx.beginPath();
      ctx.arc(x + 16, y + 12, 11, 0.3, Math.PI * 1.9);
      ctx.stroke();
      ctx.strokeStyle = '#dfae46';
    }
  }
  ctx.strokeStyle = '#f0c45d';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 240);

  return configureTex(c, 1, 1, true);
}

/**
 * 8. Brushed Brass Museum Plinth Nameplate
 */
function buildNameplate(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 128);

  const grad = ctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, '#8d6c34');
  grad.addColorStop(0.25, '#c7a257');
  grad.addColorStop(0.5, '#dfb968');
  grad.addColorStop(0.75, '#c09a4f');
  grad.addColorStop(1, '#85642f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 128);

  // Fine horizontal brushed-metal hairline streaks
  ctx.fillStyle = 'rgba(255, 245, 215, 0.08)';
  for (let y = 0; y < 128; y += 3) {
    ctx.fillRect(0, y, 1024, 1);
  }

  ctx.strokeStyle = '#3b2810';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 1004, 108);

  ctx.fillStyle = '#281908';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 34px "PingFang SC", "Songti SC", "Hiragino Mincho ProN", serif';
  ctx.fillText('故 宫 角 楼  ·  九 梁 十 八 柱 七 十 二 条 脊', 512, 48);

  ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
  ctx.fillStyle = '#3c2710';
  ctx.fillText('FORBIDDEN CITY CORNER WATCHTOWER  ·  1:80 TIMBER MORTISE-AND-TENON MODEL', 512, 92);

  const tex = configureTex(c, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * 9. Soft Circular Bokeh Particle Sprite
 */
function buildParticleSprite(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  g.addColorStop(0.42, 'rgba(240, 246, 255, 0.55)');
  g.addColorStop(1, 'rgba(220, 234, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 10. Carved Granite Water-Cut Stone Footing (河岸条石)
 */
function buildStoneFoot(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const rand = mulberry32(991);
  ctx.fillStyle = '#5c6066';
  ctx.fillRect(0, 0, 512, 256);

  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    const off = (row % 2) * 64;
    for (let x = -64; x < 576; x += 128) {
      const v = Math.floor(84 + (rand() - 0.5) * 26);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(x + off + 3, y + 3, 122, 58);
    }
    ctx.fillStyle = '#33363b';
    ctx.fillRect(0, y, 512, 3);
  }
  return configureTex(c, 4, 1, true);
}

export function createProceduralTextures(): ProceduralTextureSet {
  const wall = buildCrimsonWall();
  const marble = buildWhiteMarble();
  const tile = buildGoldenTile();
  const lattice = buildLatticeDoors();

  return {
    hexiMap: buildHexiPainting(),
    crimsonWallMap: wall.map,
    crimsonWallBump: wall.bump,
    marbleMap: marble.map,
    marbleBump: marble.bump,
    goldenTileMap: tile.map,
    goldenTileBump: tile.bump,
    latticeMap: lattice.map,
    latticeEmissive: lattice.emissive,
    nanmuWoodMap: buildWoodTexture('#c28b4b', 'rgba(104, 62, 22, 0.25)', 'rgba(235, 192, 122, 0.2)', 409),
    walnutWoodMap: buildWoodTexture('#2b1e16', 'rgba(16, 9, 6, 0.45)', 'rgba(84, 56, 38, 0.22)', 809),
    gableCarvingMap: buildGableCarving(),
    nameplateMap: buildNameplate(),
    particleSprite: buildParticleSprite(),
    stoneFootMap: buildStoneFoot(),
  };
}
