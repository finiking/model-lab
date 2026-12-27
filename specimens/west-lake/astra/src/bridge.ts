import * as T from 'three'
import {
  Workshop,
  mat,
  Pt,
  range,
  rnd,
  path,
  material,
  panel,
  TAU,
  surface,
} from './craft'
export const deckY = (x: number) => 2.68 + 3.83 * (1 - (x / 10.55) ** 2)
export const robe = [
  mat.silk,
  material('#849987'),
  material('#aea599'),
  material('#b57558'),
  material('#5b7280'),
  material('#d8c9a8'),
  material('#9c8877'),
]
export function figure(
  w: Workshop,
  x: number,
  y: number,
  z: number,
  size = 1,
  turn = 0,
  style = 0,
  act = 0,
) {
  const p = (u: number, h: number, v: number): Pt => [
    x + size * (u * Math.cos(turn) + v * Math.sin(turn)),
    y + h * size,
    z + size * (v * Math.cos(turn) - u * Math.sin(turn)),
  ]
  const cloth = robe[style % robe.length]
  for (const s of [-1, 1]) {
    w.oval(
      p(s * 0.105, 0.07, s * 0.07),
      [0.085 * size, 0.07 * size, 0.17 * size],
      mat.black,
      [0, turn, 0],
    )
    w.pole(
      p(s * 0.08, 0.1, s * 0.055),
      p(s * 0.06, 0.52, 0),
      0.076 * size,
      cloth,
    )
  }
  w.pole(p(0, 0.22, 0), p(0, 0.86, 0), 0.235 * size, cloth, 0.71)
  w.pole(p(0, 0.8, 0), p(0, 1.17, 0), 0.165 * size, cloth, 1.11)
  w.pole(p(0, 0.78, 0), p(0, 0.84, 0), 0.185 * size, mat.dark, 0.98)
  w.beam(
    p(-0.115, 1.2, 0.1),
    p(0.09, 0.88, 0.15),
    0.035 * size,
    0.026 * size,
    mat.ivory,
  )
  for (const s of [-1, 1]) {
    const el = p(s * 0.25, act ? 0.97 : 0.82, 0.03),
      hand = p(s * 0.19, act ? 1.12 : 0.74, act ? 0.39 : 0.13)
    w.pole(p(s * 0.14, 1.09, 0), el, 0.112 * size, cloth, 1.18)
    w.pole(el, hand, 0.105 * size, cloth, 0.92)
    w.oval(hand, [0.059 * size, 0.073 * size, 0.065 * size], mat.skin)
  }
  w.oval(p(0, 1.35, 0), [0.133 * size, 0.169 * size, 0.14 * size], mat.skin, [
    0,
    turn,
    0,
  ])
  for (const side of [-1, 1])
    w.oval(
      p(side * 0.058, 1.367, 0.128),
      [0.012 * size, 0.008 * size, 0.008 * size],
      mat.dark,
    )
  w.oval(
    p(0, 1.33, 0.133),
    [0.022 * size, 0.026 * size, 0.018 * size],
    mat.skin,
  )
  w.oval(
    p(0, 1.446, -0.01),
    [0.14 * size, 0.105 * size, 0.141 * size],
    mat.hair,
  )
  if (style % 3 === 0) {
    w.oval(
      p(0, 1.56, -0.05),
      [0.074 * size, 0.074 * size, 0.071 * size],
      mat.hair,
    )
    w.pole(p(-0.09, 1.57, -0.05), p(0.105, 1.56, -0.05), 0.012 * size, mat.gold)
  } else if (style % 3 === 1) {
    w.pole(p(0, 1.46, 0), p(0, 1.61, 0), 0.139 * size, mat.ink, 0.84)
    w.beam(
      p(-0.24, 1.5, -0.045),
      p(0.24, 1.5, -0.045),
      0.03 * size,
      0.045 * size,
      mat.ink,
    )
  } else
    w.pole(p(0, 1.45, 0), p(0, 1.62, 0), 0.27 * size, mat.matting, 0.07, 16)
}
export function lantern(
  w: Workshop,
  x: number,
  y: number,
  z: number,
  r = 0.29,
) {
  w.pole([x, y + r * 1.5, z], [x, y + r * 2.25, z], 0.021, mat.dark)
  w.oval([x, y, z], [r, r * 1.25, r], mat.lantern)
  for (const d of [-1, 1])
    w.pole(
      [x, y + d * r * 1.13 - 0.035, z],
      [x, y + d * r * 1.13 + 0.035, z],
      r * 0.68,
      mat.dark,
    )
  for (let j = 0; j < 8; j++) {
    const a = (j * TAU) / 8,
      pts: Pt[] = []
    for (let k = 0; k <= 6; k++) {
      const phi = -1.14 + (k * 2.28) / 6
      pts.push([
        x + r * 1.016 * Math.cos(phi) * Math.cos(a),
        y + r * 1.25 * Math.sin(phi),
        z + r * 1.016 * Math.cos(phi) * Math.sin(a),
      ])
    }
    path(w, pts, r * 0.03, mat.red, 5)
  }
  w.pole([x, y - r * 1.35, z], [x, y - r * 1.93, z], r * 0.085, mat.red, 0.62)
}
export function umbrella(
  w: Workshop,
  x: number,
  y: number,
  z: number,
  r: number,
  paper: T.Material,
  raise = 2.35,
) {
  w.pole([x, y, z], [x, y + raise + 0.46, z], 0.038, mat.bamboo)
  const h = y + raise
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU,
      b = ((k + 1) / 16) * TAU
    w.geo(
      surface(3, 2, (u, v) => {
        const t = a + (b - a) * v,
          rad = (1 - u) * r
        return [
          x + Math.cos(t) * rad,
          h +
            0.42 * (1 - (1 - u) ** 1.45) -
            0.065 * Math.sin(v * Math.PI) * (1 - u),
          z + Math.sin(t) * rad,
        ]
      }),
      paper,
    )
    w.pole(
      [x, h + 0.415, z],
      [x + Math.cos(a) * r, h, z + Math.sin(a) * r],
      0.014,
      mat.bamboo,
    )
  }
  w.oval([x, h + 0.45, z], [0.065, 0.07, 0.065], mat.dark)
}
export function bridge() {
  const life = new Workshop(),
    aw = new Workshop(),
    bw = new Workshop(),
    cross = new Workshop(),
    deck = new Workshop(),
    snow = new Workshop(),
    foundation = new Workshop(),
    piles = new Workshop()
  const makeSystem = (
    w: Workshop,
    nodes: number[][],
    lanes: number[],
    m: T.Material,
  ) => {
    for (const z of lanes) {
      for (let j = 1; j < nodes.length; j++) {
        const [x0, y0] = nodes[j - 1],
          [x1, y1] = nodes[j],
          dx = x1 - x0,
          dy = y1 - y0,
          len = Math.hypot(dx, dy),
          d = 0.28,
          ax = x0 - (d * dx) / len,
          ay = y0 - (d * dy) / len,
          bx = x1 + (d * dx) / len,
          by = y1 + (d * dy) / len
        // Relieve shoulders in the bearing face and leave a proud tenon at each end.
        const slope = Math.atan2(dy, dx),
          L = len + 2 * d,
          profile = [
            [-L / 2, -0.17],
            [-L / 2 + 0.23, -0.17],
            [-L / 2 + 0.23, -0.095],
            [-L / 2 + 0.57, -0.095],
            [-L / 2 + 0.57, -0.19],
            [L / 2 - 0.55, -0.19],
            [L / 2 - 0.55, -0.095],
            [L / 2 - 0.22, -0.095],
            [L / 2 - 0.22, -0.17],
            [L / 2, -0.17],
            [L / 2, 0.19],
            [-L / 2, 0.19],
          ]
        const s = new T.Shape(profile.map(([x, y]) => new T.Vector2(x, y)))
        const g = new T.ExtrudeGeometry(s, { depth: 0.31, bevelEnabled: false })
        g.translate(0, 0, -0.155)
        g.rotateZ(slope)
        g.translate((ax + bx) / 2, (ay + by) / 2, z)
        w.geo(g, m)
        for (const t of [0, 1]) {
          const px = t ? bx : ax,
            py = t ? by : ay
          w.box([px, py, z], [0.045, 0.31, 0.267], mat.end, [0, 0, slope])
        }
      }
    }
  }
  makeSystem(
    aw,
    [
      [-10.05, 1.37],
      [-3.62, 5.98],
      [3.62, 5.98],
      [10.05, 1.37],
    ],
    [-1.77, -0.59, 0.59, 1.77],
    mat.cedar,
  )
  makeSystem(
    bw,
    [
      [-10.02, 1.58],
      [-7.22, 4.14],
      [-1.25, 6.17],
      [1.25, 6.17],
      [7.22, 4.14],
      [10.02, 1.58],
    ],
    [-1.38, -0.195, 0.195, 1.38],
    mat.walnut,
  )
  for (const [x, y] of [
    [-9.94, 1.42],
    [-7.22, 3.77],
    [-3.62, 5.67],
    [-1.25, 6.08],
    [1.25, 6.08],
    [3.62, 5.67],
    [7.22, 3.77],
    [9.94, 1.42],
  ]) {
    cross.box([x, y, 0], [0.37, 0.37, 4.7], mat.aged)
    for (const s of [-1, 1]) {
      cross.box([x, y, s * 2.41], [0.26, 0.23, 0.24], mat.end)
      cross.box([x, y + 0.2, s * 1.99], [0.14, 0.29, 0.13], mat.light)
    }
  }
  for (let i = 0; i < 67; i++) {
    const x = -10.52 + ((i + 0.5) * 21.04) / 67,
      angle = Math.atan((-7.66 * x) / 10.55 ** 2)
    deck.box(
      [x, deckY(x), 0],
      [21.04 / 67 + 0.015, 0.17, 4.37],
      i % 5 === 0 ? mat.light : mat.cedar,
      [0, 0, angle],
    )
  }
  for (let i = 0; i < 22; i++) {
    const x = -10.5 + i,
      y = deckY(x)
    for (const sign of [-1, 1]) {
      const z = sign * 2.065,
        zOut = sign * 2.2
      deck.box([x, y + 0.61, z], [0.145, 1.18, 0.145], mat.red)
      deck.box([x, y + 1.17, z], [0.19, 0.09, 0.19], mat.light)
      deck.oval([x, y + 1.28, z], [0.106, 0.14, 0.106], mat.end)
      if (i === 21) continue
      const endY = deckY(x + 1)
      deck.beam([x, y - 0.14, z], [x + 1, endY - 0.14, z], 0.3, 0.2, mat.aged)
      deck.beam(
        [x, y + 1.05, zOut],
        [x + 1, endY + 1.05, zOut],
        0.096,
        0.115,
        mat.light,
      )
      deck.beam([x, y + 0.44, z], [x + 1, endY + 0.44, z], 0.1, 0.11, mat.red)
      for (const b of [0.23, 0.77]) {
        const yy = deckY(x + b)
        deck.beam(
          [x + b, yy + 0.44, z],
          [x + b, yy + 0.79, zOut],
          0.067,
          0.074,
          mat.red,
        )
        deck.beam(
          [x + b, yy + 0.79, zOut],
          [x + b + 0.09, yy + 1.03, zOut],
          0.065,
          0.073,
          mat.red,
        )
      }
      snow.beam(
        [x, y + 1.11, zOut],
        [x + 1, endY + 1.11, zOut],
        0.039,
        0.115,
        mat.snow,
      )
    }
  }
  for (let i = -9; i <= 9; i += 2) {
    const y = deckY(i)
    deck.box([i, y - 0.3, 0], [0.19, 0.25, 4.52], mat.dark)
    for (const z of [-1.76, 1.76]) {
      const arch =
        Math.abs(i) < 3.62 ? 5.98 : 5.98 - (Math.abs(i) - 3.62) * 0.717
      deck.box(
        [i, (y + arch) / 2 - 0.1, z],
        [0.19, Math.max(0.19, y - arch - 0.15), 0.21],
        mat.aged,
      )
    }
  }
  for (const [i, x, z, w, t] of [
    [0, -7.8, 0.75, 1, -0.6],
    [1, -6.95, 0.1, 0.98, 1.2],
    [2, -3.3, -0.48, 0.95, 2.4],
    [3, -0.95, 1.2, 1, 0.4],
    [4, 0.17, 1, 1, 2],
    [5, 3.6, -0.5, 0.99, 1.9],
    [6, 5.85, 0.76, 0.96, -1],
    [7, 7.4, -0.3, 1.03, -2],
  ])
    figure(life, x, deckY(x) + 0.13, z, w, t, i, i % 2)
  umbrella(life, -0.88, deckY(-0.88) + 0.15, 1.05, 0.77, mat.matting, 1.74)
  for (const sign of [-1, 1]) {
    for (let l = 0; l < 5; l++) {
      const width = 3.74 - l * 0.33,
        zD = 6.48 - l * 0.38,
        base = sign * (10.15 + 0.5)
      for (let ix = 0; ix < 3; ix++)
        for (let iz = 0; iz < 5; iz++) {
          foundation.box(
            [
              base + ((ix - 1) * width) / 3 + (l % 2 ? 0.08 : 0),
              -0.98 + l * 0.57,
              ((iz - 2) * zD) / 5,
            ],
            [width / 3 - 0.025, 0.546, zD / 5 - 0.034],
            [mat.stone, mat.stone2, mat.stone3][(ix * 3 + iz + l) % 3],
          )
        }
    }
    for (let ix = 0; ix < 3; ix++)
      for (let iz = 0; iz < 5; iz++) {
        const x = sign * (9.43 + ix * 1.15),
          z = (iz - 2) * 1.13,
          h = range(2.2, 2.52)
        piles.pole([x, -3.05, z], [x, -3.05 + h, z], 0.2, mat.aged, 0.96)
        piles.pole([x, -3.07, z], [x, -3.34, z], 0.2, mat.dark, 0.09)
      }
    for (let zi = 0; zi < 3; zi++)
      piles.box(
        [sign * 10.63, -1.34, (zi - 1) * 2],
        [3.62, 0.32, 0.38],
        mat.walnut,
      )
    for (let zi = 0; zi < 5; zi++)
      foundation.box(
        [sign * 10.65, 1.62, (zi - 2) * 0.98],
        [2.39, 0.46, 0.95],
        mat.stone2,
      )
  }
  return {
    life: life.finish(),
    A: aw.finish(),
    B: bw.finish(),
    cross: cross.finish(),
    deck: deck.finish(),
    snow: snow.finish(),
    abutment: foundation.finish(),
    piles: piles.finish(),
  }
}
