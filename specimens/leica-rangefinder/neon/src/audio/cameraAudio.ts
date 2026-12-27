import type { ShutterSpeed } from '../types';
import { SHUTTER_DURATION_MS } from '../types';

/**
 * Pure WebAudio procedural foley synthesizer for a vintage mechanical rangefinder camera.
 * Zero external audio assets — builds every click, ratchet tooth, silk shutter curtain sweep,
 * aperture blade snap, brass brake thud, and slow-speed clockwork escapement from scratch.
 */
export class CameraAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.buildNoiseBuffer(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private buildNoiseBuffer(ctx: AudioContext): void {
    const length = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  /**
   * Single brass ratchet tooth click during film advance lever travel.
   * Pitch gently rises as the shutter mainspring winds tighter.
   */
  public playWindRatchetTick(progress: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, progress));

    // Metallic pawl snap (high-Q bandpass burst)
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3200 + clamped * 1150, now);
    bp.Q.setValueAtTime(5.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.0018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, Math.random() * 0.25, 0.028);

    // Subtle brass gear wheel ping
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1650 + clamped * 420, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.016);

    const og = ctx.createGain();
    og.gain.setValueAtTime(0.06, now);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

    osc.connect(og);
    og.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.02);

    // Soft sprocket film transport friction tick
    const filmSrc = ctx.createBufferSource();
    filmSrc.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(1100, now);
    lp.Q.setValueAtTime(1.4, now);
    const fg = ctx.createGain();
    fg.gain.setValueAtTime(0.045, now);
    fg.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    filmSrc.connect(lp);
    lp.connect(fg);
    fg.connect(ctx.destination);
    filmSrc.start(now, Math.random() * 0.2, 0.035);
  }

  /**
   * Spring-loaded return of the film advance lever back to rest position.
   */
  public playLeverReturn(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;

    // Gentle brass return-spring whir
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1850, now);
    bp.frequency.exponentialRampToValueAtTime(920, now + 0.095);
    bp.Q.setValueAtTime(2.6, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    src.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    src.start(now, 0.05, 0.12);

    // Cushioned lever stop thud at rest
    const stopOsc = ctx.createOscillator();
    stopOsc.type = 'sine';
    stopOsc.frequency.setValueAtTime(340, now + 0.088);
    stopOsc.frequency.exponentialRampToValueAtTime(125, now + 0.13);

    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, now + 0.085);
    sg.gain.linearRampToValueAtTime(0.11, now + 0.091);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.138);

    stopOsc.connect(sg);
    sg.connect(ctx.destination);
    stopOsc.start(now + 0.085);
    stopOsc.stop(now + 0.145);
  }

  /**
   * Authentic Leica-style horizontal rubberized cloth focal-plane shutter release:
   * 1) Release detent snap
   * 2) Aperture iris contraction rustle
   * 3) First cloth curtain zip
   * 4) Optional slow-speed escapement clockwork buzz
   * 5) Second cloth curtain closing + damped brass brake "thock"
   */
  public playShutterRelease(speed: ShutterSpeed): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const exposureSec = Math.max(0.022, SHUTTER_DURATION_MS[speed] / 1000);

    // 1. Release plunger crisp metallic trip click
    this.scheduleClick(ctx, now, 4300, 5.5, 0.24, 0.018);

    // 2. Iris diaphragm blades rapid stop-down rustle
    const irisSrc = ctx.createBufferSource();
    irisSrc.buffer = this.noiseBuffer;
    const irisFilter = ctx.createBiquadFilter();
    irisFilter.type = 'bandpass';
    irisFilter.frequency.setValueAtTime(2800, now + 0.005);
    irisFilter.frequency.exponentialRampToValueAtTime(1750, now + 0.032);
    irisFilter.Q.setValueAtTime(3.2, now + 0.005);
    const irisGain = ctx.createGain();
    irisGain.gain.setValueAtTime(0.0001, now + 0.004);
    irisGain.gain.linearRampToValueAtTime(0.16, now + 0.009);
    irisGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
    irisSrc.connect(irisFilter);
    irisFilter.connect(irisGain);
    irisGain.connect(ctx.destination);
    irisSrc.start(now + 0.004, 0.1, 0.038);

    // 3. First cloth shutter curtain travel ("snick-zip")
    const c1Time = now + 0.012;
    this.scheduleCurtainSweep(ctx, c1Time, 880, 2150, 0.22, 0.028);

    // 4. Slow-speed clockwork escapement governor buzz for 1/15 and 1/4
    if (speed === '1/15' || speed === '1/4') {
      const tickInterval = 0.019;
      const startEsc = c1Time + 0.02;
      const endEsc = c1Time + exposureSec - 0.01;
      for (let t = startEsc; t < endEsc; t += tickInterval) {
        this.scheduleClick(ctx, t, 3600 + ((t * 1000) % 400), 6.0, 0.055, 0.009);
      }
    }

    // 5. Second cloth curtain travel + damped brass drum brake thud ("ka-chak!")
    const c2Time = c1Time + exposureSec;
    this.scheduleCurtainSweep(ctx, c2Time, 1550, 720, 0.26, 0.032);
    this.scheduleClick(ctx, c2Time + 0.008, 2950, 4.0, 0.22, 0.022);

    // Deep resonant camera body thock
    const bodyOsc = ctx.createOscillator();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(215, c2Time + 0.006);
    bodyOsc.frequency.exponentialRampToValueAtTime(78, c2Time + 0.068);
    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, c2Time + 0.005);
    bodyGain.gain.linearRampToValueAtTime(0.28, c2Time + 0.011);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, c2Time + 0.075);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(c2Time + 0.005);
    bodyOsc.stop(c2Time + 0.082);

    // Subtle metallic harmonic ring of brass drum stop
    const ringOsc = ctx.createOscillator();
    ringOsc.type = 'triangle';
    ringOsc.frequency.setValueAtTime(1180, c2Time + 0.01);
    ringOsc.frequency.exponentialRampToValueAtTime(640, c2Time + 0.048);
    const ringGain = ctx.createGain();
    ringGain.gain.setValueAtTime(0.06, c2Time + 0.01);
    ringGain.gain.exponentialRampToValueAtTime(0.0001, c2Time + 0.052);
    ringOsc.connect(ringGain);
    ringGain.connect(ctx.destination);
    ringOsc.start(c2Time + 0.01);
    ringOsc.stop(c2Time + 0.058);
  }

  /**
   * Muted interlock stop when pressing the shutter while uncocked.
   */
  public playLockedClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.025);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
    this.scheduleClick(ctx, now, 1900, 3.0, 0.08, 0.014);
  }

  /**
   * Crisp aperture ring / shutter speed dial ball-bearing click detent.
   */
  public playDialDetent(pitchScale = 1.0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    this.scheduleClick(ctx, ctx.currentTime, 3100 * pitchScale, 7.0, 0.12, 0.012);
  }

  private scheduleClick(
    ctx: AudioContext,
    time: number,
    freq: number,
    q: number,
    amplitude: number,
    duration: number
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq, time);
    bp.Q.setValueAtTime(q, time);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(amplitude, time + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    src.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    src.start(time, Math.random() * 0.25, duration + 0.008);
  }

  private scheduleCurtainSweep(
    ctx: AudioContext,
    time: number,
    startFreq: number,
    endFreq: number,
    amplitude: number,
    duration: number
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(startFreq, time);
    bp.frequency.exponentialRampToValueAtTime(endFreq, time + duration);
    bp.Q.setValueAtTime(1.8, time);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(amplitude, time + duration * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    src.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    src.start(time, Math.random() * 0.2, duration + 0.01);
  }
}
