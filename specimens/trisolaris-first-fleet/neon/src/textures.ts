import * as THREE from 'three';

export interface HullPBRTextures {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

export interface MaterialTextureBundle {
  hull: HullPBRTextures;
  ring: HullPBRTextures;
  envMap: THREE.Texture;
  dispose: () => void;
}

/** Deterministic PRNG (Mulberry32) */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Generates an austere, dark obsidian-titanium alien hull PBR set (1024x1024):
 * - Sleek dark monolith armor plates with subtle satin-vs-matte metallic variance (NO white wireframe lines!)
 * - Ultra-fine brushed titanium longitudinal grain (zero rivets, zero rust, zero human markings)
 * - Clean subtle tangent-space normal map from smooth stepped architectural bevels
 * - Selective hairline cold Cherenkov conduits nestled deep in recessed canyons
 */
function createAlienHullTextures(maxAnisotropy: number): HullPBRTextures {
  const size = 1024;
  const rng = createRng(420193);

  const height = new Float32Array(size * size);
  const panelTone = new Float32Array(size * size);
  const panelRough = new Float32Array(size * size);
  const emissiveMask = new Float32Array(size * size);

  for (let i = 0; i < size * size; i++) {
    height[i] = 0.72;
    panelTone[i] = 0.45;
    panelRough[i] = 0.34;
    emissiveMask[i] = 0.0;
  }

  interface RectPlate {
    x: number;
    y: number;
    w: number;
    h: number;
    level: number;
    tone: number;
    rough: number;
    elev: number;
    chamfer: number;
  }

  const plates: RectPlate[] = [];
  const queue: Array<{ x: number; y: number; w: number; h: number; depth: number }> = [
    { x: 0, y: 0, w: size, h: size, depth: 0 },
  ];

  while (queue.length > 0) {
    const cell = queue.shift()!;
    // Keep monolith slabs broad, sweeping, and ancient (avoid busy small noisy tiles!)
    const shouldSplit =
      cell.depth < 2 ||
      (cell.depth < 3 && (cell.w > 180 || cell.h > 220) && rng() < 0.65);

    if (!shouldSplit) {
      plates.push({
        x: cell.x,
        y: cell.y,
        w: cell.w,
        h: cell.h,
        level: cell.depth,
        tone: 0.24 + rng() * 0.44, // subtle obsidian-graphite vs satin-titanium contrast
        rough: 0.24 + rng() * 0.28,
        elev: 0.62 + rng() * 0.26,
        chamfer: 5,
      });
      continue;
    }

    const splitVert =
      cell.w > cell.h * 1.1 ? true : cell.h > cell.w * 1.6 ? false : rng() < 0.46;
    const ratio = 0.34 + rng() * 0.32;

    if (splitVert && cell.w >= 140) {
      const w1 = Math.max(72, Math.round((cell.w * ratio) / 8) * 8);
      const w2 = cell.w - w1;
      if (w2 >= 72) {
        queue.push({ x: cell.x, y: cell.y, w: w1, h: cell.h, depth: cell.depth + 1 });
        queue.push({ x: cell.x + w1, y: cell.y, w: w2, h: cell.h, depth: cell.depth + 1 });
        continue;
      }
    }
    if (cell.h >= 160) {
      const h1 = Math.max(80, Math.round((cell.h * ratio) / 8) * 8);
      const h2 = cell.h - h1;
      if (h2 >= 80) {
        queue.push({ x: cell.x, y: cell.y, w: cell.w, h: h1, depth: cell.depth + 1 });
        queue.push({ x: cell.x, y: cell.y + h1, w: cell.w, h: h2, depth: cell.depth + 1 });
        continue;
      }
    }

    plates.push({
      x: cell.x,
      y: cell.y,
      w: cell.w,
      h: cell.h,
      level: cell.depth,
      tone: 0.24 + rng() * 0.44,
      rough: 0.24 + rng() * 0.28,
      elev: 0.62 + rng() * 0.26,
      chamfer: 4,
    });
  }

  for (const p of plates) {
    const groove = 2;
    const bevel = p.chamfer;
    const hasChevron = p.w > 160 && p.h > 180 && rng() < 0.45;
    const chevronSign = rng() < 0.5 ? 1 : -1;
    const chevronOffset = (rng() - 0.5) * 0.28;

    for (let py = p.y; py < p.y + p.h; py++) {
      const ly = py - p.y;
      const dyEdge = Math.min(ly, p.h - 1 - ly);
      for (let px = p.x; px < p.x + p.w; px++) {
        const lx = px - p.x;
        const dxEdge = Math.min(lx, p.w - 1 - lx);
        const edgeDist = Math.min(dxEdge, dyEdge);
        const idx = py * size + px;

        let hVal = p.elev;
        let tVal = p.tone;
        let rVal = p.rough;

        if (edgeDist < groove) {
          // Dark clean seam trough (never bright!)
          hVal = 0.22;
          tVal = 0.08;
          rVal = 0.76;
        } else if (edgeDist < groove + bevel) {
          // Smooth dark metallic micro-bevel (no artificial white albedo outline!)
          const f = (edgeDist - groove) / bevel;
          const smoothF = f * f * (3.0 - 2.0 * f);
          hVal = 0.22 + smoothF * (p.elev - 0.22);
          tVal = 0.1 + smoothF * (p.tone - 0.1);
          rVal = 0.36 + smoothF * (p.rough - 0.36);
        }

        if (hasChevron && edgeDist >= groove + bevel) {
          const u = lx / p.w - 0.5;
          const v = ly / p.h - 0.5;
          const dDiag = Math.abs(u * 0.85 + v * chevronSign * 0.52 + chevronOffset);
          if (dDiag < 0.008) {
            hVal *= 0.62;
            tVal *= 0.52;
            rVal = 0.66;
          } else if (u * 0.85 + v * chevronSign * 0.52 + chevronOffset > 0) {
            tVal = clamp(tVal + 0.06, 0.1, 0.8);
            rVal = clamp(rVal - 0.04, 0.18, 0.8);
          }
        }

        height[idx] = hVal;
        panelTone[idx] = tVal;
        panelRough[idx] = rVal;
      }
    }
  }

  // 2 deep longitudinal resonance canyons with razor-thin cold Cherenkov hairline veins
  const canyonCenters = [256, 768];
  for (const cx of canyonCenters) {
    const halfWidth = 10;
    for (let y = 0; y < size; y++) {
      const segPulse = Math.sin((y / size) * Math.PI * 12.0);
      const isActiveSegment = segPulse > -0.35;
      for (let dx = -halfWidth - 4; dx <= halfWidth + 4; dx++) {
        const x = (cx + dx + size) % size;
        const idx = y * size + x;
        const adx = Math.abs(dx);
        if (adx <= halfWidth) {
          height[idx] = 0.14;
          panelTone[idx] = 0.08;
          panelRough[idx] = 0.68;
          if (adx <= 1 && isActiveSegment) {
            const core = 1.0 - adx / 1.8;
            const mod = 0.45 + 0.55 * Math.max(0, Math.sin((y / size) * Math.PI * 6.0));
            emissiveMask[idx] = Math.max(emissiveMask[idx], core * mod);
          }
        } else {
          const f = (adx - halfWidth) / 4;
          height[idx] = 0.14 + f * (height[idx] - 0.14);
        }
      }
    }
  }

  // Ultra-fine brushed titanium longitudinal anisotropy
  const colStreak = new Float32Array(size);
  for (let x = 0; x < size; x++) {
    colStreak[x] = (rng() - 0.5) * 0.055 + Math.sin(x * 0.37) * 0.015;
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const micro = (rng() - 0.5) * 0.016 + colStreak[x];
      height[idx] = clamp(height[idx] + micro * 0.09, 0, 1);
      panelTone[idx] = clamp(panelTone[idx] + micro * 0.42, 0.05, 0.85);
      panelRough[idx] = clamp(panelRough[idx] - micro * 0.28, 0.18, 0.88);
    }
  }

  const mkCanvas = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  };
  const colorCanvas = mkCanvas();
  const normalCanvas = mkCanvas();
  const roughCanvas = mkCanvas();
  const emissiveCanvas = mkCanvas();

  const cCtx = colorCanvas.getContext('2d')!;
  const nCtx = normalCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;
  const eCtx = emissiveCanvas.getContext('2d')!;

  const cImg = cCtx.createImageData(size, size);
  const nImg = nCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const eImg = eCtx.createImageData(size, size);

  // Subtle refined normal strength so obsidian panels gleam sleekly without harsh grid lines
  const normalStrength = 1.75;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const idx = y * size + x;
      const p4 = idx * 4;

      // True dark volcanic obsidian & smoked liquid-titanium palette (austere, dark, clinical!)
      const t = panelTone[idx];
      cImg.data[p4] = Math.round(clamp(12 + t * 44, 8, 68));
      cImg.data[p4 + 1] = Math.round(clamp(16 + t * 52, 10, 80));
      cImg.data[p4 + 2] = Math.round(clamp(23 + t * 66, 14, 98));
      cImg.data[p4 + 3] = 255;

      const tl = height[ym * size + xm];
      const tc = height[ym * size + x];
      const tr = height[ym * size + xp];
      const ml = height[y * size + xm];
      const mr = height[y * size + xp];
      const bl = height[yp * size + xm];
      const bc = height[yp * size + x];
      const br = height[yp * size + xp];

      const dx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * normalStrength;
      const dy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * normalStrength;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + 1.0);

      nImg.data[p4] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      nImg.data[p4 + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      nImg.data[p4 + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      nImg.data[p4 + 3] = 255;

      const rByte = Math.round(clamp((panelRough[idx] * 0.85 + 0.14) * 255, 64, 236));
      rImg.data[p4] = rByte;
      rImg.data[p4 + 1] = rByte;
      rImg.data[p4 + 2] = rByte;
      rImg.data[p4 + 3] = 255;

      const em = emissiveMask[idx];
      if (em > 0.01) {
        eImg.data[p4] = Math.round(clamp(em * 100, 0, 255));
        eImg.data[p4 + 1] = Math.round(clamp(em * 195, 0, 255));
        eImg.data[p4 + 2] = Math.round(clamp(em * 255, 0, 255));
      } else {
        eImg.data[p4] = 0;
        eImg.data[p4 + 1] = 0;
        eImg.data[p4 + 2] = 0;
      }
      eImg.data[p4 + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);

  const configure = (canvas: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAnisotropy;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: configure(colorCanvas, true),
    normalMap: configure(normalCanvas, false),
    roughnessMap: configure(roughCanvas, false),
    emissiveMap: configure(emissiveCanvas, true),
  };
}

/**
 * Generates precision-machined dark titanium magnetic containment ring PBR textures (512x512).
 */
function createContainmentRingTextures(maxAnisotropy: number): HullPBRTextures {
  const size = 512;
  const height = new Float32Array(size * size);
  const tone = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const em = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const band = Math.abs(v - 0.5) * 2.0;
    const isCenterGroove = band < 0.12;
    const isRailEdge = Math.abs(band - 0.48) < 0.04;

    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const u = x / size;
      const seg = (u * 12.0) % 1.0;
      const isSegGap = seg < 0.028 || seg > 0.972;

      let h = 0.72;
      let t = 0.44;
      let r = 0.28;
      let e = 0.0;

      if (isCenterGroove) {
        h = 0.22;
        t = 0.14;
        r = 0.45;
        if (band < 0.042 && !isSegGap) {
          e = 1.0 - band / 0.048;
        }
      } else if (isRailEdge || isSegGap) {
        h = 0.36;
        t = 0.18;
        r = 0.62;
      } else {
        t = 0.4 + 0.12 * Math.sin(u * Math.PI * 24.0);
        r = 0.24 + 0.08 * Math.abs(Math.cos(v * Math.PI * 8.0));
      }

      height[idx] = h;
      tone[idx] = t;
      rough[idx] = r;
      em[idx] = e;
    }
  }

  const mkCanvas = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  };
  const cC = mkCanvas();
  const nC = mkCanvas();
  const rC = mkCanvas();
  const eC = mkCanvas();

  const cCtx = cC.getContext('2d')!;
  const nCtx = nC.getContext('2d')!;
  const rCtx = rC.getContext('2d')!;
  const eCtx = eC.getContext('2d')!;

  const cImg = cCtx.createImageData(size, size);
  const nImg = nCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const eImg = eCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const idx = y * size + x;
      const p4 = idx * 4;

      const t = tone[idx];
      cImg.data[p4] = Math.round(18 + t * 56);
      cImg.data[p4 + 1] = Math.round(24 + t * 66);
      cImg.data[p4 + 2] = Math.round(34 + t * 80);
      cImg.data[p4 + 3] = 255;

      const dx = (height[y * size + xp] - height[y * size + xm]) * 2.2;
      const dy = (height[yp * size + x] - height[ym * size + x]) * 2.2;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + 1.0);
      nImg.data[p4] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      nImg.data[p4 + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      nImg.data[p4 + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      nImg.data[p4 + 3] = 255;

      const rb = Math.round(clamp((rough[idx] * 0.85 + 0.12) * 255, 58, 232));
      rImg.data[p4] = rb;
      rImg.data[p4 + 1] = rb;
      rImg.data[p4 + 2] = rb;
      rImg.data[p4 + 3] = 255;

      const ev = em[idx];
      eImg.data[p4] = Math.round(ev * 115);
      eImg.data[p4 + 1] = Math.round(ev * 204);
      eImg.data[p4 + 2] = Math.round(ev * 255);
      eImg.data[p4 + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);

  const finish = (c: HTMLCanvasElement, srgb: boolean) => {
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAnisotropy;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: finish(cC, true),
    normalMap: finish(nC, false),
    roughnessMap: finish(rC, false),
    emissiveMap: finish(eC, true),
  };
}

/**
 * Generates a high-contrast true HDR FloatType equirectangular cosmic reflection map
 * via PMREMGenerator.fromEquirectangular().
 *
 * Calibrated specifically for:
 * 1. Mirror-chrome Vanguard Droplets (`水滴`): deep dark cosmic base + razor-sharp silver-blue
 *    nebula bands, pinpoint stars, and pale-gold Sol reflection -> authentic liquid mercury!
 * 2. Obsidian-titanium monoliths: clean cool specular edge catchlights without washing hulls grey!
 * 3. Zero synchronous program deletion -> 0 WebGL ANGLE Metal warnings!
 */
function createCosmicEnvironment(renderer: THREE.WebGLRenderer): {
  envMap: THREE.Texture;
  cleanup: () => void;
} {
  const width = 512;
  const height = 256;
  const data = new Float32Array(width * height * 4);
  const rng = createRng(88421);

  // Key reflection directions
  const solDir = new THREE.Vector3(0.02, 0.08, -1.0).normalize();
  const keyDir = new THREE.Vector3(-0.52, 0.46, -0.72).normalize();
  const rimDir = new THREE.Vector3(0.68, -0.22, 0.69).normalize();
  const topRimDir = new THREE.Vector3(0.24, 0.78, 0.58).normalize();
  const dir = new THREE.Vector3();

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const phi = v * Math.PI; // 0 = +Y pole, PI = -Y pole
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const theta = (u - 0.5) * Math.PI * 2; // 0 -> +X / standard equirectangular mapping

      dir.set(
        -sinPhi * Math.sin(theta),
        cosPhi,
        -sinPhi * Math.cos(theta),
      );

      // Deep dark cosmic space base (keeps mirror chrome high-contrast & dark obsidian truly dark!)
      let r = 0.012;
      let g = 0.018;
      let b = 0.036;

      // Sculpted cold silver-indigo interstellar dust horizon band
      const bandCoord = dir.y * 0.94 + dir.x * 0.24 + Math.sin(dir.z * 3.1 + dir.x * 2.4) * 0.08;
      const band = Math.exp(-Math.pow(Math.abs(bandCoord) * 4.4, 2.0));
      const ripple = 0.58 + 0.42 * Math.sin(dir.x * 9.0 + dir.z * 7.0) * Math.cos(dir.y * 12.0 - dir.x * 5.0);
      r += 0.16 * band * ripple;
      g += 0.28 * band * ripple;
      b += 0.48 * band * ripple;

      // Secondary crisp silver-cyan upper arc (gives dramatic curved liquid-chrome bands on Droplets!)
      const arcCoord = dir.y - 0.42 + dir.z * 0.22;
      const arc = Math.exp(-Math.pow(Math.abs(arcCoord) * 7.5, 2.0));
      r += 0.22 * arc;
      g += 0.34 * arc;
      b += 0.56 * arc;

      // Subtle cool under-fill so ship bellies hold silhouette clarity
      const under = Math.max(-dir.y, 0.0);
      r += 0.05 * under;
      g += 0.08 * under;
      b += 0.15 * under;

      // Crisp directional starlight key lobe (pale warm ivory-gold)
      const kDot = Math.max(dir.dot(keyDir), 0.0);
      const kLobe = Math.pow(kDot, 18.0) * 1.45 + Math.pow(kDot, 96.0) * 2.4;
      r += 1.0 * kLobe;
      g += 0.93 * kLobe;
      b += 0.82 * kLobe;

      // Sol distant pinpoint reflection glint
      const sDot = Math.max(dir.dot(solDir), 0.0);
      const sGlint = Math.pow(sDot, 220.0) * 4.2;
      r += 1.0 * sGlint;
      g += 0.84 * sGlint;
      b += 0.54 * sGlint;

      // Cool sapphire rim lobe (aft-starboard)
      const rDot = Math.max(dir.dot(rimDir), 0.0);
      const rLobe = Math.pow(rDot, 10.0) * 0.95;
      r += 0.45 * rLobe;
      g += 0.76 * rLobe;
      b += 1.18 * rLobe;

      // Top rim lobe for crisp dorsal bevel reflections
      const tDot = Math.max(dir.dot(topRimDir), 0.0);
      const tLobe = Math.pow(tDot, 14.0) * 0.65;
      r += 0.58 * tLobe;
      g += 0.78 * tLobe;
      b += 1.05 * tLobe;

      const idx = (y * width + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 1.0;
    }
  }

  // Sprinkle crisp pinpoint HDR reflection stars across equirectangular sphere for mirror Droplets
  for (let s = 0; s < 380; s++) {
    const sx = Math.floor(rng() * width);
    const sy = Math.floor(rng() * height);
    const idx = (sy * width + sx) * 4;
    const bright = 0.8 + Math.pow(rng(), 3.0) * 3.8;
    const warm = rng();
    data[idx] += bright * (0.85 + 0.15 * warm);
    data[idx + 1] += bright * (0.9 + 0.06 * warm);
    data[idx + 2] += bright * (1.0 - 0.18 * warm);
  }

  const equirect = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.LinearSRGBColorSpace;
  equirect.magFilter = THREE.LinearFilter;
  equirect.minFilter = THREE.LinearFilter;
  equirect.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromEquirectangular(equirect);
  equirect.dispose();

  return {
    envMap: rt.texture,
    cleanup: () => {
      rt.dispose();
      pmrem.dispose();
    },
  };
}

export function createMaterialTextureBundle(
  renderer: THREE.WebGLRenderer,
): MaterialTextureBundle {
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);
  const hull = createAlienHullTextures(maxAniso);
  const ring = createContainmentRingTextures(maxAniso);
  const { envMap, cleanup } = createCosmicEnvironment(renderer);

  return {
    hull,
    ring,
    envMap,
    dispose: () => {
      hull.map.dispose();
      hull.normalMap.dispose();
      hull.roughnessMap.dispose();
      hull.emissiveMap.dispose();
      ring.map.dispose();
      ring.normalMap.dispose();
      ring.roughnessMap.dispose();
      ring.emissiveMap.dispose();
      cleanup();
    },
  };
}
