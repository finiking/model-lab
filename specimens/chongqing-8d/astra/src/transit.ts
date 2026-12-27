import * as T from 'three'
import {
  P,
  Paint,
  group,
  box,
  rounded,
  ell,
  cyl,
  rod,
  wire,
  torus,
  mesh,
  quad,
  sign,
  bake,
  glow,
  red,
  soft,
  metal,
  iron,
  bronze,
  TAU,
  pick,
} from './craft'
import { beamY, beamZ } from './architecture'

const steelBody = new T.MeshStandardMaterial({ color: '#bec8c7', metalness: 0.55, roughness: 0.31 })
const cabGlaze = new T.MeshPhysicalMaterial({
  color: '#374953',
  metalness: 0.26,
  roughness: 0.105,
  clearcoat: 1,
  envMapIntensity: 1.35,
  side: T.DoubleSide,
})
const passengerGlass = new T.MeshPhysicalMaterial({
  color: '#a7b8af',
  metalness: 0.13,
  roughness: 0.16,
  clearcoat: 0.86,
  transparent: true,
  opacity: 0.2,
  depthWrite: false,
  side: T.DoubleSide,
})
const glowCabin = glow('#e3bc89', 0.82)
const wheel = '#252936',
  silver = '#c2ccc7'
export function loft(p: P, rings: number[][], col: Paint) {
  const pos: number[] = [],
    indices: number[] = []
  for (const [x, yLo, yHi, zW] of rings) {
    const r = Math.min(0.11, (yHi - yLo) * 0.22)
    for (const [y, z] of [
      [yLo, -zW * 0.84],
      [yLo, zW * 0.84],
      [yLo + r, zW],
      [yHi - r, zW],
      [yHi, zW * 0.84],
      [yHi, -zW * 0.84],
      [yHi - r, -zW],
      [yLo + r, -zW],
    ])
      pos.push(x, y, z)
  }
  for (let k = 0; k < rings.length - 1; k++)
    for (let j = 0; j < 8; j++) {
      const i = k * 8 + j,
        n = k * 8 + ((j + 1) % 8)
      indices.push(i, i + 8, n, n, i + 8, n + 8)
    }
  for (let j = 1; j < 7; j++) {
    indices.push(0, j, j + 1)
    let i = (rings.length - 1) * 8
    indices.push(i, i + j + 1, i + j)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return mesh(p, g, col)
}
// A train body is a sill and a roof separated by an open, furnished window band.
export function train(parent: P, metro: boolean) {
  const g = group(parent),
    n = metro ? 3 : 4,
    L = metro ? 4.07 : 3.27,
    G = 0.22,
    W = metro ? 0.72 : 0.65,
    liv = metro ? '#b14140' : '#287e61',
    Y = metro ? 0.135 : -0.084,
    band = metro ? '#963537' : '#297756'
  for (let c = 0; c < n; c++) {
    const car = group(g)
    car.position.set((c - (n - 1) / 2) * (L + G), Y, 0)
    const head = c === n - 1,
      tail = c === 0,
      a = -L / 2,
      b = L / 2,
      begin = a + (tail ? 0.29 : 0),
      end = b - (head ? 0.35 : 0)
    loft(
      car,
      [
        [a, 0.15, 0.56, W * 0.86],
        [a + 0.16, 0.08, 0.59, W],
        [b - 0.22, 0.08, 0.59, W],
        [b, 0.17, 0.55, W * 0.84],
      ],
      steelBody,
    )
    box(car, (begin + end) / 2, 0.52, 0, end - begin, 0.24, W * 2.04, liv)
    loft(
      car,
      [
        [a + (tail ? 0.43 : 0), 1.11, 1.23, W * 0.88],
        [begin + 0.2, 1.1, 1.28, W],
        [end - 0.18, 1.1, 1.28, W],
        [b - (head ? 0.47 : 0), 1.11, 1.23, W * 0.87],
      ],
      '#cbd4cf',
    )
    box(car, (begin + end) / 2, 0.85, -W * 0.91, end - begin - 0.13, 0.41, 0.024, glowCabin)
    box(car, (begin + end) / 2, 0.735, 0, end - begin - 0.16, 0.027, 0.55, '#716452')
    box(car, (begin + end) / 2, 0.27, 0, end - begin, 0.048, W * 2.03, band)
    box(car, (begin + end) / 2, 0.598, 0, end - begin, 0.028, W * 2.03, '#dfbd7b')
    for (const side of [-1, 1]) {
      const zz = side * W
      box(
        car,
        (begin + end) / 2,
        0.864,
        zz + side * 0.012,
        end - begin - 0.08,
        0.454,
        0.012,
        passengerGlass,
      )
      for (let j = 0; j <= 5; j++) {
        const xx = begin + 0.09 + ((end - begin - 0.18) * j) / 5
        box(car, xx, 0.857, zz, 0.055, 0.52, 0.064, '#445455')
        if (j === 2 || j === 4) {
          box(car, xx, 0.31, zz + side * 0.013, 0.017, 0.43, 0.016, '#68706e')
          box(car, xx + 0.07, 0.84, zz, 0.026, 0.52, 0.067, '#c0c5b8')
        }
      }
      box(car, (begin + end) / 2, 1.095, zz, end - begin, 0.064, 0.062, band)
      box(car, (begin + end) / 2, 0.641, zz, end - begin, 0.043, 0.045, '#475652')
      rod(car, [begin + 0.16, 1.031, side * 0.37], [end - 0.16, 1.031, side * 0.37], 0.015, bronze)
      for (let j = 0; j < 4; j++) {
        const xx = begin + 0.3 + (j * (end - begin - 0.6)) / 3
        box(car, xx, 0.608, -side * 0.32, 0.29, 0.069, 0.21, '#9c7760')
        box(car, xx, 0.7, -side * 0.42, 0.29, 0.18, 0.058, '#9a8164')
        rod(car, [xx, 1.03, side * 0.32], [xx, 0.96, side * 0.32], 0.01, metal)
        torus(car, xx, 0.921, side * 0.32, 0.038, 0.009, '#d0b981')
      }
    }
    box(car, (begin + end) / 2, 1.095, 0, end - begin - 0.16, 0.024, 0.27, soft)
    if (c % 2 === 0) {
      ell(car, -0.26, 0.81, -0.19, 0.094, 0.13, 0.09, '#816c65')
      ell(car, -0.26, 0.958, -0.19, 0.063, 0.075, 0.06, '#ccaa88')
    }
    for (const k of [-0.42, 0.42]) {
      rounded(car, k * L * 0.65, 1.3, 0, 0.63, 0.12, 0.59, '#8f9b98')
      for (let j = -2; j <= 2; j++)
        box(car, k * L * 0.65 + j * 0.089, 1.368, 0, 0.032, 0.012, 0.43, '#657372')
    }
    if (!metro) {
      for (const side of [-1, 1]) {
        rounded(
          car,
          (begin + end) * 0.5,
          -0.047,
          side * 0.47,
          end - begin - 0.035,
          0.33,
          0.19,
          '#697773',
        )
        box(car, (begin + end) * 0.5, 0.097, side * 0.55, end - begin - 0.16, 0.091, 0.053, '#a2aca5')
      }
    }
    for (const k of [-1, 1]) {
      const xx = k * L * 0.29
      box(car, xx, 0.045, 0, 0.49, 0.23, W * 1.38, iron)
      for (const side of [-1, 1]) {
        const o = cyl(car, xx, 0.015, side * (metro ? 0.48 : 0.34), 0.165, 0.115, wheel)
        o.rotation.x = Math.PI / 2
        ell(car, xx, 0.014, side * (metro ? 0.548 : 0.404), 0.082, 0.082, 0.024, metal)
        if (!metro) rounded(car, xx, -0.111, side * 0.37, 0.52, 0.3, 0.19, '#535c59')
      }
    }
    if (head || tail) {
      const dir = head ? 1 : -1
      const cab = group(car)
      cab.rotation.y = head ? 0 : Math.PI
      cab.position.x = (dir * L) / 2
      loft(
        cab,
        [
          [-0.49, 0.47, 1.23, W * 0.98],
          [-0.32, 0.45, 1.21, W * 0.97],
          [-0.04, 0.32, 0.96, W * 0.94],
          [0.16, 0.27, 0.72, W * 0.81],
          [0.2, 0.31, 0.57, W * 0.61],
        ],
        silver,
      )
      const pts = [
        [-0.311, 1.228, -W * 0.868],
        [-0.311, 1.228, W * 0.868],
        [0.156, 0.755, W * 0.795],
        [0.156, 0.755, -W * 0.795],
      ]
      quad(cab, pts, cabGlaze)
      for (const side of [-1, 1])
        quad(
          cab,
          [
            [-0.43, 0.7, side * (W + 0.021)],
            [-0.43, 1.17, side * (W + 0.021)],
            [-0.28, 1.185, side * (W * 1.005)],
            [0.13, 0.757, side * W * 0.876],
          ],
          cabGlaze,
        )
      for (const k of [-1, 1]) {
        ell(cab, 0.153, 0.628, k * W * 0.56, 0.037, 0.045, 0.107, head ? soft : red)
        rod(cab, [0.083, 0.815, k * 0.1], [-0.068, 0.976, k * 0.26], 0.011, '#262c31')
      }
      const led = sign(
        cab,
        -0.181,
        1.142,
        0,
        0.82,
        0.114,
        metro ? '洪崖雨巷 · 方向' : '2号线 · 较场口',
        '#272b26',
        '#ffd376',
        '',
        'station',
        Math.PI / 2,
      )
      led.rotateX(-0.68)
      for (const k of [-1, 1]) {
        quad(
          cab,
          [
            [-0.49, 0.6, k * W * 1.022],
            [-0.49, 0.42, k * W * 1.022],
            [0.14, 0.39, k * W * 0.83],
            [0.15, 0.46, k * W * 0.83],
          ],
          band,
        )
      }
    }
    if (c < n - 1) {
      for (let k = 0; k < 5; k++)
        rounded(
          car,
          b + 0.02 + k * 0.046,
          0.68,
          0,
          0.046,
          1.13 - (k % 2) * 0.039,
          W * (1.64 + (k % 2) * 0.07),
          k % 2 ? '#68716f' : '#3d4246',
        )
    }
  }
  bake(g)
  return g
}

export function taxi(p: P, x: number, z: number, reverse = false) {
  const g = group(p)
  g.position.set(x, 0.075, z)
  g.rotation.y = reverse ? Math.PI : 0
  const yellow = new T.MeshPhysicalMaterial({
    color: '#f2b82a',
    metalness: 0.24,
    roughness: 0.27,
    clearcoat: 0.86,
    clearcoatRoughness: 0.17,
  })
  loft(
    g,
    [
      [-1.61, 0.35, 0.65, 0.49],
      [-1.58, 0.3, 0.7, 0.58],
      [-1.46, 0.26, 0.74, 0.64],
      [-1.19, 0.23, 0.79, 0.677],
      [-0.92, 0.23, 0.812, 0.685],
      [0.57, 0.23, 0.781, 0.69],
      [0.83, 0.24, 0.751, 0.688],
      [1.16, 0.26, 0.717, 0.675],
      [1.41, 0.28, 0.675, 0.645],
      [1.55, 0.3, 0.614, 0.6],
      [1.61, 0.34, 0.55, 0.54],
    ],
    yellow,
  )
  for (const side of [-1, 1]) {
    rod(g, [-1.09, 0.797, side * 0.584], [-0.64, 1.231, side * 0.49], 0.043, yellow)
    rod(g, [-0.21, 0.789, side * 0.638], [-0.21, 1.246, side * 0.494], 0.027, '#31383d')
    rod(g, [0.285, 1.239, side * 0.49], [0.819, 0.761, side * 0.614], 0.037, yellow)
  }
  box(g, -0.12, 0.789, 0, 1.45, 0.038, 1.11, '#4d4e48')
  for (const s of [-1, 1]) {
    quad(
      g,
      [
        [-1.04, 0.836, s * 0.593],
        [-0.62, 1.224, s * 0.508],
        [-0.22, 1.225, s * 0.51],
        [-0.22, 0.84, s * 0.647],
      ],
      passengerGlass,
    )
    quad(
      g,
      [
        [-0.16, 0.84, s * 0.649],
        [-0.16, 1.229, s * 0.51],
        [0.257, 1.231, s * 0.51],
        [0.72, 0.816, s * 0.612],
      ],
      passengerGlass,
    )
    for (const [xx, ww] of [
      [-0.57, 0.77],
      [0.24, 0.69],
    ]) {
      box(g, xx, 0.69, s * 0.681, 0.143, 0.036, 0.022, '#585348')
      box(g, xx, 0.407, s * 0.68, ww, 0.029, 0.017, '#ac8638')
    }
    rounded(g, 0.55, 0.888, s * 0.72, 0.19, 0.104, 0.13, yellow)
  }
  quad(
    g,
    [
      [0.3, 1.241, -0.487],
      [0.3, 1.241, 0.487],
      [0.802, 0.799, 0.607],
      [0.802, 0.799, -0.607],
    ],
    passengerGlass,
  )
  rod(g, [0.79, 0.815, -0.38], [0.65, 0.926, 0.03], 0.014, '#24282e')
  rod(g, [0.78, 0.819, 0.1], [0.68, 0.895, 0.44], 0.014, '#24282e')
  quad(
    g,
    [
      [-0.69, 1.22, -0.46],
      [-1.098, 0.835, -0.57],
      [-1.098, 0.835, 0.57],
      [-0.69, 1.22, 0.46],
    ],
    cabGlaze,
  )
  rounded(g, -0.188, 1.264, 0, 1.045, 0.104, 1.02, yellow)
  rounded(g, -0.24, 1.388, 0, 0.51, 0.19, 0.293, '#eccc7c')
  sign(g, -0.24, 1.39, 0.152, 0.43, 0.135, '出租 TAXI', '#f3d583', '#343c3a', '', 'station')
  for (const a of [-1, 1]) {
    rounded(g, -0.14, 0.9, a * 0.269, 0.16, 0.25, 0.33, '#6a6961')
    rounded(g, -0.17, 1.058, a * 0.269, 0.13, 0.094, 0.19, '#77766b')
  }
  ell(g, 0.046, 1.017, -0.269, 0.094, 0.123, 0.085, '#c49a7b')
  ell(g, 0.034, 1.081, -0.269, 0.094, 0.074, 0.085, '#393333')
  rod(g, [0.03, 0.962, -0.34], [0.31, 0.878, -0.33], 0.047, '#6b777a')
  rounded(g, 0.61, 0.807, 0, 0.25, 0.094, 0.99, '#41474b')
  for (const xx of [-1.03, 0.99])
    for (const zz of [-0.664, 0.664]) {
      const tire = mesh(g, new T.CylinderGeometry(0.308, 0.308, 0.15, 24), wheel, xx, 0.329, zz)
      tire.rotation.x = Math.PI / 2
      const rim = cyl(g, xx, 0.329, zz * 1.112, 0.194, 0.021, '#596263')
      rim.rotation.x = Math.PI / 2
      torus(g, xx, 0.329, zz * 1.136, 0.178, 0.014, '#bec2b9')
      const arch = []
      for (let j = 0; j < 12; j++) {
        const a = 0.02 + (j * Math.PI) / 11
        arch.push([xx + Math.cos(a) * 0.333, 0.33 + Math.sin(a) * 0.335, zz * 1.015])
      }
      wire(g, arch, 0.019, yellow, 16)
      for (let j = 0; j < 5; j++) {
        const a = (j * TAU) / 5
        rod(
          g,
          [xx, 0.329, zz * 1.13],
          [xx + 0.158 * Math.cos(a), 0.329 + 0.158 * Math.sin(a), zz * 1.13],
          0.028,
          '#cccdc4',
        )
      }
    }
  box(g, 1.607, 0.436, 0, 0.028, 0.16, 0.61, '#303336')
  for (let i = -2; i <= 2; i++) box(g, 1.626, 0.44 + i * 0.022, 0, 0.015, 0.009, 0.52, '#888e88')
  for (const s of [-1, 1]) {
    ell(g, 1.535, 0.57, s * 0.44, 0.072, 0.07, 0.151, soft)
    ell(g, -1.526, 0.6, s * 0.48, 0.074, 0.071, 0.16, red)
  }
  sign(g, 1.635, 0.337, 0, 0.34, 0.116, '渝A·8062', '#255482', '#edebca', '', 'station', Math.PI / 2)
  for (const side of [-1, 1]) {
    const o = mesh(g, headGeo, beamMat, 2.31, 0.48, side * 0.43)
    o.rotation.z = Math.PI / 2
  }
  bake(g)
  return g
}
const headGeo = new T.ConeGeometry(0.32, 1.7, 14, 1, true)
const beamMat = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  blending: T.AdditiveBlending,
  uniforms: {},
  vertexShader:
    'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:
    'varying vec2 vUv;void main(){gl_FragColor=vec4(1.,.70,.32,.065*pow(max(vUv.y,1e-5),1.8));}',
})
export function cableway(p: P) {
  const a = [-3.5, 17.54, -6.58],
    b = [16.08, 15.38, -5.76]
  for (const end of [a, b]) {
    const [x, y, z] = end,
      base = x < 0 ? 1.36 : 1.0,
      H = y - base
    for (let j = 0; j < 4; j++) {
      const xx = j % 2 ? 1 : -1,
        zz = j < 2 ? 1 : -1
      rod(p, [x + xx * 0.65, base, z + zz * 0.54], [x + xx * 0.28, y, z + zz * 0.26], 0.079, '#5c6a6a')
    }
    for (let k = 0; k < 8; k++) {
      const t = k / 8,
        t2 = (k + 1) / 8,
        ww = 0.65 - 0.37 * t,
        ww2 = 0.65 - 0.37 * t2,
        dd = 0.54 - 0.28 * t,
        dd2 = 0.54 - 0.28 * t2
      for (const s of [-1, 1]) {
        rod(
          p,
          [x - ww, base + H * t, z + s * dd],
          [x + ww2, base + H * t2, z + s * dd2],
          0.042,
          '#78817c',
        )
        rod(
          p,
          [x + ww, base + H * t, z + s * dd],
          [x - ww2, base + H * t2, z + s * dd2],
          0.042,
          '#697571',
        )
        rod(
          p,
          [x + s * ww, base + H * t, z - dd],
          [x + s * ww2, base + H * t2, z + dd2],
          0.046,
          '#677673',
        )
        rod(p, [x - ww, base + H * t, z + s * dd], [x + ww, base + H * t, z + s * dd], 0.047, '#8b8f81')
      }
    }
    box(p, x, y, z, 1.54, 0.21, 1.43, '#8e9488')
    cyl(p, x, y + 0.22, z, 0.08, 0.28, iron)
    ell(p, x, y + 0.4, z, 0.103, 0.118, 0.103, red)
  }
  const at = (t: number) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - 0.94 * 4 * t * (1 - t),
    a[2] + (b[2] - a[2]) * t,
  ]
  for (const side of [-0.27, 0.27, 0.57])
    wire(
      p,
      Array.from({ length: 17 }, (_, i) => {
        const v = at(i / 16)
        return [v[0], v[1] + (side === 0.57 ? 0.36 : 0), v[2] + side]
      }),
      side === 0.57 ? 0.018 : 0.033,
      '#a6a394',
      34,
    )
  const g = group(p)
  for (const s of [-1, 1])
    for (const zz of [-0.27, 0.27]) {
      const o = cyl(g, s * 0.38, 0, zz, 0.144, 0.121, iron)
      o.rotation.x = Math.PI / 2
      ell(g, s * 0.38, 0.007, zz * 1.25, 0.069, 0.069, 0.029, bronze)
    }
  box(g, 0, 0.016, 0, 1.08, 0.114, 0.41, '#596364')
  wire(
    g,
    [
      [-0.32, 0, 0],
      [-0.38, -0.4, 0],
      [0.15, -0.78, 0],
      [0.17, -1.16, 0],
    ],
    0.081,
    '#535d5d',
  )
  rod(g, [-0.25, -1.11, 0], [0.48, -1.11, 0], 0.079, metal)
  rounded(g, 0, -1.21, 0, 2.09, 0.19, 1.18, '#d5c2a1')
  rounded(g, 0, -2.12, 0, 2.03, 0.52, 1.14, '#be4c3d')
  box(g, 0, -1.913, 0, 2.01, 0.13, 1.16, '#e3c69b')
  box(g, 0, -2.4, 0, 1.8, 0.08, 1.0, '#67534e')
  box(g, 0, -1.34, 0, 1.92, 0.07, 0.81, soft)
  for (const xx of [-0.95, -0.53, 0, 0.53, 0.95])
    for (const s of [-1, 1]) box(g, xx, -1.59, s * 0.54, 0.065, 0.58, 0.064, '#d4c4a5')
  for (const k of [-0.94, 0.94]) box(g, k, -1.6, 0, 0.06, 0.59, 0.07, '#e0ccab')
  for (let j = -1; j <= 1; j++) {
    ell(g, j * 0.41, -1.85, 0.1, 0.145, 0.225, 0.109, pick(['#84776b', '#537979', '#996a4e']))
    ell(g, j * 0.41, -1.625, 0.1, 0.098, 0.122, 0.094, '#c19877')
  }
  rod(g, [-0.96, -1.75, 0.49], [0.96, -1.75, 0.49], 0.025, bronze)
  sign(g, 0, -2.119, 0.575, 1.33, 0.244, '长 江 索 道', '#aa4539', '#ffe8ba', '', 'station')
  bake(g)
  g.scale.setScalar(1.1)
  return { g, at }
}
export function transport(top: P, street: P, under: P) {
  const mono = train(top, false),
    metro = train(under, true),
    cable = cableway(top),
    cars = [taxi(street, -5, 5.16), taxi(street, 8, 6.7, true)]
  const update = (t: number, amount: number) => {
    const mix = (natural: number, peak: number) => T.MathUtils.lerp(natural, peak, amount)
    const f = mix(0.5 + 0.47 * Math.sin(t * 0.065 - 0.22), 0.46 + 0.028 * Math.sin(t * 0.38))
    mono.position.set(-9.96 + 19.92 * f, beamY + 0.147, beamZ)
    metro.position.set(
      mix(-6.35 + 3.48 * Math.sin(t * 0.073 + 0.37), -5.96 + 0.63 * Math.sin(t * 0.31)),
      -4.29,
      5.83,
    )
    const ca = cable.at(mix(0.53 + 0.41 * Math.sin(t * 0.052 + 0.3), 0.68 + 0.015 * Math.sin(t * 0.26)))
    cable.g.position.set(ca[0], ca[1], ca[2])
    cars[0].position.x = mix(-5.0 + 7.48 * Math.sin(t * 0.101 + 0.06), -3.3 + 0.72 * Math.sin(t * 0.42))
    cars[1].position.x = mix(7.75 - 5.36 * Math.sin(t * 0.106 + 0.11), 5.8 - 0.71 * Math.sin(t * 0.39))
  }
  return { update, cabin: cable.g }
}
