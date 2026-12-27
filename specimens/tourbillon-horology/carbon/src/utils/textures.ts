import * as THREE from 'three';

export interface HorologyTextureSuite {
  bezelColorMap: THREE.CanvasTexture;
  bezelBumpMap: THREE.CanvasTexture;
  bezelLumeMap: THREE.CanvasTexture;
  geneveStripeBump: THREE.CanvasTexture;
  geneveStripeRoughness: THREE.CanvasTexture;
  perlageBump: THREE.CanvasTexture;
  circularGrainBump: THREE.CanvasTexture;
  aventurineColorMap: THREE.CanvasTexture;
  aventurineEmissiveMap: THREE.CanvasTexture;
  powerReserveMap: THREE.CanvasTexture;
  powerReserveLumeMap: THREE.CanvasTexture;
  casebackColorMap: THREE.CanvasTexture;
  casebackBumpMap: THREE.CanvasTexture;
}

function drawCurvedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  startAngleRad: number,
  charSpacingRad: number,
  invertBottom = false
): void {
  ctx.save();
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const angle = startAngleRad + (invertBottom ? -i * charSpacingRad : i * charSpacingRad);
    ctx.save();
    ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.rotate(angle + (invertBottom ? -Math.PI / 2 : Math.PI / 2));
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Generates all procedural horological surface textures in memory (zero external URLs).
 */
export function createHorologyTextures(): HorologyTextureSuite {
  // 1. TACHYMETER & MINUTE BEZEL MAPS (2048x2048)
  const bezelSize = 2048;
  const bezelCanvas = document.createElement('canvas');
  bezelCanvas.width = bezelSize;
  bezelCanvas.height = bezelSize;
  const bCtx = bezelCanvas.getContext('2d')!;

  const bezelBumpCanvas = document.createElement('canvas');
  bezelBumpCanvas.width = bezelSize;
  bezelBumpCanvas.height = bezelSize;
  const bbCtx = bezelBumpCanvas.getContext('2d')!;

  const bezelLumeCanvas = document.createElement('canvas');
  bezelLumeCanvas.width = bezelSize;
  bezelLumeCanvas.height = bezelSize;
  const blCtx = bezelLumeCanvas.getContext('2d')!;

  const cx = bezelSize / 2;
  const cy = bezelSize / 2;

  // Base 18k 5N Rose Gold satin brushed tone
  bCtx.fillStyle = '#dba078';
  bCtx.fillRect(0, 0, bezelSize, bezelSize);
  bbCtx.fillStyle = '#c8c8c8';
  bbCtx.fillRect(0, 0, bezelSize, bezelSize);
  blCtx.fillStyle = '#000000';
  blCtx.fillRect(0, 0, bezelSize, bezelSize);

  // Fine radial circular satin brush lines on bezel
  for (let r = 740; r <= 1005; r += 2) {
    const tone = 195 + Math.sin(r * 0.85) * 14 + (Math.random() - 0.5) * 18;
    bbCtx.strokeStyle = `rgb(${tone},${tone},${tone})`;
    bbCtx.lineWidth = 1.6;
    bbCtx.beginPath();
    bbCtx.arc(cx, cy, r, 0, Math.PI * 2);
    bbCtx.stroke();

    bCtx.strokeStyle =
      tone > 200 ? 'rgba(255, 226, 202, 0.14)' : 'rgba(130, 78, 46, 0.12)';
    bCtx.lineWidth = 1.5;
    bCtx.beginPath();
    bCtx.arc(cx, cy, r, 0, Math.PI * 2);
    bCtx.stroke();
  }

  // Inner railway minute / 1/5th-second track (r = 790..826)
  for (let i = 0; i < 300; i++) {
    const angle = -Math.PI / 2 + (i / 300) * Math.PI * 2;
    const isHour = i % 25 === 0;
    const isMin = i % 5 === 0;
    const r0 = 786;
    const r1 = isHour ? 824 : isMin ? 812 : 800;
    const lw = isHour ? 4.5 : isMin ? 2.6 : 1.4;

    bCtx.strokeStyle = '#231610';
    bCtx.lineWidth = lw;
    bCtx.beginPath();
    bCtx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
    bCtx.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
    bCtx.stroke();

    bbCtx.strokeStyle = '#383838';
    bbCtx.lineWidth = lw + 1;
    bbCtx.beginPath();
    bbCtx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
    bbCtx.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
    bbCtx.stroke();

    if (isHour) {
      blCtx.strokeStyle = '#18ffd6';
      blCtx.lineWidth = 4.2;
      blCtx.beginPath();
      blCtx.moveTo(cx + Math.cos(angle) * 788, cy + Math.sin(angle) * 788);
      blCtx.lineTo(cx + Math.cos(angle) * 818, cy + Math.sin(angle) * 818);
      blCtx.stroke();
    }
  }

  // Authentic Tachymeter Reciprocal Scale: theta_deg = 21600 / speed (clockwise from 12 o'clock = -PI/2)
  const tachyValues = [
    500, 400, 350, 300, 260, 240, 220, 200, 180, 170, 160, 150, 140, 130, 120,
    110, 100, 95, 90, 85, 80, 75, 70, 65, 60,
  ];
  bCtx.font = '700 28px "SF Pro Display", "Helvetica Neue", Arial, sans-serif';
  bCtx.textAlign = 'center';
  bCtx.textBaseline = 'middle';
  bbCtx.font = bCtx.font;
  bbCtx.textAlign = 'center';
  bbCtx.textBaseline = 'middle';
  blCtx.font = bCtx.font;
  blCtx.textAlign = 'center';
  blCtx.textBaseline = 'middle';

  for (const val of tachyValues) {
    const deg = val === 60 ? 0 : (360 * 60) / val;
    const angle = -Math.PI / 2 + (deg * Math.PI) / 180;
    const tickInner = 918;
    const tickOuter = 948;

    bCtx.strokeStyle = '#1d120d';
    bCtx.lineWidth = 4.0;
    bCtx.beginPath();
    bCtx.moveTo(cx + Math.cos(angle) * tickInner, cy + Math.sin(angle) * tickInner);
    bCtx.lineTo(cx + Math.cos(angle) * tickOuter, cy + Math.sin(angle) * tickOuter);
    bCtx.stroke();

    bbCtx.strokeStyle = '#242424';
    bbCtx.lineWidth = 5.0;
    bbCtx.beginPath();
    bbCtx.moveTo(cx + Math.cos(angle) * tickInner, cy + Math.sin(angle) * tickInner);
    bbCtx.lineTo(cx + Math.cos(angle) * tickOuter, cy + Math.sin(angle) * tickOuter);
    bbCtx.stroke();

    // Accent dot at major speeds
    const isCardinal = val === 60 || val === 120 || val === 240 || val === 500;
    if (isCardinal) {
      bCtx.fillStyle = '#b01835';
      bCtx.beginPath();
      bCtx.arc(cx + Math.cos(angle) * 958, cy + Math.sin(angle) * 958, 6.5, 0, Math.PI * 2);
      bCtx.fill();

      blCtx.fillStyle = '#26ffbe';
      blCtx.beginPath();
      blCtx.arc(cx + Math.cos(angle) * 958, cy + Math.sin(angle) * 958, 7.5, 0, Math.PI * 2);
      blCtx.fill();
    }

    // Engraved speed numeral
    const labelR = 882;
    const lx = cx + Math.cos(angle) * labelR;
    const ly = cy + Math.sin(angle) * labelR;

    const flipText = angle > 0 && angle < Math.PI;
    const rot = angle + (flipText ? -Math.PI / 2 : Math.PI / 2);

    bCtx.save();
    bCtx.translate(lx, ly);
    bCtx.rotate(rot);
    bCtx.fillStyle = '#1e120c';
    bCtx.fillText(String(val), 0, 0);
    bCtx.restore();

    bbCtx.save();
    bbCtx.translate(lx, ly);
    bbCtx.rotate(rot);
    bbCtx.fillStyle = '#282828';
    bbCtx.fillText(String(val), 0, 0);
    bbCtx.restore();

    if (isCardinal) {
      blCtx.save();
      blCtx.translate(lx, ly);
      blCtx.rotate(rot);
      blCtx.fillStyle = '#18ffd6';
      blCtx.fillText(String(val), 0, 0);
      blCtx.restore();
    }
  }

  // Curved "TACHYMETER" title between 12:15 and 1:15 (around -82° to -52°)
  bCtx.fillStyle = '#1e120c';
  bCtx.font = '700 26px "SF Pro Display", "Helvetica Neue", Arial, sans-serif';
  drawCurvedText(bCtx, 'TACHYMETER', cx, cy, 885, -Math.PI / 2 + 0.14, 0.045, false);
  bbCtx.fillStyle = '#262626';
  bbCtx.font = bCtx.font;
  drawCurvedText(bbCtx, 'TACHYMETER', cx, cy, 885, -Math.PI / 2 + 0.14, 0.045, false);
  blCtx.fillStyle = '#18ffd6';
  blCtx.font = bCtx.font;
  drawCurvedText(blCtx, 'TACHYMETER', cx, cy, 885, -Math.PI / 2 + 0.14, 0.045, false);

  const bezelColorMap = new THREE.CanvasTexture(bezelCanvas);
  bezelColorMap.colorSpace = THREE.SRGBColorSpace;
  bezelColorMap.anisotropy = 8;

  const bezelBumpMap = new THREE.CanvasTexture(bezelBumpCanvas);
  bezelBumpMap.anisotropy = 8;

  const bezelLumeMap = new THREE.CanvasTexture(bezelLumeCanvas);
  bezelLumeMap.colorSpace = THREE.SRGBColorSpace;
  bezelLumeMap.anisotropy = 8;

  // 2. CÔTES DE GENÈVE (GENEVA STRIPES) TEXTURE (1024x1024)
  const gSize = 1024;
  const gBumpCanvas = document.createElement('canvas');
  gBumpCanvas.width = gSize;
  gBumpCanvas.height = gSize;
  const gbCtx = gBumpCanvas.getContext('2d')!;

  const gRoughCanvas = document.createElement('canvas');
  gRoughCanvas.width = gSize;
  gRoughCanvas.height = gSize;
  const grCtx = gRoughCanvas.getContext('2d')!;

  const stripeCount = 14;
  const stripeWidth = gSize / stripeCount;

  for (let x = 0; x < gSize; x++) {
    const localU = (x % stripeWidth) / stripeWidth;
    // Asymmetric Swiss abrasive wheel wave profile + crisp border rib
    const wave = Math.sin(localU * Math.PI);
    const borderGroove = localU < 0.035 || localU > 0.965 ? -0.32 : 0;
    const fineGrain = Math.sin(x * 1.9) * 0.06;
    const bumpVal = Math.max(0, Math.min(255, Math.round(135 + wave * 88 + borderGroove * 110 + fineGrain * 40)));
    const roughVal = Math.max(25, Math.min(220, Math.round(78 - wave * 34 + (borderGroove < 0 ? 65 : 0))));

    gbCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
    gbCtx.fillRect(x, 0, 1, gSize);

    grCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
    grCtx.fillRect(x, 0, 1, gSize);
  }

  // Subtle longitudinal abrasive brush streaks along each Geneva band
  for (let i = 0; i < 2400; i++) {
    const sx = Math.random() * gSize;
    const sy = Math.random() * gSize;
    const len = 60 + Math.random() * 190;
    gbCtx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    gbCtx.lineWidth = 1;
    gbCtx.beginPath();
    gbCtx.moveTo(sx, sy);
    gbCtx.lineTo(sx + (Math.random() - 0.5) * 3, sy + len);
    gbCtx.stroke();
  }

  const geneveStripeBump = new THREE.CanvasTexture(gBumpCanvas);
  geneveStripeBump.wrapS = THREE.RepeatWrapping;
  geneveStripeBump.wrapT = THREE.RepeatWrapping;
  geneveStripeBump.repeat.set(2.2, 2.2);
  geneveStripeBump.anisotropy = 8;

  const geneveStripeRoughness = new THREE.CanvasTexture(gRoughCanvas);
  geneveStripeRoughness.wrapS = THREE.RepeatWrapping;
  geneveStripeRoughness.wrapT = THREE.RepeatWrapping;
  geneveStripeRoughness.repeat.set(2.2, 2.2);
  geneveStripeRoughness.anisotropy = 8;

  // 3. PERLAGE (CIRCULAR GRAINING ROSETTES) FOR MAINPLATE (512x512)
  const pSize = 512;
  const pCanvas = document.createElement('canvas');
  pCanvas.width = pSize;
  pCanvas.height = pSize;
  const pCtx = pCanvas.getContext('2d')!;
  pCtx.fillStyle = '#8a8a8a';
  pCtx.fillRect(0, 0, pSize, pSize);

  const step = 32;
  for (let row = -1; row <= pSize / step + 1; row++) {
    for (let col = -1; col <= pSize / step + 1; col++) {
      const px = col * step + (row % 2 === 0 ? 0 : step * 0.5);
      const py = row * (step * 0.72);
      for (let r = 4; r <= 22; r += 3) {
        const v = 135 + Math.sin(r * 0.9) * 50;
        pCtx.strokeStyle = `rgba(${v},${v},${v},0.48)`;
        pCtx.lineWidth = 1.4;
        pCtx.beginPath();
        pCtx.arc(px, py, r, 0, Math.PI * 2);
        pCtx.stroke();
      }
    }
  }
  const perlageBump = new THREE.CanvasTexture(pCanvas);
  perlageBump.wrapS = THREE.RepeatWrapping;
  perlageBump.wrapT = THREE.RepeatWrapping;
  perlageBump.repeat.set(4, 4);

  // 4. CIRCULAR SATIN / SNAILING FOR BRASS & RATCHET WHEELS (512x512)
  const cSize = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = cSize;
  cCanvas.height = cSize;
  const cCtx = cCanvas.getContext('2d')!;
  cCtx.fillStyle = '#9e9e9e';
  cCtx.fillRect(0, 0, cSize, cSize);
  for (let r = 6; r < cSize * 0.5; r += 2) {
    const val = Math.round(145 + Math.sin(r * 1.3) * 42 + (Math.random() - 0.5) * 20);
    cCtx.strokeStyle = `rgb(${val},${val},${val})`;
    cCtx.lineWidth = 1.5;
    cCtx.beginPath();
    cCtx.arc(cSize / 2, cSize / 2, r, 0, Math.PI * 2);
    cCtx.stroke();
  }
  const circularGrainBump = new THREE.CanvasTexture(cCanvas);
  circularGrainBump.anisotropy = 4;

  // 5. AVENTURINE STARRY MOONPHASE SKY TEXTURE (1024x1024)
  const aSize = 1024;
  const avCanvas = document.createElement('canvas');
  avCanvas.width = aSize;
  avCanvas.height = aSize;
  const avCtx = avCanvas.getContext('2d')!;

  const avEmissiveCanvas = document.createElement('canvas');
  avEmissiveCanvas.width = aSize;
  avEmissiveCanvas.height = aSize;
  const aveCtx = avEmissiveCanvas.getContext('2d')!;

  const grad = avCtx.createRadialGradient(
    aSize * 0.5,
    aSize * 0.5,
    40,
    aSize * 0.5,
    aSize * 0.5,
    aSize * 0.52
  );
  grad.addColorStop(0, '#0a193b');
  grad.addColorStop(0.65, '#061029');
  grad.addColorStop(1, '#030714');
  avCtx.fillStyle = grad;
  avCtx.fillRect(0, 0, aSize, aSize);

  aveCtx.fillStyle = '#000000';
  aveCtx.fillRect(0, 0, aSize, aSize);

  // Deterministic pseudo-random generator so aventurine sparkles are crisp and repeatable
  let seed = 42019;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Fine copper/goldstone aventurine micro-flecks
  for (let i = 0; i < 1400; i++) {
    const x = rand() * aSize;
    const y = rand() * aSize;
    const sz = 0.6 + rand() * 1.9;
    const palette = rand();
    if (palette < 0.55) {
      avCtx.fillStyle = `rgba(232, 168, 108, ${0.22 + rand() * 0.55})`;
    } else if (palette < 0.85) {
      avCtx.fillStyle = `rgba(148, 198, 255, ${0.2 + rand() * 0.5})`;
    } else {
      avCtx.fillStyle = `rgba(255, 236, 195, ${0.35 + rand() * 0.6})`;
    }
    avCtx.beginPath();
    avCtx.arc(x, y, sz, 0, Math.PI * 2);
    avCtx.fill();
  }

  // Luminous constellation stars (glow brightly in Nocturnal Super-LumiNova mode!)
  for (let i = 0; i < 85; i++) {
    const angle = rand() * Math.PI * 2;
    const rad = 75 + rand() * 395;
    const sx = aSize * 0.5 + Math.cos(angle) * rad;
    const sy = aSize * 0.5 + Math.sin(angle) * rad;
    const r = 2.2 + rand() * 4.4;

    // 4-point horological star flare
    avCtx.fillStyle = '#fff5dc';
    avCtx.beginPath();
    avCtx.arc(sx, sy, r, 0, Math.PI * 2);
    avCtx.fill();

    aveCtx.fillStyle = i % 3 === 0 ? '#24ffd8' : '#aeeeff';
    aveCtx.beginPath();
    aveCtx.arc(sx, sy, r * 1.35, 0, Math.PI * 2);
    aveCtx.fill();

    if (r > 4.2) {
      avCtx.strokeStyle = 'rgba(255,244,214,0.8)';
      avCtx.lineWidth = 1.4;
      avCtx.beginPath();
      avCtx.moveTo(sx - r * 2.5, sy);
      avCtx.lineTo(sx + r * 2.5, sy);
      avCtx.moveTo(sx, sy - r * 2.5);
      avCtx.lineTo(sx, sy + r * 2.5);
      avCtx.stroke();

      aveCtx.strokeStyle = '#18ffd6';
      aveCtx.lineWidth = 1.8;
      aveCtx.beginPath();
      aveCtx.moveTo(sx - r * 2.8, sy);
      aveCtx.lineTo(sx + r * 2.8, sy);
      aveCtx.moveTo(sx, sy - r * 2.8);
      aveCtx.lineTo(sx, sy + r * 2.8);
      aveCtx.stroke();
    }
  }

  const aventurineColorMap = new THREE.CanvasTexture(avCanvas);
  aventurineColorMap.colorSpace = THREE.SRGBColorSpace;
  const aventurineEmissiveMap = new THREE.CanvasTexture(avEmissiveCanvas);
  aventurineEmissiveMap.colorSpace = THREE.SRGBColorSpace;

  // 6. POWER RESERVE SECTOR SCALE PLATE (512x512)
  const prCanvas = document.createElement('canvas');
  prCanvas.width = 512;
  prCanvas.height = 512;
  const prCtx = prCanvas.getContext('2d')!;

  const prLumeCanvas = document.createElement('canvas');
  prLumeCanvas.width = 512;
  prLumeCanvas.height = 512;
  const prlCtx = prLumeCanvas.getContext('2d')!;

  prCtx.fillStyle = '#181c24';
  prCtx.fillRect(0, 0, 512, 512);
  prlCtx.fillStyle = '#000000';
  prlCtx.fillRect(0, 0, 512, 512);

  // Arc graduations from -55 deg to +55 deg around center (256, 256)
  const prCenter = 256;
  const arcStart = -0.95;
  const arcEnd = 0.95;

  // Red low-reserve warning arc segment near 0H
  prCtx.strokeStyle = '#d92648';
  prCtx.lineWidth = 14;
  prCtx.beginPath();
  prCtx.arc(prCenter, prCenter, 196, arcStart, arcStart + 0.34);
  prCtx.stroke();

  prCtx.strokeStyle = '#e6c3a5';
  prCtx.lineWidth = 5;
  prCtx.beginPath();
  prCtx.arc(prCenter, prCenter, 196, arcStart + 0.34, arcEnd);
  prCtx.stroke();

  const marks = ['0', '24', '48', '72H'];
  prCtx.font = '700 32px "SF Pro Display", Arial, sans-serif';
  prCtx.textAlign = 'center';
  prCtx.textBaseline = 'middle';
  prlCtx.font = prCtx.font;
  prlCtx.textAlign = 'center';
  prlCtx.textBaseline = 'middle';

  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const ang = arcStart + t * (arcEnd - arcStart);
    const major = i % 4 === 0;
    const r0 = major ? 168 : 180;
    const r1 = 212;
    prCtx.strokeStyle = i <= 2 ? '#ff385c' : '#f5dcc4';
    prCtx.lineWidth = major ? 6 : 3;
    prCtx.beginPath();
    prCtx.moveTo(prCenter + Math.cos(ang) * r0, prCenter + Math.sin(ang) * r0);
    prCtx.lineTo(prCenter + Math.cos(ang) * r1, prCenter + Math.sin(ang) * r1);
    prCtx.stroke();

    if (major) {
      const idx = i / 4;
      const tx = prCenter + Math.cos(ang) * 134;
      const ty = prCenter + Math.sin(ang) * 134;
      prCtx.fillStyle = idx === 0 ? '#ff4769' : '#f7e4d0';
      prCtx.fillText(marks[idx], tx, ty);

      prlCtx.fillStyle = idx === 0 ? '#ff3b6b' : '#18ffd6';
      prlCtx.fillText(marks[idx], tx, ty);
    }
  }

  const powerReserveMap = new THREE.CanvasTexture(prCanvas);
  powerReserveMap.colorSpace = THREE.SRGBColorSpace;
  const powerReserveLumeMap = new THREE.CanvasTexture(prLumeCanvas);
  powerReserveLumeMap.colorSpace = THREE.SRGBColorSpace;

  // 7. CASEBACK HALLMARK ENGRAVINGS (1024x1024)
  const cbSize = 1024;
  const cbCanvas = document.createElement('canvas');
  cbCanvas.width = cbSize;
  cbCanvas.height = cbSize;
  const cbCtx = cbCanvas.getContext('2d')!;

  const cbBumpCanvas = document.createElement('canvas');
  cbBumpCanvas.width = cbSize;
  cbBumpCanvas.height = cbSize;
  const cbbCtx = cbBumpCanvas.getContext('2d')!;

  cbCtx.fillStyle = '#8b929e';
  cbCtx.fillRect(0, 0, cbSize, cbSize);
  cbbCtx.fillStyle = '#b8b8b8';
  cbbCtx.fillRect(0, 0, cbSize, cbSize);

  for (let r = 340; r < 500; r += 2) {
    const v = 135 + Math.sin(r * 1.1) * 16;
    cbCtx.strokeStyle = `rgb(${v},${v + 3},${v + 8})`;
    cbCtx.lineWidth = 1.5;
    cbCtx.beginPath();
    cbCtx.arc(512, 512, r, 0, Math.PI * 2);
    cbCtx.stroke();
  }

  const hallmark =
    'CHRONO ASTRA GENEVE  •  CALIBRE CA-01 TRI-AXIAL  •  28,800 VPH  •  47 RUBIES  •  TI-5N  •  ';
  cbCtx.fillStyle = '#1d222b';
  cbCtx.font = '700 24px "SF Pro Display", Arial, sans-serif';
  cbCtx.textAlign = 'center';
  cbCtx.textBaseline = 'middle';
  drawCurvedText(cbCtx, hallmark, 512, 512, 434, -Math.PI / 2, (Math.PI * 2) / hallmark.length);

  cbbCtx.fillStyle = '#303030';
  cbbCtx.font = cbCtx.font;
  cbbCtx.textAlign = 'center';
  cbbCtx.textBaseline = 'middle';
  drawCurvedText(cbbCtx, hallmark, 512, 512, 434, -Math.PI / 2, (Math.PI * 2) / hallmark.length);

  const casebackColorMap = new THREE.CanvasTexture(cbCanvas);
  casebackColorMap.colorSpace = THREE.SRGBColorSpace;
  const casebackBumpMap = new THREE.CanvasTexture(cbBumpCanvas);

  return {
    bezelColorMap,
    bezelBumpMap,
    bezelLumeMap,
    geneveStripeBump,
    geneveStripeRoughness,
    perlageBump,
    circularGrainBump,
    aventurineColorMap,
    aventurineEmissiveMap,
    powerReserveMap,
    powerReserveLumeMap,
    casebackColorMap,
    casebackBumpMap,
  };
}

/**
 * Generates a high-contrast Swiss macro watch photography studio reflection environment
 * via PMREMGenerator (zero external HDRI files!).
 */
export function createStudioEnvironment(gl: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(gl);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#090b10');

  // Overhead primary watchmaker softbox (creamy warm highlight across sapphire dome & rose gold)
  const keySoftbox = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 10),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 3.85, 3.45), side: THREE.DoubleSide })
  );
  keySoftbox.position.set(-4.5, 9.5, 4.5);
  keySoftbox.lookAt(0, 0, 0);
  envScene.add(keySoftbox);

  // Secondary platinum specular strip (razor-sharp bevel highlights on titanium & Côtes de Genève)
  const rimStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 3.4),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(3.1, 3.55, 4.3), side: THREE.DoubleSide })
  );
  rimStrip.position.set(8.5, 5.2, -5.5);
  rimStrip.lookAt(0, 0, 0);
  envScene.add(rimStrip);

  // Warm rose-amber side reflector card
  const warmCard = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 7),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.65, 1.15), side: THREE.DoubleSide })
  );
  warmCard.position.set(-9.0, 2.2, -3.5);
  warmCard.lookAt(0, 0, 0);
  envScene.add(warmCard);

  // Front macro fill strip (catches gear teeth & blued screw heads)
  const frontStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 2.2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 2.6, 2.8), side: THREE.DoubleSide })
  );
  frontStrip.position.set(1.5, 3.6, 9.5);
  frontStrip.lookAt(0, 0, 0);
  envScene.add(frontStrip);

  // Lower exhibition bounce disk (illuminates caseback & lower tourbillon cages)
  const lowerBounce = new THREE.Mesh(
    new THREE.CircleGeometry(10, 32),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 1.05, 1.3), side: THREE.DoubleSide })
  );
  lowerBounce.position.set(0, -8.5, 0);
  lowerBounce.rotation.x = -Math.PI / 2;
  envScene.add(lowerBounce);

  const renderTarget = pmrem.fromScene(envScene, 0.03);
  pmrem.dispose();

  // Dispose temporary scene geometries/materials
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (obj.material instanceof THREE.Material) obj.material.dispose();
    }
  });

  return renderTarget.texture;
}
