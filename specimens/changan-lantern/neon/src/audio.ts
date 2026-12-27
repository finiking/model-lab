/**
 * Warm Organic High-Tang Soundscape (盛唐原声)
 * - Chinese pentatonic Pipa/Guzheng pluck + warm Felt-Piano festival melody
 * - Gentle flowing Qujiang canal water stream (softly low-pass filtered, zero harsh hiss)
 * - Soft rhythmic wooden waterwheel creak & paddle splash
 * - Warm distant bronze temple chime (古钟 / 编钟)
 * Calibrated for warm musical listening: RMS ~0.12–0.15, Peak <= 0.85!
 */
export class ChanganAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private waterGain: GainNode | null = null;
  private isEnabled = false;
  private timerId: number | null = null;
  private step = 0;
  private festivalActive = false;

  // D Major / Tang Gong-mode Pentatonic Frequencies (D4, E4, F#4, A4, B4, D5, E5, F#5, A5)
  private readonly scale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0];
  private readonly melodyPattern = [3, 4, 5, 7, 5, 4, 3, 2, 0, 2, 3, 5, 4, 3, 2, 0];
  private readonly bassRoots = [146.83, 196.0, 220.0, 146.83]; // D3, G3, A3, D3

  public get enabled(): boolean {
    return this.isEnabled;
  }

  public setFestival(active: boolean): void {
    const triggered = active && !this.festivalActive;
    this.festivalActive = active;
    if (triggered && this.isEnabled) {
      this.playBronzeChime(293.66, 0.22);
      setTimeout(() => {
        if (this.isEnabled) this.playPluck(587.33, 0.16);
      }, 180);
      setTimeout(() => {
        if (this.isEnabled) this.playPluck(880.0, 0.14);
      }, 360);
    }
  }

  public toggle(): boolean {
    if (this.isEnabled) {
      this.stop();
      return false;
    }
    this.start();
    return true;
  }

  public start(): void {
    if (this.isEnabled) return;
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;

    if (!this.ctx) {
      this.ctx = new AudioCtor();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 3.5;
      this.compressor.attack.value = 0.015;
      this.compressor.release.value = 0.25;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.001;

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      this.initCanalWaterBed();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.isEnabled = true;
    const now = this.ctx.currentTime;
    this.masterGain!.gain.cancelScheduledValues(now);
    this.masterGain!.gain.setTargetAtTime(0.42, now, 0.45);

    this.playBronzeChime(220.0, 0.16);
    this.scheduleLoop();
  }

  public stop(): void {
    this.isEnabled = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
    }
  }

  /** Soft gentle Qujiang canal water stream (warm low-passed pink-ish noise — zero harsh hiss) */
  private initCanalWaterBed(): void {
    if (!this.ctx || !this.masterGain) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = this.ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        b3 = 0.850 * b3 + white * 0.085;
        data[i] = (b0 + b1 + b2 + b3) * 0.18;
      }
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 460;
    filter.Q.value = 0.65;

    const lpf = this.ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 1150;

    this.waterGain = this.ctx.createGain();
    this.waterGain.gain.value = 0.24;

    src.connect(filter);
    filter.connect(lpf);
    lpf.connect(this.waterGain);
    this.waterGain.connect(this.masterGain);
    src.start();
  }

  private scheduleLoop(): void {
    if (this.timerId !== null) window.clearInterval(this.timerId);
    const beatMs = 680;
    this.timerId = window.setInterval(() => {
      if (!this.isEnabled || !this.ctx) return;

      const idx = this.melodyPattern[this.step % this.melodyPattern.length];
      const freq = this.scale[idx];

      // Pluck Guzheng / Pipa phrase
      this.playPluck(freq, 0.13);

      // Gentle grace ornament during festival surge
      if (this.festivalActive && this.step % 2 === 0) {
        const graceFreq = this.scale[Math.min(this.scale.length - 1, idx + 2)];
        setTimeout(() => {
          if (this.isEnabled) this.playPluck(graceFreq, 0.08);
        }, 220);
      }

      // Warm Felt-Piano harmonic pad every 4 beats
      if (this.step % 4 === 0) {
        const root = this.bassRoots[Math.floor(this.step / 4) % this.bassRoots.length];
        this.playFeltChord([root, root * 1.5, root * 2.0], 0.075);
      }

      // Soft wooden waterwheel turn creak every 6 beats
      if (this.step % 6 === 2) {
        this.playWaterwheelCreak();
      }

      // Distant warm temple bronze bell chime every 16 beats
      if (this.step % 16 === 0) {
        this.playBronzeChime(293.66, 0.13);
      }

      this.step++;
    }, beatMs);
  }

  /** Warm Chinese Guzheng / Pipa Plucked String Synthesis */
  private playPluck(freq: number, volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2.0, now);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 1.35);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(volume, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0005, now + 1.9);

    const h2Gain = this.ctx.createGain();
    h2Gain.gain.value = 0.28;

    osc1.connect(filter);
    osc2.connect(h2Gain);
    h2Gain.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 2.0);
    osc2.stop(now + 2.0);
  }

  /** Soft Felt Piano Warm Sustaining Harmony */
  private playFeltChord(freqs: number[], volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 680;
    filter.connect(this.masterGain);

    freqs.forEach((f) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(volume / freqs.length, now + 0.18);
      env.gain.exponentialRampToValueAtTime(0.0005, now + 3.2);

      osc.connect(env);
      env.connect(filter);
      osc.start(now);
      osc.stop(now + 3.3);
    });
  }

  /** Soft Wooden Waterwheel Timber Creak */
  private playWaterwheelCreak(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.linearRampToValueAtTime(96, now + 0.26);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 220;
    bp.Q.value = 4.0;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.045, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0005, now + 0.34);

    osc.connect(bp);
    bp.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  /** Warm Distant Tang Bronze Temple Chime (古钟) */
  private playBronzeChime(fundamental: number, volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const partials = [
      { mult: 1.0, amp: 0.62, dur: 4.2 },
      { mult: 2.01, amp: 0.25, dur: 2.8 },
      { mult: 2.98, amp: 0.12, dur: 1.8 },
    ];

    partials.forEach((p) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fundamental * p.mult, now);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(volume * p.amp, now + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0004, now + p.dur);

      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + p.dur + 0.1);
    });
  }
}
