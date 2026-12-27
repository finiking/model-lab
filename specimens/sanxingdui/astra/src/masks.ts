import * as T from "three";
import {
  group,
  lathe,
  torus,
  mesh,
  ell,
  tube,
  relief,
  cyl,
  link,
  plaque,
  bake,
  Point,
} from "./form";
import {
  bronze,
  brass,
  edge,
  obsidian,
  foil,
  inset,
  blackMetal,
} from "./materials";
import { moves } from "./tree";
function eyeShape(s: number) {
  const p = new T.Path();
  p.moveTo(s * 0.134, 0.115);
  p.quadraticCurveTo(s * 0.35, 0.36, s * 0.676, 0.275);
  p.quadraticCurveTo(s * 0.483, -0.016, s * 0.232, 0.046);
  p.quadraticCurveTo(s * 0.151, 0.055, s * 0.134, 0.115);
  return p;
}
function faceZ(x: number, y: number) {
  return 0.225 * (1 - Math.min(1, (x * x) / 0.72)) + 0.035 * y;
}
// Tessellate before bending the foil so highlights follow the rounded cheeks.
function formFace(source: T.BufferGeometry) {
  const src = source.attributes.position,
    norm = source.attributes.normal,
    tex = source.attributes.uv;
  const positions: number[] = [],
    normals: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    n = new T.Vector3();
  for (let k = 0; k < src.count; k += 3) {
    a.fromBufferAttribute(src, k);
    b.fromBufferAttribute(src, k + 1);
    c.fromBufferAttribute(src, k + 2);
    const steps = Math.max(
      1,
      Math.ceil(
        Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / 0.11,
      ),
    );
    const rows: number[][] = [];
    for (let i = 0; i <= steps; i++) {
      rows.push([]);
      for (let j = 0; j <= steps - i; j++) {
        const wb = i / steps,
          wc = j / steps,
          wa = 1 - wb - wc;
        const x = wa * a.x + wb * b.x + wc * c.x,
          y = wa * a.y + wb * b.y + wc * c.y;
        rows[i].push(positions.length / 3);
        positions.push(x, y, wa * a.z + wb * b.z + wc * c.z + faceZ(x, y));
        n.set(
          wa * norm.getX(k) + wb * norm.getX(k + 1) + wc * norm.getX(k + 2),
          wa * norm.getY(k) + wb * norm.getY(k + 1) + wc * norm.getY(k + 2),
          wa * norm.getZ(k) + wb * norm.getZ(k + 1) + wc * norm.getZ(k + 2),
        );
        n.x -= n.z * (faceZ(x + 0.001, y) - faceZ(x - 0.001, y)) * 500;
        n.y -= n.z * (faceZ(x, y + 0.001) - faceZ(x, y - 0.001)) * 500;
        n.normalize();
        normals.push(n.x, n.y, n.z);
        uv.push(
          wa * tex.getX(k) + wb * tex.getX(k + 1) + wc * tex.getX(k + 2),
          wa * tex.getY(k) + wb * tex.getY(k + 1) + wc * tex.getY(k + 2),
        );
      }
    }
    for (let i = 0; i < steps; i++)
      for (let j = 0; j < steps - i; j++) {
        indices.push(rows[i][j], rows[i + 1][j], rows[i][j + 1]);
        if (j + 1 < steps - i)
          indices.push(rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]);
      }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  source.dispose();
  return g;
}
export function maskStand(parent: T.Group, x: number, gold: boolean) {
  const stand = group(parent, [x, 0, -0.61]);
  stand.rotation.y = gold ? 0.19 : -0.135;
  lathe(
    stand,
    [0, 0, 0],
    [
      [0, 0],
      [0.73, 0],
      [0.73, 0.045],
      [0.68, 0.075],
      [0.675, 0.19],
      [0.64, 0.227],
      [0, 0.227],
    ],
    obsidian,
    68,
  );
  torus(stand, [0, 0.072, 0], 0.68, 0.017, brass);
  cyl(stand, [0, 0.25, 0], 0.38, 0.46, 0.055, blackMetal);
  cyl(stand, [0, 0.65, -0.085], 0.052, 0.073, 0.81, brass);
  plaque(
    stand,
    [0, 0.144, 0.68],
    0.8,
    0.115,
    gold ? "02   GOLD MASK" : "03   BRONZE MASK",
  );
  const f = group(
    stand,
    [0, 1.05, 0],
    gold ? "Gold Mask" : "Protruding-Eye Mask",
  );
  f.scale.setScalar(gold ? 0.85 : 0.93);
  const mat = gold ? foil : bronze,
    trim = gold ? foil : brass;
  const outline = [
    [-0.72, 0.45],
    [-0.44, 0.576],
    [0, 0.49],
    [0.44, 0.576],
    [0.72, 0.45],
    [0.73, 0.09],
    [0.65, -0.193],
    [0.44, -0.445],
    [0.21, -0.55],
    [-0.15, -0.57],
    [-0.46, -0.46],
    [-0.65, -0.267],
    [-0.735, -0.02],
  ];
  const shape = new T.Shape();
  outline.forEach(([a, b], i) => (i ? shape.lineTo(a, b) : shape.moveTo(a, b)));
  shape.closePath();
  shape.holes.push(eyeShape(1), eyeShape(-1));
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: 0.047,
    bevelEnabled: true,
    bevelSize: 0.016,
    bevelThickness: 0.014,
    bevelSegments: 2,
    curveSegments: 24,
  });
  mesh(f, formFace(geometry), mat);
  for (const s of [-1, 1]) {
    const ear = group(f, [s * 0.67, 0.073, 0.015]);
    ear.rotation.y = s * 0.29;
    const es = new T.Shape();
    es.moveTo(0, 0.15);
    es.bezierCurveTo(s * 0.22, 0.22, s * 0.38, 0.48, s * 0.63, 0.48);
    es.bezierCurveTo(s * 0.62, 0.135, s * 0.36, -0.019, s * 0.1, -0.16);
    es.quadraticCurveTo(-s * 0.03, -0.19, 0, 0.15);
    const cut = new T.Path();
    cut.moveTo(s * 0.14, 0.045);
    cut.quadraticCurveTo(s * 0.32, 0.2, s * 0.52, 0.343);
    cut.quadraticCurveTo(s * 0.443, 0.096, s * 0.14, 0.045);
    es.holes.push(cut);
    mesh(
      ear,
      new T.ExtrudeGeometry(es, {
        depth: 0.072,
        bevelEnabled: true,
        bevelSize: 0.022,
        bevelThickness: 0.02,
        bevelSegments: 2,
      }),
      mat,
    );
    tube(
      ear,
      [
        [s * 0.103, -0.087, 0.087],
        [s * 0.3, 0.026, 0.096],
        [s * 0.489, 0.158, 0.084],
        [s * 0.586, 0.36, 0.065],
      ],
      [0.028, 0.031, 0.023, 0.007],
      trim,
      25,
    );
    const zy = (x: number, y: number, off = 0.07): Point => [
      s * x,
      y,
      faceZ(x, y) + off,
    ];
    tube(
      f,
      [
        zy(0.045, 0.38),
        zy(0.143, 0.29),
        zy(0.343, 0.39),
        zy(0.62, 0.423),
        zy(0.747, 0.444),
      ],
      [0.043, 0.078, 0.064, 0.045, 0.017],
      mat,
      25,
      12,
    );
    tube(
      f,
      [zy(0.13, 0.12), zy(0.236, 0.22), zy(0.441, 0.275), zy(0.658, 0.276)],
      [0.017, 0.032, 0.031, 0.012],
      trim,
      18,
      8,
    );
    tube(
      f,
      [zy(0.15, 0.099), zy(0.291, 0.016), zy(0.471, 0.078), zy(0.65, 0.24)],
      [0.019, 0.036, 0.033, 0.013],
      mat,
      18,
      8,
    );
    if (!gold) {
      ell(f, zy(0.397, 0.154, 0.042), [0.225, 0.099, 0.1], bronze);
      link(
        f,
        zy(0.39, 0.15, 0.101),
        [s * 0.449, 0.173, 0.666],
        0.086,
        0.11,
        bronze,
        30,
      );
      ell(f, [s * 0.449, 0.173, 0.674], [0.091, 0.086, 0.039], bronze);
      torus(f, [s * 0.449, 0.173, 0.682], 0.08, 0.011, brass, false);
    }
    tube(
      f,
      [zy(0.582, -0.105), zy(0.443, -0.16), zy(0.266, -0.244)],
      [0.025, 0.04, 0.012],
      mat,
    );
  }
  // Folded nose planes join a raised ridge and two modeled nostrils.
  const v = [
    0, 0.405, 0.271, -0.096, 0.251, 0.273, -0.105, -0.11, 0.31, 0, -0.199,
    0.559, 0.105, -0.11, 0.31, 0.096, 0.251, 0.273, 0, 0.145, 0.42, -0.188,
    -0.17, 0.34, 0.188, -0.17, 0.34,
  ];
  const ng = new T.BufferGeometry();
  ng.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  ng.setIndex([
    0, 1, 6, 1, 2, 6, 6, 2, 3, 0, 6, 5, 5, 6, 4, 4, 6, 3, 2, 7, 3, 3, 8, 4, 2,
    1, 7, 5, 4, 8,
  ]);
  ng.setAttribute(
    "uv",
    new T.Float32BufferAttribute(
      v.flatMap((_, i) => (i % 3 === 0 ? [v[i] + 0.5, v[i + 1] + 0.5] : [])),
      2,
    ),
  );
  ng.computeVertexNormals();
  mesh(f, ng, mat);
  for (const s of [-1, 1]) {
    ell(f, [s * 0.122, -0.155, 0.36], [0.097, 0.075, 0.093], mat);
    ell(f, [s * 0.125, -0.192, 0.418], [0.048, 0.017, 0.025], inset);
  }
  tube(
    f,
    [
      [-0.448, -0.3, 0.213],
      [-0.292, -0.318, 0.28],
      [-0.097, -0.268, 0.31],
      [0, -0.296, 0.335],
      [0.099, -0.268, 0.31],
      [0.3, -0.317, 0.28],
      [0.448, -0.3, 0.213],
    ],
    [0.008, 0.027, 0.037, 0.035, 0.037, 0.027, 0.008],
    mat,
    27,
  );
  tube(
    f,
    [
      [-0.42, -0.323, 0.203],
      [-0.223, -0.369, 0.28],
      [0, -0.382, 0.314],
      [0.223, -0.369, 0.28],
      [0.42, -0.323, 0.203],
    ],
    [0.008, 0.031, 0.042, 0.031, 0.008],
    mat,
  );
  if (!gold) {
    relief(
      f,
      [
        [-0.061, 0.44],
        [-0.09, 0.63],
        [0.051, 0.777],
        [0.041, 0.87],
        [-0.035, 0.904],
        [-0.121, 0.852],
        [-0.092, 1.003],
        [0.042, 1.091],
        [0.175, 1.016],
        [0.203, 0.853],
        [0.143, 0.746],
        [0.037, 0.669],
        [0.076, 0.49],
      ],
      0.068,
      bronze,
      [0, 0, 0.1],
    );
    tube(
      f,
      [
        [0, 0.5, 0.18],
        [-0.027, 0.646, 0.18],
        [0.124, 0.851, 0.18],
        [0.12, 0.99, 0.18],
        [0.01, 1.015, 0.18],
      ],
      0.019,
      edge,
    );
  }
  moves(f, [gold ? -0.21 : 0.21, 0.64, 0.14]);
  bake(f);
  bake(stand, [f]);
  return f;
}
