import * as T from 'three';
import {
  M,
  V,
  group,
  rand,
  rng,
  TAU,
  box,
  mesh,
  beam,
  rod,
  cyl,
  profile,
  ring,
  slab,
  rail,
  bake,
  matte,
  metal,
  glow,
  label,
  canvasTex,
  halo,
} from './model';

function plinth(p: T.Group) {
  slab(p, 29.1, 14.55, -0.16, 0.25, 0.62, M.black);
  slab(p, 29.55, 14.85, 0.09, 0.15, 0.64, M.iron);
  slab(p, 29.35, 14.72, 0.24, 0.41, 0.64, M.dark);
  slab(p, 29.5, 14.82, 0.65, 0.07, 0.62, M.edge);
  slab(p, 29.25, 14.59, 0.72, 0.13, 0.61, M.black);
  slab(p, 28.85, 14.22, 0.85, 0.12, 0.57, M.steel);
  for (let k = 0; k < 48; k++) {
    const x = -13.35 + k * 0.565;
    box(p, x, 0.44, 7.371, 0.3, 0.075, 0.019, k % 8 === 0 ? M.amberDim : M.black);
  }
  for (let k = 0; k < 21; k++) {
    let z = -6.2 + k * 0.615;
    box(p, 14.688, 0.43, z, 0.018, 0.085, 0.38, k % 7 === 0 ? M.amberDim : M.black);
  }
  box(p, -4.0, 0.45, 7.4, 5.16, 0.37, 0.065, M.armor);
  label(p, 'UEG    /    BEIJING  01', -4.0, 0.46, 7.439, 4.53, 0.3, {
    fg: '#f3e3c2',
    bg: '#44494a',
  });
  for (let x of [-6.44, -1.55])
    for (let y of [0.34, 0.565]) {
      const s = cyl(p, x, y, 7.445, 0.028, 0.028, 0.025, M.bright, 8);
      s.rotation.x = Math.PI / 2;
    }
}
function facadeTextures(seed: number) {
  const r = rng(seed);
  const cw = 384,
    ch = 256;
  const lit: { x: number; y: number; w: number; h: number; col: string }[] = [];
  const t = canvasTex(cw, ch, (c) => {
    c.fillStyle = ['#696356', '#756956', '#645746'][seed % 3];
    c.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 1800; i++) {
      c.fillStyle = r() > 0.5 ? 'rgba(19,15,9,.15)' : 'rgba(230,212,183,.11)';
      c.fillRect(r() * cw, r() * ch, 1 + r() * 3, r() * 20);
    }
    for (let j = 0; j < 4; j++) {
      let y = 5 + j * 64;
      for (let i = 0; i < 6; i++) {
        const x = 7 + i * 63 + Math.floor(r() * 5);
        const w = 34 + r() * 13;
        c.fillStyle = '#302e29';
        c.fillRect(x - 3, y - 1, w + 7, 39);
        for (let k = 0; k < 2; k++) {
          let col =
            r() > 0.27
              ? ['#ffcb79', '#dda052', '#ffdca2', '#ffaf50', '#f1d69e', '#8c9993'][
                  Math.floor(r() * 6)
                ]
              : '#4b4942';
          c.fillStyle = col;
          c.fillRect(x + k * w * 0.5, y + 3, w * 0.45, 29);
          lit.push({
            x: x + k * w * 0.5,
            y: y + 3,
            w: w * 0.45,
            h: 29,
            col: col.startsWith('#4b') ? '#000000' : col,
          });
        }
        c.fillStyle = '#545246';
        c.fillRect(x - 3, y + 36, w + 9, 3);
        c.fillStyle = '#929087';
        c.fillRect(x + w - 5, y + 42, 17, 12);
        c.fillStyle = '#5d5b53';
        for (let a = 0; a < 4; a++) c.fillRect(x + w - 4, y + 43 + a * 2.2, 14, 1);
      }
      c.fillStyle = '#33352e';
      c.fillRect(0, y + 58, cw, 3);
      c.fillStyle = '#a29a80';
      c.fillRect(0, y + 62, cw, 2);
    }
  });
  const e = canvasTex(cw, ch, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, cw, ch);
    lit.forEach((o) => {
      c.fillStyle = o.col;
      c.fillRect(o.x, o.y, o.w, o.h);
      c.fillStyle = 'rgba(97,45,10,.45)';
      c.fillRect(o.x, o.y + 2, o.w * 0.27, o.h - 2);
    });
  });
  return new T.MeshStandardMaterial({
    map: t,
    emissiveMap: e,
    emissive: '#ffffff',
    emissiveIntensity: 1,
    roughness: 0.86,
    metalness: 0.17,
  });
}
const facades = Array.from({ length: 8 }, (_, i) => facadeTextures(100 + i));
const bronze = metal('#b2865d', 0.68, 0.27),
  umber = metal('#615442', 0.78, 0.18);
const warmTrim = glow('#f3af67', 1.0),
  skyTint = glow('#ffcf92', 1.25);
function skylineSky() {
  return canvasTex(1024, 192, (c) => {
    const gradient = c.createLinearGradient(0, 0, 0, 192);
    gradient.addColorStop(0, '#638ba1');
    gradient.addColorStop(0.48, '#d2b59b');
    gradient.addColorStop(0.75, '#ffd397');
    gradient.addColorStop(1, '#bc7e60');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 1024, 192);
    c.fillStyle = '#ffdda3';
    c.beginPath();
    c.arc(674, 106, 27, 0, TAU);
    c.fill();
    for (let j = 0; j < 4; j++) {
      c.beginPath();
      c.moveTo(0, 192);
      for (let x = 0; x <= 1024; x += 6)
        c.lineTo(
          x,
          124 + j * 13 + Math.sin(x * 0.018 + j * 1.2) * 10 + Math.sin(x * 0.052 + j) * 4
        );
      c.lineTo(1024, 192);
      c.fillStyle = ['#b69a87', '#aa8b7b', '#8c756c', '#70655d'][j];
      c.fill();
    }
  });
}
function building(p: T.Group, x: number, z: number, w: number, d: number, h: number, n: number) {
  const b = group(p, x, 0.2, z);
  box(b, 0, h * 0.5, 0, w, h, d, facades[n % facades.length]);
  box(b, 0, h + 0.055, 0, w + 0.15, 0.12, d + 0.13, M.cityDark);
  const floors = Math.max(1, Math.round(h / 0.78));
  for (let i = 1; i <= floors; i++) {
    const y = (h * i) / floors - 0.08;
    box(b, 0, y, d * 0.52, w + 0.17, 0.08, 0.3, umber);
    box(b, 0, y + 0.14, d * 0.5 + 0.16, w + 0.06, 0.042, 0.035, M.city);
    for (let k = -1; k <= 1; k++)
      box(b, k * w * 0.4, y + 0.09, d * 0.5 + 0.16, 0.035, 0.2, 0.03, M.cityDark);
  }
  box(b, -w * 0.24, h + 0.22, 0, w * 0.31, 0.24, d * 0.44, M.steel);
  for (let j = 0; j < 3; j++)
    box(b, -w * 0.37 + j * 0.13, h + 0.35, 0, 0.04, 0.03, d * 0.36, M.black);
  if (n % 3 === 0) {
    cyl(b, w * 0.26, h + 0.26, -d * 0.16, 0.2, 0.22, 0.41, M.cityDark, 10);
    cyl(b, w * 0.26, h + 0.49, -d * 0.16, 0.22, 0.22, 0.06, bronze, 10);
  }
  if (n % 2 === 0) {
    rod(b, [w * 0.46, 0.1, d * 0.52], [w * 0.46, h, d * 0.52], 0.045, bronze);
  }
}
const lanternRed = glow('#ff542c', 1.4);
const lightGold = glow('#ffbc65', 2.4),
  lightJade = glow('#92d8bf', 1.8);
function neonBlade(
  p: T.Group,
  x: number,
  y: number,
  z: number,
  caption: string,
  scheme: number,
  ht: number
) {
  const colors = [
    ['#893c29', '#ffd69f'],
    ['#344b42', '#b7f0cf'],
    ['#79452a', '#ffd072'],
    ['#a74129', '#ffe5a4'],
  ][scheme % 4];
  box(p, x, y, z, 0.42, ht, 0.15, M.cityDark);
  box(p, x, y, z + 0.084, 0.41, ht - 0.035, 0.02, scheme % 3 === 1 ? lightJade : lightGold);
  const tex = canvasTex(112, 416, (c) => {
    c.fillStyle = colors[0];
    c.fillRect(0, 0, 112, 416);
    c.strokeStyle = colors[1];
    c.lineWidth = 3;
    c.strokeRect(6, 7, 100, 402);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = colors[1];
    c.font = 'bold 71px "PingFang SC",sans-serif';
    [...caption].forEach((ch, i) =>
      c.fillText(ch, 56, 32 + ((i + 0.5) * 348) / caption.length, 83)
    );
  });
  const m = new T.MeshBasicMaterial({ map: tex, color: new T.Color(1.38, 1.3, 1.14) });
  mesh(p, new T.PlaneGeometry(0.38, ht - 0.065), m, x, y, z + 0.1);
  for (const off of [-1, 1])
    rod(p, [x, y + off * ht * 0.36, z - 0.53], [x, y + off * ht * 0.36, z], 0.042, M.black);
  halo(p, x, y, z + 0.12, 0.89, ht * 1.18, scheme % 3 === 1 ? '#66c6a8' : '#ff9b4a', 0.17);
}
const lanternGeo = new T.SphereGeometry(1, 10, 6);
function lantern(p: T.Group, x: number, y: number, z: number, s = 0.14) {
  const l = mesh(p, lanternGeo, lanternRed, x, y, z);
  l.scale.set(s, s * 1.1, s);
  for (const v of [-1, 1]) cyl(p, x, y + s * v, z, s * 0.62, s * 0.6, 0.038, M.yellow, 8);
  rod(p, [x, y - s, z], [x, y - s - 0.13, z], 0.012, M.orange);
}
function street(p: T.Group) {
  const names = [
    '老北京涮肉',
    '地下城商业街',
    '海苔味蚯蚓干',
    '春节十二响',
    '地下城地铁',
    '安全第一',
  ];
  const palettes = [
    ['#cc482c', '#ffe6ab'],
    ['#322b24', '#ffb852'],
    ['#37635d', '#e3ecbd'],
    ['#ae3625', '#ffd895'],
    ['#35444a', '#d0e8d7'],
    ['#9f402e', '#ffcd80'],
  ];
  for (let i = 0; i < 10; i++) {
    const x = -11.8 + i * 2.53,
      z = 2.35 + 0.28 * Math.sin(i * 1.1);
    const h = 1.28 + (i % 4) * 0.13;
    building(p, x, z, 2.19, 1.45, h, i + 3);
    box(p, x, h + 0.21, z + 0.76, 2.3, 0.43, 0.2, M.cityDark);
    const n = i % names.length;
    label(p, names[n], x, h + 0.23, z + 0.87, 2.17, 0.38, {
      fg: palettes[n][1],
      bg: palettes[n][0],
      sz: 95,
    });
    const awning = box(
      p,
      x,
      h - 0.11,
      z + 0.97,
      2.07,
      0.095,
      0.54,
      i % 3 === 0 ? M.maroon : bronze
    );
    awning.rotation.x = 0.16;
    box(p, x, h - 0.155, z + 1.21, 1.93, 0.036, 0.032, warmTrim);
    box(p, x, 0.495, z + 1.12, 1.71, 0.33, 0.37, M.cityDark);
    for (let k = 0; k < 4; k++) {
      box(
        p,
        x - 0.66 + k * 0.44,
        0.71,
        z + 1.1,
        0.24,
        0.12 + 0.07 * rand(),
        0.15,
        k % 3 ? M.yellow : M.maroon
      );
    }
    for (let sign of [-1, 1]) {
      rod(p, [x + sign * 0.9, 0.46, z + 1.12], [x + sign * 0.9, h - 0.15, z + 1.12], 0.035, bronze);
      lantern(p, x + sign * 0.87, h - 0.22, z + 1.13, 0.12);
    }
  }
  // Projecting shop signs, upper-deck kiosks and lit stair landings.
  const signs = [
    [-10.7, 2.24, 3.24, '涮肉坊', 0, 1.38],
    [-6.1, 2.63, 1.18, '安全第一', 2, 1.72],
    [-2.34, 2.17, 3.06, '茶馆', 1, 1.2],
    [1.9, 2.65, 1.05, '北京饭店', 3, 1.82],
    [5.62, 2.18, 3.0, '地下城', 2, 1.35],
    [9.18, 2.55, 1.22, '环线地铁', 1, 1.62],
  ] as const;
  for (const [x, y, z, txt, col, ht] of signs) neonBlade(p, x, y, z, txt, col, ht);
  box(p, -4.1, 2.53, 0.92, 4.29, 0.84, 0.28, M.cityDark);
  box(p, -4.1, 2.53, 1.08, 4.13, 0.71, 0.04, M.maroon);
  label(p, '地 下 城 商 业 街', -4.1, 2.53, 1.107, 3.98, 0.64, {
    bg: '#8d3824',
    fg: '#ffdc90',
    sz: 107,
  });
  for (let side of [-1, 1]) box(p, -4.1, 2.53 + side * 0.38, 1.106, 4.15, 0.042, 0.031, lightGold);
  box(p, 4.6, 3.03, -0.09, 2.66, 0.71, 0.18, M.cityDark);
  label(p, '春节十二响', 4.6, 3.03, 0.014, 2.51, 0.62, { bg: '#963627', fg: '#ffdfad', sz: 103 });
  for (let i = 0; i < 10; i++) {
    const x = -11.77 + i * 2.55,
      z = 3.56 + 0.3 * Math.sin(i * 1.1);
    halo(p, x, 1.5, z, 2.35, 1.65, '#ffa04a', 0.32);
    for (let j = 0; j < 4; j++) {
      box(p, x - 0.78 + j * 0.53, 1.88 + (i % 3) * 0.095, z - 0.47, 0.22, 0.021, 0.045, lightGold);
    }
  }
  for (let i = 0; i < 4; i++) {
    const xx = -8 + i * 5.26;
    for (let j = 0; j < 8; j++) {
      box(p, xx + j * 0.14, 0.29 + j * 0.075, 3.39, 0.18, 0.1, 0.46, M.city);
    }
    rod(p, [xx, 0.6, 3.67], [xx + 1.06, 1.16, 3.67], 0.021, M.orange);
    box(p, xx + 0.79, 0.6, 4.02, 0.26, 0.71, 0.26, M.red);
    box(p, xx + 0.79, 1, 4.02, 0.3, 0.09, 0.31, M.yellow);
  }
  for (let i = 0; i < 64; i++) {
    const x = -12.5 + rand() * 25,
      z = 3.65 + rand() * 1.46,
      sc = 0.83 + rand() * 0.5;
    const m = [M.cityDark, M.orange, M.maroon, M.steel, M.bright][i % 5];
    cyl(p, x, 0.326 * sc, z, 0.066 * sc, 0.051 * sc, 0.186 * sc, m, 7);
    for (let s of [-1, 1])
      rod(
        p,
        [x + s * 0.056 * sc, 0.381 * sc, z],
        [x + s * 0.077 * sc, 0.258 * sc, z + 0.021 * sc],
        0.023 * sc,
        m
      );
    const q = mesh(p, lanternGeo, M.city, x, 0.445 * sc, z);
    q.scale.setScalar(0.057 * sc);
    for (let s of [-1, 1])
      rod(p, [x + 0.03 * s, 0.235 * sc, z], [x + 0.042 * s, 0.144, z + 0.03 * s], 0.023, M.black);
  }
  for (let i = 0; i < 3; i++) {
    const left = -12.3 + i * 8.0;
    let prev: V = [left, 2.84, 3.72];
    for (let j = 1; j <= 24; j++) {
      let a = j / 24;
      let pt: V = [left + 8 * a, 2.84 - 0.45 * Math.sin(a * Math.PI), 3.72];
      rod(p, prev, pt, 0.015, M.black);
      if (j % 3 === 0) lantern(p, pt[0], pt[1] - 0.13, pt[2], 0.105);
      prev = pt;
    }
    rod(p, [left, 0.17, 3.72], [left, 3, 3.72], 0.041, M.cityDark);
  }
}
function arch(
  p: T.Group,
  x: number,
  z: number,
  span: number,
  spring: number,
  rise: number,
  thick: number
) {
  const pts: number[][] = [];
  for (let i = 0; i <= 18; i++) {
    const a = (Math.PI * i) / 18;
    pts.push([x - Math.cos(a) * span * 0.5, spring + Math.sin(a) * rise]);
  }
  for (let i = 18; i >= 0; i--) {
    const a = (Math.PI * i) / 18;
    pts.push([x - Math.cos(a) * (span * 0.5 - 0.1), spring + Math.sin(a) * (rise - 0.18)]);
  }
  const a = profile(p, pts, thick, M.city);
  a.position.z = z;
}
function overhead(p: T.Group) {
  const sky = new T.MeshBasicMaterial({ map: skylineSky() });
  // The remaining rear section of the barrel vault carries a tiled luminous sky.
  const arcPositions: number[] = [],
    arcUV: number[] = [],
    arcIndices: number[] = [];
  const nx = 24,
    ns = 10;
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= ns; j++) {
      const a = (j / ns) * 1.39;
      arcPositions.push(
        -12.85 + (25.7 * i) / nx,
        2.26 + 2.19 * Math.sin(a),
        -5.75 + 2.36 * (1 - Math.cos(a))
      );
      arcUV.push(i / nx, j / ns);
      if (i < nx && j < ns) {
        const k = i * (ns + 1) + j;
        arcIndices.push(k, k + ns + 1, k + 1, k + 1, k + ns + 1, k + ns + 2);
      }
    }
  const shell = new T.BufferGeometry();
  shell.setAttribute('position', new T.Float32BufferAttribute(arcPositions, 3));
  shell.setAttribute('uv', new T.Float32BufferAttribute(arcUV, 2));
  shell.setIndex(arcIndices);
  shell.computeVertexNormals();
  sky.side = T.DoubleSide;
  mesh(p, shell, sky);
  for (let i = 0; i <= 12; i++) {
    const x = -12.85 + (i * 25.7) / 12;
    let last: V = [x, 2.26, -5.72];
    for (let j = 1; j <= ns; j++) {
      const a = (j / ns) * 1.39;
      const end: V = [x, 2.26 + 2.19 * Math.sin(a), -5.72 + 2.36 * (1 - Math.cos(a))];
      rod(p, last, end, 0.044, M.steel, 6);
      last = end;
    }
  }
  box(p, 0, 2.24, -5.92, 26.1, 4.05, 0.17, M.cityDark);
  mesh(p, new T.PlaneGeometry(25.85, 2.16), sky, 0, 3.35, -5.81);
  for (let x = -12.75; x < 13; x += 2.15) {
    box(p, x, 3.38, -5.68, 0.075, 2.16, 0.14, M.steel);
    box(p, x, 4.42, -4.54, 2.02, 0.085, 2.38, skyTint);
    box(p, x, 4.49, -4.54, 2.08, 0.07, 2.41, M.cityDark);
    box(p, x, 4.38, -3.31, 2.05, 0.16, 0.12, bronze);
  }
  for (let j = 0; j < 7; j++) {
    const x = -10.94 + j * 3.65;
    const light = box(p, x, 4.41, -1.7, 3.43, 0.065, 2.3, skyTint);
    light.rotation.z = 0.015 * Math.sin(j * 0.8);
    box(p, x, 4.49, -1.7, 3.49, 0.064, 2.33, M.cityDark);
    box(p, x, 4.32, -0.52, 3.57, 0.18, 0.16, M.cityDark);
    for (let k = 0; k < 4; k++)
      box(p, x - 1.27 + k * 0.84, 4.32, -1.67, 0.047, 0.21, 2.34, M.cityDark);
  }
  for (let side of [-1, 1]) {
    const xx = side * 11.3;
    for (let j = 0; j < 7; j++) {
      const z = -4.8 + j * 1.52;
      const yy = 4.36 - Math.abs(z + 0.68) * 0.05;
      rod(p, [xx, yy, z], [xx + side * 1.5, 3.69, z], 0.085, M.city);
      rod(p, [xx, yy, z], [xx - side * 1.18, 4.55, z], 0.075, M.cityDark);
      box(p, xx + side * 0.62, yy - 0.28, z, 0.52, 0.085, 0.14, lightGold);
    }
  }
  for (let j = 0; j < 12; j++) {
    const x = -12.2 + j * 2.26,
      h = (j === 6 ? 1.62 : 2.09) + rand() * 0.99;
    building(p, x, -3.84, 1.78 + rand() * 0.32, 1.87, h, j);
  }
  for (let j = 0; j < 11; j++) {
    const x = -11.7 + j * 2.34,
      h = 1.62 + rand() * 1.48;
    building(p, x, -0.68, 1.63 + rand() * 0.49, 1.53, h, j + 2);
  }
  for (let x of [-12.92, -6.5, 0, 6.5, 12.92]) {
    for (let z of [-4.99, 1.88]) {
      box(p, x, 2.31, z, 0.22, 4.34, 0.37, M.concrete);
      box(p, x, 4.18, z, 0.44, 0.4, 0.54, M.city);
    }
  }
  for (let j = 0; j < 4; j++) {
    const x = -9.7 + j * 6.45;
    arch(p, x, 2.02, 6.46, 3.46, 1.07, 0.34);
    box(p, x, 4.57, 1.98, 6.48, 0.14, 0.31, M.cityDark);
  }
  for (let side of [-1, 1]) {
    let x = side * 13.05;
    for (let z of [-4.7, -0.62, 3.78]) {
      box(p, x, 2.02, z, 0.36, 3.77, 0.44, M.city);
      beam(p, [x, 3.6, z], [x - side * 0.85, 4.49, z], 0.32, 0.4, M.concrete);
      box(p, x - side * 0.2, 2.77, z, 0.06, 1.33, 0.12, warmTrim);
    }
  }
}
function track(p: T.Group) {
  const pts: V[] = [];
  const half = 9.32,
    r = 3.98,
    cz = 1.02,
    zf = cz + r,
    zb = cz - r;
  const len = 4 * half + TAU * r;
  const path = (dist: number) => {
    let s = ((dist % len) + len) % len;
    if (s < 2 * half) return { x: -half + s, z: zf, yaw: 0 };
    s -= 2 * half;
    if (s < Math.PI * r) {
      const a = s / r;
      return { x: half + r * Math.sin(a), z: cz + r * Math.cos(a), yaw: a };
    }
    s -= Math.PI * r;
    if (s < 2 * half) return { x: half - s, z: zb, yaw: Math.PI };
    s -= 2 * half;
    const a = s / r + Math.PI;
    return { x: -half + r * Math.sin(a), z: cz + r * Math.cos(a), yaw: a };
  };
  for (let i = 0; i <= 112; i++) {
    let a = path((i / 112) * len);
    pts.push([a.x, 1.0, a.z]);
    if (i % 5 === 0) {
      box(p, a.x, 0.55, a.z, 0.31, 0.92, 0.36, M.city);
      box(p, a.x, 0.94, a.z, 0.66, 0.18, 0.62, M.dark, a.yaw);
    }
  }
  for (let i = 1; i < pts.length; i++) {
    let a = pts[i - 1],
      b = pts[i];
    const el = box(
      p,
      (a[0] + b[0]) / 2,
      1.08,
      (a[2] + b[2]) / 2,
      Math.hypot(a[0] - b[0], a[2] - b[2]) + 0.04,
      0.18,
      0.6,
      M.iron
    );
    el.rotation.y = -Math.atan2(b[2] - a[2], b[0] - a[0]);
    for (const side of [-1, 1]) {
      const tx = Math.sin(el.rotation.y) * side * 0.24,
        tz = Math.cos(el.rotation.y) * side * 0.24;
      rod(p, [a[0] + tx, 1.2, a[2] + tz], [b[0] + tx, 1.2, b[2] + tz], 0.032, M.edge);
    }
    if (i % 4 === 0) box(p, a[0], 1.06, a[2] + 0.306, 0.16, 0.05, 0.025, warmTrim);
  }
  const cars: T.Group[] = [];
  for (let n = 0; n < 5; n++) {
    const g = group();
    box(g, 0, 0.225, 0, 1.49, 0.34, 0.53, M.bright);
    box(g, 0, 0.44, 0, 1.49, 0.15, 0.54, M.dark);
    box(g, 0, 0.54, 0, 1.51, 0.08, 0.56, M.bright);
    box(g, 0, 0.18, 0.277, 1.44, 0.064, 0.024, M.maroon);
    for (let k = 0; k < 6; k++)
      for (let s of [-1, 1]) box(g, -0.58 + k * 0.23, 0.418, s * 0.279, 0.16, 0.105, 0.019, M.cyan);
    for (let j of [-1, 1]) {
      box(g, j * 0.49, 0.11, 0, 0.37, 0.17, 0.42, M.rubber);
      box(g, j * 0.36, 0.592, 0, 0.36, 0.048, 0.3, M.iron);
      for (let k = 0; k < 3; k++)
        box(g, j * 0.36 - 0.12 + k * 0.1, 0.62, 0, 0.049, 0.02, 0.25, M.dark);
    }
    if (n === 0 || n === 4) {
      const sign = n === 0 ? 1 : -1;
      const nose = group(g, sign * 0.71, 0.07, 0);
      nose.rotation.y = sign === 1 ? -Math.PI / 2 : Math.PI / 2;
      profile(
        nose,
        [
          [-0.09, 0.08],
          [0.2, 0.08],
          [0.22, 0.17],
          [0.16, 0.27],
          [-0.05, 0.49],
        ],
        0.48,
        M.bright
      );
      box(g, sign * 0.728, 0.41, 0, 0.029, 0.12, 0.44, M.dark);
    }
    if (n === 0)
      for (let s of [-1, 1]) {
        box(g, 0.745, 0.41, s * 0.14, 0.02, 0.15, 0.18, M.blue);
        box(g, 0.76, 0.23, s * 0.15, 0.02, 0.07, 0.075, M.warm);
      }
    bake(g);
    cars.push(g);
  }
  return {
    cars,
    update: (travel: number) => {
      cars.forEach((c, i) => {
        const a = path(15.3 + travel * 0.51 - i * 1.57);
        c.position.set(a.x, 1.21, a.z);
        c.rotation.y = a.yaw;
      });
    },
  };
}
export function buildCity() {
  const root = group();
  const base = group();
  plinth(base);
  bake(base);
  slab(root, 27.55, 13.3, 0.0, 0.19, 0.46, M.cityDark);
  slab(root, 26.99, 12.8, 0.185, 0.042, 0.35, umber);
  const roadMap = canvasTex(1024, 256, (c) => {
    const r = rng(536);
    c.fillStyle = '#494038';
    c.fillRect(0, 0, 1024, 256);
    for (let y = 0; y < 256; y += 18)
      for (let x = -16; x < 1024; x += 58) {
        let xx = x + ((y / 18) % 2) * 29;
        c.fillStyle = ['#726252', '#655748', '#817160', '#5b5147'][Math.floor(r() * 4)];
        c.fillRect(xx, y, 57, 17);
      }
    for (let i = 0; i < 2000; i++) {
      c.fillStyle = 'rgba(37,31,27,.16)';
      c.fillRect(r() * 1024, r() * 256, r() * 11, 1);
    }
    c.fillStyle = '#bc9b67';
    c.fillRect(0, 42, 1024, 3);
    c.fillRect(0, 213, 1024, 3);
    for (let x = 0; x < 1024; x += 18) {
      c.fillStyle = '#292b29';
      c.fillRect(x, 222, 10, 14);
    }
  });
  const road = mesh(
    root,
    new T.PlaneGeometry(26.23, 3.48),
    new T.MeshStandardMaterial({ map: roadMap, roughness: 0.67, metalness: 0.23 }),
    0,
    0.232,
    4.33
  );
  road.rotation.x = -Math.PI / 2;
  overhead(root);
  street(root);
  // A grazing-angle Fresnel coating keeps the street legible through the front glazing.
  const glazing = new T.MeshPhysicalMaterial({
    color: '#acdae6',
    transmission: 0,
    roughness: 0.15,
    metalness: 0.01,
    ior: 1.49,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.025,
    depthWrite: false,
    side: T.DoubleSide,
  });
  glazing.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
   float grazing=1.0-abs(dot(normalize(normal),normalize(vViewPosition)));
   diffuseColor.a=.012+.13*pow(max(grazing,1e-5),3.0);
   #include <opaque_fragment>
 `
    );
  };
  const pane = mesh(root, new T.PlaneGeometry(26.2, 4.34), glazing, 0, 2.35, 6.2);
  pane.castShadow = false;
  for (let s of [-1, 1]) {
    box(root, s * 13.11, 2.28, 6.17, 0.082, 4.43, 0.13, M.armor);
    box(root, s * 13.11, 0.2, 6.16, 0.27, 0.3, 0.21, M.black);
  }
  const metro = track(root);
  bake(root);
  metro.cars.forEach((c) => root.add(c));
  return { root, base, update: metro.update, lanterns: lanternRed, sky: skyTint };
}
