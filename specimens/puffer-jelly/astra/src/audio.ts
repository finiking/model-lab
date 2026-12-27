// All envelopes start at zero and release to zero. The final waveshaper is a bounded soft limiter.
export class JellyAudio {
  enabled = true;
  private ctx?: BaseAudioContext;
  private bus?: GainNode;
  private serial = 0;
  private connect(ctx: BaseAudioContext) {
    this.ctx = ctx;
    this.bus = ctx.createGain();
    this.bus.gain.value = 1;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 5;
    comp.ratio.value = 4;
    comp.attack.value = .002;
    comp.release.value = .10;
    const soft = ctx.createWaveShaper(), data = new Float32Array(2049);
    for (let i = 0; i < data.length; i++) {
      data[i] = .78 * Math.tanh((2 * i / (data.length - 1) - 1) / .78);
    }
    soft.curve = data;
    const output = ctx.createGain();
    output.gain.value = .57;
    this.bus.connect(comp).connect(soft).connect(output).connect(ctx.destination);
  }
  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) this.connect(new AudioContext());
    if (this.ctx instanceof AudioContext && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }
  setEnabled(value: boolean) {
    this.enabled = value;
    if (this.bus && this.ctx) this.bus.gain.setTargetAtTime(value ? 1 : 0, this.ctx.currentTime, .009);
    if (value) this.unlock();
  }
  play(kind: 'gulp' | 'fizz' | 'impact' | 'crunch', strength: number) {
    const ctx = this.ctx, bus = this.bus;
    if (!ctx || !bus || !this.enabled || ctx.state === 'closed') {
      return;
    }
    let seed = 34871 + (++this.serial) * 1921;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const now = ctx.currentTime + .004, a = Math.min(1, Math.max(.12, strength));
    const tone = (
      t: number,
      d: number,
      f0: number,
      f1: number,
      amp: number,
      type: OscillatorType = 'sine',
      attack = .009,
    ) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + d);
      g.gain.setValueAtTime(.00001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(.0001, amp), t + attack);
      g.gain.exponentialRampToValueAtTime(Math.max(.0001, amp * .42), t + d * .56);
      g.gain.exponentialRampToValueAtTime(.00001, t + d);
      o.connect(g).connect(bus);
      o.start(t);
      o.stop(t + d + .008);
      o.onended = () => {
        o.disconnect();
        g.disconnect();
      };
    };
    const air = (t: number, d: number, amp: number, freq: number, end: number) => {
      const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * d), ctx.sampleRate),
        ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = rand() * 2 - 1;
      const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = buf;
      filter.type = 'bandpass';
      filter.Q.value = .68;
      filter.frequency.setValueAtTime(freq, t);
      filter.frequency.exponentialRampToValueAtTime(end, t + d);
      g.gain.setValueAtTime(.00001, t);
      g.gain.exponentialRampToValueAtTime(amp, t + .016);
      g.gain.exponentialRampToValueAtTime(amp * .58, t + d * .52);
      g.gain.exponentialRampToValueAtTime(.00001, t + d);
      src.connect(filter).connect(g).connect(bus);
      src.start(t);
      src.onended = () => {
        src.disconnect();
        filter.disconnect();
        g.disconnect();
      };
    };
    if (kind === 'gulp') {
      tone(now, .100, 225, 81, .44 * a);
      tone(now + .057, .268, 93, 355, .45 * a);
      tone(now + .067, .213, 190, 680, .11 * a, 'triangle');
      air(now + .033, .16, .13 * a, 560, 1500);
    } else if (kind === 'impact') {
      tone(now, .19 + .13 * a, 145 + 84 * a, 42, .38 * a + .11, 'sine', .004);
      tone(now + .038, .14 + .055 * a, 76, 173, .19 * a, 'triangle');
      air(now, .081, .22 * a, 660, 160);
    } else if (kind === 'fizz') {
      air(now, .79, .63 * a, 2550, 655);
      tone(now, .24, 173, 55, .28 * a, 'triangle');
      for (let i = 0; i < 32; i++) {
        const t = i * .027 + rand() * .026, f = 380 + rand() * 1210;
        tone(
          now + t,
          .05 + rand() * .053,
          f * .65,
          f * (1.32 + rand() * .5),
          (.15 + .22 * rand()) * (1 - t * .64) * a,
        );
      }
    } else {
      tone(now + .012, .176, 118, 205, .34 * a);
      for (let i = 0; i < 3; i++) {
        air(now + i * .072, .066, .76 * a, 2350, 750);
        tone(now + i * .072, .075, 290, 123, .30 * a, 'triangle');
      }
    }
  }
}
