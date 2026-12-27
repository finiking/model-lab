export const seconds=25
export function renderScore(sr:number,mood:number){
 const n=sr*seconds
 const sound=[new Float32Array(n),new Float32Array(n)]
 let seed=84
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
 const events:number[][]=[]
 for(let i=0;i<16;i++)events.push([3.5+i*.383,.69,Math.sin(i*1.78),1])
 for(const t of [9.93,10.7,11.1,11.56,11.92,13.21,13.53,13.7,13.84,14.24,14.95,15.62,16,16.67,17.01,17.34,17.68,18.37,18.72,19.1,19.61,20.73]){
  events.push([t,1.02+random()*.45,random()*1.8-.9,0])
 }
 for(let side=0;side<2;side++){
  const samples=sound[side],pan=side?1:-1
  let low=0,med=0
  for(let i=0;i<n;i++){
   const t=i/sr,r=random()*2-1
   low+=(r-low)*.012;med+=(r-med)*.074
   const pad=Math.sin(t*2*Math.PI*55)+.61*Math.sin(t*2*Math.PI*(82.4+mood*.04))+.48*Math.sin(t*2*Math.PI*110.04)
   samples[i]=(.338*low+.051*med)*[1,.84,1.14][mood]+.041*pad*(.87+.14*Math.sin(.5*t))
  }
  function note(at:number,hz:number,amp:number,decay:number,swell=false){
   const start=Math.round(at*sr)
   for(let i=0;i<Math.min(n-start,sr*decay*6);i++){
    const t=i/sr,phase=t*Math.PI*2*hz
    const env=Math.min(1,t*(swell?.48:86))*Math.exp(-t/decay)
    samples[start+i]+=amp*env*(Math.sin(phase)+.27*Math.sin(phase*2.004)+.12*Math.sin(phase*3.02))
   }
  }
  for(let j=0;j<4;j++){
   const t=.02+j*3.5/3
   note(t,j===3?880:587.33,.115,.49);note(t,293.66,.084,.77)
   note(t,146.83,.082,.56)
  }
  const chord=[[146.83,220,293.66,369.99,440,554.37],[164.81,246.94,329.63,392,493.88,587.33],[130.81,196,261.63,329.63,392,493.88]][mood]
  chord.forEach((f,i)=>{
   note(9.3+i*.24,f*(1+.0006*pan),.044,5.3,true)
   note(15.4+i*.19,f*1.5,.031,3.1,true)
  })
  for(const [on,amp,x,jet] of events){
   const gain=amp*Math.sqrt(.5+.36*pan*x)
   const delay=on+.067+(1-x*pan)*.022,offset=Math.round(sr*delay)
   let rumble=0,mid=0,last=0,crackle=0
   for(let i=0;i<Math.min(n-offset,sr*(jet?1.35:3.8));i++){
    const t=i/sr,r=random()*2-1
    rumble+=(r-rumble)*.019;mid+=(r-mid)*.133
    const e=Math.exp(-t*(jet?5.9:2.04)),attack=Math.min(1,t*150)
    const wave=Math.sin(2*Math.PI*((jet?53:34)*t+4.5*(1-Math.exp(-t*19))))
    let signal=(wave*.268*Math.exp(-t*6.2)+(.94*rumble+.25*mid)*e)*attack
    signal+=.25*r*Math.exp(-t*33)
    if(random()<.0034)crackle=random()
    crackle*=.98
    signal+=.15*crackle*(r-last)*Math.min(1,t*3)*Math.exp(-t*(jet?3:.95))
    last=r
    samples[offset+i]+=signal*gain
   }
  }
  // A late, diffuse reflection from the basin and clusters of short,
  // displaced sparks continue after the last low-frequency reports.
  const delay=Math.round(sr*(.264+side*.061))
  for(let i=n-1;i>=delay;i--)samples[i]+=samples[i-delay]*.128
  for(let j=0;j<630;j++){
   const offset=Math.floor((13.3+random()*11.42)*sr)
   const decay=sr*(.002+random()*.012),amp=.021+random()*.078
   let prev=0
   for(let k=0;k<5*decay&&offset+k<n;k++){
    const n1=random()*2-1
    samples[offset+k]+=(n1-prev)*amp*Math.exp(-k/decay)
    prev=n1
   }
  }
  for(let i=0;i<n;i++)samples[i]=.775*Math.tanh(samples[i]*1.46)*Math.min(1,i/(sr*.042),(n-i)/(sr*.17))
 }
 return sound
}
