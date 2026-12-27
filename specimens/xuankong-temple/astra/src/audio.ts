import { random } from './model'

export class GorgeAudio {
  private ctx?: AudioContext
  private master?: GainNode
  private bed?: AudioBufferSourceNode
  private mix?: AudioBuffer
  enabled=false
  private generate(ctx:AudioContext){
    const rate=22050,duration=36,n=rate*duration,rng=random(6613)
    const buffer=ctx.createBuffer(2,n,rate),left=buffer.getChannelData(0),right=buffer.getChannelData(1)
    let wind=0,ripple=0,water=0,gust=0
    for(let i=0;i<n;i++){
      const white=2*rng()-1
      wind=.985*wind+.015*white;gust=.9992*gust+.0008*(2*rng()-1)
      water=.82*water+.18*(2*rng()-1);ripple=.964*ripple+.036*water
      const air=wind*(.47+4*gust)+.46*gust
      const brook=(water-ripple)*.046+.11*ripple
      const t=i/rate
      left[i]=air+brook*(.67+.18*Math.sin(t*.39))
      right[i]=air*.86+brook
    }
    function note(at:number,f:number,amp:number,kind:'qin'|'felt'|'bell',pan:number){
      const harmonics=kind==='qin'?[1,2.002,3.003,4.012,5.03]:kind==='felt'?[1,2.001,3.002,4.004]:[1,2.71,4.13,5.39]
      const levels=kind==='qin'?[1,.34,.19,.085,.022]:kind==='felt'?[1,.26,.085,.032]:[1,.21,.10,.042]
      const decay=kind==='qin'?1.65:kind==='felt'?2.45:3.1,attack=kind==='felt'?.037:.012
      const offset=Math.round(at*rate),span=Math.round(rate*decay*4.25)
      for(let j=0;j<span;j++){
        const t=j/rate,env=(1-Math.exp(-t/attack))*Math.exp(-t/decay)
        let value=0
        for(let k=0;k<harmonics.length;k++){
          value+=levels[k]*Math.exp(-t*k*.94)*Math.sin(2*Math.PI*t*f*harmonics[k])
        }
        value*=env*amp
        const index=(offset+j)%n
        left[index]+=value*(1-pan*.28);right[index]+=value*(.72+pan*.28)
        const echo=(index+Math.round(.177*rate))%n
        right[echo]+=value*.072
        left[(echo+2237)%n]+=value*.041
      }
    }
    const chords=[[130.81,196,261.63],[110,164.81,220],[98,146.83,196],[130.81,164.81,196]]
    chords.forEach((ch,i)=>ch.forEach((f,k)=>note(.2+9*i+k*.105,f,.025/(1+k*.34),'felt',k/3)))
    const melody=[[1.4,392],[4.6,329.63],[7.1,293.66],[11.8,261.63],[16.3,329.63],[20.4,293.66],[23.1,196],[28.6,261.63],[31.8,329.63]]
    melody.forEach(([at,f],i)=>note(at,f,.048,'qin',i%3/3))
    note(18.65,392,.014,'bell',.85)
    let sum=0
    for(let i=0;i<n;i++)sum+=(left[i]**2+right[i]**2)*.5
    const gain=.137/Math.max(.0001,Math.sqrt(sum/n))
    for(let i=0;i<n;i++){left[i]=.77*Math.tanh(left[i]*gain/.77);right[i]=.77*Math.tanh(right[i]*gain/.77)}
    return buffer
  }
  async toggle(){
    if(!this.ctx){
      this.ctx=new AudioContext()
      this.master=this.ctx.createGain()
      this.master.gain.value=0
      this.master.connect(this.ctx.destination)
    }
    const ctx=this.ctx
    this.enabled=!this.enabled
    if(this.enabled) {
      await ctx.resume()
      if(!this.mix)this.mix=this.generate(ctx)
      if(!this.bed){this.bed=ctx.createBufferSource();this.bed.buffer=this.mix;this.bed.loop=true;this.bed.connect(this.master!);this.bed.start()}
    }
    this.master!.gain.cancelScheduledValues(ctx.currentTime)
    this.master!.gain.setTargetAtTime(this.enabled?1:0,ctx.currentTime,.14)
    return this.enabled
  }
  timberCue(){
    if(!this.ctx||!this.master||!this.enabled)return
    const now=this.ctx.currentTime
    for(const [f,a,decay] of [[156,.027,.23],[319,.015,.15],[691,.006,.56]]){
      const sine=this.ctx.createOscillator(),env=this.ctx.createGain()
      sine.frequency.value=f;env.gain.setValueAtTime(0,now)
      env.gain.linearRampToValueAtTime(a,now+.012);env.gain.exponentialRampToValueAtTime(.00001,now+decay*4)
      sine.connect(env).connect(this.master)
      sine.start(now);sine.stop(now+decay*4+.02)
      sine.onended=()=>{sine.disconnect();env.disconnect()}
    }
  }
}
