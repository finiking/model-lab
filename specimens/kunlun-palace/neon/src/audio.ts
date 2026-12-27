import { MoodId } from './types';

/**
 * Procedural WebAudio Eastern Soundscape (昆仑仙乐):
 * - High-altitude cloud-sea mountain breeze (dual modulated bandpass pink noise)
 * - Pentatonic plucked guzheng / jade chime harmonics (D major pentatonic)
 * - Deep resonant ancient bronze temple bell / Bianzhong (编钟/古钟)
 * - Crystalline celestial chime swell on Space Resonance
 * Calibrated via master DynamicsCompressor + soft ceiling for RMS ~0.12-0.15, Peak <= 0.82.
 */
export class KunlunSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private enabled = false;
  private initialized = false;
  private mood: MoodId = 'dawn';
  private timerId: number | null = null;
  private nextBellAt = 0;

  // Classical Chinese D-pentatonic scale (Gong-Shang-Jue-Zhi-Yu: D, E, F#, A, B)
  private readonly pentatonicHz = [
    293.66, // D4
    329.63, // E4
    369.99, // F#4
    440.0,  // A4
    493.88, // B4
    587.33, // D5
    659.25, // E5
    739.99, // F#5
    880.0,  // A5
  ];

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setMood(mood: MoodId): void {
    this.mood = mood;
    if (!this.ctx || !this.windFilter || !this.enabled) return;
    const now = this.ctx.currentTime;
    const targetFreq = mood === 'ink' ? 240 : mood === 'night' ? 195 : 310;
    this.windFilter.frequency.setTargetAtTime(targetFreq, now, 1.2);
    // Soft meditative chime accent on mood switch
    this.playBronzeBell(mood === 'night' ? 110.0 : 146.83, 0.24);
  }

  public toggle(): boolean {
    return this.setEnabled(!this.enabled);
  }

  public setEnabled(on: boolean): boolean {
    this.enabled = on;
    if (on) {
      this.ensureInitialized();
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.42, now, 0.35);
      }
      this.startScheduler();
    } else {
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
      }
      this.stopScheduler();
    }
    return this.enabled;
  }

  public triggerResonanceSwell(): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.reverbNode) return;
    const now = this.ctx.currentTime;

    // Deep resonant temple bronze bell strike (D3 + A2 harmonic warmth)
    this.playBronzeBell(146.83, 0.36);

    // Ascending crystalline pentatonic celestial chime arpeggio
    const cascade = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0, 1174.66];
    cascade.forEach((freq, idx) => {
      this.playGuzhengPluck(freq, now + 0.12 + idx * 0.22, 0.17, 3.8);
    });

    // Ethereal airy fifth-interval celestial pad swell
    for (const freq of [293.66, 440.0, 587.33]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 1.4);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 6.5);
      osc.connect(gain);
      gain.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + 6.8);
    }
  }

  private ensureInitialized(): void {
    if (this.initialized) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Master limiter / compressor enforcing Peak <= 0.82 & warm RMS ~0.12-0.15
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-12, ctx.currentTime);
    compressor.knee.setValueAtTime(16, ctx.currentTime);
    compressor.ratio.setValueAtTime(6, ctx.currentTime);
    compressor.attack.setValueAtTime(0.008, ctx.currentTime);
    compressor.release.setValueAtTime(0.24, ctx.currentTime);

    const softClip = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i / 127.5) - 1;
      curve[i] = Math.tanh(x * 1.15) * 0.78;
    }
    softClip.curve = curve;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.connect(compressor);
    compressor.connect(softClip);
    softClip.connect(ctx.destination);
    this.masterGain = masterGain;

    // Procedural hall/mountain convolution reverb impulse (3.2s warm decay)
    const sr = ctx.sampleRate;
    const irLen = Math.floor(sr * 3.2);
    const irBuf = ctx.createBuffer(2, irLen, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = irBuf.getChannelData(ch);
      let s = 12345 + ch * 777;
      for (let i = 0; i < irLen; i++) {
        s = (s * 1664525 + 1013904223) >>> 0;
        const rnd = (s / 4294967296) * 2 - 1;
        const env = Math.pow(1 - i / irLen, 2.55);
        data[i] = rnd * env * 0.32;
      }
    }
    const reverb = ctx.createConvolver();
    reverb.buffer = irBuf;
    const reverbWet = ctx.createGain();
    reverbWet.gain.setValueAtTime(0.55, ctx.currentTime);
    reverb.connect(reverbWet);
    reverbWet.connect(masterGain);
    this.reverbNode = reverb;

    // Continuous gentle cloud-sea mountain breeze (filtered pink noise + slow LFO)
    const noiseLen = sr * 4;
    const noiseBuf = ctx.createBuffer(1, noiseLen, sr);
    const nData = noiseBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let ns = 98765;
    for (let i = 0; i < noiseLen; i++) {
      ns = (ns * 1664525 + 1013904223) >>> 0;
      const white = (ns / 4294967296) * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      nData[i] = (b0 + b1 + b2 + white * 0.015) * 0.7;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(280, ctx.currentTime);
    windFilter.Q.setValueAtTime(1.6, ctx.currentTime);

    const windLfo = ctx.createOscillator();
    windLfo.frequency.setValueAtTime(0.085, ctx.currentTime);
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.setValueAtTime(95, ctx.currentTime);
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start();

    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.24, ctx.currentTime);

    noiseSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);
    windGain.connect(reverb);
    noiseSrc.start();

    this.windFilter = windFilter;
    this.windGain = windGain;
    this.nextBellAt = ctx.currentTime + 2.0;
    this.initialized = true;
  }

  private playGuzhengPluck(freq: number, startTime: number, amp = 0.16, decay = 2.8): void {
    if (!this.ctx || !this.masterGain || !this.reverbNode) return;
    const ctx = this.ctx;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);
    osc2.frequency.setValueAtTime(freq * 2.0, startTime);

    // Subtle traditional guzheng pitch vibrato settle
    osc1.frequency.exponentialRampToValueAtTime(freq * 1.004, startTime + 0.06);
    osc1.frequency.exponentialRampToValueAtTime(freq, startTime + 0.32);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 5.2, startTime);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.2, startTime + decay);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(amp, startTime + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + decay);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.35, startTime);

    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    gain.connect(this.reverbNode);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + decay + 0.1);
    osc2.stop(startTime + decay + 0.1);
  }

  private playBronzeBell(fundamental: number, amp = 0.28): void {
    if (!this.ctx || !this.masterGain || !this.reverbNode) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Authentic ancient bronze Bianzhong partial ratios with gentle metallic beat shimmer
    const partials: Array<[number, number, number]> = [
      [1.0, 1.0, 6.2],
      [2.003, 0.55, 4.4],
      [2.756, 0.34, 3.1],
      [4.07, 0.18, 2.2],
      [5.404, 0.09, 1.5],
    ];

    for (const [ratio, relAmp, dur] of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fundamental * ratio, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amp * relAmp * 0.45, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(g);
      g.connect(this.masterGain);
      g.connect(this.reverbNode);

      osc.start(now);
      osc.stop(now + dur + 0.15);
    }
  }

  private startScheduler(): void {
    this.stopScheduler();
    const tick = () => {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;

      // Play sparse poetic pentatonic guzheng phrase (1-3 notes)
      const noteIdx = Math.floor(Math.random() * this.pentatonicHz.length);
      const baseHz = this.pentatonicHz[noteIdx];
      this.playGuzhengPluck(baseHz, now + 0.05, 0.15, 3.1);

      if (Math.random() > 0.42) {
        const nextIdx = Math.min(this.pentatonicHz.length - 1, Math.max(0, noteIdx + (Math.random() > 0.5 ? 2 : -1)));
        this.playGuzhengPluck(this.pentatonicHz[nextIdx], now + 0.48, 0.11, 2.8);
      }

      // Deep resonant bronze bell toll every ~16-24s
      if (now >= this.nextBellAt) {
        const bellHz = this.mood === 'night' ? 110.0 : this.mood === 'ink' ? 130.81 : 146.83;
        this.playBronzeBell(bellHz, 0.28);
        this.nextBellAt = now + 16 + Math.random() * 8;
      }

      const nextMs = 2400 + Math.random() * 2400;
      this.timerId = window.setTimeout(tick, nextMs);
    };

    // Initial welcoming bell + gentle pluck
    if (this.ctx) {
      this.playBronzeBell(146.83, 0.26);
      this.playGuzhengPluck(587.33, this.ctx.currentTime + 0.35, 0.14, 3.4);
      this.nextBellAt = this.ctx.currentTime + 15;
    }
    this.timerId = window.setTimeout(tick, 2200);
  }

  private stopScheduler(): void {
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  public dispose(): void {
    this.stopScheduler();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
