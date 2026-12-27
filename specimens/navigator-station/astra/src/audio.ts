type SoundContext = AudioContext | OfflineAudioContext;

// Shared voice graph for live playback and offline level measurement.
export function createSoundscape(ctx: SoundContext, dest: AudioNode = ctx.destination) {
  const mix=ctx.createGain(),output=ctx.createGain(),limiter=ctx.createWaveShaper();
  const curve=new Float32Array(8193);
  for(let i=0;i<curve.length;i++){const x=i/(curve.length-1)*2-1;curve[i]=.84*Math.tanh(x/.84);}
  limiter.curve=curve;limiter.oversample='2x';mix.connect(limiter).connect(output).connect(dest);
  mix.gain.value=1.41;output.gain.value=1;
  function oscillator(freq:number,level:number,wave:OscillatorType,pan:number,modRate:number,depth:number){
    const osc=ctx.createOscillator(),gain=ctx.createGain(),lfo=ctx.createOscillator(),mg=ctx.createGain(),st=ctx.createStereoPanner();
    osc.type=wave;osc.frequency.value=freq;gain.gain.value=level;st.pan.value=pan;
    lfo.frequency.value=modRate;mg.gain.value=depth;lfo.connect(mg).connect(gain.gain);
    osc.connect(gain).connect(st).connect(mix);osc.start();lfo.start();
  }
  oscillator(39.2,.167,'sine',0,.11,.007);
  oscillator(58.80,.081,'sine',-.12,.075,.005);
  oscillator(78.54,.041,'sine',.14,.37,.008);
  oscillator(117.60,.024,'triangle',.17,.21,.004);
  oscillator(157.1,.010,'sine',-.23,.41,.005);
  function note(at:number,freq:number,amp:number,dur:number,pan:number){
    const o=ctx.createOscillator(),g=ctx.createGain(),p=ctx.createStereoPanner();
    o.frequency.setValueAtTime(freq,at);o.frequency.exponentialRampToValueAtTime(freq*.994,at+dur);
    g.gain.setValueAtTime(.00001,at);g.gain.exponentialRampToValueAtTime(amp,at+.025);g.gain.exponentialRampToValueAtTime(.00001,at+dur);
    p.pan.value=pan;o.connect(g).connect(p).connect(mix);o.start(at);o.stop(at+dur+.02);
    o.onended=()=>{o.disconnect();g.disconnect();p.disconnect();};
  }
  function telemetry(at:number,index:number){note(at,[588,441,523,392][index%4],.013,.62,index%2?.34:-.28);note(at+.12,196.0,.011,.86,.13);}
  function ignition(at:number){
    const bass=ctx.createOscillator(),bg=ctx.createGain();
    bass.frequency.setValueAtTime(83,at);bass.frequency.exponentialRampToValueAtTime(25.8,at+1.75);bass.frequency.exponentialRampToValueAtTime(39.2,at+3.6);
    bg.gain.setValueAtTime(.0001,at);bg.gain.exponentialRampToValueAtTime(.153,at+.25);bg.gain.exponentialRampToValueAtTime(.0001,at+4.2);
    bass.connect(bg).connect(mix);bass.start(at);bass.stop(at+4.24);
    for(let i=0;i<3;i++)note(at+i*.19,440+i*110,.032,.19,i%2?.22:-.18);
    const brass=ctx.createBiquadFilter(),bgain=ctx.createGain();brass.type='lowpass';brass.Q.value=.65;brass.frequency.setValueAtTime(180,at);
    brass.frequency.exponentialRampToValueAtTime(1210,at+2.9);brass.frequency.exponentialRampToValueAtTime(147,at+6.1);
    bgain.gain.setValueAtTime(.00001,at);bgain.gain.exponentialRampToValueAtTime(.036,at+2.65);bgain.gain.exponentialRampToValueAtTime(.00001,at+6.4);
    brass.connect(bgain).connect(mix);for(const [i,hz] of [98,146.83,196.2].entries()){
      const o=ctx.createOscillator();o.type='sawtooth';o.frequency.value=hz;o.detune.value=(i-1)*3.2;o.connect(brass);o.start(at+.5);o.stop(at+6.42);o.onended=()=>o.disconnect();
    }
    const len=Math.floor(ctx.sampleRate*3.0),buffer=ctx.createBuffer(1,len,ctx.sampleRate),d=buffer.getChannelData(0);
    let seed=9123,previous=0;for(let i=0;i<len;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;previous=.72*previous+.28*(seed/2147483648-1);d[i]=previous;}
    const jet=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();jet.buffer=buffer;filter.type='bandpass';filter.Q.value=1.35;
    filter.frequency.setValueAtTime(110,at+1.0);filter.frequency.exponentialRampToValueAtTime(1670,at+2.95);filter.frequency.exponentialRampToValueAtTime(280,at+3.98);
    gain.gain.setValueAtTime(.0001,at+1);gain.gain.exponentialRampToValueAtTime(.16,at+2.85);gain.gain.exponentialRampToValueAtTime(.0001,at+3.98);
    jet.connect(filter).connect(gain).connect(mix);jet.start(at+1);
    jet.onended=()=>{jet.disconnect();filter.disconnect();gain.disconnect();};bass.onended=()=>{bass.disconnect();bg.disconnect();};
  }
  return {output,telemetry,ignition};
}
export class FlightAudio {
  private ctx?:AudioContext;
  private graph?:ReturnType<typeof createSoundscape>;
  private enabled=false;
  private touched=false;
  private tick=0;
  private ping=1.5;
  get active(){return this.enabled;}
  async toggle(){
    this.touched=true;
    if(!this.ctx){this.ctx=new AudioContext();this.graph=createSoundscape(this.ctx);this.graph.output.gain.value=0;}
    this.enabled=!this.enabled;
    if(this.enabled&&this.ctx.state!=='running')await this.ctx.resume();
    const at=this.ctx.currentTime;this.graph!.output.gain.cancelScheduledValues(at);this.graph!.output.gain.setTargetAtTime(this.enabled?1:0,at,.075);
  }
  async unlock(){if(!this.touched)await this.toggle();}
  pulse(){if(this.enabled&&this.ctx)this.graph!.ignition(this.ctx.currentTime+.025);}
  update(){
    if(!this.enabled||!this.ctx||this.ctx.state!=='running')return;
    const t=this.ctx.currentTime;if(t>=this.ping){this.graph!.telemetry(t+.03,this.tick++);this.ping=t+4.6+(this.tick%3)*.69;}
  }
}
