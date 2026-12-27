import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type Parent = T.Object3D
export type Pt = [number, number, number]
export const TAU = Math.PI * 2
export const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
export function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const rand = rng(718)
export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
export function paint(color: string, metal = 0, rough = 0.75, map?: T.Texture) {
  return new T.MeshStandardMaterial({ color, metalness: metal, roughness: rough, map: map ?? null })
}
export const glow = (color: string) => new T.MeshBasicMaterial({ color, side: T.DoubleSide })
const grain = canvasTex(256, 128, (c) => {
  c.fillStyle = '#c7a183'
  c.fillRect(0, 0, 256, 128)
  for (let i = 0; i < 1600; i++) {
    const y = rand() * 128,
      x = rand() * 256
    c.strokeStyle = rand() > 0.5 ? 'rgba(73,30,15,.16)' : 'rgba(255,227,188,.23)'
    c.lineWidth = rand() * 0.8 + 0.2
    c.beginPath()
    c.moveTo(x, y)
    c.bezierCurveTo(x + 10, y - 2, x + 35, y + 3, x + rand() * 110, y + rand() * 2)
    c.stroke()
  }
})
grain.wrapS = grain.wrapT = T.RepeatWrapping
const mineral = canvasTex(256, 256, (c) => {
  c.fillStyle = '#dfdcd3'
  c.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 12500; i++) {
    const x = rand() * 256,
      y = rand() * 256
    c.fillStyle = rand() > 0.42 ? 'rgba(72,64,55,.15)' : 'rgba(255,255,249,.53)'
    c.fillRect(x, y, rand() * 2.3 + 0.3, rand() * 1.1 + 0.3)
  }
  for (let j = 0; j < 44; j++) {
    const x = rand() * 256,
      y = rand() * 256
    c.beginPath()
    c.moveTo(x, y)
    c.bezierCurveTo(x + 5, y - 1, x + 14, y + 6, x + 24, y + 4)
    c.lineWidth = 0.52
    c.strokeStyle = 'rgba(75,65,54,.12)'
    c.stroke()
  }
})
const patina = canvasTex(128, 128, (c) => {
  c.fillStyle = '#d9cbb0'
  c.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 3300; i++) {
    const x = rand() * 128,
      y = rand() * 128
    c.fillStyle = rand() > 0.42 ? 'rgba(57,87,71,.22)' : 'rgba(255,230,167,.30)'
    c.fillRect(x, y, rand() * 3 + 0.2, rand() * 2 + 0.2)
  }
})
export const M = {
  wood: paint('#7c4635', 0.04, 0.73, grain),
  red: paint('#b5452e', 0.08, 0.58, grain),
  ox: paint('#612a29', 0.08, 0.66, grain),
  rose: paint('#57392f', 0.15, 0.4, grain),
  dark: paint('#28282f'),
  bronze: paint('#a98950', 0.71, 0.35, patina),
  gold: paint('#dfba74', 0.7, 0.28),
  oldgold: paint('#b69a66', 0.54, 0.47, patina),
  teal: paint('#285253', 0.12, 0.47),
  jade: paint('#547573', 0.16, 0.4),
  tile: paint('#334e57', 0.23, 0.37),
  ridge: paint('#547170', 0.23, 0.39),
  stone: paint('#98958f', 0.02, 0.94, mineral),
  shadeStone: paint('#737673', 0.03, 0.85, mineral),
  lightStone: paint('#c3b9a6', 0.02, 0.91, mineral),
  brick: paint('#81786c', 0.02, 0.97, mineral),
  ink: paint('#202b30'),
  rope: paint('#ad9c75'),
  ivory: paint('#dbbe91'),
  silk: glow('#ffb659'),
  ember: glow('#ffda8a'),
  flame: glow('#fff0b5'),
  tassel: paint('#d9633b'),
  snow: paint('#d1dbdd'),
}
export function group(p: Parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  p.add(g)
  g.position.set(x, y, z)
  return g
}
export function mesh(p: Parent, geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  p.add(m)
  return m
}
const cube = new T.BoxGeometry(1, 1, 1)
const geometries = new Map<string, T.BufferGeometry>()
function cached(k: string, f: () => T.BufferGeometry) {
  if (!geometries.has(k)) geometries.set(k, f())
  return geometries.get(k)!
}
export function box(
  p: Parent,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  m: T.Material,
) {
  const o = mesh(p, cube, m, x, y, z)
  o.scale.set(w, h, d)
  return o
}
export function cyl(
  p: Parent,
  x: number,
  y: number,
  z: number,
  rt: number,
  rb: number,
  h: number,
  m: T.Material,
  n = 12,
) {
  const max = Math.max(rt, rb, 0.0001),
    a = rt / max,
    b = rb / max
  const o = mesh(
    p,
    cached('c' + [a, b, n], () => new T.CylinderGeometry(a, b, 1, n)),
    m,
    x,
    y,
    z,
  )
  o.scale.set(max, h, max)
  return o
}
export function ball(
  p: Parent,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  m: T.Material,
  n = 10,
) {
  const o = mesh(
    p,
    cached('s' + n, () => new T.SphereGeometry(1, n, Math.max(5, Math.ceil(n * 0.55)))),
    m,
    x,
    y,
    z,
  )
  o.scale.set(rx, ry, rz)
  return o
}
export function beam(p: Parent, a: T.Vector3, b: T.Vector3, w: number, m: T.Material, d = w) {
  const v = b.clone().sub(a),
    mid = a.clone().lerp(b, 0.5)
  const o = box(p, mid.x, mid.y, mid.z, w, v.length(), d, m)
  o.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize())
  return o
}
export function rod(p: Parent, a: T.Vector3, b: T.Vector3, r: number, m: T.Material, r2 = r, n = 8) {
  const v = b.clone().sub(a),
    mid = a.clone().lerp(b, 0.5)
  const o = cyl(p, mid.x, mid.y, mid.z, r2, r, v.length(), m, n)
  o.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize())
  return o
}
export function line(p: Parent, pts: T.Vector3[], r: number, m: T.Material, n = 6) {
  return mesh(
    p,
    new T.TubeGeometry(new T.CatmullRomCurve3(pts), Math.max(6, pts.length * 3), r, n, false),
    m,
  )
}
export function ring(
  p: Parent,
  x: number,
  y: number,
  z: number,
  r: number,
  t: number,
  m: T.Material,
  n = 64,
) {
  return mesh(
    p,
    cached('t' + [r, t, n], () => new T.TorusGeometry(r, t, 7, n)),
    m,
    x,
    y,
    z,
  )
}
export function customGeo(pos: number[], idx: number[], uv?: number[], col?: number[]) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.setAttribute('uv', new T.Float32BufferAttribute(uv ?? new Array((pos.length / 3) * 2).fill(0), 2))
  if (col) g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}
// Consolidate immobile joinery in the local coordinate system of each moving assembly.
export function bake(p: T.Group) {
  p.updateWorldMatrix(true, true)
  const inv = p.matrixWorld.clone().invert(),
    buckets = new Map<T.Material, T.BufferGeometry[]>(),
    remove: T.Mesh[] = []
  p.traverse((o) => {
    if (
      !(o instanceof T.Mesh) ||
      o instanceof T.InstancedMesh ||
      o.userData.keep ||
      Array.isArray(o.material)
    )
      return
    let ancestor = o.parent
    while (ancestor && ancestor !== p) {
      if (ancestor.userData.moving) return
      ancestor = ancestor.parent
    }
    const geom = o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
    if (!geom.index) geom.setIndex(Array.from({ length: geom.attributes.position.count }, (_, i) => i))
    if (!geom.attributes.uv)
      geom.setAttribute(
        'uv',
        new T.Float32BufferAttribute(new Float32Array(geom.attributes.position.count * 2), 2),
      )
    for (const k of Object.keys(geom.attributes))
      if (!['uv', 'position', 'normal', 'color'].includes(k)) geom.deleteAttribute(k)
    if (!buckets.has(o.material)) buckets.set(o.material, [])
    buckets.get(o.material)!.push(geom)
    remove.push(o)
  })
  remove.forEach((o) => o.removeFromParent())
  for (const [m, gs] of buckets) {
    const joined = mergeGeometries(gs, false)
    if (joined) mesh(p, joined, m)
    gs.forEach((g) => g.dispose())
  }
}
export function mobile(p: T.Group) {
  p.userData.moving = true
  return p
}

export function silkPanel(variant: number) {
  const t = canvasTex(256, 384, (c) => {
    const g = c.createRadialGradient(115, 194, 0, 126, 180, 226)
    g.addColorStop(0, variant ? '#ffe2a2' : '#ffdb81')
    g.addColorStop(0.58, variant ? '#f8af5b' : '#ffbc5d')
    g.addColorStop(1, '#cd592c')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 384)
    for (let y = 0; y < 384; y += 3) {
      c.fillStyle = 'rgba(103,53,25,.055)'
      c.fillRect(0, y, 256, 1)
    }
    for (let x = 0; x < 256; x += 3) {
      c.fillStyle = 'rgba(254,231,152,.08)'
      c.fillRect(x, 0, 1, 384)
    }
    c.strokeStyle = '#a94f2f'
    c.lineWidth = 3
    for (const s of [8, 16]) c.strokeRect(s, s, 256 - 2 * s, 384 - 2 * s)
    const leaf = (x: number, y: number, a: number, size: number) => {
      c.save()
      c.translate(x, y)
      c.rotate(a)
      c.fillStyle = 'rgba(138,67,36,.40)'
      c.beginPath()
      c.ellipse(0, 0, size, size * 0.24, 0, 0, TAU)
      c.fill()
      c.restore()
    }
    c.strokeStyle = 'rgba(143,63,37,.62)'
    c.lineCap = 'round'
    c.lineWidth = 5
    c.beginPath()
    c.moveTo(26, 347)
    c.bezierCurveTo(110, 308, 59, 226, 174, 132)
    c.quadraticCurveTo(195, 111, 209, 67)
    c.stroke()
    for (let i = 0; i < 25; i++) {
      const y = 80 + rand() * 222,
        x = 210 - (y - 70) * 0.6 + Math.sin(y / 29) * 9,
        sg = i % 2 ? 1 : -1
      const ex = x + (12 + rand() * 30) * sg,
        ey = y - 19 - rand() * 20
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(x, y)
      c.quadraticCurveTo(ex, y - 6, ex, ey)
      c.stroke()
      leaf(ex, ey - 4, sg * 0.72, 8)
      if (i % 2 === 0) {
        for (let n = 0; n < 5; n++) {
          c.fillStyle = 'rgba(178,76,43,.49)'
          c.beginPath()
          c.arc(ex + Math.cos((n * TAU) / 5) * 5, ey + Math.sin((n * TAU) / 5) * 5, 4, 0, TAU)
          c.fill()
        }
      }
    }
    for (let k = 0; k < 3; k++) {
      const y = 321 - k * 8
      c.fillStyle = 'rgba(151,77,42,' + (0.12 - k * 0.021) + ')'
      c.beginPath()
      c.moveTo(17, 364)
      for (let x = 17; x < 241; x += 3)
        c.lineTo(x, y - 11 * Math.sin(x * 0.042 + k * 3) - 6 * Math.sin(x * 0.129 + k))
      c.lineTo(240, 364)
      c.closePath()
      c.fill()
    }
    c.strokeStyle = 'rgba(133,69,39,.71)'
    c.lineWidth = 2.5
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        c.save()
        c.translate(a < 0 ? 18 : 238, b < 0 ? 18 : 366)
        c.scale(-a, -b)
        c.beginPath()
        c.moveTo(0, 49)
        c.lineTo(11, 49)
        c.lineTo(11, 20)
        c.lineTo(27, 20)
        c.lineTo(27, 9)
        c.lineTo(17, 9)
        c.lineTo(17, 27)
        c.lineTo(7, 27)
        c.lineTo(7, 8)
        c.lineTo(46, 8)
        c.stroke()
        c.restore()
      }
    for (const y of [36, 343]) {
      c.strokeStyle = 'rgba(143,67,25,.65)'
      c.lineWidth = 2
      c.beginPath()
      for (let i = 22; i < 234; i++) c.lineTo(i, y + 5 * Math.cos(i * 0.095))
      c.stroke()
    }
  })
  return new T.MeshBasicMaterial({ map: t, color: variant ? '#f9d5ac' : '#ffd99d', side: T.DoubleSide })
}
export function label(
  p: Parent,
  txt: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  bg: string,
  fg: string,
  vert = false,
) {
  const t = canvasTex(vert ? 128 : 768, vert ? 512 : 144, (c) => {
    const W = c.canvas.width,
      H = c.canvas.height
    c.fillStyle = bg
    c.fillRect(0, 0, W, H)
    c.strokeStyle = fg
    c.lineWidth = 2
    c.strokeRect(5, 5, W - 10, H - 10)
    c.strokeRect(9, 9, W - 18, H - 18)
    c.fillStyle = fg
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    if (vert) {
      c.font = '72px "Songti SC",serif'
      ;[...txt].forEach((s, i) => c.fillText(s, W / 2, (H * (i + 0.62)) / (txt.length + 0.22)))
    } else {
      c.font = '600 77px "Songti SC",serif'
      c.fillText(txt, W / 2, H * 0.52, W * 0.92)
    }
  })
  return mesh(
    p,
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: t, side: T.DoubleSide }),
    x,
    y,
    z,
  )
}
export const redPaper = glow('#e87c44'),
  honey = glow('#ffbd65')
export function lamp(p: Parent, x: number, y: number, z: number, size: number, red = false) {
  const m = red ? redPaper : honey
  ball(p, x, y, z, size * 0.7, size * 0.85, size * 0.7, m, 10)
  for (const h of [-0.75, 0.75])
    cyl(p, x, y + h * size, z, size * 0.42, size * 0.42, size * 0.12, M.bronze, 10)
  for (const a of [-0.34, 0.34]) {
    const r = size * 0.7 * Math.sqrt(1 - (a / 0.85) ** 2)
    const b = ring(p, x, y + a * size, z, r, size * 0.015, red ? M.tassel : M.oldgold, 12)
    b.rotation.x = Math.PI / 2
  }
  cyl(p, x, y - size * 1.02, z, 0.026 * size, 0.05 * size, 0.42 * size, M.tassel, 5)
}
