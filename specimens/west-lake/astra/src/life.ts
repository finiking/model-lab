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
  cylinder,
} from './craft'
import { figure, lantern } from './bridge'
export function merchant() {
  const w = new Workshop(),
    mast = new Workshop(),
    oars = new Workshop(),
    mastX = 0.02,
    hingeZ = 1.02
  const hullMaterials = [mat.walnut, mat.aged, mat.cedar, mat.light, mat.dark]
  hullMaterials.forEach((m) => (m.side = T.DoubleSide))
  const profile = (t: number, u: number, sign: number): Pt => {
    const s = t * 2 - 1,
      wide = (0.1 + 0.91 * (1 - Math.abs(s) ** 2.56)) * (0.41 + 0.62 * u),
      sheer = 0.54 * Math.abs(s) ** 3.4 + 0.08 * s
    return [
      sign * wide,
      -0.32 + u * 0.98 + sheer * (0.36 + 0.64 * u),
      3.54 * s + (t - 0.5) * u * 0.58,
    ]
  }
  for (const sign of [-1, 1])
    for (let i = 0; i < 7; i++) {
      w.geo(
        surface(1, 24, (u, t) => profile(t, (i + u) / 7, sign)),
        hullMaterials[i % 3],
      )
      const pts: Pt[] = []
      for (let k = 0; k <= 25; k++) pts.push(profile(k / 25, (i + 1) / 7, sign))
      path(w, pts, i === 6 ? 0.064 : 0.021, i === 6 ? mat.light : mat.dark, 6)
    }
  for (const s of [-1, 1]) {
    const a = profile(s > 0 ? 1 : 0, 0, -1),
      b = profile(s > 0 ? 1 : 0, 1, -1),
      c = profile(s > 0 ? 1 : 0, 0, 1),
      d = profile(s > 0 ? 1 : 0, 1, 1)
    w.geo(
      surface(1, 1, (u, t) => [
        T.MathUtils.lerp(a[0], c[0], t) * (1 - u) +
          T.MathUtils.lerp(b[0], d[0], t) * u,
        T.MathUtils.lerp(a[1], b[1], u),
        T.MathUtils.lerp(a[2], b[2], u),
      ]),
      mat.walnut,
    )
  }
  for (let i = 0; i < 32; i++) {
    const t = (i + 0.5) / 32,
      [x, y, z] = profile(t, 0.86, 1)
    w.box(
      [0, y - 0.035, z],
      [x * 1.96, 0.083, 0.242],
      i % 4 === 0 ? mat.aged : mat.light,
    )
  }
  // Hooped bamboo mat cabin, rolled blinds, bench, freight and squared stern.
  const lo = -2.17,
    hi = 0.1,
    base = 0.67
  for (const z of [lo, lo + 0.6, hi - 0.6, hi]) {
    for (const s of [-1, 1])
      w.pole([s * 0.81, 0.52, z], [s * 0.81, base + 0.75, z], 0.045, mat.aged)
    w.box([0, base + 0.72, z], [1.69, 0.09, 0.085], mat.aged)
  }
  const hood = (u: number, t: number, offset = 0): Pt => {
    const a = (t * 0.93 + 0.035) * Math.PI
    return [
      Math.cos(a) * (0.99 + offset),
      base + 0.56 + Math.sin(a) * (0.71 + offset),
      lo - 0.14 + u * (hi - lo + 0.28),
    ]
  }
  w.geo(
    surface(10, 18, (u, t) => hood(u, t)),
    mat.matting,
  )
  for (let i = 0; i <= 12; i++) {
    const pts: Pt[] = []
    for (let j = 0; j <= 14; j++) pts.push(hood(i / 12, j / 14, 0.013))
    path(
      w,
      pts,
      i % 3 === 0 ? 0.039 : 0.013,
      i % 3 === 0 ? mat.aged : mat.bamboo,
      6,
    )
  }
  // A battened paper cabin has a central open bay and rolled bamboo screens.
  for (const s of [-1, 1]) {
    for (const z of [-1.85, -1.39, -0.49]) {
      w.box([s * 0.834, 1.06, z], [0.036, 0.47, 0.39], mat.paper)
      for (const q of [-0.18, 0, 0.18])
        w.box([s * 0.859, 1.06, z + q], [0.04, 0.5, 0.025], mat.dark)
      for (const h of [0.89, 1.15, 1.29])
        w.box([s * 0.865, h, z], [0.04, 0.025, 0.4], mat.dark)
    }
    lantern(w, s * 0.85, 1.2, 0.36, 0.135)
  }
  for (let j = 0; j < 4; j++) {
    const pts: Pt[] = []
    for (let k = 0; k <= 30; k++) {
      const a = (k * TAU) / 30,
        r = 0.123 + j * 0.027
      pts.push([
        0.37 + Math.cos(a) * r,
        0.72 + j * 0.013,
        2.34 + Math.sin(a) * r * 1.3,
      ])
    }
    path(w, pts, 0.018, mat.bamboo, 5)
  }
  for (const s of [-1, 1]) {
    w.box([s * 0.84, 0.89, -0.98], [0.07, 0.37, 2.31], mat.cedar)
    for (let j = 0; j < 12; j++)
      w.pole(
        [s * 0.9, 1.33, lo + j * 0.185],
        [s * 0.92, 1.12, lo + j * 0.185],
        0.021,
        mat.bamboo,
      )
  }
  for (const z of [1.97, 2.29, -2.46]) {
    w.oval([-0.37, 0.81, z], [0.3, 0.29, 0.27], mat.matting)
    w.pole([-0.37, 0.95, z], [-0.37, 1.01, z], 0.19, mat.bamboo)
  }
  w.pole([-0.5, 0.86, 2.78], [-0.5, 2.04, 2.78], 0.039, mat.dark)
  w.pole([-0.5, 2.04, 2.78], [0.21, 2.04, 2.78], 0.04, mat.aged)
  lantern(w, 0.14, 1.63, 2.78, 0.19)
  figure(w, 0.27, 0.66, 1.93, 0.83, Math.PI + 0.24, 1, 1)
  figure(w, 0.03, 0.72, -2.93, 0.93, 0.28, 2, 1)
  w.beam([-0.31, 1.42, -2.98], [0.96, -0.18, -4.27], 0.075, 0.07, mat.aged)
  w.beam([0.94, -0.16, -4.24], [1.29, -0.37, -4.71], 0.115, 0.25, mat.cedar)
  for (const s of [-1, 1]) {
    oars.beam(
      [s * 0.63, 0.93, 0.55],
      [s * 1.95, 0.14, -0.54],
      0.068,
      0.068,
      mat.light,
    )
    oars.beam(
      [s * 1.91, 0.16, -0.5],
      [s * 2.34, -0.02, -0.88],
      0.078,
      0.24,
      mat.aged,
    )
    w.pole([s * 0.91, 0.62, 0.32], [s * 0.91, 0.97, 0.32], 0.048, mat.dark)
  }
  w.box([mastX - 0.14, 1.18, hingeZ], [0.11, 1.12, 0.33], mat.dark)
  w.box([mastX + 0.14, 1.18, hingeZ], [0.11, 1.12, 0.33], mat.dark)
  w.pole([-0.25, 1.62, hingeZ], [0.25, 1.62, hingeZ], 0.084, mat.end)
  // The tall timber partner lets the lowered mast rest above the curved cabin.
  mast.pole([0, -0.28, 0], [0, 3.62, 0], 0.095, mat.light, 0.41)
  mast.pole([-0.06, 3.12, 0], [-0.06, 1.31, 0], 0.116, mat.matting, 0.68)
  for (const y of [1.47, 1.94, 2.42, 2.89])
    mast.pole([-0.06, y, 0], [-0.06, y + 0.047, 0], 0.114, mat.dark)
  mast.beam([-0.37, 3.18, 0.01], [0.38, 3.18, 0.01], 0.06, 0.07, mat.bamboo)
  mast.pole([0, 3.61, 0], [0, 3.81, 0], 0.052, mat.red, 0.4)
  path(
    mast,
    [
      [0, 3.55, 0],
      [0.18, 2.28, 0],
      [0.13, 0.64, 0],
      [0.03, 0, 0],
    ],
    0.012,
    mat.bamboo,
  )
  const ship = w.finish(),
    hinge = mast.finish()
  hinge.position.set(mastX, 1.62, hingeZ)
  hinge.scale.y = 1.48
  ship.add(hinge)
  const rowing = oars.finish()
  ship.add(rowing)
  return { ship, hinge, rowing }
}

export function botany() {
  const w = new Workshop(),
    snow = new Workshop()
  const leafMap = texture(64, 96, (c) => {
    c.clearRect(0, 0, 64, 96)
    c.fillStyle = '#fff'
    c.beginPath()
    c.moveTo(46, 2)
    c.bezierCurveTo(23, 16, 14, 55, 16, 92)
    c.bezierCurveTo(34, 68, 49, 40, 46, 2)
    c.fill()
    c.strokeStyle = '#a7ada0'
    c.lineWidth = 1.4
    c.beginPath()
    c.moveTo(46, 2)
    c.quadraticCurveTo(28, 49, 16, 92)
    c.stroke()
  })
  const leafm = ['#879957', '#a6ac6d', '#6a8658', '#acb57a', '#79915c'].map(
    (c) => {
      const m = material(c, leafMap)
      m.alphaTest = 0.45
      m.side = T.DoubleSide
      return m
    },
  )
  const leaf = new T.PlaneGeometry(1, 1)
  leaf.translate(0, -0.5, 0)
  const makeWillow = (
    X: number,
    Y: number,
    Z: number,
    S: number,
    reverse: number,
  ) => {
    const tr = (x: number, y: number, z: number): Pt => [
      X + x * S * reverse,
      Y + y * S,
      Z + z * S,
    ]
    const stem = (p: Pt[], r: number, ratio: number) => {
      const curve = new T.CatmullRomCurve3(p.map((q) => new T.Vector3(...q))),
        joints = curve.getPoints((p.length - 1) * 3)
      for (let j = 1; j < joints.length; j++) {
        const f = (j - 1) / (joints.length - 1)
        w.pole(
          joints[j - 1].toArray() as Pt,
          joints[j].toArray() as Pt,
          r * S * (1 - f * (1 - ratio * 0.65)),
          mat.bark,
          0.97,
          9,
        )
      }
    }
    const raw: Pt[] = [
      [0, 0, 0],
      [0.27, 1.22, 0.124],
      [0.12, 2.6, -0.1],
      [0.68, 3.86, -0.1],
      [0.61, 4.49, 0.02],
    ]
    stem(
      raw.map((a) => tr(...a)),
      0.32,
      0.85,
    )
    for (let j = 0; j < 7; j++) {
      const a = (j * TAU) / 7
      stem(
        [
          tr(0, 0.52, 0),
          tr(Math.cos(a) * 0.54, 0.14, Math.sin(a) * 0.52),
          tr(Math.cos(a) * 0.8, 0.04, Math.sin(a) * 0.86),
        ],
        0.13,
        0.54,
      )
    }
    for (let k = 0; k < 17; k++) {
      const angle = k * 2.399 + range(-0.17, 0.17),
        r = range(1.26, 2.65),
        ox = 0.45 + Math.cos(angle) * r,
        oz = Math.sin(angle) * r,
        hh = range(4.1, 5.83),
        middle = tr((ox + 0.36) * 0.53, hh - 0.72, oz * 0.48),
        end = tr(ox, hh, oz)
      stem(
        [tr(0.16, range(2.15, 3.77), -0.03), middle, end],
        range(0.103, 0.175),
        0.64,
      )
      for (let d = 0; d < 6; d++) {
        const da = angle + range(-1.26, 1.26),
          r2 = range(0.43, 1.2),
          ex = ox + Math.cos(da) * r2,
          ez = oz + Math.sin(da) * r2,
          ey = hh + range(-0.25, 0.25)
        const origin = tr(ex, ey, ez),
          peak = tr((ox + ex) / 2, ey + 0.17, (oz + ez) / 2)
        stem([end, peak, origin], 0.036, 0.49)
        // Short shoots hide the woody crown and longer shoots cascade down the outside.
        for (let jj = 0; jj < 8; jj++) {
          const f = jj / 7,
            xx = ox + (ex - ox) * f,
            zz = oz + (ez - oz) * f,
            yy = hh + (ey - hh) * f + 0.18 * Math.sin(f * Math.PI)
          for (const dr of [-1, 1]) {
            const a = da + dr * 1.23,
              bud = tr(
                xx + 0.16 * Math.cos(a),
                yy + 0.1,
                zz + 0.16 * Math.sin(a),
              )
            w.put(
              leaf,
              leafm[(d + jj) % 5],
              bud,
              [0.32 * S, 0.52 * S, 1],
              [0.38 * Math.sin(a), a, dr * 0.69],
            )
          }
          if (jj === 3 || jj === 6) {
            const l = range(0.48, 1.2)
            for (let tt = 0; tt < 5; tt++) {
              const u = tt / 4
              const bud = tr(
                xx + Math.cos(da + 0.9) * u * 0.32,
                yy - l * u,
                zz + Math.sin(da + 0.9) * u * 0.32,
              )
              w.put(
                leaf,
                leafm[(jj + k) % 5],
                bud,
                [0.35 * S, 0.49 * S, 1],
                [0.28, da + (tt % 2) * 1.15, ((tt % 2) - 0.5) * 0.94],
              )
            }
          }
        }

        const len = range(1, 2.77),
          lean = range(0.18, 0.68),
          pts: Pt[] = [origin]
        for (let j = 1; j <= 8; j++) {
          const u = j / 8,
            xx = ex + Math.cos(da) * (0.23 * Math.sin(u * Math.PI) + lean * u),
            zz = ez + Math.sin(da) * (0.18 * Math.sin(u * Math.PI) + lean * u)
          const p = tr(xx, ey - len * u, zz)
          pts.push(p)
          for (const side of [-1, 1]) {
            const m = leafm[(k + d + j) % leafm.length]
            w.put(
              leaf,
              m,
              [p[0] + side * 0.03 * S, p[1], p[2]],
              [range(0.28, 0.45) * S, range(0.38, 0.62) * S, 1],
              [range(-0.42, 0.42), da + side * 0.7, side * range(0.23, 0.7)],
            )
          }
        }
        path(w, pts, 0.016 * S, mat.moss, 4)
      }
      if (k % 3 === 0) w.put(leaf, leafm[2], middle, [0.25, 0.5, 1])
      if (k % 2 === 0)
        snow.pole(
          [middle[0], middle[1] + 0.07 * S, middle[2]],
          [end[0], end[1] + 0.06 * S, end[2]],
          0.046 * S,
          mat.snow,
          0.48,
          5,
        )
    }
  }
  makeWillow(16.55, 1.8, 2.92, 1.02, -1)
  makeWillow(-16.4, 1.8, -5.47, 1.0, 1)
  makeWillow(15.77, 1.8, -7.05, 0.82, -1)
  // Flowering plum, with alternating axillary buds on tapered winter twigs.
  const flowerMap = texture(64, 64, (c) => {
    c.clearRect(0, 0, 64, 64)
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5
      c.save()
      c.translate(32 + Math.sin(a) * 11, 32 + Math.cos(a) * 11)
      c.rotate(-a)
      c.fillStyle = '#fff3e6'
      c.beginPath()
      c.ellipse(0, 3, 9, 13, 0, 0, TAU)
      c.fill()
      c.restore()
    }
    c.fillStyle = '#dca46c'
    c.beginPath()
    c.arc(32, 32, 5, 0, TAU)
    c.fill()
  })
  const bloom = material('#f3cab6', flowerMap)
  bloom.alphaTest = 0.4
  bloom.side = T.DoubleSide
  const pinks = ['#e5b8ac', '#f8d9cb', '#c0867c'].map((c) => material(c)),
    blossomG = new T.IcosahedronGeometry(1, 0)
  function plum(X: number, Z: number, S: number) {
    const tr = (x: number, y: number, z: number): Pt => [
      X + x * S,
      1.81 + y * S,
      Z + z * S,
    ]
    w.pole(tr(0, 0, 0), tr(-0.22, 1.45, 0.08), 0.18 * S, mat.bark, 0.68)
    for (let i = 0; i < 11; i++) {
      const a = i * 2.39,
        ex = Math.cos(a) * range(0.8, 1.88) - 0.22,
        ez = Math.sin(a) * range(0.65, 1.56),
        ey = range(2.2, 3.54)
      const root = tr(-0.22, 1.2, 0.08),
        mid = tr(ex * 0.55, ey * 0.64, ez * 0.62)
      w.pole(root, mid, 0.091 * S, mat.bark, 0.64)
      w.pole(mid, tr(ex, ey, ez), 0.061 * S, mat.bark, 0.45)
      for (let j = 0; j < 6; j++) {
        const t = 0.18 + j * 0.15,
          base = tr(
            ex * (0.55 + 0.45 * t),
            ey * (0.64 + 0.36 * t),
            ez * (0.62 + 0.38 * t),
          )
        const p: Pt = [
          base[0] + range(-0.55, 0.55) * S,
          base[1] + range(0.18, 0.67) * S,
          base[2] + range(-0.45, 0.45) * S,
        ]
        w.pole(base, p, 0.026 * S, mat.bark, 0.23, 5)
        for (let s = 1; s <= 4; s++) {
          const f = s / 4,
            c: Pt = [
              base[0] + (p[0] - base[0]) * f,
              base[1] + (p[1] - base[1]) * f,
              base[2] + (p[2] - base[2]) * f,
            ]
          w.put(
            blossomG,
            pinks[(i + j + s) % 3],
            c,
            [0.043 * S, 0.037 * S, 0.041 * S],
            [0, i, s],
          )
          w.put(
            leaf,
            bloom,
            [c[0], c[1] + 0.067 * S, c[2] + 0.033 * S],
            [0.176 * S, 0.176 * S, 1],
            [range(-0.7, 0.7), range(-0.9, 0.9), range(-1, 1)],
          )
        }
      }
    }
  }
  plum(-16.72, 5.65, 1.19)
  plum(16.51, -0.71, 0.88)
  // Lotus pads have a radial sinusoidal rim, a wedge opening, and embossed veins.
  const greens = ['#67885e', '#869961', '#789367', '#557862'].map((c) => {
      const m = material(c)
      m.side = T.DoubleSide
      return m
    }),
    petals = [material('#edb5a5'), material('#f4cfba'), material('#c38d89')]
  for (const [X, Z, N] of [
    [-7.8, 5.7, 22],
    [7.42, 5.45, 18],
    [-8.0, -4.2, 15],
    [7.4, -4.8, 11],
  ]) {
    for (let k = 0; k < N; k++) {
      const x = X + range(-1.19, 1.22),
        z = Z + range(-1.32, 1.29),
        r = range(0.21, 0.5),
        h = range(0.065, 0.19),
        a = rnd() * TAU
      const at = (u: number, t: number): Pt => {
        const b = a + 0.18 + t * (TAU - 0.43),
          r1 = r * u * (1 + 0.035 * Math.sin(t * 48 + k))
        return [
          x + Math.cos(b) * r1,
          h + 0.068 * u + 0.032 * Math.sin(t * 26) * u,
          z + Math.sin(b) * r1,
        ]
      }
      w.geo(
        surface(3, 20, (u, t) => at(u, t)),
        greens[k % 4],
      )
      for (let j = 0; j < 7; j++) {
        const p = at(0.9, j / 7)
        w.pole(
          [x, h + 0.012, z],
          [p[0], p[1] + 0.012, p[2]],
          0.007,
          mat.moss,
          1,
          4,
        )
      }
      if (k % 6 === 0) {
        const hy = h + range(0.4, 0.76)
        w.pole([x, h, z], [x + 0.12, hy, z], 0.027, mat.moss, 0.88, 6)
        for (let j = 0; j < 13; j++) {
          const b = j * 2.4,
            outer = j < 8,
            rr = outer ? 0.13 : 0.07
          w.oval(
            [
              x + 0.12 + Math.cos(b) * rr,
              hy + (outer ? 0.064 : 0.13),
              z + Math.sin(b) * rr,
            ],
            [0.084, outer ? 0.178 : 0.145, 0.066],
            petals[j % 3],
            [
              Math.sin(b) * (outer ? 0.93 : 0.55),
              0,
              -Math.cos(b) * (outer ? 0.93 : 0.55),
            ],
          )
        }
        w.oval([x + 0.12, hy + 0.15, z], [0.075, 0.065, 0.075], mat.gold)
      }
    }
  }
  // Waterside rushes, fan-shaped grasses and scattered stones.
  for (const side of [-1, 1])
    for (let i = 0; i < 75; i++) {
      const x = side * range(9.18, 10.2),
        z = range(-7.84, -1.26),
        h = range(0.28, 0.76)
      w.pole(
        [x, 0.03, z],
        [x + range(-0.15, 0.15), h, z + range(-0.12, 0.12)],
        0.018,
        mat.moss,
        0.2,
        4,
      )
    }
  return { plants: w.finish(), treeSnow: snow.finish() }
}
