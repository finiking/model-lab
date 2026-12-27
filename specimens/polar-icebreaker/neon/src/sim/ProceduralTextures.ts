import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context');
  }
  return [canvas, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates weathered polar red/black icebreaker hull side texture with
 * white boot-top waterline stripe, bow ice chevron, draft markings, and ice scuffs.
 */
export function createHullSideTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 512);
  const rand = seededRand(4219);

  // Upper hull: deep polar crimson-vermilion
  const upperGrad = ctx.createLinearGradient(0, 0, 0, 290);
  upperGrad.addColorStop(0, '#cf2a20');
  upperGrad.addColorStop(0.65, '#b82118');
  upperGrad.addColorStop(1, '#981a13');
  ctx.fillStyle = upperGrad;
  ctx.fillRect(0, 0, 1024, 292);

  // Subtle welded steel hull plate seams
  ctx.strokeStyle = 'rgba(20, 8, 8, 0.18)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x < 1024; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 292);
    ctx.stroke();
  }
  for (let y = 48; y < 290; y += 56) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Crisp white waterline boot-top stripe
  ctx.fillStyle = '#edf3f8';
  ctx.fillRect(0, 292, 1024, 18);

  // Lower reinforced ice-belt hull: matte charcoal-black armor steel
  const lowerGrad = ctx.createLinearGradient(0, 310, 0, 512);
  lowerGrad.addColorStop(0, '#181d25');
  lowerGrad.addColorStop(0.5, '#12161d');
  lowerGrad.addColorStop(1, '#0b0e13');
  ctx.fillStyle = lowerGrad;
  ctx.fillRect(0, 310, 1024, 202);

  // Heavy ice-scraping scuff marks near waterline and bow
  for (let i = 0; i < 420; i++) {
    const x = rand() * 1024;
    const y = 245 + rand() * 185;
    const len = 12 + rand() * 55;
    const alpha = 0.04 + rand() * 0.12;
    ctx.strokeStyle = y < 305 ? `rgba(230,242,250,${alpha})` : `rgba(140,175,205,${alpha * 0.85})`;
    ctx.lineWidth = 1 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (rand() - 0.5) * 6);
    ctx.stroke();
  }

  // Iconic polar icebreaker bow diagonal white stripe & hull insignia (bow is toward right u -> 1)
  ctx.save();
  ctx.fillStyle = '#f2f6fa';
  ctx.beginPath();
  ctx.moveTo(815, 292);
  ctx.lineTo(845, 292);
  ctx.lineTo(905, 95);
  ctx.lineTo(875, 95);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f0a629';
  ctx.beginPath();
  ctx.moveTo(852, 292);
  ctx.lineTo(866, 292);
  ctx.lineTo(926, 95);
  ctx.lineTo(912, 95);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Hull stencil lettering: ARKTIKA // 01
  ctx.fillStyle = '#f5f8fc';
  ctx.font = '700 34px "Helvetica Neue", Arial, sans-serif';
  ctx.letterSpacing = '3px';
  ctx.fillText('ARKTIKA', 610, 118);
  ctx.font = '700 18px monospace';
  ctx.fillStyle = 'rgba(245, 248, 252, 0.86)';
  ctx.fillText('NUCLEAR POLAR CLASS-1', 612, 146);

  // Hull draft markings at bow, midships, and stern
  const drawDraftScale = (baseX: number) => {
    ctx.fillStyle = '#f2f7fc';
    ctx.font = '700 14px monospace';
    const marks = ['12M', '11M', '10M', '9M', '8M', '7M'];
    marks.forEach((label, idx) => {
      const y = 215 + idx * 34;
      ctx.fillRect(baseX, y - 5, 16, 3);
      ctx.fillText(label, baseX + 20, y);
    });
  };
  drawDraftScale(920);
  drawDraftScale(492);
  drawDraftScale(84);

  // Plimsoll load line symbol midships
  ctx.strokeStyle = '#f2f7fc';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(465, 272, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(446, 272);
  ctx.lineTo(484, 272);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates stern Helipad surface texture with crisp yellow circle, bold "H" and safety striping.
 */
export function createHelipadTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  const rand = seededRand(8801);

  // Dark slate anti-slip steel deck
  ctx.fillStyle = '#242c36';
  ctx.fillRect(0, 0, 512, 512);

  // Fine grit anti-slip grain
  for (let i = 0; i < 4000; i++) {
    const v = 30 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgb(${v},${v + 6},${v + 12})`;
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  // Outer perimeter safety border
  ctx.strokeStyle = '#d9dee6';
  ctx.lineWidth = 8;
  ctx.strokeRect(20, 20, 472, 472);

  // Hazard corner chevrons
  ctx.strokeStyle = '#f2b705';
  ctx.lineWidth = 6;
  ctx.setLineDash([18, 12]);
  ctx.strokeRect(36, 36, 440, 440);
  ctx.setLineDash([]);

  // Helipad outer touchdown circle (golden yellow)
  ctx.strokeStyle = '#f5be18';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(256, 256, 174, 0, Math.PI * 2);
  ctx.stroke();

  // Inner white ring
  ctx.strokeStyle = 'rgba(240, 246, 252, 0.85)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(256, 256, 142, 0, Math.PI * 2);
  ctx.stroke();

  // Bold white "H"
  ctx.fillStyle = '#f4f8fc';
  ctx.fillRect(184, 152, 34, 208);
  ctx.fillRect(294, 152, 34, 208);
  ctx.fillRect(184, 238, 144, 34);

  // Subtle frost dusting on corners
  for (let i = 0; i < 650; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const dist = Math.hypot(x - 256, y - 256);
    if (dist > 175) {
      ctx.fillStyle = `rgba(225, 240, 255, ${0.05 + rand() * 0.14})`;
      ctx.beginPath();
      ctx.arc(x, y, 2 + rand() * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates warm lit cabin window strip (both color and emissive maps).
 */
export function createCabinWindowsTextures(): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const [cMap, ctxM] = createCanvas(512, 128);
  const [cEm, ctxE] = createCanvas(512, 128);
  const rand = seededRand(3104);

  // White steel bulkhead background
  ctxM.fillStyle = '#e7edf4';
  ctxM.fillRect(0, 0, 512, 128);

  // Emissive starts black
  ctxE.fillStyle = '#000000';
  ctxE.fillRect(0, 0, 512, 128);

  // Subtle top/bottom structural shadow trim
  ctxM.fillStyle = '#c4cfd9';
  ctxM.fillRect(0, 0, 512, 10);
  ctxM.fillRect(0, 118, 512, 10);

  const cols = 10;
  const padX = 14;
  const winW = (512 - padX * (cols + 1)) / cols;
  const winH = 54;
  const winY = 36;

  for (let i = 0; i < cols; i++) {
    const x = padX + i * (winW + padX);
    const lit = rand() > 0.22;
    const warmTone = rand();

    // Dark recessed frame
    ctxM.fillStyle = '#1b2430';
    ctxM.fillRect(x - 3, winY - 3, winW + 6, winH + 6);

    if (lit) {
      const topCol = warmTone > 0.45 ? '#ffd68a' : '#ffbe63';
      const botCol = warmTone > 0.45 ? '#f59e38' : '#e07a22';
      const gradM = ctxM.createLinearGradient(x, winY, x, winY + winH);
      gradM.addColorStop(0, topCol);
      gradM.addColorStop(1, botCol);
      ctxM.fillStyle = gradM;
      ctxM.fillRect(x, winY, winW, winH);

      const gradE = ctxE.createLinearGradient(x, winY, x, winY + winH);
      gradE.addColorStop(0, topCol);
      gradE.addColorStop(1, botCol);
      ctxE.fillStyle = gradE;
      ctxE.fillRect(x, winY, winW, winH);

      // Subtle window mullion bar
      ctxM.fillStyle = 'rgba(20, 26, 36, 0.55)';
      ctxM.fillRect(x + winW * 0.5 - 1, winY, 2, winH);
      ctxE.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctxE.fillRect(x + winW * 0.5 - 1, winY, 2, winH);
    } else {
      // Unlit reflective cold dark glass
      ctxM.fillStyle = '#1e3044';
      ctxM.fillRect(x, winY, winW, winH);
      ctxM.fillStyle = 'rgba(130, 175, 215, 0.25)';
      ctxM.fillRect(x + 2, winY + 2, winW * 0.4, winH * 0.35);
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const emissiveMap = new THREE.CanvasTexture(cEm);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.anisotropy = 4;

  return { map, emissiveMap };
}

/**
 * Generates procedural snow-crusted sea ice bump & roughness textures.
 */
export function createIceSurfaceTextures(): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const [cBump, ctxB] = createCanvas(512, 512);
  const [cRough, ctxR] = createCanvas(512, 512);
  const rand = seededRand(9012);

  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, 512, 512);

  ctxR.fillStyle = '#a8a8a8';
  ctxR.fillRect(0, 0, 512, 512);

  // Wind-carved Arctic sastrugi snow ridges
  for (let i = 0; i < 240; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const rx = 16 + rand() * 75;
    const ry = 6 + rand() * 24;
    const angle = (rand() - 0.5) * 0.35;
    const bright = rand() > 0.45 ? 165 + Math.floor(rand() * 75) : 55 + Math.floor(rand() * 65);

    ctxB.save();
    ctxB.translate(x, y);
    ctxB.rotate(angle);
    const g = ctxB.createRadialGradient(0, 0, 2, 0, 0, rx);
    g.addColorStop(0, `rgba(${bright},${bright},${bright},0.32)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctxB.fillStyle = g;
    ctxB.scale(1, ry / rx);
    ctxB.beginPath();
    ctxB.arc(0, 0, rx, 0, Math.PI * 2);
    ctxB.fill();
    ctxB.restore();

    // Smooth icy blue patches have lower roughness, snow drifts have higher roughness
    const rVal = bright > 140 ? 205 : 70;
    ctxR.save();
    ctxR.translate(x, y);
    ctxR.rotate(angle);
    const gr = ctxR.createRadialGradient(0, 0, 2, 0, 0, rx);
    gr.addColorStop(0, `rgba(${rVal},${rVal},${rVal},0.35)`);
    gr.addColorStop(1, 'rgba(168,168,168,0)');
    ctxR.fillStyle = gr;
    ctxR.scale(1, ry / rx);
    ctxR.beginPath();
    ctxR.arc(0, 0, rx, 0, Math.PI * 2);
    ctxR.fill();
    ctxR.restore();
  }

  // Fine crystalline micro-cracks
  ctxB.strokeStyle = 'rgba(30, 30, 30, 0.32)';
  ctxB.lineWidth = 1.2;
  for (let i = 0; i < 90; i++) {
    let x = rand() * 512;
    let y = rand() * 512;
    ctxB.beginPath();
    ctxB.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (rand() - 0.5) * 38;
      y += (rand() - 0.5) * 38;
      ctxB.lineTo(x, y);
    }
    ctxB.stroke();
  }

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1, 1);

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, 1);

  return { bumpMap, roughnessMap };
}

/**
 * Generates soft radial alpha sprite texture for ice spray, mist, steam, and snow particles.
 */
export function createSoftParticleTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.32, 'rgba(235, 248, 255, 0.82)');
  grad.addColorStop(0.68, 'rgba(195, 228, 248, 0.25)');
  grad.addColorStop(1, 'rgba(180, 220, 245, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
