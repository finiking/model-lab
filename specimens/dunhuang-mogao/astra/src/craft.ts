import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export type V = [number, number, number]
export const pi = Math.PI,
  TAU = pi * 2
export function seeded(s: number) {
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}
export const rng = seeded(960695)
export const v = (a: V) => new T.Vector3(...a)
export const mat = (color: T.ColorRepresentation, roughness = 0.82, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })
export const palette = {
  red: mat('#99442e'),
  darkRed: mat('#6b3026'),
  wood: mat('#6c4831'),
  end: mat('#ad7748'),
  cedar: mat('#9a6743'),
  cream: mat('#e1be87'),
  cyan: mat('#3c6564'),
  tile: mat('#354d50', 0.65, 0.06),
  rib: mat('#576e6d', 0.64, 0.08),
  gold: mat('#bd924e', 0.48, 0.48),
  gilt: mat('#d7b776', 0.43, 0.5),
  dark: mat('#282b28'),
  blue: mat('#38585f'),
  green: mat('#698872'),
  stone: mat('#b79161'),
  sand: mat('#cba470'),
  light: mat('#c8904f'),
}
export function glow(col: string, strength: number) {
  const m = mat(col)
  m.emissive.set(col)
  m.emissiveIntensity = strength
  return m
}
export const box = new T.BoxGeometry(),
  ball = new T.SphereGeometry(1, 20, 15),
  pebble = new T.IcosahedronGeometry(1, 0),
  cyl = new T.CylinderGeometry(1, 1, 1, 10),
  tube = new T.CylinderGeometry(1, 1, 1, 7)
const up = new T.Vector3(0, 1, 0)
const identity = new T.Quaternion()
type Entry = { g: T.BufferGeometry; m: T.Material; trans: T.Matrix4[]; colors: T.Color[] }
export class Craft {
  root = new T.Group()
  entries = new Map<string, Entry>()
  constructor(name: string) {
    this.root.name = name
  }
  add(
    g: T.BufferGeometry,
    m: T.Material,
    p: V = [0, 0, 0],
    s: V = [1, 1, 1],
    r?: V | T.Quaternion,
    color?: T.ColorRepresentation,
  ) {
    const key = g.uuid + m.uuid
    let e = this.entries.get(key)
    if (!e) {
      e = { g, m, trans: [], colors: [] }
      this.entries.set(key, e)
    }
    const q =
      r instanceof T.Quaternion
        ? r
        : r
          ? new T.Quaternion().setFromEuler(new T.Euler(...r))
          : identity
    e.trans.push(new T.Matrix4().compose(v(p), q, v(s)))
    if (color !== undefined) e.colors.push(new T.Color(color))
  }
  block(m: T.Material, p: V, s: V, r?: V) {
    this.add(box, m, p, s, r)
  }
  ell(m: T.Material, p: V, s: V, r?: V) {
    this.add(ball, m, p, s, r)
  }
  rod(m: T.Material, a: V, b: V, r: number, g = tube, color?: T.ColorRepresentation) {
    const d = v(b).sub(v(a)),
      l = d.length()
    if (l < 0.001) return
    this.add(
      g,
      m,
      v(a).lerp(v(b), 0.5).toArray() as V,
      [r, l, r],
      new T.Quaternion().setFromUnitVectors(up, d.normalize()),
      color,
    )
  }
  path(m: T.Material, pts: V[], rad: number, segs = 32, sides = 6) {
    const c = new T.CatmullRomCurve3(pts.map(v))
    this.add(new T.TubeGeometry(c, segs, rad, sides, false), m)
  }
  custom(g: T.BufferGeometry, m: T.Material) {
    this.add(g, m)
  }
  flush() {
    const solitary = new Map<T.Material, T.BufferGeometry[]>()
    for (const { g, m, trans, colors } of this.entries.values()) {
      if (trans.length > 1) {
        const mesh = new T.InstancedMesh(g, m, trans.length)
        trans.forEach((x, i) => {
          mesh.setMatrixAt(i, x)
          if (colors[i]) mesh.setColorAt(i, colors[i])
        })
        mesh.castShadow = !m.transparent
        mesh.receiveShadow = !m.transparent
        mesh.computeBoundingSphere()
        this.root.add(mesh)
      } else {
        const geom = g.clone().applyMatrix4(trans[0])
        const ar = solitary.get(m) || []
        ar.push(geom.index ? geom.toNonIndexed() : geom)
        solitary.set(m, ar)
      }
    }
    for (const [m, geoms] of solitary) {
      const geo = geoms.length === 1 ? geoms[0] : mergeGeometries(geoms)
      if (!geo) continue
      const mesh = new T.Mesh(geo, m)
      mesh.castShadow = !m.transparent
      mesh.receiveShadow = !m.transparent
      this.root.add(mesh)
    }
    this.entries.clear()
    return this.root
  }
}
export function grid(nx: number, ny: number, fn: (u: number, v: number) => V, reverse = false) {
  const p: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      p.push(...fn(i / nx, j / ny))
      uv.push(i / nx, j / ny)
    }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i,
        b = a + 1,
        c = a + nx + 1,
        d = c + 1
      idx.push(...(reverse ? [a, c, b, b, c, d] : [a, b, c, b, d, c]))
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
export function lathe(points: number[][], n = 48) {
  return new T.LatheGeometry(
    points.map((p) => new T.Vector2(p[0], p[1])),
    n,
  )
}
export function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
export function tex(c: HTMLCanvasElement) {
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}
export function painted(c: HTMLCanvasElement, light = 0.06) {
  const t = tex(c)
  return new T.MeshStandardMaterial({
    map: t,
    side: T.DoubleSide,
    roughness: 0.9,
    emissiveMap: t,
    emissive: 0xffffff,
    emissiveIntensity: light,
  })
}
export function panel(c: Craft, m: T.Material, p: V, w: number, h: number, r: V = [0, 0, 0]) {
  c.add(new T.PlaneGeometry(w, h), m, p, [1, 1, 1], r)
}
export function stoneStep(
  c: Craft,
  x: number,
  y: number,
  z: number,
  w: number,
  n: number,
  h = 0.34,
  d = 0.55,
) {
  for (let i = 0; i < n; i++)
    c.block(palette.stone, [x, y + ((i + 1) * h) / 2, z - i * d], [w, (i + 1) * h, d + 0.03])
}
export function rail(c: Craft, a: V, b: V, h = 1.12, spacing = 1.6) {
  const va = v(a),
    vb = v(b)
  const n = Math.max(1, Math.round(va.distanceTo(vb) / spacing))
  for (let i = 0; i <= n; i++) {
    const p = va.clone().lerp(vb, i / n)
    c.block(palette.red, [p.x, p.y + h * 0.51, p.z], [0.16, h, 0.16])
    c.block(palette.end, [p.x, p.y + h + 0.08, p.z], [0.21, 0.13, 0.21])
  }
  for (const k of [0.38, 0.93])
    c.rod(
      k > 0.5 ? palette.cedar : palette.darkRed,
      [a[0], a[1] + h * k, a[2]],
      [b[0], b[1] + h * k, b[2]],
      k > 0.5 ? 0.085 : 0.06,
    )
}
export function walkway(c: Craft, a: V, b: V, width = 1.6, railing = true) {
  const d = v(b).sub(v(a)),
    n = Math.max(1, Math.ceil(Math.hypot(d.x, d.z) / 0.38)),
    side = new T.Vector3(-d.z, 0, d.x).normalize(),
    angle = -Math.atan2(d.z, d.x)
  for (let i = 0; i < n; i++) {
    const p = v(a).lerp(v(b), (i + 0.5) / n)
    c.block(
      i % 4 === 1 ? palette.cedar : palette.wood,
      [p.x, p.y - 0.1, p.z],
      [Math.hypot(d.x, d.z) / n - 0.012, 0.18, width],
      [0, angle, 0],
    )
  }
  for (const k of [-0.43, 0.43]) {
    const p = v(a).addScaledVector(side, width * k),
      q = v(b).addScaledVector(side, width * k)
    p.y -= 0.28
    q.y -= 0.28
    c.rod(palette.wood, p.toArray() as V, q.toArray() as V, 0.15)
    if (railing) {
      p.y += 0.28
      q.y += 0.28
      rail(c, p.toArray() as V, q.toArray() as V)
    }
  }
}
