import * as T from "three";
import "./style.css";
import { V, gold, brass, glass } from "./maker";
import {
  foundation,
  terraces,
  core,
  crown,
  createGround,
  stairPath,
  setSnowCover,
  landscapeAssemblies,
  landscapeDetails,
} from "./ground";
import {
  createPalace,
  galleries,
  windowLight,
  windowCount,
  assemblyCount,
} from "./palace";
import { makeBackdrop, type Weather } from "./atmosphere";
import { flags, particles, snowOnMaterials, snowUniform } from "./life";
import { soundscape } from "./audio";
import { icons } from "./interface";
type View = "hero" | "detail" | "explode";
type Options = {
  weather?: Weather;
  view?: View;
  exploded?: boolean;
  explodeProgress?: number;
  time?: number;
  autoOrbit?: boolean;
  alpenglow?: boolean;
};
const $ = <E extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<E>(s)!;
icons();
const canvas = $<HTMLCanvasElement>("#stage"),
  field = $("#exhibit"),
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.autoClear = false;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
const backdrop = makeBackdrop(),
  scene = new T.Scene(),
  camera = new T.OrthographicCamera(-20, 20, 12, -12, 0.1, 180);
const hemi = new T.HemisphereLight("#e1ecff", "#887563", 1.58),
  sun = new T.DirectionalLight("#ffe0aa", 2.65),
  rim = new T.DirectionalLight("#bdd7ed", 1.05);
scene.add(hemi, sun, sun.target, rim);
sun.position.set(-16, 24, 15);
rim.position.set(8, 14, -18);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -25,
  right: 25,
  top: 30,
  bottom: -18,
  near: 0.1,
  far: 94,
});
sun.shadow.normalBias = 0.022;
sun.shadow.bias = -0.00028;
sun.shadow.radius = 2;
sun.target.position.y = 4;
function studioReflection() {
  const width = 256,
    height = 128,
    arr = new Uint16Array(width * height * 4);
  for (let i = 0; i < height; i++)
    for (let j = 0; j < width; j++) {
      const u = j / width,
        v = i / height,
        strip =
          Math.exp(-((u - 0.32) ** 2 / 0.005 + (v - 0.64) ** 2 / 0.03)) * 3.5,
        line =
          Math.exp(-((u - 0.72) ** 2 / 0.014 + (v - 0.58) ** 2 / 0.05)) * 1.8;
      const base = 0.15 + 0.43 * v;
      [
        base + strip * 1.4 + line * 0.87,
        base + strip * 1.08 + line * 0.95,
        base * 1.08 + strip * 0.68 + line,
        1,
      ].forEach(
        (a, k) => (arr[(i * width + j) * 4 + k] = T.DataUtils.toHalfFloat(a)),
      );
    }
  const env = new T.DataTexture(
    arr,
    width,
    height,
    T.RGBAFormat,
    T.HalfFloatType,
  );
  env.mapping = T.EquirectangularReflectionMapping;
  env.needsUpdate = true;
  const pm = new T.PMREMGenerator(renderer),
    target = pm.fromEquirectangular(env);
  scene.environment = target.texture;
  scene.environmentIntensity = 0.63;
  pm.dispose();
  env.dispose();
}
studioReflection();
createGround();
landscapeDetails();
stairPath();
createPalace();
galleries();
flags();
snowOnMaterials();
for (const part of [foundation, terraces, core, crown])
  scene.add(part.finish());
const lamps = new T.PointLight("#ffab4d", 10, 5, 2);
lamps.position.set(3.7, 9.45, 3.24);
core.group.add(lamps);
const lantern = new T.PointLight("#ff9f39", 4, 4, 2);
lantern.position.set(2.3, 10, 1.3);
core.group.add(lantern);
const passageLight = new T.PointLight("#ffd689", 0, 18, 2);
scene.add(passageLight);
const activity = particles(scene),
  sound = soundscape();
const axes = new T.Group();
scene.add(axes);
const lineMat = new T.LineDashedMaterial({
  color: "#f2c275",
  transparent: true,
  opacity: 0.66,
  dashSize: 0.17,
  gapSize: 0.17,
  depthTest: false,
});
for (const [x, z] of [
  [-6.25, 1.65],
  [5.57, 2.72],
  [-6.35, -3.2],
  [5.58, -2.9],
]) {
  const geo = new T.BufferGeometry().setFromPoints([V(x, 5, z), V(x, 25.8, z)]);
  const line = new T.Line(geo, lineMat);
  line.computeLineDistances();
  line.renderOrder = 3;
  axes.add(line);
}
const state = {
  weather: "sunrise" as Weather,
  view: "hero" as View,
  time: 0,
  progress: 0,
  goal: 0,
  autoOrbit: false,
  sweepAge: -1,
  manual: false,
};
const profiles = {
  hero: { look: V(0, 6.78, 0), yaw: 0.34, pitch: 0.36, span: 25.9 },
  detail: { look: V(0.35, 11.15, 0.8), yaw: 0.19, pitch: 0.205, span: 11.75 },
  explode: { look: V(0, 13.55, 0), yaw: 0.27, pitch: 0.29, span: 38.9 },
};
let target = profiles.hero.look.clone(),
  yaw = profiles.hero.yaw,
  pitch = profiles.hero.pitch,
  span = profiles.hero.span,
  zoom = 1,
  free = false,
  poseLock = false,
  transition = false,
  epoch = performance.now(),
  fps = 0,
  fcount = 0,
  ft = 0,
  clocked = false,
  W = 1,
  H = 1;
const cl = T.MathUtils.clamp;
function configure(w: Weather) {
  state.weather = w;
  document.body.dataset.weather = w;
  backdrop.set(w);
  const night = w === "night",
    snow = w === "snow";
  hemi.color.set(night ? "#adc9f3" : snow ? "#d6f3ff" : "#dcdeed");
  hemi.groundColor.set(night ? "#503c39" : snow ? "#60677c" : "#90735d");
  hemi.intensity = night ? 0.36 : snow ? 0.88 : 0.86;
  sun.color.set(night ? "#a5c2f4" : snow ? "#dceaff" : "#ffdb9e");
  sun.intensity = night ? 0.45 : snow ? 1.36 : 2.45;
  rim.color.set(night ? "#98b7eb" : "#c5dbec");
  rim.intensity = night ? 0.49 : 0.63;
  scene.environmentIntensity = night ? 0.23 : snow ? 0.53 : 0.69;
  lamps.intensity = night ? 16 : snow ? 12 : 9;
  lantern.intensity = night ? 10 : 5;
  gold.emissive.set(night ? "#af6c21" : "#6c4319");
  gold.emissiveIntensity = night ? 0.32 : 0.07;
  brass.emissive.set(night ? "#654c30" : "#000000");
  brass.emissiveIntensity = 0.18;
  snowUniform.value = snow ? 0.87 : 0;
  setSnowCover(snow ? 1 : 0);
  windowLight.visible = night || snow;
  windowLight.uniforms.level.value = night ? 0.16 : 0.045;
  for (const b of document.querySelectorAll<HTMLButtonElement>(
    "button[data-weather]",
  ))
    b.setAttribute("aria-pressed", String(b.dataset.weather === w));
}
const specs = [
  ["01", "鎏金歇山顶", "Gilded copper roofing", crown, V(-3.2, 12.95, -2.65)],
  ["02", "边玛草女儿墙", "Tamarisk parapet", core, V(-5.8, 11.51, 1.05)],
  ["03", "白宫收分厚墙", "Battered masonry", terraces, V(-8.6, 6.47, 1.0)],
  ["04", "玛布日山岩基", "Marpo Ri granite", foundation, V(-8, 1.9, 5.64)],
  ["05", "双鹿法轮", "Deer & Dharma wheel", crown, V(2.96, 12.3, 2.62)],
  ["06", "红宫灵塔殿", "Golden Stupa Hall", core, V(3.06, 9.6, 1.4)],
  ["07", "德央厦广场", "Deyangshar courtyard", terraces, V(0.1, 6.49, 3.5)],
  [
    "08",
    "之字形朝圣阶梯",
    "Pilgrimage stairway",
    terraces,
    V(-1.1, 4.49, 5.62),
  ],
] as const;
const labels = $("#annotations"),
  leaders = document.querySelector<SVGSVGElement>("#leaders")!,
  svgNS = "http://www.w3.org/2000/svg";
const cards = specs.map(([id, cn, en]) => {
  const card = document.createElement("div");
  card.className = "note";
  card.innerHTML =
    "<header>DETAIL &nbsp;" +
    id +
    "</header><strong>" +
    cn +
    "</strong><small>" +
    en +
    "</small>";
  labels.appendChild(card);
  const path = document.createElementNS(svgNS, "path"),
    dot = document.createElementNS(svgNS, "circle");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "#dcbc89");
  path.setAttribute("stroke-width", ".9");
  path.setAttribute("opacity", ".82");
  dot.setAttribute("r", "3");
  dot.setAttribute("fill", "#e4bc84");
  dot.setAttribute("stroke", "#2b3940");
  dot.setAttribute("stroke-width", "1");
  leaders.append(path, dot);
  return { card, path, dot };
});
function labelLayout() {
  const active = state.view === "explode" && state.progress > 0.04;
  labels.hidden = !active;
  leaders.style.display = active ? "block" : "none";
  if (!active) return;
  const margin = Math.max(13, W * 0.028),
    top =
      Math.max(
        $(".identity").getBoundingClientRect().bottom,
        $(".atmos").getBoundingClientRect().bottom,
      ) + 17,
    bottom = H - 72,
    cardH = cards[0].card.offsetHeight,
    step = (bottom - top - cardH) / 3;
  cards.forEach(({ card, path, dot }, i) => {
    const left = i < 4,
      row = i % 4,
      cw = card.offsetWidth,
      x = left ? margin : W - margin - cw,
      y = top + row * step;
    card.style.transform = "translate(" + x + "px," + y + "px)";
    let p = specs[i][4].clone();
    p.y += specs[i][3].group.position.y;
    p.project(camera);
    const tx = ((p.x + 1) * W) / 2,
      ty = ((1 - p.y) * H) / 2,
      bx = left ? x + cw : x,
      by = y + cardH / 2,
      elbow = left ? bx + 18 : bx - 18;
    path.setAttribute("d", `M${bx} ${by} H${elbow} L${tx} ${ty}`);
    dot.setAttribute("cx", String(tx));
    dot.setAttribute("cy", String(ty));
  });
}
const names = {
  hero: ["SOUTH ELEVATION", "南向立面"],
  detail: ["STUPA HALL SECTION", "灵塔殿剖面"],
  explode: ["ASSEMBLY SECTION", "宫堡工程拆解"],
};
function choose(v: View, instant = false) {
  state.view = v;
  state.goal = v === "explode" ? 1 : 0;
  document.body.dataset.view = v;
  free = poseLock = false;
  zoom = 1;
  transition = !instant;
  for (const b of document.querySelectorAll<HTMLButtonElement>(
    "button[data-view]",
  ))
    b.setAttribute("aria-pressed", String(b.dataset.view === v));
  $("#orientation-name").textContent = names[v][0];
  $("#orientation-sub").textContent = names[v][1];
  if (instant) {
    const p = profiles[v];
    target.copy(p.look);
    yaw = p.yaw;
    pitch = p.pitch;
    span = p.span;
    state.progress = state.goal;
  }
}
function positionCamera() {
  const aspect = W / H,
    fit = span * Math.max(1, 1.68 / aspect) * zoom;
  camera.left = (-fit * aspect) / 2;
  camera.right = -camera.left;
  camera.top = fit / 2;
  camera.bottom = -fit / 2;
  camera.updateProjectionMatrix();
  $("#scale-rule").style.width = (H / fit) * 2.5 + "px";
  if (!poseLock) {
    camera.position
      .copy(target)
      .add(
        V(
          Math.sin(yaw) * Math.cos(pitch),
          Math.sin(pitch),
          Math.cos(yaw) * Math.cos(pitch),
        ).multiplyScalar(53),
      );
    camera.lookAt(target);
  }
  camera.updateMatrixWorld();
  document
    .querySelector("#needle")!
    .setAttribute("transform", "rotate(" + (-yaw * 180) / Math.PI + " 21 22)");
}
let prevShift = -1,
  previousSun = 999;
function frame(dt: number) {
  state.time += dt;
  if (state.sweepAge >= 0) {
    state.sweepAge += dt;
    if (state.sweepAge >= 14) state.sweepAge = -1;
  }
  const sweep =
    state.sweepAge < 0 ? 0 : Math.sin((Math.PI * state.sweepAge) / 14);
  const k = 1 - Math.exp(-dt * 4.6);
  state.progress += (state.goal - state.progress) * k;
  if (Math.abs(state.progress - state.goal) < 0.0003)
    state.progress = state.goal;
  const p = profiles[state.view];
  if (transition && !free) {
    target.lerp(p.look, k);
    yaw = T.MathUtils.lerp(yaw, p.yaw, k);
    pitch = T.MathUtils.lerp(pitch, p.pitch, k);
    span = T.MathUtils.lerp(span, p.span, k);
    if (Math.abs(span - p.span) < 0.002 && target.distanceTo(p.look) < 0.002)
      transition = false;
  }
  if (state.autoOrbit && !poseLock) yaw += dt * 0.064;
  terraces.group.position.y = state.progress * 4.8;
  core.group.position.y = state.progress * 9.25;
  crown.group.position.y = state.progress * 14.55;
  axes.visible = state.progress > 0.04;
  lineMat.opacity = state.progress * 0.62;
  const motion = state.sweepAge < 0 ? 0 : state.sweepAge / 14;
  passageLight.position.set(-14 + motion * 28, 11, 5);
  passageLight.intensity = 115 * sweep;
  sun.position.set(
    -25 + (state.sweepAge < 0 ? 0 : (1 - Math.cos(motion * TAUS)) * 0.5 * 32),
    18 - sweep * 4,
    11 + sweep * 5,
  );
  if (
    Math.abs(prevShift - state.progress) > 0.007 ||
    (state.progress !== prevShift &&
      (state.progress === 0 || state.progress === 1)) ||
    Math.abs(sun.position.x - previousSun) > 0.18
  ) {
    renderer.shadowMap.needsUpdate = true;
    prevShift = state.progress;
    previousSun = sun.position.x;
  }
  backdrop.uniforms.cad.value = state.progress;
  backdrop.uniforms.uTime.value = state.time;
  backdrop.uniforms.sweep.value = sweep;
  activity(state.time, state.weather, sweep);
  positionCamera();
  labelLayout();
  const sb = $("#sweep");
  sb.classList.toggle("active", state.sweepAge >= 0);
  sb.setAttribute("aria-pressed", String(state.sweepAge >= 0));
  sb.style.setProperty("--progress", motion * 100 + "%");
  renderer.info.reset();
  renderer.clear();
  renderer.render(backdrop.scene, backdrop.camera);
  renderer.clearDepth();
  renderer.render(scene, camera);
}
const TAUS = Math.PI * 2;
function resize() {
  W = field.clientWidth;
  H = field.clientHeight;
  renderer.setSize(W, H, false);
  backdrop.uniforms.aspect.value = W / H;
  frame(0);
}
renderer.info.autoReset = false;
function metrics() {
  const visible = cards
      .filter((c) => !labels.hidden)
      .map((c) => c.card.getBoundingClientRect()),
    hud = Array.from(document.querySelectorAll(".hud,.mast,footer")).map((el) =>
      el.getBoundingClientRect(),
    );
  const hit = (a: DOMRect, b: DOMRect) =>
    a.left < b.right &&
    a.right > b.left &&
    a.top < b.bottom &&
    a.bottom > b.top;
  return {
    fps: Number(fps.toFixed(1)),
    triangles: renderer.info.render.triangles,
    drawCalls: renderer.info.render.calls,
    weather: state.weather,
    view: state.view,
    exploded: state.progress > 0.999,
    explodeProgress: state.progress,
    calloutCount: visible.length,
    calloutOverlaps: visible.reduce(
      (s, a, i) => s + visible.slice(i + 1).filter((b) => hit(a, b)).length,
      0,
    ),
    calloutHudOverlaps: visible.reduce(
      (s, a) => s + hud.filter((b) => hit(a, b)).length,
      0,
    ),
    calloutOutOfBounds: visible.filter(
      (a) => a.left < 0 || a.top < 0 || a.right > W + 0.5 || a.bottom > H + 0.5,
    ).length,
    windows: windowCount,
    assemblyCount: assemblyCount + landscapeAssemblies,
    audio: sound.stats,
  };
}
Object.assign(window, {
  __setDioramaState(o: Options = {}) {
    clocked = true;
    if (W !== field.clientWidth || H !== field.clientHeight) resize();
    if (o.weather) configure(o.weather);
    if (o.view) choose(o.view, true);
    if (o.exploded !== undefined || o.explodeProgress !== undefined) {
      const value = cl(o.explodeProgress ?? (o.exploded ? 1 : 0), 0, 1);
      if (!o.view && value > 0 && state.view !== "explode")
        choose("explode", true);
      state.goal = state.progress = value;
    }
    if (o.time !== undefined) state.time = o.time;
    if (o.autoOrbit !== undefined) state.autoOrbit = o.autoOrbit;
    if (o.alpenglow !== undefined)
      state.sweepAge = o.alpenglow
        ? o.time !== undefined
          ? o.time % 14
          : 0
        : -1;
    frame(0);
    return metrics();
  },
  __advanceSimulation(dt: number) {
    clocked = true;
    frame(Math.max(0, Number.isFinite(dt) ? dt : 0));
    return metrics();
  },
  __setCameraPose(
    pos: [number, number, number],
    look: [number, number, number],
  ) {
    clocked = poseLock = free = true;
    transition = false;
    camera.position.fromArray(pos);
    target.fromArray(look);
    camera.lookAt(target);
    frame(0);
  },
  __getDioramaMetrics: metrics,
});
function live() {
  clocked = false;
  epoch = performance.now();
}
function selectWeather(w: Weather) {
  live();
  configure(w);
  frame(0);
}
function passage() {
  live();
  state.sweepAge = state.sweepAge >= 0 ? -1 : 0;
  if (state.sweepAge >= 0) {
    configure("sunrise");
    choose("hero");
  }
  frame(0);
}
async function toggleSound() {
  live();
  const on = await sound.toggle();
  $("#sound").setAttribute("aria-pressed", String(on));
}
for (const b of document.querySelectorAll<HTMLButtonElement>(
  "button[data-weather]",
))
  b.onclick = () => selectWeather(b.dataset.weather as Weather);
for (const b of document.querySelectorAll<HTMLButtonElement>(
  "button[data-view]",
))
  b.onclick = () => {
    live();
    choose(b.dataset.view as View);
  };
$("#sound").onclick = toggleSound;
$("#sweep").onclick = passage;
window.addEventListener("keydown", (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (["1", "2", "4"].includes(key)) {
    live();
    choose(key === "1" ? "hero" : key === "2" ? "detail" : "explode");
  } else if (key === "3") {
    const list: Weather[] = ["sunrise", "night", "snow"];
    selectWeather(list[(list.indexOf(state.weather) + 1) % 3]);
  } else if (key === "m") void toggleSound();
  else if (key === " ") {
    e.preventDefault();
    passage();
  }
});
let pointer: { id: number; x: number; y: number } | null = null;
canvas.onpointerdown = (e) => {
  live();
  canvas.setPointerCapture(e.pointerId);
  pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
};
canvas.onpointermove = (e) => {
  if (pointer?.id !== e.pointerId) return;
  const dx = e.clientX - pointer.x,
    dy = e.clientY - pointer.y;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  free = true;
  poseLock = transition = false;
  yaw -= dx * 0.006;
  pitch = cl(pitch + dy * 0.004, 0.055, 1.15);
  frame(0);
};
canvas.onpointerup = canvas.onpointercancel = () => {
  pointer = null;
};
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    live();
    zoom = cl(zoom * Math.exp(e.deltaY * 0.0015), 0.49, 1.7);
    frame(0);
  },
  { passive: false },
);
canvas.ondblclick = () => {
  live();
  choose(state.view);
};
configure("sunrise");
choose("hero", true);
resize();
window.addEventListener("resize", resize);
function loop(now: number) {
  const elapsed = Math.max(0, (now - epoch) / 1000);
  epoch = now;
  if (!clocked) {
    fcount++;
    ft += elapsed;
    if (ft > 0.95) {
      fps = fcount / ft;
      ft = 0;
      fcount = 0;
    }
  }
  if (!clocked) frame(Math.min(elapsed, 0.15));
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
