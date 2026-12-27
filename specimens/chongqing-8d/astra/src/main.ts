import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import './style.css'
import { group, box, rod, bake, motion, snowCaps, V, glow } from './craft'
import { elevated, oldStreet } from './architecture'
import { streets, subterranean, pedestal, climateUniform, clockUniform, fallen } from './ground'
import { transport } from './transit'
import { breeze } from './life'
import { backdrop, contactShadow, precipitation, vapor, Weather } from './ambience'
import { Soundscape } from './audio'
import { optics } from './optics'
import { pavementReflection } from './water'
import { studioEnvironment, detailing } from './finishes'

type View = 'hero' | 'street' | 'explode'
interface State {
  view: View
  weather: Weather
  exploded: boolean
  convergence: boolean
  autoOrbit: boolean
  time: number
}
const state: State = {
  view: 'hero',
  weather: 'rain',
  exploded: false,
  convergence: false,
  autoOrbit: false,
  time: 0,
}
const $ = <E extends HTMLElement = HTMLElement>(q: string) => document.querySelector<E>(q)!
const paths: Record<string, string> = {
  rain: '<path d="M5 13a3.6 3.6 0 0 1-.4-7.2A5 5 0 0 1 14 6a3.5 3.5 0 0 1 .5 7H5ZM6 16l-1 2m5-2-1 2m5-2-1 2"/>',
  sun: '<circle cx="10" cy="10" r="3.4"/><path d="M10 1v2m0 14v2M1 10h2m14 0h2M3.6 3.6l1.5 1.5m9.8 9.8 1.5 1.5m0-12.8-1.5 1.5m-9.8 9.8-1.5 1.5"/>',
  snow: '<path d="M10 1v18M2.2 5.5l15.6 9M2.2 14.5l15.6-9M7.7 2.8 10 5l2.3-2.2M7.7 17.2 10 15l2.3 2.2M2.9 8.3l3.1-.4-.9-3m9.8 10.2-.9-3 3.1-.4M2.9 11.7l3.1.4-.9 3m9.8-10.2-.9 3 3.1.4"/>',
  sound: '<path d="M2 9v2m3-6v10m3-8v6m3-11v16m3-13v10m3-7v4"/>',
  cross: '<path d="m2 5 8-4 8 4-8 4zM2 10l8 4 8-4M2 15l8 4 8-4"/>',
  mouse: '<rect x="5" y="1.5" width="10" height="17" rx="5"/><path d="M10 4v3"/>',
}
function icon(k: string, s = 15) {
  return (
    '<svg aria-hidden="true" width="' +
    s +
    '" height="' +
    s +
    '" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">' +
    paths[k] +
    '</svg>'
  )
}
document
  .querySelectorAll<HTMLElement>('[data-weather]')
  .forEach((b) => (b.querySelector('b')!.innerHTML = icon(b.dataset.weather!)))
$('.soundIcon').innerHTML = icon('sound')
$('.crossIcon').innerHTML = icon('cross', 24)
$('.mouseIcon').innerHTML = icon('mouse', 13)
const renderer = new T.WebGLRenderer({
  canvas: $<HTMLCanvasElement>('#display'),
  antialias: false,
  powerPreference: 'high-performance',
  alpha: false,
})
renderer.outputColorSpace = T.SRGBColorSpace
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.04
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.shadowMap.autoUpdate = false
renderer.info.autoReset = false
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(31, 1, 0.65, 230),
  controls = new OrbitControls(camera, renderer.domElement)
controls.enableDamping = false
controls.enablePan = true
controls.minDistance = 5
controls.maxDistance = 155
controls.minZoom = 0.48
controls.maxZoom = 5.5
controls.maxPolarAngle = Math.PI * 0.505
controls.minPolarAngle = 0.22
controls.rotateSpeed = 0.58
controls.zoomSpeed = 0.85
const bg = { rain: backdrop('rain'), sun: backdrop('sun'), snow: backdrop('snow') }
const hemi = new T.HemisphereLight(0xc1c7e0, 0xbb9080, 1.79),
  key = new T.DirectionalLight('#ffe1b3', 2.2),
  rim = new T.DirectionalLight('#a1bccb', 1.65),
  front = new T.DirectionalLight('#f2b79c', 0.7)
key.position.set(-17, 30, 26)
rim.position.set(18, 15, -13)
front.position.set(0, 5, 29)
scene.add(hemi, key, rim, front)
key.castShadow = true
key.shadow.mapSize.set(2048, 2048)
Object.assign(key.shadow.camera, { left: -26, right: 26, top: 29, bottom: -24, near: 0.5, far: 98 })
key.shadow.normalBias = 0.036
key.shadow.bias = -0.00022
scene.environment = studioEnvironment(renderer)
scene.environmentIntensity = 0.53
const top = group(scene),
  street = group(scene),
  under = group(scene),
  base = group(scene)
pedestal(base)
subterranean(under)
streets(street)
oldStreet(street)
elevated(top)
detailing(top, street, under)
const transit = transport(top, street, under)
for (const g of [base, under, street, top]) {
  bake(g)
  g.scale.x = 1.1
}
contactShadow(scene)
const weatherFX = precipitation(scene),
  steamFX = vapor(scene),
  post = optics(renderer),
  audio = new Soundscape()
const mirror = pavementReflection(renderer, scene, street)
let revision = 1
const axes = group(scene),
  tech = glow('#b99b70', 0.72)
for (const x of [-16.9, 16.9])
  for (const z of [-7.42, 7.48]) {
    for (let y = -10.9; y < 20.3; y += 0.72) rod(axes, [x, y, z], [x, y + 0.31, z], 0.019, tech)
    for (const y of [-6.6, 0, 8.2]) {
      box(axes, x, y, z, 0.39, 0.032, 0.032, tech)
      box(axes, x, y, z, 0.032, 0.032, 0.39, tech)
    }
  }
bake(axes)
type Anchor = [string, string, T.Object3D, number, number, number]
// One design unit represents two metres on site, or 13 1/3 mm on the 1:150 exhibit.
const scaleRule = $('.scaleRule')
const annotations: Anchor[] = [
  ['李子坝穿楼单轨', 'LIZIBA MONORAIL', top, -4.72, 8.99, -3.6],
  ['黄桷树与堡坎', 'BANYAN TERRACE', street, -14.4, 4.7, -1.9],
  ['青石板梯坎', 'BLUESTONE STEPS', street, 1.03, 1.9, 0.04],
  ['穿山地铁站台', 'MOUNTAIN METRO', under, -7.32, -2.5, 5.6],
  ['长江空中索道', 'YANGTZE CABLEWAY', transit.cabin, 0, -1.88, 0.45],
  ['巴渝木构吊脚楼', 'TIMBER STILT HOUSE', street, 6.91, 5.35, -0.48],
  ['雨夜梯坎老街', 'OLD TOWN SHOPS', street, -6.54, 1.56, 1.79],
  ['防空洞老火锅', 'SHELTER HOT POT', under, 10.46, -2.8, 6.12],
]
const callLayer = $('#callouts'),
  svg = document.querySelector<SVGSVGElement>('#leaders')!,
  ns = 'http://www.w3.org/2000/svg'
const cards = annotations.map(([cn, en], i) => {
  const e = document.createElement('div')
  e.className = 'call'
  e.innerHTML =
    '<strong>' +
    String(i + 1).padStart(2, '0') +
    '</strong><span><b>' +
    cn +
    '</b><small>' +
    en +
    '</small></span>'
  callLayer.append(e)
  const path = document.createElementNS(ns, 'path'),
    dot = document.createElementNS(ns, 'circle')
  path.setAttribute('stroke', '#c4ab85')
  path.setAttribute('stroke-opacity', '.55')
  path.setAttribute('stroke-width', '1')
  path.setAttribute('fill', 'none')
  dot.setAttribute('r', '2.35')
  dot.setAttribute('fill', '#e0c399')
  svg.append(path, dot)
  return { e, path, dot }
})
let width = 1,
  height = 1,
  radiusY = 39,
  expl = 0,
  manual = false,
  transition = false,
  poseOverride = false,
  last = performance.now(),
  fps = 60,
  peakEnd = -1,
  peakMix = 0,
  customZoom = 1,
  shadowTime = -100
const dest = V(0, 0, 0),
  look = V(0, 0, 0)
let wantH = 39,
  referenceDistance = 69
const viewPresets = {
  hero: { at: [0, 4.38, 0], dir: [37.7, 18.0, 83.5], h: 40.4 },
  street: { at: [-4.03, 4.54, 0.3], dir: [11.92, 2.62, 24.91], h: 17.55 },
  explode: { at: [0, 6.25, 0], dir: [27, 9.0, 67], h: 56.8 },
}
function preset(snap: boolean) {
  $('#exhibit').classList.remove('inspecting')
  poseOverride = false
  const v = viewPresets[state.view]
  look.fromArray(v.at)
  dest.fromArray(v.dir).add(look)
  wantH = v.h
  referenceDistance = dest.distanceTo(look)
  controls.minPolarAngle = 0.15
  controls.maxPolarAngle = Math.PI * 0.527
  customZoom = 1
  transition = true
  if (snap) {
    radiusY = wantH
    camera.position.copy(dest)
    controls.target.copy(look)
    camera.zoom = 1
    controls.update()
    transition = false
    projection()
  }
}
function projection() {
  const aspect = width / Math.max(height, 1),
    mobile = width <= 650
  const minW = poseOverride
    ? 0
    : state.view === 'street'
      ? 30
      : state.view === 'explode'
        ? mobile
          ? 57
          : 62
        : 45
  const H = Math.max(radiusY, minW / aspect) * (mobile ? 1.04 : 1)
  const offset = poseOverride
    ? 0.5
    : mobile
      ? 0.5
      : state.view === 'hero'
        ? 0.573
        : state.view === 'street'
          ? 0.566
          : 0.499
  let v = poseOverride ? 0.5 : mobile ? 0.52 : 0.448
  if (state.view === 'explode') v = mobile ? 0.506 : 0.462
  camera.aspect = aspect
  camera.fov = T.MathUtils.radToDeg(2 * Math.atan(H / (2 * Math.max(1, referenceDistance))))
  camera.setViewOffset(width, height, (0.5 - offset) * width, (0.5 - v) * height, width, height)
  camera.updateProjectionMatrix()
}
function resize() {
  revision++
  width = innerWidth
  height = $('#exhibit').clientHeight
  const dpr = Math.min(devicePixelRatio, 1.5)
  renderer.setPixelRatio(dpr)
  renderer.setSize(width, height, false)
  post.resize(Math.round(width * dpr), Math.round(height * dpr))
  projection()
  if (state.exploded) layout()
}
function applyWeather() {
  revision++
  const w = state.weather
  scene.background = bg[w]
  climateUniform.value = w === 'rain' ? 0 : w === 'sun' ? 1 : 2
  audio.setClimate(w)
  hemi.color.set(w === 'sun' ? '#dce8df' : w === 'snow' ? '#bdcfe1' : '#a9b8dc')
  hemi.groundColor.set(w === 'sun' ? '#c0a789' : w === 'snow' ? '#9b9cae' : '#665366')
  hemi.intensity = w === 'sun' ? 1.56 : 0.82
  key.color.set(w === 'sun' ? '#ffd59b' : w === 'snow' ? '#e4d6cf' : '#ced5ed')
  key.intensity = w === 'sun' ? 3.25 : w === 'snow' ? 1.41 : 1.39
  key.position.set(w === 'sun' ? -29 : -18, w === 'sun' ? 22 : 29, 24)
  rim.intensity = w === 'sun' ? 1.05 : 1.77
  front.intensity = w === 'sun' ? 0.66 : 0.41
  scene.environmentIntensity = w === 'sun' ? 0.56 : 0.47
  renderer.toneMappingExposure = w === 'sun' ? 1.08 : w === 'snow' ? 0.97 : 1.02
  for (const o of snowCaps) o.visible = w === 'snow'
  for (const o of fallen) o.visible = w !== 'snow'
  renderer.shadowMap.needsUpdate = true
  const table = {
    rain: ['巴山夜雨', 'RAINY NIGHT'],
    snow: ['山城初雪', 'FIRST SNOW'],
    sun: ['江城晴午', 'GOLDEN HOUR'],
  }
  $('#condition').textContent = table[w][0]
  $('#climateEn').textContent = table[w][1]
}
function ui() {
  document.querySelectorAll<HTMLButtonElement>('[data-view],[data-weather]').forEach((b) => {
    const on = b.dataset.view === state.view || b.dataset.weather === state.weather
    b.classList.toggle('active', on)
    b.setAttribute('aria-pressed', String(on))
  })
  $('#converge').classList.toggle('active', state.convergence)
  $('#converge').setAttribute('aria-pressed', String(state.convergence))
  $('#exhibit').classList.toggle('exploding', state.exploded)
  callLayer.hidden = !state.exploded
  svg.style.display = state.exploded ? 'block' : 'none'
  $('#sceneNum').textContent = 'FIG. ' + { hero: '01', street: '02', explode: '04' }[state.view]
  $('#sceneName').textContent = { hero: '整体轴测', street: '街巷近景', explode: '分层剖面' }[state.view]
}
function syncViewport() {
  if (width !== window.innerWidth || height !== $('#exhibit').clientHeight) resize()
}
function setState(o: Partial<State>, snap: boolean) {
  syncViewport()
  let changed = false
  if (o.view && viewPresets[o.view]) {
    state.view = o.view
    state.exploded = o.view === 'explode'
    changed = true
  }
  if (o.exploded !== undefined) {
    state.exploded = o.exploded
    if (o.exploded) state.view = 'explode'
    else if (state.view === 'explode') state.view = 'hero'
    changed = true
  }
  if (o.weather && o.weather in bg) {
    state.weather = o.weather
    applyWeather()
  }
  if (o.autoOrbit !== undefined) {
    state.autoOrbit = o.autoOrbit
    if (o.autoOrbit) poseOverride = false
  }
  if (o.time !== undefined && Number.isFinite(o.time)) state.time = o.time
  if (o.convergence !== undefined) {
    state.convergence = o.convergence
    peakEnd = o.convergence ? state.time + 8 : -1
    if (o.convergence) audio.chime()
  }
  if (changed) preset(snap)
  if (snap) {
    expl = state.exploded ? 1 : 0
    peakMix = state.convergence ? 1 : 0
  }
  ui()
  renderer.shadowMap.needsUpdate = true
}
function layout() {
  if (!state.exploded) return
  const mobile = width <= 650
  const hdr = $('.intro').getBoundingClientRect(),
    cl = $('.climates').getBoundingClientRect(),
    dock = $('.dock').getBoundingClientRect()
  const yMin = Math.max(hdr.bottom, cl.bottom) + 11,
    yMax = dock.top - 10
  const gap = mobile || height < 510 ? 4 : 9
  for (let side = 0; side < 2; side++) {
    const sideCards = cards.slice(side * 4, side * 4 + 4)
    const hs = sideCards.map((c) => c.e.offsetHeight)
    const pts = sideCards.map((_, j) => {
      const a = annotations[j + side * 4]
      return a[2].localToWorld(V(a[3], a[4], a[5])).project(camera)
    })
    const idx = [0, 1, 2, 3].sort((a, b) => pts[b].y - pts[a].y)
    const ys = [0, 0, 0, 0]
    let y = yMin
    for (const j of idx) {
      ys[j] = Math.max(y, (1 - pts[j].y) * height * 0.5 - hs[j] * 0.5)
      y = ys[j] + hs[j] + gap
    }
    y = yMax
    for (const j of [...idx].reverse()) {
      ys[j] = Math.min(ys[j], y - hs[j])
      y = ys[j] - gap
    }
    for (const j of idx) {
      const c = sideCards[j],
        w = c.e.offsetWidth,
        px = width * (mobile ? 0.027 : 0.0285),
        cx = side ? width - px - w : px,
        cy = ys[j],
        sx = side ? cx : cx + w,
        sy = cy + hs[j] * 0.5,
        tx = (pts[j].x + 1) * width * 0.5,
        ty = (1 - pts[j].y) * height * 0.5,
        elbow = sx + (side ? -1 : 1) * Math.min(36, Math.abs(tx - sx) * 0.35)
      c.e.style.transform = 'translate(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px)'
      c.path.setAttribute(
        'd',
        'M' + sx + ' ' + sy + ' H' + elbow + ' L' + tx.toFixed(1) + ' ' + ty.toFixed(1),
      )
      c.dot.setAttribute('cx', String(tx))
      c.dot.setAttribute('cy', String(ty))
    }
  }
}
function animate(dt: number) {
  state.time += dt
  const sm = 1 - Math.exp(-dt * 5.3)
  expl += ((state.exploded ? 1 : 0) - expl) * sm
  top.position.y = expl * 11.0
  street.position.y = expl * 0.4
  under.position.y = -expl * 4.75
  base.position.y = -expl * 4.75
  axes.visible = expl > 0.07
  if (transition) {
    camera.position.lerp(dest, sm)
    controls.target.lerp(look, sm)
    camera.zoom += (customZoom - camera.zoom) * sm
    radiusY += (wantH - radiusY) * sm
    projection()
    if (camera.position.distanceToSquared(dest) < 0.000003 && Math.abs(radiusY - wantH) < 0.001)
      transition = false
  }
  if (state.view === 'street' && !poseOverride && !transition && !state.autoOrbit) {
    const travel = 0.62 * Math.sin(state.time * 0.101 + 0.06)
    controls.target.copy(look)
    camera.position.copy(dest)
    controls.target.x += travel
    camera.position.x += travel * 0.84
  }
  if (state.autoOrbit && !poseOverride && !transition) {
    const off = camera.position.clone().sub(controls.target)
    off.applyAxisAngle(V(0, 1, 0), dt * 0.034)
    camera.position.copy(controls.target).add(off)
  }
  if (state.convergence && state.time >= peakEnd) {
    state.convergence = false
    ui()
  }
  const t = state.time
  peakMix += ((state.convergence ? 1 : 0) - peakMix) * (1 - Math.exp(-dt * 2.05))
  transit.update(t, peakMix)
  for (const m of motion) m.update(t)
  breeze.value = t
  clockUniform.value = t
  weatherFX(t, state.weather)
  steamFX(t, (height / 810) * camera.zoom * (state.view === 'street' || poseOverride ? 1.6 : 1))
  controls.update()
  camera.updateMatrixWorld()
  const distanceToTarget = Math.max(0.1, camera.position.distanceTo(controls.target))
  scaleRule.style.setProperty(
    '--scale-width',
    (
      (5 * height * camera.zoom) /
      (2 * distanceToTarget * Math.tan(T.MathUtils.degToRad(camera.fov * 0.5)))
    ).toFixed(1) + 'px',
  )
  if (
    manual ||
    transition ||
    Math.abs(expl - (state.exploded ? 1 : 0)) > 0.002 ||
    t < shadowTime ||
    t - shadowTime > 0.21
  ) {
    renderer.shadowMap.needsUpdate = true
    shadowTime = t
  }
  layout()
  renderer.info.reset()
  if (state.weather === 'rain') mirror(camera, t, revision, manual || transition)
  post.render(scene, camera, state.weather === 'snow' ? 0.105 : 0.185)
}
function live(o: Partial<State>) {
  manual = false
  setState(o, false)
}
document
  .querySelectorAll<HTMLButtonElement>('[data-weather]')
  .forEach((b) => (b.onclick = () => live({ weather: b.dataset.weather as Weather })))
document
  .querySelectorAll<HTMLButtonElement>('[data-view]')
  .forEach((b) => (b.onclick = () => live({ view: b.dataset.view as View })))
$('#converge').onclick = () => live({ convergence: !state.convergence })
async function toggleAudio() {
  const on = await audio.toggle()
  $('#sound').setAttribute('aria-pressed', String(on))
}
$('#sound').onclick = toggleAudio
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return
  const k = e.key.toLowerCase()
  if (k === '1' || k === '2' || k === '4')
    live({ view: k === '1' ? 'hero' : k === '2' ? 'street' : 'explode' })
  else if (k === '3') {
    const w: Weather[] = ['rain', 'sun', 'snow']
    live({ weather: w[(w.indexOf(state.weather) + 1) % 3] })
  } else if (k === 'm') void toggleAudio()
  else if (k === ' ') {
    e.preventDefault()
    live({ convergence: !state.convergence })
  }
})
controls.addEventListener('change', () => {
  revision++
})
controls.addEventListener('start', () => {
  manual = false
  transition = false
  state.autoOrbit = false
  poseOverride = true
})
function metrics() {
  const rr = state.exploded ? cards.map((c) => c.e.getBoundingClientRect()) : []
  let overlaps = 0,
    out = 0
  const hit = (a: DOMRect, b: DOMRect) =>
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  const hud = ['.mast', '.intro', '.climates', '.dock', 'footer'].map((s) =>
    $(s).getBoundingClientRect(),
  )
  rr.forEach((a, i) => {
    for (const b of rr.slice(i + 1)) if (hit(a, b)) overlaps++
    for (const b of hud) if (hit(a, b)) overlaps++
    if (a.left < 0 || a.right > width || a.top < 0 || a.bottom > height) out++
  })
  return {
    fps: +fps.toFixed(1),
    triangles: renderer.info.render.triangles,
    drawCalls: renderer.info.render.calls,
    weather: state.weather,
    view: state.view,
    exploded: state.exploded,
    convergence: state.convergence,
    calloutCount: rr.length,
    calloutOverlaps: overlaps,
    calloutOutOfBounds: out,
  }
}
Object.assign(window, {
  __setDioramaState: (o: Partial<State>) => {
    manual = true
    setState(o, true)
    animate(0)
  },
  __advanceSimulation: (dt: number) => {
    syncViewport()
    manual = true
    animate(Number.isFinite(dt) ? Math.max(0, dt) : 0)
  },
  __setCameraPose: (p: [number, number, number], t: [number, number, number]) => {
    syncViewport()
    manual = true
    transition = false
    poseOverride = true
    $('#exhibit').classList.add('inspecting')
    const distance = V(...p).distanceTo(V(...t))
    referenceDistance = Math.max(0.1, distance)
    radiusY = Math.min(72, Math.max(4.4, distance * 0.626))
    controls.minPolarAngle = 0
    controls.maxPolarAngle = Math.PI
    camera.position.fromArray(p)
    controls.target.fromArray(t)
    camera.zoom = 1
    projection()
    controls.update()
    animate(0)
  },
  __getDioramaMetrics: metrics,
})
window.addEventListener('resize', () => {
  resize()
  animate(0)
})
resize()
applyWeather()
preset(true)
ui()
animate(0)
function loop(now: number) {
  requestAnimationFrame(loop)
  const delta = (now - last) / 1000
  last = now
  if (manual || document.hidden || delta <= 0) return
  fps += (1 / Math.max(0.004, delta) - fps) * 0.045
  animate(Math.min(0.1, delta))
}
requestAnimationFrame(loop)
