import * as T from 'three'
import {
  inst,
  canvasTexture,
  V,
  PI,
  TAU,
  sin,
  cos,
  max,
  rnd,
  sample,
  geometry,
  mesh,
  rock,
  leaf,
  plain,
  crystal,
  ell,
  jewel,
  rod,
  glow,
  peaks,
  scene,
  clamp,
} from './core'
const p: number[] = [],
  ix: number[] = [],
  uv: number[] = [],
  cols: number[] = []
const moss = [0x739944, 0x8d9b46, 0x536e37, 0x467953, 0x5c8e45]
const stone = [0x23847a, 0x21626c, 0x146e69, 0x357e72, 0x264956, 0x2b5760, 0x52807b]
function crag(x: number, y: number, z: number, r: number, h: number, depth: number, level: boolean = false) {
  const sides = level ? 56 : 12,
    offset = rnd(0, TAU),
    drift = rnd(-0.23, 0.23),
    driftZ = rnd(-0.2, 0.2)
  const a = Array.from({ length: sides }, () => rnd(0.73, 1.19)),
    b = a.map(() => rnd(0, 1))
  const rows = [
    [0, 0.59],
    [0.018, 0.9],
    [0.09, 1],
    [0.19, 0.91],
    [0.27, 0.78],
    [0.43, 0.8],
    [0.55, 0.6],
    [0.75, 0.36],
    [1, 0.025],
  ]
  const base = new T.Color(sample(stone)),
    green = new T.Color(sample(moss)),
    white = new T.Color(0xc4bab0)
  const root = p.length / 3
  for (let j = 0; j < rows.length; j++) {
    const [t, width] = rows[j]
    for (let i = 0; i <= sides; i++) {
      const k = i % sides,
        theta = (k * TAU) / sides + offset + 0.07 * t,
        edge = a[k] * rnd(0.88, 1.09)
      const rad = level && j < 2 ? 0.93 + (a[k] - 0.95) * 0.27 : width * edge
      const X = cos(theta) * rad + drift * t,
        Z = sin(theta) * rad + driftZ * t
      const Y =
        level && j === 0
          ? 0
          : h * t + (level ? 1 : Math.min(r, h * 0.11)) * ((b[k] - 0.35) * 0.59 + rnd(-0.17, 0.15))
      const px = x + r * X
      let pz = z + depth * Z
      if (px > -6.64 && px < 1.6 && z < 17 && pz > 7.95) pz = 7.95 + 0.12 * (pz - 7.95)
      if (px > -27 && px < -19 && z < 13 && pz > 7.87) pz = 7.87 + 0.12 * (pz - 7.87)
      let py = y - Y
      // Trim the stone along the approaches to the three landings.
      if (z < 16 && Math.abs(px) < 13) {
        if (pz > 3.9 && Math.abs(px - (5.16 - 0.29 * (pz - 4))) < 1.99)
          py = Math.min(py, 8.99 - 0.165 * max(0, pz - 6))
        if (Math.abs(px) > 6 && pz < 2 && pz > -3.8) py = Math.min(py, 8.97)
      }
      if (z < 14 && px > 15 && px < 20 && Math.abs(pz) < 2) py = Math.min(py, 5.96)
      if (px < -17 && px > -21 && pz > 1 && pz < 5.25) py = Math.min(py, 3.94)
      p.push(px, py, pz)
      uv.push((px + 0.78 * pz) * 0.23, (y - Y) * 0.157)
      const col =
        j < 1
          ? green.clone()
          : base
              .clone()
              .lerp(white, b[k] * b[k] * 0.65)
              .lerp(green, j === 1 ? 0.66 : j < 5 ? 0.16 : 0)
      cols.push(...col.multiplyScalar(rnd(0.76, 1.28) * (1 - t * 0.72)).toArray())
      const v = p.length / 3 - 1
      if (i * j) ix.push(v - sides - 2, v - sides - 1, v, v - sides - 2, v, v - 1)
    }
  }
  const mid = p.length / 3
  p.push(x, y, z)
  cols.push(...green.toArray())
  uv.push(0.5, 0.5)
  for (let i = 0; i < sides; i++) ix.push(root + i + 1, root + i, mid)
}
const foliage = new T.PlaneGeometry()
function leaves(pink: boolean) {
  let seed = 7458
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  const map = canvasTexture(256, 256, (c) => {
    for (let i = 0; i < 125; i++) {
      const a = random() * TAU,
        R = Math.sqrt(random()) * 99,
        x = 128 + R * cos(a),
        y = 128 + R * sin(a)
      for (let j = 0; j < 16; j++) {
        const u = x + random() * 32 - 16,
          v = y + random() * 30 - 15
        const value = Math.floor(195 + random() * 60 - v * 0.28)
        c.fillStyle = 'rgb(' + [value, value, value] + ')'
        c.beginPath()
        c.ellipse(u, v, pink ? 4 + random() * 4 : 1.6, pink ? 4 : 11, random() * PI, 0, TAU)
        c.fill()
      }
    }
  })
  const mat = new T.MeshLambertMaterial({
    map,
    alphaTest: 0.39,
    side: T.DoubleSide,
    emissive: pink ? 0x4d0e18 : 0x05130e,
  })
  return mat
}
const peach = leaves(true),
  needle = leaves(false)
function tuft(pos: T.Vector3, r: number, pink: boolean, c: number, i: number) {
  for (let j = 0; j < 3; j++) {
    const q = new T.Quaternion().setFromEuler(
      new T.Euler(j === 2 ? -1.31 : -0.4, i * 2.39 + j * PI * 0.5, 0.16 * sin(i * 3.56), 'YXZ'),
    )
    const size = new V(r * 3.2, r * (pink ? 2.73 : j === 2 ? 2.44 : 1.64), 1)
    inst(foliage, pink ? peach : needle, c, pos, size, q)
  }
}
const bark = 0x4f3528
export function tree(x: number, y: number, z: number, s: number, pink = false, dir = 1) {
  const root = new V(x, y - 0.21 * s, z),
    next = (p: T.Vector3, X: number, Y: number, Z: number) =>
      p.clone().add(new V(X * dir, Y, Z).multiplyScalar(s))
  let a = root
  for (let j = 0; j < 3; j++) {
    const angle = j * 2.25,
      foot = next(a, 0.45 * cos(angle), 0.2, 0.45 * sin(angle))
    rod(next(a, 0, 0.39, 0), foot, 0.113 * s, bark, plain, 6, 0.28)
  }
  for (let i = 0; i < 5; i++) {
    const b = next(a, [0.07, 0.34, 0.26, -0.12, 0.14][i], 0.38, rnd(-0.12, 0.12))
    rod(a, b, s * (0.135 - i * 0.021), bark, plain, 7, 0.72)
    if (i > 0)
      for (let l = 0; l < 2; l++) {
        const k = i * 2.36 + l * PI,
          L = (5.7 - i) * 0.27
        const elbow = next(b, L * cos(k) * 0.72, 0.13, L * sin(k) * 0.72),
          tip = next(elbow, L * cos(k) * 0.26, 0.15, L * sin(k) * 0.26)
        rod(b, elbow, 0.068 * s, bark, plain, 5, 0.57)
        rod(elbow, tip, 0.04 * s, bark, plain, 5, 0.44)
        const shade = pink
          ? [0xae1c43, 0xf44770, 0xff8c96, 0xffced5]
          : [0x042d2b, 0x0a5447, 0x357b52, 0x829c47]
        const R = s * (pink ? 0.64 : 0.72) * rnd(0.7, 1.25)
        ell(tip, R * 0.81, R * (pink ? 0.37 : 0.18), R * 0.59, shade[0])
        for (let q = 0; q < 8; q++) {
          const u = rnd(0, TAU),
            v = rnd(0, 0.94),
            r = R * rnd(0.26, 0.53)
          const pos = tip
            .clone()
            .add(new V(v * R * cos(u), (0.42 - v * 0.29) * R * rnd(0.28, 1.45), v * R * sin(u) * 0.8))
          const tint = shade[q < 3 ? 1 : q < 6 ? 2 : 3]
          ell(pos, r * 0.76, r * (pink ? 0.59 : 0.32), r * 0.68, tint, leaf)
          tuft(pos, r, pink, tint, q + i * 8 + l * 7)
        }
      }
    a = b
  }
}
export function island(
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  trees: number,
  guardian = false,
) {
  crag(x, y, z, r, h, r, true)
  const count = Math.floor(11 + r * 2.5)
  for (let j = 0; j < count; j++) {
    const a = (j * TAU) / count,
      dx = cos(a),
      dz = sin(a),
      rad = r * rnd(0.7, 0.98),
      size = r * rnd(0.14, 0.38)
    const yy = y - (guardian ? rnd(-1.1, 2) : rnd(0, 2.55))
    const X = x + dx * rad,
      Z = z + dz * rad
    crag(X, yy, Z, size, rnd(0.38, 0.87) * h, size * rnd(0.8, 1.35))
    for (let k = 0; k < 4; k++) {
      const Y = yy - rnd(0.02, 1.6)
      crag(
        X + dx * size * rnd(0.65, 1.05),
        Y,
        Z + dz * size * rnd(0.65, 1.05),
        size * rnd(0.13, 0.42),
        rnd(0.17, 0.66) * h,
        size * 0.42,
      )
    }
    if (!((x === 0 && dz > 0.49) || (x === -23 && dz > 0.51)))
      for (let k = 0; k < 5; k++)
        ell(
          new V(X + rnd(-0.58, 0.58) * size, yy - 0.07, Z + rnd(-0.58, 0.58) * size),
          size * 0.46,
          0.35,
          size * 0.43,
          sample(moss),
        )
    const tx = X + dx * size * 0.45,
      tz = Z + dz * size * 0.45
    if (
      !(x === -7 && dz > 0.1) &&
      j % Math.ceil(count / trees) === 0 &&
      !(x === 0 && dz > 0.5) &&
      !(x === -23 && dz > 0.8)
    )
      tree(tx, yy, tz, rnd(0.61, 1.34), j % 5 === 0, dx > 0 ? 1 : -1)
    if (j % 3 === 0) {
      for (let k = 0; k < 4; k++) {
        const H = rnd(1, 2.95),
          pt = new V(
            X + dx * size * 0.67 + rnd(-0.5, 0.5),
            yy - rnd(0.32, 0.58) * h,
            Z + dz * size * 0.67 + rnd(-0.5, 0.5),
          )
        ell(pt, H * 0.09, H, H * 0.11, 0x168894, crystal, jewel, rnd(-0.4, 0.4))
        if (k === 0) glow(pt.x, pt.y, pt.z, 4.5, 0x16e7eb, 0.43)
      }
    }
  }
  for (let i = 0; i < count * 0.8; i++) {
    const a = rnd(0, TAU),
      q = rnd(0.21, 0.68) * r
    crag(x + q * cos(a), y - h * 0.26, z + q * sin(a), r * rnd(0.09, 0.32), h * rnd(0.42, 0.76), r * 0.22)
  }
  if (guardian)
    for (let k = 0; k < 7; k++) {
      const A = k * 2.4,
        X = x + r * 0.46 * cos(A),
        Z = z + r * 0.46 * sin(A),
        h0 = rnd(1.5, 5.9)
      crag(X, y + h0, Z, 1.5, h0 + 3, 1.6)
      if (k % 2 === 0) tree(X, y + h0, Z, rnd(0.7, 1.1))
    }
}
export function land() {
  peaks.forEach(([x, y, z, r], i) => island(x, y, z, r, [29, 20, 23, 16, 21, 18, 24][i], 9, i > 3))
  for (const [x, y, z, s] of [
    [-7.2, 9, 1, 2.1],
    [7.1, 9, 1.6, 1.7],
    [-6.2, 9, 4.8, 1.34],
    [2.56, 9, 6.5, 0.89],
    [-26.7, 4, 4.4, 1.64],
    [19, 6, 2.6, 1.56],
    [25, 6, -2, 1.28],
    [-10.6, -2, 25.1, 1.97],
    [-2.74, -2, 25.7, 1.76],
    [-19.7, 4, 5, 1.14],
  ])
    tree(x, y, z, s, true, x < 0 ? -1 : 1)
  for (const [x, y, z, s] of [
    [-8.1, 9, -2, 2.6],
    [8, 9, -1, 2.4],
    [-25.93, 4, 6.76, 1.47],
    [24, 6, 3, 1.4],
    [-11.4, -2, 27, 1.52],
    [-2.58, -2, 27, 1.54],
  ])
    tree(x, y, z, s, false, x < 0 ? -1 : 1)
  const o = mesh(geometry(p, ix, uv, cols), rock, scene)
  o.castShadow = o.receiveShadow = true
  p.length = ix.length = cols.length = uv.length = 0
}
