import {
  T,
  V,
  PI,
  abs,
  sin,
  cos,
  group,
  box,
  egg,
  mesh,
  tube,
  stick,
  cyl,
  lathe,
  tor,
  sign,
  std,
  bake,
  surface,
  stone,
  granite,
  trim,
  ivory,
  tile,
  coal,
  red,
  timber,
  jade,
  gold,
  brass,
  lamp,
  silk,
  Obj,
  Mat,
} from './art'
const wall = std(0xffb63b, 0.87, 0, stone),
  bronze = std(0x436259, 0.53, 0.48, stone),
  copper = std(0x96542c, 0.51, 0.38),
  windowMat = std(0xffbc5c, 0.74, 0, { emissive: 0xff8a21, emissiveIntensity: 0.58 })
const sides = [-1, 1]
export function lantern(g: Obj, x: number, y: number, z: number, s = 1) {
  const p = group(g, x, y, z)
  p.scale.setScalar(s)
  cyl(p, timber, 0, 0.56, 0, 0.022, 0.022, 0.59)
  egg(p, silk, 0, 0, 0, 0.32, 0.39, 0.32)
  for (let k = -4; k <= 4; k++)
    tor(
      p,
      k % 4 === 0 ? gold : red,
      0,
      k * 0.075,
      0,
      0.321 * Math.sqrt(1 - ((k * 0.075) / 0.4) ** 2),
      0.011,
      16,
    )
  for (let k of sides) cyl(p, brass, 0, k * 0.375, 0, 0.17, 0.17, 0.066)
  cyl(p, silk, 0, -0.56, 0, 0.067, 0.093, 0.31)
  cyl(p, gold, 0, -0.49, 0, 0.075, 0.075, 0.04)
}
export function stoneLight(g: Obj, x: number, y: number, z: number, s = 1) {
  let p = group(g, x, y, z)
  p.scale.setScalar(s)
  lathe(
    p,
    trim,
    0,
    0,
    0,
    [
      [0.43, 0],
      [0.41, 0.12],
      [0.29, 0.17],
      [0.28, 0.25],
      [0.16, 0.33],
      [0.13, 0.73],
      [0.24, 0.8],
      [0.36, 0.84],
      [0.4, 0.95],
      [0, 0.95],
    ],
    8,
  )
  box(p, lamp, 0, 1.18, 0, 0.42, 0.48, 0.42)
  for (let i of sides) for (let j of sides) box(p, granite, i * 0.218, 1.18, j * 0.218, 0.082, 0.52, 0.082)
  for (let j of sides) box(p, granite, 0, 1.18, 0.22 * j, 0.028, 0.5, 0.04)
  lathe(
    p,
    granite,
    0,
    1.4,
    0,
    [
      [0, 0],
      [0.51, 0],
      [0.54, 0.07],
      [0.36, 0.13],
      [0.19, 0.27],
      [0.1, 0.32],
      [0.14, 0.36],
      [0.085, 0.45],
      [0, 0.51],
    ],
    8,
  )
}
function roof(g: Obj, w: number, d: number, y: number, rise: number, ridge: number, up: number) {
  const top = y + rise
  tile.side = T.DoubleSide
  for (let f = 0; f < 4; f++) {
    const a = group(g)
    a.rotation.y = (f * PI) / 2
    let W = f % 2 ? d : w,
      D = f % 2 ? w : d,
      R = f % 2 ? 0 : ridge,
      L = f % 2 ? ridge : 0
    const path = (u: number, v: number) => {
      const k = 2 * u - 1,
        edge = abs(k) ** 5
      return V(
        k * (R + (W - R) * v),
        top - rise * (v * 1.72 - 0.72 * v * v) + up * edge * v ** 2.7,
        L + (D - L) * v,
      )
    }
    let face = surface(36, 12, path, true)
    mesh(a, face, tile)
    for (let j = 0, n = Math.ceil(W * 10); j <= n; j++) {
      let u = j / n,
        pts = Array.from({ length: 7 }, (_, i) => path(u, i / 6))
      tube(a, j === n ? coal : tile, pts, j === n ? 0.123 : 0.045, 10, 5)
      let end = pts[6]
      stick(a, coal, end, end.clone().add(V(0, -0.02, 0.12)), 0.086, 0.085)
      if (j % 2 === 0)
        stick(a, brass, end.clone().add(V(0, -0.02, 0.121)), end.clone().add(V(0, -0.02, 0.14)), 0.041)
    }
    for (let [h, r, m] of [
      [-0.07, 0.115, coal],
      [-0.2, 0.065, red],
      [-0.28, 0.037, brass],
    ] as [number, number, Mat][]) {
      tube(
        a,
        m,
        Array.from({ length: 27 }, (_, i) => path(i / 26, 1).add(V(0, h, 0))),
        r,
        36,
      )
    }
    for (let j = 0; j < 4; j++) {
      let p = path(1, 1 - j * 0.071)
      cyl(a, coal, p.x, p.y + 0.16, p.z, 0.06, 0.115, 0.27, 6)
      egg(a, brass, p.x, p.y + 0.32, p.z, 0.063, 0.08, 0.064, true)
    }
    const e = path(1, 1)
    tube(a, coal, [e, e.clone().add(V(0.18, 0.22, 0.12)), e.clone().add(V(0.35, 0.59, 0.2))], 0.073, 6)
    egg(a, gold, e.x + 0.35, e.y + 0.59, e.z + 0.2, 0.085, 0.095, 0.085, true)
  }
  box(g, timber, 0, y - 0.18, 0, w * 1.77, 0.14, d * 1.74)
  box(g, coal, 0, top + 0.065, 0, ridge * 2 + 0.22, 0.25, 0.32)
  box(g, brass, 0, top + 0.196, 0, ridge * 2, 0.033, 0.27)
  if (ridge > 0.1)
    for (let s of sides) {
      const p = group(g, s * ridge, top, 0)
      p.rotation.y = s === 1 ? 0 : PI
      tube(p, coal, [V(-0.35, 0.09), V(0.08, 0.22), V(0.26, 0.57), V(0.22, 0.8), V(0.1, 0.86)], 0.129, 12)
      tube(p, brass, [V(-0.35, 0.21), V(0, 0.36), V(0.12, 0.65)], 0.04, 8)
      egg(p, brass, 0.04, 0.49, 0.12, 0.071, 0.071, 0.041)
    }
  else
    lathe(
      g,
      brass,
      0,
      top,
      0,
      [
        [0.27, 0],
        [0.17, 0.23],
        [0.22, 0.32],
        [0.12, 0.45],
        [0, 0.86],
      ],
      10,
    )
}
function bracket(g: Obj, x: number, y: number, z: number) {
  for (let j = 0; j < 3; j++) {
    let a = y + j * 0.14
    box(g, j === 1 ? jade : red, x, a, z + 0.1 * j, 0.41 + j * 0.32, 0.14, 0.65 + j * 0.27)
    for (let s of sides)
      box(g, j === 1 ? gold : timber, x + s * (0.14 + j * 0.16), a + 0.086, z + 0.28 * j, 0.14, 0.14, 0.2)
  }
}
function hall(g: Obj, x: number, y: number, z: number, pavilion = 0) {
  let p = group(g, x, y, z)
  p.scale.y = pavilion ? 0.96 : 0.837
  let w = pavilion ? 3 : 6.3,
    d = pavilion ? 2.65 : 3.45,
    h = pavilion ? 3 : 3.45,
    bays = pavilion ? 3 : 7
  box(p, granite, 0, 0.23, 0, 2 * w + 1.55, 0.46, 2 * d + 1.64)
  box(p, trim, 0, 0.48, 0, 2 * w + 1.76, 0.16, 2 * d + 1.84)
  box(p, wall, 0, h / 2 + 0.47, -0.4, 2 * w - 0.31, h - 0.18, 2 * d - 0.61)
  for (let i = 0; i <= bays; i++) {
    const X = w * ((i / bays) * 2 - 1),
      W = (2 * w) / bays
    for (let k of sides) {
      const Z = k * d
      cyl(p, red, X, h / 2 + 0.48, Z, 0.126, 0.17, h, 12)
      lathe(
        p,
        trim,
        X,
        0.53,
        Z,
        [
          [0.27, 0],
          [0.29, 0.11],
          [0.19, 0.18],
          [0.18, 0.29],
        ],
        10,
      )
      for (let yy of [0.86, h - 0.2, h]) cyl(p, brass, X, yy, Z, 0.18, 0.18, 0.076)
      bracket(p, X, h - 0.014, Z)
    }
    if (i < bays && (pavilion ? i === 1 : i > 0 && i < 6)) {
      let xx = X + W / 2
      box(p, timber, xx, 1.83, d - 0.64, W, 2.68, 0.17)
      for (let s of sides) {
        let xx2 = xx + W * 0.22 * s
        box(p, windowMat, xx2, 2.18, d - 0.54, 0.38 * W, 1.47, 0.04)
        for (let j = -2; j <= 2; j++) box(p, timber, xx2 + j * 0.07 * W, 2.18, d - 0.5, 0.038, 1.56, 0.05)
        for (let j = -3; j <= 3; j++) box(p, timber, xx2, 2.18 + j * 0.215, d - 0.48, 0.38 * W, 0.046, 0.061)
        box(p, red, xx2, 1.01, d - 0.527, W * 0.37, 0.65, 0.09)
        box(p, timber, xx2, 1.01, d - 0.46, W * 0.28, 0.49, 0.052)
        egg(p, gold, xx + 0.095 * s, 1.48, d - 0.395, 0.056, 0.055, 0.049, true)
      }
    }
  }
  for (let i of sides) {
    for (let j = -1; j <= 1; j++) {
      cyl(p, red, w * i, 2, j * d * 0.52, 0.13, 0.17, 3)
      bracket(p, w * i, h, j * d * 0.52)
    }
    box(p, timber, 0, h - 0.1, d * i, w * 2 + 0.48, 0.52, 0.39)
    box(p, jade, 0, h + 0.25, d * i, w * 2 + 1.66, 0.17, 0.74)
    box(p, brass, 0, h + 0.32, d * i, w * 2 + 1.66, 0.042, 0.78)
    box(p, timber, w * i, h + 0.2, 0, 0.62, 0.42, d * 2)
    for (let k = 0; k < (pavilion ? 1 : 3); k++)
      lantern(p, i * (w - 0.15 - k * 1.56), h - 0.66, d + 0.73, pavilion ? 0.82 : 1.03)
  }
  let base = h + 0.77
  roof(p, w + 1.41, d + 1.38, base, pavilion ? 1.26 : 1.65, w * 0.83, pavilion ? 0.8 : 0.94)
  let W = w - 0.95,
    D = d - 1.09
  box(p, pavilion ? red : wall, 0, base + 1.27, 0, W * 2, 2.46, D * 2)
  for (let s of sides) {
    box(p, timber, 0, base + 1.52, D * s, W * 2 + 0.12, 1.64, 0.1)
    for (let i = -6; i <= 6; i++)
      box(p, i % 3 ? red : brass, (i * W) / 6, base + 1.57, D * s, 0.112, 1.43, 0.27)
    for (let i = -3; i <= 3; i++) bracket(p, (i * W) / 3, base + 2.02, D * s)
    box(p, jade, 0, base + 2.28, D * s, W * 2 + 0.8, 0.19, 0.73)
  }
  if (!pavilion) {
    sign(p, '三祖殿', 3.34, 1.06, 0, base + 1.76, D + 0.36)
    sign(p, '天然禅寺', 3.17, 0.99, 0, h - 0.14, d + 0.36)
  } else sign(p, pavilion < 0 ? '钟楼' : '鼓楼', 1.64, 0.63, 0, h - 0.16, d + 0.37)
  roof(
    p,
    W + 1.56,
    D + 1.34,
    base + 2.77,
    pavilion ? 1.73 : 2.17,
    pavilion ? 0 : W * 0.72,
    pavilion ? 0.86 : 1.18,
  )
}
export function rail(g: Obj, x: number, z: number, X: number, Z: number, y: number, n: number, s = 1) {
  let dir = V(X - x, 0, Z - z),
    l = dir.length() / n,
    p = group(g, x, y, z)
  p.rotation.y = -Math.atan2(Z - z, X - x)
  for (let i = 0; i <= n; i++) {
    const t = i * l
    lathe(
      p,
      ivory,
      t,
      0,
      0,
      [
        [0.22, 0],
        [0.22, 0.14],
        [0.14, 0.21],
        [0.13, 0.88],
        [0.19, 0.93],
        [0.19, 1.02],
        [0.11, 1.05],
        [0.163, 1.17],
        [0, 1.36],
      ],
      4,
    ).rotation.y = PI / 4
    if (i === n) break
    box(p, ivory, t + l / 2, 0.845, 0, l, 0.118, 0.157)
    box(p, trim, t + l / 2, 0.235, 0, l, 0.16, 0.16)
    box(p, ivory, t + l / 2, 0.49, 0, l, 0.42, 0.092)
    for (let j of sides) {
      const mx = t + l / 2
      tube(
        p,
        trim,
        [
          V(mx, 0.44, 0.055),
          V(mx + j * l * 0.18, 0.61, 0.055),
          V(mx + j * l * 0.29, 0.49, 0.055),
          V(mx + j * l * 0.2, 0.431, 0.055),
        ],
        0.026,
        10,
        4,
      )
    }
  }
  p.scale.set(1, s, s)
}
export function bridge(g: Obj) {
  let p = group(g, -4.91, 0, -2.46)
  p.rotation.y = 0.13
  let L = 4.22
  const deck = (x: number) => 0.43 + 1.27 * (1 - (x / L) ** 2)
  const under = (x: number) => -0.85 + 2.18 * Math.sqrt(Math.max(0, 1 - (x / 3.49) ** 2))
  for (let i = 0; i < 34; i++) {
    const x = -L + (i * L) / 17,
      X = x + L / 17,
      shape = new T.Shape()
    shape.moveTo(x, under(x))
    shape.lineTo(X, under(X))
    shape.lineTo(X, deck(X))
    shape.lineTo(x, deck(x))
    shape.closePath()
    mesh(
      p,
      new T.ExtrudeGeometry(shape, {
        depth: 1.51,
        bevelThickness: 0.013,
        bevelSize: 0.012,
        bevelSegments: 1,
      }),
      i % 3 ? trim : ivory,
      0,
      0,
      -0.75,
    )
    box(p, ivory, (x + X) / 2, deck((x + X) / 2) + 0.01, 0, X - x + 0.006, 0.105, 1.86).rotation.z =
      Math.atan2(deck(X) - deck(x), X - x)
  }
  for (let j of sides) {
    let z = 0.814 * j
    for (let i = 0; i <= 12; i++) {
      let x = L * (i / 6 - 1),
        y = deck(x),
        x2 = x + L / 6
      lathe(
        p,
        ivory,
        x,
        y,
        z,
        [
          [0.16, 0],
          [0.13, 0.13],
          [0.11, 0.68],
          [0.17, 0.73],
          [0.16, 0.82],
          [0.093, 0.86],
          [0.139, 0.95],
          [0, 1.11],
        ],
        6,
      )
      if (i < 12)
        for (let h of [0.21, 0.651]) stick(p, ivory, V(x, y + h, z), V(x2, deck(x2) + h, z), 0.071, 0.071, 8)
      if (i < 12)
        for (let k of [1, 2]) {
          let X = x + (L * k) / 18
          cyl(p, trim, X, deck(X) + 0.42, z, 0.04, 0.049, 0.43, 6)
        }
    }
    tube(
      p,
      ivory,
      Array.from({ length: 25 }, (_, i) =>
        V(3.49 * cos((PI * i) / 24), -0.85 + 2.18 * sin((PI * i) / 24), z),
      ),
      0.121,
      28,
    )
  }
}
export const incense = V(-1.49, 2.98, -6.25)
function burner(g: Obj) {
  let p = group(g, incense.x, 1.38, incense.z)
  lathe(
    p,
    trim,
    0,
    0,
    0,
    [
      [0.92, 0],
      [0.87, 0.13],
      [0.79, 0.19],
      [0, 0.19],
    ],
    8,
  )
  for (let j = 0; j < 3; j++) {
    let a = group(p)
    a.rotation.y = (j * PI * 2) / 3
    tube(a, bronze, [V(0, 0.16, 0.58), V(0, 0.26, 0.52), V(0, 0.58, 0.59), V(0, 0.85, 0.43)], 0.102)
  }
  lathe(
    p,
    bronze,
    0,
    0,
    0,
    [
      [0, 0.57],
      [0.45, 0.59],
      [0.68, 0.78],
      [0.75, 1.11],
      [0.67, 1.33],
      [0.78, 1.39],
      [0.78, 1.48],
      [0.63, 1.48],
      [0, 1.41],
    ],
    36,
  )
  for (let [y, r] of [
    [0.76, 0.665],
    [1.26, 0.705],
    [1.45, 0.78],
  ])
    tor(p, brass, 0, y, 0, r, 0.027)
  for (let j of sides)
    tube(
      p,
      bronze,
      [V(0.64 * j, 0.97), V(1.02 * j, 1.22), V(j, 1.73), V(0.85 * j, 1.7), V(0.8 * j, 1.52)],
      0.079,
    )
  tor(p, brass, 0, 1.027, 0.731, 0.184, 0.032).rotation.x = 0
  for (let i = -3; i <= 3; i++)
    stick(p, copper, V(i * 0.068, 1.44), V(i * 0.086, 1.94 + 0.06 * cos(i)), 0.018)
}
export function temple(root: Obj) {
  const g = group(root)
  box(g, granite, -1, 0.27, -14.18, 32, 2.22, 17.5)
  box(g, trim, -1, 1.27, -14.18, 32.4, 0.22, 17.8)
  box(g, granite, -1, 1.62, -14.38, 17, 0.48, 12)
  box(g, ivory, -1, 1.865, -14.38, 17.1, 0.091, 12.2)
  hall(g, -1, 1.91, -14.83)
  for (let i = 0; i < 8; i++) box(g, trim, -1, 1.37 + i * 0.13, -7.94 - i * 0.25, 5.35, 0.26, 0.26)
  for (let i = 0; i < 9; i++) box(g, trim, -0.45, -0.04 + i * 0.16, -2.93 - 0.261 * i, 3.05, 0.28, 0.31)
  box(g, granite, -0.45, -0.23, -3.65, 3.11, 1.26, 2.88)
  for (let j of sides) {
    let p = group(g, -0.6 + j * 12.2, 1.38, -9.96)
    p.rotation.y = -j * 0.28
    hall(p, 0, 0, 0, j)
    let c = group(g, j * 11.87, 0.45, 0.56)
    c.rotation.y = PI / 2
    for (let i = -3; i <= 3; i++) {
      cyl(c, red, i * 2, 1.52, 0, 0.119, 0.15, 3.04)
      lantern(c, i * 2, 2.42, -j * 0.57, 0.75)
    }
    box(c, wall, 0, 1.42, 1.42 * j, 13.1, 2.84, 0.18)
    box(c, timber, 0, 2.91, 0, 13.25, 0.32, 1)
    roof(c, 7, 2.03, 3.36, 1.33, 5.9, 0.52)
    box(g, granite, j * 12.5, -0.5, 1, 7.3, 1.92, 16)
    box(g, trim, j * 12.5, 0.38, 1, 7.53, 0.18, 16)
    rail(g, -0.51 + j * 1.96, -5.52, j * 8.7, -5.52, 1.38, 6, 0.83)
    rail(g, j * 8.87, -0.7, j * 8.87, 8, 0.47, 7)
    rail(g, -1 + j * 3.04, -8.31, -1 + j * 8.23, -8.31, 1.91, 4, 0.8)
    for (let x of [2.15, 7.63]) stoneLight(g, -0.38 + j * x, 1.38, -5.89, 0.93)
    stoneLight(g, j * 8.9, 0.46, -1, 1.21)
  }
  box(g, granite, 0, -0.68, -4.86, 18, 2.06, 1.31)
  box(g, ivory, 0, 0.34, -4.86, 18.02, 0.12, 1.39)
  rail(g, 1.26, -4.32, 8.97, -4.32, 0.41, 6, 0.71)
  bridge(g)
  burner(g)
  // Terraced approach in front of the pool continues down into forest.
  box(g, granite, 0, -0.65, 10.21, 25, 2.08, 3.44)
  box(g, trim, 0, 0.394, 10.16, 25, 0.19, 3.48)
  rail(g, -8.71, 8.54, 8.71, 8.54, 0.495, 16, 0.79)
  for (let j of sides) {
    for (let i = 0; i < 4; i++) stoneLight(g, j * (1.82 + 2.15 * i), 0.48, 8.99, 0.69)
    box(g, wall, j * 8.15, 1.26, 11.37, 11, 0.0 + 1.67, 0.3)
    box(g, coal, j * 8.15, 2.16, 11.37, 11.23, 0.19, 0.67)
    box(g, timber, j * 8.15, 2.01, 11.37, 11.17, 0.09, 0.44)
    for (let i = 0; i <= 6; i++) box(g, timber, j * (2.65 + i * 1.83), 1.28, 11.37, 0.16, 1.64, 0.42)
    for (let i = 0; i < 80; i++)
      stick(g, tile, V(j * (2.61 + i * 0.14), 2.26, 11.01), V(j * (2.61 + i * 0.14), 2.26, 11.72), 0.061)
    box(g, granite, j * 7.86, -1.21, 13.56, 10.48, 2.56, 4.51)
  }
  for (let i = 0; i < 13; i++) box(g, trim, 0, 0.37 - 0.16 * i, 12.05 + i * 0.35, 5.46, 0.231, 0.38)
  for (let j of sides) {
    let gate = group(g, j * 5.7, 1.37, -6.89)
    for (let i = -2; i <= 2; i++) {
      let a = group(gate, i * 1.39, 0.01)
      for (let n = 0; n < 3; n++) box(a, granite, 0, 0.002, n * 0.811 - 0.82, 1.36, 0.024, 0.79)
    }
  }
  for (let s of sides) {
    let x = -1 + s * 3.13
    for (let z of [-8.86, -8.09]) stoneLight(g, x, 1.417, z, 0.78)
  }
  bake(g)
}
