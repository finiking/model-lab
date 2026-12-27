import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import './style.css'
import { icons } from './icons'
import { V, M, TAU, group, canvasTex, mesh, cyl } from './craft'
import { makeTower } from './pavilion'
import { makeVault } from './vault'
import { makeMarket, water } from './market'
import { air, backdrop, type Climate } from './atmosphere'
import { Soundscape } from './audio'
import { galleryReflections, canalMirror, highlightBloom } from './optics'

type View = 'hero' | 'detail' | 'explode'
type Level = 'tower' | 'canal' | 'vault'
type Point = [number, number, number]
type Options = {
  view?: View
  weather?: Climate
  exploded?: boolean
  festival?: boolean
  time?: number
  autoOrbit?: boolean
}
const $ = <E extends HTMLElement = HTMLElement>(s: string) => document.querySelector<E>(s)!
const $$ = <E extends HTMLElement = HTMLElement>(s: string) =>
  Array.from(document.querySelectorAll<E>(s))
icons()
const canvas = $<HTMLCanvasElement>('#exhibit'),
  sky = $<HTMLCanvasElement>('#landscape')
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
})
renderer.setClearColor(0x000000, 0)
renderer.setPixelRatio(Math.min(1.65, devicePixelRatio))
renderer.outputColorSpace = T.SRGBColorSpace
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-32, 32, 18, -18, 0.1, 220)
const controls = new OrbitControls(camera, canvas)
controls.enableDamping = false
controls.enablePan = false
controls.rotateSpeed = 0.63
controls.zoomSpeed = 0.87
controls.minZoom = 0.65
controls.maxZoom = 3.8
controls.minPolarAngle = 0.36
controls.maxPolarAngle = Math.PI * 0.507
const upper = group(scene),
  street = group(scene),
  lower = group(scene)
const tower = makeTower(upper),
  market = makeMarket(street),
  vault = makeVault(lower),
  underground = water(lower, 33.4, 3.89, 0, -5.59, 4.98, true)
const spindle = group(upper, -1.25, 0, -3.55)
cyl(spindle, 0, -1.19, 0, 0.128, 0.148, 2.38, M.bronze, 16)
for (const y of [-2.29, -1.98, -1.1, -0.48]) cyl(spindle, 0, y, 0, 0.2, 0.2, 0.13, M.gold, 16)
const coupler = group(street, -1.25, 0, -3.55)
cyl(coupler, 0, -0.82, 0, 0.17, 0.17, 1.79, M.bronze, 16)
cyl(coupler, 0, -1.52, 0, 0.31, 0.25, 0.28, M.gold, 12)
const animateAir = air(scene)
galleryReflections(renderer, scene)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false
for (const root of [upper, street, lower])
  root.traverse((o) => {
    if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
const draw = highlightBloom(renderer)
let lastRaster = { triangles: 0, calls: 0 }
for (const g of [upper, street, lower]) g.scale.set(1.15, 1, 1.1)
const mirror = canalMirror(renderer, scene, camera, street, lower, market.canal)
let lastReflection = -Infinity,
  lastShadows = -Infinity

const hemi = new T.HemisphereLight(0xf0e4e4, 0x94715c, 1.47)
scene.add(hemi)
const key = new T.DirectionalLight(0xffdeb0, 2.0)
key.position.set(-16, 29, 19)
scene.add(key)
key.castShadow = true
key.shadow.mapSize.set(2048, 2048)
Object.assign(key.shadow.camera, { left: -23, right: 23, top: 25, bottom: -21, far: 90, near: 0.6 })
key.shadow.bias = -0.00025
key.shadow.normalBias = 0.035
key.shadow.camera.updateProjectionMatrix()
const rim = new T.DirectionalLight(0xa6c7df, 1.38)
rim.position.set(12, 18, -17)
scene.add(rim)
const front = new T.DirectionalLight(0xf3bc92, 0.72)
front.position.set(6, 0.2, 22)
scene.add(front)
for (const [x, y, z, power, dist] of [
  [-7.5, -1.62, 6.6, 12, 9],
  [6.5, -1.33, 6.35, 14, 11],
  [-10.4, 2.1, -1.55, 10, 7],
  [1, 4, 1.5, 16, 9],
  [8.9, 2.33, -2.7, 10, 8],
]) {
  const l = new T.PointLight(0xffb25c, power, dist, 2)
  l.position.set(x, y, z)
  ;(y < 0 ? lower : street).add(l)
}
const shadowTex = canvasTex(256, 128, (c) => {
  let g = c.createRadialGradient(128, 64, 4, 128, 64, 125)
  g.addColorStop(0, 'rgba(9,9,15,.75)')
  g.addColorStop(0.55, 'rgba(9,9,15,.54)')
  g.addColorStop(1, 'rgba(9,9,15,0)')
  c.save()
  c.scale(1, 0.5)
  c.translate(0, 64)
  c.fillStyle = g
  c.fillRect(0, -64, 256, 320)
  c.restore()
})
const shadow = mesh(
  scene,
  new T.PlaneGeometry(52, 31),
  new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  0,
  -7.46,
  0,
)
shadow.rotation.x = -Math.PI / 2
const axisPoints = [
  V(-1.25, -8.5, -3.55),
  V(-1.25, 22.0, -3.55),
  V(-18, 0.4, 0),
  V(18, 0.4, 0),
  V(0, 0.4, -10),
  V(0, 0.4, 10),
]
const axes = new T.LineSegments(
  new T.BufferGeometry().setFromPoints(axisPoints),
  new T.LineDashedMaterial({
    color: '#dbaf6b',
    dashSize: 0.32,
    gapSize: 0.23,
    transparent: true,
    opacity: 0.78,
  }),
)
axes.computeLineDistances()
scene.add(axes)
const initialColors = [M.tile, M.ridge, M.lightStone, M.stone, M.shadeStone].map((m) => m.color.clone())
let view: View = 'hero',
  weather: Climate = 'lantern',
  subject: Level | undefined,
  festival = false,
  festivalStart = 0,
  extraPhase = 0,
  autoOrbit = false,
  manual = false,
  time = 0,
  explosion = 0,
  aloft = 172,
  span = 38,
  fps = 60,
  pastTime = performance.now(),
  fpsAccum = 0,
  fpsFrames = 0
let tween:
  | {
      position: T.Vector3
      target: T.Vector3
      span: number
      fraction: number
      start: T.Vector3
      from: T.Vector3
      oldSpan: number
      zoom: number
    }
  | undefined
const soundtrack = new Soundscape()
function climate(next: Climate) {
  weather = next
  document.body.dataset.weather = weather
  backdrop(sky, weather)
  const day = weather === 'day',
    snow = weather === 'snow'
  hemi.color.set(day ? '#e9f4ff' : snow ? '#dce7fa' : '#eddee0')
  hemi.groundColor.set(day ? '#b9aaa0' : snow ? '#a3a5ae' : '#9b7466')
  hemi.intensity = day ? 1.35 : snow ? 1.19 : 0.64
  key.color.set(day ? '#ffecbf' : snow ? '#e0ebee' : '#ffe2c1')
  key.intensity = day ? 2.25 : snow ? 1.61 : 1.6
  rim.intensity = day ? 1.12 : snow ? 1.32 : 1.42
  front.intensity = day ? 0.39 : snow ? 0.38 : 0.27
  lastShadows = -Infinity
  lastReflection = -Infinity
  const snowColor = new T.Color('#c0cbcc')
  ;[M.tile, M.ridge, M.lightStone, M.stone, M.shadeStone].forEach((m, i) =>
    m.color.copy(initialColors[i]).lerp(snowColor, snow ? [0.79, 0.89, 0.72, 0.63, 0.36][i] : 0),
  )
  market.canal.uniforms.uDay.value = day ? 1 : 0
  $$('[data-weather]').forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.weather === weather)),
  )
}
function cameraPlan() {
  const portrait = innerWidth / innerHeight < 1,
    aspect = innerWidth / innerHeight
  let target = V(-0.9, 2.78, 0.0),
    offset = V(23, 17, 51),
    height = 39.4,
    minWidth = 45
  if (view === 'detail') {
    target = V(1.2, 4.0, 1.03)
    offset = V(23, 7.6, 38)
    height = 19.2
    minWidth = 28
  }
  if (subject === 'vault') {
    target = V(-1.64, -2.86, 4.15)
    offset = V(8.5, 3.1, 41)
    height = 12.9
    minWidth = 24
  }
  if (subject === 'tower') {
    target = V(-1.25, 10.8, -3.55)
    offset = V(16, 7.5, 41)
    height = 23.5
    minWidth = 27
  }
  if (view === 'explode') {
    target = V(-0.9, 4.96, -0.3)
    offset = V(21, 15.2, 54)
    height = 48.7
    minWidth = 57
  }
  if (portrait) {
    target.y += view === 'hero' ? 1.9 : 0.7
    minWidth = view === 'explode' ? 66 : Math.max(minWidth, 42)
  }
  return { position: target.clone().add(offset), target, span: Math.max(height, minWidth / aspect) }
}
function projection() {
  const a = innerWidth / innerHeight
  camera.left = (-span * a) / 2
  camera.right = (span * a) / 2
  camera.top = span / 2
  camera.bottom = -span / 2
  camera.updateProjectionMatrix()
}
function pose(smooth: boolean) {
  const plan = cameraPlan()
  if (smooth) {
    tween = {
      ...plan,
      fraction: 0,
      start: camera.position.clone(),
      from: controls.target.clone(),
      oldSpan: span,
      zoom: camera.zoom,
    }
  } else {
    tween = undefined
    camera.position.copy(plan.position)
    controls.target.copy(plan.target)
    span = plan.span
    camera.zoom = 1
    projection()
    controls.update()
    camera.updateMatrixWorld()
  }
}
const cardData: { title: string; en: string; anchor: Point; base: T.Group }[] = [
  { title: '青铜浑天仪', en: 'ARMILLARY SPHERE', anchor: [-1.25, 17.1, -3.55], base: upper },
  { title: '回旋走马灯', en: 'LANTERN CAROUSEL', anchor: [-3.3, 7.7, -2.5], base: upper },
  { title: '曲江画舫', en: 'PAINTED PLEASURE BOAT', anchor: [-7, 0.9, 4.8], base: street },
  { title: '暗渠巨型水车', en: 'OVERSHOT WATERWHEEL', anchor: [-5.4, -2.8, 5.45], base: lower },
  { title: '唐式筒瓦飞檐', en: 'SWEPT TILE EAVES', anchor: [2.3, 9.4, -2.5], base: upper },
  { title: '上元灯市', en: 'FESTIVAL MARKET', anchor: [11.4, 2.4, -2.5], base: street },
  { title: '青石虹桥', en: 'STONE ARCH BRIDGE', anchor: [3.65, 2.9, 3.7], base: street },
  { title: '木铜传动齿轮', en: 'HYDRAULIC GEAR TRAIN', anchor: [4.8, -2.8, 4.2], base: lower },
]
const cards = cardData.map((d, i) => {
  const el = document.createElement('div')
  el.className = 'callout ' + (i < 4 ? 'left' : 'right')
  const b = document.createElement('b')
  b.textContent = String(i + 1).padStart(2, '0')
  const text = document.createElement('div'),
    title = document.createElement('strong'),
    en = document.createElement('small')
  title.textContent = d.title
  en.textContent = d.en
  text.append(title, en)
  el.append(b, text)
  $('#callouts').append(el)
  return el
})
const leaderElements = cards.map(() => {
  const ns = 'http://www.w3.org/2000/svg',
    path = document.createElementNS(ns, 'path'),
    dot = document.createElementNS(ns, 'circle')
  path.setAttribute('fill', 'none')
  path.setAttribute('stroke', '#d1b487')
  path.setAttribute('stroke-width', '1')
  path.setAttribute('opacity', '.75')
  dot.setAttribute('r', '2.4')
  dot.setAttribute('fill', '#eec68b')
  $('#leaders').append(path, dot)
  return { path, dot }
})
function placeCards() {
  if (view !== 'explode') return
  const top =
      Math.max(
        $('.identity').getBoundingClientRect().bottom,
        $('.atmos').getBoundingClientRect().bottom,
      ) + 15,
    bottom = $('footer').getBoundingClientRect().top - 16
  const heights = Array.from({ length: 4 }, (_, i) =>
    Math.max(cards[i].offsetHeight, cards[i + 4].offsetHeight),
  )
  const gap = (bottom - top - heights.reduce((sum, h) => sum + h, 0)) / 3
  let y = top
  heights.forEach((h, i) => {
    cards[i].style.top = cards[i + 4].style.top = Math.round(y) + 'px'
    y += h + gap
  })
}
function leaders() {
  if (view !== 'explode') return
  cardData.forEach((d, i) => {
    const point = V(...d.anchor)
    if (i === 2) {
      point.x = market.boats[0].position.x
      point.z = market.boats[0].position.z
    }
    d.base.localToWorld(point).project(camera)
    const px = ((point.x + 1) * innerWidth) / 2,
      py = ((1 - point.y) * innerHeight) / 2,
      rect = cards[i].getBoundingClientRect(),
      x = i < 4 ? rect.right : rect.left,
      y = rect.top + rect.height / 2,
      dir = i < 4 ? 1 : -1
    const { path, dot } = leaderElements[i]
    path.setAttribute('d', `M${x} ${y}h${dir * 18}L${px - dir * 15} ${py}H${px}`)
    dot.setAttribute('cx', String(px))
    dot.setAttribute('cy', String(py))
  })
}
function updateHUD() {
  document.body.classList.toggle('exploded', view === 'explode')
  $$('[data-view]').forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.view === view && !subject)),
  )
  $$('[data-level]').forEach((b) => {
    b.classList.toggle('active', b.dataset.level === subject)
    b.setAttribute('aria-pressed', String(b.dataset.level === subject))
  })
  $('#festival').setAttribute('aria-pressed', String(festival))
  $('#festival small').textContent = festival ? 'Lanterns rising' : 'Release lanterns'
  placeCards()
}
function setView(next: View, smooth: boolean, level?: Level) {
  view = next
  subject = level
  document.body.dataset.view = next
  updateHUD()
  pose(smooth)
}
const surgeLength = 21
function boostArea(age: number) {
  const x = Math.min(surgeLength, Math.max(0, age))
  return 1.5 * (x - (Math.sin((x * TAU) / surgeLength) * surgeLength) / TAU)
}
function setFestival(value: boolean) {
  if (festival) extraPhase += boostArea(time - festivalStart)
  festivalStart = time
  festival = value
  updateHUD()
  $('#announcement').textContent = value ? '上元放灯 · A fresh wave of lanterns is rising.' : ''
}
function simulate(dt: number, snap = false) {
  time += dt
  if (festival && time - festivalStart >= surgeLength) setFestival(false)
  const age = festival ? Math.max(0, time - festivalStart) : 0,
    speed = 1 + (festival ? 1.5 * (1 - Math.cos((age * TAU) / surgeLength)) : 0),
    drive = time + extraPhase + (festival ? boostArea(age) : 0)
  explosion = snap
    ? view === 'explode'
      ? 1
      : 0
    : T.MathUtils.damp(explosion, view === 'explode' ? 1 : 0, 5.6, dt)
  upper.position.y = explosion * 5.28
  street.position.y = explosion * 0.64
  lower.position.y = -explosion * 3.25
  shadow.position.y = -7.46 + lower.position.y
  axes.visible = explosion > 0.04
  spindle.visible = coupler.visible = explosion > 0.035
  spindle.rotation.y = coupler.rotation.y = (drive * 0.145 * 24) / 14
  if (tween) {
    tween.fraction = Math.min(1, tween.fraction + dt * 1.2)
    const f = tween.fraction ** 2 * (3 - 2 * tween.fraction)
    camera.position.lerpVectors(tween.start, tween.position, f)
    controls.target.lerpVectors(tween.from, tween.target, f)
    span = T.MathUtils.lerp(tween.oldSpan, tween.span, f)
    camera.zoom = T.MathUtils.lerp(tween.zoom, 1, f)
    projection()
    if (tween.fraction === 1) tween = undefined
  }
  if (autoOrbit && !tween && dt) {
    const v = camera.position
      .clone()
      .sub(controls.target)
      .applyAxisAngle(V(0, 1, 0), dt * 0.039)
    camera.position.copy(controls.target).add(v)
  }
  if (manual) {
    camera.lookAt(controls.target)
  } else {
    controls.update()
  }
  camera.updateMatrixWorld()
  const rot = drive * 0.145
  vault.wheel.rotation.z = -rot
  vault.gears.forEach((g, i) => {
    g.rotation.z =
      ((i % 2 ? 1 : -1) * rot * vault.counts[0]) / vault.counts[i] +
      (i % 2 ? Math.PI / vault.counts[i] : 0)
  })
  vault.shaft.rotation.y = (rot * 24) / 14
  vault.takeoff.rotation.z = (rot * 24) / 14
  vault.drops.forEach((m, i) => (m.visible = Math.sin(time * 4.2 + i * 2.1) > -0.84))
  tower.carousel.rotation.y = drive * 0.03
  tower.equator.rotation.y = (drive * 0.42 * TAU) / 60
  tower.ecliptic.rotation.set(0.1, (drive * 0.42 * TAU) / 60, -0.32 + drive * 0.016)
  market.lotus.position.set(
    0.047 * Math.sin(time * 0.49),
    0.017 * Math.sin(time * 0.91),
    0.029 * Math.cos(time * 0.64),
  )
  const phase = 0.034 * drive
  market.boats[0].position.set(
    11.7 * Math.sin(phase - 0.68),
    -0.32 + Math.sin(time * 1.32) * 0.027,
    4.78 + 0.2 * Math.sin(phase),
  )
  market.boats[1].position.set(
    12.2 * Math.sin(phase + 1.97),
    -0.33 + Math.sin(time * 1.41 + 0.5) * 0.025,
    3.1 + 0.19 * Math.sin(phase + 0.3),
  )
  market.boats.forEach((b, i) => {
    const heading = Math.tanh(7 * Math.cos(phase + (i ? 1.97 : -0.68)))
    b.rotation.y = (-(1 - heading) * Math.PI) / 2 + Math.sin(time * 0.41 + i) * 0.013
    b.rotation.x = 0.013 * Math.sin(time * 1.4 + i)
  })
  for (const w of [market.canal, underground]) {
    w.uniforms.uTime.value = drive
    w.uniforms.boats.value.set(market.boats[0].position.x, market.boats[1].position.x)
  }
  aloft = animateAir(time, weather, festival, age, camera)
  $('#rpm').textContent = (0.42 * speed).toFixed(2)
  $('#flow').textContent = (18.6 * speed + 0.21 * Math.sin(time * 0.58)).toFixed(1)
  $('#aloft').textContent = String(aloft)
  market.flags.forEach((g, i) => {
    g.rotation.z = 0.05 * Math.sin(time * 1.44 + i)
    g.rotation.y = 0.4 * Math.sin(time * 0.87 + i)
    const flag = g.getObjectByName('wine-pennant') as T.Mesh
    if (flag) {
      const pos = flag.geometry.attributes.position
      for (let k = 0; k < pos.count; k++) {
        const u = (pos.getX(k) + 0.455) / 0.91
        pos.setZ(
          k,
          u * (0.18 * Math.sin(u * 6 - time * 2.2 + i) + 0.055 * Math.sin(u * 11 - time * 3.2)),
        )
      }
      pos.needsUpdate = true
    }
  })
  if (snap || manual || Math.abs(time - lastShadows) > 0.27 || tween) {
    renderer.shadowMap.needsUpdate = true
    lastShadows = time
  }
  if (snap || manual || Math.abs(time - lastReflection) > 0.085 || tween) {
    mirror()
    lastReflection = time
  }
  lastRaster = draw(scene, camera)
  leaders()
}
function resize() {
  renderer.setSize(innerWidth, innerHeight, false)
  backdrop(sky, weather)
  pose(false)
  placeCards()
  simulate(0, true)
}
function userAction() {
  manual = false
  pastTime = performance.now()
}
controls.addEventListener('start', () => {
  userAction()
  tween = undefined
  autoOrbit = false
})
canvas.addEventListener('dblclick', () => {
  userAction()
  setView(view, true, subject)
})
$$('[data-view]').forEach((b) =>
  b.addEventListener('click', () => {
    userAction()
    setView(b.dataset.view as View, true)
  }),
)
$$('[data-weather]').forEach((b) =>
  b.addEventListener('click', () => {
    userAction()
    climate(b.dataset.weather as Climate)
  }),
)
$$('[data-level]').forEach((b) =>
  b.addEventListener('click', () => {
    userAction()
    const l = b.dataset.level as Level
    if (subject === l) setView('hero', true)
    else setView('detail', true, l)
  }),
)
$('#festival').addEventListener('click', () => {
  userAction()
  setFestival(true)
})
let soundBusy = false
$('#audio').addEventListener('click', async () => {
  if (soundBusy) return
  soundBusy = true
  try {
    const on = await soundtrack.toggle()
    $('#audio').setAttribute('aria-pressed', String(on))
    $('#announcement').textContent = on ? '盛唐原声已开启' : '盛唐原声已关闭'
  } finally {
    soundBusy = false
  }
})
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
  const key = e.key.toLowerCase()
  if (key === 'm') {
    $('#audio').click()
    return
  }
  if (key === ' ' && document.activeElement instanceof HTMLButtonElement) {
    e.preventDefault()
  }
  if (!['1', '2', '3', '4', ' '].includes(key)) return
  e.preventDefault()
  userAction()
  if (key === '3') {
    const names: Climate[] = ['lantern', 'day', 'snow']
    climate(names[(names.indexOf(weather) + 1) % 3])
  } else if (key === ' ') setFestival(true)
  else setView(key === '1' ? 'hero' : key === '2' ? 'detail' : 'explode', true)
})
function calloutMetrics() {
  if (view !== 'explode') return { calloutCount: 0, calloutOverlaps: 0, calloutOutOfBounds: 0 }
  const rects = cards.map((c) => c.getBoundingClientRect()),
    huds = [$('.mast'), $('.identity'), $('.atmos'), $('footer')].map((e) => e.getBoundingClientRect())
  const overlap = (a: DOMRect, b: DOMRect) =>
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  return {
    calloutCount: rects.length,
    calloutOverlaps: rects.reduce(
      (n, r, i) => n + [...rects.slice(i + 1), ...huds].filter((b) => overlap(r, b)).length,
      0,
    ),
    calloutOutOfBounds: rects.filter(
      (r) => r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5,
    ).length,
  }
}
declare global {
  interface Window {
    __setDioramaState: (o: Options) => void
    __advanceSimulation: (dt: number) => void
    __setCameraPose: (p: Point, t: Point) => void
    __getDioramaMetrics: () => Record<string, string | number | boolean>
  }
}
window.__setDioramaState = (opts = {}) => {
  manual = true
  tween = undefined
  if (Number.isFinite(opts.time)) {
    time = opts.time!
    extraPhase = 0
    festivalStart = time
  }
  if (opts.weather) climate(opts.weather)
  if (opts.view || opts.exploded !== undefined)
    setView(
      opts.exploded === true
        ? 'explode'
        : opts.exploded === false && opts.view !== 'detail'
          ? 'hero'
          : (opts.view ?? 'hero'),
      false,
    )
  if (opts.autoOrbit !== undefined) autoOrbit = opts.autoOrbit
  if (opts.festival !== undefined) setFestival(opts.festival)
  simulate(0, true)
}
window.__advanceSimulation = (dt) => {
  manual = true
  if (Number.isFinite(dt)) simulate(Math.max(0, dt))
}
window.__setCameraPose = (pos, target) => {
  manual = true
  tween = undefined
  autoOrbit = false
  camera.position.set(...pos)
  controls.target.set(...target)
  camera.lookAt(controls.target)
  simulate(0, true)
}
window.__getDioramaMetrics = () => ({
  fps: Math.round(fps * 10) / 10,
  triangles: lastRaster.triangles,
  drawCalls: lastRaster.calls,
  weather,
  view,
  exploded: view === 'explode',
  festival,
  ...calloutMetrics(),
})
window.addEventListener('resize', resize)
climate('lantern')
updateHUD()
resize()
function frame(now: number) {
  const delta = Math.max(0, (now - pastTime) / 1000)
  pastTime = now
  if (!manual) {
    fpsAccum += delta
    fpsFrames++
    if (fpsAccum > 0.65) {
      fps = fpsFrames / Math.max(fpsAccum, 0.001)
      fpsAccum = 0
      fpsFrames = 0
    }
    simulate(Math.min(delta, 0.12))
  }
  requestAnimationFrame(frame)
}
pastTime = performance.now()
requestAnimationFrame(frame)
