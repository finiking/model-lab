import {
  T,
  G,
  P,
  m,
  mesh,
  group,
  box,
  cylinder,
  rod,
  beam,
  geo,
  solid,
  paint,
  label,
  lantern,
  rand,
  pick,
  pack,
  moveable,
  curved,
  canvasTex,
} from './model'
export const snowRoof = paint('#424b49', 0.7),
  snowCap = paint('#46504d', 0.74)
const lattice = m.darkwood
const tileGeometry = new T.CylinderGeometry(0.055, 0.068, 1, 8, 1, false, 0, Math.PI * 2)
const tileMat = [snowRoof, m.tile, m.tile2],
  stoneMat = [m.stone, m.stone2, m.darkstone]
const screens = Array.from({ length: 5 }, (_, i) => {
  const tex = canvasTex(96, 128, (c) => {
    const gr = c.createRadialGradient(44, 85, 1, 47, 82, 95)
    gr.addColorStop(0, ['#f6d493', '#f2ce83', '#f6d8a0', '#efc88b', '#e4bd83'][i])
    gr.addColorStop(0.65, '#c8a773')
    gr.addColorStop(1, '#958065')
    c.fillStyle = gr
    c.fillRect(0, 0, 96, 128)
    for (let k = 0; k < 750; k++) {
      c.fillStyle = 'rgba(86,73,50,.08)'
      c.fillRect(rand(0, 96), rand(0, 128), rand(1, 3), 1)
    }
  })
  return new T.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: '#eccb8d',
    emissiveIntensity: 0.21,
    roughness: 0.79,
  })
})
function windowFrame(g: G, x: number, y: number, z: number, w: number, h: number, ornate = true) {
  box(g, x, y, z, w + 0.09, h + 0.09, 0.1, m.darkwood)
  box(g, x, y, z + 0.062, w, h, 0.035, pick(screens))
  for (let k = 0; k <= 4; k++) box(g, x + w * (k / 4 - 0.5), y, z + 0.091, 0.039, h, 0.045, lattice)
  for (const yy of [-0.47, -0.22, 0.22, 0.47]) box(g, x, y + h * yy, z + 0.091, w, 0.039, 0.047, lattice)
  if (ornate)
    for (let k = 0; k < 4; k++)
      for (const sign of [-1, 1]) {
        const a = x + w * (k / 4 - 0.5) + w / 8
        box(g, a, y + sign * h * 0.35, z + 0.096, w * 0.095, 0.035, 0.04, lattice)
        box(g, a + w * 0.045, y + sign * h * 0.395, z + 0.095, 0.029, h * 0.09, 0.04, lattice)
      }
}
function fence(p: G, x: number, z: number, w: number, y: number, wood = true) {
  const mat = wood ? m.wood : m.stone
  const n = Math.max(2, Math.round(w / 0.67))
  for (let i = 0; i <= n; i++) {
    const a = x - w / 2 + (i * w) / n
    box(p, a, y + 0.31, z, 0.085, 0.65, 0.09, mat)
    if (i < n && wood) beam(p, [a, y + 0.11, z], [a + w / n, y + 0.42, z], 0.042, 0.045, m.lightwood)
  }
  for (const h of [0.15, 0.55]) box(p, x, y + h, z, w + 0.12, 0.08, 0.105, mat)
}
function roof(g: G, w: number, d: number, eave: number, rise: number) {
  const W = w / 2 + 0.29,
    D = d / 2 + 0.34
  function ht(x: number, t: number) {
    return eave + rise * (1 - t) * (1 - t * 0.19) + 0.2 * Math.pow(Math.abs(x / W), 6) * t * t
  }
  for (const side of [-1, 1]) {
    const pos: number[] = [],
      idx: number[] = []
    for (let i = 0; i <= 18; i++)
      for (let j = 0; j <= 6; j++) {
        const x = W * (i / 9 - 1),
          t = j / 6
        pos.push(x, ht(x, t), side * D * t)
        if (i && j) {
          const a = i * 7 + j
          idx.push(a, a - 1, a - 8, a, a - 8, a - 7)
        }
      }
    if (side < 0) idx.reverse()
    const g0 = geo(pos, idx)
    const o = mesh(g, g0, snowRoof)
    o.material.side = T.DoubleSide
    const tileW = 0.15,
      columns = Math.floor((2 * W) / tileW),
      rows = Math.ceil(D / 0.44)
    const tube = tileGeometry
    const transforms: T.Matrix4[][] = [[], [], []]
    const dummy = new T.Object3D()
    for (let i = 0; i <= columns; i++) {
      const x = -W + (i * 2 * W) / columns
      for (let j = 0; j < rows; j++) {
        const a = j / rows,
          b = (j + 1) / rows
        const p = new T.Vector3(x, ht(x, a) + 0.058, side * D * a),
          q = new T.Vector3(x, ht(x, b) + 0.052, side * D * b)
        dummy.position.copy(p).lerp(q, 0.5)
        dummy.scale.set(1, p.distanceTo(q) * 1.045, 1)
        dummy.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.sub(p).normalize())
        dummy.updateMatrix()
        transforms[pick([0, 0, 0, 0, 0, 1, 2])].push(dummy.matrix.clone())
      }
    }
    transforms.forEach((arr, k) => {
      const im = new T.InstancedMesh(tube, tileMat[k], arr.length)
      arr.forEach((a, i) => im.setMatrixAt(i, a))
      im.castShadow = true
      im.receiveShadow = true
      g.add(im)
    })
    for (let i = 0; i < 8; i++) {
      const a = W * (i / 4 - 1),
        b = a + W / 4
      beam(g, [a, ht(a, 1) - 0.02, side * D], [b, ht(b, 1) - 0.02, side * D], 0.13, 0.13, snowCap)
    }
  }
  const ridge: P[] = [
    [-W, eave + rise + 0.19, 0],
    [-W * 0.78, eave + rise + 0.08, 0],
    [0, eave + rise + 0.07, 0],
    [W * 0.78, eave + rise + 0.08, 0],
    [W, eave + rise + 0.19, 0],
  ]
  curved(g, ridge, 0.12, snowCap, 20)
}
function gable(g: G, x: number, d: number, h: number, r: number, stepped: boolean) {
  const D = d / 2 + 0.09
  const outline = stepped
    ? [
        [-D, 0],
        [-D, h + 0.46],
        [-D * 0.58, h + 0.46],
        [-D * 0.58, h + r * 0.88 + 0.16],
        [-D * 0.23, h + r * 0.88 + 0.16],
        [-D * 0.23, h + r + 0.45],
        [D * 0.23, h + r + 0.45],
        [D * 0.23, h + r * 0.88 + 0.16],
        [D * 0.58, h + r * 0.88 + 0.16],
        [D * 0.58, h + 0.46],
        [D, h + 0.46],
        [D, 0],
      ]
    : [
        [-D, 0],
        [-D, h],
        [0, h + r],
        [D, h],
        [D, 0],
      ]
  const a = solid(g, outline, 0.145, m.white)
  a.rotation.y = -Math.PI / 2
  a.position.x = x + 0.07
  if (stepped)
    for (let i = 1; i < outline.length - 2; i++) {
      const A = outline[i],
        B = outline[i + 1]
      if (Math.abs(A[1] - B[1]) < 0.001)
        box(g, x, A[1] + 0.052, (A[0] + B[0]) / 2, 0.27, 0.115, B[0] - A[0] + 0.13, snowCap)
    }
}
function table(p: G, x: number, y: number, z: number) {
  box(p, x, y + 0.4, z, 0.65, 0.085, 0.55, m.lightwood)
  for (const dx of [-0.23, 0.23])
    for (const dz of [-0.19, 0.19]) box(p, x + dx, y + 0.19, z + dz, 0.055, 0.38, 0.055, m.wood)
  for (const dx of [-0.55, 0.55]) {
    box(p, x + dx, y + 0.22, z, 0.32, 0.08, 0.32, m.bamboo)
    for (const a of [-0.12, 0.12])
      for (const b of [-0.12, 0.12]) box(p, x + dx + a, y + 0.11, z + b, 0.038, 0.22, 0.038, m.wood)
    box(p, x + dx + Math.sign(dx) * 0.14, y + 0.42, z, 0.046, 0.36, 0.32, m.bamboo)
  }
}
const steam: G[] = [],
  flags: G[] = [],
  walkers: { g: G; x: number; phase: number }[] = []
function house(p: G, x: number, z: number, w: number, d: number, h: number, type: number, stepped = true) {
  const g = group(p, x, 0.45, z),
    front = d / 2,
    upper = h > 2.9,
    rise = d * 0.36
  box(g, 0, 0.1, 0, w + 0.09, 0.2, d + 0.08, m.stone2)
  box(g, 0, h / 2, -0.23, w - 0.15, h, d - 0.52, type % 2 ? m.white : m.plaster)
  gable(g, -w / 2, d, h, rise, stepped)
  gable(g, w / 2, d, h, rise, stepped)
  if (type === 1 || type === 2) {
    // The lower shop is open to the water, with a deep timber-lined interior.
    const body = g.children[1] as T.Mesh
    body.scale.z = d * 0.48
    body.position.z = -d * 0.24
    box(g, 0, 0.12, front * 0.51, w - 0.1, 0.14, front * 1.13, m.lightwood)
    box(g, 0, 1.02, 0.02, w - 0.3, 1.65, 0.08, m.wood)
    for (let k = -1; k <= 1; k++) windowFrame(g, k * w * 0.27, 1.15, 0.08, w * 0.19, 1.0)
    for (const a of [-0.47, -0.19, 0.19, 0.47]) box(g, a * w, 1.0, front - 0.08, 0.13, 2.0, 0.14, m.wood)
    box(g, 0, 1.93, front - 0.12, w, 0.23, 0.25, m.darkwood)
    if (type === 1) {
      table(g, -w * 0.24, 0.19, front * 0.7)
      table(g, w * 0.22, 0.19, front * 0.72)
    } else {
      box(g, w * 0.08, 0.51, front * 0.7, w * 0.5, 0.8, 0.47, m.wood)
      box(g, w * 0.08, 0.94, front * 0.7, w * 0.53, 0.08, 0.55, m.lightwood)
      for (let i = 0; i < 5; i++)
        cylinder(g, w * (i * 0.08 - 0.08), 1.02, front * 0.75, 0.12, 0.065, 0.09, m.cream, 10)
      table(g, -w * 0.32, 0.19, front + 0.31)
    }
    box(g, 0, 2.07, front - 0.26, w, 0.19, 1.22, m.wood)
    if (upper) {
      box(g, 0, (h + 2.02) / 2, front - 0.38, w - 0.12, h - 2.02, 0.25, m.plaster)
      for (let k = -1; k <= 1; k++)
        windowFrame(g, k * w * 0.27, (h + 2.12) / 2, front - 0.23, w * 0.22, Math.max(0.5, h - 2.48))
      fence(g, 0, front + 0.26, w - 0.09, 2.15)
    }
    label(
      g,
      0,
      1.84,
      front + 0.025,
      type === 1 ? 1.85 : 2.06,
      0.43,
      type === 1 ? '平 江 茶 楼' : '姑 苏 苏 式 面 馆',
      '#342c24',
      '#edd19a',
      true,
    )
    for (const a of [-0.39, 0.39]) lantern(g, a * w, 1.46, front + 0.18, 0.32)
    if (type === 1) {
      rod(g, [-w * 0.44, 2.4, front], [-w * 0.44, 2.4, front + 1.2], 0.036, m.bamboo)
      const flag = moveable(group(g, -w * 0.44, 2.37, front + 0.91))
      const f = label(flag, 0, -0.52, 0, 0.57, 1.01, '茶', '#384e53', '#efe4c4', true)
      f.material.side = T.DoubleSide
      flags.push(flag)
    }
    if (type === 2) {
      const lamp = group(g, w * 0.44, 1.3, front + 0.24)
      box(lamp, 0, 0, 0, 0.34, 0.84, 0.29, m.cream)
      label(lamp, 0, 0, 0.153, 0.3, 0.78, '汤面', '#ead19c', '#734b2e', true)
      for (const yy of [-0.44, 0.44]) box(lamp, 0, yy, 0, 0.38, 0.066, 0.33, m.wood)
      const menu = label(
        g,
        w * 0.34,
        1.14,
        front + 0.12,
        0.73,
        0.26,
        '苏式头汤面',
        '#c7ae83',
        '#59452f',
        true,
      )
      menu.rotation.y = -0.1
    }
    if (type === 2)
      for (let i = 0; i < 4; i++) {
        const gg = moveable(group(g, w * 0.04 + i * 0.11, 1.08, front * 0.73))
        const mm = new T.MeshBasicMaterial({
          color: '#e9dfcd',
          transparent: true,
          opacity: 0.23,
          depthWrite: false,
        })
        curved(
          gg,
          [
            [0, 0, 0],
            [0.05, 0.18, 0],
            [-0.03, 0.34, 0],
            [0.06, 0.53, 0],
          ],
          0.017,
          mm,
          10,
        )
        steam.push(gg)
      }
  } else {
    box(g, 0, h / 2, front - 0.12, w - 0.2, h, 0.25, m.plaster)
    const n = Math.max(2, Math.floor(w / 1.35))
    for (let i = 0; i < n; i++) {
      const xx = w * ((i + 0.5) / n - 0.5)
      if (i === n - 1) {
        box(g, xx, 0.9, front + 0.005, 0.68, 1.74, 0.08, m.wood)
        for (const a of [-0.19, 0.19]) box(g, xx + a, 1.08, front + 0.06, 0.24, 0.76, 0.035, m.darkwood)
      } else windowFrame(g, xx, 1.15, front + 0.025, Math.min(1, (w / n) * 0.72), 0.93)
      if (upper) windowFrame(g, xx, h - 0.7, front + 0.025, (w / n) * 0.64, 0.76)
    }
    box(g, 0, 0.27, front + 0.01, w - 0.13, 0.28, 0.13, m.stone2)
    if (upper) {
      box(g, 0, 2.01, front + 0.12, w + 0.11, 0.12, 0.52, m.darkwood)
    }
  }
  roof(g, w, d, h, rise)
  if (type !== 1 && type !== 2) {
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < Math.ceil(w / 0.59); i++) {
        const width = (w - 0.2) / Math.ceil(w / 0.59)
        box(
          g,
          -w / 2 + 0.1 + width * (i + 0.5),
          0.15 + j * 0.18,
          front + 0.041,
          width - 0.012,
          0.166,
          0.072,
          pick([m.stone2, m.darkstone, m.stone2]),
        )
      }
    for (const sx of [-1, 1])
      box(g, sx * (w / 2 - 0.14), h * 0.54, front + 0.035, 0.075, h * 0.84, 0.067, m.wood)
    if (w > 4 && !upper) lantern(g, w * 0.23, 1.78, front + 0.18, 0.215)
  }
  if (w > 4) {
    const ww = 0.88
    const o = group(g, w / 2 + 0.08, h * 0.6, 0)
    o.rotation.y = Math.PI / 2
    windowFrame(o, 0, 0, 0, ww, 0.86)
  }
  if (type === 4 || type === 3) {
    g.rotation.y = type === 4 ? Math.PI / 2 : -Math.PI / 2
    const side = type === 4 ? -1 : 1
    const f = group(g, side * (w / 2 + 0.085), 0, 0)
    f.rotation.y = (side * Math.PI) / 2
    if (type === 4) {
      box(f, 0, 0.89, 0, 0.96, 1.75, 0.08, m.darkwood)
      for (const dx of [-0.205, 0.205]) {
        box(f, dx, 0.88, 0.052, 0.37, 1.52, 0.042, m.wood)
        box(f, dx, 1.08, 0.085, 0.22, 0.62, 0.029, m.darkwood)
      }
      const cap = box(f, 0, 1.88, 0, 1.23, 0.14, 0.51, m.tile)
      cap.rotation.x = 0.1
    }
    const cy = type === 4 ? 2.77 : 1.38
    const ring = mesh(f, new T.RingGeometry(0.34, 0.43, 32), m.darkwood, 0, cy, 0.035)
    ring.material.side = T.DoubleSide
    mesh(f, new T.CircleGeometry(0.343, 32), screens[0], 0, cy, 0.033)
    for (const d of [-0.18, 0, 0.18]) {
      const hh = Math.sqrt(0.34 ** 2 - d * d) * 2
      box(f, d, cy, 0.05, 0.035, hh, 0.035, m.wood)
      box(f, 0, cy + d, 0.05, hh, 0.035, 0.035, m.wood)
    }
    for (const dx of [-0.54, 0.54]) box(f, dx, 0.26, 0.015, 0.35, 0.24, 0.1, m.stone2)
  }
  return g
}
const fabric = [paint('#cdb787'), paint('#9eb4a7'), paint('#b36c56'), paint('#d4ab77')]
const parasols = fabric.map((f) => {
  const t = canvasTex(128, 128, (c) => {
    c.fillStyle = '#fffaf0'
    c.fillRect(0, 0, 128, 128)
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      c.strokeStyle = 'rgba(140,101,58,.42)'
      c.lineWidth = 0.7
      c.beginPath()
      c.moveTo(64, 64)
      c.lineTo(64 + 72 * Math.cos(a), 64 + 72 * Math.sin(a))
      c.stroke()
    }
    c.strokeStyle = 'rgba(104,94,72,.56)'
    c.lineWidth = 1
    c.beginPath()
    c.moveTo(15, 90)
    c.quadraticCurveTo(29, 82, 34, 69)
    c.quadraticCurveTo(40, 61, 48, 57)
    c.stroke()
    for (let j = 0; j < 16; j++) {
      const x = rand(24, 45),
        y = 101 - x * 0.86 + rand(-6, 6)
      c.fillStyle = 'rgba(166,93,74,.56)'
      c.beginPath()
      c.ellipse(x, y, rand(1, 2.2), rand(0.8, 1.8), 0.4, 0, Math.PI * 2)
      c.fill()
    }
  })
  return new T.MeshStandardMaterial({ map: t, color: f.color, roughness: 0.71, side: T.DoubleSide })
})
function canopy(p: G) {
  const pos: number[] = [],
    id: number[] = [],
    uv: number[] = []
  for (let i = 0; i <= 32; i++) {
    const a = (Math.PI * i) / 16
    for (let j = 0; j <= 4; j++) {
      const t = j / 4,
        r = 0.6 * t
      pos.push(r * Math.cos(a), 0.225 - 0.11 * t - 0.105 * t * t - (i % 2) * 0.028 * t ** 4, r * Math.sin(a))
      uv.push(0.5 + 0.5 * t * Math.cos(a), 0.5 + 0.5 * t * Math.sin(a))
      if (i && j) {
        const k = i * 5 + j
        id.push(k - 6, k - 5, k, k - 6, k, k - 1)
      }
    }
  }
  mesh(p, geo(pos, id, uv), pick(parasols))
}
const cloth = [paint('#526564'), paint('#8f705e'), paint('#6c7a80'), paint('#a5947c'), paint('#a89086')]
const skin = paint('#bd9776')
export function person(p: G, x: number, y: number, z: number, umbrella = false, s = 0.9) {
  const g = group(p, x, y, z)
  g.scale.setScalar(s)
  g.rotation.y = rand(-1.6, 1.6)
  const coat = pick(cloth)
  rod(g, [-0.09, 0.03, 0.04], [-0.07, 0.42, 0], 0.064, m.darkwood)
  rod(g, [0.09, 0.03, -0.06], [0.065, 0.42, 0], 0.06, m.charcoal)
  cylinder(g, 0, 0.62, 0, 0.145, 0.19, 0.5, coat, 9)
  cylinder(g, 0, 1.01, 0, 0.117, 0.1, 0.21, skin, 10)
  cylinder(g, 0, 1.12, 0, 0.098, 0.128, 0.1, m.darkwood, 10)
  rod(g, [-0.14, 0.79, 0], [-0.19, 0.49, 0.035], 0.06, coat)
  rod(g, [0.14, 0.79, 0], [0.22, 0.66, 0.12], 0.055, coat)
  if (umbrella) {
    rod(g, [0.2, 0.65, 0.12], [0.2, 1.52, 0.12], 0.02, m.bamboo)
    const top = group(g, 0.2, 1.47, 0.12)
    top.rotation.z = rand(-0.18, 0.18)
    canopy(top)
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      rod(
        top,
        [0.035 * Math.cos(a), 0.192, 0.035 * Math.sin(a)],
        [0.59 * Math.cos(a), -0.008, 0.59 * Math.sin(a)],
        0.008,
        m.bamboo,
        4,
      )
    }
    cylinder(top, 0, 0.22, 0, 0.025, 0.04, 0.08, m.wood, 8)
  }
  for (const dx of [-0.085, 0.085]) box(g, dx, 0.06, 0.049, 0.14, 0.093, 0.22, m.charcoal)
  box(g, 0, 0.48, 0.006, 0.28, 0.052, 0.24, m.wood)
  return g
}
export function buildBridge(p: G) {
  const g = group(p, 1.1, 0.06, 4.08)
  g.rotation.y = 0.82
  const L = 4.34,
    R = 2.32
  const top = (x: number) => 0.43 + 1.72 * Math.cos((Math.min(1, Math.abs(x) / L) * Math.PI) / 2),
    under = (x: number) => 0.01 + 1.66 * Math.sqrt(Math.max(0, 1 - (x / R) ** 2))
  const outline: number[][] = []
  for (let i = 0; i <= 48; i++) {
    const x = -L + (2 * L * i) / 48
    outline.push([x, top(x)])
  }
  outline.push([L, -0.3], [R, -0.3])
  for (let i = 0; i <= 48; i++) {
    const x = R - (2 * R * i) / 48
    outline.push([x, under(x)])
  }
  outline.push([-R, -0.3], [-L, -0.3])
  solid(g, outline, 1.43, m.stone2).position.z = -0.715
  for (const side of [-1, 1]) {
    const zz = side * 0.725
    for (let i = 0; i < 21; i++) {
      const a = (Math.PI * i) / 21 + 0.008,
        b = (Math.PI * (i + 1)) / 21 - 0.008
      const pts = [
        [R * Math.cos(a), 1.66 * Math.sin(a)],
        [R * Math.cos(b), 1.66 * Math.sin(b)],
        [(R + 0.28) * Math.cos(b), 1.96 * Math.sin(b)],
        [(R + 0.28) * Math.cos(a), 1.96 * Math.sin(a)],
      ]
      solid(g, pts, 0.055, pick([m.stone, m.stone, m.stone2])).position.z = zz - 0.025
    }
    for (let r = 0; r < 3; r++) {
      const n = 22
      for (let k = 0; k < n; k++) {
        const a = -L + (k * 2 * L) / n + 0.015,
          b = a + (2 * L) / n - 0.033
        const foot = (x: number) =>
          Math.abs(x) < R + 0.28 ? 1.94 * Math.sqrt(Math.max(0, 1 - (x / (R + 0.28)) ** 2)) : 0.012
        const yAt = (x: number, v: number) => foot(x) + Math.max(0.015, top(x) - foot(x) - 0.05) * v
        const q = (r + 0.04) / 3,
          t = (r + 0.92) / 3
        const stone = solid(
          g,
          [
            [a, yAt(a, q)],
            [b, yAt(b, q)],
            [b, yAt(b, t)],
            [a, yAt(a, t)],
          ],
          0.038,
          pick([m.stone2, m.stone, m.stone2]),
        )
        stone.position.z = zz + (side > 0 ? 0.042 : -0.077)
      }
    }
    for (let k = 0; k <= 12; k++) {
      const x = -L + (k * L) / 6,
        y = top(x)
      box(g, x, y + 0.32, zz, 0.15, 0.69, 0.17, m.stone)
      cylinder(g, x, y + 0.71, zz, 0.055, 0.12, 0.12, m.stone, 8)
      if (k < 12) {
        const nx = x + L / 6
        beam(g, [x, y + 0.55, zz], [nx, top(nx) + 0.55, zz], 0.12, 0.13, m.stone)
        beam(g, [x, y + 0.19, zz], [nx, top(nx) + 0.19, zz], 0.1, 0.1, m.stone2)
      }
    }
  }
  for (let i = 0; i < 33; i++) {
    const x = -L + ((i + 0.5) * 2 * L) / 33
    box(g, x, top(x) + 0.002, 0, (2 * L) / 33 + 0.004, 0.075, 1.49, pick([m.stone, m.stone2, m.stone]))
  }
  person(g, -0.78, top(-0.78) + 0.06, -0.18, true, 0.8)
  person(g, 1.15, top(1.15) + 0.06, 0.18, true, 0.73)
}
export function buildTown(p: G) {
  box(p, 0, -0.278, 4.01, 33.98, 0.22, 4.05, m.darkstone)
  // Front and rear quays frame an open channel cut through the town.
  for (const [z, d] of [
    [-2.74, 9.48],
    [6.76, 1.48],
  ]) {
    box(p, 0, 0.01, z, 34, 0.7, d, m.darkstone)
    for (let j = 0; j < Math.ceil(d / 0.53); j++) {
      let x = -17
      const rows = Math.ceil(d / 0.53)
      while (x < 16.99) {
        const w = Math.min(17 - x, rand(0.66, 1.47))
        box(
          p,
          x + w * 0.5,
          0.383,
          z - d / 2 + ((j + 0.5) * d) / rows,
          w - 0.009,
          0.06,
          d / rows - 0.012,
          pick([m.stone, m.stone, m.stone2]),
        )
        x += w
      }
    }
  }
  for (const z of [2.02, 5.99]) {
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 33; i++) {
        const w = 34 / 33
        box(p, -17 + (i + 0.5) * w, 0.08 - j * 0.253, z, w - 0.022, 0.249, 0.21, pick(stoneMat))
      }
    for (let k = 0; k < 28; k++)
      box(p, -17 + ((k + 0.5) * 34) / 28, 0.41, z, 34 / 28 - 0.02, 0.12, 0.35, m.stone)
  }
  house(p, -13.4, -1.0, 4.8, 3.0, 2.55, 0)
  house(p, -7.86, -0.95, 5.45, 3.5, 3.62, 1)
  house(p, -2.85, -0.92, 3.65, 2.87, 2.58, 3, true)
  house(p, 2.12, -1.38, 4.72, 3.21, 3.77, 0)
  house(p, 7.07, -0.98, 4.35, 3.31, 2.88, 2, false)
  house(p, 12.47, -1.46, 4.45, 3.15, 3.3, 4)
  for (const [x, w, h] of [
    [-14, 4.4, 3.43],
    [-9.35, 3.7, 3.08],
    [-2.25, 4.6, 3.47],
    [5.6, 4.1, 3.25],
    [13.65, 4.5, 3.6],
  ])
    house(p, x, -4.05, w, 2.5, h, 0, false)
  for (const [x, w] of [
    [-12, 6],
    [-7, 3],
    [10.8, 6.6],
    [-2.5, 3.7],
  ]) {
    box(p, x, 0.43, 2.29, w, 0.13, 0.85, m.wood)
    for (let j = 0; j < Math.floor(w / 0.19); j++)
      box(p, x - w / 2 + j * 0.19, 0.507, 2.29, 0.026, 0.017, 0.82, m.darkwood)
    for (const a of [-0.45, 0.45]) cylinder(p, x + w * a, 0.01, 2.56, 0.1, 0.12, 0.94, m.wood)
    fence(p, x, 2.67, w, 0.49)
  }
  for (const [x, z] of [
    [-12.35, 1.29],
    [-9.2, 1.32],
    [-5.6, 1.34],
    [2, 1.01],
    [7.94, 1.38],
    [11.8, 1.21],
    [-7.8, 6.78],
    [7.7, 6.74],
    [13.8, 6.6],
  ]) {
    const walker = moveable(person(p, x, 0.43, z, true, rand(0.71, 0.9)))
    pack(walker)
    walkers.push({ g: walker, x, phase: rand(0, 6.28) })
  }
  for (const x of [-15.7, -12.4, -9.1, -5.5, 1.9, 5.4, 9, 12.6, 15.8]) {
    box(p, x, 0.55, 6.04, 0.2, 0.4, 0.19, m.stone2)
  }
  for (const [x, w] of [
    [-12.65, 5.75],
    [7.2, 4.3],
  ]) {
    for (const k of [-1, 1]) box(p, x + (k * w) / 2, 0.73, 7.16, 0.15, 0.69, 0.15, m.stone)
    fence(p, x, 7.16, w, 0.42, false)
  }
  buildBridge(p)
}
export function townMotion(t: number) {
  walkers.forEach(({ g, x, phase }) => {
    g.position.x = x + 0.55 * Math.sin(t * 0.18 + phase)
    g.position.y = 0.435 + 0.009 * Math.cos(t * 2.7 + phase)
  })
  flags.forEach((f, i) => {
    f.rotation.z = 0.055 * Math.sin(t * 1.5 + i)
    f.rotation.y = -0.27 + 0.14 * Math.sin(t * 1.2 + i)
  })
  steam.forEach((s, i) => {
    s.position.y = 1.08 + ((t * 0.22 + i * 0.19) % 0.58)
    s.rotation.z = 0.17 * Math.sin(t + i)
  })
}
const woven = new T.MeshStandardMaterial({
  map: canvasTex(128, 128, (c) => {
    c.fillStyle = '#534b37'
    c.fillRect(0, 0, 128, 128)
    for (let i = 0; i < 128; i += 4) {
      c.fillStyle = i % 8 ? '#76664c' : '#665b43'
      c.fillRect(i, 0, 1, 128)
      c.fillStyle = '#3f4032'
      c.fillRect(0, i, 128, 1)
    }
  }),
  side: T.DoubleSide,
})
export function boat(p: G) {
  const g = moveable(group(p)),
    L = 3.68
  const pos: number[] = [],
    idx: number[] = []
  for (let i = 0; i <= 20; i++) {
    const t = i / 10 - 1,
      x = (t * L) / 2,
      w = 0.55 * (1 - Math.pow(Math.abs(t), 2.4)) + 0.012,
      y = 0.12 + 0.23 * Math.pow(Math.abs(t), 3)
    for (const [z, yy] of [
      [-w, y],
      [-w * 0.57, -0.13],
      [w * 0.57, -0.13],
      [w, y],
    ])
      pos.push(x, yy, z)
    if (i)
      for (let k = 0; k < 3; k++) {
        const a = i * 4 + k
        idx.push(a - 4, a, a + 1, a - 4, a + 1, a - 3)
      }
  }
  const hull = mesh(g, geo(pos, idx), m.darkwood)
  hull.material.side = T.DoubleSide
  for (const d of [-1, 1]) {
    const pts: P[] = []
    for (let i = 0; i <= 12; i++) {
      const t = i / 6 - 1
      pts.push([(t * L) / 2, 0.14 + 0.23 * Math.abs(t) ** 3, d * (0.55 * (1 - Math.abs(t) ** 2.4) + 0.012)])
    }
    curved(g, pts, 0.053, m.lightwood, 20)
  }
  for (let k = -6; k <= 6; k++)
    box(g, k * 0.23, 0.055, 0, 0.21, 0.065, 1.01 * (1 - Math.abs(k / 7.7) ** 2), m.wood)
  for (let k = 0; k < 2; k++) {
    const x = -0.94 + k * 0.97
    const pos: number[] = [],
      id: number[] = []
    for (let a = 0; a <= 12; a++) {
      const ang = (Math.PI * a) / 12
      for (const dx of [0, 0.93]) pos.push(x + dx, 0.15 + 0.67 * Math.sin(ang), 0.54 * Math.cos(ang))
      if (a) {
        const n = a * 2
        id.push(n - 2, n - 1, n + 1, n - 2, n + 1, n)
      }
    }
    const uv: number[] = []
    for (let a = 0; a <= 12; a++) {
      uv.push(0, a / 12, 1, a / 12)
    }
    mesh(g, geo(pos, id, uv), woven)
    for (const dx of [0, 0.46, 0.93]) {
      const pts: P[] = []
      for (let a = 0; a <= 10; a++) {
        const aa = (Math.PI * a) / 10
        pts.push([x + dx, 0.15 + 0.685 * Math.sin(aa), 0.55 * Math.cos(aa)])
      }
      curved(g, pts, 0.026, m.bamboo, 12)
    }
  }
  const rower = moveable(person(g, -1.27, 0.1, 0, false, 0.74))
  cylinder(rower, 0, 1.23, 0, 0.025, 0.29, 0.18, m.bamboo, 12)
  const oar = moveable(group(g, -1.25, 0.56, 0.2))
  rod(oar, [0.3, 0.21, -0.08], [-0.94, -0.42, 0.75], 0.028, m.bamboo)
  beam(oar, [-0.82, -0.35, 0.7], [-1.13, -0.5, 0.87], 0.105, 0.045, m.lightwood)
  lantern(g, 1.33, 0.48, 0, 0.18)
  pack(g)
  return { g, rower, oar }
}
