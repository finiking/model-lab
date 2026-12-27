// The score is synthesized lazily. Each part is written into a circular buffer
// so seeking to any show phase preserves ringing notes, echoes and shell tails.
export const cycle = 32, rate = 32000
const length = cycle * rate
const f = 65536 / rate
const sine = new Float32Array(65536), bow = new Float32Array(65536)
const sampleAt = (t: number) => Math.round(t * rate + length) % length

// Semitones over the tonic. A call and response between two music boxes.
const phrases = [
  [0, 7, 2, 12, 5, 14, 6, 16, 10, 14, 12, 12],
  [0, 9, 3, 7, 4, 4, 7, 7, 10, 9, 13, 12, 14, 14],
  [0, 16, 3, 19, 5, 16, 7, 14, 8, 12, 12, 9],
  [0, 7, 2, 4, 5, 2, 6, 4, 9, 7, 14, 9],
  [0, 12, 2, 14, 4, 16, 5, 19, 8, 21, 11, 19, 13, 16, 14, 14],
  [0, 16, 3, 12, 5, 9, 6, 12, 9, 16, 12, 19],
  [0, 21, 2, 19, 4, 16, 7, 14, 10, 12, 12, 9],
  [0, 7, 3, 9, 4, 14, 7, 12, 12, 0]
]
const chords = [
  [-24, -17, -8, -5, 2], [-27, -20, -8, 0, 7],
  [-31, -19, -10, -3, 4], [-29, -22, -10, -5, 0],
  [-32, -25, -8, -5, 2], [-27, -20, -8, 0, 7],
  [-31, -19, -10, -3, 4], [-29, -22, -10, -5, 0]
]
// [show time, horizontal offset in the establishing shot, size]
const shells = [
  [.502, -.35, 1], [.526, .14, .52], [.551, .82, 1], [.579, -.56, .45],
  [.588, .19, .92], [.603, -.37, 1], [.613, -.78, .62], [.625, .85, 1],
  [.657, -.26, 1], [.669, .15, .5], [.687, .62, .63], [.704, -.76, 1],
  [.73, .84, .52], [.741, .22, 1], [.754, -.59, .49], [.772, -.32, 1], [.797, .7, .72]
]

export function synthesize(mood: number) {
  const left = new Float32Array(length), right = new Float32Array(length)
  let seed = 41123 + mood
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const noise = () => random() * 2 - 1
  const tonic = [293.6648, 349.2282, 261.6256][mood]
  const pitch = (n: number) => tonic * 2 ** (n / 12)

  if (!sine[16384]) {
    for (let i = 0; i < 65536; i++) sine[i] = Math.sin(i * Math.PI / 32768)
    for (let i = 0; i < 65536; i++) {
      for (let h = 1; h <= 10; h++) bow[i] += sine[(h * i) & 65535] / (h * (1 + (h - 1) * .32))
    }
  }

  // A small ensemble, two very slightly different bow speeds per chair.
  function strings(start: number, n: number, volume: number, pan: number) {
    const step = pitch(n) * f, vibrato = (4.3 + random()) * f
    const a = volume * (1 - pan), b = volume * (1 + pan)
    let pos = sampleAt(start - .52), p1 = random() * 65536, p2 = random() * 65536
    const off = random() * 65536
    const count = Math.round(5.18 * rate)
    for (let i = 0; i < count; i++) {
      const v = sine[(i * vibrato + off) & 65535] * .0016
      p1 += step * (.9981 + v)
      p2 += step * (1.0017 - .8 * v)
      const swell = Math.min(1, i / (1.22 * rate), (count - i) / (1.26 * rate))
      const amp = swell * (1 + .105 * sine[(off + i * f * .56) & 65535])
      const u = bow[p1 & 65535], w = bow[p2 & 65535]
      left[pos] += (a * u + .46 * b * w) * amp
      right[pos] += (b * w + .46 * a * u) * amp
      if (++pos === length) pos = 0
    }
  }

  // A damped resonator. Layered, slightly inharmonic overtones make the
  // crystal bars and tiny sleigh bells ring at different rates.
  function ping(start: number, hz: number, vol: number, pan: number, decay: number, bend = 0) {
    if (hz > 14000) return
    const k = Math.exp(-1 / (decay * rate)), step = hz * f
    const count = Math.round(decay * rate * 6.5)
    const a = vol * Math.sqrt(1 - pan), b = vol * Math.sqrt(1 + pan)
    let pos = sampleAt(start), p = 0, env = 1
    for (let i = 0; i < count; i++) {
      const y = Math.min(1, i / 104, (count - i) / 128) * env * sine[p & 65535]
      left[pos] += a * y
      right[pos] += b * y
      env *= k
      p += step + bend * f * env
      if (++pos === length) pos = 0
    }
  }

  function celesta(t: number, n: number, vol: number, pan: number) {
    const hz = pitch(n)
    const decay = .61 * Math.sqrt(650 / hz)
    ping(t, hz, vol, pan, decay)
    ping(t, hz * 2.003, .27 * vol, pan, decay * .64)
    ping(t, hz * 3.017, .14 * vol, pan, decay * .21)
    ping(t, hz * 5.407, .24 * vol, pan, .086)
    ping(t, hz * 7.84, .1 * vol, -pan, .049)
    ping(t + .009, hz * 1.004, .18 * vol, -pan, decay * 1.22)
  }
  function jingle(t: number, vol: number, pan: number) {
    for (let k = 0; k < 7; k++) {
      const hz = 3400 + random() * 5720
      ping(t + random() * .054, hz, vol * (.5 + random()), pan + noise() * .15, .04 + random() * .063, 57)
    }
  }

  for (let i = 0; i < 8; i++) {
    const start = i * 4, chord = chords[i]
    chord.forEach((n, j) => strings(start + random() * .17, n, [.048, .034, .029, .026, .016][j], noise() * .42))
    const line = phrases[i]
    for (let j = 0; j < line.length; j += 2) {
      const t = start + line[j] * .25 + random() * .026
      const vol = (.12 + random() * .034) * (line[j] % 4 ? .83 : 1)
      celesta(t, line[j + 1], vol, i % 2 ? .19 : -.21)
      if (mood === 1 && j % 4 === 0) celesta(t + .012, line[j + 1] + 12, .031, .46)
    }
    for (let k = 0; k < 8; k++) {
      const t = start + k * .5 + .03
      const n = chord[[1, 3, 2, 4, 1, 2, 3, 2][k]]
      celesta(t, n + (mood === 2 ? 0 : 12), .034, .32 * Math.cos(k * 1.6))
      if (mood === 1 || (k % 2 === 1 && mood === 0)) jingle(t, mood === 1 ? .011 : .006, noise() * .66)
    }
    // Wind chime clusters at the end of each phrase.
    for (let k = 0; k < 4; k++) {
      const n = [24, 28, 31, 33][i % 2 ? 3 - k : k]
      const t = start + 3.2 + .16 * k + random() * .08
      ping(t, pitch(n), .018, noise() * .74, .72)
      ping(t, pitch(n) * 2.73, .008, noise() * .74, .19)
    }
  }

  // Low-pass and band-pass gusts, already running when the cycle starts.
  for (const channel of [left, right]) {
    let low = 0, mid = 0, high = 0
    const gust = mood === 2 ? .275 : .133
    const offset = random() * 65536
    for (let i = -rate; i < length; i++) {
      const x = noise()
      const lfo = .6 + .22 * sine[(i * 7 * f / cycle + offset) & 65535] + .18 * sine[(i * 3 * f / cycle) & 65535]
      low += .011 * (x - low)
      mid += .051 * (x - mid)
      high += (.07 + .065 * lfo) * (x - high)
      if (i >= 0) channel[i] += (low + .49 * (high - mid)) * lfo * gust
    }
  }

  // Each detonation has a short crack, a downward sub-bass sweep, rolling
  // diffuse thunder and a scattered after-rain of tiny ice sparks.
  for (const [phase, pan, size] of shells) {
    const t = phase * cycle + .086
    const power = size * (mood === 2 ? .72 : 1)
    ping(t, 34 + random() * 12, .224 * power, pan * .2, .246, 54)
    ping(t + .055, 31 + random() * 8, .125 * power, -pan * .24, .43, 16)
    ping(t, 75, .093 * power, pan * .43, .071, 181)
    for (const channel of [left, right]) {
      const vol = power * (1 + (channel === left ? -pan : pan) * .55)
      let pos = sampleAt(t + random() * .012), rumble = 0, crack = 0
      let attack = 1, tail = 1
      for (let i = 0; i < 2 * rate; i++) {
        const x = noise()
        rumble += .022 * (x - rumble)
        crack += .52 * (x - crack)
        channel[pos] += vol * Math.min(1, i / 64) * (.94 * rumble * tail + .224 * crack * attack)
        attack *= .9989
        tail *= .99991
        if (++pos === length) pos = 0
      }
    }
    for (let j = 0; j < 19; j++) {
      const u = random()
      ping(t + .25 + 1.45 * u, pitch([24, 26, 28, 31, 33][j % 5]) * (1 + noise() * .004),
        size * (mood === 2 ? .024 : .014) * (1 - .73 * u), .54 * pan + .45 * noise(), .035 + random() * .107, 37)
    }
  }

  // Cross-reflections off the ice walls. Circular reads preserve all echoes
  // on the first sample as well as on subsequent loops.
  const dryL = left.slice(), dryR = right.slice()
  for (const [delay, gain] of [[.072, .14], [.119, .11], [.24, .068], [.373, .12], [.748, .06]]) {
    let l = sampleAt(-delay), r = sampleAt(-delay - .017)
    for (let i = 0; i < length; i++) {
      left[i] += dryR[l] * gain
      right[i] += dryL[r] * gain
      if (++l === length) l = 0
      if (++r === length) r = 0
    }
  }
  let energy = 0
  for (let i = 0; i < length; i++) energy += left[i] ** 2 + right[i] ** 2
  const gain = .111 / Math.sqrt(energy / (2 * length))
  for (const c of [left, right]) {
    for (let i = 0; i < length; i++) c[i] = .74 * Math.tanh(c[i] * gain / .74)
  }
  return {mood, left, right}
}

// Vite embeds this module in the HTML and also provides a synchronous entry
// for OfflineAudioContext. The live worker hands off the PCM without copying.
if (typeof document === 'undefined' && typeof self !== 'undefined') {
  self.onmessage = ({data}) => {
    const score = synthesize(data)
    self.postMessage(score, {transfer: [score.left.buffer, score.right.buffer]})
  }
}
