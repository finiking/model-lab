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
  repeatX = 1,
  repeatY = 1,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextures {
  brassRadialBump: THREE.CanvasTexture;
  chromeBrushedBump: THREE.CanvasTexture;
  knurlBump: THREE.CanvasTexture;
  shutterClothBump: THREE.CanvasTexture;
  filmCanisterMap: THREE.CanvasTexture;
  filmStripMap: THREE.CanvasTexture;
  filmStripAlpha: THREE.CanvasTexture;
  lensDistanceMap: THREE.CanvasTexture;
  lensFrontRingMap: THREE.CanvasTexture;
  shutterDialMap: THREE.CanvasTexture;
  frameCounterMap: THREE.CanvasTexture;
  redBadgeMap: THREE.CanvasTexture;
  pedestalShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(): ProceduralTextures {
  // 1. Lathe-turned radial brushed brass bump texture
  const brassRadialBump = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 512, 512);
    const cx = 256;
    const cy = 256;
    for (let r = 8; r < 256; r += 1.4) {
      const v = 105 + Math.floor(Math.sin(r * 1.7) * 20 + Math.random() * 28);
      ctx.strokeStyle = `rgb(${v},${v},${v})`;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    return finalizeTexture(c, 1, 1, false);
  })();

  // 2. Linear brushed satin chrome / aluminum micro-grain
  const chromeBrushedBump = (() => {
    const [c, ctx] = makeCanvas(512, 256);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y++) {
      const v = 114 + Math.floor(Math.random() * 28);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, 512, 1);
    }
    return finalizeTexture(c, 2, 1, false);
  })();

  // 3. Precision vertical CNC knurling bump map for rings & dials
  const knurlBump = (() => {
    const [c, ctx] = makeCanvas(512, 128);
    ctx.fillStyle = '#303030';
    ctx.fillRect(0, 0, 512, 128);
    const ridges = 64;
    const step = 512 / ridges;
    for (let i = 0; i < ridges; i++) {
      const grad = ctx.createLinearGradient(i * step, 0, (i + 1) * step, 0);
      grad.addColorStop(0, '#202020');
      grad.addColorStop(0.35, '#eaeaea');
      grad.addColorStop(0.65, '#ffffff');
      grad.addColorStop(1, '#202020');
      ctx.fillStyle = grad;
      ctx.fillRect(i * step, 0, step, 128);
    }
    return finalizeTexture(c, 1, 1, false);
  })();

  // 4. Fine rubberized silk focal-plane shutter cloth weave
  const shutterClothBump = (() => {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#707070';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 256; x += 4) {
        const alt = ((x / 4 + y / 4) % 2) === 0;
        ctx.fillStyle = alt ? '#989898' : '#585858';
        ctx.fillRect(x, y, 3, 2);
        ctx.fillStyle = alt ? '#606060' : '#8c8c8c';
        ctx.fillRect(x, y + 2, 2, 2);
      }
    }
    return finalizeTexture(c, 6, 4, false);
  })();

  // 5. Classic 35mm Film Canister Graphic Label (warm amber-gold + matte black + DX barcode)
  const filmCanisterMap = (() => {
    const [c, ctx] = makeCanvas(1024, 512);
    // Warm vintage Kodak/Ilford-inspired amber-gold & matte obsidian palette
    ctx.fillStyle = '#141518';
    ctx.fillRect(0, 0, 1024, 512);

    // Rich amber-gold band across upper two-thirds
    const bandGrad = ctx.createLinearGradient(0, 48, 0, 340);
    bandGrad.addColorStop(0, '#e5a324');
    bandGrad.addColorStop(0.55, '#d48715');
    bandGrad.addColorStop(1, '#b8680e');
    ctx.fillStyle = bandGrad;
    ctx.fillRect(0, 46, 1024, 280);

    // Vermilion Leica-accent stripe
    ctx.fillStyle = '#cc2922';
    ctx.fillRect(0, 326, 1024, 34);

    // Crisp dark left label block
    ctx.fillStyle = '#121316';
    ctx.fillRect(46, 74, 410, 224);

    // Typographic badge
    ctx.fillStyle = '#f5e6c8';
    ctx.font = 'bold 58px -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif';
    ctx.fillText('NEONPAN', 72, 152);

    ctx.fillStyle = '#e8a832';
    ctx.font = 'bold 94px -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif';
    ctx.fillText('400', 72, 250);

    ctx.fillStyle = '#ffffff';
    ctx.font = '600 28px monospace';
    ctx.fillText('35mm · 36 EXP', 260, 215);
    ctx.fillStyle = '#d4d8e0';
    ctx.font = '500 22px monospace';
    ctx.fillText('PANCHROMATIC', 260, 248);

    // Right-side bold designation
    ctx.fillStyle = '#141518';
    ctx.font = 'bold 46px -apple-system, Helvetica, sans-serif';
    ctx.fillText('FINE GRAIN', 505, 138);
    ctx.font = 'bold 34px monospace';
    ctx.fillText('ISO 400 / 27°', 505, 188);
    ctx.font = '600 24px monospace';
    ctx.fillText('PROCESS B&W · D-76', 505, 232);

    // Metallic DX coding silver-and-black contact squares
    const dxX = 815;
    const dxY = 82;
    const cell = 38;
    const pattern = [
      [1, 1, 0, 1],
      [1, 0, 1, 1],
      [1, 1, 1, 0],
      [0, 1, 0, 1],
      [1, 0, 1, 0],
    ];
    for (let r = 0; r < pattern.length; r++) {
      for (let col = 0; col < 4; col++) {
        ctx.fillStyle = pattern[r][col] ? '#d5dbe3' : '#121316';
        ctx.fillRect(dxX + col * (cell + 4), dxY + r * (cell + 4), cell, cell);
      }
    }

    // Bottom technical strip
    ctx.fillStyle = '#e2e6ee';
    ctx.font = '600 24px monospace';
    ctx.fillText('M-OPTIK FILM WORKS   ·   SAFETY FILM 5063   ·   DXN', 52, 424);

    // Micro perforation line decoration
    ctx.fillStyle = '#c89b3c';
    for (let x = 40; x < 984; x += 44) {
      ctx.fillRect(x, 456, 22, 12);
    }

    return finalizeTexture(c, 1, 1, true);
  })();

  // 6. Perforated 35mm Cellulose Acetate Film Strip (color + alpha cutout sprocket holes!)
  const [filmStripMap, filmStripAlpha] = (() => {
    const [cColor, ctxC] = makeCanvas(1024, 256);
    const [cAlpha, ctxA] = makeCanvas(1024, 256);

    // Warm translucent amber-sepia film emulsion base
    const grad = ctxC.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#5a3214');
    grad.addColorStop(0.18, '#7a451c');
    grad.addColorStop(0.5, '#683918');
    grad.addColorStop(0.82, '#7a451c');
    grad.addColorStop(1, '#5a3214');
    ctxC.fillStyle = grad;
    ctxC.fillRect(0, 0, 1024, 256);

    // Base alpha: semi-opaque film strip
    ctxA.fillStyle = '#dcdcdc';
    ctxA.fillRect(0, 0, 1024, 256);

    // Subtle 24x36 frame windows along the strip
    const frameW = 256;
    for (let f = 0; f < 4; f++) {
      const fx = f * frameW + 14;
      ctxC.fillStyle = 'rgba(28, 16, 8, 0.42)';
      ctxC.fillRect(fx, 44, frameW - 28, 168);
      ctxC.strokeStyle = 'rgba(235, 175, 82, 0.35)';
      ctxC.lineWidth = 2;
      ctxC.strokeRect(fx, 44, frameW - 28, 168);

      // Edge frame numbers (amber film rebate typography)
      ctxC.fillStyle = '#f2b84b';
      ctxC.font = 'bold 14px monospace';
      ctxC.fillText(`◀ ${14 + f}   NEONPAN 400   ${14 + f}A`, fx + 12, 36);
      ctxC.fillText(`M-36 SAFETY FILM   ${14 + f}A ▶`, fx + 18, 229);
    }

    // Punch crisp 35mm sprocket perforations top and bottom!
    const holeW = 22;
    const holeH = 16;
    const holeStep = 42.666;
    for (let x = 10; x < 1024; x += holeStep) {
      // Top sprocket hole
      ctxA.fillStyle = '#000000';
      ctxA.beginPath();
      ctxA.roundRect(x, 8, holeW, holeH, 4);
      ctxA.fill();
      ctxC.fillStyle = '#0a0806';
      ctxC.beginPath();
      ctxC.roundRect(x, 8, holeW, holeH, 4);
      ctxC.fill();

      // Bottom sprocket hole
      ctxA.fillStyle = '#000000';
      ctxA.beginPath();
      ctxA.roundRect(x, 232, holeW, holeH, 4);
      ctxA.fill();
      ctxC.fillStyle = '#0a0806';
      ctxC.beginPath();
      ctxC.roundRect(x, 232, holeW, holeH, 4);
      ctxC.fill();
    }

    return [finalizeTexture(cColor, 1, 1, true), finalizeTexture(cAlpha, 1, 1, false)];
  })();

  // 7. Lens Barrel Engraved Distance & Aperture Scale
  const lensDistanceMap = (() => {
    const [c, ctx] = makeCanvas(1024, 256);
    ctx.fillStyle = '#181a1f';
    ctx.fillRect(0, 0, 1024, 256);

    // Subtle anodized metallic sheen lines
    for (let y = 0; y < 256; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, y, 1024, 1);
    }

    // Top row: Aperture scale f/1.4 - f/16
    const stops = ['1.4', '2', '2.8', '4', '5.6', '8', '11', '16'];
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px -apple-system, Helvetica, sans-serif';
    stops.forEach((s, idx) => {
      const x = 160 + idx * 96;
      ctx.fillStyle = s === '1.4' ? '#e84338' : '#f0f3f7';
      ctx.fillText(s, x, 58);
      ctx.fillRect(x - 1.5, 68, 3, 14);
    });

    // Center divider chrome line
    ctx.fillStyle = '#9aa2ae';
    ctx.fillRect(0, 96, 1024, 3);

    // Bottom row: Focus distance scale in meters (white) and feet (warm amber-red)
    const meters = ['0.7', '0.8', '1', '1.2', '1.5', '2', '3', '5', '10', '∞'];
    const feet = ['2.3', '2.7', '3.3', '4', '5', '7', '10', '15', '30', '∞'];
    ctx.font = 'bold 26px -apple-system, Helvetica, sans-serif';
    meters.forEach((m, idx) => {
      const x = 110 + idx * 88;
      ctx.fillStyle = '#f5f7fa';
      ctx.fillText(m, x, 148);
      ctx.fillStyle = '#d97b2b';
      ctx.font = '600 20px monospace';
      ctx.fillText(feet[idx], x, 184);
      ctx.font = 'bold 26px -apple-system, Helvetica, sans-serif';
      ctx.fillStyle = '#cfd5df';
      ctx.fillRect(x - 1, 198, 2, 16);
    });

    // Red center index diamond
    ctx.fillStyle = '#e03126';
    ctx.beginPath();
    ctx.moveTo(512, 104);
    ctx.lineTo(520, 118);
    ctx.lineTo(504, 118);
    ctx.closePath();
    ctx.fill();

    return finalizeTexture(c, 1, 1, true);
  })();

  // 8. Front Lens Retaining Ring Engraving (`SUMMILUX-M 1:1.4/50 ASPH.`)
  const lensFrontRingMap = (() => {
    const [c, ctx] = makeCanvas(1024, 1024);
    ctx.clearRect(0, 0, 1024, 1024);

    // Matte black retaining ring
    ctx.fillStyle = '#111317';
    ctx.beginPath();
    ctx.arc(512, 512, 508, 0, Math.PI * 2);
    ctx.fill();

    // Inner optical hole mask (pure dark)
    ctx.fillStyle = '#050608';
    ctx.beginPath();
    ctx.arc(512, 512, 378, 0, Math.PI * 2);
    ctx.fill();

    // Subtle concentric machined baffle grooves
    for (let r = 384; r < 502; r += 8) {
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(512, 512, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Circular engraved lens lettering
    const drawArcText = (text: string, radius: number, startAngle: number, stepAngle: number, color: string) => {
      ctx.save();
      ctx.fillStyle = color;
      ctx.font = 'bold 34px -apple-system, BlinkMacSystemFont, Helvetica, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < text.length; i++) {
        const a = startAngle + i * stepAngle;
        ctx.save();
        ctx.translate(512 + Math.cos(a) * radius, 512 + Math.sin(a) * radius);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillText(text[i], 0, 0);
        ctx.restore();
      }
      ctx.restore();
    };

    drawArcText('OPTIK-M  1:1.4 / 50  ASPH.', 442, -Math.PI * 0.84, 0.068, '#f0f2f6');
    drawArcText('E46  ·  MULTI-COATED  ·  NO. 4920816', 442, Math.PI * 0.16, 0.056, '#d4a84f');

    return finalizeTexture(c, 1, 1, true);
  })();

  // 9. Top Shutter Speed Dial Engraved Face
  const shutterDialMap = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    // Satin dark-anodized dial cap with brushed metallic sheen
    const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
    grad.addColorStop(0, '#282c34');
    grad.addColorStop(0.78, '#171a20');
    grad.addColorStop(1, '#323740');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(212, 168, 79, 0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 256, 228, 0, Math.PI * 2);
    ctx.stroke();

    const labels = ['1000', '500', '250', '125', '60', '30', '15', '8', '4', 'B'];
    labels.forEach((lbl, i) => {
      const a = (i / labels.length) * Math.PI * 2 - Math.PI / 2;
      const r = 172;
      ctx.save();
      ctx.translate(256 + Math.cos(a) * r, 256 + Math.sin(a) * r);
      ctx.rotate(a + Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 34px -apple-system, Helvetica, sans-serif';
      ctx.fillStyle = lbl === '60' ? '#e33b2e' : lbl === 'B' ? '#e0a943' : '#f2f5fa';
      ctx.fillText(lbl, 0, 0);
      ctx.restore();
    });

    // Center slotted brass cap detail
    ctx.fillStyle = '#c89e47';
    ctx.beginPath();
    ctx.arc(256, 256, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#181a1f';
    ctx.fillRect(222, 251, 68, 10);

    return finalizeTexture(c, 1, 1, true);
  })();

  // 10. Mechanical Frame Counter Star-Wheel Disc (0..36)
  const frameCounterMap = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#181a20';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#d4a84f';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(256, 256, 236, 0, Math.PI * 2);
    ctx.stroke();

    const marks = ['S', '1', '5', '10', '15', '20', '25', '30', '36'];
    marks.forEach((m, i) => {
      const a = (i / marks.length) * Math.PI * 2;
      const r = 178;
      ctx.save();
      ctx.translate(256 + Math.cos(a) * r, 256 + Math.sin(a) * r);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = m === 'S' || m === '36' ? '#e84338' : '#f5f5f5';
      ctx.font = 'bold 42px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(m, 0, 0);
      ctx.restore();
    });

    // Tick marks around circumference
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      ctx.strokeStyle = i % 5 === 0 ? '#e5b858' : '#7a8290';
      ctx.lineWidth = i % 5 === 0 ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a) * 212, 256 + Math.sin(a) * 212);
      ctx.lineTo(256 + Math.cos(a) * 230, 256 + Math.sin(a) * 230);
      ctx.stroke();
    }

    return finalizeTexture(c, 1, 1, true);
  })();

  // 11. Iconic Crimson Enamel Front Medallion Badge
  const redBadgeMap = (() => {
    const [c, ctx] = makeCanvas(256, 256);
    const grad = ctx.createRadialGradient(110, 96, 16, 128, 128, 124);
    grad.addColorStop(0, '#f03b31');
    grad.addColorStop(0.7, '#c41d17');
    grad.addColorStop(1, '#85100c');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(128, 128, 122, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#e2e6ed';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(128, 128, 116, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic bold 56px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M-36', 128, 132);

    return finalizeTexture(c, 1, 1, true);
  })();

  // 12. Soft studio contact shadow underneath camera body
  const pedestalShadowMap = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 240);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.35)');
    grad.addColorStop(0.8, 'rgba(0, 0, 0, 0.08)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    return finalizeTexture(c, 1, 1, false);
  })();

  const all = [
    brassRadialBump,
    chromeBrushedBump,
    knurlBump,
    shutterClothBump,
    filmCanisterMap,
    filmStripMap,
    filmStripAlpha,
    lensDistanceMap,
    lensFrontRingMap,
    shutterDialMap,
    frameCounterMap,
    redBadgeMap,
    pedestalShadowMap,
  ];

  return {
    brassRadialBump,
    chromeBrushedBump,
    knurlBump,
    shutterClothBump,
    filmCanisterMap,
    filmStripMap,
    filmStripAlpha,
    lensDistanceMap,
    lensFrontRingMap,
    shutterDialMap,
    frameCounterMap,
    redBadgeMap,
    pedestalShadowMap,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
