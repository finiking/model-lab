import * as THREE from 'three';

export interface ProceduralTexturePack {
  cotesColor: THREE.CanvasTexture;
  cotesBump: THREE.CanvasTexture;
  cotesRoughness: THREE.CanvasTexture;
  perlageColor: THREE.CanvasTexture;
  perlageBump: THREE.CanvasTexture;
  radialBrushBump: THREE.CanvasTexture;
  tachymeterColor: THREE.CanvasTexture;
  tachymeterBump: THREE.CanvasTexture;
  casebackColor: THREE.CanvasTexture;
  casebackBump: THREE.CanvasTexture;
  moonphaseColor: THREE.CanvasTexture;
  moonphaseEmissive: THREE.CanvasTexture;
  chapterRingColor: THREE.CanvasTexture;
  chapterRingEmissive: THREE.CanvasTexture;
  brandPlaqueColor: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  options: { srgb?: boolean; repeatX?: number; repeatY?: number; anisotropy?: number } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (options.repeatX !== undefined || options.repeatY !== undefined) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = options.anisotropy ?? 8;
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Côtes de Genève (Geneva Stripes) — authentic parallel satin-ribbed wave pattern
 * with fine curved abrasive sweep arcs inside each stripe.
 */
function createCotesDeGeneve(): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 1024;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const [rCanvas, rCtx] = makeCanvas(size, size);

  const stripes = 12;
  const stripeW = size / stripes;

  for (let i = 0; i < stripes; i++) {
    const x0 = i * stripeW;

    // Subtle shaded gradient across each rib (dark chamfer boundary -> bright satin crown)
    const cGrad = cCtx.createLinearGradient(x0, 0, x0 + stripeW, 0);
    cGrad.addColorStop(0.0, '#6a707c');
    cGrad.addColorStop(0.08, '#bcc3ce');
    cGrad.addColorStop(0.42, '#dce1e9');
    cGrad.addColorStop(0.84, '#959ca8');
    cGrad.addColorStop(0.96, '#5c616c');
    cGrad.addColorStop(1.0, '#4a4e58');
    cCtx.fillStyle = cGrad;
    cCtx.fillRect(x0, 0, stripeW + 1, size);

    const bGrad = bCtx.createLinearGradient(x0, 0, x0 + stripeW, 0);
    bGrad.addColorStop(0.0, '#181818');
    bGrad.addColorStop(0.12, '#b0b0b0');
    bGrad.addColorStop(0.5, '#f0f0f0');
    bGrad.addColorStop(0.88, '#909090');
    bGrad.addColorStop(1.0, '#181818');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(x0, 0, stripeW + 1, size);

    const rGrad = rCtx.createLinearGradient(x0, 0, x0 + stripeW, 0);
    rGrad.addColorStop(0.0, '#444444');
    rGrad.addColorStop(0.25, '#8a8a8a');
    rGrad.addColorStop(0.65, '#686868');
    rGrad.addColorStop(1.0, '#3a3a3a');
    rCtx.fillStyle = rGrad;
    rCtx.fillRect(x0, 0, stripeW + 1, size);

    // Fine curved abrasive wheel arcs clipped to each stripe
    cCtx.save();
    bCtx.save();
    cCtx.beginPath();
    cCtx.rect(x0 + 1, 0, stripeW - 2, size);
    cCtx.clip();
    bCtx.beginPath();
    bCtx.rect(x0 + 1, 0, stripeW - 2, size);
    bCtx.clip();

    const arcRadius = stripeW * 1.45;
    for (let y = -stripeW; y < size + stripeW; y += 5) {
      const alpha = 0.06 + 0.05 * Math.sin(y * 0.25 + i);
      cCtx.strokeStyle = y % 10 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(30,36,48,${alpha * 0.9})`;
      cCtx.lineWidth = 1.1;
      cCtx.beginPath();
      cCtx.arc(x0 + stripeW * 0.5, y, arcRadius, Math.PI * 0.18, Math.PI * 0.82);
      cCtx.stroke();

      bCtx.strokeStyle = y % 10 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(20,20,20,0.16)';
      bCtx.lineWidth = 1.0;
      bCtx.beginPath();
      bCtx.arc(x0 + stripeW * 0.5, y, arcRadius, Math.PI * 0.18, Math.PI * 0.82);
      bCtx.stroke();
    }

    cCtx.restore();
    bCtx.restore();
  }

  return {
    color: configureTexture(cCanvas, { srgb: true, repeatX: 2, repeatY: 2 }),
    bump: configureTexture(bCanvas, { srgb: false, repeatX: 2, repeatY: 2 }),
    roughness: configureTexture(rCanvas, { srgb: false, repeatX: 2, repeatY: 2 }),
  };
}

/**
 * Perlage (engine-turned circular graining) for the skeleton mainplate.
 */
function createPerlage(): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 1024;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);

  cCtx.fillStyle = '#474c56';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#606060';
  bCtx.fillRect(0, 0, size, size);

  const spacing = 46;
  const radius = 34;

  for (let row = -1; row <= Math.ceil(size / (spacing * 0.86)) + 1; row++) {
    const cy = row * spacing * 0.86;
    const offsetX = row % 2 === 0 ? 0 : spacing * 0.5;
    for (let col = -1; col <= Math.ceil(size / spacing) + 1; col++) {
      const cx = col * spacing + offsetX;
      for (let r = radius; r >= 4; r -= 3.5) {
        const t = r / radius;
        const bright = Math.round(74 + 56 * Math.sin(t * Math.PI * 2.5));
        cCtx.strokeStyle = `rgba(${bright}, ${bright + 4}, ${bright + 10}, 0.55)`;
        cCtx.lineWidth = 1.6;
        cCtx.beginPath();
        cCtx.arc(cx, cy, r, 0, Math.PI * 2);
        cCtx.stroke();

        const bv = Math.round(80 + 130 * Math.sin(t * Math.PI * 3));
        bCtx.strokeStyle = `rgba(${bv}, ${bv}, ${bv}, 0.65)`;
        bCtx.lineWidth = 1.5;
        bCtx.beginPath();
        bCtx.arc(cx, cy, r, 0, Math.PI * 2);
        bCtx.stroke();
      }
    }
  }

  return {
    color: configureTexture(cCanvas, { srgb: true, repeatX: 2, repeatY: 2 }),
    bump: configureTexture(bCanvas, { srgb: false, repeatX: 2, repeatY: 2 }),
  };
}

/**
 * Radial circular brushed metal bump texture for bezels, gears, and barrels.
 */
function createRadialBrush(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const rand = seededRand(4207);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let r = 8; r < size * 0.5; r += 1.2) {
    const lum = Math.round(96 + rand() * 88);
    ctx.strokeStyle = `rgb(${lum},${lum},${lum})`;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  return configureTexture(canvas, { srgb: false });
}

/**
 * High-resolution 2048x2048 Tachymeter + Minute Engraved Bezel Insert Texture.
 */
function createTachymeterTexture(): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 2048;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  // Deep brushed anthracite ceramic/titanium bezel insert
  const bg = cCtx.createRadialGradient(cx, cy, size * 0.36, cx, cy, size * 0.5);
  bg.addColorStop(0, '#1e2128');
  bg.addColorStop(0.5, '#171a20');
  bg.addColorStop(1, '#101217');
  cCtx.fillStyle = bg;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#b0b0b0';
  bCtx.fillRect(0, 0, size, size);

  // Subtle concentric machining micro-lines
  for (let r = size * 0.38; r < size * 0.495; r += 2) {
    cCtx.strokeStyle = r % 4 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    cCtx.lineWidth = 1;
    cCtx.beginPath();
    cCtx.arc(cx, cy, r, 0, Math.PI * 2);
    cCtx.stroke();
  }

  // Rose-gold engraved outer & inner hairline rings
  const ringRadii = [size * 0.402, size * 0.486];
  for (const r of ringRadii) {
    cCtx.strokeStyle = '#d6a477';
    cCtx.lineWidth = 3;
    cCtx.beginPath();
    cCtx.arc(cx, cy, r, 0, Math.PI * 2);
    cCtx.stroke();

    bCtx.strokeStyle = '#303030';
    bCtx.lineWidth = 4;
    bCtx.beginPath();
    bCtx.arc(cx, cy, r, 0, Math.PI * 2);
    bCtx.stroke();
  }

  // Fine 60-minute inner scale ticks
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isMajor = i % 5 === 0;
    const r0 = size * 0.405;
    const r1 = size * (isMajor ? 0.422 : 0.415);

    cCtx.strokeStyle = isMajor ? '#e8be96' : 'rgba(220, 185, 148, 0.72)';
    cCtx.lineWidth = isMajor ? 5 : 2.5;
    cCtx.beginPath();
    cCtx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
    cCtx.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
    cCtx.stroke();

    bCtx.strokeStyle = '#242424';
    bCtx.lineWidth = isMajor ? 6 : 3;
    bCtx.beginPath();
    bCtx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
    bCtx.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
    bCtx.stroke();
  }

  // Authentic Tachymeter scale marks: speed = 3600 / seconds
  const tachyValues = [
    500, 400, 350, 300, 275, 250, 225, 200, 180, 160, 150, 140, 130, 120, 110, 100, 95, 90, 85, 80,
    75, 70, 65, 60,
  ];
  const textR = size * 0.453;

  cCtx.textAlign = 'center';
  cCtx.textBaseline = 'middle';
  bCtx.textAlign = 'center';
  bCtx.textBaseline = 'middle';

  for (const val of tachyValues) {
    const secs = 3600 / val;
    const angle = (secs / 60) * Math.PI * 2 - Math.PI / 2;

    // Engraved dot/tick
    const dotR = size * 0.43;
    cCtx.fillStyle = '#e7bd93';
    cCtx.beginPath();
    cCtx.arc(cx + Math.cos(angle) * dotR, cy + Math.sin(angle) * dotR, 4.5, 0, Math.PI * 2);
    cCtx.fill();

    // Engraved numeral tangent to bezel
    const tx = cx + Math.cos(angle) * textR;
    const ty = cy + Math.sin(angle) * textR;
    cCtx.save();
    cCtx.translate(tx, ty);
    cCtx.rotate(angle + Math.PI / 2);
    cCtx.font = '600 42px "SF Mono", Menlo, Consolas, monospace';
    cCtx.fillStyle = '#efd0b0';
    cCtx.fillText(String(val), 0, 0);
    cCtx.restore();

    bCtx.save();
    bCtx.translate(tx, ty);
    bCtx.rotate(angle + Math.PI / 2);
    bCtx.font = '600 42px "SF Mono", Menlo, Consolas, monospace';
    bCtx.fillStyle = '#202020';
    bCtx.fillText(String(val), 0, 0);
    bCtx.restore();
  }

  // "TACHYMETRE" curved label near 1 o'clock
  const label = 'TACHYMETRE · UPH';
  const startAngle = -Math.PI / 2 + 0.14;
  const charStep = 0.036;
  for (let i = 0; i < label.length; i++) {
    const a = startAngle + i * charStep;
    const tx = cx + Math.cos(a) * textR;
    const ty = cy + Math.sin(a) * textR;
    cCtx.save();
    cCtx.translate(tx, ty);
    cCtx.rotate(a + Math.PI / 2);
    cCtx.font = '700 32px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    cCtx.fillStyle = '#d4a373';
    cCtx.fillText(label[i], 0, 0);
    cCtx.restore();

    bCtx.save();
    bCtx.translate(tx, ty);
    bCtx.rotate(a + Math.PI / 2);
    bCtx.font = '700 32px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    bCtx.fillStyle = '#181818';
    bCtx.fillText(label[i], 0, 0);
    bCtx.restore();
  }

  // 12 o'clock rose-gold orientation triangle
  cCtx.fillStyle = '#f2cca4';
  cCtx.beginPath();
  cCtx.moveTo(cx, cy - size * 0.422);
  cCtx.lineTo(cx - 18, cy - size * 0.466);
  cCtx.lineTo(cx + 18, cy - size * 0.466);
  cCtx.closePath();
  cCtx.fill();

  return {
    color: configureTexture(cCanvas, { srgb: true }),
    bump: configureTexture(bCanvas, { srgb: false }),
  };
}

/**
 * Caseback radial horological engraving texture.
 */
function createCasebackTexture(): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 1024;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  cCtx.fillStyle = '#c89b74';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#a0a0a0';
  bCtx.fillRect(0, 0, size, size);

  const text =
    '  CHRONO ASTRA  ·  CALIBRE CA-01 TRI-AXIAL  ·  42 RUBIS  ·  28,800 VPH  ·  SWISS HOROLOGY  ·  NO. 01/18  ·  ';
  const r = size * 0.425;
  cCtx.textAlign = 'center';
  cCtx.textBaseline = 'middle';
  bCtx.textAlign = 'center';
  bCtx.textBaseline = 'middle';

  for (let i = 0; i < text.length; i++) {
    const a = (i / text.length) * Math.PI * 2 - Math.PI / 2;
    const tx = cx + Math.cos(a) * r;
    const ty = cy + Math.sin(a) * r;
    cCtx.save();
    cCtx.translate(tx, ty);
    cCtx.rotate(a + Math.PI / 2);
    cCtx.font = '700 22px -apple-system, BlinkMacSystemFont, sans-serif';
    cCtx.fillStyle = '#48301e';
    cCtx.fillText(text[i], 0, 0);
    cCtx.restore();

    bCtx.save();
    bCtx.translate(tx, ty);
    bCtx.rotate(a + Math.PI / 2);
    bCtx.font = '700 22px -apple-system, BlinkMacSystemFont, sans-serif';
    bCtx.fillStyle = '#202020';
    bCtx.fillText(text[i], 0, 0);
    bCtx.restore();
  }

  return {
    color: configureTexture(cCanvas, { srgb: true }),
    bump: configureTexture(bCanvas, { srgb: false }),
  };
}

/**
 * Aventurine Starry Moonphase Subdial Disc (Color + Super-LumiNova Emissive).
 */
function createMoonphaseTextures(): {
  color: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
} {
  const size = 1024;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [eCanvas, eCtx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const rand = seededRand(90125);

  // Deep midnight aventurine glass gradient
  const grad = cCtx.createRadialGradient(cx, cy, 20, cx, cy, size * 0.5);
  grad.addColorStop(0, '#0f1c3f');
  grad.addColorStop(0.55, '#09122b');
  grad.addColorStop(1, '#040814');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Aventurine glittering copper/gold micro-inclusions
  for (let i = 0; i < 650; i++) {
    const a = rand() * Math.PI * 2;
    const rr = Math.sqrt(rand()) * size * 0.48;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    const r = 0.8 + rand() * 2.2;
    const pick = rand();
    cCtx.fillStyle =
      pick > 0.72
        ? `rgba(248, 214, 145, ${0.4 + rand() * 0.55})`
        : pick > 0.35
          ? `rgba(145, 195, 255, ${0.3 + rand() * 0.5})`
          : `rgba(255, 255, 255, ${0.35 + rand() * 0.55})`;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    if (pick > 0.78) {
      eCtx.fillStyle = `rgba(46, 242, 213, ${0.45 + rand() * 0.5})`;
      eCtx.beginPath();
      eCtx.arc(x, y, r * 1.15, 0, Math.PI * 2);
      eCtx.fill();
    }
  }

  // Prominent 4-point luminous stars
  const drawStar = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    rOuter: number,
    fill: string
  ) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI) / 4;
      const rad = k % 2 === 0 ? rOuter : rOuter * 0.28;
      const px = x + Math.cos(ang) * rad;
      const py = y + Math.sin(ang) * rad;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  };

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + 0.12;
    const rr = size * (0.18 + (i % 3) * 0.11);
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    const sr = 6 + (i % 3) * 4;
    drawStar(cCtx, x, y, sr, '#fff2c8');
    drawStar(eCtx, x, y, sr * 1.05, '#2ef2d5');
  }

  // Twin gilded moons at 180° opposite positions (traditional 59-tooth double-moon disc)
  const moonAngles = [-Math.PI / 2, Math.PI / 2];
  for (const ma of moonAngles) {
    const mx = cx + Math.cos(ma) * size * 0.255;
    const my = cy + Math.sin(ma) * size * 0.255;
    const mr = size * 0.115;

    const mGrad = cCtx.createRadialGradient(mx - mr * 0.25, my - mr * 0.25, mr * 0.1, mx, my, mr);
    mGrad.addColorStop(0, '#fff4cf');
    mGrad.addColorStop(0.5, '#e8bc72');
    mGrad.addColorStop(1, '#a97434');
    cCtx.fillStyle = mGrad;
    cCtx.beginPath();
    cCtx.arc(mx, my, mr, 0, Math.PI * 2);
    cCtx.fill();

    // Subtle lunar mare craters
    cCtx.fillStyle = 'rgba(130, 82, 32, 0.22)';
    const craters = [
      [-0.25, -0.15, 0.22],
      [0.24, 0.1, 0.28],
      [-0.1, 0.3, 0.16],
      [0.12, -0.32, 0.14],
    ];
    for (const [dx, dy, cr] of craters) {
      cCtx.beginPath();
      cCtx.arc(mx + dx * mr, my + dy * mr, cr * mr, 0, Math.PI * 2);
      cCtx.fill();
    }

    // Super-LumiNova crescent glow on the moons
    const eGrad = eCtx.createRadialGradient(mx, my, mr * 0.1, mx, my, mr * 1.04);
    eGrad.addColorStop(0, '#44ffde');
    eGrad.addColorStop(0.75, '#18d9a8');
    eGrad.addColorStop(1, '#000000');
    eCtx.fillStyle = eGrad;
    eCtx.beginPath();
    eCtx.arc(mx, my, mr * 0.96, 0, Math.PI * 2);
    eCtx.fill();
  }

  // Gold orbital ring accent
  cCtx.strokeStyle = 'rgba(222, 178, 120, 0.45)';
  cCtx.lineWidth = 3;
  cCtx.beginPath();
  cCtx.arc(cx, cy, size * 0.47, 0, Math.PI * 2);
  cCtx.stroke();

  return {
    color: configureTexture(cCanvas, { srgb: true }),
    emissive: configureTexture(eCanvas, { srgb: true }),
  };
}

/**
 * Openworked Chapter Ring Minute & 1/4-second Railway Track.
 */
function createChapterRingTextures(): {
  color: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
} {
  const size = 1024;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [eCanvas, eCtx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  cCtx.fillStyle = '#181c24';
  cCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // 240 quarter-second hash marks (4 Hz cadence visual reference!)
  for (let i = 0; i < 240; i++) {
    const a = (i / 240) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 20 === 0;
    const isMin = i % 4 === 0;
    const r0 = size * 0.43;
    const r1 = size * (isHour ? 0.478 : isMin ? 0.466 : 0.45);

    cCtx.strokeStyle = isHour ? '#f2caa2' : isMin ? '#c9b39c' : 'rgba(180,188,204,0.45)';
    cCtx.lineWidth = isHour ? 5.5 : isMin ? 2.6 : 1.2;
    cCtx.beginPath();
    cCtx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    cCtx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    cCtx.stroke();

    if (isMin) {
      eCtx.strokeStyle = isHour ? '#2ef2d5' : 'rgba(16, 245, 155, 0.55)';
      eCtx.lineWidth = isHour ? 6 : 2.2;
      eCtx.beginPath();
      eCtx.moveTo(cx + Math.cos(a) * (r0 + 2), cy + Math.sin(a) * (r0 + 2));
      eCtx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      eCtx.stroke();
    }
  }

  // Minute numerals (05, 10, 15, ... 60)
  cCtx.textAlign = 'center';
  cCtx.textBaseline = 'middle';
  eCtx.textAlign = 'center';
  eCtx.textBaseline = 'middle';
  for (let m = 5; m <= 60; m += 5) {
    if (m === 30) continue; // open for 6 o'clock Tourbillon showcase!
    const a = (m / 60) * Math.PI * 2 - Math.PI / 2;
    const r = size * 0.486;
    const tx = cx + Math.cos(a) * r;
    const ty = cy + Math.sin(a) * r;
    const label = String(m).padStart(2, '0');
    cCtx.save();
    cCtx.translate(tx, ty);
    cCtx.rotate(a + Math.PI / 2);
    cCtx.font = '700 20px "SF Mono", Menlo, monospace';
    cCtx.fillStyle = '#e7c19b';
    cCtx.fillText(label, 0, 0);
    cCtx.restore();
  }

  return {
    color: configureTexture(cCanvas, { srgb: true }),
    emissive: configureTexture(eCanvas, { srgb: true }),
  };
}

/**
 * Micro-engraved rose-gold bridge plaque ("CHRONO ASTRA / GENEVE").
 */
function createBrandPlaqueTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 160);
  const grad = ctx.createLinearGradient(0, 0, 512, 160);
  grad.addColorStop(0, '#c89265');
  grad.addColorStop(0.5, '#e8bc93');
  grad.addColorStop(1, '#b67f52');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = '#53351d';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2d1a0d';
  ctx.font = '700 38px Georgia, "Times New Roman", serif';
  ctx.fillText('CHRONO ASTRA', 256, 66);
  ctx.font = '600 20px "SF Mono", Menlo, monospace';
  ctx.fillStyle = '#4e301a';
  ctx.fillText('GENÈVE · CAL. CA-01 · 4 HZ', 256, 112);

  return configureTexture(canvas, { srgb: true });
}

export function createProceduralTextures(): ProceduralTexturePack {
  const cotes = createCotesDeGeneve();
  const perlage = createPerlage();
  const radialBrushBump = createRadialBrush();
  const tachy = createTachymeterTexture();
  const caseback = createCasebackTexture();
  const moon = createMoonphaseTextures();
  const chapter = createChapterRingTextures();
  const brandPlaqueColor = createBrandPlaqueTexture();

  const all: THREE.Texture[] = [
    cotes.color,
    cotes.bump,
    cotes.roughness,
    perlage.color,
    perlage.bump,
    radialBrushBump,
    tachy.color,
    tachy.bump,
    caseback.color,
    caseback.bump,
    moon.color,
    moon.emissive,
    chapter.color,
    chapter.emissive,
    brandPlaqueColor,
  ];

  return {
    cotesColor: cotes.color,
    cotesBump: cotes.bump,
    cotesRoughness: cotes.roughness,
    perlageColor: perlage.color,
    perlageBump: perlage.bump,
    radialBrushBump,
    tachymeterColor: tachy.color,
    tachymeterBump: tachy.bump,
    casebackColor: caseback.color,
    casebackBump: caseback.bump,
    moonphaseColor: moon.color,
    moonphaseEmissive: moon.emissive,
    chapterRingColor: chapter.color,
    chapterRingEmissive: chapter.emissive,
    brandPlaqueColor,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
