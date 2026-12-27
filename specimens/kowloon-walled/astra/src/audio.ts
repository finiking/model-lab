// A looped stereo field recording synthesized from filtered noise, modal drops and an electric piano.
export class Soundscape {
  private context?:AudioContext
  private bus?:GainNode
  private jet?:AudioBufferSourceNode
  private bed?:AudioBufferSourceNode
  private weatherGain?:GainNode
  enabled=false
  rms=0
  peak=0
  private build(ctx:AudioContext){
    const rate=24000,duration=32,n=rate*duration,buffer=ctx.createBuffer(2,n,rate)
    const chords=[[146.83,220,261.63,329.63],[130.81,196,246.94,329.63],[110,164.81,220,293.66],[123.47,185,246.94,293.66]]
    let seed=7803
    const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}
    let total=0,peak=0
    for(let channel=0;channel<2;channel++){
      const ch=buffer.getChannelData(channel);let soft=0,slow=0
      for(let i=0;i<n;i++){
        const t=i/rate,bar=Math.floor(t/8),beat=t%8,fade=Math.min(1,t/.45,(duration-t)/.45)
        soft=soft*.82+noise()*.18;slow=slow*.987+noise()*.013
        let sound=soft*.12+slow*.21
        const chord=chords[bar]
        for(let j=0;j<4;j++){
          const tt=beat-.11*j
          if(tt<0)continue
          const phase=2*Math.PI*chord[j]*(1+channel*.00035)*tt
          const env=(1-Math.exp(-tt*6))*Math.exp(-tt*.36)*Math.min(1,(8-beat)/.48)
          sound+=env*(Math.sin(phase+.24*Math.sin(phase*2)*Math.exp(-tt*2))+.16*Math.sin(phase*2))*.076
        }
        // Sparse paired strikes resonate at two tin-panel modes, under the broader patter.
        const hit=(t+.022*channel)%.263
        const strike=Math.sin(Math.floor(t/.263)*78.2)**2
        if(hit<.075)sound+=strike*(.009*Math.sin(hit*2*Math.PI*463)+.006*Math.sin(hit*2*Math.PI*727))*Math.exp(-hit*80)
        const drop=(t+channel*.045)%1.837
        if(drop<.15)sound+=Math.sin(2*Math.PI*(680*drop+22*(1-Math.exp(-drop*14))))*Math.exp(-drop*35)*.017
        if(t>21&&t<25.5){const s=t-21;sound+=.038*Math.sin(s/4.5*Math.PI)**2*(Math.sin(2*Math.PI*77.78*t)+.34*Math.sin(2*Math.PI*155.56*t))}
        ch[i]=sound*fade
        total+=ch[i]*ch[i];peak=Math.max(peak,Math.abs(ch[i]))
      }
    }
    const gain=.134/Math.max(.00001,Math.sqrt(total/(n*2)))
    total=0;peak=0
    for(let k=0;k<2;k++){
      const ch=buffer.getChannelData(k)
      for(let i=0;i<n;i++){
        const v=ch[i]*gain,level=Math.abs(v)
        ch[i]=level<=.49?v:Math.sign(v)*(.49+.16*Math.tanh((level-.49)/.16))
        total+=ch[i]*ch[i];peak=Math.max(peak,Math.abs(ch[i]))
      }
    }
    this.rms=Math.sqrt(total/(n*2));this.peak=peak
    this.bus=ctx.createGain();this.bus.gain.value=0;this.bus.connect(ctx.destination)
    this.weatherGain=ctx.createGain();this.weatherGain.connect(this.bus)
    this.bed=ctx.createBufferSource();this.bed.buffer=buffer;this.bed.loop=true;this.bed.connect(this.weatherGain);this.bed.start()
  }
  async toggle(){
    this.context??=new AudioContext()
    await this.context.resume()
    if(!this.bed)this.build(this.context)
    this.enabled=!this.enabled
    this.bus!.gain.setTargetAtTime(this.enabled?1:0,this.context.currentTime,.09)
    return this.enabled
  }
  weather(w:string){if(this.weatherGain&&this.context)this.weatherGain.gain.setTargetAtTime(w==='dusk'?.94:w==='typhoon'?1.06:1,this.context.currentTime,.42)}
  fly(){
    if(!this.enabled||!this.context||!this.bus)return
    const ctx=this.context,rate=18000,n=rate*8,b=ctx.createBuffer(1,n,rate),a=b.getChannelData(0)
    let low=0,ph=0,seed=139
    for(let i=0;i<n;i++){
      const t=i/rate,u=t/8,env=Math.sin(Math.PI*u)**2,whirr=110-54*u
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      low=low*.943+.057*(seed/2147483648-1);ph+=2*Math.PI*whirr/rate
      a[i]=.135*Math.tanh((.34*low+.042*Math.sin(ph)+.017*Math.sin(ph*2.02))/.135)*env
    }
    if(this.jet)this.jet.stop()
    const src=ctx.createBufferSource();src.buffer=b;this.jet=src
    const pan=ctx.createStereoPanner();pan.pan.setValueAtTime(.72,ctx.currentTime);pan.pan.linearRampToValueAtTime(-.7,ctx.currentTime+8)
    src.connect(pan).connect(this.bus);src.onended=()=>{src.disconnect();pan.disconnect();if(this.jet===src)this.jet=undefined};src.start()
  }
}
