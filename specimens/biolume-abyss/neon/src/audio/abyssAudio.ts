export type AbyssVoiceType = 'whale' | 'sonar' | 'chime' | 'bubble';

export interface AbyssAudioEvent {
  t: number; // seconds relative to audioOriginSec (Frame 0 in cinema recording)
  voice: AbyssVoiceType;
  freq: number;
  duration: number;
  velocity: number;
  pan: number;
}

declare global {
  interface Window {
    __abyssAudioLog?: AbyssAudioEvent[];
    __resetAbyssAudioLog?: () => void;
    __renderOfflineWavBase64?: (durationSec?: number) => string;
  }
}

/**
 * Deterministic Deep-Sea Audiovisual Soundscape Engine:
 *  - Real-time WebAudio synthesizer (ocean current bed, formant-filtered humpback whale songs,
 *    crystalline stereo ping-pong submarine sonar pings, bioluminescent jellyfish chimes, bubble pops)
 *  - Deterministic millisecond-accurate event log on `window.__abyssAudioLog`
 *  - Pure-JS 44.1kHz Stereo Offline WAV Renderer (`window.__renderOfflineWavBase64(durationSec)`)
 *    synthesizing the lush underwater ambient bed + every logged event through stereo underwater hall reverb!
 */
export class AbyssAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbInput: GainNode | null = null;
  private bedGain: GainNode | null = null;
  private muted = true;
  private initialized = false;

  private audioOriginSec = 0;
  private currentSimSec = 0;
  readonly eventLog: AbyssAudioEvent[] = [];

  constructor() {
    window.__abyssAudioLog = this.eventLog;
    window.__resetAbyssAudioLog = () => this.resetLog();
    window.__renderOfflineWavBase64 = (durationSec = 24.0) => this.renderOfflineWavBase64(durationSec);
  }

  setSimTime(simSec: number): void {
    this.currentSimSec = simSec;
  }

  resetLog(): void {
    this.eventLog.length = 0;
    this.audioOriginSec = this.currentSimSec;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!muted) {
      this.ensureWebAudio();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.72, now, 0.14);
    }
  }

  private ensureWebAudio(): void {
    if (this.initialized) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0.0001 : 0.72;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Procedural stereo underwater cavern reverb impulse response (2.8s lush dark decay)
      const irLen = Math.floor(ctx.sampleRate * 2.8);
      const irBuf = ctx.createBuffer(2, irLen, ctx.sampleRate);
      let seed = 133791;
      const nextRand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return (seed / 0xffffffff) * 2 - 1;
      };
      for (let ch = 0; ch < 2; ch++) {
        const data = irBuf.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < irLen; i++) {
          const env = Math.pow(1.0 - i / irLen, 2.35);
          const n = nextRand();
          lp = lp * 0.74 + n * 0.26;
          data[i] = lp * env * 0.55;
        }
      }
      const convolver = ctx.createConvolver();
      convolver.buffer = irBuf;
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.52;
      convolver.connect(wetGain);
      wetGain.connect(master);

      const reverbIn = ctx.createGain();
      reverbIn.gain.value = 1.0;
      reverbIn.connect(convolver);
      this.reverbInput = reverbIn;

      // Continuous deep-ocean filtered current bed + subtle warm D2/A2 underwater harmonic pad
      const bedLen = ctx.sampleRate * 4;
      const noiseBuf = ctx.createBuffer(2, bedLen, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = noiseBuf.getChannelData(ch);
        let brown = 0;
        for (let i = 0; i < bedLen; i++) {
          brown = (brown + 0.024 * nextRand()) / 1.024;
          d[i] = brown * 2.4;
        }
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const bedFilter = ctx.createBiquadFilter();
      bedFilter.type = 'lowpass';
      bedFilter.frequency.value = 185;
      bedFilter.Q.value = 1.4;

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.11;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 65;
      lfo.connect(lfoGain);
      lfoGain.connect(bedFilter.frequency);
      lfo.start();

      const bedGain = ctx.createGain();
      bedGain.gain.value = 0.22;
      noiseSrc.connect(bedFilter);
      bedFilter.connect(bedGain);
      bedGain.connect(master);
      noiseSrc.start();
      this.bedGain = bedGain;

      // Warm sub-oceanic D2/A2 drone shimmer
      const droneNotes = [73.42, 110.0, 146.83];
      for (const freq of droneNotes) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = freq < 100 ? 0.045 : 0.025;
        osc.connect(g);
        g.connect(master);
        osc.start();
      }

      this.initialized = true;
    } catch {
      // Ignore in headless environments without WebAudio output device
    }
  }

  private logEvent(
    simTime: number,
    voice: AbyssVoiceType,
    freq: number,
    duration: number,
    velocity: number,
    pan: number
  ): void {
    const t = Math.max(0, Number((simTime - this.audioOriginSec).toFixed(4)));
    this.eventLog.push({
      t,
      voice,
      freq: Number(freq.toFixed(2)),
      duration: Number(duration.toFixed(3)),
      velocity: Number(Math.max(0.05, Math.min(1.0, velocity)).toFixed(3)),
      pan: Number(Math.max(-1, Math.min(1, pan)).toFixed(3)),
    });
  }

  triggerSonarPing(simTime: number, pan = 0): void {
    const freq = 1174.66; // D6 crystalline submarine sonar ping
    this.logEvent(simTime, 'sonar', freq, 2.2, 0.92, pan);

    if (this.muted || !this.ctx || !this.masterGain || !this.reverbInput) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(this.masterGain);
    panner.connect(this.reverbInput);

    // Primary resonant crystal ping + harmonic overtone + deep pressure sub-thump
    const pingOsc = ctx.createOscillator();
    pingOsc.type = 'sine';
    pingOsc.frequency.setValueAtTime(freq, now);
    pingOsc.frequency.exponentialRampToValueAtTime(freq * 0.992, now + 1.4);

    const pingGain = ctx.createGain();
    pingGain.gain.setValueAtTime(0.0001, now);
    pingGain.gain.linearRampToValueAtTime(0.24, now + 0.012);
    pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);

    pingOsc.connect(pingGain);
    pingGain.connect(panner);
    pingOsc.start(now);
    pingOsc.stop(now + 1.7);

    // Deep sub-octave hull resonance
    const subOsc = ctx.createOscillator();
    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(146.83, now);
    subOsc.frequency.exponentialRampToValueAtTime(73.42, now + 0.75);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(0.22, now + 0.025);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
    subOsc.connect(subGain);
    subGain.connect(panner);
    subOsc.start(now);
    subOsc.stop(now + 0.9);

    // Stereo ping-pong underwater echoes
    const echoes = [
      { delay: 0.30, amp: 0.11, p: -pan * 0.75 - 0.35 },
      { delay: 0.62, amp: 0.06, p: pan * 0.65 + 0.30 },
    ];
    for (const ec of echoes) {
      const eo = ctx.createOscillator();
      eo.type = 'sine';
      eo.frequency.setValueAtTime(freq * 0.996, now + ec.delay);
      const eg = ctx.createGain();
      eg.gain.setValueAtTime(0.0001, now + ec.delay);
      eg.gain.linearRampToValueAtTime(ec.amp, now + ec.delay + 0.015);
      eg.gain.exponentialRampToValueAtTime(0.0001, now + ec.delay + 1.1);
      const ep = ctx.createStereoPanner();
      ep.pan.value = Math.max(-1, Math.min(1, ec.p));
      eo.connect(eg);
      eg.connect(ep);
      ep.connect(this.reverbInput);
      eo.start(now + ec.delay);
      eo.stop(now + ec.delay + 1.15);
    }
  }

  triggerWhaleSong(simTime: number, pan = 0, velocity = 0.85): void {
    // Choose one of 3 expressive humpback melodic pitch contours in D Dorian
    const phrases = [174.61, 220.0, 196.0];
    const baseFreq = phrases[Math.floor(simTime * 1.3) % phrases.length];
    const duration = 2.65;
    this.logEvent(simTime, 'whale', baseFreq, duration, velocity, pan);

    if (this.muted || !this.ctx || !this.masterGain || !this.reverbInput) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq * 0.86, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, now + 0.95);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.24, now + 1.65);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.76, now + duration);

    // Subtle organic vocal vibrato
    const vib = ctx.createOscillator();
    vib.frequency.value = 4.6;
    const vibGain = ctx.createGain();
    vibGain.gain.value = 5.5;
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    // Formant resonant underwater bandpass filter
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(baseFreq * 2.1, now);
    f1.frequency.exponentialRampToValueAtTime(baseFreq * 3.4, now + 1.0);
    f1.frequency.exponentialRampToValueAtTime(baseFreq * 1.6, now + duration);
    f1.Q.value = 4.2;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.20 * velocity, now + 0.45);
    env.gain.setValueAtTime(0.17 * velocity, now + 1.55);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;

    osc.connect(f1);
    f1.connect(env);
    env.connect(panner);
    panner.connect(this.masterGain);
    panner.connect(this.reverbInput);

    osc.start(now);
    vib.start(now);
    osc.stop(now + duration + 0.08);
    vib.stop(now + duration + 0.08);
  }

  triggerJellyChime(simTime: number, freq: number, pan = 0, velocity = 0.45): void {
    const duration = 1.25;
    this.logEvent(simTime, 'chime', freq, duration, velocity, pan);

    if (this.muted || !this.ctx || !this.masterGain || !this.reverbInput) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const overtone = ctx.createOscillator();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2.0, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.11 * velocity, now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const oGain = ctx.createGain();
    oGain.gain.value = 0.22;

    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;

    osc.connect(env);
    overtone.connect(oGain);
    oGain.connect(env);
    env.connect(panner);
    panner.connect(this.masterGain);
    panner.connect(this.reverbInput);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + duration + 0.05);
    overtone.stop(now + duration + 0.05);
  }

  triggerBubblePop(simTime: number, freq: number, pan = 0, velocity = 0.28): void {
    const duration = 0.065;
    this.logEvent(simTime, 'bubble', freq, duration, velocity, pan);

    if (this.muted || !this.ctx || !this.masterGain || !this.reverbInput) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 2.35, now + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.065 * velocity, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;

    osc.connect(env);
    env.connect(panner);
    panner.connect(this.masterGain);
    panner.connect(this.reverbInput);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /**
   * Pure-JS Deterministic 44.1kHz Stereo Offline WAV Renderer:
   * Synthesizes the deep-ocean ambient bed, D-Dorian aquatic drone shimmer, AND every
   * logged event (`whale`, `sonar`, `chime`, `bubble`) at exact sample offsets, passed through
   * a lush 6-line stereo underwater hall reverb & mastered to peak ~0.86 (zero clipping!).
   */
  renderOfflineWavBase64(durationSec = 24.0): string {
    const sampleRate = 44100;
    const totalSamples = Math.max(sampleRate, Math.round(durationSec * sampleRate));
    const dryL = new Float32Array(totalSamples);
    const dryR = new Float32Array(totalSamples);
    const revInL = new Float32Array(totalSamples);
    const revInR = new Float32Array(totalSamples);

    // 1. Lush Deep-Ocean Current Bed + Breathing Pelagic Harmonic Pad (D2, A2, D3, F3, A3)
    let seed = 20261123;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed / 0xffffffff) * 2 - 1;
    };

    let lpL1 = 0, lpL2 = 0;
    let lpR1 = 0, lpR2 = 0;
    const twoPi = Math.PI * 2;
    const padFreqs = [73.42, 110.0, 146.83, 174.61, 220.0];
    const padAmps = [0.115, 0.072, 0.052, 0.032, 0.024];

    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      // Smooth cinema fade-in (0.45s) and fade-out (0.85s)
      const fadeIn = Math.min(1.0, t / 0.45);
      const fadeOut = Math.min(1.0, (durationSec - t) / 0.85);
      const masterEnv = fadeIn * fadeOut;

      // Deep ocean rolling current brown-filtered stereo bed
      const cutMod = 0.015 + 0.012 * Math.sin(twoPi * 0.12 * t);
      const nL = rand();
      const nR = rand();
      lpL1 += cutMod * (nL - lpL1);
      lpL2 += (cutMod * 0.85) * (lpL1 - lpL2);
      lpR1 += cutMod * (nR - lpR1);
      lpR2 += (cutMod * 0.85) * (lpR1 - lpR2);

      // Slow breathing pelagic underwater pad chord (hypnotic D-minor / Dorian ocean atmosphere)
      let padL = 0;
      let padR = 0;
      for (let p = 0; p < padFreqs.length; p++) {
        const swell = 0.58 + 0.42 * Math.sin(twoPi * (0.07 + p * 0.027) * t + p * 1.1);
        const detune = p % 2 === 0 ? 1.0018 : 0.9984;
        const sL = Math.sin(twoPi * padFreqs[p] * t + 0.3 * Math.sin(twoPi * 0.14 * t + p));
        const sR = Math.sin(twoPi * padFreqs[p] * detune * t + 0.3 * Math.cos(twoPi * 0.13 * t + p));
        padL += sL * padAmps[p] * swell;
        padR += sR * padAmps[p] * swell;
      }

      const bedL = (lpL2 * 1.45 + padL) * masterEnv;
      const bedR = (lpR2 * 1.45 + padR) * masterEnv;
      dryL[i] += bedL;
      dryR[i] += bedR;
      revInL[i] += padL * 0.45 * masterEnv;
      revInR[i] += padR * 0.45 * masterEnv;
    }

    // Helper for equal-power stereo panning
    const addSample = (idx: number, val: number, pan: number, revSend: number) => {
      if (idx < 0 || idx >= totalSamples) return;
      const p = Math.max(-1, Math.min(1, pan));
      const gL = Math.cos((p + 1) * Math.PI * 0.25);
      const gR = Math.sin((p + 1) * Math.PI * 0.25);
      dryL[idx] += val * gL;
      dryR[idx] += val * gR;
      revInL[idx] += val * gL * revSend;
      revInR[idx] += val * gR * revSend;
    };

    // 2. Synthesize EVERY logged event with millisecond sample accuracy
    for (const ev of this.eventLog) {
      const startSample = Math.floor(ev.t * sampleRate);
      if (startSample >= totalSamples) continue;

      if (ev.voice === 'sonar') {
        // Crystalline submarine sonar ping + deep pressure sub-thump + 3 stereo ping-pong echoes!
        const echoes = [
          { offset: 0.0, gain: 1.0, pan: ev.pan, pitch: 1.0 },
          { offset: 0.30, gain: 0.48, pan: -ev.pan * 0.75 - 0.38, pitch: 0.997 },
          { offset: 0.64, gain: 0.25, pan: ev.pan * 0.65 + 0.32, pitch: 0.994 },
          { offset: 1.00, gain: 0.13, pan: -ev.pan * 0.5 - 0.22, pitch: 0.991 },
        ];
        for (const ec of echoes) {
          const s0 = startSample + Math.floor(ec.offset * sampleRate);
          const len = Math.floor(1.85 * sampleRate);
          let ph1 = 0, ph2 = 0, phSub = 0;
          for (let k = 0; k < len; k++) {
            const idx = s0 + k;
            if (idx >= totalSamples) break;
            const lt = k / sampleRate;
            const atk = Math.min(1.0, lt / 0.008);
            const envPing = atk * Math.exp(-lt * 2.45);
            const envSub = Math.min(1.0, lt / 0.022) * Math.exp(-lt * 4.4);
            const f = ev.freq * ec.pitch * (1.0 - 0.008 * Math.min(1, lt));
            ph1 += (twoPi * f) / sampleRate;
            ph2 += (twoPi * f * 2.004) / sampleRate;
            const fSub = 146.83 * Math.exp(-lt * 0.75);
            phSub += (twoPi * fSub) / sampleRate;

            let sig = (Math.sin(ph1) * 0.78 + Math.sin(ph2) * 0.16 * Math.exp(-lt * 5.0)) * envPing;
            if (ec.offset === 0) {
              sig += Math.sin(phSub) * 0.55 * envSub;
            }
            addSample(idx, sig * 0.38 * ev.velocity * ec.gain, ec.pan, 0.95);
          }
        }
      } else if (ev.voice === 'whale') {
        // Ethereal Humpback Whale Song: expressive multi-harmonic formant pitch glide!
        const dur = Math.max(1.8, ev.duration);
        const len = Math.floor(dur * sampleRate);
        let ph = 0;
        // 2-pole resonant formant state-variable filter state
        let bpLow = 0;
        let bpBand = 0;

        for (let k = 0; k < len; k++) {
          const idx = startSample + k;
          if (idx >= totalSamples) break;
          const lt = k / sampleRate;
          const u = lt / dur;

          // Authentic humpback rising-arch-and-sigh melodic pitch contour
          let pitchMult: number;
          if (u < 0.36) {
            const m = u / 0.36;
            pitchMult = 0.84 + 0.66 * Math.sin(m * Math.PI * 0.5);
          } else if (u < 0.68) {
            const m = (u - 0.36) / 0.32;
            pitchMult = 1.50 - 0.22 * m + 0.06 * Math.sin(m * Math.PI);
          } else {
            const m = (u - 0.68) / 0.32;
            pitchMult = 1.28 - 0.54 * Math.pow(m, 1.35);
          }
          const vib = 1.0 + 0.018 * Math.sin(twoPi * 4.4 * lt);
          const f = ev.freq * pitchMult * vib;
          ph += (twoPi * f) / sampleRate;

          // Rich vocal source (fundamental + warm harmonics)
          const src =
            Math.sin(ph) * 0.58 +
            Math.sin(ph * 2.0) * 0.36 +
            Math.sin(ph * 3.0) * 0.22 +
            Math.sin(ph * 4.0) * 0.11;

          // Sweeping underwater formant bandpass filter
          const formantFreq = Math.min(2200, f * (2.15 + 0.85 * Math.sin(u * Math.PI)));
          const fCoef = 2.0 * Math.sin((Math.PI * formantFreq) / sampleRate);
          const damp = 0.28;
          const hp = src - bpLow - damp * bpBand;
          bpBand += fCoef * hp;
          bpLow += fCoef * bpBand;

          const env = Math.sin(Math.pow(u, 0.72) * Math.PI);
          const whaleSig = (bpBand * 0.75 + Math.sin(ph) * 0.28) * env * 0.34 * ev.velocity;
          addSample(idx, whaleSig, ev.pan, 1.15);
        }
      } else if (ev.voice === 'chime') {
        // Delicate glassy bioluminescent jellyfish harmonic chime
        const dur = Math.max(0.9, ev.duration);
        const len = Math.floor(dur * sampleRate);
        let ph1 = 0, ph2 = 0, ph3 = 0;
        for (let k = 0; k < len; k++) {
          const idx = startSample + k;
          if (idx >= totalSamples) break;
          const lt = k / sampleRate;
          const atk = Math.min(1.0, lt / 0.018);
          const env = atk * Math.exp(-lt * 2.85);
          const shimmer = 1.0 + 0.002 * Math.sin(twoPi * 5.2 * lt);
          ph1 += (twoPi * ev.freq * shimmer) / sampleRate;
          ph2 += (twoPi * ev.freq * 2.0) / sampleRate;
          ph3 += (twoPi * ev.freq * 3.01) / sampleRate;
          const sig =
            (Math.sin(ph1) * 0.72 +
              Math.sin(ph2) * 0.22 * Math.exp(-lt * 4.5) +
              Math.sin(ph3) * 0.08 * Math.exp(-lt * 7.0)) *
            env *
            0.22 *
            ev.velocity;
          addSample(idx, sig, ev.pan, 0.88);
        }
      } else if (ev.voice === 'bubble') {
        // Authentic upward-chirp rising water bubble micro-pop
        const dur = Math.max(0.04, ev.duration);
        const len = Math.floor(dur * sampleRate);
        let ph = 0;
        for (let k = 0; k < len; k++) {
          const idx = startSample + k;
          if (idx >= totalSamples) break;
          const lt = k / sampleRate;
          const u = lt / dur;
          const f = ev.freq * Math.pow(2.35, u);
          ph += (twoPi * f) / sampleRate;
          const env = Math.sin(u * Math.PI) * Math.exp(-u * 1.4);
          const sig = Math.sin(ph) * env * 0.14 * ev.velocity;
          addSample(idx, sig, ev.pan, 0.55);
        }
      }
    }

    // 3. Lush 6-Line Stereo Underwater Cavern Reverb (damped comb bank with stereo cross-feed)
    const delaysL = [1687, 2131, 2677, 3299, 4057, 4933];
    const delaysR = [1741, 2213, 2749, 3389, 4159, 5021];
    const bufsL = delaysL.map((d) => new Float32Array(d));
    const bufsR = delaysR.map((d) => new Float32Array(d));
    const ptrL = new Int32Array(6);
    const ptrR = new Int32Array(6);
    const dampL = new Float32Array(6);
    const dampR = new Float32Array(6);

    const outL = new Float32Array(totalSamples);
    const outR = new Float32Array(totalSamples);

    const feedback = 0.79;
    const hfDamp = 0.34;

    for (let i = 0; i < totalSamples; i++) {
      const inL = revInL[i];
      const inR = revInR[i];
      let sumL = 0;
      let sumR = 0;

      for (let c = 0; c < 6; c++) {
        const bL = bufsL[c];
        const bR = bufsR[c];
        const pL = ptrL[c];
        const pR = ptrR[c];

        const tapL = bL[pL];
        const tapR = bR[pR];
        // Underwater high-frequency absorption lowpass inside feedback loop
        dampL[c] = dampL[c] * hfDamp + tapL * (1.0 - hfDamp);
        dampR[c] = dampR[c] * hfDamp + tapR * (1.0 - hfDamp);

        // Gentle stereo diffusion cross-feed
        bL[pL] = inL + (dampL[c] * 0.88 + dampR[c] * 0.12) * feedback;
        bR[pR] = inR + (dampR[c] * 0.88 + dampL[c] * 0.12) * feedback;

        ptrL[c] = (pL + 1) % bL.length;
        ptrR[c] = (pR + 1) % bR.length;

        sumL += tapL;
        sumR += tapR;
      }

      outL[i] = dryL[i] + sumL * 0.22;
      outR[i] = dryR[i] + sumR * 0.22;
    }

    // 4. Master normalization with soft-knee limiter targeting crisp Peak ~0.86 (zero clipping!)
    let peak = 0.001;
    for (let i = 0; i < totalSamples; i++) {
      const aL = Math.abs(outL[i]);
      const aR = Math.abs(outR[i]);
      if (aL > peak) peak = aL;
      if (aR > peak) peak = aR;
    }
    const targetPeak = 0.86;
    const gain = targetPeak / peak;

    // 5. Encode Standard 44.1kHz 16-bit Stereo PCM RIFF WAV -> Base64
    const dataBytes = totalSamples * 4;
    const buffer = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buffer);
    const writeStr = (off: number, str: string) => {
      for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataBytes, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true); // PCM chunk size
    view.setUint16(20, 1, true);  // PCM format
    view.setUint16(22, 2, true);  // Stereo
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 4, true); // Byte rate
    view.setUint16(32, 4, true);  // Block align
    view.setUint16(34, 16, true); // Bits per sample
    writeStr(36, 'data');
    view.setUint32(40, dataBytes, true);

    let offset = 44;
    for (let i = 0; i < totalSamples; i++) {
      const sL = Math.tanh(outL[i] * gain * 1.05) * 0.94;
      const sR = Math.tanh(outR[i] * gain * 1.05) * 0.94;
      view.setInt16(offset, Math.max(-32767, Math.min(32767, Math.round(sL * 32767))), true);
      view.setInt16(offset + 2, Math.max(-32767, Math.min(32767, Math.round(sR * 32767))), true);
      offset += 4;
    }

    // Fast chunked Uint8Array -> Base64 encoding (safe for large ~4.2MB buffers without stack overflow)
    const bytes = new Uint8Array(buffer);
    const chunks: string[] = [];
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      chunks.push(String.fromCharCode(...bytes.subarray(i, Math.min(i + chunkSize, bytes.length))));
    }
    return btoa(chunks.join(''));
  }
}
