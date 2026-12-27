/**
 * Warm Organic Dunhuang Silk Road Soundscape (WebAudio API, 100% procedural)
 * - Soft Gobi desert breeze (warm low-pass filtered noise)
 * - Resonant Dunhuang pentatonic pipa & warm felt-piano/reed motif
 * - Delicate metallic eave wind-bell chimes (风铎)
 * - Deep serene wooden temple bell resonance
 * Target level: RMS ~0.12-0.15, Peak <= 0.85, zero harsh hiss.
 */
export class SilkRoadAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private enabled = false;
  private timerId: number | null = null;
  private noteStep = 0;

  // Dunhuang D-major / pentatonic warm modal frequencies (D4, E4, F#4, A4, B4, D5, E5, F#5)
  private readonly scale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99];
  private readonly motif = [0, 3, 4, 5, 3, 2, 1, 0, 3, 5, 6, 5, 4, 3, 2, 0];

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    if (this.enabled) {
      this.stop();
    } else {
      this.start();
    }
    return this.enabled;
  }

  public start(): void {
    if (this.enabled) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.setupGraph();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    this.enabled = true;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.32, now + 0.9);
    }

    this.scheduleNextPhrase();
  }

  public stop(): void {
    this.enabled = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.5);
    }
  }

  public triggerCeremonyChime(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    this.playTempleBell(146.83); // Deep warm D3 temple bell
    window.setTimeout(() => this.playWindBell(1174.66), 280);
    window.setTimeout(() => this.playWindBell(1479.98), 640);
    window.setTimeout(() => this.playPipaNote(587.33, 0.22), 950);
  }

  private setupGraph(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.01;
    compressor.release.value = 0.25;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    // Warm Gobi desert breeze (soft filtered pink-ish noise)
    const bufferLen = ctx.sampleRate * 4;
    const noiseBuf = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2) * 0.35;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 0.9;

    // Gentle LFO breathing on desert breeze
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(windFilter.frequency);
    lfo.start();

    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.22;

    noiseSrc.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    noiseSrc.start();

    // Subtle warm drone pad (D2 + A2 muted felt reed warmth)
    const droneFreqs = [73.42, 110.0];
    for (const f of droneFreqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = 0.065;
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start();
    }
  }

  private playPipaNote(freq: number, vol = 0.18): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    const harmonic = ctx.createOscillator();
    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(freq * 2, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 4.5, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(220, freq * 1.4), now + 1.3);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0008, now + 2.1);

    const hGain = ctx.createGain();
    hGain.gain.value = 0.26;

    osc.connect(filter);
    harmonic.connect(hGain);
    hGain.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + 2.2);
    harmonic.stop(now + 2.2);
  }

  private playWindBell(freq: number): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const partials = [1.0, 2.02, 2.97];
    partials.forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, now);

      const env = ctx.createGain();
      const amp = 0.065 / (idx + 1);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(amp, now + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0004, now + 2.4 - idx * 0.45);

      osc.connect(env);
      env.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 2.5);
    });
  }

  private playTempleBell(freq: number): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 1.502, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.18, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0006, now + 4.8);

    const g2 = ctx.createGain();
    g2.gain.value = 0.35;

    osc1.connect(env);
    osc2.connect(g2);
    g2.connect(env);
    env.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 5.0);
    osc2.stop(now + 5.0);
  }

  private scheduleNextPhrase(): void {
    if (!this.enabled) return;

    const idx = this.motif[this.noteStep % this.motif.length];
    const freq = this.scale[idx];
    this.playPipaNote(freq, 0.16);

    if (this.noteStep % 4 === 2) {
      const bellFreq = 987.77 + (this.noteStep % 3) * 196;
      this.playWindBell(bellFreq);
    }
    if (this.noteStep % 12 === 0) {
      this.playTempleBell(146.83);
    }

    this.noteStep++;
    const nextMs = 1150 + ((this.noteStep * 317) % 650);
    this.timerId = window.setTimeout(() => this.scheduleNextPhrase(), nextMs);
  }
}
