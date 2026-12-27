import type { WeatherMode } from './types';

export class DeepSpaceAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private telemetryTimer: number | null = null;
  private enabled = false;
  private currentWeather: WeatherMode = 'jupiter';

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

  public setWeather(weather: WeatherMode): void {
    this.currentWeather = weather;
    if (!this.ctx || !this.filter) return;
    const now = this.ctx.currentTime;
    const cutoff = weather === 'flare' ? 420 : weather === 'earth' ? 280 : 210;
    this.filter.frequency.setTargetAtTime(cutoff, now, 0.35);
  }

  public enable(): void {
    if (this.enabled) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.setupGraph();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.enabled = true;
    if (this.masterGain && this.ctx) {
      // Gain-staged cleanly to maintain RMS ~0.12-0.15, Peak <= 0.85
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.32, this.ctx.currentTime, 0.4);
    }

    this.startTelemetryLoop();
  }

  public disable(): void {
    this.enabled = false;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.25);
    }
    if (this.telemetryTimer !== null) {
      window.clearInterval(this.telemetryTimer);
      this.telemetryTimer = null;
    }
  }

  private setupGraph(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.01;
    compressor.release.value = 0.22;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0;
    masterGain.connect(compressor);
    compressor.connect(ctx.destination);
    this.masterGain = masterGain;

    // 1. Ultra-deep cosmic sub-bass cabin resonance + rhythmic centrifuge hum
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 210;
    droneFilter.Q.value = 1.4;
    this.filter = droneFilter;

    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.42;
    droneFilter.connect(droneGain);
    droneGain.connect(masterGain);
    this.droneGain = droneGain;

    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.value = 41.2; // E1 deep hull resonance
    const subGain = ctx.createGain();
    subGain.gain.value = 0.55;
    subOsc.connect(subGain);
    subGain.connect(droneFilter);
    subOsc.start();

    const centrifugeOsc = ctx.createOscillator();
    centrifugeOsc.type = 'triangle';
    centrifugeOsc.frequency.value = 82.4; // E2 mechanical centrifuge harmonic
    const centGain = ctx.createGain();
    centGain.gain.value = 0.24;

    // Slow rhythmic LFO mimicking dual counter-rotating gravity ring bearing cadence
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.22;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.08;
    lfo.connect(lfoGain);
    lfoGain.connect(centGain.gain);
    lfo.start();

    centrifugeOsc.connect(centGain);
    centGain.connect(droneFilter);
    centrifugeOsc.start();

    // Soft filtered pink-ish air circulation noise bed
    const bufLen = ctx.sampleRate * 3;
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2) * 0.25;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;
    const noiseBand = ctx.createBiquadFilter();
    noiseBand.type = 'bandpass';
    noiseBand.frequency.value = 180;
    noiseBand.Q.value = 0.8;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.22;
    noiseSrc.connect(noiseBand);
    noiseBand.connect(noiseGain);
    noiseGain.connect(droneGain);
    noiseSrc.start();
  }

  private startTelemetryLoop(): void {
    if (this.telemetryTimer !== null) return;
    this.telemetryTimer = window.setInterval(() => {
      if (!this.enabled || !this.ctx || !this.masterGain) return;
      this.playTelemetryPing();
    }, 3400);
  }

  private playTelemetryPing(): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Faint MOSS 550W electronic harmonic pulse
    const freqs =
      this.currentWeather === 'flare'
        ? [523.25, 622.25]
        : this.currentWeather === 'earth'
          ? [659.25, 987.77]
          : [440.0, 659.25];

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const baseF = freqs[Math.floor(Math.random() * freqs.length)];
    osc.frequency.setValueAtTime(baseF, now);
    osc.frequency.exponentialRampToValueAtTime(baseF * 1.005, now + 0.32);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.055, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = baseF;
    bp.Q.value = 3.5;

    osc.connect(bp);
    bp.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.6);
  }

  public triggerIgnitionSound(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1. Cinematic sub-bass drop
    const bass = ctx.createOscillator();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(118, now);
    bass.frequency.exponentialRampToValueAtTime(32, now + 1.8);
    const bassGain = ctx.createGain();
    bassGain.gain.setValueAtTime(0.001, now);
    bassGain.gain.linearRampToValueAtTime(0.55, now + 0.14);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 3.2);
    bass.connect(bassGain);
    bassGain.connect(this.masterGain);
    bass.start(now);
    bass.stop(now + 3.3);

    // 2. Plasma surge filtered noise roar
    const bufLen = Math.floor(ctx.sampleRate * 3.0);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = (Math.random() * 2 - 1) * 0.45;
    }
    const roar = ctx.createBufferSource();
    roar.buffer = buf;
    const roarFilter = ctx.createBiquadFilter();
    roarFilter.type = 'bandpass';
    roarFilter.frequency.setValueAtTime(220, now);
    roarFilter.frequency.exponentialRampToValueAtTime(1350, now + 1.1);
    roarFilter.frequency.exponentialRampToValueAtTime(260, now + 2.9);
    roarFilter.Q.value = 1.2;

    const roarGain = ctx.createGain();
    roarGain.gain.setValueAtTime(0.001, now);
    roarGain.gain.linearRampToValueAtTime(0.32, now + 0.45);
    roarGain.gain.exponentialRampToValueAtTime(0.001, now + 3.0);
    roar.connect(roarFilter);
    roarFilter.connect(roarGain);
    roarGain.connect(this.masterGain);
    roar.start(now);

    // 3. Sci-fi harmonic brass chord swell (E2 + B2 + E3)
    const chord = [82.41, 123.47, 164.81];
    for (const f of chord) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now + 0.12);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(180, now + 0.12);
      lp.frequency.exponentialRampToValueAtTime(920, now + 1.4);
      lp.frequency.exponentialRampToValueAtTime(220, now + 3.6);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + 0.12);
      g.gain.linearRampToValueAtTime(0.11, now + 0.85);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(now + 0.12);
      osc.stop(now + 3.9);
    }
  }
}
