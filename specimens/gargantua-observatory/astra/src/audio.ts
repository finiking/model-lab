// A small additive pipe organ. The score, stereo room and mechanism noise are
// synthesized into a seamless loop at the first user gesture.
const SR=24000, tau=2*Math.PI
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const ease=(x:number)=>{x=clamp(x);return x*x*(3-2*x)}
const midi=(note:number)=>440*2**((note-69)/12)
const register=new Float32Array(8192)
for(let j=0;j<8192;j++){
  const w=j*tau/8192
  register[j]=Math.sin(w)+.28*Math.sin(2*w+.4)+.132*Math.sin(3*w-.24)+.068*Math.sin(4*w)+.032*Math.sin(6*w)+.01*Math.sin(9*w)
}
function score(ctx:AudioContext,swell:boolean){
  const sequence=swell?[[26,33,45,50,57,60,65,76]]:[
    [33,45,52,59,60,64],[29,41,48,55,60,64],[36,43,52,55,62,67],[31,43,50,57,59,62],
    [26,38,45,53,60,64],[29,41,48,55,57,64],[28,40,47,55,59,62],[28,40,47,52,57,59]
  ]
  const length=SR*(swell?6:32), out=ctx.createBuffer(2,length,SR)
  let seed=101
  const rand=()=> (seed=seed*48271%2147483647)/2147483647
  let rms=0,peak=0
  for(let channel=0;channel<2;channel++){
    const dry=out.getChannelData(channel)
    sequence.forEach((chord,bar)=>chord.forEach((note,rank)=>{
      // Slow opening of the lower pipes and slightly detuned upper ranks.
      const offset=(bar*4*SR+rank*172),amp=[.9,.69,.54,.44,.37,.26,.22,.139][rank]
      const step=midi(note)*8192/SR*(1+(channel-.5)*.0007)
      let p=rand()*8192
      for(let k=0;k<SR*(swell?5.1:5.9);k++){
        const t=k/SR
        const env=swell?ease(t/.81)*ease((5.1-t)/3.8):ease(t/(1.42-.113*rank))*ease((5.9-t)/1.98)
        p+=step*(1-.00063*ease(1-t*3))
        dry[(k+offset)%length]+=amp*env*(register[Math.floor(p)&8191]+.133*register[Math.floor(p*2.002)&8191])
      }
    }))
    // Four mutually incommensurate damped reflections and a short diffuser.
    const room=new Float32Array(length)
    for(const delay of [1481,2017,2711,3499]){
      const line=new Float32Array(delay+channel*94)
      let smooth=0
      for(let k=swell?0:-SR*2;k<length;k++){
        const j=(k+line.length*100)%line.length
        smooth=.56*smooth+.44*line[j]
        line[j]=dry[(k+length)%length]+smooth*.76
        if(k>=0)room[k]+=smooth*.21
      }
    }
    for(let k=0;k<length;k++){
      const j=(k+length-359)%length
      let x=dry[k]+room[k]-.287*room[j]
      if(!swell){
        const u=(k%SR)/SR
        x+=.58*Math.sin(tau*k*32.6875/SR)+.24*Math.sin(tau*k*32.75/SR)
        if(u<.088)x+=Math.exp(-58*u)*(.31*Math.sin(8400*u)+.22*(rand()-.5))
      }else x*=ease((length-k)/SR)
      const sample=dry[k]=Math.tanh(x*.335)
      rms+=sample*sample
      peak=Math.max(peak,Math.abs(sample))
    }
  }
  rms=Math.sqrt(rms/(2*length))
  const scale=swell?.298/peak:Math.min(.537/peak,.134/rms)
  for(let i=0;i<2;i++){
    const data=out.getChannelData(i)
    for(let j=0;j<length;j++)data[j]*=scale
  }
  return {buffer:out,rms:rms*scale,peak:peak*scale}
}
export class Soundscape {
  ctx?:AudioContext
  loop?:ReturnType<typeof score>
  chord?:ReturnType<typeof score>
  private output?:GainNode
  private burst?:AudioBufferSourceNode
  enabled=false
  chosen=false
  set(on:boolean,explicit=true){
    if(explicit)this.chosen=true
    if(!this.ctx && on){
      const ctx=this.ctx=new AudioContext()
      this.output=ctx.createGain();this.output.gain.value=0;this.output.connect(ctx.destination)
      this.loop=score(ctx,false)
      this.chord=score(ctx,true)
      const player=ctx.createBufferSource()
      player.buffer=this.loop.buffer
      player.loop=true
      player.connect(this.output);player.start()
    }
    this.enabled=on
    if(!this.ctx)return
    if(on&&this.ctx.state!=='running')void this.ctx.resume()
    this.output!.gain.setTargetAtTime(+on,this.ctx.currentTime,on?.16:.04)
  }
  leap(){
    if(!this.chosen&&!this.enabled)this.set(true,false)
    if(!this.enabled||!this.ctx)return
    this.burst?.stop()
    this.burst=this.ctx.createBufferSource()
    this.burst.buffer=this.chord!.buffer
    this.burst.connect(this.output!)
    this.burst.start()
  }
  metrics(){
    return {enabled:this.enabled,state:this.ctx?.state||'inactive',sampleRate:SR,rms:this.loop?.rms,peak:this.loop?.peak,peakBoundWithSwell:(this.loop?.peak||0)+(this.chord?.peak||0)}
  }
}
