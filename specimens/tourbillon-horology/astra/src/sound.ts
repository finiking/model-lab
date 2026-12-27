// Two alternating pallet sounds, synthesized into short sample-accurate buffers.
export class EscapementSound {
  private ctx: AudioContext | null=null
  private samples: AudioBuffer[]=[]
  enabled=false
  private nextBeat=-1
  private generation=0
  private scheduled=new Map<AudioBufferSourceNode,number>()
  async setEnabled(on:boolean) {
    const generation=++this.generation
    this.enabled=on;this.reset()
    if(!on)return
    if(!this.ctx){
      this.ctx=new AudioContext()
      const rate=this.ctx.sampleRate
      this.samples=[0,1].map(side=>{
        const buf=this.ctx!.createBuffer(1,Math.ceil(rate*.032),rate),d=buf.getChannelData(0)
        let seed=123+side
        for(let i=0;i<d.length;i++){
          seed=(Math.imul(seed,1664525)+1013904223)>>>0
          const t=i/rate,noise=seed/2147483648-1
          d[i]=(.45*noise*Math.exp(-t*690)+.40*Math.sin(t*(side?2600:3200)*Math.PI*2)*Math.exp(-t*340)+.17*Math.sin(t*8100*Math.PI*2)*Math.exp(-t*240))*.20
        }
        return buf
      })
    }
    await this.ctx.resume()
    if(generation===this.generation)this.nextBeat=-1
  }
  schedule(simTime:number,rate:number) {
    if(!this.enabled||!this.ctx||this.ctx.state!=='running')return
    const current=simTime*8
    if(this.nextBeat<Math.floor(current))this.nextBeat=Math.ceil(current)
    while(this.nextBeat<=current+.06*rate*8) {
      const node=this.ctx.createBufferSource()
      node.buffer=this.samples[this.nextBeat%2]
      const at=this.ctx.currentTime+Math.max(0,(this.nextBeat-current)/(8*rate))
      this.scheduled.set(node,at)
      node.onended=()=>{this.scheduled.delete(node);node.disconnect()}
      node.connect(this.ctx.destination);node.start(at)
      this.nextBeat++
    }
  }
  reset(){
    this.nextBeat=-1
    for(const [node,at] of this.scheduled)if(at>=(this.ctx?.currentTime??0))node.stop()
  }
  dispose(){void this.ctx?.close()}
}
