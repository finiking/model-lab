import * as T from 'three'
import {
  V,
  TAU,
  PI,
  rnd,
  clamp,
  ease,
  mix,
  cos,
  sin,
  scene,
  geometry,
  shared,
  grid,
  glow,
  lit,
  gold,
  plain,
  cylGeo,
  ball,
  jewel,
  cube,
  glowTex,
  mesh,
} from './core'
const blades = new T.MeshStandardMaterial({
  color: 0xb8dce4,
  metalness: 0.38,
  roughness: 0.18,
  emissive: 0x6fc4c3,
  emissiveIntensity: 0.68,
  flatShading: true,
  side: T.DoubleSide,
})
const edge = new T.MeshBasicMaterial({ color: new T.Color(0.7, 2, 2) })
const hilt = new T.MeshStandardMaterial({
  color: 0xe89b33,
  roughness: 0.32,
  metalness: 0.38,
  emissive: 0x83451b,
})
const white = new T.MeshStandardMaterial({
  color: 0xfffbee,
  roughness: 0.62,
  emissive: 0x4e5361,
  side: T.DoubleSide,
})
const ink = new T.MeshStandardMaterial({ color: 0x172634, roughness: 0.8, side: T.DoubleSide })
const up = new V(0, 1, 0),
  axis = new V(0, 0, 1)
const matrix = new T.Matrix4(),
  q = new T.Quaternion(),
  scale = new V()
class Swarm {
  parts: { piece: T.InstancedMesh; offset: T.Matrix4; wing: number }[] = []
  constructor(public count: number) {}
  add(
    g: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    roll = 0,
    wing = 0,
  ) {
    const piece = new T.InstancedMesh(g, m, this.count)
    piece.frustumCulled = false
    piece.instanceMatrix.setUsage(T.DynamicDrawUsage)
    const offset = new T.Matrix4().compose(
      new V(x, y, z),
      new T.Quaternion().setFromAxisAngle(axis, roll),
      new V(sx, sy, sz),
    )
    this.parts.push({ piece, offset, wing })
    scene.add(piece)
  }
  place(i: number, model: T.Matrix4, flap = 0) {
    for (const { piece, offset, wing } of this.parts) {
      const tmp = new T.Matrix4()
      if (wing) tmp.makeRotationZ(wing * flap)
      tmp.multiply(offset).premultiply(model)
      piece.setMatrixAt(i, tmp)
      if (i === this.count - 1) piece.instanceMatrix.needsUpdate = true
    }
  }
}
const swords = new Swarm(108),
  birds = new Swarm(24),
  lanterns = new Swarm(26)
export const swordCount = swords.count
const steps = 18
const ribbons = new T.BufferGeometry(),
  path = new Float32Array((steps + 1) * 6 * swordCount)
function swordArt() {
  const blade = geometry(
    [
      -0.088, -0.48, 0, 0.088, -0.48, 0, 0.056, 0.81, 0, -0.056, 0.81, 0, 0, 1.14, 0, 0, -0.52, 0.055, 0,
      0.82, 0.038, 0, -0.52, -0.055, 0, 0.82, -0.038,
    ],
    [
      0, 5, 3, 3, 5, 6, 3, 6, 4, 5, 1, 6, 6, 1, 2, 6, 2, 4, 3, 7, 0, 8, 7, 3, 4, 8, 3, 8, 1, 7, 2, 1, 8, 4, 2,
      8,
    ],
  )
  swords.add(blade, blades, 0, 0, 0, 1, 1, 1)
  for (const k of [-1, 1]) {
    swords.add(cylGeo(4, 0.3), edge, 0.072 * k, 0.17, 0, 0.025, 1.31, 0.023, k * 0.025)
    swords.add(jewel, hilt, k * 0.14, -0.47, 0, 0.196, 0.067, 0.07, 0.36 * k)
  }
  swords.add(cylGeo(8, 0.82), ink, 0, -0.735, 0, 0.05, 0.47, 0.05)
  swords.add(jewel, edge, 0, -0.5, 0, 0.088, 0.14, 0.087)
  swords.add(jewel, hilt, 0, -0.96, 0, 0.097, 0.143, 0.089)
  const uv: number[] = [],
    ix: number[] = [],
    lane: number[] = []
  for (let i = 0; i < swordCount; i++)
    for (let j = 0; j <= steps; j++) {
      const n = uv.length / 2
      uv.push(0, j / steps, 1, j / steps)
      lane.push(i % 2, i % 2)
      if (j > 0) ix.push(n - 2, n - 1, n, n, n - 1, n + 1)
    }
  ribbons.setAttribute('position', new T.BufferAttribute(path, 3).setUsage(T.DynamicDrawUsage))
  ribbons.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  ribbons.setAttribute('lane', new T.Float32BufferAttribute(lane, 1))
  ribbons.setIndex(ix)
  const trail = mesh(
    ribbons,
    new T.ShaderMaterial({
      uniforms: shared,
      side: T.DoubleSide,
      forceSinglePass: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 v;attribute float lane;varying float family;
 void main(){family=lane;v=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;varying float family;uniform float time,mood,power;
 void main(){
 float x=abs(v.x-.5)*2.;
 float shine=exp(-x*3.)+1.34*exp(-x*24.);
 vec3 c=mix(vec3(.18,1.03,1.25),vec3(1.53,.89,.2),family);
 if(mood>.5&&mood<1.5)c=vec3(1.74,.62,.107);
 if(mood>1.5)c=mix(vec3(.17,.55,1.7),vec3(.69,1.,1.5),family);
 c=mix(c,mix(vec3(.19,1.65,1.28),vec3(2.2,1.1,.24),family),power);
 gl_FragColor=vec4(c,shine*(1.-v.y)*(1.-v.y)*(.85+power*.36));
 }`,
    }),
  )
  trail.frustumCulled = false
  trail.renderOrder = 6
}
function flight(i: number, t: number, r: number) {
  const lane = i % 3,
    j = Math.floor(i / 3),
    k = j % 4,
    group = Math.floor(j / 4)
  const offset = (TAU * group) / 9 + k * 0.107 + lane * 0.86
  const a = t * [0.139, -0.177, 0.21][lane] + offset
  let x = 0,
    z = 0,
    y = 0
  if (lane === 0) {
    x = 33.2 * cos(a)
    z = 20.6 * sin(a) + 1
    y = 9.3 + 5.79 * sin(2 * a + 0.42) + k * 0.38
  } else if (lane === 1) {
    x = (14.5 + 0.44 * k) * cos(a)
    z = 13.87 * sin(a) - 0.72
    y = 14.45 - 4.8 * sin(a - 0.44) + sin(2 * a) * 1.53 + 0.43 * k
  } else {
    x = 29 * cos(a)
    z = 13.6 * sin(a * 2) + 1.5
    y = 19.3 + 3.4 * sin(a * 2 + 0.7) + 2.67 * sin(a) + k * 0.37
  }
  const phase = clamp((r - lane * 0.23) / 2.7),
    w = ease(phase) * (1 - ease((r - 7) / 3.5))
  if (w > 0) {
    const u = (j + lane / 3) / 36,
      b = TAU * (u + lane / 3) + 0.68 * r
    const blossom = cos(6 * b - 2.7 * r),
      R = 10.5 + 1.81 * lane + blossom * 1.87
    const h = 10.4 + lane * 5.98 + blossom * 2.34 + 1.93 * sin(b * 3 - r) + 0.52 * (r - 4.6)
    // Lift each stream as it crosses the summit.
    const blend = Math.sin(w * PI)
    x = mix(x, R * cos(b), w)
    z = mix(z, R * sin(b), w)
    y = mix(y, h, w) + blend * 6
  }
  const protect = (px: number, pz: number, width: number, top: number) => {
    const d = Math.hypot(x - px, z - pz)
    y += Math.max(0, top - y) * Math.exp(-((d / (width * 1.12)) ** 4))
  }
  protect(0, -2, 7.36, 23)
  protect(22, 0, 7.25, 24)
  protect(-23, 3.45, 5.55, 12.1)
  protect(-7, 25, 5.7, 8.8)
  protect(34, 12, 6, 9.8)
  protect(15.4, -22, 6, 19)
  return new V(x, y, z)
}
function flock() {
  birds.add(ball, white, 0, 0, 0, 0.173, 0.184, 0.51)
  birds.add(cylGeo(5, 0.52), white, 0, 0.067, 0.571, 0.085, 0.72, 0.075)
  birds.parts[1].offset = new T.Matrix4().compose(
    new V(0, 0.064, 0.562),
    new T.Quaternion().setFromAxisAngle(new V(1, 0, 0), 1.39),
    new V(0.078, 0.73, 0.073),
  )
  birds.add(ball, ink, 0, 0.132, 0.94, 0.087, 0.079, 0.14)
  birds.add(ball, lit, 0, 0.197, 0.945, 0.064, 0.027, 0.084)
  birds.add(jewel, hilt, 0, 0.136, 1.129, 0.03, 0.033, 0.216)
  for (const k of [-1, 1]) {
    birds.add(cube, ink, k * 0.048, -0.058, -0.65, 0.032, 0.03, 0.85)
    const wing = grid(
      9,
      3,
      (u, v) =>
        new V(
          k * (0.08 + 1.18 * u),
          0.28 * sin(u * PI) - u * u * 0.14,
          0.16 + 0.18 * sin(u * PI) - 0.49 * v - 0.18 * u,
        ),
    )
    birds.add(wing, white, 0, 0, 0, 1, 1, 1, 0, k)
    for (let j = 0; j < 7; j++) {
      const f = j / 6
      birds.add(
        ball,
        j < 3 ? ink : white,
        k * (1.43 - 0.103 * j),
        0.23 * sin((1 - f * 0.63) * PI) - 0.159,
        -0.23 - 0.22 * f,
        0.326,
        0.047,
        0.094,
        -0.29 * k,
        k,
      )
    }
  }
}
const lights: T.Sprite[] = [],
  smoke: T.Sprite[] = []
const petals = new T.InstancedMesh(
  ball,
  new T.MeshStandardMaterial({ color: 0xff91a4, emissive: 0xa93c4f, emissiveIntensity: 0.62 }),
  760,
)
const seeds = Array.from({ length: petals.count }, () => [
  rnd(-39, 39),
  rnd(0, 23),
  rnd(-6, 40),
  rnd(0.042, 0.112),
])
export function spirits() {
  swordArt()
  flock()
  lanterns.add(cylGeo(8, 1.06), lit, 0, 0, 0, 0.152, 0.4, 0.152)
  for (const k of [-1, 1]) lanterns.add(cylGeo(8, 1), hilt, 0, k * 0.22, 0, 0.162, 0.047, 0.162)
  for (let i = 0; i < lanterns.count; i++) lights.push(glow(0, 0, 0, 2.6, 0xff7920, 0.61))
  lanterns.parts[0].piece.material = new T.MeshBasicMaterial({ color: new T.Color(3, 0.752, 0.123) })
  birds.parts[3].piece.material = new T.MeshBasicMaterial({ color: 0xe52d16 })
  for (let j = 0; j < 32; j++) smoke.push(glow(0, 0, 0, 1.4, 0xfff4da, 0.085))
  scene.add(petals)
  petals.frustumCulled = false
}
export function animate(t: number, r: number, camera: T.Camera) {
  const m = shared.mood.value,
    w = shared.power.value
  blades.emissive.setHex([0x9ffbfe, 0xffa137, 0x4fa6ea][m])
  blades.emissiveIntensity = 0.79 + w * 1.32
  edge.color.setRGB(
    ...([
      [0.75, 2, 2.2],
      [3.7, 1.85, 0.34],
      [0.31, 1.75, 3.57],
    ][m] as [number, number, number]),
  )
  const normal = new V(),
    side = new V(),
    dir = new V()
  for (let i = 0; i < swordCount; i++) {
    const a = flight(i, t, r),
      b = flight(i, t + 0.012, r + 0.012),
      s =
        (i % 3 === 0 ? 1.09 : i % 3 === 1 ? 0.76 : 0.83) *
        (1 + 0.09 * sin(i * 48)) *
        ease((camera.position.distanceTo(a) - 2.7) / 4)
    dir.subVectors(b, a).normalize()
    normal.subVectors(camera.position, a).normalize()
    side.crossVectors(dir, normal).normalize()
    normal.crossVectors(side, dir)
    q.setFromRotationMatrix(matrix.makeBasis(side, dir, normal))
    q.multiply(new T.Quaternion().setFromAxisAngle(up, 0.63 * sin(t * 2.3 + i)))
    swords.place(i, matrix.compose(a, q, scale.setScalar(s)))
    for (let j = 0; j <= steps; j++) {
      const v = j / steps,
        lag = v * (1.24 - 0.63 * w)
      const point = flight(i, t - lag, r - lag)
      point.addScaledVector(dir, -0.9 * s * (1 - v))
      const off = (i * (steps + 1) + j) * 6
      const rad = (0.18 + w * 0.11) * (1 - v * 0.85) * ease((camera.position.distanceTo(point) - 2.7) / 4)
      point.addScaledVector(side, rad).toArray(path, off)
      point.addScaledVector(side, -rad * 2).toArray(path, off + 3)
    }
  }
  ribbons.attributes.position.needsUpdate = true
  for (let i = 0; i < birds.count; i++) {
    const a = i % 6,
      g = Math.floor(i / 6),
      angle = g * 1.67 + a * 0.119 + t * 0.106
    const R = 24 + a * 0.73 + 3 * cos(i * 2)
    const pos = new V(
      R * cos(angle),
      11 + 6.72 * sin(2 * angle + 0.24) + 1.04 * cos(i * 8.45) + g * 0.97,
      17 * sin(angle) + 2.25,
    )
    pos.y = Math.max(
      pos.y,
      24 - 0.91 * Math.hypot(pos.x - 22, pos.z),
      14 - 0.71 * Math.hypot(pos.x + 23, pos.z - 3),
    )
    q.setFromEuler(new T.Euler(0.065 * sin(i + t), -angle, 0.27 * cos(t * 0.72 + i), 'YXZ'))
    birds.place(
      i,
      matrix.compose(
        pos,
        q,
        scale.setScalar((0.83 + 0.25 * sin(i * 12.1)) * ease((camera.position.distanceTo(pos) - 3) / 7)),
      ),
      0.61 * sin(t * 3.1 + i * 1.79),
    )
  }
  for (let i = 0; i < lights.length; i++) {
    const a = i * 2.4,
      R = 18 + 14 * sin(i * 3.68),
      p = lights[i].position
    p.set(R * cos(a) + 1.16 * sin(i + t * 0.44), -4 + ((i * 11.8 + t * 0.27) % 23), 14.8 + 8.4 * sin(a))
    const h = ease((p.y + 4) / 1.6) * ease((19 - p.y) / 2.1)
    lights[i].material.opacity = h * 0.7 * ease((camera.position.distanceTo(p) - 1) / 4)
    lanterns.place(
      i,
      matrix.compose(p, q.identity(), scale.setScalar(h * ease((camera.position.distanceTo(p) - 1) / 4))),
    )
  }
  for (let i = 0; i < smoke.length; i++) {
    const v = (t * 0.39 + i / 16) % 1
    smoke[i].position.set(
      (i < 16 ? -3.98 : 3.98) + 0.24 * v * sin(v * 9 + t),
      10.81 + v * 1.57,
      1.95 + v * 0.19,
    )
    smoke[i].scale.setScalar(0.21 + v * 0.88)
    smoke[i].material.opacity = 0.125 * (1 - v)
  }
  seeds.forEach(([x, y, z, s], i) => {
    const p = new V(
      x + 2.85 * sin(t * 0.38 + i),
      17 - ((t * (0.43 + 0.08 * cos(i)) + y) % 23),
      z + 1.2 * sin(i + t * 0.45),
    )
    q.setFromEuler(new T.Euler(t + i * 1.1, t * 0.43 + i, t * 0.72 + 2 * i))
    petals.setMatrixAt(
      i,
      matrix.compose(
        p,
        q,
        scale.set(s, s * 0.26, s * 0.56).multiplyScalar(ease((camera.position.distanceTo(p) - 1) / 5)),
      ),
    )
  })
  petals.instanceMatrix.needsUpdate = true
}
