import * as T from 'three'
import {fog, Forms, Lights, P, random, shared,tau} from './geometry'
const {sin,cos,PI,abs,max,min}=Math
// Facades carry physical window coordinates so a tapered building keeps a constant floor height.
const buildings=new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:shared,
  vertexShader:`attribute vec4 panel;attribute vec3 rgb;
   #ifdef USE_INSTANCING
    attribute vec3 glazing;
   #endif
   varying vec4 cell;varying vec3 tint,pos;
   void main(){
    tint=rgb;cell=panel;
    #ifdef USE_INSTANCING
      pos=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      tint*=instanceColor;
      float width=abs(normal.x)>.5?instanceMatrix[2].z:instanceMatrix[0].x;
      cell=vec4(uv.x*width*glazing.x,pos.y*glazing.y,glazing.z,0.);
    #else
      pos=(modelMatrix*vec4(position,1.)).xyz;
    #endif
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
   }`,
  fragmentShader:fog+`
  varying vec4 cell;varying vec3 tint,pos;
  vec3 bands(float j){
    return .52+.48*cos(vec3(0.,4.,2.2)+j);
  }
  void main(){
    vec2 uv=cell.xy;
    float s=cell.z,m=cell.w;
    float level=floor(uv.y),row=hash(vec2(s,level));
    float pat=hash(vec2(floor(uv.x*.31),level)+s);
    float n=hash(floor(uv)+s);
    vec2 d=abs(fract(uv)-.5),aa=min(vec2(.23),.37*fwidth(uv));
    vec2 mask=1.-smoothstep(vec2(.385,.293)-aa,vec2(.405,.345)+aa,d);
    float lit=step(.48+.27*fract(s*7.),n*.31+row*.19+pat*.5);
    float light=mask.x*mask.y*((.018+.038*pat)+lit*(.22+1.05*n*n));
    vec3 windowColor=mix(tint,vec3(1.,.59,.23),.45*step(.89,n));
    vec3 col=vec3(.006,.014,.032)*(.57+.85*row+.44*pat)*tint+light*windowColor;
    float pulse=.48+.5*cos(.066*pos.y-t*1.42+pos.x*.007);
    vec3 led=bands(s+.2*t);led*=led;
    if(m<.5){
      if(fract(s*7.5)>.76 && mod(level,5.)==1.)col+=led*(.08+.77*pulse)*step(.37,d.y);
      if(fract(s*2.)>.84)col+=led*(.19+1.12*pulse)*step(.43,d.x)*step(4.,mod(uv.x,6.));
    }else if(m<1.5){
      col=col*.31+vec3(.007,.027,.079)+vec3(.01,.025,.14)*pulse;
      col+=burn*vec3(.67,.019,.002)*pulse*mask.y;
    }else if(m<2.5){
      col=col*.19+vec3(.008,.041,.068);
      col+=step(.34,d.x)*mix(vec3(.35,.62,.92),vec3(.97,.39,.089),burn*pulse)*.38;
      col+=smoothstep(341.,400.,pos.y)*vec3(.78,.46,.225)*(.42+pulse);
    }else if(m<3.5){
      // The Centre cycles through larger banks of fixtures against dark glass.
      const vec3 palette[6]=vec3[6](vec3(.045,.16,.65),vec3(.29,.76,1.),
        vec3(.09,.16,.56),vec3(.36,.20,.72),vec3(.66,.22,.35),vec3(.95,.62,.30));
      float bank=mod(floor(uv.y*.54)*.265-t*.28,6.);
      int i=int(bank);
      vec3 ledColor=mix(palette[i],palette[(i+1)%6],smoothstep(.06,.94,fract(bank)));
      col=col*.40+ledColor*.62*(.065+step(.31,d.y)*(.57+.27*tint.b));
    }else if(m<4.5){
      col+=vec3(.77,.37,.105)*(.017+.19*step(.35,d.x));
    }else{
      col=vec3(.16,.063,.009)+mask.x*mask.y*vec3(1.,.467,.105)*(.3+pat);
    }
    // Let the depth haze soften distant Kowloon on the mountain view.
    if(pos.z>1360.)col*=.51;
    gl_FragColor=vec4(fogged(col,pos),1.);
  }`
})
type Ring=P[]
class Facades extends Forms{
  coords:number[]=[]
  face(a:P,b:P,c:P,d:P,color:number,s:number,m=0,k=1,scale=1){
    const w=Math.hypot(b[0]-a[0],b[2]-a[2])/(scale*(2.85+sin(s)*.5)),h=scale*4.17
    this.quad(a,b,c,d,color,k)
    for(const [x,y] of [[0,a[1]],[w,b[1]],[w,c[1]],[0,d[1]]]) this.coords.push(x,y/h,s,m)
  }
  shell(lo:Ring,hi:Ring,color:number,s:number,m=0,scale=1){
    for(let i=0;i<lo.length;i++){
      const j=(i+1)%lo.length
      this.face(lo[i],lo[j],hi[j],hi[i],color,s,m,.72+.28*cos(i*2.36),scale)
    }
  }
  finish(p:T.Object3D){
    const mesh=this.build(p,buildings);mesh.geometry.setAttribute('panel',new T.Float32BufferAttribute(this.coords,4))
  }
}
const ring=(x:number,y:number,z:number,w:number,d:number=w,n=8,phase=0):P[]=>Array.from({length:n},(_,i)=>[x+w*cos(phase+tau*i/n),y,z+d*sin(phase+tau*i/n)])
const rect=(x:number,y:number,z:number,w:number,d:number):P[]=>[[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]]
function ledSigns(scene:T.Scene,places:P[]){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=256
  const ctx=canvas.getContext('2d')!;ctx.fillStyle='white'
  ctx.font='bold 105px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillText('2027',256,69,470);ctx.fillText('HK',256,201,470)
  const map=new T.CanvasTexture(canvas),f=new Forms()
  for(const [i,[x,y,z]] of places.entries()){
    const w=i%2?20:32
    f.quad([x-w,y,z],[x+w,y,z],[x+w,y+16,z],[x-w,y+16,z],i%3?0xff1a3b:0x35efff,2)
  }
  const signs=f.build(scene,new T.ShaderMaterial({
    uniforms:{...shared,signs:{value:map}},side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec3 rgb;varying vec3 colorV;varying vec2 coord;
    void main(){int i=gl_VertexID%4;
     coord=vec2((i==1||i==2) != ((modelMatrix*vec4(position,1.)).z>cameraPosition.z)?1.:0.,(i>1?.5:0.)+((gl_VertexID/4)%2==0?.5:0.));
     colorV=rgb;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D signs;uniform float t;varying vec3 colorV;varying vec2 coord;
    void main(){gl_FragColor=vec4(colorV*(1.+.32*sin(t*3.+9.*coord.x)),texture2D(signs,coord).a);}`
  }))
  signs.renderOrder=2
}
export function metropolis(scene:T.Scene){
  const rnd=random(593),s=new Forms(),l=new Lights(),f=new Facades(),signs:P[]=[]
  const warm=0xffae42,cold=0x89dfff,white=0xdbeeff,rose=0xff235c
  const outline=(r:Ring,c:number,k=1,w=.8)=>{
    for(const [i,p] of r.entries())s.rod(p,r[(i+1)%r.length],w,c,k,4)
  }
  const cap=(r:Ring,p:P,c:number)=>r.forEach((a,i)=>s.tri(a,p,r[(i+1)%r.length],c,.76+.24*sin(i)))
  const block=new T.BoxGeometry(1,1,1)
  // The tops are separate roof structures. Reuse just the four facade planes.
  block.setIndex([0,1,2,3,8,9,10,11].flatMap(g=>Array.from(block.index!.array.slice(3*g,3*g+3))))
  const grey:number[]=[]
  for(let i=0;i<24;i++){
    const k=[1,3,0,0,0,2][Math.floor(i/4)]
    grey.push(...Array(3).fill(.72+.28*cos(k*2.36)))
  }
  block.setAttribute('rgb',new T.Float32BufferAttribute(grey,3))
  const towers=new T.InstancedMesh(block,buildings,2*81*7)
  const glazing:number[]=[]
  towers.count=0
  // Central, Admiralty and Wan Chai, then the Kowloon shore.
  for(const side of [1,-1]){
    const base=side===1?-352:1510
    s.box(0,1,base-side*585,9900,7,1210,0x181e2c)
    for(let j=0;j<7;j++){
      for(let i=-40;i<=40;i++){
        const x=i*71+rnd()*18+(j%2)*30,z=base-side*(j*80+rnd()*16+27)
        const w=29+rnd()*34,d=34+rnd()*31
        if(side===1&&[[530,-535],[806,-416],[-665,-505],[1138,-608]].some(([a,b])=>abs(x-a)<96&&abs(z-b)<85))continue
        const sector=side>0?min(1,abs(x)*.0019):1
        const roofline=.77+.22*sin(x*.013)+.16*cos(x*.032)+.11*sin(z*.24)
        const h=j===0?15+rnd()*44:39+rnd()**1.42*(144+99*sector)*roofline+(j<4?4:24)
        const c=[0x5ab9ff,0xffb550,0x8b99ff,0xffdeae,0x469afe,0xdde0ff,0x32efea][Math.floor(rnd()*7)]
        const accent=[cold,warm,rose,0x875bff,0xff2109,0x00ecd7,white][Math.floor(rnd()*7)]
        const a=rect(x,4,z,w,d),b=rect(x,h,z,w,d)
        const seed=rnd()*391,scale=.9+rnd()*.42
        glazing.push(1/(scale*(2.85+.5*sin(seed))),1/(scale*4.17),seed)
        towers.setMatrixAt(towers.count,new T.Matrix4().makeScale(w,h-4,d).setPosition(x,(h+4)/2,z))
        towers.setColorAt(towers.count++,new T.Color(c))
        s.box(x,h+.9,z,w+1,1.85,d+1,0x16223a)
        s.box(x,h+4,z,w*.59,6,d*.51,0x223045)
        if(rnd()<.43)outline(b,accent,1+rnd(),.64)
        if(rnd()<.32){
          for(let k=0;k<2;k++)s.rod(a[k],b[k],.71,accent,.65+rnd())
          if(j<=2&&rnd()<.63)signs.push([x,h+2,z+d*.51])
        }
        if(rnd()<.54){
          const m=h+9+rnd()*17
          s.rod([x,h,z],[x,m,z],.81,0x394561,1,4,.37)
          l.point(x,m,z,0xff2412,14,3)
        }
        if(rnd()<.49)l.point(x,h+2,z+d/2,accent,46,.78)
      }
    }
  }
  block.setAttribute('glazing',new T.InstancedBufferAttribute(new Float32Array(glazing),3))
  scene.add(towers)
  // The hotels, malls and roof gardens behind the Tsim Sha Tsui seawall.
  for(let j=-8;j<9;j++){
    const x=j*61,z=1250+23*sin(j*3.2)
    const h=27+19*cos(j*4.56)+21*abs(x/500)
    f.shell(rect(x,0,z,58,61),rect(x,h,z,58,61),0xffc788,j+57)
    s.box(x,h+.3,z,60,1,63,0x223555)
    for(let k=0;k<2;k++)s.box(x,8+k*9,z-31,55,1,1,0xffb34e,.94)
    for(let k=0;k<6;k++)l.point(x+8*k-21,11,z-35,0xffaf4c,20,2)
    f.shell(rect(x,0,1412,47,69),rect(x,h*1.5,1412,47,69),0x97ddff,42+j)
    s.box(x,h*1.5,1412,48,1,69,0x27374a)
  }
  // Waterfront piers, pavilions, bands of light and a warm traffic viaduct
  for(let j=-10;j<=10;j++){
    const x=j*137+34
    if((x>-529&&x<-99)||Math.abs(x-506)<69)continue
    const z=-253,edge=[0xff350e,0x00c7ff,0xffbd71,0xdc194a][(j+10)%4]
    const w=68+29*cos(j*2)
    s.box(x,2,z,w,5,31,0x23324b)
    for(let k=0;k<3;k++){
      s.box(x+4*k,6+k*5,z,w-12*k,4.87,29-k*6,0x172332)
      s.box(x+4*k,8+k*5,z,w-12*k+2,1.35,30-k*6,edge,1.53)
      for(let i=0;i<12;i++)s.box(x+4*k+(i-5.5)*(w-12*k)/12,6+k*5,z+14.8-k*3,2.41,1.76,.41,0xffb853,1.27)
    }
    for(let k=0;k<6;k++)l.point(x+(k-2.5)*12,8,z+17,edge,38,1.21)
  }
  ledSigns(scene,signs)
  for(let j=-24;j<25;j++){
    const x=j*56
    l.point(x,26,-254,[0xff9419,0xff2147,0x1668ff,0x27caff,0xff5808][(j+25)%5],113,.28)
  }
  // Bank of China. Four independent triangular shafts step down around the central spine.
  {
    const x=530,z=-535,q=rect(x,6,z,87,87)
    const m:P=[x,6,z],arr=[239,160,317,278]
    for(let j=0;j<4;j++){
      const lo=[q[j],q[(j+1)%4],m],h=arr[j]
      const hi:Ring=lo.map(([a,,b])=>[a,h,b])
      f.shell(lo,hi,0x86b5ff,71+j,1)
      cap(hi,[x,h+1,z],0x213765)
      outline(hi,white,2.5,1.18)
      lo.forEach((a,i)=>s.rod(a,hi[i],1.17,white,2.95,6))
      for(let k=0;k<3;k++){
        const u=lo[k],v=lo[(k+1)%3]
        for(let i=0;i<h-24;i+=78){
          const l=i+5,r=min(i+83,h)
          if(r-l<29)continue
          const off=k==0?1.35:0
          s.rod([u[0],l,u[2]+off],[v[0],r,v[2]+off],1.26,white,2.86)
          s.rod([u[0],r,u[2]+off],[v[0],l,v[2]+off],1.26,white,2.86)
        }
      }
    }
    for(const off of [-14,14]){
      s.rod([x+off,315,z-21],[x+off,367,z-21],1.7,white,2,6,.64)
      l.point(x+off,367,z-21,rose,22,3.7)
    }
  }
  // Two IFC's recessed crown, silver mullions and progressively curved shoulders.
  {
    const x=806,z=-416
    const shape=(y:number,w:number)=>ring(x,y,z,w,w*.82,24,PI/24)
    let low=shape(4,54)
    for(const [h,r] of [[226,54],[312,51],[351,47],[376,41],[392,33],[400,22]]){
      const top=shape(h,r)
      f.shell(low,top,0x95deff,44,2)
      for(let i=0;i<24;i++)s.rod(low[i],top[i],i%3?.84:1.35,h>350?0xffde99:0xc1e9ff,i%3?.32:1.14,5)
      if(h>350)outline(top,0xffdfa5,1.75)
      if(h===376||h===392) {
        for(let j=0;j<12;j++){
          const [xx,yy,zz]=top[j*2]
          s.rod([xx,yy-6,zz],[xx,yy+9,zz],1.03,0xffedc3,1.78)
        }
      }
      low=top
    }
    for(let i=-3;i<=3;i++){
      const y=414-abs(i)*7
      s.rod([x+i*6,391,z+11],[x+i*6,y,z+11],1.99,0xffefc4,2.5)
      l.point(x+i*6,y,z+11,warm,34,1.4)
    }
    l.point(x,394,z,0xffcf80,132,1.05)
  }
  // Central Plaza's chamfered triangular plan, clock tower and four-colour time mast.
  {
    const x=-665,z=-505
    const shape=(y:number,r:number)=>ring(x,y,z,r,r,3,PI*.26)
    const b=shape(4,62),u=shape(280,62),h=shape(302,52)
    f.shell(b,u,0x91dafa,2,4);f.shell(u,h,0xffda89,2,4)
    for(let j=0;j<3;j++){
      s.rod(b[j],u[j],2.48,warm,2.23)
      s.rod(h[j],[x,345,z],1.72,0xffdf84,3)
    }
    for(let j=0;j<8;j++)outline(shape(301+j*5.3,54-6.5*j),warm,2.7,1.33)
    for(const y of [48,52,141,145,276,280,298])outline(shape(y,63),0xffd171,2.3,1.29)
    cap(h,[x,345,z],0xff9326)
    s.rod([x,344,z],[x,374,z],1.94,0xffdb62,3,6,.6)
    l.point(x,343,z,warm,87,1.6);l.point(x,375,z,rose,21,4)
  }
  {
    const x=1138,z=-608
    let lo=ring(x,4,z,55,55,8,PI/8)
    for(const [h,r] of [[268,55],[288,49],[302,38],[317,24]]){
      const b=ring(x,h,z,r,r,8,PI/8)
      f.shell(lo,b,0xa7d7ff,26,3)
      for(let i=0;i<8;i++)s.rod(lo[i],b[i],.9,0x5286ff,2.3)
      outline(b,0x52afff,2);lo=b
    }
    s.rod([x,316,z],[x,346,z],2,0xb5fbff,2.8,6,.68)
    l.point(x,346,z,rose,26,3)
  }
  // Wan Chai reclamation and three overlapping roofs, with curved steel ribs.
  {
    const x=-314,z=-202
    s.box(x,2,z-68,378,7,252,0x303148)
    s.box(x,5.6,z-68,366,1,247,0x5c5260)
    for(let j=0;j<3;j++){
      const w=167-j*17,cz=z-j*57+19,bottom=35+j*13
      for(let i=0;i<64;i++){
        const roof=(u:number,v:number):P=>{
          const f=u/32-1
          return [x+f*w*(1-v*.16),bottom+8+26*cos(f*3.36)+35*(f**4)+19*sin(PI*v)-10*v,cz+39*cos(f*1.65)-v*81]
        }
        const p=roof(i,0),q=roof(i+1,0)
        const a:P=[p[0]*.93+x*.07,p[1]-5,p[2]-13],b:P=[q[0]*.93+x*.07,q[1]-5,q[2]-13]
        f.face([a[0],6,a[2]],[b[0],6,b[2]],b,a,0xffcc79,52,5)
        s.rod([a[0],6,a[2]],a,.61,0xeadcb6,1.27)
        s.quad(p,q,b,a,0x69788a)
        s.rod(p,q,1.67,0xc8faff,2.16)
        for(let k=0;k<10;k++){
          const u=k/10,v=(k+1)/10
          s.quad(roof(i,u),roof(i+1,u),roof(i+1,v),roof(i,v),0x77beee,.46+.41*cos(k*.42)+i%2*.115)
          if(i%4===0)s.rod(roof(i,u),roof(i,v),.62,0xe4fdff,.9)
        }
      }
    }
    s.rod([x+132,6,z+38],[x+132,16,z+38],1.9,warm,2,8,3)
    for(let i=0;i<5;i++)s.rod([x+132,16,z+38],[x+132+5*cos(i*tau/5),24,z+38+5*sin(i*tau/5)],1.5,warm,2.3,7,.3)
    for(let i=-18;i<=18;i++)l.point(x+i*10,10,z+55,warm,25,2.24)
  }
  for(let j=-52;j<53;j++){
    const x=j*41,z=-295+8*sin(j*.39)
    s.box(x,1.4,z,41.1,6.5,58,0x2a3040)
    s.box(x,4.6,z+28,41,1.2,1.7,0xffc883,1.27)
    s.box(x,8,z-6,41,2,22,0x54617a)
    for(let i=0;i<4;i++){
      const a=x-17+i*10
      s.rod([a,4,z+23],[a,11,z+23],.32,0x53667f)
      l.point(a,11,z+23,0xffad53,26,2.58)
    }
  }
  const wheel=new T.Group(),wc:P=[506,41,-244]
  wheel.position.set(...wc);scene.add(wheel)
  const r=new Forms(),bulbs=new Lights()
  for(let i=0;i<60;i++){
    const p=(j:number,r:number):P=>[r*cos(tau*j/60),r*sin(tau*j/60),0]
    r.rod(p(i,30),p(i+1,30),.88,0xff5080,3)
    r.rod(p(i,26),p(i+1,26),.52,0xff264f,2)
    if(i%2===0){
      r.rod([0,0,0],p(i,30),.26,i%4?0x6c9fff:0xff9a9a,1.6)
      r.box(...p(i,31),2.39,2.31,3.02,0xffcd88,1.7)
      bulbs.point(...p(i,30),rose,12,2.5)
    }
  }
  for(const i of [-1,1])s.rod(wc,[wc[0]+i*16,4,wc[2]+4],1.26,white,1.8)
  r.build(wheel);bulbs.build(wheel)
  s.build(scene);l.build(scene);f.finish(scene)
  const traffic=new Lights(),rand=random(9)
  for(let j=0;j<450;j++)traffic.point(0,10,0,j%2?0xff2b0e:0xffe0ac,10,3.75)
  const cars=traffic.build(scene),at=cars.geometry.getAttribute('position')
  cars.frustumCulled=false
  const seeds=traffic.radii.map(()=>[rand()*3800,rand()*12+12])
  return (time:number)=>{
    wheel.rotation.z=time*.061
    seeds.forEach(([p,v],i)=>{
      const x=((p+time*v*(i%2?1:-1))%3800+3800)%3800-1900
      at.setXYZ(i,x,10,-301+sin(x*.39/41)*8+i%2*8)
    })
    at.needsUpdate=true
  }
}
