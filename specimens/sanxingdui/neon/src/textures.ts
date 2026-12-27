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

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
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
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextureSet {
  bronzeColor: THREE.CanvasTexture;
  bronzeBump: THREE.CanvasTexture;
  bronzeRoughness: THREE.CanvasTexture;
  goldColor: THREE.CanvasTexture;
  goldBump: THREE.CanvasTexture;
  goldRoughness: THREE.CanvasTexture;
  soilStrataColor: THREE.CanvasTexture;
  soilStrataBump: THREE.CanvasTexture;
  pitFloorColor: THREE.CanvasTexture;
  pitFloorBump: THREE.CanvasTexture;
  ivoryColor: THREE.CanvasTexture;
  ivoryBump: THREE.CanvasTexture;
  jadeColor: THREE.CanvasTexture;
  obsidianColor: THREE.CanvasTexture;
  obsidianBump: THREE.CanvasTexture;
  plinthMeanderBump: THREE.CanvasTexture;
  stakeTags: THREE.CanvasTexture[];
  plaques: {
    goldMask: THREE.CanvasTexture;
    eyeMask: THREE.CanvasTexture;
    mainTitle: THREE.CanvasTexture;
    pitDepth: THREE.CanvasTexture;
  };
}

function makeBronzeTextures(): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const [cCol, ctxCol] = createCanvas(size, size);
  const [cBump, ctxBump] = createCanvas(size, size);
  const [cRough, ctxRough] = createCanvas(size, size);
  const rand = mulberry32(1200);

  // Base aged Sanxingdui bronze-patina tone (rich turquoise-malachite & antique olive bronze)
  ctxCol.fillStyle = '#4e6c60';
  ctxCol.fillRect(0, 0, size, size);

  ctxBump.fillStyle = '#808080';
  ctxBump.fillRect(0, 0, size, size);

  ctxRough.fillStyle = '#828282';
  ctxRough.fillRect(0, 0, size, size);

  // Mottled bronze oxidation undertones
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 58;
    const kind = rand();
    const grad = ctxCol.createRadialGradient(x, y, 1, x, y, r);
    if (kind < 0.46) {
      // Malachite / turquoise verdigris patina bloom
      grad.addColorStop(0, 'rgba(96, 174, 152, 0.52)');
      grad.addColorStop(0.55, 'rgba(66, 134, 118, 0.28)');
      grad.addColorStop(1, 'rgba(66, 134, 118, 0)');
      ctxRough.fillStyle = 'rgba(205, 205, 205, 0.22)';
    } else if (kind < 0.80) {
      // Warm oxidized antique golden-bronze ridges
      grad.addColorStop(0, 'rgba(162, 132, 76, 0.44)');
      grad.addColorStop(0.6, 'rgba(112, 92, 54, 0.22)');
      grad.addColorStop(1, 'rgba(112, 92, 54, 0)');
      ctxRough.fillStyle = 'rgba(105, 105, 105, 0.22)';
    } else {
      // Deep mineral patina crevice
      grad.addColorStop(0, 'rgba(38, 72, 65, 0.44)');
      grad.addColorStop(1, 'rgba(38, 72, 65, 0)');
      ctxRough.fillStyle = 'rgba(225, 225, 225, 0.24)';
    }
    ctxCol.fillStyle = grad;
    ctxCol.beginPath();
    ctxCol.arc(x, y, r, 0, Math.PI * 2);
    ctxCol.fill();

    ctxRough.beginPath();
    ctxRough.arc(x, y, r * 0.85, 0, Math.PI * 2);
    ctxRough.fill();
  }

  // Subtle Shu cloud-scroll / casting band reliefs
  ctxBump.strokeStyle = 'rgba(220, 220, 220, 0.24)';
  ctxBump.lineWidth = 2.2;
  ctxCol.strokeStyle = 'rgba(148, 128, 82, 0.18)';
  ctxCol.lineWidth = 1.6;
  for (let row = 0; row < 8; row++) {
    const y0 = row * 64 + 32;
    for (let col = 0; col < 8; col++) {
      const x0 = col * 64 + 32;
      ctxBump.beginPath();
      ctxBump.arc(x0, y0, 18, 0, Math.PI * 1.45);
      ctxBump.stroke();
      ctxCol.beginPath();
      ctxCol.arc(x0, y0, 18, 0, Math.PI * 1.45);
      ctxCol.stroke();

      ctxBump.beginPath();
      ctxBump.arc(x0 + 8, y0 + 6, 9, Math.PI * 0.4, Math.PI * 1.85);
      ctxBump.stroke();
    }
  }

  // Fine sand-casting grain & patina specks
  for (let i = 0; i < 3600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 0.8 + rand() * 2.2;
    const bright = rand() > 0.5;
    ctxBump.fillStyle = bright ? 'rgba(205,205,205,0.22)' : 'rgba(55,55,55,0.24)';
    ctxBump.fillRect(x, y, s, s);
    if (rand() < 0.35) {
      ctxCol.fillStyle = bright
        ? 'rgba(110, 178, 156, 0.22)'
        : 'rgba(155, 128, 70, 0.16)';
      ctxCol.fillRect(x, y, s * 1.2, s * 1.2);
    }
  }

  return {
    color: finalizeTexture(cCol, 2, 2, true),
    bump: finalizeTexture(cBump, 2, 2, false),
    roughness: finalizeTexture(cRough, 2, 2, false),
  };
}

function makeGoldFoilTextures(): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const [cCol, ctxCol] = createCanvas(size, size);
  const [cBump, ctxBump] = createCanvas(size, size);
  const [cRough, ctxRough] = createCanvas(size, size);
  const rand = mulberry32(2400);

  // Rich 24K hammered Sanxingdui gold foil base
  const bg = ctxCol.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#eab949');
  bg.addColorStop(0.5, '#f4cf6a');
  bg.addColorStop(1, '#d8a234');
  ctxCol.fillStyle = bg;
  ctxCol.fillRect(0, 0, size, size);

  ctxBump.fillStyle = '#808080';
  ctxBump.fillRect(0, 0, size, size);
  ctxRough.fillStyle = '#484848';
  ctxRough.fillRect(0, 0, size, size);

  // Hammered planishing dimples (锤揲痕)
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 16;

    const gBump = ctxBump.createRadialGradient(x, y, 0, x, y, r);
    gBump.addColorStop(0, 'rgba(65, 65, 65, 0.35)');
    gBump.addColorStop(0.75, 'rgba(150, 150, 150, 0.20)');
    gBump.addColorStop(1, 'rgba(128, 128, 128, 0)');
    ctxBump.fillStyle = gBump;
    ctxBump.beginPath();
    ctxBump.arc(x, y, r, 0, Math.PI * 2);
    ctxBump.fill();

    const gCol = ctxCol.createRadialGradient(x, y, 0, x, y, r);
    gCol.addColorStop(
      0,
      rand() > 0.5 ? 'rgba(255, 232, 148, 0.20)' : 'rgba(182, 128, 32, 0.16)'
    );
    gCol.addColorStop(1, 'rgba(230, 185, 70, 0)');
    ctxCol.fillStyle = gCol;
    ctxCol.beginPath();
    ctxCol.arc(x, y, r, 0, Math.PI * 2);
    ctxCol.fill();

    ctxRough.fillStyle =
      rand() > 0.5 ? 'rgba(92,92,92,0.18)' : 'rgba(55,55,55,0.18)';
    ctxRough.beginPath();
    ctxRough.arc(x, y, r * 0.7, 0, Math.PI * 2);
    ctxRough.fill();
  }

  // Subtle fine burnishing brush lines
  ctxCol.strokeStyle = 'rgba(255, 240, 180, 0.12)';
  ctxCol.lineWidth = 1;
  for (let i = 0; i < 180; i++) {
    const y = rand() * size;
    ctxCol.beginPath();
    ctxCol.moveTo(0, y);
    ctxCol.lineTo(size, y + (rand() - 0.5) * 14);
    ctxCol.stroke();
  }

  return {
    color: finalizeTexture(cCol, 1, 1, true),
    bump: finalizeTexture(cBump, 1, 1, false),
    roughness: finalizeTexture(cRough, 1, 1, false),
  };
}

function makeSoilStrataTextures(): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const [cCol, ctxCol] = createCanvas(w, h);
  const [cBump, ctxBump] = createCanvas(w, h);
  const rand = mulberry32(8842);

  // Layer 1 (0..24%): 耕土层 Cultivated Sichuan basin dark loam
  // Layer 2 (24..58%): 灰褐淤泥层 Grey-brown alluvial silt
  // Layer 3 (58..100%): 商代祭祀坑填土 Shang sacrificial pit rammed terracotta-ochre earth
  const drawWavyBand = (
    ctx: CanvasRenderingContext2D,
    yTop: number,
    yBot: number,
    fill: string | CanvasGradient,
    amp = 9
  ) => {
    ctx.beginPath();
    ctx.moveTo(0, yTop);
    for (let x = 0; x <= w; x += 32) {
      const wave =
        Math.sin((x / w) * Math.PI * 4) * amp +
        Math.cos((x / w) * Math.PI * 10) * (amp * 0.45);
      ctx.lineTo(x, yTop + wave);
    }
    ctx.lineTo(w, yBot);
    ctx.lineTo(0, yBot);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  // Base fill (Layer 1)
  const g1 = ctxCol.createLinearGradient(0, 0, 0, h * 0.28);
  g1.addColorStop(0, '#443b31');
  g1.addColorStop(1, '#52473a');
  ctxCol.fillStyle = g1;
  ctxCol.fillRect(0, 0, w, h);

  // Layer 2
  const g2 = ctxCol.createLinearGradient(0, h * 0.22, 0, h * 0.6);
  g2.addColorStop(0, '#6a6357');
  g2.addColorStop(0.5, '#7c7364');
  g2.addColorStop(1, '#635a4d');
  drawWavyBand(ctxCol, h * 0.23, h, g2, 8);

  // Layer 3 (Sacrificial Pit Shang Fill)
  const g3 = ctxCol.createLinearGradient(0, h * 0.55, 0, h);
  g3.addColorStop(0, '#855c40');
  g3.addColorStop(0.45, '#764e35');
  g3.addColorStop(0.85, '#5d3e2b');
  g3.addColorStop(1, '#4a3122');
  drawWavyBand(ctxCol, h * 0.56, h, g3, 11);

  ctxBump.fillStyle = '#808080';
  ctxBump.fillRect(0, 0, w, h);

  // Fine sedimentary horizontal laminations
  for (let i = 0; i < 95; i++) {
    const y = rand() * h;
    ctxCol.strokeStyle =
      y < h * 0.23
        ? 'rgba(42, 34, 26, 0.26)'
        : y < h * 0.56
          ? 'rgba(162, 150, 128, 0.20)'
          : 'rgba(176, 118, 76, 0.22)';
    ctxCol.lineWidth = 1 + rand() * 3.2;
    ctxCol.beginPath();
    ctxCol.moveTo(0, y);
    for (let x = 0; x <= w; x += 64) {
      ctxCol.lineTo(x, y + Math.sin(x * 0.015 + i) * 4);
    }
    ctxCol.stroke();

    ctxBump.strokeStyle = rand() > 0.5 ? 'rgba(185,185,185,0.22)' : 'rgba(65,65,65,0.22)';
    ctxBump.lineWidth = 1.5;
    ctxBump.beginPath();
    ctxBump.moveTo(0, y);
    ctxBump.lineTo(w, y);
    ctxBump.stroke();
  }

  // Crisp boundary lines between strata (archaeologist trowel-etched strata lines)
  const drawBoundary = (yPos: number) => {
    ctxCol.strokeStyle = 'rgba(28, 22, 17, 0.55)';
    ctxCol.lineWidth = 2.4;
    ctxCol.beginPath();
    for (let x = 0; x <= w; x += 24) {
      const yy = yPos + Math.sin((x / w) * Math.PI * 4) * 9;
      if (x === 0) ctxCol.moveTo(x, yy);
      else ctxCol.lineTo(x, yy);
    }
    ctxCol.stroke();

    ctxBump.strokeStyle = 'rgba(30,30,30,0.65)';
    ctxBump.lineWidth = 3;
    ctxBump.beginPath();
    for (let x = 0; x <= w; x += 24) {
      const yy = yPos + Math.sin((x / w) * Math.PI * 4) * 9;
      if (x === 0) ctxBump.moveTo(x, yy);
      else ctxBump.lineTo(x, yy);
    }
    ctxBump.stroke();
  };
  drawBoundary(h * 0.23);
  drawBoundary(h * 0.56);

  // Pebbles, charcoal flecks, burnt sacrificial ash & mineral grain
  for (let i = 0; i < 4800; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 0.8 + rand() * 3.1;
    const isCharcoal = y > h * 0.56 && rand() < 0.22;
    ctxCol.fillStyle = isCharcoal
      ? 'rgba(26, 22, 20, 0.55)'
      : rand() > 0.5
        ? 'rgba(195, 172, 138, 0.22)'
        : 'rgba(54, 42, 30, 0.28)';
    ctxCol.beginPath();
    ctxCol.arc(x, y, r, 0, Math.PI * 2);
    ctxCol.fill();

    ctxBump.fillStyle = rand() > 0.5 ? 'rgba(215,215,215,0.28)' : 'rgba(48,48,48,0.28)';
    ctxBump.fillRect(x, y, r * 1.1, r * 1.1);
  }

  return {
    color: finalizeTexture(cCol, 1, 1, true),
    bump: finalizeTexture(cBump, 1, 1, false),
  };
}

function makePitFloorTextures(): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const [cCol, ctxCol] = createCanvas(size, size);
  const [cBump, ctxBump] = createCanvas(size, size);
  const rand = mulberry32(4419);

  ctxCol.fillStyle = '#5c412e';
  ctxCol.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#808080';
  ctxBump.fillRect(0, 0, size, size);

  for (let i = 0; i < 380; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 12 + rand() * 52;
    const g = ctxCol.createRadialGradient(x, y, 0, x, y, r);
    if (rand() < 0.5) {
      g.addColorStop(0, 'rgba(128, 92, 62, 0.34)');
      g.addColorStop(1, 'rgba(128, 92, 62, 0)');
    } else {
      g.addColorStop(0, 'rgba(52, 37, 26, 0.42)');
      g.addColorStop(1, 'rgba(52, 37, 26, 0)');
    }
    ctxCol.fillStyle = g;
    ctxCol.beginPath();
    ctxCol.arc(x, y, r, 0, Math.PI * 2);
    ctxCol.fill();
  }

  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 1 + rand() * 2.5;
    ctxCol.fillStyle =
      rand() < 0.16
        ? 'rgba(30, 24, 20, 0.5)'
        : rand() > 0.5
          ? 'rgba(170, 134, 96, 0.25)'
          : 'rgba(66, 48, 34, 0.28)';
    ctxCol.fillRect(x, y, s, s);
    ctxBump.fillStyle = rand() > 0.5 ? 'rgba(210,210,210,0.32)' : 'rgba(52,52,52,0.32)';
    ctxBump.fillRect(x, y, s, s);
  }

  return {
    color: finalizeTexture(cCol, 2, 2, true),
    bump: finalizeTexture(cBump, 2, 2, false),
  };
}

function makeIvoryTextures(): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;
  const [cCol, ctxCol] = createCanvas(w, h);
  const [cBump, ctxBump] = createCanvas(w, h);
  const rand = mulberry32(7331);

  const g = ctxCol.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#c8b08a');
  g.addColorStop(0.25, '#e6d6b6');
  g.addColorStop(0.75, '#efe2c7');
  g.addColorStop(1, '#d8c5a0');
  ctxCol.fillStyle = g;
  ctxCol.fillRect(0, 0, w, h);

  ctxBump.fillStyle = '#808080';
  ctxBump.fillRect(0, 0, w, h);

  // Longitudinal ivory desiccation striations & soil staining
  for (let i = 0; i < 240; i++) {
    const y = rand() * h;
    ctxCol.strokeStyle =
      rand() < 0.35
        ? 'rgba(132, 98, 62, 0.28)'
        : 'rgba(255, 248, 232, 0.24)';
    ctxCol.lineWidth = 0.7 + rand() * 1.6;
    ctxCol.beginPath();
    ctxCol.moveTo(0, y);
    ctxCol.lineTo(w, y + (rand() - 0.5) * 6);
    ctxCol.stroke();

    ctxBump.strokeStyle = rand() > 0.5 ? 'rgba(42,42,42,0.34)' : 'rgba(195,195,195,0.22)';
    ctxBump.lineWidth = 1;
    ctxBump.beginPath();
    ctxBump.moveTo(0, y);
    ctxBump.lineTo(w, y);
    ctxBump.stroke();
  }

  // Earthy burial blotches
  for (let i = 0; i < 65; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 10 + rand() * 34;
    const gr = ctxCol.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(120, 88, 56, 0.25)');
    gr.addColorStop(1, 'rgba(120, 88, 56, 0)');
    ctxCol.fillStyle = gr;
    ctxCol.beginPath();
    ctxCol.arc(x, y, r, 0, Math.PI * 2);
    ctxCol.fill();
  }

  return {
    color: finalizeTexture(cCol, 1, 1, true),
    bump: finalizeTexture(cBump, 1, 1, false),
  };
}

function makeJadeTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = createCanvas(size, size);
  const rand = mulberry32(5512);
  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, '#6e9b84');
  g.addColorStop(0.5, '#8cb89f');
  g.addColorStop(1, '#58826e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 38;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rand() > 0.4 ? 'rgba(204, 232, 212, 0.26)' : 'rgba(42, 74, 58, 0.24)');
    gr.addColorStop(1, 'rgba(120, 160, 140, 0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, 1, 1, true);
}

function makeObsidianTextures(): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const [cCol, ctxCol] = createCanvas(size, size);
  const [cBump, ctxBump] = createCanvas(size, size);
  const rand = mulberry32(9901);

  ctxCol.fillStyle = '#181a1d';
  ctxCol.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#808080';
  ctxBump.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 20 + rand() * 75;
    const g = ctxCol.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(42, 46, 52, 0.28)' : 'rgba(12, 13, 16, 0.34)');
    g.addColorStop(1, 'rgba(20, 22, 26, 0)');
    ctxCol.fillStyle = g;
    ctxCol.beginPath();
    ctxCol.arc(x, y, r, 0, Math.PI * 2);
    ctxCol.fill();
  }

  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctxBump.fillStyle = rand() > 0.5 ? 'rgba(155,155,155,0.2)' : 'rgba(95,95,95,0.2)';
    ctxBump.fillRect(x, y, 2, 2);
  }

  return {
    color: finalizeTexture(cCol, 2, 2, true),
    bump: finalizeTexture(cBump, 2, 2, false),
  };
}

function makePlinthMeanderBump(): THREE.CanvasTexture {
  const w = 512;
  const h = 64;
  const [c, ctx] = createCanvas(w, h);
  ctx.fillStyle = '#404040';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = 4;
  // Ancient Shu geometric cloud-thunder meander (回纹)
  for (let x = 8; x < w; x += 48) {
    ctx.strokeRect(x, 10, 36, 44);
    ctx.strokeRect(x + 8, 18, 20, 28);
    ctx.beginPath();
    ctx.moveTo(x + 18, 28);
    ctx.lineTo(x + 18, 36);
    ctx.stroke();
  }
  return finalizeTexture(c, 4, 1, false);
}

function makeStakeTag(code: string): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 128);
  ctx.fillStyle = '#f2ead8';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#2d261e';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 112);

  ctx.fillStyle = '#9e3824';
  ctx.fillRect(14, 14, 228, 24);
  ctx.fillStyle = '#f8f2e4';
  ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SANXINGDUI PIT K2', 128, 32);

  ctx.fillStyle = '#1b1713';
  ctx.font = 'bold 46px monospace';
  ctx.fillText(code, 128, 94);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeMuseumPlaque(title: string, sub: string): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(512, 160);
  ctx.fillStyle = '#141311';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#c8a357';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = '#e8cf90';
  ctx.font = '600 42px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 76);

  ctx.fillStyle = '#a89a7c';
  ctx.font = '500 22px -apple-system, BlinkMacSystemFont, monospace';
  ctx.fillText(sub, 256, 124);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(): ProceduralTextureSet {
  const bronze = makeBronzeTextures();
  const gold = makeGoldFoilTextures();
  const soil = makeSoilStrataTextures();
  const floor = makePitFloorTextures();
  const ivory = makeIvoryTextures();
  const obsidian = makeObsidianTextures();

  return {
    bronzeColor: bronze.color,
    bronzeBump: bronze.bump,
    bronzeRoughness: bronze.roughness,
    goldColor: gold.color,
    goldBump: gold.bump,
    goldRoughness: gold.roughness,
    soilStrataColor: soil.color,
    soilStrataBump: soil.bump,
    pitFloorColor: floor.color,
    pitFloorBump: floor.bump,
    ivoryColor: ivory.color,
    ivoryBump: ivory.bump,
    jadeColor: makeJadeTexture(),
    obsidianColor: obsidian.color,
    obsidianBump: obsidian.bump,
    plinthMeanderBump: makePlinthMeanderBump(),
    stakeTags: ['K2-01', 'K2-02', 'K2-03', 'K2-04'].map(makeStakeTag),
    plaques: {
      goldMask: makeMuseumPlaque('黄金面具', '24K GOLD MASK · ~1200 BCE'),
      eyeMask: makeMuseumPlaque('青铜纵目面具', 'PROTRUDING-EYE MASK · PIT K2'),
      mainTitle: makeMuseumPlaque('一号青铜神树', 'SACRED TREE · H 3.96M · PIT K2'),
      pitDepth: makeMuseumPlaque('二号祭祀坑剖面', 'EXCAVATION STRATA · -4.0M'),
    },
  };
}
