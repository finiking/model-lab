import {random} from './craft'
const rate=24000,cycle=36
let recording:{bed:AudioBuffer,ceremony:AudioBuffer}|undefined
function synth(ctx:BaseAudioContext){
 if(recording)return recording
 const rng=random(5393),bed=ctx.createBuffer(2,rate*cycle,rate),ceremony=ctx.createBuffer(2,rate*7,rate)
 function note(buffer:AudioBuffer,start:number,hz:number,amp:number,decay:number,pan:number,bell=false){
  const freq=bell?[1,1.504,2.36,3.04,4.18,6.13]:[1,2,3,4,5,7],weights=bell?[1,.49,.26,.20,.09,.06]:[1,.51,.29,.20,.09,.05]
  const l=buffer.getChannelData(0),r=buffer.getChannelData(1),len=Math.min(buffer.duration,decay*5.6),base=Math.round(start*rate)
  for(let p=0;p<freq.length;p++){
   const w=2*Math.PI*freq[p]*hz/rate,fall=Math.exp(-(1+p*.35)/(rate*decay)),attack=bell?.024:.010
   let a=0,b=1,env=amp*weights[p],sin=Math.sin(w),cos=Math.cos(w)
   for(let i=0;i<Math.floor(len*rate);i++){
    const j=base+i;if(buffer===ceremony&&j>=l.length)break
    const value=a*env*Math.min(1,i/(rate*attack)),ix=j%l.length
    l[ix]+=value*Math.sqrt(1-pan);r[ix]+=value*Math.sqrt(pan)
    const na=a*cos+b*sin;b=b*cos-a*sin;a=na;env*=fall
   }
  }
 }
 let breezeL=0,breezeR=0
 for(let i=0;i<bed.length;i++){const t=i/rate,edge=Math.min(1,t*1.3,(cycle-t)*1.3)
  breezeL=.976*breezeL+.024*(rng()*2-1);breezeR=.979*breezeR+.021*(rng()*2-1)
  const wind=.12+.065*Math.cos(t*Math.PI/9),ground=.030*Math.sin(2*Math.PI*55*t)+.017*Math.sin(2*Math.PI*82.5*t)
  bed.getChannelData(0)[i]=(ground+breezeL*wind)*edge;bed.getChannelData(1)[i]=(ground+breezeR*wind)*edge
 }
 const pent=[146.832,164.814,195.998,220,246.942,293.665,329.628,391.995]
 const tune=[0,3,4,6,5,3,2,4,1,2,5,7,6,4,2,3]
 for(let i=0;i<tune.length;i++){const t=i*2.25+(i%3===0?.18:.45),hz=pent[tune[i]],pan=.23+.52*rng()
  note(bed,t,hz,.087+i%3*.009,1.18,pan);note(bed,t+.28,hz,.023,1.05,1-pan)
 }
 for(const [time,hz] of [[.32,73.416],[18.43,97.999]])note(bed,time,hz,.102,3.4,.51,true)
 for(let i=0;i<8;i++)note(ceremony,.16+i*.34,pent[[0,2,3,5,6,5,7,3][i]]*2,.073,1.37,.19+i%4*.18,true)
 note(ceremony,.06,73.416,.14,2.47,.48,true)
 let sum=0;for(let c=0;c<2;c++)for(const v of bed.getChannelData(c))sum+=v*v
 const gain=.135/Math.sqrt(sum/(2*bed.length))
 for(let c=0;c<2;c++){const b=bed.getChannelData(c);for(let i=0;i<b.length;i++)b[i]*=gain
  const s=ceremony.getChannelData(c);for(let i=0;i<s.length;i++)s[i]*=1.14*Math.min(1,(s.length-i)/rate/.85)}
 return recording={bed,ceremony}
}
function safety(ctx:BaseAudioContext){
 const curve=new Float32Array(8193)
 for(let i=0;i<curve.length;i++){const x=2*i/(curve.length-1)-1;curve[i]=.81*Math.tanh(x/.81)}
 const shaper=ctx.createWaveShaper();shaper.curve=curve;shaper.connect(ctx.destination);return shaper
}
export class PalaceAudio{
 private ctx?:AudioContext;private master?:GainNode;private bed?:AudioBufferSourceNode
 active=false
 async set(on:boolean){
  if(!on&&!this.ctx)return
  if(!this.ctx){this.ctx=new AudioContext();this.master=this.ctx.createGain();this.master.gain.value=0;this.master.connect(safety(this.ctx))
   const buffers=synth(this.ctx);this.bed=this.ctx.createBufferSource();this.bed.buffer=buffers.bed;this.bed.loop=true;this.bed.connect(this.master);this.bed.start()}
  this.active=on;await this.ctx.resume();this.master!.gain.setTargetAtTime(on?1:0,this.ctx.currentTime,.085)
 }
 ring(){if(!this.active||!this.ctx)return;const source=this.ctx.createBufferSource();source.buffer=synth(this.ctx).ceremony;source.connect(this.master!);source.start()}
}
export async function measureAudio(){
 const samples=rate*cycle,ctx=new OfflineAudioContext(2,samples,rate),buf=synth(ctx),lim=safety(ctx)
 for(const [buffer,when] of [[buf.bed,0],[buf.ceremony,10]] as const){const s=ctx.createBufferSource();s.buffer=buffer;s.connect(lim);s.start(when)}
 const rendered=await ctx.startRendering();let sum=0,peak=0,event=0
 for(let c=0;c<2;c++){const ch=rendered.getChannelData(c);for(let i=0;i<ch.length;i++){const v=ch[i];sum+=v*v;peak=Math.max(peak,Math.abs(v));if(i>=10*rate&&i<17*rate)event+=v*v}}
 return {rms:Math.sqrt(sum/(samples*2)),peak,ceremonyRms:Math.sqrt(event/(7*rate*2)),channels:2,sampleRate:rate,duration:cycle}
}
