/**
 * Procedural Eastern Xianxia WebAudio Soundscape
 * Distant waterfalls, high-altitude cloud breeze, pentatonic guzheng plucks,
 * airy bamboo xiao-flute phrases, crystalline sword chimes, and Space sword-chorus swell.
 * Calibrated safely for RMS ~0.12-0.15, Peak <= 0.82.
 */
export class PenglaiSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private enabled = false;
  private phraseTimer: number | null = null;
  private noteIndex = 0;

  // Chinese Gong-Diao pentatonic scale (D4, E4, F#4, A4, B4, D5, E5, F#5, A5)
  private readonly pentatonicHz = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0];

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    if (this.enabled) {
      this.disable();
    } else {
      this.enable();
    }
    return this.enabled;
  }

  public enable(): void {
    if (this.enabled) return;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AudioCtx();

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 4;
        this.compressor.attack.value = 0.008;
        this.compressor.release.value = 0.22;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.0001;
        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);

        this.startAmbientBeds();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      const now = this.ctx.currentTime;
      this.masterGain!.gain.cancelScheduledValues(now);
      this.masterGain!.gain.setTargetAtTime(0.46, now, 0.35);
      this.enabled = true;
      this.scheduleMusicalPhrases();
    } catch {
      this.enabled = false;
    }
  }

  public disable(): void {
    this.enabled = false;
    if (this.phraseTimer !== null) {
      window.clearInterval(this.phraseTimer);
      this.phraseTimer = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
    }
  }

  private createNoiseBuffer(seconds: number, pink = true): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      if (pink) {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
        b6 = white * 0.115926;
      } else {
        data[i] = white * 0.25;
      }
    }
    return buffer;
  }

  private startAmbientBeds(): void {
    const ctx = this.ctx!;
    const master = this.masterGain!;

    // 1. Distant celestial waterfall wash
    const wfSource = ctx.createBufferSource();
    wfSource.buffer = this.createNoiseBuffer(4.0, true);
    wfSource.loop = true;

    const wfFilter = ctx.createBiquadFilter();
    wfFilter.type = 'bandpass';
    wfFilter.frequency.value = 520;
    wfFilter.Q.value = 0.55;

    const wfGain = ctx.createGain();
    wfGain.gain.value = 0.28;

    wfSource.connect(wfFilter);
    wfFilter.connect(wfGain);
    wfGain.connect(master);
    wfSource.start();

    // 2. High-altitude mountain breeze with slow harmonic LFO
    const windSource = ctx.createBufferSource();
    windSource.buffer = this.createNoiseBuffer(4.0, true);
    windSource.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 880;
    windFilter.Q.value = 2.6;

    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.11;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 280;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start();

    const windGain = ctx.createGain();
    windGain.gain.value = 0.15;

    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSource.start();
  }

  private scheduleMusicalPhrases(): void {
    if (this.phraseTimer !== null) window.clearInterval(this.phraseTimer);
    this.playGuzhengPluck(this.pentatonicHz[3], 0.14);
    this.phraseTimer = window.setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const pattern = [0, 3, 5, 4, 2, 6, 5, 3, 7, 4, 3, 1];
      const freq = this.pentatonicHz[pattern[this.noteIndex % pattern.length]];
      this.playGuzhengPluck(freq, 0.12);

      // Periodic airy bamboo xiao-flute phrase
      if (this.noteIndex % 4 === 1) {
        this.playBambooXiao(freq * 1.0, 2.6, 0.085);
      }
      // Subtle crystalline sword chime accent
      if (this.noteIndex % 3 === 2) {
        this.playSwordChime(freq * 4.0, 0.045);
      }
      this.noteIndex++;
    }, 1950);
  }

  private playGuzhengPluck(freq: number, volume: number, delaySec = 0): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime + delaySec;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2.0, now);
    // Subtle authentic pitch bend decay on guzheng string attack
    osc1.frequency.exponentialRampToValueAtTime(freq * 0.996, now + 0.12);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 5.2, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.4, now + 1.8);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(volume, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 2.5);
    osc2.stop(now + 2.5);
  }

  private playBambooXiao(freq: number, duration: number, volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const vib = this.ctx.createOscillator();
    vib.frequency.value = 4.6;
    const vibGain = this.ctx.createGain();
    vibGain.gain.value = freq * 0.007;
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(volume, now + 0.55);
    env.gain.setValueAtTime(volume * 0.85, now + duration * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    vib.start(now);
    osc.stop(now + duration + 0.05);
    vib.stop(now + duration + 0.05);
  }

  private playSwordChime(freq: number, volume: number, delaySec = 0): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime + delaySec;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(volume, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.7);
  }

  /**
   * Ceremonial Space Resonance: soaring celestial sword-chorus harmonic chord & ascending pentatonic cascade!
   */
  public triggerResonanceSwell(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Ascending pentatonic guzheng + crystalline sword chime sweep
    this.pentatonicHz.forEach((f, idx) => {
      this.playGuzhengPluck(f, 0.11, idx * 0.085);
      this.playSwordChime(f * 3.0, 0.036, 0.15 + idx * 0.075);
    });

    // Warm celestial open fifth + octave drone swell (D3, A3, D4, F#4)
    const chord = [146.83, 220.0, 293.66, 369.99];
    for (const f of chord) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(320, now);
      filter.frequency.exponentialRampToValueAtTime(1600, now + 1.4);
      filter.frequency.exponentialRampToValueAtTime(420, now + 4.8);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.075, now + 1.1);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 5.0);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 5.1);
    }
  }
}
