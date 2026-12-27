import * as T from 'three';
import {
  M,
  V,
  TAU,
  group,
  rand,
  rng,
  mesh,
  box,
  beam,
  cyl,
  rod,
  ring,
  label,
  profile,
  rail,
  bake,
  matte,
  metal,
  canvasTex,
  slab,
  halo,
} from './model';

const ribSkin = canvasTex(256, 512, (c) => {
  const r = rng(112);
  c.fillStyle = '#76868d';
  c.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 17000; i++) {
    c.fillStyle = r() > 0.5 ? 'rgba(221,224,216,.15)' : 'rgba(17,27,32,.14)';
    c.fillRect(r() * 256, r() * 512, 1 + r() * 3, 1 + r() * 11);
  }
  for (let y = 6; y < 512; y += 91) {
    c.fillStyle = '#333f46';
    c.fillRect(7, y, 242, 3);
    c.fillStyle = '#b1b8b4';
    c.fillRect(7, y + 3, 242, 2);
    for (let x of [13, 23, 229, 239]) {
      c.fillStyle = '#35424b';
      c.fillRect(x, y + 9, 5, 6);
    }
  }
  for (let x of [4, 248]) {
    c.fillStyle = '#c0c7c2';
    c.fillRect(x, 0, 3, 512);
  }
  c.fillStyle = '#e0dfd0';
  c.font = '900 76px "Avenir Next Condensed", sans-serif';
  c.textAlign = 'center';
  c.fillText('01', 128, 289);
  c.font = 'bold 24px Menlo';
  c.fillText('U E G', 128, 322);
  c.fillStyle = '#bd8d4b';
  c.fillRect(57, 337, 142, 9);
  c.fillStyle = '#354149';
  for (let i = 0; i < 8; i++) c.fillRect(55 + i * 18, 386, 9, 41);
  for (let i = 0; i < 160; i++) {
    c.fillStyle = 'rgba(41,45,42,.15)';
    c.fillRect(4 + r() * 248, r() * 510, r() * 3 + 0.5, r() * 50);
  }
});
const ribMark = new T.MeshStandardMaterial({
  map: ribSkin,
  roughness: 0.62,
  metalness: 0.29,
  side: T.DoubleSide,
});
const EX = -1.65,
  EZ = -0.72;
export const nozzle: V = [EX, 7.04, EZ];
const earth = rng(371);
function relief(x: number, z: number) {
  const peak = (cx: number, cz: number, w: number, d: number, h: number) =>
    h * Math.exp(-((x - cx) ** 2 / (w * w) + (z - cz) ** 2 / (d * d)));
  return (
    0.12 +
    peak(-10.6, -4, 3, 2, 2.15) +
    peak(6.4, -5.4, 2.4, 1.35, 1.64) +
    peak(12, -4.7, 2.7, 2, 1.35) +
    peak(-11.5, 2.2, 1.9, 2, 0.92) +
    peak(11.6, 2.0, 1.9, 2.1, 0.76) +
    0.055 * Math.sin(x * 1.4 + z * 2)
  );
}
function terrain(p: T.Group) {
  const nx = 78,
    nz = 40;
  const verts: V[][] = [];
  const pos: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    normals: number[] = [];
  for (let i = 0; i <= nx; i++) {
    verts[i] = [];
    for (let j = 0; j <= nz; j++) {
      const sx = (i / nx - 0.5) * 27.6,
        sz = (j / nz - 0.5) * 13.2;
      let x = sx + (earth() - 0.5) * 0.28,
        z = sz + (earth() - 0.5) * 0.28;
      const cut = Math.max(0, Math.abs(z) - 5.55) * Math.max(0, Math.abs(x) - 11.8) * 0.41;
      x -= Math.sign(x) * cut;
      let y = relief(x, z);
      y +=
        earth() * 0.09 + (y - 0.1) * (0.21 * Math.sin(x * 3.2 + z * 0.85) + 0.24 * (earth() - 0.5));
      verts[i][j] = [x, y, z];
    }
  }
  const c = new T.Color(),
    normal = new T.Vector3(),
    u = new T.Vector3(),
    v = new T.Vector3();
  const tri = (a: V, b: V, d: V, wall = 0) => {
    normal
      .crossVectors(
        u.fromArray(b).sub(v.fromArray(a)),
        new T.Vector3().fromArray(d).sub(v.fromArray(a))
      )
      .normalize();
    let slope = Math.abs(normal.y);
    let q = earth();
    c.set(
      wall
        ? ['', '#d1dfe2', '#8fa8b6', '#7b939e', '#a9babf'][wall]
        : slope < 0.62
          ? '#758793'
          : slope < 0.83
            ? '#a1b3c0'
            : q > 0.85
              ? '#dbe6e9'
              : '#c8d7df'
    );
    c.multiplyScalar(0.94 + 0.1 * q);
    for (const t of [a, b, d]) {
      pos.push(...t);
      colors.push(c.r, c.g, c.b);
      if (wall) {
        normals.push(normal.x, normal.y, normal.z);
        uv.push((t[0] + t[2]) * 0.47, t[1] * 1.12);
      } else {
        const sm = new T.Vector3(
          (relief(t[0] - 0.13, t[2]) - relief(t[0] + 0.13, t[2])) / 0.26,
          1,
          (relief(t[0], t[2] - 0.13) - relief(t[0], t[2] + 0.13)) / 0.26
        )
          .normalize()
          .lerp(normal, 0.52)
          .normalize();
        normals.push(sm.x, sm.y, sm.z);
        uv.push(t[0] * 0.27, t[2] * 0.27);
      }
    }
  };
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      let a = verts[i][j],
        b = verts[i + 1][j],
        c = verts[i][j + 1],
        d = verts[i + 1][j + 1];
      if (earth() > 0.5) {
        tri(a, c, b);
        tri(c, d, b);
      } else {
        tri(a, c, d);
        tri(a, d, b);
      }
    }
  let edge: V[] = [
    ...verts.map((r) => r[nz]),
    ...verts[nx].slice(0, -1).reverse(),
    ...verts
      .slice(0, -1)
      .reverse()
      .map((r) => r[0]),
    ...verts[0].slice(1, -1),
  ];
  const rims: V[][] = [edge];
  for (let k = 1; k <= 4; k++) {
    rims[k] = edge.map(([x, y, z]) => {
      const f = k / 4;
      return [
        x * (1 - 0.007 * f),
        y * (1 - f) + (-0.51 + 0.09 * Math.sin(x * 1.3 + z) + 0.068 * (earth() - 0.5)) * f,
        z * (1 - 0.006 * f),
      ];
    });
  }
  for (let k = 1; k <= 4; k++)
    for (let i = 0; i < edge.length; i++) {
      let n = (i + 1) % edge.length;
      tri(rims[k - 1][i], rims[k][i], rims[k - 1][n], k);
      tri(rims[k][i], rims[k][n], rims[k - 1][n], k);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  const painted = canvasTex(256, 256, (ctx) => {
    const im = ctx.createImageData(256, 256);
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        const a = (2 * Math.PI) / 256;
        let w =
          221 +
          7 * Math.sin(x * a * 3 + y * a * 7 + Math.sin(x * a * 2) * 2.7) +
          8 * Math.sin(x * a - y * a * 2) +
          9 * earth();
        const j = (y * 256 + x) * 4;
        im.data[j] = w;
        im.data[j + 1] = w + 2;
        im.data[j + 2] = w + 4;
        im.data[j + 3] = 255;
      }
    ctx.putImageData(im, 0, 0);
    for (let i = 0; i < 5000; i++) {
      const x = earth() * 256,
        y = earth() * 256;
      ctx.fillStyle = 'rgba(104,126,140,' + (0.03 + earth() * 0.16) + ')';
      ctx.fillRect(x, y, 1 + earth() * 3, 1);
    }
    for (let i = 0; i < 80; i++) {
      let x = earth() * 256,
        y = earth() * 256;
      ctx.strokeStyle = 'rgba(112,135,146,.14)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 4; j++) {
        x += earth() * 8;
        y += earth() * 3 - 1;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });
  painted.wrapS = painted.wrapT = T.RepeatWrapping;
  mesh(
    p,
    g,
    new T.MeshStandardMaterial({
      vertexColors: true,
      map: painted,
      roughness: 0.86,
      side: T.DoubleSide,
    })
  );
  for (let j = 0; j < 36; j++) {
    let x = (earth() - 0.5) * 26.3,
      z = earth() * 12.0 - 6.1;
    if (Math.hypot(x - EX, z - EZ) < 5.75 || (z > 3.4 && z < 5.65)) continue;
    let ang = earth() * TAU;
    for (let k = 0; k < 3; k++) {
      let nx = x + Math.cos(ang) * (0.15 + earth() * 0.41),
        nz = z + Math.sin(ang) * 0.32;
      if (Math.abs(nx) > 13.1 || Math.abs(nz) > 6.1) break;
      rod(p, [x, relief(x, z) + 0.065, z], [nx, relief(nx, nz) + 0.066, nz], 0.014, M.ice, 4);
      x = nx;
      z = nz;
      ang += earth() - 0.5;
    }
  }
  for (let i = 0; i < 130; i++) {
    const x = earth() * 26 - 13,
      z = earth() * 12.2 - 6.1;
    if (Math.hypot(x - EX, z - EZ) < 5.7 || (z > 3.4 && z < 5.8)) continue;
    const sz = 0.1 + earth() * 0.48;
    const o = mesh(
      p,
      new T.DodecahedronGeometry(sz, 0),
      earth() > 0.68 ? M.ice : M.snow,
      x,
      relief(x, z),
      z
    );
    o.scale.set(1 + earth() * 1.9, 0.4 + earth() * 0.7, 1);
    o.rotation.set(earth(), earth(), earth());
  }
}
function engine(p: T.Group) {
  const e = group(p, EX, 0.21, EZ);
  const N = 12;
  e.scale.set(1.065, 1, 1.065);
  cyl(e, 0, 0.12, 0, 5.65, 5.79, 0.35, M.dark, N);
  cyl(e, 0, 0.36, 0, 5.38, 5.54, 0.25, M.armor, N);
  cyl(e, 0, 0.83, 0, 3.75, 4.53, 1.12, M.iron, N);
  cyl(e, 0, 1.32, 0, 3.72, 4.16, 0.24, M.bright, N);
  cyl(e, 0, 1.7, 0, 3.37, 3.87, 0.68, M.dark, N);
  cyl(e, 0, 2.15, 0, 3.13, 3.52, 0.3, M.edge, N);
  cyl(e, 0, 2.78, 0, 2.7, 3.18, 1.1, M.armor, N);
  cyl(e, 0, 3.32, 0, 2.65, 2.83, 0.18, M.dark, N);
  cyl(e, 0, 3.74, 0, 2.34, 2.66, 0.8, M.iron, N);
  cyl(e, 0, 4.36, 0, 1.9, 2.36, 0.58, M.dark, N);
  for (let i = 0; i < N; i++) {
    const a = (TAU * i) / N;
    const unit = group(e);
    unit.rotation.y = a;
    const butt = group(unit);
    butt.rotation.y = -Math.PI / 2;
    const outer = [
      [1.72, 4.93],
      [2.05, 5.05],
      [2.72, 3.36],
      [3.35, 2.72],
      [4.44, 1.15],
      [5.36, 0.75],
      [5.55, 0.24],
      [4.32, 0.27],
      [3.93, 0.91],
      [2.89, 1.7],
      [2.19, 3.13],
    ];
    profile(butt, outer, 0.68, i % 3 === 0 ? M.armor : M.iron);
    profile(
      butt,
      [
        [2.08, 4.96],
        [2.22, 4.9],
        [2.87, 3.37],
        [3.51, 2.76],
        [4.6, 1.21],
        [5.45, 0.77],
        [5.33, 0.8],
        [4.31, 1.33],
        [3.26, 2.82],
        [2.62, 3.45],
      ],
      0.86,
      M.edge
    );
    for (const off of [-0.39, 0.39]) {
      beam(unit, [off, 0.47, 5.11], [off, 2.89, 3.13], 0.1, 0.13, M.bright);
      rod(unit, [off, 1.02, 4.3], [off, 3.6, 2.62], 0.075, M.dark);
      rod(unit, [off, 2.95, 2.96], [off, 4.17, 2.35], 0.05, M.bright);
      box(unit, off, 0.56, 4.36, 0.22, 0.33, 0.72, M.dark);
    }
    box(unit, 0, 0.34, 5.04, 1.2, 0.28, 1.2, M.iron);
    box(unit, 0, 0.53, 5.26, 0.85, 0.12, 0.48, M.snow);
    for (let j = 0; j < 3; j++)
      box(unit, -0.25 + 0.25 * j, 0.63, 5.52, 0.1, 0.14, 0.038, M.amberDim);
    // Replace the uninterrupted face of each buttress with armored access panels.
    const up = new T.Vector3(0, 2.73, 3.45),
      down = new T.Vector3(0, 1.23, 4.56),
      middle = up.clone().add(down).multiplyScalar(0.5);
    const paint = mesh(
      unit,
      new T.PlaneGeometry(0.6, up.distanceTo(down)),
      ribMark,
      middle.x,
      middle.y + 0.065,
      middle.z + 0.08
    );
    paint.rotation.x = -0.64;
    for (const [y, z, rx, len] of [
      [3.83, 2.6, -0.43, 1.03],
      [2.97, 3.1, -0.73, 0.7],
      [0.91, 5.02, -1.2, 0.69],
    ]) {
      const pad = group(unit, 0, y + 0.1, z + 0.05);
      pad.rotation.x = rx;
      box(pad, 0, 0, 0, 0.68, len, 0.099, M.armor);
      for (let k = 0; k < 4; k++)
        box(pad, 0, -len * 0.35 + k * len * 0.235, 0.059, 0.55, 0.025, 0.034, M.dark);
      for (let side of [-1, 1]) box(pad, side * 0.33, 0, 0.045, 0.055, len, 0.07, M.bright);
    }
    for (const side of [-1, 1]) {
      const xx = side * 0.54;
      rod(unit, [xx, 0.75, 4.83], [xx, 2.22, 3.71], 0.081, M.black, 10);
      rod(unit, [xx, 1.56, 4.2], [xx, 3.36, 2.94], 0.043, M.edge, 10);
      for (let j = 0; j < 4; j++) {
        let f = 0.1 + j * 0.21;
        rod(
          unit,
          [xx, 0.75 + 1.47 * f, 4.83 - 1.12 * f],
          [xx, 0.8 + 1.47 * f, 4.79 - 1.12 * f],
          0.099,
          M.rust,
          10
        );
      }
      box(unit, side * 0.47, 1.03, 4.57, 0.095, 0.11, 0.09, M.amber);
    }
    const sec = group(e);
    sec.rotation.y = a + Math.PI / N;
    for (const [y, r, w] of [
      [0.79, 4.26, 1.3],
      [1.7, 3.54, 1.16],
      [2.76, 2.94, 1.04],
      [3.77, 2.47, 0.68],
    ]) {
      box(sec, 0, y, r, w, 0.42, 0.14, M.black);
      for (let k = 0; k < 9; k++)
        box(
          sec,
          -w * 0.44 + k * w * 0.11,
          y + 0.015,
          r + 0.082,
          0.045,
          0.32,
          0.035,
          k % 4 === 0 ? M.amber : M.iron
        );
      box(sec, 0, y + 0.244, r + 0.03, w * 1.12, 0.083, 0.24, M.edge);
    }
    for (let j = 0; j < 7; j++) {
      const z = 3.22 + j * 0.33,
        y = 2.0 - j * 0.21;
      box(sec, 0, y, z, 1.0 + j * 0.035, 0.12, 0.19, j === 6 ? M.snow : M.armor);
    }
    for (let l = 0; l < 3; l++) {
      const y = 2.27 + l * 0.72,
        r = 3.23 - l * 0.38;
      const frame = group(sec, 0, y, r);
      box(frame, 0, 0, 0, 1.08, 0.079, 0.44, M.edge);
      for (let j = 0; j < 6; j++)
        box(
          frame,
          -0.46 + j * 0.183,
          0.054,
          0.14,
          0.104,
          0.034,
          0.13,
          j % 3 === 0 ? M.amberDim : M.dark
        );
      rod(frame, [-0.49, 0.25, 0.18], [0.49, 0.25, 0.18], 0.015, M.yellow);
      for (const x of [-0.49, 0, 0.49]) rod(frame, [x, 0, 0.18], [x, 0.25, 0.18], 0.014, M.edge);
    }
    for (let k = 0; k < 3; k++) box(sec, -0.35 + k * 0.32, 0.67, 4.75, 0.19, 0.099, 0.04, M.amber);
  }
  for (let i = 0; i < 12; i++) {
    const arm = group(e);
    arm.rotation.y = (TAU * i) / 12 + Math.PI / 12;
    const pad = group(arm, 0, 1.31, 4.14);
    pad.rotation.x = -0.44;
    box(pad, 0, 0, 0, 1.25, 0.44, 0.1, M.dark);
    for (let j = 0; j < 7; j++) {
      const l = box(pad, -0.5 + j * 0.16, 0, 0.064, 0.082, 0.32, 0.018, j % 2 ? M.yellow : M.black);
      l.rotation.z = -0.48;
    }
    box(arm, 0, 0.27, 5.27, 1.0, 0.14, 0.8, M.dark);
    for (let j = 0; j < 6; j++) box(arm, -0.4 + j * 0.16, 0.37, 5.27, 0.05, 0.13, 0.6, M.bright);
    rod(arm, [-0.45, 0.63, 5.36], [0.45, 0.63, 5.36], 0.023, M.orange);
    for (let s of [-1, 1]) rod(arm, [s * 0.44, 0.35, 5.36], [s * 0.44, 0.64, 5.36], 0.021, M.edge);
  }
  for (let i = 0; i < 7; i++) {
    const y = 4.33 + i * 0.32,
      r = 1.97 - i * 0.093;
    cyl(e, 0, y, 0, r, r + 0.035, 0.2, i % 2 === 0 ? M.edge : M.dark, 24);
    cyl(e, 0, y + 0.121, 0, r - 0.11, r - 0.1, 0.065, i === 5 ? M.cyan : M.black, 24);
  }
  cyl(e, 0, 5.54, 0, 1.34, 1.6, 2.4, M.black, 24);
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16,
      seg = group(e);
    seg.rotation.y = a;
    const fin = group(seg);
    fin.rotation.y = -Math.PI / 2;
    profile(
      fin,
      [
        [1.06, 6.57],
        [1.31, 6.75],
        [1.59, 5.98],
        [1.54, 5.12],
        [1.89, 4.49],
        [1.62, 4.45],
        [1.33, 5.09],
      ],
      0.21,
      M.iron
    );
    box(seg, 0, 5.69, 1.53, 0.07, 0.75, 0.045, i % 2 ? M.edge : M.blue);
    box(seg, 0, 6.45, 1.28, 0.19, 0.32, 0.14, M.bright);
  }
  for (let i = 0; i < 10; i++) {
    const collar = group(e);
    collar.rotation.y = (TAU * i) / 10;
    const nacelle = group(collar, 0, 5.68, 1.62);
    nacelle.rotation.x = -0.21;
    box(nacelle, 0, 0, 0, 0.36, 1.32, 0.36, M.dark);
    box(nacelle, 0, 0.06, 0.18, 0.31, 0.78, 0.1, M.armor);
    box(nacelle, 0, -0.49, 0.19, 0.32, 0.19, 0.1, M.orange);
    for (let k = 0; k < 5; k++) box(nacelle, 0, -0.2 + k * 0.13, 0.243, 0.28, 0.05, 0.035, M.black);
    box(nacelle, 0, 0.56, 0.1, 0.36, 0.16, 0.35, M.bright);
    for (let side of [-1, 1])
      rod(collar, [side * 0.22, 4.48, 1.91], [side * 0.22, 5.38, 1.7], 0.048, M.edge, 8);
    const lip = group(collar, 0, 6.6, 1.21);
    lip.rotation.x = 0.18;
    box(lip, 0, 0, 0, 0.4, 0.51, 0.21, M.iron);
    box(lip, 0, 0.275, 0, 0.41, 0.06, 0.23, M.bright);
    box(lip, 0, 0.11, 0.113, 0.25, 0.078, 0.025, M.cyan);
  }
  cyl(e, 0, 6.61, 0, 1.3, 1.48, 0.26, M.dark, 32);
  ring(e, 0, 6.77, 0, 1.15, 0.145, M.edge);
  ring(e, 0, 6.83, 0, 0.99, 0.085, M.cyan);
  cyl(e, 0, 6.75, 0, 1.02, 1.04, 0.11, M.blue, 32);
  ring(e, 0, 6.84, 0, 0.78, 0.055, M.white);
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    const z = Math.cos(a),
      x = Math.sin(a);
    cyl(e, x * 4.86, 0.84, z * 4.86, 0.078, 0.115, 0.14, M.black, 8);
    cyl(e, x * 4.86, 0.95, z * 4.86, 0.066, 0.079, 0.1, M.amber, 8);
  }
  for (let j = 0; j < 12; j++) {
    const a = (TAU * j) / 12,
      rr = 4.83;
    halo(e, Math.sin(a) * rr, 0.97, Math.cos(a) * rr, 0.87, 0.69, '#ff9d3a', 0.75);
  }
  halo(e, 0, 6.93, 0, 4.25, 1.85, '#178eff', 0.84);
  const plate = group(e);
  plate.rotation.y = 0.34;
  box(plate, 0, 1.0, 4.83, 2.13, 0.67, 0.17, M.black);
  box(plate, 0, 1.02, 4.93, 2.09, 0.62, 0.044, M.armor);
  label(plate, 'UEG  01', 0, 1.04, 4.961, 1.92, 0.55, {
    fg: '#e9e7d9',
    bg: '#404c52',
    sz: 108,
    sub: '联合政府 · 北京一号发动机',
  });
  for (let x of [-0.99, 0.99]) box(plate, x, 1.01, 4.966, 0.045, 0.49, 0.027, M.orange);
  label(e, 'UEG  /  01', 0, 1.26, 4.03, 2.0, 0.46, {
    bg: '#2b3435',
    fg: '#f2d6aa',
    sub: '联合政府 · 推进发动机',
  });
}
function tower(p: T.Group, x: number, z: number, h: number, w: number, d: number) {
  const o = group(p, x, 0.23, z);
  if (x > 10 && x < 11) o.rotation.z = -0.082;
  box(o, 0, h * 0.46, 0, w, h * 0.92, d, M.dark);
  const step = 0.33;
  for (let y = 0.3; y < h + 0.01; y += step) {
    box(o, 0, y, 0, w + 0.1, 0.072, d + 0.1, M.edge);
    for (let i = 0; i < Math.floor(w / 0.3); i++) {
      if (rand() > 0.72)
        box(o, -w * 0.5 + 0.2 + i * 0.3, y + 0.14, d * 0.5 + 0.014, 0.17, 0.15, 0.035, M.ice);
    }
    if (y > h * 0.63) {
      box(o, -w * 0.42, y + 0.055, 0, 0.18, 0.063, d + 0.14, M.snow);
      if (rand() > 0.54) box(o, 0, y + 0.058, d * 0.48, w, 0.06, 0.11, M.snow);
    }
  }
  for (let i = 0; i <= 3; i++) {
    let xx = w * (i / 3 - 0.5);
    for (let k = -1; k <= 1; k += 2)
      box(o, xx, h * 0.52, k * d * 0.5, 0.052, h * 1.04, 0.065, M.iron);
  }
  box(o, -w * 0.19, h + 0.042, -d * 0.13, w * 0.6, 0.085, d * 0.7, M.snow);
  box(o, -0.14, h + 0.2, 0.08, w * 0.42, 0.24, d * 0.44, M.ice);
  if (h > 2.95) {
    for (let side of [-1, 1]) {
      const ex = side * w * 0.46;
      rod(
        o,
        [ex, h, -d * 0.43],
        [ex + 0.06, h + 0.47 + (side + 1) * 0.11, -d * 0.43],
        0.039,
        M.iron
      );
      beam(
        o,
        [ex, h + 0.05, -d * 0.43],
        [ex - side * 0.45, h + 0.6, -d * 0.43],
        0.05,
        0.06,
        M.iron
      );
    }
    box(o, -0.18, h + 0.51, -d * 0.44, w * 0.72, 0.057, 0.08, M.snow);
  }
  for (let k = 0; k < 6; k++) {
    const y = 0.55 + rand() * (h - 0.65);
    const x = rand() * w * 0.64 - w * 0.32;
    box(o, x, y, d * 0.5 + 0.043, 0.14, 0.13, 0.023, M.black);
  }
  for (let j = 0; j < 4; j++) {
    let a = rand() * w - w * 0.5,
      b = rand() * d - d * 0.5;
    rod(o, [a, h, b], [a + 0.06, h + 0.12 + rand() * 0.52, b], 0.022, M.rust);
  }
}
const route = new T.CatmullRomCurve3(
  [
    [-11.75, 0.37, 3.88],
    [-9.4, 0.37, 4.64],
    [-5.7, 0.39, 4.71],
    [-0.5, 0.43, 4.71],
    [4.7, 0.54, 4.71],
    [9.64, 0.83, 4.62],
    [11.34, 0.87, 3.48],
    [11.0, 0.75, 1.94],
    [8.03, 0.52, 1.31],
    [5.5, 0.47, 0.72],
    [4.46, 0.53, -0.62],
    [3.58, 0.62, -3.17],
    [0.76, 0.42, -5.72],
    [-4.56, 0.39, -5.78],
    [-7.16, 0.39, -4.1],
    [-7.84, 0.38, -1.42],
    [-8.52, 0.37, 0.87],
    [-11.55, 0.37, 2.24],
  ].map((a) => new T.Vector3().fromArray(a)),
  true,
  'centripetal'
);
const asphalt = metal('#495760', 0.89, 0.06);
function roadAndPlants(p: T.Group) {
  const roadVerts: number[] = [],
    roadUvs: number[] = [],
    ind: number[] = [];
  const sections = 200;
  for (let i = 0; i <= sections; i++) {
    const t = i / sections,
      ct = route.getPointAt(t),
      tan = route.getTangentAt(t),
      nx = -tan.z,
      nz = tan.x;
    for (const side of [-1, 1]) {
      roadVerts.push(ct.x + side * nx * 0.71, ct.y, ct.z + side * nz * 0.71);
      roadUvs.push(i * 0.12, (side + 1) * 0.5);
    }
    if (i < sections) ind.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    if (i % 4 === 0) {
      const yaw = -Math.atan2(tan.z, tan.x);
      box(p, ct.x, ct.y + 0.018, ct.z, 0.42, 0.019, 0.047, M.yellow, yaw);
      for (const sign of [-1, 1]) {
        const qx = ct.x + nx * 0.72 * sign,
          qz = ct.z + nz * 0.72 * sign;
        box(p, qx, ct.y - 0.06, qz, 1.12, 0.18, 0.068, M.ice, yaw);
        if (ct.y > 0.55) box(p, qx, ct.y - 0.255, qz, 0.19, 0.42, 0.17, M.concrete, yaw);
      }
    }
  }
  const roadMesh = new T.BufferGeometry();
  roadMesh.setAttribute('position', new T.Float32BufferAttribute(roadVerts, 3));
  roadMesh.setAttribute('uv', new T.Float32BufferAttribute(roadUvs, 2));
  roadMesh.setIndex(ind);
  roadMesh.computeVertexNormals();
  asphalt.side = T.DoubleSide;
  mesh(p, roadMesh, asphalt);

  for (let i = -12; i < 13; i += 2.4) {
    box(p, i, 0.49, 5.56, 1.35, 0.26, 0.2, M.concrete);
    box(p, i, 0.635, 5.56, 1.38, 0.055, 0.22, M.snow);
    for (let j = 0; j < 4; j++)
      box(p, i - 0.48 + j * 0.28, 0.51, 5.674, 0.12, 0.13, 0.02, j % 2 ? M.yellow : M.black);
  }
  const bridge = group(p, -8, 0.0, -0.48);
  bridge.rotation.y = -0.14;
  for (let x = -4.8; x <= 3.2; x += 2) {
    for (let z of [-0.49, 0.49]) {
      box(bridge, x, 0.9, z, 0.19, 1.65, 0.21, M.iron);
      beam(bridge, [x - 0.55, 0.15, z], [x, 0.95, z], 0.09, 0.09, M.rust);
    }
  }
  box(bridge, -0.8, 1.65, 0, 9, 0.23, 1.22, M.dark);
  box(bridge, -0.8, 2.57, 0, 9, 0.12, 1.21, M.snow);
  for (let s of [-1, 1]) {
    const z = 0.58 * s;
    rod(bridge, [-5.2, 2.48, z], [3.6, 2.48, z], 0.077, M.edge);
    for (let i = 0; i < 15; i++) {
      let x = -5.1 + i * 0.6;
      beam(bridge, [x, 1.76, z], [x + 0.6, 2.46, z], 0.065, 0.065, M.armor);
      beam(bridge, [x, 2.46, z], [x + 0.6, 1.76, z], 0.055, 0.06, M.iron);
      if (i % 3 === 0) box(bridge, x, 1.64, z, 0.12, 0.1, 0.11, M.amber);
    }
  }
  for (let x of [-11.8, -10.65, 6.0, 7.12]) {
    let z = x < 0 ? 1.5 : -1.5;
    cyl(p, x, 0.87, z, 0.46, 0.55, 1.22, M.iron, 16);
    cyl(p, x, 1.53, z, 0.48, 0.49, 0.12, M.snow, 16);
    ring(p, x, 1.12, z, 0.485, 0.045, M.orange);
  }
  for (const [x, z, h, w, d] of [
    [9.2, -3.6, 3.6, 1.12, 1.12],
    [10.6, -4.6, 4.35, 1.16, 1.02],
    [7.8, -4.5, 2.52, 0.91, 1.02],
    [11.9, -2.8, 2.5, 0.83, 1],
    [12.25, -4.55, 2.97, 0.81, 0.91],
  ])
    tower(p, x, z, h, w, d);
  const viaduct = group(p, 9.6, 0, 0.1);
  viaduct.rotation.y = -0.29;
  for (let x of [-3.8, -1.7, 0.45, 2.62]) {
    box(viaduct, x, 0.83, 0, 0.27, 1.35, 0.54, M.concrete);
    box(viaduct, x, 1.41, 0, 0.66, 0.3, 0.89, M.concrete);
  }
  for (let x of [-3.58, -2.49, -1.4, -0.31, 1.37, 2.46]) {
    box(viaduct, x, 1.63, 0, 1.07, 0.25, 0.91, M.armor);
    box(viaduct, x, 1.774, 0, 1.08, 0.048, 0.96, M.snow);
    box(viaduct, x, 1.85, -0.44, 1.05, 0.12, 0.073, M.ice);
  }
  for (let i = 0; i < 5; i++) {
    const z = -0.36 + i * 0.16;
    rod(viaduct, [0.22, 1.61, z], [0.63, 1.53 + rand() * 0.1, z], 0.018, M.rust);
  }
  for (const [x, z, h] of [
    [-7, 2.9, 1.45],
    [-11.8, 3, 1.5],
    [5.45, 3, 1.55],
    [10.3, 3.0, 1.52],
    [-9.1, -0.92, 3.16],
  ]) {
    rod(p, [x, 0.28, z], [x, h, z], 0.041, M.edge);
    rod(p, [x, h, z], [x + 0.35, h + 0.12, z], 0.042, M.edge);
    box(p, x + 0.31, h + 0.1, z, 0.25, 0.1, 0.12, M.amber);
  }
  // Crane jib and transfer headhouse above the loading end of the conveyor.
  const crane = group(p, -7.64, 0, -2.4);
  crane.rotation.y = -0.41;
  box(crane, 0, 0.34, 0, 1.24, 0.34, 1.08, M.dark);
  cyl(crane, 0, 0.67, 0, 0.48, 0.56, 0.25, M.orange, 12);
  for (const xx of [-0.26, 0.26])
    for (const zz of [-0.26, 0.26]) rod(crane, [xx, 0.71, zz], [xx, 3.68, zz], 0.062, M.edge);
  for (let j = 0; j < 6; j++) {
    const y = 0.74 + j * 0.47;
    for (let side of [-1, 1]) {
      rod(crane, [-0.26, y, side * 0.26], [0.26, y + 0.47, side * 0.26], 0.027, M.orange);
      rod(crane, [side * 0.26, y, -0.26], [side * 0.26, y + 0.47, 0.26], 0.026, M.iron);
    }
  }
  box(crane, 0, 3.43, 0, 1.07, 0.31, 0.89, M.iron);
  box(crane, -0.23, 3.76, 0.09, 0.55, 0.4, 0.62, M.orange);
  box(crane, -0.23, 3.82, 0.411, 0.43, 0.19, 0.025, M.black);
  box(crane, -0.23, 3.99, 0.09, 0.65, 0.07, 0.71, M.snow);
  for (let side of [-1, 1]) {
    const zz = side * 0.18;
    rod(crane, [-1.6, 3.6, zz], [3.4, 3.91, zz], 0.058, M.rust);
    rod(crane, [-1.6, 3.98, zz], [3.4, 4.13, zz], 0.047, M.yellow);
    for (let j = 0; j < 11; j++) {
      const x = -1.6 + j * 0.45;
      rod(crane, [x, 3.61 + j * 0.027, zz], [x + 0.45, 4.0 + j * 0.013, zz], 0.031, M.orange);
    }
  }
  box(crane, -1.37, 3.78, 0, 0.65, 0.57, 0.67, M.iron);
  rod(crane, [0, 3.7, 0], [0.28, 4.7, 0], 0.062, M.armor);
  rod(crane, [0.28, 4.7, 0], [3.2, 4.01, 0], 0.019, M.edge);
  rod(crane, [0.28, 4.7, 0], [-1.59, 3.86, 0], 0.019, M.edge);
  rod(crane, [2.74, 3.96, 0.03], [2.74, 2.52, 0.03], 0.015, M.dark);
  box(crane, 2.74, 2.48, 0.03, 0.13, 0.17, 0.13, M.yellow);
  const house = group(p, -11.04, 0.12, -0.25);
  box(house, 0, 0.78, 0, 1.88, 1.39, 1.42, M.iron);
  box(house, 0, 1.53, 0, 2.03, 0.13, 1.55, M.snow);
  for (let i = 0; i < 10; i++) box(house, -0.86 + i * 0.19, 0.78, 0.73, 0.07, 1.31, 0.038, M.armor);
  box(house, 0, 1.19, 0.77, 1.57, 0.25, 0.04, M.black);
  for (let i = 0; i < 6; i++)
    box(house, -0.66 + i * 0.25, 1.21, 0.8, 0.14, 0.13, 0.021, i % 3 ? M.amberDim : M.amber);
  for (let side of [-1, 1]) {
    cyl(house, side * 0.64, 1.84, -0.32, 0.102, 0.14, 0.55, M.dark, 8);
    cyl(house, side * 0.64, 2.12, -0.32, 0.15, 0.15, 0.065, M.edge, 8);
  }
  // Lattice telemetry mast, snow-loaded service sheds and exposed utility lines.
  const mast = group(p, -6.5, 0.2, -2.6);
  for (let k = 0; k < 4; k++) {
    let xx = k % 2 ? 0.4 : -0.4,
      zz = k < 2 ? 0.4 : -0.4;
    rod(mast, [xx, 0, zz], [xx * 0.15, 3.65, zz * 0.15], 0.042, M.edge);
  }
  for (let k = 0; k < 9; k++) {
    let y = k * 0.38,
      r = 0.4 - y * 0.094;
    rod(mast, [-r, y, r], [r - 0.03, y + 0.38, r - 0.03], 0.027, M.iron);
    rod(mast, [r, y, r], [r - 0.03, y + 0.38, -r + 0.03], 0.027, M.iron);
  }
  rod(mast, [0, 3.5, 0], [0, 4.45, 0], 0.035, M.edge);
  cyl(mast, 0, 4.45, 0, 0.065, 0.065, 0.1, M.red);
  for (let j = 0; j < 5; j++) {
    const x = 4.45 + j * 0.71,
      z = 2.36 + (j % 2) * 0.28;
    box(p, x, 0.56, z, 0.7, 0.55, 0.8, M.iron);
    box(p, x, 0.87, z, 0.81, 0.09, 0.9, M.snow);
    for (let k = 0; k < 4; k++)
      box(p, x - 0.24 + k * 0.15, 0.59, z + 0.409, 0.054, 0.21, 0.023, M.black);
  }
}
function truck() {
  const t = group();
  const yellow = metal('#e9a13d');
  const bed = group(t, -0.38, 0.0, 0),
    cab = group(t, 0.9, 0.0, 0);
  box(t, 0, 0.22, 0, 2.72, 0.16, 0.72, M.dark);
  box(cab, 0.08, 0.51, 0, 0.78, 0.53, 0.85, yellow);
  box(cab, 0.1, 0.86, -0.1, 0.55, 0.37, 0.59, M.orange);
  box(cab, 0.24, 0.88, 0.204, 0.26, 0.2, 0.018, M.black);
  box(cab, -0.02, 0.88, 0.204, 0.18, 0.19, 0.018, M.iron);
  box(cab, 0.386, 0.89, -0.1, 0.02, 0.2, 0.54, M.dark);
  box(cab, 0.1, 1.07, -0.1, 0.66, 0.065, 0.69, M.snow);
  box(cab, 0.492, 0.42, 0, 0.09, 0.15, 0.91, M.dark);
  for (let z of [-0.31, 0.31]) {
    box(cab, 0.5, 0.59, z, 0.038, 0.115, 0.16, M.warm);
    box(cab, -0.26, 0.83, z, 0.06, 0.21, 0.07, M.edge);
  }
  box(bed, 0, 0.52, 0, 1.83, 0.37, 0.91, yellow);
  box(bed, 0, 0.74, 0, 1.86, 0.11, 0.99, M.yellow);
  box(bed, 0, 0.792, 0, 1.66, 0.045, 0.79, M.black);
  for (let i = 0; i < 18; i++) {
    let g = mesh(
      bed,
      new T.DodecahedronGeometry(0.15 + rand() * 0.085, 0),
      i % 3 === 0 ? M.ice : M.iron,
      -0.7 + rand() * 1.4,
      0.8,
      -0.26 + rand() * 0.52
    );
    g.scale.y = 0.7;
  }
  for (let k = 0; k < 7; k++)
    for (const s of [-1, 1]) box(bed, -0.8 + k * 0.26, 0.53, 0.465 * s, 0.065, 0.35, 0.046, M.rust);
  for (const x of [-1.13, -0.77, -0.41, -0.05, 0.72, 1.1])
    for (const s of [-1, 1]) {
      const wagon = x < 0.5 ? bed : cab,
        wx = x - wagon.position.x;
      rod(wagon, [wx, 0.245, s * 0.33], [wx, 0.245, s * 0.51], 0.225, M.rubber, 12);
      rod(wagon, [wx, 0.245, s * 0.49], [wx, 0.245, s * 0.527], 0.118, M.steel, 10);
      rod(wagon, [wx, 0.245, s * 0.52], [wx, 0.245, s * 0.54], 0.052, M.orange, 8);
    }
  for (let z of [-0.31, 0.31]) halo(cab, 0.52, 0.59, z, 0.37, 0.25, '#ffdc91', 0.89);
  const light = cyl(cab, 0.12, 1.15, -0.08, 0.072, 0.08, 0.11, M.amber, 8);
  bake(bed);
  bake(cab, [light]);
  bake(t, [bed, cab]);
  return { t, light, bed, cab };
}
export function buildSurface() {
  const root = group();
  terrain(root);
  engine(root);
  roadAndPlants(root);
  const elevator = group(root, 8.15, 0.16, 2.6);
  cyl(elevator, 0, 0.32, 0, 0.92, 1.02, 0.55, M.dark, 12);
  cyl(elevator, 0, 0.7, 0, 0.79, 0.89, 0.42, M.armor, 12);
  ring(elevator, 0, 0.92, 0, 0.74, 0.06, M.amberDim);
  cyl(elevator, 0, 0.97, 0, 0.65, 0.74, 0.13, M.snow, 12);
  label(elevator, 'E–07', 0, 0.51, 0.89, 0.75, 0.29, { fg: '#ffeccc' });
  bake(root);
  const festival = group(root);
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    let x = EX + Math.sin(a) * 2.78,
      z = EZ + Math.cos(a) * 2.78;
    box(festival, x, 3.62, z, 0.16, 0.22, 0.13, M.red, a);
    halo(festival, x, 3.68, z, 1.85, 1.28, '#ff3425', 0.78);
  }
  for (const [x, z, y] of [
    [-11.05, -0.22, 1.76],
    [11.89, -2.81, 2.94],
    [8.16, 2.65, 1.19],
    [-8.25, 4.22, 0.6],
  ]) {
    cyl(festival, x, y, z, 0.09, 0.11, 0.14, M.red, 8);
    halo(festival, x, y + 0.02, z, 2.78, 1.22, '#ff3c28', 0.73);
  }
  bake(festival);
  const trucks = [truck(), truck()];
  for (const v of trucks) {
    root.add(v.t);
    v.t.scale.setScalar(0.83);
  }
  const update = (t: number, travel: number, fest: boolean) => {
    festival.visible = fest;
    trucks.forEach((v, i) => {
      const phase = T.MathUtils.euclideanModulo(travel * 0.008 + i * 0.191 + 0.012, 1),
        pos = route.getPointAt(phase),
        dir = route.getTangentAt(phase),
        rear = route.getTangentAt((phase + 0.982) % 1);
      const yaw = -Math.atan2(dir.z, dir.x),
        rearYaw = -Math.atan2(rear.z, rear.x);
      v.t.position.copy(pos);
      v.t.position.y += 0.012;
      v.t.rotation.y = yaw;
      v.t.rotation.z = Math.asin(T.MathUtils.clamp(dir.y, -1, 1));
      v.bed.rotation.y = T.MathUtils.euclideanModulo(rearYaw - yaw + Math.PI, TAU) - Math.PI;
      v.light.visible = Math.sin(t * 8 + i) > -0.32;
    });
  };
  return { root, update };
}
