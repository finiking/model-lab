import { seeded } from './model';
export class Soundscape {
  private context?: AudioContext;
  private mix?: GainNode;
  private master?: GainNode;
  private telemetry?: GainNode;
  private wind?: BiquadFilterNode;
  private active = false;
  private tick = 0;
  private ticker = 0;
  readonly meter: { node?: AnalyserNode } = {};
  get enabled() {
    return this.active;
  }
  async unlock() {
    if (!this.context) {
      this.context = new AudioContext({ latencyHint: 'interactive' });
      this.connect(this.context);
    }
    if (this.context.state === 'suspended') await this.context.resume();
  }
  private connect(c: AudioContext) {
    this.mix = c.createGain();
    this.mix.gain.value = 1.24;
    const soft = c.createWaveShaper(),
      curve = new Float32Array(8193);
    for (let i = 0; i < curve.length; i++) {
      const x = (2 * i) / (curve.length - 1) - 1;
      curve[i] = 0.82 * Math.tanh(x / 0.82);
    }
    soft.curve = curve;
    this.master = c.createGain();
    this.master.gain.value = 0;
    this.mix.connect(soft).connect(this.master);
    const meter = c.createAnalyser();
    meter.fftSize = 4096;
    this.master.connect(meter).connect(c.destination);
    this.meter.node = meter;
    const sine = c.createPeriodicWave(
      new Float32Array(8),
      new Float32Array([0, 1, 0.18, 0.12, 0.055, 0.029, 0.018, 0.011]),
    );
    for (const [f, a, pan] of [
      [73.416, 0.161, -0.15],
      [110, 0.1, 0.33],
      [146.832, 0.071, -0.46],
      [164.814, 0.035, 0.52],
      [220, 0.035, 0.19],
    ]) {
      const o = c.createOscillator();
      o.setPeriodicWave(sine);
      o.frequency.value = f;
      const amp = c.createGain();
      amp.gain.value = a;
      const stereo = c.createStereoPanner();
      stereo.pan.value = pan;
      o.connect(amp).connect(stereo).connect(this.mix);
      o.start();
      const drift = c.createOscillator(),
        gain = c.createGain();
      drift.frequency.value = 0.1 + f * 0.0003;
      gain.gain.value = a * 0.091;
      drift.connect(gain).connect(amp.gain);
      drift.start();
    }
    const buf = c.createBuffer(1, c.sampleRate * 7, c.sampleRate);
    const data = buf.getChannelData(0),
      r = seeded(371);
    let sample = 0;
    for (let i = 0; i < data.length; i++) {
      sample = 0.984 * sample + 0.13 * (r() * 2 - 1);
      data[i] = sample;
    }
    const wind = c.createBufferSource();
    wind.buffer = buf;
    wind.loop = true;
    this.wind = c.createBiquadFilter();
    this.wind.type = 'lowpass';
    this.wind.frequency.value = 590;
    this.wind.Q.value = 0.45;
    const a = c.createGain();
    a.gain.value = 0.085;
    wind.connect(this.wind).connect(a).connect(this.mix);
    wind.start();
    this.telemetry = c.createGain();
    this.telemetry.gain.value = 0.016;
    this.telemetry.connect(this.mix);
  }
  async toggle() {
    await this.unlock();
    this.active = !this.active;
    const c = this.context!;
    this.master!.gain.setTargetAtTime(this.active ? 1 : 0, c.currentTime, 0.15);
    if (this.active) {
      this.tick = c.currentTime + 0.4;
      this.ticker = window.setInterval(() => this.schedule(), 120);
    } else {
      clearInterval(this.ticker);
    }
    return this.active;
  }
  private tone(f: number, t: number, d: number, amp: number, to: AudioNode) {
    const c = this.context!,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.00001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + 0.028);
    g.gain.exponentialRampToValueAtTime(0.00001, t + d);
    o.connect(g).connect(to);
    o.start(t);
    o.stop(t + d + 0.03);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }
  private schedule() {
    const now = this.context!.currentTime;
    if (this.tick < now) this.tick = now + 0.02;
    if (this.tick < now + 0.18) {
      const t = this.tick;
      for (const [offset, length] of [
        [0, 0.105],
        [0.2, 0.105],
        [0.39, 0.22],
        [0.78, 0.11],
      ])
        this.tone(688, t + offset, length, 0.8, this.telemetry!);
      this.tick += 4.8;
    }
  }
  weather(storm: boolean) {
    if (this.context)
      this.wind?.frequency.setTargetAtTime(
        storm ? 1040 : 590,
        this.context.currentTime,
        0.7,
      );
  }
  broadcast() {
    if (!this.active || !this.context || !this.mix) return;
    const now = this.context.currentTime;
    for (const [n, f, a] of [
      [0, 146.832, 0.111],
      [0.12, 220, 0.068],
      [0.23, 293.665, 0.061],
      [0.43, 440, 0.043],
    ])
      this.tone(f, now + n, 1.9, a, this.mix);
  }
}
