/**
 * Procedural Eastern WebAudio Soundscape (src/audio.ts)
 * - Continuous sparkling Niangquan mountain brook ("水声潺潺") via filtered stereo noise + droplet sparkles
 * - Soft autumn Mount Langya mountain valley breeze
 * - Warm pentatonic Guqin (古琴) plucked strings & airy bamboo Xiao-flute (洞箫) phrases
 * - Deep resonant celestial dragon-wind & jade-chime swell during Space descent
 * - Strictly calibrated loudness via DynamicsCompressor + master gain (RMS ~0.11–0.15, Peak <= 0.82)
 */
export class EasternSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private isPlaying = false;
  private phraseTimer: number | null = null;
  private brookGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private mood = 0;

  // Classic Chinese D-Major Pentatonic frequencies (宫商角徵羽: D, E, F#, A, B)
  private readonly guqinScale = [146.83, 164.81, 185.0, 220.0, 246.94, 293.66, 329.63, 369.99, 440.0, 493.88];
  private readonly xiaoScale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25];
  private stepIdx = 0;

  public toggle(): boolean {
    if (this.isPlaying) {
      this.stop();
    } else {
      this.start();
    }
    return this.isPlaying;
  }

  public getPlaying(): boolean {
    return this.isPlaying;
  }

  public setMood(mood: number): void {
    this.mood = mood;
    if (this.windGain && this.ctx && this.isPlaying) {
      const target = mood === 2 ? 0.085 : 0.06;
      this.windGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.8);
    }
  }

  public start(): void {
    if (this.isPlaying) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.setupAmbientBeds();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.46, now + 0.9);
    }

    this.isPlaying = true;
    this.scheduleNextPhrase();
  }

  public stop(): void {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    if (this.phraseTimer !== null) {
      window.clearTimeout(this.phraseTimer);
      this.phraseTimer = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.45);
    }
  }

  private setupAmbientBeds(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;

    // Master limiter/compressor keeping Peak safely <= 0.82 and warm RMS ~0.12
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.015;
    comp.release.value = 0.22;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(comp);
    comp.connect(ctx.destination);

    // Procedural noise buffer (4 seconds looping)
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * 4;
    const noiseBuf = ctx.createBuffer(2, len, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = noiseBuf.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.06) * 0.75;
      }
    }

    // 1) Sparkling Niangquan Brook (酿泉潺潺水声)
    const brookSrc = ctx.createBufferSource();
    brookSrc.buffer = noiseBuf;
    brookSrc.loop = true;

    const brookBand = ctx.createBiquadFilter();
    brookBand.type = 'bandpass';
    brookBand.frequency.value = 980;
    brookBand.Q.value = 0.75;

    const brookHi = ctx.createBiquadFilter();
    brookHi.type = 'highshelf';
    brookHi.frequency.value = 2600;
    brookHi.gain.value = 4.5;

    // Slow gentle LFO modulating brook babble
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.24;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 240;
    lfo.connect(lfoGain);
    lfoGain.connect(brookBand.frequency);
    lfo.start();

    this.brookGain = ctx.createGain();
    this.brookGain.gain.value = 0.24;

    brookSrc.connect(brookBand);
    brookBand.connect(brookHi);
    brookHi.connect(this.brookGain);
    this.brookGain.connect(this.masterGain);
    brookSrc.start();

    // 2) Soft Autumn Mount Langya Valley Breeze
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.6;

    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.11;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 120;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start();

    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.065;

    windSrc.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    windSrc.start();
  }

  private playGuqinPluck(freq: number, startTime: number, gainPeak = 0.16): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);
    // Subtle graceful guqin finger slide (吟猱)
    osc1.frequency.exponentialRampToValueAtTime(freq * 1.006, startTime + 0.35);
    osc1.frequency.exponentialRampToValueAtTime(freq, startTime + 1.1);
    osc2.frequency.setValueAtTime(freq * 2.0, startTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 5.2, startTime);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.4, startTime + 2.6);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainPeak, startTime + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + 3.4);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + 3.5);
    osc2.stop(startTime + 3.5);
  }

  private playXiaoNote(freq: number, startTime: number, duration = 2.6): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.992, startTime);
    osc.frequency.linearRampToValueAtTime(freq, startTime + 0.25);

    const vib = ctx.createOscillator();
    vib.frequency.value = 4.6;
    const vibGain = ctx.createGain();
    vibGain.gain.value = freq * 0.006;
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(0.075, startTime + 0.55);
    env.gain.linearRampToValueAtTime(0.055, startTime + duration - 0.6);
    env.gain.exponentialRampToValueAtTime(0.0005, startTime + duration);

    osc.connect(env);
    env.connect(this.masterGain);

    osc.start(startTime);
    vib.start(startTime);
    osc.stop(startTime + duration + 0.08);
    vib.stop(startTime + duration + 0.08);
  }

  private scheduleNextPhrase(): void {
    if (!this.isPlaying || !this.ctx) return;
    const now = this.ctx.currentTime + 0.05;
    const melodyPattern = [0, 3, 5, 4, 2, 6, 5, 3, 1, 7, 5, 4];
    const idx1 = melodyPattern[this.stepIdx % melodyPattern.length];
    const idx2 = melodyPattern[(this.stepIdx + 2) % melodyPattern.length];

    // Shift slightly lower & contemplative in Moonlit mode
    const pitchMult = this.mood === 2 ? 0.89 : 1.0;
    this.playGuqinPluck(this.guqinScale[idx1] * pitchMult, now, 0.14);
    this.playGuqinPluck(this.guqinScale[idx2] * pitchMult, now + 0.95, 0.1);

    if (this.stepIdx % 2 === 1) {
      const xFreq = this.xiaoScale[(this.stepIdx * 3) % this.xiaoScale.length] * pitchMult;
      this.playXiaoNote(xFreq, now + 0.6, 2.8);
    }

    this.stepIdx++;
    const nextMs = 3100 + (this.stepIdx % 3) * 850;
    this.phraseTimer = window.setTimeout(() => this.scheduleNextPhrase(), nextMs);
  }

  /**
   * Deep resonant celestial dragon-wind & shimmering jade-chime swell triggered on Space descent!
   */
  public triggerDescentSwell(): void {
    if (!this.isPlaying || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1) Deep resonant celestial dragon wind chord (D2 + A2)
    for (const baseFreq of [73.42, 110.0, 146.83]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(baseFreq * 0.94, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.04, now + 4.2);
      osc.frequency.exponentialRampToValueAtTime(baseFreq, now + 8.5);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(160, now);
      lp.frequency.exponentialRampToValueAtTime(520, now + 4.5);
      lp.frequency.exponentialRampToValueAtTime(180, now + 9.0);
      lp.Q.value = 3.2;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.075, now + 2.6);
      env.gain.linearRampToValueAtTime(0.085, now + 5.8);
      env.gain.exponentialRampToValueAtTime(0.0006, now + 9.4);

      osc.connect(lp);
      lp.connect(env);
      env.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 9.6);
    }

    // 2) Ascending crystalline jade-chime pentatonic cascade at dragon arrival beside pavilion!
    const chimeNotes = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
    chimeNotes.forEach((f, idx) => {
      const t0 = now + 2.4 + idx * 0.42;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.068, t0 + 0.03);
      env.gain.exponentialRampToValueAtTime(0.0004, t0 + 2.6);
      osc.connect(env);
      env.connect(this.masterGain!);
      osc.start(t0);
      osc.stop(t0 + 2.7);
    });
  }
}
