import {
  T,
  G,
  P,
  Mat,
  m,
  paint,
  lit,
  box,
  group,
  rod,
  beam,
  cylinder,
  geo,
  mesh,
  label,
  curved,
  pack,
  moveable,
  rand,
  pick,
  canvasTex,
  panel,
  solid,
} from './model'
import { person } from './town'
const silver = paint('#edece3', 0.36, 0.27),
  roofSilver = paint('#c4c9c4', 0.46, 0.24),
  red = paint('#ac302f', 0.42, 0.22),
  gold = paint('#c99959', 0.44, 0.34),
  glass = paint('#263b43', 0.22, 0.33),
  metroGreen = paint('#397d68', 0.4, 0.28),
  railWarm = lit('#c5b794', 0.09),
  rubber = paint('#333838')
const cabinGlass = new T.MeshStandardMaterial({
  color: '#536b71',
  transparent: true,
  opacity: 0.46,
  roughness: 0.16,
  metalness: 0.23,
  depthWrite: false,
  side: T.DoubleSide,
})
const sides = [-1, 1]
function trainCar(p: G, x: number, len: number, lead: number, metro: boolean) {
  const g = group(p, x, 0, 0),
    W = metro ? 0.84 : 0.82,
    H = metro ? 1.3 : 1.43,
    half = len / 2,
    nose = metro ? 1.04 : 2.55
  const color = metro ? metroGreen : red
  function surface(xx: number, a: number, offset = 0): P {
    const q = lead ? Math.max(0, (xx * lead - (half - nose)) / nose) : 0
    const shrink = metro
      ? 1 - 0.51 * q * q * (3 - 2 * q)
      : Math.max(0.052, Math.sqrt(Math.max(0, 1 - q * q)) * (1 - 0.52 * q * q))
    const k = Math.sin(a),
      j = Math.cos(a),
      pw = (u: number, e: number) => Math.sign(u) * Math.pow(Math.abs(u), e)
    const h = H * 0.5 * (1 - (metro ? 0.29 : 0.78) * (q * q * (3 - 2 * q))),
      mid = 0.27 + h - 0.055 * q * q
    return [xx, mid + (h + offset) * pw(j, 0.6), (W * shrink + offset) * pw(k, 0.53)]
  }
  function skin(
    x0: number,
    x1: number,
    a0: number,
    a1: number,
    mat: Mat,
    n: number,
    s: number,
    off = 0,
    shift?: (x: number) => number,
  ) {
    const pos: number[] = [],
      ix: number[] = []
    for (let i = 0; i <= n; i++) {
      const xx = x0 + ((x1 - x0) * i) / n
      for (let j = 0; j <= s; j++) {
        pos.push(...surface(xx, a0 + ((a1 - a0) * j) / s + (shift?.(xx) || 0), off))
        if (i && j) {
          const k = i * (s + 1) + j
          ix.push(k - s - 2, k - 1, k, k - s - 2, k, k - s - 1)
        }
      }
    }
    mat.side = T.DoubleSide
    mesh(g, geo(pos, ix), mat)
  }
  // The upper body is open at the saloon windows. Frames, glazing and seats sit in each opening.
  const sideBegin = -half + (lead < 0 ? nose : 0.25),
    sideEnd = half - (lead > 0 ? nose : 0.25),
    nwin = Math.max(4, Math.floor((sideEnd - sideBegin) / 0.69)),
    step = (sideEnd - sideBegin) / nwin
  const samples = lead ? 45 : 4
  skin(-half, half, -1.14, 1.14, silver, samples, 16)
  skin(-half, half, 1.63, 2 * Math.PI - 1.63, silver, samples, 18)
  for (const dir of sides) {
    const a0 = dir * 1.14,
      a1 = dir * 1.63
    skin(-half, sideBegin, a0, a1, silver, lead < 0 ? 20 : 1, 4)
    skin(sideEnd, half, a0, a1, silver, lead > 0 ? 20 : 1, 4)
    for (let i = 0; i < nwin; i++) {
      const lo = sideBegin + step * i,
        hi = lo + step,
        xc = (lo + hi) / 2
      skin(lo, lo + 0.08, a0, a1, glass, 1, 4)
      skin(hi - 0.08, hi, a0, a1, glass, 1, 4)
      skin(lo, hi, a0, dir * 1.2, glass, 1, 2)
      skin(lo, hi, dir * 1.57, a1, glass, 1, 2)
      box(
        g,
        xc,
        H * 0.61 + 0.27,
        dir * (W - 0.18),
        step - 0.11,
        H * 0.33,
        0.035,
        i % 4 === 1 ? m.honey : railWarm,
      )
      skin(lo + 0.067, hi - 0.067, dir * 1.18, dir * 1.59, cabinGlass, 1, 4, 0.012)
      for (const dx of [-0.16, 0.12]) {
        box(g, xc + dx, H * 0.51 + 0.27, dir * (W - 0.085), 0.118, 0.21, 0.08, m.ink)
        box(g, xc + dx, H * 0.57 + 0.28, dir * (W - 0.08), 0.089, 0.042, 0.08, m.cream)
      }
    }
    const sweep = (xx: number) => {
      const t = lead ? Math.max(0, (xx * lead - half + nose) / nose) : 0
      return dir * (-0.21 * Math.sin(t * Math.PI) - 0.65 * t * t)
    }
    skin(-half, half, dir * 1.7, dir * (metro ? 2.15 : 2.055), color, samples, 4, 0.013, sweep)
    skin(-half, half, dir * 2.075, dir * 2.108, metro ? roofSilver : gold, samples, 2, 0.017, sweep)
    for (const xx of [sideBegin + 0.19, sideEnd - 0.2]) {
      for (const d of [-0.19, 0.19])
        rod(g, surface(xx + d, dir * 1.13, 0.017), surface(xx + d, dir * 2.32, 0.017), 0.015, roofSilver, 4)
      const A = surface(xx - 0.19, dir * 2.32, 0.02),
        B = surface(xx + 0.19, dir * 2.32, 0.02)
      rod(g, A, B, 0.014, roofSilver, 4)
    }
  }
  for (const end of [-1, 1]) {
    const pos: number[] = [end * half, 0.69, 0],
      index: number[] = []
    for (let i = 0; i <= 40; i++) {
      pos.push(...surface(end * half, (i * Math.PI) / 20))
      if (i) index.push(0, i, i + 1)
    }
    const cap = metro && end === lead ? metroGreen : end === lead ? silver : rubber
    cap.side = T.DoubleSide
    mesh(g, geo(pos, index), cap)
  }
  if (metro) {
    for (const d of sides) skin(-half, half, d * 1.035, d * 1.107, metroGreen, samples, 2, 0.012)
    if (lead) {
      const face = group(g, lead * (half + 0.007), 0, 0)
      face.rotation.y = (lead * Math.PI) / 2
      box(face, 0, 0.96, 0, 0.68, 0.43, 0.035, glass)
      box(face, 0, 1.1, 0.023, 0.39, 0.051, 0.012, m.honey)
      for (const dx of [-0.26, 0.26]) box(face, dx, 0.55, 0.02, 0.133, 0.06, 0.034, m.cream)
    }
  }
  if (lead) {
    // Curved wraparound cab glass follows the falling dolphin profile.
    const pos: number[] = [],
      ix: number[] = []
    for (let j = 0; j <= 28; j++) {
      const a = (j / 14 - 1) * 1.3
      for (let i = 0; i <= 7; i++) {
        const bound = 0.24 + 0.11 * Math.cos(a),
          end = 0.57 + 0.1 * Math.cos(a)
        const xx = lead * (half - nose + nose * (bound + ((end - bound) * i) / 7))
        pos.push(...surface(xx, a, 0.024))
        if (i && j) {
          const k = j * 8 + i
          ix.push(k - 9, k - 8, k, k - 9, k, k - 1)
        }
      }
    }
    glass.side = T.DoubleSide
    mesh(g, geo(pos, ix), glass)
    for (const d of sides) {
      const xx = lead * (half - 0.23),
        a = surface(xx, d * 1.44, 0.024),
        b = surface(xx - lead * 0.36, d * 1.27, 0.027)
      rod(g, a, b, 0.044, lead > 0 ? m.cream : red, 9)
    }
  }
  for (const d of sides) {
    const xx = d * (half - (lead === d ? nose * 0.58 : 0.83))
    box(g, xx, 0.24, 0, 0.95, 0.25, 1.17, rubber)
    for (const off of [-0.29, 0.29])
      rod(g, [xx + off, 0.23, -0.69], [xx + off, 0.23, 0.69], 0.215, m.charcoal, 12)
  }
  if (!lead || metro) {
    box(g, 0, H + 0.34, 0, len * 0.43, 0.1, 0.85, roofSilver)
    for (let i = 0; i < 10; i++) box(g, len * (i - 4.5) * 0.033, H + 0.4, 0, 0.04, 0.025, 0.62, m.metal)
  }
  box(g, 0, 0.34, 0, len - (lead ? nose * 0.63 : 0.2), 0.29, 1.32, roofSilver)
  if (!metro && lead) {
    const tex = canvasTex(384, 80, (c) => {
      c.font = 'italic 600 61px "Songti SC",serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = '#28373c'
      c.fillText('复 兴 号', 192, 41)
    })
    const decal = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
    panel(g, -lead * 1.42, 0.74, W + 0.014, 1.04, 0.222, decal)
  }

  return g
}
function consist(p: G, metro: boolean) {
  const g = moveable(group(p))
  const lengths = metro ? [5.15, 4.8, 5.15] : [7.35, 5.6, 5.6, 7.35],
    gap = 0.19,
    all = lengths.reduce((a, b) => a + b) + gap * (lengths.length - 1)
  let xx = -all / 2
  lengths.forEach((l, i) => {
    trainCar(g, xx + l / 2, l, i === 0 ? -1 : i === lengths.length - 1 ? 1 : 0, metro)
    xx += l
    if (i < lengths.length - 1) {
      for (let j = 0; j < 5; j++)
        box(g, xx + (gap * (j + 0.5)) / 5, 1.0, 0, gap / 7, 1.13, 1.48, j % 2 ? rubber : m.metal)
      xx += gap
    }
  })
  if (!metro) {
    const y = 1.85
    box(g, 1.65, y, 0, 1.25, 0.12, 0.46, m.charcoal)
    for (const dz of [-0.16, 0.16]) {
      rod(g, [1.26, y, dz], [2.22, 2.33, dz], 0.041, m.metal)
      rod(g, [2.22, 2.33, dz], [1.58, 2.65, dz], 0.03, m.charcoal)
    }
    rod(g, [1.58, 2.65, -0.58], [1.58, 2.65, 0.58], 0.039, m.charcoal)
  }
  pack(g)
  return g
}
export function viaduct(p: G) {
  const z = -5.7
  for (const x of [-14.6, -7.2, 0.2, 7.6, 15.0]) {
    const column = solid(
      p,
      [
        [-0.58, 0],
        [0.58, 0],
        [0.41, 5.4],
        [0.53, 5.83],
        [1.02, 6.15],
        [-1.02, 6.15],
        [-0.53, 5.83],
        [-0.41, 5.4],
      ],
      0.94,
      m.concrete,
    )
    column.position.set(x, 0.42, z - 0.47)
    box(p, x, 6.51, z, 1.7, 0.35, 2.43, m.concrete)
    for (const dz of [-0.76, 0.76]) box(p, x, 6.75, z + dz, 0.66, 0.18, 0.54, m.charcoal)
  }
  for (let i = 0; i < 9; i++) {
    const xx = (i - 4) * 4.05
    const profile = solid(
      p,
      [
        [-1.74, 0.0],
        [-1.69, -0.16],
        [-1.16, -0.29],
        [-0.89, -0.69],
        [0.88, -0.69],
        [1.18, -0.29],
        [1.68, -0.16],
        [1.74, 0.0],
      ],
      4.036,
      m.concrete,
    )
    profile.rotation.y = Math.PI / 2
    profile.position.set(xx - 2.02, 7.49, z)
  }
  box(p, 0, 7.5, z, 36.58, 0.13, 3.53, m.stone2)
  for (let i = 0; i < 111; i++) box(p, (i - 55) * 0.327, 7.61, z, 0.13, 0.11, 1.58, m.darkstone)
  for (const dz of [-0.63, 0.63]) box(p, 0, 7.72, z + dz, 36.46, 0.115, 0.092, m.steel)
  const pane = new T.MeshStandardMaterial({
    color: '#91b3be',
    transparent: true,
    opacity: 0.23,
    roughness: 0.53,
    depthWrite: false,
    side: T.DoubleSide,
  })
  for (const d of sides) {
    const zz = z + d * 1.64,
      top = d > 0 ? 8.31 : 8.66,
      bottom = 7.73,
      h = top - bottom
    box(p, 0, 7.64, zz, 36.54, 0.2, 0.18, m.concrete)
    for (let i = 0; i <= 36; i++) {
      const xx = i - 18
      box(p, xx, bottom + h / 2, zz, 0.047, h + 0.05, 0.058, m.steel)
      if (i < 36) {
        box(p, xx + 0.5, bottom + h / 2, zz, 0.955, h - 0.03, 0.031, pane)
        for (const f of [0.12, 0.31, 0.79]) box(p, xx + 0.5, bottom + h * f, zz, 0.96, 0.014, 0.038, m.steel)
      }
    }
    box(p, 0, top, zz, 36.12, 0.036, 0.059, m.steel)
  }
  for (const xx of [-16.2, -8.1, 0, 8.1, 16.2]) {
    box(p, xx, 9.0, z - 1.46, 0.115, 3.0, 0.135, m.metal)
    box(p, xx, 10.46, z - 0.74, 0.095, 0.1, 1.8, m.metal)
    rod(p, [xx, 9.59, z - 1.45], [xx, 10.39, z + 0.08], 0.047, m.metal)
    rod(p, [xx, 10.5, z + 0.14], [xx, 10.9, z + 0.14], 0.038, m.steel)
    for (let k = 0; k < 4; k++) cylinder(p, xx, 10.51 + k * 0.082, z + 0.14, 0.085, 0.085, 0.04, m.plaster)
  }
  const copper = paint('#776c54', 0.64, 0.3)
  for (let i = 0; i < 4; i++) {
    const xx = -16.2 + i * 8.1
    curved(
      p,
      [
        [xx, 10.94, z + 0.14],
        [xx + 4.05, 10.71, z + 0.14],
        [xx + 8.1, 10.94, z + 0.14],
      ],
      0.022,
      copper,
      15,
    )
    for (const d of [2, 4, 6]) rod(p, [xx + d, 10.74, z + 0.14], [xx + d, 10.55, z + 0.14], 0.012, copper, 4)
  }
  rod(p, [-18.1, 10.55, z + 0.14], [18.1, 10.55, z + 0.14], 0.025, copper, 6)
  const train = consist(p, false)
  train.scale.y = 1.05
  train.position.set(0, 7.77, z)
  return train
}
const strata = canvasTex(1024, 384, (c) => {
  const beds = [
    ['#8b8063', 0],
    ['#b9a183', 0.09],
    ['#9f896c', 0.22],
    ['#8d8271', 0.37],
    ['#727a70', 0.5],
    ['#9c886f', 0.59],
    ['#b09a80', 0.74],
    ['#81755e', 0.87],
    ['#695e4f', 0.96],
  ] as const
  c.fillStyle = beds[0][0]
  c.fillRect(0, 0, 1024, 384)
  for (let k = 1; k < beds.length; k++) {
    c.beginPath()
    c.moveTo(0, 384)
    for (let x = 0; x <= 1024; x += 5)
      c.lineTo(x, 384 * beds[k][1] + 7 * Math.sin(x * 0.007 + k) + 3 * Math.sin(x * 0.019 - k) + rand(-1, 1))
    c.lineTo(1024, 384)
    c.fillStyle = beds[k][0]
    c.fill()
  }
  for (let i = 0; i < 29000; i++) {
    c.fillStyle = rand() > 0.46 ? 'rgba(49,43,31,.13)' : 'rgba(237,227,192,.17)'
    c.fillRect(rand(0, 1024), rand(0, 384), rand(0.5, 5), rand(0.4, 1.6))
  }
  for (let i = 0; i < 240; i++) {
    const x = rand(0, 1024),
      y = rand(0, 384)
    c.strokeStyle = 'rgba(67,58,42,.17)'
    c.beginPath()
    c.moveTo(x, y)
    c.bezierCurveTo(x + 8, y - 2, x + 22, y + 3, x + rand(23, 63), y + 1)
    c.stroke()
  }
})
const earth = new T.MeshStandardMaterial({ map: strata, roughness: 1 })
export function foundation(p: G, overburden: number) {
  // The soil cover brings the platform to the −10 m exhibit datum.
  const cover = overburden - 0.12
  box(p, 0, cover / 2 - 0.08, 0, 34, cover, 14.99, earth)
  for (let i = 0; i < 32; i++) {
    box(p, -17 + (i + 0.5) * 34 / 32, cover - 0.14, 7.52, 34 / 32 - 0.018, 0.18, 0.17, m.stone2)
  }
  for (let i = 0; i < 10; i++) {
    const x = 9.12 + i * 0.79
    rod(p, [x, -0.23, 7.535], [x, cover - 0.25, 7.51], 0.21, i % 3 ? m.wood : m.darkwood, 9, 0.23)
  }
  box(p, 12.64, cover - 0.23, 7.52, 8.72, 0.19, 0.40, m.wood)
  const base = -4.66
  box(p, 0, base - 0.39, 0, 34.64, 0.63, 15.51, m.ebony)
  box(p, 0, base - 0.69, 0, 34.26, 0.16, 15.18, m.ink)
  box(p, 0, base - 0.12, 0, 34.63, 0.065, 15.5, m.brass)
  box(p, 0, base - 0.62, 0, 34.66, 0.042, 15.52, m.brass)
  box(p, -10.91, base - 0.36, 7.78, 5.14, 0.35, 0.078, m.brass)
  label(
    p,
    -10.91,
    base - 0.36,
    7.824,
    4.82,
    0.265,
    '江南建筑图志   /   JN–04   ·   1:150',
    '#a28b61',
    '#282f28',
    true,
  )
  for (const x of [-13.37, -8.45]) rod(p, [x, base - 0.36, 7.8], [x, base - 0.36, 7.85], 0.035, m.darkwood, 9)
  box(p, -0.515, -2.4, -1.55, 32.97, 4.74, 10.82, earth)
  box(p, -16.59, -2.28, 5.6, 0.82, 4.5, 3.8, earth)
  box(p, 12.12, -2.32, 5.43, 7.71, 4.62, 4.06, earth)
  // Display the embankment piling in a recess on the front cut face.
  box(p, 12.62, -2.27, 7.432, 8.58, 4.48, 0.1, earth)
  for (let i = 0; i < 10; i++) {
    const x = 9.12 + i * 0.79,
      dy = rand(-0.35, 0.32),
      ang = rand(-0.075, 0.085)
    const a = group(p, x, -0.3, 7.53 + rand(-0.08, 0.06))
    a.rotation.z = ang
    const h = 2.75 + dy + Math.sin(i * 2.43) * 0.36
    rod(a, [0, -h, 0], [0, 0, 0], 0.15, pick([m.wood, m.darkwood, m.lightwood]), 9, 0.245)
    for (let j = 0; j < 3; j++) {
      const dz = rand(0.08, 0.16)
      rod(a, [rand(-0.1, 0.1), -0.15, dz], [rand(-0.075, 0.075), -h * 0.85, dz], 0.014, m.lightwood, 4)
    }
    cylinder(a, 0, -h - 0.11, 0, 0.15, 0.037, 0.25, m.wood, 9)
  }
  for (const h of [-0.29, -0.59]) box(p, 12.63, h, 7.54, 8.73, 0.18, 0.37, m.wood)
  for (let k = 0; k < 10; k++)
    box(p, 8.5 + k * 0.886, -0.11, 7.55, 0.86, 0.24, 0.45, pick([m.stone, m.stone2]))
  const recessBack = 4.11
  box(p, -4, -2.32, recessBack, 24.5, 4.45, 0.28, m.white)
  for (let j = 0; j < 6; j++)
    for (let k = 0; k < 27; k++) {
      box(
        p,
        -15.62 + k * 0.89,
        -4.13 + j * 0.657,
        recessBack + 0.16,
        0.87,
        0.637,
        0.052,
        j < 2 ? m.stone2 : m.plaster,
      )
    }
  box(p, -4.0, -1.68, recessBack + 0.22, 24.45, 0.085, 0.065, m.jade)
  // Curved concrete segments extend up the back wall and terminate at the ceiling.
  for (let k = 0; k <= 16; k++) {
    const x = -16.01 + 1.5 * k
    const pts: P[] = [
      [x, -4.53, 3.85],
      [x, -2.05, 3.85],
      [x, -1.22, 4.05],
      [x, -0.57, 4.65],
      [x, -0.3, 5.46],
      [x, -0.27, 7.19],
    ]
    for (let j = 1; j < pts.length; j++) beam(p, pts[j - 1], pts[j], 0.125, 0.13, m.stone2)
  }
  box(p, -4, -0.33, 5.65, 24.12, 0.22, 3.48, m.concrete)
  const light = lit('#ffe1ab', 0.55)
  for (let k = 0; k < 16; k++) {
    box(p, -15.3 + k * 1.49, -0.49, 6.95, 1.22, 0.065, 0.14, light)
    box(p, -15.3 + k * 1.49, -0.47, 5.03, 1.05, 0.05, 0.14, light)
  }
  box(p, -4, -4.46, 5.74, 24.4, 0.23, 3.65, m.darkstone)
  box(p, -4, -3.87, 4.92, 24.32, 0.37, 1.65, m.stone)
  box(p, -4, -3.665, 5.44, 24.31, 0.044, 0.17, paint('#cea653'))
  for (let k = 0; k < 95; k++) box(p, -16.04 + k * 0.255, -3.635, 5.43, 0.093, 0.018, 0.16, m.bamboo)
  for (const x of [-12.5, -3.2, 4.67]) {
    for (const d of [-1, 1]) {
      box(p, x + d * 1.33, -2.12, 4.36, 0.68, 0.88, 0.065, m.darkwood)
      box(p, x + d * 1.33, -2.12, 4.405, 0.55, 0.74, 0.04, m.plaster)
      for (const a of [-0.18, 0.18]) box(p, x + d * 1.33 + a, -2.12, 4.447, 0.033, 0.76, 0.035, m.wood)
      for (const h of [-0.21, 0.21]) box(p, x + d * 1.33, -2.12 + h, 4.446, 0.55, 0.035, 0.037, m.wood)
    }
    label(p, x, -2.11, 4.46, 2.1, 0.67, '平江路站', '#e9e6cf', '#364d45')
    box(p, x, -3.14, 4.49, 1.63, 0.095, 0.38, m.lightwood)
    for (const d of [-0.58, 0.58]) box(p, x + d, -3.38, 4.49, 0.09, 0.42, 0.15, m.metal)
  }
  // A suspended fascia puts the station identity above the moving cars.
  box(p, -7.85, -0.83, 7.18, 9.42, 0.76, 0.19, m.ink)
  label(p, -7.85, -0.82, 7.287, 9.21, 0.626, '平 江 路 站   ·   PINGJIANG RD.', '#344d46', '#f3e4c4')
  label(p, 3.65, -0.86, 6.94, 5.02, 0.5, '苏州轨交  ·  换乘高架高铁  →', '#e5e2cf', '#354e46')
  for (const x of [-14.6, -11, -6.7, -4.65, 0.7, 5.7, 7.45]) person(p, x, -3.66, 5.08, false, 0.86)
  for (const z of [6.07, 7.1]) box(p, -4, -4.25, z, 24.24, 0.09, 0.08, m.steel)
  for (let k = 0; k < 72; k++) box(p, -16.05 + k * 0.339, -4.34, 6.58, 0.13, 0.1, 1.44, m.darkstone)
  // Rightmost portal shows the bolted shield segments in section.
  const port = group(p, 7.96, -2.69, 6.5)
  for (let k = 0; k < 9; k++) {
    const a = (k * Math.PI) / 18,
      b = ((k + 1) * Math.PI) / 18
    const zz = (v: number, r: number) => -Math.cos(v) * r,
      yy = (v: number, r: number) => Math.sin(v) * r
    const o = solid(
      port,
      [
        [zz(a, 2.47), yy(a, 2.47)],
        [zz(b, 2.47), yy(b, 2.47)],
        [zz(b, 2.16), yy(b, 2.16)],
        [zz(a, 2.16), yy(a, 2.16)],
      ],
      0.52,
      k % 2 ? m.stone2 : m.concrete,
    )
    o.rotation.y = -Math.PI / 2
  }
  label(p, 12.82, -3.88, 7.564, 4.0, 0.5, '传统松木桩基础', '#675a45', '#eadcba', true)
  const acrylic = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {},
    vertexShader:
      'varying vec3 n; varying vec3 eye; void main(){vec4 mv=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);eye=-mv.xyz;gl_Position=projectionMatrix*mv;}',
    fragmentShader:
      'varying vec3 n;varying vec3 eye;void main(){float f=pow(max(1.-abs(dot(normalize(n),normalize(eye))),1e-5),3.);gl_FragColor=vec4(.66,.82,.78,.014+.105*f);}',
  })
  panel(p, -0.02, -2.4, 7.81, 34.18, 4.45, acrylic)
  for (const x of [-17.12, 17.12]) {
    const side = panel(p, x, -2.4, 0, 15.58, 4.45, acrylic)
    side.rotation.y = Math.PI / 2
  }
  const trim = paint('#a3b5a7', 0.4, 0.4)
  for (const x of [-17.1, 17.1]) {
    rod(p, [x, -4.6, 7.8], [x, -0.15, 7.8], 0.025, trim)
    rod(p, [x, -0.15, -7.7], [x, -0.15, 7.8], 0.028, trim)
  }
  for (let k = 0; k < 24; k++) {
    const x = -15.72 + k * 0.99
    for (const zz of [5.9, 6.04, 6.18]) box(p, x, -0.467, zz, 0.84, 0.06, 0.036, m.darkstone)
  }
  for (const x of [-14.55, -0.35, 6.75]) {
    box(p, x, -2.87, 4.49, 0.19, 1.58, 0.15, m.steel)
    label(p, x, -2.03, 4.58, 0.68, 0.87, '出口', '#3e7664', '#f4e8c8')
  }
  const train = consist(p, true)
  train.scale.setScalar(0.95)
  train.position.set(-3, -4.18, 6.56)
  return train
}

// The exposed end face is a real bored solid with a recessed lining and bolts.
export function shieldSection(p: G) {
  const z = 4.69,
    cy = -2.42,
    rx = 1.86,
    ry = 1.84
  const shape = new T.Shape()
  shape.moveTo(-7.46, -4.62)
  shape.lineTo(7.49, -4.62)
  shape.lineTo(7.49, -0.01)
  shape.lineTo(-7.46, -0.01)
  shape.closePath()
  const hole = new T.Path()
  hole.absellipse(-z, cy, rx, ry, 0, 2 * Math.PI, true, 0)
  shape.holes.push(hole)
  const block = new T.ExtrudeGeometry(shape, { depth: 1.04, curveSegments: 40, bevelEnabled: false })
  const uv = block.attributes.uv,
    pos = block.attributes.position
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (7.5 - pos.getX(i)) / 15, (pos.getY(i) + 4.65) / 4.65)
  const wall = mesh(p, block, earth, 15.97, 0, 0)
  wall.rotation.y = Math.PI / 2
  const rings = group(p, 0, cy, z),
    matA = paint('#aab5b0'),
    matB = paint('#909f99')
  for (let row = 0; row < 3; row++) {
    const back = 16.01 + row * 0.36
    for (let j = 0; j < 12; j++) {
      const a = ((j + row * 0.44) * Math.PI) / 6 + 0.008,
        b = a + Math.PI / 6 - 0.017,
        outer = 1.854,
        inner = 1.57
      const pts: number[][] = []
      for (let k = 0; k <= 4; k++) {
        const t = a + ((b - a) * k) / 4
        pts.push([outer * Math.cos(t), outer * Math.sin(t)])
      }
      for (let k = 4; k >= 0; k--) {
        const t = a + ((b - a) * k) / 4
        pts.push([inner * Math.cos(t), inner * Math.sin(t)])
      }
      const panel = solid(
        rings,
        pts,
        0.348,
        row === 0 ? m.darkstone : row === 1 ? m.stone2 : (j + row) % 3 ? matA : matB,
      )
      panel.position.x = back
      panel.rotation.y = Math.PI / 2
      if (row === 2)
        for (const f of [0.24, 0.76]) {
          const ang = a + (b - a) * f,
            Y = 1.7 * Math.sin(ang),
            Z = -1.7 * Math.cos(ang)
          rod(rings, [17.083, Y, Z], [17.113, Y, Z], 0.046, m.metal, 8)
        }
    }
  }
  const lining = mesh(
    rings,
    new T.CylinderGeometry(1.549, 1.549, 1.055, 48, 1, true),
    new T.MeshStandardMaterial({ color: '#394a46', roughness: 0.88, side: T.BackSide }),
    16.5,
    0,
    0,
  )
  lining.rotation.z = Math.PI / 2
  const dark = cylinder(rings, 15.98, 0, 0, 1.62, 1.62, 0.035, m.ink, 48)
  dark.rotation.z = Math.PI / 2
  for (const d of [-0.5, 0.5]) box(rings, 16.51, -1.14, d, 1.01, 0.075, 0.072, m.steel)
  box(rings, 16.5, -1.33, 0, 1.01, 0.26, 1.88, m.darkstone)
  for (const d of [-1, 1]) box(rings, 16.51, 0.62, 1.4 * d, 0.85, 0.085, 0.069, m.cream)
  const tag = label(p, 17.035, -3.72, 1.15, 2.62, 0.42, '盾 构 管 片', '#6e7366', '#f2e2bf')
  tag.rotation.y = Math.PI / 2
}
