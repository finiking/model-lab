import * as T from 'three';
import { TAU, PHI, GOLD, smooth, seeded, clamp, contraction } from './math.js';
import { milk, iris, violet } from './surface.js';
const at = new T.Vector3(),
  normal = new T.Vector3(),
  tangent = new T.Vector3(),
  side = new T.Vector3();
const col = new T.Color(),
  plum = new T.Color('#9756b0'),
  poreRoot = new T.Color('#d9c5ad');
function poreGeometry() {
  // Open lumen with a recessed inner wall and a slightly flared, wet lip.
  const profiles = [
      [0.82, -0.07],
      [0.87, 0.2],
      [1, 0.52],
      [0.8, 0.66],
      [0.55, 0.53],
      [0.48, 0.03],
    ],
    verts = [],
    colors = [],
    ix = [];
  const sides = 9;
  profiles.forEach(([rad, y], i) => {
    for (let j = 0; j <= sides; j++) {
      const th = (j * TAU) / sides;
      verts.push(rad * Math.cos(th), y, rad * Math.sin(th));
      col
        .set(i === 5 ? '#865e83' : i === 4 ? '#d2bcd1' : i === 0 ? '#dfd4ce' : '#fff8f0')
        .toArray(colors, colors.length);
      if (i < profiles.length - 1 && j < sides) {
        const a = i * (sides + 1) + j,
          b = a + 1,
          c = a + sides + 1,
          d = c + 1;
        ix.push(a, c, b, b, c, d);
      }
    }
  });
  const g = new T.BufferGeometry();
  g.setIndex(ix);
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
export class Details {
  constructor(field, seed) {
    this.field = field;
    this.seed = seed;
    this.batches = [];
  }
  batch(name, geo, mat, count, stage, kind, make) {
    const mesh = new T.InstancedMesh(geo, mat, count);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const data = new Float32Array(count * 4),
      rand = seeded(this.seed + this.batches.length * 15511),
      c = new T.Color();
    for (let i = 0; i < count; i++) {
      const [u, th, len, phase] = make(i, rand, c);
      data.set([u, th, len, phase], i * 4);
      mesh.setColorAt(i, c);
    }
    this.batches.push({ name, mesh, data, kind, stage });
    return mesh;
  }
  pores(m) {
    const count = 3600;
    this.batch('管口', poreGeometry(), m.pore, count, 2, 'pore', (i, r, c) => {
      const u = Math.acos(1 - (i / count) * (1 - Math.cos(PHI))) / PHI,
        th = (i * GOLD) % TAU;
      c.copy(poreRoot)
        .lerp(milk, 0.75 - 0.4 * u)
        .lerp(plum, 0.54 * smooth(0.7, 1, u));
      return [u, th, 0.0205 * (0.4 + 0.6 * u) * (0.86 + 0.28 * r()), r() * TAU];
    });
  }
  terminals(m, ends) {
    const pieces = [];
    for (const e of ends) for (let j = 0; j < e.beads; j++) pieces.push([e, j]);
    this.batch(
      '末梢珠',
      new T.SphereGeometry(1, 8, 5),
      m.glass,
      pieces.length,
      3,
      'bead',
      (i, r, c) => {
        const [e, j] = pieces[i],
          s = j / (e.beads - 1);
        c.copy(iris).lerp(violet, 0.32 + 0.48 * s);
        return [e.base + 0.32 + 0.68 * s, e.phase, 0.005 + 0.005 * s + 0.003 * r(), 0];
      },
    );
  }
  micro(m, count = 14400) {
    const pores = this.batches[0].data,
      buckets = new Map();
    const key = (row, col) => row * 160 + (((col % 160) + 160) % 160);
    for (let i = 0; i < pores.length; i += 4) {
      const id = key(Math.floor(pores[i] * 60), Math.floor((pores[i + 1] / TAU) * 160));
      if (!buckets.has(id)) buckets.set(id, []);
      buckets.get(id).push(i);
    }
    function gap(r) {
      for (;;) {
        const u = 0.29 + 0.71 * Math.sqrt(r()),
          th = r() * TAU,
          row = Math.floor(u * 60),
          col = Math.floor((th / TAU) * 160);
        let clear = true;
        for (let a = row - 1; a <= row + 1 && clear; a++)
          for (let b = col - 2; b <= col + 2 && clear; b++)
            for (const i of buckets.get(key(a, b)) || []) {
              const d = Math.abs(th - pores[i + 1]),
                dx = Math.min(d, TAU - d) * Math.sin(PHI * u),
                dy = (u - pores[i]) * PHI * 0.79;
              if (dx * dx + dy * dy < (pores[i + 2] + 0.0035) ** 2) {
                clear = false;
                break;
              }
            }
        if (clear) return [u, th];
      }
    }
    const geo = new T.ConeGeometry(1, 1, 6, 1, false).translate(0, 0.5, 0),
      colors = [];
    for (let i = 0; i < geo.attributes.position.count; i++) {
      const h = geo.attributes.position.getY(i);
      col.set(h > 0.5 ? '#a653d4' : '#fff5eb').toArray(colors, colors.length);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const crowned = [];
    this.batch('细丝', geo, m.hair, count, 4, 'hair', (i, r, c) => {
      const zone = i % 100;
      let u,
        th = (i * GOLD + 0.016 * (r() - 0.5)) % TAU,
        edge;
      if (zone < 28) {
        u = 1.15 + 0.0299 * r();
        edge = 1;
      } else if (zone < 47) {
        u = 6.08 + 0.918 * r();
        edge = 0.84;
      } else if (zone < 62) {
        u = 0.83 + 0.169 * r();
        th = ((i % 8) * TAU) / 8 + 0.08 * Math.sin(8 * u) + 0.1 * (r() - 0.5);
        edge = 0.7;
      } else if (zone < 84) {
        const arm = Math.floor(r() * 8),
          s = 0.06 + 0.935 * r();
        u = 8 + 2 * arm + s;
        th = (i % 2 ? 0.01 * r() : 1 - 0.01 * r()) * TAU;
        edge = 0.35 + 0.58 * s;
      } else {
        [u, th] = gap(r);
        edge = 0.65 * smooth(0.3, 1, u);
      }
      const len = 0.04 + edge * (0.023 + 0.057 * r()),
        phase = TAU * r();
      c.copy(milk).lerp(iris, 0.12 + 0.63 * edge);
      if (r() < 0.2) crowned.push([u, th, len, phase]);
      return [u, th, len, phase];
    });
    this.batch(
      '丝尖珠',
      new T.SphereGeometry(1, 7, 4),
      m.glass,
      crowned.length,
      4,
      'tip',
      (i, r, c) => {
        c.copy(iris).lerp(violet, 0.45 + 0.43 * r());
        return crowned[i];
      },
    );
    this.batch('缝隙微珠', new T.SphereGeometry(1, 7, 4), m.glass, 3300, 4, 'gap', (i, r, c) => {
      const [u, th] = gap(r),
        lo = 0.0023,
        hi = 0.009,
        exponent = -1.4,
        rad = (lo ** exponent + r() * (hi ** exponent - lo ** exponent)) ** (1 / exponent);
      c.copy(milk).lerp(iris, 0.28 + 0.5 * u);
      return [u, th, rad, r() * TAU];
    });
  }
  update(t, stage) {
    const animated = stage >= 6;
    for (const b of this.batches) {
      b.mesh.visible = stage >= b.stage;
      if (!b.mesh.visible) continue;
      const d = b.data,
        a = b.mesh.instanceMatrix.array;
      for (let i = 0; i < b.mesh.count; i++) {
        const j = i * 4,
          u = d[j],
          th = d[j + 1],
          len = d[j + 2],
          phase = d[j + 3];
        this.field.S(u, th, t, at, normal);
        tangent.set(-Math.sin(th), 0, Math.cos(th));
        side.crossVectors(tangent, normal);
        if (side.lengthSq() < 1e-7) {
          tangent.set(1, 0, 0);
          side.crossVectors(tangent, normal);
        }
        side.normalize();
        tangent.crossVectors(normal, side).normalize();
        let width = len,
          height = len;
        if (b.kind === 'hair' || b.kind === 'tip') {
          const coord = u < 2 ? u : u >= 8 ? u % 2 : u - 6;
          const lean = animated
            ? 0.26 * Math.sin(t * 1.16 - Math.PI - 4 * coord + phase)
            : 0.065 * Math.sin(phase);
          const fold = animated ? 0.62 * contraction(t - 0.22, Math.min(1, coord)) : 0;
          normal.addScaledVector(tangent, lean);
          normal.y -= fold;
          normal.normalize();
          width = 0.002 + (0.002 * phase) / TAU;
          if (b.kind === 'tip') {
            at.addScaledVector(normal, len);
            width = height = 0.0044 + (0.0027 * phase) / TAU;
          }
        } else if (b.kind === 'gap') at.addScaledVector(normal, 0.42 * len);
        const k = i * 16;
        a[k] = tangent.x * width;
        a[k + 1] = tangent.y * width;
        a[k + 2] = tangent.z * width;
        a[k + 3] = 0;
        a[k + 4] = normal.x * height;
        a[k + 5] = normal.y * height;
        a[k + 6] = normal.z * height;
        a[k + 7] = 0;
        a[k + 8] = side.x * width;
        a[k + 9] = side.y * width;
        a[k + 10] = side.z * width;
        a[k + 11] = 0;
        a[k + 12] = at.x;
        a[k + 13] = at.y;
        a[k + 14] = at.z;
        a[k + 15] = 1;
      }
      b.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
