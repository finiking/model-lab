import {random,tau} from './geometry'

/** A loop of eight four-second bars. Notes spill across the loop boundary, including
 * their early reflections. Uses only the supplied context, including for offline QA. */
export function createSoundscape(ctx:BaseAudioContext,moodIndex=0){
  const rate=ctx.sampleRate,rand=random(2027),length=32*rate
  const buffer=ctx.createBuffer(2,length,rate)
  const L=buffer.getChannelData(0),R=buffer.getChannelData(1)
  const {sin,cos,exp,PI}=Math
  const noise=()=>rand()*2-1
  function event(at:number,duration:number,pan:number,voice:(t:number,i:number)=>number){
    const start=Math.round((at+32)*rate)%length
    const l=Math.sqrt(.5-.5*pan),r=Math.sqrt(.5+.5*pan)
    let k=start
    for(let i=0;i<duration*rate;i++){
      const f=voice(i/rate,i)
      L[k]+=l*f;R[k]+=r*f
      if(++k===length)k=0
    }
  }
  // Low breakers and a much higher fizz as each wave recedes.
  for(let i=0;i<26;i++){
    let lo=0,hi=0,mid=0
    const len=2.6+rand()*2.5,peak=.36+rand()*.36
    event(i*1.23,len,noise()*.88,t=>{
      const w=noise();lo+=(w-lo)*.019;mid+=(w-mid)*.164;hi+=(w-hi)*.53
      const env=sin(PI*t/len)
      return env*env*(peak*lo+.12*(mid-lo)+.016*(hi-mid)*(1+.83*sin(3.2*t)))
    })
  }
  for(const [at,pan] of [[2.15,-.5],[20.8,.61],[22.82,.5]]){
    const len=at>22?3:4.3
    event(at,len,pan,t=>{
      const x=t*tau*137+.22*sin(t*4.)+.4*sin(t*1.5)
      return .136*Math.min(t*3,1)*exp(-.82*t)*(1-t/len)*(sin(x)+.73*sin(x*1.495)+.27*sin(x*2.01)+.12*sin(x*3.03))
    })
  }
  // The bowed pad swells on a D pentatonic theme with slow beating partials.
  const chords=[[73.416,146.83,220,329.63],[49,146.83,196,293.66],[65.406,130.81,196,329.63],[55,110,164.81,293.66]]
  for(let n=0;n<8;n++){
    chords[n%4].forEach((freq,j)=>{
      const w=tau*freq
      event(4*n-.87,6.7,j%2?.33:-.27,t=>{
        const a=w*t+.077*sin(t*2.7)
        const env=sin(PI*t/6.7)
        return env*env*(j===0?.183:.086)*(sin(a)+.51*sin(1.0026*a)+.19*sin(1.998*a)+.079*sin(3.004*a))
      })
    })
  }
  // Double-headed lion drums. Exponentially falling pitch and a short skin impact.
  for(let n=0;n<8;n++){
    const hits=n%2?[0,.72,1,1.5,2,2.75,3,3.25,3.5,3.76]:[0,1.5,1.75,2,3.5]
    for(const beat of hits){
      const bass=beat%2===0,amt=bass?.45:.195+rand()*.059
      let skin=0
      event(4*n+beat,.94,noise()*.23,t=>{
        const p=tau*((bass?61:104)*t+1.57*(1-exp(-38*t)))
        skin+=(noise()-skin)*.25
        return amt*(1-exp(-950*t))*(sin(p)*exp(-t*6.8)+.41*sin(p*1.59)*exp(-t*14)+.74*skin*exp(-54*t))
      })
    }
  }
  // Bronze gong and glassy midnight chimes, tuned inharmonic resonances.
  function bell(at:number,f:number,amp:number,gong=false){
    const parts=gong?[1,1.482,2.352,2.947,4.093,5.531,7.35]:[1,2.003,2.739,4.101,5.42,6.777]
    parts.forEach((partial,j)=>{
      const w=tau*f*partial
      event(at,5.8,.45*noise(),t=>{
        const bend=gong?.029*(1-exp(-6*t)):0
        return amp/(1+.71*j)*sin(w*(t+bend))*(1-exp(-(gong?24:240)*t))*exp(-t*(.77+.24*j))*(1-t/5.8)
      })
    })
  }
  for(let i=0;i<4;i++)bell(i*8,189.3,.129,true)
  ;[587.33,880,739.99,587.33,440,659.26,493.88,587.33].forEach((f,i)=>bell(i*4+.42,f,.094))
  // Two hundred independent, irregular chains of cold sparks.
  for(let emitter=0;emitter<200;emitter++){
    const pan=emitter%2?rand()*.8:-rand()*.8
    for(let k=0;k<13;k++){
      const at=rand()*32,amt=(.014+.136*rand()**3)*(.6+.4*cos(at*tau/8))
      let prev=0
      event(at,.024,pan,t=>{
        const w=noise(),v=w-prev;prev=w
        return amt*v*exp(-t*275)
      })
    }
  }
  let energy=0
  const a=Math.round(.267*rate),b=Math.round(.397*rate)
  for(let i=0;i<length;i++){
    const x=(i+length-a)%length,y=(i+length-b)%length
    L[i]+=.19*R[x]+.093*L[y];R[i]+=.19*L[x]+.093*R[y]
    energy+=L[i]*L[i]+R[i]*R[i]
  }
  const gain=.126/Math.sqrt(energy/(length*2))
  for(const ch of [L,R]){
    for(let i=0;i<length;i++)ch[i]=.72*Math.tanh(gain*ch[i]/.72)
    const end=ch[length-1]
    for(let j=0;j<96;j++)ch[j]=end+(ch[j]-end)*j/96
  }
  const src=ctx.createBufferSource(),tone=ctx.createBiquadFilter(),vol=ctx.createGain()
  tone.type='highshelf';tone.frequency.value=3800
  src.buffer=buffer;src.loop=true
  src.connect(tone).connect(vol).connect(ctx.destination)
  vol.gain.setValueAtTime(0,ctx.currentTime);vol.gain.linearRampToValueAtTime(1,ctx.currentTime+.26)
  const mood=(index:number)=>tone.gain.setTargetAtTime([0,-4,1.5][index]??0,ctx.currentTime,.35)
  mood(moodIndex);src.start()
  return {mood,stop(){src.stop();src.disconnect();tone.disconnect();vol.disconnect()}}
}
