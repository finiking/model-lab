import "./style.css";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { environment, gild, pulseY, clock, scan, random } from "./materials";
import { buildSite } from "./site";
import { parts, birdPivots, wings } from "./tree";
import { Point, TAU } from "./form";
import { GalleryAudio } from "./audio";
import { initGraphics, $, $$, setupPanels, Focus } from "./ui";

type Era = "museum" | "gilded" | "excavation";
type View = "hero" | "detail" | "explode";
type Options = {
  view?: View;
  weather?: Era;
  exploded?: boolean;
  explodeProgress?: number;
  awaken?: boolean;
  time?: number;
  autoOrbit?: boolean;
};
initGraphics();
const stage = $<HTMLCanvasElement>("#stage"),
  host = $("#gallery");
const renderer = new T.WebGLRenderer({
  canvas: stage,
  antialias: true,
  alpha: true,
  powerPreference: "high-performance",
});
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.setClearColor(0, 0);
const scene = new T.Scene();
scene.environment = environment(renderer);
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 110);
const controls = new OrbitControls(camera, stage);
controls.enableDamping = false;
controls.enablePan = false;
controls.minPolarAngle = 0.31;
controls.maxPolarAngle = Math.PI * 0.485;
controls.minZoom = 0.55;
controls.maxZoom = 3.5;
controls.rotateSpeed = 0.58;
controls.zoomSpeed = 0.82;
controls.autoRotateSpeed = 0.35;
const objects = buildSite(scene);
// Frame the true silhouette of each assembly, including the rear-tier birds.
function elevationFrame(progress: number, direction: Point) {
  for (const part of parts)
    part.obj.position.copy(part.rest).addScaledVector(part.offset, progress);
  scene.updateMatrixWorld(true);
  const dir = new T.Vector3(...direction).normalize(),
    right = new T.Vector3()
      .crossVectors(new T.Vector3(0, 1, 0), dir)
      .normalize(),
    up = new T.Vector3().crossVectors(dir, right);
  let bottom = Infinity,
    top = -Infinity;
  const loc = new T.Vector3(),
    row = new T.Vector4();
  for (const root of [objects.pit, objects.gallery])
    root.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      const mat = obj.matrixWorld.elements,
        pos = obj.geometry.attributes.position;
      row.set(
        up.x * mat[0] + up.y * mat[1] + up.z * mat[2],
        up.x * mat[4] + up.y * mat[5] + up.z * mat[6],
        up.x * mat[8] + up.y * mat[9] + up.z * mat[10],
        up.dot(loc.set(mat[12], mat[13], mat[14])),
      );
      for (let i = 0; i < pos.count; i++) {
        const y =
          pos.getX(i) * row.x +
          pos.getY(i) * row.y +
          pos.getZ(i) * row.z +
          row.w;
        bottom = Math.min(y, bottom);
        top = Math.max(y, top);
      }
    });
  return {
    height: (top - bottom) / 0.936,
    targetY: ((bottom + top) * 0.5) / up.y,
  };
}
const museumDirection: Point = [5.5, 7.9, 18.9],
  assemblyDirection: Point = [5.4, 6.5, 20];
const heroFrame = elevationFrame(0, museumDirection),
  assembledFrame = elevationFrame(1, assemblyDirection);
for (const part of parts) part.obj.position.copy(part.rest);
scene.updateMatrixWorld(true);
const treeBox = new T.Box3().setFromObject(objects.tree, true);
const mmPerUnit = 198 / (treeBox.max.y - treeBox.min.y);
scene.userData.metresPerUnit = mmPerUnit / 1000;
objects.tree.userData = {
  originalHeightMetres: 3.96,
  modelHeightMillimetres: 198,
  scaleDenominator: 20,
};
stage.dataset.modelHeightMm = "198";
const scaleTicks = $(".scale div");
const sky = new T.HemisphereLight(0xf4e5c6, 0x696859, 1.07);
scene.add(sky);
const key = new T.DirectionalLight(0xffdeb0, 3.05);
key.position.set(-3.2, 11, 6);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, {
  left: -7,
  right: 7,
  top: 7,
  bottom: -7,
  near: 0.5,
  far: 26,
});
key.shadow.normalBias = 0.012;
key.shadow.bias = -0.0002;
scene.add(key);
const rim = new T.DirectionalLight(0x92d5c3, 1.7);
rim.position.set(4.5, 6, -4.8);
scene.add(rim);
const front = new T.DirectionalLight(0xfcebd2, 0.53);
front.position.set(2, 3, 6);
scene.add(front);
const pitLamp = new T.PointLight(0xffcf8e, 9, 8, 2);
pitLamp.position.set(0.2, 2.3, 3);
scene.add(pitLamp);
const lampRight = new T.PointLight(0xffcb83, 2.1, 3.6, 2);
lampRight.position.set(3.95, 1.48, 1.18);
scene.add(lampRight);
const lampLeft = lampRight.clone();
lampLeft.position.x = -4;
scene.add(lampLeft);
const digLights = [-1, 1].map((side) => {
  const l = new T.SpotLight(0xffecd7, 0, 18, 0.52, 0.58, 2);
  l.position.set(side * 4.6, 5.5, 3.1);
  l.target.position.set(side * 1.5, 0.62, 1.0);
  scene.add(l, l.target);
  return l;
});
const floor = new T.Mesh(
  new T.PlaneGeometry(100, 100),
  new T.ShadowMaterial({ color: 0x010501, opacity: 0.15, depthWrite: false }),
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.57;
floor.receiveShadow = true;
scene.add(floor);
function contact() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ct = c.getContext("2d")!,
    gradient = ct.createRadialGradient(128, 128, 23, 128, 128, 128);
  gradient.addColorStop(0, "rgba(0,4,0,.84)");
  gradient.addColorStop(0.68, "rgba(0,4,0,.57)");
  gradient.addColorStop(1, "rgba(0,4,0,0)");
  ct.fillStyle = gradient;
  ct.fillRect(0, 0, 256, 256);
  const m = new T.Mesh(
    new T.PlaneGeometry(15.7, 8.4),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = -0.563;
  scene.add(m);
}
contact();
const motes = 180,
  pos = new Float32Array(motes * 3),
  starts = Array.from({ length: motes }, () => [
    random(),
    random(),
    random(),
    random(),
  ]);
const dustGeom = new T.BufferGeometry();
dustGeom.setAttribute("position", new T.BufferAttribute(pos, 3));
const dustMat = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { brightness: { value: 0.44 }, size: { value: 1.7 } },
  vertexShader:
    "uniform float size; varying float shade; void main(){shade=fract(position.x*7.2+.7);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_PointSize=size*(.55+shade);}",
  fragmentShader:
    "uniform float brightness;varying float shade;void main(){float a=1.0-smoothstep(.09,.50,length(gl_PointCoord-.5));gl_FragColor=vec4(.86,.74,.46,a*brightness*(.45+.55*shade));}",
});
const dust = new T.Points(dustGeom, dustMat);
dust.frustumCulled = false;
scene.add(dust);
const solarGeo = new T.BufferGeometry(),
  sparks = new Float32Array(9 * 13 * 3);
solarGeo.setAttribute("position", new T.BufferAttribute(sparks, 3));
const solar = new T.Points(solarGeo, dustMat.clone());
solar.frustumCulled = false;
solar.material.uniforms.size.value = 3.6;
scene.add(solar);
const axes = new T.Group();
scene.add(axes);
const axMat = new T.LineDashedMaterial({
  color: "#c6a56b",
  transparent: true,
  opacity: 0.68,
  dashSize: 0.069,
  gapSize: 0.047,
});
const axNodes = parts
  .filter((p) => p.obj !== objects.gallery)
  .map((p) => {
    const g = new T.BufferGeometry().setFromPoints([
        new T.Vector3(),
        new T.Vector3(),
      ]),
      line = new T.Line(g, axMat);
    line.frustumCulled = false;
    axes.add(line);
    return { p, line };
  });
const audioEngine = new GalleryAudio();
let view: View = "hero",
  weather: Era = "museum",
  focus: Focus = "birds",
  explosion = 0,
  wantExplode = 0,
  time = 0,
  manual = false,
  autoOrbit = false,
  awakenAt = -999,
  visualGild = 0,
  visualDig = 0,
  interpolating = false,
  fps = 0;
let pinnedPose = false;
let frameSize = 8.55,
  centerX = 0.56,
  centerY = 0.5;
let w = 1,
  h = 1;
const goalPos = new T.Vector3(),
  goalTarget = new T.Vector3(),
  targetPoint = new T.Vector3();
let goalSize = 8.55;
const eras: Era[] = ["museum", "gilded", "excavation"];
function cameraGoals(snap = false) {
  pinnedPose = false;
  const narrow = w < 600,
    med = w < 830;
  centerX = narrow ? 0.5 : med ? 0.53 : 0.56;
  centerY = narrow ? 0.59 : 0.5;
  let point: Point = [0, heroFrame.targetY, 0],
    direction: Point = museumDirection;
  goalSize = Math.max(heroFrame.height, (11.72 * h) / w);
  if (narrow) goalSize = Math.max(10.2, (10.95 * h) / w);
  if (view === "explode") {
    centerX = 0.5;
    centerY = 0.5;
    point = [0, assembledFrame.targetY, 0];
    direction = assemblyDirection;
    goalSize = Math.max(
      assembledFrame.height,
      ((w < 650 ? 18.2 : 13.8) * h) / w,
    );
  }
  if (view === "detail") {
    centerX = narrow ? 0.5 : 0.55;
    centerY = narrow ? 0.56 : 0.5;
    if (focus === "birds") {
      point = [0.83, 6.33, -0.6];
      direction = [4.0, 4.2, 17];
      goalSize = Math.max(3.67, (5.68 * h) / w);
    }
    if (focus === "pit") {
      point = [0, 0.42, 0.6];
      direction = [4.5, 10.4, 15.8];
      goalSize = Math.max(5.47, (12.0 * h) / w);
    }
    if (focus === "dragon") {
      point = [0.53, 3.14, 0.13];
      direction = [8, 3.3, 16];
      goalSize = Math.max(3.28, (4.7 * h) / w);
    }
    if (focus === "gold" || focus === "bronze") {
      point = [focus === "gold" ? -3.55 : 3.62, 2.48, -0.61];
      direction = focus === "gold" ? [2.3, 1.8, 14] : [5.2, 2.4, 14];
      goalSize = Math.max(2.68, (3.85 * h) / w);
    }
  }
  if (document.body.classList.contains("gallery-focus")) centerX = 0.5;
  goalTarget.set(...point);
  goalPos.set(...direction).add(goalTarget);
  if (snap) {
    frameSize = goalSize;
    controls.target.copy(goalTarget);
    camera.position.copy(goalPos);
    interpolating = false;
    controls.update();
    projection();
  } else interpolating = true;
}
function projection() {
  const vw = (frameSize * w) / h;
  camera.left = -vw * centerX;
  camera.right = vw * (1 - centerX);
  camera.top = frameSize * centerY;
  camera.bottom = -frameSize * (1 - centerY);
  camera.updateProjectionMatrix();
}
function resize() {
  w = host.clientWidth;
  h = host.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(w, h, false);
  cameraGoals(true);
  projection();
  draw(0);
}
const workLabels = [
  ["01", "太阳神鸟", "Bird & perch", "bird"],
  ["02", "三层九枝", "Branch collar", "branch"],
  ["03", "黄金面具", "Hammered gold foil", "gold"],
  ["04", "三足圆座", "Three-legged foot", "base"],
  ["05", "分段树干", "Trunk socket", "trunk"],
  ["06", "缘树神龙", "Cast dragon", "dragon"],
  ["07", "青铜纵目面具", "Cylindrical eyes", "bronze"],
  ["08", "二号祭祀坑", "K2 deposit · −4 m", "pit"],
];
$("#callouts").innerHTML = workLabels
  .map(
    ([id, cn, en]) =>
      '<div class="callout"><small>JOINT STUDY / ' +
      id +
      "</small><strong>" +
      cn +
      "</strong><span>" +
      en +
      "</span></div>",
  )
  .join("");
const cards = $$(".callout"),
  leaders = document.querySelector<SVGSVGElement>("#leaders")!;
leaders.innerHTML = workLabels
  .map(
    () =>
      '<g fill="none" stroke="#bba470" stroke-width=".8"><path/><circle r="2" fill="#c8b17e"/></g>',
  )
  .join("");
const markerData = [
  {
    node: birdPivots[6],
    off: [0.64, 0.64, 0.02],
    id: "01",
    title: "Inspect sun-birds",
    f: "birds",
  },
  {
    node: objects.left,
    off: [-1.25, 0.31, 0.02],
    id: "02",
    title: "Inspect gold mask",
    f: "gold",
  },
  {
    node: objects.right,
    off: [1.21, 0.34, 0.15],
    id: "03",
    title: "Inspect protruding-eye mask",
    f: "bronze",
  },
];
const markers = markerData.map((d) => {
  const b = document.createElement("button");
  b.className = "marker";
  b.innerHTML = "<span>" + d.id + "</span>";
  b.title = d.title;
  b.setAttribute("aria-label", d.title);
  b.onclick = () => inspect(d.f as Focus);
  $("#markers").append(b);
  return b;
});
const temp = new T.Vector3();
function project(node: T.Object3D, offset: number[]) {
  temp.set(offset[0], offset[1], offset[2]);
  node.localToWorld(temp);
  temp.project(camera);
  return [((temp.x + 1) * w) / 2, ((1 - temp.y) * h) / 2];
}
const callTargets: [T.Object3D, Point][] = [
  [birdPivots[7], [0, 0.36, 0]],
  [birdPivots[4].parent!, [0.35, 0.23, 0]],
  [objects.left, [0, 0.03, 0.22]],
  [objects.tree, [0, 0.28, 0]],
  [objects.tierNodes[2], [0, 0.85, 0]],
  [objects.dragon, [0.58, 1.38, 0.29]],
  [objects.right, [0, 0.14, 0.6]],
  [objects.pit, [1.47, 0.68, 1.42]],
];
function annotations() {
  const exp = view === "explode";
  $("#callouts").hidden = !exp;
  leaders.style.display = exp ? "block" : "none";
  if (exp) {
    const margin = w < 580 ? 8 : w * 0.042,
      pad = Math.max(10, h * 0.062),
      row = (h - pad * 2) / 4;
    for (let i = 0; i < 8; i++) {
      const el = cards[i],
        left = i < 4,
        ew = el.offsetWidth,
        eh = el.offsetHeight,
        x = left ? margin : w - margin - ew,
        y = pad + row * (0.5 + (i % 4)) - eh / 2;
      el.style.transform = "translate(" + x + "px," + y + "px)";
      const [tx, ty] = project(...callTargets[i]),
        sx = left ? x + ew : x,
        sy = y + eh / 2,
        mx = sx + (left ? 1 : -1) * Math.min(42, w * 0.033);
      const pair = leaders.children[i];
      pair.children[0].setAttribute(
        "d",
        "M" + sx + " " + sy + "H" + mx + "L" + tx + " " + ty,
      );
      pair.children[1].setAttribute("cx", "" + tx);
      pair.children[1].setAttribute("cy", "" + ty);
    }
  }
  markerData.forEach((d, i) => {
    const b = markers[i];
    b.hidden = view !== "hero" || w < 581;
    if (!b.hidden) {
      const [x, y] = project(d.node, d.off);
      b.style.transform = "translate(" + x + "px," + (y - 15) + "px)";
    }
  });
}
const originalIntro = [
  $("h1").innerHTML,
  $(".ch-title").textContent!,
  $(".intro-copy").textContent!,
  $(".specs").innerHTML,
];
const records: Record<Focus, [string, string, string, string[][]]> = {
  birds: [
    "Bronze<br><em>Sun-birds</em>",
    "九只太阳神鸟 · 青铜果托",
    "Each bird perches on an upturned fruit. Swept crests, layered flight feathers and long tail plumes complete the casting.",
    [
      ["09", "BIRDS"],
      ["03", "TIERS"],
      ["K2", "PIT"],
    ],
  ],
  gold: [
    "Gold<br><em>Mask</em>",
    "古蜀重器 · 黄金面具",
    "A hammered gold face with pierced eyes, sharply raised brows and a folded nose bridge.",
    [
      ["Au", "METAL"],
      ["02", "OBJECT"],
      ["1:20", "SCALE"],
    ],
  ],
  bronze: [
    "Protruding<br><em>Eye Mask</em>",
    "青铜纵目面具 · 夔龙额饰",
    "Cylindrical eyes project from the face beneath sweeping brows. Pierced, wing-like ears extend its silhouette.",
    [
      ["Cu", "ALLOY"],
      ["03", "OBJECT"],
      ["1:20", "SCALE"],
    ],
  ],
  dragon: [
    "Descending<br><em>Dragon</em>",
    "缘树神龙 · 青铜铸接",
    "A horned dragon descends beside the ribbed trunk. Claws, dorsal fins and the sinuous body trace its separate casting.",
    [
      ["01", "DRAGON"],
      ["04", "OBJECT"],
      ["K2", "PIT"],
    ],
  ],
  pit: [
    "Sacrificial<br><em>Pit No. 2</em>",
    "二号祭祀坑 · 考古探方剖面",
    "Ivory tusks lie among bronze vessels and worked jade. Survey strings register their positions above the exposed layers of soil.",
    [
      ["K2", "PIT"],
      ["−4 m", "DATUM"],
      ["1986", "YEAR"],
    ],
  ],
};
function describe() {
  const d = records[focus],
    v = view === "detail";
  $("h1").innerHTML = v ? d[0] : originalIntro[0];
  $(".ch-title").textContent = v ? d[1] : originalIntro[1];
  $(".intro-copy").textContent = v ? d[2] : originalIntro[2];
  $(".specs").innerHTML = v
    ? d[3]
        .map(
          ([n, l]) =>
            "<div><strong>" + n + "</strong><small>" + l + "</small></div>",
        )
        .join("")
    : originalIntro[3];
}
function applyLayout() {
  describe();
  document.body.dataset.weather = weather;
  document.body.dataset.view = view;
  document.body.classList.toggle("exploded", view === "explode");
  $$("[data-era]").forEach((b) => {
    const sel = b.dataset.era === weather;
    b.classList.toggle("selected", sel);
    b.setAttribute("aria-pressed", "" + sel);
  });
  $$("button[data-view]").forEach((b) => {
    const sel = b.dataset.view === view;
    b.classList.toggle("active", sel);
    b.setAttribute("aria-pressed", "" + sel);
  });
  $("#surface").textContent =
    weather === "gilded" ? "Freshly cast bronze" : "Verdigris patina";
  $("#foci").hidden = view !== "detail";
  $$("[data-focus]").forEach((b) =>
    b.classList.toggle("selected", b.dataset.focus === focus),
  );
  $("#survey").style.opacity = view === "hero" ? ".36" : ".10";
}
const closePanel = setupPanels((f) => inspect(f));
function setView(v: View, snap = false) {
  view = v;
  wantExplode = v === "explode" ? 1 : 0;
  camera.zoom = 1;
  cameraGoals(snap);
  closePanel();
  applyLayout();
}
function inspect(f: Focus) {
  manual = false;
  focus = f;
  setView("detail");
}
function setEra(e: Era, snap = false) {
  weather = e;
  if (snap) {
    visualGild = e === "gilded" ? 1 : 0;
    visualDig = e === "excavation" ? 1 : 0;
  }
  applyLayout();
}
function awaken() {
  awakenAt = time;
  audioEngine.awaken();
}
async function sound() {
  const active = await audioEngine.toggle();
  $("#sound span").textContent = active ? "Sound on" : "Sound off";
  $("#sound").setAttribute("aria-pressed", "" + active);
}
$("#sound").onclick = () => void sound();
function galleryFocus(active: boolean) {
  document.body.classList.toggle("gallery-focus", active);
  $("#fullscreen").setAttribute("aria-pressed", String(active));
  $("#fullscreen").setAttribute(
    "aria-label",
    active ? "Exit gallery focus" : "Enter gallery focus",
  );
  closePanel();
  cameraGoals(true);
  draw(0);
}
$("#fullscreen").onclick = () =>
  galleryFocus(!document.body.classList.contains("gallery-focus"));
$("#awaken").onclick = () => {
  manual = false;
  awaken();
};
$$("[data-era]").forEach(
  (b) =>
    (b.onclick = () => {
      manual = false;
      setEra(b.dataset.era as Era);
    }),
);
$$("button[data-view]").forEach(
  (b) =>
    (b.onclick = () => {
      manual = false;
      focus = "birds";
      setView(b.dataset.view as View);
    }),
);
$$("[data-focus]").forEach(
  (b) => (b.onclick = () => inspect(b.dataset.focus as Focus)),
);
$("#inspect-pit").onclick = () => inspect("pit");
$("#home").onclick = (e) => {
  e.preventDefault();
  manual = false;
  setView("hero");
};
document.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  if (!["1", "2", "3", "4", " ", "m", "M", "Escape"].includes(e.key)) return;
  manual = false;
  if (e.key === "1") setView("hero");
  if (e.key === "2") {
    focus = "birds";
    setView("detail");
  }
  if (e.key === "4") setView(view === "explode" ? "hero" : "explode");
  if (e.key === "3") setEra(eras[(eras.indexOf(weather) + 1) % 3]);
  if (e.code === "Space") {
    e.preventDefault();
    awaken();
  }
  if (e.key.toLowerCase() === "m") void sound();
  if (e.key === "Escape") {
    closePanel();
    if (document.body.classList.contains("gallery-focus")) galleryFocus(false);
  }
});
controls.addEventListener("start", () => {
  manual = false;
  pinnedPose = false;
  interpolating = false;
  autoOrbit = false;
});
function draw(dt: number) {
  const oldExplode = explosion,
    ease = 1 - Math.exp(-dt * 4.9);
  time += dt;
  explosion = T.MathUtils.lerp(explosion, wantExplode, ease);
  if (Math.abs(wantExplode - explosion) < 0.0001) explosion = wantExplode;
  visualGild += (Number(weather === "gilded") - visualGild) * ease;
  visualDig += (Number(weather === "excavation") - visualDig) * ease;
  if (interpolating) {
    controls.target.lerp(goalTarget, ease);
    camera.position.lerp(goalPos, ease);
    frameSize += (goalSize - frameSize) * ease;
    if (
      Math.abs(goalSize - frameSize) < 0.0001 &&
      camera.position.distanceToSquared(goalPos) < 0.000001
    )
      interpolating = false;
    projection();
  }
  controls.autoRotate = autoOrbit;
  if (!pinnedPose) controls.update(dt);
  camera.updateMatrixWorld();
  for (const p of parts)
    p.obj.position.copy(p.rest).addScaledVector(p.offset, explosion);
  const age = time - awakenAt,
    active = age >= 0 && age < 5.0,
    flare = active ? Math.sin((Math.PI * age) / 5) ** 2 : 0;
  if (oldExplode !== explosion || active || (age < 5.2 && age >= 0))
    renderer.shadowMap.needsUpdate = true;
  for (const { obj, sign } of wings)
    obj.rotation.x = -sign * (0.16 + flare * 0.76);
  pulseY.value = active ? 1.4 + age * 1.72 : -80;
  gild.value = visualGild;
  clock.value = time;
  scan.value = visualDig;
  pitLamp.intensity = 7.0 + visualDig * 17 + flare * 12;
  key.color.setRGB(1, 0.82 - visualGild * 0.06, 0.62 - visualGild * 0.17);
  key.intensity = 3.05 + 0.48 * visualGild - 1.68 * visualDig;
  front.intensity = 0.57 + visualDig * 0.53;
  rim.intensity = 1.7 + visualDig * 0.62;
  sky.intensity = 1.07 + visualGild * 0.1 - visualDig * 0.22;
  for (const light of digLights) light.intensity = visualDig * 69;
  scaleTicks.style.width =
    (((25 * h) / frameSize) * camera.zoom) / mmPerUnit + "px";
  dustMat.uniforms.brightness.value = 0.3 + visualGild * 0.54;
  dustMat.uniforms.size.value = 1.5 + visualGild * 0.74;
  for (let i = 0; i < motes; i++) {
    const [a, b, c, d] = starts[i];
    pos[i * 3] = (a - 0.5) * 18 + 0.17 * Math.sin(time * 0.18 + d * 42);
    pos[i * 3 + 1] = ((b * 12 + time * (0.026 + 0.065 * d)) % 12) - 0.17;
    pos[i * 3 + 2] = (c - 0.5) * 9 - 1;
  }
  dustGeom.attributes.position.needsUpdate = true;
  solar.visible = active;
  scene.updateMatrixWorld(true);
  if (active) {
    for (let i = 0; i < 9; i++) {
      birdPivots[i].getWorldPosition(targetPoint);
      for (let j = 0; j < 13; j++) {
        const s = i * 13 + j,
          k = (age * 0.48 + starts[s][2]) % 1,
          a = j * 2.41 + i,
          rad = k * 0.49;
        sparks[s * 3] = targetPoint.x + Math.cos(a) * rad;
        sparks[s * 3 + 1] = targetPoint.y + 0.18 + k * 0.91;
        sparks[s * 3 + 2] = targetPoint.z + Math.sin(a) * rad;
      }
    }
    solarGeo.attributes.position.needsUpdate = true;
    solar.material.uniforms.brightness.value = flare;
  }
  $("#awaken span").textContent = active
    ? "Sun-birds awakening"
    : "Awaken sun-birds";
  $("#awaken").setAttribute("aria-pressed", "" + active);
  axes.visible = explosion > 0.01;
  if (axes.visible) {
    for (const { p, line } of axNodes) {
      const attr = line.geometry.attributes.position;
      temp.copy(p.rest);
      p.obj.parent!.localToWorld(temp);
      attr.setXYZ(0, temp.x, temp.y, temp.z);
      p.obj.getWorldPosition(temp);
      attr.setXYZ(1, temp.x, temp.y, temp.z);
      attr.needsUpdate = true;
      line.computeLineDistances();
    }
  }
  annotations();
  renderer.render(scene, camera);
}
function metrics() {
  const bounds = host.getBoundingClientRect(),
    rects =
      view === "explode" ? cards.map((el) => el.getBoundingClientRect()) : [];
  let overlaps = 0;
  rects.forEach((r, i) => {
    for (const s of rects.slice(i + 1))
      if (
        r.left < s.right &&
        r.right > s.left &&
        r.top < s.bottom &&
        r.bottom > s.top
      )
        overlaps++;
  });
  return {
    fps: Math.round(fps),
    triangles: renderer.info.render.triangles,
    drawCalls: renderer.info.render.calls,
    weather,
    view,
    exploded: wantExplode > 0,
    explodeProgress: explosion,
    calloutCount: rects.length,
    calloutOverlaps: overlaps,
    calloutOutOfBounds: rects.filter(
      (r) =>
        r.left < bounds.left ||
        r.right > bounds.right + 0.1 ||
        r.top < bounds.top ||
        r.bottom > bounds.bottom + 0.1,
    ).length,
  };
}
Object.assign(window, {
  __setDioramaState(o: Options) {
    manual = true;
    if (w !== host.clientWidth || h !== host.clientHeight) resize();
    if (o.weather && eras.includes(o.weather)) setEra(o.weather, true);
    if (o.view) {
      if (o.view === "detail") focus = "birds";
      setView(o.view, true);
    }
    if (o.exploded !== undefined) {
      if (o.exploded && view !== "explode") setView("explode", true);
      else if (!o.exploded && view === "explode") setView("hero", true);
      wantExplode = Number(o.exploded);
    }
    if (o.explodeProgress !== undefined && Number.isFinite(o.explodeProgress)) {
      const v = T.MathUtils.clamp(o.explodeProgress, 0, 1);
      if (v > 0 && view !== "explode") setView("explode", true);
      wantExplode = v;
    }
    explosion = wantExplode;
    renderer.shadowMap.needsUpdate = true;
    if (o.time !== undefined && Number.isFinite(o.time)) time = o.time;
    if (o.awaken !== undefined) {
      if (o.awaken) awaken();
      else awakenAt = -999;
    }
    if (o.autoOrbit !== undefined) {
      autoOrbit = o.autoOrbit;
      if (autoOrbit) pinnedPose = false;
    }
    draw(0);
  },
  __advanceSimulation(dt: number) {
    manual = true;
    draw(Number.isFinite(dt) ? Math.max(0, dt) : 0);
  },
  __setCameraPose(pos: Point, target: Point) {
    manual = true;
    if (w !== host.clientWidth || h !== host.clientHeight) resize();
    interpolating = false;
    pinnedPose = true;
    autoOrbit = false;
    camera.position.set(...pos);
    controls.target.set(...target);
    camera.lookAt(controls.target);
    camera.updateMatrixWorld();
    draw(0);
  },
  __getDioramaMetrics: metrics,
  __getAudioLevel: () => audioEngine.level(),
});
applyLayout();
resize();
new ResizeObserver(resize).observe(host);
let last = performance.now(),
  frames = 0,
  measuredTime = 0;
function animate(now: number) {
  const dt = (now - last) / 1000;
  last = now;
  if (!manual) {
    frames++;
    measuredTime += dt;
    if (measuredTime >= 0.65) {
      fps = frames / measuredTime;
      frames = 0;
      measuredTime = 0;
    }
    draw(Math.min(dt, 0.12));
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
