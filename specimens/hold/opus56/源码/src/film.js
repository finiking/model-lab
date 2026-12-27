// ───────────────────────── 剧本 ─────────────────────────
const $ = id => document.getElementById(id); const AUTO = Q.has('auto');
let tweens = [], waiters = [], frames = [], down = false, startedAt = 0, beatsSeen = 0, lastBeat = -9, onPress = null, holding = null;
const E = { io: x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, o: x => 1 - Math.pow(1 - x, 3), i: x => x * x * x, l: x => x, s: x => x * x * (3 - 2 * x) };
const wait = s => new Promise(r => waiters.push({ t: T + s, r }));
const frame = () => new Promise(r => frames.push(r));
function to(o, dur, ease) { for (const k in o) { tweens = tweens.filter(w => w.k !== k); if (!dur) { P[k] = o[k]; continue; } tweens.push({ k, a: P[k], b: o[k], t: T, d: dur, e: E[ease || 'io'] }); } return wait(dur || 0); }
const set = o => to(o, 0);
const music = (prog, lv, vol) => { if (prog && prog !== Snd.prog) { Snd.prog = prog; Snd.bar = 0; } Object.assign(Snd.lv, { pad: 0, arp: 0, mel: 0, str: 0, bass: 0, choir: 0, spark: 0 }, lv); if (vol !== undefined) Snd.heartVol = vol; };

// 文字
const lineEl = $('line'), subEl = $('sub'), bigEl = $('big'), hudEl = $('hud'), hintEl = $('hint');
function put(el, txt) { if (txt) { el.innerHTML = txt; void el.offsetWidth; el.classList.add('on'); } else el.classList.remove('on'); }
async function say(txt, dur = 4.2, gap = .7) { put(lineEl, txt); await wait(dur); put(lineEl, ''); await wait(gap + .55); }
async function big(txt, dur = 4, gap = 1) { put(bigEl, txt); await wait(dur); put(bigEl, ''); await wait(gap + .6); }
// 宇宙年龄
const YR = 31557600; let age = null;
function fmt(y) { const s = y * YR; const n = (x, d) => x >= 100 ? Math.round(x).toLocaleString('en') : x.toFixed(d); if (s < 60) return Math.max(0, s).toFixed(0) + ' 秒'; if (s < 3600) return (s / 60).toFixed(0) + ' 分钟'; if (s < 86400) return (s / 3600).toFixed(0) + ' 小时'; if (y < 1) return (s / 86400).toFixed(0) + ' 天'; if (y < 1e4) return Math.round(y).toLocaleString('en') + ' 年'; if (y < 1e8) return n(y / 1e4, 0) + ' 万年'; return n(y / 1e8, y < 1e10 ? 1 : 0) + ' 亿年'; }
function years(a, b, dur, label = '宇宙诞生后') { age = { a: Math.log10(a), b: Math.log10(b), t: T, d: dur, label }; hudEl.classList.add('on'); }
function hudTick() { if (!age) return; const x = E.s(Math.min(1, (T - age.t) / age.d)); $('age').textContent = fmt(Math.pow(10, age.a + (age.b - age.a) * x)); $('lab').textContent = age.label; }

// 唯一的动作
const ring = $('ring');
async function hold(sec, { need = false, step = () => { }, label = '按住' } = {}) {
  let c = 0; put(hintEl, label); holding = true; const t0 = T; let autoD = false;
  while (c < 1) { await frame(); if (AUTO) autoD = T - t0 > 1.2; const d = down || autoD; c = Math.max(0, Math.min(1, c + DT * (d ? 1 / sec : -.7 / sec))); ring.style.setProperty('--c', c); hintEl.classList.toggle('dim', c > .06); Snd.charge(c); step(c); }
  put(hintEl, ''); if (need) { put(hintEl, '松手'); hintEl.classList.remove('dim'); const t1 = T; while (AUTO ? T - t1 < 1 : down) { await frame(); step(1); } put(hintEl, ''); }
  ring.style.setProperty('--c', 0); Snd.charge(0); holding = false;
}
const press = () => AUTO ? wait(1.5) : new Promise(r => { onPress = () => { onPress = null; r(); }; });
function ringWave(a, v = .5, w = .07) { set({ shR: 0, shW: w }); P.shA = a; P.shV = v; }

// ── 各幕 ──
const ACT = {};
ACT.prologue = async () => {
  set({ dist: 6.5, k: 1.2, curl: .25, gain: .42, fade: 0, apt: .22, twk: .4, fov: 45, yaw: 0, pitch: .1, yawV: .012 });
  genShape('dust'); while (genJob) await frame(); commitSlot(); resetFlag = 1; genShape('sing');
  to({ fade: 1 }, 3);
  $('gate').classList.add('on'); await new Promise(r => { if (AUTO) return wait(.5).then(r); onPress = () => { onPress = null; r(); }; });
  $('gate').classList.remove('on'); Snd.init(); Snd.amb(.02, 0); await wait(1.6);
  await say('把手放在胸口。', 3.2); put(lineEl, '找到你的心跳。'); await wait(3.0); put(lineEl, '');
  await wait(1.0); put(lineEl, '跟着它，一下，一下，按。'); put(hintEl, '空格 或 点击');
  const taps = [], dots = $('dots'); dots.classList.add('on'); dots.innerHTML = '<i></i>'.repeat(8);
  await new Promise(res => {
    const tap = () => { if (!startedAt) startedAt = T; hintEl.classList.remove('on'); taps.push(performance.now()); lastBeat = T; Snd.heart(Snd.now(), 1.1); ringWave(.5, .75, .09); impulse = .55; if (dots.children[taps.length - 1]) dots.children[taps.length - 1].className = 'f'; if (taps.length >= 8) { onPress = null; res(); } };
    onPress = tap; (async () => { let idle = T; while (onPress) { await frame(); if (AUTO && T - idle > .9) { idle = T; tap(); } if (!AUTO && taps.length === 0 && T - idle > 16) { put(lineEl, '找不到也没关系。随便按八下。'); idle = 1e9; } } })();
  });
  const iv = taps.slice(1).map((t, i) => t - taps[i]).sort((a, b) => a - b); let bpm = AUTO ? 68 : 60000 / iv[3]; while (bpm < 44) bpm *= 2; while (bpm > 124) bpm /= 2; Snd.bpm = +(Q.get('bpm') || Math.round(bpm));
  Snd.on = true; Snd.heartOn = true; Snd.next = Snd.now() + 60 / Snd.bpm; Snd.step = 0; put(lineEl, ''); await wait(1.2); dots.classList.remove('on');
  await say(`每分钟 ${Snd.bpm} 次。`, 3); await say('记住这个声音。', 3.2, .4);
  to({ gain: .0 }, 3); music('void', { pad: .7 }, .5); await wait(2.2); await big('按 住', 4.2, .6);
};
ACT.bang = async () => {
  music('void', { pad: .5 }, .35); to({ gain: .5, yawV: 0 }, 2);
  await say('一开始，什么都没有。', 3.4); await say('也可以说，一切都在这里了。', 3.6, .3);
  set({ swirl: 6, swA: 1, stag: 1.2, apt: .3 }); to({ dist: 4.2, gain: 1 }, 6);
  await hold(5.5, { need: true, step: c => { if (P.animB !== undefined && c < 1) P.morph = E.s(c); if (c >= 1 && P.morph > 0) { commitSlot(); genShape('web'); } P.k = 1.2 + 30 * c * c * c; P.lens = c * 1.2; P.shake = c * c * c * 1.3; P.curl = .25 * (1 - c); P.gain = 1 + 9 * c * c; P.speedC = .6 * c; } });
  // 松手
  while (genJob) await frame();
  Snd.boom(1, 7); set({ k: 0, drag: .9, curl: 1.1, curlF: 1.2, swA: .3, shake: 3, flash: 5, lens: 0, colK: .5, swirl: 0, trail: .55, speedC: .5, rays: 1.2 }); impulse = 9; ringWave(1.4, .55, .12); P.morph = 1; commitSlot();
  to({ flash: 0 }, 3.2, 'o'); to({ shake: 0 }, 4, 'o'); set({ gain: 5, tr: 1.15, tg: .9, tb: .75 }); to({ expo: 1 }, 3); to({ gain: 1.4, tr: 1, tg: 1, tb: 1 }, 10, 'o'); to({ rays: 0, trail: .2, speedC: 0 }, 7); years(1e-8, 5.7e-6, 9);
  music('void', { pad: 1, bass: .8, choir: .7, spark: .5 }, .55); await wait(3.4);
  to({ curl: .25, curlF: .7 }, 6); to({ k: .55, drag: 1.4 }, 7, 'i'); to({ dist: 6.6, yaw: .22, pitch: .06 }, 14);
  await say('你身体里的每一颗氢原子核，', 3.6, .2); await say('都诞生在最初的几分钟里。', 3.8, .6);
};
ACT.web = async () => {
  if (Q.get('from') === 'web') { await genShape('web'); set({ morph: 1 }); commitSlot(); resetFlag = 1; }
  years(5.7e-6, 1.2e8, 14); to({ gain: 1, k: 1.8, apt: .22, focus: -.6, colK: 1, drag: .6, curl: .08 }, 5); to({ dist: 2.9, yaw: -.42, pitch: -.10, tx: .4 }, 22, 's'); music('void', { pad: 1, bass: .6, spark: .4, choir: .3 }, .6);
  await say('然后，是一亿年的黑暗。', 4); await say('没有星星。没有声音。没有谁在看。', 4.4);
  await say('只有引力，在黑暗里学会了第一件事：', 4, .1); await big('靠 近', 3, .2);
};
ACT.star = async () => {
  await genShape('cloud'); set({ stag: .9, swirl: 1.2 }); to({ k: 2.2, curl: .15, gain: 1, apt: .5, focus: 0 }, 4); to({ dist: 5.6, tx: 0, yaw: .6, pitch: .12 }, 6); await to({ morph: 1 }, 5.5); commitSlot(); genShape('star');
  while (genJob) await frame(); set({ swirl: 7, stag: .7 }); years(1.2e8, 1.8e8, 6);
  await hold(6, { step: c => { P.morph = c * .985; P.k = 2.2 + 9 * c; P.dist = 5.6 - 1.4 * E.s(c); P.lens = c * .6; P.shake = c * c * .5; P.gain = 1 - .25 * c; P.rays = c * c * .5; } });
  commitSlot(); Snd.boom(.75, 4); ringWave(1, .5, .10); set({ flash: 1.5, lens: 0, shake: 1, k: 14, curl: 0, zeta: .8 }); to({ flash: 0 }, 2.4, 'o'); to({ shake: 0 }, 2); set({ spinV: .05 });
  to({ plasma: 1, gain: 1.0, apt: 0 }, 1.5); to({ rays: .22 }, 4); music('main', { pad: .8, arp: .8, bass: .8, spark: .4, str: .3 }, .6); to({ dist: 3.5, yaw: 1.5, pitch: .05 }, 26, 's');
  await wait(1); await say('第一颗星，亮了。', 4); await say('恒星用一生，只做一件事：', 3.6, .2); await say('把氢熬成碳，把碳熬成氧，', 3.6, .2); await say('最后，熬出铁。', 3.6, .5);
  to({ tr: 1.0, tg: .52, tb: .42 }, 9); to({ scale: 1.55, dist: 5.6, ty: -.3 }, 12); years(1.8e8, 1.83e8, 8); await say('你血液里的那一点铁。', 4.2, .5); await say('熬到铁，火就灭了。', 3.8, .3);
};
ACT.nova = async () => {
  if (Q.get('from') === 'nova') { await genShape('star'); set({ morph: 1 }); commitSlot(); resetFlag = 1; set({ k: 14, plasma: 1, dist: 5.2, scale: 1.55, tg: .52, tb: .42 }); }
  genShape('remnant'); music('void', { pad: .5, bass: .5 }, .8);
  await hold(4, { need: true, step: c => { P.scale = 1.55 - 1.38 * c * c; P.ty = -.3 * (1 - c * c); P.shake = c * c * 1.6; P.lens = c * 1.6; P.tg = .52 + .5 * c; P.tb = .42 + .75 * c; P.gain = 1 - .55 * c; P.rays = .22 + .8 * c; } });
  while (genJob) await frame(); music('void', {}, 0); Snd.heartOn = false; set({ fade: 1, flash: 0, gain: 0, rays: 0, shake: 0, lens: 0 }); await wait(1.1); // 一秒寂静
  Snd.boom(1.1, 9); set({ scale: 1, sizeK: 1, plasma: 0, tr: 1, tg: 1, tb: 1, gain: 1.2, k: 0, drag: .8, curl: .8, curlF: 1.6, zeta: 1, flash: 9, shake: 4, trail: .7, speedC: .4, rays: 1.6, spinV: .02, stag: .4, colK: .6 }); P.morph = 1; commitSlot(); impulse = 2.6; ringWave(2, .42, .10); P.ty = 0; genShape('galaxy');
  to({ flash: 0 }, 4, 'o'); to({ shake: 0 }, 5, 'o'); to({ trail: 0, speedC: 0, rays: .15 }, 6); to({ dist: 5.6, yaw: 2.3, pitch: .2, gain: 1 }, 20, 's'); Snd.heartOn = true; music('void', { choir: 1, bass: .9, pad: .8, spark: .6 }, .5);
  await wait(3); to({ k: 1.6, curl: .06, drag: 1 }, 6); await say('它用几秒钟死去，', 3.2, .2); await say('把自己，全部送了出去。', 4, .8); to({ apt: .4 }, 4);
  await say('你牙齿里的钙，你眼泪里的盐，', 4, .2); await say('都曾经在一颗星星里面。', 4.4, .8);
};
ACT.galaxy = async () => {
  if (Q.get('from') === 'galaxy') await genShape('galaxy');
  while (genJob) await frame(); set({ stag: .8, swirl: 2.2, swA: .1, spinV: .035 }); music('hope', { pad: .8, str: .7, arp: .7, bass: .8, choir: .5, spark: .5 }, .55); years(1.83e8, 9.2e9, 15);
  to({ k: 2.6, curl: .03, drag: .3, rays: 0, gain: 1.0, tilt: .0 }, 4); to({ dist: 7.6, pitch: .50, apt: .15 }, 7, 's'); await to({ morph: 1 }, 6.5); commitSlot(); genShape('disk');
  to({ dist: 3.0, yaw: 4.6, pitch: .20, tx: .9, tz: .5 }, 17, 's'); to({ apt: .7, focus: -.4 }, 15); await say('两千亿颗恒星，', 3.4, .2); await say('没有一颗，知道你会来。', 4.6, .8);
};
ACT.earth = async () => {
  if (Q.get('from') === 'earth') await genShape('disk');
  while (genJob) await frame(); set({ stag: .6, swirl: 1.5 }); to({ tx: 0, tz: 0, dist: 6.2, pitch: .32, yaw: 5.2, apt: .25, focus: 0, k: 3.5, spinV: .06 }, 7, 's'); await to({ morph: 1 }, 6); commitSlot(); genShape('earth');
  years(9.2e9, 9.25e9, 6); music('void', { pad: .8, bass: .6, spark: .3 }, .55); await say('一粒尘，抓住另一粒尘。', 3.8, .2); while (genJob) await frame();
  set({ swirl: 5, stag: .8, molten: 1, lx: .75, ly: .25, lz: .45, amb: .02, diff: 1.7, rim: .3, apt: 0, colK: 3 }); const y0 = P.yaw;
  await hold(5.5, { step: c => { P.morph = c * .985; P.k = 3.5 + 8 * c; P.dist = 6.2 - 2.5 * E.s(c); P.pitch = .32 - .2 * c; P.lens = c * .5; P.shake = c * c * .5; P.gain = 1 - .1 * c; } });
  commitSlot(); Snd.boom(.6, 4); ringWave(.8, .5, .1); set({ flash: .8, lens: 0, spinV: .05, k: 20, curl: 0 }); to({ flash: 0, shake: 0 }, 2, 'o'); to({ amb: .004 }, 3);
  const a = P.yaw; to({ yaw: a + .75, dist: 3.4, ty: -.12 }, 9, 's'); years(9.25e9, 9.9e9, 10); await wait(1.5); Snd.amb(.05, .08); to({ molten: 0 }, 7, 's'); to({ rim: 0 }, 2); await say('然后，下了很久很久的雨。', 4.6, .5);
  music('hope', { pad: .9, str: .8, arp: .6, bass: .8 }, .55); to({ yaw: a + 1.2, dist: 2.55, pitch: .10, ty: .05 }, 12, 's'); await say('海，出现了。', 4.6, 1.5); await wait(1);
};
ACT.dna = async () => {
  genShape('dna'); while (genJob) await frame(); set({ stag: .8, swirl: 2, swA: .3, lx: .4, ly: .7, lz: .6, spinV: 0 }); to({ amb: .22, diff: .9, rim: .9, k: 5, ty: 0, apt: .55, spin: Math.round(P.spin / 6.28318) * 6.28318, dist: 4.2, yaw: 6.7, pitch: .12, tilt: 0, molten: 0 }, 6, 's'); years(9.9e9, 1.0e10, 6); music('main', { pad: .7, arp: 1, bass: .7, str: .4, spark: .3 }, .6);
  await to({ morph: 1 }, 5.5); commitSlot(); genShape('whale'); to({ tx: 3.8, dist: 2.1, yaw: 7.55, pitch: .22, roll: .5, focus: -.3, apt: 1.0 }, 20, 's'); years(1.0e10, 1.375e10, 17);
  await say('有什么东西，学会了把自己再写一遍。', 4.4, .4); await say('从那一个细胞，到你，', 3.4, .1); await say('四十亿年，', 2.8, .1); await say('这条线，一次也没有断过。', 5, .8);
};
ACT.whale = async () => {
  if (Q.get('from') === 'whale') await genShape('whale');
  while (genJob) await frame(); set({ stag: .7, swirl: .8, lx: .1, ly: 1, lz: .25 }); music('main', { pad: .9, str: .8, arp: .5, bass: .8, choir: .5 }, .5); Snd.amb(0, .22); Snd.whale();
  const y0 = 6.28318; to({ tx: 0, ty: .1, dist: 6.0, yaw: y0 + .55, pitch: -.22, roll: 0, focus: 0, apt: .35, k: 7, amb: .10, diff: 1.3, rim: .8, bgb: .030, bgg: .012, bgr: .001 }, 6, 's'); years(1.375e10, 1.377e10, 6); await to({ morph: 1 }, 5); commitSlot(); genShape('tree');
  to({ dist: 3.7, yaw: y0 - .65, pitch: -.12, ty: -.05 }, 16, 's'); await say('这些原子，做过浪，', 3.6, .2); await say('做过鲸，', 4.4, .6); await wait(1.5);
};
ACT.tree = async () => {
  if (Q.get('from') === 'tree') await genShape('tree');
  while (genJob) await frame(); set({ stag: .8, swirl: 1.0, lx: -.5, ly: .8, lz: .4 }); Snd.amb(.07, 0); const y0 = 6.28318; to({ dist: 5.6, ty: .02, yaw: y0 + .25, pitch: -.015, amb: .2, diff: .8, rim: .5, apt: .35, k: 5, bgr: .012, bgg: .008, bgb: .022 }, 5, 's'); await to({ morph: 1 }, 5); commitSlot(); genShape('fetus');
  to({ yaw: y0 - .35, dist: 4.5 }, 14, 's'); await say('做过一棵树的春天，', 3.8, .2); await say('做过雨，也做过别人。', 4, .6); await say('它们从不停留太久。', 4, .4);
};
ACT.fetus = async () => {
  if (Q.get('from') === 'fetus') await genShape('fetus');
  while (genJob) await frame(); set({ stag: 1, swirl: 2.4, hx: .02, hy: -.10, hz: .10, heartR: .20, heartI: 0, lx: .55, ly: .55, lz: .55 }); const y0 = 6.28318; years(1.38e10 - 3e8, 1.38e10, 4); music('void', { pad: .5 }, .45); Snd.amb(0, .10);
  to({ dist: 4.0, tx: .08, ty: -.12, yaw: y0 + .35, pitch: .06, k: 4, amb: .07, diff: .95, rim: .8, apt: .25, bgr: .020, bgg: .003, bgb: .004, gain: .9 }, 6, 's'); wait(1.2).then(() => say('直到有一天，', 3, 0)); await to({ morph: 1 }, 6.5, 's'); commitSlot(); genShape('people1');
  await say('它们排成了一个，从未有过的形状。', 4.6, .4); music('void', {}, 0); Snd.heartOn = false; to({ gain: .45, dist: 3.3 }, 4, 's'); await wait(3.4);
  put(hintEl, '按一下'); await press(); put(hintEl, '');
  lastBeat = T; Snd.on = true; Snd.heartVol = 1.1; Snd.heart(Snd.now(), 1.1); Snd.boom(.35, 2.5); ringWave(.8, .35, .10); set({ heartI: 1.1 }); to({ heartI: .5, gain: .9 }, 3); Snd.step = 0; Snd.bar = 0; Snd.next = Snd.now() + 60 / Snd.bpm; Snd.heartOn = true; await wait(3.2);
  await say('这是你的第一次心跳。', 4.2, .3); music('main', { mel: .9, pad: .7, bass: .5 }, .8); to({ yaw: y0 - .55, dist: 2.9 }, 14, 's'); await say('和你刚才按给我的，是同一颗心。', 5.4, .8);
};
ACT.people = async () => {
  if (Q.get('from') === 'people') { await genShape('people1'); }
  while (genJob) await frame(); const y0 = 6.28318; set({ stag: .9, swirl: 1.2, lx: -.35, ly: .45, lz: -.8, gone: 0 }); Snd.amb(.09, 0); music('main', { mel: .8, pad: .7, bass: .5, str: .4 }, .55); hudEl.classList.remove('on');
  to({ heartI: 0 }, 2); to({ tx: 0, ty: -.30, dist: 3.2, yaw: y0 + .22, pitch: -.045, k: 6, amb: .13, diff: .55, rim: 1.7, apt: .18, gain: 1, bgr: .008, bgg: .012, bgb: .035, twk: .3 }, 5, 's'); await to({ morph: 1 }, 5.5); commitSlot(); genShape('people2');
  to({ dist: 2.7, yaw: y0 - .05 }, 18, 's'); await say('有人，牵住了你的手。', 5.4, .8); while (genJob) await frame();
  set({ stag: .3, swirl: 0 }); to({ dist: 3.3, ty: -.16 }, 8, 's'); to({ morph: 1 }, 7).then(() => commitSlot()); await wait(1.5); await say('后来，你长高了。', 3.8, .2); await say('他们变矮了。', 4.2, 1);
  music('grief', { pad: .5, arp: .35 }, .35); to({ gone: 1 }, 15, 'l'); to({ yaw: y0 - .25, dist: 3.8, ty: .12, pitch: -.09 }, 20, 's'); await wait(1.2); await say('再后来，有人先松了手。', 5, 1.6); await wait(2);
  music('grief', { pad: .8, arp: .45, str: .5 }, .45); await say('可是一颗原子，也没有少。', 4.8, .5); await say('他们成了风，成了雨，', 3.6, .1); await say('成了你窗外的树。', 5, .6);
};
ACT.you = async () => {
  if (Q.get('from') === 'you') { await genShape('people2'); set({ morph: 1, gone: 1, lx: -.35, ly: .45, lz: -.8 }); commitSlot(); resetFlag = 1; set({ k: 6, dist: 3.9, yaw: 6.03, ty: .22, rim: 1.5 }); }
  await genShape('body'); set({ stag: .9, swirl: 3.0, hx: .045, hy: .47, hz: .05, heartR: .15 }); const s0 = { dist: P.dist, ty: P.ty, yaw: P.yaw, pitch: P.pitch, bgb: P.bgb }; Snd.amb(.04, 0); music('hope', { pad: .7, bass: .5 }, .6);
  await say('现在，', 2.4, 0); put(lineEl, '再按住一次。');
  const L = [['七千亿亿亿颗原子，', 3.6], ['走了一百三十八亿年，', 4], ['此刻，它们是你。', 5], ['那些先松了手的人，留给你的，也在这里。', 5.4], ['你一路听见的鼓点，', 3.6], ['是你自己的心跳。', 5.4], ['总有一天，你也会松手。', 5], ['不必是现在。', 5]];
  let begun = false; let c = 0, i = 0, tl = 0, shown = false, done = false, t0 = T, extra = 0, tdone = 0, ch = 0; put(hintEl, '按住');
  for (;;) {
    await frame(); const d = AUTO ? T - t0 > 2 && !(done && T - tdone > 3) : down; c = Math.max(0, Math.min(1, c + DT * (d ? 1 / 5 : -1 / 6))); const e = E.s(c);
    P.morph = c * .999; P.gone = 1 - e; P.k = 6 + 5 * e; P.dist = s0.dist + (3.4 - s0.dist) * e; P.ty = s0.ty + (-.20 - s0.ty) * e; P.pitch = s0.pitch * (1 - e); P.bgb = s0.bgb * (1 - e) + .012 * e; P.heartI = .55 * e; P.amb = .16 + .1 * e; P.rim = 1.5 - .2 * e; P.spin += DT * .10 * e; if (c >= 1) ch += DT;
    Snd.charge(c < 1 && d ? c * .5 : 0); ring.style.setProperty('--c', done ? 0 : c); hintEl.classList.toggle('dim', d && c > .05);
    if (c > 0 && !begun) { begun = true; put(lineEl, ''); tl = T + 3.4; }
    if (c > .98 && !Snd.lv.mel) music('main', { mel: 1, arp: .7, pad: 1, str: 1, bass: 1, choir: .7, spark: .3 }, 1);
    if (d && c > .75 && !done && T > tl) { if (!shown) { put(lineEl, L[i][0]); shown = true; tl = T + L[i][1]; } else { put(lineEl, ''); shown = false; tl = T + 1; if (++i >= L.length) { done = true; tdone = T; put(hintEl, ''); } } }
    if (!d && !done && shown) { put(lineEl, ''); shown = false; tl = T + 1; }
    if (done) { const w = T - tdone; if (extra === 0 && w > 14) { extra = 1; put(lineEl, '还舍不得？'); } if (extra === 1 && w > 19) { extra = 2; put(lineEl, ''); } if (extra === 2 && w > 21) { extra = 3; put(lineEl, '我也是。'); } if (extra === 3 && w > 26) { extra = 4; put(lineEl, ''); } if (!d) break; }
  }
  put(lineEl, ''); put(hintEl, ''); Snd.charge(0);
};
ACT.after = async () => {
  if (Q.get('from') === 'after') { await genShape('body'); set({ morph: 1, dist: 3.3 }); commitSlot(); resetFlag = 1; } else commitSlot();
  // 松手
  Snd.heartOn = false; Snd.boom(.5, 6); ringWave(.9, .3, .14); music('end', { choir: 1, pad: 1, str: .8, arp: .6, spark: .7, bass: .7 }); genShape('galaxy');
  set({ k: 0, drag: .42, curl: 1.7, curlF: 1.5, lift: .16, flash: .16, heartI: 0, gone: 0, trail: .35, colK: .5 }); impulse = .8; to({ flash: 0 }, 3, 'o'); to({ dist: 5.6, yaw: P.yaw - .5, pitch: .05, bgb: .012, bgg: .004, bgr: .004 }, 16, 's'); years(1, 100, 6, '在那之后'); await wait(3);
  await say('它们会去做云，做海，', 3.8, .2); years(100, 5e9, 16, '在那之后'); await say('做另一棵树，另一颗星，', 4, .2); while (genJob) await frame(); set({ stag: .8, swirl: 1.5, spinV: .03 }); to({ lift: 0, curl: .04, k: 1.4, trail: 0 }, 7); to({ morph: 1 }, 7).then(() => commitSlot()); to({ dist: 7.5, pitch: .45, ty: 0 }, 12, 's');
  await say('做另一个人，抬头看夜空的眼睛。', 5.4, 1); to({ dist: 16, gain: .5 }, 12, 's'); await wait(2); hudEl.classList.remove('on'); await wait(2); music('end', { pad: .5 }, 0); to({ fade: 0 }, 5); await wait(5.5);
  music('void', {}, .9); Snd.heartOn = true; Snd.on = true; await wait(3.2); await say('但在那之前 ——', 4, .8); await say('趁手还是手，', 3, .1); await say('去握住谁吧。', 5, 1.5);
  music('end', { pad: .6, arp: .4 }, .7); await big('松 手', 5, .8);
  set({ gain: .11, dist: 10, spinV: .02 }); to({ fade: 1 }, 5); const end = $('end'); $('n').textContent = COUNT.toLocaleString('en'); end.classList.add('on'); const ls = [...end.children]; liveCount = true; for (const l of ls) { l.classList.add('on'); await wait(+l.dataset.w || 2.4); }
};
let liveCount = false;

// ── 主循环 ──
// 自动画质：持续掉帧才降；瞬间卡顿不算；流畅 6 秒后逐级升回。升上去又很快掉，就把那一级封顶，避免来回跳。
let qSettle = 45, qGood = 0, qTop = 1, qUp = -99, qFail = 0;
function quality(raw) {
  if (qSettle > 0) { qSettle--; return; } if (genJob || raw > .4) return;
  slow = slow * .97 + Math.min(raw, .06) * .03;
  if (slow > (RH > 800 ? .0215 : .027) && renderScale > .42) { // 高分屏优先保流畅，小窗口优先保清晰
    if (T - qUp < 12 && ++qFail > 1) qTop = renderScale * .82; renderScale *= .82; slow = .014; qSettle = 45; qGood = 0; return; }
  qGood = slow < (RH > 700 ? .0176 : .0205) ? qGood + raw : 0;
  if (qGood > 6 && renderScale < qTop - .01) { renderScale = Math.min(qTop, renderScale / .82); slow = .014; qSettle = 45; qGood = 0; qUp = T; }
}
let DT = 1 / 60, lastT = 0, slow = 0, nf = 0, steps = 0, manual = Q.has('manual');
function logic(dt) {
  DT = dt; T += dt; for (const w of tweens) { const x = Math.min(1, Math.max(0, (T - w.t) / w.d)); P[w.k] = w.a + (w.b - w.a) * w.e(x); if (x >= 1) w.x = 1; } tweens = tweens.filter(w => !w.x);
  const rs = waiters.filter(w => w.t <= T); waiters = waiters.filter(w => w.t > T); rs.forEach(w => w.r()); const fr = frames; frames = []; fr.forEach(r => r());
  P.spin += P.spinV * dt; P.yaw += P.yawV * dt; Snd.sync(dt); Snd.tick(); const now = Snd.now(); while (Snd.vis.length && Snd.vis[0] <= now) { Snd.vis.shift(); if (Snd.heartOn) { lastBeat = T; } }
  const b = T - lastBeat, gp = Math.min(.32, 60 / Snd.bpm * .34); beatV = b < 0 ? 0 : Math.min(1, b / .05) * Math.exp(-b * 6.5) + (b > gp ? .55 * Math.exp(-(b - gp) * 8) : 0);
  if (P.shA > 0) { P.shR += P.shV * dt; P.shA *= Math.exp(-dt * .9); if (P.shR > 2) P.shA = 0; }
  const k = 1 - Math.exp(-dt * 3); ptr.sx += (ptr.x - ptr.sx) * k; ptr.sy += (ptr.y - ptr.sy) * k; ptr.vx *= Math.exp(-dt * 2.5); hudTick();
  if (startedAt) { const n = Math.round((T - startedAt) / 60 * Snd.bpm) + 1; if (n !== beatsSeen) { beatsSeen = n; if (liveCount) $('cnt').textContent = n.toLocaleString('en'); } }
  document.documentElement.style.setProperty('--beat', beatV.toFixed(3));
  camera(); genStep(Math.ceil(SIDE / 20)); const ns = Math.min(3, Math.ceil(dt * 30 - .01)); for (let i = 0; i < ns; i++) simulate(Math.min(dt / ns, 1 / 30));
}
function loop(t) {
  if (!manual) requestAnimationFrame(loop); const raw = (t - lastT) / 1000; lastT = t; if (document.hidden) return; const dt = Math.min(.1, Math.max(.001, raw)); // 慢机器上也跟着真实时间走，不和配乐脱节
  logic(dt); render(); nf++; if (!Q.has('rs')) quality(raw);
}
// 输入：只有一个动作
const inp = v => { if (v && !down) { down = true; if (onPress) onPress(); } else if (!v) down = false; document.body.classList.toggle('down', down); };
addEventListener('pointerdown', e => { if (e.target.closest('a,button')) return; mv(e); inp(true); }); addEventListener('pointerup', () => inp(false)); addEventListener('pointercancel', () => inp(false)); addEventListener('blur', () => inp(false));
addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'Enter') { if (e.target.closest && e.target.closest('button')) return; e.preventDefault(); if (!e.repeat) inp(true); } }); addEventListener('keyup', e => { if (e.code === 'Space' || e.code === 'Enter') inp(false); }); addEventListener('contextmenu', e => e.preventDefault());
function mv(e) { const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1; ptr.vx = Math.min(1, ptr.vx + Math.hypot(x - ptr.x, y - ptr.y)); ptr.x = x; ptr.y = y; ptr.on = 1; } addEventListener('pointermove', mv);
document.addEventListener('visibilitychange', () => { if (Snd.ctx) document.hidden ? Snd.ctx.suspend() : Snd.ctx.resume(); });
$('again').onclick = () => location.reload();

const ORDER = ['prologue', 'bang', 'web', 'star', 'nova', 'galaxy', 'earth', 'dna', 'whale', 'tree', 'fetus', 'people', 'you', 'after'];
async function boot() {
  resize(true); const need = Object.keys(SHAPES); let i = 0; if (manual) { const e = gl.getExtension('WEBGL_debug_renderer_info'); console.log('## ' + (e && gl.getParameter(e.UNMASKED_RENDERER_WEBGL))); } for (const k of need) { const t0 = performance.now(); try { SHAPES[k].build(); if (manual) console.log('## ' + k + ' ' + (performance.now() - t0 | 0) + 'ms'); } catch (e) { if (!manual) throw e; } $('bar').style.width = (++i / need.length * 100) + '%'; await new Promise(r => setTimeout(r)); }
  $('load').classList.add('off'); const from = Q.get('from');
  (async () => { try { let on = !from; if (from && from !== 'prologue') { if (Q.has('offaudio')) Snd.init(); Snd.on = Snd.heartOn = true; Snd.bpm = 68; startedAt = .01; await genShape(from === 'dna' ? 'earth' : 'dust'); set({ morph: 1 }); commitSlot(); resetFlag = 1; } for (const a of ORDER) { if (a === from) on = true; if (on) { window.__act = a; await ACT[a](); } } window.__act = 'done'; } catch (e) { console.error('film', e.stack || e); } })();
  if (!manual) requestAnimationFrame(loop); window.__ready = true;
}
window.__dbg = () => { const s = st[0], r = k => { gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); gl.readBuffer(gl.COLOR_ATTACHMENT0 + k); const a = new Float32Array(COUNT * 4); gl.readPixels(0, 0, SIDE, SIDE, gl.RGBA, gl.FLOAT, a); gl.readBuffer(gl.COLOR_ATTACHMENT0); return a; }; const p = r(0), v = r(1), c = r(2), o = { near: 0, slow: 0, col: 0, nan: 0, ex: [] }; for (let i = 0; i < COUNT; i++) { const d = Math.hypot(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]); if (d !== d) o.nan++; if (d < .15) { o.near++; o.col += c[i * 4]; if (o.ex.length < 4) o.ex.push([i, ...p.slice(i * 4, i * 4 + 4), ...v.slice(i * 4, i * 4 + 3)].map(x => +x.toFixed(4)).join(' ')); } } return o; };
// 供离线逐帧检查
window.__adv = async (s, dt = 1 / 30) => { const n = Math.round(s / dt); for (let i = 0; i < n; i++) { logic(dt); for (let j = 0; j < 14; j++) await null; if (n - i < 10) render(); } return window.__act + ' T=' + T.toFixed(1); };
if (Q.has('dev')) { window.__snd = Snd; window.__wav = async () => { const b = await Snd.ctx.startRendering(), n = b.length, o = new Int16Array(n * 2), l = b.getChannelData(0), r = b.getChannelData(1); let pk = 0; for (let i = 0; i < n; i++) { pk = Math.max(pk, Math.abs(l[i]), Math.abs(r[i])); o[i * 2] = Math.max(-1, Math.min(1, l[i])) * 32767; o[i * 2 + 1] = Math.max(-1, Math.min(1, r[i])) * 32767; } window.__pcm = new Uint8Array(o.buffer); return [pk, window.__pcm.length]; }; window.__perf = () => ({ nf, T, act: window.__act, RW, RH }); }
boot();
