import './style.css'
import { T, V, group, smooth, clamp, lamp, silk } from './art'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { temple } from './temple'
import { sky, time, mood, garden, noiseGL } from './garden'
import { pond } from './water'
import { fishing, names, blessings } from './fishing'
import { sound } from './audio'
const $ = (selector: string) => document.querySelector(selector) as HTMLElement
const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false })
renderer.setSize(innerWidth, innerHeight)
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.shadowMap.autoUpdate = false
renderer.info.autoReset = false
document.body.append(renderer.domElement)
const camera = new T.PerspectiveCamera(46, innerWidth / innerHeight, 0.057, 275)
const scene = new T.Scene(),
  env = group(scene),
  live = group(scene)
const sun = new T.DirectionalLight(),
  ambient = new T.HemisphereLight(0xfff5de, 0xa49f83, 1.7)
sun.position.set(-13, 22, 11)
sun.castShadow = true
scene.add(sun, ambient)
const localLights = [
  [-4.11, 1.12, 3.09],
  [6.07, 1.86, 2.2],
  [-0.64, 3.92, -9],
  [5, 4, -9],
  [-6.6, 4, -9],
  [0.48, 3.91, 4.87],
].map(([x, y, z]) => {
  const point = new T.PointLight(0xff9a34, 1.1, 6.1, 2)
  point.position.set(x, y, z)
  scene.add(point)
  return point
})
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 21, bottom: -22, near: 0.1, far: 71 })
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.normalBias = 0.028
sun.shadow.bias = -0.00013
sun.shadow.radius = 2
const skyUpdate = sky(env)
temple(env)
const leaves = garden(env)
const lake = pond(live, env),
  game = fishing(live, lake.rings)
const composer = new EffectComposer(
  renderer,
  new T.WebGLRenderTarget(innerWidth, innerHeight, { type: T.HalfFloatType, samples: 4 }),
)
composer.addPass(new RenderPass(scene, camera))
const bloom = new UnrealBloomPass(new T.Vector2(innerWidth, innerHeight), 0.146, 0.31, 0.94)
composer.addPass(bloom)
const glaze = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, t: time, mode: mood },
  vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;uniform float t,mode;${noiseGL}
 void main(){vec3 c=texture2D(tDiffuse,v).rgb;
 float rays=fb(vec2((v.x*.91-v.y*.37)*12.+t*.026,v.y*.36));
 float mist=fb(v*vec2(4.,18.)+t*.017)*smoothstep(.35,.91,v.y);
 c+=vec3(1.,.85,.54)*(mist*.033+smoothstep(.42,.91,rays)*.024)*(mode<.5?1.:mode<1.5?.71:.08);
 vec2 q=(v-vec2(.326,.953))*vec2(1.77,1.);
 float beams=fb(vec2(12.*q.x/(.58-q.y)+t*.026,q.y*.26));
 float glare=exp(-6.*length(q))+smoothstep(.38,.79,beams)*exp(-3.1*length(q))*.64;
 c+=glare*.28*(mode<.5?vec3(.69,.39,.13):mode<1.5?vec3(.91,.23,.03):vec3(.037,.051,.084));
 c=mix(vec3(dot(c,vec3(.24,.69,.07))),c,1.109);
 c*=1.-.29*smoothstep(.42,.76,length(v-.5));gl_FragColor=vec4(c,1.);}`,
})
composer.addPass(glaze)
composer.addPass(new OutputPass())
const views = [
  [2.45, 5.18, 12.27, 0.18, 1.54, -5, 55],
  [1.65, 2.53, 9.18, 0.47, 1.58, 2.37, 46],
  [-0.33, 2.34, 7.17, -1.68, 0.47, 3.26, 46],
  [-7.25, 18.38, 22.84, -0.7, 2.9, -4.2, 54],
]
let view = 1,
  paused = false,
  active = false,
  progress = 0,
  index = 0,
  caught = 0,
  fps = 0,
  shadowRefresh = true,
  first = true
let custom = false
let eye = V(),
  look = V(),
  camTarget = V(),
  fov = 46
const moods = ['晓雾', '晚照', '月下']
const icons = [
  '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  '<path d="M2 16h20M6 20h12M6 16a6 6 0 0 1 12 0M12 3v3M4 8l2 2m14-2-2 2"/>',
  '<path d="M20.7 14.7A9 9 0 0 1 9 3a9 9 0 1 0 11.7 11.7Z"/>',
]
moods.forEach((name, i) => {
  let b = document.createElement('button')
  b.innerHTML = '<svg viewBox="0 0 24 24">' + icons[i] + '</svg>' + name
  b.title = ['青狮晓雾禅院', '暮鼓秋晖晚照', '月下禅池灯影'][i] + ' · M'
  b.onclick = () => setMood(i)
  $('#moods').append(b)
})
;['禅院全景', '池畔钓竿', '龟背莲池', '青狮俯瞰'].forEach((name, i) => {
  let b = document.createElement('button')
  b.innerHTML = '<kbd>' + (i + 1) + '</kbd>' + name
  b.onclick = () => setView(i + 1)
  $('#views').append(b)
})
function selected(id: string, i: number) {
  Array.from($(id).children).forEach((o, j) => {
    o.classList.toggle('on', j === i)
    o.setAttribute('aria-pressed', String(j === i))
  })
}
function setMood(i: number) {
  mood.value = i
  selected('#moods', i)
  scene.fog = new T.Fog([0xa7cacc, 0xe99462, 0x2a426e][i], view === 4 ? 24 : 14, view === 4 ? 107 : 91)
  sun.color.set([0xffdf9f, 0xff9c48, 0xa6bfff][i])
  sun.intensity = [3.72, 2.93, 1.16][i]
  ambient.color.set([0xd6e6ff, 0xffccb3, 0x789ddf][i])
  ambient.intensity = [1.23, 1.03, 1.06][i]
  ambient.groundColor.set([0xbec5ca, 0xac6a42, 0x394978][i])
  sun.position.set(-16, [17, 10, 18][i], [14, 9, 7][i])
  renderer.toneMappingExposure = [1.04, 0.97, 0.98][i]
  bloom.strength = [0.132, 0.199, 0.252][i]
  lamp.emissiveIntensity = [1.3, 2.6, 3.1][i]
  silk.emissiveIntensity = [0.85, 1.9, 2.14][i]
  localLights.forEach((light, j) => {
    light.color.set(j === 5 && i === 2 ? 0x94beff : 0xff9d38)
    light.intensity = (j === 5 ? [1.54, 2.7, 9.8] : [0.34, 5.5, 10])[i]
  })
  shadowRefresh = true
}
function setView(i: number) {
  custom = false
  view = i
  setMood(mood.value)
  selected('#views', i - 1)
  let [x, y, z, a, b, c, h] = views[i - 1]
  eye.set(x, y, z)
  look.set(a, b, c)
  fov = h
}
setView(1)
function trigger(i?: number) {
  if (active) return
  active = true
  index = i ?? caught % 5
  progress = 0
  sound.effect(0)
}
function tick(dt: number) {
  time.value += dt
  if (active) {
    const prev = progress
    progress += dt / 6.5
    ;[0.16, 0.316, 0.389, 0.49, 0.92].forEach((q, i) => {
      if (prev < q && progress >= q) sound.effect(i + 1)
    })
    if (progress >= 1 - 1e-9) {
      caught++
      active = false
      progress = 0
    }
  }
}
function draw() {
  const t = time.value,
    p = active ? progress : 0
  camera.position.copy(eye)
  camTarget.copy(look)
  camera.fov = fov
  if (view === 2 && active && !custom) {
    let lift = smooth(0.35, 0.52, p) * (1 - smooth(0.78, 0.936, p))
    camTarget.y += lift * 1.06
    camera.fov -= lift * 0.64
  }
  camera.lookAt(camTarget)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  skyUpdate(camera)
  leaves(t)
  game.update(t, p, index)
  lake.animate(t, game.bobPos, p, game.hero, index)
  const banner = $('#catch')
  banner.style.display = active && p >= 0.45 && p < 0.8 ? 'flex' : 'none'
  $('#catch small').textContent = '第 ' + (caught + 1) + ' 只  ·  ' + blessings[index]
  $('#catch strong').textContent = names[index]
  $('#score strong').textContent = String(caught)
  $('#cast span').textContent = !active
    ? '甩竿钓龟'
    : p < 0.16
      ? '甩竿入水'
      : p < 0.38
        ? '灵龟咬钩'
        : p < 0.78
          ? '提竿起龟'
          : '功德放生'
  localLights[5].intensity =
    (mood.value === 0 ? 1.28 : mood.value === 1 ? 3.3 : 8.9) *
    (1 + smooth(0.38, 0.48, p) * (1 - smooth(0.79, 0.95, p)) * 1.3)
  renderer.info.reset()
  if (first || shadowRefresh) {
    renderer.shadowMap.needsUpdate = true
    shadowRefresh = false
  }
  lake.reflect(renderer, camera, scene)
  composer.render(0)
  first = false
}
// Paused inspection still reflects input without running the simulation clock.
for (const name of ['click', 'keydown'])
  addEventListener(name, () => {
    if (paused) draw()
  })
let last = performance.now(),
  frames = 0,
  mark = last
function frame(now: number) {
  if (!paused) {
    const dt = Math.max(0, Math.min(0.25, (now - last) / 1000))
    tick(dt)
    draw()
    frames++
    if (now - mark > 600) {
      fps = +((frames * 1000) / (now - mark)).toFixed(1)
      frames = 0
      mark = now
    }
  }
  last = now
  requestAnimationFrame(frame)
}
window.addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight)
  composer.setSize(innerWidth, innerHeight)
  camera.aspect = innerWidth / innerHeight
  draw()
})
$('#cast').onclick = () => trigger()
$('#hide').onclick = () => document.body.classList.toggle('hidden')
$('#audio').onclick = async () => {
  const on = await sound.toggle()
  $('#waves').setAttribute('d', on ? 'M16 8q4 4 0 8m3-11q7 7 0 14' : 'm16 10 5 5m0-5-5 5')
  $('#audio').setAttribute('aria-label', on ? '关闭声音' : '开启声音')
}
addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.altKey || e.ctrlKey) return
  if (e.code === 'Space') {
    e.preventDefault()
    trigger()
  }
  if (e.code === 'KeyH') document.body.classList.toggle('hidden')
  if (e.code === 'KeyM') setMood((mood.value + 1) % 3)
  if (/^[1-4]$/.test(e.key)) setView(+e.key)
})
const ray = new T.Raycaster()
renderer.domElement.onclick = (e) => {
  ray.setFromCamera(
    new T.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2),
    camera,
  )
  if (ray.intersectObject(lake.water).length) trigger()
}
type InspectionState = {
  view?: 1 | 2 | 3 | 4
  mood?: 0 | 1 | 2
  castActive?: boolean
  castProgress?: number
  turtleIndex?: 0 | 1 | 2 | 3 | 4
  paused?: boolean
  time?: number
}
type Pose = { position: [number, number, number]; target: [number, number, number] }
Object.assign(window, {
  __triggerCast: (i?: number) => {
    trigger(i)
    draw()
  },
  __setDioramaState: (s: InspectionState) => {
    if (s.view !== undefined) setView(s.view)
    if (s.mood !== undefined) setMood(s.mood)
    if (s.time !== undefined) time.value = s.time
    if (s.paused !== undefined) paused = s.paused
    if (s.turtleIndex !== undefined) index = s.turtleIndex
    if (s.castActive !== undefined) {
      active = s.castActive
      progress = 0
    }
    if (s.castProgress !== undefined) progress = clamp(s.castProgress)
    draw()
  },
  __advanceSimulation: (dt: number) => {
    tick(dt)
    draw()
  },
  __setCameraPose: (pose: Pose) => {
    custom = true
    eye.fromArray(pose.position)
    look.fromArray(pose.target)
    draw()
  },
  __getDioramaMetrics: () => ({
    fps,
    triangles: renderer.info.render.triangles,
    drawCalls: renderer.info.render.calls,
    view,
    mood: mood.value,
    castActive: active,
    castProgress: progress,
    caughtCount: caught,
    turtleCount: 12,
    koiCount: 16,
    turtleIndex: index,
    line: game.checkLine(index),
  }),
})
draw()
last = performance.now()
requestAnimationFrame(frame)
