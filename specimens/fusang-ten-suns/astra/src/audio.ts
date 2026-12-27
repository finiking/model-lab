// Wide, filtered surf with a shared low-frequency component in both channels.
// The cross-fade straddles the loop boundary so that even the bass is continuous.
function surfBuffer(ctx: AudioContext): AudioBuffer {
  const rate = 24000, length = 19 * rate, overlap = rate / 4
  const buffer = ctx.createBuffer(2, length, rate)
  let seed = 190766
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  const common = new Float32Array(length + overlap)
  for (let i = 0; i < common.length; i++) common[i] = noise()
  for (let c = 0; c < 2; c++) {
    const out = buffer.getChannelData(c)
    let low = 0, sub = 0, mid = 0, midSlow = 0, spray = 0, energy = 0
    for (let i = 0; i < common.length; i++) {
      const x = noise()
      low += .042 * (common[i] + x * .68 - low)
      sub += .016 * (low - sub)
      mid += .151 * (x - mid)
      midSlow += .046 * (mid - midSlow)
      spray += .64 * (x - spray)
      // Most energy in the breaking swell, with some airy spray.
      const s = low - sub + .185 * (mid - midSlow) + .022 * (spray - mid)
      if (i < length) out[i] = s
      else {
        const j = i - length, fade = j * Math.PI / (overlap * 2)
        out[j] = Math.cos(fade) * s + Math.sin(fade) * out[j]
      }
    }
    for (const x of out) energy += x * x
    const scale = Math.sqrt(length / energy)
    for (let i = 0; i < length; i++) out[i] *= scale
  }
  return buffer
}

declare global {
  interface Window {
    __audioMetrics: () => { enabled: boolean, rms: number, peak: number, sampleRate: number }
  }
}

export class Atmosphere {
  private ctx?: AudioContext
  private master!: GainNode
  private bus!: GainNode
  private swell!: GainNode
  private winds!: GainNode
  private noise!: AudioBufferSourceNode
  private meters: AnalyserNode[] = []
  private readout = new Float32Array(16384)
  private mood = 0
  private playing = false
  private count = 0
  private timer = 0
  private suspendTimer = 0

  constructor() {
    window.__audioMetrics = () => {
      let sum = 0, peak = 0
      for (const meter of this.meters) {
        meter.getFloatTimeDomainData(this.readout)
        for (const x of this.readout) {
          sum += x * x
          peak = Math.max(peak, Math.abs(x))
        }
      }
      return {
        enabled: this.playing, sampleRate: this.ctx?.sampleRate ?? 0,
        rms: this.playing ? Math.sqrt(sum / (2 * this.readout.length)) : 0,
        peak: this.playing ? peak : 0
      }
    }
  }

  private amplitude(level: number, dest: AudioNode) {
    const gain = this.ctx!.createGain()
    gain.gain.value = level
    gain.connect(dest)
    return gain
  }

  private tone(hz: number, level: number, dest: AudioNode, start: number) {
    const oscillator = this.ctx!.createOscillator()
    oscillator.frequency.value = hz
    oscillator.connect(this.amplitude(level, dest))
    oscillator.start(start)
    return oscillator
  }

  private modulate(param: AudioParam, hz: number, amount: number) {
    const osc = this.ctx!.createOscillator(), gain = this.ctx!.createGain()
    osc.frequency.value = hz
    gain.gain.value = amount
    osc.connect(gain).connect(param)
    osc.start()
  }

  private init() {
    const ctx = this.ctx = new AudioContext({latencyHint:'playback'})
    this.master = ctx.createGain()
    this.master.gain.value = 0
    const shaper = ctx.createWaveShaper()
    const curve = new Float32Array(8193)
    for (let i = 0; i < curve.length; ++i) {
      curve[i] = .78 * Math.tanh((i / 4096 - 1) / .78)
    }
    shaper.curve = curve
    this.bus = this.amplitude(1.13, shaper)
    shaper.connect(this.master)
    const splitter = ctx.createChannelSplitter(2), merger = ctx.createChannelMerger(2)
    this.master.connect(splitter)
    for (let c = 0; c < 2; c++) {
      const analyser = ctx.createAnalyser()
      analyser.fftSize = this.readout.length
      this.meters.push(analyser)
      splitter.connect(analyser, c).connect(merger, 0, c)
    }
    merger.connect(ctx.destination)

    this.swell = this.amplitude(.067, this.bus)
    this.modulate(this.swell.gain, .081, .009)
    this.modulate(this.swell.gain, .157, .004)
    this.noise = ctx.createBufferSource()
    this.noise.buffer = surfBuffer(ctx)
    this.noise.loop = true
    this.noise.connect(this.swell)
    this.noise.start()

    // Harmonics are deliberately a little off concert pitch to produce slow beating.
    this.winds = this.amplitude(1, this.bus)
    const now = ctx.currentTime
    for (const [hz, level, wobble] of [
      [55, .045, .081], [82.407, .032, .056], [110.19, .017, .1],
      [164.81, .011, .126], [220.6, .006, .099], [329.48, .005, .183],
      [494.17, .0026, .254], [659.22, .002, .131]
    ]) {
      const breath = this.amplitude(.95, this.winds)
      this.modulate(breath.gain, wobble, .18)
      const voice = this.tone(hz, level, breath, now)
      this.modulate(voice.detune, wobble * .57, 1.9)
    }
    this.setMood(this.mood)
  }

  // An asymmetric bronze bell has pairs of slightly separated inharmonic modes.
  private strike(hz: number, time: number, side: number, volume: number) {
    const ctx = this.ctx!, pan = ctx.createStereoPanner()
    pan.pan.value = side
    pan.connect(this.bus)
    const delay = ctx.createDelay()
    delay.delayTime.value = .46 - side * .15
    pan.connect(delay)
    const echo = this.amplitude(.18, this.bus)
    delay.connect(echo)
    for (const [partial, weight, tail] of [
      [1,1,10], [1.0032,.36,8], [1.495,.12,7], [2.012,.28,5.7],
      [2.72,.2,3.2], [3.81,.17,2.1], [5.43,.11,1.2], [7.12,.075,.56]
    ]) {
      const env = this.amplitude(0, pan)
      const voice = this.tone(hz * partial, weight, env, time)
      env.gain.setValueAtTime(0, time)
      env.gain.linearRampToValueAtTime(volume, time + .009)
      env.gain.exponentialRampToValueAtTime(volume * .12, time + tail * .34)
      env.gain.exponentialRampToValueAtTime(.000003, time + tail)
      voice.stop(time + tail + .04)
    }
  }

  private wing(time: number, side: number) {
    const ctx = this.ctx!, sweep = ctx.createBiquadFilter(), pan = ctx.createStereoPanner()
    sweep.type = 'bandpass'
    sweep.frequency.setValueAtTime(500, time)
    sweep.frequency.exponentialRampToValueAtTime(1850, time + .26)
    sweep.frequency.exponentialRampToValueAtTime(330, time + 1.25)
    sweep.Q.value = 1.13
    pan.pan.setValueAtTime(side, time)
    pan.pan.linearRampToValueAtTime(-side, time + 1.2)
    const env = this.amplitude(0, pan)
    env.gain.setValueAtTime(0, time)
    env.gain.linearRampToValueAtTime(.054, time + .28)
    env.gain.exponentialRampToValueAtTime(.0001, time + 1.33)
    const wing = ctx.createBufferSource()
    wing.buffer = this.noise.buffer
    wing.connect(sweep).connect(env)
    pan.connect(this.bus)
    wing.start(time, side < -.5 ? 2 : 9, 1.34)
  }

  private phrase = () => {
    if (!this.ctx || !this.playing) return
    const t = this.ctx.currentTime + .46, n = this.count++
    const notes = [[220,329.63], [146.83,247], [164.81,440], [110,293.66], [185,329.63]][n % 5]
    const transpose = [1,.74915,1.4983][this.mood]
    this.strike(notes[0] * transpose, t, -.31, .061)
    this.strike(notes[1] * transpose, t + .29, .34, .032)
    if (!(n % 2)) {
      this.wing(t + 2.5, -.71)
      this.wing(t + 2.96, -.33)
    }
    this.timer = window.setTimeout(this.phrase, [7100,10200,8500,12700][n % 4])
  }

  setMood(mood: number) {
    this.mood = mood === 1 || mood === 2 ? mood : 0
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.winds.gain.setTargetAtTime([1,1.16,1.12][this.mood], t, .68)
    this.swell.gain.setTargetAtTime([.067,.071,.063][this.mood], t, .74)
  }

  async toggle(): Promise<boolean> {
    if (!this.ctx) this.init()
    const ctx = this.ctx!
    this.playing = !this.playing
    window.clearTimeout(this.timer)
    window.clearTimeout(this.suspendTimer)
    const level = this.master.gain
    level.cancelScheduledValues(ctx.currentTime)
    level.setTargetAtTime(this.playing ? 1 : 0, ctx.currentTime, this.playing ? .23 : .075)
    if (this.playing) {
      await ctx.resume()
      if (this.playing) this.phrase()
    } else {
      this.suspendTimer = window.setTimeout(() => { if (!this.playing) void ctx.suspend() }, 560)
    }
    return this.playing
  }
}
