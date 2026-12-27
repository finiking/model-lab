export class MechanicalAudio {
  private context?: AudioContext
  muted = false
  wake() {
    if (!this.context) this.context = new AudioContext()
    if (this.context.state === 'suspended') void this.context.resume()
  }
  private impact(at: number, duration: number, frequency: number, level: number, highpass = false) {
    if (!this.context || this.muted) return
    const ctx = this.context
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate)
    const values = buffer.getChannelData(0)
    for (let i = 0; i < values.length; i++) values[i] = Math.random() * 2 - 1
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain()
    source.buffer = buffer
    filter.type = highpass ? 'highpass' : 'bandpass'
    filter.frequency.value = frequency
    filter.Q.value = 0.8
    gain.gain.setValueAtTime(level, at)
    gain.gain.exponentialRampToValueAtTime(0.001, at + duration)
    source.connect(filter).connect(gain).connect(ctx.destination)
    source.start(at)
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect() }
  }
  tick() {
    if (this.muted || !this.context) return
    this.impact(this.context.currentTime, 0.021, 2400, 0.16)
  }
  shutter(exposure: number) {
    if (this.muted || !this.context) return
    const t = this.context.currentTime
    this.impact(t, 0.038, 4700, 0.62, true)
    this.impact(t + 0.007, 0.071, 850, 0.78)
    this.impact(t + 0.072 + exposure, 0.04, 2700, 0.52)
    this.impact(t + 0.081 + exposure, 0.08, 550, 0.41)
  }
  complete() {
    if (this.context) this.impact(this.context.currentTime, 0.04, 1080, 0.35)
  }
}
