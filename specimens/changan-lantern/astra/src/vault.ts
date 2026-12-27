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
  rod,
  beam,
  ring,
  customGeo,
  rand,
  paint,
  bake,
  mobile,
  label,
  lamp,
  line,
  glow,
} from './craft'

export const HALF = 17.4,
  DEPTH = 8.55
function slab(p: T.Group, y: number, w: number, d: number, h: number, cut: number, m: T.Material) {
  const s = new T.Shape()
  const coords = [
    [-w / 2 + cut, -d / 2],
    [w / 2 - cut, -d / 2],
    [w / 2, -d / 2 + cut],
    [w / 2, d / 2 - cut],
    [w / 2 - cut, d / 2],
    [-w / 2 + cut, d / 2],
    [-w / 2, d / 2 - cut],
    [-w / 2, -d / 2 + cut],
  ]
  coords.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)))
  s.closePath()
  const geom = new T.ExtrudeGeometry(s, {
    depth: h,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.065,
    bevelThickness: 0.06,
  })
  geom.rotateX(-Math.PI / 2)
  mesh(p, geom, m, 0, y, 0)
}
function brickArch(
  p: T.Group,
  cx: number,
  cy: number,
  z: number,
  r: number,
  rad: number,
  mats: T.Material[],
) {
  for (let i = 0; i < 17; i++) {
    const a = (i * Math.PI) / 17 + 0.007,
      b = ((i + 1) * Math.PI) / 17 - 0.007,
      s = new T.Shape()
    const point = (angle: number, r: number) =>
      [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r] as const
    s.moveTo(...point(a, r))
    s.lineTo(...point(a, r + rad))
    s.lineTo(...point(b, r + rad))
    s.lineTo(...point(b, r))
    s.closePath()
    mesh(
      p,
      new T.ExtrudeGeometry(s, {
        depth: 0.32,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.016,
        bevelThickness: 0.02,
      }),
      mats[i % mats.length],
      0,
      0,
      z,
    )
  }
}
function gear(p: T.Group, x: number, y: number, z: number, n: number, module: number, mat: T.Material) {
  const g = mobile(group(p, x, y, z)),
    r = (n * module) / 2,
    tooth = module * 0.86
  const shape = new T.Shape()
  let index = 0
  for (let i = 0; i < n; i++)
    for (const [frac, rad] of [
      [-0.5, r - tooth],
      [-0.31, r - tooth],
      [-0.2, r + tooth],
      [0.18, r + tooth],
      [0.32, r - tooth],
    ]) {
      const angle = ((i + frac) * TAU) / n,
        px = Math.cos(angle) * rad,
        py = Math.sin(angle) * rad
      if (index++ === 0) shape.moveTo(px, py)
      else shape.lineTo(px, py)
    }
  shape.closePath()
  const hole = new T.Path()
  hole.absarc(0, 0, r * 0.73, 0, TAU, true)
  shape.holes.push(hole)
  mesh(
    g,
    new T.ExtrudeGeometry(shape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelThickness: 0.029,
      bevelSize: 0.03,
    }),
    mat,
    0,
    0,
    -0.14,
  )
  for (let k = 0; k < 6; k++) {
    const a = (k * TAU) / 6
    beam(g, V(0, 0, 0), V(r * 0.82 * Math.cos(a), r * 0.82 * Math.sin(a), 0), r * 0.14, mat, 0.22)
  }
  rod(g, V(0, 0, -0.38), V(0, 0, 0.38), r * 0.22, M.bronze)
  rod(g, V(0, 0, 0.37), V(0, 0, 0.48), r * 0.12, M.gold)
  ring(g, 0, 0, 0.17, r * 0.79, 0.034, M.gold)
  bake(g)
  return g
}
export function makeVault(p: T.Group) {
  const width = HALF * 2,
    depth = DEPTH * 2
  for (const x of [-14.8, 14.8])
    for (const z of [-6.4, 6.4]) {
      box(p, x, -7.15, z, 2.65, 0.4, 2.15, M.rose)
      box(p, x, -7.35, z, 2.83, 0.13, 2.29, M.bronze)
    }
  slab(p, -7.03, width + 0.8, depth + 0.72, 0.25, 0.67, M.rose)
  slab(p, -6.82, width + 0.57, depth + 0.52, 0.08, 0.6, M.oldgold)
  slab(p, -6.67, width + 0.35, depth + 0.36, 0.69, 0.53, M.rose)
  slab(p, -6.04, width + 0.48, depth + 0.42, 0.066, 0.55, M.gold)
  slab(p, -5.94, width + 0.15, depth + 0.15, 0.17, 0.51, M.shadeStone)
  for (let i = -16; i < 17; i++) {
    box(p, i, -6.36, DEPTH + 0.2, 0.085, 0.32, 0.06, M.bronze).rotation.z = Math.PI / 4
  }
  label(p, '曲 江 水 运 机 关', 1.4, -6.38, DEPTH + 0.26, 5.6, 0.5, '#3c3029', '#dcb975')
  // The masonry gallery sits behind a narrow mill race and its stone towpath.
  for (const z of [3.02, 6.89]) {
    box(p, 0, -5.56, z, 33.35, 0.32, 0.34, M.shadeStone)
    for (let k = 0; k < 24; k++)
      box(p, -16.1 + k * 1.39, -5.36, z, 1.36, 0.1, 0.44, k % 4 ? M.stone : M.brick)
  }
  for (const z of [1.98, 7.63]) {
    box(p, 0, -5.52, z, 33.0, 0.32, z > 7 ? 1.06 : 1.68, M.brick)
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 22; i++)
        box(
          p,
          -15.81 + i * 1.5 + (j % 2) * 0.19,
          -5.32,
          z + (j - 0.5) * 0.53,
          1.46,
          0.1,
          0.53,
          i % 3 ? M.shadeStone : M.brick,
        )
  }
  const stones = [M.brick, M.shadeStone, paint('#897966'), paint('#685f56')]
  box(p, 0, -2.96, -2.7, width - 0.6, 5.55, 0.7, M.ink)
  for (let j = 0; j < 10; j++)
    for (let i = 0; i < 22; i++) {
      const x = -17 + i * 1.64 + (j % 2) * 0.82
      if (x > 16.85) continue
      box(p, x, -5.49 + j * 0.56, -2.3, 1.61, 0.53, 0.08, stones[Math.floor(rand() * stones.length)])
    }
  for (let i = 0; i < 5; i++) {
    const x = -13.6 + i * 6.8
    box(p, x, -4.16, -2.17, 4.2, 2.9, 0.13, M.dark)
    const opening = cyl(p, x, -2.78, -2.11, 2.09, 2.09, 0.16, M.dark, 40)
    opening.rotation.x = Math.PI / 2
    brickArch(p, x, -2.78, -2.0, 2.1, 0.41, stones)
    for (const s of [-1, 1])
      for (let j = 0; j < 5; j++)
        box(p, x + s * 2.29, -5.48 + j * 0.58, -1.82, 0.44, 0.55, 0.43, stones[j % 4])
  }
  // Front mullions leave the waterwheel and the exposed gearing unobstructed.
  for (const x of [-16.65, -8.9, 6.8, 16.65])
    for (const z of [-7.68, 7.86]) {
      box(p, x, -3.02, z, 0.53, 5.55, 0.64, M.rose)
      box(p, x, -3, z + 0.34, 0.075, 5.26, 0.07, M.oldgold)
      for (const y of [-5.57, -0.49]) {
        box(p, x, y, z, 0.85, 0.26, 0.92, M.bronze)
        box(p, x, y + 0.16, z, 0.72, 0.12, 0.81, M.gold)
      }
      for (const s of [-1, 1]) beam(p, V(x, -1.58, z), V(x + s * 1.17, -0.45, z), 0.16, M.wood)
    }
  for (const z of [-7.84, 7.9]) {
    box(p, 0, -0.43, z, width - 0.32, 0.47, 0.62, M.rose)
    box(p, 0, -0.26, z, width - 0.14, 0.08, 0.69, M.gold)
  }
  for (const x of [-16.8, 16.8]) {
    box(p, x, -0.42, 0, 0.64, 0.48, depth - 0.45, M.rose)
    box(p, x, -0.24, 0, 0.72, 0.07, depth - 0.42, M.gold)
  }
  const glass = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { tint: { value: new T.Color('#6aa5ac') } },
    vertexShader: `varying vec3 N;varying vec3 E;void main(){vec4 p=modelViewMatrix*vec4(position,1.0);N=normalMatrix*normal;E=-p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec3 N;varying vec3 E;uniform vec3 tint;void main(){float f=1.0-abs(dot(normalize(N),normalize(E)));gl_FragColor=vec4(tint,0.012+0.12*pow(max(f,1e-5),3.0));}`,
  })
  mesh(p, new T.PlaneGeometry(width - 0.8, 5.55), glass, 0, -3.04, 8.18)
  for (const s of [-1, 1]) {
    mesh(p, new T.PlaneGeometry(depth - 0.65, 5.55), glass, s * 17.04, -3.04, 0).rotation.y = Math.PI / 2
  }
  const wheel = mobile(group(p, -5.4, -3.06, 5.24)),
    R = 2.57
  for (const z of [-0.52, 0.52]) {
    ring(wheel, 0, 0, z, R - 0.21, 0.156, M.wood, 56)
    ring(wheel, 0, 0, z, R - 0.39, 0.061, M.gold, 56)
    ring(wheel, 0, 0, z, R * 0.76, 0.065, M.bronze)
    for (let j = 0; j < 16; j++) {
      const a = (j * TAU) / 16,
        q = V(Math.cos(a), Math.sin(a), 0)
      beam(
        wheel,
        V(0, 0, z),
        q
          .clone()
          .multiplyScalar(R - 0.25)
          .setZ(z),
        0.145,
        j % 2 ? M.bronze : M.wood,
        0.18,
      )
      ball(wheel, q.x * (R - 0.23), q.y * (R - 0.23), z + 0.13, 0.065, 0.065, 0.045, M.gold)
    }
  }
  for (let k = 0; k < 24; k++) {
    const a = (k * TAU) / 24,
      q = V(Math.cos(a), Math.sin(a), 0)
    const paddle = box(wheel, q.x * (R - 0.075), q.y * (R - 0.075), 0, 0.37, 0.16, 1.42, M.wood)
    paddle.rotation.z = a + 0.32
    const lip = box(wheel, q.x * (R + 0.07), q.y * (R + 0.07), 0, 0.081, 0.17, 1.45, M.oldgold)
    lip.rotation.z = a
  }
  rod(wheel, V(0, 0, -1.4), V(0, 0, 1.26), 0.34, M.bronze)
  rod(wheel, V(0, 0, 0.76), V(0, 0, 1.32), 0.2, M.gold)
  bake(wheel)
  // Common pitch module makes the center distances equal the sum of pitch radii.
  const mod = 0.155,
    counts = [24, 14, 28, 16, 22],
    gears: T.Group[] = []
  let x = -5.4
  for (let i = 0; i < counts.length; i++) {
    if (i) x += ((counts[i - 1] + counts[i]) * mod) / 2
    gears.push(gear(p, x, -3.06, 4.01, counts[i], mod, i % 2 ? M.oldgold : M.bronze))
    for (const z of [2.6, 3.3]) {
      box(p, x, -4.56, z, 0.43, 2.25, 0.41, M.wood)
      box(p, x, -5.65, z, 1.1, 0.15, 0.91, M.bronze)
    }
    rod(p, V(x, -3.06, 2.11), V(x, -3.06, 4.54), 0.16, M.gold)
  }
  const shaft = mobile(group(p, -1.25, -3.06, -3.55))
  cyl(shaft, 0, 1.53, 0, 0.17, 0.2, 3.15, M.bronze, 16)
  for (let j = 0; j < 6; j++) cyl(shaft, 0, j * 0.54, 0, 0.26, 0.26, 0.085, M.gold, 16)
  const crown = (g: T.Group) => {
    cyl(g, 0, 0, 0, 0.94, 0.69, 0.26, M.bronze, 32)
    for (let j = 0; j < 20; j++) {
      const a = (j * TAU) / 20
      const tooth = box(g, Math.cos(a) * 0.85, 0.15, Math.sin(a) * 0.85, 0.2, 0.25, 0.12, M.gold)
      tooth.rotation.y = -a
    }
  }
  crown(shaft)
  bake(shaft)
  const takeoff = mobile(group(p, gears[1].position.x, -3.06, -3.55))
  takeoff.rotation.x = Math.PI / 2
  crown(takeoff)
  bake(takeoff)
  rod(p, V(gears[1].position.x, -3.06, -3.56), V(gears[1].position.x, -3.06, 3.4), 0.14, M.bronze)
  // Wooden pentrough and overshot spillway.
  for (const z of [4.6, 5.91]) {
    box(p, -10.9, -0.85, z, 9.0, 0.46, 0.16, M.wood)
    box(p, -10.9, -0.6, z, 9, 0.06, 0.18, M.oldgold)
  }
  box(p, -10.9, -0.96, 5.25, 9.0, 0.16, 1.36, M.teal)
  const drops: T.Mesh[] = []
  const aqua = glow('#6eaf92')
  for (let k = 0; k < 9; k++) {
    const z = 4.71 + k * 0.14
    const q = line(
      p,
      [V(-6.38, -0.78, z), V(-5.91, -0.82, z), V(-5.61, -1.28, z), V(-5.51, -1.79, z)],
      0.04,
      aqua,
    )
    q.userData.keep = true
    drops.push(q)
  }
  for (const x of [-14, -8.5, 1.3, 8.4, 14.5]) {
    box(p, x, -2.66, -1.02, 0.47, 0.19, 1.14, M.bronze)
    lamp(p, x, -2.29, -0.67, 0.38)
    lamp(p, x, -1.26, 7.53, 0.24)
    cyl(p, x, -1.91, -0.67, 0.23, 0.39, 0.11, M.bronze, 8)
    rod(p, V(x, -1.9, -0.67), V(x, -1.6, -1.87), 0.052, M.bronze)
  }
  // Slatted maintenance gantry and brass-rimmed stone portals at either end.
  for (const sign of [-1, 1]) {
    const g = group(p, sign * 16.64, -0.02, 0)
    g.rotation.y = (-sign * Math.PI) / 2
    box(g, 0, -5.31, 0, 14.9, 0.78, 0.45, M.rose)
    for (const zz of [-4.08, 2.7]) {
      brickArch(g, zz, -3.41, 0, 1.61, 0.35, stones)
      for (const a of [-1, 1])
        for (let k = 0; k < 3; k++)
          box(g, zz + a * 1.78, -4.82 + k * 0.51, 0.14, 0.38, 0.48, 0.43, stones[k])
    }
    for (const zz of [-6.77, -0.81, 6.57]) {
      box(g, zz, -3.1, 0.17, 0.27, 5.12, 0.29, M.wood)
      box(g, zz, -1.18, 0.17, 0.43, 0.16, 0.43, M.oldgold)
    }
  }
  for (const x of [-12.5, -9.5, 9.7, 13.3]) {
    const z = 1.25
    box(p, x, -4.65, z, 0.13, 1.3, 0.13, M.bronze)
    ball(p, x, -3.93, z, 0.1, 0.11, 0.1, M.oldgold)
  }
  beam(p, V(-12.5, -4.02, 1.25), V(-9.5, -4.02, 1.25), 0.062, M.oldgold)
  beam(p, V(9.7, -4.02, 1.25), V(13.3, -4.02, 1.25), 0.062, M.oldgold)

  for (const x of [-13.7, 11.7, 14.3]) {
    for (const z of [-1.1, 3.1]) {
      cyl(p, x, -5.22, z, 0.49, 0.45, 0.99, M.wood, 12)
      for (const dy of [-0.31, 0.31]) cyl(p, x, -5.22 + dy, z, 0.49, 0.49, 0.085, M.bronze)
    }
  }
  bake(p)
  return { wheel, gears, counts, shaft, takeoff, drops }
}
