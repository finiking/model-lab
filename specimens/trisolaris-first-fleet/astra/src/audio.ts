type SoundBus={master:GainNode,shimmer:GainNode}
// Frequencies are intentionally inharmonic above a pair of low fundamentals.
function soundBus(ctx:BaseAudioContext):SoundBus {
  const master=ctx.createGain(), shimmer=ctx.createGain()
  master.gain.value=0;shimmer.gain.value=.90;shimmer.connect(master);master.connect(ctx.destination)
  function voice(hz:number,amp:number,upper=false,rate=.06){
    const o=ctx.createOscillator(),envelope=ctx.createGain(),mod=ctx.createOscillator(),depth=ctx.createGain()
    o.type='sine';o.frequency.value=hz;envelope.gain.value=amp
    mod.frequency.value=rate;depth.gain.value=amp*.057;mod.connect(depth).connect(envelope.gain)
    o.connect(envelope).connect(upper?shimmer:master);mod.start();o.start()
  }
  voice(47.6,.145);voice(71.37,.055,false,.093);voice(95.42,.035,false,.044)
  voice(193.7,.031,true,.072);voice(291.6,.017,true,.113);voice(508.1,.009,true,.047)
  voice(732.35,.005,true,.138);voice(1175.31,.0028,true,.231)
  return {master,shimmer}
}
export class DeepSpaceAudio{
  private ctx?:AudioContext
  private bus?:SoundBus
  active=false
  async toggle(){
    if(!this.ctx){this.ctx=new AudioContext();this.bus=soundBus(this.ctx)}
    this.active=!this.active
    await this.ctx.resume()
    const now=this.ctx.currentTime
    this.bus!.master.gain.cancelAndHoldAtTime(now)
    this.bus!.master.gain.setTargetAtTime(this.active?1:0,now,.16)
  }
  phase(dust:number,brake:number){if(this.bus&&this.ctx)this.bus.shimmer.gain.setTargetAtTime(.41+.61*dust+.20*brake,this.ctx.currentTime,.5)}
}
// The verifier samples the exact production graph through an OfflineAudioContext.
export async function measureSound(){
  const ctx=new OfflineAudioContext(1,48000*8,48000),bus=soundBus(ctx)
  bus.master.gain.value=1;bus.shimmer.gain.value=1.02
  const samples=(await ctx.startRendering()).getChannelData(0)
  let energy=0,peak=0
  for(const v of samples){energy+=v*v;peak=Math.max(peak,Math.abs(v))}
  return {rms:Math.sqrt(energy/samples.length),peak,samples:samples.length}
}
