import * as THREE from 'three';

export interface ProceduralTextureSet {
  inconelAlbedo: THREE.CanvasTexture;
  inconelBump: THREE.CanvasTexture;
  copperAlbedo: THREE.CanvasTexture;
  copperBump: THREE.CanvasTexture;
  braidAlbedo: THREE.CanvasTexture;
  braidBump: THREE.CanvasTexture;
  frostAlbedo: THREE.CanvasTexture;
  standDeckAlbedo: THREE.CanvasTexture;
  standDeckBump: THREE.CanvasTexture;
  gaugeDial: THREE.CanvasTexture;
  softSprite: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureRepeat(
  tex: THREE.CanvasTexture,
  rx: number,
  ry: number,
  isColor: boolean
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(): ProceduralTextureSet {
  // 1. Brushed Inconel 718 / Aerospace Titanium
  const [incC, incCtx] = makeCanvas(512, 512);
  const [incBC, incBCtx] = makeCanvas(512, 512);
  const rand1 = seededRandom(4207);

  const incGrad = incCtx.createLinearGradient(0, 0, 0, 512);
  incGrad.addColorStop(0, '#8d98a6');
  incGrad.addColorStop(0.25, '#a2adb9');
  incGrad.addColorStop(0.5, '#7e8997');
  incGrad.addColorStop(0.75, '#99a4b1');
  incGrad.addColorStop(1, '#85909e');
  incCtx.fillStyle = incGrad;
  incCtx.fillRect(0, 0, 512, 512);

  incBCtx.fillStyle = '#808080';
  incBCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y++) {
    const v = Math.floor(110 + (rand1() - 0.5) * 44);
    incCtx.fillStyle = `rgba(${v + 25}, ${v + 30}, ${v + 38}, 0.22)`;
    incCtx.fillRect(0, y, 512, 1);

    const b = Math.floor(128 + (rand1() - 0.5) * 70);
    incBCtx.fillStyle = `rgb(${b},${b},${b})`;
    incBCtx.fillRect(0, y, 512, 1);
  }
  // Machined weld seam & subtle heat-tinted band
  for (const seamY of [128, 384]) {
    const heat = incCtx.createLinearGradient(0, seamY - 14, 0, seamY + 14);
    heat.addColorStop(0, 'rgba(130, 100, 175, 0)');
    heat.addColorStop(0.45, 'rgba(155, 118, 95, 0.25)');
    heat.addColorStop(0.5, 'rgba(65, 72, 84, 0.55)');
    heat.addColorStop(0.55, 'rgba(110, 128, 170, 0.22)');
    heat.addColorStop(1, 'rgba(130, 100, 175, 0)');
    incCtx.fillStyle = heat;
    incCtx.fillRect(0, seamY - 14, 512, 28);

    incBCtx.fillStyle = '#383838';
    incBCtx.fillRect(0, seamY - 1, 512, 2);
  }

  const inconelAlbedo = configureRepeat(new THREE.CanvasTexture(incC), 2, 2, true);
  const inconelBump = configureRepeat(new THREE.CanvasTexture(incBC), 2, 2, false);

  // 2. Milled CuCrZr Copper-Alloy Combustion Chamber Liner (vertical regenerative channels)
  const [copC, copCtx] = makeCanvas(512, 512);
  const [copBC, copBCtx] = makeCanvas(512, 512);
  const rand2 = seededRandom(8891);

  const copGrad = copCtx.createLinearGradient(0, 0, 0, 512);
  copGrad.addColorStop(0, '#c87344');
  copGrad.addColorStop(0.45, '#e08b55');
  copGrad.addColorStop(0.72, '#c5673b');
  copGrad.addColorStop(1, '#9e4c2b');
  copCtx.fillStyle = copGrad;
  copCtx.fillRect(0, 0, 512, 512);

  copBCtx.fillStyle = '#808080';
  copBCtx.fillRect(0, 0, 512, 512);

  const channelCount = 64;
  const colW = 512 / channelCount;
  for (let i = 0; i < channelCount; i++) {
    const x = i * colW;
    // Recessed cooling channel groove
    copCtx.fillStyle = 'rgba(42, 18, 10, 0.42)';
    copCtx.fillRect(x, 0, colW * 0.42, 512);
    // Raised milled copper fin
    copCtx.fillStyle = 'rgba(255, 195, 145, 0.25)';
    copCtx.fillRect(x + colW * 0.42, 0, colW * 0.52, 512);

    copBCtx.fillStyle = '#303030';
    copBCtx.fillRect(x, 0, colW * 0.42, 512);
    copBCtx.fillStyle = '#dcdcdc';
    copBCtx.fillRect(x + colW * 0.42, 0, colW * 0.52, 512);
  }
  // Micro-lathe horizontal chatter marks
  for (let y = 0; y < 512; y += 2) {
    const alpha = 0.05 + rand2() * 0.06;
    copCtx.fillStyle = `rgba(255, 220, 185, ${alpha.toFixed(3)})`;
    copCtx.fillRect(0, y, 512, 1);
  }

  const copperAlbedo = configureRepeat(new THREE.CanvasTexture(copC), 3, 1, true);
  const copperBump = configureRepeat(new THREE.CanvasTexture(copBC), 3, 1, false);

  // 3. Braided Stainless-Steel Flex Hose Mesh
  const [brC, brCtx] = makeCanvas(256, 256);
  const [brBC, brBCtx] = makeCanvas(256, 256);

  brCtx.fillStyle = '#6f7985';
  brCtx.fillRect(0, 0, 256, 256);
  brBCtx.fillStyle = '#404040';
  brBCtx.fillRect(0, 0, 256, 256);

  const step = 16;
  brCtx.lineWidth = 4;
  brBCtx.lineWidth = 5;
  for (let i = -256; i < 512; i += step) {
    brCtx.strokeStyle = '#aeb9c6';
    brCtx.beginPath();
    brCtx.moveTo(i, 0);
    brCtx.lineTo(i + 256, 256);
    brCtx.stroke();

    brCtx.strokeStyle = '#929eab';
    brCtx.beginPath();
    brCtx.moveTo(i + 256, 0);
    brCtx.lineTo(i, 256);
    brCtx.stroke();

    brBCtx.strokeStyle = '#e5e5e5';
    brBCtx.beginPath();
    brBCtx.moveTo(i, 0);
    brBCtx.lineTo(i + 256, 256);
    brBCtx.stroke();

    brBCtx.strokeStyle = '#c4c4c4';
    brBCtx.beginPath();
    brBCtx.moveTo(i + 256, 0);
    brBCtx.lineTo(i, 256);
    brBCtx.stroke();
  }

  const braidAlbedo = configureRepeat(new THREE.CanvasTexture(brC), 4, 14, true);
  const braidBump = configureRepeat(new THREE.CanvasTexture(brBC), 4, 14, false);

  // 4. Cryogenic LOX/CH4 Frosted Metal Rime (matte realistic frost, never neon-white)
  const [frC, frCtx] = makeCanvas(256, 256);
  const rand3 = seededRandom(1337);
  frCtx.fillStyle = '#6c8aa3';
  frCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = rand3() * 256;
    const y = rand3() * 256;
    const r = 1 + rand3() * 6;
    const alpha = 0.08 + rand3() * 0.22;
    frCtx.fillStyle = rand3() > 0.45 ? `rgba(195, 224, 242, ${alpha})` : `rgba(82, 134, 174, ${alpha})`;
    frCtx.beginPath();
    frCtx.arc(x, y, r, 0, Math.PI * 2);
    frCtx.fill();
  }
  const frostAlbedo = configureRepeat(new THREE.CanvasTexture(frC), 2, 2, true);

  // 5. Heavy Brushed Titanium Test-Stand Plinth & Deck Texture
  const [stC, stCtx] = makeCanvas(512, 512);
  const [stBC, stBCtx] = makeCanvas(512, 512);
  const rand4 = seededRandom(5519);

  stCtx.fillStyle = '#232a36';
  stCtx.fillRect(0, 0, 512, 512);
  stBCtx.fillStyle = '#808080';
  stBCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 600; i++) {
    const y = Math.floor(rand4() * 512);
    const tone = 30 + Math.floor(rand4() * 18);
    stCtx.fillStyle = `rgba(${tone + 10}, ${tone + 15}, ${tone + 24}, 0.35)`;
    stCtx.fillRect(0, y, 512, 1);
  }
  // Bolted steel deck grid seams
  stCtx.strokeStyle = 'rgba(10, 14, 20, 0.78)';
  stCtx.lineWidth = 3;
  stBCtx.strokeStyle = '#222222';
  stBCtx.lineWidth = 4;
  for (let g = 0; g <= 512; g += 128) {
    stCtx.beginPath();
    stCtx.moveTo(g, 0);
    stCtx.lineTo(g, 512);
    stCtx.moveTo(0, g);
    stCtx.lineTo(512, g);
    stCtx.stroke();

    stBCtx.beginPath();
    stBCtx.moveTo(g, 0);
    stBCtx.lineTo(g, 512);
    stBCtx.moveTo(0, g);
    stBCtx.lineTo(512, g);
    stBCtx.stroke();
  }
  // Corner hex-bolt recesses
  for (let gx = 0; gx < 512; gx += 128) {
    for (let gy = 0; gy < 512; gy += 128) {
      for (const [ox, oy] of [[12, 12], [116, 12], [12, 116], [116, 116]]) {
        stCtx.fillStyle = '#3a4659';
        stCtx.beginPath();
        stCtx.arc(gx + ox, gy + oy, 3.2, 0, Math.PI * 2);
        stCtx.fill();
        stBCtx.fillStyle = '#cfcfcf';
        stBCtx.beginPath();
        stBCtx.arc(gx + ox, gy + oy, 3.5, 0, Math.PI * 2);
        stBCtx.fill();
      }
    }
  }
  // Subtle aerospace ruler ticks
  stCtx.fillStyle = 'rgba(130, 175, 225, 0.22)';
  for (let t = 8; t < 512; t += 16) {
    const h = t % 64 === 0 ? 10 : 5;
    stCtx.fillRect(t, 4, 1.5, h);
  }

  const standDeckAlbedo = configureRepeat(new THREE.CanvasTexture(stC), 3, 3, true);
  const standDeckBump = configureRepeat(new THREE.CanvasTexture(stBC), 3, 3, false);

  // 6. Aerospace Pressure Gauge Dial
  const [gC, gCtx] = makeCanvas(256, 256);
  gCtx.fillStyle = '#0e141f';
  gCtx.fillRect(0, 0, 256, 256);
  gCtx.beginPath();
  gCtx.arc(128, 128, 116, 0, Math.PI * 2);
  gCtx.fillStyle = '#121b2b';
  gCtx.fill();
  gCtx.lineWidth = 8;
  gCtx.strokeStyle = '#79899c';
  gCtx.stroke();

  // Dial ticks
  for (let i = 0; i <= 24; i++) {
    const ang = Math.PI * 0.75 + (i / 24) * Math.PI * 1.5;
    const isMajor = i % 4 === 0;
    const r0 = isMajor ? 82 : 92;
    const r1 = 104;
    gCtx.strokeStyle = i >= 19 ? '#ff5b3b' : '#b7d4f5';
    gCtx.lineWidth = isMajor ? 3.5 : 1.8;
    gCtx.beginPath();
    gCtx.moveTo(128 + Math.cos(ang) * r0, 128 + Math.sin(ang) * r0);
    gCtx.lineTo(128 + Math.cos(ang) * r1, 128 + Math.sin(ang) * r1);
    gCtx.stroke();
  }
  gCtx.fillStyle = '#9ac6f5';
  gCtx.font = 'bold 20px monospace';
  gCtx.textAlign = 'center';
  gCtx.fillText('300 BAR', 128, 174);
  gCtx.fillStyle = '#5bd2ff';
  gCtx.font = 'bold 14px monospace';
  gCtx.fillText('FFSC-01', 128, 92);

  // Needle pointing near 300 bar
  const needleAng = Math.PI * 0.75 + 0.82 * Math.PI * 1.5;
  gCtx.strokeStyle = '#ff6b35';
  gCtx.lineWidth = 4;
  gCtx.beginPath();
  gCtx.moveTo(128, 128);
  gCtx.lineTo(128 + Math.cos(needleAng) * 84, 128 + Math.sin(needleAng) * 84);
  gCtx.stroke();
  gCtx.beginPath();
  gCtx.arc(128, 128, 10, 0, Math.PI * 2);
  gCtx.fillStyle = '#d4e0ef';
  gCtx.fill();

  const gaugeDial = new THREE.CanvasTexture(gC);
  gaugeDial.colorSpace = THREE.SRGBColorSpace;
  gaugeDial.needsUpdate = true;

  // 7. Smooth Multi-Lobe Cloud Mist Sprite for Ethereal Cryogenic Vapor & Embers
  const [spC, spCtx] = makeCanvas(128, 128);
  const lobes: Array<[number, number, number, number]> = [
    [64, 64, 56, 0.55],
    [48, 56, 38, 0.34],
    [80, 58, 36, 0.32],
    [58, 76, 36, 0.30],
    [72, 46, 32, 0.28],
  ];
  for (const [cx, cy, radius, peak] of lobes) {
    const rad = spCtx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    rad.addColorStop(0, `rgba(225, 244, 255, ${peak})`);
    rad.addColorStop(0.45, `rgba(175, 220, 250, ${(peak * 0.42).toFixed(3)})`);
    rad.addColorStop(1, 'rgba(130, 190, 245, 0.0)');
    spCtx.fillStyle = rad;
    spCtx.fillRect(0, 0, 128, 128);
  }
  const softSprite = new THREE.CanvasTexture(spC);
  softSprite.colorSpace = THREE.SRGBColorSpace;
  softSprite.needsUpdate = true;

  return {
    inconelAlbedo,
    inconelBump,
    copperAlbedo,
    copperBump,
    braidAlbedo,
    braidBump,
    frostAlbedo,
    standDeckAlbedo,
    standDeckBump,
    gaugeDial,
    softSprite,
  };
}
