import * as T from 'three'
import {
  M,
  V,
  TAU,
  group,
  mesh,
  box,
  cyl,
  ball,
  beam,
  rod,
  ring,
  lamp,
  line,
  customGeo,
  silkPanel,
  bake,
  mobile,
  label,
  glow,
  canvasTex,
  rand,
  type Parent,
} from './craft'

const oct = (a: number, r: number, y: number) => V(Math.sin(a) * r, y, Math.cos(a) * r)
const panels = [silkPanel(0), silkPanel(1)]
const horsePaper = canvasTex(256, 384, (c) => {
  c.drawImage(panels[1].map!.image, 0, 0)
  c.fillStyle = 'rgba(240,168,82,.32)'
  c.fillRect(19, 54, 218, 275)
  // A paper-cut horse crosses the rotating middle tier.
  c.save()
  c.translate(25, 121)
  c.scale(0.83, 0.83)
  c.fillStyle = '#995332'
  c.beginPath()
  c.moveTo(32, 85)
  c.bezierCurveTo(61, 45, 107, 72, 134, 60)
  c.quadraticCurveTo(159, 44, 164, 17)
  c.lineTo(176, 0)
  c.lineTo(178, 20)
  c.lineTo(188, 8)
  c.lineTo(190, 30)
  c.lineTo(214, 45)
  c.quadraticCurveTo(227, 59, 207, 62)
  c.lineTo(182, 55)
  c.quadraticCurveTo(173, 107, 143, 107)
  c.lineTo(164, 135)
  c.lineTo(194, 126)
  c.lineTo(206, 116)
  c.lineTo(202, 135)
  c.lineTo(162, 148)
  c.lineTo(132, 118)
  c.lineTo(138, 146)
  c.lineTo(161, 165)
  c.lineTo(173, 168)
  c.lineTo(159, 174)
  c.lineTo(126, 151)
  c.lineTo(112, 115)
  c.quadraticCurveTo(86, 129, 61, 105)
  c.lineTo(42, 134)
  c.lineTo(12, 148)
  c.lineTo(2, 145)
  c.lineTo(10, 142)
  c.lineTo(33, 126)
  c.lineTo(42, 99)
  c.lineTo(21, 115)
  c.lineTo(0, 106)
  c.lineTo(-6, 98)
  c.lineTo(19, 102)
  c.lineTo(35, 89)
  c.closePath()
  c.fill()
  c.beginPath()
  c.moveTo(43, 78)
  c.bezierCurveTo(13, 48, 11, 91, -8, 67)
  c.quadraticCurveTo(1, 111, 33, 86)
  c.fill()
  c.strokeStyle = '#f9c476'
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(81, 71)
  c.quadraticCurveTo(90, 113, 113, 100)
  c.lineTo(126, 71)
  c.stroke()
  c.beginPath()
  c.arc(192, 40, 2, 0, TAU)
  c.fillStyle = '#f3be74'
  c.fill()
  c.restore()
})
const horseSilk = new T.MeshBasicMaterial({ map: horsePaper, color: '#ffddb5' })
export const snowRoofs: T.Material[] = [M.tile, M.ridge]
export function octDeck(p: Parent, r: number, y: number, h: number, mat: T.Material, n = 8) {
  const o = cyl(p, 0, y, 0, r, r, h, mat, n)
  o.rotation.y = -Math.PI / n
  return o
}
function roofPoint(
  n: number,
  i: number,
  u: number,
  v: number,
  inner: number,
  outer: number,
  base: number,
  h: number,
) {
  const r = inner + (outer - inner) * v
  const a = oct(((i - 0.5) * TAU) / n, r, 0),
    b = oct(((i + 0.5) * TAU) / n, r, 0)
  const q = a.lerp(b, u)
  q.y = base + h * (1 - v) ** 1.7 + h * 0.35 * Math.abs(2 * u - 1) ** 3.2 * v ** 2.3
  return q
}
export function roof(
  p: T.Group,
  n: number,
  inner: number,
  outer: number,
  base: number,
  h: number,
  rich = true,
) {
  const tiles: T.Matrix4[] = [],
    obj = new T.Object3D(),
    axis = V(0, 1, 0)
  const tileCount = rich ? Math.max(12, Math.round(outer * 5.7)) : 13,
    steps = rich ? 7 : 4
  for (let i = 0; i < n; i++) {
    const pt = (u: number, v: number) => roofPoint(n, i, u, v, inner, outer, base, h)
    const pos: number[] = [],
      idx: number[] = [],
      uv: number[] = []
    for (let j = 0; j <= steps; j++)
      for (let k = 0; k <= tileCount; k++) {
        const point = pt(k / tileCount, j / steps)
        pos.push(...point.toArray())
        uv.push(k / tileCount, j / steps)
        if (j && k) {
          const a = j * (tileCount + 1) + k
          idx.push(a - 1, a - tileCount - 2, a, a, a - tileCount - 2, a - tileCount - 1)
        }
      }
    const surface = mesh(p, customGeo(pos, idx, uv), M.tile)
    surface.material.side = T.DoubleSide
    for (let k = 0; k <= tileCount; k++) {
      let a = pt(k / tileCount, 0)
      for (let j = 1; j <= steps; j++) {
        const b = pt(k / tileCount, j / steps),
          v = b.clone().sub(a)
        const rad = (rich ? 0.042 : 0.033) * (0.56 + (j / steps) * 0.5)
        obj.position.copy(a).lerp(b, 0.5)
        obj.position.y += 0.018
        obj.quaternion.setFromUnitVectors(axis, v.clone().normalize())
        obj.scale.set(rad, v.length() * 1.019, rad)
        obj.updateMatrix()
        tiles.push(obj.matrix.clone())
        a = b
      }
      if (rich && k % 2 === 0) {
        const a = pt(k / tileCount, 0.995)
        ball(p, a.x, a.y - 0.015, a.z, 0.062, 0.061, 0.062, M.oldgold, 7)
      }
    }
    for (const [v, dy, w, mat] of [
      [1, -0.06, 0.085, M.gold],
      [0.968, -0.16, 0.09, M.ox],
      [0.94, -0.23, 0.08, M.teal],
    ] as const) {
      const pts = Array.from({ length: 11 }, (_, k) => pt(k / 10, v).add(V(0, dy, 0)))
      line(p, pts, w, mat)
    }
    const rib = Array.from({ length: 9 }, (_, j) => pt(0, j / 8).add(V(0, 0.1, 0)))
    line(p, rib, rich ? 0.099 : 0.068, M.ridge)
    const tip = pt(0, 1),
      dir = V(tip.x, 0, tip.z).normalize()
    line(
      p,
      [
        tip.clone().addScaledVector(dir, -0.5),
        tip.clone().add(V(0, 0.13, 0)),
        tip
          .clone()
          .addScaledVector(dir, 0.22)
          .add(V(0, 0.38, 0)),
      ],
      0.078,
      M.gold,
    )
    for (let j = 1; j <= (rich ? 4 : 2); j++) {
      const k = pt(0, 1 - j * 0.067)
      ball(p, k.x, k.y + 0.17, k.z, 0.095, 0.135, 0.09, M.oldgold, 7)
    }
    if (rich) {
      rod(p, tip.clone().add(V(0, -0.03, 0)), tip.clone().add(V(0, -0.46, 0)), 0.017, M.gold)
      cyl(p, tip.x, tip.y - 0.52, tip.z, 0.057, 0.125, 0.17, M.oldgold, 8)
      ball(p, tip.x, tip.y - 0.66, tip.z, 0.038, 0.06, 0.038, M.tassel)
    }
  }
  const inst = new T.InstancedMesh(new T.CylinderGeometry(1.08, 0.85, 1, 8), M.ridge, tiles.length)
  tiles.forEach((m, i) => {
    inst.setMatrixAt(i, m)
    const c = 0.78 + rand() * 0.22
    inst.setColorAt(i, new T.Color(c, c * 0.987, c * 0.97))
  })
  inst.computeBoundingSphere()
  p.add(inst)
}
const friezeMap = canvasTex(512, 64, (c) => {
  c.fillStyle = '#284c49'
  c.fillRect(0, 0, 512, 64)
  c.lineWidth = 2
  c.strokeStyle = '#dbad6b'
  c.strokeRect(3, 4, 506, 56)
  for (let j = 0; j < 16; j++) {
    const x = j * 32
    c.beginPath()
    c.moveTo(x, 33)
    c.lineTo(x + 16, 12)
    c.lineTo(x + 32, 33)
    c.lineTo(x + 16, 52)
    c.closePath()
    c.stroke()
    c.fillStyle = '#c99a5d'
    c.beginPath()
    c.arc(x + 16, 32, 3.5, 0, TAU)
    c.fill()
  }
})
const frieze = new T.MeshStandardMaterial({ map: friezeMap, roughness: 0.7, metalness: 0.08 })
function trims(p: T.Group, r: number, y: number, height: number) {
  const ap = r * Math.cos(Math.PI / 8),
    w = 2 * r * Math.sin(Math.PI / 8)
  for (let j = 0; j < 8; j++) {
    const a = (TAU * j) / 8,
      q = mesh(p, new T.PlaneGeometry(w, height), frieze, Math.sin(a) * ap, y, Math.cos(a) * ap)
    q.rotation.y = a
  }
}
function guard(p: T.Group, r: number, y: number, n: number) {
  for (let i = 0; i < 8; i++) {
    const a = oct(((i - 0.5) * TAU) / 8, r, y),
      b = oct(((i + 0.5) * TAU) / 8, r, y)
    for (const h of [0.09, 0.37, 0.62])
      beam(p, a.clone().add(V(0, h, 0)), b.clone().add(V(0, h, 0)), 0.075, h === 0.62 ? M.gold : M.red)
    for (let k = 0; k < n; k++) {
      const v = a.clone().lerp(b, k / n)
      box(p, v.x, y + 0.32, v.z, 0.09, 0.68, 0.09, M.red)
      if (k % 2 === 0) ball(p, v.x, y + 0.7, v.z, 0.068, 0.09, 0.068, M.gold)
    }
  }
}
function hall(p: T.Group, r: number, base: number, h: number, carousel: boolean) {
  const ap = r * Math.cos(Math.PI / 8),
    w = 2 * r * Math.sin(Math.PI / 8)
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8,
      g = group(p, Math.sin(a) * ap, base, Math.cos(a) * ap)
    g.rotation.y = a
    box(g, 0, h * 0.5, 0, w * 0.96, h, 0.14, M.ox)
    for (const s of [-1, 1]) {
      const x = s * w * 0.25
      box(
        g,
        x,
        h * 0.49,
        0.13,
        w * 0.44,
        h * 0.71,
        0.04,
        carousel && s > 0 ? horseSilk : panels[(i + (s > 0 ? 1 : 0)) % 2],
      )
      for (const dx of [-0.216, 0.216])
        box(g, x + w * dx, h * 0.49, 0.17, 0.045, h * 0.74, 0.045, M.gold)
      for (const dy of [0.139, 0.848]) box(g, x, dy * h, 0.175, w * 0.44, 0.06, 0.05, M.bronze)
      // Lattice transoms and lower pierced skirt.
      for (const dy of [0.07, 0.91]) {
        box(g, x, dy * h, 0.15, w * 0.42, 0.055, 0.07, M.gold)
        for (let j = 0; j < 5; j++) {
          const o = box(g, x + (j - 2) * w * 0.076, dy * h + 0.017, 0.17, 0.04, 0.21, 0.04, M.gold)
          o.rotation.z = 0.6
        }
      }
      for (const sign of [-1, 1]) {
        const q = x + sign * w * 0.16
        box(g, q, h * 0.76, 0.2, 0.033, h * 0.17, 0.03, M.bronze)
        box(g, x + sign * w * 0.15, h * 0.8, 0.2, w * 0.12, 0.032, 0.03, M.bronze)
      }
    }
    for (const u of [-0.49, 0]) {
      const x = u * w,
        rp = u === 0 ? 0.09 : 0.15
      cyl(g, x, h * 0.5, 0.2, rp, rp * 1.05, h, M.red, 12)
      for (const dy of [0.05, 0.11, 0.88, 0.96])
        cyl(g, x, h * dy, 0.2, rp * 1.18, rp * 1.18, 0.06, M.gold)
    }
    const bracketY = h + 0.1
    for (let j = -1; j <= 1; j++) {
      const x = j * w * 0.33
      box(g, x, bracketY - 0.12, 0.24, 0.21, 0.34, 0.4, M.teal)
      for (let l = 0; l < 3; l++) {
        box(g, x, bracketY + l * 0.105, 0.24 + l * 0.105, 0.35 + l * 0.2, 0.115, 0.32, M.red)
        for (const s of [-1, 1])
          box(
            g,
            x + s * (0.12 + l * 0.105),
            bracketY + 0.07 + l * 0.105,
            0.24 + l * 0.105,
            0.11,
            0.11,
            0.34,
            M.gold,
          )
      }
    }
    if (carousel) lamp(g, -w * 0.48, 1.12, 0.4, 0.24, true)
  }
}
export function makeTower(parent: T.Group) {
  const t = group(parent, -1.25, 0.02, -3.55)
  octDeck(t, 5.15, 0.25, 0.5, M.lightStone)
  octDeck(t, 4.95, 0.59, 0.2, M.shadeStone)
  octDeck(t, 4.75, 0.79, 0.27, M.red)
  octDeck(t, 4.83, 0.94, 0.09, M.gold)
  trims(t, 4.77, 0.77, 0.24)
  guard(t, 4.53, 1.0, 8)
  hall(t, 3.7, 0.99, 3.23, false)
  roof(t, 8, 2.54, 5.53, 4.6, 1.75)
  for (let i = 0; i < 8; i++) {
    const a = ((i - 0.5) * TAU) / 8,
      v = oct(a, 4.76, 4.26)
    rod(t, v.clone(), v.clone().add(V(0, -0.31, 0)), 0.026, M.bronze)
    lamp(t, v.x, v.y - 0.63, v.z, 0.38, true)
  }
  octDeck(t, 3.92, 6.03, 0.26, M.red)
  octDeck(t, 3.98, 6.2, 0.1, M.gold)
  trims(t, 3.94, 6.04, 0.21)
  guard(t, 3.74, 6.24, 7)
  const carousel = mobile(group(t, 0, 6.22, 0))
  hall(carousel, 2.86, 0, 2.46, true)
  bake(carousel)
  roof(t, 8, 1.96, 4.47, 9.0, 1.61)
  octDeck(t, 2.91, 10.42, 0.22, M.red)
  octDeck(t, 2.97, 10.58, 0.1, M.gold)
  trims(t, 2.93, 10.41, 0.19)
  guard(t, 2.8, 10.6, 5)
  hall(t, 2.13, 10.62, 2.05, false)
  roof(t, 8, 0.63, 3.52, 12.99, 1.66)
  for (let i = 0; i < 8; i++) {
    const a = ((i - 0.5) * TAU) / 8
    const v = oct(a, 2.96, 12.88)
    lamp(t, v.x, v.y - 0.36, v.z, 0.24, true)
  }
  label(t, '上 元 灯 楼', 0, 4.0, 3.89, 2.45, 0.55, '#253f3c', '#ffd188')
  // Formal entrance, scarlet doors, gilt studs and blue-green lintels.
  const entry = group(t, 0, 1.03, 3.84)
  for (const s of [-1, 1]) {
    box(entry, s * 0.42, 0.95, 0, 0.81, 1.9, 0.09, M.ox)
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 4; k++)
        ball(entry, s * (0.15 + j * 0.241), 0.26 + k * 0.38, 0.076, 0.042, 0.042, 0.026, M.oldgold, 7)
  }
  box(entry, 0, 2.04, 0.06, 2.14, 0.17, 0.34, M.teal)
  box(entry, 0, 2.18, 0.07, 2.25, 0.08, 0.43, M.gold)
  for (const x of [-1.02, 1.02]) cyl(entry, x, 1.02, 0.05, 0.11, 0.135, 2.03, M.red)
  const arm = group(t, 0, 16.7, 0)
  octDeck(arm, 1.13, -2.15, 0.23, M.oldgold)
  octDeck(arm, 0.91, -1.99, 0.12, M.gold)
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + 0.4
    const v = oct(a, 0.78, -2)
    line(arm, [v, oct(a, 0.62, -1.72), oct(a, 1.12, -1.3)], 0.11, M.bronze)
    ball(arm, v.x, -2, v.z, 0.2, 0.1, 0.2, M.gold)
  }
  const equator = mobile(group(arm)),
    ecliptic = mobile(group(arm))
  function circle(p: T.Group, r: number, thick: number, rot: Pt3, ticks: boolean) {
    const g = group(p)
    g.rotation.set(...rot)
    for (const z of [-0.064, 0.064]) ring(g, 0, 0, z, r, thick, M.gold, 96)
    if (ticks)
      for (let j = 0; j < 96; j++) {
        const a = (j * TAU) / 96
        const v = box(
          g,
          Math.cos(a) * r,
          Math.sin(a) * r,
          0,
          j % 6 === 0 ? 0.125 : 0.064,
          0.032,
          0.14,
          M.oldgold,
        )
        v.rotation.z = a
      }
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2
      ball(g, r * Math.cos(a), r * Math.sin(a), 0, 0.092, 0.092, 0.092, M.gold)
    }
    return g
  }
  for (let k = 0; k < 4; k++) {
    const a = (k * TAU) / 4,
      v = oct(a, 2.08, -0.03),
      mount = group(arm, v.x, v.y, v.z)
    mount.rotation.y = a
    const medal = cyl(mount, 0, 0, 0, 0.19, 0.19, 0.105, M.bronze, 16)
    medal.rotation.x = Math.PI / 2
    ring(mount, 0, 0, 0.062, 0.173, 0.021, M.gold, 24)
    label(mount, ['午', '酉', '子', '卯'][k], 0, 0.002, 0.073, 0.225, 0.22, '#51432c', '#f0ce87')
  }
  circle(arm, 2.05, 0.043, [0, 0.15, 0], true)
  circle(arm, 2.08, 0.046, [1.18, 0, -0.08], true)
  circle(equator, 1.86, 0.053, [0.55, -0.42, 0.2], true)
  circle(ecliptic, 1.62, 0.057, [1.1, 0.3, 0.7], true)
  circle(ecliptic, 1.45, 0.038, [0, 1.28, 0.23], false)
  const axis = V(0.48, 1, 0.2).normalize()
  rod(arm, axis.clone().multiplyScalar(-2.36), axis.clone().multiplyScalar(2.43), 0.063, M.gold)
  const end = axis.clone().multiplyScalar(2.5)
  const arrow = cyl(arm, end.x, end.y, end.z, 0, 0.155, 0.57, M.gold)
  arrow.quaternion.setFromUnitVectors(V(0, 1, 0), axis)
  ball(arm, 0, 0, 0, 0.5, 0.5, 0.5, glow('#a7d6bb'), 24)
  ring(arm, 0, 0, 0, 0.52, 0.028, M.gold).rotation.x = 0.87
  for (let j = 0; j < 8; j++) {
    const a = (j * TAU) / 8
    const q = oct(a, 0.71, 0)
    ball(arm, q.x, 0, q.z, 0.045, 0.045, 0.045, M.gold)
  }
  cyl(t, 0, 7.62, 0, 0.13, 0.17, 15.32, M.bronze, 12)
  bake(equator)
  bake(ecliptic)
  bake(t)
  return { tower: t, carousel, equator, ecliptic }
}
type Pt3 = [number, number, number]
