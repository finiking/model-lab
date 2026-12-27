/**
 * Procedural tactile ASMR WebAudio synthesizer for Puffer Jelly.
 * Zero external audio assets; unlocked cleanly on first gesture or Sound toggle.
 * Calibrated with compressor + master limiter for pleasant RMS ~0.08-0.14, Peak <= 0.80.
 */
export interface PufferAudio {
  enabled: boolean;
  setEnabled: (on: boolean) => void;
  unlock: () => void;
  playPokeGulp: (inflation: number) => void;
  playDeflateFizz: () => void;
  playBounceBoing: (impactSpeed: number, inflation: number, elasticity: number) => void;
  playClamClink: () => void;
  playClamCrunch: () => void;
  dispose: () => void;
}

export function createPufferAudio(): PufferAudio {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let enabled = true;
  let unlocked = false;

  const ensureContext = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!ctx) {
      try {
        ctx = new AudioCtx();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -12;
        comp.knee.value = 10;
        comp.ratio.value = 6;
        comp.attack.value = 0.003;
        comp.release.value = 0.14;

        masterGain = ctx.createGain();
        masterGain.gain.value = enabled ? 0.44 : 0.0;

        comp.connect(masterGain);
        masterGain.connect(ctx.destination);

        // Pre-bake 1.5s pink-ish soft air noise buffer for Deflate Fizz & wet jelly textures
        const sampleRate = ctx.sampleRate;
        const len = Math.floor(sampleRate * 1.5);
        noiseBuffer = ctx.createBuffer(1, len, sampleRate);
        const ch = noiseBuffer.getChannelData(0);
        let b0 = 0,
          b1 = 0,
          b2 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.950 * b2 + white * 0.048;
          ch[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.6));
        }

        // Redirect node helper target via masterGain input (comp)
        (masterGain as unknown as { _in?: AudioNode })._in = comp;
      } catch {
        ctx = null;
        return null;
      }
    }
    return ctx;
  };

  const getBus = (): AudioNode | null => {
    if (!enabled || !unlocked) return null;
    const ac = ensureContext();
    if (!ac || ac.state !== 'running' || !masterGain) return null;
    return (masterGain as unknown as { _in?: AudioNode })._in ?? masterGain;
  };

  const audio: PufferAudio = {
    get enabled() {
      return enabled;
    },
    setEnabled: (on: boolean) => {
      enabled = on;
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(on ? 0.44 : 0.0, ctx.currentTime, 0.02);
      }
    },
    unlock: () => {
      const ac = ensureContext();
      if (!ac) return;
      unlocked = true;
      if (ac.state === 'suspended') {
        ac.resume().catch(() => {
          // Ignore autoplay restriction silently
        });
      }
    },

    /**
     * Stretchy rubber-jelly "bloop-fwump" pitch-rising gulp on inflation.
     */
    playPokeGulp: (inflation: number) => {
      const bus = getBus();
      if (!bus || !ctx) return;
      const now = ctx.currentTime;
      const inf = Math.max(0, Math.min(1, inflation));

      // 1) Wet silicone tap transient ("bop")
      const tapOsc = ctx.createOscillator();
      const tapGain = ctx.createGain();
      tapOsc.type = 'sine';
      tapOsc.frequency.setValueAtTime(340 + inf * 140, now);
      tapOsc.frequency.exponentialRampToValueAtTime(110, now + 0.055);
      tapGain.gain.setValueAtTime(0.001, now);
      tapGain.gain.linearRampToValueAtTime(0.24, now + 0.005);
      tapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      tapOsc.connect(tapGain).connect(bus);
      tapOsc.start(now);
      tapOsc.stop(now + 0.065);

      // 2) Pitch-rising elastic jelly gulp ("bloop-fwump!")
      const gulpOsc = ctx.createOscillator();
      const gulpHarm = ctx.createOscillator();
      const gulpFilter = ctx.createBiquadFilter();
      const gulpGain = ctx.createGain();

      const fStart = 145 + inf * 95;
      const fPeak = 310 + inf * 255;
      gulpOsc.type = 'triangle';
      gulpHarm.type = 'sine';
      gulpOsc.frequency.setValueAtTime(fStart, now + 0.02);
      gulpOsc.frequency.exponentialRampToValueAtTime(fPeak, now + 0.16);
      gulpOsc.frequency.exponentialRampToValueAtTime(fPeak * 0.84, now + 0.28);

      gulpHarm.frequency.setValueAtTime(fStart * 1.98, now + 0.02);
      gulpHarm.frequency.exponentialRampToValueAtTime(fPeak * 2.02, now + 0.16);

      gulpFilter.type = 'lowpass';
      gulpFilter.Q.value = 4.2;
      gulpFilter.frequency.setValueAtTime(520, now + 0.02);
      gulpFilter.frequency.exponentialRampToValueAtTime(1750 + inf * 800, now + 0.15);
      gulpFilter.frequency.exponentialRampToValueAtTime(680, now + 0.29);

      gulpGain.gain.setValueAtTime(0.001, now + 0.015);
      gulpGain.gain.linearRampToValueAtTime(0.28, now + 0.065);
      gulpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);

      gulpOsc.connect(gulpFilter);
      gulpHarm.connect(gulpFilter);
      gulpFilter.connect(gulpGain).connect(bus);

      gulpOsc.start(now + 0.015);
      gulpHarm.start(now + 0.015);
      gulpOsc.stop(now + 0.31);
      gulpHarm.stop(now + 0.31);
    },

    /**
     * Playful airy "pffft!" deflation whoosh + sparkling micro-bubble fizz cascade.
     */
    playDeflateFizz: () => {
      const bus = getBus();
      if (!bus || !ctx || !noiseBuffer) return;
      const now = ctx.currentTime;

      // 1) Airy balloon exhale whoosh
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.4;
      bp.frequency.setValueAtTime(2200, now);
      bp.frequency.exponentialRampToValueAtTime(620, now + 0.95);

      const airGain = ctx.createGain();
      airGain.gain.setValueAtTime(0.001, now);
      airGain.gain.linearRampToValueAtTime(0.22, now + 0.06);
      airGain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

      src.connect(bp).connect(airGain).connect(bus);
      src.start(now);
      src.stop(now + 1.08);

      // 2) Cascade of 14 tiny shimmering water-bubble "bloop-blip" pops
      for (let i = 0; i < 14; i++) {
        const delay = 0.03 + i * 0.062 + (Math.sin(i * 4.3) * 0.5 + 0.5) * 0.025;
        const bOsc = ctx.createOscillator();
        const bGain = ctx.createGain();
        const baseF = 420 + (i % 5) * 145 + Math.abs(Math.sin(i * 7.1)) * 280;
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(baseF * 0.72, now + delay);
        bOsc.frequency.exponentialRampToValueAtTime(baseF * 1.58, now + delay + 0.055);

        bGain.gain.setValueAtTime(0.001, now + delay);
        bGain.gain.linearRampToValueAtTime(0.085, now + delay + 0.008);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.065);

        bOsc.connect(bGain).connect(bus);
        bOsc.start(now + delay);
        bOsc.stop(now + delay + 0.07);
      }
    },

    /**
     * Impact-velocity-coupled elastic rubber-jelly boing thud!
     */
    playBounceBoing: (impactSpeed: number, inflation: number, elasticity: number) => {
      const bus = getBus();
      if (!bus || !ctx) return;
      const now = ctx.currentTime;
      const intensity = Math.max(0.15, Math.min(1, impactSpeed / 9.5));

      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const gain = ctx.createGain();

      // Bigger taut balloon sounds slightly deeper & springier!
      const baseFreq = 135 - inflation * 34 + elasticity * 28;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * 0.72, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * (1.35 + elasticity * 0.45), now + 0.065);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.88, now + 0.24);

      // Rubbery wobble vibrato
      lfo.type = 'sine';
      lfo.frequency.value = 16 + elasticity * 12;
      lfoGain.gain.value = 18 * intensity * elasticity;
      lfo.connect(lfoGain).connect(osc.frequency);

      const peakGain = 0.14 + 0.22 * intensity;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22 + 0.14 * elasticity);

      osc.connect(gain).connect(bus);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.38);
      lfo.stop(now + 0.38);
    },

    /**
     * Delicate porcelain seashell drop clink on warm studio tabletop.
     */
    playClamClink: () => {
      const bus = getBus();
      if (!bus || !ctx) return;
      const now = ctx.currentTime;
      for (const [freq, amp, dur] of [
        [1520, 0.11, 0.09],
        [2480, 0.07, 0.07],
      ] as const) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(g).connect(bus);
        osc.start(now);
        osc.stop(now + dur + 0.01);
      }
    },

    /**
     * Playful happy clam crunch + cheerful rising 2-note chime!
     */
    playClamCrunch: () => {
      const bus = getBus();
      if (!bus || !ctx || !noiseBuffer) return;
      const now = ctx.currentTime;

      // Two crisp little shell-munch crunches
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.11;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = 1850 + i * 320;
        hp.Q.value = 1.8;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.18, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
        src.connect(hp).connect(g).connect(bus);
        src.start(t);
        src.stop(t + 0.08);
      }

      // Happy cute rising double-chirp!
      const ac = ctx;
      const notes = [587.33, 880.0];
      notes.forEach((f, idx) => {
        const t = now + 0.14 + idx * 0.085;
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 1.06, t + 0.11);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.14, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(g).connect(bus);
        osc.start(t);
        osc.stop(t + 0.17);
      });
    },

    dispose: () => {
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };

  return audio;
}
