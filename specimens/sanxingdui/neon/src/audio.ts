// Ancient Shu Museum Ritual Soundscape (WebAudio procedural synthesis)
// Blends ancient bronze chime harmonics (青铜编钟/铃), clay ocarina (埙) pentatonic breath tones,
// and warm felt-piano chords. Tuned for serene museum nobility (RMS ~0.12-0.15, Peak <= 0.85).

export class AncientShuAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private active = false;
  private loopTimer: number | null = null;
  private stepIndex = 0;

  // Noble D-pentatonic ancient Chinese scale (宫商角徵羽: D, E, F, A, C)
  private readonly bellFreqs = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
  private readonly padChords = [
    [146.83, 220.0, 293.66, 349.23], // Dm7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [130.81, 196.0, 261.63, 329.63], // Csus/C
    [146.83, 220.0, 261.63, 329.63], // Dm9
  ];
  private readonly ocarinaNotes = [440.0, 523.25, 587.33, 523.25, 440.0, 392.0, 329.63, 293.66];

  public isEnabled(): boolean {
    return this.active;
  }

  public toggle(): boolean {
    if (this.active) {
      this.stop();
    } else {
      this.start();
    }
    return this.active;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.01;
      compressor.release.value = 0.25;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;

      // Subtle museum stone-hall delay feedback reverb
      const delayL = this.ctx.createDelay(1.0);
      delayL.delayTime.value = 0.31;
      const delayR = this.ctx.createDelay(1.0);
      delayR.delayTime.value = 0.43;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.34;
      const damp = this.ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 1900;

      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.32;

      this.reverbSend.connect(delayL);
      delayL.connect(damp);
      damp.connect(delayR);
      delayR.connect(fb);
      fb.connect(delayL);

      delayL.connect(this.masterGain);
      delayR.connect(this.masterGain);

      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public start(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.active = true;
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.32, now, 0.35);

    this.triggerMusicalStep();
    if (this.loopTimer !== null) window.clearInterval(this.loopTimer);
    this.loopTimer = window.setInterval(() => {
      if (this.active) this.triggerMusicalStep();
    }, 3200);
  }

  public stop(): void {
    this.active = false;
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
    }
  }

  private triggerMusicalStep(): void {
    if (!this.ctx || !this.masterGain || !this.reverbSend) return;
    const now = this.ctx.currentTime;
    const step = this.stepIndex++;

    // 1. Warm felt-piano museum chord every 2 steps
    if (step % 2 === 0) {
      const chord = this.padChords[(step / 2) % this.padChords.length];
      chord.forEach((freq, i) => {
        this.playFeltPianoNote(freq, now + i * 0.08, 5.2, 0.055);
      });
    }

    // 2. Ancient bronze chime bell harmonic (青铜编钟)
    const bellFreq = this.bellFreqs[(step * 2 + (step % 3)) % this.bellFreqs.length];
    this.playBronzeBell(bellFreq, now + 0.15, 3.6, 0.09);

    // 3. Serene clay ocarina (埙) pentatonic breath tone on alternating measures
    if (step % 2 === 1) {
      const ocaFreq = this.ocarinaNotes[step % this.ocarinaNotes.length];
      this.playOcarinaBreath(ocaFreq, now + 0.65, 2.3, 0.065);
    }
  }

  private playBronzeBell(
    baseFreq: number,
    startTime: number,
    duration: number,
    amp: number
  ): void {
    if (!this.ctx || !this.masterGain || !this.reverbSend) return;
    // Authentic ancient bronze bell partial ratios
    const partials: [number, number, number][] = [
      [1.0, 1.0, 1.0],
      [2.01, 0.42, 0.72],
      [2.76, 0.24, 0.48],
      [4.07, 0.11, 0.3],
    ];
    for (const [ratio, weight, decayScale] of partials) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * ratio, startTime);

      const g = amp * weight;
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(g, startTime + 0.014);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        startTime + duration * decayScale
      );

      osc.connect(gain);
      gain.connect(this.masterGain);
      gain.connect(this.reverbSend);
      osc.start(startTime);
      osc.stop(startTime + duration * decayScale + 0.05);
    }
  }

  private playFeltPianoNote(
    freq: number,
    startTime: number,
    duration: number,
    amp: number
  ): void {
    if (!this.ctx || !this.masterGain || !this.reverbSend) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, startTime);
    filter.frequency.exponentialRampToValueAtTime(340, startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(amp, startTime + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    const g2 = this.ctx.createGain();
    g2.gain.value = 0.22;

    osc.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    gain.connect(this.reverbSend);

    osc.start(startTime);
    osc2.start(startTime);
    osc.stop(startTime + duration + 0.05);
    osc2.stop(startTime + duration + 0.05);
  }

  private playOcarinaBreath(
    freq: number,
    startTime: number,
    duration: number,
    amp: number
  ): void {
    if (!this.ctx || !this.masterGain || !this.reverbSend) return;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.985, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq, startTime + 0.22);

    // Subtle organic breath vibrato
    lfo.frequency.value = 4.6;
    lfoGain.gain.value = 2.4;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filter.type = 'lowpass';
    filter.frequency.value = 1150;

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(amp, startTime + 0.42);
    gain.gain.setValueAtTime(amp * 0.85, startTime + duration * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    gain.connect(this.reverbSend);

    osc.start(startTime);
    lfo.start(startTime);
    osc.stop(startTime + duration + 0.05);
    lfo.stop(startTime + duration + 0.05);
  }

  public playAwakenChime(): void {
    if (!this.active || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Ascending ceremonial Shu sun-bird chime cascade
    const notes = [293.66, 392.0, 440.0, 587.33, 783.99];
    notes.forEach((f, idx) => {
      this.playBronzeBell(f, now + idx * 0.16, 2.8, 0.075);
    });
  }
}
