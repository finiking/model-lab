import * as T from 'three'
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  C = (c: T.ColorRepresentation) => new T.Color(c)
export const { sin, cos, PI, abs, max, min, sqrt, pow, exp } = Math,
  tau = PI * 2
export function rng(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const rand = rng(337),
  mix = (a: number, b: number, t: number) => a + (b - a) * t,
  sat = (x: number) => Math.min(1, max(x, 0))
export function smooth(a: number, b: number, x: number) {
  let t = sat((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const table = Array.from({ length: 65536 }, rng(98765)),
  at = (i: number, j: number) => table[(i & 255) + ((j & 255) << 8)]
export function noise(x: number, z: number) {
  let i = Math.floor(x),
    j = Math.floor(z),
    u = smooth(0, 1, x - i),
    v = smooth(0, 1, z - j)
  return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v)
}
export function fbm(x: number, y: number) {
  return (
    noise(x, y) * 0.5 +
    noise(x * 2.21, y * 2.21) * 0.26 +
    noise(x * 4.52, y * 4.52) * 0.15 +
    noise(x * 10, y * 10) * 0.09
  )
}
export function canvas(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  let t = new T.CanvasTexture(c)
  if (srgb) t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
function surface(kind: string) {
  let n = 256,
    H = new Float32Array(n * n),
    r = rng(128)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let a = x / n,
        b = y / n,
        grain = kind === 'wood',
        stone = kind === 'stone'
      let t = fbm(a * (grain ? 27 : 6), b * (grain ? 2 : 6))
      let d = grain ? sin(x * 0.95 + t * 16) : sin(t * 40 + x * 0.04)
      H[x + n * y] = sat(t * 0.82 + r() * 0.16 + d * (stone ? 0.056 : 0.09))
    }
  function paint(i: number) {
    let t = canvas(
      n,
      n,
      (g) => {
        let im = g.createImageData(n, n),
          D = im.data
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++) {
            let f = (s: number, k: number) => H[((x + s) & 255) + ((y + k) & 255) * n],
              j = x + y * n,
              v = f(0, 0),
              col =
                i === 0
                  ? [192 + v * 72, 186 + v * 78, 177 + v * 85]
                  : i === 1
                    ? [128 + (f(-1, 0) - f(1, 0)) * 180, 128 + (f(0, 1) - f(0, -1)) * 180, 247]
                    : i === 2
                      ? [174, 160 + v * 88, 155]
                      : [228 + v * 26, 214 + v * 36, 202 + v * 51]
            D[4 * j] = col[0]
            D[4 * j + 1] = col[1]
            D[4 * j + 2] = col[2]
            D[4 * j + 3] = 255
          }
        g.putImageData(im, 0, 0)
      },
      i === 0 || i === 3,
    )
    t.wrapS = t.wrapT = T.RepeatWrapping
    return t
  }
  return { map: paint(0), normalMap: paint(1), roughnessMap: paint(2), emissiveMap: paint(3) }
}
export function material(color: T.ColorRepresentation, params: T.MeshStandardMaterialParameters = {}) {
  return new T.MeshStandardMaterial({ color, ...params })
}
export const stone = material(0xffffff, {
    ...surface('stone'),
    roughness: 1,
    normalScale: new T.Vector2(0.72, 0.72),
  }),
  wood = material(0xffffff, {
    ...surface('wood'),
    roughness: 0.74,
    normalScale: new T.Vector2(0.36, 0.36),
  }),
  plain = material(0xffffff),
  gold = material(0xffc654, {
    roughness: 0.29,
    metalness: 0.46,
    emissive: 0xee891e,
    emissiveIntensity: 0.15,
  }),
  light = material(0xffbb56, { ...surface('silk'), emissive: 0xff8225, emissiveIntensity: 2.7 })
export const cube = new T.BoxGeometry(),
  cyl = new T.CylinderGeometry(1, 1, 1, 12),
  sphere = new T.SphereGeometry(1, 16, 12),
  pebble = new T.DodecahedronGeometry(1, 0),
  cone = new T.CylinderGeometry(0.04, 1, 1, 9)
export type Col = T.ColorRepresentation
export const axis = V(0, 1, 0)
export function make(parent: T.Object3D, g: T.BufferGeometry, m: T.Material, shadow = true) {
  const o = new T.Mesh(g, m)
  o.castShadow = o.receiveShadow = shadow
  parent.add(o)
  return o
}
export class Batch {
  map = new Map<string, { g: T.BufferGeometry; m: T.Material; a: T.Matrix4[]; c: T.Color[] }>()
  constructor(public parent: T.Object3D) {}
  add(g: T.BufferGeometry, m: T.Material, c: Col, p: T.Vector3, s: T.Vector3, q = new T.Quaternion()) {
    let id = g.uuid + m.uuid,
      b = this.map.get(id)
    if (!b) {
      b = { g, m, a: [], c: [] }
      this.map.set(id, b)
    }
    b.a.push(new T.Matrix4().compose(p, q, s))
    b.c.push(C(c))
  }
  box(
    m: T.Material,
    c: Col,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rot = 0,
    tilt = 0,
  ) {
    this.add(
      cube,
      m,
      c,
      V(x, y, z),
      V(w, h, d),
      new T.Quaternion().setFromEuler(new T.Euler(0, rot, tilt, 'YXZ')),
    )
  }
  ball(m: T.Material, c: Col, x: number, y: number, z: number, w: number, h = w, d = w, r = 0, t = 0) {
    this.add(sphere, m, c, V(x, y, z), V(w, h, d), new T.Quaternion().setFromEuler(new T.Euler(r, 0, t)))
  }
  rod(m: T.Material, c: Col, a: T.Vector3, b: T.Vector3, r: number, d = r, g: T.BufferGeometry = cyl) {
    let v = b.clone().sub(a)
    this.add(
      g,
      m,
      c,
      a.clone().lerp(b, 0.5),
      V(r, v.length(), d),
      new T.Quaternion().setFromUnitVectors(axis, v.normalize()),
    )
  }
  post(m: T.Material, c: Col, x: number, y: number, z: number, h: number, r: number, g = cyl) {
    this.add(g, m, c, V(x, y, z), V(r, h, r))
  }
  flush(shadow = true) {
    for (const { g, m, a, c } of this.map.values()) {
      let mesh = new T.InstancedMesh(g, m, a.length)
      a.forEach((mat, i) => {
        mesh.setMatrixAt(i, mat)
        mesh.setColorAt(i, c[i])
      })
      mesh.receiveShadow = mesh.castShadow = shadow
      this.parent.add(mesh)
    }
    this.map.clear()
  }
}
export type Pt = [number, number, number]
export function ribbon(curve: T.Curve<T.Vector3>, radius: (s: number) => number, n = 24, k = 8, flat = 1) {
  let f = curve.computeFrenetFrames(n, false),
    v = [],
    uv = [],
    idx = []
  for (let i = 0; i <= n; i++) {
    let p = curve.getPointAt(i / n),
      r = radius(i / n)
    for (let j = 0; j <= k; j++) {
      let t = (tau * j) / k,
        A = p
          .clone()
          .addScaledVector(f.normals[i], r * cos(t))
          .addScaledVector(f.binormals[i], r * sin(t) * flat)
      v.push(...A.toArray())
      uv.push(j / k, i / n)
      if (i * j) {
        let a = i * (k + 1) + j,
          b = a - k - 1
        idx.push(b - 1, b, a, a, b - 1 + k + 1, b - 1)
      }
    }
  }
  return geo(v, idx, uv)
}
export function stroke(
  o: T.Object3D,
  m: T.Material,
  pts: Pt[],
  r: number,
  end = 0.02,
  n = 20,
  k = 8,
  flat = 1,
) {
  let path = new T.CatmullRomCurve3(pts.map((p) => V(...p)))
  return make(
    o,
    ribbon(path, (t) => r * mix(1, end, pow(t, 1.32)), n, k, flat),
    m,
  )
}
export function geo(v: number[], idx: number[], uv: number[] = [], colors: number[] = []) {
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  if (uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  if (colors.length) g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
export function group(o: T.Object3D, x = 0, y = 0, z = 0, rot = 0) {
  let a = new T.Group()
  a.position.set(x, y, z)
  a.rotation.y = rot
  o.add(a)
  return a
}
const glowMap = canvas(128, 128, (g) => {
  let p = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (let [i, a] of [
    [0, 1],
    [0.14, 0.65],
    [0.38, 0.22],
    [0.72, 0.05],
    [1, 0],
  ])
    p.addColorStop(i, 'rgba(255,255,255,' + a + ')')
  g.fillStyle = p
  g.fillRect(0, 0, 128, 128)
})
export function glow(o: T.Object3D, x: number, y: number, z: number, s: number, c: Col, opacity = 0.5) {
  let sp = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap,
      color: c,
      opacity,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  sp.position.set(x, y, z)
  sp.scale.setScalar(s)
  o.add(sp)
  return sp
}
export const glslNoise = `
float hash(vec2 p){ vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
float fbm(vec2 p){mat2 m=mat2(1.66,1.2,-1.2,1.66);return .54*noise(p)+.26*noise(m*p)+.13*noise(m*m*p)+.07*noise(m*m*m*p);}
`
export const time = { value: 0 },
  mood = { value: 0 },
  surge = { value: 0 }
