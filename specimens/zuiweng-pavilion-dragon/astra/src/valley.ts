import * as T from 'three'
import {
  time,
  V,
  C,
  sin,
  cos,
  PI,
  tau,
  sqrt,
  pow,
  max,
  abs,
  mix,
  smooth,
  noise,
  fbm,
  rand,
  rng,
  stone,
  plain,
  canvas,
  make,
  geo,
  Batch,
  cone,
  Col,
} from './art'
import { gardenLamp } from './pavilion'
export const river = (z: number) =>
  3.18 + 2.26 * sin(0.249 * z - 0.19) - 3.6 * smooth(10, 18, z) + 2.3 * sin(0.18 * z) * smooth(-6, -21, z)
export const width = (z: number) => 3.26 + 0.6 * sin(0.52 * z) + 1.38 * smooth(8, 16, z)
export const level = (z: number) =>
  -0.021 * z +
  0.6 * smooth(-2, -3.3, z) +
  0.84 * smooth(-9, -10.3, z) +
  1.02 * smooth(-16, -17.6, z) +
  1.83 * smooth(-24, -26, z) -
  0.48 * smooth(9.8, 11.15, z)
export function ground(x: number, z: number) {
  let r = abs(x - river(z)),
    k = r - width(z),
    no = fbm(0.31 * x, 0.29 * z)
  let f = abs(x + sin(z * 0.18) * 2) - 10.3
  let side = pow(max(0, f) * 0.102, 1.16) * (3.35 + 11 * fbm(x * 0.08, z * 0.071))
  let t = level(z) - 0.89 + smooth(-1.1, 1, k + no * 1.53 - 0.8) * 1.52 + 0.13 * k + (no - 0.45) * 1.24
  t += side * (0.25 + 0.75 * smooth(0, 8, f))
  let rear = smooth(-9, -25, z)
  t += rear * (1.65 + no * 2.2) * smooth(0.1, 5, k)
  t = mix(t, 1.23 + no * 0.43, smooth(5.97, 4.28, abs(x + 6.15)) * smooth(5.74, 3.42, abs(z)))
  t = mix(t, 2.25 + no * 0.88, smooth(7.6, 4.95, abs(x + 12)) * smooth(5.3, 2.48, abs(z + 9)))
  t = mix(t, 1.54 + no * 0.7, smooth(4.6, 2.4, abs(x - 11.9)) * smooth(4.35, 1.85, abs(z + 5)))
  t = mix(
    t,
    0.45 + 0.18 * no,
    smooth(4, 1.33, abs(z - 7.65 + (x - 5.32) * 0.16)) * smooth(3.65, 1.11, abs(abs(x - 5.32) - 5.68)),
  )
  t = mix(t, 0.376 + no * 0.211, smooth(3.44, 1.9, abs(x + 7.17)) * smooth(3.12, 1.7, abs(z - 6.55)))
  t = mix(t, 0.405 + 0.12 * no, smooth(2.15, 0.69, abs(z - 8.03)) * smooth(5, 2.93, abs(x + 3.37)))
  return t
}
function mountains(scene: T.Scene) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, flatShading: true })
  for (let l = 0; l < 5; l++) {
    let v: number[] = [],
      idx: number[] = [],
      col: number[] = [],
      n = 235,
      m = 53
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        let a = (i / n - 0.5) * 3.74,
          t = j / m,
          r = 38 + 24 * l + 27 * t
        let x = r * sin(a),
          z = -r * cos(a),
          h = fbm(x * 0.059 + 34 * l, z * 0.059 + 23)
        let peak = 0.42 + 0.65 * noise(a * 9 + 109, l) + 0.24 * noise(a * 31, 55 + l)
        let y = -9 + (15 + 7.8 * l) * peak * (0.55 + h) * pow(sin(PI * t), 0.66)
        y += h * 7 * sin(t * PI) + noise(x * 0.37, z * 0.14) * 2.5
        v.push(x, y, z)
        let c = C(l ? 0x395265 : 0x34484b).multiplyScalar(0.5 + h * 0.79 + 0.33 * noise(x * 0.52, z * 0.19))
        col.push(...c.toArray())
        if (i * j) {
          let a = j * (n + 1) + i
          idx.push(a - n - 2, a - n - 1, a, a, a - 1, a - n - 2)
        }
      }
    make(scene, geo(v, idx, [], col), mat, false)
  }
}
function leafTexture(pine = false) {
  let r = rng(pine ? 321 : 968)
  return canvas(512, 512, (g) => {
    for (let i = 0; i < 126; i++) {
      let a = r() * tau,
        d = sqrt(r()) * 0.89,
        x = 256 + 239 * cos(a) * d,
        y = 256 + 196 * sin(a) * d
      for (let j = 0; j < 16; j++) {
        let px = x + (r() - 0.5) * 84,
          py = y + (r() - 0.5) * 79
        g.save()
        g.translate(px, py)
        g.rotate(r() * tau)
        let k = (0.38 + r() * 1.17) * (pine ? 0.8 : 1)
        g.scale(k, k)
        let c = 125 + Math.floor(110 * r() + 16 * (1 - py / 512))
        g.fillStyle = 'rgb(' + c + ',' + c + ',' + c + ')'
        g.beginPath()
        if (pine) {
          g.moveTo(-27, 2)
          g.lineTo(25, -3)
          g.lineTo(4, 4)
        } else {
          for (let t = 0; t < 14; t++) {
            let u = (t * PI) / 7,
              f = t % 2 ? 6 : 13 + 5 * r()
            g.lineTo(f * cos(u), f * sin(u))
          }
        }
        g.fill()
        g.restore()
      }
    }
  })
}
function spray(pine: boolean) {
  let v: number[] = [],
    idx: number[] = [],
    col: number[] = [],
    uv: number[] = []
  for (let i = 0; i < 13; i++) {
    let a = i * 2.4,
      h = (i / 13) * 1.55 - 0.83,
      size = 0.93 * sqrt(1 - h * h),
      tilt = (i % 3) * 0.49 + 0.34
    for (let [u, w] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      let x = size * u,
        z = w * sin(tilt) * size + 0.23,
        y = h + w * cos(tilt) * size
      v.push(cos(a) * x - sin(a) * z, y, sin(a) * x + cos(a) * z)
      uv.push(0.5 + u * 0.5, 0.5 + w * 0.5)
      let l = 0.71 + 0.25 * y
      col.push(l, l, l)
    }
    let b = i * 4
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3)
  }
  let g = geo(v, idx, uv, col)
  let normal = g.getAttribute('normal'),
    p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    let u = V(p.getX(i) * 0.52, 1, p.getZ(i) * 0.52).normalize()
    normal.setXYZ(i, u.x, u.y, u.z)
  }
  let m = new T.MeshLambertMaterial({
    map: leafTexture(pine),
    side: T.DoubleSide,
    alphaTest: 0.48,
    vertexColors: true,
  })
  m.onBeforeCompile = (s) => {
    s.uniforms.t = time
    s.vertexShader =
      'uniform float t;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 vec3 p=instanceMatrix[3].xyz;
 transformed.x+=.047*sin(t*1.35+p.x*.43+p.z*.94)*max(position.y,0.);
 transformed.z+=.034*cos(t+p.z*.77+position.x)*max(position.y,0.);`,
      )
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal*=faceDirection;',
    )
  }
  return { g, m }
}
function rockMesh() {
  let g = new T.DodecahedronGeometry(1, 1),
    p = g.getAttribute('position'),
    cs = []
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      n = fbm(x * 2 + z, y * 2),
      s = 0.76 + 0.46 * n
    p.setXYZ(i, x * s + y * 0.14, y * s, z * s)
    cs.push(
      ...C(y + n * 0.65 > 1 ? 0x87954b : y > 0.08 ? 0xb2a387 : 0x74685f)
        .multiplyScalar(0.69 + 0.56 * n)
        .toArray(),
    )
  }
  g.setAttribute('color', new T.Float32BufferAttribute(cs, 3))
  g.computeVertexNormals()
  return g
}
export function valley(scene: T.Scene) {
  mountains(scene)
  let v: number[] = [],
    idx: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    n = 219,
    m = 246
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      let x = (i / n - 0.5) * 74,
        z = 28 - (j / m) * 83,
        y = ground(x, z),
        h = noise(0.32 * x, 0.34 * z),
        d = abs(x - river(z))
      v.push(x, y, z)
      uv.push(x * 0.27, z * 0.27)
      let c = C(0x433829)
        .lerp(C(0x888344), h)
        .lerp(C(0x46534a), smooth(12, 20, abs(x)))
      c.lerp(C(0x332f25), smooth(2.2, -0.45, d - width(z)) * 0.67)
      colors.push(...c.toArray())
      if (i * j) {
        let a = j * (n + 1) + i
        idx.push(a - n - 2, a - n - 1, a, a, a - 1, a - n - 2)
      }
    }
  const groundMat = stone.clone()
  groundMat.vertexColors = true
  make(scene, geo(v, idx, uv, colors), groundMat)
  let b = new Batch(scene),
    forest = new Batch(scene),
    rock = rockMesh(),
    leaf = spray(false),
    needles = spray(true)
  const rockAt = (x: number, y: number, z: number, w: number, h: number, d: number, c: Col = 0xffffff) =>
    b.add(
      rock,
      groundMat,
      c,
      V(x, y, z),
      V(w, h, d),
      new T.Quaternion().setFromEuler(new T.Euler(rand() * 0.31, rand() * tau, rand() * 0.19)),
    )
  for (let i = 0; i < 1280; i++) {
    let z = 20 - rand() * 59,
      x = river(z) + (i % 2 ? 1 : -1) * (width(z) + rand() * 1.74 - 0.77)
    let r = 0.11 + rand() ** 3 * 0.92
    if (abs(z - 7.67) < 1.44) r *= 0.3
    rockAt(x, ground(x, z) - 0.055, z, r * (1 + 0.65 * rand()), r * 0.84, r)
  }
  for (let i = 0; i < 89; i++) {
    let z = 18 - rand() * 40,
      x = river(z) + (rand() - 0.5) * width(z) * 1.48
    if (abs(z - 7.64) > 1.45)
      rockAt(x, level(z) - 0.23, z, 0.2 + rand() * 0.61, 0.22 + rand() * 0.31, 0.24 + rand() * 0.34)
  }
  for (let i = 0; i < 690; i++) {
    let x = (i % 2 ? 1 : -1) * (14 + rand() * 15),
      z = 18 - rand() * 62,
      r = 0.46 + rand() ** 2 * 2.17
    if ((x < 0 && x > -18 && z > -14 && z < 6) || (x > 0 && x < 17 && z > -9 && z < 7)) continue
    rockAt(x, ground(x, z) - 0.61, z, r, r * (1 + rand() * 1.55), r * 0.89, 0x9fabae)
  }
  let leafColors = [0xb20e08, 0xfa3010, 0xc71e08, 0xe2360b, 0xff6811, 0xfa9f14, 0xffbc21, 0xe1460a]
  function tree(x: number, z: number, h: number, col: number, pine = false) {
    let y = ground(x, z) - 0.28,
      k = rand() * tau,
      r = h * 0.041,
      lean = cos(k) * h * 0.148
    const p = V(x, y, z),
      q = V(x - lean * 0.34, y + h * 0.28, z + 0.11),
      u = V(x + lean * 0.47, y + h * 0.61, z),
      w = V(x + lean, y + h * 0.95, z + 0.26)
    forest.rod(plain, 0x452616, p, q, r)
    forest.rod(plain, 0x402516, q, u, r * 0.78)
    forest.rod(plain, 0x341e12, u, w, r * 0.65, r * 0.65, cone)
    let close = z > -18 && abs(x) < 19
    let count = close ? (pine ? 16 : 12) : 6
    for (let i = 0; i < count; i++) {
      let a = k + 2.4 * i,
        t = (i + 1) / count,
        d = (0.12 + 0.33 * rand()) * h * sqrt(1 - t),
        end = V(
          x + cos(a) * d + lean * t,
          y + h * (0.51 + t * 0.49 + 0.17 * (rand() - 0.5)),
          z + sin(a) * d,
        )
      let mid = q.clone().lerp(w, t * 0.73)
      if (close || i % 2 === 0) {
        let joint = end.clone().lerp(mid, 0.4)
        joint.y -= 0.11 * h
        forest.rod(plain, 0x351e10, mid, joint, r * 0.42)
        forest.rod(plain, 0x352013, joint, end, r * 0.365, r * 0.365, cone)
      }
      let { g, m } = pine ? needles : leaf
      let color = C(col).multiplyScalar((0.51 + t * 0.74) * (0.8 + 0.48 * rand()))
      let size = (0.127 + 0.152 * rand()) * h * (close ? 1 : 1.31)
      if (pine) size *= 1.05 - t * 0.29
      forest.add(
        g,
        m,
        color,
        end,
        V(size, size * (pine ? 0.38 : 0.76), size * 0.92),
        new T.Quaternion().setFromEuler(new T.Euler(rand() * 0.41, rand() * 6.28, 0.3 - rand() * 0.6)),
      )
    }
  }
  for (let i = 0; i < 1250; i++) {
    let x = (rand() - 0.5) * 59,
      z = 19 - rand() * 63,
      pine = rand() < (z < -20 ? 0.65 : 0.26),
      y = ground(x, z)
    if (
      y > 20 ||
      abs(x - river(z)) < width(z) + 0.85 ||
      (x < 0 && x > -18 && z > -13.4 && z < 9.5) ||
      (x > 7 && x < 15.6 && z > -8 && z < 1) ||
      (z > 2 && x > -10 && x < 14) ||
      (z > 9 && abs(x) < 14.5)
    )
      continue
    if (z > 0 && abs(x) < 17 && rand() < 0.64) continue
    tree(x, z, 2.2 + rand() * 4.16, pine ? 0x234236 : leafColors[Math.floor(rand() * 8)], pine)
  }
  for (let [x, z, h, c, pine] of [
    [-12.8, 4.6, 5.39, 0xeb1b08],
    [-13.3, 5, 7.3, 0xff6e0b],
    [-10.7, 8.9, 4.21, 0xd71f0a],
    [-13.4, -4.7, 8.5, 0x28413b, 1],
    [-8.65, -5.6, 4.6, 0xff9512],
    [-2.4, -5.6, 4.07, 0xc72209],
    [12.7, 4.22, 5.1, 0xfd4608],
    [14.56, 3, 6.9, 0x283f30, 1],
    [12.48, 11.3, 4.86, 0xc8230f],
    [-9.97, 13.48, 4.63, 0xf93b03],
  ])
    tree(x, z, h, c, !!pine)
  for (let i = 0; i < 650; i++) {
    let z = rand() * 36 - 19,
      x = river(z) + (i % 2 ? 1 : -1) * (width(z) + 0.55 + rand() * 2),
      s = 0.25 + rand() * 0.66
    if ((x < 0 && z < 8 && z > -5) || abs(z - 7.65) < 1.6) continue
    forest.add(
      leaf.g,
      leaf.m,
      [0x788322, 0xb1350c, 0xc2860b, 0x546420][i % 4],
      V(x, ground(x, z) + 0.12, z),
      V(s, s * 0.74, s),
    )
  }
  for (let i = 0; i < 1320; i++) {
    let x = (rand() - 0.5) * 34,
      z = rand() * 31 - 15
    if (
      abs(x - river(z)) < width(z) + 0.6 ||
      (z < 5 && x < -0.7 && x > -12.1) ||
      (z < 9 && z > 4 && x > -8.35 && x < 0.5) ||
      (abs(z - 7.6) < 1.83 && x > 0 && x < 12.5) ||
      (z < -2 && z > -8 && x > 9 && x < 14)
    )
      continue
    let r = 0.12 + rand() ** 2 * 0.81,
      y = ground(x, z)
    if (i % 3 === 1) rockAt(x, y - 0.1, z, r, r * 0.77, r)
    else
      forest.add(
        leaf.g,
        leaf.m,
        [0x41481e, 0xb3280b, 0xbd860d, 0x6a7b2f, 0x456028][i % 5],
        V(x, y + r * 0.31, z),
        V(r * 1.18, r * 0.91, r),
      )
  }
  for (let j = 0; j < 16; j++) {
    let x = -6.83 + j * 0.437,
      z = 7.51 + 0.72 * sin(j * 0.181)
    for (let i = -1; i <= 1; i++) {
      let q = z + i * 0.48
      b.box(stone, 0x817863, x, ground(x, q) + 0.016, q, 0.438, 0.236, 0.47, 0.028 * rand())
    }
  }
  for (let [x, z, h, c] of [
    [-8.1, 12.35, 3.9, 0xfb8511],
    [-11.43, 10, 5.63, 0xc81404],
    [-14.55, 13, 4.33, 0xf99810],
    [-12.86, 15, 4.71, 0xd82b08],
    [-10.41, 15.46, 4.78, 0x981b05],
    [10.13, 13, 3.62, 0xf5990c],
    [15, 7, 6.45, 0xd72f05],
    [-0.5, -8.7, 3.23, 0xf04a0b],
    [14, -3, 7, 0xfe9708],
  ])
    tree(x, z, h, c)
  forest.flush()
  for (let i = 0; i < 67; i++) {
    let z = 13.4 - i * 0.438,
      x = river(z) + width(z) + 2.14
    if (z < -2 && z > -7.6) continue
    for (let j = -1; j <= 1; j++) {
      let q = x + 0.58 * j
      b.box(
        stone,
        j === 0 ? 0x99917d : 0x817b67,
        q,
        ground(q, z) + 0.025,
        z,
        0.566,
        0.177,
        0.439,
        0.048 * rand(),
      )
    }
    if (i % 8 === 1 && abs(z - 7.6) > 1.8) gardenLamp(scene, b, x - 1.03, ground(x - 1.03, z), z)
  }
  for (let [x, z] of [
    [-1.15, 5.29],
    [-0.89, 8.97],
    [11.2, 7.92],
    [-9.62, 6.42],
    [-3.64, 6.71],
    [-4, 11.13],
  ])
    gardenLamp(scene, b, x, ground(x, z), z)
  b.flush()
}
