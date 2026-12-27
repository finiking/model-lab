import * as T from 'three'
import {
  Craft,
  lathe,
  palette as P,
  rng,
  seeded,
  pi,
  TAU,
  tex,
  canvas,
  mat,
  type V,
  v,
} from './craft'
import { terrainY, snowCover } from './geology'
import { lantern, lamp } from './pavilion'
const bark = mat('#72593d'),
  barkLight = mat('#927047')
function foliage() {
  const cv = canvas(192, 192),
    c = cv.getContext('2d')!,
    r = seeded(178)
  for (let j = 0; j < 6; j++) {
    const x0 = 86 + r() * 24,
      y0 = 179 - j * 16,
      x1 = 16 + r() * 158,
      y1 = 6 + r() * 48
    c.beginPath()
    c.moveTo(x0, y0)
    c.quadraticCurveTo((x1 + x0) / 2 + 15, (y0 + y1) / 2, x1, y1)
    c.strokeStyle = '#927347'
    c.lineWidth = 1.5
    c.stroke()
    for (let i = 0; i < 15; i++) {
      const u = i / 15,
        x = x0 + (x1 - x0) * u + Math.sin(u * pi) * 7,
        y = y0 + (y1 - y0) * u
      c.save()
      c.translate(x, y)
      c.rotate((i % 2 ? 1 : -1) * (0.6 + r() * 0.6))
      c.fillStyle = ['#c7aa56', '#d3a44c', '#b79a4e', '#e4bb56', '#a99151'][Math.floor(r() * 5)]
      const n = 7 + r() * 4
      c.beginPath()
      c.moveTo(0, 0)
      c.quadraticCurveTo(-n * 0.67, -n * 0.55, 0, -n * 1.65)
      c.quadraticCurveTo(n * 0.59, -n * 0.65, 0, 0)
      c.fill()
      c.restore()
    }
  }
  const m = new T.MeshStandardMaterial({
    map: tex(cv),
    side: T.DoubleSide,
    alphaTest: 0.24,
    roughness: 1,
  })
  m.onBeforeCompile = (s) => {
    s.uniforms.snowCover = snowCover
    s.fragmentShader = 'uniform float snowCover;\n' + s.fragmentShader
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.8,.76),snowCover*.68);',
    )
  }
  m.customProgramCacheKey = () => 'poplar-leaves'
  return m
}
export function oasis() {
  const c = new Craft('Euphrates poplars, reeds, pilgrims and caravan'),
    leaf = foliage(),
    card = new T.PlaneGeometry(1, 1),
    trunk = new T.CylinderGeometry(0.69, 1, 1, 8)
  function tree(x: number, z: number, h: number, lean: number) {
    const y = terrainY(x, z),
      r = seeded(40 + Math.round(x * x + z)),
      pts: V[] = [
        [x, y - 0.1, z],
        [x + h * 0.04, y + h * 0.18, z - 0.11],
        [x - h * 0.03, y + h * 0.4, z + 0.13],
        [x + lean * 0.3, y + h * 0.56, z + 0.2],
      ]
    for (let j = 1; j < pts.length; j++)
      c.rod(bark, pts[j - 1], pts[j], h * (0.05 - 0.009 * j), trunk)
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6
      c.rod(
        barkLight,
        [x + Math.cos(a) * h * 0.17, y + 0.01, z + Math.sin(a) * h * 0.15],
        [x, y + 0.55, z],
        h * 0.031,
        trunk,
      )
    }
    const fork = (a: V, angle: number, len: number, rad: number, depth: number) => {
      const b: V = [
          a[0] + len * Math.cos(angle) * (0.4 + r() * 0.23) + lean * 0.12,
          a[1] + len * (0.69 + r() * 0.24),
          a[2] + len * Math.sin(angle) * (0.35 + r() * 0.25),
        ],
        mid: V = [
          (a[0] + b[0]) / 2 + (r() - 0.5) * len * 0.22,
          (a[1] + b[1]) / 2,
          (a[2] + b[2]) / 2 + (r() - 0.5) * len * 0.19,
        ]
      c.rod(bark, a, mid, rad, trunk)
      c.rod(barkLight, mid, b, rad * 0.79, trunk)
      if (depth > 0) {
        fork(b, angle + 0.48 + r() * 1.31, len * 0.71, rad * 0.62, depth - 1)
        fork(b, angle - 0.6 - r() * 1.57, len * 0.63, rad * 0.56, depth - 1)
      }
      if (depth <= 1)
        for (let i = 0; i < 9; i++) {
          const s = (0.075 + r() * 0.13) * h,
            p: V = [
              b[0] + (r() - 0.5) * h * 0.19,
              b[1] + (r() - 0.28) * h * 0.14,
              b[2] + (r() - 0.5) * h * 0.18,
            ]
          c.add(
            card,
            leaf,
            p,
            [s * 0.9, s, 1],
            [(r() - 0.5) * 0.9, r() * TAU, (r() - 0.5) * 1.18],
            new T.Color().setScalar(0.76 + r() * 0.33),
          )
        }
    }
    for (let j = 0; j < 7; j++)
      fork(
        pts[2 + (j % 2)],
        j * 2.4 + r() * 0.5,
        h * (0.204 + r() * 0.12),
        h * (0.021 + r() * 0.011),
        2,
      )
  }
  for (const [x, z, h, l] of [
    [-39, 10, 7.6, -0.7],
    [-36.2, 12.4, 6.7, 0.8],
    [-30.4, 9.5, 7.9, -1.1],
    [-27.3, 13.2, 5.5, 0.8],
    [34.2, 7.7, 7.3, 0.6],
    [39.3, 10.2, 8.1, -0.6],
    [36.8, 12.4, 6.3, 0.5],
    [1.4, 10.2, 5.7, 0.5],
    [3.7, 9.7, 4.9, -0.4],
  ])
    tree(x, z, h, l)
  const reed = mat('#9b975c')
  for (let j = 0; j < 64; j++) {
    const u = rng(),
      x = 2.5 + u * 33,
      z =
        12.5 +
        Math.sin(u * pi) * 4.3 +
        1.7 * u +
        (j % 2 ? 1 : -1) * Math.sin(pi * u) ** 0.78 * (2.1 + Math.sin(u * 4 + 0.4))
    for (let i = 0; i < 5; i++) {
      const a = rng() * TAU,
        xx = x + rng() * 0.56,
        y = terrainY(xx, z)
      c.rod(
        reed,
        [xx, y, z],
        [xx + 0.23 * Math.sin(a), y + 0.25 + rng() * 0.45, z + 0.24 * Math.cos(a)],
        0.034,
      )
    }
  }
  const face = mat('#bd9165'),
    robes = [P.blue, P.darkRed, P.cream, P.green, mat('#9d794e')],
    tunic = lathe(
      [
        [0.29, 0],
        [0.34, 0.08],
        [0.28, 0.42],
        [0.23, 0.75],
        [0.27, 0.87],
        [0.23, 1.01],
        [0.13, 1.06],
      ],
      12,
    )
  function pilgrim(x: number, z: number, rot: number, id: number) {
    const y = terrainY(x, z),
      s = 0.92 + rng() * 0.17,
      robe = robes[id % robes.length],
      loc = (a: number, b: number, d: number): V => [
        x + (a * Math.cos(rot) + d * Math.sin(rot)) * s,
        y + b * s,
        z + (d * Math.cos(rot) - a * Math.sin(rot)) * s,
      ]
    for (const side of [-1, 1])
      c.rod(P.dark, loc(side * 0.125, 0.03, side * 0.1), loc(side * 0.13, 0.51, 0), 0.085)
    c.add(tunic, robe, loc(0, 0.36, 0), [s, s, s], [0, rot, 0])
    c.ell(face, loc(0, 1.58, 0.03), [0.168 * s, 0.225 * s, 0.156 * s])
    c.ell(P.dark, loc(0, 1.72, -0.018), [0.175 * s, 0.111 * s, 0.16 * s])
    if (id % 3 === 1) c.add(new T.ConeGeometry(0.33, 0.22, 16), P.stone, loc(0, 1.81, 0))
    for (const side of [-1, 1]) {
      c.rod(robe, loc(side * 0.18, 1.28, 0), loc(side * 0.29, 1.04, 0.035), 0.11)
      c.rod(robe, loc(side * 0.29, 1.04, 0.035), loc(side * 0.2, 0.94, 0.22), 0.087)
      c.ell(face, loc(side * 0.2, 0.94, 0.235), [0.064, 0.075, 0.079])
    }
    if (id % 2 === 1) c.rod(P.wood, loc(0.32, 0.02, 0.19), loc(0.31, 1.48, 0.27), 0.028)
  }
  for (const [i, [x, z, r]] of [
    [-23, 12.6, 0.5],
    [-21.7, 13.2, -0.3],
    [-17.3, 15, 1.3],
    [-13.8, 14, -0.6],
    [-3, 15.2, 0.8],
    [-1.8, 15.9, -0.4],
    [5, 5.5, -0.2],
    [6.2, 5.3, 0.7],
    [17.3, 8.8, -0.9],
    [18.8, 8.9, 0.5],
    [30.9, 10.1, 0.8],
  ].entries())
    pilgrim(x, z, r, i)
  const fur = mat('#ae8053'),
    pack = mat('#874c37')
  function camel(x: number, z: number) {
    const y = terrainY(x, z)
    c.ell(fur, [x, y + 1.72, z], [1.2, 0.61, 0.41])
    for (const s of [-1, 1]) {
      c.ell(fur, [x + s * 0.43, y + 2.14, z], [0.4, 0.56, 0.31])
      for (const t of [-1, 1]) {
        c.rod(
          fur,
          [x + s * 0.72, y + 1.65, z + t * 0.25],
          [x + s * 0.77 + t * 0.15, y + 0.72, z + t * 0.29],
          0.12,
        )
        c.rod(
          fur,
          [x + s * 0.77 + t * 0.15, y + 0.72, z + t * 0.29],
          [x + s * 0.81 + t * 0.25, y + 0.08, z + t * 0.28],
          0.077,
        )
      }
    }
    c.path(
      fur,
      [
        [x + 1, y + 1.75, z],
        [x + 1.45, y + 1.98, z],
        [x + 1.63, y + 2.8, z],
        [x + 1.77, y + 2.94, z],
      ],
      0.22,
      18,
    )
    c.ell(fur, [x + 1.88, y + 2.91, z], [0.38, 0.17, 0.18])
    c.ell(P.dark, [x + 1.9, y + 2.99, z + 0.15], [0.038, 0.037, 0.03])
    c.block(pack, [x, y + 2.03, z + 0.38], [0.82, 0.61, 0.21])
    c.block(P.blue, [x, y + 2.03, z - 0.38], [0.78, 0.54, 0.21])
    c.path(
      P.wood,
      [
        [x - 1, y + 1.82, z],
        [x - 1.17, y + 1.22, z + 0.04],
        [x - 1.25, y + 1.05, z + 0.04],
      ],
      0.045,
      8,
    )
  }
  camel(-28.8, 16.3)
  camel(-32.3, 16.5)
  for (const x of [-18.9, 0.4]) {
    const z = 12.7,
      y = terrainY(x, z)
    c.rod(P.wood, [x, y, z], [x, y + 3.62, z], 0.135)
    c.block(P.cedar, [x, y + 3.6, z], [1.3, 0.15, 0.21])
    lantern(c, x + 0.45, y + 2.83, z, 0.86)
  }
  for (const x of [4.6, 20.9]) lamp(c, x, 2.08, 0, 1.05)
  return c.flush()
}
