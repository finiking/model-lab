import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Surface, bellCharts } from './surface.js';
import { makeMaterials } from './materials.js';
import { interior, oralArms, tentacles, skirtUnderside } from './anatomy.js';
import { Details } from './details.js';
import { GPUSurface } from './gpu.js';
import { Optics } from './optics.js';
import { makeUI } from './interface.js';
import './style.css';
const host = document.querySelector('#viewport'),
  scene = new T.Scene(),
  query = new URLSearchParams(location.search);
let renderer;
try {
  renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (error) {
  host.innerHTML = '<div class="failure">此观察室需要支持 WebGL2 的浏览器和硬件加速。</div>';
  throw error;
}
host.append(renderer.domElement);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.93;
renderer.transmissionResolutionScale = 0.48;
const environment = new RoomEnvironment(),
  pmrem = new T.PMREMGenerator(renderer),
  env = pmrem.fromScene(environment, 0.065);
scene.environment = env.texture;
scene.environmentIntensity = 0.61;
environment.dispose();
pmrem.dispose();
const bg = document.createElement('canvas');
bg.width = 320;
bg.height = 320;
const ctx = bg.getContext('2d'),
  grad = ctx.createLinearGradient(0, 0, 250, 320);
grad.addColorStop(0, '#f6f3ee');
grad.addColorStop(0.51, '#edebe7');
grad.addColorStop(1, '#d6d1d7');
ctx.fillStyle = grad;
ctx.fillRect(0, 0, 320, 320);
scene.background = new T.CanvasTexture(bg);
scene.background.colorSpace = T.SRGBColorSpace;
scene.add(new T.HemisphereLight(0xfff1e5, 0xb99dc5, 0.87));
function lamp(x, y, z, color, intensity) {
  const l = new T.DirectionalLight(color, intensity);
  l.position.set(x, y, z);
  scene.add(l);
}
lamp(-3, 5, 4, 0xffeee2, 1.88);
lamp(2, 3, -4, 0xe6d8ff, 2.36);
lamp(0, -2, 2, 0xffbfad, 0.29);
const camera = new T.PerspectiveCamera(32, 1, 0.1, 45),
  controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 1.15;
controls.maxDistance = 13;
controls.rotateSpeed = 0.68;
controls.zoomSpeed = 0.8;
const model = new T.Group();
model.rotation.z = -0.16;
scene.add(model);
const materials = makeMaterials(),
  state = {
    stage: 6,
    seed: 8128,
    filaments: 14400,
    tentacles: 24,
    playing: true,
    orbit: true,
    time: 0,
    speed: 1,
    ao: true,
    dof: true,
  };
const useGPU = query.get('solver') !== 'cpu' && renderer.extensions.has('EXT_color_buffer_float'),
  optics = new Optics(renderer, camera);
let field,
  details,
  tree,
  gpu,
  ui,
  count = 0,
  dirty = true,
  drawTime = -1,
  drawStage = -1,
  mobileBounds;
const clay = new Map();
function release() {
  if (!field) return;
  gpu?.dispose();
  const geos = new Set([
    ...field.charts.map((x) => x.geometry),
    ...details.batches.map((x) => x.mesh.geometry),
    tree.mesh.geometry,
  ]);
  geos.forEach((g) => g.dispose());
  details.batches.forEach((b) => b.mesh.dispose());
  model.clear();
}
function build() {
  release();
  field = new Surface(state.seed);
  bellCharts(field, materials);
  interior(field, materials);
  skirtUnderside(field, materials);
  oralArms(field, materials, state.seed);
  tree = tentacles(field, materials, state.seed, state.tentacles);
  model.add(tree.mesh);
  details = new Details(field, state.seed);
  details.pores(materials);
  details.terminals(materials, tree.ends);
  details.micro(materials, state.filaments);
  for (const b of details.batches) model.add(b.mesh);
  for (const p of field.charts) if (!p.packed && !p.samplingOnly) model.add(p.mesh);
  gpu = useGPU ? new GPUSurface(renderer, field, details, tree) : null;
  if (!gpu)
    for (const mesh of model.children) {
      mesh.userData.skin = mesh.material;
      const src = mesh.material;
      if (!clay.has(src))
        clay.set(
          src,
          new T.MeshStandardMaterial({
            vertexColors: src.vertexColors,
            side: src.side,
            roughness: 0.65,
            color: 0xf4eae4,
          }),
        );
    }
  mobileBounds = null;
  if (ui && innerWidth <= 720) home();
  count = details.batches.reduce((sum, b) => sum + b.mesh.count, 0);
  dirty = true;
}
let idleUntil = 0,
  holding = false,
  lastZoom = 1,
  cameraTime = 0;
function mobileEnvelope() {
  if (mobileBounds) return mobileBounds;
  // Fit the drifting tips as well as the bell. Positions here are temporary camera
  // measurements, never attachment data. Sample one complete pulse on rebuild.
  const points = [],
    v = new T.Vector3(),
    box = new T.Box3();
  for (const time of [0, 0.65, 1.3, 2, 2.6, 3.25, 3.89]) {
    field.update(time, 6);
    for (const p of field.charts) {
      const a = p.pos.array;
      const step = p.packed
        ? Math.max(1, Math.floor(p.pos.count / 3))
        : Math.max(1, Math.floor(p.pos.count / 80));
      for (let i = 0; i < p.pos.count; i += step) {
        v.fromArray(a, 3 * i).applyQuaternion(model.quaternion);
        box.expandByPoint(v);
        points.push(v.x, v.y, v.z);
      }
    }
  }
  const center = box.getCenter(new T.Vector3());
  let radius = 0;
  for (let i = 0; i < points.length; i += 3)
    radius = Math.max(radius, Math.hypot(points[i] - center.x, points[i + 2] - center.z));
  mobileBounds = { center, radius: radius + 0.095 };
  dirty = true;
  return mobileBounds;
}
function home() {
  const structural = state.stage < 3,
    mobile = innerWidth <= 720;
  controls.target.set(0, structural ? 0.2 : -0.99, 0);
  const verticalDistance = structural ? 4.75 : 8.08;
  const horizontalExtent = structural ? 2.65 : 3.25;
  const widthDistance =
    horizontalExtent /
    (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * (mobile ? 0.93 : 0.72));
  let d = Math.max(verticalDistance, widthDistance);
  if (mobile && !structural && field) {
    const { center, radius } = mobileEnvelope();
    controls.target.copy(center);
    const tangent = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * 0.93;
    d = Math.max(d, radius * Math.sqrt(1 + 1 / (tangent * tangent)) + 0.32);
  }
  controls.maxDistance = Math.max(13, d * 1.6);
  const elevation = state.stage === 2 ? -0.34 : structural ? 0.07 : -0.105;
  const direction = new T.Vector3(
    mobile ? 0.77 : 0.49,
    elevation,
    mobile ? 0.64 : 0.87,
  ).normalize();
  camera.position.copy(controls.target).addScaledVector(direction, d);
  lastZoom = 1;
  cameraTime = 0;
  controls.update();
  idleUntil = performance.now() + 1000;
}
function stage(i) {
  const before = state.stage;
  state.stage = i;
  const changedFraming = (before < 3) !== (i < 3) || before === 2 || i === 2;
  if (before !== i && changedFraming) home();
  dirty = true;
}
controls.addEventListener('start', () => {
  holding = true;
});
controls.addEventListener('end', () => {
  holding = false;
  idleUntil = performance.now() + 3500;
});
function size() {
  const w = innerWidth,
    h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.4));
  renderer.setSize(w, h);
  camera.aspect = w / h;
  const mobile = w <= 720;
  camera.setViewOffset(w, h, mobile ? 0 : -Math.min(w * 0.097, 140), mobile ? -h * 0.053 : 0, w, h);
  camera.updateProjectionMatrix();
  optics.resize();
}
window.addEventListener('resize', () => {
  size();
  home();
});
size();
build();
home();
ui = makeUI(state, { stage, home, rebuild: build });
let last = 0,
  fps = 0,
  samples = 0,
  fpsStart = 0;
function updateGeometry() {
  const t = state.stage === 6 ? state.time : 0;
  if (!dirty && t === drawTime && state.stage === drawStage) return;
  if (gpu) gpu.update(t, state.stage);
  else {
    for (const mesh of model.children)
      mesh.material = state.stage >= 5 ? mesh.userData.skin : clay.get(mesh.userData.skin);
    field.update(t, state.stage);
    tree.mesh.visible = state.stage >= 3;
    if (tree.mesh.visible) {
      tree.mesh.geometry.attributes.position.needsUpdate = true;
      tree.mesh.geometry.attributes.normal.needsUpdate = true;
    }
    details.update(t, state.stage);
  }
  dirty = false;
  drawTime = t;
  drawStage = state.stage;
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
  last = now;
  if (state.playing && state.stage === 6) state.time += dt * state.speed;
  controls.autoRotate =
    state.stage === 6 && state.playing && state.orbit && !holding && now > idleUntil;
  controls.autoRotateSpeed = 0.135;
  if (controls.autoRotate) {
    cameraTime += dt;
    const zoom = 1 - 0.046 * (0.5 - 0.5 * Math.cos(cameraTime * 0.095));
    camera.position
      .sub(controls.target)
      .multiplyScalar(zoom / lastZoom)
      .add(controls.target);
    lastZoom = zoom;
  }
  controls.update(dt);
  updateGeometry();
  optics.render(scene, camera.position.distanceTo(controls.target) - 0.28, state);
  samples++;
  if (now - fpsStart > 750) {
    fps = Math.round((samples * 1000) / (now - fpsStart));
    samples = 0;
    fpsStart = now;
  }
  ui.update(fps, count, gpu ? 'GPU' : 'CPU');
}
const api = {
  state,
  renderer,
  camera,
  model,
  controls,
  scene,
  optics,
  home,
  stage,
  build,
  get field() {
    return field;
  },
  get tree() {
    return tree;
  },
  get details() {
    return details;
  },
  get gpu() {
    return gpu;
  },
};
window.medusa = api;
requestAnimationFrame(frame);
