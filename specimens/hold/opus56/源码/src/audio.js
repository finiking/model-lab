// ───────────────────────── 声音：全部现场合成，速度就是你的心率 ─────────────────────────
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const CH = { dm: { b: 38, n: [53, 57, 60, 64] }, bb: { b: 34, n: [53, 57, 62, 65] }, fa: { b: 33, n: [53, 57, 60, 67] }, c: { b: 36, n: [55, 60, 62, 64] }, gm: { b: 31, n: [55, 58, 62, 69] }, f: { b: 29, n: [53, 60, 64, 69] }, as: { b: 33, n: [57, 62, 64, 67] } };
const PROG = { void: ['dm', 'dm', 'bb', 'bb'], main: ['dm', 'bb', 'fa', 'c'], hope: ['bb', 'c', 'dm', 'fa'], grief: ['gm', 'bb', 'fa', 'as'], end: ['bb', 'c', 'f', 'f'] };
const THEME = [[[0, 69], [1, 74], [2, 76], [3, 77]], [[0, 81], [2, 77], [3, 74]], [[0, 76], [2, 72], [3, 74]], [[0, 74], [2, 67], [3, 72]], [[0, 69], [1, 74], [2, 76], [3, 77]], [[0, 84], [2, 81], [3, 77]], [[0, 79], [1, 77], [2, 76], [3, 72]], [[0, 74]]];
const Snd = {
  ctx: null, bpm: 66, on: false, heartOn: false, heartVol: .8, prog: 'void', bar: 0, step: 0, next: 0, vis: [], lv: { pad: 0, arp: 0, mel: 0, str: 0, bass: 0, choir: 0, spark: 0 }, muted: Q.has('mute'),
  init() {
    if (this.ctx || this.muted) return; const C = this.ctx = Q.has('offaudio') ? new OfflineAudioContext(2, 24000 * +Q.get('offaudio'), 24000) : new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'balanced' });
    if (C.resume && !Q.has('offaudio')) C.resume();
    const comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .22;
    this.out = C.createGain(); this.out.gain.value = .85; this.out.connect(comp); const pre = C.createGain(), lim = C.createWaveShaper(), lc = new Float32Array(2049); pre.gain.value = .5; for (let i = 0; i < 2049; i++) { const y = (i / 1024 - 1) * 2, a = Math.abs(y); lc[i] = Math.sign(y) * (a < .7 ? a : .7 + .26 * Math.tanh((a - .7) / .26)); } lim.curve = lc; comp.connect(pre); pre.connect(lim); lim.connect(C.destination); // 软限幅，避免爆音
    this.mus = C.createGain(); this.mus.connect(this.out); this.fx = C.createGain(); this.fx.connect(this.out);
    const len = 3.8 * C.sampleRate | 0, ir = C.createBuffer(2, len, C.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < len; i++) { const t = i / len; const a = .55 * (1 - t) + .04; l += (Math.random() * 2 - 1 - l) * a; d[i] = l * Math.pow(1 - t, 2.6) * Math.min(1, i / 900); } }
    this.rev = C.createConvolver(); this.rev.buffer = ir; const rg = C.createGain(); rg.gain.value = 1.5; this.rev.connect(rg); rg.connect(this.mus); this.revFx = this.rev;
    const nb = this.noise = C.createBuffer(1, C.sampleRate * 3, C.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.pianoB = [45, 57, 69, 81].map(m => { const f0 = mtof(m), L = C.sampleRate * 4.5 | 0, b = C.createBuffer(1, L, C.sampleRate), d = b.getChannelData(0), np = m > 75 ? 6 : 11; for (let k = 1; k <= np; k++) { const f = f0 * k * Math.sqrt(1 + .0004 * k * k), a = Math.pow(k, -1.55) * (k === 7 ? .3 : 1) * .3, dc = (1.1 + k * .55) * (f0 / 300 * .5 + .6), w = 6.28318 * f / C.sampleRate; if (f > 12000) break; for (let i = 0; i < L; i++) d[i] += Math.sin(w * i) * a * Math.exp(-dc * i / C.sampleRate) * (1 + .12 * Math.sin(i / C.sampleRate * 4 * k)); } let l = 0; for (let i = 0; i < L; i++) { if (i < 1500) { l += (Math.random() * 2 - 1 - l) * .12; d[i] += l * .16 * Math.exp(-i / 420); } d[i] *= Math.min(1, i / 90) * Math.min(1, (L - i) / 4000); } return { m, b }; });
    // 持续层：按住时的上升、风、水
    const loop = (f, q, type) => { const s = C.createBufferSource(); s.buffer = nb; s.loop = true; const bq = C.createBiquadFilter(); bq.type = type; bq.frequency.value = f; bq.Q.value = q; const g = C.createGain(); g.gain.value = 0; s.connect(bq); bq.connect(g); g.connect(this.fx); g.connect(this.revFx); s.start(); return { bq, g }; };
    this.rise = loop(200, 1.6, 'bandpass'); this.wind = loop(320, .6, 'bandpass'); this.water = loop(240, .4, 'lowpass');
    this.ro = [1, 1.498, 2.004].map(r => { const o = C.createOscillator(); o.type = 'sawtooth'; const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 200; const g = C.createGain(); g.gain.value = 0; o.connect(f); f.connect(g); g.connect(this.fx); g.connect(this.revFx); o.start(); return { o, f, g, r }; });
  },
  lt: 0, stall: 0, live: false,
  sync(dt) { // 音频时钟；声卡卡住或被挂起时，用画面时钟接着走，心跳不能停
    if (!this.ctx) { this.lt = T; return; } if (Q.has('offaudio')) { this.lt = T; this.live = true; return; }
    const t = this.ctx.currentTime; if (this.ctx.state === 'running' && t > this.raw + 1e-5) { this.raw = t; if (this.stall > .25 || !this.live) { this.next = t + .06; this.vis = []; } this.lt = t; this.stall = 0; this.live = true; } else { this.stall += dt; this.lt += dt; if (this.stall > .25) this.live = false; }
  }, raw: 0,
  now() { return this.lt; },
  charge(c) { if (!this.ctx) return; const t = this.now(); this.rise.g.gain.setTargetAtTime(c * c * .5, t, .08); this.rise.bq.frequency.setTargetAtTime(160 + 2600 * c * c, t, .08); this.ro.forEach(x => { x.g.gain.setTargetAtTime(c * .055, t, .1); x.o.frequency.setTargetAtTime(36.7 * x.r * Math.pow(2, c * 1.0), t, .1); x.f.frequency.setTargetAtTime(120 + 1500 * c * c, t, .1); }); },
  amb(w, wt) { if (!this.ctx) return; const t = this.now(); this.wind.g.gain.setTargetAtTime(w, t, 1.5); this.water.g.gain.setTargetAtTime(wt, t, 1.5); },
  env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); },
  thump(t, v, f0, f1, d) { const C = this.ctx; const o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d * .6); this.env(g, t, .006, v, d); o.connect(g); g.connect(this.fx); o.start(t); o.stop(t + d + .1);
    const o2 = C.createOscillator(), g2 = C.createGain(); o2.type = 'triangle'; o2.frequency.setValueAtTime(f0 * 2.1, t); o2.frequency.exponentialRampToValueAtTime(f1 * 2, t + d * .4); this.env(g2, t, .004, v * .34, d * .6); o2.connect(g2); g2.connect(this.fx); g2.connect(this.revFx); o2.start(t); o2.stop(t + d + .1); },
  heart(t, v) { if (!this.ctx) return; t = Math.max(t, this.now() + .003); v *= this.heartVol; const gap = Math.min(.32, 60 / this.bpm * .34); this.thump(t, .95 * v, 78, 42, .20); this.thump(t + gap, .62 * v, 98, 54, .15); },
  piano(t, m, v, pan) { if (!this.ctx) return; const C = this.ctx; let b = this.pianoB[0]; for (const x of this.pianoB) if (Math.abs(x.m - m) < Math.abs(b.m - m)) b = x; const s = C.createBufferSource(); s.buffer = b.b; s.playbackRate.value = Math.pow(2, (m - b.m) / 12); const g = C.createGain(); g.gain.value = v; const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900 + v * 6500; s.connect(lp); lp.connect(g); let o = g; if (C.createStereoPanner) { const p = C.createStereoPanner(); p.pan.value = pan || 0; g.connect(p); o = p; } o.connect(this.mus); const sg = C.createGain(); sg.gain.value = .45; o.connect(sg); sg.connect(this.rev); s.start(t); },
  chord(t, ch, dur) {
    const C = this.ctx, L = this.lv; const voice = (type, f, det, v, a, r, filt, dest) => { const o = C.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; const g = C.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, dur - .1)); g.gain.linearRampToValueAtTime(0, t + dur + r); o.connect(g); g.connect(filt); o.start(t); o.stop(t + dur + r + .05); };
    const mk = (type, f, q) => { const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || .5; return b; };
    if (L.pad > .01) { const f = mk('lowpass', 700); f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(980, t + dur * .6); f.frequency.linearRampToValueAtTime(480, t + dur + 2); f.connect(this.mus); f.connect(this.rev); ch.n.forEach((m, i) => { voice('sawtooth', mtof(m), -7, .022 * L.pad, dur * .4, 2.2, f); voice('sawtooth', mtof(m), 6 + i, .022 * L.pad, dur * .45, 2.4, f); }); }
    if (L.str > .01) { const f = mk('lowpass', 2100); f.connect(this.mus); f.connect(this.rev);[0, 2, 3].forEach((k, i) => { const m = ch.n[k] + 12; voice('sawtooth', mtof(m), -9, .017 * L.str, dur * .35, 1.3, f); voice('sawtooth', mtof(m), 9, .017 * L.str, dur * .3, 1.3, f); voice('sawtooth', mtof(m + 12), 3, .005 * L.str, dur * .5, 1.3, f); }); }
    if (L.choir > .01) { const s = C.createGain();[[640, 5, 1], [1080, 7, .55], [2600, 9, .16]].forEach(([f, q, a]) => { const b = mk('bandpass', f, q), g = C.createGain(); g.gain.value = a * 2.2; s.connect(b); b.connect(g); g.connect(this.rev); g.connect(this.mus); }); ch.n.forEach((m, i) => { voice('sawtooth', mtof(m + 12), -11, .02 * L.choir, dur * .45, 2, s); voice('sawtooth', mtof(m + 12), 10, .02 * L.choir, dur * .5, 2, s); }); }
    if (L.bass > .01) { const f = mk('lowpass', 260); f.connect(this.mus); voice('sine', mtof(ch.b), 0, .17 * L.bass, .15, .8, f); voice('triangle', mtof(ch.b + 12), 4, .09 * L.bass, .2, .8, f); }
  },
  tick() { // 每帧调用：提前排 0.18 秒
    const now = this.now(), q = 60 / this.bpm / 4; if (!this.on) return; if (this.next < now - .5 || this.next > now + 3) this.next = now + .05;
    while (this.next < now + .18) {
      const t = this.next, s = this.step, ch = CH[PROG[this.prog][this.bar % 4]], L = this.lv, beat = s >> 2, live = this.live;
      if (s % 4 === 0) { this.vis.push(t); if (this.heartOn && live) this.heart(t, 1); }
      if (live) {
        if (s === 0) this.chord(t, ch, q * 16);
        if (L.arp > .01 && s % 2 === 0) { const pat = [0, 2, 1, 3, 2, 4, 3, 1], k = pat[(s >> 1) % 8], m = ch.n[k % 4] + 12 + (k >= 4 ? 12 : 0); this.piano(t + Math.random() * .012, m, L.arp * (.10 + .05 * Math.random() + (s === 0 ? .06 : 0)), (k - 2) * .18); }
        if (L.mel > .01 && s % 4 === 0) for (const [b, m] of THEME[this.bar % 8]) if (b === beat) { this.piano(t + .01, m, L.mel * .36, .05); if (L.mel > .75) this.piano(t + .015, m - 12, L.mel * .15, -.1); }
        if (L.mel > .01 && s === 0) this.piano(t, ch.b + 12, L.mel * .24, -.25);
        if (L.spark > .01 && Math.random() < L.spark * .3) this.bell(t, ch.n[(Math.random() * 4) | 0] + 24 + (Math.random() < .4 ? 12 : 0), L.spark * .05);
      }
      this.next += q; if (++this.step >= 16) { this.step = 0; this.bar++; }
    }
  },
  bell(t, m, v) { if (!this.ctx) return; const C = this.ctx, o = C.createOscillator(), o2 = C.createOscillator(), mg = C.createGain(), g = C.createGain(); o.frequency.value = mtof(m); o2.frequency.value = mtof(m) * 3.51; mg.gain.setValueAtTime(mtof(m) * 1.2, t); mg.gain.exponentialRampToValueAtTime(1, t + .7); o2.connect(mg); mg.connect(o.frequency); this.env(g, t, .004, v, 2.4); o.connect(g); g.connect(this.rev); o.start(t); o2.start(t); o.stop(t + 2.6); o2.stop(t + 2.6); },
  boom(v, long) { if (!this.ctx) return; const C = this.ctx, t = this.now() + .01; const o = C.createOscillator(), g = C.createGain(), ws = C.createWaveShaper(); const cv = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * 2.6); } ws.curve = cv; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(26, t + 1.4); this.env(g, t, .008, v, long); o.connect(ws); ws.connect(g); g.connect(this.fx); o.start(t); o.stop(t + long + .2);
    const s = C.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(7000, t); f.frequency.exponentialRampToValueAtTime(70, t + long * .8); const ng = C.createGain(); this.env(ng, t, .01, v * .7, long); s.connect(f); f.connect(ng); ng.connect(this.fx); ng.connect(this.revFx); s.start(t); s.stop(t + long + .2); },
  whale() { if (!this.ctx) return; const C = this.ctx, t0 = this.now() + .2;[[0, 190, 330, 2.0], [2.6, 340, 150, 2.6], [6.4, 120, 260, 1.6], [8.4, 420, 210, 3.0]].forEach(([d, a, b, l]) => { const t = t0 + d, o = C.createOscillator(), g = C.createGain(), v = C.createOscillator(), vg = C.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + l * .75); v.frequency.value = 5.2; vg.gain.value = a * .022; v.connect(vg); vg.connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.10, t + l * .25); g.gain.linearRampToValueAtTime(0, t + l); o.connect(g); g.connect(this.revFx); o.start(t); v.start(t); o.stop(t + l + .1); v.stop(t + l + .1); }); },
};
