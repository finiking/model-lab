import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export { T }
export type G = T.Object3D
export type P = [number, number, number]
export type Mat = T.Material
export const v = (p: P) => new T.Vector3(...p)
let seed = 218175
export function rand(a = 0, b = 1) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return a + ((b - a) * seed) / 4294967296
}
export const pick = <A>(a: A[]) => a[Math.floor(rand(0, a.length))]
export function group(parent?: G, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent?.add(g)
  return g
}
export function moveable<TT extends G>(o: TT) {
  o.userData.mobile = true
  return o
}
export function paint(color: string, roughness = 0.8, metalness = 0) {
  return new T.MeshStandardMaterial({ color, roughness, metalness })
}
export function lit(color: string, power = 0.25) {
  return new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: power, roughness: 0.6 })
}
export function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
function surface(base: string, type: 'plaster' | 'stone' | 'grain' | 'concrete') {
  const t = canvasTex(256, 256, (c) => {
    c.fillStyle = base
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 4800; i++) {
      c.fillStyle = rand() > 0.5 ? 'rgba(35,35,27,.075)' : 'rgba(250,243,221,.11)'
      c.fillRect(rand(0, 256), rand(0, 256), type === 'grain' ? rand(3, 40) : rand(0.5, 3), rand(0.4, 1.8))
    }
    if (type === 'plaster') {
      const shade = c.createLinearGradient(0, 0, 0, 72)
      shade.addColorStop(0, 'rgba(79,81,69,.26)')
      shade.addColorStop(1, 'rgba(79,81,69,0)')
      c.fillStyle = shade
      c.fillRect(0, 0, 256, 74)
      const grad = c.createLinearGradient(0, 135, 0, 256)
      grad.addColorStop(0, 'rgba(69,72,57,0)')
      grad.addColorStop(1, 'rgba(69,72,57,.18)')
      c.fillStyle = grad
      c.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 135; i++) {
        c.fillStyle = 'rgba(92,91,74,.035)'
        c.fillRect(rand(0, 256), rand(182, 250), rand(2, 9), rand(8, 40))
      }
    }
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  const m = paint('#ffffff')
  m.map = t
  return m
}
export const m = {
  plaster: surface('#e4dfce', 'plaster'),
  white: surface('#f1e9d5', 'plaster'),
  charcoal: paint('#343c3b'),
  tile: paint('#424b49', 0.66),
  tile2: paint('#58605a', 0.58),
  snow: paint('#e9e9d9'),
  wood: surface('#563b29', 'grain'),
  darkwood: surface('#342e24', 'grain'),
  lightwood: surface('#a17a4f', 'grain'),
  bamboo: paint('#ab8851'),
  gold: paint('#b89b5a', 0.41, 0.43),
  stone: surface('#a3a496', 'stone'),
  stone2: surface('#89938a', 'stone'),
  darkstone: surface('#686f63', 'stone'),
  concrete: surface('#b9bbae', 'concrete'),
  metal: paint('#596264', 0.48, 0.35),
  steel: paint('#929e9c', 0.45, 0.4),
  honey: lit('#ecb76b', 0.28),
  cream: lit('#f7d59b', 0.34),
  lamp: lit('#ffcd7a', 0.6),
  ebony: surface('#302f29', 'grain'),
  brass: paint('#b79a64', 0.48, 0.38),
  ink: paint('#273c39'),
  jade: paint('#4c796a'),
  red: paint('#a64b37'),
  black: paint('#20292b'),
}
const cube = new T.BoxGeometry(),
  plane = new T.PlaneGeometry()
const cylCache = new Map<string, T.CylinderGeometry>()
export function mesh(parent: G, geo: T.BufferGeometry, mat: Mat, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, mat)
  o.position.set(x, y, z)
  o.castShadow = true
  o.receiveShadow = true
  parent.add(o)
  return o
}
export function box(p: G, x: number, y: number, z: number, w: number, h: number, d: number, mat: Mat) {
  const o = mesh(p, cube, mat, x, y, z)
  o.scale.set(w, h, d)
  return o
}
export function panel(p: G, x: number, y: number, z: number, w: number, h: number, mat: Mat) {
  const o = mesh(p, plane, mat, x, y, z)
  o.scale.set(w, h, 1)
  return o
}
export function cylinder(
  p: G,
  x: number,
  y: number,
  z: number,
  rt: number,
  rb: number,
  h: number,
  mat: Mat,
  n = 10,
) {
  const k = rt + '/' + rb + '/' + n
  if (!cylCache.has(k)) cylCache.set(k, new T.CylinderGeometry(rt, rb, 1, n))
  const o = mesh(p, cylCache.get(k)!, mat, x, y, z)
  o.scale.y = h
  return o
}
export function rod(p: G, a: P, b: P, r: number, mat: Mat, n = 7, r2 = r) {
  const dir = v(b).sub(v(a)),
    o = cylinder(p, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r2, r, dir.length(), mat, n)
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize())
  return o
}
export function beam(p: G, a: P, b: P, w: number, d: number, mat: Mat) {
  const dir = v(b).sub(v(a)),
    o = box(p, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, dir.length(), d, mat)
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize())
  return o
}
export function curved(p: G, points: P[], r: number, mat: Mat, n = 12) {
  return mesh(p, new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v)), n, r, 5, false), mat)
}
export function geo(pos: number[], idx: number[], uv?: number[]) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv || new Array((pos.length / 3) * 2).fill(0), 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
export function solid(p: G, points: number[][], depth: number, mat: Mat) {
  const s = new T.Shape()
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
  s.closePath()
  return mesh(p, new T.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 12 }), mat)
}
export function label(
  p: G,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  txt: string,
  bg: string,
  fg: string,
  serif = false,
) {
  const texture = canvasTex(768, Math.max(100, Math.round((768 * h) / w)), (c) => {
    const H = c.canvas.height
    c.fillStyle = bg
    c.fillRect(0, 0, 768, H)
    c.strokeStyle = fg
    c.globalAlpha = 0.55
    c.lineWidth = Math.max(2, H * 0.015)
    c.strokeRect(8, 6, 752, H - 12)
    c.globalAlpha = 1
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    let size = H * 0.68
    const font = serif ? '"Songti SC",serif' : '"PingFang SC",sans-serif'
    c.font = '600 ' + size + 'px ' + font
    size *= Math.min(1, 710 / c.measureText(txt).width)
    c.font = '600 ' + size + 'px ' + font
    c.fillStyle = fg
    c.fillText(txt, 384, H * 0.52)
  })
  return panel(
    p,
    x,
    y,
    z,
    w,
    h,
    new T.MeshStandardMaterial({
      map: texture,
      roughness: 0.8,
      emissive: '#473a27',
      emissiveIntensity: 0.12,
    }),
  )
}
// Combine static parts in local space, preserving independently animated assemblies.
export function pack(root: G) {
  root.updateWorldMatrix(true, true)
  const inv = root.matrixWorld.clone().invert()
  const mats = new Map<Mat, T.Mesh[]>(),
    instances = new Map<T.BufferGeometry, Map<Mat, T.InstancedMesh[]>>()
  function collect(im: T.InstancedMesh) {
    if (im.instanceColor || Array.isArray(im.material)) return
    let materials = instances.get(im.geometry)
    if (!materials) {
      materials = new Map()
      instances.set(im.geometry, materials)
    }
    const arr = materials.get(im.material) || []
    arr.push(im)
    materials.set(im.material, arr)
  }
  function visit(o: G) {
    if (o.userData.mobile) return
    if (o instanceof T.InstancedMesh) {
      collect(o)
      return
    }
    if (o instanceof T.Mesh && !Array.isArray(o.material)) {
      const a = mats.get(o.material) || []
      a.push(o)
      mats.set(o.material, a)
    } else for (const c of [...o.children]) visit(c)
  }
  for (const o of [...root.children]) visit(o)
  for (const [geometry, materials] of instances)
    for (const [mat, items] of materials) {
      if (items.length < 2) continue
      const im = new T.InstancedMesh(
        geometry,
        mat,
        items.reduce((n, o) => n + o.count, 0),
      )
      const mx = new T.Matrix4()
      let i = 0
      for (const item of items) {
        const local = inv.clone().multiply(item.matrixWorld)
        for (let j = 0; j < item.count; j++) {
          item.getMatrixAt(j, mx)
          im.setMatrixAt(i++, mx.premultiply(local))
        }
        item.removeFromParent()
        item.dispose()
      }
      im.castShadow = true
      im.receiveShadow = true
      im.computeBoundingSphere()
      root.add(im)
    }
  for (const [mat, items] of mats) {
    const byGeo = new Map<T.BufferGeometry, T.Mesh[]>()
    for (const o of items) {
      const a = byGeo.get(o.geometry) || []
      a.push(o)
      byGeo.set(o.geometry, a)
    }
    const merge: T.BufferGeometry[] = []
    for (const [g, parts] of byGeo) {
      if (parts.length >= 12) {
        const im = new T.InstancedMesh(g, mat, parts.length)
        parts.forEach((o, i) => im.setMatrixAt(i, inv.clone().multiply(o.matrixWorld)))
        im.castShadow = true
        im.receiveShadow = true
        im.computeBoundingSphere()
        root.add(im)
      } else
        for (const o of parts) {
          const n = g.index ? g.toNonIndexed() : g.clone()
          n.applyMatrix4(inv.clone().multiply(o.matrixWorld))
          for (const k of Object.keys(n.attributes))
            if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k)
          merge.push(n)
        }
    }
    if (merge.length) {
      const dest = mergeGeometries(merge)
      if (dest) {
        const o = mesh(root, dest, mat)
        o.castShadow = true
      }
      merge.forEach((g) => g.dispose())
    }
    for (const o of items) o.removeFromParent()
  }
}
export function lantern(p: G, x: number, y: number, z: number, s = 0.32) {
  const g = group(p, x, y, z)
  g.scale.setScalar(s)
  rod(g, [0, 0.85, 0], [0, 1.55, 0], 0.035, m.darkwood)
  cylinder(g, 0, 0, 0, 0.62, 0.62, 1.02, m.lamp, 14)
  cylinder(g, 0, 0.6, 0, 0.39, 0.62, 0.18, m.honey, 14)
  cylinder(g, 0, -0.6, 0, 0.62, 0.39, 0.18, m.honey, 14)
  for (const t of [-0.73, 0.73]) cylinder(g, 0, t, 0, 0.4, 0.4, 0.09, m.darkwood)
  for (let k = 0; k < 10; k++) {
    const a = (k * Math.PI) / 5
    rod(
      g,
      [0.624 * Math.cos(a), -0.54, 0.624 * Math.sin(a)],
      [0.624 * Math.cos(a), 0.54, 0.624 * Math.sin(a)],
      0.017,
      m.bamboo,
      4,
    )
  }
  rod(g, [0, -0.73, 0], [0, -1.14, 0], 0.045, m.red, 5)
}
