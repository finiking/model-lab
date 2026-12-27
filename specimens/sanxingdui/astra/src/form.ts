import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
export type Point = [number, number, number];
export const V = (p: Point) => new T.Vector3(...p);
export const TAU = Math.PI * 2;
export function group(parent: T.Object3D, p: Point = [0, 0, 0], name = "") {
  const a = new T.Group();
  a.position.set(...p);
  a.name = name;
  parent.add(a);
  return a;
}
export function mesh(
  parent: T.Object3D,
  g: T.BufferGeometry,
  m: T.Material,
  p: Point = [0, 0, 0],
) {
  const o = new T.Mesh(g, m);
  o.position.set(...p);
  o.castShadow = true;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
export function ell(parent: T.Object3D, p: Point, s: Point, m: T.Material) {
  const o = mesh(parent, new T.SphereGeometry(1, 18, 12), m, p);
  o.scale.set(...s);
  return o;
}
export function cyl(
  parent: T.Object3D,
  p: Point,
  top: number,
  bot: number,
  h: number,
  m: T.Material,
  n = 40,
) {
  return mesh(parent, new T.CylinderGeometry(top, bot, h, n), m, p);
}
export function box(parent: T.Object3D, p: Point, s: Point, m: T.Material) {
  return mesh(parent, new T.BoxGeometry(...s), m, p);
}
export function link(
  parent: T.Object3D,
  a: Point,
  b: Point,
  top: number,
  bot: number,
  m: T.Material,
  n = 10,
) {
  const axis = V(b).sub(V(a)),
    o = cyl(parent, [0, 0, 0], top, bot, axis.length(), m, n);
  o.position.copy(V(a).lerp(V(b), 0.5));
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize());
  return o;
}
export function tube(
  parent: T.Object3D,
  points: Point[],
  radius: number | number[],
  mat: T.Material,
  segs = 27,
  sides = 9,
) {
  const path = new T.CatmullRomCurve3(points.map(V)),
    g = new T.TubeGeometry(path, segs, 1, sides, false),
    pos = g.attributes.position,
    norm = g.attributes.normal;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs,
      p = path.getPointAt(t),
      j = typeof radius === "number" ? 0 : t * (radius.length - 1),
      r =
        typeof radius === "number"
          ? radius
          : T.MathUtils.lerp(
              radius[Math.floor(j)],
              radius[Math.min(Math.floor(j) + 1, radius.length - 1)],
              j % 1,
            );
    for (let k = 0; k <= sides; k++) {
      const n = i * (sides + 1) + k;
      pos.setXYZ(
        n,
        p.x + r * norm.getX(n),
        p.y + r * norm.getY(n),
        p.z + r * norm.getZ(n),
      );
    }
  }
  g.computeVertexNormals();
  return mesh(parent, g, mat);
}
export function torus(
  parent: T.Object3D,
  p: Point,
  r: number,
  t: number,
  mat: T.Material,
  flat = true,
) {
  const o = mesh(parent, new T.TorusGeometry(r, t, 7, 38), mat, p);
  if (flat) o.rotation.x = Math.PI / 2;
  return o;
}
export function lathe(
  parent: T.Object3D,
  p: Point,
  profile: number[][],
  mat: T.Material,
  n = 36,
) {
  return mesh(
    parent,
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      n,
    ),
    mat,
    p,
  );
}
export function relief(
  parent: T.Object3D,
  coords: number[][],
  d: number,
  mat: T.Material,
  p: Point = [0, 0, 0],
  bevel = 0.018,
) {
  const s = new T.Shape();
  coords.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return mesh(
    parent,
    new T.ExtrudeGeometry(s, {
      depth: d,
      bevelEnabled: bevel > 0,
      bevelSegments: 2,
      steps: 1,
      bevelThickness: bevel,
      bevelSize: bevel,
      curveSegments: 12,
    }),
    mat,
    p,
  );
}
export function slab(
  parent: T.Object3D,
  y: number,
  w: number,
  d: number,
  h: number,
  mat: T.Material,
  z = 0,
  ch = 0.18,
) {
  const a = w / 2,
    b = d / 2,
    s = [
      [-a + ch, -b],
      [a - ch, -b],
      [a, -b + ch],
      [a, b - ch],
      [a - ch, b],
      [-a + ch, b],
      [-a, b - ch],
      [-a, -b + ch],
    ];
  const o = relief(parent, s, h, mat, [0, y, z], 0.015);
  o.rotation.x = -Math.PI / 2;
  return o;
}
export function plaque(
  parent: T.Object3D,
  p: Point,
  w: number,
  h: number,
  txt: string,
  bg = "#292a24",
  fg = "#d1b88b",
) {
  const c = document.createElement("canvas");
  c.width = Math.round((128 * w) / h);
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, 128);
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "62px Georgia";
  ctx.fillText(txt, c.width / 2, 66, c.width * 0.93);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return mesh(
    parent,
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: t, side: T.DoubleSide }),
    p,
  );
}
// Bake each rigid casting into shared draw batches while keeping its animation pivot.
export function bake(root: T.Group, skip: T.Object3D[] = []) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(),
    batches = new Map<T.Material, T.BufferGeometry[]>(),
    old: T.Mesh[] = [];
  function walk(obj: T.Object3D) {
    if (skip.includes(obj)) return;
    if (obj instanceof T.Mesh && !Array.isArray(obj.material)) {
      let g = obj.geometry.clone();
      if (g.index) {
        const ng = g.toNonIndexed();
        g.dispose();
        g = ng;
      }
      for (const k of Object.keys(g.attributes))
        if (!["normal", "position", "uv"].includes(k)) g.deleteAttribute(k);
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, obj.matrixWorld));
      const list = batches.get(obj.material) ?? [];
      list.push(g);
      batches.set(obj.material, list);
      old.push(obj);
    }
    obj.children.forEach(walk);
  }
  walk(root);
  for (const o of old) {
    o.removeFromParent();
    o.geometry.dispose();
  }
  for (const [m, gs] of batches) {
    const g = mergeGeometries(gs);
    if (g) mesh(root, g, m);
    gs.forEach((x) => x.dispose());
  }
}
