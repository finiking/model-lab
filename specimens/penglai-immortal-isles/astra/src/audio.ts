// A short cyclic score and a single ceremonial cue, synthesized at load-on-demand.
const rate = 32000,
  tau = 2 * Math.PI
const { sin, cos, exp, tanh } = Math
type Stereo = [Float32Array, Float32Array]
function measure(data: Stereo) {
  let energy = 0,
    peak = 0
  for (const channel of data)
    for (const sample of channel) {
      energy += sample * sample
      peak = Math.max(peak, Math.abs(sample))
    }
  return { rms: Math.sqrt(energy / (data[0].length * 2)), peak }
}
function score(chorus: boolean) {
  const duration = chorus ? 10.5 : 32,
    n = duration * rate
  let seed = 830
  const random = () => {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  const stereo: Stereo = [new Float32Array(n), new Float32Array(n)]
  function add(j: number, a: number, pan: number) {
    const i = j % n
    stereo[0][i] += a * (1 - pan)
    stereo[1][i] += a * (1 + pan)
  }
  if (!chorus)
    for (const channel of stereo) {
      let pink = 0,
        wind = 0,
        low = 0
      for (let i = 0; i < n; i++) {
        const t = i / rate,
          r = random()
        pink += 0.28 * (r - pink)
        wind += 0.03 * (r - wind)
        low += 0.009 * (r - low)
        const amp = 0.77 + 0.14 * sin((t * tau) / 8) + 0.09 * sin((t * tau) / 3.2)
        const edge = Math.min(1, i / 400, (n - i) / 400)
        channel[i] = (0.189 * pink + 0.042 * r + wind * 0.37 + low * 1.4) * amp * edge
      }
    }
  function pluck(start: number, f: number, pan: number, amp: number, bell = false) {
    const len = Math.floor(rate * (bell ? 3.4 : 2.63))
    const partials = bell ? [1, 2.004, 2.997, 4.164, 6.29] : [1, 2.001, 3.004, 4.01, 5.025]
    partials.forEach((mul, k) => {
      const w = (tau * f * mul) / rate,
        decay = exp((-(bell ? 0.91 : 1.42) * (1 + 0.59 * k)) / rate)
      let a = amp / (1 + k) ** 1.45
      for (let i = 0; i < len; i++) {
        a *= decay
        const bend = bell ? 0 : 0.007 * f * mul * (1 - cos(Math.min(1, i / 15000) * Math.PI))
        add(Math.round(start * rate) + i, a * sin(i * w + bend) * Math.min(1, i / 158, (len - i) / 1500), pan)
      }
    })
  }
  function airNote(start: number, d: number, f: number, pan: number, amp: number) {
    let phase = 0,
      breath = 0
    for (let i = 0; i < rate * d; i++) {
      const t = i / rate
      phase += ((tau * f) / rate) * (1 + 0.003 * sin(t * 30) + 0.003 * sin(t * 4))
      breath = 0.72 * breath + 0.28 * random()
      const env = Math.pow(Math.max(0, sin((Math.PI * t) / d)), 0.82)
      add(
        Math.round(start * rate) + i,
        amp * env * (sin(phase) + 0.214 * sin(2 * phase) + 0.085 * sin(3 * phase) + 0.033 * breath),
        pan,
      )
    }
  }
  const scale = [
    146.832, 164.814, 184.997, 220, 246.942, 293.665, 329.628, 369.994, 440, 493.884, 587.33, 659.255,
    739.989, 880,
  ]
  if (chorus) {
    for (const k of [0, 3, 5, 7, 8, 10, 11]) {
      airNote(0.21 * k, 10.15 - 0.21 * k, scale[k], random() * 0.56, k > 7 ? 0.026 : 0.055)
      airNote(0.28 * k, 9.74 - 0.28 * k, scale[k] * 1.004, random() * 0.61, 0.034)
    }
    for (let j = 0; j < 16; j++)
      pluck(0.094 * j + j * 0.011 * j, scale[4 + (j % 10)] * 2, random() * 0.83, 0.044, true)
    pluck(6.13, 1174.66, 0, 0.089, true)
  } else {
    const seq = [0, 5, 7, 8, 10, 8, 7, 5, 3, 5, 6, 7, 6, 3, 1, 0]
    for (let j = 0; j < 32; j++) {
      pluck(
        j + 0.24 + (j % 4 === 2 ? 0.36 : 0),
        scale[seq[j % 16]],
        0.32 * sin(j * 0.83),
        0.14 + random() * 0.034,
      )
      if (j % 4 === 0) pluck(j + 0.25, scale[j % 3] * 0.5, -0.17, 0.112)
      if (j % 8 === 4) pluck(j + 0.71, scale[10 + (j % 4)] * 2, 0.5, 0.056, true)
    }
    for (const [t, d, k] of [
      [1, 3, 8],
      [3.86, 1.6, 7],
      [5.29, 3, 5],
      [10, 2.43, 6],
      [12.21, 2.62, 3],
      [16.6, 3, 5],
      [19.4, 3, 7],
      [22, 2, 6],
      [25, 2.71, 3],
      [27, 4, 5],
    ])
      airNote(t, d, scale[k], 0.16, 0.105)
  }
  const gain = (chorus ? 0.065 : 0.125) / measure(stereo).rms
  for (const channel of stereo)
    for (let j = 0; j < n; j++) channel[j] = 0.465 * tanh((channel[j] * gain) / 0.45)
  return stereo
}
let bed: Stereo, accent: Stereo
function prepare() {
  bed ??= score(false)
  accent ??= score(true)
}
export function audioMetrics() {
  prepare()
  const cue: Stereo = accent.map((a, k) => a.map((x, i) => x + bed[k][i])) as Stereo
  return {
    sampleRate: rate,
    ambient: measure(bed),
    resonance: measure(cue),
    worstCaseBound: measure(bed).peak + measure(accent).peak,
  }
}
let ctx: AudioContext,
  master: GainNode,
  voice: AudioBufferSourceNode | undefined,
  on = false
function play(data: Stereo, loop: boolean) {
  const src = ctx.createBufferSource(),
    b = ctx.createBuffer(2, data[0].length, rate)
  data.forEach((samples, i) => b.getChannelData(i).set(samples))
  src.buffer = b
  src.loop = loop
  src.connect(master)
  src.start()
  return src
}
export function sound() {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)
    prepare()
    play(bed, true)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  on = !on
  master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.08)
  return on
}
export function chime() {
  if (!on) return
  if (voice) voice.stop()
  voice = play(accent, false)
}
