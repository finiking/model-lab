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
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function toTexture(
  canvas: HTMLCanvasElement,
  opts?: { repeatX?: number; repeatY?: number; srgb?: boolean; clamp?: boolean }
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = opts?.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = opts?.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = opts?.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (opts?.repeatX || opts?.repeatY) {
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const CJK_SERIF = '"Songti SC", "STSong", "Noto Serif CJK SC", "SimSun", Georgia, serif';
const CJK_SANS = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';

export interface TextureLibrary {
  plasterColor: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  flagstoneColor: THREE.CanvasTexture;
  flagstoneBump: THREE.CanvasTexture;
  quayStoneColor: THREE.CanvasTexture;
  bridgeStoneColor: THREE.CanvasTexture;
  concreteColor: THREE.CanvasTexture;
  woodDarkColor: THREE.CanvasTexture;
  bambooCanopyColor: THREE.CanvasTexture;
  latticeWindowIce: THREE.CanvasTexture;
  latticeWindowGrid: THREE.CanvasTexture;
  latticeWindowMoon: THREE.CanvasTexture;
  teahousePlaque: THREE.CanvasTexture;
  teaPennant: THREE.CanvasTexture;
  noodleSign: THREE.CanvasTexture;
  noodleLantern: THREE.CanvasTexture;
  fuxingBody: THREE.CanvasTexture;
  metroSignMain: THREE.CanvasTexture;
  metroSignTransfer: THREE.CanvasTexture;
  metroWallTile: THREE.CanvasTexture;
  strataCutaway: THREE.CanvasTexture;
  willowFrond: THREE.CanvasTexture;
  peachBlossom: THREE.CanvasTexture;
  plinthPlaque: THREE.CanvasTexture;
  snowGrain: THREE.CanvasTexture;
  shieldSegmentColor: THREE.CanvasTexture;
}

export function createTextureLibrary(): TextureLibrary {
  return {
    plasterColor: createPlasterTexture(false),
    plasterBump: createPlasterTexture(true),
    flagstoneColor: createFlagstoneTexture(false),
    flagstoneBump: createFlagstoneTexture(true),
    quayStoneColor: createQuayStoneTexture(),
    bridgeStoneColor: createBridgeStoneTexture(),
    concreteColor: createConcreteTexture(),
    woodDarkColor: createDarkWoodTexture(),
    bambooCanopyColor: createBambooCanopyTexture(),
    latticeWindowIce: createLatticeWindowTexture('ice'),
    latticeWindowGrid: createLatticeWindowTexture('grid'),
    latticeWindowMoon: createLatticeWindowTexture('moon'),
    teahousePlaque: createPlaqueTexture('平江茶楼', '姑苏评弹 · 临水茗轩'),
    teaPennant: createPennantTexture(),
    noodleSign: createPlaqueTexture('姑苏苏式面馆', '头汤焖肉 · 枫镇大面'),
    noodleLantern: createNoodleLanternTexture(),
    fuxingBody: createFuxingBodyTexture(),
    metroSignMain: createMetroSignTexture('station'),
    metroSignTransfer: createMetroSignTexture('transfer'),
    metroWallTile: createMetroWallTileTexture(),
    strataCutaway: createStrataTexture(),
    willowFrond: createWillowFrondTexture(),
    peachBlossom: createPeachBlossomTexture(),
    plinthPlaque: createPlinthPlaqueTexture(),
    snowGrain: createSnowGrainTexture(),
    shieldSegmentColor: createShieldSegmentTexture(),
  };
}

function createPlasterTexture(bump: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(4011);

  if (bump) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6500; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const v = 112 + Math.floor(rand() * 34);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2 + rand() * 5, 1 + rand() * 3);
    }
    return toTexture(c, { srgb: false });
  }

  // Calibrated Suzhou lime-plaster (warm ivory-ash, restrained luminance to avoid bloom blow-out)
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
  baseGrad.addColorStop(0.0, '#c8c5bc'); // subtle eaves shadow near top
  baseGrad.addColorStop(0.12, '#dad6cc');
  baseGrad.addColorStop(0.76, '#d6d2c7');
  baseGrad.addColorStop(0.90, '#b5b4a9'); // rising damp transition
  baseGrad.addColorStop(1.0, '#7c8178');  // rain-damp mossy base weathering
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle mineral plaster mottling
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 4 + rand() * 20;
    const dark = rand() > 0.45;
    ctx.fillStyle = dark ? 'rgba(95, 98, 92, 0.032)' : 'rgba(240, 236, 226, 0.035)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vertical Suzhou rainwater drips from eaves (水渍)
  for (let i = 0; i < 62; i++) {
    const x = rand() * 512;
    const w = 2 + rand() * 8;
    const len = 70 + rand() * 240;
    const g = ctx.createLinearGradient(0, 0, 0, len);
    g.addColorStop(0, `rgba(68, 74, 70, ${0.14 + rand() * 0.14})`);
    g.addColorStop(0.65, `rgba(82, 87, 82, ${0.06 + rand() * 0.05})`);
    g.addColorStop(1, 'rgba(82, 87, 82, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, len);
  }

  // Damp moss patina along the very bottom edge
  for (let i = 0; i < 160; i++) {
    const x = rand() * 512;
    const h = 18 + rand() * 56;
    ctx.fillStyle = `rgba(54, 65, 56, ${0.08 + rand() * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(x, 512 - h * 0.35, 8 + rand() * 22, h * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return toTexture(c, { srgb: true });
}

function createFlagstoneTexture(bump: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(4022);
  ctx.fillStyle = bump ? '#2e2e2e' : '#323a3f';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * -42;
    while (x < 512) {
      const w = 74 + Math.floor(rand() * 58);
      const pad = 4;
      const sx = x + pad;
      const sy = r * rowH + pad;
      const sw = w - pad * 2;
      const sh = rowH - pad * 2;

      if (bump) {
        const b = 155 + Math.floor(rand() * 48);
        ctx.fillStyle = `rgb(${b},${b},${b})`;
      } else {
        const base = 74 + Math.floor(rand() * 26);
        const blueShift = 8 + Math.floor(rand() * 10);
        ctx.fillStyle = `rgb(${base - 4},${base + 2},${base + blueShift})`;
      }
      ctx.fillRect(sx, sy, sw, sh);

      // Subtle inner grain
      if (!bump) {
        ctx.fillStyle = 'rgba(255,255,255,0.035)';
        ctx.fillRect(sx + 2, sy + 2, sw - 4, 3);
        ctx.fillStyle = 'rgba(18,24,28,0.08)';
        ctx.fillRect(sx + 2, sy + sh - 4, sw - 4, 3);
      }
      x += w;
    }
  }

  if (!bump) {
    // Damp darkening streaks & fine wet grain
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = 'rgba(20, 29, 32, 0.08)';
      ctx.beginPath();
      ctx.ellipse(rand() * 512, rand() * 512, 16 + rand() * 40, 8 + rand() * 24, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return toTexture(c, { repeatX: 5, repeatY: 2, srgb: !bump });
}

function createQuayStoneTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const rand = mulberry32(4033);
  ctx.fillStyle = '#2d3336';
  ctx.fillRect(0, 0, 512, 256);

  const rows = 5;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * -36;
    while (x < 512) {
      const w = 68 + Math.floor(rand() * 54);
      const tone = 80 + Math.floor(rand() * 28) - r * 7;
      ctx.fillStyle = `rgb(${tone - 2},${tone + 2},${tone + 6})`;
      ctx.fillRect(x + 3, r * rowH + 3, w - 6, rowH - 6);
      x += w;
    }
  }
  // Canal waterline moss & damp tide band
  const moss = ctx.createLinearGradient(0, 150, 0, 256);
  moss.addColorStop(0, 'rgba(34, 52, 42, 0)');
  moss.addColorStop(0.55, 'rgba(32, 50, 40, 0.52)');
  moss.addColorStop(1, 'rgba(18, 30, 25, 0.85)');
  ctx.fillStyle = moss;
  ctx.fillRect(0, 150, 512, 106);

  return toTexture(c, { repeatX: 6, repeatY: 1, srgb: true });
}

function createBridgeStoneTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(4044);
  ctx.fillStyle = '#6f777c';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3200; i++) {
    const v = 90 + Math.floor(rand() * 52);
    ctx.fillStyle = `rgba(${v},${v + 4},${v + 7},0.22)`;
    ctx.fillRect(rand() * 512, rand() * 512, 3 + rand() * 14, 2 + rand() * 8);
  }
  // Subtle masonry joints
  ctx.strokeStyle = 'rgba(35, 42, 46, 0.42)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    const off = ((y / 64) % 2) * 48;
    for (let x = off; x < 512; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 64);
      ctx.stroke();
    }
  }
  return toTexture(c, { repeatX: 2, repeatY: 2, srgb: true });
}

function createConcreteTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const rand = mulberry32(4055);
  ctx.fillStyle = '#b4b8bc';
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 2400; i++) {
    const v = 160 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.16)`;
    ctx.fillRect(rand() * 512, rand() * 256, 3 + rand() * 10, 2 + rand() * 6);
  }
  // Precast panel seams & tie holes
  ctx.strokeStyle = 'rgba(85, 92, 98, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 128; x < 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(72, 78, 84, 0.35)';
  for (let x = 32; x < 512; x += 64) {
    for (const y of [48, 208]) {
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return toTexture(c, { repeatX: 4, repeatY: 1, srgb: true });
}

function createDarkWoodTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(4066);
  ctx.fillStyle = '#3d281d';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const tone = 44 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgba(${tone + 18},${tone + 2},${tone - 8},0.35)`;
    ctx.fillRect(0, y, 256, 2);
  }
  return toTexture(c, { srgb: true });
}

function createBambooCanopyTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(4077);
  ctx.fillStyle = '#262320';
  ctx.fillRect(0, 0, 256, 256);
  // Woven black-lacquered bamboo strips (乌篷)
  for (let y = 0; y < 256; y += 8) {
    for (let x = 0; x < 256; x += 16) {
      const shift = ((y / 8) % 2) * 8;
      const v = 36 + Math.floor(rand() * 20);
      ctx.fillStyle = `rgb(${v + 8},${v + 4},${v})`;
      ctx.fillRect((x + shift) % 256, y + 1, 14, 6);
    }
  }
  // Curved bamboo hoop ribs
  ctx.fillStyle = '#181513';
  for (let x = 24; x < 256; x += 48) {
    ctx.fillRect(x, 0, 6, 256);
  }
  return toTexture(c, { repeatX: 2, repeatY: 1, srgb: true });
}

function createLatticeWindowTexture(style: 'ice' | 'grid' | 'moon'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);

  // Warm mulberry paper glow (honey-amber gradient, restrained)
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 155);
  g.addColorStop(0.0, '#ffe4a8');
  g.addColorStop(0.55, '#f2b866');
  g.addColorStop(1.0, '#c27b35');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Outer carved wood frame
  ctx.strokeStyle = '#332015';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 238, 238);

  ctx.strokeStyle = '#3d2719';
  ctx.lineWidth = 6;

  if (style === 'grid') {
    // Classic Suzhou 回字纹 / 格栅花窗
    for (let i = 1; i <= 3; i++) {
      const pos = i * 64;
      ctx.beginPath();
      ctx.moveTo(pos, 14);
      ctx.lineTo(pos, 242);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(14, pos);
      ctx.lineTo(242, pos);
      ctx.stroke();
    }
    ctx.strokeRect(48, 48, 160, 160);
    ctx.strokeRect(86, 86, 84, 84);
  } else if (style === 'ice') {
    // Suzhou ice-ray lattice (冰裂纹花窗)
    const lines: Array<[number, number, number, number]> = [
      [14, 96, 112, 128],
      [112, 128, 242, 84],
      [112, 128, 86, 242],
      [112, 128, 178, 192],
      [178, 192, 242, 174],
      [178, 192, 156, 242],
      [82, 14, 112, 128],
      [176, 14, 158, 114],
      [14, 178, 96, 184],
    ];
    for (const [x1, y1, x2, y2] of lines) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.strokeRect(24, 24, 208, 208);
  } else {
    // Octagonal / Moon-gate Suzhou garden window
    ctx.fillStyle = '#322015';
    ctx.fillRect(0, 0, 256, 256);
    ctx.save();
    ctx.beginPath();
    ctx.arc(128, 128, 104, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#3d2719';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(128, 128, 102, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(128, 128, 56, 0, Math.PI * 2);
    ctx.stroke();
    for (let a = 0; a < 8; a++) {
      const ang = (a * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(ang) * 56, 128 + Math.sin(ang) * 56);
      ctx.lineTo(128 + Math.cos(ang) * 104, 128 + Math.sin(ang) * 104);
      ctx.stroke();
    }
    ctx.restore();
  }

  return toTexture(c, { clamp: true, srgb: true });
}

function createPlaqueTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 176);
  // Deep lacquered chestnut-ebony tablet
  ctx.fillStyle = '#1b1512';
  ctx.fillRect(0, 0, 512, 176);

  // Double antique gold carved frame
  ctx.strokeStyle = '#c8a35c';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 156);
  ctx.strokeStyle = 'rgba(200, 163, 92, 0.52)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 472, 136);

  // Vermilion scholar seal on right
  ctx.fillStyle = '#a82c26';
  ctx.fillRect(436, 44, 34, 34);
  ctx.fillStyle = '#f2dec0';
  ctx.font = `700 14px ${CJK_SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('姑苏', 453, 62);

  // Main gold calligraphy text
  ctx.fillStyle = '#ecd297';
  ctx.font = `700 64px ${CJK_SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 238, 78);

  // Subtle subtitle
  ctx.fillStyle = '#c5ad7d';
  ctx.font = `500 20px ${CJK_SERIF}`;
  ctx.fillText(subtitle, 238, 134);

  return toTexture(c, { clamp: true, srgb: true });
}

function createPennantTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(220, 480);
  // Traditional indigo-dyed cotton cloth (青布茶旗)
  const g = ctx.createLinearGradient(0, 0, 220, 480);
  g.addColorStop(0, '#243c52');
  g.addColorStop(1, '#1b2e40');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 220, 480);

  // Woven linen grain
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < 480; y += 4) ctx.fillRect(0, y, 220, 1);

  // Cream stitched inner border
  ctx.strokeStyle = '#dfd8c7';
  ctx.lineWidth = 5;
  ctx.strokeRect(18, 18, 184, 444);

  // Vertical calligraphy: 平江评弹
  ctx.fillStyle = '#ebe4d3';
  ctx.font = `700 66px ${CJK_SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = ['平', '江', '茶', '社'];
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, 110, 92 + idx * 84);
  });

  // Small red seal at bottom
  ctx.fillStyle = '#ab322b';
  ctx.fillRect(88, 396, 44, 44);
  ctx.fillStyle = '#f2e6cf';
  ctx.font = `700 18px ${CJK_SERIF}`;
  ctx.fillText('评弹', 110, 419);

  return toTexture(c, { clamp: true, srgb: true });
}

function createNoodleLanternTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 384);
  const g = ctx.createLinearGradient(0, 0, 0, 384);
  g.addColorStop(0, '#f3d49b');
  g.addColorStop(0.5, '#f8e3b8');
  g.addColorStop(1, '#ebb974');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 384);

  // Top & bottom vermilion silk rims
  ctx.fillStyle = '#9e2e27';
  ctx.fillRect(0, 0, 256, 26);
  ctx.fillRect(0, 358, 256, 26);

  // Delicate bamboo ribs
  ctx.strokeStyle = 'rgba(130, 82, 42, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 52; y < 350; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Ink calligraphy on front & back faces of cylindrical lantern
  ctx.fillStyle = '#251a14';
  ctx.font = `700 42px ${CJK_SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = ['苏', '式', '头', '汤', '面'];
  for (const cx of [64, 192]) {
    chars.forEach((ch, idx) => {
      ctx.fillText(ch, cx, 68 + idx * 60);
    });
  }

  return toTexture(c, { clamp: true, srgb: true });
}

function createFuxingBodyTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 256);
  // Iconic CR400AF metallic silver-white aluminum body
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0.0, '#d5dbe1');
  bg.addColorStop(0.24, '#e5eaef');
  bg.addColorStop(0.75, '#d8dee4');
  bg.addColorStop(1.0, '#9fa8b2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  // Continuous sleek smoked-black window fascia band
  ctx.fillStyle = '#1b222a';
  ctx.fillRect(0, 68, 1024, 58);

  // Recessed warm illuminated passenger cabin windows showing interior seat backs!
  for (let i = 0; i < 9; i++) {
    const wx = 54 + i * 102;
    const wg = ctx.createLinearGradient(0, 74, 0, 120);
    wg.addColorStop(0, '#f4cf8e');
    wg.addColorStop(0.55, '#e8b366');
    wg.addColorStop(1, '#9d6c37');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.roundRect(wx, 75, 72, 44, 6);
    ctx.fill();

    // Subtle interior passenger seat silhouettes inside window
    ctx.fillStyle = 'rgba(48, 36, 28, 0.45)';
    ctx.fillRect(wx + 12, 98, 14, 20);
    ctx.fillRect(wx + 34, 98, 14, 20);
    ctx.fillRect(wx + 54, 98, 12, 20);

    // Subtle top interior ceiling strip reflection
    ctx.fillStyle = 'rgba(255, 246, 224, 0.55)';
    ctx.fillRect(wx + 4, 78, 64, 5);
  }

  // Iconic sweeping Crimson-Red & Metallic-Gold "瑞龙智行" waist ribbon!
  ctx.fillStyle = '#b92424';
  ctx.fillRect(0, 140, 1024, 24);
  ctx.fillStyle = '#d8aa52';
  ctx.fillRect(0, 164, 1024, 7);
  ctx.fillStyle = '#8b1a1a';
  ctx.fillRect(0, 136, 1024, 4);

  // Flush sliding door outlines at both ends
  ctx.strokeStyle = 'rgba(65, 74, 84, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 44, 34, 178);
  ctx.strokeRect(980, 44, 34, 178);

  // Crisp CR400AF / 复兴号 livery marking
  ctx.fillStyle = '#9f2020';
  ctx.font = `700 18px ${CJK_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('复兴号  CR400AF', 512, 54);

  // Lower dark aerodynamic bogie skirt line
  ctx.fillStyle = '#4e5761';
  ctx.fillRect(0, 214, 1024, 42);

  return toTexture(c, { clamp: true, srgb: true });
}

function createMetroSignTexture(kind: 'station' | 'transfer'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(768, 160);
  // Suzhou celadon-slate museum architectural signboard (calibrated brightness, zero bloom!)
  ctx.fillStyle = '#1d2b2e';
  ctx.fillRect(0, 0, 768, 160);

  // Subtle Suzhou geometric corner border
  ctx.strokeStyle = '#6da397';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 752, 144);

  // Emerald Suzhou Rail Transit accent stripe
  ctx.fillStyle = '#1f9470';
  ctx.fillRect(10, 10, 18, 140);

  if (kind === 'station') {
    // Line pill
    ctx.fillStyle = '#1f9470';
    ctx.beginPath();
    ctx.roundRect(46, 36, 98, 88, 12);
    ctx.fill();
    ctx.fillStyle = '#ecf4f1';
    ctx.font = `700 32px ${CJK_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1 · 6', 95, 68);
    ctx.font = `500 16px ${CJK_SANS}`;
    ctx.fillText('苏州轨交', 95, 102);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#eef4f1';
    ctx.font = `700 54px ${CJK_SANS}`;
    ctx.fillText('平江路站', 174, 68);

    ctx.fillStyle = '#9ec3ba';
    ctx.font = `600 24px ${CJK_SANS}`;
    ctx.fillText('PINGJIANG RD.  ·  穿湖盾构站', 176, 118);
  } else {
    // Transfer wayfinding signboard
    ctx.fillStyle = '#247f63';
    ctx.beginPath();
    ctx.roundRect(44, 42, 76, 76, 38);
    ctx.fill();
    ctx.fillStyle = '#f0f7f4';
    ctx.font = `700 40px ${CJK_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('↑', 82, 80);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#eef4f1';
    ctx.font = `700 44px ${CJK_SANS}`;
    ctx.fillText('苏州轨交 · 换乘高架高铁', 146, 66);

    ctx.fillStyle = '#c9b382';
    ctx.font = `600 22px ${CJK_SANS}`;
    ctx.fillText('TRANSFER TO CR400AF HIGH-SPEED VIADUCT (+13m)', 148, 114);
  }

  return toTexture(c, { clamp: true, srgb: true });
}

function createMetroWallTileTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  // Pale Suzhou celadon-white ceramic tiles
  ctx.fillStyle = '#cdd6d2';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle ceramic tile grid
  ctx.strokeStyle = 'rgba(72, 88, 86, 0.22)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Dark walnut Suzhou geometric lattice panel accent motif (苏式窗框装饰)
  ctx.strokeStyle = '#3b2b20';
  ctx.lineWidth = 7;
  ctx.strokeRect(40, 72, 432, 368);
  ctx.lineWidth = 3;
  ctx.strokeRect(60, 92, 392, 328);

  // Corner fretwork (回纹)
  const corners: Array<[number, number]> = [
    [60, 92],
    [412, 92],
    [60, 380],
    [412, 380],
  ];
  for (const [cx, cy] of corners) {
    ctx.strokeRect(cx, cy, 40, 40);
    ctx.strokeRect(cx + 10, cy + 10, 20, 20);
  }

  // Emerald-jade horizontal dado stripe
  ctx.fillStyle = '#257c63';
  ctx.fillRect(0, 464, 512, 16);

  return toTexture(c, { repeatX: 4, repeatY: 1, srgb: true });
}

function createStrataTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(4088);

  // Layered Jiangnan silt / Taihu lake clay / groundwater seam / sandy clay
  const layers = [
    { y0: 0, y1: 92, c0: '#353c36', c1: '#2b312d' },   // dark canal riverbed silt (河床淤泥)
    { y0: 92, y1: 235, c0: '#49585c', c1: '#3e4c52' }, // Taihu blue-grey soft clay (太湖软黏土)
    { y0: 235, y1: 264, c0: '#31545c', c1: '#2a4a52' }, // groundwater seepage table (地下水位层)
    { y0: 264, y1: 400, c0: '#5e564a', c1: '#51493f' }, // dense Jiangnan silty clay (粉质黏土)
    { y0: 400, y1: 512, c0: '#403d3a', c1: '#343230' }, // deeper compacted gravel-clay bed
  ];

  for (const l of layers) {
    const g = ctx.createLinearGradient(0, l.y0, 0, l.y1);
    g.addColorStop(0, l.c0);
    g.addColorStop(1, l.c1);
    ctx.fillStyle = g;
    ctx.fillRect(0, l.y0, 512, l.y1 - l.y0);
  }

  // Wavy natural sedimentary strata striations
  for (let i = 0; i < 42; i++) {
    const baseY = 12 + rand() * 490;
    ctx.strokeStyle = `rgba(210, 205, 190, ${0.04 + rand() * 0.06})`;
    ctx.lineWidth = 1 + rand() * 2.5;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 32) {
      const y = baseY + Math.sin(x * 0.02 + i) * 5;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Subtle pebbles & mineral flecks
  for (let i = 0; i < 950; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 1 + rand() * 2.8;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(180,175,160,0.16)' : 'rgba(20,24,26,0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle shimmering groundwater table highlight line
  ctx.strokeStyle = 'rgba(130, 198, 206, 0.42)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= 512; x += 16) {
    const y = 248 + Math.sin(x * 0.03) * 3;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  return toTexture(c, { clamp: true, srgb: true });
}

function createShieldSegmentTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const rand = mulberry32(4099);
  ctx.fillStyle = '#9aa1a6';
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 1600; i++) {
    const v = 138 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.16)`;
    ctx.fillRect(rand() * 512, rand() * 256, 4, 4);
  }

  // Precast segment rings & bolted pockets (盾构管片)
  ctx.strokeStyle = '#3d454c';
  ctx.lineWidth = 4;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  // Bolt pockets
  ctx.fillStyle = '#333a40';
  for (let x = 16; x < 512; x += 128) {
    for (let y = 22; y < 256; y += 64) {
      ctx.fillRect(x, y, 12, 16);
      ctx.fillRect(x + 84, y, 12, 16);
    }
  }
  return toTexture(c, { repeatX: 2, repeatY: 2, srgb: true });
}

function createWillowFrondTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  const rand = mulberry32(4101);
  ctx.clearRect(0, 0, 256, 512);

  // 7 graceful, tapering cascading willow whip-strands (airy Suzhou "烟柳" silk-curtain silhouette!)
  const strands = 7;
  for (let s = 0; s < strands; s++) {
    const norm = s / (strands - 1); // 0..1
    const archBell = Math.sin(norm * Math.PI); // longer in center, shorter at sides -> organic teardrop curtain, ZERO blocky box edge!
    const baseX = 34 + norm * 188 + (rand() - 0.5) * 12;
    const len = 210 + archBell * 265 + rand() * 30;
    const curveAmp = (norm - 0.5) * 32 + (rand() - 0.5) * 18;

    ctx.strokeStyle = '#6f8e56';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(baseX, 6);
    for (let y = 6; y <= len; y += 16) {
      const t = y / len;
      const x = baseX + Math.sin(t * Math.PI * 0.95) * curveAmp;
      ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Delicate tapering lance-shaped willow leaves with luminous jade-olive tone
    for (let y = 18; y < len - 10; y += 15) {
      const t = y / len;
      const cx = baseX + Math.sin(t * Math.PI * 0.95) * curveAmp;
      for (const side of [-1, 1]) {
        if (rand() < 0.24) continue;
        const leafLen = (20 + rand() * 14) * (1.0 - t * 0.42);
        const leafW = 3.2 + rand() * 1.8;
        const angle = side * (0.36 + rand() * 0.30) + Math.PI * 0.5;
        ctx.save();
        ctx.translate(cx, y);
        ctx.rotate(angle);
        const r = 98 + Math.floor(rand() * 34) + Math.floor(t * 26);
        const g = 142 + Math.floor(rand() * 44) + Math.floor(t * 22);
        const b = 76 + Math.floor(rand() * 26);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(leafLen * 0.45, -leafW, leafLen, 0);
        ctx.quadraticCurveTo(leafLen * 0.45, leafW, 0, 0);
        ctx.fill();
        ctx.restore();
      }
    }
  }
  return toTexture(c, { clamp: true, srgb: true });
}

function createPeachBlossomTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(4111);
  ctx.clearRect(0, 0, 256, 256);

  // Delicate dark branching twigs
  ctx.strokeStyle = '#402c24';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 248);
  ctx.quadraticCurveTo(120, 150, 82, 54);
  ctx.moveTo(124, 178);
  ctx.quadraticCurveTo(164, 134, 210, 74);
  ctx.moveTo(116, 136);
  ctx.quadraticCurveTo(68, 120, 34, 88);
  ctx.stroke();

  // Small tender spring leaves
  for (let i = 0; i < 16; i++) {
    const x = 44 + rand() * 168;
    const y = 38 + rand() * 172;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.fillStyle = `rgb(${84 + Math.floor(rand() * 25)},${126 + Math.floor(rand() * 32)},${72 + Math.floor(rand() * 20)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 22 delicate 5-petal shell-pink peach blossoms (桃花)
  for (let i = 0; i < 24; i++) {
    const bx = 38 + rand() * 180;
    const by = 32 + rand() * 178;
    const radius = 9 + rand() * 7;
    const rot = rand() * Math.PI * 2;
    const pale = rand() > 0.4;
    for (let p = 0; p < 5; p++) {
      const a = rot + (p * Math.PI * 2) / 5;
      const px = bx + Math.cos(a) * radius * 0.65;
      const py = by + Math.sin(a) * radius * 0.65;
      ctx.fillStyle = pale ? '#f4c5cf' : '#e698aa';
      ctx.beginPath();
      ctx.arc(px, py, radius * 0.56, 0, Math.PI * 2);
      ctx.fill();
    }
    // Deep rose center & warm stamen dot
    ctx.fillStyle = '#c85a72';
    ctx.beginPath();
    ctx.arc(bx, by, radius * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2d688';
    ctx.beginPath();
    ctx.arc(bx, by, radius * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }

  return toTexture(c, { clamp: true, srgb: true });
}

function createPlinthPlaqueTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 128);
  const g = ctx.createLinearGradient(0, 0, 1024, 128);
  g.addColorStop(0, '#9e8452');
  g.addColorStop(0.5, '#cbb079');
  g.addColorStop(1, '#8c7244');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 128);

  // Subtle brushed metal lines
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < 128; y += 3) ctx.fillRect(0, y, 1024, 1);

  ctx.strokeStyle = '#3b2e19';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 1008, 112);

  ctx.fillStyle = '#1b1610';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 32px ${CJK_SERIF}`;
  ctx.fillText('复兴号穿江南 · 姑苏雨巷与穿湖地铁', 512, 48);

  ctx.font = `600 18px ${CJK_SANS}`;
  ctx.fillStyle = '#2d2418';
  ctx.fillText('JIANGNAN FUXING RAIL  //  1:150 ARCHITECTURAL CUTAWAY MODEL', 512, 92);

  return toTexture(c, { clamp: true, srgb: true });
}

function createSnowGrainTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(4123);
  ctx.fillStyle = '#cad2db';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3000; i++) {
    const v = 192 + Math.floor(rand() * 28);
    ctx.fillStyle = `rgba(${v},${v + 4},${v + 9},0.25)`;
    ctx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 4, 2 + rand() * 4);
  }
  return toTexture(c, { repeatX: 3, repeatY: 3, srgb: true });
}
