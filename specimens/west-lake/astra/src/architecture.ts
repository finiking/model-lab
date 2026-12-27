import * as T from 'three'
import {
  Workshop,
  mat,
  range,
  rnd,
  Pt,
  TAU,
  path,
  surface,
  material,
  texture,
  panel,
  random,
} from './craft'
import { figure, umbrella, lantern } from './bridge'
for (const m of [
  mat.tile,
  mat.tileTop,
  mat.snow,
  mat.matting,
  mat.paper,
  mat.red,
  mat.ivory,
  mat.silk,
])
  m.side = T.DoubleSide
function roof(
  w: Workshop,
  snow: Workshop,
  X: number,
  Y: number,
  Z: number,
  W: number,
  D: number,
  H: number,
) {
  const rx = W / 2,
    rz = D / 2,
    ridge = Math.max(rx - rz * 0.76, rx * 0.28)
  const e: Pt[] = [
      [-rx, 0, -rz],
      [rx, 0, -rz],
      [rx, 0, rz],
      [-rx, 0, rz],
    ],
    r: Pt[] = [
      [-ridge, H, 0],
      [ridge, H, 0],
      [ridge, H, 0],
      [-ridge, H, 0],
    ]
  for (let s = 0; s < 4; s++) {
    const k = (s + 1) % 4
    const pos = (u: number, t: number, lift = 0): Pt => {
      const ex = e[s][0] * (1 - t) + e[k][0] * t,
        ez = e[s][2] * (1 - t) + e[k][2] * t,
        xx = r[s][0] * (1 - t) + r[k][0] * t
      return [
        X + ex * (1 - u) + xx * u,
        Y +
          H * (u * 0.58 + u * u * 0.42) +
          0.42 * Math.abs(t * 2 - 1) ** 4 * (1 - u) ** 2 +
          lift,
        Z + ez * (1 - u),
      ]
    }
    w.geo(
      surface(9, 28, (u, t) => pos(u, t)),
      mat.tile,
    )
    snow.geo(
      surface(8, 30, (u, t) =>
        pos(
          0.07 + 0.92 * u + 0.017 * Math.sin(t * 32) * (1 - u),
          t,
          0.072 + 0.018 * Math.cos(t * 31),
        ),
      ),
      mat.snow,
    )
    const divisions = Math.ceil((s % 2 ? D : W) / 0.194)
    for (let j = 0; j <= divisions; j++) {
      const t = j / divisions,
        pts: Pt[] = [],
        wpts: Pt[] = []
      for (let l = 0; l <= 6; l++) {
        pts.push(pos(l / 6, t, 0.038))
        wpts.push(pos(l / 6, t, 0.08))
      }
      path(
        w,
        pts,
        s % 2 ? 0.055 : 0.066,
        j % 4 === 0 ? mat.tileTop : mat.tileEdge,
        7,
      )
      if (j % 3 !== 0) path(snow, wpts, 0.045, mat.snow, 5)
      const a = pos(0, t, 0.025),
        b = pos(0.043, t, 0.025)
      w.pole(a, b, 0.073, mat.tileEdge, 0.95, 8)
    }
    for (let v = 1; v < 6; v++) {
      const u = v / 6
      const pts: Pt[] = []
      for (let j = 0; j <= 12; j++) pts.push(pos(u, j / 12, 0.021))
      path(w, pts, 0.014, mat.tileDark)
    }
    const edge: Pt[] = []
    for (let j = 0; j <= 24; j++) edge.push(pos(0, j / 24, -0.03))
    path(w, edge, 0.095, mat.dark)
    const hip: Pt[] = []
    for (let j = 0; j <= 9; j++) hip.push(pos(j / 9, 0, 0.07))
    path(w, hip, 0.108, mat.tileTop)
    const tip = pos(0, 0, 0.1)
    path(
      w,
      [
        tip,
        [
          tip[0] + Math.sign(e[s][0]) * 0.15,
          tip[1] + 0.12,
          tip[2] + Math.sign(e[s][2]) * 0.17,
        ],
        [
          tip[0] + Math.sign(e[s][0]) * 0.22,
          tip[1] + 0.3,
          tip[2] + Math.sign(e[s][2]) * 0.2,
        ],
      ],
      0.068,
      mat.tileTop,
    )
  }
  w.box([X, Y + H + 0.09, Z], [2 * ridge, 0.21, 0.24], mat.tileDark)
  w.pole(
    [X - ridge, Y + H + 0.21, Z],
    [X + ridge, Y + H + 0.21, Z],
    0.105,
    mat.tileEdge,
  )
  for (const k of [-1, 1]) {
    const x = X + k * ridge
    path(
      w,
      [
        [x - k * 0.3, Y + H + 0.17, Z],
        [x + k * 0.17, Y + H + 0.31, Z],
        [x + k * 0.32, Y + H + 0.6, Z],
        [x + k * 0.26, Y + H + 0.7, Z],
      ],
      0.12,
      mat.tileTop,
    )
  }
}
function lattice(
  w: Workshop,
  x: number,
  y: number,
  z: number,
  width: number,
  h: number,
  lit: boolean,
) {
  w.box([x, y + h / 2, z], [width, h, 0.095], lit ? mat.glow : mat.paper)
  for (const s of [-1, 1])
    w.box(
      [x + s * width * 0.5, y + h / 2, z + 0.063],
      [0.072, h + 0.04, 0.09],
      mat.dark,
    )
  for (let i = 1; i <= 3; i++)
    w.box(
      [x - width / 2 + (width * i) / 4, y + h / 2, z + 0.062],
      [0.034, h, 0.04],
      mat.aged,
    )
  for (const f of [0, 0.14, 0.23, 0.74, 0.86, 1])
    w.box([x, y + h * f, z + 0.07], [width, 0.041, 0.053], mat.dark)
  w.box([x, y + 0.14 * h, z + 0.085], [width - 0.05, 0.23 * h, 0.04], mat.aged)
}
function bracket(w: Workshop, x: number, y: number, z: number) {
  w.box([x, y - 0.12, z], [0.35, 0.23, 0.34], mat.cedar)
  for (const a of [0, 1]) {
    const n = a ? 0.18 : 0.6
    w.box([x, y + 0.08, z], [n, 0.15, 0.79 - n + 0.14], mat.aged)
    for (const k of [-1, 1])
      w.box(
        [x + (a ? 0 : k * 0.23), y + 0.195, z + (a ? k * 0.25 : 0)],
        [0.19, 0.12, 0.21],
        mat.light,
      )
  }
  w.box([x, y + 0.31, z], [0.77, 0.13, 0.73], mat.cedar)
}
function table(w: Workshop, x: number, y: number, z: number) {
  w.box([x, y + 0.64, z], [0.95, 0.12, 0.68], mat.aged)
  for (const xx of [-0.37, 0.37])
    for (const zz of [-0.23, 0.23])
      w.box([x + xx, y + 0.29, z + zz], [0.095, 0.58, 0.095], mat.dark)
  w.oval([x, y + 0.79, z], [0.13, 0.13, 0.11], mat.silk)
  w.oval([x - 0.15, y + 0.81, z], [0.1, 0.036, 0.036], mat.silk, [0, 0, -0.4])
  for (const s of [-1, 1]) {
    w.pole(
      [x + s * 0.28, y + 0.7, z + 0.13],
      [x + s * 0.28, y + 0.78, z + 0.13],
      0.052,
      mat.ivory,
      1.3,
    )
    w.box([x + s * 0.76, y + 0.31, z], [0.42, 0.11, 0.38], mat.cedar)
    w.box([x + s * 0.76, y + 0.14, z], [0.19, 0.28, 0.19], mat.aged)
  }
}
export function buildings() {
  const w = new Workshop(),
    snow = new Workshop(),
    flags: T.Mesh[] = []
  const house = (X: number, Z: number, large: boolean) => {
    const y = 1.82,
      W = large ? 5.35 : 4.35,
      D = large ? 3.7 : 3.25,
      top = large ? 2.86 : 2.45
    w.box([X, y - 0.08, Z], [W + 0.48, 0.28, D + 0.57], mat.stone2)
    w.box([X, y + 0.12, Z], [W + 0.29, 0.14, D + 0.45], mat.aged)
    for (const xx of [-1, 0, 1])
      for (const zz of [-1, 1]) {
        const x = X + xx * W * 0.45,
          z = Z + zz * D * 0.45
        w.pole([x, y, z], [x, y + top, z], 0.137, mat.cedar)
        w.pole([x, y + 0.02, z], [x, y + 0.27, z], 0.195, mat.stone)
        bracket(w, x, y + top - 0.32, z)
      }
    const insideZ = Z - D * 0.4
    for (let i = 0; i < 5; i++)
      lattice(
        w,
        X + ((i - 2) * W) / 5.4,
        y + 0.24,
        insideZ,
        W / 5.6,
        top - 0.49,
        i % 2 === 0,
      )
    for (const a of [-1, 1]) {
      w.box(
        [X + a * W * 0.47, y + top * 0.52, Z - D * 0.13],
        [0.1, top - 0.4, D * 0.56],
        mat.paper,
      )
      for (let s = 0; s < 6; s++)
        w.box(
          [X + a * W * 0.48, y + top * 0.52, Z - D * 0.4 + s * D * 0.1],
          [0.12, top - 0.4, 0.055],
          mat.dark,
        )
    }
    w.box([X, y + top, Z], [W + 0.6, 0.28, D + 0.55], mat.aged)
    table(w, X - W * 0.22, y + 0.23, Z + 0.18)
    table(w, X + W * 0.23, y + 0.23, Z + 0.22)
    for (const s of [-1, 1]) {
      lantern(w, X + s * W * 0.35, y + top - 0.68, Z + D * 0.51, 0.26)
      w.box(
        [X + s * W * 0.4, y + 0.49, Z + D * 0.48],
        [W * 0.17, 0.48, 0.11],
        mat.cedar,
      )
    }
    if (large) {
      roof(w, snow, X, y + top + 0.08, Z, W + 1.24, D + 1.12, 0.99)
      const yy = y + top + 0.52,
        w2 = W * 0.79,
        d2 = D * 0.77,
        h = 1.63
      w.box([X, yy, Z], [w2 + 0.69, 0.16, d2 + 0.7], mat.cedar)
      for (const s of [-1, 1]) {
        w.box([X + (s * w2) / 2, yy + h * 0.52, Z], [0.12, h, d2], mat.paper)
        for (let j = -1; j <= 1; j++)
          w.box(
            [X + s * w2 * 0.51, yy + h * 0.51, Z + j * d2 * 0.39],
            [0.16, h, 0.13],
            mat.dark,
          )
      }
      for (let j = -2; j <= 2; j++) {
        lattice(
          w,
          X + (j * w2) / 5.05,
          yy + 0.13,
          Z + d2 * 0.48,
          w2 / 5.08,
          h - 0.23,
          j % 2 === 0,
        )
        lattice(
          w,
          X + (j * w2) / 5.05,
          yy + 0.13,
          Z - d2 * 0.48,
          w2 / 5.08,
          h - 0.23,
          false,
        )
      }
      for (const s of [-1, 1])
        for (const d of [-1, 1]) {
          w.pole(
            [X + s * w2 * 0.51, yy, Z + d * d2 * 0.5],
            [X + s * w2 * 0.51, yy + h, Z + d * d2 * 0.5],
            0.128,
            mat.cedar,
          )
          bracket(w, X + s * w2 * 0.51, yy + h - 0.16, Z + d * d2 * 0.5)
        }
      roof(w, snow, X, yy + h + 0.1, Z, w2 + 1.65, d2 + 1.32, 1.52)
      panel(
        w,
        '十 千 脚 店',
        [X, y + top - 0.19, Z + D * 0.54 + 0.15],
        2.45,
        0.49,
        '#e8c887',
        '#463a2c',
      )
    } else {
      roof(w, snow, X, y + top + 0.1, Z, W + 1.09, D + 1.0, 1.32)
      panel(
        w,
        '临 水 茶 坊',
        [X, y + top - 0.16, Z + D * 0.53 + 0.07],
        1.98,
        0.42,
        '#e9d0a4',
        '#384b43',
      )
    }
  }
  // Short cantilevered waterfront gallery with dressed pile heads, steps and furniture.
  for (const x of [9.38, 10.55, 11.75, 13.02])
    for (const z of [-5.94, -2.38]) {
      w.pole([x, -0.55, z], [x, 1.75, z], 0.15, mat.aged, 0.94)
      w.box([x, 1.55, z], [0.34, 0.26, 0.46], mat.dark)
    }
  for (let i = 0; i < 16; i++)
    w.box(
      [9.25 + i * 0.265, 1.74, -4.15],
      [0.253, 0.15, 4.32],
      i % 4 ? mat.aged : mat.cedar,
    )
  for (let i = 0; i < 5; i++) {
    w.box(
      [9.45 + i * 0.47, 1.27 + i * 0.095, -1.66],
      [0.49, 0.14, 0.73],
      mat.light,
    )
  }
  house(-13.1, -2.56, true)
  house(11.7, -4.14, false)
  for (const [X, Z, txt] of [
    [-15.8, 0.65, '酒'],
    [11.03, -1.36, '茶'],
  ] as const) {
    const y = 1.82
    w.pole([X, y, Z], [X, y + 4.51, Z], 0.075, mat.bamboo, 0.64)
    w.pole([X - 0.1, y + 4.38, Z], [X + 1.25, y + 4.38, Z], 0.045, mat.bamboo)
    const tex = texture(128, 220, (c) => {
      c.fillStyle = '#dcd5ba'
      c.fillRect(0, 0, 128, 220)
      c.fillStyle = '#355760'
      c.fillRect(0, 0, 128, 21)
      c.fillRect(0, 196, 128, 24)
      c.strokeStyle = '#4d7274'
      c.lineWidth = 3
      c.strokeRect(8, 25, 112, 165)
      c.font = 'bold 91px "Songti SC",serif'
      c.fillStyle = '#324e58'
      c.textAlign = 'center'
      c.fillText(txt, 64, 139)
    })
    const mm = material('#ffffff', tex)
    mm.side = T.DoubleSide
    const mesh = new T.Mesh(new T.PlaneGeometry(0.89, 1.55, 8, 14), mm)
    mesh.position.set(X + 0.63, y + 3.51, Z + 0.05)
    flags.push(mesh)
  }
  // Approach stalls, paper parasols, merchandise and visitors.
  for (const [x, z, kind] of [
    [-13, 2.0, 0],
    [12.8, 2.0, 1],
    [-16.1, 3.1, 2],
  ]) {
    const y = 1.88
    umbrella(
      w,
      x - 0.15,
      y,
      z - 0.3,
      1.13,
      [mat.matting, mat.red, mat.ivory][kind],
      2.06,
    )
    w.box([x, y + 0.71, z], [1.73, 0.14, 0.79], mat.cedar)
    for (const a of [-0.63, 0.63])
      for (const b of [-0.26, 0.26])
        w.box([x + a, y + 0.34, z + b], [0.1, 0.68, 0.1], mat.aged)
    for (let i = 0; i < 5; i++) {
      const xp = x + (i - 2) * 0.26
      w.oval(
        [xp, y + 0.92, z],
        [0.112, 0.155, 0.105],
        i % 2 ? mat.silk : mat.stone2,
      )
      w.pole([xp, y + 1.02, z], [xp, y + 1.1, z], 0.051, mat.dark, 1.25)
    }
    figure(w, x + 0.48, y, z - 0.67, 0.94, range(-0.5, 0.6), kind + 1)
  }
  figure(w, -10.98, 2.12, 1.18, 0.94, -1, 4)
  figure(w, 13.8, 1.86, 0.38, 0.92, 0.6, 3)
  figure(w, 12.8, 2.05, -2.7, 0.92, 1, 1, 1)
  return { buildings: w.finish(), roofSnow: snow.finish(), flags }
}
export function landscapeBase() {
  const w = new Workshop(),
    ground = new Workshop(),
    section = new Workshop(),
    frost = new Workshop()
  const sediment = texture(384, 320, (c) => {
    const rand = random(118),
      g = c.createLinearGradient(0, 0, 0, 320)
    g.addColorStop(0, '#747054')
    g.addColorStop(0.12, '#85795b')
    g.addColorStop(0.48, '#887c66')
    g.addColorStop(0.66, '#757464')
    g.addColorStop(1, '#777465')
    c.fillStyle = g
    c.fillRect(0, 0, 384, 320)
    for (let j = 0; j < 85; j++) {
      const y = rand() * 320,
        th = 0.4 + rand() * 3.1,
        phase = rand() * 9
      c.beginPath()
      c.moveTo(0, y)
      for (let x = 0; x <= 390; x += 5)
        c.lineTo(
          x,
          y + 3 * Math.sin(x * 0.017 + phase) + 4 * Math.sin(x * 0.008 + phase),
        )
      c.lineTo(389, y + th)
      for (let x = 389; x >= 0; x -= 5)
        c.lineTo(
          x,
          y +
            th +
            3 * Math.sin(x * 0.017 + phase) +
            4 * Math.sin(x * 0.008 + phase),
        )
      c.closePath()
      c.fillStyle = j % 2 ? '#b1a58c35' : '#615e5045'
      c.fill()
    }
    for (let j = 0; j < 9000; j++) {
      c.fillStyle = j % 2 ? '#403d3529' : '#d1c5ab2e'
      c.fillRect(
        rand() * 384,
        rand() * 320,
        0.5 + rand() * 2,
        0.5 + rand() * 1.5,
      )
    }
    for (let j = 0; j < 150; j++) {
      const x = rand() * 384,
        y = rand() * 320,
        r = rand() * 4.8 + 0.7
      c.fillStyle = ['#6b6c5c', '#9d9680', '#b1a790', '#726b5b'][j % 4]
      c.beginPath()
      c.ellipse(x, y, r, r * 0.58, 0.3 - rand() * 0.6, 0, TAU)
      c.fill()
    }
    for (let j = 0; j < 25; j++) {
      let x = rand() * 384,
        y = 0
      c.beginPath()
      c.moveTo(x, 0)
      for (let k = 0; k < 5; k++) {
        x += rand() * 7 - 4
        y += rand() * 5.5
        c.lineTo(x, y)
      }
      c.strokeStyle = '#56543ec0'
      c.lineWidth = 0.9
      c.stroke()
    }
  })
  const cutSoil = material('#d4c9b4', sediment)
  const lawn = texture(200, 200, (c) => {
    const r = random(538)
    c.fillStyle = '#aaa181'
    c.fillRect(0, 0, 200, 200)
    for (let i = 0; i < 8000; i++) {
      const x = r() * 200,
        y = r() * 200
      c.strokeStyle = ['#7c82694a', '#e3d4a84d', '#9e957b70'][i % 3]
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + r() * 3, y + r() * 2)
      c.stroke()
    }
  })
  mat.grass.map = lawn
  mat.grass.color.set('#acae8b')
  // Five stepped mouldings surround a recessed, solid rosewood display case.
  for (const [y, h, dx, dz, m] of [
    [-3.62, 0.22, 36.9, 17.8, mat.dark],
    [-3.46, 0.17, 37.27, 18.13, mat.roseEdge],
    [-3.29, 0.23, 37.03, 17.94, mat.rose],
    [-3.13, 0.065, 37.1, 17.99, mat.gold],
    [-2.95, 0.3, 36.88, 17.82, mat.rose],
    [-2.765, 0.079, 36.94, 17.89, mat.roseEdge],
  ] as const)
    w.box([0, y, 0], [dx, h, dz], m)
  w.box([0, -2.71, 0], [36.58, 0.11, 17.55], mat.soil)
  // Bank blocks terminate before the exposed abutment, leaving a readable section.
  for (const sign of [-1, 1]) {
    const left = sign < 0
    const x = sign * 15.89
    ground.box([x, -0.492, -0.04], [4.72, 4.35, 17.32], mat.soil)
    ground.box([x, 1.7, -0.04], [4.76, 0.17, 17.32], mat.grass)
    ground.box([sign * 11.94, -0.49, -4.91], [3.23, 4.37, 7.58], mat.earth)
    ground.box([sign * 11.94, 1.7, -4.91], [3.27, 0.16, 7.58], mat.grass)
    ground.box([sign * 12.63, -0.49, 0.76], [1.82, 4.37, 4.22], mat.earth)
    ground.box([sign * 12.62, 1.71, 0.76], [1.88, 0.16, 4.23], mat.grass)
    for (let i = 0; i < 10; i++) {
      const z = -7.8 + i * 1.72
      for (let j = 0; j < 3; j++) {
        const x0 = sign * (14.28 + (j % 2) * 0.07)
        if (z < 2.7) continue
        ground.box(
          [x0, 0.09 + j * 0.48, z],
          [1.52, 0.45, 1.64],
          j % 2 ? mat.stone : mat.stone3,
        )
      }
    }
    for (let j = 0; j < 5; j++)
      for (let k = 0; k < 4; k++) {
        const x = sign * (13.04 - j * 0.52)
        ground.box(
          [x, 1.67 + j * 0.165, k * 0.72 - 1.09],
          [0.58, 0.26, 0.7],
          (k + j) % 3 ? mat.stone2 : mat.stone,
        )
      }
    for (let i = 0; i < 12; i++) {
      const z = -7.8 + i * 1.49,
        x = sign * (10.33 + 0.26 * Math.sin(i))
      if (z > -0.9) continue
      ground.rock(
        [x, 0.71, z],
        [0.47, 0.83, 0.8],
        [mat.stone3, mat.moss, mat.stone][i % 3],
        [0, rnd(), rnd() * 0.28],
      )
    }
    for (let i = 0; i < 75; i++) {
      const xx = sign * range(14.04, 18.1),
        z = range(-8.36, 8.34)
      if (Math.abs(z) < 1.9) continue
      ground.rock(
        [xx, 1.8, z],
        [range(0.08, 0.31), range(0.035, 0.12), range(0.1, 0.31)],
        i % 3 ? mat.moss : mat.stone3,
        [0, rnd() * 5, 0],
      )
    }
    for (let j = 0; j < 7; j++)
      ground.box(
        [sign * (13.9 + j * 0.58), 1.82, 0.14],
        [0.547, 0.09, 2.77],
        j % 2 ? mat.stone : mat.stone2,
      )
    // A saw cut through the front bank exposes stratified sediment and embedded cobbles.
    ground.put(new T.PlaneGeometry(4.73, 4.38), cutSoil, [x, -0.49, 8.627])
    ground.put(
      new T.PlaneGeometry(17.31, 4.38),
      cutSoil,
      [x - sign * 2.366, -0.49, -0.04],
      [1, 1, 1],
      [0, (-sign * Math.PI) / 2, 0],
    )
    for (let n = 0; n < 15; n++)
      ground.rock(
        [x + range(-2.2, 2.2), range(-2.48, 1.32), 8.642],
        [range(0.045, 0.13), range(0.026, 0.063), 0.033],
        n % 3 ? mat.earth : mat.stone3,
        [0, 0, range(-0.3, 0.3)],
      )
    for (let j = 0; j < 5; j++)
      for (let k = 0; k < 4; k++)
        if ((j + k) % 5 !== 1)
          frost.box(
            [sign * (13.04 - j * 0.52), 1.822 + j * 0.165, k * 0.72 - 1.09],
            [0.53, 0.037, 0.67],
            mat.snow,
          )
    const dust = texture(126, 384, (c) => {
      const r = random(755)
      c.clearRect(0, 0, 126, 384)
      const n = (x: number, y: number) =>
        0.45 * Math.sin(x * 0.084 + y * 0.031) +
        0.28 * Math.cos(y * 0.093 - x * 0.043) +
        0.19 * Math.cos(y * 0.152 + x * 0.117) +
        0.12 * Math.sin(x * 0.225 + y * 0.17)
      const im = c.createImageData(126, 384)
      for (let yy = 0; yy < 384; yy++)
        for (let xx = 0; xx < 126; xx++) {
          const i = (yy * 126 + xx) * 4,
            t = n(xx, yy) + r() * 0.16 + 0.12
          im.data[i] = 219 + r() * 10
          im.data[i + 1] = 227 + r() * 8
          im.data[i + 2] = 220 + r() * 8
          im.data[i + 3] = 255 * Math.max(0, Math.min(1, t * 4.3))
        }
      c.putImageData(im, 0, 0)
    })
    const snowbank = material('#ffffff', dust)
    snowbank.transparent = true
    snowbank.depthWrite = false
    frost.put(
      new T.PlaneGeometry(4.72, 17.25),
      snowbank,
      [x, 1.806, -0.04],
      [1, 1, 1],
      [-Math.PI / 2, 0, 0],
    )
    // Exposed row of waterfront piles on each side, with a stone-capped timber grillage.
    for (let k = 0; k < 4; k++)
      for (let j = 0; j < 2; j++) {
        const xp = sign * (10.75 + k * 0.69),
          zp = 3.3 + j * 1.02
        section.pole([xp, -2.7, zp], [xp, -0.23, zp], 0.18, mat.aged, 0.91)
        section.pole([xp, -0.3, zp], [xp, -0.21, zp], 0.19, mat.end)
      }
    for (let j = 0; j < 2; j++)
      section.box(
        [sign * 11.78, -0.1, 3.3 + j * 1.03],
        [3.1, 0.32, 0.4],
        mat.walnut,
      )
    for (let l = 0; l < 3; l++)
      for (let k = 0; k < 3; k++)
        section.box(
          [sign * (10.87 + k * 0.93), 0.25 + l * 0.5, 3.73 - l * 0.16],
          [0.91, 0.47, 2.02 - l * 0.26],
          (k + l) % 2 ? mat.stone : mat.stone2,
        )
    if (left) {
      for (let i = 0; i < 8; i++) {
        const a = -16.3 + i * 0.56
        ground.box([a, 1.91, 6.35], [0.52, 0.16, 1.3], mat.stone)
      }
    }
  }
  // Brass survey plate and engraved scale divisions on the long front rail.
  w.box([0, -3.28, 9.006], [7.74, 0.57, 0.075], mat.gold)
  panel(
    w,
    '汴 京 虹 橋    ·    壹 比 壹 佰',
    [0, -3.28, 9.051],
    7.55,
    0.45,
    '#d4b789',
    '#4e4938',
  )
  for (const s of [-1, 1])
    for (let i = 0; i < 31; i++) {
      w.box(
        [s * (4.36 + i * 0.41), -3.26, 8.978],
        [0.025, i % 5 === 0 ? 0.19 : 0.095, 0.019],
        mat.gold,
      )
    }
  return {
    plinth: w.finish(),
    banks: ground.finish(),
    section: section.finish(),
    bankSnow: frost.finish(),
  }
}
