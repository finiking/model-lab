/**
 * 100% Procedural WebAudio Maritime Sound Engine (ZERO external audio files):
 * - Deep nuclear reactor turbine hum & steel hull ice-rumble
 * - Crisp layered ice-cracking crunch, glass-like fracture snaps & pressure-ridge sub-thuds
 * - Subtle howling Arctic polar wind
 */
export class ArcticAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rumbleGain: GainNode | null = null;
  private rumbleFilter: BiquadFilterNode | null = null;
  private reactorOscA: OscillatorNode | null = null;
  private reactorOscB: OscillatorNode | null = null;
  private windGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private enabled = false;
  private lastCrackTime = 0;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public initAndEnable(): boolean {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Build 3-second procedural white/pink noise buffer
      const sampleRate = ctx.sampleRate;
      const len = sampleRate * 3;
      const buf = ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;

      const master = ctx.createGain();
      master.gain.value = 0.34;
      master.connect(ctx.destination);
      this.masterGain = master;

      // 1. Continuous Low Hull Rumble (filtered noise)
      const rumbleSrc = ctx.createBufferSource();
      rumbleSrc.buffer = buf;
      rumbleSrc.loop = true;

      const rFilter = ctx.createBiquadFilter();
      rFilter.type = 'lowpass';
      rFilter.frequency.value = 88;
      rFilter.Q.value = 1.4;
      this.rumbleFilter = rFilter;

      const rGain = ctx.createGain();
      rGain.gain.value = 0.25;
      this.rumbleGain = rGain;

      rumbleSrc.connect(rFilter);
      rFilter.connect(rGain);
      rGain.connect(master);
      rumbleSrc.start();

      // 2. Nuclear Reactor Deep Turbine Drone
      const oscA = ctx.createOscillator();
      oscA.type = 'sawtooth';
      oscA.frequency.value = 42;
      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.value = 63.5;

      const oscFilter = ctx.createBiquadFilter();
      oscFilter.type = 'lowpass';
      oscFilter.frequency.value = 115;

      const oscGain = ctx.createGain();
      oscGain.gain.value = 0.11;

      oscA.connect(oscFilter);
      oscB.connect(oscFilter);
      oscFilter.connect(oscGain);
      oscGain.connect(rGain);
      oscA.start();
      oscB.start();
      this.reactorOscA = oscA;
      this.reactorOscB = oscB;

      // 3. Arctic Polar Wind
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = buf;
      windSrc.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 420;
      windFilter.Q.value = 2.6;

      const wGain = ctx.createGain();
      wGain.gain.value = 0.06;
      this.windGain = wGain;

      windSrc.connect(windFilter);
      windFilter.connect(wGain);
      wGain.connect(master);
      windSrc.start();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.enabled = true;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0.36, this.ctx.currentTime, 0.12);
    }
    return true;
  }

  public toggle(): boolean {
    if (!this.ctx) {
      return this.initAndEnable();
    }
    this.enabled = !this.enabled;
    if (this.enabled && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.36 : 0.0, this.ctx.currentTime, 0.1);
    }
    return this.enabled;
  }

  public update(speedRatio: number, rammingFactor: number, nightFactor: number): void {
    if (!this.enabled || !this.ctx || !this.rumbleGain || !this.rumbleFilter) return;

    const t = this.ctx.currentTime;
    const drive = Math.min(1.3, Math.abs(speedRatio) + rammingFactor * 0.45);
    this.rumbleGain.gain.setTargetAtTime(0.14 + drive * 0.24, t, 0.15);
    this.rumbleFilter.frequency.setTargetAtTime(72 + drive * 68, t, 0.15);

    if (this.reactorOscA && this.reactorOscB) {
      this.reactorOscA.frequency.setTargetAtTime(38 + drive * 16, t, 0.18);
      this.reactorOscB.frequency.setTargetAtTime(57 + drive * 25, t, 0.18);
    }
    if (this.windGain) {
      this.windGain.gain.setTargetAtTime(0.05 + nightFactor * 0.04 + rammingFactor * 0.03, t, 0.25);
    }
  }

  /**
   * Synthesizes a crisp crystalline ice-crack transient + grinding crunch + deep hull impact thud.
   */
  public triggerIceCrack(intensity: number, isRidge: boolean): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return;

    const now = this.ctx.currentTime;
    if (now - this.lastCrackTime < (isRidge ? 0.065 : 0.11)) return;
    this.lastCrackTime = now;

    const amp = Math.min(1.0, intensity * (isRidge ? 0.95 : 0.55));

    // Layer 1: Sharp crisp crystalline crack snap (high-passed short burst)
    const snapSrc = this.ctx.createBufferSource();
    snapSrc.buffer = this.noiseBuffer;
    const snapFilter = this.ctx.createBiquadFilter();
    snapFilter.type = 'bandpass';
    snapFilter.frequency.value = 1850 + Math.random() * 1400;
    snapFilter.Q.value = 1.6;

    const snapGain = this.ctx.createGain();
    snapGain.gain.setValueAtTime(0.001, now);
    snapGain.gain.linearRampToValueAtTime(amp * 0.42, now + 0.008);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09 + Math.random() * 0.07);

    snapSrc.connect(snapFilter);
    snapFilter.connect(snapGain);
    snapGain.connect(this.masterGain);
    snapSrc.start(now, Math.random() * 2.0, 0.22);

    // Layer 2: Gritty ice-slab grinding crunch (mid-band burst)
    const crunchSrc = this.ctx.createBufferSource();
    crunchSrc.buffer = this.noiseBuffer;
    const crunchFilter = this.ctx.createBiquadFilter();
    crunchFilter.type = 'bandpass';
    crunchFilter.frequency.setValueAtTime(420 + Math.random() * 260, now);
    crunchFilter.frequency.exponentialRampToValueAtTime(160, now + 0.32);
    crunchFilter.Q.value = 1.2;

    const crunchGain = this.ctx.createGain();
    crunchGain.gain.setValueAtTime(0.001, now);
    crunchGain.gain.linearRampToValueAtTime(amp * 0.45, now + 0.025);
    crunchGain.gain.exponentialRampToValueAtTime(0.001, now + (isRidge ? 0.48 : 0.28));

    crunchSrc.connect(crunchFilter);
    crunchFilter.connect(crunchGain);
    crunchGain.connect(this.masterGain);
    crunchSrc.start(now, Math.random() * 1.8, 0.52);

    // Layer 3: Heavy steel-bow sub-bass thump on Pressure Ridge hits
    if (isRidge || intensity > 0.72) {
      const thudOsc = this.ctx.createOscillator();
      thudOsc.type = 'sine';
      thudOsc.frequency.setValueAtTime(isRidge ? 95 : 76, now);
      thudOsc.frequency.exponentialRampToValueAtTime(28, now + 0.28);

      const thudGain = this.ctx.createGain();
      thudGain.gain.setValueAtTime(amp * 0.58, now);
      thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

      thudOsc.connect(thudGain);
      thudGain.connect(this.masterGain);
      thudOsc.start(now);
      thudOsc.stop(now + 0.36);
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
