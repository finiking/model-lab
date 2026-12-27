import * as T from "three";
import { CityKit } from "./modelKit";
import { STREET } from "./coast";
const metal = "#b8bdba",
  silver = "#d8d9c9",
  ink = "#435463",
  warm = "#f4bf74";
export const sites = {
  pearl: { x: -1.54, z: -1.13, r: 0.33 },
  jin: { x: -0.05, z: -0.79, r: 0.34 },
  swfc: { x: 0.62, z: -1.32, r: 0.33 },
  shanghai: { x: 1.34, z: -0.56, r: 0.38 },
};
// The four heights share a vertical scale. Horizontal separations are compressed for the tabletop view.
const S = 2.55 / 632;
function pearl(k: CityKit) {
  const { x, z } = sites.pearl,
    h = 468 * S,
    y = STREET;
  k.cyl(x, y + 0.013, z, 0.314, 0.31, 0.026, "#788f89", "body", 56);
  k.ring(x, y + 0.03, z, 0.273, 0.006, "#d2b37c", "lamp");
  k.cyl(x, y + 0.036, z, 0.223, 0.217, 0.048, "#9da9a3");
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + 0.32,
      dx = Math.cos(a),
      dz = Math.sin(a);
    k.beam(
      x + 0.232 * dx,
      y + 0.026,
      z + 0.232 * dz,
      x + 0.034 * dx,
      y + 0.46,
      z + 0.034 * dz,
      0.032,
      silver,
    );
    k.cyl(x + 0.043 * dx, y + 0.67, z + 0.043 * dz, 0.027, 0.022, 1.22, metal);
  }
  k.cyl(x, y + 0.73, z, 0.037, 0.025, 1.44, "#9fabb7");
  const sphere = (cy: number, r: number) => {
    k.add(new T.SphereGeometry(r, 42, 24), x, y + cy, z, "#cc647b", "pearl");
    for (let i = -2; i <= 2; i++) {
      const dy = i * r * 0.245;
      k.ring(
        x,
        y + cy + dy,
        z,
        Math.sqrt(r * r - dy * dy) + 0.0007,
        0.0033,
        i === 0 ? "#f7b890" : "#e3a6a7",
        i === 0 ? "lamp" : "body",
      );
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        g = new T.TorusGeometry(r + 0.001, 0.0018, 4, 38, Math.PI);
      g.rotateZ(-Math.PI / 2);
      g.rotateY(a);
      k.add(g, x, y + cy, z, "#e5a6ae");
    }
  };
  sphere(h * 0.285, 0.183);
  sphere(h * 0.603, 0.129);
  sphere(h * 0.795, 0.045);
  k.cyl(x, y + h * 0.7, z, 0.025, 0.016, h * 0.21, silver);
  k.cyl(x, y + h * 0.872, z, 0.012, 0.007, h * 0.14, "#b4bec8");
  k.cyl(x, y + h * 0.967, z, 0.006, 0.001, h * 0.066, "#e3a98f", "lamp");
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4;
    k.add(
      new T.SphereGeometry(0.028, 14, 10),
      x + 0.044 * Math.cos(a),
      y + 0.76 + i * 0.047,
      z + 0.044 * Math.sin(a),
      "#c37b89",
      "pearl",
    );
  }
}
function jinMao(k: CityKit) {
  const { x, z } = sites.jin,
    y = STREET,
    h = 420.5 * S;
  k.box(x, y + 0.037, z, 0.42, 0.074, 0.38, "#a5a9a1");
  let base = 0.073;
  const levels = [
    0.38, 0.245, 0.176, 0.133, 0.103, 0.086, 0.069, 0.063, 0.057, 0.049,
  ];
  levels.forEach((height, i) => {
    const radius = 0.184 - i * 0.012,
      g = new T.CylinderGeometry(radius * 0.98, radius, height, 8);
    g.rotateY(Math.PI / 8);
    k.add(
      g,
      x,
      y + base + height / 2,
      z,
      i % 2 ? "#6a858f" : "#728893",
      "glass",
      0,
      39,
      Math.max(3, Math.round(height * 44)),
    );
    k.cyl(
      x,
      y + base + 0.009,
      z,
      radius * 1.07,
      radius * 1.06,
      0.018,
      silver,
      "body",
      8,
    );
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4 + Math.PI / 8;
      k.box(
        x + Math.sin(a) * radius * 0.96,
        y + base + height * 0.52,
        z + Math.cos(a) * radius * 0.96,
        0.009,
        height * 1.02,
        0.013,
        "#ced1c5",
        "body",
        a,
      );
    }
    base += height;
  });
  k.cyl(x, y + base + 0.036, z, 0.085, 0.052, 0.072, "#c0c2ac", "body", 8);
  k.cyl(x, y + base + 0.09, z, 0.042, 0.019, 0.055, warm, "lamp", 8);
  const left = h - (base + 0.118);
  k.cyl(x, y + h - left / 2, z, 0.012, 0.002, left, "#e0bf91", "lamp", 8);
}
function financial(k: CityKit) {
  const { x, z } = sites.swfc,
    y = STREET,
    h = 492 * S;
  // Separate front and rear facades share an open trapezoidal portal through the crown.
  const outline = new T.Shape();
  outline.moveTo(-0.194, 0);
  outline.lineTo(0.194, 0);
  outline.lineTo(0.148, h);
  outline.lineTo(-0.148, h);
  outline.closePath();
  const hole = new T.Path(),
    top = h - 0.055,
    bot = h - 0.285;
  hole.moveTo(-0.108, top);
  hole.lineTo(0.108, top);
  hole.lineTo(0.068, bot);
  hole.lineTo(-0.068, bot);
  hole.closePath();
  outline.holes.push(hole);
  const g = new T.ExtrudeGeometry(outline, {
    depth: 0.135,
    bevelEnabled: false,
  });
  g.translate(0, 0, -0.0675);
  const att = g.getAttribute("position"),
    uv = g.getAttribute("uv");
  for (let i = 0; i < att.count; i++) {
    const px = att.getX(i),
      py = att.getY(i),
      pz = att.getZ(i);
    const depth = (1 - py / h) * 0.055;
    att.setZ(i, pz + (pz > 0 ? depth : -depth));
    uv.setXY(i, (px + 0.2) / 0.4, py / h);
  }
  g.computeVertexNormals();
  k.add(g, x, y, z, "#558094", "glass", -0.07, 15, 66);
  for (const sign of [-1, 1]) {
    k.beam(
      x + sign * 0.194,
      y,
      z + 0.12,
      x + sign * 0.148,
      y + h,
      z + 0.069,
      0.008,
      "#a7c4cc",
    );
    k.beam(
      x + sign * 0.108,
      y + top,
      z + 0.073,
      x + sign * 0.068,
      y + bot,
      z + 0.08,
      0.006,
      "#8ed5e4",
      "lamp",
    );
  }
  k.box(x, y + h - 0.012, z, 0.302, 0.016, 0.143, "#99cdd4", "lamp");
  k.box(x, y + 0.029, z, 0.44, 0.058, 0.34, "#99a8aa");
}
function twist(k: CityKit) {
  const { x, z } = sites.shanghai,
    y = STREET,
    h = 632 * S,
    n = 66,
    rings = 64;
  const pt = (i: number, t: number) => {
    const a = (i / n) * Math.PI * 2,
      rot = t * 2.06 + 0.27;
    const rad =
      (0.217 - 0.075 * t + 0.014 * Math.sin(t * Math.PI)) *
      (1 + 0.155 * Math.cos(3 * a) + 0.025 * Math.sin(a * 6));
    return new T.Vector3(
      x + rad * Math.cos(a + rot) + 0.044 * t,
      y + h * t + Math.pow(t, 17) * (0.054 * Math.cos(a - 0.42) - 0.051),
      z + rad * Math.sin(a + rot),
    );
  };
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  for (let j = 0; j <= rings; j++)
    for (let i = 0; i <= n; i++) {
      const p = pt(i, j / rings);
      pos.push(p.x, p.y, p.z);
      uv.push(i / n, j / rings);
      if (i < n && j < rings) {
        const a = j * (n + 1) + i,
          b = a + n + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  k.add(g, 0, 0, 0, "#77a4ae", "glass", 0, 60, 86);
  for (let i = 0; i < n; i++) {
    const a = pt(i, 1),
      b = pt(i + 1, 1);
    k.rod(a, b, 0.0055, "#88d1e0", "lamp");
  }
  const center = new T.Vector3(x + 0.044, y + h - 0.082, z);
  const cap: number[] = [];
  for (let i = 0; i < n; i++)
    for (const p of [pt(i + 1, 1), center, pt(i, 1)]) cap.push(p.x, p.y, p.z);
  const roof = new T.BufferGeometry();
  roof.setAttribute("position", new T.Float32BufferAttribute(cap, 3));
  roof.computeVertexNormals();
  k.add(roof, 0, 0, 0, "#567886");
  for (const i of [0, 11, 22, 33, 44, 55])
    for (let j = 0; j < 22; j++) {
      k.rod(
        pt(i, j / 22),
        pt(i, (j + 1) / 22),
        i % 22 === 0 ? 0.0055 : 0.003,
        i % 22 === 0 ? "#78bec7" : "#b5c9ca",
        i % 22 === 0 ? "lamp" : "body",
      );
    }
  k.cyl(x, y + 0.022, z, 0.258, 0.245, 0.044, "#b5bcb6");
}
export function landmarks(k: CityKit) {
  pearl(k);
  jinMao(k);
  financial(k);
  twist(k);
}
