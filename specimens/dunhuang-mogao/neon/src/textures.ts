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

function finalizeTexture(
  canvas: HTMLCanvasElement,
  srgb = true,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function drawApsara(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  angle: number,
  flip = false
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (flip) ctx.scale(-1, 1);
  ctx.scale(scale, scale);

  // Flowing mineral-malachite & cinnabar silk ribbons (飞天飘带)
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(72, 148, 120, 0.88)';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(-48, 8);
  ctx.bezierCurveTo(-22, -26, 18, -22, 54, -4);
  ctx.bezierCurveTo(72, 6, 86, -12, 98, -22);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(205, 86, 54, 0.85)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-40, 18);
  ctx.bezierCurveTo(-6, -8, 28, 22, 66, 8);
  ctx.bezierCurveTo(80, 2, 92, 16, 102, 4);
  ctx.stroke();

  // Golden sash highlight
  ctx.strokeStyle = 'rgba(236, 194, 106, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-34, 10);
  ctx.bezierCurveTo(-10, -18, 26, -8, 60, -2);
  ctx.stroke();

  // Graceful curved body & skirts
  ctx.fillStyle = '#c85a3a';
  ctx.beginPath();
  ctx.moveTo(-18, -2);
  ctx.quadraticCurveTo(6, -12, 34, 4);
  ctx.quadraticCurveTo(10, 14, -14, 10);
  ctx.closePath();
  ctx.fill();

  // Azurite waist sash
  ctx.fillStyle = '#2d5873';
  ctx.beginPath();
  ctx.ellipse(2, 2, 10, 5.5, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Warm ochre torso & arms
  ctx.fillStyle = '#e5be8a';
  ctx.beginPath();
  ctx.ellipse(-18, -4, 9, 5, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Head & halo
  ctx.strokeStyle = 'rgba(238, 198, 112, 0.9)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(-28, -9, 9.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ecc898';
  ctx.beginPath();
  ctx.arc(-28, -9, 5.4, 0, Math.PI * 2);
  ctx.fill();

  // High Tang chignon hairbun
  ctx.fillStyle = '#232024';
  ctx.beginPath();
  ctx.arc(-26, -15, 3.3, 0, Math.PI * 2);
  ctx.fill();

  // Outstretched hand holding lotus
  ctx.strokeStyle = '#e5be8a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-22, -3);
  ctx.quadraticCurveTo(-36, 2, -46, -6);
  ctx.stroke();

  ctx.fillStyle = '#e89578';
  ctx.beginPath();
  ctx.arc(-48, -8, 3.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPlasterPatina(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rand = mulberry32(seed);
  // Subtle mineral dust grain
  for (let i = 0; i < 3200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 0.6 + rand() * 1.9;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(42, 24, 14, 0.08)' : 'rgba(235, 206, 158, 0.06)';
    ctx.fillRect(x, y, r, r);
  }
  // Fine authentic mural craquelure lines
  ctx.strokeStyle = 'rgba(40, 24, 14, 0.14)';
  ctx.lineWidth = 0.9;
  for (let c = 0; c < 36; c++) {
    let cx = rand() * w;
    let cy = rand() * h;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 44;
      cy += (rand() - 0.5) * 44;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
}

export function createBackMuralTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 1024);

  // Mineral ochre-azurite earthen plaster base
  const bg = ctx.createLinearGradient(0, 0, 0, 1024);
  bg.addColorStop(0, '#2a4d63');
  bg.addColorStop(0.24, '#36586b');
  bg.addColorStop(0.52, '#7d5536');
  bg.addColorStop(1, '#5d3b24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 1024);

  // Decorative cinnabar & malachite side border strips
  ctx.fillStyle = '#8b3524';
  ctx.fillRect(0, 0, 42, 1024);
  ctx.fillRect(982, 0, 42, 1024);
  ctx.fillStyle = '#386f58';
  ctx.fillRect(42, 0, 14, 1024);
  ctx.fillRect(968, 0, 14, 1024);

  // Thousand-Buddha grid (千佛阵列) on left and right wings
  const colsLeft = [84, 144, 204, 264];
  const colsRight = [760, 820, 880, 940];
  const allCols = [...colsLeft, ...colsRight];
  for (let row = 0; row < 12; row++) {
    const cy = 195 + row * 66;
    for (let ci = 0; ci < allCols.length; ci++) {
      const cx = allCols[ci];
      const alt = (row + ci) % 3;
      // Halo arch
      ctx.fillStyle = alt === 0 ? 'rgba(45, 88, 115, 0.85)' : alt === 1 ? 'rgba(62, 122, 92, 0.82)' : 'rgba(176, 68, 44, 0.8)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 22, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(229, 186, 102, 0.72)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Tiny seated Buddha silhouette
      ctx.fillStyle = alt === 1 ? '#b8422e' : '#c9883b';
      ctx.beginPath();
      ctx.moveTo(cx - 13, cy + 16);
      ctx.quadraticCurveTo(cx, cy - 2, cx + 13, cy + 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e5bd84';
      ctx.beginPath();
      ctx.arc(cx, cy - 5, 6.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Grand central Lotus & Flame Mandorla (大佛火焰背光壁画)
  const mx = 512;
  const my = 520;
  const rings = [
    { rx: 280, ry: 375, fill: 'rgba(166, 56, 36, 0.78)', stroke: '#e2b75b' },
    { rx: 244, ry: 332, fill: 'rgba(45, 88, 115, 0.9)', stroke: '#d8a956' },
    { rx: 208, ry: 286, fill: 'rgba(59, 122, 87, 0.85)', stroke: '#e6bd6b' },
    { rx: 170, ry: 236, fill: 'rgba(182, 74, 42, 0.82)', stroke: '#f0ca78' },
    { rx: 132, ry: 184, fill: 'rgba(206, 146, 68, 0.42)', stroke: '#f4d38a' },
  ];
  for (const r of rings) {
    ctx.fillStyle = r.fill;
    ctx.beginPath();
    ctx.ellipse(mx, my, r.rx, r.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = r.stroke;
    ctx.lineWidth = 3.2;
    ctx.stroke();
  }

  // Radiating gold lotus petals & flame tongues around mandorla
  ctx.strokeStyle = 'rgba(240, 198, 110, 0.78)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const x1 = mx + Math.cos(a) * 206;
    const y1 = my + Math.sin(a) * 282;
    const x2 = mx + Math.cos(a) * 288;
    const y2 = my + Math.sin(a) * 384;
    const cx = mx + Math.cos(a + 0.08) * 255;
    const cy = my + Math.sin(a + 0.08) * 340;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
  }

  // Beaded pearl garland (联珠纹)
  ctx.fillStyle = '#f1cb7d';
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(mx + Math.cos(a) * 226, my + Math.sin(a) * 308, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Upper celestial frieze: Flying Apsaras & stylized Dunhuang clouds
  ctx.fillStyle = 'rgba(232, 186, 102, 0.22)';
  for (let i = 0; i < 9; i++) {
    const cx = 110 + i * 102;
    const cy = 92 + Math.sin(i * 1.1) * 18;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 48, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawApsara(ctx, 210, 118, 1.05, 0.14, false);
  drawApsara(ctx, 814, 118, 1.05, -0.14, true);
  drawApsara(ctx, 355, 78, 0.85, 0.22, false);
  drawApsara(ctx, 669, 78, 0.85, -0.22, true);

  // Top curtain valance (垂幔纹)
  for (let i = 0; i < 16; i++) {
    const x = i * 64;
    ctx.fillStyle = i % 2 === 0 ? '#a83c28' : '#2d5873';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 64, 0);
    ctx.lineTo(x + 32, 34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e3b864';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  drawPlasterPatina(ctx, 1024, 1024, 9601);
  return finalizeTexture(c, true, 1, 1);
}

export function createSideMuralTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 1024);

  const bg = ctx.createLinearGradient(0, 0, 0, 1024);
  bg.addColorStop(0, '#31566c');
  bg.addColorStop(0.32, '#8b633f');
  bg.addColorStop(0.75, '#764f31');
  bg.addColorStop(1, '#3b5e54');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 1024);

  // Architectural Pure Land Sutra panels (经变画楼阁)
  const panelXs = [190, 512, 834];
  for (const px of panelXs) {
    // Eaves & ridge roof in azurite & vermilion
    ctx.fillStyle = '#244559';
    ctx.beginPath();
    ctx.moveTo(px - 125, 290);
    ctx.quadraticCurveTo(px, 235, px + 125, 290);
    ctx.lineTo(px + 96, 305);
    ctx.lineTo(px - 96, 305);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e2b75b';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Vermilion pavilion columns
    ctx.fillStyle = '#a63b28';
    ctx.fillRect(px - 84, 305, 14, 185);
    ctx.fillRect(px + 70, 305, 14, 185);
    ctx.fillRect(px - 88, 305, 176, 16);

    // Preaching deity niche
    ctx.fillStyle = 'rgba(56, 108, 86, 0.78)';
    ctx.beginPath();
    ctx.ellipse(px, 405, 58, 76, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e7be6a';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#c45435';
    ctx.beginPath();
    ctx.moveTo(px - 36, 462);
    ctx.quadraticCurveTo(px, 395, px + 36, 462);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#eac28a';
    ctx.beginPath();
    ctx.arc(px, 384, 17, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mid-band procession & lotus pond (七宝莲池)
  ctx.fillStyle = '#2d5a68';
  ctx.fillRect(0, 550, 1024, 150);
  ctx.strokeStyle = '#d9ac59';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 554, 988, 142);

  for (let i = 0; i < 11; i++) {
    const lx = 72 + i * 88;
    const ly = 626 + (i % 2) * 16;
    ctx.fillStyle = '#407c62';
    ctx.beginPath();
    ctx.ellipse(lx, ly + 16, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i % 2 === 0 ? '#d86c4f' : '#e6b868';
    ctx.beginPath();
    ctx.ellipse(lx, ly, 16, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lower donor procession & decorative dado band
  ctx.fillStyle = '#6f3624';
  ctx.fillRect(0, 720, 1024, 240);
  for (let i = 0; i < 12; i++) {
    const x = 68 + i * 80;
    ctx.fillStyle = i % 2 === 0 ? '#b75a38' : '#356178';
    ctx.fillRect(x - 16, 785, 32, 130);
    ctx.fillStyle = '#e2bb86';
    ctx.beginPath();
    ctx.arc(x, 766, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232, 189, 108, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 24, 738, 48, 198);
  }

  // Upper Flying Apsaras
  drawApsara(ctx, 250, 124, 1.0, 0.1, false);
  drawApsara(ctx, 512, 95, 0.95, 0.0, false);
  drawApsara(ctx, 774, 124, 1.0, -0.1, true);

  drawPlasterPatina(ctx, 1024, 1024, 9602);
  return finalizeTexture(c, true, 1, 1);
}

export function createCaissonTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 1024);

  // Outer mineral azurite ground
  ctx.fillStyle = '#254a60';
  ctx.fillRect(0, 0, 1024, 1024);

  // Concentric Dunhuang stepped caisson frames (藻井边饰)
  const frames = [
    { inset: 22, color: '#9c3b27', stroke: '#e5bc69', lw: 5 },
    { inset: 78, color: '#346954', stroke: '#e6c072', lw: 4 },
    { inset: 146, color: '#2b536b', stroke: '#dfa852', lw: 4 },
    { inset: 240, color: '#8f3926', stroke: '#f1ca7a', lw: 5 },
    { inset: 298, color: '#244559', stroke: '#e7bd6b', lw: 3.5 },
  ];
  for (const f of frames) {
    ctx.fillStyle = f.color;
    ctx.fillRect(f.inset, f.inset, 1024 - f.inset * 2, 1024 - f.inset * 2);
    ctx.strokeStyle = f.stroke;
    ctx.lineWidth = f.lw;
    ctx.strokeRect(f.inset, f.inset, 1024 - f.inset * 2, 1024 - f.inset * 2);
  }

  // Outer geometric diamond fretwork (几何菱纹)
  ctx.strokeStyle = 'rgba(235, 194, 110, 0.72)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 16; i++) {
    const pos = 48 + i * 58;
    ctx.strokeRect(pos, 32, 34, 34);
    ctx.strokeRect(pos, 958, 34, 34);
    ctx.strokeRect(32, pos, 34, 34);
    ctx.strokeRect(958, pos, 34, 34);
  }

  // 4 Soaring Flying Apsaras along the 4 edges of the caisson
  drawApsara(ctx, 512, 192, 0.92, 0, false);
  drawApsara(ctx, 832, 512, 0.92, Math.PI * 0.5, false);
  drawApsara(ctx, 512, 832, 0.92, Math.PI, false);
  drawApsara(ctx, 192, 512, 0.92, -Math.PI * 0.5, false);

  // Corner lotus medallions
  const corners = [
    [192, 192],
    [832, 192],
    [832, 832],
    [192, 832],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#c25434';
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8be6c';
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  // Central blossoming 16-petal Dunhuang Lotus Mandala (井心大莲花)
  const cx = 512;
  const cy = 512;
  // Outer lotus petals
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#c34b2f' : '#3c7a5f';
    ctx.beginPath();
    ctx.moveTo(0, -50);
    ctx.quadraticCurveTo(32, -130, 0, -200);
    ctx.quadraticCurveTo(-32, -130, 0, -50);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#efd085';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  }

  // Inner golden-ochre lotus petals
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.14;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#2f617c' : '#d69744';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.quadraticCurveTo(22, -78, 0, -124);
    ctx.quadraticCurveTo(-22, -78, 0, -24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f5d88f';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Golden jewel heart
  ctx.fillStyle = '#e5b85c';
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9f3825';
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f7df9d';
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.fill();

  drawPlasterPatina(ctx, 1024, 1024, 9603);
  return finalizeTexture(c, true, 1, 1);
}

export function createSandstoneTextures(): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(1024, 1024);
  const [bc, bctx] = makeCanvas(1024, 1024);
  const rand = mulberry32(9604);

  const palette = [
    '#b8814d',
    '#a36c3e',
    '#c6925c',
    '#8e5934',
    '#b07544',
    '#9a633b',
    '#cc9b66',
    '#7c4c2c',
  ];

  // Layered sedimentary sandstone bands
  let y = 0;
  let bandIdx = 0;
  while (y < 1024) {
    const h = 14 + rand() * 34;
    const baseCol = palette[bandIdx % palette.length];
    ctx.fillStyle = baseCol;
    ctx.fillRect(0, y, 1024, h + 2);

    const gray = 95 + Math.floor(rand() * 95);
    bctx.fillStyle = `rgb(${gray},${gray},${gray})`;
    bctx.fillRect(0, y, 1024, h + 2);

    // Wavy strata erosion seams
    ctx.strokeStyle = 'rgba(60, 32, 16, 0.34)';
    ctx.lineWidth = 1.5 + rand() * 2.2;
    bctx.strokeStyle = 'rgb(42,42,42)';
    bctx.lineWidth = 2.4;
    ctx.beginPath();
    bctx.beginPath();
    for (let x = 0; x <= 1024; x += 32) {
      const wy = y + Math.sin(x * 0.014 + bandIdx * 0.9) * 5 + Math.cos(x * 0.032 + bandIdx) * 2.5;
      if (x === 0) {
        ctx.moveTo(x, wy);
        bctx.moveTo(x, wy);
      } else {
        ctx.lineTo(x, wy);
        bctx.lineTo(x, wy);
      }
    }
    ctx.stroke();
    bctx.stroke();

    y += h;
    bandIdx++;
  }

  // Conglomerate gravel pebbles & desert wind streaks
  for (let i = 0; i < 4200; i++) {
    const px = rand() * 1024;
    const py = rand() * 1024;
    const rw = 2 + rand() * 8;
    const rh = 1.2 + rand() * 3.5;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? 'rgba(230, 188, 134, 0.14)' : 'rgba(54, 30, 16, 0.18)';
    ctx.fillRect(px, py, rw, rh);
    bctx.fillStyle = bright ? 'rgba(220,220,220,0.22)' : 'rgba(35,35,35,0.22)';
    bctx.fillRect(px, py, rw, rh);
  }

  return {
    color: finalizeTexture(c, true, 2, 2),
    bump: finalizeTexture(bc, false, 2, 2),
  };
}

export function createCutawayStrataTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(9605);
  const strata = ['#7d4e2d', '#9c663d', '#b8824f', '#6b4024', '#a87143', '#8c5733'];

  let y = 0;
  let i = 0;
  while (y < 512) {
    const h = 12 + rand() * 24;
    ctx.fillStyle = strata[i % strata.length];
    ctx.fillRect(0, y, 512, h + 1);
    ctx.fillStyle = 'rgba(32, 18, 10, 0.28)';
    ctx.fillRect(0, y, 512, 2);
    y += h;
    i++;
  }

  // Subtle architectural section diagonal drafting lines
  ctx.strokeStyle = 'rgba(235, 198, 136, 0.11)';
  ctx.lineWidth = 1;
  for (let d = -512; d < 1024; d += 18) {
    ctx.beginPath();
    ctx.moveTo(d, 0);
    ctx.lineTo(d + 512, 512);
    ctx.stroke();
  }

  return finalizeTexture(c, true, 1, 2);
}

export function createPaintedBeamTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  // Vermilion timber base
  ctx.fillStyle = '#8b2b1d';
  ctx.fillRect(0, 0, 512, 128);

  // Dunhuang Qing-Lv painted architrave panels (青绿彩画)
  ctx.fillStyle = '#26536b';
  ctx.fillRect(16, 18, 480, 92);
  ctx.fillStyle = '#367058';
  ctx.fillRect(28, 30, 456, 68);

  ctx.strokeStyle = '#e5bc69';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 18, 480, 92);
  ctx.strokeRect(32, 34, 448, 60);

  // Lotus scroll motifs
  for (let i = 0; i < 6; i++) {
    const cx = 74 + i * 73;
    ctx.fillStyle = '#c84b31';
    ctx.beginPath();
    ctx.arc(cx, 64, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f2cc7c';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f2cc7c';
    ctx.beginPath();
    ctx.arc(cx, 64, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(c, true, 1, 1);
}

export function createLatticeWindowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);

  // Warm backlit oiled-paper core
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 150);
  grad.addColorStop(0, '#ffe3a3');
  grad.addColorStop(0.6, '#ebb15c');
  grad.addColorStop(1, '#b87633');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Vermilion wooden lattice mullions (直棂花窗)
  ctx.fillStyle = '#732116';
  const border = 14;
  ctx.fillRect(0, 0, 256, border);
  ctx.fillRect(0, 256 - border, 256, border);
  ctx.fillRect(0, 0, border, 256);
  ctx.fillRect(256 - border, 0, border, 256);

  // Horizontal & vertical lattice ribs
  for (let i = 1; i <= 5; i++) {
    const x = (256 / 6) * i;
    ctx.fillRect(x - 3.5, 0, 7, 256);
  }
  for (let j = 1; j <= 3; j++) {
    const y = (256 / 4) * j;
    ctx.fillRect(0, y - 4, 256, 8);
  }

  // Ornamental inner diamond frame
  ctx.strokeStyle = '#732116';
  ctx.lineWidth = 6;
  ctx.strokeRect(42, 42, 172, 172);

  return finalizeTexture(c, true, 1, 1);
}

export function createPlaqueTexture(
  text: string,
  subtitle?: string,
  bgColor = '#1c2b3a',
  borderColor = '#e2b75b',
  textColor = '#f5d283'
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, 468, 116);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = subtitle ? '600 42px "Songti SC", "STSong", serif' : '700 68px "Songti SC", "STSong", serif';
  ctx.fillText(text, 256, subtitle ? 68 : 84);

  if (subtitle) {
    ctx.font = '500 20px ui-monospace, Menlo, monospace';
    ctx.fillStyle = 'rgba(235, 198, 128, 0.85)';
    ctx.fillText(subtitle, 256, 114);
  }

  return finalizeTexture(c, true, 1, 1);
}

export function createPoplarLeafTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  const rand = mulberry32(9607);

  // Delicate dark-brown branching twigs
  ctx.strokeStyle = '#4a301e';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 242);
  ctx.quadraticCurveTo(124, 152, 128, 44);
  ctx.stroke();

  const branches = [
    [126, 190, 58, 146],
    [128, 174, 196, 134],
    [127, 132, 64, 86],
    [128, 118, 194, 78],
    [128, 78, 92, 42],
    [128, 76, 168, 40],
  ];
  ctx.lineWidth = 2.1;
  for (const [x1, y1, x2, y2] of branches) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Golden desert poplar leaves (金秋胡杨金叶) - luminous sunlit yellow-gold spade/ovate leaves
  const leafColors = ['#ffd954', '#f4c038', '#ffe678', '#e5ab2c', '#f8cf4a'];
  const leafPositions: [number, number, number, number][] = [
    [128, 38, 0, 24],
    [94, 46, -0.55, 22],
    [164, 46, 0.55, 22],
    [66, 84, -0.85, 23],
    [102, 82, -0.35, 21],
    [154, 82, 0.35, 21],
    [192, 78, 0.85, 23],
    [54, 138, -1.0, 24],
    [88, 124, -0.5, 22],
    [128, 112, 0.1, 22],
    [168, 122, 0.55, 22],
    [200, 132, 1.0, 24],
    [76, 172, -0.8, 21],
    [110, 162, -0.3, 20],
    [148, 160, 0.35, 20],
    [182, 168, 0.85, 21],
    [96, 200, -0.6, 19],
    [160, 198, 0.6, 19],
  ];

  for (let i = 0; i < leafPositions.length; i++) {
    const [lx, ly, ang, sz] = leafPositions[i];
    ctx.save();
    ctx.translate(lx + (rand() - 0.5) * 6, ly + (rand() - 0.5) * 6);
    ctx.rotate(ang + (rand() - 0.5) * 0.25);

    ctx.fillStyle = leafColors[i % leafColors.length];
    ctx.beginPath();
    ctx.moveTo(0, sz * 0.5);
    ctx.bezierCurveTo(-sz * 0.72, sz * 0.18, -sz * 0.52, -sz * 0.65, 0, -sz * 0.85);
    ctx.bezierCurveTo(sz * 0.52, -sz * 0.65, sz * 0.72, sz * 0.18, 0, sz * 0.5);
    ctx.closePath();
    ctx.fill();

    // Subtle sunlit leaf vein
    ctx.strokeStyle = 'rgba(130, 74, 18, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, sz * 0.42);
    ctx.lineTo(0, -sz * 0.62);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createSandRippleTextures(): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rand = mulberry32(9608);

  ctx.fillStyle = '#cf9e64';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Wind-rippled Mingsha sand dunes
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin((y / 512) * Math.PI * 24) * 0.5 + 0.5;
    const r = Math.floor(194 + wave * 28);
    const g = Math.floor(144 + wave * 26);
    const b = Math.floor(88 + wave * 20);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, 512, 2);

    const v = Math.floor(85 + wave * 110);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(0, y, 512, 2);
  }

  for (let i = 0; i < 2400; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(250, 224, 178, 0.14)' : 'rgba(116, 74, 38, 0.14)';
    ctx.fillRect(x, y, 2, 2);
  }

  return {
    color: finalizeTexture(c, true, 4, 4),
    bump: finalizeTexture(bc, false, 4, 4),
  };
}

export function createWalnutTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(9609);
  ctx.fillStyle = '#2d1e15';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 3) {
    const shade = Math.sin(y * 0.08) * 10 + (rand() - 0.5) * 12;
    const r = Math.max(20, Math.min(72, Math.floor(46 + shade)));
    const g = Math.max(12, Math.min(50, Math.floor(30 + shade * 0.7)));
    const b = Math.max(8, Math.min(36, Math.floor(21 + shade * 0.5)));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, 512, 3);
  }
  return finalizeTexture(c, true, 2, 1);
}
