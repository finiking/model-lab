// A feedback-free soundboard. All source buffers and instruments are synthesized locally.
export class Soundscape {
  private ctx?: AudioContext
  private mix?: GainNode
  private output?: GainNode
  private rain?: GainNode
  private beat = 0
  private next = 0
  private timer = 0
  readonly notes = [0, 4, 7, 9, 7, 4, 2, 0, 2, 4, 7, 12, 9, 7, 4, 2, 0, 2, 4, 7, 4, 2, 0, -5]
  on = false
  climate = 'rain'
  private make() {
    const a = (this.ctx = new AudioContext()),
      mix = (this.mix = a.createGain()),
      lim = a.createDynamicsCompressor(),
      cap = a.createWaveShaper(),
      output = (this.output = a.createGain())
    lim.threshold.value = -8
    lim.knee.value = 9
    lim.ratio.value = 6
    lim.attack.value = 0.008
    lim.release.value = 0.22
    const curve = new Float32Array(4097)
    for (let j = 0; j < curve.length; j++)
      curve[j] = 0.82 * Math.tanh(((2 * j) / (curve.length - 1) - 1) / 0.82)
    cap.curve = curve
    mix.connect(lim).connect(cap).connect(output).connect(a.destination)
    output.gain.value = 0
    const len = a.sampleRate * 7,
      b = a.createBuffer(2, len, a.sampleRate)
    let seed = 173
    for (let ch = 0; ch < 2; ch++) {
      const data = b.getChannelData(ch)
      let pink = 0,
        slow = 0
      for (let j = 0; j < len; j++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        const n = seed / 2147483648 - 1
        pink = 0.91 * pink + 0.09 * n
        slow = 0.985 * slow + 0.015 * n
        data[j] = pink * 1.84 + slow * 2.3
      }
    }
    const wash = a.createBufferSource(),
      hp = a.createBiquadFilter(),
      lp = a.createBiquadFilter(),
      gain = (this.rain = a.createGain())
    wash.buffer = b
    wash.loop = true
    hp.type = 'highpass'
    hp.frequency.value = 110
    lp.type = 'lowpass'
    lp.frequency.value = 1450
    lp.Q.value = 0.58
    gain.gain.value = 0.61
    wash.connect(hp).connect(lp).connect(gain).connect(mix)
    wash.start()
    for (const [hz, amp] of [
      [98, 0.067],
      [146.83, 0.075],
      [196, 0.036],
    ]) {
      const o = a.createOscillator(),
        g = a.createGain()
      o.frequency.value = hz
      o.type = 'sine'
      g.gain.value = amp
      o.connect(g).connect(mix)
      o.start()
    }
  }
  private pluck(hz: number, t: number, amp: number, seconds: number, bell = false) {
    const a = this.ctx!
    const partials = bell
      ? [
          [1, 1],
          [2.01, 0.24],
          [2.98, 0.1],
          [4.08, 0.027],
        ]
      : [
          [1, 1],
          [2, 0.38],
          [3, 0.14],
          [4, 0.045],
        ]
    for (const [ratio, level] of partials) {
      const o = a.createOscillator(),
        g = a.createGain()
      o.type = 'sine'
      o.frequency.value = hz * ratio
      g.gain.setValueAtTime(0.00001, t)
      g.gain.exponentialRampToValueAtTime(Math.max(0.00002, amp * level), t + (bell ? 0.022 : 0.034))
      g.gain.exponentialRampToValueAtTime(0.00001, t + seconds / (1 + 0.11 * (ratio - 1)))
      o.connect(g).connect(this.mix!)
      o.start(t)
      o.stop(t + seconds + 0.03)
      o.onended = () => {
        o.disconnect()
        g.disconnect()
      }
    }
  }
  private schedule() {
    const a = this.ctx!
    while (this.next < a.currentTime + 0.24) {
      const k = this.beat++,
        n = this.notes[k % this.notes.length],
        hz = 196 * Math.pow(2, n / 12)
      this.pluck(hz, this.next, 0.155 + (k % 3) * 0.012, 2.2)
      if (k % 4 === 0) this.pluck(98 * Math.pow(2, (k % 8 ? 0 : -5) / 12), this.next + 0.09, 0.1, 3.0)
      if (k % 24 === 18) this.pluck(587.33, this.next + 0.1, 0.052, 2.5, true)
      this.next += k % 8 === 7 ? 1.5 : 0.75
    }
  }
  async toggle() {
    if (!this.ctx) this.make()
    const a = this.ctx!
    await a.resume()
    this.on = !this.on
    const t = a.currentTime
    this.output!.gain.cancelScheduledValues(t)
    this.output!.gain.setTargetAtTime(this.on ? 0.762 : 0, t, 0.095)
    if (this.on) {
      this.setClimate(this.climate)
      this.next = t + 0.035
      this.schedule()
      this.timer = window.setInterval(() => this.schedule(), 120)
    } else clearInterval(this.timer)
    return this.on
  }
  setClimate(c: string) {
    this.climate = c
    if (this.rain && this.ctx)
      this.rain.gain.setTargetAtTime(
        c === 'rain' ? 0.67 : c === 'snow' ? 0.56 : 0.53,
        this.ctx.currentTime,
        0.8,
      )
  }
  chime() {
    if (!this.ctx || !this.on) return
    const t = this.ctx.currentTime
    this.pluck(392, t, 0.1, 2.3, true)
    this.pluck(523.25, t + 0.39, 0.095, 2.5, true)
  }
}
