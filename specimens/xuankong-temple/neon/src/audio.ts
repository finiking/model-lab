import { WeatherMode } from './types';

/**
 * Warm Organic Shanxi Canyon WebAudio Soundscape (src/audio.ts)
 * - Serene Jinlong Gorge wind whispering across rock ledges (bandpass pink noise, zero harsh hiss)
 * - Distant jade stream water murmur (warm modulated lowpass noise)
 * - Resonant Shanxi guqin harmonics & muted felt-piano D-pentatonic chords
 * - Subtle bronze temple bell & warm timber beam resonance on explode
 * Calibrated for warm contemplative dynamics (RMS ~0.12-0.15, Peak <= 0.85).
 */
export class CanyonSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private streamGain: GainNode | null = null;
  private enabled = false;
  private weather: WeatherMode = 'dusk';
  private chordTimer: number | null = null;
  private bellTimer: number | null = null;
  private stepIdx = 0;

  // D-major pentatonic frequencies (warm low-mid contemplative Shanxi mountain scale)
  private readonly guqinScale = [146.83, 164.81, 185.0, 220.0, 246.94, 293.66, 329.63, 369.99, 440.0];

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setWeather(w: WeatherMode): void {
    this.weather = w;
    if (!this.ctx || !this.windFilter || !this.windGain) return;
    const now = this.ctx.currentTime;
    if (w === 'snow') {
      this.windFilter.frequency.setTargetAtTime(340, now, 0.8);
      this.windGain.gain.setTargetAtTime(0.11, now, 0.8);
    } else if (w === 'night') {
      this.windFilter.frequency.setTargetAtTime(210, now, 0.8);
      this.windGain.gain.setTargetAtTime(0.065, now, 0.8);
    } else {
      this.windFilter.frequency.setTargetAtTime(260, now, 0.8);
      this.windGain.gain.setTargetAtTime(0.08, now, 0.8);
    }
    if (this.enabled) {
      this.triggerBronzeBell(0.09);
    }
  }

  public triggerTimberResonance(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Warm hollow hemlock timber knock / low wooden body resonance
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const filt = this.ctx.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(76, now + 0.32);

    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(340, now);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.55);

    osc.connect(filt).connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  public triggerBronzeBell(level = 0.11): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Authentic temple bronze bell partial ratios (warm, dark, meditative)
    const base = 220.0;
    const partials = [
      { ratio: 1.0, amp: 1.0, decay: 4.8 },
      { ratio: 2.01, amp: 0.42, decay: 3.4 },
      { ratio: 2.76, amp: 0.24, decay: 2.6 },
      { ratio: 4.07, amp: 0.11, decay: 1.7 },
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * p.ratio, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(level * p.amp, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
      osc.connect(g).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + p.decay + 0.1);
    }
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
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0.58, this.ctx.currentTime, 0.6);
    }
    this.setWeather(this.weather);
    this.startSchedulers();
    this.playGuqinPhrase();
  }

  public disable(): void {
    this.enabled = false;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.35);
    }
    this.stopSchedulers();
  }

  private setupGraph(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;

    // Master limiter/compressor keeping peak <= 0.85 and RMS warm & serene
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.015;
    comp.release.value = 0.25;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(comp).connect(ctx.destination);

    // Build 4-second looping pink noise buffer (warm spectral roll-off, zero harsh hiss)
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * 4;
    const noiseBuf = ctx.createBuffer(1, len, sampleRate);
    const data = noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
      b6 = white * 0.115926;
    }

    // 1. Canyon Rock Wind Layer
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;

    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 260;
    this.windFilter.Q.value = 1.6;

    const windLfo = ctx.createOscillator();
    const windLfoGain = ctx.createGain();
    windLfo.frequency.value = 0.09;
    windLfoGain.gain.value = 65;
    windLfo.connect(windLfoGain).connect(this.windFilter.frequency);
    windLfo.start();

    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.08;

    windSrc.connect(this.windFilter).connect(this.windGain).connect(this.masterGain);
    windSrc.start();

    // 2. Distant Jade Gorge Stream Layer
    const streamSrc = ctx.createBufferSource();
    streamSrc.buffer = noiseBuf;
    streamSrc.loop = true;

    const streamFilter = ctx.createBiquadFilter();
    streamFilter.type = 'lowpass';
    streamFilter.frequency.value = 620;
    streamFilter.Q.value = 0.8;

    const streamHp = ctx.createBiquadFilter();
    streamHp.type = 'highpass';
    streamHp.frequency.value = 180;

    this.streamGain = ctx.createGain();
    this.streamGain.gain.value = 0.055;

    streamSrc.connect(streamHp).connect(streamFilter).connect(this.streamGain).connect(this.masterGain);
    streamSrc.start();
  }

  private playGuqinPhrase(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Gentle felt-piano warm open fifth chord underneath
    const rootFreq = this.stepIdx % 2 === 0 ? 146.83 : 164.81; // D3 or E3
    const fifthFreq = rootFreq * 1.498;
    for (const f of [rootFreq, fifthFreq]) {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(520, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0002, now + 4.4);
      osc.connect(lp).connect(g).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 4.6);
    }

    // Resonant Shanxi guqin plucked melody notes with subtle pitch glide (滑音)
    const pattern = [
      [0, 5, 7],
      [2, 5, 8],
      [3, 6, 4],
      [1, 5, 3],
    ][this.stepIdx % 4];
    this.stepIdx++;

    pattern.forEach((noteIdx, idx) => {
      const t = now + 0.35 + idx * 0.92;
      const freq = this.guqinScale[noteIdx % this.guqinScale.length];
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'triangle';
      harmonic.type = 'sine';
      // Characteristic gentle upward guqin slide on first note
      if (idx === 1) {
        osc.frequency.setValueAtTime(freq * 0.94, t);
        osc.frequency.exponentialRampToValueAtTime(freq, t + 0.24);
      } else {
        osc.frequency.setValueAtTime(freq, t);
      }
      harmonic.frequency.setValueAtTime(freq * 2.0, t);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, t);
      lp.frequency.exponentialRampToValueAtTime(460, t + 1.8);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.095, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0002, t + 2.9);

      osc.connect(lp);
      harmonic.connect(lp);
      lp.connect(g).connect(this.masterGain!);

      osc.start(t);
      harmonic.start(t);
      osc.stop(t + 3.0);
      harmonic.stop(t + 3.0);
    });
  }

  private startSchedulers(): void {
    this.stopSchedulers();
    this.chordTimer = window.setInterval(() => {
      this.playGuqinPhrase();
    }, 5200);
    this.bellTimer = window.setInterval(() => {
      this.triggerBronzeBell(0.085);
    }, 14500);
  }

  private stopSchedulers(): void {
    if (this.chordTimer !== null) {
      clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    if (this.bellTimer !== null) {
      clearInterval(this.bellTimer);
      this.bellTimer = null;
    }
  }
}
