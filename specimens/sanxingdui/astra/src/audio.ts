/** A quiet six-bar pentatonic score. All voices use local oscillators. */
export class GalleryAudio {
  private ctx?: AudioContext;
  private bus?: GainNode;
  private master?: GainNode;
  private analyser?: AnalyserNode;
  private timer = 0;
  private tick = 0;
  private next = 0;
  enabled = false;
  private init() {
    if (this.ctx) return;
    const ctx = (this.ctx = new AudioContext());
    const sum = (this.bus = ctx.createGain()),
      limiter = ctx.createDynamicsCompressor(),
      volume = (this.master = ctx.createGain());
    limiter.threshold.value = -9;
    limiter.knee.value = 4;
    limiter.ratio.value = 16;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.23;
    sum.connect(limiter);
    limiter.connect(volume);
    volume.gain.value = 0;
    const ceiling = ctx.createWaveShaper(),
      curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++)
      curve[i] = 0.82 * Math.tanh((i / 1024 - 1) * 1.24);
    ceiling.curve = curve;
    volume.connect(ceiling);
    this.analyser = ctx.createAnalyser();
    ceiling.connect(this.analyser);
    this.analyser.connect(ctx.destination);
    const delay = ctx.createDelay(2),
      echo = ctx.createGain(),
      filter = ctx.createBiquadFilter();
    delay.delayTime.value = 0.53;
    filter.type = "lowpass";
    filter.frequency.value = 1320;
    echo.gain.value = 0.22;
    sum.connect(delay);
    delay.connect(filter);
    filter.connect(echo);
    echo.connect(delay);
    echo.connect(limiter);
  }
  private voice(
    freq: number,
    when: number,
    volume: number,
    attack: number,
    decay: number,
    type: OscillatorType = "sine",
  ) {
    const ctx = this.ctx!,
      osc = ctx.createOscillator(),
      env = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    env.gain.setValueAtTime(0.00001, when);
    env.gain.exponentialRampToValueAtTime(volume, when + attack);
    env.gain.exponentialRampToValueAtTime(0.00001, when + attack + decay);
    osc.connect(env);
    env.connect(this.bus!);
    osc.start(when);
    osc.stop(when + attack + decay + 0.02);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
  }
  private bell(f: number, t: number) {
    for (const [mul, gain, decay] of [
      [1, 0.15, 4.7],
      [2.01, 0.057, 2.9],
      [2.69, 0.027, 2.3],
      [4.13, 0.013, 1.3],
    ])
      this.voice(f * mul, t, gain, 0.027, decay);
  }
  private schedule = () => {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    while (this.next < ctx.currentTime + 0.38) {
      const n = this.tick++,
        t = this.next,
        roots = [130.813, 110, 146.832, 130.813, 98, 110],
        root = roots[Math.floor(n / 8) % 6];
      if (n % 4 === 0) {
        for (const [i, r] of [1, 1.5, 2.25].entries()) {
          this.voice(
            root * r,
            t + i * 0.041,
            0.165 / (1 + i * 0.38),
            0.07,
            5.4,
          );
          this.voice(root * r * 2, t + i * 0.041, 0.029, 0.039, 2.1);
        }
        this.voice(root * 0.5, t, 0.125, 0.75, 4.2);
      }
      if (n % 8 === 1) this.bell(root * 2, t);
      if (n % 8 === 3 || n % 8 === 6) {
        const f = root * [2, 2.25, 3, 2.5][Math.floor(n / 3) % 4];
        this.voice(f, t, 0.081, 0.43, 2.3);
        this.voice(f * 2.003, t, 0.013, 0.56, 1.9);
      }
      this.next += 0.8;
    }
  };
  async toggle() {
    this.init();
    await this.ctx!.resume();
    this.enabled = !this.enabled;
    const now = this.ctx!.currentTime;
    this.master!.gain.cancelScheduledValues(now);
    this.master!.gain.setTargetAtTime(this.enabled ? 1.33 : 0, now, 0.1);
    if (this.enabled) {
      this.next = now + 0.02;
      this.schedule();
      this.timer = window.setInterval(this.schedule, 150);
    } else window.clearInterval(this.timer);
    return this.enabled;
  }
  awaken() {
    if (this.enabled && this.ctx) {
      const t = this.ctx.currentTime;
      [261.63, 329.63, 392, 523.25].forEach((f, i) =>
        this.bell(f, t + i * 0.35),
      );
    }
  }
  level() {
    if (!this.analyser) return { rms: 0, peak: 0 };
    const a = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(a);
    let sum = 0,
      peak = 0;
    for (const v of a) {
      sum += v * v;
      peak = Math.max(peak, Math.abs(v));
    }
    return { rms: Math.sqrt(sum / a.length), peak };
  }
}
