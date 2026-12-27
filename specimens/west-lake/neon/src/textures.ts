import * as THREE from 'three';

export interface SongTextures {
  cedarWood: THREE.CanvasTexture;
  walnutWood: THREE.CanvasTexture;
  deckPlanks: THREE.CanvasTexture;
  celadonRoofTiles: THREE.CanvasTexture;
  celadonRoofBump: THREE.CanvasTexture;
  graniteAshlar: THREE.CanvasTexture;
  graniteBump: THREE.CanvasTexture;
  latticeWindow: THREE.CanvasTexture;
  wineBanner: THREE.CanvasTexture;
  bambooRoof: THREE.CanvasTexture;
  rosewoodPlinth: THREE.CanvasTexture;
  plinthPlaque: THREE.CanvasTexture;
  willowFrond: THREE.CanvasTexture;
  plumBlossom: THREE.CanvasTexture;
  lotusLeaf: THREE.CanvasTexture;
  soilStrata: THREE.CanvasTexture;
  sailCanvas: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createWoodTexture(
  baseHex: string,
  darkHex: string,
  lightHex: string,
  seed: number,
  plankLines = false
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = seededRand(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle horizontal/longitudinal grain bands
  for (let i = 0; i < 340; i++) {
    const y = rand() * 512;
    const h = 1 + rand() * 3.5;
    ctx.fillStyle = rand() > 0.45 ? darkHex : lightHex;
    ctx.globalAlpha = 0.08 + rand() * 0.14;
    ctx.beginPath();
    ctx.moveTo(0, y);
    const wave = (rand() - 0.5) * 6;
    ctx.bezierCurveTo(170, y + wave, 340, y - wave, 512, y);
    ctx.lineTo(512, y + h);
    ctx.lineTo(0, y + h);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle timber knots
  for (let k = 0; k < 5; k++) {
    const kx = 40 + rand() * 432;
    const ky = 40 + rand() * 432;
    const rx = 14 + rand() * 20;
    const ry = 4 + rand() * 6;
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = darkHex;
    ctx.lineWidth = 1.5;
    for (let r = 1; r <= 3; r++) {
      ctx.beginPath();
      ctx.ellipse(kx, ky, rx * (r * 0.35), ry * (r * 0.35), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  if (plankLines) {
    ctx.globalAlpha = 0.55;
    const rows = 10;
    const rowH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const y = Math.floor(r * rowH);
      ctx.fillStyle = '#24170e';
      ctx.fillRect(0, y, 512, 2);
      ctx.fillStyle = lightHex;
      ctx.globalAlpha = 0.18;
      ctx.fillRect(0, y + 2, 512, 1.5);
      ctx.globalAlpha = 0.55;
      // Staggered butt joints
      const jx = Math.floor(((r * 173 + 90) % 440) + 36);
      ctx.fillStyle = '#24170e';
      ctx.fillRect(jx, y, 2, rowH);
    }
  }

  ctx.globalAlpha = 1;
  return finalizeTex(c, 1, 1, true);
}

function createRoofTiles(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rand = seededRand(404);

  // Song celadon-slate ceramic glaze base
  ctx.fillStyle = '#4c595e';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#606060';
  bctx.fillRect(0, 0, 512, 512);

  const cols = 16;
  const colW = 512 / cols;
  const rows = 14;
  const rowH = 512 / rows;

  // Horizontal overlapping tile courses
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const grad = ctx.createLinearGradient(0, y, 0, y + rowH);
    grad.addColorStop(0, '#3a464b');
    grad.addColorStop(0.25, '#59676c');
    grad.addColorStop(0.85, '#4c5a5f');
    grad.addColorStop(1, '#2c3539');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 512, rowH);

    const bgrad = bctx.createLinearGradient(0, y, 0, y + rowH);
    bgrad.addColorStop(0, '#444444');
    bgrad.addColorStop(0.3, '#aaaaaa');
    bgrad.addColorStop(0.9, '#888888');
    bgrad.addColorStop(1, '#222222');
    bctx.fillStyle = bgrad;
    bctx.fillRect(0, y, 512, rowH);
  }

  // Vertical cylindrical ridges (筒瓦)
  for (let col = 0; col < cols; col++) {
    const x = col * colW;
    const rGrad = ctx.createLinearGradient(x, 0, x + colW, 0);
    rGrad.addColorStop(0.0, 'rgba(26,33,37,0.65)');
    rGrad.addColorStop(0.22, 'rgba(110,128,132,0.42)');
    rGrad.addColorStop(0.38, 'rgba(148,164,166,0.34)');
    rGrad.addColorStop(0.55, 'rgba(34,42,46,0.58)');
    rGrad.addColorStop(0.80, 'rgba(72,85,90,0.22)');
    rGrad.addColorStop(1.0, 'rgba(22,28,32,0.65)');
    ctx.fillStyle = rGrad;
    ctx.fillRect(x, 0, colW, 512);

    const brGrad = bctx.createLinearGradient(x, 0, x + colW, 0);
    brGrad.addColorStop(0.0, 'rgba(30,30,30,0.6)');
    brGrad.addColorStop(0.28, 'rgba(245,245,245,0.7)');
    brGrad.addColorStop(0.55, 'rgba(40,40,40,0.65)');
    brGrad.addColorStop(0.8, 'rgba(130,130,130,0.3)');
    brGrad.addColorStop(1.0, 'rgba(30,30,30,0.6)');
    bctx.fillStyle = brGrad;
    bctx.fillRect(x, 0, colW, 512);
  }

  // Subtle Song aged celadon patina & lichen speckles
  for (let i = 0; i < 420; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(122,140,130,0.12)' : 'rgba(28,35,38,0.14)';
    ctx.fillRect(x, y, 2 + rand() * 6, 2 + rand() * 5);
  }

  return {
    map: finalizeTex(c, 2, 2, true),
    bump: finalizeTex(bc, 2, 2, false),
  };
}

function createGraniteAshlar(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rand = seededRand(808);

  ctx.fillStyle = '#73746f';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const rowH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = 4;
    const offset = (r % 2) * (512 / cols / 2);
    for (let col = -1; col <= cols; col++) {
      const x = col * (512 / cols) + offset;
      const w = 512 / cols;
      const tone = 104 + Math.floor(rand() * 28);
      const warm = Math.floor(rand() * 8 - 2);
      ctx.fillStyle = `rgb(${tone + warm}, ${tone + 1}, ${tone - 3})`;
      ctx.fillRect(x + 2, y + 2, w - 4, rowH - 4);

      // Subtle bevel highlight
      ctx.fillStyle = 'rgba(218,220,210,0.18)';
      ctx.fillRect(x + 2, y + 2, w - 4, 3);
      ctx.fillStyle = 'rgba(34,36,34,0.32)';
      ctx.fillRect(x + 2, y + rowH - 5, w - 4, 3);

      // Mortar gap
      ctx.strokeStyle = '#40433e';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1.5, y + 1.5, w - 3, rowH - 3);

      // Bump block
      const bt = 140 + Math.floor(rand() * 50);
      bctx.fillStyle = `rgb(${bt},${bt},${bt})`;
      bctx.fillRect(x + 3, y + 3, w - 6, rowH - 6);
      bctx.strokeStyle = '#252525';
      bctx.lineWidth = 4;
      bctx.strokeRect(x + 1.5, y + 1.5, w - 3, rowH - 3);
    }
  }

  // Granite mineral grain + water moss near bottom
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(225,224,215,0.14)' : 'rgba(38,40,36,0.18)';
    ctx.fillRect(x, y, 2, 2);
  }
  const moss = ctx.createLinearGradient(0, 340, 0, 512);
  moss.addColorStop(0, 'rgba(42,60,48,0)');
  moss.addColorStop(1, 'rgba(35,54,44,0.45)');
  ctx.fillStyle = moss;
  ctx.fillRect(0, 340, 512, 172);

  return {
    map: finalizeTex(c, 2, 1, true),
    bump: finalizeTex(bc, 2, 1, false),
  };
}

function createLatticeWindow(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);

  // Warm oiled Xuan-paper glow gradient (rich candlelit center)
  const rad = ctx.createRadialGradient(128, 138, 18, 128, 128, 155);
  rad.addColorStop(0, '#ffe3a8');
  rad.addColorStop(0.55, '#e8a85c');
  rad.addColorStop(1, '#9c6230');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 256, 256);

  // Song ice-ray / geometric wooden lattice mullions (格子门)
  ctx.strokeStyle = '#3b2416';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 248);

  ctx.lineWidth = 4;
  for (let i = 1; i < 4; i++) {
    const p = i * 64;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
  }

  // Fine inner Song lattice subdivisions
  ctx.lineWidth = 2;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      const x = col * 64;
      const y = r * 64;
      ctx.strokeRect(x + 12, y + 12, 40, 40);
      ctx.beginPath();
      ctx.moveTo(x + 32, y);
      ctx.lineTo(x + 32, y + 12);
      ctx.moveTo(x + 32, y + 52);
      ctx.lineTo(x + 32, y + 64);
      ctx.stroke();
    }
  }

  return finalizeTex(c, 1, 1, true);
}

function createWineBanner(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  const rand = seededRand(911);

  // Indigo-dyed Song hemp cloth border & antique rice-paper center
  ctx.fillStyle = '#2d4456';
  ctx.fillRect(0, 0, 256, 512);

  ctx.fillStyle = '#e5dcc6';
  ctx.fillRect(20, 24, 216, 464);

  // Inner indigo frame
  ctx.strokeStyle = '#2d4456';
  ctx.lineWidth = 6;
  ctx.strokeRect(32, 36, 192, 440);

  // Subtle fabric weave
  ctx.fillStyle = 'rgba(65,55,40,0.06)';
  for (let y = 0; y < 512; y += 4) ctx.fillRect(0, y, 256, 1);
  for (let x = 0; x < 256; x += 4) ctx.fillRect(x, 0, 1, 512);

  // Song brush calligraphy "十千脚店"
  ctx.fillStyle = '#1f2830';
  ctx.font = 'bold 68px "Songti SC", "STSong", "PingFang SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = ['十', '千', '脚', '店'];
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, 128, 108 + idx * 94);
  });

  // Vermilion Song seal stamp at lower-left
  ctx.fillStyle = '#a43328';
  ctx.fillRect(48, 412, 40, 40);
  ctx.fillStyle = '#e5dcc6';
  ctx.font = 'bold 24px "Songti SC", serif';
  ctx.fillText('茶', 68, 434);

  // Weathering patina
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = 'rgba(70,60,45,0.06)';
    ctx.fillRect(rand() * 256, rand() * 512, 3 + rand() * 8, 2);
  }

  return finalizeTex(c, 1, 1, true);
}

function createBambooRoof(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = seededRand(515);

  ctx.fillStyle = '#9c7d50';
  ctx.fillRect(0, 0, 512, 512);

  // Woven bamboo cross-strips
  const step = 16;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const alt = ((x / step + y / step) % 2) === 0;
      const v = Math.floor(rand() * 18 - 9);
      ctx.fillStyle = alt
        ? `rgb(${164 + v}, ${134 + v}, ${88 + v})`
        : `rgb(${132 + v}, ${104 + v}, ${65 + v})`;
      ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
    }
  }

  // Dark arched structural bamboo ribs
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = 'rgba(48,34,18,0.65)';
    ctx.fillRect(x, 0, 8, 512);
    ctx.fillStyle = 'rgba(205,176,125,0.22)';
    ctx.fillRect(x + 8, 0, 3, 512);
  }

  return finalizeTex(c, 2, 1, true);
}

function createPlinthPlaque(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 200);

  // Brushed bronze-brass background
  const grad = ctx.createLinearGradient(0, 0, 1024, 200);
  grad.addColorStop(0, '#6e5838');
  grad.addColorStop(0.5, '#9d8254');
  grad.addColorStop(1, '#685234');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 200);

  // Fine horizontal brush lines
  for (let y = 0; y < 200; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,240,205,0.06)' : 'rgba(20,14,8,0.06)';
    ctx.fillRect(0, y, 1024, 1);
  }

  // Engraved recessed border
  ctx.strokeStyle = '#3c2d19';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 996, 172);
  ctx.strokeStyle = 'rgba(240,218,170,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 984, 160);

  // Engraved Song Museum Title
  ctx.fillStyle = '#241a0d';
  ctx.font = '600 50px "Songti SC", "STSong", "PingFang SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('汴京虹桥与西湖烟雨 · 宋式贯木拱桥', 512, 78);

  ctx.fillStyle = '#342715';
  ctx.font = '500 24px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
  ctx.fillText('SONG DYNASTY WOVEN-TIMBER RAINBOW BRIDGE  ·  1 : 100  ·  ZERO-NAIL INTERLOCKING ARCH', 512, 140);

  return finalizeTex(c, 1, 1, true);
}

function createWillowFrond(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  const rand = seededRand(777);
  ctx.clearRect(0, 0, 256, 512);

  // Draw 7 graceful drooping willow vines with delicate pointed lance leaves
  const vines = 7;
  for (let v = 0; v < vines; v++) {
    const startX = 48 + (v / (vines - 1)) * 160 + (rand() - 0.5) * 14;
    const sway = (rand() - 0.5) * 28;
    const len = 340 + rand() * 145;

    // Slender hanging stem
    ctx.strokeStyle = '#4e6945';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(startX, 10);
    ctx.quadraticCurveTo(startX + sway * 0.5, len * 0.55, startX + sway, len);
    ctx.stroke();

    // Alternating slender willow lance leaves along vine
    const leafCount = 19;
    for (let i = 1; i <= leafCount; i++) {
      const t = i / leafCount;
      const inv = 1 - t;
      const px = inv * inv * startX + 2 * inv * t * (startX + sway * 0.5) + t * t * (startX + sway);
      const py = 10 + t * (len - 10);
      const side = i % 2 === 0 ? 1 : -1;
      const angle = Math.PI * 0.5 + side * (0.28 + rand() * 0.28);
      const leafLen = 22 + (1 - Math.abs(t - 0.45)) * 16;
      const leafW = 3.8 + rand() * 1.8;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      // Song celadon-willow muted greens (restrained, never neon!)
      const gTone = 104 + Math.floor(rand() * 34);
      const rTone = 72 + Math.floor(rand() * 24);
      const bTone = 62 + Math.floor(rand() * 18);
      ctx.fillStyle = `rgb(${rTone}, ${gTone}, ${bTone})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(leafLen * 0.42, -leafW, leafLen, 0);
      ctx.quadraticCurveTo(leafLen * 0.42, leafW, 0, 0);
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPlumBlossom(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRand(319);
  ctx.clearRect(0, 0, 256, 256);

  // Delicate dark angular plum micro-twigs
  ctx.strokeStyle = '#3b2d26';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(128, 240);
  ctx.lineTo(122, 145);
  ctx.lineTo(68, 72);
  ctx.moveTo(122, 145);
  ctx.lineTo(186, 86);
  ctx.moveTo(122, 145);
  ctx.lineTo(126, 44);
  ctx.stroke();

  // Draw 11 five-petal pale Song plum blossoms (梅花)
  const spots: Array<[number, number, number]> = [
    [68, 72, 18], [94, 102, 15], [126, 44, 19], [156, 68, 16],
    [186, 86, 18], [160, 122, 15], [96, 142, 16], [134, 96, 17],
    [64, 124, 14], [192, 132, 14], [116, 178, 15],
  ];

  for (const [bx, by, rad] of spots) {
    const blush = rand() > 0.35;
    const baseFill = blush ? '#e7c0c4' : '#ece2da';
    const centerFill = '#c9888f';

    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + rand() * 0.25;
      const px = bx + Math.cos(a) * rad * 0.62;
      const py = by + Math.sin(a) * rad * 0.62;
      ctx.fillStyle = baseFill;
      ctx.beginPath();
      ctx.arc(px, py, rad * 0.44, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = centerFill;
    ctx.beginPath();
    ctx.arc(bx, by, rad * 0.24, 0, Math.PI * 2);
    ctx.fill();
    // Tiny warm ochre stamens
    ctx.fillStyle = '#d9b56c';
    ctx.beginPath();
    ctx.arc(bx + 2, by - 1, rad * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createLotusLeaf(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  const rad = ctx.createRadialGradient(128, 128, 8, 128, 128, 120);
  rad.addColorStop(0, '#728e64');
  rad.addColorStop(0.6, '#4c6d4d');
  rad.addColorStop(1, '#39553e');
  ctx.fillStyle = rad;

  // Wavy circular lotus pad with classic V-notch
  ctx.beginPath();
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const a = 0.14 + (i / steps) * (Math.PI * 2 - 0.28);
    const r = 112 + Math.sin(a * 9) * 5;
    const x = 128 + Math.cos(a) * r;
    const y = 128 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(128, 128);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  // Radial lotus leaf veins
  ctx.strokeStyle = 'rgba(155,180,132,0.45)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 16; i++) {
    const a = 0.22 + (i / 15) * (Math.PI * 2 - 0.44);
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSoilStrata(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const rand = seededRand(612);

  // Layered Song river embankment cutaway strata
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#625645');
  grad.addColorStop(0.32, '#51463a');
  grad.addColorStop(0.65, '#3e3933');
  grad.addColorStop(1.0, '#2c2927');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Horizontal sedimentary strata & embedded river cobbles
  for (let y = 12; y < 250; y += 16) {
    ctx.strokeStyle = 'rgba(28,24,20,0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + (rand() - 0.5) * 10, 340, y + (rand() - 0.5) * 10, 512, y);
    ctx.stroke();
  }

  for (let i = 0; i < 240; i++) {
    const x = rand() * 512;
    const y = rand() * 256;
    const rx = 2 + rand() * 6;
    const ry = 1.5 + rand() * 3.5;
    const v = 64 + Math.floor(rand() * 48);
    ctx.fillStyle = `rgba(${v + 6}, ${v + 2}, ${v - 4}, 0.55)`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTex(c, 2, 1, true);
}

function createSailCanvas(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#c8b896';
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal Song junk-sail bamboo batten seams
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = '#5a452c';
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = 'rgba(245,235,212,0.28)';
    ctx.fillRect(0, y + 4, 256, 2);
  }
  // Vertical panel stitches
  ctx.fillStyle = 'rgba(85,68,46,0.22)';
  for (let x = 32; x < 256; x += 64) {
    ctx.fillRect(x, 0, 2, 256);
  }
  return finalizeTex(c, 1, 1, true);
}

export function createSongTextures(): SongTextures {
  const roof = createRoofTiles();
  const granite = createGraniteAshlar();
  return {
    cedarWood: createWoodTexture('#b57945', '#744825', '#d49d6a', 101, false),
    walnutWood: createWoodTexture('#6b4429', '#3d2414', '#8e623f', 202, false),
    deckPlanks: createWoodTexture('#9d714a', '#5e3f26', '#bf946a', 303, true),
    celadonRoofTiles: roof.map,
    celadonRoofBump: roof.bump,
    graniteAshlar: granite.map,
    graniteBump: granite.bump,
    latticeWindow: createLatticeWindow(),
    wineBanner: createWineBanner(),
    bambooRoof: createBambooRoof(),
    rosewoodPlinth: createWoodTexture('#331d16', '#1c0e0a', '#4d2e23', 444, false),
    plinthPlaque: createPlinthPlaque(),
    willowFrond: createWillowFrond(),
    plumBlossom: createPlumBlossom(),
    lotusLeaf: createLotusLeaf(),
    soilStrata: createSoilStrata(),
    sailCanvas: createSailCanvas(),
  };
}
