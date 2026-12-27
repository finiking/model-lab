import * as THREE from 'three'

const V = THREE.Vector3
type P = THREE.Vector3
type Paint = THREE.Color
type Path = (t: number) => P
const { sin, cos, PI, abs } = Math
const tau = PI * 2
const tint = (hex:number, n=1) => new THREE.Color(hex).multiplyScalar(n)
const shift = (p:P,x=0,y=0,z=0) => new V(p.x+x,p.y+y,p.z+z)

// One static mesh for concrete, deck strips, steel sections and their baked grazing light.
class Batch {
  xyz:number[] = []
  rgb:number[] = []
  ids:number[] = []
  quad(a:P,b:P,c:P,d:P,col:Paint, light=1) {
    const j = this.xyz.length / 3
    for(const p of [a,b,c,d]){
      this.xyz.push(p.x,p.y,p.z)
      this.rgb.push(col.r*light,col.g*light,col.b*light)
    }
    this.ids.push(j,j+1,j+2,j,j+2,j+3)
  }
  strip(a:Path,b:Path,n:number,col:Paint,light=1){
    let u=a(0),v=b(0)
    for(let i=1;i<=n;i++){
      const x=a(i/n),y=b(i/n)
      this.quad(u,v,y,x,col,light)
      u=x;v=y
    }
  }
  // Faceted square steel with a bright keyed edge
  rod(a:P,b:P,diam:number,col:Paint, top=diam) {
    const w=b.clone().sub(a).normalize()
    const u=new V().crossVectors(w,abs(w.y)<.96?new V(0,1,0):new V(1,0,0)).normalize()
    const v=u.clone().cross(w)
    const ring=(p:P,d:number)=>[1,-1].flatMap(k=>[k,-k].map(s=>p.clone().addScaledVector(u,k*d*.5).addScaledVector(v,s*d*.5)))
    const m=ring(a,diam),n=ring(b,top)
    this.quad(m[0],n[0],n[1],m[1],col,.76)
    this.quad(m[1],n[1],n[2],m[2],col,.42)
    this.quad(m[2],n[2],n[3],m[3],col,.91)
    this.quad(m[3],n[3],n[0],m[0],col,1.21)
  }
  path(f:Path,d:number,col:Paint,n=48) {
    let a=f(0)
    for(let i=1;i<=n;i++){const b=f(i/n);this.rod(a,b,d,col);a=b}
  }
  box(x:number,y:number,z:number,X:number,Y:number,Z:number,col:Paint) {
    const e=X*.5,f=Y*.5,g=Z*.5
    const cap=(h:number)=>[new V(x-e,h,z-g),new V(x+e,h,z-g),new V(x+e,h,z+g),new V(x-e,h,z+g)]
    const a=cap(y-f),b=cap(y+f)
    this.quad(b[0],b[1],b[2],b[3],col)
    for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(a[i],a[j],b[j],b[i],col,i%2?.76:.6)}
  }
  finish(){
    const geo = new THREE.BufferGeometry()
    geo.setIndex(this.ids)
    geo.setAttribute('position',new THREE.Float32BufferAttribute(this.xyz,3))
    geo.setAttribute('color',new THREE.Float32BufferAttribute(this.rgb,3))
    return new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}))
  }
}

export function createRiverfront(scene:THREE.Scene){
  let seed=8733141
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const b=new Batch()
  const bronze=tint(0x5e4430)
  const blue=tint(0x29354f),slate=tint(0x465573),stone=tint(0x35384d)
  const grass=tint(0x0e2b27),road=tint(0x14182b),deck=tint(0x997054)
  const ivory=tint(0xffe6bc,2.4), gold=tint(0xffb255,2.6),amber=tint(0xff821f,2),pearl=tint(0xe4f6ff,2.3)
  const cold=tint(0x7dc7ff,1.9),shine=tint(0xffc478,1.55)
  const pos:number[]=[],colors:number[]=[],sizes:number[]=[]
  const light=(v:P,c:Paint,d:number)=>{
    pos.push(v.x,v.y,v.z); colors.push(c.r,c.g,c.b); sizes.push(d)
  }
  const leaves:{x:number,y:number,z:number,h:number}[]=[]
  function tree(x:number,y:number,z:number,h:number){
    leaves.push({x,y,z,h})
  }
  function streetlight(p:P,h:number,k:number){
    b.rod(p,shift(p,0,h),.23,bronze,.13)
    b.rod(shift(p,0,h-1),shift(p,0,h,k*2),.2,bronze)
    b.rod(shift(p,0,h,k*1.6),shift(p,0,h,k*2.7),.38,ivory)
    light(shift(p,0,h,k*2.2),gold,10)
  }
  // Ground light from the garden lanterns, feathered away into foliage.
  const pools=new Batch()
  function pool(p:P,w:number,d:number,c:Paint){
    pools.quad(shift(p,-w,0,-d),shift(p,w,0,-d),shift(p,w,0,d),shift(p,-w,0,d),c)
    // The index buffer preserves a repeating sequence of four corner IDs.
  }
  function pavilion(x:number,y:number,z:number,r:number,sign:number){
    const eave=tint(sign===1?0xd32b0b:0x8182a4), tile=tint(0x273752), window=tint(0xff982c,.96)
    const point=(a:number,radius:number,h:number)=>new V(x+sin(a)*r*radius,y+h*r,z+cos(a)*r*radius)
    const star=point(0,0,1.27)
    b.rod(star,shift(star,0,r*.21),.49,gold,.17)
    for(let i=0;i<8;i++){
      const a=i*PI*.25,n=a+PI*.25
      b.quad(point(a,.71,0),point(n,.71,0),point(n,.71,.51),point(a,.71,.51),window,i%3===0?.5:1.4)
      b.rod(point(a,.72,0),point(a,.72,.65),r*.09,bronze)
      b.quad(point(a,.99,.51),point(n,.99,.51),point(n,1,.65),point(a,1,.65),eave)
      b.quad(point(a,1.12,.59),point(n,1.12,.59),point(n,.4,.88),point(a,.4,.88),tile)
      b.quad(point(a,.4,.88),point(n,.4,.88),star,star,tile)
      b.rod(point(a,1.12,.62),point(n,1.12,.62),.32,gold)
      if(i%2===0)light(point(a,1,.5),amber,r*1.1)
    }
    pool(new V(x,y+.4,z),r*2,r*1.65,tint(0xff941d,.5))
  }
  // Opposite river walls, night-time boulevards and the long tree allées.
  for(const s of [-1,1]){
    const z=s===1?-100:-1020
    const edge=(q:number)=>z+s*q
    b.box(0,1,edge(8.9),8200,3.3,18,stone)
    b.box(0,2.33,edge(1),8200,.52,2.6,bronze)
    b.box(0,1.93,edge(-.32),8200,.45,.37,gold)
    b.box(0,2.72,edge(.16),8200,.13,.65,ivory)
    b.box(0,2.56,edge(29.5),8200,.15,23,road)
    b.box(0,2.66,edge(29.5),8200,.14,1.8,grass)
    for(const q of [17,28.5,30.5,41.5])b.box(0,2.66,edge(q),8200,.1,.18,deck)
    for(const q of [11,44]) b.box(0,2.68,edge(q),8200,.18,q===11?7:4,grass)
    for(let x=-1800;x<=1800;x+=132){
      if(abs(x-830)<52||abs(x+120)<43)continue
      const span=1+Math.floor(rand()*3)
      for(let k=0;k<span;k++)pavilion(x+14*k,2.81,edge(7),4.7+rand()*2,s)
    }
    for(let x=-4080;x<4100;x+=16){
      if(abs(x-830)<24)continue
      const near=abs(x)<2100
      if(near){
        b.box(x,1.1,edge(-.46),1.25,3,.8,slate)
        b.box(x,2.83,edge(-.48),1,.38,.82,ivory)
      }
      light(new V(x,2.95,edge(-.58)),rand()>.45?gold:amber,6+3*rand())
      if(x%32===0){
        streetlight(new V(x,2.72,edge(17)),8.6,s)
        if(near)pool(new V(x,3.28,edge(21)),13,10,tint(0xffab62,.23))
        if(near)streetlight(new V(x,2.7,edge(4.5)),4.8,-s)
        light(new V(x,3.6,edge(12)),gold,8)
      }
      if(near||x%64===0){
        tree(x+4*rand(),2.73,edge(10+2*rand()),5+rand()*5)
        tree(x+4*rand(),2.73,edge(43+1.5*rand()),7+rand()*8)
        if(abs(x)<1280)tree(x-7,2.73,edge(11+rand()*3),4+rand()*4)
      }
    }
  }

  // Haixin: the deck bows in plan as well as vertically. The main arch
  // leans diagonally across the walkway and its ties fan out to both edges.
  const haixin=(t:number,x=0,y=0) => {
    const width=115+61*PI*cos(PI*t),a=Math.atan2(width,555)
    return new V(-120-115*t-61*sin(PI*t)+x*cos(a),3.24+t*1.4+17.5*sin(PI*t)+y,-95-555*t-x*sin(a))
  }
  const walkway=(x:number,y:number):Path=>t=>haixin(t,x,y)
  const arch=(t:number,x=0,y=0)=>{
    const bend=4*t*(1-t),u=.21+.61*t
    return haixin(u,8.5+16*bend+x*(1+.64*(1-bend)),57*bend-2.85+y)
  }
  b.strip(walkway(-10,0),walkway(10,0),86,deck)
  b.strip(walkway(-8,-2.8),walkway(8,-2.8),86,stone)
  b.strip(walkway(-2.1,.05),walkway(2.1,.05),86,bronze)
  for(const s of [-1,1]){
    b.strip(walkway(s*10,0),walkway(s*8,-2.8),86,slate)
    b.path(walkway(s*9.84,-.32),.79,shine,86)
    b.path(walkway(s*8,-2.55),.42,amber,86)
    b.path(walkway(s*9.66,1.58),.48,gold,86)
    b.path(walkway(s*3,.13),.24,shine,86)
    for(let j=0;j<28;j++){
      const t=(j+.5)/28
      b.rod(haixin(t,s*7.45,.1),haixin(t,s*7.45,3.48),.15,bronze)
      b.rod(haixin(t,s*7.45,3.48),haixin(t,s*7.45,3.88),.47,shine)
      light(haixin(t,s*7.45,3.67),gold,5.5)
    }
    for(let j=0;j<=96;j++){
      const t=j/96
      b.rod(haixin(t,s*9.63,-.18),haixin(t,s*9.63,1.66),.16,shine)
      if(j%3===0)light(haixin(t,s*9.94,1.64),ivory,5)
    }
    b.path(t=>arch(t,s*1.42),1.12,tint(0xd3edff,1.45),72)
    b.path(t=>arch(t,s*1.4,-1.2),.57,cold,72)
    for(let j=1;j<=33;j++){
      const u=j/34
      const v=.21+.61*(.06+.88*u)+.037*sin(tau*u)
      b.rod(arch(u,s*1.3,-.67),haixin(v,9*s,0),s===1?.38:.29,s===1?tint(0xfff0dc,1.24):tint(0xa6d9ff,1.22))
      if(j%3===0)light(arch(u,s*1.42),pearl,6)
    }
  }
  b.strip(t=>arch(t,-1.3),t=>arch(t,1.3),72,tint(0xdfecff,1.05))
  for(let i=0;i<28;i++) b.rod(arch(i/28,-1.32,-1),arch((i+1)/28,1.32,-1),.29,cold)
  for(const u of [.071,.149,.21,.82,.894,.959]){
    const p=haixin(u);p.y=0
    b.box(p.x,.69,p.z,13,1.9,8,blue)
    for(const s of [-1,1]) {
      b.rod(shift(p,s*2),haixin(u,s*7,-1.5),4.1,slate,3.3)
      b.rod(shift(p,s*4,1),haixin(u,s*9,-1.7),.48,gold)
    }
    light(shift(p,-6,1.7),amber,9)
  }

  // Liede's single hollow shell pylon and parabolic suspension lines.
  const px=830,pz=-520
  const roadY=(z:number)=>2.71+28*Math.sin(PI*(z+1065)/1010)
  const highway=(x:number,y:number):Path=>t=>{
    const z=-1065+1010*t
    return new V(px+x,roadY(z)+y,z)
  }
  b.strip(highway(-15,0),highway(15,0),80,road)
  b.strip(highway(-14,-3),highway(14,-3),80,blue)
  for(const s of [-1,1]){
    b.strip(highway(15*s,0),highway(14*s,-3),80,slate)
    b.path(highway(15*s,-.68),1.5,gold,80)
    b.path(highway(15*s,1.26),.64,ivory,80)
    b.path(highway(14*s,-2.86),.5,amber,80)
    for(const x of [1,5,9,13])b.path(highway(x*s,.07),.13,slate,60)
    for(let i=1;i<37;i++){
      const p=highway(14.55*s,0)(i/37)
      b.rod(p,shift(p,0,7),.26,blue)
      b.rod(shift(p,0,7),shift(p,-s*2,7),.52,pearl)
      light(shift(p,-s*2,7),gold,10)
    }
    b.box(px+30*s,2.15,pz,19,5.5,50,blue)
    b.box(px+30*s,4.92,pz,19.5,.72,50.5,shine)
    for(const dir of [-1,1]){
      const shell=(u:number):P=>new V(px+s*31*cos(PI*.5*u)*(1+.12*sin(PI*u)),4+157*sin(PI*.5*u),pz+dir*(19-14*u))
      const inner=(u:number):P=>new V(px+s*25*cos(PI*.5*u),4+126*sin(PI*.5*u),pz+dir*(17-13*u))
      b.strip(shell,inner,64,shine)
      b.path(shell,2.3,ivory,64)
      b.path(inner,1.25,gold,64)
      for(let j=1;j<23;j++){
        const u=j/23
        b.rod(shell(u),inner(u),.52,ivory)
      }
      const suspension=(u:number,x=0)=>{
        const z=pz+dir*(9+348*u)
        return new V(px+s*(18-3*u+x),roadY(z)+118*(1-u)*(1-u)+8.4*sin(PI*u),z)
      }
      b.path(u=>suspension(u),1.57,ivory,70)
      b.path(u=>suspension(u,2),.62,gold,70)
      for(let j=1;j<30;j++){
        const u=j/30,p=suspension(u)
        b.rod(p,new V(px+s*15,roadY(p.z),p.z),.49,gold)
        if(j%3===0)light(p,ivory,8)
      }
      // Backstays catch the light as narrow gold rays across the heavier shell.
      for(let j=0;j<7;j++){
        const h=.63-j*.032,z=pz+dir*(133+j*27)
        b.rod(shell(h),new V(px+14*s,roadY(z),z),.44,shine)
      }
    }
    for(const dir of [-1,1]){
      const side=(u:number)=>new V(px+s*31*cos(PI*.5*u)*(1+.12*sin(PI*u)),4+157*sin(PI*.5*u),pz+dir*(19-14*u))
      const shellSurface=(t:number,w:number)=>{
        const p=side(t)
        return new V(p.x+1.75*s*(1-w)*cos(t*PI*.5),p.y,pz+(p.z-pz)*w)
      }
      for(let i=0;i<8;i++){
        const c=i%2===0?0xc98e56:0x9b6b4f
        b.strip(t=>shellSurface(t,i/8),t=>shellSurface(t,(i+1)/8),25,tint(c,.54+i*.087))
      }
      for(const w of [.16,.58,.92])b.path(t=>shellSurface(t,w),w===.16?.79:.37,shine,26)
      for(let j=1;j<13;j++){
        const t=j/14
        b.rod(shellSurface(t,0),shellSurface(t,1),.35,bronze)
      }
    }
  }
  light(new V(px,162,pz),ivory,17)
  for(const z of [-1000,-932,-877,-163,-105]){
    for (const s of [-1,1]){
      b.box(px+8*s,roadY(z)*.5-2,z,7,roadY(z)-1,7,slate)
      b.box(px+8*s,1,z,9,1,9,gold)
    }
  }

  // The pointed end of Haixinsha leads the eye down a double illuminated promenade.
  const island=(u:number,scale:number,y:number)=>{
    const a=tau*u
    return new V(-60+450*scale*cos(a),y,-710+98*scale*sin(a)*(1-.16*cos(a))-.00006*(450*scale*cos(a))**2)
  }
  const rim=(s:number,y:number):Path=>t=>island(t,s,y)
  b.strip(rim(1,-.2),rim(1,3.8),160,stone)
  b.strip(rim(1,3.8),rim(.905,3.8),160,stone)
  b.strip(rim(.905,3.8),rim(.9,4.35),160,blue)
  b.strip(rim(.9,4.35),rim(0,4.35),160,grass)
  b.path(rim(1,2.25),.88,gold,160)
  b.path(rim(.999,4.08),.5,ivory,160)
  b.path(rim(.901,4.21),.6,amber,144)
  for(let i=0;i<174;i++){
    const u=i/174,p=island(u,.995,3.88)
    b.rod(p,shift(p,0,1.42),.34,bronze)
    b.rod(shift(p,0,1.4),shift(p,0,2.2),.38,ivory)
    light(shift(p,0,1.95),gold,7)
    if(i%2===0)light(island(u,.896,4.86),amber,9)
  }
  // Two interconnected garden walks and a string of small red-roofed tea houses.
  const route:P[]=[]
  for(const end of [-1,1]){
    const garden=(t:number,s:number,ds=0)=>{
      const x=end<0?-254-236*t:165+209*t
      const z=-714-.00006*(x+60)**2+9*sin(t*tau)+s*(41-9*t)*sin(PI*(.21+.79*t))
      return new V(x,4.64,z+ds)
    }
    for(const s of [-1,1]){
      b.strip(t=>garden(t,s,-3.5),t=>garden(t,s,3.5),42,deck)
      b.path(t=>garden(t,s,-3.4*s),.36,shine,42)
      for(let i=0;i<40;i++)route.push(garden(i/40,s))
      for(let i=1;i<=15;i++){
        const p=garden(i/16,s,3.15*s)
        b.rod(p,shift(p,0,3.9),.26,bronze)
        b.rod(shift(p,0,3.8),shift(p,0,4.6),.56,ivory)
        light(shift(p,0,4.25),gold,12)
        pool(shift(p,0,.3),12,13,tint(0xffa343,.48))
      }
    }
    for(const [t,h] of [[.21,8],[.55,11],[.82,6]]){
      const p=garden(t,0)
      pavilion(p.x,4.56,p.z,h,1)
      b.strip(q=>garden(t,q*2-1).add(new V(-2,0,0)),q=>garden(t,q*2-1).add(new V(2,0,0)),1,slate)
    }
  }
  for(let i=0;i<760;i++){
    const p=island(rand(),.87-Math.pow(rand(),2)*.79,4.2)
    if((p.x<-261||p.x>159||abs(p.z+710)>63) && !(abs(p.x+235)<28&&p.z>-706)){
      if(route.some(q=>p.distanceToSquared(q)<50))continue
      tree(p.x,p.y,p.z,4.4+rand()*10)
      if(i%3===0){
        const c=rand()>.54?tint(0x54ffbc,.54):tint(0xffb63f,.79)
        light(shift(p,2,3.4),c,11)
        pool(shift(p,2,.86),10,11,c)
      }
    }
  }
  b.box(-41,4.3,-711,416,.36,124,stone)
  b.box(-221,4.42,-668,46,.18,83,slate)
  for(let i=0;i<20;i++)b.box(-238+i*21,4.52,-711,.39,.09,122,deck)
  for(const s of [-1,1]){
    b.box(-42,4.6,-710+s*58,410,.4,1.3,shine)
    b.box(-42,4.6,-710+s*52,410,.24,.68,gold)
    for(let i=0;i<28;i++){
      const p=new V(i*14-229,4.9,-710+s*54)
      b.rod(p,shift(p,0,5),.3,bronze)
      b.rod(shift(p,0,5),shift(p,0,6.1),.6,ivory)
      light(shift(p,0,5.68),gold,9)
    }
  }
  // Opposite the screens a curved terraced grandstand wraps the central garden.
  for(let j=0;j<13;j++){
    const step=(d:number,h:number):Path=>u=>new V(-202-(24+2.9*j+d)*sin(PI*u),4.6+j*.92+h,-710+(48+.9*j+d*.32)*cos(PI*u))
    b.strip(step(0,0),step(3,0),24,j%2?stone:slate)
    b.strip(step(0,0),step(0,-.96),24,blue)
    if(j%3===0)b.path(step(0,.1),.33,shine,24)
  }

  // Actual doubly-curved sail screens, each with a lit spar and tie lines.
  const screens=new THREE.BufferGeometry()
  const sailXYZ:number[]=[], indices:number[]=[],uv:number[]=[]
  for(let i=0;i<4;i++){
    const midX=-152+i*85
    const sail=(u:number,v:number)=>{
      const x=(u-.5)*(62-19*v)+7*v*v
      return new V(midX+x,10+v*(63+9*(1-u))-6*sin(PI*u)*v*v,-723-x*.39-11*sin(PI*v)-5*sin(PI*u))
    }
    const nx=16,ny=22
    for(let j=0;j<=ny;j++)for(let k=0;k<=nx;k++){
      const u=k/nx,v=j/ny,p=sail(u,v),id=uv.length/2
      sailXYZ.push(p.x,p.y,p.z);uv.push(i+u,v)
      if(j&&k)indices.push(id-nx-2,id-1,id,id-nx-2,id,id-nx-1)
    }
    const base=shift(sail(0,0),-5,-5)
    b.box(midX,6.8,-723,70,4.2,38,blue)
    b.box(midX,8.9,-723,70.3,.58,38.2,shine)
    b.box(midX,5.9,-703,70,1.1,1.2,cold)
    const peak=shift(sail(0,1),-3,6)
    b.rod(base,peak,1.85,pearl,.92)
    b.rod(shift(base,0,0,12),peak,1.15,cold,.72)
    b.rod(shift(base,18),peak,.8,ivory,.52)
    for(const k of [0,1]){
      b.path(t=>sail(t,k),.84,pearl,24)
      b.path(t=>sail(k,t),.76,cold,24)
    }
    for(let k=1;k<=4;k++)b.rod(peak,sail(k/4,1),.32,pearl)
    light(peak,cold,9)
  }
  screens.setIndex(indices)
  screens.setAttribute('position',new THREE.Float32BufferAttribute(sailXYZ,3))
  screens.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  const sailMaterial=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    uniforms:{uTime:{value:0},uLion:{value:0}},
    vertexShader:`
      varying vec2 vUv;
      void main(){
        vUv = uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float uTime, uLion;
      varying vec2 vUv;
      void main(){
        vec2 q=vUv;
        float phase=q.x*2.7-uTime*.73;
        float sweep=q.y-.41-.15*sin(phase)-.13*cos(3.21*q.x+q.y*2.+uTime*.43);
        float fine=smoothstep(.15,.83,cos(sweep*54.));
        float w=exp(-19.*sweep*sweep);
        vec3 c=mix(vec3(.021,.026,.29),vec3(.11,.41,1.1),q.y);
        vec3 pink=mix(vec3(1.,.04,.43),vec3(1.,.19,.027),uLion);
        c=mix(c,pink,.74*(1.-smoothstep(-.23,.14,sweep)));
        c+=w*(.26+fine*.74)*mix(vec3(.14,1.11,1.56),vec3(1.6,.69,.16),uLion);
        c*=.93+.07*cos(q.y*185.);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  scene.add(new THREE.Mesh(screens,sailMaterial))
  scene.add(b.finish())
  const lampGeo=pools.finish().geometry
  const lampGlow=new THREE.ShaderMaterial({
    vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`
      varying vec2 uvGlow;
      varying vec3 c;
      void main(){
        int i=gl_VertexID%4;
        uvGlow=vec2(i==1||i==2?1.:-1.,i>1?1.:-1.);
        vec4 p=modelViewMatrix*vec4(position,1.);
        c=color*exp(-.00000018*p.z*p.z);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 uvGlow;
      varying vec3 c;
      void main(){
        float r=dot(uvGlow,uvGlow);
        gl_FragColor=vec4(c*max(0.,exp(-3.8*r)-.023),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  scene.add(new THREE.Mesh(lampGeo,lampGlow))

  // Faceted crowns in varied tones, with warm uplighting along the lower edge.
  const bark=new THREE.InstancedMesh(new THREE.CylinderGeometry(.13,.25,1,3,1,true),new THREE.MeshBasicMaterial({color:0x49332b}),leaves.length)
  const crowns=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1,0),new THREE.MeshLambertMaterial(),leaves.length*2)
  const dummy=new THREE.Object3D()
  leaves.forEach(({x,y,z,h},i)=>{
    dummy.position.set(x,y+.265*h,z);dummy.scale.set(1,.53*h,1)
    dummy.rotation.set(0,0,0);dummy.updateMatrix();bark.setMatrixAt(i,dummy.matrix)
    for(let j=0;j<2;j++){
      const a=j*PI,r=(.49+.17*rand())*h
      dummy.position.set(x+.15*h*cos(a),y+h*(.6+.15*rand()),z+.15*h*sin(a))
      dummy.rotation.set(.1*rand(),rand()*tau,.29*rand())
      dummy.scale.set(r,(.65+.35*rand())*r,.9*r);dummy.updateMatrix()
      crowns.setMatrixAt(i*2+j,dummy.matrix)
      crowns.setColorAt(i*2+j,tint([0x345550,0x35614b,0x5c682d,0x244743,0x49783b][Math.floor(rand()*5)],1.05+.85*rand()))
    }
  })
  scene.add(bark,crowns)

  // Small, depth-tested lamp coronas. The actual bulbs are modelled separately.
  const halos=new THREE.BufferGeometry()
  halos.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  halos.setAttribute('aColor',new THREE.Float32BufferAttribute(colors,3))
  halos.setAttribute('diameter',new THREE.Float32BufferAttribute(sizes,1))
  const haloMat=new THREE.ShaderMaterial({
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    uniforms:{uHeight:{value:810},uFog:{value:.00027}},
    vertexShader:`
    uniform float uHeight,uFog;
    attribute float diameter;
    attribute vec3 aColor;
    varying vec3 vColor;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      float d=max(.25,-mv.z);
      float pixels=.5*diameter*uHeight*projectionMatrix[1][1]/max(.25,d);
      float k=d*uFog;
      vColor=aColor*min(1.,pixels*.28)*exp(-1.3*k*k);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(pixels,3.,48.);
    }`,
    fragmentShader:`
      varying vec3 vColor;
      void main(){
        float r=2.*length(gl_PointCoord-.5);
        float a=(1.-smoothstep(.75,1.,r))*(exp(-r*5.)*.46+exp(-r*r*142.)*1.3);
        gl_FragColor=vec4(vColor*a,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const glints=new THREE.Points(halos,haloMat)
  glints.renderOrder=2
  scene.add(glints)

  // Vehicle coordinates run along local +Z, then rotate onto each bank.
  const car=new Batch()
  car.box(0,.64,0,1.94,.97,4.55,slate)
  car.box(0,1.26,-.1,1.77,.57,2.47,blue)
  for(const s of [-1,1])for(const dir of [-1,1]){
    const x=s*.68,z=dir*2.35,z2=dir*(dir===1?7.86:9.13)
    const lamp=dir===1?tint(0xfff1d8,5.4):tint(0xff220d,5)
    const trail=dir===1?tint(0xffe2a2,3.52):tint(0xfb1f07,3.8)
    car.quad(new V(x-.31,.64,z),new V(x+.31,.64,z),new V(x+.31,1.08,z),new V(x-.31,1.08,z),lamp)
    car.quad(new V(x-.27,.84,z),new V(x+.27,.84,z),new V(x+.06,.84,z2),new V(x-.06,.84,z2),trail)
    car.quad(new V(x,.64,z),new V(x,1.05,z),new V(x,.88,z2),new V(x,.8,z2),trail)
  }
  const vehicles:{bank:number;lane:number;start:number;speed:number;dir:number}[]=[]
  for(const bank of [-1,0,1])for(const dir of [-1,1])for(let i=0;i<3;i++){
    const n=bank===0?19:89
    for(let j=0;j<n;j++){
      vehicles.push({bank,lane:dir*(3+3.68*i),start:(j+.74*rand())/n,speed:14+3*i,dir})
    }
  }
  const model=car.finish()
  const traffic=new THREE.InstancedMesh(model.geometry,model.material,vehicles.length)
  traffic.frustumCulled=false
  traffic.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  scene.add(traffic)
  dummy.scale.set(1,1,1)
  function update(time:number,heroState:number,mood:number){
    sailMaterial.uniforms.uTime.value=time
    sailMaterial.uniforms.uLion.value=THREE.MathUtils.smoothstep(heroState,.45,.52)*(1-THREE.MathUtils.smoothstep(heroState,.73,.81))
    haloMat.uniforms.uHeight.value=window.innerHeight*Math.min(window.devicePixelRatio,1.5)
    haloMat.uniforms.uFog.value=scene.fog instanceof THREE.FogExp2 ? scene.fog.density : mood===2?.00058:.00027
    for(let i=0;i<vehicles.length;i++){
      const {bank,lane,start,speed,dir}=vehicles[i],len=bank?8200:1010
      const u=start+time*speed*dir/len
      const s=(u-Math.floor(u))*len
      if(bank){
        dummy.position.set(-4100+s,2.73,(bank===1?-70:-1050)+lane)
        dummy.rotation.set(0,dir*PI/2,0)
      }else{
        const z=s-1065
        dummy.position.set(px-lane,roadY(z)+.05,z)
        dummy.rotation.set(-.0871*cos(PI*s/1010),dir===1?0:PI,0)
      }
      dummy.updateMatrix()
      traffic.setMatrixAt(i,dummy.matrix)
    }
    traffic.instanceMatrix.needsUpdate=true
  }
  update(0,0,0)
  return {update}
}
