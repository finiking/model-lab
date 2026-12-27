// A cyclic pentatonic score. Its offline PCM normalization also makes the
// level independent of the host audio device and the simulation frame rate.
export function soundscape() {
  let context: AudioContext | undefined,
    source: AudioBufferSourceNode | undefined,
    level: GainNode | undefined,
    enabled = false;
  let stats = { rms: 0, peak: 0 };
  function score(ctx: AudioContext) {
    const rate = 24000,
      seconds = 48,
      n = rate * seconds,
      b = ctx.createBuffer(2, n, rate),
      l = b.getChannelData(0),
      r = b.getChannelData(1);
    const tau = 2 * Math.PI;
    let seed = 8371,
      low = 0,
      energy = 0;
    const notes = [
      146.832, 184.997, 219.999, 246.942, 293.665, 369.994, 329.628, 219.999,
    ];
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      low = low * 0.986 + (seed / 2147483648) * 0.014;
      const wind = low * (0.027 + 0.015 * Math.sin((t * tau) / 24));
      let bowl = 0,
        keys = 0,
        horn = 0;
      for (let j = 0; j < 4; j++) {
        const a = (t + seconds - j * 12) % seconds,
          f = [109.998, 146.832, 123.471, 164.814][j];
        const env = (1 - Math.exp(-a * 1.8)) * Math.exp(-a * 0.17);
        bowl +=
          env *
          (Math.sin(tau * f * a) * 0.72 +
            0.19 * Math.sin(tau * f * 2.004 * a) * Math.exp(-a * 0.15) +
            0.085 * Math.sin(tau * f * 3.01 * a) * Math.exp(-a * 0.26));
      }
      for (let k = 0; k < 8; k++) {
        const a = (t + seconds - k * 6 - 0.8) % seconds;
        if (a < 8 && a >= 0) {
          const env = (1 - Math.exp(-a * 35)) * Math.exp(-a * 0.8),
            f = notes[k];
          keys +=
            env *
            (Math.sin(tau * f * a) +
              0.36 * Math.sin(tau * f * 1.5 * a) +
              0.17 * Math.sin(tau * f * 2 * a)) *
            0.36;
        }
      }
      const a = (t + 19) % 24;
      if (a < 9)
        horn =
          Math.sin((Math.PI * a) / 9) ** 2 *
          (Math.sin(tau * 73.416 * a) + 0.29 * Math.sin(tau * 146.832 * a)) *
          0.19;
      l[i] = bowl + keys + horn + wind;
      r[i] = bowl * 0.97 + keys * 1.04 + horn * 0.91 - wind;
      energy += l[i] * l[i] + r[i] * r[i];
    }
    let scale = 0.137 / Math.sqrt(energy / (2 * n)),
      pk = 0,
      sum = 0;
    for (let i = 0; i < n; i++) {
      l[i] = 0.82 * Math.tanh((l[i] * scale) / 0.82);
      r[i] = 0.82 * Math.tanh((r[i] * scale) / 0.82);
      sum += l[i] * l[i] + r[i] * r[i];
      pk = Math.max(pk, Math.abs(l[i]), Math.abs(r[i]));
    }
    stats = { rms: Math.sqrt(sum / (2 * n)), peak: pk };
    return b;
  }
  async function toggle() {
    enabled = !enabled;
    if (!context) {
      context = new AudioContext();
      level = context.createGain();
      level.gain.value = 0;
      level.connect(context.destination);
      source = context.createBufferSource();
      source.buffer = score(context);
      source.loop = true;
      source.connect(level);
      source.start();
    }
    await context.resume();
    level!.gain.setTargetAtTime(enabled ? 1 : 0, context.currentTime, 0.14);
    return enabled;
  }
  return {
    toggle,
    get stats() {
      return stats;
    },
    get enabled() {
      return enabled;
    },
  };
}
