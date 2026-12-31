import {
  T,
  V,
  PI,
  TAU,
  sin,
  cos,
  abs,
  rnd,
  group,
  bake,
  mesh,
  tube,
  egg,
  tor,
  stick,
  std,
  basic,
  surface,
  scales,
  paint,
  gold,
  brass,
  Obj,
  Mat,
} from './art'
const hide = std(0x9fc366, 0.55, 0, scales),
  cheek = std(0xffc66d, 0.54, 0, scales),
  belly = std(0xffdc89, 0.52, 0, scales),
  dark = std(0x241812, 0.36),
  iris = std(0xe79929, 0.3, 0.19),
  black = std(0x100f12, 0.13, 0.05),
  glow = basic(0xfffff3),
  pink = std(0xf69260),
  hat = std(0x55b64b, 0.6, 0, { side: T.DoubleSide }),
  stem = std(0x9ad353)
const shades = [0xb96d16, 0x338355, 0xd33217, 0x17413e, 0x9c501a, 0x476239]
const shell = shades.map((x) => std(x, 0.35, 0.08, scales)),
  rim = [gold, stem, gold, gold, gold, std(0xa89a4d, 0.39, 0.18)],
  line = std(0x3d3518, 0.52)
const rune = std(0xffc148, 0.28, 0.3, { emissive: 0xff8f15, emissiveIntensity: 0.97 })
const underEye = std(0xffedab, 0.51)
export function coin(g: Obj, x: number, y: number, z: number, r: number, mat: Mat, ornate = false) {
  const s = new T.Shape()
  s.absarc(0, 0, r, 0, TAU, false)
  let d = 0.24 * r,
    hole = new T.Path()
  hole.moveTo(-d, -d)
  hole.lineTo(-d, d)
  hole.lineTo(d, d)
  hole.lineTo(d, -d)
  hole.closePath()
  s.holes.push(hole)
  let o = mesh(
    g,
    new T.ExtrudeGeometry(s, { curveSegments: ornate ? 21 : 7, depth: r * 0.134, bevelEnabled: false }),
    mat,
    x,
    y,
    z,
  )
  o.rotation.x = -PI / 2
  if (ornate) {
    tor(g, gold, x, y + 0.14 * r, z, 0.922 * r, 0.048 * r, 34)
    for (let i = 0; i < 4; i++) {
      let p = group(g, x, y + 0.14 * r, z)
      p.rotation.y = (i * PI) / 2
      stick(p, brass, V(-0.29 * r, 0, 0.29 * r), V(0.29 * r, 0, 0.29 * r), r * 0.029)
      for (let k of [-1, 0, 1])
        stick(p, gold, V(0.13 * k * r, 0, 0.47 * r), V(0.13 * k * r, 0, 0.74 * r), 0.029 * r)
      stick(p, gold, V(-0.18 * r, 0, 0.61 * r), V(0.18 * r, 0, 0.61 * r), r * 0.027)
    }
  }
}
function carapace(p: Obj, k: number) {
  egg(p, line, 0, 0.106, 0, 0.551, 0.291, 0.654)
  egg(p, belly, 0, -0.047, 0, 0.538, 0.21, 0.632)
  // Project fitted cells onto a vaulted shell, with raised beveled growth rings.
  const point = (x: number, z: number, off = 0) => {
    let h = Math.sqrt(Math.max(0.018, 1 - x * x - z * z))
    return V(0.556 * x, 0.057 + 0.362 * h + off, 0.661 * z)
  }
  function plate(vertices: number[][], cx: number, cz: number, index: number) {
    const ring = (s: number, dy: number) =>
      vertices.map(([x, z]) => point(cx + (x - cx) * s, cz + (z - cz) * s, dy))
    const m = shell[k],
      trim = rim[k],
      n = vertices.length
    let outer = ring(0.957, 0.006),
      inner = ring(0.8, 0.021),
      center = point(cx, cz, 0.045)
    let a: number[] = []
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      for (let v of [outer[i], outer[j], inner[i], outer[j], inner[j], inner[i], inner[i], inner[j], center])
        a.push(...v.toArray())
    }
    let geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(a, 3))
    geo.setAttribute(
      'uv',
      new T.Float32BufferAttribute(
        a.flatMap((v, i) => (i % 3 === 1 ? [] : [v * 2])),
        2,
      ),
    )
    geo.computeVertexNormals()
    mesh(p, geo, m)
    const contour = (s: number, dy: number, r: number, mt: Mat) => {
      let path = ring(s, dy)
      path.push(path[0])
      tube(p, mt, path, r, n * 2, 4)
    }
    contour(0.91, 0.015, 0.008, k === 5 ? rim[5] : trim)
    if (index < 10) {
      contour(0.61, 0.034, 0.006, k === 2 || k === 3 ? gold : line)
      contour(0.45, 0.042, 0.004, trim)
      if (k === 2 || k === 3) egg(p, gold, center.x, center.y, center.z, 0.037, 0.012, 0.046, true)
    }
  }
  const inner = Array.from({ length: 12 }, (_, j) => [
    0.74 * sin(((j + 0.5) * TAU) / 12),
    0.76 * cos(((j + 0.5) * TAU) / 12),
  ])
  // Winding follows the dorsal normal.
  plate(
    inner.map(([x, z]) => [x * 0.5, z * 0.5]),
    0,
    0,
    0,
  )
  for (let i = 0; i < 6; i++) {
    const a = inner[i * 2],
      b = inner[i * 2 + 1],
      c = inner[(i * 2 + 2) % 12],
      v = [a, b, c, c.map((t) => t * 0.5), b.map((t) => t * 0.5), a.map((t) => t * 0.5)]
    plate(v, b[0] * 0.7, b[1] * 0.7, i + 1)
  }
  for (let j = 0; j < 24; j++) {
    let v = (i: number, r: number) => [r * sin(((i + 1) * TAU) / 24), r * cos(((i + 1) * TAU) / 24)]
    let [x, z] = v(j + 0.5, 0.86)
    plate([v(j, 0.99), v(j + 1, 0.99), v(j + 1, 0.752), v(j, 0.752)], x, z, 15)
  }
  for (let j of [0, 1])
    tube(
      p,
      j ? rim[k] : line,
      Array.from({ length: 41 }, (_, i) =>
        V(0.561 * cos((TAU * i) / 40), 0.093 + j * 0.029 + 0.014 * cos(i * PI), 0.66 * sin((TAU * i) / 40)),
      ),
      j ? 0.023 : 0.034,
      64,
      6,
    )
  if (k === 0) coin(p, 0, 0.454, 0, 0.322, brass, true)
  if (k === 3) {
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.75) * PI) / 3
      for (let j = -1; j <= 1; j++) {
        const r = 0.498 + 0.061 * j
        const path = (b: number) => point(r * sin(a + b), r * cos(a + b), 0.057)
        if ((i + j) % 2) tube(p, rune, [path(-0.171), path(0), path(0.171)], 0.009, 5)
        else for (let s of [-1, 1]) tube(p, rune, [path(0.04 * s), path(0.12 * s), path(0.17 * s)], 0.009, 4)
      }
    }
  }
}
export function turtle(root: Obj, k: number, baby = false) {
  const body = group(root),
    shellPart = group(body)
  carapace(shellPart, k)
  const skin = k === 3 ? std(0x547963, 0.5, 0, scales) : hide
  tube(shellPart, skin, [V(0, 0, -0.45), V(0, 0, -0.73), V(0.076, 0.052, -0.84)], 0.048, 8)
  stick(shellPart, skin, V(0.076, 0.052, -0.84), V(0.12, 0.085, -0.93), 0.045, 0.002)
  bake(shellPart)
  const head = group(body, 0, 0.046, 0.372),
    face = group(head)
  egg(face, skin, 0, 0.058, 0.195, 0.16, 0.147, 0.318)
  egg(face, belly, 0, 0.101, 0.409, 0.235, 0.162, 0.256)
  let geo = new T.SphereGeometry(1, 32, 22),
    p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    p.setXYZ(i, x * (0.255 - 0.042 * z), y * 0.212 - 0.044 * z + 0.021 * (1 - y * y), z * 0.309)
  }
  geo.computeVertexNormals()
  mesh(face, geo, skin, 0, 0.183, 0.458)
  egg(face, underEye, 0, 0.119, 0.594, 0.203, 0.112, 0.166)
  tube(
    face,
    dark,
    Array.from({ length: 13 }, (_, i) => {
      let x = (i - 6) / 6
      return V(x * 0.17, 0.113 + 0.035 * x * x, 0.765 - 0.077 * x * x)
    }),
    0.009,
    14,
    6,
  )
  for (let s of [-1, 1]) {
    egg(face, dark, s * 0.062, 0.205, 0.743, 0.019, 0.014, 0.017, true)
    egg(face, underEye, s * 0.18, 0.244, 0.586, 0.101, 0.111, 0.106)
    egg(face, iris, s * 0.185, 0.253, 0.609, 0.094, 0.101, 0.099)
    egg(face, black, s * 0.19, 0.258, 0.635, 0.083, 0.091, 0.09)
    egg(face, glow, s * 0.19 - 0.019, 0.299, 0.709, 0.025, 0.027, 0.018, true)
    egg(face, glow, s * 0.19 + 0.034, 0.232, 0.714, 0.009, 0.011, 0.011, true)
    egg(face, pink, s * 0.207, 0.151, 0.609, 0.042, 0.025, 0.058)
    for (let j = 0; j < 2; j++)
      tube(
        face,
        j ? belly : cheek,
        [
          V(s * 0.131, 0.129 + j * 0.049, 0.107),
          V(s * 0.158, 0.174 + j * 0.049, 0.266),
          V(s * 0.235, 0.173 + j * 0.058, 0.387),
          V(s * 0.243, 0.167 + j * 0.049, 0.527),
        ],
        0.018,
        9,
        5,
      )
    if (k === 3)
      for (let j = 0; j < 4; j++)
        tube(
          face,
          stem,
          [
            V(0.04 * j * s, 0.062, 0.624),
            V(0.051 * j * s, -0.054, 0.661),
            V(0.09 * j * s, -0.126 - 0.032 * j, 0.611),
          ],
          0.014,
        )
  }
  for (let j = -2; j <= 2; j++)
    egg(face, cheek, 0.048 * j, 0.414 - 0.006 * j * j, 0.459 - 0.039 * abs(j), 0.018, 0.008, 0.033, true)
  if (k === 1) {
    let leaf = group(face, 0, 0.448, 0.399)
    leaf.rotation.z = 0.21
    mesh(
      leaf,
      surface(34, 6, (u, v) =>
        V(
          0.382 * v * sin(u * 6.12),
          0.104 * (1 - v) + 0.049 * cos(5 * u * TAU) * v ** 3,
          0.347 * v * cos(u * 6.12),
        ),
      ),
      hat,
    )
    tube(leaf, stem, [V(0, 0.084), V(0.018, 0.184), V(0.107, 0.214), V(0.127, 0.155)], 0.022)
    for (let i = 0; i < 9; i++)
      stick(leaf, stem, V(0, 0.11), V(0.305 * sin(i * 0.7), 0.027, 0.312 * cos(i * 0.7)), 0.009, 0.003)
  }
  bake(face)
  let legs: T.Group[] = []
  for (let s of [-1, 1])
    for (let j of [1, -1]) {
      let leg = group(body, s * 0.378, -0.044, j * 0.312)
      legs.push(leg)
      let foot = group(leg)
      egg(foot, skin, s * 0.118, 0, 0, 0.191, 0.098, 0.107)
      egg(foot, skin, s * 0.257, -0.065, -0.033, 0.166, 0.076, 0.151)
      for (let d = -2; d <= 2; d++) {
        let x = 0.362 - 0.017 * d * d,
          z = d * 0.063 - 0.049
        egg(foot, skin, s * x, -0.073, z, 0.092, 0.047, 0.044, true)
        stick(
          foot,
          belly,
          V(s * (x + 0.069), -0.072, z),
          V(s * (x + 0.129), -0.085, z + 0.012 * d),
          0.024,
          0.002,
          6,
        )
        egg(foot, cheek, s * (x - 0.045), 0.004, z, 0.03, 0.011, 0.017, true)
      }
      bake(foot)
    }
  let pig = k === 4 && !baby ? turtle(body, 5, true) : null
  if (pig) {
    pig.body.scale.setScalar(0.531)
    pig.body.position.set(0, 0.493, -0.02)
    pig.body.rotation.y = 0.4
  }
  function pose(t: number, kick = 0, reach = 0, resting = false) {
    head.rotation.x = -0.014 - 0.083 * sin(t * 2.6) - reach * 0.17
    head.position.z = 0.372 + reach * 0.163
    legs.forEach((leg, i) => {
      let a = (resting ? 0.47 + 0.101 * sin(t) : t * (3.8 + kick * 5.1)) + (i === 0 || i === 3 ? 0 : PI)
      leg.rotation.y = (i < 2 ? 1 : -1) * (0.58 * sin(a) + (i % 2 ? 0.65 : -0.25))
      leg.rotation.z = (i < 2 ? -1 : 1) * (-0.27 + 0.41 * cos(a) + kick * 0.72 * sin(a * 1.46))
    })
    pig?.pose(t + 0.64, kick, 0, kick === 0)
  }
  return { body, pose, mouth: () => head.localToWorld(V(0, 0.115, 0.767)) }
}
const koiBody = [0, 1, 2].map((k) => {
  let map = paint(512, 256, (c) => {
    c.fillStyle = ['#ffead6', '#ffbc19', '#fff1d4'][k]
    c.fillRect(0, 0, 512, 256)
    for (let j = 0; j < 25; j++) {
      c.fillStyle = k === 2 && j % 3 === 0 ? '#211c1c' : k === 1 ? '#ff7907' : '#f72f09'
      c.beginPath()
      c.ellipse(rnd(0, 512), rnd(26, 245), rnd(8, 63), rnd(8, 43), rnd(-1, 1), 0, TAU)
      c.fill()
    }
  })
  return std(0xffffff, 0.44, 0.04, {
    map,
    emissive: 0xff8d32,
    emissiveMap: map,
    emissiveIntensity: 0.23,
    side: T.DoubleSide,
  })
})
const fin = std(0xffb66a, 0.43, 0, { side: T.DoubleSide })
export function koi(g: Obj, j: number) {
  let fish = group(g),
    k = j % 3
  let body = surface(24, 24, (u, v) => {
    let r = 0.149 * Math.sqrt(Math.max(0, 1 - (v * 2 - 1) ** 2)) * (0.23 + 1.37 * v)
    return V(r * sin(TAU * u), 1.18 * r * cos(TAU * u), v * 1.08 - 0.54)
  })
  mesh(fish, body, koiBody[k])
  let tail = group(fish, 0, 0, -0.436)
  for (let s of [-1, 1]) {
    let fan = egg(tail, fin, 0, s * 0.084, -0.158, 0.034, 0.08, 0.22, true)
    fan.rotation.x = s * 0.46
    egg(fish, fin, 0.17 * s, 0, 0.148, 0.088, 0.016, 0.172, true).rotation.y = -s * 0.63
    egg(fish, black, 0.115 * s, 0.057, 0.361, 0.03, 0.034, 0.034, true)
  }
  egg(fish, fin, 0, 0.15, 0, 0.025, 0.069, 0.22, true)
  let anchorX = rnd(-2.9, 2.9),
    anchorZ = rnd(0.12, 3.32),
    angle = j * 2.4 + rnd(-0.24, 0.24),
    radius = rnd(1.55, 3.46),
    speed = rnd(0.18, 0.35)
  fish.scale.setScalar(rnd(0.73, 1.12))
  const rest = body.attributes.position.clone()
  return (t: number) => {
    let a = angle + t * speed + 0.09 * sin(t * 1.27 + j)
    fish.position.set(
      anchorX + radius * sin(a),
      -0.419 - 0.113 * cos(j + t * 1.71),
      anchorZ + radius * 0.73 * cos(a),
    )
    fish.rotation.y = Math.atan2(cos(a), -0.73 * sin(a))
    tail.rotation.y = 0.56 * sin(6 * t + j)
    for (let i = 0; i < rest.count; i++) {
      let z = rest.getZ(i)
      body.attributes.position.setX(i, rest.getX(i) + 0.088 * sin(t * 6 + j + z * 5) * (0.54 - z) ** 2)
    }
    body.attributes.position.needsUpdate = true
    tail.position.x = 0.083 * sin(t * 6 + j - 2.26)
  }
}
