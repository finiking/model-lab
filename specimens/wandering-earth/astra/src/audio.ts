export class EngineAudio {
  private context?: AudioContext;
  private gain?: GainNode;
  private source?: AudioBufferSourceNode;
  enabled = false;
  rms = 0;
  peak = 0;
  private score(ctx: AudioContext) {
    const rate = 24000,
      seconds = 32,
      n = seconds * rate;
    const buffer = ctx.createBuffer(2, n, rate);
    const left = buffer.getChannelData(0),
      right = buffer.getChannelData(1);
    const chords = [
      [73.416, 110.0, 146.832, 174.614],
      [58.27, 87.307, 116.54, 146.832],
      [65.406, 97.999, 130.812, 164.814],
      [55.0, 82.407, 110.0, 138.591],
    ];
    const tau = 2 * Math.PI;
    let noise = 0,
      seed = 314159;
    for (let i = 0; i < n; i++) {
      const t = i / rate,
        bar = Math.floor(t / 8),
        beat = t % 8,
        c = chords[bar];
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      noise = noise * 0.989 + (seed / 4294967296 - 0.5) * 0.011;
      let pedal =
        0.23 * Math.sin(tau * 36 * t) +
        0.09 * Math.sin(tau * 54 * t + 0.12 * Math.sin((tau * t) / 16));
      const env = Math.min(1, beat / 1.45, (8 - beat) / 1.4);
      let chord = 0;
      for (let k = 0; k < 3; k++) {
        const phase = tau * c[k] * beat + 0.055 * Math.sin(tau * (3.8 + k * 0.12) * t);
        chord +=
          (0.079 * Math.sin(phase) + 0.016 * Math.sin(phase * 2) + 0.009 * Math.sin(phase * 3)) *
          (1 + 0.06 * Math.sin((tau * t) / 4 + k));
      }
      let note = beat % 2,
        pc = c[(Math.floor(beat / 2) + bar) % 4] * 2;
      let piano =
        (1 - Math.exp(-note * 21)) *
        Math.exp(-note * 2.1) *
        (0.07 * Math.sin(tau * pc * note) + 0.021 * Math.sin(tau * pc * 2.001 * note));
      let bellTime = (t + 2) % 8,
        bell =
          0.016 *
          (1 - Math.exp(-bellTime * 24)) *
          Math.exp(-bellTime * 1.35) *
          Math.sin(tau * (bar % 2 ? 440 : 349.228) * bellTime);
      const fade = Math.min(1, t / 0.14, (seconds - t) / 0.14);
      left[i] = fade * (pedal + env * chord + piano + bell + noise * 0.39);
      right[i] =
        fade * (pedal * 0.97 + env * chord * 1.03 + piano * 0.87 + bell * 1.1 + noise * 0.34);
    }
    let squares = 0,
      max = 0;
    for (let i = 0; i < n; i++) {
      squares += left[i] ** 2 + right[i] ** 2;
      max = Math.max(max, Math.abs(left[i]), Math.abs(right[i]));
    }
    const raw = Math.sqrt(squares / (n * 2)),
      gain = Math.min(0.135 / Math.max(0.001, raw), 0.82 / Math.max(0.001, max));
    for (let i = 0; i < n; i++) {
      left[i] *= gain;
      right[i] *= gain;
    }
    this.rms = raw * gain;
    this.peak = max * gain;
    return buffer;
  }
  async toggle() {
    if (!this.context) {
      this.context = new AudioContext();
      this.gain = this.context.createGain();
      this.gain.gain.value = 0;
      this.gain.connect(this.context.destination);
      this.source = this.context.createBufferSource();
      this.source.buffer = this.score(this.context);
      this.source.loop = true;
      this.source.connect(this.gain);
      this.source.start();
    }
    this.enabled = !this.enabled;
    await this.context.resume();
    this.gain!.gain.setTargetAtTime(this.enabled ? 1 : 0, this.context.currentTime, 0.085);
    return this.enabled;
  }
}
