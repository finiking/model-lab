import { AtmosphereMode } from './types';

/**
 * Procedural Cross-Atmosphere WebAudio Soundscape
 * Calibrated target loudness: RMS ~0.12-0.15, Peak <= 0.85
 */
export class OrbitalSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private climberGain: GainNode | null = null;
  private padOscs: OscillatorNode[] = [];
  private pingTimer: number | null = null;
  private enabled = false;
  private mode: AtmosphereMode = 'terminator';

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    if (!this.enabled) {
      this.start();
    } else {
      this.stop();
    }
    return this.enabled;
  }

  public setAtmosphere(mode: AtmosphereMode): void {
    this.mode = mode;
    if (!this.ctx || !this.padFilter || !this.windFilter || !this.climberGain) return;
    const now = this.ctx.currentTime;

    if (mode === 'terminator') {
      this.padFilter.frequency.setTargetAtTime(420, now, 0.5);
      this.windFilter.frequency.setTargetAtTime(260, now, 0.5);
      this.climberGain.gain.setTargetAtTime(0.032, now, 0.4);
    } else if (mode === 'aurora') {
      this.padFilter.frequency.setTargetAtTime(680, now, 0.5);
      this.windFilter.frequency.setTargetAtTime(460, now, 0.5);
      this.climberGain.gain.setTargetAtTime(0.052, now, 0.4);
    } else {
      this.padFilter.frequency.setTargetAtTime(560, now, 0.5);
      this.windFilter.frequency.setTargetAtTime(340, now, 0.5);
      this.climberGain.gain.setTargetAtTime(0.044, now, 0.4);
    }
  }

  public start(): void {
    if (this.enabled) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.setupGraph();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.28, now, 0.35);
    }
    this.enabled = true;
    this.setAtmosphere(this.mode);
    this.scheduleWeldingPing();
  }

  public stop(): void {
    if (!this.enabled) return;
    this.enabled = false;
    if (this.pingTimer !== null) {
      window.clearTimeout(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
    }
  }

  /** Soaring harmonic power-up & fusion ignition roar when Space fires */
  public triggerIgnitionSound(): void {
    if (!this.enabled || !this.ctx || !this.compressor) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1. Harmonic electromagnetic tether surge sweep (0.0 -> 2.4s)
    const sweepOsc = ctx.createOscillator();
    const sweepOsc2 = ctx.createOscillator();
    const sweepGain = ctx.createGain();
    const sweepFilter = ctx.createBiquadFilter();

    sweepOsc.type = 'sawtooth';
    sweepOsc2.type = 'triangle';
    sweepOsc.frequency.setValueAtTime(98, now);
    sweepOsc.frequency.exponentialRampToValueAtTime(294, now + 2.2);
    sweepOsc2.frequency.setValueAtTime(147, now);
    sweepOsc2.frequency.exponentialRampToValueAtTime(440, now + 2.2);

    sweepFilter.type = 'lowpass';
    sweepFilter.frequency.setValueAtTime(260, now);
    sweepFilter.frequency.exponentialRampToValueAtTime(1450, now + 2.2);
    sweepFilter.Q.value = 3.2;

    sweepGain.gain.setValueAtTime(0.001, now);
    sweepGain.gain.linearRampToValueAtTime(0.14, now + 1.8);
    sweepGain.gain.exponentialRampToValueAtTime(0.001, now + 3.4);

    sweepOsc.connect(sweepFilter);
    sweepOsc2.connect(sweepFilter);
    sweepFilter.connect(sweepGain);
    sweepGain.connect(this.compressor);

    sweepOsc.start(now);
    sweepOsc2.start(now);
    sweepOsc.stop(now + 3.5);
    sweepOsc2.stop(now + 3.5);

    // 2. Deep fusion drive ignition roar (1.9s -> 6.5s)
    const bufferLen = Math.floor(ctx.sampleRate * 5.0);
    const noiseBuf = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 3.2;
    }

    const roarSrc = ctx.createBufferSource();
    roarSrc.buffer = noiseBuf;
    const roarFilter = ctx.createBiquadFilter();
    roarFilter.type = 'bandpass';
    roarFilter.frequency.setValueAtTime(110, now + 1.8);
    roarFilter.frequency.exponentialRampToValueAtTime(260, now + 3.2);
    roarFilter.frequency.exponentialRampToValueAtTime(95, now + 6.4);
    roarFilter.Q.value = 1.4;

    const roarGain = ctx.createGain();
    roarGain.gain.setValueAtTime(0.0001, now + 1.8);
    roarGain.gain.linearRampToValueAtTime(0.32, now + 2.8);
    roarGain.gain.setTargetAtTime(0.0001, now + 5.2, 0.55);

    roarSrc.connect(roarFilter);
    roarFilter.connect(roarGain);
    roarGain.connect(this.compressor);

    roarSrc.start(now + 1.8);
    roarSrc.stop(now + 6.7);
  }

  private setupGraph(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;

    // DynamicsCompressor ensures Peak <= 0.85 while keeping warm RMS around 0.12-0.15
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 6;
    comp.attack.value = 0.01;
    comp.release.value = 0.25;

    const master = ctx.createGain();
    master.gain.value = 0.0001;

    comp.connect(master);
    master.connect(ctx.destination);
    this.compressor = comp;
    this.masterGain = master;

    // 1. Deep orbital cathedral synth pad (C2 - G2 - D3 - G3)
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 420;
    padFilter.Q.value = 1.6;

    const padGain = ctx.createGain();
    padGain.gain.value = 0.14;
    padFilter.connect(padGain);
    padGain.connect(comp);
    this.padFilter = padFilter;

    const freqs = [65.41, 98.0, 146.83, 196.0];
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.value = freqs[i];
      osc.detune.value = (i - 1.5) * 6;
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.36 : 0.22;
      osc.connect(g);
      g.connect(padFilter);
      osc.start();
      this.padOscs.push(osc);
    }

    // 2. Stratospheric space-tether wind resonance
    const windLen = ctx.sampleRate * 3;
    const windBuf = ctx.createBuffer(1, windLen, ctx.sampleRate);
    const wd = windBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < windLen; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.95 * b2 + w * 0.048;
      wd[i] = (b0 + b1 + b2 + w * 0.015) * 0.9;
    }

    const windSrc = ctx.createBufferSource();
    windSrc.buffer = windBuf;
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 260;
    windFilter.Q.value = 2.8;

    const windGain = ctx.createGain();
    windGain.gain.value = 0.18;

    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(comp);
    windSrc.start();
    this.windFilter = windFilter;

    // 3. Faint electromagnetic climber hum
    const climbOsc = ctx.createOscillator();
    climbOsc.type = 'sine';
    climbOsc.frequency.value = 130.81;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.35;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 6.5;
    lfo.connect(lfoGain);
    lfoGain.connect(climbOsc.frequency);

    const climbGain = ctx.createGain();
    climbGain.gain.value = 0.032;
    climbOsc.connect(climbGain);
    climbGain.connect(comp);
    climbOsc.start();
    lfo.start();
    this.climberGain = climbGain;
  }

  private scheduleWeldingPing(): void {
    if (!this.enabled || !this.ctx || !this.compressor) return;
    const delayMs = 1900 + Math.random() * 2800;
    this.pingTimer = window.setTimeout(() => {
      if (!this.enabled || !this.ctx || !this.compressor) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1650 + Math.random() * 1450, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.18);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.028, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      osc.connect(gain);
      gain.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.26);

      this.scheduleWeldingPing();
    }, delayMs);
  }
}
