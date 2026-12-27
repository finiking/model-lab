import * as T from "three";
import {
  Part,
  Surface,
  V,
  TAU,
  rng,
  pick,
  mat,
  plain,
  wood,
  brass,
  gold,
  rockFaces,
  retainingStone,
  rockmat,
  tex,
  batter,
  deep,
  flame,
} from "./maker";
const skin = mat("#b79771"),
  robe = mat("#902f2a");
export const foundation = new Part("01 · Marpo Ri / exhibition mount");
export const terraces = new Part("02 · White Palace and pilgrimage stairs");
export const core = new Part("03 · Red Palace and Golden Stupa Hall");
export const crown = new Part("04 · Seven gilded roofs");
export let landscapeAssemblies = 0;
const upperGround = mat("#b09c7e", {
  map: tex(512, 512, (c) => {
    c.fillStyle = "#c9bda8";
    c.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 28000; j++) {
      c.fillStyle = pick(["#503d301b", "#8b775d24", "#fff5ce2e"]);
      c.fillRect(rng() * 512, rng() * 512, 1 + rng() * 3, 0.6 + rng() * 1.2);
    }
  }),
});
export function setSnowCover(amount: number) {
  upperGround.color.set("#b09c7e").lerp(new T.Color("#d9e4df"), amount);
  rockFaces.color.set(0xffffff).lerp(new T.Color("#c6d2d3"), amount * 0.45);
}
function chamfer(
  p: Part,
  w: number,
  d: number,
  h: number,
  y: number,
  c: number,
  m: T.Material,
) {
  const sh = new T.Shape();
  const a = w / 2,
    b = d / 2;
  const v = [
    [-a + c, -b],
    [a - c, -b],
    [a, -b + c],
    [a, b - c],
    [a - c, b],
    [-a + c, b],
    [-a, b - c],
    [-a, -b + c],
  ];
  v.forEach(([x, z], i) => (i ? sh.lineTo(x, z) : sh.moveTo(x, z)));
  sh.closePath();
  const g = new T.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  p.geo(g, m);
}
const engrave = mat("#fff", {
  map: tex(1024, 128, (c) => {
    c.fillStyle = "#36332e";
    c.fillRect(0, 0, 1024, 128);
    c.strokeStyle = "#bb945c";
    c.lineWidth = 2;
    c.strokeRect(9, 7, 1006, 114);
    c.fillStyle = "#e9c895";
    c.textAlign = "center";
    c.font = "36px Georgia";
    c.fillText("P O T A L A   P A L A C E", 512, 60);
    c.font = "21px serif";
    c.fillText("布  达  拉  宫     /     1 : 2 5 0", 512, 99);
  }),
});
function plinth() {
  landscapeAssemblies++;
  const p = foundation;
  chamfer(p, 35.3, 19.1, 0.19, -0.99, 0.85, deep);
  chamfer(p, 35.6, 19.4, 0.09, -0.8, 0.9, brass);
  chamfer(p, 35.48, 19.28, 0.53, -0.71, 0.87, wood);
  chamfer(p, 35.64, 19.44, 0.065, -0.18, 0.89, brass);
  chamfer(p, 35.52, 19.32, 0.16, -0.115, 0.88, wood);
  chamfer(p, 35.14, 18.96, 0.065, 0.045, 0.8, upperGround);
  p.box(0, -0.432, 9.653, 7.8, 0.54, 0.07, brass);
  p.box(0, -0.432, 9.697, 7.62, 0.46, 0.022, engrave);
  for (const side of [-1, 1])
    for (let x = 4.2; x < 16.7; x += 0.33) {
      p.box(
        x * side,
        -0.33,
        9.654,
        0.018,
        x % 1 < 0.32 ? 0.14 : 0.065,
        0.012,
        brass,
      );
    }
}
export function groundHeight(x: number, z: number) {
  let r = Math.sqrt((x / 15.65) ** 2 + ((z + 0.9) / 8.7) ** 2);
  let t = Math.atan2((z + 0.9) / 8.7, x / 15.65);
  r /= 1 + 0.035 * Math.sin(t * 5 + 0.6) + 0.024 * Math.cos(t * 9);
  return 0.15 + 7.0 * Math.max(0, 1 - r ** 2.12) ** 1.35;
}
function mountain() {
  landscapeAssemblies++;
  const p = foundation,
    s = new Surface();
  const N = 177,
    K = 49;
  const rings: T.Vector3[][] = [];
  const color = new T.Color();
  for (let j = 0; j <= K; j++) {
    const row: T.Vector3[] = [];
    for (let k = 0; k < N; k++) {
      const a = (TAU * (k + (j % 2) * 0.27)) / N,
        r =
          (0.006 + j / K) *
          (0.997 + 0.032 * Math.sin(5 * a + 0.6) + 0.023 * Math.cos(a * 9)),
        x = Math.cos(a) * r * 15.7,
        z = -0.9 + Math.sin(a) * r * 8.7;
      const veins =
        0.38 * Math.sin(a * 18 + 2.5 * r) +
        0.21 * Math.sin(a * 41 - 6 * r) +
        0.13 * Math.sin(a * 56 + 4 * r) +
        0.17 * Math.sin(18 * r + 4 * a);
      const base = groundHeight(x, z),
        bedding =
          base * 0.92 + x * 0.049 + z * 0.042 + 0.12 * Math.sin(x * 0.61);
      const ledge =
        (1 / (1 + Math.exp(-14 * ((bedding % 1) - 0.45))) - (bedding % 1)) *
        0.37;
      const y = Math.max(
        0.13,
        base +
          Math.sin((Math.PI * j) / K) ** 0.66 *
            (veins * 0.63 + ledge + (rng() - 0.5) * 0.055),
      );
      row.push(V(x + (rng() - 0.5) * 0.1, y, z + (rng() - 0.5) * 0.1));
    }
    rings.push(row);
  }
  const tone = (a: T.Vector3, b: T.Vector3, c: T.Vector3) => {
    const avg = (a.y + b.y + c.y) / 3;
    const vein = Math.sin(
      avg * 9 + (a.x * 0.33 + a.z * 0.47) + 0.7 * Math.sin(a.x * 0.6),
    );
    color.set(pick(["#877c70", "#887d70", "#928272", "#83746c", "#908073"]));
    color.offsetHSL(
      (rng() - 0.5) * 0.014,
      0,
      vein * 0.031 + (rng() - 0.5) * 0.013,
    );
    return color;
  };
  for (let j = 0; j < K; j++)
    for (let i = 0; i < N; i++) {
      let k = (i + 1) % N,
        a = rings[j][i],
        b = rings[j + 1][i],
        c = rings[j + 1][k],
        d = rings[j][k];
      s.tri(a, d, b, tone(a, d, b));
      s.tri(b, d, c, tone(b, d, c));
    }
  const surface = s.geometry(),
    verts = surface.getAttribute("position"),
    norm = surface.getAttribute("normal");
  // Weld the lighting across coincident vertices while retaining small breaks at bedding planes.
  const sums = new Map<string, T.Vector3>();
  const keys: string[] = [];
  for (let i = 0; i < verts.count; i++) {
    const key =
      verts.getX(i).toFixed(3) +
      "/" +
      verts.getY(i).toFixed(3) +
      "/" +
      verts.getZ(i).toFixed(3);
    keys.push(key);
    if (!sums.has(key)) sums.set(key, V(0, 0, 0));
    sums.get(key)!.add(V(norm.getX(i), norm.getY(i), norm.getZ(i)));
  }
  for (const n of sums.values()) n.normalize();
  for (let i = 0; i < verts.count; i++) {
    const n = V(norm.getX(i), norm.getY(i), norm.getZ(i))
      .lerp(sums.get(keys[i])!, 0.82)
      .normalize();
    norm.setXYZ(i, n.x, n.y, n.z);
  }
  p.geo(surface, rockFaces);
  // Angular granite outcrops follow the bedding, with smaller talus at the foot.
  for (let i = 0; i < 1170; i++) {
    let a = rng() * TAU,
      r = 0.48 + 0.57 * rng(),
      x = Math.cos(a) * r * 15.6,
      z = -0.9 + Math.sin(a) * r * 8.5;
    if (z < -9) continue;
    let size = (0.04 + 0.48 * rng() ** 2) * (r > 1 ? 0.49 : 1);
    p.put(
      "rock",
      x,
      groundHeight(x, z) - size * 0.18,
      z,
      size * (1.35 + rng()),
      size * (0.35 + rng() * 0.45),
      size * (0.65 + rng() * 0.62),
      rockmat,
      pick(["#9a887a", "#b6a18a", "#796d65", "#b39c81", "#8c8171"]),
      rng() * 0.7,
      rng() * 3,
      0.12 + rng() * 0.6,
    );
  }
}
const leafMat = mat(0xffffff, {
  side: T.DoubleSide,
  alphaTest: 0.35,
  map: tex(64, 96, (c) => {
    c.clearRect(0, 0, 64, 96);
    c.fillStyle = "#fff";
    c.beginPath();
    c.moveTo(32, 94);
    c.quadraticCurveTo(1, 49, 29, 3);
    c.quadraticCurveTo(57, 46, 32, 94);
    c.fill();
  }),
});
function willow(x: number, z: number, size: number) {
  landscapeAssemblies++;
  const p = foundation;
  const y = groundHeight(x, z) - 0.08;
  const trunk = "#554537";
  p.beam(
    V(x, y, z),
    V(x + 0.05, y + size * 0.96, z),
    0.047 * size,
    plain,
    trunk,
  );
  for (let i = 0; i < 10; i++) {
    let a = rng() * TAU,
      dist = (0.23 + rng() * 0.3) * size,
      by = y + (0.45 + rng() * 0.6) * size;
    let bx = x + Math.cos(a) * dist,
      bz = z + Math.sin(a) * dist;
    p.beam(
      V(x, y + (0.32 + rng() * 0.25) * size, z),
      V(bx, by, bz),
      0.018 * size,
      plain,
      trunk,
    );
    for (let k = 0; k < 4; k++) {
      let sx = bx + (rng() - 0.5) * size * 0.42,
        sz = bz + (rng() - 0.5) * size * 0.42,
        sy = by + 0.19 * size;
      p.beam(V(bx, by, bz), V(sx, sy, sz), 0.009 * size, plain, trunk);
      for (let j = 0; j < 9; j++) {
        let e = j / 9;
        p.put(
          "leaf",
          sx + 0.055 * Math.sin(e * 3 + a) * size,
          sy - e * 0.32 * size,
          sz + (rng() - 0.5) * 0.1 * size,
          (0.09 + rng() * 0.09) * size,
          0.18 * size,
          1,
          leafMat,
          pick(["#af8d35", "#b89938", "#d4a040", "#cbb05a", "#998948"]),
          rng() * 0.5,
          rng() * TAU,
          rng() * 0.7 - 0.35,
        );
      }
    }
  }
}
export function pilgrim(p: Part, x: number, y: number, z: number, size = 0.29) {
  p.put(
    "cone",
    x,
    y + size * 0.34,
    z,
    size * 0.23,
    size * 0.65,
    size * 0.2,
    robe,
    pick(["#a95b52", "#ffffff", "#d8956a"]),
  );
  p.put(
    "orb",
    x,
    y + size * 0.65,
    z,
    size * 0.14,
    size * 0.22,
    size * 0.14,
    robe,
  );
  p.put(
    "orb",
    x,
    y + size * 0.9,
    z,
    size * 0.123,
    size * 0.14,
    size * 0.12,
    skin,
  );
}
export function chorten(p: Part, x: number, y: number, z: number, s: number) {
  landscapeAssemblies++;
  for (let i = 0; i < 4; i++) {
    p.box(
      x,
      y + s * (0.055 + i * 0.12),
      z,
      s * (1 - i * 0.12),
      s * 0.12,
      s * (1 - i * 0.12),
      plain,
      "#d7ceb6",
    );
  }
  p.put(
    "orb",
    x,
    y + s * 0.71,
    z,
    s * 0.37,
    s * 0.37,
    s * 0.37,
    plain,
    "#e4dcc7",
  );
  p.box(x, y + s * 0.96, z, s * 0.45, s * 0.1, s * 0.45, gold);
  p.put("cone", x, y + s * 1.21, z, s * 0.18, s * 0.45, s * 0.18, gold);
  p.put("orb", x, y + s * 1.48, z, s * 0.045, s * 0.075, s * 0.045, gold);
}
function village() {
  const p = foundation;
  for (const [x, z, w, d, h] of [
    [-14.6, 3.1, 1.8, 1.25, 0.76],
    [-15.1, 4.7, 1.5, 0.9, 0.65],
    [-13.5, 5.6, 2.25, 1.0, 0.88],
    [-12.4, 7.35, 1.6, 0.8, 0.52],
    [10.8, 6.8, 2.1, 1.3, 0.65],
    [13.2, 5.9, 1.7, 1.3, 0.89],
    [14.8, 4.65, 1.65, 1.15, 0.78],
    [13.5, 7.45, 2.1, 0.95, 0.69],
    [10.2, 8.1, 1.65, 0.85, 0.59],
    [-15.9, 1.5, 1.3, 0.95, 1],
    [15.8, 1.9, 1.2, 1, 0.9],
  ]) {
    landscapeAssemblies++;
    let y = groundHeight(x, z);
    batter(p, x, y - 0.17, z, w, h + 0.17, d, 0.065, "#d5cbb5");
    p.box(x, y + h, z, w, 0.1, d, deep);
    p.box(x, y + h + 0.065, z, w * 0.99, 0.04, d * 0.99, plain, "#c7bba1");
    for (let i = -1; i <= 1; i++)
      p.box(
        x + i * w * 0.27,
        y + h * 0.55,
        z + d * 0.5 - 0.018,
        0.16,
        0.23,
        0.07,
        deep,
      );
    p.box(x, y + h * 0.98, z + d * 0.34, 0.34, 0.27, 0.25, plain, "#b7a58c");
  }
  for (const [x, z, s] of [
    [-15, 7.25, 1.05],
    [-14, 7.35, 0.7],
    [15.7, 6.8, 1.23],
    [15.15, 7.7, 0.72],
    [-15.6, -4.4, 0.95],
    [9.3, 7.45, 0.7],
  ])
    chorten(p, x, groundHeight(x, z), z, s);
  for (let k = 0; k < 46; k++) {
    let x = (rng() < 0.5 ? -1 : 1) * (10 + rng() * 6),
      z = (rng() - 0.28) * 10;
    if (z > 8.6 || Math.abs(x) > 15.7) continue;
    willow(x, z, 0.55 + rng() * 0.9);
  }
  for (let i = 0; i < 48; i++) {
    const x = (rng() - 0.5) * 29,
      z = 8.1 + rng() * 0.6;
    pilgrim(p, x, groundHeight(x, z), z, 0.18 + rng() * 0.06);
  }
}
export function createGround() {
  plinth();
  mountain();
  village();
}
export function stairPath() {
  const p = terraces;
  const nodes = [
    [-9.4, 0.28, 8.45],
    [-2.3, 1.45, 7.78],
    [-7.6, 2.69, 6.72],
    [0.8, 4.06, 5.94],
    [-4.55, 5.38, 5.03],
    [1.1, 6.62, 3.83],
  ];
  for (let k = 0; k < nodes.length - 1; k++) {
    landscapeAssemblies++;
    const a = V(...(nodes[k] as [number, number, number])),
      b = V(...(nodes[k + 1] as [number, number, number]));
    const delta = b.clone().sub(a),
      len = Math.hypot(delta.x, delta.z),
      yaw = -Math.atan2(delta.z, delta.x),
      n = Math.ceil(len / 0.148),
      wide = 0.76;
    for (let i = 0; i < n; i++) {
      const pt = a.clone().lerp(b, (i + 0.5) / n);
      p.put(
        "box",
        pt.x,
        pt.y - 0.085,
        pt.z,
        len / n + 0.011,
        0.17,
        wide,
        plain,
        pick(["#b9aa93", "#a29481", "#c9b9a1", "#aa9b88"]),
        0,
        yaw,
      );
      for (const side of [-1, 1]) {
        const dx = Math.sin(yaw) * side * wide * 0.53,
          dz = Math.cos(yaw) * side * wide * 0.53;
        const tall = side === 1 ? 0.62 : 0.43;
        p.put(
          "box",
          pt.x + dx,
          pt.y + 0.18 - tall / 2,
          pt.z + dz,
          len / n + 0.016,
          tall,
          0.12,
          plain,
          "#d5cab3",
          0,
          yaw,
        );
        p.put(
          "box",
          pt.x + dx,
          pt.y + 0.2,
          pt.z + dz,
          len / n + 0.014,
          0.05,
          0.145,
          plain,
          "#ad9f8c",
          0,
          yaw,
        );
      }
      const footing = Math.min(
        2.5,
        Math.max(0.18, pt.y - groundHeight(pt.x, pt.z) + 0.18),
      );
      p.put(
        "box",
        pt.x,
        pt.y - 0.144 - footing / 2,
        pt.z,
        len / n + 0.014,
        footing,
        wide * 0.93,
        retainingStone,
        "#e0d9ca",
        0,
        yaw,
      );
      if (i % 10 === 2) pilgrim(p, pt.x, pt.y + 0.013, pt.z, 0.22);
    }
    p.box(a.x, a.y - 0.06, a.z, 1.02, 0.14, 1.12, plain, "#c5b8a3");
    if (k === 2 || k === 4) {
      batter(p, a.x, a.y - 0.5, a.z, 1.02, 0.85, 1, 0.06, "#d0c4ad");
      p.box(a.x, a.y + 0.36, a.z, 1.1, 0.12, 1.05, deep);
      p.box(a.x, a.y + 0.4, a.z, 1.07, 0.06, 1, brass);
    }
    for (let i = 1; i < n; i += 7) {
      let pt = a.clone().lerp(b, i / n);
      p.put(
        "orb",
        pt.x,
        pt.y + 0.21,
        pt.z + wide * 0.58,
        0.042,
        0.056,
        0.042,
        flame,
      );
    }
  }
}
// Foundation landscaping: retaining walls, low terraces and the attached Shol lanes.
export function landscapeDetails() {
  const p = foundation;
  function enclosure(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    h: number,
  ) {
    landscapeAssemblies++;
    const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 0.45)),
      angle = -Math.atan2(z2 - z1, x2 - x1),
      len = Math.hypot(x2 - x1, z2 - z1) / n;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n,
        x = x1 + (x2 - x1) * u,
        z = z1 + (z2 - z1) * u,
        y = groundHeight(x, z);
      p.put(
        "box",
        x,
        y + h / 2 - 0.03,
        z,
        len + 0.012,
        h,
        0.15,
        plain,
        "#c6b99e",
        0,
        angle,
      );
      p.put(
        "box",
        x,
        y + h - 0.015,
        z,
        len + 0.025,
        0.07,
        0.19,
        plain,
        "#867564",
        0,
        angle,
      );
      if (i % 6 === 0)
        p.put(
          "box",
          x,
          y + h * 0.6,
          z,
          0.23,
          h * 1.21,
          0.23,
          plain,
          "#d4c4ac",
          0,
          angle,
        );
    }
  }
  enclosure(-16.5, 3.3, -16.5, 7.93, 0.34);
  enclosure(-16.5, 7.93, -13.05, 7.93, 0.34);
  enclosure(9.12, 8.75, 11.68, 8.75, 0.38);
  enclosure(12.5, 8.75, 16.25, 8.75, 0.38);
  enclosure(16.25, 8.75, 16.25, 4.14, 0.38);
  for (const [x, z] of [
    [11.75, 8.75],
    [12.42, 8.75],
    [-12.93, 7.93],
  ]) {
    const y = groundHeight(x, z);
    p.box(x, y + 0.3, z, 0.21, 0.6, 0.25, plain, "#cabda3");
    p.box(x, y + 0.6, z, 0.28, 0.07, 0.3, deep);
  }
  p.box(12.08, 0.78, 8.75, 0.97, 0.12, 0.41, deep);
  // Fine tufts and gravel soften the transition from cliff to model table.
  for (let i = 0; i < 2800; i++) {
    let x = (rng() - 0.5) * 33.3,
      z = (rng() - 0.5) * 17.2,
      y = groundHeight(x, z);
    if (y > 5.2 || (Math.abs(x) > 16.4 && Math.abs(z) > 8.0)) continue;
    const low = 0.4 + 0.6 * Math.sin(x * 1.8 + Math.sin(z * 2.1) + z * 0.61);
    if (low < 0.34) continue;
    const size = 0.026 + rng() * 0.065;
    if (i % 4 === 0)
      p.put(
        "rock",
        x,
        y + 0.012,
        z,
        size * 2.5,
        size * 0.52,
        size * 1.15,
        rockmat,
        pick(["#95826b", "#9d8c77", "#b3a18a"]),
        0.2,
        rng() * 3,
        0.22,
      );
    else
      p.put(
        "cone",
        x,
        y + size * 0.52,
        z,
        size * 0.44,
        size * 1.3,
        size * 0.52,
        plain,
        pick(["#a48952", "#8d8148", "#b3975e", "#8e804f"]),
      );
  }
}
