import './style.css';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { group, bake, rod, V, M, TAU } from './model';
import { buildSurface, nozzle } from './surface';
import { buildCity } from './city';
import { buildCrust, liftCabin, shaft } from './crust';
import { weatherFX, makePlume, Weather } from './effects';
import { OpticalPass, atmosphere } from './render';
import { EngineAudio } from './audio';
import { View, icons, AnnotationLayer, displayState, sparkline } from './hud';

type Options = {
  view?: View;
  weather?: Weather;
  exploded?: boolean;
  ignition?: boolean;
  time?: number;
  autoOrbit?: boolean;
};
declare global {
  interface Window {
    __setDioramaState(options: Options): ReturnType<typeof metrics>;
    __advanceSimulation(dt: number): ReturnType<typeof metrics>;
    __setCameraPose(position: V, target: V): void;
    __getDioramaMetrics(): ReturnType<typeof metrics>;
  }
}
icons();
const stage = document.getElementById('stage')!,
  mount = document.getElementById('viewport')!;
const renderer = new T.WebGLRenderer({
  antialias: false,
  alpha: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio, 1.5), 1.75));
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.info.autoReset = false;
mount.appendChild(renderer.domElement);
renderer.domElement.setAttribute(
  'aria-label',
  'Beijing No. 1 planetary engine and five-kilometer subterranean city, interactive architectural cutaway'
);
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-25, 25, 12, -12, 0.1, 220),
  controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = false;
controls.minPolarAngle = 0.22;
controls.maxPolarAngle = Math.PI * 0.49;
controls.minZoom = 0.52;
controls.maxZoom = 2.9;
controls.rotateSpeed = 0.56;
controls.zoomSpeed = 0.74;
controls.enablePan = true;
controls.panSpeed = 0.66;
const ambient = atmosphere(scene),
  optics = new OpticalPass(renderer);
const sky = new T.HemisphereLight(0xbad7ed, 0x777d80, 1.75);
scene.add(sky);
const moon = new T.DirectionalLight(0xc7e5ff, 3.2);
moon.position.set(-16, 28, 15);
scene.add(moon);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
Object.assign(moon.shadow.camera, {
  left: -25,
  right: 25,
  top: 27,
  bottom: -22,
  near: 0.1,
  far: 86,
});
moon.shadow.normalBias = 0.038;
moon.shadow.bias = -0.00035;
moon.shadow.radius = 2;
const rim = new T.DirectionalLight(0x88c6ff, 2.25);
rim.position.set(13, 12, -15);
scene.add(rim);
const surface = buildSurface(),
  city = buildCity(),
  crust = buildCrust();
scene.add(city.base, city.root, crust.root, surface.root);
const liftRails = group(city.root);
shaft(liftRails, 0.05, 4.89);
bake(liftRails);
const capsule = liftCabin();
scene.add(capsule);
const plume = makePlume(surface.root, nozzle);
const weatherFXUpdate = weatherFX(scene);
function point(
  p: T.Object3D,
  color: T.ColorRepresentation,
  intensity: number,
  distance: number,
  x: number,
  y: number,
  z: number
) {
  const l = new T.PointLight(color, intensity, distance, 2);
  l.position.set(x, y, z);
  p.add(l);
  return l;
}
const fusionLight = point(crust.root, 0x37d5ff, 30, 8, -1.6, 1.65, 4.1);
const nozzleLight = point(surface.root, 0x68ccff, 38, 9, -1.65, 7.26, -0.72);
const cityLights = [-9.5, -2.8, 4.5, 10.9].map((x, i) =>
  point(city.root, i % 2 === 0 ? 0xffac56 : 0xffc777, 34, 9, x, 2.6, 3.95)
);
const guides = group(scene);
const guideMat = new T.LineDashedMaterial({
  color: 0x82cddd,
  dashSize: 0.22,
  gapSize: 0.17,
  transparent: true,
  opacity: 0.6,
});
const amberGuide = guideMat.clone();
amberGuide.color.set(0xdfaa69);
for (let i = 0; i < 4; i++) {
  const x = i % 2 ? 12.72 : -12.72,
    z = i < 2 ? 5.66 : -5.66;
  const g = new T.BufferGeometry().setFromPoints([
    new T.Vector3(x, 0.9, z),
    new T.Vector3(x, 16, z),
  ]);
  const line = new T.Line(g, i % 2 ? amberGuide : guideMat);
  line.computeLineDistances();
  guides.add(line);
}
const peg = group(guides);
for (const x of [-12.72, 12.72])
  for (const z of [-5.66, 5.66]) {
    rod(peg, [x - 0.21, 0.99, z], [x + 0.21, 0.99, z], 0.015, M.amberDim);
    rod(peg, [x, 0.99, z - 0.21], [x, 0.99, z + 0.21], 0.015, M.amberDim);
  }
bake(peg);
const audio = new EngineAudio(),
  notes = new AnnotationLayer();
let view: View = 'hero',
  weather: Weather = 'thrust',
  ignition = false,
  autoOrbit = false,
  paused = false;
let simTime = 0,
  travel = 0,
  surgeAge = 0,
  liftStart = 0,
  liftPhase = 0.32,
  orbitBase = 0,
  orbitStart = 0,
  expansion = 0,
  span = 26,
  w = 0,
  h = 0,
  fps = 60;
let motion: {
  t: number;
  startPos: T.Vector3;
  startTarget: T.Vector3;
  startSpan: number;
  startExp: number;
  endPos: T.Vector3;
  endTarget: T.Vector3;
  endSpan: number;
  endExp: number;
} | null = null;
function pose(v: View) {
  const aspect = w / Math.max(h, 1);
  const mobile = w <= 760;
  const spec =
    v === 'hero'
      ? { at: [0, 8.44, 0], dir: [22, 16.3, 46], h: 26.2, worldWidth: mobile ? 34 : 45 }
      : v === 'detail'
        ? { at: [0, 5.68, 2.05], dir: [13, 5.4, 48], h: 13.8, worldWidth: mobile ? 28 : 30.5 }
        : { at: [0, 11.1, 0], dir: [18, 12, 48], h: 29.0, worldWidth: mobile ? 40 : 44 };
  const target = new T.Vector3().fromArray(spec.at),
    position = target.clone().add(new T.Vector3().fromArray(spec.dir));
  return { target, position, height: Math.max(spec.h, spec.worldWidth / aspect) };
}
function project() {
  const width = (span * w) / Math.max(h, 1);
  const pivot = w <= 760 ? 0.5 : view === 'explode' ? 0.51 : 0.555;
  camera.left = -width * pivot;
  camera.right = width * (1 - pivot);
  camera.top = span / 2;
  camera.bottom = -span / 2;
  camera.updateProjectionMatrix();
}
function setView(v: View, smooth: boolean) {
  view = v;
  displayState(view, weather, ignition);
  const p = pose(v);
  autoOrbit = false;
  camera.zoom = 1;
  if (smooth) {
    motion = {
      t: 0,
      startPos: camera.position.clone(),
      startTarget: controls.target.clone(),
      startSpan: span,
      startExp: expansion,
      endPos: p.position,
      endTarget: p.target,
      endSpan: p.height,
      endExp: v === 'explode' ? 1 : 0,
    };
  } else {
    motion = null;
    camera.position.copy(p.position);
    controls.target.copy(p.target);
    span = p.height;
    expansion = v === 'explode' ? 1 : 0;
    project();
    controls.update();
    renderer.shadowMap.needsUpdate = true;
  }
  notes.set(view, w, h);
}
function setWeather(value: Weather) {
  weather = value;
  const day = value === 'day',
    fest = value === 'festival';
  sky.color.set(day ? 0xe4eff7 : fest ? 0xc9c8dd : 0xaed1e9);
  sky.intensity = day ? 1.37 : 0.56;
  sky.groundColor.set(day ? 0xa8a298 : 0x6c7678);
  moon.color.set(day ? 0xfff2df : 0xbddcfa);
  moon.intensity = day ? 3.63 : 3.36;
  rim.color.set(fest ? 0xff6754 : 0x72aaff);
  rim.intensity = day ? 1.54 : fest ? 3.34 : 3.89;
  cityLights.forEach((l) => {
    l.intensity = fest ? 68 : 48;
    l.color.set(fest ? 0xff9a4e : 0xffb267);
  });
  city.lanterns.color.set(fest ? 0xff5826 : 0xed492c).multiplyScalar(fest ? 2 : 1.4);
  ambient(weather, w / Math.max(1, h));
  displayState(view, weather, ignition);
}
function liftHeight() {
  if (ignition) {
    const a = Math.min(1, surgeAge / 3.35);
    return T.MathUtils.lerp(liftStart, 1.04, a * a * (3 - 2 * a));
  }
  return 1.04 + (8.85 - 1.04) * (0.5 + 0.5 * Math.cos(liftPhase));
}
function setIgnition(value: boolean) {
  const height = liftHeight();
  if (value) {
    liftStart = height;
    surgeAge = 0;
  } else if (ignition) {
    const portion = (height - 1.04) / (8.85 - 1.04);
    liftPhase = Math.acos(T.MathUtils.clamp(portion * 2 - 1, -1, 1));
  }
  ignition = value;
  displayState(view, weather, ignition);
}
function tick(dt: number) {
  const burning = ignition ? Math.min(Math.max(0, 7.5 - surgeAge), dt) : 0;
  simTime += dt;
  travel += burning * 2.85 + (dt - burning);
  if (ignition) {
    surgeAge += burning;
    if (surgeAge >= 7.5) setIgnition(false);
  }
  liftPhase += (dt - burning) * 0.28;
  if (motion) {
    motion.t += dt;
    const a = Math.min(1, motion.t / 1.05),
      e = a * a * (3 - 2 * a);
    camera.position.lerpVectors(motion.startPos, motion.endPos, e);
    controls.target.lerpVectors(motion.startTarget, motion.endTarget, e);
    span = T.MathUtils.lerp(motion.startSpan, motion.endSpan, e);
    expansion = T.MathUtils.lerp(motion.startExp, motion.endExp, e);
    project();
    controls.update();
    renderer.shadowMap.needsUpdate = true;
    if (a >= 1) motion = null;
  }
  if (autoOrbit) {
    const offset = camera.position.clone().sub(controls.target);
    const radius = Math.hypot(offset.x, offset.z);
    const angle = orbitBase + (simTime - orbitStart) * 0.06;
    camera.position.x = controls.target.x + Math.sin(angle) * radius;
    camera.position.z = controls.target.z + Math.cos(angle) * radius;
    controls.update();
  }
}
function render() {
  const surge = ignition
    ? (0.78 + 0.22 * (1 - Math.exp(-surgeAge * 7))) * (0.93 + 0.07 * Math.sin(surgeAge * 4))
    : 0;
  surface.root.visible = view !== 'detail';
  city.root.position.y = 0.98;
  crust.root.position.y = 5.71 + expansion * 3.1;
  surface.root.position.y = 9.13 + expansion * 6.8;
  city.update(travel);
  surface.update(simTime, travel, weather === 'festival');
  plume(simTime, surge, weather);
  weatherFXUpdate(simTime, weather, expansion * 6.8);
  crust.rotor.rotation.y = travel * 1.08;
  fusionLight.intensity = 25 + surge * 22 + 2 * Math.sin(simTime * 2.2);
  nozzleLight.intensity = 34 + surge * 47;
  const lift = liftHeight();
  capsule.position.set(8.15, lift + expansion * (lift > 5.71 ? 3.1 : 0), 2.6);
  guides.visible = expansion > 0.05;
  if (paused) renderer.shadowMap.needsUpdate = true;
  // The surface datum and the habitat floor span one physical metre at 1:5000.
  const modelUnitsPerKilometre = (9.25 - (0.98 + 0.232)) / 5;
  const ruler = document.getElementById('scale-rule')!;
  ruler.style.width = ((modelUnitsPerKilometre * h * camera.zoom) / span).toFixed(2) + 'px';
  renderer.info.reset();
  optics.render(scene, camera, weather);
  notes.update(camera, {
    1: surface.root.position.y,
    0: crust.root.position.y,
    '-1': city.root.position.y,
  });
  sparkline(simTime);
  const north = document.getElementById('north')!;
  north.setAttribute(
    'transform',
    'rotate(' +
      (-Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z) *
        180) /
        Math.PI +
      ' 15 15)'
  );
}
function resize() {
  w = stage.clientWidth;
  h = stage.clientHeight;
  renderer.setSize(w, h);
  const res = renderer.getDrawingBufferSize(new T.Vector2());
  optics.resize(res.x, res.y);
  ambient(weather, w / Math.max(1, h));
  setView(view, false);
  render();
}
function setState(o: Options) {
  document.body.dataset.locked = 'true';
  const hasTime = typeof o.time === 'number' && Number.isFinite(o.time);
  if (hasTime) {
    paused = true;
    simTime = Math.max(0, o.time!);
    travel = simTime;
    liftPhase = 0.32 + simTime * 0.28;
    surgeAge = 0;
    if (ignition) liftStart = 1.04 + 7.81 * (0.5 + 0.5 * Math.cos(liftPhase));
  }
  const next =
    o.exploded === true
      ? 'explode'
      : o.exploded === false && (o.view ?? view) === 'explode'
        ? 'hero'
        : o.view;
  if (next && ['hero', 'detail', 'explode'].includes(next)) setView(next, false);
  if (o.weather && ['thrust', 'day', 'festival'].includes(o.weather)) setWeather(o.weather);
  if (o.ignition !== undefined) setIgnition(o.ignition);
  if (o.autoOrbit !== undefined) {
    autoOrbit = o.autoOrbit;
    orbitBase = Math.atan2(
      camera.position.x - controls.target.x,
      camera.position.z - controls.target.z
    );
    orbitStart = simTime;
  }
  render();
  return metrics();
}
function metrics() {
  return {
    fps: Math.round(fps * 10) / 10,
    triangles: renderer.info.render.triangles,
    drawCalls: renderer.info.render.calls,
    weather,
    view,
    exploded: view === 'explode',
    ignition,
    ...notes.metrics(),
  };
}
Object.assign(window, {
  __setDioramaState: setState,
  __advanceSimulation: (dt: number) => {
    paused = true;
    if (Number.isFinite(dt)) tick(Math.max(0, dt));
    render();
    return metrics();
  },
  __setCameraPose: (pos: V, target: V) => {
    if (![...pos, ...target].every(Number.isFinite)) return;
    paused = true;
    autoOrbit = false;
    motion = null;
    camera.position.fromArray(pos);
    controls.target.fromArray(target);
    camera.lookAt(controls.target);
    camera.updateMatrixWorld(true);
    render();
  },
  __getDioramaMetrics: metrics,
});
function changeView(v: View) {
  document.body.dataset.locked = 'false';
  paused = false;
  setView(v, true);
}
function changeWeather(w: Weather) {
  document.body.dataset.locked = 'false';
  paused = false;
  setWeather(w);
}
function cycle() {
  const climates: Weather[] = ['thrust', 'day', 'festival'];
  changeWeather(climates[(climates.indexOf(weather) + 1) % 3]);
}
async function toggleAudio() {
  const on = await audio.toggle();
  const b = document.getElementById('audio')!;
  b.setAttribute('aria-pressed', String(on));
  b.title = (on ? '关闭' : '开启') + '引擎原声 · M';
  b.dataset.rms = audio.rms.toFixed(4);
  b.dataset.peak = audio.peak.toFixed(4);
  document.getElementById('audio-text')!.textContent = on ? 'AUDIO ON' : 'AUDIO OFF';
}
function ignite() {
  paused = false;
  setIgnition(true);
}
document
  .querySelectorAll<HTMLButtonElement>('[data-mode]')
  .forEach((b) => (b.onclick = () => changeView(b.dataset.mode as View)));
document
  .querySelectorAll<HTMLButtonElement>('[data-climate]')
  .forEach((b) => (b.onclick = () => changeWeather(b.dataset.climate as Weather)));
document.getElementById('audio')!.onclick = toggleAudio;
document.getElementById('ignite')!.onclick = ignite;
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  switch (e.code) {
    case 'Digit1':
      changeView('hero');
      break;
    case 'Digit2':
      changeView('detail');
      break;
    case 'Digit3':
      cycle();
      break;
    case 'Digit4':
      changeView('explode');
      break;
    case 'Space':
      e.preventDefault();
      ignite();
      break;
    case 'KeyM':
      void toggleAudio();
      break;
  }
});
controls.addEventListener('start', () => {
  motion = null;
  autoOrbit = false;
  paused = false;
});
window.addEventListener('resize', resize);
setWeather('thrust');
resize();
document.body.dataset.ready = 'true';
let last = performance.now();
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, (now - last) / 1000);
  last = Math.max(last, now);
  if (paused || document.hidden) return;
  if (dt > 0 && dt < 1) fps = T.MathUtils.lerp(fps, 1 / dt, 0.045);
  tick(Math.min(dt, 0.15));
  render();
}
requestAnimationFrame(frame);
