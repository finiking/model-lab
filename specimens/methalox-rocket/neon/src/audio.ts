import type { WeatherMode } from './types';

export interface RocketAudioEngine {
  isEnabled: () => boolean;
  toggle: () => boolean;
  setEnabled: (enabled: boolean) => void;
  update: (params: {
    weather: WeatherMode;
    throttle: number;
    rpmRatio: number;
    time: number;
  }) => void;
  triggerIgnitionSurge: () => void;
}

export function createRocketAudio(): RocketAudioEngine {
  let ctx: AudioContext | null = null;
  let enabled = false;

  let masterGain: GainNode | null = null;
  let rumbleGain: GainNode | null = null;
  let rumbleFilter: BiquadFilterNode | null = null;
  let subOsc: OscillatorNode | null = null;
  let subGain: GainNode | null = null;
  let turbineOsc1: OscillatorNode | null = null;
  let turbineOsc2: OscillatorNode | null = null;
  let turbineGain: GainNode | null = null;
  let cryoGain: GainNode | null = null;
  let padGain: GainNode | null = null;

  const initContext = () => {
    if (ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AudioCtx();

    // Master limiter chain -> keeps RMS ~0.12-0.15 and Peak <= 0.85
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.015;
    compressor.release.value = 0.18;

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0;
    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    // 1. Warm Brown-Noise Static-Fire Sub-Bass Rocket Rumble (4s seamless buffer)
    const bufferLen = ctx.sampleRate * 4;
    const brownBuffer = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
    const data = brownBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.028 * white) / 1.028;
      data[i] = Math.max(-1, Math.min(1, last * 2.8));
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = brownBuffer;
    noiseSrc.loop = true;

    const lp1 = ctx.createBiquadFilter();
    lp1.type = 'lowpass';
    lp1.frequency.value = 135;
    lp1.Q.value = 0.8;

    rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 185;
    rumbleFilter.Q.value = 1.1;

    rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.0;

    noiseSrc.connect(lp1);
    lp1.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(masterGain);
    noiseSrc.start();

    // Warm sub-bass body harmonic (44 Hz sine)
    subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.value = 44;
    subGain = ctx.createGain();
    subGain.gain.value = 0.0;
    subOsc.connect(subGain);
    subGain.connect(masterGain);
    subOsc.start();

    // 2. Crisp Subtle High-Speed Dual Turbopump Whine Harmonic
    turbineOsc1 = ctx.createOscillator();
    turbineOsc1.type = 'sine';
    turbineOsc1.frequency.value = 340;
    turbineOsc2 = ctx.createOscillator();
    turbineOsc2.type = 'triangle';
    turbineOsc2.frequency.value = 512;

    const turbLp = ctx.createBiquadFilter();
    turbLp.type = 'bandpass';
    turbLp.frequency.value = 440;
    turbLp.Q.value = 1.8;

    turbineGain = ctx.createGain();
    turbineGain.gain.value = 0.0;

    turbineOsc1.connect(turbLp);
    turbineOsc2.connect(turbLp);
    turbLp.connect(turbineGain);
    turbineGain.connect(masterGain);
    turbineOsc1.start();
    turbineOsc2.start();

    // 3. Cryogenic LOX/CH4 Valve Hiss (band-passed airy mist)
    const hissBuffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const hData = hissBuffer.getChannelData(0);
    for (let i = 0; i < hData.length; i++) {
      hData[i] = (Math.random() * 2 - 1) * 0.45;
    }
    const hissSrc = ctx.createBufferSource();
    hissSrc.buffer = hissBuffer;
    hissSrc.loop = true;

    const hissBp = ctx.createBiquadFilter();
    hissBp.type = 'bandpass';
    hissBp.frequency.value = 2400;
    hissBp.Q.value = 0.9;

    cryoGain = ctx.createGain();
    cryoGain.gain.value = 0.0;
    hissSrc.connect(hissBp);
    hissBp.connect(cryoGain);
    cryoGain.connect(masterGain);
    hissSrc.start();

    // 4. Refined Cinematic Low-Brass / Felt-Piano Harmonic Pad (D2, A2, F3, C4)
    padGain = ctx.createGain();
    padGain.gain.value = 0.0;
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 420;
    padFilter.connect(padGain);
    padGain.connect(masterGain);

    for (const freq of [73.42, 110.0, 174.61, 261.63]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = freq < 120 ? 0.032 : 0.014;
      osc.connect(g);
      g.connect(padFilter);
      osc.start();
    }
  };

  const setEnabled = (next: boolean) => {
    enabled = next;
    if (enabled) {
      initContext();
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume();
      }
      if (ctx && masterGain) {
        masterGain.gain.setTargetAtTime(0.32, ctx.currentTime, 0.18);
      }
    } else if (ctx && masterGain) {
      masterGain.gain.setTargetAtTime(0.0, ctx.currentTime, 0.14);
    }
  };

  const toggle = () => {
    setEnabled(!enabled);
    return enabled;
  };

  const triggerIgnitionSurge = () => {
    if (!enabled || !ctx || !rumbleFilter || !subGain) return;
    const now = ctx.currentTime;
    rumbleFilter.frequency.cancelScheduledValues(now);
    rumbleFilter.frequency.setValueAtTime(110, now);
    rumbleFilter.frequency.exponentialRampToValueAtTime(280, now + 0.55);
    rumbleFilter.frequency.exponentialRampToValueAtTime(195, now + 1.8);

    subGain.gain.cancelScheduledValues(now);
    subGain.gain.setValueAtTime(0.08, now);
    subGain.gain.linearRampToValueAtTime(0.22, now + 0.4);
    subGain.gain.linearRampToValueAtTime(0.14, now + 1.6);
  };

  const update: RocketAudioEngine['update'] = ({ weather, throttle, rpmRatio, time }) => {
    if (!enabled || !ctx || !rumbleGain || !rumbleFilter || !subGain || !turbineGain || !cryoGain || !padGain || !turbineOsc1 || !turbineOsc2) {
      return;
    }
    const now = ctx.currentTime;
    const isChill = weather === 'chilldown';
    const fireLevel = isChill ? 0.0 : Math.min(throttle, 1.15);

    const targetRumble = fireLevel * 0.42;
    const targetSub = fireLevel * 0.14;
    const targetTurbine = (isChill ? 0.015 : 0.036) * Math.max(rpmRatio, 0.15);
    const targetCryo = isChill ? 0.068 : 0.014;
    const padPulse = 0.075 + 0.02 * Math.sin(time * 0.75);

    rumbleGain.gain.setTargetAtTime(targetRumble, now, 0.12);
    rumbleFilter.frequency.setTargetAtTime(120 + fireLevel * 110, now, 0.15);
    subGain.gain.setTargetAtTime(targetSub, now, 0.12);
    turbineGain.gain.setTargetAtTime(targetTurbine, now, 0.12);
    turbineOsc1.frequency.setTargetAtTime(190 + rpmRatio * 230, now, 0.15);
    turbineOsc2.frequency.setTargetAtTime(285 + rpmRatio * 345, now, 0.15);
    cryoGain.gain.setTargetAtTime(targetCryo, now, 0.15);
    padGain.gain.setTargetAtTime(padPulse, now, 0.2);
  };

  return {
    isEnabled: () => enabled,
    toggle,
    setEnabled,
    update,
    triggerIgnitionSurge,
  };
}
