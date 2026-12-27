/**
 * 100% Procedural WebAudio Horological Acoustic Synthesizer
 * Synthesizes the 3-micro-transient Swiss lever escapement acoustic signature
 * (Unlock -> Ruby Impulse -> Banking Drop/Lock) at 28,800 vph (8 beats/sec),
 * plus ratchet crown-winding clicks and pneumatic CAD vitrine transitions.
 */
export class HorologyAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private enabled = true;
  private unlocked = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(next ? 0.55 : 0.0, this.ctx.currentTime, 0.02);
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.55 : 0.0;

      // Subtle watch-case metallic chamber compressor
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 10;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.001;
      compressor.release.value = 0.05;

      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);

      this.noiseBuffer = this.createImpulseNoise(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().then(() => {
        this.unlocked = true;
      });
    } else {
      this.unlocked = true;
    }
  }

  private createImpulseNoise(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.04);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const env = Math.exp(-i / (ctx.sampleRate * 0.0045));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    return buffer;
  }

  /**
   * Fires a single Swiss-lever beat (1/8th second at 1x = 28,800 vph).
   * Alternates subtly between Entry Pallet ("tick") and Exit Pallet ("tock").
   */
  public triggerEscapementBeat(isTick: boolean, timeScale: number): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const slowMo = timeScale < 0.5;
    const pitchBias = isTick ? 1.0 : 1.068;

    // 1. Unlock (Dégagement): roller jewel meets pallet fork horn
    this.scheduleMicroClick(
      now,
      4300 * pitchBias,
      9.5,
      slowMo ? 0.055 : 0.038,
      0.0045
    );

    // 2. Impulse (Impulsion): escape tooth slides across ruby pallet face
    const impulseDelay = slowMo ? 0.022 : 0.0045;
    this.scheduleMetallicPing(
      now + impulseDelay,
      (isTick ? 6850 : 7380) * (slowMo ? 0.92 : 1.0),
      slowMo ? 0.042 : 0.026,
      slowMo ? 0.016 : 0.0085
    );

    // 3. Drop & Lock (Chute): next club-foot tooth locks on opposite pallet + banking pin
    const lockDelay = slowMo ? 0.054 : 0.0115;
    this.scheduleMicroClick(
      now + lockDelay,
      (isTick ? 2680 : 2920),
      6.5,
      slowMo ? 0.095 : 0.072,
      slowMo ? 0.011 : 0.0065
    );
    this.scheduleMetallicPing(
      now + lockDelay,
      (isTick ? 5240 : 5620),
      slowMo ? 0.035 : 0.024,
      slowMo ? 0.018 : 0.010
    );
  }

  /**
   * Fires a crisp steel ratchet click cascade when winding the 3 o'clock crown.
   */
  public triggerCrownWind(reserveRatio: number, clicks = 9): void {
    this.unlock();
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    for (let i = 0; i < clicks; i++) {
      const t = now + i * 0.026 + Math.random() * 0.002;
      const tensionPitch = 1 + reserveRatio * 0.22 + (i / clicks) * 0.08;
      this.scheduleMicroClick(t, 3400 * tensionPitch, 8.0, 0.085, 0.006);
      this.scheduleMetallicPing(t + 0.001, 6100 * tensionPitch, 0.032, 0.009);
    }
  }

  /**
   * Subtle watchmaker vitrine air-cushion sound when toggling Exploded CAD view.
   */
  public triggerExplodeTransition(expanding: boolean): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(expanding ? 190 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(expanding ? 340 : 170, now + 0.16);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.028, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);

    this.scheduleMicroClick(now + 0.01, expanding ? 4800 : 3900, 9.0, 0.045, 0.005);
  }

  private scheduleMicroClick(
    when: number,
    freq: number,
    q: number,
    peakGain: number,
    decaySec: number
  ): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, when);
    filter.Q.setValueAtTime(q, when);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(peakGain, when + 0.0006);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + decaySec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    src.start(when);
    src.stop(when + decaySec + 0.005);
  }

  private scheduleMetallicPing(
    when: number,
    freq: number,
    peakGain: number,
    decaySec: number
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.94, when + decaySec);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(peakGain, when + 0.0005);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + decaySec);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(when);
    osc.stop(when + decaySec + 0.004);
  }
}

export const horologyAudio = new HorologyAudioEngine();
