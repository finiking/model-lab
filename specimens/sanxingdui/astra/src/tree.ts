import * as T from "three";
import {
  group,
  ell,
  tube,
  lathe,
  torus,
  cyl,
  relief,
  link,
  bake,
  TAU,
  Point,
} from "./form";
import { bronze, edge, inset, jade, brass } from "./materials";
export type Part = { obj: T.Group; rest: T.Vector3; offset: T.Vector3 };
export const parts: Part[] = [],
  wings: { obj: T.Group; sign: number }[] = [],
  birdPivots: T.Group[] = [];
export function moves(o: T.Group, offset: Point) {
  parts.push({
    obj: o,
    rest: o.position.clone(),
    offset: new T.Vector3(...offset),
  });
  return o;
}
function petal(g: T.Group, a: number, l: number, w: number, down = false) {
  const base = group(g);
  base.rotation.y = a;
  const sign = down ? -1 : 1;
  const petalGeo = new T.BufferGeometry();
  petalGeo.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [
        0.03,
        0,
        0,
        0.13,
        sign * l * 0.39,
        -w,
        0.245,
        sign * l * 0.52,
        0,
        0.13,
        sign * l * 0.39,
        w,
        0.194,
        sign * l * 0.7,
        -w * 0.69,
        0.194,
        sign * l * 0.7,
        w * 0.69,
        0.155,
        sign * l * 1.03,
        0,
      ],
      3,
    ),
  );
  petalGeo.setAttribute(
    "uv",
    new T.Float32BufferAttribute(
      [0.5, 0, 0, 0.38, 0.5, 0.5, 1, 0.38, 0.15, 0.7, 0.85, 0.7, 0.5, 1],
      2,
    ),
  );
  petalGeo.setIndex([
    0, 2, 1, 0, 3, 2, 1, 2, 4, 3, 5, 2, 2, 5, 6, 2, 6, 4, 1, 4, 6, 3, 6, 5,
  ]);
  petalGeo.computeVertexNormals();
  const blade = new T.Mesh(petalGeo, bronze);
  base.add(blade);
  tube(
    base,
    [
      [0, 0, 0],
      [0.11, sign * 0.08, 0],
      [0.22, sign * l * 0.57, 0],
      [0.16, sign * l, 0],
    ],
    [0.034, w, 0.045, 0.009],
    bronze,
    15,
    7,
  );
  tube(
    base,
    [
      [0.02, 0, 0.019],
      [0.13, sign * 0.09, 0.019],
      [0.22, sign * l * 0.58, 0.019],
      [0.16, sign * l, 0.01],
    ],
    0.012,
    edge,
    12,
    6,
  );
}
function blossom(g: T.Group, at: Point, down = false) {
  const b = group(g, at),
    s = down ? -1 : 1;
  ell(b, [0, 0.12 * s, 0], [0.123, 0.199, 0.123], bronze);
  for (let k = 0; k < 5; k++) petal(b, (TAU * k) / 5, 0.36, 0.058, down);
  torus(b, [0, 0, 0], 0.09, 0.021, edge);
}
function bell(g: T.Group, p: Point, scale: number) {
  const b = group(g, p);
  b.scale.setScalar(scale);
  torus(b, [0, 0.06, 0], 0.052, 0.017, edge, false);
  lathe(
    b,
    [0, 0, 0],
    [
      [0.015, 0.03],
      [0.086, 0],
      [0.106, -0.09],
      [0.12, -0.19],
      [0.15, -0.255],
      [0.155, -0.275],
      [0.12, -0.27],
      [0.084, -0.17],
    ],
    bronze,
  );
  torus(b, [0, -0.23, 0], 0.134, 0.013, edge);
  ell(b, [0, -0.28, 0], [0.036, 0.047, 0.036], brass);
}
// A closed, ridged bronze feather, swept along its own centerline.
function plume(parent: T.Group, pts: Point[], width: number, etch = true) {
  const path = new T.CatmullRomCurve3(pts.map((v) => new T.Vector3(...v))),
    v: number[] = [],
    uv: number[] = [],
    idx: number[] = [],
    spine: Point[] = [];
  const count = 16;
  for (let i = 0; i <= count; i++) {
    const t = i / count,
      p = path.getPoint(t),
      tangent = path.getTangent(t);
    const across = new T.Vector3(-tangent.y, tangent.x, 0).normalize(),
      n = new T.Vector3().crossVectors(tangent, across).normalize();
    const w =
      width *
      (0.006 + Math.sin(Math.PI * Math.pow(Math.max(0.00001, t), 0.81)) ** 0.8);
    for (const [side, ridge] of [
      [-1, 0],
      [-0.43, 0.21],
      [0, 0.36],
      [0.5, 0.16],
      [1, 0],
      [0, -0.24],
    ]) {
      const q = p
        .clone()
        .addScaledVector(across, w * side)
        .addScaledVector(n, w * ridge);
      v.push(q.x, q.y, q.z);
      uv.push(t, (side + 1) / 2);
    }
    if (i < count)
      for (let k = 0; k < 6; k++) {
        const a = i * 6 + k,
          b = i * 6 + ((k + 1) % 6);
        idx.push(a, b + 6, b, a, a + 6, b + 6);
      }
    if (i % 2 === 0) {
      const q = p.clone().addScaledVector(n, w * 0.37);
      spine.push([q.x, q.y, q.z]);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  parent.add(new T.Mesh(g, bronze));
  if (etch) tube(parent, spine, [0.011, 0.008, 0.005, 0.001], brass, 16, 5);
}
function bird(parent: T.Group, at: Point, idx: number) {
  const b = group(parent, at, "Sun-bird " + (idx + 1));
  birdPivots.push(b);
  b.rotation.y =
    -parent.rotation.y +
    (idx % 3 === 1 || idx === 8 ? Math.PI + 0.19 : -0.21) +
    Math.sin(idx * 1.5) * 0.32;
  for (const s of [-1, 1]) {
    link(
      b,
      [-0.026, 0.019, s * 0.063],
      [0, 0.18, s * 0.065],
      0.027,
      0.022,
      edge,
    );
    for (let k = -1; k <= 1; k++)
      tube(
        b,
        [
          [0, 0.035, s * 0.06],
          [0.065, 0.014, s * 0.06 + k * 0.026],
          [0.115, -0.01, s * 0.06 + k * 0.039],
        ],
        [0.015, 0.013, 0.004],
        brass,
        6,
        5,
      );
  }
  const body = ell(b, [-0.01, 0.31, 0], [0.249, 0.138, 0.117], bronze);
  body.rotation.z = 0.22;
  tube(
    b,
    [
      [0.085, 0.31, 0],
      [0.182, 0.398, 0],
      [0.228, 0.56, 0],
      [0.29, 0.6, 0],
    ],
    [0.12, 0.11, 0.082, 0.065],
    bronze,
    17,
    12,
  );
  ell(b, [0.28, 0.6, 0], [0.124, 0.096, 0.094], bronze);
  tube(
    b,
    [
      [0.361, 0.605, 0],
      [0.5, 0.59, 0],
      [0.626, 0.525, 0],
    ],
    [0.061, 0.038, 0.004],
    edge,
    12,
    8,
  );
  for (const s of [-1, 1]) {
    ell(b, [0.316, 0.622, s * 0.084], [0.034, 0.031, 0.017], edge);
    ell(b, [0.323, 0.622, s * 0.098], [0.015, 0.015, 0.009], inset);
  }
  for (let i = 0; i < 3; i++)
    tube(
      b,
      [
        [0.27, 0.65, i * 0.017 - 0.017],
        [0.18, 0.733 + i * 0.009, i * 0.034 - 0.034],
        [0.084, 0.759 + i * 0.018, i * 0.05 - 0.05],
        [-0.035 - i * 0.037, 0.735 + i * 0.018, i * 0.045 - 0.045],
      ],
      [0.039, 0.032, 0.018, 0.002],
      i === 1 ? edge : bronze,
      16,
      7,
    );
  for (let k = -1; k <= 1; k++) {
    const t = group(b, [-0.13, 0.31, k * 0.048]);
    t.rotation.y = k * 0.25;
    plume(
      t,
      [
        [0, 0.012, 0],
        [-0.18, -0.029, 0.002],
        [-0.43, -0.109 + k * 0.026, 0.015],
        [-0.665, -0.084 + k * 0.049, 0.036],
        [-0.88 + k * 0.068, 0.045 + k * 0.1, 0.074],
      ],
      0.085 - k * 0.008,
    );
  }
  const flex: T.Group[] = [];
  for (const sign of [-1, 1]) {
    const w = group(b, [-0.035, 0.33, sign * 0.087]);
    w.rotation.x = -sign * 0.16;
    wings.push({ obj: w, sign });
    flex.push(w);
    for (let k = 0; k < 6; k++) {
      const f = k / 5,
        tx = -0.713 + 0.406 * f,
        ty = 0.19 + 0.261 * f,
        tz = sign * (0.278 + 0.235 * f);
      plume(
        w,
        [
          [0.04 - f * 0.07, 0.025, 0],
          [tx * 0.31, ty * 0.2, tz * 0.32],
          [tx * 0.71, ty * 0.58, tz * 0.68],
          [tx, ty, tz],
        ],
        0.066 - f * 0.01,
      );
    }
    for (let k = 0; k < 5; k++) {
      const f = k / 4;
      plume(
        w,
        [
          [0.072, 0.019, sign * 0.005],
          [-0.05 + f * 0.021, 0.106, sign * 0.08],
          [-0.21 + f * 0.045, 0.135 + f * 0.051, sign * 0.131],
          [-0.39 + f * 0.19, 0.171 + f * 0.171, sign * (0.16 + f * 0.151)],
        ],
        0.06,
      );
    }
    const shoulder = ell(
      w,
      [0.017, 0.057, sign * 0.03],
      [0.132, 0.081, 0.084],
      bronze,
    );
    shoulder.rotation.z = -0.27;
    for (let k = 0; k < 4; k++)
      tube(
        b,
        [
          [0.042 - k * 0.027, 0.28 + k * 0.012, sign * 0.112],
          [-0.029 - k * 0.032, 0.237 + k * 0.012, sign * 0.109],
          [-0.116 - k * 0.025, 0.227 + k * 0.016, sign * 0.082],
        ],
        [0.009, 0.011, 0.002],
        brass,
        10,
        5,
      );
    bake(w);
  }
  bake(b, flex);
  return b;
}
function dragon(parent: T.Group) {
  const d = group(parent, [0.02, 0.93, 0.1], "Descending dragon");
  const pts: Point[] = [
    [0.07, 3.31, -0.03],
    [0.38, 3.05, 0.07],
    [0.56, 2.67, 0.05],
    [0.44, 2.31, 0.14],
    [0.3, 1.99, 0.27],
    [0.41, 1.64, 0.36],
    [0.74, 1.29, 0.38],
    [0.82, 0.94, 0.32],
    [0.68, 0.66, 0.44],
    [0.56, 0.4, 0.55],
    [0.65, 0.24, 0.68],
  ];
  tube(
    d,
    pts,
    [0.03, 0.092, 0.103, 0.12, 0.135, 0.14, 0.145, 0.145, 0.153, 0.16, 0.174],
    bronze,
    75,
    15,
  );
  const path = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)));
  for (let i = 0; i < 27; i++) {
    const p = path.getPointAt((i + 0.5) / 28);
    const f = group(d, [p.x + 0.04, p.y, p.z - 0.04]);
    f.rotation.z = -0.37;
    relief(
      f,
      [
        [0, 0],
        [0.13, 0.024],
        [0.18, 0.24],
        [0.08, 0.152],
        [0.015, 0.18],
      ],
      0.045,
      i % 4 === 0 ? edge : bronze,
      [0, 0, 0],
      0.009,
    );
    tube(
      d,
      [
        [p.x - 0.091, p.y + 0.025, p.z + 0.04],
        [p.x - 0.02, p.y - 0.012, p.z + 0.139],
        [p.x + 0.104, p.y + 0.025, p.z + 0.054],
      ],
      0.014,
      brass,
      9,
      6,
    );
  }
  for (let i = 0; i < 4; i++) {
    const p = path.getPointAt(0.23 + i * 0.168),
      sg = i % 2 === 0 ? 1 : -1;
    tube(
      d,
      [
        [p.x, p.y, p.z],
        [p.x + sg * 0.22, p.y - 0.068, p.z + 0.05],
        [p.x + sg * 0.24, p.y - 0.26, p.z + 0.11],
        [p.x + sg * 0.08, p.y - 0.3, p.z + 0.15],
      ],
      [0.065, 0.074, 0.047, 0.025],
      bronze,
      19,
    );
    for (let j = -1; j <= 1; j++)
      tube(
        d,
        [
          [p.x + sg * 0.08, p.y - 0.3, p.z + 0.15],
          [p.x + sg * 0.006, p.y - 0.33, p.z + 0.15 + j * 0.04],
          [p.x - sg * 0.035, p.y - 0.295, p.z + 0.15 + j * 0.061],
        ],
        [0.031, 0.021, 0.003],
        edge,
        8,
        6,
      );
  }
  const h = group(d, [0.65, 0.25, 0.66]);
  h.rotation.y = 0.43;
  h.rotation.z = -0.16;
  ell(h, [0, 0, 0.09], [0.211, 0.191, 0.26], bronze);
  ell(h, [0, -0.042, 0.322], [0.202, 0.108, 0.215], bronze);
  ell(h, [0, -0.19, 0.302], [0.17, 0.053, 0.211], bronze);
  for (const s of [-1, 1]) {
    tube(
      h,
      [
        [s * 0.105, 0.11, 0.02],
        [s * 0.17, 0.27, -0.06],
        [s * 0.242, 0.41, -0.103],
        [s * 0.237, 0.57, -0.19],
      ],
      [0.071, 0.056, 0.033, 0.005],
      brass,
    );
    tube(
      h,
      [
        [s * 0.185, 0.3, -0.066],
        [s * 0.291, 0.33, -0.018],
        [s * 0.337, 0.404, 0.02],
      ],
      [0.041, 0.026, 0.005],
      edge,
    );
    ell(h, [s * 0.135, 0.053, 0.256], [0.061, 0.059, 0.045], edge);
    ell(h, [s * 0.144, 0.06, 0.29], [0.029, 0.026, 0.018], inset);
    tube(
      h,
      [
        [s * 0.042, 0.09, 0.298],
        [s * 0.13, 0.139, 0.255],
        [s * 0.224, 0.12, 0.173],
      ],
      0.038,
      bronze,
    );
    cyl(h, [s * 0.125, -0.125, 0.428], 0.029, 0.004, 0.091, edge, 8);
    tube(
      h,
      [
        [s * 0.155, -0.036, 0.405],
        [s * 0.311, -0.025, 0.42],
        [s * 0.42, 0.09, 0.34],
        [s * 0.42, 0.165, 0.29],
      ],
      [0.03, 0.025, 0.014, 0.003],
      brass,
    );
  }
  bake(d);
  moves(d, [1.22, 0.47, 0.57]);
  return d;
}
export function sacredTree(gallery: T.Group) {
  const tree = group(gallery, [0, 0, -0.54], "Sacred Tree No. 1");
  const base = group(tree);
  cyl(base, [0, 0.055, 0], 0.79, 0.85, 0.11, brass, 72);
  torus(base, [0, 0.125, 0], 0.763, 0.033, edge);
  for (let i = 0; i < 3; i++) {
    const foot = group(base);
    foot.rotation.y = (i * TAU) / 3;
    tube(
      foot,
      [
        [0.14, 0.51, 0],
        [0.425, 0.354, 0],
        [0.58, 0.161, 0],
        [0.72, 0.112, 0],
      ],
      [0.177, 0.209, 0.165, 0.101],
      bronze,
      22,
      12,
    );
    for (let j = 0; j < 2; j++) {
      const pts: Point[] = [];
      for (let k = 0; k <= 27; k++) {
        const a = (k / 27) * TAU * 1.17,
          r = 0.105 * (1 - k / 34);
        pts.push([
          0.441 + Math.cos(a) * r,
          0.31 + Math.sin(a) * r,
          0.165 - j * 0.31,
        ]);
      }
      tube(foot, pts, 0.014, edge, 23, 6);
    }
  }
  lathe(
    base,
    [0, 0, 0],
    [
      [0.62, 0.175],
      [0.6, 0.22],
      [0.43, 0.32],
      [0.28, 0.47],
      [0.245, 0.57],
      [0.22, 0.62],
    ],
    bronze,
  );
  for (let k = 0; k < 18; k++) {
    const a = (k * TAU) / 18,
      x = Math.cos(a),
      z = Math.sin(a);
    tube(
      base,
      [
        [0.605 * x, 0.195, 0.605 * z],
        [0.413 * x, 0.335, 0.413 * z],
        [0.221 * x, 0.54, 0.221 * z],
      ],
      [0.022, 0.026, 0.012],
      k % 3 === 0 ? edge : brass,
      11,
      6,
    );
  }
  bake(base);
  const tierNodes: T.Group[] = [],
    trunk = group(tree);
  for (let level = 0; level < 3; level++) {
    const start = 0.48 + level * 1.39,
      seg = group(tree, [0, start, 0]),
      r = 0.163 - level * 0.024;
    const ht = level === 2 ? 1.67 : 1.45;
    lathe(
      seg,
      [0, 0, 0],
      [
        [r * 1.28, 0],
        [r * 1.34, 0.06],
        [r * 1.1, 0.12],
        [r, 0.22],
        [r * 0.89, ht - 0.14],
        [r * 1.05, ht - 0.085],
        [r * 1.07, ht - 0.03],
        [r, ht],
      ],
      bronze,
    );
    for (let k = 0; k < 9; k++) {
      const a = (k * TAU) / 9;
      const p: Point[] = [];
      for (let j = 0; j < 8; j++) {
        const t = j / 7,
          rad = r * (1 - 0.11 * t);
        p.push([
          Math.cos(a + 0.13 * Math.sin(t * 3)) * rad,
          0.15 + t * (ht - 0.27),
          Math.sin(a + 0.13 * Math.sin(t * 3)) * rad,
        ]);
      }
      tube(seg, p, 0.014, brass, 13, 6);
    }
    for (const y of [0.08, 0.18, ht - 0.18, ht - 0.09])
      torus(seg, [0, y, 0], r * (y > 0.5 ? 0.96 : 1.16), 0.021, edge);
    if (level < 2) cyl(seg, [0, ht + 0.07, 0], r * 0.55, r * 0.6, 0.18, brass);
    else
      tube(
        seg,
        [
          [0, ht - 0.06, 0],
          [0.018, ht + 0.062, 0.006],
          [0.085, ht + 0.134, -0.018],
          [0.074, ht + 0.227, -0.028],
        ],
        [r * 0.82, r * 0.6, r * 0.47, r * 0.19],
        bronze,
        12,
        8,
      );
    moves(seg, [0, level * 0.52, 0]);
    bake(seg);
    tierNodes.push(seg);
    for (let j = 0; j < 3; j++) {
      const a =
          (j * TAU) / 3 + 0.23 + (level === 1 ? -0.39 : level === 2 ? 0.18 : 0),
        len = 2.43 - level * 0.26;
      const branch = group(
        tree,
        [0, start + ht - 0.48, 0],
        "Cast branch " + (level * 3 + j + 1),
      );
      branch.rotation.y = -a;
      moves(branch, [
        Math.cos(a) * (0.35 + level * 0.055),
        level * 0.52 + 0.26,
        Math.sin(a) * (0.35 + level * 0.055),
      ]);
      const curve: Point[] = [
        [0.06, 0, 0],
        [0.31, 0.255, 0.005],
        [len * 0.36, 0.57, 0.018],
        [len * 0.61, 0.69, 0.033],
        [len * 0.83, 0.58, 0.025],
        [len, 0.38, 0],
        [len + 0.13, 0.45, 0],
        [len + 0.16, 0.61, 0],
      ];
      tube(
        branch,
        curve,
        [0.112, 0.109, 0.096, 0.081, 0.075, 0.07, 0.058, 0.048],
        bronze,
        40,
        12,
      );
      tube(
        branch,
        curve.map(([x, y, z]) => [x, y + 0.047, z + 0.036]),
        [0.029, 0.025, 0.021, 0.018, 0.014, 0.011, 0.009, 0.007],
        edge,
        36,
        7,
      );
      // A pendent fruit branch and a smaller recurved spur flank every bird-bearing calyx.
      tube(
        branch,
        [
          [len * 0.51, 0.66, 0.01],
          [len * 0.66, 0.55, 0.065],
          [len * 0.75, 0.25, 0.08],
          [len * 0.78, -0.04, 0.08],
          [len * 0.85, -0.24, 0.09],
        ],
        [0.079, 0.075, 0.061, 0.055, 0.035],
        bronze,
        26,
        10,
      );
      blossom(branch, [len * 0.85, -0.23, 0.09], true);
      tube(
        branch,
        [
          [len * 0.29, 0.46, 0],
          [len * 0.39, 0.6, -0.07],
          [len * 0.5, 0.57, -0.14],
          [len * 0.54, 0.39, -0.16],
        ],
        [0.069, 0.054, 0.042, 0.02],
        bronze,
      );
      torus(branch, [len * 0.54, 0.337, -0.16], 0.063, 0.014, edge, false);
      bell(branch, [len * 0.54, 0.246, -0.16], 0.65);
      for (let k = 0; k < 3; k++)
        ell(
          branch,
          [len * 0.85, -0.6 - 0.073 * k, 0.09],
          [0.032, 0.04, 0.032],
          k === 1 ? edge : jade,
        );
      bell(branch, [len * 0.85, -0.83, 0.09], 0.61);
      blossom(branch, [len + 0.16, 0.6, 0]);
      const b = bird(branch, [len + 0.16, 0.87, 0], level * 3 + j);
      moves(b, [0.24, 0.58, 0.02]);
      bake(branch, [b]);
    }
  }
  bake(trunk);
  const dr = dragon(tree);
  return { tree, dragon: dr, tierNodes };
}
