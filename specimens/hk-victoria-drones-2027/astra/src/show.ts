import * as T from 'three'
import { bounds, droneCount, formations, pyroDroneCount } from './art'
export const showCentre=new T.Vector3(0,380,295)
const dot=`
varying vec3 tint;
void main(){
 vec2 q=gl_PointCoord*2.-1.;
 float d=dot(q,q);
 float core=1.-smoothstep(.009,.058,d);
 float halo=.17*exp(-d*11.)+.025*exp(-d*3.5);
 gl_FragColor=vec4(tint*(core+halo),1.);
}`
const vert=`
uniform float t, px, morph, flight;
attribute vec3 dest,fromRGB,toRGB;
attribute float tag,nextTag;
varying vec3 tint;
vec2 rotate2(vec2 v,float w){return mat2(cos(w),sin(w),-sin(w),cos(w))*v;}
vec3 pose(vec3 p,float f){
 if(f==5.) {
   vec2 d=p.xy+vec2(0.,302.*p.z/850.);
   d.y*=1.45;d=rotate2(d,.145*sin(t*.66));d.y/=1.45;p.xy=d-vec2(0.,302.*p.z/850.);
 }
 if(f==6.||f==7.)p.xy=rotate2(p.xy,-1.05*sin(t*.41)*(f==6.?1.:.2));
 if(f==8.)p.y+=sin(p.x*.04+t*2.)*3.5;
 if(f==10.)p.xy=(p.xy-vec2(0.,82.))*(1.+.067*sin(t*2.))+vec2(0.,82.);
 if((f>=1.&&f<=4.)||f==9.){
  if(f==3.||f==4.){
   float blink=smoothstep(.995,.9998,cos(t*1.5+2.));
   float y=69.*(1.-p.z/850.)-302.*p.z/850.;
   p.y=mix(p.y,y,.93*blink);
  }
  if(f==9.)p.y-=4.*(1.-cos(t*4.8));
  if(f!=1.){
   p.xy=rotate2(p.xy-vec2(-72.,35.),.059*sin(t*2.4))+vec2(-72.,35.);
   p.y+=4.*sin(t*2.6);p.x+=2.7*sin(t*1.7);
  }
  p.y+=smoothstep(-74.,50.,p.y)*4.2*sin(t*2.6-.35);
 }
 return p;
}
void main(){
 float id=float(gl_VertexID), s=fract(id*.618034);
 vec3 p=mix(pose(position,tag),pose(dest,nextTag),morph);
 float h=sin(morph*3.1415926);
 p.xz=rotate2(p.xz,h*(.32+.68*s));
 p+=h*vec3(46.*sin(id+morph*5.),50.*cos(id*3.14+morph*4.),84.*sin(id*11.));
 // Near the fly-by, small groups arc out of the pattern on individual helices.
 if(flight>.0&&mod(id,27.)<1.){
   float theta=id*.37+t*.84;
   p+=flight*vec3(97.*cos(theta),118.*sin(theta),142.+116.*sin(id));
 }
 p+=vec3(sin(id*8.+1.68*t),cos(1.74*t+id),sin(id+t))*.52;
 vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*mv;
 float g=clamp(850./max(1.,-mv.z),.56,5.);
 gl_PointSize=clamp(px*(3.1+5.74*g),2.,64.);
 float lid=1.;
 if(tag==3.||tag==4.)lid-=.8*smoothstep(.989,.999,cos(t*1.5+2.))*(1.-morph);
 tint=lid*mix(fromRGB,toRGB,morph)*(.86+.18*sin(id*5.3+t*3.5)+.16*s)*(1.27-.36*h);
}`
// Eight sweeps of five-aircraft flights. The gaps between flights survive
// projection, while the depth and trailing wind vary across each sweep.
function sparkFlights(){
  const points:T.Vector3[]=[]
  for(const [side,groups,start,end,low,high,bow,depth] of [
    [-1,6,239,440,38,-51,-35,9],[-1,5,265,443,-39,-89,-19,-68],
    [-1,4,456,573,-46,-5,-7,40],[-1,5,476,655,-85,-28,-15,-86],
    [ 1,7,246,494,12,-30,-48,-32],[ 1,4,283,412,-62,-95,-8,48],
    [ 1,5,452,622,-81,-40,-13,-79],[ 1,4,555,685,-104,-30,-19,7]
  ]){
    for(let i=0;i<5*groups;i++){
      const u=(Math.floor(i/5)+.14+i%5*.18)/groups
      const x=side*(start+(end-start)*u)
      const y=low+(high-low)*u+bow*Math.sin(Math.PI*u)+3.5*Math.cos(i*1.257)
      points.push(new T.Vector3(x,y,depth+34*Math.sin(u*3.9+side)))
    }
  }
  if(points.length!==pyroDroneCount)throw Error('Invalid spark flight size')
  return points
}
const pyroVert=`
uniform float t, px, burn, finale;
varying vec3 tint;
float hash(float s){return fract(sin(mod(s,632.)*47.7)*4385.63);}
void main(){
 float id=float(gl_VertexID);
 #ifdef STREAK
 float k=floor(id/2.);
 #else
 float k=id;
 #endif
 float parent=mod(k,${pyroDroneCount}.);
 float side=sign(position.x);
 float seed=hash(parent+51.);
 float wave=t*1.46+position.x*.038;
 float z=position.z+8.*cos(wave*.54);
 vec2 home=position.xy+vec2(side*finale*28.,4.8*sin(wave));
 vec3 p=vec3(home*(1.-z/850.)-vec2(0.,302.*z/850.),z);
 float pulse=.39+.61*smoothstep(-.82,.65,sin(wave+seed*3.8));
 #ifdef IGNITER
 gl_PointSize=(5.+2.5*pulse)*px;
 tint=vec3(2.2,1.33,.56)*pulse;
 #else
 float fleck=hash(k*3.3+4.);
 float age=fract(t*(.63+seed*.29)+hash(k+7.));
 #ifdef STREAK
 age+=mod(id,2.)*.062;
 #endif
 float drop=(31.+74.*seed*seed+16.*sin(wave*.57))*(.71+.43*fleck);
 float fall=age*(.45+.55*age);
 float wind=sin(t*.84+position.x*.016);
 p.x+=age*(side*(7.+seed*14.)+3.6*(fleck-.5))+fall*(wind*14.+9.);
 p.y-=fall*drop;
 p.z+=age*(16.*(fleck-.5)+7.*wind);
 float flash=pow(.5+.5*sin(t*19.+k*1.59),3.);
 float alpha=(1.-smoothstep(.17,1.,age))*pulse;
 tint=mix(vec3(1.65,1.04,.43),vec3(1.26,.34,.035),min(1.,age+.26*fleck))*alpha;
 #ifdef STREAK
 tint*=.26+.23*flash;
 #else
 tint*=.53+1.54*flash;
 gl_PointSize=px*(3.+3.8*flash)*(1.-.34*age);
 #endif
 #endif
 vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*mv;
 gl_PointSize*=clamp(850./max(1.,-mv.z),.67,5.);
 tint*=burn;
}`
// Two broad willows and three smaller shells. Sample both the trails and
// sparkling heads on the same drag-and-gravity trajectory, in show time.
const shells=[
  [-407,50,-48,106,.58],[-263,77,49,54,.145],
  [158,133,-46,76,.36],[403,45,-65,118,.745],[594,30,4,92,.29]
]
const rays=132, segments=12
const burstVert=`
uniform float t, burn, px, finale;
varying vec3 tint;
const vec4 shells[${shells.length}]=vec4[](${shells.map(s=>'vec4('+s.slice(0,4).map(n=>n.toFixed(1)).join(',')+')').join(',')});
const float delays[${shells.length}]=float[](${shells.map(s=>s[4]).join(',')});
float rand(float x){
  vec3 v=fract(vec3(x)*vec3(.1031,.11369,.13787));
  v+=dot(v,v.yzx+19.19);
  return fract((v.x+v.y)*v.z);
}
void main(){
  float id=float(gl_VertexID);
  #ifdef PEARL
    float ray=floor(id/5.);
    float tail=mod(id,5.)*.135;
  #else
    float ray=floor(id/${segments*2}.);
    float tail=(mod(floor(id*.5),${segments}.)+mod(id,2.))/${segments}.;
  #endif
  int i=int(ray)/${rays};
  vec4 shell=shells[i];
  if(i==2)shell+=finale*vec4(116.,-56.,0.,-15.);
  float big=step(100.,shell.w);
  float clock=t*.322+delays[i];
  float key=ray+floor(clock)*17.;
  float seed=rand(key+1.);
  float inner=step(94.,mod(ray,${rays}.));
  // The shells open rapidly, hang in the air and fall away in sequence.
  float beat=fract(clock);
  float phase=.425*beat+.224*(1.-exp(-14.*beat))+.35*smoothstep(.8,1.,beat)-seed*.037-inner*.09;
  float age=max(phase,0.)*(1.-tail*(.98-.23*phase));
  float theta=ray*2.399963+seed*.11+floor(clock)*.73;
  float depth=rand(key+4.)*1.94-.97;
  vec3 dir=vec3(vec2(cos(theta),sin(theta))*sqrt(1.-depth*depth),depth);
  float radius=shell.w*mix(.73+.33*rand(key+7.),.12+.29*seed,inner)*(1.-exp(-4.8*age));
  vec3 p=shell.xyz;
  p.x+=finale*sign(p.x)*12.;
  p.xy=p.xy*(1.-p.z/850.)-vec2(0.,302.*p.z/850.);
  p+=radius*dir;
  p.y-=shell.w*(.37+.65*big)*age*age*(1.-.55*inner);
  p.x+=age*age*(9.+12.*sin(t*.65+shell.x));
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  float fade=burn*smoothstep(.005,.095,phase)*(1.-smoothstep(.46+.17*seed,.95,phase));
  float glint=.5+.5*cos(ray*37.+t*18.+tail*43.);
  vec3 hue=mix(vec3(1.58,.42,.044),vec3(1.8,1.22,.54),seed*(1.-.62*inner));
  #ifdef PEARL
    gl_PointSize=px*clamp(850./max(1.,-mv.z),.68,4.)*(3.4+3.8*glint)*(1.-tail*.62);
    tint=hue*fade*(.47+glint*glint*1.7)*(1.-tail);
  #else
    tint=hue*fade*pow(1.-tail,.96)*(.18+.43*glint)*(.53+.57*big);
  #endif
}`
export function aerial(scene:T.Scene){
  const root=new T.Group()
  root.position.copy(showCentre)
  scene.add(root)
  const data=formations().map(({pos,col,part})=>[new T.Float32BufferAttribute(pos,3),new T.Float32BufferAttribute(col,3),new T.Float32BufferAttribute(part,1)])
  const uniforms={t:{value:0},px:{value:1},morph:{value:0},flight:{value:0},burn:{value:1},finale:{value:0}}
  const options={uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending}
  const geo=new T.BufferGeometry()
  const drones=new T.Points(geo,new T.ShaderMaterial({...options,vertexShader:vert,fragmentShader:dot}))
  drones.frustumCulled=false;root.add(drones)
  const pyro=new T.Group()
  root.add(pyro)
  const flights=sparkFlights()
  const line='varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);}'
  for(const [type,count] of [['IGNITER',1],['FALL',24],['STREAK',12],['SHELL',segments],['PEARL',5]] as const){
    const trail=type==='STREAK'||type==='SHELL'
    const burst=type==='SHELL'||type==='PEARL'
    const g=new T.BufferGeometry()
    const size=(burst?rays*shells.length:flights.length)*count*(trail?2:1)
    const positions=new Float32Array(3*size)
    if(!burst)for(let i=0;i<size;i++)flights[(trail?i>>1:i)%flights.length].toArray(positions,3*i)
    g.setAttribute('position',new T.BufferAttribute(positions,3))
    const m=new T.ShaderMaterial({...options,defines:{[type]:1},vertexShader:burst?burstVert:pyroVert,fragmentShader:trail?line:dot})
    const mesh=trail?new T.LineSegments(g,m):new T.Points(g,m)
    mesh.frustumCulled=false;pyro.add(mesh)
  }
  let last=-1
  function update(time:number,hero:number,preset:number,px:number,eye:T.Vector3,cue?:[number,number,number]){
    const act=bounds.findIndex(x=>x>hero)-1
    const [a,b,w]=cue??[act,(act+1)%5,T.MathUtils.smoothstep(hero,bounds[act+1]-.023,bounds[act+1])]
    if(last!==a*10+b){
      last=a*10+b
      for(const [j,name] of ['position','fromRGB','tag','dest','toRGB','nextTag'].entries())geo.setAttribute(name,data[j<3?a:b][j%3])
      geo.setDrawRange(0,droneCount)
    }
    const strength=[0,0,1,0,1]
    uniforms.burn.value=T.MathUtils.lerp(strength[a],strength[b],w)
    uniforms.finale.value=T.MathUtils.lerp(a==4?1:0,b==4?1:0,w)
    pyro.visible=uniforms.burn.value>.001
    uniforms.t.value=time;uniforms.px.value=px*(preset===2?.83:1);uniforms.morph.value=w
    uniforms.flight.value=preset===3?T.MathUtils.smoothstep(675-eye.z,0,288):0
    const angle=Math.atan2(eye.x,eye.z-showCentre.z)
    root.rotation.set(preset===2?.34:preset===4?-.23:0,preset===2||preset===4?angle:0,0,'YXZ')
    const size=preset===4?1.17:1
    root.scale.set(size,size,preset===2?.54:preset===4?.74:1)
    root.position.y=preset===4?449:380
    return uniforms.burn.value
  }
  return update
}
