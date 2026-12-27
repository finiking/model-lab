import * as T from 'three'

type Point = [number,number,number]
const pi=Math.PI, tau=2*pi
const vermilion=0xb62e17, lacquer=0x661b14, timber=0x391917, gilt=0xf8be54, black=0x211420
const honey=0xff9126, fire=0xff3f10, jade=0x28777a, stone=0xb7ac9f, pale=0xe3d5bf

// Draw the four repeating bands as a single texture so boats can share one draw.
function bargeMap(){
  const canvas=document.createElement('canvas')
  canvas.width=1024; canvas.height=1024
  const c=canvas.getContext('2d')!
  c.fillStyle='#fff'; c.fillRect(0,0,1024,1024)
  let seed=721
  const rnd=()=>((seed= Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  for(let i=0;i<4200;i++){
    c.fillStyle='rgba(100,75,55,0.035)'
    c.fillRect(1024*rnd(),4+248*rnd(),70*rnd(),1.8*rnd())
  }
  // Fretwork and painted silk panels
  for(let i=0; i<8; i++){
    const x=i*128, y=256
    const light=c.createRadialGradient(x+64,y+146,20,x+64,y+146,146)
    light.addColorStop(0,'#ffffff');light.addColorStop(.55,'#efc174');light.addColorStop(1,'#914e30')
    c.fillStyle=light; c.fillRect(x,y,128,256)
    c.fillStyle='#321a17'
    for(const dy of [0,10,55,63,184,198,243,251])c.fillRect(x,y+dy,128,5)
    for(const dx of [0,126,9,115]) c.fillRect(x+dx,y,4,256)
    c.strokeStyle='#592818';c.lineWidth=3
    for(const dy of [35,221]){
      for(let u=0;u<3;u++){
        c.save()
        c.translate(x+28+36*u,y+dy); c.rotate(.7854);c.strokeRect(-12,-12,24,24)
        c.restore()
      }
    }
    for(let u=0; u<4;u++) c.fillRect(x+21+u*28,y+62,2,128)
    for(let v=0; v<4;v++) c.fillRect(x+11,y+78+v*29,104,2)
    c.fillStyle='#981408'
    c.beginPath();c.moveTo(x,y+6);c.lineTo(x+128,y+6)
    c.quadraticCurveTo(x+64,y+78,x,y+6)
    c.fill()
    c.strokeStyle='#ce7f39'
    c.stroke()
  }
  for(let i=0;i<32;i++){
    const x=i*32
    const glaze=c.createLinearGradient(x,0,x+32,0)
    for(const [s,v] of [[0,'#6a6251'],[.13,'#f6f3e8'],[.32,'#c5bfaf'],[.48,'#716d63'],[.54,'#373741'],[.7,'#636267'],[1,'#827e71']] as const)glaze.addColorStop(s,v)
    c.fillStyle=glaze;c.fillRect(x,512,32,256)
    for(let j=0; j<8; j++){
      c.fillStyle='rgba(8,9,20,.28)'; c.fillRect(x,512+j*32,32,2)
      c.fillStyle='rgba(230,239,248,.2)'; c.fillRect(x,514+j*32,32,2)
    }
  }
  c.fillStyle='#706060';c.fillRect(0,768,1024,256)
  for(let j=0;j<8;j++)for(let i=-1;i<8;i++){
    const x=128*i+(j%2)*64, y=768+j*32
    c.fillStyle='#feeee1';c.fillRect(x+1,y+1,126,30)
    const shade=177+35*rnd()
    c.fillStyle='rgb('+shade+','+(shade+4)+','+(shade+6)+')'
    c.fillRect(x+1,y+3,125,28)
  }
  for (let i=0;i<46000;i++) {
    c.fillStyle=rnd()<.5?'rgba(40,30,50,.05)':'rgba(250,240,230,.095)'
    c.fillRect(rnd()*1024,768+rnd()*256,1+rnd()*3,1+rnd()*3)
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=T.RepeatWrapping;tex.anisotropy=16
  return tex
}

class Carver {
  xyz:number[]=[];colors:number[]=[]; uv:number[]=[]; data:number[]=[];idx:number[]=[]
  ox=0
  // One normal per facet. The unshared faces keep roof ridges and hull chines sharp.
  face(a:Point,b:Point,c:Point,d:Point|null,col:number,emission=0,band=0,repeat=1){
    const color = new T.Color(col), j=this.xyz.length/3
    const v=1-(band+.04)*.25
    const vertex=(p:Point,u:number,t:number)=>{
      this.xyz.push(p[0]+this.ox,p[1],p[2])
      this.colors.push(color.r,color.g,color.b)
      this.uv.push(u*repeat,v-.23*t)
      this.data.push(emission,band===2?1:0)
    }
    vertex(a,0,1); vertex(b,1,1); vertex(c,1,0); this.idx.push(j,j+1,j+2)
    if(d){vertex(d,0,0);this.idx.push(j,j+2,j+3)}
  }
  block(x:number,y:number,z:number,w:number,h:number,d:number,col:number,e=0,cap=2){
    const a=x-w/2, b=x+w/2, c=y-h/2, f=y+h/2, l=z-d/2,r=z+d/2
    this.face([a,c,l],[b,c,l],[b,f,l],[a,f,l],col,e)
    this.face([b,c,r],[a,c,r],[a,f,r],[b,f,r],col,e)
    this.face([a,c,r],[a,c,l],[a,f,l],[a,f,r],col,e)
    this.face([b,c,l],[b,c,r],[b,f,r],[b,f,l],col,e)
    if(cap>0)this.face([a,f,l],[b,f,l],[b,f,r],[a,f,r],col,e)
    if(cap>1)this.face([a,c,r],[b,c,r],[b,c,l],[a,c,l],col,e)
  }
  post(x:number,y:number,z:number,r:number,h:number,col:number,e=0,taper=1,n=5){
    const p=(i:number,t:number):Point=>[x+Math.cos(tau*i/n)*r*(t?taper:1),y+t*h,z+Math.sin(tau*i/n)*r*(t?taper:1)]
    for(let i=0;i<n;i++)this.face(p(i,0),p(i+1,0),p(i+1,1),p(i,1),col,e)
  }
  lamp(x:number,y:number,z:number,r:number,col:number,detail=true){
    const n=detail?6:4
    this.post(x,y-.94*r,z,r,1.88*r,col,3.3,1,n)
    if(detail){
      for(const s of [-1,1])this.post(x,y+s*.94*r,z,r,.38*r*s,col,1.7,.55,n)
      this.post(x,y-1.28*r,z,.54*r,-.24*r,black,.05,1,4)
      this.post(x,y-1.48*r,z,.09*r,-.85*r,gilt,.5,2.1,3)
    }
  }
  // Low-poly silk robe, sleeves, face and topknot
  person(x:number,y:number,z:number,h:number,col:number,rich=false){
    this.post(x,y,z,.165*h,.77*h,col,.24,.53,5)
    this.post(x,y+.77*h,z,.084*h,.17*h,0xe8af75,.35,.9,4)
    this.post(x,y+.93*h,z,.103*h,.095*h,black,.1,.52,4)
    if(rich){
      this.post(x,y+1.01*h,z,.044*h,.065*h,black,.2,.6,4)
      this.post(x,y+.52*h,z,.131*h,.033*h,gilt,.45,.99,5)
      for(const r of [-1,1])this.post(x+.11*r*h,y+.42*h,z,.072*h,.286*h,col,.28,.79,4)
    }
  }
  beam(p:Point,q:Point,r:number,col:number,e=0,sides=4){
    const a=new T.Vector3(...p), b=new T.Vector3(...q)
    const axis=b.clone().sub(a).normalize()
    const u=new T.Vector3(0,1,0)
    if(Math.abs(axis.y)>.96)u.set(1,0,0)
    u.cross(axis).normalize()
    const v=u.clone().cross(axis)
    function at(b:T.Vector3,i:number):Point{
      const t=tau*(i+.5)/sides
      return b.clone().addScaledVector(u,r*Math.cos(t)).addScaledVector(v,r*Math.sin(t)).toArray()
    }
    for(let i=0;i<sides;i++)this.face(at(a,i),at(b,i),at(b,i+1),at(a,i+1),col,e)
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setAttribute('riverData',new T.Float32BufferAttribute(this.data,2))
    g.setIndex(this.idx);g.computeVertexNormals()
    return g
  }
}

const robes=[0x932c1c,0x2f4555,0xefba68,0x237773,0x553b5a,0xf06c3e,0xd6a48b]
function makeBarge(g:Carver,type:number,proxy:boolean){
  const large=type===0, skiff=type>=3, n=large?8:6, half=large?8:skiff?4.6:5.9, width=large?2.22:skiff?1.15:1.66
  const deck=large?1.1:skiff?.64:.87
  const xAt=(i:number)=>2*i/n-1
  function hull(i:number,s:number,f:number):Point{
    const u=xAt(i), end=Math.pow(Math.abs(u),3)
    return [u*half*(.9+.1*f), -.24+(deck+.24)*f+end*end*1.05*f*deck, s*width*(.68+.32*f)*(1-.86*end)]
  }
  for(let i=0;i<n;i++){
    for(const s of [-1,1]){
      const levels=proxy?[0,1]:[0,.69,.79,.94,1]
      for(let j=1;j<levels.length;j++){
        const a=levels[j-1],b=levels[j]
        g.face(hull(i,s,a),hull(i+1,s,a),hull(i+1,s,b),hull(i,s,b), [black,0x461922,gilt,lacquer,gilt][j],j%2?.025:.52)
      }
    }
    if(!proxy)g.face(hull(i,1,1),hull(i+1,1,1),hull(i+1,-1,1),hull(i,-1,1),0x8d4c29,.2)
  }
  if(!proxy)for(const i of [0,n])g.face(hull(i,-1,0),hull(i,1,0),hull(i,1,1),hull(i,-1,1),lacquer,.22)

  if(skiff){
    if(type===3){
      // Silk barrel canopy on the smaller night ferries
      for(let i=0;i<6;i++){
        const arch=(k:number,x:number):Point=>[x,deck+.32+Math.sin(pi*k/6)*1.63,Math.cos(pi*k/6)*.94]
        g.face(arch(i,-2.84),arch(i,1.42),arch(i+1,1.42),arch(i+1,-2.84),i%2===0?0x91351d:0xd27b32,.23)
        if(!proxy)for (const x of [-2.85,1.43]) g.beam(arch(i,x),arch(i+1,x),.046,gilt,.53,3)
      }
      for(const s of [-1,1]){
        g.face([-2.81,deck,s*.94],[1.4,deck,s*.94],[1.4,deck+.32,s*.94],[-2.81,deck+.32,s*.94],honey,2.1,1)
        if(!proxy)g.person(.43*s,deck,0,1.3,robes[type])
      }
    }else{
      if(!proxy){
        g.person(-1.04,deck,.12,1.52,robes[0])
        g.person(.3,deck,-.23,1.57,robes[5])
        g.beam([-1.5,deck+.77,0],[-3,.02,2],.07,0xbb7943,.42,3)
      }
      for (let i=-2;i<3;i++){
        const x=i*1.25,y=deck+1.57+Math.abs(i)*.36
        if(!proxy&&i<2)g.beam([x,y+.24,0],[x+1.25,deck+1.81+Math.abs(i+1)*.36,0],.024,gilt,.15,3)
        g.lamp(x,y,0,.215,i%2?fire:honey,false)
      }
    }
    for(const s of [-1,1]){
      const x=s*3.16, y=deck+(type===3?1.9:2.8)
      if(!proxy)g.post(x,deck,0,.045,y-deck,vermilion,.33,1,4)
      g.lamp(x,y,0,.27,s===1?fire:honey,!proxy)
    }
    return
  }

  function hall(cen:number,base:number,len:number,breadth:number,h:number,roofRise:number){
    const low=base+.24, high=base+h, l=len/2,b=breadth/2
    const silk=type===2?0xff6621:large?0xffa138:0xff8927
    for(const s of [-1,1]){
      g.face([cen-l,low,s*b],[cen+l,low,s*b],[cen+l,high,s*b],[cen-l,high,s*b],silk,proxy?2.26:2.31,proxy?0:1,large?1:.75)
      g.face([cen+s*l,low,-b],[cen+s*l,low,b],[cen+s*l,high,b],[cen+s*l,high,-b],honey,proxy?1.62:1.82,proxy?0:1,.375)
      if(proxy)continue
      for(let k=0;k<5;k++)g.post(cen-l+len*k/4,base,s*(b+.03),.103,h,vermilion,.35,1,4)
      g.block(cen,base+.13,s*b,len+.14,.26,.13,lacquer,.21,0)
      g.block(cen,high-.03,s*b,len+.56,.25,.34,vermilion,.32,1)
      g.block(cen,high-.08,s*(b+.18),len+.62,.056,.04,gilt,.48,0)
      g.block(cen+s*l,high+.11,0,.34,.54,breadth,vermilion,.26,0)
      g.post(cen+s*(l+.03),base,0,.11,h,lacquer,.25,1,4)
      g.block(cen+s*l,base+.13,0,.15,.26,breadth,lacquer,.23,0)
    }
    if(proxy){
      for(const s of [-1,1]){
        const edge=s*(b+.28)
        g.face([cen-l-.4,high,edge],[cen+l+.4,high,edge],[cen+l-.52,high+roofRise,0],[cen-l+.52,high+roofRise,0],jade,.15)
        g.face([cen+s*(l+.4),high,b+.28],[cen+s*(l+.4),high,-b-.28],[cen+s*(l-.52),high+roofRise,0],null,lacquer,.1)
      }
      return
    }
    // A gently scalloped hipped roof, folded up over each corner.
    const roof=(s:number,u:number,t:number):Point=>{
      const wing=Math.pow(Math.abs(u),3)
      return [cen+u*(l+.84-1.26*t),high+roofRise*(.09+.91*t*t)+wing*(.47-.39*t),s*(b+.55)*(1-t)]
    }
    for(const s of [-1,1])for(let i=0;i<4;i++){
      const a=i*.5-1,b=a+.5
      for(let j=0;j<3;j++)g.face(roof(s,a,j/3),roof(s,b,j/3),roof(s,b,(j+1)/3),roof(s,a,(j+1)/3),type===2?0xbd4523:large?jade:0x305566,.32,2,.33)
      const p=roof(s,a,0),q=roof(s,b,0)
      g.face([p[0],high-.1,p[2]],[q[0],high-.1,q[2]],q,p,lacquer,.21)
      g.beam(roof(s,a,0),roof(s,b,0),.091,gilt,.44)
      if(s===1)g.beam(roof(s,a,1),roof(s,b,1),.094,gilt,.47)
      if(i===0||i===3){
        const t=i===0?-1:1
        const peak:Point=[cen+t*(l+.84),high+.15,0], corner=roof(s,t,0)
        for(let j=0;j<3;j++){
          const from=roof(s,t,j/3), to=roof(s,t,(j+1)/3)
          g.beam(from,to,.064,gilt,.37,3)
          g.face(from,to,peak,null,type===2?0xbd4523:jade,.24,2,.28)
        }
        g.face([corner[0],high-.1,corner[2]],[peak[0],high-.1,0],peak,corner,lacquer,.24)
        g.beam(corner,peak,.081,gilt,.45)
      }
    }
    for(const s of [-1,1]){
      const x=cen+s*(l-.38),y=high+roofRise
      g.beam([x-s*.4,y,.0],[x+s*.37,y+.46,0],.107,gilt,.59)
    }
  }
  const len=large?8.34:5.57
  hall(-.5,deck,len,width*1.48,large?2.36:2.02,large?1.35:1)
  if(large)hall(-.95,deck+3.22,4.8,2.58,1.86,1.33)
  for (const s of [-1,1]){
    for(const i of [-1,1]){
      const x=i*(len*.5+.59)-.5,z=s*width*.89, y=deck+(large?1.97:1.67)
      g.lamp(x,y,z,large?.34:.29,type===2?honey:fire,!proxy)
      if(!proxy)g.post(x,y+.25,z,.024,.53,gilt,.45,1,4)
    }
    const pole=s*half*.785, h=large?3.83:2.91
    if(!proxy){
      g.post(pole,deck,0,.077,h,vermilion,.28,1,5)
      g.post(pole,deck+h,0,.11,.28,gilt,.63,.04,5)
      g.beam([pole,deck+h-.23,0],[pole-.86*s,deck+h-.23,0],.066,gilt,.43)
      if(type!==1){
        const y=deck+h-.44
        g.face([pole,y,-.04],[pole+s*1.3,y+.16,.11],[pole+s*1.56,y-.51,.2],[pole,y-.75,-.04],vermilion,.46)
        g.beam([pole,y,-.04],[pole+s*1.3,y+.16,.11],.029,gilt,.53,3)
        g.beam([pole,y-.75,-.04],[pole+s*1.56,y-.51,.2],.029,gilt,.53,3)
        g.face([pole+s*1.28,y+.16,.11],[pole+s*2.18,y-.13,.13],[pole+s*1.54,y-.48,.2],null,vermilion,.46)
      }
      g.person(half*.715*s,deck+.17,.26,1.59,robes[type+(s===1?1:3)],true)
      if(large)g.person(half*.67*s,deck+.17,-.42,1.56,robes[3])
      for (let i=1;i<n-1;i++){
        const a=hull(i,s,1),b=hull(i+1,s,1)
        a[1]+=.5;b[1]+=.5
        g.beam(a,b,.058,gilt,.47,3)
        g.post(a[0],a[1]-.52,a[2],.06,.55,vermilion,.4,1,4)
        if(i===n-2)g.post(b[0],b[1]-.52,b[2],.06,.55,vermilion,.4,1,4)
      }
    }
    g.lamp(pole-.69*s,deck+h-.76,0,.35,honey,!proxy)
    if(large)for(const i of [-1,1])g.lamp(-.95+i*2.68,deck+4.77,s*1.46,.245,honey,!proxy)
  }
}

function buildBridge(g:Carver, x:number, proxy:boolean){
  g.ox=x
  const main=x===0, close=!proxy && Math.abs(x)<300, w=main?7.5:5.5, lift=main?7.8:5.95
  const deck=(z:number)=>3.08+lift*Math.cos((z-163)*pi/100)
  const spans=[[115,127],[130,148],[151,175],[178,196],[199,211]]
  // Tapered voussoirs frame each open span. Subdivide more finely near the springings.
  for(const [u,v] of spans){
    const k=(u+v)/2, r=(v-u)/2, h=deck(k)-2.22
    const n=close?Math.ceil(r*1.77):7
    const arch=(i:number,x:number,offset:number):Point=>{
      const t=i*pi/n
      return [x,.2+(h+offset)*Math.sin(t),k-(r+offset)*Math.cos(t)]
    }
    for(let i=0;i<n;i++){
      if(!proxy)g.face(arch(i,-w,0),arch(i,w,0),arch(i+1,w,0),arch(i+1,-w,0),0x958072,.01,3)
      for(const s of [-1,1]){
        const pl=arch(i,w*s,0), pr=arch(i+1,w*s,0)
        const tl:Point=[s*w,deck(pl[2])-.2,pl[2]],tr:Point=[s*w,deck(pr[2])-.2,pr[2]]
        g.face(pl,pr,tr,tl,0xb0a798,.06,proxy?0:3,.23)
        if(close){
          const ap=(i:number,d:number)=>arch(i,(w+.1)*s,d)
          const top=i===Math.floor(n/2)
          const inset=top?.88:.64
          g.face(ap(i+.015,0),ap(i+.985,0),ap(i+.985,inset),ap(i+.015,inset),i%2?pale:0xc7c1bb,.1)
          g.beam(ap(i,.68),ap(i+1,.68),.09,pale,.16,3)
          g.beam(pl,pr,.08,0xd7cbba,.12,3)
        }
      }
    }
  }
  for(const z of [114,128.5,149.5,176.5,197.5,212]){
    const d=z===114||z===212?2:3
    for(const s of [-1,1]){
      const a=z-d/2,b=z+d/2
      g.face([w*s,-1,a],[w*s,-1,b],[w*s,deck(b)-.15,b],[w*s,deck(a)-.15,a],stone,.04,3,.45)
      g.face([-w,-1,a],[w,-1,a],[w,.23,a],[-w,.23,a],0x68544a)
      if(close&&d>2){
        g.block(w*s,.24,z,1.8,.68,3.18,0x817471,.07)
        g.block(w*s,.65,z,1.9,.24,3.2,stone,.09)
        g.block(w*s,1.45,z,1.33,1.45,2.36,stone,.05)
        g.block(w*s,2.25,z,1.52,.2,2.58,pale,.1)
        g.post(w*s,2.32,z,.8,.95,stone,.07,.02,4)
      }
    }
  }
  const n=close?36:12
  if(!proxy)for(let i=0;i<n;i++){
    const a=113+i*100/n, b=113+(i+1)*100/n
    const path=(x:number,z:number,h:number):Point=>[x,deck(z)+h,z]
    const w1=w+.19
    g.face(path(-w1,a,0),path(w1,a,0),path(w1,b,0),path(-w1,b,0),pale,.12,3,1.7)
    for(const s of [-1,1]){
      const x=s*w1,p=s*(w-.24)
      g.face(path(x,a,-.63),path(x,b,-.63),path(x,b,.07),path(x,a,.07),0xdac9ab,.14)
      if(!close)continue
      g.beam(path(x,a,-.56),path(x,b,-.56),.155,stone,.12)
      g.beam(path(x,a,.07),path(x,b,.07),.183,pale,.14)
      g.beam(path(p,a,1.12),path(p,b,1.12),.129,pale,.24)
      g.beam(path(p,a,.38),path(p,b,.38),.18,stone,.14)
      g.block(p,deck(a)+.65,a,.33,1.41,.33,pale,.15,1)
      g.post(p,deck(a)+1.38,a,.25,.34,pale,.15,.2,5)
      const c=.5*(a+b)
      g.block(p,deck(c)+.71,c,.19,.8,.19,pale,.14,0)
    }
  }

  for(const s of [-1,1]) for(let i=0;i<9;i++){
    const z=115+i*12,x=(w-.47)*s,y=deck(z)
    const tall=i%2===0
    const h=tall?4.22:3.42
    if(close){
      g.block(x,y+.83,z,.77,1.7,.77,stone,.23,1)
      g.block(x,y+1.64,z,.92,.22,.92,pale,.29,1)
      g.post(x,y+1.72,z,.15,h-1.2,vermilion,.38,1,6)
      g.block(x,y+h+.69,z,1.15,.19,1.02,gilt,.44)
      g.post(x,y+h+.74,z,.88,.39,jade,.12,.2,4)
      g.post(x,y+h+1.11,z,.12,.29,gilt,.82,.09,5)
      if(tall){
        g.beam([x-1.31,y+h+.42,z],[x+1.31,y+h+.42,z],.09,gilt,.35)
        for(const d of [-1,1])g.lamp(x+d*1.1,y+h-.32,z,.32,fire,true)
      }
    }
    g.lamp(x,y+h,z,tall?.57:.46,honey,close)
  }

  // Families walking to the palace in small, irregular groups.
  if(close){
    for(let i=0;i<(main?54:22);i++){
      const z=115+((i*59.29)%96)
      const count=1+((i*i+4*i+13)%3), p=Math.sin(i*6.647)*(w-2.1)
      for(let k=0;k<count;k++){
        const zz=z+.49*Math.sin(k*36.7)-.58*k
        const h=1.58+Math.sin(i*7.11+k*8.12)*.17-(k===2?.23:0)
        g.person(p+.75*k-.28,deck(zz),zz,h,robes[(i*3+k)%robes.length],main&&i%3===1)
      }
    }
  }
  g.ox=0
}

// Lower-detail stand-ins for the reflecting bank keep the reflection pass small.
// They extend the same light rhythm up to the palace skyline at grazing angles.
function bankEcho(g:Carver){
  for(const s of [-1,1]){
    const z=163+s*50.3
    g.face([-600,0,z],[600,0,z],[600,4.2,z],[-600,4.2,z],0x88766b,.29)
    for(let i=-77;i<=77;i++){
      const x=i*6.5
      if(Math.abs(x)<10||Math.abs(Math.abs(x)-180)<7)continue
      const h=i%4===0?8.8:6.5
      g.face([x-.52,h-1,z],[x+.52,h-1,z],[x+.52,h+.78,z],[x-.52,h+.78,z],honey,5.6)
      const d=z+s*6
      if(i%7!==1)g.face([x-2.21,4,d],[x+2.21,4,d],[x+2.21,5.91,d],[x-2.21,5.91,d],i%2===0?honey:fire,1.04)
      const b=z+s*19
      g.face([x-3.25,1,b],[x+3.25,1,b],[x+3.25,12,b],[x-3.25,12,b],vermilion,.12)
      g.face([x-2.16,9,b-s],[x+2.16,9,b-s],[x+2.16,10.4,b-s],[x-2.16,10.4,b-s],honey,.93)
    }
  }
  for(const [z,x,y,w] of [[90,0,28,29],[90,42,22,19],[90,-42,22,19],[90,110,24,20],[90,-110,24,20],[0,0,79,79],[-120,0,130,40]]){
    for(let j=0;j<(z===90?1:3);j++){
      const h=y-21*j, a=w/2+j*8
      g.face([x-a,5,z],[x+a,5,z],[x+a,h,z],[x-a,h,z],0x3f2d39,.12)
      g.face([x-a,h-8,z+1],[x+a,h-8,z+1],[x+a,h-4,z+1],[x-a,h-4,z+1],0xff8124,.75)
      for(let i=-a;i<a;i+=4)g.face([x+i,h-8,z+2],[x+i+1,h-8,z+2],[x+i+1,h-4,z+2],[x+i,h-4,z+2],vermilion,.44)
    }
  }
}

type Boat={x:number,z:number,halfX:number,halfZ:number,yaw:number,phase:number,scale:number,type:number}
function fleet():Boat[]{
  const boats:Boat[]=[]
  let state=64566565
  const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
  function add(x:number,z:number,type:number,yaw:number,scale:number){
    const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw))
    const l=(type===0?8:type<3?5.9:4.6)*scale, w=(type===0?2.26:type<3?1.7:1.18)*scale
    const halfX=c*l+s*w+1.86,halfZ=s*l+c*w+.83
    if(z+halfZ>205.5||z-halfZ<120)return
    if([0,180,-180,400,-400].some(a=>Math.abs(x-a)<halfX+(a===0?8:6.3)))return
    if(boats.some(b=>Math.abs(b.x-x)<halfX+b.halfX && Math.abs(b.z-z)<halfZ+b.halfZ))return
    boats.push({x,z,halfX,halfZ,yaw,scale,type,phase:tau*rand()})
  }
  add(72,183,0,-.38,1.12);add(98,188,2,.23,1.06)
  add(59,198,1,.32,1.08);add(82,194,4,-.52,1)
  add(108,166,0,.42,.98);add(34,173,0,-.26,1)
  for(let i=0; i<12000 && boats.length<256; i++){
    const type=boats.length<30?0:boats.length<139?1+Math.floor(2*rand()):3+Math.floor(2*rand())
    const x=(rand()-.5)*(i<2000?635:i<4000?780:1040)
    const z=121+84*rand(),yaw=rand()<.15?rand()*tau:(rand()<.5?pi:0)+.75*(rand()-.5)
    add(x,z,type,yaw,.79+rand()*.36)
  }
  for(let i=0;i<1000&&boats.length<396;i++){
    const x=(i%2?1:-1)*(318+rand()*Math.min(374,140+i))
    add(x,121+84*rand(),i%2===0?1:2,rand()*3.14,.72+rand()*.35)
  }
  return boats
}

function ripples(){
  // Independent, tileable channels. Sampling the mip chain prevents shimmer in the distance.
  const d=new Uint8Array(256*256*4)
  let s=3781
  for(let i=0;i<d.length;i++)d[i]=(s=Math.imul(1664525,s)+1013904223)>>>24
  const t=new T.DataTexture(d,256,256,T.RGBAFormat)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true
  return t
}

export function createRiver(scene:T.Scene){
  const intensity={value:1},snow={value:0},daylight={value:0},sunset={value:0},time={value:0}
  const surface=new T.MeshStandardMaterial({map:bargeMap(),vertexColors:true,side:T.DoubleSide,roughness:.72})
  surface.onBeforeCompile=(shader)=>{
    shader.uniforms.uLight=intensity;shader.uniforms.uSnow=snow
    shader.vertexShader='attribute vec2 riverData; varying vec2 vRiver;\n'+shader.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\n vRiver=riverData;')
    shader.fragmentShader='uniform float uLight,uSnow; varying vec2 vRiver;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    if(vRiver.x>3.){
      float t=(.99-vMapUv.y)/.23;
      diffuseColor.rgb*=.93-.41*abs(2.*t-1.)+.13*cos(44.*t);
    }
    totalEmissiveRadiance += vRiver.x * diffuseColor.rgb * uLight;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.9,.94),uSnow*vRiver.y*.83);
    `)
  }
  const mirror=new T.Scene()
  const beneath=new T.Group()
  beneath.scale.y=-1;mirror.add(beneath)
  const silver=new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,
    vertexShader:`
      attribute vec2 riverData;
      varying vec3 luminanceColor;
      void main(){
        vec4 p=vec4(position,1.);
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*p;
        luminanceColor=color*(.08+riverData.x);
      }`,
    fragmentShader:`
      varying vec3 luminanceColor;
      void main(){ gl_FragColor=vec4(luminanceColor,1.); }`
  })
  const echo=new Carver()
  for(const x of [0,180,-180,400,-400]){
    const g=new Carver()
    buildBridge(g,x,false)
    const bridge=new T.Mesh(g.geometry(),surface)
    bridge.name=x===0?'Imperial bridge':'Quay bridge'
    bridge.receiveShadow=true
    scene.add(bridge)
    buildBridge(echo,x,true)
  }
  bankEcho(echo)
  beneath.add(new T.Mesh(echo.geometry(),silver))
  const all=fleet()
  const groups:{ships:T.InstancedMesh, specs:Boat[]}[]=[]
  for(let type=0;type<5;type++){
    const g=new Carver(),r=new Carver()
    makeBarge(g,type,false); makeBarge(r,type,true)
    const geometry=g.geometry(),reflected=r.geometry()
    for(const k of [-2,-1,0,1,2]){
      const specs=all.filter(b=>b.type===type&&(b.x<-318?-2:b.x>318?2:b.x<-120?-1:b.x>160?1:0)===k)
      if(specs.length===0)continue
      const ships=new T.InstancedMesh(Math.abs(k)===2?reflected:geometry,surface,specs.length)
      ships.name=type===0?'Two-storey dragon barges':type<3?'Lantern barges':'Lantern skiffs'
      const ghosts=new T.InstancedMesh(reflected,silver,specs.length)
      ships.instanceMatrix.setUsage(T.DynamicDrawUsage)
      ghosts.instanceMatrix=ships.instanceMatrix
      scene.add(ships); beneath.add(ghosts)
      groups.push({ships,specs})
    }
  }

  const target=new T.WebGLRenderTarget(960,540,{type:T.HalfFloatType,depthBuffer:true})
  const water=new T.ShaderMaterial({
    fog:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),tEcho:{value:target.texture},tWaves:{value:ripples()},uTime:time,uDay:daylight,uSunset:sunset,uLight:intensity},
    vertexShader:`
      varying vec3 vPos;
      varying vec4 vClip;
      #include <common>
      #include <fog_pars_vertex>
      #include <logdepthbuf_pars_vertex>
      void main(){
        vPos=(modelMatrix*vec4(position,1.)).xyz;
        vec4 mvPosition=viewMatrix*vec4(vPos,1.);
        gl_Position=vClip=projectionMatrix*mvPosition;
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader:`
      uniform sampler2D tEcho,tWaves;
      uniform float uTime, uDay, uSunset, uLight;
      varying vec3 vPos;
      varying vec4 vClip;
      #include <common>
      #include <fog_pars_fragment>
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        vec3 eye=cameraPosition-vPos;
        float dst=length(eye);
        vec3 view=normalize(eye);
        vec2 p=vPos.xz;
        vec2 coord=.5+.5*vClip.xy/vClip.w;
        vec2 wind=uTime*vec2(.34,.12);
        vec3 a=texture2D(tWaves,(p+wind)*vec2(.0035,.018)).rgb-.5;
        vec3 b=texture2D(tWaves,(p-wind.yx)*vec2(.0018,.008)).rgb-.5;
        vec3 c=texture2D(tWaves,(p-wind)*vec2(.0064,.037)).rgb-.5;
        vec3 d=texture2D(tWaves,(p+wind*.5)*vec2(.0006,.0021)).rgb-.5;
        vec3 n=.76*a+.84*b+.64*c+.31*d;
        float wave=.69*n.r+.28*n.g+.16*sin(p.y*6.+uTime*1.43+p.x*.8+11.*b.g);
        vec2 spread=vec2(.0067,.056)*clamp(85./dst,.28,1.);
        vec2 st=coord+spread*vec2(n.b,wave);
        vec2 stepY=vec2(0.,spread.y*.21);
        vec4 sharp=texture2D(tEcho,st);
        vec4 haze=.24*(texture2D(tEcho,st-stepY)+texture2D(tEcho,st+stepY))
                 +.16*(texture2D(tEcho,st+stepY*2.)+texture2D(tEcho,st-stepY*2.))
                 +.1*(texture2D(tEcho,st+stepY*4.)+texture2D(tEcho,st-stepY*4.));
        vec4 reflection=mix(sharp,haze,.31);
        float fresnel=pow(1.-clamp(view.y,0.,1.),2.);
        vec3 depth=mix(vec3(.009,.038,.078),vec3(.052,.143,.225),uDay);
        vec3 sky=mix(vec3(.115,.137,.285),vec3(.52,.65,.78),uDay);
        sky=mix(sky,vec3(1.04,.38,.16),uSunset);
        vec3 color=mix(depth,sky,(.18+.75*fresnel)*(1.-.88*reflection.a));
        color*=1.+n.g*.56+.23*n.b;
        vec3 sun=normalize(vec3(-.6,.23,-1.));
        vec3 normal=normalize(vec3(n.x*.16,1.,wave*.42));
        float shine=max(dot(reflect(-view,normal),sun),0.);
        vec3 sunColor=mix(vec3(.56,.54,.47),vec3(1.8,1.12,.54),uDay);
        color+=sunColor*(.34*pow(shine,16.)+2.5*pow(shine,190.))*(1.-reflection.a);
        color+=reflection.rgb*(.35+.37*fresnel)*(.31+.69*uLight)*vec3(.99,.89,.76)*(1.+.9*n.g);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  })
  const sheet=new T.Mesh(new T.PlaneGeometry(2000,100).rotateX(-pi/2),water)
  sheet.name='Luo • rippled reflections'
  sheet.position.z=163
  const bg=new T.Color()
  // Render only the mirrored light and silhouette geometry into a linear light buffer.
  sheet.onBeforeRender=(renderer,_,camera)=>{
    const oldTarget=renderer.getRenderTarget(), reset=renderer.info.autoReset
    const clearAlpha=renderer.getClearAlpha(),updateShadows=renderer.shadowMap.autoUpdate
    renderer.getClearColor(bg)
    renderer.setClearColor(0,0)
    renderer.info.autoReset=false
    renderer.shadowMap.autoUpdate=false
    renderer.setRenderTarget(target)
    renderer.state.buffers.depth.setMask(true)
    if(!renderer.autoClear)renderer.clear()
    renderer.render(mirror,camera)
    renderer.shadowMap.autoUpdate=updateShadows
    renderer.setRenderTarget(oldTarget)
    renderer.setClearColor(bg,clearAlpha)
    renderer.info.autoReset=reset
  }
  scene.add(sheet)
  const mat=new T.Object3D()
  function update(t:number,mood:number,action:number){
    time.value=t;daylight.value=mood===0?0:1
    snow.value=mood===2?1:0; sunset.value=mood===1?1:0
    intensity.value=(mood===2?.46:mood===1?.72:1)*(1+.22*action)
    for(const {ships,specs} of groups){
      for(let i=0;i<specs.length;i++){
        const b=specs[i],phase=b.phase+t*(.15+.06*Math.cos(b.phase*7)),bob=t*1.67+b.phase
        mat.position.set(b.x+1.63*Math.sin(phase),.045*Math.sin(bob),b.z+.27*Math.cos(.8*phase))
        mat.rotation.set(.018*Math.cos(bob),b.yaw+.036*Math.sin(phase),.01*Math.sin(bob*.8),'YXZ')
        mat.scale.setScalar(b.scale);mat.updateMatrix();ships.setMatrixAt(i,mat.matrix)
      }
      ships.instanceMatrix.needsUpdate=true
    }
  }
  update(0,0,0)
  return {update,boatCount:all.length}
}
