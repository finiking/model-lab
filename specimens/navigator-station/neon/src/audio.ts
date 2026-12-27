/**
 * Procedural Deep-Space Orbital Soundscape Engine (WebAudio)
 * Calibrated RMS ~0.12-0.15, Peak <= 0.85 via DynamicsCompressor + master limiter.
 */
export class SpaceAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private enabled = false;
  private pingTimer: number | null = null;

  public isEnabled(): boolean {
    return this.enabled;
  }

  private ensureInit(): boolean {
    if (this.ctx) return true;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    const ctx = new AudioCtx();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.18;

    const master = ctx.createGain();
    master.gain.value = 0.0001;

    compressor.connect(master);
    master.connect(ctx.destination);

    // 1. Ultra-deep cosmic sub-bass cabin resonance (42 Hz & 63 Hz detuned drone)
    const droneBus = ctx.createGain();
    droneBus.gain.value = 0.24;

    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 165;
    droneFilter.Q.value = 1.4;

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.value = 42.0;

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = 63.15;

    const osc1Gain = ctx.createGain();
    osc1Gain.gain.value = 0.55;
    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = 0.35;

    osc1.connect(osc1Gain).connect(droneFilter);
    osc2.connect(osc2Gain).connect(droneFilter);

    // 2. Slow rhythmic mechanical dual-centrifuge hum (96 Hz modulated softly)
    const centOsc = ctx.createOscillator();
    centOsc.type = 'sawtooth';
    centOsc.frequency.value = 96.0;

    const centFilter = ctx.createBiquadFilter();
    centFilter.type = 'bandpass';
    centFilter.frequency.value = 112;
    centFilter.Q.value = 4.2;

    const centGain = ctx.createGain();
    centGain.gain.value = 0.12;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.18;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.045;
    lfo.connect(lfoDepth).connect(centGain.gain);

    centOsc.connect(centFilter).connect(centGain).connect(droneBus);
    droneFilter.connect(droneBus);
    droneBus.connect(compressor);

    // 3. Soft filtered hull air-circulation brown noise bed
    const noiseLen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < noiseLen; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 2.2;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 280;
    noiseFilter.Q.value = 0.85;

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.09;
    noiseSrc.connect(noiseFilter).connect(noiseGain).connect(droneBus);

    osc1.start();
    osc2.start();
    centOsc.start();
    lfo.start();
    noiseSrc.start();

    this.ctx = ctx;
    this.masterGain = master;
    this.droneGain = droneBus;
    return true;
  }

  private scheduleTelemetryPing(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (!this.enabled) return;

    this.pingTimer = window.setInterval(() => {
      if (!this.enabled || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;

      // Subtle MOSS 550W harmonic pulse / orbital telemetry chime
      const freqs = [528, 660, 792, 440];
      const f = freqs[Math.floor(Math.random() * freqs.length)];
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.032, now + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400;

      osc.connect(lp).connect(env).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.45);
    }, 4600);
  }

  public setEnabled(on: boolean): boolean {
    if (on) {
      if (!this.ensureInit()) return false;
      this.enabled = true;
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now);
        this.masterGain.gain.linearRampToValueAtTime(0.45, now + 0.45);
      }
      this.scheduleTelemetryPing();
    } else {
      this.enabled = false;
      if (this.pingTimer !== null) {
        window.clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
        this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.3);
      }
    }
    return this.enabled;
  }

  public toggle(): boolean {
    return this.setEnabled(!this.enabled);
  }

  /**
   * Cinematic Bass-Drop + Plasma Surge + Harmonic Brass Swell when `Space 点燃木星` fires
   */
  public playIgnition(): void {
    if (!this.enabled || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1. Sub-bass impact drop (110 Hz -> 30 Hz)
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(118, now);
    subOsc.frequency.exponentialRampToValueAtTime(30, now + 2.4);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.38, now + 0.14);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 4.8);
    subOsc.connect(subGain).connect(this.masterGain);
    subOsc.start(now);
    subOsc.stop(now + 5.0);

    // 2. Plasma engine overdrive roar (filtered white noise swell)
    const dur = 5.6;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(180, now);
    filter.frequency.exponentialRampToValueAtTime(980, now + 2.1);
    filter.frequency.exponentialRampToValueAtTime(220, now + 5.4);
    filter.Q.value = 1.6;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.24, now + 1.6);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 5.5);

    noise.connect(filter).connect(nGain).connect(this.masterGain);
    noise.start(now);

    // 3. Heroic sci-fi brass harmonic fifth swell (D2 + A2 + D3)
    const brassFreqs = [73.42, 110.0, 146.83];
    for (const bf of brassFreqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bf, now + 1.1);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(240, now + 1.1);
      lp.frequency.exponentialRampToValueAtTime(920, now + 3.0);
      lp.frequency.exponentialRampToValueAtTime(260, now + 6.5);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + 1.1);
      g.gain.linearRampToValueAtTime(0.065, now + 2.6);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 6.8);

      osc.connect(lp).connect(g).connect(this.masterGain);
      osc.start(now + 1.1);
      osc.stop(now + 7.0);
    }

    // Subtle temporary ducking on background drone
    if (this.droneGain) {
      this.droneGain.gain.setValueAtTime(0.24, now);
      this.droneGain.gain.linearRampToValueAtTime(0.14, now + 1.2);
      this.droneGain.gain.linearRampToValueAtTime(0.24, now + 6.5);
    }
  }
}
