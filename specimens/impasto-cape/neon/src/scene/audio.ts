export class CoastalAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private surfFilter: BiquadFilterNode | null = null;
  private enabled = false;

  isEnabled(): boolean {
    return this.enabled;
  }

  toggle(): boolean {
    if (!this.enabled) {
      this.initIfNeeded();
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setTargetAtTime(0.32, this.ctx.currentTime, 0.25);
      }
      this.enabled = true;
    } else {
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.2);
      }
      this.enabled = false;
    }
    return this.enabled;
  }

  private initIfNeeded(): void {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);
    this.masterGain = master;

    // Generate 4 seconds of soft pink noise buffer for surf & coastal wind
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
    }

    // Coastal surf swell layer
    const surfSrc = ctx.createBufferSource();
    surfSrc.buffer = buffer;
    surfSrc.loop = true;
    const surfFilter = ctx.createBiquadFilter();
    surfFilter.type = 'lowpass';
    surfFilter.frequency.value = 340;
    const surfGain = ctx.createGain();
    surfGain.gain.value = 0.65;
    surfSrc.connect(surfFilter).connect(surfGain).connect(master);
    surfSrc.start();
    this.surfFilter = surfFilter;

    // Wheat & cypress meadow wind layer
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = buffer;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 540;
    windFilter.Q.value = 1.6;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.25;
    windSrc.connect(windFilter).connect(windGain).connect(master);
    windSrc.start();
    this.windFilter = windFilter;
    this.windGain = windGain;
  }

  update(time: number, windStrength: number): void {
    if (!this.enabled || !this.ctx || !this.surfFilter || !this.windFilter || !this.windGain) return;
    const swell = 260 + (Math.sin(time * 0.42) * 0.5 + 0.5) * 260;
    this.surfFilter.frequency.setTargetAtTime(swell, this.ctx.currentTime, 0.12);
    this.windFilter.frequency.setTargetAtTime(420 + windStrength * 240 + Math.sin(time * 0.7) * 90, this.ctx.currentTime, 0.15);
    this.windGain.gain.setTargetAtTime(0.16 + windStrength * 0.14, this.ctx.currentTime, 0.15);
  }

  playFootstep(sprint: boolean): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(sprint ? 148 : 118, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.065);
    gain.gain.setValueAtTime(sprint ? 0.18 : 0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  playPaletteChime(paletteIdx: number): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const chords = [
      [293.66, 440.0, 554.37], // Nocturne Dmaj9-ish shimmer
      [329.63, 493.88, 659.25], // Monet Sunrise open E
      [261.63, 311.13, 392.0], // Crimson Tempest C minor
      [349.23, 523.25, 698.46], // Alpine Snow crystalline F
    ];
    const notes = chords[paletteIdx % chords.length];
    const now = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.055);
      gain.gain.linearRampToValueAtTime(0.11, now + idx * 0.055 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.055 + 1.15);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 1.2);
    });
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
