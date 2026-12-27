import * as THREE from 'three';

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface FacadeTexturePair {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

const FONT_HEAVY = '"PingFang HK", "PingFang TC", "Hiragino Sans GB", "Noto Sans CJK HK", "Microsoft YaHei", sans-serif';
const FONT_SERIF = '"Songti TC", "STSong", "PingFang TC", serif';

/**
 * Generates weathered 1980s Kowloon concrete/tile facade textures + matching window emissive & roughness maps.
 */
export function createFacadeTextureSet(variant: 0 | 1 | 2 | 3): FacadeTexturePair {
  const w = 512;
  const h = 1024;
  const rng = createRng(1984 + variant * 97);

  const cMap = document.createElement('canvas');
  cMap.width = w;
  cMap.height = h;
  const ctx = cMap.getContext('2d')!;

  const cEm = document.createElement('canvas');
  cEm.width = w;
  cEm.height = h;
  const eCtx = cEm.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = w;
  cRough.height = h;
  const rCtx = cRough.getContext('2d')!;

  // Base weathered HK building palettes (lifted slightly so concrete textures & rain streaks read richly under night/dusk)
  const palettes = [
    { base: '#858076', grime: '#43403a', accent: '#6b665c', mosaic: false }, // Aged ochre-grey concrete
    { base: '#6e807a', grime: '#34413e', accent: '#5a6e68', mosaic: true },  // Faded 1970s mint-jade mosaic tiles
    { base: '#8e776c', grime: '#4b3d37', accent: '#756056', mosaic: false }, // Weathered terracotta-plaster
    { base: '#747a82', grime: '#363b42', accent: '#5d636b', mosaic: true },  // Damp slate concrete & grey tile
  ];
  const pal = palettes[variant];

  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, w, h);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  rCtx.fillStyle = '#c8c8c8'; // rough concrete default
  rCtx.fillRect(0, 0, w, h);

  // Subtle concrete grain / mosaic tiles
  if (pal.mosaic) {
    ctx.strokeStyle = 'rgba(20, 24, 24, 0.22)';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let x = 0; x < w; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    // Slight per-tile tonal variation
    for (let i = 0; i < 650; i++) {
      const tx = Math.floor(rng() * 32) * 16;
      const ty = Math.floor(rng() * 64) * 16;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(tx, ty, 15, 15);
    }
  } else {
    for (let i = 0; i < 2400; i++) {
      const gx = rng() * w;
      const gy = rng() * h;
      const gw = 4 + rng() * 24;
      const gh = 4 + rng() * 20;
      ctx.fillStyle = rng() > 0.45 ? 'rgba(22, 20, 18, 0.08)' : 'rgba(220, 210, 195, 0.05)';
      ctx.fillRect(gx, gy, gw, gh);
    }
  }

  // Horizontal floor slab bands (12 stories)
  const floors = 12;
  const cols = 4;
  const floorH = h / floors;
  const colW = w / cols;

  for (let f = 0; f < floors; f++) {
    const fy = f * floorH;
    // Concrete floor slab seam & damp shadow
    ctx.fillStyle = 'rgba(22, 22, 20, 0.42)';
    ctx.fillRect(0, fy, w, 6);
    ctx.fillStyle = 'rgba(180, 175, 165, 0.14)';
    ctx.fillRect(0, fy + 6, w, 3);

    // Rainwater & AC condensation streaks dripping from each window
    for (let c = 0; c < cols; c++) {
      const wx = c * colW + 18;
      const wy = fy + 16;
      const ww = colW - 36;
      const wh = floorH - 30;

      // Rain stain below window sill
      const stainGrad = ctx.createLinearGradient(0, wy + wh, 0, wy + wh + 38);
      stainGrad.addColorStop(0, 'rgba(18, 22, 20, 0.52)');
      stainGrad.addColorStop(1, 'rgba(18, 22, 20, 0)');
      ctx.fillStyle = stainGrad;
      ctx.fillRect(wx - 4, wy + wh, ww + 8, 38);

      // Wet streaks on roughness map (lower roughness = glossier wet streaks)
      rCtx.fillStyle = 'rgba(70, 70, 70, 0.55)';
      rCtx.fillRect(wx + 4, wy + wh, 10, 32);

      // Recessed window frame
      ctx.fillStyle = '#232629';
      ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      ctx.fillStyle = '#3c4044';
      ctx.fillRect(wx - 4, wy + wh + 2, ww + 8, 5); // concrete sill

      // Decide apartment lighting state
      const roll = rng();
      let litColor: string | null = null;
      let darkGlass = '#151c24';
      if (roll < 0.28) {
        // Warm tungsten HK apartment glow
        litColor = rng() > 0.5 ? '#c4863c' : '#b87234';
      } else if (roll < 0.44) {
        // Classic 1980s HK daylight fluorescent tube (pale jade-white)
        litColor = rng() > 0.4 ? '#6fa89c' : '#7ba6b4';
      } else if (roll < 0.50) {
        // Warm amber kitchen / TV glow
        litColor = '#b05b32';
      }

      if (litColor) {
        const wGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        wGrad.addColorStop(0, litColor);
        wGrad.addColorStop(1, '#3b2e26');
        ctx.fillStyle = wGrad;
        ctx.fillRect(wx, wy, ww, wh);

        // Emissive map (kept controlled so no window blows out to white)
        eCtx.fillStyle = litColor;
        eCtx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);

        // Curtains / interior furniture silhouettes inside lit window
        ctx.fillStyle = 'rgba(20, 16, 16, 0.48)';
        eCtx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        if (rng() > 0.45) {
          const cw = ww * (0.22 + rng() * 0.24);
          ctx.fillRect(wx, wy, cw, wh);
          eCtx.fillRect(wx, wy, cw, wh);
        }
        if (rng() > 0.55) {
          ctx.fillRect(wx, wy + wh * 0.62, ww, wh * 0.38);
          eCtx.fillRect(wx, wy + wh * 0.62, ww, wh * 0.38);
        }
      } else {
        ctx.fillStyle = darkGlass;
        ctx.fillRect(wx, wy, ww, wh);
        // Subtle reflected sky gradient on unlit glass
        ctx.fillStyle = 'rgba(85, 115, 145, 0.14)';
        ctx.fillRect(wx + 2, wy + 2, ww * 0.45, wh * 0.5);
      }

      // Glossy glass roughness
      rCtx.fillStyle = '#383838';
      rCtx.fillRect(wx, wy, ww, wh);

      // Steel window mullions & iron burglar grille bars
      ctx.fillStyle = '#1d2022';
      eCtx.fillStyle = '#000000';
      const midX = wx + ww * 0.5;
      const midY = wy + wh * 0.45;
      ctx.fillRect(midX - 2, wy, 4, wh);
      ctx.fillRect(wx, midY - 2, ww, 4);
      eCtx.fillRect(midX - 2, wy, 4, wh);
      eCtx.fillRect(wx, midY - 2, ww, 4);

      // Thin rusted security bars
      ctx.fillStyle = 'rgba(32, 26, 22, 0.65)';
      for (let b = 1; b <= 3; b++) {
        const bx = wx + (ww * b) / 4;
        ctx.fillRect(bx, wy, 1.5, wh);
      }
    }
  }

  // Heavy vertical rainwater & moss grime streaks across full tower height
  for (let s = 0; s < 38; s++) {
    const sx = rng() * w;
    const sw = 3 + rng() * 14;
    const sh = 120 + rng() * 520;
    const sy = rng() * (h - sh * 0.4);
    const g = ctx.createLinearGradient(0, sy, 0, sy + sh);
    g.addColorStop(0, 'rgba(18, 22, 18, 0.42)');
    g.addColorStop(0.6, 'rgba(24, 30, 22, 0.22)');
    g.addColorStop(1, 'rgba(18, 22, 18, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx, sy, sw, sh);
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const emissiveMap = new THREE.CanvasTexture(cEm);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, emissiveMap, roughnessMap };
}

export interface NeonSignConfig {
  text: string;
  subText?: string;
  orientation: 'vertical' | 'horizontal' | 'pawn';
  primaryColor: string;
  borderColor: string;
  bgColor: string;
  serif?: boolean;
}

/**
 * Generates crisp, anti-whiteout Cantonese neon signboard texture pair (albedo + emissive).
 * Deliberately keeps tube core saturated rather than pure #ffffff so text stays 100% legible under bloom.
 */
export function createNeonSignTexture(cfg: NeonSignConfig): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const isVert = cfg.orientation === 'vertical';
  const isPawn = cfg.orientation === 'pawn';
  const w = isPawn ? 512 : isVert ? 256 : 640;
  const h = isPawn ? 512 : isVert ? 768 : 256;

  const cMap = document.createElement('canvas');
  cMap.width = w;
  cMap.height = h;
  const ctx = cMap.getContext('2d')!;

  const cEm = document.createElement('canvas');
  cEm.width = w;
  cEm.height = h;
  const eCtx = cEm.getContext('2d')!;

  const drawBoth = (fn: (g: CanvasRenderingContext2D, isEmissive: boolean) => void) => {
    fn(ctx, false);
    fn(eCtx, true);
  };

  // Dark weathered metal housing backplate
  ctx.fillStyle = cfg.bgColor;
  ctx.fillRect(0, 0, w, h);
  eCtx.fillStyle = '#050507';
  eCtx.fillRect(0, 0, w, h);

  // Subtle metallic weathering on diffuse only
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  if (isPawn) {
    // Iconic Hong Kong Bat-and-Coin Pawnshop ("押") neon shape
    drawBoth((g, isEm) => {
      g.save();
      const cx = w * 0.5;
      const cy = h * 0.54;
      const rad = 165;

      // Stylised bat wings crown above coin
      g.strokeStyle = cfg.borderColor;
      g.lineWidth = isEm ? 10 : 12;
      g.shadowColor = cfg.borderColor;
      g.shadowBlur = isEm ? 16 : 10;
      g.beginPath();
      g.moveTo(cx - 175, cy - 115);
      g.quadraticCurveTo(cx - 95, cy - 220, cx, cy - 165);
      g.quadraticCurveTo(cx + 95, cy - 220, cx + 175, cy - 115);
      g.quadraticCurveTo(cx + 115, cy - 80, cx + 80, cy - 125);
      g.quadraticCurveTo(cx, cy - 110, cx - 80, cy - 125);
      g.quadraticCurveTo(cx - 115, cy - 80, cx - 175, cy - 115);
      g.stroke();

      // Outer coin circle
      g.beginPath();
      g.arc(cx, cy + 16, rad, 0, Math.PI * 2);
      g.stroke();

      // Inner neon ring
      g.lineWidth = 5;
      g.beginPath();
      g.arc(cx, cy + 16, rad - 22, 0, Math.PI * 2);
      g.stroke();

      // Big bold "押" character
      g.font = `900 215px ${FONT_SERIF}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = cfg.primaryColor;
      g.shadowColor = cfg.primaryColor;
      g.shadowBlur = isEm ? 20 : 12;
      g.fillText(cfg.text, cx, cy + 24);
      g.restore();
    });
  } else {
    // Double neon tube border with corner notches (authentic HK signboard style)
    drawBoth((g, isEm) => {
      g.save();
      const pad = 16;
      const r = 18;
      g.strokeStyle = cfg.borderColor;
      g.lineWidth = isEm ? 7 : 8;
      g.shadowColor = cfg.borderColor;
      g.shadowBlur = isEm ? 14 : 8;
      g.beginPath();
      g.roundRect(pad, pad, w - pad * 2, h - pad * 2, r);
      g.stroke();

      g.lineWidth = 3;
      g.globalAlpha = 0.72;
      g.beginPath();
      g.roundRect(pad + 10, pad + 10, w - (pad + 10) * 2, h - (pad + 10) * 2, r - 6);
      g.stroke();
      g.restore();
    });

    const chars = Array.from(cfg.text);
    const fontFamily = cfg.serif ? FONT_SERIF : FONT_HEAVY;

    if (isVert) {
      const topReserve = cfg.subText ? 48 : 34;
      const botReserve = cfg.subText ? 76 : 34;
      const usableH = h - topReserve - botReserve;
      const step = usableH / chars.length;
      const fontSize = Math.min(138, Math.floor(step * 0.80));

      drawBoth((g, isEm) => {
        g.save();
        g.font = `800 ${fontSize}px ${fontFamily}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.shadowColor = cfg.primaryColor;
        g.shadowBlur = isEm ? 18 : 10;
        g.fillStyle = cfg.primaryColor;

        chars.forEach((ch, idx) => {
          const cy = topReserve + step * (idx + 0.52);
          // Slight outline for crisp tube definition
          g.lineWidth = 3;
          g.strokeStyle = 'rgba(0,0,0,0.45)';
          g.strokeText(ch, w * 0.5, cy);
          g.fillText(ch, w * 0.5, cy);
        });

        if (cfg.subText) {
          g.font = `700 22px ${FONT_HEAVY}`;
          g.shadowBlur = isEm ? 8 : 4;
          g.fillStyle = cfg.borderColor;
          g.fillText(cfg.subText, w * 0.5, h - 46);
        }
        g.restore();
      });
    } else {
      const fontSize = Math.min(118, Math.floor((w - 86) / Math.max(chars.length, 2) * 0.92));
      drawBoth((g, isEm) => {
        g.save();
        g.font = `800 ${fontSize}px ${fontFamily}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.shadowColor = cfg.primaryColor;
        g.shadowBlur = isEm ? 18 : 10;
        g.fillStyle = cfg.primaryColor;
        const mainY = cfg.subText ? h * 0.44 : h * 0.52;
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(0,0,0,0.45)';
        g.strokeText(cfg.text, w * 0.5, mainY);
        g.fillText(cfg.text, w * 0.5, mainY);

        if (cfg.subText) {
          g.font = `700 24px ${FONT_HEAVY}`;
          g.shadowBlur = isEm ? 8 : 4;
          g.fillStyle = cfg.borderColor;
          g.fillText(cfg.subText, w * 0.5, h * 0.80);
        }
        g.restore();
      });
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const emissiveMap = new THREE.CanvasTexture(cEm);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = 4;

  return { map, emissiveMap };
}

/**
 * Generates weathered corrugated tin roof texture (used for illegal rooftop penthouses & awnings).
 */
export function createCorrugatedTinTexture(tint: string): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const rng = createRng(tint.length * 131 + tint.charCodeAt(1));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, w, h);

  // Corrugation ribs
  for (let x = 0; x < w; x += 12) {
    const g = ctx.createLinearGradient(x, 0, x + 12, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.34)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0.30)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 12, h);
  }

  // Rust blotches
  for (let i = 0; i < 65; i++) {
    const rx = rng() * w;
    const ry = rng() * h;
    const rad = 6 + rng() * 26;
    const rg = ctx.createRadialGradient(rx, ry, 1, rx, ry, rad);
    rg.addColorStop(0, 'rgba(122, 56, 28, 0.55)');
    rg.addColorStop(1, 'rgba(122, 56, 28, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(rx - rad, ry - rad, rad * 2, rad * 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates Qing-Dynasty 1847 Kowloon Walled City granite fortress block texture.
 */
export function createQingGraniteTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const rng = createRng(1847);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#2d2b28';
  ctx.fillRect(0, 0, w, h);

  const rows = 5;
  const rowH = h / rows;
  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * -36;
    while (x < w) {
      const bw = 64 + Math.floor(rng() * 52);
      const tone = 72 + Math.floor(rng() * 34);
      const warm = Math.floor(rng() * 14);
      ctx.fillStyle = `rgb(${tone + warm}, ${tone + 4}, ${tone - 4})`;
      ctx.fillRect(x + 2, r * rowH + 2, bw - 4, rowH - 4);

      // Granite speckles
      for (let k = 0; k < 28; k++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(15,15,15,0.16)';
        ctx.fillRect(x + 4 + rng() * (bw - 8), r * rowH + 4 + rng() * (rowH - 8), 3, 3);
      }

      // Damp moss in joints
      if (rng() > 0.55) {
        ctx.fillStyle = 'rgba(42, 66, 40, 0.35)';
        ctx.fillRect(x + 2, r * rowH + rowH - 8, bw - 4, 6);
      }
      x += bw;
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates weathered ceramic green/white Hong Kong shop interior tile texture.
 */
export function createShopTileTexture(tint = '#dce6dc'): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(45, 58, 52, 0.32)';
  ctx.lineWidth = 2;
  for (let y = 0; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  for (let x = 0; x < w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  // Subtle lower oil/water stain
  const g = ctx.createLinearGradient(0, h * 0.6, 0, h);
  g.addColorStop(0, 'rgba(30,25,18,0)');
  g.addColorStop(1, 'rgba(30,25,18,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, h * 0.6, w, h * 0.4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates retro 1980s Hong Kong emerald-white-gold wide-body jetliner fuselage & tail fin textures.
 */
export function createJetlinerLiveryTextures(): {
  fuselageMap: THREE.CanvasTexture;
  fuselageEmissive: THREE.CanvasTexture;
  tailMap: THREE.CanvasTexture;
} {
  // Fuselage CylinderGeometry UV: u wraps around circumference (0..1), v runs along fuselage length (tail -> nose)!
  const fw = 512;
  const fh = 1024;
  const cf = document.createElement('canvas');
  cf.width = fw;
  cf.height = fh;
  const ctx = cf.getContext('2d')!;

  const cfe = document.createElement('canvas');
  cfe.width = fw;
  cfe.height = fh;
  const eCtx = cfe.getContext('2d')!;

  // Clean retro cream-white upper fuselage
  ctx.fillStyle = '#e7ebe8';
  ctx.fillRect(0, 0, fw, fh);

  // Brushed metallic silver lower belly along bottom half of cylinder circumference
  ctx.fillStyle = '#8b959a';
  ctx.fillRect(fw * 0.30, 0, fw * 0.40, fh);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, fw, fh);

  // Classic 1980s Hong Kong emerald-green & gold lengthwise cheatlines + cabin windows along both flanks!
  const drawFlankStripe = (centerX: number) => {
    ctx.fillStyle = '#0f6e56'; // Retro Hong Kong emerald green
    ctx.fillRect(centerX - 18, 20, 26, fh - 40);
    ctx.fillStyle = '#d4a64a'; // Gold trim pin-stripe
    ctx.fillRect(centerX + 10, 20, 6, fh - 40);
    ctx.fillStyle = '#0a4d3c';
    ctx.fillRect(centerX - 24, 20, 5, fh - 40);

    // Cabin passenger window row running lengthwise nose-to-tail
    for (let y = 110; y < fh - 110; y += 22) {
      if (y > 460 && y < 510) continue; // overwing exit gap
      ctx.fillStyle = '#222e36';
      ctx.beginPath();
      ctx.roundRect(centerX - 12, y, 14, 10, 4);
      ctx.fill();

      eCtx.fillStyle = '#f4cb7e';
      eCtx.beginPath();
      eCtx.roundRect(centerX - 11, y + 1, 12, 8, 3);
      eCtx.fill();
    }
  };

  drawFlankStripe(fw * 0.25);
  drawFlankStripe(fw * 0.75);

  // Subtle fuselage ring panel lines
  ctx.strokeStyle = 'rgba(40,50,55,0.12)';
  ctx.lineWidth = 1;
  for (let y = 64; y < fh; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(fw, y);
    ctx.stroke();
  }

  // Tail fin texture (emerald green with iconic sweeping white & gold wing-stripe)
  const tw = 512;
  const th = 512;
  const ct = document.createElement('canvas');
  ct.width = tw;
  ct.height = th;
  const tCtx = ct.getContext('2d')!;

  tCtx.fillStyle = '#0f6a54';
  tCtx.fillRect(0, 0, tw, th);

  // Sweeping retro white/gold Hong Kong brush-wing stripes
  tCtx.fillStyle = '#f0f2ee';
  tCtx.beginPath();
  tCtx.moveTo(40, th * 0.78);
  tCtx.quadraticCurveTo(tw * 0.45, th * 0.45, tw - 35, th * 0.18);
  tCtx.lineTo(tw - 35, th * 0.30);
  tCtx.quadraticCurveTo(tw * 0.50, th * 0.58, 70, th * 0.88);
  tCtx.closePath();
  tCtx.fill();

  tCtx.fillStyle = '#dfa848';
  tCtx.beginPath();
  tCtx.moveTo(78, th * 0.90);
  tCtx.quadraticCurveTo(tw * 0.52, th * 0.62, tw - 30, th * 0.36);
  tCtx.lineTo(tw - 30, th * 0.43);
  tCtx.quadraticCurveTo(tw * 0.56, th * 0.69, 108, th * 0.94);
  tCtx.closePath();
  tCtx.fill();

  const fuselageMap = new THREE.CanvasTexture(cf);
  fuselageMap.colorSpace = THREE.SRGBColorSpace;
  fuselageMap.anisotropy = 4;

  const fuselageEmissive = new THREE.CanvasTexture(cfe);
  fuselageEmissive.colorSpace = THREE.SRGBColorSpace;

  const tailMap = new THREE.CanvasTexture(ct);
  tailMap.colorSpace = THREE.SRGBColorSpace;
  tailMap.anisotropy = 4;

  return { fuselageMap, fuselageEmissive, tailMap };
}

/**
 * Generates weathered concrete roof slab texture with water stains & moss patches.
 */
export function createRoofConcreteTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const rng = createRng(8848);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#585650';
  ctx.fillRect(0, 0, w, h);

  // Concrete expansion grid
  ctx.strokeStyle = 'rgba(20,20,18,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < w; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(w, i);
    ctx.stroke();
  }

  // Damp puddles & lichen stains
  for (let i = 0; i < 80; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 14 + rng() * 48;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const isMoss = rng() > 0.72;
    g.addColorStop(0, isMoss ? 'rgba(42,58,38,0.40)' : 'rgba(22,24,24,0.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates an exhibition brass plaque texture for the museum plinth front.
 */
export function createPlinthPlaqueTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 160;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#2a241b');
  grad.addColorStop(0.5, '#3b3224');
  grad.addColorStop(1, '#221d16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#c89e56';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = '#e8c47a';
  ctx.font = `700 44px ${FONT_SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('九 龍 城 寨  ·  KOWLOON WALLED CITY  (1:150)', w * 0.5, 62);

  ctx.fillStyle = '#b99b66';
  ctx.font = `600 22px ${FONT_HEAVY}`;
  ctx.fillText('HONG KONG URBAN ARCHAEOLOGY CUTAWAY · KAI TAK RUNWAY 13 APPROACH · c.1987', w * 0.5, 114);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
