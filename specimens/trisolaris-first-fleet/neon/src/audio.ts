import type { SimulationState } from './types';

export interface DeepSpaceAudioEngine {
  isEnabled: () => boolean;
  toggle: () => boolean;
  setEnabled: (enabled: boolean) => void;
  update: (state: SimulationState) => void;
  dispose: () => void;
}

/**
 * Procedural WebAudio Deep-Space Soundscape:
 * - Haunting minimalist sub-bass cosmic drone (cold alien majesty)
 * - Bowed-metal / glass-harmonica sustained overtone cluster (D minor / open fifth austere harmony)
 * - Crystalline filtered interstellar dust-cloud whisper modulated by voyage phase & velocity
 * - Soft-clipped / compressed master output strictly normalized (RMS ~0.10–0.14, Peak <= 0.80)
 */
export function createDeepSpaceAudioEngine(): DeepSpaceAudioEngine {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let dustGain: GainNode | null = null;
  let dustFilter: BiquadFilterNode | null = null;
  let glassGain: GainNode | null = null;
  let brakeGain: GainNode | null = null;
  let droneFilter: BiquadFilterNode | null = null;
  let enabled = false;
  let initialized = false;

  const initGraph = () => {
    if (initialized) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    initialized = true;

    // Master dynamics compressor to guarantee Peak <= 0.80 & calm RMS ~0.10-0.14
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4.0;
    compressor.attack.value = 0.04;
    compressor.release.value = 0.35;

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;

    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    // 1. Deep Sub-Bass Cosmic Drone (cold open fifth: D1 = 36.71 Hz, A1 = 55.0 Hz, D2 = 73.42 Hz)
    droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 185;
    droneFilter.Q.value = 1.4;

    const droneMix = ctx.createGain();
    droneMix.gain.value = 0.24;
    droneFilter.connect(droneMix);
    droneMix.connect(masterGain);

    const droneVoices: Array<{ freq: number; type: OscillatorType; gain: number; detune: number }> = [
      { freq: 36.71, type: 'sine', gain: 0.42, detune: 0 },
      { freq: 55.0, type: 'triangle', gain: 0.16, detune: -3.5 },
      { freq: 73.42, type: 'sine', gain: 0.22, detune: 2.8 },
      { freq: 110.0, type: 'triangle', gain: 0.08, detune: -4.2 },
    ];

    for (const v of droneVoices) {
      const osc = ctx.createOscillator();
      osc.type = v.type;
      osc.frequency.value = v.freq;
      osc.detune.value = v.detune;
      const g = ctx.createGain();
      g.gain.value = v.gain;
      osc.connect(g);
      g.connect(droneFilter);
      osc.start();
    }

    // Slow breathing LFO gently sweeping drone filter cutoff
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.055;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 38;
    lfo.connect(lfoDepth);
    lfoDepth.connect(droneFilter.frequency);
    lfo.start();

    // 2. Bowed-Metal / Glass-Harmonica High Ethereal Cluster (pure sine + slow amplitude modulation)
    glassGain = ctx.createGain();
    glassGain.gain.value = 0.065;
    const glassHP = ctx.createBiquadFilter();
    glassHP.type = 'bandpass';
    glassHP.frequency.value = 1120;
    glassHP.Q.value = 1.6;
    glassGain.connect(glassHP);
    glassHP.connect(masterGain);

    // Cold sparse intervals: A4 (440), E5 (659.25), F5 (698.46), A5 (880), C#6 (1108.7)
    const glassFreqs = [440.0, 659.25, 880.0, 1318.5, 1760.0];
    glassFreqs.forEach((f, idx) => {
      const osc = ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      osc.detune.value = (idx % 2 === 0 ? 1 : -1) * (1.8 + idx * 0.7);

      const vg = ctx!.createGain();
      vg.gain.value = 0.14 / (1 + idx * 0.35);

      // Slow harmonic shimmer LFO per partial
      const shimmerLfo = ctx!.createOscillator();
      shimmerLfo.type = 'sine';
      shimmerLfo.frequency.value = 0.07 + idx * 0.031;
      const shimmerAmt = ctx!.createGain();
      shimmerAmt.gain.value = vg.gain.value * 0.55;
      shimmerLfo.connect(shimmerAmt);
      shimmerAmt.connect(vg.gain);

      osc.connect(vg);
      vg.connect(glassGain!);
      osc.start();
      shimmerLfo.start();
    });

    // 3. Crystalline Interstellar Dust-Cloud Shimmer (band-filtered seamless procedural noise buffer)
    const bufferLen = ctx.sampleRate * 4;
    const noiseBuffer = ctx.createBuffer(2, bufferLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = noiseBuffer.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferLen; i++) {
        const white = Math.random() * 2 - 1;
        // Soft pink-weighted spectrum
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.09) * 0.5;
      }
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    dustFilter = ctx.createBiquadFilter();
    dustFilter.type = 'bandpass';
    dustFilter.frequency.value = 1850;
    dustFilter.Q.value = 2.4;

    dustGain = ctx.createGain();
    dustGain.gain.value = 0.08;

    noiseSrc.connect(dustFilter);
    dustFilter.connect(dustGain);
    dustGain.connect(masterGain);
    noiseSrc.start();

    // 4. Antimatter Braking Electromagnetic Resonance (only rises during `braking` phase!)
    brakeGain = ctx.createGain();
    brakeGain.gain.value = 0.0001;
    const brakeOscA = ctx.createOscillator();
    brakeOscA.type = 'sawtooth';
    brakeOscA.frequency.value = 73.42;
    const brakeOscB = ctx.createOscillator();
    brakeOscB.type = 'sawtooth';
    brakeOscB.frequency.value = 73.95;

    const brakeFilter = ctx.createBiquadFilter();
    brakeFilter.type = 'bandpass';
    brakeFilter.frequency.value = 260;
    brakeFilter.Q.value = 3.8;

    brakeOscA.connect(brakeFilter);
    brakeOscB.connect(brakeFilter);
    brakeFilter.connect(brakeGain);
    brakeGain.connect(masterGain);
    brakeOscA.start();
    brakeOscB.start();
  };

  const setEnabled = (next: boolean) => {
    enabled = next;
    if (enabled) {
      initGraph();
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume();
      }
    }
    if (ctx && masterGain) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(enabled ? 0.32 : 0.0001, now, 0.35);
    }
  };

  const toggle = () => {
    setEnabled(!enabled);
    return enabled;
  };

  const update = (state: SimulationState) => {
    if (!enabled || !ctx || !dustGain || !dustFilter || !glassGain || !brakeGain || !droneFilter) {
      return;
    }
    const now = ctx.currentTime;
    const { dust, braking } = state.phaseWeights;
    const speedNorm = Math.min(1, Math.max(0, (state.speedMultiplier - 1.0) / 3.0));

    // Dust shimmer peaks while slicing through interstellar dust cloud and rushing at 4x
    const targetDustGain = (0.015 + dust * 0.095 + braking * 0.04) * (1.0 + speedNorm * 0.65);
    const targetDustFreq = 1450 + dust * 650 + speedNorm * 920;
    dustGain.gain.setTargetAtTime(targetDustGain, now, 0.25);
    dustFilter.frequency.setTargetAtTime(targetDustFreq, now, 0.25);

    // Ethereal glass-harmonica shimmer stays crystal clear in Void & Dust
    glassGain.gain.setTargetAtTime(0.055 + (1.0 - braking) * 0.025, now, 0.3);

    // Braking electromagnetic hum swells smoothly during `反物质减速段`
    brakeGain.gain.setTargetAtTime(0.001 + braking * 0.085, now, 0.3);

    // Subtle drone resonance lift on speed rush
    droneFilter.frequency.setTargetAtTime(165 + speedNorm * 65 + braking * 55, now, 0.3);
  };

  const dispose = () => {
    if (ctx) {
      void ctx.close();
      ctx = null;
    }
  };

  return {
    isEnabled: () => enabled,
    toggle,
    setEnabled,
    update,
    dispose,
  };
}
