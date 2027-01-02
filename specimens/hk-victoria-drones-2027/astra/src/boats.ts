import * as T from 'three'
import { Forms,Lights,P,random,tau,shared } from './geometry'
const {sin,cos,abs}=Math
function vessel(junk:boolean){
  const hull=new T.Group(),s=new Forms(),l=new Lights()
  const wood=0x6e3016,cream=0xffd191,red=0xff2809,white=0xc2d5e1,green=0x086244,dark=0x130f1c
  const L=junk?34:40
  const edge=(v:number,side:number,j:number):P=>[v*L*(.9+j*.06),j*(junk?2.2:1.93)-.46+(junk?3.77:1.6)*v**4,side*(junk?6:8)*(1-abs(v)**4)*(.83+j*.085)]
  for(const side of [-1,1]){
    for(let i=-18;i<18;i++){
      const p=(j:number,k=0)=>edge((i+k)/18,side,j)
      for(let j=0;j<2;j++)s.quad(p(j),p(j,1),p(j+1,1),p(j+1),junk?j?0x542117:dark:j?0x0a5739:0x081722)
      s.rod(p(2),p(2,1),.16,cream,1.67)
      if(i%2===0){
        const [x,y,z]=p(2)
        l.point(x,y+.33,z,0xffad4b,3.2,1.28)
      }
      s.quad(p(2),p(2,1),edge((i+1)/18,-side,2),edge(i/18,-side,2),wood)
    }
  }
  if(!junk){
    for(let j=0;j<2;j++){
      const y=4.05+j*4.4,w=j?56:61
      s.box(0,y,0,w+6,.78,15.3,white)
      s.box(0,y+1.79,0,w,3.6,13.5,green)
      for(const side of [-1,1]){
        s.box(0,y+2,side*6.81,w-.55,2.08,.16,cream,1.28)
        s.box(0,y+3.57,side*6.88,w+2,.69,.34,white)
        for(let i=-13;i<=13;i++){
          const x=i*(w-.5)/26
          s.box(x,y+2,side*6.95,.32,2.51,.5,0x113634)
          if(i%5===1||i%4===0)s.box(x+.68,y+1.82,side*6.94,1.11,1.78,.18,0x875c3e)
          if(i%3===0){
            s.box(x,y+2,side*7.64,.22,4,.21,white)
            l.point(x+.42,y+2.99,side*7.16,cream,6,.78)
          }
          s.box(x+.3,y+.94,side*7.62,.105,1.24,.122,0xe3e2ce)
        }
        s.box(0,y+1.61,side*7.65,w+6,.21,.24,0xb45822)
        s.box(side*(w/2+.25),y+2,0,.24,2,11,cream)
        l.point(side*(w/2+3),y+1.7,6,side===1?0x15ffbc:0xff3211,11,3)
      }
      s.box(0,y+4,0,w+3,.61,15.6,white)
      s.box(0,y+4.28,0,w+3,.28,15.8,green)
    }
    for(const side of [-1,1]){
      s.box(side*24,13.6,0,7,2.9,8,white)
      s.box(side*24,13.9,0,7.11,1.32,8.13,0x23344c)
      s.box(side*24,15.16,0,7.8,.47,9,green)
      s.rod([side*17,12,0],[side*17,19,0],.17,white)
      l.point(side*17,19,0,cream,5,3)
    }
    s.box(0,14.3,0,5,4,4.5,green);s.box(0,16.2,0,5.1,.94,4.6,0x0a1521)
    s.rod([0,16,0],[0,22,0],.15,white)
    l.point(0,22,0,red,6,3)
  }else{
    s.box(0,6.1,0,43,3.42,10,0xff9949,.91)
    for(let i=-10;i<=10;i++){
      s.box(i*2.12,6.1,5.08,.39,3.5,.4,dark)
      l.point(i*2.12,6.2,5.21,0xff7e1c,4,2)
    }
    s.box(0,7.99,0,48,.65,12,wood)
    for(const [x,h,w] of [[-18,33,15],[2,46,20],[20,29,13]]){
      s.rod([x,5,0],[x+2,h*.89+11,0],.54,wood,1,8,.14)
      const p=(u:number,v:number):P=>[x+u*2+v*w*(1-.29*u)-w*.57-.18*w*sin(PI*u),10+u*h*.89+(2.24+4*u)*v+1.25*sin(v*PI),2.74*sin(v*PI)+v*2]
      for(let j=0;j<9;j++){
        for(let i=0;i<10;i++){
          const a=p(j/9,i/10),b=p(j/9,(i+1)/10)
          s.quad(a,b,p((j+1)/9,(i+1)/10),p((j+1)/9,i/10),0xff0b04,.29+sin(i*.31)*.69+.18*cos(j*.6))
          s.rod(a,b,.14,0x540e08)
          if(j===8)s.rod(p(1,i/10),p(1,(i+1)/10),.16,red,1.2)
        }
        for(const i of [0,1])s.rod(p(j/9,i),p((j+1)/9,i),.11,0xff4506,1.38)
      }
      for(const side of [-1,1])s.rod([x+side*w,6,0],[x+2,h*.89+11,0],.093,dark)
      for(let j=0;j<4;j++)l.point(x,13+j*3,4,0xff1100,20,.82)
      l.point(x+2,h*.89+11,0,0xff3e11,5,2)
    }
  }
  s.build(hull);l.build(hull)
  const rnd=random(83),wake=new T.BufferGeometry(),off=[]
  for(let i=0;i<2700;i++){
    const u=rnd()**1.65
    off.push(L-5-u*150,.47+rnd()*.42,(rnd()<.5?-1:1)*(2.35+sin(Math.min(1,u*6)*1.58)*5+u*24+rnd()*(u*13+2)))
  }
  wake.setAttribute('position',new T.Float32BufferAttribute(off,3))
  const foam=new T.Points(wake,new T.ShaderMaterial({
    uniforms:shared,depthWrite:false,blending:T.AdditiveBlending,transparent:true,
    vertexShader:`uniform float t,px;varying float f;void main(){
      vec3 p=position;float h=cos(t*3.+position.z+position.x);
      f=(.58+.39*h)*smoothstep(-113.,33.,p.x);
      p.z+=h;p.x+=h*2.;
      vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;
      gl_PointSize=px*clamp(1350./max(1.,-m.z),1.,7.);
    }`,fragmentShader:`varying float f;void main(){gl_FragColor=vec4(vec3(.33,.56,.8),f*.43*(1.-smoothstep(.12,.5,length(gl_PointCoord-.5))));}`
  }))
  hull.add(foam)
  const motion=(speed:number)=>{
    foam.scale.x=speed<0?-1:1
    foam.scale.z=.6+.4*Math.abs(speed)
    foam.visible=Math.abs(speed)>.16
  }
  return {hull,motion}
}
const PI=Math.PI
export function boats(scene:T.Scene){
  const {hull:first,motion:a}=vessel(false),{hull:second,motion:b}=vessel(false),{hull:junk,motion:c}=vessel(true)
  scene.add(first,second,junk)
  const deck=new T.Group(),s=new Forms(),l=new Lights()
  // Widen the bay and keep both knee braces below the title as the deck rolls.
  const post=3.9,eave=3.31
  for(const j of [-1,1]){
    s.rod([j*post,-1.7,-3.54],[j*post,eave,-3.51],.089,0x18534c,1.1,12)
    s.rod([j*post,eave-1.16,-3.54],[j*2.4,eave,-3.54],.065,0x317053)
    s.rod([j*3.64,-.83,-3.48],[j*3.64,-1.7,-3.48],.065,0x938368)
    l.point(j*(post-.14),eave-.08,-3.54,0xffb368,1.19,1.8)
  }
  s.box(0,eave+.15,-1.86,11,.2,3.72,0x182e26)
  s.box(0,eave,-3.54,10,.12,.12,0x876140)
  s.box(0,-1.55,-3.4,15,.18,6,0x34271d)
  for(let i=-18;i<=18;i++)s.rod([i*.37,-1.48,-3.56],[i*.37,-.53,-3.56],.023,0x417266,1.29,8)
  for(let i=0;i<3;i++)s.rod([-7,-.81-.24*i,-3.56],[7,-.81-.24*i,-3.56],.018,0xd4aa77)
  s.box(0,-.61,-3.56,14,.11,.12,0x10432e,1.6)
  s.box(0,-.53,-3.56,14,.085,.16,0x814328,1.38)
  s.box(0,-.487,-3.56,14,.004,.06,0xf9bf81,1.1)
  for(let i=-7;i<7;i++){
    s.box(i*1.12,eave+.02,-2.83,.056,.096,1.7,0x674832)
    s.box(i*1.12,-.515,-3.474,.024,.067,.016,0x453421)
  }
  for(let i=0;i<5;i++)s.box(0,-.56+.008*i,-3.478,14,.003,.01,i%2?0x773713:0x9f5823)
  for(let i of [-1,1]){
    s.rod([i*post,eave-.18,-3.54],[i*post,eave-.05,-3.54],.116,0xffdda2,1.6)
    s.rod([i*post,-1.35,-3.54],[i*post,-.48,-3.54],.148,0x094334,1,12)
  }
  s.build(deck);l.build(deck);scene.add(deck)
  return {deck,first,update(t:number,preset:number,aspect:number){
    a(cos(t*.021));b(cos(t*.012));c(-cos(t*.009))
    first.position.set(-193+314*sin(t*.021),.31*sin(t*1.61),710+14*sin(t*.015))
    first.rotation.set(.014*cos(t*1.4),-.215+.12*sin(t*.055),sin(t*.78)*.018)
    first.visible=preset!==2
    second.position.set(279-773*sin(t*.012),.22*sin(t*1.1),119-86*sin(t*.018))
    second.rotation.set(.019*sin(t),PI+.21,.01*cos(t*.64))
    junk.position.set(150-291*sin(t*.009),.14*cos(t*2.1),784+11*sin(t*.021))
    junk.rotation.set(.047*sin(t*.9),.27+.13*sin(t*.061),-.031*cos(t*.82))
    if(preset===1){
      const width=.405+.595*T.MathUtils.smoothstep(aspect,.48,1.32)
      first.position.x*=width;second.position.x*=width;junk.position.x*=width
      junk.position.z-=31*(1-width)
    }
    deck.visible=preset===2
  }}
}
export function promenade(scene:T.Scene){
  const s=new Forms(),l=new Lights(),rnd=random(471)
  // Across the near shore, with curved lookout bays at both edges of the view.
  const Z=(x:number)=>887-61*Math.exp(-(((abs(x)-240)/84)**2))+Math.max(0,abs(x)-245)*1.16
  for(let j=-66;j<66;j++){
    const x=12*j,z=Z(x)
    if(j%4===0&&abs(x)<615){
      s.rod([x,5,z+8],[x,5,Z(x+48)+89],.13,0xfecd85,.75)
      for(let u=0;u<8;u++)l.point(x+2,6,z+u*14,0xffc462,14,1.35)
    }
    s.quad([x,5,z],[x+12,5,Z(x+12)],[x+12,5,1510],[x,5,1510],0x121726)
    s.quad([x,5,z],[x+12,5,Z(x+12)],[x+12,0,Z(x+12)],[x,0,z],0x262d37)
    for(let k=0;k<3;k++)s.rod([x,5.7+k*.64,z],[x+12,5.7+k*.64,Z(x+12)],.086,0xe39455,k===2?1:.23)
    for(let i=0;i<6;i++){
      const X=x+i*2
      s.rod([X,5,Z(X)],[X,7.11,Z(X)],.112,0x574644)
      if(rnd()<.25)continue
      const h=7.4+rnd()*.94,t=X+rnd()*.5
      const c=[0x121220,0x101322,0x27131e,0x13192a][Math.floor(rnd()*4)]
      s.rod([t,5,Z(t)+1.23],[t,h,Z(t)+1.1],.55,c,1,6,.66)
      s.rod([t,h,Z(t)+1.1],[t,h+.73,Z(t)+1.13],.43,0x0a0e16,1,7,.35)
      s.rod([t-.35,h+.61,Z(t)+1.16],[t+.27,h+.67,Z(t)+1.16],.063,0xffac54,rnd()*.79)
      if(rnd()>.77){
        s.rod([t+.38,h-.8,Z(t)+1],[t+1,h+.88,Z(t)+1.12],.126,c)
        s.box(t+1,h+.9,Z(t)+1.2,.3,.45,.12,0x76c6fb,1.22)
      }
    }
    if((j+2)%5===0||j===14||j===-14){
      s.rod([x,5,z+2],[x,16,z+2],.28,0x20263a,1,8,.15)
      s.rod([x,15,z+2],[x,16.87,z+2],.58,0xffcc76,3,8,.86)
      s.rod([x,16.87,z+2],[x,17.7,z+2],1.3,0x352221,1,8,.18)
      l.point(x,16,z+3,0xff9c32,20,3.69)
    }
  }
  // Follow the curved seawall with a second line of lamps and kiosks.
  for(let i=-24;i<=24;i++){
    const x=i*25,z=Z(x)
    s.box(x,6,z+41,22,1,18,0x384256)
    l.point(x,9,z+34,0xffbd76,23,1.3)
    if(i%2===0){
      s.box(x,11,z+111,36,13,42,0x354055)
      s.box(x,18,z+111,38,1,44,0x9b8367)
      s.box(x,12,z+89,33,1.81,1,0xffae63,1.28)
    }
    for(let k=0;k<8;k++){
      const q=z+63+24*k
      s.box(x,6.6,q,2.7,1.51,1.41,0x897258)
      l.point(x,7,q,i%2?0xff6823:0xffd491,12,1.71)
    }
  }
  // The promenade sits above the camera's reflected sightline.
  const quay=new T.Group()
  scene.add(quay);s.build(quay);l.build(quay)
  return quay
}
