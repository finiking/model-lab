import * as T from "three";
import { CityKit } from "./modelKit";
import {
  WIDTH,
  DEPTH,
  STREET,
  BOTTOM,
  northBank,
  southBank,
  riverCenter,
  random,
  edgePoint,
} from "./coast";
import { sites } from "./landmarks";
export function makeBase(k: CityKit) {
  const pts: T.Vector2[] = [];
  for (let i = 0; i <= 120; i++) {
    const [x, z] = edgePoint(-WIDTH / 2 + (i * WIDTH) / 120, -DEPTH / 2);
    pts.push(new T.Vector2(x, z));
  }
  for (let i = 1; i <= 80; i++) {
    const [x, z] = edgePoint(WIDTH / 2, -DEPTH / 2 + (i * DEPTH) / 80);
    pts.push(new T.Vector2(x, z));
  }
  for (let i = 1; i <= 120; i++) {
    const [x, z] = edgePoint(WIDTH / 2 - (i * WIDTH) / 120, DEPTH / 2);
    pts.push(new T.Vector2(x, z));
  }
  for (let i = 1; i < 80; i++) {
    const [x, z] = edgePoint(-WIDTH / 2, DEPTH / 2 - (i * DEPTH) / 80);
    pts.push(new T.Vector2(x, z));
  }
  function slab(out: T.Vector2[], bottom: number, top: number, color: string) {
    const shape = new T.Shape(out.map((p) => new T.Vector2(p.x, -p.y))),
      g = new T.ExtrudeGeometry(shape, {
        depth: top - bottom,
        bevelEnabled: false,
      });
    g.rotateX(-Math.PI / 2);
    k.add(g, 0, bottom, 0, color);
    if (top === STREET) {
      const colors = g.getAttribute("color"),
        norm = g.getAttribute("normal"),
        shadow = new T.Color("#4c5959");
      for (let i = 0; i < colors.count; i++)
        if (Math.abs(norm.getY(i)) < 0.4)
          colors.setXYZ(i, shadow.r, shadow.g, shadow.b);
    }
  }
  slab(pts, BOTTOM, -0.26, "#48545c");
  slab(pts, -0.267, -0.25, "#ac926a");
  // Clip each shore to the rounded boundary so the river visibly passes through both ends of the model.
  for (const side of [-1, 1]) {
    const edge = side < 0 ? northBank : southBank;
    const outline: T.Vector2[] = [];
    for (let i = 0; i <= 150; i++) {
      const x = -3 + (6 * i) / 150;
      outline.push(new T.Vector2(x, edge(x)));
    }
    function append(x: number, z: number) {
      const [a, b] = edgePoint(x, z);
      outline.push(new T.Vector2(a, b));
    }
    const outer = (side * DEPTH) / 2;
    for (let j = 1; j <= 40; j++)
      append(3, T.MathUtils.lerp(edge(3), outer, j / 40));
    for (let j = 1; j <= 120; j++) append(3 - (6 * j) / 120, outer);
    for (let j = 1; j < 40; j++)
      append(-3, T.MathUtils.lerp(outer, edge(-3), j / 40));
    slab(outline, -0.249, STREET, side < 0 ? "#818b82" : "#a29a87");
    const strip = (
      offset: number,
      width: number,
      height: number,
      col: string,
      kind: "body" | "lamp" = "body",
    ) => {
      const vertices: number[] = [],
        uv: number[] = [];
      for (let i = 0; i < 100; i++) {
        const x = -2.994 + i * 0.05988,
          X = x + 0.05988,
          z = edge(x) + side * offset,
          Z = edge(X) + side * offset;
        for (const [p, q] of [
          [x, z],
          [x, z + side * width],
          [X, Z],
          [X, Z],
          [x, z + side * width],
          [X, Z + side * width],
        ]) {
          vertices.push(p, height, q);
          uv.push(0, 0);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      k.add(g, 0, 0, 0, col, kind);
    };
    strip(0.005, 0.12, STREET + 0.004, "#bdab92");
    strip(0.14, 0.108, STREET + 0.005, "#40535c");
    strip(0.019, 0.009, STREET + 0.009, "#ffe1a1", "lamp");
    for (let i = 0; i < 55; i++) {
      const x = -2.92 + i * 0.108,
        z = edge(x) + side * 0.194;
      k.box(
        x,
        STREET + 0.009,
        z,
        0.047,
        0.003,
        0.005,
        "#cab683",
        "body",
        -Math.atan((edge(x + 0.012) - edge(x)) / 0.012),
      );
    }
  }
}
export function streets(k: CityKit) {
  const rnd = random(201202),
    roof = STREET,
    glassColors = [
      "#728891",
      "#547082",
      "#789292",
      "#667c8e",
      "#80999e",
      "#837f79",
    ];
  function tree(x: number, z: number, sz: number) {
    k.cyl(
      x,
      roof + sz * 0.48,
      z,
      sz * 0.09,
      sz * 0.061,
      sz * 0.9,
      "#655149",
      "body",
      5,
    );
    const g = new T.IcosahedronGeometry(1, 1);
    g.scale(sz * 0.53, sz * 0.61, sz * 0.54);
    k.add(
      g,
      x,
      roof + sz * 0.95,
      z,
      ["#436458", "#456653", "#667953", "#59725b"][Math.floor(rnd() * 4)],
    );
  }
  for (const sign of [-1, 1]) {
    const edge = sign < 0 ? northBank : southBank;
    for (let i = 0; i < 66; i++) {
      const x = -2.9 + i * 0.088,
        z = edge(x) + sign * (0.095 + 0.015 * rnd());
      if (i % 5 !== 0) tree(x, z, 0.042 + rnd() * 0.025);
      if (i % 3 === 0) {
        k.cyl(
          x,
          roof + 0.033,
          edge(x) + sign * 0.04,
          0.0028,
          0.0025,
          0.066,
          "#727469",
          "body",
          5,
        );
        k.box(
          x,
          roof + 0.068,
          edge(x) + sign * 0.04,
          0.01,
          0.008,
          0.013,
          "#ffda93",
          "lamp",
        );
      }
      if (i % 4 === 0) {
        const a = -Math.atan((edge(x + 0.01) - edge(x)) / 0.01);
        k.box(
          x,
          roof + 0.015,
          edge(x) + sign * (0.16 + 0.055 * rnd()),
          0.037,
          0.012,
          0.017,
          ["#ab6357", "#b3b9ae", "#4d6871"][i % 3],
          "body",
          a,
        );
      }
    }
  }
  const taken = Object.values(sites);
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 14; col++) {
      const x = -2.76 + col * 0.426 + (rnd() - 0.5) * 0.065,
        z = -1.7 + row * 0.414 + (rnd() - 0.5) * 0.05;
      if (
        (x < -2.12 && z < -0.88) ||
        (Math.abs(z + 0.61) < 0.19 && Math.abs(x + 0.715) < 0.41) ||
        (Math.abs(z + 0.15) < 0.19 && Math.abs(x - 2.25) < 0.26) ||
        z > northBank(x) - 0.33 ||
        taken.some((v) => Math.hypot(v.x - x, v.z - z) < v.r + 0.19)
      )
        continue;
      const w = 0.19 + rnd() * 0.11,
        d = 0.15 + rnd() * 0.13,
        h = 0.13 + rnd() * 0.56 * (row < 2 ? 1 : 0.61),
        c = glassColors[Math.floor(rnd() * glassColors.length)];
      k.box(x, roof + 0.02, z, w + 0.045, 0.04, d + 0.047, "#adb6a9");
      k.box(
        x,
        roof + 0.035 + h / 2,
        z,
        w,
        h,
        d,
        c,
        "glass",
        0,
        Math.round(w * 39),
        Math.max(4, Math.round(h * 40)),
      );
      k.box(x, roof + 0.037 + h, z, w * 0.99, 0.012, d * 0.98, "#9eaaa9");
      k.box(
        x + w * 0.1,
        roof + 0.046 + h + 0.016,
        z,
        w * 0.51,
        0.032,
        d * 0.52,
        "#718283",
      );
      if (row === 0 && col % 3 === 0) {
        k.box(
          x,
          roof + h + 0.071,
          z,
          w * 0.55,
          0.009,
          d * 0.51,
          "#8cd2d3",
          "lamp",
        );
      }
    }
  // A pair of office towers and a warm-clad riverfront block fill the lower tier.
  for (const [x, z, h, w, d] of [
    [-0.85, -0.64, 0.88, 0.23, 0.19],
    [-0.58, -0.56, 0.73, 0.21, 0.18],
    [2.25, -0.15, 0.65, 0.27, 0.24],
  ]) {
    k.box(
      x,
      roof + h / 2,
      z,
      w,
      h,
      d,
      x > 2 ? "#ad8770" : "#638493",
      "glass",
      0,
      11,
      Math.round(h * 42),
    );
    k.box(x, roof + h, z, w, 0.014, d, "#b8c4bd");
  }
  const bd = [
    -2.62, -2.18, -1.73, -1.28, -0.8, -0.32, 0.16, 0.63, 1.1, 1.57, 2.04, 2.5,
    2.8,
  ];
  bd.forEach((x, i) => {
    const bank = southBank(x),
      z = Math.min(DEPTH / 2 - 0.138, bank + 0.39),
      ridge = -Math.atan((southBank(x + 0.02) - bank) / 0.02);
    const w = i === 12 ? 0.21 : 0.32 + (i % 3) * 0.018,
      d = Math.min(0.235, Math.max(0.13, (DEPTH / 2 - z) * 1.65)),
      h = 0.127 + 0.033 * (i % 4);
    const stone = ["#cbbda2", "#c7ad91", "#c7b8a7", "#baa991"][i % 4];
    const local = (a: number, b: number) => [
      x + Math.cos(ridge) * a + Math.sin(ridge) * b,
      z - Math.sin(ridge) * a + Math.cos(ridge) * b,
    ];
    const box = (
      a: number,
      y: number,
      b: number,
      W: number,
      H: number,
      D: number,
      c: string,
      kind: "body" | "lamp" = "body",
    ) => {
      const [X, Z] = local(a, b);
      k.box(X, y, Z, W, H, D, c, kind, ridge);
    };
    box(0, roof + h / 2, 0, w, h, d, stone);
    box(0, roof + 0.014, 0, w * 1.045, 0.025, d * 1.04, "#ad9a81");
    box(0, roof + h, 0, w * 1.055, 0.017, d * 1.065, "#deceb1");
    box(0, roof + h + 0.014, 0, w * 0.9, 0.018, d * 0.89, "#777c73");
    for (const side of [-1, 1])
      for (let j = 0; j < 8; j++)
        for (let floor = 0; floor < 3; floor++) {
          const a = ((j - 3.5) * w) / 8.6,
            y = roof + 0.04 + (floor * (h - 0.044)) / 3;
          box(
            a,
            y,
            d * side * 0.506,
            w * 0.06,
            0.018,
            0.0035,
            (j + i + floor) % 4 ? "#d5a16b" : "#5c6b6c",
            (j + i + floor) % 4 ? "lamp" : "body",
          );
          if (floor === 0 && j % 2 === 0)
            box(
              a - w * 0.048,
              roof + h * 0.5,
              d * side * 0.517,
              0.007,
              h * 0.73,
              0.009,
              "#e1ccb0",
            );
        }
    for (const s of [-1, 1]) {
      box(
        0,
        roof + h * 0.68,
        s * d * 0.519,
        w * 1.025,
        0.008,
        0.006,
        "#dbbc92",
      );
      for (const corner of [-1, 1]) {
        box(
          corner * w * 0.447,
          roof + h * 0.53,
          s * d * 0.518,
          0.015,
          h * 0.89,
          0.009,
          "#d8c5a9",
        );
      }
      if (i === 5 || i === 6 || i === 9) {
        box(
          0,
          roof + h * 0.83,
          s * d * 0.55,
          w * 0.53,
          0.018,
          0.033,
          "#e3c497",
        );
        for (let j = 0; j < 5; j++)
          box(
            (j - 2) * w * 0.095,
            roof + h * 0.47,
            s * d * 0.58,
            0.012,
            h * 0.63,
            0.013,
            "#f0d1a9",
          );
      }
    }
    if (i % 4 === 1 && i !== 5) {
      const g = new T.CylinderGeometry(1, 1.38, 0.052, 4);
      g.rotateY(Math.PI / 4);
      g.scale(w * 0.49, 1, d * 0.48);
      k.add(g, x, roof + h + 0.029, z, "#687d76", "body", ridge);
    } else if (i % 3 === 1) {
      box(0, roof + h + 0.036, 0, w * 0.46, 0.041, d * 0.57, "#a8a696");
      box(0, roof + h + 0.06, 0, w * 0.49, 0.009, d * 0.6, "#d8c4a5");
    }
    if (i === 2) {
      const g = new T.ConeGeometry(0.093, 0.122, 4);
      g.rotateY(Math.PI / 4);
      k.add(g, x, roof + h + 0.077, z, "#477a69");
    }
    if (i === 5) {
      const higher = roof + h + 0.035;
      k.box(x, higher + 0.067, z, 0.108, 0.13, 0.115, "#c7b89e");
      k.box(x, higher + 0.136, z, 0.12, 0.011, 0.127, "#e8c997");
      k.cyl(x, higher + 0.156, z, 0.071, 0.043, 0.034, "#6a797b", "body", 4);
      for (const side of [-1, 1]) {
        const g = new T.CylinderGeometry(0.025, 0.025, 0.006, 20);
        g.rotateX(Math.PI / 2);
        k.add(g, x, higher + 0.075, z + side * 0.059, "#ffe4a6", "lamp");
        k.box(
          x,
          higher + 0.078,
          z + side * 0.064,
          0.003,
          0.02,
          0.002,
          "#54483c",
        );
      }
    }
    if (i === 6) {
      k.cyl(x, roof + h + 0.042, z, 0.078, 0.075, 0.07, "#bcac91");
      const g = new T.SphereGeometry(
        0.076,
        20,
        12,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.5,
      );
      g.scale(1, 1.32, 1);
      k.add(g, x, roof + h + 0.078, z, "#809083");
      k.cyl(x, roof + h + 0.184, z, 0.004, 0.001, 0.026, "#c7b597");
    }
  });
}
export const shipPosition = (time: number, out: T.Vector4) => {
  const a = time * 0.064 - 0.29,
    x = 2.58 * Math.sin(a),
    z = riverCenter(x) + 0.17 * Math.cos(a);
  const dx = 2.58 * Math.cos(a),
    dz =
      ((riverCenter(x + 0.004) - riverCenter(x - 0.004)) / 0.008) * dx -
      0.17 * Math.sin(a);
  return out.set(x, z, dx, dz);
};
