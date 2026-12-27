import './style.css'
import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { mat, Pt, texture, Workshop, TAU } from './craft'
import { bridge } from './bridge'
import { buildings, landscapeBase } from './architecture'
import { merchant, botany } from './life'
import { makeWater, weatherParticles, backdrop, Weather } from './atmosphere'
import { SongSound } from './audio'
import { View, viewInfo, climates, cadLabels, makeUI } from './ui'
type Options = {
  view?: View
  weather?: Weather
  exploded?: boolean
  explodeProgress?: number
  boatPass?: boolean
  time?: number
  autoOrbit?: boolean
}
const el = <E extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<E>(s)!
const stage = el('#stage'),
  canvas = el<HTMLCanvasElement>('#model'),
  sky = el<HTMLCanvasElement>('#landscape')
makeUI()
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
  premultipliedAlpha: true,
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.shadowMap.needsUpdate = true
renderer.setClearColor('#000000', 0)
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.06
renderer.info.autoReset = false
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(30, 1, 0.14, 220)
const control = new OrbitControls(camera, canvas)
control.enableDamping = false
control.enablePan = false
control.minDistance = 2.2
control.maxDistance = 112
control.minPolarAngle = 0.22
control.maxPolarAngle = Math.PI * 0.493
control.rotateSpeed = 0.64
control.zoomSpeed = 0.78
control.autoRotateSpeed = 0.24
const light = new T.DirectionalLight('#ffdeb6', 3)
light.position.set(-16, 27, 13)
light.castShadow = true
light.shadow.mapSize.set(2048, 2048)
Object.assign(light.shadow.camera, {
  left: -24,
  right: 24,
  top: 22,
  bottom: -20,
  near: 1,
  far: 75,
})
light.shadow.camera.updateProjectionMatrix()
light.shadow.bias = -0.0005
light.shadow.normalBias = 0.028
const ambient = new T.HemisphereLight('#e2e9dc', '#929a84', 1.53),
  rim = new T.DirectionalLight('#c2dbda', 1.04)
rim.position.set(14, 13, -16)
scene.add(light, ambient, rim)
const bounce = new T.DirectionalLight('#d9d7be', 0.75)
bounce.position.set(-2, -9, 10)
scene.add(bounce)
const arch = bridge(),
  land = landscapeBase(),
  house = buildings(),
  trees = botany(),
  boat = merchant(),
  lake = makeWater(),
  air = weatherParticles(),
  sound = new SongSound()
const context = new T.Group()
context.add(
  ...Object.values(land),
  house.buildings,
  house.roofSnow,
  ...house.flags,
  lake.extension,
  trees.plants,
  trees.treeSnow,
  boat.ship,
  lake.water,
  lake.lip,
)
scene.add(context, ...Object.values(arch), air.rain, air.snow)
const shadow = new T.Mesh(
  new T.PlaneGeometry(50, 29),
  new T.MeshBasicMaterial({
    map: texture(256, 128, (c) => {
      c.scale(1, 0.5)
      const g = c.createRadialGradient(128, 128, 38, 128, 128, 128)
      g.addColorStop(0, '#061b16cf')
      g.addColorStop(0.54, '#0c211bc9')
      g.addColorStop(0.82, '#10251e60')
      g.addColorStop(1, '#10251e00')
      c.fillStyle = g
      c.fillRect(0, 0, 256, 256)
    }),
    transparent: true,
    depthWrite: false,
  }),
)
shadow.rotation.x = -Math.PI / 2
shadow.position.set(0.55, -3.76, 0.58)
context.add(shadow)
// Candlelight illuminates the recessed woodwork; a small silk halo only surrounds the flame.
const haloTexture = texture(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#ffe8a4af')
  g.addColorStop(0.14, '#ffca745e')
  g.addColorStop(0.38, '#f5aa5330')
  g.addColorStop(0.73, '#dfa05808')
  g.addColorStop(1, '#dfa05800')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
})
const localLights: T.PointLight[] = [],
  halos: T.Sprite[] = []
function candle(parent: T.Object3D, p: Pt, size: number, power: number) {
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: haloTexture,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
  )
  glow.position.set(...p)
  glow.scale.set(size, size, 1)
  parent.add(glow)
  halos.push(glow)
  if (power) {
    const point = new T.PointLight('#ffbd73', power, 7, 2)
    point.userData.powerLevel = power
    point.position.set(...p)
    parent.add(point)
    localLights.push(point)
  }
}
candle(context, [-14.972, 4.0, -0.67], 1.78, 12)
candle(context, [-11.23, 4.0, -0.67], 1.78, 0)
candle(context, [10.18, 3.6, -2.49], 1.65, 11)
candle(boat.ship, [0.14, 1.63, 2.78], 1.29, 3.9)
candle(boat.ship, [-0.85, 1.2, 0.36], 0.79, 0)
candle(boat.ship, [0.85, 1.2, 0.36], 0.79, 0)
const force = new T.Group(),
  axes = new T.Group()
scene.add(force, axes)
const brass = new T.LineBasicMaterial({
    color: '#f5cc87',
    transparent: true,
    opacity: 0.83,
    depthTest: false,
  }),
  axisMat = new T.LineDashedMaterial({
    color: '#bfa77d',
    dashSize: 0.16,
    gapSize: 0.14,
    transparent: true,
    opacity: 0.51,
  })
function line(points: Pt[], m: T.LineBasicMaterial, parent: T.Group) {
  const g = new T.BufferGeometry().setFromPoints(
    points.map((a) => new T.Vector3(...a)),
  )
  const obj = new T.Line(g, m)
  obj.computeLineDistances()
  parent.add(obj)
  return obj
}
for (const x of [-9.95, -3.62, 3.62, 9.95]) {
  const bottom = Math.abs(x) > 9 ? -0.95 : 4.15
  line(
    [
      [x, bottom, 1.92],
      [x, Math.abs(x) > 9 ? 9.45 : 13.76, 1.92],
    ],
    axisMat,
    axes,
  )
}
for (const sign of [-1, 1]) {
  const coords: Pt[] = [
    [0, 6.0, 1.98],
    [sign * 3.62, 6.0, 1.98],
    [sign * 10, 1.47, 1.98],
  ]
  line(coords, brass, force)
  for (const t of [0.35, 0.68, 0.94]) {
    const x = sign * (3.62 + 6.38 * t),
      y = 6.0 - 4.53 * t
    line(
      [
        [x - sign * 0.33, y + 0.04, 1.98],
        [x, y, 1.98],
        [x - sign * 0.15, y + 0.31, 1.98],
      ],
      brass,
      force,
    )
  }
}
const dimGroup = new T.Group()
axes.add(dimGroup)
const dimLine = new T.LineBasicMaterial({
  color: '#bfad86',
  transparent: true,
  opacity: 0.66,
})
line(
  [
    [-10, -1.6, 3.0],
    [-2.15, -1.6, 3.0],
  ],
  dimLine,
  dimGroup,
)
line(
  [
    [2.15, -1.6, 3.0],
    [10, -1.6, 3.0],
  ],
  dimLine,
  dimGroup,
)
for (const d of [-1, 1]) {
  line(
    [
      [10 * d, -1.93, 3.0],
      [10 * d, 0.83, 3.0],
    ],
    dimLine,
    dimGroup,
  )
  line(
    [
      [9.59 * d, -1.47, 3],
      [10 * d, -1.6, 3],
      [9.59 * d, -1.73, 3],
    ],
    dimLine,
    dimGroup,
  )
}
const dimTex = texture(384, 64, (c) => {
  c.clearRect(0, 0, 384, 64)
  c.textAlign = 'center'
  c.fillStyle = '#e0c99d'
  c.font = '32px Menlo,monospace'
  c.fillText('20 000 mm', 192, 44)
})
const dimLabel = new T.Sprite(
  new T.SpriteMaterial({ map: dimTex, transparent: true, depthWrite: false }),
)
dimLabel.scale.set(4.3, 0.72, 1)
dimLabel.position.set(0, -1.6, 3)
dimGroup.add(dimLabel)
let weather: Weather = 'rain',
  view: View = 'hero',
  sim = 6,
  progress = 0,
  goal = 0,
  manual = false,
  orbit = false,
  boatPass = false,
  passStart = 0,
  passEndpoint = false,
  W = 1,
  H = 1,
  fps = 60,
  lastFrame = performance.now(),
  lastLabel = '',
  triangles = 0,
  drawCalls = 0
const tripLength = 16
const clamp = T.MathUtils.clamp,
  smooth = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b)
const vec = new T.Vector3()
function cameraFor(v: View) {
  const ratio = W / H,
    compact = W < 760,
    shift =
      (v === 'detail' ? 0.045 : v === 'explode' ? 0.078 : 0.078) +
      (compact ? 0.08 : 0)
  let pos: Pt, tar: Pt, fov: number
  if (v === 'hero') {
    pos = [12.6, 15.15, 53.0]
    tar = [0, 1.8, 0]
    fov = 28.4
  } else if (v === 'detail') {
    pos = [-3.08, 1.0, 6.45]
    tar = [1.16, 3.43, -1.4]
    fov = 68
  } else {
    pos = [16.4, 23.2, 46.3]
    tar = [0, 5.47, 0]
    fov = 34.8
  }
  camera.fov = fov
  camera.aspect = ratio
  camera.setViewOffset(W, H, 0, -H * shift, W, H)
  const p = new T.Vector3(...pos),
    t = new T.Vector3(...tar)
  if (ratio < 1.8 && v !== 'detail')
    p.sub(t)
      .multiplyScalar(1.8 / ratio)
      .add(t)
  camera.position.copy(p)
  control.target.copy(t)
  camera.updateProjectionMatrix()
  control.update()
  camera.updateMatrixWorld()
  if (v !== 'detail') {
    const sample: Pt[] = []
    if (v === 'hero') {
      for (const x of [-18.65, 18.65])
        for (const z of [-9.08, 9.08]) sample.push([x, -3.76, z], [x, 1.81, z])
      sample.push(
        [-15.3, 9.08, -2.56],
        [-11.2, 9.08, -2.56],
        [15.1, 8.03, 4.4],
        [12, 7.2, 3.8],
        [0, 8.55, 1.46],
        [-16.5, 7.2, -5.4],
      )
    } else {
      for (const x of [-11.8, 11.8])
        for (const z of [-2.7, 2.7]) sample.push([x, -4.57, z])
      for (const x of [-10, 0, 10])
        for (const z of [-2.3, 2.3])
          sample.push([x, 9.1 + 6.51 * (1 - (x / 10.55) ** 2), z])
    }
    const bounds = () => {
      let l = 1,
        r = -1,
        lo = 1,
        hi = -1
      for (const q of sample) {
        const a = new T.Vector3(...q).project(camera)
        l = Math.min(l, a.x)
        r = Math.max(r, a.x)
        lo = Math.min(lo, a.y)
        hi = Math.max(hi, a.y)
      }
      return { l, r, lo, hi }
    }
    camera.clearViewOffset()
    camera.aspect = ratio
    camera.updateProjectionMatrix()
    const b = bounds(),
      top = v === 'hero' ? (compact ? 0.29 : 0.185) : compact ? 0.28 : 0.035,
      bottom = v === 'hero' ? 0.923 : 0.937
    const factor = Math.max(
      (b.r - b.l) / (2 * (compact ? 0.94 : v === 'hero' ? 0.89 : 0.64)),
      (b.hi - b.lo) / (2 * (bottom - top)),
    )
    camera.fov =
      2 *
      T.MathUtils.radToDeg(
        Math.atan(Math.tan(T.MathUtils.degToRad(fov * 0.5)) * factor),
      )
    camera.updateProjectionMatrix()
    const q = bounds(),
      centerY = (1 - (q.hi + q.lo) / 2) * 0.5,
      centerX = ((q.l + q.r) / 2 + 1) * 0.5
    camera.setViewOffset(
      W,
      H,
      (centerX - 0.5) * W,
      (centerY - (top + bottom) / 2) * H,
      W,
      H,
    )
  }
}
const airHaze = new T.FogExp2('#829a9b', 0.005)
function changeClimate(w: Weather, repaint = true) {
  weather = w
  document.body.dataset.weather = w
  sound.weather(w)
  const morning = w === 'morning',
    snow = w === 'snow'
  airHaze.color.set(morning ? '#c7c5a4' : snow ? '#97acb8' : '#829a9b')
  airHaze.density = morning ? 0.0038 : snow ? 0.0067 : 0.0054
  scene.fog = view === 'explode' ? null : airHaze
  ambient.color.set(morning ? '#fff0d6' : snow ? '#b0cce3' : '#b8cfdf')
  ambient.groundColor.set(morning ? '#a6a780' : '#8c9681')
  ambient.intensity = morning ? 1.62 : snow ? 1.34 : 1.28
  light.color.set(morning ? '#ffe1b7' : snow ? '#e9c7ab' : '#ffe1bc')
  light.intensity = morning ? 3.15 : snow ? 1.6 : 1.85
  light.position.set(morning ? -21 : -16, morning ? 22 : 27, morning ? 17 : 13)
  bounce.intensity = morning ? 0.77 : snow ? 0.8 : 1.0
  rim.intensity = snow ? 1.32 : 1.02
  renderer.toneMappingExposure = morning ? 1.11 : snow ? 0.96 : 0.96
  land.bankSnow.visible = snow
  lake.uniforms.rain.value = w === 'rain' ? 1 : 0
  lake.uniforms.shallow.value.set(
    morning ? '#9eaf82' : snow ? '#92a9a1' : '#87a698',
  )
  lake.uniforms.deep.value.set(
    morning ? '#5d8478' : snow ? '#536e76' : '#3a6968',
  )
  mat.glow.emissiveIntensity = morning ? 0.28 : snow ? 1.4 : 1.12
  mat.lantern.emissiveIntensity = morning ? 0.32 : 0.78
  for (const l of localLights)
    l.intensity = l.userData.powerLevel * (morning ? 0.32 : snow ? 1.25 : 1)
  for (const h of halos) h.material.opacity = morning ? 0.32 : snow ? 1 : 0.86
  house.roofSnow.visible = snow
  trees.treeSnow.visible = snow
  arch.snow.visible = snow
  for (const b of document.querySelectorAll<HTMLElement>(
    '[data-weather].climate',
  ))
    b.setAttribute('aria-pressed', String(b.dataset.weather === w))
  if (repaint) backdrop(sky, W, H, w, view === 'explode')
}
const pins = [
  ['A', '临水茶肆', [-13.1, 6.75, -2.55] as Pt, -0.057, 0.017],
  ['B', '贯木虹桥', [2.05, 6.56, -1.68] as Pt, 0.063, -0.082],
  ['C', '倒桅客船', [0.02, 1.54, 0] as Pt, 0.08, 0.058],
] as const
const leaders = document.querySelector<SVGSVGElement>('#leaders')!,
  wrap = el('#cardwrap')
let cards: HTMLElement[] = [],
  paths: SVGPathElement[] = [],
  dots: SVGCircleElement[] = []
function prepLabels() {
  const key = view
  if (lastLabel === key) return
  lastLabel = key
  wrap.replaceChildren()
  leaders.replaceChildren()
  cards = []
  paths = []
  dots = []
  const labels = view === 'explode' ? cadLabels : view === 'hero' ? pins : []
  labels.forEach((a) => {
    const card = document.createElement('div')
    card.className = view === 'explode' ? 'cad-card' : 'pin'
    card.innerHTML =
      '<em>' +
      a[0] +
      '</em>' +
      (view === 'explode'
        ? '<strong>' + a[1] + '</strong><small>' + a[2] + '</small>'
        : a[1])
    wrap.append(card)
    cards.push(card)
    const svg = 'http://www.w3.org/2000/svg',
      p = document.createElementNS(svg, 'path'),
      dot = document.createElementNS(svg, 'circle')
    p.setAttribute('fill', 'none')
    p.setAttribute('stroke', view === 'explode' ? '#debd81' : '#f0dfb2')
    p.setAttribute('stroke-width', view === 'explode' ? '1.15' : '.9')
    p.setAttribute('opacity', '.83')
    dot.setAttribute('r', view === 'explode' ? '3' : '2.4')
    dot.setAttribute('fill', '#e7ca93')
    dot.setAttribute('stroke', '#34453a')
    dot.setAttribute('stroke-width', '1')
    leaders.append(p, dot)
    paths.push(p)
    dots.push(dot)
  })
}
function project(p: Pt, group?: T.Object3D) {
  vec.set(...p)
  if (group) vec.applyMatrix4(group.matrixWorld)
  vec.project(camera)
  return [(vec.x + 1) * W * 0.5, (1 - vec.y) * H * 0.5, vec.z]
}
const targets: [Pt, T.Object3D][] = [
  [[-5.5, 6.75, 2.18], arch.deck],
  [[-4.65, 5.04, 1.77], arch.A],
  [[-9.95, 1.34, 1.78], arch.abutment],
  [[-10.57, -2.25, 2.25], arch.piles],
  [[5.5, 5.45, 0.62], arch.deck],
  [[4.64, 4.99, 1.38], arch.B],
  [[3.62, 5.54, 2.49], arch.cross],
  [[9.85, 1.61, 1.77], arch.A],
]
const scaleRule = el('.scale b'),
  scaleText = el('.scale span:last-child')
function placeLabels() {
  // Perspective scale at the orbit target, in full-size architectural metres.
  const metresToPixels =
    H /
    (2 *
      Math.tan(T.MathUtils.degToRad(camera.fov / 2)) *
      Math.max(0.01, camera.position.distanceTo(control.target)))
  const ruler =
    [5, 2, 1, 0.5, 0.2, 0.1].find(
      (length) => length * metresToPixels < Math.min(157, W * 0.135),
    ) ?? 0.1
  scaleRule.style.width = (ruler * metresToPixels).toFixed(1) + 'px'
  scaleText.textContent = ruler + ' m'
  prepLabels()
  const cad = view === 'explode'
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i],
      ww = c.offsetWidth,
      hh = c.offsetHeight,
      left = i < 4
    let at: number[], cx: number, cy: number
    if (cad) {
      at = project(...targets[i])
      const narrow = W <= 760,
        top = narrow ? 154 : Math.max(137, H * 0.219),
        floor = H - (narrow ? 96 : 104)
      cx = left ? W * 0.031 : W * 0.969 - ww
      cy = top + ((i % 4) * (floor - top - hh)) / 3
    } else {
      const p = pins[i]
      at = project(p[2], i === 2 ? boat.ship : undefined)
      cx = at[0] + W * p[3] - (p[3] < 0 ? ww : 0)
      cy = at[1] + H * p[4] - hh / 2
    }
    if (!cad) {
      cx = clamp(cx, 15, W - ww - 15)
      cy = clamp(cy, W < 760 ? 151 : 125, H - 78)
      const show =
        at[2] < 1 && at[2] > -1 && at[0] > 12 && at[0] < W - 12 && W > 650
      c.hidden = !show
      paths[i].style.display = dots[i].style.display = show ? '' : 'none'
    }
    c.style.transform =
      'translate(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px)'
    const x = cx + (cad ? (left ? ww : 0) : at[0] < cx ? 0 : ww),
      y = cy + hh * 0.5,
      sgn = at[0] > x ? 1 : -1,
      elbow =
        x +
        sgn * Math.min(Math.abs(at[0] - x) * 0.48, cad ? W * 0.128 : W * 0.036)
    paths[i].setAttribute(
      'd',
      'M' +
        x.toFixed(1) +
        ' ' +
        y.toFixed(1) +
        'H' +
        elbow.toFixed(1) +
        'L' +
        at[0].toFixed(1) +
        ' ' +
        at[1].toFixed(1),
    )
    dots[i].setAttribute('cx', at[0].toFixed(1))
    dots[i].setAttribute('cy', at[1].toFixed(1))
  }
}
function updateStructure() {
  arch.deck.position.y = 7.16 * progress
  arch.snow.position.copy(arch.deck.position)
  arch.life.position.copy(arch.deck.position)
  arch.A.position.set(-0.23 * progress, 4.37 * progress, 0.25 * progress)
  arch.B.position.set(0.23 * progress, 2.12 * progress, -0.16 * progress)
  arch.cross.position.y = 0.06 * progress
  arch.piles.position.y = -1.18 * progress
  axes.visible = view === 'explode' && progress > 0.12
  axes.scale.y = 0.48 + 0.52 * progress
  const pct = Math.round(progress * 100)
  el<HTMLInputElement>('#explode-range').value = String(pct)
  el('#percent').textContent = pct + '%'
}
function updateLife() {
  let t = clamp((sim - passStart) / tripLength, 0, 1)
  if (boatPass && t >= 1) {
    boatPass = false
    passEndpoint = true
  }
  const active = boatPass,
    z = active
      ? T.MathUtils.lerp(-4.93, 4.99, smooth(0, 1, t))
      : passEndpoint
        ? 4.99
        : 4.37 + 0.12 * Math.sin(sim * 0.2)
  // The trailing tip clears the downstream face before the mast returns upright.
  const fold = active
    ? smooth(0.037, 0.27, t) * (1 - smooth(0.77, 0.975, t))
    : passEndpoint
      ? 0
      : 0.72
  const bend = smooth(0.55, 4.95, z)
  boat.ship.position.set(
    -0.58 + 0.07 * z - 1.52 * bend,
    0.035 + 0.035 * Math.sin(sim * 0.88),
    z,
  )
  boat.ship.rotation.set(
    0.008 * Math.sin(sim * 1.01),
    0.1 - 0.94 * bend + 0.013 * Math.sin(sim * 0.37),
    0.013 * Math.sin(sim * 0.81),
  )
  boat.hinge.rotation.x = -1.16 * fold
  boat.rowing.rotation.z = 0.041 * Math.sin(sim * 1.69)
  lake.uniforms.clock.value = sim
  lake.uniforms.wake.value.set(boat.ship.position.x, z - 1.32)
  const angle = boat.ship.rotation.y
  lake.uniforms.lamp.value.set(
    boat.ship.position.x + 0.14 * Math.cos(angle) + 2.78 * Math.sin(angle),
    z + 2.78 * Math.cos(angle) - 0.14 * Math.sin(angle),
  )
  lake.uniforms.lamplight.value = weather === 'morning' ? 0.25 : 0.85
  lake.uniforms.heading.value = angle
  lake.uniforms.wakePower.value = active ? 0.9 : 0.34
  for (const flag of house.flags) {
    const p = flag.geometry.getAttribute('position')
    for (let j = 0; j < p.count; j++) {
      const y = p.getY(j),
        x = p.getX(j),
        f = clamp((0.775 - y) / 1.55, 0, 1)
      p.setZ(
        j,
        f *
          (0.18 * Math.sin(sim * 1.8 - y * 4 + x * 3) +
            0.06 * Math.sin(y * 7 - sim)),
      )
    }
    p.needsUpdate = true
  }
  force.visible = active && view !== 'explode' && t > 0.24 && t < 0.81
  brass.opacity = 0.38 + 0.52 * (0.5 + 0.5 * Math.sin(sim * 4)) ** 2
  air.update(sim, weather, view === 'explode')
  el('#passstage').textContent = active
    ? t < 0.27
      ? '倒桅 · LOWERING'
      : t > 0.77
        ? '起桅 · RAISING'
        : '穿拱 · PASSING'
    : 'MAST PASSAGE'
  el('.passbar').style.width = active ? (t * 100).toFixed(1) + '%' : '0%'
  el('#pass').setAttribute('aria-pressed', String(active))
}
function updateUI() {
  stage.classList.toggle('cad', view === 'explode')
  stage.dataset.view = view
  scene.fog = view === 'explode' ? null : airHaze
  el('#notehead').textContent = view === 'detail' ? '倒桅通舟' : '贯木为拱'
  el('#notetext').textContent =
    view === 'detail'
      ? '桅脚绕木轴转动，收桅穿过拱腹。'
      : '两系纵木交织，以横穿木彼此承托。'
  lake.extension.visible = view === 'detail'
  context.visible = view !== 'explode'
  arch.life.visible = view !== 'explode'
  el('#explode-control').hidden = view !== 'explode'
  const idx = viewInfo.findIndex((a) => a[0] === view)
  el('#figure').textContent = 'FIG. 0' + (idx + 1)
  el('#figtext').textContent = viewInfo[idx][5]
  for (const b of document.querySelectorAll<HTMLElement>('.view'))
    b.setAttribute('aria-pressed', String(b.dataset.view === view))
}
function switchView(v: View, instant: boolean, defaultBoat = true) {
  const was = view
  view = v
  goal = v === 'explode' ? 1 : 0
  if (instant) progress = goal
  if (v === 'explode' && was !== v) sound.creak()
  if (v === 'detail' && defaultBoat) {
    boatPass = true
    passEndpoint = false
    passStart = sim - tripLength * 0.403
  }
  if (v === 'hero' && was === 'detail') {
    boatPass = false
    passEndpoint = false
  }
  updateUI()
  cameraFor(v)
  backdrop(sky, W, H, weather, view === 'explode')
}
function render() {
  updateStructure()
  updateLife()
  camera.updateMatrixWorld()
  scene.updateMatrixWorld(true)
  renderer.info.reset()
  if (context.visible) lake.reflect(renderer, scene, camera, weather)
  renderer.render(scene, camera)
  triangles = renderer.info.render.triangles
  drawCalls = renderer.info.render.calls
  placeLabels()
}
function setState(o: Options) {
  manual = true
  if (typeof o.time === 'number' && Number.isFinite(o.time)) sim = o.time
  if (o.weather && ['rain', 'morning', 'snow'].includes(o.weather))
    changeClimate(o.weather)
  if (o.view && viewInfo.some((a) => a[0] === o.view))
    switchView(o.view, true, o.boatPass === undefined)
  else if (o.exploded === true && view !== 'explode')
    switchView('explode', true)
  else if (
    o.exploded === false &&
    view === 'explode' &&
    o.explodeProgress === undefined
  )
    switchView('hero', true)
  if (o.explodeProgress !== undefined) {
    if (o.explodeProgress > 0 && view !== 'explode') switchView('explode', true)
    progress = goal = clamp(o.explodeProgress, 0, 1)
  } else if (o.exploded !== undefined) progress = goal = o.exploded ? 1 : 0
  if (o.autoOrbit !== undefined) orbit = o.autoOrbit
  if (o.boatPass !== undefined) {
    boatPass = o.boatPass
    passEndpoint = false
    passStart = o.time === undefined ? sim : 0
  }
  render()
}
function advance(dt: number) {
  if (!Number.isFinite(dt) || dt < 0) return
  sim += dt
  progress = T.MathUtils.damp(progress, goal, 4.7, dt)
  if (Math.abs(goal - progress) < 0.001) progress = goal
  control.autoRotate = orbit
  control.update(dt)
  render()
}
function startPass() {
  manual = false
  if (view === 'explode') switchView('detail', false, false)
  boatPass = true
  passStart = sim
  passEndpoint = false
  render()
}
function toggleSound() {
  void sound
    .toggle()
    .then((on) => el('#audio').setAttribute('aria-pressed', String(on)))
}
document.querySelectorAll<HTMLElement>('.climate').forEach(
  (b) =>
    (b.onclick = () => {
      manual = false
      changeClimate(b.dataset.weather as Weather)
      render()
    }),
)
document.querySelectorAll<HTMLElement>('.view').forEach(
  (b) =>
    (b.onclick = () => {
      manual = false
      switchView(b.dataset.view as View, false)
      render()
    }),
)
el('#audio').onclick = toggleSound
el('#pass').onclick = startPass
el<HTMLInputElement>('#explode-range').oninput = (e) => {
  manual = false
  progress = goal = Number((e.target as HTMLInputElement).value) / 100
  render()
}
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
  const key = e.key.toLowerCase()
  if (key === ' ' && e.target instanceof HTMLInputElement) return
  if (!['1', '2', '3', '4', ' ', 'm'].includes(key)) return
  e.preventDefault()
  manual = false
  if (key === 'm') toggleSound()
  else if (key === ' ') startPass()
  else if (key === '3') {
    const index = climates.findIndex((a) => a[0] === weather)
    changeClimate(climates[(index + 1) % 3][0] as Weather)
  } else switchView(viewInfo.find((a) => a[3] === key)![0], false)
  render()
})
control.addEventListener('start', () => {
  orbit = false
  control.autoRotate = false
})
control.addEventListener('change', () => {
  if (manual && W > 1) render()
})
function resize() {
  W = stage.clientWidth
  H = stage.clientHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7))
  renderer.setSize(W, H, false)
  cameraFor(view)
  backdrop(sky, W, H, weather, view === 'explode')
  render()
}
const intersects = (a: DOMRect, b: DOMRect) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
function metrics() {
  const boxes = [...document.querySelectorAll('.cad-card')].map((c) =>
      c.getBoundingClientRect(),
    ),
    hud = [
      ...document.querySelectorAll(
        '.intro,.weather-panel,.readout,.stagefoot,.note,#explode-control,header,footer',
      ),
    ]
      .map((c) => c.getBoundingClientRect())
      .filter((c) => c.width && c.height)
  let overlaps = 0,
    hudOverlaps = 0,
    oob = 0
  boxes.forEach((a, i) => {
    for (let j = i + 1; j < boxes.length; j++)
      if (intersects(a, boxes[j])) overlaps++
    if (hud.some((b) => intersects(a, b))) hudOverlaps++
    if (
      a.left < 0 ||
      a.top < 0 ||
      a.right > innerWidth ||
      a.bottom > innerHeight
    )
      oob++
  })
  return {
    fps: +fps.toFixed(1),
    triangles,
    drawCalls,
    weather,
    view,
    exploded: progress > 0.0001,
    explodeProgress: +progress.toFixed(4),
    calloutCount: boxes.length,
    calloutOverlaps: overlaps,
    calloutOutOfBounds: oob,
    calloutHudOverlaps: hudOverlaps,
    simulationTime: sim,
    boatPass,
    mastAngleDegrees: +T.MathUtils.radToDeg(-boat.hinge.rotation.x).toFixed(2),
    boatZ: +boat.ship.position.z.toFixed(3),
  }
}
Object.assign(window, {
  __setDioramaState: setState,
  __advanceSimulation: (dt: number) => {
    manual = true
    advance(dt)
  },
  __setCameraPose: (pos: Pt, target: Pt) => {
    manual = true
    orbit = false
    control.autoRotate = false
    camera.position.set(...pos)
    control.target.set(...target)
    control.update()
    render()
  },
  __getDioramaMetrics: metrics,
})
changeClimate('rain', false)
updateUI()
resize()
new ResizeObserver(() => {
  if (W !== stage.clientWidth || H !== stage.clientHeight) resize()
}).observe(stage)
function frame(now: number) {
  const elapsed = (now - lastFrame) / 1000
  lastFrame = now
  if (!manual && elapsed > 0) {
    fps = T.MathUtils.lerp(fps, Math.min(240, 1 / elapsed), 0.07)
    advance(Math.min(elapsed, 0.1))
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
