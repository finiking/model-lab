import { autumn } from './autumn'
import { hud } from './ui'
import { Ambience } from './audio'
import { dragon } from './dragon'
import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { time, mood, surge, V, smooth, sat } from './art'
import { architecture, bridge } from './pavilion'
import { valley } from './valley'
import { weather, water, finishShader } from './weather'
const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
document.body.prepend(renderer.domElement)
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 1
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.info.autoReset = false
renderer.shadowMap.autoUpdate = false
renderer.shadowMap.needsUpdate = true
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(39, 16 / 9, 0.12, 350)
const lighting = weather(scene)
architecture(scene)
bridge(scene)
valley(scene)
water(scene)
const updateDragon = dragon(scene),
  fall = autumn(scene),
  sound = new Ambience()
const target = new T.WebGLRenderTarget(innerWidth, innerHeight, {
  type: T.HalfFloatType,
  depthTexture: new T.DepthTexture(innerWidth, innerHeight),
})
const composer = new EffectComposer(renderer, target)
composer.addPass(new RenderPass(scene, camera))
composer.addPass(new UnrealBloomPass(new T.Vector2(720, 405), 0.24, 0.38, 0.92))
const grade = new ShaderPass(finishShader)
grade.uniforms.mood = mood
grade.uniforms.t = time
grade.uniforms.zMap.value = composer.readBuffer.depthTexture
composer.addPass(grade)
composer.addPass(new OutputPass())
function resize() {
  const w = innerWidth,
    h = innerHeight
  renderer.setSize(w, h)
  const ratio = w * h <= 1400000 ? 1.25 : 1
  composer.setSize(Math.round(w * ratio), Math.round(h * ratio))
  grade.uniforms.res.value.set(composer.readBuffer.width, composer.readBuffer.height)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
}
addEventListener('resize', () => {
  resize()
  render()
})
resize()
const poses = [
  [V(3, 11.05, 32.4), V(0, 6.22, 0), 40],
  [V(1.5, 1.26, 14.8), V(1.77, 5.64, 1), 57],
  [V(-1.17, 6.71, 14.15), V(-0.69, 6.47, 2.83), 45],
  [V(9, 42, 25), V(0, 2, -4.48), 49],
] as const
let custom = false,
  view = 1,
  paused = false,
  active = false,
  progress = 0,
  fps = 0
function cameraPose(i: number) {
  let [a, b, f] = poses[i - 1]
  const early = active ? smooth(0.48, 0.0, progress) : 0
  const follow = active && i === 3 ? smooth(0.18, 0.49, progress) * smooth(0.88, 0.54, progress) : 0
  camera.position.copy(a).lerp(V(1, 14.4, 31.5), early)
  const bridgeLift = active && i === 2 ? smooth(0.16, 0.4, progress) * smooth(0.88, 0.62, progress) : 0
  camera.position.z += follow * 5.35 + bridgeLift * 2.36
  const overhead = active && i === 4 ? smooth(0.32, 0.53, progress) * smooth(0.92, 0.66, progress) : 0
  camera.lookAt(
    b
      .clone()
      .lerp(V(4, 16, -6), early)
      .add(V(follow * 2.64, bridgeLift * 2.95, -overhead * 1.48)),
  )
  camera.fov = (f + (44 - f) * early) * Math.min(1.7, Math.max(1, 1.47 / camera.aspect))
  camera.updateProjectionMatrix()
}
cameraPose(1)
lighting(0)
function render() {
  if (!custom) cameraPose(view)
  fall(active ? progress : 1)
  ui.paint(view, mood.value, active, progress)
  updateDragon(time.value, progress, active)
  renderer.info.reset()
  camera.updateMatrixWorld()
  grade.uniforms.unproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
  grade.uniforms.eye.value.copy(camera.position)
  composer.render()
}
function advance(dt: number) {
  time.value += dt
  if (active) {
    progress = sat(progress + dt / 10)
    if (progress >= 1 - 1e-8) {
      progress = 1
      active = false
    }
  }
  surge.value = active ? smooth(0.21, 0.56, progress) * smooth(0.96, 0.66, progress) : 0
}
function trigger() {
  active = true
  progress = 0
  paused = false
  custom = false
  prev = performance.now()
}
function pick(i: number) {
  custom = false
  view = i
  render()
}
function atmosphere(n: number) {
  mood.value = n
  lighting(n)
  render()
}
let userAudio = false
function audioSwitch() {
  userAudio = true
  void sound
    .toggle()
    .then(ui.speakerUI)
    .catch(() => ui.speakerUI(false))
}
const ui = hud(
  pick,
  atmosphere,
  () => {
    if (active) return
    trigger()
    if (!userAudio) audioSwitch()
    sound.descent()
  },
  audioSwitch,
)
type State = {
  view?: 1 | 2 | 3 | 4
  mood?: 0 | 1 | 2
  descent?: boolean
  descentProgress?: number
  paused?: boolean
  time?: number
}
type Triplet = [number, number, number]
Object.assign(window, {
  __setDioramaState: (s: State) => {
    if (s.view) {
      custom = false
      view = s.view
      cameraPose(view)
    }
    if (s.mood != null) {
      mood.value = s.mood
      lighting(s.mood)
    }
    if (s.paused != null) paused = s.paused
    if (s.time != null) time.value = s.time
    if (s.descent != null) {
      active = s.descent
      progress = 0
    }
    if (s.descentProgress != null) {
      progress = sat(s.descentProgress)
      if (s.descent == null && progress > 0) active = progress < 1
    }
    advance(0)
    render()
  },
  __triggerDescent: trigger,
  __advanceSimulation: (dt: number) => {
    advance(dt)
    render()
  },
  __setCameraPose: (s: { position: Triplet; target: Triplet }) => {
    custom = true
    camera.position.fromArray(s.position)
    camera.lookAt(V().fromArray(s.target))
    render()
  },
  __getDioramaMetrics: () => ({
    fps,
    triangles: renderer.info.render.triangles,
    drawCalls: renderer.info.render.calls,
    view,
    mood: mood.value,
    descentActive: active,
    descentProgress: progress,
    dragonSegments: 64,
  }),
})
let prev = performance.now()
function tick(now: number) {
  let dt = Math.max(0, (now - prev) / 1000)
  prev = Math.max(prev, now)
  if (dt > 0 && !paused) fps = fps === 0 ? Math.min(120, 1 / dt) : fps * 0.92 + Math.min(120, 1 / dt) * 0.08
  if (!paused) {
    advance(Math.max(dt, 0))
    render()
  }
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
