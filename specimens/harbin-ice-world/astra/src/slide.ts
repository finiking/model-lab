import * as T from 'three'

const V = T.Vector3
type P = T.Vector3
const clamp = T.MathUtils.clamp
const TAU = Math.PI * 2
const yAxis = new V(0, 1, 0)
const finite = (x: number) => Number.isFinite(x) ? x : 0

// The long arc to the east has a sightline through the last gate to both landmarks.
function trajectory() {
  const points = [
    [-137, -40.3782], [-163,-73], [-130,-110], [-102,-103], [-74,-95], [-42,-78],
    [25,-85], [73,-79], [96,-57], [62,-18], [54,20], [26,38], [22,52], [40,61]
  ].map(([x,z]) => new V(x,0,z))
  const path = new T.CatmullRomCurve3(points, false, 'centripetal')
  path.arcLengthDivisions = 250 * (points.length - 1)
  const distances = path.getLengths(), length = Math.max(1, path.getLength())
  points.forEach((p,i) => p.y = .55 + 23.45 * Math.pow(Math.max(0, 1 - distances[250*i]/length), 1.28))
  path.updateArcLengths()
  return path
}

function atStation(path: T.CatmullRomCurve3, station: number) {
  const u = clamp(finite(station)/500,0,1)
  const p = path.getPointAt(u), t = path.getTangentAt(u).normalize()
  if (!(t.lengthSq() > .98)) t.set(0,0,-1)
  const r = new V().crossVectors(t,yAxis)
  if (!(r.lengthSq() > .01)) r.set(1,0,0)
  r.normalize()
  // Signed curvature in the horizontal normal plane. Average over several
  // metres on either side of the vehicle for a stable roll at inflections.
  const bend = path.getTangentAt(clamp(u+.012,0,1)).sub(path.getTangentAt(clamp(u-.012,0,1))).dot(r)
  const bank = .225 * Math.tanh(2.7*finite(bend)) * clamp(1.3*(p.y-.64),0,1)
  r.applyAxisAngle(t,bank)
  const n = new V().crossVectors(r,t).normalize()
  const loc = (x:number, h:number, z=0) => p.clone().addScaledVector(r,x).addScaledVector(n,h).addScaledVector(t,z)
  return { p,t,r,n,loc }
}

enum Finish { Deck, Block, Rime, Prism, BlueLed, Candle, Ruby, Violet, Shadow, Clear, Brass, Enamel, Grip, Alloy, Lens }

// Batched strips with true arc-length coordinates, including tracks, flanges,
// parapets, portal mouldings, lanterns, columns and the sleigh fittings.
class Batch {
  pos:number[] = []
  attrs:number[] = []
  indices:number[] = []
  quad(a:P,b:P,c:P,d:P,f:Finish,u0=0,u1=a.distanceTo(b),v0=0,v1=a.distanceTo(d)) {
    const i=this.pos.length/3
    this.pos.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z,d.x,d.y,d.z)
    this.attrs.push(u0,v0,f,u1,v0,f,u1,v1,f,u0,v1,f)
    this.indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  solid(a:P,b:P,ra:number,rb:number,f:Finish,count=6,phase=0) {
    const axis=b.clone().sub(a)
    if(!(axis.lengthSq()>1e-8)) return
    const height=axis.length()
    axis.normalize()
    const x=axis.clone().cross(Math.abs(axis.y)>.96 ? new V(0,0,1) : yAxis).normalize()
    const z=axis.clone().cross(x).normalize()
    const ring=(i:number) => {
      const theta=phase+TAU*i/count
      const v=x.clone().multiplyScalar(Math.cos(theta)).addScaledVector(z,Math.sin(theta))
      return [a.clone().addScaledVector(v,ra),b.clone().addScaledVector(v,rb)]
    }
    let [lo,hi]=ring(0)
    const w=TAU*Math.max(ra,rb)/count
    for(let i=1;i<=count;i++){
      const [next,top]=ring(i)
      this.quad(lo,next,top,hi,f,(i-1)*w,i*w,0,height)
      hi=top;lo=next
    }
  }
  link(points:P[],radius:number,f:Finish,sides=6) {
    const ring=(i:number)=>{
      const t=points[Math.min(points.length-1,i+1)].clone().sub(points[Math.max(0,i-1)]).normalize()
      const axis=t.clone().cross(Math.abs(t.z)>.98?yAxis:new V(0,0,1)).normalize()
      const bitangent=t.clone().cross(axis)
      return Array.from({length:sides},(_,k)=>points[i].clone()
        .addScaledVector(axis,radius*Math.cos(TAU*k/sides))
        .addScaledVector(bitangent,radius*Math.sin(TAU*k/sides)))
    }
    let prev=ring(0)
    for(let i=1;i<points.length;i++){
      const next=ring(i)
      for(let j=0;j<sides;j++){
        const m=(j+1)%sides
        this.quad(prev[j],prev[m],next[m],next[j],f)
      }
      prev=next
    }
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('finish',new T.Float32BufferAttribute(this.attrs,3))
    g.setIndex(this.indices)
    return g
  }
}

function frostMap() {
  const c=document.createElement('canvas')
  c.width=c.height=512
  const ctx=c.getContext('2d')!
  let seed=7845
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const data=ctx.createImageData(512,512)
  for(let i=0;i<data.data.length;i+=4){
    data.data[i]=Math.floor(rand()*254)
    data.data[i+2]=Math.floor(40*rand())
    data.data[i+3]=255
  }
  ctx.putImageData(data,0,0)
  ctx.globalCompositeOperation='lighter'
  for(let i=0;i<1900;i++){
    const x=rand()*512,y=rand()*512
    ctx.strokeStyle='rgba(0,0,255,'+(.08+rand()*.5)+')'
    ctx.lineWidth=.2+rand()*.9
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rand()*5-2.5,y+4+rand()*135);ctx.stroke()
  }
  function fissure(x:number,y:number,a:number,k:number){
    ctx.strokeStyle='rgba(0,255,0,'+(.38+rand()*.5)+')'
    ctx.lineWidth=.3+rand()*.65
    for(let i=0;i<k;i++){
      const len=2+rand()*11
      a+=rand()*.95-.475
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+=Math.cos(a)*len,y+=Math.sin(a)*len);ctx.stroke()
      if (i%5===0 && k>6) fissure(x,y,a+.95,5)
    }
  }
  for(let i=0;i<27;i++) fissure(rand()*512,rand()*512,rand()*TAU,12+rand()*20)
  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  return map
}

function slideMaterial(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms: {
      uFrost:{value:frostMap()},uMood:{value:0},uTime:{value:0},uShow:{value:0},
      uHaze:{value:new T.Color(0x335792)},uDensity:{value:.0025}
    },
    vertexShader:`
    attribute vec3 finish;
    varying vec3 uvf,world;
    void main(){
      uvf=finish;
      vec4 pos=modelMatrix*vec4(position,1.);
      world=pos.xyz;
      gl_Position=projectionMatrix*viewMatrix*pos;
    }`,
    fragmentShader:`
    varying vec3 uvf,world;
    uniform sampler2D uFrost;
    uniform float uMood,uTime,uShow,uDensity;
    uniform vec3 uHaze;
    vec3 safeUnit(vec3 x){return x*inversesqrt(max(dot(x,x),1e-10));}
    void main(){
      float kind=floor(uvf.z+.5);
      vec2 uv=uvf.xy;
      vec3 view=cameraPosition-world;
      vec3 N=safeUnit(cross(dFdx(world),dFdy(world)));
      vec3 V=safeUnit(view);
      float rim=pow(max(1.-abs(dot(N,V)),1e-5),2.2);
      float glint=pow(max(abs(dot(N,safeUnit(V+vec3(.37,.83,.41)))),1e-5),29.);
      float dawn=step(1.5,uMood);
      float red=step(.5,uMood)-dawn;
      vec3 cold=mix(mix(vec3(.01,.17,.81),vec3(.85,.035,.072),red),vec3(.27,.61,.8),dawn);
      vec3 teal=mix(mix(vec3(.026,.67,1.55),vec3(1.,.37,.048),red),vec3(.59,.94,1.02),dawn);
      vec3 violet=mix(mix(vec3(.43,.109,1.08),vec3(1.2,.085,.012),red),vec3(.41,.59,.8),dawn);
      vec3 amber=vec3(2.25,.72,.078);
      vec3 white=mix(vec3(.5,.78,1.09),vec3(1.,.94,.93),dawn);
      vec3 tex=texture2D(uFrost,uv*vec2(.22,.16)).rgb;
      vec3 fine=texture2D(uFrost,uv*.73).rgb;
      vec2 grid=vec2(uv.x*1.05+.5*mod(floor(uv.y*2.35),2.),uv.y*2.35);
      vec2 edge=abs(fract(grid+.5)-.5);
      vec2 dist=edge/max(vec2(.009),fwidth(grid));
      float seam=1.-smoothstep(.25,1.2,min(dist.x,dist.y));
      float var=fract(1.17*sin(dot(mod(floor(grid),71.),vec2(1.3,4.5))));
      vec3 col;
      float opacity=1.;
      if(kind<.5){
        float side=abs(fract(uv.x/3.+.5)-.5)*2.;
        float ice=tex.r*.08+tex.g*.47+tex.b*.29+fine.b*.11;
        float streaks=pow(max(.5+.5*sin(uv.x*51.+tex.b*.38),1e-5),8.);
        float reflection=pow(max(.5+.5*sin(uv.x*6.63+2.*sin(uv.y*.3)+tex.b*.64),1e-5),3.);
        float track=smoothstep(.5,.52,side)*(1.-smoothstep(.525,.56,side));
        float guide=pow(max(side,1e-5),5.);
        float bands=pow(max(.5+.5*cos(.97*uv.y),1e-5),9.);
        float sweep=pow(max(.5+.5*cos(.37*uv.y-uTime*4.),1e-5),8.);
        col=mix(vec3(.006,.018,.082),vec3(.19,.47,.7),dawn)+cold*(ice*.34+.08)+teal*(.008+guide*.45+bands*.023);
        col+=white*(rim*.025+glint*.29+ice*.098+track*.08+tex.g*.27+sweep*.032);
        col+=teal*(.03+bands*.15)*streaks+violet*(.31*reflection+.02);
        col+=amber*guide*pow(max(.5+.5*cos(uv.y*1.45),1e-5),9.)*.62;
      } else if (kind==2.){
        col=white*(.19+.23*abs(N.y)+tex.r*.07+fine.r*.14+dawn*.49)+teal*.054;
      } else if(kind==1.||kind==3.||kind==8.||kind==9.){
        float inside=1.-smoothstep(0.,.5,min(edge.x,edge.y));
        float facet=.09+.28*abs(N.y)+.13*abs(N.x)+.16*var+dawn*.43;
        vec3 base=mix(cold,teal,kind==3.?.39:.1);
        col=base*facet+teal*(rim*.15+inside*.057+tex.g*.24);
        col+=white*(glint*.73+.025*tex.r+.22*tex.g+fine.g*.085+seam*.19+rim*.066);
        if(kind==8.)col*=.37;
        if(kind==9.)opacity=.7+.21*rim+.085*seam;
      } else if(kind<7.5){
        float pulse=.95+.14*sin(uv.y*.72-uTime*3.1)+.1*sin(uShow*25.);
        col=kind==4.?teal*1.46:kind==5.?amber*1.24:kind==6.?vec3(2.9,.055,.13):violet*2.1;
        col=col*pulse*(1.-.39*dawn)+white*.028;
      } else {
        vec3 metal=kind==10.?vec3(.82,.31,.033):kind==11.?vec3(.42,.007,.009):kind==12.?vec3(.011,.012,.017):vec3(.23,.41,.62);
        float shine=pow(max(.5+.5*sin(N.y*15.+N.x*2.),1e-5),8.);
        if (kind==12.) shine*=.055;
        col=metal*(.44+abs(N.y)*.68+.14*fine.r+dawn*.3)+teal*rim*.09;
        col+=white*(glint*(kind==12.?.02:1.2)+shine*.33+fine.g*.038);
        if(kind==14.)col=teal*1.71+white*.19;
      }
      float fog=1.-exp(-uDensity*uDensity*dot(view,view));
      gl_FragColor=vec4(mix(col,uHaze,fog),opacity);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  })
}

function createRaceway(path:T.CatmullRomCurve3,ice:Batch,clear:Batch) {
  const F=Finish
  const frames=Array.from({length:701},(_,k)=>atStation(path,500*k/700))
  function strip(x:number,h:number,x2:number,h2:number,finish:Finish,receiver=ice){
    let a=frames[0].loc(x,h),b=frames[0].loc(x2,h2)
    for(let i=1;i<frames.length;i++){
      const d=frames[i].loc(x,h),c=frames[i].loc(x2,h2)
      receiver.quad(a,b,c,d,finish,x+h,x2+h2,500*(i-1)/700,500*i/700)
      a=d;b=c
    }
  }
  strip(-4.5,0,4.5,0,F.Deck)
  strip(-4.84,-.51,4.84,-.51,F.Shadow)
  for(const s of [-1,1]){
    const side=(x:number,h:number,x2:number,h2:number,f:Finish)=>strip(s*x,h,s*x2,h2,f,f===F.Clear?clear:ice)
    side(4.15,0,4.46,.26,F.Prism)
    side(4.46,.26,4.46,1.36,F.Clear)
    side(4.46,.32,4.42,.4,F.BlueLed)
    side(4.46,.94,4.42,1,F.Candle)
    side(4.46,1.3,4.52,1.46,F.BlueLed)
    side(4.52,1.46,4.88,1.58,F.Rime)
    side(4.88,1.58,4.96,1.38,F.Rime)
    side(4.96,1.38,4.96,.12,F.Clear)
    side(4.96,.12,4.84,-.51,F.Block)
    side(4.976,.34,4.976,.48,F.Violet)
    side(4.976,1.15,4.976,1.28,F.BlueLed)
    side(1.27,.01,1.4,.34,F.Prism)
    side(1.4,.34,1.42,.415,F.BlueLed)
    side(1.42,.415,1.58,.415,F.Rime)
    side(1.58,.415,1.6,.34,F.Candle)
    side(1.6,.34,1.73,.01,F.Prism)
  }
  for(let i=0;i<500;i+=2.5){
    const frame=atStation(path,i)
    for(const s of [-1,1]){
      const q=(x:number,h:number,z:number)=>frame.loc(s*x,h,z)
      ice.quad(q(1.318,.15,.29),q(1.378,.3,.09),q(1.378,.3,-.24),q(1.318,.15,-.04),i%10===0?F.Candle:F.BlueLed)
      ice.quad(q(4.442,.51,-.47),q(4.442,.68,-.18),q(4.442,.68,.08),q(4.442,.51,-.21),F.BlueLed)
      ice.quad(q(4.442,.85,-.47),q(4.442,.68,-.18),q(4.442,.68,.08),q(4.442,.85,-.21),F.BlueLed)
      if(i%5===0){
        ice.solid(q(4.71,.11,0),q(4.71,1.42,0),.31,.31,F.Prism,5)
        ice.solid(q(4.71,1.54,0),q(4.71,1.8,0),.145,.04,F.Candle,5)
      }
    }
  }
  // A low runout and snowbanks tie the finish gate into the frozen river.
  const end=atStation(path,500)
  const finish=(x:number,h:number,d:number)=>end.loc(x,h,d)
  ice.quad(finish(-4.5,0,0),finish(4.5,0,0),finish(4.5,-.55,7),finish(-4.5,-.55,7),F.Deck,-4.5,4.5,500,507)
  for(const s of [-1,1]){
    const point=(x:number,h:number,d:number)=>finish(x*s,h,d)
    ice.quad(point(4.15,0,0),point(4.53,1.46,0),point(4.67,-.54,7),point(4.15,-.55,7),F.Rime)
    ice.quad(point(4.53,1.46,0),point(4.93,1.43,0),point(5.4,-.54,7),point(4.67,-.54,7),F.Rime)
    ice.quad(point(4.93,1.43,0),point(4.89,-.6,0),point(5.4,-.57,7),point(5.4,-.54,7),F.Block)
    ice.solid(point(4.51,1.39,0),point(4.64,-.54,7),.064,.064,F.BlueLed)
    ice.quad(point(1.27,.01,0),point(1.42,.415,0),point(1.43,-.25,2.7),point(1.27,-.25,2.7),F.Prism)
    ice.quad(point(1.42,.415,0),point(1.58,.415,0),point(1.57,-.25,2.7),point(1.43,-.25,2.7),F.Rime)
    ice.quad(point(1.58,.415,0),point(1.73,.01,0),point(1.73,-.25,2.7),point(1.57,-.25,2.7),F.Prism)
    for (let i=1;i<=3;i++){
      const p=point(4.98,.99-i*.33,i*1.94)
      ice.solid(p.clone().setY(-.12),p,.24,.21,F.Block)
      ice.solid(p,p.clone().addScaledVector(yAxis,.34),.22,.04,F.Candle)
    }
  }
  for(let station=8;station<467;station+=9.5){
    const {loc}=atStation(path,station)
    ice.solid(loc(-4.88,-.58),loc(4.88,-.58),.31,.31,F.Block,4,Math.PI*.25)
    for(const sign of [-1,1]){
      const top=loc(sign*3.33,-.58)
      const foot=top.clone().setY(-.22)
      if(top.y<.3)continue
      ice.solid(foot,top,.72,.56,F.Block,6)
      ice.solid(foot,foot.clone().setY(.69),1.19,.98,F.Prism,6)
      ice.solid(foot.clone().setY(.65),foot.clone().setY(.76),1.01,.99,F.BlueLed,6)
      const elbow=top.clone().setY(Math.max(.14,top.y-2.9))
      ice.solid(loc(0,-.61),elbow,.28,.26,F.Block,5)
      if(top.y>4)ice.solid(loc(sign*4.63,-.61),elbow,.38,.29,F.Prism,5)
    }
  }
}

function portals(path:T.CatmullRomCurve3,ice:Batch){
  const F=Finish
  const stations=[9,17,25,57,63,69,75,104,110.3,116.6,122.9,129.2,135.5,169,176,183,190,
    227,233,239,245,251,284,292,300,308,344,352,360,368,376,408,415,422,429,436,452,459,466,473,480,487,493,499.4]
  stations.forEach((station,j)=>{
    const frame=atStation(path,station)
    const face=j===stations.length-1||stations[j+1]-station>9||j===0||station-stations[j-1]>9
    const secondary=j%3===0?F.Candle:j%3===1?F.Violet:F.BlueLed
    // Bell-shaped vault with ice voussoirs, two courses of inset radiance and a snow cap.
    function archPoint(corner:number,radius:number,z:number){
      const a=Math.PI*clamp(corner/18,0,1)
      const h=corner<0||corner>18?.14:1.43+Math.sin(a)*(radius-.83)+.76*Math.pow(Math.max(0,1-Math.abs(Math.cos(a))),4)
      return frame.loc(Math.cos(a)*radius,h,z)
    }
    function band(a:number,zA:number,b:number,zB:number,f:Finish){
      for(let i=-1;i<19;i++){
        const p=archPoint(i,a,zA),q=archPoint(i+1,a,zA),r=archPoint(i+1,b,zB),s=archPoint(i,b,zB)
        ice.quad(p,q,r,s,f)
      }
    }
    band(4.38,-.32,4.38,.32,F.Prism)
    band(4.375,-.07,4.375,.07,secondary)
    band(4.38,-.32,4.52,-.46,F.BlueLed)
    band(4.52,-.46,4.94,-.46,F.Block)
    band(4.94,-.46,5.05,-.28,secondary)
    band(5.05,-.28,5.05,.27,F.Rime)
    band(5.05,.27,4.93,.42,F.BlueLed)
    band(4.93,.42,4.38,.32,F.Prism)
    for(let step=1;step<18;step+=2){
      const p=archPoint(step,4.725,-.49)
      ice.solid(p.clone().addScaledVector(frame.n,-.132),p,.015,.102,F.Candle,4)
      ice.solid(p,p.clone().addScaledVector(frame.n,.132),.102,.015,F.Candle,4)
    }
    if(face){
      for(const sign of [-1,1]){
        const loc=(h:number)=>frame.loc(sign*4.91,h)
        ice.solid(loc(-.21),loc(2.7),.57,.42,F.Block)
        ice.solid(loc(2.7),loc(2.88),.47,.53,F.Candle)
        ice.solid(loc(2.88),loc(4.42),.52,.02,F.Prism)
        ice.solid(loc(4.32),loc(4.65),.09,.005,F.Candle)
      }
      const p=(x:number,y:number)=>frame.loc(x,6.21+y,-.44)
      for(let m=0;m<6;m++){
        const a=m*TAU/6
        const pt=(r:number,offset=0)=>p(r*Math.sin(a)+offset*Math.cos(a),r*Math.cos(a)-offset*Math.sin(a))
        ice.solid(pt(0),pt(.63),.066,.024,F.Candle,4)
        for(const s of [-1,1])ice.solid(pt(.29),pt(.49,.19*s),.031,.019,F.Candle,4)
      }
    }
  })
}

function launchTower(path:T.CatmullRomCurve3,ice:Batch) {
  const f=atStation(path,0)
  const pos=(x:number,y:number,z:number)=>f.loc(x,0,z).setY(y)
  const F=Finish
  function pillar(x:number,z:number,start:number,end:number,r1:number,r2:number,mat:Finish,n=8){
    ice.solid(pos(x,start,z),pos(x,end,z),r1,r2,mat,n,Math.PI/n)
  }
  pillar(0,-4,0,1.2,10.6,10,F.Prism)
  pillar(0,-4,1.2,23.13,9.62,8.43,F.Block)
  for (let k=0;k<5;k++){
    const y=2.12+k*5
    pillar(0,-4,y,y+.26,9.95-.25*k,9.99-.25*k,k%2?F.Candle:F.BlueLed)
    pillar(0,-4,y+.26,y+.86,9.99-.25*k,9.62-.25*k,F.Prism)
  }
  pillar(0,-4,23.1,23.25,8.83,.01,F.Rime)
  for(const side of [-1,1]){
    for(const z of [-9,.4]){
      const x=6.3*side
      const h=z<0?32:28
      pillar(x,z,.1,h,2.2,1.86,F.Prism)
      for(const level of [1,9,15,22,h-1]){
        pillar(x,z,level,level+.22,2.31,2.34,F.Candle)
        pillar(x,z,level+.22,level+.6,2.34,2.15,F.Rime)
      }
      pillar(x,z,h,h+2,2.1,1.25,F.Block)
      pillar(x,z,h+2,h+2.28,1.49,1.46,F.BlueLed)
      pillar(x,z,h+2.28,h+7,1.48,.01,F.Prism)
      pillar(x,z,h+6.6,h+7.9,.19,.01,F.Candle)
      for(let k=0;k<8;k++){
        const theta=k*TAU/8
        pillar(x+Math.sin(theta)*1.94,z+Math.cos(theta)*1.94,4,h-1,.125,.085,F.BlueLed,4)
      }
    }
  }
  pillar(0,-11,0,32,4.1,3.2,F.Block)
  pillar(0,-11,31,31.6,3.74,3.79,F.Candle)
  pillar(0,-11,31.6,33.5,3.79,2.3,F.Prism)
  pillar(0,-11,33.5,34,2.42,2.45,F.BlueLed)
  pillar(0,-11,34,42,2.45,.05,F.Prism)
  pillar(0,-11,41,44,.24,.01,F.Candle)
}

function sleighGeometry(){
  const body=new Batch(), F=Finish
  // Vermilion lacquer hood with raised brass piping and a drift of powder.
  const nose=(x:number,inset=0,dy=0)=>new V(x,-.685+dy-.048*x*x,-1.19+.78*x*x+inset)
  const curve=(inset:number,dy:number)=>Array.from({length:43},(_,i)=>nose((i-21)/24,inset,dy))
  for(let i=-21;i<21;i++){
    const x=i/24,x2=(i+1)/24
    body.quad(nose(x),nose(x2),nose(x2,.29,-.21),nose(x,.29,-.21),F.Enamel)
    body.quad(nose(x),nose(x2),nose(x2,-.04,-.18),nose(x,-.04,-.18),F.Brass)
  }
  body.link(curve(.028,-.019),.024,F.Brass,10)
  body.link(curve(.102,-.072),.009,F.Brass)
  body.link(curve(.013,.001),.025,F.Rime,8)

  const crest=new V(0,-.669,-1.14)
  const pin=(z:number)=>crest.clone().add(new V(0,0,z))
  body.solid(pin(-.035),pin(.03),.113,.105,F.Brass,12)
  body.solid(pin(.03),pin(.032),.102,.084,F.Alloy,12)
  body.solid(pin(.032),pin(.039),.084,.0001,F.Grip,12)
  for(let k=0;k<6;k++){
    const a=k*TAU/6
    const pt=(s:number,r=0)=>pin(.042).add(new V(s*Math.sin(a)+r*Math.cos(a),s*Math.cos(a)-r*Math.sin(a),0))
    body.solid(pt(0),pt(.072),.006,.003,F.Lens,5)
    for(const sign of [-1,1]) body.solid(pt(.032),pt(.053,.021*sign),.004,.002,F.Lens,4)
  }

  const handle=(x:number)=>new V(x,-.503-.095*x*x,-1.03+.265*x*x)
  const rail=Array.from({length:39},(_,i)=>handle((i-19)*.038))
  body.link(rail,.031,F.Alloy,12)
  body.link(rail.map(p=>p.clone().add(new V(0,.025,-.005))),.01,F.Rime)
  for (const s of [-1,1]){
    const pt=(x:number,y:number,z:number)=>new V(s*x,y,z)
    const arc=[handle(.722*s),pt(.766,-.569,-.848),pt(.807,-.618,-.798),pt(.807,-.719,-.731),pt(.79,-.849,-.58)]
    body.link(arc,.04,F.Brass,10)
    body.link(arc.map(p=>p.clone().add(new V(0,.018,0))),.025,F.Rime,8)
    const grip=(x:number)=>handle(s*x)
    body.solid(grip(.235),grip(.653),.054,.054,F.Grip,14)
    body.solid(grip(.235).add(new V(0,.047,0)),grip(.653).add(new V(0,.047,0)),.012,.014,F.Rime,7)
    for(let n=0;n<20;n++){
      const low=grip(.235),high=grip(.653)
      body.solid(low.clone().lerp(high,n/20),low.clone().lerp(high,(n+.17)/20),.055,.055,F.Alloy,14)
    }
    for (const x of [.212,.655]){
      body.solid(grip(x),grip(x+.021),.057,.057,F.Brass,16)
      body.solid(grip(x),grip(x-.015),.057,.031,F.Brass,16)
      body.solid(grip(x+.021),grip(x+.036),.057,.031,F.Brass,16)
    }
    body.solid(grip(.176),nose(.195*s,.023,-.037),.021,.033,F.Brass,10)
    body.solid(nose(.195*s,.019,-.025),nose(.195*s,.014,-.005),.045,.039,F.Alloy,10)
    for(let i=0;i<10;i++){
      const x=s*(.14+i*.061)
      const p=nose(x,.063,-.043)
      body.solid(p,p.clone().add(new V(0,.007,.008)),.011,.007,F.Brass,7)
    }
  }
  return body.geometry()
}

export function makeSlide(scene:T.Scene,camera:T.PerspectiveCamera) {
  const curve=trajectory(), ice=new Batch(), clear=new Batch()
  createRaceway(curve,ice,clear)
  portals(curve,ice)
  launchTower(curve,ice)
  const material=slideMaterial()
  const glass=new T.ShaderMaterial({
    vertexShader:material.vertexShader, fragmentShader:material.fragmentShader,
    uniforms:material.uniforms, side:T.DoubleSide, transparent:true, depthWrite:false
  })
  glass.forceSinglePass=true
  const solidTrack=new T.Mesh(ice.geometry(),material)
  const parapets=new T.Mesh(clear.geometry(),glass)
  const sled=new T.Mesh(sleighGeometry(),material)
  solidTrack.name='500 m • Three-lane royal ice chute and vaults'
  parapets.name='Translucent cut-ice parapets'
  sled.name='Snowflake sleigh'
  camera.layers.enable(2)
  sled.layers.set(2)
  sled.visible=false
  scene.add(solidTrack,parapets,sled)
  const orientation=new T.Matrix4()
  function update(time:number,mood:number,hero:number,riding:boolean,yaw:number,pitch:number){
    const u=material.uniforms
    time=finite(time)
    u.uTime.value=time
    u.uMood.value=mood
    u.uShow.value=hero
    if(scene.fog instanceof T.FogExp2){
      u.uHaze.value.copy(scene.fog.color)
      u.uDensity.value=scene.fog.density
    }
    sled.visible=riding
    if (!riding)return
    const progress=T.MathUtils.euclideanModulo(time,24)/24
    const frame=atStation(curve,500*progress)
    const ahead=atStation(curve,500*progress+4.3)
    const forward=frame.t.clone().lerp(ahead.t,.47).normalize()
    const right=forward.clone().cross(frame.n).normalize()
    const up=right.clone().cross(forward).normalize()
    if(!(forward.lengthSq()>.9&&right.lengthSq()>.9&&up.lengthSq()>.9))return
    orientation.makeBasis(right,up,forward.negate())
    camera.position.copy(frame.loc(0,1.17+.006*Math.sin(time*19.3)))
    camera.quaternion.setFromRotationMatrix(orientation)
    camera.rotateX(.093)
    sled.position.copy(camera.position).addScaledVector(up,.039)
    sled.quaternion.copy(camera.quaternion)
    sled.rotateZ(.006*Math.sin(11*time))
    camera.rotateY(clamp(finite(yaw),-.52,.52))
    camera.rotateX(clamp(finite(pitch),-.16,.31))
    camera.fov=clamp(2*Math.atan(1.29/Math.max(.48,camera.aspect))*180/Math.PI,71.5,94)
    camera.updateProjectionMatrix()
  }
  return {curve,update}
}
