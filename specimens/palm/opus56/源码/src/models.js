// ───────── 人物（面朝 +z，高约 1.2）─────────
const BONES = [[0, .40, 0, -1], [0, .55, 0, 0], [0, .80, 0, 1], [-.10, .715, 0, 1], [-.209, .585, 0, 3], [.10, .715, 0, 1], [.209, .585, 0, 5], [-.07, .36, 0, 0], [-.07, .20, 0, 7], [.07, .36, 0, 0], [.07, .20, 0, 9]];
const WR = [-.318, .455, 0], ARM1 = .17, ARM2 = .17;
const COL = { coat: [1.0, .50, .03], coatD: [.62, .27, .02], skin: [.93, .66, .52], hair: [.075, .045, .035], boot: [.50, .085, .06], pant: [.09, .12, .2] };
function buildBody() {
  const m = new Mesh();
  const wts = parts => { const s = parts.map(([b, d]) => [b, Math.exp(-Math.max(0, d) / .021)]).sort((a, b) => b[1] - a[1]).slice(0, 4); while (s.length < 4) s.push([0, 0]); const t = s.reduce((a, b) => a + b[1], 0); return [s.map(x => x[0]), s.map(x => x[1] / t)]; };
  const torso = (x, y, z) => { const t = clamp((y - .24) / .54); const a = Math.atan2(x, z); const r = mix(.232, .098, Math.pow(t, .82)) + .0075 * Math.sin(a * 7 + 1) * (1 - t) * (1 - t); let d = (Math.hypot(x, z / .9) - r) * .87; d = smax(d, Math.max(y - .785, .245 - y), .03); return smax(d, -dEll(x, y, z, 0, .225, 0, .205, .075, .185), .012); };
  const cuff = s => { const S = [.095 * s, .715, 0], W = [.322 * s, .45, 0]; return (x, y, z) => { let d = dCap(x, y, z, S, W, .056, .064); const u = ((x - W[0]) * (.65 * s) + (y - W[1]) * -.76); d = smax(d, u, .008); const inn = Math.hypot(x - W[0] - .65 * s * u, y - W[1] + .76 * u, z) - .045; return smax(d, -Math.max(inn, -u - .03), .006); }; };
  const sR = cuff(-1), sL = cuff(1);
  const collar = (x, y, z) => Math.hypot(Math.hypot(x, z / .95) - .092, y - .775) - .026;
  m.sdf((x, y, z) => smin(smin(torso(x, y, z), collar(x, y, z), .02), Math.min(sR(x, y, z), sL(x, y, z)), .035), [-.42, .2, -.26], [.42, .83, .26], .0085, p => { const placket = Math.abs(p[0]) < .007 && p[2] > .05 && p[1] < .75; const hem = p[1] < .262; return placket || hem ? v3.mul(COL.coat, .78) : COL.coat; }, 1, p => {
    const dt = torso(...p), d1 = sR(...p), d2 = sL(...p), y = p[1]; const up = sstep(.42, .62, y), arm = (d, s) => { const t = ((p[0] - .10 * s) * .643 * s + (p[1] - .715) * -.766); return sstep(.10, .24, t); };
    const L = [[0, dt - .02 * Math.log(Math.max(1e-6, 1 - up))], [1, dt - .021 * Math.log(Math.max(1e-6, up))]]; const legw = (1 - sstep(.27, .42, y)) * .45; if (legw > .01) L.push([p[0] < 0 ? 7 : 9, dt - .021 * Math.log(legw * sstep(0, .09, Math.abs(p[0])) + 1e-6)]);
    for (const [d, s, b] of [[d1, -1, 3], [d2, 1, 5]]) { if (d > .06) continue; const a = arm(d, s); L.push([b, d - .021 * Math.log(1 - a + 1e-6)], [b + 1, d - .021 * Math.log(a + 1e-6)]); } return wts(L);
  });
  // 兜帽
  const hoodO = (x, y, z) => { const tip = dCap(x, y, z, [0, 1.07, -.05], [0, 1.215, -.155], .12, .012); return smin(dEll(x, y, z, 0, .972, -.012, .205, .208, .2), tip, .09); };
  const hood = (x, y, z) => { const o = hoodO(x, y, z); let d = Math.max(o, -(o + .02)); d = smax(d, -dEll(x, y, z, 0, .952, .20, .150, .166, .17), .022); return smax(d, .792 - y, .02); };
  m.sdf(hood, [-.23, .77, -.24], [.23, 1.25, .22], .0066, p => { const o = hoodO(...p); return o < -.011 ? COL.coatD : COL.coat; }, 1, () => [[2, 0, 0, 0], [1, 0, 0, 0]]);
  // 头
  const face = (x, y, z) => { let d = dEll(x, y, z, 0, .955, .01, .160, .158, .152); d = smin(d, Math.hypot(Math.abs(x) - .072, y - .912, z - .095) - .056, .05); d = smin(d, Math.hypot(x, y - .932, (z - .165) * .9) - .0125, .022); return smin(d, Math.hypot(x, z) - .06 + Math.max(0, y - .85), .02); };
  m.sdf(face, [-.19, .78, -.17], [.19, 1.13, .2], .0068, p => { const b = Math.exp(-Math.pow(Math.hypot(Math.abs(p[0]) - .092, p[1] - .912) / .03, 2)) * (p[2] > 0 ? 1 : 0); return v3.mix(COL.skin, [.93, .30, .22], b * .55); }, 2, () => [[2, 0, 0, 0], [1, 0, 0, 0]]);
  const hair = (x, y, z) => { const lock = .012 * Math.abs(Math.sin(x * 36 + .6)) + .05 * x * x * 40 * .1; const line = 1.012 - 1.5 * x * x + lock - .012 * Math.sin(x * 90); let d = dEll(x, y, z, 0, .96, .006, .174 + .003 * Math.sin(x * 210), .172, .168); d = smax(d, (line - y) * .8, .012); return d; };
  m.sdf(hair, [-.19, .92, -.18], [.19, 1.15, .19], .0062, p => v3.mul(COL.hair, .8 + .5 * hsh(Math.round(p[0] * 60), 1, 2)), 5, () => [[2, 0, 0, 0], [1, 0, 0, 0]]);
  let k = m.nv; // 扣子、腮侧系绳
  for (const y of [.70, .60, .50, .40]) { const t = clamp((y - .24) / .54), r = mix(.232, .098, Math.pow(t, .82)); m.ell([.024, y, r * .9 + .002], [.0115, .0115, .006], [.25, .12, .04], 9, null, 12); }
  m.rig(k, 1); for (let q = k; q < m.nv; q++) if (m.p[q * 3 + 1] < .55) m.b[q * 4] = 0;
  // 腿与靴
  for (const [s, a] of [[-1, 7], [1, 9]]) {
    const x0 = .07 * s; const leg = (x, y, z) => dCap(x, y, z, [x0, .40, 0], [x0, .16, 0], .052, .044); const W = p => { const t = sstep(.15, .25, p[1]); return [[a, a + 1, 0, 0], [t, 1 - t, 0, 0]]; };
    m.sdf(leg, [x0 - .07, .1, -.07], [x0 + .07, .47, .07], .01, () => COL.pant, 0, W);
    const boot = (x, y, z) => { let d = dCap(x, y, z, [x0, .205, -.004], [x0, .07, 0], .057, .05); d = smin(d, dEll(x, y, z, x0 + .004 * s, .045, .045, .052, .05, .088), .035); d = smax(d, y - .215, .008); d = smax(d, -y, .006); return smax(d, -dCap(x, y, z, [x0, .25, 0], [x0, .19, 0], .046, .046), .005); };
    m.sdf(boot, [x0 - .075, -.012, -.08], [x0 + .078, .235, .15], .0072, p => p[1] < .02 ? [.1, .03, .03] : COL.boot, 1, W);
  }
  return m;
}
// 眼、眉、嘴：单独画，便于眨眼和表情
function buildFace() {
  const eye = new Mesh(); eye.ell([0, 0, 0], [.0175, .0265, .010], [.018, .012, .012], 6, null, 24);
  eye.ell([.0052, .010, .0088], [.0042, .0052, .0022], [1, 1, 1], 15, null, 12); eye.ell([-.005, -.011, .0084], [.0022, .0026, .0016], [1, 1, 1], 15, null, 10); const lid = new Mesh(); const pa = []; for (let i = 0; i <= 10; i++) { const t = i / 10 * 2 - 1; pa.push([t * .021, -.007 * (1 - t * t), .001 * (1 - t * t)]); } lid.tube(pa, pa.map((_, i) => .0026 * Math.sqrt(1 - Math.pow(i / 5 - 1, 2) * .8)), 7, COL.hair, 5);
  const brow = new Mesh(); const pb = []; for (let i = 0; i <= 8; i++) { const t = i / 8 * 2 - 1; pb.push([t * .018, .0035 * (1 - t * t), 0]); } brow.tube(pb, pb.map((_, i) => .0032 * Math.sqrt(1.02 - Math.pow(i / 4 - 1, 2))), 7, COL.hair, 5);
  const mouth = new Mesh(); const pc = []; for (let i = 0; i <= 12; i++) { const t = i / 12 * 2 - 1; pc.push([t * .016, .007 * t * t, -.0045 * t * t]); } mouth.tube(pc, pc.map((_, i) => .0021 * Math.sqrt(1.05 - Math.pow(i / 6 - 1, 2))), 7, [.38, .10, .08], 2);
  return { eye, lid, brow, mouth };
}
// ───────── 手（右手：指尖 +y，掌心 +z，拇指 +x）─────────
const FING = [[.0275, .078, .0495, .0106], [.0093, .082, .0555, .0109], [-.0093, .080, .0515, .0106], [-.0272, .074, .0415, .0096]].map(([x, y, l, r]) => ({ b: [x, y, 0], d: [x * 1.1, 1, 0], L: [l * .42, l * .31, l * .27], r }));
FING.push({ b: [.026, .020, .005], d: [.74, .66, .16], L: [.029, .025, .018], r: .0125 }); FING.forEach(f => f.d = v3.norm(f.d));
function buildHand() {
  const m = new Mesh(); FING.forEach(f => { f.j = [f.b]; for (let k = 0; k < 3; k++) f.j.push(v3.add(f.j[k], v3.mul(f.d, f.L[k]))); f.ax = v3.norm(f === FING[4] ? [-.25, .42, -.9].map((v, i) => [.35, -.55, .76][i]) : v3.cross(f.d, [0, 0, 1])); });
  const palm = (x, y, z) => { const qx = Math.abs(x) - .0235 - .005 * clamp(y / .08), qy = Math.abs(y - .043) - .026, qz = Math.abs(z) - .0025; let d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - .0135; d = smin(d, dCap(x, y, z, [0, -.045, 0], [0, .02, 0], .021, .022), .02); d = smin(d, dEll(x, y, z, .020, .030, .009, .014, .022, .010), .012); d = smin(d, dEll(x, y, z, -.021, .032, .008, .010, .024, .009), .012); return smax(d, -dEll(x, y, z, -.002, .046, .0235, .014, .020, .0085), .012); };
  const fin = (f, x, y, z) => { let d = 1; for (let k = 0; k < 3; k++) { const r = f.r * (1 - .05 * k); d = smin(d, dCap(x, y, z, f.j[k], f.j[k + 1], r, r * .96), .003); } return d; };
  const nail = p => { let m = 0; for (const f of FING) { const c = v3.add(f.j[2], v3.mul(f.d, f.L[2] * .8)); const q = v3.sub(p, c); m = Math.max(m, (1 - sstep(.5, .85, Math.hypot(q[0], q[1] * .8) / f.r)) * sstep(.002, .006, -p[2])); } return m; };
  const all = p => FING.map(f => fin(f, ...p));
  m.sdf((x, y, z) => { let a = 1; for (const f of FING) a = smin(a, fin(f, x, y, z), .0018); return smin(palm(x, y, z), a, .0085); }, [-.055, -.05, -.026], [.102, .155, .036], .00175, p => v3.mix(v3.mix(COL.skin, [.90, .42, .32], clamp(.30 * sstep(.10, .14, p[1]) + .16 * sstep(0, .012, p[2]))), [.97, .74, .66], nail(p)), 16, p => {
    const L = [[0, Math.max(0, palm(...p))]]; all(p).forEach((d, i) => { if (d > .014) return; const f = FING[i], t = v3.dot(v3.sub(p, f.b), f.d); const s1 = sstep(f.L[0] - .006, f.L[0] + .006, t), s2 = sstep(f.L[0] + f.L[1] - .005, f.L[0] + f.L[1] + .005, t), s0 = sstep(-.008, .008, t); const lg = w => -.0042 * Math.log(w + 1e-6); L.push([1 + i * 3, Math.max(0, d) + lg(s0 * (1 - s1))], [2 + i * 3, Math.max(0, d) + lg(s1 * (1 - s2))], [3 + i * 3, Math.max(0, d) + lg(s2)]); });
    const s = L.map(([b, d]) => [b, Math.exp(-d / .0042)]).sort((a, b) => b[1] - a[1]).slice(0, 4); while (s.length < 4) s.push([0, 0]); const t = s.reduce((a, b) => a + b[1], 0) || 1; return [s.map(x => x[0]), s.map(x => x[1] / t)];
  });
  return m;
}

// ───────── 院子（半径 10）─────────
const R0 = 10, S = 20, C = [0, .46, 0], POST = [-2.3, 0, 3.1], HOOK = [-1.62, 2.42, 3.1], TREE = [3.3, 0, 4.4];
function buildYard() {
  const m = new Mesh(); const wood = [.20, .125, .075], stone = [.36, .37, .38], brass = [.62, .42, .17];
  // 地面与铜圈
  { const base = m.nv, A = 128, B = 40; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const r = 10.02 * j / B, a = i / A * Math.PI * 2; m.vert([Math.cos(a) * r, 0, Math.sin(a) * r], [0, 1, 0], [.3, .3, .3], 3); } for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = base + j * (A + 1) + i, b = a + A + 1; m.i.push(a, a + 1, b, a + 1, b + 1, b); } }
  m.lathe([[9.98, .02], [9.98, .16], [10.04, .2], [10.2, .2], [10.28, .12], [10.28, -.05], [10.5, -.09], [10.55, -.2], [10.5, -.32], [9.5, -.34]], 160, [0, 0, 0], brass, 9);
  // 中央石台
  m.lathe([[.0, C[1] - .017], [.55, C[1] - .017], [.572, C[1] - .023], [.58, C[1] - .042], [.572, C[1] - .065], [.52, C[1] - .082], [.30, C[1] - .12], [.235, C[1] - .17], [.22, .16], [.26, .10], [.36, .065], [.42, .05], [.43, .0]], 72, [0, 0, 0], (k, a) => v3.mul(stone, .85 + .2 * Math.sin(a * 5 + k * 9) * .4), 8);
  // 房子
  const hx = -2.6, hz = -6.3, yaw = .32, H = M4.mul(M4.tr(hx, 0, hz), M4.ry(yaw)); const hb = (c, h, col, mt, rot, bev) => m.box(M4.p(H, c), h, rot ? M4.mul(M4.ry(yaw), rot) : M4.ry(yaw), col, mt, bev);
  hb([0, 1.15, 0], [1.75, 1.15, 1.2], [.55, .50, .43], 0, null, .03); hb([0, .14, 0], [1.82, .16, 1.27], stone, 8, null, .03);
  for (const x of [-1.72, 1.72]) for (const z of [-1.17, 1.17]) hb([x, 1.2, z], [.075, 1.2, .075], wood, 7); hb([0, 2.27, 1.2], [1.8, .07, .07], wood, 7);
  const rs = .78, rw = 1.72; for (const s of [-1, 1]) { const rot = M4.rx(s * rs); for (let r = 0; r < 9; r++) for (let q = 0; q < 17; q++) { const u = (r + .5) / 9 * rw - .02, x = -2.05 + (q + .5 + (r % 2) * .5) * .238; if (x > 2.1) continue; const y = 3.62 - Math.sin(rs) * u, z = s * Math.cos(rs) * u; const j = rnd(); hb([x, y + .02 + j * .012, z], [.122, .018, .125], v3.mul([.24, .15, .13], .75 + j * .5), 10, M4.mul(rot, M4.rz((j - .5) * .05)), .012); } hb([0, 3.55 - .61, s * .61], [1.95, .02, .86], wood, 7, rot); }
  hb([0, 3.68, 0], [2.08, .06, .09], [.2, .13, .11], 10); for (const s of [-1, 1]) for (let k = 0; k < 9; k++) { const w = 1.17 * (1 - (k + .5) / 9); hb([s * 1.70, 2.3 + k * .135, 0], [.05, .07, w], [.50, .45, .38], 0, null, .005); }
  hb([1.0, 3.5, -.45], [.2, .55, .2], [.35, .22, .18], 8); hb([1.0, 4.08, -.45], [.25, .05, .25], stone, 8);
  hb([-.55, .92, 1.2], [.42, .78, .05], [.16, .23, .24], 7); hb([-.55, 1.74, 1.22], [.5, .05, .07], wood, 7); hb([-.99, .95, 1.22], [.045, .8, .06], wood, 7); hb([-.11, .95, 1.22], [.045, .8, .06], wood, 7); m.ell(M4.p(H, [-.25, .9, 1.28]), [.03, .03, .03], brass, 9);
  for (const [x, z, ry] of [[.85, 1.205, 0], [1.755, 0, 1.5708]]) { const R = M4.ry(ry), a = p => v3.add([x, 1.32, z], M4.d(R, p)); hb(a([0, 0, 0]), [.36, .36, .02], [1, .62, .26], 11, R, .002); for (const [c, h] of [[[0, 0, .03], [.018, .36, .015]], [[0, 0, .03], [.36, .018, .015]], [[-.38, 0, .02], [.035, .42, .04]], [[.38, 0, .02], [.035, .42, .04]], [[0, .39, .02], [.42, .035, .04]], [[0, -.4, .05], [.46, .035, .08]]]) hb(a(c), h, wood, 7, R, .008); }
  hb([-.55, .06, 1.6], [.55, .06, .3], stone, 8, null, .03);
  // 石板小路
  for (let k = 0; k < 24; k++) { const t = k / 23; const z = -4.7 + t * 3.6; for (const s of [-1, 1]) m.ell([-2.3 * (1 - t) - .2 + s * .24 + rr(-.05, .05), -.01, z + rr(-.05, .05)], [rr(.17, .22), .045, rr(.13, .17)], v3.mul(stone, rr(.7, 1)), 8, M4.ry(rr(0, 3)), 14, .12); }
  // 栅栏
  for (let k = 0; k < 150; k++) { const a = k / 150 * Math.PI * 2; if (Math.abs(a - 4.35) < .27) continue; const r = 9.25 + .1 * Math.sin(a * 5), t = rr(-.05, .05), h = rr(.40, .47); if (hsh(k, 3, 1) < .06) continue; m.box([Math.cos(a) * r, h, Math.sin(a) * r], [.075, h, .022], M4.mul(M4.ry(-a + Math.PI / 2), M4.rz(t)), v3.mul([.42, .38, .33], rr(.7, 1.05)), 7, .012); }
  for (const y of [.28, .66]) { const p = []; for (let k = 0; k <= 160; k++) { const a = 4.62 + k / 160 * (Math.PI * 2 - .54), r = 9.21 + .1 * Math.sin(a * 5); p.push([Math.cos(a) * r, y + .02 * Math.sin(a * 9), Math.sin(a) * r]); } m.tube(p, .026, 6, [.33, .29, .25], 7); }
  // 灯柱
  m.lathe([[.17, 0], [.17, .06], [.11, .1], [.09, .22], [.05, .3], [.042, 2.6], [.06, 2.62], [.055, 2.7], [.0, 2.76]], 16, POST, [.10, .12, .12], 9);
  { const p = []; for (let k = 0; k <= 14; k++) { const t = k / 14; p.push([POST[0] + .68 * t, 2.2 + .42 * Math.sin(t * 2.1) - .13 * t * t, POST[2]]); } p.push([HOOK[0] + .035, HOOK[1] + .045, HOOK[2]], [HOOK[0] + .02, HOOK[1] - .012, HOOK[2]], [HOOK[0] - .02, HOOK[1] - .01, HOOK[2]]); m.tube(p, .019, 8, [.10, .12, .12], 9); }
  // 长椅
  { const Bm = M4.mul(M4.tr(4.9, 0, 1.4), M4.ry(-1.9)); const b = (c, h, r) => m.box(M4.p(Bm, c), h, r ? M4.mul(M4.ry(-1.9), r) : M4.ry(-1.9), wood, 7); for (const z of [-.14, 0, .14]) b([0, .4, z], [.7, .02, .06]); for (const y of [.62, .78]) b([0, y, -.24], [.7, .055, .018], M4.rx(-.15)); for (const x of [-.6, .6]) { b([x, .2, .12], [.03, .2, .03]); b([x, .42, -.2], [.03, .42, .03], M4.rx(-.1)); } }
  // 石头、花盆、水桶
  for (let k = 0; k < 46; k++) { const a = rr(0, 6.28), r = rr(5, 9); const p = [Math.cos(a) * r, 0, Math.sin(a) * r]; if (Math.hypot(p[0] - hx, p[2] - hz) < 2.8) continue; const q = rr(.05, .2); m.ell(p, [q, q * .6, q * .8], v3.mul(stone, rr(.6, .95)), 8, M4.ry(rr(0, 3)), 12, .35); }
  for (const [x, z, q] of [[.15, 1.45, 1], [.55, 1.5, .8]]) { const c = M4.p(H, [x, .02, z]); m.lathe([[.0, .0], [.11 * q, .0], [.15 * q, .22 * q], [.17 * q, .22 * q], [.17 * q, .27 * q], [.14 * q, .27 * q], [.13 * q, .2 * q], [0, .2 * q]], 18, c, [.45, .2, .12], 8); }
  // 树
  const tips = []; const bark = [.17, .12, .10]; seed = 21;
  const grow = (p, d, L, r, dep) => { const n = 7, path = [p], rad = [r]; let q = p, dd = d; for (let k = 1; k <= n; k++) { dd = v3.norm(v3.add(dd, [rr(-.16, .16), rr(-.05, .13), rr(-.16, .16)])); q = v3.add(q, v3.mul(dd, L / n)); path.push(q); rad.push(mix(r, r * .62, k / n)); if (dep >= 3) tips.push([q, dep]); } m.tube(path, rad, dep < 2 ? 12 : dep < 4 ? 7 : 4, bark, 7); if (dep >= 5) return; const c = dep === 0 ? 4 : dep < 3 ? 3 : 2; for (let k = 0; k < c; k++) { const a = k / c * 6.283 + rr(0, 1.5), t = rr(.5, 1), o = path[Math.min(n, Math.round(n * (k ? t : 1)))]; const side = v3.norm(v3.cross(dd, [Math.cos(a), .1, Math.sin(a)])); grow(o, v3.norm(v3.add(v3.mul(dd, .75), v3.mul(side, rr(.55, .95)))), L * rr(.62, .8), r * .6, dep + 1); } };
  { const p = [], r = []; for (let k = 0; k <= 5; k++) { p.push([TREE[0] + .03 * k, -.05 + k * .09, TREE[2]]); r.push(.34 - .16 * Math.pow(k / 5, .5)); } m.tube(p, r, 14, bark, 7); } grow([TREE[0] + .1, .35, TREE[2]], v3.norm([-.18, 1, -.06]), 1.45, .19, 0);
  return { m, tips };
}
function buildLantern() { // 原点在挂环
  const m = new Mesh(), g = new Mesh(), d = [.09, .10, .10]; const ring = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.283; ring.push([Math.cos(a) * .035, -.03 + Math.sin(a) * .035, 0]); } m.tube(ring, .008, 6, d, 9);
  m.lathe([[0, -.06], [.03, -.07], [.05, -.10], [.13, -.155], [.135, -.17], [.09, -.175], [.0, -.175]], 6, [0, 0, 0], d, 9); m.lathe([[0, -.44], [.09, -.44], [.115, -.45], [.115, -.485], [.0, -.49]], 6, [0, 0, 0], d, 9); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; m.tube([[Math.cos(a) * .098, -.17, Math.sin(a) * .098], [Math.cos(a) * .1, -.45, Math.sin(a) * .1]], .0085, 5, d, 9); } m.lathe([[.0, -.42], [.02, -.42], [.02, -.33], [.0, -.31]], 8, [0, 0, 0], [.8, .75, .65], 0);
  g.lathe([[0, -.178], [.084, -.18], [.09, -.31], [.084, -.438], [0, -.44]], 6, [0, 0, 0], [1, .60, .22], 4); return { m, g };
}
