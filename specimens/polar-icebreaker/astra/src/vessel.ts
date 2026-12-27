import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const material = (c: T.ColorRepresentation, roughness = 0.72, metalness = 0.12) =>
  new T.MeshStandardMaterial({ color: c, roughness, metalness, flatShading: true });
const red = material('#bf3630', 0.64, 0.16),
  black = material('#1e2d37'),
  rim = material('#303c41'),
  deck = material('#535959'),
  cream = material('#f3eee0'),
  trim = material('#a5b0ae'),
  steel = material('#58656c'),
  amber = material('#e89930'),
  orange = material('#eb651b'),
  dark = material('#344453'),
  glass = material('#426676', 0.23, 0.28),
  white = material('#ecead9'),
  cable = material('#283037');
const lit = new T.MeshStandardMaterial({
  color: '#ffd38e',
  emissive: '#ffae50',
  emissiveIntensity: 0.65,
});
// The hull plating carries welded seams, salt streaks and a rubbed waterline.
red.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec3 hullP;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n hullP=position;',
    );
  shader.fragmentShader =
    'varying vec3 hullP;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
 vec2 plate=vec2(hullP.z/2.8+floor(hullP.y/.91)*.5,hullP.y/.91);
 vec2 seam=min(fract(plate),1.-fract(plate));
 float weld=1.-smoothstep(.001,.017,min(seam.x,seam.y));
 float dye=fract(sin(dot(floor(plate),vec2(23.71,83.81)))*43758.55);
 float salt=sin(hullP.z*12.7+sin(hullP.z*3.2)*4.)*.5+.5;
 diffuseColor.rgb*=(1.-.16*weld)*(.94+.11*dye);
 diffuseColor.rgb+=vec3(.019,.012,.009)*salt*(1.-smoothstep(.6,2.4,hullP.y));
 diffuseColor.rgb*=.91+.09*smoothstep(1.1,2.,hullP.y);`,
    );
};
function cabinTexture(warm: boolean) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 64;
  const g = c.getContext('2d')!;
  const fill = g.createLinearGradient(0, 0, 0, 64);
  fill.addColorStop(0, warm ? '#ffbd64' : '#8cabb2');
  fill.addColorStop(0.28, warm ? '#ffe5a1' : '#7395a3');
  fill.addColorStop(0.72, warm ? '#f0ab5d' : '#385c6c');
  fill.addColorStop(1, warm ? '#ba7337' : '#213c4b');
  g.fillStyle = fill;
  g.fillRect(0, 0, 96, 64);
  g.fillStyle = warm ? '#fff2be88' : '#c8e0eb4a';
  g.fillRect(6, 5, 75, 3);
  g.fillRect(8, 6, 2, 48);
  g.fillStyle = '#20374277';
  g.fillRect(0, 55, 96, 3);
  if (warm) {
    g.fillStyle = '#705e4d66';
    g.fillRect(75, 0, 5, 64);
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
const lamp = new T.MeshBasicMaterial({ color: 0xffe2a0 });
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

function add(group: T.Group, g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(g, m);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}
function box(
  group: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  l: number,
  m: T.Material,
) {
  return add(group, new T.BoxGeometry(w, h, l), m, x, y, z);
}
function cyl(
  group: T.Group,
  x: number,
  y: number,
  z: number,
  r: number,
  r2: number,
  h: number,
  m: T.Material,
  n = 12,
) {
  return add(group, new T.CylinderGeometry(r, r2, h, n), m, x, y, z);
}
function rod(group: T.Group, a: T.Vector3, b: T.Vector3, r: number, m: T.Material, n = 6) {
  const d = b.clone().sub(a),
    mid = a.clone().add(b).multiplyScalar(0.5);
  const o = cyl(group, mid.x, mid.y, mid.z, r, r, d.length(), m, n);
  o.quaternion.setFromUnitVectors(v(0, 1, 0), d.normalize());
  return o;
}
function rail(group: T.Group, points: T.Vector3[], h = 0.53) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      dy = v(0, h, 0);
    rod(group, a.clone().add(dy), b.clone().add(dy), 0.034, cream, 5);
    rod(
      group,
      a.clone().addScaledVector(dy, 0.46),
      b.clone().addScaledVector(dy, 0.46),
      0.021,
      trim,
      4,
    );
    const count = Math.ceil(a.distanceTo(b) / 1.3);
    for (let j = 0; j < count; j++) {
      const p = a.clone().lerp(b, j / count);
      rod(group, p, p.clone().add(dy), 0.032, trim, 5);
    }
  }
}
function lettering(text: string, width: number, height: number, color = '#f2ecda') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 120px Arial';
  ctx.fillText(text, 512, 100, 990);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
}
function batch(g: T.Group) {
  g.updateMatrixWorld(true);
  const by = new Map<T.Material, T.BufferGeometry[]>(),
    meshes: T.Mesh[] = [];
  for (const obj of [...g.children]) {
    if (!(obj instanceof T.Mesh) || Array.isArray(obj.material) || obj.material.transparent)
      continue;
    const geom = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    geom.applyMatrix4(obj.matrix);
    if (!geom.attributes.uv)
      geom.setAttribute(
        'uv',
        new T.Float32BufferAttribute(new Float32Array(geom.attributes.position.count * 2), 2),
      );
    if (!geom.attributes.normal) geom.computeVertexNormals();
    if (!by.has(obj.material)) by.set(obj.material, []);
    by.get(obj.material)!.push(geom);
    meshes.push(obj);
  }
  meshes.forEach((m) => {
    g.remove(m);
    m.geometry.dispose();
  });
  by.forEach((parts, m) => {
    const geom = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    if (geom) {
      const o = new T.Mesh(geom, m);
      o.castShadow = true;
      o.receiveShadow = true;
      g.add(o);
    }
  });
}
export function createVessel() {
  const ship = new T.Group(),
    body = new T.Group();
  ship.add(body);
  glass.map = cabinTexture(false);
  glass.emissive.set('#1e3945');
  lit.map = cabinTexture(true);
  lit.emissiveMap = lit.map;
  lit.emissiveIntensity = 0.76;
  // Waterline stations, measured from transom toward the reinforced stem.
  const stations = [
    [-16, 3.25],
    [-15.2, 4.0],
    [-12.8, 4.42],
    [-8, 4.6],
    [1.5, 4.65],
    [6, 4.51],
    [9, 4.1],
    [11.8, 3.44],
    [14.0, 2.66],
    [16, 1.6],
    [17.5, 0.68],
    [18.35, 0.1],
  ];
  const levels = [
    [-1.75, 0.57, -5.4],
    [-0.55, 0.84, -3.52],
    [0.32, 0.94, -2.49],
    [0.61, 0.966, -2.04],
    [1.03, 0.985, -1.61],
    [3.05, 1, 0],
    [3.27, 1, 0],
  ];
  const station = (i: number, j: number, s: number) => {
    const [z, w] = stations[i],
      [y, f, stem] = levels[j];
    const bow = Math.max(0, (z - 5) / 13.35);
    return v(w * f * s, y + bow * bow * 0.98, z + stem * bow);
  };
  const face = (a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, m: T.Material) => {
    const pos = [
      ...a.toArray(),
      ...b.toArray(),
      ...c.toArray(),
      ...a.toArray(),
      ...c.toArray(),
      ...d.toArray(),
    ];
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    add(body, g, m);
  };
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < levels.length - 1; j++)
      for (const s of [-1, 1]) {
        let a = station(i, j, s),
          b = station(i + 1, j, s),
          c = station(i + 1, j + 1, s),
          d = station(i, j + 1, s);
        if (s === 1) [a, b, c, d] = [b, a, d, c];
        face(a, b, c, d, [black, black, rim, red, red, rim][j]);
      }
    face(station(i + 1, 6, -1), station(i + 1, 6, 1), station(i, 6, 1), station(i, 6, -1), deck);
  }
  for (let j = 0; j < 6; j++)
    face(
      station(0, j, 1),
      station(0, j, -1),
      station(0, j + 1, -1),
      station(0, j + 1, 1),
      j < 2 ? black : red,
    );
  for (const s of [-1, 1])
    rail(
      body,
      stations.map((_, i) => station(i, 6, s)),
      0.6,
    );
  // Slab decks with clipped bridge corners and long window galleries.
  function tier(
    z: number,
    y: number,
    w: number,
    l: number,
    h: number,
    corners: number,
    bridge = false,
  ) {
    const x = w / 2,
      f = z + l / 2,
      a = z - l / 2,
      pts = [
        [-x + corners, f],
        [x - corners, f],
        [x, f - corners],
        [x, a + corners],
        [x - corners, a],
        [-x + corners, a],
        [-x, a + corners],
        [-x, f - corners],
      ];
    for (let i = 0; i < 8; i++) {
      const p = pts[i],
        q = pts[(i + 1) % 8];
      const p0 = v(p[0], y, p[1]),
        q0 = v(q[0], y, q[1]);
      const dir = q0.clone().sub(p0),
        len = dir.length();
      dir.normalize();
      const outward = v(-dir.z, 0, dir.x);
      face(p0.clone(), q0.clone(), q0.clone().add(v(0, h, 0)), p0.clone().add(v(0, h, 0)), cream);
      const n = Math.max(1, Math.round(len / (bridge ? 0.9 : 1.26)));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n,
          pos = p0.clone().lerp(q0, t).addScaledVector(outward, 0.018);
        const win = box(
          body,
          pos.x,
          y + h * 0.59,
          pos.z,
          bridge ? (len / n) * 0.89 : Math.min(0.57, (len / n) * 0.69),
          bridge ? h * 0.54 : 0.45,
          0.045,
          bridge ? (k % 5 === 3 ? lit : glass) : (i + k) % 4 === 0 ? glass : lit,
        );
        win.rotation.y = -Math.atan2(dir.z, dir.x);
        if (!bridge && (k + i) % 3 !== 1) {
          const shade = box(
            body,
            pos.x + outward.x * 0.033,
            y + h * 0.59 + 0.244,
            pos.z + outward.z * 0.033,
            0.67,
            0.06,
            0.13,
            trim,
          );
          shade.rotation.y = win.rotation.y;
        }
        if (bridge) {
          const edge = box(body, pos.x, y + h * 0.3, pos.z, (len / n) * 0.94, 0.055, 0.065, steel);
          edge.rotation.y = win.rotation.y;
        }
      }
    }
    const sh = new T.Shape();
    pts.forEach(([px, pz], i) => (i ? sh.lineTo(px, -pz) : sh.moveTo(px, -pz)));
    sh.closePath();
    const roof = add(
      body,
      new T.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false }),
      cream,
      0,
      y + h,
      0,
    );
    roof.rotation.x = -Math.PI / 2;
    roof.scale.set(1.037, 1.022, 1);
    const lip = add(
      body,
      new T.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false }),
      rim,
      0,
      y + h - 0.08,
      0,
    );
    lip.rotation.x = -Math.PI / 2;
    lip.scale.set(1.029, 1.016, 1);
    const rr = pts.map(([px, pz]) => v(px * 1.025, y + h + 0.16, (pz - z) * 1.012 + z));
    rr.push(rr[0]);
    if (!bridge) rail(body, rr, 0.41);
  }
  tier(-2.2, 3.29, 7.65, 14.2, 1.65, 0.48);
  tier(-1.4, 5.1, 6.95, 11.7, 1.56, 0.54);
  tier(-0.35, 6.82, 6.28, 8.65, 1.46, 0.62);
  tier(1.12, 8.43, 7.55, 5.98, 1.42, 0.85, true);
  box(body, 0, 10.04, 1.2, 5.8, 0.19, 4.46, trim);
  for (const s of [-1, 1]) {
    // Twin exhaust casings with rain caps, inspection bands, and vent slots.
    const x = s * 1.68;
    box(body, x, 8.6, -5.75, 1.55, 3.45, 1.95, amber);
    box(body, x, 9.75, -5.75, 1.59, 0.5, 1.98, cream);
    box(body, x, 10.17, -5.75, 1.68, 0.53, 2.06, black);
    for (let k = 0; k < 4; k++)
      box(body, x + s * 0.783, 8.4 + k * 0.2, -5.75, 0.035, 0.075, 1.3, black);
    for (const dz of [-0.44, 0.44]) {
      cyl(body, x, 10.6, -5.75 + dz, 0.43, 0.44, 0.44, steel);
      cyl(body, x, 10.83, -5.75 + dz, 0.34, 0.34, 0.03, black);
    }
    const boat = add(body, new T.SphereGeometry(1, 12, 8), orange, s * 3.83, 5.3, -4.64);
    boat.scale.set(0.68, 0.66, 2.26);
    box(body, s * 3.85, 5.88, -4.6, 0.7, 0.12, 2.02, cream);
    for (let i = 0; i < 4; i++)
      box(body, s * 4.39, 5.47, -5.47 + i * 0.56, 0.06, 0.22, 0.38, glass);
    for (const z of [-6.3, -3.15]) {
      rod(body, v(s * 3.34, 4.87, z), v(s * 4.12, 6.5, z), 0.095, cream);
      rod(body, v(s * 4.12, 6.5, z), v(s * 4.12, 5.73, z), 0.025, cable);
    }
    // Watertight doors, ladders, and ventilation louvers on the gallery decks.
    for (const [wx, wy, wz] of [
      [3.825, 3.97, 2.4],
      [3.475, 5.78, -3.45],
      [3.14, 7.48, 0.9],
    ]) {
      box(body, s * (wx + 0.04), wy, wz, 0.08, 1.24, 0.61, trim);
      box(body, s * (wx + 0.09), wy + 0.25, wz, 0.04, 0.28, 0.28, glass);
      box(body, s * (wx + 0.12), wy - 0.06, wz + 0.18, 0.045, 0.05, 0.15, rim);
    }
    for (const [wx, wy, wz] of [
      [3.83, 4.13, -1.62],
      [3.47, 5.95, 0.8],
      [3.14, 7.63, 2.51],
    ]) {
      box(body, s * (wx + 0.046), wy, wz, 0.075, 0.69, 1.15, rim);
      for (let j = 0; j < 5; j++)
        box(body, s * (wx + 0.095), wy - 0.24 + j * 0.12, wz, 0.035, 0.045, 1.04, steel);
    }
    for (const z0 of [-1.15, 3.25]) {
      for (const side of [-0.19, 0.19])
        rod(body, v(s * 3.9, 3.39, z0 + side), v(s * 3.9, 5.12, z0 + side), 0.032, cream);
      for (let j = 0; j < 7; j++)
        rod(
          body,
          v(s * 3.9, 3.46 + j * 0.25, z0 - 0.19),
          v(s * 3.9, 3.46 + j * 0.25, z0 + 0.19),
          0.032,
          steel,
        );
    }
    for (let k = 0; k < 8; k++) {
      const x = s * (4.648 - 0.015 * k);
      const z = 1.8 + k * 0.53;
      const p = cyl(body, x, 2.6, z, 0.125, 0.125, 0.055, black, 12);
      p.rotation.z = Math.PI / 2;
    }
    const label = lettering('POLARIS', 5.0, 0.9);
    label.position.set(s * 4.63, 1.91, -2);
    label.rotation.y = (s * Math.PI) / 2;
    body.add(label);
    const hullnum = lettering('07', 1.5, 0.92);
    hullnum.position.set(s * 3.91, 2.5, 9.86);
    hullnum.rotation.y = s * 1.29;
    body.add(hullnum);
    // Painted diagonal bow stripes follow the rake of the hull.
    for (const z0 of [10.45, 11.48]) {
      const hullX = (z: number, y: number) => (4.1 - (z - 9) * 0.236) * (0.982 + y * 0.006) + 0.018;
      const z1 = z0 + 0.7,
        z2 = z0 + 1.29,
        z3 = z0 + 0.56;
      const m = white;
      m.side = T.DoubleSide;
      face(
        v(s * hullX(z0, 1.17), 1.17, z0),
        v(s * hullX(z3, 1.17), 1.17, z3),
        v(s * hullX(z2, 3.21), 3.21, z2),
        v(s * hullX(z1, 3.21), 3.21, z1),
        m,
      );
    }
    const hawse = new T.Group();
    hawse.position.set(s * 2.81, 2.93, 13.15);
    hawse.rotation.y = s * 1.15;
    body.add(hawse);
    const opening = add(hawse, new T.SphereGeometry(1, 14, 8), black);
    opening.scale.set(0.48, 0.35, 0.105);
    rod(hawse, v(0, 0.12, 0.12), v(0, -0.58, 0.13), 0.074, steel);
    rod(hawse, v(-0.29, -0.33, 0.14), v(0, -0.59, 0.14), 0.095, steel);
    rod(hawse, v(0, -0.59, 0.14), v(0.31, -0.28, 0.14), 0.095, steel);
    for (let n = 0; n < 8; n++) {
      const z = 7.85,
        x = 4.285 - 0.007 * (8 - n);
      const mark = box(
        body,
        s * x,
        0.3 + n * 0.235,
        z,
        n % 2 ? 0.055 : 0.075,
        0.045,
        n % 2 ? 0.2 : 0.4,
        white,
      );
      mark.rotation.y = s * -0.13;
    }
    for (const z of [7.0, 10.4, -12.8]) {
      cyl(body, s * 2.8, 3.64, z, 0.19, 0.22, 0.48, black);
      cyl(body, s * 2.8, 3.89, z, 0.245, 0.245, 0.09, steel);
    }
  }
  // Forecastle winches, anchor chain, and spare mooring reels.
  for (const s of [-1, 1]) {
    box(body, s * 1.53, 3.57, 8.83, 1.48, 0.29, 1.5, rim);
    const reel = cyl(body, s * 1.53, 4.02, 8.83, 0.41, 0.41, 1.26, steel);
    reel.rotation.z = Math.PI / 2;
    for (const d of [-0.55, -0.3, 0, 0.3, 0.55]) {
      const r = cyl(body, s * 1.53 + d, 4.02, 8.83, 0.47, 0.47, 0.08, black);
      r.rotation.z = Math.PI / 2;
    }
    for (let k = 0; k < 17; k++) {
      const z = 9.4 + 0.33 * k,
        x = s * (1.42 - 0.02 * k);
      const loop = add(
        body,
        new T.TorusGeometry(0.125, 0.04, 4, 8),
        black,
        x,
        3.55 + 0.003 * k * k,
        z,
      );
      loop.rotation.x = k % 2 ? 0.65 : 1.5;
    }
  }
  box(body, 0, 3.56, 6.37, 2.4, 0.32, 1.0, trim);
  // Stern landing circle and hoist crane.
  cyl(body, 0, 3.47, -12.35, 3.26, 3.26, 0.14, material('#495d59'), 32);
  const ring = add(body, new T.TorusGeometry(2.7, 0.048, 4, 48), white, 0, 3.56, -12.35);
  ring.rotation.x = Math.PI / 2;
  for (const x of [-0.58, 0.58]) box(body, x, 3.56, -12.35, 0.21, 0.045, 1.84, white);
  box(body, 0, 3.57, -12.35, 1.2, 0.05, 0.21, white);
  cyl(body, 2.9, 4.42, -9.3, 0.41, 0.62, 1.87, amber);
  rod(body, v(2.9, 5.25, -9.3), v(3.11, 7.44, -13.3), 0.17, amber);
  rod(body, v(2.9, 5.0, -9.3), v(3.1, 6.78, -12.9), 0.095, steel);
  rod(body, v(3.11, 7.44, -13.3), v(3.11, 5.41, -13.3), 0.027, cable);
  // Tripod mainmast and rigging.
  for (const x of [-1.22, 1.22])
    for (const z of [-0.22, 2.04]) rod(body, v(x, 10.1, z), v(0, 13.45, 0.85), 0.085, steel);
  cyl(body, 0, 12.7, 0.85, 0.105, 0.17, 5.25, cream);
  for (const [h, w] of [
    [12.15, 3.35],
    [13.45, 2.42],
    [14.68, 1.2],
  ]) {
    box(body, 0, h, 0.85, w, 0.11, 0.15, cream);
    rod(body, v(-w * 0.44, h, 0.85), v(0, h - 0.67, 0.85), 0.035, steel);
    rod(body, v(w * 0.44, h, 0.85), v(0, h - 0.67, 0.85), 0.035, steel);
  }
  for (const side of [-1, 1]) {
    rod(body, v(0, 14.9, 0.85), v(side * 2.7, 10.1, -1.42), 0.014, cable);
    rod(body, v(side * 2.55, 10, 2.75), v(side * 2.55, 12.12, 2.75), 0.034, cream);
  }
  const dome = add(body, new T.SphereGeometry(0.57, 12, 8), cream, -1.72, 10.76, 0.28);
  dome.scale.y = 1.06;
  cyl(body, -1.72, 10.37, 0.28, 0.38, 0.5, 0.48, steel);
  const radar = new T.Group();
  radar.position.set(0, 13.86, 0.85);
  ship.add(radar);
  box(radar, 0, 0.15, 0, 2.52, 0.23, 0.22, cream);
  cyl(radar, 0, 0, 0, 0.22, 0.2, 0.3, steel);
  const radar2 = new T.Group();
  radar2.position.set(1.8, 10.76, -0.25);
  ship.add(radar2);
  box(radar2, 0, 0.12, 0, 1.58, 0.19, 0.23, steel);
  cyl(body, 1.8, 10.42, -0.25, 0.1, 0.16, 0.74, cream);
  // Ensign and signal halyard pennants.
  rod(body, v(0, 3.29, -15.84), v(0, 6.2, -16.38), 0.044, cream);
  const ensign = box(body, 0, 5.73, -17.12, 0.035, 0.83, 1.47, red);
  ensign.rotation.x = -0.09;
  box(body, 0.024, 5.74, -17.12, 0.014, 0.16, 1.47, white);
  box(body, 0.026, 5.74, -16.85, 0.015, 0.81, 0.16, white);
  box(body, 0.036, 5.74, -17.12, 0.012, 0.072, 1.47, glass);
  box(body, 0.038, 5.74, -16.85, 0.012, 0.81, 0.075, glass);
  for (let k = 0; k < 3; k++) {
    const flag = add(
      body,
      new T.PlaneGeometry(0.61, 0.35),
      [amber, red, white][k],
      0.59,
      13.31 - k * 0.55,
      0.85,
    );
    flag.rotation.z = 0.1;
  }
  // Navigation lights and twin stabilized bow projectors.
  for (const s of [-1, 1]) {
    const nm = new T.MeshBasicMaterial({ color: s < 0 ? 0xff5744 : 0x8bf39c });
    add(body, new T.SphereGeometry(0.12, 8, 6), nm, s * 3.66, 9.59, 1.6);
  }
  const beams: T.Group[] = [];
  const beamMats: T.ShaderMaterial[] = [];
  for (const s of [-1, 1]) {
    const group = new T.Group();
    group.position.set(s * 2.53, 4.99, 11.23);
    ship.add(group);
    beams.push(group);
    cyl(body, s * 2.53, 4.18, 11.23, 0.18, 0.32, 1.51, steel);
    const hou = cyl(group, 0, 0, 0, 0.34, 0.38, 0.62, rim);
    hou.rotation.x = Math.PI / 2;
    const lens = cyl(group, 0, 0, 0.32, 0.28, 0.28, 0.035, lamp);
    lens.rotation.x = Math.PI / 2;
    const length = 30;
    const geo = new T.ConeGeometry(3.15, length, 30, 1, true);
    geo.translate(0, -length / 2, 0);
    geo.rotateX(-Math.PI / 2);
    const bm = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { power: { value: 0.035 } },
      vertexShader:
        'varying vec2 tuv;varying vec3 ray,norm;void main(){tuv=uv;vec4 p=modelViewMatrix*vec4(position,1.);ray=-p.xyz;norm=normalMatrix*normal;gl_Position=projectionMatrix*p;}',
      fragmentShader:
        'varying vec2 tuv;varying vec3 ray,norm;uniform float power;void main(){float chord=pow(abs(dot(normalize(ray),normalize(norm))),.9);gl_FragColor=vec4(.77,.86,1.,power*chord*pow(tuv.y,1.38));}',
    });
    beamMats.push(bm);
    add(group, geo, bm, 0, 0, 0.32);
    const spot = new T.SpotLight(0xd1e4ff, 0, 40, 0.16, 0.64, 1);
    spot.position.set(0, 0, 0.8);
    spot.target.position.set(0, 0, 29);
    group.add(spot, spot.target);
  }
  batch(body);
  batch(radar);
  batch(radar2);
  return {
    ship,
    update(t: number, night: number) {
      radar.rotation.y = t * 1.55;
      radar2.rotation.y = -t * 1.1;
      beams.forEach((b, i) => {
        b.rotation.y = (i ? 1 : -1) * (0.28 + 0.23 * Math.sin(t * 0.38 + i));
        b.rotation.x = 0.125 + 0.025 * Math.sin(t * 0.36 + i);
        beamMats[i].uniforms.power.value = 0.018 + night * 0.3;
        const s = b.children.find((c) => c instanceof T.SpotLight) as T.SpotLight;
        s.intensity = night * 115;
      });
    },
  };
}
