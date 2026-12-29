// 醉翁亭声景。由用户手势调用 toggle() 开关声音，降龙入场时调用 descent()。
// 所有声音均在本地生成。开启后 Web Audio 自行循环，场景无需逐帧更新音频。
const RATE = 24_000
const LOOP_SECONDS = 36
const CUE_SECONDS = 10
const TAU = Math.PI * 2
type Stereo = [Float32Array, Float32Array]

function stereo(seconds: number): Stereo {
  return [new Float32Array(seconds * RATE), new Float32Array(seconds * RATE)]
}

function randomSource(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function smooth(value: number) {
  const x = Math.max(0, Math.min(1, value))
  return x * x * (3 - 2 * x)
}

function hz(midi: number) {
  return 440 * 2 ** ((midi - 69) / 12)
}

// A direct sound and two quiet, opposite-side reflections in the pavilion.
function place(dst: Stereo, mono: Float32Array, start: number, pan: number) {
  const offset = Math.round(start * RATE)
  const left = Math.sqrt((1 - pan) / 2)
  const right = Math.sqrt((1 + pan) / 2)
  for (const [delay, l, r] of [
    [0, left, right],
    [0.071, 0.11 * right, 0.06 * left],
    [0.137, 0.05 * right, 0.12 * left],
  ]) {
    const at = offset + Math.round(delay * RATE)
    const count = Math.min(mono.length, dst[0].length - at)
    for (let i = 0; i < count; i++) {
      dst[0][at + i] += mono[i] * l
      dst[1][at + i] += mono[i] * r
    }
  }
}

// Two banks of the stream. Filtered spray fills the gaps between little rising bubbles.
function* landscape(dst: Stereo) {
  for (let ch = 0; ch < 2; ch++) {
    const noise = randomSource(5147 + ch * 197)
    let spray = 0,
      brook = 0,
      air = 0,
      wind = 0
    let bubble = 0,
      bubbleGain = 0,
      rate = 0,
      glide = 0,
      next = 0
    for (let block = 0; block < dst[ch].length; block += 4096) {
      const end = Math.min(block + 4096, dst[ch].length)
      for (let i = block; i < end; i++) {
        const t = i / RATE
        const gust = 0.69 + 0.21 * Math.sin((TAU * t) / 12 + 0.4) + 0.14 * Math.sin((TAU * t) / 7.2)
        const current = 0.91 + 0.09 * Math.sin((TAU * t) / 4 + ch)
        const waterNoise = 2 * noise() - 1
        const windNoise = 2 * noise() - 1
        spray += 0.48 * (waterNoise - spray)
        brook += 0.1 * (waterNoise - brook)
        air += 0.082 * (windNoise - air)
        wind += 0.015 * (windNoise - wind)
        if (i === next) {
          bubble = 0
          rate = (TAU * (500 + 1350 * noise())) / RATE
          glide = rate * (0.00025 + 0.0006 * noise())
          bubbleGain = 0.015 + 0.06 * noise()
          next += Math.floor(RATE * (0.058 + 0.12 * noise()))
        }
        bubble += rate
        rate += glide
        bubbleGain *= 0.997
        dst[ch][i] =
          current * (0.24 * (spray - brook) + 0.13 * brook + bubbleGain * Math.sin(bubble)) +
          gust * (0.76 * wind + 0.27 * (air - wind))
      }
      yield
    }
  }
}

// Original call and response in D gong (D E F# A B). Durations are in seconds.
const qinNotes = [
  [1.5, 50, 2.7, 0.75],
  [3.38, 57, 2.0, 0.64],
  [4.13, 59, 2.5, 0.52],
  [8.7, 54, 2.6, 0.64],
  [10.25, 52, 2.1, 0.53],
  [13.6, 45, 3.0, 0.8],
  [16.95, 57, 2.0, 0.62],
  [17.62, 62, 2.8, 0.55],
  [21.3, 59, 2.0, 0.57],
  [23.72, 54, 2.5, 0.68],
  [27.8, 52, 2.1, 0.53],
  [29.12, 57, 2.0, 0.58],
  [31.15, 50, 3.0, 0.75],
]
const xiaoNotes = [
  [5.4, 69, 1.18, 0.74],
  [6.68, 71, 1.67, 0.73],
  [9.2, 66, 2.45, 0.74],
  [18.72, 76, 0.85, 0.6],
  [19.66, 74, 1.72, 0.74],
  [22.4, 69, 1.85, 0.7],
  [25.08, 71, 1.05, 0.65],
  [26.25, 66, 1.9, 0.72],
  [32.0, 64, 1.65, 0.6],
]

function instrument(flute: boolean, midi: number, duration: number, level: number) {
  const mono = new Float32Array(Math.round(duration * RATE))
  const noise = randomSource(midi * 733 + mono.length)
  const step = (TAU * hz(midi)) / RATE
  let phase = 0,
    breath = 0
  for (let i = 0; i < mono.length; i++) {
    const t = i / RATE
    const n = noise() * 2 - 1
    breath += 0.29 * (n - breath)
    if (flute) {
      const attack = smooth(t / 0.17)
      const body = attack * smooth((duration - t) / 0.23)
      const vibrato = 0.0029 * smooth(t / 0.42) * Math.sin(TAU * 4.6 * t)
      phase += step * (1 - 0.014 * (1 - attack) + vibrato)
      const tone =
        Math.sin(phase) +
        0.22 * Math.sin(2 * phase + 0.35) +
        0.11 * Math.sin(3 * phase) +
        0.046 * Math.sin(5 * phase)
      mono[i] =
        level *
        body *
        (0.143 * tone * (0.94 + 0.06 * Math.sin(5 * t)) + (0.032 + 0.055 * (1 - attack)) * (n - breath))
    } else {
      phase += step * (1 + 0.002 * Math.exp(-t * 13))
      const body =
        Math.exp(-2.0 * t) * (Math.sin(phase) + 0.56 * Math.sin(2.0002 * phase)) +
        Math.exp(-4.6 * t) * (0.46 * Math.sin(3.001 * phase) + 0.24 * Math.sin(5.003 * phase)) +
        Math.exp(-9 * t) * 0.12 * Math.sin(7.009 * phase)
      mono[i] =
        level *
        smooth(t / 0.004) *
        smooth((duration - t) / 0.09) *
        (0.32 * body + 0.086 * breath * Math.exp(-t * 61))
    }
  }
  return mono
}

function ring(midi: number, duration: number, level: number) {
  const mono = new Float32Array(Math.round(duration * RATE))
  const step = (TAU * hz(midi)) / RATE
  for (let i = 0; i < mono.length; i++) {
    const t = i / RATE,
      p = i * step
    const stone =
      Math.exp(-1.45 * t) * Math.sin(p) +
      0.48 * Math.exp(-2.55 * t) * Math.sin(1.53 * p) +
      0.32 * Math.exp(-3.8 * t) * Math.sin(2.74 * p) +
      0.17 * Math.exp(-7 * t) * Math.sin(4.17 * p)
    mono[i] = level * stone * smooth(t / 0.0025) * smooth((duration - t) / 0.16)
  }
  return mono
}

function* dragon(dst: Stereo) {
  const noise = randomSource(8129)
  let phase = 0,
    core = 0,
    airL = 0,
    airR = 0
  for (let block = 0; block < dst[0].length; block += 4096) {
    const end = Math.min(block + 4096, dst[0].length)
    for (let i = block; i < end; i++) {
      const t = i / RATE,
        rise = smooth(t / 1.55),
        fall = smooth((8.6 - t) / 3.7)
      const sweep = 1 - smooth((t - 0.9) / 5.9)
      const pan = 0.28 * Math.sin(0.84 * t - 1.3)
      const n = noise() * 2 - 1
      core += (0.026 + 0.045 * sweep) * (n - core)
      airL += 0.18 * (noise() * 2 - 1 - airL)
      airR += 0.18 * (noise() * 2 - 1 - airR)
      phase += (TAU * (64 + 112 * sweep + 2.6 * Math.sin(3 * t))) / RATE
      const hum = 0.12 * Math.sin(phase + 0.45 * Math.sin(2 * phase)) + 0.043 * Math.sin(3 * phase)
      const wind = 0.88 * core + hum
      dst[0][i] = rise * fall * ((0.8 - pan) * wind + 0.27 * airL)
      dst[1][i] = rise * fall * ((0.8 + pan) * wind + 0.27 * airR)
    }
    yield
  }
  for (const [at, note, length, level, pan] of [
    [2.78, 81, 2.8, 0.27, -0.28],
    [5.42, 88, 2.5, 0.21, 0.37],
    [7.26, 83, 2.57, 0.27, 0.08],
  ]) {
    place(dst, ring(note, length, level), at, pan)
    yield
  }
}

// Static level calibration and a soft knee. The per-stem bounds also hold at arbitrary cue offsets.
function* calibrate(pcm: Stereo, target: number, ceiling: number) {
  let energy = 0
  for (const channel of pcm) {
    for (let start = 0; start < channel.length; start += 8192) {
      const end = Math.min(start + 8192, channel.length)
      for (let i = start; i < end; i++) energy += channel[i] * channel[i]
      yield
    }
  }
  const gain = target / Math.sqrt(energy / (2 * pcm[0].length))
  const knee = ceiling * 0.78
  for (const channel of pcm) {
    for (let i = 0; i < channel.length; i++) {
      if (i % 8192 === 0) yield
      const s = channel[i] * gain
      if (Math.abs(s) <= knee) channel[i] = s
      else
        channel[i] =
          Math.sign(s) * (knee + (ceiling - knee) * Math.tanh((Math.abs(s) - knee) / (ceiling - knee)))
    }
  }
}

function* renderBed(): Generator<void, Stereo, void> {
  const overlap = RATE // Fold the extra second onto the head with equal-power weights.
  const raw = stereo(LOOP_SECONDS + 1)
  yield* landscape(raw)
  for (const [notes, flute, pan] of [
    [qinNotes, false, -0.33],
    [xiaoNotes, true, 0.26],
  ] as const) {
    for (const [at, note, duration, level] of notes) {
      place(raw, instrument(flute, note, duration, level), at, pan)
      yield
    }
  }
  const frames = LOOP_SECONDS * RATE
  const pcm: Stereo = [raw[0].subarray(0, frames), raw[1].subarray(0, frames)]
  for (const channel of raw) {
    for (let i = 0; i < overlap; i++) {
      const angle = Math.PI * 0.5 * smooth(i / (overlap - 1))
      channel[i] = channel[frames + i] * Math.cos(angle) + channel[i] * Math.sin(angle)
    }
  }
  yield* calibrate(pcm, 0.126, 0.47)
  return pcm
}

function* renderCue(): Generator<void, Stereo, void> {
  const pcm = stereo(CUE_SECONDS)
  yield* dragon(pcm)
  yield* calibrate(pcm, 0.128, 0.43)
  return pcm
}

// Yield during the initial build so the Three.js scene can keep drawing.
async function build(ctx: AudioContext, renderer: Generator<void, Stereo, void>) {
  let deadline = performance.now() + 7
  let part = renderer.next()
  while (!part.done) {
    if (performance.now() >= deadline) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
      deadline = performance.now() + 7
    }
    part = renderer.next()
  }
  const pcm = part.value
  const buffer = ctx.createBuffer(2, pcm[0].length, RATE)
  buffer.getChannelData(0).set(pcm[0])
  buffer.getChannelData(1).set(pcm[1])
  return buffer
}

export class Ambience {
  private ctx?: AudioContext
  private master?: GainNode
  private bedGain?: GainNode
  private buffers?: Promise<[AudioBuffer, AudioBuffer]>
  private cue?: AudioBuffer
  private enabled = false
  private generation = 0
  private pendingCue = false
  private cueUntil = -1

  /** Call from a click/tap. Returns the resulting enabled state; starts muted. */
  async toggle(): Promise<boolean> {
    this.enabled = !this.enabled
    const generation = ++this.generation
    if (!this.enabled) {
      this.pendingCue = false
      const ctx = this.ctx
      if (ctx && this.master) {
        this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.009)
        setTimeout(() => {
          if (this.generation === generation) void ctx.suspend().catch(() => {})
        }, 85)
      }
      return false
    }
    try {
      const ctx = (this.ctx ??= new AudioContext())
      if (!this.master) {
        this.master = ctx.createGain()
        this.master.gain.value = 0
        this.master.connect(ctx.destination)
      }
      // Request resume inside the gesture, before waiting for any PCM generation.
      const resumed = ctx.resume()
      this.buffers ??= Promise.all([build(ctx, renderBed()), build(ctx, renderCue())]).catch((error) => {
        this.buffers = undefined
        throw error
      })
      const [[bed, cue]] = await Promise.all([this.buffers, resumed])
      if (this.generation !== generation) return this.enabled
      if (!this.bedGain) {
        this.bedGain = ctx.createGain()
        this.bedGain.connect(this.master)
        const loop = ctx.createBufferSource()
        loop.buffer = bed
        loop.loop = true
        loop.connect(this.bedGain)
        loop.start()
        this.cue = cue
      }
      this.master.gain.setTargetAtTime(1, ctx.currentTime, 0.013)
      if (this.pendingCue) this.descent()
      return true
    } catch (error) {
      if (this.generation === generation) {
        this.enabled = false
        this.pendingCue = false
      }
      throw error
    }
  }

  /** Trigger one ten-second entrance. Repeated triggers during its tail coalesce. */
  descent(): void {
    if (!this.enabled) return
    const ctx = this.ctx,
      master = this.master,
      bed = this.bedGain
    if (!ctx || !master || !bed || !this.cue) {
      this.pendingCue = true
      return
    }
    this.pendingCue = false
    if (ctx.currentTime < this.cueUntil) return
    const at = ctx.currentTime + 0.012
    const cue = ctx.createBufferSource()
    const level = ctx.createGain()
    level.gain.value = 0.75
    cue.buffer = this.cue
    cue.connect(level)
    level.connect(master)
    // Keep the stream present under the wind and bring it back beneath the last stone's decay.
    bed.gain.setValueAtTime(1, at)
    bed.gain.linearRampToValueAtTime(0.68, at + 1.5)
    bed.gain.setValueAtTime(0.68, at + 7.1)
    bed.gain.linearRampToValueAtTime(1, at + CUE_SECONDS)
    this.cueUntil = at + CUE_SECONDS
    cue.onended = () => {
      cue.disconnect()
      level.disconnect()
    }
    cue.start(at)
  }
}
