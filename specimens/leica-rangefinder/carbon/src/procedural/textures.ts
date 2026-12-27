import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

/**
 * Circular front lens bezel engraving:
 * "LEITZ WETZLAR · SUMMILUX-M 1:1.4/50mm · MULTI-COATED · E46 · № 2849102"
 */
export function createLensFrontBezelTexture(): THREE.CanvasTexture {
  const size = 1024;
  const [canvas, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#101216';
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric lathe turning micro-grooves
  for (let r = 240; r < 505; r += 3) {
    ctx.strokeStyle = r % 6 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crisp inner & outer silver-anodized Hairline Rings
  ctx.strokeStyle = 'rgba(230, 234, 242, 0.35)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 486, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(212, 175, 55, 0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 372, 0, Math.PI * 2);
  ctx.stroke();

  const drawArcText = (
    text: string,
    radius: number,
    startAngle: number,
    charSpacingRad: number,
    color: string,
    font: string
  ) => {
    ctx.save();
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < text.length; i++) {
      const a = startAngle + i * charSpacingRad;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText(text[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
  };

  drawArcText(
    'OPTIK WETZLAR  ·  SUMMILUX-M  1:1.4 / 50 mm',
    430,
    -Math.PI * 0.88,
    0.041,
    '#eef1f6',
    '600 28px "Helvetica Neue", Arial, sans-serif'
  );

  drawArcText(
    '7-LAYER  MULTI-COATED  ·  E46  ·  NR. 2849102',
    430,
    Math.PI * 0.14,
    0.039,
    '#e8b954',
    '600 25px "Helvetica Neue", Arial, sans-serif'
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Cylindrical wrap texture for the Aperture Ring (f/1.4 .. f/16)
 */
export function createApertureRingTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(2048, 256);
  ctx.fillStyle = '#15181e';
  ctx.fillRect(0, 0, 2048, 256);

  // Fine brushed metal grain
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, y, 2048, 1);
  }

  // Knurled grip band along front half
  for (let x = 0; x < 2048; x += 8) {
    ctx.fillStyle = x % 16 === 0 ? '#272c35' : '#0b0d11';
    ctx.fillRect(x, 18, 4, 86);
  }

  // Engraved f-stops centered around front top (+Y / +Z wrap)
  const stops = ['1.4', '2', '2.8', '4', '5.6', '8', '11', '16'];
  ctx.font = '700 40px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const startX = 640;
  const stepX = 108;
  stops.forEach((s, idx) => {
    const x = startX + idx * stepX;
    ctx.fillStyle = idx === 0 ? '#f4b63f' : '#f0f3f8';
    ctx.fillText(s, x, 178);
    ctx.fillStyle = idx === 0 ? '#f4b63f' : '#cfd5df';
    ctx.fillRect(x - 2, 214, 4, 24);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Cylindrical wrap texture for the Distance & Depth-of-Field Focusing Ring
 */
export function createFocusRingTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(2048, 320);
  ctx.fillStyle = '#dde1e7'; // Satin silver-chrome DOF ring + black focus scale
  ctx.fillRect(0, 0, 2048, 320);

  // Upper band anodized black for distance numbers
  ctx.fillStyle = '#14171d';
  ctx.fillRect(0, 0, 2048, 195);

  // Knurling ribs on black band
  for (let x = 0; x < 2048; x += 10) {
    ctx.fillStyle = x % 20 === 0 ? '#282d37' : '#0a0c10';
    ctx.fillRect(x, 12, 5, 68);
  }

  // Distance markings (meters in warm Leitz amber, feet in white)
  const distances = ['0.7', '0.8', '1', '1.2', '1.5', '2', '3', '5', '10', '∞'];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  distances.forEach((d, idx) => {
    const x = 520 + idx * 106;
    ctx.font = d === '∞' ? '700 44px Georgia, serif' : '700 34px "Helvetica Neue", Arial, sans-serif';
    ctx.fillStyle = '#f2ad36';
    ctx.fillText(d, x, 126);

    ctx.fillStyle = '#e8ecf2';
    ctx.fillRect(x - 1.5, 162, 3, 24);
  });

  // Depth-of-field symmetrical index lines + central red triangular index on silver band
  ctx.fillStyle = '#d62828';
  ctx.beginPath();
  ctx.moveTo(1024, 204);
  ctx.lineTo(1013, 232);
  ctx.lineTo(1035, 232);
  ctx.closePath();
  ctx.fill();

  const dofPairs = [4, 8, 11, 16];
  ctx.font = '700 26px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#1c2026';
  dofPairs.forEach((f, idx) => {
    const dx = 48 + idx * 46;
    ctx.fillRect(1024 - dx - 1.5, 202, 3, 26);
    ctx.fillRect(1024 + dx - 1.5, 202, 3, 26);
    ctx.fillText(String(f), 1024 - dx, 256);
    ctx.fillText(String(f), 1024 + dx, 256);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Top Shutter Speed Dial engraved face ("1000 500 250 125 60 30 15 8 4 2")
 */
export function createShutterDialTexture(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#15181f';
  ctx.fillRect(0, 0, size, size);

  // Brushed circular metallic center cap
  const grad = ctx.createRadialGradient(cx - 24, cy - 24, 8, cx, cy, 110);
  grad.addColorStop(0, '#444b57');
  grad.addColorStop(1, '#1c2028');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 102, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 236, 0, Math.PI * 2);
  ctx.stroke();

  const labels = ['1000', '500', '250', '125', '60', '30', '15', '8', '4', '2'];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  labels.forEach((lbl, i) => {
    const a = (i / labels.length) * Math.PI * 2 - Math.PI / 2;
    const rText = 174;
    const rTickIn = 212;
    const rTickOut = 232;

    ctx.strokeStyle = lbl === '60' ? '#ff5436' : '#eef2f7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rTickIn, cy + Math.sin(a) * rTickIn);
    ctx.lineTo(cx + Math.cos(a) * rTickOut, cy + Math.sin(a) * rTickOut);
    ctx.stroke();

    ctx.save();
    ctx.translate(cx + Math.cos(a) * rText, cy + Math.sin(a) * rText);
    ctx.rotate(a + Math.PI / 2);
    ctx.font = '700 28px "Helvetica Neue", Arial, sans-serif';
    ctx.fillStyle = lbl === '60' ? '#ff5c39' : lbl === '1000' ? '#f5b642' : '#f2f5fa';
    ctx.fillText(lbl, 0, 0);
    ctx.restore();
  });

  // Center ASA/ISO reminder dial graphic
  ctx.font = '700 21px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#cfd6e2';
  ctx.fillText('ASA', cx, cy - 16);
  ctx.fillStyle = '#f5b642';
  ctx.font = '700 26px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('400', cx, cy + 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Rotating Frame Counter Disc (00 .. 36)
 */
export function createFrameCounterTexture(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#181b22';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 232, 0, Math.PI * 2);
  ctx.stroke();

  const total = 38;
  for (let i = 0; i < total; i++) {
    const a = (i / total) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 184, cy + Math.sin(a) * 184);
    ctx.rotate(a + Math.PI / 2);
    if (i % 2 === 0) {
      ctx.font = '700 24px "Helvetica Neue", Arial, sans-serif';
      ctx.fillStyle = i === 0 || i === 36 ? '#ff5938' : '#f3e5ab';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(i === 0 ? 'S' : String(i), 0, 0);
    } else {
      ctx.fillStyle = '#a9b2c0';
      ctx.fillRect(-1.5, -8, 3, 16);
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Perforated 35mm Film Strip color map + real cutout alphaMap (2 frames per tile, 8 perforations/frame).
 */
export function createFilmStripTextures(): {
  map: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const [cColor, ctxC] = makeCanvas(w, h);
  const [cAlpha, ctxA] = makeCanvas(w, h);

  // Base warm amber-plum triacetate celluloid film color
  const baseGrad = ctxC.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, '#3e2112');
  baseGrad.addColorStop(0.18, '#542e19');
  baseGrad.addColorStop(0.5, '#482615');
  baseGrad.addColorStop(0.82, '#542e19');
  baseGrad.addColorStop(1, '#3e2112');
  ctxC.fillStyle = baseGrad;
  ctxC.fillRect(0, 0, w, h);

  // Solid white in alphaMap means opaque celluloid; black means punched perforation hole
  ctxA.fillStyle = '#ffffff';
  ctxA.fillRect(0, 0, w, h);

  // 2 frames across 1024px => 512px per frame, 8 perforations per frame => 64px pitch!
  const perfsTotal = 16;
  const perfStep = w / perfsTotal; // 64px
  const perfW = 30;
  const perfH = 42;

  const drawRoundedPerf = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    const r = 6;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + perfW - r, y);
    ctx.quadraticCurveTo(x + perfW, y, x + perfW, y + r);
    ctx.lineTo(x + perfW, y + perfH - r);
    ctx.quadraticCurveTo(x + perfW, y + perfH, x + perfW - r, y + perfH);
    ctx.lineTo(x + r, y + perfH);
    ctx.quadraticCurveTo(x, y + perfH, x, y + perfH - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
  };

  ctxA.fillStyle = '#000000';
  ctxC.strokeStyle = 'rgba(255, 205, 140, 0.25)';
  ctxC.lineWidth = 2;

  for (let i = 0; i < perfsTotal; i++) {
    const px = i * perfStep + (perfStep - perfW) * 0.5;
    // Top and bottom Kodak BH perforation tracks
    drawRoundedPerf(ctxA, px, 22);
    drawRoundedPerf(ctxA, px, h - 22 - perfH);

    // Subtle edge highlight around each perforation on color map
    ctxC.strokeRect(px - 1, 21, perfW + 2, perfH + 2);
    ctxC.strokeRect(px - 1, h - 23 - perfH, perfW + 2, perfH + 2);
  }

  // Two 24x36mm negative emulsion frames inside the strip
  for (let f = 0; f < 2; f++) {
    const fx = f * 512 + 22;
    const fy = 88;
    const fw = 468;
    const fh = h - 176;

    // Darker silver-halide emulsion rectangle
    const emGrad = ctxC.createLinearGradient(fx, fy, fx + fw, fy + fh);
    emGrad.addColorStop(0, '#2a1812');
    emGrad.addColorStop(0.5, '#342019');
    emGrad.addColorStop(1, '#24140f');
    ctxC.fillStyle = emGrad;
    ctxC.fillRect(fx, fy, fw, fh);

    // Subtle architectural/mountain negative silhouette in silver halide
    ctxC.fillStyle = 'rgba(195, 155, 118, 0.14)';
    ctxC.beginPath();
    ctxC.moveTo(fx + 20, fy + fh - 24);
    ctxC.lineTo(fx + 140, fy + 95);
    ctxC.lineTo(fx + 250, fy + 185);
    ctxC.lineTo(fx + 355, fy + 75);
    ctxC.lineTo(fx + fw - 20, fy + fh - 24);
    ctxC.closePath();
    ctxC.fill();

    // Classic negative sun/moon disc
    ctxC.fillStyle = 'rgba(220, 178, 130, 0.18)';
    ctxC.beginPath();
    ctxC.arc(fx + 108 + f * 90, fy + 82, 26, 0, Math.PI * 2);
    ctxC.fill();

    ctxC.strokeStyle = 'rgba(245, 182, 84, 0.28)';
    ctxC.lineWidth = 2;
    ctxC.strokeRect(fx, fy, fw, fh);

    // Rebate edge markings
    ctxC.fillStyle = '#e6a23c';
    ctxC.font = '700 16px "Helvetica Neue", Arial, sans-serif';
    ctxC.fillText('KODAK 400TX  SAFETY FILM', fx + 18, 80);
    ctxC.fillText(`► ${14 + f}`, fx + 350, 80);
    ctxC.fillText(`${14 + f}A`, fx + 210, h - 70);
  }

  const map = new THREE.CanvasTexture(cColor);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(1.45, 1);
  map.anisotropy = 8;

  const alphaMap = new THREE.CanvasTexture(cAlpha);
  alphaMap.wrapS = THREE.RepeatWrapping;
  alphaMap.wrapT = THREE.ClampToEdgeWrapping;
  alphaMap.repeat.set(1.45, 1);
  alphaMap.anisotropy = 8;

  return { map, alphaMap };
}

/**
 * Classic vintage gold-amber & black 35mm Film Cassette canister label
 */
export function createFilmCassetteTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 512);

  // Iconic vintage golden-yellow metal cartridge paint
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#e09f24');
  bg.addColorStop(0.5, '#f2b632');
  bg.addColorStop(1, '#c98818');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Black graphic bands
  ctx.fillStyle = '#141519';
  ctx.fillRect(0, 0, 1024, 68);
  ctx.fillRect(0, 444, 1024, 68);
  ctx.fillRect(80, 130, 460, 250);

  // DX barcode silver/black metallic squares on right side (authentic 35mm CAS code!)
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 6; c++) {
      const isSilver = (r + c * 2) % 3 !== 0;
      ctx.fillStyle = isSilver ? '#d8dde6' : '#16181d';
      ctx.fillRect(620 + c * 52, 150 + r * 108, 46, 98);
    }
  }

  ctx.fillStyle = '#f2b632';
  ctx.font = '800 58px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('TRI-X 400', 112, 222);

  ctx.fillStyle = '#f4f6fa';
  ctx.font = '700 30px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('35mm · 36 EXP · PAN FILM', 114, 286);

  ctx.fillStyle = '#e09f24';
  ctx.font = '600 22px ui-monospace, Menlo, monospace';
  ctx.fillText('CAT 156 8393 · ISO 400/27°', 114, 342);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Fine rubberized-silk micro-weave bump/diffuse texture for focal-plane shutter curtains
 */
export function createShutterCurtainTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#17191e';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const shade = (x + y) % 8 === 0 ? 32 : 20;
      ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 6})`;
      ctx.fillRect(x, y, 3, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  return tex;
}
