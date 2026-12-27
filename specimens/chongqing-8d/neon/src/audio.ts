import type { WeatherMode } from './types';

/**
 * Warm Organic Chongqing Rain-Night WebAudio Engine (山城原声)
 * - Soft rain-on-tiles filtered pink/brown noise bed (zero harsh hiss)
 * - Expressive Chinese D-major / B-minor pentatonic Guqin + Felt-Piano hybrid
 * - Warm stereo allpass-diffused reverb (damped lowpass, zero eerie metallic sweeps)
 * - Subtle monorail rubber-tire glide hum, warm bronze Yangtze cableway bell (~520 Hz),
 *   and gentle subway arrival marimba triad (E5 -> C#5 -> A4)
 */
export class ChongqingAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private railHumGain: GainNode | null = null;
  private reverbInput: GainNode | null = null;

  private enabled = false;
  private weather: WeatherMode = 'rain';
  private timerId: number | null = null;
  private stepIdx = 0;

  // D major / B minor pentatonic peaceful Chongqing rain-night motif (Hz)
  private readonly melodyNotes: Array<{ freq: number; dur: number; vel: number; guqin?: boolean }> = [
    { freq: 587.33, dur: 1.6, vel: 0.24, guqin: true }, // D5
    { freq: 493.88, dur: 1.2, vel: 0.18 }, // B4
    { freq: 440.0, dur: 1.8, vel: 0.22, guqin: true }, // A4
    { freq: 369.99, dur: 1.5, vel: 0.19 }, // F#4
    { freq: 329.63, dur: 1.4, vel: 0.17 }, // E4
    { freq: 440.0, dur: 1.6, vel: 0.21, guqin: true }, // A4
    { freq: 587.33, dur: 1.3, vel: 0.2 }, // D5
    { freq: 659.25, dur: 2.1, vel: 0.23, guqin: true }, // E5
    { freq: 587.33, dur: 1.4, vel: 0.19 }, // D5
    { freq: 493.88, dur: 1.6, vel: 0.2, guqin: true }, // B4
    { freq: 440.0, dur: 1.8, vel: 0.21 }, // A4
    { freq: 293.66, dur: 2.2, vel: 0.24, guqin: true }, // D4
  ];

  // Warm low drone / felt-piano chords (Dmaj9 -> Bm7 -> Gmaj9 -> Asus2)
  private readonly chordRoots = [146.83, 123.47, 196.0, 164.81];

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setWeather(w: WeatherMode): void {
    this.weather = w;
    if (!this.ctx || !this.rainGain || !this.rainFilter) return;
    const now = this.ctx.currentTime;
    if (w === 'rain') {
      this.rainGain.gain.setTargetAtTime(0.24, now, 0.4);
      this.rainFilter.frequency.setTargetAtTime(940, now, 0.4);
    } else if (w === 'snow') {
      this.rainGain.gain.setTargetAtTime(0.09, now, 0.4);
      this.rainFilter.frequency.setTargetAtTime(520, now, 0.4);
    } else {
      // 江城晴午 warm river breeze
      this.rainGain.gain.setTargetAtTime(0.06, now, 0.4);
      this.rainFilter.frequency.setTargetAtTime(640, now, 0.4);
    }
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
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.setupGraph();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.enabled = true;
    const now = this.ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(0.62, now, 0.25);
    this.setWeather(this.weather);

    // Gentle musical & transit scheduler
    this.stepIdx = 0;
    this.playMusicalStep();
    this.timerId = window.setInterval(() => this.playMusicalStep(), 1350);
  }

  public stop(): void {
    if (!this.enabled) return;
    this.enabled = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.2);
    }
  }

  public triggerConvergenceChime(): void {
    if (!this.enabled || !this.ctx) return;
    this.playCablewayBell();
    window.setTimeout(() => {
      if (this.enabled) this.playSubwayTriad();
    }, 520);
  }

  private setupGraph(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;

    // Gentle soft dynamics compressor to keep peaks cozy <= 0.85
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.015;
    comp.release.value = 0.25;

    this.masterGain.connect(comp);
    comp.connect(ctx.destination);

    // Warm Stereo Convolver Reverb (smooth exponential diffused noise impulse, damped high end)
    this.reverbInput = ctx.createGain();
    this.reverbInput.gain.value = 0.42;

    const irLen = Math.floor(ctx.sampleRate * 2.4);
    const irBuf = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = irBuf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < irLen; i++) {
        const decay = Math.exp(-i / (ctx.sampleRate * 0.72));
        const white = Math.random() * 2 - 1;
        lp = lp * 0.78 + white * 0.22; // warm damped room
        data[i] = lp * decay * 0.5;
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = irBuf;
    const revLP = ctx.createBiquadFilter();
    revLP.type = 'lowpass';
    revLP.frequency.value = 1750;
    this.reverbInput.connect(convolver);
    convolver.connect(revLP);
    revLP.connect(this.masterGain);

    // 1. Cozy Soft Rain on Tiles Bed (stereo pink/brown noise)
    const rainLen = ctx.sampleRate * 4;
    const rainBuf = ctx.createBuffer(2, rainLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const out = rainBuf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0;
      for (let i = 0; i < rainLen; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + white * 0.14) * 0.065;
      }
    }
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = rainBuf;
    rainSrc.loop = true;

    this.rainFilter = ctx.createBiquadFilter();
    this.rainFilter.type = 'lowpass';
    this.rainFilter.frequency.value = 940;
    this.rainFilter.Q.value = 0.5;

    const rainHP = ctx.createBiquadFilter();
    rainHP.type = 'highpass';
    rainHP.frequency.value = 130;

    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.24;

    rainSrc.connect(rainHP);
    rainHP.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();

    // 2. Subtle Warm Low Monorail Glide Hum (~112 Hz soft sine + filtered breath)
    const railOsc = ctx.createOscillator();
    railOsc.type = 'sine';
    railOsc.frequency.value = 112;
    const railOsc2 = ctx.createOscillator();
    railOsc2.type = 'triangle';
    railOsc2.frequency.value = 168;
    const railLP = ctx.createBiquadFilter();
    railLP.type = 'lowpass';
    railLP.frequency.value = 210;

    this.railHumGain = ctx.createGain();
    this.railHumGain.gain.value = 0.028;

    railOsc.connect(railLP);
    railOsc2.connect(railLP);
    railLP.connect(this.railHumGain);
    this.railHumGain.connect(this.masterGain);
    railOsc.start();
    railOsc2.start();
  }

  private playMusicalStep(): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.reverbInput) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.02;

    // Play warm felt-piano/guqin pentatonic note
    const note = this.melodyNotes[this.stepIdx % this.melodyNotes.length];
    this.triggerGuqinFeltNote(now, note.freq, note.dur, note.vel, Boolean(note.guqin));

    // Gentle warm bass pad chord every 3 steps
    if (this.stepIdx % 3 === 0) {
      const root = this.chordRoots[Math.floor(this.stepIdx / 3) % this.chordRoots.length];
      this.triggerGuqinFeltNote(now, root, 3.6, 0.14, false);
      this.triggerGuqinFeltNote(now + 0.06, root * 1.5, 3.2, 0.09, false);
    }

    // Periodic warm distant bronze cableway bell (~520 Hz)
    if (this.stepIdx % 7 === 2) {
      this.playCablewayBell();
    }

    // Periodic gentle subway arrival chime (E5 -> C#5 -> A4)
    if (this.stepIdx % 11 === 5) {
      this.playSubwayTriad();
    }

    // Subtle rain patter droplet if in rain mode
    if (this.weather === 'rain') {
      this.playRainDroplet(now + Math.random() * 0.7);
    }

    this.stepIdx++;
  }

  private triggerGuqinFeltNote(
    t: number,
    freq: number,
    dur: number,
    vel: number,
    isGuqin: boolean
  ): void {
    if (!this.ctx || !this.masterGain || !this.reverbInput) return;
    const ctx = this.ctx;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, t);
    osc2.frequency.setValueAtTime(freq * 2.0, t);

    // Authentic subtle guqin pitch slide-in on plucked notes
    if (isGuqin) {
      osc1.frequency.setValueAtTime(freq * 0.965, t);
      osc1.frequency.exponentialRampToValueAtTime(freq, t + 0.09);
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isGuqin ? Math.min(2200, freq * 3.8) : Math.min(1400, freq * 2.4), t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 1.15), t + dur);

    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    g1.gain.value = 0.82;
    g2.gain.value = isGuqin ? 0.2 : 0.11;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(vel, t + (isGuqin ? 0.018 : 0.045));
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(filter);
    g2.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);
    env.connect(this.reverbInput);

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.08);
    osc2.stop(t + dur + 0.08);
  }

  /** Warm distant bronze Yangtze Cableway bell (~520 Hz) */
  private playCablewayBell(): void {
    if (!this.ctx || !this.masterGain || !this.reverbInput) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.05;
    const partials: Array<[number, number, number]> = [
      [520, 0.075, 2.2],
      [1044, 0.024, 1.3],
      [1560, 0.011, 0.7],
    ];
    for (const [f, amp, decay] of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(amp, t + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      osc.connect(env);
      env.connect(this.masterGain);
      env.connect(this.reverbInput);
      osc.start(t);
      osc.stop(t + decay + 0.05);
    }
  }

  /** Gentle warm Chongqing subway arrival marimba chime (E5 -> C#5 -> A4) */
  private playSubwayTriad(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + 0.06;
    const triad = [659.25, 554.37, 440.0]; // E5 -> C#5 -> A4
    triad.forEach((f, idx) => {
      this.triggerGuqinFeltNote(now + idx * 0.24, f, 0.95, 0.095, false);
    });
  }

  /** Delicate raindrop patter on tiles */
  private playRainDroplet(t: number): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const f0 = 760 + Math.random() * 520;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.38, t + 0.032);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(0.018, t + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.048);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.06);
  }
}
