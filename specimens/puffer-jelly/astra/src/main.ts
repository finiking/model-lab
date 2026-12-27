import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Action, clamp, Edition, editions, Options, Simulation } from './study';
import { JellyAudio } from './audio';
import { makeStudioEnvironment, makeTable } from './studio';
import { makeOptics } from './optics';
import { makeSpecimen } from './specimen';
import { makeEffects } from './effects';
import './style.css';

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = el<HTMLCanvasElement>('studio'), stage = canvas.parentElement!;
const renderer = new THREE.WebGLRenderer({
  canvas,
  alpha: true,
  antialias: true,
  powerPreference: 'high-performance',
  premultipliedAlpha: true,
});
renderer.setClearColor(0, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(), env = makeStudioEnvironment(renderer);
scene.environment = env.texture;
const sim = new Simulation(), audio = new JellyAudio(), optics = makeOptics(env);
const updateTable = makeTable(scene),
  fish = makeSpecimen(scene, optics, sim),
  updateEffects = makeEffects(scene);
sim.onFixedStep = fish.tick;
sim.onSound = (kind, strength) => audio.play(kind, strength);
const camera = new THREE.OrthographicCamera(-3, 3, 2, -2, .05, 64);
const home = new THREE.Vector3(0, 1.0, 0), homeEye = new THREE.Vector3(0, 2.86, 8.55);
camera.position.copy(homeEye);
const controls = new OrbitControls(camera, canvas);
controls.target.copy(home);
controls.enableDamping = true;
controls.dampingFactor = .102;
controls.enablePan = false;
controls.rotateSpeed = .74;
controls.zoomSpeed = .88;
controls.minZoom = .66;
controls.maxZoom = 1.96;
controls.minPolarAngle = .36;
controls.maxPolarAngle = Math.PI * .479;
controls.update();
controls.saveState();
const grabTarget = new THREE.Vector3(),
  target = new THREE.Vector3(),
  delta = new THREE.Vector3(),
  projection = new THREE.Vector3();
let viewChanged = true;
let renderedFrames = 0;
controls.addEventListener('change', () => {
  viewChanged = true;
});
let width = 1,
  height = 1,
  fps = 60,
  last = performance.now(),
  fpsTime = 0,
  fpsFrames = 0,
  shownPct = -1,
  shownE = -1,
  shownStatus = '',
  shownErect = -1;
let adjustingInflation = false;
let lastViewHeight = 0, rx = .528, ry = .551;
const infl = el<HTMLInputElement>('inflation'),
  bounce = el<HTMLInputElement>('elasticity'),
  annotation = el('annotation'),
  scale = document.querySelector<HTMLElement>('.scale-ticks')!;
const button = (id: string) => el<HTMLButtonElement>(id);
const actButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-act]')],
  swatches = [...document.querySelectorAll<HTMLButtonElement>('[data-colour]')];
function setPressed(b: HTMLElement, on: boolean) {
  b.setAttribute('aria-pressed', String(on));
}
function setIcon(b: HTMLElement, name: string) {
  b.querySelector('use')?.setAttribute('href', '#i-' + name);
}
function syncModes() {
  document.documentElement.style.setProperty('--accent', editions[sim.edition].accent);
  document.documentElement.style.setProperty('--accent-soft', editions[sim.edition].soft);
  el('edition-name').textContent = editions[sim.edition].name;
  for (const s of swatches) setPressed(s, s.dataset.colour === sim.edition);
  setPressed(button('half'), sim.halfSpeed);
  setPressed(button('mesh'), sim.showMesh);
  setPressed(button('pause'), sim.paused);
  setPressed(button('sound'), audio.enabled);
  setIcon(button('sound'), audio.enabled ? 'audio' : 'muted');
  setIcon(button('pause'), sim.paused ? 'play' : 'pause');
  button('pause').querySelector('span')!.textContent = sim.paused ? 'Resume' : 'Pause';
  button('pause').title = sim.paused ? 'Resume simulation' : 'Pause simulation';
  el('live-state').textContent = sim.paused ? 'Studio paused' : 'Studio live';
  document.querySelector('.bar')!.classList.toggle('is-paused', sim.paused);
}
function syncData() {
  const pct = Math.round(clamp(sim.p, 0, 1) * 100), elastic = Math.round(sim.elasticity * 100);
  if (pct !== shownPct) {
    shownPct = pct;
    el('inflation-value').textContent = pct + '%';
    el('tele-inflation').textContent = pct + '%';
    if (!adjustingInflation) infl.value = String(pct);
    infl.style.setProperty('--amount', infl.value + '%');
  }
  if (elastic !== shownE) {
    shownE = elastic;
    el('elasticity-value').textContent = elastic + '%';
    bounce.value = String(elastic);
    bounce.style.setProperty('--amount', ((elastic - 20) / 80 * 100) + '%');
  }
  if (fish.erect !== shownErect) {
    shownErect = fish.erect;
    el('tele-spines').textContent = String(shownErect);
  }
  const label = sim.held
    ? 'HELD'
    : sim.clamVisible
    ? 'FEEDING'
    : sim.happy > .1
    ? 'SATISFIED'
    : sim.fizz > .1
    ? 'EXHALING'
    : sim.altitude > .07
    ? 'AIRBORNE'
    : sim.squash > .08
    ? 'IMPACT'
    : sim.p > .90
    ? 'FULL PUFF'
    : sim.p > .025
    ? 'INFLATED'
    : 'AT REST';
  if (label !== shownStatus) {
    shownStatus = label;
    el('figure-state').textContent = label;
  }
  const spineText = sim.p > .88 ? 'ERECT' : sim.p > .12 ? 'EXTENDING' : 'RECESSED';
  if (el('spine-state').textContent !== spineText) el('spine-state').textContent = spineText;
}
function frame(updateOrbit = true) {
  fish.update();
  updateEffects(sim);
  const aspect = width / height,
    viewHeight = Math.max(3.89 + sim.p * .41, (4.13 + .38 * sim.p) / aspect);
  if (viewHeight !== lastViewHeight) {
    lastViewHeight = viewHeight;
    camera.left = -viewHeight * aspect * rx;
    camera.right = viewHeight * aspect * (1 - rx);
    camera.top = viewHeight * ry;
    camera.bottom = -viewHeight * (1 - ry);
    camera.updateProjectionMatrix();
  }
  target.set(.18 * sim.x, 1.0 + .37 * sim.p + sim.cameraLift, sim.z * .16);
  if (sim.held) target.copy(grabTarget);
  delta.copy(target).sub(controls.target);
  camera.position.add(delta);
  controls.target.copy(target);
  if (updateOrbit) controls.update();
  camera.updateMatrixWorld();
  updateTable(sim, controls.getAzimuthalAngle());
  projection.copy(fish.annotationPoint()).project(camera);
  const ax = (projection.x * .5 + .5) * width, ay = (.5 - .5 * projection.y) * height;
  annotation.style.transform = 'translate(' + Math.round(ax - 2) + 'px,' + Math.round(ay - 53) + 'px)';
  annotation.style.visibility =
    (ax > width - 159 || ax < width * .50 || ay < 106 || sim.held || sim.altitude > .09)
      ? 'hidden'
      : 'visible';
  scale.style.width = Math.round(height / viewHeight * camera.zoom * (2.65 * 5 / 6)) + 'px';
  renderer.render(scene, camera);
  renderedFrames++;
  viewChanged = false;
  syncData();
}
function resize() {
  const rect = stage.getBoundingClientRect();
  width = Math.max(1, rect.width);
  height = Math.max(1, rect.height);
  rx = width < 600 ? .512 : .528;
  ry = width < 600 ? .615 : .551;
  lastViewHeight = 0;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.setSize(width, height, false);
  frame();
}
new ResizeObserver(resize).observe(stage);
window.addEventListener('resize', resize);
function safeUnit(v: number) {
  return clamp(v > 1 ? v / 100 : v, 0, 1);
}
function setState(o: Options = {}) {
  if (!o || typeof o !== 'object') return;
  if (o.colourway && Object.hasOwn(editions, o.colourway)) sim.edition = o.colourway;
  if (Number.isFinite(o.time)) sim.resetMotion(clamp(o.time!, 0, 1e7));
  if (Number.isFinite(o.inflation)) {
    sim.p = sim.target = safeUnit(o.inflation!);
    sim.pv = 0;
    sim.holdClock = 0;
    sim.autoDeflate = sim.p === 1;
  }
  if (Number.isFinite(o.elasticity)) sim.elasticity = clamp(safeUnit(o.elasticity!), .2, 1);
  if (typeof o.halfSpeed === 'boolean') sim.halfSpeed = o.halfSpeed;
  if (typeof o.showMesh === 'boolean') sim.showMesh = o.showMesh;
  if (typeof o.paused === 'boolean') sim.paused = o.paused;
  if (Number.isFinite(o.time) || Number.isFinite(o.inflation)) fish.snapSpines();
  syncModes();
  frame();
}
const flashes = new Map<string, ReturnType<typeof setTimeout>>();
function interact(action: Action) {
  if (!['poke', 'deflate', 'bounce', 'feed'].includes(action)) return;
  sim.trigger(action);
  const b = actButtons.find((b) => b.dataset.act === action)!;
  b.classList.add('firing');
  clearTimeout(flashes.get(action));
  flashes.set(action, setTimeout(() => b.classList.remove('firing'), 135));
  frame();
}
function reset() {
  sim.held = false;
  if (pressed !== -1 && canvas.hasPointerCapture(pressed)) canvas.releasePointerCapture(pressed);
  pressed = -1;
  canvas.classList.remove('dragging');
  controls.enabled = true;
  controls.enableDamping = false;
  controls.update();
  controls.reset();
  controls.enableDamping = true;
  setState({
    time: 0,
    colourway: 'amber',
    inflation: 0,
    elasticity: .76,
    halfSpeed: false,
    showMesh: false,
    paused: false,
  });
}
window.addEventListener('pointerdown', () => audio.unlock(), { capture: true, passive: true });
swatches.forEach((b) =>
  b.addEventListener('click', () => setState({ colourway: b.dataset.colour as Edition }))
);
actButtons.forEach((b) =>
  b.addEventListener('click', () => {
    audio.unlock();
    interact(b.dataset.act as Action);
  })
);
infl.addEventListener('pointerdown', () => {
  adjustingInflation = true;
});
window.addEventListener('pointerup', () => {
  if (adjustingInflation) {
    adjustingInflation = false;
    shownPct = -1;
  }
});
window.addEventListener('pointercancel', () => {
  adjustingInflation = false;
  shownPct = -1;
});
infl.addEventListener('input', () => {
  const p = Number(infl.value) / 100;
  sim.target = p;
  sim.autoDeflate = p >= 1;
  sim.holdClock = 0;
  infl.style.setProperty('--amount', infl.value + '%');
  if (sim.paused) setState({ inflation: p });
});
bounce.addEventListener('input', () => {
  sim.elasticity = Number(bounce.value) / 100;
  syncData();
});
button('half').onclick = () => setState({ halfSpeed: !sim.halfSpeed });
button('mesh').onclick = () => setState({ showMesh: !sim.showMesh });
button('pause').onclick = () => setState({ paused: !sim.paused });
button('reset').onclick = reset;
button('sound').onclick = () => {
  audio.setEnabled(!audio.enabled);
  syncModes();
};
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  const actions: Record<string, Action> = {
    '1': 'poke',
    '2': 'deflate',
    '3': 'bounce',
    '4': 'feed',
    ' ': 'feed',
  };
  if (actions[e.key]) {
    e.preventDefault();
    audio.unlock();
    interact(actions[e.key]);
  } else if (e.key.toLowerCase() === 'm') {
    e.preventDefault();
    button('sound').click();
  }
});

const ray = new THREE.Raycaster(),
  pointer = new THREE.Vector2(),
  plane = new THREE.Plane(),
  pn = new THREE.Vector3(),
  start = new THREE.Vector3(),
  intersect = new THREE.Vector3();
let pressed = -1,
  dragged = false,
  px = 0,
  py = 0,
  beginX = 0,
  beginZ = 0,
  beginAlt = 0,
  stamp = 0,
  throwX = 0,
  throwY = 0,
  throwZ = 0;
function cast(e: PointerEvent) {
  const r = canvas.getBoundingClientRect();
  pointer.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(pointer, camera);
}
function hitFish() {
  return ray.intersectObjects(fish.taps, false).length > 0;
}
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || pressed !== -1) return;
  cast(e);
  if (!hitFish()) return;
  e.stopImmediatePropagation();
  e.preventDefault();
  controls.enabled = false;
  pressed = e.pointerId;
  dragged = false;
  px = e.clientX;
  py = e.clientY;
  stamp = e.timeStamp;
  camera.getWorldDirection(pn);
  plane.setFromNormalAndCoplanarPoint(pn, fish.root.position);
  ray.ray.intersectPlane(plane, start);
  grabTarget.copy(controls.target);
  beginX = sim.x;
  beginZ = sim.z;
  beginAlt = sim.altitude;
  throwX = throwY = throwZ = 0;
  canvas.setPointerCapture(e.pointerId);
  canvas.classList.add('dragging');
}, { capture: true });
canvas.addEventListener('pointermove', (e) => {
  cast(e);
  if (e.pointerId !== pressed) {
    if (!e.buttons) canvas.classList.toggle('over-fish', hitFish());
    return;
  }
  e.stopImmediatePropagation();
  if (!dragged && Math.hypot(e.clientX - px, e.clientY - py) < 4) return;
  if (!dragged) {
    dragged = true;
    sim.held = true;
    sim.contact = sim.rebound = 0;
    sim.vx = sim.vy = sim.vz = 0;
    sim.squashV += .59;
  }
  if (!ray.ray.intersectPlane(plane, intersect)) return;
  const inv = 1 / clamp((e.timeStamp - stamp) / 1000, 1 / 160, .12);
  const nx = clamp(beginX + intersect.x - start.x, -2.35, 2.35),
    ny = clamp(beginAlt + intersect.y - start.y, 0, 2.65),
    nz = clamp(beginZ + intersect.z - start.z, -1.6, 1.9);
  throwX = clamp(.48 * throwX + .52 * (nx - sim.x) * inv, -6, 6);
  throwY = clamp(.48 * throwY + .52 * (ny - sim.altitude) * inv, -7.2, 7.2);
  throwZ = clamp(.48 * throwZ + .52 * (nz - sim.z) * inv, -4, 4);
  sim.x = nx;
  sim.z = nz;
  sim.altitude = ny;
  sim.rollV = clamp(-throwX * .18, -1.25, 1.25);
  stamp = e.timeStamp;
  frame();
}, { capture: true });
function release(e: PointerEvent) {
  if (e.pointerId !== pressed) return;
  e.stopImmediatePropagation();
  const wasDrag = dragged;
  pressed = -1;
  sim.held = false;
  controls.enabled = true;
  canvas.classList.remove('dragging');
  if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  if (wasDrag) {
    const freshness = clamp(1 - (e.timeStamp - stamp) / 160, 0, 1);
    sim.vx = throwX * freshness;
    sim.vy = throwY * freshness;
    sim.vz = throwZ * freshness;
    sim.rollV = -sim.vx * .22;
  } else if (e.type === 'pointerup') interact('poke');
}
canvas.addEventListener('pointerup', release, { capture: true });
canvas.addEventListener('pointercancel', release, { capture: true });
canvas.addEventListener('lostpointercapture', release, { capture: true });
canvas.addEventListener('pointerleave', () => canvas.classList.remove('over-fish'));

function volume() {
  const g = fish.body.geometry, positions = g.getAttribute('position'), index = g.index!;
  let sum = 0;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    sum += positions.getX(a) *
        (positions.getY(b) * positions.getZ(c) - positions.getZ(b) * positions.getY(c)) +
      positions.getY(a) *
        (positions.getZ(b) * positions.getX(c) - positions.getX(b) * positions.getZ(c)) +
      positions.getZ(a) *
        (positions.getX(b) * positions.getY(c) - positions.getY(b) * positions.getX(c));
  }
  return Math.abs(sum) / 6;
}
function metrics() {
  return {
    fps: Math.round(fps),
    renderedFrames,
    triangles: renderer.info.render.triangles,
    drawCalls: renderer.info.render.calls,
    colourway: sim.edition,
    inflationPct: Math.round(clamp(sim.p, 0, 1) * 100),
    elasticity: sim.elasticity,
    elasticityPct: Math.round(sim.elasticity * 100),
    squashPct: Number((sim.squash * 100).toFixed(3)),
    showMesh: sim.showMesh,
    spinesErect: fish.erect,
    spineCount: fish.count,
    bubbles: sim.bubbles.length,
    bubblesEmitted: sim.emitted,
    altitude: sim.altitude,
    impacts: sim.impacts,
    clamVisible: sim.clamVisible,
    clamsEaten: sim.chomps,
    happy: sim.happy,
    paused: sim.paused,
    halfSpeed: sim.halfSpeed,
    held: sim.held,
    volume: volume(),
    x: sim.x,
    z: sim.z,
    simTime: sim.time,
    stepHz: 120,
    zoom: camera.zoom,
    azimuth: controls.getAzimuthalAngle(),
  };
}
declare global {
  interface Window {
    __setStudyState: (options: Options) => void;
    __triggerInteraction: (action: Action) => void;
    __advanceSimulation: (dt: number) => void;
    __getStudyMetrics: () => ReturnType<typeof metrics>;
  }
}
window.__setStudyState = setState;
window.__triggerInteraction = interact;
window.__advanceSimulation = (dt: number) => {
  sim.advance(dt);
  frame();
};
window.__getStudyMetrics = metrics;
syncModes();
resize();
last = performance.now();
function animate(now: number) {
  const dt = (now - last) / 1000;
  last = now;
  if (!sim.paused && !document.hidden && dt > 0 && dt < .5) {
    fpsTime += dt;
    fpsFrames++;
    if (fpsTime >= .66) {
      fps = fpsFrames / fpsTime;
      fpsFrames = 0;
      fpsTime = 0;
      el('fps').textContent = String(Math.round(fps));
    }
  }
  if (!document.hidden) {
    if (sim.paused) {
      controls.update();
      if (viewChanged) frame(false);
    } else {
      sim.advance(Math.min(dt, .10));
      frame();
    }
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
