import './style.css'
import * as T from 'three'
import { geoScene, snowCover, waterClock, waterNight, waterMirror, reflectedScene } from './geology'
import { pavilion, lanternLight, wick, lampPulse } from './pavilion'
import { buddha } from './buddha'
import { oasis } from './oasis'
import { backdrop } from './paint'
import { SilkRoadAudio } from './audio'
import { icons, notes } from './interface'
import { v, seeded, pi, TAU, type V, canvas, tex } from './craft'

type Weather = 'sunset' | 'night' | 'snow'
type View = 'hero' | 'detail' | 'explode'
type Options = {
  view?: View
  weather?: Weather
  exploded?: boolean
  explodeProgress?: number
  ceremony?: boolean
  time?: number
  autoOrbit?: boolean
}
const $ = <E extends HTMLElement = HTMLElement>(s: string) => document.querySelector<E>(s)!
icons()
const selectNote = notes()
const renderer = new T.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
})
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6))
renderer.setClearColor(0, 0)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.shadowMap.autoUpdate = false
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.07
$('#world').append(renderer.domElement)
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-70, 70, 38, -38, 0.15, 500)
const ground = geoScene(),
  tower = pavilion(ground.band),
  statue = buddha(),
  grove = oasis()
scene.add(
  ground.shadow,
  ground.geology,
  ground.earth,
  ground.chamber,
  ground.galleries,
  ground.roof,
  tower.root,
  statue,
  grove,
)
const hemi = new T.HemisphereLight(0xffe6c9, 0xa8896f, 1.32),
  sun = new T.DirectionalLight(0xffd1a4, 2.45),
  rim = new T.DirectionalLight(0xffdec0, 1.08)
sun.position.set(-57, 55, 37)
sun.target.position.set(0, 16, -2)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, {
  left: -56,
  right: 56,
  top: 46,
  bottom: -38,
  near: 0.5,
  far: 170,
})
sun.shadow.normalBias = 0.095
sun.shadow.bias = -0.00018
rim.position.set(33, 45, -29)
const grottoLight = new T.SpotLight(0xffda9b, 640, 85, 0.64, 0.65, 1.7)
grottoLight.position.set(20, 39, 11)
grottoLight.target.position.set(13, 32, -4.7)
const bounce = new T.PointLight(0xffbc79, 85, 39, 1.6)
bounce.position.set(13, 15, 2.3)
scene.add(hemi, sun, sun.target, rim, grottoLight, grottoLight.target, bounce)
const shaftCanvas = canvas(128, 256),
  sc = shaftCanvas.getContext('2d')!,
  pixels = sc.createImageData(128, 256)
for (let j = 0; j < 256; j++)
  for (let i = 0; i < 128; i++) {
    const a = (j * 128 + i) * 4,
      u = i / 127,
      t = j / 255,
      edge = Math.sin(u * pi) ** 2.2
    pixels.data[a] = 255
    pixels.data[a + 1] = 216
    pixels.data[a + 2] = 143
    pixels.data[a + 3] = Math.round(255 * edge * (0.1 + 0.9 * t) * Math.sin(t * pi) ** 0.55)
  }
sc.putImageData(pixels, 0, 0)
const shaftMat = new T.MeshBasicMaterial({
  map: tex(shaftCanvas),
  transparent: true,
  opacity: 0.09,
  depthWrite: false,
  side: T.DoubleSide,
  blending: T.AdditiveBlending,
  toneMapped: false,
})
const rays = new T.Group()
for (let i = 0; i < 3; i++) {
  const g = new T.PlaneGeometry(1, 1),
    m = new T.Mesh(g, shaftMat)
  m.position.set(14.1 + i * 1.7, 24.7 - i * 0.17, -0.35 - i * 0.49)
  m.scale.set(1.5 + i * 0.48, 27, 1)
  m.rotation.z = -0.32
  rays.add(m)
}
scene.add(rays)
const random = seeded(96096)
const uniforms = {
  clock: { value: 0 },
  climate: { value: 0 },
  cer: { value: 0 },
  pixel: { value: 1 },
}
const pts = new Float32Array(1300 * 3),
  seeds = new Float32Array(1300)
for (let i = 0; i < 1300; i++) {
  pts[i * 3] = (random() - 0.5) * 102
  pts[i * 3 + 1] = random() * 56
  pts[i * 3 + 2] = (random() - 0.5) * 53
  seeds[i] = random()
}
const pg = new T.BufferGeometry()
pg.setAttribute('position', new T.BufferAttribute(pts, 3))
pg.setAttribute('seed', new T.BufferAttribute(seeds, 1))
const particles = new T.Points(
  pg,
  new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute float seed;uniform float clock,climate,cer,pixel;varying float opacity;varying float k;void main(){vec3 p=position;k=climate;opacity=.0;
 if(climate>1.5){p.y=mod(p.y-clock*(1.7+seed*1.8),56.);p.x=mod(p.x+51.+clock*.7+sin(clock*.5+seed*39.),102.)-51.;opacity=.36+.36*seed;}
 else if(climate>.5){p.x=mod(p.x+51.+clock*(2.+seed*3.),102.)-51.;p.y=p.y*.53+sin(p.x*.13+seed*9.);opacity=.07+.19*seed;}
 else{p.x=mod(p.x+51.+clock*.25,102.)-51.;p.y=mod(p.y+clock*.18,56.);opacity=seed>.82?.18:0.;if(seed<.41){p.x=12.8+position.x*.095+sin(clock*.35+seed*30.);p.z=position.z*.08;p.y=mod(position.y+clock*.4,32.)+4.;opacity=cer*.68;}}
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=(climate>1.5?1.15+seed*1.7:1.0+seed*.9)*pixel;}`,
    fragmentShader: `varying float opacity;varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(k>1.5?vec3(.93,.95,.94):vec3(.91,.74,.44),opacity*(1.-d*d));}`,
  }),
)
particles.frustumCulled = false
scene.add(particles)
const axisG = new T.Group(),
  axisMat = new T.LineDashedMaterial({
    color: 0xd6b677,
    dashSize: 0.56,
    gapSize: 0.38,
    transparent: true,
    opacity: 0.83,
  })
function axis(a: V, b: V) {
  const line = new T.Line(new T.BufferGeometry().setFromPoints([v(a), v(b)]), axisMat)
  line.computeLineDistances()
  axisG.add(line)
}
for (const y of [4.3, 20.3, 38.1]) axis([-9, y, -2], [-20, y + 1.6, 17])
for (const x of [1.5, 25]) axis([x, 35, -7], [x, 50, -7])
for (const y of [12.5, 22.7]) axis([-27, y, 2], [-29, y, 11])
scene.add(axisG)
const state = {
  weather: 'sunset' as Weather,
  view: 'hero' as View,
  exploded: false,
  explodeProgress: 0,
  ceremony: false,
  time: 0,
  autoOrbit: false,
}
let ceremonyStart = 0,
  explosionTarget = 0,
  manual = false,
  zoom = 1,
  frustum = 73,
  orbitA = 0.325,
  orbitB = 0.245,
  offsetX = 0.59,
  offsetY = 0.52,
  tween = 0,
  last = performance.now(),
  fps = 60
const aim = new T.Vector3(0, 19.2, 0),
  fromAim = aim.clone()
let fromA = 0,
  fromB = 0,
  fromF = 0,
  fromX = 0,
  fromY = 0,
  fromZoom = 1,
  poseLocked = false
const W = () => innerWidth,
  H = () => innerHeight
function preset(view: View) {
  const small = W() < 800,
    portrait = W() / H() < 0.88
  if (view === 'detail')
    return {
      a: 0.13,
      b: -0.095,
      f: portrait ? 67 : 55.6,
      x: portrait ? 0.5 : 0.604,
      y: portrait ? 0.59 : 0.503,
      p: new T.Vector3(12.7, 21.4, -5.9),
    }
  if (view === 'explode')
    return {
      a: 0.39,
      b: 0.235,
      f: Math.max(88, portrait ? 155 : 101 / (W() / H()) + 13),
      x: 0.51,
      y: portrait ? 0.57 : 0.51,
      p: new T.Vector3(-2, 21, 1),
    }
  return {
    a: 0.428,
    b: 0.302,
    f: Math.max(81, (small ? 99 : 136) / (W() / H())),
    x: portrait ? 0.505 : small ? 0.55 : 0.582,
    y: portrait ? 0.572 : 0.462,
    p: new T.Vector3(-0.4, 19.5, 0),
  }
}
function proj() {
  const ht = frustum / zoom,
    wd = (ht * W()) / H()
  camera.left = -wd * offsetX
  camera.right = wd * (1 - offsetX)
  camera.top = ht * offsetY
  camera.bottom = -ht * (1 - offsetY)
  camera.updateProjectionMatrix()
}
function orbit() {
  if (!poseLocked) {
    const rad = 128,
      flat = rad * Math.cos(orbitB)
    camera.position
      .copy(aim)
      .add(new T.Vector3(Math.sin(orbitA) * flat, Math.sin(orbitB) * rad, Math.cos(orbitA) * flat))
    camera.lookAt(aim)
  }
  camera.updateMatrixWorld()
  proj()
}
function reset(smooth = false) {
  poseLocked = false
  const p = preset(state.view)
  if (smooth) {
    fromAim.copy(aim)
    fromA = orbitA
    fromB = orbitB
    fromF = frustum
    fromX = offsetX
    fromY = offsetY
    fromZoom = zoom
    tween = 1
  } else {
    tween = 0
    aim.copy(p.p)
    orbitA = p.a
    orbitB = p.b
    frustum = p.f
    offsetX = p.x
    offsetY = p.y
    zoom = 1
  }
  orbit()
}
function setWeather(w: Weather) {
  state.weather = w
  document.body.dataset.weather = w
  document
    .querySelectorAll<HTMLElement>('button[data-weather]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.weather === w)))
  const night = w === 'night',
    snow = w === 'snow'
  tower.climate(night)
  snowCover.value = snow ? 0.86 : 0
  waterNight.value = night ? 1 : 0
  uniforms.climate.value = night ? 1 : snow ? 2 : 0
  hemi.color.set(night ? '#91a9ca' : snow ? '#d5e0e9' : '#ffe6ca')
  hemi.groundColor.set(night ? '#5f5950' : snow ? '#c6bca9' : '#ac8c6c')
  hemi.intensity = night ? 0.72 : snow ? 1.14 : 1.02
  sun.color.set(night ? '#a2bde7' : snow ? '#e4dfcf' : '#ffd2a6')
  sun.intensity = night ? 1.12 : snow ? 1.58 : 2.12
  rim.color.set(night ? '#8daec9' : snow ? '#f7e6d6' : '#ffd0a3')
  rim.intensity = night ? 0.55 : 1.1
  lanternLight.emissiveIntensity = night ? 1.6 : 1.06
  bounce.intensity = night ? 71 : 35
  backdrop(w)
  renderer.shadowMap.needsUpdate = true
}
function startCer(on: boolean) {
  state.ceremony = on
  ceremonyStart = state.time
  $('#ceremony').setAttribute('aria-pressed', String(on))
}
function viewMode(view: View, smooth = false) {
  state.view = view
  document.body.dataset.view = view
  explosionTarget = view === 'explode' ? 1 : 0
  state.exploded = view === 'explode'
  if (!smooth) state.explodeProgress = explosionTarget
  document
    .querySelectorAll<HTMLElement>('button[data-view]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)))
  if (view === 'detail') selectNote(1)
  else if (view === 'hero') selectNote(0)
  reset(smooth)
  layoutCards()
}
const cardData = [
  ['鎏金宝顶', '塔刹、宝珠及牵引铜链', [-9.25, 45.8, 7.45], 'tower'],
  ['九重飞檐', '筒瓦垄脊与挑檐风铎', [-13, 32, 12], 'tower'],
  ['梁枋斗拱', '柱头承托出跳木构', [-16, 12.75, 12], 'tower'],
  ['悬挑栈道', '木梁嵌入砂砾岩崖体', [-29, 12.5, 4.1], 'walk'],
  ['覆斗藻井', '叠涩顶层与莲花纹心', [14, 39, -5], 'roof'],
  ['飞天壁画', '矿物设色与飘带纹样', [21.8, 30, -12], 'fixed'],
  ['弥勒北大像', '石胎泥塑，通高 35.5 米', [13, 28, -3.5], 'fixed'],
  ['莲花须弥座', '重瓣莲台与观佛回廊', [17, 4.2, -2], 'fixed'],
] as const
const svg = document.querySelector<SVGSVGElement>('#leaders')!,
  ns = 'http://www.w3.org/2000/svg'
const cards = cardData.map(([title, desc], i) => {
  const el = document.createElement('div')
  el.className = 'cad'
  el.innerHTML = '<b>0' + (i + 1) + '</b><strong>' + title + '</strong><small>' + desc + '</small>'
  $('#cards').append(el)
  const line = document.createElementNS(ns, 'polyline')
  line.classList.add('cad-line')
  svg.append(line)
  const dot = document.createElementNS(ns, 'circle')
  dot.setAttribute('r', '2.3')
  dot.setAttribute('fill', '#ead4aa')
  svg.append(dot)
  return { el, line, dot }
})
const pins = [
  ['九层楼', [-13.8, 34.9, 12], 0],
  ['北大像', [19.7, 27.3, -0.1], 1],
  ['月牙泉', [24.8, 1.5, 18.2], 2],
].map(([name, pt, n], i) => {
  const b = document.createElement('button')
  b.className = 'pin'
  b.innerHTML = '<b>0' + (i + 1) + '</b>' + name
  b.ariaLabel = '阅读' + name + '手记'
  b.onclick = () => selectNote(n as number)
  $('#pins').append(b)
  return { b, p: v(pt as V) }
})
function layoutCards() {
  const show = state.view === 'explode'
  $('#cards').hidden = !show
  svg.style.display = show ? 'block' : 'none'
  if (!show) return
  const margin = parseFloat(getComputedStyle($('.intro')).left),
    top =
      Math.max(
        $('.mast').getBoundingClientRect().bottom,
        $('.intro').getBoundingClientRect().bottom,
        $('.climate').getBoundingClientRect().bottom,
      ) + 22,
    bottom = ($('.dock').getBoundingClientRect().top || H()) - 20
  cards.forEach(({ el }, i) => {
    el.style.left = i < 4 ? margin + 'px' : 'auto'
    el.style.right = i >= 4 ? margin + 'px' : 'auto'
    const ratio = ((i % 4) + 0.5) / 4
    el.style.top = top + (bottom - top) * ratio - el.offsetHeight / 2 + 'px'
  })
}
const p2 = (p: T.Vector3) => {
  const q = p.clone().project(camera)
  return [(q.x * 0.5 + 0.5) * W(), (-q.y * 0.5 + 0.5) * H()]
}
function labels() {
  $('#pins').style.display = state.view === 'hero' ? 'block' : 'none'
  if (state.view === 'hero') {
    const safe = $('.dock').getBoundingClientRect().top - 24
    for (const { b, p } of pins) {
      const [x, y] = p2(p)
      b.style.left = x + 19 + 'px'
      b.style.top = y - 18 + 'px'
      b.hidden = x < 0 || x > W() - 95 || y > safe || y < 76 || Math.abs(orbitA - 0.335) > 1.16
    }
  }
  if (state.view === 'explode') {
    cards.forEach(({ el, line, dot }, i) => {
      const p = v([...cardData[i][2]] as V),
        parent = cardData[i][3]
      if (parent === 'tower') p.add(tower.root.position)
      if (parent === 'walk') p.add(ground.galleries.position)
      if (parent === 'roof') p.add(ground.roof.position)
      const [tx, ty] = p2(p),
        r = el.getBoundingClientRect(),
        left = i < 4,
        x = left ? r.right : r.left,
        y = r.top + r.height * 0.5,
        k = left ? 1 : -1
      line.setAttribute(
        'points',
        x +
          ',' +
          y +
          ' ' +
          (x + k * 13) +
          ',' +
          y +
          ' ' +
          (x + (tx - x) * 0.66) +
          ',' +
          ty +
          ' ' +
          tx +
          ',' +
          ty,
      )
      dot.setAttribute('cx', String(tx))
      dot.setAttribute('cy', String(ty))
    })
  }
  $('.compass svg').style.transform = 'rotate(' + (-orbitA * 180) / pi + 'deg)'
  $('.ruler').style.width = Math.max(24, (10 * H() * zoom) / frustum) + 'px'
}
// An unsigned-byte planar reflection captures the actual cliff and timber facade.
const reflectionTarget = new T.WebGLRenderTarget(640, 360, {
  type: T.UnsignedByteType,
  depthBuffer: true,
  samples: 0,
})
reflectionTarget.texture.colorSpace = T.LinearSRGBColorSpace
reflectedScene.value = reflectionTarget.texture
const reflectedCamera = new T.OrthographicCamera(),
  mirrorNormal = new T.Vector3(0, 1, 0)
let reflectionKey = ''
function reflectWater() {
  const key = [
    state.weather,
    state.explodeProgress,
    state.ceremony ? Math.floor(state.time * 6) : -1,
    camera.matrixWorld.elements,
    camera.projectionMatrix.elements,
  ].join('|')
  if (key === reflectionKey) return
  reflectionKey = key
  reflectedCamera.copy(camera)
  reflectedCamera.position.y = 1.98 - camera.position.y
  const direction = camera.getWorldDirection(new T.Vector3()).reflect(mirrorNormal)
  reflectedCamera.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(mirrorNormal)
  reflectedCamera.lookAt(reflectedCamera.position.clone().add(direction))
  reflectedCamera.updateMatrixWorld()
  waterMirror.value.multiplyMatrices(
    reflectedCamera.projectionMatrix,
    reflectedCamera.matrixWorldInverse,
  )
  const update = renderer.shadowMap.needsUpdate
  ground.earth.visible = false
  ground.shadow.visible = false
  axisG.visible = false
  renderer.setRenderTarget(reflectionTarget)
  renderer.render(scene, reflectedCamera)
  renderer.setRenderTarget(null)
  ground.earth.visible = true
  ground.shadow.visible = true
  axisG.visible = state.explodeProgress > 0.06
  renderer.shadowMap.needsUpdate = update
}
function render() {
  const p = state.explodeProgress
  const e = p * p * (3 - 2 * p)
  tower.root.position.set(-8.5 * e, 2.05 * e, 13.7 * e)
  ground.roof.position.set(0, 9.7 * e, -2.1 * e)
  ground.galleries.position.set(-2.2 * e, 0.85 * e, 6.3 * e)
  axisG.visible = p > 0.06
  const time = state.time,
    elapsed = time - ceremonyStart
  if (state.ceremony && elapsed >= 12) startCer(false)
  const cer = state.ceremony ? Math.sin(pi * Math.max(0.018, Math.min(0.995, elapsed / 12))) : 0,
    night = state.weather === 'night'
  tower.animate(time, cer)
  waterClock.value = time
  uniforms.clock.value = time
  uniforms.cer.value = cer
  uniforms.pixel.value = renderer.getPixelRatio()
  rays.position.x = cer * Math.sin(elapsed * 0.54) * 3.4
  rays.rotation.z = cer * Math.sin(elapsed * 0.5) * 0.09
  shaftMat.opacity = (night ? 0.023 : 0.125) + 0.28 * cer
  grottoLight.intensity = (night ? 325 : 251) + 245 * cer
  grottoLight.target.position.x = 13 + cer * Math.sin(elapsed * 0.5) * 4
  lampPulse.value = cer * (0.7 + 0.3 * Math.sin(time * 5))
  wick.emissiveIntensity = 1.25 + cer * (0.8 + 0.3 * Math.sin(time * 7))
  reflectWater()
  renderer.render(scene, camera)
  labels()
}
function advance(dt: number) {
  const step = Math.max(0, Number.isFinite(dt) ? dt : 0)
  state.time += step
  if (tween > 0) {
    tween = Math.max(0, tween - step / 0.93)
    const k = 1 - tween * tween * (3 - 2 * tween),
      p = preset(state.view)
    aim.lerpVectors(fromAim, p.p, k)
    orbitA = T.MathUtils.lerp(fromA, p.a, k)
    orbitB = T.MathUtils.lerp(fromB, p.b, k)
    frustum = T.MathUtils.lerp(fromF, p.f, k)
    offsetX = T.MathUtils.lerp(fromX, p.x, k)
    offsetY = T.MathUtils.lerp(fromY, p.y, k)
    zoom = T.MathUtils.lerp(fromZoom, 1, k)
    orbit()
  }
  const delta = explosionTarget - state.explodeProgress
  if (Math.abs(delta) > 0.00001) {
    state.explodeProgress += Math.sign(delta) * Math.min(Math.abs(delta), step / 0.99)
    renderer.shadowMap.needsUpdate = true
  }
  if (state.autoOrbit) {
    orbitA += step * 0.075
    poseLocked = false
    orbit()
  }
  render()
}
function setState(o: Options) {
  manual = true
  reflectionKey = ''
  if (o.time !== undefined && Number.isFinite(o.time)) state.time = o.time
  if (o.weather) setWeather(o.weather)
  if (o.view) viewMode(o.view)
  if (o.exploded !== undefined) {
    if (!o.view) viewMode(o.exploded ? 'explode' : 'hero')
    state.exploded = o.exploded
    state.explodeProgress = explosionTarget = o.exploded ? 1 : 0
  }
  if (o.explodeProgress !== undefined) {
    const p = T.MathUtils.clamp(o.explodeProgress, 0, 1)
    if (!o.view && p > 0 && state.view !== 'explode') viewMode('explode')
    state.explodeProgress = p
    explosionTarget = p
    state.exploded = p > 0
  }
  if (o.autoOrbit !== undefined) state.autoOrbit = o.autoOrbit
  if (o.ceremony !== undefined) startCer(o.ceremony)
  renderer.shadowMap.needsUpdate = true
  render()
}
function metrics() {
  const rs = state.view === 'explode' ? cards.map((c) => c.el.getBoundingClientRect()) : []
  const hds = ['.mast', '.intro', '.climate', '.dock', '.footline'].map((s) =>
      $(s).getBoundingClientRect(),
    ),
    intersect = (a: DOMRect, b: DOMRect) =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  let overlaps = 0
  rs.forEach((r, i) => {
    for (const b of [...rs.slice(i + 1), ...hds]) if (intersect(r, b)) overlaps++
  })
  return {
    fps: Math.round(fps),
    triangles: renderer.info.render.triangles,
    drawCalls: renderer.info.render.calls,
    weather: state.weather,
    view: state.view,
    exploded: state.exploded,
    explodeProgress: state.explodeProgress,
    calloutCount: rs.length,
    calloutOverlaps: overlaps,
    calloutOutOfBounds: rs.filter((r) => r.left < 0 || r.right > W() || r.top < 0 || r.bottom > H())
      .length,
  }
}
Object.assign(window, {
  __setDioramaState: setState,
  __advanceSimulation: (dt: number) => {
    manual = true
    advance(dt)
  },
  __setCameraPose: (pos: V, target: V) => {
    manual = true
    tween = 0
    poseLocked = true
    aim.set(...target)
    camera.position.set(...pos)
    camera.lookAt(aim)
    const d = camera.position.clone().sub(aim)
    orbitA = Math.atan2(d.x, d.z)
    orbitB = Math.asin(d.y / Math.max(0.00001, d.length()))
    orbit()
    render()
  },
  __getDioramaMetrics: metrics,
})
const audio = new SilkRoadAudio()
async function toggleAudio() {
  const on = await audio.toggle()
  $('#audio').setAttribute('aria-pressed', String(on))
  $('#audio').dataset.rms = audio.stats.rms.toFixed(4)
  $('#audio').dataset.peak = audio.stats.peak.toFixed(4)
}
$('#audio').onclick = toggleAudio
$('#ceremony').onclick = () => {
  manual = false
  startCer(!state.ceremony)
}
function immerse(on: boolean) {
  document.body.classList.toggle('immersive', on)
  $('#full').setAttribute('aria-pressed', String(on))
  $('#full').ariaLabel = on ? '退出沉浸观赏' : '进入全屏'
  $('#full').title = on ? '退出沉浸观赏' : '全屏'
  reset()
  if (on) {
    offsetX = 0.5
    offsetY = 0.505
    orbit()
  }
  layoutCards()
  render()
}
$('#full').onclick = async () => {
  const on = !document.body.classList.contains('immersive')
  immerse(on)
  if (!on && document.fullscreenElement) {
    await document.exitFullscreen()
    return
  }
  if (on && document.fullscreenEnabled) {
    try {
      await document.documentElement.requestFullscreen()
    } catch {
      /* The in-page exhibition view remains available when the host denies native fullscreen. */
    }
  }
}
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) immerse(false)
})
document.addEventListener('keydown', (e) => {
  if (
    e.key === 'Escape' &&
    document.body.classList.contains('immersive') &&
    !document.fullscreenElement
  )
    immerse(false)
})

$('#reset').onclick = () => {
  manual = false
  state.autoOrbit = false
  reset(true)
}
document.querySelectorAll<HTMLElement>('button[data-weather]').forEach(
  (b) =>
    (b.onclick = () => {
      manual = false
      setWeather(b.dataset.weather as Weather)
    }),
)
document.querySelectorAll<HTMLElement>('button[data-view]').forEach(
  (b) =>
    (b.onclick = () => {
      manual = false
      viewMode(b.dataset.view as View, true)
    }),
)
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return
  const b = (
    {
      '1': 'button[data-view=hero]',
      '2': 'button[data-view=detail]',
      '4': 'button[data-view=explode]',
      m: '#audio',
      M: '#audio',
      ' ': '#ceremony',
    } as Record<string, string>
  )[e.key]
  if (e.key === '3') {
    e.preventDefault()
    manual = false
    setWeather(({ sunset: 'night', night: 'snow', snow: 'sunset' } as const)[state.weather])
  } else if (b) {
    e.preventDefault()
    $(b).click()
  }
})
const el = renderer.domElement,
  active = new Map<number, { x: number; y: number }>()
el.addEventListener('pointerdown', (e) => {
  active.set(e.pointerId, { x: e.clientX, y: e.clientY })
  el.setPointerCapture(e.pointerId)
  manual = false
  tween = 0
  state.autoOrbit = false
  poseLocked = false
})
el.addEventListener('pointermove', (e) => {
  const old = active.get(e.pointerId)
  if (!old) return
  if (active.size === 1) {
    orbitA -= (e.clientX - old.x) * 0.0052
    orbitB = T.MathUtils.clamp(orbitB + (e.clientY - old.y) * 0.004, -0.18, 1.23)
  } else {
    const other = [...active.entries()].find(([id]) => id !== e.pointerId)![1],
      a = Math.hypot(old.x - other.x, old.y - other.y),
      b = Math.hypot(e.clientX - other.x, e.clientY - other.y)
    zoom = T.MathUtils.clamp((zoom * b) / Math.max(1, a), 0.55, 3.2)
  }
  active.set(e.pointerId, { x: e.clientX, y: e.clientY })
  orbit()
})
for (const evt of ['pointerup', 'pointercancel', 'lostpointercapture'])
  el.addEventListener(evt, (e) => active.delete((e as PointerEvent).pointerId))
el.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    manual = false
    tween = 0
    zoom = T.MathUtils.clamp(zoom * Math.exp(-e.deltaY * 0.0013), 0.55, 3.2)
    proj()
  },
  { passive: false },
)
function size() {
  renderer.setSize(W(), H())
  backdrop(state.weather)
  reset()
  layoutCards()
  render()
}
window.addEventListener('resize', size)
setWeather('sunset')
viewMode('hero')
size()
document.body.dataset.ready = 'true'
function frame(t: number) {
  const dt = (t - last) / 1000
  last = t
  if (!manual && dt > 0 && dt < 1) fps = fps * 0.94 + 0.06 / dt
  if (!manual) advance(Math.min(0.1, dt))
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
