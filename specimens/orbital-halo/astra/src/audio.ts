import {random} from './math'
type Context = AudioContext | OfflineAudioContext
function soundscape(ctx:Context){
  const sum=ctx.createGain(),tower=ctx.createGain(),air=ctx.createGain(),out=ctx.createGain()
  const limiter=ctx.createWaveShaper(),curve=new Float32Array(4097)
  for(let i=0;i<curve.length;i++)curve[i]=.79*Math.tanh((i/2048-1)/.79)
  limiter.curve=curve;sum.gain.value=1.25;sum.connect(limiter).connect(out)
  const tone=(hz:number,amp:number,pan:number,detune:number,partial:OscillatorType,bus:AudioNode,filter?:number)=>{
    const o=ctx.createOscillator(),v=ctx.createGain(),p=ctx.createStereoPanner();o.type=partial;o.frequency.value=hz;o.detune.value=detune;p.pan.value=pan;v.gain.value=amp;o.connect(v)
    if(filter){const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=filter;f.Q.value=2.9;v.connect(f).connect(p)}else v.connect(p)
    p.connect(bus)
    const lfo=ctx.createOscillator(),depth=ctx.createGain();lfo.frequency.value=.052+hz*.00016;depth.gain.value=amp*.18;lfo.connect(depth).connect(v.gain);o.start();lfo.start()
  }
  // An open fifth under the major ninth, with vowels formed from two quiet resonances.
  for(const [i,hz] of [110,164.8138,220,277.1826,369.9944].entries()){
    const amp=[.129,.091,.066,.049,.027][i],pan=(i-2)*.25
    tone(hz,amp,pan,-2+i,'sine',sum)
    tone(hz*.9991,amp*.31,-pan,2.1,'triangle',sum)
    tone(hz,amp*.42,pan,3.4,'sawtooth',sum,670+i*40)
    tone(hz,amp*.21,-pan,-4,'sawtooth',sum,1220+i*25)
  }
  tower.connect(sum);tone(55,.088,0,0,'sine',tower);tone(82.4069,.041,.18,1.3,'triangle',tower)
  const len=ctx.sampleRate*7,buf=ctx.createBuffer(2,len,ctx.sampleRate),rng=random(466)
  for(let ch=0;ch<2;ch++){const a=buf.getChannelData(ch);let n=0;for(let i=0;i<len;i++){n=.969*n+(rng()*2-1)*.13;a[i]=n*(.83+.17*Math.cos(i/len*2*Math.PI))}const nfade=1024;for(let i=0;i<nfade;i++)a[len-nfade+i]=a[len-nfade+i]*(1-i/nfade)+a[i]*i/nfade}
  const wind=ctx.createBufferSource(),filter=ctx.createBiquadFilter();wind.buffer=buf;wind.loop=true;filter.type='lowpass';filter.frequency.value=1340
  air.gain.value=.072;wind.connect(filter).connect(air).connect(sum);wind.start()
  return {out,tower,air}
}
const resonance=(distance:number)=>.16+1.51*Math.exp(-Math.max(0,distance)/40)
export class Ambience{
  context?:AudioContext
  private graph?:ReturnType<typeof soundscape>
  private lastTower=-1
  private lastAir=-1
  enabled=false
  async toggle(){
    if(!this.context){this.context=new AudioContext();this.graph=soundscape(this.context);this.graph.out.gain.value=0;this.graph.out.connect(this.context.destination)}
    this.enabled=!this.enabled
    if(this.enabled)await this.context.resume()
    this.graph!.out.gain.setTargetAtTime(this.enabled?1:0,this.context.currentTime,.14)
    return this.enabled
  }
  set(view:string,night:number,distance:number){
    if(!this.graph||!this.context)return
    const tower=resonance(distance),air=view==='orbital'?.016:.067+night*.017
    if(Math.abs(tower-this.lastTower)>.001){this.graph.tower.gain.setTargetAtTime(tower,this.context.currentTime,.42);this.lastTower=tower}
    if(Math.abs(air-this.lastAir)>.0001){this.graph.air.gain.setTargetAtTime(air,this.context.currentTime,.6);this.lastAir=air}
  }
}
export async function measureAudio(view:string,distance:number){
  const sampleRate=24000,ctx=new OfflineAudioContext(2,sampleRate*8,sampleRate),g=soundscape(ctx)
  g.tower.gain.value=resonance(distance);g.air.gain.value=view==='orbital'?.016:.067;g.out.connect(ctx.destination)
  const b=await ctx.startRendering();let sum=0,n=0,peak=0
  for(let c=0;c<b.numberOfChannels;c++){const data=b.getChannelData(c);for(let i=sampleRate;i<data.length;i++){const v=data[i];sum+=v*v;peak=Math.max(peak,Math.abs(v));n++}}
  return {rms:Math.sqrt(sum/n),peak,sampleRate,secondsAnalyzed:7,channels:2}
}
