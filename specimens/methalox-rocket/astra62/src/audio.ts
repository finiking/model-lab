// A deterministic noise buffer keeps the valve hiss smooth through mode transitions.
export class StandAudio {
 private context?:AudioContext
 private master?:GainNode
 private rumble?:GainNode
 private whine?:OscillatorNode
 private vent?:GainNode
 private bass?:OscillatorNode
 private hiss?:BiquadFilterNode
 private pulse?:GainNode
 private enabled=false
 analyser?:AnalyserNode
 private create(){
   const c=this.context=new AudioContext()
   const master=this.master=c.createGain();master.gain.value=0
   const guard=c.createDynamicsCompressor()
   guard.threshold.value=-8;guard.knee.value=4;guard.ratio.value=8;guard.attack.value=.005;guard.release.value=.2
   this.analyser=c.createAnalyser();this.analyser.fftSize=2048
   master.connect(guard).connect(this.analyser).connect(c.destination)
   const osc=(type:OscillatorType,hz:number,amp:number,dest:AudioNode|AudioParam=master)=>{
     const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=hz;g.gain.value=amp;o.connect(g);if(dest instanceof AudioParam)g.connect(dest);else g.connect(dest);o.start();return o
   }
   this.rumble=c.createGain();this.rumble.connect(master);this.rumble.gain.value=1
   this.bass=osc('sine',43,.153,this.rumble);osc('sine',64.4,.079,this.rumble);osc('sine',86,.036,this.rumble)
   const buf=c.createBuffer(1,c.sampleRate*3,c.sampleRate),data=buf.getChannelData(0)
   let seed=733,prev=0;for(let i=0;i<data.length;i++){seed=(1664525*seed+1013904223)>>>0;prev=prev*.17+(seed/2147483648-1)*.83;data[i]=prev}
   const source=c.createBufferSource();source.buffer=buf;source.loop=true
   const low=c.createBiquadFilter();low.type='lowpass';low.frequency.value=185;low.Q.value=.45
   const lowGain=c.createGain();lowGain.gain.value=.18;source.connect(low).connect(lowGain).connect(this.rumble)
   this.vent=c.createGain();this.vent.gain.value=.046;this.hiss=c.createBiquadFilter();this.hiss.type='bandpass';this.hiss.frequency.value=1920;this.hiss.Q.value=.70
   source.connect(this.hiss).connect(this.vent).connect(master);source.start()
   this.whine=osc('sine',694,.016)
   this.pulse=c.createGain();this.pulse.gain.value=.026;this.pulse.connect(master)
   osc('sine',129,.8,this.pulse);osc('triangle',193.3,.31,this.pulse)
   const lfo=osc('sine',.315,.014,this.pulse.gain)
   lfo.frequency.value=.315
 }
 async toggle(mode:string){
   if(!this.context)this.create()
   await this.context!.resume();this.enabled=!this.enabled;this.mode(mode)
   this.master!.gain.setTargetAtTime(this.enabled?.73:0,this.context!.currentTime,.11)
   return this.enabled
 }
 mode(mode:string){
   if(!this.context)return
   const t=this.context.currentTime,cold=mode==='chilldown'
   this.rumble!.gain.setTargetAtTime(cold?.21:1,t,.28);this.vent!.gain.setTargetAtTime(cold?.12:.047,t,.28)
   this.whine!.frequency.setTargetAtTime(cold?316:694,t,.33)
 }
 ignition(){
   if(!this.context)return
   const t=this.context.currentTime;this.bass!.frequency.cancelScheduledValues(t)
   this.bass!.frequency.setValueAtTime(32,t);this.bass!.frequency.exponentialRampToValueAtTime(46,t+.38);this.bass!.frequency.exponentialRampToValueAtTime(43,t+2.2)
 }
}
