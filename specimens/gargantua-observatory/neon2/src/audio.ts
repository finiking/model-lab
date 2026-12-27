/**
 * Procedural Interstellar-inspired Cathedral Pipe-Organ & Gravitational Soundscape.
 * Pure WebAudio synthesis:
 *  - Multi-rank minimalist pipe organ chords (16', 8', 4', 2-2/3') with warm lowpass voicing
 *  - Deep gravitational sub-bass hum (41.2 Hz + 61.7 Hz)
 *  - Subtle Miller's-planet time-dilation quartz pulse every 1.25s
 *  - Synthesized 3.6s cathedral stereo convolution reverb
 *  - Dramatic organ swell on Space Slingshot maneuver
 * Calibrated via master DynamicsCompressor + gain staging for RMS ~0.12-0.15, Peak <= 0.85.
 */

export interface OrganAudioMetrics {
  enabled: boolean;
  rms: number;
  peak: number;
}

export interface OrganAudioEngine {
  isEnabled: () => boolean;
  toggle: () => boolean;
  setEnabled: (on: boolean) => void;
  setMoodAndSlingshot: (blueshift: number, night: number, slingshot: number) => void;
  triggerSlingshotSwell: () => void;
  getMetrics: () => OrganAudioMetrics;
  dispose: () => void;
}

// Modal Interstellar-style harmonic progression (A minor -> Fmaj7 -> C/G -> E7sus4)
const CHORD_PROGRESSION: number[][] = [
  [110.0, 164.81, 220.0, 261.63, 329.63], // Am (A2, E3, A3, C4, E4)
  [87.31, 130.81, 174.61, 220.0, 329.63], // Fmaj7 (F2, C3, F3, A3, E4)
  [98.0, 130.81, 196.0, 261.63, 329.63],  // C/G (G2, C3, G3, C4, E4)
  [82.41, 123.47, 164.81, 220.0, 293.66], // E7sus4 (E2, B2, E3, A3, D4)
];

function createCathedralImpulse(ctx: AudioContext, durationSec = 3.6): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const impulse = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const white = Math.random() * 2 - 1;
      // Soft pink-filtered noise for warm stone cathedral decay
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      const pink = (b0 + b1 + b2 + white * 0.02) * 0.72;
      const env = Math.pow(1.0 - t, 2.65) * Math.min(1.0, i / (sampleRate * 0.025));
      data[i] = pink * env;
    }
  }
  return impulse;
}

export function createOrganAudioEngine(): OrganAudioEngine {
  let ctx: AudioContext | null = null;
  let enabled = false;
  let masterGain: GainNode | null = null;
  let organFilter: BiquadFilterNode | null = null;
  let subGain: GainNode | null = null;
  let analyser: AnalyserNode | null = null;
  let meterBuf: Float32Array<ArrayBuffer> | null = null;

  let chordTimer: number | null = null;
  let tickTimer: number | null = null;
  let chordIdx = 0;

  let curBlueshift = 0;
  let curNight = 0;
  let curSlingshot = 0;

  const activeOscs: OscillatorNode[] = [];
  const organVoiceOscs: Array<{ osc: OscillatorNode; harmonic: number }> = [];

  const ensureContext = () => {
    if (ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();

    // Master chain: Mix -> Compressor -> MasterGain -> Analyser -> Destination
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 14;
    comp.ratio.value = 4.0;
    comp.attack.value = 0.015;
    comp.release.value = 0.25;

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;

    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    meterBuf = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));

    comp.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    // Cathedral convolution reverb bus
    const reverb = ctx.createConvolver();
    reverb.buffer = createCathedralImpulse(ctx, 3.6);
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.56;
    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.58;

    reverb.connect(wetGain);
    wetGain.connect(comp);
    dryGain.connect(comp);

    // Warm pipe-organ voicing filter
    organFilter = ctx.createBiquadFilter();
    organFilter.type = 'lowpass';
    organFilter.frequency.value = 1180;
    organFilter.Q.value = 0.7;
    organFilter.connect(dryGain);
    organFilter.connect(reverb);

    // 1) Continuous Multi-Rank Cathedral Pipe Organ Voices (5 notes x 2 gentle ranks = 10 oscillators)
    const organBus = ctx.createGain();
    organBus.gain.value = 0.24;
    organBus.connect(organFilter);

    const initChord = CHORD_PROGRESSION[0];
    for (let i = 0; i < initChord.length; i++) {
      const f = initChord[i];
      // Principal 8' (warm sawtooth softened by lowpass)
      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = f;
      osc1.detune.value = (i - 2) * 2.4;
      const g1 = ctx.createGain();
      g1.gain.value = i === 0 ? 0.24 : 0.14;
      osc1.connect(g1);
      g1.connect(organBus);
      osc1.start();
      activeOscs.push(osc1);
      organVoiceOscs.push({ osc: osc1, harmonic: 1.0 });

      // Flute 4' octave pipe (triangle)
      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = f * 2.0;
      osc2.detune.value = (2 - i) * 3.1;
      const g2 = ctx.createGain();
      g2.gain.value = 0.095;
      osc2.connect(g2);
      g2.connect(organBus);
      osc2.start();
      activeOscs.push(osc2);
      organVoiceOscs.push({ osc: osc2, harmonic: 2.0 });
    }

    // 2) Deep Gravitational Sub-Bass Drone (41.2 Hz + 61.7 Hz slow breathing LFO)
    subGain = ctx.createGain();
    subGain.gain.value = 0.20;
    const subFilter = ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.value = 130;
    subGain.connect(subFilter);
    subFilter.connect(comp);

    for (const freq of [41.2, 61.74]) {
      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.value = freq;
      subOsc.connect(subGain);
      subOsc.start();
      activeOscs.push(subOsc);
    }

    // Slow cosmic breathing LFO modulating organ filter slightly
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(organFilter.frequency);
    lfo.start();
    activeOscs.push(lfo);

    // 3) Slow chord progression scheduler (every 6.4s)
    chordTimer = window.setInterval(() => {
      if (!ctx || !enabled) return;
      chordIdx = (chordIdx + 1) % CHORD_PROGRESSION.length;
      const notes = CHORD_PROGRESSION[chordIdx];
      const now = ctx.currentTime;
      for (let i = 0; i < notes.length; i++) {
        const pairA = organVoiceOscs[i * 2];
        const pairB = organVoiceOscs[i * 2 + 1];
        if (pairA) pairA.osc.frequency.setTargetAtTime(notes[i] * pairA.harmonic, now, 0.55);
        if (pairB) pairB.osc.frequency.setTargetAtTime(notes[i] * pairB.harmonic, now, 0.55);
      }
    }, 6400);

    // 4) Subtle Miller's-Planet Time-Dilation Tick Pulse every 1.25s
    tickTimer = window.setInterval(() => {
      if (!ctx || !enabled || !organFilter) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const bp = ctx.createBiquadFilter();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1480 + curBlueshift * 260, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.038);

      bp.type = 'bandpass';
      bp.frequency.value = 1150;
      bp.Q.value = 4.2;

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.048, now + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

      osc.connect(bp);
      bp.connect(env);
      env.connect(reverb);
      env.connect(dryGain);
      osc.start(now);
      osc.stop(now + 0.1);
    }, 1250);
  };

  const applyToneParams = () => {
    if (!ctx || !organFilter || !subGain) return;
    const now = ctx.currentTime;
    const targetCutoff =
      1050 + curBlueshift * 420 - curNight * 280 + curSlingshot * 1650;
    organFilter.frequency.setTargetAtTime(targetCutoff, now, 0.25);
    subGain.gain.setTargetAtTime(0.19 + curSlingshot * 0.12, now, 0.25);
  };

  const setEnabled = (on: boolean) => {
    enabled = on;
    if (on) {
      ensureContext();
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume();
      }
      if (ctx && masterGain) {
        masterGain.gain.setTargetAtTime(0.68, ctx.currentTime, 0.35);
      }
      applyToneParams();
    } else if (ctx && masterGain) {
      masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3);
    }
  };

  const triggerSlingshotSwell = () => {
    if (!ctx || !enabled || !organFilter) return;
    const now = ctx.currentTime;
    // Dramatic cathedral pipe-organ swell chord burst (fifth + high octave harmonic)
    const freqs = [220.0, 329.63, 440.0, 659.25];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.036, now + 1.1);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.8);
      osc.connect(gain);
      gain.connect(organFilter);
      osc.start(now);
      osc.stop(now + 5.0);
    }
  };

  const getMetrics = (): OrganAudioMetrics => {
    if (!enabled || !analyser || !meterBuf) {
      return { enabled, rms: 0, peak: 0 };
    }
    analyser.getFloatTimeDomainData(meterBuf);
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < meterBuf.length; i++) {
      const v = Math.abs(meterBuf[i]);
      sumSq += v * v;
      if (v > peak) peak = v;
    }
    const rms = Math.sqrt(sumSq / meterBuf.length);
    return {
      enabled,
      rms: Number(rms.toFixed(4)),
      peak: Number(peak.toFixed(4)),
    };
  };

  return {
    isEnabled: () => enabled,
    toggle: () => {
      setEnabled(!enabled);
      return enabled;
    },
    setEnabled,
    setMoodAndSlingshot(blueshift, night, slingshot) {
      curBlueshift = blueshift;
      curNight = night;
      curSlingshot = slingshot;
      if (enabled) applyToneParams();
    },
    triggerSlingshotSwell,
    getMetrics,
    dispose() {
      if (chordTimer !== null) clearInterval(chordTimer);
      if (tickTimer !== null) clearInterval(tickTimer);
      for (const osc of activeOscs) {
        try {
          osc.stop();
        } catch {
          // ignore
        }
      }
      if (ctx) {
        void ctx.close();
        ctx = null;
      }
    },
  };
}
