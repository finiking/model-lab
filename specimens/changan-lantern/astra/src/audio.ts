// A sixteen-bar score for plucked strings, muted piano, canal and bronze bells.
export class Soundscape {
  private context?: AudioContext
  private fader?: GainNode
  private source?: AudioBufferSourceNode
  enabled = false
  async toggle() {
    if (!this.context) {
      this.context = new AudioContext()
      await this.context.resume()
      this.fader = this.context.createGain()
      this.fader.gain.value = 0
      this.fader.connect(this.context.destination)
      this.source = this.context.createBufferSource()
      this.source.buffer = makeScore(this.context)
      this.source.loop = true
      this.source.connect(this.fader)
      this.source.start()
    }
    if (this.context.state === 'suspended') await this.context.resume()
    this.enabled = !this.enabled
    this.fader!.gain.setTargetAtTime(this.enabled ? 1 : 0, this.context.currentTime, 0.084)
    return this.enabled
  }
}
function makeScore(ctx: AudioContext) {
  const sr = 24000,
    beat = 0.59,
    span = beat * 64,
    N = Math.ceil(sr * span),
    buffer = ctx.createBuffer(2, N, sr),
    l = buffer.getChannelData(0),
    r = buffer.getChannelData(1)
  let seed = 8271
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  type Voice = 'silk' | 'piano' | 'bronze'
  function strike(b: number, midi: number, amp: number, voice: Voice, pan: number) {
    const f = 440 * 2 ** ((midi - 69) / 12),
      start = Math.round(b * beat * sr),
      duration = voice === 'bronze' ? 5.1 : voice === 'piano' ? 2.7 : 2.0,
      n = Math.ceil(duration * sr),
      a = (1 - pan) * 0.5 + 0.3,
      d = (1 + pan) * 0.5 + 0.3
    const bend = voice === 'silk' ? 0.0012 : 0
    let softNoise = 0
    for (let j = 0; j < n; j++) {
      const t = j / sr,
        phase = 2 * Math.PI * f * t * (1 + bend * Math.exp(-19 * t)),
        env =
          Math.min(1, t / (voice === 'bronze' ? 0.022 : 0.012)) *
          Math.exp(-t * (voice === 'bronze' ? 1.03 : voice === 'piano' ? 2.04 : 3.22))
      softNoise = 0.79 * softNoise + 0.21 * noise()
      let v =
        Math.sin(phase) +
        0.34 * Math.sin(phase * (voice === 'bronze' ? 2.41 : 2.002)) * Math.exp(-2 * t) +
        0.12 * Math.sin(phase * (voice === 'bronze' ? 3.94 : 3.004)) * Math.exp(-4 * t)
      if (voice === 'silk')
        v += 0.19 * Math.sin(phase * 4.002) * Math.exp(-5 * t) + softNoise * 0.18 * Math.exp(-27 * t)
      if (voice === 'piano') v = 0.76 * v + 0.24 * Math.sin(phase * 1.0018)
      v *= env * amp
      const i = (start + j) % N
      l[i] += v * a
      r[i] += v * d
      const echo = (i + Math.round(0.182 * sr)) % N
      l[echo] += v * d * 0.095
      r[echo] += v * a * 0.12
    }
  }
  const phrases = [
    [74, 76, 79, 81, 79, 76],
    [74, 71, 69, 71, 74, 76],
    [79, 81, 86, 83, 81, 79],
    [76, 74, 71, 69, 71, 74],
    [74, 79, 81, 83, 81, 79],
    [76, 79, 76, 74, 71, 69],
    [71, 74, 76, 79, 76, 74],
    [69, 71, 74, 76, 74, 67],
  ]
  phrases.forEach((phrase, j) => {
    const timing = [0, 1, 2.5, 4, 5.5, 6.5]
    phrase.forEach((m, k) => strike(j * 8 + timing[k], m, 0.48 + (k % 3) * 0.055, 'silk', -0.27))
    strike(j * 8, j % 3 === 1 ? 47 : 50, 0.62, 'piano', 0.27)
    strike(j * 8 + 3.5, j % 3 === 1 ? 54 : 57, 0.48, 'piano', 0.3)
    strike(j * 8 + 5, j % 3 === 1 ? 59 : 62, 0.37, 'piano', 0.2)
    if (j % 4 === 0) strike(j * 8 + 6, 86, 0.23, 'bronze', 0.42)
  })
  let filtered = 0,
    slow = 0,
    other = 0
  for (let i = 0; i < N; i++) {
    const t = i / sr
    filtered = 0.953 * filtered + 0.047 * noise()
    slow = 0.995 * slow + 0.005 * noise()
    other = 0.963 * other + 0.037 * noise()
    const water = filtered * (0.2 + 0.045 * Math.sin(t * 1.7)) + slow * 0.14,
      cycle = t % 2.97,
      creak =
        0.012 *
        Math.sin(2 * Math.PI * 143 * t + 0.23 * Math.sin(t * 32)) *
        Math.exp(-((cycle - 0.34) ** 2) / 0.009)
    l[i] += water + creak
    r[i] += 0.7 * water + other * 0.083 + creak * 0.72
  }
  let gain = 0.75
  for (let pass = 0; pass < 3; pass++) {
    let sum = 0
    for (let i = 0; i < N; i += 8) {
      const a = 0.84 * Math.tanh((l[i] * gain) / 0.84),
        b = 0.84 * Math.tanh((r[i] * gain) / 0.84)
      sum += a * a + b * b
    }
    gain *= 0.135 / Math.max(0.001, Math.sqrt(sum / (2 * Math.ceil(N / 8))))
  }
  for (let i = 0; i < N; i++) {
    l[i] = 0.84 * Math.tanh((l[i] * gain) / 0.84)
    r[i] = 0.84 * Math.tanh((r[i] * gain) / 0.84)
  }
  return buffer
}
