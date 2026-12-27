// Every sound source is synthesized. The audio graph starts on user interaction.
export class OceanAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private bed?: AudioBufferSourceNode;
  private timer?: number;
  private muted = true;
  private init() {
    if (this.context) return this.context;
    const ctx = (this.context = new AudioContext()),
      master = (this.master = ctx.createGain());
    master.gain.value = 0;
    master.connect(ctx.destination);
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate),
      data = buffer.getChannelData(0);
    let z = 0;
    for (let i = 0; i < data.length; i++) {
      z = (z + 0.024 * (Math.random() * 2 - 1)) / 1.024;
      data[i] = z * 2.3;
    }
    const bed = (this.bed = ctx.createBufferSource()),
      filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 265;
    bed.buffer = buffer;
    bed.loop = true;
    bed.connect(filter).connect(master);
    bed.start();
    this.timer = window.setInterval(() => {
      if (!this.muted) {
        this.whale(0.1);
        this.chime(3.2);
      }
    }, 16500);
    return ctx;
  }
  setMuted(value: boolean) {
    this.muted = value;
    if (value && !this.context) return;
    const ctx = this.init();
    if (!value) void ctx.resume().catch(() => {});
    this.master!.gain.setTargetAtTime(value ? 0 : 0.31, ctx.currentTime, 0.11);
  }
  private tone(
    start: number,
    duration: number,
    frequency: number,
    end: number,
    gainLevel: number,
    pan: number,
    type: OscillatorType = 'sine',
    formant?: number,
  ) {
    const ctx = this.context;
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + start,
      osc = ctx.createOscillator(),
      g = ctx.createGain(),
      p = ctx.createStereoPanner();
    p.pan.value = pan;
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + duration * 0.67);
    osc.frequency.exponentialRampToValueAtTime(end * 0.93, t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gainLevel, t + Math.min(0.34, duration * 0.1));
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    let filter: BiquadFilterNode | undefined;
    if (formant) {
      filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 2.1;
      filter.frequency.setValueAtTime(formant, t);
      filter.frequency.exponentialRampToValueAtTime(formant * 2.3, t + duration * 0.55);
      filter.frequency.exponentialRampToValueAtTime(formant * 0.86, t + duration);
      osc.connect(filter).connect(g);
    } else osc.connect(g);
    g.connect(p).connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.04);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
      p.disconnect();
      filter?.disconnect();
    };
  }
  private whale(delay: number) {
    this.tone(delay, 3.6, 92, 156, 0.29, -0.32, 'sawtooth', 235);
    this.tone(delay + 0.14, 3.2, 184, 310, 0.14, -0.21);
    this.tone(delay + 2.5, 2.63, 141, 62, 0.22, 0.27, 'triangle', 193);
  }
  private chime(delay: number) {
    this.tone(delay, 1.4, 840, 831, 0.04, 0.54);
    this.tone(delay + 0.61, 1.73, 1250, 1235, 0.023, -0.41);
  }
  ping() {
    if (this.muted) return;
    const ctx = this.init();
    void ctx.resume().catch(() => {});
    this.tone(0, 1.4, 960, 618, 0.41, -0.28);
    this.tone(0.2, 1.8, 850, 600, 0.16, 0.53);
    this.tone(0.51, 1.7, 710, 577, 0.077, -0.67);
    this.whale(1.24);
    this.chime(2.8);
  }
  dispose() {
    window.clearInterval(this.timer);
    this.bed?.stop();
    void this.context?.close();
  }
}
