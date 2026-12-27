import './style.css';
import {
  T,
  P,
  M,
  group,
  mesh,
  box,
  cyl,
  rod,
  glow,
  compact,
  canvasTexture,
  clamp,
  ring,
  ball,
} from './model';
import { makeTerrain, height } from './terrain';
import { makeRadar } from './radar';
import { makeBunker } from './bunker';
import {
  environment,
  makeDroplet,
  paintSky,
  makeSnow,
  type Weather,
} from './atmosphere';
import { Soundscape } from './audio';
type View = 'hero' | 'detail' | 'explode';
type Options = {
  view?: View;
  weather?: Weather;
  exploded?: boolean;
  explodeProgress?: number;
  transmit?: boolean;
  time?: number;
  autoOrbit?: boolean;
};
type Metrics = {
  fps: number;
  triangles: number;
  drawCalls: number;
  weather: Weather;
  view: View;
  exploded: boolean;
  explodeProgress: number;
  calloutCount: number;
  calloutOverlaps: number;
  calloutOutOfBounds: number;
};
declare global {
  interface Window {
    __setDioramaState: (opts: Options) => void;
    __advanceSimulation: (dt: number) => void;
    __setCameraPose: (pos: P, target: P) => void;
    __getDioramaMetrics: () => Metrics;
  }
}
const el = <E extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<E>(s)!;
const exhibit = el('#exhibit'),
  world = el('#world'),
  sky = el<HTMLCanvasElement>('#sky'),
  signal = el<HTMLCanvasElement>('#signal');
const renderer = new T.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(1.7, Math.max(devicePixelRatio, 1.4)));
renderer.setClearColor(0x09121c, 0);
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
world.appendChild(renderer.domElement);
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-40, 40, 25, -25, 0.1, 450);
const terrain = makeTerrain(),
  radar = makeRadar(),
  bunker = makeBunker(),
  droplet = makeDroplet(),
  snow = makeSnow();
const summit = group(scene),
  lower = group(scene);
summit.add(terrain.summit, radar.base, radar.az);
lower.add(terrain.lower, bunker.room, bunker.shafts);
scene.add(radar.assembly, droplet.g, droplet.traces, snow.s);
const hemi = new T.HemisphereLight(0xc6ddf7, 0x61717c, 1.19);
scene.add(hemi);
const moon = new T.DirectionalLight(0xeeeff2, 2.6);
moon.position.set(-36, 67, 42);
scene.add(moon);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
Object.assign(moon.shadow.camera, {
  left: -46,
  right: 46,
  top: 48,
  bottom: -35,
  near: 1,
  far: 165,
});
moon.shadow.bias = -0.00026;
moon.shadow.normalBias = 0.045;
moon.shadow.radius = 1.6;
const rim = new T.DirectionalLight(0x9cc9ef, 1.36);
rim.position.set(24, 29, -40);
scene.add(rim);
const fill = new T.DirectionalLight(0xf3c3a1, 0.48);
fill.position.set(7, 14, 43);
scene.add(fill);
const searchBase = group(summit);
const spyX = 18.7,
  spyZ = 4.6,
  sy = height(spyX, spyZ);
for (const a of [-1, 1])
  for (const b of [-1, 1]) {
    rod(
      searchBase,
      [spyX + a * 0.9, sy, spyZ + b * 0.9],
      [spyX + a * 0.59, sy + 4.65, spyZ + b * 0.59],
      0.092,
      M.iron,
    );
    rod(
      searchBase,
      [spyX + a * 0.89, sy + 0.3, spyZ + b * 0.89],
      [spyX - a * 0.62, sy + 4.47, spyZ + b * 0.62],
      0.059,
      M.steel,
    );
  }
box(searchBase, [spyX, sy + 4.66, spyZ], [2.16, 0.23, 2.16], M.edge);
cyl(searchBase, [spyX, sy + 5.15, spyZ], 0.19, 0.86, M.dark);
compact(searchBase);
const lamp = group(summit);
lamp.position.set(spyX, sy + 5.76, spyZ);
const head = cyl(lamp, [0, 0, 0], 0.5, 0.91, M.olive, 28);
head.rotation.x = Math.PI / 2;
const lens = cyl(lamp, [0, 0, 0.48], 0.43, 0.09, M.bulb, 28);
lens.rotation.x = Math.PI / 2;
glow(lamp, [0, 0, 0.56], 1.44, 0xffdcaa, 0.5);
const searchMat = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  blending: T.AdditiveBlending,
  uniforms: { strength: { value: 0.1 } },
  vertexShader:
    'varying float f;void main(){f=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:
    'varying float f;uniform float strength;void main(){gl_FragColor=vec4(.93,.82,.63,pow(max(1.-f,1e-5),1.4)*strength);}',
});
const searchBeam = mesh(
  lamp,
  new T.CylinderGeometry(2.19, 0.39, 16, 40, 1, true),
  searchMat,
  [0, 0, 8.53],
);
searchBeam.rotation.x = Math.PI / 2;
searchBeam.castShadow = false;
const contact = canvasTexture(256, 256, (c) => {
  const g = c.createRadialGradient(128, 128, 26, 128, 128, 127);
  g.addColorStop(0, 'rgba(0,0,0,.85)');
  g.addColorStop(0.58, 'rgba(0,0,0,.71)');
  g.addColorStop(1, 'transparent');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
});
const shadow = new T.Mesh(
  new T.PlaneGeometry(90, 65),
  new T.MeshBasicMaterial({
    map: contact,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  }),
);
shadow.rotation.x = -Math.PI / 2;
scene.add(shadow);
const guide = group(scene);
const guideMat = new T.LineDashedMaterial({
  color: 0x85bfc9,
  transparent: true,
  opacity: 0.55,
  dashSize: 0.38,
  gapSize: 0.37,
});
for (const x of [-20.8, 20.8])
  for (const z of [-8.2, 9.7]) {
    const ge = new T.BufferGeometry().setFromPoints([
      new T.Vector3(x, -5.6, z),
      new T.Vector3(x, 32, z),
    ]);
    const l = new T.Line(
      ge,
      z > 0
        ? new T.LineDashedMaterial({
            color: 0xe9a363,
            dashSize: 0.4,
            gapSize: 0.43,
            transparent: true,
            opacity: 0.5,
          })
        : guideMat,
    );
    l.computeLineDistances();
    guide.add(l);
  }
const sound = new Soundscape();
let view: View = 'hero',
  weather: Weather = 'broadcast',
  time = 0,
  progress = 0,
  targetProgress = 0,
  manual = false,
  orbit = false,
  fireAt = -100,
  lastScope = -10,
  lastReflect = -10;
let zoom = 1,
  customPose = false,
  az = 0.405,
  elv = 0.345,
  fps = 60;
let w = innerWidth,
  h = innerHeight;
const target = new T.Vector3(),
  camPos = new T.Vector3(),
  look = new T.Vector3(),
  position = new T.Vector3();
let envTexture: T.Texture;
const pmrem = new T.PMREMGenerator(renderer);
const envTargets: Partial<
  Record<Weather, { texture: T.Texture; target: T.WebGLRenderTarget }>
> = {};
const cubeTarget = new T.WebGLCubeRenderTarget(512, {
  type: T.HalfFloatType,
  generateMipmaps: false,
});
const mirror = new T.CubeCamera(0.15, 340, cubeTarget);
let mirrorPMREM: T.WebGLRenderTarget | undefined;
function reflect() {
  const traceVisible = droplet.traces.visible;
  scene.updateMatrixWorld(true);
  mirror.position.copy(droplet.g.position);
  scene.background = envTexture;
  droplet.g.visible = false;
  droplet.traces.visible = false;
  guide.visible = false;
  const snowOn = snow.s.visible;
  snow.s.visible = false;
  const shadowUpdate = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  mirror.update(renderer, scene);
  const next = pmrem.fromCubemap(cubeTarget.texture);
  droplet.chrome.envMap = next.texture;
  droplet.chrome.needsUpdate = !mirrorPMREM;
  mirrorPMREM?.dispose();
  mirrorPMREM = next;
  renderer.shadowMap.autoUpdate = shadowUpdate;
  scene.background = null;
  droplet.g.visible = true;
  droplet.traces.visible = traceVisible;
  snow.s.visible = snowOn;
  guide.visible = progress > 0.005;
  lastReflect = time;
}
let trackStart = -10,
  trackSource = 0;
function probeTracking() {
  const t = manual ? 1 : clamp((time - trackStart) / 1.8);
  return (
    trackSource +
    ((weather === 'droplet' ? 1 : 0) - trackSource) * t * t * (3 - 2 * t)
  );
}
function setWeather(v: Weather) {
  trackSource = probeTracking();
  trackStart = time;
  weather = v;
  exhibit.dataset.weather = v;
  let cached = envTargets[v];
  if (!cached) {
    const t = environment(v);
    cached = { texture: t, target: pmrem.fromEquirectangular(t) };
    envTargets[v] = cached;
  }
  envTexture = cached.texture;
  scene.environment = cached.target.texture;
  scene.environmentIntensity = weather === 'droplet' ? 0.56 : 0.42;
  moon.color.set(
    v === 'broadcast' ? 0xd2dff4 : v === 'blizzard' ? 0xc2d6e9 : 0xdce8f7,
  );
  moon.intensity = v === 'blizzard' ? 1.68 : v === 'droplet' ? 2.16 : 2.48;
  hemi.intensity = v === 'droplet' ? 1.46 : v === 'blizzard' ? 1.12 : 1.18;
  rim.intensity = v === 'droplet' ? 2.09 : 1.25;
  fill.intensity = v === 'broadcast' ? 0.69 : 0.38;
  scene.fog = v === 'blizzard' ? new T.FogExp2(0x405773, 0.0034) : null;
  paintSky(sky, v);
  sound.weather(v === 'blizzard');
  document
    .querySelectorAll<HTMLButtonElement>('.weather-tabs button')
    .forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.weather === v)),
    );
  lastReflect = -1000;
}
const defaultAngle = (v: View) =>
  v === 'detail' ? 0.72 : v === 'explode' ? 0.37 : 0.405;
const defaultEl = (v: View) =>
  v === 'detail' ? 0.22 : v === 'explode' ? 0.3 : 0.316;
function cameraGoal(k: number) {
  const mobile = w <= 600,
    mid = w <= 800;
  let scale: number, cx: number, cy: number;
  if (view === 'detail') {
    cx = mobile ? w * 0.5 : w * 0.615;
    cy = mobile ? (h + 90) * 0.5 : h * 0.497;
    scale =
      Math.min(
        (w * (mobile ? 0.95 : 0.71)) / 31.5,
        (h - (mobile ? 297 : 226)) / 19.5,
      ) * zoom;
    target.set(-3.0, 24.35, -0.7);
  } else if (view === 'explode') {
    cx = mobile ? w * 0.5 : w * 0.518;
    cy = mobile ? (h + 108) * 0.5 : h * 0.496;
    scale =
      Math.min(
        (w * (mobile ? 0.76 : 0.69)) / 58,
        (h - (mobile ? 305 : 225)) / 62,
      ) * zoom;
    target.set(0, 18.2, 0);
  } else {
    cx = mobile ? w * 0.502 : mid ? w * 0.6 : w * 0.587;
    cy = mobile ? (h + 111) * 0.5 : h * 0.482;
    scale =
      Math.min(
        (w * (mobile ? 0.955 : mid ? 0.795 : 0.745)) / 55.5,
        (h - (mobile ? 290 : 244)) / 40.4,
      ) * zoom;
    target.set(0, 13.55, 0);
  }
  const s = Math.max(1, scale);
  camera.left += (-cx / s - camera.left) * k;
  camera.right += ((w - cx) / s - camera.right) * k;
  camera.top += (cy / s - camera.top) * k;
  camera.bottom += (-(h - cy) / s - camera.bottom) * k;
  camera.updateProjectionMatrix();
  camPos
    .copy(target)
    .add(
      new T.Vector3(
        Math.sin(az) * Math.cos(elv),
        Math.sin(elv),
        Math.cos(az) * Math.cos(elv),
      ).multiplyScalar(96),
    );
}
function setCam(instant = true, dt = 0.016) {
  if (customPose) return;
  const k = instant ? 1 : 1 - Math.exp(-dt * 6.5);
  cameraGoal(k);
  position.lerp(camPos, k);
  look.lerp(target, k);
  camera.position.copy(position);
  camera.lookAt(look);
  camera.updateMatrixWorld();
}
function resize() {
  w = innerWidth;
  h = innerHeight;
  renderer.setSize(w, h, false);
  paintSky(sky, weather);
  setCam();
  draw(true);
}
const info = [
  ['01', '强互作用力探测器', 'STRONG-INTERACTION PROBE'],
  ['02', '主抛物面天线', 'PARABOLIC ANTENNA'],
  ['03', '四足馈源支撑臂', 'QUADRIPOD FEED'],
  ['04', '方位俯仰座架', 'AZ–EL PEDESTAL'],
  ['05', '大兴安岭雪松', 'SUMMIT TREE LINE'],
  ['06', '地下发射控制台', 'TRANSMITTER CONTROL'],
  ['07', '铜制发射波导', 'COPPER WAVEGUIDES'],
  ['08', '速调管功放室', 'KLYSTRON VAULT'],
];
const labels = el('#labels'),
  leaders = document.querySelector<SVGSVGElement>('#leaders')!;
function setView(v: View, instant: boolean) {
  view = v;
  exhibit.dataset.view = v;
  targetProgress = v === 'explode' ? 1 : 0;
  if (instant) progress = targetProgress;
  zoom = 1;
  customPose = false;
  az = defaultAngle(v);
  elv = defaultEl(v);
  orbit = false;
  document
    .querySelectorAll<HTMLButtonElement>('.dock button[data-view]')
    .forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.view === v)),
    );
  createLabels();
  setCam(instant);
  lastReflect = -1000;
}
let tagIds: number[] = [];
const tagElements: HTMLDivElement[] = [],
  paths: SVGPathElement[] = [],
  dots: SVGCircleElement[] = [];
function createLabels() {
  tagIds =
    view === 'explode'
      ? [0, 1, 3, 5, 2, 4, 6, 7]
      : view === 'detail'
        ? [0, 2]
        : [0, 1, 7];
  labels.replaceChildren();
  leaders.replaceChildren();
  tagElements.length = paths.length = dots.length = 0;
  for (const id of tagIds) {
    const text = info[id],
      t = document.createElement('div');
    t.className = 'tag' + (view === 'explode' ? ' cad' : '');
    t.innerHTML =
      '<span class="index">' +
      text[0] +
      '</span><span><strong>' +
      text[1] +
      '</strong><small>' +
      text[2] +
      '</small></span>';
    labels.append(t);
    tagElements.push(t);
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('stroke', view === 'explode' ? '#a2b5bd' : '#a7b6c2');
    p.setAttribute('opacity', '.56');
    p.setAttribute('stroke-width', '.85');
    p.setAttribute('fill', 'none');
    leaders.append(p);
    paths.push(p);
    const d = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    d.setAttribute('r', '2.4');
    d.setAttribute('stroke', '#f5b386');
    d.setAttribute('stroke-width', '1');
    d.setAttribute('fill', '#433b33');
    leaders.append(d);
    dots.push(d);
  }
}
function anchor(id: number) {
  if (id === 0)
    return droplet.g.position.clone().add(new T.Vector3(-0.6, 0.8, 0));
  if (id === 1)
    return radar.dish.localToWorld(new T.Vector3(11.85, 3.66, -5.3));
  if (id === 2) return radar.dish.localToWorld(new T.Vector3(0, 12.21, 0));
  if (id === 3) return radar.az.localToWorld(new T.Vector3(3.5, 6.4, 0));
  if (id === 4)
    return summit.localToWorld(
      new T.Vector3(20.9, height(20.9, 3.3) + 2.3, 3.3),
    );
  return lower.localToWorld(
    new T.Vector3(
      id === 7 ? 15.6 : id === 6 ? 5.9 : -5.5,
      id === 6 ? 8.9 : 2.55,
      id === 6 ? 2.6 : 12.4,
    ),
  );
}
function layoutLabels() {
  const small = w <= 600,
    exploded = view === 'explode';
  const margin = Math.max(14, w * 0.0345),
    dockTop = el('.dock').getBoundingClientRect().top;
  const top = small
    ? el('.catalog').getBoundingClientRect().bottom + 11
    : Math.max(149, el('.catalog h2').getBoundingClientRect().bottom + 22);
  tagIds.forEach((id, i) => {
    const a = anchor(id).project(camera),
      px = (a.x + 1) * 0.5 * w,
      py = (1 - a.y) * 0.5 * h,
      t = tagElements[i];
    let x = 0,
      y = 0;
    const tw = t.offsetWidth,
      th = t.offsetHeight;
    if (exploded) {
      const left = i < 4;
      const inset = small ? margin : Math.max(margin, w * 0.103);
      x = left ? inset : w - inset - tw;
      const lo = left ? top : small ? top : Math.max(158, top - 12);
      y = lo + ((dockTop - 35 - th - lo) * (i % 4)) / 3;
    } else if (id === 0) {
      x = px - tw - 41;
      y = py - 33;
      if (!small)
        x = Math.max(x, el('.catalog').getBoundingClientRect().right + 14);
      else {
        x = px - tw * 0.55;
        y = py - 42;
      }
    } else if (id === 1 || id === 2) {
      x = px + Math.max(47, w * 0.048);
      y = py - 26;
    } else {
      x = small ? px + 20 : w - margin - tw - 7;
      y = py - 29;
    }
    if (!exploded) {
      x = clamp(x, margin, w - margin - tw);
      y = clamp(y, small ? 221 : 135, dockTop - 12 - th);
    }
    // Keep off-screen parts unlabelled when visitors orbit or zoom into the model.
    const onScreen =
      exploded || (px > 3 && px < w - 3 && py > 56 && py < dockTop);
    t.hidden = !onScreen;
    t.style.display = onScreen ? 'flex' : 'none';
    paths[i].style.display = dots[i].style.display = onScreen ? '' : 'none';
    if (!onScreen) return;
    t.style.transform =
      'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
    t.style.left = '0';
    t.style.top = '0';
    const endX = x + tw * 0.5 < px ? x + tw + 5 : x - 5,
      endY = y + Math.min(th / 2, 12);
    const delta = endX - px,
      bend =
        px +
        Math.sign(delta) *
          Math.min(Math.abs(delta) * 0.58, Math.abs(endY - py) + 12);
    paths[i].setAttribute(
      'd',
      'M' +
        px.toFixed(1) +
        ' ' +
        py.toFixed(1) +
        ' L' +
        bend.toFixed(1) +
        ' ' +
        endY.toFixed(1) +
        ' L' +
        endX.toFixed(1) +
        ' ' +
        endY.toFixed(1),
    );
    dots[i].setAttribute('cx', px.toFixed(1));
    dots[i].setAttribute('cy', py.toFixed(1));
  });
}
let prevStatus = '';
function telemetry(surge: number) {
  const age = time - fireAt;
  const alert =
    surge > 0.03
      ? '发射中'
      : weather === 'blizzard'
        ? '暴雪警戒'
        : weather === 'droplet'
          ? '目标接近'
          : '监测中';
  if (alert !== prevStatus) {
    el('#alert').textContent = alert;
    el('.alert').classList.toggle('warn', alert !== '监测中');
    prevStatus = alert;
  }
  el('#distance').innerHTML =
    droplet.g.position.distanceTo(new T.Vector3(-0.7, 0, -1.7)).toFixed(1) +
    ' <em>m</em>';
  el('#transmission').textContent =
    age >= 0 && age < 3.25 ? '25 MW  /  红岸电波已发射' : '';
  const c = signal.getContext('2d')!;
  const ww = signal.width,
    hh = signal.height;
  c.clearRect(0, 0, ww, hh);
  c.lineWidth = 1;
  c.strokeStyle = '#73869734';
  c.beginPath();
  for (let x = 0; x < ww; x += 23) {
    c.moveTo(x, 0);
    c.lineTo(x, hh);
  }
  for (let y = 3; y < hh; y += 14) {
    c.moveTo(0, y);
    c.lineTo(ww, y);
  }
  c.stroke();
  c.strokeStyle = '#ed9b60';
  c.lineWidth = 1.6;
  c.beginPath();
  for (let i = 0; i < ww; i++) {
    const f = i / ww;
    const env = 0.28 + 0.64 * Math.pow(Math.sin(f * 7.2 - time * 0.35), 8);
    const v =
      (0.39 * Math.sin(f * 227 + time * 2.1) +
        0.24 * Math.sin(f * 487 + time * 3.4) +
        0.21 * Math.sin(f * 626 - time * 0.52) +
        0.16 * Math.sin(f * 91)) *
      (hh * 0.44) *
      env *
      (1 + surge * 0.8);
    if (!i) c.moveTo(i, hh * 0.51 + v);
    else c.lineTo(i, hh * 0.51 + v);
  }
  c.stroke();
}
function draw(force = false) {
  const age = time - fireAt,
    surge = age >= 0 && age < 3.2 ? clamp(1 - age / 3.2) : 0;
  M.redlight.emissiveIntensity =
    0.8 + 1.28 * Math.pow(Math.max(0, Math.sin(time * 2.4)), 8);
  summit.position.y = progress * 1.15;
  lower.position.y = -progress * 7.0;
  shadow.position.y = -1.93 - progress * 7;
  guide.visible = progress > 0.005;
  droplet.update(time, progress, age);
  radar.update(
    time,
    progress,
    surge,
    weather,
    probeTracking(),
    droplet.g.position,
  );
  bunker.update(time, surge, weather === 'blizzard');
  snow.update(time, weather);
  lamp.rotation.set(-0.2, 1.61 + Math.sin(time * 0.48) * 0.68, 0.02);
  searchMat.uniforms.strength.value = weather === 'blizzard' ? 0.2 : 0.012;
  if (force || Math.abs(time - lastScope) > 0.15) {
    bunker.scopeUpdate(time);
    telemetry(surge);
    lastScope = time;
  }
  if (
    force ||
    lastReflect < -999 ||
    Math.abs(time - lastReflect) > (surge > 0.05 ? 0.36 : 8)
  )
    reflect();
  scene.updateMatrixWorld(true);
  layoutLabels();
  renderer.render(scene, camera);
}
function fire() {
  fireAt = time;
  lastReflect = -1000;
  sound.broadcast();
  lastScope = -10;
  draw();
}
document.addEventListener(
  'pointerdown',
  () => {
    void sound.unlock();
  },
  { once: true, passive: true },
);
document.querySelectorAll<HTMLButtonElement>('button[data-view]').forEach(
  (b) =>
    (b.onclick = () => {
      manual = false;
      setView(b.dataset.view as View, false);
    }),
);
document.querySelectorAll<HTMLButtonElement>('.weather-tabs button').forEach(
  (b) =>
    (b.onclick = () => {
      manual = false;
      setWeather(b.dataset.weather as Weather);
      draw(true);
    }),
);
el('#sound').onclick = async () => {
  const on = await sound.toggle();
  el('#sound').setAttribute('aria-pressed', String(on));
};
el('#fire').onclick = () => {
  manual = false;
  void sound.unlock();
  fire();
};
const weathers: Weather[] = ['broadcast', 'blizzard', 'droplet'];
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'spacebar') {
    e.preventDefault();
    manual = false;
    void sound.unlock();
    fire();
  } else if (k === 'm') {
    el<HTMLButtonElement>('#sound').click();
  } else if (k === '3') {
    manual = false;
    setWeather(weathers[(weathers.indexOf(weather) + 1) % 3]);
    draw(true);
  } else if (['1', '2', '4'].includes(k)) {
    manual = false;
    setView(k === '1' ? 'hero' : k === '2' ? 'detail' : 'explode', false);
  }
});
const pointers = new Map<number, { x: number; y: number }>();
let pinch = 0;
world.addEventListener('pointerdown', (e) => {
  world.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  manual = false;
  customPose = false;
  orbit = false;
  if (pointers.size === 2) {
    const v = [...pointers.values()];
    pinch = Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y);
  }
});
world.addEventListener('pointermove', (e) => {
  const old = pointers.get(e.pointerId);
  if (!old) return;
  const dx = e.clientX - old.x,
    dy = e.clientY - old.y;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const v = [...pointers.values()],
      d = Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y);
    if (pinch > 1) zoom = clamp((zoom * d) / pinch, 0.68, 2.6);
    pinch = d;
  } else {
    az -= dx * 0.006;
    elv = clamp(elv + dy * 0.004, -0.04, 1.18);
  }
  setCam();
});
function endPointer(e: PointerEvent) {
  pointers.delete(e.pointerId);
  pinch = 0;
}
world.addEventListener('pointerup', endPointer);
world.addEventListener('pointercancel', endPointer);
world.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    customPose = false;
    zoom = clamp(zoom * Math.exp(-e.deltaY * 0.0012), 0.68, 2.6);
    setCam();
    draw();
  },
  { passive: false },
);
function step(dt: number) {
  exhibit.dataset.manual = String(manual);
  time += dt;
  const k = 1 - Math.exp(-dt * 4.5);
  progress += k * (targetProgress - progress);
  if (Math.abs(targetProgress - progress) < 0.001) progress = targetProgress;
  if (orbit) az += dt * 0.085;
  setCam(false, dt);
  draw();
}
function metrics(): Metrics {
  const active = tagElements.filter((t) => !t.hidden),
    rects = active.map((t) => t.getBoundingClientRect());
  const overlaps = (a: DOMRect, b: DOMRect) =>
    a.left < b.right - 0.2 &&
    a.right > b.left + 0.2 &&
    a.top < b.bottom - 0.2 &&
    a.bottom > b.top + 0.2;
  const hud = ['.masthead', '.atmosphere', '.catalog', '.dock', '.orientation']
    .map((s) => el(s).getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0);
  let bad = 0;
  rects.forEach((a, i) => {
    for (const b of rects.slice(i + 1)) if (overlaps(a, b)) bad++;
    for (const b of hud) if (overlaps(a, b)) bad++;
  });
  return {
    fps: Math.round(fps),
    triangles: renderer.info.render.triangles,
    drawCalls: renderer.info.render.calls,
    weather,
    view,
    exploded: targetProgress > 0,
    explodeProgress: progress,
    calloutCount: rects.length,
    calloutOverlaps: bad,
    calloutOutOfBounds: rects.filter(
      (r) =>
        r.left < 0 || r.top < 0 || r.right > w + 0.01 || r.bottom > h + 0.01,
    ).length,
  };
}
window.__getDioramaMetrics = metrics;
window.__setDioramaState = (o = {}) => {
  manual = true;
  exhibit.dataset.manual = 'true';
  if (o.weather && weathers.includes(o.weather) && o.weather !== weather)
    setWeather(o.weather);
  if (o.view) setView(o.view, true);
  if (o.exploded !== undefined) {
    if (!o.view) setView(o.exploded ? 'explode' : 'hero', true);
    progress = targetProgress = o.exploded ? 1 : 0;
  }
  if (o.explodeProgress !== undefined) {
    if (o.explodeProgress > 0 && view !== 'explode') setView('explode', true);
    progress = targetProgress = clamp(o.explodeProgress);
  }
  if (o.time !== undefined && Number.isFinite(o.time)) time = o.time;
  if (o.autoOrbit !== undefined) {
    orbit = o.autoOrbit;
    if (orbit) customPose = false;
  }
  if (o.transmit !== undefined) fireAt = o.transmit ? time : -1000;
  setCam();
  draw(true);
};
window.__advanceSimulation = (dt: number) => {
  manual = true;
  if (Number.isFinite(dt) && dt >= 0) step(dt);
};
window.__setCameraPose = (p: P, t: P) => {
  manual = true;
  customPose = true;
  position.set(...p);
  look.set(...t);
  camera.position.copy(position);
  camera.lookAt(look);
  camera.updateMatrixWorld();
  draw();
};
renderer.setSize(w, h, false);
setWeather('broadcast');
setView('hero', true);
draw(true);
window.addEventListener('resize', resize);
let stamp = performance.now(),
  sampleTime = stamp,
  frames = 0;
function animate(now: number) {
  const elapsed = (now - stamp) / 1000;
  stamp = now;
  if (!manual && !document.hidden) {
    step(Math.min(0.1, Math.max(0, elapsed)));
    frames++;
    if (now - sampleTime >= 750) {
      fps = (frames * 1000) / Math.max(1, now - sampleTime);
      frames = 0;
      sampleTime = now;
    }
  } else {
    sampleTime = now;
    frames = 0;
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
