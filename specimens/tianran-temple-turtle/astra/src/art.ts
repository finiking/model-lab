import * as T from 'three'
export { T }
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  PI = Math.PI,
  TAU = 2 * PI,
  { sin, cos, sqrt, abs } = Math
let seed = 4261
export function rnd(a = 0, b = 1) {
  seed = (seed * 16807) % 2147483647
  return a + ((b - a) * seed) / 2147483647
}
export const clamp = (a: number) => Math.min(1, Math.max(0, a)),
  smooth = (a: number, b: number, x: number) => {
    let t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)
  }
export type Obj = T.Object3D
export type Mat = T.Material
export function group(parent: Obj, x = 0, y = 0, z = 0) {
  let g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
export const std = (
  color: T.ColorRepresentation,
  r = 0.78,
  m = 0,
  params: T.MeshStandardMaterialParameters = {},
) => new T.MeshStandardMaterial({ color, roughness: r, metalness: m, ...params })
export const basic = (color: T.ColorRepresentation) => new T.MeshBasicMaterial({ color })
export function mesh(g: Obj, geo: T.BufferGeometry, m: Mat, x = 0, y = 0, z = 0) {
  let o = new T.Mesh(geo, m)
  o.position.set(x, y, z)
  g.add(o)
  o.castShadow = o.receiveShadow = true
  return o
}
const cube = new T.BoxGeometry(),
  unit = new T.SphereGeometry(1, 16, 12),
  low = new T.SphereGeometry(1, 9, 6)
export function box(g: Obj, m: Mat, x: number, y: number, z: number, w: number, h: number, d: number) {
  let o = mesh(g, cube, m, x, y, z)
  o.scale.set(w, h, d)
  return o
}
export function egg(
  g: Obj,
  m: Mat,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  l = false,
) {
  let o = mesh(g, l ? low : unit, m, x, y, z)
  o.scale.set(w, h, d)
  return o
}
export function cyl(
  g: Obj,
  m: Mat,
  x: number,
  y: number,
  z: number,
  top: number,
  r: number,
  h: number,
  n = 12,
) {
  return mesh(g, new T.CylinderGeometry(top, r, h, n), m, x, y, z)
}
export function stick(g: Obj, m: Mat, a: T.Vector3, b: T.Vector3, r: number, s = r, n = 8) {
  let o = cyl(g, m, 0, 0, 0, s, r, b.distanceTo(a), n)
  o.position.lerpVectors(a, b, 0.5)
  o.quaternion.setFromUnitVectors(V(0, 1), b.clone().sub(a).normalize())
  return o
}
export function tube(g: Obj, m: Mat, p: T.Vector3[], r: number, n = 16, k = 7) {
  return mesh(g, new T.TubeGeometry(new T.CatmullRomCurve3(p), n, r, k), m)
}
export function lathe(g: Obj, m: Mat, x: number, y: number, z: number, rv: number[][], n = 24) {
  return mesh(
    g,
    new T.LatheGeometry(
      rv.map(([r, y]) => new T.Vector2(r, y)),
      n,
    ),
    m,
    x,
    y,
    z,
  )
}
export function tor(g: Obj, m: Mat, x: number, y: number, z: number, r: number, t: number, n = 24) {
  let o = mesh(g, new T.TorusGeometry(r, t, 6, n), m, x, y, z)
  o.rotation.x = PI / 2
  return o
}
export function surface(w: number, h: number, fn: (u: number, v: number) => T.Vector3, flip = false) {
  let p: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  for (let j = 0; j <= h; j++)
    for (let i = 0; i <= w; i++) {
      const u = i / w,
        v = j / h
      p.push(...fn(u, v).toArray())
      uv.push(u, v)
      if (i < w && j < h) {
        let a = i + (w + 1) * j,
          b = a + 1,
          c = a + w + 1,
          d = c + 1
        idx.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, c, b, d]))
      }
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}
// Static batching keeps hand-built ornament and foliage out of the animation loop.
export function bake(g: Obj) {
  g.updateWorldMatrix(true, true)
  const inv = g.matrixWorld.clone().invert(),
    sets = new Map<Mat, T.Mesh[]>()
  g.traverse((o) => {
    if (o instanceof T.Mesh) {
      if (!sets.has(o.material)) sets.set(o.material, [])
      sets.get(o.material)!.push(o)
    }
  })
  g.clear()
  for (let [m, items] of sets) {
    let nv = 0,
      ni = 0
    for (let { geometry: a } of items) {
      nv += a.attributes.position.count
      ni += a.index?.count ?? a.attributes.position.count
    }
    let p = new Float32Array(nv * 3),
      n = new Float32Array(nv * 3),
      uv = new Float32Array(nv * 2),
      c = new Float32Array(nv * 3),
      idx = new Uint32Array(ni),
      ii = 0,
      vi = 0,
      pt = V()
    for (let o of items) {
      let a = o.geometry,
        at = a.attributes,
        mat = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld),
        norm = new T.Matrix3().getNormalMatrix(mat)
      for (let j = 0; j < (a.index?.count ?? at.position.count); j++)
        idx[ii++] = vi + (a.index ? a.index.getX(j) : j)
      for (let j = 0; j < at.position.count; j++, vi++) {
        pt.fromBufferAttribute(at.position, j)
          .applyMatrix4(mat)
          .toArray(p, 3 * vi)
        pt.fromBufferAttribute(at.normal, j)
          .applyNormalMatrix(norm)
          .toArray(n, 3 * vi)
        if (at.uv) {
          uv[vi * 2] = at.uv.getX(j)
          uv[vi * 2 + 1] = at.uv.getY(j)
        }
        if (at.color) pt.fromBufferAttribute(at.color, j).toArray(c, 3 * vi)
        else c.fill(1, vi * 3, vi * 3 + 3)
      }
    }
    let a = new T.BufferGeometry()
    a.setAttribute('position', new T.BufferAttribute(p, 3))
    a.setAttribute('normal', new T.BufferAttribute(n, 3))
    a.setAttribute('uv', new T.BufferAttribute(uv, 2))
    if ((m as any).vertexColors) a.setAttribute('color', new T.BufferAttribute(c, 3))
    a.setIndex(new T.BufferAttribute(idx, 1))
    mesh(g, a, m)
  }
  return g
}
export function paint(w: number, h: number, fn: (c: CanvasRenderingContext2D) => void, color = true) {
  let a = document.createElement('canvas')
  a.width = w
  a.height = h
  fn(a.getContext('2d')!)
  let t = new T.CanvasTexture(a)
  if (color) t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}
function textures(kind: string) {
  let n = 256,
    H = new Float32Array(n * n),
    wood = kind === 'wood',
    scale = kind === 'scale'
  for (let f = 4; f <= 256; f *= 2) {
    const data = Float32Array.from({ length: f * f }, () => rnd(-1, 1)),
      at = (x: number, y: number) => data[(x % f) + (y % f) * f]
    for (let i = 0; i < H.length; i++) {
      let x = ((i % n) * f) / n,
        y = (Math.floor(i / n) * (wood ? Math.max(f / 8, 1) : f)) / n,
        a = Math.floor(x),
        b = Math.floor(y),
        u = smooth(0, 1, x - a),
        v = smooth(0, 1, y - b)
      H[i] +=
        ((1 - v) * ((1 - u) * at(a, b) + u * at(a + 1, b)) +
          v * ((1 - u) * at(a, b + 1) + u * at(a + 1, b + 1))) *
        Math.pow(4 / f, 0.38)
    }
  }
  for (let i = 0; i < H.length; i++) {
    let x = i % n,
      y = (i / n) | 0
    if (wood) H[i] += 0.24 * sin(x * 0.81 + H[i] * 5)
    if (scale) H[i] = H[i] * 0.4 + 0.56 * sin(x * 0.19635 + sin(y * 0.19635) * 1.5) * sin(y * 0.19635)
  }
  const map = (k: number) =>
    paint(
      n,
      n,
      (c) => {
        const img = c.createImageData(n, n)
        for (let i = 0; i < H.length; i++) {
          let v = H[i],
            b = 212 + v * (wood ? 31 : 24)
          if (k === 1)
            img.data.set(
              [128 + (v - H[(i + 1) % H.length]) * 82, 128 + (H[(i + n) % H.length] - v) * 82, 248, 255],
              i * 4,
            )
          else {
            if (k === 2) b = 194 - v * 32
            if (k === 3) b = Math.max(0, v * 150)
            img.data.set([b, b, b, 255], 4 * i)
          }
        }
        c.putImageData(img, 0, 0)
      },
      k === 0 || k === 3,
    )
  return { map: map(0), normalMap: map(1), roughnessMap: map(2), emissiveMap: map(3) }
}
export const stone = textures('stone'),
  wood = textures('wood'),
  scales = textures('scale')
export const granite = std(0x8e9486, 0.95, 0, stone),
  ivory = std(0xeee5ce, 0.91, 0, stone),
  trim = std(0xbbb6aa, 0.88, 0, stone),
  moss = std(0x64812c, 1, 0, stone),
  bark = std(0x604331, 0.96, 0, wood),
  red = std(0xbe3921, 0.65, 0, wood),
  timber = std(0x602517, 0.85, 0, wood),
  gold = std(0xffbf52, 0.34, 0.47),
  brass = std(0xc68031, 0.46, 0.48),
  coal = std(0x253339, 0.7, 0.08, stone),
  tile = std(0x456065, 0.66, 0.13, stone),
  jade = std(0x2b6362, 0.65, 0.16),
  lamp = std(0xffb74b, 0.55, 0, { emissive: 0xff881f }),
  silk = std(0xf44316, 0.79, 0, { emissive: 0xe63308 })
export function sign(g: Obj, title: string, w: number, h: number, x: number, y: number, z: number) {
  const map = paint(1024, 320, (c) => {
    c.fillStyle = '#181e1c'
    c.fillRect(0, 0, 1024, 320)
    c.strokeStyle = c.fillStyle = '#ffdc86'
    c.lineWidth = 6
    for (let d of [10, 28]) c.strokeRect(d, d, 1024 - 2 * d, 320 - 2 * d)
    c.font = '900 218px "Kaiti SC","Songti SC",serif'
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    Array.from(title).forEach((ch, i) => c.fillText(ch, 512 + (i - (title.length - 1) / 2) * 222, 172))
  })
  const m = std(0xffefcd, 0.65, 0, { map, emissive: 0xffe297, emissiveMap: map, emissiveIntensity: 0.64 })
  box(g, brass, x, y, z, w + 0.1, h + 0.1, 0.16)
  mesh(g, new T.PlaneGeometry(w, h), m, x, y, z + 0.083)
}
