import * as T from 'three'

// The axes of the outer wards follow the gates, with the Luo winding between the
// stone quays. All dimensions are in metres. The tiling patterns are generated once.
type Pt = [number, number, number]
const pi = Math.PI, sin = Math.sin, cos = Math.cos
const colors = new Map<number, T.Color>()
function col(c: number) {
  if (!colors.has(c)) colors.set(c, new T.Color(c))
  return colors.get(c)!
}
function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas')
  el.width = w; el.height = h; draw(el.getContext('2d')!)
  const m = new T.CanvasTexture(el)
  m.colorSpace = T.SRGBColorSpace
  m.wrapS = m.wrapT = T.RepeatWrapping
  m.anisotropy = 16
  return m
}
class Surface {
  xyz: number[] = []
  rgb: number[] = []
  uv: number[] = []
  idx: number[] = []
  quad(a: Pt, b: Pt, c: Pt, d: Pt, color: number, u=1, v=1, s=0, t=0, value=1) {
    const i = this.xyz.length/3
    this.xyz.push(...a, ...b, ...c, ...d)
    this.idx.push(i,i+1,i+2,i,i+2,i+3)
    this.uv.push(s,t,s+u,t,s+u,t+v,s,t+v)
    const l = col(color)
    for(let j=0;j<4;j++) this.rgb.push(l.r*value,l.g*value,l.b*value)
  }
  tri(a: Pt, b: Pt, c: Pt, color: number, value=1) {
    const i = this.xyz.length/3
    this.xyz.push(...a,...b,...c)
    this.idx.push(i,i+1,i+2)
    this.uv.push(0,0,1,0,1,1)
    const l = col(color)
    for(let j=0;j<3;j++) this.rgb.push(l.r*value,l.g*value,l.b*value)
  }
  bake(scene: T.Scene, mat: T.Material, name:string, shadow=false) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb,3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv,2))
    g.setIndex(this.idx); g.computeVertexNormals()
    const mesh = new T.Mesh(g,mat)
    mesh.name = name; mesh.receiveShadow = shadow
    mesh.castShadow = shadow && name!=='Pavements'
    scene.add(mesh)
    this.xyz = []; this.rgb = []; this.uv = []; this.idx = []
    return mesh
  }
}

export function createCity(scene: T.Scene) {
  let seed=36263
  function rand() {seed=Math.imul(1664525,seed)+1013904223>>>0; return seed/4294967296}
  const between = (a:number,b:number)=>a+(b-a)*rand()
  const pick = <U>(p: U[])=> p[Math.floor(p.length*rand())]
  const paved = new Surface(), wall = new Surface(), timber = new Surface(), roof = new Surface()
  const lattice = new Surface(), fire = new Surface(), shadow = new Surface(), glow = new Surface()
  const details = new Surface(), leaf = new Surface(), riverStone = new Surface()
  const cluster = new Surface(), sign = new Surface()
  const lacquer=0xab3722, ox=0x671b13, bronze=0x59321d, ivory=0xe6d8bf, gold=0xe5ac51, teal=0x235259
  const glints: number[] = [], radii:number[]=[], lights:number[]=[]
  let X=0, Z=0, C=1, S=0
  function local(x=0,z=0,angle=0){X=x; Z=z; C=cos(angle); S=sin(angle)}
  function p(x:number,y:number,z:number): Pt {return [X+C*x-S*z,y,Z+S*x+C*z]}
  function ground(g:Surface,x:number,y:number,z:number,w:number,d:number,c:number,uv=0) {
    g.quad(p(x-w/2,y,z+d/2),p(x+w/2,y,z+d/2),p(x+w/2,y,z-d/2),p(x-w/2,y,z-d/2),c,uv?w/uv:1,uv?d/uv:1)
  }
  function box(g:Surface,x:number,y:number,z:number,w:number,h:number,d:number,c:number,cap=true,repeat=0) {
    const a=x-w/2, b=x+w/2, e=z-d/2, f=z+d/2, m=y+h
    const l=p(a,y,f), r=p(b,y,f), u=p(b,y,e), v=p(a,y,e)
    const L=p(a,m,f), R=p(b,m,f), U=p(b,m,e), V=p(a,m,e)
    g.quad(l,r,R,L,c,repeat?w/repeat:1,repeat?h/repeat:1)
    g.quad(r,u,U,R,c,repeat?d/repeat:1,repeat?h/repeat:1)
    g.quad(u,v,V,U,c,repeat?w/repeat:1,repeat?h/repeat:1)
    g.quad(v,l,L,V,c,repeat?d/repeat:1,repeat?h/repeat:1)
    if(cap) g.quad(L,R,U,V,c,repeat?w/repeat:1,repeat?d/repeat:1)
  }
  // Quadrangular beams and tapered piers, including diagonals on a sloping roof.
  function bar(g:Surface,a:Pt,b:Pt,r:number,c:number,end=r) {
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2], l=Math.hypot(dx,dy,dz)||1
    const h=Math.hypot(dx,dz), ux=h?dz/h:1, uz=h?-dx/h:0
    const vx=uz*dy/l, vy=(dz*ux-dx*uz)/l, vz=-ux*dy/l
    function pt(k: Pt,u:number,v:number,s:number):Pt {return [k[0]+(ux*u+vx*v)*s,k[1]+vy*v*s,k[2]+(uz*u+vz*v)*s]}
    let last=pt(a,-1,-1,r), prev=pt(b,-1,-1,end)
    for(const [u,v] of [[1,-1],[1,1],[-1,1],[-1,-1]]) {
      const w=pt(a,u,v,r), e=pt(b,u,v,end)
      g.quad(last,w,e,prev,c); last=w; prev=e
    }
  }
  function halo(a:Pt,size:number,hot=1,color=0xff6c13) {
    glints.push(...a); radii.push(size)
    const k=col(color); lights.push(k.r*hot,k.g*hot,k.b*hot)
  }
  function lamp(x:number,y:number,z:number,r:number,rich=false) {
    const h=r*1.45
    const c=pick([0xff8a27,0xffac48,0xff7321,0xffbd55,0xff6017])
    const m=p(x,y,z)
    if(rich){
      // Stretched silk shade with dark caps and a dangling tassel
      for(let j=0;j<6;j++){
        const a=j*pi/3, b=(j+1)*pi/3
        const rim=(u:number,l:number,f:number) => p(x+cos(u)*r*f,y+l*h,z+sin(u)*r*f)
        fire.quad(rim(a,-.6,.97),rim(a,.6,.97),rim(b,.6,.97),rim(b,-.6,.97),c,1,1,0,0,2.5)
        for(const s of [-1,1]) fire.quad(rim(a,.6*s,.97),rim(b,.6*s,.97),rim(b,s,.58),rim(a,s,.58),0xff4911)
      }
      box(details,x,y+h,z,r*1.12,r*.32,r*1.12,bronze)
      box(details,x,y-h-r*.28,z,r*1.13,r*.28,r*1.13,bronze)
      bar(details,p(x,y-h-r*.3,z),p(x+.08,y-h-r*1.5,z),r*.085,lacquer,r*.22)
    }else{
      const a=p(x-r,y,z), b=p(x,y,z+r), d=p(x+r,y,z), e=p(x,y,z-r)
      for(const t of [1,-1]) {
        const k=p(x,y+h*t,z)
        fire.tri(a,b,k,c,2.3);fire.tri(b,d,k,c,2.3);fire.tri(d,e,k,c,2.3);fire.tri(e,a,k,c,2.3)
      }
    }
    halo(m,r*16,rich?.72:.5)
  }
  function pole(x:number,z:number,y:number,ht:number,twin=false) {
    const w=twin?1.36:0, y0=y+ht
    box(details,x,y,z,.46,.55,.46,ivory)
    bar(details,p(x,y,z),p(x,y0+.65,z),twin?.14:.09,twin?lacquer:bronze,.07)
    if(twin) {
      box(details,x,y0+.23,z,3.16,.16,.16,gold)
      for(const t of [-1,1]){
        bar(details,p(x,y0-1,z),p(x+t*.96,y0+.3,z),.075,bronze)
        lamp(x+w*t,y0-.58,z,.43,true)
      }
    } else lamp(x,y0,z,.37)
    ground(glow,x,y+.057,z,twin?13:9,twin?13:9,0xff7017)
  }

  // Curving hip roofs. The four patches share their corner profiles, from the
  // short horizontal ridge down to the upward curling ends of the eaves.
  function hip(x:number,z:number,y:number,w:number,d:number,h:number,c:number,lod:number) {
    const a=w/2, b=d/2, ridge=Math.max(.14,a-b*.86)
    const rise=Math.min(b*.26,h*.52)
    const rv=lod===2?[0,.18,.45,.72,.9,1]:lod===1?[0,.42,.8,1]:[0,.58,1]
    const tv=lod===2?[-1,-.90,-.70,-.4,0,.4,.7,.90,1]:lod===1?[-1,-.68,0,.68,1]:[-1,0,1]
    for(let side=0;side<4;side++){
      const across=!(side%2), sign=side<2?1:-1
      function pt(t:number,v:number,dh=0):Pt {
        const dx=sign*(across?t:1)*(ridge*(1-v)+a*v), dz=sign*(across?1:-t)*b*v
        return p(x+dx,y+h*(1-v)*(1-.61*v)+rise*v*v*v*Math.pow(t,6)+dh,z+dz)
      }
      for(let j=0;j<rv.length-1;j++){
        const u=rv[j],v=rv[j+1]
        const span=(across?a:b)/1.9
        for(let k=1;k<tv.length;k++){
          const s=tv[k-1],t=tv[k]
          roof.quad(pt(s,v),pt(t,v),pt(t,u),pt(s,u),c,span*(t-s),(v-u)*b/1.1,s*span,(1-v)*b/1.1)
        }
        if(lod>0) bar(timber,pt(1,u,.11),pt(1,v,.11),lod===2?.17:.095,lod===2?gold:0x667882)
      }
      if(lod>0) for(let k=1;k<tv.length;k++) {
        const s=tv[k-1],t=tv[k], dy=lod===2?.40:.22
        timber.quad(pt(s,1,-dy),pt(t,1,-dy),pt(t,1),pt(s,1),lod===2?0xb36327:0x563529)
        if(lod===2) {
          bar(timber,pt(s,1,-.06),pt(t,1,-.06),.066,0xf9bc5e)
          timber.quad(pt(s,1,-dy),pt(t,1,-dy),pt(t,.60,-h*.46),pt(s,.60,-h*.46),ox)
        }
      }
      if(lod===2){
        const m=pt(1,1,.12), n:Pt=[m[0]+(m[0]-X)*.06,m[1]+.84,m[2]+(m[2]-Z)*.06]
        bar(timber,m,n,.21,gold,.025)
        halo(m,2,.48)
      }
    }
    if(lod>0) {
      const r=lod===2?.28:.14
      box(timber,x,y+h-r*.3,z,ridge*2+.42,r*1.7,r*1.9,lod===2?0xce8a39:0x42535a)
      for(const s of [-1,1]) bar(timber,p(x+s*ridge,y+h,z),p(x+s*(ridge+.56),y+h+4*r,z),r*1.38,lod===2?gold:0x3e5058,.055)
    }
  }
  function rooms(x:number,z:number,y:number,w:number,d:number,h:number,lod:number,lit:number) {
    const palace = lod===2
    box(wall,x,y,z,w,h,d,palace?ox:pick([0x96462c,0xb39275,0x845440,0x763831,0x634439]),false)
    const n = Math.max(2,Math.round(w/3.8)), m=Math.max(1,Math.round(d/3.8))
    for(const s of [-1,1]) {
      if(lit>0){
        const c=pick([0xffdb94,0xffaf5a,0xffcb73,0xffeaac,0xffda8c])
        const y0=y+h*(palace?.14:.25), y1=y+h*.82, f=z+(d/2+.04)*s, e=x+(w/2+.04)*s
        lattice.quad(p(x-w*.49*s,y0,f),p(x+w*.49*s,y0,f),p(x+w*.49*s,y1,f),p(x-w*.49*s,y1,f),c,n,1,0,0,lit)
        if(lod>0 || s===1) lattice.quad(p(e,y0,z+d*.49*s),p(e,y0,z-d*.49*s),p(e,y1,z-d*.49*s),p(e,y1,z+d*.49*s),c,m,1,0,0,lit*.8)
      }
      if(palace) {
        const f=z+s*(d/2+.9)
        for(let j=0;j<=n;j++){
          const t=x+w*(j/n-.5)
          box(timber,t,y,f,.43,h,.43,lacquer)
          box(timber,t,y+.04,f,.63,.25,.63,ivory)
          box(timber,t,y+.31,f,.51,.16,.51,gold)
          box(timber,t,y+h-.96,f,.68,.16,.63,gold)
          box(timber,t,y+h-.8,f,1.06,.26,1.1,0x1c564f)
          box(timber,t,y+h-.54,f,1.48,.25,1.36,gold)
          for(const m of [-1,1])bar(timber,p(t,y+h-.79,f+s*.5),p(t+m*.82,y+h+.08,f+s*1.57),.12,teal,.16)
          if(j%2===0) lamp(t,y+h-1.45,f+s*.63,.35)
        }
        box(timber,x,y+h-.26,f,w+2.7,.55,.9,ox)
        box(timber,x,y+h-.42,f,w+2.8,.1,1.12,gold)
        box(timber,x,y+.85,f,w,.16,.19,ox)
        box(timber,x,y+1.13,f,w,.11,.21,gold)
        for(let j=0;j<n*4;j++)box(timber,x+w*((j+.5)/(n*4)-.5),y,f,.115,1.04,.105,lacquer,false)
        box(timber,x+s*(w/2+.30),y+h-.4,z,.88,.55,d+2,ox)
        halo(p(x,y+h*.51,f),w*.82,.24)
      }
    }
    if(lod>0) {
      box(timber,x,y-.36,z,w+(palace?3.5:1),.37,d+(palace?3.5:1),palace?ivory:0x837062)
      box(timber,x,y+h-.32,z,w+.86,.39,d+.86,bronze,false)
    }
  }
  function house(x:number,z:number,y:number,w:number,d:number,h:number,lod:number,tiers=1){
    const c=lod===2?pick([teal,0x22525b,0x385962]):pick([0x425061,0x323e50,0x465362,0x324452,0x405055,0x605b5d,0x495367])
    if(lod>0) ground(shadow,x,y-.342,z,w*1.8,d*2.15,0x101121)
    const intensity=lod===2?2.2:rand()<.80?between(.72,1.94):.09
    for(let l=0;l<tiers;l++){
      const rh=Math.min(d*.35,h*.82)
      rooms(x,z,y,w,d,h,lod,intensity)
      hip(x,z,y+h,w+(lod===2?7:3.2),d+(lod===2?6.2:3.4),rh,c,lod)
      if(lod===1 && rand()<.6) for(const s of [-1,1])lamp(x+s*w*.4,y+h-.87,z+d*.5+.9,.30)
      y+=h+rh*.62; w*=.77; d*=.72; h*=.91
    }
  }

  // Organic lobed crowns of pine and seasonal colour among the rigid wards.
  function tree(x:number,z:number,size:number,kind=0,fine=false,y=3) {
    const c=kind===0?pick([0x214237,0x304c37,0x385443,0x243e38]):kind===1?pick([0xa22a17,0xcb4919,0xde6227,0x901e12,0xab3324]):0x587442
    const dx=between(-.15,.15)*size
    bar(details,p(x,y,z),p(x+dx,y+.73*size,z),size*.041,0x412821,.052)
    const lobes=fine?7:3, n=fine?7:5
    for(let i=0;i<lobes;i++){
      const t=i/lobes, a=i*2.4, b=size*(1-t)*.34
      const k=x+dx+cos(a)*b, l=z+sin(a)*b, h=y+size*(.50+.49*t+rand()*.1), r=size*(.32-t*.09)*between(.72,1.23)
      if(fine)bar(details,p(x+dx*.65,h-.24*size,z),p(k,h,l),size*.017,0x362521,.05)
      const core=fine?.63:.87
      const top=p(k+r*.09,h+r*(kind?.85:.58)*core,l), bottom=p(k,h-r*.56*core,l-r*.12)
      // Crossed sprays of individual leaves break up the silhouette, retaining
      // solid volumes deep inside the crown when seen from the summit.
      for(let a=0;a<(fine?4:2);a++){
        const t=a*.965+i, u=cos(t)*r*1.45, v=sin(t)*r*1.45
        const hh=(a===3?.21:kind?1.22:.89)*r, d=(a===3?1.32:.27)*r
        const o=(a%2-.5)*.24*r, dx=d*sin(t), dz=d*cos(t)
        cluster.quad(p(k-u+dx,h+o-hh,l-v-dz),p(k+u+dx,h+o-hh,l+v-dz),p(k+u-dx,h+o+hh,l+v+dz),p(k-u-dx,h+o+hh,l-v+dz),c,1,1,0,0,1.88)
      }
      const ring:Pt[]=[]
      for(let j=0;j<n;j++)ring.push(p(k+cos(j*pi*2/n)*r*between(.75,1.2)*core,h+r*between(-.2,.18),l+sin(j*pi*2/n)*r*between(.75,1.18)*core))
      for(let j=0;j<n;j++){
        const q=ring[j], b=ring[(j+1)%n]
        leaf.tri(b,q,top,c,between(.74,1.27)); leaf.tri(q,b,bottom,c,.52)
        if(kind===2 && fine && i<5){
          const tip:Pt=[q[0]+between(-.45,.45),q[1]-size*between(.16,.48),q[2]+between(-.45,.45)]
          leaf.tri(b,q,tip,c,.86)
        }
      }
    }
    ground(shadow,x,y+.043,z,size*1.75,size*1.75,0x060911)
  }
  function person(x:number,z:number,y=3.06,torch=false){
    const h=between(1.24,1.78)
    const cloth=pick([0x932714,0xe4af6b,0xa9442c,0x274949,0x557779,0x724151,0xefce94,0x334957,0xbd6839])
    bar(details,p(x,y,z),p(x,y+h*.78,z),.26,cloth,.155)
    bar(details,p(x,y+h*.77,z),p(x,y+h*.95,z),.15,0xc28a67,.112)
    box(details,x,y+h*.94,z,.245,.13,.25,0x201418)
    if(torch){
      bar(details,p(x+.2,y+.85,z),p(x+.38,y+2,z),.038,bronze)
      lamp(x+.38,y+2.07,z,.204)
    }
  }
  function banner(x:number,z:number,y=3,ht=10){
    box(details,x,y,z,.95,.52,.95,ivory)
    bar(details,p(x,y,z),p(x,y+ht+1,z),.126,bronze,.082)
    box(details,x,y+ht,z,2.6,.12,.12,gold)
    bar(details,p(x,y+ht+1,z),p(x,y+ht+1.8,z),.23,gold,.012)
    for(const s of [-1,1]){
      let a=p(x,y+ht,z), b=p(x+s*1,y+ht,z)
      for(let j=1;j<=5;j++){
        const c=p(x+.14*j,y+ht-.98*j,z+.33*sin(j*1.95))
        const d=p(x+s+.14*j,y+ht-j,z+.3*sin(j*1.95+.8))
        details.quad(a,b,d,c,j===1||j===5?0xbc7727:0xb22111)
        a=c; b=d
      }
      details.tri(a,b,p(x+s*.83+.73,y+ht-6.6,z+.35),lacquer)
    }
  }

  local()
  ground(paved,0,3,-500,2050,1226,0x484149,10)
  ground(paved,0,3,750,2050,1074,0x484149,10)
  ground(paved,0,3.026,-55,226,290,0xa79e8e,8)
  ground(paved,0,3.028,100,290,26,0xc9ad8d,8)
  ground(paved,0,3.028,221,680,16,0xab9381,8)
  for(const z of [81,-73,-177])ground(paved,0,3.038,z,220,12,0xdcc9ab,8)
  for(const x of [-61,61])ground(paved,x,3.039,-52,10,280,0xb9b3a9,8)
  ground(paved,0,3.045,-44,22,314,0xd6c3a4,8)
  ground(timber,0,3.051,91,7.6,44,0x912214)
  for(const s of [-1,1]){
    ground(timber,s*3.46,3.055,91,.19,44,gold)
    for(const z of [77,85,97,105])banner(s*(z>90?10.2:13.6),z,3,9)
  }

  // Processional wall, paired watchtowers and a high three-door southern gate.
  function rampart(a:number,b:number) {
    const x=(a+b)/2,w=b-a
    box(wall,x,3,0,w,6.65,5.2,0x993625,false,7)
    box(riverStone,x,3,0,w,1.3,5.8,0xbab5b5,true,5)
    box(timber,x,9.5,0,w,.44,5.72,ivory)
    box(wall,x,9.94,0,w,1.4,5.1,lacquer)
    for(const s of [-1,1])for(let i=a+.3;i<b;i+=5){
      box(timber,i,9.9,s*2.7,.35,1.45,.36,ox)
      if(s===1) {
        lamp(i,10.59,3.18,.34)
        box(timber,i,4.33,2.67,.31,5.2,.32,ox)
        box(timber,i,8.88,2.80,.57,.49,.35,gold)
        if(i%10<5)lamp(i,8.24,3.29,.43)
      }
    }
    hip(x,0,11.35,w+1.5,7.4,1.35,0x30414b,0)
    box(timber,x,12.65,0,w,.24,.32,0x566368)
    ground(shadow,x,3.058,0,w*1.35,26,0x130b0b)
  }
  function gate(big=false) {
    const width=big?35:20, ht=big?11:8.3, arch=big?3.7:3.2
    const entries=big?[-9,0,9]:[0]
    let edge=-width/2
    for(const pos of entries){
      const h=pos?ht-5.1:ht-4.1, r=pos?2.55:arch
      const w=pos-r-edge
      box(wall,edge+w/2,3,0,w,ht,10.3,lacquer)
      box(riverStone,edge+w/2,3,0,w,1.42,10.78,ivory,true,4)
      edge=pos+r
      for(let j=0;j<12;j++){
        const a=j*pi/12, b=a+pi/12, k=pos+r*cos(a), l=pos+r*cos(b)
        for(const s of [-1,1]){
          const A=(a:number,d:number,offset=0)=>p(pos+(r+offset)*cos(a),3+h+(r+offset)*sin(a),s*d)
          wall.quad(A(b,5.16),A(a,5.16),p(k,3+ht,s*5.16),p(l,3+ht,s*5.16),lacquer)
          timber.quad(A(b,5.21),A(a,5.21),A(a,5.21,.38),A(b,5.21,.38),0xdcb67a)
        }
        wall.quad(p(k,3+h+r*sin(a),5.16),p(k,3+h+r*sin(a),-5.16),p(l,3+h+r*sin(b),-5.16),p(l,3+h+r*sin(b),5.16),ox)
      }
      for(const s of [-1,1])box(timber,pos+s*(r+.17),3,5.18,.37,h,.15,0xdcb67a)
      ground(glow,pos,3.077,3,r*3,12,0xf87222)
    }
    box(wall,(width/2+edge)/2,3,0,width/2-edge,ht,10.3,lacquer)
    box(riverStone,(width/2+edge)/2,3,0,width/2-edge,1.42,10.78,ivory,true,4)
    box(timber,0,ht+2.72,0,width+.8,.72,11.5,ivory)
    box(timber,0,ht+2.34,0,width+.6,.24,11.18,ox)
    box(timber,0,ht+2.58,0,width+1,.16,11.61,gold)
    if(big){
      const a=ht+2.55
      sign.quad(p(-3.06,a-1.08,5.93),p(3.06,a-1.08,5.93),p(3.06,a+1.08,5.93),p(-3.06,a+1.08,5.93),0xffffff)
    }
    for(const s of [-1,1]){
      box(timber,0,ht+4.57,s*5.56,width,.23,.21,gold)
      for(let i=-width/2;i<=width/2;i+=2) box(timber,i,ht+3.37,s*5.56,.22,1.5,.22,lacquer)
      for(let i=0;i<(big?5:3);i++)lamp(s*(i*1.72+width*.25),ht+1.05,5.92,.61,true)
      for(const a of big?[4.75,13.28,16.64]:[4.5,9.37]){
        box(timber,s*a,4.38,5.19,.56,ht-2,.45,ox)
        box(timber,s*a,4.38,5.22,.84,.82,.55,0xab9784)
        box(timber,s*a,ht+1.68,5.27,.82,.68,.61,gold)
      }
      if(big)banner(s*15.87,-1,3+ht,8)
    }
    house(0,0,ht+3.74,width-3.5,8.55,big?5.65:4.6,2,big?2:1)
    ground(shadow,0,3.062,0,width*1.7,34,0x12090a)
  }
  local(0,90)
  rampart(-110,-17.5);rampart(17.5,110);gate(true)
  local(0,-200)
  rampart(-110,-10);rampart(10,110);gate()
  for(const s of [-1,1]){
    local(s*110,0,pi/2)
    rampart(-200,-137);rampart(-117,-10);rampart(10,90); gate()
    local(s*110,-127,pi/2);gate()
    for(const z of [90,-200]){
      local(s*110,z)
      box(wall,0,3,0,18,8.3,17,lacquer)
      house(0,0,11.65,13.8,11.5,4.17,2,2)
    }
    local()
    house(s*47,90,10.1,17,8.4,4.36,2)
    for(const z of [44,-43,-157,-98]){
      local(s*86,z,pi/2)
      house(0,0,3.42,26,11,5.45,2,z===44||z===-157?2:1)
    }
    local()
    for(const z of [-180,-126,-74,0,71]) {
      for(const xx of [78,92]) {
        const x=s*xx
        ground(paved,x,3.05,z,13,14,0x434f39,5)
        for(let i=0;i<4;i++)tree(x+between(-4,4),z+between(-4,4),between(6,12),i%2,true)
      }
    }
    for(let z=-179;z<80;z+=10) if(z < -68||Math.abs(z)>8) pole(s*65,z,3.05,3.66)
    for(let x=22;x<99;x+=8) {
      pole(s*x,78,3.05,4.11)
      tree(s*x,82,between(4,7),x%3===0?1:0,true)
    }
    for(let i=0;i<135;i++){
      const x=rand()<.5?between(55,72):between(6,71)
      person(s*x,x>56?between(-80,82):between(62,82),3.07,rand()<.25)
    }
  }

  // Subdivision into four family courtyards per ward. Stone lanes broaden around
  // the axes of the bridges. Distant blocks keep the same roofline at lower LOD.
  function ward(x:number,z:number,w:number,d:number) {
    local(x,z,rand()<.5?0:pi)
    const close=Math.abs(x)<268 && z>-210 && z<300
    const far=Math.abs(x)>420||z< -390||z>350
    const g=close?4:2
    if(!far){
      ground(paved,0,3.019,0,w,d,pick([0x51423c,0x464747,0x435141]),10)
      for(const s of [-1,1]) {
        box(wall,s*w/2,3,0,.68,2.83,d,0xbca38a)
        box(wall,0,3,s*d/2,w,2.83,.68,0xc2ac94)
        box(timber,s*w/2,5.83,0,1.17,.46,d,0x3a4551)
        box(timber,0,5.83,s*d/2,w,.46,1.17,0x3a4551)
      }
      for(let j=-w/2+2;j<w/2;j+=8) lamp(j,5.5,d/2+.9,.35)
      for(let j=-d/2+1;j<d/2;j+=9) lamp(w/2+.88,j?5.5:5,j,.33)
    }
    for(const s of [-1,1])for(const t of [-1,1]) {
      const a=w*s/4, b=d*t/4, h=between(3.5,5.6)
      const span=w*.5-between(6,10), depth=d*.175
      house(a,b-depth*.64,3.37,span,depth,h,close?1:0,rand()<.19?2:1)
      if(!far)house(a,b+depth*.79,3.37,span*between(.46,.87),depth*.63,h*.89,0)
      if(close){
        for(let i=0;i<g;i++) {
          tree(a+pick([-1,1])*w*.18,b+between(1,8),between(4.5,8.5),rand()<.35?1:0)
        }
        ground(glow,a,3.047,b+1,span,14,0xdc6119)
      }else if(!far) tree(a+w*.15,b+3,between(7,9),0)
    }
    if(close){
      house(0,d/2,3.38,7.4,4.1,3.83,1)
      for(const t of [-1,1]){
        pole(t*5.6,d/2+1.2,3.03,3.93)
        for(let k=0;k<8;k++)person(t*between(4,w/2),d/2+between(1.74,3.72),3.08,k%5===0)
      }
    }
  }
  const xs=[0,60,120,180,253,327,400,482,564,646,730], zs=[-724,-636,-548,-460,-372,-284,-210,-135,-60,15,96,229,302,375,450,528,606,684,762,840,918]
  for(const s of [-1,1])for(let i=0;i<xs.length-1;i++)for(let j=1;j<zs.length;j++){
    const a=xs[i], b=xs[i+1], lo=zs[j-1], hi=zs[j]
    if((lo>=-210 && lo<96 && a<120)||lo===96)continue
    const l=a+([0,180,400].includes(a)?10:5)
    const r=b-([180,400].includes(b)?10:5)
    ward(s*(l+r)/2,(lo+hi)/2,r-l,hi-lo-10)
  }

  // Riverfront festival. A continuous dressed stone wharf is broken at intervals
  // by water stairs and small timber landing stages.
  for(const side of [-1,1]){
    local(0,side===1?113:213,side===1?0:pi)
    box(riverStone,0,-1,-1,2000,4,2,0xb4b6bc,true,4)
    box(timber,0,2.73,-.38,2000,.32,1.36,ivory)
    const gap=(x:number)=>Math.abs(x)<8||Math.abs(Math.abs(x)-180)<6||Math.abs(Math.abs(x)-400)<6
    const pier=(x:number)=>[42,102,155,222].some(t=>Math.abs(Math.abs(x)-t)<6.3)
    const step=3.25
    for(let i=-140;i<140;i++){
      const x=i*step
      if(gap(x)||pier(x))continue
      box(details,x,3,-.23,.36,1.28,.36,ivory)
      box(details,x,4.24,-.23,.47,.16,.47,ivory)
      box(details,x,3.87,-.23,step,.19,.23,0xc4baad)
      if(i%2===0) pole(x,-1.16,3.05,i%8===0?6.45:3.72,i%8===0 && Math.abs(x)<260)
      if(Math.abs(x)<270){
        for(let j=0;j<3;j++)person(x+between(-1.6,1.6),between(-4.55,-1.7),3.07,rand()<.12)
        if(i%6===0)tree(x,-4.9,between(6.8,10),pick([2,2,1,0]),true)
        if(i%3===1 || i%3===-1){
          const c=pick([0x8d2415,0xcb5227,0xc0995d,0x2d6669])
          box(timber,x,3,-7,5.9,1.13,1.74,bronze)
          box(timber,x,4.12,-7,6,.13,2.09,0xcf8c47)
          for(const t of [-1,1]){
            box(details,x+t*2.8,3,-7,.14,3.5,.14,ox)
            details.quad(p(x-3.34,6,-7+t*1.8),p(x+3.34,6,-7+t*1.8),p(x+3.34,6.89,-7),p(x-3.34,6.89,-7),c)
            box(details,x,5.71,-7+t*1.8,6.7,.31,.07,c)
            lamp(x+t*2.53,5.58,-5,.29)
          }
          ground(glow,x,3.076,-5,9,9,0xf48321)
        }
      }
    }
    for(const s of [-1,1])for(const pos of [42,102,155,222]){
      const x=s*pos
      for(let j=0;j<11;j++)box(riverStone,x,.04,j*.39+.23,10.8,2.86-j*.203,.46,0xcac1b2)
      box(timber,x,.68,5.31,13.5,.27,2.47,0x6e4931)
      for(const t of [-1,1]) {
        box(details,x+t*6.08,-.5,6.1,.46,2.18,.42,bronze)
        pole(x+t*5.75,4.8,.95,3,true)
        bar(timber,p(x+t*5.66,3,0),p(x+t*5.66,.95,4.3),.35,ivory)
        person(x+t*3.5,4.95,.95,true)
      }
    }
  }

  // Street processions continue beyond the outer gates. The illuminated ribbons
  // also make the rectilinear structure of the wards legible from a distance.
  function promenade(x:number,z0:number,z1:number,half:number){
    for(let i=0;i<(z1-z0)/10;i++){
      const z=z0+i*10
      for(const s of [-1,1]){
        const u=x+s*half
        if(Math.abs(x)<280 && z>-225 && z<340){
          pole(u,z,3.04,3.86)
          for(let j=0;j<4;j++)person(u-s*between(1,4),z+between(1,8),3.09,j===0)
          if(i%3===0)tree(u+s*1.4,z+4.9,between(5.9,8.4),pick([0,0,1]))
        }else lamp(u,6.93,z,.48)
      }
      if(i%4===0 && Math.abs(x)<320 && z>-330){
        let a=p(x-half,6.91,z)
        for(let j=1;j<=8;j++){
          const v=x+half*(j/4-1), h=6.91-1.26*sin(j*pi/8)
          const b=p(v,h,z)
          bar(details,a,b,.034,bronze)
          if(j<8)lamp(v,h,z,j===4?.47:.27)
          a=b
        }
      }
    }
  }
  local()
  for(const x of [-400,-180,0,180,400]){
    promenade(x,-477,x===0?-220:93,7.3)
    promenade(x,230,393,7.3)
  }
  {
    local(0,-208,pi/2)
    promenade(0,-395,-135,3.6)
    promenade(0,135,395,3.6)
    local(0,92)
    for(let i=-12;i<12;i++){
      if(i>=-2&&i<2) { if(i===-2)bar(details,p(-16,3,9),p(-16,7.47,9),.09,bronze); continue }
      const u=i*8
      let a=p(u,6.98,9)
      for(let j=1;j<=4;j++){
        const v=u+j*2, h=6.98-.72*sin(j*pi/4), b=p(v,h,9)
        bar(details,a,b,.035,bronze)
        if(j<4) lamp(v,h,9,.32)
        a=b
      }
      bar(details,p(u,3,9),p(u,7.47,9),.09,bronze)
      lamp(u,7.45,9,.48,true)
    }
  }
  const sprays=canvas(256,256,c=>{
    for(let i=0;i<155;i++){
      const d=rand()**.79, a=rand()*pi*2, x=128+101*d*cos(a), y=128+100*d*sin(a)
      for(let j=0;j<26;j++){
        const u=x+between(-17,17),v=y+between(-15,16),b=Math.round(136+84*(1-v/256)+rand()*32)
        c.fillStyle='rgb('+b+','+b+','+b+')'
        c.beginPath(); c.ellipse(u,v,between(3,9),between(1.1,3.3),between(-1.6,1.6),0,2*pi); c.fill()
      }
    }
  })
  const tablet=canvas(768,272,c=>{
    c.fillStyle='#181f20';c.fillRect(0,0,768,272)
    c.strokeStyle='#f6bf52';c.lineWidth=9;c.strokeRect(7,7,754,258)
    c.lineWidth=3;c.strokeRect(24,23,720,226)
    c.fillStyle='#ffda7b';c.font='bold 173px "Kaiti SC","STKaiti","Songti SC",serif'
    c.textAlign='center';c.textBaseline='middle'
    Array.from('門天應').forEach((k,i)=>c.fillText(k,168+i*216,141))
  })
  const plaster=canvas(256,256,c=>{
    c.fillStyle='#f8f8f8';c.fillRect(0,0,256,256)
    for(let i=0;i<8000;i++){
      c.fillStyle='rgba(79,62,45,'+rand()*.17+')'
      c.fillRect(256*rand(),256*rand(),between(1,4),between(1,6))
    }
    const g=c.createLinearGradient(0,0,0,256)
    g.addColorStop(0,'#28190db3');g.addColorStop(.41,'#2a100400');g.addColorStop(.73,'#2a100407');g.addColorStop(1,'#170b036a')
    c.fillStyle=g;c.fillRect(0,0,256,256)
  })
  const paving=canvas(256,256,c=>{
    c.fillStyle='#888'; c.fillRect(0,0,256,256)
    for(let y=0;y<8;y++)for(let x=-1;x<4;x++){
      const k=Math.round(between(207,249))
      c.fillStyle='rgb('+k+','+k+','+k+')'
      c.fillRect(x*64+(y%2)*32,y*32,63,31)
    }
    for(let i=0;i<4000;i++){
      c.fillStyle='rgba(61,45,39,'+rand()*.13+')'
      c.fillRect(rand()*256,rand()*256,between(1,7),1)
    }
  })
  const tiles=canvas(256,128,c=>{
    const g=c.createLinearGradient(0,0,32,0)
    for(const [p,color] of [[0,'#686868'],[.1,'#c1c1c1'],[.24,'#fafafa'],[.4,'#999'],[.54,'#666'],[.8,'#b8b8b8'],[1,'#878787']] as const)g.addColorStop(p,color)
    for(let i=0;i<8;i++){c.fillStyle=g; c.fillRect(0,0,32,128); c.translate(32,0)}
    c.resetTransform()
    for(let i=0;i<4;i++){c.fillStyle='#13131350'; c.fillRect(0,i*32,256,2);c.fillStyle='#ffffff4c';c.fillRect(0,i*32+2,256,2)}
  })
  const silk=canvas(256,192,c=>{
    c.fillStyle='#40201a'; c.fillRect(0,0,256,192)
    for(let i=0;i<4;i++){
      const x=64*i+7
      const g=c.createLinearGradient(0,12,0,180)
      g.addColorStop(0,'#ec7931');g.addColorStop(.27,'#fff0b8');g.addColorStop(.68,'#ffdc94');g.addColorStop(1,'#b65720')
      c.fillStyle=g;c.fillRect(x,6,52,151)
      c.strokeStyle='#52220e'; c.lineWidth=2.7
      for(let j=1;j<4;j++)c.strokeRect(x,7,13*j,150)
      for(let j=1;j<9;j++)c.strokeRect(x,7,52,j*18)
      c.strokeStyle='#945022';c.strokeRect(x,166,52,18)
    }
  })
  const radial=canvas(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#fff');g.addColorStop(.24,'#ffffffac');g.addColorStop(.66,'#ffffff2a');g.addColorStop(1,'#ffffff00')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const base={vertexColors:true,side:T.DoubleSide}
  const lampMat=new T.MeshBasicMaterial(base)
  const screens=new T.MeshBasicMaterial({...base,map:silk})
  const roofMat=new T.MeshStandardMaterial({...base,map:tiles,roughness:.49,metalness:.08})
  const wood=new T.MeshLambertMaterial(base)
  const floorMat=new T.MeshStandardMaterial({...base,map:paving,roughness:.84})
  const foliage=new T.MeshLambertMaterial(base)
  const stone=new T.MeshLambertMaterial({...base,map:paving})
  const reflected=new T.MeshBasicMaterial({...base,transparent:true,map:radial,depthWrite:false,blending:T.AdditiveBlending,opacity:.37})
  const shade=new T.MeshBasicMaterial({...base,transparent:true,map:radial,depthWrite:false,opacity:.86})
  wall.bake(scene,new T.MeshLambertMaterial({...base,map:plaster}),'Wards',true)
  timber.bake(scene,wood,'Imperial galleries')
  details.bake(scene,wood,'Shangyuan procession')
  leaf.bake(scene,foliage,'Gardens')
  cluster.bake(scene,new T.MeshLambertMaterial({...base,map:sprays,alphaTest:.42}),'Foliage')
  sign.bake(scene,new T.MeshBasicMaterial({...base,map:tablet,color:new T.Color(1.65,1.42,1.21)}),'Yingtian Gate')
  paved.bake(scene,floorMat,'Pavements',true)
  riverStone.bake(scene,stone,'Quays',true)
  roof.bake(scene,roofMat,'Glazed roofs',true)
  fire.bake(scene,lampMat,'Silk lanterns')
  lattice.bake(scene,screens,'Lattice windows')
  shadow.bake(scene,shade,'Ambient shade').renderOrder=1
  glow.bake(scene,reflected,'Lamp pools').renderOrder=2
  const glowGeometry=new T.BufferGeometry()
  glowGeometry.setAttribute('position',new T.Float32BufferAttribute(glints,3))
  glowGeometry.setAttribute('size',new T.Float32BufferAttribute(radii,1))
  glowGeometry.setAttribute('tint',new T.Float32BufferAttribute(lights,3))
  const firefly=new T.ShaderMaterial({
    uniforms:{intensity:{value:1},height:{value:810}},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      attribute float size;
      attribute vec3 tint;
      varying vec3 hue;
      uniform float height;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(.5*height*size*projectionMatrix[1][1]/-v.z,1.,150.);
        hue=tint*exp(-.000005*v.z*v.z);
      }`,
    fragmentShader:`
      varying vec3 hue;
      uniform float intensity;
      void main(){
        float l=2.*length(gl_PointCoord-.5);
        float g=max(0.,exp(-5.*l)-.007);
        gl_FragColor=vec4(hue*intensity,g);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const sprites=new T.Points(glowGeometry,firefly)
  sprites.onBeforeRender=r=>{firefly.uniforms.height.value=r.getCurrentViewport(new T.Vector4()).w}
  sprites.renderOrder=3
  scene.add(sprites)
  const roofGeo=scene.getObjectByName('Glazed roofs') as T.Mesh
  const roofAttr=roofGeo.geometry.getAttribute('color') as T.BufferAttribute
  const original=new Float32Array(roofAttr.array)
  let last=-1
  return {
    update(time:number,mood:number,action:number) {
      const bright = mood===0?1:mood===1?.59:.44
      firefly.uniforms.intensity.value=bright*(1+action*.23+.04*sin(time*1.8))
      screens.color.setScalar((1+action*.10)*bright*1.15)
      lampMat.color.setScalar((1+action*.25)*bright*1.46)
      if(mood===last)return
      last=mood
      for(let i=0;i<original.length;i++)roofAttr.array[i]=mood===2 ? original[i]*.37+.78 : original[i]
      roofAttr.needsUpdate=true
      roofMat.roughness=mood===2?.89:.47
      reflected.opacity=bright*.38
      floorMat.color.setScalar(mood===2?1.66:1)
      foliage.color.setScalar(mood===2?1.28:1)
    }
  }
}
