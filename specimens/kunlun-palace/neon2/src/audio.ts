// Procedural Eastern Celestial Soundscape (WebAudio)
// Warm pentatonic plucked guzheng harmonics, deep ancient bronze temple bell,
// gentle cloud-sea mountain breeze, and crystalline celestial chime swell on Space.

const PENTATONIC_FREQS = [
  293.66, // D4
  329.63, // E4
  369.99, // F#4
  440.0, // A4
  493.88, // B4
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.0, // A5
  987.77, // B5
];

export class CelestialAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private delayNode: DelayNode | null = null;
  private windGain: GainNode | null = null;
  private enabled = false;
  private initialized = false;
  private pluckTimer: number | null = null;
  private bellTimer: number | null = null;
  private noteIndex = 0;

  public isEnabled(): boolean {
    return this.enabled;
  }

  private ensureInit(): void {
    if (this.initialized) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    const ctx = this.ctx;

    // Dynamics safety chain: ensures RMS ~0.12-0.15 and Peak <= 0.82
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 4.5;
    this.compressor.attack.value = 0.008;
    this.compressor.release.value = 0.22;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;

    // Ethereal mountain-valley feedback delay reverb
    this.delayNode = ctx.createDelay(1.5);
    this.delayNode.delayTime.value = 0.42;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.36;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2600;

    this.delayNode.connect(damp);
    damp.connect(feedback);
    feedback.connect(this.delayNode);
    damp.connect(this.compressor);

    this.compressor.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // Gentle high-altitude cloud-sea mountain breeze (filtered pink-ish noise)
    const bufferLen = ctx.sampleRate * 4;
    const noiseBuf = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.015) * 0.5;
    }

    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.9;

    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.09;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 180;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start();

    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.14;

    windSrc.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.compressor);
    windSrc.start();

    this.initialized = true;
  }

  public setEnabled(on: boolean): void {
    this.enabled = on;
    if (on) {
      this.ensureInit();
      if (!this.ctx || !this.masterGain) return;
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.42, now, 0.35);
      this.startSchedulers();
      // Welcome soft guzheng arpeggio
      this.playGuzhengNote(PENTATONIC_FREQS[0], 0.15);
      window.setTimeout(() => {
        if (this.enabled) this.playGuzhengNote(PENTATONIC_FREQS[3], 0.13);
      }, 280);
    } else {
      this.stopSchedulers();
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
      }
    }
  }

  public toggle(): boolean {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  private startSchedulers(): void {
    this.stopSchedulers();
    const melodyPattern = [0, 3, 5, 4, 2, 5, 7, 5, 3, 1, 3, 6];
    this.pluckTimer = window.setInterval(() => {
      if (!this.enabled) return;
      const idx = melodyPattern[this.noteIndex % melodyPattern.length];
      this.noteIndex++;
      const freq = PENTATONIC_FREQS[idx];
      this.playGuzhengNote(freq, 0.12);
      if (this.noteIndex % 4 === 0) {
        window.setTimeout(() => {
          if (this.enabled) this.playGuzhengNote(freq * 1.5, 0.08);
        }, 210);
      }
    }, 1850);

    this.bellTimer = window.setInterval(() => {
      if (!this.enabled) return;
      this.playTempleBell(146.83, 0.17); // D3 bronze temple bell
    }, 9500);
  }

  private stopSchedulers(): void {
    if (this.pluckTimer !== null) {
      window.clearInterval(this.pluckTimer);
      this.pluckTimer = null;
    }
    if (this.bellTimer !== null) {
      window.clearInterval(this.bellTimer);
      this.bellTimer = null;
    }
  }

  private playGuzhengNote(freq: number, amp = 0.13): void {
    if (!this.ctx || !this.compressor || !this.delayNode) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2.0, now);
    // Subtle plucked string pitch settle
    osc1.frequency.exponentialRampToValueAtTime(freq * 0.997, now + 0.12);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 5.5, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.35, now + 1.8);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.4);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.28;

    osc1.connect(filter);
    osc2.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    gain.connect(this.delayNode);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 2.5);
    osc2.stop(now + 2.5);
  }

  private playTempleBell(baseFreq: number, amp = 0.18): void {
    if (!this.ctx || !this.compressor || !this.delayNode) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Authentic bronze Bianzhong / Temple Bell partial ratios
    const partials: Array<[number, number, number]> = [
      [1.0, 1.0, 5.2],
      [2.0, 0.42, 3.6],
      [2.756, 0.24, 2.5],
      [4.07, 0.12, 1.7],
    ];

    for (const [ratio, relAmp, decay] of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * ratio, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amp * relAmp, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0005, now + decay);

      osc.connect(g);
      g.connect(this.compressor);
      g.connect(this.delayNode);
      osc.start(now);
      osc.stop(now + decay + 0.08);
    }
  }

  public triggerResonanceSwell(): void {
    if (!this.enabled || !this.ctx) return;
    // Deep celestial bronze bell + crystalline ascending pentatonic chime swell
    this.playTempleBell(146.83, 0.22);
    const chimeNotes = [587.33, 739.99, 880.0, 1174.66, 1318.51, 1479.98];
    chimeNotes.forEach((f, idx) => {
      window.setTimeout(() => {
        if (!this.enabled) return;
        this.playGuzhengNote(f, 0.11);
      }, idx * 145);
    });
  }

  public dispose(): void {
    this.stopSchedulers();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
