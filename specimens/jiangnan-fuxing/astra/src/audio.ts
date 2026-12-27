// A circular stereo score keeps every voice phase-continuous at the loop boundary.
const rate = 24000,
  duration = 32,
  count = rate * duration
type Stems = { music: Float32Array[]; rain: Float32Array[]; water: Float32Array[] }
let ctx: AudioContext | undefined,
  output: GainNode | undefined,
  source: AudioBufferSourceNode | undefined,
  stems: Stems | undefined,
  active = false,
  climate = 'rain'
function synth(): Stems {
  let seed = 391
  const noise = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  const pair = () => [new Float32Array(count), new Float32Array(count)]
  const music = pair(),
    rain = pair(),
    water = pair(),
    tau = 2 * Math.PI
  const put = (arr: Float32Array[], i: number, l: number, r: number) => {
    i %= count
    arr[0][i] += l
    arr[1][i] += r
  }
  const score = [
    [0, 50],
    [1.1, 57],
    [2.3, 62],
    [3.9, 64],
    [5.65, 62],
    [7.0, 57],
    [8.4, 55],
    [10.4, 57],
    [11.6, 62],
    [13.1, 69],
    [15, 67],
    [16.4, 62],
    [18, 57],
    [19.2, 55],
    [20.8, 52],
    [22.8, 55],
    [24.6, 57],
    [25.8, 64],
    [27.3, 62],
    [29.15, 57],
    [30.7, 55],
  ]
  for (const [when, note] of score) {
    const f = 440 * 2 ** ((note - 69) / 12),
      start = Math.floor(when * rate),
      pan = noise() * 0.18
    for (let i = 0; i < rate * 3.9; i++) {
      const t = i / rate,
        ph = tau * f * t
      const attack = 1 - Math.exp(-t * 125)
      const val =
        0.36 *
        attack *
        Math.exp(-1.34 * t) *
        (Math.sin(ph) +
          0.38 * Math.sin(2.002 * ph) * Math.exp(-1.7 * t) +
          0.17 * Math.sin(ph * 3.001) * Math.exp(-2.5 * t) +
          0.1 * Math.sin(ph * 0.5))
      put(music, start + i, val * (1 - pan), val * (1 + pan))
    }
  }
  for (const [when, f] of [
    [3.15, 293.665],
    [8.2, 329.63],
    [14.3, 392],
    [20.35, 329.63],
    [26.4, 293.665],
  ])
    for (let i = 0; i < rate * 2.9; i++) {
      const t = i / rate,
        env = Math.sin((Math.PI * t) / 2.9) ** 1.4,
        ph = tau * f * t + 0.084 * Math.sin(t * 27),
        s = 0.125 * env * (Math.sin(ph) + 0.18 * Math.sin(ph * 2))
      put(music, i + Math.floor(when * rate), s * 0.84, s)
    }
  for (let ch = 0; ch < 2; ch++) {
    let a = 0,
      b = 0,
      old = 0
    for (let i = 0; i < count; i++) {
      const t = i / rate
      a = 0.94 * a + 0.06 * noise()
      b = 0.986 * b + 0.014 * noise()
      const wind = 0.34 + 0.18 * Math.cos(((t * tau) / duration) * 3),
        fade = Math.min(1, i / 450, (count - 1 - i) / 450)
      rain[ch][i] = (a * 0.29 + b * 0.52) * wind * fade
      const lap = (0.5 + 0.5 * Math.sin((t * tau) / 4 + ch * 0.18)) ** 5
      old = 0.983 * old + 0.017 * noise()
      water[ch][i] =
        (old * 0.32 * lap + 0.015 * Math.sin(t * tau * 83 + 3 * Math.sin((t * tau) / 4)) * lap) * fade
    }
  }
  for (let j = 0; j < 290; j++) {
    const start = Math.floor((noise() * 0.5 + 0.5) * count),
      f = 750 + (noise() + 1) * 720,
      vol = 0.009 + 0.007 * noise()
    for (let i = 0; i < 0.075 * rate; i++) {
      const t = i / rate,
        s = vol * Math.exp(-t * 75) * Math.sin(tau * f * t)
      put(rain, start + i, s, s * 0.72)
    }
  }
  return { music, rain, water }
}
function play() {
  if (!ctx || !output) return
  stems ??= synth()
  const buffer = ctx.createBuffer(2, count, rate),
    values: Float32Array[] = []
  let squared = 0
  for (let ch = 0; ch < 2; ch++) {
    const a = buffer.getChannelData(ch)
    values.push(a)
    for (let i = 0; i < count; i++) {
      const v =
        stems.music[ch][i] + stems.rain[ch][i] * (climate === 'rain' ? 1.3 : 0.19) + stems.water[ch][i]
      a[i] = v
      squared += v * v
    }
  }
  const gain = 0.139 / Math.max(0.00001, Math.sqrt(squared / (count * 2)))
  for (const a of values) for (let i = 0; i < a.length; i++) a[i] = 0.76 * Math.tanh((a[i] * gain) / 0.76)
  const at = ctx.currentTime
  source?.stop()
  source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = true
  source.connect(output)
  source.start(at, at % duration)
}
export async function toggleSound() {
  ctx ??= new AudioContext()
  await ctx.resume()
  if (!output) {
    output = ctx.createGain()
    output.gain.value = 0
    const limit = ctx.createWaveShaper()
    const curve = new Float32Array(2049)
    for (let i = 0; i < curve.length; i++) curve[i] = Math.max(-0.84, Math.min(0.84, i / 1024 - 1))
    limit.curve = curve
    output.connect(limit).connect(ctx.destination)
  }
  active = !active
  if (active && !source) play()
  output.gain.setTargetAtTime(active ? 1 : 0, ctx.currentTime, 0.08)
  return active
}
export function audioClimate(w: string) {
  climate = w
  if (active) play()
}
export function railPass(chime = true) {
  if (!active || !ctx || !output) return
  const now = ctx.currentTime
  const n = rate * 4,
    b = ctx.createBuffer(1, n, rate),
    d = b.getChannelData(0)
  let a = 0
  for (let i = 0; i < n; i++) {
    a = a * 0.96 + (Math.random() * 2 - 1) * 0.04
    const t = i / n
    d[i] = a * 0.24 * Math.sin(t * Math.PI) ** 3
  }
  const s = ctx.createBufferSource()
  s.buffer = b
  s.connect(output)
  s.start(now)
  if (chime)
    for (const [off, f] of [
      [1.1, 587.33],
      [1.65, 440],
    ]) {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain()
      osc.frequency.value = f
      gain.gain.setValueAtTime(0, now + off)
      gain.gain.linearRampToValueAtTime(0.052, now + off + 0.026)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + off + 1.5)
      osc.connect(gain).connect(output)
      osc.start(now + off)
      osc.stop(now + off + 1.52)
    }
}
