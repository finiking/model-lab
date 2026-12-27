import {
  T,
  P,
  M,
  rand,
  mat,
  group,
  mesh,
  vec,
  box,
  cyl,
  ball,
  rod,
  ring,
  plaque,
  compact,
  geometry,
  polygonLayer,
  canvasTexture,
  lineSegments,
  beacon,
  glow,
} from './model';
export const outline = [
  [-22, -16],
  [17, -16],
  [24.8, -12.4],
  [26, 0.4],
  [24, 10.2],
  [19, 14.5],
  [-19.3, 14.5],
  [-25, 10.2],
  [-26, -8.5],
];
const noise = (x: number, z: number) =>
  Math.sin(x * 1.16 + z * 0.64) * 0.36 +
  Math.sin(x * 0.7 - z * 1.41) * 0.23 +
  Math.sin(x * 2.19 + z * 1.37) * 0.13;
export function height(x: number, z: number) {
  const ridge = Math.exp(-((z + 8) ** 2) / 36);
  return (
    7.05 +
    1.48 * Math.exp(-(x * x + z * z) / 250) +
    ridge * (3.4 + 2.8 * Math.sin(x * 0.28 + 0.6)) +
    1.3 * Math.exp(-((x - 19) ** 2 + (z - 1) ** 2) / 43) +
    noise(x, z) * (0.32 + 0.7 * ridge + 0.32 * Math.min(1, Math.abs(x) / 20))
  );
}
const rockTex = canvasTexture(512, 256, (c) => {
  c.fillStyle = '#9c9fa3';
  c.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 4500; i++) {
    const x = rand() * 512,
      y = rand() * 256;
    c.strokeStyle =
      rand() > 0.5 ? 'rgba(35,40,46,.23)' : 'rgba(239,238,226,.26)';
    c.lineWidth = 0.3 + rand() * 2.2;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + rand() * 55, y + rand() * 2 - 1);
    c.stroke();
  }
});
rockTex.wrapS = rockTex.wrapT = T.RepeatWrapping;
const rockMat = new T.MeshStandardMaterial({
  color: 0xa3a6aa,
  vertexColors: true,
  roughness: 0.96,
  map: rockTex,
});
const snowTex = canvasTexture(256, 256, (c) => {
  const img = c.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    let q = 228 + rand() * 27;
    img.data.set([q, q, q, 255], i);
  }
  c.putImageData(img, 0, 0);
  for (let i = 0; i < 370; i++) {
    c.strokeStyle = 'rgba(78,91,103,.11)';
    let x = rand() * 256,
      y = rand() * 256;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + rand() * 14, y - rand() * 5);
    c.stroke();
  }
});
snowTex.wrapS = snowTex.wrapT = T.RepeatWrapping;
const groundMat = new T.MeshStandardMaterial({
  map: snowTex,
  vertexColors: true,
  roughness: 0.94,
  metalness: 0.03,
});
function rockyWall(
  parent: T.Group,
  poly: number[][],
  base: number,
  ceiling: (x: number, z: number) => number,
  layers: number,
) {
  const pos: number[] = [],
    colors: number[] = [],
    uv: number[] = [];
  const edges: P[][] = [];
  for (let k = 0; k < poly.length; k++) {
    const [x, z] = poly[k],
      [ex, ez] = poly[(k + 1) % poly.length];
    const count = Math.ceil(Math.hypot(ex - x, ez - z) / 1.65);
    for (let i = 0; i < count; i++) {
      const u = i / count,
        px = x + (ex - x) * u,
        pz = z + (ez - z) * u;
      const stack: P[] = [];
      for (let j = 0; j <= layers; j++) {
        const t = j / layers,
          rough = j > 0 && j < layers ? 1 : 0;
        stack.push([
          px + rough * (rand() - 0.5) * 1.07,
          base +
            (ceiling(px, pz) - base) * t +
            rough * (0.29 * Math.sin(px * 0.51 + pz * 0.4 + j) + rand() * 0.18),
          pz + rough * (rand() - 0.5) * 0.9,
        ]);
      }
      edges.push(stack);
    }
  }
  for (let i = 0; i < edges.length; i++) {
    const a = edges[i],
      b = edges[(i + 1) % edges.length];
    for (let j = 0; j < layers; j++) {
      const cold = new T.Color().setHSL(
        0.595 + rand() * 0.035,
        0.055 + rand() * 0.065,
        0.25 + rand() * 0.21 + 0.055 * Math.sin(j * 1.7),
      );
      for (const p of [a[j], a[j + 1], b[j + 1], a[j], b[j + 1], b[j]]) {
        pos.push(...p);
        colors.push(cold.r, cold.g, cold.b);
        uv.push((p[0] + p[2]) * 0.15, p[1] * 0.38);
      }
    }
  }
  rockMat.side = T.DoubleSide;
  mesh(parent, geometry(pos, colors, uv), rockMat);
}
const upperOutline = outline.map(([x, z]) => [x, z === 14.5 ? 11.85 : z]);
function surface(g: T.Group) {
  const perimeter: number[][] = [];
  upperOutline.forEach(([x, z], i) => {
    const [ex, ez] = upperOutline[(i + 1) % upperOutline.length];
    let count = Math.ceil(Math.hypot(x - ex, z - ez) / 1.1);
    for (let k = 0; k < count; k++)
      perimeter.push([x + ((ex - x) * k) / count, z + ((ez - z) * k) / count]);
  });
  const rows: P[][] = [];
  const n = 29;
  for (let j = 0; j <= n; j++) {
    const f = j / n;
    rows.push(
      perimeter.map(([x, z]) => {
        let xx = x * f,
          zz = z * f;
        if (j && j < n) {
          xx += (rand() - 0.5) * 0.52;
          zz += (rand() - 0.5) * 0.52;
        }
        return [xx, height(xx, zz), zz] as P;
      }),
    );
  }
  const pos: number[] = [],
    col: number[] = [],
    uv: number[] = [],
    normals: number[] = [];
  const norm = new T.Vector3();
  function tri(a: P, b: P, c: P) {
    norm.crossVectors(vec(b).sub(vec(a)), vec(c).sub(vec(a))).normalize();
    if (norm.y < 0) {
      const t = c;
      c = b;
      b = t;
      norm.negate();
    }
    for (const p of [a, b, c]) {
      const [x, , z] = p,
        e = 0.12;
      const dx = (height(x + e, z) - height(x - e, z)) / (2 * e),
        dz = (height(x, z + e) - height(x, z - e)) / (2 * e);
      const sn = new T.Vector3(-dx, 1, -dz).normalize();
      sn.lerp(norm, 0.12).normalize();
      normals.push(sn.x, sn.y, sn.z);
      const exposure = Math.min(
        1,
        Math.max(
          0,
          (1 - sn.y) * 2.9 - 0.23 + 0.17 * Math.sin(x * 0.8 + z * 0.62),
        ),
      );
      const tint = new T.Color(0xdce3e9).lerp(
        new T.Color(0x596879),
        exposure * 0.9,
      );
      const mod =
        0.9 +
        0.085 * Math.sin(x * 1.06 + z * 1.12) +
        0.035 * Math.sin(x * 2.38 - z * 2.03);
      tint.multiplyScalar(mod);
      pos.push(...p);
      col.push(tint.r, tint.g, tint.b);
      uv.push(x * 0.15, z * 0.15);
    }
  }
  for (let j = 0; j < n; j++)
    for (let k = 0; k < perimeter.length; k++) {
      let s = (k + 1) % perimeter.length;
      const a = rows[j][k],
        b = rows[j + 1][k],
        c = rows[j + 1][s],
        d = rows[j][s];
      tri(a, b, c);
      if (j) tri(a, c, d);
    }
  const geo = geometry(pos, col, uv);
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  mesh(g, geo, groundMat);
  rockyWall(g, upperOutline, 5.55, height, 3);
  polygonLayer(g, upperOutline, 5.48, 5.57, mat(0x505b66, 0.04, 0.95));
}
function pineGeometry() {
  const p: number[] = [],
    col: number[] = [];
  function tri(a: P, b: P, c: P, t: T.Color) {
    p.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) col.push(t.r, t.g, t.b);
  }
  for (let l = 0; l < 13; l++) {
    const h = 0.115 + l * 0.067,
      r = (1 - h) * (0.34 + 0.023 * Math.sin(l));
    const count = 8 + Math.round((1 - h) * 5);
    for (let j = 0; j < count; j++) {
      const a = (j / count) * Math.PI * 2 + l * 2.399 + rand() * 0.22,
        len = r * (0.76 + rand() * 0.37),
        co = Math.cos(a),
        si = Math.sin(a);
      const pt = (d: number, w: number, y: number): P => [
        d * co - w * si,
        y,
        d * si + w * co,
      ];
      const green = new T.Color().setHSL(0.435, 0.26, 0.07 + rand() * 0.064);
      const top = green.clone().multiplyScalar(1.38);
      const white = new T.Color(0xb5c5cc).multiplyScalar(0.56 + rand() * 0.34);
      for (const side of [-1, 1]) {
        let prev = pt(0, 0, h + 0.074),
          edge = pt(0.013, 0, h + 0.053);
        for (let k = 1; k <= 6; k++) {
          const t = k / 6,
            mid = pt(len * t, 0, h + 0.068 - 0.111 * t);
          const spread =
            0.31 * Math.sin(Math.PI * (t * 0.87 + 0.11)) * (1 - t * 0.62);
          const needle = pt(
            len * Math.min(1.08, t + 0.18),
            len * spread * side,
            h + 0.047 - 0.138 * t - 0.025 * Math.sin(t * 3),
          );
          tri(prev, edge, needle, green);
          tri(prev, needle, mid, top);
          if (k < 6 && (j + l + k) % 6 !== 0) {
            const snowPt = (v: P, dest: P, f: number): P => [
              v[0] + (dest[0] - v[0]) * f,
              v[1] + (dest[1] - v[1]) * f + 0.006,
              v[2] + (dest[2] - v[2]) * f,
            ];
            tri(
              snowPt(prev, needle, 0.07),
              snowPt(mid, needle, 0.5 + rand() * 0.24),
              snowPt(mid, needle, 0.02),
              white,
            );
          }
          prev = mid;
          edge = pt(
            len * (t - 0.035),
            len * spread * 0.58 * side,
            h + 0.048 - 0.127 * t,
          );
        }
      }
    }
  }
  return geometry(p, col);
}
function forest(g: T.Group) {
  const leafMat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 1,
    envMapIntensity: 0.08,
  });
  const trees: { x: number; z: number; h: number; a: number }[] = [];
  for (let i = 0; i < 244; i++) {
    const x = (rand() - 0.5) * 48,
      z = (rand() - 0.5) * 27;
    if (
      Math.hypot(x + 0.7, z + 1.7) > 16.1 &&
      (z < -6.7 || x > 16.2 || x < -19.4) &&
      !(x < -14 && z < -6 && z > -11) &&
      !(x > 14 && z > 7) &&
      !(Math.abs(x) > 22 && Math.abs(z) > 9)
    ) {
      trees.push({ x, z, h: 1.5 + rand() * 4.4, a: rand() * 6.28 });
    }
  }
  trees.push({ x: 21.2, z: 3, h: 4.1, a: 1 }, { x: -21, z: 7, h: 3.3, a: 2 });
  const pine = new T.InstancedMesh(pineGeometry(), leafMat, trees.length),
    trunks = new T.InstancedMesh(
      new T.CylinderGeometry(0.034, 0.055, 0.56, 5),
      mat(0x574f49, 0.04, 0.98),
      trees.length,
    );
  const o = new T.Object3D();
  trees.forEach(({ x, z, h, a }, i) => {
    o.position.set(x, height(x, z) - 0.08, z);
    o.rotation.y = a;
    o.scale.setScalar(h);
    o.updateMatrix();
    pine.setMatrixAt(i, o.matrix);
    o.position.y += h * 0.26;
    o.updateMatrix();
    trunks.setMatrixAt(i, o.matrix);
  });
  pine.castShadow = pine.receiveShadow = trunks.castShadow = true;
  g.add(pine, trunks);
}
function building(
  g: T.Group,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
) {
  const y = height(x, z);
  box(g, [x, y + 0.15, z], [w + 0.5, 0.55, d + 0.4], M.concrete);
  box(g, [x, y + h / 2 + 0.22, z], [w, h, d], M.olive);
  for (let i = 0; i < Math.round(w * 3); i++) {
    let xx = x - w / 2 + i / 3;
    box(g, [xx, y + h / 2 + 0.2, z + d / 2 + 0.02], [0.045, h, 0.065], M.iron);
  }
  box(g, [x, y + h + 0.26, z], [w + 0.45, 0.19, d + 0.4], M.dark);
  box(g, [x, y + h + 0.39, z], [w + 0.5, 0.14, d + 0.5], M.snow);
  for (let i = 0; i < 3; i++) {
    const xx = x + ((i - 1) * w) / 3.6;
    box(
      g,
      [xx, y + h * 0.6, z + d / 2 + 0.07],
      [w * 0.21, h * 0.43, 0.12],
      M.iron,
    );
    box(
      g,
      [xx, y + h * 0.6, z + d / 2 + 0.14],
      [w * 0.185, h * 0.32, 0.025],
      M.amber,
    );
    box(g, [xx, y + h * 0.6, z + d / 2 + 0.17], [0.065, h * 0.4, 0.04], M.edge);
  }
  for (let i = 0; i < 2; i++) {
    const xx = x + w * (i - 0.5) * 0.4;
    cyl(g, [xx, y + h + 0.66, z], 0.37, 0.36, M.steel);
    cyl(g, [xx, y + h + 0.89, z], 0.49, 0.14, M.concrete);
  }
}
function roadZ(x: number) {
  return 7.69 + 0.83 * Math.sin((x + 8) * 0.13);
}
function roadY(x: number, z: number) {
  return 7.47 + 1.49 * Math.exp(-(x * x + z * z) / 250);
}
function serviceRoad(g: T.Group) {
  const surf: number[] = [],
    uv: number[] = [],
    tracks: number[] = [];
  for (let i = 0; i < 34; i++) {
    const a = -14.2 + i * 0.93,
      b = a + 0.925,
      za = roadZ(a),
      zb = roadZ(b);
    const p0: P = [a, roadY(a, za), za - 1.72],
      p1: P = [a, roadY(a, za), za + 1.72],
      p2: P = [b, roadY(b, zb), zb + 1.72],
      p3: P = [b, roadY(b, zb), zb - 1.72];
    for (const v of [p0, p1, p2, p0, p2, p3]) {
      surf.push(...v);
      uv.push(v[0] * 0.37, v[2] * 0.37);
    }
    for (const side of [-1, 1]) {
      const zz = side * 1.7;
      rod(
        g,
        [a, p0[1] - 0.08, za + zz],
        [b, p2[1] - 0.08, zb + zz],
        0.17,
        M.concrete,
        5,
      );
      const tx = side * 0.69;
      tracks.push(a, p0[1] + 0.017, za + tx, b, p2[1] + 0.017, zb + tx);
      if (!(i % 3))
        rod(
          g,
          [a, p0[1] + 0.022, za + zz * 0.92],
          [b, p2[1] + 0.022, zb + zz * 0.92],
          0.037,
          M.cream,
          5,
        );
    }
  }
  const road = mat(0x89969d, 0.04, 0.98);
  road.map = snowTex;
  mesh(g, geometry(surf, undefined, uv), road);
  lineSegments(g, tracks, 0x535e67, 0.65);
}
function jeep(g: T.Group) {
  const j = group(g);
  j.position.set(10.7, roadY(10.7, roadZ(10.7)) + 0.018, roadZ(10.7));
  j.rotation.y = -0.52;
  const olive = mat(0x67705a, 0.44, 0.67);
  box(j, [0, 0.73, 0], [1.95, 0.58, 3.8], olive);
  box(j, [0, 1.07, 1.18], [1.84, 0.4, 1.26], olive);
  box(j, [0, 1.33, -0.7], [1.83, 0.91, 1.93], M.olive);
  box(j, [0, 1.84, -0.69], [1.95, 0.14, 2.04], M.olive);
  const wind = mat(0x345161, 0.6, 0.22);
  const w = box(j, [0, 1.49, 0.35], [1.68, 0.63, 0.08], wind);
  w.rotation.x = -0.15;
  box(j, [0, 1.47, 0.41], [0.055, 0.61, 0.05], olive);
  for (const k of [-1, 1]) {
    for (const z of [-0.95, -0.22])
      box(j, [k * 0.927, 1.5, z], [0.04, 0.43, 0.59], wind);
    for (const z of [-1.15, 1.13]) {
      const wheel = cyl(j, [k * 0.97, 0.48, z], 0.47, 0.28, M.black, 24);
      wheel.rotation.z = Math.PI / 2;
      const hub = cyl(j, [k * 1.12, 0.48, z], 0.23, 0.04, olive, 12);
      hub.rotation.z = Math.PI / 2;
      box(j, [k * 0.89, 0.94, z], [0.42, 0.12, 1.18], olive);
    }
    ball(j, [k * 0.71, 1.06, 1.93], [0.16, 0.16, 0.06], M.bulb);
    glow(j, [k * 0.71, 1.06, 1.99], 0.92, 0xffbe70, 0.6);
    rod(j, [k * 0.94, 1.19, 0.3], [k * 1.15, 1.49, 0.24], 0.035, olive);
    box(j, [k * 1.15, 1.5, 0.23], [0.16, 0.13, 0.07], M.dark);
  }
  box(j, [0, 0.56, 1.99], [2.12, 0.14, 0.19], M.iron);
  for (let k = -3; k <= 3; k++)
    box(j, [k * 0.135, 0.98, 1.928], [0.064, 0.33, 0.04], M.black);
  const wheel = cyl(j, [0.27, 1.09, -2.01], 0.48, 0.24, M.black, 24);
  wheel.rotation.x = Math.PI / 2;
  plaque(
    j,
    [0.02, 0.71, 2.1],
    0.56,
    0.18,
    '军 · 7012',
    '',
    '#242526',
    '#d9d8c7',
  );
}
function tower(g: T.Group) {
  const x = -17.6,
    z = -6.7,
    y = height(x, z),
    h = 9.4;
  const legs = (i: number, j: number, f: number): P => [
    x + i * (1.19 - 0.78 * f),
    y + h * f,
    z + j * (1.19 - 0.78 * f),
  ];
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      rod(g, legs(i, j, 0), legs(i, j, 1), 0.095, M.red);
      box(g, legs(i, j, 0), [0.65, 0.44, 0.65], M.concrete);
      for (let k = 0; k < 5; k++) {
        let a = k / 5,
          b = (k + 1) / 5;
        rod(g, legs(i, j, a), legs(-i, j, b), 0.049, k === 3 ? M.cream : M.red);
        rod(g, legs(i, j, a), legs(i, -j, b), 0.049, k === 3 ? M.cream : M.red);
        rod(g, legs(i, j, a), legs(-i, j, a), 0.07, M.steel);
      }
    }
  box(g, [x, y + h, z], [1.56, 0.19, 1.56], M.edge);
  cyl(g, [x, y + h + 1.35, z], 0.063, 2.7, M.cream);
  for (let k = 0; k < 4; k++) {
    rod(
      g,
      [x - 0.74, y + h + 0.91 + k * 0.36, z],
      [x + 0.74, y + h + 0.91 + k * 0.36, z],
      0.04,
      M.edge,
    );
  }
  beacon(g, [x, y + h + 2.74, z]);
}
export function makeTerrain() {
  const summit = group(),
    lower = group();
  for (const [scale, b, t, m] of [
    [1.025, -1.7, -1.28, M.black],
    [1.041, -1.31, -1.13, M.brass],
    [1.045, -1.16, -0.27, M.dark],
    [1.025, -0.3, -0.14, M.edge],
    [1, -0.14, 0.15, M.concrete],
  ] as [number, number, number, T.Material][]) {
    polygonLayer(
      lower,
      outline.map(([x, z]) => [x * scale, z * scale]),
      b,
      t,
      m,
    );
  }
  rockyWall(
    lower,
    [
      [-22, -16],
      [17, -16],
      [24.8, -12.4],
      [26, 0.4],
      [24, 10.2],
      [19, 14.5],
      [18.9, 13.4],
      [18.9, 4.5],
      [-18.9, 4.5],
      [-18.9, 13.4],
      [-19.3, 14.5],
      [-25, 10.2],
      [-26, -8.5],
    ],
    0.12,
    () => 5.58,
    8,
  );
  surface(summit);
  forest(summit);
  const rearCap = [
    [-22, -16],
    [17, -16],
    [24.8, -12.4],
    [26, 0.4],
    [24, 10.2],
    [19, 14.5],
    [18.9, 13.4],
    [18.9, 4.5],
    [-18.9, 4.5],
    [-18.9, 13.4],
    [-19.3, 14.5],
    [-25, 10.2],
    [-26, -8.5],
  ];
  const bedrock = mat(0x65707b, 0.08, 0.96);
  const cutFace = canvasTexture(512, 512, (c) => {
    const r = () => rand();
    c.fillStyle = '#9ca1a4';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6900; i++) {
      const x = r() * 512,
        y = r() * 512;
      c.strokeStyle = i % 2 ? 'rgba(40,44,48,.17)' : 'rgba(237,233,225,.22)';
      c.lineWidth = 0.6 + r() * 1.7;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + r() * 14, y + r() * 7);
      c.stroke();
    }
    for (let i = 0; i < 44; i++) {
      let x = r() * 512,
        y = r() * 512;
      c.strokeStyle = 'rgba(33,37,41,.4)';
      c.lineWidth = 0.48 + r() * 1.5;
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 0; j < 14; j++) {
        x += r() * 13 - 3;
        y += r() * 9;
        c.lineTo(x, y);
      }
      c.stroke();
    }
  });
  cutFace.wrapS = cutFace.wrapT = T.RepeatWrapping;
  cutFace.repeat.set(0.073, 0.073);
  bedrock.map = cutFace;
  bedrock.bumpMap = cutFace;
  bedrock.bumpScale = 0.16;
  polygonLayer(lower, rearCap, 5.49, 5.57, bedrock);
  // The excavated foundation is revealed between the separated strata.
  box(lower, [-0.7, 5.71, -1.7], [9.1, 0.29, 8.2], M.concrete);
  cyl(lower, [-0.7, 5.94, -1.7], 3.7, 0.29, M.iron, 52);
  ring(lower, [-0.7, 6.11, -1.7], 3.18, 0.073, M.brass, 72);
  for (let i = 0; i < 14; i++) {
    const a = (6.283 * i) / 14;
    const x = -0.7 + 3.32 * Math.cos(a),
      z = -1.7 + 3.32 * Math.sin(a);
    cyl(lower, [x, 6.24, z], 0.13, 0.46, M.edge, 10);
  }
  for (let k = 0; k < 3; k++) {
    const z = 1.54 + k * 0.57;
    box(lower, [10.51, 5.99, z], [12.19, 0.47, 0.44], M.copper);
    for (let i = 0; i < 10; i++)
      box(lower, [4.65 + i * 1.26, 5.99, z], [0.105, 0.59, 0.55], M.brass);
    box(lower, [16.56, 6.01, z + 2.44], [0.44, 0.47, 5.35], M.copper);
  }
  for (const x of [-15.2, 12.7]) {
    box(lower, [x, 5.72, -6.1], [5.55, 0.27, 3.83], M.steel);
    box(lower, [x, 5.9, -6.1], [5.21, 0.12, 3.42], M.black);
    for (let i = 0; i < 14; i++)
      box(lower, [x - 2.46 + i * 0.38, 6.01, -6.1], [0.13, 0.15, 3.28], M.edge);
    for (const sign of [-1, 1])
      box(lower, [x, 6.03, -6.1 + sign * 1.76], [5.47, 0.14, 0.09], M.brass);
  }
  for (const z of [-10.4, -9.96])
    rod(lower, [-16, 5.84, z], [17.6, 5.84, z], 0.12, M.steel, 10);
  const stone = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.97,
    metalness: 0.04,
  });
  const variants: T.BufferGeometry[] = [];
  for (let k = 0; k < 12; k++) {
    const b = new T.IcosahedronGeometry(1, 1),
      v = b.attributes.position,
      cs = [];
    for (let i = 0; i < v.count; i++) {
      const x = v.getX(i),
        y = v.getY(i),
        z = v.getZ(i);
      const f =
        0.83 + 0.18 * Math.sin(3.24 * x + 5.5 * z + k) * Math.cos(4.4 * y - k);
      v.setXYZ(i, x * f + 0.16 * y, y * f, z * f);
      const c = new T.Color(
        y > 0.18 + 0.21 * Math.sin(x * 4 + k)
          ? 0xd2dae1
          : y > -0.12
            ? 0x8b969e
            : 0x58636d,
      );
      c.multiplyScalar(0.85 + 0.12 * Math.sin(z * 6.5 + k));
      cs.push(c.r, c.g, c.b);
    }
    b.setAttribute('color', new T.Float32BufferAttribute(cs, 3));
    b.computeVertexNormals();
    variants.push(b);
  }
  for (let i = 0; i < 177; i++) {
    const x = (rand() - 0.5) * 47.5,
      z = (rand() - 0.5) * 26;
    if ((Math.abs(x) < 15 && z > -7) || (Math.abs(x) > 21 && Math.abs(z) > 10))
      continue;
    const sz = 0.18 + rand() * 1.34,
      yy = height(x, z);
    const r = mesh(summit, variants[i % 12], stone, [x, yy - 0.11, z]);
    r.scale.set(
      sz * (1.03 + 0.41 * rand()),
      sz * (0.35 + 0.47 * rand()),
      sz * (0.65 + 0.24 * rand()),
    );
    r.rotation.y = rand() * 6.28;
  }
  building(summit, -10.7, 3.7, 5.9, 3, 2.2);
  building(summit, 10.9, -3.3, 4.8, 3.1, 2.5);
  tower(summit);
  jeep(summit);
  serviceRoad(summit);
  // A cable gantry links the service house and the antenna drive.
  for (const z of [2.72, 3.33]) {
    rod(summit, [-7.9, 9.13, z], [-4.4, 9.13, z], 0.18, M.steel, 12);
    for (let q = 0; q < 5; q++)
      cyl(summit, [-7.8 + q * 0.8, 8.65, z], 0.078, 0.91, M.iron, 8);
  }
  for (let q = 0; q < 5; q++) {
    const xx = -7.72 + q * 0.7;
    box(summit, [xx, 8.91, 6.05], [0.48, 0.69, 0.89], M.olive);
    box(summit, [xx, 9.29, 6.05], [0.56, 0.09, 0.95], M.snow);
  }
  for (const hx of [-10.7, 10.9]) {
    const hz = hx < 0 ? 3.7 : -3.3,
      baseY = height(hx, hz),
      hh = hx < 0 ? 2.2 : 2.5;
    for (let q = 0; q < 9; q++)
      box(
        summit,
        [hx + (q - 4) * 0.55, baseY + hh + 0.457, hz],
        [0.04, 0.037, 3.28],
        M.concrete,
      );
    for (let q = 0; q < 3; q++)
      box(
        summit,
        [hx + 1.22, baseY + 0.63 + q * 0.45, hz + 1.69],
        [0.55, 0.19, 0.074],
        M.steel,
      );
  }
  for (const [px, pz] of [
    [-6.9, 7.2],
    [6.1, 6.6],
    [15.1, 5.4],
  ]) {
    const yy = height(px, pz);
    cyl(summit, [px, yy + 0.56, pz], 0.13, 1.04, M.olive, 10);
    cyl(summit, [px, yy + 1.13, pz], 0.14, 0.15, M.amber, 10);
    cyl(summit, [px, yy + 1.24, pz], 0.18, 0.09, M.iron, 10);
    glow(summit, [px, yy + 1.14, pz], 1.2, 0xffb270, 0.44);
  }
  const platform = group(summit);
  platform.position.set(-4.4, 8.56, 2.62);
  for (let q = 0; q < 7; q++)
    box(platform, [-q * 0.4, -q * 0.12, 0.36], [0.48, 0.19, 1.72], M.edge);
  for (const z of [-0.5, 1.22]) {
    rod(platform, [-2.43, 0.54, z], [0.23, 1.33, z], 0.054, M.brass);
    for (let i = 0; i < 3; i++)
      rod(
        platform,
        [-i * 1.18, -i * 0.36, z],
        [-i * 1.18, 1.22 - i * 0.36, z],
        0.055,
        M.iron,
      );
  }
  for (const [xx, zz] of [
    [-7.1, -1],
    [-18.4, 1.2],
    [-22.6, -10.5],
  ]) {
    rod(
      summit,
      [-17.6, height(-17.6, -6.7) + 7.78, -6.7],
      [xx, height(xx, zz) + 0.17, zz],
      0.024,
      M.steel,
      4,
    );
  }
  const border: P[] = [];
  for (let i = 0; i < 20; i++) {
    const x = -21 + i * 2.21,
      z = 11.5 + 0.65 * Math.sin(i * 0.18),
      y = height(x, z);
    const a: P = [x, y + 1.52, z];
    border.push(a);
    rod(summit, [x, y - 0.14, z], a, 0.059, M.iron);
    rod(summit, a, [x, y + 1.78, z + 0.2], 0.047, M.iron);
  }
  const wires: number[] = [];
  for (let i = 1; i < border.length; i++) {
    if (i === 14 || i === 15) continue;
    for (let j = 0; j < 3; j++) {
      let a = vec(border[i - 1]),
        b = vec(border[i]);
      a.y -= j * 0.41;
      b.y -= j * 0.41;
      wires.push(...a.toArray(), ...b.toArray());
      if (!j)
        for (let k = 0; k < 4; k++) {
          const c = a.clone().lerp(b, k / 4);
          wires.push(c.x - 0.11, c.y - 0.09, c.z, c.x + 0.14, c.y + 0.16, c.z);
        }
    }
  }
  lineSegments(summit, wires, 0x697881, 0.9);
  plaque(
    summit,
    [-10.7, height(-10.7, 3.7) + 1.95, 5.29],
    4.94,
    0.63,
    '探索宇宙奥秘',
    '',
    '#883b2f',
    '#fff0c6',
  );
  for (const x of [-11.8, 10.4]) {
    const y = height(x, 10.3);
    cyl(summit, [x, y + 1.3, 10.3], 0.075, 2.65, M.iron, 8);
    box(summit, [x, y + 2.72, 10.4], [0.52, 0.14, 0.5], M.iron);
    ball(summit, [x, y + 2.52, 10.4], [0.15, 0.19, 0.15], M.bulb);
    glow(summit, [x, y + 2.51, 10.4], 1.15, 0xffab67);
  }
  plaque(
    lower,
    [-4.2, -0.71, 15.18],
    10.2,
    0.69,
    '红 岸 基 地    ·    雷 达 峰',
    'RED COAST BASE   /   SECTION 01',
    '#28343c',
    '#d3b784',
  );
  compact(summit);
  compact(lower);
  return { summit, lower };
}
