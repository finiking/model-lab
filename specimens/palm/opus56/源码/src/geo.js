// ───────── 数学 ─────────
const Q = new URLSearchParams(location.search);
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const v3 = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix: (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)] };
const M4 = {
  id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  mul: (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; return o; },
  tr: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], sc: (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
  rx: a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; }, ry: a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; }, rz: a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
  ax: (u, a) => { const [x, y, z] = u, c = Math.cos(a), s = Math.sin(a), t = 1 - c; return [t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0, t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0, t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0, 0, 0, 0, 1]; },
  basis: (x, y, z, p = [0, 0, 0]) => [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, p[0], p[1], p[2], 1],
  p: (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]],
  d: (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]],
  about: (p, r) => M4.mul(M4.tr(...p), M4.mul(r, M4.tr(-p[0], -p[1], -p[2]))),
  inv: m => { const a = m, b = []; const s0 = a[0] * a[5] - a[1] * a[4], s1 = a[0] * a[6] - a[2] * a[4], s2 = a[0] * a[7] - a[3] * a[4], s3 = a[1] * a[6] - a[2] * a[5], s4 = a[1] * a[7] - a[3] * a[5], s5 = a[2] * a[7] - a[3] * a[6], c5 = a[10] * a[15] - a[11] * a[14], c4 = a[9] * a[15] - a[11] * a[13], c3 = a[9] * a[14] - a[10] * a[13], c2 = a[8] * a[15] - a[11] * a[12], c1 = a[8] * a[14] - a[10] * a[12], c0 = a[8] * a[13] - a[9] * a[12]; const d = 1 / (s0 * c5 - s1 * c4 + s2 * c3 + s3 * c2 - s4 * c1 + s5 * c0);
    return [(a[5] * c5 - a[6] * c4 + a[7] * c3) * d, (-a[1] * c5 + a[2] * c4 - a[3] * c3) * d, (a[13] * s5 - a[14] * s4 + a[15] * s3) * d, (-a[9] * s5 + a[10] * s4 - a[11] * s3) * d, (-a[4] * c5 + a[6] * c2 - a[7] * c1) * d, (a[0] * c5 - a[2] * c2 + a[3] * c1) * d, (-a[12] * s5 + a[14] * s2 - a[15] * s1) * d, (a[8] * s5 - a[10] * s2 + a[11] * s1) * d, (a[4] * c4 - a[5] * c2 + a[7] * c0) * d, (-a[0] * c4 + a[1] * c2 - a[3] * c0) * d, (a[12] * s4 - a[13] * s2 + a[15] * s0) * d, (-a[8] * s4 + a[9] * s2 - a[11] * s0) * d, (-a[4] * c3 + a[5] * c1 - a[6] * c0) * d, (a[0] * c3 - a[1] * c1 + a[2] * c0) * d, (-a[12] * s3 + a[13] * s1 - a[14] * s0) * d, (a[8] * s3 - a[9] * s1 + a[10] * s0) * d]; },
  look: (e, t, up = [0, 1, 0]) => { const z = v3.norm(v3.sub(e, t)), x = v3.norm(v3.cross(up, z)), y = v3.cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -v3.dot(x, e), -v3.dot(y, e), -v3.dot(z, e), 1]; },
  persp: (f, a, n, r) => { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]; },
  ortho: (r, t, n, f) => [1 / r, 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (n + f) / (n - f), 1]
};
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, rr = (a, b) => a + (b - a) * rnd();
const hsh = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

// ───────── 网格拼装 ─────────
// 材质：0 哑光 1 雨衣 2 皮肤 3 地面 4 发光玻璃 5 头发 6 眼睛 7 木 8 石 9 金属 10 瓦 11 窗
let LODH = 1; // 网格精度倍数：影子、倒影和远处的小层用粗的
class Mesh {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.b = []; this.w = []; }
  get nv() { return this.p.length / 3; }
  vert(p, n, c, m) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2], m); return this.nv - 1; }
  box(ctr, h, rot, col, m, bev = .012) { if (LODH > 1.5) { const R = rot || M4.id(); for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const u = (ax + 1) % 3, v = (ax + 2) % 3, n = [0, 0, 0], b = this.nv; n[ax] = s; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = [0, 0, 0]; p[ax] = s * h[ax]; p[u] = i * h[u]; p[v] = j * h[v]; this.vert(v3.add(ctr, M4.d(R, p)), M4.d(R, n), col, m); } this.i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } return this; } // 圆角盒
    bev = Math.min(bev, h[0] * .49, h[1] * .49, h[2] * .49); const R = rot || M4.id();
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const u = (ax + 1) % 3, v = (ax + 2) % 3, base = this.nv; const g = k => [-h[k], -h[k] + bev, h[k] - bev, h[k]], gu = g(u), gv = g(v);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const p = [0, 0, 0]; p[ax] = s * h[ax]; p[u] = gu[i]; p[v] = gv[j]; const q = p.map((x, k) => clamp(x, -h[k] + bev, h[k] - bev)); const n = v3.norm(v3.sub(p, q)); const w = v3.add(q, v3.mul(n, bev)); this.vert(v3.add(ctr, M4.d(R, w)), M4.d(R, n), col, m); }
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const a = base + i * 4 + j; this.i.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } }
    return this;
  }
  lathe(pr, seg, ctr, col, m, squash = 1) { seg = Math.max(8, Math.round(seg / LODH)); // pr: [r,y][]
    const base = this.nv, N = pr.length; for (let k = 0; k < N; k++) { const a = pr[Math.max(0, k - 1)], b = pr[Math.min(N - 1, k + 1)]; let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; for (let s = 0; s <= seg; s++) { const t = s / seg * Math.PI * 2, c = Math.cos(t), q = Math.sin(t); this.vert([ctr[0] + pr[k][0] * c, ctr[1] + pr[k][1], ctr[2] + pr[k][0] * q * squash], [nx * c, ny, nx * q], typeof col === 'function' ? col(k / (N - 1), t) : col, m); } }
    for (let k = 0; k < N - 1; k++) for (let s = 0; s < seg; s++) { const a = base + k * (seg + 1) + s, b = a + seg + 1; this.i.push(a, b, a + 1, a + 1, b, b + 1); } return this;
  }
  tube(path, rad, seg, col, m) { seg = Math.max(4, Math.round(seg / LODH));
    const base = this.nv, N = path.length; let up = [.13, .2, .97]; for (let k = 0; k < N; k++) { const t = v3.norm(v3.sub(path[Math.min(N - 1, k + 1)], path[Math.max(0, k - 1)])); const x = v3.norm(v3.cross(up, t)), y = v3.cross(t, x); up = y; const r = typeof rad === 'number' ? rad : rad[k]; for (let s = 0; s <= seg; s++) { const a = s / seg * Math.PI * 2, n = v3.add(v3.mul(x, Math.cos(a)), v3.mul(y, Math.sin(a))); this.vert(v3.add(path[k], v3.mul(n, r)), n, col, m); } }
    for (let k = 0; k < N - 1; k++) for (let s = 0; s < seg; s++) { const a = base + k * (seg + 1) + s, b = a + seg + 1; this.i.push(a, b, a + 1, a + 1, b, b + 1); } return this;
  }
  ell(ctr, r, col, m, rot, seg = 14, bump = 0) { if (LODH > 1.5) seg = 6; const base = this.nv, R = rot || M4.id(), h = seg >> 1; for (let j = 0; j <= h; j++) for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, b = j / h * Math.PI; const n = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; const k = 1 + bump * (hsh(Math.round(n[0] * 3), Math.round(n[1] * 3), Math.round(n[2] * 3) + ctr[0]) - .5); this.vert(v3.add(ctr, M4.d(R, [n[0] * r[0] * k, n[1] * r[1] * k, n[2] * r[2] * k])), v3.norm(M4.d(R, [n[0] / r[0], n[1] / r[1], n[2] / r[2]])), col, m); } for (let j = 0; j < h; j++) for (let i = 0; i < seg; i++) { const a = base + j * (seg + 1) + i, b = a + seg + 1; this.i.push(a, b, a + 1, a + 1, b, b + 1); } return this; }
  // 距离场 → 光滑网格（surface nets）
  sdf(f, lo, hi, h, colf, m, wf) { h *= LODH;
    const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, F = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1); const I = (x, y, z) => x + nx * (y + ny * z);
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) { let x = 0; while (x < nx) { const d = f(lo[0] + x * h, lo[1] + y * h, lo[2] + z * h); const k = I(x, y, z); F[k] = d; let sk = Math.min(nx - x - 1, Math.floor(Math.abs(d) * .6 / h) - 2); for (let q = 1; q <= sk; q++) F[k + q] = d; x += Math.max(1, sk + 1); } }
    const e = h * .5;
    for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
      const k = I(x, y, z); const v = [F[k], F[k + 1], F[k + nx], F[k + nx + 1], F[k + nx * ny], F[k + nx * ny + 1], F[k + nx * ny + nx], F[k + nx * ny + nx + 1]]; let ms = 0; for (let q = 0; q < 8; q++) if (v[q] < 0) ms |= 1 << q; if (ms === 0 || ms === 255) continue;
      let sx = 0, sy = 0, sz = 0, c = 0; for (let a = 0; a < 8; a++) for (let b = 1; b < 8; b <<= 1) { if (a & b) continue; const o = a | b; if ((v[a] < 0) === (v[o] < 0)) continue; const t = v[a] / (v[a] - v[o]); sx += (a & 1) + (b === 1 ? t : 0); sy += (a >> 1 & 1) + (b === 2 ? t : 0); sz += (a >> 2 & 1) + (b === 4 ? t : 0); c++; }
      const p = [lo[0] + (x + sx / c) * h, lo[1] + (y + sy / c) * h, lo[2] + (z + sz / c) * h]; const g = [f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)];
      id[k] = this.vert(p, v3.norm(g), colf(p), m); if (wf) { const w = wf(p); this.b.push(...w[0]); this.w.push(...w[1]); }
    }
    const sx = 1, sy = nx, sz = nx * ny; const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? this.i.push(a, b, c, a, c, d) : this.i.push(a, c, b, a, d, c); };
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const k = I(x, y, z), s = F[k] < 0; if (s !== (F[k + sx] < 0)) quad(id[k], id[k - sy], id[k - sy - sz], id[k - sz], s); if (s !== (F[k + sy] < 0)) quad(id[k], id[k - sz], id[k - sx - sz], id[k - sx], s); if (s !== (F[k + sz] < 0)) quad(id[k], id[k - sx], id[k - sx - sy], id[k - sy], s); }
    return this;
  }
  rig(from, bone) { for (let k = from; k < this.nv; k++) { this.b.push(bone, 0, 0, 0); this.w.push(1, 0, 0, 0); } return this; }
}
// 距离函数
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
const dEll = (x, y, z, cx, cy, cz, a, b, c) => { x -= cx; y -= cy; z -= cz; const k0 = Math.sqrt(x * x / (a * a) + y * y / (b * b) + z * z / (c * c)), k1 = Math.sqrt(x * x / (a * a * a * a) + y * y / (b * b * b * b) + z * z / (c * c * c * c)); return k1 < 1e-6 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1; };
const dCap = (x, y, z, A, B, ra, rb) => { const bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], px = x - A[0], py = y - A[1], pz = z - A[2]; const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t); };
