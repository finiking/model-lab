/// <reference types="vite/client" />
import {cycle, rate, synthesize} from './audio-worker'
import ScoreWorker from './audio-worker.ts?worker&inline'

const cache = new Map<number, AudioBuffer>()
const wrap = (t: number) => Number.isFinite(t) ? t - Math.floor(t) : 0

function store(ctx: BaseAudioContext, score: ReturnType<typeof synthesize>) {
  const buffer = ctx.createBuffer(2, score.left.length, rate)
  buffer.getChannelData(0).set(score.left)
  buffer.getChannelData(1).set(score.right)
  cache.set(score.mood, buffer)
}

export function createSoundscape(ctx: BaseAudioContext, moodIndex = 0, heroState = 0) {
  const mood = moodIndex === 1 || moodIndex === 2 ? moodIndex : 0
  if (!cache.has(mood)) store(ctx, synthesize(mood))
  const source = ctx.createBufferSource(), output = ctx.createGain()
  source.buffer = cache.get(mood)!
  source.loop = true
  source.connect(output).connect(ctx.destination)
  const start = ctx.currentTime
  source.start(start, wrap(heroState) * cycle)
  source.onended = () => { source.disconnect(); output.disconnect() }
  return {
    source, output, mood,
    phase: () => wrap(heroState + (ctx.currentTime - start) / cycle),
    stop(fade = .06) {
      const now = ctx.currentTime
      output.gain.cancelScheduledValues(now)
      output.gain.setValueAtTime(output.gain.value, now)
      output.gain.linearRampToValueAtTime(0, now + fade)
      source.stop(now + fade)
    }
  }
}

export function createSound() {
  let ctx: AudioContext | undefined, voice: ReturnType<typeof createSoundscape> | undefined
  let enabled = false, paused = false, mood = 0, phase = 0
  let worker: Worker | undefined
  function sync() {
    if (!ctx || !enabled || paused) {
      voice?.stop()
      voice = undefined
      return
    }
    if (voice && voice.mood === mood && Math.abs(wrap(phase - voice.phase() + .5) - .5) * cycle < .15) return
    // On the first visit to a mood, keep rendering and let the worker prepare
    // the PCM. Sync to the latest phase when the score actually arrives.
    if (!cache.has(mood)) {
      if (!worker) {
        worker = new ScoreWorker()
        worker.onmessage = ({data}) => {
          store(ctx!, data)
          worker?.terminate()
          worker = undefined
          sync()
        }
        worker.postMessage(mood)
      }
      return
    }
    voice?.stop()
    voice = createSoundscape(ctx, mood, phase)
    voice.output.gain.setValueAtTime(0, ctx.currentTime)
    voice.output.gain.linearRampToValueAtTime(1, ctx.currentTime + .055)
  }
  return {
    async toggle() {
      enabled = !enabled
      if (enabled) {
        ctx ??= new AudioContext()
        await ctx.resume()
      }
      sync()
      return enabled
    },
    update(moodIndex: number, heroState: number, isPaused: boolean) {
      mood = moodIndex
      phase = heroState
      paused = isPaused
      sync()
    }
  }
}
