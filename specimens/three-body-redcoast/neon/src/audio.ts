import type { WeatherMode } from './types';

export class RedCoastAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private padGain: GainNode | null = null;
  private morseTimer: number | null = null;
  private enabled = false;
  private weather: WeatherMode = 'broadcast';

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setWeather(mode: WeatherMode): void {
    this.weather = mode;
    if (!this.ctx || !this.windGain || !this.windFilter || !this.padGain) return;
    const now = this.ctx.currentTime;
    if (mode === 'blizzard') {
      this.windGain.gain.setTargetAtTime(0.19, now, 0.4);
      this.windFilter.frequency.setTargetAtTime(580, now, 0.5);
      this.padGain.gain.setTargetAtTime(0.08, now, 0.5);
    } else if (mode === 'droplet') {
      this.windGain.gain.setTargetAtTime(0.06, now, 0.4);
      this.windFilter.frequency.setTargetAtTime(320, now, 0.5);
      this.padGain.gain.setTargetAtTime(0.115, now, 0.5);
    } else {
      this.windGain.gain.setTargetAtTime(0.09, now, 0.4);
      this.windFilter.frequency.setTargetAtTime(410, now, 0.5);
      this.padGain.gain.setTargetAtTime(0.105, now, 0.5);
    }
  }

  public toggle(): boolean {
    if (!this.enabled) {
      this.start();
    } else {
      this.stop();
    }
    return this.enabled;
  }

  private start(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Master compressor to guarantee Peak <= 0.85 and smooth cinematic RMS ~0.12-0.15
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.015;
      comp.release.value = 0.25;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);

      this.setupWind();
      this.setupAnalogPad();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.enabled = true;
    const now = this.ctx.currentTime;
    this.masterGain!.gain.cancelScheduledValues(now);
    this.masterGain!.gain.setTargetAtTime(0.68, now, 0.35);
    this.setWeather(this.weather);
    this.startMorseLoop();
  }

  private stop(): void {
    this.enabled = false;
    if (this.morseTimer !== null) {
      window.clearInterval(this.morseTimer);
      this.morseTimer = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.22);
    }
  }

  private setupWind(): void {
    if (!this.ctx || !this.masterGain) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 4;
    const buf = this.ctx.createBuffer(1, length, sampleRate);
    const data = buf.getChannelData(0);

    // Soft pink-weighted wintry noise (zero harsh hiss)
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2) * 0.45;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 410;
    this.windFilter.Q.value = 1.45;

    // Slow wintry gust LFO modulating wind filter cutoff
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.11;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain);
    lfoGain.connect(this.windFilter.frequency);
    lfo.start();

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.09;

    src.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    src.start();
  }

  private setupAnalogPad(): void {
    if (!this.ctx || !this.masterGain) return;

    this.padGain = this.ctx.createGain();
    this.padGain.gain.value = 0.105;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    lp.Q.value = 0.8;

    // Slow breathing filter LFO for noble haunting cello/synth pad warmth
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 95;
    lfo.connect(lfoGain);
    lfoGain.connect(lp.frequency);
    lfo.start();

    lp.connect(this.padGain);
    this.padGain.connect(this.masterGain);

    // Haunting D-minor-9 cosmic voicing (D2, A2, F3, E4)
    const notes: [number, OscillatorType, number][] = [
      [73.42, 'sawtooth', 0.34],
      [73.72, 'triangle', 0.32],
      [110.0, 'triangle', 0.24],
      [174.61, 'sine', 0.18],
      [329.63, 'sine', 0.08],
    ];

    for (const [freq, type, amp] of notes) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.value = amp;
      osc.connect(g);
      g.connect(lp);
      osc.start();
    }
  }

  private startMorseLoop(): void {
    if (this.morseTimer !== null) window.clearInterval(this.morseTimer);
    // Gentle vintage Red Coast radio telemetry Morse sequence ("DO NOT ANSWER" rhythmic dots/dashes)
    const pattern = [1, 0, 1, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 0, 0, 0];
    let step = 0;
    this.morseTimer = window.setInterval(() => {
      if (!this.enabled || !this.ctx || !this.masterGain) return;
      const bit = pattern[step % pattern.length];
      step++;
      if (!bit) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = this.weather === 'droplet' ? 1320 : 1080;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.022, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.11);
    }, 340);
  }

  /** Clean warm harmonic pulse chime & deep resonant wave when Space fires! */
  public playBroadcastPulse(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // 1. Deep resonant 25MW klystron harmonic swell (D2 -> A2)
    const subOsc = this.ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(73.42, now);
    subOsc.frequency.exponentialRampToValueAtTime(110.0, now + 1.2);
    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(0.18, now + 0.18);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
    subOsc.connect(subGain);
    subGain.connect(this.masterGain);
    subOsc.start(now);
    subOsc.stop(now + 2.3);

    // 2. Clean crystalline cosmic chime triad (D4, A4, E5) — echoes Droplet maneuver
    const freqs = [293.66, 440.0, 659.25];
    freqs.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;

      const g = this.ctx!.createGain();
      const t0 = now + idx * 0.09;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.075 / (idx + 1), t0 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.65);

      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t0);
      osc.stop(t0 + 1.75);
    });
  }
}
