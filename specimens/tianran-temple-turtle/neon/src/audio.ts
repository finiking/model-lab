/**
 * Procedural WebAudio Zen Sanctuary & Interactive Turtle Fishing Foley
 * Strictly offline, calibrated for serene RMS (~0.11–0.15) and clean peak (<= 0.82).
 */
export class ZenAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private ambientGain: GainNode | null = null;
  private playing = false;
  private bellTimer = 0;
  private muyuTimer = 0;
  private guqinTimer = 0;
  private guqinStep = 0;
  private noiseBuffer: AudioBuffer | null = null;

  public isPlaying(): boolean {
    return this.playing;
  }

  public toggle(): boolean {
    if (this.playing) {
      this.stop();
    } else {
      this.start();
    }
    return this.playing;
  }

  public start(): void {
    if (this.playing) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.16;

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 3.0);
      this.setupSpringTrickle();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    this.master!.gain.cancelScheduledValues(now);
    this.master!.gain.setTargetAtTime(0.68, now, 0.35);

    this.playing = true;
    this.bellTimer = 2.4;
    this.muyuTimer = 1.1;
    this.guqinTimer = 3.8;
  }

  public stop(): void {
    if (!this.playing || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(0.0001, now, 0.22);
    this.playing = false;
  }

  public update(dt: number): void {
    if (!this.playing || !this.ctx) return;

    this.bellTimer -= dt;
    if (this.bellTimer <= 0) {
      this.playTempleBell(0.11);
      this.bellTimer = 14.5 + Math.random() * 8.0;
    }

    this.muyuTimer -= dt;
    if (this.muyuTimer <= 0) {
      this.playWoodenFish(0.08);
      this.muyuTimer = 2.2 + Math.random() * 1.6;
    }

    this.guqinTimer -= dt;
    if (this.guqinTimer <= 0) {
      const pentatonic = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
      const note = pentatonic[this.guqinStep % pentatonic.length];
      this.guqinStep = (this.guqinStep + 2 + Math.floor(Math.random() * 2)) % pentatonic.length;
      this.playGuqinPluck(note, 0.085);
      this.guqinTimer = 2.8 + Math.random() * 3.4;
    }
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.6 + white * 0.28;
    }
    return buf;
  }

  private setupSpringTrickle(): void {
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.22;
    this.ambientGain.connect(this.master);

    // Continuous bamboo spring flow layer
    const src1 = this.ctx.createBufferSource();
    src1.buffer = this.noiseBuffer;
    src1.loop = true;

    const bp1 = this.ctx.createBiquadFilter();
    bp1.type = 'bandpass';
    bp1.frequency.value = 1180;
    bp1.Q.value = 1.6;

    const g1 = this.ctx.createGain();
    g1.gain.value = 0.26;

    // Gentle bubble shimmer modulation
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.42;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain);
    lfoGain.connect(bp1.frequency);

    src1.connect(bp1);
    bp1.connect(g1);
    g1.connect(this.ambientGain);
    src1.start();
    lfo.start();

    // Soft mountain breeze layer
    const src2 = this.ctx.createBufferSource();
    src2.buffer = this.noiseBuffer;
    src2.loop = true;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;
    const g2 = this.ctx.createGain();
    g2.gain.value = 0.14;
    src2.connect(lp);
    lp.connect(g2);
    g2.connect(this.ambientGain);
    src2.start();
  }

  private playTempleBell(volume: number): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const partials = [
      { freq: 146.8, amp: 1.0, decay: 6.2 },
      { freq: 294.2, amp: 0.45, decay: 4.1 },
      { freq: 441.5, amp: 0.22, decay: 2.8 },
      { freq: 589.1, amp: 0.12, decay: 1.9 },
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume * p.amp, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + p.decay + 0.05);
    }
  }

  private playWoodenFish(volume: number): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(510, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.09);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  private playGuqinPluck(freq: number, volume: number): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.996, now + 1.8);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 1.6);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 2.2);
  }

  /** Bamboo whip cast whoosh */
  public playCastWhoosh(): void {
    if (!this.playing || !this.ctx || !this.master || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.4;
    bp.frequency.setValueAtTime(360, now);
    bp.frequency.exponentialRampToValueAtTime(1650, now + 0.16);
    bp.frequency.exponentialRampToValueAtTime(480, now + 0.34);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + 0.38);
  }

  /** Crisp bobber / turtle splash plop */
  public playWaterPlop(heavy = false): void {
    if (!this.playing || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 240 : 420, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 120 : 210, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 540 : 780, now + 0.16);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(heavy ? 0.24 : 0.18, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.24);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = heavy ? 1100 : 1800;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(heavy ? 0.22 : 0.13, now + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.34 : 0.2));
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.master);
      src.start(now);
      src.stop(now + 0.36);
    }
  }

  /** Reeling clicks + bubbly bite burst */
  public playBiteAndReel(): void {
    if (!this.playing || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    this.playWaterPlop(true);
    for (let i = 0; i < 6; i++) {
      const t = now + 0.08 + i * 0.075;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(980 + i * 45, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.07, t + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.05);
    }
  }

  /** Celebratory Zen pentatonic chime when hoisting turtle into spotlight */
  public playHoistChime(): void {
    if (!this.playing || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.075;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      osc.connect(gain);
      gain.connect(this.master!);
      osc.start(t);
      osc.stop(t + 1.15);
    });
  }
}
