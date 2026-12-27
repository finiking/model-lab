/**
 * Pure WebAudio procedural sound synthesis for a vintage mechanical rangefinder camera.
 * Zero external audio assets; synthesizes brass ratchet pawls, celluloid film transport,
 * iris blade contraction, rubberized-silk cloth shutter curtains, clockwork escapement
 * buzz, Leica helical spring micro-ring, and optical flash discharge.
 */
class CameraSoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.5);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /**
   * Brass ratchet pawl tooth click + subtle 35mm sprocket perforation whisper during winding.
   */
  public playRatchetTick(velocity = 1, progress = 0.5): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const gainScale = Math.min(1.2, Math.max(0.25, velocity)) * 0.22;

    // 1. Crisp metallic pawl transient (bandpass noise impulse)
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3400 + progress * 900, now);
    bp.Q.setValueAtTime(5.5, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(gainScale, now + 0.0012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.016);

    src.connect(bp);
    bp.connect(env);
    env.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.02);

    // 2. Brass gear tooth modal ping
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const baseFreq = 2150 + progress * 520 + (Math.random() - 0.5) * 90;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.68, now + 0.018);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(gainScale * 0.48, now);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.019);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.022);
  }

  /**
   * Solid brass sear latch engagement when the wind stroke reaches 100% cocked.
   */
  public playCockedLatch(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const freqs = [1420, 2980, 4450];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.008);
      osc.frequency.exponentialRampToValueAtTime(f * 0.82, now + idx * 0.008 + 0.045);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14 / (idx + 1), now + idx * 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.008 + 0.05);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.008);
      osc.stop(now + idx * 0.008 + 0.055);
    });
  }

  /**
   * Spring-loaded wind lever return zip (fine reverse clutch clicks).
   */
  public playLeverReturnZip(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const t = now + i * 0.019;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(4200 - i * 210, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.045, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.014);
    }
  }

  /**
   * Muted mechanical interlock stop when pressing the shutter button while uncocked.
   */
  public playUncockedStop(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.032);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  /**
   * Crisp ball-detent click for aperture ring or shutter speed dial changes.
   */
  public playDetentClick(pitch = 2600): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(pitch, now);
    hp.Q.setValueAtTime(6, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);

    src.connect(hp);
    hp.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.018);
  }

  /**
   * Authentic Leica M-series horizontal cloth focal-plane shutter release:
   * 1) Release sear & 10-blade iris rapid contraction snick
   * 2) First rubberized-silk curtain whip + damped brass drum brake
   * 3) Clockwork slow-speed escapement pallet buzz (for speeds >= 1/60s)
   * 4) Second curtain close + classic Leica ~3.85 kHz spring micro-ring + viewfinder flash pop
   */
  public playShutterRelease(actualExposureSec: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Stage 1: Plunger sear release + iris diaphragm blade stop-down snick (t = 0)
    this.triggerCurtainEvent(ctx, now, 2850, 560, 0.28, 0.022);

    // Subtle silk curtain travel swoosh
    const swoosh = ctx.createBufferSource();
    swoosh.buffer = this.noiseBuffer;
    const swooshFilter = ctx.createBiquadFilter();
    swooshFilter.type = 'bandpass';
    swooshFilter.frequency.setValueAtTime(1250, now + 0.004);
    swooshFilter.frequency.exponentialRampToValueAtTime(2900, now + 0.022);
    swooshFilter.Q.setValueAtTime(2.2, now);
    const swooshGain = ctx.createGain();
    swooshGain.gain.setValueAtTime(0.16, now + 0.003);
    swooshGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    swoosh.connect(swooshFilter);
    swooshFilter.connect(swooshGain);
    swooshGain.connect(ctx.destination);
    swoosh.start(now + 0.003);
    swoosh.stop(now + 0.032);

    // Viewfinder flash discharge subtle crisp pop (t = +12ms)
    const flashOsc = ctx.createOscillator();
    flashOsc.type = 'sine';
    flashOsc.frequency.setValueAtTime(5600, now + 0.012);
    flashOsc.frequency.exponentialRampToValueAtTime(1900, now + 0.035);
    const flashGain = ctx.createGain();
    flashGain.gain.setValueAtTime(0.065, now + 0.012);
    flashGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
    flashOsc.connect(flashGain);
    flashGain.connect(ctx.destination);
    flashOsc.start(now + 0.012);
    flashOsc.stop(now + 0.042);

    // Acoustic gap between 1st and 2nd curtain
    const curtainGap = Math.max(0.026, Math.min(0.55, actualExposureSec));

    // Stage 3: Escapement governor pallet buzz during open shutter for slower speeds
    if (actualExposureSec >= 1 / 60) {
      const tickInterval = 0.0175;
      const tickCount = Math.floor((curtainGap - 0.015) / tickInterval);
      for (let i = 0; i < tickCount; i++) {
        const tTick = now + 0.018 + i * tickInterval;
        const pallet = ctx.createOscillator();
        pallet.type = 'triangle';
        pallet.frequency.setValueAtTime(i % 2 === 0 ? 3350 : 3680, tTick);
        const pg = ctx.createGain();
        pg.gain.setValueAtTime(0.052, tTick);
        pg.gain.exponentialRampToValueAtTime(0.0001, tTick + 0.009);
        pallet.connect(pg);
        pg.connect(ctx.destination);
        pallet.start(tTick);
        pallet.stop(tTick + 0.011);
      }
    }

    // Stage 4: Second cloth curtain brake thud + iris reopen + Leica M3 spring resonance
    const t2 = now + curtainGap;
    this.triggerCurtainEvent(ctx, t2, 2250, 410, 0.32, 0.028);

    // Signature damped Leica helical spring shimmer (~3820 Hz)
    const springRing = ctx.createOscillator();
    springRing.type = 'sine';
    springRing.frequency.setValueAtTime(3840, t2 + 0.004);
    springRing.frequency.exponentialRampToValueAtTime(3760, t2 + 0.11);
    const ringGain = ctx.createGain();
    ringGain.gain.setValueAtTime(0.042, t2 + 0.004);
    ringGain.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.115);
    springRing.connect(ringGain);
    ringGain.connect(ctx.destination);
    springRing.start(t2 + 0.004);
    springRing.stop(t2 + 0.12);
  }

  private triggerCurtainEvent(
    ctx: AudioContext,
    startTime: number,
    clickFreq: number,
    bodyFreq: number,
    amplitude: number,
    decay: number
  ): void {
    if (!this.noiseBuffer) return;

    // Crisp mechanical transient
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(clickFreq, startTime);
    bp.Q.setValueAtTime(3.2, startTime);

    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, startTime);
    ng.gain.exponentialRampToValueAtTime(amplitude, startTime + 0.0015);
    ng.gain.exponentialRampToValueAtTime(0.0001, startTime + decay);

    noise.connect(bp);
    bp.connect(ng);
    ng.connect(ctx.destination);
    noise.start(startTime);
    noise.stop(startTime + decay + 0.006);

    // Die-cast magnesium/brass body damped thump
    const bodyOsc = ctx.createOscillator();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(bodyFreq, startTime);
    bodyOsc.frequency.exponentialRampToValueAtTime(bodyFreq * 0.36, startTime + decay * 1.45);

    const bg = ctx.createGain();
    bg.gain.setValueAtTime(amplitude * 0.85, startTime);
    bg.gain.exponentialRampToValueAtTime(0.0001, startTime + decay * 1.55);

    bodyOsc.connect(bg);
    bg.connect(ctx.destination);
    bodyOsc.start(startTime);
    bodyOsc.stop(startTime + decay * 1.65);
  }
}

export const soundEngine = new CameraSoundEngine();
