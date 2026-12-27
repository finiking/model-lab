import * as T from 'three'

export const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
export const clamp = T.MathUtils.clamp
export const mix = T.MathUtils.lerp
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export function random(seed: number) {
  return () => {
    seed |= 0
    seed = seed + 0x6D2B79F5 | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}
const rand = random(9194)
const field = Float32Array.from({ length: 65536 }, rand)
export function noise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y)
  let a = x - i, b = y - j
  a *= a * (3 - 2 * a)
  b *= b * (3 - 2 * b)
  const k = ((j & 255) << 8) + (i & 255)
  const l = ((j + 1 & 255) << 8) + (i & 255)
  return mix(mix(field[k], field[((j & 255) << 8) + (i + 1 & 255)], a), mix(field[l], field[((j + 1 & 255) << 8) + (i + 1 & 255)], a), b)
}
export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}
export const std = (color: T.ColorRepresentation, extra: T.MeshStandardMaterialParameters = {}) =>
  new T.MeshStandardMaterial({ color, roughness: .82, ...extra })

const cube = new T.BoxGeometry()
const cylinder = new T.CylinderGeometry(1, 1, 1, 10)
const bead = new T.SphereGeometry(1, 12, 9)
const up = V(0, 1, 0), obj = new T.Object3D()
export class Batch {
  readonly group = new T.Group()
  private sets = new Map<string, { geo: T.BufferGeometry, mat: T.Material, matrices: T.Matrix4[], colors: T.Color[] }>()
  constructor(parent: T.Object3D) { parent.add(this.group) }
  put(geo: T.BufferGeometry, mat: T.Material, pos: T.Vector3, size: T.Vector3, color: T.ColorRepresentation = 0xffffff, q?: T.Quaternion) {
    const key = geo.uuid + mat.uuid
    if (!this.sets.has(key)) this.sets.set(key, { geo, mat, matrices: [], colors: [] })
    const set = this.sets.get(key)!
    obj.position.copy(pos)
    obj.scale.copy(size)
    if (q) obj.quaternion.copy(q)
    else obj.quaternion.identity()
    obj.updateMatrix()
    set.matrices.push(obj.matrix.clone())
    set.colors.push(new T.Color(color))
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, mat: T.Material, color: T.ColorRepresentation = 0xffffff) {
    this.put(cube, mat, V(x, y, z), V(w, h, d), color)
  }
  link(a: T.Vector3, b: T.Vector3, w: number, d: number, mat: T.Material, color: T.ColorRepresentation = 0xffffff, round = false) {
    const axis = b.clone().sub(a)
    const length = axis.length()
    this.put(round ? cylinder : cube, mat, a.clone().lerp(b, .5), V(w, length, d), color, new T.Quaternion().setFromUnitVectors(up, axis.normalize()))
  }
  rod(a: T.Vector3, b: T.Vector3, r: number, mat: T.Material, color: T.ColorRepresentation = 0xffffff) {
    this.link(a, b, r, r, mat, color, true)
  }
  ball(x: number, y: number, z: number, a: number, b: number, c: number, mat: T.Material, color: T.ColorRepresentation = 0xffffff) {
    this.put(bead, mat, V(x, y, z), V(a, b, c), color)
  }
  finish(shadow = true) {
    for (const { geo, mat, matrices, colors } of this.sets.values()) {
      const mesh = new T.InstancedMesh(geo, mat, matrices.length)
      matrices.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, colors[i]) })
      mesh.castShadow = shadow
      mesh.receiveShadow = true
      this.group.add(mesh)
    }
    this.sets.clear()
  }
}

export class Surface {
  pos: number[] = []
  colors: number[] = []
  uv: number[] = []
  tri(a: T.Vector3, b: T.Vector3, c: T.Vector3, tint: T.Color, uv?: number[]) {
    for (const p of [a, b, c]) { this.pos.push(p.x, p.y, p.z); this.colors.push(tint.r, tint.g, tint.b) }
    this.uv.push(...(uv || [a.x / 7, a.y / 5, b.x / 7, b.y / 5, c.x / 7, c.y / 5]))
  }
  quad(a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, color: T.Color) {
    this.tri(a, b, d, color)
    this.tri(b, c, d, color)
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.computeVertexNormals()
    return g
  }
  mesh(parent: T.Object3D, material: T.Material) {
    const mesh = new T.Mesh(this.geometry(), material)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
}

export type Weather = 'dusk' | 'snow' | 'night'
export type View = 'hero' | 'detail' | 'explode'
export interface DioramaState {
  view: View
  weather: Weather
  exploded: boolean
  explodeProgress: number
  stressFlow: boolean
  time: number
  autoOrbit: boolean
}

export const snowLevel = { value: 0 }
export function catchesSnow(mat: T.MeshStandardMaterial, amount = 1) {
  mat.onBeforeCompile = s => {
    s.uniforms.snowCover = snowLevel
    s.vertexShader = 'varying float snowFacing;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n snowFacing = inverseTransformDirection(normalize(transformedNormal), viewMatrix).y;')
    s.fragmentShader = 'varying float snowFacing; uniform float snowCover;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n float powder = smoothstep(0.18,0.91,snowFacing) * snowCover * ${amount.toFixed(2)}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.68,.75,.79), powder);`)
  }
  mat.customProgramCacheKey = () => 'powder'+amount
  return mat
}
