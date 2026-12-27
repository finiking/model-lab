import * as T from 'three'
import {
  P,
  group,
  mesh,
  box,
  ell,
  rod,
  cyl,
  wire,
  torus,
  sign,
  wood,
  stone,
  plaster,
  metal,
  iron,
  bronze,
  amber,
  teal,
  glow,
  between,
  pick,
  bake,
  rand,
  snowCap,
  surface,
  motion,
  canvas,
  cfont,
} from './craft'
import { lantern, table, crate, stool, bulb, festoon, steamSources } from './life'

const ivory = surface('tile', 1.6, 1, '#c3b19d'),
  terra = surface('tile', 1, 1, '#ac7868')
const paneColors = [
  '#ffc17c',
  '#ffdfa4',
  '#8eb9ba',
  '#8295a6',
  '#f5c99b',
  '#354450',
  '#5c7177',
  '#8c9f9e',
].map((x, i) => glow(x, i < 2 ? 1.56 : i === 4 ? 1.25 : 0.85))
// Backlit rooms are painted at miniature scale, with a lit ceiling, upholstered
// silhouettes and sheer folded curtains behind the projecting steel window grilles.
const rooms = Array.from({ length: 14 }, (_, k) => {
  const c = canvas(160, 144),
    a = c.getContext('2d')!,
    shade = k % 7,
    lit = shade !== 5
  const palettes = [
    ['#ffdfa3', '#da9562', '#62473a'],
    ['#f5c489', '#d49964', '#66564c'],
    ['#b9d5d0', '#8da4a4', '#42565f'],
    ['#d3e2df', '#a9bcc5', '#576877'],
    ['#ffe8b2', '#d9b48b', '#806c5c'],
    ['#617282', '#495862', '#2c3542'],
    ['#bdc6b8', '#909d8a', '#616f69'],
  ]
  const [hi, mid, lo] = palettes[shade],
    grad = a.createRadialGradient(74, 40, 7, 76, 54, 104)
  grad.addColorStop(0, hi)
  grad.addColorStop(0.63, mid)
  grad.addColorStop(1, lo)
  a.fillStyle = grad
  a.fillRect(0, 0, 160, 144)
  a.fillStyle = lo
  a.globalAlpha = 0.39
  a.beginPath()
  a.moveTo(0, 0)
  a.lineTo(22, 17)
  a.lineTo(22, 119)
  a.lineTo(0, 144)
  a.fill()
  a.fillRect(23, 116, 127, 28)
  a.globalAlpha = 1
  if (k % 3 === 0) {
    a.fillStyle = lo
    a.fillRect(34, 92, 67, 9)
    a.fillRect(40, 99, 4, 27)
    a.fillRect(91, 99, 4, 26)
    a.fillRect(55, 73, 22, 16)
    a.fillStyle = '#776b5c'
    a.fillRect(75, 86, 13, 5)
  }
  if (k % 3 === 1) {
    a.fillStyle = lo
    a.fillRect(37, 40, 41, 32)
    a.fillStyle = mid
    a.fillRect(40, 43, 35, 26)
    a.fillStyle = lo
    a.fillRect(81, 104, 39, 19)
  }
  if (lit && k % 2 === 0) {
    a.fillStyle = lo
    a.fillRect(83, 0, 1.7, 25)
    a.fillStyle = hi
    a.beginPath()
    a.ellipse(84, 28, 12, 4, 0, 0, 6.28)
    a.fill()
  }
  const sw = k % 2 === 0 ? 33 : 49
  for (let j = 0; j < sw; j++) {
    a.fillStyle = j % 8 < 3 ? hi : lo
    a.globalAlpha = 0.18 + 0.15 * Math.sin(j * 0.52) * Math.sin(j * 0.52)
    a.fillRect(j, 0, 1, 132 - j * 0.18)
    if (k % 3 !== 0) a.fillRect(159 - j * 0.66, 0, 1, 139 - j * 0.3)
  }
  a.globalAlpha = 1
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return new T.MeshBasicMaterial({ map: t, color: new T.Color().setScalar(lit ? 1.42 : 0.89) })
})
const drip = (() => {
  const c = canvas(64, 128),
    a = c.getContext('2d')!
  for (let j = 0; j < 38; j++) {
    const x = rand() * 64,
      h = 12 + rand() * 113,
      ln = a.createLinearGradient(x, 0, x, h)
    ln.addColorStop(0, 'rgba(58,43,34,.61)')
    ln.addColorStop(1, 'rgba(46,50,43,0)')
    a.fillStyle = ln
    a.fillRect(x, 0, 1 + rand() * 3, h)
  }
  return new T.MeshBasicMaterial({
    map: new T.CanvasTexture(c),
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
  })
})()
const cement = '#aaa49a',
  pipe = '#7c7569'
export function railing(
  p: P,
  x1: number,
  x2: number,
  y: number,
  z: number,
  c: string | T.Material = iron,
  h = 0.66,
) {
  const n = Math.ceil((x2 - x1) / 0.87)
  for (let k = 0; k <= n; k++) {
    const x = x1 + ((x2 - x1) * k) / n
    rod(p, [x, y, z], [x, y + h, z], 0.027, c)
  }
  for (const k of [0.46, 1]) rod(p, [x1, y + h * k, z], [x2, y + h * k, z], 0.028, c)
}
function windowBay(parent: P, x: number, y: number, z: number, w: number, h: number, cage: boolean) {
  const g = group(parent)
  g.position.set(x, y, z)
  box(g, 0, 0, 0, w + 0.1, h + 0.1, 0.063, '#726c67')
  box(g, 0, 0.008, 0.04, w - 0.06, h - 0.07, 0.042, pick(rooms))
  mesh(g, new T.PlaneGeometry(w * 0.97, 0.37), drip, 0, -h * 0.52 - 0.19, 0.017)
  for (const q of [-0.48, 0, 0.48]) box(g, w * q, 0, 0.09, 0.035, h, 0.042, '#565b59')
  box(g, 0, h * 0.21, 0.09, w, 0.028, 0.04, '#6b7069')
  box(g, 0, -h * 0.53, 0.08, w + 0.17, 0.074, 0.21, cement)
  if (cage) {
    const ironColor = pick(['#888579', '#666e6d', '#b1a89b'])
    for (let k = 0; k < 7; k++) {
      const xx = (k / 6 - 0.5) * w
      rod(g, [xx, -h * 0.46, 0.33], [xx, h * 0.47, 0.33], 0.014, ironColor)
    }
    for (const yy of [-0.47, -0.05, 0.46]) {
      rod(g, [-w * 0.51, yy * h, 0.33], [w * 0.51, yy * h, 0.33], 0.019, ironColor)
      for (const d of [-1, 1])
        rod(g, [d * w * 0.5, yy * h, 0.33], [d * w * 0.5, yy * h, 0.08], 0.016, ironColor)
    }
    if (rand() > 0.48) {
      cyl(g, w * 0.23, -h * 0.36, 0.22, 0.087, 0.16, '#9b5639')
      for (let j = 0; j < 5; j++)
        ell(
          g,
          w * 0.23 + between(-0.06, 0.06),
          -h * 0.22 + rand() * 0.09,
          0.21 + between(-0.04, 0.04),
          0.04,
          0.085,
          0.035,
          pick(['#638159', '#899568', '#527457']),
        )
    }
  }
  if (rand() > 0.6) {
    box(g, w * 0.28, -h * 0.71, 0.16, 0.39, 0.245, 0.22, '#b6b6a6')
    const fan = torus(g, w * 0.29, -h * 0.71, 0.279, 0.083, 0.012, '#646c68')
    fan.scale.z = 0.7
    for (let j = -2; j <= 2; j++)
      box(g, w * 0.29, -h * 0.71 + j * 0.028, 0.28, 0.155, 0.012, 0.008, '#69706b')
  }
}
function neonLetters(p: P, x: number, y: number, z: number, w: number, h: number, txt: string) {
  const c = canvas(768, 160),
    a = c.getContext('2d')!
  a.textAlign = 'center'
  a.textBaseline = 'middle'
  a.font = 'bold 114px ' + cfont
  a.shadowColor = '#ff4930'
  a.shadowBlur = 8
  a.fillStyle = '#ff7250'
  a.fillText(txt, 384, 83, 735)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  const m = new T.MeshBasicMaterial({
    map: t,
    color: new T.Color(4.4, 2.05, 1.42),
    transparent: true,
    alphaTest: 0.08,
    side: T.DoubleSide,
  })
  mesh(p, new T.PlaneGeometry(w, h), m, x, y, z)
}
export const beamZ = -3.6,
  beamY = 8.0
export function elevated(p: P) {
  const x = -8.4,
    z = -3.6,
    w = 7.15,
    d = 5.9,
    base = 3.22,
    f = 1.63,
    front = z + d / 2,
    end = x + w / 2,
    top = base + 7 * f
  box(p, x, base - 0.13, z, w + 0.42, 0.26, d + 0.32, cement)
  for (let j = 0; j < 7; j++) {
    const yy = base + j * f,
      pass = j >= 2 && j <= 4,
      wall = j % 3 === 1 ? terra : ivory
    if (pass) {
      for (const dir of [-1, 1]) {
        const dd = (d - 2.6) / 2
        box(p, x, yy + f / 2, z + dir * (d / 2 - dd / 2), w, f, dd, wall)
        box(p, x, yy + 0.065, z + dir * (d / 2 - dd / 2), w + 0.15, 0.13, dd + 0.08, cement)
      }
    } else {
      box(p, x, yy + f / 2, z, w, f, d, wall)
      box(p, x, yy + 0.065, z, w + 0.16, 0.13, d + 0.1, cement)
    }
    for (let k = 0; k < 5; k++) {
      const xx = x + (k - 2) * 1.37
      windowBay(p, xx, yy + 0.88, front + 0.03, k === 2 ? 0.77 : 1.04, 0.86, rand() > 0.27)
      if (rand() > 0.63) {
        box(p, xx + 0.12, yy + 0.25, front + 0.035, 0.07, 0.32, 0.026, '#968679')
      }
    }
    for (const dir of [-1, 1])
      for (const zz of [z - 2.19, z - 0.73, z + 0.73, z + 2.19]) {
        if (pass && Math.abs(zz - z) < 1.31) continue
        const g = group(p)
        g.position.set(x + (dir * w) / 2, yy + 0.87, zz)
        g.rotation.y = (dir * Math.PI) / 2
        windowBay(g, 0, 0, 0.02, 0.86, 0.83, rand() > 0.45)
      }
    if (j === 3 || j === 5) {
      const xx = x + 0.9
      rod(p, [xx - 0.65, yy + 0.65, front + 0.35], [xx + 0.65, yy + 0.61, front + 0.35], 0.016, iron)
      for (let k = 0; k < 4; k++) {
        const cloth = box(
          p,
          xx - 0.44 + k * 0.26,
          yy + 0.47,
          front + 0.35,
          0.176,
          0.31,
          0.039,
          pick(['#9b5e56', '#e5d2ad', '#677c98', '#aa9768']),
        )
        cloth.rotation.z = between(-0.14, 0.14)
      }
    }
  }
  for (const xx of [x - w * 0.48, x + w * 0.48]) {
    cyl(p, xx, base + f * 3.5, front + 0.13, 0.059, f * 7, pipe)
    for (let k = 0; k < 8; k++) box(p, xx, base + k * 1.44, front + 0.13, 0.145, 0.035, 0.16, iron)
  }
  box(p, x, top + 0.06, z, w + 0.37, 0.25, d + 0.34, '#777b76')
  snowCap(box(p, x, top + 0.194, z, w + 0.27, 0.035, d + 0.29, snowMat))
  for (const dir of [-1, 1]) {
    box(p, x, top + 0.27, z + dir * d * 0.5, w + 0.12, 0.32, 0.115, '#b7a999')
    box(p, x + dir * w * 0.5, top + 0.27, z, 0.11, 0.32, d, '#b7a999')
  }
  box(p, x - 1.43, top + 0.76, z - 0.83, 2.19, 1.4, 2.16, plaster)
  box(p, x - 1.43, top + 1.5, z - 0.83, 2.46, 0.18, 2.43, cement)
  box(p, x - 1.5, top + 0.64, z + 0.268, 0.72, 1.18, 0.05, '#657470')
  for (const xx of [x + 1.3, x + 2.5]) {
    for (const k of [-1, 1]) box(p, xx + k * 0.32, top + 0.28, z - 1.64, 0.1, 0.58, 0.15, iron)
    cyl(p, xx, top + 1.05, z - 1.64, 0.56, 1.13, '#8a9c9b')
    for (const yy of [0.56, 0.86, 1.22, 1.55]) cyl(p, xx, top + yy, z - 1.64, 0.578, 0.055, metal)
    ell(p, xx, top + 1.62, z - 1.64, 0.56, 0.16, 0.56, '#a5afaa')
  }
  const ladder = group(p)
  ladder.position.set(x + w * 0.44, top - 0.71, z - 0.75)
  ladder.rotation.y = Math.PI / 2
  for (const k of [-1, 1]) rod(ladder, [k * 0.18, -1.33, 0], [k * 0.18, 1.36, 0], 0.021, iron)
  for (let k = 0; k < 11; k++)
    rod(ladder, [-0.18, -1.3 + k * 0.24, 0], [0.18, -1.3 + k * 0.24, 0], 0.022, iron)
  for (const xx of [x - 2.86, x - 0.42]) {
    cyl(p, xx, top + 0.48, z - 2.09, 0.081, 0.76, '#6a7471')
    ell(p, xx, top + 0.87, z - 2.09, 0.146, 0.053, 0.146, '#999e93')
  }
  rod(p, [x - 1.52, top + 1.55, z - 0.81], [x - 1.52, top + 2.24, z - 0.81], 0.019, iron)
  for (let j = 0; j < 4; j++)
    rod(
      p,
      [x - 1.91 + j * 0.061, top + 1.85 + j * 0.08, z - 0.81],
      [x - 1.13 - j * 0.061, top + 1.85 + j * 0.08, z - 0.81],
      0.014,
      metal,
    )
  const solar = group(p)
  solar.position.set(x + 0.7, top + 0.42, z + 0.54)
  solar.rotation.x = -0.35
  for (let j = 0; j < 11; j++) box(solar, j * 0.103, 0, 0, 0.079, 0.07, 1.09, '#314d63')
  box(solar, 0.51, 0.05, -0.54, 1.37, 0.22, 0.22, '#b3bbac')
  for (const xx of [-2.26, 0, 2.26]) {
    box(p, x + xx, top + 0.78, front - 0.06, 0.063, 1.1, 0.075, iron)
    rod(p, [x + xx, top + 0.27, front - 0.9], [x + xx, top + 1.2, front - 0.06], 0.038, iron)
  }
  box(p, x, top + 0.68, front - 0.06, 5.45, 0.042, 0.05, iron)
  neonLetters(p, x, top + 1.01, front, 5.67, 1.2, '重庆 · 山城')
  box(p, x - w / 2 - 0.015, top - 2.31, front + 0.31, 0.71, 4.57, 0.49, '#354a4a')
  for (const e of [-1, 1])
    box(p, x - w / 2 - 0.015 + e * 0.321, top - 2.31, front + 0.57, 0.029, 4.43, 0.025, teal)
  sign(
    p,
    x - w / 2 - 0.015,
    top - 2.31,
    front + 0.568,
    0.62,
    4.36,
    '雾都山城',
    '#204849',
    '#93f7de',
    '',
    'vertical',
  )
  for (const dir of [-1, 1]) {
    const xx = x + dir * (w / 2 + 0.09)
    for (const side of [-1, 1]) box(p, xx, 8.89, z + side * 1.42, 0.35, 4.95, 0.31, '#aaa797')
    box(p, xx, 11.3, z, 0.36, 0.36, 3.12, '#a3a295')
    box(p, xx, 7.42, z, 0.4, 0.23, 3.04, cement)
  }
  sign(
    p,
    end + 0.293,
    10.84,
    z,
    2.62,
    0.55,
    '李子坝站 · LIZIBA',
    '#1c4242',
    '#d5eee0',
    '',
    'station',
    Math.PI / 2,
  )
  box(p, 0, beamY - 0.37, beamZ, 34.7, 0.74, 0.59, '#abab9d')
  box(p, 0, beamY - 0.81, beamZ, 34.7, 0.16, 0.71, '#80867e')
  for (const side of [-1, 1]) {
    box(p, 0, beamY - 0.73, beamZ + side * 0.94, 34.65, 0.105, 0.49, '#777b71')
    railing(p, -17.32, 17.32, beamY - 0.67, beamZ + side * 1.14, '#8c9a93', 0.57)
  }
  for (const xx of [-15.42, -8.4, -1.05, 6.8, 14.3]) {
    box(p, xx, (beamY - 0.98) / 2, beamZ, 0.51, beamY - 0.98, 0.62, '#93968c')
    box(p, xx, beamY - 1.12, beamZ, 0.86, 0.36, 2.2, '#a9aa9c')
    for (const s of [-1, 1]) {
      rod(p, [xx, beamY - 2.02, beamZ], [xx, beamY - 1.03, beamZ + s * 0.83], 0.19, cement)
      box(p, xx, beamY - 0.88, beamZ + s * 0.84, 0.52, 0.15, 0.4, iron)
      for (const k of [-1, 1])
        cyl(p, xx + k * 0.174, beamY - 0.779, beamZ + s * 0.84, 0.046, 0.08, bronze)
    }
  }
  const frost = group(p),
    frostPaint = new T.MeshStandardMaterial({ color: '#bdc9ce', roughness: 0.95 })
  for (let j = 0; j < 7; j++)
    for (let k = 0; k < 5; k++) {
      box(
        frost,
        x + (k - 2) * 1.37,
        base + j * f + 0.88 - 0.86 * 0.53 + 0.041,
        front + 0.15,
        k === 2 ? 0.88 : 1.14,
        0.029,
        0.19,
        frostPaint,
      )
    }
  for (const s of [-1, 1]) box(frost, x, top + 0.44, z + s * d * 0.5, w + 0.12, 0.033, 0.16, frostPaint)
  bake(frost)
  snowCap(frost)
  // Rear ventilation and service annex, stepped into the hillside.
  box(p, x - 2.93, 2.03, z - 0.34, 2.35, 3.81, 5.47, stone)
  box(p, x, 1.8, z - 0.3, 6.94, 3.2, 5.0, stone)
}
const roofPaint = ['#34464c', '#3e5155', '#485a5b', '#526366', '#374c50', '#687271']
const snowMat = new T.MeshStandardMaterial({ color: '#bcc6cd', roughness: 0.98, side: T.DoubleSide })
snowMat.onBeforeCompile = (s) => {
  s.vertexShader =
    'varying vec3 sp;\n' +
    s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsp=position;')
  s.fragmentShader =
    'varying vec3 sp;\n' +
    s.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
 float ridges=cos(sp.x*32.7);float drift=sin(sp.x*2.23+sp.z*3.1)*.27+sin(sp.z*7.2-sp.x*.75)*.17; if(ridges+drift>.95)discard;diffuseColor.rgb*=.88+.10*drift-.07*ridges;`,
    )
}

export function chineseRoof(p: P, x: number, y: number, z: number, w: number, d: number, rise: number) {
  const g = group(p)
  g.position.set(x, y, z)
  const n = Math.ceil(w / 0.19),
    segments = Math.max(5, Math.round(d / 0.67)),
    inset = Math.min(d * 0.35, w * 0.21)
  const pt = (xx: number, v: number, side: number) => {
    const edge = Math.pow(Math.abs(xx / (w * 0.5)), 4)
    return [
      xx * (1 - (2 * inset * (1 - v)) / w),
      rise * (1 - v) * (1 - v * 0.45) + edge * (0.19 + v * v * 0.66),
      side * (d * 0.5 * v + edge * v * 0.14),
    ]
  }
  for (const side of [-1, 1]) {
    const coords: number[] = [],
      indices: number[] = []
    for (let a = 0; a <= n; a++)
      for (let b = 0; b <= segments; b++) {
        coords.push(...pt(-w / 2 + (w * a) / n, b / segments, side))
        if (a < n && b < segments) {
          const i = a * (segments + 1) + b
          indices.push(i, i + 1, i + segments + 2, i, i + segments + 2, i + segments + 1)
        }
      }
    const rg = new T.BufferGeometry()
    rg.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    rg.setIndex(indices)
    rg.computeVertexNormals()
    const m = new T.MeshStandardMaterial({
      color: '#33474d',
      side: T.DoubleSide,
      roughness: 0.37,
      metalness: 0.13,
    })
    mesh(g, rg, m)
    const snow = mesh(g, rg, snowMat, 0, 0.073, 0)
    snowCap(snow)
    for (let a = 0; a <= n; a++) {
      const xx = -w / 2 + (w * a) / n
      for (let b = 0; b < segments; b++) {
        const a1 = pt(xx, b / segments, side),
          a2 = pt(xx, (b + 1) / segments, side)
        rod(g, a1, a2, 0.058, pick(roofPaint))
        const lip = a2.map((v, i) => v + (a1[i] - v) * 0.083)
        rod(g, lip, a2, 0.067, '#5e7070')
        if (a % 2 === 0) {
          const ridge = [...a2]
          ridge[1] += 0.009
          rod(g, ridge, [ridge[0] + (w / n) * 0.78, ridge[1], ridge[2]], 0.019, '#526366')
        }
      }
      const E = pt(xx, 1, side)
      ell(g, E[0], E[1] - 0.021, E[2], 0.066, 0.068, 0.068, '#536568')
    }
    const edgePts = Array.from({ length: 17 }, (_, i) => pt(-w / 2 + (w * i) / 16, 1, side))
    wire(g, edgePts, 0.082, '#4e5151', 26)
    wire(
      g,
      edgePts.map((a) => [a[0], a[1] - 0.112, a[2] - 0.03 * side]),
      0.06,
      '#a06b42',
      22,
    )
    for (const dx of [-1, 1]) {
      const E = pt((dx * w) / 2, 1, side)
      wire(
        g,
        [
          E,
          [E[0] + dx * 0.23, E[1] + 0.12, E[2] + side * 0.15],
          [E[0] + dx * 0.37, E[1] + 0.43, E[2] + side * 0.25],
        ],
        0.075,
        '#505a59',
        8,
      )
    }
  }
  // Tile fans turn the ridge into four hips. Barrel tiles finish the curved diagonal seams.
  for (const end of [-1, 1]) {
    const at = (u: number, t: number) => [
      end * (w / 2 - inset + inset * t),
      rise * (1 - t) * (1 - t * 0.45) + 0.19 + t * t * (0.06 + 0.6 * Math.pow(Math.abs(u), 2.5)),
      (d * 0.5 + 0.14) * u * t,
    ]
    const data: number[] = []
    const fans = Math.max(12, Math.round(d / 0.17))
    for (let j = 0; j < fans; j++)
      for (let k = 0; k < segments; k++) {
        const a = at((j / fans) * 2 - 1, k / segments),
          b = at(((j + 1) / fans) * 2 - 1, k / segments),
          c = at((j / fans) * 2 - 1, (k + 1) / segments),
          e = at(((j + 1) / fans) * 2 - 1, (k + 1) / segments)
        data.push(...a, ...b, ...e, ...a, ...e, ...c)
        if (k > 0 || j % 2 === 0) rod(g, a, c, 0.042, pick(roofPaint))
      }
    const hip = new T.BufferGeometry()
    hip.setAttribute('position', new T.Float32BufferAttribute(data, 3))
    hip.computeVertexNormals()
    mesh(g, hip, new T.MeshStandardMaterial({ color: '#3e5258', side: T.DoubleSide, roughness: 0.39 }))
    snowCap(mesh(g, hip, snowMat, 0, 0.061, 0))
    for (const u of [-1, 1]) {
      const diag = Array.from({ length: 8 }, (_, j) => at(u, j / 7))
      wire(g, diag, 0.098, '#637574', 13)
      const v = at(u, 0.8)
      ell(g, v[0], v[1] + 0.093, v[2], 0.073, 0.126, 0.071, '#7c8276')
    }
    const sideEave = Array.from({ length: 13 }, (_, i) => at(i / 6 - 1, 1))
    wire(g, sideEave, 0.08, '#566462', 20)
    const rx = end * (w / 2 - inset)
    wire(
      g,
      [
        [rx - end * 0.25, rise + 0.12, 0],
        [rx + end * 0.08, rise + 0.22, 0],
        [rx + end * 0.23, rise + 0.47, 0],
        [rx + end * 0.12, rise + 0.55, 0],
      ],
      0.076,
      '#65716b',
      9,
    )
    for (let j = -2; j <= 2; j++) {
      const zz = j * d * 0.15
      box(g, end * (w / 2 - 0.55), -0.13, zz, 0.65, 0.11, 0.12, '#966947')
      box(g, end * (w / 2 - 0.77), -0.23, zz, 0.43, 0.11, 0.18, '#7b5035')
    }
  }
  rod(g, [-w / 2 + inset, rise + 0.1, 0], [w / 2 - inset, rise + 0.1, 0], 0.109, '#6e7b73')
}
function lattice(p: P, x: number, y: number, z: number, w: number, h: number) {
  for (const a of [-1, 1]) {
    box(p, x + (a * w) / 2, y, z, 0.063, h, 0.09, '#67402b')
    box(p, x, y + (a * h) / 2, z, w, 0.068, 0.09, '#70412b')
  }
  for (let k = 1; k < 5; k++) box(p, x - w / 2 + (k * w) / 5, y, z, 0.035, h, 0.052, '#875b3c')
  for (const v of [-0.3, 0.28, 0.38]) box(p, x, y + v * h, z, w, 0.036, 0.054, '#92653f')
}
function balcony(p: P, x: number, y: number, z: number, w: number) {
  for (let j = 0; j <= Math.ceil(w / 0.23); j++) {
    const xx = x - w / 2 + (j * w) / Math.ceil(w / 0.23)
    rod(p, [xx, y, z - 0.12], [xx, y + 0.53, z + 0.13], 0.032, '#a46940')
  }
  box(p, x, y + 0.55, z + 0.13, w + 0.12, 0.095, 0.1, '#a97750')
  box(p, x, y + 0.2, z, w, 0.052, 0.059, '#b07746')
}
const warmWall = surface('wood', 1.6, 1, '#925934')
function shopRoom(p: P, x: number, y: number, z: number, w: number, d: number, h: number, kind: number) {
  const g = group(p)
  g.position.set(x, y, z)
  box(g, 0, 0.02, 0, w, 0.12, d, wood)
  box(g, 0, h * 0.5, -d * 0.49, w, h, 0.16, warmWall)
  for (const k of [-1, 1]) box(g, k * w * 0.49, h * 0.5, 0, 0.13, h, d, warmWall)
  for (let k = 0; k <= 4; k++)
    box(g, -w / 2 + (k * w) / 4, h * 0.5, -d / 2 + 0.1, 0.091, h, 0.087, '#5b3427')
  box(g, 0, h - 0.09, 0, w, 0.18, d, '#65432e')
  const front = d / 2 + 0.045
  for (const side of [-1, 1]) box(g, side * (w / 2 - 0.12), h * 0.48, front, 0.21, h, 0.21, '#603526')
  if (kind === 0) {
    for (const k of [-1, 1]) {
      table(g, k * w * 0.23, 0.09, 0.17, 0.82, true)
      lattice(g, k * w * 0.387, h * 0.46, front, w * 0.17, h * 0.72)
    }
    sign(
      g,
      0,
      h * 0.69,
      -d * 0.5 + 0.102,
      w * 0.54,
      0.52,
      '鲜毛肚 · 冰球鹅肠 · 嫩鸭血',
      '#672c21',
      '#f1c583',
    )
    box(g, 0, h + 0.2, front, w * 0.9, 0.71, 0.19, '#3f2720')
    sign(
      g,
      0,
      h + 0.2,
      front + 0.101,
      w * 0.86,
      0.64,
      '重庆老火锅',
      '#54281e',
      '#ffd384',
      'CHONGQING  ·  HOT POT',
    )
    for (const k of [-1, 1]) lantern(g, k * w * 0.43, h - 0.13, front + 0.3, 0.74)
    crate(g, w * 0.39, 0.08, front + 0.24)
    crate(g, w * 0.39, 0.49, front + 0.24)
    box(g, -w * 0.49, h * 0.55, front + 0.22, 0.4, 1.69, 0.18, '#66302b')
    sign(
      g,
      -w * 0.49,
      h * 0.55,
      front + 0.32,
      0.36,
      1.54,
      '毛肚鸭肠',
      '#6c3028',
      '#ff9c57',
      '',
      'vertical',
    )
    const ad = group(g)
    ad.position.set(-w * 0.23, 0, front + 0.74)
    ad.rotation.x = -0.13
    box(ad, 0, 0.49, 0, 0.57, 0.91, 0.072, wood)
    sign(ad, 0, 0.5, 0.044, 0.52, 0.79, '火锅', '#21392d', '#eab873', '老灶 九宫格')
    rod(g, [-w * 0.23 - 0.24, 0, front + 0.42], [-w * 0.23 - 0.24, 0.83, front + 0.68], 0.035, wood)
  } else if (kind === 1) {
    box(g, 0, 0.64, 0.44, w * 0.79, 1.07, 0.57, wood)
    box(g, 0, 1.2, 0.46, w * 0.85, 0.12, 0.68, '#b3a491')
    for (let j = 0; j < 3; j++) {
      cyl(g, -0.44, 1.34 + j * 0.13, 0.48, 0.25, 0.125, '#ae8551')
      cyl(g, -0.44, 1.4 + j * 0.13, 0.48, 0.255, 0.023, '#d3ac71')
    }
    cyl(g, 0.31, 1.46, 0.47, 0.22, 0.4, metal)
    steamSources.push({ p: g, x: -0.44, y: 1.7, z: 0.48 })
    sign(g, 0, h + 0.24, front + 0.11, w * 0.95, 0.6, '山城小面 · 冰粉', '#d6b780', '#432c21')
    for (let j = 0; j < 9; j++) {
      const a = box(
        g,
        -w * 0.5 + ((j + 0.5) * w) / 9,
        h - 0.11,
        front + 0.31,
        w / 9,
        0.08,
        0.85,
        j % 2 ? '#b67555' : '#d6c3a0',
      )
      a.rotation.x = 0.19
    }
    curtain(g, w * 0.31, h - 0.35, front - 0.17, 0.78, '#854a3a', '面')
    stool(g, -0.68, 0, front + 0.62)
    stool(g, 0.11, 0, front + 0.88)
    box(g, -0.26, 0.54, front + 0.51, 0.67, 0.055, 0.56, '#c6b99c')
    for (const j of [-1, 1])
      rod(g, [-0.26 + j * 0.28, 0, front + 0.51], [-0.26 - j * 0.26, 0.54, front + 0.51], 0.026, iron)
  } else {
    for (let k = 0; k < 3; k++) {
      box(g, 0, 0.48 + k * 0.48, -d * 0.33, w * 0.82, 0.08, 0.41, '#58402e')
      for (let j = 0; j < 9; j++) {
        cyl(
          g,
          (j - 4) * w * 0.083,
          0.64 + k * 0.48,
          -d * 0.33,
          0.082,
          0.24,
          pick(['#bd8c47', '#7b8f80', '#b06958', '#8e9ca3']),
        )
        cyl(g, (j - 4) * w * 0.083, 0.77 + k * 0.48, -d * 0.33, 0.087, 0.024, bronze)
      }
    }
    sign(g, 0, h + 0.21, front + 0.07, w * 0.85, 0.62, '山城茶馆', '#263b35', '#e9c484', 'TEA HOUSE')
    curtain(g, w * 0.31, h - 0.14, front, 0.83, '#657e77', '茶')
  }
  for (const k of [-1, 1]) {
    rod(g, [k * w * 0.24, h - 0.05, 0], [k * w * 0.24, h - 0.36, 0], 0.012, iron)
    bulb(g, k * w * 0.24, h - 0.48, 0, 0.13)
  }
  box(g, 0, h - 0.12, front - 0.22, w * 0.89, 0.05, 0.06, amber)
}
function curtain(p: P, x: number, y: number, z: number, w: number, color: string, letter: string) {
  for (let k = 0; k < 4; k++) {
    const flap = group(p)
    flap.position.set(x + ((k - 1.5) * w) / 4, y, z)
    box(flap, 0, -0.33, 0, w * 0.235, 0.67, 0.026, color)
    if (k === 1 || k === 2)
      sign(flap, 0, -0.25, 0.017, w * 0.18, 0.2, letter, color, '#e4d0ab', '', 'plain')
    bake(flap)
    motion.push({
      update: (t) => {
        flap.rotation.x = 0.08 + 0.12 * Math.sin(t * 1.46 + k)
      },
    })
  }
}
export function oldStreet(p: P) {
  // Stilted waterside hall with two diminishing upper storeys and a tiled ridge.
  const x = 6.7,
    z = -0.61,
    w = 7.15,
    d = 3.9
  for (const dx of [-0.46, -0.16, 0.16, 0.46])
    for (const dz of [-0.43, 0.43]) {
      const xx = x + dx * w,
        zz = z + dz * d
      box(p, xx, 2.5, zz, 0.23, 5.0, 0.23, '#583c2f')
      cyl(p, xx, 0.18, zz, 0.22, 0.35, stone)
      rod(p, [xx, 1.1, zz], [xx + (dx < 0 ? 0.78 : -0.78), 2.48, zz], 0.105, '#825039')
    }
  box(p, x, 2.51, z, w + 0.56, 0.27, d + 0.49, wood)
  shopRoom(p, x, 0.02, z + 0.34, w, d - 0.38, 2.0, 0)
  for (let level = 0; level < 2; level++) {
    const yy = 2.67 + level * 2.29,
      ww = w - level * 1.28,
      dd = d - level * 0.66
    box(p, x, yy + 0.79, z - 0.12, ww * 0.84, 1.58, dd * 0.79, warmWall)
    for (let j = -2; j <= 2; j++) {
      const xx = x + j * ww * 0.17
      box(p, xx, yy + 0.75, z + dd * 0.367, 0.79, 1.1, 0.054, pick(paneColors.slice(0, 3)))
      lattice(p, xx, yy + 0.76, z + dd * 0.367 + 0.052, 0.81, 1.14)
    }
    for (const side of [-1, 1]) {
      const sg = group(p)
      sg.position.set(x + side * ww * 0.424, yy + 0.79, z)
      sg.rotation.y = (side * Math.PI) / 2
      box(sg, 0, 0, 0, dd * 0.64, 1.1, 0.04, glowWindow)
      lattice(sg, 0, 0, 0.04, dd * 0.66, 1.1)
    }
    box(p, x, yy + 0.01, z, ww + 0.29, 0.17, dd + 0.3, wood)
    balcony(p, x, yy + 0.1, z + dd * 0.5 + 0.09, ww + 0.22)
    for (const end of [-1, 1]) {
      const g = group(p)
      g.position.set(x + end * (ww * 0.5 + 0.05), yy + 0.09, z)
      g.rotation.y = Math.PI / 2
      balcony(g, 0, 0, 0, dd + 0.16)
    }
    for (let j = 0; j < 6; j++) {
      const xx = x - ww * 0.46 + j * ww * 0.184
      box(p, xx, yy + 0.87, z + dd * 0.49, 0.135, 1.75, 0.135, '#70462f')
      for (let k = 0; k < 3; k++) {
        box(
          p,
          xx,
          yy + 1.47 + k * 0.105,
          z + dd * 0.49 + k * 0.08,
          0.24 + k * 0.14,
          0.1,
          0.27 + k * 0.11,
          '#996544',
        )
      }
    }
    chineseRoof(p, x, yy + 1.65, z, ww + 1.09, dd + 0.97, level ? 1.2 : 1.01)
    for (let j = 0; j < 5; j++) lantern(p, x + (j - 2) * ww * 0.2, yy + 1.25, z + dd * 0.5 + 0.28, 0.51)
  }
  // Low shopfronts leave the tower, high train and pavilion legible in profile.
  shopRoom(p, -7.75, 0.1, 0.19, 5.5, 3.12, 2.31, 0)
  chineseRoof(p, -7.75, 2.9, 0.19, 6.24, 3.89, 1.15)
  shopRoom(p, -2.74, 0.14, 0.68, 3.39, 2.47, 2.03, 1)
  chineseRoof(p, -2.74, 2.65, 0.68, 3.85, 3.1, 0.54)
  shopRoom(p, 13.21, 1.03, -0.81, 4.68, 3.14, 2.34, 2)
  chineseRoof(p, 13.21, 3.92, -0.81, 5.33, 3.93, 1.01)
  box(p, 13.21, 0.5, -0.81, 4.96, 1.0, 3.35, stone)
  for (let j = 0; j < 5; j++)
    box(p, 13.13, 0.1 + j * 0.1, 2.33 - j * 0.28, 3.1, 0.2 + j * 0.2, 0.3, stone)
  sign(p, 10.6, 2.24, 1.21, 1.16, 0.39, '十八梯 · 8D山城', '#24496b', '#dee9d8', '', 'station')
  festoon(p, -10.7, 2.96, -3.74, 3.14, 2.37, 14)
  festoon(p, 2.87, 2.79, 10.35, 2.89, 1.76, 15)
}
const glowWindow = glow('#e2ad72')
