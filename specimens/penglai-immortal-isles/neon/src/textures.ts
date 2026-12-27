import * as THREE from 'three';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

export interface TextureLibrary {
  cliff: PBRTextureSet;
  roofTiles: PBRTextureSet;
  whiteJade: PBRTextureSet;
  vermilionWood: PBRTextureSet;
  latticeWindow: { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture };
  bronzeChain: PBRTextureSet;
  baguaDisc: THREE.CanvasTexture;
  baguaOuterRing: THREE.CanvasTexture;
  mistPuff: THREE.CanvasTexture;
  petal: THREE.CanvasTexture;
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

function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.6): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const [out, outCtx] = makeCanvas(w, h);
  const dst = outCtx.createImageData(w, h);

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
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
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6;

      const idx = (y * w + x) * 4;
      dst.data[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      dst.data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      dst.data[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      dst.data[idx + 3] = 255;
    }
  }
  outCtx.putImageData(dst, 0, 0);
  return out;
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
  tex.anisotropy = 4;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Song-dynasty mineral blue-green (石青/石绿) karst cliff texture with axe-cut strata (斧劈皴)
 * Balanced mid-high luminance so multiplying with mineral vertex colors yields luminous painting relief!
 */
function createCliffTextures(): PBRTextureSet {
  const size = 512;
  const rand = mulberry32(41029);
  const [cColor, ctx] = makeCanvas(size, size);
  const [cHeight, hCtx] = makeCanvas(size, size);
  const [cRough, rCtx] = makeCanvas(size, size);

  // Luminous Song mineral blue-green & warm ochre limestone base
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#72c2a8');
  grad.addColorStop(0.28, '#58a69d');
  grad.addColorStop(0.58, '#4a8ca0');
  grad.addColorStop(0.85, '#3b6c7e');
  grad.addColorStop(1, '#5ea89b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);

  // Crisp vertical axe-cut chiseled cliff facets (斧劈皴)
  for (let i = 0; i < 480; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 4 + rand() * 22;
    const h = 42 + rand() * 145;
    const palette = [
      'rgba(96, 198, 168, 0.36)',  // bright malachite 石绿
      'rgba(66, 152, 178, 0.38)',  // luminous azurite 石青
      'rgba(186, 164, 122, 0.32)', // warm ochre limestone 赭石
      'rgba(32, 58, 72, 0.36)',    // crisp ink fissure 墨皴
      'rgba(136, 214, 188, 0.28)', // sunlit celadon edge highlight
    ];
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + h * 0.10);
    ctx.lineTo(x + w * 0.72, y + h);
    ctx.lineTo(x - w * 0.18, y + h * 0.88);
    ctx.closePath();
    ctx.fill();

    if (y + h > size) {
      ctx.save();
      ctx.translate(0, -size);
      ctx.fill();
      ctx.restore();
    }

    const hVal = Math.floor(65 + rand() * 155);
    hCtx.fillStyle = `rgba(${hVal},${hVal},${hVal},0.48)`;
    hCtx.fillRect(x, y, w * 0.85, h);
    if (y + h > size) hCtx.fillRect(x, y - size, w * 0.85, h);

    const rVal = Math.floor(170 + rand() * 68);
    rCtx.fillStyle = `rgba(${rVal},${rVal},${rVal},0.35)`;
    rCtx.fillRect(x, y, w, h);
  }

  // Horizontal sedimentary rock cracks & subtle ochre strata ledges
  for (let i = 0; i < 105; i++) {
    const y = rand() * size;
    const thickness = 1.5 + rand() * 4.0;
    ctx.strokeStyle = rand() > 0.38 ? 'rgba(28, 48, 60, 0.42)' : 'rgba(202, 178, 130, 0.34)';
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= size; x += 32) {
      ctx.lineTo(x, y + (rand() - 0.5) * 7);
    }
    ctx.stroke();

    hCtx.strokeStyle = 'rgba(25,25,25,0.55)';
    hCtx.lineWidth = thickness;
    hCtx.stroke();
  }

  const cNormal = heightToNormalCanvas(cHeight, 3.2);
  return {
    map: finalizeTexture(cColor, true, 3, 2),
    normalMap: finalizeTexture(cNormal, false, 3, 2),
    roughnessMap: finalizeTexture(cRough, false, 3, 2),
  };
}

/**
 * Celadon-jade & imperial-gold glazed palace roof tiles (青玉鎏金琉璃瓦)
 */
function createRoofTileTextures(): PBRTextureSet {
  const size = 512;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cHeight, hCtx] = makeCanvas(size, size);
  const [cRough, rCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#1e6e68';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#404040';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#585858';
  rCtx.fillRect(0, 0, size, size);

  const cols = 16;
  const rows = 12;
  const colW = size / cols;
  const rowH = size / rows;

  for (let c = 0; c < cols; c++) {
    const x = c * colW;
    // Curved glazed bamboo-flute tile gradient
    const g = ctx.createLinearGradient(x, 0, x + colW, 0);
    g.addColorStop(0.0, '#134947');
    g.addColorStop(0.24, '#2a8f84');
    g.addColorStop(0.50, '#4ac4b4');
    g.addColorStop(0.76, '#237871');
    g.addColorStop(1.0, '#113c3b');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, colW, size);

    // Height ridge for normal map
    const hg = hCtx.createLinearGradient(x, 0, x + colW, 0);
    hg.addColorStop(0.0, '#222222');
    hg.addColorStop(0.5, '#f0f0f0');
    hg.addColorStop(1.0, '#222222');
    hCtx.fillStyle = hg;
    hCtx.fillRect(x, 0, colW, size);

    // Glossy glaze crown, rougher mortar seam
    const rg = rCtx.createLinearGradient(x, 0, x + colW, 0);
    rg.addColorStop(0.0, '#a0a0a0');
    rg.addColorStop(0.5, '#303030');
    rg.addColorStop(1.0, '#a0a0a0');
    rCtx.fillStyle = rg;
    rCtx.fillRect(x, 0, colW, size);
  }

  // Horizontal overlapping tile courses
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    ctx.fillStyle = 'rgba(10, 32, 34, 0.45)';
    ctx.fillRect(0, y, size, 4);
    ctx.fillStyle = 'rgba(170, 240, 228, 0.22)';
    ctx.fillRect(0, y + 4, size, 2.5);

    hCtx.fillStyle = 'rgba(0,0,0,0.55)';
    hCtx.fillRect(0, y, size, 4);
  }

  // Imperial gold eave drip-tile band (鎏金瓦当) along bottom edge
  const trimY = size - rowH * 1.15;
  const goldGrad = ctx.createLinearGradient(0, trimY, 0, size);
  goldGrad.addColorStop(0, '#c8922c');
  goldGrad.addColorStop(0.45, '#f3cc68');
  goldGrad.addColorStop(0.85, '#d49d35');
  goldGrad.addColorStop(1, '#9a6b1a');
  ctx.fillStyle = goldGrad;
  ctx.fillRect(0, trimY, size, size - trimY);

  // Circular gold tile end-caps (瓦当)
  for (let c = 0; c < cols; c++) {
    const cx = (c + 0.5) * colW;
    const cy = size - rowH * 0.45;
    ctx.beginPath();
    ctx.arc(cx, cy, colW * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = '#fae08a';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#9b6a18';
    ctx.stroke();

    rCtx.fillStyle = '#282828';
    rCtx.beginPath();
    rCtx.arc(cx, cy, colW * 0.34, 0, Math.PI * 2);
    rCtx.fill();
  }

  const cNormal = heightToNormalCanvas(cHeight, 2.8);
  return {
    map: finalizeTexture(cColor, true, 2, 1),
    normalMap: finalizeTexture(cNormal, false, 2, 1),
    roughnessMap: finalizeTexture(cRough, false, 2, 1),
  };
}

/**
 * Carved white-jade marble with subtle auspicious cloud veins (汉白玉云纹)
 */
function createWhiteJadeTextures(): PBRTextureSet {
  const size = 512;
  const rand = mulberry32(99104);
  const [cColor, ctx] = makeCanvas(size, size);
  const [cHeight, hCtx] = makeCanvas(size, size);
  const [cRough, rCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#ece6d9';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#909090';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#707070';
  rCtx.fillRect(0, 0, size, size);

  // Warm-jade veining
  for (let i = 0; i < 60; i++) {
    ctx.strokeStyle = rand() > 0.45 ? 'rgba(182, 198, 190, 0.24)' : 'rgba(206, 194, 170, 0.25)';
    ctx.lineWidth = 1.5 + rand() * 5;
    ctx.beginPath();
    let x = rand() * size;
    let y = rand() * size;
    ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (rand() - 0.5) * 90;
      y += (rand() - 0.5) * 90;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Carved ashlar stone block joints
  const rows = 8;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;
  ctx.strokeStyle = 'rgba(130, 126, 114, 0.35)';
  ctx.lineWidth = 2;
  hCtx.strokeStyle = 'rgba(30, 30, 30, 0.7)';
  hCtx.lineWidth = 2.5;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
    hCtx.beginPath();
    hCtx.moveTo(0, y);
    hCtx.lineTo(size, y);
    hCtx.stroke();

    const offset = (r % 2) * (cw * 0.5);
    for (let c = 0; c <= cols; c++) {
      const x = (c * cw + offset) % size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + rh);
      ctx.stroke();
      hCtx.beginPath();
      hCtx.moveTo(x, y);
      hCtx.lineTo(x, y + rh);
      hCtx.stroke();
    }
  }

  // Subtle carved auspicious cloud medallion border
  ctx.strokeStyle = 'rgba(176, 168, 148, 0.28)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 8; i++) {
    const cx = (i + 0.5) * (size / 8);
    ctx.beginPath();
    ctx.arc(cx, size * 0.5, 16, 0, Math.PI * 2);
    ctx.stroke();
    hCtx.strokeStyle = 'rgba(220,220,220,0.45)';
    hCtx.beginPath();
    hCtx.arc(cx, size * 0.5, 16, 0, Math.PI * 2);
    hCtx.stroke();
  }

  const cNormal = heightToNormalCanvas(cHeight, 1.8);
  return {
    map: finalizeTexture(cColor, true, 2, 2),
    normalMap: finalizeTexture(cNormal, false, 2, 2),
    roughnessMap: finalizeTexture(cRough, false, 2, 2),
  };
}

/**
 * Vermilion lacquered palace timber (朱漆雕梁)
 */
function createVermilionWoodTextures(): PBRTextureSet {
  const size = 256;
  const rand = mulberry32(7731);
  const [cColor, ctx] = makeCanvas(size, size);
  const [cHeight, hCtx] = makeCanvas(size, size);
  const [cRough, rCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#8b241d';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#5c5c5c';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(164, 48, 34, 0.25)' : 'rgba(66, 16, 14, 0.30)';
    ctx.fillRect(x, 0, 1 + rand() * 3, size);
    const hv = Math.floor(110 + rand() * 40);
    hCtx.fillStyle = `rgba(${hv},${hv},${hv},0.4)`;
    hCtx.fillRect(x, 0, 1 + rand() * 2, size);
  }

  // Gold lacquer banding at top & bottom of pillars/beams
  ctx.fillStyle = '#dfa944';
  ctx.fillRect(0, 0, size, 10);
  ctx.fillRect(0, size - 10, size, 10);
  rCtx.fillStyle = '#2e2e2e';
  rCtx.fillRect(0, 0, size, 10);
  rCtx.fillRect(0, size - 10, size, 10);

  const cNormal = heightToNormalCanvas(cHeight, 1.4);
  return {
    map: finalizeTexture(cColor, true, 1, 1),
    normalMap: finalizeTexture(cNormal, false, 1, 1),
    roughnessMap: finalizeTexture(cRough, false, 1, 1),
  };
}

/**
 * Glowing warm amber classical lattice window (金格窗棂)
 */
function createLatticeWindowTextures(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const size = 256;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cEmis, eCtx] = makeCanvas(size, size);

  // Warm interior lantern paper glow
  const g = ctx.createRadialGradient(size * 0.5, size * 0.52, 12, size * 0.5, size * 0.5, size * 0.65);
  g.addColorStop(0, '#fff2c4');
  g.addColorStop(0.55, '#f6b858');
  g.addColorStop(1, '#a65c20');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  eCtx.fillStyle = g;
  eCtx.fillRect(0, 0, size, size);

  // Dark sandalwood classical lattice grid
  const drawLattice = (target: CanvasRenderingContext2D, stroke: string) => {
    target.strokeStyle = stroke;
    target.lineWidth = 8;
    target.strokeRect(4, 4, size - 8, size - 8);

    target.lineWidth = 4;
    const divs = 4;
    for (let i = 1; i < divs; i++) {
      const p = (i * size) / divs;
      target.beginPath();
      target.moveTo(p, 0);
      target.lineTo(p, size);
      target.moveTo(0, p);
      target.lineTo(size, p);
      target.stroke();
    }
    // Central octagonal diamond motif
    target.lineWidth = 5;
    target.beginPath();
    target.moveTo(size * 0.5, 22);
    target.lineTo(size - 22, size * 0.5);
    target.lineTo(size * 0.5, size - 22);
    target.lineTo(22, size * 0.5);
    target.closePath();
    target.stroke();
  };

  drawLattice(ctx, '#381511');
  drawLattice(eCtx, '#120806');

  return {
    map: finalizeTexture(cColor, true, 1, 1),
    emissiveMap: finalizeTexture(cEmis, true, 1, 1),
  };
}

/**
 * Forged ancient bronze / dark iron spirit chains (玄铁灵链)
 */
function createBronzeChainTextures(): PBRTextureSet {
  const size = 256;
  const rand = mulberry32(55201);
  const [cColor, ctx] = makeCanvas(size, size);
  const [cHeight, hCtx] = makeCanvas(size, size);
  const [cRough, rCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#383028';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#6c6c6c';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 2 + rand() * 10;
    ctx.fillStyle = rand() > 0.72 ? 'rgba(90, 148, 128, 0.22)' : 'rgba(138, 108, 66, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const hv = Math.floor(80 + rand() * 110);
    hCtx.fillStyle = `rgba(${hv},${hv},${hv},0.45)`;
    hCtx.beginPath();
    hCtx.arc(x, y, r, 0, Math.PI * 2);
    hCtx.fill();
  }

  const cNormal = heightToNormalCanvas(cHeight, 2.2);
  return {
    map: finalizeTexture(cColor, true, 2, 1),
    normalMap: finalizeTexture(cNormal, false, 2, 1),
    roughnessMap: finalizeTexture(cRough, false, 2, 1),
  };
}

/**
 * Crisp 1024x1024 gilded-jade Early Heaven Bagua & Celestial Rune Disc (悬空八卦剑轮)
 */
function createBaguaDiscTexture(): THREE.CanvasTexture {
  const size = 1024;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const [c, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  // Concentric luminous rings
  const ringSpecs = [
    { r: 470, w: 6, color: 'rgba(248, 212, 118, 0.95)' },
    { r: 452, w: 2.5, color: 'rgba(120, 236, 222, 0.85)' },
    { r: 392, w: 5, color: 'rgba(248, 212, 118, 0.92)' },
    { r: 300, w: 4, color: 'rgba(248, 212, 118, 0.86)' },
    { r: 282, w: 2, color: 'rgba(120, 236, 222, 0.75)' },
    { r: 196, w: 4, color: 'rgba(248, 212, 118, 0.90)' },
  ];

  for (const ring of ringSpecs) {
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.w;
    ctx.stroke();
  }

  // Subtle translucent golden-jade aura wash inside ring bands
  const bandGrad = ctx.createRadialGradient(cx, cy, 190, cx, cy, 475);
  bandGrad.addColorStop(0.0, 'rgba(92, 224, 210, 0.04)');
  bandGrad.addColorStop(0.45, 'rgba(242, 198, 96, 0.14)');
  bandGrad.addColorStop(0.75, 'rgba(92, 224, 210, 0.10)');
  bandGrad.addColorStop(1.0, 'rgba(242, 198, 96, 0.0)');
  ctx.fillStyle = bandGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 472, 0, Math.PI * 2);
  ctx.fill();

  // Octagonal geometric frame linking the 8 Bagua sectors
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = cx + Math.cos(a) * 392;
    const y = cy + Math.sin(a) * 392;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255, 226, 138, 0.85)';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Radial 8 sector dividers & fine 64-hexagram compass ticks
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const isMajor = i % 8 === 0;
    const r0 = isMajor ? 196 : 452;
    const r1 = isMajor ? 470 : 470;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.strokeStyle = isMajor ? 'rgba(250, 216, 120, 0.65)' : 'rgba(130, 240, 226, 0.62)';
    ctx.lineWidth = isMajor ? 2.5 : 1.6;
    ctx.stroke();
  }

  // Authentic Early Heaven Bagua Trigrams (先天八卦: 1 = Yang solid, 0 = Yin broken)
  const trigrams: Array<[number, number, number]> = [
    [1, 1, 1], // 乾 Qian (Top)
    [0, 1, 1], // 兑 Dui
    [1, 0, 1], // 离 Li
    [0, 0, 1], // 震 Zhen
    [0, 0, 0], // 坤 Kun (Bottom)
    [1, 0, 0], // 艮 Gen
    [0, 1, 0], // 坎 Kan
    [1, 1, 0], // 巽 Xun
  ];

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle + Math.PI / 2);

    const bars = trigrams[i];
    const barW = 94;
    const barH = 12;
    const gap = 16;
    for (let b = 0; b < 3; b++) {
      const y = -322 - b * 22;
      ctx.fillStyle = '#ffe596';
      ctx.shadowColor = 'rgba(255, 206, 94, 0.65)';
      ctx.shadowBlur = 8;
      if (bars[b] === 1) {
        ctx.fillRect(-barW * 0.5, y - barH * 0.5, barW, barH);
      } else {
        const segW = (barW - gap) * 0.5;
        ctx.fillRect(-barW * 0.5, y - barH * 0.5, segW, barH);
        ctx.fillRect(gap * 0.5, y - barH * 0.5, segW, barH);
      }
    }

    // Stylized geometric Daoist rune glyph in outer band (r = 422)
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(148, 248, 236, 0.92)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, -438);
    ctx.lineTo(0, -406);
    ctx.moveTo(-18, -428);
    ctx.lineTo(18, -428);
    ctx.moveTo(-12, -414);
    ctx.lineTo(12, -414);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -422, 14, 0, Math.PI * 2);
    ctx.stroke();

    // Inner lotus-sword petal pointing outward
    ctx.strokeStyle = 'rgba(255, 224, 134, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -196);
    ctx.quadraticCurveTo(22, -242, 0, -280);
    ctx.quadraticCurveTo(-22, -242, 0, -196);
    ctx.stroke();

    ctx.restore();
  }

  // Stylized Taiji-inspired celestial spiral center (subtle open lattice so pavilion gleams cleanly)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(255, 226, 138, 0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 128, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(128, 245, 232, 0.85)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, -64, 64, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.arc(0, 64, 64, -Math.PI * 0.5, Math.PI * 0.5, true);
  ctx.stroke();

  ctx.fillStyle = '#ffe89c';
  ctx.beginPath();
  ctx.arc(0, -64, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8ef8ec';
  ctx.beginPath();
  ctx.arc(0, 64, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Outer counter-rotating celestial rune halo texture
 */
function createBaguaOuterRingTexture(): THREE.CanvasTexture {
  const size = 1024;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const [c, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(116, 242, 228, 0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 488, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(248, 210, 114, 0.82)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 434, 0, Math.PI * 2);
  ctx.stroke();

  // 24 solar-term constellation glyphs & directional stars
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);

    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 224, 130, 0.95)' : 'rgba(130, 245, 232, 0.82)';
    ctx.lineWidth = i % 3 === 0 ? 3.2 : 2.2;
    // Diamond star / seal glyph
    ctx.beginPath();
    ctx.moveTo(0, -482);
    ctx.lineTo(10, -461);
    ctx.lineTo(0, -440);
    ctx.lineTo(-10, -461);
    ctx.closePath();
    ctx.stroke();

    if (i % 3 === 0) {
      ctx.fillStyle = 'rgba(255, 232, 152, 0.92)';
      ctx.beginPath();
      ctx.arc(0, -461, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft billowy mist / cloud puff sprite
 */
function createMistPuffTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const puffs = [
    { x: 0.5, y: 0.5, r: 0.44, a: 0.55 },
    { x: 0.36, y: 0.54, r: 0.30, a: 0.35 },
    { x: 0.64, y: 0.52, r: 0.32, a: 0.35 },
    { x: 0.48, y: 0.38, r: 0.28, a: 0.32 },
  ];

  for (const p of puffs) {
    const g = ctx.createRadialGradient(
      p.x * size,
      p.y * size,
      0,
      p.x * size,
      p.y * size,
      p.r * size
    );
    g.addColorStop(0, `rgba(255, 255, 255, ${p.a})`);
    g.addColorStop(0.5, `rgba(240, 252, 252, ${p.a * 0.48})`);
    g.addColorStop(1, 'rgba(240, 252, 252, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Delicate peach-blossom spirit petal texture
 */
function createPetalTexture(): THREE.CanvasTexture {
  const size = 64;
  const [c, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const g = ctx.createRadialGradient(32, 34, 2, 32, 32, 26);
  g.addColorStop(0, '#fff5f8');
  g.addColorStop(0.55, '#ffb5ca');
  g.addColorStop(1, '#f07ea4');

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(32, 56);
  ctx.bezierCurveTo(10, 44, 8, 18, 25, 10);
  ctx.quadraticCurveTo(32, 16, 39, 10);
  ctx.bezierCurveTo(56, 18, 54, 44, 32, 56);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createTextureLibrary(): TextureLibrary {
  return {
    cliff: createCliffTextures(),
    roofTiles: createRoofTileTextures(),
    whiteJade: createWhiteJadeTextures(),
    vermilionWood: createVermilionWoodTextures(),
    latticeWindow: createLatticeWindowTextures(),
    bronzeChain: createBronzeChainTextures(),
    baguaDisc: createBaguaDiscTexture(),
    baguaOuterRing: createBaguaOuterRingTexture(),
    mistPuff: createMistPuffTexture(),
    petal: createPetalTexture(),
  };
}
