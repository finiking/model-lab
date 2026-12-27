/// <reference types="vite/client" />
// The show score is rendered into a looping stereo buffer. It can be started at
// any phase, even when the audio device is unlocked halfway through a volley.
import ScoreWorker from './score.worker?worker&inline'
import {renderScore,seconds} from './score'
const ready=new Map<number,Float32Array[]>()
const rate=48000
const cache=new WeakMap<BaseAudioContext,Map<number,AudioBuffer>>()
export function createSoundscape(ctx:BaseAudioContext,mood=0){
 const tracks=cache.get(ctx)??new Map<number,AudioBuffer>()
 if(!tracks.has(mood)){
  const channels=ready.get(mood)??renderScore(rate,mood)
  const buffer=ctx.createBuffer(2,rate*seconds,rate)
  channels.forEach((samples,i)=>buffer.getChannelData(i).set(samples))
  tracks.set(mood,buffer)
 }
 cache.set(ctx,tracks)
 const sound=tracks.get(mood)!
 const source=ctx.createBufferSource(),gain=ctx.createGain()
 source.buffer=sound;source.loop=true;source.connect(gain);gain.connect(ctx.destination)
 return {source,gain,start(offset=0){source.start(ctx.currentTime,offset%seconds)},stop(){
  gain.gain.setTargetAtTime(0,ctx.currentTime,.023);source.stop(ctx.currentTime+.13)
 }}
}
export function createSound(phase:()=>number){
 // A single inline worker synthesizes the same samples as the offline path.
 // A pending request always joins the current simulation phase when ready.
 let waiting:number|undefined
 const worker=new ScoreWorker()
 worker.onmessage=({data})=>{
  ready.set(data.mood,data.channels)
  if(waiting===data.mood)sync(true,data.mood)
  if(ready.size===3)worker.terminate()
 }
 worker.postMessage(rate)
 let ctx:AudioContext|undefined,playing:ReturnType<typeof createSoundscape>|undefined
 function sync(enabled:boolean,mood:number){
  waiting=undefined
  playing?.stop();playing=undefined
  if(!enabled)return
  ctx??=new AudioContext()
  void ctx.resume()
  if(!ready.has(mood)){waiting=mood;return}
  playing=createSoundscape(ctx,mood);playing.start(phase()*seconds)
 }
 return {sync}
}
