import {random} from './materials'
import type {Weather} from './effects'

function soundGraph(ctx:BaseAudioContext){
  const mix=ctx.createGain(),limiter=ctx.createDynamicsCompressor()
  limiter.threshold.value=-5;limiter.knee.value=3;limiter.ratio.value=8;limiter.attack.value=.012;limiter.release.value=.21
  const master=ctx.createGain();master.gain.value=.84
  mix.connect(limiter).connect(master).connect(ctx.destination)
  function tone(freq:number,amp:number){
    const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.value=freq;gain.gain.value=amp
    osc.connect(gain).connect(mix);osc.start();return {osc,gain}
  }
  const sub=tone(47,.165),body=tone(72,.058),harmonic=tone(94,.027),pump=tone(510,.0075),upper=tone(765,.0028)
  const rng=random(983),len=ctx.sampleRate*3,buf=ctx.createBuffer(1,len,ctx.sampleRate)
  const data=buf.getChannelData(0);for(let i=0;i<len;i++)data[i]=rng()*2-1
  const noise=ctx.createBufferSource();noise.buffer=buf;noise.loop=true
  function filtered(type:BiquadFilterType,freq:number,q:number,amp:number){
    const f=ctx.createBiquadFilter(),g=ctx.createGain();f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.value=amp
    noise.connect(f).connect(g).connect(mix);return g
  }
  const low=filtered('lowpass',112,.62,.31),hiss=filtered('bandpass',1890,.62,.018)
  noise.start()
  const brass=tone(110,.011)
  brass.osc.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(5),new Float32Array([0,1,.28,.12,.035])))
  const pulse=ctx.createOscillator(),depth=ctx.createGain();pulse.frequency.value=.65;depth.gain.value=.008
  pulse.connect(depth).connect(brass.gain.gain);pulse.start()
  // A soft attack and individually damped partials give each felt note a quiet tail.
  const phrase=ctx.createBuffer(1,Math.round(ctx.sampleRate*3.2),ctx.sampleRate),notes=phrase.getChannelData(0)
  for(let i=0;i<notes.length;i++){
    const time=i/ctx.sampleRate,beat=time%1.6,hz=time<1.6?146.832:110.0
    const angle=2*Math.PI*hz*beat,attack=1-Math.exp(-beat*65)
    notes[i]=.022*attack*(Math.sin(angle)*Math.exp(-beat*4.1)+.24*Math.sin(angle*2.001)*Math.exp(-beat*7.8)+.07*Math.sin(angle*3.008)*Math.exp(-beat*11.5))
  }
  const piano=ctx.createBufferSource();piano.buffer=phrase;piano.loop=true;piano.connect(mix);piano.start()
  function set(weather:Weather,power:number,on:boolean,immediate=false){
    const cold=weather==='chilldown',hot=weather==='thermal',t=ctx.currentTime
    const setParam=(p:AudioParam,value:number)=>{if(immediate)p.setValueAtTime(value,t);else p.setTargetAtTime(value,t,.085)}
    setParam(mix.gain,on?1:0)
    setParam(sub.gain.gain,cold?.144:.117+.053*power)
    setParam(sub.osc.frequency,cold?34:40+7*power)
    setParam(body.gain.gain,cold?.085:.059)
    setParam(body.osc.frequency,cold?56:72)
    setParam(harmonic.gain.gain,cold?.034:.027)
    setParam(pump.osc.frequency,cold?248:360+155*power)
    setParam(pump.gain.gain,cold?.006:hot?.011:.008)
    setParam(upper.osc.frequency,cold?374:550+218*power)
    setParam(low.gain,cold?.18:.22+.10*power);setParam(hiss.gain,cold?.070:.017)
  }
  return {set}
}

export class TestStandAudio {
  private ctx?:AudioContext
  private graph?:ReturnType<typeof soundGraph>
  enabled=false
  async toggle(w:Weather,p:number){
    if(!this.ctx){
      this.ctx=new AudioContext();this.graph=soundGraph(this.ctx);this.graph.set(w,p,false,true)
    }
    this.enabled=!this.enabled
    if(this.ctx.state!=='running'&&this.enabled)await this.ctx.resume()
    this.update(w,p);return this.enabled
  }
  update(w:Weather,p:number){this.graph?.set(w,p,this.enabled)}
}
export async function meterAudio(weather:Weather) {
  const ctx=new OfflineAudioContext(1,48000*4,48000),graph=soundGraph(ctx)
  graph.set(weather,weather==='chilldown'?0:1,true,true)
  const buffer=await ctx.startRendering(),samples=buffer.getChannelData(0)
  let sum=0,peak=0;const skip=12000
  for(let i=skip;i<samples.length;i++){sum+=samples[i]*samples[i];peak=Math.max(peak,Math.abs(samples[i]))}
  return {rms:Math.sqrt(sum/(samples.length-skip)),peak}
}
