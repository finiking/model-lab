// All sounds are generated locally at the first sound-button gesture.
const rate = 24000,
  tau = 2 * Math.PI
const { exp, sin } = Math
let seed = 761
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
function synth(seconds: number) {
  const pcm = new Float32Array(seconds * rate)
  function layer(start: number, len: number, fn: (t: number) => number) {
    let offset = Math.round(start * rate)
    for (let j = 0; j < len * rate; j++) pcm[(offset + j) % pcm.length] += fn(j / rate)
  }
  function tone(at: number, f: number, amp: number, decay: number, rise = 0.006, drift = 0) {
    layer(
      at,
      Math.min(decay * 7, seconds),
      (t) => amp * (1 - exp(-t / rise)) * exp(-t / decay) * sin(tau * f * t + drift * (1 - exp(-24 * t))),
    )
  }
  function water(at: number, len: number, amp: number, continuous = false) {
    let a = 0,
      b = 0,
      d = 0
    layer(at, len, (t) => {
      let n = random() * 2 - 1
      a += 0.62 * (n - a)
      b += 0.17 * (a - b)
      d += 0.035 * (b - d)
      return (
        amp *
        (0.68 * (b - d) + 0.21 * (a - b) + 0.54 * d) *
        (continuous ? 0.87 + 0.13 * sin(tau * t * 0.25) : sin((Math.PI * t) / len) ** 2)
      )
    })
  }
  function bubbles(at: number, len: number, amp: number, n: number) {
    for (let i = 0; i < n; i++) {
      const f = 367 + random() ** 2 * 1440,
        l = 0.009 + random() * 0.019
      tone(at + random() * len, f, amp * (0.12 + 0.88 * random()), l, 0.003, -f * 0.022)
    }
  }
  return { pcm, layer, tone, water, bubbles }
}
function courtyard() {
  const { pcm, tone, water, bubbles } = synth(32)
  water(0, 32, 0.35, true)
  bubbles(0, 32, 0.042, 903)
  for (let at of [1.2, 18.6]) {
    for (let [ratio, amp, d] of [
      [1, 0.094, 4.3],
      [1.004, 0.085, 4.1],
      [1.49, 0.039, 3.4],
      [2.24, 0.061, 2.1],
      [3.36, 0.035, 1.65],
      [4.3, 0.026, 0.72],
      [6.1, 0.023, 0.57],
    ]) {
      tone(at, ratio * 146.83, amp, d, 0.024)
      tone(at + 0.252, ratio * 146.83, 0.19 * amp, d, 0.04)
    }
  }
  const notes = [0, 3, 4, 2, 1, 0, 1, 2, 4, 5, 4, 3, 1, 2, 1, 0],
    hz = [196, 220, 247, 293.66, 329.63, 392]
  notes.forEach((n, i) => {
    let f = hz[n],
      at = i * 2 + [0, 0.36, -0.12, -0.78][i % 4] + 0.7
    for (let j = 1; j <= 6; j++) {
      tone(at, f * j * (1 + 0.00016 * j * j), 0.143 / j ** 1.28, 1.29 / j, 0.004, 1.5 / j)
      tone(at + 0.194, f * j, 0.038 / j ** 1.1, 0.89 / j, 0.024)
    }
  })
  for (let i = 0; i < 8; i++) {
    const at = 2.6 + i * 4
    tone(at, 689, 0.123, 0.087, 0.001, 2.4)
    tone(at, 1079, 0.069, 0.042, 0.001)
    tone(at + 0.22, 690, 0.032, 0.084)
  }
  return pcm
}
function foley(n: number) {
  const { pcm, layer, tone, water, bubbles } = synth(3)
  if (n === 0) {
    water(0.07, 0.44, 1.24)
    layer(0.025, 0.48, (t) => 0.091 * sin(tau * (178 * t + 646 * t * t)) * sin((t / 0.48) * Math.PI) ** 3)
  } else if (n === 1 || n === 5) {
    let amp = n === 1 ? 1 : 1.39
    tone(0, 381, 0.32 * amp, 0.074, 0.003, -61)
    tone(0.018, 159, 0.18 * amp, 0.123)
    water(0, 0.4, 0.88 * amp)
    bubbles(0, 0.37, 0.12 * amp, 29)
  } else if (n === 2) {
    bubbles(0, 0.49, 0.17, 27)
    water(0.08, 0.4, 1.04)
  } else if (n === 3) {
    for (let i = 0; i < 13; i++) {
      tone(0.078 * i, 1342 - i * 24, 0.168, 0.012, 0.0007)
      tone(0.078 * i, 687, 0.143, 0.021, 0.001)
    }
    water(0, 0.61, 1.38)
    bubbles(0.19, 0.44, 0.117, 24)
  } else {
    ;[587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      tone(i * 0.113, f, 0.151, 0.43, 0.006)
      tone(i * 0.113, f * 2.01, 0.063, 0.26)
      tone(i * 0.113 + 0.21, f, 0.041, 0.64, 0.016)
    })
  }
  return pcm
}
let ctx: AudioContext | undefined,
  bus: GainNode,
  enabled = false,
  fx: AudioBuffer[] = []
function buffer(data: Float32Array) {
  const out = ctx!.createBuffer(1, data.length, rate)
  out.getChannelData(0).set(data)
  return out
}
function play(data: AudioBuffer, loop = false) {
  let src = ctx!.createBufferSource()
  src.buffer = data
  src.loop = loop
  src.connect(bus)
  src.start()
}
function initialize() {
  ctx = new AudioContext()
  bus = ctx.createGain()
  bus.gain.value = 0
  const limit = ctx.createWaveShaper()
  limit.curve = Float32Array.from({ length: 4097 }, (_, i) => 0.8 * Math.tanh((i / 2048 - 1) / 0.8))
  bus.connect(limit)
  limit.connect(ctx.destination)
  const samples = courtyard()
  // Smooth, circular three-second energy window keeps the distant bells
  // from overpowering the spring without pumping on individual plucks.
  const weights = Array.from({ length: 32 }, (_, i) => {
    let total = 0
    for (let n = -rate * 1.5; n < rate * 1.5; n++) {
      const v = samples[(i * rate + n + samples.length) % samples.length]
      total += v * v
    }
    return 0.122 / Math.sqrt(total / (rate * 3))
  })
  samples.forEach((s, i) => {
    let sec = Math.floor(i / rate),
      f = i / rate - sec
    samples[i] = s * (weights[sec] * (1 - f) + weights[(sec + 1) % 32] * f)
  })
  fx = Array.from({ length: 6 }, (_, i) => buffer(foley(i)))
  play(buffer(samples), true)
}
export const sound = {
  async toggle() {
    if (!ctx) initialize()
    enabled = !enabled
    if (enabled) await ctx!.resume()
    bus.gain.setTargetAtTime(enabled ? 1 : 0, ctx!.currentTime, 0.064)
    if (!enabled)
      setTimeout(() => {
        if (!enabled) ctx?.suspend()
      }, 420)
    return enabled
  },
  effect(n: number) {
    if (enabled && ctx) play(fx[n])
  },
}
