import './style.css'
import { T, P, m, group, mesh, pack, canvasTex } from './model'
import { buildTown, boat, townMotion, snowRoof, snowCap } from './town'
import { viaduct, foundation, shieldSection } from './rail'
import { grove, weatherFX, channel, wake, branchSnow } from './nature'
import { hud, selected, setSound, callouts, cardMetrics, $, View, Weather } from './hud'
import { contactShading } from './ambient'
import { garden, seasonalSurfaces, snowAmount, studioEnvironment } from './finish'
import { printLandscape } from './paper'
import { audioClimate, toggleSound, railPass } from './audio'
type Options = {
  view?: View
  weather?: Weather
  exploded?: boolean
  convergence?: boolean
  time?: number
  autoOrbit?: boolean
}
const canvas = $<HTMLCanvasElement>('#stage'),
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  })
renderer.setClearColor(0xeeeae0, 0)
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.outputColorSpace = T.SRGBColorSpace
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.06
const scene = new T.Scene(),
  cam = new T.OrthographicCamera(-24, 24, 13, -13, 0.1, 240)
renderer.info.autoReset = false
renderer.localClippingEnabled = true
seasonalSurfaces()
studioEnvironment(scene, renderer)
const post = contactShading(renderer)
const hemi = new T.HemisphereLight('#eef1e8', '#bcae92', 1.4)
scene.add(hemi)
const sun = new T.DirectionalLight('#fff0cc', 2.2)
sun.position.set(-17, 32, 18)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 25, bottom: -23, near: 1, far: 85 })
sun.shadow.normalBias = 0.033
sun.shadow.bias = -0.00016
sun.shadow.radius = 2
scene.add(sun)
const rim = new T.DirectionalLight('#e7f1e9', 1.1)
rim.position.set(11, 13, -18)
scene.add(rim)
// Convert scene coordinates to millimetres on the 1:150 maquette. The railhead and paving
// set the vertical calibration for camera-space measurements.
const metresPerUnit = 13 / (7.77 - 0.42),
  millimetresPerUnit = (metresPerUnit * 1000) / 150
const platformOffset = 0.42 - 10 / metresPerUnit + 3.665
const model = group(scene)
model.userData.scaleDenominator = 150
model.userData.millimetresPerUnit = millimetresPerUnit
model.scale.set(1.09, 1, 0.99)
const lower = group(model),
  town = group(model),
  upper = group(model),
  met = foundation(lower, -platformOffset),
  train = viaduct(upper)
function trimAtCut(vehicle: T.Group, left: number, right: number) {
  const planes = [
      new T.Plane(new T.Vector3(1, 0, 0), -left * model.scale.x),
      new T.Plane(new T.Vector3(-1, 0, 0), right * model.scale.x),
    ],
    copies = new Map<T.Material, T.Material>()
  vehicle.traverse((o) => {
    if (!(o instanceof T.Mesh) || Array.isArray(o.material)) return
    const source = o.material as T.Material
    let mat = copies.get(source)
    if (!mat) {
      mat = source.clone()
      mat.clippingPlanes = planes
      mat.clipShadows = true
      copies.set(source, mat)
    }
    o.material = mat
  })
}
trimAtCut(met, -16.03, 8.38)
trimAtCut(train, -18.21, 18.21)
shieldSection(lower)
buildTown(town)
grove(town)
garden(town)
const canal = channel(town),
  boats = [boat(town), boat(town)],
  wakes = [wake(town), wake(town)]
const weatherLayer = group(model),
  fx = weatherFX(weatherLayer)
const spark = new T.Sprite(
  new T.SpriteMaterial({
    map: canvasTex(64, 64, (c) => {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
      g.addColorStop(0, '#fff9d5')
      g.addColorStop(0.13, '#f8d994')
      g.addColorStop(0.32, 'rgba(245,208,120,.24)')
      g.addColorStop(1, 'rgba(245,208,120,0)')
      c.fillStyle = g
      c.fillRect(0, 0, 64, 64)
    }),
    transparent: true,
    depthWrite: false,
  }),
)
upper.add(spark)
pack(town)
pack(upper)
pack(lower)
const shopLights = [
  [-7.86, 1.65, 0.95],
  [7.07, 1.75, 0.96],
].map(([x, y, z]) => {
  const point = new T.PointLight('#ffc281', 7, 5.4, 2)
  point.position.set(x, y, z)
  town.add(point)
  return point
})
const cove = new T.PointLight('#f9d4a3', 4.5, 8, 2)
cove.position.set(-6.55, -1.3, 5.41)
lower.add(cove)
const fog = new T.Fog('#cbd7d7', 64, 141)
scene.fog = fog
const shadowTex = canvasTex(256, 128, (c) => {
  const im = c.createImageData(256, 128)
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 256; x++) {
      const u = Math.abs((x - 127.5) / 127.5),
        v = Math.abs((y - 63.5) / 63.5),
        d = Math.max(0, u - 0.65) ** 2 * 28 + Math.max(0, v - 0.53) ** 2 * 16
      const k = (y * 256 + x) * 4
      im.data[k] = 71
      im.data[k + 1] = 71
      im.data[k + 2] = 52
      im.data[k + 3] = Math.round(65 * Math.exp(-d * 1.6))
    }
  c.putImageData(im, 0, 0)
})
const contact = mesh(
  scene,
  new T.PlaneGeometry(49, 26),
  new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
)
contact.rotation.x = -Math.PI / 2
contact.position.y = -5.48
contact.castShadow = false
contact.receiveShadow = false
const floor = mesh(
  scene,
  new T.PlaneGeometry(180, 160),
  new T.ShadowMaterial({ opacity: 0.061, transparent: true, depthWrite: false }),
)
floor.rotation.x = -Math.PI / 2
floor.position.y = -5.5
floor.castShadow = false
const axes = group(model)
const lines: number[] = []
for (const x of [-16.8, 16.8])
  for (const z of [-7.3, 7.32])
    for (let k = 0; k < 55; k++) {
      const y = -6.72 + k * 0.38
      lines.push(x, y, z, x, y + 0.16, z)
    }
const ag = new T.BufferGeometry()
ag.setAttribute('position', new T.Float32BufferAttribute(lines, 3))
axes.add(
  new T.LineSegments(ag, new T.LineBasicMaterial({ color: '#ad9969', transparent: true, opacity: 0.61 })),
)
axes.visible = false
const lens = new T.PerspectiveCamera(40, 1, 0.12, 240)
let displayCam: T.Camera = cam
let time = 0,
  weather: Weather = 'rain',
  view: View = 'hero',
  spread = 0,
  spreadGoal = 0,
  convergence = false,
  peakAt = 0,
  autoOrbit = false,
  manual = false,
  previous = 0,
  fps = 60
type Pose = { target: T.Vector3; offset: T.Vector3; span: number; center: T.Vector2 }
const vec = (a: P) => new T.Vector3(...a)
const heroDir = vec([0.47, 0.438, 1]).normalize()
let focus = 'hero'
function desired(): Pose {
  const w = innerWidth,
    h = innerHeight,
    aspect = w / h,
    small = w <= 720,
    base = small ? new T.Vector2(0.5, 0.548) : new T.Vector2(0.543, 0.511)
  if (focus === 'detail')
    return {
      target: vec([-2.19, 3.22, 2.28]),
      offset: vec([0.42, 0.22, 1]).normalize().multiplyScalar(21.3),
      span: Math.max(16.65, 25 / aspect),
      center: small ? base : new T.Vector2(0.5, 0.566),
    }
  if (focus === 'station')
    return {
      target: vec([1.62, -2.29 + platformOffset, 6.25]),
      offset: vec([0.31, 0.155, 1]).normalize().multiplyScalar(61),
      span: Math.max(13.0, 36.5 / aspect),
      center: new T.Vector2(0.5, 0.588),
    }
  if (focus === 'rail')
    return {
      target: vec([1.2, 7.48, -4.58]),
      offset: vec([0.54, 0.245, 1]).normalize().multiplyScalar(61),
      span: Math.max(11.1, 35.0 / aspect),
      center: new T.Vector2(0.5, 0.52),
    }
  if (focus === 'explode')
    return {
      target: vec([0, 4.22 + platformOffset / 2, 0]),
      offset: vec([0.38, 0.26, 1]).normalize().multiplyScalar(70),
      span: Math.max(47.7, 60 / aspect),
      center: new T.Vector2(0.503, small ? 0.547 : 0.508),
    }
  return {
    target: vec([0, 2.5 + platformOffset / 2, 0]),
    offset: heroDir.clone().multiplyScalar(69),
    span: Math.max(35.9, small ? 44.8 / aspect : 48.5 / aspect),
    center: base,
  }
}
let pose = desired(),
  goal = desired(),
  moving = false
function applyPose() {
  cam.position.copy(pose.target).add(pose.offset)
  cam.up.set(0, 1, 0)
  cam.lookAt(pose.target)
  const half = pose.span / 2,
    width = (half * innerWidth) / Math.max(1, innerHeight)
  cam.left = -2 * width * pose.center.x
  cam.right = 2 * width * (1 - pose.center.x)
  cam.top = 2 * half * pose.center.y
  cam.bottom = -2 * half * (1 - pose.center.y)
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
  displayCam = cam
  if (focus === 'detail') {
    lens.position.copy(cam.position)
    lens.quaternion.copy(cam.quaternion)
    lens.aspect = innerWidth / Math.max(1, innerHeight)
    lens.fov = 2 * T.MathUtils.radToDeg(Math.atan(pose.span / (2 * Math.max(0.01, pose.offset.length()))))
    lens.updateProjectionMatrix()
    lens.projectionMatrix.elements[8] = 1 - 2 * pose.center.x
    lens.projectionMatrix.elements[9] = 2 * pose.center.y - 1
    lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert()
    lens.updateMatrixWorld()
    displayCam = lens
  }
}
function setView(v: View, instant = false, where: string = v) {
  view = v
  focus = where
  $('#exhibit').dataset.focus = where
  const name = where === 'station' ? '穿湖地铁 · 平江路站' : where === 'rail' ? '复兴号 CR400AF 高架桥' : '姑苏雨巷与穿湖地铁'
  $('.subtitle').textContent = name
  spreadGoal = v === 'explode' ? 1 : 0
  goal = desired()
  if (instant) {
    pose = desired()
    spread = spreadGoal
    moving = false
  } else moving = true
  selected(view, weather, convergence)
  canal.invalidate()
}
function setWeather(w: Weather) {
  weather = w
  const rain = w === 'rain',
    snow = w === 'snow'
  sun.position.set(rain ? -17 : snow ? -12 : -13, rain ? 32 : snow ? 29 : 24, rain ? 18 : snow ? 17 : 11)
  sun.intensity = rain ? 0.92 : snow ? 1.74 : 2.53
  hemi.color.set(rain ? '#d7e4ec' : snow ? '#e3eaf2' : '#fcf9de')
  hemi.intensity = rain ? 0.69 : snow ? 1.36 : 1.4
  rim.intensity = rain ? 0.71 : 1.18
  scene.environmentIntensity = rain ? 0.25 : snow ? 0.47 : 0.41
  sun.color.set(rain ? '#c4d6e8' : snow ? '#ebedf2' : '#fff0cb')
  hemi.groundColor.set(rain ? '#919c9b' : '#c1b6a2')
  shopLights.forEach((l) => (l.intensity = rain ? 8.4 : 3.2))
  m.lamp.emissiveIntensity = rain ? 0.99 : 0.42
  branchSnow.value = snow ? 1 : 0
  snowAmount.value = snow ? 1 : 0
  snowRoof.color.set(rain ? '#41494a' : '#4e5754')
  snowCap.color.set('#46504d')
  m.stone.color.set(snow ? '#fbfdff' : '#ffffff')
  canal.uniforms.uRain.value = rain ? 1 : snow ? 0.12 : 0.05
  canal.uniforms.color.value.set(rain ? '#466e65' : snow ? '#69837d' : '#75a38b')
  canal.invalidate()
  printLandscape($<HTMLCanvasElement>('#landscape'), w)
  audioClimate(w)
  selected(view, w, convergence)
}
function setConvergence(on: boolean) {
  convergence = on
  peakAt = time
  selected(view, weather, on)
  if (on) railPass()
}
function interactiveView(v: View) {
  $('#exhibit').classList.remove('precise')
  manual = false
  setView(v)
  autoOrbit = false
}
hud(
  interactiveView,
  (w) => {
    setWeather(w)
  },
  (i) => {
    manual = false
    setView('detail', false, ['rail', 'detail', 'station'][i])
  },
  async () => setSound(await toggleSound()),
  () => {
    manual = false
    setConvergence(true)
  },
)
function render(dt: number) {
  if (moving) {
    const a = 1 - Math.exp(-dt * 6.3)
    pose.target.lerp(goal.target, a)
    pose.offset.lerp(goal.offset, a)
    pose.center.lerp(goal.center, a)
    pose.span += (goal.span - pose.span) * a
    if (
      Math.abs(pose.span - goal.span) < 0.008 &&
      pose.target.distanceTo(goal.target) < 0.006 &&
      pose.offset.distanceTo(goal.offset) < 0.01
    ) {
      pose = goal
      moving = false
    }
    canal.invalidate()
  }
  if (autoOrbit && !moving) pose.offset.applyAxisAngle(new T.Vector3(0, 1, 0), dt * 0.044)
  applyPose()
  spread += (spreadGoal - spread) * (1 - Math.exp(-dt * 6.4))
  upper.position.y = 8.1 * spread
  town.position.y = 0.74 * spread
  lower.position.y = platformOffset - 4.6 * spread
  axes.visible = spread > 0.06
  contact.position.y = -5.48 + lower.position.y
  floor.position.y = contact.position.y - 0.02
  weatherLayer.position.y = town.position.y
  const age = Math.max(0, time - peakAt)
  if (convergence && age >= 9) {
    convergence = false
    selected(view, weather, false)
  }
  const pulse = convergence ? Math.sin(Math.PI * Math.min(1, age / 9)) ** 2 : 0
  const cycle = ((time % 64) + 64) % 64,
    sm = (t: number) => t * t * (3 - 2 * t)
  const cruise =
    cycle < 39
      ? -3.1 + (6.5 * cycle) / 39
      : cycle < 48
        ? 3.4 + 30.4 * sm((cycle - 39) / 9)
        : cycle < 50
          ? 33.8
          : -33.8 + 30.7 * sm((cycle - 50) / 14)
  train.position.x = cruise * (1 - pulse) + pulse * (12.3 * Math.sin((age - 4.5) * 0.71))
  const cycleMetro = ((time % 52) + 52) % 52
  const metroPath =
    cycleMetro < 13
      ? -5.9 + 1.9 * sm(cycleMetro / 13)
      : cycleMetro < 20
        ? -4
        : cycleMetro < 34
          ? -4 + 21.2 * sm((cycleMetro - 20) / 14)
          : cycleMetro < 37
            ? 17.2
            : -24.6 + 18.7 * sm((cycleMetro - 37) / 15)
  met.position.x = metroPath * (1 - pulse) + pulse * (-4.0 + 4.2 * Math.sin((age - 4.5) * 0.53))
  spark.position.set(train.position.x + 1.58, 10.54, -5.66)
  spark.scale.setScalar(0.1 + 0.35 * Math.max(0, Math.sin(time * 2.34) * Math.cos(time * 7.81)) ** 14)
  for (let i = 0; i < 2; i++) {
    const b = boats[i],
      sign = i ? -1 : 1
    const route = i ? 5.0 + 9.65 * Math.sin(time * 0.077 + 0.82) : -5.95 + 7.3 * Math.sin(time * 0.085 + 0.12)
    const xx = route * (1 - pulse) + (i ? 0.3 : 1.45) * pulse + sign * 0.74 * pulse * (age - 4.5)
    b.g.position.set(xx, 0.078 + 0.018 * Math.sin(time * 1.6 + i), i ? 4.96 : 3.58)
    b.g.rotation.set(
      0.012 * Math.sin(time * 1.44 + i),
      i ? Math.PI + 0.04 : 0.025,
      0.008 * Math.cos(time * 1.64),
    )
    b.oar.rotation.x = 0.28 * Math.sin(time * 1.61 + i)
    b.oar.rotation.z = 0.23 * Math.cos(time * 1.61 + i)
    b.rower.rotation.z = 0.056 * Math.sin(time * 1.61 + i)
    wakes[i].position.set(xx, 0.01, b.g.position.z)
    wakes[i].rotation.y = b.g.rotation.y
  }
  townMotion(time)
  fx(time, weather)
  canal.uniforms.uTime.value = time
  model.updateMatrixWorld(true)
  if (view === 'explode') {
    const points: [T.Object3D, P][] = [
      [upper, [-9.2 + train.position.x, 8.9, -5.7]],
      [upper, [-10, 7.18, -5.15]],
      [town, [-9.2, 4.49, -1]],
      [lower, [-8.5, -0.81, 7.1]],
      [upper, [1.58 + train.position.x, 10.48, -5.7]],
      [town, [1.0, 2.1, 4.18]],
      [lower, [12.55, -2.29, 7.6]],
      [lower, [17.1, -1.35, 5.92]],
    ]
    callouts(
      cam,
      points.map(([g, p]) => g.localToWorld(vec(p))),
    )
  }
  fog.near = pose.offset.length() - (weather === 'rain' ? 6 : 0)
  fog.far = fog.near + (weather === 'rain' ? 71 : 139)
  fog.color.set(weather === 'rain' ? '#a4b3b5' : weather === 'snow' ? '#cbd5da' : '#e5e4d2')
  $('.ruler').style.width = ((10 / metresPerUnit) * innerHeight) / Math.max(1, pose.span) + 'px'
  renderer.info.reset()
  post.render(scene, displayCam, pose.span)
}
function resize() {
  renderer.setSize(innerWidth, innerHeight, false)
  post.resize()
  goal = desired()
  pose = desired()
  moving = false
  printLandscape($<HTMLCanvasElement>('#landscape'), weather)
  canal.invalidate()
  render(0)
}
let dragging = false,
  x0 = 0,
  y0 = 0
canvas.addEventListener('pointerdown', (e) => {
  dragging = true
  x0 = e.clientX
  y0 = e.clientY
  canvas.setPointerCapture(e.pointerId)
  moving = false
  autoOrbit = false
})
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return
  const sph = new T.Spherical().setFromVector3(pose.offset)
  sph.theta -= (e.clientX - x0) * 0.005
  sph.phi = T.MathUtils.clamp(sph.phi - (e.clientY - y0) * 0.005, 0.3, 1.55)
  pose.offset.setFromSpherical(sph)
  x0 = e.clientX
  y0 = e.clientY
  canal.invalidate()
  render(0)
})
canvas.addEventListener('pointerup', () => (dragging = false))
canvas.addEventListener('pointercancel', () => (dragging = false))
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    moving = false
    pose.span = T.MathUtils.clamp(
      pose.span * Math.exp(T.MathUtils.clamp(e.deltaY, -160, 160) * 0.0013),
      5,
      110,
    )
    canal.invalidate()
    render(0)
  },
  { passive: false },
)
canvas.addEventListener('dblclick', () => interactiveView(view))
window.addEventListener('resize', resize)
function setState(opts: Options) {
  $('#exhibit').classList.add('precise')
  if (typeof opts.time === 'number' && Number.isFinite(opts.time)) {
    manual = true
    time = opts.time
  }
  if (opts.weather && ['rain', 'spring', 'snow'].includes(opts.weather)) setWeather(opts.weather)
  if (opts.view) setView(opts.view, true)
  if (opts.exploded !== undefined) {
    if (opts.exploded) setView('explode', true)
    else if (view === 'explode') setView('hero', true)
  }
  if (opts.autoOrbit !== undefined) autoOrbit = opts.autoOrbit
  if (opts.convergence !== undefined) setConvergence(opts.convergence)
  canal.invalidate()
  render(0)
}
Object.assign(window, {
  __setDioramaState: setState,
  __advanceSimulation: (dt: number) => {
    manual = true
    const step = Math.max(0, Number.isFinite(dt) ? dt : 0)
    time += step
    canal.invalidate()
    render(step)
  },
  __setCameraPose: (pos: P, target: P) => {
    moving = false
    autoOrbit = false
    focus = 'custom'
    pose.target = vec(target)
    pose.offset = vec(pos).sub(pose.target)
    pose.center.set(0.5, 0.5)
    pose.span = Math.max(3, pose.offset.length() * 0.44)
    canal.invalidate()
    render(0)
  },
  __getDioramaMetrics: () => ({
    fps: Math.round(fps * 10) / 10,
    triangles: renderer.info.render.triangles,
    drawCalls: renderer.info.render.calls,
    weather,
    view,
    exploded: spreadGoal === 1,
    convergence,
    ...cardMetrics(),
  }),
})
setWeather('rain')
selected(view, weather, false)
resize()
function tick(now: number) {
  const elapsed = previous ? Math.max(0.004, (now - previous) / 1000) : 1 / 60
  previous = now
  if (!manual) {
    const dt = Math.min(0.2, elapsed)
    fps = 1 / (0.92 / Math.max(1, fps) + 0.08 * Math.min(0.25, elapsed))
    const old = time
    time += dt
    if (Math.floor((time + 22) / 64) > Math.floor((old + 22) / 64)) railPass()
    render(dt)
  }
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
