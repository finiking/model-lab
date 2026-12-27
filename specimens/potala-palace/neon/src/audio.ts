/**
 * Serene Qinghai-Tibet Plateau Soundscape (`雪域原声`)
 * Pure procedural WebAudio: gentle thin high-altitude breeze, deep warm Tibetan
 * singing-bowl harmonics (`颂钵泛音`), distant low temple horn resonance, and
 * calm pentatonic felt-piano chords (RMS ~0.12–0.15, Peak <= 0.85).
 */
export class PlateauSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private running = false;
  private timers: number[] = [];

  public isEnabled(): boolean {
    return this.running;
  }

  public toggle(): boolean {
    if (this.running) {
      this.stop();
      return false;
    } else {
      this.start();
      return true;
    }
  }

  public start(): void {
    if (this.running) return;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.02;
      compressor.release.value = 0.25;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);

      this.initPlateauWind();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.running = true;
    const now = this.ctx.currentTime;
    this.masterGain!.gain.cancelScheduledValues(now);
    this.masterGain!.gain.setValueAtTime(Math.max(this.masterGain!.gain.value, 0.0001), now);
    this.masterGain!.gain.linearRampToValueAtTime(0.32, now + 1.4);

    // Trigger an immediate warm singing bowl welcome tone
    this.playSingingBowl(146.83); // D3
    this.scheduleLoop();
  }

  public stop(): void {
    if (!this.running || !this.ctx || !this.masterGain) return;
    this.running = false;
    for (const id of this.timers) {
      window.clearTimeout(id);
    }
    this.timers = [];

    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.8);
  }

  private initPlateauWind(): void {
    if (!this.ctx || !this.masterGain) return;
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 4;
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);

    // Smooth pink-filtered noise for airy high-altitude wind across prayer flags
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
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

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 380;
    this.windFilter.Q.value = 1.6;

    // Slow mountain breeze swell LFO
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.085;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(this.windFilter.frequency);
    lfo.start();

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.24;

    src.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    src.start();
  }

  private playSingingBowl(fundamental: number): void {
    if (!this.ctx || !this.masterGain || !this.running) return;
    const now = this.ctx.currentTime;
    const partials: Array<[number, number, number]> = [
      [1.0, 0.22, 8.5],
      [2.756, 0.09, 6.2],
      [5.404, 0.032, 4.0],
    ];

    for (const [ratio, amp, decay] of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fundamental * ratio, now);

      // Gentle slow shimmer beating
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(fundamental * ratio + 0.65, now);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.0001, now + decay);

      osc.connect(g);
      osc2.connect(g);
      g.connect(this.masterGain);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + decay + 0.1);
      osc2.stop(now + decay + 0.1);
    }
  }

  private playFeltPianoChord(freqs: number[]): void {
    if (!this.ctx || !this.masterGain || !this.running) return;
    const now = this.ctx.currentTime;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(860, now);
    lp.frequency.exponentialRampToValueAtTime(340, now + 4.8);
    lp.connect(this.masterGain);

    for (let i = 0; i < freqs.length; i++) {
      const t0 = now + i * 0.09;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freqs[i], t0);

      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.085, t0 + 0.07);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 4.6);

      osc.connect(g);
      g.connect(lp);
      osc.start(t0);
      osc.stop(t0 + 4.8);
    }
  }

  private playDistantHorn(): void {
    if (!this.ctx || !this.masterGain || !this.running) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(73.42, now); // Deep resonant D2 Dungchen
    lp.type = 'lowpass';
    lp.frequency.value = 175;
    lp.Q.value = 1.2;

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 2.4);
    g.gain.linearRampToValueAtTime(0.08, now + 5.2);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 8.5);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 8.8);
  }

  private scheduleLoop(): void {
    if (!this.running) return;

    const bowlNotes = [146.83, 174.61, 220.0, 196.0]; // D3, F3, A3, G3
    const pentatonicChords: number[][] = [
      [293.66, 349.23, 440.0], // D4-F4-A4
      [261.63, 329.63, 392.0], // C4-E4-G4
      [220.0, 293.66, 349.23], // A3-D4-F4
      [196.0, 293.66, 392.0],  // G3-D4-G4
    ];

    let step = 0;
    const tick = () => {
      if (!this.running) return;
      if (step % 2 === 0) {
        this.playSingingBowl(bowlNotes[(step / 2) % bowlNotes.length]);
      }
      if (step % 2 === 1) {
        this.playFeltPianoChord(pentatonicChords[Math.floor(step / 2) % pentatonicChords.length]);
      }
      if (step % 4 === 2) {
        this.playDistantHorn();
      }
      step++;
      const id = window.setTimeout(tick, 4400);
      this.timers.push(id);
    };

    const firstId = window.setTimeout(tick, 2800);
    this.timers.push(firstId);
  }
}
