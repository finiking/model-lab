import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export const TAU = Math.PI * 2;
export function seeded(n: number) {
  return () => {
    n |= 0;
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rng = seeded(291117);
export const pick = <T>(xs: T[]) => xs[Math.floor(rng() * xs.length)];
export function tex(
  w: number,
  h: number,
  fn: (c: CanvasRenderingContext2D) => void,
) {
  const cvs = document.createElement("canvas");
  cvs.width = w;
  cvs.height = h;
  fn(cvs.getContext("2d")!);
  const t = new T.CanvasTexture(cvs);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const plaster = tex(512, 512, (c) => {
  c.fillStyle = "#eae3d8";
  c.fillRect(0, 0, 512, 512);
  for (let y = -10; y < 530;) {
    let h = 5 + rng() * 9;
    for (let x = -rng() * 40; x < 515;) {
      const w = 15 + rng() * 43;
      c.fillStyle = "rgba(90,68,52," + (0.025 + rng() * 0.07) + ")";
      c.fillRect(x, y, w - 1, h - 1);
      c.fillStyle = "rgba(76,62,52,.07)";
      c.fillRect(x, y + h - 1, w, 1);
      x += w;
    }
    y += h;
  }
  for (let i = 0; i < 20500; i++) {
    c.fillStyle = rng() < 0.5 ? "#60432213" : "#fff9d626";
    c.fillRect(rng() * 512, rng() * 512, rng() * 3 + 0.4, rng() * 2 + 0.3);
  }
  for (let i = 0; i < 80; i++) {
    c.fillStyle = "#40372b05";
    c.fillRect(rng() * 512, rng() * 512, rng() * 4 + 0.5, rng() * 32 + 2);
  }
});
const twig = tex(256, 64, (c) => {
  c.fillStyle = "#50261e";
  c.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 8500; i++) {
    c.fillStyle = pick(["#612b21", "#3a221d", "#71382a", "#48201c", "#86583c"]);
    c.fillRect(rng() * 256, rng() * 64, rng() * 3 + 1, 1);
  }
  for (const y of [3, 57]) {
    c.fillStyle = "#b79056";
    c.fillRect(0, y, 256, 1.5);
  }
});
const giltTex = tex(256, 128, (c) => {
  c.fillStyle = "#d9b16b";
  c.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 12000; i++) {
    c.fillStyle = pick(["#9b61210c", "#ffedb61b", "#9c703011"]);
    c.fillRect(rng() * 256, rng() * 128, 1 + rng() * 4, 1 + rng() * 2);
  }
});
export const mat = (
  color: T.ColorRepresentation,
  opts: T.MeshStandardMaterialParameters = {},
) => new T.MeshStandardMaterial({ color, roughness: 0.76, ...opts });
export const plain = mat(0xffffff),
  masonry = mat(0xffffff, { map: plaster }),
  frieze = mat(0xffffff, { map: twig }),
  gold = mat(0xffdf8b, { roughness: 0.35, metalness: 0.57, map: giltTex }),
  brass = mat("#c9a569", { metalness: 0.46, roughness: 0.48 }),
  glass = mat("#4b6373", {
    roughness: 0.38,
    metalness: 0.14,
    emissive: "#ff9b38",
    emissiveIntensity: 0,
  }),
  flame = mat("#ffe19b", { emissive: "#ff9e32", emissiveIntensity: 0.9 }),
  jewel = mat("#23adad", { roughness: 0.32, metalness: 0.28 }),
  deep = mat("#3b2523"),
  timber = mat("#802c25"),
  paint = mat("#375e60"),
  rockmat = mat("#ffffff", { flatShading: true });
export const wood = mat("#ffffff", {
  map: tex(512, 128, (c) => {
    c.fillStyle = "#48342c";
    c.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 1350; i++) {
      let y = rng() * 128,
        x = rng() * 512;
      c.strokeStyle = pick(["#9b705326", "#160f102d", "#bb936418"]);
      c.beginPath();
      c.moveTo(x - 160, y);
      c.bezierCurveTo(x - 80, y - 4, x + 30, y + 2, x + 150, y);
      c.stroke();
    }
  }),
});
const shapes = {
  box: new T.BoxGeometry(1, 1, 1),
  round: new T.CylinderGeometry(1, 1, 1, 16),
  rod: new T.CylinderGeometry(1, 1, 1, 7),
  orb: new T.SphereGeometry(1, 12, 8),
  bead: new T.SphereGeometry(1, 8, 4),
  rock: new T.IcosahedronGeometry(1, 0),
  cone: new T.ConeGeometry(1, 1, 16),
  leaf: new T.PlaneGeometry(1, 1),
};
type S = keyof typeof shapes;
const obj = new T.Object3D(),
  white = new T.Color(0xffffff);
type Instance = { matrix: T.Matrix4; color: T.Color };
export class Part {
  group = new T.Group();
  sets = new Map<string, { kind: S; mat: T.Material; list: Instance[] }>();
  loose = new Map<T.Material, T.BufferGeometry[]>();
  constructor(public name: string) {
    this.group.name = name;
  }
  put(
    s: S,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: T.Material = plain,
    color: T.ColorRepresentation = white,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    obj.position.set(x, y, z);
    obj.rotation.set(rx, ry, rz);
    obj.scale.set(w, h, d);
    obj.updateMatrix();
    this.stash(s, m, obj.matrix, color);
  }
  private stash(
    s: S,
    m: T.Material,
    matrix: T.Matrix4,
    color: T.ColorRepresentation,
  ) {
    const id = s + m.uuid;
    if (!this.sets.has(id)) this.sets.set(id, { kind: s, mat: m, list: [] });
    this.sets
      .get(id)!
      .list.push({ matrix: matrix.clone(), color: new T.Color(color) });
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: T.Material = plain,
    color: T.ColorRepresentation = white,
  ) {
    this.put("box", x, y, z, w, h, d, m, color);
  }
  beam(
    a: T.Vector3,
    b: T.Vector3,
    r: number,
    m: T.Material = plain,
    color: T.ColorRepresentation = white,
  ) {
    const v = b.clone().sub(a);
    const len = v.length();
    if (len < 0.0001) return;
    obj.position.copy(a).lerp(b, 0.5);
    obj.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize());
    obj.scale.set(r, len, r);
    obj.updateMatrix();
    this.stash("rod", m, obj.matrix, color);
  }
  geo(g: T.BufferGeometry, m: T.Material) {
    if (!this.loose.has(m)) this.loose.set(m, []);
    this.loose.get(m)!.push(g.index ? g.toNonIndexed() : g);
  }
  finish() {
    for (const { kind, mat: m, list } of this.sets.values()) {
      const mesh = new T.InstancedMesh(shapes[kind], m, list.length);
      list.forEach((v, i) => {
        mesh.setMatrixAt(i, v.matrix);
        mesh.setColorAt(i, v.color);
      });
      mesh.castShadow = !m.transparent;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
    for (const [m, gs] of this.loose) {
      const geo = mergeGeometries(gs);
      const mesh = new T.Mesh(geo, m);
      mesh.castShadow = !m.transparent;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      gs.forEach((g) => g.dispose());
    }
    this.sets.clear();
    this.loose.clear();
    return this.group;
  }
}
export class Surface {
  p: number[] = [];
  uv: number[] = [];
  c: number[] = [];
  tri(
    a: T.Vector3,
    b: T.Vector3,
    c: T.Vector3,
    color: T.ColorRepresentation = 0xffffff,
    uv?: number[],
  ) {
    this.p.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    const col = new T.Color(color);
    for (let i = 0; i < 3; i++) this.c.push(col.r, col.g, col.b);
    this.uv.push(...(uv || [0, 0, 1, 0, 1, 1]));
  }
  quad(
    a: T.Vector3,
    b: T.Vector3,
    c: T.Vector3,
    d: T.Vector3,
    color: T.ColorRepresentation = 0xffffff,
    u = 1,
    v = 1,
  ) {
    this.tri(a, b, d, color, [0, 0, u, 0, 0, v]);
    this.tri(b, c, d, color, [u, 0, u, v, 0, v]);
  }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    return g;
  }
}
export const plasterFaces = masonry.clone();
plasterFaces.vertexColors = true;
export const rockFaces = rockmat.clone();
rockFaces.vertexColors = true;
rockFaces.flatShading = false;
export function batter(
  p: Part,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  t: number,
  color: string,
  material: T.Material = plasterFaces,
) {
  const s = new Surface();
  const corners = (w: number, h: number, d: number) => [
    V(x - w / 2, y + h, z + d / 2),
    V(x + w / 2, y + h, z + d / 2),
    V(x + w / 2, y + h, z - d / 2),
    V(x - w / 2, y + h, z - d / 2),
  ];
  const lo = corners(w, 0, d),
    hi = corners(w - t * 2, h, d - t * 2);
  for (let j = 0; j < 4; j++) {
    let k = (j + 1) % 4;
    s.quad(lo[j], lo[k], hi[k], hi[j], color, (j % 2 ? d : w) * 0.36, h * 0.36);
  }
  s.quad(hi[0], hi[1], hi[2], hi[3], color, w * 0.36, d * 0.36);
  s.quad(lo[3], lo[2], lo[1], lo[0], color, w * 0.36, d * 0.36);
  p.geo(s.geometry(), material);
}

// The ramp and terrace footings expose the larger coursed stones beneath the lime plaster.
export const retainingStone = mat("#ffffff", {
  map: tex(512, 512, (c) => {
    const random = seeded(615);
    c.fillStyle = "#6f6255";
    c.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 24; j++) {
      const y = (j * 512) / 24;
      let x = -random() * 58;
      while (x < 512) {
        const w = 22 + random() * 47,
          v = Math.floor(128 + random() * 36);
        c.fillStyle = "rgb(" + v + "," + (v - 10) + "," + (v - 21) + ")";
        c.beginPath();
        c.moveTo(x + 2, y + 1);
        c.lineTo(x + w - 2, y + 1.5);
        c.lineTo(x + w, y + 18);
        c.lineTo(x + w - 4, y + 20);
        c.lineTo(x + 2, y + 20);
        c.closePath();
        c.fill();
        c.fillStyle = "#dfcdbb33";
        c.fillRect(x + 3, y + 2, w - 7, 1);
        x += w;
      }
    }
    for (let i = 0; i < 14000; i++) {
      c.fillStyle = random() < 0.5 ? "#302b3b16" : "#eed9bb1c";
      c.fillRect(random() * 512, random() * 512, 1 + random() * 3, 1);
    }
  }),
});
retainingStone.onBeforeCompile = (s) => {
  s.vertexShader =
    "varying vec3 stoneCoordinate;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
#ifdef USE_INSTANCING
stoneCoordinate=(instanceMatrix*vec4(position,1.)).xyz;
#else
stoneCoordinate=position;
#endif`,
    );
  s.fragmentShader =
    "varying vec3 stoneCoordinate;\n" +
    s.fragmentShader.replace(
      "#include <map_fragment>",
      `vec2 stoneUV=vec2(stoneCoordinate.x+stoneCoordinate.z,stoneCoordinate.y)*.30;diffuseColor*=texture2D(map,stoneUV);`,
    );
};
