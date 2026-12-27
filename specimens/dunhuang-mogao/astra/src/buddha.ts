import * as T from 'three'
import { Craft, mat, palette as P, grid, lathe, pi, TAU, type V, v } from './craft'
import { lamp } from './pavilion'
const skin = mat('#c39163', 0.81, 0.1),
  skinLight = mat('#c79a6b', 0.8, 0.09),
  lip = mat('#a86751'),
  hair = mat('#303e43'),
  curl = mat('#3b4c4b'),
  ink = mat('#584336'),
  red = mat('#924936'),
  fold = mat('#773c2e'),
  gold = mat('#c6a26b', 0.65, 0.14),
  teal = mat('#466d6e'),
  blue = mat('#34545b'),
  lotusRed = mat('#b8765f')
// Mineral washes, worn gilding and tiny variations of the clay ground.
for (const [i, m] of [
  skin,
  skinLight,
  red,
  fold,
  teal,
  blue,
  gold,
  lotusRed,
  hair,
  curl,
].entries()) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 pigmentP;\n' + sh.vertexShader
    sh.vertexShader = sh.vertexShader.replace(
      '#include <worldpos_vertex>',
      '#include <worldpos_vertex>\npigmentP=transformed;\n#ifdef USE_INSTANCING\npigmentP=(instanceMatrix*vec4(transformed,1.)).xyz;\n#endif',
    )
    sh.fragmentShader =
      'varying vec3 pigmentP;float pigmentHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z); }\n' +
      sh.fragmentShader
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
 vec3 p=pigmentP;float grain=pigmentHash(floor(p*61.));float broad=.5+.5*sin(p.x*2.+cos(p.y*.71))*cos(p.y*1.53+.75*sin(p.z*2.1));float wear=smoothstep(.81,.995,grain)*broad;
 diffuseColor.rgb*=.91+.06*grain+.065*broad;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.31,.17),wear*${i < 2 ? '.055' : '.13'});
 `,
    )
  }
  m.customProgramCacheKey = () => 'mineral-pigment-' + (i < 2 ? 'skin' : 'robe')
}
const ds = (m: T.MeshStandardMaterial) => {
  m.side = T.DoubleSide
  return m
}
function interp(profile: number[][], y: number, col: number) {
  let i = 1
  while (i < profile.length - 1 && y > profile[i][0]) i++
  const a = profile[i - 1],
    b = profile[i],
    u = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])))
  return a[col] + (b[col] - a[col]) * u
}
function volume(c: Craft, profile: number[][], m: T.Material, cx = 0, dy = 0, cz = 0, pleat = 0) {
  const min = profile[0][0],
    max = profile.at(-1)![0]
  c.custom(
    grid(80, Math.max(36, profile.length * 4), (u, t) => {
      const y = min + (max - min) * t,
        a = u * TAU,
        k = 1 + pleat * (0.6 * Math.sin(a * 15 + t * 2) + 0.4 * Math.sin(a * 19 - t * 4))
      return [
        cx + Math.sin(a) * interp(profile, y, 1) * k,
        y + dy,
        cz + interp(profile, y, 3) + Math.cos(a) * interp(profile, y, 2) * k,
      ]
    }),
    m,
  )
}
function limb(c: Craft, pts: V[], rads: number[], m: T.Material, oval = 1) {
  const path = new T.CatmullRomCurve3(pts.map(v)),
    ns = 36,
    frame = path.computeFrenetFrames(ns, false)
  c.custom(
    grid(24, ns, (u, t) => {
      const i = Math.round(t * ns),
        j = Math.min(rads.length - 2, Math.floor(t * (rads.length - 1))),
        fr = t * (rads.length - 1) - j,
        rad = rads[j] * (1 - fr) + rads[j + 1] * fr,
        a = u * TAU
      return path
        .getPointAt(t)
        .addScaledVector(frame.normals[i], Math.cos(a) * rad)
        .addScaledVector(frame.binormals[i], Math.sin(a) * rad * oval)
        .toArray() as V
    }),
    m,
  )
}
export function buddha() {
  const c = new Craft('Northern Maitreya • seated 35.5 m'),
    base = new Craft('Lotus lion seat and votive lamps')
  for (const [y, w, h, d, m] of [
    [0.06, 15.8, 0.39, 9.5, P.darkRed],
    [0.36, 15.25, 0.32, 9.1, P.gold],
    [0.67, 14.7, 0.36, 8.8, P.blue],
    [0.98, 15.4, 0.23, 9.1, P.cedar],
  ] as const)
    base.block(m, [0, y, 0.15], [w, h, d])
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 28; i++) {
      const a = ((i + j * 0.5) * TAU) / 28,
        x = Math.sin(a) * (7.1 - j * 0.13),
        z = 0.25 + Math.cos(a) * (4.1 - j * 0.12)
      base.ell(
        j ? lotusRed : P.green,
        [x, 1.17 + j * 0.31, z],
        [0.84, 0.55, 0.42],
        [Math.cos(a) * 0.38, a, Math.sin(a) * 0.25],
      )
      base.rod(P.gold, [x * 0.99, 1.1 + j * 0.31, z], [x * 1.04, 1.54 + j * 0.31, z * 1.04], 0.031)
    }
  base.block(P.blue, [0, 7.1, -2.1], [10.4, 11.3, 5.7])
  base.block(P.gold, [0, 12.68, -2.04], [11.2, 0.33, 6.2])
  // A single draped skirt wraps both bent knees and the upright shins.
  const skirt = [
    [0.74, 4.69, 1.89, 1.95],
    [1.35, 5.43, 2.1, 1.92],
    [2.6, 5.11, 2.23, 1.79],
    [5.4, 5.23, 2.42, 1.69],
    [9.8, 5.86, 2.85, 1.58],
    [12.35, 6.63, 3.42, 1.29],
    [13.6, 6.65, 3.75, 0.98],
    [14.5, 6.02, 3.36, 0.62],
    [15.2, 4.87, 2.68, 0.12],
    [15.8, 3.66, 2.1, -0.27],
  ]
  const skirtAt = (a: number, y: number): V => {
    const sn = Math.sin(a),
      cs = Math.cos(a),
      front = Math.max(0, cs),
      knee = Math.exp(-((Math.abs(sn) - 0.59) ** 2) / 0.073),
      lap = Math.exp(-((y - 12.9) ** 2) / 11),
      drape =
        0.23 * Math.cos(17 * a + 0.27 * y + Math.sin(y * 0.47)) + 0.12 * Math.cos(23 * a - 0.18 * y)
    const x = sn * (interp(skirt, y, 1) + drape * 0.67),
      zz =
        interp(skirt, y, 3) +
        cs * (interp(skirt, y, 2) + drape) +
        front * (knee * (1.98 + lap * 1.19) - 1.31 * Math.exp((-sn * sn) / 0.07))
    return [x, y, zz]
  }
  c.custom(
    grid(108, 62, (u, v) => skirtAt((u - 0.5) * TAU, 0.74 + 15.06 * v)),
    ds(teal),
  )
  for (const sign of [-1, 1]) {
    c.ell(skin, [sign * 3.33, 0.82, 3.22], [1.49, 0.81, 2.31])
    for (let i = 0; i < 5; i++)
      c.ell(
        skinLight,
        [sign * (2.32 + i * 0.44), 0.62, 5.37 - i * 0.12],
        [0.39 - i * 0.03, 0.34 - i * 0.017, 0.64 - i * 0.039],
      )
    for (let i = 0; i < 3; i++) {
      const a = sign * (0.23 + i * 0.46)
      const path: V[] = []
      for (let j = 0; j <= 22; j++) {
        const t = j / 22,
          p = skirtAt(a + 0.15 * Math.sin(3 * t + i) + 0.048 * Math.cos(7 * t), 0.96 + 12.9 * t)
        p[2] += 0.08
        path.push(p)
      }
      c.path(i === 1 ? gold : blue, path, i === 1 ? 0.061 : 0.092, 35)
    }
  }
  // Ochre outer mantle flows over the thighs, with a scalloped hem across the knees.
  const mantle = (u: number, t: number): V => {
    const a = (u - 0.5) * TAU,
      cs = Math.max(0, Math.cos(a)),
      sn = Math.sin(a),
      lo = 5.3 + cs * (3.55 + 1.5 * Math.cos(a * 3.4)) + 1.05 * sn + 0.5 * Math.cos(7 * a),
      y = lo + (15.79 - lo) * t,
      p = skirtAt(a, y),
      ridge = 0.19 + 0.18 * Math.sin(a * 20 + 0.4 * y)
    p[0] += Math.sin(a) * ridge
    p[2] += Math.cos(a) * ridge
    return p
  }
  c.custom(grid(112, 43, mantle), ds(red))
  for (const t of [0.005, 0.055, 0.088]) {
    const path: V[] = []
    for (let j = 0; j <= 100; j++) path.push(mantle(j / 100, t))
    c.path(t === 0.055 ? blue : gold, path, t === 0.055 ? 0.128 : 0.055, 102)
  }
  for (const sign of [-1, 1])
    for (let k = 0; k < 4; k++) {
      const path: V[] = []
      for (let j = 0; j < 26; j++) {
        const f = j / 25,
          u = 0.5 + sign * (0.018 + f * (0.295 - k * 0.02)),
          t = 0.25 + k * 0.155 - 0.17 * Math.sin(pi * f)
        const p = mantle(u, t)
        p[2] += 0.055
        path.push(p)
      }
      c.path(k === 2 ? gold : fold, path, k === 2 ? 0.055 : 0.092, 32)
    }
  const torso = [
    [13.55, 3.76, 2.37, -0.5],
    [15, 4.49, 2.66, -0.5],
    [16.8, 4.34, 2.86, -0.55],
    [19.2, 4.38, 2.72, -0.48],
    [21.3, 4.62, 2.79, -0.45],
    [23.6, 5.38, 2.77, -0.49],
    [25.4, 5.72, 2.48, -0.62],
    [26.2, 5.32, 2.22, -0.57],
    [26.75, 4.28, 1.97, -0.5],
    [27.14, 2.25, 1.62, -0.32],
    [27.4, 1.38, 1.42, -0.12],
  ]
  volume(c, torso, ds(skin))
  // Cut the robe on a shaped neckline. Fold depth is part of the garment surface.
  const robePoint = (u: number, t: number): V => {
    const a = (u - 0.5) * TAU,
      front = Math.max(0, Math.cos(a)),
      hi = 26.75 - 3.23 * front ** 2.9 - 0.82 * Math.sin(a),
      lo = 13.57 + 0.75 * Math.sin(a + 0.6),
      y = lo + (hi - lo) * t
    const k =
      1.058 +
      0.044 * Math.sin(11 * a + 1.65 * Math.sin(y * 0.37)) +
      0.024 * Math.cos(19 * a - y * 0.41)
    return [
      Math.sin(a) * interp(torso, y, 1) * k,
      y,
      interp(torso, y, 3) + Math.cos(a) * interp(torso, y, 2) * k,
    ]
  }
  c.custom(grid(96, 53, robePoint), ds(red))
  for (const t of [0.012, 0.042, 0.958, 0.982, 1]) {
    const pts: V[] = []
    for (let i = 0; i <= 68; i++) pts.push(robePoint(i / 68, t))
    c.path(t > 0.97 ? gold : fold, pts, t > 0.97 ? 0.075 : 0.106, 70)
  }
  for (let i = 0; i < 5; i++) {
    const pts: V[] = []
    for (let j = 0; j <= 34; j++) {
      const a = j / 34,
        u = 0.274 + 0.442 * a,
        t = 0.7 - i * 0.131 + 0.18 * Math.sin(a * 1.8 + i * 0.12) - 0.22 * Math.sin(pi * a)
      const p = robePoint(u, t)
      p[2] += 0.065
      pts.push(p)
    }
    c.path(i === 3 ? gold : fold, pts, 0.07, 42)
  }
  // The azurite border crosses the chest and returns over the shoulder.
  const sash = (u: number, t: number): V => {
    const a = (u - 0.5) * 0.57 - 1.02 + t * 2.05,
      y = 15.18 + 11.57 * t + (u - 0.5) * 1.7,
      pt: V = [
        Math.sin(a) * (interp(torso, y, 1) + 0.33),
        y,
        interp(torso, y, 3) +
          Math.cos(a) * (interp(torso, y, 2) + 0.45 + 0.12 * Math.sin(u * pi * 3)),
      ]
    return pt
  }
  c.custom(grid(18, 60, sash), ds(blue))
  for (const u of [0, 0.12, 0.87, 1]) {
    const pts: V[] = []
    for (let j = 0; j <= 50; j++) pts.push(sash(u, j / 50))
    c.path(gold, pts, u === 0 || u === 1 ? 0.07 : 0.035, 52)
  }
  for (let k = 0; k < 14; k++) {
    const t = 0.036 + 0.071 * k,
      pts: V[] = []
    for (let j = 0; j <= 16; j++) {
      const a = (TAU * j) / 16,
        p = sash(0.51 + 0.23 * Math.sin(a), t + 0.011 * Math.cos(a))
      p[2] += 0.023
      pts.push(p)
    }
    c.path(gold, pts, 0.024, 18, 4)
  }
  // Sleeves fall from a rounded shoulder into the upturned and resting hands.
  limb(
    c,
    [
      [-4.4, 25.75, -0.45],
      [-5.63, 25.02, -0.16],
      [-6.05, 22.36, 0.57],
      [-6.23, 20.48, 1.38],
      [-5.83, 20.7, 2.7],
    ],
    [1.38, 1.88, 1.64, 1.27, 1.04],
    ds(red),
  )
  limb(
    c,
    [
      [-5.85, 20.52, 2.38],
      [-5.6, 20.95, 2.96],
      [-5.36, 22.02, 3.32],
      [-5.34, 22.78, 3.45],
    ],
    [0.9, 0.89, 0.75, 0.64],
    skin,
  )
  c.ell(skinLight, [-5.32, 23.68, 3.48], [0.92, 1.41, 0.5], [0.03, 0.05, -0.07])
  for (let i = 0; i < 4; i++) {
    const x = -5.99 + i * 0.43,
      h = [1.14, 1.43, 1.56, 1.29][i]
    limb(
      c,
      [
        [x, 24.38, 3.51],
        [x - 0.03, 24.48 + h * 0.5, 3.54],
        [x + 0.045, 24.46 + h * 0.9, 3.48],
        [x + 0.07, 24.46 + h, 3.43],
      ],
      [0.238, 0.22, 0.19, 0.045],
      skinLight,
    )
  }
  limb(
    c,
    [
      [-4.81, 23.06, 3.51],
      [-4.48, 23.23, 3.65],
      [-4.24, 23.73, 3.64],
      [-4.2, 24.05, 3.56],
    ],
    [0.33, 0.29, 0.23, 0.08],
    skinLight,
  )
  limb(
    c,
    [
      [4.5, 25.78, -0.42],
      [5.51, 24.83, -0.17],
      [5.91, 21.6, 0.2],
      [6.37, 18.44, 0.63],
      [5.65, 16.66, 2.15],
    ],
    [1.42, 1.89, 1.6, 1.3, 1.15],
    red,
  )
  limb(
    c,
    [
      [5.69, 16.64, 2.04],
      [5.17, 16.02, 2.73],
      [4.5, 15.85, 3.46],
      [4.12, 15.79, 3.72],
    ],
    [0.91, 0.81, 0.65, 0.51],
    skin,
  )
  c.ell(skinLight, [3.51, 15.72, 4.0], [1.23, 0.42, 0.77], [0, -0.24, 0])
  for (let i = 0; i < 4; i++) {
    const x = 2.7 + i * 0.38
    c.path(
      skinLight,
      [
        [x, 15.75, 4.24],
        [x - 0.3, 15.72, 4.63],
        [x - 0.48, 15.82, 4.74],
      ],
      0.21 - i * 0.01,
      10,
    )
  }
  // Neck rings, pendant ears, carved brows and closed eyelids.
  volume(
    c,
    [
      [26.2, 1.66, 1.4, -0.12],
      [27.5, 1.48, 1.33, -0.06],
      [28.48, 1.65, 1.55, -0.02],
    ],
    skin,
  )
  for (let i = 0; i < 3; i++)
    c.path(
      gold,
      [
        [-1.28, 27.08 + i * 0.29, 0.6],
        [-0.68, 26.93 + i * 0.29, 1.15],
        [0, 26.9 + i * 0.29, 1.29],
        [0.69, 26.93 + i * 0.29, 1.15],
        [1.28, 27.08 + i * 0.29, 0.6],
      ],
      0.044,
      28,
    )
  const head = [
    [27.9, 0.56, 0.82, 0.48],
    [28.12, 1.08, 1.34, 0.36],
    [28.49, 1.61, 1.7, 0.17],
    [29.05, 1.98, 1.97, 0.04],
    [29.78, 2.31, 2.08, -0.02],
    [30.62, 2.51, 2.16, -0.08],
    [31.55, 2.5, 2.13, -0.14],
    [32.31, 2.38, 2.04, -0.18],
    [33.01, 1.98, 1.83, -0.19],
    [33.49, 1.2, 1.4, -0.2],
    [33.65, 0.2, 0.6, -0.2],
  ]
  c.custom(
    grid(100, 73, (u, t) => {
      const a = u * TAU,
        y = 27.9 + t * 5.75,
        x = Math.sin(a) * interp(head, y, 1),
        front = Math.max(0, Math.cos(a)),
        gauss = (xc: number, yc: number, wx: number, wy: number) =>
          Math.exp(-((Math.abs(x) - xc) ** 2) / wx - (y - yc) ** 2 / wy)
      const sculpt =
        0.21 * gauss(1.26, 29.96, 0.59, 0.39) -
        0.15 * gauss(1.02, 30.78, 0.56, 0.105) +
        0.16 * gauss(0.97, 31.16, 0.77, 0.08) +
        0.1 * gauss(0, 28.53, 0.5, 0.15)
      return [x, y, interp(head, y, 3) + Math.cos(a) * interp(head, y, 2) + front * front * sculpt]
    }),
    skin,
  )
  for (const s of [-1, 1]) {
    c.ell(skin, [s * 2.36, 30.06, -0.01], [0.46, 1.59, 0.56], [0.02, 0, -s * 0.08])
    c.ell(skinLight, [s * 2.43, 28.94, 0.15], [0.37, 0.68, 0.41])
    c.path(
      lip,
      [
        [s * 2.39, 30.77, 0.43],
        [s * 2.53, 30.94, 0.4],
        [s * 2.57, 30.33, 0.48],
        [s * 2.39, 29.77, 0.44],
      ],
      0.069,
      17,
    )
    const faceZ = (x: number, y: number) =>
      interp(head, y, 3) +
      interp(head, y, 2) * Math.sqrt(Math.max(0.05, 1 - (x / interp(head, y, 1)) ** 2))
    const feature = (arr: number[][], m: T.Material, rad: number, depth: number) =>
      c.path(
        m,
        arr.map(([x, y]) => [s * x, y, faceZ(x, y) + depth] as V),
        rad,
        28,
      )
    feature(
      [
        [0.35, 31.04],
        [0.65, 31.24],
        [1.1, 31.34],
        [1.55, 31.29],
        [1.85, 31.14],
      ],
      ink,
      0.072,
      0.125,
    )
    feature(
      [
        [0.4, 30.76],
        [0.83, 30.91],
        [1.29, 30.94],
        [1.7, 30.89],
      ],
      skinLight,
      0.115,
      0.06,
    )
    feature(
      [
        [0.4, 30.75],
        [0.8, 30.71],
        [1.2, 30.72],
        [1.63, 30.85],
      ],
      ink,
      0.047,
      0.085,
    )
    c.ell(skinLight, [s * 0.27, 30.0, 2.13], [0.245, 0.209, 0.29])
  }
  volume(
    c,
    [
      [29.83, 0.11, 0.12, 2.15],
      [29.96, 0.32, 0.31, 2.21],
      [30.14, 0.3, 0.39, 2.18],
      [30.47, 0.21, 0.26, 2.04],
      [30.98, 0.18, 0.17, 1.99],
      [31.27, 0.19, 0.09, 1.96],
    ],
    skinLight,
  )
  c.path(
    lip,
    [
      [-0.74, 29.37, 1.94],
      [-0.4, 29.38, 2.066],
      [-0.18, 29.44, 2.13],
      [0, 29.39, 2.15],
      [0.19, 29.44, 2.13],
      [0.4, 29.38, 2.066],
      [0.74, 29.37, 1.94],
    ],
    0.103,
    32,
  )
  c.path(
    lip,
    [
      [-0.62, 29.32, 2],
      [-0.26, 29.23, 2.15],
      [0.16, 29.22, 2.16],
      [0.61, 29.32, 2],
    ],
    0.105,
    32,
  )
  c.path(
    ink,
    [
      [-0.62, 29.35, 2.02],
      [0, 29.32, 2.25],
      [0.62, 29.35, 2.02],
    ],
    0.031,
    22,
  )
  c.ell(P.gilt, [0, 31.45, 2.03], [0.117, 0.177, 0.08])
  volume(
    c,
    [
      [31.56, 2.52, 2.15, -0.15],
      [32, 2.56, 2.2, -0.18],
      [32.91, 2.29, 1.97, -0.18],
      [33.56, 1.53, 1.55, -0.16],
      [33.94, 0.88, 1.04, -0.16],
    ],
    hair,
  )
  c.ell(hair, [0, 33.93, -0.13], [1.19, 1.38, 1.13])
  for (let j = 0; j < 8; j++) {
    const t = j / 8,
      rad = 2.49 * Math.cos(t * 1.27),
      y = 31.71 + 2.09 * Math.sin(t * 1.44),
      n = Math.max(10, Math.round(rad * 10))
    for (let i = 0; i < n; i++) {
      const a = ((i + (j % 2) * 0.5) * TAU) / n
      c.ell(
        curl,
        [Math.sin(a) * rad, y + 0.16 * Math.cos(a), -0.18 + Math.cos(a) * rad * 0.855],
        [0.295, 0.286, 0.27],
        [0, a, 0],
      )
    }
  }
  for (let j = 0; j < 5; j++) {
    const r = Math.sqrt(1 - (j / 5) ** 2) * 1.04
    for (let i = 0; i < 15; i++) {
      const a = ((i + j * 0.5) * TAU) / 15
      c.ell(curl, [r * Math.sin(a), 33.92 + j * 0.274, -0.13 + r * Math.cos(a)], [0.24, 0.22, 0.22])
    }
  }
  c.ell(curl, [0, 35.28, -0.13], [0.49, 0.22, 0.46])
  for (const x of [-8.75, 8.75]) for (const z of [-2.5, 2.7, 5]) lamp(base, x, 0.08, z, 1.2)
  const root = new T.Group()
  root.name = '35.5 metre seated Maitreya on lotus throne'
  root.add(base.flush())
  const statue = c.flush()
  statue.position.y = 1.6
  root.add(statue)
  root.position.set(13, 2.29, -5.75)
  return root
}
