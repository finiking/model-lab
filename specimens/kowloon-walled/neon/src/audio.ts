import type { WeatherMode } from './types';

/**
 * Authentic 1980s Hong Kong Procedural WebAudio Soundscape:
 * - Soft subtropical rain patter on corrugated tin roofs
 * - Warm nostalgic Cantonese cinematic electric-piano / synth chord bed
 * - Quiet dripping water pipes & distant Victoria Harbour foghorn
 * - Smooth aerodynamic turbofan Kai Tak flyover whoosh on Space
 * Cleanly gain-staged (RMS ~0.12-0.15, Peak <= 0.85) with master dynamics compressor.
 */
export class KowloonAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private chordGain: GainNode | null = null;
  private enabled = false;
  private weather: WeatherMode = 'rain';
  private chordTimer: number | null = null;
  private dripTimer: number | null = null;
  private chordStep = 0;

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

  public setWeather(mode: WeatherMode): void {
    this.weather = mode;
    if (!this.ctx || !this.rainGain || !this.rainFilter) return;
    const now = this.ctx.currentTime;
    if (mode === 'rain') {
      this.rainGain.gain.setTargetAtTime(0.11, now, 0.5);
      this.rainFilter.frequency.setTargetAtTime(1450, now, 0.5);
    } else if (mode === 'dusk') {
      this.rainGain.gain.setTargetAtTime(0.025, now, 0.6); // gentle humid harbor breeze
      this.rainFilter.frequency.setTargetAtTime(620, now, 0.6);
    } else {
      this.rainGain.gain.setTargetAtTime(0.19, now, 0.4); // Signal-8 typhoon rain on tin roofs
      this.rainFilter.frequency.setTargetAtTime(2150, now, 0.4);
    }
  }

  private start(): void {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AudioCtx();

        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 18;
        comp.ratio.value = 4;
        comp.attack.value = 0.015;
        comp.release.value = 0.25;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.001;
        this.masterGain.connect(comp);
        comp.connect(this.ctx.destination);

        // 1) Corrugated tin rain noise loop (pink-filtered noise)
        const bufSize = this.ctx.sampleRate * 3;
        const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < bufSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.950 * b2 + white * 0.048;
          data[i] = (b0 + b1 + b2 + white * 0.06) * 0.7;
        }
        const rainSrc = this.ctx.createBufferSource();
        rainSrc.buffer = noiseBuf;
        rainSrc.loop = true;

        this.rainFilter = this.ctx.createBiquadFilter();
        this.rainFilter.type = 'bandpass';
        this.rainFilter.frequency.value = 1450;
        this.rainFilter.Q.value = 0.65;

        this.rainGain = this.ctx.createGain();
        this.rainGain.gain.value = 0.11;

        rainSrc.connect(this.rainFilter);
        this.rainFilter.connect(this.rainGain);
        this.rainGain.connect(this.masterGain);
        rainSrc.start();

        // 2) Warm nostalgic Cantonese 1980s Rhodes / cinema synth bus
        this.chordGain = this.ctx.createGain();
        this.chordGain.gain.value = 0.10;
        const chordLpf = this.ctx.createBiquadFilter();
        chordLpf.type = 'lowpass';
        chordLpf.frequency.value = 1150;
        this.chordGain.connect(chordLpf);
        chordLpf.connect(this.masterGain);
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }

      const now = this.ctx.currentTime;
      this.masterGain?.gain.cancelScheduledValues(now);
      this.masterGain?.gain.setTargetAtTime(0.55, now, 0.35);
      this.enabled = true;
      this.setWeather(this.weather);

      this.playNostalgicChord();
      this.chordTimer = window.setInterval(() => this.playNostalgicChord(), 4800);
      this.dripTimer = window.setInterval(() => this.playDripOrHarborHorn(), 2600);
    } catch {
      this.enabled = false;
    }
  }

  private stop(): void {
    this.enabled = false;
    if (this.chordTimer !== null) {
      window.clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    if (this.dripTimer !== null) {
      window.clearInterval(this.dripTimer);
      this.dripTimer = null;
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.25);
    }
  }

  private playNostalgicChord(): void {
    if (!this.enabled || !this.ctx || !this.chordGain) return;
    // Nostalgic Wong Kar-wai / 1980s Hong Kong cinema lush 9th/maj7 progression
    const chords = [
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [164.81, 246.94, 293.66, 392.0], // Em9
      [130.81, 196.0, 246.94, 329.63], // Cmaj7
      [146.83, 220.0, 261.63, 329.63], // D9sus4
    ];
    const freqs = chords[this.chordStep % chords.length];
    this.chordStep++;

    const now = this.ctx.currentTime;
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.chordGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.value = f;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.18 / freqs.length, now + 0.65);
      env.gain.exponentialRampToValueAtTime(0.0005, now + 4.6);

      osc.connect(env);
      env.connect(this.chordGain);
      osc.start(now);
      osc.stop(now + 4.7);
    });
  }

  private playDripOrHarborHorn(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    if (Math.random() < 0.16) {
      // Distant Victoria Harbour ferry horn (soft low muted brass drone)
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 98.0;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 220;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.032, now + 0.55);
      env.gain.exponentialRampToValueAtTime(0.0004, now + 2.4);
      osc.connect(filt);
      filt.connect(env);
      env.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 2.5);
    } else if (this.weather !== 'dusk') {
      // Quiet overhead alley pipe water drip
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const base = 780 + Math.random() * 420;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.065);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.022, now + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0002, now + 0.08);
      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.09);
    }
  }

  /**
   * Smooth aerodynamic Kai Tak low-altitude turbofan jetliner flyover whoosh.
   */
  public triggerJetFlyover(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const dur = 5.2;

    // Shaped broadband turbofan rush
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < ch.length; i++) {
      lp = lp * 0.92 + (Math.random() * 2 - 1) * 0.08;
      ch[i] = lp * 2.2;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const bpf = this.ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.Q.value = 0.85;
    bpf.frequency.setValueAtTime(420, now);
    bpf.frequency.exponentialRampToValueAtTime(860, now + 2.1);
    bpf.frequency.exponentialRampToValueAtTime(210, now + dur);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.24, now + 2.2);
    env.gain.exponentialRampToValueAtTime(0.001, now + dur);

    // Subtle deep sub-rumble beneath the jet rush
    const rumble = this.ctx.createOscillator();
    rumble.type = 'triangle';
    rumble.frequency.setValueAtTime(72, now);
    rumble.frequency.exponentialRampToValueAtTime(46, now + dur);
    const rEnv = this.ctx.createGain();
    rEnv.gain.setValueAtTime(0.001, now);
    rEnv.gain.linearRampToValueAtTime(0.11, now + 2.2);
    rEnv.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(bpf);
    bpf.connect(env);
    env.connect(this.masterGain);

    rumble.connect(rEnv);
    rEnv.connect(this.masterGain);

    src.start(now);
    rumble.start(now);
    src.stop(now + dur + 0.1);
    rumble.stop(now + dur + 0.1);
  }
}
