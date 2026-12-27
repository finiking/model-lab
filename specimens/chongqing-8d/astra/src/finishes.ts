import * as T from 'three'
import {
  canvas,
  group,
  box,
  cyl,
  sign,
  rod,
  metal,
  iron,
  bronze,
  wood,
  stone,
  glow,
  P,
  pick,
} from './craft'
import { lantern } from './life'
import { chineseRoof, railing } from './architecture'

export function studioEnvironment(renderer: T.WebGLRenderer) {
  const c = canvas(768, 384),
    a = c.getContext('2d')!,
    sky = a.createLinearGradient(0, 0, 0, 384)
  sky.addColorStop(0, '#a1aab9')
  sky.addColorStop(0.27, '#777b89')
  sky.addColorStop(0.465, '#65727d')
  sky.addColorStop(0.53, '#343441')
  sky.addColorStop(0.7, '#352d31')
  sky.addColorStop(1, '#554438')
  a.fillStyle = sky
  a.fillRect(0, 0, 768, 384)
  for (const [x, y, w, h, c] of [
    [86, 95, 85, 54, '#f6caa2'],
    [309, 118, 33, 55, '#d5e0e8'],
    [571, 93, 62, 43, '#d0e5e4'],
    [258, 195, 95, 10, '#d79662'],
    [490, 186, 37, 12, '#db7c62'],
  ] as const) {
    a.fillStyle = c
    a.fillRect(x, y, w, h)
  }
  const tx = new T.CanvasTexture(c)
  tx.mapping = T.EquirectangularReflectionMapping
  tx.colorSpace = T.SRGBColorSpace
  const pmrem = new T.PMREMGenerator(renderer),
    env = pmrem.fromEquirectangular(tx)
  pmrem.dispose()
  tx.dispose()
  return env.texture
}

const gc = canvas(128, 128),
  ga = gc.getContext('2d')!,
  rad = ga.createRadialGradient(64, 64, 0, 64, 64, 63)
rad.addColorStop(0, 'rgba(255,255,255,.72)')
rad.addColorStop(0.14, 'rgba(255,255,255,.43)')
rad.addColorStop(0.38, 'rgba(255,255,255,.17)')
rad.addColorStop(0.75, 'rgba(255,255,255,.035)')
rad.addColorStop(1, 'rgba(255,255,255,0)')
ga.fillStyle = rad
ga.fillRect(0, 0, 128, 128)
const haloTex = new T.CanvasTexture(gc),
  colors = new Map<string, T.SpriteMaterial>()
export function halo(
  p: P,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  c: string,
  alpha = 0.48,
) {
  const key = c + alpha
  let mat = colors.get(key)
  if (!mat) {
    mat = new T.SpriteMaterial({
      map: haloTex,
      color: c,
      transparent: true,
      opacity: alpha,
      blending: T.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    })
    colors.set(key, mat)
  }
  const s = new T.Sprite(mat)
  s.position.set(x, y, z)
  s.scale.set(w, h, 1)
  p.add(s)
  s.renderOrder = 3
}
function coop(p: P, x: number, y: number, z: number, w: number, d: number, h: number, panels: number) {
  box(p, x, y + h / 2, z, w, h, d, '#665144')
  box(p, x, y + 0.07, z, w + 0.22, 0.135, d + 0.17, stone)
  box(p, x, y + h + 0.035, z, w + 0.2, 0.13, d + 0.28, '#685747')
  const f = z + d / 2
  for (let j = 0; j < panels; j++) {
    const xx = x + w * ((j + 0.5) / panels - 0.5)
    box(p, xx, y + h * 0.58, f + 0.035, (w / panels) * 0.63, h * 0.5, 0.063, '#423933')
    box(p, xx, y + h * 0.59, f + 0.075, (w / panels) * 0.54, h * 0.44, 0.029, pick(hillPanes))
    for (const side of [-1, 0, 1])
      box(
        p,
        xx + ((side * w) / panels) * 0.259,
        y + h * 0.59,
        f + 0.1,
        0.038,
        h * 0.46,
        0.039,
        '#77543a',
      )
    box(p, xx, y + h * 0.61, f + 0.11, (w / panels) * 0.54, 0.037, 0.041, '#765339')
    if (j % 2 === 0) {
      box(p, xx, y + h * 0.22, f + 0.2, (w / panels) * 0.74, 0.1, 0.45, wood)
      railing(
        p,
        xx - (w / panels) * 0.35,
        xx + (w / panels) * 0.35,
        y + h * 0.23,
        f + 0.36,
        '#775741',
        0.43,
      )
    }
  }
  for (const k of [-1, 1]) {
    box(p, x + k * w * 0.48, y + h * 0.5, f + 0.04, 0.092, h, 0.11, '#927457')
    const side = group(p)
    side.position.set(x + k * w * 0.5, y + h * 0.56, z)
    side.rotation.y = (k * Math.PI) / 2
    box(side, 0, 0, 0, d * 0.58, h * 0.43, 0.055, pick(hillPanes))
    for (let j = -2; j <= 2; j++) box(side, j * d * 0.123, 0, 0.04, 0.03, h * 0.48, 0.038, '#715139')
  }
}
const hillPanes = ['#cda468', '#efaf6d', '#657f82', '#8d8376', '#f0be81'].map((c) => glow(c, 1.22))
export function detailing(top: P, street: P, under: P) {
  // Overlapping service alleys occupy the deep terrace behind the trunk railway.
  for (const [x, y, z, w, d, h] of [
    [-13.79, 1.65, -5.12, 4.23, 2.71, 2.13],
    [-2.01, 2.86, -5.89, 3.62, 2.5, 2.16],
    [2.66, 3.33, -5.94, 4.08, 2.31, 2.14],
    [9.05, 2.11, -5.85, 4.03, 2.6, 2.18],
    [13.01, 1.84, -5.75, 3.81, 2.74, 2.17],
  ]) {
    box(street, x, y / 2, z, w + 0.22, y, d + 0.21, stone)
    coop(street, x, y, z, w, d, h, 4)
    chineseRoof(street, x, y + h + 0.09, z, w + 0.54, d + 0.52, 0.74)
  }
  // The hill builds up from the tea shops into a second, receding gabled street.
  coop(street, 11.22, 3.11, -3.34, 3.48, 1.93, 1.67, 3)
  chineseRoof(street, 11.22, 4.87, -3.34, 4.03, 2.45, 0.74)
  for (const [xx, yy, zz] of [
    [-13.91, 3.49, -3.65],
    [-2.28, 4.48, -4.51],
    [2.0, 5.04, -4.64],
    [12.38, 3.44, -4.24],
  ]) {
    lantern(street, xx, yy, zz, 0.63)
    halo(street, xx, yy, zz + 0.1, 1.1, 1.1, '#ff702b', 0.58)
  }
  // Hand-painted metal blades stand across the grain of the horizontal street signs.
  function blade(
    p: P,
    x: number,
    y: number,
    z: number,
    title: string,
    bg: string,
    ink: string,
    h: number,
    w: number,
  ) {
    box(p, x, y, z, w + 0.13, h + 0.14, 0.28, '#3c3434')
    for (const k of [-1, 1]) {
      box(p, x + k * w * 0.48, y, z + 0.149, 0.031, h, 0.025, glow(ink, 1.6))
      rod(p, [x, y + k * h * 0.38, z - 0.14], [x, y + k * h * 0.38, z - 0.84], 0.046, iron)
    }
    sign(p, x, y, z + 0.15, w * 0.92, h, title, bg, ink, '', 'vertical')
  }
  blade(street, 9.97, 3.57, 1.7, '洪崖老街', '#673032', '#ffac6e', 2.45, 0.64)
  blade(street, -4.95, 2.89, 1.88, '重庆火锅', '#8e3425', '#ffbd70', 2.36, 0.58)
  blade(street, -1.01, 2.28, 2.03, '山城小面', '#204e50', '#88e2cc', 1.72, 0.48)
  sign(street, -7.75, 2.45, 2.071, 4.2, 0.72, '重 庆 老 火 锅', '#50251c', '#ffc37a', '', 'frame')
  sign(street, 6.72, 2.23, 1.68, 4.65, 0.63, '洪 崖 老 火 锅', '#47241f', '#ffcf81', '', 'frame')
  // A local enamel station fascia on the near edge reads through the hero elevation.
  box(top, -3.68, 7.62, -2.378, 2.69, 0.56, 0.13, '#345653')
  sign(
    top,
    -3.68,
    7.62,
    -2.303,
    2.61,
    0.49,
    '李子坝站',
    '#23534f',
    '#e6e8c7',
    'LIZIBA STATION',
    'station',
  )
  for (const [x, y, z] of [
    [-9.16, 1.87, 1.58],
    [-6.18, 1.87, 1.57],
    [5.13, 1.62, 1.18],
    [8.39, 1.66, 1.18],
    [-2.81, 1.77, 1.56],
    [13.06, 2.96, 0.53],
  ]) {
    const l = new T.PointLight('#ff9e53', 2.3, 3.35, 1.8)
    l.position.set(x, y, z - 0.42)
    street.add(l)
  }
  for (const [x, y, z, s] of [
    [-10.11, 2.29, 2.13, 1.36],
    [-5.38, 2.29, 2.13, 1.36],
    [3.63, 1.9, 1.98, 1.3],
    [9.78, 1.9, 1.98, 1.3],
    [-14.19, 3.83, 3.47, 1.17],
    [-0.96, 3.83, 3.47, 1.17],
    [12.23, 3.83, 3.47, 1.17],
  ])
    halo(street, x, y, z, s, s, '#ff9f52', 0.58)
  for (const x of [6.96, 9.33, 12.26, 14.62]) halo(under, x, -1.8, 5.56, 1.42, 1.42, '#ff782b', 0.5)
  halo(top, -8.4, 15.66, -0.54, 5.8, 1.52, '#ff4e2c', 0.37)
  halo(top, -11.98, 12.31, -0.1, 1.41, 4.34, '#54dfcc', 0.26)
  for (const xx of [4.21, 5.43, 6.7, 7.95, 9.1]) {
    halo(street, xx, 3.94, 1.55, 1.04, 0.97, '#ff813a', 0.34)
    halo(street, xx, 6.19, 1.19, 0.96, 0.89, '#ff803b', 0.34)
  }
  const bay = group(under)
  bay.position.set(15.44, -3.05, 2.72)
  for (let j = 0; j < 2; j++) {
    box(bay, 0, j * 0.47, 0, 1.48, 0.076, 0.37, wood)
    for (let i = -2; i <= 2; i++) {
      cyl(bay, i * 0.24, j * 0.47 + 0.155, 0, 0.081, 0.24, pick(['#64795c', '#8c6651', '#a38c60']))
      cyl(bay, i * 0.24, j * 0.47 + 0.302, 0, 0.044, 0.082, bronze)
    }
  }
  const menu = group(under)
  menu.position.set(5.26, -2.39, 4.6)
  menu.rotation.y = Math.PI / 2
  sign(menu, 0, 0, 0.01, 1.48, 0.82, '老 灶 牛 油', '#69382a', '#f4cc96', '九宫格  ·  山城老味道')

  // Lower retaining wall details give the cut stone a masonry bond at the open end.
  const drain = group(under)
  drain.position.set(17.33, -3.13, -0.03)
  drain.rotation.y = Math.PI / 2
  box(drain, 0, 0, 0, 2.68, 2.29, 0.11, '#555657')
  box(drain, 0, -0.045, 0.075, 2.41, 2.04, 0.07, '#40494a')
  for (let j = -6; j <= 6; j++) box(drain, j * 0.176, -0.06, 0.151, 0.079, 1.75, 0.063, iron)
  for (const j of [-1, 1]) box(drain, 0, j * 0.79, 0.194, 2.41, 0.086, 0.077, metal)
  sign(drain, 0, 1.38, 0.11, 2.25, 0.36, '人防通风井  06', '#344642', '#d2c29d', '', 'station')
}
