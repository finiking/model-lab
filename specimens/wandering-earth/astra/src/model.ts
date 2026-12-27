import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type V = [number, number, number];
export type Parent = T.Object3D;
export const TAU = Math.PI * 2;
export function rng(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export const rand = rng(74501);
export function group(p?: Parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  p?.add(g);
  return g;
}
export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const c = el.getContext('2d')!;
  draw(c);
  const t = new T.CanvasTexture(el);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const painted = canvasTex(384, 384, (c) => {
  c.fillStyle = '#d1d5d6';
  c.fillRect(0, 0, 384, 384);
  for (let i = 0; i < 16000; i++) {
    const q = rand();
    c.fillStyle = q > 0.5 ? 'rgba(43,47,45,.09)' : 'rgba(255,255,255,.19)';
    c.fillRect(rand() * 384, rand() * 384, rand() * 2 + 0.5, rand() * 5 + 0.6);
  }
  for (let i = 0; i < 210; i++) {
    const x = rand() * 384,
      y = rand() * 384;
    c.strokeStyle = 'rgba(31,37,37,.12)';
    c.lineWidth = rand() * 2 + 0.45;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + rand() * 12, y + rand() * 33);
    c.stroke();
  }
  for (let i = 0; i < 5; i++) {
    let y = i * 96;
    c.fillStyle = '#99a5aa';
    c.fillRect(0, y, 384, 1);
    c.fillStyle = '#b7c0c0';
    c.fillRect((i % 2) * 96, y, 1, 96);
  }
  for (let y = 4; y < 384; y += 96)
    for (let x = 4; x < 384; x += 96) {
      c.fillStyle = '#737c80';
      c.fillRect(x, y, 2, 2);
    }
});
painted.wrapS = painted.wrapT = T.RepeatWrapping;
export function metal(col: string, rough = 0.67, met = 0.4) {
  return new T.MeshStandardMaterial({ color: col, map: painted, roughness: rough, metalness: met });
}
export function matte(col: string) {
  return new T.MeshStandardMaterial({ color: col, roughness: 0.92 });
}
export function glow(col: string, power = 1) {
  const m = new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(power) });
  return m;
}
export const M = {
  black: metal('#171f25'),
  dark: metal('#35434d'),
  iron: metal('#556877'),
  armor: metal('#75848a'),
  edge: metal('#aab9bc', 0.52),
  bright: metal('#d5d6c9'),
  rust: metal('#966139'),
  orange: metal('#e09035'),
  yellow: metal('#ffd171'),
  rubber: matte('#12171a'),
  steel: metal('#58676e'),
  concrete: metal('#828078', 0.94, 0.06),
  snow: matte('#c5dce4'),
  snowHi: matte('#e1eff5'),
  ice: metal('#829fad', 0.54, 0.15),
  cyan: glow('#5ddcf4', 1.5),
  white: glow('#c2faff', 2),
  blue: glow('#1498ed', 1.7),
  amber: glow('#ffc475', 1.7),
  amberDim: glow('#b87935'),
  red: glow('#f04928', 1.25),
  warm: glow('#ffe9ae', 1.55),
  cityDark: metal('#423c34', 0.88, 0.12),
  city: metal('#8a7762', 0.89, 0.1),
  brick: matte('#93634b'),
  maroon: metal('#ad4436', 0.7, 0.2),
};
const cube = new T.BoxGeometry(1, 1, 1);
const cylinders = new Map<string, T.CylinderGeometry>();
function cylGeo(t: number, b: number, n: number, open = false) {
  const k = [t, b, n, open].join(',');
  if (!cylinders.has(k)) cylinders.set(k, new T.CylinderGeometry(t, b, 1, n, 1, open));
  return cylinders.get(k)!;
}
export function mesh(p: Parent, g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  p.add(o);
  return o;
}
export function box(
  p: Parent,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  m: T.Material,
  ry = 0
) {
  const o = mesh(p, cube, m, x, y, z);
  o.scale.set(w, h, d);
  o.rotation.y = ry;
  return o;
}
export function cyl(
  p: Parent,
  x: number,
  y: number,
  z: number,
  rt: number,
  rb: number,
  h: number,
  m: T.Material,
  n = 16,
  ry = 0
) {
  const o = mesh(p, cylGeo(1, rb / Math.max(rt, 0.0001), n), m, x, y, z);
  o.scale.set(rt, h, rt);
  o.rotation.y = ry;
  return o;
}
export function rod(p: Parent, a: V, b: V, r: number, m: T.Material, n = 6) {
  const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const o = mesh(
    p,
    cylGeo(1, 1, n),
    m,
    (a[0] + b[0]) * 0.5,
    (a[1] + b[1]) * 0.5,
    (a[2] + b[2]) * 0.5
  );
  o.scale.set(r, d.length(), r);
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  return o;
}
export function beam(p: Parent, a: V, b: V, w: number, d: number, m: T.Material) {
  const v = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const o = box(p, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, v.length(), d, m);
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
  return o;
}
export function ring(
  p: Parent,
  x: number,
  y: number,
  z: number,
  r: number,
  tube: number,
  m: T.Material,
  n = 48
) {
  const o = mesh(p, new T.TorusGeometry(r, tube, 6, n), m, x, y, z);
  o.rotation.x = Math.PI / 2;
  return o;
}
export function profile(p: Parent, points: number[][], thick: number, m: T.Material) {
  const s = new T.Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  const geom = new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
  geom.translate(0, 0, -thick * 0.5);
  return mesh(p, geom, m);
}
export function slab(
  p: Parent,
  w: number,
  d: number,
  y: number,
  h: number,
  cut: number,
  m: T.Material
) {
  const s = new T.Shape();
  const a = w * 0.5,
    b = d * 0.5;
  const pts = [
    [-a + cut, -b],
    [a - cut, -b],
    [a, -b + cut],
    [a, b - cut],
    [a - cut, b],
    [-a + cut, b],
    [-a, b - cut],
    [-a, -b + cut],
  ];
  pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return mesh(p, g, m, 0, y, 0);
}
export function label(
  p: Parent,
  txt: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  options: { fg?: string; bg?: string; sz?: number; sub?: string } = {}
) {
  const texture = canvasTex(768, 160, (c) => {
    if (options.bg) {
      c.fillStyle = options.bg;
      c.fillRect(0, 0, 768, 160);
    }
    c.fillStyle = options.fg || '#dfe5df';
    c.font = 'bold ' + (options.sz || 85) + 'px "Helvetica Neue", "PingFang SC", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(txt, 384, options.sub ? 58 : 82, 735);
    if (options.sub) {
      c.font = '500 26px Menlo, monospace';
      c.fillText(options.sub, 384, 123, 730);
    }
  });
  const m = new T.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const o = mesh(p, new T.PlaneGeometry(w, h), m, x, y, z);
  o.castShadow = false;
  return o;
}
export function rail(
  p: Parent,
  x1: number,
  x2: number,
  y: number,
  z: number,
  m: T.Material = M.edge,
  h = 0.3
) {
  rod(p, [x1, y + h, z], [x2, y + h, z], 0.022, m);
  rod(p, [x1, y + h * 0.48, z], [x2, y + h * 0.48, z], 0.014, m);
  const n = Math.ceil((x2 - x1) / 0.66);
  for (let i = 0; i <= n; i++) {
    let x = x1 + ((x2 - x1) * i) / Math.max(n, 1);
    rod(p, [x, y, z], [x, y + h, z], 0.019, m);
  }
}
export function bake(root: T.Group, excluded: T.Object3D[] = []) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert();
  const bins = new Map<
    string,
    { material: T.Material; list: T.BufferGeometry[]; shadow: boolean }
  >();
  const remove: T.Mesh[] = [];
  function visit(o: T.Object3D) {
    if (excluded.includes(o)) return;
    if (o instanceof T.Mesh && !(o instanceof T.InstancedMesh) && !Array.isArray(o.material)) {
      let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      const key =
        o.material.uuid + '|' + Object.keys(geo.attributes).sort().join(',') + '|' + o.castShadow;
      let bin = bins.get(key);
      if (!bin) {
        bin = { material: o.material, list: [], shadow: o.castShadow };
        bins.set(key, bin);
      }
      bin.list.push(geo);
      remove.push(o);
    }
    o.children.forEach(visit);
  }
  root.children.forEach(visit);
  for (const o of remove) o.removeFromParent();
  for (const bin of bins.values()) {
    const g = mergeGeometries(bin.list)!;
    const q = mesh(root, g, bin.material);
    q.castShadow = bin.shadow;
    q.receiveShadow = true;
    for (const geo of bin.list) geo.dispose();
  }
}
export const depth = 13.2,
  width = 27.6;
const haloMap = canvasTex(96, 96, (c) => {
  const f = c.createRadialGradient(48, 48, 0, 48, 48, 48);
  f.addColorStop(0, 'rgba(255,255,255,1)');
  f.addColorStop(0.065, 'rgba(255,255,255,.86)');
  f.addColorStop(0.19, 'rgba(255,255,255,.34)');
  f.addColorStop(0.44, 'rgba(255,255,255,.105)');
  f.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = f;
  c.fillRect(0, 0, 96, 96);
});
export function halo(
  p: Parent,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  col: string,
  opacity: number
) {
  const g = new T.Sprite(
    new T.SpriteMaterial({
      map: haloMap,
      color: col,
      opacity,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  g.position.set(x, y, z);
  g.scale.set(w, h, 1);
  p.add(g);
  return g;
}
