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
  rod,
  beam,
  cyl,
  ring,
  slab,
  rail,
  bake,
  metal,
  glow,
  label,
  canvasTex,
  halo,
} from './model';

const rockRandom = rng(4623);
function rockMap() {
  const r = rockRandom;
  const t = canvasTex(1024, 384, (c) => {
    const im = c.createImageData(1024, 384);
    let stripes: number[] = [];
    for (let i = 0; i < 550; i++) {
      stripes.push((r() - 0.5) * 0.25);
    }
    for (let x = 0; x < 1024; x++)
      for (let y = 0; y < 384; y++) {
        let depth =
          y +
          Math.sin(x * 0.006 + 0.9) * 8 +
          Math.sin(x * 0.021 + y * 0.024) * 4 +
          Math.sin(x * 0.075) * 1.3;
        let value =
          0.87 +
          stripes[Math.max(0, Math.floor(depth + 55)) % 550] +
          0.14 * Math.sin(depth * 0.19) +
          0.13 * Math.sin(depth * 0.061) +
          0.11 * Math.sin(x * 0.032 + y * 0.043) +
          r() * 0.23;
        if (Math.sin(depth * 0.109 + 0.8) > 0.95) value *= 0.74;
        const q = (y * 1024 + x) * 4;
        im.data[q] = 139 * value;
        im.data[q + 1] = (134 + 8 * Math.sin(depth * 0.035)) * value;
        im.data[q + 2] = (127 + 14 * Math.cos(depth * 0.028)) * value;
        im.data[q + 3] = 255;
      }
    c.putImageData(im, 0, 0);
    for (let i = 0; i < 210; i++) {
      let x = r() * 1024,
        y = r() * 384;
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 0; j < 3 + r() * 6; j++) {
        x += r() * 15 - 5;
        y += r() * 15;
        c.lineTo(x, y);
      }
      c.strokeStyle = 'rgba(30,34,35,' + r() * 0.45 + ')';
      c.lineWidth = 0.6 + r() * 1.8;
      c.stroke();
    }
    for (let i = 0; i < 2500; i++) {
      c.fillStyle = r() > 0.5 ? 'rgba(222,214,192,.19)' : 'rgba(22,21,20,.18)';
      c.fillRect(r() * 1024, r() * 384, r() * 7 + 1, 1);
    }
  });
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
const geology = new T.MeshStandardMaterial({
  map: rockMap(),
  vertexColors: true,
  side: T.DoubleSide,
  roughness: 0.98,
});
function rock(p: T.Group, x0: number, x1: number, z0: number, z1: number, salt: number) {
  const r = rng(salt);
  const pos: number[] = [],
    co: number[] = [],
    uv: number[] = [];
  const c = new T.Color();
  const perimeter: V[] = [];
  function side(x: number, z: number, x2: number, z2: number) {
    const n = Math.ceil(Math.hypot(x - x2, z - z2) / 0.56);
    for (let i = 0; i < n; i++) perimeter.push([x + ((x2 - x) * i) / n, 0, z + ((z2 - z) * i) / n]);
  }
  side(x0, z1, x1, z1);
  side(x1, z1, x1, z0);
  side(x1, z0, x0, z0);
  side(x0, z0, x0, z1);
  const line = perimeter.length;
  const layers: V[][] = [];
  for (let j = 0; j <= 9; j++) {
    layers[j] = [];
    for (let i = 0; i < line; i++) {
      let [x, , z] = perimeter[i];
      let h = 0.055 + j * 0.323;
      let wave = 0.067 * Math.sin(x * 0.7 + z * 0.38) + 0.07 * Math.sin(x * 1.85 + z + j * 0.3);
      let f = 0.09 + r() * 0.15;
      layers[j].push([
        x + Math.sign(x - (x0 + x1) / 2) * f,
        h + wave + (r() - 0.5) * 0.14,
        z + Math.sign(z - (z0 + z1) / 2) * f,
      ]);
    }
  }
  function tri(a: V, b: V, d: V, j: number) {
    c.set(
      [
        '#9b9a8e',
        '#a59c8d',
        '#989b9b',
        '#b8b0a0',
        '#a49b92',
        '#bec1b5',
        '#b3afa3',
        '#9faab0',
        '#b6bdbe',
        '#c2c7c4',
      ][j]
    ).multiplyScalar(0.9 + r() * 0.19);
    for (const v of [a, b, d]) {
      pos.push(...v);
      co.push(c.r, c.g, c.b);
      uv.push((v[0] + v[2]) * 0.104, v[1] * 0.295);
    }
  }
  for (let j = 1; j <= 9; j++)
    for (let i = 0; i < line; i++) {
      let k = (i + 1) % line;
      tri(layers[j - 1][i], layers[j - 1][k], layers[j][i], j);
      tri(layers[j - 1][k], layers[j][k], layers[j][i], j);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(co, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  mesh(p, g, geology);
  box(p, (x0 + x1) / 2, 2.9, (z0 + z1) / 2, x1 - x0, 0.11, z1 - z0, M.concrete);
}
export function shaft(p: T.Group, bottom: number, top: number) {
  const x = 8.15,
    z = 2.6;
  const metal = group(p, x, bottom, z);
  const h = top - bottom,
    r = 0.67;
  for (let j = 0; j < 8; j++) {
    const a = (TAU * j) / 8,
      s = Math.sin(a),
      c = Math.cos(a);
    rod(metal, [s * r, 0, c * r], [s * r, h, c * r], 0.066, j % 2 === 0 ? M.edge : M.dark);
    if (j % 2 === 0)
      rod(
        metal,
        [s * (r - 0.05), 0, c * (r - 0.05)],
        [s * (r - 0.05), h, c * (r - 0.05)],
        0.03,
        M.cyan
      );
  }
  for (let j = 0; j <= Math.floor(h / 0.68); j++) {
    let y = j * 0.68;
    ring(metal, 0, y, 0, r, 0.062, M.steel, 12);
    for (const s of [-1, 1]) {
      rod(metal, [s * r, y, -0.03], [s * r * 0.73, Math.min(y + 0.66, h), -0.44], 0.04, M.orange);
    }
  }
  for (let i = 0; i < 4; i++)
    rod(metal, [-0.28 + i * 0.17, 0, -0.32], [-0.28 + i * 0.17, h, -0.32], 0.017, M.iron);
}
export function buildCrust() {
  const root = group();
  slab(root, 27.5, 13.0, -0.12, 0.18, 0.55, M.dark);
  slab(root, 26.95, 12.65, 0.06, 0.1, 0.53, M.iron);
  rock(root, -13.42, 13.38, -6.12, -3.6, 22);
  rock(root, -13.43, -7.26, -3.69, 6.24, 170);
  rock(root, 10.6, 13.4, -3.6, 4.9, 53);
  rock(root, 5.45, 6.4, -2.35, 0.2, 90);
  // The exposed foundation is set back from the broken leading edge of the strata.
  for (let x = -6.4; x < 10.4; x += 1.44) {
    box(root, x, 1.4, -3.45, 0.38, 2.68, 0.55, M.concrete);
    box(root, x, 2.49, -3.1, 0.68, 0.59, 1.0, M.armor);
    for (let j = 0; j < 4; j++) box(root, x, 1.2 + j * 0.23, -3.15, 0.46, 0.073, 0.16, M.dark);
  }
  for (let x of [-6.82, 3.48, 9.88])
    for (let z of [-0.65, 4.8]) {
      cyl(root, x, 1.47, z, 0.22, 0.32, 2.82, M.armor, 8);
      cyl(root, x, 0.28, z, 0.46, 0.46, 0.35, M.dark, 8);
      cyl(root, x, 2.7, z, 0.48, 0.45, 0.37, M.iron, 8);
      for (let j = 0; j < 4; j++) cyl(root, x, 0.58 + j * 0.49, z, 0.258, 0.258, 0.065, M.edge, 8);
    }
  for (let j = 0; j < 3; j++) {
    const x = 4.02 + j * 0.41;
    rod(root, [x, 0.55, 4.96], [x, 0.55, 1.23], 0.13, j % 2 ? M.edge : M.rust, 12);
    rod(root, [x, 0.55, 1.23], [x + 0.3, 0.84, 1.02], 0.13, M.orange, 12);
    rod(root, [x + 0.3, 0.84, 1.02], [x + 0.3, 1.94, 1.02], 0.13, M.rust, 12);
    rod(root, [x + 0.3, 1.94, 1.02], [x + 0.62, 2.2, 1.02], 0.13, M.orange, 12);
    rod(root, [x + 0.62, 2.2, 1.02], [9.7, 2.2, 1.02], 0.13, j % 2 ? M.edge : M.rust, 12);
    for (let z of [2, 3.1, 4.3]) rod(root, [x, 0.55, z], [x, 0.55, z + 0.11], 0.157, M.dark, 12);
  }
  // Service trenches, steel floor panels, turbine galleries and the rear manifold.
  const floorMap = canvasTex(384, 256, (c) => {
    const r = rng(1001);
    c.fillStyle = '#545c5c';
    c.fillRect(0, 0, 384, 256);
    for (let i = 0; i < 2800; i++) {
      c.fillStyle = r() > 0.45 ? 'rgba(194,197,180,.16)' : 'rgba(17,23,25,.2)';
      c.fillRect(r() * 384, r() * 256, 1 + r() * 3, r() * 8);
    }
    for (let x = 0; x < 384; x += 64)
      for (let y = 0; y < 256; y += 64) {
        c.strokeStyle = '#282f2f';
        c.lineWidth = 2;
        c.strokeRect(x + 1, y + 1, 62, 62);
        c.fillStyle = '#a2a496';
        for (let j of [5, 57]) for (let k of [5, 57]) c.fillRect(x + j, y + k, 2, 2);
      }
    for (let y of [20, 191]) {
      c.fillStyle = '#bb995a';
      c.fillRect(0, y, 384, 4);
    }
    for (let x = 5; x < 384; x += 12) {
      c.fillStyle = '#303a3d';
      c.fillRect(x, 84, 6, 27);
      c.fillRect(x, 121, 6, 27);
    }
  });
  floorMap.wrapS = floorMap.wrapT = T.RepeatWrapping;
  floorMap.repeat.set(4, 2.6);
  const floorSurface = mesh(
    root,
    new T.PlaneGeometry(21.4, 9.12),
    new T.MeshStandardMaterial({ map: floorMap, roughness: 0.71, metalness: 0.32 }),
    2.13,
    0.177,
    1.14
  );
  floorSurface.rotation.x = -Math.PI / 2;
  for (let row = 0; row < 4; row++) {
    const y = 0.7 + row * 0.46;
    rod(
      root,
      [-7.1, y, -2.58],
      [10.72, y, -2.58],
      row % 2 ? 0.113 : 0.078,
      row % 2 ? M.rust : M.edge,
      10
    );
    for (let x = -6.7; x < 10.7; x += 1.29)
      rod(root, [x, y, -2.58], [x + 0.11, y, -2.58], 0.16, M.dark, 10);
  }
  for (let j = 0; j < 6; j++) {
    const x = -5.8 + j * 2.62;
    box(root, x, 0.96, -2.13, 0.83, 1.22, 0.52, M.dark);
    for (let k = 0; k < 5; k++) box(root, x, 1.36 - k * 0.095, -1.851, 0.68, 0.041, 0.045, M.armor);
    box(root, x, 0.67, -1.85, 0.43, 0.11, 0.032, j % 3 ? M.amberDim : M.cyan);
    for (let side of [-1, 1])
      rod(root, [x + side * 0.36, 0.2, -2.39], [x + side * 0.36, 1.64, -2.39], 0.065, M.edge);
  }
  for (let j = 0; j < 6; j++) {
    const x = 3.25 + j * 1.24;
    box(root, x, 2.5, -0.16, 1.16, 0.13, 0.83, M.armor);
    for (let k = 0; k < 8; k++)
      box(root, x - 0.5 + k * 0.14, 2.576, -0.16, 0.065, 0.032, 0.71, M.dark);
  }
  rail(root, 2.68, 9.97, 2.57, 0.25, M.yellow, 0.31);
  for (let j = 0; j < 10; j++) {
    const y = 0.27 + j * 0.22,
      z = 3.18 - j * 0.3;
    box(root, 6.2, y, z, 0.75, 0.09, 0.33, M.edge);
  }
  for (let side of [-1, 1]) {
    rod(root, [6.2 + side * 0.4, 0.7, 3.3], [6.2 + side * 0.4, 2.84, 0.35], 0.03, M.orange);
    beam(root, [6.2 + side * 0.36, 0.2, 3.36], [6.2 + side * 0.36, 2.43, 0.37], 0.075, 0.1, M.dark);
  }
  for (let j = 0; j < 3; j++) {
    const x = -6.71 + j * 0.53;
    cyl(root, x, 0.78, 4.36, 0.19, 0.21, 1.11, M.iron, 12);
    cyl(root, x, 1.4, 4.36, 0.1, 0.19, 0.14, M.edge, 12);
    cyl(root, x, 0.96, 4.36, 0.206, 0.206, 0.15, M.orange, 12);
    rod(root, [x, 1.46, 4.36], [x, 1.74, 4.36], 0.064, M.rust);
  }
  for (let j = 0; j < 5; j++) {
    const x = -6.4 + j * 3.93;
    rod(root, [x, 2.37, -1.25], [x, 2.86, -1.25], 0.033, M.dark);
    box(root, x, 2.34, -1.25, 0.61, 0.12, 0.25, M.steel);
    box(root, x, 2.264, -1.25, 0.51, 0.033, 0.16, M.warm);
    halo(root, x, 2.23, -1.18, 1.16, 0.64, '#ffb858', 0.29);
  }
  const chamber = group(root, -1.73, 0.13, 2.8);
  cyl(chamber, 0, 0.15, 0, 2.63, 2.81, 0.3, M.dark, 32);
  cyl(chamber, 0, 0.39, 0, 2.41, 2.65, 0.24, M.edge, 32);
  cyl(chamber, 0, 0.57, 0, 2.03, 2.31, 0.18, M.black, 32);
  const rotor = group(chamber);
  const coreMat = glow('#64eaff', 1.8);
  cyl(chamber, 0, 1.41, 0, 0.81, 0.81, 1.83, M.blue, 32);
  cyl(chamber, 0, 1.45, 0, 0.55, 0.66, 1.93, coreMat, 24);
  for (let j = 0; j < 7; j++) {
    const radius = 1.04 + 0.22 * Math.cos(j * 1.21);
    ring(rotor, 0, 0.66 + j * 0.245, 0, radius, 0.069, j % 3 === 0 ? M.warm : M.cyan, 48);
  }
  for (let i = 0; i < 12; i++) {
    const seg = group(chamber);
    seg.rotation.y = (i * TAU) / 12;
    box(seg, 0, 0.52, 2.06, 0.56, 0.25, 0.38, M.black);
    beam(seg, [0, 0.51, 2.04], [0, 0.91, 1.76], 0.225, 0.26, M.armor);
    rod(seg, [0, 0.89, 1.76], [0, 2.1, 1.76], 0.115, M.iron, 10);
    rod(seg, [0.03, 1.03, 1.88], [0.03, 1.9, 1.88], 0.036, i % 3 ? M.cyan : M.amber, 8);
    beam(seg, [0, 2.11, 1.76], [0, 2.49, 2.08], 0.22, 0.22, M.armor);
    box(seg, 0, 2.49, 2.05, 0.57, 0.18, 0.35, M.dark);
  }
  for (let y of [0.63, 2.38]) {
    ring(chamber, 0, y, 0, 1.94, 0.13, M.armor);
    ring(chamber, 0, y + 0.07, 0, 2.09, 0.052, M.amber);
  }
  for (let i = 0; i < 6; i++) {
    const q = group(rotor);
    q.rotation.y = (i * TAU) / 6;
    box(q, 0, 1.43, 1.16, 0.18, 1.34, 0.13, M.orange);
    box(q, 0, 1.43, 1.24, 0.085, 1.07, 0.033, M.amber);
  }
  cyl(chamber, 0, 2.66, 0, 2.13, 2.34, 0.29, M.iron, 32);
  ring(chamber, 0, 2.56, 0, 2.27, 0.052, M.cyan);
  cyl(chamber, 0, 2.84, 0, 1.74, 1.96, 0.18, M.dark, 24);
  ring(chamber, 0, 2.94, 0, 1.38, 0.066, M.amber);
  ring(chamber, 0, 2.96, 0, 1.1, 0.105, M.iron);
  cyl(chamber, 0, 2.97, 0, 0.93, 0.91, 0.047, M.blue, 32);
  ring(chamber, 0, 3.0, 0, 0.72, 0.056, M.cyan);
  for (let j = 0; j < 18; j++) {
    const a = (TAU * j) / 18;
    box(chamber, Math.sin(a) * 1.66, 2.95, Math.cos(a) * 1.66, 0.19, 0.08, 0.4, M.armor, a);
    if (j % 2 === 0) {
      cyl(chamber, Math.sin(a) * 2.25, 0.36, Math.cos(a) * 2.25, 0.073, 0.073, 0.13, M.dark, 6);
    }
  }
  halo(chamber, 0, 1.4, 1.38, 4.55, 2.05, '#0dc8ff', 0.36);
  halo(chamber, 0, 1.45, 1.41, 1.7, 1.65, '#58dbff', 0.46);
  for (let j = 0; j < 3; j++) {
    const x = -6.3 + j * 0.67;
    const z = 1.8;
    rod(root, [x, 1.41, z - 1.12], [x, 1.41, z + 1.25], 0.42, M.iron, 16);
    for (let i = 0; i < 7; i++)
      rod(
        root,
        [x, 1.41, z - 0.98 + i * 0.32],
        [x, 1.41, z - 0.91 + i * 0.32],
        0.46,
        i % 3 ? M.dark : M.edge,
        16
      );
    const c = group(root, x, 1.41, z + 1.3);
    for (let b = 0; b < 8; b++) {
      const a = (b * TAU) / 8;
      const fan = box(c, Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0, 0.33, 0.09, 0.048, M.edge);
      fan.rotation.z = a + 0.43;
    }
    rod(c, [0, 0, -0.03], [0, 0, 0.07], 0.1, M.amberDim);
  }
  box(root, -1.4, 0.2, 5.7, 11.0, 0.18, 0.64, M.steel);
  rail(root, -6.8, 4.08, 0.3, 5.99, M.yellow, 0.31);
  label(root, '聚变炉芯   /   FUSION  01', -0.6, 0.36, 6.04, 2.65, 0.35, {
    bg: '#35464a',
    fg: '#e4d6b5',
  });
  shaft(root, 0.12, 3.14);
  bake(root, [rotor]);
  bake(rotor);
  return { root, rotor, coreMat };
}
export function liftCabin() {
  const g = group();
  cyl(g, 0, 0, 0, 0.49, 0.49, 0.76, M.dark, 12);
  cyl(g, 0, 0.04, 0, 0.51, 0.51, 0.37, M.cyan, 12);
  for (let j = 0; j < 8; j++) {
    const a = (j * TAU) / 8;
    box(g, 0.51 * Math.sin(a), 0.02, 0.51 * Math.cos(a), 0.066, 0.55, 0.066, M.dark);
  }
  for (let y of [-0.39, 0.4]) {
    cyl(g, 0, y, 0, 0.52, 0.53, 0.11, M.orange, 12);
  }
  bake(g);
  return g;
}
