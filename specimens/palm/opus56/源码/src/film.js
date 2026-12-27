// ───────── 剧本 ─────────
const $ = id => document.getElementById(id), AUTO = Q.has('auto');
let tweens = [], waiters = [], frames = [], DT = 1 / 60;
const E = { io: x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, o: x => 1 - Math.pow(1 - x, 3), i: x => x * x * x, l: x => x, s: x => x * x * (3 - 2 * x) };
const wait = s => new Promise(r => waiters.push({ t: T + s, r })), frame = () => new Promise(r => frames.push(r));
const lerpv = (a, b, x) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * x) : a + (b - a) * x;
function tw(obj, o, dur, ease) { for (const k in o) { tweens = tweens.filter(w => !(w.o === obj && w.k === k)); if (!dur) { obj[k] = Array.isArray(o[k]) ? o[k].slice() : o[k]; continue; } tweens.push({ o: obj, k, a: Array.isArray(obj[k]) ? obj[k].slice() : obj[k], b: o[k], t: T, d: dur, e: E[ease || 'io'] }); } return wait(dur || 0); }
const to = (o, d, e) => tw(P, o, d, e), po = (o, d, e) => tw(st, o, d, e);
// 文字
const lineEl = $('line'), hintEl = $('hint'), bigEl = $('big');
function put(el, txt) { if (txt) { el.innerHTML = txt; void el.offsetWidth; el.classList.add('on'); } else el.classList.remove('on', 'dim'); }
async function say(t, dur = 3.8, gap = .6) { put(lineEl, t); await wait(dur); put(lineEl, ''); await wait(gap + .7); }
// 镜头：目标值 + 平滑跟随
const cv = { e: [2, 1.6, 8.4], t: [0, .9, 2], fov: 50, ap: .012, sig: 1 }; let camK = 2.2, camFn = null, par = [0, 0];
function shot(fn, k = 2.2) { camFn = fn; camK = k; }
const cutTo = fn => { camFn = fn; const c = fn(); cv.e = c.e.slice(); cv.t = c.t.slice(); cv.fov = c.fov || 50; cv.ap = c.ap || .005; cv.sig = c.sig || 1; };
function camTick() {
  if (!camFn) return; const c = camFn(), a = 1 - Math.exp(-DT * camK); cv.e = v3.mix(cv.e, c.e, a); cv.t = v3.mix(cv.t, c.t, a); cv.fov = mix(cv.fov, c.fov || 50, a); cv.ap = mix(cv.ap, c.ap || .005, a); cv.sig = Math.exp(mix(Math.log(cv.sig), Math.log(c.sig || 1), a)); P.ap = cv.ap; cam.sig = cv.sig;
  par[0] = mix(par[0], ptr.nx, 1 - Math.exp(-DT * 1.8)); par[1] = mix(par[1], ptr.ny, 1 - Math.exp(-DT * 1.8)); const d = v3.sub(cv.t, cv.e), L = v3.len(d), r = v3.norm(v3.cross(d, [0, 1, 0])), pk = (c.par === undefined ? .045 : c.par) * L;
  cam.e = v3.add(cv.e, v3.add(v3.mul(r, par[0] * pk), [0, par[1] * pk * .6 + Math.sin(T * .5) * .004 * L, 0])); cam.e[1] = Math.max(chain ? -1e9 : .12, cam.e[1]); cam.t = cv.t; P.fov = cv.fov;
}
// ───────── 指针 ─────────
const ptr = { x: 0, y: 0, nx: 0, ny: 0, down: false, seen: false, press: 0 }; let onPress = null;
function setPtr(e) { ptr.x = e.clientX; ptr.y = e.clientY; ptr.nx = e.clientX / innerWidth * 2 - 1; ptr.ny = 1 - e.clientY / innerHeight * 2; ptr.seen = true; }
addEventListener('pointermove', setPtr); addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('button')) return; setPtr(e); ptr.down = true; ptr.press = T; Snd.wake(); if (onPress) onPress(); }); for (const k of ['pointerup', 'pointercancel', 'blur']) addEventListener(k, () => { ptr.down = false; }); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'Space' || e.code === 'Enter') { ptr.down = true; ptr.key = true; Snd.wake(); if (onPress) onPress(); } }); addEventListener('keyup', e => { if (e.code === 'Space' || e.code === 'Enter') { ptr.down = false; ptr.key = false; } });
const press = () => AUTO ? wait(1.2) : new Promise(r => { onPress = () => { onPress = null; r(); }; });
// 指针落在玻璃罩里的哪一点（本层坐标）。指大世界和指小世界，说的是同一个地方
let handH = .10, handOn = false, handT = [.08, .56, .14], fine = 1;
function pick() {
  const [o, d] = ray(ptr.nx, ptr.ny); let best = null; const y = C[1] + handH; const t = (y - o[1]) / d[1]; if (t > 0) { const p = v3.add(o, v3.mul(d, t)); if (Math.hypot(p[0], p[2]) < .62) best = p; }
  if (!best) { const Y = handH * S, u = (Math.min(Y, 1.2) - o[1]) / d[1]; if (u > 0 && u < 40) { const p = v3.add(o, v3.mul(d, u)); best = [p[0] / S, y, p[2] / S]; } }
  if (!best) best = [clamp(-ptr.nx * .3, -.35, .35), y + Math.max(0, ptr.ny) * .12, .12]; if (spot) { const w = spot(), s = proj(w), k = 1 - E.s(clamp((Math.hypot((s[0] - ptr.nx) * innerWidth / innerHeight, s[1] - ptr.ny) - .10) / .22)); if (s[2] > 0) best = [mix(best[0], w[0], k), best[1], mix(best[2], w[2], k)]; } const r = Math.hypot(best[0], best[2]); if (r > .43) { best[0] *= .43 / r; best[2] *= .43 / r; } return best;
}
let auto = null; // 自动试玩时手要去的地方
function handTick() { if (!handOn) return; const g = AUTO && auto ? auto : ptr.seen ? pick() : [.05, C[1] + handH, .16]; if (ptr.seen || AUTO) handT = g; const a = 1 - Math.exp(-DT * 7); const p0 = st.h; st.h = v3.mix(st.h, [handT[0], C[1] + handH, handT[2]], a); const v = v3.len(v3.sub(st.h, p0)) / DT; Snd.move(v); if (st.reach > .5) P.shake = Math.max(P.shake, Math.min(.35, v * .25)); }
const mini = p => v3.add(C, v3.mul(p, 1 / S)), macro = p => v3.mul(v3.sub(p, C), S);
// ───────── 走路 ─────────
let walkTo = null, lastStep = 0;
function walkTick() {
  const s = st; let sp = 0; if (walkTo) { const d = [walkTo[0] - s.pos[0], 0, walkTo[2] - s.pos[2]], L = v3.len(d); if (L > .03) { sp = Math.min(1, L / .25) * (walkTo.v || 1); let a = Math.atan2(d[0], d[2]) - s.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); s.yaw += a * (1 - Math.exp(-DT * 6)); const m = Math.min(L, sp * DT * 1.05); let q = v3.add(s.pos, [Math.sin(s.yaw) * m * Math.max(.2, Math.cos(a)), 0, Math.cos(s.yaw) * m * Math.max(.2, Math.cos(a))]); s.pos = q; } }
  s.walk = mix(s.walk, sp > .05 ? Math.min(1, sp + .15) : 0, 1 - Math.exp(-DT * 7)); s.walkP += DT * 8.2 * Math.max(s.walk > .05 ? .35 : 0, sp); const st_ = Math.floor(s.walkP / Math.PI); if (st_ !== lastStep) { lastStep = st_; if (s.walk > .25) { const near = 1 - clamp((v3.len(s.pos) - .8) / 5); Snd.step(near); P.shake = Math.max(P.shake, .25 + .75 * near); } }
}
// ───────── 提示光点（玻璃罩里要去的位置）─────────
const spots = $('spot'); let spot = null; function spotTick() { if (!spot) { spots.classList.remove('on'); return; } const p = proj(spot()); if (p[2] <= 0) { spots.classList.remove('on'); return; } spots.classList.add('on'); spots.style.transform = `translate(${(p[0] * .5 + .5) * innerWidth}px,${(.5 - p[1] * .5) * innerHeight}px)`; }
const ringEl = $('ring'); const ringSet = c => ringEl.style.setProperty('--c', c);
const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

// 镜头位
const V_ = {
  walk: () => { const p = st.pos, k = clamp((p[2] - 1) / 4.4); return { e: [p[0] + mix(1.0, .55, k), mix(1.35, 1.5, k), p[2] + mix(1.9, 2.6, k)], t: [p[0] + mix(.25, .42, k), mix(.70, .85, k), p[2] - mix(.8, 2.2, k)], fov: 48, ap: .007 }; },
  close: () => ({ e: [.40, .86, -.50], t: [.0, .60, .16], fov: 48, ap: .007, sig: .6 }), tiny: () => ({ e: [.075, .515, -.070], t: [-.004, .503, .045], fov: 50, par: .08, ap: .006, sig: .09 }),
  poster: () => ({ e: [.26, .60, -1.72], t: [.06, 1.06, .4], fov: 60 }), up: () => ({ e: [.5, .42, -.95], t: [.15, 2.35, 2.2], fov: 72, par: .03 }),
  play: () => ({ e: [.12, .88, -1.22], t: [.04, .84, .4], fov: 62 })
};
const DAWN = { skT: [.13, .29, .58], skH: [.98, .60, .42], fogC: [.80, .55, .47], sunC: [3.3, 2.05, 1.15], ambT: [.34, .42, .58], ambB: [.25, .17, .12], sunD: v3.norm([-.52, .49, .72]), dawn: 1, wet: .10, rain: 0, fog: .0115, expo: .95, warm: 1, vig: .6 };
const START = { P: { ...P }, st: JSON.parse(JSON.stringify(st)), lan: JSON.parse(JSON.stringify(lantern)), orb: JSON.parse(JSON.stringify(orb)) };
// 拖着东西走：手里的小东西和天上那只手里的大东西，是同一个动作
async function carryItem(getP, setP, target, snap, lift, auto1) {
  spot = getP; let held = false; handH = .075;
  if (AUTO) auto = getP();
  for (; ;) { await frame(); const near = dist2(st.h, getP()) < .07; const want = AUTO ? near : ptr.down && near; fine = 1; if (want) { held = true; break; } st.curl = mix(st.curl, near ? .45 : .22, .1); }
  spot = target; Snd.grab(); tw(st, { curl: .95 }, .3); let t0 = T; if (AUTO) auto = auto1;
  for (; ;) { await frame(); handH = mix(handH, lift, 1 - Math.exp(-DT * 3)); setP(st.h, Math.min(1, (T - t0) * 2)); const ok = dist2(st.h, target()) < snap; if (ok && T - t0 > .8 && (AUTO || !ptr.down || dist2(st.h, target()) < snap * .45)) break; }
  spot = null; tw(st, { curl: .22 }, .5);
}
// 按住：在玻璃罩里的某处停留
async function holdAt(target, sec, { need = .075, free = false, step } = {}) { let c = 0; const t0 = T; if (AUTO && target) auto = target(); spot = target; while (c < 1) { await frame(); const on = (AUTO ? T - t0 > 1 : ptr.down) && (free || ptr.key || dist2(st.h, target()) < need); c = clamp(c + DT * (on ? 1 / sec : -.5 / sec)); ringSet(c); hintEl.classList.toggle('dim', c > .06); if (step) step(c, on); } spot = null; ringSet(0); hintEl.classList.remove('dim'); }

const ACT = {};
ACT.gate = async () => {
  cutTo(() => ({ e: [st.pos[0] + 1.15, .95, st.pos[2] - 2.0], t: [st.pos[0] - .12, .80, st.pos[2]], fov: 36, par: .03, ap: .011 })); P.fade = 0; to({ fade: 1 }, 3); $('gate').classList.add('on'); await press(); $('gate').classList.remove('on'); Snd.init(); Snd.rain(1); await wait(1.8);
};
ACT.rain = async () => {
  po({ hP: -.12 }, 3); await say('雨下了很久。', 3.4); po({ hP: .12, hY: .3 }, 2.5); await say('你一直站在院子里，等一个人来接。', 4.6, .2); po({ hY: 0, hP: 0 }, 2); shot(V_.walk, 1.1); await wait(3.2); Snd.music('box', .55);
  put(hintEl, '按住前面的地面，走过去'); const goal = [0, 0, .82], t0 = T; spot = () => [0, .95, 0]; let went = false, idle = 0;
  for (; ;) { await frame(); if (AUTO ? T - t0 > .5 : ptr.down) { if (!went) { went = true; } if (hintEl.classList.contains('on')) { put(hintEl, ''); spot = null; } idle = 0; walkTo = goal.slice(); walkTo.v = 1; } else { walkTo = null; if (went && (idle += DT) > 1.6 && !spot) { put(hintEl, '按住，继续走'); spot = () => [0, .95, 0]; } } const L = dist2(st.pos, goal); if (L < 1.7 || (went && L < 2.4)) break; }
  put(hintEl, ''); spot = null; walkTo = goal.slice(); walkTo.v = .75; while (dist2(st.pos, goal) > .05) await frame(); walkTo = null; st.pos = goal.slice(); po({ yaw: st.yaw > 0 ? Math.PI : -Math.PI }, .6); po({ lean: .42, hP: .38 }, 2.2);
};
ACT.dome = async () => {
  st.pos = [0, 0, .82]; if (Math.abs(Math.abs(st.yaw) - Math.PI) > .5) st.yaw = Math.PI; if (!st.lean) po({ lean: .42, hP: .38 }, 2); shot(V_.close, .75); await wait(1.6);
  await say('是一个玻璃罩。', 3); await say('里面，也在下雨。', 3.2); shot(V_.tiny, .8); await wait(1.2); await say('里面，也站着一个人。', 3.6); await say('穿着和你一样的雨衣，低着头，在看什么。', 4.6);
  shot(V_.close, .8); put(hintEl, '把手伸进去'); handH = .10; st.h = [.1, .75, .5]; handOn = true; auto = [.02, 0, .10]; to({ hitA: 1 }, 1); Snd.glass(); await po({ reach: 1, lean: .72, hP: .3 }, 2.0); Snd.music('hush', .5);
  const t0 = T; let mv = 0, p0 = st.h; while (mv < .28 && T - t0 < 7) { await frame(); mv += v3.len(v3.sub(st.h, p0)); p0 = st.h; if (AUTO) auto = [.12 * Math.sin(T * 1.6), 0, .10 + .06 * Math.cos(T * 1.3)]; } put(hintEl, ''); await wait(.6);
  // 抬头
  handOn = false; tw(st, { h: [.20, .555, .20] }, 3.6); Snd.swell(5.5); shot(() => ({ e: [.42, .52, -1.25], t: [.0, .9, .6], fov: 60 }), .9); await wait(1.8); po({ hP: -.35 }, 2.8); shot(V_.poster, .55); await wait(2.4); flash(1.25); Snd.thunder(1); await wait(.35); flash(2.2); shot(V_.poster, .5); await wait(4.2); po({ hP: .28 }, 2); flash(.7); Snd.thunder(.45); await wait(1.4);
  await say('……', 2.2, .1); handOn = true; put(lineEl, '你动一下，天上就动一下。'); put(hintEl, '试试看'); const t1 = T; while (T - t1 < 8.5) { await frame(); if (T - t1 > 4.5) put(lineEl, ''); if (AUTO) auto = [.17 * Math.sin(T * 1.1), 0, .14 + .10 * Math.cos(T * .8)]; } put(hintEl, ''); await wait(.6);
};
async function flash(a) { P.flash = a; await wait(.07); P.flash = a * .25; await wait(.08); P.flash = a; to({ flash: 0 }, .9, 'o'); }
ACT.lamp = async () => {
  ensure(); Snd.music('box', .6); shot(V_.play, .8); await say('它的灯，掉在了地上。', 3.4, .1); put(hintEl, '按住那盏灯，把它挂回灯柱');
  const L = lantern, up = [0, 0, 0]; await carryItem(() => mini([L.p[0], 0, L.p[2]]), (h, k) => { const q = macro(h); L.p = v3.mix(L.p, [q[0], q[1] - .22, q[2]], .25 + .4 * k); L.tilt = mix(L.tilt, .0, .12); L.sw = Math.sin(T * 5) * .18; }, () => mini([HOOK[0], HOOK[1], HOOK[2]]), .042, .128, [HOOK[0] / S, 0, HOOK[2] / S]);
  put(hintEl, ''); tw(L, { p: HOOK.slice(), tilt: 0, yaw: 0 }, .7, 's'); handH = .15; Snd.clank(); (async () => { const t0 = T; while (T - t0 < 6) { L.sw = Math.sin((T - t0) * 4.2) * .32 * Math.exp(-(T - t0) * .6); await frame(); } L.sw = 0; })();
  await wait(1.0); Snd.light(); to({ lamp: 1.25 }, 1.6, 'o'); to({ skT: [.040, .052, .082], skH: [.11, .13, .165], ambT: [.12, .155, .20] }, 3); auto = [.12, 0, .22]; await wait(1.6); shot(V_.poster, .7); await say('你替它点亮了一盏灯。', 3.6); await say('有人，也替你点亮了一盏。', 4.2);
};
ACT.shield = async () => {
  ensure(); if (!P.lamp) { P.lamp = 1.25; Object.assign(lantern, { p: HOOK.slice(), tilt: 0, yaw: 0, sw: 0 }); } shot(V_.play, .8); handH = .115; await say('可它还淋着雨。', 3.2, .1); put(hintEl, '用手，替它挡一挡'); po({ curl: .06 }, 1);
  const tgt = () => mini([st.pos[0], 0, st.pos[2] - .05]); let was = false; await holdAt(tgt, 5.5, { free: false, need: .06, step: (c, on) => { const near = AUTO ? c > 0 : dist2(st.h, tgt()) < .06; st.shield = mix(st.shield || 0, near ? 1 : 0, 1 - Math.exp(-DT * 6)); Snd.muffle(st.shield); if (c > .16 && !was) { was = true; shot(() => ({ e: [-.95, .66, -1.15], t: [.05, 1.25, .75], fov: 58 }), .7); po({ hP: -.28 }, 2.5); } } });
  put(hintEl, ''); auto = tgt(); await say('雨，停在了你的头顶。', 4.4); po({ hP: .28 }, 2); await wait(.4);
};
ACT.orb = async () => {
  ensure(); if (!P.lamp) { P.lamp = 1.25; Object.assign(lantern, { p: HOOK.slice(), tilt: 0, yaw: 0, sw: 0 }); } Snd.muffle(0); tw(st, { shield: 0 }, 1.2); handOn = false; shot(() => ({ e: [-.55, .98, -.62], t: [.05, .84, .62], fov: 44 }), .9); await po({ reach: 0, lean: .15, hP: .42 }, 1.8); to({ hitA: 0 }, .8); Snd.music('hush', .5);
  // 口袋里的光
  orb.on = 1; orb.r = .030; P.orbI = 0; const follow = () => { if (orb.mode === 1) { orb.p = v3.add(palmL, [0, .034, 0]); } }; ticks.push(follow); orb.mode = 1; st.h = [.0, .80, .46]; st.hand = 1; po({ reach: 1 }, 1.8); await wait(.9); to({ orbI: 1 }, 2); Snd.light(1); await wait(.6); await say('口袋里，还剩最后一点光。', 4.2, .1); shot(V_.play, .8);
  put(hintEl, '把它放进去'); handOn = true; handH = .16; po({ lean: .72, hP: .3 }, 1.8); to({ hitA: 1 }, 1); Snd.glass(); auto = [-.02, 0, .02]; const t0 = T; const g = [-.03, C[1], .0]; spot = () => [g[0], C[1] + .06, g[2]];
  for (; ;) { await frame(); const inn = Math.hypot(st.h[0], st.h[2]) < .30; if (AUTO ? T - t0 > 3 : (ptr.down && inn && T - t0 > 1.6)) break; } spot = null; put(hintEl, ''); shot(V_.poster, .55); Snd.swell(6);
  // 松手：对你是一点点，对里面是整个天空
  const p0 = orb.p.slice(); orb.mode = 2; const sun = [-.215, C[1] + .205, .30]; const t1 = T; const rise = () => { if (orb.mode !== 2) return; const x = E.s(clamp((T - t1) / 11)); const m = [mix(p0[0], sun[0], x), mix(p0[1], sun[1], x) + Math.sin(x * Math.PI) * .03, mix(p0[2], sun[2], x)]; orb.p = m; orb.r = mix(.030, .040, x); }; ticks.push(rise);
  await wait(.6); po({ hand: 0, curl: .2 }, 2); handH = .20; auto = [.2, 0, .3]; await wait(1.6); Snd.rain(0, 7); to({ rain: 0 }, 6, 'l'); po({ hP: -.42, lean: .3 }, 4); to({ hitA: 0 }, 3); (async () => { handOn = false; await po({ reach: 0 }, 2.6); })(); to({ orbI: 1.5 }, 5);
  Snd.music('dawn', 1); await wait(1.8); to(DAWN, 11, 's'); to({ petal: .75 }, 9); to({ grow: 1 }, 14, 's'); to({ lamp: .5 }, 9); shot(() => ({ e: [.75, .55, -2.3], t: [.0, 1.45, .7], fov: 62 }), .35); await wait(3.5);
  await say('你只有这么一点点。', 3.8); await say('可是对它来说，', 2.6, .1); shot(() => ({ e: [5.6, 2.3, -5.2], t: [.2, 2.3, 1.6], fov: 58 }), .22); await say('是整个天亮。', 5.2, 1.5); orb.mode = 3; to({ orbI: 0 }, 4);
};
ACT.gaze = async () => {
  ensure(); if (P.dawn < 1) dawnNow(); orb.on = 0; po({ lean: .0, reach: 0, sad: 1 }, 2); po({ hP: -.50 }, 3); shot(() => ({ e: [.55, .62, -1.95], t: [-.02, 1.22, .6], fov: 60 }), .5); Snd.music('hush', .7); await wait(2.2);
  await say('天亮了。它还站在那里。', 3.8); await say('它在抬头等。', 3.4); shot(() => ({ e: [.8, .50, -1.7], t: [.1, 2.2, 1.6], fov: 66 }), .5); await say('天上的那个人，也在抬头等。', 4.4); shot(() => ({ e: [-.10, .66, -1.15], t: [0, .62, .25], fov: 46 }), .6); await say('每一个都在等，', 2.8, .1); await say('没有一个，低下头。', 4);
  put(hintEl, '按住，低下头'); shot(() => ({ e: [.35, .60, -1.80], t: [.02, 1.12, .5], fov: 62 }), .7); await holdAt(null, 4, { free: true, step: c => { const x = E.s(c); st.hP = mix(-.50, .52, x); st.lean = .30 * x; } }); put(hintEl, ''); Snd.light(1); po({ sad: 0, smile: .6 }, 3); shot(() => ({ e: [.30, .52, -1.62], t: [.02, 1.22, .5], fov: 62 }), .4);
  await wait(1.8); await say('你低下头的那一刻，', 3.2, .1); await say('天上的人，也低下了头。', 5, .6);
};
ACT.lift = async () => {
  ensure(); if (P.dawn < 1) dawnNow(); orb.on = 0; Object.assign(st, { sad: 0, smile: .6, lean: .30, hP: .52, reach: 0 }); handOn = false; st.hand = 1; st.curl = .2; st.h = [.02, .75, .5]; hideFar = true; shot(V_.play, .7); Snd.music('hush', .7); await wait(.8); put(hintEl, '按住那个小小的自己，把手伸给它'); const me = () => mini([0, .6, .82]); spot = me;
  handH = .10; const seat = [0, C[1] + .0035, .041]; const t0 = T; let c = 0; for (; ;) { await frame(); const [o, d] = ray(ptr.nx, ptr.ny); const m = me(); const s = proj(m), near = Math.hypot((s[0] - ptr.nx) * innerWidth / innerHeight, s[1] - ptr.ny) < .28; if (AUTO ? T - t0 > 2 : ptr.down && (near || ptr.key)) break; } spot = null; put(hintEl, '别松手');
  // 手掌贴地，它走上来
  to({ hitA: 1 }, 1); Snd.glass(); shot(() => ({ e: [.62, .50, -1.30], t: [-.05, .72, .75], fov: 56 }), .7); po({ reach: 1, lean: .78, hP: .42 }, 2.4); st.h = [.02, .62, .30]; const down = { h: [0, seat[1] - .004, .045] }; tw(st, down, 2.8, 's'); Snd.swell(5); await wait(2.9); P.shake = 1; Snd.thud(); await wait(.7);
  // 从此刻起，换成“一只手托着一个人”的链条
  put(hintEl, '别松手'); chainP = seat.slice(); chain = 1; let u = 0; const dur = 13; const camL = () => { const w = macro(chainP); const k = E.s(clamp(u * 1.3)); return { e: v3.add(w, v3.mix([.95, .62, -1.55], [.42, .98, -1.55], k)), t: v3.add(w, v3.mix([0, .8, .2], [-.02, 1.16, .5], k)), fov: mix(56, 58, k) }; }; shot(camL, 3.2);
  Snd.music('rise', 1); st.carryP = seat.slice(); let said = 0; const end = [0, .765, .445]; to({ hitA: 0 }, 3);
  while (u < 1) { await frame(); const on = AUTO || ptr.down; u = clamp(u + DT * (on ? 1 : .0) / dur); hintEl.classList.toggle('dim', u > .1); if (!on && u > .02) hintEl.classList.remove('dim'); ringSet(u); const x = E.s(clamp(u / .92)); const p = [Math.sin(x * Math.PI) * -.015, mix(seat[1], end[1], E.s(clamp(x * 1.15))), mix(seat[2], end[2], E.s(clamp(x * 1.2 - .2)))]; chainP = p; st.carryP = p; st.h = v3.add(p, [0, -.004, 0]); st.carry = E.s(clamp(u * 1.9 - .6)); st.lean = mix(.78, .10, E.s(clamp(u * 1.25))); st.hP = mix(.42, .50, x); if (u > .55 && !said) { said = 1; put(hintEl, ''); say('你等了这么久的那只手，', 3.6, .1).then(() => say('原来是你自己的。', 5.5)); } }
  put(hintEl, ''); ringSet(0); st.carry = 1; await wait(3.4);
};
ACT.zoom = async () => {
  if (P.dawn < 1) dawnNow(); ensure(); Object.assign(st, { sad: 0, smile: .8, lean: .10, hP: .50, reach: 1, carry: 1, hand: 1, h: [0, .761, .445] }); chainP = [0, .765, .445]; st.carryP = chainP.slice(); st.h = v3.add(chainP, [0, -.004, 0]); if (chain !== 1) { chain = 1; }
  // 院子退成光，只剩一层托着一层。镜头换到“链条坐标”，画面不变
  const w = macro(chainP), off = v3.sub(w, FEET); if (cv.t[1] < 2) { cv.e = v3.add(w, [.42, .98, -1.55]); cv.t = v3.add(w, [-.02, 1.16, .5]); cv.fov = 58; } shot(null); camFn = null; cam.e = cv.e; cam.t = cv.t; Snd.music('peak', 1);
  await to({ skT: [.95, .62, .44], skH: [1.05, .74, .54], fogC: [1.0, .70, .50], fog: .05, ambT: [.52, .50, .56], ambB: [.40, .28, .20] }, 3.2, 's'); P.env = 0; chain = 2; const e0 = v3.sub(cv.e, off), t0 = v3.sub(cv.t, off); to({ fog: .030, shR: 1.5 }, .01); P.shC = [0, .6, .55]; P.ap = .0022;
  const H0 = v3.mul(v3.sub(chainP, v3.mul(FEET, 1 / S)), 1 / (1 - 1 / S)); // 相似变换的不动点
  let z = 0, v = 0; const t1 = T, DUR = 34, LAY = 9; const at = (p, k) => v3.add(H0, v3.mul(v3.sub(p, H0), k)); let lastL = 0; cam.sig = 1;
  const zz = x => { x = clamp(x); return LAY * (x < .5 ? Math.pow(2 * x, 2.2) / 2 : 1 - Math.pow(2 - 2 * x, 2.2) / 2); }; zoomZ = 0;
  const lines = [[5, '每一个你，'], [9, '都被另一个你，'], [13, '捧在掌心里。']]; let li = 0;
  while (T - t1 < DUR) { await frame(); const q = (T - t1) / DUR; z = zz(q); zoomZ = z; const f = z - Math.floor(z), k = Math.pow(S, f); const rot = Math.sin(q * Math.PI * 2) * .62; const R = M4.ry(rot); let e = v3.add(H0, M4.d(R, v3.sub(e0, H0))), t = v3.add(H0, M4.d(R, v3.sub(t0, H0))); cam.sig = k; cam.e = at(e, k); cam.t = at(t, k); P.fov = 58 + 8 * Math.sin(q * Math.PI); if (Math.floor(z + .35) !== lastL) { lastL = Math.floor(z + .35); Snd.layer(lastL); } if (li < 3 && T - t1 > lines[li][0]) { say(lines[li][1], li === 2 ? 5 : 2.9, 0); li++; } }
  cam.sig = 1; cam.e = e0; cam.t = t0; cv.e = e0.slice(); cv.t = t0.slice(); cv.fov = 58; to({ white: 1.15 }, 1.6, 'i'); await wait(1.6);
};
let zoomZ = 0;
ACT.home = async () => {
  // 最外面的一层：真正的院子，雨后，没有人在天上。她捧着小小的自己
  dawnNow(); P.env = 1; P.shR = START.P.shR; P.shC = null; chain = 3; chainP = [0, .765, .445]; Object.assign(st, { pos: [2.05, 0, 3.0], yaw: Math.PI + .35, sad: 0, smile: 1, lean: .04, hP: .46, hY: 0, carry: 1, reach: 0, walk: 0 }); orb.on = 0; solo = true; P.white = 1.15; cam.sig = 1;
  const f = () => M4.p(B, [0, .82, .30]); cutTo(() => ({ e: [st.pos[0] - .95, 1.02, st.pos[2] - 1.25], t: [st.pos[0] - .04, .86, st.pos[2]], fov: 40 })); Snd.music('end', .9); to({ white: 0 }, 3.5, 'o'); await wait(4.2); await say('下次再下雨的时候，', 3.4, .1); po({ blink: 0 }, 0); closeEyes = 1; await say('记得低头，看看它。', 4.8, .4);
  shot(() => ({ e: [-1.3, 1.35, -4.9], t: [.55, 2.0, 2.2], fov: 50 }), .17); closeEyes = 0; await wait(5.5); put(bigEl, '掌 心'); await wait(5.2); put(bigEl, ''); await wait(1.6); $('end').classList.add('on'); done = true;
};
let closeEyes = 0, ceK = 0; let done = false, solo = false; const ticks = [];
const ensure = () => { if (chain === 0) { st.pos = [0, 0, .82]; if (Math.abs(Math.abs(st.yaw) - Math.PI) > .3) st.yaw = Math.PI; if (!st.reach && ['lamp', 'shield'].includes(window.__act)) { st.reach = 1; st.lean = .72; st.hP = .3; P.hitA = 1; handOn = true; st.h = [.05, .56, .15]; } } if (!camFn) cutTo(V_.play); P.fade = 1; };
const dawnNow = () => { Object.assign(P, DAWN, { grow: 1, petal: .75, lamp: .5, orbI: 0, hitA: 0, flash: 0 }); Object.assign(lantern, { p: HOOK.slice(), tilt: 0, yaw: 0, sw: 0 }); };
const ORDER = ['gate', 'rain', 'dome', 'lamp', 'shield', 'orb', 'gaze', 'lift', 'zoom', 'home'];
async function play() { let i = Math.max(0, ORDER.indexOf(Q.get('from'))); if (i > 0) { P.fade = 1; Snd.init(); Snd.rain(i < 6 ? 1 : 0); if (i > 1) { st.pos = [0, 0, .82]; st.yaw = Math.PI; st.lean = .42; st.hP = .38; } } for (; i < ORDER.length; i++) { window.__act = ORDER[i]; if (Q.has('manual')) console.log(ORDER[i], 'T=' + T.toFixed(1)); await ACT[ORDER[i]](); } window.__act = 'done'; }
$('again').onclick = () => location.search.includes('from') ? (location.search = '') : location.reload();

// ───────── 主循环 ─────────
let blinkAt = 3, nf = 0;
// 自动画质：慢了就降一档；降了却没变快（瓶颈不在像素）就退回去，不白白牺牲清晰度
const QL = { ups: 0, sum: 0, n: 0, ms: 16, before: 0, skip: 40, top: 1, hold: 0 };
function quality(raw) {
  if (QL.skip > 0) { QL.skip--; return; } if (raw > .4) return; QL.sum += raw; QL.n++; if (QL.sum < (QL.sum / QL.n > .032 ? .6 : 1.2)) return; const ms = QL.sum / QL.n * 1000; QL.sum = QL.n = 0; QL.hold--; const minS = Math.min(1, 460 / (RH / renderScale));
  const set = v => { renderScale = v; QL.skip = 14; };
  if (QL.before) { const gain = QL.before / ms; QL.before = 0; if (gain < 1.06 && ms > 18.5 && ms < 24) { set(Math.min(1, renderScale / .8)); QL.hold = 12; return; } }
  if (ms > 20.5 && renderScale > minS + .01 && QL.hold <= 0) { QL.before = ms; set(Math.max(minS, renderScale * (ms > 32 ? .64 : .8))); return; }
  if (ms < 17.4 && renderScale < 1 && QL.hold <= -5 * (1 + QL.ups * 2)) { QL.ups++; QL.hold = 4; set(Math.min(1, renderScale / .8)); }
}
function logic(dt) {
  T += dt; DT = dt; Snd.sync(dt); for (const w of tweens) { const x = clamp((T - w.t) / w.d); w.o[w.k] = lerpv(w.a, w.b, w.e(x)); } tweens = tweens.filter(w => T - w.t < w.d); { const f = frames; frames = []; f.forEach(r => r()); } const due = waiters.filter(w => w.t <= T); if (due.length) { waiters = waiters.filter(w => w.t > T); due.forEach(w => w.r()); }
  P.shake *= Math.exp(-dt * 5); walkTick(); handTick(); for (const f of ticks) f(); ceK = mix(ceK, closeEyes, 1 - Math.exp(-dt * 6)); if (ceK > .02) st.blink = ceK * 1.05; else if (T > blinkAt) { const x = (T - blinkAt) / .17; st.blink = x < 1 ? Math.sin(x * Math.PI) * 1.3 : 0; if (x >= 1) blinkAt = T + 1.6 + Math.random() * 3.6; } camTick(); if (cam.e.some(isNaN)) console.error('NaN camera'); spotTick(); Snd.tick();
}
let lastT = 0; function loop(t) { requestAnimationFrame(loop); const raw = (t - lastT) / 1000 || .016; lastT = t; const dt = clamp(raw, .001, .1); logic(dt); render(); nf++; if (!Q.has('rs')) quality(raw); }
(async () => { const bar = $('bar'); let i = 0; for (const f of BUILD) { f(); bar.style.width = (++i / BUILD.length * 80) + '%'; await new Promise(r => setTimeout(r, 16)); } resize(true); Snd.lt = 0; const f = P.fade; P.fade = 0; render(); P.fade = f; bar.style.width = '100%'; await new Promise(r => setTimeout(r, 250)); $('load').classList.add('off'); window.__ready = true; play().catch(e => console.error('film', e && e.stack || e));
  if (Q.has('manual')) window.__adv = (s, rs = 1 / 30) => { const n = Math.max(1, Math.round(s / rs)); let k = 0; return new Promise(res => { const go = async () => { for (let q = 0; q < 30 && k < n; q++, k++) { logic(rs); await Promise.resolve(); await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); } if (k < n) go(); else { render(); res([T, window.__act, chain, gl.getError()]); } }; go(); }); }; else requestAnimationFrame(loop); })();
if (Q.has('dev') || Q.has('manual')) { window.__s = { st, P, cam, lantern, orb, ptr, get T() { return T; }, get nf() { return nf; }, get RH() { return RH; }, proj, mini, get spot() { return spot && spots.classList.contains('on') ? proj(spot()) : null; }, get done() { return done; }, Snd, render, gl, set rs(v) { renderScale = v; }, G }; }
if (Q.has('offaudio')) window.__wav = async () => { const b = await Snd.ctx.startRendering(), n = b.length, o = new Int16Array(n * 2), l = b.getChannelData(0), r = b.getChannelData(1); let pk = 0; for (let i = 0; i < n; i++) { pk = Math.max(pk, Math.abs(l[i]), Math.abs(r[i])); o[i * 2] = clamp(l[i], -1, 1) * 32767; o[i * 2 + 1] = clamp(r[i], -1, 1) * 32767; } let s = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return [pk, btoa(s)]; };
