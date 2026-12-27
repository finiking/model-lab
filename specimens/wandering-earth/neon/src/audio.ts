import type { WeatherMode } from './types';

/**
 * Warm Cinematic WebAudio Soundscape:
 * - Deep smooth sub-harmonic thruster resonance (never harsh clipping)
 * - Noble cinematic low cello/brass + warm felt-piano chords
 * - Subtle polar wind + soft distant subterranean chime
 * - Target RMS ~0.12-0.15, Peak <= 0.85
 */
export class EngineAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private thrusterGain: GainNode | null = null;
  private thrusterFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private padGain: GainNode | null = null;
  private chordTimer: number | null = null;
  private chordStep = 0;
  private enabled = false;
  private weather: WeatherMode = 'thrust';
  private ignition = false;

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
    if (!this.ctx) {
      this.initGraph();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.enabled = true;
    this.updateMix();
  }

  public disable(): void {
    this.enabled = false;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
    }
  }

  public setState(weather: WeatherMode, ignition: boolean): void {
    this.weather = weather;
    this.ignition = ignition;
    if (this.enabled) {
      this.updateMix();
    }
  }

  public triggerIgnitionPulse(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Warm noble sub-brass swell on Ignition Overdrive
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(55, now);
    osc.frequency.exponentialRampToValueAtTime(73.42, now + 0.9);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(110, now);
    osc2.frequency.exponentialRampToValueAtTime(146.83, now + 0.9);

    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(220, now);
    filt.frequency.exponentialRampToValueAtTime(520, now + 0.6);
    filt.frequency.exponentialRampToValueAtTime(240, now + 2.2);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.45);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.4);

    osc.connect(filt);
    osc2.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 2.5);
    osc2.stop(now + 2.5);
  }

  private initGraph(): void {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Gentle safety limiter so peak strictly <= 0.85
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.015;
    compressor.release.value = 0.25;

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(compressor);
    compressor.connect(ctx.destination);
    this.masterGain = master;

    // 1. Deep warm sub-harmonic planetary thruster resonance
    const thrusterGain = ctx.createGain();
    thrusterGain.gain.value = 0.16;
    const thrusterFilter = ctx.createBiquadFilter();
    thrusterFilter.type = 'lowpass';
    thrusterFilter.frequency.value = 160;
    thrusterFilter.Q.value = 1.2;

    const sub1 = ctx.createOscillator();
    sub1.type = 'sine';
    sub1.frequency.value = 46.25; // F#1 warm rumble
    const sub2 = ctx.createOscillator();
    sub2.type = 'triangle';
    sub2.frequency.value = 92.5; // F#2 harmonic warmth
    const sub2Gain = ctx.createGain();
    sub2Gain.gain.value = 0.28;

    sub1.connect(thrusterFilter);
    sub2.connect(sub2Gain);
    sub2Gain.connect(thrusterFilter);
    thrusterFilter.connect(thrusterGain);
    thrusterGain.connect(master);
    sub1.start();
    sub2.start();
    this.thrusterGain = thrusterGain;
    this.thrusterFilter = thrusterFilter;

    // 2. Subtle polar wind (pink-filtered noise buffer)
    const bufLen = ctx.sampleRate * 4;
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.012) * 0.55;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.4;

    const windGain = ctx.createGain();
    windGain.gain.value = 0.075;

    noiseSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    noiseSrc.start();
    this.windFilter = windFilter;
    this.windGain = windGain;

    // 3. Noble cinematic cello/brass + warm felt-piano chords & subterranean chime scheduler
    const padGain = ctx.createGain();
    padGain.gain.value = 0.14;
    padGain.connect(master);
    this.padGain = padGain;

    this.playNextCinematicChord();
    this.chordTimer = window.setInterval(() => {
      if (this.enabled) {
        this.playNextCinematicChord();
      }
    }, 5200);
  }

  private playNextCinematicChord(): void {
    if (!this.ctx || !this.padGain) return;
    const now = this.ctx.currentTime;

    // Noble hopeful progression (D minor -> Bb maj7 -> F maj -> C add9)
    const chords = [
      [146.83, 220.0, 293.66, 349.23], // Dm
      [116.54, 174.61, 220.0, 293.66], // Bbmaj7
      [174.61, 220.0, 261.63, 349.23], // F
      [130.81, 196.0, 261.63, 293.66], // Cadd9
    ];
    const chord = chords[this.chordStep % chords.length];
    this.chordStep++;

    // Warm low cello/brass bed
    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.padGain) return;
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq * (idx === 0 ? 0.5 : 1), now);

      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(this.weather === 'festival' ? 680 : 520, now);

      const amp = idx === 0 ? 0.16 : 0.085;
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(amp, now + 1.4);
      g.gain.linearRampToValueAtTime(amp * 0.72, now + 3.6);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 5.1);

      osc.connect(filt);
      filt.connect(g);
      g.connect(this.padGain);

      osc.start(now);
      osc.stop(now + 5.2);
    });

    // Soft felt-piano / subterranean city warm chime note
    const chimeNotes = this.weather === 'festival'
      ? [587.33, 659.25, 783.99, 880.0] // warm pentatonic Chinese chime
      : [440.0, 523.25, 587.33, 659.25];
    const chimeFreq = chimeNotes[this.chordStep % chimeNotes.length];
    const chimeOsc = this.ctx.createOscillator();
    const chimeGain = this.ctx.createGain();
    chimeOsc.type = 'sine';
    chimeOsc.frequency.setValueAtTime(chimeFreq, now + 0.35);

    chimeGain.gain.setValueAtTime(0.0001, now + 0.35);
    chimeGain.gain.linearRampToValueAtTime(0.055, now + 0.42);
    chimeGain.gain.exponentialRampToValueAtTime(0.0002, now + 3.2);

    chimeOsc.connect(chimeGain);
    chimeGain.connect(this.padGain);
    chimeOsc.start(now + 0.35);
    chimeOsc.stop(now + 3.3);
  }

  private updateMix(): void {
    if (!this.ctx || !this.masterGain || !this.thrusterGain || !this.thrusterFilter || !this.windGain || !this.windFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.enabled ? 0.48 : 0.0001, now, 0.3);

    const thrustAmp = this.ignition ? 0.24 : this.weather === 'day' ? 0.13 : 0.17;
    const thrustCut = this.ignition ? 250 : this.weather === 'festival' ? 190 : 155;
    this.thrusterGain.gain.setTargetAtTime(thrustAmp, now, 0.25);
    this.thrusterFilter.frequency.setTargetAtTime(thrustCut, now, 0.25);

    const windAmp = this.weather === 'day' ? 0.105 : 0.068;
    const windCut = this.weather === 'day' ? 420 : 310;
    this.windGain.gain.setTargetAtTime(windAmp, now, 0.35);
    this.windFilter.frequency.setTargetAtTime(windCut, now, 0.35);
  }

  public dispose(): void {
    if (this.chordTimer !== null) {
      clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
