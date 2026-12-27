import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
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

export interface MaterialTextureSet {
  armorMap: THREE.CanvasTexture;
  armorBump: THREE.CanvasTexture;
  armorStencil: THREE.CanvasTexture;
  strataMap: THREE.CanvasTexture;
  strataBump: THREE.CanvasTexture;
  snowMap: THREE.CanvasTexture;
  snowBump: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  windowMap: THREE.CanvasTexture;
  windowEmissive: THREE.CanvasTexture;
  plaqueMap: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
}

export function createMaterialTextureSet(): MaterialTextureSet {
  return {
    ...createArmorTextures(),
    armorStencil: createEngineStencilTexture(),
    ...createGeologicStrataTextures(),
    ...createSnowGlacierTextures(),
    concreteMap: createConcreteCavernTexture(),
    ...createUndergroundWindowAtlas(),
    plaqueMap: createPlinthPlaqueTexture(),
    glowSprite: createSoftGlowSpriteTexture(),
  };
}

function createArmorTextures(): { armorMap: THREE.CanvasTexture; armorBump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(1024, 1024);
  const [bc, bctx] = makeCanvas(1024, 1024);
  const rand = seededRand(2075);

  // Base weathered gunmetal titanium (brightened for crisp hard-surface silhouette detail)
  ctx.fillStyle = '#536273';
  ctx.fillRect(0, 0, 1024, 1024);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 1024, 1024);

  // Panel grid
  const cols = 8;
  const rows = 8;
  const pw = 1024 / cols;
  const ph = 1024 / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = col * pw;
      const y = r * ph;
      const shade = Math.floor(74 + rand() * 30);
      const blue = Math.floor(shade * 1.18);
      ctx.fillStyle = `rgb(${shade}, ${Math.floor(shade * 1.09)}, ${blue})`;
      ctx.fillRect(x + 2, y + 2, pw - 4, ph - 4);

      // Crisp metallic top bevel highlight
      ctx.fillStyle = `rgba(220, 236, 250, ${0.10 + rand() * 0.08})`;
      ctx.fillRect(x + 3, y + 3, pw - 6, 7);
      // Dark panel recessed bottom edge
      ctx.fillStyle = 'rgba(18, 24, 32, 0.32)';
      ctx.fillRect(x + 3, y + ph - 7, pw - 6, 4);

      // Ice rime frost accumulation along upper panel ledges
      if (rand() > 0.35) {
        const grad = ctx.createLinearGradient(x, y, x, y + 28);
        grad.addColorStop(0, `rgba(176, 206, 228, ${0.18 + rand() * 0.16})`);
        grad.addColorStop(1, 'rgba(176, 206, 228, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(x + 3, y + 3, pw - 6, 28);
      }

      // Vertical industrial grime streak
      if (rand() > 0.45) {
        const sx = x + 12 + rand() * (pw - 24);
        const grad = ctx.createLinearGradient(sx, y, sx, y + ph);
        grad.addColorStop(0, 'rgba(16, 22, 30, 0.34)');
        grad.addColorStop(1, 'rgba(16, 22, 30, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(sx, y + 2, 4 + rand() * 8, ph * (0.4 + rand() * 0.5));
      }

      // Panel grooves in bump
      bctx.strokeStyle = '#262626';
      bctx.lineWidth = 4;
      bctx.strokeRect(x + 2, y + 2, pw - 4, ph - 4);
      bctx.strokeStyle = '#b4b4b4';
      bctx.lineWidth = 1.5;
      bctx.strokeRect(x + 5, y + 5, pw - 10, ph - 10);

      // Rivets
      ctx.fillStyle = '#222b36';
      bctx.fillStyle = '#dcdcdc';
      for (const rx of [x + 12, x + pw - 12]) {
        for (const ry of [y + 12, y + ph - 12]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 2.6, 0, Math.PI * 2);
          ctx.fill();
          bctx.beginPath();
          bctx.arc(rx, ry, 2.4, 0, Math.PI * 2);
          bctx.fill();
        }
      }
    }
  }

  // Subtle UEG amber/yellow technical stripe near bottom band
  ctx.fillStyle = 'rgba(218, 150, 44, 0.72)';
  ctx.fillRect(0, 948, 1024, 18);
  ctx.fillStyle = '#1b222c';
  for (let i = -32; i < 1056; i += 36) {
    ctx.beginPath();
    ctx.moveTo(i, 948);
    ctx.lineTo(i + 16, 948);
    ctx.lineTo(i + 4, 966);
    ctx.lineTo(i - 12, 966);
    ctx.closePath();
    ctx.fill();
  }

  return {
    armorMap: finalizeTexture(c, 2, 1.5, true),
    armorBump: finalizeTexture(bc, 2, 1.5, false),
  };
}

function createEngineStencilTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 320);

  // Armored dark titanium plaque backing
  const bg = ctx.createLinearGradient(0, 0, 0, 320);
  bg.addColorStop(0, '#2a3542');
  bg.addColorStop(0.5, '#33404f');
  bg.addColorStop(1, '#242e3a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 320);

  // Subtle weathered diagonal scratches
  ctx.strokeStyle = 'rgba(180, 210, 232, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, 1004, 300);

  // Left hazard bar
  ctx.fillStyle = '#d9932e';
  ctx.fillRect(24, 24, 18, 272);
  ctx.fillStyle = '#1c242e';
  for (let y = 24; y < 296; y += 28) {
    ctx.fillRect(24, y, 18, 12);
  }

  // UEG Globe Emblem
  const cx = 148;
  const cy = 160;
  ctx.strokeStyle = '#dceeff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 32, 62, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 62, cy);
  ctx.lineTo(cx + 62, cy);
  ctx.moveTo(cx - 52, cy - 30);
  ctx.lineTo(cx + 52, cy - 30);
  ctx.moveTo(cx - 52, cy + 30);
  ctx.lineTo(cx + 52, cy + 30);
  ctx.stroke();
  // Thruster vector arrow
  ctx.fillStyle = '#5ed8ff';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 86);
  ctx.lineTo(cx - 12, cy - 66);
  ctx.lineTo(cx + 12, cy - 66);
  ctx.closePath();
  ctx.fill();

  // Crisp UEG Chinese & English industrial stencils
  ctx.fillStyle = '#e7f1fa';
  ctx.font = 'bold 46px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('UEG · 联合政府', 248, 118);

  ctx.fillStyle = '#f2b149';
  ctx.font = 'bold 58px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('01号推进发动机', 248, 198);

  ctx.fillStyle = 'rgba(182, 214, 238, 0.88)';
  ctx.font = 'bold 26px ui-monospace, Menlo, monospace';
  ctx.fillText('BEIJING NO.1  //  HEAVY FUSION  //  150B TONS', 248, 256);

  // Subtle frost grime overlay
  ctx.fillStyle = 'rgba(170, 204, 228, 0.08)';
  ctx.fillRect(0, 0, 1024, 58);

  const tex = finalizeTexture(c, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createGeologicStrataTextures(): { strataMap: THREE.CanvasTexture; strataBump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(1024, 1024);
  const [bc, bctx] = makeCanvas(1024, 1024);
  const rand = seededRand(8812);

  // Vertical strata bands: top = frosty blue-grey permafrost, mid = ochre-slate limestone, bottom = obsidian basalt
  const bandGrad = ctx.createLinearGradient(0, 0, 0, 1024);
  bandGrad.addColorStop(0.0, '#6a8298');
  bandGrad.addColorStop(0.14, '#4e6173');
  bandGrad.addColorStop(0.32, '#494746');
  bandGrad.addColorStop(0.50, '#5a5047');
  bandGrad.addColorStop(0.68, '#363942');
  bandGrad.addColorStop(0.85, '#252831');
  bandGrad.addColorStop(1.0, '#1a1d24');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  bctx.fillStyle = '#7c7c7c';
  bctx.fillRect(0, 0, 1024, 1024);

  // Wavy sedimentary rock strata ribbons
  for (let i = 0; i < 68; i++) {
    const baseY = (i / 68) * 1024;
    const thickness = 6 + rand() * 18;
    const isPermafrost = baseY < 200;
    const isWarm = baseY > 360 && baseY < 620;
    if (isPermafrost) {
      ctx.fillStyle = `rgba(${115 + Math.floor(rand() * 48)}, ${145 + Math.floor(rand() * 44)}, ${170 + Math.floor(rand() * 40)}, ${0.22 + rand() * 0.25})`;
    } else if (isWarm) {
      ctx.fillStyle = `rgba(${85 + Math.floor(rand() * 38)}, ${72 + Math.floor(rand() * 28)}, ${62 + Math.floor(rand() * 22)}, ${0.24 + rand() * 0.24})`;
    } else {
      const v = 26 + Math.floor(rand() * 34);
      ctx.fillStyle = `rgba(${v}, ${v + 4}, ${v + 12}, ${0.32 + rand() * 0.28})`;
    }

    ctx.beginPath();
    bctx.beginPath();
    const amp = 4 + rand() * 12;
    const freq = 0.008 + rand() * 0.015;
    const ph = rand() * Math.PI * 2;
    ctx.moveTo(0, baseY);
    bctx.moveTo(0, baseY);
    for (let x = 0; x <= 1024; x += 32) {
      const yy = baseY + Math.sin(x * freq + ph) * amp;
      ctx.lineTo(x, yy);
      bctx.lineTo(x, yy);
    }
    ctx.lineTo(1024, baseY + thickness);
    ctx.lineTo(0, baseY + thickness);
    ctx.closePath();
    ctx.fill();

    bctx.strokeStyle = rand() > 0.5 ? 'rgba(225,225,225,0.45)' : 'rgba(28,28,28,0.55)';
    bctx.lineWidth = 3 + rand() * 5;
    bctx.stroke();
  }

  // Rock speckles & fractures
  for (let i = 0; i < 1800; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const w = 2 + rand() * 10;
    const h = 1.5 + rand() * 5;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? 'rgba(180, 198, 214, 0.12)' : 'rgba(10, 12, 18, 0.26)';
    ctx.fillRect(x, y, w, h);
    bctx.fillStyle = bright ? 'rgba(210, 210, 210, 0.22)' : 'rgba(30, 30, 30, 0.30)';
    bctx.fillRect(x, y, w, h);
  }

  // Diagonal ice veins near permafrost top
  ctx.strokeStyle = 'rgba(165, 220, 248, 0.36)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 14; i++) {
    let x = rand() * 1024;
    let y = rand() * 140;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (rand() - 0.5) * 44;
      y += 18 + rand() * 26;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  return {
    strataMap: finalizeTexture(c, 1.5, 1, true),
    strataBump: finalizeTexture(bc, 1.5, 1, false),
  };
}

function createSnowGlacierTextures(): { snowMap: THREE.CanvasTexture; snowBump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(1024, 1024);
  const [bc, bctx] = makeCanvas(1024, 1024);
  const rand = seededRand(4109);

  // Carefully capped luminance snow albedo so daylight NEVER blooms into whiteout!
  ctx.fillStyle = '#9bb2c6';
  ctx.fillRect(0, 0, 1024, 1024);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 1024, 1024);

  // Wind-carved sastrugi snowdrift streaks
  for (let i = 0; i < 240; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const len = 80 + rand() * 240;
    const h = 10 + rand() * 26;
    const isLight = rand() > 0.42;
    const grad = ctx.createLinearGradient(x, y, x + len, y + h * 0.4);
    grad.addColorStop(0, 'rgba(155, 178, 198, 0)');
    grad.addColorStop(0.45, isLight ? 'rgba(196, 214, 228, 0.30)' : 'rgba(104, 134, 162, 0.28)');
    grad.addColorStop(1, 'rgba(155, 178, 198, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, len, h);

    bctx.fillStyle = isLight ? 'rgba(205,205,205,0.22)' : 'rgba(55,55,55,0.22)';
    bctx.fillRect(x, y, len * 0.85, h * 0.65);
  }

  // Cracked glacial blue-ice veins
  ctx.strokeStyle = 'rgba(72, 118, 156, 0.42)';
  bctx.strokeStyle = 'rgba(26, 26, 26, 0.65)';
  for (let i = 0; i < 28; i++) {
    let x = rand() * 1024;
    let y = rand() * 1024;
    ctx.lineWidth = 1.5 + rand() * 2.5;
    bctx.lineWidth = 2.5 + rand() * 2.5;
    ctx.beginPath();
    bctx.beginPath();
    ctx.moveTo(x, y);
    bctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (rand() - 0.35) * 65;
      y += (rand() - 0.5) * 55;
      ctx.lineTo(x, y);
      bctx.lineTo(x, y);
    }
    ctx.stroke();
    bctx.stroke();
  }

  return {
    snowMap: finalizeTexture(c, 2.5, 2.5, true),
    snowBump: finalizeTexture(bc, 2.5, 2.5, false),
  };
}

function createConcreteCavernTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = seededRand(5001);

  ctx.fillStyle = '#3a3b42';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 128) {
      const v = 54 + Math.floor(rand() * 16);
      ctx.fillStyle = `rgb(${v + 2}, ${v}, ${v + 4})`;
      ctx.fillRect(x + 2, y + 2, 124, 60);
      ctx.strokeStyle = 'rgba(18, 19, 24, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, 126, 62);
    }
  }

  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 224, 192, 0.04)' : 'rgba(10, 10, 14, 0.08)';
    ctx.fillRect(rand() * 512, rand() * 512, 3 + rand() * 8, 2 + rand() * 6);
  }

  return finalizeTexture(c, 3, 2, true);
}

function createUndergroundWindowAtlas(): { windowMap: THREE.CanvasTexture; windowEmissive: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(1024, 1024);
  const [ec, ectx] = makeCanvas(1024, 1024);
  const rand = seededRand(2044);

  // Warm brutalist concrete facade
  ctx.fillStyle = '#474347';
  ctx.fillRect(0, 0, 1024, 1024);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 1024, 1024);

  const cols = 16;
  const rows = 16;
  const cw = 1024 / cols;
  const ch = 1024 / rows;

  const warmColors = [
    '#ffb85c',
    '#ff9d42',
    '#ffd28a',
    '#ff7a45',
    '#ffe0a8',
    '#f2a354',
    '#8fd8f2', // occasional cool TV/monitor room
  ];

  for (let r = 0; r < rows; r++) {
    // Concrete floor slab ledge
    ctx.fillStyle = '#312f35';
    ctx.fillRect(0, r * ch, 1024, 6);
    ctx.fillStyle = '#5a5458';
    ctx.fillRect(0, r * ch + 6, 1024, 3);

    for (let col = 0; col < cols; col++) {
      const x = col * cw;
      const y = r * ch;

      // Recessed window bay
      const wx = x + 9;
      const wy = y + 14;
      const ww = cw - 18;
      const wh = ch - 22;

      ctx.fillStyle = '#1b1a20';
      ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

      const lit = rand() < 0.72;
      if (lit) {
        const color = warmColors[Math.floor(rand() * (rand() < 0.88 ? 6 : 7))];
        const brightness = 0.55 + rand() * 0.42;

        // Warm lit interior gradient
        const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        g.addColorStop(0, color);
        g.addColorStop(1, '#8c4923');
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);

        ectx.globalAlpha = brightness;
        ectx.fillStyle = color;
        ectx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
        ectx.globalAlpha = 1;

        // Window mullion & curtain silhouette
        ctx.fillStyle = 'rgba(28, 22, 24, 0.55)';
        ctx.fillRect(wx + ww * 0.48, wy, 2.5, wh);
        ectx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ectx.fillRect(wx + ww * 0.48, wy, 2.5, wh);

        if (rand() < 0.35) {
          ctx.fillStyle = 'rgba(180, 44, 32, 0.65)';
          ctx.fillRect(wx, wy, ww * 0.25, wh);
        }
      } else {
        ctx.fillStyle = '#232730';
        ctx.fillRect(wx, wy, ww, wh);
      }

      // Occasional tiny red Spring Festival couplets beside balcony door
      if (rand() < 0.22) {
        ctx.fillStyle = '#c92e28';
        ctx.fillRect(wx - 5, wy + 2, 3, wh * 0.7);
        ctx.fillRect(wx + ww + 2, wy + 2, 3, wh * 0.7);
        ectx.fillStyle = '#7a1914';
        ectx.fillRect(wx - 5, wy + 2, 3, wh * 0.7);
        ectx.fillRect(wx + ww + 2, wy + 2, 3, wh * 0.7);
      }

      // Balcony railing bar
      ctx.fillStyle = '#2c2b30';
      ctx.fillRect(x + 4, y + ch - 11, cw - 8, 3);
    }
  }

  return {
    windowMap: finalizeTexture(c, 1, 1, true),
    windowEmissive: finalizeTexture(ec, 1, 1, true),
  };
}

export interface NeonSignStyle {
  bg: string;
  border: string;
  text: string;
  glow: string;
  vertical?: boolean;
  subtext?: string;
}

export function createChineseNeonSignTexture(label: string, style: NeonSignStyle): THREE.CanvasTexture {
  const vertical = Boolean(style.vertical);
  const w = vertical ? 220 : 640;
  const h = vertical ? 640 : 200;
  const [c, ctx] = makeCanvas(w, h);

  // Dark signboard chassis
  ctx.fillStyle = style.bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal scanlines / light-box sheen
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 2);
  }

  // Outer glowing neon border
  ctx.save();
  ctx.strokeStyle = style.border;
  ctx.shadowColor = style.glow;
  ctx.shadowBlur = 14;
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, w - 48, h - 48);
  ctx.restore();

  // Crisp glowing Chinese typography
  ctx.save();
  ctx.fillStyle = style.text;
  ctx.shadowColor = style.glow;
  ctx.shadowBlur = 16;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (vertical) {
    const chars = [...label];
    const step = (h - 90) / Math.max(chars.length, 1);
    const fontSize = Math.min(86, Math.floor(step * 0.82));
    ctx.font = `900 ${fontSize}px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`;
    chars.forEach((ch, idx) => {
      ctx.fillText(ch, w / 2, 58 + step * (idx + 0.5));
    });
  } else {
    const hasSub = Boolean(style.subtext);
    const fontSize = label.length >= 6 ? 70 : 82;
    ctx.font = `900 ${fontSize}px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`;
    ctx.fillText(label, w / 2, hasSub ? h * 0.44 : h * 0.52);

    if (style.subtext) {
      ctx.shadowBlur = 6;
      ctx.fillStyle = style.border;
      ctx.font = 'bold 26px ui-monospace, Menlo, sans-serif';
      ctx.fillText(style.subtext, w / 2, h * 0.78);
    }
  }
  ctx.restore();

  const tex = finalizeTexture(c, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createPlinthPlaqueTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 220);

  const grad = ctx.createLinearGradient(0, 0, 1024, 220);
  grad.addColorStop(0, '#141920');
  grad.addColorStop(0.5, '#1d2530');
  grad.addColorStop(1, '#12171e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 220);

  // Brushed horizontal grain
  ctx.fillStyle = 'rgba(210, 228, 246, 0.04)';
  for (let y = 0; y < 220; y += 3) {
    ctx.fillRect(0, y, 1024, 1);
  }

  // Brass-titanium engraved frame
  ctx.strokeStyle = '#c2995b';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 996, 192);
  ctx.strokeStyle = 'rgba(98, 206, 248, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(24, 24, 976, 172);

  // Corner mounting bolts
  ctx.fillStyle = '#9aa8b8';
  for (const bx of [40, 984]) {
    for (const by of [40, 180]) {
      ctx.beginPath();
      ctx.arc(bx, by, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#7cdbff';
  ctx.font = 'bold 24px ui-monospace, Menlo, monospace';
  ctx.fillText('UNITED EARTH GOVERNMENT  //  SCALE 1:5000 VERTICAL CUTAWAY', 512, 68);

  ctx.fillStyle = '#f2e2c6';
  ctx.font = 'bold 46px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('流浪地球 · 北京一号行星发动机与地下城剖面', 512, 130);

  ctx.fillStyle = 'rgba(196, 212, 228, 0.78)';
  ctx.font = 'bold 21px ui-monospace, Menlo, monospace';
  ctx.fillText('BEIJING NO.1 PLANETARY ENGINE  ·  THRUST 150B TONS  ·  DEPTH -5000M', 512, 174);

  const tex = finalizeTexture(c, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createSoftGlowSpriteTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.28, 'rgba(215, 242, 255, 0.78)');
  g.addColorStop(0.62, 'rgba(120, 200, 255, 0.24)');
  g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  const tex = finalizeTexture(c, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}
