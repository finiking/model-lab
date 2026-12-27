import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { scene, shared, V, crystal, ease, peaks, lit, sin } from './core'
import { air, clouds, atmosphere, finish } from './air'
import { land } from './land'
import { temples, buildings } from './temples'
import { waters, mist } from './water'
import { halo, spin, center } from './halo'
import { spirits, animate, swordCount } from './spirits'
import { sound, chime, audioMetrics } from './audio'
import './style.css'
const renderer = new T.WebGLRenderer({ powerPreference: 'high-performance' })
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 1
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.shadowMap.autoUpdate = false
renderer.info.autoReset = false
document.body.appendChild(renderer.domElement)
const camera = new T.PerspectiveCamera(40, innerWidth / innerHeight, 0.15, 550)
const orbit = new OrbitControls(camera, renderer.domElement)
orbit.enableDamping = false
orbit.minDistance = 2
orbit.maxDistance = 145
orbit.maxPolarAngle = Math.PI * 0.57
const rt = new T.WebGLRenderTarget(innerWidth, innerHeight, { type: T.HalfFloatType, samples: 4 })
const composer = new EffectComposer(renderer, rt)
composer.addPass(new RenderPass(scene, camera))
const bloom = new UnrealBloomPass(new T.Vector2(innerWidth, innerHeight), 0.19, 0.48, 1.03)
composer.addPass(bloom)
const ink = new ShaderPass(finish)
for (const [k, v] of Object.entries(finish.uniforms)) ink.uniforms[k] = v
composer.addPass(ink)
composer.addPass(new OutputPass())
land()
waters()
temples()
halo()
clouds()
spirits()
renderer.shadowMap.needsUpdate = true
function size() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  const d = Math.min(devicePixelRatio, 1.5, 1920 / innerWidth)
  renderer.setPixelRatio(d)
  renderer.setSize(innerWidth, innerHeight)
  composer.setSize(Math.round(innerWidth * d), Math.round(innerHeight * d))
}
size()
addEventListener('resize', size)
const poses = [
  [[5, 21.84, 77], [0, 5.86, 0], 40],
  [[-7.15, 1.1, 22.22], [2.14, 10.72, 1], 66],
  [[-26.8, 12.3, 30], [-12.55, 9.18, 4.37], 56],
  [[13, 80, 42], [0, 1, 2], 49],
] as [number[], number[], number][]
let view = 1,
  mood = 0,
  resStart = -100,
  time = 0,
  paused = false,
  manual = false
let trans: { start: number; p: T.Vector3; t: T.Vector3; f: number } | null = null
function select(v: number, animate = false) {
  view = v
  manual = false
  trans = animate ? { start: time, p: camera.position.clone(), t: orbit.target.clone(), f: camera.fov } : null
  refresh()
}
orbit.addEventListener('start', () => {
  manual = true
  trans = null
})
function pose() {
  if (manual) return
  const [p, t, f] = poses[view - 1]
  const pos = new V(...p),
    target = new V(...t)
  pos.x += sin(time * 0.084) * (view === 1 ? 1.36 : 0.43)
  pos.y += sin(time * 0.157) * 0.21
  let fov = Math.min(f + Math.max(0, 1.48 - camera.aspect) * 39, 100)
  if (trans) {
    const k = ease((time - trans.start) / 1.84)
    pos.lerp(trans.p, 1 - k)
    target.lerp(trans.t, 1 - k)
    pos.y += sin(k * Math.PI) * 6
    fov = fov * k + trans.f * (1 - k)
    if (k >= 1) trans = null
  }
  camera.position.copy(pos)
  orbit.target.copy(target)
  camera.fov = fov
  camera.updateProjectionMatrix()
  orbit.update()
}
const $ = (name: string) => document.getElementById(name)!
function buttons(key: string, names: string[], handler: (i: number) => void) {
  names.forEach((name, i) => {
    const b = document.createElement('button')
    const icons = [
      'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
      'M2 16h20M5 20h14M6 16a6 6 0 0 1 12 0M12 3v3M3 7l2 2m14 0 2-2',
      'M20 15a9 9 0 0 1-11-11A9 9 0 1 0 20 15ZM18 2v6m-3-3h6',
    ]
    b.innerHTML =
      (key === 'views'
        ? '<i>0' + (i + 1) + '</i>'
        : '<svg viewBox="0 0 24 24"><path d="' + icons[i] + '"/></svg>') + name
    b.title =
      key === 'views'
        ? name + '  [' + (i + 1) + ']'
        : ['青绿晓雾蓬莱', '紫霞落日仙境', '星河剑阵月夜'][i] + '  [M]'
    b.onclick = () => {
      handler(i)
      b.blur()
    }
    $(key).appendChild(b)
  })
}
buttons('views', ['蓬莱群峰全景', '问剑玉桥仰望', '飞瀑剑影近景', '云海仙宗俯瞰'], (i) => select(i + 1, true))
buttons('moods', ['晓雾', '紫霞', '月夜'], (i) => changeMood(i))
function refresh() {
  for (const k of ['views', 'moods'])
    Array.from($(k).children).forEach((el, i) => {
      const active = i === (k === 'views' ? view - 1 : mood)
      el.classList.toggle('active', active)
      el.setAttribute('aria-pressed', String(active))
    })
}
function changeMood(m: number) {
  mood = m
  atmosphere(m)
  refresh()
  renderer.toneMappingExposure = [0.97, 0.92, 0.98][m]
  lit.color.setRGB(2.16, 1.72, 1.12).multiplyScalar(m === 2 ? 0.89 : 1)
}
function resonance() {
  if (time - resStart < 10.5) return
  resStart = time
  chime()
}
$('audio').onclick = () => {
  const enabled = sound()
  $('audio').classList.toggle('active', enabled)
  $('audio').setAttribute('aria-pressed', String(enabled))
  $('audio').blur()
}
$('ceremony').onclick = () => {
  resonance()
  $('ceremony').blur()
}
$('fullscreen').onclick = () => {
  ;(document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen()
  ).catch(() => {})
  $('fullscreen').blur()
}
addEventListener('keydown', (e) => {
  if (e.repeat) return
  if (e.code === 'Space') {
    e.preventDefault()
    resonance()
  }
  if (e.code === 'KeyM') changeMood((mood + 1) % 3)
  if (/^[1-4]$/.test(e.key)) select(Number(e.key), true)
  if (e.code === 'KeyH') $('ui').hidden = !$('ui').hidden
})
let fps = 0,
  frames = 0,
  prev = performance.now(),
  prevSample = prev
function draw() {
  const r = time - resStart,
    pow = ease(r / 2.4) * (1 - ease((r - 7) / 3.5))
  shared.time.value = time
  shared.power.value = pow
  shared.spin.value = 6.283185 * ease(r / 10.5)
  $('ceremony').classList.toggle('active', pow > 0)
  crystal.emissiveIntensity = (mood === 2 ? 1.17 : 0.61) + 0.22 * sin(time * 1.8) + pow
  bloom.strength = [0.18, 0.22, 0.26][mood] + 0.072 * pow
  pose()
  camera.updateMatrixWorld()
  const screen = center.clone().project(camera)
  const sun = new V(-0.41, 0.078, -1).multiplyScalar(100).add(camera.position).project(camera)
  finish.uniforms.lamp.value.set(0.5 + sun.x * 0.5, 0.5 + sun.y * 0.5)
  finish.uniforms.origin.value.set(0.5 + 0.5 * screen.x, 0.5 + 0.5 * screen.y)
  air(time)
  mist(time)
  spin(time)
  animate(time, r, camera)
  renderer.info.reset()
  composer.render(0)
}
function step(dt: number) {
  time += dt
  draw()
}
function tick(now: number) {
  const dt = Math.max(0, Math.min((now - prev) * 0.001, 0.1))
  prev = now
  if (!paused) {
    step(dt)
    frames++
  }
  if (now - prevSample > 750 && !paused) {
    fps = Math.round((frames * 1e3) / (now - prevSample))
    prevSample = now
    frames = 0
  }
  requestAnimationFrame(tick)
}
addEventListener('resize', () => {
  if (paused) draw()
})
orbit.addEventListener('change', () => {
  if (manual && paused) draw()
})
Object.assign(window, {
  __setDioramaState: (s: {
    view?: number
    mood?: number
    paused?: boolean
    resonance?: boolean
    time?: number
  }) => {
    if (s.paused !== undefined) {
      paused = s.paused
      prev = prevSample = performance.now()
      frames = 0
    }
    if (s.time !== undefined) time = s.time
    if (s.view) select(s.view)
    if (s.mood !== undefined) changeMood(s.mood)
    if (s.resonance !== undefined) resStart = s.resonance ? time - 4.6 : -100
    draw()
  },
  __setCameraPose: (s: { position: number[]; target: number[] }) => {
    manual = true
    trans = null
    camera.position.fromArray(s.position)
    orbit.target.fromArray(s.target)
    camera.lookAt(orbit.target)
    draw()
  },
  __triggerResonance: resonance,
  __getAudioMetrics: audioMetrics,
  __getClearance: () => ({
    architectureMinZ: buildings.min.z,
    haloMaxZ: center.z + 0.04,
    minimumGap: buildings.min.z - center.z - 0.04,
  }),
  __advanceSimulation: step,
  __getDioramaMetrics: () => ({
    fps,
    triangles: renderer.info.render.triangles,
    drawCalls: renderer.info.render.calls,
    view,
    mood,
    resonanceActive: time >= resStart && time < resStart + 10.5,
    swordCount,
    peakCount: peaks.length,
  }),
})
changeMood(0)
select(1)
draw()
prev = prevSample = performance.now()
requestAnimationFrame(tick)
