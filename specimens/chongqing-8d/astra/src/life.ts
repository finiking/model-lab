import * as T from 'three'
import {
  P,
  group,
  box,
  ell,
  cyl,
  rod,
  wire,
  sign,
  mesh,
  rounded,
  glow,
  amber,
  metal,
  iron,
  bronze,
  pick,
  rand,
  between,
  TAU,
  bake,
  motion,
  V,
  canvas,
  protect,
} from './craft'

const shades = ['#b2533f', '#43536b', '#c38e59', '#64887c', '#9a5278', '#4e6471', '#9c9a8c', '#a37464']
const skins = ['#dcaa83', '#c78c6b', '#a47a63']
const parasol = (() => {
  const p: number[] = [],
    ix: number[] = []
  const rings = 4,
    segments = 24
  for (let j = 0; j <= rings; j++) {
    const r = j / rings
    for (let i = 0; i <= segments; i++) {
      const a = (i * TAU) / segments,
        mid = Math.sin(((i % 3) * Math.PI) / 3),
        radius = r * (0.568 - mid * 0.038 * r)
      p.push(radius * Math.cos(a), 0.206 - 0.22 * r * r + 0.038 * r * r * mid, radius * Math.sin(a))
      if (i < segments && j < rings) {
        const k = j * (segments + 1) + i
        ix.push(k, k + segments + 2, k + segments + 1, k, k + 1, k + segments + 2)
      }
    }
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geom.setIndex(ix)
  geom.computeVertexNormals()
  return geom
})()
const umbrellaM = ['#ae514c', '#468982', '#c6a064', '#aaa2ad', '#605c91'].map(
  (c) =>
    new T.MeshPhysicalMaterial({
      color: c,
      transparent: true,
      opacity: c === '#aaa2ad' ? 0.48 : 0.81,
      roughness: 0.22,
      metalness: 0.09,
      side: T.DoubleSide,
      depthWrite: false,
    }),
)
export function person(
  p: P,
  x: number,
  y: number,
  z: number,
  s = 1,
  sitting = false,
  umbrella = false,
  walking = false,
) {
  const g = group(p)
  g.position.set(x, y, z)
  g.scale.setScalar(s)
  g.rotation.y = between(-1, 1)
  const legs: T.Group[] = []
  const coat = pick(shades),
    skin = pick(skins),
    shift = sitting ? -0.28 : 0
  for (const dir of [-1, 1]) {
    const hip = [dir * 0.105, 0.59 + shift, 0],
      knee = [dir * 0.12, sitting ? 0.32 : 0.32, sitting ? 0.29 : dir * 0.055],
      foot = [dir * 0.12, 0.066, sitting ? 0.32 : dir * 0.11]
    const leg = group(g)
    leg.position.fromArray(hip)
    const local = (v: number[]) => v.map((q, i) => q - hip[i])
    rod(leg, [0, 0, 0], local(knee), 0.083, '#343541')
    rod(leg, local(knee), local(foot), 0.067, '#393946')
    rounded(leg, foot[0] - hip[0], 0.055 - hip[1], foot[2] + 0.035 - hip[2], 0.15, 0.1, 0.23, '#24252d')
    if (walking) {
      bake(leg)
      legs.push(leg)
    }
  }
  ell(g, 0, 0.84 + shift, 0, 0.207, 0.322, 0.144, coat)
  rod(g, [0, 1.03 + shift, 0], [0, 1.18 + shift, 0], 0.077, skin)
  ell(g, 0, 1.235 + shift, 0, 0.122, 0.153, 0.117, skin)
  ell(g, 0, 1.321 + shift, -0.015, 0.129, 0.095, 0.12, '#302b30')
  for (const side of [-1, 1]) {
    rod(g, [side * 0.1, 1.06 + shift, 0.094], [side * 0.036, 0.967 + shift, 0.143], 0.021, coat)
    ell(g, side * 0.118, 1.235 + shift, -0.007, 0.025, 0.039, 0.023, skin)
  }
  for (let j = 0; j < 3; j++) ell(g, 0, 0.76 + j * 0.087 + shift, 0.146, 0.011, 0.012, 0.009, '#c2b89c')
  if (rand() > 0.62) ell(g, 0, 1.272 + shift, -0.107, 0.08, 0.094, 0.087, '#3b3030')
  for (const d of [-1, 1]) {
    const raised = umbrella && d === 1
    rod(g, [d * 0.16, 1.0 + shift, 0], [d * 0.24, 0.808 + shift, 0.04], 0.061, coat)
    rod(g, [d * 0.24, 0.808 + shift, 0.04], [d * 0.2, (raised ? 1.02 : 0.69) + shift, 0.13], 0.053, coat)
    ell(g, d * 0.2, (raised ? 1.02 : 0.69) + shift, 0.13, 0.048, 0.061, 0.047, skin)
  }
  if (rand() > 0.58) {
    rod(g, [-0.14, 1.06 + shift, 0.04], [0.19, 0.72 + shift, 0.12], 0.018, '#594437')
    rounded(g, 0.18, 0.7 + shift, 0.09, 0.14, 0.19, 0.1, '#76543e')
  }
  if (rand() > 0.55)
    ell(g, 0, 1.081 + shift, 0, 0.139, 0.052, 0.123, pick(['#cf8c57', '#b85246', '#c4aa85']))
  if (umbrella) {
    const u = group(g)
    u.position.set(0.12, 1.54, 0.08)
    rod(u, [0, -0.6, 0], [0, 0.2, 0], 0.014, metal)
    wire(
      u,
      [
        [0, -0.59, 0],
        [-0.04, -0.65, 0],
        [-0.075, -0.59, 0],
      ],
      0.014,
      iron,
      6,
    )
    const um = pick(umbrellaM)
    mesh(u, parasol, um)
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8
      wire(
        u,
        [
          [0, 0.194, 0],
          [Math.cos(a) * 0.279, 0.148, Math.sin(a) * 0.279],
          [Math.cos(a) * 0.565, -0.019, Math.sin(a) * 0.565],
        ],
        0.008,
        '#a7a49f',
        5,
      )
    }
    ell(u, 0, 0.209, 0, 0.032, 0.029, 0.032, iron)
  }
  if (walking) {
    bake(g)
    motion.push({
      update: (t) => {
        g.position.x = x + Math.sin(t * 0.25 + x) * 0.42
        g.position.y = y + Math.abs(Math.sin(t * 1.9 + x)) * 0.025
        legs.forEach((leg, i) => (leg.rotation.x = Math.sin(t * 2.1 + x + i * Math.PI) * 0.23))
      },
    })
  }
  return g
}

const lanternSilk = new T.MeshStandardMaterial({
    color: '#d6552b',
    emissive: '#ff5421',
    emissiveIntensity: 0.4,
    roughness: 0.58,
  }),
  lanternRib = '#b32f1b'
let silkCount = 0
export function lantern(p: P, x: number, y: number, z: number, s = 0.8, letter = false) {
  const hanging = group(p),
    g = group(hanging)
  hanging.position.set(x, y + 0.74 * s, z)
  g.position.y = -0.74 * s
  g.scale.setScalar(s)
  rod(g, [0, 0.39, 0], [0, 0.76, 0], 0.021, bronze)
  ell(g, 0, 0, 0, 0.355, 0.423, 0.355, lanternSilk)
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10
    wire(
      g,
      [
        [-0.01, 0.39, 0],
        [0.268 * Math.cos(a), 0.27, 0.268 * Math.sin(a)],
        [0.36 * Math.cos(a), 0, 0.36 * Math.sin(a)],
        [0.268 * Math.cos(a), -0.27, 0.268 * Math.sin(a)],
        [0, -0.39, 0],
      ],
      0.012,
      lanternRib,
      8,
    )
  }
  for (const j of [-0.397, 0.397]) cyl(g, 0, j, 0, 0.157, 0.057, bronze)
  cyl(g, 0, -0.526, 0, 0.027, 0.23, '#e1af4f')
  ell(g, 0, -0.65, 0, 0.054, 0.115, 0.054, '#d5a239')
  if (letter) sign(g, 0, -0.005, 0.356, 0.2, 0.26, '渝', '#df4824', '#491f18', '', 'plain')
  if (silkCount++ % 5 === 1) {
    bake(hanging)
    motion.push({
      update: (t) => {
        hanging.rotation.z = 0.035 * Math.sin(t * 1.11 + x)
        hanging.rotation.x = 0.018 * Math.cos(t * 0.88 + z)
      },
    })
  }
  return g
}
export function bulb(p: P, x: number, y: number, z: number, s = 0.12) {
  cyl(p, x, y + s * 0.83, z, s * 0.4, s * 0.72, metal)
  ell(p, x, y, z, s * 0.67, s, s * 0.67, amber)
}
export function bottle(p: P, x: number, y: number, z: number, c = '#37624a') {
  cyl(p, x, y + 0.105, z, 0.052, 0.21, c)
  ell(p, x, y + 0.207, z, 0.052, 0.045, 0.052, c)
  cyl(p, x, y + 0.262, z, 0.023, 0.084, c)
  cyl(p, x, y + 0.139, z, 0.053, 0.059, '#c9ac73')
}
export function stool(p: P, x: number, y: number, z: number, c = '#ac4837', sz = 0.39) {
  rounded(p, x, y + sz, z, sz * 0.95, 0.081, sz * 0.91, c)
  for (const i of [-1, 1])
    for (const j of [-1, 1])
      rod(
        p,
        [x + i * sz * 0.35, y, z + j * sz * 0.35],
        [x + i * sz * 0.29, y + sz, z + j * sz * 0.29],
        0.032,
        c,
      )
}
export const steamSources: { x: number; y: number; z: number; p: P }[] = []
export function table(p: P, x: number, y: number, z: number, s = 1, diners = false) {
  const g = group(p)
  g.position.set(x, y, z)
  g.scale.setScalar(s)
  cyl(g, 0, 0.71, 0, 0.69, 0.113, '#8c5533')
  cyl(g, 0, 0.35, 0, 0.12, 0.7, '#50362b')
  cyl(g, 0, 0.07, 0, 0.35, 0.11, '#4f392f')
  cyl(g, 0, 0.81, 0, 0.307, 0.095, bronze)
  cyl(g, 0, 0.864, 0, 0.272, 0.026, glowBroth)
  for (const a of [-0.09, 0.09]) {
    box(g, a, 0.886, 0, 0.018, 0.04, 0.5, bronze)
    box(g, 0, 0.886, a, 0.5, 0.04, 0.018, bronze)
  }
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3 + 0.4,
      xx = 0.51 * Math.cos(a),
      zz = 0.51 * Math.sin(a)
    ell(g, xx, 0.8, zz, 0.089, 0.056, 0.089, '#e0d6c3')
    rod(g, [xx - 0.045, 0.78, zz + 0.12], [xx + 0.13, 0.79, zz + 0.135], 0.009, '#a97a52')
    stool(g, Math.cos(a) * 0.975, 0, Math.sin(a) * 0.975)
    if (diners && i !== 0) {
      const pe = person(g, Math.cos(a) * 0.92, 0.06, Math.sin(a) * 0.92, 0.88, true)
      pe.rotation.y = -a - Math.PI / 2
    }
  }
  for (let j = 0; j < 13; j++) {
    const a = j * 2.4,
      r = 0.079 + 0.155 * ((j * 0.375) % 1)
    ell(
      g,
      Math.cos(a) * r,
      0.886 + rand() * 0.008,
      Math.sin(a) * r,
      0.021,
      0.008,
      j % 2 ? 0.039 : 0.018,
      j % 3 ? '#e79a44' : '#a8331c',
    )
  }
  bottle(g, 0.33, 0.77, -0.32)
  steamSources.push({ p, x, y: y + 0.9 * s, z })
  return g
}
const glowBroth = glow('#dc3c18', 1.28)
export function crate(p: P, x: number, y: number, z: number) {
  box(p, x, y + 0.2, z, 0.64, 0.4, 0.43, '#315743')
  for (let j = 0; j < 3; j++) box(p, x, y + 0.06 + j * 0.14, z + 0.219, 0.63, 0.033, 0.018, '#79916a')
  for (let i = -2; i <= 2; i++) box(p, x + i * 0.119, y + 0.2, z + 0.228, 0.027, 0.38, 0.02, '#739269')
  sign(p, x, y + 0.21, z + 0.249, 0.44, 0.112, '山城啤酒', '#385d49', '#d2c78b', '', 'station')
  for (let k = -1; k < 2; k++) bottle(p, x + k * 0.16, y + 0.13, z)
}
export function festoon(p: P, x1: number, y1: number, x2: number, y2: number, z: number, count: number) {
  const mid = (x1 + x2) / 2
  wire(
    p,
    [
      [x1, y1, z],
      [mid, (y1 + y2) / 2 - 0.36, z],
      [x2, y2, z],
    ],
    0.018,
    '#322f2b',
  )
  for (let i = 0; i <= count; i++) {
    const f = i / count
    bulb(p, x1 + (x2 - x1) * f, y1 + (y2 - y1) * f - Math.sin(Math.PI * f) * 0.36 - 0.075, z, 0.076)
  }
}

export function banyan(p: P, x: number, y: number, z: number, sz: number) {
  const g = group(p)
  g.position.set(x, y, z)
  g.scale.setScalar(sz)
  const bark = '#685344'
  wire(
    g,
    [
      [0, 0, 0],
      [-0.27, 0.96, 0],
      [0.05, 2.14, 0.1],
      [-0.22, 3.1, 0.16],
      [0.06, 4.18, 0],
    ],
    0.257,
    bark,
  )
  for (let j = 0; j < 11; j++) {
    const a = (j * TAU) / 11
    wire(
      g,
      [
        [Math.cos(a) * 1.02, -0.13, Math.sin(a) * 1.15],
        [Math.cos(a) * 0.4, 0.16, Math.sin(a) * 0.46],
        [Math.cos(a) * 0.19, 0.65, Math.sin(a) * 0.19],
        [-0.13, 1.73, 0.03],
      ],
      0.073,
      bark,
      10,
    )
  }
  const clusters: T.Vector3[] = []
  for (let j = 0; j < 15; j++) {
    const a = j * 2.39996,
      r = between(0.85, 2.0),
      v = V(Math.cos(a) * r, between(3.3, 4.8), Math.sin(a) * r * 0.8)
    clusters.push(v)
    wire(
      g,
      [
        [-0.1, 1.3 + rand(), 0],
        [v.x * 0.23, 2.59, v.z * 0.31],
        [v.x * 0.74, v.y - 0.42, v.z * 0.7],
        [v.x, v.y, v.z],
      ],
      between(0.063, 0.126),
      bark,
      9,
    )
    for (let k = 0; k < 4; k++) {
      const xx = v.x + between(-0.36, 0.36),
        zz = v.z + between(-0.39, 0.39),
        l = between(0.55, 2.3)
      wire(
        g,
        [
          [xx, v.y, zz],
          [xx - 0.03, v.y - l * 0.45, zz + 0.07],
          [xx + 0.086, v.y - l, zz + 0.1],
        ],
        0.013,
        '#655c46',
        6,
      )
    }
  }
  const n = 960,
    fol = new T.InstancedMesh(leafGeo, leafMat, n),
    dummy = new T.Object3D()
  for (let j = 0; j < n; j++) {
    const q = pick(clusters)
    dummy.position.set(
      q.x + between(-0.84, 0.84),
      q.y + between(-0.55, 0.49),
      q.z + between(-0.76, 0.76),
    )
    dummy.rotation.set(between(-1.5, 1.5), rand() * TAU, rand() * TAU)
    dummy.scale.setScalar(between(0.61, 1.04))
    dummy.updateMatrix()
    fol.setMatrixAt(j, dummy.matrix)
    fol.setColorAt(
      j,
      new T.Color(pick(['#7c9976', '#94a56f', '#51745e', '#a8ad77', '#70895c', '#82a079'])),
    )
  }
  fol.castShadow = true
  fol.receiveShadow = true
  protect(fol)
  g.add(fol)
  return g
}
const botanical = canvas(128, 128),
  bc = botanical.getContext('2d')!
bc.strokeStyle = '#c1bd87'
bc.lineWidth = 2
bc.beginPath()
bc.moveTo(20, 121)
bc.quadraticCurveTo(54, 64, 101, 9)
bc.stroke()
for (let j = 0; j < 9; j++) {
  let t = (j + 1) / 11,
    x = 21 + 81 * t,
    y = 119 - 110 * t,
    sgn = j % 2 === 0 ? 1 : -1
  bc.save()
  bc.translate(x, y)
  bc.rotate(sgn > 0 ? -0.32 : -2.1)
  bc.fillStyle = j % 3 === 0 ? '#d8ddbd' : '#d5ddc5'
  bc.beginPath()
  bc.moveTo(0, 0)
  bc.bezierCurveTo(6, -14, 21, -18, 36, -9)
  bc.bezierCurveTo(22, 4, 12, 9, 0, 0)
  bc.fill()
  bc.strokeStyle = '#9baf86'
  bc.lineWidth = 1
  bc.beginPath()
  bc.moveTo(0, 0)
  bc.lineTo(31, -9)
  bc.stroke()
  bc.restore()
}
const leafTex = new T.CanvasTexture(botanical)
leafTex.colorSpace = T.SRGBColorSpace
const leafMat = new T.MeshStandardMaterial({
    map: leafTex,
    alphaTest: 0.34,
    side: T.DoubleSide,
    roughness: 0.7,
    emissive: '#1b2a1d',
    emissiveIntensity: 0.25,
  }),
  leafGeo = new T.PlaneGeometry(1, 1)
export const breeze = { value: 0 }
leafMat.onBeforeCompile = (s) => {
  s.uniforms.uBreeze = breeze
  s.vertexShader =
    'uniform float uBreeze;\n' +
    s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n transformed.x += sin(uBreeze*1.1+instanceMatrix[3].x*3.0+instanceMatrix[3].y)*.065*uv.y;',
    )
}
