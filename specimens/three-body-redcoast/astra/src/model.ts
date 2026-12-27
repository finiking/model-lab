import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { T };
export type P = [number, number, number];
export const vec = (p: P) => new T.Vector3(...p);
export function seeded(n: number) {
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
export const rand = seeded(1971);
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export function canvasTexture(
  w: number,
  h: number,
  paint: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d')!);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
export function mat(
  color: T.ColorRepresentation,
  metalness = 0.28,
  roughness = 0.63,
) {
  return new T.MeshStandardMaterial({ color, metalness, roughness });
}
export function lit(color: T.ColorRepresentation, intensity = 1) {
  return new T.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    metalness: 0.1,
    roughness: 0.42,
  });
}
export const M = {
  steel: mat(0x45505b, 0.68),
  edge: mat(0x8593a0, 0.64),
  dark: mat(0x252e38, 0.6),
  iron: mat(0x30383c, 0.74),
  black: mat(0x161e24, 0.32),
  snow: mat(0xe4e9eb, 0.03, 0.9),
  concrete: mat(0x829098, 0.09, 0.94),
  olive: mat(0x56604e, 0.38),
  rust: mat(0x774b37, 0.55),
  brass: mat(0xb48d57, 0.76, 0.42),
  copper: mat(0xb87445, 0.7, 0.36),
  cream: mat(0xdcd1a8, 0.16, 0.42),
  red: mat(0x984536, 0.45),
  amber: lit(0xffa14e, 1.2),
  bulb: lit(0xffc982, 2),
  redlight: lit(0xff4a26, 1.8),
  mint: lit(0x7ce5bb, 0.8),
  cyan: lit(0x99deff, 1.1),
};
export const group = (parent?: T.Object3D) => {
  const g = new T.Group();
  parent?.add(g);
  return g;
};
export function mesh(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  material: T.Material,
  p: P = [0, 0, 0],
) {
  const m = new T.Mesh(geometry, material);
  m.position.set(...p);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const cube = new T.BoxGeometry(1, 1, 1),
  sphere = new T.SphereGeometry(1, 16, 10),
  cylCache = new Map<number, T.CylinderGeometry>();
function unitCyl(segments: number) {
  if (!cylCache.has(segments))
    cylCache.set(segments, new T.CylinderGeometry(1, 1, 1, segments));
  return cylCache.get(segments)!;
}
export function box(g: T.Object3D, p: P, s: P, m: T.Material) {
  const obj = mesh(g, cube, m, p);
  obj.scale.set(...s);
  return obj;
}
export function cyl(
  g: T.Object3D,
  p: P,
  r: number,
  h: number,
  m: T.Material,
  seg = 24,
  top = r,
) {
  const obj = mesh(
    g,
    top === r ? unitCyl(seg) : new T.CylinderGeometry(top / r, 1, 1, seg),
    m,
    p,
  );
  obj.scale.set(r, h, r);
  return obj;
}
export function ball(g: T.Object3D, p: P, s: P, m: T.Material) {
  const obj = mesh(g, sphere, m, p);
  obj.scale.set(...s);
  return obj;
}
const up = new T.Vector3(0, 1, 0);
export function rod(
  g: T.Object3D,
  a: P,
  b: P,
  r: number,
  m: T.Material,
  seg = 6,
) {
  const va = vec(a),
    vb = vec(b),
    d = vb.clone().sub(va);
  const o = cyl(g, va.lerp(vb, 0.5).toArray() as P, r, d.length(), m, seg);
  o.quaternion.setFromUnitVectors(up, d.normalize());
  return o;
}
export function ring(
  g: T.Object3D,
  p: P,
  r: number,
  t: number,
  m: T.Material,
  n = 80,
) {
  const o = mesh(g, new T.TorusGeometry(r, t, 5, n), m, p);
  o.rotation.x = Math.PI / 2;
  return o;
}
export function lineSegments(
  g: T.Object3D,
  p: number[],
  color: number,
  opacity = 1,
) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  const l = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      depthWrite: false,
    }),
  );
  g.add(l);
  return l;
}
export function compact(root: T.Group) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert();
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  const removed: T.Mesh[] = [];
  root.traverse((o) => {
    if (
      !(o instanceof T.Mesh) ||
      o instanceof T.InstancedMesh ||
      Array.isArray(o.material) ||
      o.material.transparent ||
      o.userData.live
    )
      return;
    let ge = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    ge.deleteAttribute('uv1');
    if (!ge.attributes.uv)
      ge.setAttribute(
        'uv',
        new T.BufferAttribute(
          new Float32Array(ge.attributes.position.count * 2),
          2,
        ),
      );
    ge.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    let batch = batches.get(o.material);
    if (!batch) batches.set(o.material, (batch = []));
    batch.push(ge);
    removed.push(o);
  });
  removed.forEach((o) => o.removeFromParent());
  for (const [m, gs] of batches) {
    const ge = gs.length === 1 ? gs[0] : mergeGeometries(gs, false)!;
    const o = mesh(root, ge, m);
    o.castShadow = !m.name.includes('glow');
    if (gs.length > 1) gs.forEach((b) => b.dispose());
  }
}
export function plaque(
  g: T.Object3D,
  p: P,
  w: number,
  h: number,
  title: string,
  sub: string,
  bg = '#304047',
  fg = '#e7e0c4',
  rot = 0,
) {
  const tex = canvasTexture(768, 192, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, 768, 192);
    c.strokeStyle = fg;
    c.globalAlpha = 0.65;
    c.lineWidth = 3;
    c.strokeRect(10, 9, 748, 174);
    c.globalAlpha = 1;
    c.fillStyle = fg;
    c.textAlign = 'center';
    c.font = (sub ? '600 78px' : '600 121px') + ' "PingFang SC",sans-serif';
    c.fillText(title, 384, sub ? 107 : 137, 698);
    if (sub) {
      c.font = '29px Menlo,monospace';
      c.fillText(sub, 384, 155, 690);
    }
    for (const x of [22, 746])
      for (const y of [23, 169]) {
        c.beginPath();
        c.arc(x, y, 4, 0, Math.PI * 2);
        c.fill();
      }
  });
  const m = new T.MeshStandardMaterial({
    map: tex,
    roughness: 0.62,
    metalness: 0.24,
    emissiveMap: tex,
    emissive: 0xffffff,
    emissiveIntensity: 0.23,
  });
  const o = mesh(g, new T.PlaneGeometry(w, h), m, p);
  o.rotation.y = rot;
  return o;
}
export function geometry(pos: number[], col?: number[], uv?: number[]) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  if (col) g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
export function polygonLayer(
  g: T.Object3D,
  pts: number[][],
  bottom: number,
  top: number,
  m: T.Material,
) {
  const shape = new T.Shape();
  pts.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
  shape.closePath();
  const geo = new T.ExtrudeGeometry(shape, {
    depth: top - bottom,
    bevelEnabled: false,
  });
  geo.rotateX(-Math.PI / 2);
  return mesh(g, geo, m, [0, bottom, 0]);
}
export const glowTex = canvasTexture(64, 64, (c) => {
  const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, '#fff');
  gr.addColorStop(0.12, '#ffffffc0');
  gr.addColorStop(0.4, '#ffffff38');
  gr.addColorStop(1, '#ffffff00');
  c.fillStyle = gr;
  c.fillRect(0, 0, 64, 64);
});
// A pre-integrated radial kernel applies the bloom bright-pass only to emitters.
// Snow and polished structures never enter the bright-pass.
const BLOOM_THRESHOLD = 0.94;
export function glow(
  g: T.Object3D,
  p: P,
  size: number,
  color: number,
  opacity = 0.55,
) {
  const emission = new T.Color(color);
  const luminance =
    6.0 * (0.2126 * emission.r + 0.7152 * emission.g + 0.0722 * emission.b);
  const brightPass =
    Math.max(0, luminance - BLOOM_THRESHOLD) / Math.max(luminance, 1e-5);
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: glowTex,
      color,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: opacity * brightPass,
    }),
  );
  sprite.position.set(...p);
  sprite.scale.setScalar(size);
  g.add(sprite);
  return sprite;
}
export function beacon(g: T.Object3D, p: P, color = M.redlight) {
  cyl(g, [p[0], p[1] - 0.08, p[2]], 0.18, 0.15, M.dark, 12);
  ball(g, p, [0.12, 0.19, 0.12], color);
  glow(g, p, 1.4, color.emissive.getHex(), 0.65);
}
// A fine brushed finish keeps the machined surfaces legible under the cold key light.
const finish = canvasTexture(256, 256, (c) => {
  const r = seeded(1968),
    px = c.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const band = r() * 9;
    for (let x = 0; x < 256; x++) {
      const v = Math.min(255, 222 + band + r() * 23);
      px.data.set([v, v, v, 255], (y * 256 + x) * 4);
    }
  }
  c.putImageData(px, 0, 0);
  for (let i = 0; i < 490; i++) {
    const x = r() * 256,
      y = r() * 256;
    c.strokeStyle = i % 3 ? 'rgba(62,60,55,.13)' : 'rgba(255,255,250,.46)';
    c.lineWidth = 0.35 + r() * 0.9;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 2 + r() * 18, y + r() * 1.5);
    c.stroke();
  }
  c.strokeStyle = '#b6b5b0';
  c.lineWidth = 3;
  c.strokeRect(1.5, 1.5, 253, 253);
});
for (const material of [
  M.steel,
  M.olive,
  M.edge,
  M.iron,
  M.dark,
  M.copper,
  M.brass,
  M.rust,
]) {
  material.map = finish;
  material.roughnessMap = finish;
  material.bumpMap = finish;
  material.bumpScale = 0.014;
}
