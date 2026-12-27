import * as THREE from 'three';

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
  tex.anisotropy = 8;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Blinking crimson warning lightbox: 不要回答！不要回答！不要回答！ */
export function createDoNotAnswerTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 256);

  // Deep crimson backlit acrylic background
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#3a0605');
  grad.addColorStop(0.5, '#6b0d09');
  grad.addColorStop(1, '#320504');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle scanline / diffuser grid
  ctx.strokeStyle = 'rgba(255, 80, 60, 0.14)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 256; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Border frame
  ctx.strokeStyle = '#ff4b3a';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, 1000, 232);
  ctx.strokeStyle = 'rgba(255, 190, 160, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, 980, 212);

  // Corner warning chevrons
  ctx.fillStyle = '#ff3b2f';
  for (const x of [36, 956]) {
    ctx.fillRect(x, 36, 32, 8);
    ctx.fillRect(x, 212, 32, 8);
  }

  // Top small classification header
  ctx.fillStyle = '#ffb59e';
  ctx.font = 'bold 22px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('▲ 紧急截获 · 1379 号监听员警告 · DO NOT ANSWER ▲', 512, 54);

  // Main iconic Three-Body warning text
  ctx.save();
  ctx.shadowColor = '#ff2a1a';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#fff0e8';
  ctx.font = '900 72px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  ctx.fillText('不要回答！不要回答！不要回答！', 512, 146);
  ctx.restore();

  // Bottom bar
  ctx.fillStyle = '#ff9884';
  ctx.font = 'bold 19px ui-monospace, Menlo, monospace';
  ctx.fillText('FREQ 12,000 MHz  //  ALPHA CENTAURI VECTOR  //  ALERT LEVEL 01', 512, 212);

  return finalizeTexture(c, true);
}

/** Huge wall-mounted Stellar Trajectory Plotting Board (太阳增益发射轨道图) */
export function createTrajectoryBoardTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);

  // Dark teal-slate backlit plotting glass
  ctx.fillStyle = '#071419';
  ctx.fillRect(0, 0, 1024, 512);

  // Fine coordinate grid
  ctx.strokeStyle = 'rgba(72, 190, 178, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 32; x < 1024; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 48);
    ctx.lineTo(x, 476);
    ctx.stroke();
  }
  for (let y = 48; y < 480; y += 32) {
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(1000, y);
    ctx.stroke();
  }

  // Outer technical border
  ctx.strokeStyle = '#3eb8a8';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 988, 476);

  // Header band
  ctx.fillStyle = 'rgba(20, 62, 68, 0.72)';
  ctx.fillRect(20, 20, 984, 42);
  ctx.fillStyle = '#f2c166';
  ctx.font = 'bold 24px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('红岸 I 型 · 太阳增益发射轨道图  [SOLAR GAIN TRAJECTORY]', 36, 42);
  ctx.fillStyle = '#7de6d6';
  ctx.font = 'bold 18px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.fillText('12,000 MHz // 25.0 MW', 986, 42);

  // Left polar radar plot around Earth
  const earthX = 210;
  const earthY = 290;
  for (const r of [42, 84, 126]) {
    ctx.strokeStyle = 'rgba(92, 224, 198, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(earthX, earthY, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Earth dot
  ctx.fillStyle = '#56c8ff';
  ctx.beginPath();
  ctx.arc(earthX, earthY, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d7f4ff';
  ctx.font = 'bold 17px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('地球 · 雷达峰', earthX, earthY + 34);

  // Sun solar-amplification lens center
  const sunX = 485;
  const sunY = 256;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 62);
  sunGrad.addColorStop(0, '#fff2b0');
  sunGrad.addColorStop(0.35, '#ff8e36');
  sunGrad.addColorStop(0.75, 'rgba(255, 76, 36, 0.35)');
  sunGrad.addColorStop(1, 'rgba(255, 76, 36, 0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 62, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffaa44';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 76, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#ffd182';
  ctx.font = 'bold 18px "PingFang SC", sans-serif';
  ctx.fillText('太阳对流层增益镜面', sunX, sunY + 98);

  // Beam path Earth -> Sun -> Centauri
  ctx.strokeStyle = '#ff5436';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(earthX + 12, earthY - 2);
  ctx.lineTo(sunX - 18, sunY);
  ctx.stroke();

  // Amplified expanding cone from Sun to Alpha Centauri
  const coneGrad = ctx.createLinearGradient(sunX, sunY, 930, 175);
  coneGrad.addColorStop(0, 'rgba(255, 96, 46, 0.65)');
  coneGrad.addColorStop(1, 'rgba(255, 168, 72, 0.08)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(sunX + 12, sunY - 6);
  ctx.lineTo(940, 118);
  ctx.lineTo(940, 260);
  ctx.lineTo(sunX + 12, sunY + 6);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ff8a42';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sunX + 12, sunY);
  ctx.lineTo(860, 186);
  ctx.stroke();

  // Alpha Centauri Three-Body chaotic orbit ellipses
  const cX = 845;
  const cY = 192;
  ctx.strokeStyle = 'rgba(130, 224, 255, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(cX, cY, 78, 34, -0.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cX, cY, 54, 62, 0.6, 0, Math.PI * 2);
  ctx.stroke();

  // Three stars
  for (const [sx, sy, col] of [
    [cX - 24, cY - 12, '#fff0c2'],
    [cX + 26, cY - 22, '#ffae70'],
    [cX + 8, cY + 26, '#92d8ff'],
  ] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(sx, sy, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#c8f2ff';
  ctx.font = 'bold 17px "PingFang SC", sans-serif';
  ctx.fillText('半人马座 α 三星系', cX, cY + 86);
  ctx.font = '14px ui-monospace, monospace';
  ctx.fillStyle = '#8ad3c8';
  ctx.fillText('DIST 4.22 LY // GAIN +10^8', cX, cY + 110);

  // Bottom waveform telemetry strip
  ctx.strokeStyle = '#4df0a0';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = 44; x <= 980; x += 6) {
    const t = (x - 44) / 936;
    const y = 442 + Math.sin(t * 58) * 14 * Math.sin(t * Math.PI) + Math.cos(t * 21) * 5;
    if (x === 44) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  return finalizeTexture(c, true);
}

/** Phosphor-green & amber CRT Oscilloscope screens */
export function createOscilloscopeTexture(variant: 'green' | 'amber' | 'spectrum'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 320);

  const bg = variant === 'amber' ? '#170d04' : '#05150c';
  const grid = variant === 'amber' ? 'rgba(255, 166, 66, 0.16)' : 'rgba(62, 238, 134, 0.16)';
  const trace = variant === 'amber' ? '#ffb347' : '#4dff9a';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 320);

  // Graticule grid
  ctx.strokeStyle = grid;
  ctx.lineWidth = 1;
  for (let x = 32; x < 512; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 20);
    ctx.lineTo(x, 300);
    ctx.stroke();
  }
  for (let y = 20; y < 320; y += 40) {
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(492, y);
    ctx.stroke();
  }

  ctx.strokeStyle = trace;
  ctx.lineWidth = 3.5;
  ctx.shadowColor = trace;
  ctx.shadowBlur = 10;

  if (variant === 'spectrum') {
    for (let i = 0; i < 24; i++) {
      const x = 36 + i * 18.5;
      const h = 36 + Math.abs(Math.sin(i * 0.72 + 0.4)) * 165 + (i === 12 ? 48 : 0);
      ctx.fillStyle = i === 12 ? '#ff6442' : trace;
      ctx.fillRect(x, 272 - h, 11, h);
    }
  } else {
    ctx.beginPath();
    for (let x = 24; x <= 488; x += 3) {
      const t = (x - 24) / 464;
      const amp = variant === 'amber' ? 68 : 74;
      const freq = variant === 'amber' ? 28 : 42;
      const mod = 0.55 + 0.45 * Math.sin(t * Math.PI * 3.0);
      const y = 165 + Math.sin(t * freq) * amp * mod + Math.cos(t * 11) * 14;
      if (x === 24) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  ctx.shadowBlur = 0;
  ctx.fillStyle = trace;
  ctx.font = 'bold 18px ui-monospace, Menlo, monospace';
  const label =
    variant === 'amber'
      ? 'CH-02 // 25MW KLYSTRON CARRIER'
      : variant === 'spectrum'
      ? 'CH-03 // 12,000 MHz SPECTRUM'
      : 'CH-01 // RED COAST WAVEFORM';
  ctx.fillText(label, 28, 38);

  return finalizeTexture(c, true);
}

/** 1970s Control Console Faceplate (gauges, indicator lights, dials) */
export function createControlPanelTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#2d3735';
  ctx.fillRect(0, 0, 512, 256);

  // Panel division seams
  ctx.strokeStyle = '#18201e';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, 500, 244);
  ctx.beginPath();
  ctx.moveTo(170, 6);
  ctx.lineTo(170, 250);
  ctx.moveTo(342, 6);
  ctx.lineTo(342, 250);
  ctx.stroke();

  // Analog VU / frequency gauges
  for (const gx of [88, 256, 424]) {
    ctx.fillStyle = '#ede3c6';
    ctx.fillRect(gx - 52, 26, 104, 58);
    ctx.strokeStyle = '#141816';
    ctx.lineWidth = 3;
    ctx.strokeRect(gx - 52, 26, 104, 58);

    // Gauge arc & needle
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(gx, 78, 36, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.strokeStyle = '#cc2c20';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(gx, 78);
    ctx.lineTo(gx + 16, 42);
    ctx.stroke();

    // Rotary Bakelite knobs
    for (const kx of [gx - 32, gx + 32]) {
      ctx.fillStyle = '#141716';
      ctx.beginPath();
      ctx.arc(kx, 146, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c8c0a8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(kx, 146);
      ctx.lineTo(kx + 8, 132);
      ctx.stroke();
    }

    // Indicator jewel lamps
    const colors = ['#ff4232', '#ffae38', '#46e284', '#ff4232'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      ctx.arc(gx - 42 + i * 28, 206, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeTexture(c, true);
}

/** Parabolic Dish Reflector Steel Surface (radial/annular ribs, mesh grid, 01 stencil) */
export function createDishSurfaceTexture(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(1024, 1024);
  const [bc, bctx] = makeCanvas(1024, 1024);

  const cx = 512;
  const cy = 512;

  // Base weathered galvanized steel radial gradient
  const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, 512);
  grad.addColorStop(0, '#6a727b');
  grad.addColorStop(0.55, '#86909a');
  grad.addColorStop(0.88, '#77818b');
  grad.addColorStop(1, '#58626b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 1024, 1024);

  // Fine perforated antenna mesh dots / hatch
  ctx.strokeStyle = 'rgba(30, 38, 46, 0.28)';
  ctx.lineWidth = 1;
  bctx.strokeStyle = '#5a5a5a';
  bctx.lineWidth = 1;
  for (let i = 0; i < 1024; i += 10) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();

    bctx.beginPath();
    bctx.moveTo(i, 0);
    bctx.lineTo(i, 1024);
    bctx.moveTo(0, i);
    bctx.lineTo(1024, i);
    bctx.stroke();
  }

  // Concentric structural panel rings
  for (const r of [110, 215, 325, 430, 495]) {
    ctx.strokeStyle = 'rgba(26, 32, 38, 0.72)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    bctx.strokeStyle = '#d0d0d0';
    bctx.lineWidth = 6;
    bctx.beginPath();
    bctx.arc(cx, cy, r, 0, Math.PI * 2);
    bctx.stroke();
  }

  // Radial steel ribs (24 spokes)
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.strokeStyle = 'rgba(28, 34, 42, 0.68)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 58, cy + Math.sin(a) * 58);
    ctx.lineTo(cx + Math.cos(a) * 505, cy + Math.sin(a) * 505);
    ctx.stroke();

    bctx.strokeStyle = '#d8d8d8';
    bctx.lineWidth = 5;
    bctx.beginPath();
    bctx.moveTo(cx + Math.cos(a) * 58, cy + Math.sin(a) * 58);
    bctx.lineTo(cx + Math.cos(a) * 505, cy + Math.sin(a) * 505);
    bctx.stroke();
  }

  // Painted 1970s weathered red & cream alignment calibration ring
  ctx.strokeStyle = 'rgba(176, 48, 38, 0.76)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, 458, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(220, 215, 200, 0.45)';
  ctx.lineWidth = 4;
  ctx.setLineDash([20, 14]);
  ctx.beginPath();
  ctx.arc(cx, cy, 270, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Painted industrial stencil "01" and "红岸" on the dish face
  ctx.fillStyle = 'rgba(182, 46, 36, 0.85)';
  ctx.font = '900 84px ui-monospace, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('01', cx, cy + 255);
  ctx.font = 'bold 46px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('红 岸', cx, cy - 255);

  // Subtle frost & weathering blotches
  for (let i = 0; i < 240; i++) {
    const rx = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const ry = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const x = Math.abs(rx) * 1024;
    const y = Math.abs(ry) * 1024;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(110, 74, 52, 0.12)' : 'rgba(215, 228, 240, 0.08)';
    ctx.beginPath();
    ctx.arc(x, y, 8 + (i % 18), 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: finalizeTexture(c, true),
    bumpMap: finalizeTexture(bc, false),
  };
}

/** Painted weathered concrete/steel pedestal marking: 红岸基地 · 01 号天线 / 绝密 · 雷达峰 */
export function createPedestalSignTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(768, 256);

  ctx.fillStyle = '#4e555a';
  ctx.fillRect(0, 0, 768, 256);

  // Weathering streaks
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(30, 34, 38, 0.14)' : 'rgba(185, 194, 200, 0.07)';
    ctx.fillRect((i * 19) % 768, 0, 8 + (i % 12), 256);
  }

  // Border stripe
  ctx.strokeStyle = '#b93b2e';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 740, 228);

  // Red star badge on left
  ctx.fillStyle = '#c43728';
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a1 = ((i * 72 - 90) * Math.PI) / 180;
    const a2 = (((i * 72 + 36) - 90) * Math.PI) / 180;
    const x1 = 92 + Math.cos(a1) * 42;
    const y1 = 128 + Math.sin(a1) * 42;
    const x2 = 92 + Math.cos(a2) * 17;
    const y2 = 128 + Math.sin(a2) * 17;
    if (i === 0) ctx.moveTo(x1, y1);
    else ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#e8dfd0';
  ctx.font = 'bold 52px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('红岸基地 · 01 号天线', 160, 102);

  ctx.fillStyle = '#d8664e';
  ctx.font = 'bold 34px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('绝密 · 雷达峰   TOP SECRET', 160, 174);

  return finalizeTexture(c, true);
}

/** Faded 1970s red slogan plaque: 探索宇宙奥秘 */
export function createSloganPlaqueTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(640, 192);

  const grad = ctx.createLinearGradient(0, 0, 640, 192);
  grad.addColorStop(0, '#8d241c');
  grad.addColorStop(0.5, '#a12b22');
  grad.addColorStop(1, '#781d17');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 192);

  // Weathered frost scratches
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = 'rgba(220, 214, 200, 0.08)';
    ctx.fillRect((i * 37) % 640, (i * 23) % 192, 18, 4);
  }

  ctx.strokeStyle = '#dfd1ad';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, 616, 168);

  ctx.fillStyle = '#f2e6c8';
  ctx.font = '900 74px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('探 索 宇 宙 奥 秘', 320, 102);

  return finalizeTexture(c, true);
}

/** Brushed brass museum plinth nameplate */
export function createPlinthBrassTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 160);

  const grad = ctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, '#2a241b');
  grad.addColorStop(0.18, '#5a4a31');
  grad.addColorStop(0.5, '#7c6742');
  grad.addColorStop(0.82, '#5a4a31');
  grad.addColorStop(1, '#2a241b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 160);

  // Fine brushed horizontal grain
  ctx.strokeStyle = 'rgba(255, 232, 180, 0.08)';
  for (let y = 0; y < 160; y += 2) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#d4b375';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, 1000, 136);

  ctx.fillStyle = '#f3dfa8';
  ctx.font = 'bold 42px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('红岸基地 · 雷达峰   RED COAST BASE  1:200', 512, 68);

  ctx.fillStyle = '#cbb079';
  ctx.font = 'bold 20px ui-monospace, Menlo, monospace';
  ctx.fillText('GREATER KHINGAN SUMMIT  //  STRONG-INTERACTION PROBE · DROPLET  //  1971—2205', 512, 118);

  return finalizeTexture(c, true);
}

/** Stratified Greater Khingan granite cliff texture */
export function createGraniteTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#3a414a';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Horizontal stratified rock veins
  for (let y = 0; y < 512; y += 6) {
    const shade = 48 + Math.floor(Math.sin(y * 0.09) * 14 + Math.cos(y * 0.27) * 9);
    ctx.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 12})`;
    ctx.fillRect(0, y, 512, 6);

    const bval = 110 + Math.floor(Math.sin(y * 0.13) * 45);
    bctx.fillStyle = `rgb(${bval}, ${bval}, ${bval})`;
    bctx.fillRect(0, y, 512, 6);
  }

  // Cracks and mineral speckles
  for (let i = 0; i < 900; i++) {
    const x = Math.abs((Math.sin(i * 19.19) * 14321.1) % 1) * 512;
    const y = Math.abs((Math.sin(i * 47.73) * 29871.3) % 1) * 512;
    const w = 2 + (i % 14);
    const h = 1 + (i % 4);
    const dark = i % 3 === 0;
    ctx.fillStyle = dark ? 'rgba(18, 22, 28, 0.36)' : 'rgba(148, 162, 178, 0.16)';
    ctx.fillRect(x, y, w, h);
    bctx.fillStyle = dark ? 'rgba(30, 30, 30, 0.5)' : 'rgba(220, 220, 220, 0.35)';
    bctx.fillRect(x, y, w, h);
  }

  return {
    map: finalizeTexture(c, true, 3, 2),
    bumpMap: finalizeTexture(bc, false, 3, 2),
  };
}

/** Cast reinforced concrete texture for bunker & radar pedestal */
export function createConcreteTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#5e656b';
  ctx.fillRect(0, 0, 512, 512);

  // Formwork panel seams
  ctx.strokeStyle = 'rgba(30, 35, 40, 0.38)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  for (let x = 0; x < 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Surface mottling
  for (let i = 0; i < 600; i++) {
    const x = Math.abs((Math.sin(i * 12.1) * 43210.7) % 1) * 512;
    const y = Math.abs((Math.sin(i * 91.7) * 19823.4) % 1) * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(28, 32, 36, 0.14)' : 'rgba(205, 212, 220, 0.1)';
    ctx.fillRect(x, y, 6 + (i % 10), 4 + (i % 8));
  }

  return finalizeTexture(c, true, 2, 2);
}
