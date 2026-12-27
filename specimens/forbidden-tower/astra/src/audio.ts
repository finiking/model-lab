import type {Climate} from './atmosphere'

/** Strings, felt hammers and a bronze bell rendered into seamless, calibrated PCM loops. */
export class PalaceAudio {
  private ctx?:AudioContext
  private gain?:GainNode
  private master?:WaveShaperNode
  private weatherGain?:GainNode
  private weather:Climate='snow'
  private enabled=false
  private seed=313214
  private noise(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/2147483648-1}
  get on(){return this.enabled}
  setClimate(c:Climate){this.weather=c
    if(this.weatherGain&&this.ctx)this.weatherGain.gain.setTargetAtTime(c==='rain'?.079:c==='snow'?.033:.019,this.ctx.currentTime,.65)
  }
  private init(){
    const ctx=this.ctx=new AudioContext(),rate=24000,duration=32,n=rate*duration
    const bus=this.gain=ctx.createGain();bus.gain.value=0
    const limit=this.master=ctx.createWaveShaper(),curve=new Float32Array(4097)
    for(let i=0;i<curve.length;i++){const x=2*i/(curve.length-1)-1;curve[i]=.84*Math.tanh(x/.84)}
    limit.curve=curve;bus.connect(limit);limit.connect(ctx.destination)
    const music=ctx.createBuffer(2,n,rate)
    const l=music.getChannelData(0),r=music.getChannelData(1)
    const tone=(start:number,hz:number,amp:number,decay:number,kind:'string'|'felt'|'bell',pan:number)=>{
      const count=Math.ceil(Math.min(9,decay*6)*rate),offset=Math.floor(start*rate)
      const weights=kind==='bell'?[1,.32,.13,.07]:kind==='felt'?[1,.29,.09,.025]:[1,.42,.22,.14]
      const ratios=kind==='bell'?[1,2.42,3.01,4.18]:[1,2.001,3.003,4.009]
      for(let i=0;i<count;i++){
        const t=i/rate,env=(1-Math.exp(-t/(kind==='felt'?.018:.006)))*Math.exp(-t/decay)
        const bend=kind==='string'?.0014*(1-Math.exp(-t*18)):0
        let sound=0
        for(let j=0;j<4;j++)sound+=weights[j]*Math.sin(2*Math.PI*hz*ratios[j]*(t+bend))*Math.exp(-j*.85*t)
        const k=(offset+i)%n,s=amp*env*sound
        l[k]+=s*(.8-pan*.32);r[k]+=s*(.8+pan*.32)
        l[(k+4127)%n]+=s*.12;r[(k+5997)%n]+=s*.14
      }
    }
    const chords=[[146.83,220,293.66],[130.81,196,329.63],[110,164.81,261.63],[123.47,185,293.66]]
    chords.forEach((ch,i)=>ch.forEach((f,j)=>tone(i*8+j*.21,f,.11,3.4,'felt',(j-1)*.45)))
    const melody=[0,2,3,5,3,2,0,-1,2,3,5,7,5,3,2,0]
    const notes=[293.66,329.63,392,440,493.88,587.33,659.25,784]
    melody.forEach((m,i)=>{if(m>=0)tone(i*2+.47+(i%3)*.08,notes[m],.13+(i%4)*.01,1.6,'string',Math.sin(i*2)*.64)})
    tone(14.25,174.61,.067,2.9,'bell',.4)
    let energy=0
    for(let i=0;i<n;i++)energy+=(l[i]*l[i]+r[i]*r[i])*.5
    const gain=.141/Math.sqrt(Math.max(1e-9,energy/n))
    for(let i=0;i<n;i++){l[i]*=gain;r[i]*=gain}
    const play=(buffer:AudioBuffer,destination:AudioNode)=>{
      const source=ctx.createBufferSource();source.buffer=buffer;source.loop=true;source.connect(destination);source.start()
    }
    play(music,bus)
    const air=ctx.createBuffer(2,rate*8,rate),wind=this.weatherGain=ctx.createGain()
    for(let ch=0;ch<2;ch++){
      const channel=air.getChannelData(ch);let low=0,mid=0
      for(let i=0;i<channel.length;i++){
        low=.987*low+.013*this.noise();mid=.83*mid+.17*this.noise()
        channel[i]=(low*4+mid*.5)*(.68+.26*Math.sin(i/channel.length*Math.PI*4+ch))
      }
      for(let i=0;i<1000;i++)channel[i]=channel[i]*(i/1000)+channel[channel.length-1000+i]*(1-i/1000)
    }
    wind.connect(bus);play(air,wind);this.setClimate(this.weather)
  }
  async toggle(){
    if(!this.ctx)this.init()
    this.enabled=!this.enabled
    const ctx=this.ctx!
    if(this.enabled&&ctx.state!=='running')await ctx.resume()
    this.gain!.gain.setTargetAtTime(this.enabled?1:0,ctx.currentTime,.14)
    return this.enabled
  }
  joint(assembled:boolean){
    if(!this.enabled||!this.ctx||!this.gain)return
    const ctx=this.ctx,rate=ctx.sampleRate,buf=ctx.createBuffer(1,Math.floor(rate*.23),rate),samples=buf.getChannelData(0)
    const hz=assembled?380:302
    for(let i=0;i<samples.length;i++){
      const t=i/rate,attack=1-Math.exp(-t*1950)
      samples[i]=attack*(.19*Math.sin(t*hz*6.283)*Math.exp(-t*40)+.075*Math.sin(t*hz*2.72*6.283)*Math.exp(-t*65)+.065*this.noise()*Math.exp(-t*310))
    }
    const source=ctx.createBufferSource();source.buffer=buf;source.connect(this.gain);source.start()
  }
}
