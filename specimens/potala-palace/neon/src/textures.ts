import * as THREE from 'three';

export interface ProceduralTextures {
  whiteWallMap: THREE.CanvasTexture;
  whiteWallBump: THREE.CanvasTexture;
  redWallMap: THREE.CanvasTexture;
  redWallBump: THREE.CanvasTexture;
  bianmaMap: THREE.CanvasTexture;
  bianmaBump: THREE.CanvasTexture;
  graniteMap: THREE.CanvasTexture;
  graniteBump: THREE.CanvasTexture;
  giltRoofMap: THREE.CanvasTexture;
  giltRoofBump: THREE.CanvasTexture;
  walnutMap: THREE.CanvasTexture;
  beamMandalaMap: THREE.CanvasTexture;
  stonePavingMap: THREE.CanvasTexture;
  prayerFlagMap: THREE.CanvasTexture;
  willowLeafMap: THREE.CanvasTexture;
  plaqueMap: THREE.CanvasTexture;
  flameMap: THREE.CanvasTexture;
  smokeMap: THREE.CanvasTexture;
  awningStripeMap: THREE.CanvasTexture;
  snowflakeMap: THREE.CanvasTexture;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(): ProceduralTextures {
  // 1. Tibetan White Palace Lime-Washed Masonry (strictly capped luminance <= 0.78)
  const [wwC, wwCtx] = makeCanvas(512, 512);
  const [wwBC, wwBCtx] = makeCanvas(512, 512);
  {
    const rng = seededRandom(101);
    const grad = wwCtx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#c7bfb0');
    grad.addColorStop(0.55, '#cfc8ba');
    grad.addColorStop(1, '#b8ae9e');
    wwCtx.fillStyle = grad;
    wwCtx.fillRect(0, 0, 512, 512);

    wwBCtx.fillStyle = '#808080';
    wwBCtx.fillRect(0, 0, 512, 512);

    // Subtle stone masonry courses under thick milk-lime whitewash
    for (let y = 0; y < 512; y += 24) {
      const shade = Math.floor(194 + (rng() - 0.5) * 14);
      wwCtx.fillStyle = `rgba(${shade - 10}, ${shade - 14}, ${shade - 22}, 0.25)`;
      wwCtx.fillRect(0, y, 512, 2);
      wwBCtx.fillStyle = 'rgba(92,92,92,0.55)';
      wwBCtx.fillRect(0, y, 512, 2);

      let x = (y / 24) % 2 === 0 ? 0 : 28;
      while (x < 512) {
        const bw = 42 + Math.floor(rng() * 44);
        const v = Math.floor(198 + (rng() - 0.5) * 18);
        wwCtx.fillStyle = `rgba(${v}, ${v - 5}, ${v - 13}, 0.22)`;
        wwCtx.fillRect(x + 1, y + 2, bw - 2, 20);
        const bv = Math.floor(128 + (rng() - 0.5) * 34);
        wwBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        wwBCtx.fillRect(x + 1, y + 2, bw - 2, 20);
        x += bw;
      }
    }

    // Authentic Tibetan vertical whitewash pour & weathered rain streaks
    for (let i = 0; i < 140; i++) {
      const sx = rng() * 512;
      const sy = rng() * 260;
      const sh = 90 + rng() * 260;
      const sw = 2 + rng() * 7;
      const isDark = rng() > 0.55;
      const g = wwCtx.createLinearGradient(sx, sy, sx, sy + sh);
      if (isDark) {
        g.addColorStop(0, 'rgba(138, 126, 110, 0.16)');
        g.addColorStop(1, 'rgba(138, 126, 110, 0)');
      } else {
        g.addColorStop(0, 'rgba(218, 212, 200, 0.18)');
        g.addColorStop(1, 'rgba(218, 212, 200, 0)');
      }
      wwCtx.fillStyle = g;
      wwCtx.fillRect(sx, sy, sw, sh);
    }
  }

  // 2. Red Palace Ochre-Crimson Rammed Earth & Plaster
  const [rwC, rwCtx] = makeCanvas(512, 512);
  const [rwBC, rwBCtx] = makeCanvas(512, 512);
  {
    const rng = seededRandom(202);
    const grad = rwCtx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#6e231c');
    grad.addColorStop(0.5, '#822c23');
    grad.addColorStop(1, '#68211a');
    rwCtx.fillStyle = grad;
    rwCtx.fillRect(0, 0, 512, 512);

    rwBCtx.fillStyle = '#808080';
    rwBCtx.fillRect(0, 0, 512, 512);

    // Rammed-earth horizontal strata & masonry texture
    for (let y = 0; y < 512; y += 16) {
      const alpha = 0.08 + rng() * 0.12;
      rwCtx.fillStyle = rng() > 0.5 ? `rgba(155, 58, 42, ${alpha})` : `rgba(74, 18, 16, ${alpha})`;
      rwCtx.fillRect(0, y, 512, 14);
      const bv = Math.floor(115 + rng() * 30);
      rwBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      rwBCtx.fillRect(0, y, 512, 14);
    }

    // Vertical ochre wash streaks & fine plaster mottling
    for (let i = 0; i < 180; i++) {
      const x = rng() * 512;
      const y = rng() * 440;
      const w = 3 + rng() * 14;
      const h = 40 + rng() * 180;
      rwCtx.fillStyle =
        rng() > 0.5 ? 'rgba(158, 66, 46, 0.12)' : 'rgba(56, 14, 12, 0.14)';
      rwCtx.fillRect(x, y, w, h);
    }
    for (let i = 0; i < 600; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const r = 1 + rng() * 2.5;
      const bv = Math.floor(96 + rng() * 64);
      rwBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
      rwBCtx.fillRect(x, y, r, r);
    }
  }

  // 3. Bianma-cao (边玛草) Willow-Twig Parapet Frieze
  const [bmC, bmCtx] = makeCanvas(512, 256);
  const [bmBC, bmBCtx] = makeCanvas(512, 256);
  {
    const rng = seededRandom(303);
    bmCtx.fillStyle = '#331113';
    bmCtx.fillRect(0, 0, 512, 256);
    bmBCtx.fillStyle = '#606060';
    bmBCtx.fillRect(0, 0, 512, 256);

    // Tightly packed horizontal crimson-dyed tamarisk twig ends
    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 512; x += 6) {
        const lum = rng();
        const r = Math.floor(42 + lum * 42);
        const g = Math.floor(12 + lum * 14);
        const b = Math.floor(14 + lum * 15);
        bmCtx.fillStyle = `rgb(${r},${g},${b})`;
        bmCtx.fillRect(x, y, 5, 3);

        const bv = Math.floor(70 + lum * 130);
        bmBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bmBCtx.fillRect(x, y, 5, 3);
      }
    }
    // Subtle dark horizontal binding bands & warm gold lower fillet
    bmCtx.fillStyle = '#20080a';
    bmCtx.fillRect(0, 0, 512, 12);
    bmCtx.fillRect(0, 238, 512, 18);
    bmCtx.fillStyle = '#b98b3e';
    bmCtx.fillRect(0, 228, 512, 6);
  }

  // 4. Stratified Marpo Ri Himalayan Granite
  const [grC, grCtx] = makeCanvas(512, 512);
  const [grBC, grBCtx] = makeCanvas(512, 512);
  {
    const rng = seededRandom(404);
    grCtx.fillStyle = '#5c5550';
    grCtx.fillRect(0, 0, 512, 512);
    grBCtx.fillStyle = '#808080';
    grBCtx.fillRect(0, 0, 512, 512);

    // Fractured diagonal geological strata with Red Hill (Marpo Ri) iron-ochre mineral veins
    for (let i = 0; i < 240; i++) {
      const y = rng() * 512;
      const x = rng() * 512;
      const w = 40 + rng() * 160;
      const h = 8 + rng() * 28;
      const angle = (rng() - 0.5) * 0.28;
      const choice = rng();
      grCtx.save();
      grCtx.translate(x, y);
      grCtx.rotate(angle);
      if (choice < 0.35) {
        grCtx.fillStyle = 'rgba(116, 86, 68, 0.34)'; // iron-ochre Marpo Ri tint
      } else if (choice < 0.72) {
        grCtx.fillStyle = 'rgba(72, 70, 74, 0.42)'; // slate granite
      } else {
        grCtx.fillStyle = 'rgba(136, 128, 118, 0.28)'; // pale quartz band
      }
      grCtx.fillRect(-w * 0.5, -h * 0.5, w, h);
      grCtx.restore();

      grBCtx.save();
      grBCtx.translate(x, y);
      grBCtx.rotate(angle);
      const bv = Math.floor(70 + rng() * 130);
      grBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.45)`;
      grBCtx.fillRect(-w * 0.5, -h * 0.5, w, h);
      grBCtx.restore();
    }

    // Crisp rock crevices & fault lines
    grCtx.strokeStyle = 'rgba(34, 30, 28, 0.45)';
    grBCtx.strokeStyle = 'rgba(20, 20, 20, 0.72)';
    for (let i = 0; i < 65; i++) {
      let cx = rng() * 512;
      let cy = rng() * 512;
      grCtx.lineWidth = 1 + rng() * 2;
      grBCtx.lineWidth = 1.5 + rng() * 2.5;
      grCtx.beginPath();
      grBCtx.beginPath();
      grCtx.moveTo(cx, cy);
      grBCtx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (rng() - 0.35) * 44;
        cy += (rng() - 0.5) * 24;
        grCtx.lineTo(cx, cy);
        grBCtx.lineTo(cx, cy);
      }
      grCtx.stroke();
      grBCtx.stroke();
    }
  }

  // 5. Gilded Bronze Corrugated Han-Tibetan Roof Tiles (鎏金铜瓦)
  const [glC, glCtx] = makeCanvas(512, 512);
  const [glBC, glBCtx] = makeCanvas(512, 512);
  {
    const rng = seededRandom(505);
    glCtx.fillStyle = '#c89738';
    glCtx.fillRect(0, 0, 512, 512);
    glBCtx.fillStyle = '#808080';
    glBCtx.fillRect(0, 0, 512, 512);

    const colW = 16;
    for (let x = 0; x < 512; x += colW) {
      const g = glCtx.createLinearGradient(x, 0, x + colW, 0);
      g.addColorStop(0.0, '#8a5d1c');
      g.addColorStop(0.28, '#e3b856');
      g.addColorStop(0.52, '#f5d47a');
      g.addColorStop(0.78, '#c99635');
      g.addColorStop(1.0, '#7c5218');
      glCtx.fillStyle = g;
      glCtx.fillRect(x, 0, colW, 512);

      const bg = glBCtx.createLinearGradient(x, 0, x + colW, 0);
      bg.addColorStop(0.0, '#303030');
      bg.addColorStop(0.5, '#f0f0f0');
      bg.addColorStop(1.0, '#303030');
      glBCtx.fillStyle = bg;
      glBCtx.fillRect(x, 0, colW, 512);
    }

    // Horizontal overlapping tile drip seams
    for (let y = 0; y < 512; y += 32) {
      glCtx.fillStyle = 'rgba(90, 55, 14, 0.35)';
      glCtx.fillRect(0, y, 512, 3);
      glBCtx.fillStyle = 'rgba(40, 40, 40, 0.55)';
      glBCtx.fillRect(0, y, 512, 3);
    }

    // Subtle hammered gilt patina
    for (let i = 0; i < 200; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      glCtx.fillStyle = rng() > 0.5 ? 'rgba(255, 232, 162, 0.10)' : 'rgba(104, 64, 18, 0.12)';
      glCtx.fillRect(x, y, 8 + rng() * 14, 6 + rng() * 16);
    }
  }

  // 6. Dark Walnut Museum Plinth Wood Grain
  const [waC, waCtx] = makeCanvas(512, 256);
  {
    const rng = seededRandom(606);
    waCtx.fillStyle = '#241812';
    waCtx.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 2) {
      const v = Math.sin(y * 0.14) * 0.5 + 0.5;
      const r = Math.floor(32 + v * 20 + (rng() - 0.5) * 6);
      const g = Math.floor(20 + v * 12 + (rng() - 0.5) * 4);
      const b = Math.floor(14 + v * 8 + (rng() - 0.5) * 3);
      waCtx.fillStyle = `rgb(${r},${g},${b})`;
      waCtx.fillRect(0, y, 512, 2);
    }
  }

  // 7. Painted Tibetan Beam & Mandala Ceiling Texture (灵塔殿彩绘梁枋藻井)
  const [mdC, mdCtx] = makeCanvas(512, 512);
  {
    mdCtx.fillStyle = '#6f1d18';
    mdCtx.fillRect(0, 0, 512, 512);

    // Ornate gold & turquoise geometric Tibetan ceiling coffer
    mdCtx.strokeStyle = '#dfae4f';
    mdCtx.lineWidth = 10;
    mdCtx.strokeRect(18, 18, 476, 476);

    mdCtx.fillStyle = '#1b5363';
    mdCtx.fillRect(42, 42, 428, 428);

    mdCtx.strokeStyle = '#e5bc63';
    mdCtx.lineWidth = 5;
    mdCtx.strokeRect(56, 56, 400, 400);

    // Central golden lotus mandala
    const cx = 256;
    const cy = 256;
    mdCtx.fillStyle = '#8b241c';
    mdCtx.beginPath();
    mdCtx.arc(cx, cy, 155, 0, Math.PI * 2);
    mdCtx.fill();

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      mdCtx.save();
      mdCtx.translate(cx, cy);
      mdCtx.rotate(a);
      mdCtx.fillStyle = i % 2 === 0 ? '#e3b351' : '#c84b31';
      mdCtx.beginPath();
      mdCtx.ellipse(98, 0, 42, 16, 0, 0, Math.PI * 2);
      mdCtx.fill();
      mdCtx.restore();
    }

    mdCtx.fillStyle = '#1d6c5d';
    mdCtx.beginPath();
    mdCtx.arc(cx, cy, 62, 0, Math.PI * 2);
    mdCtx.fill();

    mdCtx.strokeStyle = '#f2cc72';
    mdCtx.lineWidth = 6;
    mdCtx.beginPath();
    mdCtx.arc(cx, cy, 44, 0, Math.PI * 2);
    mdCtx.stroke();
  }

  // 8. Courtyard & Step Stone Paving
  const [stC, stCtx] = makeCanvas(256, 256);
  {
    const rng = seededRandom(808);
    stCtx.fillStyle = '#9c9282';
    stCtx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 32) {
        const d = Math.floor((rng() - 0.5) * 26);
        stCtx.fillStyle = `rgb(${156 + d}, ${146 + d}, ${130 + d})`;
        stCtx.fillRect(x + 1, y + 1, 30, 30);
      }
    }
  }

  // 9. Tibetan Prayer Flag Lung-ta Woodblock Motif (grayscale tinted by vertex colors)
  const [pfC, pfCtx] = makeCanvas(128, 128);
  {
    pfCtx.fillStyle = '#f2ede4';
    pfCtx.fillRect(0, 0, 128, 128);
    pfCtx.strokeStyle = 'rgba(40, 32, 26, 0.36)';
    pfCtx.lineWidth = 4;
    pfCtx.strokeRect(8, 8, 112, 112);

    // Stylized woodblock script lines & central Lung-ta medallion
    pfCtx.fillStyle = 'rgba(40, 32, 26, 0.34)';
    pfCtx.beginPath();
    pfCtx.arc(64, 54, 22, 0, Math.PI * 2);
    pfCtx.stroke();
    pfCtx.fillRect(54, 48, 20, 12);

    for (let y = 86; y <= 108; y += 7) {
      pfCtx.fillRect(20, y, 88, 2.5);
    }
    pfCtx.fillRect(20, 18, 88, 3);
  }

  // 10. Delicate Alpha-Cutout Plateau Golden-Olive Willow Foliage Cluster
  const [wlC, wlCtx] = makeCanvas(256, 256);
  {
    const rng = seededRandom(1010);
    wlCtx.clearRect(0, 0, 256, 256);

    // Slender drooping willow twigs
    wlCtx.strokeStyle = '#5c4b34';
    wlCtx.lineWidth = 2.5;
    for (let t = 0; t < 7; t++) {
      const sx = 128 + (t - 3) * 18;
      wlCtx.beginPath();
      wlCtx.moveTo(128, 28);
      wlCtx.quadraticCurveTo(sx, 110, sx + (t - 3) * 14, 232);
      wlCtx.stroke();
    }

    // Hundreds of slender delicate willow leaves in sunlit plateau gold-olive tones
    for (let i = 0; i < 165; i++) {
      const a = rng() * Math.PI * 2;
      const rad = Math.sqrt(rng()) * 102;
      const lx = 128 + Math.cos(a) * rad * 0.92;
      const ly = 132 + Math.sin(a) * rad * 0.96;
      const rot = Math.PI * 0.5 + (rng() - 0.5) * 0.9;
      const len = 11 + rng() * 11;
      const wid = 2.6 + rng() * 2.2;
      const palette = ['#b79d47', '#cbb052', '#8c9445', '#a39941', '#d6bd60', '#737d3d'];
      wlCtx.save();
      wlCtx.translate(lx, ly);
      wlCtx.rotate(rot);
      wlCtx.fillStyle = palette[Math.floor(rng() * palette.length)];
      wlCtx.beginPath();
      wlCtx.ellipse(0, 0, len, wid, 0, 0, Math.PI * 2);
      wlCtx.fill();
      wlCtx.restore();
    }
  }

  // 11. Engraved Brushed-Brass Museum Nameplate
  const [plC, plCtx] = makeCanvas(512, 128);
  {
    const g = plCtx.createLinearGradient(0, 0, 512, 128);
    g.addColorStop(0, '#785a26');
    g.addColorStop(0.35, '#c79e4a');
    g.addColorStop(0.5, '#e2be6c');
    g.addColorStop(0.7, '#b58a38');
    g.addColorStop(1, '#6d5020');
    plCtx.fillStyle = g;
    plCtx.fillRect(0, 0, 512, 128);

    plCtx.strokeStyle = '#36230a';
    plCtx.lineWidth = 4;
    plCtx.strokeRect(10, 10, 492, 108);

    plCtx.fillStyle = '#241607';
    plCtx.textAlign = 'center';
    plCtx.font = 'bold 34px "Songti SC", "STSong", serif';
    plCtx.fillText('布 达 拉 宫 · 玛 布 日 山', 256, 62);
    plCtx.font = '600 17px ui-monospace, monospace';
    plCtx.fillText('POTALA PALACE  ·  LHASA 3,700M  ·  1:250', 256, 96);
  }

  // 12. Soft Radial Flame / Dust Glow Sprite
  const [flC, flCtx] = makeCanvas(128, 128);
  {
    const g = flCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(255, 250, 224, 1.0)');
    g.addColorStop(0.28, 'rgba(255, 198, 92, 0.88)');
    g.addColorStop(0.62, 'rgba(235, 124, 34, 0.34)');
    g.addColorStop(1.0, 'rgba(220, 80, 10, 0.0)');
    flCtx.fillStyle = g;
    flCtx.fillRect(0, 0, 128, 128);
  }

  // 13. Soft Ivory Juniper Incense Smoke Wisp (`煨桑青烟`)
  const [smC, smCtx] = makeCanvas(128, 128);
  {
    const g = smCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
    g.addColorStop(0.0, 'rgba(235, 232, 226, 0.72)');
    g.addColorStop(0.45, 'rgba(216, 218, 224, 0.36)');
    g.addColorStop(1.0, 'rgba(200, 206, 218, 0.0)');
    smCtx.fillStyle = g;
    smCtx.fillRect(0, 0, 128, 128);
  }

  // 14. Authentic Tibetan Striped Silk Sun-Awning (`藏式遮阳彩帷 / 香布`)
  const [awC, awCtx] = makeCanvas(128, 128);
  {
    awCtx.fillStyle = '#8b211b';
    awCtx.fillRect(0, 0, 128, 128);
    // Horizontal Tibetan brocade valance stripes (crimson, indigo, gold, ivory, crimson)
    awCtx.fillStyle = '#203c66';
    awCtx.fillRect(0, 18, 128, 16);
    awCtx.fillStyle = '#d9a43d';
    awCtx.fillRect(0, 34, 128, 14);
    awCtx.fillStyle = '#ded7c8';
    awCtx.fillRect(0, 48, 128, 14);
    awCtx.fillStyle = '#8b211b';
    awCtx.fillRect(0, 62, 128, 42);
    awCtx.fillStyle = '#d9a43d';
    awCtx.fillRect(0, 104, 128, 12);
    // Subtle vertical cloth pleats
    for (let x = 0; x < 128; x += 12) {
      awCtx.fillStyle = 'rgba(20, 8, 6, 0.22)';
      awCtx.fillRect(x, 0, 3, 128);
    }
  }

  // 15. Delicate Snowflake Sprite
  const [snC, snCtx] = makeCanvas(64, 64);
  {
    const g = snCtx.createRadialGradient(32, 32, 1, 32, 32, 28);
    g.addColorStop(0.0, 'rgba(244, 249, 255, 0.96)');
    g.addColorStop(0.42, 'rgba(224, 236, 250, 0.65)');
    g.addColorStop(1.0, 'rgba(200, 220, 245, 0.0)');
    snCtx.fillStyle = g;
    snCtx.fillRect(0, 0, 64, 64);
  }

  return {
    whiteWallMap: configureTexture(wwC, 2, 2, true),
    whiteWallBump: configureTexture(wwBC, 2, 2, false),
    redWallMap: configureTexture(rwC, 2, 2, true),
    redWallBump: configureTexture(rwBC, 2, 2, false),
    bianmaMap: configureTexture(bmC, 4, 1, true),
    bianmaBump: configureTexture(bmBC, 4, 1, false),
    graniteMap: configureTexture(grC, 3, 2, true),
    graniteBump: configureTexture(grBC, 3, 2, false),
    giltRoofMap: configureTexture(glC, 3, 1, true),
    giltRoofBump: configureTexture(glBC, 3, 1, false),
    walnutMap: configureTexture(waC, 2, 1, true),
    beamMandalaMap: configureTexture(mdC, 1, 1, true),
    stonePavingMap: configureTexture(stC, 4, 4, true),
    prayerFlagMap: configureTexture(pfC, 1, 1, true),
    willowLeafMap: configureTexture(wlC, 1, 1, true),
    plaqueMap: configureTexture(plC, 1, 1, true),
    flameMap: configureTexture(flC, 1, 1, true),
    smokeMap: configureTexture(smC, 1, 1, true),
    awningStripeMap: configureTexture(awC, 1, 1, true),
    snowflakeMap: configureTexture(snC, 1, 1, true),
  };
}
