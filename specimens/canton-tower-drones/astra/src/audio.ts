// The 72 s performance is baked from individual voices into a looping stereo
// buffer. A sample clock, including for all the echoes, keeps live playback
// and arbitrary-length OfflineAudioContext renders on the same downbeat.
const duration = 72, rate = 32000, length = rate * duration
// Pure, self-contained DSP so a live performance can be prepared on a
// background thread even from a single local HTML file.
function synthesize(mood: number): [Float32Array, Float32Array] {
  const duration = 72, rate = 32000, length = rate * duration
  const left = new Float32Array(length), right = new Float32Array(length)
  const sineTable = Float32Array.from({ length: 65536 }, (_, i) => Math.sin(2 * Math.PI * i / 65536))
  const s = (cycle: number) => sineTable[(cycle * 65536) & 65535]
  const limit = (x: number) => Math.max(0, Math.min(1, x))
  const pitch = (n: number) => 146.83238 * 2 ** (Math.floor(n / 5) + [0, 2, 4, 7, 9][(n + 50) % 5] / 12)


  let seed = 0x321944
  const rand = () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) * (1 / 2147483648) - 1
  }
  const wet = mood === 2, sunset = mood === 1
  // Voices extend across the edit at bar 36. This preserves natural decays.
  function play(start: number, seconds: number, vol: number, pan: number, voice: (t: number) => number) {
    const l = vol * Math.sqrt(1 - pan), r = vol * Math.sqrt(1 + pan)
    let index = (Math.round(start * rate) + length) % length
    for (let i = 0; i < seconds * rate; i++) {
      const sample = voice(i / rate)
      left[index] += sample * l
      right[index] += sample * r
      if (++index === length) index = 0
    }
  }

  // The guzheng has a bright nail transient, slightly stretched partials,
  // and a delayed left-hand bend on the accented notes.
  function pluck(at: number, n: number, amp: number, bend = 0) {
    const f = pitch(n) * (1 + .0007 * rand()), pan = -.33 + .23 * rand()
    let p = 0, nail = 0, env = 1, attack = 1
    const fall = Math.exp(-(1.35 + .0013 * f) / rate)
    play(at, 3.4, amp * (sunset ? .122 : .102), pan, t => {
      attack *= .9968
      nail += .6 * (rand() - nail)
      p += f / rate * (1 + attack * .013 + bend * limit((t - .19) * 6) * (.034 + .005 * s(t * 5)))
      env *= fall
      return limit(t * 710) * limit((3.4 - t) * 8) * env * (
        s(p) + .43 * s(2.0011 * p) + env * (.39 * s(3.0035 * p) + .13 * s(4.01 * p)) +
        env * env * env * (.12 * s(6.038 * p) + .09 * s(7.06 * p)) + .61 * attack * nail)
    })
  }
  function gaohu(at: number, n: number, beats: number, from: number) {
    const dur = beats * .5, attack = .12 + .04 * rand()
    const f = pitch(n), scoop = (pitch(from) / f - 1) * .44, vibrato = 5.2 + .3 * rand()
    let p = 0, bow = 0
    play(at - .04, dur + .13, (sunset ? .085 : .073) * (.94 + .09 * rand()), .24, t => {
      const v = limit((t - .08) * 4.5)
      const pressure = limit(t / attack) * limit((dur + .13 - t) / .23) * (.92 + .08 * s(t * 1.33))
      const slide = Math.max(0, 1 - t * 7.5)
      const bent = scoop * slide * slide * slide + v * .007 * s(t * vibrato + .04 * s(t * 2))
      p += f * (1 + bent) / rate
      bow = .72 * bow + .28 * rand()
      return pressure * (1 + .045 * s(t * vibrato - .15)) * (
        .88 * s(p) + .45 * s(2 * p + .08) + .29 * s(3 * p + .2) + .13 * s(4 * p) +
        pressure * (.083 * s(5 * p) + .065 * s(6 * p + .1) + .04 * s(8 * p)) + bow * .053)
    })
  }
  function melody(at: number, notes: [number, number][]) {
    let last = notes[0][0] - 1
    for (const [n, beats] of notes) {
      if (n !== -1) {
        gaohu(at, n, beats, last)
        last = n
      }
      at += beats * .5
    }
  }
  // An answering fiddle phrase leaves room for the percussion calls.
  melody(12, [[8, 2.5], [9, .5], [10, 2], [9, 1], [8, 1], [6, 3], [-1, 1],
    [5, 1.5], [6, .5], [8, 3], [7, 1], [6, 1], [5, 3.5]])
  melody(24, [[6, 1], [7, .5], [8, .5], [9, 3], [8, .5], [9, .5], [10, 3], [11, 1], [9, 2], [8, 3]])
  melody(39.75, [[8, .5], [9, .5], [10, 2], [11, 1], [10, .5], [9, .5], [8, 2], [-1, 1], [6, 1], [8, 2], [9, 2]])
  melody(56.5, [[10, 3], [9, 1], [8, 1.5], [6, .5], [5, 4], [-1, 2],
    [4, 1], [5, 1], [6, 2], [8, 2], [6, 1], [5, 4.5]])

  const chords = [[0, 3, 6, 8], [-1, 2, 5, 8], [-2, 1, 5, 9], [0, 3, 5, 7]]
  const motifs = [[0, 1, 2, 3, 2, 1], [0, 2, 3, 1, 2, 3], [2, 1, 0, 1, 2, 1]]
  for (let bar = 0; bar < 24; bar++) {
    const start = bar * 3, chord = chords[bar % 4]
    const notes = motifs[bar % 3], lion = bar >= 11 && bar < 19
    for (let j = 0; j < 6; j++) {
      if ((j % 2 && (lion || (wet && bar % 2))) || (j === 4 && bar % 2)) continue
      const n = chord[notes[j]] + (j === 3 && bar % 2 === 0 ? 5 : 0)
      pluck(start + [0, .74, 1, 1.49, 2.26, 2.51][j] + .011 * rand(), n,
        (j === 0 ? 1.1 : .68 + .18 * rand()) * (lion ? .59 : 1), j === 3 ? 1 : 0)
    }
    for (let j = 0; j < 3; j++) {
      const f = pitch(chord[j] - (j === 0 ? 5 : 0))
      const pan = [0, -.54, .62][j]
      play(start - .9, 4.95, j === 0 ? .059 : .023, pan, t => {
        const env = limit(t / 1.7) * limit((4.95 - t) / 2.15)
        return env * (.74 * s(t * f) + .39 * s(t * (f + .41)) + .23 * s(t * 2 * f + .1 * s(.6 * t)))
      })
    }
  }

  // Airy, glassy partials bloom and disperse at each formation change.
  for (const landing of [3, 11.52, 23.8, 31.68, 43.5, 55.96, 65.5, 71.9]) {
    for (let k = 0; k < 10; k++) {
      const f = pitch(8 + k) * (1 + rand() * .001)
      if (k % 2 === 0 || landing === 11.52) pluck(landing - .64 + k * .068, 4 + k, .37)
      play(landing - 4.2 + .1 * k, 6.8, .009 - k * .00048, rand() * .92, t => {
        const env = s(.5 * t / 6.8)
        return env * env * env * (s(t * f + .08 * s(t * 3)) + .65 * s(t * (f + 1.5)))
      })
    }
  }

  function drum(at: number, level: number, rim = false) {
    let p = 0, snap = 1, env = 1, rattle = 0
    const f = (rim ? 113 : 69) * (1 + .055 * rand())
    play(at, 1.2, level * (rim ? .17 : .33), .115 * rand(), t => {
      snap *= .998
      env *= rim ? .99961 : .9998
      p += f / rate * (1 + snap * .98 + env * .083)
      rattle += .35 * (rand() - rattle)
      return limit(t * 950) * (env * (s(p) + .4 * s(1.59 * p) + .23 * s(2.14 * p) * env)
        + snap * (rattle * 1.14 + .26 * s(4.3 * p) + .28 * s(7.71 * p)))
    })
  }
  function gong(at: number, level: number) {
    // The bent bronze lip splits each spectral mode into a beating doublet.
    const modes = [167, 229, 313, 412, 499, 734, 919, 1465, 1871, 2451, 3387, 4781]
    modes.forEach((f, j) => {
      let phase = .2 * rand(), glide = 1, env = 1
      const fade = Math.exp(-(.77 + .00086 * f) / rate), split = 1.15 + .001 * f
      play(at, 5, level * .057 / (1 + j * .31), .54 * rand(), t => {
        glide *= .99967
        env *= fade
        phase += f * (1 - .047 * glide) / rate
        return env * limit(t * 125) * limit((5 - t) * 3) * (s(phase) + .71 * s(phase + split * t))
      })
    })
  }
  function cymbals(at: number, level: number) {
    let last = 0, env = 1
    play(at, 1.6, .037 * level, rand() * .62, t => {
      const x = rand(), high = x - last
      env *= .99988
      last = x
      return env * limit(t * 200) * (.63 * high + .26 * s(t * 4331) * s(t * 1432))
    })
  }
  for (let j = 0; j < 12; j++) drum(30.21 + j * .12, .17 + j * .042, j % 4 !== 0)
  for (let call = 0; call < 8; call++) {
    const start = 31.68 + call * 3
    if (call % 2 === 0 || call === 7) gong(start, call === 4 ? 1.26 : .95)
    cymbals(start, 1)
    const strokes = call % 2 === 0
      ? [0, 4, 6, 7, 8, 12, 14, 16, 20, 22]
      : [0, 2, 4, 8, 10, 12, 13, 14, 16, 20, 21, 22, 23]
    for (const step of strokes) {
      const offbeat = step % 4 !== 0
      drum(start + step * .125 + .006 * rand(), offbeat ? .59 + .14 * rand() : step % 8 ? .72 : 1, offbeat)
      if (step === 8 || step === 16 || (step === 22 && call % 2)) cymbals(start + step * .125, .53)
    }
  }
  drum(55.68, 1.1)
  gong(55.68, 1.15)

  // Stereo river wash, alternating swells against the quay, and rain grains.
  for (const channel of [left, right]) {
    let low = 0, mid = 0, high = 0
    const phi = rand()
    for (let i = 0; i < length; i++) {
      const t = i / rate, n = rand()
      low += .015 * (n - low)
      mid += .11 * (n - mid)
      high += .35 * (n - high)
      const swell = limit(.39 + .32 * s(t * 17 / duration + phi) + .29 * s(t * 27 / duration))
      const spray = (high - mid) * (wet ? .037 : .008)
      channel[i] += (.12 * low + .03 * mid) * (.43 + swell) + spray + swell * swell * swell * .045 * (mid - low)
    }
  }
  for (let i = 0; i < (wet ? 1350 : 360); i++) {
    const f = (wet ? 2350 : 750) + rand() * (wet ? 1450 : 460)
    let env = 1
    play((rand() + 1) * 36, .12, .017 + rand() * .012, rand() * .92, t => {
      env *= .9976
      return limit(t * 740) * env * s(f * t * (1 + 1.48 * t))
    })
  }

  // Crossed multi-tap reflections. Use the dry source across both sides of
  // the loop so the ambience does not reset at the end of the show.
  const dryL = left.slice(), dryR = right.slice()
  const delays = [937, 1612, 2783, 3519, 5137, 6871, 8523, 11013, 12011, 16049, 24023, 32003]
  for (let j = 0; j < delays.length; j++) {
    const gain = (wet ? .15 : .128) * (1 - .065 * j)
    let a = length - delays[j], b = a - (j % 2 ? 677 : -517)
    let el = 0, er = 0
    for (let i = 0; i < length; i++) {
      el += .43 * (dryR[a] - el)
      er += .43 * (dryL[b] - er)
      left[i] += el * gain
      right[i] += er * gain
      if (++a === length) a = 0
      if (++b === length) b = 0
    }
  }
  // Slow circular gain rides retain the percussion transients. The soft
  // ceiling leaves headroom for interpolation on different output devices.
  const gains = new Float32Array(duration)
  for (let j = 0; j < duration; j++) {
    let power = 0
    for (let i = j * rate; i < (j + 1) * rate; i++) power += left[i] ** 2 + right[i] ** 2
    const target = j >= 31 && j < 56 ? .129 : .098
    gains[j] = target / Math.max(.035, Math.sqrt(power / (2 * rate)))
  }
  const avg = (j: number) => .5 * gains[j % duration] + .25 * (gains[(j + duration - 1) % duration] + gains[(j + 1) % duration])
  for (let j = 0; j < duration; j++) {
    const g0 = avg(j), g1 = avg(j + 1)
    for (let i = 0; i < rate; i++) {
      const g = (g0 + (g1 - g0) * i / rate) / .735
      const idx = (j * rate + i + rate / 2) % length
      left[idx] = .735 * Math.tanh(left[idx] * g)
      right[idx] = .735 * Math.tanh(right[idx] * g)
    }
  }
  return [left, right]
}

let cached: { mood: number, buffer: AudioBuffer } | undefined
export function createSoundscape(ctx: BaseAudioContext, moodIndex: number, heroState = 0) {
  if (!cached || cached.mood !== moodIndex) {
    const buffer = ctx.createBuffer(2, length, rate)
    synthesize(moodIndex).forEach((ch, index) => buffer.getChannelData(index).set(ch))
    cached = { mood: moodIndex, buffer }
  }
  const loop = ctx.createBufferSource(), gain = ctx.createGain()
  loop.buffer = cached.buffer
  loop.loop = true
  loop.connect(gain).connect(ctx.destination)
  const now = ctx.currentTime
  gain.gain.setValueAtTime(0, now).linearRampToValueAtTime(1, now + .06)
  loop.start(now, duration * (Number.isFinite(heroState) ? ((heroState % 1) + 1) % 1 : 0))
  return {
    stop() {
      const t = ctx.currentTime
      gain.gain.cancelScheduledValues(t)
      gain.gain.setTargetAtTime(0, t, .018)
      loop.stop(t + .12)
    }
  }
}

export function createSound(getPhase?: () => number) {
  let ctx: AudioContext | undefined, playing: ReturnType<typeof createSoundscape> | undefined
  let mood = 0, enabled = false, paused = false, preparing = -1, phase = 0, timestamp = 0
  let worker: Worker | undefined
  function playNow() {
    if (!ctx || !enabled || paused) return
    const heroState = getPhase ? getPhase() : phase + (performance.now() - timestamp) / (1000 * duration)
    const next = createSoundscape(ctx, mood, heroState)
    playing?.stop()
    playing = next
  }

  // The synthesis is entirely local. Transfer the resulting PCM once, then
  // release the worker, including when a second mood supersedes a pending one.
  function prepare() {
    if (preparing === mood) return
    worker?.terminate()
    preparing = -1
    if (cached?.mood === mood || typeof Worker === 'undefined') {
      playNow()
      return
    }
    const source = `const pcm = (${synthesize.toString()})(${mood});postMessage(pcm,pcm.map(ch=>ch.buffer))`
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
    worker = new Worker(url)
    URL.revokeObjectURL(url)
    preparing = mood
    const job = worker
    job.onmessage = ({ data }: MessageEvent<Float32Array[]>) => {
      if (worker !== job) return
      job.terminate()
      worker = undefined
      preparing = -1
      const buffer = new AudioBuffer({ numberOfChannels: 2, length, sampleRate: rate })
      data.forEach((ch, index) => buffer.getChannelData(index).set(ch))
      cached = { mood, buffer }
      playNow()
    }
    job.onerror = event => {
      event.preventDefault()
      if (worker !== job) return
      job.terminate()
      worker = undefined
      preparing = -1
      playNow()
    }
  }

  function sync(heroState: number) {
    phase = heroState
    timestamp = performance.now()
    if (enabled) prepare()
  }

  prepare()
  return {
    pause(still: boolean) {
      paused = still
      if (paused) {
        playing?.stop()
        playing = undefined
      }
    },
    toggle(nextMood: number, heroState: number) {
      enabled = !enabled
      if (!enabled) {
        playing?.stop()
        playing = undefined
        return false
      }
      ctx ??= new AudioContext()
      void ctx.resume()
      mood = nextMood
      sync(heroState)
      return true
    },
    setMood(nextMood: number, heroState: number) {
      if (nextMood === mood) return
      mood = nextMood
      sync(heroState)
      if (!enabled) prepare()
    },
    sync
  }
}
