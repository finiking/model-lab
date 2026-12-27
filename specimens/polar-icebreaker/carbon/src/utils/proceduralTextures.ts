import * as THREE from 'three';

export interface HullTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface SuperstructureTextureSet {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

/**
 * Draws one full side of the heavy nuclear polar icebreaker hull into [0, yOffset, width, bandH].
 * `bowAtRight = true` means stern is x=0 and bow is x=width (Starboard view);
 * `bowAtRight = false` means bow is x=0 and stern is x=width (Port view) so text reads upright on both sides!
 */
function paintHullSide(
  ctx: CanvasRenderingContext2D,
  rCtx: CanvasRenderingContext2D,
  width: number,
  bandH: number,
  yOffset: number,
  bowAtRight: boolean
) {
  const mapX = (normFromSternToBow: number) =>
    bowAtRight ? normFromSternToBow * width : (1 - normFromSternToBow) * width;

  // Vertical layout inside band (top of band = sheer rail, bottom of band = keel)
  // Canvas Y goes top -> bottom: yOffset = sheer rail, yOffset + bandH = keel!
  const sheerY = yOffset;
  const whiteLineTop = yOffset + bandH * 0.50;
  const whiteLineBot = yOffset + bandH * 0.535;
  const iceBeltBot = yOffset + bandH * 0.78;
  const keelY = yOffset + bandH;

  // 1. Signal Red upper hull (sheer rail -> white boot stripe)
  const redGrad = ctx.createLinearGradient(0, sheerY, 0, whiteLineTop);
  redGrad.addColorStop(0, '#dc2b22');
  redGrad.addColorStop(0.55, '#c62019');
  redGrad.addColorStop(1, '#a91914');
  ctx.fillStyle = redGrad;
  ctx.fillRect(0, sheerY, width, whiteLineTop - sheerY);

  // Top sheer white accent trim rail
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, sheerY, width, bandH * 0.035);

  // 2. Crisp white boot-topping stripe
  ctx.fillStyle = '#eef4fa';
  ctx.fillRect(0, whiteLineTop, width, whiteLineBot - whiteLineTop);

  // 3. Heavy Black Ice-Abrasion Steel Belt
  const blackGrad = ctx.createLinearGradient(0, whiteLineBot, 0, iceBeltBot);
  blackGrad.addColorStop(0, '#181e26');
  blackGrad.addColorStop(0.5, '#10151c');
  blackGrad.addColorStop(1, '#161b22');
  ctx.fillStyle = blackGrad;
  ctx.fillRect(0, whiteLineBot, width, iceBeltBot - whiteLineBot);

  // 4. Lower dark oxide anti-fouling keel zone
  const keelGrad = ctx.createLinearGradient(0, iceBeltBot, 0, keelY);
  keelGrad.addColorStop(0, '#3a1718');
  keelGrad.addColorStop(1, '#220e10');
  ctx.fillStyle = keelGrad;
  ctx.fillRect(0, iceBeltBot, width, keelY - iceBeltBot);

  // Roughness base: matte-satin hull paint, smoother wet ice belt
  rCtx.fillStyle = '#8c8c8c'; // ~0.55 roughness on upper red hull
  rCtx.fillRect(0, sheerY, width, whiteLineBot - sheerY);
  rCtx.fillStyle = '#4a4a4a'; // ~0.29 wet glossy black ice belt
  rCtx.fillRect(0, whiteLineBot, width, keelY - whiteLineBot);

  // Welded steel hull plate seams
  ctx.strokeStyle = 'rgba(20, 8, 8, 0.22)';
  ctx.lineWidth = 1.5;
  const cols = 38;
  for (let i = 1; i < cols; i++) {
    const x = (i / cols) * width;
    ctx.beginPath();
    ctx.moveTo(x, sheerY);
    ctx.lineTo(x, iceBeltBot);
    ctx.stroke();
  }
  for (let r = 1; r <= 5; r++) {
    const y = sheerY + (r / 6) * (whiteLineTop - sheerY);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Ice abrasion diagonal & vertical steel scratches + frost rime along ice-belt / bow
  for (let i = 0; i < 240; i++) {
    const t = ((i * 73) % 1000) / 1000;
    // Concentrate scuffs more heavily toward bow (t > 0.55)
    const normZ = 0.08 + Math.pow(t, 0.72) * 0.90;
    const sx = mapX(normZ);
    const sy = whiteLineTop - bandH * 0.03 + (((i * 197) % 100) / 100) * (iceBeltBot - whiteLineTop);
    const len = 8 + ((i * 37) % 26);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(215, 236, 250, 0.26)' : 'rgba(130, 155, 175, 0.16)';
    ctx.lineWidth = 1 + (i % 2);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (bowAtRight ? -len : len), sy + 3);
    ctx.stroke();

    rCtx.strokeStyle = '#bebebe';
    rCtx.beginPath();
    rCtx.moveTo(sx, sy);
    rCtx.lineTo(sx + (bowAtRight ? -len : len), sy + 3);
    rCtx.stroke();
  }

  // Subtle white sea-ice rime frost band clinging near white boot-stripe & bow stem
  const frostGrad = ctx.createLinearGradient(0, whiteLineTop - 10, 0, whiteLineBot + 16);
  frostGrad.addColorStop(0, 'rgba(232, 245, 255, 0)');
  frostGrad.addColorStop(0.5, 'rgba(232, 245, 255, 0.24)');
  frostGrad.addColorStop(1, 'rgba(232, 245, 255, 0)');
  ctx.fillStyle = frostGrad;
  ctx.fillRect(0, whiteLineTop - 10, width, 36);

  // Lower hull portholes amidships (warm lit & dark glass)
  for (let p = 0; p < 12; p++) {
    const normZ = 0.34 + p * 0.024;
    const px = mapX(normZ);
    const py = sheerY + bandH * 0.19;
    ctx.fillStyle = '#1b222c';
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p % 4 === 1 ? '#33485c' : '#ffbe5c';
    ctx.beginPath();
    ctx.arc(px, py, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Diagonal Arctic rescue / nuclear icebreakerchevron stripe amidships-aft
  ctx.save();
  const stripeCenter = mapX(0.27);
  const slant = bowAtRight ? 26 : -26;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(stripeCenter, sheerY + bandH * 0.04);
  ctx.lineTo(stripeCenter + 22, sheerY + bandH * 0.04);
  ctx.lineTo(stripeCenter + 22 - slant, whiteLineTop);
  ctx.lineTo(stripeCenter - slant, whiteLineTop);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(stripeCenter + (bowAtRight ? -18 : 26), sheerY + bandH * 0.04);
  ctx.lineTo(stripeCenter + (bowAtRight ? -8 : 36), sheerY + bandH * 0.04);
  ctx.lineTo(stripeCenter + (bowAtRight ? -8 : 36) - slant, whiteLineTop);
  ctx.lineTo(stripeCenter + (bowAtRight ? -18 : 26) - slant, whiteLineTop);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Typography & Maritime Draft Markings
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Bow Hull Pennant Number: NS-07
  ctx.font = '900 44px "Inter", "Arial Black", system-ui, sans-serif';
  ctx.fillText('NS-07', mapX(0.83), sheerY + bandH * 0.21);

  // Vessel Name Amidships: ARKTIKA
  ctx.font = '800 32px "Inter", "Helvetica Neue", system-ui, sans-serif';
  ctx.fillText('ARKTIKA', mapX(0.54), sheerY + bandH * 0.20);
  ctx.font = '700 14px "SF Mono", "Menlo", monospace';
  ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
  ctx.fillText('ICE CLASS ARC-9 // NUCLEAR', mapX(0.54), sheerY + bandH * 0.30);

  // Plimsoll Load-Line Mark amidships
  const plimX = mapX(0.50);
  const plimY = sheerY + bandH * 0.42;
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(plimX, plimY, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(plimX - 18, plimY);
  ctx.lineTo(plimX + 18, plimY);
  ctx.stroke();

  // Bow Thruster Tunnel Warning Marks (twin bow thrusters)
  for (const btNorm of [0.76, 0.79]) {
    const bx = mapX(btNorm);
    const by = sheerY + bandH * 0.43;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, by, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx - 5, by - 5);
    ctx.lineTo(bx + 5, by + 5);
    ctx.moveTo(bx + 5, by - 5);
    ctx.lineTo(bx - 5, by + 5);
    ctx.stroke();
  }

  // Hull Draft Markings (Bow: 0.90, Midships: 0.62, Stern: 0.11) — crisp metric numerals 12M..8M
  ctx.font = '700 12px "SF Mono", "Menlo", monospace';
  ctx.fillStyle = '#f8fafc';
  const draftStations = [0.905, 0.64, 0.12];
  const draftLabels = ['12M', '11M', '10M', '9M', '8M'];
  for (const st of draftStations) {
    const dx = mapX(st);
    for (let d = 0; d < draftLabels.length; d++) {
      const dy = sheerY + bandH * (0.34 + d * 0.085);
      // Tick bar + label
      ctx.fillRect(dx - 16, dy - 1, 8, 2.2);
      ctx.fillText(draftLabels[d], dx + 6, dy);
    }
  }
}

export function createHullTextures(): HullTextureSet {
  const width = 2048;
  const height = 1024;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = width;
  rCanvas.height = height;
  const rCtx = rCanvas.getContext('2d')!;

  // Top half (Canvas Y: 0..512 -> UV v: 0.5..1.0): Starboard side (bow at right)
  paintHullSide(ctx, rCtx, width, 512, 0, true);
  // Bottom half (Canvas Y: 512..1024 -> UV v: 0.0..0.5): Port side (bow at left)
  paintHullSide(ctx, rCtx, width, 512, 512, false);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.anisotropy = 4;
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}

export function createSuperstructureTextures(): SuperstructureTextureSet {
  const width = 1024;
  const height = 512;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const eCanvas = document.createElement('canvas');
  eCanvas.width = width;
  eCanvas.height = height;
  const eCtx = eCanvas.getContext('2d')!;

  // Crisp polar white steel superstructure plating
  ctx.fillStyle = '#edf2f7';
  ctx.fillRect(0, 0, width, height);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, width, height);

  // Subtle horizontal deck bands & vertical bulkhead ribs
  for (let row = 0; row < 4; row++) {
    const y0 = row * 128;
    ctx.fillStyle = '#dde5ee';
    ctx.fillRect(0, y0 + 116, width, 12);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.5;
    for (let c = 0; c < 32; c++) {
      const rx = c * 32;
      ctx.beginPath();
      ctx.moveTo(rx, y0);
      ctx.lineTo(rx, y0 + 128);
      ctx.stroke();
    }

    // Cabin windows along each deck tier
    const winCount = 20;
    for (let w = 0; w < winCount; w++) {
      const wx = 26 + w * 49;
      const wy = y0 + 38;
      const ww = 24;
      const wh = 34;

      // Dark steel window frame
      ctx.fillStyle = '#283444';
      ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);

      // Deterministic lit state (75% warm tungsten lit cabins!)
      const h = (row * 31 + w * 17) % 11;
      if (h <= 7) {
        const warm = h % 3 === 0 ? '#ffd584' : h % 2 === 0 ? '#ffae42' : '#ff9429';
        ctx.fillStyle = warm;
        ctx.fillRect(wx, wy, ww, wh);

        // Emissive warm cabin glow
        eCtx.fillStyle = warm;
        eCtx.fillRect(wx, wy, ww, wh);

        // Subtle interior mullion / blind line
        ctx.fillStyle = 'rgba(40, 25, 10, 0.32)';
        ctx.fillRect(wx + ww * 0.48, wy, 2, wh);
      } else {
        ctx.fillStyle = '#192838';
        ctx.fillRect(wx, wy, ww, wh);
      }
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(eCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.ClampToEdgeWrapping;
  emissiveMap.needsUpdate = true;

  return { map, emissiveMap };
}

export function createHelipadTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Dark slate marine anti-skid surface
  ctx.fillStyle = '#232d38';
  ctx.fillRect(0, 0, size, size);

  // Subtle non-skid grit speckles
  for (let i = 0; i < 1800; i++) {
    const gx = (i * 73) % size;
    const gy = (i * 139) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  const cx = size / 2;
  const cy = size / 2;

  // Outer white boundary octagon/circle
  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 10;
  ctx.setLineDash([28, 14]);
  ctx.beginPath();
  ctx.arc(cx, cy, 222, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Yellow touchdown aiming ring
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, 152, 0, Math.PI * 2);
  ctx.stroke();

  // Bold white Helipad 'H'
  ctx.fillStyle = '#f8fafc';
  const barW = 28;
  const hHeight = 148;
  const hSpan = 108;
  ctx.fillRect(cx - hSpan / 2 - barW / 2, cy - hHeight / 2, barW, hHeight);
  ctx.fillRect(cx + hSpan / 2 - barW / 2, cy - hHeight / 2, barW, hHeight);
  ctx.fillRect(cx - hSpan / 2, cy - barW / 2, hSpan, barW);

  // Stencil weight rating
  ctx.font = '800 22px "SF Mono", "Arial", sans-serif';
  ctx.fillStyle = '#facc15';
  ctx.textAlign = 'center';
  ctx.fillText('12.8T // KA-32', cx, cy + 194);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function createSoftParticleTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 2, cx, cx, cx);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.32, 'rgba(242, 250, 255, 0.78)');
  grad.addColorStop(0.68, 'rgba(215, 236, 252, 0.24)');
  grad.addColorStop(1, 'rgba(200, 228, 250, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
