import * as T from "three";
import {
  Part,
  Surface,
  V,
  TAU,
  rng,
  pick,
  mat,
  tex,
  plain,
  masonry,
  retainingStone,
  frieze,
  gold,
  brass,
  glass,
  flame,
  jewel,
  timber,
  deep,
  paint,
  batter,
} from "./maker";
import {
  terraces as w,
  core as r,
  crown as g,
  pilgrim,
  chorten,
  groundHeight,
} from "./ground";
export let assemblyCount = 0,
  windowCount = 0;
const cream = ["#d8cdb7", "#d7c9ae", "#cebea2", "#d5c4a8", "#ded3bf"];
const red = ["#943b2b", "#953f2f", "#923a2b", "#863928"];
const silk = mat("#ffffff", {
  map: tex(128, 64, (c) => {
    c.fillStyle = "#dbbf8d";
    c.fillRect(0, 0, 128, 64);
    for (let i = 0; i < 128; i += 8) {
      c.fillStyle = ["#b35343", "#547279", "#e8ce9f", "#c39a50"][(i / 8) % 4];
      c.fillRect(i, 41, 8, 19);
    }
    c.fillStyle = "#603a30";
    c.fillRect(0, 34, 128, 4);
    c.fillRect(0, 59, 128, 3);
  }),
});
const mandala = mat("#fff", {
  map: tex(256, 256, (c) => {
    c.fillStyle = "#412722";
    c.fillRect(0, 0, 256, 256);
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 119);
    g.addColorStop(0, "#8b6031");
    g.addColorStop(0.55, "#6b382e");
    g.addColorStop(1, "#30231f");
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    c.translate(128, 128);
    for (let ring = 0; ring < 5; ring++) {
      c.strokeStyle = ["#9b7543", "#48655c", "#a67b48", "#556d5e", "#a48156"][
        ring
      ];
      c.lineWidth = 1.5;
      let radius = 20 + ring * 19;
      c.beginPath();
      c.arc(0, 0, radius, 0, TAU);
      c.stroke();
      for (let i = 0; i < 16; i++) {
        c.save();
        c.rotate((i * TAU) / 16);
        c.beginPath();
        c.ellipse(0, -radius, 3 + ring * 1.25, 7 + ring * 1.1, 0, 0, TAU);
        c.stroke();
        c.restore();
      }
    }
    c.strokeStyle = "#d2a350";
    c.strokeRect(-123, -123, 246, 246);
    c.strokeRect(-117, -117, 234, 234);
  }),
});
export const windowLight = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  uniforms: { level: { value: 0 } },
  vertexShader:
    "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader:
    "varying vec2 v;uniform float level;void main(){vec2 a=abs((v-.5)*2.);float halo=1.-smoothstep(.28,1.,length(a));gl_FragColor=vec4(1.,.48,.16,halo*level);}",
});
function windows(
  p: Part,
  x: number,
  y: number,
  z: number,
  width: number,
  h: number,
  yaw: number,
  rich: boolean,
  shade: boolean,
) {
  windowCount++;
  const at = (
    n: number,
    up: number,
    out: number,
    ww: number,
    hh: number,
    dd: number,
    m: T.Material,
    color: T.ColorRepresentation = 0xffffff,
    rx = 0,
  ) =>
    p.put(
      "box",
      x + n * Math.cos(yaw) + out * Math.sin(yaw),
      y + up,
      z - n * Math.sin(yaw) + out * Math.cos(yaw),
      ww,
      hh,
      dd,
      m,
      color,
      rx,
      yaw,
    );
  const P = (a: number, b: number, c: number) =>
    V(
      x + a * Math.cos(yaw) + c * Math.sin(yaw),
      y + b,
      z - a * Math.sin(yaw) + c * Math.cos(yaw),
    );
  const glow = new Surface(),
    wide = width * 1.22,
    tall = h * 1.12;
  glow.quad(
    P(-wide, -tall, 0.045),
    P(wide, -tall, 0.045),
    P(wide, tall, 0.045),
    P(-wide, tall, 0.045),
  );
  p.geo(glow.geometry(), windowLight);
  const surround = new Surface();
  surround.quad(
    P(-width * 0.59, -h * 0.54, 0.016),
    P(width * 0.59, -h * 0.54, 0.016),
    P(width * 0.48, h * 0.5, 0.016),
    P(-width * 0.48, h * 0.5, 0.016),
    "#ffffff",
  );
  p.geo(surround.geometry(), deep);
  at(0, 0, 0, width * 0.86, h, 0.085, deep, "#a29b95");
  at(
    0,
    -0.012,
    0.048,
    width * 0.7,
    h * 0.77,
    0.026,
    glass,
    pick(["#fff0d7", "#b4a9a1", "#d6c1a6", "#897f79"]),
  );
  at(0, -0.015, 0.069, width * 0.055, h * 0.78, 0.035, plain, "#5d4433");
  at(0, h * 0.14, 0.07, width * 0.72, 0.029, 0.03, plain, "#73503a");
  at(0, h * 0.51, 0.04, width * 1.14, h * 0.11, 0.19, deep);
  at(
    0,
    h * 0.6,
    0.05,
    width * 1.24,
    h * 0.068,
    0.21,
    rich ? brass : plain,
    rich ? "#ecd6a4" : "#998b77",
  );
  if (shade) {
    at(0, h * 0.39, 0.16, width * 1.13, h * 0.27, 0.12, silk, 0xffffff);
  }
  if (rich) {
    at(0, -h * 0.53, 0.03, width * 1.08, 0.05, 0.13, brass);
  }
}
export function fortress(
  p: Part,
  x: number,
  y: number,
  z: number,
  width: number,
  h: number,
  d: number,
  rows: number,
  isRed = false,
  style = 0,
) {
  assemblyCount++;
  let t = Math.min(0.31, h * 0.072),
    top = y + h,
    tw = width - 2 * t,
    td = d - 2 * t;
  if (!isRed && y < 6.3) {
    let low = y;
    for (const dx of [-0.48, 0.48])
      for (const dz of [-0.48, 0.48])
        low = Math.min(low, groundHeight(x + width * dx, z + d * dz));
    if (y - low > 0.14)
      batter(
        p,
        x,
        low - 0.14,
        z,
        width + 0.18,
        y - low + 0.16,
        d + 0.18,
        0.08,
        "#d2c2a9",
        retainingStone,
      );
  }
  batter(p, x, y, z, width, h, d, t, isRed ? pick(red) : pick(cream));
  p.box(x, top - 0.085, z, tw + 0.09, 0.29, td + 0.09, frieze);
  p.box(x, top - 0.274, z, tw + 0.12, 0.064, td + 0.12, deep);
  p.box(x, top + 0.105, z, tw + 0.19, 0.085, td + 0.19, plain, "#c3ac8c");
  p.box(
    x,
    top + 0.16,
    z,
    tw + 0.1,
    0.055,
    td + 0.1,
    masonry,
    isRed ? "#b08e73" : "#b9aa8c",
  );
  // Raised parapets enclose the packed-earth roof and cast an eave shadow.
  for (const sign of [-1, 1]) {
    p.box(
      x,
      top + 0.206,
      z + sign * (td / 2 - 0.065),
      tw,
      0.15,
      0.13,
      plain,
      isRed ? "#a28a6a" : "#beaf96",
    );
    p.box(
      x + sign * (tw / 2 - 0.065),
      top + 0.206,
      z,
      0.13,
      0.15,
      td,
      plain,
      isRed ? "#a28a6a" : "#beaf96",
    );
  }

  for (let side = 0; side < 4; side++) {
    const ang = (side * Math.PI) / 2;
    const sn = Math.sin(ang),
      cs = Math.cos(ang),
      W = side % 2 ? d : width,
      D = side % 2 ? width : d;
    const cols = Math.max(1, Math.floor((W - 0.4) / (isRed ? 0.78 : 0.9))),
      usableW = W - t * 2 - 0.56;
    for (let k = 0; k < rows; k++) {
      const yy = 0.45 + ((k + 0.52) * (h - 0.9)) / rows;
      const face = D / 2 - (t * yy) / h;
      for (let i = 0; i < cols; i++) {
        const n = ((i + 0.5 - cols / 2) * usableW) / cols,
          wide = Math.min(0.61, (usableW / cols) * 0.55),
          wh = Math.min(0.8, ((h - 0.65) / rows) * 0.65);
        windows(
          p,
          x + cs * n + sn * (face + 0.024),
          y + yy,
          z - sn * n + cs * (face + 0.024),
          wide,
          wh,
          ang,
          (isRed && k === rows - 1 && i % 3 === 0) || style === 2,
          k === rows - 1 && i % 3 !== 1 && cols > 2,
        );
      }
    }
    let discs = Math.floor((W - 2 * t) / 0.57);
    for (let j = 0; j < discs; j++) {
      let n = (j + 0.5 - discs / 2) * 0.55,
        face = D / 2 - t + 0.065;
      p.put(
        "bead",
        x + cs * n + sn * face,
        top - 0.075,
        z - sn * n + cs * face,
        0.046,
        0.052,
        0.029,
        brass,
        "#f0cb84",
        0,
        ang,
      );
    }
    for (const sign of [-1, 1]) {
      const n = sign * (W / 2 - t - 0.08);
      p.put(
        "box",
        x + cs * n + sn * (D / 2 - t - 0.06),
        top + 0.24,
        z - sn * n + cs * (D / 2 - t - 0.06),
        0.2,
        0.17,
        0.21,
        plain,
        isRed ? "#b38d68" : "#c3b297",
        0,
        ang,
      );
    }
  }
}
const panel = mat("#fff", {
  map: tex(128, 256, (c) => {
    c.fillStyle = "#945037";
    c.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = ["#c3a052", "#517a75", "#a54836", "#294f62"][i % 4];
      c.fillRect(i * 16, 0, 14, 256);
    }
    c.strokeStyle = "#dec391";
    c.lineWidth = 3;
    c.strokeRect(10, 8, 108, 238);
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(64, 38 + i * 58);
      c.rotate(Math.PI / 4);
      c.strokeRect(-14, -14, 28, 28);
      c.restore();
    }
  }),
});
function court() {
  batter(w, -0.5, 5.72, 2.37, 11.1, 0.71, 3.5, 0.1, "#c5b59b");
  w.box(-0.5, 6.455, 2.37, 10.91, 0.09, 3.32, masonry, "#bd9d7e");
  for (let i = 0; i < 13; i++)
    w.box(-5.5 + i * 0.82, 6.51, 3.87, 0.68, 0.12, 0.13, plain, "#cbb99a");
  for (let i = 0; i < 20; i++)
    pilgrim(w, (rng() - 0.5) * 8, 6.505, 3.06 + rng() * 0.69, 0.23);
  chorten(w, -5.38, 6.46, 3.21, 0.51);
}
function palaceMasses() {
  court();
  const whiteBlocks = [
    [-9.5, 2.7, -0.2, 6.2, 3.1, 3.6, 2],
    [-11.55, 2.12, 1.05, 3.8, 2.89, 2.74, 2],
    [-8.45, 4.15, -0.73, 6.6, 3.65, 3.85, 3],
    [-6.49, 5.8, -1.58, 4.76, 3.3, 3.1, 2],
    [-10.24, 4.74, -2.15, 3.15, 2.49, 2.78, 2],
    [-11.75, 2.55, -3.23, 3.5, 2.49, 2.05, 2],
    [-7.89, 3.9, 2, 4.9, 2.71, 2.12, 2],
    [-9.3, 3.3, 2.67, 3.9, 2.38, 1.56, 2],
    [7.35, 4.4, -1, 8.2, 3.49, 4.51, 3],
    [7.65, 6.45, -1.62, 6.7, 3.56, 3.68, 3],
    [7.6, 8.22, -2.05, 5.1, 2.53, 3.08, 2],
    [11.18, 3.12, 0.1, 4.72, 3.28, 3.12, 2],
    [12.75, 2.49, 1.4, 2.62, 2.88, 2.19, 2],
    [9.05, 4.1, 1.39, 6.63, 2.75, 2.22, 2],
    [7.0, 5.35, 2.36, 4.12, 2.28, 1.76, 2],
    [11.19, 5.4, -2.43, 3.1, 2.52, 2.44, 2],
    [7.25, 4.0, -4.5, 4.58, 2.7, 2.1, 2],
    [-3.49, 5.84, -3.85, 6, 2.84, 2.26, 2],
    [0.77, 5.64, -4.48, 5.98, 2.7, 2.2, 2],
    [-0.15, 6.15, -0.4, 12.3, 1.68, 5.12, 1],
  ];
  for (const [x, y, z, a, h, d, n] of whiteBlocks)
    fortress(w, x, y, z, a, h, d, n);
  // The rear wing and western red mass form the enclosure. The southern cut stays fully open.
  fortress(r, -2.85, 7.56, -0.58, 7.35, 4.06, 4.07, 4, true);
  fortress(r, -0.1, 8.03, -2.55, 7.49, 4.08, 2.85, 4, true);
  fortress(r, -4.79, 7.15, -2.65, 3.88, 3.72, 2.78, 3, true);
  fortress(r, 3.63, 7.72, -2.17, 3.31, 3.59, 2.34, 3, true);
  fortress(r, -1.75, 7.15, 1.24, 5.46, 1.39, 1.62, 1, true);
  fortress(w, 3.04, 6.16, 1.3, 5.55, 1.69, 3.3, 1, false);
}
function lathe(
  p: Part,
  x: number,
  y: number,
  z: number,
  profile: number[][],
  m: T.Material,
  segments = 40,
) {
  const geo = new T.LatheGeometry(
    profile.map(([r, h]) => new T.Vector2(r, h)),
    segments,
  );
  geo.translate(x, y, z);
  p.geo(geo, m);
}
function stupa(x: number, y: number, z: number) {
  const p = r;
  assemblyCount++;
  for (const [i, width] of [1.89, 1.72, 1.57, 1.39].entries()) {
    p.box(
      x,
      y + 0.06 + i * 0.102,
      z,
      width,
      0.12,
      width * 0.8,
      i % 2 ? gold : brass,
    );
  }
  lathe(
    p,
    x,
    y + 0.4,
    z,
    [
      [0.59, 0],
      [0.64, 0.05],
      [0.66, 0.12],
      [0.55, 0.16],
      [0.49, 0.21],
      [0.52, 0.29],
      [0.65, 0.37],
      [0.72, 0.59],
      [0.69, 0.78],
      [0.59, 0.91],
      [0.42, 1],
      [0.34, 1.02],
      [0.34, 1.11],
      [0.41, 1.14],
      [0.4, 1.2],
    ],
    gold,
  );
  for (let i = 0; i < 20; i++) {
    let a = (i * TAU) / 20;
    p.put(
      "orb",
      x + 0.693 * Math.sin(a),
      y + 1.03,
      z + 0.693 * Math.cos(a),
      0.053,
      0.103,
      0.052,
      i % 3 ? jewel : brass,
    );
    p.put(
      "orb",
      x + 0.53 * Math.sin(a),
      y + 0.59,
      z + 0.53 * Math.cos(a),
      0.064,
      0.11,
      0.057,
      gold,
    );
  }
  p.box(x, y + 1.65, z, 0.65, 0.17, 0.65, gold);
  for (let i = 0; i < 13; i++) {
    let rad = 0.31 - i * 0.016;
    lathe(
      p,
      x,
      y + 1.72 + i * 0.059,
      z,
      [
        [rad, 0.0],
        [rad + 0.019, 0.022],
        [rad - 0.014, 0.051],
      ],
      gold,
      32,
    );
  }
  lathe(
    p,
    x,
    y + 2.48,
    z,
    [
      [0.1, 0],
      [0.11, 0.1],
      [0.39, 0.13],
      [0.36, 0.17],
      [0.2, 0.2],
      [0.1, 0.27],
      [0.07, 0.35],
      [0.02, 0.44],
    ],
    gold,
  );
  p.put("orb", x, y + 2.99, z, 0.07, 0.105, 0.07, jewel);
}
function hall() {
  const x = 3.04,
    z = 1.12,
    y = 7.96,
    h = 3.43,
    wd = 4.75,
    d = 3.15;
  assemblyCount += 9;
  r.box(x, y, z, wd + 0.25, 0.17, d + 0.15, brass);
  r.box(x, y + 0.12, z, wd, 0.115, d, plain, "#926443");
  r.box(x, y + h / 2, z - d / 2, wd, h, 0.18, deep);
  r.box(x - wd / 2, y + h / 2, z, 0.18, h, d, deep);
  for (let i = 0; i < 3; i++) {
    r.box(
      x + (i - 1) * 1.48,
      y + 1.89,
      z - d / 2 + 0.13,
      1.39,
      2.73,
      0.05,
      mandala,
    );
  }
  for (const xx of [-1, 1])
    for (const zz of [-1, 1]) {
      const bx = x + xx * (wd / 2 - 0.09),
        bz = z + zz * (d / 2 - 0.12);
      r.box(bx, y + 0.22, bz, 0.31, 0.3, 0.32, brass);
      r.put("round", bx, y + 1.72, bz, 0.11, 3.2, 0.11, timber);
      for (const yy of [0.4, 2.93, 3.05])
        r.box(bx, y + yy, bz, 0.31, 0.065, 0.31, gold);
      for (let i = 0; i < 3; i++)
        r.box(
          bx,
          y + 3.04 + i * 0.086,
          bz,
          0.4 + i * 0.25,
          0.09,
          0.37,
          i === 1 ? paint : timber,
        );
    }
  r.box(x, y + h, z, wd + 0.32, 0.19, d + 0.35, deep);
  r.box(x, y + h + 0.125, z, wd + 0.35, 0.065, d + 0.39, brass);
  r.box(x, y + h + 0.22, z, wd + 0.24, 0.14, d + 0.32, frieze);
  for (let i = 0; i < 9; i++) {
    r.box(x + (i - 4) * 0.52, y + h - 0.155, z, 0.11, 0.13, d, paint);
    r.box(
      x + (i - 4) * 0.52,
      y + h - 0.15,
      z + d * 0.52,
      0.2,
      0.16,
      0.13,
      brass,
    );
  }
  stupa(x + 0.03, y + 0.18, z + 0.11);
  for (let i = 0; i < 2; i++) {
    let bx = x + (i ? 1 : -1) * 1.58;
    r.box(bx, y + 2.43, z - 0.15, 0.34, 1.57, 0.055, panel);
    r.box(bx, y + 3.26, z - 0.15, 0.45, 0.09, 0.13, brass);
    for (let j = 0; j < 4; j++)
      r.beam(
        V(bx - 0.12 + j * 0.08, y + 1.66, z - 0.15),
        V(bx - 0.12 + j * 0.08, y + 1.45, z - 0.15),
        0.014,
        gold,
      );
  }
  for (let tier = 0; tier < 2; tier++) {
    let bz = z + 1.35 - tier * 0.35;
    for (let side of [-1, 1]) {
      let bx = x + side * 1.42;
      r.box(bx, y + 0.28 + tier * 0.15, bz, 1.24, 0.12, 0.23, deep);
      for (let i = 0; i < 6; i++) {
        let lx = bx + (i - 2.5) * 0.185,
          ly = y + 0.41 + tier * 0.15;
        r.put("round", lx, ly - 0.04, bz, 0.058, 0.085, 0.058, gold);
        r.put("orb", lx, ly + 0.045, bz, 0.038, 0.083, 0.038, flame);
      }
    }
  }
}
function finial(p: Part, x: number, y: number, z: number, s: number) {
  lathe(
    p,
    x,
    y,
    z,
    [
      [0.12 * s, 0],
      [0.16 * s, 0.055 * s],
      [0.1 * s, 0.11 * s],
      [0.09 * s, 0.18 * s],
      [0.145 * s, 0.23 * s],
      [0.14 * s, 0.38 * s],
      [0.1 * s, 0.42 * s],
      [0.16 * s, 0.46 * s],
      [0.145 * s, 0.49 * s],
      [0.06 * s, 0.52 * s],
      [0.045 * s, 0.67 * s],
      [0, 0.78 * s],
    ],
    gold,
    16,
  );
}
function gildedRoof(
  x: number,
  y: number,
  z: number,
  wd: number,
  d: number,
  h: number,
  principal = false,
) {
  assemblyCount += 3;
  const p = g,
    ridge = wd * 0.26;
  p.box(x, y + 0.21, z, wd * 0.65, 0.42, d * 0.64, timber);
  for (let i = 0; i < 5; i++)
    p.box(
      x + (i - 2) * wd * 0.106,
      y + 0.21,
      z + d * 0.324,
      0.065,
      0.36,
      0.055,
      gold,
    );
  p.box(x, y + 0.42, z, wd * 0.75, 0.1, d * 0.7, deep);
  for (let k = 0; k < 9; k++) {
    const px = x + (k - 4) * wd * 0.077;
    for (const sign of [-1, 1]) {
      const zz = z + sign * d * 0.333;
      p.box(px, y + 0.2, zz, 0.1, 0.3, 0.09, timber);
      p.box(px, y + 0.315, zz, 0.16, 0.07, 0.16, paint);
      p.box(px, y + 0.37, zz, 0.2, 0.04, 0.22, gold);
    }
  }

  const Y = y + 0.41,
    s = new Surface();
  const point = (side: number, u: number, v: number) => {
    let xx: number,
      zz: number,
      end = Math.abs(u * 2 - 1);
    if (side === 0 || side === 2) {
      xx = (u * 2 - 1) * (wd * 0.5 * (1 - v) + ridge * v);
      zz = (side === 0 ? 1 : -1) * d * 0.5 * (1 - v);
    } else {
      xx = (side === 1 ? 1 : -1) * (wd * 0.5 * (1 - v) + ridge * v);
      zz = (u * 2 - 1) * d * 0.5 * (1 - v);
    }
    const lift =
      (side % 2 ? 0.33 + 0.67 * end ** 3 : end ** 4) * h * 0.32 * (1 - v) ** 2;
    return V(x + xx, Y + h * (0.14 * v + 0.86 * v ** 1.78) + lift, z + zz);
  };
  for (let side = 0; side < 4; side++) {
    const cols = side % 2 ? 14 : 26;
    for (let j = 0; j < cols; j++) {
      const u = j / cols;
      for (let k = 0; k < 6; k++) {
        let v = k / 6,
          A = point(side, u, v),
          B = point(side, (j + 1) / cols, v),
          C = point(side, (j + 1) / cols, (k + 1) / 6),
          D = point(side, u, (k + 1) / 6);
        if (side === 0 || side === 1)
          s.quad(
            A,
            B,
            C,
            D,
            pick(["#e4c477", "#e1b563", "#e2bf72", "#dcb164"]),
          );
        else s.quad(B, A, D, C, "#d5ab61");
        if (k < 5 || j % 2 === 0) p.beam(A, D, 0.014, brass, "#f5d799");
      }
      let A = point(side, u, 0),
        B = point(side, (j + 1) / cols, 0);
      p.beam(A, B, 0.045, gold);
      A.y -= 0.082;
      B.y -= 0.082;
      p.beam(A, B, 0.048, deep);
      p.put("orb", A.x, A.y + 0.013, A.z, 0.045, 0.047, 0.045, brass);
    }
  }
  const surf = roofSkin;
  p.geo(s.geometry(), surf);
  p.beam(
    V(x - ridge - 0.04, Y + h, z),
    V(x + ridge + 0.04, Y + h, z),
    0.079,
    gold,
  );
  for (const sign of [-1, 1]) {
    const xx = x + sign * ridge;
    p.beam(V(xx, Y + h, z), V(xx + sign * 0.16, Y + h + 0.13, z), 0.058, gold);
    p.put("orb", xx + sign * 0.16, Y + h + 0.15, z, 0.071, 0.11, 0.067, gold);
    for (const zz of [-1, 1]) {
      const bx = x + (sign * wd) / 2,
        bz = z + (zz * d) / 2;
      p.beam(
        V(bx, Y + h * 0.3, bz),
        V(bx + sign * 0.1, Y + h * 0.49, bz + zz * 0.06),
        0.033,
        gold,
      );
    }
  }
  finial(p, x, Y + h + 0.04, z, principal ? 1.17 : 0.78);
}
const roofSkin = mat(0xffffff, {
  vertexColors: true,
  metalness: 0.42,
  roughness: 0.37,
  side: T.DoubleSide,
});
function dharma(x: number, y: number, z: number) {
  const p = g;
  assemblyCount += 3;
  const rad = 0.37;
  p.box(x, y + 0.05, z, 1.94, 0.08, 0.28, brass);
  const ring = new T.TorusGeometry(rad, 0.042, 8, 48);
  ring.translate(x, y + 0.55, z);
  p.geo(ring, gold);
  const inner = new T.TorusGeometry(rad * 0.83, 0.012, 5, 40);
  inner.translate(x, y + 0.55, z);
  p.geo(inner, gold);
  for (let i = 0; i < 8; i++) {
    let a = (i * TAU) / 8;
    p.beam(
      V(x, y + 0.55, z),
      V(x + Math.sin(a) * rad, y + 0.55 + Math.cos(a) * rad, z),
      0.022,
      gold,
    );
  }
  p.put("orb", x, y + 0.55, z, 0.075, 0.075, 0.055, jewel);
  p.beam(V(x, y, z), V(x, y + 0.29, z), 0.036, gold);
  for (const side of [-1, 1]) {
    let dx = x + side * 0.74;
    const at = (off: number, up: number) => V(dx + side * off, y + up, z);
    p.put("orb", dx, y + 0.27, z, 0.25, 0.12, 0.076, gold);
    p.beam(at(-0.15, 0.28), at(-0.26, 0.48), 0.065, gold);
    p.put("orb", dx - side * 0.28, y + 0.48, z, 0.13, 0.077, 0.061, gold);
    for (let k = 0; k < 2; k++) {
      const ox = k ? 0.13 : -0.13;
      p.beam(at(ox, 0.24), at(ox + 0.05, 0.085), 0.03, gold);
      p.beam(at(ox + 0.05, 0.085), at(ox - 0.09, 0.075), 0.026, gold);
    }
    for (const dz of [-0.045, 0.045]) {
      let a = at(-0.23, 0.53);
      a.z += dz;
      let b = at(-0.16, 0.71);
      b.z += dz * 2;
      p.beam(a, b, 0.018, gold);
      p.beam(b, at(-0.1, 0.77), 0.012, gold);
      p.beam(a.clone().lerp(b, 0.6), at(-0.26, 0.7), 0.012, gold);
    }
    p.put("orb", dx + side * 0.235, y + 0.34, z, 0.045, 0.085, 0.032, gold);
  }
}
export function createPalace() {
  palaceMasses();
  hall();
  gildedRoof(-4.75, 11.82, -0.96, 2.45, 1.72, 0.69);
  gildedRoof(-1.75, 11.82, -0.65, 3.27, 2.12, 0.96, true);
  gildedRoof(-0.47, 12.29, -2.65, 2.91, 1.88, 0.84, true);
  gildedRoof(2.06, 12.29, -2.52, 1.88, 1.51, 0.66);
  gildedRoof(3.06, 11.69, 1.12, 3.66, 2.7, 1.02, true);
  gildedRoof(3.65, 11.53, -1.82, 2.24, 1.63, 0.7);
  gildedRoof(-3.34, 12.29, -2.72, 2.1, 1.55, 0.66);
  dharma(2.95, 11.77, 2.62);
  for (const xx of [-5.85, 0.26]) finial(g, xx, 11.82, 1.14, 1.04);
  for (const xx of [0.86, 5.18]) finial(g, xx, 11.7, 2.62, 1.35);
}
// A painted timber gallery on the ceremonial front contrasts the rows of
// individual punched openings in the surrounding masonry.
export function galleries() {
  function gallery(
    p: Part,
    x: number,
    y: number,
    z: number,
    width: number,
    h: number,
    bays: number,
  ) {
    assemblyCount++;
    p.box(x, y + 0.03, z, width + 0.095, 0.11, 0.34, deep);
    p.box(x, y + 0.11, z + 0.03, width, 0.048, 0.36, brass);
    p.box(x, y + h * 0.52, z - 0.015, width * 0.985, h * 0.9, 0.15, deep);
    p.box(
      x,
      y + h * 0.53,
      z + 0.075,
      width * 0.96,
      h * 0.67,
      0.055,
      glass,
      "#b4a790",
    );
    for (let i = 0; i <= bays; i++) {
      let xx = x + (i / bays - 0.5) * width;
      p.box(xx, y + h * 0.53, z + 0.13, 0.072, h * 0.84, 0.13, timber);
      p.box(xx, y + h * 0.84, z + 0.15, 0.118, h * 0.13, 0.17, brass);
      if (i < bays) {
        let xc = xx + width / bays / 2;
        p.box(
          xc,
          y + h * 0.67,
          z + 0.13,
          width / bays,
          0.028,
          0.05,
          plain,
          "#654933",
        );
        p.box(
          xc,
          y + h * 0.5,
          z + 0.135,
          0.026,
          h * 0.64,
          0.055,
          plain,
          "#72543c",
        );
      }
    }
    for (const sign of [-1, 1])
      p.box(
        x + sign * (width / 2 + 0.055),
        y + h * 0.5,
        z + 0.055,
        0.13,
        h * 1.04,
        0.22,
        plain,
        "#392923",
      );
    p.box(x, y + h, z + 0.06, width + 0.31, 0.1, 0.41, deep);
    p.box(x, y + h + 0.063, z + 0.065, width + 0.23, 0.032, 0.42, brass);
    for (let i = 0; i < bays; i++) {
      const xx = x + ((i + 0.5) / bays - 0.5) * width;
      p.put(
        "box",
        xx,
        y + h - 0.075,
        z + 0.215,
        width / bays - 0.014,
        0.155,
        0.09,
        silk,
        0xffffff,
        -0.19,
      );
      p.put(
        "orb",
        xx + (width / bays) * 0.35,
        y + h - 0.18,
        z + 0.24,
        0.018,
        0.049,
        0.018,
        brass,
      );
    }
  }
  gallery(r, -2.87, 10.36, 1.39, 4.78, 0.66, 9);
  gallery(w, 7.6, 9.84, -0.61, 3.46, 0.56, 7);
  // Roof vents and covered stairheads interrupt the flat terrace silhouettes.
  for (const [x, y, z, wid, dep] of [
    [-10.56, 6.92, -1.9, 1.12, 0.82],
    [-8.8, 8.0, -1.84, 1.5, 0.9],
    [10.1, 8.05, -1.42, 1.13, 0.79],
    [8.82, 10.93, -2.57, 1.23, 0.81],
    [-6.54, 9.29, -1.67, 0.94, 0.74],
    [-2.47, 6.54, 2.76, 0.8, 0.6],
  ]) {
    const p = w;
    assemblyCount++;
    batter(p, x, y, z, wid, 0.42, dep, 0.03, "#cabea7");
    p.box(x, y + 0.425, z, wid + 0.09, 0.09, dep + 0.11, deep);
    p.box(x, y + 0.491, z, wid + 0.1, 0.044, dep + 0.12, plain, "#b9a688");
    p.box(x, y + 0.21, z + dep / 2, 0.24, 0.28, 0.036, deep);
  }
}
