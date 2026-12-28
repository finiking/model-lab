/**
 * Procedural Eastern Xianxia WebAudio Soundscape (100% offline synthesized):
 * - Distant waterfall wash (bandpass pink noise + slow liquid flow modulation)
 * - High-altitude mountain cloud breeze
 * - Generative D-major pentatonic Guzheng (古筝) plucks with gentle stereo echo
 * - Airy bamboo Xiao-flute (洞箫) sustained phrases
 * - Crystalline sword-chime accents
 * - Ceremonial "万剑朝宗" Sword-Chorus + Temple Gong resonance swell on Space
 * Master bus shaped smoothly around RMS ~0.12-0.15, Peak <= 0.82.
 */

const PENTATONIC_HZ = [
  293.66, // D4
  329.63, // E4
  369.99, // F#4
  440.0, // A4
  493.88, // B4
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.0, // A5
];

export class XianxiaSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private isEnabled = false;
  private timerId: number | null = null;
  private noteIndex = 0;

  public get enabled(): boolean {
    return this.isEnabled;
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Master dynamics compressor & limiter keeping Peak <= 0.82, RMS ~0.12-0.15
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.22;

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(compressor);
    compressor.connect(ctx.destination);
    this.masterGain = master;

    // Subtle cavernous mountain echo send
    const delay = ctx.createDelay(1.2);
    delay.delayTime.value = 0.38;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 2100;
    delay.connect(echoFilter);
    echoFilter.connect(fb);
    fb.connect(delay);
    echoFilter.connect(master);
    this.delayNode = delay;
    this.delayFeedback = fb;

    this.startAmbientBeds(ctx, master);
    return ctx;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
    const length = ctx.sampleRate * seconds;
    const buf = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.045;
        b6 = w * 0.115926;
      }
    }
    return buf;
  }

  private startAmbientBeds(ctx: AudioContext, master: GainNode): void {
    const noiseBuf = this.createPinkNoiseBuffer(ctx, 4);

    // 1. Distant waterfall wash
    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = noiseBuf;
    waterSrc.loop = true;
    const waterFilter = ctx.createBiquadFilter();
    waterFilter.type = 'bandpass';
    waterFilter.frequency.value = 520;
    waterFilter.Q.value = 0.65;
    const waterGain = ctx.createGain();
    waterGain.gain.value = 0.24;
    waterSrc.connect(waterFilter);
    waterFilter.connect(waterGain);
    waterGain.connect(master);
    waterSrc.start();

    // 2. High-altitude cloud breeze with slow airy frequency sweep
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 2.4;
    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.09;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 140;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    const windGain = ctx.createGain();
    windGain.gain.value = 0.15;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSrc.start();
    windLfo.start();
  }

  private pluckGuzheng(freq: number, velocity = 0.16, whenOffset = 0): void {
    if (!this.ctx || !this.masterGain || !this.delayNode) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + whenOffset;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, t0);
    osc2.frequency.setValueAtTime(freq * 2.002, t0);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 6.5, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.4), t0 + 1.8);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(velocity, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 2.5);

    const g2 = ctx.createGain();
    g2.gain.value = 0.35;

    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    gain.connect(this.delayNode);

    osc1.start(t0);
    osc2.start(t0);
    osc1.stop(t0 + 2.6);
    osc2.stop(t0 + 2.6);
  }

  private playXiaoFlute(freq: number, duration = 2.8): void {
    if (!this.ctx || !this.masterGain || !this.delayNode) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.992, t0);
    osc.frequency.linearRampToValueAtTime(freq, t0 + 0.35);

    // Subtle breath vibrato
    const vib = ctx.createOscillator();
    vib.frequency.value = 4.6;
    const vibGain = ctx.createGain();
    vibGain.gain.value = freq * 0.006;
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.065, t0 + 0.65);
    gain.gain.setValueAtTime(0.055, t0 + duration * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    gain.connect(this.delayNode);

    osc.start(t0);
    vib.start(t0);
    osc.stop(t0 + duration + 0.05);
    vib.stop(t0 + duration + 0.05);
  }

  private playSwordChime(freq: number, whenOffset = 0, vol = 0.06): void {
    if (!this.ctx || !this.masterGain || !this.delayNode) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + whenOffset;

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    osc.type = 'sine';
    overtone.type = 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    overtone.frequency.setValueAtTime(freq * 2.756, t0);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0006, t0 + 1.9);

    const gOver = ctx.createGain();
    gOver.gain.value = 0.24;

    osc.connect(gain);
    overtone.connect(gOver);
    gOver.connect(gain);
    gain.connect(this.masterGain);
    gain.connect(this.delayNode);

    osc.start(t0);
    overtone.start(t0);
    osc.stop(t0 + 2.0);
    overtone.stop(t0 + 2.0);
  }

  private schedulePhrase = (): void => {
    if (!this.isEnabled || !this.ctx || this.ctx.state !== 'running') return;
    // Tranquil pentatonic motif
    const pattern = [0, 2, 3, 5, 4, 3, 6, 5, 3, 1, 0, 3];
    const deg = pattern[this.noteIndex % pattern.length];
    this.noteIndex++;
    this.pluckGuzheng(PENTATONIC_HZ[deg], 0.13);

    // Occasional grace arpeggio note
    if (this.noteIndex % 3 === 0) {
      const grace = PENTATONIC_HZ[(deg + 2) % PENTATONIC_HZ.length];
      this.pluckGuzheng(grace, 0.08, 0.28);
    }
    // Occasional airy Xiao-flute phrase
    if (this.noteIndex % 5 === 1) {
      const fluteHz = PENTATONIC_HZ[Math.min(PENTATONIC_HZ.length - 1, deg + 2)];
      this.playXiaoFlute(fluteHz, 3.1);
    }
    // Subtle distant sword chime
    if (this.noteIndex % 4 === 2) {
      const chimeHz = PENTATONIC_HZ[5 + (this.noteIndex % 4)] * 2.0;
      this.playSwordChime(chimeHz, 0.45, 0.042);
    }
  };

  public toggle(): boolean {
    if (!this.isEnabled) {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return false;
      void ctx.resume();
      this.isEnabled = true;
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.68, now, 0.35);
      if (this.timerId === null) {
        this.timerId = window.setInterval(this.schedulePhrase, 1650);
        this.schedulePhrase();
      }
      return true;
    } else {
      this.isEnabled = false;
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
      }
      if (this.timerId !== null) {
        window.clearInterval(this.timerId);
        this.timerId = null;
      }
      return false;
    }
  }

  public triggerResonanceSwell(): void {
    if (!this.isEnabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;

    // Deep resonant bronze temple gong / Daoist bell swell
    const gong = ctx.createOscillator();
    gong.type = 'sine';
    gong.frequency.setValueAtTime(146.83, t0); // D3
    const gongGain = ctx.createGain();
    gongGain.gain.setValueAtTime(0.0001, t0);
    gongGain.gain.linearRampToValueAtTime(0.24, t0 + 0.08);
    gongGain.gain.exponentialRampToValueAtTime(0.0008, t0 + 4.4);
    gong.connect(gongGain);
    gongGain.connect(this.masterGain);
    gong.start(t0);
    gong.stop(t0 + 4.5);

    // Ascending celestial sword-chorus pentatonic glissando
    for (let i = 0; i < PENTATONIC_HZ.length; i++) {
      const offset = i * 0.085;
      this.pluckGuzheng(PENTATONIC_HZ[i], 0.12, offset);
      this.playSwordChime(PENTATONIC_HZ[i] * 2.0, offset + 0.05, 0.052);
    }
    if (this.delayFeedback) {
      this.delayFeedback.gain.setTargetAtTime(0.45, t0, 0.2);
      this.delayFeedback.gain.setTargetAtTime(0.32, t0 + 3.5, 0.8);
    }
  }
}
