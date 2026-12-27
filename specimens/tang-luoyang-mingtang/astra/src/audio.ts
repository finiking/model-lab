// All frequencies, resonances and the stereo room impulse are generated on first play.
const middleD = 293.664768
const scale = [0, 2, 4, 7, 9]
const pitch = (n: number) =>
  2 ** ((12 * Math.floor(n / 5) + scale[(n + 100) % 5]) / 12)
function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
}

async function instruments(ctx: BaseAudioContext) {
  // Yield between instruments so the first sound gesture never needs to
  // block the entire scene for a full sample-library generation pass.
  const yieldToScene = () => new Promise<void>(resolve => setTimeout(resolve, 0))
  await yieldToScene()
  const rnd = randomSource(1949)
  const noise = () => rnd() * 2 - 1
  const rate = 24000
  const mono = (length: number) => ctx.createBuffer(1, length * rate, rate)
  // Stable second-order resonators let each partial die away independently.
  function ring(buf: AudioBuffer, hz: number, amplitude: number, life: number) {
    const samples = buf.getChannelData(0)
    const radius = Math.exp(-1 / (life * rate))
    const theta = 2 * Math.PI * hz / rate
    const a = 2 * radius * Math.cos(theta)
    const b = radius * radius
    let prev = -Math.sin(theta) * amplitude, now = 0
    const stop = Math.min(samples.length, Math.floor(rate * life * 8))
    for (let i = 0; i < stop; i++) {
      samples[i] += now
      const next = a * now - b * prev
      prev = now
      now = next
    }
  }
  function strike(buf: AudioBuffer, rise: number, noiseLevel: number) {
    const s = buf.getChannelData(0)
    let wood = 0
    for (let i = 0; i < s.length; i++) {
      if (i < rate * 0.064) {
        wood += 0.32 * (noise() - wood)
        s[i] += wood * noiseLevel * Math.exp(-i / (rate * 0.009))
      }
      s[i] *= Math.min(1, i / (rate * rise), (s.length - i - 1) / (rate * 0.1))
    }
    return buf
  }
  // The two close modes produce the characteristic slow beating after a toll.
  const bronze = mono(14)
  for (const [multiple, amp, decay] of [
    [0.502, 0.32, 3.7], [1, 0.62, 3.1], [1.0072, 0.25, 3.7],
    [1.495, 0.22, 2.9], [2.012, 0.22, 2.1], [2.35, 0.23, 1.54],
    [2.37, 0.13, 1.37], [2.96, 0.12, 1.8], [3.81, 0.17, 0.9],
    [4.1, 0.07, 0.78], [5.32, 0.08, 0.45], [6.58, 0.05, 0.33],
    [8.22, 0.025, 0.23], [10.45, 0.011, 0.12]
  ]) ring(bronze, middleD * multiple / 2, amp, decay)
  strike(bronze, 0.023, 0.35)
  await yieldToScene()
  function pluck(hz: number, life: number, point: number) {
    const buf = mono(life * 6)
    for (let h = 1; h <= 19; h++) {
      const freq = hz * h * Math.sqrt(1 + 0.000073 * h * h)
      if (freq > rate * 0.4) break
      const decay = life / (1 + 0.17 * (h - 1) + 0.027 * (h - 1) ** 2)
      const level = 1.21 * Math.sin(Math.PI * h * point) / (h ** 1.36)
      ring(buf, freq, level, decay)
      ring(buf, freq * 0.997, 0.21 * level, decay * 1.32)
    }
    ring(buf, 182, 0.20, 0.054)
    ring(buf, 410, 0.11, 0.038)
    return strike(buf, 0.0025, 0.31)
  }
  const low = pluck(middleD / 2, 1.72, 0.255)
  await yieldToScene()
  const high = pluck(middleD * 1.5, 0.93, 0.205)
  const lute = pluck(middleD, 0.36, 0.136)
  const drum = mono(2)
  const membrane = drum.getChannelData(0)
  for (let i = 0; i < membrane.length; i++) {
    const t = i / rate
    membrane[i] = Math.sin(2 * Math.PI * (66 * t - 1.9 * Math.exp(-24 * t))) * Math.exp(-t * 4.7)
  }
  ring(drum, 104, 0.33, 0.245)
  ring(drum, 139, 0.21, 0.185)
  ring(drum, 252, 0.11, 0.08)
  strike(drum, 0.009, 0.58)

  // Independent ripples on two banks. Slow swells modulate a band of filtered
  // turbulence, with small upward chirps scattered along the wave crests.
  const river = ctx.createBuffer(2, rate * 17, rate)
  for (let ch = 0; ch < 2; ch++) {
    await yieldToScene()
    const data = river.getChannelData(ch)
    let low = 0, mid = 0, top = 0
    for (let i = 0; i < data.length; i++) {
      const t = i / rate
      const n = noise()
      top += 0.43 * (n - top)
      mid += 0.087 * (top - mid)
      low += 0.023 * (mid - low)
      const swash = Math.sin(2.33 * t + 0.6 * ch + Math.sin(t * 1.3))
      const swell = 0.76 + 0.20 * swash + 0.14 * Math.sin(t * 0.85 + ch)
      data[i] = ((mid - low) * 1.33 + (top - mid) * 0.09) * swell * Math.min(1, t * 25, (17 - t) * 25)
    }
    for (let k = 0; k < 170; k++) {
      const start = Math.floor(rnd() * (data.length - 4800))
      const f = 340 + 1000 * rnd() ** 2
      const amp = (0.02 + 0.14 * rnd() ** 2) * (1 + Math.sin(2.33 * start / rate)) * 0.5
      for (let j = 0; j < 4800; j++) {
        const t = j / rate
        data[start + j] += Math.sin(2 * Math.PI * f * t * (1 + 1.9 * t)) *
          amp * Math.min(1, 280 * t) * Math.exp(-45 * t)
      }
    }
  }
  const room = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 2.9), ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    await yieldToScene()
    const data = room.getChannelData(ch)
    let shade = 0
    for (let i = 0; i < data.length; i++) {
      const t = i / room.sampleRate
      shade += 0.31 * (noise() - shade)
      if (t > 0.037) data[i] = shade * Math.exp(-2.15 * t) * Math.min(1, (t - 0.037) * 20) *
        0.028 * Math.sqrt(48000 / room.sampleRate)
    }
    for (const delay of [0.083, 0.127, 0.214, 0.32, 0.431])
      data[Math.floor((delay + rnd() * 0.023) * room.sampleRate)] += 0.32 * Math.exp(-3 * delay)
  }
  return { bronze, low, high, lute, drum, river, room }
}

// Construct the same graph for live playback and offline acoustic checks.
async function createGarden(ctx: BaseAudioContext) {
  const instrument = await instruments(ctx)
  const rand = randomSource(525)
  const mix = ctx.createGain()
  const gate = ctx.createGain()
  gate.gain.value = 0
  const room = ctx.createConvolver()
  room.normalize = false
  room.buffer = instrument.room
  const space = ctx.createGain()
  space.gain.value = 0.67
  space.connect(room).connect(mix)
  const shore = ctx.createBufferSource()
  shore.buffer = instrument.river
  shore.loop = true
  const riverLevel = ctx.createGain()
  riverLevel.gain.value = 0.23
  shore.connect(riverLevel).connect(mix)
  const highpass = ctx.createBiquadFilter()
  highpass.type = 'highpass'
  highpass.frequency.value = 46
  highpass.Q.value = 0.7
  const limit = ctx.createWaveShaper()
  const curve = new Float32Array(4097)
  for (let i = 0; i < curve.length; i++) curve[i] = 0.74 * Math.tanh((i / 2048 - 1) * 1.55)
  limit.curve = curve
  mix.connect(highpass).connect(limit).connect(gate).connect(ctx.destination)
  const split = ctx.createChannelSplitter(2)
  gate.connect(split)
  const meters = [0, 1].map(ch => {
    const meter = ctx.createAnalyser()
    meter.fftSize = 8192
    split.connect(meter, ch)
    return meter
  })
  const start = ctx.currentTime + 0.04
  shore.start(start)
  function play(buffer: AudioBuffer, time: number, rate: number, gain: number, pan: number, bend = 0) {
    const voice = ctx.createBufferSource()
    const level = ctx.createGain()
    const place = ctx.createStereoPanner()
    voice.buffer = buffer
    voice.playbackRate.value = rate
    if (bend) {
      voice.detune.setValueAtTime(0, time + 0.14)
      voice.detune.linearRampToValueAtTime(bend, time + 0.36)
      voice.detune.linearRampToValueAtTime(bend * 0.85, time + 0.63)
      voice.detune.linearRampToValueAtTime(0, time + 1.02)
    }
    place.pan.value = pan
    level.gain.value = gain
    voice.connect(level).connect(place)
    place.connect(space)
    place.connect(mix)
    voice.start(time)
  }
  // Each line occupies one four-beat measure. A low open string alternates
  // with the melody and the small lute answers from the far side of the water.
  const phrases = [
    [[1.25, 3], [2, 2], [2.5, 1], [3, 0]],
    [[0.5, 1], [1, 2, 78], [3.25, 3], [3.75, 4]],
    [[0, 5], [1.5, 4], [2, 3], [3.25, 2]],
    [[0, 1, 110], [2, 0]],
    [[0.25, 3], [1, 4], [2, 5, 63], [3.5, 7]],
    [[0, 6], [1, 5], [2.5, 4], [3, 3, 87]],
    [[0.5, 2], [1, 3], [1.5, 1], [2, 0], [3.5, -1]],
    [[0, 0], [2.5, 1], [3, 2]]
  ]
  let mood = 0, beatIndex = 0, next = start + 0.19
  function schedule(until: number) {
    // A backgrounded tab may return with throttled timers. Do not pile all
    // the missed notes onto its first frame.
    if (next < ctx.currentTime - 0.2) next = ctx.currentTime + 0.05
    while (next < until) {
      const beat = [0.98, 0.90, 1.13][mood]
      const measure = Math.floor(beatIndex / 4)
      const phrase = measure % 8
      const tick = beatIndex % 4
      const t = next
      if (!tick && measure % 5 === 0)
        play(instrument.bronze, t, measure % 10 === 0 ? 1 : 1.498, 0.165, -0.23)
      if (tick === 0 || tick === 2) {
        const root = [-5, -2, -1, -5, -5, -2, -4, -5][phrase]
        const n = tick === 0 ? root : root + (phrase === 2 ? 1 : 3)
        play(instrument.low, t + 0.085, pitch(n) * 2, tick === 0 ? 0.138 : 0.113, -0.32)
      }
      if (!tick || (tick === 3 && phrase % 2)) {
        const drum = [0.128, 0.14, 0.084][mood]
        play(instrument.drum, t, 0.97 + rand() * 0.045, tick === 0 ? drum : drum * 0.58, 0.13)
        if (tick === 3 && phrase === 3)
          play(instrument.drum, t + beat * 0.53, 1.15, drum * 0.41, -0.08)
      }
      for (const [position, n, bend] of phrases[phrase]) {
        if (Math.floor(position) !== tick) continue
        const at = t + (position - tick) * beat + 0.03 * rand()
        const variant = measure >= 8 && phrase % 2 && rand() < 0.23 ? 2 : 0
        const rate = pitch(n + variant)
        if (tick === 0 && phrase % 3 === 2)
          play(instrument.lute, at - 0.094, pitch(n - 1), 0.092, 0.24)
        play(instrument.high, at, rate / 1.5, (0.162 + 0.038 * rand()) / Math.sqrt(rate), -0.16, bend)
      }
      if (tick === 1 && phrase % 2 === 1) {
        const answer = [3, 0, 3, 2, 3, 0, 3, -2][phrase]
        const flourish = phrase === 3 || phrase === 7
        for (let j = 0; j < (flourish ? 5 : 2); j++)
          play(instrument.lute, t + (flourish ? j * 0.096 : j * beat * 0.48) + 0.12,
            pitch(answer + (!flourish && j ? 2 : 0)) * (1 + 0.003 * rand()), 0.113 - 0.010 * j, 0.42)
      }
      next += beat
      beatIndex++
    }
  }
  return {
    gate, meters, schedule,
    setMood(index: number) { mood = index === 1 || index === 2 ? index : 0 }
  }
}

export function createSound() {
  let ctx: AudioContext | undefined
  let ready: ReturnType<typeof createGarden> | undefined
  let garden: Awaited<ReturnType<typeof createGarden>> | undefined
  let transition = 0
  let enabled = false, mood = 0, timer = 0, stop = 0
  const data = new Float32Array(8192)
  return {
    async toggle() {
      ctx ??= new AudioContext({ latencyHint: 'playback' })
      enabled = !enabled
      const token = ++transition
      window.clearTimeout(stop)
      window.clearInterval(timer)
      if (enabled) {
        const live = ctx
        const resume = live.resume()
        ready ??= createGarden(live)
        const graph = garden = await ready
        if (token !== transition) return enabled
        graph.setMood(mood)
        const queue = () => graph.schedule(live.currentTime + 2.5)
        queue()
        timer = window.setInterval(queue, 350)
        graph.gate.gain.setTargetAtTime(1, live.currentTime, 0.082)
        await resume
      } else {
        garden?.gate.gain.setTargetAtTime(0, ctx.currentTime, 0.065)
        stop = window.setTimeout(() => { if (!enabled) void ctx?.suspend() }, 550)
      }
      return enabled
    },
    setMood(value: number) {
      mood = value
      garden?.setMood(mood)
    },
    stats() {
      let power = 0, peak = 0
      if (garden && enabled) {
        for (const meter of garden.meters) {
          meter.getFloatTimeDomainData(data)
          for (const sample of data) {
            power += sample * sample
            peak = Math.max(peak, Math.abs(sample))
          }
        }
      }
      return { rms: Math.sqrt(power / (2 * data.length)), peak, enabled }
    }
  }
}
