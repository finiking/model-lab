import {
  T,
  V,
  PI,
  TAU,
  cos,
  sin,
  smooth,
  clamp,
  group,
  egg,
  tor,
  cyl,
  box,
  std,
  tube,
  wood,
  brass,
  gold,
  trim,
  granite,
  bark,
  Obj,
} from './art'
import { koi, turtle } from './life'
import { rail, stoneLight } from './temple'
export const names = ['金甲功德龟', '摸鱼晒背龟', '锦鲤附体龟', '百岁玄武老龟', '叠罗汉发财龟']
export const blessings = [
  '功德 +1 · 诸事顺遂',
  '带薪发呆 · 稳如老龟',
  '锦鲤附体 · 好运翻倍',
  '镇池之宝 · 大吉大利',
  '双喜临门 · 财源滚滚',
]
const shaft = std(0xd7b450, 0.41, 0.13, wood),
  nodes = std(0x494316, 0.51, 0.18),
  red = std(0xff210a, 0.33, 0, { emissive: 0xb90901 }),
  white = std(0xfff7e5, 0.37, 0, { emissive: 0x66635b })
export function fishing(g: Obj, rings: T.Vector4[]) {
  const fish = Array.from({ length: 16 }, (_, i) => koi(g, i))
  const turtles = Array.from({ length: 11 }, (_, i) => turtle(g, i < 5 ? i : 5))
  const scales = [0.96, 0.88, 0.91, 1.06, 0.88, 0.87, 0.78, 0.88, 0.94, 0.59, 0.77]
  const anchor = V(4.12, 1.29, 5.018),
    rod = group(g)
  box(g, granite, 6.71, -0.402, 6.65, 5.96, 1.49, 3.31)
  box(g, trim, 6.71, 0.358, 6.65, 6.15, 0.12, 3.46)
  rail(g, 3.92, 5.12, 8.9, 5.12, 0.414, 4, 0.63)
  rail(g, 3.92, 5.12, 3.92, 8.26, 0.41, 3, 0.63)
  stoneLight(g, 5.96, 0.416, 5.43, 0.77)
  // A brass fork stands clear of the stone finial and supports the butt.
  cyl(g, brass, 4.12, 1.101, 5.018, 0.031, 0.071, 0.361)
  tube(g, brass, [V(4.067, 1.376, 5.112), V(4.12, 1.248, 5.018), V(4.174, 1.376, 4.924)], 0.024)
  let parts = Array.from({ length: 38 }, (_, i) => {
    let u = i / 38,
      r = 0.017 + 0.051 * (1 - u)
    return cyl(rod, i < 5 ? bark : shaft, 0, 0, 0, r - 0.00133, r, 1, 10)
  })
  let joints = Array.from({ length: 11 }, (_, i) => {
    let p = group(rod),
      r = 0.088 - 0.006 * i
    cyl(p, nodes, 0, 0, 0, r, r, 0.073)
    for (let j of [-1, 1]) cyl(p, gold, 0, j * 0.046, 0, r * 0.93, r * 0.93, 0.023)
    return p
  })
  let bob = group(g)
  const bodyFloat = new T.Mesh(new T.SphereGeometry(0.143, 32, 12, 0, TAU, PI * 0.5, PI * 0.5), white)
  bodyFloat.scale.y = 1.24
  bodyFloat.position.y = 0.033
  bob.add(bodyFloat)
  const dome = new T.Mesh(new T.SphereGeometry(0.143, 32, 12, 0, TAU, 0, PI * 0.5), red)
  dome.position.y = 0.033
  dome.scale.y = 1.22
  bob.add(dome)
  tor(bob, brass, 0, 0.033, 0, 0.143, 0.007)
  tor(bob, red, 0, -0.084, 0, 0.108, 0.016)
  cyl(bob, red, 0, 0.207, 0, 0.024, 0.029, 0.221)
  egg(bob, white, 0, 0.325, 0, 0.035, 0.039, 0.035, true)
  let hook = group(g)
  tube(hook, brass, [V(0, 0.123), V(0, 0.003), V(0.037, -0.026), V(0.07, 0.028)], 0.011)
  const silk = new T.MeshBasicMaterial({
    color: 0xffedbb,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  })
  const lineGeo = new T.BufferGeometry()
  const cord = new Float32Array(49 * 6 * 3),
    indices: number[] = []
  for (let j = 0; j < 48; j++)
    for (let k = 0; k < 6; k++) {
      let a = j * 6 + k,
        b = j * 6 + ((k + 1) % 6)
      indices.push(a, b, a + 6, b, b + 6, a + 6)
    }
  lineGeo.setAttribute('position', new T.BufferAttribute(cord, 3))
  lineGeo.setIndex(indices)
  let thread = new T.Mesh(lineGeo, silk)
  thread.frustumCulled = false
  thread.renderOrder = 5
  g.add(thread)
  silk.side = T.DoubleSide
  let bobPos = V(),
    hero = V(),
    tip = V()
  const base = V(0.63, 0, 2.32)
  function update(t: number, p: number, idx: number) {
    fish.forEach((f) => f(t))
    const bite = smooth(0.258, 0.345, p) * (1 - smooth(0.36, 0.428, p)),
      lift = smooth(0.372, 0.554, p) * (1 - smooth(0.765, 0.931, p))
    const whip = smooth(0, 0.071, p) * (1 - smooth(0.071, 0.164, p)),
      flight = Math.max(0, sin(PI * clamp(p / 0.158)))
    const raise = smooth(0.358, 0.535, p) * (1 - smooth(0.77, 0.994, p)),
      pull = smooth(0.159, 0.348, p) * (1 - smooth(0.4, 0.585, p))
    const bend = 0.28 + 0.94 * pull + 0.65 * raise + 0.11 * sin(t * 1.8) + 0.59 * whip
    let a = anchor.clone(),
      up = V(0, 1, 0),
      pts = [a],
      angle = 0.368 + 0.105 * raise + whip * 0.74 + pull * 0.119
    for (let i = 0; i < 38; i++) {
      let u = i / 37,
        h = angle + bend * (0.413 - u ** 1.65)
      let next = a.clone().add(V(-0.889 * cos(h), sin(h), -0.458 * cos(h)).multiplyScalar(0.166))
      let part = parts[i]
      part.position.lerpVectors(a, next, 0.5)
      part.scale.y = i === 37 ? 0.166 : 0.169
      part.quaternion.setFromUnitVectors(up, next.clone().sub(a).normalize())
      a = next
      pts.push(a)
    }
    tip.copy(parts[37].localToWorld(V(0, 0.5)))
    joints.forEach((o, i) => {
      let j = Math.round(i * 3.8)
      o.position.copy(pts[j])
      o.quaternion.copy(parts[Math.min(37, j)].quaternion)
    })
    bobPos
      .copy(base)
      .add(
        V(
          0.075 * sin(t * 1.61) + 1.5 * whip,
          0.065 + 0.033 * sin(t * 4.1) - bite * 0.34 + flight * 3.64,
          whip * 1.13 + 0.042 * sin(2 * t),
        ),
      )
    let target = base
      .clone()
      .add(
        V(
          -0.11 * lift + 0.116 * lift * sin(t * 4),
          -0.265 - 0.117 * bite + lift * (2.589 + 0.086 * sin(t * 5)),
          lift * 0.27,
        ),
      )
    turtles.forEach(({ body, pose }, i) => {
      let k = scales[i],
        a = t * (0.32 + 0.042 * i) + i * 2.42,
        hooked = i === idx,
        swim = hooked ? smooth(0.12, 0.316, p) * (1 - smooth(0.9, 1, p)) : 0
      let x = 0,
        y = 0,
        z = 0,
        r = 0
      if (i < 5) {
        const A = (TAU * i) / 5 + sin(a) * 0.29 - 0.53,
          R = i === 0 ? 1.33 + 0.16 * sin(t) : i === 1 ? 1.82 : i === 2 ? 2.48 : i === 3 ? 3.42 : 2.54
        x = base.x + R * sin(A)
        z = base.z + R * cos(A)
        r = A + PI + 0.19 * sin(t * 1.63 + i)
        y = -0.167 + 0.121 * sin(a * 2.63)
        // The splash startles nearby swimmers. Leave a clear patch below the catch.
        if (!hooked) {
          let scatter = smooth(0.16, 0.47, p) * (1 - smooth(0.838, 1, p))
          x += scatter * [-0.34, 0.56, 0.54, 1.79, -0.74][i]
          z += scatter * [0.19, 0.29, 0.02, 0.25, -0.27][i]
          r += scatter * (i < 3 ? -0.27 : 0.41)
          y -= scatter * 0.065
        }
      } else {
        x = sin(a) * 2.22 + (i % 2 ? -3.25 : 3.06)
        z = cos(a) * 1.74 + (i === 10 ? 3.29 : 0.51)
        r = a + PI / 2
        y = -0.166 + 0.11 * sin(a * 2.12)
      }
      if (i === 8 || i === 9) {
        x = i === 8 ? -2.24 : -2.31
        y = i === 8 ? 0.787 : 1.311
        z = i === 8 ? 3.37 : 3.28
        r = i === 8 ? 0.99 : 0.58 + 0.13 * cos(t)
      }
      if (i === 5) {
        x = -5.22 + 1.08 * sin(a)
        z = 1.33 + 1.11 * cos(a)
      }
      if (i === 6) {
        x = 4.35 + 1.52 * sin(a)
        z = -1.29 + 1.16 * cos(a)
      }
      if (i === 10) {
        x = -4.79 + 1.06 * sin(a)
        z = 5.42 + 0.76 * cos(a)
      }
      if (i === 7) {
        x = -3.38
        y = 0.493
        z = 3.75
        r = 0.69
      }
      body.scale.setScalar(k)
      body.position.set(x, y, z)
      body.rotation.order = 'YXZ'
      body.rotation.set(0.043 * cos(a * 4), r, 0.079 * sin(a * 3))
      pose(t + i, hooked ? lift : 0, swim * (1 - lift), i >= 7 && i <= 9)
      if (hooked) {
        const flip = smooth(0.781, 0.912, p)
        let yaw = -0.534 + 0.13 * sin(t * 3.78)
        let from = body.quaternion.clone(),
          to = new T.Quaternion().setFromEuler(
            new T.Euler(
              -0.03 - lift * (0.405 + 0.044 * cos(t * 6)),
              yaw,
              -lift * (1.02 + 0.16 * cos(t * 4.3)),
              'YXZ',
            ),
          )
        body.quaternion.slerpQuaternions(from, to, swim)
        body.rotateX(TAU * flip)
        body.scale.setScalar(k * (1 + lift * 0.246))
        let mouth = turtles[i].mouth().sub(body.position)
        let approach = bobPos
          .clone()
          .add(V(0, -0.17, 0))
          .sub(mouth)
        approach.y = Math.max(-0.66, approach.y)
        let pos = approach.lerp(target, smooth(0.324, 0.444, p))
        body.position.lerp(pos, swim)
        hero.copy(body.position)
      }
      if (i < 7)
        rings[i + 9].set(
          body.position.x,
          body.position.z,
          0.65 + ((t * 0.36 + i * 0.46) % 0.66),
          body.position.y > 0 ? 0 : 0.173,
        )
    })
    let end = bobPos.clone().add(V(0, -0.274, 0))
    let mouth = turtles[idx].mouth(),
      hold = smooth(0.24, 0.314, p) * (1 - smooth(0.777, 0.797, p))
    const high = mouth.clone().lerp(tip, 0.446)
    const freeing = smooth(0.776, 0.81, p)
    high.lerp(tip.clone().add(V(-0.024, -0.66, 0)), freeing)
    bobPos.lerp(high, smooth(0.362, 0.458, p) * (1 - smooth(0.776, 0.922, p)))
    end
      .copy(bobPos)
      .add(V(0, -0.274, 0))
      .lerp(mouth, hold)
    bob.position.copy(bobPos)
    bob.quaternion.setFromUnitVectors(up, tip.clone().sub(bobPos).normalize())
    hook.position.copy(end)
    const join = bob.localToWorld(V(0, 0.355, 0))
    let points: T.Vector3[] = []
    for (let i = 0; i <= 48; i++) {
      let u = i / 39
      let v =
        i <= 39
          ? tip
              .clone()
              .lerp(join, u)
              .add(V(-0.16, -0.39, 0.13).multiplyScalar(sin(PI * u) * (1 - 0.94 * hold)))
          : join.clone().lerp(bobPos, (i - 39) / 4)
      if (i > 43) v = bobPos.clone().lerp(end, (i - 43) / 5)
      points.push(v)
    }
    for (let i = 0; i <= 48; i++) {
      let dir = points[Math.min(i + 1, 48)]
          .clone()
          .sub(points[Math.max(i - 1, 0)])
          .normalize(),
        L = V(0, 0, 1).cross(dir).normalize(),
        N = dir.clone().cross(L)
      for (let j = 0; j < 6; j++) {
        let A = (j * PI) / 3
        points[i]
          .clone()
          .addScaledVector(L, 0.009 * cos(A))
          .addScaledVector(N, 0.009 * sin(A))
          .toArray(cord, 18 * i + 3 * j)
      }
    }
    lineGeo.attributes.position.needsUpdate = true
  }
  // Recover ring centroids from the same geometry the GPU receives.
  function checkLine(index: number) {
    const center = (j: number) => {
      const a = V()
      for (let k = 0; k < 6; k++) a.add(V().fromArray(cord, (j * 6 + k) * 3))
      return a.multiplyScalar(1 / 6)
    }
    let minZ = Infinity,
      maxX = -Infinity
    for (let j = 0; j <= 48; j++) {
      const p = center(j)
      minZ = Math.min(minZ, p.z)
      maxX = Math.max(maxX, p.x)
    }
    return {
      tipError: center(0).distanceTo(parts[37].localToWorld(V(0, 0.5))),
      bobberError: center(43).distanceTo(bob.getWorldPosition(V())),
      hookError: center(48).distanceTo(hook.getWorldPosition(V())),
      mouthDistance: center(48).distanceTo(turtles[index].mouth()),
      minZ,
      maxX,
      bobberY: bobPos.y,
      heroY: hero.y,
    }
  }
  return { update, hero, bobPos, tip, checkLine }
}
