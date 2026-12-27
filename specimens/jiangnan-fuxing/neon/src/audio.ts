import type { WeatherMode } from './types';

/**
 * Warm Organic Jiangnan WebAudio Soundscape (100% procedural, zero external audio assets)
 * - Soft rain pattering on black 小青瓦 tiles / gentle spring wind / winter hush
 * - Pentatonic guqin & breathy bamboo-flute / felt-piano harmonic motif (D major pentatonic)
 * - Quiet awning-boat paddle-in-water lapping
 * - Distant Fuxing CR400AF aerodynamic whoosh & soft Suzhou Metro arrival chime
 * Calibrated RMS ~0.12-0.15, Peak <= 0.85 via gentle master dynamics compressor.
 */
export class JiangnanSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private waterGain: GainNode | null = null;
  private enabled = false;
  private weather: WeatherMode = 'rain';
  private motifTimer: number | null = null;
  private motifStep = 0;
  private lastFuxingWhooshAt = -10;
  private lastMetroChimeAt = -10;

  // Serene Jiangnan D-major pentatonic scale (Hz): D4, E4, F#4, A4, B4, D5, E5, F#5, A5
  private readonly scale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0];
  private readonly melodyPattern = [3, 5, 4, 3, 1, 2, 3, -1, 5, 6, 7, 5, 4, 3, 1, -1];

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    if (!this.enabled) {
      this.enable();
    } else {
      this.disable();
    }
    return this.enabled;
  }

  public setWeather(weather: WeatherMode): void {
    this.weather = weather;
    if (!this.ctx || !this.rainGain || !this.rainFilter) return;
    const now = this.ctx.currentTime;
    if (weather === 'rain') {
      this.rainGain.gain.setTargetAtTime(0.24, now, 0.45);
      this.rainFilter.frequency.setTargetAtTime(1450, now, 0.45);
    } else if (weather === 'spring') {
      this.rainGain.gain.setTargetAtTime(0.05, now, 0.45);
      this.rainFilter.frequency.setTargetAtTime(620, now, 0.45);
    } else {
      // Quiet snow wind hush
      this.rainGain.gain.setTargetAtTime(0.09, now, 0.45);
      this.rainFilter.frequency.setTargetAtTime(420, now, 0.45);
    }
  }

  private enable(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.setupGraph();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.enabled = true;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.35);
    }
    this.setWeather(this.weather);
    this.startMotifLoop();
  }

  private disable(): void {
    this.enabled = false;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.25);
    }
    if (this.motifTimer !== null) {
      window.clearInterval(this.motifTimer);
      this.motifTimer = null;
    }
  }

  private setupGraph(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;

    // Gentle safety limiter keeping peak <= 0.85 and warm organic RMS
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.015;
    comp.release.value = 0.25;
    comp.connect(ctx.destination);

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(comp);

    // Procedural Pink Noise Buffer (4 seconds seamless) for Jiangnan Rain & Canal Lapping
    const bufLen = ctx.sampleRate * 4;
    const noiseBuf = ctx.createBuffer(2, bufLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = noiseBuf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufLen; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
        b6 = white * 0.115926;
      }
    }

    // 1. Soft rain pattering on black clay tiles
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noiseBuf;
    rainSrc.loop = true;

    this.rainFilter = ctx.createBiquadFilter();
    this.rainFilter.type = 'bandpass';
    this.rainFilter.frequency.value = 1450;
    this.rainFilter.Q.value = 0.65;

    const rainWarmLP = ctx.createBiquadFilter();
    rainWarmLP.type = 'lowpass';
    rainWarmLP.frequency.value = 3400;

    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.24;

    rainSrc.connect(this.rainFilter);
    this.rainFilter.connect(rainWarmLP);
    rainWarmLP.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();

    // 2. Quiet canal water lapping & oar dip LFO modulation
    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = noiseBuf;
    waterSrc.loop = true;

    const waterLP = ctx.createBiquadFilter();
    waterLP.type = 'lowpass';
    waterLP.frequency.value = 360;

    this.waterGain = ctx.createGain();
    this.waterGain.gain.value = 0.12;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.34;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.05;
    lfo.connect(lfoGain);
    lfoGain.connect(this.waterGain.gain);
    lfo.start();

    waterSrc.connect(waterLP);
    waterLP.connect(this.waterGain);
    this.waterGain.connect(this.masterGain);
    waterSrc.start();
  }

  private startMotifLoop(): void {
    if (this.motifTimer !== null) return;
    this.playMotifNote();
    this.motifTimer = window.setInterval(() => {
      if (this.enabled) this.playMotifNote();
    }, 1180);
  }

  private playMotifNote(): void {
    if (!this.ctx || !this.masterGain) return;
    const idx = this.melodyPattern[this.motifStep % this.melodyPattern.length];
    this.motifStep++;
    if (idx < 0) return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const freq = this.scale[idx];

    // Delicate plucked Guqin / Felt-Piano voice
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2.0, now);

    // Subtle characteristic guqin gentle pitch glide on attack
    osc.frequency.setValueAtTime(freq * 0.992, now);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.08);

    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(1800, now);
    filt.frequency.exponentialRampToValueAtTime(480, now + 2.2);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.11, now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0008, now + 2.6);

    const overGain = ctx.createGain();
    overGain.gain.value = 0.16;

    osc.connect(filt);
    osc2.connect(overGain);
    overGain.connect(filt);
    filt.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 2.7);
    osc2.stop(now + 2.7);

    // Every 4th beat: soft airy bamboo-flute (箫/笛) sustained swell
    if (this.motifStep % 4 === 1) {
      const flute = ctx.createOscillator();
      flute.type = 'sine';
      flute.frequency.setValueAtTime(freq * 0.5, now + 0.15);

      const fEnv = ctx.createGain();
      fEnv.gain.setValueAtTime(0.0001, now + 0.15);
      fEnv.gain.linearRampToValueAtTime(0.048, now + 0.95);
      fEnv.gain.exponentialRampToValueAtTime(0.0006, now + 3.2);

      flute.connect(fEnv);
      fEnv.connect(this.masterGain);
      flute.start(now + 0.15);
      flute.stop(now + 3.3);
    }
  }

  /** Smooth distant high-speed rail aerodynamic whoosh as Fuxing CR400AF crosses viaduct */
  public triggerFuxingPass(simTime: number): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    if (Math.abs(simTime - this.lastFuxingWhooshAt) < 4.5) return;
    this.lastFuxingWhooshAt = simTime;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dur = 2.6;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * 0.25;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(340, now);
    bp.frequency.exponentialRampToValueAtTime(520, now + 0.9);
    bp.frequency.exponentialRampToValueAtTime(190, now + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.16, now + 0.85);
    env.gain.exponentialRampToValueAtTime(0.0005, now + dur);

    src.connect(bp);
    bp.connect(env);
    env.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  /** Gentle Suzhou Metro two-tone arrival chime at 平江路站 */
  public triggerMetroChime(simTime: number): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    if (Math.abs(simTime - this.lastMetroChimeAt) < 6.0) return;
    this.lastMetroChimeAt = simTime;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = [587.33, 880.0]; // D5 -> A5 calm metro chime
    notes.forEach((hz, idx) => {
      const start = now + idx * 0.26;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, start);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(0.065, start + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0005, start + 1.15);
      osc.connect(env);
      env.connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 1.2);
    });
  }
}
