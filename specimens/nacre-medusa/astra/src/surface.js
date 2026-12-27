import * as T from 'three';
import { TAU, PHI, smooth, clamp, contraction, seeded } from './math.js';

// Each chart stores a live tessellation, never an attachment's world transform.
// Address ranges: bell [0,1], skirt [1,1.18], underside [2,3], stalk [4,5],
// oral arms [8+2*i,9+2*i], and the branch charts starting at 32.
export class Surface {
  constructor(seed) {
    this.charts = [];
    this.byBand = [];
    this.stage = 0;
    this.time = 0;
    const rand = seeded(seed);
    this.phases = Array.from({ length: 3 }, () => TAU * rand());
  }
  chart({
    base,
    span = 1,
    rows,
    cols,
    closed = true,
    stage,
    material,
    fill,
    tint,
    reverse = false,
  }) {
    const count = (rows + 1) * (cols + 1),
      geometry = new T.BufferGeometry();
    const pos = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
    const norm = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('position', pos);
    geometry.setAttribute('normal', norm);
    const rgb = new Float32Array(count * 3),
      index = [],
      col = new T.Color();
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= cols; j++) {
        const n = i * (cols + 1) + j;
        tint(i / rows, j / cols, col).toArray(rgb, n * 3);
        if (i === rows || j === cols) continue;
        const a = n,
          b = n + 1,
          c = n + cols + 1,
          d = c + 1;
        if (reverse) index.push(a, c, b, b, c, d);
        else index.push(a, b, c, b, d, c);
      }
    geometry.setIndex(index);
    geometry.setAttribute('color', new T.BufferAttribute(rgb, 3));
    const mesh = new T.Mesh(geometry, material);
    mesh.frustumCulled = false;
    const patch = {
      base,
      span,
      rows,
      cols,
      closed,
      stage,
      mesh,
      geometry,
      pos,
      norm,
      fill,
      reverse,
    };
    this.charts.push(patch);
    this.byBand[base === 1 ? 1 : Math.floor(base)] = patch;
    return patch;
  }
  update(t, stage) {
    this.time = t;
    this.stage = stage;
    for (const patch of this.charts) {
      patch.mesh.visible = stage >= patch.stage;
      if (!patch.mesh.visible) continue;
      patch.fill(patch, t, this);
      this.normals(patch);
      patch.pos.needsUpdate = true;
      patch.norm.needsUpdate = true;
    }
  }
  normals(p) {
    const { rows, cols, closed, reverse } = p,
      stride = cols + 1,
      a = p.pos.array,
      n = p.norm.array;
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= cols; j++) {
        const id = i * stride + j,
          l = (i * stride + (j === 0 ? (closed ? cols - 1 : 0) : j - 1)) * 3,
          r = (i * stride + (j === cols ? (closed ? 1 : cols) : j + 1)) * 3;
        // At a collapsed apex sample the angular direction on the next parallel.
        let dx = a[r] - a[l],
          dy = a[r + 1] - a[l + 1],
          dz = a[r + 2] - a[l + 2];
        if (i === 0 && dx * dx + dy * dy + dz * dz < 1e-15) {
          const k = stride * 3;
          dx = a[r + k] - a[l + k];
          dy = a[r + k + 1] - a[l + k + 1];
          dz = a[r + k + 2] - a[l + k + 2];
        }
        const lo = (id - (i ? stride : 0)) * 3,
          hi = (id + (i < rows ? stride : 0)) * 3;
        const ex = a[hi] - a[lo],
          ey = a[hi + 1] - a[lo + 1],
          ez = a[hi + 2] - a[lo + 2];
        const x = dy * ez - dz * ey,
          y = dz * ex - dx * ez,
          z = dx * ey - dy * ex;
        const inv = (reverse ? -1 : 1) / (Math.sqrt(x * x + y * y + z * z) || 1);
        n[id * 3] = x * inv;
        n[id * 3 + 1] = y * inv;
        n[id * 3 + 2] = z * inv;
      }
  }
  // S(u, theta, t) samples the current CPU surface and its geometric normal.
  // 't' identifies the frame and the optional outputs avoid per-instance garbage.
  S(u, theta, t, out, normal) {
    if (t !== this.time) throw Error('Surface samples must refer to the evaluated frame');
    const band = u <= 1 ? 0 : u <= 1.18 ? 1 : Math.floor(u - 1e-9),
      p = this.byBand[band] || this.byBand[Math.floor(u)];
    const v = clamp((u - p.base) / p.span) * p.rows,
      h = (p.closed ? (((theta / TAU) % 1) + 1) % 1 : clamp(theta / TAU)) * p.cols;
    const i = Math.min(p.rows - 1, Math.floor(v)),
      j = Math.min(p.cols - 1, Math.floor(h)),
      s = v - i,
      w = h - j;
    const a = (i * (p.cols + 1) + j) * 3,
      c = a + (p.cols + 1) * 3;
    const wa = (1 - s) * (1 - w),
      wb = (1 - s) * w,
      wc = s * (1 - w),
      wd = s * w;
    for (let k = 0; k < (normal ? 2 : 1); k++) {
      const arr = k ? p.norm.array : p.pos.array,
        o = k ? normal : out;
      o.set(
        wa * arr[a] + wb * arr[a + 3] + wc * arr[c] + wd * arr[c + 3],
        wa * arr[a + 1] + wb * arr[a + 4] + wc * arr[c + 1] + wd * arr[c + 4],
        wa * arr[a + 2] + wb * arr[a + 5] + wc * arr[c + 2] + wd * arr[c + 5],
      );
    }
    if (normal) normal.normalize();
    return out;
  }
}
export const milk = new T.Color('#fff1dd'),
  iris = new T.Color('#9560af'),
  violet = new T.Color('#65228f'),
  coral = new T.Color('#cf5143');
export function bellCharts(surface, materials) {
  const ca = [],
    sa = [];
  for (let j = 0; j <= 256; j++) {
    ca[j] = Math.cos((j * TAU) / 256);
    sa[j] = Math.sin((j * TAU) / 256);
  }
  function bell({ base, span, rows, cols, pos }, time, field) {
    const a = pos.array;
    let p = 0;
    for (let i = 0; i <= rows; i++) {
      const u = base + (span * i) / rows,
        b = Math.min(1, u),
        phi = b * PHI,
        r = Math.pow(Math.sin(phi), 0.9),
        y = 0.72 * Math.cos(phi);
      const skirt = clamp((u - 1) / 0.18),
        w = field.stage >= 1 ? smooth(0.8, 1, b) ** 2 : 0;
      const pulse = field.stage >= 6 ? contraction(time, b) : 0,
        rad = r * (1 - 0.145 * pulse),
        top = y * (1 + 0.085 * pulse) + 0.09 * pulse;
      const dr =
          0.9 *
          PHI *
          Math.pow(Math.max(0.001, Math.sin(phi)), -0.1) *
          Math.cos(phi) *
          (1 - 0.145 * pulse),
        dy = -0.72 * PHI * Math.sin(phi) * (1 + 0.085 * pulse),
        len = Math.hypot(dr, dy),
        nr = -dy / len,
        ny = dr / len;
      for (let j = 0; j <= cols; j++) {
        const th = (j * TAU) / cols,
          k = (j * 256) / cols;
        let radius = rad,
          height = top;
        if (w > 0) {
          const q = field.stage >= 6 ? time * 0.73 - 4.6 * (u - 0.8) : 0;
          const phase = field.phases;
          const f =
            Math.sin(8 * th + phase[0] + q) +
            0.5 * Math.sin(16 * th + phase[1] + 1.23 * q) +
            0.25 * Math.sin(32 * th + phase[2] + 1.6 * q);
          const d = 0.067 * w * f;
          radius += nr * d + skirt * (0.185 + 0.083 * f);
          height += ny * d + skirt * (-0.095 + 0.097 * f) + 0.033 * Math.sin(Math.PI * skirt) * f;
        }
        a[p++] = radius * ca[k];
        a[p++] = height;
        a[p++] = radius * sa[k];
      }
    }
  }
  surface.chart({
    base: 0,
    rows: 128,
    cols: 256,
    stage: 0,
    material: materials.bell,
    fill: bell,
    tint: (u, v, c) => {
      const th = v * TAU,
        vein =
          Math.exp(-7 * (1 - Math.cos(8 * th + 0.16 * Math.sin(7 * u)))) *
          smooth(0.12, 0.46, u) *
          (1 - 0.72 * smooth(0.72, 1, u));
      return c
        .copy(milk)
        .lerp(coral, 0.115 * Math.sin(Math.PI * u) ** 2 + 0.16 * vein)
        .lerp(iris, 0.43 * smooth(0.69, 1, u));
    },
  });
  surface.chart({
    base: 1,
    span: 0.18,
    rows: 16,
    cols: 256,
    stage: 1,
    material: materials.skirt,
    fill: bell,
    tint: (s, v, c) => c.copy(milk).lerp(iris, 0.34 + 0.58 * smooth(0, 1, s)),
  });
}
