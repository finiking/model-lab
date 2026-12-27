import { seeded, TAU } from './craft'
/** Periodic stereo soundscape. Note tails wrap around the loop boundary. */
export class SilkRoadAudio {
  private ctx?: AudioContext
  private gain?: GainNode
  private source?: AudioBufferSourceNode
  active = false
  stats = { rms: 0, peak: 0 }
  private score(ctx: AudioContext) {
    const rate = 32000,
      duration = 32,
      n = rate * duration,
      out = ctx.createBuffer(2, n, rate),
      left = out.getChannelData(0),
      right = out.getChannelData(1),
      r = seeded(695)
    let low = 0,
      soft = 0,
      lowR = 0,
      softR = 0
    for (let i = 0; i < n; i++) {
      const t = i / rate
      low = 0.975 * low + 0.025 * (r() * 2 - 1)
      soft = 0.995 * soft + 0.005 * low
      lowR = 0.973 * lowR + 0.027 * (r() * 2 - 1)
      softR = 0.995 * softR + 0.005 * lowR
      const swell = 0.18 + 0.08 * Math.sin(((TAU * t) / duration) * 3)
      left[i] = swell * (low * 0.38 + soft * 3)
      right[i] = swell * (lowR * 0.38 + softR * 3)
    }
    const voice = (
      on: number,
      hz: number,
      kind: 'pipa' | 'reed' | 'wood' | 'chime',
      amp: number,
      pan: number,
    ) => {
      const decay = kind === 'wood' ? 2.55 : kind === 'chime' ? 2.04 : kind === 'reed' ? 1.55 : 1.1,
        len = Math.floor(rate * decay * 4),
        st = Math.floor(on * rate),
        l = Math.sqrt(1 - pan) * amp,
        r = Math.sqrt(pan) * amp
      for (let i = 0; i < len; i++) {
        const t = i / rate,
          phase = t * TAU * hz,
          e = Math.exp(-t / decay) * (1 - Math.exp(-t / (kind === 'reed' ? 0.17 : 0.009)))
        let s = 0
        if (kind === 'pipa') {
          const p = phase + 0.15 * (1 - Math.exp(-t * 22))
          s =
            Math.sin(p) +
            0.48 * Math.sin(2.004 * p) * Math.exp(-t * 2) +
            0.25 * Math.sin(3.008 * p) * Math.exp(-t * 3) +
            0.09 * Math.sin(5.01 * p) * Math.exp(-t * 5)
        }
        if (kind === 'reed') {
          const p = phase + 0.035 * Math.sin(TAU * 4.7 * t)
          s = 0.86 * Math.sin(p) + 0.22 * Math.sin(2 * p) + 0.12 * Math.sin(3 * p)
        }
        if (kind === 'wood')
          s =
            Math.sin(phase) +
            0.28 * Math.sin(phase * 2.37) * Math.exp(-t) +
            0.13 * Math.sin(phase * 4.09) * Math.exp(-t * 2)
        if (kind === 'chime')
          s =
            0.77 * Math.sin(phase) +
            0.36 * Math.sin(phase * 2.73) * Math.exp(-t * 1.1) +
            0.11 * Math.sin(phase * 4.11) * Math.exp(-t * 2)
        const j = (st + i) % n
        left[j] += s * e * l
        right[j] += s * e * r
      }
    }
    const tune = [0, 2, 4, 7, 9, 7, 4, 2, 0, -3, 0, 4, 2, 7, 4, 0],
      times = [
        0.15, 1.45, 2.08, 3.7, 5.8, 6.64, 8.4, 10.1, 11.85, 13.2, 15.9, 18.1, 20.35, 23.6, 26.22,
        28.7,
      ]
    tune.forEach((semi, i) =>
      voice(times[i], 220 * 2 ** (semi / 12), 'pipa', 0.2 + (i % 3) * 0.019, 0.25 + (i % 4) * 0.12),
    )
    for (const [t, s] of [
      [0.4, 0],
      [4.7, 7],
      [8.75, 4],
      [12.6, 2],
      [16.8, -3],
      [21, 0],
      [25, 4],
      [28.6, 2],
    ])
      voice(t, 110 * 2 ** (s / 12), 'reed', 0.12, 0.62)
    for (const t of [2.4, 18.5]) voice(t, 73.42, 'wood', 0.19, 0.45)
    for (const [t, h] of [
      [6.95, 880],
      [7.34, 1174.66],
      [14.5, 659.25],
      [24.5, 987.77],
      [25.1, 1318.5],
    ])
      voice(t, h, 'chime', 0.031, 0.78)
    let sq = 0
    for (let i = 0; i < n; i++) sq += left[i] ** 2 + right[i] ** 2
    const gain = 0.138 / Math.max(1e-7, Math.sqrt(sq / (2 * n)))
    sq = 0
    let peak = 0
    for (const channel of [left, right])
      for (let i = 0; i < n; i++) {
        const value = 0.82 * Math.tanh((channel[i] * gain) / 0.82)
        channel[i] = value
        peak = Math.max(peak, Math.abs(value))
        sq += value * value
      }
    this.stats = { rms: Math.sqrt(sq / (2 * n)), peak }
    return out
  }
  async toggle() {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.gain = this.ctx.createGain()
      this.gain.gain.value = 0
      this.gain.connect(this.ctx.destination)
    }
    await this.ctx.resume()
    if (!this.source) {
      this.source = this.ctx.createBufferSource()
      this.source.buffer = this.score(this.ctx)
      this.source.loop = true
      this.source.connect(this.gain!)
      this.source.start()
    }
    this.active = !this.active
    this.gain!.gain.setTargetAtTime(this.active ? 1 : 0, this.ctx.currentTime, 0.095)
    return this.active
  }
}
