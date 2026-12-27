import { clamp } from '../utils/math';

class PolarIceAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private hullFilter: BiquadFilterNode | null = null;
  private hullGain: GainNode | null = null;
  private hullOsc1: OscillatorNode | null = null;
  private hullOsc2: OscillatorNode | null = null;
  private washGain: GainNode | null = null;
  private washFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private enabled = true;
  private initialized = false;
  private lastCrunchTime = 0;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isUnlocked(): boolean {
    return this.initialized && this.ctx?.state === 'running';
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (next) {
      this.unlock();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(next ? 0.55 : 0.0, this.ctx.currentTime, 0.08);
    }
  }

  public toggle(): boolean {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.initialized) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        const ctx = new AudioCtx();
        this.ctx = ctx;

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -14;
        compressor.ratio.value = 6;
        compressor.connect(ctx.destination);

        const master = ctx.createGain();
        master.gain.value = this.enabled ? 0.55 : 0.0;
        master.connect(compressor);
        this.masterGain = master;

        // Shared 2-second procedural pink-ish/white noise buffer
        const bufLen = ctx.sampleRate * 2;
        const nBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
        const data = nBuf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < bufLen; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.950 * b2 + white * 0.048;
          data[i] = clamp((b0 + b1 + b2 + white * 0.18) * 0.85, -1, 1);
        }
        this.noiseBuffer = nBuf;

        // 1. Deep Nuclear Turbine & Steel Hull Sub-Rumble
        const hFilter = ctx.createBiquadFilter();
        hFilter.type = 'lowpass';
        hFilter.frequency.value = 92;
        hFilter.Q.value = 2.4;

        const hGain = ctx.createGain();
        hGain.gain.value = 0.08;
        hFilter.connect(hGain);
        hGain.connect(master);

        const osc1 = ctx.createOscillator();
        osc1.type = 'sawtooth';
        osc1.frequency.value = 41;
        osc1.connect(hFilter);
        osc1.start();

        const osc2 = ctx.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.value = 61.5;
        osc2.connect(hFilter);
        osc2.start();

        this.hullFilter = hFilter;
        this.hullGain = hGain;
        this.hullOsc1 = osc1;
        this.hullOsc2 = osc2;

        // 2. Twin-Screw Propeller Wash & Brash Slush Loop
        const washSrc = ctx.createBufferSource();
        washSrc.buffer = nBuf;
        washSrc.loop = true;

        const wFilter = ctx.createBiquadFilter();
        wFilter.type = 'bandpass';
        wFilter.frequency.value = 260;
        wFilter.Q.value = 0.85;

        const wGain = ctx.createGain();
        wGain.gain.value = 0.04;

        washSrc.connect(wFilter);
        wFilter.connect(wGain);
        wGain.connect(master);
        washSrc.start();

        this.washFilter = wFilter;
        this.washGain = wGain;

        // 3. Subtle High-Latitude Polar Wind
        const windSrc = ctx.createBufferSource();
        windSrc.buffer = nBuf;
        windSrc.loop = true;

        const windFilter = ctx.createBiquadFilter();
        windFilter.type = 'bandpass';
        windFilter.frequency.value = 620;
        windFilter.Q.value = 3.5;

        const windGain = ctx.createGain();
        windGain.gain.value = 0.018;

        windSrc.connect(windFilter);
        windFilter.connect(windGain);
        windGain.connect(master);
        windSrc.start();
        this.windGain = windGain;

        this.initialized = true;
      } catch {
        // Ignore autoplay or headless sandbox audio restrictions gracefully
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public updateContinuous(speedMs: number, throttle: number, isSurge: boolean): void {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running' || !this.enabled) return;

    const now = this.ctx.currentTime;
    const absSpeed = clamp(Math.abs(speedMs) / 14, 0, 1.3);
    const power = clamp(Math.abs(throttle), 0.1, 1.25);
    const boost = isSurge ? 1.35 : 1.0;

    if (this.hullOsc1 && this.hullOsc2 && this.hullFilter && this.hullGain) {
      this.hullOsc1.frequency.setTargetAtTime(36 + power * 21 * boost, now, 0.12);
      this.hullOsc2.frequency.setTargetAtTime(54 + absSpeed * 28 * boost, now, 0.12);
      this.hullFilter.frequency.setTargetAtTime(75 + power * 68 * boost, now, 0.12);
      this.hullGain.gain.setTargetAtTime((0.065 + power * 0.11) * boost, now, 0.12);
    }

    if (this.washFilter && this.washGain) {
      this.washFilter.frequency.setTargetAtTime(190 + absSpeed * 320, now, 0.15);
      this.washGain.gain.setTargetAtTime(0.025 + absSpeed * 0.11 * boost, now, 0.15);
    }

    if (this.windGain) {
      this.windGain.gain.setTargetAtTime(0.015 + absSpeed * 0.024, now, 0.25);
    }
  }

  /**
   * Synthesizes a layered brittle ice-sheet crack + heavy submerged hull crunch.
   * `intensity` in [0.15 .. 2.0] (higher for multi-meter pressure ridge blocks).
   */
  public triggerIceCrunch(intensity: number, pan = 0): void {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running' || !this.enabled || !this.masterGain || !this.noiseBuffer) {
      return;
    }

    const now = this.ctx.currentTime;
    const minGap = intensity > 1.1 ? 0.045 : 0.075;
    if (now - this.lastCrunchTime < minGap) return;
    this.lastCrunchTime = now;

    const strength = clamp(intensity, 0.15, 1.85);

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    const dest: AudioNode = panner ?? this.masterGain;
    if (panner) {
      panner.pan.value = clamp(pan, -0.85, 0.85);
      panner.connect(this.masterGain);
    }

    // Layer A: Sub-bass hull plate impact thud
    const thudOsc = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thudOsc.type = 'sine';
    thudOsc.frequency.setValueAtTime(92 + Math.random() * 26, now);
    thudOsc.frequency.exponentialRampToValueAtTime(32, now + 0.22 + strength * 0.1);

    thudGain.gain.setValueAtTime(0.001, now);
    thudGain.gain.linearRampToValueAtTime(0.22 * strength, now + 0.012);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26 + strength * 0.12);

    thudOsc.connect(thudGain);
    thudGain.connect(dest);
    thudOsc.start(now);
    thudOsc.stop(now + 0.42);

    // Layer B: Mid-band ice-crushing grind burst
    const grindSrc = this.ctx.createBufferSource();
    grindSrc.buffer = this.noiseBuffer;
    grindSrc.playbackRate.value = 0.75 + Math.random() * 0.55;

    const grindFilter = this.ctx.createBiquadFilter();
    grindFilter.type = 'bandpass';
    grindFilter.frequency.setValueAtTime(480 + Math.random() * 380, now);
    grindFilter.frequency.exponentialRampToValueAtTime(210, now + 0.28);
    grindFilter.Q.value = 1.6;

    const grindGain = this.ctx.createGain();
    const dur = 0.18 + strength * 0.16;
    grindGain.gain.setValueAtTime(0.001, now);
    grindGain.gain.linearRampToValueAtTime(0.24 * strength, now + 0.018);
    grindGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    grindSrc.connect(grindFilter);
    grindFilter.connect(grindGain);
    grindGain.connect(dest);
    grindSrc.start(now, Math.random() * 1.2, dur + 0.05);

    // Layer C: Crisp high-frequency crystalline tensile snap/crack
    const snapCount = strength > 0.9 ? 2 : 1;
    for (let s = 0; s < snapCount; s++) {
      const offset = s * (0.025 + Math.random() * 0.035);
      const snapSrc = this.ctx.createBufferSource();
      snapSrc.buffer = this.noiseBuffer;
      snapSrc.playbackRate.value = 1.4 + Math.random() * 0.6;

      const snapFilter = this.ctx.createBiquadFilter();
      snapFilter.type = 'highpass';
      snapFilter.frequency.value = 2100 + Math.random() * 1600;

      const snapGain = this.ctx.createGain();
      snapGain.gain.setValueAtTime(0.001, now + offset);
      snapGain.gain.linearRampToValueAtTime(0.16 * strength, now + offset + 0.004);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.055);

      snapSrc.connect(snapFilter);
      snapFilter.connect(snapGain);
      snapGain.connect(dest);
      snapSrc.start(now + offset, Math.random() * 1.4, 0.07);
    }
  }
}

export const iceAudio = new PolarIceAudioEngine();
