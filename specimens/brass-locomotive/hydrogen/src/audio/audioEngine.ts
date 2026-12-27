// Procedural WebAudio Synthesizer for Steam Chuffs, Wheel Clack, 5-Chime Brass Whistle & CAD Detent

class LocomotiveAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private steamHissGain: GainNode | null = null;
  private muted = false;
  private unlocked = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.65, this.ctx.currentTime, 0.04);
    }
  }

  public unlock(): void {
    if (this.unlocked && this.ctx?.state === 'running') return;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.65;
        this.masterGain.connect(this.ctx.destination);

        // Precompute 2s filtered white/pink noise buffer
        const len = this.ctx.sampleRate * 2;
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.950 * b2 + white * 0.048;
          data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
        }

        // Continuous subtle boiler simmer hiss
        const hissSrc = this.ctx.createBufferSource();
        hissSrc.buffer = this.noiseBuffer;
        hissSrc.loop = true;
        const hissBp = this.ctx.createBiquadFilter();
        hissBp.type = 'bandpass';
        hissBp.frequency.value = 3400;
        hissBp.Q.value = 0.8;
        this.steamHissGain = this.ctx.createGain();
        this.steamHissGain.gain.value = 0.022;
        hissSrc.connect(hissBp);
        hissBp.connect(this.steamHissGain);
        this.steamHissGain.connect(this.masterGain);
        hissSrc.start();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.unlocked = true;
    } catch {
      // Headless or strict autoplay blocks are non-fatal
    }
  }

  public triggerChuff(intensity = 1.0, speedScale = 1.0): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || !this.masterGain || this.ctx.state !== 'running') {
      return;
    }
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    const startFreq = 860 + Math.random() * 140;
    bp.frequency.setValueAtTime(startFreq, now);
    bp.frequency.exponentialRampToValueAtTime(210, now + 0.14 / Math.max(0.25, speedScale));
    bp.Q.value = 1.1;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2100, now);

    const env = this.ctx.createGain();
    const peak = Math.min(0.45, 0.28 * intensity);
    const dur = Math.min(0.42, 0.16 / Math.max(0.35, speedScale));
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(peak, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(bp);
    bp.connect(lp);
    lp.connect(env);
    env.connect(this.masterGain);

    src.start(now, Math.random() * 0.8, dur + 0.05);
  }

  public triggerWhistle(durationSec = 1.15): void {
    this.unlock();
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') {
      return;
    }
    const now = this.ctx.currentTime;
    // Authentic 5-Chime Pacific Express Whistle Chord (D#4, F#4, A#4, C#5, F5)
    const freqs = [311.13, 369.99, 466.16, 554.37, 698.46];
    const chordGain = this.ctx.createGain();
    chordGain.gain.setValueAtTime(0.0001, now);
    chordGain.gain.linearRampToValueAtTime(0.16, now + 0.08);
    chordGain.gain.setValueAtTime(0.15, now + Math.max(0.12, durationSec - 0.18));
    chordGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    const formant = this.ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.value = 920;
    formant.Q.value = 0.65;

    chordGain.connect(formant);
    formant.connect(this.masterGain);

    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f * 0.96, now);
      osc.frequency.exponentialRampToValueAtTime(f, now + 0.09);
      const oscGain = this.ctx.createGain();
      oscGain.gain.value = 0.22 - idx * 0.025;
      osc.connect(oscGain);
      oscGain.connect(chordGain);
      osc.start(now);
      osc.stop(now + durationSec + 0.05);
    });

    // Breath steam layer on whistle
    if (this.noiseBuffer) {
      const air = this.ctx.createBufferSource();
      air.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 2400;
      hp.Q.value = 1.6;
      const airGain = this.ctx.createGain();
      airGain.gain.setValueAtTime(0.001, now);
      airGain.gain.linearRampToValueAtTime(0.075, now + 0.06);
      airGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
      air.connect(hp);
      hp.connect(airGain);
      airGain.connect(this.masterGain);
      air.start(now, 0, durationSec + 0.05);
    }
  }

  public triggerMagneticSnap(enteringExplode: boolean): void {
    this.unlock();
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') {
      return;
    }
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(enteringExplode ? 320 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(enteringExplode ? 640 : 180, now + 0.11);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }
}

export const audioEngine = new LocomotiveAudioEngine();
