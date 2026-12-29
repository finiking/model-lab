import * as T from 'three'
import {
  V,
  C,
  PI,
  cos,
  sin,
  abs,
  pow,
  rand,
  mix,
  wood,
  stone,
  plain,
  light,
  gold,
  material,
  canvas,
  make,
  group,
  Batch,
  stroke,
  glow,
  geo,
  cube,
  cyl,
  cone,
  Pt,
} from './art'
const red = 0xb22d14,
  rust = 0x662214,
  dark = 0x341c16,
  jade = 0x215451,
  sand = 0xd5c7aa,
  grey = 0x968e7d
const tile = material(0xffffff, {
  vertexColors: true,
  side: T.DoubleSide,
  roughness: 0.56,
  metalness: 0.14,
})
const ridge = material(0x334340, { roughness: 0.58 })
const paper = material(0xffb355, { emissive: 0xff8424, emissiveIntensity: 1.7 })
const pearl = material(0xffe1a3, { emissive: 0xff9429, emissiveIntensity: 4 })
function lamp(parent: T.Object3D, b: Batch, x: number, y: number, z: number, k: number) {
  b.rod(wood, dark, V(x, y, z), V(x, y - 0.42 * k, z), 0.023 * k)
  y -= 0.68 * k
  b.ball(light, 0xffffff, x, y, z, 0.26 * k, 0.355 * k, 0.26 * k)
  for (let i = -1; i <= 1; i += 2) {
    b.post(wood, rust, x, y + i * 0.325 * k, z, 0.09 * k, 0.145 * k)
    b.post(gold, 0xffffff, x, y + i * 0.288 * k, z, 0.021 * k, 0.169 * k)
  }
  for (let i = -3; i <= 3; i++)
    b.post(
      plain,
      0xc94b13,
      x,
      y + 0.075 * k * i,
      z,
      0.009 * k,
      k * 0.262 * Math.sqrt(1 - ((i * 0.075) / 0.355) ** 2),
    )
  b.post(gold, 0xffd69e, x, y - 0.405 * k, z, 0.12 * k, 0.038 * k)
  b.post(wood, red, x, y - 0.595 * k, z, 0.29 * k, 0.045 * k, cone)
  glow(parent, x, y, z, 2.9 * k, 0xff6312, 0.41)
}
function board(o: T.Object3D, b: Batch, label: string, y: number, z: number, w: number, h: number) {
  b.box(wood, dark, 0, y, z, w + 0.17, h + 0.14, 0.16)
  let map = canvas(768, 256, (g) => {
    g.fillStyle = '#261812'
    g.fillRect(0, 0, 768, 256)
    for (let i of [4, 18, 24]) {
      g.strokeStyle = '#bb8740'
      g.lineWidth = i == 4 ? 7 : 2
      g.strokeRect(i, i, 768 - 2 * i, 256 - 2 * i)
    }
    g.font = '196px STXingkai, Xingkai SC, Kaiti SC, STKaiti, serif'
    g.fillStyle = '#ffd876'
    g.textBaseline = 'middle'
    g.textAlign = 'center'
    Array.from(label).forEach((c, i) => g.fillText(c, 384 + (i - 1) * 210, 139))
    for (let x of [34, 734])
      for (let y of [36, 220]) {
        g.save()
        g.translate(x, y)
        g.rotate(PI / 4)
        g.fillStyle = '#c68e40'
        g.fillRect(-10, -10, 20, 20)
        g.restore()
      }
  })
  let m = material(0xffffff, { map, emissive: 0xffcd87, emissiveMap: map, emissiveIntensity: 0.58 })
  make(o, new T.PlaneGeometry(w, h), m).position.set(0, y, z + 0.085)
}
function roof(
  o: T.Object3D,
  b: Batch,
  y: number,
  w: number,
  d: number,
  height: number,
  top: number,
  rise: number,
  hero = false,
) {
  const vv: number[] = [],
    idx: number[] = [],
    cols: number[] = [],
    uv: number[] = []
  for (let s = 0; s < 4; s++) {
    let side = s % 2 === 1,
      sign = s < 2 ? 1 : -1
    function pt(t: number, u: number, dy = 0) {
      let x = side ? mix(w, top, u) : mix(w, top, u) * t,
        z = side ? -d * t * (1 - u) : d * (1 - u)
      return V(
        sign * x,
        y + height * (0.38 * u + 0.62 * u * u) + rise * pow(abs(t), 3.2) * pow(1 - u, 2.6) + dy,
        sign * z,
      )
    }
    let rows = hero ? 18 : 11,
      n = Math.ceil((side ? d : w) * (hero ? 9.8 : 8)),
      offset = vv.length / 3
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= n; i++) {
        let u = j / rows,
          t = (2 * i) / n - 1
        let p = pt(t, u)
        vv.push(...p.toArray())
        uv.push(t, u)
        let col = C(0x345459).multiplyScalar(0.48 + rand() * 0.38 + 0.2 * u)
        cols.push(...col.toArray())
        if (i * j) {
          let a = offset + j * (n + 1) + i
          idx.push(a - n - 2, a - n - 1, a, a - n - 2, a, a - 1)
        }
      }
    }
    for (let i = 0; i <= n; i++) {
      let t = (2 * i) / n - 1,
        r = hero ? 0.052 : 0.044
      let prev = pt(t, 0)
      for (let j = 1; j <= 6; j++) {
        let k = pt(t, j / 6)
        b.rod(plain, i % 3 ? 0x3b5554 : 0x536861, prev, k, r, r)
        prev = k
      }
      let q = pt(t, 0)
      b.post(plain, 0x4e625d, q.x, q.y - 0.015, q.z, 0.065, r * 1.08)
      if (i % 2 === 0) {
        let a = pt(t, 0.02, -0.18),
          end = pt(t, 0.68, -0.31)
        b.rod(wood, red, a, end, 0.064, 0.07, cube)
        b.ball(gold, 0xffe2a9, a.x, a.y, a.z, 0.041)
      }
    }
    for (let i = 0; i < 24; i++) {
      let t = i / 12 - 1
      for (let [dep, thick, col] of [
        [-0.05, 0.08, 0x192524],
        [-0.16, 0.067, 0x813319],
        [-0.225, 0.028, 0xc19046],
        [-0.294, 0.052, 0x283331],
      ]) {
        b.rod(wood, col, pt(t, 0, dep), pt(t + 1 / 12, 0, dep), thick, thick)
      }
    }
    let path: Pt[] = []
    for (let j = 10; j >= 0; j--) path.push(pt(1, j * 0.1, 0.09).toArray())
    let corner = pt(1, 0),
      dx = corner.x / w,
      dz = corner.z / d,
      hr = hero ? 1 : 0.58
    const tip = (r: number, h: number): Pt => [
      corner.x + dx * r * hr,
      corner.y + h * hr,
      corner.z + dz * r * hr,
    ]
    path.push(tip(0.27, 0.37), tip(0.43, 0.81), tip(0.42, 1.01))
    stroke(o, ridge, path, 0.15, 0.13, 27)
    stroke(
      o,
      gold,
      path.map(([x, y, z]) => [x, y + 0.09, z]),
      0.041,
      0.08,
      26,
    )
    stroke(o, ridge, [tip(-0.3, 0.03), tip(0.19, 0.14), tip(0.58, 0.51)], 0.124)
    b.ball(gold, 0xffffff, ...tip(0.29, 0.55), 0.063)
    if (hero)
      for (let j = 1; j <= 3; j++) {
        let p = pt(1, 0.061 * j, 0.28)
        b.ball(ridge, 0xffffff, p.x, p.y, p.z, 0.097, 0.146, 0.09)
        b.ball(gold, 0xffdc8a, p.x, p.y + 0.133, p.z, 0.054)
      }
  }
  make(o, geo(vv, idx, uv, cols), tile)
  if (top > 0.1) {
    b.box(plain, 0x354443, 0, y + height + 0.08, 0, top * 2, 0.28, 0.29)
    b.box(wood, 0xcead61, 0, y + height + 0.2, 0, top * 2, 0.044, 0.3)
    for (let s of [-1, 1]) {
      stroke(
        o,
        ridge,
        [
          [s * (top - 0.7), y + height + 0.06, 0],
          [s * top, y + height + 0.21, 0],
          [s * (top + 0.31), y + height + 0.68, 0],
          [s * (top + 0.21), y + height + 0.95, 0],
        ],
        0.23,
      )
    }
  } else {
    for (let [h, r, col] of [
      [0.04, 0.39, 0x364846],
      [0.2, 0.29, 0x66756a],
      [0.35, 0.18, 0xcb9a45],
      [0.65, 0.115, 0xc59443],
    ])
      b.post(plain, col, 0, y + height + h, 0, h > 0.6 ? 0.62 : 0.19, r, h > 0.6 ? cone : cyl)
    b.ball(gold, 0xffffff, 0, y + height + 0.97, 0, 0.074)
  }
}
function column(b: Batch, x: number, z: number, h: number, k = 1) {
  b.post(stone, sand, x, 0.15 * k, z, 0.3 * k, 0.32 * k)
  b.post(stone, grey, x, 0.32 * k, z, 0.13 * k, 0.265 * k)
  b.post(wood, red, x, h / 2 + 0.15 * k, z, h - 0.3 * k, 0.193 * k)
  for (let y of [0.43 * k, h - 0.62 * k, h - 0.52 * k, h - 0.14 * k])
    b.post(gold, 0xffe8b8, x, y, z, 0.04 * k, 0.205 * k)
  for (let i = 0; i < 4; i++) {
    let w = (0.54 + 0.31 * i) * k,
      d = 0.28 * k,
      mat = i % 2 ? jade : rust
    b.box(wood, mat, x, h + (0.13 * i - 0.44) * k, z, w, 0.15 * k, d)
    b.box(wood, mat, x, h + (0.13 * i - 0.39) * k, z, d, 0.134 * k, w)
    for (let s of [-1, 1]) {
      b.box(
        wood,
        i % 2 ? red : 0xc6954d,
        x + s * (w - d) * 0.5,
        h + (0.13 * i - 0.35) * k,
        z,
        d,
        0.13 * k,
        d,
      )
      b.box(
        wood,
        i % 2 ? red : 0xc6954d,
        x,
        h + (0.13 * i - 0.35) * k,
        z + s * (w - d) * 0.5,
        d,
        0.13 * k,
        d,
      )
    }
  }
}
function rail(b: Batch, p: T.Vector3, q: T.Vector3, n: number, k = 1) {
  for (let i = 0; i <= n; i++) {
    let a = p.clone().lerp(q, i / n)
    let { x, y, z } = a
    b.box(stone, sand, x, y + 0.49 * k, z, 0.184 * k, 1.04 * k, 0.184 * k)
    b.box(stone, grey, x, y + 0.18 * k, z, 0.26 * k, 0.33 * k, 0.26 * k)
    b.ball(stone, sand, x, y + 1.063 * k, z, 0.118 * k, 0.145 * k, 0.118 * k)
    if (i === n) break
    let next = p.clone().lerp(q, (i + 1) / n)
    for (let h of [0.22, 0.78]) {
      let v = V(0, h * k, 0)
      b.rod(stone, sand, a.clone().add(v), next.clone().add(v), 0.113 * k, 0.128 * k, cube)
    }
    for (let j = 1; j <= 3; j++) {
      let r = a.clone().lerp(next, j / 4)
      b.post(stone, sand, r.x, r.y + 0.5 * k, r.z, 0.53 * k, 0.04 * k)
      b.ball(stone, grey, r.x, r.y + 0.5 * k, r.z, 0.071 * k, 0.105 * k, 0.071 * k)
    }
  }
}
export function architecture(scene: T.Scene) {
  let p = group(scene, -6.15, 1.82, 0.1, -0.152),
    b = new Batch(p)
  for (let [y, w, d, h, c] of [
    [-1.5, 10.1, 8.6, 2.84, 0x5a5549],
    [-0.48, 10.4, 8.83, 0.19, grey],
    [-0.19, 10.34, 8.8, 0.33, 0x817a68],
    [-0.074, 10.7, 9.1, 0.148, sand],
  ]) {
    b.box(stone, c, 0, y, 0, w, h, d)
  }
  for (let x of [-3.68, -1.68, 1.68, 3.68]) for (let z of [-2.89, 2.89]) column(b, x, z, 3.74)
  for (let x of [-3.68, 3.68]) {
    column(b, x, 0, 3.74)
    rail(b, V(x * 1.35, 0, -4.21), V(x * 1.35, 0, 4.21), 6)
  }
  for (let s of [-1, 1]) {
    rail(b, V(4.96 * s, 0, 4.21), V(1.52 * s, 0, 4.21), 3)
    rail(b, V(3.5 * s, 0, 2.88), V(1.91 * s, 0, 2.88), 2, 0.76)
    for (let [y, h, c] of [
      [3.14, 0.09, 0xe5ae57],
      [3.31, 0.28, jade],
      [3.51, 0.118, red],
      [3.65, 0.08, 0xeeb961],
      [3.81, 0.23, rust],
      [4.1, 0.34, dark],
      [4.71, 0.23, jade],
      [5.04, 0.28, red],
      [5.47, 0.3, 0x50190d],
    ]) {
      b.box(wood, c, 0, y, s * (y > 4.3 ? 1.99 : 2.87), y > 4.3 ? 5.87 : 8.86, h, 0.28)
      b.box(wood, c, s * (y > 4.3 ? 2.56 : 3.67), y, 0, 0.28, h, y > 4.3 ? 4.54 : 6.96)
    }
    for (let x of [-3.84, -1.94, 1.94, 3.84]) {
      lamp(p, b, x, 3.9, 3.65 * s, 1.06)
    }
    for (let z of [-1.38, 1.38]) lamp(p, b, 4.55 * s, 3.87, z, 0.82)
    for (let x of [-2.55, -1.17, 1.17, 2.55]) {
      b.post(wood, red, x, 4.925, 1.96 * s, 1.45, 0.131)
      b.post(gold, 0xffdd94, x, 5.22, 1.96 * s, 0.086, 0.147)
      b.box(wood, jade, x, 5.286, 1.96 * s, 0.52, 0.094, 0.37)
    }
  }
  b.box(wood, 0x481e13, 0, 4.02, 0, 8.76, 0.27, 6.82)
  b.box(wood, 0x5e2110, 0, 5.4, 0, 5.68, 0.24, 4.4)
  board(p, b, '醉翁亭', 3.06, 3.28, 2.9, 0.98)
  roof(p, b, 4.06, 5.52, 4.49, 1.33, 0.94, 0.99, true)
  roof(p, b, 5.75, 4.12, 3.36, 2.3, 0.05, 1.03, true)
  b.post(stone, grey, 0, 0.51, 1, 1, 0.31)
  b.post(stone, sand, 0, 0.99, 1, 0.16, 0.97)
  b.post(stone, grey, 0, 0.854, 1, 0.125, 0.77)
  for (let i = 0; i < 4; i++) {
    let x = 1.43 * cos((i * PI) / 2),
      z = 1 + 1.43 * sin((i * PI) / 2)
    b.post(stone, grey, x, 0.36, z, 0.71, 0.22)
    b.post(stone, sand, x, 0.68, z, 0.12, 0.34)
    b.post(plain, 0xe5e6be, x * 0.38, 1.14, 1 + (z - 1) * 0.38, 0.126, 0.079)
  }
  b.ball(plain, 0x89beb1, 0.08, 1.25, 1, 0.197, 0.216, 0.197)
  b.post(plain, 0xaedbc3, 0.08, 1.44, 1, 0.155, 0.088)
  b.ball(gold, 0xffffff, 0.08, 1.55, 1, 0.044)
  b.rod(plain, 0x8abaa7, V(0.18, 1.25, 1), V(0.42, 1.45, 1), 0.048)
  stroke(
    p,
    material(0xaedbc3),
    [
      [-0.03, 1.36, 1],
      [-0.22, 1.38, 1],
      [-0.23, 1.23, 1],
      [-0.05, 1.18, 1],
    ],
    0.034,
    0.98,
  )
  for (let i = 0; i < 10; i++)
    b.box(stone, i % 2 ? grey : 0xb0a089, 0, -0.18 * i - 0.125, 4.65 + 0.367 * i, 3.28, 0.24, 0.42)
  for (let s of [-1, 1]) rail(b, V(1.64 * s, 0, 4.51), V(1.64 * s, -1.56, 7.92), 5, 0.84)
  b.flush()
  const house = (x: number, y: number, z: number, rot: number, hall: boolean) => {
    let h = group(scene, x, y, z, rot),
      b = new Batch(h),
      w = hall ? 5 : 2,
      d = hall ? 2.4 : 1.85
    b.box(stone, grey, 0, -2.08, 0, w * 2 + 1.1, 4.16, d * 2 + 1.1)
    b.box(stone, sand, 0, -0.1, 0, w * 2 + 1.3, 0.2, d * 2 + 1.3)
    for (let s of [-1, 1]) for (let t of [-1, 1]) column(b, w * s, d * t, 3.2, 0.81)
    b.box(wood, rust, 0, 3, 0, w * 2 + 0.6, 0.45, d * 2 + 0.48)
    if (hall) {
      b.box(wood, rust, 0, 1.54, -0.27, 2 * w, 3, d * 2 - 0.7)
      for (let j = -4; j < 5; j++) {
        b.box(paper, 0xffffff, j, 1.68, d - 0.575, 0.88, 1.84, 0.08)
        for (let i = 0; i < 5; i++) b.box(wood, dark, j - 0.4 + i * 0.2, 1.68, d - 0.51, 0.033, 1.84, 0.07)
        for (let i = 0; i < 6; i++) b.box(wood, dark, j, 0.79 + 0.36 * i, d - 0.51, 0.9, 0.045, 0.08)
      }
      for (let j = -4; j <= 4; j += 2) {
        column(b, j, d, 3, 0.68)
        lamp(h, b, j, 3.18, d + 0.37, 0.86)
      }
      board(h, b, '二贤堂', 2.83, d + 0.23, 2, 0.68)
    } else {
      b.box(stone, sand, 0, 0.19, 0, 2.1, 0.38, 1.04)
      b.box(stone, 0x514f4b, 0, 1.35, 0, 1.28, 2, 0.43)
      let inscription = canvas(256, 384, (g) => {
        g.fillStyle = '#403c30'
        g.fillRect(0, 0, 256, 384)
        g.fillStyle = '#d6bb84'
        g.textAlign = 'center'
        g.font = '47px STKaiti,serif'
        ;['醉翁之意', '不在酒', '在乎山水', '之间也'].forEach((s, i) =>
          [...s].forEach((c, j) => g.fillText(c, 214 - i * 57, 88 + j * 68)),
        )
      })
      make(h, new T.PlaneGeometry(1.14, 1.83), material(0xffffff, { map: inscription })).position.set(
        0,
        1.35,
        0.219,
      )
      b.ball(stone, grey, 0, 2.34, 0, 0.672, 0.31, 0.27)
      board(h, b, '意在亭', 2.75, d + 0.15, 1.68, 0.58)
    }
    roof(h, b, 3.32, w + 1.16, d + 1.12, 1.92, hall ? 3.23 : 0, 0.72)
    b.flush()
  }
  house(-12, 3.18, -9, 0.28, true)
  house(11.9, 2.23, -5, -0.52, false)
  const path = [
    [-16.4, 3.11, -6.7],
    [-17.2, 2.95, -0.18],
    [-14.38, 2.68, 2.4],
    [-11.8, 2.21, 2.4],
    [-10.6, 1.8, 2.5],
  ]
  path.push([], [-7, 3.02, -10.6], [-4.1, 2.93, -11.2], [-1.15, 2.95, -12.21])
  for (let i = 1; i < path.length; i++) {
    if (!path[i - 1].length || !path[i].length) continue
    let [x, y, z] = path[i - 1],
      [a, d, c] = path[i],
      len = Math.hypot(a - x, c - z)
    let h = group(scene, (x + a) / 2, (y + d) / 2, (z + c) / 2, Math.atan2(z - c, a - x)),
      b = new Batch(h)
    let n = Math.ceil(len / 2.24)
    b.box(stone, grey, 0, -1.92, 0, len + 0.14, 3.8, 2.2)
    for (let s of [-1, 1])
      for (let j = 0; j <= n; j++) {
        let q = len * (j / n - 0.5)
        column(b, q, 0.8 * s, 2.35, 0.64)
        if (s > 0) lamp(h, b, q, 2.5, 0.86, 0.72)
      }
    b.box(wood, red, 0, 2.25, 0, len + 0.3, 0.3, 1.96)
    roof(h, b, 2.51, len / 2 + 0.4, 1.56, 0.86, len / 2 - 0.04, 0.24)
    b.flush()
  }
}
export function bridge(scene: T.Scene) {
  let h = group(scene, 5.32, 0, 7.65, 0.16),
    b = new Batch(h)
  const y = (x: number) => 0.54 + 2.14 * (1 - (x / 5.65) ** 2)
  const inner = (x: number) =>
    x < -4.23 || x > 4.23 ? -0.93 : -0.45 + 2.56 * Math.sqrt(1 - (x / 4.23) ** 2)
  const archStone = stone.clone()
  archStone.color.set(0x928873)
  const n = 48
  for (let i = 0; i < n; i++) {
    let x = (i / n - 0.5) * 11.3,
      end = x + 11.3 / n,
      h1 = y(x),
      h2 = y(end)
    let v: number[] = [],
      idx: number[] = []
    for (let q of [x, end])
      for (let j of [-1, 1]) for (let height of [inner(q), y(q)]) v.push(q, height, j * 1.09)
    idx.push(1, 3, 7, 7, 5, 1, 2, 6, 7, 7, 3, 2, 4, 0, 1, 1, 5, 4, 0, 4, 6, 6, 2, 0)
    make(
      h,
      geo(
        v,
        idx,
        Array.from({ length: 16 }, (_, i) => (i % 2 ? (i % 4 < 2 ? 0 : 1) : i < 8 ? 0 : 1)),
      ),
      archStone,
    )
    b.rod(stone, i % 2 ? sand : 0xb9ad94, V(x, h1 + 0.04, 0), V(end, h2 + 0.04, 0), 0.164, 2.37, cube)
    if (i % 4 === 0)
      for (let s of [-1, 1]) {
        let k = end + (3 * 11.3) / n
        rail(b, V(x, h1 + 0.088, s * 1.04), V(k, y(k) + 0.088, s * 1.04), 1, 0.88)
      }
  }
  for (let s of [-1, 1]) {
    for (let j = 0; j < 32; j++) {
      let a = (j * PI) / 32,
        c = ((j + 1) * PI) / 32
      let pt = (t: number) => V(4.4 * cos(t), -0.49 + 2.74 * sin(t), 1.117 * s)
      b.rod(stone, j % 2 ? 0x918a75 : 0xb5a588, pt(a), pt(c), 0.318, 0.21, cube)
    }
    for (let j of [-1, 1]) b.box(stone, grey, 5.26 * s, -0.51, j, 1.44, 2, 0.43)
  }
  b.flush()
}
export function gardenLamp(o: T.Object3D, b: Batch, x: number, y: number, z: number) {
  b.box(stone, grey, x, y + 0.13, z, 0.59, 0.26, 0.59)
  b.post(stone, sand, x, y + 0.57, z, 0.78, 0.137)
  b.box(stone, grey, x, y + 1, z, 0.56, 0.16, 0.56)
  b.box(pearl, 0xffffff, x, y + 1.285, z, 0.371, 0.41, 0.371)
  for (let s of [-1, 1])
    for (let t of [-1, 1]) b.box(wood, dark, x + 0.19 * s, y + 1.29, z + 0.19 * t, 0.058, 0.47, 0.062)
  b.post(
    stone,
    0x575c50,
    x,
    y + 1.624,
    z,
    0.34,
    0.519,
    new T.CylinderGeometry(0.14, 1, 1, 4).rotateY(PI / 4),
  )
  b.ball(stone, grey, x, y + 1.84, z, 0.087)
  glow(o, x, y + 1.3, z, 2.3, 0xff961e, 0.52)
}
