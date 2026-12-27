/**
 * Procedural tactile ASMR WebAudio engine for Puffer Jelly.
 * Strictly zero external audio assets; soft-limited to RMS ~0.08-0.14, Peak <= 0.80.
 */
export class PufferAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): boolean {
    this.enabled = next;
    if (this.enabled) {
      this.ensureContext();
    }
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.56 : 0.0, now, 0.025);
    }
    return this.enabled;
  }

  public unlockFromGesture(): void {
    if (!this.enabled) return;
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(16, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.004, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.14, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.enabled ? 0.56 : 0.0, this.ctx.currentTime);

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      // Build 1.5s pink-ish filtered noise buffer for airy fizz & clam crunch
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 1.5);
      this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.6));
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Ignore autoplay restrictions in non-gesture environments
      });
    }
    return this.ctx;
  }

  /**
   * Stretchy rubber-jelly "bloop-fwump" pitch-rising gulp on inflation.
   */
  public playInflateGulp(inflationLevel: number): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const level = Math.max(0, Math.min(1, inflationLevel));

    // Main elastic rubber gulp body
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'triangle';
    const baseFreq = 128 + level * 95;
    osc.frequency.setValueAtTime(baseFreq * 0.78, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 2.15, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.55, now + 0.24);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(1400 + level * 600, now + 0.12);
    filter.frequency.exponentialRampToValueAtTime(480, now + 0.26);
    filter.Q.setValueAtTime(3.2, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.028);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.29);

    // Subtle taut latex/gelatin stretch harmonic + watery bloop pop
    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    popOsc.type = 'sine';
    popOsc.frequency.setValueAtTime(320 + level * 220, now + 0.04);
    popOsc.frequency.exponentialRampToValueAtTime(760 + level * 320, now + 0.13);
    popGain.gain.setValueAtTime(0.001, now + 0.04);
    popGain.gain.linearRampToValueAtTime(0.16, now + 0.065);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    popOsc.connect(popGain);
    popGain.connect(this.masterGain);
    popOsc.start(now + 0.04);
    popOsc.stop(now + 0.19);
  }

  /**
   * Playful airy "pffft!" exhale + shimmering micro-bubble fizz cascade.
   */
  public playDeflateFizz(intensity = 1.0): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const strength = Math.max(0.35, Math.min(1.0, intensity));

    // Airy "pffft!" exhale with gentle flutter
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, now);
    bp.frequency.exponentialRampToValueAtTime(880, now + 0.65);
    bp.Q.setValueAtTime(1.6, now);

    const exhaleGain = ctx.createGain();
    exhaleGain.gain.setValueAtTime(0.001, now);
    exhaleGain.gain.linearRampToValueAtTime(0.18 * strength, now + 0.045);
    exhaleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

    noise.connect(bp);
    bp.connect(exhaleGain);
    exhaleGain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.76);

    // Cascade of 11 tiny watery bubble pops
    const count = Math.round(7 + strength * 6);
    for (let i = 0; i < count; i++) {
      const t = now + 0.03 + i * 0.055 + Math.random() * 0.03;
      const bOsc = ctx.createOscillator();
      const bGain = ctx.createGain();
      bOsc.type = 'sine';
      const f0 = 460 + Math.random() * 680 + i * 28;
      bOsc.frequency.setValueAtTime(f0, t);
      bOsc.frequency.exponentialRampToValueAtTime(f0 * 1.85, t + 0.045);

      bGain.gain.setValueAtTime(0.001, t);
      bGain.gain.linearRampToValueAtTime(0.095 * strength, t + 0.012);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);

      bOsc.connect(bGain);
      bGain.connect(this.masterGain);
      bOsc.start(t);
      bOsc.stop(t + 0.075);
    }
  }

  /**
   * Elastic boing thud coupled to bounce impact velocity and inflation state.
   */
  public playBounce(impactSpeed: number, inflation: number): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const speedNorm = Math.max(0.12, Math.min(1.0, impactSpeed / 7.5));
    const inf = Math.max(0, Math.min(1, inflation));
    const now = ctx.currentTime;

    // Warm resonant rubber thud + upward boing rebound
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';

    const startHz = 92 + inf * 68 + speedNorm * 28;
    const dipHz = startHz * (0.68 - inf * 0.08);
    const reboundHz = startHz * (1.25 + inf * 0.48);

    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(45, dipHz), now + 0.045);
    osc.frequency.exponentialRampToValueAtTime(reboundHz, now + 0.18);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32 * speedNorm, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24 + inf * 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.34);

    // Subtle glossy slap transient
    if (this.noiseBuffer) {
      const slap = ctx.createBufferSource();
      slap.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(520 + inf * 420, now);
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.001, now);
      sGain.gain.linearRampToValueAtTime(0.11 * speedNorm, now + 0.008);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

      slap.connect(lp);
      lp.connect(sGain);
      sGain.connect(this.masterGain);
      slap.start(now);
      slap.stop(now + 0.07);
    }
  }

  /**
   * Pastel seashell drop ceramic clink.
   */
  public playClamDrop(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const freqs = [1180, 1790, 2640];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.09);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09 / (idx + 1), now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095 - idx * 0.015);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.11);
    });
  }

  /**
   * Cute crispy clam crunch + joyful double chirp.
   */
  public playHappyCrunch(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    // Two crisp tiny shell crunches
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.13;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400 + i * 450, t);
      bp.Q.setValueAtTime(2.0, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(t);
      src.stop(t + 0.095);
    }

    // Happy rising double chime chirp
    const notes = [660, 880];
    notes.forEach((hz, idx) => {
      const t = now + 0.24 + idx * 0.095;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz * 0.92, t);
      osc.frequency.exponentialRampToValueAtTime(hz * 1.15, t + 0.08);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playUiTick(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(840, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.025);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }
}
