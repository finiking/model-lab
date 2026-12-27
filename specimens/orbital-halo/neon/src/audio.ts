import { MoodId } from './types';

export interface SoundscapeController {
  readonly active: boolean;
  toggle: () => Promise<boolean>;
  setEnabled: (enabled: boolean) => Promise<boolean>;
  update: (params: {
    mood: MoodId;
    totality: number;
    spaceBlend: number;
    spireProximity: number;
  }) => void;
  dispose: () => void;
}

function createReverbImpulse(ctx: AudioContext, durationSec = 4.2, decay = 2.6): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, length, sampleRate);

  let seed = 13379;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 4294967296) * 2 - 1;
  };

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.pow(1 - t, decay);
      // Warm cathedral low-pass tail
      const white = rand();
      lp = lp * 0.72 + white * 0.28;
      // Subtle early reflections in first 120ms
      const early = i < sampleRate * 0.12 && i % 791 === 0 ? 0.55 : 0;
      data[i] = (lp * 0.65 + early) * env;
    }
  }
  return buffer;
}

function createPinkNoiseBuffer(ctx: AudioContext, seconds = 6.0): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  let seed = 90421;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 4294967296) * 2 - 1;
  };

  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = rand();
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
    }
  }
  return buffer;
}

export function createSoundscape(): SoundscapeController {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let choirGain: GainNode | null = null;
  let windGain: GainNode | null = null;
  let windFilter: BiquadFilterNode | null = null;
  let spireGain: GainNode | null = null;
  let spireShimmerGain: GainNode | null = null;
  let enabled = false;
  let initialized = false;

  const initGraph = () => {
    if (initialized) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    initialized = true;

    // Master dynamics calibrated strictly to RMS ~0.12-0.15, Peak <= 0.82
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4.5;
    compressor.attack.value = 0.025;
    compressor.release.value = 0.32;

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    // Cathedral Convolver Reverb bus
    const reverb = ctx.createConvolver();
    reverb.buffer = createReverbImpulse(ctx, 4.4, 2.5);
    const reverbWet = ctx.createGain();
    reverbWet.gain.value = 0.58;
    reverb.connect(reverbWet);
    reverbWet.connect(masterGain);

    // 1. Ethereal Cathedral Choir-Pad Harmonic Synth (D Dorian reverent open voicing: D2, A2, D3, E3, A3, F#4)
    const choirBus = ctx.createGain();
    choirBus.gain.value = 1.0;

    // Parallel vocal vowel formant filters ("Oo" -> "Ah" gentle morph)
    const formantA = ctx.createBiquadFilter();
    formantA.type = 'bandpass';
    formantA.frequency.value = 460;
    formantA.Q.value = 3.2;

    const formantB = ctx.createBiquadFilter();
    formantB.type = 'bandpass';
    formantB.frequency.value = 1040;
    formantB.Q.value = 4.0;

    const choirLP = ctx.createBiquadFilter();
    choirLP.type = 'lowpass';
    choirLP.frequency.value = 2100;

    choirGain = ctx.createGain();
    choirGain.gain.value = 0.24;

    choirBus.connect(formantA);
    choirBus.connect(formantB);
    formantA.connect(choirLP);
    formantB.connect(choirLP);
    choirLP.connect(choirGain);
    choirGain.connect(masterGain);
    choirGain.connect(reverb);

    // Gentle formant morphing LFO
    const formantLfo = ctx.createOscillator();
    formantLfo.type = 'sine';
    formantLfo.frequency.value = 0.065;
    const formantLfoGain = ctx.createGain();
    formantLfoGain.gain.value = 135;
    formantLfo.connect(formantLfoGain);
    formantLfoGain.connect(formantA.frequency);
    formantLfo.start();

    const choirNotes: Array<{ freq: number; detune: number; amp: number; type: OscillatorType }> = [
      { freq: 73.42, detune: -3, amp: 0.24, type: 'triangle' },  // D2
      { freq: 73.42, detune: +3.5, amp: 0.20, type: 'sine' },
      { freq: 110.0, detune: -4, amp: 0.19, type: 'triangle' },  // A2
      { freq: 146.83, detune: +4.5, amp: 0.18, type: 'sawtooth' }, // D3 warm choir harmonic
      { freq: 164.81, detune: -3.2, amp: 0.12, type: 'triangle' }, // E3 suspended wonder
      { freq: 220.0, detune: +2.8, amp: 0.14, type: 'triangle' },  // A3
      { freq: 293.66, detune: -5.0, amp: 0.09, type: 'sine' },     // D4
      { freq: 329.63, detune: +4.2, amp: 0.06, type: 'sine' },     // E4 ethereal halo shimmer
    ];

    for (const n of choirNotes) {
      const osc = ctx.createOscillator();
      osc.type = n.type;
      osc.frequency.value = n.freq;
      osc.detune.value = n.detune;
      const g = ctx.createGain();
      g.gain.value = n.amp;
      osc.connect(g);
      g.connect(choirBus);
      osc.start();
    }

    // 2. Gentle Alpine Highland Fjord Wind
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = createPinkNoiseBuffer(ctx, 7.0);
    windSrc.loop = true;

    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 380;
    windFilter.Q.value = 1.45;

    const windLfo = ctx.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.09;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 165;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start();

    windGain = ctx.createGain();
    windGain.gain.value = 0.11;

    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);
    windGain.connect(reverb);
    windSrc.start();

    // 3. Deep Resonant Forerunner Spire Beam Harmonic Hum
    spireGain = ctx.createGain();
    spireGain.gain.value = 0.09;
    spireGain.connect(masterGain);
    spireGain.connect(reverb);

    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.value = 55.0; // Deep A1 structural resonance
    const subG = ctx.createGain();
    subG.gain.value = 0.42;
    subOsc.connect(subG);
    subG.connect(spireGain);
    subOsc.start();

    const fifthOsc = ctx.createOscillator();
    fifthOsc.type = 'triangle';
    fifthOsc.frequency.value = 110.0;
    const fifthFilter = ctx.createBiquadFilter();
    fifthFilter.type = 'lowpass';
    fifthFilter.frequency.value = 280;
    const fifthG = ctx.createGain();
    fifthG.gain.value = 0.24;
    fifthOsc.connect(fifthFilter);
    fifthFilter.connect(fifthG);
    fifthG.connect(spireGain);
    fifthOsc.start();

    // Crystalline sapphire harmonic shimmer near beams / during eclipse
    spireShimmerGain = ctx.createGain();
    spireShimmerGain.gain.value = 0.025;
    const shimOsc = ctx.createOscillator();
    shimOsc.type = 'sine';
    shimOsc.frequency.value = 440.0;
    shimOsc.connect(spireShimmerGain);
    spireShimmerGain.connect(reverb);
    shimOsc.start();
  };

  const setEnabled = async (next: boolean): Promise<boolean> => {
    enabled = next;
    if (enabled) {
      initGraph();
      if (ctx && ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (ctx && masterGain) {
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setTargetAtTime(0.32, now, 0.35);
      }
    } else if (ctx && masterGain) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(0.0001, now, 0.22);
    }
    return enabled;
  };

  const toggle = async (): Promise<boolean> => setEnabled(!enabled);

  const update = ({
    mood,
    totality,
    spaceBlend,
    spireProximity,
  }: {
    mood: MoodId;
    totality: number;
    spaceBlend: number;
    spireProximity: number;
  }) => {
    if (!ctx || !enabled || !choirGain || !windGain || !windFilter || !spireGain || !spireShimmerGain) {
      return;
    }
    const now = ctx.currentTime;
    const eclipseBoost = Math.max(totality, mood === 'eclipse' ? 0.85 : 0);
    const nightSoft = mood === 'night' ? 0.15 : 0;

    // Cathedral choir swells gently in Orbital space and during Eclipse totality
    const targetChoir = 0.20 + spaceBlend * 0.07 + eclipseBoost * 0.09 + nightSoft * 0.05;
    choirGain.gain.setTargetAtTime(targetChoir, now, 0.35);

    // Highland wind fades smoothly to cosmic silence in Orbital view
    const targetWind = (0.12 - nightSoft * 0.03 + eclipseBoost * 0.04) * (1.0 - spaceBlend * 0.94);
    windGain.gain.setTargetAtTime(Math.max(0.002, targetWind), now, 0.3);
    windFilter.frequency.setTargetAtTime(340 + eclipseBoost * 160, now, 0.35);

    // Forerunner spire resonant hum swells near the towers & during Eclipse surge
    const targetSpire = (0.045 + spireProximity * 0.14 + eclipseBoost * 0.11) * (1.0 - spaceBlend * 0.45);
    spireGain.gain.setTargetAtTime(targetSpire, now, 0.25);

    const targetShimmer = (0.012 + spireProximity * 0.04 + eclipseBoost * 0.055) * (1.0 - spaceBlend * 0.25);
    spireShimmerGain.gain.setTargetAtTime(targetShimmer, now, 0.25);
  };

  const dispose = () => {
    if (ctx) {
      void ctx.close();
      ctx = null;
    }
    initialized = false;
    enabled = false;
  };

  return {
    get active() {
      return enabled;
    },
    toggle,
    setEnabled,
    update,
    dispose,
  };
}
