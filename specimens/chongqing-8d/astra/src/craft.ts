import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const TAU = Math.PI * 2
let seed = 19397
export const rand = () => {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return seed / 4294967296
}
export const pick = <V>(a: V[]) => a[Math.floor(rand() * a.length)]
export const between = (a: number, b: number) => a + (b - a) * rand()
export const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
export type P = T.Object3D
export type Paint = string | T.Material
export const enamel = new T.MeshStandardMaterial({ roughness: 0.71, metalness: 0.09 })
export const metal = new T.MeshStandardMaterial({ color: 0x9c7852, metalness: 0.63, roughness: 0.37 })
export const iron = new T.MeshStandardMaterial({ color: 0x424354, metalness: 0.51, roughness: 0.48 })
export const bronze = new T.MeshStandardMaterial({ color: 0xc69b55, metalness: 0.57, roughness: 0.34 })
export const glow = (color: string, intensity = 1) =>
  new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(intensity) })
export const amber = glow('#ffbb67', 1.65),
  red = glow('#ff463f', 1.8),
  teal = glow('#64dcdc', 1.55),
  soft = glow('#ffdfac', 1.25)
export const cube = new T.BoxGeometry(1, 1, 1),
  plane = new T.PlaneGeometry(1, 1),
  ball = new T.SphereGeometry(1, 12, 8)
const tube = new T.CylinderGeometry(1, 1, 1, 10),
  tube6 = new T.CylinderGeometry(1, 1, 1, 6),
  round = new RoundedBoxGeometry(1, 1, 1, 2, 0.12)
export function group(parent?: P) {
  const g = new T.Group()
  parent?.add(g)
  return g
}
export function mesh(
  p: P,
  geom: T.BufferGeometry,
  paint: Paint,
  x = 0,
  y = 0,
  z = 0,
  sx = 1,
  sy = 1,
  sz = 1,
) {
  const o = new T.Mesh(geom, typeof paint === 'string' ? enamel : paint)
  if (typeof paint === 'string') o.userData.tint = paint
  o.position.set(x, y, z)
  o.scale.set(sx, sy, sz)
  p.add(o)
  return o
}
export function box(p: P, x: number, y: number, z: number, w: number, h: number, d: number, c: Paint) {
  return mesh(p, cube, c, x, y, z, w, h, d)
}
export function rounded(
  p: P,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: Paint,
) {
  return mesh(p, round, c, x, y, z, w, h, d)
}
export function ell(
  p: P,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  c: Paint,
) {
  return mesh(p, ball, c, x, y, z, rx, ry, rz)
}
export function cyl(p: P, x: number, y: number, z: number, r: number, h: number, c: Paint) {
  return mesh(p, tube, c, x, y, z, r, h, r)
}
export function rod(p: P, a: number[], b: number[], r: number, c: Paint) {
  const av = V(a[0], a[1], a[2]),
    bv = V(b[0], b[1], b[2]),
    d = bv.clone().sub(av)
  const m = mesh(p, tube6, c, 0, 0, 0, r, Math.max(0.0001, d.length()), r)
  m.position.copy(av.add(bv).multiplyScalar(0.5))
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize())
  return m
}
export function wire(p: P, points: number[][], r: number, c: Paint, n = 14) {
  const curve = new T.CatmullRomCurve3(points.map((q) => V(q[0], q[1], q[2])))
  return mesh(p, new T.TubeGeometry(curve, n, r, 5, false), c)
}
export function quad(p: P, pts: number[][], c: Paint) {
  const g = new T.BufferGeometry(),
    a = pts.flat()
  g.setAttribute('position', new T.Float32BufferAttribute(a, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2))
  g.setIndex([0, 1, 2, 0, 2, 3])
  g.computeVertexNormals()
  g.setIndex([0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0])
  return mesh(p, g, c)
}
export function torus(p: P, x: number, y: number, z: number, r: number, t: number, paint: Paint) {
  const o = mesh(p, new T.TorusGeometry(r, t, 5, 14), paint, x, y, z)
  return o
}
export function protect(p: P) {
  p.userData.rigid = true
  return p
}

// Bake rigid assemblies by finish. Repetitions retain their hardware instancing.
export function bake(root: T.Group) {
  root.updateWorldMatrix(true, true)
  const inv = root.matrixWorld.clone().invert()
  type Entry = { g: T.BufferGeometry; m: T.Material; mat: T.Matrix4; col: T.Color }
  const by = new Map<string, Entry[]>(),
    remove: T.Object3D[] = []
  function scan(o: T.Object3D) {
    if (o.userData.rigid) return
    if (o instanceof T.Mesh && !(o instanceof T.InstancedMesh)) {
      const m = o.material as T.Material
      const key = m.uuid + o.geometry.uuid
      const e = {
        g: o.geometry,
        m,
        mat: inv.clone().multiply(o.matrixWorld),
        col: new T.Color(o.userData.tint ?? 0xffffff),
      }
      if (!by.has(key)) by.set(key, [])
      by.get(key)!.push(e)
      remove.push(o)
    } else for (const a of o.children) scan(a)
  }
  for (const o of root.children) scan(o)
  for (const o of remove) o.removeFromParent()
  const merged = new Map<T.Material, T.BufferGeometry[]>()
  for (const list of by.values()) {
    const { m, g } = list[0]
    if (list.length >= 5) {
      const i = new T.InstancedMesh(g, m, list.length)
      list.forEach((e, j) => {
        i.setMatrixAt(j, e.mat)
        i.setColorAt(j, e.col)
      })
      i.computeBoundingSphere()
      i.castShadow = i.receiveShadow = true
      root.add(i)
      continue
    }
    for (const e of list) {
      const a = e.g.index ? e.g.toNonIndexed() : e.g.clone()
      a.applyMatrix4(e.mat)
      const n = a.attributes.position.count
      const colors = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) e.col.toArray(colors, i * 3)
      a.setAttribute('color', new T.BufferAttribute(colors, 3))
      if (!a.attributes.uv) a.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2))
      if (!merged.has(m)) merged.set(m, [])
      merged.get(m)!.push(a)
    }
  }
  for (const [m, arr] of merged) {
    const mat = m.clone()
    mat.onBeforeCompile = m.onBeforeCompile
    mat.customProgramCacheKey = m.customProgramCacheKey.bind(m)
    ;(mat as T.MeshStandardMaterial).vertexColors = true
    const g = mergeGeometries(arr)
    if (g) {
      const o = new T.Mesh(g, mat)
      o.castShadow = o.receiveShadow = true
      root.add(o)
    }
    arr.forEach((a) => a.dispose())
  }
  protect(root)
  return root
}

export function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
export const cfont = '"Songti SC","STSong","Noto Serif CJK SC",serif'
export const sfont = '"PingFang SC","Hiragino Sans GB",sans-serif'
const atlas = canvas(4096, 4096),
  ax = atlas.getContext('2d')!,
  atlasMap = new T.CanvasTexture(atlas)
atlasMap.colorSpace = T.SRGBColorSpace
atlasMap.anisotropy = 8
const signM = new T.MeshBasicMaterial({ map: atlasMap })
let penX = 1,
  penY = 1,
  rowH = 0
const labels = new Map<string, T.BufferGeometry>()
export function sign(
  p: P,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  title: string,
  bg = '#222925',
  fg = '#ffe2a1',
  sub = '',
  style = 'frame',
  yaw = 0,
) {
  const key = [title, bg, fg, sub, style, (w / h).toFixed(2)].join('|')
  let geom = labels.get(key)
  if (!geom) {
    const H = 128,
      W = Math.min(1100, Math.max(60, Math.round((H * w) / h)))
    if (penX + W + 2 > 4096) {
      penX = 1
      penY += rowH + 3
      rowH = 0
    }
    if (penY + H >= 4096) throw Error('Sign atlas capacity exceeded')
    const a = penX,
      b = penY
    ax.save()
    ax.translate(a, b)
    ax.fillStyle = bg
    ax.fillRect(0, 0, W, H)
    if (style === 'frame') {
      ax.strokeStyle = fg
      ax.lineWidth = 2
      ax.strokeRect(4, 4, W - 8, H - 8)
      ax.globalAlpha = 0.45
      ax.strokeRect(8, 8, W - 16, H - 16)
      ax.globalAlpha = 1
    }
    ax.fillStyle = fg
    ax.textAlign = 'center'
    ax.textBaseline = 'middle'
    if (style === 'vertical') {
      const chars = [...title],
        fs = Math.min(W * 0.82, H / (chars.length + 0.4))
      ax.font = '700 ' + fs + 'px ' + cfont
      chars.forEach((t, i) => ax.fillText(t, W / 2, (H * (i + 0.6)) / (chars.length + 0.12)))
    } else {
      let fs = H * (sub ? 0.62 : 0.77)
      ax.font = '700 ' + fs + 'px ' + (style === 'station' ? sfont : cfont)
      fs *= Math.min(1, (W - 18) / Math.max(1, ax.measureText(title).width))
      ax.font = '700 ' + fs + 'px ' + (style === 'station' ? sfont : cfont)
      ax.fillText(title, W / 2, H * (sub ? 0.405 : 0.52))
      if (sub) {
        ax.font =
          '600 ' +
          Math.min(H * 0.17, ((W - 15) / Math.max(1, sub.length)) * 1.6) +
          'px Helvetica, sans-serif'
        ax.fillText(sub, W / 2, H * 0.78)
      }
    }
    ax.restore()
    geom = plane.clone()
    const uv = geom.attributes.uv
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (a + 1 + uv.getX(i) * (W - 2)) / 4096, 1 - (b + 1 + (1 - uv.getY(i)) * (H - 2)) / 4096)
    labels.set(key, geom)
    penX += W + 3
    rowH = Math.max(rowH, H)
    atlasMap.needsUpdate = true
  }
  const o = mesh(p, geom, signM, x, y, z, w, h, 1)
  o.rotation.y = yaw
  return o
}

export function surface(
  kind: 'stone' | 'brick' | 'tile' | 'wood' | 'rock' | 'plaster',
  worldW: number,
  worldH: number,
  base: string,
) {
  const c = canvas(512, 512),
    a = c.getContext('2d')!
  a.fillStyle = base
  a.fillRect(0, 0, 512, 512)
  const grain = (count: number, alpha: number) => {
    for (let i = 0; i < count; i++) {
      a.fillStyle =
        rand() > 0.45
          ? 'rgba(255,231,190,' + rand() * alpha + ')'
          : 'rgba(16,14,23,' + rand() * alpha + ')'
      a.fillRect(rand() * 512, rand() * 512, between(0.65, 3), between(0.7, 3))
    }
  }
  if (['stone', 'tile', 'brick'].includes(kind)) {
    const row = kind === 'tile' ? 28 : kind === 'brick' ? 16 : 10,
      bw = kind === 'tile' ? 25 : kind === 'brick' ? 33 : 53
    const rh = 512 / row
    for (let j = 0; j < row; j++)
      for (let k = -1; k < 512 / bw + 1; k++) {
        let x = (k + (kind === 'tile' ? 0 : (j % 2) * 0.5)) * bw,
          y = j * rh
        a.fillStyle = 'rgba(10,13,19,.45)'
        a.fillRect(x, y, bw, rh)
        a.fillStyle = new T.Color(base)
          .offsetHSL(between(-0.009, 0.009), between(-0.04, 0.025), between(-0.043, 0.053))
          .getStyle()
        a.fillRect(x + 1, y + 1, bw - 1.8, rh - 1.8)
        a.fillStyle = 'rgba(245,228,194,.2)'
        a.fillRect(x + 1, y + 1, bw - 2, 1)
        if (kind === 'stone') {
          a.fillStyle = 'rgba(52,66,41,.34)'
          a.fillRect(x + 1, y + rh - 3, bw * rand(), 2)
        }
      }
  }
  if (kind === 'wood') {
    for (let j = 0; j < 410; j++) {
      let y = rand() * 512
      a.beginPath()
      a.moveTo(0, y)
      for (let x = 0; x <= 520; x += 8) a.lineTo(x, y + Math.sin(x * 0.015 + j) * 2 + rand() * 2)
      a.strokeStyle = rand() > 0.5 ? 'rgba(255,201,133,.14)' : 'rgba(22,12,23,.21)'
      a.lineWidth = between(0.5, 4)
      a.stroke()
    }
  }
  if (kind === 'rock') {
    let y = 0
    while (y < 526) {
      const band = between(5, 22)
      a.beginPath()
      a.moveTo(-3, y)
      for (let x = 0; x <= 520; x += 4)
        a.lineTo(x, y + Math.sin(x * 0.011) * 5.4 + Math.sin(x * 0.032 + y * 0.031) * 2.4 + rand() * 1.7)
      a.lineTo(520, y + band + 11)
      a.lineTo(-3, y + band + 11)
      a.fillStyle = pick(['#75685a', '#80705e', '#726356', '#8c7761', '#6c645b', '#8a7a65', '#776b5a'])
      a.fill()
      a.strokeStyle = 'rgba(45,41,39,.32)'
      a.lineWidth = 1.2
      a.stroke()
      y += band
    }
    for (let j = 0; j < 45; j++) {
      const x = rand() * 512,
        y = rand() * 512
      a.beginPath()
      a.moveTo(x, y)
      a.lineTo(x - 2, y + 9)
      a.lineTo(x + 4, y + between(14, 26))
      a.strokeStyle = 'rgba(64,56,47,.36)'
      a.lineWidth = between(0.5, 1.6)
      a.stroke()
    }
  }
  if (kind === 'plaster' || kind === 'stone') {
    for (let j = 0; j < 160; j++) {
      const x = rand() * 512,
        y = rand() * 512,
        w = rand() * 11,
        h = rand() * 108
      const g = a.createLinearGradient(x, y, x, y + h)
      g.addColorStop(0, 'rgba(46,38,29,.105)')
      g.addColorStop(1, 'rgba(46,38,29,0)')
      a.fillStyle = g
      a.fillRect(x, y, w, h)
    }
  }
  grain(17500, 0.23)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(worldW, worldH)
  map.anisotropy = 8
  return new T.MeshStandardMaterial({
    map,
    roughness: kind === 'tile' ? 0.52 : 0.87,
    bumpMap: map,
    bumpScale: kind === 'rock' ? 0.077 : 0.043,
  })
}
export const wood = surface('wood', 1, 1, '#65402d'),
  stone = surface('stone', 1.65, 1, '#797163'),
  brick = surface('brick', 1, 1, '#975d41'),
  rock = surface('rock', 1, 1, '#695548'),
  tile = surface('tile', 1.4, 1, '#a39e91'),
  plaster = surface('plaster', 1, 1, '#c5b3a1')
export const motion: { update: (time: number) => void }[] = []
export const snowCaps: T.Object3D[] = []
export function snowCap(o: T.Object3D) {
  o.visible = false
  protect(o)
  snowCaps.push(o)
  return o
}
