import {rng} from './terrain-math'
function soundfield(ctx:BaseAudioContext){
  const sum=ctx.createGain(),master=ctx.createGain(),analyser=ctx.createAnalyser()
  sum.gain.value=1.48;master.gain.value=.82
  const shape=ctx.createWaveShaper(),curve=new Float32Array(4097)
  for(let i=0;i<curve.length;i++)curve[i]=.96*Math.tanh((i/2048-1)*1.55)
  shape.curve=curve;sum.connect(shape).connect(master).connect(analyser).connect(ctx.destination);analyser.fftSize=2048
  const random=rng(7974),length=ctx.sampleRate*8,noise=ctx.createBuffer(2,length,ctx.sampleRate)
  for(let ch=0;ch<2;ch++){const data=noise.getChannelData(ch);for(let i=0;i<length;i++)data[i]=random()*2-1}
  function mod(param:AudioParam,hz:number,depth:number){
    const l=ctx.createOscillator(),g=ctx.createGain();l.frequency.value=hz;g.gain.value=depth;l.connect(g).connect(param);l.start()
  }
  function breeze(freq:number,q:number,level:number,pan:number,cycle:number){
    const s=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain(),p=ctx.createStereoPanner()
    s.buffer=noise;s.loop=true;filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=q;g.gain.value=level;p.pan.value=pan
    mod(filter.frequency,cycle,freq*.19);mod(g.gain,cycle*.7,level*.16);s.connect(filter).connect(g).connect(p).connect(sum);s.start(0,Math.abs(pan)*4)
  }
  breeze(460,.68,.31,-.43,.063);breeze(1630,.47,.19,.47,.097);breeze(154,.7,.33,.12,.052)
  const pad=ctx.createGain();pad.gain.value=1;pad.connect(sum)
  for(const [j,f] of [110,164.8138,220,277.1826,369.994].entries()){
    const o=ctx.createOscillator(),g=ctx.createGain(),p=ctx.createStereoPanner();o.frequency.value=f;o.detune.value=(j%3-1)*3
    g.gain.value=[.05,.037,.026,.018,.009][j];p.pan.value=Math.sin(j*2)*.56;mod(g.gain,.033+j*.008,g.gain.value*.33);o.connect(g).connect(p).connect(pad);o.start()
  }
  const notes=[440,554.365,659.255,739.989,830.609],period=28
  const flute=ctx.createGain();flute.gain.value=.8;flute.connect(sum)
  // Sample-periodic breath envelopes keep the flute sparse through an indefinite visit.
  for(let k=0;k<notes.length;k++){
    const o=ctx.createOscillator(),g=ctx.createGain(),p=ctx.createStereoPanner(),env=ctx.createBuffer(1,period*4000,4000)
    const samples=env.getChannelData(0)
    for(let i=0;i<samples.length;i++){const t=((i/4000-k*5.7+period)%period);samples[i]=t<2.6?.037*Math.sin(Math.PI*t/2.6)**2*(1+.07*Math.sin(t*31)):0}
    const l=ctx.createBufferSource();l.buffer=env;l.loop=true;g.gain.value=0;l.connect(g.gain);l.start()
    p.pan.value=Math.sin(k)*.55;o.frequency.value=notes[k];mod(o.detune,4.8+k*.1,3.5);o.connect(g).connect(p).connect(flute);o.start()
  }
  return {master,analyser,pad}
}
export class Soundscape{
  ctx?:AudioContext; graph?:ReturnType<typeof soundfield>;enabled=false
  async toggle(){
    if(!this.ctx){this.ctx=new AudioContext();this.graph=soundfield(this.ctx);this.graph.master.gain.value=0}
    const g=this.graph!.master.gain
    if(!this.enabled){await this.ctx.resume();g.setTargetAtTime(.82,this.ctx.currentTime,.28);this.enabled=true}
    else{g.setTargetAtTime(0,this.ctx.currentTime,.13);this.enabled=false}
    return this.enabled
  }
  setMood(dark:number){if(this.graph&&this.ctx)this.graph.pad.gain.setTargetAtTime(1+.13*dark,this.ctx.currentTime,.28)}
}
export async function measureAudio(){
  const sampleRate=44100,duration=28,ctx=new OfflineAudioContext(2,sampleRate*duration,sampleRate)
  soundfield(ctx)
  const buffer=await ctx.startRendering();let square=0,peak=0
  for(let ch=0;ch<2;ch++){const d=buffer.getChannelData(ch);for(const s of d){square+=s*s;peak=Math.max(peak,Math.abs(s))}}
  return {rms:Math.sqrt(square/(buffer.length*2)),peak,sampleRate,duration,channels:2}
}
