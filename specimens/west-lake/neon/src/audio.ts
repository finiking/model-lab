import type { WeatherMode } from './types';

/**
 * Poetic Song-Dynasty WebAudio Soundscape
 * Soft West Lake rain & lapping water + pentatonic Guqin (古琴) + Xiao bamboo flute (洞箫)
 * + warm felt-piano chords + subtle dry timber creak on explode.
 * Calibrated for lyrical restraint: RMS ~0.12-0.15, Peak <= 0.85.
 */
export class SongAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private waterGain: GainNode | null = null;
  private enabled = false;
  private weather: WeatherMode = 'rain';
  private timerId: number | null = null;
  private stepIndex = 0;

  // Song-dynasty D-major pentatonic scale (宫商角徵羽)
  private readonly guqinNotes = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99];
  private readonly xiaoNotes = [587.33, 659.25, 739.99, 880.0, 987.77];
  private readonly feltBass = [146.83, 164.81, 220.0, 185.0];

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
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.015;
      compressor.release.value = 0.25;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);

      this.initAmbientBed();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.enabled = true;
    const now = this.ctx.currentTime;
    this.masterGain!.gain.cancelScheduledValues(now);
    this.masterGain!.gain.setTargetAtTime(0.42, now, 0.35);
    this.updateWeatherMix();
    this.startMusicalScheduler();
  }

  public disable(): void {
    this.enabled = false;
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

  public setWeather(weather: WeatherMode): void {
    this.weather = weather;
    this.updateWeatherMix();
  }

  private initAmbientBed(): void {
    if (!this.ctx || !this.masterGain) return;
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 3;
    const buf = this.ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);

    // Warm pink-tinted noise buffer for rain & gentle lake lapping
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
      b6 = white * 0.115926;
    }

    // Soft silver rain layer
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = buf;
    rainSrc.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1850;
    rainFilter.Q.value = 0.55;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.18;
    rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();

    // Gentle wooden-hull lake lapping layer
    const waterSrc = this.ctx.createBufferSource();
    waterSrc.buffer = buf;
    waterSrc.loop = true;
    const waterFilter = this.ctx.createBiquadFilter();
    waterFilter.type = 'lowpass';
    waterFilter.frequency.value = 390;
    this.waterGain = this.ctx.createGain();
    this.waterGain.gain.value = 0.16;

    // Slow LFO modulating lake wave breath
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.18;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.05;
    lfo.connect(lfoGain);
    lfoGain.connect(this.waterGain.gain);
    lfo.start();

    waterSrc.connect(waterFilter);
    waterFilter.connect(this.waterGain);
    this.waterGain.connect(this.masterGain);
    waterSrc.start();
  }

  private updateWeatherMix(): void {
    if (!this.ctx || !this.rainGain || !this.waterGain) return;
    const now = this.ctx.currentTime;
    const targetRain = this.weather === 'rain' ? 0.22 : this.weather === 'snow' ? 0.04 : 0.025;
    const targetWater = this.weather === 'rain' ? 0.16 : this.weather === 'morning' ? 0.14 : 0.10;
    this.rainGain.gain.setTargetAtTime(targetRain, now, 0.5);
    this.waterGain.gain.setTargetAtTime(targetWater, now, 0.5);
  }

  private startMusicalScheduler(): void {
    if (this.timerId !== null) window.clearInterval(this.timerId);
    // Play opening gentle guqin note immediately
    this.playGuqinNote(this.guqinNotes[0], 0.22);
    this.timerId = window.setInterval(() => {
      if (!this.enabled || !this.ctx) return;
      this.stepIndex++;
      // Graceful spaced Song pentatonic phrasing
      if (this.stepIndex % 2 === 0) {
        const idx = (this.stepIndex * 3 + (this.weather === 'snow' ? 1 : 0)) % this.guqinNotes.length;
        this.playGuqinNote(this.guqinNotes[idx], 0.18);
      }
      if (this.stepIndex % 4 === 1) {
        const bIdx = Math.floor(this.stepIndex / 4) % this.feltBass.length;
        this.playFeltChord(this.feltBass[bIdx]);
      }
      if (this.stepIndex % 6 === 3) {
        const xIdx = Math.floor(this.stepIndex / 6) % this.xiaoNotes.length;
        this.playXiaoFlute(this.xiaoNotes[xIdx]);
      }
    }, 1550);
  }

  private playGuqinNote(freq: number, amp: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    // Subtle authentic guqin silk-string pitch slide (吟猱)
    osc1.frequency.setValueAtTime(freq * 0.992, now);
    osc1.frequency.exponentialRampToValueAtTime(freq, now + 0.08);
    osc2.frequency.setValueAtTime(freq * 2.0, now);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, now);
    lp.frequency.exponentialRampToValueAtTime(420, now + 2.8);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 3.1);

    const g2 = this.ctx.createGain();
    g2.gain.value = 0.25;

    osc1.connect(lp);
    osc2.connect(g2);
    g2.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 3.2);
    osc2.stop(now + 3.2);
  }

  private playXiaoFlute(freq: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    // Gentle breath vibrato
    const vib = this.ctx.createOscillator();
    vib.frequency.value = 4.6;
    const vibG = this.ctx.createGain();
    vibG.gain.value = freq * 0.006;
    vib.connect(vibG);
    vibG.connect(osc.frequency);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.75);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 3.4);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    vib.start(now);
    osc.stop(now + 3.5);
    vib.stop(now + 3.5);
  }

  private playFeltChord(rootFreq: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const ratios = [1.0, 1.5]; // Warm open fifth felt-piano pad
    for (const r of ratios) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(rootFreq * r, now);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 620;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.075, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0006, now + 3.6);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 3.7);
    }
  }

  /** Subtle dry wooden timber joinery creak when woven arch explodes/reassembles */
  public playTimberCreak(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165 + i * 42, t);
      osc.frequency.exponentialRampToValueAtTime(98 + i * 24, t + 0.12);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 440 + i * 110;
      bp.Q.value = 3.2;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0006, t + 0.16);

      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.18);
    }
  }

  /** Poetic harmonic chime when triggering the boat mast-lowering pass */
  public playBoatPassChime(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    this.playGuqinNote(440.0, 0.20);
    window.setTimeout(() => {
      if (this.enabled) this.playGuqinNote(587.33, 0.17);
    }, 240);
  }
}
