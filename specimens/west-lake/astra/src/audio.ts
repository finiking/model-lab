import { random } from './craft'
type Voice = 'qin' | 'xiao' | 'felt'
export class SongSound {
  private ctx?: AudioContext
  private bus?: GainNode
  private rainBus?: GainNode
  private climate = 'rain'
  active = false
  private ready() {
    if (this.ctx) return
    const ctx = (this.ctx = new AudioContext()),
      rate = 24000,
      period = 32,
      n = period * rate,
      rng = random(1229)
    const score = ctx.createBuffer(2, n, rate),
      lake = ctx.createBuffer(2, n, rate)
    const L = score.getChannelData(0),
      R = score.getChannelData(1),
      wetL = lake.getChannelData(0),
      wetR = lake.getChannelData(1)
    const notes = [0, 2, 4, 7, 9],
      hz = (step: number, oct: number) =>
        146.832 * Math.pow(2, (notes[step % 5] + 12 * oct) / 12)
    function note(
      type: Voice,
      start: number,
      f: number,
      hold: number,
      amp: number,
      pan: number,
    ) {
      const length =
        type === 'xiao' ? hold + 0.32 : type === 'felt' ? 2.85 : 3.55
      for (let j = 0; j < length * rate; j++) {
        const t = j / rate,
          k = (Math.round(start * rate) + j) % n,
          vib =
            type === 'xiao'
              ? 0.049 * Math.sin(t * 28)
              : 0.017 * Math.sin(t * 19),
          p = Math.PI * 2 * f * t + vib
        let val = 0
        if (type === 'xiao') {
          const env =
            (1 - Math.exp(-t * 6)) *
            Math.exp(-Math.max(0, t - hold) * 14) *
            (0.91 + 0.09 * Math.sin(4.3 * t))
          val =
            env *
            (Math.sin(p) + 0.17 * Math.sin(2 * p) + 0.06 * Math.sin(3 * p))
        } else {
          const tau = type === 'qin' ? 1.16 : 0.88
          const hit =
            (1 - Math.exp(-t * (type === 'qin' ? 115 : 42))) *
            Math.exp(-t / tau)
          val =
            hit *
            (Math.sin(p) +
              0.36 * Math.sin(2 * p + 0.1) * Math.exp(-t * 1.6) +
              0.19 * Math.sin(3.002 * p) * Math.exp(-t * 2.5) +
              0.086 * Math.sin(5.003 * p) * Math.exp(-t * 3))
        }
        const a = val * amp * Math.min(1, (length - t) * 6)
        L[k] += a * (1 - pan * 0.22)
        R[k] += a * (1 + pan * 0.22)
        const echo = (k + Math.floor(rate * 0.23)) % n
        L[echo] += a * 0.074
        R[echo] += a * 0.11
      }
    }
    const melody = [
      [0, 0, 0],
      [1.2, 2, 0],
      [2.85, 3, 0],
      [4.65, 2, 0],
      [6.15, 1, 0],
      [8, 3, 0],
      [9.65, 4, 0],
      [11.35, 2, 0],
      [13.1, 1, 0],
      [15.25, 0, 0],
      [16.05, 2, 0],
      [17.7, 3, 0],
      [19.6, 0, 1],
      [22.25, 4, 0],
      [24.02, 3, 0],
      [25.8, 2, 0],
      [27.4, 1, 0],
      [30.1, 0, 0],
    ]
    melody.forEach(([s, k, o], i) =>
      note('qin', s + 0.12, hz(k, o), 0, 0.2 + (i % 3) * 0.012, -0.46),
    )
    for (const [s, k, o, hold] of [
      [3.2, 3, 1, 1.5],
      [5.05, 2, 1, 1.25],
      [9.1, 4, 1, 2.3],
      [12.1, 2, 1, 1.75],
      [18.2, 3, 1, 1.2],
      [20.4, 0, 2, 1.95],
      [24.8, 3, 1, 1.4],
      [27.25, 1, 1, 1.65],
    ])
      note('xiao', s, hz(k, o), hold, 0.078, 0.54)
    for (const [s, k] of [
      [0, 0],
      [4, 3],
      [8, 2],
      [12, 1],
      [16, 0],
      [20, 4],
      [24, 3],
      [28, 0],
    ]) {
      note('felt', s, hz(k, -1), 0, 0.142, -0.08)
      note('felt', s + 0.36, hz((k + 2) % 5, 0), 0, 0.063, 0.26)
    }
    let slow = 0,
      fast = 0,
      e = 0
    for (let i = 0; i < n; i++) {
      const t = i / rate,
        env = 0.3 + 0.7 * (0.5 + 0.5 * Math.cos((t * Math.PI * 2) / 8)) ** 3
      slow += 0.018 * (rng() * 2 - 1 - slow)
      fast += 0.105 * (rng() * 2 - 1 - fast)
      const lap =
        0.0038 *
        Math.sin(
          t * Math.PI * 2 * 89 + 0.48 * Math.sin((t * Math.PI * 2) / 4),
        ) *
        env
      L[i] += lap
      R[i] += lap * 0.91
      wetL[i] = slow * 0.109 + fast * 0.029 * env
      wetR[i] = slow * 0.1 + fast * 0.031 * env
      e += (L[i] * L[i] + R[i] * R[i]) * 0.5
    }
    const gain = 0.143 / Math.sqrt(e / n)
    for (let i = 0; i < n; i++) {
      L[i] = 0.71 * Math.tanh((L[i] * gain) / 0.71)
      R[i] = 0.71 * Math.tanh((R[i] * gain) / 0.71)
    }
    this.bus = ctx.createGain()
    this.bus.gain.value = 0
    this.bus.connect(ctx.destination)
    this.rainBus = ctx.createGain()
    this.rainBus.gain.value = this.climate === 'rain' ? 1 : 0.15
    this.rainBus.connect(this.bus)
    for (const [buffer, destination] of [
      [score, this.bus],
      [lake, this.rainBus],
    ] as const) {
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(destination)
      source.start()
    }
  }
  async toggle() {
    this.ready()
    await this.ctx!.resume()
    this.active = !this.active
    this.bus!.gain.setTargetAtTime(
      this.active ? 1 : 0,
      this.ctx!.currentTime,
      0.12,
    )
    return this.active
  }
  weather(w: string) {
    this.climate = w
    if (this.ctx)
      this.rainBus?.gain.setTargetAtTime(
        w === 'rain' ? 1 : 0.15,
        this.ctx.currentTime,
        0.5,
      )
  }
  creak() {
    if (!this.active || !this.ctx || !this.bus) return
    const ctx = this.ctx,
      n = 12000,
      buf = ctx.createBuffer(1, n, 24000),
      a = buf.getChannelData(0),
      rng = random(126)
    let y = 0
    for (let i = 0; i < n; i++) {
      const t = i / 24000
      y += 0.18 * (rng() * 2 - 1 - y)
      const env = Math.sin((Math.PI * i) / n) ** 2 * Math.exp(-5 * t)
      a[i] =
        (0.037 * Math.sin(720 * t + 2.1 * Math.sin(29 * t)) + 0.046 * y) *
        env *
        (0.55 + 0.45 * Math.sin(48 * t) ** 2)
    }
    const s = ctx.createBufferSource()
    s.buffer = buf
    s.connect(this.bus)
    s.start()
  }
}
