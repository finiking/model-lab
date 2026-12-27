import * as T from 'three'
import {
  V,
  PI,
  TAU,
  sin,
  cos,
  abs,
  mix,
  grid,
  mesh,
  tile,
  jade,
  plain,
  gold,
  lit,
  box,
  column,
  rod,
  ell,
  inst,
  round,
  jewel,
  glow,
  canvasTexture,
  scene,
  flush,
  rnd,
} from './core'
const ivory = 0xe7e3c9,
  stone = 0xa9b9aa,
  gilt = 0xffbd47,
  red = 0xb3341c,
  beam = 0x601f19,
  deep = 0x0e4646,
  teal = 0x18877a
function lantern(x: number, y: number, z: number, s: number) {
  column(x, y + s * 0.46, z, 0.016 * s, 0.53 * s, gilt, gold)
  for (const k of [-1, 1]) column(x, y + k * s * 0.33, z, 0.19 * s, 0.11 * s, gilt, gold)
  ell(new V(x, y, z), 0.27 * s, 0.37 * s, 0.27 * s, 0xff7922, lit, round)
  column(x, y - s * 0.54, z, 0.038 * s, 0.32 * s, red)
  glow(x, y, z, s * 2.8, 0xff8932, 0.54)
}
function rail(a: T.Vector3, b: T.Vector3, count: number, s = 1) {
  for (let j = 0; j <= count; j++) {
    const p = a.clone().lerp(b, j / count),
      { x, y, z } = p
    box(x, y + 0.34 * s, z, 0.158 * s, 0.74 * s, 0.158 * s, ivory, jade)
    box(x, y + 0.63 * s, z, 0.21 * s, 0.105 * s, 0.21 * s, ivory, jade)
    ell(new V(x, y + 0.8 * s, z), 0.131 * s, 0.19 * s, 0.131 * s, gilt, gold, jewel)
  }
  for (const k of [0.18, 0.51])
    rod(a.clone().add(new V(0, k * s, 0)), b.clone().add(new V(0, k * s, 0)), 0.07 * s, ivory, jade, 8)
}
function terrace(x: number, y: number, z: number, w: number, d: number, h: number) {
  for (const [v, s, k, c] of [
    [0.12, 0.24, 0, stone],
    [0.52, 0.56, 0.32, ivory],
    [0.79, 0.07, 0.1, gilt],
    [0.925, 0.15, 0, ivory],
  ])
    box(x, y + h * v, z, w - k, h * s, d - k, c, c === gilt ? gold : jade)
  for (const n of [-1, 1]) {
    const X = x + n * (w * 0.5 - 0.14)
    rail(new V(X, y + h, z - d * 0.5 + 0.14), new V(X, y + h, z + d * 0.5 - 0.14), Math.ceil(d), 0.9)
    for (const k of [-1, 1]) {
      const Z = z + k * (d * 0.5 - 0.14)
      rail(new V(X, y + h, Z), new V(x + n * w * 0.21, y + h, Z), Math.ceil(w * 0.27), 0.9)
    }
  }
  const steps = Math.ceil(h / 0.157)
  for (let j = 0; j < steps; j++)
    box(
      x,
      y + (h / steps) * (j + 0.5),
      z + d * 0.5 + (steps - j) * 0.124,
      w * 0.41,
      h / steps,
      (steps - j) * 0.25 + 0.02,
      ivory,
      jade,
    )
}
function roof(x: number, y: number, z: number, w: number, d: number, h: number, sides: number) {
  const rect = sides === 4,
    s = w / (rect ? 9 : 5)
  const corner = (i: number) => {
    const a = ((i + 0.5) * TAU) / sides,
      mag = rect ? Math.SQRT2 : 1
    return new V(sin(a) * mag, 0, cos(a) * mag)
  }
  const rise = rect ? 0.41 : 0.28
  for (let face = 0; face < sides; face++) {
    const a = corner(face),
      b = corner(face + 1)
    const at = (u: number, v: number) => {
      const pt = a.clone().lerp(b, u),
        k = abs(u * 2 - 1)
      const spread = 1 - v,
        up = h * (v * (0.33 + 0.67 * v) + rise * k ** 4 * spread ** 2)
      return new V(
        x + pt.x * (w * 0.5 * spread + (rect ? w * 0.226 : 0.025) * v),
        y + up,
        z + pt.z * (d * 0.5 * spread + 0.024 * v),
      )
    }
    const g = grid(32, 9, at),
      colors: number[] = []
    for (let j = 0; j <= 9; j++)
      for (let i = 0; i <= 32; i++) {
        const c = new T.Color(j === 0 ? 0x168478 : j % 2 ? 0x267673 : 0x176162).multiplyScalar(
          i % 2 ? 0.92 : 1.16,
        )
        colors.push(...c.toArray())
      }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    const panel = mesh(g, tile)
    panel.castShadow = panel.receiveShadow = true
    const len = at(0, 0).distanceTo(at(1, 0)),
      n = Math.max(7, Math.floor(len / 0.19))
    for (let i = 0; i <= n; i++) {
      const u = i / n
      let prev = at(u, 0)
      for (let j = 1; j <= 6; j++) {
        const cur = at(u, j / 6)
        rod(
          prev,
          cur,
          (i === 0 || i === n ? 0.082 : 0.028) * s,
          i === 0 || i === n ? gilt : 0x348d86,
          i === 0 || i === n ? gold : plain,
          5,
        )
        prev = cur
      }
      if (i > 0) {
        const q = at((i - 1) / n, 0),
          r = at(u, 0)
        for (const [dy, thick, c] of [
          [-0.165, 0.112, beam],
          [-0.074, 0.058, 0xffd071],
          [0.016, 0.047, gilt],
        ]) {
          const off = new V(0, dy * s, 0)
          rod(q.clone().add(off), r.clone().add(off), thick * s, c, c === beam ? plain : gold, 7)
        }
        ell(r, 0.055 * s, 0.067 * s, 0.055 * s, gilt, gold)
      }
    }
    const v = at(0, 0),
      end = v.clone().add(new V(a.x * 0.22, 0.31, a.z * 0.22).multiplyScalar(s))
    rod(v, end, 0.091 * s, gilt, gold, 7, 0.14)
    ell(v, 0.14 * s, 0.12 * s, 0.14 * s, gilt, gold)
    if (w > 3.7) lantern(v.x, v.y - 0.72 * s, v.z, 0.68 * s)
  }
  if (rect) {
    box(x, y + h, z, w * 0.475, 0.17 * s, 0.25 * s, gilt, gold)
    for (const n of [-1, 1]) {
      let p = new V(x + n * w * 0.21, y + h, z)
      for (let i = 1; i <= 6; i++) {
        const a = i * 0.43,
          q = new V(x + n * (w * 0.21 + sin(a) * 0.37 * s), y + h + (0.35 - 0.35 * cos(a)) * s, z)
        rod(p, q, (0.16 - 0.018 * i) * s, gilt, gold)
        p = q
      }
      for (let i = 0; i < 4; i++)
        ell(
          new V(x + n * (w * 0.224 + s * 0.1 * i), y + h + 0.22 * s, z),
          0.077 * s,
          0.19 * s,
          0.08 * s,
          gilt,
          gold,
          jewel,
        )
    }
  }
  for (const [dy, r, H] of [
    [0.1, 0.22, 0.2],
    [0.29, 0.135, 0.18],
    [0.53, 0.083, 0.42],
  ])
    column(x, y + h + s * dy, z, r * s, H * s, gilt, gold, 8, dy > 0.4 ? 0.05 : 1)
  ell(new V(x, y + h + 0.31 * s, z), s * 0.144, s * 0.16, s * 0.144, gilt, gold, round)
}
function storey(
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  sides: number,
  open = false,
) {
  const rect = sides === 4
  const r = w * (rect ? 0.33 : 0.345),
    depth = d * (rect ? 0.33 : 0.345),
    s = Math.min(1.3, w / 6)
  if (!rect) column(x, y + h - 0.14 * s, z, r * 1.06, 0.24 * s, beam, plain, sides)
  if (rect) box(x, y + h - 0.18 * s, z, r * 2.28, 0.27 * s, depth * 2.29, beam)
  if (!open) {
    if (rect) box(x, y + h * 0.49, z, r * 1.87, h * 0.98, depth * 1.87, beam)
    else column(x, y + h * 0.5, z, r * 0.94, h, beam, plain, sides)
  }
  for (let j = 0; j < sides; j++) {
    const a = (j * TAU) / sides,
      N = new V(sin(a), 0, cos(a)),
      U = new V(cos(a), 0, -sin(a))
    const R = rect ? (j % 2 ? r : depth) : r * cos(PI / sides),
      span = rect ? (j % 2 ? depth : r) : r * sin(PI / sides),
      bays = rect ? (j % 2 ? 4 : 6) : 1
    const part = (span * 2) / bays
    function local(
      u: number,
      v: number,
      t: number,
      W: number,
      H: number,
      D: number,
      c: number,
      m: T.Material = plain,
    ) {
      const p = new V(x, y + v, z).addScaledVector(N, R + t).addScaledVector(U, u)
      box(p.x, p.y, p.z, W, H, D, c, m, a)
    }
    for (const [v, k, dep, c] of [
      [0, 0.17, 0.14, gilt],
      [-0.21, 0.19, 0.07, deep],
      [-0.35, 0.076, 0.12, gilt],
    ]) {
      local(0, h + v * s, 0.14 * s, span * 2 + 0.33 * s, k * s, dep * s, c, c === gilt ? gold : plain)
    }
    for (let i = 0; i < bays; i++) {
      const u = -span + i * part,
        P = new V(x, y, z).addScaledVector(N, R).addScaledVector(U, u)
      column(P.x, y + h * 0.5, P.z, 0.122 * s, h, red, plain, 10)
      for (const v of [0.085, h / s - 0.56, 0.25])
        column(P.x, y + v * s, P.z, 0.161 * s, 0.119 * s, gilt, gold)
      for (let k = 0; k < 3; k++) {
        local(
          u,
          h - (0.48 - 0.154 * k) * s,
          (0.16 + 0.145 * k) * s,
          (0.4 + 0.25 * k) * s,
          0.137 * s,
          (0.4 + 0.26 * k) * s,
          k === 1 ? gilt : teal,
          k === 1 ? gold : plain,
        )
        local(u, h - (0.51 - 0.154 * k) * s, (0.31 + 0.278 * k) * s, 0.174 * s, 0.145 * s, 0.18 * s, red)
      }
      if (!open) {
        const W = part * 0.82,
          H = h * 0.54
        local(u + part * 0.5, h * 0.46, 0, W, H, 0.047, 0xffa532, lit)
        for (let q = 0; q < 7; q++)
          local(u + part * 0.5 + W * (q / 6 - 0.5), h * 0.46, 0.036, 0.034 * s, H, 0.048, beam)
        for (let q = 0; q < 4; q++)
          local(u + part * 0.5, h * 0.46 + H * [-0.5, 0.27, 0.5, -0.2][q], 0.046, W, 0.046 * s, 0.052, beam)
      }
    }
  }
}
function sign(x: number, y: number, z: number, name: string, w: number, h: number) {
  box(x, y, z, w + 0.14, h + 0.14, 0.14, gilt, gold)
  box(x, y, z + 0.08, w, h, 0.09, deep)
  const tex = canvasTexture(768, 240, (c) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#ffda78'
    c.font = 'bold 186px "Songti SC",serif'
    c.fillText(name, 384, 127, 724)
  })
  const o = mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  )
  o.position.set(x, y, z + 0.137)
}
function palace() {
  terrace(0, 8.96, -2, 13.6, 9.2, 0.86)
  for (const [i, b, w, d, h, r] of [
    [0, 9.82, 14.6, 10.7, 3.18, 1.8],
    [1, 13.84, 11.9, 8.45, 2.16, 1.63],
    [2, 16.81, 9.35, 6.85, 2.14, 2.14],
  ]) {
    storey(0, b, -2, w, d, h, 4)
    roof(0, b + h, -2, w, d, r, 4)
    if (i < 2) box(0, b + h + 0.6, -2, w * 0.59, 1.29, d * 0.59, beam)
  }
  sign(0, 12.34, 1.84, '玉 清 殿', 2.53, 0.76)
  for (const X of [-3.98, 3.98]) {
    const z = 1.95
    for (const k of [-1, 1]) column(X + k * 0.25, 10.11, z, 0.068, 0.57, 0x715630, gold)
    column(X, 10.54, z, 0.4, 0.45, 0x87673e, gold, 12, 1.22)
    column(X, 10.8, z, 0.56, 0.08, gilt, gold, 16)
    for (const k of [-1, 1]) column(X + k * 0.45, 10.94, z, 0.06, 0.34, gilt, gold)
  }
  terrace(22, 5.97, 0, 6.1, 6.1, 0.55)
  let y = 6.52
  for (let j = 0; j < 5; j++) {
    const w = 7.3 - 0.54 * j,
      h = j === 0 ? 2.69 : 1.95
    storey(22, y, 0, w, w, h, 8)
    roof(22, y + h, 0, w, w, j === 4 ? 2.38 : 1.62, 8)
    y += h + 0.73
    if (j < 4) column(22, y - 0.22, 0, w * 0.312, 0.96, deep, plain, 8)
  }
  column(22, y + 2.3, 0, 0.092, 2.05, gilt, gold, 8, 0.1)
  for (let j = 0; j < 4; j++)
    ell(new V(22, y + 1.9 + j * 0.31, 0), 0.29 - 0.037 * j, 0.13, 0.29 - 0.037 * j, gilt, gold, round)
  terrace(-23, 3.97, 3.45, 6.46, 5.75, 0.57)
  storey(-23, 4.54, 3.45, 7.4, 7.4, 3.43, 6, true)
  roof(-23, 7.97, 3.45, 7.4, 7.4, 2.24, 6)
  lantern(-23, 6.58, 3.45, 1.32)
}
function gatehouse() {
  const x = -7,
    y = -1.36,
    z = 25
  terrace(x, -2.06, z, 9.64, 5.3, 0.7)
  for (const k of [-1, 1]) {
    for (const n of [1, 2]) {
      const X = x + k * (n === 1 ? 2.04 : 4.14),
        h = n === 1 ? 5.85 : 4.13
      box(X, y + h * 0.5, z, 0.48, h, 0.58, ivory, jade)
      for (const [dy, w, H, c] of [
        [0.28, 0.92, 0.56, stone],
        [0.67, 0.7, 0.18, ivory],
        [0.84, 0.65, 0.12, gilt],
        [h - 0.34, 0.62, 0.19, gilt],
        [h - 0.1, 0.88, 0.24, red],
      ])
        box(X, y + dy, z, w, H, w, c, c === gilt ? gold : jade)
      for (const dz of [-0.301, 0.301]) box(X, y + h * 0.53, z + dz, 0.16, h * 0.6, 0.021, deep)
    }
    const X = x + 3.17 * k
    box(X, y + 3.72, z, 2.18, 0.54, 0.57, red)
    box(X, y + 3.42, z, 2.14, 0.09, 0.64, gilt, gold)
    for (const side of [-1, 1]) {
      const a = new V(x + 2.02 * k, y + 3.95, z + side * 0.26)
      rod(a, new V(x + 0.97 * k, y + 4.56, z + side * 0.26), 0.096, gilt, gold)
      for (let j = 0; j < 7; j++)
        box(X - 0.78 + 0.26 * j, y + 3.74, z + side * 0.303, 0.16, 0.16, 0.04, 0xefa642, gold, PI / 4)
    }
    roof(X, y + 4.14, z, 3.28, 2.15, 0.83, 4)
    lantern(x + 1.48 * k, y + 3.46, z + 0.05, 0.94)
    lantern(X, y + 2.65, z + 0.36, 0.94)
  }
  for (const [dy, w, h, c] of [
    [4.52, 5.1, 0.22, red],
    [4.7, 5.46, 0.11, gilt],
    [5.24, 4.4, 0.97, teal],
    [5.74, 5.27, 0.14, gilt],
    [5.91, 5.6, 0.2, red],
  ]) {
    box(x, y + dy, z, w, h, 0.68, c, c === gilt ? gold : plain)
  }
  for (let k = -4; k <= 4; k++)
    for (let j = 0; j < 3; j++)
      box(
        x + 0.53 * k,
        y + 5.52 + j * 0.16,
        z,
        0.19 + j * 0.14,
        0.17,
        0.94 + j * 0.3,
        j === 1 ? gilt : deep,
        j === 1 ? gold : plain,
      )
  roof(x, y + 6.06, z, 6.58, 3.3, 1.42, 4)
  sign(x, y + 5.07, z + 0.405, '蓬 萊', 2.39, 1.13)
}
function bridge(A: number[], B: number[], bend: number, w: number, rise: number) {
  const a = new V(...A),
    b = new V(...B),
    d = b.clone().sub(a),
    right = new V(d.z, 0, -d.x).normalize()
  const at = (t: number, u = 0, h = 0) =>
    a
      .clone()
      .lerp(b, t)
      .addScaledVector(right, bend * sin(PI * t) + u)
      .add(new V(0, h + rise * 4 * t * (1 - t), 0))
  const n = Math.ceil(d.length() / 0.29)
  function surface(fn: (u: number, v: number) => T.Vector3, c: number, m = jade) {
    const g = grid(n, 1, fn),
      mat = m.clone()
    mat.color.setHex(c)
    mat.side = T.DoubleSide
    const o = mesh(g, mat)
    o.receiveShadow = o.castShadow = true
  }
  surface((t, v) => at(t, (v - 0.5) * w, -0.035), ivory)
  surface((t, v) => at(t, (v - 0.5) * w, -0.58 - 0.86 * (2 * t - 1) ** 4), stone)
  for (const k of [-1, 1]) {
    surface((t, v) => at(t, w * 0.5 * k, -0.03 - v * (0.55 + 0.86 * (2 * t - 1) ** 4)), ivory)
    for (let j = 0; j < n; j++) {
      const u = k * w * 0.47,
        t = j / n,
        q = (j + 1) / n
      rod(at(t, u, 0.62), at(q, u, 0.62), 0.072, ivory, jade)
      rod(at(t, u, 0.25), at(q, u, 0.25), 0.054, ivory, jade)
      rod(at(t, k * w * 0.504, -0.24), at(q, k * w * 0.504, -0.24), 0.049, gilt, gold)
      if (j % 3 === 0) {
        const p = at(t, u)
        const medallion = at(t + 1.5 / n, u, 0.424)
        inst(jewel, gold, gilt, medallion, new V(0.121, 0.151, 0.121))
        box(p.x, p.y + 0.36, p.z, 0.18, 0.94, 0.18, ivory, jade)
        box(p.x, p.y + 0.69, p.z, 0.23, 0.09, 0.23, gilt, gold)
        ell(
          at(t, u, 0.9),
          0.126,
          0.183,
          0.126,
          j % 12 === 0 ? 0xffb43d : ivory,
          j % 12 === 0 ? lit : jade,
          jewel,
        )
        if (j % 12 === 0) glow(p.x, p.y + 0.88, p.z, 1.45, 0xffbb51, 0.64)
      }
    }
  }
  for (let j = 0; j < n; j++) {
    const p = at((j + 0.5) / n),
      q = at(j / n),
      s = at((j + 1) / n)
    box(
      p.x,
      p.y - 0.044,
      p.z,
      w + 0.03,
      0.092,
      q.distanceTo(s) + 0.015,
      j % 2 ? 0xd4d2bb : ivory,
      jade,
      Math.atan2(right.z, -right.x),
    )
  }
}
const link = new T.TorusGeometry(0.23, 0.053, 5, 14)
function chain(a: T.Vector3, b: T.Vector3, sag: number) {
  const n = Math.ceil((a.distanceTo(b) + sag * 1.3) / 0.49),
    at = (t: number) =>
      a
        .clone()
        .lerp(b, t)
        .add(new V(0, (sag * (Math.cosh(2 * t - 1) - Math.cosh(1))) / 0.543, 0))
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      p = at(t),
      dir = at(t + 0.001)
        .sub(p)
        .normalize()
    const q = new T.Quaternion()
      .setFromUnitVectors(new V(1, 0, 0), dir)
      .multiply(new T.Quaternion().setFromAxisAngle(new V(1, 0, 0), i % 2 ? 1.3 : -0.24))
    inst(link, gold, 0x825027, p, new V(1.69, 1, 1), q)
    if (i % 16 === 8) {
      const P = p.clone().add(new V(0, -0.58, 0))
      inst(link, gold, gilt, P, new V(1.68, 1.68, 1.3))
      inst(link, lit, 0xffac29, P, new V(1.15, 1.15, 0.55))
      ell(P, 0.086, 0.24, 0.086, 0xffae45, lit, jewel)
    }
  }
}
export const buildings = new T.Box3()
export function temples() {
  flush()
  const first = scene.children.length
  palace()
  gatehouse()
  flush()
  // The halo rotates only about Z. Measure the occupied Z interval of the
  // completed structures, including every transformed architectural instance.
  for (const node of scene.children.slice(first)) {
    if (node instanceof T.Mesh) buildings.expandByObject(node)
  }
  bridge([-7, -1.33, 22.54], [4.9, 9.15, 4.55], -2.52, 2.44, 2.79)
  bridge([-19.68, 4.06, 3.3], [-6.96, 9.1, -0.56], -1.05, 1.88, 1.42)
  bridge([18.72, 6.08, 0.5], [6.96, 9.1, -1.45], -0.95, 1.93, 1.24)
  for (const [a, b, d] of [
    [[-21, 3.5, 6], [-9, -2.2, 24], 5.6],
    [[20, 4, 3], [-4, -2.6, 24], 7.2],
    [[-39, 9, -11], [-24, 3, 2], 4],
    [[23, 5, 2], [33, 1, 11], 4.4],
    [[17, 9, -22], [22, 4, -2], 5.9],
    [[15, 8, -23], [4, 6, -5], 4.5],
    [[-39, 8, -13], [-6, 7, -5], 6.3],
  ] as [number[], number[], number][])
    chain(new V(...a), new V(...b), d)
  flush()
}
