import { MoodId } from './types';

/**
 * Procedural Offline WebAudio Soundscape for Hallelujah Floating Mountains:
 * - Distant rushing sky-waterfalls (dual stereo pink/brown noise cascade)
 * - High-altitude wind sighing through stone arches
 * - Ethereal D-Lydian pentatonic crystal pad & soft alien flute resonance
 * - Synchronized Bioluminescent Pulse Tide crystal harp shimmer
 * Gain-staged to RMS ~0.12-0.15, Peak <= 0.82 via soft-clip limiter.
 */
export class PandoraSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private waterfallGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private fluteTimer: number | null = null;
  private enabled = false;
  private currentMood: MoodId = 'morning';

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    if (!this.enabled) {
      this.start();
    } else {
      this.stop();
    }
    return this.enabled;
  }

  public setMood(mood: MoodId): void {
    this.currentMood = mood;
    if (!this.ctx || !this.padFilter || !this.windFilter || !this.waterfallGain) return;
    const now = this.ctx.currentTime;
    if (mood === 'morning') {
      this.padFilter.frequency.setTargetAtTime(1250, now, 0.9);
      this.windFilter.frequency.setTargetAtTime(420, now, 0.9);
      this.waterfallGain.gain.setTargetAtTime(0.24, now, 0.8);
    } else if (mood === 'night') {
      this.padFilter.frequency.setTargetAtTime(1850, now, 0.9);
      this.windFilter.frequency.setTargetAtTime(340, now, 0.9);
      this.waterfallGain.gain.setTargetAtTime(0.19, now, 0.8);
    } else {
      this.padFilter.frequency.setTargetAtTime(980, now, 0.9);
      this.windFilter.frequency.setTargetAtTime(560, now, 0.9);
      this.waterfallGain.gain.setTargetAtTime(0.28, now, 0.8);
    }
  }

  public start(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.buildGraph(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.enabled = true;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.46, this.ctx.currentTime, 0.65);
    }
    this.setMood(this.currentMood);
    this.scheduleNextFlutePhrase();
  }

  public stop(): void {
    this.enabled = false;
    if (this.fluteTimer !== null) {
      window.clearTimeout(this.fluteTimer);
      this.fluteTimer = null;
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.35);
    }
  }

  /** Plays a cascading pentatonic crystal chime wave when Space triggers Biolume Pulse Tide */
  public triggerPulseChime(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Ascending D-Lydian / Pandora celestial pentatonic shimmer
    const notes = [293.66, 369.99, 440.0, 554.37, 659.25, 880.0, 1108.73];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.16;
      const osc = ctx.createOscillator();
      const oscHarm = ctx.createOscillator();
      const env = ctx.createGain();
      const pan = ctx.createStereoPanner();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      oscHarm.type = 'triangle';
      oscHarm.frequency.setValueAtTime(freq * 2.0, t0);

      const harmGain = ctx.createGain();
      harmGain.gain.value = 0.16;
      pan.pan.value = -0.65 + (idx / (notes.length - 1)) * 1.3;

      env.gain.setValueAtTime(0.0001, t0);
      env.gain.exponentialRampToValueAtTime(0.068, t0 + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.8);

      osc.connect(env);
      oscHarm.connect(harmGain);
      harmGain.connect(env);
      env.connect(pan);
      pan.connect(this.masterGain!);

      osc.start(t0);
      oscHarm.start(t0);
      osc.stop(t0 + 2.9);
      oscHarm.stop(t0 + 2.9);
    });
  }

  public getTelemetry(): { enabled: boolean; rms: number; peak: number } {
    if (!this.enabled || !this.analyser) {
      return { enabled: false, rms: 0, peak: 0 };
    }
    const buf = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(buf);
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < buf.length; i++) {
      const a = Math.abs(buf[i]);
      sumSq += a * a;
      if (a > peak) peak = a;
    }
    return {
      enabled: true,
      rms: Number(Math.sqrt(sumSq / buf.length).toFixed(4)),
      peak: Number(peak.toFixed(4)),
    };
  }

  private buildGraph(ctx: AudioContext): void {
    // Master dynamics chain calibrated for RMS ~0.12-0.15, Peak <= 0.82
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4.0;
    compressor.attack.value = 0.012;
    compressor.release.value = 0.22;

    // Gentle soft-clipping WaveShaper guaranteeing hard ceiling <= 0.80
    const limiter = ctx.createWaveShaper();
    const curve = new Float32Array(2048);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * 1.18) * 0.8;
    }
    limiter.curve = curve;
    limiter.oversample = '2x';

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;

    masterGain.connect(compressor);
    compressor.connect(limiter);
    limiter.connect(analyser);
    analyser.connect(ctx.destination);

    this.masterGain = masterGain;
    this.analyser = analyser;

    // Create 4-second seamless stereo pink noise buffer for waterfalls & wind
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * 4;
    const noiseBuffer = ctx.createBuffer(2, len, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const out = noiseBuffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.095;
        b6 = white * 0.115926;
      }
    }

    // === 1. Rushing Distant Mountain Waterfalls ===
    const wfSrc = ctx.createBufferSource();
    wfSrc.buffer = noiseBuffer;
    wfSrc.loop = true;

    const wfLow = ctx.createBiquadFilter();
    wfLow.type = 'lowpass';
    wfLow.frequency.value = 260;
    wfLow.Q.value = 0.7;

    const wfSpray = ctx.createBiquadFilter();
    wfSpray.type = 'bandpass';
    wfSpray.frequency.value = 1180;
    wfSpray.Q.value = 0.65;

    const wfLowGain = ctx.createGain();
    wfLowGain.gain.value = 0.65;
    const wfSprayGain = ctx.createGain();
    wfSprayGain.gain.value = 0.28;

    const wfMaster = ctx.createGain();
    wfMaster.gain.value = 0.24;

    // Gentle waterfall mist breathing LFO
    const wfLfo = ctx.createOscillator();
    const wfLfoGain = ctx.createGain();
    wfLfo.frequency.value = 0.11;
    wfLfoGain.gain.value = 0.04;
    wfLfo.connect(wfLfoGain);
    wfLfoGain.connect(wfMaster.gain);
    wfLfo.start();

    wfSrc.connect(wfLow);
    wfSrc.connect(wfSpray);
    wfLow.connect(wfLowGain);
    wfSpray.connect(wfSprayGain);
    wfLowGain.connect(wfMaster);
    wfSprayGain.connect(wfMaster);
    wfMaster.connect(masterGain);
    wfSrc.start();
    this.waterfallGain = wfMaster;

    // === 2. High-Altitude Wind through Stone Arches ===
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuffer;
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 4.2;

    const windLfo = ctx.createOscillator();
    const windLfoGain = ctx.createGain();
    windLfo.frequency.value = 0.075;
    windLfoGain.gain.value = 135;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start();

    const windPan = ctx.createStereoPanner();
    const panLfo = ctx.createOscillator();
    const panLfoGain = ctx.createGain();
    panLfo.frequency.value = 0.055;
    panLfoGain.gain.value = 0.45;
    panLfo.connect(panLfoGain);
    panLfoGain.connect(windPan.pan);
    panLfo.start();

    const windGain = ctx.createGain();
    windGain.gain.value = 0.16;

    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(windPan);
    windPan.connect(masterGain);
    windSrc.start();
    this.windFilter = windFilter;

    // === 3. Ethereal Pentatonic Crystal Pad ===
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 1250;
    padFilter.Q.value = 0.9;

    const padGain = ctx.createGain();
    padGain.gain.value = 0.2;

    // Stereo feedback delay shimmer for cavernous mountain acoustic space
    const delayL = ctx.createDelay(1.2);
    const delayR = ctx.createDelay(1.2);
    delayL.delayTime.value = 0.43;
    delayR.delayTime.value = 0.61;
    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.value = 0.34;
    fbR.gain.value = 0.34;

    const padVoices = [
      { freq: 146.83, type: 'sine' as OscillatorType, gain: 0.28, pan: -0.35 }, // D3
      { freq: 220.0, type: 'triangle' as OscillatorType, gain: 0.18, pan: 0.35 }, // A3
      { freq: 293.66, type: 'sine' as OscillatorType, gain: 0.16, pan: -0.2 }, // D4
      { freq: 369.99, type: 'sine' as OscillatorType, gain: 0.12, pan: 0.48 }, // F#4
      { freq: 440.0, type: 'sine' as OscillatorType, gain: 0.09, pan: -0.48 }, // A4
    ];

    padVoices.forEach((v, idx) => {
      const osc = ctx.createOscillator();
      osc.type = v.type;
      osc.frequency.value = v.freq;

      // Subtle slow pitch shimmer
      const detLfo = ctx.createOscillator();
      const detGain = ctx.createGain();
      detLfo.frequency.value = 0.09 + idx * 0.031;
      detGain.gain.value = 3.2;
      detLfo.connect(detGain);
      detGain.connect(osc.detune);
      detLfo.start();

      const g = ctx.createGain();
      g.gain.value = v.gain;
      const p = ctx.createStereoPanner();
      p.pan.value = v.pan;

      osc.connect(g);
      g.connect(p);
      p.connect(padFilter);
      osc.start();
    });

    padFilter.connect(padGain);
    padGain.connect(masterGain);

    padGain.connect(delayL);
    delayL.connect(fbL);
    fbL.connect(delayR);
    delayR.connect(fbR);
    fbR.connect(delayL);

    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.24;
    delayL.connect(wetGain);
    delayR.connect(wetGain);
    wetGain.connect(masterGain);

    this.padFilter = padFilter;
  }

  private scheduleNextFlutePhrase(): void {
    if (!this.enabled) return;
    const waitMs = 5200 + Math.random() * 5400;
    this.fluteTimer = window.setTimeout(() => {
      if (!this.enabled) return;
      this.playAlienFluteSigh();
      this.scheduleNextFlutePhrase();
    }, waitMs);
  }

  private playAlienFluteSigh(): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Mystical Pandora D-Lydian pentatonic scale
    const scale = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
    const baseFreq = scale[Math.floor(Math.random() * scale.length)];
    const targetFreq = scale[Math.floor(Math.random() * scale.length)];

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(targetFreq, now + 1.45);

    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vib.frequency.value = 4.6;
    vibGain.gain.value = 5.5;
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.052, now + 0.55);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 3.1);

    const pan = ctx.createStereoPanner();
    pan.pan.value = (Math.random() - 0.5) * 1.1;

    osc.connect(env);
    env.connect(pan);
    pan.connect(this.masterGain);

    osc.start(now);
    vib.start(now);
    osc.stop(now + 3.2);
    vib.stop(now + 3.2);
  }
}
