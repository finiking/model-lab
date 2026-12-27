import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Pt = [number, number, number]
export const v = (p: Pt) => new T.Vector3(...p)
export const TAU = Math.PI * 2
export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const rnd = random(1128)
export const range = (a: number, b: number) => a + (b - a) * rnd()
export function texture(
  w: number,
  h: number,
  paint: (c: CanvasRenderingContext2D) => void,
) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  paint(cv.getContext('2d')!)
  const t = new T.CanvasTexture(cv)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
export const woodTex = texture(256, 128, (c) => {
  c.fillStyle = '#e3d8c1'
  c.fillRect(0, 0, 256, 128)
  for (let i = 0; i < 580; i++) {
    const y = range(-1, 129),
      x = range(-90, 250),
      len = range(8, 190)
    c.beginPath()
    c.moveTo(x, y)
    c.bezierCurveTo(
      x + len * 0.3,
      y + range(-1.4, 1.4),
      x + len * 0.7,
      y + range(-2, 2),
      x + len,
      y + range(-0.8, 0.8),
    )
    c.strokeStyle = rnd() < 0.7 ? 'rgba(75,49,28,.21)' : 'rgba(255,248,211,.55)'
    c.lineWidth = range(0.25, 1)
    c.stroke()
  }
  for (let i = 0; i < 5; i++) {
    c.strokeStyle = '#88745466'
    c.beginPath()
    c.ellipse(
      range(0, 256),
      range(0, 128),
      range(2, 10),
      range(0.5, 1.4),
      0,
      0,
      TAU,
    )
    c.stroke()
  }
})
woodTex.wrapS = woodTex.wrapT = T.RepeatWrapping
const ringsTex = texture(128, 128, (c) => {
  c.fillStyle = '#dbc49e'
  c.fillRect(0, 0, 128, 128)
  for (let j = 0; j < 42; j++) {
    const r = 3 + j * 2.8
    c.beginPath()
    for (let i = 0; i <= 60; i++) {
      const a = (i * TAU) / 60,
        d =
          r * (1 + 0.04 * Math.sin(a * 4 + j * 0.06) + 0.024 * Math.sin(a * 7))
      const x = 45 + Math.cos(a) * d * 1.24,
        y = 69 + Math.sin(a) * d
      i ? c.lineTo(x, y) : c.moveTo(x, y)
    }
    c.strokeStyle = j % 4 ? '#84603e5a' : '#88644280'
    c.lineWidth = j % 4 ? 0.57 : 0.9
    c.stroke()
  }
})
export const graniteTex = texture(80, 80, (c) => {
  c.fillStyle = '#c9c4ae'
  c.fillRect(0, 0, 80, 80)
  for (let i = 0; i < 4200; i++) {
    c.fillStyle = rnd() < 0.48 ? 'rgba(40,54,47,.19)' : 'rgba(249,235,211,.46)'
    c.fillRect(rnd() * 80, rnd() * 80, range(0.4, 2.3), range(0.3, 1.2))
  }
})
const wovenTex = texture(128, 128, (c) => {
  c.fillStyle = '#dbbd8d'
  c.fillRect(0, 0, 128, 128)
  for (let i = -128; i < 256; i += 5) {
    c.strokeStyle = '#9c825e'
    c.lineWidth = 1.1
    c.beginPath()
    c.moveTo(i, 0)
    c.lineTo(i + 128, 128)
    c.stroke()
    c.strokeStyle = '#f5dbab'
    c.beginPath()
    c.moveTo(i, 0)
    c.lineTo(i - 128, 128)
    c.stroke()
  }
})
export function material(color: T.ColorRepresentation, map?: T.Texture) {
  return new T.MeshStandardMaterial({
    color,
    roughness: 0.88,
    map: map || null,
  })
}
export const mat = {
  cedar: material('#bb7647', woodTex),
  light: material('#d7a472', woodTex),
  aged: material('#905b3e', woodTex),
  dark: material('#684334', woodTex),
  walnut: material('#79523a', woodTex),
  end: material('#d6ab7a', ringsTex),
  red: material('#a85948', woodTex),
  ivory: material('#f0ddba'),
  tile: material('#475c5a'),
  tileTop: material('#64766f'),
  tileEdge: material('#849086'),
  tileDark: material('#374c49'),
  gold: material('#ba995e'),
  rose: material('#50362c', woodTex),
  roseEdge: material('#80543a', woodTex),
  stone: material('#a2a59a', graniteTex),
  stone2: material('#bab7a3', graniteTex),
  stone3: material('#899a90', graniteTex),
  earth: material('#746e51', graniteTex),
  soil: material('#8c7960', graniteTex),
  grass: material('#87906d', graniteTex),
  moss: material('#667e60'),
  bark: material('#736650', woodTex),
  bamboo: material('#ceaa6c'),
  matting: material('#cbb397', wovenTex),
  paper: material('#f3d3a4'),
  glow: material('#f9ca77'),
  lantern: material('#eab075'),
  silk: material('#497272'),
  ink: material('#263e39'),
  hair: material('#393a30'),
  skin: material('#cead85'),
  waterEdge: material('#44736a'),
  snow: material('#deebe0'),
  black: material('#313e38'),
}
mat.glow.emissive.set('#ffab48')
mat.glow.emissiveIntensity = 0.66
mat.lantern.emissive.set('#ff7d36')
mat.lantern.emissiveIntensity = 0.43
mat.paper.emissive.set('#fdac54')
mat.paper.emissiveIntensity = 0.22
mat.gold.metalness = 0.45
mat.gold.roughness = 0.51
const boxG = new T.BoxGeometry(1, 1, 1),
  sphereG = new T.SphereGeometry(1, 12, 8),
  stoneG = new T.IcosahedronGeometry(1, 0)
const cyls = new Map<string, T.BufferGeometry>()
export function cylinder(top = 1, bot = 1, n = 10) {
  const k = [top, bot, n].join('/')
  if (!cyls.has(k)) cyls.set(k, new T.CylinderGeometry(top, bot, 1, n))
  return cyls.get(k)!
}
const up = new T.Vector3(0, 1, 0),
  xAxis = new T.Vector3(1, 0, 0)
type Batch = { g: T.BufferGeometry; m: T.Material; ms: T.Matrix4[] }
export class Workshop {
  group = new T.Group()
  batches = new Map<string, Batch>()
  customs = new Map<T.Material, T.BufferGeometry[]>()
  put(
    g: T.BufferGeometry,
    m: T.Material,
    p: Pt,
    s: Pt = [1, 1, 1],
    rot: Pt | T.Quaternion = [0, 0, 0],
  ) {
    const q =
      rot instanceof T.Quaternion
        ? rot
        : new T.Quaternion().setFromEuler(new T.Euler(...rot))
    const mx = new T.Matrix4().compose(v(p), q, v(s)),
      key = g.uuid + m.uuid
    if (!this.batches.has(key)) this.batches.set(key, { g, m, ms: [] })
    this.batches.get(key)!.ms.push(mx)
  }
  box(p: Pt, s: Pt, m: T.Material, rot?: Pt) {
    this.put(boxG, m, p, s, rot)
  }
  oval(p: Pt, s: Pt, m: T.Material, rot?: Pt) {
    this.put(sphereG, m, p, s, rot)
  }
  rock(p: Pt, s: Pt, m: T.Material, rot?: Pt) {
    this.put(stoneG, m, p, s, rot)
  }
  pole(a: Pt, b: Pt, r: number, m: T.Material, ratio = 1, n = 10) {
    const d = v(b).sub(v(a))
    this.put(
      cylinder(ratio, 1, n),
      m,
      v(a).addScaledVector(d, 0.5).toArray() as Pt,
      [r, d.length(), r],
      new T.Quaternion().setFromUnitVectors(up, d.normalize()),
    )
  }
  beam(a: Pt, b: Pt, h: number, w: number, m: T.Material) {
    const d = v(b).sub(v(a))
    this.put(
      boxG,
      m,
      v(a).addScaledVector(d, 0.5).toArray() as Pt,
      [d.length(), h, w],
      new T.Quaternion().setFromUnitVectors(xAxis, d.normalize()),
    )
  }
  geo(g: T.BufferGeometry, m: T.Material) {
    let flat = g.index ? g.toNonIndexed() : g
    if (!flat.attributes.uv)
      flat.setAttribute(
        'uv',
        new T.Float32BufferAttribute(
          new Float32Array(flat.attributes.position.count * 2),
          2,
        ),
      )
    if (!flat.attributes.normal) flat.computeVertexNormals()
    if (!this.customs.has(m)) this.customs.set(m, [])
    this.customs.get(m)!.push(flat)
  }
  finish() {
    for (const { g, m, ms } of this.batches.values()) {
      const mesh = new T.InstancedMesh(g, m, ms.length)
      ms.forEach((a, i) => mesh.setMatrixAt(i, a))
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.computeBoundingSphere()
      this.group.add(mesh)
    }
    for (const [m, gs] of this.customs) {
      const mesh = new T.Mesh(mergeGeometries(gs), m)
      mesh.castShadow = true
      mesh.receiveShadow = true
      this.group.add(mesh)
    }
    this.batches.clear()
    this.customs.clear()
    return this.group
  }
}
export function surface(
  rows: number,
  cols: number,
  at: (i: number, j: number) => Pt,
) {
  const pts: number[] = [],
    uv: number[] = [],
    inds: number[] = []
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      pts.push(...at(i / rows, j / cols))
      uv.push(j / cols, i / rows)
      if (i < rows && j < cols) {
        const a = i * (cols + 1) + j
        inds.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(inds)
  g.computeVertexNormals()
  return g
}
export function path(w: Workshop, pts: Pt[], r: number, m: T.Material, n = 6) {
  for (let i = 1; i < pts.length; i++) w.pole(pts[i - 1], pts[i], r, m, 1, n)
}
export function panel(
  w: Workshop,
  text: string,
  p: Pt,
  width: number,
  height: number,
  fg: string,
  bg: string,
  vertical = false,
  rot = 0,
) {
  const t = texture(vertical ? 128 : 512, vertical ? 384 : 96, (c) => {
    const W = c.canvas.width,
      H = c.canvas.height
    c.fillStyle = bg
    c.fillRect(0, 0, W, H)
    c.strokeStyle = fg
    c.lineWidth = 2
    c.strokeRect(5, 5, W - 10, H - 10)
    c.globalAlpha = 0.5
    c.strokeRect(9, 9, W - 18, H - 18)
    c.globalAlpha = 1
    c.fillStyle = fg
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold ' + (vertical ? 79 : 55) + 'px "Songti SC",serif'
    if (vertical) {
      Array.from(text).forEach((a, i) =>
        c.fillText(a, W / 2, ((i + 0.5) * H) / text.length),
      )
    } else c.fillText(text, W / 2, H * 0.53, W - 30)
  })
  const m = material('#ffffff', t)
  m.side = T.DoubleSide
  w.put(new T.PlaneGeometry(width, height), m, p, [1, 1, 1], [0, rot, 0])
}
