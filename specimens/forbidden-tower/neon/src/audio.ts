import type { WeatherMode } from './types';

// Serene Chinese D-Major Pentatonic Scale (宫商角徵羽: D, E, F#, A, B)
const PENTATONIC_HZ = [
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

const FELT_CHORDS: number[][] = [
  [146.83, 220.0, 293.66, 369.99], // Dmaj (D3, A3, D4, F#4)
  [123.47, 185.0, 246.94, 329.63], // Bm7  (B2, F#3, B3, E4)
  [164.81, 246.94, 329.63, 440.0], // Em7sus
  [110.0, 164.81, 220.0, 293.66],  // A6sus4
];

export class PalaceSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;
  private enabled = false;
  private mode: WeatherMode = 'snow';
  private chordIndex = 0;
  private noteStep = 0;
  private loopTimer: number | null = null;
  private lastJoineryBucket = -1;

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

  public setWeather(mode: WeatherMode): void {
    this.mode = mode;
    this.updateAmbienceFilter();
  }

  public enable(): void {
    if (this.enabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.buildMasterGraph();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }

      this.enabled = true;
      const now = this.ctx.currentTime;
      this.masterGain?.gain.cancelScheduledValues(now);
      this.masterGain?.gain.setTargetAtTime(0.42, now, 0.35);
      this.updateAmbienceFilter();
      this.startMusicalScheduler();
    } catch {
      this.enabled = false;
    }
  }

  public disable(): void {
    if (!this.enabled) return;
    this.enabled = false;
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
    }
  }

  /**
   * Fires warm hardwood mortise-and-tenon resonant click harmonics
   * when explode/assembly crosses timber tier thresholds!
   */
  public notifyExplodeProgress(progress: number): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const bucket = Math.floor(progress * 7.999);
    if (bucket !== this.lastJoineryBucket && this.lastJoineryBucket >= 0) {
      const directionUp = bucket > this.lastJoineryBucket;
      this.playMortiseTenonClick(directionUp ? 1.0 + bucket * 0.045 : 1.15 - bucket * 0.04);
    }
    this.lastJoineryBucket = bucket;
  }

  private buildMasterGraph(): void {
    if (!this.ctx) return;

    // Gentle broadcast limiter/compressor keeping RMS ~0.12-0.15 and Peak <= 0.85
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.008;
    comp.release.value = 0.22;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(comp);
    comp.connect(this.ctx.destination);

    // Pink-weighted organic palace courtyard wind / soft rain bed
    const bufLen = this.ctx.sampleRate * 4;
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
    }

    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = buf;
    noiseSrc.loop = true;

    this.noiseFilter = this.ctx.createBiquadFilter();
    this.noiseFilter.type = 'bandpass';
    this.noiseFilter.frequency.value = 420;
    this.noiseFilter.Q.value = 0.85;

    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.value = 0.16;

    noiseSrc.connect(this.noiseFilter);
    this.noiseFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.masterGain);
    noiseSrc.start();
  }

  private updateAmbienceFilter(): void {
    if (!this.ctx || !this.noiseFilter || !this.noiseGain) return;
    const now = this.ctx.currentTime;
    if (this.mode === 'rain') {
      this.noiseFilter.type = 'lowpass';
      this.noiseFilter.frequency.setTargetAtTime(1450, now, 0.45);
      this.noiseFilter.Q.setTargetAtTime(0.45, now, 0.45);
      this.noiseGain.gain.setTargetAtTime(0.24, now, 0.45);
    } else if (this.mode === 'snow') {
      this.noiseFilter.type = 'bandpass';
      this.noiseFilter.frequency.setTargetAtTime(380, now, 0.5);
      this.noiseFilter.Q.setTargetAtTime(0.95, now, 0.5);
      this.noiseGain.gain.setTargetAtTime(0.14, now, 0.5);
    } else {
      this.noiseFilter.type = 'bandpass';
      this.noiseFilter.frequency.setTargetAtTime(290, now, 0.5);
      this.noiseFilter.Q.setTargetAtTime(1.1, now, 0.5);
      this.noiseGain.gain.setTargetAtTime(0.09, now, 0.5);
    }
  }

  private startMusicalScheduler(): void {
    if (this.loopTimer !== null) window.clearInterval(this.loopTimer);

    // Play an immediate gentle welcome guzheng arpeggio + warm felt chord
    this.playFeltChord(FELT_CHORDS[0]);
    this.playGuzhengPluck(PENTATONIC_HZ[3], 0.16);

    this.loopTimer = window.setInterval(() => {
      if (!this.enabled || !this.ctx) return;

      // Every 4th beat, swell a warm felt-piano harmony
      if (this.noteStep % 4 === 0) {
        const chord = FELT_CHORDS[this.chordIndex % FELT_CHORDS.length];
        this.playFeltChord(chord);
        this.chordIndex++;
      }

      // Gentle unhurried pentatonic guzheng phrase
      const pattern = [0, 3, 4, 5, 3, 6, 5, 2, 1, 3, 5, 8];
      const idx = pattern[this.noteStep % pattern.length];
      this.playGuzhengPluck(PENTATONIC_HZ[idx], 0.11 + (this.noteStep % 3) * 0.025);

      // Every 12th beat, softly strike distant warm bronze palace bell
      if (this.noteStep % 12 === 6) {
        this.playBronzeBell(this.noteStep % 24 === 6 ? 146.83 : 110.0);
      }

      this.noteStep++;
    }, 1750);
  }

  /**
   * Warm plucked Chinese Guzheng string voice (fundamental + 2nd harmonic + damped lowpass)
   */
  private playGuzhengPluck(freq: number, level: number): void {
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
    filter.frequency.setValueAtTime(freq * 4.5, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.2, now + 1.8);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(level, now + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);

    const h2Gain = this.ctx.createGain();
    h2Gain.gain.value = 0.28;

    osc1.connect(filter);
    osc2.connect(h2Gain);
    h2Gain.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 2.7);
    osc2.stop(now + 2.7);
  }

  /**
   * Soft felt-piano warm chord pad
   */
  private playFeltChord(freqs: number[]): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const lpf = this.ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 680;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.065, now + 0.65);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 6.4);

    lpf.connect(env);
    env.connect(this.masterGain);

    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.connect(lpf);
      osc.start(now);
      osc.stop(now + 6.6);
    }
  }

  /**
   * Distant warm bronze palace temple bell (古钟余韵)
   */
  private playBronzeBell(baseFreq: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const partials = [
      { mult: 1.0, gain: 0.09, dur: 5.2 },
      { mult: 2.01, gain: 0.04, dur: 3.4 },
      { mult: 2.76, gain: 0.02, dur: 2.1 },
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * p.mult, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(p.gain, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + p.dur + 0.1);
    }
  }

  /**
   * Crisp resonant wooden mortise-and-tenon knock (榫卯木构咬合清音)
   */
  private playMortiseTenonClick(pitchScale: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Two-partial warm nanmu hardwood knock
    const freqs = [310 * pitchScale, 665 * pitchScale];
    const gains = [0.16, 0.085];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f * 1.12, now);
      osc.frequency.exponentialRampToValueAtTime(f, now + 0.024);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gains[idx], now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.10);
    });
  }
}
