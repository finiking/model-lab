// Drone flight plans. Each path is resampled by arc length so the lamps stay
// evenly spaced in the curved petals, pupils and fine lion-mask ornaments.
import * as THREE from 'three'

type V = [number, number, number]
type Lamp = {p:V, c:V, part:number, size:number}
type Path = {v: V[], l:number[], w:number, c:V, part:number, size:number}
const COUNT=1800, TAU=Math.PI*2
const {sin,cos,PI} = Math
const gold:V=[3.1,1.22,.10], honey:V=[3,.61,.028], ivory:V=[2.8,2.15,1.15], white:V=[2.28,2.72,3.04]
const red:V=[2.9,.053,.016], ruby:V=[1.76,.014,.022], flame:V=[3.13,.144,.035], coral:V=[2.82,.056,.108]
const ice:V=[.055,1.54,2.9], pink:V=[2.4,.044,.54]
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function paths() {
  const list:Path[]=[]
  function line(c:V,v:V[],part=0,density=1,size=1) {
    let d=0
    const l=v.map(([x,y,z],i)=>{
      if(i) d+=Math.hypot(x-v[i-1][0],y-v[i-1][1],(z-v[i-1][2])*.46)
      return d
    })
    list.push({c,v,l,part,w:Math.max(1,d*density),size})
  }
  function curve(c:V,f:(t:number)=>V,part=0,density=1,size=1){
    line(c,Array.from({length:81},(_,i)=>f(i/80)),part,density,size)
  }
  function spline(c:V,v:V[],part=0,density=1,size=1) {
    const s = new THREE.CatmullRomCurve3(v.map(p=>new THREE.Vector3(...p)))
    curve(c,t=>s.getPoint(t).toArray(),part,density,size)
  }
  function loop(c:V,x:number,y:number,z:number,r:number,h=r,part=0,density=1,size=1) {
    curve(c,t=>[x+r*cos(t*TAU),y+h*sin(t*TAU),z],part,density,size)
  }
  function sample(n:number) {
    const lamps:Lamp[]=[]
    const sum=list.reduce((s,p)=>s+p.w,0)
    let w=0
    for (const {v,l,c,w:weight,part,size} of list) {
      w+=weight
      const steps=Math.round(n*w/sum)-lamps.length
      let j=1
      for (let k=0;k<steps;k++) {
        const x=l[l.length-1]*(k+.5)/steps
        while (j<l.length-1&&l[j]<x) j++
        const p=v[j-1].map((a,i)=>mix(a,v[j][i],(x-l[j-1])/Math.max(l[j]-l[j-1],1e-5))) as V
        lamps.push({p,c,part,size})
      }
    }
    return lamps
  }
  return {line,curve,spline,loop,sample}
}

function lionMask(){
  const {curve,loop,spline,line,sample}=paths()
  // Anatomical groups are articulated independently in the vertex shader.
  const eye=1, brow=2, jaw=3, pom=4, beard=5
  for(const s of [-1,1]) {
    const stroke=(c:V,v:V[],part=0,density=1,size=1)=>
      spline(c,v.map(([x,y,z])=>[s*x,y,z]),part,density,size)
    // Back of the domed headdress, silk streamers and upturned ears.
    stroke(red, [[0,120,-34],[34,116,-35],[75,102,-44],[109,77,-43],[126,35,-41],[117,-22,-22]],0,1.15,1.1)
    stroke(honey, [[16,111,-21],[58,101,-25],[95,77,-28],[114,38,-17]])
    stroke(flame,[[14,90,3],[37,98,-9],[63,90,-15],[70,80,-9],[57,76,0],[49,83,0]],0,.92)
    stroke(red,[[86,82,-32],[118,86,-26],[154,109,-18],[151,72,-24],[139,48,-26],[117,39,-18]],0,1.08)
    stroke(gold,[[105,71,-26],[132,80,-21],[143,88,-18],[134,61,-13],[118,53,-10]])
    // Layered vermilion mane with curling tips.
    for(let i=0;i<4;i++) {
      const y=53-i*34, x=121-Math.max(0,i-1)*9
      stroke(i%2?flame:red,[[x-9,y,-17],[x+14,y-5,-32],[x+32,y-34,-35],[x+14,y-29,-26],[x-2,y-43,-9],[x-16,y-34,0]],0,1,1.08)
      stroke(i%2?gold:honey,[[x-5,y-10,-11],[x+10,y-14,-16],[x+19,y-24,-14]],0,.9)
    }
    // Flame-shaped brow curls. The white band is a scalloped fur trim.
    stroke(red,[[10,37,35],[26,67,24],[59,83,12],[87,75,9],[110,52,6],[107,30,8]],brow,1.12,1.12)
    stroke(gold,[[14,32,44],[30,60,35],[58,75,27],[85,69,16],[103,51,13],[108,31,10]],brow,1.08)
    stroke(white,[[13,30,48],[27,54,42],[38,55,39],[46,63,38],[61,61,36],[71,65,30],[83,58,24],[91,59,24],[104,38,19]],brow,1.14,1.1)
    // Layered glass eyes with fire-wheel surrounds, black pupil & two glints.
    const x=57*s, y=10
    curve(red,t=>[x+s*(42+2*sin(14*t*TAU))*cos(t*TAU),y+(42+2*sin(14*t*TAU))*sin(t*TAU),25-11*cos(t*TAU)],eye,1.05,1.13)
    curve(gold,t=>[x+s*37*cos(t*TAU),y+37*sin(t*TAU),34-10*cos(t*TAU)],eye,1.08)
    curve(white,t=>[x+s*31.5*cos(t*TAU),y+31.5*sin(t*TAU),40-9*cos(t*TAU)],eye,1.28,1.27)
    curve(ivory,t=>[x+s*26.5*cos(t*TAU),y+26.5*sin(t*TAU),46-8*cos(t*TAU)],eye,1.12,1.05)
    curve(honey,t=>[x+s*(19*cos(t*TAU)-2),y+19*sin(t*TAU),51-6*cos(t*TAU)],eye,.98,1)
    loop(white,x-6-s*2,y+7,57,4.6,4.6,eye,1.08,1.24)
    line(ice,[[x+4,y-7,58],[x+9,y-3,58]],eye,1.6,1.12)
    // Side moustaches and bouncing pearl pompons.
    stroke(white,[[75,-34,25],[96,-27,15],[109,-7,1],[115,-5,-2],[118,-21,-3],[108,-36,11],[94,-44,20]],0,.94)
    stroke(gold,[[84,-39,27],[99,-39,19],[110,-54,7]],pom,.87)
    loop(white,s*109,-61,14,15,15,pom,1.07,1.13)
    curve(ivory,t=>[s*(109+8*cos(TAU*t)),-61+8*sin(TAU*t),23+4*sin(t*TAU)],pom,.94,1)
    // Face and snout. A pair of black nostrils on an upturned gilded nose.
    stroke(gold, [[0,48,38],[8,31,45],[11,18,55],[22,4,57],[26,-7,61]],0,.94)
    stroke(flame,[[0,-5,66],[18,-1,68],[31,-12,65],[26,-27,64],[9,-31,76],[0,-28,78]],0,1.14,1.14)
    stroke(gold, [[0,-10,76],[13,-7,77],[23,-14,76],[16,-23,78],[7,-21,82],[10,-16,84]],0,1.15,1.05)
    stroke(white,[[0,-32,75],[22,-39,70],[46,-35,63],[64,-32,56],[80,-38,46],[88,-49,36],[79,-57,41]],0,1.15,1.17)
    stroke(gold,[[0,-40,74],[20,-46,69],[49,-41,61],[71,-40,50],[81,-49,42],[73,-55,43]],0,1.14,1.1)
    stroke(red,[[0,-47,73],[24,-53,68],[65,-47,52],[73,-54,46],[68,-66,39]],0,1.1,1.1)
    // Ivory teeth, vivid tongue and independent lower lip.
    stroke(ivory,[[0,-51,70],[5,-60,70],[17,-61,68],[21,-54,66],[28,-62,64],[39,-60,61],[44,-51,57],[54,-68,53],[61,-50,51]],0,1.02,1.05)
    stroke(coral,[[0,-78,49],[16,-75,47],[34,-78,45],[46,-83,38]],jaw,1.06)
    stroke(gold,[[0,-90,55],[37,-86,49],[61,-79,38],[79,-60,25]],jaw,1.2,1.13)
    stroke(red,[[0,-98,51],[42,-94,43],[69,-82,28],[83,-59,23]],jaw,1.17,1.13)
    stroke(honey,[[0,-105,44],[39,-101,38],[68,-90,25],[80,-80,19]],jaw,1.05)
    for(let k=0;k<7;k++) {
      const a=4+k*11, b=-108+k*2.85
      stroke(k%3===1?gold:white,[[a,b,43-.3*a],[a+3,b-13,45-.3*a],[a*.84,b-26+k*1.4,36-.3*a],[a*.64,b-40+k*2.75,29-.3*a]],beard,.83,.93)
    }
  }
  // Spherical forehead mirror, concentric gold bezel and jade cabochon.
  loop(gold,0,79,27,23,24,0,1.1)
  loop(red,0,79,31,17.5,18.5,0,1.12)
  loop(ice,0,79,35,11.5,12.5,0,1.1)
  loop(white,0,79,40,5.2,5.6,0,1.1,1.2)
  // Curved central horn with gold inlaid bands.
  spline(gold,[[-19,105,2],[-16,127,0],[-2,144,-2],[14,158,-8],[12,137,8],[22,117,12],[18,104,12]],0,1.08,1.1)
  for(let k=0;k<4;k++) {
    const y=109+9*k
    spline(k%2?honey:red,[[-17+4*k,y,9],[4,y+2,14],[18-k*2,y+4,10]],0,.93)
  }
  return sample(COUNT)
}

function kapok(){
  const {curve,loop,sample}=paths()
  for(let i=0;i<5;i++){
    // Cup-shaped petals. Each blade has a double vermilion edge, a coral
    // ridge, and radial veins. The five crowns gently buckle as they turn.
    const a=PI/2+i*TAU/5
    const petal=(t:number,s:number):V=>{
      const w=Math.max(0,sin(PI*t))**.52
      const x=w*s*(32+40*t)
      const y=13+145*t+3*sin(PI*3*s)*t*t
      const z=5+38*Math.sin(1.28*PI*t)-42*t+17*w*s*s
      return [y*cos(a)-x*sin(a),y*sin(a)+x*cos(a),z]
    }
    for(const side of [-1,1]) {
      curve(red,t=>petal(t,side),i+1,1.32,1.15)
      curve(flame,t=>petal(t*.95,side*.88),i+1,1.15,1.06)
      curve(ruby,t=>petal(.01+t*.91,side*.74),i+1,1,1)
      curve(coral,t=>petal(.04+t*.78,side*.55),i+1,.9,.94)
      curve(red,t=>petal(.04+t*.72,side*.36),i+1,1,.98)
      curve(honey,t=>petal(.05+t*.46,side*.21),i+1,.9,.94)
    }
    curve(flame,t=>petal(.04+.9*t,.04*sin(PI*t)),i+1,1.1,1.04)
  }
  for(let i=0;i<28;i++){
    const a=i*TAU/28, r=32+6*sin(i*3)+5*cos(i*5), d=i%2?1:-1
    curve(gold,t=>[(7+t*(r-7))*cos(a+t*d*.16),(7+t*(r-7))*sin(a+t*d*.16),36+t*(21+6*d)],0,.82,1.03)
    loop(i%2?ivory:gold,r*cos(a+d*.16),r*sin(a+d*.16),57+6*d,2.2,2.2,0,1.02,1.2)
  }
  loop(honey,0,0,40,14,14,0,.92)
  loop(ivory,0,0,45,7,7,0,1.16)
  return sample(COUNT)
}

function inscription(){
  const {spline,line,loop,sample}=paths()
  for(const i of [-1,1]){
    const color=i<0?honey:ivory
    const pen=(v:number[][],smooth=false,slant=false)=>{
      const pts=v.map(([x,y])=>[x+(slant?0:i*2.8),y+(slant?i*2.8:0),3*i] as V)
      ;(smooth?spline:line)(color,pts,0,1,1)
    }
    pen([[-104,22],[-123,33],[-144,26],[-151,3],[-145,-23],[-124,-33],[-103,-25],[-103,-4],[-123,-4]],true)
    pen([[-84,32],[-43,32]],false,true)
    pen([[-43,32],[-84,-32]])
    pen([[-84,-32],[-42,-32]],false,true)
    loop(i<0?gold:white,-18,0,0,5+2*i)
    pen([[39,37],[43,29]])
    pen([[9,23],[69,23]],false,true)
    pen([[12,24],[12,0],[10,-19],[2,-36]],true)
    for(const x of [90,120,150]) {
      if(x===90) pen([[90,33],[90,-4],[88,-22],[80,-36]],true)
      else pen([[x,33],[x,x===120?-33:-36]])
    }
    pen([[79,13],[74,-6]])
    pen([[102,10],[108,-6]])
    pen([[132,10],[138,-6]])
  }
  for(const i of [-1,1]){
    spline(i<0?pink:gold,[[-156,i*55,-1],[-74,i*51,-5],[23,i*54,0],[154,i*50,3]],0,.76,.97)
  }
  return sample(890)
}

// K-d order couples nearby lamps across acts. It preserves local outlines at
// takeoff and arrival, while the intervening motion has room to curl in 3D.
function order(lamps:Lamp[],axis=0):Lamp[] {
  if(lamps.length<3)return lamps
  lamps.sort((a,b)=>a.p[axis]-b.p[axis])
  const half=Math.floor(lamps.length*.5)
  return [...order(lamps.slice(0,half),1-axis),...order(lamps.slice(half),1-axis)]
}

const vertex=/* glsl */`
attribute vec4 blossom;
attribute vec4 blossomLight;
attribute vec4 mask;
attribute vec4 maskLight;
attribute vec4 finale;
attribute vec4 finaleLight;
attribute vec3 seed;
uniform mat3 uBasis;
uniform float uTime, uShow, uScale, uHeight, uCabin, uPointScale;
uniform vec3 uCenter;
varying vec3 lightColor;
varying float alpha;
const float TAU=6.283185307;
mat2 rot(float a){
  float c=cos(a), s=sin(a);
  return mat2(c,s,-s,c);
}
vec3 stage(vec3 p){ return uCenter+uBasis*(p*uScale); }
vec3 spiral(float x, vec3 axis){
  float e=sin(x*3.141592654);
  float a=TAU*(seed.x+seed.y+x*.78);
  vec3 v=vec3(cos(a),sin(a),sin(a*1.6));
  return e*(v*(14.+43.*seed.z)+axis*e);
}
void main(){
  float show=uShow;
  float sec=uTime;
  float p=position.x;
  float arm=position.y;
  float theta=seed.x*TAU;
  float delay=(seed.z-.5)*.026;
  float a=smoothstep(.115+delay,.205+delay,show);
  float b=smoothstep(.39+delay,.50+delay,show);
  float c=smoothstep(.735+delay,.837+delay,show);
  float d=smoothstep(.937+delay,1.,show);
  vec3 pos;
  vec4 lamp;

  // The two luminous helices lift from quayside launch lines at Haixinsha.
  float rise=smoothstep(.00,.107,show);
  float f=clamp((rise-.26*(1.-p))*(.05+.95*p),0.,1.);
  float h=f*1.15;
  vec3 base=vec3(-60.+(p-.5)*470.,5.,-710.+arm*53.);
  vec3 horiz=uBasis[0];
  horiz.y=0.;
  horiz*=inversesqrt(max(1e-5,dot(horiz,horiz)));
  vec3 deep=vec3(-horiz.z,0.,horiz.x);
  float angle=TAU*(p*1.4+.068*sec);
  float radius=(88.+23.*sin(TAU*f)+22.*(seed.y-.5))*uScale;
  vec3 path=mix(base,vec3(uCenter.x,5.,uCenter.z),smoothstep(0.,.22,f));
  path.y+=h*uCenter.y+(seed.x-.5)*26.*rise;
  path+=radius*(horiz*cos(angle)+deep*sin(angle))*arm*smoothstep(0.,.1,f);
  path+=deep*(seed.z-.5)*68.*uScale;
  pos=path;
  lamp=vec4(mix(vec3(.052,1.5,3.2),vec3(3.,1.31,.12),step(0.,arm)),.9);
  if(seed.z>.9)lamp.rgb=vec3(2.5,2.2,1.9);

  // A five-petalled kapok unfurls in a gentle axial roll.
  if(a>0.){
    vec3 petal=blossom.xyz;
    float v=length(petal.xy)*.00645;
    float open=smoothstep(.148,.268,show);
    petal.xy*=mix(.52,1.,open)+.023*sin(sec*1.05+blossom.w*1.256)*v;
    petal.z+=v*(94.*(1.-open)+12.*sin(.9*sec+blossom.w*1.256));
    petal.yz=rot(-.09+.055*sin(.56*sec))*petal.yz;
    petal.xz=rot(.18+.18*sin(.48*sec))*petal.xz;
    petal.xy=rot(.095*sec)*petal.xy;
    pos=mix(pos,stage(petal),a)+uBasis*spiral(a,petal*.24)*uScale;
    lamp=mix(lamp,blossomLight,a);
  }

  // A lion-dance salute. Eyes, eyebrow, beard, jaw and the tassels attached
  // to its ears each follow an independent gesture.
  if(b>0.){
    vec3 lion=mask.xyz;
    float side=sign(lion.x);
    float pulse=sin(4.7*sec);
    float nod=sin(2.35*sec-.6);
    float blink=1.-smoothstep(.0,.13,abs(mod(sec+.05,3.69)-1.93));
    float open=.5+.5*sin(4.7*sec+1.3);
    if(mask.w==1.){
      lion.y=10.+(lion.y-10.)*(1.-.946*blink);
      lion.z+=.7*pulse;
    }else if(mask.w==2.){
      lion.y+=2.2*nod-6.*blink;
    }else if(mask.w==4.){
      lion.x+=4.*sin(3.6*sec+side)*side;
      lion.y+=3.8*sin(4.65*sec+.8*side);
      lion.z+=4.*sin(3.9*sec);
    }else if(mask.w>2.){
      float lower=1.-smoothstep(24.,82.,abs(lion.x));
      lion.y-=lower*(open*16.-5.);
      lion.z+=lower*open*6.;
      if(mask.w==5.){
        lion.x+=4.*smoothstep(104.,144.,-lion.y)*sin(4.7*sec+.035*lion.y);
      }
    }
    lion.z-=12.;
    lion.yz=rot(-.064-.091*nod)*lion.yz;
    lion.xz=rot(-.32-.085*sin(.97*sec))*lion.xz;
    lion.xy=rot(.067*sin(1.18*sec))*lion.xy;
    lion.y+=6.*nod;
    pos=mix(pos,stage(lion),b)+uBasis*spiral(b,lion*.34)*uScale;
    lamp=mix(lamp,maskLight,b);
    if(mask.w==1.)lamp.rgb*=1.-blink*.77;
  }
  if(c>0.){
    vec3 end;
    if(finale.w<.5){
      vec3 glyph=finale.xyz;
      glyph.xz=rot(.065*sin(.81*sec))*glyph.xz;
      glyph.y+=3.*sin(.025*glyph.x+.87*sec);
      end=stage(glyph);
    } else {
      float k=finale.x;
      float angle=(1.45*k+.086*sec)*TAU;
      float radius=79.+18.*sin(1.7*TAU*k)+finale.z*10.;
      vec3 ring=vec3(cos(angle)*radius*finale.y,122.+k*283.+7.*finale.z,sin(angle)*radius*finale.y);
      vec3 arc=vec3((k-.5)*365.,(90.+23.*sin(angle+sec*.16))*finale.y+finale.z*6.,38.*cos(angle));
      end=mix(ring,stage(arc),uCabin);
    }
    pos=mix(pos,end,c)+uBasis*spiral(c,vec3(21.,34.,54.))*uScale;
    lamp=mix(lamp,finaleLight,c);
  }
  if(d>0.){
    pos=mix(pos,base,d)+uBasis*spiral(d,vec3(0.,80.,0.))*uScale;
  }
  pos+=vec3(sin(sec*1.1+theta),cos(sec*1.5+seed.z*TAU),sin(sec*1.43+seed.y*TAU))*.42*uScale;
  vec4 mv=modelViewMatrix*vec4(pos,1.);
  gl_Position=projectionMatrix*mv;
  float pixels=uHeight*projectionMatrix[1][1]*.5*uScale/max(1.,-mv.z);
  float diam=clamp(5.8*uPointScale+pixels*2.25,6.7*uPointScale,16.*uPointScale);
  gl_PointSize=diam*lamp.w;
  lightColor=lamp.rgb*(.84+.09*sin(theta+sec*4.15));
  alpha=smoothstep(0.,.016,show)*(1.-smoothstep(.963,.997,show));
  alpha*=clamp(.2+.85*pixels/max(.1,uPointScale),.57,1.);
}
`
const fragment=/* glsl */`
varying vec3 lightColor;
varying float alpha;
void main(){
  vec2 uv=gl_PointCoord*2.-1.;
  float r2=dot(uv,uv);
  if(r2>1.) discard;
  float nucleus=exp(-r2*22.);
  float corona=(.103*exp(-r2*4.4)+.034*exp(-r2*1.53))*(1.-r2);
  gl_FragColor=vec4(lightColor*(nucleus+corona)*alpha,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function createSwarm(scene:THREE.Scene){
  const flower=order(kapok()), lion=order(lionMask()), words=order(inscription())
  const g=new THREE.BufferGeometry()
  const attr=(name:string,data:number[],size:number)=>g.setAttribute(name,new THREE.Float32BufferAttribute(data,size))
  const flightPlan=(name:string,lamps:Lamp[])=>{
    attr(name,lamps.flatMap(l=>[...l.p,l.part]),4)
    attr(name+'Light',lamps.flatMap(l=>[...l.c,l.size]),4)
  }
  let state=23616
  const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
  const seeds:number[]=[], start:number[]=[], ending:Lamp[]=[]
  const ribbons=COUNT-words.length
  let i=0,j=0
  for(let k=0;k<COUNT;k++){
    seeds.push(random(),random(),random())
    start.push(((k*677)%COUNT)/COUNT,k%2?1:-1,0)
    if(Math.floor((k+1)*words.length/COUNT)>i) ending.push(words[i++])
    else{
      const side=j%2?1:-1
      const c=side>0?(j%4===1?gold:honey):(j%4===0?pink:coral)
      ending.push({p:[j/ribbons,side,(j%4<2?-1:1)+random()*.32],c,part:1,size:1})
      j++
    }
  }
  attr('position',start,3)
  attr('seed',seeds,3)
  flightPlan('blossom',flower)
  flightPlan('mask',lion)
  flightPlan('finale',ending)
  const basis=new THREE.Matrix3()
  const uniforms={uTime:{value:0},uShow:{value:0},uScale:{value:1},uHeight:{value:810},uPointScale:{value:1},uCabin:{value:0},uCenter:{value:new THREE.Vector3()},uBasis:{value:basis}}
  const material=new THREE.ShaderMaterial({
    uniforms, vertexShader:vertex,fragmentShader:fragment,
    depthWrite:false, transparent:true,blending:THREE.AdditiveBlending
  })
  const points=new THREE.Points(g,material)
  points.name='Haixinsha • 1,800 aerial lanterns'
  points.frustumCulled=false
  points.renderOrder=7
  scene.add(points)
  const frame=new THREE.Matrix4(), up=new THREE.Vector3()
  const update=(time:number,heroState:number,center:THREE.Vector3,camera:THREE.PerspectiveCamera,scale:number)=>{
    uniforms.uTime.value=time
    uniforms.uShow.value=heroState
    uniforms.uScale.value=scale
    uniforms.uHeight.value=window.innerHeight*Math.min(1.5,window.devicePixelRatio)
    uniforms.uPointScale.value=THREE.MathUtils.clamp(Math.min(window.innerWidth/1180,window.innerHeight/810)*Math.min(1.5,window.devicePixelRatio),.50,3)
    uniforms.uCabin.value=Math.hypot(camera.position.x,camera.position.z)<100&&Math.abs(camera.position.y-455)<36?1:0
    uniforms.uCenter.value.copy(center)
    up.set(0,1,0).applyQuaternion(camera.quaternion)
    basis.setFromMatrix4(frame.lookAt(camera.position,center,up))
  }
  return {update}
}
