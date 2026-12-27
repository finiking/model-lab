/**
 * 100% Procedural WebAudio Horology Acoustic Engine
 * Synthesizes authentic Swiss lever 4 Hz (28,800 vph = 8 beats/sec) escapement
 * 3-stage micro-impulses (unlock -> jewel impulse -> drop/lock) + tactile crown winding ratchet clicks.
 */
export class HorologyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.55;
      this.masterGain.connect(this.ctx.destination);

      // Pre-generate crisp micro-transient white noise buffer (40ms)
      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * 0.04);
      const buf = this.ctx.createBuffer(1, len, sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const decay = Math.exp(-i / (sampleRate * 0.0045));
        ch[i] = (Math.random() * 2 - 1) * decay;
      }
      this.noiseBuffer = buf;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setEnabled(next: boolean): boolean {
    this.enabled = next;
    if (next) {
      this.ensureContext();
    }
    return this.enabled;
  }

  public toggle(): boolean {
    return this.setEnabled(!this.enabled);
  }

  /**
   * Triggers one mechanical Swiss lever escapement impulse.
   * @param isTick Alternating entry/exit pallet stone timbre (tick vs tock)
   * @param slowMo True when running in 0.15x Macro Slow-Mo (slightly emphasized resonance)
   */
  public playEscapementBeat(isTick: boolean, slowMo: boolean): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const pitchBias = isTick ? 1.04 : 0.94;
    const gainScale = slowMo ? 1.15 : 0.9;

    // 1. Unlock micro-click (pallet stone unlocking escape tooth)
    const src1 = ctx.createBufferSource();
    src1.buffer = this.noiseBuffer;
    const bp1 = ctx.createBiquadFilter();
    bp1.type = 'bandpass';
    bp1.frequency.setValueAtTime(4800 * pitchBias, now);
    bp1.Q.setValueAtTime(5.5, now);
    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.exponentialRampToValueAtTime(0.28 * gainScale, now + 0.0005);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.0055);
    src1.connect(bp1).connect(g1).connect(this.masterGain);
    src1.start(now);
    src1.stop(now + 0.008);

    // 2. Ruby impulse-pin strike (metallic jewel ping ~3ms later)
    const t2 = now + (slowMo ? 0.0055 : 0.0028);
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(6450 * pitchBias, t2);
    osc2.frequency.exponentialRampToValueAtTime(4100 * pitchBias, t2 + 0.006);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t2);
    g2.gain.exponentialRampToValueAtTime(0.22 * gainScale, t2 + 0.0004);
    g2.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.0075);
    osc2.connect(g2).connect(this.masterGain);
    osc2.start(t2);
    osc2.stop(t2 + 0.009);

    // 3. Escape tooth drop & case cavity resonance (~7ms later)
    const t3 = now + (slowMo ? 0.012 : 0.0062);
    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(2650 * pitchBias, t3);
    osc3.frequency.exponentialRampToValueAtTime(1750 * pitchBias, t3 + 0.011);
    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.0001, t3);
    g3.gain.exponentialRampToValueAtTime(0.16 * gainScale, t3 + 0.0006);
    g3.gain.exponentialRampToValueAtTime(0.0001, t3 + 0.013);
    osc3.connect(g3).connect(this.masterGain);
    osc3.start(t3);
    osc3.stop(t3 + 0.015);
  }

  /**
   * Triggers a crisp tactile ratchet-click when winding the crown / mainspring.
   */
  public playWindingClick(index = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    if (!this.enabled && ctx.state !== 'running') return;

    const now = ctx.currentTime + index * 0.042;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(3200 + (index % 3) * 180, now);
    osc.frequency.exponentialRampToValueAtTime(1200, now + 0.014);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2900, now);
    bp.Q.setValueAtTime(3.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.24, now + 0.001);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

    osc.connect(bp).connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.02);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
