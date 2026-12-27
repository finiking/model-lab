import * as T from 'three'
export const scene = new T.Scene(),
  V = T.Vector3,
  PI = Math.PI,
  TAU = 2 * PI
export const { sin, cos, abs, sqrt, max, min } = Math
export const clamp = (v: number) => Math.min(1, Math.max(0, v))
export const ease = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const shared = {
  time: { value: 0 },
  mood: { value: 0 },
  power: { value: 0 },
  spin: { value: 0 },
  mist: { value: new T.Color() },
  sun: { value: new T.Vector3(-0.56, 0.21, -1).normalize() },
}
let seed = 50231
export function rnd(a = 0, b = 1) {
  seed = (1664525 * seed + 1013904223) >>> 0
  return a + ((b - a) * seed) / 4294967296
}
export function sample<A>(arr: A[]) {
  return arr[Math.floor(rnd() * arr.length)]
}
export function geometry(pos: number[], ix: number[], uv?: number[], colors?: number[]) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  if (colors) g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(ix)
  g.computeVertexNormals()
  return g
}
export function mesh(g: T.BufferGeometry, m: T.Material, parent: T.Object3D = scene) {
  const o = new T.Mesh(g, m)
  parent.add(o)
  return o
}
export function grid(w: number, h: number, f: (u: number, v: number) => T.Vector3) {
  const p: number[] = [],
    t: number[] = [],
    ix: number[] = []
  for (let j = 0; j <= h; j++)
    for (let i = 0; i <= w; i++) {
      const n = p.length / 3
      p.push(...f(i / w, j / h).toArray())
      t.push(i / w, j / h)
      if (i * j) ix.push(n - w - 2, n - w - 1, n, n - w - 2, n, n - 1)
    }
  return geometry(p, ix, t)
}
export function canvasTexture(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d')!)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  return map
}
export function noiseField(size: number) {
  const field = new Float32Array(size * size)
  for (let n = 2; n <= size; n *= 2) {
    const data = Float32Array.from({ length: n * n }, () => rnd(-1, 1)),
      at = (i: number, j: number) => data[(i % n) + n * (j % n)]
    for (let i = 0; i < size * size; i++) {
      const x = ((i % size) / size) * n,
        y = (Math.floor(i / size) / size) * n,
        a = x | 0,
        b = y | 0,
        u = ease(x - a),
        v = ease(y - b)
      field[i] +=
        mix(mix(at(a, b), at(a + 1, b), u), mix(at(a, b + 1), at(a + 1, b + 1), u), v) *
        0.52 *
        (2 / n) ** 0.52
    }
  }
  return field
}
function pbr(rock: boolean) {
  const n = 512,
    F = noiseField(n),
    at = (i: number) => F[(i + n * n) % (n * n)]
  const maps = ['map', 'normalMap', 'roughnessMap', 'emissiveMap'].map((name, k) => {
    const tex = canvasTexture(n, n, (c) => {
      const img = c.createImageData(n, n)
      for (let j = 0; j < n * n; j++) {
        const x = j % n,
          y = Math.floor(j / n),
          a = at(j),
          r = at(j * 4 + x),
          grain = rnd(-1, 1),
          ridge = sin(x * 0.34 + a * 11 + sin(y * 0.03) * 0.4)
        const v = rock
          ? 179 + 60 * a + 32 * r + 16 * grain + 15 * ridge
          : 217 + 12 * a + 21 * Math.exp(-abs(sin(14 * a + r)) * 10) + 6 * grain
        const normal = new V(
          (at(j - 1) - at(j + 1)) * 3 + ridge * 0.17,
          (at(j - n) - at(j + n)) * 2,
          1,
        ).normalize()
        const rgb = [
          [v * 0.97, v, v * (1 - a * 0.12)],
          [128 + 127 * normal.x, 128 + 127 * normal.y, 128 + 127 * normal.z],
          [225, 203 + 50 * a + 27 * grain, 225],
          [0, 220 * max(0, ridge - 0.84) * max(0, a + 0.4), 60 * max(0, ridge - 0.84)],
        ][k]
        img.data.set([...rgb, 255], 4 * j)
      }
      c.putImageData(img, 0, 0)
    })
    tex.name = name
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.anisotropy = 4
    if (k === 1 || k === 2) tex.colorSpace = T.NoColorSpace
    return tex
  })
  return {
    map: maps[0],
    normalMap: maps[1],
    roughnessMap: maps[2],
    emissiveMap: maps[3],
    emissive: new T.Color(0x54c8b7),
    normalScale: new T.Vector2().setScalar(rock ? 0.72 : 0.1),
  }
}
function standard(params: T.MeshStandardMaterialParameters = {}) {
  const m = new T.MeshStandardMaterial(params)
  m.onBeforeCompile = (s) => {
    s.uniforms.airTint = shared.mist
    s.vertexShader =
      'varying float altitude;\n' +
      s.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
 vec4 pl=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 pl=instanceMatrix*pl;
 #endif
 altitude=(modelMatrix*pl).y;`,
      )
    s.fragmentShader =
      'varying float altitude;uniform vec3 airTint;\n' +
      s.fragmentShader.replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>
 float veil=1.-smoothstep(-18.,0.,altitude);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,airTint,veil*veil*.93);`,
      )
  }
  return m
}
export const rock = standard({
  ...pbr(true),
  vertexColors: true,
  roughness: 1,
  flatShading: true,
  side: T.DoubleSide,
})
export const jade = standard({ ...pbr(false), roughness: 0.54 })
export const plain = standard({ roughness: 0.78 }),
  leaf = standard({ flatShading: true, roughness: 0.95 }),
  gold = standard({ metalness: 0.36, roughness: 0.33, emissive: 0x8c450c, emissiveIntensity: 0.24 })
export const lit = new T.MeshBasicMaterial({ color: new T.Color(2.4, 2, 1.7) }),
  crystal = standard({ emissive: 0x17ecc8, emissiveIntensity: 0.5, flatShading: true, metalness: 0.1 })
export const tile = standard({
  ...pbr(false),
  roughness: 0.42,
  metalness: 0.15,
  side: T.DoubleSide,
  vertexColors: true,
})
export const cube = new T.BoxGeometry(),
  ball = new T.IcosahedronGeometry(1, 0),
  jewel = new T.OctahedronGeometry(1),
  round = new T.SphereGeometry(1, 12, 8)
const geoCache = new Map<string, T.BufferGeometry>(),
  batches = new Map<string, { m: T.Material; g: T.BufferGeometry; mat: T.Matrix4[]; col: T.Color[] }>()
const up = new V(0, 1, 0)
type Tint = number | string | T.Color
export function inst(
  g: T.BufferGeometry,
  m: T.Material,
  c: Tint,
  p: T.Vector3,
  s: T.Vector3,
  q = new T.Quaternion(),
) {
  const key = g.uuid + m.uuid
  if (!batches.has(key)) batches.set(key, { g, m, mat: [], col: [] })
  const b = batches.get(key)!
  b.mat.push(new T.Matrix4().compose(p, q, s))
  b.col.push(new T.Color(c))
}
export function flush(parent: T.Object3D = scene) {
  batches.forEach(({ g, m, mat, col }) => {
    const o = new T.InstancedMesh(g, m, mat.length)
    mat.forEach((v, i) => {
      o.setMatrixAt(i, v)
      o.setColorAt(i, col[i])
    })
    o.castShadow = m !== lit && m !== crystal
    o.receiveShadow = true
    parent.add(o)
  })
  batches.clear()
}
export function box(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: Tint,
  m: T.Material = plain,
  a = 0,
) {
  inst(cube, m, c, new V(x, y, z), new V(w, h, d), new T.Quaternion().setFromAxisAngle(up, a))
}
export function cylGeo(n: number, ratio: number) {
  const k = n + ':' + ratio
  if (!geoCache.has(k)) geoCache.set(k, new T.CylinderGeometry(ratio, 1, 1, n, 1, false, PI / n))
  return geoCache.get(k)!
}
export function column(
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  c: Tint,
  m: T.Material = plain,
  n = 10,
  ratio = 1,
) {
  inst(cylGeo(n, ratio), m, c, new V(x, y, z), new V(r, h, r))
}
export function rod(a: T.Vector3, b: T.Vector3, r: number, c: Tint, m: T.Material = plain, n = 6, ratio = 1) {
  const d = b.clone().sub(a)
  inst(
    cylGeo(n, ratio),
    m,
    c,
    a.clone().lerp(b, 0.5),
    new V(r, d.length(), r),
    new T.Quaternion().setFromUnitVectors(up, d.normalize()),
  )
}
export function ell(
  p: T.Vector3,
  x: number,
  y: number,
  z: number,
  c: Tint,
  m: T.Material = leaf,
  g: T.BufferGeometry = ball,
  tilt = 0,
) {
  inst(g, m, c, p, new V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, rnd(0, TAU), tilt)))
}
export const glowTex = canvasTexture(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  ;[1, 0.47, 0.13, 0.035, 0].forEach((v, i) =>
    g.addColorStop([0, 0.12, 0.38, 0.7, 1][i], 'rgba(255,255,255,' + v + ')'),
  )
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
})
export function glow(
  x: number,
  y: number,
  z: number,
  size: number,
  c: number,
  alpha: number,
  parent: T.Object3D = scene,
) {
  const s = new T.Sprite(
    new T.SpriteMaterial({
      map: glowTex,
      blending: T.AdditiveBlending,
      color: c,
      opacity: alpha,
      transparent: true,
      depthWrite: false,
      fog: false,
    }),
  )
  s.scale.setScalar(size)
  s.position.set(x, y, z)
  parent.add(s)
  return s
}
export const main = [0, 9, 0, 10.1],
  west = [-23, 4, 4, 6],
  east = [22, 6, 0, 5.5],
  gate = [-7, -2, 25, 5.7]
export const peaks = [main, west, east, gate, [-39, 10, -12, 4.4], [34, 0.9, 12, 4.1], [15.4, 11, -22, 3.9]]
