import * as T from 'three';
import { type Ink, ink, pigmentNames } from './palettes';
import type { Paint } from './shaders';

export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const pi = Math.PI, tau = 2 * pi;
let rng = 371291;
export function rand() {
  rng = (Math.imul(1664525, rng) + 1013904223) >>> 0;
  return rng / 4294967296;
}
const range = (a: number, b: number) => a + (b - a) * rand();
const pick = <E>(a: E[]) => a[Math.floor(rand() * a.length)];
const coast = (z: number) =>
  -7.1 + 3.7 * Math.sin((z + 18) * .114) + 7.6 * Math.exp(-((z + 13) ** 2) / 32) -
  5.6 * Math.exp(-((z + 33) ** 2) / 55) + .55 * Math.sin(z * .57);
export function trail(z: number) {
  return 1.45 + 1.6 * Math.sin(z * .13) + 4.35 * Math.exp(-((z + 13) ** 2) / 95) +
    .085 * Math.max(0, -z - 15);
}
export function land(x: number, z: number) {
  let edge = x - coast(z);
  return 2.85 + .44 * Math.sin(z * .119) + .33 * Math.sin(x * .2 + z * .075) +
    1.43 * Math.exp(-((z + 36) ** 2) / 68) + .052 * Math.min(24, Math.max(x - 8, 0)) +
    .15 * Math.sin(x * .66 + z * .32) + Math.min(0, edge - .85) * .52;
}
const seaY = -2.45;
const rockPads: { x: number; z: number; r: number; y: number; top: T.Vector3[] }[] = [];
const obstacles: { x: number; z: number; r: number; top: number }[] = [];
export function slideAroundProps(point: T.Vector3) {
  for (const o of obstacles) {
    if (point.y > o.top) continue;
    const dx = point.x - o.x, dz = point.z - o.z, len = Math.hypot(dx, dz), r = o.r + .22;
    if (len < r) {
      point.x = o.x + dx * r / Math.max(.0001, len);
      point.z = o.z + dz * r / Math.max(.0001, len);
    }
  }
}

export function ground(x: number, z: number) {
  if (z >= -56 && z < 54 && x >= coast(z) && x < 78) return land(x, z);
  let h = -20;
  for (const pad of rockPads) {
    const dx = x - pad.x, dz = z - pad.z;
    if (dx * dx + dz * dz > pad.r * pad.r) continue;
    for (let i = 0; i < pad.top.length; i++) {
      const a = pad.top[i],
        b = pad.top[(i + 1) % pad.top.length],
        ax = a.x - pad.x,
        az = a.z - pad.z,
        bx = b.x - pad.x,
        bz = b.z - pad.z;
      const area = ax * bz - az * bx, u = (dx * bz - dz * bx) / area, w = (ax * dz - az * dx) / area;
      if (u >= 0 && w >= 0 && u + w <= 1) {
        h = Math.max(h, pad.y + u * (a.y - pad.y) + w * (b.y - pad.y));
        break;
      }
    }
  }
  return h;
}
export function placeName(x: number, z: number) {
  return z < -27
    ? (x > 13 ? 'Windmill Rise' : 'Lantern Point')
    : x < coast(z) + .3
    ? 'The Stepping Stones'
    : 'The Western Cape';
}

export class Batch {
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  add(geometry: T.BufferGeometry, color: Ink, at: T.Vector3, s = TVectorOne, rot = new T.Quaternion()) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.applyMatrix4(new T.Matrix4().compose(at, rot, s));
    const a = g.getAttribute('position'), b = g.getAttribute('normal');
    for (let i = 0; i < a.count; i++) {
      this.p.push(a.getX(i), a.getY(i), a.getZ(i));
      this.n.push(b.getX(i), b.getY(i), b.getZ(i));
      this.c.push(ink[color]);
    }
    g.dispose();
    if (g !== geometry) geometry.dispose();
  }
  tri(a: T.Vector3, b: T.Vector3, c: T.Vector3, color: Ink) {
    const n = v().crossVectors(v().subVectors(b, a), v().subVectors(c, a)).normalize();
    this.p.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    for (let i = 0; i < 3; i++) {
      this.n.push(...n.toArray());
      this.c.push(ink[color]);
    }
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: Ink, rz = 0) {
    this.add(
      new T.BoxGeometry(w, h, d),
      color,
      v(x, y, z),
      TVectorOne,
      new T.Quaternion().setFromAxisAngle(v(0, 0, 1), rz),
    );
  }
  cyl(x: number, y: number, z: number, top: number, bot: number, h: number, color: Ink, n = 16) {
    this.add(new T.CylinderGeometry(top, bot, h, n), color, v(x, y, z));
  }
  ball(x: number, y: number, z: number, w: number, h: number, d: number, color: Ink, detail = 1) {
    this.add(new T.IcosahedronGeometry(1, detail), color, v(x, y, z), v(w, h, d));
  }
  rod(a: T.Vector3, b: T.Vector3, r: number, color: Ink, r2 = r, n = 7) {
    const axis = v().subVectors(b, a);
    this.add(
      new T.CylinderGeometry(r2, r, axis.length(), n),
      color,
      v().addVectors(a, b).multiplyScalar(.5),
      TVectorOne,
      new T.Quaternion().setFromUnitVectors(v(0, 1, 0), axis.normalize()),
    );
  }
  // Sample the actual triangle area. Companion cards inherit the prop's local transform,
  // including rotating sails and articulated limbs.
  coat(strokes: Strokes, coverage: number, firstVertex = 0) {
    const a = v(), ab = v(), ac = v(), normal = v(), tangent = v(), across = v(), at = v();
    for (let i = firstVertex * 3; i < this.p.length; i += 9) {
      a.fromArray(this.p, i);
      ab.fromArray(this.p, i + 3).sub(a);
      ac.fromArray(this.p, i + 6).sub(a);
      normal.crossVectors(ab, ac);
      const area = normal.length() * .5;
      if (area < .000001) continue;
      normal.normalize();
      const samples = Math.floor(area * coverage + rand()), pigment = pigmentNames[this.c[i / 3]];
      tangent.set(.88, .26, .39).addScaledVector(normal, -normal.dot(v(.88, .26, .39))).normalize();
      if (tangent.lengthSq() < .1) tangent.copy(ab).normalize();
      across.crossVectors(normal, tangent).normalize();
      for (let j = 0; j < samples; j++) {
        const f = Math.sqrt(rand()), t = rand();
        at.copy(a).addScaledVector(ab, f * (1 - t)).addScaledVector(ac, f * t).addScaledVector(
          normal,
          .003,
        );
        const len = Math.min(Math.sqrt(area) * .70, range(.54, 1.33) / Math.sqrt(coverage)),
          width = len * range(.16, .42);
        strokes.add(
          at.x,
          at.y,
          at.z,
          tangent.x * len,
          tangent.y * len,
          tangent.z * len,
          across.x * width,
          across.y * width,
          across.z * width,
          pigment,
        );
      }
    }
  }
  mesh(paint: Paint, coverage = 0) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aPig', new T.Float32BufferAttribute(this.c, 1));
    const mesh = new T.Mesh(g, paint.surface());
    if (coverage > 0) {
      const brushwork = new Strokes();
      this.coat(brushwork, coverage);
      if (brushwork.data.length) mesh.add(brushwork.mesh(paint));
    }
    return mesh;
  }
}
const TVectorOne = v(1, 1, 1);
export class Strokes {
  pos: number[] = [];
  ax: number[] = [];
  ac: number[] = [];
  data: number[] = [];
  add(
    x: number,
    y: number,
    z: number,
    tx: number,
    ty: number,
    tz: number,
    bx: number,
    by: number,
    bz: number,
    col: Ink,
    kind = 0,
  ) {
    this.pos.push(x, y, z);
    this.ax.push(tx, ty, tz);
    this.ac.push(bx, by, bz);
    this.data.push(ink[col], rand(), kind);
  }
  mesh(paint: Paint) {
    const g = new T.InstancedBufferGeometry();
    const shape = [
      [-.5, 0, .01],
      [-.31, -.29, 0],
      [.08, -.46, 0],
      [.39, -.27, 0],
      [.5, .02, .01],
      [.22, .32, 0],
      [-.13, .44, 0],
      [-.36, .23, 0],
      [-.04, .025, .15],
    ];
    g.setAttribute('position', new T.Float32BufferAttribute(shape.flat(), 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(shape.flatMap((p) => [p[0] + .5, p[1] + .5]), 2));
    g.setIndex(Array.from({ length: 8 }, (_, i) => [8, i, (i + 1) % 8]).flat());
    for (
      const [name, arr] of [['iP', this.pos], ['iT', this.ax], ['iB', this.ac], [
        'iData',
        this.data,
      ]] as const
    ) {
      g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(arr), 3));
    }
    g.instanceCount = this.data.length / 3;
    const m = new T.Mesh(g, paint.brushes);
    m.frustumCulled = false;
    return m;
  }
}
function terrain(b: Batch, s: Strokes) {
  const grid: T.Vector3[][] = [];
  const nz = 115, nx = 78;
  for (let j = 0; j <= nz; j++) {
    const row: T.Vector3[] = [];
    for (let i = 0; i <= nx; i++) {
      const z = -56 + 110 * j / nz + (j > 0 && j < nz ? range(-.24, .24) : 0),
        x = coast(z) + i * 1.2 + (i ? range(-.27, .27) : 0);
      row.push(v(x, land(x, z), z));
    }
    grid.push(row);
  }
  function facet(a: T.Vector3, c: T.Vector3, d: T.Vector3) {
    const x = (a.x + c.x + d.x) / 3, z = (a.z + c.z + d.z) / 3, q = Math.abs(x - trail(z));
    b.tri(a, c, d, q < 1.23 + .18 * Math.sin(z * .7) ? 'path' : 'turf');
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = grid[j][i], q = grid[j + 1][i], c = grid[j][i + 1], d = grid[j + 1][i + 1];
      facet(a, q, c);
      facet(c, q, d);
    }
  }
  const rockRings: T.Vector3[][] = [];
  for (let j = 0; j <= nz; j++) {
    const a = grid[j][0], fissure = .2 + .25 * Math.sin(a.z * 2.35) + .12 * Math.sin(a.z * 3.7);
    rockRings.push(
      [0, .19, .28, .54, .63, .84, 1].map((t, k) =>
        v(
          a.x - t * .81 - (k % 2 ? .22 : 0) -
            Math.sin(t * pi) * fissure,
          a.y + (seaY - .6 - a.y) * t + .10 * Math.sin(a.z * 1.15 + k * .27) * Math.sin(t * pi),
          a.z,
        )
      ),
    );
  }
  for (let j = 0; j < nz; j++) {
    for (let k = 0; k < 6; k++) {
      const a = rockRings[j][k],
        d = rockRings[j + 1][k],
        A = rockRings[j][k + 1],
        D = rockRings[j + 1][k + 1];
      const col: Ink = k === 0 ? 'cliffLight' : k === 5 ? 'cliffDark' : 'cliff';
      b.tri(a, A, d, col);
      b.tri(A, D, d, col);
      for (let q = 0; q < 17; q++) {
        const f = rand(),
          h = rand(),
          pos = v().lerpVectors(v().lerpVectors(a, d, f), v().lerpVectors(A, D, f), h),
          t = v().subVectors(d, a).normalize().multiplyScalar(range(.20, .63));
        s.add(
          pos.x - .025,
          pos.y,
          pos.z,
          t.x,
          t.y + .039,
          t.z,
          -.014,
          range(.03, .095),
          .016,
          rand() < .68 ? col : 'cliff',
        );
      }
    }
  }
  for (let i = 0; i < nx; i++) {
    const a = grid[0][i], d = grid[0][i + 1];
    b.tri(a, d, v(a.x, -3, a.z), 'cliff');
    b.tri(d, v(d.x, -3, d.z), v(a.x, -3, a.z), 'cliffDark');
  }
  for (let i = 0; i < 31000; i++) {
    const z = range(-55, 30), x = coast(z) + range(.05, 48), path = Math.abs(x - trail(z));
    const h = land(x, z);
    let dx = range(.17, .75), dz = range(-.15, .71);
    const pathStroke = path < 1.34 + range(-.32, .32);
    if (pathStroke) {
      dx = range(-.22, .31);
      dz = range(.12, .68);
    }
    const col: Ink = pathStroke
      ? pick(['path', 'path', 'pathLight', 'path'])
      : pick(['grass', 'grass', 'turf', 'stalk', 'wheat']);
    const w = pathStroke ? range(.035, .132) : range(.04, .18), len = Math.hypot(dx, dz);
    s.add(
      x,
      h + range(.019, .053),
      z,
      dx,
      land(x + dx / 2, z + dz / 2) - land(x - dx / 2, z - dz / 2),
      dz,
      -dz / len * w,
      .015,
      dx / len * w,
      col,
    );
  }
  // Low, rounded chips collect along the irregular edges of the worn trail.
  for (let i = 0; i < 320; i++) {
    const z = range(-47, 21), x = trail(z) + (rand() < .5 ? -1 : 1) * range(.55, 1.64);
    const r = range(.028, .106), y = land(x, z);
    b.ball(x, y + .018, z, r * 1.53, r * .5, r, rand() < .7 ? 'pathLight' : 'cliffLight', 0);
    s.add(x, y + r * .47 + .012, z, r * 1.5, .011, r * .3, -r * .12, 0, r * .55, 'pathLight');
  }
  // Wheat stalks and their overlapping grain heads follow the same wind and footfall field.
  for (let i = 0; i < 24700; i++) {
    const z = range(-50, 22), x = coast(z) + range(.43, 37);
    if (Math.abs(x - trail(z)) < range(1.2, 2.05)) continue;
    const y = land(x, z),
      height = range(.21, .91) * (.92 + .22 * Math.sin(z * .45 + x * .24)),
      lean = range(.12, .39);
    s.add(
      x + lean * .5,
      y + height * .52,
      z,
      lean,
      height,
      range(-.12, .12),
      range(.017, .041),
      -.022,
      .013,
      pick(['stalk', 'grass', 'wheat']),
      2,
    );
    if (rand() < .64) {
      const c: Ink = pick(['wheat', 'wheatLight', 'stalk']);
      s.add(
        x + lean * .98,
        y + height * .94,
        z,
        lean * .69,
        height * .37,
        .023,
        .065,
        -.023,
        .021,
        c,
        2,
      );
      if (rand() < .56) {
        s.add(
          x + lean * .85 - .026,
          y + height * .88,
          z,
          -.065,
          .16,
          .018,
          .043,
          .018,
          .004,
          'wheatLight',
          2,
        );
      }
    }
  }
  // Denser ears along the trail show the alternate pairs of grain on each stalk.
  for (let i = 0; i < 2700; i++) {
    const z = range(-39, 18), side = rand() < .5 ? -1 : 1, x = trail(z) + side * range(1.63, 7.8);
    if (x < coast(z) + .4) continue;
    const y = land(x, z), h = range(.48, .93), lean = range(.09, .31);
    s.add(x + lean * .45, y + h * .48, z, lean, h, .025, .023, 0, .012, 'stalk', 2);
    for (let k = 0; k < 7; k++) {
      const t = k / 7, sign = k % 2 ? 1 : -1;
      s.add(
        x + lean * (.85 + .63 * t) + .027 * sign,
        y + h * (.87 + t * .30),
        z + .01,
        .09 * sign + .035,
        .145 * (1 - t * .38),
        .012,
        .053,
        -.018 * sign,
        .018,
        k % 3 ? 'wheat' : 'wheatLight',
        2,
      );
    }
  }
  // Cup-shaped poppies gather in patches on both verges of the path.
  for (let patch = 0; patch < 110; patch++) {
    const zz = range(-41, 17),
      xx = trail(zz) + (rand() < .53 ? -1 : 1) * range(1.85, 12),
      cream = rand() < .19;
    for (let i = 0; i < 13; i++) {
      const x = xx + range(-1.1, 1.1), z = zz + range(-1.2, 1.2);
      if (x < coast(z) + .28 || Math.abs(x - trail(z)) < 1.29) continue;
      const y = land(x, z),
        h = range(.34, .77),
        r = range(.05, .098),
        col: Ink = cream ? 'cloudLight' : 'flower';
      s.add(x + .035, y + h * .50, z, .07, h, .016, .018, 0, .009, 'pine', 2);
      s.add(x + .02, y + h * .39, z, -.092, .135, .026, .037, .025, .009, 'grass', 2);
      for (let k = 0; k < 5; k++) {
        const a = k * tau / 5;
        const dx = Math.cos(a), dz = Math.sin(a);
        s.add(
          x + .07 + dx * r * .48,
          y + h + .013,
          z + .008 + dz * r * .48,
          dx * r * 1.39,
          r * .85,
          dz * r * 1.39,
          -dz * r * 1.47,
          .022,
          dx * r * 1.47,
          col,
          2,
        );
      }
      s.add(
        x + .07,
        y + h + .034,
        z + .008,
        .034,
        .015,
        .018,
        -.015,
        .004,
        .029,
        cream ? 'wheat' : 'bark',
        2,
      );
    }
  }
}
function ocean(scene: T.Scene, p: Paint, b: Batch, s: Strokes) {
  const g = new T.PlaneGeometry(410, 370, 210, 205);
  g.rotateX(-pi / 2);
  g.translate(0, seaY, -20);
  g.setAttribute('aPig', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  scene.add(new T.Mesh(g, p.surface(ink.sea, true)));
  for (let i = 0; i < 38000; i++) {
    let x = range(-118, 71), z = range(-118, 48);
    if (i < 16500) {
      x = range(-40, 20);
      z = range(-58, 16);
    }
    const w = range(.27, 2.45),
      f = Math.sin(z * .65 + .68 * Math.sin(x * .41) + x * .22) + .46 * Math.sin(x * .65 - z * .67);
    let col: Ink = f > .83
      ? pick(['seaLight', 'seaLight', 'foam'])
      : f < -.3
      ? pick(['sea', 'seaDeep', 'sea'])
      : pick(['seaLight', 'sea', 'sea']);
    if (x < 0 && Math.abs(x - (z - 14) * .44) < 3 + (-z) * .055 && rand() < .46) {
      col = pick(['glint', 'glint', 'foam']);
    }
    s.add(
      x,
      seaY + range(.05, .14),
      z,
      w,
      .026,
      range(-.35, .43) * w,
      .04,
      .026,
      range(.07, .42),
      col,
      1,
    );
  }
  // Broken arcs of creamy surf curl around the base of the headland.
  for (let i = 0; i < 4600; i++) {
    const z = range(-57, 31), off = range(.35, 7.4), x = coast(z) - off;
    const band = Math.sin(off * 2.5 + Math.sin(z * .69) + .3 * Math.sin(z * 2.));
    if (band < .25 && off > 1.8) continue;
    s.add(
      x,
      seaY + range(.12, .25),
      z,
      range(.24, 1.36),
      .045,
      range(-.37, .38),
      .015,
      .026,
      range(.08, .28),
      pick(['foam', 'seaLight', 'foam', 'glint']),
      1,
    );
  }
  const stacks = [
    [-12, -20, 2.2, -.47],
    [-17, -24, 1.5, -1.0],
    [-22, -31, 2.1, -.52],
    [-8, -36, 2.7, .2],
    [-24, -11, 1.22, -1.1],
    [-28, -41, 3.1, .13],
    [-35, -45, 1.24, -.9],
    [-15, 2, .9, -1.55],
  ];
  for (let i = 0; i < 7; i++) {
    const z = -7.8 - i * 1.18, x = coast(-7.8) - .3 - i * 1.38;
    stacks.push([x, z, i === 6 ? 2.2 : .83, i < 3 ? 2.32 - i * .22 : 1.73 + (i - 3) * .11]);
  }
  for (let id = 0; id < stacks.length; id++) {
    const [x, z, r, h] = stacks[id], step = id >= 8, n = 13, angle = rand() * tau;

    const radius = Array.from({ length: n }, () => range(.80, 1.14));
    const crowns = Array.from({ length: n }, () => step ? range(-.12, .03) : range(-.43, .14));
    const levels = [0, .20, .27, .55, .65, .84, 1], sizes = [1.41, 1.21, 1.28, 1.05, 1.115, .95, .74];
    const rings = levels.map((f, j) =>
      Array.from({ length: n }, (_, k) => {
        const a = angle + tau * k / n,
          rr = r * radius[k] * sizes[j] * (1 + .06 * Math.sin(a * 3 + j * .83));
        return v(
          x + Math.cos(a) * rr + (f - .5) * .23,
          seaY - .48 + (h - seaY + .48) * f + crowns[k] * f + .07 * Math.sin(a * 2 + j) * f,
          z + Math.sin(a) * rr * .91,
        );
      })
    );
    rockPads.push({ x: x - .07, z, r: r * 1.4, y: h + .04, top: rings[6] });
    for (let k = 0; k < n; k++) {
      const K = (k + 1) % n, cap = rings[6][k], next = rings[6][K];
      b.tri(next, cap, v(x - .07, h + .04, z), 'cliffLight');
      for (let j = 0; j < 6; j++) {
        const low = rings[j][k], hi = rings[j + 1][k], low2 = rings[j][K], hi2 = rings[j + 1][K];
        const col: Ink = j < 1 ? 'cliffDark' : j === 5 ? 'cliffLight' : 'cliff';
        b.tri(low, hi, low2, col);
        b.tri(hi, hi2, low2, col);
        const tangent = v().subVectors(hi2, hi).normalize(), up = v().subVectors(hi, low).normalize();
        for (let t = 0; t < 11; t++) {
          const u = rand(),
            f = rand(),
            q = v().lerpVectors(v().lerpVectors(low, low2, u), v().lerpVectors(hi, hi2, u), f);
          const normal = v().crossVectors(up, tangent).normalize();
          q.addScaledVector(normal, .013);
          const len = range(.18, .59) * Math.min(1, r), width = range(.027, .084);
          s.add(
            q.x,
            q.y,
            q.z,
            tangent.x * len,
            tangent.y * len + .018,
            tangent.z * len,
            up.x * width,
            up.y * width,
            up.z * width,
            rand() < .81 ? col : 'cliff',
          );
        }
      }
      for (let t = 0; t < 10; t++) {
        const q = v().lerpVectors(cap, next, rand()).lerp(v(x, h + .04, z), rand());
        s.add(
          q.x,
          q.y + .018,
          q.z,
          range(.15, .44),
          .009,
          .09,
          .009,
          .013,
          range(.045, .13),
          'cliffLight',
        );
      }
    }
    for (let j = 0; j < 255; j++) {
      const a = range(0, tau), rr = r * range(1.17, 1.85);
      s.add(
        x + rr * Math.cos(a),
        seaY + range(.14, .24),
        z + rr * Math.sin(a),
        -.83 * Math.sin(a),
        .026,
        .83 * Math.cos(a),
        Math.cos(a) * .19,
        .017,
        Math.sin(a) * .19,
        pick(['foam', 'seaLight', 'foam']),
        1,
      );
    }
  }
  // Offshore breakers are successive broken ribbons. Their ridges share the moving water height field.
  for (let group = 0; group < 105; group++) {
    const x = range(-75, -7),
      z = range(-80, 15),
      span = range(2.7, 7.8),
      slope = range(-.25, .21),
      phase = range(0, tau);
    for (let j = 0; j < 48; j++) {
      const t = range(-1, 1),
        dx = t * span,
        dz = slope * dx + .46 * Math.sin(t * 3.4 + phase) + .09 * dx * dx / span;
      const edge = t * t, foam = rand() < .35 * (1 - edge);
      s.add(
        x + dx,
        seaY + range(.105, .22),
        z + dz + range(-.23, .23),
        range(.28, .96),
        .033,
        slope * .46 + .11 * Math.sin(t * 3.4 + phase),
        .02,
        .026,
        range(.06, .25),
        foam ? 'foam' : 'seaLight',
        1,
      );
    }
  }
}
function sky(scene: T.Scene, p: Paint, s: Strokes) {
  const dome = new T.Mesh(new T.SphereGeometry(260, 88, 52), p.sky);
  dome.renderOrder = -3;
  scene.add(dome);
  function mark(a: number, e: number, angle: number, l: number, w: number, col: Ink, k = 3) {
    const r = 244 - range(0, 2.6),
      ce = Math.cos(e),
      se = Math.sin(e),
      sa = Math.sin(a),
      ca = Math.cos(a),
      dx = v(ca, 0, sa),
      dy = v(-sa * se, ce, ca * se),
      t = dx.clone().multiplyScalar(Math.cos(angle)).addScaledVector(dy, Math.sin(angle)).multiplyScalar(
        l,
      ),
      b = dy.multiplyScalar(Math.cos(angle)).addScaledVector(dx, -Math.sin(angle)).multiplyScalar(w);
    s.add(r * sa * ce, r * se, -r * ca * ce, t.x, t.y, t.z, b.x, b.y, b.z, col, k);
  }
  for (let i = 0; i < 23500; i++) {
    let a = range(-pi, pi), e = range(.02, 1.38);
    if (i < 13500) {
      a = range(-1.45, 1.45);
      e = range(-.005, .85);
    }
    const stream = e - .035 * Math.sin(a * 8 + e * 9) - .037 * Math.sin(a * 3 - e * 10);
    const band = Math.sin(stream * 78 + 2.2 * Math.sin(a * 3.4));
    const col: Ink = band > .3
      ? pick(['cloudLight', 'haze', 'cloudLight'])
      : pick(['sky', 'cloud', 'haze']);
    mark(
      a,
      e,
      .20 * Math.cos(a * 8 + e * 9) + .17 * Math.cos(a * 3 - e * 10),
      range(1.1, 7.6),
      range(.17, .79),
      col,
    );
  }
  // Interleaved filaments spiral around broad sky eddies, all on the dome surface.
  for (
    const [cx, cy, rx, ry] of [[.095, .204, .33, .081], [-.91, .182, .32, .083], [1.43, .32, .46, .11], [
      -2.5,
      .42,
      .5,
      .18,
    ]]
  ) {
    for (let i = 0; i < 2900; i++) {
      const t = range(0, pi * 3.65),
        r = .03 + t / (pi * 3.65) + range(-.086, .086),
        a = cx + Math.cos(t) * rx * r,
        e = cy + Math.sin(t) * ry * r + .055 * (a - cx);
      mark(
        a,
        e,
        Math.atan2(
          ry * (Math.cos(t) * r + .09 * Math.sin(t)),
          rx * (-Math.sin(t) * r + .09 * Math.cos(t)),
        ),
        range(1.45, 5.9),
        range(.24, .97),
        pick(['cloud', 'haze', 'cloudLight', 'cloudLight']),
        7,
      );
    }
  }
  for (let i = 0; i < 1650; i++) {
    const a = range(0, tau),
      r = pick([.054, .072, .094, .122]) + range(-.006, .006) + .004 * Math.sin(a * 3.1);
    mark(
      -.4145 + Math.cos(a) * r,
      .1597 + Math.sin(a) * r,
      Math.atan2(Math.cos(a), -Math.sin(a)),
      range(.8, 2.45),
      range(.18, .61),
      pick(['sun', 'cloudLight', 'horizon']),
      4,
    );
  }
}
function cypress(b: Batch, s: Strokes, x: number, z: number, h: number, w: number) {
  const y = land(x, z);
  const sway = range(-.4, .42);
  obstacles.push({ x, z, r: w * .19, top: y + h });
  b.rod(v(x, y - .12, z), v(x + sway * .45, y + h * .75, z), w * .21, 'bark', w * .09, 9);
  for (let j = 0; j < 3; j++) {
    const side = j % 2 ? 1 : -1;
    b.rod(
      v(x, y + h * (.17 + j * .09), z),
      v(x + side * w * .72, y + h * (.43 + j * .08), z + .06),
      w * .105,
      'bark',
      .045,
    );
  }
  for (let l = 0; l < 5; l++) {
    const angle = l * 2.4,
      off = l ? w * range(.35, .62) : 0,
      cx = x + Math.cos(angle) * off,
      cz = z + Math.sin(angle) * off,
      ht = h * (l ? range(.55, .88) : 1),
      low = h * (l ? range(.18, .39) : .21),
      rad = w * (l ? .48 : .78),
      rings: T.Vector3[][] = [];
    const radius = (t: number) =>
      rad * (.10 + .91 * Math.pow(Math.max(.001, Math.sin(pi * t ** .83)), .72)) * (1 - .23 * t) *
      (1 + .082 * Math.sin(t * 23 + l));
    for (let j = 0; j <= 8; j++) {
      const t = j / 8, r = radius(t), row: T.Vector3[] = [];
      for (let k = 0; k < 8; k++) {
        const a = k * tau / 8 + .17 * Math.sin(j);
        row.push(
          v(
            cx + sway * t * t + .23 * Math.sin(t * 5 + l) * t + Math.cos(a) * r,
            y + low + (ht - low) * t,
            cz + Math.sin(a) * r,
          ),
        );
      }
      rings.push(row);
    }
    for (let j = 0; j < 8; j++) {
      for (let k = 0; k < 8; k++) {
        const n = (k + 1) % 8;
        b.tri(rings[j][k], rings[j + 1][k], rings[j][n], k > 3 ? 'pine' : 'pineDark');
        b.tri(rings[j][n], rings[j + 1][k], rings[j + 1][n], k > 3 ? 'pine' : 'pineDark');
      }
    }
    for (let j = 0; j < Math.ceil(65 * h / 5); j++) {
      const t = rand(), a = range(0, tau), r = radius(t) * range(.98, 1.17);
      s.add(
        cx + sway * t * t + .23 * Math.sin(t * 5 + l) * t + Math.cos(a) * r,
        y + low + t * (ht - low),
        cz + Math.sin(a) * r,
        Math.cos(a + .65) * .17 + .08,
        range(.2, .68) * h / 6,
        Math.sin(a + .65) * .16,
        Math.sin(a) * .2,
        .024,
        -Math.cos(a) * .2,
        Math.cos(a) < -.35
          ? pick(['pine', 'pineLight', 'pine'])
          : pick(['pine', 'pineDark', 'pineDark']),
        0,
      );
    }
  }
}
function roof(b: Batch, x: number, y: number, z: number, w: number, h: number, d: number, col: Ink) {
  const a = v(x - w, y, z + d),
    c = v(x + w, y, z + d),
    A = v(x - w, y, z - d),
    C = v(x + w, y, z - d),
    m = v(x, y + h, z + d),
    M = v(x, y + h, z - d);
  b.tri(a, m, c, 'plaster');
  b.tri(A, C, M, 'plaster');
  b.tri(a, A, m, col);
  b.tri(A, M, m, col);
  b.tri(c, m, C, col);
  b.tri(C, m, M, col);
}
function cottage(b: Batch, x: number, z: number, scale: number) {
  const y = land(x, z), w = 1.75 * scale, d = 1.25 * scale, h = 1.7 * scale;
  obstacles.push({ x, z, r: d, top: y + h + .6 });
  b.box(x, y + h / 2, z, w * 2, h, d * 2, 'plaster');
  roof(b, x, y + h, z, w + .15, .83 * scale, d + .17, 'slate');
  b.box(x - .55 * scale, y + .64 * scale, z + d + .025, .55 * scale, 1.27 * scale, .05, 'red');
  for (const dx of [.47, 1.08]) {
    b.box(x + dx * scale, y + .93 * scale, z + d + .04, .38 * scale, .56 * scale, .05, 'slate');
    b.box(x + dx * scale, y + .94 * scale, z + d + .079, .036, .56 * scale, .02, 'pathLight');
  }
  b.box(
    x + w * .55,
    y + h + .64 * scale,
    z - .45 * scale,
    .39 * scale,
    .93 * scale,
    .4 * scale,
    'cliff',
  );
}
function lighthouse(b: Batch, s: Strokes) {
  const x = 3.75, z = -35.8, y = land(x, z), h = 10.1;
  obstacles.push({ x, z, r: 1.38, top: y + h + 1 });
  const rad = (t: number) => 1.39 - .52 * t;
  const levels = [0, .09, .32, .49, .74, .90, 1];
  for (let j = 1; j < levels.length; j++) {
    const a = levels[j - 1], c = levels[j], col: Ink = j === 3 || j === 5 ? 'red' : 'plaster';
    b.cyl(x, y + h * (a + c) / 2, z, rad(c), rad(a), h * (c - a), col, 36);
    for (let k = 0; k < 190; k++) {
      const t = range(a, c), ang = range(0, tau), rr = rad(t) + .015;
      s.add(
        x + Math.cos(ang) * rr,
        y + h * t,
        z + Math.sin(ang) * rr,
        -Math.sin(ang) * range(.17, .38),
        .045,
        Math.cos(ang) * .26,
        .007,
        range(.042, .13),
        .007,
        rand() < .88 ? col : col === 'red' ? 'flower' : 'pathLight',
      );
    }
  }
  b.cyl(x, y + .13, z, 1.55, 1.62, .3, 'cliffLight', 32);
  b.box(x, y + .81, z + 1.38, .70, 1.57, .11, 'slate');
  b.box(x, y + .72, z + 1.45, .52, 1.38, .04, 'bark');
  for (const t of [.25, .55, .82]) {
    const xx = t === .55 ? -.4 : .05, zz = z + Math.sqrt(rad(t) ** 2 - xx ** 2);
    b.box(x + xx, y + h * t, zz + .012, .31, .72, .085, 'slate');
    b.box(x + xx, y + h * t - .37, zz + .064, .42, .09, .13, 'pathLight');
  }
  b.cyl(x, y + h - .13, z, 1.32, .94, .32, 'plaster', 36);
  b.cyl(x, y + h + .07, z, 1.45, 1.42, .16, 'slate', 36);
  for (let k = 0; k < 20; k++) {
    const a = k * tau / 20,
      A = (k + 1) * tau / 20,
      xx = x + Math.cos(a) * 1.34,
      zz = z + Math.sin(a) * 1.34;
    b.rod(v(xx, y + h + .08, zz), v(xx, y + h + .67, zz), .034, 'slate');
    for (const l of [.41, .67]) {
      b.rod(
        v(xx, y + h + l, zz),
        v(x + Math.cos(A) * 1.34, y + h + l, z + Math.sin(A) * 1.34),
        .026,
        'slate',
      );
    }
  }
  b.cyl(x, y + h + .89, z, .75, .8, 1.58, 'brass', 12);
  for (let k = 0; k < 10; k++) {
    const a = k * tau / 10;
    b.rod(
      v(x + .81 * Math.cos(a), y + h + .17, z + .81 * Math.sin(a)),
      v(x + .81 * Math.cos(a), y + h + 1.73, z + .81 * Math.sin(a)),
      .062,
      'slate',
    );
  }
  b.cyl(x, y + h + .94, z, .825, .825, .085, 'slate', 14);
  b.cyl(x, y + h + 1.72, z, 1.07, .96, .17, 'slate', 22);
  b.cyl(x, y + h + 2.13, z, .08, 1.13, .78, 'red', 22);
  b.ball(x, y + h + 2.56, z, .13, .18, .13, 'brass');
  b.rod(v(x, y + h + 2.56, z), v(x, y + h + 2.94, z), .045, 'slate', .012);
  cottage(b, x + 3.03, z + 1.2, .78);
  return v(x, y + h + 1.01, z);
}
function windmill(b: Batch, s: Strokes, p: Paint) {
  const x = 16.9, z = -32.8, y = land(x, z), h = 4.6;
  obstacles.push({ x, z, r: 1.8, top: y + h + 1 });
  b.cyl(x, y + h * .5, z, 1.26, 1.85, h, 'cliffLight', 20);
  b.cyl(x, y + h + .74, z, .10, 1.64, 1.65, 'slate', 14);
  b.box(x + .48, y + .8, z + 1.66, .68, 1.52, .08, 'bark');
  b.box(x - .36, y + 2.86, z + 1.51, .44, .59, .07, 'slate');
  for (let i = 0; i < 720; i++) {
    const a = range(0, tau), t = rand(), r = 1.86 - .6 * t;
    s.add(
      x + r * Math.cos(a),
      y + h * t,
      z + r * Math.sin(a),
      -Math.sin(a) * .37,
      .035,
      Math.cos(a) * .37,
      .014,
      .105,
      .014,
      pick(['cliffLight', 'path', 'pathLight']),
    );
  }
  const blade = new Batch();
  for (let j = 0; j < 4; j++) {
    const a = j * pi / 2,
      pt = (r: number, o: number, z = 0) =>
        v(Math.sin(a) * r + Math.cos(a) * o, Math.cos(a) * r - Math.sin(a) * o, z);
    blade.rod(pt(-.16, 0), pt(3.65, 0), .084, 'bark', .045);
    blade.rod(pt(.94, .61), pt(3.65, .70), .041, 'bark', .035);
    for (let i = 0; i < 7; i++) {
      const r = 1 + i * .43;
      blade.rod(pt(r, -.07, .05), pt(r, .73, .05), .027, 'bark');
      if (i > 0) {
        const c: Ink = i % 3 ? 'plaster' : 'pathLight';
        blade.tri(pt(r - .4, .06), pt(r, .06), pt(r, .65), c);
        blade.tri(pt(r - .4, .06), pt(r, .65), pt(r - .4, .65), c);
      }
    }
  }
  blade.ball(0, 0, .08, .36, .36, .27, 'slate');
  const mesh = blade.mesh(p, 53);
  mesh.position.set(x, y + 4.3, z + 1.47);
  mesh.rotation.z = .59;
  return mesh;
}
function distant(b: Batch, s: Strokes) {
  const islands = [[-139, -165, 67, 9], [-65, -153, 37, 4.7], [103, -145, 67, 12], [-90, -98, 33, 5.4], [
    -48,
    -107,
    15.4,
    3.4,
  ], [69, -94, 44, 7.9]];
  for (const [cx, z, w, h] of islands) {
    let prev: T.Vector3[] | null = null;
    for (let i = 0; i <= 64; i++) {
      const t = i / 64, x = cx + (t - .5) * w * 2;
      const spine = Math.pow(Math.max(0, Math.sin(t * pi)), .76) * h *
        (.80 + .18 * Math.sin(t * 16 + .6) + .09 * Math.sin(t * 43));
      const head = seaY + spine + .18 * rand(), low = seaY + spine * (.32 + .17 * Math.sin(t * 12));
      const row = [
        v(x, head - .06, z),
        v(x + .2, low, z + 4 + 1.9 * Math.sin(t * 9)),
        v(x + .1, seaY - .16, z + 6.5 + 1.5 * Math.sin(t * 14)),
      ];
      if (prev) {
        for (let k = 0; k < 2; k++) {
          const col: Ink = k === 0 ? 'farLight' : 'far';
          b.tri(prev[k], prev[k + 1], row[k], col);
          b.tri(row[k], prev[k + 1], row[k + 1], col);
        }
      }
      for (let q = 0; q < 7; q++) {
        const f = rand(), a = v().lerpVectors(row[0], row[1], f);
        s.add(
          a.x + range(-.3, .3),
          a.y + .06,
          a.z + .07,
          range(.4, 1.4),
          -.11,
          .08,
          .03,
          .12,
          .086,
          rand() < .6 ? 'farLight' : 'far',
        );
      }
      prev = row;
    }
  }
}
export function buildWorld(p: Paint) {
  rng = 371291;
  rockPads.length = 0;
  obstacles.length = 0;
  const scene = new T.Scene(), b = new Batch(), s = new Strokes();
  scene.background = new T.Color('#1b292e');
  sky(scene, p, s);
  ocean(scene, p, b, s);
  terrain(b, s);
  distant(b, s);
  const firstPropVertex = b.c.length;
  const beacon = lighthouse(b, s), mill = windmill(b, s, p);
  p.shadows.silhouette(beacon.x, beacon.z, 1.3, 12);
  p.shadows.silhouette(16.9, -32.8, 1.6, 6.1);
  cottage(b, 21.4, -35.5, .82);
  cottage(b, 24.7, -38, .68);
  for (
    const [x, z, h, w] of [
      [9.9, -24, 5.5, .83],
      [11.3, -25.6, 6.9, .9],
      [13, -27, 4.8, .74],
      [-4.1, -35.2, 3.75, .58],
      [-2.8, -37, 4.67, .69],
      [24, -15, 7.1, .98],
      [25.8, -17, 5.5, .83],
      [10.6, 8, 6.6, 1],
      [11.7, 6.7, 5.45, .83],
      [27, -43, 5.67, .87],
      [29.4, -42, 6.2, .9],
      [18, -51, 4.7, .8],
      [18.9, -53, 4.2, .75],
      [31, 5, 7.2, 1.1],
      [-1.2, -31.8, 2.96, .58],
    ]
  ) {
    cypress(b, s, x, z, h, w);
    p.shadows.silhouette(x, z, w, h);
  }
  // Weathered split-rail fencing traces the landward side of the footpath.
  for (const [start, end, side] of [[-30, -16, -1], [-9, 1, 1], [8, 16, -1]]) {
    let prev: T.Vector3 | undefined;
    for (let z = start; z <= end; z += 2.15) {
      let x = trail(z) + side * 2.4;
      if (x < coast(z) + .4) continue;
      const a = v(x, land(x, z), z), t = a.clone().add(v(.07, .94, .04));
      b.rod(a, t, .075, 'bark', .063, 5);
      if (prev) {
        for (const h of [.42, .76]) {
          b.rod(prev.clone().add(v(.04, h, 0)), a.clone().add(v(.04, h, 0)), .045, 'bark', .051, 5);
        }
      }
      prev = a;
    }
  }
  b.coat(s, 17, firstPropVertex);
  scene.add(b.mesh(p), mill);
  const strokes = s.mesh(p);
  scene.add(strokes);
  p.u.uTower.value.copy(beacon);
  return { scene, mill, beacon };
}
