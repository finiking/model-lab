import * as T from 'three'
import {scene,V,PI,TAU,rng,u,common,mesh} from './core'
import {tierBase,tierH} from './tower'
export const duration=25
const gold=[2.4,.88,.104],champagne=[2.65,1.48,.49],amber=[2.3,.52,.048],rose=[3.45,.01,.103],scarlet=[3.4,.061,.014],cyan=[.009,1.,3.25],sapphire=[.055,.21,3.1]
const vertex=common+`
attribute vec4 origin,launch,style,ink;
varying vec3 color;
varying vec4 q;
varying float life;
vec3 pointAt(float age){
 float t=max(0.,age);
 vec3 d=launch.xyz*t/max(1.+style.x*t,.001);
 d.y-=style.y*t*t;
 d.x+=.037*d.y*age+.65*sin(ink.a*31.+t*3.)*t;
 return origin.xyz+d;
}
void main(){
 float age=cycle-origin.w;
 if(age<=0.||age>=launch.w){gl_Position=vec4(2.,2.,2.,1.);return;}
 life=age/max(launch.w,.01);
 float trail=min(age,style.z*(.82+life*.46));
 float t=age-position.y*trail;
 vec4 clip=projectionMatrix*viewMatrix*vec4(pointAt(t),1.);
 vec4 next=projectionMatrix*viewMatrix*vec4(pointAt(t+.015),1.);
 vec2 diff=(next.xy*clip.w-clip.xy*next.w)*vec2(projectionMatrix[1][1],projectionMatrix[0][0]);
 vec2 normal=vec2(-diff.y,diff.x)/max(.0001,length(diff));
 float width=style.w*clamp(1060./max(clip.w,3.),.6,2.)*px*.001235;
 width=max(1.35,width);
 clip.xy+=normal*position.x*width*2.*clip.w/max(px,1.)*vec2(projectionMatrix[0][0]/max(projectionMatrix[1][1],.01),1.);
 gl_Position=clip;
 float fade=(1.-smoothstep(.57,1.,life))*smoothstep(.0,.11,age);
 color=ink.rgb*fade*mix(.52,1.,smoothstep(72.,640.,clip.w));
 q=vec4(position.x,position.y,ink.a,t);
}`
const fragment=`
varying vec3 color;varying vec4 q;varying float life;
void main(){
 // MSAA may shade the pixel center beyond a sub-pixel triangle.
 // Bound extrapolated coordinates before applying the exponential kernel.
 float f=clamp(q.y,0.,1.);
 float head=exp(-f*39.);
 float w=q.x*q.x;
 float seed=fract(sin(floor(q.w*55.)+q.z*210.)*753.132);
 float glitter=smoothstep(.62,1.,seed);
 float strobe=.79+.21*sin(q.z*358.+life*80.);
 float strand=exp(-w*22.)+.096*exp(-w*3.);
 float tail=(1.-smoothstep(.02,1.,f))*(.34+.42*glitter);
 if(q.z<.33)tail*=.09+glitter*1.9;
 vec3 c=color*strobe*(strand*(tail+head*2.25)+.19*glitter*exp(-w*7.)*(1.-f));
 gl_FragColor=vec4(clamp(c,vec3(0.),vec3(8.)),1.);
}`
type Flare={p:T.Vector3,birth:number,r:number,col:number[],ttl:number}
export function fireworks(){
 const rnd=rng(211)
 const flares:Flare[]=[],ranges:{birth:number,end:number}[]=[]
 const particles:number[][]=[]
 function trail(p:T.Vector3,start:number,v:T.Vector3,col:number[],life:number,drag:number,gravity:number,len:number,width:number,intensity=1){
  const l=Math.min(life,24.995-start)
  if(l<=0)return
  ranges.push({birth:start,end:start+l})
  particles.push([...p.toArray(),start,...v.toArray(),l,drag,gravity,len,width,...col.map(x=>x*intensity),rnd()])
 }
 function light(p:T.Vector3,birth:number,r:number,col:number[],ttl:number){flares.push({p,birth,r,col,ttl})}
 function burst(p:T.Vector3,start:number,radius:number,col:number[],count:number,willow=false,span=1){
  const life=willow?4.6:2.96
  light(p,start,radius,col,life)
  for(let i=0;i<count;i++){
   const h=2*(i+rnd())/count-1,a=i*2.39996+rnd()*.25,cr=Math.sqrt(1-h*h)
   const dir=new V(Math.cos(a)*cr,h,Math.sin(a)*cr)
   const speed=radius*(1.2+rnd()*.14)*span,lv=life*(.66+.45*rnd())
   const tint=rnd()<.082?champagne:col
   const startT=start+rnd()*.076
   trail(p,startT,dir.clone().multiplyScalar(speed),tint,lv,.56,willow?10.8:8.3,willow?2.95:1.36,1.34+rnd()*1.98,.7+rnd()*.5)
   if(i%2===0){
    for(let j=0;j<(willow?6:3);j++){
     trail(p,startT,dir.clone().multiplyScalar(speed*(.68+rnd()*.31)),j%2?tint:gold,lv*(.73+rnd()*.4),.59,9+rnd()*6,.038+rnd()*.11,1.3+rnd()*1.35,.62+rnd()*.78)
    }
   }
  }
 }
 function peony(x:number,y:number,z:number,start:number,rad:number,col:number[],core:number[],willow=false){
  const p=new V(.941*x+.339*z,y,-.339*x+.941*z)
  const n=Math.floor(54+rad*.92)
  burst(p,start,rad,col,n,willow)
  burst(p,start+.11,rad,core,Math.round(n*.48),false,.54)
  const src=p.clone();src.y=Math.max(22,y-293)
  trail(src,start-1.75,new V(0,(y-src.y+12.25)/1.75,0),champagne,1.98,0,4,1.13,3.2)
 }
 // Star mines are attached to the eaves, including the recessed face launches.
 function mine(tier:number,angle:number,start:number,col:number[],scale:number,num:number,tilt:number,fall=false){
  const radius=39.6/Math.max(.707,Math.abs(Math.cos(angle)),Math.abs(Math.sin(angle)))
  const p=new V(Math.cos(angle)*radius,tierBase+tierH*(tier+1)-3,Math.sin(angle)*radius)
  light(p,start,41*scale,col,1.85)
  for(let i=0;i<num;i++){
   const a=angle+(rnd()-.5)*.44,b=tilt+(rnd()-.5)*.52
   const k=(59+102*rnd())*scale,dir=new V(Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b))
   const front=Math.cos(a-1.223)>.72
   const strength=(front?.22:.79)*(.56+rnd()*.7)*(start<10?1.53:1)
   const life=(fall?3.5:start<10?2.23:1.58)*(.68+rnd()*.58)
   trail(p,start+rnd()*.19,dir.multiplyScalar(k),i%5?col:champagne,life,.51,fall?14.5:11.2,i%3===0?.135:start<10?1.51:1.05,1.6+rnd()*1.94,strength)
  }
 }
 for(let pass=0;pass<2;pass++)for(let tier=0;tier<8;tier++)for(let j=0;j<8;j++){
  const start=3.5+pass*3+tier*.387+j*.069
  mine(tier,j*PI/4,start,(j+tier+pass)%2?gold:scarlet,1.38+pass*.31,21,.59+pass*.125)
 }
 for(let i=0;i<3;i++)burst(new V(0,508,0),9.93+i*.162,144-i*36,i===1?gold:champagne,141,true)
 for(let pass=0;pass<6;pass++){
  for(let tier=0;tier<8;tier++)for(let j=0;j<8;j++){
   const start=10.56+pass*1.68+((pass%2?tier:7-tier)*.088)+j*.023
   let col=(tier+pass)%3===0?scarlet:(tier+pass)%3===1?gold:champagne
   if(pass===3&&tier%2===0)col=cyan
   mine(tier,j*PI/4,start,col,.83+rnd()*.36,pass%2?14:11,.28+.32*rnd(),pass===1||pass===4)
  }
 }
 for(let pass=0;pass<4;pass++)for(let j=0;j<42;j++){
  const a=j*TAU/42
  const v=new V(Math.cos(a)*(48+42*rnd()),105+rnd()*84,Math.sin(a)*(48+42*rnd()))
  for(let i=0;i<5;i++)trail(new V(0,506,0),[10.1,13.56,16.81,19.03][pass]+rnd()*.4,v.clone().multiplyScalar(.66+i*.09),i===2?amber:champagne,1.4+rnd()*1.62,.52,13,i%3?.88:.12,2.4,.63)
 }
 peony(-185,482,-325,10.7,165,rose,gold)
 peony(224,405,-150,11.1,156,champagne,scarlet,true)
 peony(-490,346,-163,11.56,131,cyan,sapphire)
 peony(539,363,-155,11.92,124,amber,gold)
 peony(-335,469,-160,13.21,171,gold,rose,true)
 peony(373,452,-205,13.53,188,rose,champagne)
 peony(683,382,-155,13.02,109,champagne,scarlet,true)
 peony(-577,362,-10,13.6,104,scarlet,amber)
 peony(212,382,-120,13.84,94,cyan,sapphire)
 peony(-175,372,-85,13.89,71,sapphire,cyan)
 peony(-601,513,-230,14.1,88,amber,gold)
 peony(556,509,-104,14.11,80,champagne,amber)
 peony(-172,502,-340,14.95,182,scarlet,champagne)
 peony(254,473,-72,15.62,152,gold,cyan,true)
 for(let i=0;i<11;i++){
  const colors=[cyan,scarlet,champagne,rose,gold]
  peony((i%2?1:-1)*(145+355*rnd()),346+rnd()*164,-rnd()*324,16+i*.337,70+rnd()*93,colors[i%5],colors[(i+2)%5],i>6)
 }
 for(let j=0;j<8;j++)for(let i=0;i<8;i++)mine(i,j*PI/4,19.55+i*.177,champagne,1.06,25,.41,true)
 for(let i=0;i<1600;i++){
  const a=rnd()*TAU,d=rnd()*126+45
  const p=new V(d*Math.cos(a),199+rnd()*286,d*Math.sin(a))
  trail(p,19.78+rnd()*3.43,new V(rnd()*16-8,-10-rnd()*45,2),i%2?champagne:amber,1+rnd()*2,.27,6,.08+rnd()*.15,2.77,1.74)
 }
 // Secondary spinning red fans and long golden comets build the two
 // ascending chases. The delayed finale falls past the final LED message.
 for(let pass=0;pass<2;pass++){
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
   const angle=(j+(i%2)*.5)*PI/4
   mine(i,angle,3.73+pass*3+i*.383+j*.049,(i+j+pass)%2?scarlet:champagne,1.24,7,.31)
  }
 }
 for(let i=0;i<3600;i++){
  const a=rnd()*TAU,d=68+rnd()*159
  const launch=20.3+rnd()*3.24
  const src=new V(Math.cos(a)*d,260+rnd()*212,Math.sin(a)*d)
  trail(src,launch,new V(15*Math.cos(a),-21-rnd()*47,15*Math.sin(a)),i%3?gold:champagne,1.65+rnd()*1.3,.21,7,.046+rnd()*.164,2.12+rnd()*1.46,.53+rnd()*.93)
 }
 // A shared strip spans each analytic trajectory. Submit only live time buckets.
 particles.sort((a,b)=>a[3]-b[3])
 const glitter=new T.ShaderMaterial({
  uniforms:u,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:vertex.split('void main()')[0]+`
   void main(){
    float age=cycle-origin.w;
    if(age<.08||age>=launch.w){gl_Position=vec4(2.,2.,2.,1.);return;}
    life=age/max(.001,launch.w);
    vec4 v=viewMatrix*vec4(pointAt(age),1.);
    float pulse=.55+.45*sin(ink.a*117.+age*22.);
    float w=style.w*(1.+pulse*.56)*clamp(-v.z*.0015,.54,1.1);
    v.xy+=position.xy*w*3.8;
    q=vec4(position.xy,0.,0.);
    color=ink.rgb*(1.-smoothstep(.54,1.,life))*smoothstep(.08,.32,age)*(.08+pulse*pulse*.81);
    gl_Position=projectionMatrix*v;
   }`,
  fragmentShader:`varying vec4 q;varying vec3 color;void main(){
   float d=dot(q.xy,q.xy);
   gl_FragColor=vec4(color*(exp(-d*294.)+.082*exp(-d*34.)),1.);
  }`
 })
 const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:vertex,fragmentShader:fragment})
 mat.forceSinglePass=true
 const buckets:{o:T.Mesh,heads:T.Mesh,t0:number,t1:number}[]=[]
 for(let j=0;j<particles.length;j+=1024){
  const chunk=particles.slice(j,j+1024),g=new T.InstancedBufferGeometry(),verts:number[]=[],ix:number[]=[]
  for(let i=0;i<=24;i++){
   verts.push(-1,i/24,0,1,i/24,0);let k=2*i
   if(i)ix.push(k-2,k-1,k,k,k-1,k+1)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(ix)
  const data=new T.InstancedInterleavedBuffer(new Float32Array(chunk.flat()),16)
  ;['origin','launch','style','ink'].forEach((a,i)=>g.setAttribute(a,new T.InterleavedBufferAttribute(data,4,i*4)))
  g.instanceCount=chunk.length
  const o=mesh(g,mat);o.frustumCulled=false;o.renderOrder=16
  const headsGeo=new T.InstancedBufferGeometry()
  const unit=new T.PlaneGeometry()
  headsGeo.index=unit.index;headsGeo.setAttribute('position',unit.attributes.position)
  for(let a of ['origin','launch','style','ink'])headsGeo.setAttribute(a,g.attributes[a])
  headsGeo.instanceCount=chunk.length
  const heads=mesh(headsGeo,glitter)
  heads.frustumCulled=false;heads.renderOrder=17
  buckets.push({o,heads,t0:chunk[0][3],t1:Math.max(...chunk.map(row=>row[3]+row[7]))})
 }
 const puffs=new T.InstancedBufferGeometry()
 const plane=new T.PlaneGeometry(1,1);puffs.index=plane.index;puffs.setAttribute('position',plane.attributes.position)
 puffs.setAttribute('birth',new T.InstancedBufferAttribute(new Float32Array(flares.flatMap(f=>[...f.p.toArray(),f.birth])),4))
 puffs.setAttribute('rgba',new T.InstancedBufferAttribute(new Float32Array(flares.flatMap(f=>[...f.col,f.r])),4))
 puffs.setAttribute('ttl',new T.InstancedBufferAttribute(new Float32Array(flares.map(f=>f.ttl)),1))
 puffs.instanceCount=flares.length
 const puff=mesh(puffs,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:common+`attribute vec4 birth,rgba;attribute float ttl;varying vec2 q;varying vec4 c;varying vec2 seed;
 void main(){
 float t=cycle-birth.w;
 if(t<0.||t>ttl){gl_Position=vec4(2.,2.,2.,1.);return;}
 float f=t/max(ttl,.01);
 vec4 v=viewMatrix*vec4(birth.xyz+vec3(6.*t,4.*t,0.),1.);
 v.xy+=position.xy*rgba.a*(1.+f*2.);
 q=position.xy;seed=birth.xz+t*.16;
 c=vec4(rgba.rgb*(1.-smoothstep(.15,1.,f))*(1.-smoothstep(23.,25.,cycle)),t);
 gl_Position=projectionMatrix*v;
 }`,
 fragmentShader:common+`varying vec2 q;varying vec4 c;varying vec2 seed;
 void main(){
 float r=dot(q,q);
 if(r>.25)discard;
 float n=fbm(seed+q*6.);
 float smoke=smoothstep(.3,.8,n)*exp(-r*17.)*(1.-smoothstep(.13,.25,r));
 gl_FragColor=vec4(c.rgb*(exp(-max(c.a,0.)*6.)*(exp(-r*290.)*1.6+exp(-r*32.)*.18)+smoke*.119),1.);
 }`}))
 puff.renderOrder=12;puff.frustumCulled=false
 return (h:number)=>{
  const now=h*duration;u.cycle.value=now
  let sum=0,count=0
  for(const f of flares){
   let age=now-f.birth
   if(age>0&&age<2)sum+=Math.exp(-age*4)*f.r*.0019
  }
  for(let b of buckets)b.heads.visible=b.o.visible=now>=b.t0&&now<b.t1
  for(const p of ranges)if(p.birth<=now&&p.end>now)count++
  u.flash.value=Math.min(1.1,sum*(.84+.16*Math.sin(now*34)))
  return count
 }
}
